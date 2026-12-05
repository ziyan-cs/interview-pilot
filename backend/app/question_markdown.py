"""题库 Markdown 交换：受限 JSON 值格式的 YAML frontmatter。"""
import json
import re
from app.schemas import QuestionInput
from app import frontmatter


def parse(text):
    if len(text)>50000: raise ValueError('单份题目超过大小限制')
    data,body,_=frontmatter.parse(text)
    qid=data.pop('id',None)
    unknown=set(data)-set(QuestionInput.model_fields)
    if unknown: raise ValueError('包含暂不支持的题目字段')
    if not isinstance(qid,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,100}',qid): raise ValueError('题目 ID 无效')
    for field in ('title','source','reference'):
        if data.get(field) is None: data.pop(field,None)
    data['content']=body.strip()
    try: question=QuestionInput.model_validate(data)
    except ValueError as exc: raise ValueError('题目字段不完整或无效') from exc
    return qid,question


def render(question):
    fields=('id','role_id','category','difficulty','points','evaluation','reference','source','review_status','active','title','followups','knowledge_ids','interviewer_ids')
    def value(key):
        raw=getattr(question,key)
        return json.loads(raw or '[]') if key in ('followups','knowledge_ids','interviewer_ids') else raw
    return '---\n'+'\n'.join(f'{key}: {json.dumps(value(key),ensure_ascii=False)}' for key in fields)+'\n---\n\n'+question.content+'\n'
