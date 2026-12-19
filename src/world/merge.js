// Fusionne les petits éléments immobiles d'un décor en quelques gros objets (un par matériau) :
// moins d'appels de dessin → plus fluide. Les éléments animés sont détectés automatiquement et laissés tels quels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const sig = (o) => [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.scale.x, o.scale.y, o.scale.z, o.visible ? 1 : 0];

export function mergeStatic(root, update, { skip = [] } = {}) {
  root.updateMatrixWorld(true);
  const objs = []; root.traverse((o) => objs.push(o));
  const dyn = new Set();
  if (update) {
    const base = new Map(objs.map((o) => [o, sig(o)]));
    for (let k = 0; k < 14; k++) {
      try { update(0.31 + k * 1.937 + (k % 3) * 0.113, k % 2); } catch (e) { /* ignoré */ }
      for (const o of objs) { const a = base.get(o), b = sig(o); for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) { dyn.add(o); break; } }
    }
    try { update(0, 0); } catch (e) { /* ignoré */ }
  }
  root.updateMatrixWorld(true);
  const isDyn = (o) => { for (let p = o; p && p !== root.parent; p = p.parent) if (dyn.has(p) || skip.includes(p)) return true; return false; };
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), rel = new THREE.Matrix4(), groups = new Map(), merged = [];
  for (const o of objs) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || isDyn(o) || !o.visible) continue;
    const m = o.material; if (!m || Array.isArray(m) || m.transparent || o.renderOrder || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) continue;
    let vis = true; for (let p = o.parent; p; p = p.parent) if (!p.visible) { vis = false; break; } if (!vis) continue;
    rel.multiplyMatrices(inv, o.matrixWorld); if (rel.determinant() <= 0) continue;
    const key = m.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(rel);
    if (!groups.has(key)) groups.set(key, { mat: m, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    groups.get(key).geos.push(g); merged.push(o);
  }
  for (const o of merged) o.parent && o.parent.remove(o);
  for (const { mat, cast, recv, geos } of groups.values()) {
    const g = geos.length > 1 ? mergeGeometries(geos, false) : geos[0]; if (!g) continue;
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = cast; mesh.receiveShadow = recv; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); root.add(mesh);
  }
  return { before: merged.length, after: groups.size };
}
