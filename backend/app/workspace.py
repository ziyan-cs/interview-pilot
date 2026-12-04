"""只读 Markdown 工作台；索引和待审核材料不写入原始知识库。"""
from contextlib import contextmanager
import hashlib
import json
import os
import sqlite3
import stat
from pathlib import Path
from app import config

STORE = config.ROOT / '.knowledge-index'
PROJECT_ROOT = (config.ROOT / 'knowledge').resolve()
ALLOWED = Path(config.CONFIG.get('KNOWLEDGE_ALLOWED_ROOT') or PROJECT_ROOT).expanduser().resolve()
def authorized_roots():
    with db() as conn:
        row=conn.execute("SELECT value FROM settings WHERE key='authorized_roots'").fetchone()
    try:
        return [Path(p) for p in json.loads(row[0])] if row else []
    except (ValueError,TypeError):
        raise ValueError('授权目录配置无效')

def permitted(p):
    return any(p.is_relative_to(base) for base in [ALLOWED,PROJECT_ROOT,*authorized_roots()])

def authorize_root(path):
    try:
        resolved=Path(path).expanduser().resolve(strict=True)
        if not resolved.is_dir(): raise ValueError()
    except (OSError,ValueError): raise ValueError('目录不存在或不可读取')
    roots=authorized_roots()
    if resolved not in roots:
        roots.append(resolved)
        with db() as conn: conn.execute("INSERT OR REPLACE INTO settings VALUES ('authorized_roots',?)",(json.dumps([str(p) for p in roots],ensure_ascii=False),))
    return [str(p) for p in roots]

def revoke_root(path):
    roots=authorized_roots(); target=Path(path)
    if target not in roots: raise ValueError('授权目录不存在')
    current=root()
    remaining=[p for p in roots if p != target]
    permitted_after=any(current.is_relative_to(p) for p in [ALLOWED,PROJECT_ROOT,*remaining])
    with db() as conn:
        conn.execute("INSERT OR REPLACE INTO settings VALUES ('authorized_roots',?)",(json.dumps([str(p) for p in remaining],ensure_ascii=False),))
        if not permitted_after: conn.execute("INSERT OR REPLACE INTO settings VALUES ('root',?)",(str(PROJECT_ROOT),))
    return [str(p) for p in remaining]
MAX_FILE = 2 * 1024 * 1024


