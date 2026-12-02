#!/usr/bin/env node
// צילומים "בעיני הנהג" לבדיקה בעין: מצלמת הרדיפה האמיתית של player מאחורי הרכב, כשהרכב נוסע (הנהג של drive_lib) במסלול.
// מסלולים (--route, אפשר כמה בפסיקים; ברירת מחדל: כולם):
//   m01        — המשימה הראשונה: city.route מהטרמינל (airport_terminal) אל המוסך (garage_turbo), צילום כל ~150 מ'
//   ring       — כביש הטבעת (כל הלולאה), כל ~250 מ'
//   serpentine — הדרך המפותלת לגבעה (tag serpentine), בשני הכיוונים, כל ~60 מ'
//   bridges    — לכל גשר, בשני הכיוונים: 60 מ' לפני כל קצה ובקצה עצמו (מבט על הגשר / מהגשר אל היבשה),
//                ומבט־על (setCameraOverride, ~35 מ' למעלה) על כל קצה — מלמעלה ומהצד
// הצילומים: PNG ‏900×600 (התמונה של הקנבס, בלי הממשק) בתיקייה מחוץ למאגר (ברירת מחדל /tmp/claude-chase) + index.json
// (קובץ, מיקום, כיוון, מהירות, מיקום המצלמה וגובהה מעל הקרקע — camAGL; פחות מ-0.3 מ' = אזהרה).
// שימוש: node tests/roads/chase.mjs [--route m01,ring,serpentine,bridges] [--out /tmp/claude-chase] [--tod 13]
//        [--rq low|medium|high] [--car sedan] [--no-build] [--limit N]   (TC3D_DIST=<dist> — בלי בנייה)
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { ROOT, argv, build, openGame, loadNet, buildChains, extend, buildPath, carGeom, classSpeed, installBot, pagePath, KMH } from './drive_lib.mjs';

const A = argv();
const ROUTES = (A.get('--route', 'm01,ring,serpentine,bridges')).split(',').map((s) => s.trim()).filter(Boolean);
const OUT = path.resolve(A.get('--out', '/tmp/claude-chase'));
const TOD = Number(A.get('--tod', 13));
const RQ = A.get('--rq', 'medium');
const CAR = A.get('--car', 'sedan');
const LIMIT = Number(A.get('--limit', 0)) || Infinity;
const SETTLE_MS = Number(A.get('--settle', 900)); // זמן אמת לפריימים (בלי ציור) — מצלמת הרדיפה מתייצבת

// התיקייה — רק מחוץ למאגר (גם לא בעותק הראשי כשזה worktree)
{
  const roots = [ROOT];
  try { const c = execSync('git rev-parse --git-common-dir', { cwd: ROOT, encoding: 'utf8' }).trim(); roots.push(path.dirname(path.resolve(ROOT, c))); } catch { /* בלי git */ }
  for (const r of roots) if (OUT === r || OUT.startsWith(r + path.sep)) throw new Error(`הצילומים חייבים להיות מחוץ למאגר (${r}): ${OUT}`);
}
for (const r of ROUTES) if (!['m01', 'ring', 'serpentine', 'bridges'].includes(r)) throw new Error('מסלול לא מוכר: ' + r);
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png') && ROUTES.some((r) => f.startsWith(r + '_'))) fs.unlinkSync(path.join(OUT, f));

const t0 = Date.now();
const net = await loadNet();
const geom = carGeom(CAR);
const dist = build(A.has('--no-build'));
const G = await openGame({ dist, query: `test&nosave&tod=${TOD}&rstill&rq=${RQ}`, viewport: { width: 900, height: 600 } });
const page = G.page;
await page.evaluate(installBot);
const su = await page.evaluate((t) => window.__DB.setup(t), geom.type);
console.log(`רכב: ${su.type} · מצלמה: ${await page.evaluate(() => window.__TC3D.api('player').cameraMode())} · איכות ${RQ} · שעה ${TOD}`);

const index = [];
let shotNo = 0;
const r1 = (v) => Math.round(v * 10) / 10;

