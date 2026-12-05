"""面试请求逐次授权令牌：绑定答案、片段、来源状态与短期有效期。"""
import base64
import hashlib
import hmac
import json
import secrets
import time
from app import workspace

_SECRET=secrets.token_bytes(32)

def binding(iid,body):
    return hashlib.sha256(json.dumps({'iid':iid,'request_id':body.request_id,'question_id':body.question_id,'text':body.text,'transcription_id':body.transcription_id},sort_keys=True,ensure_ascii=False).encode()).hexdigest()

def issue(iid,body,items):
    raw=json.dumps({'binding':binding(iid,body),'items':items,'expires':int(time.time())+600},ensure_ascii=False,separators=(',',':')).encode()
    signature=hmac.new(_SECRET,raw,hashlib.sha256).digest()
    return base64.urlsafe_b64encode(raw).decode()+'.'+base64.urlsafe_b64encode(signature).decode()

def validate(token,iid,body,role_id,interviewer_id,query):
    try:
        raw_encoded,signature=token.split('.',1)
        raw=base64.b64decode(raw_encoded,altchars=b'-_',validate=True)
        supplied=base64.b64decode(signature,altchars=b'-_',validate=True)
        if not hmac.compare_digest(supplied,hmac.new(_SECRET,raw,hashlib.sha256).digest()): raise ValueError()
        data=json.loads(raw)
        if data['binding']!=binding(iid,body) or data['expires']<time.time(): raise ValueError()
        current=workspace.retrieve(role_id,interviewer_id,query)
        if current!=data['items']: raise ValueError()
        return current
    except (ValueError,KeyError,TypeError,UnicodeError):
        raise ValueError('知识内容、授权或会话已变化，请重新确认') from None
