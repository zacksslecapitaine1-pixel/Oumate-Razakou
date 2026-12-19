#!/usr/bin/env python3
"""Invite 'Jouer' près d'un jeu + panneau de jeu sur mobile. MOB=1 pour mobile."""
import os, sys, subprocess, time
from playwright.sync_api import sync_playwright
OUT='/home/claude/work/imm-shots'; PORT=8798; MOB=os.environ.get('MOB')=='1'
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d','/tmp/docs-dev'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        ctx=b.new_context(viewport={'width':390,'height':780} if MOB else {'width':1000,'height':600},device_scale_factor=1,has_touch=MOB,is_mobile=MOB)
        pg=ctx.new_page()
        pg.on('pageerror',lambda e: errs.append('PAGE '+str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite=1',wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine',timeout=90000); pg.wait_for_timeout(2500)
        pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(1000)
        pg.click('#enter-world'); pg.wait_for_timeout(3500); pg.evaluate("window.__world.start()"); pg.wait_for_timeout(800)
        pg.evaluate("window.__world.setTime('day')")
        pg.evaluate("(()=>{const P=window.__world.P;P.x=-20.5;P.z=84.4;P.face=Math.PI/2})()"); pg.wait_for_timeout(3500)
        pg.screenshot(path=f"{OUT}/ui-prompt-{'mob' if MOB else 'desk'}.png")
        print('prompt:', pg.evaluate("document.querySelector('#w-prompt')?.textContent"))
        pg.evaluate("window.__world.enterStation(window.__world.STATIONS.find(s=>s.id==='basket'))"); pg.wait_for_timeout(4500)
        pg.screenshot(path=f"{OUT}/ui-game-{'mob' if MOB else 'desk'}.png")
        pg.evaluate("window.__world.leaveGame()"); pg.wait_for_timeout(1500)
        pg.screenshot(path=f"{OUT}/ui-after-{'mob' if MOB else 'desk'}.png")
        print('mode after:', pg.evaluate("window.__world.mode"))
        b.close()
finally: srv.terminate()
print('done', errs[:6])
