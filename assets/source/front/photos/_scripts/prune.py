#!/usr/bin/env python3
"""prune.py FILE... (paths relative to photos dir): delete files and manifest lines"""
import sys, os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bad = set(sys.argv[1:]); man = os.path.join(ROOT, "manifest.jsonl")
keep = [l for l in open(man) if json.loads(l)["file"] not in bad]
open(man, "w").writelines(keep)
for f in bad:
    p = os.path.join(ROOT, f)
    if os.path.exists(p): os.remove(p)
