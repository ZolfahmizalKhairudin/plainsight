"""Create first-run configuration without overwriting existing credentials."""
import argparse
import secrets
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--sqlite', action='store_true', help='Use SQLite for a quick local demo instead of MySQL')
args = parser.parse_args()
root = Path(__file__).resolve().parent
path = root / '.env'
if path.exists():
    print('.env already exists; nothing was changed. Edit it manually if needed.')
else:
    content = (root / '.env.example').read_text(encoding='utf-8')
    content = content.replace('replace-with-a-generated-secret-key', secrets.token_urlsafe(48))
    if args.sqlite:
        content = content.replace('DB_CONNECTION=mysql', 'DB_CONNECTION=sqlite')
    with path.open('x', encoding='utf-8') as file:
        file.write(content)
    path.chmod(0o600)
    print('Created backend/.env with a unique signing key.')
    print('SQLite is enabled.' if args.sqlite else 'Check the MySQL settings in .env and create the database before starting the server.')
