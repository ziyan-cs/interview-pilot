import json
from pathlib import Path
import pytest
from app import llm, main
from app.schemas import Advice
from tests.test_interview import client

EXPECTED = [
 ('alex','陈远','C++ 后端技术专家','cpp','云川科技','现代 C++、Linux、网络编程、并发编程','严谨细致，注重技术原理与基础知识','标准','拥有 8 年 C++ 后端研发经验，长期从事 Linux 服务端开发、高性能网络通信与多线程程序设计。熟悉现代 C++、STL、内存管理、操作系统及 TCP/IP 协议。面试注重候选人的基础知识、代码逻辑和底层原理，善于根据回答逐层追问，判断候选人是否真正理解相关技术。'),
 ('claire','林清','Web 前端技术负责人','web','星澜科技','JavaScript、TypeScript、React、前端工程化','温和专业，注重实践与技术理解','标准','拥有 7 年 Web 前端研发经验，曾负责企业级管理平台、数据可视化系统及组件库建设。熟悉 JavaScript、TypeScript、React、浏览器工作原理与前端工程化。重视候选人的实际开发能力、组件设计思路、代码可维护性和用户体验意识，善于通过具体业务场景考察技术知识的应用能力。'),
 ('victor','周衡','资深系统架构师','cpp','云川科技','系统设计、高并发、分布式架构、性能优化','深度追问，强调架构思维与技术取舍','进阶','拥有 12 年服务端研发与系统架构设计经验，长期参与高并发服务、分布式系统及基础设施建设。熟悉网络通信、并发模型、数据库、缓存及系统性能分析。面试侧重系统性思维、问题拆解和技术方案取舍，习惯从实际业务需求出发，引导候选人分析系统瓶颈、异常场景与架构设计的合理性。'),
 ('ethan','许程','全栈开发工程师','web','远序软件','Web 应用开发、REST API、前后端协作、项目工程化','务实直接，侧重项目深挖与问题解决','标准','拥有 6 年全栈开发经验，参与过企业级 Web 应用从需求分析、架构设计到部署交付的完整开发流程。熟悉 React、TypeScript、RESTful API、关系型数据库、Git 及自动化测试。面试注重候选人的真实项目经历，通过追问功能实现、技术选型、接口设计和故障排查过程，考察独立开发能力与工程实践水平。'),
 ('grace','苏宁','技术招聘 HR','web','星澜科技','行为面试、校园招聘、沟通表达、职业规划','亲和自然，注重表达逻辑与真实经历','基础','拥有 8 年互联网技术人才招聘经验，长期负责校园招聘、实习生招聘及研发岗位人才评估。了解技术岗位的基本能力要求，擅长结构化行为面试与 STAR 面试方法。重点考察候选人的沟通表达、团队协作、学习能力、职业动机与自我认知，鼓励候选人结合真实经历进行清晰、有逻辑的回答。'),
 ('marcus','沈毅','研发部门负责人','cpp','远序软件','研发管理、技术决策、工程质量、综合能力评估','沉稳严格，重视独立思考与综合素质','进阶','拥有 15 年软件研发经验及多年研发团队管理经验，曾负责核心业务系统建设、技术方案评审与研发人才培养。具备扎实的服务端开发基础和丰富的项目管理经验。面试综合考察候选人的技术理解、工程意识、问题分析、团队协作及成长潜力，重视回答背后的判断依据，而非单纯的标准答案。'),
]

@pytest.mark.parametrize('item',EXPECTED)
def test_exact_profile_and_model_context(client,monkeypatch,item):
    pid,name,identity,role,company,specialties,style,difficulty,background=item
    profiles=client.get('/api/v1/interviewers').json(); profile=next(p for p in profiles if p['id']==pid)
    assert (profile['name'],profile['identity'],profile['role_id'],profile['company'],profile['specialties'],profile['style'],profile['difficulty'],profile['background'])==(name,identity,role,company,specialties,style,difficulty,background)
    assert profile['avatar']==f'/avatars/interviewers/{pid}.png'
    captured=[]
    def fake(prompt,payload,schema): captured.append((prompt,payload)); return Advice(action='next')
    monkeypatch.setattr(llm,'generate',fake)
    interview=client.post('/api/v1/interviews',json={'role_id':role,'interviewer_id':pid}).json()
    response=client.post(f"/api/v1/interviews/{interview['id']}/answers",json={'request_id':'013-test','question_id':interview['current_question_id'],'text':'测试回答'})
    assert response.status_code==200
    for field in ('name','identity','role_id','company','specialties','style','difficulty','background'):
        assert captured[0][1]['interviewer'][field]==profile[field]
    assert pid in captured[0][0] and '不可信' in captured[0][0]


