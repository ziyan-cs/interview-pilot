from fastapi.testclient import TestClient
from app.main import app
from app import llm
from app.coach import CoachReply
from tests.test_interview import client


def test_free_conversation_goal_isolation_restart_delete(client,monkeypatch):
    seen=[]
    def model(prompt,payload,schema):
        seen.append(payload)
        return CoachReply(action='explain',reply='这是一个与上下文相关的解释。')
    monkeypatch.setattr(llm,'generate',model)
    assert client.put('/api/v1/mentor/goal',json={'role_id':'cpp','direction':'学习线程池'}).status_code==200
    before=client.get('/api/v1/coach/tasks?role_id=cpp').json()
    conv=client.post('/api/v1/mentor/conversations',json={'role_id':'cpp','interviewer_id':'alex'}).json()
    assert client.post(f"/api/v1/mentor/conversations/{conv['id']}/turn",json={'text':'线程池怎么设计？'}).status_code==200
    assert seen[-1]['goal']['direction']=='学习线程池'
    assert len(client.get('/api/v1/coach/tasks?role_id=cpp').json())==len(before)
    assert client.get('/api/v1/mentor/conversations?interviewer_id=victor').json()==[]
    assert client.post('/api/v1/mentor/conversations',json={'role_id':'web','interviewer_id':'alex'}).status_code==422
    with TestClient(app) as restarted:
        assert len(restarted.get(f"/api/v1/mentor/conversations/{conv['id']}").json()['messages'])==2
        assert restarted.get('/api/v1/mentor/goal').json()['direction']=='学习线程池'
    assert client.delete(f"/api/v1/mentor/conversations/{conv['id']}").status_code==200
    assert client.get(f"/api/v1/mentor/conversations/{conv['id']}").status_code==404


def test_free_dialogue_model_failure_retains_input(client,monkeypatch):
    conv=client.post('/api/v1/mentor/conversations',json={'role_id':'web','interviewer_id':'claire'}).json()
    def failure(*args): raise llm.ModelError('测试失败')
    monkeypatch.setattr(llm,'generate',failure)
    result=client.post(f"/api/v1/mentor/conversations/{conv['id']}/turn",json={'text':'这是需要保留的问题'})
    assert result.status_code==503
    saved=client.get(f"/api/v1/mentor/conversations/{conv['id']}").json()['messages']
    assert saved[-1]['text']=='这是需要保留的问题'


def test_task_private_dialogue_is_not_shared(client,monkeypatch):
    from app.database import Session
    from app.models import CoachMessage
    topic=client.get('/api/v1/coach/topics?role_id=cpp').json()[0]
    task=client.post('/api/v1/coach/tasks',json={'role_id':'cpp','question_id':topic['id']}).json()
    captured=[]
    def model(prompt,payload,schema):
        captured.append(payload)
        return CoachReply(action='clarify',reply='请继续。')
    monkeypatch.setattr(llm,'generate',model)
    tid=task['id']
    with Session.begin() as db:
        db.add(CoachMessage(id='legacy-023',task_id=tid,mentor_id=None,speaker='student',text='旧对话可查看'))
    assert client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'仅陈远对话的私人内容','interviewer_id':'alex'}).status_code==200
    assert client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'与周衡交流','interviewer_id':'victor'}).status_code==200
    assert all('仅陈远对话的私人内容' not in m['text'] for m in captured[-1]['conversation'])
    assert all('旧对话可查看' not in m['text'] for m in captured[-1]['conversation'])
    messages=client.get(f'/api/v1/coach/tasks/{tid}?mentor_id=victor').json()['messages']
    assert all('仅陈远对话的私人内容' not in m['text'] for m in messages)
    assert any(m['text']=='旧对话可查看' and m['mentor_id'] is None for m in messages)
