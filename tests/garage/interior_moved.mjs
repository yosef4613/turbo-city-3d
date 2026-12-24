// מי שהוזז החוצה בזמן שנכנס למוסך או כשהוא בפנים (מעבר בין משימות), או עלה על רכב — לא נשאר "בפנים".
// שימוש: node tests/garage/interior_moved.mjs <בנייה>
import { open } from '../missions/probe_lib.mjs';
const h = await open(process.argv[2] || 'dist'); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const st = () => h.ev(() => { const T = window.__TC3D, I = T.api('growth').interior(), P = T.api('player'), p = P.position(); T.step(6); return { s: I.state(), inside: I.inside(), ctl: P.controlEnabled(), x: Math.round(p.x), z: Math.round(p.z), veh: P.vehicle() }; });
const until = async (f, n = 60) => { let s; for (let i = 0; i < n; i++) { s = await st(); if (f(s)) return s; await wait(500); } return s; };
await h.ev(() => { const T = window.__TC3D, P = T.api('player'), M = T.api('missions'); if (M.active()) M.abort(); if (P.vehicle()) { P.exit(); T.step(90); } });
const away = () => h.ev(() => { const T = window.__TC3D, p = T.api('player').position(); T.api('player').teleport(p.x + 120, p.z + 60, 0); T.step(10); });
// א) רגיל: נכנסים ונשארים
await h.ev(() => { window.__TC3D.api('growth').interior().enter(); }); let s = await until((q) => q.inside); ok('כניסה רגילה: בפנים', s.inside, JSON.stringify(s));
for (let i = 0; i < 5; i++) { await wait(200); s = await st(); } ok('נשארים בפנים', s.inside, JSON.stringify(s));
// ב) הוזז החוצה כשהוא בפנים
await away(); s = await st(); s = await st(); ok('הוזז כשהוא בפנים: כבר לא בפנים, והשליטה חזרה', s.s === 'out' && s.ctl, JSON.stringify(s));
// ג) הוזז בזמן הכניסה
await h.ev(() => { window.__TC3D.api('growth').interior().enter(); }); await away(); await wait(2500); s = await until((q) => q.s === 'out', 30); ok('הוזז בזמן הכניסה: הכניסה מתבטלת', s.s === 'out' && s.ctl, JSON.stringify(s));
// ד) אפשר להיכנס שוב
await h.ev(() => { window.__TC3D.api('growth').interior().enter(); }); s = await until((q) => q.inside); ok('נכנסים שוב', s.inside, JSON.stringify(s));
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
