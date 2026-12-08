#!/usr/bin/env python3
"""Test du monde 3D dans Chromium sans écran : captures + erreurs console.
Usage : test-world.py [scénario ...]   (scénarios : spawn, plaza, car, night, mobile, all)"""
import os, sys, subprocess, time, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = '/home/claude/work/world-shots'; os.makedirs(OUT, exist_ok=True)
PORT = 8766
want = set(sys.argv[1:]) or {'spawn'}
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', os.environ.get('SERVE', os.path.join(ROOT, 'docs'))], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
ARGS = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']


def page(b, vp, mobile=False, q='world=1&skip=1&lite=1&debug=1'):
    ctx = b.new_context(viewport=vp, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page()
    pg.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: errs.append(f'PAGEERROR {e}'))
    pg.goto(f'http://localhost:{PORT}/?{q}', wait_until='load')
    return ctx, pg


def wait_world(pg, ms=60000):
    try:
        pg.wait_for_function('window.__world && window.__world.renderer', timeout=ms)
    except Exception as e:
        print('TIMEOUT attente du monde'); pg.screenshot(path=f'{OUT}/_timeout.png'); raise
    pg.wait_for_timeout(1500)


try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        ctx, pg = page(b, {'width': 1280, 'height': 760}, q='world=1&skip=1&lite=%s&debug=1&autostart=1' % os.environ.get('LITE', '1'))
        wait_world(pg)
        def shot(n): pg.screenshot(path=f'{OUT}/{n}.png')
        def tp(x, z, yaw=0, pitch=0.2):
            pg.evaluate(f'(()=>{{const w=__world; w.P.x={x}; w.P.z={z}; w.P.vx=w.P.vz=0; w.cam.yaw={yaw}; w.cam.pitch={pitch}; w.cam.init=false; w.cam.yawTo=null;}})()')
            pg.wait_for_timeout(2500)
        def at_place(pid, back=14, yawoff=0):
            pg.evaluate(f"""(()=>{{const w=__world; const l=w.LM.find(l=>l.id==='{pid}'); const d=Math.hypot(l.x,l.z)||1, dx=l.x/d, dz=l.z/d; const sp=l.id==='tower'?10:l.fp.hd+3.6; const sx=l.x+Math.sin(l.yaw)*sp, sz=l.z+Math.cos(l.yaw)*sp; w.P.x=sx+Math.sin(l.yaw)*{back}; w.P.z=sz+Math.cos(l.yaw)*{back}; w.P.vx=w.P.vz=0; w.cam.yaw=l.yaw+Math.PI+{yawoff}; w.cam.pitch=0.18; w.cam.init=false; w.cam.yawTo=null;}})()""")
            pg.wait_for_timeout(3000)
        if 'spawn' in want or 'all' in want:
            pg.wait_for_timeout(2500); shot('10-spawn')
            print(json.dumps(pg.evaluate('({calls: __world.renderer.info.render.calls, tris: __world.renderer.info.render.triangles, geos: __world.renderer.info.memory.geometries})')))
        if 'char' in want:
            pg.add_style_tag(content='.w-hud,.w-bottom,.w-keys,.w-help,.w-chip,.w-btn,.w-card,#w-minimap,canvas.w-mini{display:none!important}')
            pg.set_viewport_size({'width': 1000, 'height': 1000}); pg.wait_for_timeout(800)
            pg.evaluate("(()=>{const w=__world; w.P.x=60; w.P.z=215; w.P.vx=w.P.vz=0; w.P.face=0;})()")
            pg.wait_for_timeout(2500)
            pg.evaluate("(()=>{const c=__world.char; c.pose=()=>{}; c.head.rotation.set(0,0,0); c.torso.rotation.set(0,0,0); c.torso.scale.set(1,1,1);})()")
            print('CHAR build ms', pg.evaluate('__world.char.buildMs'), 'tris', pg.evaluate('__world.renderer.info.render.triangles'))
            CJS = "(a)=>{const w=__world; const r=w.char.root; r.updateMatrixWorld(true); const V=(c)=>{const v=w.camera.position.clone().set(c[0],c[1],c[2]); r.localToWorld(v); return [v.x,v.y,v.z];}; w.setFree(V(a.p),V(a.l),a.fov,0.05); return 1;}"
            views = {
              '59-char-full': ([0, 0.95, 6.5], [0, 0.88, 0], 28), '60-char-front': ([0, 1.0, 3.6], [0, 0.92, 0], 28), '61-char-34': ([2.4, 1.2, 2.6], [0, 0.9, 0], 28), '62-char-side': ([3.6, 1.0, 0], [0, 0.92, 0], 28),
              '63-char-back': ([0, 1.2, -3.6], [0, 0.95, 0], 28), '64-char-face': ([0.0, 1.68, 1.0], [0, 1.62, 0], 24), '65-char-face34': ([0.8, 1.7, 0.85], [0, 1.62, 0], 24),
              '66-char-torso': ([0, 1.25, 1.5], [0, 1.2, 0], 30), '67-char-feet': ([0.9, 0.35, 1.2], [0, 0.12, 0], 30), '68-char-hand': ([1.0, 1.0, 0.7], [0.25, 0.95, 0], 22)}
            for k, (pp, ll, f) in views.items():
                pg.evaluate(CJS, {'p': pp, 'l': ll, 'fov': f}); pg.wait_for_timeout(1400); shot(k)
            pg.evaluate('__world.setFree(null)')
        if 'charwalk' in want:
            pg.add_style_tag(content='.w-hud,.w-bottom,.w-keys,.w-help,.w-chip,.w-btn,.w-card,#w-minimap,canvas.w-mini{display:none!important}')
            pg.set_viewport_size({'width': 1000, 'height': 1000}); pg.wait_for_timeout(800)
            pg.evaluate("(()=>{const w=__world; w.P.x=60; w.P.z=215; w.P.vx=w.P.vz=0; w.P.face=0;})()")
            pg.wait_for_timeout(2500)
            CJS = "(a)=>{const w=__world; const r=w.char.root; r.updateMatrixWorld(true); const V=(c)=>{const v=w.camera.position.clone().set(c[0],c[1],c[2]); r.localToWorld(v); return [v.x,v.y,v.z];}; w.setFree(V(a.p),V(a.l),a.fov,0.05); return 1;}"
            POSE = "(a)=>{const c=__world.char; c.pose=()=>{}; if(!c._p){c._p=c.constructor;} return 1;}"
            def pose(speed, run, grounded=True, vy=0, steps=37):
                pg.evaluate("(a)=>{const c=__world.char; c.__real=c.__real||c.pose; for(let i=0;i<a.n;i++) c.__real({dt:0.016,speed:a.s,run:a.r,grounded:a.g,vy:a.v,onStep(){}}); c.pose=()=>{};}", {'n': steps, 's': speed, 'r': run, 'g': grounded, 'v': vy})
            for name, args in [('70-run-side', (9, True)), ('71-walk-side', (3, False)), ('72-jump-side', (6, False, False, 4, 3))]:
                pg.evaluate("(()=>{const c=__world.char; if(c.__real) c.pose=c.__real;})()")
                pose(*args)
                pg.evaluate(CJS, {'p': [4.2, 1.0, 0.4], 'l': [0, 0.9, 0], 'fov': 30}); pg.wait_for_timeout(900); shot(name)
                pg.evaluate(CJS, {'p': [2.8, 1.3, 3.2], 'l': [0, 0.9, 0], 'fov': 30}); pg.wait_for_timeout(900); shot(name.replace('side', '34'))
            pg.evaluate('__world.setFree(null)')
        if 'driver' in want:
            pg.add_style_tag(content='.w-hud,.w-bottom,.w-keys,.w-help,.w-chip,.w-btn,.w-card,#w-minimap,canvas.w-mini{display:none!important}')
            pg.set_viewport_size({'width': 1100, 'height': 800}); pg.wait_for_timeout(800)
            pg.evaluate("(()=>{const w=__world; w.car.setDriverVisible(true); w.car.root.traverse(o=>{ if(o.isMesh && /^Body(Roof|Door|Windshield|Windows|Rear|Hood|Side|Mirror)/.test(o.name||'')) o.visible=false; });})()")
            CJS = "(a)=>{const w=__world; const r=w.car.root; r.updateMatrixWorld(true); const V=(c)=>{const v=w.camera.position.clone().set(c[0],c[1],c[2]); r.localToWorld(v); return [v.x,v.y,v.z];}; w.setFree(V(a.p),V(a.l),a.fov,0.05); return 1;}"
            for k, (pp, ll, f) in {'80-driver-side': ([4.5, 1.0, 0.3], [0, 0.75, 0.3], 34), '81-driver-34': ([2.6, 1.6, 2.4], [0, 0.8, 0.3], 36), '82-driver-top': ([0.2, 3.6, 0.5], [0, 0.6, 0.5], 40)}.items():
                pg.evaluate(CJS, {'p': pp, 'l': ll, 'fov': f}); pg.wait_for_timeout(1500); shot(k)
            pg.evaluate('__world.setFree(null)')
        if 'carview' in want:
            JS = '''(a)=>{const w=__world; const car=w.car.root; car.updateMatrixWorld(true); const V=(c)=>{const v=w.camera.position.clone().set(c[0],c[1],c[2]); car.localToWorld(v); return [v.x,v.y,v.z];}; w.setFree(V(a.p),V(a.l),a.fov); return 1;}'''
            views = {'50-car-side': ([4.2, 0.9, 0.2], [0, 0.55, 0.2], 38), '51-car-front34': ([3.4, 1.25, 4.9], [0, 0.5, 0.4], 42), '52-car-rear34': ([-3.4, 1.3, -5.2], [0, 0.5, -0.2], 42),
                     '53-car-eye': ([0, 0.95, 0.42], [0, 0.78, 3], 76), '54-car-top': ([0, 3.4, 0.5], [0, 0.4, 0.5], 50)}
            for k, (pp, ll, f) in views.items():
                pg.evaluate(JS, {'p': pp, 'l': ll, 'fov': f}); pg.wait_for_timeout(1800); shot(k)
            pg.evaluate('__world.post.setLevel(0)'); pg.evaluate(JS, {'p': [-3.4, 1.3, -5.2], 'l': [0, 0.5, -0.2], 'fov': 42}); pg.wait_for_timeout(1500); shot('55-car-rear34-nofx')
            pg.evaluate('__world.post.setLevel(2)')
            pg.evaluate('__world.setFree(null)')
        if 'diag' in want:
            JS = '''(a)=>{const w=__world; const car=w.car.root; car.updateMatrixWorld(true); const V=(c)=>{const v=w.camera.position.clone().set(c[0],c[1],c[2]); car.localToWorld(v); return [v.x,v.y,v.z];}; w.setFree(V(a.p),V(a.l),a.fov); return 1;}'''
            pg.evaluate('__world.post.setLevel(0)'); pg.evaluate(JS, {'p': [-3.4, 1.3, -5.2], 'l': [0, 0.5, -0.2], 'fov': 42})
            print('DIAG', pg.evaluate('''(()=>{const w=__world; const o=[]; w.scene.children.forEach(c=>o.push([c.type,c.name,c.visible,c.material&&c.material.type,c.geometry&&c.geometry.type, +c.position.y.toFixed(2)])); return JSON.stringify({cam:w.camera.position.toArray().map(v=>+v.toFixed(2)), car:w.car.root.position.toArray().map(v=>+v.toFixed(2)), far:w.camera.far, near:w.camera.near, kids:o.slice(0,40)});})()'''))
            for nm, js in [('ocean', "o.material.uniforms && o.material.uniforms.uDeep"), ('sky', "o.material.side===1"), ('fog', "false")]:
                pg.evaluate("(()=>{const w=__world; w.scene.traverse(o=>{ if(o.material && (%s)) o.visible=false; }); if('%s'==='fog') w.scene.fog=null;})()" % (js, nm)); pg.wait_for_timeout(1500); shot('56-diag-no-' + nm)
        if 'beach' in want or 'all' in want:
            tp(6, 243, 0.0, 0.16); shot('13-beach-sea')
            tp(30, 236, 3.4, 0.14); shot('14-beach-inland')
            tp(-6, 238, 1.0, 0.1); shot('15-beach-side')
        if 'preview' in want:
            pg.set_viewport_size({'width': 1600, 'height': 900}); pg.wait_for_timeout(1500)
            pg.add_style_tag(content='.w-hud,.w-bottom,.w-keys,.w-help,.w-chip,.w-btn,.w-card,#w-minimap,canvas.w-mini{display:none!important}')
            pg.evaluate("(()=>{const w=__world; w.char && 0; })()")
            JSP = "(a)=>{__world.setFree(a.p, a.l, a.fov, 0.1)}"
            pg.evaluate(JSP, {'p': [-4, 4.4, 214], 'l': [10, 1.0, 252], 'fov': 52}); pg.wait_for_timeout(3500); pg.screenshot(path=f'{OUT}/90-preview-a.png')
            pg.evaluate(JSP, {'p': [-34, 2.6, 226], 'l': [-12, 1.4, 255], 'fov': 58}); pg.wait_for_timeout(3500); pg.screenshot(path=f'{OUT}/91-preview-b.png')
            pg.evaluate(JSP, {'p': [6, 3.0, 240], 'l': [0, 1.6, 300], 'fov': 62}); pg.wait_for_timeout(3500); pg.screenshot(path=f'{OUT}/92-preview-c.png')
        if 'lifeguard' in want:
            JSP = "(a)=>{__world.setFree(a.p, a.l, a.fov, 0.1)}"
            pg.evaluate(JSP, {'p': [13, 4.2, 232], 'l': [22, 3.4, 246], 'fov': 55}); pg.wait_for_timeout(3500); shot('93-lifeguard')
        if 'plaza' in want or 'all' in want:
            tp(0, 40, 3.14159, 0.12); shot('11-plaza-tower')
            tp(-18, -22, 0.6, 0.2); shot('12-plaza-bourse')
        if 'places' in want or 'all' in want:
            for pid in ('maison-bahnel', 'carte-graphique', 'kantara', 'hotel-majeste', 'boutique-', 'klb-studio'):
                at_place(pid); shot('20-' + pid)
        if 'car' in want or 'all' in want:
            pg.evaluate('(()=>{const w=__world; w.P.x=w.K.x+3; w.P.z=w.K.z+2; w.enterCar();})()'); pg.wait_for_timeout(2500); shot('30-car-chase')
            pg.keyboard.down('w'); pg.wait_for_timeout(5000); shot('31-car-drive'); pg.keyboard.up('w')
            pg.keyboard.press('c'); pg.wait_for_timeout(2500); shot('32-car-sky')
            pg.keyboard.press('c'); pg.wait_for_timeout(2500); shot('33-car-inside')
            pg.evaluate('(()=>{const w=__world; w.K.vx=w.K.vz=0;})()'); pg.keyboard.press('c'); pg.keyboard.press('c'); pg.wait_for_timeout(1500)
            print(json.dumps(pg.evaluate('({K: [__world.K.x, __world.K.z, __world.K.vF]})')))
        if 'night' in want or 'all' in want:
            pg.evaluate('__world.setTime("night")'); pg.wait_for_function('__world.scene.fog && __world.scene.fog.color.r < 0.12', timeout=90000); pg.wait_for_timeout(3000); shot('40-night-car')
            pg.keyboard.press('c'); pg.wait_for_timeout(2500); shot('41-night-chase')
            pg.evaluate('__world.exitCar()'); pg.evaluate('(()=>{__world.setTime("day")})()'); pg.wait_for_timeout(6000); shot('42-day')
        if 'mobile' in want:
            ctx2, pg2 = page(b, {'width': 390, 'height': 800}, mobile=True, q='world=1&skip=1&debug=1&autostart=1')
            wait_world(pg2); pg2.wait_for_timeout(5000); pg2.screenshot(path=f'{OUT}/80-mobile-spawn.png')
            print(json.dumps(pg2.evaluate('({lite: !!document.querySelector(".is-touch"), calls: __world.renderer.info.render.calls})')))
            pg2.evaluate('(()=>{const w=__world; w.P.x=-14; w.P.z=236; w.cam.yaw=0.5; w.cam.pitch=0.15; w.cam.init=false;})()'); pg2.wait_for_timeout(4000); pg2.screenshot(path=f'{OUT}/81-mobile-beach.png')
            ctx2.close()
        ctx.close()
        b.close()
except Exception as e:
    print('ECHEC', type(e).__name__)
finally:
    srv.terminate()
print('ERREURS:', len(errs))
for e in errs[:30]: print(' ', e[:400])
