// דיג ברשת — מי שעל הספינה: יוסף (הולך על הסיפון, עומד בעמדות העבודה, אוחז בהגה) ושלושת אנשי הצוות. וגם המצלמה.
// יוסף: player.setAloft (המקום בעולם — ממנו נטענים האריחים, והשמירה מחזירה לרציף) ועוד puppet עם sync (מה שרואים, לפי הספינה המצוירת).
import { DECK, HOUSE, BLOCK, keepOn, floorAt, inHouse, STAND, GATE } from './ship.js';
import { TRAWL_BERTH, NETPIER } from '../../../shared/trawl.js';
import { KL, KR, putHand, aimHand, fingers } from '../../player/animator.js';

const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), sm = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
const base = (name, o) => ({ name, height: 1.76, age: 45, build: { width: 1.05, belly: 0.25, shoulders: 1.08 }, skin: '#b98562', hair: { style: 'short', color: '#3a2a1c' }, brows: { thick: 0.9, color: '#33251a' }, beard: { style: 'short', color: '#4a3524' }, glasses: null, face: { jaw: 1.05, nose: 'straight', cheeks: 0.5, wrinkles: 0.35 }, accessories: ['cap'], anim: { posture: 0.05, energy: 0.55, gesture: 'calm' }, ...o });
export const LOOKS = {
  tr_tzadok: base('צדוק', { age: 56, height: 1.8, build: { width: 1.14, belly: 0.5, shoulders: 1.12 }, hair: { style: 'short', color: '#8f887c' }, brows: { thick: 1, color: '#8f887c' }, beard: { style: 'full', color: '#a39c90', length: 1 }, outfit: { top: 'vest', shirt: '#e9eef0', main: '#1d3557', trousers: '#2a2d33', trim: '#f2c230', shoes: '#2a1e16' } }),
  tr_tanchum: base('תנחום', { age: 68, height: 1.7, build: { width: 1.04, belly: 0.4, shoulders: 1 }, skin: '#c08a66', hair: { style: 'receding', color: '#d8d5cf' }, brows: { thick: 0.9, color: '#d8d5cf' }, beard: { style: 'full', color: '#e2dfd8', length: 1.3 }, face: { jaw: 1, nose: 'round', cheeks: 0.6, wrinkles: 0.9 }, outfit: { top: 'vest', shirt: '#d9d4c3', main: '#d9822b', trousers: '#3d4a3a', trim: '#f4e6c0', shoes: '#26201a' }, anim: { posture: 0.3, energy: 0.5, gesture: 'storyteller' } }),
  tr_yinon: base('ינון', { age: 19, height: 1.77, build: { width: 0.94, belly: 0.05, shoulders: 0.98 }, skin: '#c99673', hair: { style: 'short', color: '#2a1c12' }, brows: { thick: 0.8, color: '#2a1c12' }, beard: null, face: { jaw: 0.95, nose: 'straight', cheeks: 0.5, wrinkles: 0 }, outfit: { top: 'vest', shirt: '#eaf1ee', main: '#2f8a62', trousers: '#26323f', trim: '#f2c230', shoes: '#3a2f26' }, anim: { posture: 0, energy: 0.9, gesture: 'lively' } }),
};
export const MEN = Object.keys(LOOKS);
// איפה כל אחד עומד בכל שלב: [x, z, h]
export const POSTS = {
  moor: { tr_tzadok: [1.9, 0.0, 1.4], tr_tanchum: [-1.3, 6.6 - 3.4, 2.4], tr_yinon: [1.4, 3.4, 0.6] },
  sail: { tr_tzadok: [1.55, -5.0, 0], tr_tanchum: [-2.75, 1.7, -1.6], tr_yinon: [2.6, 5.5, 1.6] },
  capt: { tr_tzadok: [0, -5.05, 0], tr_tanchum: [-2.75, 1.7, -1.6], tr_yinon: [2.6, 5.5, 1.6] },
  shoot: { tr_tzadok: [0, -5.05, 0], tr_tanchum: [-2.3, 6.3, 2.9], tr_yinon: [-2.35, 7.9, -2.6] },
  haul: { tr_tzadok: [0, -5.05, 0], tr_tanchum: [-2.3, 6.3, 2.6], tr_yinon: [-2.35, 7.9, 2.4] },
  sort: { tr_tzadok: [0, -5.05, 0], tr_tanchum: [-1.55, 2.45, -1.0], tr_yinon: [-1.2, 5.55, -0.9] },
};
const STEP = { x: NETPIER.x - NETPIER.hw + 0.5, z: TRAWL_BERTH.z + 0.5 };

