"""Create a public Uptime Kuma status page 'homelab' listing every active monitor.

kuma-data is root-owned, so run it in any image with python3 (the HA image is already on the Pi;
the schema comes from the mounted kuma.db, not the image).

1. Read-only check, Kuma keeps running. Exit 0 = page exists, stop here. Exit 1 = go to step 2:
  docker run --rm --entrypoint python3 -v ~/stack/kuma-data:/d:ro -v /tmp/kuma-status-page.py:/s.py:ro \
    ghcr.io/home-assistant/home-assistant:stable /s.py --check /d/kuma.db
2. Only when step 1 says missing: stop Kuma (it holds the database open), back up, write, and
   start Kuma again whatever the write did (the || true keeps the start from being skipped):
  docker stop uptime-kuma
  docker run --rm --entrypoint sh -v ~/stack/kuma-data:/d -v /tmp/kuma-status-page.py:/s.py:ro \
    ghcr.io/home-assistant/home-assistant:stable \
    -c "cp -p /d/kuma.db /d/kuma.db.bak-$(date +%F)-statuspage && python3 /s.py /d/kuma.db" || true
  docker start uptime-kuma
Idempotent: does nothing if the slug already exists. Self-check: python3 kuma-status-page.py --self-test
"""
import sqlite3
import sys

SLUG = "homelab"


def exists(db):
    return db.execute("SELECT 1 FROM status_page WHERE slug = ?", (SLUG,)).fetchone() is not None


def create(db):
    if exists(db):
        return "exists"
    cur = db.execute(
        "INSERT INTO status_page (slug, title, description, icon, theme, published, search_engine_index,"
        " show_powered_by, auto_refresh_interval) VALUES (?, 'Homelab', 'Ramos Pi', '/icon.svg', 'dark', 1, 0, 0, 60)",
        (SLUG,),
    )
    page_id = cur.lastrowid
    cur = db.execute(
        'INSERT INTO "group" (name, public, active, weight, status_page_id) VALUES (\'Services\', 1, 1, 1, ?)',
        (page_id,),
    )
    group_id = cur.lastrowid
    monitors = db.execute("SELECT id FROM monitor WHERE active = 1 ORDER BY name").fetchall()
    db.executemany(
        "INSERT INTO monitor_group (monitor_id, group_id, weight) VALUES (?, ?, ?)",
        [(m, group_id, i + 1) for i, (m,) in enumerate(monitors)],
    )
    db.commit()
    return f"created with {len(monitors)} monitors"


def self_test():
    db = sqlite3.connect(":memory:")
    db.executescript(
        "CREATE TABLE status_page (id INTEGER PRIMARY KEY, slug TEXT, title TEXT, description TEXT, icon TEXT,"
        " theme TEXT, published BOOLEAN, search_engine_index BOOLEAN, show_powered_by BOOLEAN,"
        " auto_refresh_interval INTEGER);"
        'CREATE TABLE "group" (id INTEGER PRIMARY KEY, name TEXT, public BOOLEAN, active BOOLEAN, weight INTEGER,'
        " status_page_id INTEGER);"
        "CREATE TABLE monitor_group (id INTEGER PRIMARY KEY, monitor_id INTEGER, group_id INTEGER, weight INTEGER);"
        "CREATE TABLE monitor (id INTEGER PRIMARY KEY, name TEXT, active BOOLEAN);"
        "INSERT INTO monitor (name, active) VALUES ('B', 1), ('A', 1), ('Off', 0);"
    )
    assert not exists(db)
    assert create(db) == "created with 2 monitors"
    assert exists(db)
    assert create(db) == "exists"
    assert db.execute("SELECT count(*) FROM monitor_group").fetchone() == (2,)
    print("self-test ok")


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
    elif sys.argv[1:2] == ["--check"]:
        found = exists(sqlite3.connect(f"file:{sys.argv[2]}?mode=ro", uri=True))
        print("exists" if found else "missing")
        sys.exit(0 if found else 1)
    else:
        print(create(sqlite3.connect(sys.argv[1])))
