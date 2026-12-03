"""本地小语料检索：中英文词和中文二元片段的确定性匹配。"""
import json
import math
import re
from collections import Counter
from app.config import ROOT


def tokens(text):
    words = re.findall(r'[a-z0-9_+]+|[\u4e00-\u9fff]+', text.lower())
    result = []
    for word in words:
        if re.fullmatch(r'[\u4e00-\u9fff]+', word):
            result.extend(word[i:i+2] for i in range(len(word)-1))
            if len(word) == 1: result.append(word)
        else: result.append(word)
    return result


def search(role_id, query, limit=3):
    folder = {'cpp':'cpp-backend','web':'web-frontend'}.get(role_id)
    if not folder: return []
    docs = json.loads((ROOT/'knowledge'/folder/'knowledge.json').read_text(encoding='utf-8'))
    query_tokens = set(tokens(query))
    if not query_tokens: return []
    indexed = [(doc, Counter(tokens(doc['title']+' '+' '.join(doc['tags'])+' '+doc['content']))) for doc in docs]
    ranked=[]
    for doc, terms in indexed:
        score=sum((1+math.log(terms[t])) * (1+math.log((len(docs)+1)/(1+sum(t in counts for _,counts in indexed)))) for t in query_tokens if t in terms)
        if score > 0: ranked.append({**doc,'score':round(score,3)})
    return sorted(ranked, key=lambda x:(-x['score'],x['id']))[:limit]
