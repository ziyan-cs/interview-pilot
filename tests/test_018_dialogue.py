"""新会话状态机：隔离数据库和模拟模型，区别于迁移前会话回归。"""
import json
import pytest
from fastapi.testclient import TestClient
from app import llm
from app.main import app
from app.database import Session
from app.models import Interview
from app.schemas import Advice
from tests.test_interview import fake

@pytest.fixture
def current_client(monkeypatch):
    monkeypatch.setattr(llm,'generate',fake)
    with TestClient(app) as client:
        yield client

def send(client,session,n,text):
    response=client.post(f"/api/v1/interviews/{session['id']}/answers",json={'request_id':str(n),'question_id':session['current_question_id'],'text':text})
    assert response.status_code==200,response.text
    return response.json()

def test_full_stages_generated_goals_and_evidence(current_client,monkeypatch):
    calls=[]
    def model(prompt,payload,schema):
        if schema is not Advice: return fake(prompt,payload,schema)
        calls.append(payload)
        if payload['stage']=='closing': return Advice(action='finish',question='感谢你的提问，今天就到这里。')
        if payload['stage']=='opening': return Advice(action='next',question='结合你的经历，我们先聊聊资源管理，你如何理解？')
        return Advice(action='next',question='接下来结合你的经历，聊聊另一个考察点。')
    monkeypatch.setattr(llm,'generate',model)
    session=current_client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex'}).json()
    assert session['stage']=='opening' and session['completed_questions']==0
    assert current_client.post(f"/api/v1/interviews/{session['id']}/finish").status_code==409
    iid=session['id']
    with Session() as db:
        ids=json.loads(db.get(Interview,iid).question_ids)
        categories=[json.loads(db.get(Interview,iid).question_snapshots)[qid]['category'] for qid in ids]
    assert set(categories)=={'technical','project','scenario','behavioral'}
    session=send(current_client,session,'intro','我最近学习了 C++ 资源管理。')
    assert session['stage']=='exploration' and session['completed_questions']==0
    assert session['messages'][-1]['text'].startswith('结合你的经历')
    for n in range(4):
        session=send(current_client,session,n,'我结合实际情况说明自己的理解。')
        assert session['completed_questions']==n+1
    assert session['status']=='active' and session['stage']=='closing'
    assert session['current_question_id']==ids[-1]
    assert [m['question_id'] for m in session['messages'] if m['speaker']=='student' and m['phase'] not in ('opening','closing')]==ids
    session=send(current_client,session,'closing','岗位是否重视代码评审？')
    assert session['stage']=='evaluation' and session['status']=='completed'
    report=current_client.post(f'/api/v1/interviews/{iid}/finish')
    assert report.status_code==200 and not report.json()['report']['unanswered_question_ids']
    assert calls[0]['stage']=='opening' and calls[0]['next_goal']['id']==ids[0]
    assert calls[-1]['stage']=='closing'

@pytest.mark.parametrize('pid,role',[('alex','cpp'),('claire','web'),('victor','cpp'),('ethan','web'),('grace','web'),('marcus','cpp')])
def test_same_answer_reaches_each_distinct_role(current_client,monkeypatch,pid,role):
    captured=[]
    def model(prompt,payload,schema):
        captured.append(payload)
        return Advice(action='followup',question='请结合你刚才的经历说说具体处理过程？')
    monkeypatch.setattr(llm,'generate',model)
    session=current_client.post('/api/v1/interviews',json={'role_id':role,'interviewer_id':pid}).json()
    session=send(current_client,session,'open','我参与过一个服务项目，处理过性能问题。')
    session=send(current_client,session,'answer','我参与过一个服务项目，处理过性能问题。')
    assert captured[-1]['interviewer']['id']==pid
    assert captured[-1]['role_strategy']
    assert captured[-1]['conversation'][-1]['text']=='我参与过一个服务项目，处理过性能问题。'
    assert session['stage']=='discussion' and session['followups']==1


def test_budget_scope_and_explicit_unable(current_client,monkeypatch):
    captured=[]
    def model(prompt,payload,schema):
        captured.append(payload)
        return Advice(action='followup',question='能再展开一下吗？')
    monkeypatch.setattr(llm,'generate',model)
    session=current_client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex'}).json()
    session=send(current_client,session,'open','我学过后端。')
    session=send(current_client,session,'one','一个技术回答')
    session=send(current_client,session,'two','继续说明')
    assert session['followups']==2
    session=send(current_client,session,'three','进一步解释')
    assert captured[-1]['progress']['must_move_on'] and session['completed_questions']==1 and session['followups']==0
    session=send(current_client,session,'unknown','这个问题我不会。')
    assert captured[-1]['progress']['must_move_on'] and session['completed_questions']==2
    assert current_client.post('/api/v1/interviews',json={'role_id':'cpp','mode':'special','focus':'不存在的专项范围','question_count':1}).status_code==422


