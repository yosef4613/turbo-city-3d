#!/usr/bin/env node
// רכיבה על סוס, במקשים אמיתיים: E ליד סוס בחצר, טרוט, דהירה, קפיצה מעל גדר, ירידה, F שולח לאורווה, שמירה וטעינה; קנייה עם צבע ושם.
// --no-build [--part=1|2|3|4|5] [--shots=<תיקייה>]
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { start, ok, arg, shop, clickShop } from './lib.mjs';
const part = Number(arg('part', 0)), dir = arg('shots', null);
if (!part) { let bad = 0; for (const [i, k] of [1, 5, 3, 2, 4].entries()) if (spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), '--part=' + k, ...(i ? ['--no-build'] : [])], { stdio: 'inherit' }).status) bad++; process.exit(bad ? 1 : 0); } // כל חלק בדף נקי: חלק שמסתיים ברכיבה לא מפיל את הבא
 if (dir) fs.mkdirSync(dir, { recursive: true });
const S = await start({ query: 'quality=low&tod=11', viewport: { width: 1280, height: 720 } }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a);
const prompt = () => E(() => { const e = document.querySelector('.actprompt'); return e && e.classList.contains('on') ? e.textContent : ''; });
const shot = async (n, side = null) => { if (!dir) return; await E((s) => { const R = __F.A('render'), v = __F.A('vehicles').get(__F.vid); if (s && v) { const c = Math.cos(v.heading), q = Math.sin(v.heading); R.setCameraOverride({ x: v.x + c * s[0] + q * s[1], y: v.y + s[2], z: v.z + q * s[0] - c * s[1], lx: v.x + q * 0.2, ly: v.y + 1.35, lz: v.z - c * 0.2, fov: 50 }); } for (let i = 0; i < 4; i++) { __F.st(1); __TC3D.render(); } }, side); await page.screenshot({ path: path.join(dir, n + '.png') }); await E(() => __F.A('render').setCameraOverride(null)); };
const st = () => E(() => { const p = __F.A('player'), vid = p.vehicle(), v = vid && __F.A('vehicles').get(vid); if (vid) __F.vid = vid; return { mode: p.mode(), type: v && v.type, kmh: v ? Math.round(Math.abs(v.speed) * 3.6) : 0, y: v ? v.y : 0, x: v ? v.x : 0, z: v ? v.z : 0, dmg: v ? v.damage : 0 }; });
const uv = (q) => { const c = Math.cos(0.0718), s = Math.sin(0.0718), x = q.x - 1880, z = q.z - 93.6; return [x * c - z * s, x * s + z * c]; };
await E(() => { __F.go(18, 180); __TC3D.step(30); const H = __F.H = __F.A('farm').herd(); __F.beside = (id, d) => { const a = H.sim.byId.get(id); a.st = 0; a.t = 60; const u = a.u + Math.cos(a.h) * d, v = a.v - Math.sin(a.h) * d; __F.go(u, v); }; });
const mount = async (id) => { await E((i) => { const a = __F.H.sim.byId.get(i); a.u = 18; a.v = 182; a.h = Math.PI; __F.beside(i, 1.4); }, id); await step(page, 12); const p = await prompt(); await key(page, 'KeyE'); await step(page, 20); return p; };
const put = (u, v, h) => E(([a, b, c]) => { const [x, z] = __F.W(a, b); __F.A('vehicles').teleport(__F.vid, { x, z, heading: c - 0.0718 }); __F.st(20); }, [u, v, h]), WEST = 1.5 * Math.PI;
if (part === 0 || part === 1) {
  const p = await mount('horse0'); let s = await st(); ok('E ליד סוס בחצר: עולים', /לעלות/.test(p) && s.mode === 'drive' && s.type === 'horse', p + ' ' + JSON.stringify(s));
  ok('הסוס של החצר הוא זה שרוכבים עליו', await E(() => !__F.H.sim.byId.get('horse0') && __F.H.steeds.riding().id === 'horse0' && __F.H.rules.of('horse').length === 2)); await shot('stand', [3.4, 0.6, 1.9]);
  await page.keyboard.down('KeyW'); await step(page, 90); s = await st(); ok('טרוט', s.kmh >= 11 && s.kmh <= 20, s.kmh + ' קמ"ש'); await shot('trot', [3.6, 0.8, 1.8]); await shot('cam_trot');
  await page.keyboard.up('KeyW'); await step(page, 30);
  await put(48, 145.5, WEST); await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await step(page, 230); s = await st(); ok('דהירה עם Shift', s.kmh >= 32 && s.kmh <= 46, `${s.kmh} קמ"ש ב-${uv(s).map(Math.round)}`); await shot('gallop', [3.8, 1.2, 1.7]); await shot('cam_gallop');
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); await step(page, 200); s = await st(); ok('עוזבים — הוא נעצר לבד', s.kmh < 3, s.kmh + ' קמ"ש');
}
if (part === 0 || part === 5) { // האף בגדר: לא נשארים תקועים (שחקן נתקע כאן, 30.12)
  await mount('horse0'); await st(); const hd = () => E(() => __F.A('vehicles').get(__F.vid).heading), turn = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * 57.3;
  const nose = async () => { await put(3, 176, WEST); await page.keyboard.down('KeyW'); await step(page, 260); await page.keyboard.up('KeyW'); await step(page, 20); return st(); };
  let a = await nose(); await page.keyboard.down('KeyS'); await step(page, 120); await page.keyboard.up('KeyS'); let b = await st(); ok('S: הולך אחורה מהגדר', uv(b)[0] - uv(a)[0] > 1.2, `${(uv(b)[0] - uv(a)[0]).toFixed(1)} מ' בשתי שניות`);
  for (const [k, n] of [['KeyA', 'שמאלה'], ['KeyD', 'ימינה']]) { a = await nose(); const h0 = await hd(); await page.keyboard.down(k); await step(page, 90); await page.keyboard.up(k); const h1 = await hd(), d = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)); ok(`${n} במקום, עם האף בגדר`, turn(h0, h1) > 60 && (k === 'KeyD') === d > 0, `${(d * 57.3).toFixed(0)}°`); }
  a = await nose(); await page.keyboard.down('KeyW'); await page.keyboard.down('KeyA'); await step(page, 150); await page.keyboard.up('KeyW'); await page.keyboard.up('KeyA'); b = await st(); ok('W ו-A יחד: משתחרר והולך', Math.hypot(b.x - a.x, b.z - a.z) > 1.5, Math.hypot(b.x - a.x, b.z - a.z).toFixed(1) + " מ'");
  a = await nose(); await page.keyboard.down('KeyW'); await step(page, 6); await page.keyboard.down('Space'); await step(page, 8); await page.keyboard.up('Space'); await step(page, 170); await page.keyboard.up('KeyW'); b = await st(); ok('W ורווח: קופץ מהמקום מעל הגדר, וממשיך', uv(b)[0] < -11, uv(b).map((q) => q.toFixed(1)).join());
  a = await nose(); await page.keyboard.down('KeyW'); await step(page, 780); await page.keyboard.up('KeyW'); b = await st(); ok('13 שניות של W מול הגדר: לא מוחזר לכביש', Math.hypot(b.x - a.x, b.z - a.z) < 3, Math.hypot(b.x - a.x, b.z - a.z).toFixed(1) + " מ'");
  { const L = await E(() => { __TC3D.setTime(21); __F.st(90); const t = __F.A('vehicles').telemetry(__F.vid), o = !!t.lights; return o; }); await shot('night', [4.2, 1.6, 2.2]); await E(() => { __TC3D.setTime(11); __F.st(60); }); ok('בלילה: לסוס אין פנסים', L === false, String(L)); }
  // מאחורי האורווה ולידה: המצלמה לא בתוך המבנה, ברגל ועל הסוס
  const cam = (list) => E((L) => { const bad = [], R = __F.A('render').camera(), Q = __F.pens.horses.shed, P = __F.A('player'); for (const [u, v] of L) for (let i = 0; i < 8; i++) { const [x, z] = __F.W(u, v), h = (i * Math.PI) / 4; if (P.vehicle()) __F.A('vehicles').teleport(P.vehicle(), { x, z, heading: h }); else P.teleport(x, z, h); __F.st(70); __TC3D.step(1); const c = Math.cos(0.0718), s = Math.sin(0.0718), a = R.position.x - 1880, b = R.position.z - 93.6, cu = a * c - b * s, cv = a * s + b * c; if (cu > Q[0] + 0.1 && cu < Q[2] - 0.1 && cv > Q[1] + 0.1 && cv < Q[3] - 0.1 && R.position.y - __F.A('world').heightAt(R.position.x, R.position.z) < 3.4) bad.push([u, v, i]); } return bad; }, list);
  await E((q) => { __F.pens = { horses: { shed: q } }; }, [8, 195.4, 28, 202.4]); const spots = [[18, 204.2], [29.6, 199], [12, 205]]; const c1 = await cam(spots); await key(page, 'KeyE'); await step(page, 60); const c2 = await cam(spots); ok('המצלמה לא נכנסת לקיר האורווה, על הסוס וברגל', !c1.length && !c2.length, JSON.stringify([c1, c2]));
  await mount('horse1'); await st();
  await step(page, 120); const p0 = await st(), h0 = await hd(); await step(page, 120); const p1 = await st(); ok('בלי מקשים הוא עומד בשקט', Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.15 && turn(h0, await hd()) < 2);
}
if (part === 0 || part === 3) {
  await mount('horse0'); let s = await st();
  // גדר האחו (u = -8): בהליכה עוצרת, ובקפיצה עוברים מעליה
  await put(3, 176, WEST); await page.keyboard.down('KeyW'); await step(page, 260); s = await st(); ok('בלי קפיצה הגדר עוצרת', uv(s)[0] > -8 && s.dmg === 0, uv(s).map((q) => q.toFixed(1)).join());
  await page.keyboard.up('KeyW'); await put(4, 176, WEST); await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); const tr = []; let up = 0, y0 = (await st()).y; for (let i = 0; i < 60; i++) { await step(page, 3); s = await st(); if (uv(s)[0] < -3) break; }
  await page.keyboard.down('Space'); for (let i = 0; i < 14; i++) { await step(page, 3); s = await st(); up = Math.max(up, s.y - y0); tr.push((s.y - y0).toFixed(1)); if (i === 5 || i === 9) await shot('jump' + i, [4.6, 0.6, 1.6]); } await page.keyboard.up('Space'); await step(page, 60); s = await st(); ok('רווח: קופץ מעל הגדר', uv(s)[0] < -9.5 && up > 0.9, `${tr} · עלה ${up.toFixed(2)} מ' · ${uv(s).map((q) => q.toFixed(1))}`);
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); await step(page, 200); s = await st(); await key(page, 'KeyE'); await step(page, 40); const q = await st(); ok('E: יורדים, והסוס עומד שם', q.mode === 'foot' && await E(() => __F.H.steeds.outs.size === 1), JSON.stringify(q)); await shot('off');
}
if (part === 0 || part === 2) {
  await mount('horse1'); await E(() => { __F.A('vehicles').teleport(__F.A('player').vehicle(), { x: 1700, z: 330, heading: 0 }); __F.st(60); }); await key(page, 'KeyE'); await step(page, 60);
  ok('משאירים סוס בעיר', await E(() => { const r = __F.H.rules.S.list.find((a) => a.id === 'horse1'); return __F.A('player').mode() === 'foot' && r.out && Math.hypot(r.out.x - 1700, r.out.z - 330) < 6; }));
  const sv = await E(() => JSON.parse(JSON.stringify(__F.H.save()))); await E(() => { __F.go(0, 95); __F.st(120); }); ok('רחוק: לא מצויר, והמקום נשמר', await E(() => __F.H.steeds.outs.size === 0 && !!__F.H.rules.S.list.find((a) => a.id === 'horse1').out));
  await E((d) => { __F.H.load(d); __F.st(30); __F.A('player').teleport(1700, 338, 0); __F.st(60); }, sv); ok('אחרי טעינה הוא מחכה באותו מקום', await E(() => { const v = [...__F.H.steeds.outs.keys()][0], q = v && __F.A('vehicles').get(v); return !!q && Math.hypot(q.x - 1700, q.z - 330) < 7 && !__F.H.sim.byId.get('horse1'); }));
  await E(() => { const r = __F.H.rules.S.list.find((a) => a.id === 'horse1'); __F.A('player').teleport(r.out.x + 1.4, r.out.z, 0); __F.st(30); }); const p = await prompt(); await key(page, 'KeyF'); await step(page, 20); ok('F לידו: חוזר לאורווה', /לשלוח את/.test(p) && await E(() => __F.H.steeds.outs.size === 0 && !!__F.H.sim.byId.get('horse1') && !__F.H.rules.S.list.find((a) => a.id === 'horse1').out), p);
  // קנייה: צבע ושם
  await E(() => { __F.go(22, 25.5); __TC3D.step(20); __F.A('economy').add(5000, 'test'); }); await key(page, 'KeyF'); await page.waitForTimeout(700); await clickShop(page, step, 'סוס'); await page.waitForTimeout(500); await E(() => { for (let i = 0; i < 8; i++) __TC3D.render(); }); let c = await shop(page); ok('אחרי הקנייה: בוחרים צבע', !!c && c.title === 'איזה צבע?' && c.items.length === 6, c && c.items.map((q) => q.name).join()); if (dir) await page.screenshot({ path: path.join(dir, 'colors.png') });
  await key(page, 'ArrowLeft'); await key(page, 'KeyF'); await page.waitForTimeout(300); c = await shop(page); ok('ואז שם', !!c && /איך קוראים/.test(c.title) && c.items.length >= 6, c && c.items.map((q) => q.name).join()); const nm = c.cur; await key(page, 'KeyF'); await step(page, 5);
  ok('הסוס החדש באורווה, בצבע ובשם', await E((n) => { const r = __F.H.rules.S.list.find((a) => a.id === 'horse2'), s = __F.H.sim.byId.get('horse2'); return !!r && r.nm === n && r.look === 1 && s.name === n && s.look === 1; }, nm), nm);
}
if (part === 0 || part === 4) { // בכביש, ושמירה וטעינה באמצע רכיבה
  await mount('horse0'); await st();
  await E(() => { const V = __F.A('vehicles'), R = __F.A('city').nearestRoad(300, 100, 400), h = R.heading || 0, rx = Math.cos(h) * 2, rz = Math.sin(h) * 2; V.teleport(__F.vid, { x: R.x + rx, z: R.z + rz, heading: h }); __F.st(60); });
  await page.keyboard.down('KeyW'); await step(page, 120); await shot('city', [4.5, -3, 2.2]); await shot('cam_city'); await page.keyboard.up('KeyW');
  const b4 = await st(); await E(() => __TC3D.save('hr')); await E(() => { __F.A('player').exit(true); __F.go(0, 95); __F.st(60); }); await E(async () => { await __TC3D.load('hr'); __TC3D.step(60); }); const af = await st();
  ok('שמירה וטעינה באמצע רכיבה: ממשיכים על אותו סוס', af.mode === 'drive' && af.type === 'horse' && Math.hypot(af.x - b4.x, af.z - b4.z) < 3 && await E(() => __F.H.steeds.riding() && __F.H.steeds.riding().id === 'horse0' && !__F.H.sim.byId.get('horse0') && __F.H.rules.of('horse').length === 2), JSON.stringify(af));
}
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 3).join(' | '));
await S.end();
