"""只读 Markdown 工作台；索引和待审核材料不写入原始知识库。"""
from contextlib import contextmanager
import hashlib
import json
import os
import sqlite3
import stat
from pathlib import Path
from app import config

legacy_store = config.ROOT / '.knowledge-index'
runtime_store = config.RUNTIME / 'knowledge-index'
if not os.environ.get('INTERVIEW_INDEX_DIR') and legacy_store.exists() and runtime_store.exists():
    raise RuntimeError('检测到旧版和 runtime 知识索引同时存在，请先明确保留哪一份。')
STORE = Path(os.environ.get('INTERVIEW_INDEX_DIR') or (legacy_store if legacy_store.exists() else runtime_store))
PROJECT_ROOT = (config.RESOURCES / 'knowledge').resolve()
IMPORT_ROOT = (config.RUNTIME / 'imports').resolve()
ALLOWED = Path(config.CONFIG.get('KNOWLEDGE_ALLOWED_ROOT') or PROJECT_ROOT).expanduser().resolve()
def authorized_roots():
    with db() as conn:
        row=conn.execute("SELECT value FROM settings WHERE key='authorized_roots'").fetchone()
    try:
        return [Path(p) for p in json.loads(row[0])] if row else []
    except (ValueError,TypeError):
        raise ValueError('授权目录配置无效')

def revoked_roots():
    with db() as conn:
        row=conn.execute("SELECT value FROM settings WHERE key='revoked_roots'").fetchone()
    try: return [Path(p) for p in json.loads(row[0])] if row else []
    except (ValueError,TypeError): raise ValueError('撤销目录配置无效')

def permitted(p, grants=None, denials=None):
    p=Path(p)
    if p==PROJECT_ROOT: return True
    grants=grants if grants is not None else [ALLOWED,PROJECT_ROOT,IMPORT_ROOT,*authorized_roots()]
    denials=denials if denials is not None else revoked_roots()
    candidates=[(len(base.parts),True) for base in grants if p.is_relative_to(base)]
    candidates.extend((len(base.parts),False) for base in denials if p.is_relative_to(base))
    if not candidates: return False
    specificity=max(length for length,_ in candidates)
    return all(allowed for length,allowed in candidates if length==specificity)

def authorize_root(path):
    try:
        resolved=Path(path).expanduser().resolve(strict=True)
        if not resolved.is_dir(): raise ValueError()
    except (OSError,ValueError): raise ValueError('目录不存在或不可读取')
    roots=authorized_roots()
    if resolved not in roots: roots.append(resolved)
    denied=[p for p in revoked_roots() if p!=resolved]
    with db() as conn:
        conn.execute("INSERT OR REPLACE INTO settings VALUES ('authorized_roots',?)",(json.dumps([str(p) for p in roots],ensure_ascii=False),))
        conn.execute("INSERT OR REPLACE INTO settings VALUES ('revoked_roots',?)",(json.dumps([str(p) for p in denied],ensure_ascii=False),))
    return [str(p) for p in roots]


def revoke_root(path):
    roots=authorized_roots(); target=Path(path)
    if target not in roots: raise ValueError('授权目录不存在')
    current=root()
    remaining=[p for p in roots if p != target]
    denied=revoked_roots()
    if target not in denied: denied.append(target)
    permitted_after=permitted(current,[ALLOWED,PROJECT_ROOT,IMPORT_ROOT,*remaining],denied)
    with db() as conn:
        conn.execute("INSERT OR REPLACE INTO settings VALUES ('authorized_roots',?)",(json.dumps([str(p) for p in remaining],ensure_ascii=False),))
        conn.execute("INSERT OR REPLACE INTO settings VALUES ('revoked_roots',?)",(json.dumps([str(p) for p in denied],ensure_ascii=False),))
        for source_id,source_root in conn.execute('SELECT id,root FROM rag_sources').fetchall():
            if Path(source_root).is_relative_to(target): conn.execute('UPDATE rag_sources SET enabled=0 WHERE id=?',(source_id,))
        if not permitted_after: conn.execute("INSERT OR REPLACE INTO settings VALUES ('root',?)",(str(PROJECT_ROOT),))
    return [str(p) for p in remaining]
MAX_FILE = 2 * 1024 * 1024


