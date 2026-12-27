"""Private, per-run Linux boot media. Only the browser VM executes these files."""

import gzip
import hashlib
import hmac
import re
import stat
from string import ascii_lowercase

from .lab_catalog import CASES
from .models import MachineRun

# The catalog supplies plain files, never shell source. This fixed init runs
# only inside the VM and builds the same receipts as the private grader.
INIT = r"""#!/bin/sh
set -eu
export PATH=/bin:/sbin:/usr/bin:/usr/sbin TERM=dumb
mount -t devtmpfs devtmpfs /dev
mount -t proc proc /proc
mount -t sysfs sysfs /sys
exec 0<>/dev/ttyS0 1>&0 2>&0
hostname "$(cat /nx-host)"
cd /case
while read -r slot value; do
    hash=$(printf %s "$value" | sha256sum | cut -c1-20)
    printf 's/@%s@/NX{%s}/g\n' "$slot" "$hash"
done </nx-records >/nx-map
find . -type f -exec sed -i -f /nx-map {} \;
rm /nx-records /nx-map /nx-host /nx-init
case "$(hostname)" in
    beacon)
        ln -s releases/r5 current
        ln -s releases/r4 previous
        ;;
    ember)
        chmod 640 cabinet/ash
        chmod 660 cabinet/pine
        chmod 400 cabinet/birch
        chmod 444 cabinet/cedar
        chmod 644 cabinet/elm
        ;;
    quarry)
        tar -cf samples.tar samples
        gzip samples.tar
        rm samples/manifest samples/labels/* samples/specimens/*
        rmdir samples/labels samples/specimens samples
        ;;
    frost)
        gzip stream.log.1 stream.log.2
        ;;
    harbor)
        sha256sum delivery/* >manifest
        echo 'updated roster' >delivery/green
        mv delivery/blue delivery/yellow
        ;;
    summit)
        ln -s primary peak/live
        tar -cf snapshots/peak.tar peak
        gzip snapshots/peak.tar
        tar -cf snapshots/ridge.tar ridge
        gzip snapshots/ridge.tar
        rm peak/* ridge/notes
        rmdir peak ridge
        ;;
esac
stty cols 120 rows 30
export PS1='guest$ '
echo "Linux $(uname -r)  /  $(hostname)  /  $(pwd)"
echo 'Read the brief with cat README'
setsid /bin/sh -c 'exec /bin/sh -i </dev/ttyS0 >/dev/ttyS0 2>&1' || true
echo NX_CONSOLE_ENDED
exec sleep 86400
"""


def records(run: MachineRun) -> list[str]:
    markers = re.findall(r"@([a-z])@", "\n".join(CASES[run.machine].files.values()))
    count = max(4, ascii_lowercase.index(max(markers)) + 1)
    return [
        hmac.digest(bytes.fromhex(run.seed), f"{run.machine}/{i}".encode(), "sha256").hex()
        for i in range(count)
    ]


def match_flag(run: MachineRun, submitted: str) -> int | None:
    candidates = records(run)
    for objective, (slot, _, _) in enumerate(CASES[run.machine].objectives, start=1):
        index = ascii_lowercase.index(slot)
        code = hashlib.sha256(candidates[index].encode()).hexdigest()[:20]
        if hmac.compare_digest(submitted.strip().encode(), f"NX{{{code}}}".encode()):
            return objective
    return None


def initrd(run: MachineRun) -> bytes:
    """Linux newc archive, with four-byte aligned filenames and data."""
    archive = bytearray()
    case = CASES[run.machine]
    record_file = "".join(
        f"{slot} {value}\n" for slot, value in zip(ascii_lowercase, records(run))
    )
    brief = (
        case.brief
        + "\n\n"
        + "".join(f"{i}. {title}\n" for i, (_, title, _) in enumerate(case.objectives, 1))
    )
    files = [
        ("case", stat.S_IFDIR | 0o755, ""),
        ("nx-init", stat.S_IFREG | 0o700, INIT),
        ("nx-host", stat.S_IFREG | 0o400, run.machine + "\n"),
        ("nx-records", stat.S_IFREG | 0o400, record_file),
        ("case/README", stat.S_IFREG | 0o644, brief),
    ]
    directories = set()
    for path, text in case.files.items():
        parent = "case"
        for part in path.split("/")[:-1]:
            parent += "/" + part
            if parent not in directories:
                files.append((parent, stat.S_IFDIR | 0o755, ""))
                directories.add(parent)
        files.append(("case/" + path, stat.S_IFREG | 0o644, text + "\n"))
    files.append(("TRAILER!!!", 0, ""))
    for inode, (name, mode, body) in enumerate(files, start=1):
        fields = (inode, mode, 0, 0, 1, 0, len(body), 0, 0, 0, 0, len(name) + 1, 0)
        header = "070701" + "".join(f"{value:08x}" for value in fields)
        for part in (header + name + "\0", body):
            archive.extend(part.encode("ascii"))
            archive.extend(bytes(-len(archive) % 4))
    return gzip.compress(archive, mtime=0)
