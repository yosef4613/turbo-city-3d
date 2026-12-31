// כלים משותפים לארבע הבמות של מכונה 168 בפרק 9 (st9_sea, st9_herd, st9_cradle, st9_horse).
//   כישלון: lose(k, סיבה) — המנוע מציע "נסה שוב" מנקודת הביניים האחרונה (st.phase). אחרי שני כישלונות באותו שלב easy(k) — המשחק מקל.
//   הספירה נשמרת בתוך השלב (keepFails / readFails), כדי ששמירה וטעינה לא יחזירו את הקושי.
//   crew — אליקים ויוני נכנסים לרכב של יוסף. beast — חיה אחת שהמשימה מזיזה, באותה גאומטריה ובאותו חומר של החווה.
import * as THREE from 'three';
import { dist, headingOf, wrap, fx, fz } from './ch56_kit.js';
import { groundY } from '../jobs/fx.js';
import { showMeter as meter0 } from './ch34_kit.js';

export { dist, headingOf, wrap, fx, fz };
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const FAILS = new Map(); // מזהה שלב → כמה כישלונות
export const fails = (k) => FAILS.get(k.s.id) || 0;
export const easy = (k) => fails(k) >= 2;
export function lose(k, why) { FAILS.set(k.s.id, fails(k) + 1); return { fail: why }; }
export const won = (k) => { FAILS.delete(k.s.id); return 'done'; };
export const keepFails = (k, o) => { const n = fails(k); return n ? { ...o, f: n } : o; };
export function readFails(k, d) { if (d && d.f > fails(k)) FAILS.set(k.s.id, d.f | 0); }

export const seg = (x, a, b) => clamp((x - a) / (b - a));
export const local = (o, x, z) => { const h = o.h ?? o.heading ?? 0, dx = x - o.x, dz = z - o.z; return { r: dx * Math.cos(h) + dz * Math.sin(h), f: dx * Math.sin(h) - dz * Math.cos(h) }; }; // ימינה / קדימה
export const world = (o, r, f) => { const h = o.h ?? o.heading ?? 0; return { x: o.x + Math.cos(h) * r + Math.sin(h) * f, z: o.z + Math.sin(h) * r - Math.cos(h) * f }; };

// מד אחד למטה, עם רמז קצר
export function meter(o) { meter0('st9', o); }

// אליקים ויוני ברכב של יוסף. seats: ['front', 'rear']
export function crew(k, vid, ids = ['elyakim', 'yoni']) {
  const N = k.N, v = vid && k.vehicle(vid); if (!N || !v) return;
  ids.forEach((id, i) => { const r = N.riding(id); if (r && r.vid === vid) return; if (!N.get(id)) k.npc(id, { x: v.x + 2 + i, z: v.z, h: 0 }, { keep: true }); N.board(id, { vid, seat: i ? 'rear' : 'front', instant: true, priority: 1 }); });
}
/** הנוסעים יורדים ועומדים ליד at */
export function ashore(k, list) { const N = k.N; if (!N) return; for (const [id, at] of list) { if (N.riding(id)) N.unride(id); N.follow(id, null); k.npc(id, at, { keep: true }); } }

/** שעה מדויקת, לעולם לא לתוך שבת: core.setTime כבר מוציא משם */
export function hour(E, h, next = false) { try { const C = E.api('core'), n = C.time(); C.setTime(h, next ? n.day + 1 : n.day); } catch { /* */ } }

// ---------- משבי רוח: אזהרה, ואז משב. next — שניות עד הבא. G.f: 0..1 הכוח עכשיו · G.warn — עוד רגע מתחיל ----------
export function createGusts({ calm = [4.2, 6.2], warn = 1.5, blow = 2.6, seed = 5 } = {}) {
  let r = (seed || 5) * 9301 % 233280; const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  const G = { t: calm[0], f: 0, warn: false, on: false, n: 0, mul: 1, tick(dt) {
    G.t -= dt; const was = G.on; G.on = G.t < 0; G.warn = !G.on && G.t < warn;
    G.f = G.on ? Math.sin(clamp(-G.t / blow) * Math.PI) : 0;
    if (G.t < -blow) { G.t = (calm[0] + (calm[1] - calm[0]) * rnd()) * G.mul; G.on = false; G.f = 0; G.n++; }
    return G.on && !was;
  } };
  return G;
}

