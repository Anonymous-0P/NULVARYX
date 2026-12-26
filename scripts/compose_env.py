"""Create local Compose credentials without printing or replacing existing secrets."""

import os
from pathlib import Path
from secrets import token_hex

target = Path(".local/compose.env")
target.parent.mkdir(mode=0o700, exist_ok=True)
if target.exists():
    raise SystemExit("Using existing .local/compose.env")
fd = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
with os.fdopen(fd, "w", encoding="ascii") as handle:
    for name in ["POSTGRES_PASSWORD", "ACADEMY_PASSWORD"]:
        handle.write(f"{name}={token_hex(32)}\n")
print("Created .local/compose.env")
