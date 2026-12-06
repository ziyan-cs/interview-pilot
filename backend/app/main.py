import json
import hashlib
import re
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request, UploadFile, File, Form, Query
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy import select, text
from app import config, llm, knowledge, voice, online_search, planning, question_markdown, rag_approval, frontmatter, coach, mentor
from app.database import Base, Session, engine
from app.models import Role, Question, Interview, Message, Report, Transcription, InterviewerProfile, InterviewerTombstone, now
from app.schemas import CreateInterview, AnswerIn, Advice, Evaluation, RoleOut, InterviewOut, ReportOut, HistoryOut, TranscriptionOut, KnowledgeOut, GrowthOut, InterviewerData, InterviewerOut, QuestionInput

ROOT = config.BACKEND
rubrics = json.loads((ROOT/'data/rubrics.json').read_text(encoding='utf-8'))

def uid(): return uuid.uuid4().hex
def question_seed():
    folder=ROOT.parent/'resources'/'questions'
    if not folder.is_dir():
        return json.loads((ROOT/'data/questions.json').read_text(encoding='utf-8'))
    rows=[]
    for path in sorted(folder.glob('*/*/*.md')):
        row,content,_=frontmatter.parse(path.read_text(encoding='utf-8'))
        row['content']=content
        if not row.get('id') or not row['content']: raise ValueError(f'题库内容无效：{path.name}')
        rows.append(row)
    if not rows: raise ValueError('内置 Markdown 题库为空')
    return rows

def load_data():
    # 本地文件是题库来源；停用已移除题目，但保留历史外键和历史对话。
    with Session.begin() as db:
        for filename, model in [('roles.json',Role),('questions.json',Question)]:
            rows=question_seed() if model is Question else json.loads((ROOT/'data'/filename).read_text(encoding='utf-8'))
            if model is Question:
                for old in db.scalars(select(Question)):
                    if not old.user_modified: old.active = False
            for row in rows:
                if model is Role: row['skills'] = json.dumps(row['skills'], ensure_ascii=False)
                if model is Question:
                    for key in ('followups','knowledge_ids','interviewer_ids'):
                        if key in row and isinstance(row[key],list): row[key]=json.dumps(row[key],ensure_ascii=False)
                item=db.get(model,row['id'])
                if item:
                    if model is not Question or not item.user_modified:
                        for key, value in row.items(): setattr(item,key,value)
                        if model is Question: item.active=True
                else:
                    db.add(model(**row))
            db.flush()
        existing = list(db.scalars(select(InterviewerProfile)))
        existing_ids = {item.id for item in existing}
        deleted = list(db.scalars(select(InterviewerTombstone)))
        deleted_ids = {item.id for item in deleted}
        deleted_names = {item.name for item in deleted}
        existing_names = {json.loads(item.data).get('name') for item in existing}
        for order, data in enumerate(json.loads((ROOT/'data/interviewers.json').read_text(encoding='utf-8'))):
            if data['id'] not in existing_ids and data['name'] not in existing_names and data['id'] not in deleted_ids and data['name'] not in deleted_names:
                pid=data['id']; profile={k:v for k,v in data.items() if k!='id'}
                db.add(InterviewerProfile(id=pid,data=json.dumps(profile,ensure_ascii=False),builtin=True,sort_order=order))
                existing_names.add(data['name'])
@asynccontextmanager
async def lifespan(app):
    from alembic import command
    from alembic.config import Config
    migration = Config(str(ROOT / "alembic.ini"))
    migration.set_main_option("script_location", str(ROOT / "migrations"))
    command.upgrade(migration, "head")
    from app import settings
    settings.load()
    load_data()
    from app import workspace
    workspace.migrate_legacy_project_paths()
    # 仅首次初始化项目自带目录，不扫描用户后来选择的外部目录。
    try:
        if workspace.root() == workspace.PROJECT_ROOT and not workspace.files(check=False):
            workspace.build()
    except ValueError:
        pass  # 不支持安全目录读取时保留原有明确错误提示。
    # 单进程部署：重启后释放上次中断的生成，已保存的回答仍可重试。
    with Session.begin() as db:
        for item in db.scalars(select(Interview).where(Interview.pending_request != None)):
            item.pending_request = None
        for report in db.scalars(select(Report).where(Report.status == 'generating')):
            report.status, report.error = 'failed', '服务重启中断生成，请重试'
    yield
app = FastAPI(title='Interview Pilot', version='0.2.0', lifespan=lifespan,
    description='本地单用户面试 API。文字回答会发送给模型服务；音频仅在本地临时处理。',
    openapi_tags=[{'name':name,'description':description} for name,description in [
        ('健康检查','检查服务是否可用'),('系统设置','本机模型与面试设置'),('题库','本机题库管理'),('岗位','查询可用岗位'),('面试官','管理虚拟面试官资料'),('面试','创建、恢复、回答、结束与历史'),
        ('语音','本地转写与人工确认'),('报告','评估报告查询与重试'),('知识库','检索岗位资料'),('知识工作台','只读本地知识与审核'),('成长','查询岗位历史评分')]])
app.include_router(coach.router)
app.include_router(mentor.router)

