#!/usr/bin/env node
// r4-gfx-inside2 — הגדר והקירות של הסניף, המתחם והמטה לא חוסמים כלום: כבישים, נקודות ומסלולים של g3–g5, הגעה ברכב מהכביש, ושמירה ישנה עם רכב על קו הגדר.
// TC3D_DIST=<בנייה> node tests/inside2/fence.mjs
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), J = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
const pts = [], raw = J('data/story/missions_growth.json'), isUV = (a) => Array.isArray(a) && a.length >= 2 && typeof a[0] === 'number' && typeof a[1] === 'number';
const walk = (o, p, site) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach((v, i) => walk(v, p + '.' + i, site));
  if (typeof o.site === 'number') site = o.site;
  if (typeof o.u === 'number' && typeof o.v === 'number' && site >= 3) pts.push({ p, site, a: [[o.u + (o.stand0 || 0), o.v + (o.stand1 || 0)]], car: /parkCar|stop|travel|\.to$/.test(p) });
  if (Array.isArray(o.way) && isUV(o.way[0]) && site >= 3) pts.push({ p: p + '.way', site, a: o.way, car: true, path: true });
  if (Array.isArray(o.cars) && site >= 3) o.cars.forEach((c, i) => isUV(c.from) && pts.push({ p: `${p}.cars.${i}(${c.type})`, site, a: [c.from], car: true }));
  if (Array.isArray(o.stand) && o.at && typeof o.at.u === 'number') { o.at.stand0 = o.stand[0]; o.at.stand1 = o.stand[1]; } // עומדים ליד החפץ, לא בתוכו
  for (const k in o) walk(o[k], p + '.' + k, site); };
