// מפגשים בדרך (r8-drives): מישהו שצריך עזרה, רכב שעומד בצד, ומה שמצויר על משאית. החוזה — ch1_road_shows.js, ועוד ctx.pick(מה): הבחירה של השחקן.
// בלי כפתור: עוצרים לידם — עזרתם; ממשיכים — המשכתם. מי שממהר עובר, והנתיב תמיד פנוי.
import * as THREE from 'three';
import { F, STYLE } from '../../peds/mesh.js';
import { ROLES } from '../story.js';
import { FONT, N as npcs } from './ch7_kit.js';
import { drawEagleStamp } from './props.js';
import { makeShow, spot, people, flock, part, G, solid, painted, flashers, roadCar, roadAt, threats, dodge, groundY, rel, D, clamp, smooth, sound, headingOf } from './ch1_road_kit.js';

const PI = Math.PI;
const word = (g, s, x, y, size, color, maxW = 1e9) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width; if (w > maxW) g.font = `900 ${Math.floor((size * maxW) / w)}px ${FONT}`; g.fillText(s, x, y); };
// השחקן עצר ליד? (פחות מ-5 קמ"ש חצי שנייה)
const stopper = (E, r) => { let t = 0; return (at, dt) => { const p = E.pos(); t = D(p, at) < r && Math.abs(p.speed || 0) < 1.4 ? t + dt : 0; return t > 0.5; }; };
// רכב עומד בצד, על השוליים
function parked(E, type, at, o = {}) {
  const V = E.api('vehicles'), vid = V.spawn(type, { x: at.x, z: at.z, heading: at.h }, { driver: 'ai', color: o.color, livery: o.livery }); if (!vid) return null;
  if (V.setLights) V.setLights(vid, true);
  return { vid, get: () => V.get(vid), hold() { if (V.get(vid)) V.setControls(vid, { throttle: 0, brake: 1, handbrake: 1, steer: 0 }); }, dispose() { const v = V.get(vid); if (v && v.driver !== 'player' && E.pos().vid !== vid) V.despawn(vid); } };
}
const typeOf = (E, role) => { const l = E.api('vehicles').types() || [], r = ROLES[role]; return ((r && r.types) || [role]).find((t) => l.includes(t)) || 'sedan'; };

