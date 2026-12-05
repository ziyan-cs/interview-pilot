from pathlib import Path
import atexit
import os
import sys
import tempfile

# 必须在测试模块导入 app.config 之前隔离数据库；不得触及开发库。
_test_database = tempfile.TemporaryDirectory(prefix='interview-pytest-')
atexit.register(_test_database.cleanup)
os.environ['INTERVIEW_INDEX_DIR'] = str(Path(_test_database.name) / 'knowledge-index')
os.environ['INTERVIEW_BACKUP_DIR'] = str(Path(_test_database.name) / 'backups')
os.environ['INTERVIEW_SETTINGS_PATH'] = str(Path(_test_database.name) / 'settings.json')
os.environ['DATABASE_URL'] = 'sqlite:///' + str(Path(_test_database.name) / 'test.db')
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
