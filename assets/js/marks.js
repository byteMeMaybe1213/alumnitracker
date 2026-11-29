/* Alumni Gridiron - original marks (monograms + helmets). Drawn from scratch for this project.
   Not a school, NCAA or NFL logo. Letterforms are a custom chamfered block alphabet built from
   centerline strokes, so outlines ("tackle twill" layers) are just wider strokes underneath.

   Everything is driven by per-school colors exposed as CSS custom properties on the root <svg>:
     --m-field, --m-letter, --m-trim            (monogram)
     --h-shell, --h-stripe-a, --h-stripe-b,
     --h-decal, --h-decal-line, --h-mask        (helmet)
   To add a school: add one entry to MARK_SCHOOLS below. Letters missing from GLYPHS need one skeleton line. */
(function (root) {
  "use strict";

  // ---------- Custom chamfered block alphabet (centerline skeletons, cap height 80) ----------
  // w = advance width including stroke. Strokes are drawn with width T and bevel joins, which is
  // what produces the octagonal athletic corners.
  var T = 16;
  var GLYPHS = {
    A: { w: 56, d: "M8,80V8H48V80M8,46H48" },
    B: { w: 56, d: "M8,8H40L48,16V36L40,44H8M40,44L48,52V64L40,72H8ZM8,8V72" },
    C: { w: 54, d: "M54,8H8V72H54" },
    D: { w: 60, d: "M8,8H36L52,24V56L36,72H8Z" },
    E: { w: 52, d: "M52,8H8V72H52M8,40H40" },
    F: { w: 50, d: "M50,8H8V80M8,42H38" },
    G: { w: 56, d: "M54,8H8V72H48V46H30" },
    H: { w: 56, d: "M8,0V80M48,0V80M8,40H48" },
    I: { w: 16, d: "M8,0V80" },
    K: { w: 56, d: "M8,0V80M8,46L50,4M24,32L52,78" },
    L: { w: 52, d: "M8,0V72H52" },
    M: { w: 72, d: "M8,80V8L36,40L64,8V80" },
    N: { w: 56, d: "M8,80V8L48,72V0" },
    O: { w: 62, d: "M8,8H54V72H8Z" },
    P: { w: 56, d: "M8,80V8H48V46H8" },
    R: { w: 56, d: "M8,80V8H48V44H8M30,44L50,80" },
    S: { w: 56, d: "M56,8H8V40H48V72H0" },
    T: { w: 56, d: "M0,8H56M28,8V80" },
    U: { w: 56, d: "M8,0V72H48V0" },
    W: { w: 72, d: "M8,0V72L36,40L64,72V0" },
    X: { w: 56, d: "M6,0L50,80M50,0L6,80" },
    Y: { w: 56, d: "M6,0L28,38L50,0M28,38V80" }
  };
  var GAP = 9;
  function wordmark(text) {
    var x = 0, parts = [];
    text.toUpperCase().split("").forEach(function (ch, i) {
      var g = GLYPHS[ch]; if (!g) return;
      if (i) x += GAP;
      parts.push('<path transform="translate(' + x + ',0)" d="' + g.d + '"/>');
      x += g.w;
    });
    return { w: x, h: 80, body: parts.join("") };
  }

  // ---------- School color specs ----------
  // Monogram field/trim match build_data.py SCHOOLS primary/secondary.
  // Notre Dame lettering stays #D4A20A on navy (approved accent text, not the gold shell).
  // Helmet shells that are not a flat primary (silver, white, metallic gold) stay as drawn.
  // Monogram: field = badge fill, letter = letters, trim = ring + letter outline.
  // Helmet: shell, stripes = [outer, inner] widths in px (center stripe seen edge-on), decal letter colors, mask.
  var MARK_SCHOOLS = {
    "ohio-state": { mono: "OS", m: { field: "#BB0000", letter: "#FFFFFF", trim: "#A7B1B7" },
      h: { shell: "#A7B1B7", metal: true, stripes: [["#BB0000", 15], ["#121417", 6]], decal: "#BB0000", decalLine: "#FFFFFF", decalEdge: "#121417", mask: "#8C949C" } },
    "alabama": { mono: "AL", m: { field: "#9E1B32", letter: "#FFFFFF", trim: "#B5BCC1" },
      h: { shell: "#9E1B32", stripes: [["#FFFFFF", 12], ["#9E1B32", 4]], decal: "#FFFFFF", decalLine: "#9E1B32", decalEdge: "#FFFFFF", mask: "#8C949C" } },
    "georgia": { mono: "GA", m: { field: "#1A1A1A", letter: "#FFFFFF", trim: "#BA0C2F" },
      h: { shell: "#BA0C2F", stripes: [["#1A1A1A", 15], ["#FFFFFF", 5]], decal: "#1A1A1A", decalLine: "#FFFFFF", decalEdge: "#1A1A1A", mask: "#8C949C" } },
    "michigan": { mono: "MI", m: { field: "#00274C", letter: "#FFCB05", trim: "#FFCB05" },
      h: { shell: "#00274C", stripes: [["#FFCB05", 9]], decal: "#FFCB05", decalLine: "#00274C", decalEdge: "#FFCB05", mask: "#23406A" } },
    "penn-state": { mono: "PS", m: { field: "#041E42", letter: "#FFFFFF", trim: "#96BEE6" },
      h: { shell: "#F1F3F6", stripes: [["#041E42", 9]], decal: "#041E42", decalLine: "#FFFFFF", decalEdge: "#041E42", mask: "#1D3A66" } },
    "notre-dame": { mono: "ND", m: { field: "#0C2340", letter: "#D4A20A", trim: "#D4A20A" },
      h: { shell: "#C99700", metal: true, stripes: [], decal: "#0C2340", decalLine: "#F3E3B0", decalEdge: "#0C2340", mask: "#1E3556" } }
  };

  var uid = 0;
  function nid(p) { uid += 1; return p + uid; }
  function vars(o) { return Object.keys(o).map(function (k) { return "--" + k + ":" + o[k]; }).join(";"); }

  // ---------- Letters with twill layers ----------
  // layers: array of [colorVar, extraWidth] drawn bottom to top; last is the letter face.
  function letters(text, box, layers, skew) {
    var wm = wordmark(text);
    var maxExtra = layers[0][1];
    var fullW = wm.w + maxExtra, fullH = wm.h + maxExtra;
    var s = Math.min(box.w / fullW, box.h / fullH);
    var tx = box.x + (box.w - wm.w * s) / 2, ty = box.y + (box.h - wm.h * s) / 2;
    var k = skew || 0;
    // compensate horizontal shift from skew so the mark stays centered
    var skx = -Math.tan(k * Math.PI / 180) * (wm.h * s) / 2 * -1;
    var g = '<g transform="translate(' + (tx - skx).toFixed(2) + ',' + ty.toFixed(2) + ') skewX(' + (-k) + ') translate(0,0) scale(' + s.toFixed(4) + ')" fill="none" stroke-linejoin="bevel" stroke-linecap="butt">';
    layers.forEach(function (L) {
      g += '<g style="stroke:' + L[0] + '" stroke-width="' + (T + L[1]) + '"' + (L[2] ? ' stroke-linejoin="' + L[2] + '"' : "") + '>' + wm.body + "</g>";
    });
    return g + "</g>";
  }

  // ---------- Monogram badge ----------
  // opts.size (px), opts.shape "roundel" | "crest", opts.detail auto by size, opts.skew deg
  function monogram(id, opts) {
    opts = opts || {};
    var S = MARK_SCHOOLS[id]; if (!S) return "";
    var size = opts.size || 96, shape = opts.shape || "roundel";
    var detail = opts.detail != null ? opts.detail : (size >= 44 ? 2 : 0);
    var skew = opts.skew != null ? opts.skew : 7;
    var g1 = nid("mg"), g2 = nid("mh"), cp = nid("mc");
    var st = vars({ "m-field": S.m.field, "m-letter": S.m.letter, "m-trim": S.m.trim });
    var label = opts.label || (S.mono + " monogram");
    var vb = shape === "crest" ? "0 0 200 224" : "0 0 200 200";
    var h = shape === "crest" ? Math.round(size * 224 / 200) : size;
    var o = '<svg xmlns="http://www.w3.org/2000/svg" class="mark mark-mono" viewBox="' + vb + '" width="' + size + '" height="' + h + '" role="img" aria-label="' + label + '" style="' + st + '">';
    o += "<defs>" +
      '<linearGradient id="' + g1 + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>' +
      '<linearGradient id="' + g2 + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>';
    var outer, field, inner, box;
    if (shape === "crest") {
      outer = "M34,4H166L196,34V122C196,170 156,200 100,220C44,200 4,170 4,122V34Z";
      field = "M37,12H163L188,37V121C188,164 152,191 100,211C48,191 12,164 12,121V37Z";
      inner = "M41,22H159L178,41V120C178,157 147,181 100,199C53,181 22,157 22,120V41Z";
      box = { x: 40, y: 62, w: 120, h: 86 };
    } else {
      outer = "M100,2A98,98 0 1 1 99.99,2Z";
      field = detail ? "M100,10A90,90 0 1 1 99.99,10Z" : "M100,14A86,86 0 1 1 99.99,14Z";
      inner = "M100,22A78,78 0 1 1 99.99,22Z";
      box = detail ? { x: 44, y: 56, w: 112, h: 88 } : { x: 30, y: 42, w: 140, h: 116 };
    }
    o += '<clipPath id="' + cp + '"><path d="' + field + '"/></clipPath></defs>';
    o += '<path d="' + outer + '" style="fill:var(--m-trim)"/>';
    o += '<path d="' + field + '" style="fill:var(--m-field)"/>';
    o += '<path d="' + field + '" fill="url(#' + g1 + ')"/>';
    if (detail) {
      o += '<path d="' + inner + '" fill="none" style="stroke:var(--m-trim)" stroke-width="2" stroke-opacity=".7"/>';
      // gloss: soft top band clipped to the field
      o += '<g clip-path="url(#' + cp + ')"><ellipse cx="100" cy="-6" rx="120" ry="70" fill="url(#' + g2 + ')" opacity=".22"/></g>';
    }
    var layers = detail >= 2
      ? [["var(--m-trim)", 14], ["var(--m-field)", 7], ["var(--m-letter)", 0]]
      : [["var(--m-letter)", 4]];
    o += letters(S.mono, box, layers, skew);
    // a thin outer hairline so dark rings never melt into a dark page
    o += '<path d="' + outer + '" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.5"/>';
    return o + "</svg>";
  }

  // ---------- Helmet (side view, facing right) ----------
  // Shell silhouette, drawn once and shared by every school so the set stays consistent.
  var SHELL = "M52,160C30,140 23,102 35,73C51,37 92,18 136,20C177,22 206,46 214,82L216,94" +
    "C217,99 214,101 210,101L192,102C182,103 177,111 178,121L184,140C186,148 193,152 203,154" +
    "C208,156 209,164 205,168C201,171 196,172 190,172L168,172C155,172 147,166 141,159" +
    "C132,150 117,148 100,152C82,157 66,165 52,160Z";
  // inset band the center stripe follows (seen edge-on, hugging the crown)
  var STRIPE = "M60,166C40,146 34,108 46,80C62,44 100,29 136,29C173,30 200,52 207,84L211,100";
  var OPENING = "M212,101L192,102C182,103 177,111 178,121L184,140C186,148 193,152 203,154";
  var BOTTOM = "M190,172L168,172C155,172 147,166 141,159C132,150 117,148 100,152C82,157 66,165 52,160";
  var EAR = { cx: 136, cy: 123 };

  function helmet(id, opts) {
    opts = opts || {};
    var S = MARK_SCHOOLS[id]; if (!S) return "";
    var H = S.h, w = opts.size || 260, h = Math.round(w * 200 / 260);
    var c = nid("hc"), gl = nid("hl"), gr = nid("hr"), gm = nid("hm"), gs = nid("hs"), gsh = nid("hsh"), gmk = nid("hk");
    var st = vars({ "h-shell": H.shell, "h-decal": H.decal, "h-decal-line": H.decalLine, "h-decal-edge": H.decalEdge, "h-mask": H.mask });
    var o = '<svg xmlns="http://www.w3.org/2000/svg" class="mark mark-helmet" viewBox="0 0 260 200" width="' + w + '" height="' + h + '" role="img" aria-label="' + (opts.label || (S.mono + " helmet")) + '" style="' + st + '">';
    o += "<defs>" +
      '<clipPath id="' + c + '"><path d="' + SHELL + '"/></clipPath>' +
      // vertical light falloff
      '<linearGradient id="' + gl + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="' + (H.metal ? ".34" : ".2") + '"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".46"/></linearGradient>' +
      // rounded dome form (key light upper left)
      '<radialGradient id="' + gr + '" cx=".42" cy=".3" r=".62"><stop offset="0" stop-color="#fff" stop-opacity="' + (H.metal ? ".42" : ".26") + '"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>' +
      // metallic band (only on metal shells)
      '<linearGradient id="' + gm + '" x1="0" y1="0" x2="1" y2="1"><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".28"/><stop offset=".48" stop-color="#000" stop-opacity=".08"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      // specular streak
      '<linearGradient id="' + gs + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="' + gsh + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + gmk + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>' +
      "</defs>";
    // ground shadow
    o += '<ellipse class="h-shadow" cx="128" cy="186" rx="96" ry="9" fill="url(#' + gsh + ')"/>';
    o += '<g class="h-body">';
    // facemask behind? no: mask sits in front of shell at the face opening; draw shell first
    o += '<path d="' + SHELL + '" style="fill:var(--h-shell)"/>';
    o += '<g clip-path="url(#' + c + ')">';
    // center stripe layers (edge-on view: a band hugging the crown)
    (H.stripes || []).forEach(function (sp) {
      o += '<path d="' + STRIPE + '" fill="none" stroke="' + sp[0] + '" stroke-width="' + sp[1] + '" stroke-linecap="butt" />';
    });
    // jaw seam + lower shell darkening
    // inner lining shading just inside the face opening
    o += '<path d="' + OPENING + '" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="7"/>';
    o += '<rect x="0" y="0" width="260" height="200" fill="url(#' + gr + ')"/>';
    o += '<rect x="0" y="0" width="260" height="200" fill="url(#' + gl + ')"/>';
    if (H.metal) o += '<rect x="0" y="0" width="260" height="200" fill="url(#' + gm + ')"/>';
    // decal (original monogram letters, twill layers)
    o += letters(S.mono, { x: 74, y: 60, w: 80, h: 48 }, [["var(--h-decal-edge)", 13], ["var(--h-decal-line)", 7], ["var(--h-decal)", 0]], 7);
    // decal sits under a very light clearcoat
    // specular streak along the crown
    o += '<path d="M60,66C80,45 106,37 136,37" fill="none" stroke="url(#' + gs + ')" stroke-width="5" stroke-linecap="round" opacity="' + (H.metal ? ".75" : ".55") + '"/>';
    o += '<path d="M58,92C62,80 68,72 76,64" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2.5" stroke-linecap="round"/>';
    o += "</g>";
    // ear hole
    o += '<ellipse cx="' + EAR.cx + '" cy="' + EAR.cy + '" rx="9" ry="10" fill="#0a0d12"/>';
    o += '<ellipse cx="' + EAR.cx + '" cy="' + EAR.cy + '" rx="9" ry="10" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="3"/>';
    o += '<path d="M' + (EAR.cx - 7) + ',' + (EAR.cy + 6) + 'A9,10 0 0 0 ' + (EAR.cx + 8) + ',' + (EAR.cy + 4) + '" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.5"/>';
    // face-opening lining (padding visible behind the shell edge)
    o += '<path d="' + OPENING + '" fill="none" stroke="#14181e" stroke-width="4.5" stroke-linecap="round" transform="translate(2.2,0)"/>';
    // rubber edge trim along the bottom opening
    o += '<path d="' + BOTTOM + '" fill="none" stroke="#14181e" stroke-width="4.5" stroke-linecap="round"/>';
    // brow bumper
    o += '<path d="M190,101.5H210C214,101.5 216.5,99 216,94" fill="none" stroke="#14181e" stroke-width="5" stroke-linecap="round"/>';
    // rim light along the crown so dark shells separate from a dark page
    o += '<path d="M38,96C40,62 74,24 136,21C170,22 198,40 210,68" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.2"/>';
    // chin-strap snap on the jaw flap
    o += '<circle cx="166" cy="163" r="3" fill="#1a1f27"/><circle cx="166" cy="163" r="1.3" fill="#c9d0d8"/>';
    // shell rim
    o += '<path d="' + SHELL + '" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="1.6"/>';
    // facemask: outline pass, then color pass, then highlight
    var MASK = "M204,104C226,103 241,111 245,127C248,145 242,160 229,168L201,165" + // outer cage
      "M182,124H245M188,146H244" + // horizontal bars
      "M228,105C231,126 231,149 227,168"; // vertical bar
    o += '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="' + MASK + '" stroke="#05070a" stroke-opacity=".8" stroke-width="8.5"/>' +
      '<path d="' + MASK + '" style="stroke:var(--h-mask)" stroke-width="5.5"/>' +
      '<path d="' + MASK + '" stroke="url(#' + gmk + ')" stroke-width="5.5"/>' +
      '<path d="M206,102.6C226,102 239,109 243,122M184,122.6H243M190,144.6H242" stroke="#fff" stroke-opacity=".32" stroke-width="1.3"/>' +
      "</g>";
    // mask clips (upper on the brow, lower on the jaw flap)
    o += '<rect x="196" y="99" width="12" height="9" rx="2.5" fill="#1a1f27"/><rect x="193" y="160" width="12" height="9" rx="2.5" fill="#1a1f27"/>';
    o += '<circle cx="202" cy="103.5" r="1.6" fill="#c9d0d8"/><circle cx="199" cy="164.5" r="1.6" fill="#c9d0d8"/>';
    o += "</g></svg>";
    return o;
  }

  root.Marks = { schools: MARK_SCHOOLS, glyphs: GLYPHS, monogram: monogram, helmet: helmet, wordmark: wordmark };
})(typeof window !== "undefined" ? window : globalThis);
