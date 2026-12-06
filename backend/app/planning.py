"""后端面试计划：先按硬约束筛选，再按角色方向选择实际题目。"""
import json
from collections import Counter
from app import config
from app.models import Interview, Question, TrainingTask
from sqlalchemy import select

# 角色偏好仅用于实际题目排序，不改变已保存的职业资料或评分规则。
ROLE_TERMS = {
    'alex': ('资源','异常','并发','网络','线程','tcp','c++','内存'),
    'claire': ('事件循环','浏览器','react','javascript','前端','类型'),
    'victor': ('系统','架构','性能','延迟','瓶颈','扩容','高并发'),
    'ethan': ('项目','工程','定位','排障','接口','api','测试','复盘'),
    'grace': ('沟通','协作','行为','团队','学习','职业','责任'),
    'marcus': ('决策','质量','风险','性能','责任','复盘','取舍'),
}

ROLE_GUIDANCE = {
    'alex': '围绕回答涉及的资源、并发或网络，追问一个底层机制或失效边界。',
    'claire': '从前端实现、浏览器行为或工程实践中选择一个与回答有关的切入点。',
    'victor': '先明确系统规模或约束，再围绕性能、可靠性或架构取舍提出一个场景问题。',
    'ethan': '询问候选人在真实项目中本人做过的一项行动、验证或排障，不假设其有相关经历。',
    'grace': '作为 HR，优先追问具体行为事例、本人行动、沟通协作或职业动机；不要将技术排障细节当作本轮重点。',
    'marcus': '围绕一个实际选择询问判断依据、风险控制或工程质量影响，避免并列追问。',
}

def dialogue_guidance(profile):
    if not profile: return ''
    builtin={p['id']:p for p in json.loads((config.BACKEND/'data/interviewers.json').read_text(encoding='utf-8'))}
    default=builtin.get(profile.get('id'))
    if default and all(profile.get(k)==default.get(k) for k in ('identity','role_id','specialties','style')):
        return ROLE_GUIDANCE.get(profile['id'],'')
    return ''

def plan(db, body, profile):
    all_questions=list(db.scalars(select(Question).where(Question.role_id==body.role_id,Question.active==True)))
    all_questions=[q for q in all_questions if not json.loads(getattr(q,'interviewer_ids','[]') or '[]') or (profile and profile['id'] in json.loads(q.interviewer_ids))]
    if body.difficulty:
        all_questions=[q for q in all_questions if q.difficulty==body.difficulty]
    if body.mode=='special':
        focus=(body.focus or '').strip().casefold()
        if not focus: raise ValueError('专项面试必须指定考察范围')
        all_questions=[q for q in all_questions if focus in (q.points+' '+q.content).casefold()]
    if len(all_questions)<body.question_count: raise ValueError('符合条件的题目不足，请调整数量、难度或专项范围')
    previous=Counter()
    for (raw,) in db.execute(select(Interview.question_ids)):
        try: previous.update(json.loads(raw))
        except (ValueError,TypeError): continue
    chosen=[]
    practice_ids={row[0] for row in db.execute(select(TrainingTask.question_id).where(TrainingTask.role_id==body.role_id, TrainingTask.status.in_(['pending','practicing','retest'])))}
    builtin={p['id']:p for p in json.loads((config.BACKEND/'data/interviewers.json').read_text(encoding='utf-8'))}
    reference=builtin.get(profile.get('id')) if profile else None
    same=reference and all(profile.get(k)==reference.get(k) for k in ('identity','role_id','specialties'))
    terms=ROLE_TERMS.get(profile['id'],()) if same else ()
    def key(q):
        text=(q.points+' '+q.content).casefold()
        relevance=sum(term.casefold() in text for term in terms)
        # 角色相关度和人工维护优先，但使用次数持续增加后其他题仍有机会进入计划。
        return (previous[q.id] - min(relevance,5)*2 - (2 if q.user_modified else 0) - (2 if q.id in practice_ids else 0), q.id)
    if body.mode=='full':
        if body.question_count < len(config.CATEGORIES): raise ValueError('完整面试至少需要四道主问题')
        for category in config.CATEGORIES:
            candidates=[q for q in all_questions if q.category==category]
            if not candidates: raise ValueError('符合条件的题库缺少完整面试所需题型')
            chosen.append(min(candidates,key=key))
    remaining=[q for q in all_questions if q not in chosen]
    chosen.extend(sorted(remaining,key=key)[:body.question_count-len(chosen)])
    return chosen
