#!/usr/bin/env python3
"""Cartes d'aperçu dessinées (projets sans capture exploitable), image de partage OG et icônes."""
import os, base64
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public')
NM = os.path.join(ROOT, 'node_modules')
WORK = '/home/claude/work'

def font_face():
    d1 = os.path.join(NM, '@fontsource/cormorant-garamond/files')
    d2 = os.path.join(NM, '@fontsource-variable/inter/files')
    return f"""
@font-face{{font-family:'Cormorant';font-weight:600;src:url(file://{d1}/cormorant-garamond-latin-600-normal.woff2)}}
@font-face{{font-family:'Cormorant';font-weight:500;font-style:italic;src:url(file://{d1}/cormorant-garamond-latin-500-italic.woff2)}}
@font-face{{font-family:'Inter';font-weight:100 900;src:url(file://{d2}/inter-latin-wght-normal.woff2)}}
"""

BASE_CSS = font_face() + """
*{box-sizing:border-box;margin:0;padding:0}
body{width:960px;height:600px;overflow:hidden;font-family:Inter,sans-serif;color:#F5F1E8;
 background:radial-gradient(900px 500px at 85% 0%,var(--c1),transparent 60%),linear-gradient(160deg,#0B1F3A,#071428);position:relative}
body:before{content:'';position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:40px 40px}
.win{position:absolute;right:48px;top:64px;width:470px;height:420px;border-radius:14px;background:rgba(245,241,232,.06);border:1px solid rgba(226,194,117,.25);box-shadow:0 30px 60px rgba(0,0,0,.45);overflow:hidden}
.bar{height:34px;display:flex;align-items:center;gap:7px;padding:0 14px;border-bottom:1px solid rgba(255,255,255,.08)}
.bar i{width:9px;height:9px;border-radius:50%;background:rgba(245,241,232,.25)}
.bar i:first-child{background:#E2C275}
.body{padding:16px;display:grid;gap:12px}
.t{position:absolute;left:56px;top:150px;width:360px}
.t small{letter-spacing:.28em;text-transform:uppercase;font-size:12px;color:#E2C275;font-weight:600}
.t h1{font-family:Cormorant,serif;font-weight:600;font-size:66px;line-height:.98;margin:14px 0 18px}
.t p{font-size:16px;line-height:1.5;color:rgba(245,241,232,.72)}
.chips{position:absolute;left:56px;bottom:52px;display:flex;gap:8px;flex-wrap:wrap;width:520px}
.chips span{font-size:12px;padding:6px 12px;border-radius:99px;border:1px solid rgba(226,194,117,.45);color:#E2C275}
.blk{border-radius:8px;background:rgba(245,241,232,.08);border:1px solid rgba(255,255,255,.06)}
.gold{background:linear-gradient(135deg,#E2C275,#B8923A);border:0}
"""

def wire(kind):
    if kind == 'dashboard':
        bars = ''.join(f'<div class="blk gold" style="height:{h}px;width:26px;opacity:{.5+h/300}"></div>' for h in (60,95,70,130,110,160,140,190))
        return f'''<div class="body" style="grid-template-columns:repeat(3,1fr)">
          <div class="blk" style="height:70px"></div><div class="blk" style="height:70px"></div><div class="blk" style="height:70px"></div>
          <div class="blk" style="grid-column:1/4;height:220px;display:flex;align-items:flex-end;gap:16px;padding:16px">{bars}</div></div>'''
    if kind == 'kanban':
        col = lambda n: '<div style="display:grid;gap:10px;align-content:start">' + ''.join('<div class="blk" style="height:%dpx"></div>' % (46 + (i * 17) % 30) for i in range(n)) + '</div>'
        return f'<div class="body" style="grid-template-columns:repeat(3,1fr);height:380px">{col(4)}{col(3)}{col(2)}</div>'
    if kind == 'shop':
        card = '<div class="blk" style="height:150px;display:grid;grid-template-rows:1fr 14px 14px;gap:8px;padding:10px"><div class="blk gold" style="opacity:.55"></div><div class="blk" style="width:70%"></div><div class="blk" style="width:40%"></div></div>'
        return f'<div class="body" style="grid-template-columns:repeat(3,1fr)">{card*6}</div>'
    if kind == 'crm':
        col = lambda n: '<div style="display:grid;gap:9px;align-content:start"><div class="blk gold" style="height:10px;width:60%"></div>' + ''.join('<div class="blk" style="height:58px"></div>' for _ in range(n)) + '</div>'
        return f'<div class="body" style="grid-template-columns:repeat(4,1fr);height:380px">{col(4)}{col(3)}{col(2)}{col(1)}</div>'
    if kind == 'church':
        return '''<div class="body"><div class="blk" style="height:170px;background:linear-gradient(180deg,rgba(226,194,117,.35),rgba(245,241,232,.05))"></div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px"><div class="blk" style="height:120px"></div><div class="blk" style="height:120px"></div><div class="blk" style="height:120px"></div></div></div>'''
    return '<div class="body"></div>'