async function save(route, tag, res, extra) {
  if (!res || !res.png) { console.log('  ! אין תמונה', route, tag); return; }
  const i = index.filter((e) => e.route === route).length;
  const name = `${route}_${String(i).padStart(3, '0')}_${tag ? tag + '_' : ''}${Math.round(res.at.x)}_${Math.round(res.at.z)}.png`;
  fs.writeFileSync(path.join(OUT, name), Buffer.from(res.png.split(',')[1], 'base64'));
  const e = { file: name, route, i, ...extra, x: r1(res.at.x), z: r1(res.at.z), y: r1(res.at.y), heading: Math.round(res.at.heading * 180 / Math.PI), kmh: res.at.kmh, cam: res.cam, camAGL: res.camAGL, camMode: res.mode, size: [res.w, res.h] };
  index.push(e);
  shotNo++;
  const warn = res.camAGL < 0.3 ? ' ⚠ המצלמה בגובה הקרקע' : '';
  console.log(`  ${name}  ${e.kind === 'overview' ? 'מבט־על' : e.kmh + ' קמ"ש'} · מצלמה ${res.camAGL.toFixed(1)} מ' מעל הקרקע${warn}`);
}

// צילום ממצלמת הרדיפה: פריימים בלי ציור (rstill) כדי שהמצלמה תתייצב, ואז ציור אחד
async function chaseShot() {
  await page.waitForTimeout(SETTLE_MS);
  return page.evaluate(() => {
    const T = window.__TC3D, R = T.api('render'), V = T.api('vehicles'), W = T.api('world'), P = T.api('player');
    T.render();
    const c = R.canvas(), cam = R.camera();
    const png = c ? c.toDataURL('image/png') : null;
    const g = V.get(window.__DB.vid);
    const d = cam.position.clone(); cam.getWorldDirection(d);
    const cp = cam.position;
    return {
      png, w: c && c.width, h: c && c.height, mode: P.cameraMode(),
      cam: { x: Math.round(cp.x * 10) / 10, y: Math.round(cp.y * 10) / 10, z: Math.round(cp.z * 10) / 10, dx: Math.round(d.x * 100) / 100, dy: Math.round(d.y * 100) / 100, dz: Math.round(d.z * 100) / 100, fov: Math.round(cam.fov) },
      camAGL: Math.round((cp.y - W.raycastGround(cp.x, cp.z)) * 100) / 100,
      at: { x: g.x, y: g.y, z: g.z, heading: g.heading, kmh: g.kmh },
    };
  });
}

// מבט־על: מצלמה קבועה (setCameraOverride), ציור אחד, וחזרה למצלמת השחקן
async function overviewShot(o) {
  return page.evaluate((o) => {
    const T = window.__TC3D, R = T.api('render'), W = T.api('world');
    const g = W.raycastGround(o.lx, o.lz);
    const cam = { x: o.x, y: W.raycastGround(o.x, o.z) + o.h, z: o.z, lx: o.lx, ly: g, lz: o.lz, fov: o.fov || 55 };
    cam.y = Math.max(cam.y, g + o.h * 0.8);
    R.setCameraOverride(cam);
    T.render();
    const c = R.canvas();
    const png = c ? c.toDataURL('image/png') : null;
    R.setCameraOverride(null);
    return { png, w: c && c.width, h: c && c.height, mode: 'override', cam: { x: Math.round(cam.x), y: Math.round(cam.y), z: Math.round(cam.z), lx: o.lx, ly: Math.round(g * 10) / 10, lz: o.lz, fov: cam.fov }, camAGL: Math.round((cam.y - W.raycastGround(cam.x, cam.z)) * 10) / 10, at: { x: o.lx, y: g, z: o.lz, heading: o.heading, kmh: 0 } };
  }, o);
}

// נוסעים במסלול P ומצלמים בכל אחת מנקודות ה-s (ממוינות). tagOf(k) — תיוג לשם הקובץ, meta(k) — שדות ל-index
async function driveAndShoot(route, P, targets, tagOf, meta) {
  await page.evaluate(({ path, geom }) => window.__DB.start(path, geom, {}), { path: pagePath(P), geom });
  for (let k = 0; k < targets.length && shotNo < LIMIT; k++) {
    let r;
    for (let tries = 0; ; tries++) {
      let g = 0;
      do {
        r = await page.evaluate(({ n, s }) => { const o = window.__DB.drive(n, s); return { reached: o.reached, done: o.done, why: o.why, s: o.s }; }, { n: 4000, s: targets[k] });
      } while (!r.reached && !r.done && ++g < 20);
      if (r.reached || r.why === 'end' || tries >= 3) break;
      // תקוע / יצא מהדרך — מציבים מחדש 50 מ' לפני היעד וממשיכים
      console.log(`  ! הנהג: ${r.why || 'איטי'} ב-s=${Math.round(r.s)} — הצבה מחדש`);
      let j = 0; while (j < P.n - 1 && P.s[j] < targets[k] - 50) j++;
      await page.evaluate(({ path, geom, j }) => window.__DB.start(path, geom, { startI: j }), { path: pagePath(P), geom, j });
    }
    if (!r.reached && Math.abs(r.s - targets[k]) > 25) { if (r.why === 'end') break; continue; }
    const res = await chaseShot();
    await save(route, tagOf(k), res, { kind: 'chase', s: Math.round(targets[k]), ...meta(k) });
  }
}

