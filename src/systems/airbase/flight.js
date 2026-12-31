// טיסת קרב (r9-base): טבעות מעל הצפון והגבעות, ואז מבנה: מוביל וכנף מצטרפים, ונשארים קרוב אליהם מעל העיר. בלי ירי.
// וגם: מבנה של שלושה מטוסים שממריא מהבסיס ועובר מעל העיר מדי פעם (flyover), גם כשהשחקן לא שם.
import * as THREE from 'three';
import { createRings } from '../air/rings.js';
import { RUNWAY, BASE } from '../../shared/airbase.js';

export const FLIGHT_MEDALS = [75, 95, 130]; // שניות מהטבעת הראשונה עד האחרונה
// x, z, מעל הקרקע
const PATH = [[2620, -60, 95], [3060, -330, 110], [2960, -760, 80], [2440, -930, 85], [1880, -800, 95], [1420, -480, 100], [980, -60, 130], [560, 520, 170], [640, 1150, 190], [1130, 1560, 260]];
const RAD = 30, HOLD = 25, NEAR = 85, TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LOOP = { x: 1950, z: 1650, r: 1180, y: 520 }; // המסלול של המבנה: סביב מרכז העיר, מעל המגדלים

export function createFlight({ ctx, call, A, H }) {
  const add = (o) => call('render', 'add', o), rem = (o) => { if (o && o.parent) o.parent.remove(o); }; let rings = null, ses = null, mates = null, t = 0; const cp = new THREE.Vector3(), root = new THREE.Group(); root.name = 'airbase-air';
  const actor = (num) => { const a = A('vehicles').air; return a.actor('plane_strike', { num, gear: 0, color: ['#65625a', '#6e6a5f', '#5a5b55'][num % 3] }); };
  function steps() { return PATH.map((p, i) => { const q = PATH[Math.max(0, i - 1)], n = PATH[Math.min(PATH.length - 1, i + 1)]; return { k: 'ring', x: p[0], z: p[1], y: Math.max(0, H(p[0], p[1])) + p[2], r: RAD, h: Math.atan2(n[0] - q[0], -(n[1] - q[1])) }; }); }
  const dropMates = () => { if (mates) for (const m of mates) m.a.dispose(); mates = null; };
  function stop() { if (rings) { rings.dispose(); rings = null; } dropMates(); ses = null; call('ui', 'removeMarker', 'airbase:ring'); }
  // ---------- המבנה שעובר מעל העיר ----------
  let show = null, wait = 150;
  const KEY = [[RUNWAY.x0 + 30, RUNWAY.z, 0], [1500, -35, 0], [1900, -35, 14], [2600, 60, 130], [3050, 620, 300], [2700, 1300, 420], [2050, 1750, 460], [1300, 2150, 430], [500, 2500, 420], [-500, 2900, 460]];
  const LEN = [0]; for (let i = 1; i < KEY.length; i++) LEN.push(LEN[i - 1] + Math.hypot(KEY[i][0] - KEY[i - 1][0], KEY[i][1] - KEY[i - 1][1]));
  const spl = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  function at(s, o) { let i = 1; while (i < LEN.length - 1 && LEN[i] < s) i++; const u = Math.max(0, Math.min(1, (s - LEN[i - 1]) / (LEN[i] - LEN[i - 1]))), a = KEY[Math.max(0, i - 2)], b = KEY[i - 1], c = KEY[i], d = KEY[Math.min(KEY.length - 1, i + 1)]; for (const [k, n] of [['x', 0], ['z', 1], ['y', 2]]) o[k] = spl(a[n], b[n], c[n], d[n], u); o.y = Math.max(0, o.y) + BASE.y + 0.05; return o; }
  const A1 = {}, A2 = {};
  function startShow() { const a = A('vehicles') && A('vehicles').air; if (!a || !a.actor || show) return false; show = { s: 0, v: 8, m: [0, 1, 2].map((i) => ({ a: actor([11, 14, 18][i]), off: i ? (i === 1 ? -1 : 1) * 17 : 0, back: i ? 24 : 0 })), snd: false }; return true; }
  function stepShow(dt, p) {
    if (!show) { wait -= dt; if (wait <= 0) { wait = 260 + 160 * Math.random(); if (!ses && call('render', 'isNight') !== true) startShow(); } return; }
    show.v = Math.min(190, show.v + (show.s < 900 ? 24 : 12) * dt); show.s += show.v * dt; const q = at(show.s, A1); if (!show.snd && Math.hypot(q.x - p.x, q.z - p.z) < 700) { show.snd = true; call('audio', 'play', 'whoosh', { volume: 0.9, rate: 0.5 }); } if (show.s > LEN[LEN.length - 1]) { for (const m of show.m) m.a.dispose(); show = null; }
  }
  function frameShow(dt, cam) {
    if (!show) return; const night = call('render', 'isNight') ? 1 : 0; for (const m of show.m) { const s = Math.max(0, show.s - m.back), q = at(s, A1), n = at(s + 12, A2), h = Math.atan2(n.x - q.x, -(n.z - q.z)), f = at(s + 60, {}), h2 = Math.atan2(f.x - n.x, -(f.z - n.z)), roll = Math.max(-1, Math.min(1, -wrap(h2 - h) * 3)), x = q.x + Math.cos(h) * m.off, z = q.z + Math.sin(h) * m.off; m.a.set({ x, y: q.y, z, h, pitch: Math.max(-0.3, Math.min(0.4, Math.atan2(n.y - q.y, 12))), roll, spool: 1, v: show.v, gear: 0, burn: true }, dt, { d: Math.hypot(x - cam.position.x, q.y - cam.position.y, z - cam.position.z), night, t, may: true }); }
  }
  return {
    root, ses: () => ses, busy: () => !!ses || !!show, show: () => show, startShow, flyoverAt: () => (show ? at(show.s, {}) : null), rings: () => (ses ? ses.steps : null), mates: () => mates,
    start(vid) { stop(); ses = { vid, phase: 'takeoff', i: 0, t: 0, steps: steps(), hold: 0, wait: 0 }; rings = createRings(add, rem); rings.show(ses.steps, 0); return true; }, stop,
    /** מחזיר אירוע: 'ring' | 'rings' | 'form' | 'quit' */
    step(dt, p) {
      t += dt; stepShow(dt, p); if (!ses) return null; const s = call('vehicles', 'air') === undefined ? A('vehicles').air.state(ses.vid) : null, a = s || (A('vehicles').air.state(ses.vid)); if (!a || a.destroyed || A('vehicles').air.current() !== ses.vid) { ses.wait += dt; if (ses.wait > (ses.phase === 'takeoff' ? 90 : 3)) { stop(); return 'quit'; } return null; } ses.wait = 0; ses.a = a;
      if (ses.phase === 'takeoff' && !a.ground) ses.phase = 'rings';
      if (ses.phase === 'rings' || ses.phase === 'takeoff') {
        if (ses.i > 0) ses.t += dt; const r = ses.steps[ses.i], dx = a.x - r.x, dz = a.z - r.z, side = dx * Math.sin(r.h) - dz * Math.cos(r.h), lat = Math.hypot(dx * Math.cos(r.h) + dz * Math.sin(r.h), a.y + 2 - r.y); const was = ses.side; ses.side = side;
        if (was != null && was < 0 && side >= 0 && lat < RAD * 1.25) { ses.i++; ses.side = null; call('audio', 'play', 'coin', { volume: 0.7 }); if (ses.i >= ses.steps.length) { ses.phase = 'form'; if (rings) { rings.dispose(); rings = null; } const h = a.heading, m = [0, 1]; mates = m.map((i) => ({ a: actor(i ? 14 : 11), x: a.x + Math.sin(h) * 260 + (i ? 60 : 0), z: a.z - Math.cos(h) * 260, y: a.y + 10, h, v: Math.max(120, a.kmh / 3.6), roll: 0, i })); return 'rings'; } return 'ring'; }
        if (was != null && was < 0 && side >= 0) { ses.miss = (ses.miss || 0) + 1; ses.side = null; }
      } else if (ses.phase === 'form') {
        const L = mates[0], ang = Math.atan2(L.x - LOOP.x, -(L.z - LOOP.z)), rr = Math.hypot(L.x - LOOP.x, L.z - LOOP.z), want = ang + Math.PI / 2 - Math.max(-0.9, Math.min(0.9, (LOOP.r - rr) / 500)) , d = Math.hypot(a.x - L.x, a.z - L.z), ahead = (a.x - L.x) * Math.sin(L.h) - (a.z - L.z) * Math.cos(L.h);
        const dh = Math.max(-0.3, Math.min(0.3, wrap(want - L.h))); L.h = wrap(L.h + dh * dt); L.roll += (-dh * 2.2 - L.roll) * Math.min(1, dt * 1.6); const vT = Math.max(95, Math.min(290, a.kmh / 3.6 + (ahead + 45) * 0.55)); L.v += Math.max(-26, Math.min(26, vT - L.v)) * dt; L.y += Math.max(-9, Math.min(9, LOOP.y - L.y)) * dt; L.x += Math.sin(L.h) * L.v * dt; L.z -= Math.cos(L.h) * L.v * dt;
        const M = mates[1], tx = L.x + Math.cos(L.h) * 24 - Math.sin(L.h) * 20, tz = L.z + Math.sin(L.h) * 24 + Math.cos(L.h) * 20, k = Math.min(1, dt * 1.8); M.x += (tx - M.x) * k + Math.sin(L.h) * L.v * dt * (1 - k); M.z += (tz - M.z) * k - Math.cos(L.h) * L.v * dt * (1 - k); M.y = L.y - 1; M.h = L.h; M.roll = L.roll; M.v = L.v;
        ses.d = Math.hypot(d, (a.y - L.y) * 0.8); ses.near = ses.d < NEAR; if (ses.near) ses.hold += dt; ses.ft = (ses.ft || 0) + dt; if (ses.hold >= HOLD) { ses.phase = 'done'; return 'form'; } if (ses.ft > 240) { ses.phase = 'done'; return 'formless'; }
      } return null;
    },
    hud() { if (!ses) return null; if (ses.phase === 'takeoff') return ['טיסת טבעות', 'להמריא', 'W עד הסוף · Shift לעלות']; if (ses.phase === 'rings') return ['טיסת טבעות', ses.t.toFixed(1), `טבעת ${ses.i + 1} מתוך ${ses.steps.length}`]; if (ses.phase === 'form') return ['טיסה במבנה', `${Math.min(HOLD, ses.hold).toFixed(0)} / ${HOLD}`, ses.near ? 'מצוין, להישאר ככה' : `להתקרב למוביל · ${Math.round(ses.d || 0)} מ׳`]; return null; },
    target() { if (!ses) return null; if (ses.phase === 'form' && mates) return { x: mates[0].x, y: mates[0].y, z: mates[0].z, label: 'המוביל' }; const r = ses.steps && ses.steps[ses.i]; return r && ses.phase !== 'done' ? { x: r.x, y: r.y, z: r.z, label: `טבעת ${ses.i + 1}` } : null; },
    frame(dt, cam) { if (rings && ses) rings.update(t, ses.i, dt); frameShow(dt, cam); if (mates) { const night = call('render', 'isNight') ? 1 : 0; cp.copy(cam.position); for (const m of mates) m.a.set({ x: m.x, y: m.y, z: m.z, h: m.h, pitch: 0.02, roll: m.roll, spool: 1, v: m.v, gear: 0, burn: m.v > 230 }, dt, { d: Math.hypot(m.x - cp.x, m.y - cp.y, m.z - cp.z), night, t }); } },
    dispose() { stop(); if (show) { for (const m of show.m) m.a.dispose(); show = null; } }, HOLD, TAU,
  };
}
