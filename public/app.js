/* AI Guidance and Policy Tracker
   Reads data/tracker.json and draws the tracker, detail pages and news.
   All data text is AI-written, so it is inserted with textContent only, and only
   http(s) links become links. */
"use strict";

var SITE_TITLE = "AI Guidance and Policy Tracker";
var UPCOMING_DAYS = 30;
var DATA = null;

var KIND_LABEL = { bill: "Bill", guidance: "Guidance", executive: "Executive action", rule: "Rule", event: "Event" };
var STATUS_LABEL = {
  introduced: "Introduced", in_committee: "In committee", passed_one_chamber: "Passed one chamber",
  passed_both: "Passed both chambers", signed: "Signed into law", vetoed: "Vetoed", died: "Died",
  proposed: "Proposed", comment_open: "Open for comment", final: "Final", in_effect: "In effect",
  rescinded: "Rescinded", scheduled: "Scheduled", held: "Held", postponed: "Postponed"
};
var STATUS_GROUP = {
  introduced: "moving", in_committee: "moving", passed_one_chamber: "moving", passed_both: "moving",
  proposed: "moving", comment_open: "moving", scheduled: "moving",
  signed: "effect", final: "effect", in_effect: "effect",
  vetoed: "closed", died: "closed", rescinded: "closed", held: "closed", postponed: "closed"
};
var BILL_STAGES = ["introduced", "in_committee", "passed_one_chamber", "passed_both", "signed"];
var STAGE_SHORT = ["Introduced", "Committee", "One chamber", "Both chambers", "Law"];
var TOPIC_LABEL = {
  ai_guidance: "AI guidance and policy", ai_literacy: "AI literacy and curriculum",
  data_privacy: "Student data privacy", deepfakes: "Deepfakes", chatbots: "AI chatbots and minors",
  integrity: "Academic integrity", teacher_training: "Teacher training", procurement: "Procurement",
  phones_screen_time: "Phones and screen time", online_safety: "Kids' online safety",
  funding: "Funding", workforce: "Workforce"
};
var STATE_NAMES = {
  US: "Federal", AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii",
  ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
  MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
  OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington",
  WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico"
};
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/* ---------- helpers ---------- */

