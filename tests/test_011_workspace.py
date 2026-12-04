import json
import time
from pathlib import Path
from app import workspace, workspace_routes
from tests.test_interview import client

def setup(monkeypatch,tmp_path):
    base=tmp_path/'notes';base.mkdir();(base/'folder').mkdir();(base/'folder'/'one.md').write_text('# 测试\n\n第一段\n第二行\n',encoding='utf-8')
    monkeypatch.setattr(workspace,'PROJECT_ROOT',base);monkeypatch.setattr(workspace,'ALLOWED',base);monkeypatch.setattr(workspace,'STORE',tmp_path/'state')
    return base

def test_readonly_index_security_and_incremental(client,monkeypatch,tmp_path):
    base=setup(monkeypatch,tmp_path);outside=tmp_path/'secret.md';outside.write_text('秘密')
    (base/'escape.md').symlink_to(outside)
    def build():
        assert client.post('/api/v1/workspace/index').status_code==200
        for _ in range(100):
            status=client.get('/api/v1/workspace/index/status').json()
            if status['state']!='running': return status
            time.sleep(.01)
        raise AssertionError('index timeout')
    first=build();assert first['state']=='done' and first['scanned']==2 and first['changed']==1 and first['failed']==1
    second=build();assert second['changed']==0
    assert client.get('/api/v1/workspace/file',params={'path':'../secret.md'}).status_code==400
    assert client.get('/api/v1/workspace/file',params={'path':'escape.md'}).status_code==400
    assert client.post('/api/v1/workspace/config',json={'path':str(tmp_path)}).status_code==400
    result=client.get('/api/v1/workspace/search',params={'q':'第二行'}).json();assert result[0]['matches'][0]['line']==4
    assert client.get('/api/v1/workspace/files').json()[0]['status']=='已索引'
    assert (base/'folder'/'one.md').read_text()=='# 测试\n\n第一段\n第二行\n'

def test_explicit_digest_confirmation_cache_and_change(client,monkeypatch,tmp_path):
    base=setup(monkeypatch,tmp_path)
    assert client.post('/api/v1/workspace/review',json={'path':'folder/one.md','line':3,'excerpt':'第一段\n第二行'}).status_code==200
    item=client.get('/api/v1/workspace/review').json()[0]; calls=[]
    def fake(prompt,payload,schema): calls.append(payload);return schema(summary='摘要',points=['考点'],roles=['cpp'])
    monkeypatch.setattr(workspace_routes.llm,'generate',fake)
    payload={'id':item['id'],'digest':item['digest'],'confirm':False}
    assert client.post('/api/v1/workspace/digest',json=payload).status_code==400 and not calls
    payload['confirm']=True
    assert client.post('/api/v1/workspace/digest',json=payload).json()['cached'] is False
    assert calls[0]['text']=='第一段\n第二行'
    assert client.post('/api/v1/workspace/digest',json=payload).json()['cached'] is True and len(calls)==1
    (base/'folder'/'one.md').write_text('已更改',encoding='utf-8')
    assert client.post('/api/v1/workspace/digest',json=payload).status_code==409 and len(calls)==1

def test_digest_failure_is_recorded_without_losing_selection(client,monkeypatch,tmp_path):
    from app import llm
    setup(monkeypatch,tmp_path)
    client.post('/api/v1/workspace/review',json={'path':'folder/one.md','line':3,'excerpt':'第一段'})
    item=client.get('/api/v1/workspace/review').json()[0]
    def fail(*args): raise llm.ModelError('模拟模型失败')
    monkeypatch.setattr(workspace_routes.llm,'generate',fail)
    assert client.post('/api/v1/workspace/digest',json={'id':item['id'],'digest':item['digest'],'confirm':True}).status_code==503
    assert client.get('/api/v1/workspace/review').json()[0]['error']=='模拟模型失败'