const seqLen = (seq) => seq.reduce((a, s) => a + s.e.L, 0);
const every = (P, step, from = 40) => { const t = []; for (let s = from; s < P.L - 15; s += step) t.push(s); return t; };
const edgeAt = (P, s) => { let i = 0; while (i < P.n - 1 && P.s[i] < s) i++; const sg = P.seq[P.k[i]]; return { edge: sg.e.id, dir: sg.dir > 0 ? 'ab' : 'ba', road: sg.e.name, cls: sg.e.cls }; };

try {
  for (const route of ROUTES) {
    const r0 = Date.now();
    console.log(`— ${route}`);
    if (route === 'm01') {
      // city.route בין שני ה-POI → רצף קשתות (לפי הצמתים שבקו) → נתיב ימני
      const pl = await page.evaluate(() => { const W = window.__TC3D.api('world'), C = window.__TC3D.api('city'); const a = W.poi('airport_terminal'), b = W.poi('garage_turbo'); return C.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }); });
      const byPos = new Map(net.nodes.map((n) => [n.x.toFixed(1) + ',' + n.z.toFixed(1), n.id]));
      const ids = [];
      for (const p of pl) { const id = byPos.get(p[0].toFixed(1) + ',' + p[1].toFixed(1)); if (id != null && ids[ids.length - 1] !== id) ids.push(id); }
      const seq = [];
      for (let i = 0; i + 1 < ids.length; i++) {
        const u = ids[i], v = ids[i + 1];
        const e = (net.adj.get(u) || []).filter((x) => (x.a === u && x.b === v) || (x.a === v && x.b === u)).sort((a, b) => a.L - b.L)[0];
        if (e) seq.push({ e, dir: e.a === u ? 1 : -1 });
      }
      const P = buildPath(net, seq);
      console.log(`  מסלול: ${seq.length} קשתות, ${Math.round(P.L)} מ' (city.route: ${pl.length} נקודות)`);
      const T = every(P, 150);
      await driveAndShoot(route, P, T, () => '', (k) => edgeAt(P, T[k]));
    } else if (route === 'ring') {
      const [ring] = buildChains(net, (e) => e.name === 'כביש הטבעת');
      const P = buildPath(net, ring);
      console.log(`  ${ring.length} קשתות, ${Math.round(P.L)} מ'`);
      const T = every(P, 250);
      await driveAndShoot(route, P, T, () => '', (k) => edgeAt(P, T[k]));
    } else if (route === 'serpentine') {
      const [ch] = buildChains(net, (e) => e.tag === 'serpentine', { maxTurn: 1.3 });
      for (const [di, seq] of [ch, ch.slice().reverse().map((s) => ({ e: s.e, dir: -s.dir }))].entries()) {
        const lead = extend(net, seq, 60, 'before');
        const P = buildPath(net, [...lead, ...seq]);
        const s0 = P.kS[lead.length][0];
        console.log(`  ${di ? 'ירידה' : 'עלייה'}: ${seq.length} קשתות, ${Math.round(seqLen(seq))} מ'`);
        const T = every(P, 60, s0 + 10);
        await driveAndShoot(route, P, T, () => (di ? 'down' : 'up'), (k) => ({ ...edgeAt(P, T[k]), dirName: di ? 'down' : 'up' }));
      }
    } else if (route === 'bridges') {
      const B = net.edges.filter((e) => e.bridge);
      const seen = new Set();
      for (const b of B) {
        if (seen.has(b.id)) continue;
        // קבוצת קשתות גשר צמודות (e38+e39) = גשר אחד
        const g = [b]; seen.add(b.id);
        for (let grow = true; grow;) { grow = false; for (const c of B) if (!seen.has(c.id) && g.some((x) => x.a === c.a || x.a === c.b || x.b === c.a || x.b === c.b)) { g.push(c); seen.add(c.id); grow = true; } }
        const deg = (n) => g.filter((x) => x.a === n || x.b === n).length;
        let n0 = g.flatMap((x) => [x.a, x.b]).find((m) => deg(m) === 1) ?? g[0].a;
        const seq = [], left = new Set(g);
        while (left.size) { const x = [...left].find((y) => y.a === n0 || y.b === n0); if (!x) break; left.delete(x); seq.push({ e: x, dir: x.a === n0 ? 1 : -1 }); n0 = x.a === n0 ? x.b : x.a; }
        const name = seq.map((s) => 'e' + s.e.id).join('+');
        if (seqLen(seq) < 20) continue;
        const ends = [];
        for (const [di, sq] of [seq, seq.slice().reverse().map((s) => ({ e: s.e, dir: -s.dir }))].entries()) {
          const lead = extend(net, sq, 250, 'before');
          const out = extend(net, sq, 100, 'after');
          const P = buildPath(net, [...lead, ...sq, ...out], { speed: () => classSpeed(net, sq[0].e.cls) });
          const b0 = P.kS[lead.length][0], b1 = P.kS[lead.length + sq.length - 1][1];
          const dn = di ? 'ba' : 'ab';
          const T = [b0 - 60, b0, b1 - 60, b1];
          const tags = [`${name}-${dn}-entry-60m`, `${name}-${dn}-entry`, `${name}-${dn}-exit-60m`, `${name}-${dn}-exit`];
          console.log(`  ${name} ${dn}: ${Math.round(b1 - b0)} מ' גשר, ${Math.round(P.L)} מ' נסיעה`);
          await driveAndShoot(route, P, T, (k) => tags[k], (k) => ({ bridge: name, dir: dn, at_end: k < 2 ? 'entry' : 'exit', before_m: k % 2 ? 0 : 60, road: sq[0].e.name }));
          if (!di) {
            const at = (s) => { let i = 0; while (i < P.n - 1 && P.s[i] < s) i++; return { x: P.x[i], z: P.z[i], h: P.H[i] }; };
            ends.push({ which: 'A', ...at(b0) }, { which: 'B', ...at(b1) });
          }
        }
        // מבט־על על כל קצה: מלמעלה (מעט מבחוץ) ומהצד
        for (const e of ends) {
          const fx = Math.sin(e.h), fz = -Math.cos(e.h); // כיוון הנסיעה A→B
          const out = e.which === 'A' ? -1 : 1; // החוצה מהגשר
          const rx = -fz, rz = fx;
          if (shotNo >= LIMIT) break;
          const top = await overviewShot({ x: e.x + fx * out * 18, z: e.z + fz * out * 18, h: 35, lx: Math.round(e.x * 10) / 10, lz: Math.round(e.z * 10) / 10, heading: e.h, fov: 55 });
          await save(route, `${name}-end${e.which}-top`, top, { kind: 'overview', bridge: name, end: e.which });
          const side = await overviewShot({ x: e.x + rx * 45 - fx * out * 10, z: e.z + rz * 45 - fz * out * 10, h: 35, lx: Math.round(e.x * 10) / 10, lz: Math.round(e.z * 10) / 10, heading: e.h, fov: 55 });
          await save(route, `${name}-end${e.which}-side`, side, { kind: 'overview', bridge: name, end: e.which });
        }
      }
    }
    console.log(`  ${route}: ${index.filter((e) => e.route === route).length} צילומים, ${((Date.now() - r0) / 1000).toFixed(0)} שנ'`);
  }
} finally {
  if (G.errors.length) console.log('שגיאות בדף:', G.errors.slice(0, 5).join(' | '));
  await G.close();
}
// index.json: מסלולים שלא צולמו עכשיו נשארים מהריצה הקודמת (אם הקבצים שלהם עדיין שם)
let keep = [];
try { keep = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).shots.filter((e) => !ROUTES.includes(e.route) && fs.existsSync(path.join(OUT, e.file))); } catch { /* אין קודם */ }
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ generated: new Date().toISOString(), tod: TOD, quality: RQ, car: geom.type, routes: [...new Set([...keep.map((e) => e.route), ...ROUTES])], shots: [...keep, ...index] }, null, 1));
const low = index.filter((e) => e.camAGL < 0.3);
console.log(`צילומים: ${index.length} → ${OUT} (index.json) — ${((Date.now() - t0) / 1000).toFixed(0)} שנ'${low.length ? ` · ⚠ ${low.length} עם מצלמה בגובה הקרקע` : ''}`);
