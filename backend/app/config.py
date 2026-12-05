import os
from pathlib import Path
from dotenv import dotenv_values

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
RESOURCES = ROOT / 'resources'
RUNTIME = ROOT / 'runtime'
legacy_env = ROOT / '.env'
runtime_env = RUNTIME / 'config' / '.env'
if legacy_env.exists() and runtime_env.exists():
    raise RuntimeError('检测到旧版和 runtime 配置同时存在，请先明确保留哪一份。')
CONFIG = {**dotenv_values(legacy_env if legacy_env.exists() else runtime_env, encoding='utf-8'), **os.environ}
legacy_db = ROOT / 'interview.db'
runtime_db = RUNTIME / 'db' / 'interview.db'
if legacy_db.exists() and runtime_db.exists() and not CONFIG.get('DATABASE_URL'):
    raise RuntimeError('检测到旧版和 runtime 数据库同时存在，请明确配置 DATABASE_URL。')
if not CONFIG.get('DATABASE_URL') and not legacy_db.exists():
    runtime_db.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
DATABASE_URL = CONFIG.get('DATABASE_URL', f"sqlite:///{legacy_db if legacy_db.exists() else runtime_db}")
API_KEY = CONFIG.get('DEEPSEEK_API_KEY', '') or ''
BASE_URL = CONFIG.get('DEEPSEEK_BASE_URL', 'https://api.deepseek.com') or 'https://api.deepseek.com'
MODEL = CONFIG.get('DEEPSEEK_MODEL', '') or ''
MAX_FOLLOWUPS = 2
DEFAULT_DIFFICULTY = None
DEFAULT_QUESTION_COUNT = 4
REQUEST_TIMEOUT = 60
CATEGORIES = ('technical', 'project', 'scenario', 'behavioral')
# 默认关闭：开启后仅将题库问题发送到 Stack Exchange，不发送学生答案。
ONLINE_SEARCH = (CONFIG.get('ONLINE_SEARCH_ENABLED', 'false') or '').lower() in ('1', 'true', 'yes')