function el(tag, attrs, children) {
  var node = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "text") node.textContent = v;
      else if (k === "class") node.className = v;
      else node.setAttribute(k, v === true ? "" : String(v));
    });
  }
  (children || []).forEach(function (c) {
    if (c === null || c === undefined || c === false) return;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

function safeHref(url) {
  if (typeof url !== "string") return null;
  try {
    var u = new URL(url, "https://example.invalid/");
    if ((u.protocol === "https:" || u.protocol === "http:") && /^https?:\/\//i.test(url.trim())) return u.href;
  } catch (e) { /* not a URL */ }
  return null;
}

/* A link if the URL is http(s); plain text otherwise. */
function linkOrText(text, url) {
  var href = safeHref(url);
  return href ? el("a", { href: href, rel: "noopener noreferrer", text: text }) : el("span", { text: text });
}

function str(v) { return typeof v === "string" ? v : ""; }
function list(v) { return Array.isArray(v) ? v : []; }

function parseDate(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(iso));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
function isoToday() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function daysBetween(a, b) {
  var da = parseDate(a), db = parseDate(b);
  if (!da || !db) return null;
  return Math.round((db - da) / 86400000);
}
function longDate(iso) {
  var d = parseDate(iso);
  return d ? MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear() : str(iso);
}
function jurisName(code) { return STATE_NAMES[code] || str(code); }
function statusLabel(s) { return STATUS_LABEL[s] || str(s); }
function statusClass(s) {
  if (s === "comment_open") return "status is-open";
  var g = STATUS_GROUP[s];
  return g === "effect" ? "status is-done" : g === "closed" ? "status is-closed" : "status";
}

/* The next dated thing for an entry: its event date or its "next" date. */
function nextDate(item) {
  if (item.kind === "event" && item.event && item.event.date && item.status === "scheduled") {
    return { date: item.event.date, time: item.event.time, what: KIND_LABEL.event, where: item.event.where, livestream: item.event.livestream };
  }
  if (item.next && item.next.date) return item.next;
  return null;
}

/* Markers help only when they single out some entries; on a day when every entry
   is new (such as launch day) they are left off. */
var MARK_NEW = true, MARK_CHANGED = true;
function setMarkers() {
  var n = DATA.items.length;
  MARK_NEW = DATA.items.filter(function (i) { return i.added === DATA.generated; }).length < n;
  MARK_CHANGED = DATA.items.filter(function (i) { return i.updated === DATA.generated; }).length < n;
}
function isNew(item) { return MARK_NEW && DATA && item.added === DATA.generated; }
function isChanged(item) { return MARK_CHANGED && DATA && item.updated === DATA.generated && item.added !== DATA.generated; }

/* ---------- loading ---------- */

function loadData() {
  return fetch("data/tracker.json", { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }).then(function (data) {
    DATA = data;
    DATA.items = list(data.items);
    DATA.news = list(data.news);
    DATA.grants = list(data.grants);
    setMarkers();
    return data;
  });
}

function showLoadError(root) {
  root.querySelectorAll('[role="status"]').forEach(function (n) { n.remove(); });
  root.appendChild(el("div", { class: "empty-state load-error", role: "alert" }, [
    el("p", { text: "The tracker data could not be loaded. Check your connection and reload the page." }),
    el("p", {}, [el("a", { href: "feed.xml", text: "Read the RSS feed instead" })])
  ]));
}

/* ---------- tracker page ---------- */

var FILTERS = { q: "", j: "NY+US", kind: "", topic: "", status: "" };

function readFilters() {
  var p = new URLSearchParams(location.search);
  FILTERS.q = p.get("q") || "";
  FILTERS.j = p.get("j") || "NY+US";
  FILTERS.kind = p.get("kind") || "";
  FILTERS.topic = p.get("topic") || "";
  FILTERS.status = p.get("status") || "";
}

function writeFilters() {
  var p = new URLSearchParams();
  if (FILTERS.q) p.set("q", FILTERS.q);
  if (FILTERS.j !== "NY+US") p.set("j", FILTERS.j);
  if (FILTERS.kind) p.set("kind", FILTERS.kind);
  if (FILTERS.topic) p.set("topic", FILTERS.topic);
  if (FILTERS.status) p.set("status", FILTERS.status);
  var qs = p.toString();
  history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
}

function matchesJuris(item) {
  var j = FILTERS.j;
  if (j === "all") return true;
  if (j === "NY+US") return item.jurisdiction === "NY" || item.jurisdiction === "US";
  if (j === "other") return item.jurisdiction !== "NY" && item.jurisdiction !== "US";
  return item.jurisdiction === j;
}

function matches(item) {
  if (!matchesJuris(item)) return false;
  if (FILTERS.kind && item.kind !== FILTERS.kind) return false;
  if (FILTERS.topic && list(item.topics).indexOf(FILTERS.topic) === -1) return false;
  if (FILTERS.status && STATUS_GROUP[item.status] !== FILTERS.status) return false;
  if (FILTERS.q) {
    var hay = [item.title, item.official_name, item.bill_number, item.summary, item.status_note]
      .map(str).join(" ").toLowerCase();
    var terms = FILTERS.q.toLowerCase().split(/\s+/).filter(Boolean);
    for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false;
  }
  return true;
}

function sortKey(item) {
  var n = nextDate(item);
  return n ? n.date : "9999-12-31";
}
function byRecent(a, b) {
  var ua = str(a.updated) || str((a.dates || {}).last_action), ub = str(b.updated) || str((b.dates || {}).last_action);
  return ub < ua ? -1 : ub > ua ? 1 : str(a.title).localeCompare(str(b.title));
}

function upcoming() {
  var today = isoToday();
  var rows = [];
  DATA.items.forEach(function (item) {
    if (!matchesJuris(item)) return;
    var n = nextDate(item);
    if (!n) return;
    var d = daysBetween(today, n.date);
    if (d !== null && d >= 0 && d <= UPCOMING_DAYS) rows.push({ item: item, next: n });
  });
  // Grant deadlines appear here too, linked to the grants page.
  DATA.grants.forEach(function (g) {
    if (!matchesJuris(g) || g.status !== "open" || !g.deadline) return;
    var d = daysBetween(today, g.deadline);
    if (d === null || d < 0 || d > UPCOMING_DAYS) return;
    rows.push({
      item: { id: g.id, title: g.title, jurisdiction: g.jurisdiction, status_note: [str(g.funder), str(g.amount)].filter(Boolean).join(". ") + "." },
      next: { date: g.deadline, what: "Grant deadline" },
      href: "grants.html#g-" + encodeURIComponent(g.id)
    });
  });
  rows.sort(function (a, b) { return a.next.date < b.next.date ? -1 : a.next.date > b.next.date ? 1 : 0; });
  return rows;
}

function dateBlock(iso) {
  var d = parseDate(iso);
  if (!d) return el("div", { class: "date-block" }, [el("strong", { text: "?" })]);
  return el("div", { class: "date-block", "aria-hidden": "true" }, [
    el("span", { text: MONTHS[d.getMonth()] }),
    el("strong", { text: String(d.getDate()) }),
    el("small", { text: WEEKDAYS[d.getDay()].slice(0, 3) })
  ]);
}

function paintUpcoming(container) {
  var rows = upcoming();
  var section = el("section", { class: "section", "aria-labelledby": "upcoming-heading" }, [
    el("div", { class: "section-heading" }, [
      el("div", {}, [
        el("h2", { id: "upcoming-heading", text: "Coming up" }),
        el("p", { text: "Hearings, meetings, comment and grant deadlines, and start dates in the next " + UPCOMING_DAYS + " days, soonest first." })
      ]),
      el("a", { class: "button secondary small", href: "calendar.ics", text: "Add all to your calendar" })
    ])
  ]);
  if (!rows.length) {
    section.appendChild(el("div", { class: "empty-state" }, [
      el("p", { text: "Nothing is scheduled in the next " + UPCOMING_DAYS + " days for this selection." }),
      el("p", {}, [el("a", { href: "#entries", text: "See all entries" })])
    ]));
  } else {
    var ul = el("ul", { class: "meeting-list" });
    rows.forEach(function (row) {
      var item = row.item, n = row.next;
      var meta = el("div", { class: "meeting-meta" }, [
        el("span", { text: longDate(n.date) + (n.time ? ", " + n.time : "") }),
        n.where ? el("span", { text: n.where }) : null,
        safeHref(n.livestream) ? el("a", { href: safeHref(n.livestream), rel: "noopener noreferrer", text: "Livestream" }) : null
      ]);
      ul.appendChild(el("li", { class: "meeting-card" }, [
        dateBlock(n.date),
        el("div", {}, [
          el("div", { class: "resource-top" }, [
            el("span", { class: "type-tag", text: str(n.what) || KIND_LABEL[item.kind] || "Date" }),
            el("span", { class: "juris", text: jurisName(item.jurisdiction) })
          ]),
          el("h3", {}, [el("a", { href: row.href || "#/i/" + encodeURIComponent(item.id), text: str(item.title) })]),
          item.status_note ? el("p", { text: str(item.status_note) }) : null,
          meta
        ])
      ]));
    });
    section.appendChild(ul);
  }
  container.appendChild(section);
}

function option(value, label, selected) {
  return el("option", { value: value, selected: selected ? "selected" : null, text: label });
}

function paintFilters(container, onChange) {
  var others = {};
  DATA.items.forEach(function (i) { if (i.jurisdiction !== "NY" && i.jurisdiction !== "US") others[i.jurisdiction] = true; });
  var jSel = el("select", { id: "f-j" }, [
    option("NY+US", "New York and federal", FILTERS.j === "NY+US"),
    option("NY", "New York", FILTERS.j === "NY"),
    option("US", "Federal", FILTERS.j === "US"),
    option("other", "Other states", FILTERS.j === "other")
  ].concat(Object.keys(others).sort().map(function (c) { return option(c, jurisName(c), FILTERS.j === c); }))
    .concat([option("all", "All", FILTERS.j === "all")]));
  var kSel = el("select", { id: "f-kind" }, [option("", "All kinds", !FILTERS.kind)].concat(
    Object.keys(KIND_LABEL).map(function (k) { return option(k, KIND_LABEL[k] + (k === "event" ? "s" : k === "guidance" ? "" : "s"), FILTERS.kind === k); })));
  var tSel = el("select", { id: "f-topic" }, [option("", "All topics", !FILTERS.topic)].concat(
    Object.keys(TOPIC_LABEL).map(function (t) { return option(t, TOPIC_LABEL[t], FILTERS.topic === t); })));
  var sSel = el("select", { id: "f-status" }, [
    option("", "Any status", !FILTERS.status),
    option("moving", "Moving now", FILTERS.status === "moving"),
    option("effect", "In effect", FILTERS.status === "effect"),
    option("closed", "Closed", FILTERS.status === "closed")
  ]);
  var q = el("input", { id: "f-q", type: "search", value: FILTERS.q, placeholder: "Bill number, keyword or agency", autocomplete: "off" });

  var form = el("form", { class: "library-bar", role: "search", "aria-label": "Filter entries" }, [
    el("div", { class: "field search-field" }, [el("label", { for: "f-q", text: "Search" }), q]),
    el("div", { class: "field" }, [el("label", { for: "f-j", text: "Where" }), jSel]),
    el("div", { class: "field" }, [el("label", { for: "f-kind", text: "Kind" }), kSel]),
    el("div", { class: "field" }, [el("label", { for: "f-topic", text: "Topic" }), tSel]),
    el("div", { class: "field" }, [el("label", { for: "f-status", text: "Status" }), sSel])
  ]);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  function update() {
    FILTERS.q = q.value.trim(); FILTERS.j = jSel.value; FILTERS.kind = kSel.value;
    FILTERS.topic = tSel.value; FILTERS.status = sSel.value;
    writeFilters();
    onChange();
  }
  [jSel, kSel, tSel, sSel].forEach(function (s) { s.addEventListener("change", update); });
  var timer = null;
  q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(update, 200); });
  container.appendChild(form);
}

function stagesBar(item, labelled) {
  var idx = BILL_STAGES.indexOf(item.status);
  var lastReached = idx;
  if (item.status === "vetoed") lastReached = 3;
  if (item.status === "died") lastReached = Math.max(0, BILL_STAGES.indexOf(str(item.last_stage)));
  var cls = "stages" + (item.status === "signed" ? " is-done" : (item.status === "vetoed" || item.status === "died") ? " is-closed" : "");
  var ul = el("ol", { class: cls, "aria-hidden": labelled ? null : "true", "aria-label": labelled ? "Bill progress" : null });
  BILL_STAGES.forEach(function (s, i) {
    ul.appendChild(el("li", { class: i <= lastReached ? "reached" : null }, labelled ? [el("span", { class: "visually-hidden", text: STAGE_SHORT[i] + (i <= lastReached ? ": reached" : ": not yet") })] : []));
  });
  return ul;
}

function card(item) {
  var n = nextDate(item);
  var marker = isNew(item) ? "New today" : isChanged(item) ? "Updated today" : null;
  return el("li", { class: "resource-card" }, [
    el("div", { class: "resource-top" }, [
      el("span", { class: "type-tag", text: KIND_LABEL[item.kind] || "Entry" }),
      el("span", { class: "juris", text: jurisName(item.jurisdiction) }),
      marker ? el("span", { class: "marker", text: marker }) : null
    ]),
    el("h3", {}, [el("a", { href: "#/i/" + encodeURIComponent(item.id), text: str(item.title) })]),
    item.bill_number || item.official_name ? el("p", { class: "official-name", text: str(item.bill_number) || str(item.official_name) }) : null,
    el("div", { class: "status-row" }, [
      el("span", { class: statusClass(item.status), text: statusLabel(item.status) }),
      item.kind === "bill" ? stagesBar(item, false) : null
    ]),
    item.status_note ? el("p", { class: "description", text: str(item.status_note) }) : null,
    n ? el("p", { class: "next-line" }, [el("strong", { text: (str(n.what) || "Next") + ": " }), longDate(n.date)]) : null,
    list(item.topics).length ? el("ul", { class: "tags", "aria-label": "Topics" },
      list(item.topics).map(function (t) { return el("li", { text: TOPIC_LABEL[t] || t }); })) : null,
    el("a", { class: "resource-link", href: "#/i/" + encodeURIComponent(item.id), "aria-label": "Details: " + str(item.title) }, [
      el("span", { text: "Details" }), el("span", { "aria-hidden": "true", text: "↗" })
    ])
  ]);
}

function paintGroups(container) {
  container.textContent = "";
  var shown = DATA.items.filter(matches);
  var groups = { moving: [], effect: [], closed: [] };
  shown.forEach(function (i) { (groups[STATUS_GROUP[i.status]] || groups.moving).push(i); });
  groups.moving.sort(function (a, b) {
    var ka = sortKey(a), kb = sortKey(b);
    if (ka !== kb) return ka < kb ? -1 : 1;
    return byRecent(a, b);
  });
  groups.effect.sort(byRecent);
  groups.closed.sort(byRecent);

  var meta = el("div", { class: "results-meta" }, [
    el("p", { role: "status", text: shown.length === 1 ? "Showing 1 entry" : "Showing " + shown.length + " entries" })
  ]);
  var isDefault = !FILTERS.q && FILTERS.j === "NY+US" && !FILTERS.kind && !FILTERS.topic && !FILTERS.status;
  if (!isDefault) {
    var clear = el("button", { type: "button", class: "text-button", text: "Clear filters" });
    clear.addEventListener("click", function () {
      FILTERS = { q: "", j: "NY+US", kind: "", topic: "", status: "" };
      writeFilters();
      renderRoute();
    });
    meta.appendChild(clear);
  }
  container.appendChild(meta);

  if (!shown.length) {
    container.appendChild(el("div", { class: "empty-state" }, [
      el("p", { text: "No entries match these filters. Try another topic or choose All under Where." })
    ]));
    return;
  }

  function group(key, title, blurb) {
    if (!groups[key].length) return null;
    return el("section", { class: "group", "aria-labelledby": "g-" + key }, [
      el("h2", { id: "g-" + key, text: title + " (" + groups[key].length + ")" }),
      el("p", { text: blurb }),
      el("ul", { class: "resource-grid" }, groups[key].map(card))
    ]);
  }
  [group("moving", "Moving now", "Bills still in play, policies open or in draft, and scheduled events. Soonest date first."),
   group("effect", "In effect", "Signed laws and adopted policies.")].forEach(function (g) { if (g) container.appendChild(g); });

  if (groups.closed.length) {
    var details = el("details", { class: "closed-group" });
    var summary = el("summary", { class: "button secondary" }, ["Show closed entries (" + groups.closed.length + ")"]);
    details.appendChild(summary);
    details.appendChild(el("p", { class: "fine-print", text: "Vetoed or expired bills, rescinded policies, and past or postponed events." }));
    details.appendChild(el("ul", { class: "resource-grid" }, groups.closed.map(card)));
    details.addEventListener("toggle", function () {
      summary.textContent = details.open ? "Hide closed entries" : "Show closed entries (" + groups.closed.length + ")";
    });
    container.appendChild(details);
  }
}

var TITLE_BLOCK = null;

function renderBoard(root) {
  root.textContent = "";
  root.appendChild(TITLE_BLOCK);
  paintUpcoming(root);
  var entries = el("section", { class: "section", id: "entries", "aria-labelledby": "entries-heading" }, [
    el("div", { class: "section-heading" }, [el("div", {}, [
      el("h2", { id: "entries-heading", text: "All entries" }),
      el("p", { text: "Filter by place, kind, topic or status. Your filters are saved in the address, so you can share the view." })
    ])])
  ]);
  var results = el("div", { id: "results" });
  paintFilters(entries, function () {
    var up = root.querySelector('[aria-labelledby="upcoming-heading"]');
    var fresh = document.createElement("div");
    paintUpcoming(fresh);
    if (up) up.replaceWith(fresh.firstChild);
    paintGroups(results);
  });
  entries.appendChild(results);
  root.appendChild(entries);
  paintGroups(results);
  document.title = "AI Guidance and Policy Tracker | NYSAIC";
}

/* ---------- detail page ---------- */

function section(title, children) {
  return el("section", { "aria-labelledby": "h-" + title.replace(/\W+/g, "-").toLowerCase() }, [
    el("h2", { id: "h-" + title.replace(/\W+/g, "-").toLowerCase(), text: title })
  ].concat(children));
}

function renderDetail(root, id) {
  root.textContent = "";
  var item = null;
  DATA.items.forEach(function (i) { if (i.id === id) item = i; });
  var back = el("a", { class: "button secondary small back", href: location.pathname + location.search + "#entries", text: "Back to the tracker" });
  root.appendChild(back);
  if (!item) {
    root.appendChild(el("div", { class: "detail-head" }, [
      el("h1", { text: "Entry not found" }),
      el("p", { text: "This entry may have been renamed or removed. Find current entries on the tracker." })
    ]));
    document.title = "Entry not found | " + SITE_TITLE;
    return;
  }
  document.title = str(item.title) + " | " + SITE_TITLE;

  var n = nextDate(item);
  var head = el("div", { class: "detail-head" }, [
    el("div", { class: "resource-top" }, [
      el("span", { class: "type-tag", text: KIND_LABEL[item.kind] || "Entry" }),
      el("span", { class: "juris", text: jurisName(item.jurisdiction) }),
      isNew(item) ? el("span", { class: "marker", text: "New today" }) : isChanged(item) ? el("span", { class: "marker", text: "Updated today" }) : null
    ]),
    el("h1", { tabindex: "-1", id: "detail-title", text: str(item.title) }),
    item.official_name ? el("p", { class: "official-name", text: str(item.official_name) }) : null,
    el("span", { class: statusClass(item.status), text: statusLabel(item.status) })
  ]);
  root.appendChild(head);

  // Side: at a glance
  var facts = el("dl", { class: "facts" });
  function fact(label, value) {
    if (!value) return;
    facts.appendChild(el("dt", { text: label }));
    facts.appendChild(el("dd", {}, [typeof value === "string" ? value : value]));
  }
  var dates = item.dates || {};
  fact("Kind", KIND_LABEL[item.kind]);
  fact("Where", jurisName(item.jurisdiction));
  fact("Status", statusLabel(item.status));
  fact("Bill", str(item.bill_number));
  fact("Session", str(item.session));
  fact("Committee", str(item.committee));
  if (item.kind === "event" && item.event) {
    fact("Date", longDate(item.event.date) + (item.event.time ? ", " + item.event.time : ""));
    fact("Place", str(item.event.where));
    fact("Host", str(item.event.host));
  }
  fact("Introduced", dates.introduced ? longDate(dates.introduced) : "");
  fact("Last action", dates.last_action ? longDate(dates.last_action) : "");
  fact("Effective", dates.effective ? longDate(dates.effective) : "");
  fact("Topics", list(item.topics).map(function (t) { return TOPIC_LABEL[t] || t; }).join(", "));
  fact("Last updated", item.updated ? longDate(item.updated) : "");

  var side = el("aside", { class: "side-card", "aria-labelledby": "glance-heading" }, [
    el("h2", { id: "glance-heading", text: "At a glance" }),
    item.kind === "bill" ? stagesBar(item, true) : null,
    item.kind === "bill" ? el("div", { class: "stage-labels", "aria-hidden": "true" }, STAGE_SHORT.map(function (s) { return el("span", { text: s }); })) : null,
    facts,
    n ? el("div", { class: "next-box" }, [
      el("strong", { text: (str(n.what) || "Next") + ": " + longDate(n.date) }),
      n.time || n.where ? el("p", { text: [str(n.time), str(n.where)].filter(Boolean).join(", ") }) : null,
      safeHref(n.livestream) ? el("p", {}, [el("a", { href: safeHref(n.livestream), rel: "noopener noreferrer", text: "Watch the livestream" })]) : null,
      el("p", {}, [el("a", { href: "calendar.ics", text: "Add tracker dates to your calendar" })])
    ]) : null
  ]);

  var main = el("div", { class: "detail-main" });
  if (item.summary) main.appendChild(section("Summary", [el("p", { text: str(item.summary) })].concat(item.status_note ? [el("p", { class: "fine-print", text: str(item.status_note) })] : [])));
  if (item.why_it_matters) main.appendChild(section("Why it matters for schools", [el("p", { text: str(item.why_it_matters) })]));
  if (item.what_to_watch) main.appendChild(section("What to watch", [el("p", { text: str(item.what_to_watch) })]));

  var engage = list(item.how_to_engage).filter(function (x) { return typeof x === "string" && x; });
  main.appendChild(section("How to engage", [
    el("p", { class: "notice" }, ["This tracker describes policies without taking positions, and is not legal advice."]),
    engage.length ? el("ul", {}, engage.map(function (x) { return el("li", { text: x }); })) : null,
    el("p", {}, [el("a", { class: "button secondary small", href: "officials.html", text: "Find your elected officials" })])
  ]));

  var sponsors = list(item.sponsors).filter(function (s) { return s && s.name; });
  if (sponsors.length) {
    main.appendChild(section("Sponsors", [el("ul", { class: "sponsor-list" }, sponsors.map(function (s) {
      return el("li", {}, [linkOrText(str(s.name), s.url), s.role ? el("span", { class: "fine-print", text: " (" + str(s.role) + ")" }) : null]);
    }))]));
  }

  var timeline = list(item.timeline).filter(function (t) { return t && t.text; });
  if (timeline.length) {
    main.appendChild(section("Timeline", [el("ol", { class: "timeline" }, timeline.map(function (t) {
      return el("li", {}, [el("time", { datetime: str(t.date), text: longDate(t.date) }), el("span", { text: str(t.text) })]);
    }))]));
  }

  var sources = list(item.sources).filter(function (s) { return s && (s.title || s.url); });
  if (sources.length) {
    main.appendChild(section("Sources", [el("ul", { class: "sources" }, sources.map(function (s) {
      var meta = [str(s.publisher), s.date ? longDate(s.date) : ""].filter(Boolean).join(", ");
      return el("li", {}, [linkOrText(str(s.title) || str(s.url), s.url), meta ? el("span", { class: "src-meta", text: " " + meta }) : null]);
    }))]));
  }

  root.appendChild(el("div", { class: "detail-grid" }, [main, side]));
  var h1 = document.getElementById("detail-title");
  if (h1) h1.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

/* ---------- routing ---------- */

var lastRouteWasDetail = false;

function renderRoute() {
  var root = document.getElementById("app");
  if (!root || !DATA) return;
  var m = /^#\/i\/(.+)$/.exec(location.hash);
  if (m) {
    var id;
    try { id = decodeURIComponent(m[1]); } catch (e) { id = ""; }
    renderDetail(root, id);
    lastRouteWasDetail = true;
  } else {
    renderBoard(root);
    if (lastRouteWasDetail && location.hash === "#entries") {
      var target = document.getElementById("entries");
      if (target) target.scrollIntoView();
    }
    lastRouteWasDetail = false;
  }
}

function startTracker(root) {
  readFilters();
  TITLE_BLOCK = root.querySelector(".page-title");
  loadData().then(function () {
    var info = el("p", { class: "fine-print updated", text: "Updated " + longDate(DATA.generated) + "." });
    TITLE_BLOCK.firstElementChild.appendChild(info);
    TITLE_BLOCK.appendChild(el("div", { class: "subscribe" }, [
      el("div", { class: "actions" }, [
        el("a", { class: "button small", href: "feed.xml", text: "RSS feed" }),
        el("a", { class: "button secondary small", href: "calendar.ics", text: "Calendar" })
      ]),
      el("p", { class: "fine-print", text: "Follow changes in a reader, newsletter or calendar." })
    ]));
    renderRoute();
    window.addEventListener("hashchange", renderRoute);
  }).catch(function () { showLoadError(root); });
}

/* ---------- news page ---------- */

var NEWS_LIMIT = 30;

function startNews(root) {
  loadData().then(function () {
    root.querySelectorAll('[role="status"]').forEach(function (n) { n.remove(); });
    var params = new URLSearchParams(location.search);
    var state = { j: params.get("j") || "all", topic: params.get("topic") || "", q: params.get("q") || "" };
    var stories = DATA.news.slice().sort(function (a, b) { return str(b.date) < str(a.date) ? -1 : str(b.date) > str(a.date) ? 1 : 0; });

    var juris = {};
    stories.forEach(function (s) { juris[s.jurisdiction] = true; });
    var jSel = el("select", { id: "n-j" }, [option("all", "Everywhere", state.j === "all"), option("NY", "New York", state.j === "NY"), option("US", "Federal and national", state.j === "US")]
      .concat(Object.keys(juris).filter(function (c) { return c !== "NY" && c !== "US"; }).sort().map(function (c) { return option(c, jurisName(c), state.j === c); })));
    var tSel = el("select", { id: "n-topic" }, [option("", "All topics", !state.topic)].concat(
      Object.keys(TOPIC_LABEL).map(function (t) { return option(t, TOPIC_LABEL[t], state.topic === t); })));
    var q = el("input", { id: "n-q", type: "search", value: state.q, placeholder: "Keyword or outlet", autocomplete: "off" });
    var form = el("form", { class: "library-bar news-bar", role: "search", "aria-label": "Filter news" }, [
      el("div", { class: "field search-field" }, [el("label", { for: "n-q", text: "Search" }), q]),
      el("div", { class: "field" }, [el("label", { for: "n-j", text: "Where" }), jSel]),
      el("div", { class: "field" }, [el("label", { for: "n-topic", text: "Topic" }), tSel])
    ]);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    var out = el("div");
    root.appendChild(el("p", { class: "fine-print", text: "Updated " + longDate(DATA.generated) + ". Summaries are written in our own words; read the full story at the source." }));
    root.appendChild(form);
    root.appendChild(out);

    function paint() {
      out.textContent = "";
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      var shown = stories.filter(function (s) {
        if (state.j !== "all" && s.jurisdiction !== state.j) return false;
        if (state.topic && list(s.topics).indexOf(state.topic) === -1) return false;
        var hay = [s.headline, s.summary, s.outlet].map(str).join(" ").toLowerCase();
        return terms.every(function (t) { return hay.indexOf(t) !== -1; });
      }).slice(0, NEWS_LIMIT);
      out.appendChild(el("div", { class: "results-meta" }, [el("p", { role: "status", text: shown.length === 1 ? "Showing 1 story" : "Showing " + shown.length + " stories" })]));
      if (!shown.length) {
        out.appendChild(el("div", { class: "empty-state" }, [el("p", { text: "No stories match. Try Everywhere or another topic." })]));
        return;
      }
      out.appendChild(el("ul", { class: "news-list" }, shown.map(function (s) {
        var href = safeHref(s.url);
        return el("li", { class: "resource-card news-card" }, [
          el("div", { class: "resource-top" }, [
            el("span", { class: "type-tag", text: str(s.outlet) || "News" }),
            el("span", { class: "juris", text: jurisName(s.jurisdiction) }),
            el("time", { datetime: str(s.date), text: longDate(s.date) })
          ]),
          el("h3", {}, [href ? el("a", { href: href, rel: "noopener noreferrer", text: str(s.headline) }) : el("span", { text: str(s.headline) })]),
          el("p", { class: "description", text: str(s.summary) }),
          list(s.topics).length ? el("ul", { class: "tags", "aria-label": "Topics" }, list(s.topics).map(function (t) { return el("li", { text: TOPIC_LABEL[t] || t }); })) : null,
          href ? el("a", { class: "resource-link", href: href, rel: "noopener noreferrer", "aria-label": "Read at " + (str(s.outlet) || "the source") + ": " + str(s.headline) }, [
            el("span", { text: "Read at " + (str(s.outlet) || "the source") }), el("span", { "aria-hidden": "true", text: "↗" })
          ]) : null
        ]);
      })));
    }
    function update() {
      state.j = jSel.value; state.topic = tSel.value; state.q = q.value.trim();
      var p = new URLSearchParams();
      if (state.j !== "all") p.set("j", state.j);
      if (state.topic) p.set("topic", state.topic);
      if (state.q) p.set("q", state.q);
      var qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
      paint();
    }
    jSel.addEventListener("change", update);
    tSel.addEventListener("change", update);
    var timer = null;
    q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(update, 200); });
    paint();
  }).catch(function () { showLoadError(root); });
}

