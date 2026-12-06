from sqlalchemy import select
from app import llm
from app.coach import CoachReply
from app.database import Session
from app.models import Interview, TrainingTask, TrainingEvidence
from app.main import interview_question
from app.schemas import Advice, Evaluation
from tests.test_interview import client, create, submit, fake


def test_mentor_evidence_retest_and_cleanup(client, monkeypatch):
    session=create(client,'cpp')
    iid=session['id']
    assert submit(client,session,'first').status_code==200
    with Session() as db:
        q=interview_question(db,db.get(Interview,iid),session['current_question_id'])
        gap=q.points
    def model(prompt,payload,schema):
        if schema is Evaluation:
            result=fake(prompt,payload,schema)
            result.knowledge_gaps=[gap]
            return result
        if schema is CoachReply:
            return CoachReply(action='feedback',reply='请解释你的判断依据。',passed=True)
        return fake(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',model)
    assert client.post(f'/api/v1/interviews/{iid}/finish').status_code==200
    rows=client.get('/api/v1/coach/tasks?role_id=cpp').json()
    task=next(t for t in rows if t['knowledge_id']==session['current_question_id'])
    tid=task['id']
    assert any(t['id']==tid for t in client.get(f'/api/v1/coach/tasks?role_id=cpp&interview_id={iid}').json())
    assert all('content' in resource for resource in task['resources'])
    assert task['status']=='pending' and task['evidence'][0]['message_id']
    assert not any(t['id']==tid for t in client.get('/api/v1/coach/tasks?role_id=web').json())
    assert client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'答案','mode':'retest','interviewer_id':'alex'}).status_code==409
    r=client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'先学习一下','interviewer_id':'alex'})
    assert r.status_code==200 and r.json()['task']['status']=='practicing'
    assert client.post(f'/api/v1/coach/tasks/{tid}/retest',json={'interviewer_id':'alex'}).status_code==200
    r=client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'我的复测回答','mode':'retest','interviewer_id':'alex'})
    assert r.status_code==200 and r.json()['task']['status']=='passed'
    assert any(e['text']=='我的复测回答' and e['kind']=='retest' for e in r.json()['task']['evidence'])
    # Re-creating the same role/topic reuses the task.
    again=client.post('/api/v1/coach/tasks',json={'role_id':'cpp','question_id':session['current_question_id']})
    assert again.json()['id']==tid
    cleared=client.post('/api/v1/settings/data/clear',json={'interview_ids':[iid],'confirm':'确认清理'})
    assert cleared.status_code==200,cleared.text
    remaining=client.get('/api/v1/coach/tasks/'+tid)
    assert remaining.status_code==200
    assert all(e['kind']!='gap' for e in remaining.json()['evidence'])
    assert any(e['kind']=='retest' for e in remaining.json()['evidence'])


def test_empty_start_and_model_failure_preserves_answer(client,monkeypatch):
    topic=client.get('/api/v1/coach/topics?role_id=web').json()[0]
    task=client.post('/api/v1/coach/tasks',json={'role_id':'web','question_id':topic['id']}).json()
    tid=task['id']
    def fail(*args): raise llm.ModelError('测试故障')
    monkeypatch.setattr(llm,'generate',fail)
    r=client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'我想练习','interviewer_id':'claire'})
    assert r.status_code==503
    current=client.get(f'/api/v1/coach/tasks/{tid}').json()
    assert current['status']=='pending' and current['messages'][-1]['text']=='我想练习'