def test_current_session_knowledge_consent_and_report(current_client,monkeypatch,tmp_path):
    from app import workspace
    project=tmp_path/'project';project.mkdir()
    notes=tmp_path/'notes';notes.mkdir()
    (notes/'vector.md').write_text('# 测试\n\nvector 扩容时迭代器可能失效。',encoding='utf-8')
    monkeypatch.setattr(workspace,'PROJECT_ROOT',project)
    monkeypatch.setattr(workspace,'ALLOWED',project)
    monkeypatch.setattr(workspace,'STORE',tmp_path/'index')
    workspace.authorize_root(str(notes));workspace.set_root(str(notes));workspace.build()
    workspace.configure_source(str(notes),['cpp'],['alex'],True)
    captured=[]
    def model(prompt,payload,schema):
        captured.append(payload)
        if schema is Advice: return Advice(action='next',question='请说说 vector 扩容。')
        return fake(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',model)
    session=current_client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex'}).json()
    session=send(current_client,session,'intro','我了解 C++。')
    body={'request_id':'answer','question_id':session['current_question_id'],'text':'vector 扩容时迭代器可能失效。'}
    endpoint=f"/api/v1/interviews/{session['id']}"
    preview=current_client.post(endpoint+'/knowledge-preview',json=body).json()
    assert preview['items'] and preview['token']
    assert current_client.post(endpoint+'/answers',json={**body,'text':'被改动','knowledge_token':preview['token']}).status_code==409
    assert current_client.post(endpoint+'/answers',json={**body,'knowledge_token':preview['token']}).status_code==200
    assert any(x['source_type']=='user_markdown' for x in captured[-1]['knowledge'])
    report=current_client.post(endpoint+'/finish')
    assert report.status_code==200
    assert any(x.get('usage')=='interview_only' for x in report.json()['report']['knowledge_evidence'])
    assert all(x['source_type']!='user_markdown' for x in captured[-1]['knowledge'])


def test_opening_voice_preserves_confirmation_and_question_budget(current_client,monkeypatch):
    from app import voice
    from tests.test_voice import make_wav
    monkeypatch.setattr(voice,'transcribe',lambda data: ('合成语音介绍',{'duration_seconds':1,'emotion':{'status':'unavailable'}}))
    monkeypatch.setattr(llm,'generate',lambda prompt,payload,schema: Advice(action='next',question='请说明你的思路。'))
    session=current_client.post('/api/v1/interviews',json={'role_id':'cpp'}).json()
    iid=session['id'];qid=session['current_question_id']
    result=current_client.post(f'/api/v1/interviews/{iid}/transcriptions',data={'question_id':qid},files={'audio':('test.wav',make_wav(),'audio/wav')})
    assert result.status_code==201 and result.json()['requires_confirmation']
    assert len(current_client.get(f'/api/v1/interviews/{iid}').json()['messages'])==1
    body={'request_id':'voice','question_id':qid,'text':'确认后的语音介绍','transcription_id':result.json()['id']}
    response=current_client.post(f'/api/v1/interviews/{iid}/answers',json=body)
    assert response.status_code==200 and response.json()['completed_questions']==0
    assert current_client.post(f'/api/v1/interviews/{iid}/answers',json=body).json()==response.json()


def test_closing_voice_preview_and_state_change(current_client, monkeypatch):
    from app import voice
    from tests.test_voice import make_wav
    monkeypatch.setattr(voice,'transcribe',lambda data: ('合成提问',{'duration_seconds':1}))
    session=current_client.post('/api/v1/interviews',json={'role_id':'cpp'}).json()
    iid=session['id']
    with Session.begin() as db:
        interview=db.get(Interview,iid)
        interview.question_index=len(json.loads(interview.question_ids))
        interview.stage='closing'
    session=current_client.get(f'/api/v1/interviews/{iid}').json()
    qid=session['current_question_id']
    def upload():
        return current_client.post(f'/api/v1/interviews/{iid}/transcriptions',data={'question_id':qid},files={'audio':('test.wav',make_wav(),'audio/wav')})
    preview=upload()
    assert preview.status_code==201 and preview.json()['requires_confirmation']
    assert current_client.get(f'/api/v1/interviews/{iid}').json()['stage']=='closing'
    def changes_state(data):
        with Session.begin() as db:
            db.get(Interview,iid).followups+=1
        return '过期转写',{'duration_seconds':1}
    monkeypatch.setattr(voice,'transcribe',changes_state)
    assert upload().status_code==409
