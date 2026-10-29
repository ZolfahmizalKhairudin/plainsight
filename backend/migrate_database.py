"""Optional, explicit one-time record copy into an EMPTY hosted database.
Never changes the source. No credentials are accepted on the command line.
"""
import argparse
import getpass
import json
from sqlalchemy import JSON, MetaData, Table, create_engine, func, inspect, select, text
from database import Base, normalize_database_url
import models
from services.agreement_builder import AgreementDraft
from services.contract_chat import ChatDocument
from services.deployment import initialize_schema


def copy_records(source, target, apply=False):
    tables = Base.metadata.sorted_tables
    source_meta = MetaData()
    reflected = {}
    counts = {}
    with source.connect() as connection:
        available = set(inspect(connection).get_table_names())
        for table in tables:
            if table.name not in available:
                counts[table.name] = 0
                continue
            reflected[table.name] = Table(table.name, source_meta, autoload_with=connection)
            counts[table.name] = connection.scalar(select(func.count()).select_from(reflected[table.name]))
    if not apply:
        return counts
    initialize_schema(target)
    with target.begin() as destination, source.connect() as origin:
        for table in tables:
            if destination.scalar(select(func.count()).select_from(table)):
                raise ValueError('Destination is not empty; no rows were copied.')
        for table in tables:
            if table.name not in reflected:
                continue
            rows = origin.execute(select(reflected[table.name]))
            batch = []
            for row in rows.mappings():
                values = {c.name:row[c.name] for c in table.columns if c.name in row}
                for column in table.columns:
                    if column.name in values and isinstance(column.type, JSON) and isinstance(values[column.name], str):
                        values[column.name] = json.loads(values[column.name])
                batch.append(values)
                if len(batch) == 250:
                    destination.execute(table.insert(), batch); batch = []
            if batch:
                destination.execute(table.insert(), batch)
        if target.dialect.name == 'postgresql':
            for table in tables:
                for column in table.primary_key.columns:
                    sequence = destination.scalar(text('SELECT pg_get_serial_sequence(:table_name, :column_name)'), {'table_name':table.fullname, 'column_name':column.name})
                    if sequence:
                        maximum = destination.scalar(select(func.max(column)))
                        destination.execute(text('SELECT setval(CAST(:sequence AS regclass), :value, :called)'), {'sequence':sequence,'value':maximum or 1,'called':maximum is not None})
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true',help='Copy records; without this flag only source row counts are read.')
    args = parser.parse_args()
    source_url = normalize_database_url(getpass.getpass('Source database URL (hidden): '))
    target_url = normalize_database_url(getpass.getpass('Supabase Session pooler URL (hidden): '))
    if target_url.get_backend_name() != 'postgresql':
        raise SystemExit('The destination must be the Supabase PostgreSQL URL.')
    if source_url == target_url:
        raise SystemExit('Source and destination must differ.')
    source = create_engine(source_url, pool_pre_ping=True)
    target = create_engine(target_url, pool_pre_ping=True)
    try:
        counts = copy_records(source, target, apply=args.apply)
        for name,count in counts.items():print(f'{name}: {count}')
        print('Records copied. Reupload profile/cover images on the hosted site.' if args.apply else 'Read-only check complete. Add --apply only when ready to copy into an empty destination.')
    except Exception as error:
        # Avoid echoing connection credentials or private row contents.
        raise SystemExit(f'Migration stopped ({type(error).__name__}). No destination row-copy transaction was committed. Check connections, source schema and that the destination is empty.') from None
    finally:
        source.dispose();target.dispose()


if __name__ == '__main__':main()