_ERROR_DESCRIPTIONS = {404:'资源不存在',409:'会话状态冲突',413:'音频超过大小限制',422:'输入参数或音频不合法',503:'模型或本地识别服务不可用'}
def error_docs(*codes):
    return {code:{'description':_ERROR_DESCRIPTIONS[code], 'content':{'application/json':{'example':{'error':{'code':'error_code','message':_ERROR_DESCRIPTIONS[code]}}}}} for code in codes}

class Problem(Exception):
    def __init__(self, status, code, message): self.status,self.code,self.message=status,code,message
@app.exception_handler(Problem)
def problem_handler(request: Request, exc: Problem):
    return JSONResponse(status_code=exc.status, content={'error':{'code':exc.code,'message':exc.message}})
@app.exception_handler(RequestValidationError)
def validation_handler(request: Request, exc: RequestValidationError):
    if request.url.path.startswith('/api/v1/settings'):
        return JSONResponse(status_code=422, content={'error':{'code':'invalid_input','message':'设置参数不合法'}})
    return JSONResponse(status_code=422, content={'error':{'code':'invalid_input','message':'请求参数不合法','details':json.loads(json.dumps(exc.errors(), default=str))}})
def fail(status, code, message): raise Problem(status,code,message)
def get_interview(db, iid):
    item = db.get(Interview,iid)
    if not item: fail(404,'not_found','面试不存在')
    return item
def ordered_messages(db, iid):
    return list(db.scalars(select(Message).where(Message.interview_id==iid).order_by(Message.created_at, Message.id)))
def message_dict(m):
    return {'id':m.id,'question_id':m.question_id,'speaker':m.speaker,'text':m.text,'request_id':m.request_id,'transcription_id':m.transcription_id,'created_at':m.created_at.isoformat(),'phase':m.phase,'knowledge':json.loads(m.knowledge) if m.knowledge else []}
def snapshot(db, interview):
    messages = ordered_messages(db, interview.id)
    return {'id':interview.id,'role_id':interview.role_id,'interviewer_id':interview.interviewer_id,'interviewer_snapshot':json.loads(interview.interviewer_snapshot) if interview.interviewer_snapshot else None,'status':interview.status,'finished_at':interview.finished_at.isoformat() if interview.finished_at else None,'completed_questions':min(interview.question_index,len(json.loads(interview.question_ids))),'question_total':len(json.loads(interview.question_ids)),'followups':interview.followups,'stage':interview.stage,'current_question_id':current_question_id(interview),'messages':[{**message_dict(m), 'knowledge': json.loads(m.knowledge) if m.speaker == 'student' and m.knowledge else []} for m in messages]}
def current_question_id(interview):
    ids=json.loads(interview.question_ids)
    if interview.status!='active' or not ids: return None
    if interview.stage=='closing': return ids[-1]
    return ids[interview.question_index] if interview.question_index<len(ids) else None

def lock_db(db): db.execute(text('BEGIN IMMEDIATE'))
def question_data(q):
    data={key:getattr(q,key) for key in ('id','role_id','category','content','points','difficulty','evaluation','reference','review_status','source','title')}
    for key in ('followups','knowledge_ids','interviewer_ids'): data[key]=json.loads(getattr(q,key) or '[]')
    return data

def question_storage(body):
    data=body.model_dump()
    for key in ('followups','knowledge_ids','interviewer_ids'): data[key]=json.dumps(data[key],ensure_ascii=False)
    return data

def interview_question(db, interview, question_id):
    from types import SimpleNamespace
    saved=json.loads(interview.question_snapshots or '{}').get(question_id)
    if saved: return SimpleNamespace(**saved)
    return db.get(Question,question_id)

def question_list(q,field):
    value=getattr(q,field,[])
    return json.loads(value or '[]') if isinstance(value,str) else (value or [])

def explicitly_unable(answer):
    return bool(re.fullmatch(r'\s*(?:这个|这题|这个问题)?\s*(?:我)?(?:不会|不清楚|不知道|不太懂|没有了解|没接触过|不了解)(?:，?(?:抱歉|暂时不会|可以换一题吗))?[。！!？?\s]*',answer))

def add_question(db, interview):
    q = interview_question(db,interview,json.loads(interview.question_ids)[interview.question_index])
    db.add(Message(id=uid(), interview_id=interview.id,question_id=q.id,speaker='assistant',text=q.content))
def prompt(name): return (ROOT/'app/prompts'/name).read_text(encoding='utf-8')

@app.get('/api/v1/health', tags=['健康检查'], summary='检查服务状态', description='仅表示进程可响应，不验证 DeepSeek 或语音模型。')
def health(): return {'status':'ok'}
@app.get('/api/v1/roles', response_model=list[RoleOut], tags=['岗位'], summary='获取岗位列表')
def roles():
    with Session() as db:
        return [{'id':r.id,'name':r.name,'description':r.description,'skills':json.loads(r.skills),'rubric':r.rubric} for r in db.scalars(select(Role).order_by(Role.id))]

def validate_interviewer(body):
    data=body.model_dump()
    if not data['name'].strip() or not data['identity'].strip(): fail(422,'invalid_input','姓名和职业身份不能为空')
    if data['avatar'] and not re.fullmatch(r'/avatars/interviewers/[A-Za-z0-9_-]+\.png',data['avatar']):
        fail(422,'invalid_input','头像须使用本地面试官素材路径')
    return data

