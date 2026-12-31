#!/usr/bin/env node
// בכל סוג של קומה (שני בניינים לכל סוג): מגיעים ברגל מהמעלית לכל חדר ולכל פעולה, בלי להיתקע ברהיט.
//   TC3D_DIST=<בנייה> node tests/city/up_reach.mjs [מבנה…]     (עם שמות של מבנים, למשל airhotel plant — בודק אותם, בקומת הכניסה, במקום הקומות)
import { open } from './places23_lib.mjs';
const { ok, ev, done } = await open(); await ev(() => window.__H.T.api('traffic').setDensity(0));
const L = await ev(() => { const RM = window.__H.RM, o = {}; for (const p of RM.places()) { if (!/^lobby_/.test(p.id)) continue; for (const f of RM.lobby(+p.id.slice(6)).floors()) (o[f.kind] ||= []).push(f.id); } return o; });
const only = process.argv.slice(2), todo = only.length ? only.map((id) => ['room', id]) : Object.keys(L).flatMap((k) => [L[k][0], L[k][Math.floor(L[k].length / 2)]].map((id) => [k, id]));
for (const [k, id] of todo) {
  const r = await ev(async (id) => {
    const H = window.__H, RM = H.RM; if (/^up_/.test(id)) RM.ride(id, {}); else { if (RM.state() !== 'out') { RM.exit(); H.T.step(20); } RM.enter(id, { force: true }); } for (let i = 0; i < 1500 && !(RM.state() === 'in' && RM.building() === id); i++) await new Promise((r) => setTimeout(r, 10)); H.s(5); const p0 = RM.pos(), W = RM.R().walker, bad = [];
    const go = (x, z) => { RM.walkTo(p0.x, p0.z, 0, 0); return RM.path(x, z); };
    for (const rm of RM.plan()[0].rooms) if (!go((rm.x0 + rm.x1) / 2, (rm.z0 + rm.z1) / 2) && !go(rm.x0 + 1.2, -3)) bad.push('חדר ' + rm.id);
    for (const a of RM.actions()) { if (a.storey) continue; let good = false; for (let i = 0; i < 40 && !good; i++) { const t = i * 2.4, d = a.r * 0.9 * Math.sqrt(i / 40), x = a.x + Math.cos(t) * d, z = a.z + Math.sin(t) * d, q = W.roomAt(x, z, 0); if (!q || (a.room && q.id !== a.room) || W.blocked(x, z, 0, 0.3)) continue; const P = go(x, z); if (P && P.length) { const e = P[P.length - 1]; good = Math.hypot(e[0] - x, e[1] - z) < 0.6; } } if (!good) bad.push(a.id); }
    return { bad, start: !W.blocked(p0.x, p0.z, 0, 0.3), n: RM.actions().length };
  }, id); ok(`${k} ${id}`, r.start && !r.bad.length, r);
}
await done();
