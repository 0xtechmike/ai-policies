#!/usr/bin/env python3
"""Publish step for the daily update (no AI involved).

Puts the researched data file in place, sets the update date, stamps which entries are
new or changed, runs every check and builds the RSS and calendar feeds. Exits non-zero,
leaving the site unchanged, if anything fails.

Usage:
  python3 scripts/prepare_publish.py --new PATH --date YYYY-MM-DD [--site URL]
"""
import argparse
import json
import pathlib
import subprocess
import sys
from datetime import date

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build_feeds  # noqa: E402
import check_data  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = "public/data/tracker.json"
MANAGED = ("added", "updated")
ALLOWED_CHANGES = {DATA, "public/feed.xml", "public/calendar.ics"}


def changed_files():
    out = subprocess.run(["git", "status", "--porcelain", "--untracked-files=all"],
                         cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [line[3:] for line in out.splitlines() if line.strip()]


def comparable(entry):
    return {k: v for k, v in entry.items() if k not in MANAGED}


def stamp(new, previous, run_date):
    """Set added/updated by comparing with the last published version, in plain code,
    so the site's New and Updated markers are accurate whatever the AI wrote."""
    old = {i.get("id"): i for i in previous.get("items", []) if isinstance(i, dict)}
    for it in new.get("items", []):
        if not isinstance(it, dict):
            continue
        before = old.get(it.get("id"))
        if before is None:
            it["added"] = it["updated"] = run_date
        elif comparable(before) != comparable(it):
            it["added"] = before.get("added", run_date)
            it["updated"] = run_date
        else:
            it["added"] = before.get("added", run_date)
            it["updated"] = before.get("updated", run_date)


def stamp_grants(new, previous, run_date):
    """Same as stamp(), for grants. Also closes any open grant whose deadline has passed,
    in plain code, so the page never shows an expired deadline as open."""
    old = {g.get("id"): g for g in previous.get("grants", []) if isinstance(g, dict)}
    for g in new.get("grants", []):
        if not isinstance(g, dict):
            continue
        if g.get("status") == "open" and isinstance(g.get("deadline"), str) and g["deadline"] < run_date:
            g["status"] = "closed"
        before = old.get(g.get("id"))
        if before is None:
            g["added"] = g["updated"] = run_date
        elif comparable(before) != comparable(g):
            g["added"] = before.get("added", run_date)
            g["updated"] = run_date
        else:
            g["added"] = before.get("added", run_date)
            g["updated"] = before.get("updated", run_date)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--new", required=True, help="researched tracker.json")
    ap.add_argument("--date", required=True, help="run date, YYYY-MM-DD")
    ap.add_argument("--site", default=build_feeds.DEFAULT_SITE, help="public address of the site, for feed links")
    args = ap.parse_args()
    try:
        date.fromisoformat(args.date)
    except ValueError:
        print(f"FAIL: run date must be YYYY-MM-DD, got {args.date!r}")
        return 1

    target = ROOT / DATA
    previous = json.loads(target.read_text(encoding="utf-8"))
    try:
        new = json.loads(pathlib.Path(args.new).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        print(f"FAIL: cannot read the researched data: {e}")
        return 1

    if not isinstance(new, dict):
        print("FAIL: the researched data must be a JSON object")
        return 1
    new["generated"] = args.date
    stamp(new, previous, args.date)
    stamp_grants(new, previous, args.date)
    # Keep the newest stories only, so the file stays small.
    if isinstance(new.get("news"), list):
        new["news"] = sorted((s for s in new["news"] if isinstance(s, dict)),
                             key=lambda s: str(s.get("date", "")), reverse=True)[:check_data.MAX_NEWS]

    problems = check_data.check(new)
    if problems:
        print(f"FAIL: {len(problems)} problem(s); nothing will be published")
        for p in problems:
            print(" -", p)
        return 1

    target.write_text(json.dumps(new, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    site = args.site if args.site.endswith("/") else args.site + "/"
    (ROOT / "public/feed.xml").write_text(build_feeds.build_rss(new, site), encoding="utf-8")
    (ROOT / "public/calendar.ics").write_text(build_feeds.build_ics(new, site), encoding="utf-8", newline="")

    others = [f for f in changed_files() if f not in ALLOWED_CHANGES]
    if others:
        print("FAIL: only the data file and feeds may change. Also changed:")
        for f in others:
            print(" -", f)
        return 1
    print(f"OK: {len(new['items'])} entries, {len(new.get('news', []))} stories and "
          f"{len(new.get('grants', []))} grants ready to publish for {args.date}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
