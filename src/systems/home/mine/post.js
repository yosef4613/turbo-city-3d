// המשלוחים הביתה (r9-myhome): מה שקנית בחנויות מגיע במשאית. כשיוסף ליד הבית רואים אותה: עולה בשביל, השליח נושא ארגז אל הדלת ונוסע.
// כשהוא רחוק — הארגזים פשוט מחכים ליד הדלת. F פותח, ונכנסים להעמיד. הציור: רשת אחת בחומר של הבית מבחוץ, רק כשיש ארגזים.
import * as THREE from 'three';
import { createBuilder, K } from '../geom.js';
import { piece } from '../../../shared/furnish.js';

const READY = 0.7, NEAR = 130, LEN = 85, VAN = 'delivan', MAN = 'home-courier'; // READY — שעות משחק מהקנייה
const LOOK = { name: 'השליח', outfit: { top: 'vest', shirt: '#f1ead9', main: '#c8641e', trousers: '#2f3a48', trim: '#ffe2a8', shoes: '#2a2420' }, accessories: ['kippah'], beard: { style: 'short', color: '#5a4230' }, hair: { style: 'short', color: '#5a4230' }, height: 1.77 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), head = (dx, dz) => Math.atan2(dx, -dz);
// קו שבור → עיגול פינות (Chaikin) ונקודות לפי אורך
function smooth(P, n = 3) { for (let k = 0; k < n; k++) { const o = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], t = k ? 0.25 : Math.min(0.45, 5 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [b[0] - (b[0] - a[0]) * t, b[1] - (b[1] - a[1]) * t]); } o.push(P[P.length - 1]); P = o; } return P; }
function track(P0) { const P = smooth(P0), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = S[S.length - 1], at = (s) => { s = Math.max(0, Math.min(len, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = P[i - 1], b = P[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }; return { len, at, pose(s) { const a = at(s - 1.4), b = at(s + 1.4), c = at(s); return { x: c[0], z: c[1], h: head(b[0] - a[0], b[1] - a[1]) }; } }; }

export function createPost({ ctx, call, say, hint, sfx, nowH, mine }) {
  let L = null, boxes = null, shown = -1, key = '', T = 0, run = null, chk = 0, act = false;
  const at = () => { const d = L.door; return [d.x + (L.right ? 1.75 : -1.75), d.z + 0.05]; }; // ליד הדלת, מהצד (עולם)
  const waiting = () => mine.orders().filter((q) => q.s === 'door');

  // ---------- הארגזים ----------
  function draw(n) {
    if (boxes) { boxes.removeFromParent(); boxes.geometry.dispose(); boxes = null; } shown = n; if (!n || !L) return;
    const B = createBuilder(), S = [[0.95, 0.62, 0.6, 0, 0, 0, 0.06], [0.62, 0.48, 0.5, 0.86, 0, 0.1, -0.2], [0.6, 0.42, 0.46, -0.05, 0.62, 0.02, 0.24], [0.42, 0.3, 0.36, 0.84, 0.48, 0.08, 0.1]].slice(0, Math.min(4, n));
    for (const [w, h, d, x, y, z, a] of S) {
      B.at(x, y, z, a); B.box(w, h, d, 0, h / 2, 0, 0xc39a66, K.stone); B.box(w + 0.004, h + 0.004, 0.07, 0, h / 2, 0, 0xe6c48c, K.lacquer); B.box(0.17, 0.12, 0.004, w * 0.24, h * 0.62, d / 2 + 0.002, 0xfbf7ec, K.plain); B.box(0.12, 0.014, 0.005, w * 0.24, h * 0.66, d / 2 + 0.003, 0x3a3f44, K.plain); B.box(0.09, 0.014, 0.005, w * 0.24, h * 0.61, d / 2 + 0.003, 0x3a3f44, K.plain);
      for (const s of [-1, 1]) B.box(0.05, 0.09, 0.004, -w * 0.28 + s * 0.045, h * 0.3, d / 2 + 0.002, 0x7a5a34, K.plain); B.pop(); // חצים "הצד הזה למעלה"
    }
    boxes = new THREE.Mesh(B.build(), L.mat); boxes.name = 'home-boxes'; boxes.castShadow = false; boxes.receiveShadow = true; boxes.userData.shadow = false; boxes.userData.tcShadowSet = true; const p = at(), o = L.toW(0, 0); boxes.position.set(p[0] - o.x, L.ground(p[0] - o.x, p[1] - o.z), p[1] - o.z); L.group.add(boxes); boxes.updateMatrixWorld(true);
  }

  // ---------- המשאית ----------
  // הדרך: הכביש שלפני השער, השער, והשביל עד ליד המוסך; ובחזרה ברוורס
  function roadTo(gx, gz) {
    const w = call('world', 'data'), R = w && w.roads; if (!R || !R.edges) return null; let e0 = null, i0 = 0, bd = 1e9;
    for (const e of R.edges) { const P = e.pts; if (!P) continue; for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i][0] - gx, P[i][1] - gz); if (d < bd) { bd = d; e0 = e; i0 = i; } } } if (!e0 || bd > 60) return null;
    const P = e0.pts, take = (s) => { const o = []; let l = 0; for (let i = i0; i >= 0 && i < P.length && l < LEN; i += s) { if (o.length) l += Math.hypot(P[i][0] - o[o.length - 1][0], P[i][1] - o[o.length - 1][1]); o.push(P[i]); } return { o, l }; }, a = take(-1), b = take(1); return a.l > b.l ? { from: a.o, on: b.o } : { from: b.o, on: a.o };
  }
  function begin() {
    const D = L.drive, g = L.toW(D.x0 - 5.6, (D.z0 + D.z1) / 2), R = roadTo(g.x, g.z); if (!R || R.from.length < 2) return false; const far = R.from.filter((p) => Math.hypot(p[0] - g.x, p[1] - g.z) > 7).reverse(), beyond = R.on.filter((p) => Math.hypot(p[0] - g.x, p[1] - g.z) > 7)[0] || [2 * g.x - far[far.length - 1][0], 2 * g.z - far[far.length - 1][1]];
    const bl = Math.hypot(beyond[0] - g.x, beyond[1] - g.z) || 1, away = [g.x + ((beyond[0] - g.x) / bl) * 11, g.z + ((beyond[1] - g.z) / bl) * 11], m = (x, z) => { const q = L.toW(x, z); return [q.x, q.z]; }, zc = (D.z0 + D.z1) / 2, dr = [m(D.x0 + 2, zc), m(-30, 0.4), m(-13.5, 0.4)];
    const go = track([...far, [g.x, g.z], ...dr]), out = track([...dr.slice().reverse(), [g.x, g.z], away]), off = track([away, [g.x, g.z], ...far.slice().reverse()]);
    const p0 = go.pose(0), P = call('player', 'position'); if (P && Math.hypot(P.x - p0.x, P.z - p0.z) < 25) return false; // לא להופיע מול העיניים
    const vid = call('vehicles', 'spawn', VAN, { x: p0.x, z: p0.z, heading: p0.h }, { driver: 'none', color: '#f2eee4' }); if (!vid) return false;
    let stop = go.len; const N = call('vehicles', 'nearest', dr[2][0], dr[2][1], 9); void N; for (let s = go.len - 40; s <= go.len; s += 2) { const q = go.at(s), v = call('vehicles', 'nearest', q[0], q[1], 2.6); if (v && v !== vid) { stop = Math.max(go.len - 46, s - 8); break; } }
    run = { vid, ph: 'in', s: 0, v: 7, go, out, off, stop, t: 0, man: null, box: null, n: 0 }; ctx.emit('home:truck', { vid }); return true;
  }
  function boxInHand() { const B = createBuilder(); B.box(0.44, 0.34, 0.36, 0, 0, 0, 0xc39a66, K.stone); B.box(0.444, 0.344, 0.05, 0, 0, 0, 0xe6c48c, K.lacquer); const m = new THREE.Mesh(B.build(), L.mat); m.name = 'home-box-hand'; m.userData.shadow = false; m.userData.tcShadowSet = true; L.group.add(m); return m; }
  function walkMan(to, dt, sp = 1.5) { const m = run.man, dx = to[0] - m.x, dz = to[1] - m.z, d = Math.hypot(dx, dz); if (d < 0.12) { m.walk = 0; return true; } const h = head(dx, dz); m.h += wrap(h - m.h) * Math.min(1, dt * 7); m.x += (dx / d) * Math.min(d, sp * dt); m.z += (dz / d) * Math.min(d, sp * dt); m.walk = 1; return false; }
  function arrive() { let n = 0; for (const q of mine.orders()) if (q.s === 'way' && nowH() - (q.t || 0) >= READY) { q.s = 'door'; n++; } mine.touch(); return n; }
  function drive(dt) {
    const r = run, P = call('player', 'position'); r.t += dt; if (!call('vehicles', 'get', r.vid)) { finish(); return; }
    const move = (tr, end, vmax, back = false) => {
      const left = end - r.s, want = Math.min(vmax, Math.sqrt(Math.max(0, 2 * 2.2 * left)) + 0.15), q = tr.pose(r.s), f = tr.pose(Math.min(end, r.s + 5)); const wait = P && Math.hypot(P.x - f.x, P.z - f.z) < 3.4; r.v += Math.max(-7 * dt, Math.min(2.6 * dt, (wait ? 0 : want) - r.v)); if (r.v < 0) r.v = 0; r.s = Math.min(end, r.s + r.v * dt); const h = back ? wrap(q.h + Math.PI) : q.h; r.h = r.h == null ? h : r.h + wrap(h - r.h) * Math.min(1, dt * 6); const c = tr.pose(r.s); call('vehicles', 'carry', r.vid, { x: c.x, z: c.z, heading: r.h, speed: back ? -r.v : r.v }, dt); r.at = c; return left < 0.12;
    };
    if (r.ph === 'in') { if (move(r.go, r.stop, r.s > r.go.len - 42 ? 4.2 : 9)) { r.ph = 'drop'; r.t = 0; sfx('doorOpen', 0.4); const side = [r.at.x + Math.cos(r.h) * 1.5, r.at.z + Math.sin(r.h) * 1.5]; r.man = { x: side[0], z: side[1], h: r.h, walk: 0, home: side }; call('npc', 'spawn', MAN, { x: side[0], z: side[1], heading: r.h, look: LOOK }); call('npc', 'follow', MAN, () => (run && run.man ? { x: run.man.x, z: run.man.z, heading: run.man.h, state: run.man.walk ? 'walk' : 'stand', speed: 1.5 } : null)); r.box = boxInHand(); } return; }
    if (r.ph === 'drop') { const a = at(), d = L.door, way = [[a[0] + (a[0] - d.x) * 0.2, d.z + 1.15]]; if (walkMan(way[0], dt)) { r.ph = 'put'; r.t = 0; sfx('place', 0.7); } }
    else if (r.ph === 'put') { const a = at(); r.man.h += wrap(head(a[0] - r.man.x, a[1] - r.man.z) - r.man.h) * Math.min(1, dt * 7); if (r.t > 0.55 && r.box) { r.box.removeFromParent(); r.box.geometry.dispose(); r.box = null; arrive(); draw(waiting().length); say('המשלוח הגיע. הארגזים ליד הדלת', 'home', 4200); call('npc', 'wave', MAN); } if (r.t > 1.7) { r.ph = 'back'; } }
    else if (r.ph === 'back') { if (walkMan(r.man.home, dt, 1.7)) { call('npc', 'despawn', MAN); r.man = null; r.ph = 'out'; r.s = Math.max(0, r.go.len - r.stop); r.v = 0; sfx('doorOpen', 0.35); } }
    else if (r.ph === 'out') { if (move(r.out, r.out.len, 3.4, true)) { r.ph = 'off'; r.s = 0; r.v = 0; } } else if (r.ph === 'off') { if (move(r.off, r.off.len, 10) || (P && Math.hypot(P.x - r.at.x, P.z - r.at.z) > 170)) finish(); }
    if (r.box && r.man) { const o = L.toW(0, 0), m = r.man; r.box.position.set(m.x - o.x + Math.sin(m.h) * 0.36, L.ground(m.x - o.x, m.z - o.z) + 1.08, m.z - o.z - Math.cos(m.h) * 0.36); r.box.rotation.y = -m.h; }
  }
  function finish() { const r = run; run = null; if (!r) return; if (r.man) call('npc', 'despawn', MAN); if (r.box) { r.box.removeFromParent(); r.box.geometry.dispose(); } call('vehicles', 'despawn', r.vid); if (r.ph === 'in' || r.ph === 'drop') arrive(); }

  return {
    attach(o) { L = o; shown = -1; if (boxes) { boxes.removeFromParent(); boxes.geometry.dispose(); boxes = null; } },
    /** בכל צעד. inside — יוסף בבית */
    tick(dt, inside) {
      if (!L) return; T += dt; if (run) drive(dt); if ((chk -= dt) > 0) return; chk = 0.6; act = !!call('missions', 'active');
      const due = mine.orders().some((q) => q.s === 'way' && nowH() - (q.t || 0) >= READY), P = call('player', 'position'); if (!P) return; const d = Math.hypot(P.x - L.door.x, P.z - L.door.z);
      if (due && !run) { if (d > NEAR + 40 && !inside) arrive(); else if (inside || act) { if (inside && arrive()) { sfx('ding', 0.6); say('צלצול בדלת: המשלוח שלך ליד הכניסה', 'home', 4200); } } else if (d < NEAR && !begin()) arrive(); }
      if (run && d > 260) finish(); const n = d < 90 ? waiting().length : 0; if (n !== shown) draw(n);
    },
    /** יוסף בחוץ. true — ההנחיה שלנו על המסך */
    step(p, foot, input) {
      const n = L && boxes && foot && !act ? waiting().length : 0, a = n ? at() : null, on = n && Math.hypot(p.x - a[0], p.z - a[1]) < 1.9 && call('player', 'controlEnabled') !== false, k = on ? 'box' + n : ''; if (k !== key) { key = k; hint(on ? { keys: ['F'], text: n === 1 ? 'לפתוח: ' + piece(waiting()[0].p).name : `לפתוח ${n} ארגזים`, sub: 'נכנסים ומעמידים' } : null); }
      if (on && input.pressed('action')) { key = ''; hint(null); mine.unbox(); draw(0); sfx('place', 0.6); L.enter(); } return !!on;
    },
    stop() { finish(); if (key) { key = ''; hint(null); } }, info: () => ({ run: run ? run.ph : null, at: run && run.at ? [run.at.x, run.at.z] : null, boxes: shown }), dispose() { finish(); draw(0); },
  };
}
