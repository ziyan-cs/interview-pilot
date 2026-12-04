import threading
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from app import workspace, llm
from app.main import prompt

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

@router.post('/config')
def set_root(body:RootIn):
    with index_lock:
        if index_status['state']=='running': raise HTTPException(status_code=409,detail='索引进行中，不能切换目录')
        return {'root':safe(workspace.set_root,body.path),'allowed_root':str(workspace.ALLOWED)}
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
def file(path:str):
    content,digest=safe(workspace.read,path)
    return {'path':path,'content':content,'digest':digest}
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
