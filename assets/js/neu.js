/* Alumni Gridiron, neumorphic mockup logic. Real numbers from data.js (nflverse). */
(function () {
  "use strict";
  var D = window.DATA, F = D.meta.statFields, $ = function (s) { return document.querySelector(s); };
  var RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var WEEK = D.meta.defaultWeek;                         // 11, last complete week
  var PARTIAL = D.meta.partialWeeks || [];
  var CW = D.meta.weeks.filter(function (w) { return PARTIAL.indexOf(w) < 0; });
  var ALLW = D.meta.weeks;                                // 1..12, 12 drawn as "in progress"
  var POSN = { QB: "QB", RB: "RB", WR: "WR", TE: "TE", OL: "OL", DL: "DL", LB: "LB", DB: "DB", SPEC: "K/P/LS" };
  var NAMES = { "ohio-state": "Ohio State", michigan: "Michigan", georgia: "Georgia", alabama: "Alabama", "penn-state": "Penn State", "notre-dame": "Notre Dame" };
  var ORDER = ["ohio-state", "michigan", "georgia", "alabama", "penn-state", "notre-dame"];
  // accent fill / readable accent text (AA on the surface) / second ring colour
  // p = official primary, pg = primary for glows/chart/fills on black, pt = primary text (AA on black and cards)
  // s = official secondary, sg = secondary for rings/borders/second series, st = secondary text
  var THEME = {
    "ohio-state": { p: "#BB0000", pg: "#E01A1A", pt: "#FF4444", s: "#A7B1B7", sg: "#A7B1B7", st: "#A7B1B7" },
    michigan:     { p: "#FFCB05", pg: "#FFCB05", pt: "#FFCB05", s: "#00274C", sg: "#2F65A7", st: "#7AA7DE" },
    georgia:      { p: "#BA0C2F", pg: "#E0123A", pt: "#F5506F", s: "#000000", sg: "#C4C8CC", st: "#C4C8CC" },
    alabama:      { p: "#9E1B32", pg: "#C8243F", pt: "#EE6A82", s: "#B5BCC1", sg: "#B5BCC1", st: "#B5BCC1" },
    "penn-state": { p: "#041E42", pg: "#3E6FC0", pt: "#6F9BE0", s: "#FFFFFF", sg: "#FFFFFF", st: "#FFFFFF" },
    "notre-dame": { p: "#C99700", pg: "#C99700", pt: "#E1B12C", s: "#0C2340", sg: "#3B6AAE", st: "#86A9DC" }
  };
  var SCH = {}; D.schools.forEach(function (s) { SCH[s.id] = s; });
  var PREF = { "Jaylahn Tuimoloau": "JT Tuimoloau", "Cameron Ward": "Cam Ward" };
  function name(p) { return PREF[p.n] || p.n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (window.ICONS[n] || "") + "</svg>"; }
  function fmt(n, d) { return Number(n).toLocaleString("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }

  /* ---------- data ---------- */
  var ST = {};
  Object.keys(D.stats).forEach(function (id) {
    ST[id] = D.stats[id].map(function (r) { var o = {}; F.forEach(function (f, i) { o[f] = r[i]; }); o.tk = o.tks + o.tka; return o; });
  });
  var cache = {};
  var STATS = {   // chart stats: weekly value from one stat row
    yds: { label: "Yards", unit: "yds", d: 0, f: function (r) { return r.pyd + r.ryd + r.recyd; }, sub: "passing + rushing + receiving yards" },
    td:  { label: "TDs", unit: "TD", d: 0, f: function (r) { return r.ptd + r.rtd + r.rectd + r.dtd; }, sub: "passing, rushing, receiving and defensive touchdowns" },
    tk:  { label: "Tackles", unit: "tkl", d: 0, f: function (r) { return r.tk; }, sub: "solo + assisted tackles" },
    sk:  { label: "Sacks", unit: "sk", d: 1, f: function (r) { return r.sk; }, sub: "sacks" }
  };
  var STAT = "yds";
  function school(sid) {                                  // counting rule: final school; alumni in the league now
    if (cache[sid]) return cache[sid];
    var live = D.players.filter(function (p) { return ((p.m[sid] || 0) & 2) && p.lg; });
    var o = { sid: sid, live: live, n: live.length, act: 0, played: 0, gp: 0, pos: {}, wk11: [],
      t: { pyd: 0, ryd: 0, recyd: 0, ptd: 0, rtd: 0, rectd: 0, dtd: 0, tk: 0, tfl: 0, sk: 0, dint: 0, pd: 0 }, ser: {} };
    Object.keys(STATS).forEach(function (k) { o.ser[k] = CW.map(function () { return 0; }); });
    live.forEach(function (p) {
      if (p.st === "Active") o.act++;
      o.pos[p.pg] = (o.pos[p.pg] || 0) + 1;
      (ST[p.id] || []).forEach(function (r) {
        if (r.w === WEEK) { o.played++; o.wk11.push({ p: p, r: r }); }
        var i = CW.indexOf(r.w); if (i < 0) return;
        o.gp++;
        Object.keys(o.t).forEach(function (k) { o.t[k] += r[k] || 0; });
        Object.keys(STATS).forEach(function (k) { o.ser[k][i] += STATS[k].f(r); });
      });
    });
    o.td = o.t.ptd + o.t.rtd + o.t.rectd + o.t.dtd;
    o.yds = o.t.pyd + o.t.ryd + o.t.recyd;
    return (cache[sid] = o);
  }
  function rank(sid, fn) { return ORDER.map(function (id) { return [id, fn(school(id))]; }).sort(function (a, b) { return b[1] - a[1]; }).findIndex(function (r) { return r[0] === sid; }) + 1; }
  function statLine(r) {
    var s = [];
    if (r.att > 0) s.push(r.cmp + "/" + r.att + " pass, " + r.pyd + " yds" + (r.ptd ? ", " + r.ptd + " TD" : "") + (r.int ? ", " + r.int + " INT" : ""));
    if (r.car > 0) s.push(r.car + " car, " + r.ryd + " yds" + (r.rtd ? ", " + r.rtd + " TD" : ""));
    if (r.rec > 0 || r.tgt > 0) s.push(r.rec + " rec, " + r.recyd + " yds" + (r.rectd ? ", " + r.rectd + " TD" : ""));
    var d = [];
    if (r.tk > 0) d.push(r.tk + " tkl"); if (r.tfl > 0) d.push(r.tfl + " TFL"); if (r.sk > 0) d.push(fmt(r.sk, r.sk % 1 ? 1 : 0) + " sk");
    if (r.dint > 0) d.push(r.dint + " INT"); if (r.pd > 0) d.push(r.pd + " PD"); if (r.ff > 0) d.push(r.ff + " FF");
    if (d.length) s.push(d.join(", "));
    if (r.fga > 0) s.push(r.fgm + "/" + r.fga + " FG");
    return s.join(" \u00B7 ") || "Played, no box-score stats";
  }
  function ini(p) { return name(p).split(/\s+/).map(function (x) { return x.charAt(0); }).slice(0, 2).join(""); }
  function onColor(hex) { var c = parseInt(hex.slice(1), 16), r = c >> 16, g = (c >> 8) & 255, b = c & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#10151c" : "#fff"; }
  function creditOf(rec) { return "Photo: " + rec.author + ", " + rec.license; }
  var JINK = { "ohio-state": "#F3F5F7", alabama: "#F3F5F7", georgia: "#F3F5F7", michigan: "#FFCB05", "penn-state": "#FFFFFF", "notre-dame": "#E1B12C" };
  var AV = "photo";
  function publicMark(src, cls) {
    var mask = "url('" + src + "')";
    return '<span class="mark ' + cls + '" aria-hidden="true"><span class="rig"><img src="' + src + '" alt="" width="200" height="160" decoding="async"><span class="shine" style="-webkit-mask-image:' + mask + ';mask-image:' + mask + '"></span></span></span>';
  }
  function hasPhoto(p) {
    var rec = (window.PORTRAITS || {})[p.id];
    return !!(rec && rec.file);
  }
  function jerseyOf(p) {
    if (!p || p.jn == null || p.jn === "") return null;
    return String(p.jn);
  }
  function portrait(p, sid, kind) {
    var rec = (window.PORTRAITS || {})[p.id], th = THEME[sid];
    var cls = "port" + (kind === "lg" ? " port-lg" : "");
    var size = kind === "lg" ? 88 : kind === "roster" ? 72 : 40;
    var lazy = kind === "lg" ? 'decoding="async"' : 'loading="lazy" decoding="async"';
    var forceAv = AV === "avatar";
    if (rec && rec.file && !forceAv) {
      return '<span class="' + cls + '" style="--rim:' + th.sg + '" data-credit="' + esc(creditOf(rec)) + '" tabindex="0">' +
        '<img src="' + rec.file + '" width="' + size + '" height="' + size + '" alt="' + esc(name(p)) + '" ' + lazy + "></span>";
    }
    var num = jerseyOf(p), mark = num != null ? num : ini(p);
    var wide = num != null && mark.length > 1;
    var kindClass = num != null ? (wide ? " is-wide" : "") : " is-ini";
    var label = name(p) + (num != null ? ", number " + num : " avatar, " + ini(p));
    return '<span class="' + cls + ' port-av3" style="--jink:' + (JINK[sid] || "#F3F5F7") + '" title="' + esc(label) + '">' +
      '<img src="assets/avatars3d/web/' + sid + '-public.webp" width="' + size + '" height="' + size + '" alt="' + esc(label) + '" ' + lazy + ">" +
      '<span class="jnum' + kindClass + '" aria-hidden="true">' + esc(mark) + "</span></span>";
  }

  /* ---------- static chrome ---------- */
  // two extra Lucide icons (ISC), same stroke set as icons.js
  window.ICONS.send = '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>';
  window.ICONS.footprints = '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>';
  document.querySelectorAll("[data-ic]").forEach(function (el) { el.innerHTML = ic(el.getAttribute("data-ic")); });
  var seg = $("#schoolSeg");
  seg.innerHTML = ORDER.map(function (id) {
    return '<button type="button" data-sid="' + id + '" aria-pressed="false"><span class="pip" style="background:' + THEME[id].pg + '"></span><span>' + esc(NAMES[id]) + "</span></button>";
  }).join("");
  $("#updated").textContent = "Updated " + D.meta.built.replace(/ .*/, "");
  $("#weekPill").textContent = "Through Week " + CW[CW.length - 1] + ", Week " + PARTIAL.join(", ") + " in progress";

  /* ---------- background art ---------- */
  function fieldSVG() {
    var o = '<svg viewBox="0 0 1200 534" preserveAspectRatio="xMidYMid slice"><g stroke="rgba(228,236,248,.12)" fill="none">';
    o += '<rect x="2" y="2" width="1196" height="530" stroke-width="5"/>';
    for (var y = 0; y <= 100; y += 5) { var x = 100 + y * 10; o += '<line x1="' + x + '" y1="2" x2="' + x + '" y2="532" stroke-width="' + (y % 50 === 0 || y === 0 || y === 100 ? 5 : 3) + '"/>'; }
    for (y = 1; y < 100; y++) { if (y % 5) { x = 100 + y * 10; o += '<path d="M' + x + ',4v10M' + x + ',520v10M' + x + ',228v12M' + x + ',294v12" stroke-width="2"/>'; } }
    o += '</g><g fill="rgba(228,236,248,.045)" font-family="Big Shoulders, sans-serif" font-weight="800" font-size="62" text-anchor="middle">';
    [10, 20, 30, 40, 50, 40, 30, 20, 10].forEach(function (n, i) {
      var x = 200 + i * 100;
      o += '<text x="' + x + '" y="466">' + String(n).split("").join("\u2009") + "</text>";
      o += '<text x="' + x + '" y="68" transform="rotate(180 ' + x + ' 50)">' + String(n).split("").join("\u2009") + "</text>";
    });
    o += '</g><g fill="none" stroke="color-mix(in oklab, var(--ac) 55%, transparent)" stroke-width="4">';
    // end-zone diagonals in the school colour
    for (var k = -6; k < 12; k++) { o += '<path d="M' + (k * 40) + ',534L' + (k * 40 + 100) + ',0M' + (1100 + k * 40) + ',534L' + (1100 + k * 40 + 100) + ',0"/>'; }
    o += '</g></svg>';
    return o;
  }
  if ($("#fieldPlane")) $("#fieldPlane").innerHTML = fieldSVG();
  // keep the diagonals inside the end zones
  if ($("#fieldPlane")) (function () { var svg = $("#fieldPlane svg"); var ns = "http://www.w3.org/2000/svg";
    var defs = document.createElementNS(ns, "defs"); defs.innerHTML = '<clipPath id="ez"><rect x="0" y="0" width="100" height="534"/><rect x="1100" y="0" width="100" height="534"/></clipPath>'; svg.prepend(defs);
    svg.lastElementChild.setAttribute("clip-path", "url(#ez)"); svg.lastElementChild.setAttribute("opacity", ".45"); })();

  function playbookSVG() {
    var los = 740, o = '<svg viewBox="0 0 1440 1000" preserveAspectRatio="xMidYMid slice"><defs><filter id="chalkF" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter>' +
      '<marker id="ah" viewBox="0 0 12 12" refX="6" refY="6" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M1,1L11,6L1,11" fill="none" stroke="rgba(225,232,245,.14)" stroke-width="2.4" stroke-linecap="round"/></marker>' +
      '<marker id="ahk" viewBox="0 0 12 12" refX="6" refY="6" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M1,1L11,6L1,11" fill="none" stroke="color-mix(in oklab, var(--ac) 55%, transparent)" stroke-width="2.4" stroke-linecap="round"/></marker></defs>';
    o += '<path class="chalk" d="M120,' + los + 'H1320" stroke-dasharray="14 16"/>';
    var O = function (x, y) { return '<circle class="chalk" cx="' + x + '" cy="' + y + '" r="17"/>'; };
    var X = function (x, y) { return '<path class="chalk" d="M' + (x - 15) + ',' + (y - 15) + 'L' + (x + 15) + ',' + (y + 15) + 'M' + (x + 15) + ',' + (y - 15) + 'L' + (x - 15) + ',' + (y + 15) + '"/>'; };
    [600, 660, 720, 780, 840].forEach(function (x) { o += O(x, los + 34); });
    o += O(720, los + 110) + O(720, los + 190) + O(250, los + 34) + O(1200, los + 34) + O(1020, los + 50) + O(910, los + 40);
    [630, 690, 750, 810].forEach(function (x) { o += X(x, los - 40); });
    o += X(560, los - 60) + X(880, los - 60) + X(720, los - 150) + X(260, los - 90) + X(1190, los - 90) + X(520, los - 250) + X(940, los - 250);
    var routes = [
      ["M250," + (los + 10) + "V" + (los - 170) + "Q250," + (los - 200) + " 290," + (los - 210) + "L470," + (los - 270), 0, ""],          // post
      ["M1200," + (los + 10) + "V" + (los - 220) + "L1100," + (los - 250), .25, ""],                                                    // corner-in
      ["M1020," + (los + 26) + "V" + (los - 120) + "C1020," + (los - 260) + " 900," + (los - 300) + " 760," + (los - 330), .5, " key"], // the money route
      ["M910," + (los + 16) + "Q980," + (los - 40) + " 1060," + (los - 30), .7, ""],                                                    // flat
      ["M720," + (los + 170) + "Q640," + (los + 160) + " 470," + (los + 80), .9, ""]                                                    // swing
    ];
    routes.forEach(function (r) { o += '<path class="chalk route' + r[2] + '" d="' + r[0] + '" style="--d:' + r[1] + 's" marker-end="url(#' + (r[2] ? "ahk" : "ah") + ')"/>'; });
    // defender reads, dashed
    o += '<path class="chalk" d="M720,' + (los - 150) + 'Q760,' + (los - 260) + ' 690,' + (los - 330) + '" stroke-dasharray="6 12"/>';
    return o + "</svg>";
  }
  if ($("#bgC")) $("#bgC").innerHTML = playbookSVG();
  document.querySelectorAll("#bgC .route").forEach(function (p) { p.style.setProperty("--len", Math.ceil(p.getTotalLength())); });
  function replayRoutes() { var c = $("#bgC"); if (RM || !c) return; c.classList.add("replay"); void c.offsetWidth; c.classList.remove("replay"); }

  document.querySelectorAll(".bgseg button").forEach(function (b) {
    b.addEventListener("click", function () { setBg(b.getAttribute("data-bg")); });
  });
  function setBg(k) {
    if (k === "b") {
      var slot = document.querySelector(".bg-b");
      if (slot && !slot.querySelector("img")) {
        var im = document.createElement("img");
        im.src = "assets/img/leather-laces.webp";
        im.alt = "";
        im.width = 1280;
        im.height = 720;
        im.decoding = "async";
        slot.appendChild(im);
      }
    }
    document.documentElement.setAttribute("data-bg", k);
    document.querySelectorAll(".bgseg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-bg") === k)); });
    if (k === "c") replayRoutes();
  }
  function setAv(k) {
    AV = k === "avatar" ? "avatar" : "photo";
    document.documentElement.setAttribute("data-av", AV);
    document.querySelectorAll(".avseg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-av") === AV)); });
    if (typeof CURSID === "string") render(CURSID);
  }
  document.querySelectorAll(".avseg button").forEach(function (b) {
    b.addEventListener("click", function () { setAv(b.getAttribute("data-av")); });
  });

  /* ---------- ring gauge ---------- */
  function ring(o) {
    var R1 = 78, R2 = 60, c1 = 2 * Math.PI * R1, c2 = 2 * Math.PI * R2, f1 = o.played / o.n, f2 = o.act / o.n;
    return '<svg viewBox="0 0 176 176"><defs><filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      // pressed groove
      '<circle cx="88" cy="88" r="' + R1 + '" fill="none" stroke="#040405" stroke-width="12"/><circle cx="88" cy="88" r="' + (R1 + 6) + '" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="1"/>' +
      '<circle cx="88" cy="88" r="' + R2 + '" fill="none" stroke="#040405" stroke-width="8"/>' +
      '<circle class="arc1" cx="88" cy="88" r="' + R1 + '" fill="none" stroke="var(--ac)" stroke-width="6" stroke-linecap="round" transform="rotate(-90 88 88)" filter="url(#glow)" stroke-dasharray="' + c1 + '" stroke-dashoffset="' + (c1 * (1 - f1)) + '" style="transition:stroke-dashoffset .9s cubic-bezier(.16,1,.3,1)"/>' +
      '<circle class="arc2" cx="88" cy="88" r="' + R2 + '" fill="none" stroke="var(--ac2)" stroke-width="4" stroke-linecap="round" transform="rotate(-90 88 88)" stroke-dasharray="' + c2 + '" stroke-dashoffset="' + (c2 * (1 - f2)) + '" style="transition:stroke-dashoffset .9s cubic-bezier(.16,1,.3,1)"/></svg>' +
      '<div class="knob"><div><b>' + Math.round(f1 * 100) + '%</b><small>played</small></div></div>';
  }
  function updateRing(o) {
    var el = $("#ring");
    if (!el.firstChild) { el.innerHTML = ring(o); return; }
    var R1 = 78, R2 = 60, c1 = 2 * Math.PI * R1, c2 = 2 * Math.PI * R2;
    el.querySelector(".arc1").setAttribute("stroke-dashoffset", c1 * (1 - o.played / o.n));
    el.querySelector(".arc2").setAttribute("stroke-dashoffset", c2 * (1 - o.act / o.n));
    el.querySelector(".knob b").textContent = Math.round(o.played / o.n * 100) + "%";
  }

  /* ---------- area chart with morph ---------- */
  var chart = $("#chart"), svg = $("#chartSvg"), bub = $("#bubble");
  var cur = null, sel = CW.length - 1, YMAX = 200, anim = 0, AVG = [];
  function niceMax(v) { var m = Math.pow(10, Math.floor(Math.log10(v))), n = v / m; var st = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]; for (var i = 0; i < st.length; i++) if (n <= st[i]) return st[i] * m; return 10 * m; }
  function statScale() {   // one fixed scale per stat across all six schools, so a school switch compares honestly
    YMAX = niceMax(Math.max.apply(null, ORDER.map(function (id) { return Math.max.apply(null, school(id).ser[STAT]); })) * 1.08);
    AVG = CW.map(function (w, i) { return ORDER.reduce(function (a, id) { return a + school(id).ser[STAT][i]; }, 0) / ORDER.length; });
  }
  statScale();
  function geom() {
    var W = chart.clientWidth, H = chart.clientHeight, padL = 38, padR = 18, padT = 70, padB = 34;
    var slot = (W - padL - padR) / ALLW.length;
    return { W: W, H: H, padL: padL, padB: padB, padT: padT, x: function (i) { return padL + slot * (i + .5); }, y: function (v) { return padT + (H - padT - padB) * (1 - v / YMAX); }, slot: slot };
  }
  function smooth(pts) {                                   // Catmull-Rom to cubic Bezier
    var d = "M" + pts[0][0] + "," + pts[0][1];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, t = 6;
      d += "C" + (p1[0] + (p2[0] - p0[0]) / t).toFixed(1) + "," + (p1[1] + (p2[1] - p0[1]) / t).toFixed(1) + " " + (p2[0] - (p3[0] - p1[0]) / t).toFixed(1) + "," + (p2[1] - (p3[1] - p1[1]) / t).toFixed(1) + " " + p2[0].toFixed(1) + "," + p2[1].toFixed(1);
    }
    return d;
  }
  function drawChart(vals) {
    var g = geom(), base = g.H - g.padB, n = vals.length;
    var pts = vals.map(function (v, i) { return [g.x(i), g.y(v)]; });
    pts.unshift([0, g.y(vals[0] * .82)]);                  // bleed in from the rail like the reference
    var line = smooth(pts), lastX = pts[pts.length - 1][0];
    var o = '<defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ac)" stop-opacity=".30"/><stop offset=".7" stop-color="var(--ac)" stop-opacity=".05"/><stop offset="1" stop-color="var(--ac)" stop-opacity="0"/></linearGradient></defs>';
    for (var i = 0; i <= ALLW.length; i++) { var gx = g.padL + g.slot * i; o += '<line class="grid-v" x1="' + gx + '" y1="' + (g.padT - 30) + '" x2="' + gx + '" y2="' + base + '"/>'; }
    // the in-progress week, shaded like the reference's right-hand block
    var fx = g.padL + g.slot * n;
    o += '<rect class="future" x="' + fx + '" y="' + (g.padT - 30) + '" width="' + (g.W - fx) + '" height="' + (base - g.padT + 30) + '" rx="0"/>';
    o += '<text class="future-t" x="' + (fx + (g.W - fx) / 2) + '" y="' + (g.padT - 10) + '" text-anchor="middle">' + (g.slot < 44 ? "Live" : "In progress") + '</text>';
    o += '<path d="' + line + "L" + lastX + "," + base + "L0," + base + 'Z" fill="url(#ar)"/>';
    var ap = AVG.map(function (v, i) { return [g.x(i), g.y(v)]; }); ap.unshift([0, g.y(AVG[0] * .82)]);
    o += '<path class="avg" d="' + smooth(ap) + '"/>';
    o += '<path class="line" d="' + line + '"/>';
    var narrow = g.slot < 44;
    ALLW.forEach(function (w, i) { if (narrow && i % 2) return; o += '<text class="axis" x="' + g.x(i) + '" y="' + (base + 24) + '" text-anchor="middle">' + (narrow ? "" : "Wk ") + w + "</text>"; });
    [0, YMAX / 2, YMAX].forEach(function (v) { o += '<text class="axis" x="' + (g.padL - 10) + '" y="' + (g.y(v) + 4) + '" text-anchor="end" opacity=".8">' + fmt(v, v % 1 ? 1 : 0) + "</text>"; });
    var sx = g.x(sel), sy = g.y(vals[sel]);
    o += '<line class="guide" x1="' + sx + '" y1="' + sy + '" x2="' + sx + '" y2="' + base + '"/>';
    o += '<circle class="pt-halo" cx="' + sx + '" cy="' + sy + '" r="14"/><circle class="pt" cx="' + sx + '" cy="' + sy + '" r="6.5"/>';
    svg.setAttribute("viewBox", "0 0 " + g.W + " " + g.H);
    svg.innerHTML = o;
    var bw = bub.offsetWidth || 120; bub.style.left = Math.max(bw / 2 + 4, Math.min(g.W - bw / 2 - 4, sx)) + "px"; bub.style.top = sy + "px";
    var S = STATS[STAT];
    $("#bubVal").textContent = fmt(vals[sel], S.d) + " " + S.unit;
    $("#bubWk").textContent = "Week " + CW[sel] + " \u00B7 avg " + fmt(AVG[sel], STAT === "yds" || STAT === "tk" ? 0 : 1);
  }
  function morph(to) {
    if (!cur || RM) { cur = to.slice(); drawChart(cur); return; }
    var from = cur.slice(), t0 = performance.now(), dur = 900;
    cancelAnimationFrame(anim);
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      cur = from.map(function (v, i) { return v + (to[i] - v) * e; });
      drawChart(cur);
      if (k < 1) anim = requestAnimationFrame(step);
    })(t0);
  }
  function pick(i) {
    sel = Math.max(0, Math.min(CW.length - 1, i)); drawChart(cur);
    $("#chartLive").textContent = "Week " + CW[sel] + ": " + fmt(cur[sel], STATS[STAT].d) + " " + STATS[STAT].label.toLowerCase();
  }
  chart.addEventListener("pointermove", function (e) {
    var g = geom(), r = chart.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - g.padL) / g.slot);
    if (i !== sel && i >= 0 && i < CW.length) pick(i);
  });
  chart.addEventListener("pointerleave", function () { pick(CW.length - 1); });
  chart.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { pick(sel - 1); e.preventDefault(); }
    if (e.key === "ArrowRight") { pick(sel + 1); e.preventDefault(); }
  });
  window.addEventListener("resize", function () { if (cur) drawChart(cur); });

  /* ---------- render a school ---------- */
  function countUp(el, to, dec) {
    if (RM) { el.textContent = fmt(to, dec); return; }
    var from = parseFloat(el.getAttribute("data-v") || "0"), t0 = performance.now();
    el.setAttribute("data-v", to);
    (function step(now) { var k = Math.min(1, (now - t0) / 800), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e, dec); if (k < 1) requestAnimationFrame(step); })(t0);
  }
  var CURSID = "ohio-state";
  function render(sid, first) {
    CURSID = sid;
    var o = school(sid), th = THEME[sid], root = document.documentElement.style;
    root.setProperty("--ac", th.pg); root.setProperty("--ac-tx", th.pt); root.setProperty("--ac2", th.sg); root.setProperty("--ac2-tx", th.st);
    $("#keySchool").textContent = NAMES[sid];
    seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-sid") === sid)); });
    document.title = "Alumni Gridiron, " + NAMES[sid] + " alumni in the NFL";
    $("#schoolName").textContent = NAMES[sid];
    $("#helmet").innerHTML = publicMark("assets/img/marks/" + sid + "-public.webp", "is-helm");
    $("#railMark").innerHTML = publicMark("assets/img/marks/" + sid + "-shield-public.webp", "is-shield");
    var rY = rank(sid, function (s) { return s.yds; }), rT = rank(sid, function (s) { return s.td; }), rK = rank(sid, function (s) { return s.t.tk; });
    $("#heroSum").innerHTML = '<b class="n">' + o.n + "</b> " + esc(NAMES[sid]) + " alumni are on NFL rosters. Through Week " + CW[CW.length - 1] + " they have <b>" + fmt(o.yds) + " yards</b> (#" + rY + " of six schools), <b>" + o.td + " touchdowns</b> (#" + rT + ") and <b>" + fmt(o.t.tk) + " tackles</b> (#" + rK + ").";
    // gauge
    $("#hGauge").textContent = "Who played Week " + WEEK;
    updateRing(o);
    $("#legend").innerHTML = '<li><span class="dot" style="--c:var(--ac)"></span>Played Week ' + WEEK + "<b>" + o.played + "<small>of " + o.n + "</small></b></li>" +
      '<li><span class="dot" style="--c:var(--ac2)"></span>Active roster<b>' + o.act + "<small>of " + o.n + "</small></b></li>" +
      '<li><span class="dot" style="--c:var(--tx3)"></span>Games played<b>' + o.gp + "<small>season</small></b></li>";
    // KPIs: offense then defense
    var k = $("#kpis"), T = o.t;
    var KP = [
      ["goal", "Touchdowns", "td", o.td, T.ptd + " pass \u00B7 " + T.rtd + " rush \u00B7 " + T.rectd + " rec" + (T.dtd ? " \u00B7 " + T.dtd + " def" : ""), function (s) { return s.td; }],
      ["send", "Passing yards", "pyd", T.pyd, T.ptd + " TD", function (s) { return s.t.pyd; }],
      ["footprints", "Rushing yards", "ryd", T.ryd, T.rtd + " TD", function (s) { return s.t.ryd; }],
      ["target", "Receiving yards", "recyd", T.recyd, T.rectd + " TD", function (s) { return s.t.recyd; }],
      ["shield", "Tackles", "tk", T.tk, T.tfl + " for loss", function (s) { return s.t.tk; }],
      ["zap", "Sacks / INTs", "sk", null, T.pd + " passes defended", function (s) { return s.t.sk + s.t.dint; }]
    ];
    if (first) k.innerHTML = KP.map(function (x) {
      return '<div class="card kpi"><div class="card-in"><h2>' + ic(x[0]) + x[1] + '</h2><p class="v" data-k="' + x[2] + '">0</p><p class="s" data-s="' + x[2] + '"></p></div></div>';
    }).join("");
    KP.forEach(function (x) {
      var v = k.querySelector('[data-k="' + x[2] + '"]');
      if (x[3] === null) v.innerHTML = fmt(T.sk, T.sk % 1 ? 1 : 0) + ' <span>/</span> ' + T.dint; else countUp(v, x[3]);
      k.querySelector('[data-s="' + x[2] + '"]').innerHTML = "<em>#" + rank(sid, x[5]) + "</em> of 6 \u00B7 " + x[4];
    });
    // chart
    drawStat(true);
    // Alumni of the Week: most touchdowns, then most yards; defenders appear in the leaders below
    $("#hAotw").textContent = "Alumni of Week " + WEEK;
    if ($("#hLeaders")) $("#hLeaders").textContent = "Week " + WEEK + " leaders";
    var tdOf = function (r) { return r.ptd + r.rtd + r.rectd + r.dtd; }, ydOf = function (r) { return r.pyd + r.ryd + r.recyd; };
    var t = o.wk11.slice().sort(function (a, b) { return tdOf(b.r) - tdOf(a.r) || ydOf(b.r) - ydOf(a.r); })[0];
    if (!t) {
      $("#lead").innerHTML = "<p>No " + esc(NAMES[sid]) + " alumnus has a Week " + WEEK + " box score yet.</p>";
      $("#ranks").innerHTML = "";
    } else {
    var big = tdOf(t.r) ? [tdOf(t.r), tdOf(t.r) === 1 ? "touchdown" : "touchdowns"] : [ydOf(t.r), "yards"];
    var recLead = (window.PORTRAITS || {})[t.p.id];
    var numLead = jerseyOf(t.p);
    var credLead = (recLead && recLead.file && AV !== "avatar")
      ? esc(creditOf(recLead))
      : (numLead != null ? "Illustrated avatar, No. " + esc(numLead) + " (2026 nflverse weekly roster)" : "Illustrated avatar");
    $("#lead").innerHTML = publicMark("assets/img/marks/" + sid + "-shield-public.webp", "crest is-shield") + portrait(t.p, sid, "lg") +
      '<div class="who-block"><h3>' + esc(name(t.p)) + '</h3><div class="imp"><b>' + big[0] + "</b><small>" + big[1] + "</small></div>" +
      '<p class="who">' + esc(t.p.pos) + ' \u00B7 <span class="tag">' + esc(t.r.tm) + "</span> vs " + esc(t.r.opp) + "</p></div>" +
      '<p class="line">' + esc(statLine(t.r)) + "</p>" +
      '<p class="photo-credit">' + credLead + "</p>";
    // Week leaders by position-appropriate stat
    var CATS = [
      ["Passing", function (r) { return r.pyd; }, function (r) { return r.pyd + " yds"; }, function (r) { return r.cmp + "/" + r.att + ", " + r.ptd + " TD" + (r.int ? ", " + r.int + " INT" : ""); }],
      ["Rushing", function (r) { return r.ryd; }, function (r) { return r.ryd + " yds"; }, function (r) { return r.car + " car" + (r.rtd ? ", " + r.rtd + " TD" : ""); }],
      ["Receiving", function (r) { return r.recyd; }, function (r) { return r.recyd + " yds"; }, function (r) { return r.rec + " rec" + (r.rectd ? ", " + r.rectd + " TD" : ""); }],
      ["Tackles", function (r) { return r.tk + r.tfl * .01; }, function (r) { return r.tk + " tkl"; }, function (r) { return (r.tfl ? r.tfl + " TFL" : "") + (r.sk ? (r.tfl ? ", " : "") + fmt(r.sk, r.sk % 1 ? 1 : 0) + " sk" : "") || "solo + assisted"; }],
      ["Sacks", function (r) { return r.sk; }, function (r) { return fmt(r.sk, r.sk % 1 ? 1 : 0) + " sk"; }, function (r) { return r.tk + " tkl" + (r.tfl ? ", " + r.tfl + " TFL" : ""); }],
      ["Coverage", function (r) { return r.dint + r.pd * .01; }, function (r) { return r.dint ? r.dint + " INT" : r.pd + " PD"; }, function (r) { return r.dint ? (r.pd ? r.pd + " passes defended" : "interception") : "passes defended"; }]
    ];
    $("#ranks").innerHTML = CATS.map(function (c) {
      var best = o.wk11.filter(function (x) { return c[1](x.r) > 0; }).sort(function (a, b) { return c[1](b.r) - c[1](a.r); })[0];
      if (!best) return '<li class="none"><span class="cat">' + c[0] + '</span><span class="ini ini-empty" aria-hidden="true"></span><div><div class="nm">No ' + c[0].toLowerCase() + " this week</div></div><span></span></li>";
      return '<li><span class="cat">' + c[0] + '</span>' + portrait(best.p, sid, "sm") + '<div><div class="nm">' + esc(name(best.p)) + ' <span class="tag">' + esc(best.p.pos) + '</span></div><div class="sl">' + esc(best.r.tm) + " vs " + esc(best.r.opp) + " \u00B7 " + esc(c[3](best.r)) + '</div></div><span class="pv">' + esc(c[2](best.r)) + "</span></li>";
    }).join("");
    }
    // positions
    var max = Math.max.apply(null, Object.keys(POSN).map(function (g) { return o.pos[g] || 0; }));
    var pe = $("#pos");
    if (first) pe.innerHTML = Object.keys(POSN).map(function (g) { return '<li><span>' + POSN[g] + '</span><span class="tr"><span class="fl" data-g="' + g + '"></span></span><span class="c" data-c="' + g + '"></span></li>'; }).join("");
    Object.keys(POSN).forEach(function (g) {
      pe.querySelector('[data-g="' + g + '"]').style.setProperty("--w", ((o.pos[g] || 0) / Math.max(15, max) * 100) + "%");
      pe.querySelector('[data-c="' + g + '"]').textContent = o.pos[g] || 0;
    });
    if (!first && document.documentElement.getAttribute("data-bg") === "c") replayRoutes();
    renderRoster(sid, o, t);
    if (first) renderCredits();
    bindCards();
  }
  function renderRoster(sid, o) {
    var el = $("#roster"), sum = $("#rosterSum");
    var list = o.live.slice().sort(function (a, b) {
      var ap = hasPhoto(a) ? 0 : 1, bp = hasPhoto(b) ? 0 : 1;
      return ap - bp || name(a).localeCompare(name(b));
    });
    var photos = list.filter(hasPhoto).length;
    var note = AV === "avatar"
      ? "Jersey-number avatars for all " + list.length + " alumni. Numbers come from the 2026 nflverse weekly roster. Switch to Photos to see Wikimedia Commons portraits where one passed the license and face check."
      : photos + " Wikimedia Commons portraits (CC BY, CC BY-SA, CC0 or public domain) and " + (list.length - photos) + " jersey-number avatars. A missing photo means no usable free-licensed headshot was found, not that the number was guessed.";
    sum.textContent = note;
    el.innerHTML = list.map(function (p) {
      var rec = (window.PORTRAITS || {})[p.id], parts = nameParts(name(p));
      return '<div class="rp">' + portrait(p, sid, "roster") +
        '<div class="rn"><span class="fn">' + esc(parts[0]) + '</span><span class="ln">' + esc(parts[1]) + "</span></div>" +
        '<div class="rs">' + esc(p.pos) + " · " + esc(p.tm) + "</div>" +
        ((rec && rec.file && AV !== "avatar") ? "" : '<div class="fallback-flag">' + (jerseyOf(p) != null ? "No. " + esc(jerseyOf(p)) : "Avatar") + "</div>") +
        "</div>";
    }).join("");
  }
  function nameParts(n) {
    var parts = String(n).split(/\s+/);
    if (parts.length >= 3 && /^(Jr\.?|Sr\.?|II|III|IV)$/i.test(parts[parts.length - 1])) {
      return [parts.slice(0, -2).join(" "), parts.slice(-2).join(" ")];
    }
    if (parts.length === 1) return [parts[0], ""];
    return [parts[0], parts.slice(1).join(" ")];

  }
  function renderCredits() {
    var list = Object.keys(window.PORTRAITS || {}).map(function (id) { return window.PORTRAITS[id]; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
    $("#credits").innerHTML = list.map(function (r) {
      var lic = r.licenseUrl
        ? '<a href="' + esc(r.licenseUrl) + '" rel="noopener noreferrer">' + esc(r.license) + "</a>"
        : esc(r.license);
      return "<li><b>" + esc(r.name) + "</b>. Photo: " + esc(r.author) + ", " + lic +
        '. Source: <a href="' + esc(r.sourceUrl) + '" rel="noopener noreferrer">Wikimedia Commons</a>.</li>';
    }).join("");
  }
  function drawStat(first) {
    var S = STATS[STAT], sid = CURSID, oldMax = YMAX;
    statScale();
    if (cur && oldMax !== YMAX) cur = cur.map(function (v) { return v * YMAX / oldMax; });   // keep the line where it is, then morph
    $("#chartSub").textContent = "Weekly " + S.sub + ", all " + NAMES[sid] + " alumni, Weeks 1 to " + CW[CW.length - 1];
    $("#hChart").textContent = S.label + " by week";
    morph(school(sid).ser[STAT]);
    $("#chart").setAttribute("aria-label", "Weekly " + S.label.toLowerCase() + " for " + NAMES[sid] + " alumni. Use the arrow keys to read each week.");
    document.querySelectorAll("#statSeg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-stat") === STAT)); });
  }
  $("#statSeg").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; STAT = b.getAttribute("data-stat"); drawStat(); });

  function shareCard() {
    var sid = CURSID, o = school(sid), th = THEME[sid];
    var tdOf = function (r) { return r.ptd + r.rtd + r.rectd + r.dtd; };
    var ydOf = function (r) { return r.pyd + r.ryd + r.recyd; };
    var t = o.wk11.slice().sort(function (a, b) { return tdOf(b.r) - tdOf(a.r) || ydOf(b.r) - ydOf(a.r); })[0];
    var canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 630;
    var ctx = canvas.getContext("2d");
    var img = new Image();
    var btn = $("#shareBtn");
    img.onload = function () {
      var paint = function () {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, 1200, 630);
        ctx.fillStyle = "#131417";
        ctx.beginPath();
        ctx.roundRect(40, 36, 1120, 558, 36);
        ctx.fill();
        var maxW = 300, maxH = 380, sc = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
        var dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
        ctx.drawImage(img, 78, 110 + (maxH - dh) / 2, dw, dh);
        ctx.fillStyle = th.pt;
        ctx.font = "600 22px Archivo, sans-serif";
        ctx.fillText(NAMES[sid].toUpperCase() + "  ·  WEEK " + WEEK, 430, 130);
        ctx.fillStyle = "#e8eaed";
        ctx.font = "800 92px 'Big Shoulders', sans-serif";
        ctx.fillText(fmt(o.td) + " TD", 430, 230);
        ctx.fillStyle = "#a9aeb6";
        ctx.font = "700 34px 'Big Shoulders', sans-serif";
        ctx.fillText(fmt(o.yds) + " YDS    " + fmt(o.t.tk) + " TKL    " + fmt(o.t.sk, o.t.sk % 1 ? 1 : 0) + " SACKS", 430, 280);
        if (t) {
          ctx.fillStyle = "#e8eaed";
          ctx.font = "700 36px 'Big Shoulders', sans-serif";
          ctx.fillText(name(t.p), 430, 360);
          ctx.fillStyle = "#a9aeb6";
          ctx.font = "500 20px Archivo, sans-serif";
          var line = statLine(t.r), max = 640, words = line.split(" "), row = "", y = 400;
          words.forEach(function (w) {
            var trial = row ? row + " " + w : w;
            if (ctx.measureText(trial).width > max) { ctx.fillText(row, 430, y); y += 28; row = w; }
            else row = trial;
          });
          if (row) ctx.fillText(row, 430, y);
        }
        ctx.fillStyle = "#8e949d";
        ctx.font = "500 18px Archivo, sans-serif";
        ctx.fillText("Fan-made. Not affiliated with any school, conference, or the NFL. Stats: nflverse (CC-BY 4.0).", 78, 548);
        var a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = sid + "-week-" + WEEK + ".png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        if (btn) btn.textContent = "Share card";
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint); else paint();
    };
    img.onerror = function () { if (btn) btn.textContent = "Share card unavailable"; };
    if (btn) btn.textContent = "Building…";
    img.src = "assets/img/marks/" + sid + "-shield-public.webp";
  }

  /* ---------- hover: lift, tilt, school-colour glow ---------- */
  function bindCards() {
    document.querySelectorAll(".card").forEach(function (c) {
      if (c._b) return; c._b = 1;
      var inner = c.querySelector(".card-in");
      c.addEventListener("pointerenter", function () { c.classList.add("is-hot"); });
      c.addEventListener("pointerleave", function () { c.classList.remove("is-hot"); inner.style.setProperty("--rx", "0deg"); inner.style.setProperty("--ry", "0deg"); });
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        inner.style.setProperty("--mx", px * 100 + "%"); inner.style.setProperty("--my", py * 100 + "%");
        if (FINE && !RM) { var amp = r.width > 360 ? 2 : 4; inner.style.setProperty("--ry", ((px - .5) * amp * 2).toFixed(2) + "deg"); inner.style.setProperty("--rx", ((.5 - py) * amp * 2).toFixed(2) + "deg"); }
      });
      c.addEventListener("focusin", function () { c.classList.add("is-hot"); });
      c.addEventListener("focusout", function () { c.classList.remove("is-hot"); });
    });
  }

  /* ---------- field parallax with the pointer ---------- */
  if (FINE && !RM && $("#fieldPlane")) {
    var fp = $("#fieldPlane");
    window.addEventListener("pointermove", function (e) { fp.style.setProperty("--fx", ((e.clientX / window.innerWidth - .5) * -40).toFixed(1) + "px"); });
  }

  /* ---------- boot ---------- */
  function schoolFromLocation() {
    var q = new URLSearchParams(location.search);
    if (ORDER.indexOf(q.get("school")) > -1) return q.get("school");
    var m = (location.hash || "").match(/\/school\/([a-z0-9-]+)/);
    if (m && ORDER.indexOf(m[1]) > -1) return m[1];
    return "ohio-state";
  }
  function rememberSchool(sid) {
    var next = "#/school/" + sid;
    if (location.hash !== next) history.replaceState(null, "", next + location.search);
  }
  seg.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    var sid = b.getAttribute("data-sid");
    rememberSchool(sid);
    render(sid);
  });
  var shareBtn = $("#shareBtn");
  if (shareBtn) shareBtn.addEventListener("click", shareCard);
  var q = new URLSearchParams(location.search);
  var bgq = (q.get("bg") || "").toLowerCase();
  setBg(bgq === "black" || bgq === "k" ? "k" : "b");
  if (q.get("av") === "avatar") { AV = "avatar"; document.documentElement.setAttribute("data-av", "avatar"); document.querySelectorAll(".avseg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-av") === "avatar")); }); }
  if (!RM) document.documentElement.classList.add("boot");
  render(schoolFromLocation(), true);
  window.addEventListener("hashchange", function () {
    var sid = schoolFromLocation();
    if (sid !== CURSID) render(sid);
  });
  requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.remove("boot"); }); });
  window.__render = render; window.__setBg = setBg; window.__setAv = setAv; window.__share = shareCard;
})();
