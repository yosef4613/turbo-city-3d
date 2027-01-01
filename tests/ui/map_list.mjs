#!/usr/bin/env node
// בדיקת "לאן נוסעים?" — הרשימה שבמפה המלאה, בעכבר ובמקלדת אמיתיים (?test=ui&keys).
// לכל שורה ברשימה (כולל כל הסניפים): המקום קיים ברישום של המשחק (יש פנים), לחיצה אמיתית קובעת יעד אל הדלת,
// והמסלול בכבישים נגמר עד 60 מ' ממנה. לדוגמה מכל סוג — גם נכנסים: הולכים (מקש אמיתי) אל הדלת ובודקים שאנחנו בפנים.
// ועוד: קטגוריות, חיפוש בהקלדה (בלי להפעיל מקשי משחק), Esc, חצים ו-Enter, ביטול, סמלי הדלת במפה, הטלפון, ושני גדלי מסך.
// הבנייה: TC3D_DIST (ברירת מחדל ROOT/dist; בלי --no-build — בונה לשם). הצילומים: TC3D_SHOTS, או <tmp>/tc3d_shots/map_list.
// שימוש: node tests/ui/map_list.mjs [--no-build] [--no-walk]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'map_list'));
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const results = [];
const T0 = Date.now();
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''} [${Math.round((Date.now() - T0) / 1000)}s]`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];

async function open(viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.setDefaultTimeout(60000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + '?test=ui&keys&seed=7&tod=12&blur=0');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  return page;
}
// רק ההליכה אל הדלתות, בחלקים במקביל: ‎--walk-part=1/3, ‏2/3, ‏3/3
const PART = (process.argv.find((a) => a.startsWith('--walk-part=')) || '').slice(12).split('/').map(Number).filter(Boolean).slice(0, 2).length === 2
  ? process.argv.find((a) => a.startsWith('--walk-part=')).slice(12).split('/').map(Number) : null;
let page = await open(PART ? { width: 800, height: 450 } : { width: 1366, height: 768 });
const ev = (fn, arg) => page.evaluate(fn, arg);
const tick = (n = 1) => ev((k) => { const T = window.__TC3D; for (let i = 0; i < k; i++) T.input.tap('_'); }, n);
const step = (n = 1) => ev((k) => { window.__TC3D.step(k); }, n);
async function key(code) { await page.keyboard.press(code); await tick(1); await page.waitForTimeout(30); }
// הקלדה כמו במקלדת עברית אמיתית: keydown עם המקש הפיזי (code) והאות (key). keyboard.type של Playwright שולח עברית בלי keydown
const HE = { א: 'KeyT', ב: 'KeyC', ג: 'KeyD', ה: 'KeyV', ו: 'KeyU', ז: 'KeyZ', ל: 'KeyK', מ: 'KeyN', ן: 'KeyI', נ: 'KeyB', פ: 'KeyP', ק: 'KeyE', ר: 'KeyR', כ: 'KeyF' };
async function type(text) {
  const cdp = await page.context().newCDPSession(page);
  for (const ch of text) {
    const code = HE[ch] || 'Key' + ch.toUpperCase();
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: ch, text: ch });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: ch });
  }
  await cdp.detach();
}
const click = async (sel) => { await page.locator(sel).first().click(); await tick(1); };
const shot = async (name) => { await step(2); await page.waitForTimeout(500); await page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 120000 }); };
const S = () => ev(() => {
  const T = window.__TC3D, ui = T.api('ui'), q = document.querySelector('.tcui .places .pl-q'), g = ui.gps();
  return {
    map: document.querySelector('.tcui .fullmap').classList.contains('on'), mode: T.api('core').mode(), typing: document.activeElement === q, q: q.value,
    rows: [...document.querySelectorAll('.tcui .places .pl-row:not(.pl-kind)')].map((e) => e.dataset.id), kinds: [...document.querySelectorAll('.tcui .places .pl-kind')].map((e) => e.dataset.kind), sel: document.querySelector('.tcui .places .pl-row.sel')?.dataset.id || null,
    gps: g && { x: g.x, z: g.z, label: g.label, user: g.user }, open: T.state().ui.open,
  };
});
if (PART) { // הרשימה נבנית כשפותחים את המפה בפעם הראשונה
  await key('KeyM');
  for (let i = 0; i < 100 && !(await ev(() => window.__TC3D.api('ui').places().some((p) => p.src === 'shop'))); i++) { await step(2); await page.waitForTimeout(100); }
  await key('KeyM');
  await walk(); await finish();
}
// המקום קיים ברישום של המשחק — כלומר באמת נכנסים אליו
const registry = () => ev(() => {
  const T = window.__TC3D, C = T.api('city'), R = C.rooms(), shops = new Set(C.inside().open().map((d) => d.bid));
  const has = {
    home: (id) => (T.api('home').pois() || []).some((p) => p.id === id),
    special: (id) => ({
      farm: () => T.api('farm').markets().length > 0,
      player_home: () => has.home(id), neighbor_home: () => has.home(id), mall: () => C.mall().gates().length > 0, terminal: () => C.terminal().sills().length > 0,
      synagogue: () => !!C.synagogue().enter, skytower: () => !!C.skytower().enter, hotel: () => R.has('hotel'), baylight: () => !!C.island().light().climb,
      clocktower: () => !!C.clocktower().info(), fortress: () => !!C.fortress().spot('cistern'), cable_top: () => !!C.cablecar().stations().top, cable_bottom: () => !!C.cablecar().stations().bottom,
    }[id] || (() => id.startsWith('garage_') && T.api('growth').interior().places().some((p) => 'garage_' + p.id === id)))(),
  };
  return T.api('ui').places().map((p) => ({ ...p, known: !!(p.outdoor /* מקום פתוח: אגם, מצפה, ראלי (r8-north) */ || (p.src === 'rooms' ? R.has(p.ref) : p.src === 'shop' ? shops.has(p.ref) : has.special(p.id))) }));
});

// ===== פתיחה =====
await key('KeyM');
await step(2);
let s = await S();
ok('M פותח את המפה עם הרשימה, המיקוד לא בחיפוש, ועדיין אין יעד', s.map && s.rows.length > 20 && !s.typing && !s.gps, `${s.rows.length} שורות`);
await shot('01_open_1366');
const items = await registry();
const byId = new Map(items.map((p) => [p.id, p]));
const groups = new Set(items.map((p) => p.group));
// r9-shops: סוג שיש בו כמה שמות (בתי קפה, מכולות…) — כותרת אחת, והשמות והסניפים מתחתיה
const byKind = new Map(); for (const p of items) if (p.kind) { if (!byKind.has(p.kind.id)) byKind.set(p.kind.id, new Set()); byKind.get(p.kind.id).add(p.group); }
const HEADS = [...byKind].filter(([, g]) => g.size > 1), under = HEADS.reduce((n, [, g]) => n + g.size, 0);
const openKinds = () => ev(() => { for (let i = 0; i < 80; i++) { const b = document.querySelector('.tcui .places .pl-kind[aria-expanded="false"]'); if (!b) return; b.click(); } });
ok('לכל מקום ברשימה יש מזהה ברישום (יש פנים)', items.every((p) => p.known), `${items.filter((p) => p.known).length}/${items.length}` + (items.some((p) => !p.known) ? ' · חסרים: ' + items.filter((p) => !p.known).map((p) => p.id).join(',') : ''));
ok('כל המבנים של city.rooms() ברשימה', await ev(() => { const l = window.__TC3D.api('ui').places(); return l.some((q) => q.id === 'sky_mast') && window.__TC3D.api('city').rooms().places().filter((p) => !p.light && !p.secret /* מקום סודי (אקספרס חצות, שומר האור) לא מוצג */ && !p.live /* ספינת האוויר: הדלת זזה, והתורן ברשימה במקומה */ /* לובי משותף — לא ברשימה, בכוונה */).every((p) => l.some((q) => q.ref === p.id || q.id === p.id)); }));
ok('שורה אחת לכל סוג חנות ושורה לכל מקום אחר, והסניפים מקופלים', s.kinds.length === HEADS.length && HEADS.length > 10 && s.rows.length === groups.size - under, `${s.kinds.length} סוגים ו-${s.rows.length} מקומות (${groups.size} שמות, ${items.length} דלתות)`);
ok('אין מותג עם יותר מעשרים סניפים, ורק אחד מעל שישה־עשר', [...groups].every((g) => { const l = items.filter((p) => p.group === g && p.src === 'shop'); return l.length <= 20; }) && [...groups].filter((g) => items.filter((p) => p.group === g && p.src === 'shop').length > 16).length <= 1);
const dOrder = await ev(() => [...document.querySelectorAll('.tcui .places .pl-row .pl-d')].map((e) => { const t = e.textContent, v = parseFloat(t.replace(/,/g, '')); return /ק"מ/.test(t) ? v * 1000 : v; }));
ok('ממוין לפי קרבה', dOrder.every((v, i) => !i || v >= dOrder[i - 1] - 100), dOrder.slice(0, 6).join(', '));

// ===== קטגוריות =====
const CAT_IDS = ['shops', 'food', 'homes', 'hotels', 'city', 'fun', 'transport', 'fuel', 'mine'];
const perCat = {};
for (const c of CAT_IDS) {
  await click(`.tcui .places .pl-cat[data-cat="${c}"]`);
  await openKinds(); s = await S();
  const good = s.rows.length > 0 && s.rows.every((id) => byId.get(id).cat.includes(c) || (c === 'mine' && byId.get(id).mine));
  perCat[c] = items.filter((p) => p.cat.includes(c) || (c === 'mine' && p.mine));
  ok(`קטגוריה ${c}: רק מקומות שלה`, good, `${s.rows.length} שורות, ${perCat[c].length} דלתות`);
}
await click('.tcui .places .pl-cat[data-cat="all"]');

// ===== כל שורה: לחיצה אמיתית → יעד אל הדלת, ומסלול בכבישים =====
await openKinds();
for (const g of await ev(() => [...document.querySelectorAll('.tcui .places .pl-more')].map((e) => e.dataset.group))) await ev((k) => document.querySelector(`.tcui .places .pl-more[data-group="${k}"]`).click(), g);
s = await S();
ok('פתיחת הסניפים: כל הדלתות ברשימה', s.rows.length === items.length, `${s.rows.length}/${items.length}`);
const res = new Map();
const ALL = s.rows;
// בכל שורה שרואים בלי לפתוח סניפים (כל מבנה, וכל מותג) — לחיצה אמיתית בעכבר. בשאר הסניפים — אותה לחיצה דרך ה-DOM, במנה אחת
// (עם 247 שורות כאלה הבדיקה עברה עשר דקות: לחיצה אמיתית על כל שורה רביעית, וכל השאר דרך ה-DOM)
const real = ALL.filter((id, i) => ALL.findIndex((q) => byId.get(q).group === byId.get(id).group) === i).filter((id, i) => i % 4 === 0);
const read = (id) => ev((i) => { const p = window.__TC3D.api('ui').places().find((q) => q.id === i), g = window.__TC3D.api('ui').gps(); if (!g) return null; const end = g.pts[g.pts.length - 1];
  return { set: g.user && Math.hypot(g.x - p.x, g.z - p.z) < 0.5 && g.label === p.name, end: Math.hypot(end[0] - p.x, end[1] - p.z), road: g.n !== 0 && g.pts.length > 2 }; }, id);
for (const id of real) {
  await page.locator(`.tcui .places .pl-row[data-id="${id}"]`).click();
  res.set(id, await read(id));
}
const rest = ALL.filter((id) => !res.has(id));
console.log(`   לחיצות אמיתיות: ${real.length} [${Math.round((Date.now() - T0) / 1000)}s]`);
for (let k = 0; k < rest.length; k += 80) for (const [id, r] of await ev((ids) => { const U = window.__TC3D.api('ui'), list = U.places(); return ids.map((i) => {
  document.querySelector(`.tcui .places .pl-row[data-id="${i}"]`).click();
  const p = list.find((q) => q.id === i), g = U.gps(); if (!g) return [i, null]; const end = g.pts[g.pts.length - 1];
  return [i, { set: g.user && Math.hypot(g.x - p.x, g.z - p.z) < 0.5 && g.label === p.name, end: Math.hypot(end[0] - p.x, end[1] - p.z), road: g.pts.length > 2 }];
}); }, rest.slice(k, k + 80))) res.set(id, r);
console.log(`   לחיצה אמיתית בעכבר: ${real.length} · לחיצה דרך ה-DOM: ${rest.length}`);
const report = (list) => { const set = list.filter((p) => res.get(p.id)?.set).length, road = list.filter((p) => { const r = res.get(p.id); return r && r.road && r.end <= 60; }).length; return { n: list.length, set, road }; };
const total = report(items);
ok('בכל שורה: נקבע יעד אל הדלת עצמה', total.set === total.n, `${total.set}/${total.n}`);
const far = items.filter((p) => { const r = res.get(p.id); return !r || !r.road || r.end > 60; });
// המרחק מהדלת אל הכביש הקרוב ביותר שיש בעולם: אם הוא עצמו מעל 60 מ׳ — אין איך להגיע קרוב יותר ברכב
const roadOf = await ev((l) => l.map((p) => window.__TC3D.api('city').nearestRoad(p.x, p.z, 600)?.dist ?? 9999), far);
console.log(`   מסלול עד 60 מ׳: ${total.road}/${total.n}` + (far.length ? ' · רחוקים (סוף המסלול / הכביש הקרוב בעולם): ' + far.map((p, i) => `${p.name} ${Math.round(res.get(p.id)?.end ?? -1)}/${Math.round(roadOf[i])} מ׳`).join(' | ') : ''));
ok('מסלול בכבישים עד 60 מ׳ מהדלת, בכל מקום שיש כביש כזה', far.every((p, i) => roadOf[i] > 60 && res.get(p.id)?.road && res.get(p.id).end <= roadOf[i] + 5), `${total.road}/${total.n} עד 60 מ׳; ${far.length} בלי כביש קרוב`);
for (const c of CAT_IDS) { const r = report(perCat[c]); console.log(`   ${c}: יעד ${r.set}/${r.n} · מסלול ≤60 מ׳ ${r.road}/${r.n}`); }

// ===== ביטול =====
let last = ALL[ALL.length - 1];
await ev((i) => document.querySelector(`.tcui .places .pl-row[data-id="${i}"]`).scrollIntoView({ block: 'center' }), last);
await ev(() => window.__TC3D.api('ui').setGps(null));
await click(`.tcui .places .pl-row[data-id="${last}"]`);
ok('לחיצה על שורה קובעת יעד', !!(await S()).gps);
await click(`.tcui .places .pl-row[data-id="${last}"]`);
ok('לחיצה שנייה על אותה שורה מבטלת', !(await S()).gps);
await click(`.tcui .places .pl-row[data-id="${last}"]`);
await click('.tcui .places .pl-dest button');
ok('כפתור "ביטול" מנקה את היעד', !(await S()).gps);

// ===== חיפוש, מקלדת, Esc =====
await key('KeyM');
ok('M סוגר את המפה', !(await S()).map);
await key('KeyM');
await type('מוז');
await tick(2);
s = await S();
ok('הקלדה ישר לחיפוש (בלי ללחוץ על השדה)', s.typing && s.q === 'מוז' && s.rows.some((id) => byId.get(id).ref === 'museum'), `"${s.q}" → ${s.rows.length} שורות`);
await shot('02_search_1366');
await key('Escape');
s = await S();
ok('Esc ראשון: סוגר את החיפוש, המפה נשארת', s.map && s.q === '' && !s.typing);
// אותיות שהן גם מקשי משחק: P (טלפון), E (רכב), F (פעולה), H (צופר), R (רדיו)
const before = await ev(() => ({ mode: window.__TC3D.api('player').mode(), st: window.__TC3D.api('audio').station() }));
await type('pefhr');
await tick(3);
s = await S();
const after = await ev(() => ({ mode: window.__TC3D.api('player').mode(), st: window.__TC3D.api('audio').station() }));
ok('ההקלדה לא מפעילה מקשי משחק', s.map && s.open === 'map' && s.q === 'pefhr' && JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ q: s.q, open: s.open }));
await key('Escape');
await type('מלון');
await key('ArrowDown'); await key('ArrowDown');
s = await S();
const want = s.rows[1];
ok('חצים: מסמנים שורה', s.sel === want, s.sel);
await key('Enter');
s = await S();
ok('Enter: נקבע יעד לשורה המסומנת', s.gps && s.gps.label === byId.get(want).name, s.gps?.label);
await key('Escape'); await key('Escape');
s = await S();
ok('Esc Esc: החיפוש ואז המפה', !s.map && s.mode === 'play', JSON.stringify({ map: s.map, mode: s.mode }));
ok('היעד נשאר אחרי סגירת המפה', !!s.gps);
await key('KeyM');
await type('זזזזז');
ok('חיפוש בלי תוצאות — הודעה', await ev(() => !!document.querySelector('.tcui .places .pl-empty')));
await key('Escape');
{ // מילים של שחקן: סוסים בחווה, ומקומות שיש להם רק תווית במפה (שחקן לא מצא, 30.12)
  const miss = [], got = []; for (const [w, re] of [['סוס', /חוו/], ['רכיבה', /חוו/], ['מטוס', /טיסה|אוויר/], ['טיסה', /טיסה|אוויר/], ['מסוק', /טיסה|אוויר/]]) { await type(w); await tick(2); const n = await ev(() => [...document.querySelectorAll('.tcui .places .pl-row .pl-name')].map((e) => e.textContent)); (n.some((t) => re.test(t)) ? got : miss).push(w + '→' + n.slice(0, 3).join('|')); await key('Escape'); }
  ok('חיפוש: סוס, רכיבה, מטוס, טיסה, מסוק', !miss.length, (miss.length ? miss : got).join(' · '));
}

// ===== המפה: סמלי דלת, המתג, ולחיצה על סמל =====
await click('.tcui .places .pl-only');
await step(2);
await shot('03_only_doors_1366');
await click('.tcui .places .pl-only');
const firstRoom = items.find((p) => p.src === 'rooms');
await ev(() => window.__TC3D.api('ui').setGps(null));
await page.locator(`.tcui .places .pl-row[data-id="${firstRoom.id}"]`).click();
await step(4);
await shot('04_picked_1366');
// הלחיצה על סמל הדלת במפה: אחרי הבחירה המקום במרכז החלק הגלוי
await click('.tcui .places .pl-dest button');
const spot = await ev(() => { const p = document.querySelector('.tcui .places').getBoundingClientRect(); return [p.left / 2, innerHeight / 2]; });
await page.mouse.click(spot[0], spot[1]);
await tick(1);
s = await S();
ok('לחיצה על סמל הדלת במפה — היעד הוא הדלת עצמה, והשורה מסומנת', s.gps && Math.hypot(s.gps.x - firstRoom.x, s.gps.z - firstRoom.z) < 0.5 && s.sel === firstRoom.id, JSON.stringify({ label: s.gps?.label, sel: s.sel }));

// ===== יעד של משימה לא נמחק בלי שביקשו =====
await ev(() => { const U = window.__TC3D.api('ui'); U.setGps(null); U.setGps({ x: 2100, z: 1500, label: 'משימה' }); });
await page.mouse.click(5, 400, { button: 'right' });
s = await S();
ok('ביטול במפה לא מוחק יעד של משימה', s.gps && !s.gps.user);
await key('Escape');

// ===== הטלפון =====
await ev(() => window.__TC3D.api('ui').openPhone('map'));
await step(3);
await shot('05_phone_1366');
await click('.tcui .phone .pcont [data-id="places"]');
s = await S();
ok('הטלפון → "לאן נוסעים?": המפה נפתחת ברשימה, מוכנה להקלדה', s.map && s.open === 'map' && s.typing);
await key('Escape'); await key('Escape');

// ===== פריסה בשני הגדלים =====
async function layout(label) {
  const r = await ev(() => {
    const box = (q) => document.querySelector(q).getBoundingClientRect();
    const P = box('.tcui .places'), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const others = ['.title', '.info', '.legend', '.keys', '.zoom'].map((k) => [k, box('.tcui .fullmap ' + k)]);
    const bad = [];
    for (let i = 0; i < others.length; i++) { if (hit(P, others[i][1])) bad.push('places×' + others[i][0]); for (let j = i + 1; j < others.length; j++) if (hit(others[i][1], others[j][1])) bad.push(others[i][0] + '×' + others[j][0]); }
    const list = document.querySelector('.tcui .places .pl-list');
    const font = parseFloat(getComputedStyle(document.querySelector('.tcui .places .pl-meta')).fontSize) * parseFloat(getComputedStyle(document.querySelector('.tcui .places')).zoom || 1);
    return { share: P.width / innerWidth, bad, listH: list.clientHeight, scroll: list.scrollHeight > list.clientHeight, over: list.scrollWidth > list.clientWidth + 1, font };
  });
  ok(`${label}: הרשימה עד 30% מהרוחב, בלי חפיפות, עם גלילה, וטקסט קריא`, r.share <= 0.3 && !r.bad.length && r.listH > 250 && r.scroll && !r.over && r.font >= 11, JSON.stringify(r));
}
await key('KeyM');
await layout('1366×768');
await page.close();
page = await open({ width: 1920, height: 1080 });
await key('KeyM'); await step(2);
await layout('1920×1080');
await shot('06_open_1920');
await page.locator('.tcui .places .pl-row').first().click();
await step(4);
await shot('07_picked_1920');
await key('Escape');

// ===== באמת נכנסים: עומדים מול הדלת והולכים במקש אמיתי =====
async function walk() {
  const inside = () => ev(() => { const C = window.__TC3D.api('city'), T = window.__TC3D; const f = (x) => { try { return !!x(); } catch { return false; } };
    return f(() => C.rooms().inside()) || f(() => C.inside().inside()) || f(() => C.mall().inside()) || f(() => C.terminal().inside()) || f(() => C.skytower().inside()) || f(() => C.synagogue().inside()) || f(() => T.api('home').inside()) || f(() => T.api('growth').interior().inside()); });
  const list = await ev(() => window.__TC3D.api('ui').places());
  const shops = list.filter((p) => p.src === 'shop');
  const pick = [...list.filter((p) => p.src === 'rooms'), ...list.filter((p) => ['mall', 'terminal', 'synagogue', 'skytower', 'player_home', 'neighbor_home'].includes(p.id) || p.id.startsWith('garage_')),
    ...[0, 1, 2, 3, 4].map((i) => shops[Math.floor((i * shops.length) / 5)])];
  const only = (process.argv.find((a) => a.startsWith('--walk=')) || '').slice(7); if (only) pick.splice(0, pick.length, ...pick.filter((p) => p.id === only)); // ‎--walk=room_cruise — מקום אחד
  if (PART) pick.splice(0, pick.length, ...pick.filter((p, i) => i % PART[1] === PART[0] - 1));
  let walked = 0;
  const failed = [];
  for (const p of pick) {
    const ready = await ev((q) => {
      const T = window.__TC3D, C = T.api('city');
      const nOf = () => {
        if (q.ref === 'cruise') return [0, 1]; // האונייה: היעד במפה הוא תחתית הכבש, ומשם עולים צפונה ופונים אל הדלת שבדופן
        if (q.src === 'rooms') { const d = C.rooms().places().find((r) => r.id === q.ref).doors.find((r) => !r.hidden); return d.out; }
        if (q.src === 'shop') { const d = C.inside().open().find((r) => r.bid === q.ref); return [d.nx, d.nz]; }
        if (q.id === 'mall') return C.mall().gates()[0].out;
        if (q.id === 'terminal') return C.terminal().sills()[0].out;
        if (q.id === 'synagogue') return C.synagogue().sill().out;
        if (q.id === 'skytower') return C.skytower().sill().out;
        if (q.id === 'player_home') return T.api('home').sill().out;
        if (q.id === 'neighbor_home') return T.api('home').neighbor.sill(0).out;
        return T.api('growth').interior().places().find((r) => 'garage_' + r.id === q.id).gates[0].out;
      };
      const o = nOf(), L = Math.hypot(o[0], o[1]), nx = o[0] / L, nz = o[1] / L;
      if (T.api('player').mode() === 'drive') T.api('player').exit();
      T.api('police').clear?.();
      T.api('player').teleport(q.x + nx * 2, q.z + nz * 2, Math.atan2(-nx, nz));
      if (q.ref === 'cruise') for (let i = 0; i < 1500 && !C.cruise().info().down; i++) T.stepOnly(60); // עד שהאונייה קשורה והגשרון למטה
      T.step(20);
      return true;
    }, p).catch((e) => String(e));
    let isIn = false;
    if (ready === true) {
      await page.keyboard.down('KeyW');
      for (let i = 0; i < 40 && !isIn; i++) { await step(6); await page.waitForTimeout(60); isIn = await inside(); }
      if (p.ref === 'cruise' && !isIn) for (let i = 0, west = false; i < 160 && !isIn; i++) { // הכבש ארוך: עוד 15 מ' למעלה, ובראשו פונים מערבה
        west = west || await ev(() => { const P = window.__TC3D.api('player'), q = P.position(); if (q.z > 2202.2) return false; P.teleport(q.x, q.z, -Math.PI / 2, q.y); return true; }); await step(6); await page.waitForTimeout(30); isIn = await inside();
      }
      await page.keyboard.up('KeyW');
    }
    if (isIn) {
      walked++;
      // יוצאים: קפיצה החוצה (כמו F4) — כל מקום סוגר את עצמו
      await ev(() => { const T = window.__TC3D, C = T.api('city'); for (const f of [() => C.rooms().exit(), () => C.inside().exit(), () => C.mall().exit(), () => C.terminal().exit(), () => C.skytower().exit(), () => C.synagogue().exit(), () => T.api('home').exit(), () => T.api('growth').interior().exit()]) { try { f(); } catch { /* */ } } T.step(30); });
      for (let i = 0; i < 60 && (await inside()); i++) { await step(10); await page.waitForTimeout(60); }
    } else failed.push(`${p.name} (${p.id})${ready === true ? '' : ' ' + ready}`);
    if (PART) console.log(`  ${isIn ? '·' : '✗'} ${p.id} [${Math.round((Date.now() - T0) / 1000)}s]`);
  }
  ok('מדגם: הולכים אל הדלת ונכנסים באמת', !failed.length, `${walked}/${pick.length}` + (failed.length ? ' · ' + failed.join(' | ') : ''));

  // מקומות בלי מסך מעבר (לובי פתוח, מגדל, אולם תחנה): הולכים מהדלת ובודקים שעברנו אותה פנימה. המבצר — שטח פתוח, לא נבדק כאן
  if (PART && PART[0] !== PART[1]) return;
  const bad = [], open2 = ['hotel', 'clocktower', 'cable_top', 'cable_bottom', 'baylight'];
  for (const id of open2) {
    const d = await ev((id) => { const T = window.__TC3D, C = T.api('city'), P = T.api('player'), q = T.api('ui').places().find((p) => p.id === id);
      let n = [1, 0];
      if (id === 'baylight') { const L = C.island().light().door(); n = [L.nx, L.nz]; }
      if (id.startsWith('cable_')) { const k = id.slice(6), e = C.cablecar().platform(k, 31.3, 0), f = C.cablecar().platform(k, 41, 0), l = Math.hypot(f.x - e.x, f.z - e.z); n = [(f.x - e.x) / l, (f.z - e.z) / l]; }
      const h = id === 'clocktower' ? C.clocktower().info().door.heading : Math.atan2(-n[0], n[1]), dx = Math.sin(h), dz = -Math.cos(h);
      if (P.mode() === 'drive') P.exit(); T.step(5); P.teleport(q.x - dx * 2, q.z - dz * 2, h); T.step(60);
      return { x: q.x, z: q.z, dx, dz, foot: P.mode() === 'foot' }; }, id);
    if (!d.foot) { bad.push(id + ' (לא ברגל)'); continue; }
    await page.keyboard.down('KeyW');
    let got = false;
    for (let i = 0; i < 45 && !got; i++) {
      await step(6);
      got = await ev(({ id, d }) => { const T = window.__TC3D; if (id === 'baylight') return T.api('city').island().light().mode === 'climb'; const p = T.api('player').position(), k = (p.x - d.x) * d.dx + (p.z - d.z) * d.dz; return k > 1.5 && k < 40; }, { id, d });
    }
    await page.keyboard.up('KeyW');
    if (!got) bad.push(id);
    if (id === 'baylight') await step(400); // העלייה נגמרת
  }
  ok('מלון, מגדל השעון, תחנות הרכבל ופנס המפרץ: הולכים מהדלת פנימה', !bad.length, `${open2.length - bad.length}/${open2.length}` + (bad.length ? ' · ' + bad.join(',') : ''));
}
if (!process.argv.includes('--no-walk')) await walk();
await finish();

async function finish() {
ok('בלי שגיאות בקונסול', !errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
server.close?.();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו · צילומים: ${SHOTS}`);
process.exit(fail ? 1 : 0);
}
