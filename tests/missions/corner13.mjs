// הפינה הצרה של m13 (1523,1698): האם אדם יכול להיתפס שם, ומה המשחק אומר. שימוש: node tests/missions/corner13.mjs --dist=<בנייה>
import { open } from './probe_lib.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await open(opt('dist', process.env.TC3D_DIST || 'dist'));
const r = await h.ev(async () => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), I = T.input, C = T.api('city'), M = T.api('missions'), out = { free: [], cases: [] };
  if (P.vehicle()) { P.exit(); T.step(90); } if (M.active()) M.abort(); T.api('traffic').setDensity(0);
  const X = 1523, Z = 1698; P.teleport(X, Z + 4, 0); T.step(30); const y = T.api('world').heightAt(X, Z) + 0.8;
  for (let a = 0; a < 360; a += 15) { const d = { x: Math.sin(a * Math.PI / 180), y: 0, z: -Math.cos(a * Math.PI / 180) }; const q = C.raycast({ x: X, y, z: Z }, d, 40); out.free.push([a, q ? Math.round((q.distance ?? q.dist ?? q.t ?? q) * 10) / 10 : 40]); }
  const hint = () => { const e = document.querySelector('.tcr-hint'); return e && e.classList.contains('on') ? e.textContent : ''; };
  const all = ['up', 'down', 'left', 'right'], keys = (...k) => { for (const q of all) k.includes(q) ? I.hold(q) : I.release(q); };
  const vid = V.spawn('sedan', { x: X, z: Z, heading: 0 }, { driver: 'none' }); T.step(10); P.enter(vid, true); T.step(60); out.mode = T.state().player.state;
  for (const deg of [0, 45, 90, 135, 180, 225, 270, 315]) {
    V.teleport(vid, { x: X, z: Z, heading: deg * Math.PI / 180 }); T.step(30); const a0 = V.get(vid);
    const c = { deg, at: [Math.round(a0.x), Math.round(a0.z)], hint: null, hintAt: null, auto: null };
    keys('up'); for (let t = 0; t < 60 * 14; t += 6) { T.step(6); const x = hint(); if (x && !c.hint) { c.hint = x; c.hintAt = +(t / 60).toFixed(1); } }
    const b = V.get(vid); c.gas14 = Math.round(Math.hypot(b.x - a0.x, b.z - a0.z)); c.end = [Math.round(b.x), Math.round(b.z)];
    // אדם רגיל: אחורה 3 שנ' ישר, ואז קדימה עם הגה לכל צד
    V.teleport(vid, { x: X, z: Z, heading: deg * Math.PI / 180 }); T.step(30); let best = 0, far = 0;
    for (const s of ['left', 'right']) { V.teleport(vid, { x: X, z: Z, heading: deg * Math.PI / 180 }); T.step(20); for (let k = 0; k < 4; k++) { keys('down', s === 'left' ? 'right' : 'left'); T.step(110); keys('up', s); T.step(150); } const e = V.get(vid); far = Math.hypot(e.x - X, e.z - Z); best = Math.max(best, far); }
    c.wiggle = Math.round(best);
    V.teleport(vid, { x: X, z: Z, heading: deg * Math.PI / 180 }); T.step(20); keys(); const n0 = T.state().player.rescue?.count; I.hold('radio'); T.step(120); I.release('radio'); T.step(150); const g = V.get(vid); c.R = [Math.round(g.x), Math.round(g.z)];
    out.cases.push(c);
  }
  keys(); return out;
});
console.log(r.mode); console.log('מרחק לקיר לפי כיוון:', JSON.stringify(r.free)); for (const c of r.cases) console.log(JSON.stringify(c));
await h.close();
