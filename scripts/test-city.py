#!/usr/bin/env python3
"""Vues libres de la cité. VIEWS='nom:px,py,pz:lx,ly,lz:fov;...' TIME=day|night SERVE=/tmp/docs-dev"""
import os, sys, subprocess, time
from playwright.sync_api import sync_playwright
SERVE=os.environ.get('SERVE','/tmp/docs-dev'); OUT='/home/claude/work/imm-shots'; PORT=8795
TIME=os.environ.get('TIME','day'); PREFIX=os.environ.get('PREFIX','city')
VW=int(os.environ.get('W','900')); VH=int(os.environ.get('H','600'))
DEF='aerial:0,260,230:0,0,10:55;north:60,40,-30:60,3,-80:60;plaza:0,6,50:0,6,-20:62'
VIEWS=[v.split(':') for v in os.environ.get('VIEWS',DEF).split(';')]
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d',SERVE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg=b.new_context(viewport={'width':VW,'height':VH},device_scale_factor=1).new_page()
        pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite=1',wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine',timeout=90000); pg.wait_for_timeout(2500)
        pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(1200)
        pg.click('#enter-world'); pg.wait_for_timeout(3500); pg.evaluate("window.__world.start()"); pg.wait_for_timeout(500)
        pg.evaluate("window.__world.setTime('%s')"%TIME); pg.wait_for_timeout(5000)
        if os.environ.get('RIDER'):
            pg.evaluate("window.__world.enterCar(window.__world.VEHS.%s)"%os.environ['RIDER']); pg.wait_for_timeout(800); pg.evaluate("window.__world.setCam(1)")
        for name,pos,look,fov in VIEWS:
            if name.startswith('@'):
                o=pg.evaluate("(()=>{const k=window.__world.%s; return [k.x,k.y,k.z]})()"%os.environ.get('REF','KM'))
                pos=','.join(str(o[i]+float(v)) for i,v in enumerate(pos.split(','))); look=','.join(str(o[i]+float(v)) for i,v in enumerate(look.split(',')))
            pg.evaluate("([p,l,f])=>window.__world.setFree(p,l,f,0.3)",[[float(x) for x in pos.split(',')],[float(x) for x in look.split(',')],float(fov)])
            pg.wait_for_timeout(2500)
            pg.screenshot(path=f'{OUT}/{PREFIX}-{name}.png')
        b.close()
finally:
    srv.terminate()
print('done', errs[:8])
