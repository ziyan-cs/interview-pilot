"""本地小语料检索：中英文词和中文二元片段的确定性匹配。"""
import json
import math
import re
from collections import Counter
from app.config import ROOT
from app import frontmatter


def tokens(text):
    words = re.findall(r'[a-z0-9_+]+|[\u4e00-\u9fff]+', text.lower())
    result = []
    for word in words:
        if re.fullmatch(r'[\u4e00-\u9fff]+', word):
            result.extend(word[i:i+2] for i in range(len(word)-1))
            if len(word) == 1: result.append(word)
        else: result.append(word)
    return result


def documents(role_id):
    folder = {'cpp':'01-Cpp-Backend','web':'02-Web-Frontend'}.get(role_id)
    if not folder: return []
    docs=[]
    for path in sorted((ROOT/'resources'/'knowledge'/folder).glob('*.md')):
        text=path.read_text(encoding='utf-8')
        meta,content,line=frontmatter.parse(text)
        required=('id','role_id','title','tags','source_type','source')
        if any(k not in meta for k in required) or meta['role_id'] != role_id:
            raise ValueError(f'知识字段无效: {path.name}')
        docs.append({**meta,'content':content.strip(),'document_path':path.relative_to(ROOT).as_posix(),'line':line})
    return docs


def search(role_id, query, limit=3, include_ids=()):
    docs=documents(role_id)
    query_tokens = set(tokens(query))
    if not query_tokens and not include_ids: return []
    indexed = [(doc, Counter(tokens(doc['title']+' '+' '.join(doc['tags'])+' '+doc['content']))) for doc in docs]
    ranked=[]
    for doc, terms in indexed:
        score=sum((1+math.log(terms[t])) * (1+math.log((len(docs)+1)/(1+sum(t in counts for _,counts in indexed)))) for t in query_tokens if t in terms)
        if score > 0 or doc['id'] in include_ids: ranked.append({**doc,'score':round(score,3)})
    return sorted(ranked, key=lambda x:(x['id'] not in include_ids,-x['score'],x['id']))[:limit]
