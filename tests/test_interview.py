import threading
import pytest
import httpx
from fastapi.testclient import TestClient

from app.main import app
from app import llm
from app.schemas import Advice, Evaluation

def fake(prompt, payload, schema):
    if schema is Advice: return Advice(action='followup', followup='请结合具体细节说明？')
    ids=[m['id'] for m in payload['messages'] if m['speaker']=='student']
    dim={'score':70,'analysis':'依据回答评价','evidence_ids':ids[:1]}
    return Evaluation.model_validate({**{k:dim for k in ('technical_correctness','depth','logic','relevance','expression')},'strengths':['有尝试'],'technical_errors':[],'knowledge_gaps':[],'improvements':['补充例子'],'learning_tasks':['复习基础']})
@pytest.fixture
def client(monkeypatch):
    # 原有回归用例验证迁移前会话语义；018 的新阶段另有独立端到端测试。
    class LegacySessionClient(TestClient):
        def post(self, url, **kwargs):
            result=super().post(url,**kwargs)
            if url=='/api/v1/interviews' and result.status_code==201:
                from app.database import Session
                from app.models import Interview, Message
                from app.main import interview_question
                from sqlalchemy import select
                iid=result.json()['id']
                with Session.begin() as db:
                    session=db.get(Interview,iid)
                    session.stage=None
                    first=db.scalar(select(Message).where(Message.interview_id==iid))
                    first.phase=None
                    first.text=interview_question(db,session,first.question_id).content
                return httpx.Response(201,json=super().get('/api/v1/interviews/'+iid).json())
            return result
    monkeypatch.setattr(llm,'generate',fake)
    with LegacySessionClient(app) as c: yield c

def create(c,role='cpp'):
    r=c.post('/api/v1/interviews',json={'role_id':role}); assert r.status_code==201, r.text
    return r.json()
def submit(c, session, n):
    return c.post('/api/v1/interviews/'+session['id']+'/answers',json={'question_id':session['current_question_id'],'request_id':str(n),'text':'我的回答'})
def test_flow(client):
    assert client.get('/api/v1/health').json()['status']=='ok'
    assert len(client.get('/api/v1/roles').json())==2
    assert client.post('/api/v1/interviews',json={'role_id':'missing'}).status_code==404
    assert client.post('/api/v1/interviews',json={}).status_code==422
    assert client.get('/api/v1/interviews/missing').status_code==404
    for role in ('cpp','web'):
        s=create(client,role); iid=s['id']
        first=submit(client,s,1); assert first.status_code==200,first.text
        repeat=submit(client,s,1); assert repeat.json()==first.json()
        s=first.json(); assert s['followups']==1
        s=submit(client,s,2).json(); assert s['followups']==2
        s=submit(client,s,3).json(); assert s['completed_questions']==1 and s['followups']==0
        assert client.get('/api/v1/interviews/'+iid).json()==s
        r=client.post('/api/v1/interviews/'+iid+'/finish'); assert r.status_code==200,r.text
        assert r.json()['report']['overall_score']==70
        assert len(r.json()['report']['unanswered_question_ids'])==3
        assert client.get('/api/v1/interviews/'+iid+'/report').json()['status']=='ready'
        assert submit(client,s,4).status_code==409
    assert len(client.get('/api/v1/interviews').json())>=2

def test_failure_retry(client,monkeypatch):
    s=create(client); iid=s['id']
    def failure(*args): raise llm.ModelError('模拟超时')
    monkeypatch.setattr(llm,'generate',failure)
    assert submit(client,s,1).status_code==503
    assert len([m for m in client.get('/api/v1/interviews/'+iid).json()['messages'] if m['speaker']=='student'])==1
    monkeypatch.setattr(llm,'generate',fake)
    assert submit(client,s,1).status_code==200
    monkeypatch.setattr(llm,'generate',failure)
    assert client.post('/api/v1/interviews/'+iid+'/finish').status_code==503
    assert client.get('/api/v1/interviews/'+iid+'/report').json()['status']=='failed'
    monkeypatch.setattr(llm,'generate',fake)
    assert client.post('/api/v1/interviews/'+iid+'/report/retry').status_code==200

def test_bad_evidence(client,monkeypatch):
    s=create(client); submit(client,s,1)
    def bad(prompt,payload,schema):
        result=fake(prompt,payload,schema); result.logic.evidence_ids=['不存在']; return result
    monkeypatch.setattr(llm,'generate',bad)
    assert client.post('/api/v1/interviews/'+s['id']+'/finish').status_code==503

def test_concurrent(client,monkeypatch):
    entered=threading.Event(); release=threading.Event()
    def slow(*args): entered.set(); release.wait(5); return fake(*args)
    monkeypatch.setattr(llm,'generate',slow)
    s=create(client); responses=[]
    thread=threading.Thread(target=lambda: responses.append(submit(client,s,1)))
    thread.start(); assert entered.wait(5)
    assert submit(client,s,2).status_code==409
    release.set(); thread.join(5)
    assert responses[0].status_code==200

def test_model_validation(monkeypatch):
    monkeypatch.setattr(llm.config,'API_KEY','test'); monkeypatch.setattr(llm.config,'MODEL','test')
    class Response:
        status_code=200
        def raise_for_status(self): pass
        def json(self): return {'choices':[{'finish_reason':'stop','message':{'content':'invalid'}}]}
    monkeypatch.setattr(llm.httpx,'post',lambda *a,**kw: Response())
    with pytest.raises(llm.ModelError): llm.generate('','',Advice)
    with pytest.raises(Exception): Evaluation.model_validate({'technical_correctness':{'score':101,'analysis':'x','evidence_ids':['a']}})

def test_timeout_and_score(monkeypatch):
    import httpx
    monkeypatch.setattr(llm.config,'API_KEY','test'); monkeypatch.setattr(llm.config,'MODEL','test')
    calls=[]
    def timeout(*a,**kw): calls.append(1); raise httpx.ReadTimeout('timeout')
    monkeypatch.setattr(llm.httpx,'post',timeout)
    with pytest.raises(llm.ModelError,match='超时'): llm.generate('',{},Advice)
    assert len(calls)==2
    dim={'score':101,'analysis':'x','evidence_ids':['x']}
    with pytest.raises(ValueError):
        Evaluation.model_validate({**{k:dim for k in ('technical_correctness','depth','logic','relevance','expression')},'strengths':[],'technical_errors':[],'knowledge_gaps':[],'improvements':[],'learning_tasks':[]})

def test_restart_recovery(monkeypatch):
    monkeypatch.setattr(llm,'generate',fake)
    with TestClient(app) as c:
        session=create(c)
        assert submit(c,session,1).status_code==200
    with TestClient(app) as c:
        restored=c.get('/api/v1/interviews/'+session['id'])
        assert restored.status_code==200
        assert len([m for m in restored.json()['messages'] if m['speaker']=='student'])==1

def test_four_questions_complete(client,monkeypatch):
    def next_question(prompt,payload,schema):
        if schema is Advice: return Advice(action='next')
        return fake(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',next_question)
    s=create(client,'web')
    for n in range(4):
        result=submit(client,s,n); assert result.status_code==200
        s=result.json()
    assert s['status']=='completed' and s['completed_questions']==4
    assert client.post('/api/v1/interviews/'+s['id']+'/finish').json()['status']=='ready'
