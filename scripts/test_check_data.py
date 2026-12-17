"""Tests for the data checks, publish stamping, feeds and official-record helpers.

Run: python3 -m unittest discover -s scripts -p "test_*.py"
"""
import copy
import json
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build_feeds  # noqa: E402
import check_data  # noqa: E402
import fetch_official  # noqa: E402
import prepare_publish  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLISHED = json.loads((ROOT / "public/data/tracker.json").read_text(encoding="utf-8"))


def first(data, kind):
    return next(i for i in data["items"] if i["kind"] == kind)


class PublishedData(unittest.TestCase):
    def test_published_data_passes(self):
        self.assertEqual(check_data.check(PUBLISHED), [])

    def test_new_york_and_federal_present(self):
        places = {i["jurisdiction"] for i in PUBLISHED["items"]}
        self.assertIn("NY", places)
        self.assertIn("US", places)


class BrokenData(unittest.TestCase):
    def broken(self, change):
        data = copy.deepcopy(PUBLISHED)
        change(data)
        return check_data.check(data)

    def assertFails(self, change, words):
        problems = self.broken(change)
        self.assertTrue(any(words in p for p in problems), f"expected '{words}' in {problems}")

    def test_unknown_kind(self):
        self.assertFails(lambda d: d["items"][0].update(kind="opinion"), "unknown kind")

    def test_status_not_allowed_for_kind(self):
        self.assertFails(lambda d: first(d, "bill").update(status="in_effect"), "not allowed for a bill")

    def test_unknown_topic(self):
        self.assertFails(lambda d: d["items"][0].update(topics=["crypto"]), "unknown topic")

    def test_unknown_jurisdiction(self):
        self.assertFails(lambda d: d["items"][0].update(jurisdiction="ZZ"), "unknown jurisdiction")

    def test_bad_date(self):
        self.assertFails(lambda d: d["items"][0].update(added="2026-02-30"), "not a real date")

    def test_duplicate_id(self):
        self.assertFails(lambda d: d["items"].append(copy.deepcopy(d["items"][0])), "duplicate id")

    def test_javascript_link(self):
        self.assertFails(lambda d: d["items"][0]["sources"][0].update(url="javascript:alert(1)"), "http(s) link")

    def test_no_source(self):
        self.assertFails(lambda d: d["items"][0].update(sources=[]), "at least one source")

    def test_email_address(self):
        self.assertFails(lambda d: d["items"][0].update(summary="Write to office@example.org now."), "email address")

    def test_phone_number(self):
        self.assertFails(lambda d: d["items"][0].update(status_note="Call (518) 555-0100 today."), "phone number")

    def test_credential(self):
        self.assertFails(lambda d: d["items"][0].update(summary="key sk-ant-abcdefghijklmnop"), "credential")

    def test_position_field(self):
        self.assertFails(lambda d: d["items"][0].update(position="support"), "positions are set by people")

    def test_unknown_field(self):
        self.assertFails(lambda d: d["items"][0].update(rating=5), "unknown field")

    def test_long_title(self):
        self.assertFails(lambda d: d["items"][0].update(title="x" * 200), "limit is")

    def test_bill_needs_number(self):
        self.assertFails(lambda d: first(d, "bill").pop("bill_number"), "needs a bill_number")

    def test_event_needs_event_block(self):
        self.assertFails(lambda d: first(d, "event").pop("event"), "needs an event block")

    def test_news_summary_too_long(self):
        self.assertFails(lambda d: d["news"][0].update(summary="word " * 120), "limit is 400")

    def test_news_bad_link(self):
        self.assertFails(lambda d: d["news"][0].update(url="ftp://example.org/x"), "http(s) link")

    def test_duplicate_news_link(self):
        self.assertFails(lambda d: d["news"].append(dict(d["news"][0], id="another-id")), "duplicate story link")


class Stamping(unittest.TestCase):
    def test_new_changed_and_unchanged(self):
        prev = copy.deepcopy(PUBLISHED)
        new = copy.deepcopy(PUBLISHED)
        new["items"][0]["status_note"] = "Something changed."
        added = copy.deepcopy(new["items"][1])
        added["id"] = "ny-brand-new-entry"
        new["items"].append(added)
        prepare_publish.stamp(new, prev, "2026-12-20")
        by = {i["id"]: i for i in new["items"]}
        self.assertEqual(by[new["items"][0]["id"]]["updated"], "2026-12-20")
        self.assertEqual(by["ny-brand-new-entry"]["added"], "2026-12-20")
        self.assertEqual(by[new["items"][2]["id"]]["updated"], prev["items"][2]["updated"])

    def test_ai_cannot_fake_dates(self):
        prev = copy.deepcopy(PUBLISHED)
        new = copy.deepcopy(PUBLISHED)
        new["items"][3]["updated"] = "2030-01-01"
        prepare_publish.stamp(new, prev, "2026-12-20")
        self.assertEqual(new["items"][3]["updated"], prev["items"][3]["updated"])


class Feeds(unittest.TestCase):
    def test_rss_is_xml_and_escaped(self):
        import xml.dom.minidom
        data = copy.deepcopy(PUBLISHED)
        data["items"][0]["title"] = "<script>alert(1)</script> & more"
        rss = build_feeds.build_rss(data, "https://example.org/policy/")
        xml.dom.minidom.parseString(rss)
        self.assertNotIn("<script>", rss)

    def test_calendar_lines_folded(self):
        ics = build_feeds.build_ics(PUBLISHED, "https://example.org/policy/")
        self.assertTrue(ics.startswith("BEGIN:VCALENDAR"))
        for line in ics.split("\r\n"):
            self.assertLessEqual(len(line.encode("utf-8")), 75)


class OfficialHelpers(unittest.TestCase):
    def test_congress_number(self):
        self.assertEqual(fetch_official.congress_for("2025-2026"), 119)
        self.assertEqual(fetch_official.congress_for("2027-2028"), 120)

    def test_bill_number_pattern(self):
        m = fetch_official.BILL_RE.search("H.R. 7757")
        self.assertEqual((m.group(1), m.group(2)), ("H.R", "7757"))
        m = fetch_official.BILL_RE.search("S. 3062")
        self.assertEqual((m.group(1), m.group(2)), ("S", "3062"))


if __name__ == "__main__":
    unittest.main()
