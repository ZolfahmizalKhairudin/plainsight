"""Add profile fields to the configured database without dropping records.
Stop the server and back up your database before running this script.
"""
from sqlalchemy import inspect, text
from database import engine


def migrate_profiles(target_engine):
    if 'users' not in inspect(target_engine).get_table_names():
        print('No users table yet. Start the server to create the new schema.')
        return
    columns = {c['name'] for c in inspect(target_engine).get_columns('users')}
    # MySQL ALTER TABLE statements can auto-commit; every step is safe to rerun.
    for column, size in [('first_name', 100), ('last_name', 100), ('username', 30)]:
        if column not in columns:
            with target_engine.begin() as conn:
                conn.execute(text(f'ALTER TABLE users ADD COLUMN {column} VARCHAR({size}) NULL'))
    with target_engine.begin() as conn:
        rows = conn.execute(text('SELECT id, name, first_name, last_name, username FROM users ORDER BY id')).mappings().all()
        used = {row['username'].lower() for row in rows if row['username']}
        for row in rows:
            username = row['username']
            if not username:
                base = 'user_' + str(row['id'])
                username = base
                suffix = 1
                while username.lower() in used:
                    username = base + '_' + str(suffix)
                    suffix += 1
                used.add(username.lower())
            # Keep the entire old name intact; never guess a family-name boundary.
            first = row['first_name'] if row['first_name'] is not None else (row['name'] or 'User')
            last = row['last_name'] if row['last_name'] is not None else ''
            conn.execute(text('UPDATE users SET first_name=:first, last_name=:last, username=:username WHERE id=:id'),
                {'first': first, 'last': last, 'username': username, 'id': row['id']})
    inspector = inspect(target_engine)
    unique = inspector.get_unique_constraints('users') + inspector.get_indexes('users')
    if not any(item.get('column_names') == ['username'] and item.get('unique', True) for item in unique):
        with target_engine.begin() as conn:
            conn.execute(text('CREATE UNIQUE INDEX uq_users_username ON users (username)'))
    print('Profile migration complete. Existing names, passwords, IDs and linked records preserved.')
    print('Existing accounts: use Settings to choose your username and complete first/last name.')


if __name__ == '__main__':
    migrate_profiles(engine)