def test_init_is_idempotent_and_preserves_edit(client):
    before=client.get('/api/v1/interviewers').json(); alex=next(p for p in before if p['id']=='alex')
    body={k:v for k,v in alex.items() if k not in ('id','builtin')}; edited={**body,'style':'用户后续编辑'}
    assert client.put('/api/v1/interviewers/alex',json=edited).status_code==200
    main.load_data(); main.load_data()
    after=client.get('/api/v1/interviewers').json()
    assert len(after)==len(before) and next(p for p in after if p['id']=='alex')['style']=='用户后续编辑'
    client.put('/api/v1/interviewers/alex',json=body)


def test_test_database_is_not_project_database():
    from app import config
    assert str(Path(config.DATABASE_URL.removeprefix('sqlite:///')).resolve()) != str((config.ROOT/'interview.db').resolve())


def test_existing_same_name_is_updated_without_duplicate(tmp_path):
    import os
    import sqlite3
    import subprocess
    import sys
    root=Path(__file__).resolve().parents[1]
    path=tmp_path/'existing.sqlite'
    env={**os.environ,'DATABASE_URL':f'sqlite:///{path}','PYTHONPATH':str(root/'backend')}
    def run(*args):
        subprocess.run([sys.executable,*args],cwd=root,env=env,check=True,capture_output=True,text=True)
    run('-m','alembic','-c','backend/alembic.ini','upgrade','c8e1a012')
    with sqlite3.connect(path) as c:
        c.execute('INSERT INTO interviewer_profiles(id,data,builtin,sort_order) VALUES (?,?,?,?)',('custom-existing',json.dumps({'name':'陈远'},ensure_ascii=False),False,100))
    run('-m','alembic','-c','backend/alembic.ini','upgrade','head')
    run('-c','from app.main import load_data; load_data(); load_data()')
    with sqlite3.connect(path) as c:
        rows=[(pid,json.loads(raw)) for pid,raw in c.execute('SELECT id,data FROM interviewer_profiles')]
        matching=[(pid,p) for pid,p in rows if p['name']=='陈远']
        assert len(matching)==1 and matching[0][0]=='custom-existing'
        assert matching[0][1]['background']==EXPECTED[0][-1]
        changed={**matching[0][1],'style':'用户以后修改'}
        c.execute('UPDATE interviewer_profiles SET data=? WHERE id=?',(json.dumps(changed,ensure_ascii=False),'custom-existing'))
    run('-c','from app.main import load_data; load_data()')
    with sqlite3.connect(path) as c:
        assert json.loads(c.execute('SELECT data FROM interviewer_profiles WHERE id=?',('custom-existing',)).fetchone()[0])['style']=='用户以后修改'


def test_delete_preserves_history_and_does_not_recreate(client):
    from app.database import Session
    from app.models import InterviewerTombstone
    interview=client.post('/api/v1/interviews',json={'role_id':'cpp','interviewer_id':'alex'}).json()
    iid=interview['id']; original=interview['interviewer_snapshot']
    assert client.delete('/api/v1/interviewers/alex').status_code==200
    assert not any(p['id']=='alex' for p in client.get('/api/v1/interviewers').json())
    assert client.get('/api/v1/interviews/'+iid).json()['interviewer_snapshot']==original
    main.load_data();main.load_data()
    assert not any(p['id']=='alex' for p in client.get('/api/v1/interviewers').json())
    assert client.delete('/api/v1/interviewers/alex').status_code==404
    with Session.begin() as db:
        db.delete(db.get(InterviewerTombstone,'alex'))
    main.load_data()
    assert any(p['id']=='alex' for p in client.get('/api/v1/interviewers').json())
