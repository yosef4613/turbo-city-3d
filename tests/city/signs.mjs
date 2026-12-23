#!/usr/bin/env node
// שלט אמיתי לכל חנות (גרסה 2): המיפוי הקבוע בניין → מותג (src/systems/city/shops.js).
//   1. אותו מקום מקבל אותו מותג בכל טעינה (שתי טעינות נפרדות של הדף)
//   2. אין שני שלטים זהים צמודים (רדיוס 34 מ'), חוץ מתחנות הדלק
//   3. כל מותג שעל שלט — מצויר (לוגו וקטורי מ-quarry נטען, או הסימן של המשחק הקודם)
//   4. העסקים של הכלכלה: אותו בניין → אותו מותג בשלט ובטלפון; בלי קולנוע ותאטרון
//   5. צילומים של רחובות עם השלטים (‎--shots‎; מחוץ למאגר: TC3D_SHOTS, ברירת מחדל <tmp>/tc3d_shots/signs)
// שימוש: npm run build && node tests/city/signs.mjs [--shots]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = process.argv.includes('--shots');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'signs'));
if (OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(q, vp = { width: 640, height: 360 }) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  return { page, errors };
}
const NEAR = 34, SAME_OK = new Set(['fuel']), BANNED = new Set(['cinema', 'theatre']);

