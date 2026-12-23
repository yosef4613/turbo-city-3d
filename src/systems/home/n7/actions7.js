// בית השכן (גרסה 7) — מה עושים בפנים:
//   E — פותח וסוגר את הארון, המגירה או המקרר שמולכם (interior7.js · createParts).
//   F — פינג־פונג מול מכונת כדורים (F כשהכדור מגיע — מחזירים אותו, והקצב עולה), טיפוס על הקיר (מחזיקים קדימה/אחורה), וישיבה בכורסאות הביצה ובסלון.
// frame(wst) משנה רק את מה שרואים (יוסף והמצלמה); ההולך עצמו נשאר במקומו, ולכן בסוף כל פעולה הוא עומד בדיוק איפה שהיה.
import * as THREE from 'three';
import { N7 } from './material7.js';

const NAME = { slide: 'את המגירה', UPFRIDGE: 'את המקרר', R: 'את המקרר', 'lift-in': 'את דלת התריס', BENCH: 'את הספסל' };
const PI = Math.PI;
// השולחן: 2.74×1.52 מ', גובה 0.76, הרשת ב-x = 2.195-
const TABLE = { x0: -3.565, x1: -0.825, z: -1.8, y: 0.775, net: -2.195 };
const SPOTS = [
  { id: 'pong', f: 0, x: -3.95, z: -1.8, r: 1.0, text: 'לשחק פינג־פונג', sub: 'F כשהכדור מגיע — להחזיר אותו' },
  { id: 'climb', f: 0, x: -5.35, z: -4.0, r: 1.15, text: 'לטפס על הקיר', sub: 'קדימה — לעלות · אחורה — לרדת' },
  { id: 'sit', f: 0, x: -1.0, z: 5.1, r: 1.25, at: [-0.72, 4.95, -PI / 2, 0.42], text: 'לשבת בסלון' },
  { id: 'sit', f: 1, x: -2.75, z: 8.36, r: 0.85, at: [-3.12, 8.36, PI / 2, 0.52], text: 'לשבת בכורסת הביצה' },
  { id: 'sit', f: 1, x: -0.75, z: 8.36, r: 0.85, at: [-0.38, 8.36, -PI / 2, 0.52], text: 'לשבת בכורסת הביצה' },
];

