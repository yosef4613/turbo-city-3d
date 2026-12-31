#!/usr/bin/env node
// בוחר איפה עומד שלט לוגו דו־צדדי שניצב לקיר, ובאיזו חנות עמוד מסתיר את הלוח (ואז הלוח בקצה השני) → src/systems/city/shops_blades.js (r9-shops).
//   TC3D_DIST=<בנייה> node tools/shop_blades.mjs
// שלט ניצב: רק ליד כביש ראשי, רק במקום פנוי מעצים, פנסים, רמזורים, תחנות ושמשיות, ולכל היותר בחנות אחת מכל שתיים שכנות.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), s = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(300000);
await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=12'); await p.waitForFunction(() => document.body.dataset.state === 'ready');
const D = await p.evaluate(() => { const C = window.__TC3D.api('city'), I = C.streetItems(), G = C.roadGraph(), cls = new Map(G.edges.map((e) => [e.id, [e.cls, e.name || '']])); return { spots: C.bladeSpots().map((q) => { const r = C.nearestRoad(q.l[0], q.l[1], 40); return { ...q, road: r ? [r.dist, ...(cls.get(r.edgeId) || [])] : null }; }), items: I.items.map((q) => [q.kind, q.x, q.z]), trees: I.trees.map((t) => ['tree', t[0], t[1]]) }; });
await b.close(); await s.close();
const R = { tree: 2.9, lamp: 1.9, signal: 1.9, stop: 1.4, busstop: 3, billboard: 3, cafe: 1.6, stall: 2.5 }, all = D.items.concat(D.trees).filter((q) => R[q[0]]), grid = new Map(), key = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12); for (const q of all) { const k = key(q[1], q[2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
const near = (x, z) => { const o = [], i = Math.floor(x / 12), j = Math.floor(z / 12); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) o.push(...(grid.get(i + a + ',' + (j + c)) || [])); return o; };
// מהרכב: לפחות מכיוון אחד אין עץ בין הכביש לשלט, 24 מ' לאורך המדרכה
const seen = ([x, z], n) => [1, -1].some((d) => ![0, 12, 24].flatMap((k) => near(x - n[1] * d * k, z + n[0] * d * k)).some((q) => { if (q[0] !== 'tree') return false; const X = q[1] - x, Z = q[2] - z, al = (-X * n[1] + Z * n[0]) * d, o = X * n[0] + Z * n[1]; return al > 1 && al < 24 && o > -1 && o < 8; }));
const free = ([x, z]) => near(x, z).every((q) => Math.hypot(q[1] - x, q[2] - z) > R[q[0]]), main = (r) => r && r[0] < 16 && (r[1] === 'avenue' || /^(שדרות|דרך|טיילת)/.test(r[2] || ''));
const NO = new Set([342, 453, 1553, 1554]); // נפסלו בעין: גגון הכניסה של מגדל המטה, עמוד של שלט רחוב; ו-1553 ו-1554 — השלט אצל השכנה, 1555
const B = {}, put = [], why = { road: 0, busy: 0, next: 0 };
for (const q of D.spots.sort((a, c) => a.bid - c.bid)) { if (NO.has(q.bid)) { why.busy++; continue; } if (!main(q.road)) { why.road++; continue; } if (put.some((o) => Math.hypot(o.l[0] - q.l[0], o.l[1] - q.l[1]) < 48)) { why.next++; continue; } const ok = (c) => free(c) && seen(c, q.n), sd = ok(q.l) ? 1 : ok(q.r) ? -1 : 0; if (!sd) { why.busy++; continue; } B[q.bid] = sd; put.push(q); }
// עמוד או גזע מול מרכז הלוח (עד 9 מ' מהקיר), והקצה השני פנוי
const hidden = (c, n) => near(c[0] + n[0] * 5, c[1] + n[1] * 5).some((q) => /^(lamp|signal|tree|stop)$/.test(q[0]) && ((X, Z) => { const o = X * n[0] + Z * n[1], a = Math.abs(-X * n[1] + Z * n[0]); return o > 0.5 && o < 9 && a < 0.9; })(q[1] - c[0], q[2] - c[1]));
const F = D.spots.filter((q) => hidden(q.p, q.n) && !hidden(q.q, q.n)).map((q) => q.bid);
fs.writeFileSync(path.join(ROOT, 'src/systems/city/shops_blades.js'), `// נוצר ב-tools/shop_blades.mjs — לא לערוך ביד. BLADES — חנויות עם שלט לוגו שניצב לקיר (בניין → 1 בקצה השמאלי, ‎-1 בימני); FLIP — חנויות שעמוד או עץ מסתיר את הקצה הימני שלהן, והלוח בשמאלי.\nexport const BLADES = ${JSON.stringify(B)};\nexport const FLIP = ${JSON.stringify(F)};\n`);
console.log(`${D.spots.length} חנויות · ${put.length} שלטים ניצבים · ${F.length} לוחות בקצה השני · לא: ${why.road} לא ברחוב ראשי, ${why.next} ליד שלט אחר, ${why.busy} אין מקום פנוי`); process.exit(0);
