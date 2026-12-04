import json
import shutil
from pathlib import Path
from sqlalchemy import select
from app import knowledge
from app.database import Session
from app.models import Question
from app import main
from tests.test_interview import client, create, submit, fake


def test_search_role_and_mixed_language(client):
    result=client.get('/api/v1/knowledge/search',params={'role_id':'cpp','q':'vector 扩容 迭代器'}).json()
    assert result[0]['id']=='cpp-vector'
    assert all(item['role_id']=='cpp' and item['source'] for item in result)
    assert client.get('/api/v1/knowledge/search',params={'role_id':'web','q':'vector 扩容 迭代器'}).json()==[]
    assert client.get('/api/v1/knowledge/search',params={'role_id':'web','q':'React state 组件'}).json()[0]['id']=='web-react'
    assert client.get('/api/v1/knowledge/search',params={'role_id':'cpp','q':'zxqwjk999'}).json()==[]
    assert client.get('/api/v1/knowledge/search',params={'role_id':'unknown','q':'x'}).status_code==422


def test_evidence_and_growth(client,monkeypatch):
    payloads=[]
    def capture(prompt,payload,schema):
        payloads.append(payload)
        return fake(prompt,payload,schema)
    monkeypatch.setattr(main.llm,'generate',capture)
    s=create(client,'cpp'); iid=s['id']
    assert s['messages'][0]['knowledge']==[]
    a=submit(client,s,1); assert a.status_code==200
    assert payloads[-1]['knowledge']
    messages=a.json()['messages']; assert all(not m['knowledge'] for m in messages if m['speaker']=='assistant')
    assert any(m['knowledge'] for m in messages if m['speaker']=='student')
    report=client.post('/api/v1/interviews/'+iid+'/finish').json()['report']
    assert payloads[-1]['knowledge'] and report['knowledge_evidence'] and report['learning_resources']
    assert {item['id'] for item in payloads[-1]['knowledge']} == {item['id'] for item in report['knowledge_evidence']}
    growth=client.get('/api/v1/growth',params={'role_id':'cpp'}).json()
    point=next(p for p in growth['points'] if p['interview_id']==iid)
    assert point['overall_score']==70 and point['rubric_version']=='2.0'
    assert all(p['interview_id']!=iid for p in client.get('/api/v1/growth',params={'role_id':'web'}).json()['points'])


def test_seed_update_and_removed_question_history(client,monkeypatch,tmp_path):
    (tmp_path/'data').mkdir()
    for name in ('questions.json','roles.json','interviewers.json'): shutil.copy(main.ROOT/'data'/name,tmp_path/'data'/name)
    s=create(client,'cpp'); current=s['current_question_id']
    path=tmp_path/'data/questions.json'; rows=json.loads(path.read_text())
    rows=[row for row in rows if row['id']!=current]
    rows[0]['evaluation']='更新后的评估要点'
    updated=rows[0]['id']; path.write_text(json.dumps(rows,ensure_ascii=False))
    with monkeypatch.context() as m:
        m.setattr(main,'ROOT',tmp_path); m.setattr(main,'prompt',lambda name: 'test'); main.load_data()
        with Session() as db:
            assert db.get(Question,current).active is False
            assert db.get(Question,updated).evaluation=='更新后的评估要点'
        assert client.get('/api/v1/interviews/'+s['id']).status_code==200
        assert submit(client,s,1).status_code==200
    main.load_data()


def test_builtin_items_are_real_and_role_scoped(client):
    for role in ('cpp','web'):
        items=client.get('/api/v1/knowledge/items',params={'role_id':role})
        assert items.status_code==200 and items.json()
        assert all(item['role_id']==role and item['content'] and item['source'] for item in items.json())
    assert client.get('/api/v1/knowledge/items',params={'role_id':'invalid'}).status_code==422
