import json
from app.database import Session
from app.models import Interview
from tests.test_interview import client


def test_new_question_enters_matching_special_plan_and_snapshots(client):
    body={'role_id':'cpp','category':'technical','content':'解释自定义专属探针的行为','points':'自定义专属探针','difficulty':'基础','evaluation':'依据回答','reference':'','source':'人工录入','interviewer_ids':['alex'],'knowledge_ids':['cpp-vector'],'followups':['请解释边界'], 'active':True}
    question=client.post('/api/v1/questions',json=body)
    assert question.status_code==201
    qid=question.json()['id']
    response=client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex','mode':'special','focus':'自定义专属探针','question_count':1})
    assert response.status_code==201, response.text
    assert response.json()['current_question_id']==qid
    rejected=client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'victor','mode':'special','focus':'自定义专属探针','question_count':1})
    assert rejected.status_code==422
    with Session() as db:
        interview=db.get(Interview,response.json()['id'])
        assert json.loads(interview.plan)['mode']=='special'
        assert json.loads(interview.question_snapshots)[qid]['content']==body['content']
    absent=client.post('/api/v1/interviews',json={'role_id':'cpp','mode':'special','focus':'不存在的范围987','question_count':1})
    assert absent.status_code==422
    assert client.post('/api/v1/interviews',json={'role_id':'cpp','mode':'full','question_count':3}).status_code==422
    from app.models import Question
    with Session.begin() as db: db.get(Question,qid).active=False


def test_builtin_knowledge_markdown_preserves_ids_and_sources():
    from app import knowledge, config
    for role, folder in [('cpp','cpp-backend'),('web','web-frontend')]:
        legacy=json.loads((config.RESOURCES/'knowledge'/folder/'knowledge.json').read_text(encoding='utf-8'))
        converted=knowledge.documents(role)
        by_id={d['id']:d for d in converted}
        assert set(by_id)>={d['id'] for d in legacy}
        for old in legacy:
            assert all(by_id[old['id']][field]==old[field] for field in old)
            assert by_id[old['id']]['document_path'].endswith('.md')
            assert by_id[old['id']]['line']>1


def test_markdown_preview_import_export_and_conflict(client):
    source=client.get('/api/v1/questions/cpp-01/markdown')
    assert source.status_code==200
    text=source.text
    preview=client.post('/api/v1/questions/import/preview',json={'documents':[text]}).json()
    assert preview[0]['id']=='cpp-01' and preview[0]['conflict']
    assert client.post('/api/v1/questions/import',json={'documents':[text],'confirm':True}).status_code==409
    new=text.replace('id: "cpp-01"','id: "import-test-017"')
    assert 'import-test-017' in new
    assert not client.post('/api/v1/questions/import/preview',json={'documents':[new]}).json()[0]['conflict']
    assert client.post('/api/v1/questions/import',json={'documents':[new]}).status_code==422
    assert client.post('/api/v1/questions/import',json={'documents':[new],'confirm':True}).json()['imported']==1
    assert client.get('/api/v1/questions/import-test-017/markdown').text==new
    from app.models import Question
    with Session.begin() as db: db.get(Question,'import-test-017').active=False