@contextmanager
def db():
    STORE.mkdir(mode=0o700,parents=True,exist_ok=True)
    conn=sqlite3.connect(STORE/'workspace.sqlite3')
    conn.execute('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    conn.execute('CREATE TABLE IF NOT EXISTS files (root TEXT, path TEXT, digest TEXT, size INTEGER, title TEXT, PRIMARY KEY(root,path))')
    conn.execute('CREATE TABLE IF NOT EXISTS grams (root TEXT, path TEXT, gram TEXT, PRIMARY KEY(root,path,gram))')
    conn.execute('CREATE INDEX IF NOT EXISTS grams_lookup ON grams(root,gram)')
    conn.execute('CREATE TABLE IF NOT EXISTS imported_files (root TEXT NOT NULL, path TEXT NOT NULL, raw BLOB NOT NULL, digest TEXT NOT NULL, PRIMARY KEY(root,path))')
    conn.execute('CREATE TABLE IF NOT EXISTS rag_sources (id TEXT PRIMARY KEY, root TEXT UNIQUE NOT NULL, roles TEXT NOT NULL, interviewers TEXT NOT NULL, enabled INTEGER NOT NULL)')
    conn.execute('CREATE TABLE IF NOT EXISTS review (id INTEGER PRIMARY KEY, root TEXT, path TEXT, digest TEXT, line INTEGER, excerpt TEXT, summary TEXT, UNIQUE(root,path,digest,line,excerpt))')
    columns={row[1] for row in conn.execute('PRAGMA table_info(review)')}
    if 'error' not in columns: conn.execute('ALTER TABLE review ADD COLUMN error TEXT')
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def migrate_legacy_project_paths():
    """只重定位原项目内置知识路径；索引记录和用户授权不丢弃。"""
    old=(config.ROOT/'knowledge').resolve()
    new=(config.RESOURCES/'knowledge').resolve()
    def mapped(value):
        try: return str(new / Path(value).relative_to(old))
        except ValueError: return value
    with db() as conn:
        for key,value in conn.execute("SELECT key,value FROM settings WHERE key IN ('root','authorized_roots','revoked_roots')").fetchall():
            if key=='root': updated=mapped(value)
            else:
                values=json.loads(value)
                updated=json.dumps([mapped(item) for item in values],ensure_ascii=False)
            if updated!=value: conn.execute('UPDATE settings SET value=? WHERE key=?',(updated,key))
        for table in ('files','grams','review','rag_sources','imported_files'):
            for (value,) in conn.execute(f'SELECT DISTINCT root FROM {table}').fetchall():
                updated=mapped(value)
                if updated!=value:
                    conn.execute(f'UPDATE {table} SET root=? WHERE root=?',(updated,value))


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


def read(relative, source_root=None):
    if source_root is None: base=root()
    else:
        try:
            base=Path(source_root).resolve(strict=True)
            if Path(source_root)!=base or not permitted(base) or not base.is_dir(): raise ValueError()
        except (OSError,ValueError): raise ValueError('知识来源不可用或未授权') from None
    rel=Path(relative)
    if not relative or rel.is_absolute() or any(x in ('..','.') for x in rel.parts) or rel.suffix.lower() != '.md': raise ValueError('文件路径无效')
    if not permitted(base / rel): raise ValueError('文件路径未授权')
    # 用户明确导入的受控副本从本地 SQLite 读取，避免不支持安全目录句柄的平台跟随链接。
    with db() as conn:
        imported=conn.execute('SELECT 1 FROM imported_files WHERE root=? LIMIT 1',(str(base),)).fetchone()
        saved=conn.execute('SELECT raw,digest FROM imported_files WHERE root=? AND path=?',(str(base),relative)).fetchone() if imported else None
    if imported:
        if not saved: raise ValueError('导入副本不存在')
        raw,digest=saved
        if hashlib.sha256(raw).hexdigest()!=digest: raise ValueError('导入副本校验失败')
        return raw.decode('utf-8').replace('\r\n','\n').replace('\r','\n'),digest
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
        role_id=None
        if check:
            try:
                content,current=read(p)
                status='已索引' if current==h else '待更新'
                if content.startswith('---\n'):
                    from app import frontmatter
                    try:
                        metadata,_,_=frontmatter.parse(content)
                        if metadata.get('role_id') in ('cpp','web'): role_id=metadata['role_id']
                    except ValueError: pass
            except ValueError:
                status='不可读取'
        result.append({'path':p,'digest':h,'size':s,'title':t,'status':status,'role_id':role_id})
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


def sources():
    with db() as conn:
        rows=conn.execute('SELECT id,root,roles,interviewers,enabled FROM rag_sources ORDER BY root').fetchall()
        counts={r:n for r,n in conn.execute('SELECT root,count(*) FROM files GROUP BY root')}
    def available(r):
        try:
            path=Path(r)
            return path.resolve(strict=True)==path and path.is_dir() and permitted(path)
        except OSError: return False
    return [{'id':i,'root':r,'roles':json.loads(roles),'interviewers':json.loads(people),'enabled':bool(enabled),'available':available(r),'indexed_files':counts.get(r,0)} for i,r,roles,people,enabled in rows]


def configure_source(path, roles, interviewers, enabled):
    try:
        base=Path(path).resolve(strict=True)
        if not base.is_dir() or not permitted(base): raise ValueError()
    except (OSError,ValueError): raise ValueError('目录不存在或尚未授权') from None
    source_id=hashlib.sha256(str(base).encode()).hexdigest()[:24]
    with db() as conn:
        conn.execute('INSERT INTO rag_sources(id,root,roles,interviewers,enabled) VALUES(?,?,?,?,?) ON CONFLICT(root) DO UPDATE SET roles=excluded.roles,interviewers=excluded.interviewers,enabled=excluded.enabled', (source_id,str(base),json.dumps(roles),json.dumps(interviewers),int(enabled)))
    return next(item for item in sources() if item['root']==str(base))


def update_source(source_id, path, roles, interviewers, enabled):
    try:
        base=Path(path).resolve(strict=True)
        if not base.is_dir() or not permitted(base): raise ValueError()
    except (OSError,ValueError): raise ValueError('目录不存在或尚未授权') from None
    with db() as conn:
        if conn.execute('SELECT 1 FROM rag_sources WHERE root=? AND id<>?',(str(base),source_id)).fetchone():
            raise ValueError('该目录已关联其他知识来源')
        if not conn.execute('UPDATE rag_sources SET root=?,roles=?,interviewers=?,enabled=? WHERE id=?',(str(base),json.dumps(roles),json.dumps(interviewers),int(enabled),source_id)).rowcount:
            raise ValueError('知识来源不存在')
    return next(item for item in sources() if item['id']==source_id)


def set_source_enabled(source_id, enabled):
    current=next((s for s in sources() if s['id']==source_id),None)
    if not current: raise ValueError('知识来源不存在')
    if enabled and not current['available']: raise ValueError('知识来源不可访问或未授权')
    with db() as conn: conn.execute('UPDATE rag_sources SET enabled=? WHERE id=?',(int(enabled),source_id))
    return next(s for s in sources() if s['id']==source_id)


def remove_source(source_id):
    with db() as conn:
        if conn.execute('DELETE FROM rag_sources WHERE id=?',(source_id,)).rowcount==0: raise ValueError('知识来源不存在')


def retrieve(role_id, interviewer_id, query, limit=3):
    from app.knowledge import tokens
    query_terms=set(tokens(query))
    if not query_terms: return []
    results=[]
    for source in sources():
        if not source['enabled'] or not source['available'] or role_id not in source['roles'] or (source['interviewers'] and interviewer_id not in source['interviewers']): continue
        with db() as conn:
            grams=sorted({term[:2] for term in query_terms if len(term)>=2})[:100]
            if not grams: continue
            marks=','.join('?' for _ in grams)
            indexed=conn.execute(f'SELECT f.path,f.digest,f.title FROM files f JOIN grams g ON f.root=g.root AND f.path=g.path WHERE f.root=? AND g.gram IN ({marks}) GROUP BY f.path ORDER BY count(*) DESC,f.path LIMIT 100',(source['root'],*grams)).fetchall()
        for path,digest,title in indexed:
            try: content,current=read(path,source['root'])
            except ValueError: continue
            if current!=digest: continue
            lines=content.splitlines(); start=0
            while start<len(lines):
                while start<len(lines) and not lines[start].strip(): start+=1
                end=start
                while end<len(lines) and lines[end].strip(): end+=1
                if end>start:
                    text='\n'.join(lines[start:end])[:1000]
                    matches=query_terms.intersection(tokens(text))
                    if matches:
                        identifier=hashlib.sha256(f"{source['id']}:{path}:{start+1}:{digest}".encode()).hexdigest()[:24]
                        results.append({'id':'local-'+identifier,'title':title,'content':text,'source':f"{source['id']}/{path}#L{start+1}",'source_type':'user_markdown','score':len(matches),'line':start+1,'path':path,'root':source['root'],'source_id':source['id'],'digest':digest,'matched_terms':sorted(matches)[:20]})
                start=end+1
    return sorted(results,key=lambda item:(-item['score'],item['id']))[:limit]