def comparison_key(interview):
    if not interview.interviewer_snapshot: return None
    profile=json.loads(interview.interviewer_snapshot)
    relevant={key:profile.get(key,'') for key in ('role_id','identity','company','background','specialties','style','difficulty')}
    plan=json.loads(interview.plan) if interview.plan else {'mode':'full','focus':None,'difficulty':None,'question_count':len(json.loads(interview.question_ids))}
    relevant['plan']={key:plan.get(key) for key in ('mode','focus','difficulty','question_count')}
    return hashlib.sha256(json.dumps(relevant,sort_keys=True,ensure_ascii=False).encode()).hexdigest()

from pydantic import BaseModel, Field
class QuestionImport(BaseModel):
    documents: list[str] = Field(min_length=1,max_length=100)
    confirm: bool = False

def preview_questions(db, documents):
    result=[]; seen=set()
    for text in documents:
        try:
            qid,question=question_markdown.parse(text)
            conflict=bool(db.get(Question,qid)) or qid in seen
            seen.add(qid)
            result.append({'id':qid,'content':question.content,'conflict':conflict,'error':None})
        except ValueError as exc:
            result.append({'id':None,'content':None,'conflict':False,'error':str(exc)})
    return result

@app.post('/api/v1/questions/import/preview',tags=['题库'])
def question_import_preview(request: Request, body:QuestionImport):
    from app.settings import guard
    guard(request)
    with Session() as db: return preview_questions(db,body.documents)

@app.post('/api/v1/questions/import',tags=['题库'])
def question_import(request: Request, body:QuestionImport):
    from app.settings import guard
    guard(request)
    if not body.confirm: fail(422,'confirmation_required','请先确认导入预览')
    with Session.begin() as db:
        preview=preview_questions(db,body.documents)
        if any(row['error'] or row['conflict'] for row in preview): fail(409,'import_conflict','文件存在错误或 ID 冲突，请处理后重新预览')
        for doc in body.documents:
            qid,question=question_markdown.parse(doc)
            db.add(Question(id=qid,user_modified=True,**question_storage(question)))
        return {'imported':len(preview)}

@app.get('/api/v1/questions/{qid}/markdown',tags=['题库'])
def export_question(qid: str,request: Request):
    from app.settings import guard
    guard(request)
    with Session() as db:
        q=db.get(Question,qid)
        if not q: fail(404,'not_found','题目不存在')
        return PlainTextResponse(question_markdown.render(q),media_type='text/markdown',headers={'Content-Disposition':f'attachment; filename="{qid}.md"'})

@app.get('/api/v1/questions',tags=['题库'],summary='管理岗位题库')
def list_questions(request: Request, role_id: str | None=None):
    from app.settings import guard
    guard(request)
    if role_id and role_id not in ('cpp','web'): fail(422,'invalid_input','岗位无效')
    with Session() as db:
        query=select(Question).order_by(Question.role_id,Question.category,Question.id)
        if role_id: query=query.where(Question.role_id==role_id)
        return [{**question_data(q),'active':q.active} for q in db.scalars(query)]

@app.post('/api/v1/questions',tags=['题库'],status_code=201)
def create_question(request: Request, body: QuestionInput):
    from app.settings import guard
    guard(request)
    with Session.begin() as db:
        q=Question(id=uid(),user_modified=True,**question_storage(body))
        db.add(q); db.flush()
        return {**question_data(q),'active':q.active}

@app.put('/api/v1/questions/{qid}',tags=['题库'])
def edit_question(qid: str, request: Request, body: QuestionInput):
    from app.settings import guard
    guard(request)
    with Session.begin() as db:
        q=db.get(Question,qid)
        if not q: fail(404,'not_found','题目不存在')
        for key,value in question_storage(body).items(): setattr(q,key,value)
        q.user_modified=True
        return {**question_data(q),'active':q.active}

@app.get('/api/v1/interviewers',response_model=list[InterviewerOut],tags=['面试官'])
def list_interviewers():
    with Session() as db:
        return [{'id':p.id,'builtin':p.builtin,**json.loads(p.data)} for p in db.scalars(select(InterviewerProfile).order_by(InterviewerProfile.sort_order,InterviewerProfile.id))]

@app.post('/api/v1/interviewers',status_code=201,response_model=InterviewerOut,tags=['面试官'])
def create_interviewer(body:InterviewerData):
    data=validate_interviewer(body);pid=uid()
    with Session.begin() as db: db.add(InterviewerProfile(id=pid,data=json.dumps(data,ensure_ascii=False),builtin=False,sort_order=100))
    return {'id':pid,'builtin':False,**data}

@app.put('/api/v1/interviewers/{pid}',response_model=InterviewerOut,tags=['面试官'])
def update_interviewer(pid:str,body:InterviewerData):
    data=validate_interviewer(body)
    with Session.begin() as db:
        profile=db.get(InterviewerProfile,pid)
        if not profile: fail(404,'not_found','面试官不存在')
        profile.data=json.dumps(data,ensure_ascii=False); builtin=profile.builtin
    return {'id':pid,'builtin':builtin,**data}