def test_folder_copy_import_rejects_traversal_and_is_indexable(client, monkeypatch, tmp_path):
    from app import workspace
    root=tmp_path/'knowledge';root.mkdir()
    monkeypatch.setattr(workspace,'PROJECT_ROOT',root)
    monkeypatch.setattr(workspace,'IMPORT_ROOT',root/'imports')
    monkeypatch.setattr(workspace,'ALLOWED',root)
    monkeypatch.setattr(workspace,'STORE',tmp_path/'index')
    bad=client.post('/api/v1/workspace/import',data={'confirm':'true'},files=[('files',('../escape.md',b'bad','text/markdown'))])
    assert bad.status_code==400
    missing=client.post('/api/v1/workspace/import',data={'confirm':'false'},files=[('files',('notes/item.md',b'# content','text/markdown'))])
    assert missing.status_code==400
    good=client.post('/api/v1/workspace/import',data={'confirm':'true'},files=[('files',('notes/item.md','# 内容\n检索词'.encode(),'text/markdown')),('files',('notes/second.md','# 第二份\n另一个检索词'.encode(),'text/markdown'))])
    assert good.status_code==200 and good.json()['copied'] is True
    assert client.post('/api/v1/workspace/config',json={'path':good.json()['root']}).status_code==200
    result=workspace.build()
    assert result['scanned']==2 and {item['path'] for item in workspace.search('检索词')}=={'notes/item.md','notes/second.md'}
    assert client.get('/api/v1/workspace/file',params={'path':'notes/item.md'}).status_code==200
    with monkeypatch.context() as limited:
        limited.setattr(workspace.os,'supports_dir_fd',set())
        assert workspace.read('notes/item.md')[0]=='# 内容\n检索词'


