#!/usr/bin/env python3
"""Mesure appels de dessin / triangles / mémoire en différents lieux du monde. LITE=0|1 TIME=day|night"""
import os, sys, subprocess, time, json
from playwright.sync_api import sync_playwright
SERVE=os.environ.get('SERVE','/tmp/docs-dev'); PORT=8799; LITE=os.environ.get('LITE','0'); TIME=os.environ.get('TIME','day')
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d',SERVE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
VIEWS={'plage':([0,4,225],[0,2,150],60),'parking':([-8,6,215],[0,2,170],60),'avenue':([0,6,160],[0,3,90],60),'place':([0,8,60],[0,4,0],60),'parc':([-60,6,130],[-60,3,84],60),'ville-haut':([0,120,200],[0,0,40],55),'ville-rue':([-60,5,10],[0,5,-50],60)}
errs=[]
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg=b.new_context(viewport={'width':1100,'height':620},device_scale_factor=1).new_page()
        pg.on('pageerror',lambda e: errs.append('PAGE '+str(e)))
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite={LITE}',wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine',timeout=90000); pg.wait_for_timeout(2500)
        pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(1200)
        pg.click('#enter-world'); pg.wait_for_timeout(3500); pg.evaluate("window.__world.start()"); pg.wait_for_timeout(500)
        pg.evaluate("window.__world.setTime('%s')"%TIME); pg.wait_for_timeout(3000)
        pg.evaluate("(()=>{const w=window.__world,r=w.renderer,o=r.render.bind(r);window.__perf={};r.render=(sc,c)=>{o(sc,c);if(sc===w.scene){const i=r.info;window.__perf={calls:i.render.calls,tris:i.render.triangles}}}})()")
        for name,(pp,ll,f) in VIEWS.items():
            pg.evaluate("([p,l,f])=>window.__world.setFree(p,l,f,0.3)",[pp,ll,f]); pg.wait_for_timeout(2500)
            r=pg.evaluate("(()=>{const i=window.__world.renderer.info;return {...window.__perf,geo:i.memory.geometries,tex:i.memory.textures,prog:i.programs?i.programs.length:0}})()")
            print(f'{name:11s}',json.dumps(r))
        pg.evaluate("window.__world.setFree(null)")
        print('pixelRatio',pg.evaluate("window.__world.renderer.getPixelRatio()"))
        b.close()
finally: srv.terminate()
print('\n'.join(errs[:10]) or 'aucune erreur console')
