#!/usr/bin/env node
// הניווט על המסך שבתוך הרכב (r7-carnav): ui/carnav.js מצייר, vehicles/cockpit.js מציג. במשחק עצמו (?test&budget, low):
//   במבט מבחוץ — אפס עלות · נכנסים פנימה: קריאת ציור אחת, בלי תוכנית שיידר חדשה · בלי יעד: מפה ושם הרחוב · יעד: מסלול, שם, מרחק
//   הפנייה מול המסלול (חישוב עצמאי מנקודות ה-GPS, 12 יעדים) · נוסעים: המסך משתנה, המרחק יורד, ואחרי הפנייה — הבאה בתור
//   החלפת יעד, ביטול, סטייה מהמסלול · לילה · החלפת רכב (חשמלית — מסך רחב, מונית, טנדר ישן, אוטובוס, אופנוע, סירה) · 12 כניסות ויציאות בלי דליפה
//   קצב הציור (4–6 בשנייה), הזמן לפעימה, ורכבים של אחרים (הציור הקבוע)
// שימוש: node tests/vehicles/car_nav.mjs [--no-build] [--part 1|2|3] (1 — היעד, הפניות והנסיעה · 2 — לילה ורכבים אחרים · 3 — כניסות ויציאות) · TC3D_DIST — בנייה אחרת
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build') && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
const PART = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : '123';
let bad = 0;
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 200, height: 112 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(server.url + '?test&budget&seed=1&tod=12&rq=low');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
const run = (fn, arg) => page.evaluate(fn, arg);

await run(() => {
  const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), U = T.api('ui'), N = U.carNav(), R = T.api('render').renderer();
  const A = [2105.8, 1755.4], f = [0.0583, 0.9983], h = Math.atan2(f[0], -f[1]);
  const H = (window.H = { T, V, P, U, N, R, h, f });
  H.st = () => N.state();
  H.run = (n, k = 3) => { for (let i = 0; i < n; i++) T.step(k); };
  H.scene = () => { let o = V.object3d(P.vehicle()); while (o.parent) o = o.parent; return o; };
  H.navs = () => { const a = []; H.scene().traverse((o) => { if (o.name === 'cockpit-nav') a.push(o); }); return a; };
  H.hash = () => { const c = N.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x = 7; for (let i = 0; i < d.length; i += 4) x = (Math.imul(x, 31) + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return x; };
  H.cam = (m) => { for (let k = 0; k < 5 && P.cameraMode() !== m; k++) { T.input.tap('camera'); T.step(3); } H.run(12); return P.cameraMode() === m; };
  H.car = (type) => {
    const old = P.vehicle();
    if (old) { P.exit(); for (let i = 0; i < 40 && P.mode() !== 'foot'; i++) T.step(5); T.step(10); }
    T.api('traffic').clearArea(2110, 1850, 300);
    H.side = H.side === 12 ? 62 : 12;
    const id = V.spawn(type, { x: A[0] + f[0] * H.side - f[1] * 2.6, z: A[1] + f[1] * H.side + f[0] * 2.6, heading: h }, { driver: 'none' });
    P.enter(id); for (let i = 0; i < 60 && (P.vehicle() !== id || P.mode() !== 'drive'); i++) T.step(5);
    H.run(30); // הכניסה נגמרת, והדגם הקרוב נבנה ברקע
    if (old && old !== id) V.despawn(old);
    return id;
  };
  // ממתינים לדגם הקרוב (Worker)
  H.inside = async () => { H.cam('hood'); for (let i = 0; i < 200 && !N.state().on; i++) { H.run(2); await new Promise((r) => setTimeout(r, 25)); } H.run(14); return N.state().on; };
});

