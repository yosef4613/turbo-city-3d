// m23: התרופות בידיים על המזח באי — F שוב ושוב לא פותח דיג, ואפשר ללכת. אחרי המשימה F במזח שוב פותח.
// שימוש: node tests/missions/busy_hands.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, params: '&flow&nosave' }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const fish = () => h.ev(() => window.__TC3D.api('fishing').state().phase);
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); T.step(20); if (M.active()) M.abort(); M._doneForTest(Array.from({ length: 22 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); if (P.vehicle()) P.exit(true); P.teleport(551, 1796, 0); M.start('m23', { force: true, cut: true, from: 2 }); T.stepOnly(90); });
for (let k = 0; k < 12; k++) { const s = await h.status(); if (!s.a || s.a.phase === 'carry') break; if (/^F — /.test(s.a.objective)) await h.tap('action'); else if (s.a.target) await h.walkTo(s.a.target, { near: 1.2, max: 900 }); await h.step(60); }
const a = (await h.status()).a; ok('התרופות בידיים', !!a && a.phase === 'carry', a && a.phase + ' · ' + a.objective);
let opened = ''; const spot = (await h.status()).p;
for (const [dx, dz] of [[0, 0], [2, 0], [-3, 0], [0, 2], [0, -3]]) { await h.walkTo({ x: spot.x + dx, z: spot.z + dz }, { near: 0.8, max: 240, until: 'none', quiet: true }); for (let i = 0; i < 4; i++) { await h.tap('action'); await h.step(10); } const f = await fish(); if (f !== 'idle') opened = f; }
ok('F שוב ושוב — לא נפתח דיג', !opened, opened);
const p0 = (await h.status()).p, t = (await h.status()).a.target; await h.walkTo(t, { near: 2, max: 60 * 40 }); const p1 = (await h.status()).p; ok('ממשיכים אל המרפאה', Math.hypot(p1.x - t.x, p1.z - t.z) < Math.hypot(p0.x - t.x, p0.z - t.z) - 15);
// טלפון פתוח: ההנחיה "F — …" של המשימה יורדת (F בוחר בטלפון), וחוזרת כשסוגרים
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); M.abort(); T.api('player').teleport(551, 1796, 0); M.start('m23', { force: true, cut: true, from: 2 }); T.stepOnly(90); });
const pr = () => h.ev(() => { const q = document.querySelector('.actprompt.on'); return q ? q.textContent : ''; });
for (let k = 0; k < 10 && !/^F — /.test(((await h.status()).a || {}).objective || ''); k++) { const q = (await h.status()).a; if (q && q.target) await h.walkTo(q.target, { near: 1.2, max: 900 }); await h.step(60); }
await h.real(1); const v0 = await pr(); await h.tap('phone'); await h.real(1); const open = (await h.status()).ui, v1 = await pr(); await h.tap('phone'); await h.real(1); if ((await h.status()).ui) { await h.tap('phone'); await h.real(1); } const v2 = await pr();
ok('הנחיית F יורדת כשהטלפון פתוח, וחוזרת', !!v0 && open && !v1 && !!v2, JSON.stringify([v0, open, v1, v2]));
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