@app.delete('/api/v1/interviewers/{pid}',tags=['面试官'],summary='删除面试官并保留历史快照')
def delete_interviewer(pid:str):
    with Session.begin() as db:
        profile=db.get(InterviewerProfile,pid)
        if not profile: fail(404,'not_found','面试官不存在')
        name=json.loads(profile.data).get('name','')
        marker=db.get(InterviewerTombstone,pid)
        if marker: marker.name=name
        else: db.add(InterviewerTombstone(id=pid,name=name))
        db.delete(profile)
    return {'ok':True}

@app.post('/api/v1/interviews', status_code=201, response_model=InterviewOut, tags=['面试'], summary='创建面试并返回首题', responses=error_docs(404,422,503))
def create(body: CreateInterview):
    with Session.begin() as db:
        if not db.get(Role,body.role_id): fail(404,'role_not_found','岗位不存在')
        profile=None
        if body.interviewer_id:
            item=db.get(InterviewerProfile,body.interviewer_id)
            if not item: fail(404,'not_found','面试官不存在')
            profile={'id':item.id,**json.loads(item.data)}
            if profile['role_id']!=body.role_id: fail(422,'invalid_input','面试岗位与面试官配置不一致')
        effective=body.model_copy(update={'question_count':body.question_count if body.question_count is not None else config.DEFAULT_QUESTION_COUNT,'difficulty':body.difficulty if 'difficulty' in body.model_fields_set else config.DEFAULT_DIFFICULTY})
        try:
            selected=planning.plan(db,effective,profile)
        except ValueError as exc:
            fail(422,'question_missing',str(exc))
        ids=[q.id for q in selected]
        question_snapshots={q.id:question_data(q) for q in selected}
        params={'mode':effective.mode,'focus':effective.focus,'difficulty':effective.difficulty,'question_count':len(ids),'max_followups':config.MAX_FOLLOWUPS}
        interview=Interview(id=uid(),role_id=body.role_id,interviewer_id=body.interviewer_id,interviewer_snapshot=json.dumps(profile,ensure_ascii=False) if profile else None,question_ids=json.dumps(ids),question_snapshots=json.dumps(question_snapshots,ensure_ascii=False),plan=json.dumps(params,ensure_ascii=False),status='active',question_index=0,followups=0,stage='opening')
        db.add(interview); db.flush()
        openings={'alex':'你好，这轮我们聊聊后端基础和实际开发中的技术细节。先介绍一下你最近接触过的相关工作或学习经历吧。','claire':'你好，今天会结合前端实现和工程实践交流。先说说你最近做过或学习过的前端内容吧。','victor':'你好，这轮会关注系统设计和技术取舍。先介绍一段你熟悉的系统或相关学习经历吧。','ethan':'你好，今天想通过具体经历了解你的工程实践。先介绍一个你熟悉的项目或练习吧。','grace':'你好，这轮主要聊经历、沟通与成长。先简单介绍一下你自己和近期经历吧。','marcus':'你好，这轮会结合工程判断和协作展开。先谈谈你最近的学习或项目经历吧。'}
        opening=openings.get(body.interviewer_id,'你好，这轮会结合岗位能力和实际经历交流。先介绍一下你的相关学习或项目经历吧。') if planning.dialogue_guidance(profile) else '你好，这轮会结合岗位能力和实际经历交流。先介绍一下你的相关学习或项目经历吧。'
        db.add(Message(id=uid(),interview_id=interview.id,question_id=ids[0],speaker='assistant',text=opening,phase='opening')); db.flush()
        return snapshot(db,interview)
@app.get('/api/v1/interviews', response_model=list[HistoryOut], tags=['面试'], summary='获取面试历史', description='可按岗位筛选，limit 范围 1–100，offset 从 0 开始。', responses=error_docs(422))
def history(role_id: str | None=None, limit: int=50, offset: int=0, interviewer_id: str | None=None):
    if not 1 <= limit <= 100 or offset < 0: fail(422,'invalid_input','分页参数无效')
    with Session() as db:
        query=select(Interview).order_by(Interview.created_at.desc()).limit(limit).offset(offset)
        if role_id: query=query.where(Interview.role_id==role_id)
        if interviewer_id: query=query.where(Interview.interviewer_id==interviewer_id)
        result=[]
        for i in db.scalars(query):
            report=db.get(Report,i.id)
            first=db.scalar(select(Message).where(Message.interview_id==i.id,Message.speaker=='assistant',Message.phase.in_(['exploration','discussion'])).order_by(Message.created_at,Message.id).limit(1))
            if not first: first=db.scalar(select(Message).where(Message.interview_id==i.id,Message.speaker=='assistant').order_by(Message.created_at,Message.id).limit(1))
            data=json.loads(report.data) if report and report.status=='ready' and report.data else {}
            result.append({'id':i.id,'role_id':i.role_id,'status':i.status,'created_at':i.created_at.isoformat(),'report_status':report.status if report else None,'mode':json.loads(i.plan).get('mode','full') if i.plan else 'full','complete':i.question_index>=len(json.loads(i.question_ids)),'topic':first.text if first else None,'overall_score':data.get('overall_score'),'interviewer_id':i.interviewer_id,'interviewer_name':json.loads(i.interviewer_snapshot).get('name') if i.interviewer_snapshot else None,'interviewer_avatar':json.loads(i.interviewer_snapshot).get('avatar') if i.interviewer_snapshot else None})
        return result
