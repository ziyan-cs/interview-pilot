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
    hashes={'alex':'925d200025fe62a6cbc193b9f7c7176e7a76107541e4790840f75d425b3c43f8','claire':'da33b867ca25d6515b79af0ec385e1b50c483fdf5a3a52b9008719a2e910bb09','victor':'7bbb5e2c6cfd1bae262123896335660089b0f453f88168ab45e8c3fddac4aaa3','ethan':'9de42d2e64ab5f665fb2b70d8041ca45e152953bd1c69e32032abfae1a5010f6','grace':'f3972230cd8f822fbded770fb34ce88211e74ecac7b21864032869e46edddcac','marcus':'ab24fc60c36cb925acf1fbf10fac616cb237e5201bb7d2d12b558d5382355bbc'}
    for name,digest in hashes.items(): assert hashlib.sha256((root/(name+'.png')).read_bytes()).hexdigest()==digest
