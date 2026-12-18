#!/usr/bin/env python3
"""Build public/feed.xml (RSS 2.0) and public/calendar.ics from the checked data. No AI involved.

Usage: python3 scripts/build_feeds.py [--data public/data/tracker.json] [--out public]
       [--site https://example.org/policy/]
"""
import argparse
import json
from datetime import date, datetime, timedelta, timezone
from email.utils import format_datetime
from pathlib import Path
from xml.sax.saxutils import escape

DEFAULT_SITE = "https://aiedpolicies.netlify.app/"
TITLE = "AI Guidance and Policy Tracker"
FEED_LIMIT = 40
KIND = {"bill": "Bill", "guidance": "Guidance", "executive": "Executive action", "rule": "Rule", "event": "Event"}
STATUS = {
    "introduced": "Introduced", "in_committee": "In committee", "passed_one_chamber": "Passed one chamber",
    "passed_both": "Passed both chambers", "signed": "Signed into law", "vetoed": "Vetoed", "died": "Died",
    "proposed": "Proposed", "comment_open": "Open for comment", "final": "Final", "in_effect": "In effect",
    "rescinded": "Rescinded", "scheduled": "Scheduled", "held": "Held", "postponed": "Postponed",
}
WHERE = {"US": "Federal", "NY": "New York"}


def rfc822(iso):
    d = date.fromisoformat(iso)
    return format_datetime(datetime(d.year, d.month, d.day, 12, 0, tzinfo=timezone.utc))


def build_rss(data, site):
    entries = []
    for it in data["items"]:
        status = STATUS.get(it["status"], it["status"])
        verb = "New" if it.get("added") == it.get("updated") else "Updated"
        entries.append((it["updated"], {
            "title": f"{verb}: {it['title']} ({WHERE.get(it['jurisdiction'], it['jurisdiction'])}, {status})",
            "link": f"{site}#/i/{it['id']}",
            "guid": f"{site}#/i/{it['id']}@{it['updated']}",
            "desc": f"{KIND.get(it['kind'], it['kind'])}. {it['status_note']} {it.get('summary', '')}".strip(),
            "date": it["updated"],
        }))
    for g in data.get("grants", []):
        if g.get("status") == "closed" or not g.get("updated"):
            continue
        verb = "New grant" if g.get("added") == g.get("updated") else "Grant updated"
        when = f" Deadline {g['deadline']}." if g.get("deadline") else ""
        entries.append((g["updated"], {
            "title": f"{verb}: {g['title']} ({g['funder']})",
            "link": f"{site}grants.html#g-{g['id']}",
            "guid": f"{site}grants.html#g-{g['id']}@{g['updated']}",
            "desc": f"{g['summary']}{when}",
            "date": g["updated"],
        }))
    for s in data.get("news", []):
        entries.append((s["date"], {
            "title": f"News: {s['headline']} ({s['outlet']})",
            "link": s["url"],
            "guid": s["url"],
            "desc": s["summary"],
            "date": s["date"],
        }))
    entries.sort(key=lambda e: e[0], reverse=True)
    out = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0">',
        "<channel>",
        f"<title>{escape(TITLE)}</title>",
        f"<link>{escape(site)}</link>",
        "<description>New and updated entries on AI and screen-time policy for schools, "
        "New York and federal first, plus top AI in education news.</description>",
        "<language>en-us</language>",
        f"<lastBuildDate>{rfc822(data['generated'])}</lastBuildDate>",
    ]
    for _, e in entries[:FEED_LIMIT]:
        out += [
            "<item>",
            f"<title>{escape(e['title'])}</title>",
            f"<link>{escape(e['link'])}</link>",
            f'<guid isPermaLink="false">{escape(e["guid"])}</guid>',
            f"<pubDate>{rfc822(e['date'])}</pubDate>",
            f"<description>{escape(e['desc'])}</description>",
            "</item>",
        ]
    out += ["</channel>", "</rss>", ""]
    return "\n".join(out)


def ics_text(value):
    value = value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
    return value.replace("\r\n", "\\n").replace("\n", "\\n")


