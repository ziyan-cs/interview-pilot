import os
from pathlib import Path
from dotenv import dotenv_values

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
CONFIG = {**dotenv_values(ROOT / '.env'), **os.environ}
DATABASE_URL = CONFIG.get('DATABASE_URL', f"sqlite:///{ROOT / 'interview.db'}")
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