if (PART.includes('1')) {
// 1) מבחוץ — כלום
const out = await run(() => { H.car('sedan'); H.cam('chase'); const a = H.st().draws; H.run(40); const n = H.navs(); return { d: H.st().draws - a, n: n.length, vis: n.some((m) => m.visible), on: H.st().on, progs: H.R.info.programs.length }; });
ok('במבט מבחוץ: אפס ציורים, והמסך מוסתר', out.d === 0 && out.n === 1 && !out.vis && !out.on, JSON.stringify(out));

// 2) בפנים, בלי יעד
const free = await run(async () => {
  H.U.setGps(null); const on = await H.inside(); const m = H.navs()[0], s = H.st();
  let own = false; for (let o = m; o; o = o.parent) if (o === H.V.object3d(H.P.vehicle())) own = true;
  const w = H.T.api('world'), p = H.P.position();
  // כמה קריאות ציור שייכות למסך בפריים אחד (בכל המעברים)
  let add = 0; const D = H.R.renderBufferDirect; H.R.renderBufferDirect = function (...q) { if (q[4] === m) add++; return D.apply(this, q); };
  H.T.step(1); H.R.renderBufferDirect = D;
  return { on, own, vis: m.visible, tex: m.material.map.image === H.N.canvas, mode: s.mode, street: s.street, near: w.nearestRoad ? 1 : 0, p: [p.x | 0, p.z | 0], add, progs: H.R.info.programs.length };
});
ok('נכנסים פנימה: המסך חי, ברכב של השחקן, עם הקנבס של ui', free.on && free.own && free.vis && free.tex);
ok('בלי יעד: מפה ושם הרחוב', free.mode === 'free' && free.street === 'רחוב האומנים', free.street);
ok('קריאת ציור אחת נוספת', free.add === 1, free.add);
ok('אין תוכנית שיידר חדשה בכניסה למבט', free.progs === out.progs, `${out.progs} → ${free.progs}`);

// 3) יעד
const goal = await run(() => { const a = H.hash(); H.U.setGps({ x: 2480, z: 2150, label: 'מגדל הרקיע', kind: 'user' }); H.run(12); const s = H.st(), g = H.U.gps(); return { s, len: g.len, ch: a !== H.hash() }; });
ok('בוחרים יעד: המסך משתנה, שם היעד והמרחק', goal.ch && goal.s.mode === 'route' && goal.s.label === 'מגדל הרקיע' && Math.abs(goal.s.left - goal.len) < 40, `${goal.s.left} מ' מול ${Math.round(goal.len)}`);

// 4) הפניות מול המסלול: מחשבים לבד, מנקודות ה-GPS — ההפרש בין הכיוון 25 מ' לפני לכיוון 25 מ' אחרי
const turns = await run(() => {
  const G = [[2480, 2150], [2600, 1500], [1700, 1600], [1500, 2300], [2900, 2400], [2000, 1200], [1250, 1050], [3200, 1700], [2300, 2700], [1900, 3300], [2750, 950], [1650, 1950]];
  const r = { n: 0, bad: [], missed: [], dist: 0 };
  const w2 = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const [x, z] of G) {
    H.U.setGps({ x, z, label: 'יעד', kind: 'user' }); H.run(5);
    const g = H.U.gps(), s = H.st(), P = g.pts.filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.05), C = [0];
    for (let i = 1; i < P.length; i++) C.push(C[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const len = C[C.length - 1];
    const at = (d) => { d = Math.max(0, Math.min(len, d)); let i = 1; while (i < C.length - 1 && C[i] < d) i++; const t = (d - C[i - 1]) / (C[i] - C[i - 1]); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; };
    const dir = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    const bend = (d, e = d) => (w2(dir(at(e + 2), at(e + 25)) - dir(at(d - 25), at(d - 2))) * 180) / Math.PI;
    for (const t of s.turns) {
      r.n++; const b = bend(t.d, t.d + 2);
      if (Math.abs(t.a) > 50 && t.d > 27 && len - t.d > 40 && (Math.sign(b) !== (t.right ? 1 : -1) || Math.abs(b) < 25)) r.bad.push([x, z, t, Math.round(b)]);
    }
    // כל פינה חדה במסלול, בצומת, חייבת להיות ברשימה
    for (let d = 30; d < len - 40; d += 5) { const b = bend(d); if (Math.abs(b) > 70 && !s.turns.some((t) => Math.abs(t.d - d) < 45)) r.missed.push([x, z, d, Math.round(b)]); }
  }
  return r;
});
ok('כל פנייה — לצד הנכון ובמקום הנכון (מול נקודות המסלול)', turns.n > 20 && !turns.bad.length, `${turns.n} פניות ב-12 מסלולים ${JSON.stringify(turns.bad.slice(0, 3))}`);
ok('אין פינה חדה במסלול בלי הוראה', !turns.missed.length, JSON.stringify(turns.missed.slice(0, 4)));

// 5) נוסעים באמת
const drive = await run(() => {
  H.U.setGps({ x: 2480, z: 2150, label: 'מגדל הרקיע', kind: 'user' }); H.run(48);
  const a = H.st(), seen = new Set(), p0 = H.P.position(); H.N.resetPerf(); H.T.input.hold('up');
  for (let i = 0; i < 80; i++) { H.T.step(3); if (i % 8 === 0) seen.add(H.hash()); }
  H.T.input.release('up'); const b = H.st(), p1 = H.P.position();
  return { a, b, seen: seen.size, m: Math.hypot(p1.x - p0.x, p1.z - p0.z), p0: [p0.x, p0.z], p1: [p1.x, p1.z], pr: [a.prog, b.prog, b.off], rate: (b.draws - a.draws) / 4, kmh: p1.kmh };
});
ok('נוסעים מבפנים: התמונה משתנה כל הזמן, והתא לא נכבה במהירות', drive.m > 15 && drive.seen >= 8 && drive.b.on && drive.kmh > 60, `${Math.round(drive.m)} מ', ${drive.seen} תמונות שונות`);
if (process.argv.includes('-v')) console.log(JSON.stringify(drive));
ok('המרחק לפנייה וליעד יורד לפי הנסיעה', Math.abs(drive.a.left - drive.b.left - drive.m) < 8 && drive.b.dist < drive.a.dist, `${drive.a.dist} → ${drive.b.dist} מ' לפנייה, ${drive.a.left} → ${drive.b.left} ליעד`);
ok('4–6 ציורים בשנייה', drive.rate >= 4 && drive.rate <= 6, drive.rate);
ok('עד 1 מ"ש לפעימה (ממוצע לכל חלק)', Object.entries(drive.b.perf).every(([k, v]) => k === 'max' || v <= 1), JSON.stringify(drive.b.perf));
const fast = await run(() => { // עוברים פנימה באמצע נסיעה, בפריימים ארוכים (20 בשנייה)
  H.cam('chase'); H.T.input.hold('up'); H.run(30); const off = H.st().on, kmh = H.P.position().kmh; H.cam('hood'); H.run(4); const on = H.st().on; H.T.input.release('up'); return { off, on, kmh };
});
ok('עוברים למבט מבפנים תוך כדי נסיעה מהירה: המסך נדלק', !fast.off && fast.on && fast.kmh > 60, JSON.stringify(fast));
const after = await run(() => { const s = H.st(), t = s.turns[0], g = H.U.gps(), i = 0; H.P.teleport(2060, 2021.5, -Math.PI / 2); H.run(24); const b = H.st(); return { was: s.to, next: b.to, arrow: b.arrow, right: b.right, prog: b.prog, d: t.d }; });
ok('אחרי הפנייה — ההוראה הבאה', after.next !== after.was || after.prog > after.d, JSON.stringify(after));

// 6) החלפת יעד, סטייה, ביטול
const sw = await run(() => {
  H.U.setGps({ x: 1500, z: 2300, label: 'הנמל', kind: 'user' }); H.run(8); const a = H.st();
  H.P.teleport(2300, 1700, 0); H.run(12); const off = H.st().off; H.run(80); const b = H.st(), g = H.U.gps();
  H.U.setGps(null); H.run(8); return { a: a.label, off, b: b.off, left: b.left, len: Math.round(g.len), free: H.st().mode, lb: H.st().label };
});
ok('מחליפים יעד: השם מתחלף', sw.a === 'הנמל');
ok('סטייה מהמסלול: המסלול החדש על המסך', sw.b < 30 && Math.abs(sw.left - sw.len) < 40, JSON.stringify(sw));
ok('מבטלים יעד: חוזרים למפה', sw.free === 'free' && !sw.lb);

}