// ---------- סירה שהחליקה מהנגרר ----------
// עוצרים לידה: הדייג קושר חבל מהחרטום אל הרכב של השחקן. נוסעים קדימה שבעה מטרים, והיא עולה חזרה על הנגרר.
function hull() { // סירת עץ קטנה: חתכים מהירכתיים (z+) אל החרטום (z-)
  const S = [[2.0, 0.66, 0.02, 0.6], [1.1, 0.8, 0, 0.62], [0, 0.82, 0, 0.66], [-1.0, 0.66, 0.04, 0.74], [-1.75, 0.34, 0.16, 0.84], [-2.25, 0.03, 0.42, 0.94]], p = [], ix = [];
  for (const [z, w, y0, y1] of S) p.push(-w, y1, z, -w * 0.82, y0 + (y1 - y0) * 0.38, z, 0, y0, z, w * 0.82, y0 + (y1 - y0) * 0.38, z, w, y1, z);
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 5; ix.push(a, a + 1, b, a + 1, b + 1, b, a, b, a + 1, a + 1, b, b + 1); } // שני הצדדים: רואים גם פנימה
  ix.push(0, 1, 2, 0, 2, 3, 0, 3, 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
const BOAT = () => {
  const T = part().add(hull(), 0xf2ead6, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0.35), S = [[2.0, 0.66, 0.6], [1.1, 0.8, 0.62], [0, 0.82, 0.66], [-1.0, 0.66, 0.74], [-1.75, 0.34, 0.84], [-2.25, 0.03, 0.94]];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const [z, w, y] = S[i], [z2, w2, y2] = S[i + 1], dx = s * (w2 - w), dz = z2 - z, L = Math.hypot(dx, dz); T.add(G.box(0.09, 0.1, L + 0.05), 0x1f6fb5, [s * (w + w2) / 2, (y + y2) / 2, (z + z2) / 2], [Math.asin((y2 - y) / L), Math.atan2(-dx, -dz), 0]); } // פס כחול בשפה
  for (const [z, w] of [[1.0, 1.5], [-0.45, 1.45]]) T.add(G.box(w, 0.07, 0.34), 0x9a6b3a, [0, 0.46, z]); // ספסלים
  T.add(G.box(0.3, 0.42, 0.24), 0x2a2d31, [0, 0.82, 2.12]).add(G.cyl(0.05, 0.05, 0.6, 6), 0x55595e, [0, 0.35, 2.16]); // מנוע
  for (const s of [-1, 1]) T.add(G.cyl(0.03, 0.03, 2.3, 6), 0xc79a5a, [s * 0.34, 0.56, 0.2], [PI / 2, 0, 0]); // משוטים
  return T.add(G.cyl(0.26, 0.26, 0.1, 12), 0xf0561a, [0.1, 0.56, -1.15]).add(G.cyl(0.14, 0.14, 0.11, 10), 0xf2ead6, [0.1, 0.565, -1.15]);
};
const TRAILER = () => {
  const T = part(), ST = 0x8b929a;
  for (const s of [-1, 1]) T.add(G.box(0.1, 0.1, 3.6), ST, [s * 0.55, 0.42, 0.2]).add(G.cyl(0.3, 0.3, 0.18, 12), 0x17191c, [s * 0.95, 0.3, 0.7], [0, 0, PI / 2]).add(G.cyl(0.13, 0.13, 0.2, 8), 0xc9ced3, [s * 0.95, 0.3, 0.7], [0, 0, PI / 2]).add(G.box(0.3, 0.05, 0.8), 0x23272c, [s * 0.95, 0.66, 0.7]).add(G.box(0.12, 0.12, 0.04), 0xd1202a, [s * 0.62, 0.5, 2.02]);
  for (const z of [-1.2, 0.2, 1.7]) T.add(G.box(1.2, 0.08, 0.1), ST, [0, 0.42, z]).add(G.cyl(0.06, 0.06, 0.5, 8), 0x2b2f34, [0, 0.53, z], [0, 0, PI / 2]);
  return T.add(G.box(0.1, 0.1, 1.9), ST, [0, 0.42, -2.45]).add(G.box(0.08, 0.7, 0.08), ST, [0, 0.8, -1.95]).add(G.cyl(0.09, 0.09, 0.16, 8), 0xf5b700, [0, 1.1, -1.95], [0, 0, PI / 2]);
};
export function towboat(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(130, b.ahead || 140), to: 230, side: 3.2, along: [-6, -3, 0, 3, 6], junction: 26, bend: 0.14 }); if (!q || !q.sides.includes(1)) return null;
  const R0 = q.hw + 0.55, at = rel(q, R0, 0), V = E.api('vehicles'), car = parked(E, 'workpickup', rel(q, R0, 6.2), { color: 0xd8d2c0 }); if (!car) return null;
  const fl = flock(E, 'road-towboat', at, [TRAILER(), BOAT(), part().add(G.box(0.05, 0.05, 1), 0xf0d9a0, [0, 0, -0.5]), part().add(G.box(0.05, 0.05, 1), 0xf0d9a0, [0, 0, -0.5]), part().add(G.tri(0.42), 0xd1202a, [0, 0.42, 0], [0, 0, 0], [1, 1, 1], 0).add(G.tri(0.27), 0xffffff, [0, 0.41, 0.04], [0, 0, 0], [1, 1, 1], 0).add(G.box(0.7, 0.05, 0.2), 0x2a2d31, [0, 0.03, 0])], 1);
  const K = people(E, 1), m0 = rel(at, -0.2, -6.9), man = K.C.add({ x: m0.x, z: m0.z, h: q.h + PI, kind: 'elder', pose: 4 }); man.cheerK = 0; man.r = 0.45;
  man.L.flags = F.CAP | F.BEARD | F.VEST; man.L.coat = [0.9, 0.42, 0.06];
  const ry = -q.h, fwd = (p) => (p.x - at.x) * Math.sin(q.h) - (p.z - at.z) * Math.cos(q.h), side = (p) => (p.x - at.x) * Math.cos(q.h) + (p.z - at.z) * Math.sin(q.h);
  const PULL = 6.6, B0 = -4.5, B1 = 0.2, stop = stopper(E, 17);
  let ph = 'wait', t = 0, near = 999, k = 0, f0 = 0, tell = false, vid = null, ck = 0, dirty = true;
  const bow = () => { const f = B0 + (B1 - B0) * k, c = Math.cos(ry), s = Math.sin(ry); return { f, y: 0.06 + 0.44 * smooth(k * 1.25), pitch: (1 - k) * 0.13 + Math.sin(PI * clamp(k * 1.2, 0, 1)) * 0.1, c, s }; };
  const hook = () => { const v = V.get(vid); if (!v) return null; const L = ((V.spec(v.type) || {}).len || 4.6) / 2; return { x: v.x - Math.sin(v.heading) * L, z: v.z + Math.cos(v.heading) * L, v }; };
  const S = makeShow(E, {
    at: () => at,
    passed: () => ph === 'wait' && fwd(E.pos()) > 14,
    step(dt) {
      t += dt; const p = E.pos(); near = D(p, at); car.hold();
      if (ph === 'wait') {
        if (!tell && near < 85 && fwd(p) < 0) { tell = true; E.notify('עצור לידו כדי לעזור · אפשר גם להמשיך', { ms: 5000 }); }
        if (p.vid && stop({ x: at.x, z: at.z }, dt)) { ph = 'tie'; t = 0; vid = p.vid; sound(E, 'pickup', man, 0.7); if (b.tie) ctx.say(b.tie, 'scene'); }
      } else if (ph === 'tie') { // רץ עם החבל אל הרכב של השחקן
        const h = hook(); if (!h) { ph = 'wait'; return false; }
        const d = D(man, h), v = Math.min(3.6, Math.max(0, d - 0.9) / dt); if (d > 0.95) { man.x += ((h.x - man.x) / d) * v * dt; man.z += ((h.z - man.z) / d) * v * dt; man.h = headingOf(h.x - man.x, h.z - man.z); man.amp = 1.3; man.ph += dt * 13; man.pose = man.base = 0; man.y = groundY(E, man.x, man.z); } else { man.amp = 0; man.pose = man.base = 3; if (t > 1.6) { ph = 'pull'; f0 = fwd(h.v); sound(E, 'clank', man, 0.9); E.notify('קשור! סע קדימה, לאט', { kind: 'ok', ms: 4000 }); } }
        if (t > 12 || D(p, at) > 45) { ph = 'pull'; f0 = fwd(h.v); }
        dirty = true;
      } else if (ph === 'pull') {
        const h = hook(); if (!h) { ph = 'wait'; return false; }
        const n = clamp((fwd(h.v) - f0) / PULL, k, 1); if (n > k) { if ((ck += n - k) > 0.16) { ck = 0; sound(E, 'gearShift', at, 0.7); } k = Math.min(n, k + dt * 0.55); dirty = true; }
        if (k > 0.985 || D(h.v, at) > 60) { k = 1; ph = 'done'; t = 0; dirty = true; sound(E, 'land', at, 0.8); E.api('economy').add(80, 'road:help'); ctx.pick('yes'); }
      } else if (t < 8) { const z = rel(at, -1.5, -2.2), d = D(man, z); if (d > 0.3) { man.x += ((z.x - man.x) / d) * 2 * dt; man.z += ((z.z - man.z) / d) * 2 * dt; man.amp = 0.8; man.ph += dt * 8; man.y = groundY(E, man.x, man.z); man.pose = man.base = 0; } else { man.amp = 0; man.pose = man.base = 4; } }
      if (ph !== 'tie') { const e = dodge(E, man, near < 60 ? threats(E, man, 25).filter((v) => Math.abs(v.speed) > 0.5) : []); if (e) { man.x += e.x * 3.5 * dt; man.z += e.z * 3.5 * dt; } man.face = ph === 'pull' ? null : { x: p.x, z: p.z }; if (ph === 'wait') man.base = near < 90 ? (Math.floor(t * 0.7) % 2 ? 2 : 4) : 0; }
      const amp = man.amp, phs = man.ph; K.step(dt); man.amp = amp; if (amp) man.ph = phs;
      return false;
    },
    draw() {
      fl.root.visible = near < 260; K.draw(); if (!fl.root.visible || (!dirty && ph !== 'tie' && ph !== 'pull')) return; dirty = false;
      const w = bow(), F0 = { x: Math.sin(q.h), z: -Math.cos(q.h) }, bx = F0.x * w.f, bz = F0.z * w.f, gy = fl.lift(at.x + bx, at.z + bz);
      fl.set(0, 0, 0, 0, 0, ry, 0); fl.set(1, bx, gy + w.y, bz, w.pitch, ry, (1 - k) * 0.12); fl.set(4, ...((r) => [r.x - at.x, fl.lift(r.x, r.z), r.z - at.z])(rel(at, -0.4, -11)), 0, ry, 0); fl.blob(0, bx, gy, bz, 1.9);
      const h = (ph === 'pull' || (ph === 'tie' && D(man, hook() || at) < 1.4)) && hook(), a = { x: bx + F0.x * 2.2, y: gy + w.y + 0.85, z: bz + F0.z * 2.2 };
      if (h) { const e = { x: h.x - at.x, y: groundY(E, h.x, h.z) - fl.y0 + 0.45, z: h.z - at.z }, L = Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z); fl.set(2, a.x, a.y, a.z, Math.asin((e.y - a.y) / L), -headingOf(e.x - a.x, e.z - a.z), 0, 1, 1, L); } else fl.hide(2);
      if (k >= 1) { const c = rel(at, -0.62, B1), o = rel(at, 0.62, B1); fl.set(3, c.x - at.x, gy + 1.22, c.z - at.z, 0, -headingOf(o.x - c.x, o.z - c.z), 0, 3, 1, 1.24); } else fl.hide(3); // רצועה מעל הסירה
      fl.commit();
    },
    dispose() { fl.dispose(); K.dispose(); car.dispose(); },
  });
  S.pose = at; S.state = () => ({ ph, k, side: side(E.pos()) }); return S;
}

