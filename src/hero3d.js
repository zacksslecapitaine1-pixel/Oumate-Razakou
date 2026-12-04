// Arrière-plan 3D de l'accueil : ciel, nuages, océan et poussière dorée.
import * as THREE from 'three';
import { PRESETS, createSky, createOcean, blendPreset, applyPreset } from './sky.js';

export function isLite() {
  const q = new URLSearchParams(location.search);
  if (q.get('lite') === '1') return true;
  if (q.get('lite') === '0') return false;
  const ua = navigator.userAgent || '';
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && innerWidth < 900);
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  return mobile || weak;
}

export function initHero(canvas, lite = isLite()) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { canvas.style.background = 'linear-gradient(180deg,#16305f,#f2a46a)'; return { setScroll() {}, destroy() {} }; }
  renderer.setPixelRatio(lite ? 1 : Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const preset = { ...PRESETS.sunset, sunDir: [0.30, 0.085, -0.95], cloud: 0.62, fog: '#e9a574', fogDensity: 0.00085 };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.5, 6000);
  camera.position.set(0, 2.4, 0);

  const sky = createSky(preset, { lite });
  scene.add(sky.mesh);
  const ocean = createOcean(preset, sky.uniforms, { size: 5000, seg: lite ? 40 : 90, lite });
  scene.add(ocean.mesh);

  // poussière dorée
  const N = lite ? 120 : 320;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 18 + 0.5; pos[i * 3 + 2] = -Math.random() * 70 - 3; seed[i] = Math.random() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const cx = sc.getContext('2d');
  const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,160,1)'); gr.addColorStop(.35, 'rgba(255,214,130,.55)'); gr.addColorStop(1, 'rgba(255,200,100,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const dust = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8, fog: false }));
  scene.add(dust);

  let w = 0, h = 0, scroll = 0, mx = 0, my = 0, tmx = 0, tmy = 0, running = true, raf = 0, last = performance.now(), acc = 0;
  const resize = () => {
    w = canvas.clientWidth; h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const onMove = (e) => { tmx = (e.clientX / innerWidth - 0.5) * 2; tmy = (e.clientY / innerHeight - 0.5) * 2; };
  window.addEventListener('pointermove', onMove, { passive: true });

  const io = new IntersectionObserver(([en]) => { running = en.isIntersecting; if (running) { last = performance.now(); loop(); } }, { threshold: 0 });
  io.observe(canvas);
  const onVis = () => { if (document.hidden) running = false; else if (!running) { running = true; last = performance.now(); loop(); } };
  document.addEventListener('visibilitychange', onVis);

  const dir = new THREE.Vector3();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    mx += (tmx - mx) * Math.min(dt * 2.5, 1); my += (tmy - my) * Math.min(dt * 2.5, 1);
    const t = now / 1000; sky.uniforms.uTime.value = t;
    const yaw = -mx * 0.07 - 0.05 + Math.sin(t * 0.07) * 0.02;
    const pitch = 0.055 - my * 0.03 + scroll * 0.62;
    camera.position.set(Math.sin(t * 0.05) * 1.2, 2.4 + scroll * 14 + Math.sin(t * 0.6) * 0.06, -scroll * 20);
    dir.set(0, 0, -1).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); camera.lookAt(camera.position.clone().add(dir));
    sky.mesh.position.copy(camera.position);
    ocean.uniforms.uCam.value.copy(camera.position);
    dust.position.y = Math.sin(t * 0.3) * 0.4; dust.rotation.y = t * 0.01;
    renderer.render(scene, camera);
  }
  function loop() {
    if (!running) return;
    raf = requestAnimationFrame((n) => {
      if (lite) { acc += n - (acc ? acc : n); }
      frame(n); loop();
    });
  }
  loop();

  return {
    setScroll(p) { scroll = Math.max(0, Math.min(1, p)); },
    destroy() { running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis); renderer.dispose(); },
  };
}
