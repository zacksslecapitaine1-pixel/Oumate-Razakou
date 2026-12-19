#!/usr/bin/env python3
"""Teste la conduite voiture et moto (physique déterministe) + captures. VEH=car,moto TIME=day|night"""
import os, sys, subprocess, time, json
from playwright.sync_api import sync_playwright
SERVE=os.environ.get('SERVE','/tmp/docs-dev'); OUT='/home/claude/work/imm-shots'; PORT=8797
VEHS=os.environ.get('VEH','car,moto').split(','); TIME=os.environ.get('TIME','day')
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d',SERVE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg=b.new_context(viewport={'width':900,'height':560},device_scale_factor=1).new_page()
        pg.on('pageerror',lambda e: errs.append('PAGE '+str(e)))
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite=1',wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine',timeout=90000); pg.wait_for_timeout(2500)
        pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(1200)
        pg.click('#enter-world'); pg.wait_for_timeout(3500); pg.evaluate("window.__world.start()"); pg.wait_for_timeout(500)
        pg.evaluate("window.__world.setTime('%s')"%TIME); pg.wait_for_timeout(3000)
        for v in VEHS:
            pg.evaluate("(id)=>window.__world.enterCar(window.__world.VEHS[id])",v); pg.wait_for_timeout(600)
            def run(n,inp,dt=1/30): return pg.evaluate("([n,i,dt])=>window.__world.stepCar(n,i,dt)",[n,inp,dt])
            def reset(): pg.evaluate("(id)=>{const w=window.__world,k=w.VEHS[id].S;k.x=id==='car'?-8:8.5;k.z=209.7;k.yaw=Math.PI;k.vx=k.vz=0;k.steer=0;k.roll=0}",v)
            def fmt(r): return f"{round(r['speed']*3.6)} km/h z={round(r['z'])}"
            reset(); r=run(30,{'throttle':1}); print(v,'1 s :',fmt(r))
            r=run(60,{'throttle':1}); print(v,'3 s :',fmt(r)); pg.wait_for_timeout(1200); pg.screenshot(path=f'{OUT}/drive-{v}-cam0.png')
            r=run(15,{'throttle':-1}); print(v,'freinage 0.5 s ->',fmt(r))
            r=run(30,{'throttle':-1}); print(v,'freinage 1.5 s ->',fmt(r),'vF',round(r['vF'],1))
            reset(); run(45,{'throttle':1}); y0=run(1,{'throttle':1})['yaw']
            r=run(15,{'throttle':1,'steer':1,'brake':True}); print(v,'drift 0.5 s : yaw',round(r['yaw']-y0,2),'rad slip',round(r['slip'],2),fmt(r))
            pg.wait_for_timeout(900); pg.screenshot(path=f'{OUT}/drive-{v}-drift.png')
            r=run(15,{'throttle':1,'steer':1,'brake':True}); print(v,'drift 1 s : yaw',round(r['yaw']-y0,2),'rad slip',round(r['slip'],2),fmt(r))
            r=run(60,{'steer':0,'throttle':0}); print(v,'après',fmt(r),'slip',round(r['slip'],2))
            for cam in (1,2):
                reset(); pg.evaluate("(c)=>window.__world.setCam(c)",cam); run(40,{'throttle':0.6}); pg.wait_for_timeout(1500); pg.screenshot(path=f'{OUT}/drive-{v}-cam{cam}.png')
            pg.evaluate("window.__world.setCam(0)")
            reset(); run(40,{'throttle':1}); r=run(40,{'throttle':0.6,'steer':-1}); print(v,'virage gauche :',fmt(r),'roll',round(r['roll'],2),'yaw',round(r['yaw'],2))
            pg.wait_for_timeout(1000); pg.screenshot(path=f'{OUT}/drive-{v}-turn.png')
            pg.evaluate("(id)=>{const k=window.__world.VEHS[id].S;k.vx=0;k.vz=0}",v); run(5,{})
            pg.evaluate("window.__world.exitCar()")
            pg.wait_for_timeout(300)
        b.close()
finally:
    srv.terminate()
print('\n'.join(errs[:20]) or 'aucune erreur console')
