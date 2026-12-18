#!/usr/bin/env python3
"""Check public/data/tracker.json before it is published. No AI involved.

Usage: python3 scripts/check_data.py [path]
Exits 1 and lists every problem if any check fails.
"""
import json
import re
import sys
from datetime import date
from urllib.parse import urlparse

KINDS = {"bill", "guidance", "executive", "rule", "event"}
STATUSES = {
    "bill": {"introduced", "in_committee", "passed_one_chamber", "passed_both", "signed", "vetoed", "died"},
    "guidance": {"proposed", "comment_open", "final", "in_effect", "rescinded"},
    "executive": {"proposed", "comment_open", "final", "in_effect", "rescinded"},
    "rule": {"proposed", "comment_open", "final", "in_effect", "rescinded"},
    "event": {"scheduled", "held", "postponed"},
}
TOPICS = {
    "ai_guidance", "ai_literacy", "data_privacy", "deepfakes", "chatbots", "integrity",
    "teacher_training", "procurement", "phones_screen_time", "online_safety", "funding", "workforce",
}
JURISDICTIONS = {
    "US", "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA",
    "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY",
    "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI",
    "WY", "PR",
}
ITEM_KEYS = {
    "id", "kind", "jurisdiction", "title", "official_name", "bill_number", "session", "status",
    "status_note", "topics", "summary", "why_it_matters", "what_to_watch", "how_to_engage", "sponsors",
    "committee", "dates", "next", "event", "timeline", "sources", "added", "updated", "last_stage",
}
NEWS_KEYS = {"id", "date", "outlet", "headline", "summary", "url", "jurisdiction", "topics"}
GRANT_KEYS = {
    "id", "title", "funder", "funder_type", "jurisdiction", "status", "deadline", "opens", "amount",
    "eligible", "focus", "summary", "how_to_apply", "url", "sources", "added", "updated",
}
GRANT_STATUSES = {"open", "rolling", "upcoming", "closed"}
FUNDER_TYPES = {"federal", "state", "private"}
ELIGIBLE = {"districts", "schools", "teachers", "nonprofits", "higher_ed", "states", "libraries"}
FOCUS = {"ai", "ai_literacy", "computer_science", "edtech", "digital_equity", "cybersecurity", "teacher_training", "research"}
MAX_GRANTS = 80
# Positions are set by people only, in a separate file; the AI-written data may never carry one.
FORBIDDEN_KEYS = {"position", "positions", "stance", "nysaic_position", "recommendation"}

LIMITS = {
    "title": 110, "official_name": 300, "status_note": 320, "summary": 900, "why_it_matters": 600,
    "what_to_watch": 400, "committee": 160, "headline": 220, "news_summary": 400, "engage_line": 300,
    "timeline_text": 400,
}
MAX_SOURCES = 6
MAX_NEWS = 60

ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\d)")
SECRET_RE = re.compile(
    r"(sk-ant-[A-Za-z0-9_-]{10,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}"
    r"|-----BEGIN [A-Z ]*PRIVATE KEY-----|api[_-]?key\s*[:=]\s*\S{8,}|password\s*[:=]\s*\S+)",
    re.IGNORECASE,
)


