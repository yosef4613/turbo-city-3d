// המפה של אליקים ויוני על קיר המוסך הישן (פרק 9): 4 × 4.8 מ', על קיר הפח המזרחי, מול הרחוב. נתלית ב-m56 (דגל map9_wall) ונשארת.
// נבנית רק כשהשחקן קרוב ולא באמצע נסיעה, ומצטיירת מחדש כשמתגלה עוד מקום (גם הציורים הקטנים). wallPose — גם ל-actions/st9_last.js.
import * as THREE from 'three';
import { oldFrame } from '../growth/frames.js';
import { drawMap, MAP_ASPECT } from '../../shared/map9.js';

export const WALL_H = 4.8, WALL_W = WALL_H * MAP_ASPECT, TILT = 0.028; // עקום זה יפה
const V = -11.5;
/** מרכז המפה על הקיר, הכיוון שהיא פונה אליו, ונקודה בחוץ במרחק d */
export function wallPose(api) {
  const F = oldFrame(), a = F.p(0.1, V), out = F.r, g = (x, z) => { try { const y = api('world').heightAt(x, z); return Number.isFinite(y) ? y : 1.8; } catch { return 1.8; } }, y0 = g(...F.p(1.2, V));
  let off = 0.1; try { const q = F.p(7, V), r = api('city').raycast({ x: q[0], y: y0 + 2.6, z: q[1] }, { x: -out[0], y: 0, z: -out[1] }, 12); if (r && Number.isFinite(r.distance ?? r.dist)) off = 7 - (r.distance ?? r.dist) + 0.09; } catch { /* */ }
  if (!(off > -1.5 && off < 1.5)) off = 0.1; const c = F.p(off, V); void a;
  return { x: c[0], y: y0 + 0.75 + WALL_H / 2, z: c[1], y0, ry: Math.atan2(out[0], out[1]), h: Math.atan2(out[0], -out[1]), at: (d, side = 0) => { const p = F.p(off + d, V + side); return { x: p[0], z: p[1], y: g(p[0], p[1]) }; } };
}
/** המפה במסגרת עץ. paint(done, small) מצייר מחדש */
export function makeWallMap() {
  const c = document.createElement('canvas'); c.width = 820; c.height = Math.round(820 / MAP_ASPECT); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const g = new THREE.Group(), own = [tx], M = (o) => { own.push(o); return o; }, mk = (geo, mat, x, y, z) => { const o = new THREE.Mesh(M(geo), mat); o.position.set(x, y, z); o.castShadow = false; g.add(o); return o; };
  const m = M(new THREE.MeshStandardMaterial({ map: tx, roughness: 0.92, metalness: 0, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.05 })), w = M(new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.8, metalness: 0 }));
  mk(new THREE.PlaneGeometry(WALL_W, WALL_H), m, 0, 0, 0.05); const t = 0.14; for (const s of [-1, 1]) { mk(new THREE.BoxGeometry(t, WALL_H + t * 2, 0.1), w, s * (WALL_W / 2 + t / 2), 0, 0.03); mk(new THREE.BoxGeometry(WALL_W, t, 0.1), w, 0, s * (WALL_H / 2 + t / 2), 0.03); }
  g.name = 'map9-wall'; return { g, mat: m, paint(done, small) { drawMap(c.getContext('2d'), c.width, c.height, { done, small }); tx.needsUpdate = true; }, dispose() { g.removeFromParent(); for (const o of own) o.dispose(); } };
}
export function createWallMap(ctx, map9, eng) {
  let W = null, P = null, key = '', acc = 0; const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  return { tick(dt) {
    if ((acc += dt) < 0.7) return; acc = 0; const on = !!eng.api.flag('map9_wall'), p = api('player') && api('player').position(); if (!p || !on) { if (W && !on) { W.dispose(); W = null; } return; }
    if (!P) P = wallPose(ctx.api); const d = Math.hypot(p.x - P.x, p.z - P.z);
    if (W && d > 420) { W.dispose(); W = null; key = ''; return; }
    if (d > 260 || typeof document === 'undefined' || Math.abs(p.speed || 0) > 12) return;
    if (!W) { W = makeWallMap(); W.g.position.set(P.x, P.y, P.z); W.g.rotation.set(0, P.ry, 0); W.g.rotateZ(TILT); const R = api('render'); if (R && R.add) R.add(W.g); }
    const k = [...map9.done(), ...map9.small()].join(); if (k !== key) { key = k; W.paint(map9.done(), map9.small()); }
  }, get on() { return !!W; }, pose: () => P || (P = wallPose(ctx.api)) };
}