/* ---------- grants page ---------- */

var GRANT_STATUS = { open: "Open", rolling: "Rolling", upcoming: "Opening soon", closed: "Closed" };
var FUNDER_TYPE = { federal: "Federal", state: "State", private: "Private" };
var FOCUS_LABEL = {
  ai: "AI", ai_literacy: "AI literacy", computer_science: "Computer science", edtech: "Education technology",
  digital_equity: "Digital equity", cybersecurity: "Cybersecurity", teacher_training: "Teacher training", research: "Research"
};
var ELIGIBLE_LABEL = {
  districts: "Districts", schools: "Schools", teachers: "Teachers", nonprofits: "Nonprofits",
  higher_ed: "Colleges", states: "States", libraries: "Libraries"
};

function grantStatusClass(s) {
  return s === "open" ? "status is-open" : s === "rolling" ? "status is-done" : s === "closed" ? "status is-closed" : "status";
}

function grantCard(g) {
  var href = safeHref(g.url);
  var days = g.deadline ? daysBetween(isoToday(), g.deadline) : null;
  var when = g.status === "rolling" ? "Rolling: apply any time"
    : g.deadline ? "Deadline: " + longDate(g.deadline) + (days !== null && days >= 0 && days <= 30 ? " (" + (days === 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + " days") + ")" : "")
    : g.opens ? "Expected to open " + longDate(g.opens)
    : "Deadline not yet announced";
  var facts = el("dl", { class: "facts grant-facts" });
  function fact(label, value) {
    if (!value) return;
    facts.appendChild(el("dt", { text: label }));
    facts.appendChild(el("dd", { text: value }));
  }
  fact("Funder", str(g.funder));
  fact("Amount", str(g.amount));
  fact("Who can apply", list(g.eligible).map(function (e) { return ELIGIBLE_LABEL[e] || e; }).join(", "));
  var sources = list(g.sources).filter(function (s) { return s && s.url && s.url !== g.url; });
  return el("li", { class: "resource-card grant-card", id: "g-" + str(g.id) }, [
    el("div", { class: "resource-top" }, [
      el("span", { class: "type-tag", text: FUNDER_TYPE[g.funder_type] || "Funder" }),
      el("span", { class: "juris", text: jurisName(g.jurisdiction) }),
      el("span", { class: grantStatusClass(g.status), text: GRANT_STATUS[g.status] || str(g.status) })
    ]),
    el("h3", {}, [href ? el("a", { href: href, rel: "noopener noreferrer", text: str(g.title) }) : el("span", { text: str(g.title) })]),
    el("p", { class: "next-line" }, [el("strong", { text: when })]),
    facts,
    el("p", { class: "description", text: str(g.summary) }),
    g.how_to_apply ? el("p", { class: "description" }, [el("strong", { text: "How to apply: " }), str(g.how_to_apply)]) : null,
    list(g.focus).length ? el("ul", { class: "tags", "aria-label": "Focus" }, list(g.focus).map(function (f) { return el("li", { text: FOCUS_LABEL[f] || f }); })) : null,
    sources.length ? el("p", { class: "fine-print" }, ["Source: "].concat(sources.slice(0, 2).map(function (s, i) {
      return el("span", {}, [i ? "; " : "", linkOrText(str(s.publisher) || str(s.title), s.url)]);
    }))) : null,
    href ? el("a", { class: "resource-link", href: href, rel: "noopener noreferrer", "aria-label": "Program page: " + str(g.title) }, [
      el("span", { text: "Program page" }), el("span", { "aria-hidden": "true", text: "↗" })
    ]) : null
  ]);
}

