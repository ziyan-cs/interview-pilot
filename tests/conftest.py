from pathlib import Path
import atexit
import os
import sys
import tempfile

# 必须在测试模块导入 app.config 之前隔离数据库；不得触及开发库。
_test_database = tempfile.TemporaryDirectory(prefix='interview-pytest-')
atexit.register(_test_database.cleanup)
os.environ['DATABASE_URL'] = 'sqlite:///' + str(Path(_test_database.name) / 'test.db')
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
