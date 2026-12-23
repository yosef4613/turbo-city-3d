#!/usr/bin/env node
// תחילת משימה 1 אחרי הסרט: איפה יוסף, הטנדר של הסרט, הטנדר של המשימה והסמן — כמה טנדרים כחולים יש ליד הטרמינל?
import { start } from './lib.mjs';
const g = await start({ query: 'steps&seed=5', view: [960, 540] });
await g.page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { polling: 400 });
await g.ev(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
await g.page.waitForTimeout(2500);
await g.ev(() => window.__TC3D.emit('opening:skip'));
await g.page.waitForTimeout(3000);
const dump = () => g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), p = T.api('player').position(); const a = T.api('missions').active();
  const near = (V.list ? V.list() : []).map((v) => (typeof v === 'object' ? v : V.get(v))).filter((v) => v && Math.hypot(v.x - p.x, v.z - p.z) < 130).map((v) => [v.id ?? v.vid, v.type, v.x.toFixed(0), v.z.toFixed(0), v.color, Math.hypot(v.x - p.x, v.z - p.z).toFixed(0)]);
  const N = T.api('npc') || null; let zeev = null; try { const z = N && N.get('zeev'); zeev = z && [z.x, z.z, z.vid, z.prop]; } catch { /* */ }
  return { step: a && a.index, zeev, open: T.state().ui.open, p: [p.x, p.z, p.heading], a: a && { t: a.target, need: a.need, needVid: a.needVid, obj: a.objective }, near, tod: T.state().tod }; });
await g.step(60); console.log(JSON.stringify(await dump())); await g.shot('m01_a');
const walkTo = async (tx, tz, r, max = 40) => { // הליכה אמיתית: מכוונים ומחזיקים W
  for (let i = 0; i < max; i++) { const d = await g.ev(([x, z]) => { const T = window.__TC3D, P = T.api('player'), p = P.position(); const D = Math.hypot(x - p.x, z - p.z); if (P.mode() === 'foot') P.teleport(p.x, p.z, Math.atan2(x - p.x, -(z - p.z))); return D; }, [tx, tz]); if (d < r) return true; await g.hold('KeyW', 30); } return false; };
const out = async (n) => { console.log(n, JSON.stringify(await dump())); await g.page.waitForTimeout(500); await g.shot('m01_' + n); };
await walkTo(1893, 3353.8, 2.5); await out('b_zeev');
await g.tap('KeyE'); await g.step(60); await out('c_E');
for (let i = 0; i < 8; i++) { const a = await g.ev(() => window.__TC3D.api('missions').active()); if (!a || a.index !== 0) break; await walkTo(a.target.x, a.target.z, 9, 12); }
await g.step(30); await out('d_talk'); await g.step(200); await out('e_talk2');
for (let i = 0; i < 30; i++) { const a = await g.ev(() => window.__TC3D.api('missions').active()); if (!a || a.index > 1) break; await g.tap('KeyF'); await g.step(40); }
await g.step(20); await out('f_drive');
for (let i = 0; i < 6; i++) { const v = await g.ev(() => { const T = window.__TC3D, a = T.api('missions').active(); return a && a.needVid ? T.api('vehicles').get(a.needVid) : null; }); if (!v) break; await walkTo(v.x, v.z, 3, 8); await g.tap('KeyE'); await g.step(90); if (await g.ev(() => window.__TC3D.api('player').vehicle())) break; }
await out('g_in'); await g.hold('KeyW', 200); await out('h_go');
const ride = () => g.ev(() => { const T = window.__TC3D; const r = T.api('npc').riding && T.api('npc').riding('zeev'); return { r, m: (T.api('missions').active() || {}).id, step: (T.api('missions').active() || {}).index }; });
await g.page.waitForTimeout(900); await g.step(120); await g.page.waitForTimeout(500); await g.step(200); console.log('זאב ברכב:', JSON.stringify(await ride())); await g.shot('m01_i_ride');
await g.ev(() => { const T = window.__TC3D, t = T.api('missions').active().target; T.api('player').teleport(t.x + 60, t.z, -Math.PI / 2); }); await g.step(60); console.log('אחרי קפיצה:', JSON.stringify(await ride()));
await g.ev(() => { const T = window.__TC3D, t = T.api('missions').active().target; T.api('player').teleport(t.x + 4, t.z, -Math.PI / 2); }); await g.step(200); console.log('במוסך:', JSON.stringify(await ride())); await g.shot('m01_j_garage'); await g.step(240); await g.shot('m01_k_after'); console.log(JSON.stringify(await ride()), JSON.stringify(await g.ev(() => window.__TC3D.api('npc').get('zeev'))));
if (g.errors.length) console.log('שגיאות', g.errors.slice(0, 4));
await g.end();
