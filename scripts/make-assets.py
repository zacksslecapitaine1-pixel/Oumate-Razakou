#!/usr/bin/env python3
"""Prépare les images du site : photos optimisées, aperçus de projets, image de partage, icônes."""
import os, sys, shutil
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public')
PH = os.path.join(PUB, 'assets', 'photos')
PR = os.path.join(PUB, 'assets', 'projects')
os.makedirs(PH, exist_ok=True); os.makedirs(PR, exist_ok=True)
WORK = '/home/claude/work'
SHOTS = '/home/claude/shots'

# 1) Silhouette détourée (hero)
im = Image.open(os.path.join(WORK, 'full_body_cut.png')).convert('RGBA')
bbox = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
x0, y0, x1, y1 = bbox
pad = 18
im = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))
from PIL import ImageFilter
al = im.getchannel('A').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
im.putalpha(al)
h = 1180
im = im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
im.save(os.path.join(PH, 'hero-cutout.webp'), quality=88, method=6)
im.save(os.path.join(WORK, 'hero-cutout.png'))
print('hero cutout', im.size)

# 2) Portrait (costume, propre) — recadrage tête + épaules
a = Image.open(os.path.join(WORK, 'p_formal_a.png')).convert('RGB')
cx, top = 700, 0
w = 760
crop = a.crop((cx - w // 2 - 60, 40, cx + w // 2 - 60, 941))
crop = crop.resize((int(crop.width * 1100 / crop.height), 1100), Image.LANCZOS)
crop.save(os.path.join(PH, 'portrait.webp'), quality=84, method=6)
crop.save(os.path.join(WORK, 'portrait.png'))
print('portrait', crop.size)

# 3) Aperçus de projets (captures réelles)
names = ['carte-graphique', 'carte-reseau-3d', 'dev.zak', 'elc-site', 'hotel-majeste', 'klb-studio',
         'maison-bahnel', 'marguo-city', 'mesure-de--l-informatique-', 'petition']
for n in names:
    p = os.path.join(SHOTS, n + '.png')
    if not os.path.exists(p):
        print('manque', n); continue
    s = Image.open(p).convert('RGB')
    s = ImageOps.fit(s, (960, 600), Image.LANCZOS, centering=(0.5, 0.0))
    out = n.strip('-')
    s.save(os.path.join(PR, out + '.webp'), quality=80, method=6)
    print('apercu', out)
