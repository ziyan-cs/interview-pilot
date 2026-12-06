"""Repair a historically stamped database without rewriting question data."""
import os
from pathlib import Path
import sqlite3
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def test_repair_missing_question_columns(tmp_path):
    path = tmp_path / 'legacy.db'
    env = {**os.environ, 'DATABASE_URL': f'sqlite:///{path}', 'PYTHONPATH': str(ROOT / 'backend')}
    def run(*args):
        return subprocess.run([sys.executable, *args], cwd=ROOT, env=env, check=True, capture_output=True, text=True)
    run('-m', 'alembic', '-c', 'backend/alembic.ini', 'upgrade', 'b8c018')
    run('-c', 'from app.main import load_data; load_data()')
    with sqlite3.connect(path) as db:
        before = db.execute('SELECT id,content,evaluation,user_modified FROM questions ORDER BY id').fetchall()
        assert before
        for name in ('title', 'followups', 'knowledge_ids', 'interviewer_ids'):
            db.execute(f'ALTER TABLE questions DROP COLUMN {name}')
    run('-m', 'alembic', '-c', 'backend/alembic.ini', 'upgrade', 'head')
    run('-c', 'from app.main import load_data; load_data()')
    with sqlite3.connect(path) as db:
        assert db.execute('SELECT id,content,evaluation,user_modified FROM questions ORDER BY id').fetchall() == before
        columns = {row[1] for row in db.execute('PRAGMA table_info(questions)')}
        assert {'title', 'followups', 'knowledge_ids', 'interviewer_ids'} <= columns
        assert db.execute('SELECT version_num FROM alembic_version').fetchone()[0] == 'd0e022'
    run('-m', 'alembic', '-c', 'backend/alembic.ini', 'upgrade', 'head')
