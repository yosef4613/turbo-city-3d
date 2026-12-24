#!/usr/bin/env node
// אי הדקל והגשר האדום (r4-island): node — צורת האי, כבישים, מגרשים, שיפוע הגשר, עבודות ופעילויות;
// דפדפן (?test) — city.island(), המפה, GPS, נהיגה אמיתית על הגשר, תנועה, טעינה ושחרור, צללית, F4, הרמפה ו"סיבוב האי".
// שימוש: node tests/city/island.mjs [--node-only]   · TC3D_DIST=<תיקיית בנייה> (אחרת dist/, שנבנה כאן)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { buildNet, loadWorldSync } from '../roads/lib.mjs';
import { PALM, PALM_R, PALM_RAMP, palmDist, palmXZ, palmSL, palmPlan, PALM_DISCS } from '../../src/shared/palm.js';
import { isWater, heightAt } from '../../src/shared/terrain.js';
import { deckLine } from '../../src/systems/city/island/bridge.js';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';
import { villaStops, palmStunt, palmRace } from '../../src/systems/missions/island.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let fails = 0;
const ok = (name, cond, info) => { console.log(`${cond ? '✓' : '✗'} ${name}${info != null && info !== '' ? ' — ' + info : ''}`); if (!cond) fails++; };

// ---------- node ----------
const world = loadWorldSync();
const { nodes, edges, classes } = world.roads;
{
  let land = 0, sea = 0, badL = 0, badS = 0;
  for (let x = PALM.C[0] - 360; x <= PALM.C[0] + 360; x += 6) for (let z = PALM.C[1] - 360; z <= PALM.C[1] + 360; z += 6) {
    const d = palmDist(x, z);
    if (d > 0.6) { land++; if (isWater(x, z) || !(heightAt(x, z) > 0)) badL++; }
    else if (d < -4 && Math.hypot(x - PALM.C[0], z - PALM.C[1]) < 330) { sea++; if (!isWater(x, z)) badS++; }
  }
  ok('צורת האי: palmDist מתאים לקרקע ולמים', land > 1000 && sea > 500 && !badL && !badS, `יבשה ${land} (חריגות ${badL}), ים ${sea} (חריגות ${badS})`);
}
const P = world.palm.roads;
const palmEdges = [...P.trunk, ...P.fronds, ...P.ring].map((i) => edges[i]);
{
  const wet = [];
  for (const e of palmEdges) {
    const hw = ((classes[e.cls] || {}).width || 10) / 2;
    for (let i = 1; i < e.pts.length; i++) {
      const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i], L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let t = 0; t <= 1; t += 0.25) for (const o of [-hw, 0, hw]) { const x = ax + (bx - ax) * t + nx * o, z = az + (bz - az) * t + nz * o; if (palmDist(x, z) <= 0) wet.push(e.name); }
    }
  }
  ok('אין כביש במים (חוץ מהגשר) — לכל רוחבו', !wet.length, [...new Set(wet)].join(', '));
  const adj = new Map();
  for (const e of edges) { (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a); }
  const seen = new Set([world.palm.hub]), q = [world.palm.hub];
  while (q.length) for (const n of adj.get(q.pop()) || []) if (!seen.has(n)) { seen.add(n); q.push(n); }
  const all = [edges[P.bridge], ...palmEdges];
  ok('כל קשתות האי והגשר מחוברות לרכיב אחד (עם העיר)', all.every((e) => seen.has(e.a) && seen.has(e.b)) && seen.size > nodes.length * 0.9, `${all.length} קשתות, ${seen.size}/${nodes.length} צמתים`);
}
const pl = palmPlan();
{
  const bad = [];
  for (const v of pl.lots) {
    const m = [-v.dir[1], v.dir[0]];
    const pt = (a, b) => [v.s + (m[0] * a * v.w) / 2 + (v.dir[0] * b * v.d) / 2, v.l + (m[1] * a * v.w) / 2 + (v.dir[1] * b * v.d) / 2];
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
      const [s, l] = pt(a, b), [x, z] = palmXZ(s, l);
      if (palmDist(x, z) <= 0) bad.push(`מגרש ${v.id} במים`);
      for (const e of palmEdges) {
        const hw = ((classes[e.cls] || {}).width || 10) / 2;
        for (let i = 1; i < e.pts.length; i++) {
          const [ax, az] = e.pts[i - 1], dx = e.pts[i][0] - ax, dz = e.pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) < hw) bad.push(`מגרש ${v.id} על ${e.name}`);
        }
      }
    }
  }
{ // המכוניות החונות: לא חופפות בית, שביל כניסה, דקל או פנס
  const PK = await import('../../src/shared/palm.js'), { villaLooks } = await import('../../src/systems/city/island/villaspec.js');
  const pl = PK.palmPlan(), look = villaLooks(), bad = [];
  for (const c of pl.parked) {
    const [x, z] = PK.palmXZ(c.s, c.l), f = [Math.sin(c.h), -Math.cos(c.h)];
    const hit = (q, m) => Math.abs((q[0] - x) * f[0] + (q[1] - z) * f[1]) < 2.265 + m && Math.abs((q[1] - z) * f[0] - (q[0] - x) * f[1]) < 0.915 + m;
    if (pl.trees.some((t) => hit(PK.palmXZ(t[0], t[1]), 0.35)) || pl.lamps.some((t) => hit(PK.palmXZ(t[0], t[1]), 0.25))) bad.push('עץ/פנס');
    pl.lots.forEach((v, i) => {
      const at = (u, w) => PK.palmXZ(v.s - v.dir[1] * u + v.dir[0] * w, v.l + v.dir[0] * u + v.dir[1] * w);
      for (let u = -v.w / 2; u <= v.w / 2; u += 0.5) if (hit(at(u, -v.d / 2), 0)) { bad.push('בית ' + v.id); break; }
      if (!v.tip) for (let w = -6.3; w <= -4; w += 0.4) if (hit(at(-2.2 * look[i].flip, w), 0.9)) { bad.push('שביל ' + v.id); break; }
    });
  }
  ok('מכוניות חונות: לא חוסמות בית, שביל, דקל או פנס', !bad.length, `${pl.parked.length} מכוניות ${bad.slice(0, 4)}`);
}
  ok('כל המגרשים על יבשה ולא על כביש', !bad.length && pl.lots.length > 60, `${pl.lots.length} מגרשים ${[...new Set(bad)].slice(0, 6).join(', ')}`);
}
const B = buildNet(world);
const D = deckLine(B.net);
{
  let g = 0;
  for (let u = 0; u + 4 <= D.L; u += 2) g = Math.max(g, Math.abs(D.at(u + 4).y - D.at(u).y) / 4);
  ok('שיפוע הגשר ≤ 7.1%', g <= 0.071, `${(g * 100).toFixed(2)}%, אורך ${Math.round(D.L)} מ'`);
}
const rn = createRoadNet(world.roads);
{
  const vs = villaStops(rn);
  ok('כתובות וילות: על כביש באי, "סמטת … N, אי הדקל", בלי כפילות', vs.length === pl.lots.length && vs.every((v) => palmDist(v.x, v.z) > 0 && /^סמטת .+ \d+, אי הדקל$/.test(v.label)) && new Set(vs.map((v) => v.label)).size === vs.length, `${vs.length}, למשל ${vs[0] && vs[0].label}`);
  const s = palmStunt(), R = PALM_RAMP, end = [R.x + Math.sin(R.heading) * R.len, R.z - Math.cos(R.heading) * R.len];
  const spots = [[R.x, R.z], end, [s.landing.x, s.landing.z], [R.x + Math.sin(R.heading) * 60, R.z - Math.cos(R.heading) * 60], [R.x + Math.sin(R.heading) * 95, R.z - Math.cos(R.heading) * 95]];
  ok('קפיצה: הרמפה ואזור הנחיתה (עד 95 מ\') על האי', spots.every(([x, z]) => palmDist(x, z) > 0), spots.map(([x, z]) => Math.round(palmDist(x, z))).join(','));
  const r = palmRace();
  ok('"סיבוב האי": זינוק ונקודות ביקורת על כביש, ≥ 1.5 ק"מ', [r.start, ...r.checkpoints].every((c) => rn.nearest(c.x, c.z, { maxDist: 8 })) && r.length >= 1500, `${r.checkpoints.length} נקודות, ${r.length} מ'`);
}

