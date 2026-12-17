#!/usr/bin/env python3
"""Gather official records for the daily update. No AI involved.

Writes work/official.json for the research step to read:
  - New York bills from Open States (needs OPENSTATES_API_KEY)
  - Latest actions on tracked federal bills from Congress.gov (needs CONGRESS_API_KEY)
  - Recent Federal Register documents on AI from the Education Department and the FTC (no key)

A missing key or a failed request skips that source with a warning; the run continues.
Keys are sent in request headers, never in URLs, so they do not appear in logs.
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

DATA = Path("public/data/tracker.json")
OUT = Path("work/official.json")
UA = "ai-policy-tracker/1.0 (+https://github.com/0xtechmike/ai-policies)"
NY_TERMS = [
    "artificial intelligence school", "artificial intelligence education", "chatbot minors",
    "deepfake student", "cell phone school", "internet-enabled device school", "student data privacy",
    "social media minors", "screen time school",
]
FR_DAYS = 45


def warn(msg):
    print(f"::warning::{msg}")


def get_json(url, headers=None, tries=2):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json", **(headers or {})})
    last = None
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001 - any failure skips this request
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(str(last))


def ny_session(today):
    start = today.year if today.year % 2 == 1 else today.year - 1
    return f"{start}-{start + 1}"


def open_states(today):
    key = os.environ.get("OPENSTATES_API_KEY", "").strip()
    if not key:
        warn("OPENSTATES_API_KEY is not set; skipping New York bills from Open States.")
        return {"skipped": "no key"}
    bills = {}
    since = (today - timedelta(days=30)).isoformat()
    for term in NY_TERMS:
        params = [
            ("jurisdiction", "ny"), ("session", ny_session(today)), ("q", term), ("sort", "updated_desc"),
            ("updated_since", since), ("per_page", "20"), ("include", "sponsorships"), ("include", "actions"),
        ]
        url = "https://v3.openstates.org/bills?" + urllib.parse.urlencode(params)
        try:
            data = get_json(url, {"X-API-KEY": key})
        except RuntimeError as e:
            warn(f"Open States search '{term}' failed: {e}")
            continue
        for b in data.get("results", []):
            actions = sorted(b.get("actions") or [], key=lambda a: a.get("date", ""))[-4:]
            bills[b["identifier"]] = {
                "identifier": b.get("identifier"),
                "title": b.get("title"),
                "session": b.get("session"),
                "chamber": (b.get("from_organization") or {}).get("name"),
                "updated_at": b.get("updated_at"),
                "latest_action": b.get("latest_action_description"),
                "latest_action_date": b.get("latest_action_date"),
                "recent_actions": [{"date": a.get("date", "")[:10], "description": a.get("description")} for a in actions],
                "sponsors": [s.get("name") for s in (b.get("sponsorships") or []) if s.get("primary")][:3],
                "url": b.get("openstates_url"),
                "matched": term,
            }
        time.sleep(1)
    return {"bills": list(bills.values())}


BILL_RE = re.compile(r"\b(H\.?\s?R|S|H\.?\s?J\.?\s?Res|S\.?\s?J\.?\s?Res)\.?\s?(\d{1,5})\b", re.IGNORECASE)
TYPE_MAP = {"HR": "hr", "S": "s", "HJRES": "hjres", "SJRES": "sjres"}


def congress_for(session):
    m = re.match(r"(\d{4})", session or "")
    if not m:
        return None
    return (int(m.group(1)) - 1789) // 2 + 1


def congress_gov():
    key = os.environ.get("CONGRESS_API_KEY", "").strip()
    if not key:
        warn("CONGRESS_API_KEY is not set; skipping federal bill actions from Congress.gov.")
        return {"skipped": "no key"}
    try:
        items = json.loads(DATA.read_text(encoding="utf-8"))["items"]
    except (OSError, ValueError, KeyError) as e:
        warn(f"Could not read tracked bills: {e}")
        return {"skipped": "no data"}
    out = []
    for it in items:
        if it.get("jurisdiction") != "US" or it.get("kind") != "bill":
            continue
        congress = congress_for(it.get("session"))
        m = BILL_RE.search(it.get("bill_number") or "")
        if not congress or not m:
            continue
        btype = TYPE_MAP.get(re.sub(r"[\s.]", "", m.group(1)).upper())
        if not btype:
            continue
        url = f"https://api.congress.gov/v3/bill/{congress}/{btype}/{m.group(2)}/actions?format=json&limit=5"
        try:
            data = get_json(url, {"X-Api-Key": key})
        except RuntimeError as e:
            warn(f"Congress.gov lookup for {it['id']} failed: {e}")
            continue
        out.append({
            "tracked_id": it["id"],
            "bill": f"{congress}th Congress {btype.upper()} {m.group(2)}",
            "recent_actions": [{"date": a.get("actionDate"), "text": a.get("text")} for a in data.get("actions", [])[:5]],
        })
        time.sleep(0.5)
    return {"bills": out}


def federal_register(today):
    params = [
        ("conditions[term]", "artificial intelligence"),
        ("conditions[agencies][]", "education-department"),
        ("conditions[agencies][]", "federal-trade-commission"),
        ("conditions[publication_date][gte]", (today - timedelta(days=FR_DAYS)).isoformat()),
        ("order", "newest"), ("per_page", "20"),
    ] + [("fields[]", f) for f in (
        "title", "type", "document_number", "html_url", "publication_date", "comments_close_on",
        "effective_on", "abstract", "agencies")]
    url = "https://www.federalregister.gov/api/v1/documents.json?" + urllib.parse.urlencode(params)
    try:
        data = get_json(url)
    except RuntimeError as e:
        warn(f"Federal Register search failed: {e}")
        return {"skipped": "request failed"}
    docs = []
    for d in data.get("results", []):
        docs.append({
            "title": d.get("title"), "type": d.get("type"), "document_number": d.get("document_number"),
            "url": d.get("html_url"), "published": d.get("publication_date"),
            "comments_close": d.get("comments_close_on"), "effective": d.get("effective_on"),
            "agencies": [a.get("name") for a in d.get("agencies") or []],
            "abstract": (d.get("abstract") or "")[:600],
        })
    return {"documents": docs}


def main():
    today = date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else date.today()
    result = {
        "gathered": today.isoformat(),
        "note": "Official records gathered without AI. Use them to update status, dates and actions; "
                "cite the official page as a source.",
        "open_states_ny": open_states(today),
        "congress_gov": congress_gov(),
        "federal_register": federal_register(today),
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    counts = {
        "ny_bills": len(result["open_states_ny"].get("bills", [])),
        "federal_bills": len(result["congress_gov"].get("bills", [])),
        "federal_register_docs": len(result["federal_register"].get("documents", [])),
    }
    print(f"Wrote {OUT}: {counts}")


if __name__ == "__main__":
    main()
