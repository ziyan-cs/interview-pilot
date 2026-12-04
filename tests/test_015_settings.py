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
        assert 'test-only-secret' not in result.text
        assert 'test-only-secret' not in client.get('/api/v1/settings').text
        assert stat.S_IMODE(path.stat().st_mode)==0o600
        monkeypatch.setattr(config,'API_KEY','')
        settings.load()
        assert config.API_KEY=='test-only-secret' and config.REQUEST_TIMEOUT==31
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