// ---------- שוקי בצד, ואלון עם הפנקס ----------
export function pulled(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(130, b.ahead || 140), to: 230, side: 3.2, along: [-6, -2, 2, 6], junction: 26 }); if (!q || !q.sides.includes(1)) return null;
  const R0 = q.hw + 0.5, at = rel(q, R0, 0), cop = parked(E, typeOf(E, 'police_block'), rel(q, R0, -4.6)), sh = cop && parked(E, typeOf(E, 'shuki_coupe'), rel(q, R0, 3.2), { color: ROLES.shuki_coupe.color }); if (!sh) { if (cop) cop.dispose(); return null; }
  const N = npcs(E), mine = [], stand = (id, r, f, h, look) => { const c = rel(q, r, f); if (N && !N.get(id) && N.spawn(id, { x: c.x, z: c.z, heading: h })) mine.push(id); else { const a = K.C.add({ x: c.x, z: c.z, h, kind: 'man', pose: 0 }); a.cheerK = 0; if (look) { a.L.flags = F.CAP; a.L.style = STYLE.TIE; } } };
  const K = people(E, 2); stand('alon', q.hw - 0.75 + 2.6, 0.9, q.h + 0.5, true); stand('shuki', q.hw + 2.9, 2.6, q.h + PI + 0.5);
  const F1 = flashers(E, cop.vid, 'cop'), F2 = flashers(E, sh.vid, true), stop = stopper(E, 16);
  let t = 0, near = 999, done = false, tell = false; const f = () => { const p = E.pos(); return (p.x - at.x) * Math.sin(q.h) - (p.z - at.z) * Math.cos(q.h); };
  const wave = (id, on) => { try { if (N && N.wave && mine.includes(id)) N.wave(id, on); } catch { /* */ } };
  return makeShow(E, {
    at: () => at,
    passed: () => !done && f() > 14,
    step(dt) {
      t += dt; const p = E.pos(); near = D(p, at); cop.hold(); sh.hold(); F1.set((t * 2.6) % 1 < 0.5 ? 1 : 0, (t * 2.6) % 1 >= 0.5 ? 1 : 0); F2.set((t * 1.6) % 1 < 0.5 ? 1 : 0);
      if (!tell && near < 90 && f() < 0) { tell = true; wave('shuki', true); E.notify('אפשר לעצור לידם · אפשר גם להמשיך', { ms: 4500 }); }
      if (!done && p.vid && stop(at, dt)) { done = true; wave('shuki', false); ctx.pick('yes'); }
      K.step(dt); return false;
    },
    draw() { K.draw(); },
    dispose() { F1.dispose(); F2.dispose(); cop.dispose(); sh.dispose(); K.dispose(); for (const id of mine) { try { const g = N.get(id); if (g && !g.rider && D(g, at) < 30) N.despawn(id); } catch { /* */ } } },
  });
}

