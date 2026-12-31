#!/usr/bin/env node
// השחקן עומד בכביש ולא נוגע במקשים, וניידת סיור (לא מרדף) מגיעה מאחוריו ומולו: עוקפת או מחכה, ולא דוחפת. (r8-play: דחפה 4.5 מ' ליד הקניון.)
// דפדפן, כדקה: node tests/police/patrol_stand.mjs [--no-build] · TC3D_DIST=<בנייה>
import { start } from '../qa/world/lib.mjs';
const g = await start({ query: 'nosave&tod=11', view: [160, 90] }); let bad = 0, met = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
for (const [x, z, h, back, name] of [[2260, 1136, 1.5125, -24, 'ליד הקניון, מאחור'], [2260, 1136, 4.654, 24, 'ליד הקניון, ממול'], [2260, 1139, 1.5125, -24, 'ליד הקניון, מאחור, נתיב ימני'], [1893, 1480, -0.05, -24, 'מרכז העסקים, מאחור']]) {
  const r = await g.ev(([x, z, h, back]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), Q = () => T.state().police.list || [], R = T.api('render');
    R.setCameraOverride({ x, y: 3000, z, lx: x, ly: 6000, lz: z + 1, fov: 10 });
    try { T.api('traffic').setDensity(0); T.api('police').setEnabled(true); } catch { /* */ }
    if (!P.vehicle()) P.enter(V.spawn('sedan', { x, z, heading: h }, { driver: 'none' }), true);
    const id = P.vehicle(); V.teleport(id, { x, z, heading: h }); T.stepOnly(30);
    let u = null; for (let i = 0; i < 90 && !u; i++) { T.stepOnly(30); u = Q().find((q) => q.role === 'patrol') || null; }
    if (!u) return { none: Q().length };
    V.teleport(id, { x, z, heading: h }); T.stepOnly(10);
    const dir = back > 0 ? h - Math.PI : h; V.teleport(u.vid, { x: x - Math.sin(dir) * 13, z: z + Math.cos(dir) * 13, heading: dir });
    const a = P.position(), x0 = a.x, z0 = a.z; let m = 0, near = 99, passed = false;
    for (let i = 0; i < 130; i++) { T.stepOnly(12); const p = P.position(), v = V.get(u.vid); m = Math.max(m, Math.hypot(p.x - x0, p.z - z0)); if (!v) break; near = Math.min(near, Math.hypot(v.x - p.x, v.z - p.z)); if ((v.x - p.x) * Math.sin(dir) - (v.z - p.z) * Math.cos(dir) > 6) passed = true; }
    return { m: +m.toFixed(2), near: +near.toFixed(1), passed };
  }, [x, z, h, back]);
  if (r.near < 8) met++;
  ok(`${name}: הניידת לא דחפה`, r.m < 0.3, JSON.stringify(r));
}
ok(`הניידת באמת הגיעה עד השחקן (${met} מתוך 4)`, met >= 2);
await g.close?.(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
