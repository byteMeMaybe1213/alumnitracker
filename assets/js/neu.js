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
  var PAY_NOTE = "Approximate. Source: Over The Cap via nflverse. Not official payroll.";
  function moneyShort(dollars) {
    var n = Math.abs(Number(dollars) || 0), div = 1, unit = "";
    if (n >= 1e9) { div = 1e9; unit = "B"; }
    else if (n >= 1e6) { div = 1e6; unit = "M"; }
    else if (n >= 1e3) { div = 1e3; unit = "K"; }
    var q = n / div, digits = q >= 100 || div === 1 ? 0 : 1;
    return (dollars < 0 ? "-" : "") + "$" + q.toFixed(digits).replace(/\.0$/, "") + unit;
  }
  function moneyEst(dollars, perYear) {
    if (dollars == null || isNaN(dollars)) return "n/a";
    return "Est. ~" + moneyShort(dollars) + (perYear ? "/yr" : "");
  }

  /* ---------- data ---------- */
  var DEF_PG = { DL: 1, LB: 1, DB: 1 };
  var PG = {};
  D.players.forEach(function (p) { PG[p.id] = p.pg; });
  var ST = {};
  Object.keys(D.stats).forEach(function (id) {
    var defender = !!DEF_PG[PG[id]];
    ST[id] = D.stats[id].map(function (r) {
      var o = {};
      F.forEach(function (f, i) { o[f] = r[i]; });
      o.tk = o.tks + o.tka;
      if (!defender) o.sk = 0;
      return o;
    });
  });
  var cache = {};
  var STATS = {   // chart stats: weekly value from one stat row
    yds: { label: "Yards", unit: "yds", d: 0, f: function (r) { return r.pyd + r.ryd + r.recyd; }, sub: "passing + rushing + receiving yards" },
    td:  { label: "TDs", unit: "TD", d: 0, f: function (r) { return r.ptd + r.rtd + r.rectd + r.dtd; }, sub: "passing, rushing, receiving and defensive touchdowns" },
    tk:  { label: "Tackles", unit: "tkl", d: 0, f: function (r) { return r.tk; }, sub: "solo + assisted tackles" },
    sk:  { label: "Sacks", unit: "sk", d: 1, f: function (r) { return r.sk; }, sub: "defensive sacks" }
  };
  var STAT = "yds";
  function school(sid) {                                  // counting rule: final school; alumni in the league now
    if (cache[sid]) return cache[sid];
    var live = D.players.filter(function (p) { return ((p.m[sid] || 0) & 2) && p.lg; });
    var o = { sid: sid, live: live, n: live.length, act: 0, played: 0, gp: 0, pos: {}, wk11: [],
      t: { pyd: 0, ryd: 0, recyd: 0, ptd: 0, rtd: 0, rectd: 0, dtd: 0, tk: 0, tfl: 0, sk: 0, dint: 0, pd: 0 }, ser: {} };
    Object.keys(STATS).forEach(function (k) { o.ser[k] = CW.map(function () { return 0; }); });
    o.apy = 0; o.cval = 0; o.rval = 0;
    live.forEach(function (p) {
      if (p.st === "Active") o.act++;
      if (p.apy) { o.apy += p.apy; o.cval += p.cv || 0; }
      if (p.rv) o.rval += p.rv;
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
    if (rec && rec.file) {
      var focus = kind === "tip" ? "" : ' tabindex="0"';
      return '<span class="' + cls + '" style="--rim:' + th.sg + '" data-credit="' + esc(creditOf(rec)) + '"' + focus + ">" +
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
  window.ICONS.banknote = '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>';
  window.ICONS.send = '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>';
  window.ICONS.footprints = '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>';
  document.querySelectorAll("[data-ic]").forEach(function (el) { el.innerHTML = ic(el.getAttribute("data-ic")); });
  var seg = $("#schoolMarquee");
  var track = document.createElement("div");
  track.className = "school-track";
  track.id = "schoolTrack";
  seg.appendChild(track);
  function schoolButton(id, clone) {
    return '<button type="button" data-sid="' + id + '"' + (clone ? ' tabindex="-1"' : "") + ' aria-pressed="false"><span class="pip" style="background:' + THEME[id].pg + '"></span><span>' + esc(NAMES[id]) + "</span></button>";
  }
  function schoolSetHTML(clone) { return ORDER.map(function (id) { return schoolButton(id, clone); }).join(""); }
  var realSet = document.createElement("div");
  realSet.className = "school-set";
  realSet.setAttribute("role", "group");
  realSet.setAttribute("aria-label", "School");
  realSet.innerHTML = schoolSetHTML(false);
  track.appendChild(realSet);
  var cloneSet = null, loopW = 0, march = 0, marchLast = 0;
  var marchPause = { hover: false, focus: false, touch: false };
  function marchPaused() { return RM || marchPause.hover || marchPause.focus || marchPause.touch; }
  function placeMarch() { track.style.transform = RM ? "" : "translate3d(" + (-march) + "px,0,0)"; }
  function fillMarch() {
    if (RM) { if (cloneSet) { cloneSet.remove(); cloneSet = null; } loopW = 0; placeMarch(); return; }
    var one = realSet.getBoundingClientRect().width;
    if (one < 8) return;
    var copies = Math.max(1, Math.ceil(seg.clientWidth / one));
    if (!cloneSet) {
      cloneSet = document.createElement("div");
      cloneSet.className = "school-set is-clone";
      cloneSet.setAttribute("aria-hidden", "true");
      track.appendChild(cloneSet);
    }
    if (cloneSet.childElementCount !== copies * ORDER.length) {
      var html = "";
      for (var c = 0; c < copies; c++) html += schoolSetHTML(true);
      cloneSet.innerHTML = html;
    }
    loopW = cloneSet.getBoundingClientRect().left - realSet.getBoundingClientRect().left;
    if (loopW < 8) loopW = one;
  }
  function revealSchool(btn) {
    if (!btn) return;
    if (RM) { btn.scrollIntoView({ block: "nearest", inline: "nearest" }); return; }
    fillMarch();
    var box = seg.getBoundingClientRect(), b = btn.getBoundingClientRect();
    if (b.left >= box.left + 18 && b.right <= box.right - 18) return;
    var local = b.left - track.getBoundingClientRect().left;
    march = local - 20;
    if (loopW > 0) march = ((march % loopW) + loopW) % loopW;
    placeMarch();
  }
  function marchFrame(now) {
    if (!marchLast) marchLast = now;
    var dt = Math.min(0.05, (now - marchLast) / 1000);
    marchLast = now;
    if (!marchPaused() && loopW > 0) {
      march = (march + dt * 30) % loopW;
      placeMarch();
    }
    requestAnimationFrame(marchFrame);
  }
  seg.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") marchPause.hover = true; });
  seg.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") marchPause.hover = false; });
  seg.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse") marchPause.touch = true; });
  seg.addEventListener("pointerup", function () { marchPause.touch = false; });
  seg.addEventListener("pointercancel", function () { marchPause.touch = false; });
  seg.addEventListener("focusin", function (e) {
    marchPause.focus = true;
    revealSchool(e.target.closest && e.target.closest("button"));
  });
  seg.addEventListener("focusout", function (e) {
    if (!seg.contains(e.relatedTarget)) marchPause.focus = false;
  });
  requestAnimationFrame(function () { fillMarch(); if (!RM) requestAnimationFrame(marchFrame); });
  window.addEventListener("resize", function () { fillMarch(); });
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
    var W = chart.clientWidth, H = chart.clientHeight, padL = 54, padR = 18, padT = 70, padB = 34;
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
  var avgShown = null, scrub = false, whoKey = "", chartReady = RM, drawT = RM ? 1 : 0;
  function easeIO(k) {
    if (k <= 0) return 0;
    if (k >= 1) return 1;
    return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  }
  var aotwCache = {};
  function alumnusOfWeek(sid, week) {
    var key = sid + ":" + week;
    if (Object.prototype.hasOwnProperty.call(aotwCache, key)) return aotwCache[key];
    var rows = [];
    school(sid).live.forEach(function (p) {
      (ST[p.id] || []).forEach(function (r) { if (r.w === week) rows.push({ p: p, r: r }); });
    });
    var tdOf = function (r) { return r.ptd + r.rtd + r.rectd + r.dtd; };
    var ydOf = function (r) { return r.pyd + r.ryd + r.recyd; };
    rows.sort(function (a, b) { return tdOf(b.r) - tdOf(a.r) || ydOf(b.r) - ydOf(a.r); });
    return (aotwCache[key] = rows[0] || null);
  }
  function drawChart(vals, avgLine) {
    if (avgLine) avgShown = avgLine;
    var avgUse = avgShown || AVG;
    var g = geom(), base = g.H - g.padB, n = vals.length, bleed = 18;
    var pts = vals.map(function (v, i) { return [g.x(i), g.y(v)]; });
    pts.unshift([bleed, g.y((vals[0] || 0) * .82)]);
    var line = smooth(pts), lastX = pts[pts.length - 1][0];
    var revealing = !RM && !scrub && drawT < 1;
    var fin = revealing ? Math.max(0, (drawT - 0.88) / 0.12) : 1;
    var pop = fin <= 0 ? 0 : 0.62 + 0.38 * (1 - Math.pow(1 - Math.min(1, fin), 3));
    var o = '<defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ac)" stop-opacity=".30"/><stop offset=".7" stop-color="var(--ac)" stop-opacity=".05"/><stop offset="1" stop-color="var(--ac)" stop-opacity="0"/></linearGradient>';
    if (revealing) {
      o += '<clipPath id="areaClip" clipPathUnits="userSpaceOnUse"><rect class="area-clip" x="0" y="0" width="0" height="' + g.H + '"/></clipPath>';
      o += '<clipPath id="avgClip" clipPathUnits="userSpaceOnUse"><rect class="avg-clip" x="0" y="0" width="0" height="' + g.H + '"/></clipPath>';
    }
    o += "</defs>";
    var mid = (g.padT + base) / 2;
    o += '<text class="axis axis-name" text-anchor="middle" transform="translate(14 ' + mid.toFixed(1) + ') rotate(-90)">' + esc(STATS[STAT].label) + "</text>";
    for (var i = 0; i <= ALLW.length; i++) { var gx = g.padL + g.slot * i; o += '<line class="grid-v" x1="' + gx + '" y1="' + (g.padT - 30) + '" x2="' + gx + '" y2="' + base + '"/>'; }
    var fx = g.padL + g.slot * n;
    o += '<rect class="future" x="' + fx + '" y="' + (g.padT - 30) + '" width="' + Math.max(0, g.W - fx) + '" height="' + (base - g.padT + 30) + '" rx="0"/>';
    o += '<text class="future-t" x="' + (fx + (g.W - fx) / 2) + '" y="' + (g.padT - 10) + '" text-anchor="middle">' + (g.slot < 44 ? "Live" : "In progress") + '</text>';
    o += '<path class="area" d="' + line + "L" + lastX + "," + base + "L" + bleed + "," + base + 'Z" fill="url(#ar)"' + (revealing ? ' clip-path="url(#areaClip)"' : "") + "/>";
    var ap = avgUse.map(function (v, i) { return [g.x(i), g.y(v)]; }); ap.unshift([bleed, g.y((avgUse[0] || 0) * .82)]);
    o += '<path class="avg" d="' + smooth(ap) + '"' + (revealing ? ' clip-path="url(#avgClip)"' : "") + "/>";
    o += '<path class="line" d="' + line + '"/>';
    var narrow = g.slot < 44;
    ALLW.forEach(function (w, i) { if (narrow && i % 2) return; o += '<text class="axis" x="' + g.x(i) + '" y="' + (base + 24) + '" text-anchor="middle">' + (narrow ? "" : "Wk ") + w + "</text>"; });
    [0, YMAX / 2, YMAX].forEach(function (v) { o += '<text class="axis" x="' + (g.padL - 8) + '" y="' + (g.y(v) + 4) + '" text-anchor="end" opacity=".8">' + fmt(v, v % 1 ? 1 : 0) + "</text>"; });
    var sx = g.x(sel), sy = g.y(vals[sel] || 0);
    o += '<line class="guide" x1="' + sx + '" y1="' + (g.padT - 8) + '" x2="' + sx + '" y2="' + base + '" opacity="' + fin.toFixed(3) + '"/>';
    o += '<circle class="pt-halo" cx="' + sx + '" cy="' + sy + '" r="' + (14 * pop).toFixed(2) + '" opacity="' + fin.toFixed(3) + '"/><circle class="pt" cx="' + sx + '" cy="' + sy + '" r="' + (6.5 * pop).toFixed(2) + '" opacity="' + fin.toFixed(3) + '"/>';
    svg.setAttribute("viewBox", "0 0 " + g.W + " " + g.H);
    svg.innerHTML = o;
    chart.classList.toggle("is-drawing", revealing);
    if (revealing) {
      var lineEl = svg.querySelector(".line"), avgEl = svg.querySelector(".avg");
      var len = lineEl.getTotalLength() || 1, schoolP = easeIO(Math.min(1, drawT / 0.84));
      var avgP = easeIO(Math.min(1, Math.max(0, (drawT - 0.12) / 0.84)));
      lineEl.setAttribute("stroke-dasharray", len.toFixed(1));
      lineEl.setAttribute("stroke-dashoffset", ((1 - schoolP) * len + (schoolP < 0.02 ? 8 : 0)).toFixed(1));
      var head = lineEl.getPointAtLength(Math.max(0, Math.min(len, schoolP * len)));
      svg.querySelector(".area-clip").setAttribute("width", schoolP < 0.02 ? "0" : head.x.toFixed(1));
      var aLen = avgEl.getTotalLength() || 1;
      var aHead = avgEl.getPointAtLength(Math.max(0, Math.min(aLen, avgP * aLen)));
      svg.querySelector(".avg-clip").setAttribute("width", avgP <= 0 ? "0" : aHead.x.toFixed(1));
    }
    bub.style.opacity = revealing ? String(fin) : "";
    bub.style.setProperty("--pop", revealing ? String(0.86 + 0.14 * Math.min(1, fin)) : "1");
    var S = STATS[STAT];
    $("#bubVal").textContent = fmt(vals[sel] || 0, S.d) + " " + S.unit;
    var avgNow = avgUse[sel] || 0;
    $("#bubWk").textContent = "Week " + CW[sel] + " \u00B7 avg " + fmt(scrub ? AVG[sel] : avgNow, STAT === "yds" || STAT === "tk" ? 0 : 1);
    var who = $("#bubWho");
    var key = scrub ? CURSID + ":" + CW[sel] : "";
    if (!scrub) {
      if (bub.classList.contains("is-scrub") || whoKey) {
        who.hidden = true; who.innerHTML = ""; bub.classList.remove("is-scrub");
      }
      whoKey = "";
    } else if (key !== whoKey) {
      whoKey = key;
      var star = alumnusOfWeek(CURSID, CW[sel]);
      bub.classList.add("is-scrub");
      if (!star) { who.hidden = true; who.innerHTML = ""; }
      else {
        who.hidden = false;
        who.innerHTML = portrait(star.p, CURSID, "tip") +
          '<div><b class="bn">' + esc(name(star.p)) + "</b>" +
          '<span class="bm">' + esc(star.p.pos) + " \u00B7 " + esc(star.r.tm) + " vs " + esc(star.r.opp) + "</span>" +
          '<span class="bl">' + esc(statLine(star.r)) + "</span></div>";
      }
    }
    var bw = Math.max(bub.offsetWidth || 0, scrub ? Math.min(280, g.W - 16) : 0) || 120;
    bub.style.left = Math.max(bw / 2 + 4, Math.min(g.W - bw / 2 - 4, sx)) + "px";
    bub.style.top = sy + "px";
    bub.classList.toggle("is-below", sy < 120);
  }
  function morph(to) {
    avgShown = null;
    drawT = 1;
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
  function finishDraw() {
    if (drawT >= 1) return;
    drawT = 1;
    cancelAnimationFrame(anim);
  }
  function drawIn(to) {
    cur = to.slice();
    avgShown = null;
    whoKey = "";
    sel = CW.length - 1;
    scrub = false;
    if (RM) { drawT = 1; drawChart(cur); return; }
    cancelAnimationFrame(anim);
    var t0 = performance.now(), dur = 1500;
    (function step(now) {
      drawT = Math.min(1, (now - t0) / dur);
      drawChart(cur);
      if (drawT < 1) anim = requestAnimationFrame(step);
      else {
        var S = STATS[STAT];
        $("#chartLive").textContent = "Week " + CW[sel] + ": " + fmt(cur[sel] || 0, S.d) + " " + S.label.toLowerCase();
      }
    })(t0);
  }
  function pick(i) {
    sel = Math.max(0, Math.min(CW.length - 1, i));
    if (!cur) return;
    whoKey = "";
    drawChart(cur);
    var S = STATS[STAT];
    var line = "Week " + CW[sel] + ": " + fmt(cur[sel] || 0, S.d) + " " + S.label.toLowerCase();
    if (scrub) {
      var star = alumnusOfWeek(CURSID, CW[sel]);
      if (star) line += ". Alumni of the week: " + name(star.p) + ", " + star.p.pos + ", " + star.r.tm + " vs " + star.r.opp + ".";
    }
    $("#chartLive").textContent = line;
  }
  function weekFromEvent(e) {
    var g = geom(), r = chart.getBoundingClientRect();
    return Math.floor((e.clientX - r.left - g.padL) / g.slot);
  }
  function endScrub() { scrub = false; whoKey = ""; pick(CW.length - 1); }
  chart.addEventListener("pointermove", function (e) {
    finishDraw();
    scrub = true;
    var i = weekFromEvent(e);
    if (i >= 0 && i < CW.length) pick(i);
  });
  chart.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && document.activeElement !== chart) endScrub(); });
  chart.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    finishDraw();
    scrub = true;
    try { chart.setPointerCapture(e.pointerId); } catch (err) {}
    var i = weekFromEvent(e);
    if (i >= 0 && i < CW.length) pick(i);
  });
  chart.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") endScrub(); });
  chart.addEventListener("pointercancel", function () { endScrub(); });
  chart.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      finishDraw();
      scrub = true;
      pick(sel + (e.key === "ArrowLeft" ? -1 : 1));
      e.preventDefault();
    }
  });
  chart.addEventListener("blur", function () { if (scrub) endScrub(); });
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
    $("#hGauge").textContent = NAMES[sid] + " Alumni Who Played Week " + WEEK;
    $("#hRoster").textContent = NAMES[sid] + " Alumni on NFL Rosters";
    var cmpHref = "#/compare/" + [sid].concat(ORDER.filter(function (id) { return id !== sid; }).slice(0, 2)).join(",") + "/yds,td,tk,sk/total";
    if ($("#compareLink")) $("#compareLink").setAttribute("href", cmpHref);
    if ($("#navDash")) $("#navDash").setAttribute("href", "#/school/" + sid);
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
    var earners = o.live.filter(function (p) { return p.apy; }).sort(function (a, b) { return b.apy - a.apy; }).slice(0, 3);
    var earnHtml = earners.length ? earners.map(function (p) {
      return "<li>" + portrait(p, sid, "tip") + '<div><div class="nm">' + esc(name(p)) + '</div><div class="sub">' + esc(p.pos) + " \u00B7 " + esc(p.tm) + '</div></div><span class="pv">' + moneyEst(p.apy, true) + "</span></li>";
    }).join("") : '<li><div class="sub">No current contract on file.</div></li>';
    if (first) k.innerHTML = '<div class="card kpi kpi-pay"><div class="card-in"><h2>' + ic("banknote") + 'Est. earnings / yr</h2><p class="v" data-k="apy"></p><p class="s" data-s="apy"></p><p class="note">' + PAY_NOTE + '</p><button type="button" class="earn-toggle" aria-expanded="false" aria-controls="earnList">Top earners</button><ol class="earners" id="earnList">' + earnHtml + "</ol></div></div>" + KP.map(function (x) {
      return '<div class="card kpi"><div class="card-in"><h2>' + ic(x[0]) + x[1] + '</h2><p class="v" data-k="' + x[2] + '">0</p><p class="s" data-s="' + x[2] + '"></p></div></div>';
    }).join("");
    else {
      var list = k.querySelector(".earners");
      if (list) list.innerHTML = earnHtml;
    }
    if (!k._earn) {
      k._earn = true;
      k.addEventListener("click", function (e) {
        var b = e.target.closest(".earn-toggle");
        if (!b) return;
        var card = b.closest(".kpi-pay");
        var open = !card.classList.contains("is-open");
        card.classList.toggle("is-open", open);
        b.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }
    var payEl = k.querySelector('[data-k="apy"]');
    if (payEl) payEl.textContent = moneyEst(o.apy, true);
    var paySub = k.querySelector('[data-s="apy"]');
    if (paySub) paySub.innerHTML = "<em>#" + rank(sid, function (s) { return s.apy; }) + "</em> of " + ORDER.length + " \u00B7 current contracts";
    KP.forEach(function (x) {
      var v = k.querySelector('[data-k="' + x[2] + '"]');
      if (x[3] === null) v.innerHTML = fmt(T.sk, T.sk % 1 ? 1 : 0) + ' <span>/</span> ' + T.dint; else countUp(v, x[3]);
      k.querySelector('[data-s="' + x[2] + '"]').innerHTML = "<em>#" + rank(sid, x[5]) + "</em> of 6 \u00B7 " + x[4];
    });
    // chart
    drawStat(true);
    // Alumni of the Week: most touchdowns, then most yards; defenders appear in the leaders below
    $("#hAotw").textContent = NAMES[sid] + " Alumni of Week " + WEEK;
    if ($("#hLeaders")) $("#hLeaders").textContent = NAMES[sid] + " Week " + WEEK + " Leaders";
    if ($("#hPos")) $("#hPos").textContent = NAMES[sid] + " Alumni by Position";
    var tdOf = function (r) { return r.ptd + r.rtd + r.rectd + r.dtd; }, ydOf = function (r) { return r.pyd + r.ryd + r.recyd; };
    var t = o.wk11.slice().sort(function (a, b) { return tdOf(b.r) - tdOf(a.r) || ydOf(b.r) - ydOf(a.r); })[0];
    if (!t) {
      $("#lead").innerHTML = "<p>No " + esc(NAMES[sid]) + " alumnus has a Week " + WEEK + " box score yet.</p>";
      $("#ranks").innerHTML = "";
    } else {
    var big = tdOf(t.r) ? [tdOf(t.r), tdOf(t.r) === 1 ? "touchdown" : "touchdowns"] : [ydOf(t.r), "yards"];
    var recLead = (window.PORTRAITS || {})[t.p.id];
    var numLead = jerseyOf(t.p);
    var credLead = (recLead && recLead.file)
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
    renderRoster(sid, o);
    if (first) renderCredits();
    bindCards();
  }
  var ROSTER_PAGE = 10;
  var rosterState = { sid: "", stat: "", pos: "ALL", q: "", shown: ROSTER_PAGE };
  var rosterBound = false;
  function seasonOf(p, key) {
    var n = 0;
    (ST[p.id] || []).forEach(function (r) {
      if (CW.indexOf(r.w) < 0) return;
      if (key === "yds") n += r.pyd + r.ryd + r.recyd;
      else if (key === "td") n += r.ptd + r.rtd + r.rectd + r.dtd;
      else if (key === "tk") n += r.tk;
      else n += r.sk || 0;
    });
    return n;
  }
  function rosterMetric() {
    if (STAT === "td") return { name: "touchdowns", say: function (n) { return fmt(n) + " TD"; } };
    if (STAT === "tk") return { name: "tackles", say: function (n) { return fmt(n) + " tkl"; } };
    if (STAT === "sk") return { name: "defensive sacks", say: function (n) { return fmt(n, n % 1 ? 1 : 0) + " sk"; } };
    return { name: "yards", say: function (n) { return fmt(n) + " yds"; } };
  }
  function bindRoster() {
    if (rosterBound) return;
    rosterBound = true;
    $("#rosterChips").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      rosterState.pos = b.getAttribute("data-pos");
      rosterState.shown = ROSTER_PAGE;
      renderRoster(CURSID, school(CURSID));
    });
    $("#rosterQ").addEventListener("input", function () {
      rosterState.q = this.value;
      rosterState.shown = ROSTER_PAGE;
      renderRoster(CURSID, school(CURSID));
    });
    $("#rosterMore").addEventListener("click", function () {
      rosterState.shown += ROSTER_PAGE;
      renderRoster(CURSID, school(CURSID));
    });
  }
  function renderRoster(sid, o) {
    bindRoster();
    if (rosterState.sid !== sid) {
      rosterState.sid = sid;
      rosterState.pos = "ALL";
      rosterState.q = "";
      rosterState.shown = ROSTER_PAGE;
      var field = $("#rosterQ");
      if (field) field.value = "";
    }
    if (rosterState.stat !== STAT) {
      rosterState.stat = STAT;
      rosterState.shown = ROSTER_PAGE;
    }
    var chips = $("#rosterChips");
    chips.innerHTML = '<button type="button" data-pos="ALL" aria-pressed="' + (rosterState.pos === "ALL") + '">All</button>' +
      Object.keys(POSN).filter(function (g) { return o.pos[g]; }).map(function (g) {
        return '<button type="button" data-pos="' + g + '" aria-pressed="' + (rosterState.pos === g) + '">' + POSN[g] + "</button>";
      }).join("");
    var q = rosterState.q.trim().toLowerCase();
    var list = o.live.filter(function (p) {
      if (rosterState.pos !== "ALL" && p.pg !== rosterState.pos) return false;
      if (q && name(p).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    list.sort(function (a, b) { return seasonOf(b, STAT) - seasonOf(a, STAT) || name(a).localeCompare(name(b)); });
    var shown = list.slice(0, rosterState.shown);
    var met = rosterMetric();
    var key = $("#rosterKey");
    if (!list.length) key.textContent = "No alumni match that filter.";
    else if (shown.length < list.length) key.textContent = "Highest " + met.name + " first. Showing " + shown.length + " of " + list.length + ".";
    else key.textContent = "Showing all " + list.length + ", highest " + met.name + " first.";
    $("#roster").innerHTML = shown.map(function (p) {
      var rec = (window.PORTRAITS || {})[p.id], parts = nameParts(name(p));
      return '<div class="rp">' + portrait(p, sid, "roster") +
        '<div class="rn"><span class="fn">' + esc(parts[0]) + '</span><span class="ln">' + esc(parts[1]) + "</span></div>" +
        '<div class="rs">' + esc(p.pos) + " · " + esc(p.tm) + "</div>" +
        '<div class="rv">' + met.say(seasonOf(p, STAT)) + "</div>" +
        ((rec && rec.file) ? "" : '<div class="fallback-flag">' + (jerseyOf(p) != null ? "No. " + esc(jerseyOf(p)) : "Avatar") + "</div>") +
        "</div>";
    }).join("");
    var more = $("#rosterMoreWrap");
    more.hidden = shown.length >= list.length;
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
  function drawStat(opts) {
    opts = opts || {};
    var S = STATS[STAT], sid = CURSID, oldMax = YMAX;
    statScale();
    if (cur && oldMax !== YMAX && !opts.draw) cur = cur.map(function (v) { return v * YMAX / oldMax; });
    $("#chartSub").textContent = "Weekly " + S.sub + ", all " + NAMES[sid] + " alumni, Weeks 1 to " + CW[CW.length - 1];
    $("#hChart").textContent = NAMES[sid] + " " + S.label + " by Week";
    var to = school(sid).ser[STAT].slice();
    if (!chartReady) {
      cur = to.slice();
      drawT = 0;
      drawChart(cur);
    } else if (opts.draw) drawIn(to);
    else morph(to);
    $("#chart").setAttribute("aria-label", "Weekly " + S.label.toLowerCase() + " for " + NAMES[sid] + " alumni. The vertical axis is " + S.label + ". Use the arrow keys to read each week.");
    document.querySelectorAll("#statSeg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-stat") === STAT)); });
  }
  $("#statSeg").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; STAT = b.getAttribute("data-stat"); drawStat({ draw: true }); renderRoster(CURSID, school(CURSID)); });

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

  /* ---------- compare: a recruit lining up schools ---------- */
  var CMP_DEFS = {
    yds: { label: "Yards", group: "Season", higher: true, scale: true, unit: "yds", digits: 0, pd: 1, player: "yds", take: function (o) { return o.yds; } },
    td: { label: "TDs", group: "Season", higher: true, scale: true, unit: "TD", digits: 0, pd: 2, player: "td", take: function (o) { return o.td; } },
    tk: { label: "Tackles", group: "Season", higher: true, scale: true, unit: "tkl", digits: 0, pd: 1, player: "tk", take: function (o) { return o.t.tk; } },
    sk: { label: "Defensive sacks", group: "Season", higher: true, scale: true, unit: "sk", digits: 1, pd: 2, player: "sk", take: function (o) { return o.t.sk; } },
    int: { label: "INTs", group: "Season", higher: true, scale: true, unit: "INT", digits: 0, pd: 1, player: "int", take: function (o) { return o.t.dint; } },
    n: { label: "Alumni on rosters", group: "Roster", higher: true, scale: false, unit: "", digits: 0, take: function (o) { return o.n; } },
    act: { label: "Active roster", group: "Roster", higher: true, scale: true, pair: true, unit: "", digits: 0, pd: 1, take: function (o) { return o.act; } },
    played: { label: "Played Week " + WEEK, group: "Roster", higher: true, scale: true, pair: true, unit: "", digits: 0, pd: 1, take: function (o) { return o.played; } },
    pos: { label: "Alumni by position", group: "Roster", higher: true, kind: "pos" },
    picks: { label: "Draft picks since 2010", group: "Draft", higher: true, scale: true, unit: "picks", digits: 0, pd: 2, take: function (o) { return o.draft.picks; } },
    round: { label: "Avg draft round", group: "Draft", higher: false, scale: false, unit: "", digits: 1, hint: "Lower is earlier", take: function (o) { return o.draft.avgRound; } },
    pick: { label: "Avg draft pick", group: "Draft", higher: false, scale: false, unit: "", digits: 1, hint: "Lower is earlier", take: function (o) { return o.draft.avgPick; } },
    r1: { label: "1st-round picks", group: "Draft", higher: true, scale: true, unit: "", digits: 0, pd: 2, player: "r1", take: function (o) { return o.draft.r1; } },
    r1pos: { label: "1st-rounders by position", group: "Draft", higher: true, kind: "r1pos" },
    last5: { label: "Picks, last 5 drafts", group: "Draft", higher: true, scale: true, unit: "picks", digits: 0, pd: 2, take: function (o) { return o.draft.last5; } },
    pb: { label: "Pro Bowls", group: "Draft", higher: true, scale: true, unit: "", digits: 0, pd: 2, player: "pb", take: function (o) { return o.draft.pb; } },
    apy: { label: "Est. earnings/yr", group: "Pay", higher: true, scale: true, money: true, perYear: true, player: "apy", take: function (o) { return o.apy; } },
    cv: { label: "Est. contract value", group: "Pay", higher: true, scale: true, money: true, player: "cv", take: function (o) { return o.cval; } },
    rv: { label: "Est. rookie contract value", group: "Pay", higher: true, scale: true, money: true, player: "rv", take: function (o) { return o.rval; } }
  };
  var CMP_ORDER = ["yds", "td", "tk", "sk", "int", "n", "act", "played", "pos", "picks", "round", "pick", "r1", "r1pos", "last5", "pb", "apy", "cv", "rv"];
  var CMP = { schools: ["ohio-state", "michigan", "georgia"], stats: ["yds", "td", "tk", "sk"], mode: "total" };

  function playerPack(sid) {
    var o = school(sid);
    if (o.pack) return o;
    var hist = D.draftHist[sid] || {};
    var years = Object.keys(hist).map(Number);
    var picks = years.reduce(function (a, y) { return a + (hist[y][0] || 0); }, 0);
    var last5 = 0;
    for (var y = D.meta.season - 4; y <= D.meta.season; y++) last5 += hist[y] ? hist[y][0] : 0;
    var drafted = o.live.filter(function (p) { return p.dr; });
    var withPick = drafted.filter(function (p) { return p.dk; });
    var r1list = drafted.filter(function (p) { return p.dr === 1; });
    var r1pos = {};
    r1list.forEach(function (p) { var g = p.pg || "SPEC"; r1pos[g] = (r1pos[g] || 0) + 1; });
    o.draft = {
      picks: picks,
      last5: last5,
      avgRound: drafted.length ? drafted.reduce(function (a, p) { return a + p.dr; }, 0) / drafted.length : null,
      avgPick: withPick.length ? withPick.reduce(function (a, p) { return a + p.dk; }, 0) / withPick.length : null,
      r1: r1list.length,
      r1pos: r1pos,
      pb: o.live.reduce(function (a, p) { return a + (p.pb || 0); }, 0)
    };
    o.pack = o.live.map(function (p) {
      var t = { yds: 0, td: 0, tk: 0, sk: 0, int: 0, pb: p.pb || 0, r1: p.dr === 1 ? 1 : 0, dk: p.dk || 999, apy: p.apy || 0, cv: p.cv || 0, rv: p.rv || 0 };
      (ST[p.id] || []).forEach(function (r) {
        if (CW.indexOf(r.w) < 0) return;
        t.yds += r.pyd + r.ryd + r.recyd;
        t.td += r.ptd + r.rtd + r.rectd + r.dtd;
        t.tk += r.tk;
        t.sk += r.sk;
        t.int += r.dint;
      });
      return { p: p, t: t };
    });
    return o;
  }
  function cmpValue(def, o, per) {
    var raw = def.take(o);
    if (raw == null) return null;
    if (per && def.scale) return o.n ? raw / o.n : 0;
    return raw;
  }
  function cmpText(def, o, per) {
    var raw = def.take(o);
    if (raw == null) return "n/a";
    if (def.pair) {
      if (per) return (o.n ? Math.round(raw / o.n * 1000) / 10 : 0) + "%";
      return raw + " of " + o.n;
    }
    if (def.money) {
      var mv = cmpValue(def, o, per);
      if (mv == null) return "n/a";
      return moneyEst(mv, !per && def.perYear) + (per ? " / player" : "");
    }
    var v = cmpValue(def, o, per);
    var d = per && def.scale ? def.pd : def.digits;
    return fmt(v, d) + (def.unit && !per ? " " + def.unit : (per && def.scale ? " / player" : ""));
  }
  function isCompareHash() { return (location.hash || "").indexOf("#/compare") === 0; }
  function readCompare() {
    var rest = (location.hash || "").replace(/^#\/compare\/?/, "");
    var bits = rest.split("/").filter(Boolean);
    if (bits[0]) {
      var ids = [];
      bits[0].split(",").forEach(function (id) {
        if (ORDER.indexOf(id) > -1 && ids.indexOf(id) < 0 && ids.length < 3) ids.push(id);
      });
      ORDER.forEach(function (id) { if (ids.length < 3 && ids.indexOf(id) < 0) ids.push(id); });
      if (ids.length === 3) CMP.schools = ids;
    }
    if (bits[1]) {
      var stats = bits[1].split(",").filter(function (k) { return CMP_DEFS[k]; });
      if (stats.length) CMP.stats = stats;
    }
    if (bits[2] === "per" || bits[2] === "total") CMP.mode = bits[2];
  }
  function writeCompare() {
    var next = "#/compare/" + CMP.schools.join(",") + "/" + CMP.stats.join(",") + "/" + CMP.mode;
    if (location.hash !== next) history.replaceState(null, "", next + location.search);
  }
  function markNav(compareOn) {
    var dash = $("#navDash"), cmp = $("#navCompare");
    if (dash) {
      dash.classList.toggle("is-on", !compareOn);
      if (compareOn) dash.removeAttribute("aria-current"); else dash.setAttribute("aria-current", "page");
      dash.setAttribute("href", "#/school/" + CURSID);
    }
    if (cmp) {
      cmp.classList.toggle("is-on", compareOn);
      if (compareOn) cmp.setAttribute("aria-current", "page"); else cmp.removeAttribute("aria-current");
    }
  }
  function topThree(o, key) {
    var rows = o.pack.slice();
    var lower = key === "r1";
    rows.sort(function (a, b) {
      if (key === "r1") return (a.t.dk - b.t.dk) || (b.t.yds - a.t.yds);
      return (b.t[key] || 0) - (a.t[key] || 0);
    });
    if (lower) rows = rows.filter(function (r) { return r.p.dr === 1; });
    else rows = rows.filter(function (r) { return (r.t[key] || 0) > 0; });
    return rows.slice(0, 3);
  }
  function miniBars(map, max, rowKey) {
    return '<ul class="mini-pos">' + Object.keys(POSN).map(function (g) {
      var n = map[g] || 0;
      return '<li data-prow="' + rowKey + '" data-pos="' + g + '" data-v="' + n + '"><span>' + POSN[g] + '</span><span class="tr"><span class="fl" style="--w:' + ((n / Math.max(1, max)) * 100) + '%"></span></span><span>' + n + "</span></li>";
    }).join("") + "</ul>";
  }
  function renderCompare() {
    readCompare();
    var per = CMP.mode === "per";
    var root = $("#compare");
    var schools = CMP.schools.map(playerPack);
    var firstPlayer = null;
    CMP.stats.some(function (k) { if (CMP_DEFS[k].player) { firstPlayer = k; return true; } return false; });
    var chipHtml = CMP_ORDER.map(function (k) {
      var on = CMP.stats.indexOf(k) > -1;
      return '<button type="button" data-cmp="' + k + '" aria-pressed="' + on + '">' + esc(CMP_DEFS[k].label) + "</button>";
    }).join("");
    var cards = schools.map(function (o, slot) {
      var sid = o.sid, th = THEME[sid];
      var opts = ORDER.map(function (id) {
        var taken = CMP.schools.indexOf(id) > -1 && CMP.schools[slot] !== id;
        return '<option value="' + id + '"' + (id === sid ? " selected" : "") + (taken ? " disabled" : "") + ">" + esc(NAMES[id]) + "</option>";
      }).join("");
      var top = "";
      if (firstPlayer) {
        var def = CMP_DEFS[firstPlayer];
        var stars = topThree(o, def.player);
        top = '<div class="compare-top"><h3>Top 3 by ' + esc(def.label.toLowerCase()) + "</h3><ol>" +
          (stars.length ? stars.map(function (row) {
            var show = def.money ? moneyEst(row.t[def.player], def.perYear) : (def.player === "r1" ? "Round " + row.p.dr + ", pick " + (row.p.dk || "?") : fmt(row.t[def.player], def.player === "sk" ? 1 : 0));
            return "<li>" + portrait(row.p, sid, "tip") + '<div><div class="nm">' + esc(name(row.p)) + '</div><div class="sub">' + esc(row.p.pos) + " \u00B7 " + esc(row.p.tm) + '</div></div><span class="pv">' + esc(show) + "</span></li>";
          }).join("") : "<li><div class=\"sub\">No alumni with this stat.</div></li>") +
          "</ol></div>";
      }
      var rows = CMP.stats.map(function (k) {
        var d = CMP_DEFS[k];
        if (d.kind === "pos" || d.kind === "r1pos") {
          var src = d.kind === "pos" ? o.pos : o.draft.r1pos;
          var shown = {};
          Object.keys(POSN).forEach(function (g) {
            var n = src[g] || 0;
            shown[g] = per ? (o.n ? Math.round(n / o.n * 1000) / 10 : 0) : n;
          });
          var maxBar = Math.max.apply(null, Object.keys(POSN).map(function (g) { return shown[g]; }).concat([1]));
          var head = d.kind === "r1pos" ? '<b class="cv">' + (per ? fmt(o.n ? o.draft.r1 / o.n : 0, 2) + " / player" : String(o.draft.r1)) + "</b>" : "";
          var leadV = d.kind === "r1pos" ? (per ? (o.n ? o.draft.r1 / o.n : 0) : o.draft.r1) : "";
          return '<div class="compare-stat" data-row="' + d.kind + '"' + (d.kind === "r1pos" ? ' data-v="' + leadV + '" data-better="high"' : "") + '><div class="sl"><span>' + esc(d.label) + (per && d.kind === "pos" ? " (%)" : "") + "</span>" + head + "</div>" + miniBars(shown, maxBar, d.kind) + "</div>";
        }
        var better = d.higher ? "high" : "low";
        var v = cmpValue(d, o, per);
        return '<div class="compare-stat" data-row="' + k + '" data-v="' + (v == null ? "" : v) + '" data-better="' + better + '"><div class="sl"><span>' + esc(d.label) + (d.hint ? " (" + esc(d.hint.toLowerCase()) + ")" : "") + '</span><b class="cv">' + cmpText(d, o, per) + "</b></div></div>";
      }).join("");
      return '<article class="card compare-card" style="--ac:' + th.pg + ";--ac-tx:" + th.pt + ";--ac2:" + th.sg + ";--ac2-tx:" + th.st + '"><div class="card-in">' +
        '<label>School<select data-slot="' + slot + '">' + opts + "</select></label>" +
        "<header>" + publicMark("assets/img/marks/" + sid + "-public.webp", "is-helm cmp-helm") +
        "<div><h2>" + esc(NAMES[sid]) + '</h2><p class="alumni-n">' + o.n + " alumni in the NFL</p></div>" +
        publicMark("assets/img/marks/" + sid + "-shield-public.webp", "is-shield cmp-shield") +
        "</header>" +
        top + '<div class="compare-stats">' + rows + "</div></div></article>";
    }).join("");
    root.innerHTML = '<h1 id="hCompare">Compare schools</h1>' +
      '<p class="compare-intro">A recruit\'s view of how alumni from each school are doing in the NFL. Choose up to three schools. The same stats line up on every card, and the leader in each row is highlighted. Draft counts since 2010 come from nflverse draft picks. Averages, 1st-round lists and Pro Bowls are the alumni in the league now.</p>' +
      '<div class="compare-bar"><div class="seg" role="group" aria-label="Totals or per player">' +
      '<button type="button" data-mode="total" aria-pressed="' + (CMP.mode === "total") + '">Totals</button>' +
      '<button type="button" data-mode="per" aria-pressed="' + (CMP.mode === "per") + '">Per player</button></div>' +
      '<div class="compare-chips" role="group" aria-label="Stats to show">' + chipHtml + "</div></div>" +
      (CMP.stats.some(function (k) { return CMP_DEFS[k].money; }) ? '<p class="compare-note">' + PAY_NOTE + "</p>" : "") +
      '<div class="compare-row">' + cards + "</div>";
    ["pos", "r1pos"].forEach(function (key) {
      Object.keys(POSN).forEach(function (g) {
        var peers = [].slice.call(root.querySelectorAll('[data-prow="' + key + '"][data-pos="' + g + '"]'));
        var best = 0;
        peers.forEach(function (el) { best = Math.max(best, parseFloat(el.getAttribute("data-v")) || 0); });
        if (best <= 0) return;
        peers.forEach(function (el) { if ((parseFloat(el.getAttribute("data-v")) || 0) === best) el.classList.add("is-lead"); });
      });
    });
    root.querySelectorAll("[data-row]").forEach(function (row) {
      var id = row.getAttribute("data-row");
      if (id === "pos") return;
      var peers = [].slice.call(root.querySelectorAll('[data-row="' + id + '"]'));
      var nums = peers.map(function (el) { return el.getAttribute("data-v") === "" ? null : parseFloat(el.getAttribute("data-v")); });
      var better = row.getAttribute("data-better") === "low" ? "low" : "high";
      var best = null;
      nums.forEach(function (n) { if (n == null || isNaN(n)) return; if (best == null || (better === "low" ? n < best : n > best)) best = n; });
      if (best == null) return;
      peers.forEach(function (el, i) { if (nums[i] != null && Math.abs(nums[i] - best) < 1e-9) el.classList.add("is-lead"); });
    });
    if (!root._wired) {
      root._wired = true;
      root.addEventListener("click", function (e) {
        var mode = e.target.closest("[data-mode]");
        if (mode) { CMP.mode = mode.getAttribute("data-mode"); writeCompare(); renderCompare(); return; }
        var chip = e.target.closest("[data-cmp]");
        if (chip) {
          var k = chip.getAttribute("data-cmp");
          var i = CMP.stats.indexOf(k);
          if (i > -1) { if (CMP.stats.length === 1) return; CMP.stats.splice(i, 1); }
          else CMP.stats.push(k);
          writeCompare(); renderCompare();
        }
      });
      root.addEventListener("change", function (e) {
        var sel = e.target.closest("select[data-slot]");
        if (!sel) return;
        var slot = parseInt(sel.getAttribute("data-slot"), 10);
        var id = sel.value;
        if (CMP.schools.indexOf(id) > -1 && CMP.schools[slot] !== id) { sel.value = CMP.schools[slot]; return; }
        CMP.schools[slot] = id;
        writeCompare(); renderCompare();
      });
    }
    bindCards();
    document.title = "Alumni Gridiron, compare schools";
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
  function applyRoute() {
    var onCompare = isCompareHash();
    document.body.setAttribute("data-view", onCompare ? "compare" : "school");
    var cmp = $("#compare");
    if (cmp) cmp.hidden = !onCompare;
    markNav(onCompare);
    if (onCompare) { renderCompare(); return; }
    render(schoolFromLocation(), !$("#ring").firstChild);
  }
  seg.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    var sid = b.getAttribute("data-sid");
    rememberSchool(sid);
    applyRoute();
  });
  var shareBtn = $("#shareBtn");
  if (shareBtn) shareBtn.addEventListener("click", shareCard);
  var q = new URLSearchParams(location.search);
  var bgq = (q.get("bg") || "").toLowerCase();
  setBg(bgq === "black" || bgq === "k" ? "k" : "b");
  try { ["ag-av", "ag-portrait", "portrait-mode"].forEach(function (k) { localStorage.removeItem(k); }); } catch (err) {}
  if (!RM) document.documentElement.classList.add("boot");
  applyRoute();
  if (!RM && window.IntersectionObserver) {
    var chartIO = new IntersectionObserver(function (ents) {
      if (chartReady) return;
      if (!ents.some(function (en) { return en.isIntersecting; })) return;
      chartReady = true;
      if (isCompareHash()) return;
      drawIn(school(CURSID).ser[STAT].slice());
    }, { threshold: 0.25 });
    chartIO.observe(chart);
  }
  window.addEventListener("hashchange", applyRoute);
  requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.remove("boot"); }); });
  window.__render = render; window.__setBg = setBg; window.__share = shareCard; window.__compare = renderCompare; window.__draw = function () { drawIn(school(CURSID).ser[STAT].slice()); };
})();
