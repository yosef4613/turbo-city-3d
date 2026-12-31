// m42 "שולחן אחד", החצי השני (פרק 8, מכונה 136): על הגבעה של האור השני.
//   m42_table — שולחן ארוך תחת סככה, שלושה כיסאות שיוסף מניח, המכתב של המייסד, והפעמון של "הנשר"
//   m42_light — לילה אחר: אור קטן מאחורי הרכס, ויוסף עונה לו. קצר וארוך, כמו שרוצים
import * as THREE from 'three';
import { dist, headingOf } from './ch56_kit.js';
import { groundY } from '../jobs/fx.js';
import { batch } from './ch6_deed.js';
import { makeProp, registerProp } from './props.js';
import { logAction } from './real.js';
import { overlay } from './ch8_kit.js';
import { SITE, TOP, siteY, mute } from './ch7_light2.js';
import { tools, glow, lerp, seen } from './st7_kit.js';
import { winter, night8 } from './st8_plow.js';
import { noCard } from './st8_world.js';
import './st8_bridge.js'; // המכתב (letter8)

// השולחן: מזרח–מערב, ממש מתחת למגדל, על במת קרשים ישרה (הגבעה משופעת)
export const TABLE = { x: 3392, z: 609.5, h: 0, len: 15 };
const at = (r, f) => ({ x: TABLE.x + r, z: TABLE.z - f }), Y = (E) => { let y = -1e9; for (let r = -11; r <= 11; r += 2.75) for (let f = -4; f <= 4; f += 2) { const p = at(r, f); y = Math.max(y, E.api('world').heightAt(p.x, p.z)); } return y + 0.06; }; // מעל הנקודה הגבוהה
registerProp('eagle_bell', () => { const B = batch(); B.cyl('#b98a2e', 0.3, 0.05, 0.3, 0, 0.03, 0); B.cyl('#c99a3e', 0.25, 0.09, 0.25, 0, 0.09, 0); B.cyl('#d1a548', 0.2, 0.11, 0.2, 0, 0.18, 0); B.sph('#d1a548', 0.2, 0.16, 0.2, 0, 0.23, 0); B.cyl('#8a6a2c', 0.06, 0.07, 0.06, 0, 0.33, 0); B.sph('#5a4320', 0.07, 0.07, 0.07, 0, 0.0, 0); const m = B.mesh({ r: 0.3, m: 0.6 }), g = new THREE.Group(); g.add(m); return { group: g, size: [0.3, 0.36, 0.3], height: 0.36, dispose() { for (const o of m.userData.own) o.dispose(); } }; });
registerProp('chair8', () => { const B = batch(); chair(B, 0, 0, 0, 0, '#a87a49'); const m = B.mesh({ r: 0.85 }), g = new THREE.Group(); g.add(m); return { group: g, size: [0.46, 0.95, 0.46], height: 0.95, dispose() { for (const o of m.userData.own) o.dispose(); } }; });
function chair(B, x, y, z, h, c) { const p = (r, f) => [x + Math.cos(h) * r + Math.sin(h) * f, z + Math.sin(h) * r - Math.cos(h) * f], bx = (w, hh, d, r, f, u) => { const q = p(r, f); B.box(c, w, hh, d, q[0], y + u, q[1], -h); }; bx(0.46, 0.05, 0.46, 0, 0, 0.45); for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) bx(0.05, 0.44, 0.05, a, b, 0.22); bx(0.05, 0.52, 0.05, -0.19, -0.2, 0.72); bx(0.05, 0.52, 0.05, 0.19, -0.2, 0.72); bx(0.44, 0.1, 0.04, 0, -0.2, 0.9); bx(0.44, 0.08, 0.04, 0, -0.2, 0.68); }

// מי יושב איפה: r לאורך השולחן, s: ‏1 צפון (פונים דרומה), ‎-1 דרום
const SEAT = (r, s) => ({ ...at(r, s * 1.18), h: s > 0 ? Math.PI : 0 });
const WHO = { mayor: SEAT(-6.6, 1), baruch: SEAT(-4.6, 1), shabtai: SEAT(-2.6, -1), shimon: SEAT(-0.6, 1), yoni: SEAT(1.4, -1), shmuel: SEAT(3.4, 1), elyakim: SEAT(0.6, -1), menashe: SEAT(-5.6, -1) };
const FREE = [{ r: 4.4, s: -1 }, { r: -3.6, s: 1 }, { r: 0.5, s: 1, who: 'gideon' }]; // שלושת הכיסאות של יוסף; האחרון ליד ר׳ שמעון
const STACK = at(-9.4, -2.6);
const own = (k, m) => { k.add(m); k.onDispose(() => { for (const o of m.userData.own) o.dispose(); }); return m; };