export function createActions7({ ctx, group, walker, parts, say }) {
  const M = parts.list.filter((p) => !p.w), input = ctx.input;
  const sfx = (id, v = 0.5) => { try { const A = ctx.api('audio'); if (A && A.play) A.play(id, { volume: v }); } catch { /* */ } };
  let cur = null, spot = null, on = null, ball = null;
  // מה מולי: קרוב, בכיוון המבט, ובגובה שמסתכלים אליו — וכל מה שבאותו טור. כל E פותח את הבא בטור; כשהכול פתוח — E סוגר את כולם
  let col = [];
  function look() {
    const s = walker.st, y0 = s.h > 1.45 ? 2.9 : 0, C = [];
    for (const p of M) {
      if ((p.f === 'ground' ? 2.9 : 0) !== y0) continue;
      const dx = p.c[0] - s.x, dz = p.c[2] - s.z, d = Math.hypot(dx, dz); if (d > 1.8) continue;
      const q0 = Math.atan2(dx, -dz) - s.yaw, a = Math.abs(Math.atan2(Math.sin(q0), Math.cos(q0))); if (a > 1.0 && d > 0.35) continue;
      C.push([d * 0.8 + a * 0.45 + Math.abs(p.c[1] + y0 - (s.h + 1.15 + Math.tan(s.pitch) * d)) * 0.35, p]);
    }
    C.sort((a, b) => a[0] - b[0]); col = [];
    if (!C.length || C[0][0] > 2.0) return null;
    const b = C[0][1]; col = C.map((c) => c[1]).filter((p) => Math.hypot(p.c[0] - b.c[0], p.c[2] - b.c[2]) < 0.55);
    return col.find((p) => !p.to) || b;
  }
  function near() { const s = walker.st, f = s.h > 2.6 ? 1 : s.h < 0.4 ? 0 : -1; let b = null, bd = 9; for (const p of SPOTS) if (p.f === f) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < p.r && d < bd) { bd = d; b = p; } } return b; }

  // ---------- פינג־פונג ----------
  function makeBall() { // אותו חומר כמו הבית: בלי תוכנית שיידר נוספת
    const g = new THREE.SphereGeometry(0.02, 10, 8), n = g.attributes.position.count, fill = (a) => { const o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) o.set(a, i * 4); return o; };
    g.setAttribute('aCol', new THREE.BufferAttribute(fill([255, 214, 150, 255]), 4, true)); g.setAttribute('aUv', new THREE.BufferAttribute(new Int16Array(n * 2), 2)); g.setAttribute('aS', new THREE.BufferAttribute(fill([0, 60, 0, 0]), 4)); g.setAttribute('aL', new THREE.BufferAttribute(fill([150, 90, 255, 0]), 4, true));
    ball = new THREE.Mesh(g, N7.mat); ball.name = 'n7-ball'; ball.castShadow = ball.receiveShadow = false; ball.userData.shadow = false; ball.userData.tcShadowSet = true; group.add(ball);
  }
  // t: 0..1 — מצד לצד, עם קפיצה אחת על השולחן ב-0.62
  function fly(dir, t, za, zb) {
    const a = dir > 0 ? TABLE.x1 + 0.1 : TABLE.x0 - 0.12, b = dir > 0 ? TABLE.x0 - 0.12 : TABLE.x1 + 0.1, k = 0.62, h0 = 0.2, y = t < k ? h0 * (1 - t / k) + 4 * 0.26 * (t / k) * (1 - t / k) : 4 * 0.2 * ((t - k) / (2 * (1 - k))) * (1 - (t - k) / (2 * (1 - k))) + 0.02;
    ball.position.set(a + (b - a) * t, TABLE.y + 0.02 + y, za + (zb - za) * t);
  }
  const rally = { t: 0, dir: 1, n: 0, T: 1, za: TABLE.z, zb: TABLE.z, bounced: false, swing: 0, seed: 1 };
  const aim = () => { rally.seed = (rally.seed * 16807) % 2147483647; return TABLE.z + ((rally.seed / 2147483647) - 0.5) * 0.9; };
  function serve() { Object.assign(rally, { t: 0, dir: 1, n: 0, T: 1.15, za: TABLE.z, zb: TABLE.z, bounced: false, swing: 0 }); }
  function pong(dt) {
    const r = rally; r.t += dt / r.T; r.swing = Math.max(0, r.swing - dt * 4);
    if (!r.bounced && r.t > 0.62) { r.bounced = true; sfx('click', 0.35); }
    if (r.dir > 0 && input.pressed('action')) {
      r.swing = 1;
      if (r.t > 0.8 && r.t < 1.14) { r.n++; r.dir = -1; r.t = 0; r.za = r.zb; r.zb = aim(); r.bounced = false; r.T = Math.max(0.55, 1.15 - r.n * 0.035); sfx('click', 0.7); }
    } else if (r.dir < 0 && r.t >= 1) { r.dir = 1; r.t = 0; r.za = r.zb; r.zb = aim(); r.bounced = false; sfx('click', 0.5); }
    if (r.dir > 0 && r.t > 1.14) { say(r.n ? `רצף של ${r.n}! F — עוד סיבוב` : 'הכדור עבר. לוחצים F כשהוא מגיע אליך', 'star', 2400); const n = r.n; serve(); r.t = -0.9; r.last = n; }
    fly(r.dir, Math.max(0, r.t), r.za, r.zb); ball.visible = r.t >= 0;
  }

  function start(p) { on = { p, t: 0, y: 0.2, id: p.id }; if (p.id === 'pong') { if (!ball) makeBall(); serve(); rally.t = -0.6; } }
  function stop() { if (ball) ball.visible = false; on = null; }

  return {
    // מחזיר true כשעסוקים בפעולה (ההולך לא זז)
    step(dt, fwd, turn) {
      if (on) {
        on.t += dt; cur = null;
        if (on.id === 'climb') { on.y = Math.max(0.2, Math.min(1.35, on.y + fwd * 0.55 * dt)); if (on.t > 0.3 && (input.pressed('action') || input.pressed('use') || turn || (fwd < 0 && on.y <= 0.2))) stop(); return true; }
        if (on.id === 'pong') { if (on.t > 0.3 && (fwd || input.pressed('use'))) { stop(); return true; } pong(dt); return true; }
        if (on.t > 0.3 && (fwd || turn || input.pressed('action') || input.pressed('use'))) stop();
        return true;
      }
      const h = walker.st.h; spot = near(); cur = h < 0.3 || h > 2.8 ? look() : null;
      if (spot && input.pressed('action')) { start(spot); return true; }
      if (cur && input.pressed('use')) { if (cur.to) for (const p of col) p.to = 0; else cur.to = 1; sfx('click', 0.3); }
      return false;
    },
    hint() {
      if (on) return on.id === 'pong' ? { id: 'pong' + rally.n + (rally.t < 0 ? 's' : ''), prompt: { keys: ['F'], text: rally.n ? 'להחזיר · רצף ' + rally.n : 'להחזיר את הכדור', sub: 'קדימה — לסיים', small: true } } : { id: 'on' + on.id, prompt: { keys: ['F'], text: on.id === 'climb' ? 'לרדת מהקיר' : 'לקום', sub: on.id === 'climb' ? on.p.sub : '', small: true } };
      if (spot && !(cur && cur.to)) return { id: 'sp' + SPOTS.indexOf(spot), prompt: { keys: ['F'], text: spot.text, sub: spot.sub || '', small: true } };
      return cur ? { id: 'mv' + cur.i + cur.to, prompt: { keys: ['E'], text: (cur.to ? 'לסגור ' : 'לפתוח ') + (NAME[cur.u] || NAME[cur.k] || 'את הארון'), small: true } } : null;
    },
    frame(w) {
      if (!on) return; const p = on.p, set = (x, z, yaw, y) => { w.x = x; w.z = z; w.yaw = yaw; w.y = y; w.eyeY = y + 1.62; w.speed = 0; w.run = 0; };
      if (on.id === 'climb') set(-6.24, -4.2 + Math.sin(on.y * 9) * 0.05, -PI / 2, on.y);
      else if (on.id === 'pong') { const z = rally.dir > 0 ? rally.zb : TABLE.z; on.z = (on.z ?? TABLE.z) + (z - (on.z ?? TABLE.z)) * 0.12; set(-3.98 + rally.swing * 0.1, on.z, PI / 2, 0.02); }
      else { set(p.at[0], p.at[1], p.at[2], p.f ? 2.92 : 0.02); w.seated = true; w.seatH = p.at[3]; w.seatBack = 0; w.eyeY = w.y + 1.2; }
    },
    dispose() { if (ball) { group.remove(ball); ball.geometry.dispose(); ball = null; } on = null; },
    debug: () => ({ cur: cur ? cur.i : null, col: cur ? col.map((p) => p.i) : [], n: M.length, spot: spot ? spot.id : null, on: on ? on.id : null, rally: rally.n, t: rally.t, dir: rally.dir, y: on ? on.y : 0 }),
  };
}
