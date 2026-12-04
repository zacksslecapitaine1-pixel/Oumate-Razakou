#!/usr/bin/env python3
"""Test du site dans Chromium sans écran : captures + erreurs console."""
import os, sys, subprocess, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = '/home/claude/work/site-shots'; os.makedirs(OUT, exist_ok=True)
PORT = 8765
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', os.path.join(ROOT, 'docs')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
        for name, vp, mobile in (('desk', {'width': 1440, 'height': 900}, False), ('mob', {'width': 390, 'height': 800}, True)):
            ctx = b.new_context(viewport=vp, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
            pg = ctx.new_page()
            pg.on('console', lambda m, n=name: errs.append(f'[{n}] {m.type}: {m.text}') if m.type in ('error', 'warning') else None)
            pg.on('pageerror', lambda e, n=name: errs.append(f'[{n}] PAGEERROR {e}'))
            pg.goto(f'http://localhost:{PORT}/?skip=1&lite=1' if mobile else f'http://localhost:{PORT}/?skip=1', wait_until='load')
            pg.wait_for_timeout(4500)
            pg.screenshot(path=f'{OUT}/{name}-1-hero.png')
            H = pg.evaluate('document.documentElement.scrollHeight')
            for i, sel in enumerate(['#about', '#projects', '#world', '#skills', '#finance', '#journey', '#contact']):
                pg.evaluate(f"document.querySelector('{sel}').scrollIntoView()")
                pg.wait_for_timeout(1600)
                pg.screenshot(path=f'{OUT}/{name}-{i+2}-{sel[1:]}.png')
            print(name, 'height', H)
            ctx.close()
        b.close()
finally:
    srv.terminate()
print('\n'.join(errs[:40]) or 'aucune erreur console')
