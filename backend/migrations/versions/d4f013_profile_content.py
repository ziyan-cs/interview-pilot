"""Apply the user-approved interviewer content once.

Revision ID: d4f013
Revises: c8e1a012
"""
import json
from alembic import op
import sqlalchemy as sa
revision = 'd4f013'
down_revision = 'c8e1a012'
branch_labels = None
depends_on = None

# Frozen content: later edits to the seed file cannot change this migration.
PROFILES = json.loads(r'''
[
  {
    "id": "alex",
    "name": "陈远",
    "identity": "C++ 后端技术专家",
    "role_id": "cpp",
    "avatar": "/avatars/interviewers/alex.png",
    "company": "云川科技",
    "background": "拥有 8 年 C++ 后端研发经验，长期从事 Linux 服务端开发、高性能网络通信与多线程程序设计。熟悉现代 C++、STL、内存管理、操作系统及 TCP/IP 协议。面试注重候选人的基础知识、代码逻辑和底层原理，善于根据回答逐层追问，判断候选人是否真正理解相关技术。",
    "specialties": "现代 C++、Linux、网络编程、并发编程",
    "style": "严谨细致，注重技术原理与基础知识",
    "difficulty": "标准"
  },
  {
    "id": "claire",
    "name": "林清",
    "identity": "Web 前端技术负责人",
    "role_id": "web",
    "avatar": "/avatars/interviewers/claire.png",
    "company": "星澜科技",
    "background": "拥有 7 年 Web 前端研发经验，曾负责企业级管理平台、数据可视化系统及组件库建设。熟悉 JavaScript、TypeScript、React、浏览器工作原理与前端工程化。重视候选人的实际开发能力、组件设计思路、代码可维护性和用户体验意识，善于通过具体业务场景考察技术知识的应用能力。",
    "specialties": "JavaScript、TypeScript、React、前端工程化",
    "style": "温和专业，注重实践与技术理解",
    "difficulty": "标准"
  },
  {
    "id": "victor",
    "name": "周衡",
    "identity": "资深系统架构师",
    "role_id": "cpp",
    "avatar": "/avatars/interviewers/victor.png",
    "company": "云川科技",
    "background": "拥有 12 年服务端研发与系统架构设计经验，长期参与高并发服务、分布式系统及基础设施建设。熟悉网络通信、并发模型、数据库、缓存及系统性能分析。面试侧重系统性思维、问题拆解和技术方案取舍，习惯从实际业务需求出发，引导候选人分析系统瓶颈、异常场景与架构设计的合理性。",
    "specialties": "系统设计、高并发、分布式架构、性能优化",
    "style": "深度追问，强调架构思维与技术取舍",
    "difficulty": "进阶"
  },
  {
    "id": "ethan",
    "name": "许程",
    "identity": "全栈开发工程师",
    "role_id": "web",
    "avatar": "/avatars/interviewers/ethan.png",
    "company": "远序软件",
    "background": "拥有 6 年全栈开发经验，参与过企业级 Web 应用从需求分析、架构设计到部署交付的完整开发流程。熟悉 React、TypeScript、RESTful API、关系型数据库、Git 及自动化测试。面试注重候选人的真实项目经历，通过追问功能实现、技术选型、接口设计和故障排查过程，考察独立开发能力与工程实践水平。",
    "specialties": "Web 应用开发、REST API、前后端协作、项目工程化",
    "style": "务实直接，侧重项目深挖与问题解决",
    "difficulty": "标准"
  },
  {
    "id": "grace",
    "name": "苏宁",
    "identity": "技术招聘 HR",
    "role_id": "web",
    "avatar": "/avatars/interviewers/grace.png",
    "company": "星澜科技",
    "background": "拥有 8 年互联网技术人才招聘经验，长期负责校园招聘、实习生招聘及研发岗位人才评估。了解技术岗位的基本能力要求，擅长结构化行为面试与 STAR 面试方法。重点考察候选人的沟通表达、团队协作、学习能力、职业动机与自我认知，鼓励候选人结合真实经历进行清晰、有逻辑的回答。",
    "specialties": "行为面试、校园招聘、沟通表达、职业规划",
    "style": "亲和自然，注重表达逻辑与真实经历",
    "difficulty": "基础"
  },
  {
    "id": "marcus",
    "name": "沈毅",
    "identity": "研发部门负责人",
    "role_id": "cpp",
    "avatar": "/avatars/interviewers/marcus.png",
    "company": "远序软件",
    "background": "拥有 15 年软件研发经验及多年研发团队管理经验，曾负责核心业务系统建设、技术方案评审与研发人才培养。具备扎实的服务端开发基础和丰富的项目管理经验。面试综合考察候选人的技术理解、工程意识、问题分析、团队协作及成长潜力，重视回答背后的判断依据，而非单纯的标准答案。",
    "specialties": "研发管理、技术决策、工程质量、综合能力评估",
    "style": "沉稳严格，重视独立思考与综合素质",
    "difficulty": "进阶"
  }
]
''')

def upgrade():
    bind = op.get_bind()
    rows = bind.execute(sa.text('SELECT id, data FROM interviewer_profiles')).fetchall()
    by_name = {}
    for row in rows:
        try:
            name = json.loads(row.data).get('name')
        except (TypeError, ValueError):
            continue
        by_name.setdefault(name, []).append(row.id)
    for order, item in enumerate(PROFILES):
        ids = by_name.get(item['name'], [])
        if not ids:
            continue
        target = item['id'] if item['id'] in ids else ids[0]
        data = {k: v for k, v in item.items() if k != 'id'}
        bind.execute(sa.text('UPDATE interviewer_profiles SET data=:data, builtin=:builtin, sort_order=:sort_order WHERE id=:id'), {'data': json.dumps(data, ensure_ascii=False), 'builtin': True, 'sort_order': order, 'id': target})

def downgrade():
    # 内容更新不可可靠反推此前用户资料；回退版本不删除或覆盖资料。
    pass
