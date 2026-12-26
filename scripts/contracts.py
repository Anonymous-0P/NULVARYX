"""Refresh the reference artifacts after a schema or route change."""

import json

from nx.db import ROOT, Base
from nx.main import app

api_doc = ROOT / "docs/api/openapi.json"
api_doc.write_text(
    json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n", encoding="utf8"
)
diagram = [
    "# Physical schema",
    "",
    "Generated with `python scripts/contracts.py` from the SQLAlchemy models. The Alembic version table is managed separately.",
    "",
    "```mermaid",
    "erDiagram",
]
links = []
for table in Base.metadata.sorted_tables:
    diagram.append("  " + table.name + " {")
    for col in table.columns:
        kind = str(col.type).split("(")[0].replace(" ", "_")
        flags = []
        if col.primary_key:
            flags.append("PK")
        if col.unique:
            flags.append("UK")
        if col.foreign_keys:
            flags.append("FK")
        diagram.append(f"    {kind} {col.name} " + ", ".join(flags))
        for fk in col.foreign_keys:
            relation = "|o" if col.nullable else "||"
            target = (
                "o|" if col.unique or (col.primary_key and len(table.primary_key) == 1) else "o{"
            )
            links.append(
                f"  {fk.column.table.name} {relation}--{target} {table.name} : {col.name}"
            )
    diagram.append("  }")
diagram.extend(links)
diagram.append("```")
(ROOT / "docs/architecture/erd.md").write_text(
    "\n".join(line.rstrip() for line in diagram) + "\n", encoding="utf8"
)
print(f"Exported {len(app.openapi()['paths'])} paths and {len(Base.metadata.tables)} tables")
