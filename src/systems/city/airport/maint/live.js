// מה שחי באזור התחזוקה (r10-cargo): הפנים של M2 ו-M3 (נבנים ב-Worker כשמתקרבים, ומצוירים רק עד NEAR מ' ורק למי שרואה פנימה), דלתות ההזזה
// של M1 ו-M4, חמישה־עשר טכנאים (peds/standers.js) ובדיקת המנוע. קריאות ציור: אולם אחד + 1–2 של העובדים; מהציר — המטוסים הפשוטים
// בקריאה אחת וכנפי הדלתות בקריאה אחת.
import * as THREE from 'three';
import { offload } from '../../../../core/interior_offload.js';
import { createStanders } from '../../../peds/standers.js';
import { makeLook } from '../../../peds/sim.js';
import { F as PF, HELMET, POSE, STYLE } from '../../../peds/mesh.js';
import { Geo } from '../../geo.js';
import { buildCheck } from './check.js';
import { F, G, brush } from './kit.js';
import { H, MEN, START, Z0 } from './plan.js';
import { TRACK, leafGeo } from './shell.js';

const NEAR = 130, LOAD = 260, DROP = 900, FAR = 800, LEAF = 1600, MEN_R = 170, lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
function look(i) { const L = makeLook(12100 + i * 7919, false, i % 6 === 4 ? 'old' : 'man'); L.pat = 0; L.stoop = 0; const suit = lin(['#274a78', '#2f5d50', '#3a4450', '#274a78'][i % 4]); L.pants = suit; L.shirt = suit; L.flags = (L.flags & (PF.BEARD | PF.GLASSES | PF.PEOT | PF.TZITZIT)) | PF.VEST | (i % 3 === 2 ? PF.CAP : HELMET); L.style = STYLE.HIVIS; L.coat = lin(i % 3 ? '#e8d21c' : '#f07a1a'); L.acc = lin(['#f4f5f3', '#f0b818', '#1f6fb0'][i % 3]); return L; }
const gap = (h, x, z) => Math.hypot(Math.max(h.x0 - x, x - h.x1, 0), Math.max(h.z0 - z, z - h.z1, 0)); // המרחק מהאולם (0 — בפנים)

