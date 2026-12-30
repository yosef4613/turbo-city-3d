#!/usr/bin/env node
// שורות מוקלטות של אנשים בחדרים: יש הקלטה → audio.say עם המפתח של התור והשם; אין הקלטה או שמישהו מדבר → כתובית, כמו קודם. TC3D_DIST=<בנייה> node tests/city/rooms_voice.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const queue = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/voices/QUEUE.json'), 'utf8')).queue.map((q) => [q.key, q.text]));
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = []; page.setDefaultTimeout(200000); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const talk = (building, id, mode) => page.evaluate(async ({ building, id, mode }) => {
    const T = window.__TC3D, RM = T.api('city').rooms(), A = T.api('audio'), said = [], old = { r: A.recorded, s: A.say, k: A.speaking };
    if (!RM.inside() || RM.building() !== building) { if (RM.inside()) RM.exit(); await RM.enter(building, { force: true }); }
    A.recorded = () => mode !== 'none'; A.speaking = () => mode === 'busy'; A.say = (who, text, o) => { said.push({ who, text, ...o }); return 'vo'; };
    try { const p = RM.R().people.get(id), a = p.anim, x = p.x ?? a.x, z = p.z ?? a.z; let hint = null; for (let k = 0; k < 24 && !(hint && String(hint).includes('talk:' + id)); k++) { const t = k * 0.8, r = 0.8 + (k % 3) * 0.3; RM.walkTo ? RM.walkTo(x + Math.cos(t) * r, z + Math.sin(t) * r) : RM.R().move({ x: x + Math.cos(t) * r, z: z + Math.sin(t) * r, yaw: 0 }); T.step(4); hint = RM.near ? RM.near() : null; if (hint && hint.id) hint = hint.id; } T.input.tap('action'); T.step(2); return { hint, said }; } finally { A.recorded = old.r; A.say = old.s; A.speaking = old.k; }
  }, { building, id, mode });
  for (const [b, id, f] of [['metal', 'cutter', 'metal'], ['customs', 'red', 'customs'], ['hq2', 'clerk1', 'hq']]) {
    const r = await talk(b, id, 'rec'), s = r.said[0]; ok(`${b} · ${id}: הקול עם המפתח והטקסט של התור`, s && s.lineId.startsWith(`room.${f}.${id}.`) && queue.get(s.lineId) === s.text && s.who, JSON.stringify(r));
    const n = await talk(b, id, 'none'), k = await talk(b, id, 'busy'); ok(`${b} · ${id}: בלי הקלטה, וכשמישהו מדבר — כתובית בלבד`, !n.said.length && !k.said.length);
  }
  ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