def test_synthetic_threadpool_and_web_isolation(client,monkeypatch):
    # Synthetic questions live only in the test database.
    for role, topic, profile in [('cpp','线程池','alex'),('web','事件循环','claire')]:
        focus=f'{topic}的设计与边界（合成测试）'
        body={'role_id':role,'category':'technical','content':f'请解释{focus}','points':topic,'difficulty':'基础','evaluation':f'解释{topic}的核心机制','reference':'参考要点'}
        response=client.post('/api/v1/questions',json=body)
        assert response.status_code==201,response.text
        qid=response.json()['id']
        start=client.post('/api/v1/interviews',json={'role_id':role,'mode':'special','focus':focus,'question_count':1,'interviewer_id':profile})
        assert start.status_code==201,start.text
        interview=start.json(); iid=interview['id']
        # Existing fixture returns legacy session; select the synthetic question explicitly via focus.
        assert interview['current_question_id']==qid
        assert submit(client,interview,'one').status_code==200
        def model(prompt,payload,schema):
            if schema is Evaluation:
                value=fake(prompt,payload,schema); value.knowledge_gaps=[topic]; return value
            if schema is CoachReply:
                return CoachReply(action='feedback',reply='继续说明边界',passed=True)
            return fake(prompt,payload,schema)
        monkeypatch.setattr(llm,'generate',model)
        assert client.post(f'/api/v1/interviews/{iid}/finish').status_code==200
        task=next(t for t in client.get(f'/api/v1/coach/tasks?role_id={role}').json() if t['knowledge_id']==qid)
        tid=task['id']
        assert client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':f'我会练习{topic}','interviewer_id':profile}).json()['task']['status']=='practicing'
        assert client.post(f'/api/v1/coach/tasks/{tid}/retest',json={'interviewer_id':profile}).status_code==200
        done=client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':f'{topic}复测回答','mode':'retest','interviewer_id':profile})
        assert done.json()['task']['status']=='passed'
        from fastapi.testclient import TestClient
        from app.main import app
        with TestClient(app) as restarted:
            assert restarted.get(f'/api/v1/coach/tasks/{tid}').json()['status']=='passed'
        assert all(t['knowledge_id']!=qid for t in client.get('/api/v1/coach/tasks?role_id='+('web' if role=='cpp' else 'cpp')).json())
        seen=[]
        def capture(prompt,payload,schema):
            if schema is Advice: seen.append(payload)
            return fake(prompt,payload,schema)
        monkeypatch.setattr(llm,'generate',capture)
        later=client.post('/api/v1/interviews',json={'role_id':role,'mode':'special','focus':focus,'question_count':1,'interviewer_id':profile}).json()
        assert later['current_question_id']==qid
        assert submit(client,later,'later').status_code==200
        assert any(e['kind']=='retest' and e['answer']==f'{topic}复测回答' for e in seen[0]['related_training'])
        assert client.post('/api/v1/settings/data/clear',json={'interview_ids':[iid,later['id']],'confirm':'确认清理'}).status_code==200
        from app.models import Question
        with Session.begin() as db:
            db.delete(db.get(TrainingTask,tid)); db.flush()
            db.delete(db.get(Question,qid))
        monkeypatch.setattr(llm,'generate',fake)


def test_six_mentor_contexts(client, monkeypatch):
    expected={'alex':'C++ 原理、底层技术与后端学习','claire':'Web 技术栈与前端工程实践','victor':'系统设计、架构思维与技术取舍','ethan':'项目实践、工程实现与项目复盘','grace':'沟通表达、职业规划与面试准备','marcus':'工程素养、技术决策与综合能力培养'}
    roles={'alex':'cpp','victor':'cpp','marcus':'cpp','claire':'web','ethan':'web','grace':'web'}
    seen=[]
    def model(prompt,payload,schema):
        if schema is CoachReply:
            seen.append(payload['mentor'])
            return CoachReply(action='clarify',reply='请说明你的想法。')
        return fake(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',model)
    for pid,focus in expected.items():
        role=roles[pid]
        topic=client.get(f'/api/v1/coach/topics?role_id={role}').json()[0]
        task=client.post('/api/v1/coach/tasks',json={'role_id':role,'question_id':topic['id']}).json()
        result=client.post(f"/api/v1/coach/tasks/{task['id']}/turn",json={'text':'请指导我','interviewer_id':pid})
        assert result.status_code==200
        assert seen[-1]['training_focus']==focus and seen[-1]['name']