if (PART.includes('2')) {
// 7) לילה
await run(async () => { H.car('sedan'); await H.inside(); });
const night = await run(() => { H.T.setTime(22); H.run(40); const a = H.st().night, px = H.N.canvas.getContext('2d').getImageData(30, 30, 1, 1).data; H.T.setTime(12); H.run(40); const q = H.N.canvas.getContext('2d').getImageData(30, 30, 1, 1).data; return { a, b: H.st().night, n: px[0] + px[1] + px[2], d: q[0] + q[1] + q[2] }; });
ok('בלילה צבעים כהים, ביום בהירים', night.a && !night.b && night.d > night.n + 150, JSON.stringify(night));

// 8) רכבים אחרים
for (const [type, wide] of [['ev', true], ['taxi', false], ['oldpickup', false], ['bus', false], ['motorbike', false]]) {
  const r = await run(async (t) => { H.car(t); const on = await H.inside(); const m = H.navs(); return { on, wide: H.st().wide, n: m.length, vis: m[0].visible, u: m[0].geometry.attributes.uv.getX(1) }; }, type);
  ok(`${type}: המסך חי${wide ? ', רחב' : ''}`, r.on && r.vis && r.n === 1 && r.wide === wide && (wide ? r.u === 1 : r.u < 0.9), JSON.stringify(r));
}

// 8ב) סירה: ישר אל היעד, בלי כבישים — החץ, המרחק והרוח מול חישוב עצמאי
const sea = await run(async () => {
  const old = H.P.vehicle(); const id = H.V.spawn('boat_f600', { x: 700, z: 1300, heading: 1.1 }, { driver: 'none' });
  H.V.despawn(old); for (let i = 0; i < 20 && H.P.vehicle(); i++) H.T.step(3);
  H.P.enter(id); H.run(10); const on = await H.inside(), r = [];
  H.U.setGps(null); H.run(10); const free = H.st();
  for (const [x, z, w] of [[1240, 900, 'צפון־מזרח'], [700, 2300, 'דרום'], [200, 1300, 'מערב']]) {
    H.U.setGps({ x, z, label: 'המרינה', kind: 'user' }); H.run(10); const s = H.st(), p = H.P.position();
    r.push({ s: [s.mode, s.arrow, s.to], w, off: Math.abs(s.left - Math.hypot(x - p.x, z - p.z)) });
  }
  const m = H.navs(), vis = m[0].visible; H.U.setGps(null);
  // בלב ים אי אפשר לצאת מהסירה (exit מסרב) — מסירים אותה, כדי שהחלק הבא יתחיל ברגל ולא יישאר בלי רכב
  H.V.despawn(id); for (let i = 0; i < 40 && H.P.vehicle(); i++) H.T.step(3);
  return { on, sea: free.sea, free: free.mode, street: free.street, r, n: m.length, vis, progs: H.R.info.programs.length };
});
ok('סירה: המסך חי, מפת ים', sea.on && sea.sea && sea.n === 1 && sea.vis && sea.free === 'free' && !!sea.street, sea.street);
ok('סירה: כיוון ומרחק ישר אל היעד', sea.r.every((q) => q.s[0] === 'sea' && q.s[1] === 'point' && q.s[2] === q.w && q.off < 8), JSON.stringify(sea.r));
}