for (const m of (Array.isArray(raw) ? raw : Object.values(raw.missions || raw))) if (m && m.id) walk(m, m.id, 0);
const w = J('data/world/world.json'), roads = []; for (const e of w.roads.edges) if (!e.bridge) roads.push({ w: (w.roads.classes[e.cls] || {}).width || 10, pts: e.pts });
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 480, height: 270 } }); pg.setDefaultTimeout(400000);
await pg.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12'); await pg.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
const R = await pg.evaluate(async ({ pts, roads }) => {
  const T = window.__TC3D, G = T.api('growth'), P = T.api('player'), V = T.api('vehicles'), out = []; T.api('traffic').setDensity(0); const nap = (m) => new Promise((q) => setTimeout(q, m));
  const add = (ok, t) => out.push([!!ok, t]);
  const L0 = G.lot(), F = { 3: { x: 2640, z: 1400, h: Math.PI / 2 }, 4: { x: L0.x, z: L0.z, h: L0.heading || 0 } }; F[5] = F[4];
  const at = (f, u, v) => ({ x: f.x + Math.cos(f.h) * u + Math.sin(f.h) * v, z: f.z + Math.sin(f.h) * u - Math.cos(f.h) * v });
  for (const st of [3, 4, 5]) {
    const f = F[st]; if (P.mode() !== 'foot' && P.exit) P.exit();
    // שמירה ישנה: הרכב חונה על קו הגדר לפני שהמתחם נבנה (שלב קודם), ואז נבנה סביבו
    let vid = null; const hv = 45, spots = st === 4 ? [[-45, hv], [-70, 0], [30, -hv], [0, hv]] : [];
    G.setStage(st - 1); T.step(10); await nap(300);
    for (const [u, v] of spots) { const q = at(f, u, v); P.teleport(q.x, q.z, 0); T.step(10);
      if (!P.vehicle()) { vid = V.spawn('sedan', { x: q.x, z: q.z, heading: 0 }, {}); P.enter(vid); T.step(60); } vid = P.vehicle(); V.teleport(vid, { x: q.x, z: q.z, heading: 0 }); T.step(20);
      G.setStage(st); for (let i = 0; i < 20; i++) { T.step(6); await nap(40); }
      const on = G.solidAt(q.x, q.z, 0.3), a = P.position(); let best = 0;
      for (const key of ['up', 'down']) { T.input.hold(key); for (let i = 0; i < 30; i++) { T.step(6); await nap(4); const p = P.position(); best = Math.max(best, Math.hypot(p.x - a.x, p.z - a.z)); } T.input.release(key); T.step(20); }
      const e = P.position(); add(best > 4 && Number.isFinite(e.x) && Math.abs(e.y - a.y) < 3, `שלב ${st}: רכב שמור על (${u},${v}) ${on ? 'על הגדר' : 'ליד הגדר'} — יוצא (${best.toFixed(1)} מ'; הוזז ${Math.hypot(a.x - q.x, a.z - q.z).toFixed(1)} מ')`); G.setStage(st - 1); T.step(10); await nap(200); }
    G.setStage(st); for (let i = 0; i < 25; i++) { T.step(6); await nap(40); }
    // כבישים: ציר ושתי שפות
    let bad = 0, n = 0, ex = ''; for (const r of roads) for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], D = Math.hypot(bx - ax, bz - az) || 1; for (let s = 0; s <= D; s += 2) { const x = ax + (bx - ax) * s / D, z = az + (bz - az) * s / D; if (Math.hypot(x - f.x, z - f.z) > 160) continue; for (const o of [-1, 0, 1]) { const q = o * (r.w / 2 - 1); n++; if (G.solidAt(x - (bz - az) / D * q, z + (bx - ax) / D * q, 0.9)) { bad++; ex = `${x.toFixed(0)},${z.toFixed(0)}`; } } } }
    add(!bad && n > 50, `שלב ${st}: ${n} נקודות על הכבישים סביב — ${bad} חסומות ${ex}`);
    for (const p of pts.filter((p) => p.site === st)) { let hit = ''; for (let i = 0; i < p.a.length; i++) { const A = p.a[i], B = p.path && p.a[i + 1] ? p.a[i + 1] : A, m = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]))); for (let s = 0; s < m; s++) { const u = A[0] + (B[0] - A[0]) * s / m, v = A[1] + (B[1] - A[1]) * s / m, q = at(f, u, v); if (G.solidAt(q.x, q.z, p.car ? 0.9 : 0.02)) hit = `${u.toFixed(1)},${v.toFixed(1)}`; } } add(!hit, `שלב ${st}: ${p.p} ${hit ? 'חסום ב-' + hit : 'פנוי'}`); }
    // הגעה ברכב: הצפה של תאי 1 מ' (שוליים 1.1) מהכביש אל כל נקודת רכב
    const H = 95, N = H * 2 + 1, seen = new Uint8Array(N * N), q = []; const free = (u, v) => { const k = at(f, u, v); return !G.solidAt(k.x, k.z, 1.1); };
    for (let u = -60; u <= 60; u += 2) { const v = st === 3 ? 27 : 60; if (free(u, v)) { seen[(v + H) * N + u + H] = 1; q.push([u, v]); } }
    while (q.length) { const [u, v] = q.pop(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = u + a, y = v + c; if (Math.abs(x) > H || y < -H || y > 70) continue; const k = (y + H) * N + x + H; if (seen[k]) continue; seen[k] = 2; if (free(x, y)) { seen[k] = 1; q.push([x, y]); } } }
    for (const p of pts.filter((p) => p.site === st && p.car && !p.path)) { const [u, v] = p.a[0].map(Math.round); let ok = false; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (seen[(v + c + H) * N + u + a + H] === 1) ok = true; add(ok, `שלב ${st}: ${p.p} — ${ok ? 'מגיעים ברכב מהכביש' : 'אין דרך לרכב'}`); }
    const s = G.site(); add(s && !s.failed && !(s.departs || []).some((d) => d.blocked > 5), `שלב ${st}: כלי הצי יוצאים — ${JSON.stringify((s && s.departs) || [])}`);
  }
  return out;
}, { pts, roads });
let bad = 0; for (const [ok, t] of R) { if (!ok) bad++; console.log((ok ? '✓ ' : '✗ ') + t); } console.log(`${R.length - bad}/${R.length}`); await b.close(); process.exit(bad ? 1 : 0);
