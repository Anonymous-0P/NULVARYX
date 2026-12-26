"""Private, per-run Linux boot media. Only the browser VM executes these files."""

import gzip
import hashlib
import hmac
import stat

from .models import MachineRun

# Keep the init program fixed. The only variable data is generated hex in a
# separate file. The guest makes its own receipts, including plausible distractors.
INIT = r"""#!/bin/sh
set -eu
export PATH=/bin:/sbin:/usr/bin:/usr/sbin TERM=dumb
mount -t devtmpfs devtmpfs /dev
mount -t proc proc /proc
mount -t sysfs sysfs /sys
exec 0<>/dev/ttyS0 1>&0 2>&0
hostname "$(cat /nx-host)"
cd /case
receipt() {
    hash=$(printf %s "$1" | sha256sum | cut -c1-20)
    printf 'NX{%s}' "$hash"
}
read -r a b c d </nx-records
if [ "$(hostname)" = atlas ]; then
    mkdir surveys
    echo 'The night shift left a hidden handoff in this directory.' > README
    echo "Shift receipt  $(receipt "$c")" > .handoff
    echo 'The approved field survey is in the MICA folder. Check its report.' >> .handoff
    for name in MICA OPAL; do mkdir "surveys/$name"; done
    echo "Survey receipt  $(receipt "$a")" > surveys/MICA/report.txt
    echo "Survey receipt  $(receipt "$b")" > surveys/OPAL/report.txt
else
    echo 'Find the completed delivery in dispatch.log. Match its job ID in audit.log.' > README
    cat >dispatch.log <<EOF
09:40 job=84 queued
09:41 job=16 queued
09:43 job=16 failed receipt=$(receipt "$a")
09:44 job=84 delivered receipt=$(receipt "$b")
09:46 job=17 queued
EOF
    cat >audit.log <<EOF
09:43 job=16 closed proof=$(receipt "$c")
09:45 job=84 closed proof=$(receipt "$d")
09:50 job=17 retry
EOF
fi
rm /nx-records /nx-host /nx-init
stty cols 120 rows 30
export PS1='guest$ '
echo "Linux $(uname -r)  /  $(hostname)  /  $(pwd)"
echo 'Read the brief with cat README'
setsid /bin/sh -c 'exec /bin/sh -i </dev/ttyS0 >/dev/ttyS0 2>&1' || true
echo NX_CONSOLE_ENDED
exec sleep 86400
"""


def records(run: MachineRun) -> list[str]:
    return [
        hmac.digest(bytes.fromhex(run.seed), f"{run.machine}/{i}".encode(), "sha256").hex()
        for i in range(4)
    ]


def match_flag(run: MachineRun, submitted: str) -> int | None:
    candidates = records(run)
    slots = (2, 0) if run.machine == "atlas" else (1, 3)
    for objective, index in enumerate(slots, start=1):
        code = hashlib.sha256(candidates[index].encode()).hexdigest()[:20]
        if hmac.compare_digest(submitted.strip().encode(), f"NX{{{code}}}".encode()):
            return objective
    return None


def initrd(run: MachineRun) -> bytes:
    """Linux newc archive, with four-byte aligned filenames and data."""
    archive = bytearray()
    files = [
        ("case", stat.S_IFDIR | 0o755, ""),
        ("nx-init", stat.S_IFREG | 0o700, INIT),
        ("nx-host", stat.S_IFREG | 0o400, run.machine + "\n"),
        ("nx-records", stat.S_IFREG | 0o400, " ".join(records(run)) + "\n"),
        ("TRAILER!!!", 0, ""),
    ]
    for inode, (name, mode, body) in enumerate(files, start=1):
        fields = (inode, mode, 0, 0, 1, 0, len(body), 0, 0, 0, 0, len(name) + 1, 0)
        header = "070701" + "".join(f"{value:08x}" for value in fields)
        for part in (header + name + "\0", body):
            archive.extend(part.encode("ascii"))
            archive.extend(bytes(-len(archive) % 4))
    return gzip.compress(archive, mtime=0)