// ---------- עמודים עם דוחות ----------
// רס"ר אלון שכח את המשקפיים (m05). בלעדיהם הוא רושם דוחות לעמודי חשמל, וזה מה שרואים: ארבעה עמודים, פח אשפה, ואיש אחד שמנסה להבין
export function tickets(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(120, b.ahead || 130), to: 220, side: 3, along: [-8, -4, 0, 4, 8], junction: 24 }); if (!q) return null;
  const s = q.side, at = rel(q, s * (q.hw + 1.25), 0), T = part(), Y = 0xffd400, fr = flock(E, 'road-tickets', at, [part().add(G.box(0.01, 0.01, 0.01), Y)]); fr.mesh.visible = false; fr.root.rotation.y = -q.h;
  const lift = (f) => { const c = rel(at, 0, f); return fr.lift(c.x, c.z); }, near0 = [-9, -3, 3, 9];
  near0.forEach((f, i) => { // f קדימה = z שלילי
    const y = lift(f), z = -f; T.add(G.cyl(0.075, 0.11, 5.2, 8), 0x59636c, [0, y + 2.6, z]).add(G.cyl(0.19, 0.24, 0.5, 8), 0x3f474f, [0, y + 0.25, z]).add(G.box(1.5, 0.08, 0.1), 0x59636c, [-s * 0.7, y + 5.15, z]).add(G.box(0.62, 0.1, 0.24), 0xe9edf0, [-s * 1.35, y + 5.08, z]);
    for (let k = 0; k < 9 + i * 4; k++) { const a = ((k * 137.5) % 200 - 100) * (PI / 180), h = 0.75 + ((k * 0.618) % 1) * 1.75, r = 0.125; T.add(G.box(0.21, 0.29, 0.012), k % 4 === 3 ? 0xffffff : Y, [Math.sin(a) * r, y + h, z + Math.cos(a) * r], [0.06 * ((k % 3) - 1), a, 0.2 * ((k % 5) - 2)], [1, 1, 1], 0).add(G.box(0.13, 0.03, 0.014), 0x6a5a10, [Math.sin(a) * (r + 0.004), y + h + 0.06, z + Math.cos(a) * (r + 0.004)], [0, a, 0.2 * ((k % 5) - 2)], [1, 1, 1], 0); }
  });
  { const y = lift(-0.2), z = 0.2; T.add(G.cyl(0.32, 0.27, 0.95, 12), 0x2f7d46, [0.25 * s, y + 0.48, z]).add(G.cyl(0.35, 0.35, 0.09, 12), 0x24603a, [0.25 * s, y + 0.98, z]).add(G.box(0.26, 0.36, 0.015), Y, [0.25 * s, y + 0.62, z + 0.33], [-0.05, 0, 0.12], [1, 1, 1], 0); }
  fr.root.add(solid(T));
  // הדוח הגדול, על העמוד הראשון: קוראים אותו מהרכב
  const P = painted(512, 640, (g, w, h) => { g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28); word(g, 'דוח', w / 2, 118, 190, '#14202e'); word(g, 'עמידה במקום אסור', w / 2, 270, 62, '#14202e', w * 0.86); word(g, 'שם הנהג: עמוד', w / 2, 388, 62, '#c0101a', w * 0.86); word(g, 'סירב להזדהות', w / 2, 500, 62, '#c0101a', w * 0.86); }, '#59636c', 0.25);
  const y1 = lift(-9) + 2.15; P.quad([-0.62, y1 - 0.78, 9.2], [0.62, y1 - 0.78, 9.2], [0.62, y1 + 0.78, 9.2], [-0.62, y1 + 0.78, 9.2], [0, 0, 1, 1]); fr.root.add(P.mesh());
  const K = people(E, 1), m = rel(at, -s * 0.2, -11.2), man = K.C.add({ x: m.x, z: m.z, h: q.h, kind: 'man', pose: 0 }); man.cheerK = 0; const pole = rel(at, 0, -9);
  let t = 0, near = 999;
  return makeShow(E, {
    at: () => at,
    step(dt) { t += dt; const p = E.pos(); near = D(p, at); const look = near < 24 && t % 5 > 3; man.face = look ? { x: p.x, z: p.z } : pole; man.base = near < 40 && t % 6 > 3 ? 3 : 0; K.step(dt); return false; },
    draw() { fr.root.visible = near < 260; K.draw(); },
    dispose() { fr.dispose(); K.dispose(); },
  });
}