@app.get('/api/v1/interviews/{iid}', response_model=InterviewOut, tags=['面试'], summary='获取并恢复面试', responses=error_docs(404))
def get_session(iid: str):
    with Session() as db: return snapshot(db,get_interview(db,iid))
@app.post('/api/v1/interviews/{iid}/knowledge-preview',tags=['知识库'])
def preview_interview_knowledge(iid: str,body: AnswerIn):
    from app import workspace
    if not body.text.strip(): fail(422,'invalid_input','回答不能为空')
    with Session() as db:
        interview=get_interview(db,iid)
        saved=db.scalar(select(Message).where(Message.interview_id==iid,Message.request_id==body.request_id))
        if saved and saved.result: return {'items':[],'token':None}
        if interview.status!='active' or interview.pending_request: fail(409,'session_conflict','面试状态已变化')
        if current_question_id(interview)!=body.question_id: fail(409,'question_conflict','不是当前题目')
        if interview.stage in ('opening','closing'): return {'items':[],'token':None}
        q=interview_question(db,interview,body.question_id)
        items=workspace.retrieve(interview.role_id,interview.interviewer_id,q.content+' '+q.points+' '+body.text)
        return {'items':items,'token':rag_approval.issue(iid,body,items) if items else None}

@app.post('/api/v1/interviews/{iid}/answers', response_model=InterviewOut, tags=['面试'], summary='提交文字或确认后的语音回答', description='新回答使用新 request_id；模型失败或网络中断后以同一 request_id 和完全相同请求重试。语音回答需传 transcription_id。', responses=error_docs(404,409,422,503))
def answer(iid: str, body: AnswerIn):
    if not body.text.strip(): fail(422,'invalid_input','回答不能为空')
    with Session() as db:
        lock_db(db)
        interview=get_interview(db,iid)
        existing=db.scalar(select(Message).where(Message.interview_id==iid,Message.request_id==body.request_id))
        if existing and (existing.text != body.text or existing.question_id != body.question_id or existing.transcription_id != body.transcription_id): fail(409,'request_conflict','请求 ID 已用于其他回答')
        if existing and existing.result:
            result=json.loads(existing.result); db.rollback(); return result
        if interview.status != 'active': fail(409,'session_completed','面试已结束')
        if interview.pending_request: fail(409,'generation_in_progress','会话正在处理回答')
        if current_question_id(interview) != body.question_id: fail(409,'question_conflict','不是当前题目')
        q=interview_question(db,interview,body.question_id)
        approved=[]
        if body.knowledge_token:
            try: approved=rag_approval.validate(body.knowledge_token,iid,body,interview.role_id,interview.interviewer_id,q.content+' '+q.points+' '+body.text)
            except ValueError as exc: fail(409,'knowledge_changed',str(exc))
        if not existing:
            if body.transcription_id:
                transcript=db.get(Transcription,body.transcription_id)
                if not transcript or transcript.interview_id != iid or transcript.question_id != body.question_id:
                    fail(409,'transcription_conflict','转写记录与当前问题不匹配')
                if db.scalar(select(Message).where(Message.transcription_id==body.transcription_id)):
                    fail(409,'transcription_used','该转写已提交')
            existing=Message(id=uid(),interview_id=iid,question_id=body.question_id,speaker='student',text=body.text,request_id=body.request_id,transcription_id=body.transcription_id,phase=interview.stage)
            db.add(existing)
        interview.pending_request=body.request_id
        db.commit()
        q=interview_question(db,interview,body.question_id); role=db.get(Role,interview.role_id)
        evidence=(knowledge.search(role.id,q.content+' '+q.points+' '+body.text,include_ids=question_list(q,'knowledge_ids'))+approved) if interview.stage not in ('opening','closing') else []
        question_text=q.content
        ids=json.loads(interview.question_ids)
        next_index=interview.question_index if interview.stage=='opening' else interview.question_index+1
        next_q=interview_question(db,interview,ids[next_index]) if next_index<len(ids) else None
        payload={'interviewer':json.loads(interview.interviewer_snapshot) if interview.interviewer_snapshot else None,'role':role.name,'rubric':rubrics['roles'][role.id], 'stage':interview.stage or 'discussion','plan':json.loads(interview.plan) if interview.plan else {},'question':q.content,'goal':{'id':q.id,'category':q.category,'points':q.points},'next_goal':{'id':next_q.id,'category':next_q.category,'points':next_q.points,'candidate_question':next_q.content} if next_q else None,'evaluation_points':q.evaluation,'reference_followups':question_list(q,'followups'), 'progress':{'completed_questions':interview.question_index,'followups':interview.followups}, 'conversation':[{'question_id':m.question_id,'speaker':m.speaker,'text':m.text,'phase':m.phase} for m in ordered_messages(db,iid)]}
        from app.models import TrainingTask, TrainingEvidence
        prior=db.scalar(select(TrainingTask).where(TrainingTask.role_id==role.id,TrainingTask.question_id==q.id))
        if prior:
            records=list(db.scalars(select(TrainingEvidence).where(TrainingEvidence.task_id==prior.id).order_by(TrainingEvidence.created_at.desc()).limit(2)))
            payload['related_training']=[{'kind':r.kind,'answer':r.text,'result':r.result} for r in records]
        payload['role_strategy']=planning.dialogue_guidance(payload['interviewer'])
        budget=json.loads(interview.plan).get('max_followups',config.MAX_FOLLOWUPS) if interview.plan else config.MAX_FOLLOWUPS
        payload['progress']['must_move_on']=interview.stage in ('exploration','discussion') and (interview.followups>=budget or explicitly_unable(body.text))
        db.close()
    try:
        if interview.stage not in ('opening','closing'): evidence += online_search.search(role.id, question_text)
        payload['knowledge'] = [{k:v for k,v in item.items() if k not in ('root','digest','matched_terms')} for item in evidence]
        advice=llm.generate(prompt('interviewer.md'),payload,Advice)
        if interview.stage is None and advice.action=='followup' and not advice.followup.strip(): raise llm.ModelError('模型未提供有效追问')
        if interview.stage is not None and not (advice.question.strip() or advice.followup.strip()): raise llm.ModelError('模型未提供有效回复')
    except llm.ModelError as exc:
        with Session.begin() as db:
            i=get_interview(db,iid); i.pending_request=None
        fail(503,'model_error',str(exc))
    with Session() as db:
        lock_db(db); i=get_interview(db,iid)
        # 历史会话保留原有状态机；新会话由后端约束模型提出的交流动作。
        if i.stage is None:
            if advice.action=='followup' and i.followups < (json.loads(i.plan).get('max_followups',config.MAX_FOLLOWUPS) if i.plan else config.MAX_FOLLOWUPS):
                i.followups+=1
                db.add(Message(id=uid(),interview_id=iid,question_id=body.question_id,speaker='assistant',text=advice.followup))
            else:
                i.question_index+=1; i.followups=0
                if i.question_index < len(json.loads(i.question_ids)): add_question(db,i)
                else: i.status='completed'; i.finished_at=now(); db.add(Report(interview_id=iid,status='pending',version=rubrics['version']))
        elif i.stage=='closing':
            db.add(Message(id=uid(),interview_id=iid,question_id=body.question_id,speaker='assistant',text=advice.question.strip() or advice.followup.strip(),phase='closing'))
            i.stage='evaluation'; i.status='completed'; i.finished_at=now(); db.add(Report(interview_id=iid,status='pending',version=rubrics['version']))
        elif i.stage=='opening':
            i.stage='exploration'; i.followups=0
            first=interview_question(db,i,body.question_id)
            opening_question=(advice.question.strip() or advice.followup.strip()) if advice.action=='next' else first.content
            db.add(Message(id=uid(),interview_id=iid,question_id=body.question_id,speaker='assistant',text=opening_question,phase='exploration'))
        else:
            budget=json.loads(i.plan).get('max_followups',config.MAX_FOLLOWUPS) if i.plan else config.MAX_FOLLOWUPS
            unable=explicitly_unable(body.text)
            continue_topic=advice.action in ('followup','clarify','narrow','scenario') and i.followups<budget and not unable
            if continue_topic:
                i.followups+=1; i.stage='discussion'
                db.add(Message(id=uid(),interview_id=iid,question_id=body.question_id,speaker='assistant',text=advice.question.strip() or advice.followup.strip(),phase='discussion'))
            else:
                i.question_index+=1; i.followups=0
                if i.question_index < len(json.loads(i.question_ids)):
                    i.stage='exploration'
                    qnext=interview_question(db,i,json.loads(i.question_ids)[i.question_index])
                    # 追问预算耗尽或明确不会时，模型的追问不得冒充下一目标。
                    text_next=(advice.question.strip() or advice.followup.strip()) if advice.action=='next' else qnext.content
                    db.add(Message(id=uid(),interview_id=iid,question_id=qnext.id,speaker='assistant',text=text_next or qnext.content,phase='exploration'))
                else:
                    i.stage='closing'
                    db.add(Message(id=uid(),interview_id=iid,question_id=body.question_id,speaker='assistant',text='今天的主要交流先到这里。关于这个岗位或面试，你还有什么想问的吗？如果没有，也可以直接告诉我。',phase='closing'))
        i.pending_request=None; db.flush()
        result=snapshot(db,i)
        saved=db.scalar(select(Message).where(Message.interview_id==iid,Message.request_id==body.request_id)); saved.knowledge=json.dumps(evidence,ensure_ascii=False); db.flush(); result=snapshot(db,i); saved.result=json.dumps(result,ensure_ascii=False)
        db.commit(); return result