def fold(line):
    """iCalendar lines are at most 75 octets; continue with a leading space."""
    raw = line.encode("utf-8")
    if len(raw) <= 75:
        return line
    parts, current = [], b""
    for ch in line:
        b = ch.encode("utf-8")
        if len(current) + len(b) > (75 if not parts else 74):
            parts.append(current.decode("utf-8"))
            current = b""
        current += b
    parts.append(current.decode("utf-8"))
    return "\r\n ".join(parts)


def dated(it):
    if it["kind"] == "event" and it.get("event") and it["status"] == "scheduled":
        e = it["event"]
        return e["date"], "Event", e.get("time"), e.get("where"), e.get("livestream")
    n = it.get("next")
    if n and n.get("date"):
        return n["date"], n.get("what", "Date"), n.get("time"), n.get("where"), n.get("livestream")
    return None


def build_ics(data, site):
    generated = date.fromisoformat(data["generated"])
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NYSAIC//AI Guidance and Policy Tracker//EN",
        "CALSCALE:GREGORIAN", "METHOD:PUBLISH", f"X-WR-CALNAME:{ics_text(TITLE)}",
        "X-PUBLISHED-TTL:PT12H",
    ]
    for it in data["items"]:
        d = dated(it)
        if not d:
            continue
        day, what, time, where, stream = d
        start = date.fromisoformat(day)
        if start < generated - timedelta(days=7):
            continue
        summary = it["title"] if it["kind"] == "event" else f"{what}: {it['title']}"
        desc = " ".join(x for x in [
            (f"Time: {time}." if time else ""), it["status_note"],
            (f"Livestream: {stream}" if stream else ""), f"Details: {site}#/i/{it['id']}",
        ] if x)
        lines += [
            "BEGIN:VEVENT",
            f"UID:{it['id']}-{day}@ai-policy-tracker",
            f"DTSTAMP:{stamp}",
            f"DTSTART;VALUE=DATE:{start.strftime('%Y%m%d')}",
            f"DTEND;VALUE=DATE:{(start + timedelta(days=1)).strftime('%Y%m%d')}",
            f"SUMMARY:{ics_text(summary)}",
            f"DESCRIPTION:{ics_text(desc)}",
            f"URL:{site}#/i/{it['id']}",
        ]
        if where:
            lines.append(f"LOCATION:{ics_text(where)}")
        lines.append("END:VEVENT")
    for g in data.get("grants", []):
        if g.get("status") != "open" or not g.get("deadline"):
            continue
        start = date.fromisoformat(g["deadline"])
        if start < generated - timedelta(days=7):
            continue
        desc = " ".join(x for x in [g["funder"] + ".", g.get("amount", ""), g["summary"],
                                    f"Details: {site}grants.html#g-{g['id']}"] if x)
        lines += [
            "BEGIN:VEVENT",
            f"UID:grant-{g['id']}-{g['deadline']}@ai-policy-tracker",
            f"DTSTAMP:{stamp}",
            f"DTSTART;VALUE=DATE:{start.strftime('%Y%m%d')}",
            f"DTEND;VALUE=DATE:{(start + timedelta(days=1)).strftime('%Y%m%d')}",
            f"SUMMARY:{ics_text('Grant deadline: ' + g['title'])}",
            f"DESCRIPTION:{ics_text(desc)}",
            f"URL:{site}grants.html#g-{g['id']}",
            "END:VEVENT",
        ]
    lines.append("END:VCALENDAR")
    return "\r\n".join(fold(line) for line in lines) + "\r\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="public/data/tracker.json")
    ap.add_argument("--out", default="public")
    ap.add_argument("--site", default=DEFAULT_SITE)
    args = ap.parse_args()
    site = args.site if args.site.endswith("/") else args.site + "/"
    data = json.loads(Path(args.data).read_text(encoding="utf-8"))
    Path(args.out, "feed.xml").write_text(build_rss(data, site), encoding="utf-8")
    Path(args.out, "calendar.ics").write_text(build_ics(data, site), encoding="utf-8", newline="")
    print(f"Wrote {args.out}/feed.xml and {args.out}/calendar.ics")


if __name__ == "__main__":
    main()
