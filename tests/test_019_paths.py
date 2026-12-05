import json
from pathlib import Path


def test_migrate_builtin_index_paths_preserves_external_sources(monkeypatch, tmp_path):
    from app import config, workspace
    root=tmp_path/'project'; root.mkdir()
    resources=root/'resources'; resources.mkdir()
    knowledge=resources/'knowledge'; knowledge.mkdir()
    external=tmp_path/'external'; external.mkdir()
    monkeypatch.setattr(config,'ROOT',root)
    monkeypatch.setattr(config,'RESOURCES',resources)
    monkeypatch.setattr(workspace,'PROJECT_ROOT',knowledge)
    monkeypatch.setattr(workspace,'STORE',tmp_path/'index')
    old=root/'knowledge'
    with workspace.db() as db:
        db.execute('INSERT INTO settings VALUES (?,?)',('root',str(old)))
        db.execute('INSERT INTO settings VALUES (?,?)',('authorized_roots',json.dumps([str(old/'nested'),str(external)])))
        db.execute('INSERT INTO rag_sources VALUES (?,?,?,?,?)',('local',str(old), '["cpp"]','[]',1))
        db.execute('INSERT INTO rag_sources VALUES (?,?,?,?,?)',('external',str(external), '["cpp"]','[]',1))
        db.execute('INSERT INTO files VALUES (?,?,?,?,?)',(str(old),'one.md','hash',4,'one'))
        db.execute('INSERT INTO grams VALUES (?,?,?)',(str(old),'one.md','on'))
        db.execute('INSERT INTO review(root,path,digest,line,excerpt) VALUES (?,?,?,?,?)',(str(old),'one.md','hash',1,'x'))
    workspace.migrate_legacy_project_paths()
    workspace.migrate_legacy_project_paths()
    with workspace.db() as db:
        assert db.execute("SELECT value FROM settings WHERE key='root'").fetchone()[0]==str(knowledge)
        roots=json.loads(db.execute("SELECT value FROM settings WHERE key='authorized_roots'").fetchone()[0])
        assert roots==[str(knowledge/'nested'),str(external)]
        assert dict(db.execute('SELECT id,root FROM rag_sources'))=={'local':str(knowledge),'external':str(external)}
        for table in ('files','grams','review'):
            assert db.execute(f'SELECT root FROM {table}').fetchone()[0]==str(knowledge)


def test_config_prefers_legacy_and_refuses_ambiguous_databases(tmp_path):
    import os, shutil, subprocess, sys
    source=Path(__file__).resolve().parents[1]/'backend/app/config.py'
    app=tmp_path/'backend/app';app.mkdir(parents=True)
    shutil.copy2(source,app/'config.py')
    env=os.environ.copy()
    for name in ('DATABASE_URL','INTERVIEW_INDEX_DIR','INTERVIEW_SETTINGS_PATH'):
        env.pop(name,None)
    env['PYTHONPATH']=str(tmp_path/'backend')
    def run():
        return subprocess.run([sys.executable,'-c','from app.config import DATABASE_URL;print(DATABASE_URL)'],env=env,capture_output=True,text=True)
    first=run();assert first.returncode==0 and '/runtime/db/interview.db' in first.stdout
    (tmp_path/'interview.db').touch()
    legacy=run();assert legacy.returncode==0 and str(tmp_path/'interview.db') in legacy.stdout
    (tmp_path/'runtime/db/interview.db').touch()
    ambiguous=run();assert ambiguous.returncode!=0 and '数据库同时存在' in ambiguous.stderr


def test_builtin_model_legacy_path_is_remapped(monkeypatch,tmp_path):
    from app import voice
    monkeypatch.setattr(voice,'ROOT',tmp_path)
    assert voice.compatible_model_dir(tmp_path/'.models/sensevoice')==tmp_path/'resources/models/sensevoice'
    external=tmp_path/'outside/model'
    assert voice.compatible_model_dir(external)==external
