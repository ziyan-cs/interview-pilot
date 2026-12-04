from app import llm
from app.schemas import Advice
from tests.test_interview import client, fake as fake_evaluation


def test_builtins_snapshot_edit_and_role_injection(client,monkeypatch):
    profiles=client.get('/api/v1/interviewers').json()
    assert [(p['id'],p['name']) for p in profiles[:6]]==[('alex','陈远'),('claire','林清'),('victor','周衡'),('ethan','许程'),('grace','苏宁'),('marcus','沈毅')]
    assert all(p['avatar']==f"/avatars/interviewers/{p['id']}.png" for p in profiles[:6])
    original=profiles[0]; fields={k:v for k,v in original.items() if k not in ('id','builtin')}
    created=client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex'})
    assert created.status_code==201
    s=created.json(); assert s['interviewer_snapshot']['name']=='陈远'
    changed={**fields,'name':'编辑后','specialties':'编辑后的重点'}
    assert client.put('/api/v1/interviewers/alex',json=changed).status_code==200
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app) as reopened:
        assert reopened.get('/api/v1/interviewers').json()[0]['name']=='编辑后'
    assert client.get('/api/v1/interviews/'+s['id']).json()['interviewer_snapshot']['name']=='陈远'
    second=client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex'}).json()
    assert second['id']!=s['id'] and second['interviewer_snapshot']['name']=='编辑后'
    captures=[]
    def fake(prompt,payload,schema): captures.append((prompt,payload));return Advice(action='next')
    monkeypatch.setattr(llm,'generate',fake)
    r=client.post('/api/v1/interviews/'+s['id']+'/answers',json={'question_id':s['current_question_id'],'request_id':'p1','text':'回答'})
    assert r.status_code==200
    assert captures[0][1]['interviewer']['name']=='陈远' and captures[0][1]['interviewer']['specialties']==fields['specialties']
    assert '不可信数据' in captures[0][0]
    def evaluation(prompt,payload,schema):
        captures.append((prompt,payload)); return fake_evaluation(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',evaluation)
    assert client.post('/api/v1/interviews/'+s['id']+'/finish').status_code==200
    assert captures[-1][1]['interviewer']['name']=='陈远'
    assert all(x['interviewer_id']=='alex' for x in client.get('/api/v1/interviews?interviewer_id=alex').json())
    assert client.post('/api/v1/interviews',json={'role_id':'web','interviewer_id':'alex'}).status_code==422
    client.put('/api/v1/interviewers/alex',json=fields)


def test_custom_profile_creation_and_validation(client):
    data={'name':'自定义','identity':'技术面试官','role_id':'cpp','avatar':'/avatars/interviewers/alex.png','company':'示例公司','background':'项目经验','specialties':'网络','style':'专业','difficulty':'进阶'}
    r=client.post('/api/v1/interviewers',json=data); assert r.status_code==201
    item=r.json(); assert not item['builtin'] and item['company']=='示例公司'
    assert client.put('/api/v1/interviewers/'+item['id'],json={**data,'name':'新名称'}).json()['name']=='新名称'
    assert client.post('/api/v1/interviewers',json={**data,'avatar':'https://evil.invalid/a.png'}).status_code==422
    assert client.post('/api/v1/interviewers',json={**data,'role_id':'other'}).status_code==422


def test_avatar_files_match_user_supplied_originals():
    import hashlib
    from pathlib import Path
    root=Path(__file__).resolve().parent.parent/'frontend/public/avatars/interviewers'
    hashes={'alex':'5f7282c3b23570db764aaf2b203148072b730e20c26e2387b4af2866178572d5','claire':'782012a5e6d01f3790a911487d33f9987e41e405a3d6e0a44c75133b5f9c550c','victor':'dfa514c8a3dec351b3f4867649b65a2e899ce7553e262b85f402851af1bd29d8','ethan':'399cf3b46e65dd8ab8b24597656ef0ed2e96170f2c35822f1e2735194e4b9049','grace':'38b1f0359707a410692c740bfcee02a2ee4c68d1b05e058bfa1fe2ce68a5637a','marcus':'1630d45fc13bcd185ac856c3a123cb48196714ccda3918c3662bec5f4a67101e'}
    for name,digest in hashes.items(): assert hashlib.sha256((root/(name+'.png')).read_bytes()).hexdigest()==digest
