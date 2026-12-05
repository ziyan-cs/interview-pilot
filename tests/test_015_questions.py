from app import llm, main
from app.database import Session
from app.models import Question
from tests.test_interview import client, fake


def test_question_management_preserves_interview_snapshot(client, monkeypatch):
    captured=[]
    def capture(prompt,payload,schema):
        captured.append(payload)
        return fake(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',capture)
    session=client.post('/api/v1/interviews',json={'role_id':'cpp'}).json()
    qid=session['current_question_id']
    questions=client.get('/api/v1/questions',params={'role_id':'cpp'}).json()
    original=next(item for item in questions if item['id']==qid)
    edited={k:v for k,v in original.items() if k!='id'}
    edited.update(content='编辑后的题目',points='编辑后的标签',evaluation='编辑后的考核依据',active=False)
    try:
        assert client.put('/api/v1/questions/'+qid,json=edited).status_code==200
        main.load_data()
        current=next(item for item in client.get('/api/v1/questions').json() if item['id']==qid)
        assert current['content']=='编辑后的题目' and not current['active']
        result=client.post('/api/v1/interviews/'+session['id']+'/answers',json={'question_id':qid,'request_id':'snapshot-test','text':'测试回答'})
        assert result.status_code==200
        assert captured[-1]['question']==original['content']
        assert captured[-1]['evaluation_points']==original['evaluation']
        assert client.get('/api/v1/questions',headers={'Origin':'https://attacker.example'}).status_code==403
    finally:
        with Session.begin() as db:
            q=db.get(Question,qid)
            import json
            for key,value in original.items(): setattr(q,key,json.dumps(value,ensure_ascii=False) if key in ('followups','knowledge_ids','interviewer_ids') else value)
            q.user_modified=False


def test_new_question_persists_through_seed_refresh(client):
    body={'role_id':'web','category':'scenario','content':'测试题干','points':'测试标签','difficulty':'基础','evaluation':'测试评分依据','reference':'人工测试来源','active':False}
    response=client.post('/api/v1/questions',json=body)
    assert response.status_code==201
    main.load_data()
    q=next(item for item in client.get('/api/v1/questions').json() if item['id']==response.json()['id'])
    assert q['content']==body['content'] and not q['active']