CARDS = [
    ('bahnel-beauty', 'Bahnel Beauty', 'Gestion de salon', 'Rendez-vous, clients, stock, ventes et finances', ['React', 'Vite', 'Tailwind', 'Supabase'], 'dashboard', 'rgba(226,194,117,.28)'),
    ('kantara', 'Kantara', 'Gestion de projets', 'Kanban, jalons, clients, équipe et export', ['JavaScript', 'Supabase', 'CSS'], 'kanban', 'rgba(90,140,230,.30)'),
    ('base-de-donne', 'CRM Pro', 'Clients et prospects', 'Pipeline commercial, devis et suivi', ['JavaScript', 'Supabase'], 'crm', 'rgba(226,194,117,.22)'),
    ('tableau-de-bord-auto-ecole', 'Auto-École', 'Tableau de bord', 'Élèves, planning, examens et paiements', ['JavaScript', 'Supabase'], 'dashboard', 'rgba(90,140,230,.26)'),
    ('boutique', 'Mano-shop', 'Boutique en ligne', 'Catalogue, panier et commande', ['React', 'TypeScript', 'Tailwind'], 'shop', 'rgba(226,194,117,.26)'),
    ('ceec', 'CEEC', 'Site d’église', 'Services, rendez-vous, veille et fondation', ['React', 'TypeScript', 'Tailwind'], 'church', 'rgba(150,120,230,.24)'),
]

def card_html(c):
    _, title, sub, desc, tags, kind, c1 = c
    chips = ''.join(f'<span>{t}</span>' for t in tags)
    return f"""<html><head><meta charset=utf-8><style>:root{{--c1:{c1}}}{BASE_CSS}</style></head><body>
    <div class="t"><small>{sub}</small><h1>{title}</h1><p>{desc}</p></div>
    <div class="win"><div class="bar"><i></i><i></i><i></i></div>{wire(kind)}</div>
    <div class="chips">{chips}</div></body></html>"""

OG = f"""<html><head><meta charset=utf-8><style>{font_face()}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:1200px;height:630px;overflow:hidden;font-family:Inter,sans-serif;color:#F5F1E8;position:relative;
background:radial-gradient(900px 600px at 80% 20%,rgba(226,194,117,.30),transparent 60%),linear-gradient(160deg,#0B1F3A,#050E1F)}}
body:before{{content:'';position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:48px 48px}}
.l{{position:absolute;left:72px;top:150px;width:660px}}
small{{letter-spacing:.3em;text-transform:uppercase;font-size:17px;color:#E2C275;font-weight:600}}
h1{{font-family:Cormorant,serif;font-weight:600;font-size:112px;line-height:.95;margin:22px 0 26px}}
p{{font-size:26px;line-height:1.4;color:rgba(245,241,232,.78)}}
.u{{position:absolute;left:72px;bottom:54px;font-size:20px;color:#E2C275;letter-spacing:.06em}}
img{{position:absolute;right:110px;bottom:-4px;height:600px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.5))}}
</style></head><body>
<div class="l"><small>Portfolio 3D</small><h1>Oumate<br>Razakou</h1><p>Développeur Full Stack · IA &amp; Big Data · Finance de marché</p></div>
<div class="u">zacksslecapitaine1-pixel.github.io/Oumate-Razakou</div>
<img src="file://{WORK}/hero-cutout.png"></body></html>"""

ICON = lambda s: f"""<html><head><meta charset=utf-8><style>{font_face()}*{{margin:0}}body{{width:{s}px;height:{s}px;background:linear-gradient(145deg,#0B1F3A,#050E1F);display:grid;place-items:center}}
div{{font-family:Cormorant,serif;font-weight:600;font-size:{int(s*.5)}px;color:#E2C275;letter-spacing:.02em;border:{max(2,s//64)}px solid #E2C275;border-radius:{s//5}px;width:{int(s*.82)}px;height:{int(s*.82)}px;display:grid;place-items:center;padding-bottom:{s//28}px}}</style></head><body><div>OR</div></body></html>"""

def show(pg, html):
    f = os.path.join(WORK, '_tmp_card.html')
    open(f, 'w').write(html)
    pg.goto('file://' + f)
    pg.evaluate('document.fonts.ready')
    pg.wait_for_timeout(350)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 960, 'height': 600})
    out = os.path.join(PUB, 'assets', 'projects')
    for c in CARDS:
        show(pg, card_html(c))
        pg.screenshot(path=os.path.join(out, c[0] + '.png'))
    pg.set_viewport_size({'width': 1200, 'height': 630})
    show(pg, OG)
    pg.screenshot(path=os.path.join(PUB, 'og-image.jpg'), type='jpeg', quality=88)
    for s, name in ((512, 'icon-512.png'), (192, 'icon-192.png'), (180, 'apple-touch-icon.png'), (48, 'favicon-48.png')):
        pg.set_viewport_size({'width': s, 'height': s})
        show(pg, ICON(s))
        pg.screenshot(path=os.path.join(PUB, name))
    b.close()

# convertir les cartes en webp
from PIL import Image
for c in CARDS:
    pth = os.path.join(PUB, 'assets', 'projects', c[0] + '.png')
    Image.open(pth).convert('RGB').save(pth[:-4] + '.webp', quality=82, method=6)
    os.remove(pth)
print('ok')
