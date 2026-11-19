"""Cold starts: little database work when the schema is already in place, and no
document libraries loaded until a document is actually processed."""
import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy import event, inspect

from database import Base, engine
from services.deployment import initialize_schema

BACKEND = Path(__file__).resolve().parents[1]


def statements_during(action):
    seen = []
    listener = lambda *args: seen.append(args[2])
    event.listen(engine, 'before_cursor_execute', listener)
    try:
        action()
    finally:
        event.remove(engine, 'before_cursor_execute', listener)
    return seen


def test_startup_on_an_existing_schema_only_reads(client):
    # The client fixture has already started the app once, so every table exists.
    seen = statements_during(initialize_schema)
    assert not any(sql.lstrip().upper().startswith(('CREATE', 'ALTER')) for sql in seen), seen
    assert len(seen) <= 6, seen


def test_startup_recreates_a_missing_table(client):
    Base.metadata.tables['analysis_reviews'].drop(engine)
    assert 'analysis_reviews' not in inspect(engine).get_table_names()
    initialize_schema()
    assert 'analysis_reviews' in inspect(engine).get_table_names()


def test_importing_the_app_does_not_load_document_libraries():
    env = {**os.environ, 'PYTHONPATH': str(BACKEND)}
    code = ('import sys, main; '
            'print("loaded:" + ",".join(m for m in ("pypdf", "PIL", "pypdfium2", "tesserocr") if m in sys.modules))')
    result = subprocess.run([sys.executable, '-c', code], cwd=BACKEND, env=env, capture_output=True, text=True, timeout=120)
    assert result.returncode == 0, result.stderr
    assert 'loaded:\n' in result.stdout, result.stdout
