from types import SimpleNamespace
from app.coach import make_tasks
from app.models import TrainingTask, TrainingEvidence

class FakeDB:
    def __init__(self): self.items=[]
    def scalar(self, query): return None
    def add(self, item): self.items.append(item)
    def flush(self): pass

def test_report_gap_uses_cited_answer_and_rejects_ties():
    questions={'a':{'points':'资源管理','content':'解释 RAII'},'b':{'points':'项目实践','content':'介绍项目'}}
    answers=[SimpleNamespace(id='ma',question_id='a',text='构造函数中途失败时成员析构，我不确定'),SimpleNamespace(id='mb',question_id='b',text='课程练习的具体情况')]
    evidence={'evidence_ids':['ma','mb']}
    report={name:evidence for name in ('technical_correctness','depth','logic','relevance','expression')}
    report['knowledge_gaps']=['构造函数中途失败时析构成员的规则']
    db=FakeDB(); make_tasks(db,SimpleNamespace(id='demo',role_id='cpp'),questions,answers,report)
    assert [x.question_id for x in db.items if isinstance(x,TrainingTask)]==['a']
    assert [x.message_id for x in db.items if isinstance(x,TrainingEvidence)]==['ma']
    answers[1].text=answers[0].text
    db=FakeDB(); make_tasks(db,SimpleNamespace(id='demo',role_id='cpp'),questions,answers,report)
    assert not db.items


def test_missing_retest_verdict_cannot_change_task(client, monkeypatch):
    from app import llm
    from app.coach import CoachReply
    topics=client.get('/api/v1/coach/topics?role_id=cpp').json()
    tid=client.post('/api/v1/coach/tasks',json={'role_id':'cpp','question_id':topics[0]['id']}).json()['id']
    monkeypatch.setattr(llm,'generate',lambda *args: CoachReply(action='feedback',reply='解释与练习'))
    assert client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'练习回答','interviewer_id':'alex'}).status_code==200
    assert client.post(f'/api/v1/coach/tasks/{tid}/retest',json={'interviewer_id':'alex'}).status_code==200
    result=client.post(f'/api/v1/coach/tasks/{tid}/turn',json={'text':'独立复测回答','interviewer_id':'alex','mode':'retest'})
    assert result.status_code==503
    task=client.get(f'/api/v1/coach/tasks/{tid}').json()
    assert task['status']=='retest'
    assert task['messages'][-1]['text']=='独立复测回答'
    assert not any(e['kind']=='retest' for e in task['evidence'])
    from app.database import Session
    with Session.begin() as db:
        db.delete(db.get(TrainingTask,tid))

from tests.test_interview import client
