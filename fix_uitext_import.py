#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Fix the uiText import in TrackLog.tsx by locating the real file that
exports `uiText` under frontend/src, then rewriting the alias to match.
Also reports other files importing uiText so the alias can be cross-checked.
Run from the repo root.
"""
import pathlib
import re

SRC = pathlib.Path("frontend/src")
TARGET = SRC / "pages/track_log/TrackLog.tsx"

cands = []
for q in SRC.rglob("*"):
    if q.suffix not in (".ts", ".tsx") or not q.is_file():
        continue
    try:
        t = q.read_text(encoding="utf-8", errors="ignore")
    except Exception:
        continue
    if re.search(r"export\s+const\s+uiText", t):
        cands.append((q, t))

if not cands:
    print("no file exports `uiText` under frontend/src")
    raise SystemExit(1)

for q, _ in cands:
    print("found: %s  -> alias @/%s" % (q, q.relative_to(SRC).with_suffix("")))

# prefer the one that also holds nav.frontendCombo
pick = None
for q, t in cands:
    if "frontendCombo" in t:
        pick = q
        break
pick = pick or cands[0][0]
alias = "@/" + str(pick.relative_to(SRC).with_suffix(""))

s = TARGET.read_text(encoding="utf-8")
new = s.replace("@/system/uiText", alias) if alias != "@/system/uiText" else s
if new == s and alias in s:
    print("already ok: %s" % alias)
else:
    TARGET.write_text(new, encoding="utf-8")
    print("rewritten: %s -> %s" % ("@/system/uiText", alias))

print("--- other importers (sanity check) ---")
for q in SRC.rglob("*.tsx"):
    t = q.read_text(encoding="utf-8", errors="ignore")
    for m in re.finditer(r'import\s*\{[^}]*uiText[^}]*\}\s*from\s*"([^"]+)"', t):
        print("%s <- %s" % (q.name, m.group(1)))
