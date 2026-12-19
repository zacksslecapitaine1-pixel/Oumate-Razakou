#!/usr/bin/env python3
"""Planche contact de la marche : vue de côté à plusieurs vitesses et phases. SERVE=/tmp/docs-dev"""
import os, sys, subprocess, time
from playwright.sync_api import sync_playwright
SERVE=os.environ.get('SERVE','/tmp/docs-dev'); OUT='/home/claude/work/imm-shots'; PORT=8794
SPEEDS=[float(x) for x in os.environ.get('SPEEDS','0,2,5.4,12').split(',')]; STEPS=int(os.environ.get('STEPS','4')); VIEW=os.environ.get('VIEW','side')
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d',SERVE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg=b.new_context(viewport={'width':520,'height':620},device_scale_factor=1).new_page()
        pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite=1',wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine',timeout=90000); pg.wait_for_timeout(2500)
        pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(1200)
        pg.click('#enter-world'); pg.wait_for_timeout(3500); pg.evaluate("window.__world.start()"); pg.wait_for_timeout(800)
        pg.evaluate("(()=>{const w=window.__world; w.P.x=0; w.P.z=60; w.P.face=%s; w.setTime&&w.setTime('day');})()" % ("Math.PI/2" if VIEW=='side' else "0"))
        pg.wait_for_timeout(800)
        k=0
        for sp in SPEEDS:
            for i in range(STEPS):
                # on fait avancer la foulée jusqu'à la phase voulue
                pg.evaluate("""([sp,i,steps])=>{const w=window.__world; w.dbg.pose=null; const c=w.char; c.reset();
                  const run=sp>8.5; for(let n=0;n<240;n++) c.pose({dt:1/60,speed:sp,run,grounded:true,vy:0,turn:0});
                  // avance jusqu'à la phase i/steps de la foulée
                  const f=sp>0.25?Math.min(3.5,Math.max(0.6,sp*(run?0.3:0.5)/(2*0.4))):0;
                  const extra=Math.round((i/steps)/Math.max(f,0.01)*60); if(sp>0.25) for(let n=0;n<extra;n++) c.pose({dt:1/60,speed:sp,run,grounded:true,vy:0,turn:0});
                  w.dbg.pose={speed:sp,run,grounded:true,vy:0};
                  const px=w.P.x,pz=w.P.z; const side=%s;
                  if(side) w.setFree([px,w.P.y+0.9,pz-6.0],[px,w.P.y+0.85,pz],36,0.1); else w.setFree([px,w.P.y+1.0,pz-6.5],[px,w.P.y+0.9,pz],34,0.1);}""" % ('true' if VIEW=='side' else 'false'), [sp,i,STEPS])
                pg.wait_for_timeout(1500)
                pg.screenshot(path=f'{OUT}/pose-{VIEW}-{k:02d}.png'); k+=1
        b.close()
finally:
    srv.terminate()
print('shots',k, errs[:5])
