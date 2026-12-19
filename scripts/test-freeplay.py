#!/usr/bin/env python3
"""Test entrée/sortie du monde libre + EN + lite. Usage : SERVE=/tmp/docs-dev python3 scripts/test-freeplay.py"""
import os, sys, subprocess, time
from playwright.sync_api import sync_playwright
SERVE=os.environ.get('SERVE','/tmp/docs-dev'); OUT='/home/claude/work/imm-shots'; PORT=8791
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d',SERVE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        ctx=b.new_context(viewport={'width':1440,'height':900},device_scale_factor=1)
        pg=ctx.new_page()
        pg.on('console',lambda m: errs.append(f'{m.type}: {m.text}') if (m.type in('error','warning') and 'AudioContext' not in m.text) else None)
        pg.on('pageerror',lambda e: errs.append(f'PAGEERROR {e}'))
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite=0',wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine',timeout=90000)
        pg.wait_for_timeout(3000)
        # EN
        pg.click('#lang'); pg.wait_for_timeout(800)
        print('lang EN title:', pg.evaluate("document.querySelector('.hero-role')?.textContent"))
        pg.screenshot(path=f'{OUT}/fp-en-hero.png')
        pg.click('#lang'); pg.wait_for_timeout(500)
        # entrée via bouton nav
        y=pg.evaluate("window.__site.scrollToAnchor('world@1')"); pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{OUT}/fp-world1.png')
        pg.click('#enter-world'); pg.wait_for_timeout(5000)
        print('in-world:', pg.evaluate("document.documentElement.classList.contains('in-world')"), 'inGame:', pg.evaluate("window.__site.world.inGame"))
        pg.screenshot(path=f'{OUT}/fp-ingame-start.png')
        # chercher un bouton Jouer dans le HUD
        btns=pg.evaluate("[...document.querySelectorAll('#world-root button')].map(b=>b.textContent.trim()).slice(0,12)")
        print('HUD buttons:', btns)
        pg.screenshot(path=f'{OUT}/fp-ingame-hud.png')
        # sortie
        pg.evaluate("window.__site.leaveWorld()"); pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(3000)
        print('after leave in-world:', pg.evaluate("document.documentElement.classList.contains('in-world')"), 'inGame:', pg.evaluate("window.__site.world.inGame"), 'scrollY', pg.evaluate("window.scrollY"))
        pg.screenshot(path=f'{OUT}/fp-after-leave.png')
        # second entrée via #open-world
        pg.click('#open-world'); pg.wait_for_timeout(4000)
        print('re-enter in-world:', pg.evaluate("document.documentElement.classList.contains('in-world')"))
        pg.evaluate("window.__site.leaveWorld()"); pg.wait_for_timeout(1500)
        print('erreurs :', '\n'.join(errs[:30]) or 'aucune erreur console', flush=True)
        ctx.close(); b.close()
finally:
    srv.terminate()
print('\n'.join(errs[:30]) or 'aucune erreur console')