function build(k) {
  const { E } = k, y = Y(E), B = batch(), G = batch(), L = TABLE.len; const bx = (c, w, h, d, r, f, u, rx = 0, rz = 0) => { const p = at(r, f); B.box(c, w, h, d, p.x, y + u, p.z, 0, rx, rz); }, cy = (c, d, h, r, f, u) => { const p = at(r, f); B.cyl(c, d, h, d, p.x, y + u, p.z); }, sp = (c, w, h, d, r, f, u) => { const p = at(r, f); B.sph(c, w, h, d, p.x, y + u, p.z); };
  // רצפת קרשים, שולחן אחד ארוך עם מפה לבנה, צלחות, קערות, חלות ונרות
  for (let i = 0; i < 25; i++) bx(i % 2 ? '#8f6537' : '#9a7043', 0.92, 0.16, 8.2, -11.2 + i * 0.93, 0, 0.0); for (const f of [-4.0, 4.0]) bx('#6b4a2b', 23.2, 2.4, 0.12, 0, f, -1.25); for (const r of [-11.6, 11.6]) bx('#6b4a2b', 0.12, 2.4, 8.1, r, 0, -1.25);
  { const C = E.api('city'), a = at(-11.6, 0), b = at(11.6, 0), d = { ei: -1, ax: a.x, az: a.z, bx: b.x, bz: b.z, ya: y + 0.08, yb: y + 0.08, w: 4.1, ext: false }; try { C.addDeck(d); k.onDispose(() => C.removeDeck(d)); } catch { /* */ } } bx('#f4f1ea', L, 0.05, 1.3, 0, 0, 0.77); for (const s of [-1, 1]) bx('#e9e5da', L, 0.34, 0.03, 0, s * 0.65, 0.62); for (let i = 0; i < 6; i++) for (const s of [-0.45, 0.45]) bx('#6b4a2b', 0.09, 0.74, 0.09, -L / 2 + 0.6 + i * ((L - 1.2) / 5), s, 0.38);
  for (let i = 0; i < 15; i++) { const r = -6.9 + i * 0.99; for (const s of [-1, 1]) { cy('#fdfdfb', 0.27, 0.02, r, s * 0.42, 0.81); cy('#d9e6ee', 0.07, 0.11, r + 0.22, s * 0.3, 0.85); } if (i % 3 === 0) { cy('#c98d5a', 0.42, 0.12, r + 0.4, 0, 0.86); sp(['#d8432f', '#e8862a', '#7fae3f'][(i / 3) % 3 | 0], 0.36, 0.16, 0.36, r + 0.4, 0, 0.93); } if (i % 3 === 1) for (let j = 0; j < 4; j++) sp('#b87632', 0.17, 0.14, 0.17, r + 0.1 + j * 0.12, 0, 0.87 + (j % 2) * 0.02); if (i % 3 === 2) { cy('#c9ced3', 0.12, 0.05, r + 0.3, 0, 0.82); cy('#fbf6e6', 0.045, 0.2, r + 0.3, 0, 0.94); G.box('#ffd27a', 0.03, 0.07, 0.03, at(r + 0.3, 0).x, y + 1.08, at(r + 0.3, 0).z); } }
  // כיסאות
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const r = -6.6 + i * 1.0; if (FREE.some((f) => f.s === s && Math.abs(f.r - r) < 0.55)) continue; const q = SEAT(r, s); chair(B, q.x, y + 0.08, q.z, q.h, ['#a87a49', '#8a5f36', '#b98a55', '#6f4a28'][(i * 3 + (s > 0 ? 1 : 0)) % 4]); }
  // סככה: עמודים, קורות, בד, ושרשרת נורות
  for (const r of [-9.4, -3.1, 3.1, 9.4]) for (const f of [-3.3, 3.3]) bx('#6b4a2b', 0.16, 3.2, 0.16, r, f, 1.6); for (const f of [-3.3, 3.3]) bx('#6b4a2b', 19, 0.16, 0.16, 0, f, 3.2); for (let i = 0; i < 20; i++) for (const s of [-1, 1]) bx(i % 2 ? '#f2efe6' : '#2f6fa8', 0.97, 0.05, 3.75, -9.2 + i * 0.97, s * 1.75, 3.72, s * 0.29); bx('#eef3fa', 19.4, 0.16, 1.5, 0, 0, 4.2);
  for (const f of [-3.3, 0, 3.3]) for (let i = 0; i < 24; i++) { const u = i / 23, sag = Math.sin(((u * 3) % 1) * Math.PI) * 0.28, p = at(-9.2 + u * 18.4, f); G.sph('#ffe0a0', 0.13, 0.16, 0.13, p.x, y + (f ? 3.02 : 3.62) - sag, p.z); }
  // תנורים של שמואל בפינות
  for (const [r, f] of [[-8.6, 2.6], [8.6, 2.6], [8.6, -2.6]]) { bx('#2c2f33', 0.8, 0.72, 0.66, r, f, 0.5); bx('#43484e', 0.88, 0.07, 0.74, r, f, 0.9); cy('#3a3f45', 0.17, 3.4, r, f, 2.5); const p = at(r, f - Math.sign(f) * 0.34); G.box('#ff9a3c', 0.42, 0.24, 0.03, p.x, y + 0.48, p.z); }
  const m = B.mesh({ r: 0.85 }); m.castShadow = false; own(k, m); own(k, G.mesh({ r: 0.5, e: 0xd89a48, shadow: false }));
  for (const r of [-6, -2, 2, 6]) { const g = k.add(glow(0xffc070, 6.5, 0.2)), p = at(r, 0); g.position.set(p.x, y + 1.7, p.z); }
  const C = k.crowd(70), taken = Object.values(WHO); for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const r = -6.6 + i * 1.0, q = SEAT(r, s); if (FREE.some((f) => f.s === s && Math.abs(f.r - r) < 0.55) || taken.some((w) => dist(w, q) < 0.75)) continue; C.add({ ...q, y: y - 0.2, pose: 1, kind: i % 4 === 1 ? 'kid' : i % 5 === 2 ? 'elder' : 'man' }); }
  for (let i = 0; i < 16; i++) { const r = -8.4 + i * 1.15, f = 2.45 + Math.abs(Math.sin(i * 3)) * 0.4; if (Math.abs(r) > 7.8) continue; C.add({ ...at(r, f), y: y + 0.08, h: Math.PI, kind: i % 3 ? 'man' : 'kid' }); } C.cheer = 0.12;
  for (const id in WHO) k.npc(id, { ...WHO[id], y: y + 0.08 }, { keep: true, state: 'sit' });
}

