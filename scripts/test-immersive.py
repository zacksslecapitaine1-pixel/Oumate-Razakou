#!/usr/bin/env python3
"""Test du site immersif : captures aux points de passage de la caméra + erreurs console.
Usage : ANCH="hero@0,about@0.4" VP=desk|mob SERVE=/tmp/docs-dev python3 scripts/test-immersive.py"""
import os, sys, subprocess, time
from playwright.sync_api import sync_playwright
SERVE = os.environ.get('SERVE', '/tmp/docs-dev'); VP = os.environ.get('VP', 'desk'); LITE = os.environ.get('LITE', '0')
ANCH = [a for a in os.environ.get('ANCH', 'hero@0,hero@1,about@0,about@0.4,about@1,skills@0,skills@0.5,skills@1').split(',') if a]
WAIT = int(os.environ.get('WAIT', '2500')); PREFIX = os.environ.get('PREFIX', 'a')
OUT = '/home/claude/work/imm-shots'; os.makedirs(OUT, exist_ok=True)
PORT = 8790
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', SERVE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
        vp, mobile = ({'width': 1440, 'height': 900}, False) if VP == 'desk' else ({'width': 390, 'height': 800}, True)
        ctx = b.new_context(viewport=vp, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page()
        pg.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if (m.type in ('error', 'warning') and 'AudioContext' not in m.text) else None)
        pg.on('pageerror', lambda e: errs.append(f'PAGEERROR {e}'))
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite={LITE}', wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine', timeout=90000)
        pg.wait_for_timeout(4000)
        print('waypoints', pg.evaluate('window.__site.cine.waypoints.join(",")'), 'H', pg.evaluate('document.documentElement.scrollHeight'))
        for a in ANCH:
            y = pg.evaluate(f"window.__site.scrollToAnchor('{a}')")
            pg.evaluate(f"window.__site.cine.jump(window.__site.cine.waypoints.indexOf('{a}'))")
            pg.wait_for_timeout(WAIT)
            idx = pg.evaluate('window.__site.cine.index')
            if os.environ.get('HIDE'): pg.evaluate("document.querySelectorAll('#main,nav,.nav,#progress,#cursor').forEach(e=>e.style.visibility='hidden')")
            pg.screenshot(path=f'{OUT}/{PREFIX}-{VP}-{a.replace("@", "_")}.png')
            print(a, 'y', round(y), 'idx', round(idx, 2))
        ctx.close(); b.close()
finally:
    srv.terminate()
print('\n'.join(errs[:30]) or 'aucune erreur console')