// ---------- עבודות: מונית ומשלוחים אל האי (עם מנוע מדומה) ----------
{
  const { makeTaxiJob } = await import('../../src/systems/missions/jobs/taxi.js');
  const { createDelivery } = await import('../../src/systems/missions/jobs/delivery.js');
  const side = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/side.json'), 'utf8'));
  const dlvCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/jobs/delivery.json'), 'utf8'));
  let seed = 1;
  const rng = { next: () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; } };
  const poi = (id) => world.poi.find((p) => p.id === id) || null;
  const prom = poi('promenade');
  const E = { rng: () => rng, pos: () => prom, isPhase: () => false, env: () => ({ net: rn }), isWater, place: (p) => (typeof p === 'string' ? poi(p) : p),
    api: (n) => (n === 'world' ? { poi, district: () => null } : n === 'economy' ? { jobs: () => [] } : {}) };
  const choosePoi = (list) => { const c = list.filter(poi); return c[Math.floor(rng.next() * c.length)]; };
  const h = (here) => ({ here, choosePoi, poiName: (id) => (poi(id) ? poi(id).name : id), heb: (a, b) => a + b, base: { title: 'מונית' }, variants: side.jobs.taxi.variants });
  const rides = new Map();
  let n = 0;
  for (const here of [prom, poi('palm_hotel')]) for (let i = 0; i < 300; i++) {
    seed = 1000 + i * 7919;
    const def = makeTaxiJob(E, side.jobs.taxi, h(here)); n++;
    const t = def.steps[0].taxi;
    if (t.ride.startsWith('isle.')) rides.set(t.ride, def);
  }
  const bad = [...rides.values()].filter((d) => { const s = d.steps[0]; return !E.place(s.pickup) || !E.place(s.dropoff) || !(palmDist(E.place(s.pickup).x, E.place(s.pickup).z) > 0 || palmDist(E.place(s.dropoff).x, E.place(s.dropoff).z) > 0) || !s.taxi.lines.board || !s.taxi.lines.thanks; });
  ok('מונית: נוסעים אל האי וממנו, עם טקסטים', rides.size === 7 && !bad.length, `${[...rides.keys()].join(', ')} (${n} הגרלות)`);
  const dlv = createDelivery(E, dlvCfg, side.jobs.delivery, () => ({}));
  const kinds = { villa: null, hotel: null, marina: null };
  for (const k of Object.keys(kinds)) { seed = 77; const d = dlv.makeJob(prom, { shop: 'table', types: ['pizza'], island: k }); kinds[k] = d.dlv.stops[0]; }
  ok('משלוחים: לווילה (כתובת), למלון ולמרינה — זמן לפי הדרך דרך הגשר', Object.values(kinds).every((s) => palmDist(s.x, s.z) > 0 && s.label.endsWith(', אי הדקל') && s.dist > 1500), Object.values(kinds).map((s) => `${s.label} (${s.dist} מ', ${s.time} שנ')`).join(' · '));
  let isle = 0;
  for (let i = 0; i < 400; i++) { seed = 5 + i * 104729; const d = dlv.makeJob(prom); if (palmDist(d.dlv.stops[0].x, d.dlv.stops[0].z) > 0) isle++; }
  ok('משלוחים: חלק מהדלתות באי (10%–35%)', isle > 40 && isle < 140, `${isle}/400`);
}