function startGrants(root) {
  loadData().then(function () {
    root.querySelectorAll('[role="status"]').forEach(function (n) { n.remove(); });
    var params = new URLSearchParams(location.search);
    var state = { who: params.get("who") || "", focus: params.get("focus") || "", funder: params.get("funder") || "", q: params.get("q") || "" };
    var whoSel = el("select", { id: "g-who" }, [option("", "Anyone", !state.who)].concat(
      Object.keys(ELIGIBLE_LABEL).map(function (k) { return option(k, ELIGIBLE_LABEL[k], state.who === k); })));
    var focusSel = el("select", { id: "g-focus" }, [option("", "All focus areas", !state.focus)].concat(
      Object.keys(FOCUS_LABEL).map(function (k) { return option(k, FOCUS_LABEL[k], state.focus === k); })));
    var funderSel = el("select", { id: "g-funder" }, [option("", "All funders", !state.funder)].concat(
      Object.keys(FUNDER_TYPE).map(function (k) { return option(k, FUNDER_TYPE[k], state.funder === k); })));
    var q = el("input", { id: "g-q", type: "search", value: state.q, placeholder: "Program, funder or keyword", autocomplete: "off" });
    var form = el("form", { class: "library-bar grants-bar", role: "search", "aria-label": "Filter grants" }, [
      el("div", { class: "field search-field" }, [el("label", { for: "g-q", text: "Search" }), q]),
      el("div", { class: "field" }, [el("label", { for: "g-who", text: "Who can apply" }), whoSel]),
      el("div", { class: "field" }, [el("label", { for: "g-focus", text: "Focus" }), focusSel]),
      el("div", { class: "field" }, [el("label", { for: "g-funder", text: "Funder" }), funderSel])
    ]);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    root.appendChild(el("p", { class: "notice" }, [
      "Listed for information only, not as an endorsement. Amounts, deadlines and eligibility change, so confirm them on the funder's page."
    ]));
    root.appendChild(el("p", { class: "fine-print", text: "Updated " + longDate(DATA.generated) + "." }));
    root.appendChild(form);
    var out = el("div");
    root.appendChild(out);

    function sortGrants(a, b) {
      var order = { open: 0, upcoming: 1, rolling: 2, closed: 3 };
      var oa = a.status in order ? order[a.status] : 9, ob = b.status in order ? order[b.status] : 9;
      if (oa !== ob) return oa - ob;
      var da = a.deadline || a.opens || "9999", db = b.deadline || b.opens || "9999";
      if (a.status === "closed") return da < db ? 1 : da > db ? -1 : 0;
      return da < db ? -1 : da > db ? 1 : str(a.title).localeCompare(str(b.title));
    }

    function paint() {
      out.textContent = "";
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      var shown = DATA.grants.filter(function (g) {
        if (state.who && list(g.eligible).indexOf(state.who) === -1) return false;
        if (state.focus && list(g.focus).indexOf(state.focus) === -1) return false;
        if (state.funder && g.funder_type !== state.funder) return false;
        var hay = [g.title, g.funder, g.summary, g.amount].map(str).join(" ").toLowerCase();
        return terms.every(function (t) { return hay.indexOf(t) !== -1; });
      }).sort(sortGrants);
      var current = shown.filter(function (g) { return g.status !== "closed"; });
      var closed = shown.filter(function (g) { return g.status === "closed"; });
      out.appendChild(el("div", { class: "results-meta" }, [el("p", { role: "status", text: current.length === 1 ? "Showing 1 grant" : "Showing " + current.length + " grants" })]));
      if (!current.length) {
        out.appendChild(el("div", { class: "empty-state" }, [el("p", { text: "No open or upcoming grants match. Try Anyone or another focus area." })]));
      } else {
        out.appendChild(el("ul", { class: "resource-grid grant-grid" }, current.map(grantCard)));
      }
      if (closed.length) {
        var details = el("details", { class: "closed-group" });
        var summary = el("summary", { class: "button secondary" }, ["Show closed grants (" + closed.length + ")"]);
        details.appendChild(summary);
        details.appendChild(el("p", { class: "fine-print", text: "Deadlines that have passed. Many programs run every year, so these show what to watch for." }));
        details.appendChild(el("ul", { class: "resource-grid grant-grid" }, closed.map(grantCard)));
        details.addEventListener("toggle", function () {
          summary.textContent = details.open ? "Hide closed grants" : "Show closed grants (" + closed.length + ")";
        });
        out.appendChild(details);
      }
    }
    function update() {
      state.who = whoSel.value; state.focus = focusSel.value; state.funder = funderSel.value; state.q = q.value.trim();
      var p = new URLSearchParams();
      ["who", "focus", "funder", "q"].forEach(function (k) { if (state[k]) p.set(k, state[k]); });
      var qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
      paint();
    }
    [whoSel, focusSel, funderSel].forEach(function (s) { s.addEventListener("change", update); });
    var timer = null;
    q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(update, 200); });
    paint();
    // Arriving from "Coming up": scroll to the grant and open its group if it is closed.
    var m = /^#g-(.+)$/.exec(location.hash);
    if (m) {
      var target = document.getElementById("g-" + decodeURIComponent(m[1]));
      if (target) {
        var group = target.closest("details");
        if (group) group.open = true;
        target.scrollIntoView();
        target.classList.add("is-target");
      }
    }
  }).catch(function () { showLoadError(root); });
}

document.addEventListener("DOMContentLoaded", function () {
  var tracker = document.getElementById("app");
  if (tracker) { tracker.querySelectorAll('[role="status"]').forEach(function (n) { n.remove(); }); startTracker(tracker); }
  var news = document.getElementById("news-app");
  if (news) startNews(news);
  var grants = document.getElementById("grants-app");
  if (grants) startGrants(grants);
});
