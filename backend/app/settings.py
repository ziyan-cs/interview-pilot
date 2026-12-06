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
from fastapi import APIRouter, HTTPException, Request, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy.engine import make_url
from pydantic import BaseModel, Field
from typing import Literal
from app import config, llm, voice

legacy_settings = config.ROOT / '.env.runtime'
runtime_settings = config.RUNTIME / 'config' / 'settings.json'
if not os.environ.get('INTERVIEW_SETTINGS_PATH') and legacy_settings.exists() and runtime_settings.exists():
    raise RuntimeError('检测到旧版和 runtime 本机设置同时存在，请先明确使用哪一份。')
PATH = Path(os.environ.get('INTERVIEW_SETTINGS_PATH') or (legacy_settings if legacy_settings.exists() else runtime_settings))
BACKUPS = Path(os.environ.get('INTERVIEW_BACKUP_DIR') or (config.ROOT / '.backups' if (config.ROOT / '.backups').exists() else config.RUNTIME / 'backups'))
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
    if 'default_difficulty' in data: config.DEFAULT_DIFFICULTY=data['default_difficulty']
    if 'default_question_count' in data: config.DEFAULT_QUESTION_COUNT=data['default_question_count']
    if 'voice_model_path' in data: voice.set_model_dir(data['voice_model_path'])

def save(data):
    PATH.parent.mkdir(parents=True, exist_ok=True)
    fd,name=tempfile.mkstemp(prefix='.env.runtime-',dir=PATH.parent)
    try:
        if hasattr(os, 'fchmod'):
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
    default_difficulty: Literal['any','基础','中等','进阶'] | None = None
    default_question_count: int | None = Field(default=None,ge=4,le=20)
    voice_model_path: str | None = Field(default=None,max_length=2000)

class ConnectionResult(BaseModel):
    ok: bool

def public():
    return {'api_key_set':bool(config.API_KEY),'api_key_mask':'********' if config.API_KEY else None,'model':config.MODEL,'models':MODELS,
        'timeout':config.REQUEST_TIMEOUT,'max_followups':config.MAX_FOLLOWUPS,
        'default_difficulty':config.DEFAULT_DIFFICULTY or 'any','default_question_count':config.DEFAULT_QUESTION_COUNT,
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
    path=voice.MODEL_DIR
    if body.voice_model_path is not None:
        try:
            path=Path(body.voice_model_path).expanduser().resolve(strict=True)
            if not path.is_dir(): raise ValueError()
        except (OSError,ValueError): raise HTTPException(422,'语音模型目录不存在') from None
    data={'api_key':config.API_KEY if body.api_key is None or body.api_key=='' else body.api_key.strip(), 'model':body.model,'timeout':body.timeout,'max_followups':body.max_followups,
          'default_difficulty':config.DEFAULT_DIFFICULTY if body.default_difficulty is None else (None if body.default_difficulty=='any' else body.default_difficulty),
          'default_question_count':body.default_question_count if body.default_question_count is not None else config.DEFAULT_QUESTION_COUNT,
          'voice_model_path':str(path)}
    save(data)
    return public()

@router.delete('/api-key')
def clear_api_key(request: Request):
    guard(request)
    save({'api_key':'','model':config.MODEL,'timeout':config.REQUEST_TIMEOUT,'max_followups':config.MAX_FOLLOWUPS,'default_difficulty':config.DEFAULT_DIFFICULTY,'default_question_count':config.DEFAULT_QUESTION_COUNT,'voice_model_path':str(voice.MODEL_DIR)})
    return public()

@router.post('/test')
def test_connection(request: Request):
    guard(request)
    try:
        llm.generate('Return JSON containing only the boolean field ok.',{},ConnectionResult)
    except llm.ModelError as exc:
        raise HTTPException(503,str(exc)) from exc
    return {'ok':True}

@router.post('/voice-test')
async def voice_test(request: Request, audio: UploadFile = File(...)):
    guard(request)
    try: data=await audio.read(voice.MAX_BYTES+1)
    finally: await audio.close()
    if len(data)>voice.MAX_BYTES: raise HTTPException(413,'音频超过大小限制')
    try:
        from starlette.concurrency import run_in_threadpool
        transcript,_=await run_in_threadpool(voice.transcribe,data)
    except voice.VoiceUnavailable as exc: raise HTTPException(503,str(exc)) from exc
    except voice.VoiceError as exc: raise HTTPException(422,str(exc)) from exc
    return {'text':transcript}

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

class DataSelection(BaseModel):
    interview_ids: list[str] = Field(min_length=1,max_length=100)
    confirm: str = ''


def selected_data(db, ids):
    from sqlalchemy import select
    from app.models import Interview, Message, Report, Transcription
    found=list(db.scalars(select(Interview).where(Interview.id.in_(ids))))
    if len(found)!=len(set(ids)): raise HTTPException(404,'所选面试不存在')
    def row(item):
        return {column.name:(value.isoformat() if hasattr(value,'isoformat') else value) for column in item.__table__.columns for value in [getattr(item,column.name)]}
    return {'interviews':[row(item) for item in found],
            'messages':[row(item) for item in db.scalars(select(Message).where(Message.interview_id.in_(ids)))],
            'reports':[row(item) for item in db.scalars(select(Report).where(Report.interview_id.in_(ids)))],
            'transcriptions':[row(item) for item in db.scalars(select(Transcription).where(Transcription.interview_id.in_(ids)))]}

@router.post('/data/export')
def export_data(request:Request,body:DataSelection):
    from app.database import Session
    guard(request)
    with Session() as db: return selected_data(db,body.interview_ids)

@router.post('/data/clear')
def clear_data(request:Request,body:DataSelection):
    from sqlalchemy import select, delete, text
    from app.database import Session
    from app.models import Interview, Message, Report, Transcription, TrainingTask, TrainingEvidence
    guard(request)
    if body.confirm != '确认清理': raise HTTPException(400,'需要明确输入确认清理')
    with Session.begin() as db:
        db.execute(text('BEGIN IMMEDIATE'))
        data=selected_data(db,body.interview_ids)
        if any(item['pending_request'] for item in data['interviews']): raise HTTPException(409,'所选面试正在处理请求')
        if any(item['status']=='generating' for item in data['reports']): raise HTTPException(409,'所选报告正在生成')
        backup_result=backup(request)
        affected=list(db.scalars(select(TrainingEvidence.task_id).where(TrainingEvidence.interview_id.in_(body.interview_ids)).distinct()))
        for model in (Message,Report,Transcription): db.execute(delete(model).where(model.interview_id.in_(body.interview_ids)))
        db.execute(delete(Interview).where(Interview.id.in_(body.interview_ids)))
        for tid in affected:
            if not db.scalar(select(TrainingEvidence.id).where(TrainingEvidence.task_id==tid,TrainingEvidence.kind=='gap').limit(1)):
                task=db.get(TrainingTask,tid)
                independent=db.scalar(select(TrainingEvidence.id).where(TrainingEvidence.task_id==tid,TrainingEvidence.kind.in_(['practice','retest'])).limit(1))
                from app.models import CoachMessage
                dialogue=db.scalar(select(CoachMessage.id).where(CoachMessage.task_id==tid).limit(1))
                if task and not independent and not dialogue: db.delete(task)
    return {'deleted':len(data['interviews']),'backup':backup_result['name']}