// ---------- המפה (mapdata.js, עם Path2D ריק) ----------
{
  globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
  const { buildMap } = await import('../../src/systems/ui/mapdata.js');
  const M = buildMap(world);
  const ids = ['palm_island', 'palm_marina', 'palm_hotel', 'bay_light', 'red_bridge'];
  const got = M.pois.filter((p) => ids.includes(p.id));
  const d = M.districts.find((x) => x.id === PALM.id);
  ok('במפה: 5 התוויות, ושם הרובע על האי', got.length === 5 && got.every((p) => p.name) && !!M.palm && d && d.n >= 4 && palmDist(d.lx, d.lz) > 0, `${got.map((p) => p.name).join(', ')} · תווית הרובע ב-(${d && d.lx}, ${d && d.lz}), ${d && d.n} דגימות`);
}

// ---------- דפדפן ----------
if (!process.argv.includes('--node-only')) {
  const { chromium } = await import('playwright');
  const { serve } = await import('../../tools/serve.mjs');
  let dist = process.env.TC3D_DIST;
  if (!dist) { execSync('npx vite build --logLevel warn', { cwd: ROOT, stdio: 'inherit' }); dist = path.join(ROOT, 'dist'); }
  const t0 = Date.now();
  const server = await serve(path.resolve(dist), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  page.setDefaultTimeout(100000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /אי הדקל/.test(m.text())) errors.push(m.text()); });
  const mark = (s) => { if (process.env.VERBOSE) console.log(`… ${s} ${((Date.now() - t0) / 1000).toFixed(1)}s`); };
  try {
    await page.goto(`${server.url}?test&nosave&tod=12&rq=low&q=low`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
    mark('ready');
    await page.evaluate(() => {
      const T = window.__TC3D;
      // צעדים בלי ציור; ו"פריימים" (טעינת הגרסה הקרובה רצה בציור)
      window.__isl = {
        run: (n) => { for (let i = 0; i < n; i++) T.input.tap('__noop'); },
        car: (x, z, heading) => { const P = T.api('player'); P.teleport(x, z, heading); const vid = T.api('vehicles').spawn('sedan', { x, z, heading }, { driver: 'none' }); P.enter(vid); for (let i = 0; i < 600 && P.mode() !== 'drive'; i++) T.input.tap('__noop'); return vid; },
        frames: async (n) => { for (let i = 0; i < n; i++) { T.step(16); await new Promise((r) => setTimeout(r, 30)); } },
      };
    });
    const base = await page.evaluate(async () => {
      const T = window.__TC3D, C = T.api('city'), H = window.__isl;
      const I = C.island && C.island();
      const w = T.api('world');
      const ids = ['palm_island', 'palm_marina', 'palm_hotel', 'bay_light', 'red_bridge'];
      const pois = ids.filter((i) => w.poi(i));
      const d = w.district(...[w.poi('palm_hotel').x, w.poi('palm_hotel').z]);
      return { has: !!I, pois: pois.length, district: d && d.name, info: I && I.info(), ramp: C.heightOnRoad(I.ramp.x + Math.sin(I.ramp.heading) * 8, I.ramp.z - Math.cos(I.ramp.heading) * 8) };
    });
    ok('city.island() קיים, חמשת המקומות בעולם, רובע "אי הדקל"', base.has && base.pois === 5 && base.district === PALM.name, JSON.stringify({ pois: base.pois, district: base.district, deck: base.info && base.info.deck }));
    ok('הרמפה בפיזיקה (סיפון משופע)', base.ramp > PALM.Y + 0.9 && base.ramp < PALM.Y + 1.6, String(base.ramp));

    // GPS מהטיילת לכל אחד מחמשת המקומות — על הגשר
    const mid = D.at(D.L / 2);
    const gps = await page.evaluate((mid) => {
      const T = window.__TC3D, U = T.api('ui'), w = T.api('world'), H = window.__isl;
      const prom = w.poi('promenade');
      T.api('player').teleport(prom.x, prom.z, 0); H.run(5);
      return ['palm_island', 'palm_marina', 'palm_hotel', 'bay_light', 'red_bridge'].map((id) => {
        const p = w.poi(id);
        U.setGps({ x: p.x, z: p.z, kind: 'user', label: p.name });
        const g = U.gps();
        let near = 1e9;
        if (g) for (let i = 1; i < g.pts.length; i++) { const [ax, az] = g.pts[i - 1], dx = g.pts[i][0] - ax, dz = g.pts[i][1] - az, t = Math.max(0, Math.min(1, ((mid.x - ax) * dx + (mid.z - az) * dz) / (dx * dx + dz * dz || 1))); near = Math.min(near, Math.hypot(mid.x - ax - dx * t, mid.z - az - dz * t)); }
        // היעד "הגשר האדום" הוא אמצע הגשר (קצת לפני אמצע הקשת)
        return { id, len: g && Math.round(g.len), near: Math.round(near), end: g ? Math.round(Math.hypot(g.pts[g.pts.length - 1][0] - p.x, g.pts[g.pts.length - 1][1] - p.z)) : null };
      });
    }, { x: mid.x, z: mid.z });
    await page.evaluate(() => window.__TC3D.api('ui').setGps(null));
    ok('GPS מהטיילת לכל 5 המקומות עובר על הגשר', gps.every((r) => r.len > 500 && (r.near < 10 || (r.id === 'red_bridge' && r.end < 25)) && r.end < 25), gps.map((r) => `${r.id} ${r.len}מ' (מאמצע הגשר ${r.near})`).join(' · '));
    mark('gps');

    // נהיגה אמיתית על הגשר מצד לצד (pure pursuit על ציר הגשר, בנתיב הימני)
    const line = [];
    for (let u = 0; u <= D.L; u += 4) { const c = D.at(u); line.push([c.x - c.tz * 4, c.z + c.tx * 4, c.y]); }
    const last = D.at(D.L), inward = palmXZ(PALM.base - 30, 4);
    line.push([inward[0], inward[1], PALM.Y]);
    const drive = await page.evaluate(async (line) => {
      const T = window.__TC3D, H = window.__isl, P = T.api('player'), V = T.api('vehicles'), TR = T.api('traffic');
      const a = line[2], b = line[6];
      // הרכב שהשחקן כבר נוהג בו (המשחק מתחיל ברכב), מוצב בתחילת הגשר
      const h0 = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
      const vid = P.vehicle() || H.car(a[0], a[1], h0);
      V.teleport(vid, { x: a[0], z: a[1], heading: h0 }); H.run(60);
      let k = 0, low = 0, far = 0, n = 0, maxKmh = 0, wet = 0;
      while (k < line.length - 4 && n < 5000) {
        const g = V.get(vid);
        let best = k, bd = 1e9;
        for (let j = k; j < Math.min(line.length, k + 25); j++) { const d = Math.hypot(line[j][0] - g.x, line[j][1] - g.z); if (d < bd) { bd = d; best = j; } }
        k = best;
        const t = line[Math.min(line.length - 1, k + 5)];
        let al = Math.atan2(t[0] - g.x, -(t[1] - g.z)) - g.heading;
        al = Math.atan2(Math.sin(al), Math.cos(al));
        if (n % 30 === 0) TR.clearArea(g.x, g.z, 250);
        V.setControls(vid, { throttle: g.speed < 24 ? 0.7 : 0.1, brake: 0, steer: Math.max(-1, Math.min(1, al * 2.2)), handbrake: 0 });
        H.run(1); n++;
        const g2 = V.get(vid);
        // הגובה מול הסיפון (על הקטע שמעל המים)
        if (k < line.length - 6 && g2.y < line[k][2] - 0.6) low++;
        if (bd > 9) far++;
        if ((V.telemetry(vid) || {}).inWater) wet++;
        maxKmh = Math.max(maxKmh, g2.speed * 3.6);
      }
      const g = V.get(vid);
      const out = { done: k >= line.length - 5, k, of: line.length, low, far, wet, n, kmh: Math.round(maxKmh), at: [Math.round(g.x), Math.round(g.z)], onIsland: T.api('city').island().onIsland(g.x, g.z) };
      return out;
    }, line);
    ok('נהיגה אמיתית על הגשר מצד לצד בלי נפילה', drive.done && !drive.low && !drive.wet && !drive.far && drive.onIsland, JSON.stringify(drive));
    mark('drive');

    // תנועה על קשת הגשר לאורך זמן (השחקן עומד בקצה הדרומי של הגשר, בצד; כלי רכב של התנועה לא מופיעים על גשר — הם מגיעים בנסיעה)
    const stand = [[360, 956]];
    const traffic = await page.evaluate(async ({ line, stand }) => {
      const T = window.__TC3D, H = window.__isl, P = T.api('player'), V = T.api('vehicles');
      if (P.mode() === 'drive') { P.exit(); for (let i = 0; i < 900 && P.mode() !== 'foot'; i++) H.run(1); }
      const seen = new Set(); let samples = 0, withCar = 0;
      for (const [x, z] of stand) {
        P.teleport(x, z, 0);
        for (let s = 0; s < 40; s++) {
          H.run(180);
          let here = 0;
          for (const v of V.list()) {
            if (v.driver !== 'ai') continue;
            for (let i = 2; i < line.length - 3; i++) if (Math.hypot(v.x - line[i][0], v.z - line[i][1]) < 12) { seen.add(v.id); here++; break; }
          }
          samples++; if (here) withCar++;
        }
      }
      return { cars: seen.size, samples, withCar };
    }, { line, stand });
    ok('יש תנועה על הגשר לאורך זמן', traffic.cars >= 3 && traffic.withCar >= 6, JSON.stringify(traffic));
    mark('traffic');

    // אוניות, טעינה ושחרור של הגרסה הקרובה, צללית בקריאה אחת
    const lod = await page.evaluate(async (c) => {
      const T = window.__TC3D, H = window.__isl, P = T.api('player');
      const I = T.api('city').island();
      const fleet = T.state().traffic.transit.fleet.filter((s) => ['אוניית המפרץ', 'דג הזהב', 'הדקל'].includes(s.name));
      P.teleport(c[0], c[1], 0); await H.frames(3);
      for (let i = 0; i < 40 && !I.ready(); i++) await H.frames(1);
      const near = I.info().near;
      let far = null, root = null;
      T.api('render').scene().traverse((o) => { if (o.name === 'city-island-far') far = o; if (o.name === 'city-island') root = o; });
      const ramp = root.children.some((m) => m.name === 'city-island-ramp');
      P.teleport(3300, 700, 0); for (let i = 0; i < 20 && I.info().near; i++) await H.frames(1); // המשחק בודק מרחק פעם ב-15 פריימים
      return {
        fleet, near, ramp, after: I.info().near, meshesAfter: root.children.length,
        far: far && { mesh: far.isMesh, children: far.children.length, groups: far.geometry.groups.length, multi: Array.isArray(far.material), tris: far.geometry.attributes.position.count / 3 },
      };
    }, palmXZ(0, 0));
    ok('שלושה כלי שיט בנתיב מתחת לגשר', lod.fleet.length === 3, JSON.stringify(lod.fleet.map((s) => [s.name, s.ph, s.x, s.z])));
    ok('הגרסה הקרובה נטענת כשמתקרבים (עם הרמפה)', lod.near && lod.near.chunks >= 4 && lod.near.left === 0 && lod.ramp, JSON.stringify(lod.near));
    ok('ומשתחררת כשמתרחקים', !lod.after && lod.meshesAfter === 0, String(lod.meshesAfter));
    ok('הצללית הרחוקה — רשת אחת, קריאת ציור אחת', lod.far && lod.far.mesh && !lod.far.children && !lod.far.multi && lod.far.groups <= 1, JSON.stringify(lod.far));
    mark('lod');

    // F4: ראשונים ברשימה, והקפיצה מניחה על הכביש
    const warp = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__isl, P = T.api('player'), C = T.api('city'), w = T.api('world');
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', bubbles: true }));
      const names = [...document.querySelectorAll('button')].map((b) => (b.firstChild && b.firstChild.textContent) || '').filter(Boolean);
      const want = ['אי הדקל', 'מרינת הדקל', 'מלון הדקל', 'פנס המפרץ', 'הגשר האדום'];
      const i0 = names.indexOf(want[0]);
      const res = [];
      for (const name of want) {
        if (!document.querySelector('input[placeholder="חיפוש מקום…"]').offsetParent) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', bubbles: true }));
        const b = [...document.querySelectorAll('button')].find((x) => x.firstChild && x.firstChild.textContent === name);
        b.click(); H.run(30);
        const p = P.position(), r = C.nearestRoad(p.x, p.z, 50), deck = C.heightOnRoad(p.x, p.z);
        res.push({ name, road: r ? Math.round(Math.hypot(r.x - p.x, r.z - p.z)) : null, y: Math.round(p.y * 10) / 10, deck, wet: w.isWater(p.x, p.z) && !deck });
      }
      return { top: want.map((n) => names.indexOf(n) - i0), res };
    });
    ok('F4: האי, המרינה, המלון, פנס המפרץ והגשר בראש הרשימה', warp.top.join() === '0,1,2,3,4', warp.top.join());
    ok('F4: הקפיצה מניחה על הכביש', warp.res.every((r) => r.road != null && r.road <= 4 && !r.wet && r.y >= (r.deck || PALM.Y) - 0.6), warp.res.map((r) => `${r.name}: ${r.road}מ', y=${r.y}`).join(' · '));
    mark('f4');

    // הקפיצה: תאוצה על הטבעת, טסים מהרמפה ונוחתים על הרחבה
    const approach = [];
    { const a0 = -(PALM.RA - 3.6) * Math.PI / 180; for (let m = 130; m > 0; m -= 5) { const a = a0 + m / PALM.R; approach.push(palmXZ(PALM.R * Math.cos(a), PALM.R * Math.sin(a))); }
      for (let m = 0; m <= 60; m += 5) approach.push([PALM_RAMP.x + Math.sin(PALM_RAMP.heading) * m, PALM_RAMP.z - Math.cos(PALM_RAMP.heading) * m]); }
    const jump = await page.evaluate(async (path) => {
      const T = window.__TC3D, H = window.__isl, P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), I = C.island(), R = I.ramp;
      const fx = Math.sin(R.heading), fz = -Math.cos(R.heading);
      const out = [];
      T.api('economy').unlock('stunts');
      const seq = (T.events(1)[0] || {}).seq || 0;
      for (const kmh of [75, 100]) {
        const [x, z] = path[0], h = Math.atan2(path[2][0] - x, -(path[2][1] - z));
        const vid = P.vehicle() || H.car(x, z, h);
        V.repair(vid); V.teleport(vid, { x, z, heading: h }); H.run(30);
        let air = 0, land = null, wet = false, top = 0, k = 0, off = 0;
        for (let n = 0; n < 800; n++) {
          const g = V.get(vid), along = (g.x - R.x) * fx + (g.z - R.z) * fz;
          if (n % 30 === 0) T.api('traffic').clearArea(g.x, g.z, 200);
          let bd = 1e9;
          for (let j = k; j < Math.min(path.length, k + 12); j++) { const d = Math.hypot(path[j][0] - g.x, path[j][1] - g.z); if (d < bd) { bd = d; k = j; } }
          const t = path[Math.min(path.length - 1, k + 3)];
          let al = Math.atan2(t[0] - g.x, -(t[1] - g.z)) - g.heading; al = Math.atan2(Math.sin(al), Math.cos(al));
          if (along > -30 && along < 0) off = Math.max(off, Math.abs((g.x - R.x) * -fz + (g.z - R.z) * fx));
          V.setControls(vid, { throttle: along < R.len && g.speed * 3.6 < kmh ? 1 : 0, brake: along > R.len + 4 && !V.telemetry(vid).airborne ? 1 : 0, steer: along < R.len ? Math.max(-1, Math.min(1, al * 2.2)) : 0, handbrake: 0 });
          H.run(1);
          const tel = V.telemetry(vid);
          if (tel.airborne) { air++; top = Math.max(top, V.get(vid).y); } else if (air > 5 && land == null) land = along;
          if (tel.inWater) wet = true;
          if (land != null && Math.abs(V.get(vid).speed) < 1) break;
        }
        const g = V.get(vid);
        out.push({ kmh, off: Math.round(off * 10) / 10, air: Math.round((air / 60) * 100) / 100, land: land && Math.round(land - R.len), top: Math.round(top * 10) / 10, rest: Math.round((g.x - R.x) * fx + (g.z - R.z) * fz), wet, onIsland: I.onIsland(g.x, g.z) });
      }
      const got = T.events(400).filter((e) => e.type === 'activity:stunt' && e.seq > seq).map((e) => e.payload.id);
      return { runs: out, got };
    }, approach);
    ok('הקפיצה נרשמת (activity:stunt) אחרי טיסה אמיתית', jump.got.includes('stunt_palm'), jump.got.join());
    ok('קפיצה אמיתית מהרמפה ונחיתה בטוחה על האי', jump.runs.every((j) => j.air > 0.3 && !j.wet && j.onIsland), JSON.stringify(jump.runs));
    mark('jump');

    // "סיבוב האי": מתחיל, והזינוק על הגשר בגובה הסיפון
    await page.evaluate((s) => { window.__race = s; }, palmRace().start);
    const race = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__isl, P = T.api('player'), M = T.api('missions'), EC = T.api('economy');
      EC.unlock('jobs:races');
      const R = window.__race, h = R.heading;
      P.teleport(R.x, R.z, h); if (P.vehicle()) { T.api('vehicles').repair(P.vehicle()); T.api('vehicles').teleport(P.vehicle(), { x: R.x, z: R.z, heading: h }); }
      H.run(60);
      const ok = M.start('race:race_palm', { force: true });
      H.run(120);
      const p = P.position();
      return { ok: !!ok, active: M.active() && M.active().id, y: Math.round(p.y * 10) / 10, mode: P.mode() };
    });
    ok('"סיבוב האי" מתחיל, והזינוק על סיפון הגשר', race.active === 'race:race_palm' && race.y > 3 /* שם הקרקע כבר מתחת לפני הים — רק הסיפון גבוה כל כך */, JSON.stringify(race));
    mark('race');
  } catch (e) { ok('ריצת הדפדפן', false, e.message.slice(0, 300)); }
  ok('אין שגיאות בקונסול', !errors.length, [...new Set(errors)].slice(0, 5).join(' | '));
  console.log(`זמן דפדפן: ${((Date.now() - t0) / 1000).toFixed(0)} שנ'`);
  await browser.close(); await server.close();
}
console.log(fails ? `\nאי הדקל: ${fails} כשלים` : '\nאי הדקל: הכל עבר');
process.exitCode = fails ? 1 : 0;
