#!/usr/bin/env python3
"""Build an explicit release archive outside the project tree."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent
TREES = ('backend', 'frontend', 'resources', 'scripts', 'tests', 'docs', 'web-sessions', 'agent-sessions')
FILES = ('README.md', 'AGENTS.md', 'LICENSE', '.env.example', '.python-version', '.gitignore', 'start.py')
SKIP = {'.git', '.venv', 'node_modules', '__pycache__', '.pytest_cache', '.knowledge-index', '.backups', '.models', 'runtime', 'imports', 'coverage'}
PRIVATE_SUFFIXES = ('.db', '.sqlite', '.sqlite3', '.pyc', '.log', '.zip')
TEXT_SUFFIXES = {'.md', '.json', '.txt', '.py', '.ts', '.tsx', '.js', '.mjs', '.toml', '.yaml', '.yml', '.sh', '.ps1', '.html', '.css'}
SECRET = re.compile(r'(?i)(?:sk-[A-Za-z0-9_-]{24,}|DEEPSEEK_API_KEY\s*=\s*["\']?sk-[A-Za-z0-9_-]+|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)')
PRIVATE_PATH = re.compile(r'/home/' + r'[^/\s]+/' + r'[^\s`\)"<>，；、]+')


def include(path):
    rel=path.relative_to(ROOT)
    if path.is_symlink() or not path.is_file() or any(part in SKIP for part in rel.parts): return False
    if path.name.startswith('.env') and path.name != '.env.example': return False
    if path.name.endswith(PRIVATE_SUFFIXES): return False
    if rel.parts[:3] == ('resources', 'models', 'sensevoice') and path.name not in ('LICENSE','README.md'): return False
    return True


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output-dir', type=Path, default=ROOT.parent/(ROOT.name+'-release'))
    parser.add_argument('--team', required=True, help='实际队伍编号')
    parser.add_argument('--problem', required=True, help='实际题号')
    args=parser.parse_args()
    if not all(re.fullmatch(r'[A-Za-z0-9_]+', value) for value in (args.team,args.problem)):
        parser.error('队伍编号和题号只能包含英文字母、数字或下划线')
    dest=args.output_dir.expanduser().resolve()
    if dest == ROOT or dest.is_relative_to(ROOT): parser.error('发行目录必须位于仓库外')
    if not (ROOT/'frontend/dist/index.html').is_file(): parser.error('缺少正式前端构建产物')
    dest.mkdir(parents=True,exist_ok=True)
    archive=dest/f'{args.team}-{args.problem}.zip'
    paths=[ROOT/name for name in FILES if (ROOT/name).is_file()]
    for name in TREES:
        base=ROOT/name
        if base.is_dir(): paths.extend(p for p in base.rglob('*') if include(p))
    fd,tmp_name=tempfile.mkstemp(prefix='.interview-release-',suffix='.zip',dir=dest)
    os.close(fd)
    try:
        with zipfile.ZipFile(tmp_name,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as out:
            for path in sorted(set(paths)):
                rel=path.relative_to(ROOT)
                data=path.read_bytes()
                if path.name=='.env.example':
                    text=data.decode('utf-8')
                    data=re.sub(r'(?m)^(\s*DEEPSEEK_API_KEY\s*=).+$',r'\1',text).encode('utf-8')
                elif path.suffix.lower() in TEXT_SUFFIXES:
                    try: text=data.decode('utf-8')
                    except UnicodeDecodeError: text=None
                    if text is not None:
                        if SECRET.search(text): raise RuntimeError(f'疑似密钥，请检查 {rel}')
                        if PRIVATE_PATH.search(text):
                            if rel.parts[0] not in ('agent-sessions','web-sessions','docs'):
                                raise RuntimeError(f'源码包含本机绝对路径，请检查 {rel}')
                            data=PRIVATE_PATH.sub('<本机路径>',text).encode('utf-8')
                info=zipfile.ZipInfo.from_file(path,'Interview-Pilot/'+rel.as_posix())
                out.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
        os.replace(tmp_name,archive)
    finally:
        Path(tmp_name).unlink(missing_ok=True)
    digest=hashlib.sha256(archive.read_bytes()).hexdigest()
    (dest/'SHA256SUMS').write_text(f'{digest}  {archive.name}\n',encoding='ascii')
    print('发行包:',archive)
    print('字节数:',archive.stat().st_size)
    print('SHA256:',digest)

if __name__=='__main__': main()