def generate_report(iid):
    with Session() as db:
        lock_db(db); i=get_interview(db,iid); report=db.get(Report,iid)
        if report.status=='ready': db.rollback(); return report_view(report)
        if report.status=='generating': fail(409,'generation_in_progress','报告正在生成')
        msgs=[m for m in ordered_messages(db,iid) if m.speaker=='student' and m.phase not in ('opening','closing')]
        if not msgs:
            report.status='failed'; report.error='没有学生回答，无法生成评估'; db.commit(); fail(409,'no_answers','没有学生回答，无法生成评估')
        role=db.get(Role,i.role_id)
        all_msgs=ordered_messages(db,iid)
        evidence_by_id={}
        for m in msgs:
            q=interview_question(db,i,m.question_id)
            for doc in knowledge.search(role.id,q.content+' '+q.points+' '+m.text,2,question_list(q,'knowledge_ids')) + (json.loads(m.knowledge) if m.knowledge else []): evidence_by_id[doc['id']]=doc
        evidence=list(evidence_by_id.values())
        payload={'interviewer':json.loads(i.interviewer_snapshot) if i.interviewer_snapshot else None,'role':role.name,'rubric':{'role':rubrics['roles'][role.id],'anchors':rubrics['score_anchors']},'knowledge':[doc for doc in evidence if doc.get('source_type')!='user_markdown'],'messages':[{'id':m.id,'question_id':m.question_id,'speaker':m.speaker,'text':m.text} for m in all_msgs if m.phase not in ('opening','closing')]}
        ids={m.id for m in msgs}; answered={m.question_id for m in msgs}; questions=json.loads(i.question_ids)
        voice_observations=[]
        for m in msgs:
            if m.transcription_id:
                record=db.get(Transcription,m.transcription_id)
                voice_observations.append({'message_id':m.id,**voice.confirmed_observation(m.text,record.text,json.loads(record.metrics))})
        report.status='generating'; report.error=None; report.version=rubrics['version']; db.commit()
    try:
        evaluation=llm.generate(prompt('evaluator.md'),payload,Evaluation)
        for name in rubrics['weights']:
            if not set(getattr(evaluation,name).evidence_ids).issubset(ids): raise llm.ModelError('报告引用了不存在的学生回答')
        data=evaluation.model_dump(); data['overall_score']=round(sum(data[k]['score']*v for k,v in rubrics['weights'].items()),2)
        data['voice_observations']=voice_observations; data['knowledge_evidence']=[{**doc,'usage':'interview_only' if doc.get('source_type')=='user_markdown' else 'report'} for doc in evidence]; data['learning_resources']=[{'id':d['id'],'title':d['title'],'source':d['source'],'source_type':d['source_type']} for d in evidence]; data['rubric_version']=rubrics['version']; data['weights']=rubrics['weights']; data['unanswered_question_ids']=[q for q in questions if q not in answered]
        data['notice']='本报告仅供学习参考，不代表招聘录用结论；未回答题目未评估。'
    except llm.ModelError as exc:
        with Session.begin() as db:
            report=db.get(Report,iid); report.status='failed'; report.error=str(exc)
        fail(503,'model_error',str(exc))
    with Session.begin() as db:
        report=db.get(Report,iid); report.status='ready'; report.data=json.dumps(data,ensure_ascii=False); report.error=None
        interview=get_interview(db,iid)
        questions=json.loads(interview.question_snapshots or '{}')
        answers=[m for m in ordered_messages(db,iid) if m.speaker=='student' and m.phase not in ('opening','closing')]
        coach.make_tasks(db,interview,questions,answers,data)
        return report_view(report)