// ---------- משאית עם הנשר והעוגן ----------
// נוסעת לפני השחקן. מי שנשאר קרוב רואה מה מצויר על הדלת האחורית: הסמל מהלוח של הגבעה (m15)
const STAMP = { tex: null, mat: null };
function stampMat() {
  if (STAMP.mat) return STAMP.mat;
  const c = document.createElement('canvas'); c.width = 512; c.height = 460; const g = c.getContext('2d');
  g.fillStyle = '#6d241c'; g.fillRect(0, 0, 512, 460); for (let x = 0; x < 512; x += 32) { g.fillStyle = 'rgba(20,4,4,.34)'; g.fillRect(x, 0, 5, 460); g.fillStyle = 'rgba(255,190,170,.1)'; g.fillRect(x + 6, 0, 4, 460); }
  for (let i = 0; i < 60; i++) { g.fillStyle = i % 3 ? 'rgba(150,84,40,.35)' : 'rgba(40,14,10,.4)'; g.beginPath(); g.arc((i * 131) % 512, (i * 89) % 460, 4 + (i % 13), 0, 7); g.fill(); }
  drawEagleStamp(g, 256, 236, 190, '#f1e6c8', true);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; STAMP.tex = t;
  return STAMP.mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 });
}
export function eagle(ctx, b) {
  const { E, R } = ctx, V = E.api('vehicles'), from = Math.max(122, b.ahead || 130); if (!R.path) return null;
  let q = null, W = null; for (let m = from; m < from + 90 && !q; m += 10) { const x = ctx.ahead(m, 0), w = x && roadAt(E, x.x, x.z); if (x && w && !w.bridge) { const c = rel(x, w.lane, 0); if (!V.nearest(c.x, c.z, 10)) { q = x; W = w; } } }
  if (!q || R.lens[R.lens.length - 1] - q.s < 170) return null;
  const c = roadCar(E, typeOf(E, 'works_truck'), R.path, q.s, W.lane, { color: 0x7a2a20, speed: 6 }); if (!c) return null;
  const sp = V.spec(c.v.type) || {}, L = sp.len || 8, w2 = (sp.w || 2.5) / 2 + 0.05, g = new THREE.PlaneGeometry(1, 1), ms = [], o3 = V.object3d(c.vid);
  if (o3) { for (const k of o3.children) if (k.name === 'brands-wrap') k.visible = false; for (const [w, h, x, z, ry] of [[2.3, 2.06, 0, L / 2 + 0.06, 0], [5.4, 2.1, w2, L / 2 - 2.95, PI / 2], [5.4, 2.1, -w2, L / 2 - 2.95, -PI / 2]]) { const m = new THREE.Mesh(g, stampMat()); m.scale.set(w, h, 1); m.position.set(x, 2.3, z); m.rotation.y = ry; m.name = 'road-eagle'; o3.add(m); ms.push(m); } }
  let near = 999, seen = 0, t = 0, wrapT = 0, away = false; const s0 = c.s;
  return makeShow(E, {
    at: () => c.v, passed: () => away && near > 60, gone: () => !c.get(),
    step(dt) {
      t += dt; const p = E.pos(), v = c.get(); if (!v) return true; near = D(p, v); const w = roadAt(E, v.x, v.z) || W, al = ((v.x - p.x) * Math.sin(p.heading) - (v.z - p.z) * Math.cos(p.heading)) / (near || 1);
      if ((wrapT -= dt) < 0 && o3) { wrapT = 0.6; for (const k of o3.children) if (k.name === 'brands-wrap') k.visible = false; }
      if (near < 32 && al > 0.8) { seen += dt; if (seen > 1.8) ctx.pick('yes'); }
      // בקצב נוח עד שראו, ולכל היותר 420 מ'; אחר כך נוסעת לדרכה. מי שעוקף — עוקף
      if (!away && (seen > 6 || c.s - s0 > 420 || (al < 0 && near > 25))) away = true;
      c.drive(dt, away ? 21 : near > 42 ? 5 : near > 24 ? 8 : 10, w.lane); if (away && D(p, c.v) > 125) c.dispose();
      return away && near > 60;
    },
    dispose() { for (const m of ms) m.removeFromParent(); g.dispose(); c.dispose(); },
  });
}