function tableStage(k) {
  // מי שמדבר חייב לשבת ליד השולחן: מי שעוד צמוד למעקב או לרכב ממשימה קודמת מוחזר לשם בכל פריים, והמצלמה הלכה אחריו
  const seated = (skip) => { for (const id in WHO) { if (id === skip) continue; const g = k.get(id); if (!g || dist(g, WHO[id]) > 4) { if (k.N) { if (k.N.riding(id)) k.N.unride(id); k.N.follow(id, null); } k.npc(id, { ...WHO[id], y: y + 0.08 }, { keep: true, state: 'sit' }); } } };
  const view = (a, b, u, lu, fov) => { const p = at(...a), q = at(...b); return { x: p.x, y: y + u, z: p.z, lx: q.x, ly: y + lu, lz: q.z, fov }; }; // מעל השולחן, מול מי שמדבר
  const { E, s, st } = k, T = tools(k), D = st.stgData; let mode = 'go', n = D ? D.n | 0 : 0, held = null, y = 0, chairs = [], ghost = null, paper = null, bell = null, t = 0;
  const HOME = { ...at(-10.2, -1.2), h: Math.PI / 2 }, spotOf = (i) => { const f = FREE[i]; return { ...at(f.r, f.s * 1.18), h: f.s > 0 ? Math.PI : 0 }; }, standOf = (i) => at(FREE[i].r, FREE[i].s * 2.05);
  function begin() {
    y = Y(E); winter(k); T.fade(true, 1); if (E.pos().vid) k.P.exit(true); k.P.teleport(HOME.x, HOME.z + 9, HOME.h); mode = 'load'; t = 0;
  }
  function set() {
    build(k); for (let i = 0; i < 3; i++) { const c = makeProp('chair8', {}); k.add(c.group); k.onDispose(() => c.dispose()); chairs.push(c); if (i < n) put(i); else { c.group.position.set(STACK.x - i * 0.62, y + 0.08, STACK.z); c.group.rotation.y = -Math.PI / 2; } }
    k.P.teleport(HOME.x, HOME.z, HOME.h); ghost = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8, depthWrite: false })); ghost.userData.free = true; k.add(ghost); k.npc('gideon', { ...at(6.6, 3.0), y: y + 0.08, h: -2.4 }, { keep: true }); k.warmFaces(true); k.lightYosef(true);
    if (n) { mode = 'take'; T.fade(false, 600); k.dirty(); return; } mode = 'intro'; k.lock(true); k.cinema(true); const a = at(-14.5, 10.5), b = at(1.5, -0.5); T.hold({ x: a.x, y: y + 5.0, z: a.z, lx: b.x, ly: y + 1.2, lz: b.z, fov: 50 }); T.fade(false, 900); k.after(1.6, () => k.dialogue(T.lines('chairs'), { holdCam: true, onLine: () => seated(), shots: { 'm42.33': view([-5.0, 0.4], [-5.6, -1.2], 1.6, 1.22, 48), 'm42.34': 'close' }, then: () => { k.lock(false); k.cinema(false); k.cam(null); mode = 'take'; k.dirty(); } }));
  }
  function put(i) { const q = spotOf(i), c = chairs[i].group; c.removeFromParent(); k.add(c); c.position.set(q.x, y + 0.08, q.z); c.rotation.set(0, -q.h, 0); }
  function letter() {
    mode = 'talk'; const g = spotOf(2); k.npc('gideon', { ...g, y: y + 0.08 }, { keep: true, state: 'sit' }); T.stand({ ...at(-1.6, -2.3), h: 0.2 }); paper = makeProp('letter8', {}); k.onDispose(() => paper.dispose()); bell = makeProp('eagle_bell', {}); bell.group.visible = false; const b0 = at(-0.6, 0.35); bell.group.position.set(b0.x, y + 0.81, b0.z); k.add(bell.group); k.onDispose(() => bell.dispose());
    const C = view, pair = C([0.0, -1.5], [0.0, 1.1], 1.55, 1.12, 50), mayor = C([-4.9, -0.35], [-6.7, 1.7], 1.95, 1.5, 46), all = C([-11.5, 8.6], [0.5, -0.5], 4.0, 1.3, 52), bl = C([0.2, -0.9], [-0.55, 0.6], 1.5, 0.98, 40), map = { pair, mayor, all, bell: bl }, shots = {}; for (const q of ['pair', 'mayor', 'all', 'bell']) for (const id of s[q] || []) shots[id] = map[q]; shots['m42.43'] = C([0.0, 0.4], [0.6, -1.2], 1.5, 1.05, 48); // אליקים: המצלמה נתקעה בתוך כיסא
    k.dialogue(s.lines, { wide: all, shots, onLine: (id) => { seated('mayor'); if (id === s.rise) { k.npc('mayor', { ...at(-6.6, 1.55), y: y + 0.08, h: Math.PI - 0.5 }, { keep: true }); if (k.N && k.N.hold) k.N.hold('mayor', paper.group); } if (id === s.ring) { bell.group.visible = true; k.sound('towerChime'); } }, then: () => { E.setFlag('north_bell', true); k.crowd().cheer = 1; k.sound('towerChime'); mode = 'end'; t = 0; T.fade(true, 1400); } });
  }
  return {
    reopen: true, tick(dt) {
      t += dt; if (mode === 'go') begin(); if (mode === 'load') { if (t > 0.8) set(); return 'hold'; } if (ghost) { const i = n; ghost.visible = mode === 'take' && !!held; if (ghost.visible) { const q = spotOf(i); ghost.position.set(q.x, y + 0.12, q.z); ghost.material.opacity = 0.55 + 0.35 * Math.sin(t * 5); } }
      if (mode === 'take') { noCard(k, dt); const p = E.pos(), q = held ? standOf(n) : STACK, near = dist(p, q) < 2.3; T.hint(near ? ['F'] : [], near ? (held ? 'הנח את הכיסא' : 'קח כיסא') : null, `${n} מתוך 3`); }
      if (mode === 'intro' || mode === 'take' || mode === 'talk') seated(mode === 'talk' ? 'mayor' : null);
      if (mode === 'end' && t > 1.8) return 'done'; return 'hold';
    },
    interact() {
      if (mode !== 'take') return false; const p = E.pos(), q = held ? standOf(n) : STACK; if (dist(p, q) > 2.3) return false;
      if (!held) { held = chairs[n]; held.group.removeFromParent(); held.group.position.set(0, 0, 0); held.group.rotation.set(0, 0, 0); k.pose('carry', { prop: held.group }); k.sound('pickup'); } else { k.pose(null); put(n); held = null; n++; st.phase = 'n' + n; k.sound('place'); logAction(k.M, k.s, E, 'place', 'chair'); if (n < 3) T.say('c' + n); else { T.hint([], null); mode = 'wait'; k.after(0.5, letter); } }
      k.dirty(); return true;
    },
    target: () => (mode !== 'take' ? null : held ? { ...standOf(n), radius: 1.2, label: 'כאן חסר כיסא' } : { ...STACK, radius: 1.4, label: 'הכיסאות' }), objective: () => (mode === 'take' ? (held ? 'הנח את הכיסא ליד השולחן' : `שים עוד כיסא · ${n} מתוך 3`) : 'שולחן אחד'), save: () => (mode === 'go' || mode === 'load' ? D || null : { n: Math.min(n, 2) }), exit() { T.hint([], null); k.pose(null); }, debug: () => ({ mode, n, held: !!held, at: held ? standOf(Math.min(2, n)) : STACK }),
  };
}