def report_view(report):
    return {'status':report.status,'report':json.loads(report.data) if report.data else None,'error':report.error,'rubric_version':report.version}
@app.post('/api/v1/interviews/{iid}/finish', response_model=ReportOut, tags=['面试'], summary='结束面试并同步生成报告', description='已完成且报告就绪时返回已有报告。没有回答无法生成报告。', responses=error_docs(404,409,503))
def finish(iid: str):
    with Session() as db:
        lock_db(db); i=get_interview(db,iid)
        if i.pending_request: fail(409,'generation_in_progress','回答正在处理')
        if i.status=='active' and i.stage and not db.scalar(select(Message.id).where(Message.interview_id==iid,Message.speaker=='student',Message.phase.in_(['exploration','discussion'])).limit(1)):
            fail(409,'no_answers','请先回答至少一个考察问题，再结束面试')
        if i.status=='active': i.status='completed'; i.finished_at=now(); i.stage='evaluation' if i.stage else None
        if not db.get(Report,iid): db.add(Report(interview_id=iid,status='pending',version=rubrics['version']))
        db.commit()
    return generate_report(iid)
@app.get('/api/v1/interviews/{iid}/report', response_model=ReportOut, tags=['报告'], summary='查询报告', description='返回 pending、generating、ready 或 failed；语音观察是声学统计和未经验证的模型标签。', responses=error_docs(404))
def get_report(iid: str):
    with Session() as db:
        get_interview(db,iid); r=db.get(Report,iid)
        if not r: fail(404,'report_not_found','面试尚未结束')
        return report_view(r)
@app.post('/api/v1/interviews/{iid}/report/retry', response_model=ReportOut, tags=['报告'], summary='重试失败报告', responses=error_docs(404,409,503))
def retry(iid: str):
    with Session() as db:
        get_interview(db,iid); report=db.get(Report,iid)
        if not report: fail(404,'report_not_found','报告不存在')
        if report.status!='failed': fail(409,'invalid_state','仅失败报告可以重试')
    return generate_report(iid)

@app.get('/api/v1/knowledge/items', response_model=list[KnowledgeOut], tags=['知识库'], summary='浏览内置岗位知识')
def knowledge_items(role_id: str = Query(...)):
    folder={'cpp':'cpp-backend','web':'web-frontend'}.get(role_id)
    if not folder: fail(422,'invalid_input','岗位无效')
    return [{**doc,'score':0} for doc in knowledge.documents(role_id)]

