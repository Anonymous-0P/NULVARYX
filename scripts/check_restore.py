"""Compare a pair of private local clusters without printing records or credentials."""

from collections import Counter
from pathlib import Path

import psycopg
from psycopg import sql


def connect(port: int):
    return psycopg.connect(
        host="127.0.0.1",
        port=port,
        user="nx_cluster",
        dbname="nulvaryx",
        password=Path(".local/cluster-password").read_text().strip(),
        options="-cdefault_transaction_read_only=on",
    )


with connect(55432) as original, connect(55433) as restored:
    query = "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename"
    tables = original.execute(query).fetchall()
    if not tables or tables != restored.execute(query).fetchall():
        raise RuntimeError("Schema mismatch")
    rows = 0
    for (table,) in tables:
        stmt = sql.SQL("SELECT row_to_json(r)::text FROM public.{} r").format(
            sql.Identifier(table)
        )
        expected = Counter(original.execute(stmt).fetchall())
        if expected != Counter(restored.execute(stmt).fetchall()):
            raise RuntimeError(f"Different contents in {table}")
        rows += sum(expected.values())
    print(f"Compared {len(tables)} tables and {rows} rows, contents match.")