export function buildLive(env, ctx) {
  const group = new THREE.Group(); group.name = 'airport-maint'; group.matrixAutoUpdate = false;
  // ---------- הפנים ----------
  const near = {}, want = {}; let busy = false, fails = 0;
  function need(id, on) { want[id] = on; if (!on && near[id]) { group.remove(near[id]); near[id].geometry.dispose(); near[id] = null; } }
  function pump() { if (busy || fails > 2) return; const id = ['M3', 'M2', 'far'].find((k) => want[k] && !near[k]); if (!id) return; busy = true; offload('maint.geo', { id }).then((geo) => { busy = false; if (!want[id]) { geo.dispose(); return; } const m = new THREE.Mesh(geo, env.mats.facade); m.name = 'maint-' + id; m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = true; m.userData.tcShadowSet = true; m.visible = false; if (!geo.boundingSphere) geo.computeBoundingSphere(); group.add(m); near[id] = m; }).catch((e) => { busy = false; fails++; ctx.warn('ההאנגרים מבפנים לא נבנו: ' + (e && e.message)); }); }
  // ---------- דלתות ההזזה: ארבע כנפיים לכל צד, כל אחת על מסילה ----------
  const doors = {}, C0 = () => { try { return ctx.api('city'); } catch { return null; } };
  // שש־עשרה הכנפיים ברשת אחת, בחומר הבניינים (ב-pull.js הצד שבצל יוצא כהה); כשדלת זזה — רק מיקום ה-x של הכנפיים שלה מתעדכן
  const lg = new Geo(8192), lb = brush(lg), leaves = []; for (const id of ['M1', 'M4']) { const h = H[id]; doors[id] = { h, at: START[id], to: START[id], box: [], boxAt: NaN }; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const i0 = lg.count; leafGeo(lb, h.leaf, h.head - 0.02, 0, TRACK(k)); leaves.push({ id, s, k, i0, i1: lg.count }); } }
  const baseX = new Float32Array(lg.count); for (let i = 0; i < baseX.length; i++) baseX[i] = lg.p[i * 3]; const leaf = new THREE.Mesh(lg.build(false, true), env.mats.facade), pos = leaf.geometry.attributes.position; leaf.name = 'maint-leaves'; leaf.matrixAutoUpdate = false; leaf.castShadow = leaf.receiveShadow = true; leaf.userData.tcShadowSet = true; leaf.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3((H.M1.x0 + H.M4.x1) / 2, G + 7, Z0 - 1), 150); group.add(leaf);
  const leafX = (d, s, k) => d.h.cx + s * (Math.max(d.h.leaf * k, d.at * d.h.half) + d.h.leaf / 2);
  function place(d) { for (const q of leaves) if (q.id === d.h.id) { const x = leafX(d, q.s, q.k); for (let i = q.i0; i < q.i1; i++) pos.array[i * 3] = baseX[i] + x; } pos.needsUpdate = true; }
  for (const id in doors) place(doors[id]);
  function walls(d) { const c = C0(); if (!c || !c.addSolid || Math.abs(d.at - d.boxAt) * d.h.half < 0.25) return; for (const b of d.box) c.removeSolid(b); const { h } = d, g = d.at * h.half, e = h.half + h.leaf; d.boxAt = d.at; d.box = [-1, 1].map((s) => c.addSolid({ minX: Math.min(h.cx + s * g, h.cx + s * e), maxX: Math.max(h.cx + s * g, h.cx + s * e), minZ: TRACK(3) - 0.2, maxZ: Z0, y0: G - 0.5, y1: G + h.head, h: h.head, id: 'maint-door-' + h.id, rail: true })); }
  /** כמה לפתוח (0..1). M2 ו-M3 תמיד פתוחות. true — הדלת קיימת */
  const door = (id, v = 1, instant = false) => { const d = doors[id]; if (!d) return id === 'M2' || id === 'M3'; d.to = Math.max(0, Math.min(1, +v)); if (instant) { d.at = d.to; place(d); } return true; };
  try { ctx.on('airport:maint-door', (e) => { if (e) door(e.id, e.open === true ? 1 : e.open === false ? START[e.id] : e.open, e.instant); }); } catch { /* בלי אירועים */ }
  // ---------- העובדים והבדיקה ----------
  const list = MEN.map((m, i) => ({ x: m.x, z: m.z, y: G + (m.z < Z0 || m.x > 2000 ? 0.1 : F) + (m.y || 0), yaw: m.yaw, pose: POSE[m.pose || 'NONE'], L: look(i) })), men = createStanders(list, 'maint-men'); men.group.visible = false; group.add(men.group);
  const check = buildCheck(env, ctx), BX = { x0: H.M1.x0, x1: 2100, z0: Z0, z1: H.M2.z1 }; let close = false, walled = false;
  return {
    group, door, check, men: list, near, doors: () => Object.fromEntries(Object.entries(doors).map(([k, d]) => [k, d.at])),
    step(dt) {
      for (const id in doors) { const d = doors[id]; if (d.at !== d.to) { const k = dt / 20; d.at = Math.abs(d.to - d.at) <= k ? d.to : d.at + Math.sign(d.to - d.at) * k; place(d); walls(d); } else if (!walled) walls(d); } if (!walled && doors.M4.box.length) walled = true;
      let p = null; try { const A = ctx.api('player'); p = A && A.position ? A.position() : null; } catch { p = null; } const d = p ? gap(BX, p.x, p.z) : 1e9;
      if (d > 60) { if (close) { close = false; check.step(dt, null); } return; } close = true; check.step(dt, p);
    },
    frame(night, t, cam) {
      if (!cam) return; const d = gap(BX, cam.x, cam.z), sees = (h) => cam.z < Z0 + 1 || gap(h, cam.x, cam.z) === 0, load = d < LOAD || undefined; group.visible = d < LEAF; leaf.visible = cam.z < Z0 + 1 || gap(H.M1, cam.x, cam.z) === 0 || gap(H.M4, cam.x, cam.z) === 0;
      if (d > DROP) { for (const k of ['M2', 'M3', 'far']) if (near[k] || want[k]) need(k, false); men.group.visible = false; return; }
      if (load) { want.M2 = want.M3 = true; } want.far = true; pump(); let full = 0;
      for (const id of ['M2', 'M3']) { const m = near[id], h = H[id]; if (!m) continue; m.visible = gap(h, cam.x, cam.z) < NEAR && sees(h) && !(gap(H[id === 'M2' ? 'M3' : 'M2'], cam.x, cam.z) === 0); if (m.visible) full++; }
      if (near.far) near.far.visible = !full && cam.z < Z0 + 1 && d < FAR; men.group.visible = d < MEN_R; if (men.group.visible) { men.frame(night, t, cam); men.group.visible = men.count() > 0; }
    },
    stats: () => ({ tris: Object.fromEntries(Object.entries(near).filter(([, m]) => m).map(([k, m]) => [k, m.geometry.attributes.position.count / 3])), calls: group.visible ? (leaf.visible ? 1 : 0) + ['M2', 'M3', 'far'].filter((k) => near[k] && near[k].visible).length + (men.group.visible ? men.group.children.filter((c) => c.visible).length : 0) : 0 }),
  };
}
