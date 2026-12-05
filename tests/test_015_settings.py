import stat
from fastapi.testclient import TestClient
from app import config, settings
from app.main import app


def test_settings_mask_persist_and_loopback_guard(monkeypatch, tmp_path):
    path=tmp_path/'settings.json'
    monkeypatch.setattr(settings,'PATH',path)
    monkeypatch.setattr(config,'API_KEY','')
    monkeypatch.setattr(config,'MODEL','')
    monkeypatch.setattr(config,'REQUEST_TIMEOUT',60)
    monkeypatch.setattr(config,'MAX_FOLLOWUPS',2)
    with TestClient(app) as client:
        result=client.put('/api/v1/settings',json={'api_key':'test-only-secret','model':'deepseek-chat','timeout':31,'max_followups':1})
        assert result.status_code==200
        assert result.json()['api_key_set'] is True
        assert result.json()['api_key_mask']=='********'
        assert 'test-only-secret' not in result.text
        assert 'test-only-secret' not in client.get('/api/v1/settings').text
        assert stat.S_IMODE(path.stat().st_mode)==0o600
        monkeypatch.setattr(config,'API_KEY','')
        settings.load()
        assert config.API_KEY=='test-only-secret' and config.REQUEST_TIMEOUT==31
        cleared=client.delete('/api/v1/settings/api-key')
        assert cleared.status_code==200 and cleared.json()['api_key_set'] is False
        assert cleared.json()['api_key_mask'] is None and config.API_KEY==''
        settings.load()
        assert config.API_KEY==''
        assert client.put('/api/v1/settings',json={'model':'bad','timeout':31,'max_followups':1}).status_code==422
        bad=client.put('/api/v1/settings',json={'api_key':'do-not-echo','model':'deepseek-chat','timeout':1,'max_followups':1})
        assert bad.status_code==422 and 'do-not-echo' not in bad.text
        assert client.get('/api/v1/settings',headers={'Origin':'https://attacker.example'}).status_code==403
        assert client.get('/api/v1/settings',headers={'Host':'attacker.example'}).status_code==403


def test_backup_and_export_are_local_and_valid(monkeypatch, tmp_path):
    import sqlite3
    monkeypatch.setattr(settings,'BACKUPS',tmp_path/'backups')
    with TestClient(app) as client:
        response=client.post('/api/v1/settings/backup')
        assert response.status_code==200
        name=response.json()['name']
        path=settings.BACKUPS/name
        assert stat.S_IMODE(path.stat().st_mode)==0o600
        with sqlite3.connect(path) as connection:
            assert connection.execute('pragma integrity_check').fetchone()[0]=='ok'
        download=client.get('/api/v1/settings/backup/'+name)
        assert download.status_code==200 and download.content.startswith(b'SQLite format 3')
        assert client.get('/api/v1/settings/backup/'+name,headers={'Origin':'https://attacker.example'}).status_code==403


def test_directory_authorization_requires_confirmation_and_can_be_revoked(monkeypatch, tmp_path):
    from app import workspace
    store=tmp_path/'index'; notes=tmp_path/'notes'; notes.mkdir()
    (notes/'test.md').write_text('# test\ncontent',encoding='utf-8')
    monkeypatch.setattr(workspace,'STORE',store)
    with TestClient(app) as client:
        body={'path':str(notes),'confirm':False}
        assert client.post('/api/v1/workspace/authorizations',json=body).status_code==400
        body['confirm']=True
        assert client.post('/api/v1/workspace/authorizations',json=body,headers={'Origin':'https://attacker.example'}).status_code==403
        assert client.post('/api/v1/workspace/authorizations',json=body).status_code==200
        assert client.post('/api/v1/workspace/config',json={'path':str(notes)}).status_code==200
        assert client.get('/api/v1/workspace/file',params={'path':'test.md'}).status_code==200
        assert client.request('DELETE','/api/v1/workspace/authorizations',json=body).status_code==200
        assert workspace.root()==workspace.PROJECT_ROOT
        assert client.get('/api/v1/workspace/file',params={'path':'test.md'}).status_code==400
        assert workspace.search('content')==[]


