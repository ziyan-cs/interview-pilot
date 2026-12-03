from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from app.config import DATABASE_URL

engine = create_engine(DATABASE_URL, connect_args={'check_same_thread': False, 'timeout': 10})
@event.listens_for(engine, 'connect')
def sqlite_setup(conn, _):
    conn.execute('PRAGMA foreign_keys=ON')
    conn.execute('PRAGMA busy_timeout=10000')
class Base(DeclarativeBase):
    pass
Session = sessionmaker(bind=engine, expire_on_commit=False)
