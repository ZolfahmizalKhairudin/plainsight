"""Production startup checks and backend-only database table protection."""
import os
from sqlalchemy import text
from database import Base, engine
from services.storage import remote_storage, storage_config, verify_remote_storage


def validate_production():
    if os.getenv('APP_ENV', 'development').lower() != 'production':
        return
    if engine.dialect.name != 'postgresql':
        raise RuntimeError('Production requires the Supabase PostgreSQL DATABASE_URL.')
    if not remote_storage():
        raise RuntimeError('Set STORAGE_BACKEND=supabase in production to preserve profile images.')
    storage_config()
    verify_remote_storage()


def initialize_schema(db_engine=engine):
    # Create tables and enable RLS in the same PostgreSQL transaction. The app
    # connects as the owner (postgres); anonymous Supabase Data API users get no
    # policies granting access to password hashes or private contract text.
    with db_engine.begin() as connection:
        Base.metadata.create_all(bind=connection)
        # create_all only builds indexes for new tables. Add the history-list index
        # to databases created before it existed (a no-op when it is already there).
        for index in Base.metadata.tables['analyses'].indexes:
            if index.name == 'ix_analyses_user_created':
                index.create(bind=connection, checkfirst=True)
        if db_engine.dialect.name == 'postgresql':
            quote = db_engine.dialect.identifier_preparer.quote
            for table in Base.metadata.sorted_tables:
                name = f'{quote(table.schema)}.{quote(table.name)}' if table.schema else quote(table.name)
                connection.execute(text(f'ALTER TABLE {name} ENABLE ROW LEVEL SECURITY'))