@contextmanager
def db():
    STORE.mkdir(exist_ok=True)
    conn=sqlite3.connect(STORE/'workspace.sqlite3')
    conn.execute('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    conn.execute('CREATE TABLE IF NOT EXISTS files (root TEXT, path TEXT, digest TEXT, size INTEGER, title TEXT, PRIMARY KEY(root,path))')
    conn.execute('CREATE TABLE IF NOT EXISTS grams (root TEXT, path TEXT, gram TEXT, PRIMARY KEY(root,path,gram))')
    conn.execute('CREATE INDEX IF NOT EXISTS grams_lookup ON grams(root,gram)')
    conn.execute('CREATE TABLE IF NOT EXISTS review (id INTEGER PRIMARY KEY, root TEXT, path TEXT, digest TEXT, line INTEGER, excerpt TEXT, summary TEXT, UNIQUE(root,path,digest,line,excerpt))')
    columns={row[1] for row in conn.execute('PRAGMA table_info(review)')}
    if 'error' not in columns: conn.execute('ALTER TABLE review ADD COLUMN error TEXT')
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def root():
    with db() as conn:
        row=conn.execute("SELECT value FROM settings WHERE key='root'").fetchone()
    result=Path(row[0]) if row else PROJECT_ROOT
    try:
        resolved=result.resolve(strict=True)
        if not permitted(resolved) or not resolved.is_dir(): raise ValueError()
        return resolved
    except (ValueError,OSError): raise ValueError('知识目录不可用或超出允许范围')


def set_root(path):
    candidate=Path(path).expanduser()
    try:
        resolved=candidate.resolve(strict=True)
        if not permitted(resolved) or not resolved.is_dir(): raise ValueError()
    except (OSError,ValueError): raise ValueError('目录不存在或超出允许范围；请先配置 KNOWLEDGE_ALLOWED_ROOT')
    with db() as conn: conn.execute("INSERT OR REPLACE INTO settings VALUES ('root',?)",(str(resolved),))
    return str(resolved)


def read(relative):
    base=root(); rel=Path(relative)
    if not relative or rel.is_absolute() or any(x in ('..','.') for x in rel.parts) or rel.suffix.lower() != '.md': raise ValueError('文件路径无效')
    # 每一段以 O_NOFOLLOW 打开，防止软链接及检查后替换。
    if not hasattr(os,'O_NOFOLLOW') or not os.supports_dir_fd or os.open not in os.supports_dir_fd:
        raise ValueError('当前平台不支持安全的只读文件访问')
    handles=[]
    try:
        fd=os.open(base,os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW);handles.append(fd)
        for part in rel.parts[:-1]:
            fd=os.open(part,os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW,dir_fd=fd); handles.append(fd)
        fd=os.open(rel.parts[-1],os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK,dir_fd=fd);handles.append(fd)
        info=os.fstat(fd)
        if not stat.S_ISREG(info.st_mode): raise ValueError('只允许读取普通文件')
        size=info.st_size
        if size>MAX_FILE: raise ValueError('文件超过 2 MiB')
        with os.fdopen(os.dup(fd),'rb') as stream: raw=stream.read(MAX_FILE+1)
        if len(raw)>MAX_FILE: raise ValueError('文件超过 2 MiB')
        return raw.decode('utf-8').replace('\r\n','\n').replace('\r','\n'),hashlib.sha256(raw).hexdigest()
    except (OSError,UnicodeError) as exc: raise ValueError('文件不可读取、编码无效或包含越界链接') from exc
    finally:
        for fd in reversed(handles): os.close(fd)


def build(progress=None):
    base=root(); scanned=0; changed=0; failures=[]; seen=set()
    with db() as conn:
        for folder,dirs,files in os.walk(base,followlinks=False):
            dirs[:]=[d for d in dirs if not (Path(folder)/d).is_symlink() and not d.startswith('.')]
            for name in files:
                if not name.lower().endswith('.md'): continue
                path=(Path(folder)/name).relative_to(base).as_posix();scanned+=1
                try:
                    content,digest=read(path);seen.add(path)
                    old=conn.execute('SELECT digest FROM files WHERE root=? AND path=?',(str(base),path)).fetchone()
                    indexed=conn.execute('SELECT 1 FROM grams WHERE root=? AND path=? LIMIT 1',(str(base),path)).fetchone()
                    if not old or old[0]!=digest or (len(content)>1 and not indexed):
                        title=next((x.lstrip('# ').strip() for x in content.splitlines() if x.startswith('# ')),Path(name).stem)
                        conn.execute('INSERT OR REPLACE INTO files VALUES (?,?,?,?,?)',(str(base),path,digest,len(content.encode()),title))
                        conn.execute('DELETE FROM grams WHERE root=? AND path=?',(str(base),path))
                        folded=content.casefold()
                        grams={folded[i:i+2] for i in range(len(folded)-1)}
                        conn.executemany('INSERT OR IGNORE INTO grams VALUES (?,?,?)',((str(base),path,g) for g in grams))
                        changed+=1
                except ValueError as exc: failures.append({'path':path,'error':str(exc)})
                if progress: progress({'root':str(base),'scanned':scanned,'changed':changed,'failed':len(failures),'failures':list(failures)})
        for (path,) in conn.execute('SELECT path FROM files WHERE root=?',(str(base),)).fetchall():
            if path not in seen:
                conn.execute('DELETE FROM files WHERE root=? AND path=?',(str(base),path))
                conn.execute('DELETE FROM grams WHERE root=? AND path=?',(str(base),path))
    return {'root':str(base),'scanned':scanned,'changed':changed,'failed':len(failures),'failures':failures}


def files(check=True):
    base=root()
    with db() as conn: rows=conn.execute('SELECT path,digest,size,title FROM files WHERE root=? ORDER BY path',(str(base),)).fetchall()
    result=[]
    for p,h,s,t in rows:
        status='已索引'
        if check:
            try:
                _,current=read(p)
                status='已索引' if current==h else '待更新'
            except ValueError:
                status='不可读取'
        result.append({'path':p,'digest':h,'size':s,'title':t,'status':status})
    return result


def search(query):
    needle=query.casefold().strip();result=[]
    if not needle: return result
    indexed=files(check=False)
    if len(needle)>=2:
        with db() as conn: candidates={row[0] for row in conn.execute('SELECT path FROM grams WHERE root=? AND gram=?',(str(root()),needle[:2]))}
        indexed=[item for item in indexed if item['path'] in candidates or needle in item['path'].casefold()]
    for item in indexed:
        try: text,digest=read(item['path'])
        except ValueError: continue
        if digest!=item['digest']: continue
        lines=text.splitlines(); matches=[]
        for i,line in enumerate(lines):
            if needle in line.casefold():
                start=i
                while start>0 and lines[start-1].strip(): start-=1
                end=i+1
                while end<len(lines) and lines[end].strip(): end+=1
                matches.append({'line':i+1,'text':' '.join(lines[start:end])[:500]})
                if len(matches)>=5: break
        if matches or needle in item['path'].casefold(): result.append({**item,'matches':matches})
        if len(result)>=100: break
    return result


def add_review(path,line,excerpt):
    text,digest=read(path);lines=text.splitlines()
    if line<1 or line>len(lines) or not excerpt.strip() or not '\n'.join(lines[line-1:]).startswith(excerpt): raise ValueError('所选内容与原文不一致')
    if len(excerpt)>4000: raise ValueError('所选段落过长')
    with db() as conn:
        conn.execute('INSERT OR IGNORE INTO review(root,path,digest,line,excerpt) VALUES (?,?,?,?,?)',(str(root()),path,digest,line,excerpt))
    return {'ok':True}
