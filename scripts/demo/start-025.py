#!/usr/bin/env python3
"""Run the imported 025 showcase through the project's normal start.py."""
import os
import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
DEMO = ROOT / 'runtime/demo/025-imported'


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--database', type=Path, default=DEMO / 'demo.sqlite3')
    database = parser.parse_args().database.expanduser().resolve()
    if not database.is_file():
        print('演示数据库不存在；先运行 python scripts/demo/import-025.py。', file=sys.stderr)
        return 1
    env = os.environ.copy()
    env.setdefault('INTERVIEW_HOST', '127.0.0.1')
    env.setdefault('INTERVIEW_PORT', '8000')
    env['INTERVIEW_SETTINGS_PATH'] = str(DEMO / 'settings.json')
    env['INTERVIEW_INDEX_DIR'] = str(DEMO / 'index')
    env['INTERVIEW_BACKUP_DIR'] = str(DEMO / 'backups')
    env['DATABASE_URL'] = f"sqlite:///{database.as_posix()}"
    return subprocess.call([sys.executable, str(ROOT / 'start.py')], cwd=ROOT, env=env)


if __name__ == '__main__':
    raise SystemExit(main())
