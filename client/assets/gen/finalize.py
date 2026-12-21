#!/usr/bin/env python3
"""Post-process generated assets: chroma-key sprites/items/logo/vfx/emblem/mascot to PNG
and write manifest.json (used by the client to skip missing assets gracefully).
Re-run after any new generation batch:  python3 finalize.py
"""
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from keyit import key  # local copy of the chroma-key helper (also at /tmp/keyit.py)

GEN = os.path.dirname(os.path.abspath(__file__))
os.chdir(GEN)


def have(path):
    return os.path.exists(path)


# 1) chroma-key anything that still needs it
for f in sorted(glob.glob('sprites/*_ref_001.jpg')):
    out = f.replace('.jpg', '.png')
    if not have(out):
        key(f, out, tol=80)
for f in sorted(glob.glob('items/*_001.jpg')):
    out = f.replace('.jpg', '.png')
    if not have(out):
        key(f, out, tol=95)
for name in ['logo', 'vfx', 'emblem', 'mascot']:
    src, out = f'{name}_001.jpg', f'{name}_001.png'
    if have(src) and not have(out):
        key(src, out, tol=95)

# 2) manifest of what actually exists
man = {'portraits': [], 'cards': [], 'sprites': [], 'items': [], 'worlds': [], 'terrain': [], 'misc': []}
for f in glob.glob('portraits/*_ref_001.jpg'):
    man['portraits'].append(os.path.basename(f).split('_')[0])
for f in glob.glob('cards/*_ref_001.jpg'):
    man['cards'].append(os.path.basename(f).split('_')[0])
for f in glob.glob('sprites/*_ref_001.png'):
    man['sprites'].append(os.path.basename(f).split('_')[0])
for f in glob.glob('items/*_001.png'):
    man['items'].append(os.path.basename(f).split('_')[0])
for f in glob.glob('worlds/*_001.jpg'):
    man['worlds'].append(os.path.basename(f).split('_')[0])
for f in glob.glob('terrain/*_001.jpg'):
    man['terrain'].append(os.path.basename(f).split('_')[0])
for name in ['logo', 'vfx', 'emblem', 'mascot', 'keyart']:
    for ext in ('png', 'jpg'):
        if have(f'{name}_001.{ext}'):
            man['misc'].append(name)
            break
with open('manifest.json', 'w') as fh:
    json.dump(man, fh, indent=1)
print('manifest:', {k: len(v) for k, v in man.items()})