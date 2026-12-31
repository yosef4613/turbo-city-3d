#!/usr/bin/env node
// דוכיפות וצבי יבשה בפארקים (r8-herd, src/systems/animals): קיימים, על הדשא, הדוכיפת עפה והצב נכנס לשריון ויוצא. --no-build [--shots=<תיקייה>]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), dir = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8); if (dir) fs.mkdirSync(dir, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.goto(server.url + '?test&rq=low&tod=11'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 90000 });
const E = (f, a) => page.evaluate(f, a);
const shot = async (n, a, r = 1.1, h = 0.45) => { if (!dir) return; await E(([q, r, h]) => { const T = __TC3D, R = T.api('render'), A = T.api('animals'), g = q.yaw + 0.9; A.setCull(false, q); R.setCameraOverride({ x: q.x + Math.sin(g) * r, y: q.y + h, z: q.z + Math.cos(g) * r, lx: q.x, ly: q.y + 0.1, lz: q.z, fov: 40 }); for (let i = 0; i < 4; i++) { T.engine.loop.step(1, false); T.render(); } }, [a, r, h]); await page.screenshot({ path: path.join(dir, n + '.png') }); await E(() => { __TC3D.api('render').setCameraOverride(null); __TC3D.api('animals').setCull(true); }); };
const S = await E(() => { const T = __TC3D, A = T.api('animals'), s = A.sites(); window.H = { T, A, P: T.api('player'), q: (n) => T.engine.loop.step(n, false) }; if (H.P.mode() === 'drive') H.P.exit(true); return { hoop: s.flocks.filter((f) => f.kind === 'hoopoe'), lawns: s.lawns }; });
ok('מקומות על הדשא: דוכיפות וצבים', S.hoop.length >= 2 && S.lawns.length >= 3, `${S.hoop.length} זוגות, ${S.lawns.length} מקומות לצב`);
const see = await E(({ hoop, lawns }) => { const o = { h: 0, t: 0, bad: 0, draws: 0 }; for (const q of hoop) { H.P.teleport(q.x + 22, q.z, 0); H.q(120); if (H.A.list('hoopoe').length >= 2) o.h++; } for (const q of lawns) { H.P.teleport(q.x + 18, q.z, 0); H.q(120); o.t += H.A.near(q.x, q.z, 5).some((a) => a.kind === 'tortoise') ? 1 : 0; for (const k of ['road', 'door', 'water', 'wall']) o.bad += H.A.audit()[k].filter((a) => /tortoise|hoopoe/.test(a.kind)).length; } H.T.render(); o.draws = H.A.snapshot().stats.draws; return o; }, S);
ok('רואים דוכיפות', see.h >= Math.min(2, S.hoop.length), JSON.stringify(see)); ok('רואים צבי יבשה', see.t >= Math.ceil(S.lawns.length * 0.6), `${see.t} מתוך ${S.lawns.length}`); ok('אף אחת לא על כביש, במים או מול דלת', see.bad === 0); ok('עד 6 מינים בתמונה', see.draws <= 6, String(see.draws));
// הצב
const t0 = await E(({ lawns }) => { for (const q of lawns) { H.P.teleport(q.x + 12, q.z, 0); H.q(150); const a = H.A.near(q.x, q.z, 6).find((b) => b.kind === 'tortoise'); if (a) return a; } return null; }, S); await shot('tortoise', t0, 0.62, 0.34);
const t1 = await E((t) => { const g = () => H.A.list('tortoise').find((a) => a.id === t.id), m = () => g().hidden; const a = m(); H.P.teleport(t.x + 1.4, t.z, 0); H.T.input.clear(); H.T.input.set && H.T.input.set({ w: 1 }); let hid = 0; for (let i = 0; i < 20; i++) { const p = g(); H.P.teleport(p.x + 1.5 - i * 0.02, p.z, 0); H.q(3); hid = Math.max(hid, m()); } const c = g(); H.P.teleport(c.x + 9, c.z, 0); H.q(20); return { a, hid, at: c }; }, t0);
ok('מתקרבים: הצב נכנס לשריון', t1.a < 0.3 && t1.hid > 0.8, `${t1.a.toFixed(2)} → ${t1.hid.toFixed(2)}`); await shot('tortoise_in', t1.at, 0.62, 0.34);
ok('מתרחקים: הוא יוצא', await E((id) => { H.q(420); return H.A.list('tortoise').find((a) => a.id === id).hidden < 0.3; }, t0.id));
// הדוכיפת
const b = await E(({ hoop }) => { const q = hoop[0]; H.P.teleport(q.x + 14, q.z, 0); H.q(200); const l = H.A.list('hoopoe').filter((a) => a.state === 'ground'); return l[0] || null; }, S); ok('דוכיפת עומדת על הדשא', !!b); if (b) { await shot('hoopoe', b, 0.75, 0.3); const f = await E((id) => { const g = () => H.A.list('hoopoe').find((a) => a.id === id), a = g(); H.P.teleport(a.x + 1.5, a.z, 0); H.q(40); return g(); }, b.id); ok('מתקרבים: היא עפה', !!f && f.state === 'fly', f && f.state); if (f) await shot('hoopoe_fly', f, 1.4, 0.3); }
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
