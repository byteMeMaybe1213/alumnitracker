/* Original generic football-helmet icon (created for this mockup, not a school or NFL logo).
   Tinted with a school's primary (shell) and secondary (stripe) colors. Facemask is neutral grey. */
window.helmetSVG = function (primary, secondary, opts) {
  opts = opts || {};
  var id = "h" + Math.random().toString(36).slice(2, 7);
  var outline = opts.outline || "rgba(0,0,0,.28)";
  return '' +
  '<svg class="helmet' + (opts.cls ? ' ' + opts.cls : '') + '" viewBox="0 0 120 92" role="img" aria-label="Generic football helmet in school colors" xmlns="http://www.w3.org/2000/svg">' +
  '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>' +
  '<clipPath id="' + id + 'c"><path d="M16 52 C12 28 32 10 58 10 C86 10 104 28 106 52 L106 62 C106 67 102 70 97 70 L66 70 C58 70 54 78 42 78 C28 78 20 70 16 52 Z"/></clipPath></defs>' +
  /* shell */
  '<path d="M16 52 C12 28 32 10 58 10 C86 10 104 28 106 52 L106 62 C106 67 102 70 97 70 L66 70 C58 70 54 78 42 78 C28 78 20 70 16 52 Z" fill="' + primary + '" stroke="' + outline + '" stroke-width="2"/>' +
  /* center stripe (over the top, front to back) */
  '<g clip-path="url(#' + id + 'c)"><path d="M14 40 C26 16 50 8 72 12 C92 16 104 32 108 46 L108 56 C102 38 90 26 72 22 C54 18 36 24 24 46 L14 52 Z" fill="' + secondary + '" opacity=".95"/></g>' +
  /* shine */
  '<path d="M16 52 C12 28 32 10 58 10 C86 10 104 28 106 52 L106 62 C106 67 102 70 97 70 L66 70 C58 70 54 78 42 78 C28 78 20 70 16 52 Z" fill="url(#' + id + 's)"/>' +
  /* ear hole + bolt */
  '<ellipse cx="56" cy="52" rx="7" ry="9" fill="#000" opacity=".28"/><circle cx="56" cy="52" r="2" fill="#fff" opacity=".35"/>' +
  /* facemask */
  '<g fill="none" stroke="#c9ced4" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M104 46 L116 50 L116 70 L100 78 L78 76" stroke="#8f979f" stroke-width="5.2"/>' +
  '<path d="M104 46 L116 50 L116 70 L100 78 L78 76"/>' +
  '<path d="M106 58 L116 59"/><path d="M104 67 L115 68"/><path d="M92 72 L99 62"/>' +
  '</g>' +
  /* chin strap */
  '<path d="M78 76 L68 68" stroke="#e8eaed" stroke-width="3" stroke-linecap="round" fill="none"/>' +
  '</svg>';
};