export function createCrew(ctx, B, book, voiced) {
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const P = () => ctx.api('player'), N = () => ctx.api('npc'), lines = new Map(((book && book.lines) || []).map((l) => [l.id, l])), named = { tr_tzadok: 'צדוק', tr_tanchum: 'תנחום', tr_yinon: 'ינון', tr_matanya: 'מתניה' };
  const S = { on: false, x: 0, z: 0, h: 0, y: DECK, speed: 0, run: 0, hop: null, fixed: null, helm: false, cam: 'walk', yaw: 0, shot: null, view: { yaw: 0, pitch: 0, idle: 9 }, last: null, off: 0, first: false, dist: 4.4, pose: null }, C = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 60 };
  const live = { x: 0, y: 0, z: 0, heading: 0, speed: 0, safe: () => ({ x: STEP.x, z: STEP.z, heading: -Math.PI / 2 }) };
  // נקודה בספינה → עולם, לפי הצעד הנוכחי. כולל הנטייה (קטנה)
  function world(x, y, z, o = {}) { const p = B.pose, s = Math.sin(p.h), c = Math.cos(p.h), yy = y - z * p.pitch - x * p.roll; o.x = p.x + x * c - z * s; o.y = p.y + yy; o.z = p.z + x * s + z * c; return o; }

  // ---------- הצוות ----------
  const men = new Map(); let post = 'moor';
  const target = (id) => (POSTS[post] || POSTS.moor)[id];
  function crewOn() {
    const n = N(); if (!n || !n.spawn) return;
    for (const id of MEN) { if (n.get(id) && men.has(id)) continue; if (id === 'tr_yinon' && n.get('ss_yinon')) continue; /* הוא על הרציף, באמצע הסיפור שלו */ const t = target(id), w = world(t[0], floorAt(t[0], t[1]), t[1]); if (n.spawn(id, { x: w.x, y: w.y, z: w.z, heading: wrap(B.pose.h + t[2]), look: LOOKS[id] }) === false) continue; const m = { x: t[0], z: t[1], h: t[2], v: 0, path: [], q: { x: 0, y: 0, z: 0, heading: 0, state: 'stand', speed: 1.2 } }; men.set(id, m); n.follow(id, () => m.q); }
  }
  function crewOff() { const n = N(); for (const id of men.keys()) if (n && n.get(id)) { n.follow(id, null); n.despawn(id); } men.clear(); }
  function setPost(k) { if (k === post) return; post = k; for (const [id, m] of men) m.path = route(m, target(id)); }
  // דרך על הסיפון: מהבית יוצאים בדלת, ועוקפים את הכננת מימין
  function route(a, t) { const out = [], ia = inHouse(a.x, a.z), it = inHouse(t[0], t[1]); if (ia && !it) out.push([1.3, -3.2], [1.3, -2.1], [2.35, -1.6], [2.35, 0.2]); if (!ia && it) { if (a.z > 0) out.push([a.x > 0 || a.z > 5 ? 1.55 : a.x, Math.min(a.z, 5.6)], [1.55, 0.4], [2.35, -0.2], [2.35, -1.7], [1.3, -2.1]); out.push([1.3, -3.2]); } else if (!ia && !it && Math.sign(a.x) !== Math.sign(t[0]) && Math.max(a.z, t[1]) > 5.6) out.push([a.x > 0 ? 2.2 : -2.0, 5.4], [t[0] > 0 ? 2.0 : -1.5, 5.4]); out.push([t[0], t[1]]); return out; }
  function crewStep(dt) {
    for (const [id, m] of men) {
      const g = m.path[0]; if (g) { const dx = g[0] - m.x, dz = g[1] - m.z, d = Math.hypot(dx, dz); if (d < 0.08) m.path.shift(); else { const v = Math.min(1.7 * dt, d); m.x += (dx / d) * v; m.z += (dz / d) * v; m.h += wrap(Math.atan2(dx, -dz) - m.h) * Math.min(1, dt * 7); } m.v = 1.5; } else { m.v = 0; m.h += wrap(target(id)[2] - m.h) * Math.min(1, dt * 3); }
      const w = world(m.x, floorAt(m.x, m.z), m.z, m.q); w.heading = wrap(B.pose.h + m.h); w.state = m.v ? 'walk' : 'stand'; w.speed = m.v;
    }
  }
  // שורה: עם הקלטה — מערכת השמע; בלעדיה — כתובית. מחזירה כמה זמן היא נמשכת
  function say(key, min = 2.4) {
    const l = lines.get('ftrawl.' + key); if (!l) return 0; const sec = Math.max(min, 1.1 + l.text.length * 0.062);
    if (voiced && voiced[l.id]) call('audio', 'say', l.char, l.text, { lineId: l.id }); else call('ui', 'subtitle', named[l.char] || '', l.text, sec * 1000);
    const n = N(); if (n && n.get && n.get(l.char) && n.talk) n.talk(l.char, true, l.text, sec); return sec;
  }

  // ---------- יוסף ----------
  const PU = { x: 0, y: 0, z: 0, heading: 0, speed: 0, run: 0, seat: 0, seatH: 0.44, visible: true, noShade: true, sync: null };
  PU.sync = (q) => { if (S.hop) return; const m = B.drawn; if (!m) return; const s = Math.sin(m.h), c = Math.cos(m.h), y = S.y - S.z * m.pitch - S.x * m.roll; q.x = m.x + S.x * c - S.z * s; q.z = m.z + S.x * s + S.z * c; q.y = m.y + y; q.heading = wrap(m.h + S.h); };
  // הידיים על ההגה / על הידיות / מיון על השולחן
  const work = { k: 0, kind: null, t: 0, turn: 0 };
  function pose(p, e, t) {
    const w = work, K = e; if (!w.kind || K < 0.01) return; const br = Math.sin(t * 1.6) * 0.004;
    if (w.kind === 'helm') { const a = w.turn * 0.9; for (const [H, s] of [['r', 1], ['l', -1]]) hand(p, H, s * 0.26 * Math.cos(a), 1.12 + s * -0.26 * Math.sin(a) + br, -0.5, K); p.sp += 0.05 * K; p.cy += w.turn * 0.1 * K; } else if (w.kind === 'lever') { const d = w.turn; hand(p, 'l', 0.3, 1.18, -0.36 - 0.1 * d, K); hand(p, 'r', 0.46, 1.16, -0.34, K); p.sp += 0.1 * K; } else if (w.kind === 'sort') { const s = Math.sin(t * 2.2) * 0.06 + w.turn * 0.24; hand(p, 'r', 0.16 + s, 1.02, -0.46, K); hand(p, 'l', -0.16 + s, 1.02, -0.46, K); p.sp += 0.26 * K; p.hp += 0.06 * K; p.hdp += 0.2 * K; p.cy -= w.turn * 0.3 * K; } else if (w.kind === 'rope') { const y = 1.5 - 0.32 * w.turn; hand(p, 'r', 0.05, y + 0.12, -0.34, K); hand(p, 'l', -0.02, y - 0.12, -0.36, K); p.sp -= 0.12 * w.turn * K; }
  }
  function hand(p, H, x, y, z, k) { const q = H === 'r' ? KR : KL; putHand(p, q, k, x, y, z, 0.35); aimHand(p, q, k * 0.7, 0, -0.1, -1, 0, -1, 0); fingers(p, q, k, 0.8, 0.5); }
  function job(kind) { if (work.kind === kind) return; work.kind = kind; if (kind) P().setAction('custom', { pose }); else P().setAction(null); }
  function body(dt) {
    const w = world(S.x, S.y, S.z); PU.heading = wrap(B.pose.h + S.h); PU.x = w.x; PU.y = w.y; PU.z = w.z; PU.speed = S.speed < 0.08 ? 0 : S.speed; PU.run = S.run; live.x = w.x; live.y = w.y; live.z = w.z; live.heading = PU.heading; live.speed = 0; P().puppet(PU); void dt;
  }
  function board(done) {
    const p = P().position(); S.on = true; S.fixed = null; S.helm = false; S.cam = 'walk'; S.x = STAND.gate.x - 0.4; S.z = STAND.gate.z; S.y = DECK; S.h = STAND.gate.h; S.hop = { t: 0, T: 2.0, a: { x: p.x, y: p.y, z: p.z }, dir: 1, done };
    live.x = p.x; live.y = p.y; live.z = p.z; live.heading = p.heading || 0; P().viewInto(S.view); S.yaw = S.view.yaw; S.last = null; S.off = 0; S.first = true; P().setAloft(live); P().setControlEnabled(false); hopStep(0);
  }
  function ashore(done) { S.fixed = null; job(null); S.hop = { t: 0, T: 2.0, a: world(S.x, S.y, S.z), dir: -1, done }; }
  const MID = [[NETPIER.x - NETPIER.hw - 0.05, NETPIER.y + 0.02], null];
  function hopStep(dt) { // הולכים על הכבש
    const h = S.hop; h.t += dt; const k = cl(h.t / h.T), gz = B.pose.z + 0.5, ship = world(STAND.gate.x - 0.4, DECK, 0.5), pier = { x: STEP.x + 0.1, y: NETPIER.y, z: gz }, edge = { x: MID[0][0], y: MID[0][1], z: gz }, rail = { x: B.pose.x + 3.35, y: B.pose.y + DECK + 0.1, z: gz }, L = h.dir > 0 ? [h.a, edge, rail, ship] : [h.a, rail, edge, pier];
    const seg = [0, 1, 2].map((i) => Math.hypot(L[i + 1].x - L[i].x, L[i + 1].z - L[i].z) + 0.001), sum = seg[0] + seg[1] + seg[2]; if (!h.sized) { h.sized = 1; h.T = Math.max(0.8, sum / 2.3); } let d = k * sum, i = 0; while (i < 2 && d > seg[i]) d -= seg[i++]; const f = cl(d / seg[i]), a = L[i], b = L[i + 1];
    PU.x = lerp(a.x, b.x, f); PU.y = lerp(a.y, b.y, f); PU.z = lerp(a.z, b.z, f); if (Math.hypot(b.x - a.x, b.z - a.z) > 0.05) { const hd = Math.atan2(b.x - a.x, -(b.z - a.z)); PU.heading = h.h == null ? (h.h = hd) : (h.h += wrap(hd - h.h) * Math.min(1, dt * 9)); } PU.speed = 2.2; PU.run = 0; live.x = PU.x; live.y = PU.y; live.z = PU.z; live.heading = PU.heading; P().puppet(PU);
    if (k >= 1) { S.hop = null; S.h = wrap(PU.heading - B.pose.h); if (h.dir < 0) leave({ x: pier.x, z: pier.z, h: Math.PI / 2 }); if (h.done) h.done(); }
  }
  function leave(at) { if (!S.on) return; S.on = false; S.hop = null; S.shot = null; job(null); P().puppet(null); P().setAloft(null); P().cameraCut(null); P().setControlEnabled(true); if (at) P().teleport(at.x, at.z, at.h); }
  /** walk — מותר ללכת · fixed — עמדה קבועה (STAND) */
  function step(dt, walk) {
    if (!S.on) return; P().viewInto(S.view); if (S.hop) { hopStep(dt); if (S.on) camStep(dt); return; }
    const I = ctx.input; if (S.fixed) { const f = S.fixed, dx = f.x - S.x, dz = f.z - S.z, d = Math.hypot(dx, dz); if (d > 6) { S.x = f.x; S.z = f.z; } if (d > 0.05) { const v = Math.min(2.4, d * 5 + 0.2); S.x += (dx / d) * Math.min(d, v * dt); S.z += (dz / d) * Math.min(d, v * dt); S.speed = v; S.h += wrap(Math.atan2(dx, -dz) - S.h) * Math.min(1, dt * 8); } else { S.speed = 0; S.h += wrap(f.h - S.h) * Math.min(1, dt * 7); } S.run = 0; } else {
      const ax = walk ? I.axis('x') : 0, ay = walk ? I.axis('y') : 0, m = Math.min(1, Math.hypot(ax, ay)); if (m > 0.05) { const a = Math.atan2(ax, ay) + S.yaw - B.pose.h, run = I.down('boost'), v = (run ? 3.4 : 1.9) * m; S.h += wrap(a - S.h) * Math.min(1, dt * 10); const x0 = S.x, z0 = S.z, q = { x: S.x + Math.sin(a) * v * dt, z: S.z - Math.cos(a) * v * dt }; keepOn(q, B.gateOpen); S.x = q.x; S.z = q.z; S.speed = Math.min(v, Math.hypot(S.x - x0, S.z - z0) / Math.max(dt, 1e-4)); S.run = run ? 1 : 0; } else { S.speed = damp(S.speed, 0, 14, dt); if (S.speed < 0.05) S.speed = 0; } }
    S.y = damp(S.y, floorAt(S.x, S.z), 16, dt); body(dt); camStep(dt);
  }

  // ---------- המצלמה ----------
  const solid = (x, y, z) => { if (y < DECK + 0.1 && Math.abs(x) < 3.5 && Math.abs(z) < 12) return true; if (y < HOUSE.top + 0.25) for (const [x0, x1, z0, z1, hi] of BLOCK) if (hi && x > x0 - 0.12 && x < x1 + 0.12 && z > z0 - 0.12 && z < z1 + 0.12 && !(y > HOUSE.w0 + 0.1 && y < HOUSE.w1 - 0.1 && !S.inside)) return true; if (Math.abs(x) < HOUSE.x + 0.5 && z > HOUSE.z0 - 0.4 && z < HOUSE.z1 + 0.6 && y > HOUSE.top - 0.18 && y < HOUSE.top + 0.35) return true; return false; };
  function camStep(dt) {
    const t = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 62 }, p = B.pose;
    if (S.last == null) S.last = p.h; S.off += wrap(p.h - S.last); S.last = p.h; S.yaw = S.view.yaw + S.off;
    let cut = false;
    if (S.shot && !S.hop) { cut = S.shot(t, world, S.yaw, S.view) === 'cut' && S.cutId !== S.shot; if (cut) S.cutId = S.shot; } else {
      S.cutId = null; const w = S.hop ? PU : world(S.x, S.y, S.z), ch = cl(S.view.pitch, -0.95, 0.2), dir = [Math.sin(S.yaw), -Math.cos(S.yaw)]; S.inside = !S.hop && inHouse(S.x, S.z); let D = S.inside ? 2.3 : 4.6; const tx = w.x, ty = w.y + 1.5, tz = w.z;
      if (!S.hop) { const s = Math.sin(p.h), c = Math.cos(p.h); let ok = 0.35; for (let d = 0.35; d <= D; d += 0.15) { const X = tx - dir[0] * d * Math.cos(ch), Y = ty - Math.sin(ch) * d, Z = tz - dir[1] * d * Math.cos(ch), dx = X - p.x, dz = Z - p.z; if (solid(dx * c + dz * s, Y - p.y, -dx * s + dz * c)) break; ok = d; } S.dist = ok < S.dist ? ok : damp(S.dist, ok, 5, dt); D = S.dist; }
      t.x = tx - dir[0] * D * Math.cos(ch); t.y = Math.max(0.7, ty - Math.sin(ch) * D); t.z = tz - dir[1] * D * Math.cos(ch); t.lx = tx + dir[0] * 1.2; t.lz = tz + dir[1] * 1.2; t.ly = ty + Math.sin(ch) * 1.2; PU.visible = D > 0.75;
    }
    if (S.shot) PU.visible = true;
    if (S.first || cut) { Object.assign(C, t); const f = S.first; S.first = false; P().cameraCut({ ...C, duration: 1e9, then: 'hold', blend: f ? 0.7 : 0.45 }); return; }
    const vx = Math.sin(p.h) * p.v * dt, vz = -Math.cos(p.h) * p.v * dt; C.x += vx; C.z += vz; C.lx += vx; C.lz += vz; const k = S.shot ? 3.2 : 14; for (const q in t) C[q] = damp(C[q], t[q], k, dt);
    if (!P().cameraMove(C.x, C.y, C.z, C.lx, C.ly, C.lz, C.fov)) P().cameraCut({ ...C, duration: 1e9, then: 'hold', blend: 0.001 });
  }
  /** השחקן ליד הכבש, הולך אל הספינה */
  let far = 0; const wants = (dt) => { if (call('player', 'mode') !== 'foot' || call('player', 'puppetOn')) { far = 0; return false; } const p = P().position(), dx = p.x - (NETPIER.x - NETPIER.hw), dz = Math.abs(p.z - (B.pose.z + 0.5)); if (dx < 0.62 && dx > -1.2 && dz < 1.5 && Math.abs(p.y - NETPIER.y) < 1 && (ctx.input.axis('x') || ctx.input.axis('y')) && Math.sin(p.heading) < -0.35) far += dt; else far = 0; return far > 0.1; };
  const atGate = () => S.on && !S.hop && !S.fixed && S.x > 3.1 && S.z > GATE[0] && S.z < GATE[1];
  return { S, C, men, world, crewOn, crewOff, crewStep, setPost, say, job, work, board, ashore, leave, step, wants, atGate, STEP, line: (k) => lines.get('ftrawl.' + k), dispose() { if (S.on) leave(null); crewOff(); } };
}
