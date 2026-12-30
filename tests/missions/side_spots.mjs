// המקומות של סיפורי הצד מלמעלה: על כל נקודת התחלה וכל סימן בעולם — האם משהו של העיר כבר עומד שם (דוכן, גדר, רכב, עמוד).
// מקום שנוסף לעיר אחרי שהסיפור נכתב לא מפיל אף בדיקה אחרת: "שוק הדגים" עמד על הדוכן של הלל, והסיפור עדיין הושלם.
//   node tests/missions/side_spots.mjs [--dist=<בנייה>] [--only=book,key] [--shots=<תיקייה>]     (צילום מלמעלה, 34 מ' רוחב, לכל מקום)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const only = arg('only').split(',').filter(Boolean), SH = arg('shots'), read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
if (SH) fs.mkdirSync(SH, { recursive: true });
const dir = path.join(ROOT, 'data/story/side'), L = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) for (const s of (read('data/story/side/' + f).stories || [read('data/story/side/' + f)])) {
  if (only.length && !only.includes(s.id)) continue;
  const add = (n, a) => { if (a && Number.isFinite(a.x) && !L.some((q) => q.id === s.id && Math.hypot(q.x - a.x, q.z - a.z) < 1)) L.push({ id: s.id, n, x: a.x, z: a.z }); };
  add('התחלה', s.start.at); for (const w of s.world || []) if (w.prop || w.npc) add(w.id, w.at);
}
// דוכני הדיג: נבנים רק כשמתקרבים, ולכן לא בטבלת ההתנגשויות של העיר
const life = read('data/fishing/life.json'), stands = []; const walk = (o, p) => { if (!o || typeof o !== 'object') return; if (Number.isFinite(o.x) && Number.isFinite(o.z)) stands.push([p, o.x, o.z]); for (const k of Object.keys(o)) walk(o[k], p ? p + '.' + k : k); }; walk(life, '');
let bad = 0;
for (const q of L) for (const [n, x, z] of stands) { const d = Math.hypot(q.x - x, q.z - z); if (!/^fish/.test(q.id) && d < 5) { bad++; console.log(`✗ ${q.id}.${q.n} (${q.x}, ${q.z}) — ${d.toFixed(1)} מ' מדוכן הדיג ${n}`); } }
// שני סיפורים על אותו מקום
const st = L.filter((q) => q.n === 'התחלה'); for (const a of st) for (const b of st) if (a.id < b.id && Math.hypot(a.x - b.x, a.z - b.z) < 6) { bad++; console.log(`✗ ${a.id} ו-${b.id} מתחילים באותו מקום`); }
if (SH) {
  const server = await serve(path.resolve(arg('dist') || path.join(ROOT, 'dist')), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 480, height: 480 } }); p.setDefaultTimeout(240000);
  await p.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await p.addStyleTag({ content: '.tcui{display:none!important}' });
  for (const q of L.filter((a, i) => !L.slice(0, i).some((c) => c.id === a.id && Math.hypot(c.x - a.x, c.z - a.z) < 14))) {
    await p.evaluate(async ({ x, z }) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) P.exit(true); P.teleport(x + 2, z + 2, 0); for (let i = 0; i < 12; i++) { T.step(8); await new Promise((r) => setTimeout(r, 30)); }
      const y = P.position().y; T.api('render').setCameraOverride({ x, y: y + 24, z: z + 12, lx: x, ly: y, lz: z, fov: 50 }); T.step(6); T.render(); }, q);
    await p.screenshot({ path: path.join(SH, `${q.id}_${q.n === 'התחלה' ? '0' : q.n}.jpg`), type: 'jpeg', quality: 80 });
  }
  await b.close(); server.close && server.close();
}
console.log(`side_spots: ${L.length} מקומות, ${bad} התנגשויות`); process.exit(bad ? 1 : 0);