def test_defaults_voice_path_and_local_microphone_test(monkeypatch,tmp_path):
    from app import voice
    monkeypatch.setattr(settings,'PATH',tmp_path/'settings.json')
    monkeypatch.setattr(config,'DEFAULT_DIFFICULTY',None)
    monkeypatch.setattr(config,'DEFAULT_QUESTION_COUNT',4)
    monkeypatch.setattr(config,'MAX_FOLLOWUPS',2)
    monkeypatch.setattr(config,'REQUEST_TIMEOUT',60)
    monkeypatch.setattr(config,'API_KEY','test')
    monkeypatch.setattr(config,'MODEL','deepseek-chat')
    monkeypatch.setattr(voice,'MODEL_DIR',tmp_path)
    monkeypatch.setattr(voice,'_model',None)
    monkeypatch.setattr(voice,'transcribe',lambda data: ('本地转写',{}))
    with TestClient(app) as client:
        body={'model':'deepseek-chat','timeout':30,'max_followups':1,'default_difficulty':'基础','default_question_count':5,'voice_model_path':str(tmp_path)}
        result=client.put('/api/v1/settings',json=body)
        assert result.status_code==200
        assert config.DEFAULT_DIFFICULTY=='基础' and config.DEFAULT_QUESTION_COUNT==5
        assert result.json()['voice']['model_path']==str(tmp_path)
        result=client.post('/api/v1/settings/voice-test',files={'audio':('sample.wav',b'test','audio/wav')})
        assert result.status_code==200 and result.json()['text']=='本地转写'
        assert client.post('/api/v1/settings/voice-test',files={'audio':('sample.wav',b'test','audio/wav')},headers={'Origin':'https://attacker.example'}).status_code==403


def test_export_and_explicit_cleanup_back_up_only_selected(monkeypatch,tmp_path):
    import sqlite3
    monkeypatch.setattr(settings,'BACKUPS',tmp_path/'backups')
    with TestClient(app) as client:
        first=client.post('/api/v1/interviews',json={'role_id':'cpp'}).json()['id']
        second=client.post('/api/v1/interviews',json={'role_id':'web'}).json()['id']
        request={'interview_ids':[first]}
        exported=client.post('/api/v1/settings/data/export',json=request)
        assert exported.status_code==200 and exported.json()['interviews'][0]['id']==first
        assert client.post('/api/v1/settings/data/clear',json=request).status_code==400
        assert client.get('/api/v1/interviews/'+first).status_code==200
        cleared=client.post('/api/v1/settings/data/clear',json={**request,'confirm':'确认清理'})
        assert cleared.status_code==200 and cleared.json()['deleted']==1
        assert client.get('/api/v1/interviews/'+first).status_code==404
        assert client.get('/api/v1/interviews/'+second).status_code==200
        with sqlite3.connect(settings.BACKUPS/cleared.json()['backup']) as db:
            assert db.execute('select count(*) from interviews where id=?',(first,)).fetchone()[0]==1


def test_revocation_overrides_broader_preconfigured_root(monkeypatch,tmp_path):
    from app import workspace
    project=tmp_path/'project'; project.mkdir()
    allowed=tmp_path/'allowed'; allowed.mkdir()
    notes=allowed/'notes';notes.mkdir();(notes/'item.md').write_text('安全测试',encoding='utf-8')
    monkeypatch.setattr(workspace,'PROJECT_ROOT',project)
    monkeypatch.setattr(workspace,'ALLOWED',allowed)
    monkeypatch.setattr(workspace,'STORE',tmp_path/'index')
    workspace.authorize_root(str(notes));workspace.set_root(str(notes));workspace.build()
    source=workspace.configure_source(str(notes),['cpp'],[],True)
    assert workspace.retrieve('cpp',None,'安全测试')
    workspace.revoke_root(str(notes))
    assert not workspace.permitted(notes)
    assert workspace.retrieve('cpp',None,'安全测试')==[]
    assert not next(item for item in workspace.sources() if item['id']==source['id'])['enabled']
    import pytest
    with pytest.raises(ValueError): workspace.read('item.md',str(notes))
    workspace.authorize_root(str(notes))
    assert workspace.permitted(notes) and workspace.read('item.md',str(notes))[0]=='安全测试'
