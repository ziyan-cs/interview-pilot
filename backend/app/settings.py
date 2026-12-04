"""本地运行设置；密钥只写入受限权限的本地文件，不出现在读取接口。"""
import ipaddress
import json
import os
import tempfile
import sqlite3
import re
from datetime import datetime, timezone
from uuid import uuid4
from pathlib import Path
from urllib.parse import urlparse
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy.engine import make_url
from pydantic import BaseModel, Field
from app import config, llm, voice

PATH = Path(os.environ.get('INTERVIEW_SETTINGS_PATH') or config.ROOT / '.env.runtime')
BACKUPS = Path(os.environ.get('INTERVIEW_BACKUP_DIR') or config.ROOT / '.backups')
MODELS = ('deepseek-flash', 'deepseek-chat', 'deepseek-reasoner')
router = APIRouter(prefix='/api/v1/settings', tags=['系统设置'])

def local_host(host):
    if host == 'localhost': return True
    try: return ipaddress.ip_address(host).is_loopback
    except ValueError: return False

def guard(request):
    client = request.client.host if request.client else ''
    if client != 'testclient' and not local_host(client):
        raise HTTPException(403, '只允许本机访问设置')
    host = urlparse('http://' + request.headers.get('host', '')).hostname or ''
    if host != 'testserver' and not local_host(host):
        raise HTTPException(403, '无效的本机地址')
    origin = request.headers.get('origin')
    if origin:
        parsed=urlparse(origin)
        if parsed.scheme not in ('http','https') or not local_host(parsed.hostname or ''):
            raise HTTPException(403, '无效的请求来源')

def load():
    if not PATH.exists(): return
    try:
        data=json.loads(PATH.read_text(encoding='utf-8'))
        apply(data)
    except (OSError, ValueError, TypeError):
        raise RuntimeError('本地设置文件不可读取')

def apply(data):
    if 'api_key' in data: config.API_KEY=data['api_key']
    if 'model' in data: config.MODEL=data['model']
    if 'timeout' in data: config.REQUEST_TIMEOUT=data['timeout']
    if 'max_followups' in data: config.MAX_FOLLOWUPS=data['max_followups']

def save(data):
    PATH.parent.mkdir(parents=True, exist_ok=True)
    fd,name=tempfile.mkstemp(prefix='.env.runtime-',dir=PATH.parent)
    try:
        os.fchmod(fd,0o600)
        with os.fdopen(fd,'w',encoding='utf-8') as stream:
            json.dump(data,stream,ensure_ascii=False)
            stream.flush(); os.fsync(stream.fileno())
        os.replace(name,PATH)
    finally:
        if os.path.exists(name): os.unlink(name)
    apply(data)

class SettingsIn(BaseModel):
    api_key: str | None = Field(default=None, max_length=300)
    model: str
    timeout: int = Field(ge=5,le=300)
    max_followups: int = Field(ge=0,le=5)

class ConnectionResult(BaseModel):
    ok: bool

def public():
    return {'api_key_set':bool(config.API_KEY),'model':config.MODEL,'models':MODELS,
        'timeout':config.REQUEST_TIMEOUT,'max_followups':config.MAX_FOLLOWUPS,
        'voice':{'model_path':str(voice.MODEL_DIR), 'available':(voice.MODEL_DIR/'model.int8.onnx').is_file() and (voice.MODEL_DIR/'tokens.txt').is_file()}}

@router.get('')
def get_settings(request: Request):
    guard(request)
    return public()

@router.put('')
def put_settings(request: Request, body: SettingsIn):
    guard(request)
    if body.model not in MODELS: raise HTTPException(422,'不支持的模型')
    if body.api_key is not None and ('\n' in body.api_key or '\r' in body.api_key): raise HTTPException(422,'密钥格式无效')
    data={'api_key':config.API_KEY if body.api_key is None or body.api_key=='' else body.api_key.strip(), 'model':body.model,'timeout':body.timeout,'max_followups':body.max_followups}
    save(data)
    return public()

@router.post('/test')
def test_connection(request: Request):
    guard(request)
    try:
        llm.generate('Return JSON containing only the boolean field ok.',{},ConnectionResult)
    except llm.ModelError as exc:
        raise HTTPException(503,str(exc)) from exc
    return {'ok':True}

@router.post('/backup')
def backup(request: Request):
    guard(request)
    url=make_url(config.DATABASE_URL)
    if url.drivername != 'sqlite' or not url.database or url.database == ':memory:':
        raise HTTPException(400,'仅支持文件形式的 SQLite 数据库备份')
    BACKUPS.mkdir(mode=0o700,parents=True,exist_ok=True)
    if BACKUPS.is_symlink() or not BACKUPS.is_dir(): raise HTTPException(400,'备份目录不可用')
    os.chmod(BACKUPS,0o700)
    name='backup-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid4().hex[:10]+'.sqlite'
    path=BACKUPS/name
    fd=os.open(path,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    try:
        source=sqlite3.connect(Path(url.database).resolve().as_uri()+'?mode=ro',uri=True)
        dest=sqlite3.connect(path)
        try:
            source.backup(dest)
            if dest.execute('pragma integrity_check').fetchone()[0] != 'ok': raise RuntimeError('备份校验失败')
        finally:
            dest.close();source.close()
    except Exception:
        path.unlink(missing_ok=True)
        raise HTTPException(500,'数据库备份失败') from None
    return {'name':name}

@router.get('/backup/{name}')
def download_backup(name: str, request: Request):
    guard(request)
    if not re.fullmatch(r'backup-\d{8}T\d{6}Z-[0-9a-f]{10}\.sqlite',name): raise HTTPException(404,'备份不存在')
    path=BACKUPS/name
    if BACKUPS.is_symlink() or path.is_symlink() or not path.is_file(): raise HTTPException(404,'备份不存在')
    return FileResponse(path,media_type='application/vnd.sqlite3',filename=name)
