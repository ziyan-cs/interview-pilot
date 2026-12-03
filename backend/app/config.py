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
CATEGORIES = ('technical', 'project', 'scenario', 'behavioral')