if (PART.includes('3')) {
// 9) כניסות ויציאות — בלי דליפה
const leak = await run(async () => {
  H.car('sedan'); await H.inside(); H.cam('chase'); H.run(10);
  const m = () => ({ g: H.R.info.memory.geometries, t: H.R.info.memory.textures, p: H.R.info.programs.length, n: H.navs().length });
  H.cam('hood'); H.cam('chase');
  // הרחוב עצמו (תנועה, הולכי רגל) יוצר ומשחרר גאומטריות כל הזמן: סופרים רק את מה ששייך לתא — הרשתות שבתוך הרכב ושל המסך
  const own = () => { const s = new Set(); H.V.object3d(H.P.vehicle()).traverse((o) => { if (o.geometry) s.add(o.geometry.uuid); }); return s; };
  const ids = own(); const a = m(); let live = 0; const seen = new Set();
  for (let i = 0; i < 12; i++) { H.cam('hood'); if (H.navs()[0].visible) live++; for (const u of own()) seen.add(u); H.cam('chase'); if (H.navs()[0].visible) live = -99; }
  const back = own(), b = m(); H.run(12 * 29); const ctl = m().g - b.g; // בקרה: אותו זמן, בלי להיכנס
  return { a, b, ctl, live, geos: seen.size, same: back.size === ids.size && [...back].every((u) => ids.has(u)) };
});
ok('12 כניסות ויציאות מהמבט: בלי דליפה', leak.live === 12 && leak.b.t <= leak.a.t && leak.b.p === leak.a.p && leak.same && leak.geos <= 12 && leak.b.n === 1, JSON.stringify(leak));
const foot = await run(async () => { await H.inside(); H.P.exit(); for (let i = 0; i < 40 && H.P.mode() !== 'foot'; i++) H.T.step(5); H.run(5); const a = H.st().draws; H.run(30); return { mode: H.P.mode(), d: H.st().draws - a }; });
ok('יוצאים מהרכב: הניווט נעצר', foot.mode === 'foot' && foot.d === 0, JSON.stringify(foot));
}
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); await server.close();
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר');
process.exit(bad ? 1 : 0);