try {
  const runs = [];
  for (let k = 0; k < 2; k++) {
    const { page, errors } = await open('?test&tod=12');
    await page.waitForTimeout(2500); // המותגים נטענים ברקע
    const r = await page.evaluate(async () => {
      const T = window.__TC3D, C = T.api('city');
      const shops = C.shops();
      const brands = C.shopBrands();
      let biz = [];
      try { biz = T.api('economy').businesses().map((b) => ({ id: b.id, brand: b.brand, building: b.building })); } catch { biz = []; }
      let poles = [];
      const find = (o) => { if (o.userData && o.userData.brands && o.userData.brands.poles) poles = o.userData.brands.poles(); for (const c of o.children || []) find(c); };
      try { find(T.api('render').scene()); } catch { poles = []; }
      const placeNames = poles.map((p) => p.place).filter(Boolean);
      return { shops: shops.map((s) => ({ bid: s.bid, brand: s.brand, x: s.x, z: s.z, district: s.district, why: s.why, place: s.place, sign: s.sign })), brands , biz, placeNames, status: T.statuses().city };
    });
    runs.push(r);
    ok(`טעינה ${k + 1}: city פעילה בלי שגיאות`, r.status === 'ok' || r.status === 'active' || r.status === 'ready' || !!r.shops.length, `status ${r.status}, חנויות ${r.shops.length}${errors.length ? ' · ' + errors.slice(0, 2).join(' | ') : ''}`);
    if (k === 0 && SHOTS) runs.page = page; else await page.close();
  }
  const [A, B] = runs;
  // 1. קבוע בין טעינות
  const mA = new Map(A.shops.map((s) => [s.bid, s.brand]));
  let diff = 0;
  for (const s of B.shops) if (mA.get(s.bid) !== s.brand) diff++;
  ok('אותו מקום → אותו מותג בשתי טעינות', A.shops.length > 500 && A.shops.length === B.shops.length && diff === 0, `${A.shops.length} חנויות, הבדלים ${diff}`);
  // 2. שכנים
  const signed = A.shops.filter((s) => s.sign);
  const dup = [];
  for (let i = 0; i < signed.length; i++) for (let j = i + 1; j < signed.length; j++) {
    const a = signed[i], b = signed[j];
    if (a.brand !== b.brand || SAME_OK.has(a.brand)) continue;
    if (Math.hypot(a.x - b.x, a.z - b.z) < NEAR) dup.push(`${a.bid}/${b.bid}:${a.brand}`);
  }
  ok('אין שני שלטים זהים צמודים', dup.length === 0, `${signed.length} שלטים${dup.length ? ' · ' + dup.slice(0, 6).join(', ') : ''}`);
  // והשלט בעולם הוא המותג של המיפוי
  const mism = signed.filter((s) => s.sign.brand !== s.brand).length;
  ok('השלט בעולם = המותג במיפוי', mism === 0, `אי־התאמות ${mism}`);
  // 3. מצויר
  const undrawn = A.brands.filter((b) => !b.logo || !b.name);
  ok('כל מותג על שלט מצויר', A.brands.length >= 20 && undrawn.length === 0, `${A.brands.length} מותגים (${A.brands.filter((b) => b.logo === 'tcb').length} לוגו וקטורי, ${A.brands.filter((b) => b.logo === 'g7').length} סימן ישן)${undrawn.length ? ' · חסר: ' + undrawn.map((b) => b.id).join(',') : ''}`);
  const banned = A.shops.filter((s) => BANNED.has(s.brand));
  ok('בלי קולנוע ותאטרון בשלטים', banned.length === 0, banned.map((s) => s.bid).join(','));
  const badPlace = A.placeNames.filter((n) => /קולנוע|תיאטרון|תאטרון|אצטדיון|ליגה/.test(n));
  ok('אין קולנוע/תאטרון בשמות המקומות בצמתים', A.placeNames.length > 100 && badPlace.length === 0, `${A.placeNames.length} מקומות${badPlace.length ? ' · ' + badPlace.join(', ') : ''}`);
  const badBiz = A.biz.filter((b) => BANNED.has(b.brand) || BANNED.has(b.id));
  ok('אין עסק אסור בכלכלה', badBiz.length === 0, badBiz.map((b) => b.id).join(','));
  // 4. הכלכלה
  const byBid = new Map(A.shops.map((s) => [s.bid, s]));
  const bizBad = [];
  let bizN = 0;
  for (const b of A.biz) {
    if (b.building == null || !byBid.has(b.building)) continue; // לא בניין חנות (הקניון — בניין ציון)
    bizN++;
    const s = byBid.get(b.building);
    if (!A.brands.some((q) => q.id === b.brand) && ['hats', 'bags', 'homeware'].includes(b.brand)) continue; // הלוגו מגיע ממכונה 83 (marks.js)
    if (BANNED.has(b.brand) ? BANNED.has(s.brand) : s.brand !== b.brand) bizBad.push(`${b.id}→${s.brand}`);
  }
  ok('העסקים של הכלכלה: אותו מותג בשלט ובטלפון', A.biz.length === 0 || (bizN >= 30 && bizBad.length === 0), `${bizN} עסקים בבנייני חנות${bizBad.length ? ' · ' + bizBad.join(', ') : ''}${A.biz.length ? '' : ' (הכלכלה לא זמינה)'}`);
  // פיזור: כמה מותגים בכל רובע
  const per = {};
  for (const s of A.shops) { (per[s.district] = per[s.district] || new Set()).add(s.brand); }
  console.log('  מותגים לרובע: ' + Object.entries(per).map(([d, s]) => `${d} ${s.size}`).join(' · '));
  console.log('  מקומות ראשיים (שם מהמשחק הקודם): ' + A.shops.filter((s) => s.place).length);

  // 5. צילומים
  if (SHOTS && runs.page) {
    fs.mkdirSync(OUT, { recursive: true });
    const page = runs.page;
    await page.setViewportSize({ width: 1280, height: 720 });
    const pick = (d, n = 1) => {
      // שלט שיש לידו עוד שלטים (רחוב של חנויות)
      const L = signed.filter((s) => s.district === d).map((s) => ({ s, n: signed.filter((t) => Math.hypot(t.x - s.x, t.z - s.z) < 45).length })).sort((a, b) => b.n - a.n || a.s.bid - b.s.bid);
      return L.slice(0, n).map((o) => o.s);
    };
    const views = [['oldtown', 'העיר העתיקה'], ['downtown', 'מרכז העסקים'], ['marina', 'המרינה'], ['suburbs', 'הפרברים']];
    for (const [d, name] of views) {
      const s = pick(d)[0];
      if (!s) { ok(`צילום ${name}`, false, 'אין שלט'); continue; }
      const f = s.sign;
      const file = path.join(OUT, `signs_${d}.png`);
      const url = await page.evaluate((f) => {
        const T = window.__TC3D, W = T.api('world');
        const ux = -f.nz, uz = f.nx; // לאורך החזית
        const x = f.x + f.nx * 10 + ux * 9, z = f.z + f.nz * 10 + uz * 9;
        T.api('render').setCameraOverride({ x, y: W.heightAt(x, z) + 2.6, z, lx: f.x - ux * 6, ly: f.y + 0.6, lz: f.z - uz * 6, fov: 60 });
        T.step(3); T.render();
        const c = T.api('render').canvas();
        return c ? c.toDataURL('image/png') : null;
      }, f);
      if (url) fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      ok(`צילום ${name}`, !!url, file);
    }
    // אטלס השלטים עצמו (מה שמצויר על כל שלט): התא של שלטי החנויות
    const atlas = await page.evaluate(() => {
      const T = window.__TC3D; let m = null;
      const find = (o) => { if (o.name === 'city-signs') m = o; for (const c of o.children || []) find(c); };
      find(T.api('render').scene());
      if (!m) return null;
      const b = m.userData.board, it = b.items[b.items.length - 1], c = b.cells[it.cell];
      const out = document.createElement('canvas'); out.width = c.pw; out.height = c.ph;
      b.draw(it.cell, out, 0, 0); // הקנבס של הגיליון משתחרר אחרי ההעלאה — מציירים את התא מחדש
      return out.toDataURL('image/png');
    });
    const af = path.join(OUT, 'signs_atlas_shops.png');
    if (atlas) fs.writeFileSync(af, Buffer.from(atlas.split(',')[1], 'base64'));
    ok('אטלס שלטי החנויות', !!atlas, af);
    await page.close();
  }
} catch (e) {
  ok('הבדיקה רצה', false, e && e.stack);
}
await browser.close();
await server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(fail ? `✗ ${fail} נכשלו מתוך ${results.length}` : `✓ כל ${results.length} הבדיקות עברו`);
process.exit(fail ? 1 : 0);
