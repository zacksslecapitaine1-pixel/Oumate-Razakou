#!/usr/bin/env python3
"""Teste les mini-jeux. GAMES=basket,penalty,... TIME=day|night SERVE=/tmp/docs-dev"""
import os, sys, subprocess, time, json
from playwright.sync_api import sync_playwright
SERVE=os.environ.get('SERVE','/tmp/docs-dev'); OUT='/home/claude/work/imm-shots'; PORT=8796
TIME=os.environ.get('TIME','day'); GAMES=os.environ.get('GAMES','basket,penalty,bowling,golf,seesaw,chess').split(',')
VW=int(os.environ.get('W','800')); VH=int(os.environ.get('H','500'))
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d',SERVE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
SCRIPTS={
'basket':"""(async()=>{const w=window.__world;const g=w.game;w.dbgIn.act=true;let i=0;while(i<600){w.stepGame(1);if(Math.abs(g.st.power-g.st.sweet)<0.012)break;i++}w.dbgIn.act=false;w.stepGame(1);return {phase:g.st.phase,sweet:g.st.sweet,i}})()""",
'penalty':"""(async()=>{const w=window.__world;const g=w.game;w.dbgIn.x=0.4;w.stepGame(20);w.dbgIn.x=0;w.dbgIn.act=true;let i=0;while(i<600){w.stepGame(1);if(g.st.power>0.62)break;i++}w.dbgIn.act=false;w.stepGame(1);return {phase:g.st.phase,u:g.st.u,v:g.st.v,outcome:g.st.outcome}})()""",
'bowling':"""(async()=>{const w=window.__world;const g=w.game;w.dbgIn.act=true;let i=0;while(i<600){w.stepGame(1);if(Math.abs(g.st.power-0.7)<0.02)break;i++}w.dbgIn.act=false;w.stepGame(1);return {phase:g.st.phase}})()""",
'golf':"""(async()=>{const w=window.__world;const g=w.game;w.dbgIn.act=true;let i=0;while(i<600){w.stepGame(1);if(g.st.power>0.5)break;i++}w.dbgIn.act=false;w.stepGame(1);return {phase:g.st.phase}})()""",
'seesaw':"""(async()=>{const w=window.__world;w.dbgIn.act=true;w.stepGame(1);w.dbgIn.act=false;w.stepGame(2);w.dbgIn.x=-0.5;w.stepGame(25);return {phase:w.game.st.phase,s:w.game.st.s,th:w.game.st.th}})()""",
'chess':"""(async()=>{const w=window.__world;const g=w.game;w.dbgIn.navs.push({x:0,z:0});w.dbgIn.act=true;w.stepGame(1);w.dbgIn.act=false;w.stepGame(1);return {sel:g.st.sel,moves:g.st.moves.length}})()""",
}
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg=b.new_context(viewport={'width':VW,'height':VH},device_scale_factor=1).new_page()
        pg.on('pageerror',lambda e: errs.append('PAGE '+str(e)))
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.goto(f'http://localhost:{PORT}/?skip=1&debug=1&nolenis=1&lite=1',wait_until='load')
        pg.wait_for_function('window.__site && window.__site.cine',timeout=90000); pg.wait_for_timeout(2500)
        pg.evaluate("window.__site.cine.jump(window.__site.cine.waypoints.indexOf('world@1'))"); pg.wait_for_timeout(1200)
        pg.click('#enter-world'); pg.wait_for_timeout(3500); pg.evaluate("window.__world.start()"); pg.wait_for_timeout(500)
        pg.evaluate("window.__world.setTime('%s')"%TIME); pg.wait_for_timeout(4000)
        # vue d'ensemble du parc
        pg.evaluate("([p,l,f])=>window.__world.setFree(p,l,f,0.3)",[[-60,60,150],[-60,0,84],58]); pg.wait_for_timeout(2500); pg.screenshot(path=f'{OUT}/games-overview.png')
        pg.evaluate("([p,l,f])=>window.__world.setFree(p,l,f,0.3)",[[-125,40,120],[-95,0,80],60]); pg.wait_for_timeout(2000); pg.screenshot(path=f'{OUT}/games-west.png')
        pg.evaluate("([p,l,f])=>window.__world.setFree(p,l,f,0.3)",[[10,35,130],[35,0,84],60]); pg.wait_for_timeout(2000); pg.screenshot(path=f'{OUT}/games-east.png')
        pg.evaluate("window.__world.setFree(null)")
        for gid in GAMES:
            pg.evaluate("(id)=>window.__world.enterStation(window.__world.STATIONS.find(s=>s.id===id))",gid)
            pg.wait_for_timeout(4500); pg.screenshot(path=f'{OUT}/game-{gid}-0.png')
            r=pg.evaluate(SCRIPTS[gid]); print(gid,json.dumps(r))
            for k in (1,2):
                pg.wait_for_timeout(3000); pg.evaluate("window.__world.stepGame(%d)"%(18 if k==1 else 40)); pg.wait_for_timeout(1500); pg.screenshot(path=f'{OUT}/game-{gid}-{k}.png')
            print(gid,'state',json.dumps(pg.evaluate("(()=>{const s=window.__world.game.st; return Object.fromEntries(Object.entries(s).filter(([k,v])=>typeof v!=='object'))})()")))
            pg.evaluate("window.__world.leaveGame()"); pg.wait_for_timeout(600)
        b.close()
finally:
    srv.terminate()
print('done', errs[:10])
