import os
from sqlalchemy import URL, create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker
from config import BASE_DIR


def normalize_database_url(raw):
    raw = raw.strip()
    if raw.startswith('postgres://'):
        raw = 'postgresql://' + raw[len('postgres://'):]
    url = make_url(raw)
    if url.get_backend_name() == 'postgresql':
        url = url.set(drivername='postgresql+psycopg')
        url = url.update_query_dict({'sslmode': url.query.get('sslmode', 'require')})
    return url


def database_url():
    raw = os.getenv('DATABASE_URL', '').strip()
    if raw:
        return normalize_database_url(raw)
    if os.getenv('APP_ENV', 'development').lower() == 'production':
        raise RuntimeError('DATABASE_URL is required in production.')
    if os.getenv('DB_CONNECTION', 'mysql').lower() == 'sqlite':
        return URL.create('sqlite', database=str(BASE_DIR / 'plainsight.db'))
    return URL.create(
        'mysql+pymysql', username=os.getenv('DB_USERNAME', 'root'),
        password=os.getenv('DB_PASSWORD', ''), host=os.getenv('DB_HOST', '127.0.0.1'),
        port=int(os.getenv('DB_PORT', '3306')), database=os.getenv('DB_DATABASE', 'plainsight'),
        query={'charset': 'utf8mb4'},
    )


DATABASE_URL = database_url()
is_sqlite = DATABASE_URL.get_backend_name() == 'sqlite'
options = {'connect_args': {'check_same_thread': False}} if is_sqlite else {}
if DATABASE_URL.get_backend_name() == 'postgresql':
    options.update(pool_size=5, max_overflow=2, pool_timeout=30)
engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=1800, **options)
if is_sqlite:
    @event.listens_for(engine, 'connect')
    def sqlite_foreign_keys(connection, _):
        connection.execute('PRAGMA foreign_keys=ON')

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    with SessionLocal() as db:
        yield db