// ---------- הג'יפ השחור על אם הדרך ----------
// אנשי גדעון עומדים עם משקפת ומסתכלים מה מעמיסים (m27). מי שבחר בדרך השנייה לא עובר מולם
export function lookout(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(125, b.ahead || 130), to: 230, side: 3.2, along: [-3, 0, 3], junction: 22 }); if (!q) return null;
  const s = q.side, at = rel(q, s * (q.hw + 0.6), 0), car = parked(E, typeOf(E, 'mm_black_suv'), { ...at, h: q.h + (s > 0 ? 0 : PI) }, { color: 0x0d0d0d }); if (!car) return null;
  const GL = part(); for (const x of [-1, 1]) GL.add(G.cyl(0.045, 0.055, 0.24, 8), 0x15171a, [x * 0.055, 0, -0.1], [PI / 2, 0, 0]).add(G.cyl(0.048, 0.048, 0.01, 8), 0x9fd0ff, [x * 0.055, 0, -0.225], [PI / 2, 0, 0], [1, 1, 1], 0);
  const fl = flock(E, 'road-lookout', at, [GL]), K = people(E, 2), mk = (r, f, pose) => { const c = rel(q, s * r, f), a = K.C.add({ x: c.x, z: c.z, h: q.h + PI, kind: 'man', pose }); a.cheerK = 0; a.L.flags = F.JACKET | F.GLASSES | F.KIPPAH; a.L.coat = a.L.pants = [0.02, 0.02, 0.025]; a.L.shirt = [0.75, 0.75, 0.78]; return a; };
  const one = mk(q.hw + 1.9, -3.4, 3), two = mk(q.hw + 2.5, -4.6, 0); let near = 999, phone = false;
  return makeShow(E, {
    at: () => at,
    step(dt) { const p = E.pos(); near = D(p, at); car.hold(); one.face = two.face = { x: p.x, z: p.z }; one.pose = one.base = 3; if (!phone && near < 26) { phone = true; two.L.flags |= F.PHONE; two.base = 4; ctx.pick('seen'); } K.step(dt); return false; },
    draw() { fl.root.visible = near < 200; K.draw(); if (!fl.root.visible) return; const h = one.h - one.yaw, x = one.x + Math.sin(h) * 0.24, z = one.z - Math.cos(h) * 0.24; fl.set(0, x - at.x, one.y - fl.y0 + 1.6 * one.k, z - at.z, 0, -h, 0); fl.commit(); },
    dispose() { fl.dispose(); K.dispose(); car.dispose(); },
  });
}
