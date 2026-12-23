#!/usr/bin/env node
// רציף המכולות (r5-port): הולכים ונוסעים עליו מקצה לקצה, גם מתחת לעגורנים; הקיר ישר; הגובה המצויר = הגובה שעומדים עליו;
// הערימה הישנה לא חוסמת; ומשאית המכולות (conttruck) נוהגת ועומדת נכון. שימוש: [TC3D_DIST=<dist>] node tests/city/portquay.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
await page.goto(`${server.url}?test&tod=11&quality=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), C = T.api('city'), I = T.input, out = { foot: [], car: [] };
  T.step(2); T.api('traffic').setDensity(0);
  if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); }
  // קו המים: יבשה ב-1194 ומים ב-1193 לכל אורך הקיר
  out.edge = []; for (let z = 2580; z < 3000; z += 20) if (W.heightAt(1194, z) < 2.5 || W.heightAt(1193, z) > 0.5) out.edge.push(z);
  // הגובה שמעל קרקע הפיזיקה שבו מצוירים הרציף, הנתיבים ודרך המסוף
  out.lift = [[1198, 2700], [1208, 3020], [1232, 2700], [1290, 2597.5], [1291.5, 2767.5], [1395, 3050], [1250, 3085], [1340, 3055]].map(([x, z]) => +C.standLift(x, z).toFixed(3));
  const walk = (x, z0, z1) => {
    P.teleport(x, z0, z1 > z0 ? Math.PI : 0); T.stepOnly(20); I.hold('up'); I.hold('boost');
    const o = { x, from: z0, dy: 0, dx: 0, low: 99 }, sg = Math.sign(z1 - z0);
    for (let t = 0; t < 120; t += 0.5) { T.stepOnly(30); const p = P.position(); o.dy = Math.max(o.dy, Math.abs(p.y - W.raycastGround(p.x, p.z))); o.dx = Math.max(o.dx, Math.abs(p.x - x)); o.low = Math.min(o.low, p.y); o.z = p.z; if ((p.z - z1) * sg >= 0) { o.ok = true; break; } }
    I.clear(); return o;
  };
  out.foot.push(walk(1197.6, 2582, 2990), walk(1213.3, 2752, 2628));
  // (z 2628–2755: מעבר לזה, בשני הקצוות, הגוררים החיים של הנמל פונים, והם מכשול אמיתי)
  // משאית המכולות: בין רגלי העגורנים, ואחר כך החוצה מהחצר אל הכביש
  P.teleport(1213.2, 2596, Math.PI); T.stepOnly(5);
  const id = V.spawn('conttruck', { x: 1213.2, z: 2600, heading: Math.PI }, {}), vid = id && id.id ? id.id : id;
  P.enter ? P.enter(vid) : 0; for (let i = 0; i < 40 && P.vehicle() !== vid; i++) T.stepOnly(30);
  out.mode = P.vehicle() === vid; out.wheels = (() => { const o = V.object3d(vid); const w = o.children.find((c) => c.isInstancedMesh); return w ? w.count : 0; })();
  const drive = (x0, z0, h, done) => {
    V.teleport(vid, { x: x0, z: z0, heading: h }); T.stepOnly(40); const o = { from: [x0, z0], bump: 0, off: 0 };
    for (let t = 0; t < 60; t += 0.1) { const g = V.get(vid); if (Math.abs(g.speed) > 12) I.release('up'); else I.hold('up'); T.stepOnly(6); const q = V.get(vid); if (t > 1) o.bump = Math.max(o.bump, Math.abs(q.y - W.raycastGround(q.x, q.z))); o.at = [+q.x.toFixed(1), +q.z.toFixed(1)]; if (done(q)) { o.ok = true; break; } }
    I.clear(); I.hold('handbrake'); T.stepOnly(150); I.clear(); return o;
  };
  out.car.push(drive(1213.2, 2600, Math.PI, (q) => q.z > 2755), drive(1250, 2597.5, Math.PI / 2, (q) => q.x > 1296));
  return out;
});
ok('הקיר ישר: יבשה ומים בדיוק משני צדיו', r.edge.length === 0, JSON.stringify(r.edge));
ok('המשטחים רשומים בגובה המצויר', r.lift.every((v) => v >= 0.05 && v < 0.3), JSON.stringify(r.lift));
ok('הולכים לאורך הרציף ומתחת לעגורנים, הלוך ושוב', r.foot.every((q) => q.ok && q.dy < 0.3 && q.low > 2.4 && q.dx < 1.2), JSON.stringify(r.foot));
ok('משאית מכולות: נוהגים בה, 6 גלגלים', r.mode && r.wheels === 6, `${r.mode} ${r.wheels}`);
ok('נוסעים בין רגלי העגורנים ויוצאים לרחוב', r.car.every((q) => q.ok && q.bump < 0.4), JSON.stringify(r.car));
ok('בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.();
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
