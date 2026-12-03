#!/usr/bin/python3 -I
"""Forced SSH command for Starward's pinned drone-scp client, installed root-owned."""
import fcntl
import gzip
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shlex
import shutil
import sys
import tarfile
import tempfile
import time
import uuid

SITE = Path("/opt/1panel/apps/openresty/openresty/www/sites/starward.sitkin.top/publish")
TARGET = str(SITE / "current")
INCOMING = SITE / "incoming"
RELEASES = SITE / "releases"
MAX_BYTES = 32 * 1024 * 1024
ARCHIVE = re.compile(r"[A-Za-z0-9]{10}\.tar\.gz")
ASSOCIATION = ".well-known/applinking.json"
REQUIRED = ("index.html", "nfc/invite/index.html", "invite/index.html", ASSOCIATION)


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def receive(name):
    """Receive precisely one regular SCP file. Only its validated remote name is used."""
    now = time.time()
    for path in INCOMING.iterdir():
        if now - path.stat().st_mtime > 3600:
            path.unlink()
    require(len(list(INCOMING.iterdir())) < 5, "upload queue is full")
    source = sys.stdin.buffer
    out = sys.stdout.buffer
    out.write(b"\x00")
    out.flush()
    header = source.readline(128)
    match = re.fullmatch(rb"C[0-7]{4} ([0-9]{1,9}) ([A-Za-z0-9.]+)\n", header)
    require(match and match.group(2).decode("ascii") == name, "invalid upload header")
    size = int(match.group(1))
    require(0 < size <= MAX_BYTES, "archive too large or empty")
    out.write(b"\x00")
    out.flush()
    with tempfile.NamedTemporaryFile(dir=str(INCOMING)) as temp:
        while size:
            chunk = source.read(min(size, 65536))
            require(chunk, "incomplete upload")
            temp.write(chunk)
            size -= len(chunk)
        require(source.read(1) == b"\x00", "incomplete upload")
        temp.flush()
        os.link(temp.name, str(INCOMING / name))
    out.write(b"\x00")
    out.flush()


def extract(archive, stage):
    # Cap the uncompressed tar stream as well as the uploaded file.
    with gzip.open(str(archive), "rb") as compressed:
        data = compressed.read(MAX_BYTES + 1)
    require(len(data) <= MAX_BYTES, "expanded archive too large")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as tar:
        for index, item in enumerate(tar):
            parts = PurePosixPath(item.name).parts
            require(index < 2048 and parts and parts[0] == "dist" and ".." not in parts, "invalid artifact path")
            dest = stage.joinpath(*parts[1:])
            if item.isdir():
                dest.mkdir(parents=True, exist_ok=True)
            else:
                require(item.isreg() and len(parts) > 1, "only regular files can be published")
                dest.parent.mkdir(parents=True, exist_ok=True)
                with tar.extractfile(item) as source, dest.open("xb") as target:
                    shutil.copyfileobj(source, target)
    require(all((stage / entry).is_file() and (stage / entry).stat().st_size for entry in REQUIRED), "missing static entry")
    with (stage / ASSOCIATION).open() as association:
        require(json.load(association)["applinking"]["apps"][0]["appIdentifier"], "invalid domain association")


def set_link(name, value):
    temp = SITE / (".link-" + uuid.uuid4().hex)
    try:
        temp.symlink_to(value)
        os.replace(str(temp), str(SITE / name))
    finally:
        if temp.is_symlink():
            temp.unlink()


def publish(name):
    stage = Path(tempfile.mkdtemp(prefix="release-", dir=str(RELEASES)))
    try:
        extract(INCOMING / name, stage)
        stage.chmod(0o755)
        current = SITE / "current"
        previous = os.readlink(str(current)) if current.is_symlink() else None
        if previous:
            set_link("previous", previous)
        release = str(stage.relative_to(SITE))
        set_link("current", release)
    except Exception:
        shutil.rmtree(str(stage))
        raise
    for path in RELEASES.glob("release-*"):
        if str(path.relative_to(SITE)) not in (release, previous):
            shutil.rmtree(str(path))
    print("Published Starward static release")


def main():
    os.umask(0o022)
    args = shlex.split(os.environ.get("SSH_ORIGINAL_COMMAND", ""))
    if args == ["ver"]:
        return 1  # drone-scp uses this Windows probe before its Unix commands.
    if args == ["mkdir", "-p", TARGET]:
        return 0
    with (SITE / ".publish.lock").open("a") as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        if len(args) >= 3 and ARCHIVE.fullmatch(args[2]):
            name = args[2]
            if args == ["scp", "-tr", name]:
                receive(name)
                return 0
            if args == ["tar", "-zxf", name, "--strip-components", "1", "-C", TARGET]:
                publish(name)
                return 0
            if args == ["rm", "-rf", name]:
                if (INCOMING / name).exists():
                    (INCOMING / name).unlink()
                return 0
    raise ValueError("command outside Starward deployment scope")


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, KeyError, IndexError, TypeError, EOFError, tarfile.TarError) as error:
        print("Starward publish refused:", error, file=sys.stderr)
        sys.exit(1)
