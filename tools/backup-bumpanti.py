"""Consistent SQLite backup of the BumpAnti VM, including committed WAL pages."""
import argparse
import os
import sqlite3
from contextlib import closing
from pathlib import Path


def backup(source, dest):
    if not source.is_file():
        raise FileNotFoundError(source)
    # Never follow an existing output symlink or replace an older backup.
    os.close(os.open(dest, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600))
    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as live:
        with closing(sqlite3.connect(dest)) as copy:
            live.backup(copy, pages=128)
            if copy.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("SQLite integrity check failed")
            if copy.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("Invalid grant reference")
            # Produce a standalone snapshot for restores with the service stopped.
            copy.execute("PRAGMA journal_mode=DELETE")
            count = copy.execute("SELECT count(*) FROM phone_data WHERE id LIKE 'garage:%'").fetchone()[0]
            print("Verified", dest, "garage rows", count)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--source", type=Path, default=Path("/var/lib/bumpanti/game.sqlite"))
    args = parser.parse_args()
    backup(args.source.absolute(), args.destination)