// ---------- לילה אחר: האור הקטן מצפון ----------
const NV = { x: 1330, z: -912 }, WORD = [0, 1, 0]; // קצר, ארוך, קצר
function lightStage(k) {
  const { E, st } = k, T = tools(k); let mode = 'go', t = 0, y = 0, far = null, dot = null, mine = null, q = 0, down = false, armed = false, count = 0, quiet = 0, hold = 0, big = 0; const h = headingOf(NV.x - SITE.x, NV.z - SITE.z), d = { x: Math.sin(h), z: -Math.cos(h) }, r = { x: Math.cos(h), z: Math.sin(h) }, on2 = (a, b) => ({ x: SITE.x + d.x * a + r.x * b, z: SITE.z + d.z * a + r.z * b }), EYE = on2(3.0, 0); // על המרפסת של האור השני, מעל הגגות
  const P = (w) => { let u = q; for (const v of w) { const L = v ? 0.85 : 0.26; if (u >= 0 && u < L) return 1; u -= L + 0.38; if (u < 0) return 0; } return -1; };
  function begin() {
    night8(E); T.fade(true, 1); for (const id of [...Object.keys(WHO), 'gideon']) k.gone(id); /* השולחן והכיסאות כבר ירדו: בלי זה כולם נשארו יושבים באוויר אחרי הסוף */ if (E.pos().vid) k.P.exit(true); k.lock(true); k.cinema(true); y = siteY() + TOP - 0.06; mute(true); k.onDispose(() => mute(false)); { const a = on2(2.7, -1.6), b = on2(2.7, 1.6), g = { ei: -1, ax: a.x, az: a.z, bx: b.x, bz: b.z, ya: y, yb: y, w: 0.9, ext: false }, C = E.api('city'); try { C.addDeck(g); k.onDispose(() => C.removeDeck(g)); } catch { /* */ } } k.P.teleport(EYE.x, EYE.z, h, y + 0.3); k.onDispose(() => { const q = at(-6, -6); k.P.teleport(q.x, q.z, 0); }); const warm = k.add(glow(0xffe2a0, 5, 0.5)); warm.position.set(SITE.x, y + 1.3, SITE.z); far = k.add(glow(0xffc870, 60, 0)); dot = k.add(glow(0xffffff, 13, 0)); const D = 520, e = y - 13; far.position.set(EYE.x + d.x * D, e, EYE.z + d.z * D); dot.position.copy(far.position);
    mine = k.add(glow(0xffe2a0, 2.6, 0)); mine.position.set(EYE.x + d.x * 0.45 + r.x * 0.32, y + 1.25, EYE.z + d.z * 0.45 + r.z * 0.32); const lamp = makeProp('ship_lamp', {}); lamp.group.position.set(mine.position.x, y + 1.05, mine.position.z); k.add(lamp.group); k.onDispose(() => lamp.dispose()); k.pose('look'); k.lightYosef(true);
    cam(0); mode = 'calm'; t = -0.6; k.after(0.5, () => T.fade(false, 1200)); k.dirty();
  }
  const cam = (u) => { const c = on2(lerp(-0.1, -6, u), lerp(3.05, 9.5, u)), l = on2(lerp(16, 26, u), lerp(-2.6, -5, u)); T.hold({ x: c.x, y: y + lerp(1.85, 5.5, u), z: c.z, lx: l.x, ly: y + lerp(2.1, 1.5, u), lz: l.z, fov: lerp(52, 50, u) }); };
  // מול הפנים: יוסף קורא את האותות, והאור הרחוק מאיר עליו
  const face = () => { const c = on2(4.9, 1.15), l = on2(3.0, -0.12); T.hold({ x: c.x, y: y + 1.72, z: c.z, lx: l.x, ly: y + 1.5, lz: l.z, fov: 42 }); };
  return {
    reopen: true, tick(dt) {
      if (mode === 'go') { begin(); return 'hold'; } t += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } let on = 0;
      if (mode === 'calm' && t > 1.6) { mode = 'his'; q = 0; }
      if (mode === 'his') { q += dt; on = P(WORD); if (on < 0) { on = 0; mode = 'read'; face(); T.say('read', () => { cam(0); mode = 'mine'; armed = !E.actionDown(); T.topLine('F — ענה לו. קצר וארוך, כמו שאתה רוצה'); k.dirty(); }); } }
      if (mode === 'mine') { const a = !!E.actionDown(); if (!armed) armed = !a; else if (a) { if (!down) { count++; hold = 0; k.sound('click'); } down = true; hold += dt; quiet = 0; } else { down = false; quiet += dt; } if (count && quiet > 1.7) { mode = 'wait'; t = 0; T.topLine(null); logAction(k.M, k.s, E, 'signal', 'home'); k.dirty(); } mine.material.opacity = lerp(mine.material.opacity, down ? 1 : 0.12, Math.min(1, dt * 18)); }
      else if (mine) mine.material.opacity = lerp(mine.material.opacity, 0.12, Math.min(1, dt * 6));
      if (mode === 'wait' && t > 1.1) { mode = 'back'; q = 0; } if (mode === 'back') { q += dt; on = P([0, 0, 1, 0, 1, 1, 0]); if (on < 0) { on = 0; mode = 'alone'; t = 0; } }
      if (mode === 'alone') { on = 1; /* האור שם נשאר דולק: זו התמונה האחרונה */ if (k.a !== 1) { if (k.a) big = Math.min(1, big + dt / 7); cam(big * big * (3 - 2 * big)); } if (t > 1.6 && !k.a) { k.a = 1; face(); T.say('alone', () => { k.a = 2; t = 0; }); } if (k.a === 2 && t > 6.4) { k.a = 3; T.fade(true, 900); k.after(1.1, () => { mode = 'done'; }); } }
      far.material.opacity = lerp(far.material.opacity, on ? 1 : 0.1, Math.min(1, dt * 16)); dot.material.opacity = lerp(dot.material.opacity, on ? 1 : 0.28, Math.min(1, dt * 16));
      return mode === 'done' ? 'done' : 'hold';
    },
    interact: () => mode === 'mine', target: () => null, objective: () => (mode === 'mine' ? 'F — ענה לאליקים' : 'אור קטן, מאחורי הרכס'), save: () => null, exit() { T.topLine(null); k.pose(null); overlay(null); }, debug: () => ({ mode, count }),
  };
}
export const STAGES = { m42_table: seen(tableStage), m42_light: seen(lightStage) };