def test_markdown_knowledge_actually_enters_model_and_report(client, monkeypatch):
    from app import llm
    from tests.test_interview import fake
    calls=[]
    def capture(prompt,payload,schema):
        calls.append(payload)
        return fake(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',capture)
    q=client.post('/api/v1/questions',json={'role_id':'cpp','category':'technical','content':'请解释 vector 扩容和迭代器失效','points':'vector 扩容 迭代器','difficulty':'基础','evaluation':'失效边界','active':True}).json()
    session=client.post('/api/v1/interviews',json={'role_id':'cpp','mode':'special','focus':'vector 扩容 迭代器','question_count':1}).json()
    assert session['current_question_id']==q['id']
    response=client.post('/api/v1/interviews/'+session['id']+'/answers',json={'request_id':'md-rag','question_id':q['id'],'text':'扩容后迭代器失效'})
    assert response.status_code==200
    evidence=next(item for item in calls[-1]['knowledge'] if item['id']=='cpp-vector')
    assert evidence['document_path']=='resources/knowledge/01-Cpp-Backend/cpp-vector.md' and evidence['line']>0
    report=client.post('/api/v1/interviews/'+session['id']+'/finish').json()['report']
    assert any(item['id']=='cpp-vector' and item['document_path']==evidence['document_path'] for item in report['knowledge_evidence'])
    from app.models import Question
    with Session.begin() as db: db.get(Question,q['id']).active=False


def test_default_question_count_and_difficulty_are_applied(client, monkeypatch):
    from app import config
    monkeypatch.setattr(config,'DEFAULT_QUESTION_COUNT',5)
    monkeypatch.setattr(config,'DEFAULT_DIFFICULTY',None)
    response=client.post('/api/v1/interviews',json={'role_id':'cpp'})
    assert response.status_code==201
    with Session() as db:
        interview=db.get(Interview,response.json()['id'])
        assert len(json.loads(interview.question_ids))==5
        assert json.loads(interview.plan)['question_count']==5
    monkeypatch.setattr(config,'DEFAULT_DIFFICULTY','基础')
    failure=client.post('/api/v1/interviews',json={'role_id':'cpp'})
    assert failure.status_code==422


def test_custom_markdown_consent_injection_report_and_revocation(client,monkeypatch,tmp_path):
    from app import workspace, llm
    from tests.test_interview import fake
    project=tmp_path/'project';project.mkdir()
    notes=tmp_path/'notes';notes.mkdir()
    (notes/'vector.md').write_text('# 向量\n\nvector 扩容时迭代器可能失效。',encoding='utf-8')
    monkeypatch.setattr(workspace,'PROJECT_ROOT',project)
    monkeypatch.setattr(workspace,'ALLOWED',project)
    monkeypatch.setattr(workspace,'STORE',tmp_path/'index')
    workspace.authorize_root(str(notes)); workspace.set_root(str(notes)); workspace.build()
    source=workspace.configure_source(str(notes),['cpp'],['alex'],True)
    tested=client.post('/api/v1/workspace/retrieve',json={'role_id':'cpp','interviewer_id':'alex','query':'vector 扩容'}).json()
    assert tested and tested[0]['path']=='vector.md' and tested[0]['matched_terms']
    assert client.post('/api/v1/workspace/retrieve',json={'role_id':'cpp','interviewer_id':'victor','query':'vector 扩容'}).json()==[]
    assert client.post('/api/v1/workspace/sources/'+source['id']+'/state',json={'enabled':False}).status_code==200
    assert workspace.retrieve('cpp','alex','vector 扩容')==[]
    assert client.post('/api/v1/workspace/sources/'+source['id']+'/state',json={'enabled':True}).status_code==200
    q=client.post('/api/v1/questions',json={'role_id':'cpp','category':'technical','content':'解释 vector 扩容','points':'vector 扩容','difficulty':'基础','evaluation':'解释迭代器失效','active':True}).json()
    session=client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex','mode':'special','focus':'vector 扩容','question_count':1}).json()
    body={'request_id':'rag-consent','question_id':session['current_question_id'],'text':'vector 扩容可能失效'}
    preview=client.post('/api/v1/interviews/'+session['id']+'/knowledge-preview',json=body).json()
    assert len(preview['items'])==1 and preview['items'][0]['content']=='vector 扩容时迭代器可能失效。'
    assert preview['items'][0]['source_id']==source['id']
    calls=[]
    def capture(prompt,payload,schema): calls.append(payload);return fake(prompt,payload,schema)
    monkeypatch.setattr(llm,'generate',capture)
    invalid=client.post('/api/v1/interviews/'+session['id']+'/answers',json={**body,'text':'篡改的回答','knowledge_token':preview['token']})
    assert invalid.status_code==409 and not calls
    response=client.post('/api/v1/interviews/'+session['id']+'/answers',json={**body,'knowledge_token':preview['token']})
    assert response.status_code==200
    sent=next(item for item in calls[-1]['knowledge'] if item['source_type']=='user_markdown')
    assert sent['content']==preview['items'][0]['content'] and 'root' not in sent
    result=client.post('/api/v1/interviews/'+session['id']+'/finish')
    assert result.status_code==200
    assert all(item['source_type']!='user_markdown' for item in calls[-1]['knowledge'])
    evidence=result.json()['report']['knowledge_evidence']
    assert any(item['id']==sent['id'] and item['usage']=='interview_only' for item in evidence)
    second=client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex','mode':'special','focus':'vector 扩容','question_count':1}).json()
    body2={'request_id':'revoke-consent','question_id':second['current_question_id'],'text':'vector 扩容'}
    approval=client.post('/api/v1/interviews/'+second['id']+'/knowledge-preview',json=body2).json()
    assert approval['items']
    workspace.revoke_root(str(notes))
    assert workspace.retrieve('cpp','alex','vector 扩容')==[]
    denied=client.post('/api/v1/interviews/'+second['id']+'/answers',json={**body2,'knowledge_token':approval['token']})
    assert denied.status_code==409
    from app.models import Question
    with Session.begin() as db: db.get(Question,q['id']).active=False


def test_six_default_roles_choose_distinct_matching_questions():
    from types import SimpleNamespace
    from app import planning, config
    profiles={p['id']:p for p in json.loads((config.BACKEND/'data/interviewers.json').read_text(encoding='utf-8'))}
    class FakeDB:
        def __init__(self,questions): self.questions=questions
        def scalars(self,query): return self.questions
        def execute(self,query): return []
    for role_id, role, term in [('alex','cpp','资源'),('victor','cpp','架构'),('marcus','cpp','决策'),('claire','web','事件循环'),('ethan','web','项目'),('grace','web','沟通')]:
        terms=['资源','架构','决策'] if role=='cpp' else ['事件循环','项目','沟通']
        questions=[SimpleNamespace(id=f'{role}-{i}',role_id=role,category='technical',active=True,user_modified=False,difficulty='基础',points='统一主题 '+value,content='统一主题的分析') for i,value in enumerate(terms)]
        body=SimpleNamespace(role_id=role,difficulty=None,mode='special',focus='统一主题',question_count=1)
        chosen=planning.plan(FakeDB(questions),body,profiles[role_id])
        assert chosen[0].points.endswith(term)


def test_question_import_accepts_common_yaml_and_rejects_unknown_fields(client):
    text='''---
id: custom-yaml-017
role_id: cpp
category: technical
difficulty: 基础
points: 所有权
evaluation: 是否解释生命周期
followups:
  - 析构何时发生？
knowledge_ids:
  - cpp-raii
---
解释资源所有权。\n'''
    preview=client.post('/api/v1/questions/import/preview',json={'documents':[text]}).json()
    assert preview[0]['error'] is None
    assert client.post('/api/v1/questions/import',json={'documents':[text],'confirm':True}).status_code==200
    q=next(item for item in client.get('/api/v1/questions').json() if item['id']=='custom-yaml-017')
    assert q['followups']==['析构何时发生？'] and q['knowledge_ids']==['cpp-raii']
    assert client.post('/api/v1/questions/import/preview',json={'documents':[text.replace('role_id: cpp','unsupported: value\nrole_id: cpp')]}).json()[0]['error']
    from app.models import Question
    with Session.begin() as db: db.get(Question,'custom-yaml-017').active=False


def test_six_roles_select_distinct_plans_from_builtin_bank():
    from types import SimpleNamespace
    from app import planning, config
    profiles=json.loads((config.BACKEND/'data/interviewers.json').read_text(encoding='utf-8'))
    questions=json.loads((config.BACKEND/'data/questions.json').read_text(encoding='utf-8'))
    class FakeDB:
        def __init__(self,role): self.questions=[SimpleNamespace(**{**q,'active':True,'user_modified':False,'interviewer_ids':'[]'}) for q in questions if q['role_id']==role]
        def scalars(self,query): return self.questions
        def execute(self,query): return []
    plans={}
    for profile in profiles:
        body=SimpleNamespace(role_id=profile['role_id'],difficulty=None,mode='full',focus=None,question_count=4)
        chosen=planning.plan(FakeDB(profile['role_id']),body,profile)
        assert {q.category for q in chosen}=={'technical','project','scenario','behavioral'}
        plans[profile['id']]=tuple(q.id for q in chosen)
    assert len({plans[name] for name in ('alex','victor','marcus')})==3
    assert len({plans[name] for name in ('claire','ethan','grace')})==3


def test_source_path_change_requires_authorization_and_new_index(client,monkeypatch,tmp_path):
    from app import workspace
    project=tmp_path/'project'; project.mkdir()
    first=tmp_path/'first'; first.mkdir(); (first/'a.md').write_text('旧索引 vector',encoding='utf-8')
    second=tmp_path/'second'; second.mkdir(); (second/'b.md').write_text('新索引 vector',encoding='utf-8')
    monkeypatch.setattr(workspace,'PROJECT_ROOT',project)
    monkeypatch.setattr(workspace,'ALLOWED',project)
    monkeypatch.setattr(workspace,'STORE',tmp_path/'index')
    workspace.authorize_root(str(first)); workspace.set_root(str(first)); workspace.build()
    source=client.post('/api/v1/workspace/sources',json={'path':str(first),'roles':['cpp'],'interviewers':[]}).json()
    body={'path':str(second),'roles':['cpp'],'interviewers':[],'enabled':True}
    assert client.put('/api/v1/workspace/sources/'+source['id'],json=body).status_code==400
    workspace.authorize_root(str(second))
    updated=client.put('/api/v1/workspace/sources/'+source['id'],json=body)
    assert updated.status_code==200 and updated.json()['indexed_files']==0
    assert workspace.retrieve('cpp',None,'vector')==[]
    workspace.set_root(str(second)); workspace.build()
    assert workspace.retrieve('cpp',None,'vector')[0]['path']=='b.md'
    assert client.post('/api/v1/workspace/sources',json=body).json()['id']==source['id']
