#!/usr/bin/env node
// כל דרכי הצפון בהקשות מקלדת (W/A/S/D דרך קוד הקלט של המשחק), הלוך ושוב: אין קיר נסתר, מדרגה או מקום שנתקעים בו; ובכביש הראשי — גם עם תנועה וניידות.
// node tests/city/north_roads.mjs [--part main|roads|traffic] [--shots תיקייה] · TC3D_DIST — תיקיית הבנייה
// עצירה (מתחת ל-2 קמ"ש) שיש רכב עד 10 מ' ממנה — "תנועה": מותרת עד 5 שניות. עצירה בלי רכב ליד — "חסימה": נכשל תמיד.
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
import { NROADS, nroad } from '../../src/shared/north.js'; import { heightAt } from '../../src/shared/terrain.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null), part = arg('--part'), shots = arg('--shots');
heightAt(2000, -300); if (shots) fs.mkdirSync(shots, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&keys&nosave&nomenu&tod=11&q=low&rq=low`); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(2036, -290, 0); }); for (let i = 0; i < 12; i++) { await page.evaluate(() => window.__TC3D.step(6)); await page.waitForTimeout(60); } // הצפון נבנה בצעדים כשמתקרבים
const join = (ids) => ids.flatMap((id, i) => nroad(id).pts.slice(i ? 1 : 0));
// off — מ' ימינה מהציר בכיוון הנסיעה; rev — בכיוון ההפוך
const line = (pts, off, rev) => { const P = rev ? [...pts].reverse() : pts; return P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off]; }); };
const KEY = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };
async function drive(name, pts, { type = 'sedan', v = 16, traffic = false, max = 260 }) {
  // הלולאה כולה בדף (כל מעבר אליו עולה 0.3 שנייה של ציור): קוראים את המצב, ומקישים W/A/S/D באירועי מקלדת — אותו קוד קלט של שחקן
  const r = await page.evaluate(({ pts: P, type, v: V0, traffic, max, KEY }) => {
    const T = window.__TC3D, PL = T.api('player'), V = T.api('vehicles'), held = {}, set = (k, on) => { if (!!held[k] === !!on) return; held[k] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: KEY[k], key: KEY[k].slice(3).toLowerCase(), bubbles: true })); };
    if (PL.vehicle()) PL.exit(true); if (window.__v) V.despawn(window.__v); T.api('police').clear(); // כוכבים מנסיעה קודמת (הבוט נגע ברכב) — לא מעצר באמצע
     T.api('police').setEnabled(!!traffic); T.api('traffic').setDensity(traffic ? 1 : 0); const [a, b] = P; if (!traffic) for (const q of [...V.list()]) if (q.driver === 'ai') V.despawn(q.id);
    const vid = window.__v = V.spawn(type, { x: a[0], z: a[1], heading: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }, { driver: 'none' }); PL.teleport(a[0] + 2.4, a[1], 0); PL.enter(vid, true); T.stepOnly(40);
    let nf = 0, t = 0, still = 0, top = 0, maxOff = 0, dy = 0, y0 = null, i = 0, me = true, c = V.get(vid), y = c.y; const stops = [], n = P.length;
    while (t < max) {
      c = V.get(vid); me = PL.vehicle() === vid; if (!me || i >= n - 3) break; let bd = 1e9; const from = i; for (let k = from; k < Math.min(n, from + 14); k++) { const d = Math.hypot(P[k][0] - c.x, P[k][1] - c.z); if (d < bd) { bd = d; i = k; } }
      const sp = c.speed, at = (m) => P[Math.min(n - 1, i + m)], ang = (g) => { const d = Math.atan2(g[0] - c.x, -(g[1] - c.z)) - c.heading; return Math.atan2(Math.sin(d), Math.cos(d)); }, e = ang(at(2 + Math.round(sp / 7))), e2 = Math.abs(ang(at(6 + Math.round(sp / 3))));
      let gap = 99, near = 99, nb = null; const fx = Math.sin(c.heading), fz = -Math.cos(c.heading); for (const q of V.list()) { if (q.id === vid) continue; const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); if (d < near) { near = d; nb = q; } const al = dx * fx + dz * fz; if (al > 0 && Math.abs(dx * -fz + dz * fx) < 1.9 && al < gap) gap = al; }
      const want = Math.min(V0 * (e2 > 0.7 ? 0.45 : e2 > 0.35 ? 0.65 : 1), Math.max(0, (gap - 7) * 0.8)); // כמו נהג: נוסע אחרי מי שלפניו ולא דוחף אותו
      set('left', e < -0.045); set('right', e > 0.045); set('up', sp < want - 0.1); set('down', sp > want + 2.5 && sp > 1);
      if (++nf % 15 === 0) T.stepOnly(6); else T.simOnly(6); t += 0.1; top = Math.max(top, sp); maxOff = Math.max(maxOff, bd); y = V.get(vid).y; if (y0 != null) dy = Math.max(dy, Math.abs(y - y0)); y0 = y;
      if (t > 4 && i > 2 && sp < 0.6) { still += 0.1; if (still < 0.15) stops.push({ at: [Math.round(c.x), Math.round(c.z)], near: Math.round(near), who: nb && nb.type, t: 0 }); const S = stops[stops.length - 1]; if (S) { S.t = Math.round(still * 10) / 10; if (Math.abs(still - 8) < 0.05 && nb) { let ch = null; try { ch = window.__TC3D_trafficDbg.chain(nb.id); } catch { /* */ } S.why = JSON.stringify([nb.id, nb.type, nb.driver, Math.round(nb.x), Math.round(nb.z), ch]); } } if (still > 14) break; } else still = 0;
    }
    for (const k in KEY) set(k, false); return { done: Math.round((100 * i) / (n - 3)), t, top, maxOff, dy, dmg: c.damage || 0, stops, at: [Math.round(c.x), Math.round(c.z)], me };
  }, { pts, type, v, traffic, max, KEY });
  const block = r.stops.filter((q) => q.near > 10), wait = Math.max(0, ...r.stops.map((q) => q.t));
  if (shots && (r.done < 98 || block.length || wait > 5)) { await page.evaluate(() => window.__TC3D.step(2)); await page.screenshot({ path: path.join(shots, name.replace(/[^\u05d0-\u05eaa-z0-9]+/gi, '_') + '.png') }); }
  ok(name, r.done >= 98 && !block.length && wait <= 5 && r.maxOff < 6 && r.dy < 1.2 && r.dmg < 0.06, JSON.stringify({ done: r.done, sec: Math.round(r.t), top: Math.round(r.top * 3.6), maxOff: Math.round(r.maxOff * 10) / 10, step: Math.round(r.dy * 100) / 100, dmg: Math.round(r.dmg * 100), stops: r.stops.slice(0, 4), ...(r.done < 98 ? { at: r.at, me: r.me } : {}) }));
}
const MAIN = join(['fields', 'forest', 'village']).slice(2, -5), DIR = [['לכפר', false], ['לחווה', true]];
if (!part || part === 'main') {
  for (const [d, rev] of DIR) for (const type of ['sedan', 'jeep', 'truck']) await drive(`דרך הצפון, ${d}, ${type}`, line(MAIN, 1.7, rev), { type, v: type === 'truck' ? 13 : 16 });
  for (const [d, rev] of DIR) { for (const v of [8, 23]) await drive(`דרך הצפון, ${d}, sedan ב-${Math.round(v * 3.6)} קמ"ש`, line(MAIN, 1.7, rev), { v }); await drive(`דרך הצפון, ${d}, הנתיב השני`, line(MAIN, -1.7, rev), {}); }
}
// השער של כפר הנשר סגור עד סוף m38 (st8_world.js); כאן בודקים את הדרכים עצמן, כמו אחרי הסיפור
if (!part || part === 'roads') await page.evaluate(() => { const T = window.__TC3D; for (const f of ['north_road', 'north_open', 'village_lit']) T.api('missions').setFlag(f, true); T.step(120); });
if (!part || part === 'roads') for (const r of NROADS) { if (['fields', 'forest', 'village'].includes(r.id)) continue; const P = r.id === 'west' || r.id === 'climb' ? r.pts.slice(5, -4) : r.pts; for (const [d, rev] of [['הלוך', false], ['חזור', true]]) await drive(`${r.name} (${r.id}), ${d}`, line(P, r.cls === 'dirt' ? 0.5 : 1.7, rev), { type: r.cls === 'dirt' ? 'jeep' : 'sedan', v: r.id === 'climb' ? 12 : 14 }); }
if (!part || part === 'traffic') for (const v of [16, 12, 20, 14, 18]) for (const [d, rev] of DIR) await drive(`עם תנועה וניידות, ${d}, עד ${Math.round(v * 3.6)} קמ"ש`, line(MAIN, 1.7, rev), { traffic: true, v });
const er = await page.evaluate(() => JSON.stringify(window.__TC3D.errors())); ok('בלי שגיאות', !errs.length && er === '{}', errs.join(' | ') + ' ' + er.slice(0, 300));
await browser.close(); server.close && server.close(); console.log(bad ? `נכשלו: ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
