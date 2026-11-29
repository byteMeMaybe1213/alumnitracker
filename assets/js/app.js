/* Alumni Gridiron (placeholder name) - mockup app v5. Vanilla JS, ECharts lazy-loaded (SVG), inline Lucide icons.
   Data: nflverse (CC-BY 4.0), embedded in data/data.js. Official logos and headshots are hotlinked at small sizes, not bundled.
   v5: skip link no longer breaks the hash router, responsive tables, Fantasy (PPR) default sort, share card + og:image,
   ECharts loaded after first paint. No salary data. */
(function () {
"use strict";
var D = window.DATA, ICONS = window.ICONS;
var SCH = {}; D.schools.forEach(function (s) { SCH[s.id] = s; });
var SIDS = D.schools.map(function (s) { return s.id; });
var FLAG = { exact: 1, final: 2, any: 4 };
var RULES = {
  final: { label: "Final school", desc: "Each player counts once, for the last school he played for (a transfer counts for the school he left for)." },
  any:   { label: "Any school", desc: "A player counts for every school he played for, so transfers count twice and totals can overlap." },
  exact: { label: "Exact match", desc: "Only players who played for one school, with every transfer left out." }
};
var POS = D.meta.positionGroups;
var POSL = { SPEC: "K/P/LS" };
function posLabel(g) { return POSL[g] || g; }
var UNITS = { QBU: "QB", WRU: "WR", DBU: "DB", LBU: "LB" };
var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Themes registry (add a third theme here + one CSS block) ---------- */
var THEMES = {
  school: { label: "School colors", icon: "palette",
    vars: function (s) { var v = { "--accent": s.primary, "--accent-2": s.secondary, "--on-accent": onColor(s.primary), "--on-accent-2": onColor(s.secondary) };
      if (lum(s.primary) > .35) { v["--link"] = "#2d3a4f"; v["--accent-text"] = "#2d3a4f"; }  /* light neutral accent: keep links and text readable on white */
      return v; } },
  dark: { label: "Sunday Night", icon: "moon",
    vars: function (s) { return {
      "--accent": s.onDark, "--accent-2": s.onDark2,
      "--on-accent": s.onDarkFg || onColor(s.onDark),
      "--on-accent-2": s.onDark2Fg || onColor(s.onDark2),
      "--accent-text": s.onDarkText || s.onDark,
      "--link": s.onDarkText || s.onDark
    }; } }
};

/* ---------- utils ---------- */
function lum(hex) { var n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  var f = function (c) { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
  return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }
function onColor(hex) { return lum(hex) > .42 ? "#10151c" : "#ffffff"; }
function ic(name, cls) { return '<svg class="i ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || "") + '</svg>'; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function fmt(n, d) { if (n == null || isNaN(n) || !isFinite(n)) return "-"; return Number(n).toLocaleString("en-US", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d == null ? 0 : d }); }
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
function div0(a, b) { return b ? a / b : 0; }
function plural(n, one, many) { return n === 1 ? one : (many || one + "s"); }
function useOfficial() { return S.logos === "official"; }
var FALLBACK = "this.style.display='none';this.nextElementSibling.removeAttribute('hidden')";
function monoEl(sid, lg, hidden, deco) {
  var s = SCH[sid];
  return '<span class="mono' + (lg ? " lg" : "") + '"' + (hidden ? " hidden" : "") + ' style="background:' + s.primary + ';color:' + onColor(s.primary) + ';box-shadow:inset 0 0 0 3px ' + s.secondary + '"' + (deco ? ' aria-hidden="true"' : ' role="img" aria-label="' + esc(s.name) + '"') + ">" + s.mono + "</span>";
}
function hasMarks(sid) { return !!(window.Marks && Marks.schools && Marks.schools[sid]); }
/* Decorative marks sit next to the school name, so they must not add a second accessible name. */
function presentSvg(svg, deco) {
  if (!svg) return "";
  if (!deco) return svg;
  return svg.replace(' role="img"', ' aria-hidden="true" focusable="false"').replace(/ aria-label="[^"]*"/, "");
}
var MARK_PX = { brand: 32, sm: 26, lg: 48, hero: 72 };
function roundelSvg(sid, size, deco) {
  var px = MARK_PX[size] || 26;
  return presentSvg(Marks.monogram(sid, { size: px, label: deco ? "" : SCH[sid].name }), deco);
}
function svgHost(svg, size, kind) {
  return '<span class="mark mark-svg mark-' + size + " mark-" + kind + '">' + svg + "</span>";
}
/* deco = the school name is printed right next to the mark, so the image is decorative (alt="") */
function schoolMark(sid, size, deco) {
  size = size || "sm";
  var s = SCH[sid], lg = (size === "lg" || size === "hero");
  if (!useOfficial() || !s.logo) {
    if (hasMarks(sid)) return svgHost(roundelSvg(sid, size, deco), size, "roundel");
    return monoEl(sid, lg, false, deco);
  }
  var src = lg ? s.logo : (s.logoSm || s.logo);
  var fallback = hasMarks(sid) ? '<span hidden>' + roundelSvg(sid, size, deco) + "</span>" : monoEl(sid, lg, true, deco);
  return '<span class="mark mark-' + size + '"><img class="logo logo-' + size + '" src="' + esc(src) + '" alt="' + (deco ? "" : esc(s.name) + " logo") + '" loading="lazy" decoding="async" onerror="' + FALLBACK + '">' + fallback + "</span>";
}
/* Larger original visuals. Official mode keeps the ESPN logo in these slots. */
function schoolHelmet(sid, px, deco) {
  var s = SCH[sid];
  if (useOfficial() && s.logo) return schoolMark(sid, px >= 120 ? "hero" : "lg", deco);
  if (!hasMarks(sid)) return schoolMark(sid, "hero", deco);
  return '<span class="mark mark-svg mark-helmet enter-hero">' + presentSvg(Marks.helmet(sid, { size: px, label: deco ? "" : s.name + " helmet" }), deco) + "</span>";
}
function schoolCrest(sid, px, deco) {
  if (!hasMarks(sid)) return schoolMark(sid, "lg", deco);
  return svgHost(presentSvg(Marks.monogram(sid, { size: px, shape: "crest", label: deco ? "" : SCH[sid].name }), deco), "crest", "crest");
}
function mono(sid, lg) { return schoolMark(sid, lg ? "lg" : "sm", true); }
function nflMark(abbr) {
  if (!abbr) return "";
  var t = (D.nflTeams || {})[abbr] || {}, name = t.name || abbr;
  var fb = '<span class="nfl-mono" title="' + esc(name) + '">' + esc(abbr) + "</span>";
  if (!useOfficial() || !t.logo) return fb;
  return '<span class="mark mark-nfl"><img class="logo logo-nfl" src="' + esc(t.logo) + '" alt="" loading="lazy" decoding="async" width="22" height="22" onerror="' + FALLBACK + '"><span class="nfl-mono" hidden title="' + esc(name) + '">' + esc(abbr) + "</span></span>";
}
function initials(p) { return (dispName(p) || "").split(/\s+/).map(function (x) { return x.charAt(0); }).filter(Boolean).slice(0, 2).join(""); }
function faceIni(p, sid, size, hidden) {
  var sch = SCH[sid] || chromeSchool() || NEUTRAL;
  return '<span class="face-ini face-' + size + '"' + (hidden ? " hidden" : "") + ' style="background:' + sch.primary + ';color:' + onColor(sch.primary) + ';box-shadow:inset 0 0 0 2px ' + sch.secondary + '" aria-hidden="true">' + esc(initials(p)) + "</span>";
}
function face(p, sid, size) {
  size = size || "sm";
  if (!useOfficial() || !p.hs) return faceIni(p, sid, size, false);
  return '<span class="face face-' + size + '"><img class="face-img" src="' + esc(p.hs) + '" alt="" loading="lazy" decoding="async" onerror="' + FALLBACK + '">' + faceIni(p, sid, size, true) + "</span>";
}
function chartColor(sid) { return S.theme === "dark" ? SCH[sid].chartDark : SCH[sid].chart; }
/* Destination accent, not the in-flight CSS transition (charts snapshot a color). */
function accentColor() {
  var s = accentSchool() || NEUTRAL;
  return THEMES[S.theme].vars(s)["--accent"];
}

/* ---------- data prep ---------- */
var P = D.players, ST = {}, PL = {};
var FIELDS = D.meta.statFields;
P.forEach(function (p) { PL[p.id] = p; });
Object.keys(D.stats).forEach(function (id) {
  ST[id] = D.stats[id].map(function (r) { var o = {}; FIELDS.forEach(function (f, i) { o[f] = r[i]; }); o.tk = o.tks + o.tka; o.sn = (o.osn || 0) + (o.dsn || 0) + (o.ssn || 0); o.dk = Math.round((o.imp - o.ppr) * 100) / 100; return o; });
});
var LATEST = D.meta.latestWeek, WEEKS = D.meta.weeks, DEFW = D.meta.defaultWeek, PARTIAL = D.meta.partialWeeks || [];
var CWEEKS = WEEKS.filter(function (w) { return PARTIAL.indexOf(w) < 0; });
var LASTC = CWEEKS.length ? CWEEKS[CWEEKS.length - 1] : LATEST;
function isPartial(w) { return PARTIAL.indexOf(w) > -1; }
function weekLabel(w) { return "Week " + w + (isPartial(w) ? " (in progress, " + D.meta.gamesByWeek[w] + " of about 16 games)" : ""); }
function inWeeks() { return S.inc ? WEEKS : CWEEKS; }
/* the one label used on every season number */
function thruLabel(short) {
  if (S.inc && PARTIAL.length) return "Weeks 1 to " + LATEST + (short ? ", incl. Week " + PARTIAL.join(", ") + " so far" : ", including the in-progress Week " + PARTIAL.join(", "));
  return "Through Week " + LASTC + (PARTIAL.length ? (short ? "" : ", Week " + PARTIAL.join(", ") + " in progress") : "");
}
function partialNote() { return PARTIAL.length ? "Week " + PARTIAL.join(", ") + " is still in progress and is not plotted." : ""; }

function members(sid, rule) { rule = rule || S.rule; return P.filter(function (p) { return (p.m[sid] || 0) & FLAG[rule]; }); }
function draftPts(p) { var r = p.dr; return r == null ? 0 : r === 1 ? 5 : r === 2 ? 3 : r === 3 ? 2 : 1; }
var STATUS_ORDER = ["Active", "Practice squad", "Injured reserve", "Suspended", "Exempt", "Inactive", "Other"];
var OFF = ["QB", "RB", "WR", "TE"], DEF = ["DL", "LB", "DB"];
var cache = {};
/* One population everywhere: alumni in the league now (rostered this season, not released/retired).
   Season stats: complete weeks only, unless the user opts in to the in-progress week. */
function school(sid, rule) {
  rule = rule || S.rule; var key = sid + "|" + rule + "|" + (S.inc ? 1 : 0); if (cache[key]) return cache[key];
  var weeks = inWeeks(), all = members(sid, rule), live = all.filter(function (p) { return p.lg; });
  var o = { sid: sid, all: all, live: live, n: live.length, status: {}, nOff: 0, nDef: 0,
    pos: {}, pb: 0, ap: 0, r1: 0, top10: 0, drafted: 0, udfa: 0, dpts: 0, rounds: [0, 0, 0, 0, 0, 0, 0, 0],
    tot: { pyd: 0, ryd: 0, recyd: 0, ptd: 0, rtd: 0, rectd: 0, tk: 0, sk: 0, dint: 0, pd: 0, ppr: 0, imp: 0, gp: 0, sn: 0 }, wk: {}, unit: {} };
  POS.forEach(function (g) { o.pos[g] = 0; });
  live.forEach(function (p) {
    o.status[p.st] = (o.status[p.st] || 0) + 1;
    o.pos[p.pg] = (o.pos[p.pg] || 0) + 1; o.pb += p.pb; o.ap += p.ap; o.dpts += draftPts(p);
    if (OFF.indexOf(p.pg) > -1) o.nOff++; if (DEF.indexOf(p.pg) > -1) o.nDef++;
    if (p.dr == null) { o.udfa++; o.rounds[0]++; } else { o.drafted++; o.rounds[Math.min(p.dr, 7)]++; if (p.dr === 1) { o.r1++; if (p.dk <= 10) o.top10++; } }
    var u = o.unit[p.pg] || (o.unit[p.pg] = { n: 0, draft: 0, hon: 0, imp: 0 });
    u.n++; u.draft += draftPts(p); u.hon += 2 * p.pb + 4 * p.ap;
    (ST[p.id] || []).forEach(function (r) {
      if (weeks.indexOf(r.w) < 0) return;
      var t = o.tot;
      t.pyd += r.pyd; t.ryd += r.ryd; t.recyd += r.recyd; t.ptd += r.ptd; t.rtd += r.rtd; t.rectd += r.rectd;
      t.tk += r.tk; t.sk += r.sk; t.dint += r.dint; t.pd += r.pd; t.ppr += r.ppr; t.imp += r.imp; t.gp += 1; t.sn += r.sn;
      o.wk[r.w] = o.wk[r.w] || { ppr: 0, imp: 0 }; o.wk[r.w].ppr += r.ppr; o.wk[r.w].imp += r.imp; u.imp += r.imp;
    });
  });
  o.tot.td = o.tot.ptd + o.tot.rtd + o.tot.rectd;
  var t = o.tot;
  o.rate = {
    impPer: div0(t.imp, o.n), pprPer: div0(t.ppr, o.n), tdPer: div0(t.td, o.n), impPerGame: div0(t.imp, t.gp),
    activeShare: div0(o.status.Active || 0, o.n) * 100, dptsAvg: div0(o.dpts, o.n), r1Share: div0(o.r1, o.n) * 100,
    ydsPerOff: div0(t.pyd + t.ryd + t.recyd, o.nOff), tkPerDef: div0(t.tk, o.nDef), skPerDef: div0(t.sk, o.nDef), takePerDef: div0(t.dint + t.pd, o.nDef)
  };
  return (cache[key] = o);
}
function statusLine(o) {
  var parts = STATUS_ORDER.filter(function (k) { return o.status[k]; }).map(function (k) { return o.status[k] + " " + k.toLowerCase(); });
  Object.keys(o.status).forEach(function (k) { if (STATUS_ORDER.indexOf(k) < 0) parts.push(o.status[k] + " " + k.toLowerCase()); });
  return parts.join(" &middot; ");
}
function rankOf(sid, fn) { var arr = SIDS.map(function (id) { return [id, fn(school(id))]; }).sort(function (a, b) { return b[1] - a[1]; }); return arr.findIndex(function (r) { return r[0] === sid; }) + 1; }
function seasonOf(p, week) { /* aggregate row(s) for a player; week = number | 'season' (season = included weeks only) */
  var weeks = inWeeks();
  var rows = (ST[p.id] || []).filter(function (r) { return week === "season" ? weeks.indexOf(r.w) > -1 : r.w === week; });
  if (!rows.length) return null;
  var t = { gp: rows.length, tm: rows[rows.length - 1].tm, opp: rows[rows.length - 1].opp };
  FIELDS.concat(["tk", "sn", "dk"]).forEach(function (f) { if (f !== "w" && f !== "tm" && f !== "opp") t[f] = rows.reduce(function (a, r) { return a + (r[f] || 0); }, 0); });
  t.dk = Math.round(t.dk * 100) / 100;
  return t;
}
function hasOff(r) { return r.att + r.car + r.tgt + r.rec > 0 || r.ppr !== 0; }
function hasDK(r) { return r.tk + r.tfl + r.sk + r.dint + r.pd + r.ff + r.dtd + r.fga + r.xpa > 0 || r.dk !== 0; }
function snapLine(r) {
  var s = [];
  if (r.osn) s.push(r.osn + " offensive"); if (r.dsn) s.push(r.dsn + " defensive"); if (r.ssn) s.push(r.ssn + " special-teams");
  return s.length ? s.join(", ") + " snaps" : "";
}
function statLine(r) {
  var s = [];
  if (r.att > 0) s.push(r.cmp + "/" + r.att + " pass, " + r.pyd + " yds" + (r.ptd ? ", " + r.ptd + " TD" : "") + (r.int ? ", " + r.int + " INT" : ""));
  if (r.car > 0) s.push(r.car + " car, " + r.ryd + " yds" + (r.rtd ? ", " + r.rtd + " TD" : ""));
  if (r.rec > 0 || r.tgt > 0) s.push(r.rec + " rec" + (r.tgt ? " (" + r.tgt + " tgt)" : "") + ", " + r.recyd + " yds" + (r.rectd ? ", " + r.rectd + " TD" : ""));
  var d = [];
  if (r.tk > 0) d.push(r.tk + " tkl"); if (r.tfl > 0) d.push(r.tfl + " TFL"); if (r.sk > 0) d.push(fmt(r.sk, r.sk % 1 ? 1 : 0) + " sk");
  if (r.dint > 0) d.push(r.dint + " INT"); if (r.pd > 0) d.push(r.pd + " PD"); if (r.ff > 0) d.push(r.ff + " FF"); if (r.dtd > 0) d.push(r.dtd + " def TD");
  if (d.length) s.push(d.join(", "));
  if (r.fga > 0) s.push(r.fgm + "/" + r.fga + " FG"); if (r.xpa > 0) s.push(r.xpm + "/" + r.xpa + " XP");
  if (r.stt > 0) s.push(r.stt + " ST TD");
  if (!s.length) return snapLine(r) || "Played, no box-score stats";
  return s.join("  \u00B7  ");
}
/* search: case/punctuation-insensitive, suffixes ignored, common nicknames and a few preferred names */
var NICK = { mike: "michael", michael: "mike", matt: "matthew", matthew: "matt", chris: "christopher", christopher: "chris", nick: "nicholas", nicholas: "nick",
  josh: "joshua", joshua: "josh", will: "william", william: "will", bill: "william", tom: "thomas", thomas: "tom", jon: "jonathan", jonathan: "jon", dan: "daniel", daniel: "dan",
  rob: "robert", robert: "rob", bob: "robert", tony: "anthony", anthony: "tony", zach: "zachary", zachary: "zach", sam: "samuel", samuel: "sam", ben: "benjamin", benjamin: "ben", alex: "alexander", alexander: "alex" };
var PREF = { "Jaylahn Tuimoloau": "JT Tuimoloau", "Cameron Ward": "Cam Ward" };
function dispName(p) { return PREF[p.n] || p.n; }
function nkey(s) { return String(s || "").toLowerCase().replace(/[.'\u2019-]/g, "").replace(/\b(jr|sr|ii|iii|iv|v)\b/g, " ").replace(/\s+/g, " ").trim(); }
function searchKey(p) {
  if (p._sk) return p._sk;
  var k = nkey(p.n), w = k.split(" "), alt = NICK[w[0]] ? [NICK[w[0]]].concat(w.slice(1)).join(" ") : "";
  return (p._sk = [k, alt, nkey(PREF[p.n] || "")].join(" | "));
}
function matchQ(p, q) { var t = nkey(q).split(" ").filter(Boolean); if (!t.length) return true; var k = searchKey(p); return t.every(function (x) { return k.indexOf(x) > -1; }); }

/* ---------- state + URL (every view setting is serialized so any view can be shared) ---------- */
var CONFIG = window.CONFIG || { logos: "mono" };
var DEFW8 = { depth: 0.5, pedigree: 1, honors: 1, prod: 1 };
function defaults() {
  return { view: "school", school: "ohio-state", a: "ohio-state", b: "alabama", theme: "dark", logos: (CONFIG.logos === "official" ? "official" : "mono"), rule: "final", inc: false, embed: false,
    lead: { tab: "fantasy", stat: null }, week: "latest", pos: "ALL", team: "ALL", q: "", sort: { key: "ppr", dir: -1 }, lb: "impPer", lbDir: -1, w: Object.assign({}, DEFW8), notFound: false };
}
var S = defaults();
var charts = [];
var lastHash = "";
/* lone fragments like #main or #honors are not routes (the skip link must not 404) */
function isIgnorableHash(h) {
  var x = (h || "").replace(/^#/, "");
  if (!x) return false;
  if (x.charAt(0) === "/") return false;
  var path = x.split("?")[0].split("#")[0];
  var seg = path.split("/").filter(Boolean);
  var views = ["school", "compare", "leaderboard", "methodology"];
  return !seg.length || views.indexOf(seg[0]) === -1;
}
function parseHash() {
  var d = defaults(), h = location.hash.replace(/^#\/?/, ""), qs = {}, path = h;
  if (h.indexOf("?") > -1) { path = h.split("?")[0]; h.split("?")[1].split("&").forEach(function (kv) { if (!kv) return; var a = kv.split("="); qs[a[0]] = decodeURIComponent((a[1] || "").replace(/\+/g, " ")); }); }
  var seg = path.split("/").filter(Boolean);
  var views = ["school", "compare", "leaderboard", "methodology"];
  S.notFound = false;
  S.view = seg.length ? (views.indexOf(seg[0]) > -1 ? seg[0] : (S.notFound = true, "school")) : "school";
  if (S.view === "school" && seg[1]) { if (SCH[seg[1]]) S.school = seg[1]; else S.notFound = true; }
  if (S.view === "compare") { if (SCH[seg[1]]) S.a = seg[1]; else if (seg[1]) S.notFound = true; if (SCH[seg[2]]) S.b = seg[2]; else if (seg[2]) S.notFound = true; }
  S.theme = THEMES[qs.theme] ? qs.theme : d.theme;
  S.rule = RULES[qs.rule] ? qs.rule : d.rule;
  S.logos = (qs.logos === "official" || qs.logos === "mono") ? qs.logos : d.logos;
  S.inc = qs.inc === "1"; S.embed = qs.embed === "1";
  S.week = qs.wk === "season" ? "season" : (qs.wk && WEEKS.indexOf(+qs.wk) > -1 ? +qs.wk : "latest");
  S.pos = POS.indexOf(qs.pos) > -1 ? qs.pos : "ALL";
  S.team = qs.tm && D.nflTeams[qs.tm] ? qs.tm : "ALL";
  S.q = qs.q || "";
  if (qs.sort) { var sp = qs.sort.split("."); S.sort = { key: sp[0], dir: sp[1] === "a" ? 1 : -1 }; } else S.sort = d.sort;
  S.lead = { tab: qs.lt || "fantasy", stat: qs.ls || null };
  S.lb = qs.lb && LBM[qs.lb] ? qs.lb : d.lb; S.lbDir = qs.lbd === "a" ? 1 : -1;
  if (qs.w) { var ws = qs.w.split(",").map(Number); if (ws.length === 4 && ws.every(function (x) { return x >= 0 && x <= 3; })) S.w = { depth: ws[0], pedigree: ws[1], honors: ws[2], prod: ws[3] }; else S.w = Object.assign({}, DEFW8); }
  else S.w = Object.assign({}, DEFW8);
}
/* global prefs travel with every link; view state only with the current view */
function hashFor(view, args, withView) {
  var d = defaults(), q = [];
  if (S.theme !== d.theme) q.push("theme=" + S.theme);
  if (S.rule !== d.rule) q.push("rule=" + S.rule);
  if (S.logos !== d.logos) q.push("logos=" + S.logos);
  if (S.inc) q.push("inc=1");
  if (S.embed) q.push("embed=1");
  if (withView) {
    if (view === "school") {
      if (S.week !== "latest") q.push("wk=" + S.week);
      if (S.pos !== "ALL") q.push("pos=" + S.pos);
      if (S.team !== "ALL") q.push("tm=" + S.team);
      if (S.q) q.push("q=" + encodeURIComponent(S.q));
      if (S.sort.key !== d.sort.key || S.sort.dir !== d.sort.dir) q.push("sort=" + S.sort.key + "." + (S.sort.dir > 0 ? "a" : "d"));
      if (S.lead.tab !== "fantasy") q.push("lt=" + S.lead.tab);
      if (S.lead.stat) q.push("ls=" + S.lead.stat);
    }
    if (view === "leaderboard") {
      if (S.lb !== d.lb) q.push("lb=" + S.lb);
      if (S.lbDir > 0) q.push("lbd=a");
      if (["depth", "pedigree", "honors", "prod"].some(function (k) { return S.w[k] !== DEFW8[k]; })) q.push("w=" + [S.w.depth, S.w.pedigree, S.w.honors, S.w.prod].join(","));
    }
  }
  return "#/" + view + (args && args.length ? "/" + args.join("/") : "") + (q.length ? "?" + q.join("&") : "");
}
function curArgs() { return S.view === "school" ? [S.school] : S.view === "compare" ? [S.a, S.b] : []; }
/* write state to the address bar without triggering a re-render */
function writeUrl() {
  var h = hashFor(S.view, curArgs(), true);
  lastHash = h;
  if (location.hash !== h) history.replaceState(null, "", h);
  setMeta();
}
function go(view, args) { /* real navigation: new entry in history, scroll to top */
  S.view = view; if (view === "school") S.school = args[0]; if (view === "compare") { S.a = args[0]; S.b = args[1]; }
  var h = hashFor(view, args, true); lastHash = h; history.pushState(null, "", h); refresh({ top: true });
}
var NEUTRAL = {
  id: null, name: "Alumni Gridiron", short: "AG", mono: "AG",
  primary: "#C5CDD8", secondary: "#F4F7FC",
  onDark: "#C5CDD8", onDarkFg: "#10151C", onDarkText: "#E8EDF4",
  onDark2: "#F4F7FC", onDark2Fg: "#10151C",
  chart: "#C5CDD8", chartDark: "#C5CDD8"
};
function accentSchool() { return S.view === "school" ? SCH[S.school] : null; }
function chromeSchool() { if (S.view === "school") return SCH[S.school]; if (S.view === "compare") return SCH[S.a]; return null; }
function schoolTextAccent(sid) { var sc = SCH[sid]; return S.theme === "dark" ? (sc.onDarkText || sc.onDark) : sc.primary; }
function genericMark() { return '<span class="mono" style="background:#C5CDD8;color:#10151c;box-shadow:inset 0 0 0 3px #F4F7FC" aria-hidden="true">AG</span>'; }

function applyTheme() {
  var t = THEMES[S.theme], s = accentSchool() || NEUTRAL, mark = chromeSchool() || NEUTRAL, v = t.vars(s), root = document.documentElement;
  root.setAttribute("data-theme", S.theme); document.body.classList.toggle("embed", S.embed);
  ["--accent", "--accent-2", "--on-accent", "--on-accent-2", "--accent-text", "--link"].forEach(function (k) { root.style.removeProperty(k); });
  Object.keys(v).forEach(function (k) { root.style.setProperty(k, v[k]); });
  var fav = $("#favicon"); if (fav) fav.href = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" rx="2" fill="' + mark.primary + '"/><rect y="6" width="10" height="2" fill="' + mark.secondary + '"/></svg>');
}
function pageTitle() {
  if (S.notFound) return "Page not found";
  return S.view === "school" ? SCH[S.school].name + " alumni in the NFL" : S.view === "compare" ? SCH[S.a].name + " vs " + SCH[S.b].name + " alumni in the NFL" : S.view === "leaderboard" ? "School scoreboard: six schools' NFL alumni" : "How the numbers work";
}
function pageDesc() {
  if (S.view === "school") { var o = school(S.school); return o.n + " " + SCH[S.school].name + " alumni are on NFL rosters this season. Weekly stats, leaders and draft history, " + thruLabel(true).toLowerCase() + "."; }
  if (S.view === "compare") return "Per-player head-to-head of " + SCH[S.a].name + " and " + SCH[S.b].name + " alumni in the NFL this season.";
  return "How college football alumni are doing in the NFL this season: weekly stats, honors and fair per-player school comparisons.";
}
function setMeta() {
  var t = pageTitle() + " | Alumni Gridiron (placeholder)";
  document.title = t;
  var set = function (sel, attr, val) { var m = $(sel); if (m) m.setAttribute(attr, val); };
  set('meta[name="description"]', "content", pageDesc()); set('meta[property="og:title"]', "content", t); set('meta[property="og:description"]', "content", pageDesc());
  set('meta[name="twitter:title"]', "content", t); set('meta[name="twitter:description"]', "content", pageDesc());
}

/* ---------- shell: built once; header/bar/main/footer re-render in place, the Display dialog never does ---------- */
function buildShell() {
  document.getElementById("app").innerHTML =
    '<a class="skip" href="#main" id="skip">Skip to content</a>' +
    '<div id="chrome">' +
    '<header class="top" id="hdr"></header>' +
    '<div class="bar-controls" id="bar" role="region" aria-label="Page controls"></div>' +
    '</div>' +
    '<main id="main" tabindex="-1"></main>' +
    '<footer id="ftr"></footer>' +
    '<dialog id="dlg" aria-labelledby="dlgT"></dialog>' +
    '<div id="toast" class="toast" role="status" aria-live="polite"></div>';
  buildDialog();
}
function segBtns(attr, items, cur) {
  return items.map(function (x) { return '<button type="button" ' + attr + '="' + x[0] + '" class="' + (cur === x[0] ? "on" : "") + '" aria-pressed="' + (cur === x[0]) + '">' + (x[2] ? ic(x[2]) : "") + x[1] + "</button>"; }).join("");
}
function buildDialog() {
  var dl = $("#dlg");
  dl.innerHTML = '<div class="dlg-in"><div class="dlg-hd"><h2 id="dlgT">Display &amp; counting</h2><button type="button" class="icon-btn" id="dlgX" aria-label="Close">' + ic("x") + "</button></div>" +
    '<div class="dlg-sec" id="secRule"><h3>How we count alumni</h3><div class="seg seg-wide" role="group" aria-label="Counting rule">' + segBtns("data-rule", Object.keys(RULES).map(function (k) { return [k, RULES[k].label]; }), S.rule) + '</div><p class="hint" id="ruleDesc"></p></div>' +
    '<div class="dlg-sec" id="secWeeks"><h3>Season weeks</h3><div class="seg seg-wide" role="group" aria-label="Season weeks">' + segBtns("data-inc", [["0", "Complete weeks only"], ["1", "Include Week " + PARTIAL.join(", ") + " so far"]], S.inc ? "1" : "0") + '</div><p class="hint">' + (PARTIAL.length ? "Week " + PARTIAL.join(", ") + " has only " + D.meta.gamesByWeek[PARTIAL[0]] + " games so far, so including it favors schools whose alumni already played." : "All weeks are complete.") + "</p></div>" +
    '<div class="dlg-sec"><h3>Theme</h3><div class="seg seg-wide" role="group" aria-label="Theme">' + segBtns("data-theme-btn", Object.keys(THEMES).map(function (k) { return [k, THEMES[k].label, THEMES[k].icon]; }), S.theme) + "</div></div>" +
    '<div class="dlg-sec"><h3>Logos and photos</h3><div class="seg seg-wide" role="group" aria-label="Imagery">' + segBtns("data-logos", [["mono", "Monogram"], ["official", "Official"]], S.logos) + '</div><p class="hint">Monogram is the public default: original roundels, crests and logo-free helmets in school colors, plus player initials. Official is an optional preview of ESPN logos and NFL headshots (<code>?logos=official</code>).</p></div>' +
    '<div class="dlg-ft"><a href="#/methodology" id="dlgM">Full methodology</a><button type="button" class="btn" id="dlgOk">Done</button></div></div>';
  var close = function () { dl.close(); };
  $("#dlgX").onclick = close; $("#dlgOk").onclick = close;
  $("#dlgM").onclick = function (e) { e.preventDefault(); dl.close(); go("methodology", []); };
  dl.addEventListener("click", function (e) { if (e.target === dl) close(); });
  dl.addEventListener("close", function () { var b = $("#" + (dl.dataset.opener || "btnDisplay")); if (b) b.focus(); });
  $$("[data-rule]", dl).forEach(function (b) { b.onclick = function () { S.rule = b.getAttribute("data-rule"); refresh(); }; });
  $$("[data-inc]", dl).forEach(function (b) { b.onclick = function () { S.inc = b.getAttribute("data-inc") === "1"; refresh(); }; });
  $$("[data-theme-btn]", dl).forEach(function (b) { b.onclick = function () { S.theme = b.getAttribute("data-theme-btn"); refresh(); }; });
  $$("[data-logos]", dl).forEach(function (b) { b.onclick = function () { S.logos = b.getAttribute("data-logos"); refresh(); }; });
  var sk = $("#skip");
  if (sk && !sk.dataset.bound) {
    sk.dataset.bound = "1";
    sk.addEventListener("click", function (e) {
      e.preventDefault();
      var m = $("#main");
      if (!m) return;
      m.setAttribute("tabindex", "-1");
      m.focus({ preventScroll: false });
      try { m.scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" }); } catch (err) { m.scrollIntoView(); }
    });
  }
}
function syncDialog() {
  var dl = $("#dlg"); if (!dl) return;
  var set = function (attr, cur) { $$("[" + attr + "]", dl).forEach(function (b) { var on = b.getAttribute(attr) === cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); };
  set("data-rule", S.rule); set("data-inc", S.inc ? "1" : "0"); set("data-theme-btn", S.theme); set("data-logos", S.logos);
  $("#ruleDesc").textContent = RULES[S.rule].desc;
  $("#secWeeks").hidden = !PARTIAL.length;
}
function openDialog(section, opener) {
  var dl = $("#dlg"); dl.dataset.opener = opener || "btnDisplay";
  if (!dl.open) dl.showModal();
  var t = section ? $("#" + section + " button.on", dl) : $("button.on", dl); if (t) t.focus();
}
function renderHeader() {
  var s = chromeSchool();
  var navItems = [["school", "Dashboard", "chart-no-axes-column", [S.school]], ["compare", "Compare", "swords", [S.a, S.b]], ["leaderboard", "Scoreboard", "trophy", []], ["methodology", "Methodology", "book-open", []]];
  $("#hdr").innerHTML = '<div class="top-in">' +
    '<a class="brand" href="' + hashFor("school", [S.school]) + '" data-nav="school" data-fk="brand">' + (s ? schoolMark(s.id, "brand") : genericMark()) + '<b>Alumni Gridiron</b></a>' +
    '<nav class="nav" aria-label="Main">' + navItems.map(function (n) { return '<a href="' + hashFor(n[0], n[3]) + '" data-nav="' + n[0] + '" data-fk="nav-' + n[0] + '" class="' + (S.view === n[0] && !S.notFound ? "on" : "") + '"' + (S.view === n[0] && !S.notFound ? ' aria-current="page"' : "") + ">" + ic(n[2]) + "<span>" + n[1] + "</span></a>"; }).join("") + "</nav>" +
    (S.embed ? "" : '<div class="top-right">' +
      (S.view === "school" && !S.notFound ? '<button type="button" class="btn ghost hdr-btn" id="btnCard" data-fk="card" aria-label="Download share card">' + ic("download") + "<span>Download share card</span></button>" : "") +
      '<button type="button" class="btn ghost hdr-btn" id="btnShare" data-fk="share" aria-label="Copy link to this view">' + ic("link") + '<span>Copy link</span></button><button type="button" class="btn ghost hdr-btn" id="btnDisplay" data-fk="display" aria-haspopup="dialog" aria-label="Display and counting options">' + ic("sliders-horizontal") + "<span>Display</span></button></div>") +
    "</div>";
  $$("#hdr [data-nav]").forEach(function (a) { a.onclick = function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); var v = a.getAttribute("data-nav"); go(v, v === "school" ? [S.school] : v === "compare" ? [S.a, S.b] : []); }; });
  var bd = $("#btnDisplay"); if (bd) bd.onclick = function () { openDialog(null, "btnDisplay"); };
  var bs = $("#btnShare"); if (bs) bs.onclick = copyLink;
  var bc = $("#btnCard"); if (bc) bc.onclick = downloadShareCard;
}
function copyLink() {
  writeUrl();
  var url = location.href, done = function () { toast("Link copied. It opens this exact view, filters included."); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, function () { fallbackCopy(url); done(); });
  else { fallbackCopy(url); done(); }
}
function fallbackCopy(t) { var ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (e) {} ta.remove(); }
var toastT;
function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, 2600); }
function schoolOptions(cur, disabled) { return SIDS.map(function (id) { return '<option value="' + id + '"' + (id === cur ? " selected" : "") + (id === disabled ? " disabled" : "") + ">" + SCH[id].name + (id === disabled ? " (picked)" : "") + "</option>"; }).join(""); }
function renderBar() {
  var b = $("#bar"), h = '<div class="bar-in">';
  if (S.view === "school") h += '<label class="f f-inline"><span>School</span><select id="selSchool" data-fk="selSchool">' + schoolOptions(S.school) + "</select></label>";
  if (S.view === "compare") h += '<label class="f f-inline"><span>School A</span><select id="selA" data-fk="selA">' + schoolOptions(S.a, S.b) + '</select></label><button type="button" class="btn ghost" id="swap" data-fk="swap" aria-label="Swap schools A and B">' + ic("arrow-right-left") + '<span class="hide-sm">Swap</span></button><label class="f f-inline"><span>School B</span><select id="selB" data-fk="selB">' + schoolOptions(S.b, S.a) + "</select></label>";
  if (S.view !== "methodology") h += '<div class="chips-ctx"><button type="button" class="ctx-chip" id="chipRule" data-fk="chipRule" aria-haspopup="dialog" title="' + esc(RULES[S.rule].desc) + '">' + ic("users") + "<span>Counting: <b>" + RULES[S.rule].label + "</b></span></button>" +
    '<button type="button" class="ctx-chip' + (S.inc ? " warn" : "") + '" id="chipWeeks" data-fk="chipWeeks" aria-haspopup="dialog">' + ic("calendar-days") + "<span>" + esc(thruLabel(true)) + "</span></button></div>";
  else h += '<div class="hint">Season ' + D.meta.season + ", " + esc(thruLabel().toLowerCase()) + ". Data: nflverse (CC-BY 4.0).</div>";
  b.innerHTML = h + "</div>";
  b.hidden = S.embed;
  function bind(sel, fn) { var e = $(sel); if (e) e.onchange = function () { fn(e.value); }; }
  bind("#selSchool", function (v) { S.school = v; S.team = "ALL"; S.pos = "ALL"; S.q = ""; S.lead = { tab: S.lead.tab, stat: S.lead.stat }; refresh(); });
  bind("#selA", function (v) { S.a = v; refresh(); });
  bind("#selB", function (v) { S.b = v; refresh(); });
  var sw = $("#swap"); if (sw) sw.onclick = function () { var t = S.a; S.a = S.b; S.b = t; refresh(); };
  var cr = $("#chipRule"); if (cr) cr.onclick = function () { openDialog("secRule", "chipRule"); };
  var cw = $("#chipWeeks"); if (cw) cw.onclick = function () { openDialog("secWeeks", "chipWeeks"); };
}
function renderFooter() {
  $("#ftr").innerHTML = '<div class="ft-col"><h2>Data</h2><p><a href="https://github.com/nflverse/nflverse-data" target="_blank" rel="noopener">nflverse</a> (CC-BY 4.0). Season ' + D.meta.season + ", " + esc(thruLabel().toLowerCase()) + ". Updated " + esc(D.meta.built) + ' (America/New_York). <a href="' + hashFor("methodology", []) + '">How the numbers work</a></p></div>' +
    '<div class="ft-col"><h2>Credits</h2><p>Icons: Lucide (ISC). Charts: Apache ECharts. Fonts: Inter and Barlow Condensed (OFL).</p></div>' +
    '<div class="ft-col"><h2>Disclaimer</h2><p>Unofficial fan mockup; "Alumni Gridiron" is a placeholder name. Not affiliated with any school, the NCAA or the NFL. ' + (useOfficial() ? "Logos and headshots belong to their owners and are hotlinked for private hobby use. " : "") + "No salary data.</p></div>" +
    '<p class="ft-legal">Fan-made. Not affiliated with any school, conference, or the NFL. Stats: nflverse (CC-BY 4.0).</p>';
}

/* ---------- chart helpers: ECharts is lazy-loaded after first paint so the first payload stays under 1 MB ---------- */
var echartsQ = [], echartsRequested = false;
function withEcharts(fn) {
  if (window.echarts) { fn(); return; }
  echartsQ.push(fn);
  if (echartsRequested) return;
  echartsRequested = true;
  var s = document.createElement("script");
  s.src = "assets/vendor/echarts.min.js";
  s.async = true;
  s.onload = function () {
    var q = echartsQ.slice(); echartsQ = [];
    q.forEach(function (f) { try { f(); } catch (err) {} });
  };
  document.head.appendChild(s);
}
function attachChartAlt(el, alt) {
  if (!alt) return;
  el.setAttribute("role", "img"); el.setAttribute("aria-label", alt.label);
  var prev = el.nextElementSibling; if (prev && prev.classList.contains("chart-alt")) prev.remove();
  var t = document.createElement("div"); t.className = "sr-only chart-alt";
  t.innerHTML = "<table><caption>" + esc(alt.caption || alt.label) + "</caption><thead><tr>" + alt.head.map(function (h) { return '<th scope="col">' + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
    alt.rows.map(function (r) { return "<tr>" + r.map(function (v, i) { return i ? "<td>" + esc(v) + "</td>" : '<th scope="row">' + esc(v) + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
  el.parentNode.insertBefore(t, el.nextSibling);
}
var chartMemory = {};
function seedOption(prev, next) {
  if (!prev || !prev.series || !next.series || prev.series.length !== next.series.length) return null;
  var i, a, b;
  for (i = 0; i < next.series.length; i++) {
    a = prev.series[i]; b = next.series[i];
    if (!a || !b || a.type !== b.type || !a.data || !b.data || a.data.length !== b.data.length) return null;
  }
  var seed = {};
  Object.keys(next).forEach(function (k) { seed[k] = next[k]; });
  seed.animation = false;
  seed.series = next.series.map(function (s, n) {
    var p = prev.series[n], copy = {};
    Object.keys(s).forEach(function (k) { copy[k] = s[k]; });
    copy.data = p.data;
    if (p.lineStyle) copy.lineStyle = p.lineStyle;
    if (p.itemStyle) copy.itemStyle = p.itemStyle;
    if (p.areaStyle) copy.areaStyle = p.areaStyle;
    return copy;
  });
  return seed;
}
function mkChart(el, opt, alt) {
  attachChartAlt(el, alt);
  var id = el.id || "";
  opt.textStyle = Object.assign({ color: css("--muted"), fontFamily: getComputedStyle(document.body).fontFamily }, opt.textStyle || {});
  var dur = REDUCED ? 0 : 680;
  opt.animation = !REDUCED;
  opt.animationDuration = dur;
  opt.animationDurationUpdate = dur;
  opt.animationEasing = "cubicOut";
  opt.animationEasingUpdate = "cubicOut";
  if (opt.series) opt.series.forEach(function (s, i) { if (!s.id) s.id = (s.type || "s") + i; });
  var prev = chartMemory[id];
  chartMemory[id] = opt;
  withEcharts(function () {
    if (!el.isConnected || !window.echarts) return;
    el.classList.remove("chart-pending");
    var c = echarts.getInstanceByDom(el);
    if (!c) {
      c = echarts.init(el, null, { renderer: "svg" });
      var seed = !REDUCED && seedOption(prev, opt);
      if (seed) {
        c.setOption(seed);
        requestAnimationFrame(function () { if (el.isConnected) c.setOption(opt); });
      } else c.setOption(opt);
    } else c.setOption(opt);
    if (charts.indexOf(c) < 0) charts.push(c);
  });
}
function axisCommon() { return { axisLine: { lineStyle: { color: css("--chart-grid") } }, axisTick: { show: false }, axisLabel: { color: css("--muted") }, splitLine: { lineStyle: { color: css("--chart-grid") } } }; }
function disposeCharts() { charts.forEach(function (c) { try { c.dispose(); } catch (e) {} }); charts = []; }
var tickFrom = {};
function markSoftIn() {
  var main = $("#main");
  if (!main || REDUCED) return;
  main.classList.remove("is-in");
  void main.offsetWidth;
  main.classList.add("is-in");
}
function runMotion(root) {
  if (!root) return;
  $$(".num-tick", root).forEach(function (el) {
    var to = parseFloat(el.getAttribute("data-to"));
    if (!isFinite(to)) return;
    var key = el.getAttribute("data-k") || "", dec = +el.getAttribute("data-dec") || 0;
    var from = Object.prototype.hasOwnProperty.call(tickFrom, key) ? tickFrom[key] : 0;
    tickFrom[key] = to;
    if (REDUCED || from === to) { el.textContent = fmt(to, dec); return; }
    var t0 = performance.now(), dur = 900;
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e, dec);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = fmt(to, dec);
    })(t0);
  });
  var aotw = $(".aotw", root);
  if (aotw && !REDUCED) {
    aotw.classList.remove("is-shining");
    void aotw.offsetWidth;
    aotw.classList.add("is-shining");
  }
}
window.addEventListener("resize", function () { charts.forEach(function (c) { c.resize(); }); });

/* ---------- School dashboard ---------- */
function weekVal() { return S.week === "latest" ? DEFW : S.week; }
function liveBadge(w) { return isPartial(w) ? ' <span class="badge-live">' + ic("radio") + "In progress</span>" : ""; }
function viewSchool() {
  var sid = S.school, s = SCH[sid], o = school(sid), el = $("#main");
  var rTot = rankOf(sid, function (x) { return x.tot.ppr; }), rPer = rankOf(sid, function (x) { return x.rate.pprPer; });
  var takeaway = "<b>" + o.n + "</b> " + esc(s.name) + " alumni are on NFL rosters this season. " + thruLabel(true) + ", they rank <b>#" + rTot + " of the six schools</b> in total fantasy points and <b>#" + rPer + " per player</b>, with " + o.tot.td + " touchdowns. " + o.r1 + " of them were first-round picks.";
  var h = '<section class="hero" aria-labelledby="pgT">' + schoolHelmet(sid, 168, true) + '<div class="hero-txt"><h1 id="pgT">' + esc(s.name) + '</h1><p class="takeaway">' + takeaway + "</p></div>" +
    '<div class="meta"><span class="wk-pill">' + ic("calendar-days") + esc(thruLabel()) + '</span><span class="upd">Updated ' + esc(D.meta.built) + "</span></div></section>";
  h += '<div class="tiles" role="list">' +
    tile("users", "In the league now", numTick("school:n", o.n, 0), statusLine(o)) +
    tile("zap", "Fantasy points (PPR)", numTick("school:ppr", o.tot.ppr, 0), "#" + rTot + " of 6 schools &middot; " + fmt(o.rate.pprPer, 1) + " per player (#" + rPer + ")") +
    tile("target", "Touchdowns", numTick("school:td", o.tot.td, 0), o.tot.ptd + " passing &middot; " + o.tot.rtd + " rushing &middot; " + o.tot.rectd + " receiving") +
    tile("medal", "First-round picks", numTick("school:r1", o.r1, 0), o.top10 + " top-10 &middot; " + o.drafted + " drafted in all &middot; " + o.udfa + " undrafted") +
    tile("star", "Pro Bowls / All-Pros", numTick("school:pb", o.pb, 0) + ' <span class="slash">/</span> ' + numTick("school:ap", o.ap, 0), 'Career selections, drafted players only. <a href="' + hashFor("methodology", []) + '#honors">Why?</a>') +
    "</div>";
  h += '<div class="sec sec-lead grid g-main"><div class="card" id="aotwCard"></div><div class="card"><div class="hd"><h2>' + ic("layers") + ' Alumni by position</h2></div><div id="chPos" class="chart"></div><div class="hint">Players in the league now, by nflverse position group. K/P/LS = kickers, punters and long snappers.</div></div></div>';
  h += '<section class="sec" aria-labelledby="hTbl"><h2 class="title" id="hTbl">' + ic("filter") + ' Weekly stats</h2><div class="card"><div class="filters" id="filters"></div><div id="tbl"></div></div></section>';
  h += '<section class="sec" aria-labelledby="hLead"><h2 class="title" id="hLead">' + ic("trending-up") + ' Season leaders <span class="small muted">' + esc(thruLabel(true)) + '</span></h2><div class="card lb" id="leaders"></div></section>';
  h += '<section class="sec" aria-labelledby="hDraft"><h2 class="title" id="hDraft">' + ic("medal") + ' Draft capital</h2><div class="grid g2"><div class="card"><div class="hd"><h2>Current alumni by draft round</h2></div><div id="chRound" class="chart short"></div><div class="hint">Round each player in the league now was drafted in. Follows the counting rule.</div></div>' +
    '<div class="card"><div class="hd"><h2>Drafted from ' + esc(s.name) + ' by year <span class="muted small">all picks, any status</span></h2></div><div id="chDraft" class="chart short"></div><div class="hint">Every player drafted out of the school since 2010, whether or not he is still in the league. Does not change with the counting rule. The ' + D.meta.season + ' class is the newest.</div></div></div></section>';
  h += '<section class="sec" aria-labelledby="hFp"><h2 class="title" id="hFp">' + ic("zap") + ' Fantasy points, six schools</h2><div class="grid g2"><div class="card"><div class="hd"><h2>PPR points per player</h2></div><div id="chFp" class="chart"></div><div class="hint">Season PPR points divided by alumni in the league, ' + esc(thruLabel(true).toLowerCase()) + '. Totals are in the labels.</div></div><div class="card"><div class="hd"><h2>Weekly PPR points</h2></div><div id="chFpWk" class="chart"></div><div class="hint">' + esc(s.name) + " against the average of the other five schools. " + partialNote() + "</div></div></div></section>";
  el.innerHTML = h;
  renderAotw(); renderFilters(); renderTable(); renderLeaders();
  /* charts */
  var accent = accentColor(), ctx = css("--chart-ctx"), txt = css("--text");
  var posRev = POS.slice().reverse();
  mkChart($("#chPos"), { grid: { left: 52, right: 30, top: 8, bottom: 22 }, xAxis: Object.assign({ type: "value", minInterval: 1 }, axisCommon()), yAxis: { type: "category", data: posRev.map(posLabel), axisLabel: { color: txt, fontWeight: 600 }, axisLine: { show: false }, axisTick: { show: false } },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    series: [{ type: "bar", data: posRev.map(function (g) { return o.pos[g] || 0; }), itemStyle: { color: accent, borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", color: txt, fontWeight: 600 } }] },
    { label: "Bar chart of " + s.name + " alumni in the league by position. Largest group: " + POS.slice().sort(function (a, b) { return (o.pos[b] || 0) - (o.pos[a] || 0); })[0] + ".", head: ["Position", "Players"], rows: POS.map(function (g) { return [posLabel(g), o.pos[g] || 0]; }) });
  var rl = ["Undrafted", "Rd 1", "Rd 2", "Rd 3", "Rd 4", "Rd 5", "Rd 6", "Rd 7"];
  mkChart($("#chRound"), { grid: { left: 30, right: 10, top: 18, bottom: 24 }, xAxis: Object.assign({ type: "category", data: rl }, axisCommon(), { axisLabel: { color: css("--muted"), interval: 0, fontSize: 11 } }), yAxis: Object.assign({ type: "value", minInterval: 1 }, axisCommon()), tooltip: { trigger: "axis" },
    series: [{ type: "bar", data: o.rounds.map(function (v) { return { value: v, itemStyle: { color: accent, borderRadius: [4, 4, 0, 0] } }; }), label: { show: true, position: "top", color: txt } }] },
    { label: s.name + " alumni in the league by draft round: " + o.r1 + " first-round picks, " + o.udfa + " undrafted.", head: ["Draft round", "Players"], rows: rl.map(function (l, i) { return [l, o.rounds[i]]; }) });
  var dh = D.draftHist[sid], yrs = Object.keys(dh).map(Number).sort();
  mkChart($("#chDraft"), { grid: { left: 30, right: 10, top: 30, bottom: 24 }, legend: { top: 0, textStyle: { color: css("--muted") } }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: Object.assign({ type: "category", data: yrs }, axisCommon()), yAxis: Object.assign({ type: "value", minInterval: 1 }, axisCommon()),
    series: [{ name: "Round 1", type: "bar", stack: "d", data: yrs.map(function (y) { return dh[y][1]; }), itemStyle: { color: accent } },
             { name: "Rounds 2 to 7", type: "bar", stack: "d", data: yrs.map(function (y) { return dh[y][0] - dh[y][1]; }), itemStyle: { color: ctx } }] },
    { label: "Stacked bars of players drafted from " + s.name + " each year since " + yrs[0] + ", split into first round and later rounds.", head: ["Draft year", "Round 1", "Rounds 2 to 7", "Total"], rows: yrs.map(function (y) { return [y, dh[y][1], dh[y][0] - dh[y][1], dh[y][0]]; }) });
  var fs = SIDS.map(function (id) { var x = school(id); return [id, x.rate.pprPer, x.tot.ppr]; }).sort(function (a, b) { return a[1] - b[1]; });
  mkChart($("#chFp"), { grid: { left: 92, right: 92, top: 8, bottom: 22 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, xAxis: Object.assign({ type: "value" }, axisCommon()),
    yAxis: { type: "category", data: fs.map(function (r) { return SCH[r[0]].name; }), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: txt, fontWeight: 600 } },
    series: [{ type: "bar", data: fs.map(function (r) { return { value: Math.round(r[1] * 10) / 10, total: r[2], itemStyle: { color: r[0] === sid ? accent : ctx, borderRadius: [0, 4, 4, 0] } }; }),
      label: { show: true, position: "right", color: txt, formatter: function (p) { return fmt(p.value, 1) + "  (" + fmt(p.data.total, 0) + " total)"; } } }] },
    { label: "Fantasy points per player for the six schools. " + s.name + " ranks #" + rPer + " per player and #" + rTot + " in total.", head: ["School", "PPR per player", "PPR total"], rows: fs.slice().reverse().map(function (r) { return [SCH[r[0]].name, fmt(r[1], 1), fmt(r[2], 0)]; }) });
  var others = SIDS.filter(function (id) { return id !== sid; });
  var mine = CWEEKS.map(function (w) { return Math.round((o.wk[w] || { ppr: 0 }).ppr * 10) / 10; });
  var avg = CWEEKS.map(function (w) { return Math.round(others.reduce(function (a, id) { return a + ((school(id).wk[w] || { ppr: 0 }).ppr); }, 0) / others.length * 10) / 10; });
  mkChart($("#chFpWk"), { grid: { left: 40, right: 64, top: 34, bottom: 24 }, legend: { top: 0, textStyle: { color: css("--muted") }, itemWidth: 18 }, tooltip: { trigger: "axis" },
    xAxis: Object.assign({ type: "category", data: CWEEKS.map(function (w) { return "W" + w; }), boundaryGap: false }, axisCommon()), yAxis: Object.assign({ type: "value" }, axisCommon()),
    series: [{ name: s.short, type: "line", smooth: false, symbol: "circle", symbolSize: 7, lineStyle: { width: 3, color: accent }, itemStyle: { color: accent }, areaStyle: { color: accent, opacity: 0.14 }, z: 5, data: mine, endLabel: { show: true, formatter: s.short, color: txt, fontWeight: 600 } },
             { name: "Other five (avg)", type: "line", smooth: false, symbol: "rect", symbolSize: 5, lineStyle: { width: 2, type: "dashed", color: ctx }, itemStyle: { color: ctx }, data: avg }] },
    { label: "Line chart of weekly PPR points for " + s.name + " compared with the average of the other five schools, weeks " + CWEEKS[0] + " to " + LASTC + ".", head: ["Week", s.name, "Other five, average"], rows: CWEEKS.map(function (w, i) { return ["Week " + w, mine[i], avg[i]]; }) });
}
function numTick(key, value, dec) {
  var d = dec == null ? 0 : dec, text = fmt(value, d);
  return '<span class="num-tick" data-k="' + esc(key) + '" data-to="' + value + '" data-dec="' + d + '" aria-label="' + esc(text) + '">' + text + "</span>";
}
function tile(icon, label, num, sub) { return '<div class="tile" role="listitem"><div class="lab">' + ic(icon) + label + '</div><div class="num">' + num + '</div><div class="sub">' + sub + "</div></div>"; }

function renderAotw() {
  var sid = S.school, o = school(sid), wk = weekVal(), isSeason = S.week === "season";
  var arr = o.live.map(function (p) { var r = seasonOf(p, isSeason ? "season" : wk); return r ? { p: p, r: r } : null; }).filter(Boolean).sort(function (a, b) { return b.r.imp - a.r.imp; });
  var el = $("#aotwCard");
  var hd = '<div class="hd"><h2>' + ic("award") + " Alumni of the " + (isSeason ? "Season" : "Week " + wk) + (isSeason ? "" : liveBadge(wk)) + '</h2><span class="hint">ranked by Impact points</span></div>';
  if (!arr.length) { el.innerHTML = hd + '<div class="empty">No alumni stats for this selection.</div>'; return; }
  var top = arr[0], p = top.p;
  el.innerHTML = hd +
    '<div class="aotw">' + schoolCrest(sid, 76, true) + face(p, sid, "lg") + '<div class="aotw-who"><h3>' + esc(dispName(p)) + '</h3><div class="muted">' + esc(p.pos) + ' &middot; <span class="tm">' + nflMark(top.r.tm) + " " + esc(top.r.tm) + "</span>" + (isSeason ? " &middot; " + top.r.gp + " games" : " vs " + esc(top.r.opp)) + '</div><div class="aotw-line">' + esc(statLine(top.r)) + "</div></div>" +
    '<div class="big">' + numTick("school:aotw", top.r.imp, 1) + '<small>Impact points</small></div><span class="shine" aria-hidden="true"></span></div>' +
    '<ol class="runners" start="2">' + arr.slice(1, 5).map(function (x, i) { return '<li class="runner"><span class="muted small rk">' + (i + 2) + "</span>" + face(x.p, sid, "sm") + '<div class="who"><b>' + esc(dispName(x.p)) + '</b> <span class="pill pos">' + esc(x.p.pos) + '</span> <span class="muted small tm">' + nflMark(x.r.tm) + " " + esc(x.r.tm) + '</span><div class="hint">' + esc(statLine(x.r)) + '</div></div><span class="v">' + fmt(x.r.imp, 1) + "</span></li>"; }).join("") + "</ol>" +
    '<p class="hint note">Impact points = fantasy points (PPR) + defense and kicking points, so defenders and kickers can compete. A fan-made scale, not an official stat. <a href="' + hashFor("methodology", []) + '#impact">Formula</a></p>';
}

function renderFilters() {
  var o = school(S.school), teams = {}; o.live.forEach(function (p) { (ST[p.id] || []).forEach(function (r) { teams[r.tm] = 1; }); teams[p.tm] = 1; });
  var tl = Object.keys(teams).filter(Boolean).sort();
  $("#filters").innerHTML =
    '<label class="f">View<select id="fWeek"><option value="latest"' + (S.week === "latest" ? " selected" : "") + ">Latest complete (Week " + DEFW + ")</option>" + WEEKS.slice().reverse().map(function (w) { return '<option value="' + w + '"' + (S.week === w ? " selected" : "") + ">" + weekLabel(w) + "</option>"; }).join("") + '<option value="season"' + (S.week === "season" ? " selected" : "") + ">Season totals (" + esc(thruLabel(true).toLowerCase()) + ")</option></select></label>" +
    '<label class="f">Position<select id="fPos"><option value="ALL">All positions</option>' + POS.map(function (g) { return '<option value="' + g + '"' + (S.pos === g ? " selected" : "") + ">" + posLabel(g) + "</option>"; }).join("") + "</select></label>" +
    '<label class="f">NFL team<select id="fTeam"><option value="ALL">All teams</option>' + tl.map(function (t) { return '<option' + (S.team === t ? " selected" : "") + ">" + t + "</option>"; }).join("") + "</select></label>" +
    '<label class="f">Search player<input type="search" id="fQ" placeholder="e.g. Stroud or Mike Hall" value="' + esc(S.q) + '" autocomplete="off"></label>';
  $("#fWeek").onchange = function (e) { var v = e.target.value; S.week = v === "latest" || v === "season" ? v : +v; renderAotw(); renderTable(); writeUrl(); runMotion($("#aotwCard")); };
  $("#fPos").onchange = function (e) { S.pos = e.target.value; renderTable(); writeUrl(); };
  $("#fTeam").onchange = function (e) { S.team = e.target.value; renderTable(); writeUrl(); };
  $("#fQ").oninput = function (e) { S.q = e.target.value; renderTable(); writeUrl(); };
}
var TCOLS_TXT = { n: 1, pos: 1, tm: 1, opp: 1 };
function colCls(c) {
  var cls = [];
  if (c[2]) cls.push("num");
  if (c[4]) cls.push(c[4]);
  return cls.length ? ' class="' + cls.join(" ") + '"' : "";
}
function sortHead(cols, cur, dir, prefix) {
  return cols.map(function (c) {
    var k = c[0], sortable = c[3] !== false, on = cur === k;
    if (!sortable) return '<th scope="col"' + colCls(c) + ">" + c[1] + "</th>";
    return '<th scope="col"' + colCls(c) + ' aria-sort="' + (on ? (dir < 0 ? "descending" : "ascending") : "none") + '"' + (c[5] ? ' title="' + esc(c[5]) + '"' : "") + '><button type="button" class="sort" data-k="' + k + '" data-fk="' + prefix + k + '">' + c[1] + '<span class="arr" aria-hidden="true">' + (on ? ic(dir < 0 ? "arrow-down" : "arrow-up") : ic("chevrons-up-down")) + "</span></button></th>";
  }).join("");
}
function renderTable() {
  var o = school(S.school), isSeason = S.week === "season", wk = weekVal();
  var rows = o.live.map(function (p) { var r = seasonOf(p, isSeason ? "season" : wk); return r ? { p: p, r: r } : null; }).filter(Boolean)
    .filter(function (x) { return (S.pos === "ALL" || x.p.pg === S.pos) && (S.team === "ALL" || x.r.tm === S.team) && matchQ(x.p, S.q); });
  var key = S.sort.key, dir = S.sort.dir;
  var val = function (x) { return key === "n" ? dispName(x.p) : key === "pos" ? x.p.pg : key === "tm" ? x.r.tm : key === "opp" ? x.r.opp : x.r[key]; };
  rows.sort(function (a, b) { var va = val(a), vb = val(b); return ((typeof va === "string" ? va.localeCompare(vb) : (va || 0) - (vb || 0)) * dir) || (b.r.imp - a.r.imp); });
  var cols = [["n", "Player"], ["pos", "Pos"], ["tm", "Team"]].concat(isSeason ? [["gp", "GP", 1, true, "col-hide-sm", "Games played"]] : [["opp", "Opp", 0, true, "col-hide-sm"]])
    .concat([["line", "Stat line", 0, false, "col-hide-sm"], ["sn", "Snaps", 1, true, "col-hide-md", "Offense + defense + special-teams snaps"], ["ppr", "Fantasy (PPR)", 1, true, "", "Standard PPR fantasy points from offense"], ["dk", "Def &amp; kick", 1, true, "col-hide-sm", "Defense and kicking points (see Methodology)"], ["imp", "Impact", 1, true, "col-hide-md", "Fantasy (PPR) + Def & kick"]]);
  var dash = '<span class="muted" aria-label="none">&ndash;</span>';
  var body = rows.map(function (x) {
    var p = x.p, r = x.r, multi = (p.col || "").indexOf(";") > -1;
    return "<tr><th scope='row'><span class='pname'>" + face(p, S.school, "sm") + "<span>" + esc(dispName(p)) + "</span></span>" + (multi ? "<div class='hint sub-col'>" + esc(p.col) + "</div>" : "") + "</th><td><span class='pill pos'>" + esc(p.pos) + "</span></td><td><span class='tm'>" + nflMark(r.tm) + " " + esc(r.tm) + "</span></td><td class='" + (isSeason ? "num " : "") + "col-hide-sm'>" + (isSeason ? r.gp : esc(r.opp)) + "</td><td class='line col-hide-sm'>" + esc(statLine(r)) + "</td><td class='num col-hide-md'>" + (r.sn ? fmt(r.sn) : dash) + "</td><td class='num'>" + (hasOff(r) ? fmt(r.ppr, 1) : dash) + "</td><td class='num col-hide-sm'>" + (hasDK(r) ? fmt(r.dk, 1) : dash) + "</td><td class='num col-hide-md'><b>" + fmt(r.imp, 1) + "</b></td></tr>";
  }).join("");
  var scope = isSeason ? "this season (" + thruLabel(true).toLowerCase() + ")" : "in Week " + wk;
  var note = S.pos === "OL" ? '<p class="hint callout-sm">' + ic("info") + " Offensive linemen have no box-score stats, so their snaps are shown instead.</p>" : "";
  var empty = "";
  if (!body) {
    var weekHits = [];
    if (S.q && !isSeason) {
      weekHits = o.live.filter(function (p) { return matchQ(p, S.q) && (S.pos === "ALL" || p.pg === S.pos) && (S.team === "ALL" || p.tm === S.team); });
    }
    if (weekHits.length) {
      empty = "No one in this view recorded a stat in Week " + wk + ". " + (weekHits.length === 1 ? "They may be on bye." : "They may be on bye.") + " Try Season totals.";
    } else {
      empty = "No alumni match these filters." + (S.q ? " Try a last name only." : "");
    }
  }
  $("#tbl").innerHTML = '<div class="tbl-meta"><p class="hint" aria-live="polite">' + rows.length + " " + plural(rows.length, "alumnus", "alumni") + " played " + scope + (!isSeason && isPartial(wk) ? ' <span class="badge-live">' + ic("radio") + "Week in progress</span>" : "") + '.</p><p class="hint">Impact = Fantasy (PPR) + Def &amp; kick. A dash means no stats of that kind.</p></div>' + note +
    '<div class="tbl-shell"><div class="tbl-wrap" tabindex="0" role="region" aria-label="Weekly stats table"><table class="data"><caption class="sr-only">' + esc(SCH[S.school].name) + " alumni stats " + esc(scope) + "</caption><thead><tr>" + sortHead(cols, key, dir, "ts-") + "</tr></thead><tbody>" + (body || "<tr><td colspan='9' class='empty'>" + empty + "</td></tr>") + "</tbody></table></div><p class='scroll-hint'>Scroll sideways for more columns</p></div>";
  $$("#tbl button.sort").forEach(function (b) {
    b.onclick = function () { var k = b.getAttribute("data-k"); if (S.sort.key === k) S.sort.dir *= -1; else S.sort = { key: k, dir: TCOLS_TXT[k] ? 1 : -1 }; renderTable(); writeUrl(); var n = $('#tbl [data-fk="ts-' + k + '"]'); if (n) n.focus(); };
  });
  scrollCue($("#tbl .tbl-wrap"));
}
/* visible edge fade + hint when a table can scroll sideways */
function scrollCue(w) {
  if (!w) return;
  var shell = w.closest ? (w.closest(".tbl-shell") || w) : w;
  var upd = function () {
    var more = w.scrollWidth - w.clientWidth > 2;
    shell.classList.toggle("can-scroll", more);
    shell.classList.toggle("at-end", w.scrollLeft + w.clientWidth >= w.scrollWidth - 2);
  };
  w.onscroll = upd; upd(); setTimeout(upd, 60); setTimeout(upd, 300);
}

/* ---------- Season leaders: tabs -> stat chips -> #1 hero + ranked 2-5 with share-of-leader bars ---------- */
var LEAD_TABS = [
  { id: "fantasy", label: "Fantasy", stats: [["ppr", "PPR points", "pts", 1], ["imp", "Impact points", "pts", 1]] },
  { id: "passing", label: "Passing", stats: [["pyd", "Passing yards", "yds", 0], ["ptd", "Passing TDs", "TD", 0]] },
  { id: "rushing", label: "Rushing", stats: [["ryd", "Rushing yards", "yds", 0], ["rtd", "Rushing TDs", "TD", 0], ["car", "Carries", "car", 0]] },
  { id: "receiving", label: "Receiving", stats: [["recyd", "Receiving yards", "yds", 0], ["rec", "Receptions", "rec", 0], ["rectd", "Receiving TDs", "TD", 0]] },
  { id: "defense", label: "Defense", stats: [["tk", "Tackles", "tkl", 0], ["sk", "Sacks", "sk", 1], ["dint", "Interceptions", "INT", 0], ["pd", "Passes defended", "PD", 0]] },
  { id: "snaps", label: "Snaps", stats: [["osn", "Offensive snaps", "snaps", 0], ["dsn", "Defensive snaps", "snaps", 0], ["ssn", "Special-teams snaps", "snaps", 0]] }
];
function leadCtx(k, r) {
  var per = function (a, b, d) { return b ? fmt(a / b, d) : "-"; };
  switch (k) {
    case "ppr": return r.gp + " games, " + per(r.ppr, r.gp, 1) + " per game";
    case "imp": return r.gp + " games, " + per(r.imp, r.gp, 1) + " per game";
    case "pyd": return fmt(r.cmp) + "/" + fmt(r.att) + " passing, " + r.ptd + " TD, " + r.int + " INT";
    case "ptd": return fmt(r.pyd) + " yds, " + r.int + " INT, " + r.gp + " games";
    case "ryd": return r.car + " carries, " + per(r.ryd, r.car, 1) + " per carry, " + r.rtd + " TD";
    case "rtd": return r.car + " carries, " + fmt(r.ryd) + " yds";
    case "car": return fmt(r.ryd) + " yds, " + per(r.ryd, r.car, 1) + " per carry";
    case "recyd": return r.rec + " rec on " + r.tgt + " targets, " + r.rectd + " TD";
    case "rec": return fmt(r.recyd) + " yds, " + r.tgt + " targets";
    case "rectd": return r.rec + " rec, " + fmt(r.recyd) + " yds";
    case "tk": return r.tks + " solo, " + r.tka + " assisted, " + r.tfl + " TFL";
    case "sk": return r.tk + " tackles, " + r.ff + " forced fumbles";
    case "dint": return r.pd + " passes defended, " + r.tk + " tackles";
    case "pd": return r.dint + " INT, " + r.tk + " tackles";
    case "osn": case "dsn": case "ssn": return r.gp + " games, " + per(r[k], r.gp, 0) + " per game";
  }
  return r.gp + " games";
}
function leadSel() {
  var t = LEAD_TABS.filter(function (x) { return x.id === S.lead.tab; })[0] || LEAD_TABS[0];
  var st = t.stats.filter(function (x) { return x[0] === S.lead.stat; })[0] || t.stats[0];
  return { tab: t, stat: st };
}
function renderLeaders() {
  var host = $("#leaders"); if (!host) return;
  var sel = leadSel(), t = sel.tab, st = sel.stat, k = st[0], dec = st[3], sid = S.school, o = school(sid);
  var all = o.live.map(function (p) { var r = seasonOf(p, "season"); return r ? { p: p, r: r } : null; }).filter(Boolean)
    .filter(function (x) { return x.r[k] > 0; }).sort(function (a, b) { return b.r[k] - a.r[k] || b.r.imp - a.r.imp; });
  var rows = all.slice(0, 5);
  var tabs = '<div class="tabs" role="tablist" aria-label="Stat group">' + LEAD_TABS.map(function (x) {
    var on = x.id === t.id;
    return '<button type="button" class="tab" role="tab" id="ltab-' + x.id + '" data-tab="' + x.id + '" aria-selected="' + on + '" aria-controls="lpanel" tabindex="' + (on ? 0 : -1) + '">' + x.label + "</button>";
  }).join("") + "</div>";
  var chips = '<div class="chips" role="group" aria-label="Stat">' + t.stats.map(function (x) {
    return '<button type="button" class="chip" data-stat="' + x[0] + '" aria-pressed="' + (x[0] === k) + '">' + x[1] + "</button>";
  }).join("") + "</div>";
  var body;
  if (!rows.length) {
    body = '<div class="empty">No ' + esc(st[1].toLowerCase()) + " recorded by " + esc(SCH[sid].name) + " alumni " + esc(thruLabel(true).toLowerCase()) + ".</div>";
  } else {
    var top = rows[0], p = top.p, lead = top.r[k], rest = rows.slice(1);
    var hero = '<div class="lb-hero"><div class="lb-hero-top">' + face(p, sid, "xl") + '<div style="min-width:0"><div class="lb-hero-rank">No. 1 &middot; ' + esc(st[1]) + '</div><div class="lb-hero-name">' + esc(dispName(p)) + "</div>" +
      '<div class="lb-hero-meta"><span class="pill pos">' + esc(p.pos) + '</span><span class="tm">' + nflMark(top.r.tm) + " " + esc(top.r.tm) + "</span></div></div></div>" +
      '<div class="lb-hero-val">' + fmt(lead, dec) + "<small>" + esc(st[2]) + "</small></div>" +
      '<div class="lb-hero-ctx">' + esc(leadCtx(k, top.r)) + "</div></div>";
    var list = rest.length ? '<ol class="lb-list" start="2">' + rest.map(function (x, i) {
      var w = Math.max(3, x.r[k] / lead * 100);
      return '<li class="lb-row"><span class="lb-rank">' + (i + 2) + "</span>" + face(x.p, sid, "md") +
        '<div class="lb-who"><span class="lb-name">' + esc(dispName(x.p)) + '</span><span class="lb-sub"><span class="pill pos">' + esc(x.p.pos) + "</span>" + nflMark(x.r.tm) + " " + esc(x.r.tm) + "</span></div>" +
        '<div class="lb-bar" role="img" aria-label="' + Math.round(w) + ' percent of the leader"><i style="--w:' + w.toFixed(1) + "%;animation-delay:" + (i * 70) + 'ms"></i></div>' +
        '<span class="lb-val">' + fmt(x.r[k], dec) + "</span></li>";
    }).join("") + "</ol>" : "";
    var few = all.length < 5 ? '<p class="hint few">' + (all.length === 1 ? "Only one " + esc(SCH[sid].name) + " alumnus has" : "Only " + all.length + " " + esc(SCH[sid].name) + " alumni have") + " recorded " + esc(st[1].toLowerCase()) + " this season.</p>" : "";
    body = '<div class="lb-body">' + hero + '<div class="lb-side">' + list + few + "</div></div>";
  }
  host.innerHTML = '<div class="lb-head">' + tabs + '<span class="hint lb-scope">' + esc(SCH[sid].name) + " alumni in the league, season totals</span></div>" + chips +
    '<div id="lpanel" role="tabpanel" aria-labelledby="ltab-' + t.id + '">' + body + "</div>" +
    '<div class="lb-foot">Bars show each player as a share of the leader\'s total.</div>';
  var setTab = function (id) { S.lead = { tab: id, stat: null }; renderLeaders(); writeUrl(); var n = $("#ltab-" + id); if (n) n.focus(); };
  $$("#leaders [data-tab]").forEach(function (b) {
    b.onclick = function () { setTab(b.getAttribute("data-tab")); };
    b.onkeydown = function (e) {
      var ids = LEAD_TABS.map(function (x) { return x.id; }), i = ids.indexOf(b.getAttribute("data-tab")), d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (e.key === "Home") { e.preventDefault(); return setTab(ids[0]); } if (e.key === "End") { e.preventDefault(); return setTab(ids[ids.length - 1]); }
      if (!d) return; e.preventDefault(); setTab(ids[(i + d + ids.length) % ids.length]);
    };
  });
  $$("#leaders [data-stat]").forEach(function (b) { b.onclick = function () { S.lead.stat = b.getAttribute("data-stat"); renderLeaders(); writeUrl(); var n = $('#leaders [data-stat="' + S.lead.stat + '"]'); if (n) n.focus(); }; });
}

/* ---------- Compare: per-player rates decide the score; volume totals and honors are shown, not scored ---------- */
function viewCompare() {
  var A = S.a, B = S.b, sa = SCH[A], sb = SCH[B], el = $("#main");
  if (A === B) { el.innerHTML = '<h1 class="page-title">Compare two schools</h1><div class="card empty">Pick two different schools in the bar above.</div>'; return; }
  var a = school(A), b = school(B), cA = chartColor(A), cB = chartColor(B);
  var rates = [
    ["Impact per player", a.rate.impPer, b.rate.impPer, 1, "season Impact points &divide; alumni in the league"],
    ["PPR per player", a.rate.pprPer, b.rate.pprPer, 1, "season PPR points &divide; alumni in the league"],
    ["Impact per game", a.rate.impPerGame, b.rate.impPerGame, 2, "season Impact &divide; games those alumni played"],
    ["TDs per player", a.rate.tdPer, b.rate.tdPer, 2, "passing + rushing + receiving TDs &divide; alumni"],
    ["Yards per offensive player", a.rate.ydsPerOff, b.rate.ydsPerOff, 0, "pass + rush + receiving yards &divide; QB, RB, WR, TE alumni"],
    ["Tackles per defender", a.rate.tkPerDef, b.rate.tkPerDef, 1, "tackles &divide; DL, LB, DB alumni"],
    ["Sacks per defender", a.rate.skPerDef, b.rate.skPerDef, 2, "sacks &divide; DL, LB, DB alumni"],
    ["Takeaways per defender", a.rate.takePerDef, b.rate.takePerDef, 2, "(interceptions + passes defended) &divide; DL, LB, DB alumni"],
    ["Active-roster share", a.rate.activeShare, b.rate.activeShare, 0, "% of alumni on a 53-man active roster", "%"],
    ["Average draft capital", a.rate.dptsAvg, b.rate.dptsAvg, 2, "Rd 1 = 5, Rd 2 = 3, Rd 3 = 2, Rd 4 to 7 = 1, undrafted = 0, averaged"],
    ["First-round share", a.rate.r1Share, b.rate.r1Share, 0, "% of alumni who were first-round picks", "%"]
  ];
  var vol = [
    ["Alumni in the league", a.n, b.n, 0], ["Active roster", a.status.Active || 0, b.status.Active || 0, 0],
    ["Passing yards", a.tot.pyd, b.tot.pyd, 0], ["Rushing yards", a.tot.ryd, b.tot.ryd, 0], ["Receiving yards", a.tot.recyd, b.tot.recyd, 0], ["Touchdowns", a.tot.td, b.tot.td, 0],
    ["Tackles", a.tot.tk, b.tot.tk, 0], ["Sacks", a.tot.sk, b.tot.sk, 1], ["Interceptions", a.tot.dint, b.tot.dint, 0],
    ["Fantasy points (PPR)", a.tot.ppr, b.tot.ppr, 0], ["Impact points", a.tot.imp, b.tot.imp, 0], ["First-round picks", a.r1, b.r1, 0],
    ["Pro Bowl selections (drafted players only)", a.pb, b.pb, 0], ["All-Pro selections (drafted players only)", a.ap, b.ap, 0]
  ];
  var wa = 0, wb = 0, ties = 0;
  rates.forEach(function (c) { var x = Math.round(c[1] * 100), y = Math.round(c[2] * 100); if (x > y) wa++; else if (y > x) wb++; else ties++; });
  var side = function (sid, cls, o) {
    var s = SCH[sid];
    var visual = (useOfficial() && s.logo) ? schoolMark(sid, "lg", true) : '<span class="helmet-stage">' + schoolHelmet(sid, 140, true) + "</span>";
    return '<div class="side ' + cls + '" style="background:' + s.primary + ";color:" + onColor(s.primary) + '">' + visual + "<div><h2>" + esc(s.name) + '</h2><div class="side-sub">' + o.n + " alumni in the league</div></div></div>";
  };
  var tape = function (cats, scored) {
    return '<table class="tape"><caption class="sr-only">' + (scored ? "Per-player rates" : "Volume totals") + ", " + esc(sa.name) + " vs " + esc(sb.name) + '</caption><thead class="vh"><tr><th scope="col">' + esc(sa.name) + '</th><th scope="col">Category</th><th scope="col">' + esc(sb.name) + "</th></tr></thead><tbody>" + cats.map(function (c) {
      var mx = Math.max(c[1], c[2], 1e-9), x = Math.round(c[1] * 100), y = Math.round(c[2] * 100), winA = scored && x > y, winB = scored && y > x, d = c[3], u = c[5] || "";
      return '<tr><td class="va"><div class="cell' + (winA ? " win" : "") + '"><b' + (winA ? ' style="color:' + schoolTextAccent(A) + '"' : "") + ">" + fmt(c[1], d) + u + '</b><span class="bar"><i style="width:' + (c[1] / mx * 100) + "%;background:" + cA + '"></i></span></div></td>' +
        '<th scope="row" class="lab">' + c[0] + (c[4] ? '<span class="formula-sm">' + c[4] + "</span>" : "") + (winA || winB ? '<span class="sr-only">, leader: ' + esc(winA ? sa.name : sb.name) + "</span>" : "") + "</th>" +
        '<td class="vb"><div class="cell' + (winB ? " win" : "") + '"><b' + (winB ? ' style="color:' + schoolTextAccent(B) + '"' : "") + ">" + fmt(c[2], d) + u + '</b><span class="bar"><i style="width:' + (c[2] / mx * 100) + "%;background:" + cB + '"></i></span></div></td></tr>';
    }).join("") + "</tbody></table>";
  };
  var h = '<h1 class="page-title">' + esc(sa.name) + " vs " + esc(sb.name) + ' <span class="muted small">' + esc(thruLabel(true)) + "</span></h1>";
  h += '<div class="duel">' + side(A, "a", a) + '<div class="vs" aria-hidden="true">VS</div>' + side(B, "b", b) + "</div>";
  h += '<div class="scorebug" aria-label="Per-player categories led: ' + esc(sa.name) + " " + wa + ", " + esc(sb.name) + " " + wb + (ties ? ", " + ties + " tied" : "") + '"><span style="background:' + sa.primary + ";color:" + onColor(sa.primary) + '">' + sa.short + " " + wa + '</span><em class="mid">per-player categories led (' + rates.length + (ties ? ", " + ties + " tied" : "") + ')</em><span style="background:' + sb.primary + ";color:" + onColor(sb.primary) + '">' + wb + " " + sb.short + "</span></div>";
  h += '<p class="hint center">Scored on per-player rates only, so a bigger roster does not win by default. Volume totals and honors are shown below but not scored.</p>';
  h += '<div class="grid g2 sec-lead"><div class="card"><div class="hd"><h2>' + ic("scale") + " Per-player rates <span class=\"muted small\">scored</span></h2></div>" + tape(rates, true) + "</div>" +
    '<div class="card"><div class="hd"><h2>' + ic("layers") + ' Volume totals <span class="muted small">not scored</span></h2></div>' + tape(vol, false) +
    '<p class="hint note">Totals grow with roster size. Pro Bowl and All-Pro counts come from draft records, so undrafted players are missing. Current alumni only, ' + esc(thruLabel(true).toLowerCase()) + ", " + RULES[S.rule].label.toLowerCase() + " rule.</p></div></div>";
  h += '<div class="grid g2 sec"><div class="card"><div class="hd"><h2>' + ic("layers") + ' Position groups</h2></div><div id="chCmpPos" class="chart"></div></div><div class="card"><div class="hd"><h2>' + ic("trending-up") + ' Weekly PPR points per player</h2></div><div id="chCmpWk" class="chart"></div><div class="hint">Each week\'s PPR points divided by alumni in the league. ' + partialNote() + "</div></div></div>";
  h += '<div class="sec grid g2">' + [A, B].map(function (sid) {
    var s = SCH[sid], arr = school(sid).live.map(function (p) { var r = seasonOf(p, "season"); return r ? { p: p, r: r } : null; }).filter(Boolean).sort(function (x, y) { return y.r.imp - x.r.imp; }).slice(0, 6);
    return '<div class="card"><div class="hd"><h2>' + mono(sid) + " " + esc(s.name) + ' top performers</h2><span class="hint">Impact points</span></div><ol class="runners">' + arr.map(function (x, i) { return '<li class="runner"><span class="muted small rk">' + (i + 1) + "</span>" + face(x.p, sid, "sm") + '<div class="who"><b>' + esc(dispName(x.p)) + '</b> <span class="pill pos">' + esc(x.p.pos) + '</span> <span class="muted small tm">' + nflMark(x.r.tm) + " " + esc(x.r.tm) + '</span><div class="hint">' + esc(statLine(x.r)) + '</div></div><span class="v">' + fmt(x.r.imp, 0) + "</span></li>"; }).join("") + "</ol></div>";
  }).join("") + "</div>";
  el.innerHTML = h;
  var g = POS;
  mkChart($("#chCmpPos"), { grid: { left: 30, right: 10, top: 34, bottom: 24 }, legend: { top: 0, textStyle: { color: css("--muted") } }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, xAxis: Object.assign({ type: "category", data: g.map(posLabel) }, axisCommon(), { axisLabel: { color: css("--muted"), interval: 0, fontSize: 11 } }), yAxis: Object.assign({ type: "value", minInterval: 1 }, axisCommon()),
    series: [{ name: sa.short, type: "bar", data: g.map(function (x) { return a.pos[x] || 0; }), itemStyle: { color: cA, borderRadius: [4, 4, 0, 0] } }, { name: sb.short, type: "bar", data: g.map(function (x) { return b.pos[x] || 0; }), itemStyle: { color: cB, borderRadius: [4, 4, 0, 0], decal: { symbol: "rect", dashArrayX: [1, 0], dashArrayY: [3, 3], rotation: -0.8, color: "rgba(0,0,0,.28)" } } }], aria: { enabled: false } },
    { label: "Grouped bars of alumni by position, " + sa.name + " vs " + sb.name + ".", head: ["Position", sa.name, sb.name], rows: g.map(function (x) { return [posLabel(x), a.pos[x] || 0, b.pos[x] || 0]; }) });
  var serie = function (t, dashed) { return { name: t[0].short, type: "line", smooth: false, symbol: dashed ? "rect" : "circle", symbolSize: 6, lineStyle: { width: 3, type: dashed ? "dashed" : "solid", color: t[2] }, itemStyle: { color: t[2] }, areaStyle: dashed ? null : { color: t[2], opacity: 0.14 }, endLabel: dashed ? { show: false } : { show: true, formatter: t[0].short, color: css("--text"), fontWeight: 600 }, data: CWEEKS.map(function (w) { return Math.round(div0((t[1].wk[w] || { ppr: 0 }).ppr, t[1].n) * 100) / 100; }) }; };
  var sA = serie([sa, a, cA], false), sB = serie([sb, b, cB], true);
  mkChart($("#chCmpWk"), { grid: { left: 40, right: 56, top: 34, bottom: 24 }, legend: { top: 0, textStyle: { color: css("--muted") }, itemWidth: 18 }, tooltip: { trigger: "axis" }, xAxis: Object.assign({ type: "category", data: CWEEKS.map(function (w) { return "W" + w; }), boundaryGap: false }, axisCommon()), yAxis: Object.assign({ type: "value" }, axisCommon()),
    series: [sA, sB] },
    { label: "Line chart of weekly PPR points per player, " + sa.name + " (solid) vs " + sb.name + " (dashed).", head: ["Week", sa.name, sb.name], rows: CWEEKS.map(function (w, i) { return ["Week " + w, sA.data[i], sB.data[i]]; }) });
}

/* ---------- Scoreboard (leaderboard) ---------- */
var LBM = { n: ["Alumni", 0, "Alumni in the league now", ""], impPer: ["Impact per player", 1, "Season Impact points / alumni", ""], pprPer: ["PPR per player", 1, "Season PPR points / alumni", ""], impPerGame: ["Impact per game", 2, "Season Impact / games played", "col-hide-sm"],
  tdPer: ["TDs per player", 2, "Touchdowns / alumni", "col-hide-md"], ppr: ["Total PPR", 0, "Season PPR points (volume)", "col-hide-md"], r1: ["1st-round picks", 0, "Current alumni drafted in round 1", "col-hide-md"], pb: ["Pro Bowls*", 0, "Career Pro Bowl selections, drafted players only", "col-hide-md"] };
function metric(o, k) { return k in o.rate ? o.rate[k] : k in o.tot ? o.tot[k] : o[k]; }
function unitScores(unitPos) {
  return SIDS.map(function (sid) {
    var u = school(sid).unit[unitPos] || { n: 0, draft: 0, hon: 0, imp: 0 }, n = u.n;
    var c = { depth: n * S.w.depth, pedigree: div0(u.draft, n) * 2 * S.w.pedigree, honors: div0(u.hon, n) * 3 * S.w.honors, prod: div0(u.imp, n) / 10 * S.w.prod };
    return { sid: sid, c: c, n: n, total: c.depth + c.pedigree + c.honors + c.prod };
  }).sort(function (a, b) { return b.total - a.total; });
}
var WLAB = [["depth", "Depth (players at the position)"], ["pedigree", "Pedigree (draft capital per player)"], ["honors", "Honors per player"], ["prod", "Production per player"]];
function viewLeaderboard() {
  var el = $("#main");
  var h = '<section class="hero hero-plain" aria-labelledby="pgT"><div class="hero-txt"><h1 id="pgT">School scoreboard</h1><p class="takeaway">Six schools ranked on per-player numbers, so a bigger roster does not win by default. ' + RULES[S.rule].label + " rule, current alumni only, " + esc(thruLabel(true).toLowerCase()) + ".</p></div></section>";
  h += '<section class="sec sec-lead" aria-labelledby="hLbT"><div class="card"><div class="hd"><h2 id="hLbT">' + ic("list-ordered") + ' School table</h2><span class="hint">Sort by any column</span></div><div class="tbl-shell"><div class="tbl-wrap" id="lbTbl" tabindex="0" role="region" aria-label="School table, key columns shown; scroll sideways for the rest on small screens"></div><p class="scroll-hint">Scroll sideways for more columns</p></div><p class="hint note">* Pro Bowl counts come from draft records, so undrafted players are missing. Totals are shown for context; the per-player columns are the fair comparison.</p></div>' +
    '<div class="card sec-gap"><div class="hd"><h2 id="lbTitle"></h2></div><div id="chLb" class="chart short"></div></div></section>';
  h += '<section class="sec" aria-labelledby="hUnits"><h2 class="title" id="hUnits">' + ic("sliders-horizontal") + ' Position-unit rankings <span class="small muted">QBU &middot; WRU &middot; DBU &middot; LBU</span></h2><div class="card">' +
    '<div class="formula"><b>Unit Score</b> = Depth &times; players + Pedigree &times; 2 &times; (draft points per player) + Honors &times; 3 &times; (honor points per player) + Production &times; (Impact points per player &divide; 10)<br><span class="muted">Draft points: Rd 1 = 5, Rd 2 = 3, Rd 3 = 2, Rd 4 to 7 = 1, undrafted = 0. Honor points = 2 per Pro Bowl + 4 per All-Pro (drafted players only). Depth is the only volume term; it defaults to 0.5. Set it to 0 to rank on per-player quality alone. Small units swing a lot, so treat close scores as ties.</span></div>' +
    '<div class="sliders" id="sliders"></div><div class="slider-actions"><button type="button" class="btn ghost" id="wreset">' + ic("check") + " Reset weights</button></div>" +
    '<div class="grid g2" id="units"></div></div></section>';
  el.innerHTML = h;
  renderLbTable(); renderLbChart(); renderUnits();
  $("#sliders").innerHTML = WLAB.map(function (x) { return '<label>' + x[1] + ': <b id="wv_' + x[0] + '">' + S.w[x[0]].toFixed(1) + '</b><input type="range" min="0" max="3" step="0.5" value="' + S.w[x[0]] + '" data-w="' + x[0] + '" aria-label="' + x[1] + ' weight"></label>'; }).join("");
  $$("#sliders input").forEach(function (r) { r.oninput = function () { S.w[r.getAttribute("data-w")] = +r.value; $("#wv_" + r.getAttribute("data-w")).textContent = (+r.value).toFixed(1); renderUnits(); writeUrl(); }; });
  $("#wreset").onclick = function () { S.w = Object.assign({}, DEFW8); $$("#sliders input").forEach(function (r) { var k = r.getAttribute("data-w"); r.value = S.w[k]; $("#wv_" + k).textContent = S.w[k].toFixed(1); }); renderUnits(); writeUrl(); };
}
function renderLbTable() {
  var keys = Object.keys(LBM), rows = SIDS.map(function (id) { return { id: id, o: school(id) }; }).sort(function (a, b) { return (metric(a.o, S.lb) - metric(b.o, S.lb)) * S.lbDir; });
  var cols = [["rank", "#", 0, false], ["school", "School", 0, false]].concat(keys.map(function (k) { return [k, LBM[k][0], 1, true, LBM[k][3] || "", LBM[k][2]]; }));
  $("#lbTbl").innerHTML = '<table class="data lbt"><caption class="sr-only">Six schools, sorted by ' + esc(LBM[S.lb][0]) + "</caption><thead><tr>" + sortHead(cols, S.lb, S.lbDir, "lb-") + "</tr></thead><tbody>" +
    rows.map(function (r, i) { return "<tr><td class='rk'>" + (i + 1) + "</td><th scope='row' class='stick'><span class='sch'>" + mono(r.id) + "<b>" + SCH[r.id].name + "</b></span></th>" + keys.map(function (k) { return "<td class='num" + (k === S.lb ? " on" : "") + (LBM[k][3] ? " " + LBM[k][3] : "") + "'>" + fmt(metric(r.o, k), LBM[k][1]) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
  $$("#lbTbl button.sort").forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-k"); if (S.lb === k) S.lbDir *= -1; else { S.lb = k; S.lbDir = -1; } renderLbTable(); renderLbChart(); writeUrl(); var n = $('#lbTbl [data-fk="lb-' + k + '"]'); if (n) n.focus(); }; });
  scrollCue($("#lbTbl"));
}
function renderLbChart() {
  var rows = SIDS.map(function (id) { return [id, metric(school(id), S.lb)]; }).sort(function (a, b) { return a[1] - b[1]; }), d = LBM[S.lb][1];
  $("#lbTitle").textContent = LBM[S.lb][0].replace("*", "") + ", six schools";
  var host = $("#chLb");
  mkChart(host, { grid: { left: 92, right: 52, top: 8, bottom: 22 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, xAxis: Object.assign({ type: "value" }, axisCommon()),
    yAxis: { type: "category", data: rows.map(function (r) { return SCH[r[0]].name; }), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: css("--text"), fontWeight: 600 } },
    series: [{ type: "bar", data: rows.map(function (r) { return { value: Math.round(r[1] * 100) / 100, itemStyle: { color: chartColor(r[0]), borderRadius: [0, 4, 4, 0] } }; }), label: { show: true, position: "right", color: css("--text"), fontWeight: 600, formatter: function (p) { return fmt(p.value, d); } } }] },
    { label: "Bar chart of " + LBM[S.lb][0].replace("*", "") + " for the six schools. Leader: " + SCH[rows[rows.length - 1][0]].name + ".", head: ["School", LBM[S.lb][0].replace("*", "")], rows: rows.slice().reverse().map(function (r) { return [SCH[r[0]].name, fmt(r[1], d)]; }) });
}
function renderUnits() {
  var comp = [["depth", "Depth"], ["pedigree", "Pedigree"], ["honors", "Honors"], ["prod", "Production"]], shades = [.45, .65, .85, 1];
  $("#units").innerHTML = Object.keys(UNITS).map(function (u) {
    var sc = unitScores(UNITS[u]), mx = Math.max(sc[0].total, 1e-9);
    return '<div class="unit-card"><h3>' + ic("trophy") + " " + u + ' <span class="muted small">' + UNITS[u] + " alumni</span></h3><ol class='unit'>" + sc.map(function (r, i) {
      return '<li class="row"><span class="muted small">' + (i + 1) + "</span>" + mono(r.sid) + '<div><b>' + SCH[r.sid].name + '</b> <span class="muted small">' + r.n + " " + plural(r.n, "player") + '</span><div class="stack" style="width:' + (r.total / mx * 100) + '%" role="img" aria-label="' + comp.map(function (c) { return c[1] + " " + fmt(r.c[c[0]], 1); }).join(", ") + '">' + comp.map(function (c, j) { return '<i title="' + c[1] + ": " + fmt(r.c[c[0]], 1) + '" style="width:' + (r.total ? r.c[c[0]] / r.total * 100 : 0) + "%;background:" + chartColor(r.sid) + ";opacity:" + shades[j] + '"></i>'; }).join("") + '</div></div><span class="score">' + fmt(r.total, 1) + "</span></li>";
    }).join("") + '</ol><p class="hint">Bar segments, left to right: Depth, Pedigree, Honors, Production.</p></div>';
  }).join("");
}

/* ---------- Methodology ---------- */
function viewMethod() {
  var el = $("#main");
  var rows = SIDS.map(function (id) { var e = school(id, "exact"), f = school(id, "final"), a = school(id, "any"); return '<tr><th scope="row">' + SCH[id].name + "</th><td>" + e.n + "</td><td>" + f.n + "</td><td>" + a.n + "</td></tr>"; }).join("");
  el.innerHTML = '<div class="prose"><h1 class="page-title">How the numbers work</h1>' +
    '<p><span class="credit">' + ic("badge-check") + " Data: nflverse (CC-BY 4.0)</span></p>" +
    '<p>This is a clickable <b>mockup</b> of a college-alumni-in-the-NFL dashboard. "Alumni Gridiron" is a <b>placeholder name</b>. Every number comes from the free, open <a href="https://github.com/nflverse/nflverse-data" target="_blank" rel="noopener">nflverse</a> data releases, licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC-BY 4.0</a>, precomputed by <code>build_data.py</code> (updated ' + esc(D.meta.built) + ", America/New_York).</p>" +
    '<h2 id="weeks">Which weeks count</h2><p>Season totals, ranks, leaders and comparisons use <b>complete weeks only</b> by default (' + esc(thruLabel()) + "). " + (PARTIAL.length ? "Week " + PARTIAL.join(", ") + " has only " + D.meta.gamesByWeek[PARTIAL[0]] + " games so far, so counting it would favor whichever schools' alumni happened to play early. You can include it from <b>Display</b>; every season number then says so." : "") + " A single week can still be opened in the weekly table.</p>" +
    '<h2 id="who">Who counts</h2><p>Every number on the site uses the same group: <b>alumni in the league now</b>. A player counts if nflverse shows him on a ' + D.meta.season + " roster and his status is not Released or Retired. That includes the active roster, practice squad, injured reserve, suspended and exempt lists, and the first tile breaks those out so they add up to the total. Players who produced earlier this season and were later released are left out of every total. This is wider than the 53-man counts outlets publish on kickoff weekend.</p>" +
    '<h2 id="rules">Counting rules</h2><p>The nflverse college field can list several schools, newest first (for example <code>Texas; Ohio State</code> for a player who transferred from Ohio State to Texas). About a quarter of current players list more than one school, so "how many Ohio State players are in the NFL?" has no single answer:</p><ul>' + Object.keys(RULES).map(function (k) { return "<li><b>" + RULES[k].label + ":</b> " + RULES[k].desc + "</li>"; }).join("") + "</ul>" +
    '<table><caption class="sr-only">Alumni in the league now by counting rule</caption><thead><tr><th scope="col">School</th><th scope="col">Exact match</th><th scope="col">Final school</th><th scope="col">Any school</th></tr></thead><tbody>' + rows + "</tbody></table>" +
    '<p>School names are normalized before matching ("Ohio St." and "Ohio State" are the same school). Different schools are never merged: Ohio, Miami (Ohio), Michigan State, Georgia Tech, Georgia Southern and Alabama A&amp;M are <b>not</b> counted as Ohio State, Michigan, Georgia or Alabama.</p>' +
    '<h2 id="fair">Fair comparisons</h2><p>A school with more alumni will usually have more yards and touchdowns. So the Compare score and the Scoreboard default sort use <b>per-player rates</b>: season totals divided by alumni in the league (or by offensive or defensive alumni, or by games played). Raw totals and honors are shown next to them for context but never decide a "win".</p>' +
    '<h2 id="impact">Impact points</h2><div class="formula">Impact = fantasy points (PPR) + defense and kicking points<br>Defense = 1 &times; solo tackle + 0.5 &times; assisted tackle + 1 &times; tackle for loss + 4 &times; sack + 6 &times; interception + 1.5 &times; pass defended + 3 &times; forced fumble + 6 &times; defensive or fumble-return TD + 2 &times; safety<br>Kicking = 3 &times; FG made - 1 &times; FG missed + 1 &times; XP made - 1 &times; XP missed</div><p>Impact points let linemen, linebackers, defensive backs and kickers compete with skill players for Alumni of the Week. It is an informal scale made for this mockup, not an official stat. In the weekly table the two parts are shown separately: <b>Fantasy (PPR)</b> for offense and <b>Def &amp; kick</b> for the rest.</p>' +
    '<h2 id="snaps">Snaps and offensive linemen</h2><p>Offensive linemen have no box-score stats, so the weekly table shows snap counts (nflverse <code>snap_counts</code>, sourced from Pro Football Reference) for every player who took a snap. The Season Leaders have a Snaps tab.</p>' +
    '<h2 id="honors">Honors (Pro Bowl and All-Pro)</h2><p>Career Pro Bowl and All-Pro counts come from the nflverse draft file, joined by player ID. nflverse has no honors table for undrafted players, so <b>undrafted players show zero even when they have been honored</b> (for example, Notre Dame kicker Brandon Aubrey). That is why the honors tile says "drafted players only", and why honors are never scored in Compare. A full honors source is on the to-do list.</p>' +
    '<h2 id="draft">Draft capital</h2><p>Draft points: round 1 = 5, round 2 = 3, round 3 = 2, rounds 4 to 7 = 1, undrafted = 0. The "drafted by year" chart uses the draft file\'s school for every pick since 2010, whether or not the player is still in the league, so it does not change with the counting rule.</p>' +
    '<h2 id="units">Position-unit rankings (QBU, WRU, DBU, LBU)</h2><div class="formula">Unit Score = Depth &times; players + Pedigree &times; 2 &times; draft points per player + Honors &times; 3 &times; honor points per player + Production &times; Impact per player &divide; 10</div><p>Weights default to Depth 0.5 and 1 for the rest, and can be changed on the Scoreboard. Small units swing a lot, so close scores are effectively ties.</p>' +
    '<h2 id="imagery">Logos and photos</h2><p>The public site uses <b>Monogram</b>: an original roundel wherever a school mark is small, a crest on Alumni of the Week and the share card, and a logo-free helmet on the school header and the compare page. Player marks are initials. No team logos or headshots are shown. <b>Official</b> is an optional preview (<code>?logos=official</code>, or the Imagery control in Display). It hotlinks school and NFL marks from ESPN at small sizes (about 1 to 8 KB each) and player photos from the NFL image CDN as a 96 px face crop. No image files are bundled. If an image fails, the roundel or initials show instead. Logos and likenesses belong to their owners. The monograms, crests and helmets are drawn for this site and are not school, NCAA or NFL logos.</p>' +
    '<h2 id="share">Sharing</h2><p>Every setting (school, week, filters, sort, leaders tab, weights, theme and counting rule) is saved in the address, so <b>Copy link</b> shares the exact view.</p>' +
    '<h2>What is not here</h2><ul><li><b>No salary or contract data.</b> The free contract data comes from a source whose terms restrict commercial use.</li><li>Not affiliated with, or endorsed by, any school, conference, the NCAA, the NFL, ESPN or nflverse.</li></ul>' +
    '<h2>Known limits</h2><ul><li>Stats can be revised by the NFL after the fact; this is a snapshot.</li><li>The nflverse college field is the official college, which can lag transfers or list junior colleges.</li><li>Roster statuses reflect the nflverse snapshot, not live transactions.</li></ul></div>';
}
function viewNotFound() {
  $("#main").innerHTML = '<div class="card nf"><h1 class="page-title">Page not found</h1><p>That address does not match a school or page. Try one of these:</p><ul class="nf-list">' +
    SIDS.map(function (id) { return '<li><a href="' + hashFor("school", [id]) + '">' + esc(SCH[id].name) + " dashboard</a></li>"; }).join("") +
    '<li><a href="' + hashFor("leaderboard", []) + '">School scoreboard</a></li></ul></div>';
}

/* ---------- render: in place, keeps scroll and focus ---------- */
function renderView() {
  if (S.notFound) return viewNotFound();
  var v = S.view; if (v === "school") viewSchool(); else if (v === "compare") viewCompare(); else if (v === "leaderboard") viewLeaderboard(); else viewMethod();
}
function refresh(opts) {
  opts = opts || {};
  var y = window.scrollY, ae = document.activeElement, fk = ae && ae.getAttribute ? ae.getAttribute("data-fk") : null, dlg = $("#dlg"), inDlg = dlg && ae && dlg.contains(ae);
  disposeCharts(); applyTheme(); renderHeader(); renderBar(); renderView(); renderFooter(); syncDialog();
  markSoftIn(); runMotion($("#main"));
  if (!S.notFound) writeUrl(); else setMeta();
  if (opts.top) {
    if (S.anchor) { var t = document.getElementById(S.anchor); if (t) t.scrollIntoView(); else window.scrollTo(0, 0); } else window.scrollTo(0, 0);
    if (opts.focusMain) $("#main").focus({ preventScroll: true });
  } else window.scrollTo(0, y);
  if (!inDlg && fk) { var n = $('[data-fk="' + fk + '"]'); if (n) n.focus({ preventScroll: true }); }
  window.__rendered = true;
}
function onNav() {
  if (isIgnorableHash(location.hash)) {
    if (lastHash) history.replaceState(null, "", lastHash);
    return;
  }
  if (location.hash === lastHash) return;
  var prev = S.view + "/" + curArgs().join("/");
  var raw = location.hash, anchor = null, i = raw.indexOf("#", 1);
  if (i > -1) { anchor = raw.slice(i + 1); history.replaceState(null, "", raw.slice(0, i)); }
  parseHash(); S.anchor = anchor;
  var now = S.view + "/" + curArgs().join("/");
  refresh({ top: prev !== now || !!anchor, focusMain: prev !== now });
  S.anchor = null;
}
window.addEventListener("hashchange", onNav);
window.addEventListener("popstate", onNav);

/* Share card: canvas only, monogram (never hotlinked logos, which would taint the canvas) */
function takeawayPlain(sid) {
  var s = SCH[sid], o = school(sid);
  var rTot = rankOf(sid, function (x) { return x.tot.ppr; }), rPer = rankOf(sid, function (x) { return x.rate.pprPer; });
  return o.n + " " + s.name + " alumni are on NFL rosters this season. " + thruLabel(true) + ", they rank #" + rTot + " of the six schools in total fantasy points and #" + rPer + " per player, with " + o.tot.td + " touchdowns. " + o.r1 + " of them were first-round picks.";
}
function wrapLines(ctx, text, maxW) {
  var words = String(text).split(" "), lines = [], line = "";
  words.forEach(function (w) {
    var t = line ? line + " " + w : w;
    if (ctx.measureText(t).width <= maxW) line = t;
    else { if (line) lines.push(line); line = w; }
  });
  if (line) lines.push(line);
  return lines;
}
function fillRound(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill();
}
var crestCache = {};
function loadCrest(sid, cb) {
  if (!hasMarks(sid)) { cb(null); return; }
  if (crestCache[sid]) { cb(crestCache[sid]); return; }
  var img = new Image();
  img.onload = function () { crestCache[sid] = img; cb(img); };
  img.onerror = function () { cb(null); };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(Marks.monogram(sid, { size: 180, shape: "crest", label: SCH[sid].name }));
}
function preloadCrests() { SIDS.forEach(function (id) { loadCrest(id, function () {}); }); }
function drawShareCard(sid) {
  sid = sid || S.school;
  var s = SCH[sid], o = school(sid), c = document.createElement("canvas");
  c.width = 1200; c.height = 630;
  var ctx = c.getContext("2d"), W = c.width, H = c.height, crest = crestCache[sid], titleX = 148;
  ctx.fillStyle = "#080b11"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = s.primary; ctx.fillRect(0, 0, W, 8);
  if (crest) {
    ctx.drawImage(crest, 48, 28, 104, Math.round(104 * crest.height / crest.width));
    titleX = 172;
  } else {
    ctx.fillStyle = s.primary;
    fillRound(ctx, 56, 40, 72, 80, 10);
    ctx.strokeStyle = s.secondary; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect ? (ctx.roundRect(56, 40, 72, 80, 10), ctx.stroke()) : ctx.stroke();
    ctx.fillStyle = onColor(s.primary);
    ctx.font = '700 32px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(s.mono, 92, 80);
  }
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#93a1b8";
  ctx.font = '700 22px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillText("ALUMNI GRIDIRON", titleX, 62);
  ctx.fillStyle = "#eef2f9";
  ctx.font = '700 64px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillText(s.name.toUpperCase(), titleX, 124);
  ctx.fillStyle = "#c5d0e0";
  ctx.font = '500 24px Inter, system-ui, sans-serif';
  var lines = wrapLines(ctx, takeawayPlain(sid), W - 112);
  lines.forEach(function (ln, i) { ctx.fillText(ln, 56, 180 + i * 34); });
  var rTot = rankOf(sid, function (x) { return x.tot.ppr; });
  var tiles = [
    [String(o.n), "In the league now"],
    [fmt(o.tot.ppr, 0), "PPR points  (#" + rTot + ")"],
    [String(o.tot.td), "Touchdowns"],
    [String(o.r1), "First-round picks"]
  ];
  var tw = 258, gap = 18, x0 = 56, y0 = 180 + lines.length * 34 + 28;
  tiles.forEach(function (t, i) {
    var x = x0 + i * (tw + gap);
    ctx.fillStyle = "#10161f"; fillRound(ctx, x, y0, tw, 130, 12);
    ctx.strokeStyle = "#243044"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#eef2f9";
    ctx.font = '700 48px Inter, system-ui, sans-serif';
    ctx.fillText(t[0], x + 20, y0 + 70);
    ctx.fillStyle = "#93a1b8";
    ctx.font = '500 16px Inter, system-ui, sans-serif';
    ctx.fillText(t[1], x + 20, y0 + 104);
  });
  ctx.fillStyle = "#93a1b8";
  ctx.font = '500 16px Inter, system-ui, sans-serif';
  ctx.fillText(thruLabel() + "  ·  unofficial fan mockup  ·  placeholder name", 56, H - 36);
  return c;
}
function downloadShareCard() {
  var run = function () {
    loadCrest(S.school, function () {
    var c = drawShareCard(S.school);
    var name = "alumni-gridiron-" + S.school + ".png";
    var done = function (href) {
      var a = document.createElement("a"); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      toast("Share card saved as " + name);
    };
    if (c.toBlob) c.toBlob(function (b) { var u = URL.createObjectURL(b); done(u); setTimeout(function () { URL.revokeObjectURL(u); }, 2000); }, "image/png");
    else done(c.toDataURL("image/png"));
    });
  };
  if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(run, run); else run();
}
window.__shareCardDataURL = function (sid) { return drawShareCard(sid || S.school).toDataURL("image/png"); };

(function boot() {
  if (isIgnorableHash(location.hash)) history.replaceState(null, "", "#");
  var raw = location.hash, i = raw.indexOf("#", 1), anchor = null;
  if (i > -1) { anchor = raw.slice(i + 1); history.replaceState(null, "", raw.slice(0, i)); }
  parseHash(); S.anchor = anchor; buildShell(); preloadCrests(); refresh({ top: true }); S.anchor = null;
})();
})();
