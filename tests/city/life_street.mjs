#!/usr/bin/env node
// אנשי הרחוב הקבועים (r8-life, src/systems/life/street.js): בית קפה, דוכן, חנות שנפתחת ונסגרת, בחורים, אבא וילד, שליח; ואף אחד לא נדרס.
// שימוש: TC3D_DIST=<בנייה> node tests/city/life_street.mjs --no-build [--shots <תיקייה>] [--q low|medium] [--car — רק בדיקת הרכב]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), SHOTS = arg('--shots', null), Q = arg('--q', 'low'); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 480, height: 270 }, page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 }); page.setDefaultTimeout(600000);
const errors = []; page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 500)); });
await page.goto(`${server.url}?test&rq=${Q}&tod=11`); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 600000 });
await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'); T.api('life').setGap(9999); if (P.mode() !== 'foot') { P.exit(); T.stepOnly(120); }
  // מתייצבים d מ' מהמקום, הגב אליו (כדי שלא יהיה מול העיניים כשנוצרים)
  window.at = async (q, d = 14, sec = 3) => { const w = T.api('peds').sidewalk(q.x, q.z, 14) || { ox: 0, oz: 1, tx: 1, tz: 0 }; const x = q.x + w.tx * d, z = q.z + w.tz * d; P.teleport(x, z, Math.atan2(w.tx, -w.tz)); P.view(Math.atan2(w.tx, -w.tz), -0.1); for (let i = 0; i < sec; i++) { T.stepOnly(56); T.step(2); await new Promise((r) => setTimeout(r, 0)); } };
  window.cam = (q, o = {}) => { const w = T.api('peds').sidewalk(q.x, q.z, 14) || { ox: 0, oz: 1, tx: 1, tz: 0 }, d = o.d || 5, s = o.s ?? 0.5, y = (q.y ?? T.api('world').heightAt(q.x, q.z)) + 0.1; T.api('peds').setCull(false); T.api('render').setCameraOverride({ x: q.x - w.ox * d + w.tx * d * s, y: y + (o.up || 1.75), z: q.z - w.oz * d + w.tz * d * s, lx: q.x, ly: y + 1.0, lz: q.z, fov: o.fov || 50 }); };
  window.uncam = () => { T.api('render').setCameraOverride(null); T.api('peds').setCull(true); };
});
const shot = async (name, q, o) => { if (!SHOTS || !q) return; await page.setViewportSize({ width: 1280, height: 720 }); await page.evaluate(([q, o]) => { window.cam(q, o); window.__TC3D.step(1); window.__TC3D.step(1); for (const c of document.querySelector('#app').children) if (c.id !== 'game') c.style.visibility = 'hidden'; }, [q, o || {}]); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 86 }); await page.evaluate(() => { window.uncam(); for (const c of document.querySelector('#app').children) c.style.visibility = ''; }); await page.setViewportSize(SMALL); };
const E = (f, a) => page.evaluate(f, a), T0 = await E(() => window.__TC3D.api('life').street()); ok('המקומות נמצאו', T0 && T0.sites.shop > 20 && T0.sites.cafe > 5 && T0.sites.stall > 5 && T0.sites.talk > 10, JSON.stringify(T0 && T0.sites));
/** הולכים למקומות מהסוג הזה עד שאחד מהם פעיל */
async function find(kind, tod, tries = 9) { return E(async ([kind, tod, tries]) => { const T = window.__TC3D, L = T.api('life'); T.setTime(tod); for (let i = 0; i < tries; i++) { const s = L.site(kind, i * 7 + 2); if (!s) return null; await window.at(s, 14, 2); const g = L.groups().filter((g) => g.kind === kind).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; if (g) return { ...g, y: s.y }; } return null; }, [kind, tod, tries]); }
if (!process.argv.includes('--car')) {
for (const [kind, tod, name, o] of [['cafe', 12, 'יושבים בבית קפה', { d: 4.2, up: 1.6 }], ['stall', 11, 'מוכר בדוכן', { d: 5 }], ['talk', 17, 'בחורים מדברים', { d: 4 }], ['shop', 13, 'בעל חנות ליד הדלת', { d: 6 }]]) { const g = await find(kind, tod); ok(name, !!g, g ? `${g.n} אנשים, ${g.name || ''} ${g.phase || ''}` : ''); await shot('street_' + kind, g, o); }
// חנות: פתיחה בבוקר, סגירה בערב
const day = await E(async () => {
  const T = window.__TC3D, L = T.api('life'), shops = []; for (let i = 0; i < 60; i++) { const s = L.site('shop', i); if (s && s.goods.length > 1 && s.q < 0.8) shops.push(s); } const s = shops.sort((a, b) => b.goods.length - a.goods.length)[0]; if (!s) return null;
  const oh = 7.4 + s.q * 1.1; T.setTime(oh - 0.24); await window.at(s, 16, 2); const shut = !!s.tucked, a0 = L.groups().find((g) => g.kind === 'shop' && Math.hypot(g.x - s.x, g.z - s.z) < 1); let n = 0, ph = new Set(); while (n < 70) { T.stepOnly(30); n++; const g = L.groups().find((g) => g.kind === 'shop' && Math.hypot(g.x - s.x, g.z - s.z) < 1); if (g) ph.add(g.phase); if (g && g.phase === 'day') break; }
  return { shut, came: !!a0, ph: [...ph], open: !s.tucked, sec: n / 2, x: s.x, z: s.z, q: s.q, ty: s.ty, goods: s.goods.length, name: s.name };
});
ok('חנות נפתחת בבוקר: מגיע, מוציא את הסחורה, ופתוח', day && day.shut && day.came && day.open && day.ph.includes('open'), JSON.stringify(day));
if (day) { await shot('shop_open', day, { d: 7 }); const c = await E(async (day) => { const T = window.__TC3D, L = T.api('life'); T.setTime((/^(1|2|9|19)$/.test('' + day.ty) ? 21.3 : 19.2) + day.q * 0.9 - 0.06); await window.at(day, 16, 2); const ph = new Set(), c0 = L.street().closed; let n = 0; while (n < 110) { T.stepOnly(30); n++; const g = L.groups().find((g) => g.kind === 'shop' && Math.hypot(g.x - day.x, g.z - day.z) < 1); if (g) ph.add(g.phase); else if (n > 10) break; } return { ph: [...ph], closed: L.street().closed - c0, sec: n / 2 }; }, day); ok('ובערב מכניס, נועל והולך', c.closed > 0 && c.ph.includes('close'), JSON.stringify(c)); await shot('shop_closed', day, { d: 7 }); }
// אבא וילד, שליח
const mv = await E(async () => { const T = window.__TC3D, L = T.api('life'), out = {}; T.setTime(12); for (let i = 0; i < 6 && !(out.bike && out.family); i++) { await window.at(L.site('shop', i * 11), 10, 6); for (const g of L.groups()) if (g.kind === 'bike' || g.kind === 'family') { const p0 = { x: g.x, z: g.z }; T.stepOnly(90); const h = L.groups().find((q) => q.kind === g.kind); if (h) out[g.kind] = { ...h, moved: +Math.hypot(h.x - p0.x, h.z - p0.z).toFixed(1) }; } } return out; });
ok('שליח על אופניים נוסע', mv.bike && mv.bike.moved > 1, JSON.stringify(mv.bike)); ok('אבא וילד הולכים יחד', mv.family && mv.family.moved > 0.4, JSON.stringify(mv.family));
if (mv.bike) { const g = await E(() => { const g = window.__TC3D.api('life').groups().find((q) => q.kind === 'bike'); return g || null; }); await shot('street_bike', g, { d: 4.5, up: 1.5 }); } if (mv.family) { const g = await E(() => window.__TC3D.api('life').groups().find((q) => q.kind === 'family') || null); await shot('street_family', g, { d: 4, up: 1.5 }); }
}
// לא נדרסים: רכב של השחקן נוסע דרך שולחן קפה
const safe = await E(async () => { const T = window.__TC3D, L = T.api('life'), P = T.api('player'), V = T.api('vehicles'); T.setTime(12); let g = null; for (let i = 0; i < 9 && !g; i++) { const s = L.site('cafe', i * 5); await window.at(s, 14, 2); g = L.groups().find((q) => q.kind === 'cafe'); } if (!g) return null; const w = T.api('peds').sidewalk(g.x, g.z, 14), v = V.spawn('sedan', { x: g.x - w.tx * 12, z: g.z - w.tz * 12, heading: Math.atan2(w.tx, -w.tz) }, { driver: 'none' }); P.enter(v); T.stepOnly(200); let min = 99, hit = 0, car = 99, jumped = 0; for (let k = 0; k < 90; k++) { T.input.hold('up'); T.stepOnly(2); const c = V.get(v); car = Math.min(car, Math.hypot(c.x - g.x, c.z - g.z)); for (const a of L.actors()) { if (a.pose === 2) jumped++; const dx = a.x - c.x, dz = a.z - c.z, fx = Math.sin(c.heading), fz = -Math.cos(c.heading), al = Math.abs(dx * fx + dz * fz), la = Math.abs(-dx * fz + dz * fx); if (Math.abs(c.speed) > 1.5 && al < 2.3 && la < 0.9) hit++; if (al < 2.4) min = Math.min(min, la); } } T.input.clear(); T.input.hold('handbrake'); T.stepOnly(120); T.input.clear(); P.exit(); T.stepOnly(60); return { hit, min: +min.toFixed(2), car: +car.toFixed(1), jumped }; });
ok('רכב עולה על המדרכה: קופצים הצידה ואף אחד לא נדרס', safe && safe.hit === 0 && safe.jumped > 0, JSON.stringify(safe));
const night = await E(async () => { const T = window.__TC3D, L = T.api('life'); T.setTime(2); const s = L.site('shop', 3); await window.at(s, 10, 3); return { groups: L.groups().length, tucked: s.goods.length ? !!s.tucked : null }; }); ok('בלילה הרחוב נח', night.groups === 0, JSON.stringify(night));
const snap = await E(() => window.__TC3D.api('life').snapshot()); ok('זמן מעבד קטן', snap.ms < 0.6, snap.ms + ' מ"ש לצעד');
ok('בלי שגיאות', !errors.length, errors.slice(0, 4).join(' | ')); await browser.close(); await server.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
