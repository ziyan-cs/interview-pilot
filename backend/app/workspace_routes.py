import threading
import shutil
import hashlib
from pathlib import Path, PurePosixPath
from uuid import uuid4
from fastapi import APIRouter, HTTPException, Request, UploadFile, File, Form
from pydantic import BaseModel, Field
from app import workspace, llm

def prompt(name):
    # 延迟导入，允许知识工作台被独立加载和测试。
    from app.main import prompt as load_prompt
    return load_prompt(name)

router=APIRouter(prefix='/api/v1/workspace',tags=['知识工作台'])
index_lock=threading.Lock()
index_status={'state':'idle','root':'','scanned':0,'changed':0,'failed':0,'failures':[],'error':None}

def update_index(data):
    with index_lock: index_status.update(data)

def index_worker():
    try:
        result=workspace.build(update_index)
        update_index({**result,'state':'done'})
    except Exception as exc:
        update_index({'state':'failed','error':str(exc)})
class RootIn(BaseModel): path:str
class AuthorizationIn(BaseModel): path:str; confirm:bool=False
class SourceIn(BaseModel):
    path:str
    roles:list[str] = Field(min_length=1,max_length=2)
    interviewers:list[str] = Field(default_factory=list,max_length=100)
    enabled:bool=True
class SourceStateIn(BaseModel): enabled:bool
class RetrievalIn(BaseModel):
    role_id:str
    interviewer_id:str | None = None
    query:str = Field(min_length=1,max_length=10000)
class ReviewIn(BaseModel): path:str; line:int; excerpt:str
class DigestIn(BaseModel): id:int; digest:str; confirm:bool=False
class DigestResult(BaseModel): summary:str=Field(min_length=1); points:list[str]; roles:list[str]

def safe(call,*args):
    try: return call(*args)
    except ValueError as exc: raise HTTPException(status_code=400,detail=str(exc)) from exc

@router.get('/config')
def config(): return {'root':str(safe(workspace.root)),'allowed_root':str(workspace.ALLOWED)}
@router.get('/authorizations')
def authorizations(request:Request):
    from app.settings import guard
    guard(request)
    return {'paths':[str(p) for p in safe(workspace.authorized_roots)]}

@router.post('/authorizations')
def authorize(body:AuthorizationIn,request:Request):
    from app.settings import guard
    guard(request)
    if not body.confirm: raise HTTPException(400,detail='需要确认目录授权')
    return {'paths':safe(workspace.authorize_root,body.path)}

@router.delete('/authorizations')
def revoke(body:AuthorizationIn,request:Request):
    from app.settings import guard
    guard(request)
    if not body.confirm: raise HTTPException(400,detail='需要确认撤销授权')
    return {'paths':safe(workspace.revoke_root,body.path)}

@router.get('/sources')
def list_sources(request:Request):
    from app.settings import guard
    guard(request)
    return safe(workspace.sources)

@router.post('/retrieve')
def retrieve(body:RetrievalIn,request:Request):
    from app.settings import guard
    guard(request)
    if body.role_id not in ('cpp','web'): raise HTTPException(400,detail='岗位无效')
    return safe(workspace.retrieve,body.role_id,body.interviewer_id,body.query)

@router.post('/sources')
def save_source(body:SourceIn,request:Request):
    from app.settings import guard
    guard(request)
    if any(role not in ('cpp','web') for role in body.roles): raise HTTPException(400,detail='岗位无效')
    return safe(workspace.configure_source,body.path,body.roles,body.interviewers,body.enabled)

@router.post('/sources/{source_id}/state')
def source_state(source_id:str,body:SourceStateIn,request:Request):
    from app.settings import guard
    guard(request)
    return safe(workspace.set_source_enabled,source_id,body.enabled)

@router.put('/sources/{source_id}')
def update_source(source_id:str,body:SourceIn,request:Request):
    from app.settings import guard
    guard(request)
    if any(role not in ('cpp','web') for role in body.roles): raise HTTPException(400,detail='岗位无效')
    return safe(workspace.update_source,source_id,body.path,body.roles,body.interviewers,body.enabled)

@router.delete('/sources/{source_id}')
def delete_source(source_id:str,request:Request):
    from app.settings import guard
    guard(request)
    safe(workspace.remove_source,source_id)
    return {'ok':True}

@router.post('/config')
def set_root(body:RootIn):
    with index_lock:
        if index_status['state']=='running': raise HTTPException(status_code=409,detail='索引进行中，不能切换目录')
        return {'root':safe(workspace.set_root,body.path),'allowed_root':str(workspace.ALLOWED)}