class Checker:
    def __init__(self):
        self.errors = []

    def err(self, where, msg):
        self.errors.append(f"{where}: {msg}")

    def text(self, where, value, limit=None, required=False):
        if value is None or value == "":
            if required:
                self.err(where, "is required")
            return
        if not isinstance(value, str):
            self.err(where, "must be text")
            return
        if limit and len(value) > limit:
            self.err(where, f"is {len(value)} characters; the limit is {limit}")
        if EMAIL_RE.search(value):
            self.err(where, "contains an email address")
        if PHONE_RE.search(value):
            self.err(where, "contains a phone number")
        if SECRET_RE.search(value):
            self.err(where, "contains text that looks like a credential")

    def date(self, where, value, required=False):
        if value is None:
            if required:
                self.err(where, "is required")
            return
        if not isinstance(value, str) or not DATE_RE.match(value):
            self.err(where, f"must be a YYYY-MM-DD date, got {value!r}")
            return
        try:
            date.fromisoformat(value)
        except ValueError:
            self.err(where, f"is not a real date: {value}")

    def url(self, where, value, required=False):
        if value is None or value == "":
            if required:
                self.err(where, "is required")
            return
        if not isinstance(value, str):
            self.err(where, "must be text")
            return
        parsed = urlparse(value)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            self.err(where, f"must be an http(s) link, got {value[:80]!r}")
        if SECRET_RE.search(value):
            self.err(where, "contains text that looks like a credential")

    def forbidden(self, where, obj):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in FORBIDDEN_KEYS:
                    self.err(where, f"has a '{k}' field; positions are set by people, not in this file")
                self.forbidden(where, v)
        elif isinstance(obj, list):
            for v in obj:
                self.forbidden(where, v)

    def topics(self, where, value):
        if value is None:
            return
        if not isinstance(value, list) or not all(isinstance(t, str) for t in value):
            self.err(where, "must be a list of topic names")
            return
        for t in value:
            if t not in TOPICS:
                self.err(where, f"unknown topic {t!r}")

    def sources(self, where, value):
        if not isinstance(value, list) or not value:
            self.err(where, "needs at least one source")
            return
        if len(value) > MAX_SOURCES:
            self.err(where, f"has {len(value)} sources; the limit is {MAX_SOURCES}")
        for n, s in enumerate(value):
            w = f"{where}[{n}]"
            if not isinstance(s, dict):
                self.err(w, "must be an object")
                continue
            self.text(w + ".title", s.get("title"), 300, required=True)
            self.text(w + ".publisher", s.get("publisher"), 200)
            self.url(w + ".url", s.get("url"), required=True)
            self.date(w + ".date", s.get("date"))

    def item(self, n, it):
        where = f"items[{n}]"
        if not isinstance(it, dict):
            self.err(where, "must be an object")
            return
        iid = it.get("id")
        if isinstance(iid, str):
            where = f"item {iid}"
        if not isinstance(iid, str) or not ID_RE.match(iid) or len(iid) > 80:
            self.err(where, "id must be lowercase letters, numbers and hyphens (max 80)")
        for k in it:
            if k not in ITEM_KEYS and k not in FORBIDDEN_KEYS:
                self.err(where, f"unknown field {k!r}")
        self.forbidden(where, it)
        kind = it.get("kind")
        if kind not in KINDS:
            self.err(where, f"unknown kind {kind!r}")
        elif it.get("status") not in STATUSES[kind]:
            self.err(where, f"status {it.get('status')!r} is not allowed for a {kind}")
        if it.get("jurisdiction") not in JURISDICTIONS:
            self.err(where, f"unknown jurisdiction {it.get('jurisdiction')!r}")
        self.text(where + ".title", it.get("title"), LIMITS["title"], required=True)
        self.text(where + ".official_name", it.get("official_name"), LIMITS["official_name"])
        self.text(where + ".bill_number", it.get("bill_number"), 120)
        self.text(where + ".session", it.get("session"), 60)
        self.text(where + ".status_note", it.get("status_note"), LIMITS["status_note"], required=True)
        self.text(where + ".summary", it.get("summary"), LIMITS["summary"], required=True)
        self.text(where + ".why_it_matters", it.get("why_it_matters"), LIMITS["why_it_matters"])
        self.text(where + ".what_to_watch", it.get("what_to_watch"), LIMITS["what_to_watch"])
        self.text(where + ".committee", it.get("committee"), LIMITS["committee"])
        self.topics(where + ".topics", it.get("topics"))
        if kind == "bill" and not it.get("bill_number"):
            self.err(where, "a bill needs a bill_number")
        if kind == "bill" and it.get("status") == "died" and it.get("last_stage") not in (
                None, "introduced", "in_committee", "passed_one_chamber", "passed_both"):
            self.err(where, "last_stage must be a bill stage")

        engage = it.get("how_to_engage")
        if engage is not None:
            if not isinstance(engage, list):
                self.err(where + ".how_to_engage", "must be a list")
            else:
                for m, line in enumerate(engage):
                    self.text(f"{where}.how_to_engage[{m}]", line, LIMITS["engage_line"], required=True)
        for m, s in enumerate(it.get("sponsors") or []):
            w = f"{where}.sponsors[{m}]"
            if not isinstance(s, dict):
                self.err(w, "must be an object")
                continue
            self.text(w + ".name", s.get("name"), 160, required=True)
            self.text(w + ".role", s.get("role"), 200)
            self.url(w + ".url", s.get("url"))
        dates = it.get("dates") or {}
        if not isinstance(dates, dict):
            self.err(where + ".dates", "must be an object")
        else:
            for k, v in dates.items():
                if k not in ("introduced", "last_action", "effective"):
                    self.err(where + ".dates", f"unknown date {k!r}")
                self.date(f"{where}.dates.{k}", v)
        for key in ("next", "event"):
            block = it.get(key)
            if block is None:
                continue
            w = f"{where}.{key}"
            if not isinstance(block, dict):
                self.err(w, "must be an object")
                continue
            self.date(w + ".date", block.get("date"), required=True)
            self.text(w + ".time", block.get("time"), 100)
            self.text(w + ".what", block.get("what"), 120, required=(key == "next"))
            self.text(w + ".where", block.get("where"), 300)
            self.text(w + ".host", block.get("host"), 250)
            self.url(w + ".livestream", block.get("livestream"))
        if kind == "event" and not isinstance(it.get("event"), dict):
            self.err(where, "an event needs an event block with its date")
        timeline = it.get("timeline") or []
        if not isinstance(timeline, list):
            self.err(where + ".timeline", "must be a list")
        else:
            for m, t in enumerate(timeline):
                w = f"{where}.timeline[{m}]"
                if not isinstance(t, dict):
                    self.err(w, "must be an object")
                    continue
                self.date(w + ".date", t.get("date"), required=True)
                self.text(w + ".text", t.get("text"), LIMITS["timeline_text"], required=True)
        self.sources(where + ".sources", it.get("sources"))
        self.date(where + ".added", it.get("added"), required=True)
        self.date(where + ".updated", it.get("updated"), required=True)

    def news(self, n, s):
        where = f"news[{n}]"
        if not isinstance(s, dict):
            self.err(where, "must be an object")
            return
        if isinstance(s.get("id"), str):
            where = f"news {s['id']}"
        if not isinstance(s.get("id"), str) or not ID_RE.match(s["id"]) or len(s["id"]) > 100:
            self.err(where, "id must be lowercase letters, numbers and hyphens (max 100)")
        for k in s:
            if k not in NEWS_KEYS and k not in FORBIDDEN_KEYS:
                self.err(where, f"unknown field {k!r}")
        self.forbidden(where, s)
        self.date(where + ".date", s.get("date"), required=True)
        self.text(where + ".outlet", s.get("outlet"), 120, required=True)
        self.text(where + ".headline", s.get("headline"), LIMITS["headline"], required=True)
        self.text(where + ".summary", s.get("summary"), LIMITS["news_summary"], required=True)
        self.url(where + ".url", s.get("url"), required=True)
        if s.get("jurisdiction") not in JURISDICTIONS:
            self.err(where, f"unknown jurisdiction {s.get('jurisdiction')!r}")
        self.topics(where + ".topics", s.get("topics"))

    def choices(self, where, value, allowed, required=False):
        if value is None:
            if required:
                self.err(where, "is required")
            return
        if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
            self.err(where, "must be a list of names")
            return
        if required and not value:
            self.err(where, "needs at least one value")
        for v in value:
            if v not in allowed:
                self.err(where, f"unknown value {v!r}")

    def grant(self, n, g):
        where = f"grants[{n}]"
        if not isinstance(g, dict):
            self.err(where, "must be an object")
            return
        if isinstance(g.get("id"), str):
            where = f"grant {g['id']}"
        if not isinstance(g.get("id"), str) or not ID_RE.match(g["id"]) or len(g["id"]) > 100:
            self.err(where, "id must be lowercase letters, numbers and hyphens (max 100)")
        for k in g:
            if k not in GRANT_KEYS and k not in FORBIDDEN_KEYS:
                self.err(where, f"unknown field {k!r}")
        self.forbidden(where, g)
        self.text(where + ".title", g.get("title"), 140, required=True)
        self.text(where + ".funder", g.get("funder"), 160, required=True)
        if g.get("funder_type") not in FUNDER_TYPES:
            self.err(where, f"unknown funder_type {g.get('funder_type')!r}")
        if g.get("jurisdiction") not in JURISDICTIONS:
            self.err(where, f"unknown jurisdiction {g.get('jurisdiction')!r}")
        status = g.get("status")
        if status not in GRANT_STATUSES:
            self.err(where, f"unknown status {status!r}")
        self.date(where + ".deadline", g.get("deadline"), required=(status == "open"))
        self.date(where + ".opens", g.get("opens"))
        self.text(where + ".amount", g.get("amount"), 160)
        self.choices(where + ".eligible", g.get("eligible"), ELIGIBLE, required=True)
        self.choices(where + ".focus", g.get("focus"), FOCUS, required=True)
        self.text(where + ".summary", g.get("summary"), 600, required=True)
        self.text(where + ".how_to_apply", g.get("how_to_apply"), 300)
        self.url(where + ".url", g.get("url"), required=True)
        self.sources(where + ".sources", g.get("sources"))
        self.date(where + ".added", g.get("added"))
        self.date(where + ".updated", g.get("updated"))

    def run(self, data):
        if not isinstance(data, dict):
            self.err("file", "must be a JSON object")
            return
        for k in data:
            if k not in ("generated", "items", "news", "grants"):
                self.err("file", f"unknown top-level field {k!r}")
        self.date("generated", data.get("generated"), required=True)
        items = data.get("items")
        if not isinstance(items, list) or not items:
            self.err("items", "must be a non-empty list")
            items = []
        news = data.get("news", [])
        if not isinstance(news, list):
            self.err("news", "must be a list")
            news = []
        if len(news) > MAX_NEWS:
            self.err("news", f"has {len(news)} stories; keep the newest {MAX_NEWS}")
        seen = set()
        for n, it in enumerate(items):
            self.item(n, it)
            if isinstance(it, dict):
                if it.get("id") in seen:
                    self.err(f"item {it.get('id')}", "duplicate id")
                seen.add(it.get("id"))
        grants = data.get("grants", [])
        if not isinstance(grants, list):
            self.err("grants", "must be a list")
            grants = []
        if len(grants) > MAX_GRANTS:
            self.err("grants", f"has {len(grants)} grants; the limit is {MAX_GRANTS}")
        seen_grants = set()
        for n, g in enumerate(grants):
            self.grant(n, g)
            if isinstance(g, dict):
                if g.get("id") in seen_grants:
                    self.err(f"grant {g.get('id')}", "duplicate id")
                seen_grants.add(g.get("id"))
        seen_news, seen_urls = set(), set()
        for n, s in enumerate(news):
            self.news(n, s)
            if isinstance(s, dict):
                if s.get("id") in seen_news:
                    self.err(f"news {s.get('id')}", "duplicate id")
                if s.get("url") in seen_urls:
                    self.err(f"news {s.get('id')}", "duplicate story link")
                seen_news.add(s.get("id"))
                seen_urls.add(s.get("url"))


def check(data):
    c = Checker()
    c.run(data)
    return c.errors


def main(argv):
    path = argv[1] if len(argv) > 1 else "public/data/tracker.json"
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError) as e:
        print(f"FAIL: cannot read {path}: {e}")
        return 1
    errors = check(data)
    if errors:
        print(f"FAIL: {len(errors)} problem(s) in {path}")
        for e in errors:
            print("  - " + e)
        return 1
    print(f"OK: {len(data['items'])} entries, {len(data.get('news', []))} news stories and "
          f"{len(data.get('grants', []))} grants passed all checks")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
