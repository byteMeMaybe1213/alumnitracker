"""Inline a handful of Lucide icons (ISC license, https://lucide.dev) into assets/js/icons.js.
Usage: npm pack lucide-static; tar xzf lucide-static-*.tgz; python tools/make_icons.py package/icons"""
import re, sys, os, json
src = sys.argv[1] if len(sys.argv) > 1 else "package/icons"
names = ["trophy","users","user","search","chevron-down","calendar-days","star","medal","flag","swords","scale","layers","filter","info","book-open","house","sun","moon","palette","chart-no-axes-column","award","crown","shield","target","zap","trending-up","arrow-right-left","download","external-link","menu","list-ordered","goal","sliders-horizontal","columns-2","badge-check","map-pin","arrow-up-down","check","triangle-alert","x","link","arrow-down","arrow-up","chevrons-up-down","radio"]
out = {}
for n in names:
    p = os.path.join(src, n + ".svg")
    if not os.path.exists(p):
        print("missing", n); continue
    t = open(p).read()
    inner = re.sub(r"(?s)^.*?<svg[^>]*>", "", t); inner = re.sub(r"</svg>\s*$", "", inner).strip()
    out[n] = re.sub(r"\s+", " ", inner)
open("assets/js/icons.js", "w").write("/* Lucide icons (ISC License, https://lucide.dev) inlined */\nwindow.ICONS = " + json.dumps(out) + ";\n")
print(len(out), "icons")