@router.post('/import')
async def import_folder(request: Request, files: list[UploadFile] = File(...), confirm: bool = Form(False)):
    from app.settings import guard
    guard(request)
    if not confirm: raise HTTPException(400,detail='需要确认复制文件')
    if not files or len(files)>1000: raise HTTPException(400,detail='文件数量不合法')
    prepared=[]; total=0; seen=set()
    try:
        for upload in files:
            name=upload.filename or ''
            parts=name.split('/')
            rel=PurePosixPath(name)
            if not name or '\\' in name or ':' in name or rel.is_absolute() or any(part in ('','.','..') or any(ord(ch)<32 for ch in part) for part in parts) or rel.suffix.lower() != '.md':
                raise HTTPException(400,detail='仅允许安全相对路径的 Markdown 文件')
            if name in seen: raise HTTPException(400,detail='文件路径重复')
            seen.add(name)
            content=await upload.read(workspace.MAX_FILE+1)
            total+=len(content)
            if len(content)>workspace.MAX_FILE or total>32*1024*1024: raise HTTPException(413,detail='导入内容超出限制')
            try: content.decode('utf-8')
            except UnicodeDecodeError: raise HTTPException(400,detail='Markdown 文件必须为 UTF-8') from None
            prepared.append((rel,content))
    finally:
        for upload in files: await upload.close()
    imports=workspace.PROJECT_ROOT/'imports'
    imports.mkdir(mode=0o700,exist_ok=True)
    if imports.is_symlink() or not imports.resolve().is_relative_to(workspace.PROJECT_ROOT): raise HTTPException(400,detail='导入目录不可用')
    destination=imports/uuid4().hex
    destination.mkdir(mode=0o700)
    try:
        for rel,content in prepared:
            target=destination.joinpath(*rel.parts)
            target.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
            with target.open('xb') as stream: stream.write(content)
            target.chmod(0o600)
        with workspace.db() as conn:
            conn.executemany('INSERT INTO imported_files(root,path,raw,digest) VALUES(?,?,?,?)',[(str(destination),rel.as_posix(),content,hashlib.sha256(content).hexdigest()) for rel,content in prepared])
    except Exception:
        shutil.rmtree(destination,ignore_errors=True)
        raise HTTPException(500,detail='复制文件失败') from None
    return {'root':str(destination),'files':len(prepared),'copied':True}

@router.post('/index')
def build():
    with index_lock:
        if index_status['state']=='running': raise HTTPException(status_code=409,detail='索引正在进行')
        index_status.update({'state':'running','root':str(safe(workspace.root)),'scanned':0,'changed':0,'failed':0,'failures':[],'error':None})
    threading.Thread(target=index_worker,daemon=True).start()
    return {'state':'running'}
@router.get('/index/status')
def status():
    with index_lock: return dict(index_status)
@router.get('/files')
def files(): return safe(workspace.files)
@router.get('/file')
def file(path:str, root:str | None=None):
    content,digest=safe(workspace.read,path,root)
    return {'path':path,'content':content,'digest':digest,'root':str(Path(root).resolve()) if root else str(safe(workspace.root))}
@router.get('/search')
def search(q:str): return safe(workspace.search,q)
@router.get('/review')
def review():
    with workspace.db() as conn:
        rows=conn.execute('SELECT id,path,digest,line,excerpt,summary,error FROM review WHERE root=? ORDER BY id DESC',(str(workspace.root()),)).fetchall()
    return [dict(zip(('id','path','digest','line','excerpt','summary','error'),r)) for r in rows]
@router.post('/review')
def select(body:ReviewIn): return safe(workspace.add_review,body.path,body.line,body.excerpt)
@router.post('/digest')
def digest(body:DigestIn):
    if not body.confirm: raise HTTPException(status_code=400,detail='需要确认发送范围及费用')
    with workspace.db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        row=conn.execute('SELECT path,digest,line,excerpt,summary FROM review WHERE id=? AND root=?',(body.id,str(workspace.root()))).fetchone()
        if not row: raise HTTPException(status_code=404,detail='待审核内容不存在')
        path,expected,line,excerpt,cached=row
        if body.digest!=expected: raise HTTPException(status_code=409,detail='确认内容已变化')
        _,actual=safe(workspace.read,path)
        if actual!=expected: raise HTTPException(status_code=409,detail='原文件已变化，请重新选择')
        if cached: return {'cached':True,'result':__import__('json').loads(cached)}
        try: result=llm.generate(prompt('knowledge_digest.md'),{'source':path,'text':excerpt},DigestResult)
        except llm.ModelError as exc:
            conn.execute('UPDATE review SET error=? WHERE id=?',(str(exc),body.id)); conn.commit()
            raise HTTPException(status_code=503,detail=str(exc)) from exc
        conn.execute('UPDATE review SET summary=?,error=NULL WHERE id=?',(result.model_dump_json(),body.id))
        return {'cached':False,'result':result.model_dump()}
