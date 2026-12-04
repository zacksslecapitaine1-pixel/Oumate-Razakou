#!/usr/bin/env python3
"""CV en PDF (A4, une page) généré avec Chromium sans écran."""
import os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NM = os.path.join(ROOT, 'node_modules')
WORK = '/home/claude/work'
d1 = os.path.join(NM, '@fontsource/cormorant-garamond/files')
d2 = os.path.join(NM, '@fontsource-variable/inter/files')

HTML = f"""<html><head><meta charset=utf-8><style>
@font-face{{font-family:Cormorant;font-weight:600;src:url(file://{d1}/cormorant-garamond-latin-600-normal.woff2)}}
@font-face{{font-family:Inter;font-weight:100 900;src:url(file://{d2}/inter-latin-wght-normal.woff2)}}
@page{{size:A4;margin:0}}
*{{box-sizing:border-box;margin:0;padding:0}}
html{{height:296mm;overflow:hidden}}
body{{width:210mm;height:296mm;overflow:hidden;font-family:Inter,sans-serif;font-size:8.6pt;line-height:1.45;color:#0B1F3A;display:grid;grid-template-columns:64mm 1fr;font-variant-numeric:lining-nums}}
aside{{background:linear-gradient(170deg,#0B1F3A,#050E1F);color:#F5F1E8;padding:11mm 7mm}}
aside img{{width:36mm;height:36mm;border-radius:50%;object-fit:cover;object-position:60% 28%;border:1.2mm solid #E2C275;display:block;margin:0 auto 6mm}}
aside h3{{font-family:Cormorant,serif;font-weight:600;font-size:12.5pt;color:#E2C275;letter-spacing:.04em;text-transform:uppercase;margin:6mm 0 2mm;padding-bottom:1.2mm;border-bottom:.25mm solid rgba(226,194,117,.45)}}
aside p,aside li{{font-size:8pt;color:rgba(245,241,232,.9);margin-bottom:1.3mm;word-break:break-word}}
aside ul{{list-style:none}}
aside li b{{color:#E2C275;font-weight:600}}
main{{padding:11mm 10mm 9mm 9mm}}
h1{{font-family:Cormorant,serif;font-weight:600;font-size:30pt;line-height:1;letter-spacing:-.01em}}
.role{{font-family:Cormorant,serif;font-size:13.5pt;color:#B8923A;margin:1.5mm 0 4mm;font-weight:600}}
h2{{font-family:Cormorant,serif;font-weight:600;font-size:13pt;text-transform:uppercase;letter-spacing:.06em;color:#0B1F3A;margin:5mm 0 2mm;display:flex;align-items:center;gap:3mm}}
h2:after{{content:'';flex:1;height:.25mm;background:#B8923A}}
.item{{margin-bottom:2.2mm}}
.item b{{font-weight:650}}
.item small{{color:#B8923A;font-weight:600}}
.item span{{color:#4a5a73}}
.proj{{display:grid;grid-template-columns:1fr 1fr;gap:1.6mm 5mm}}
.proj div{{break-inside:avoid}}
.proj b{{font-weight:650}}
.proj span{{display:block;color:#4a5a73;font-size:7.6pt}}
.lead{{font-size:8.8pt}}
</style></head><body>
<aside>
  <img src="file://{WORK}/portrait_cv.jpg">
  <h3>Contact</h3>
  <ul>
    <li><b>Email</b><br>zacksslecapitaine.1@gmail.com</li>
    <li><b>Téléphone / WhatsApp</b><br>+228 92 10 19 69</li>
    <li><b>Lieu</b><br>Lomé, Togo</li>
    <li><b>LinkedIn</b><br>linkedin.com/in/zackss-oumate-338a2326a</li>
    <li><b>GitHub</b><br>github.com/zacksslecapitaine1-pixel</li>
    <li><b>Portfolio 3D</b><br>zacksslecapitaine1-pixel.github.io/Oumate-Razakou</li>
  </ul>
  <h3>Langues</h3>
  <ul><li>Français : langue maternelle</li><li>Anglais : niveau B2 (certificat)</li><li>Éwé : courant</li></ul>
  <h3>Compétences</h3>
  <ul><li><b>Web</b> : React, Vite, JavaScript, TypeScript, HTML, CSS, Tailwind, Three.js, SEO, PWA</li>
  <li><b>Données</b> : Supabase / PostgreSQL, tableaux de bord, agents IA, automatisation</li>
  <li><b>Finance</b> : Monte Carlo, Black-Scholes, backtest (simulateurs de démonstration)</li></ul>
  <h3>Qualités</h3>
  <ul><li>Apprend vite</li><li>Capacité d'adaptation</li><li>Leadership positif</li><li>Travail d'équipe</li><li>Sens des responsabilités</li><li>Dynamisme et enthousiasme</li></ul>
  <h3>Centres d'intérêt</h3>
  <ul><li>Finance de marché</li><li>Musique · Basketball</li><li>Cultures étrangères</li><li>Bénévolat d'association</li></ul>
</aside>
<main>
  <h1>Oumate Razakou</h1>
  <div class="role">Développeur Full Stack · Étudiant en IA et Big Data</div>
  <p class="lead">Étudiant en première année de licence professionnelle en Intelligence Artificielle et Big Data à l'ESGIS (Lomé) et développeur Full Stack sous la marque Dev.zak. Passionné par l'analyse de données, la résolution de problèmes et la finance de marché, je vise un master en finance quantitative puis le métier d'analyste financier. Je recherche un stage ou une alternance pendant les périodes de vacances (IA, Big Data, développement, analyse de données y compris en finance). J'apprends vite et je livre proprement.</p>

  <h2>Formation</h2>
  <div class="item"><b>Licence professionnelle Intelligence Artificielle &amp; Big Data, 1<sup>re</sup> année</b> <small>· en cours</small><br><span>ESGIS, Lomé, Togo</span></div>
  <div class="item"><b>Diplôme certifié en Informatique et Logistique</b><br><span>CEFOP-AV, Lomé, Togo</span></div>
  <div class="item"><b>Certificat de langue anglaise, niveau B2</b><br><span>English Language Center, Lomé, Togo</span></div>
  <div class="item"><b>Baccalauréat série D</b><br><span>Lycée Lysang, Lomé, Togo</span></div>
  <div class="item"><b>Permis de conduire, catégorie B</b></div>

  <h2>Projets (publics sur GitHub)</h2>
  <div class="proj">
    <div><b>Maison Bahnel</b><span>Site premium d'un spa, hero 3D, réservation via WhatsApp (React, Three.js)</span></div>
    <div><b>Bahnel Beauty Institute</b><span>Gestion d'un institut : rendez-vous, stock, finances (React, Supabase)</span></div>
    <div><b>Kantara</b><span>Gestion de projets : Kanban, clients, équipe, export (JavaScript, Supabase)</span></div>
    <div><b>Hôtel Résidence Majesté</b><span>Site vitrine, réservation par chatbot, SEO</span></div>
    <div><b>Carte réseau 3D · Carte graphique 3D</b><span>Explorateurs 3D interactifs, hors ligne (Three.js)</span></div>
    <div><b>KLB Studio · English Language Center</b><span>Sites vitrines pour un vidéaste et un centre de langues</span></div>
  </div>

  <h2>Expériences</h2>
  <div class="item"><b>Développeur Full Stack indépendant — Dev.zak</b> <small>· Lomé</small><br><span>Création de sites web, boutiques en ligne et applications de gestion pour des clients de l'hôtellerie, de la beauté, de l'éducation et de l'automobile.</span></div>
  <div class="item"><b>Animateur (CDD)</b> <small>· Établissement Lysang, Lomé</small><br><span>Programme d'activités adapté à l'âge des enfants, sécurité des participants, animation d'ateliers, jeux et spectacles, dynamique de groupe positive.</span></div>
  <div class="item"><b>Bénévole d'association</b><br><span>Organisation et participation à des événements caritatifs pour soutenir des causes sociales.</span></div>
</main>
</body></html>"""

out = os.path.join(ROOT, 'public', 'assets', 'CV-Oumate-Razakou.pdf')
tmp = os.path.join(WORK, '_cv.html'); open(tmp, 'w').write(HTML)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--allow-file-access-from-files'])
    pg = b.new_page(); pg.goto('file://' + tmp); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(500)
    pg.pdf(path=out, format='A4', print_background=True, margin={'top': '0', 'bottom': '0', 'left': '0', 'right': '0'})
    pg.screenshot(path=os.path.join(WORK, '_cv.png'), full_page=False)
    b.close()
print('ok', os.path.getsize(out))
