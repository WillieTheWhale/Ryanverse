#!/usr/bin/env python3
"""mksheet.py TAG OUT.jpg [start] [count]: sheet of staged thumbs labelled with id (cols 6)"""
import sys, os, subprocess
D = os.path.dirname(os.path.abspath(__file__)); tag = sys.argv[1]
fs = sorted(os.listdir(os.path.join(D, "stage", tag))); s = int(sys.argv[3]) if len(sys.argv) > 3 else 0; c = int(sys.argv[4]) if len(sys.argv) > 4 else 48
fs = [os.path.join(D, "stage", tag, f) for f in fs][s:s + c]
subprocess.run(["python3", "-I", os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(D))))), "scripts", "sheet.py"), sys.argv[2], *fs, "--cols", "8", "--cell", "190"])