// ---------- חיה אחת בעולם ----------
let GEO = null, MODS = null;
export const beastMods = () => MODS || (MODS = Promise.all([import('../../animals/farm.js'), import('../../animals/material.js')]).then(([f, m]) => (MODS.v = { f, m })));
/** b: { x, z, h, v (מ"ש), eat 0..1, look (כיוון הראש, רדיאנים), hop (גובה), k } · b.frame(dt) מצייר · רשת אחת, קריאת ציור אחת */
export function beast(k, look, o = {}) {
  const b = { x: o.x, z: o.z, h: o.h || 0, v: 0, eat: 0, look: 0, hop: 0, k: o.k || 1, rest: 0, ph: 0, amp: 0, e: 0, hd: 0, y: null, pitch: 0, mesh: null };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), P = new THREE.Vector3(), S = new THREE.Vector3(); let at = null, put4 = null;
  const make = ({ f, m }) => {
    if (k.dead) return; if (!GEO) GEO = f.horse(); const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(GEO.attributes)) if (!m.ATTRS.includes(n)) g.setAttribute(n, a); g.setIndex(GEO.index);
    b.mesh = m.animalMesh(g, f.sharedMaterial(), 1, 'st9-horse'); b.mesh.userData.tcShadowSet = true; at = g.attributes; put4 = m.put4; f.setLook(at, 0, look, 0.5); b.mesh.count = 1; k.add(b.mesh);
    b.mesh.userData.contacts = b.spots = { n: 1, a: new Float32Array(4) }; k.onDispose(() => { for (const n of Object.keys(g.attributes)) if (!m.ATTRS.includes(n)) g.deleteAttribute(n); g.setIndex(null); g.dispose(); b.mesh.dispose(); });
  };
  const L = beastMods(); if (MODS.v) make(MODS.v); else L.then(make).catch(() => { MODS = null; });
  b.frame = (dt) => {
    if (!b.mesh) return; const gy = groundY(k.E, b.x, b.z); b.y = b.y == null || Math.abs(b.y - gy) > 3 ? gy : b.y + (gy - b.y) * Math.min(1, dt * 12);
    const f1 = groundY(k.E, b.x + fx(b.h), b.z + fz(b.h)), f0 = groundY(k.E, b.x - fx(b.h), b.z - fz(b.h)); b.pitch += (Math.atan2(f1 - f0, 2) - b.pitch) * Math.min(1, dt * 8);
    const v = b.v, tr = clamp(v / 3), ga = clamp((v - 6) / 3), amp = v < 0.1 ? 0 : b.hop > 0.1 ? 0.42 : 0.14 + 0.16 * tr + 0.2 * ga; b.amp += (amp - b.amp) * Math.min(1, dt * 9); b.ph += v < 0.1 ? 0 : dt * (2.4 + v * 1.25);
    b.e += ((v < 0.3 ? b.eat : 0) - b.e) * Math.min(1, dt * 2.4); b.hd += (clamp(b.look, -0.8, 0.8) - b.hd) * Math.min(1, dt * 4);
    put4(at.iA, 0, b.ph % 628.3185, b.amp, clamp(b.hop * 0.7), 0.4); put4(at.iB, 0, b.e * 1.35 + 0.05 * Math.sin(b.ph) * tr + 0.02 * Math.sin(k.t * 0.8), b.hd, 0.05 + 0.05 * ga, 0); at.iA.needsUpdate = at.iB.needsUpdate = at.iC.needsUpdate = true;
    const bob = Math.abs(Math.sin(b.ph * 0.5)) * 0.09 * ga; Q.setFromAxisAngle(U, Math.PI - b.h); Q2.setFromAxisAngle(X, -b.pitch - (b.hop > 0 ? b.tilt || 0 : 0)); M.compose(P.set(b.x, b.y + b.hop + bob, b.z), Q.multiply(Q2), S.setScalar(b.k)); M.toArray(b.mesh.instanceMatrix.array, 0); b.mesh.instanceMatrix.needsUpdate = true;
    const c = b.spots.a; c[0] = b.x; c[1] = b.y; c[2] = b.z; c[3] = 0.95 * b.k;
  };
  k.onFrame((dt) => b.frame(Math.min(0.1, dt)));
  /** צעד אל נקודה במהירות v; turn — רדיאנים לשנייה. מחזיר את המרחק שנשאר */
  b.go = (x, z, v, dt, turn = 2.6) => { const d = Math.hypot(x - b.x, z - b.z), e = wrap(headingOf(x - b.x, z - b.z) - b.h); b.h = wrap(b.h + clamp(e, -turn * dt, turn * dt)); b.v += clamp(v - b.v, -7 * dt, 5 * dt); const s = b.v * (Math.abs(e) > 1.4 ? 0.35 : 1); b.x += fx(b.h) * s * dt; b.z += fz(b.h) * s * dt; return d; };
  b.halt = (dt) => { b.v = Math.max(0, b.v - 6 * dt); b.x += fx(b.h) * b.v * dt; b.z += fz(b.h) * b.v * dt; };
  return b;
}
/** זוג עיניים שמחזיר את אור הפנסים (הילות קטנות, אותו חומר של הבמות) */
export function eyes(k, glow, color = 0xffc46a, size = 0.26) {
  const a = k.add(glow(color, size, 0)), b = k.add(glow(color, size, 0)); a.visible = b.visible = false;
  return { set(x, y, z, h, w, o) { const on = o > 0.02, c = Math.cos(h) * w, s = Math.sin(h) * w; a.visible = b.visible = on; if (!on) return; a.position.set(x - c, y, z - s); b.position.set(x + c, y, z + s); a.material.opacity = b.material.opacity = o; } };
}