@app.get('/api/v1/knowledge/search', response_model=list[KnowledgeOut], tags=['知识库'], summary='按岗位检索资料', description='role_id 为 cpp 或 web；q 为查询文本，limit 为 1–10；无匹配返回空列表。', responses=error_docs(422))
def search_knowledge(role_id: str = Query(..., description='岗位 ID', examples=['cpp']), q: str = Query(..., description='检索词', examples=['vector 扩容']), limit: int=3):
    if role_id not in ('cpp','web') or not q.strip() or not 1 <= limit <= 10:
        fail(422,'invalid_input','岗位、查询或数量无效')
    return knowledge.search(role_id,q,limit)

@app.get('/api/v1/growth', response_model=GrowthOut, tags=['成长'], summary='查询岗位成长记录', description='仅包含已有报告；不同评分标准版本不应直接比较。', responses=error_docs(404,422))
def growth(role_id: str = Query(..., description='岗位 ID', examples=['cpp'])):
    with Session() as db:
        if not db.get(Role,role_id): fail(404,'role_not_found','岗位不存在')
        rows=db.execute(select(Interview,Report).join(Report,Report.interview_id==Interview.id).where(Interview.role_id==role_id,Report.status=='ready').order_by(Interview.finished_at,Interview.id)).all()
        return {'role_id':role_id,'points':[{'interview_id':i.id,'finished_at':i.finished_at.isoformat() if i.finished_at else None,'rubric_version':r.version,'overall_score':json.loads(r.data)['overall_score'],'complete':i.question_index>=len(json.loads(i.question_ids)),'comparison_key':comparison_key(i),'dimensions':{k:json.loads(r.data)[k]['score'] for k in ('technical_correctness','depth','logic','relevance','expression')},'knowledge_gaps':json.loads(r.data).get('knowledge_gaps',[])} for i,r in rows]}

@app.post('/api/v1/interviews/{iid}/transcriptions', status_code=201, response_model=TranscriptionOut, tags=['语音'], summary='本地转写并返回待确认文本', description='上传 16 位 PCM WAV；音频仅临时处理，不发送给 DeepSeek。返回的文本需用户确认后提交 answers。', responses=error_docs(404,409,413,422,503))
async def create_transcription(iid: str, question_id: str = Form(..., description='当前主问题 ID', examples=['cpp-01']), audio: UploadFile = File(..., description='16 位 PCM WAV，最长 120 秒、最大 24 MiB')):
    # 先校验会话，再读取上传；audio.close() 释放框架可能使用的临时文件。
    with Session() as db:
        interview=get_interview(db,iid)
        if interview.status!='active': fail(409,'session_completed','面试已结束')
        if interview.pending_request: fail(409,'generation_in_progress','会话正在处理回答')
        if current_question_id(interview) != question_id: fail(409,'question_conflict','不是当前题目')
        transcription_state=(interview.stage, interview.followups)
    try:
        chunks=[]; total=0
        while True:
            chunk=await audio.read(1024*1024)
            if not chunk: break
            total+=len(chunk)
            if total > voice.MAX_BYTES: fail(413,'audio_too_large','音频超过 24 MiB')
            chunks.append(chunk)
    finally:
        await audio.close()
    try:
        from starlette.concurrency import run_in_threadpool
        transcript, metrics=await run_in_threadpool(voice.transcribe,b''.join(chunks))
    except voice.VoiceUnavailable as exc:
        fail(503,'audio_unavailable',str(exc))
    except voice.VoiceError as exc:
        fail(422,'audio_error',str(exc))
    except (ImportError, OSError) as exc:
        fail(503,'audio_unavailable','语音依赖不可用，请检查运行环境')
    with Session() as db:
        lock_db(db); interview=get_interview(db,iid)
        if interview.status!='active' or interview.pending_request or current_question_id(interview) != question_id or (interview.stage, interview.followups) != transcription_state:
            fail(409,'question_conflict','转写期间会话已发生变化')
        record=Transcription(id=uid(),interview_id=iid,question_id=question_id,text=transcript,metrics=json.dumps(metrics,ensure_ascii=False))
        db.add(record); db.commit()
        return {'id':record.id,'question_id':record.question_id,'text':record.text,'metrics':metrics,'requires_confirmation':True}

# 延迟注册，避免路由模块在初始化时循环引用。
from app.workspace_routes import router as workspace_router
app.include_router(workspace_router)
from app.settings import router as settings_router
app.include_router(settings_router)


# Release frontend shares the API origin; never turn missing API paths into HTML.
from fastapi.responses import FileResponse
from fastapi import HTTPException

@app.get('/{path:path}', include_in_schema=False)
def frontend_page(path: str):
    if path == 'api' or path.startswith('api/') or path in ('docs','openapi.json','redoc'):
        raise HTTPException(404, 'Not Found')
    base=(config.ROOT/'frontend'/'dist').resolve()
    candidate=(base/path).resolve()
    if not candidate.is_relative_to(base): raise HTTPException(404, 'Not Found')
    if candidate.is_file(): return FileResponse(candidate)
    if Path(path).suffix: raise HTTPException(404, 'Not Found')
    index=base/'index.html'
    if not index.is_file(): raise HTTPException(404, '前端未构建')
    return FileResponse(index)
