"""无执行功能的有限 YAML frontmatter：标量、JSON 值及简单列表。"""
import json
import re


def scalar(value):
    value=value.strip()
    if not value: return None
    try: return json.loads(value)
    except json.JSONDecodeError: pass
    if value.startswith("'") and value.endswith("'") and len(value)>=2:
        return value[1:-1].replace("''", "'")
    if value.startswith(('{','[','!','&','*','|','>','"',"'")):
        raise ValueError('不支持的 YAML 值')
    return value


def parse(text):
    text=text.replace('\r\n','\n').replace('\r','\n')
    if not text.startswith('---\n') or '\n---\n' not in text[4:]: raise ValueError('缺少 frontmatter')
    header,body=text[4:].split('\n---\n',1)
    data={}; current=None
    for line in header.splitlines():
        if not line.strip() or line.lstrip().startswith('#'): continue
        if line.startswith('  - ') or line.startswith('- '):
            if current is None: raise ValueError('列表格式无效')
            if data[current] is None: data[current]=[]
            if not isinstance(data[current],list): raise ValueError('列表格式无效')
            data[current].append(scalar(line.lstrip()[2:]))
            continue
        key,sep,value=line.partition(':')
        if not sep or not re.fullmatch(r'[a-z_]+',key) or key in data: raise ValueError('元数据字段无效')
        data[key]=scalar(value) if value.strip() else None
        current=key
    return data,body.strip(),len(header.splitlines())+4
