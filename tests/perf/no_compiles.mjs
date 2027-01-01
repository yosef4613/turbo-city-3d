#!/usr/bin/env node
// בדיקה: אחרי מסך הטעינה לא נוצרת אף תוכנית שיידר חדשה (= תקיעה באמצע משחק). exit 1 אם נוצרה.
//   node tests/perf/no_compiles.mjs [--q low,high] [--scn all|time,police,…] [--strict] [--json out.json] [--max 900] [--list] [--from a.json,b.json]
//   ‏--no-parallel — בלי חיקוי KHR_parallel_shader_compile (SwiftShader לא מכיר אותה; במחשב אמיתי היא קיימת, והמשחק נשען עליה)
//   ‏--scn selftest — בדיקת הכלי עצמו (חייבת להיכשל; מה צפוי — בהערה שהיא מדפיסה)
//   ‏TC3D_DIST=<dir> — בנייה אחרת. מומלץ: npx vite build --minify false --sourcemap --outDir <dir> — אז יש שמות, ולכל חומר
//   גם הקובץ והשורה שבהם נוצר. בלי TC3D_DIST — ‏dist.
// סוגים:  play — נוצרה בתוך פריים של משחק (תקיעה) → נכשל.
//         transition — מאחורי מסך מעבר (כניסה/יציאה, fade) או בפריימים שמיד אחרי שינוי איכות בתפריט → נכשל רק עם --strict.
//         background — הוגשה לקומפילציה מקבילה (renderer.compile, ‏KHR_parallel_shader_compile) ולא צוירה לפני שהייתה מוכנה:
//                      הפריים לא מחכה לה → לא נכשל, רק מודפס. אם צוירה לפני כן — play.
//         load — בפריים הראשון, עוד מאחורי מסך הטעינה → לא נספר.
// לכל תוכנית: התרחיש, השלב, השם, החומר (ואיפה נוצר), שרשרת האובייקט, ו"במה המפתח שונה": אם לחומר כבר הייתה תוכנית — ההבדל
// ממנה (= מצב שהשתנה: אורות, ערפל, איכות…); אחרת — ההבדל מהתוכנית הקרובה ביותר שכבר קיימת (= חומר שלא חומם).
// רץ ב-?test&realidle — שם ההתייצבות שאחרי הטעינה מלאה כמו במשחק (ב-?test רגיל יש פריים אחד בלבד, ונספרות תוכניות
// שבמשחק נוצרות עוד מאחורי מסך הטעינה). כל תרחיש בדף חדש. הוו עצמו: tests/perf/r6-flow/proghook.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { parseKey } from './r6-flow/keyparse.mjs';
import { hookPage, trackMaterials, srcMapper, emulateParallel } from './r6-flow/proghook.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const STRICT = argv.includes('--strict'), MAX = Number(arg('--max', 900)), jsonOut = arg('--json', null);
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));

// ---------- כלי העזר בתוך הדף ----------
function helpers(maxSec) {
  const T = window.__TC3D, A = (id) => T.api(id), H = window.__cmp;
  const t0 = performance.now();
  const S = window.__NC = {
    T, A, notes: [],
    note: (s) => S.notes.push(s),
    ph(n, cls = null) { H.phase = n; H.cls = cls; },
    // n פריימים, k צעדי סימולציה בכל אחד
    f(n = 1, k = 4) { for (let i = 0; i < n; i++) { if ((performance.now() - t0) / 1000 > maxSec) throw new Error('נגמר הזמן בשלב ' + (typeof H.phase === 'function' ? H.phase() : H.phase)); T.stepOnly(k); } },
    // כמו f, אבל נותן ללולאת האירועים (async, setTimeout, CSS) לרוץ בין הפריימים
    async fa(n = 1, k = 2) { for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 0)); S.f(1, k); } },
    // עד שהתנאי מתקיים: לפחות max פריימים וגם 60 שנ' (הבנייה ברקע ומאחורי מסך המעבר — לפי זמן אמיתי, לא לפי פריימים)
    async until(max, cond, k = 2) { const u0 = performance.now(); for (let i = 0; i < max || performance.now() - u0 < 60000; i++) { if (cond()) return true; if (i > 20) await new Promise((r) => setTimeout(r, 8)); await S.fa(1, k); } return cond(); },
    calm() { try { A('police').clear('test'); A('police').setWanted(0, 'test'); } catch { /* */ } T.input.clear(); },
    foot() { if (A('player').mode() === 'drive') { A('player').exit(); S.f(12); } },
    // הרכב הקרוב (או חדש)
    car(type) {
      const P = A('player'), V = A('vehicles'); if (P.vehicle()) return P.vehicle();
      const p = P.position(); const n = A('city').nearestRoad(p.x, p.z, 400) || p;
      const id = V.spawn(type || 'sedan', { x: n.x, z: n.z, heading: n.heading || 0 }, { driver: 'none' });
      const v = V.get(id); P.teleport(v.x + 1.4, v.z, v.heading || 0); S.f(2); P.enter(id); S.f(10); return id;
    },
    go(x, z, drive = true) { const n = drive ? A('city').nearestRoad(x, z, 400) || { x, z, heading: 0 } : { x, z, heading: 0 }; T.input.clear(); A('player').teleport(n.x, n.z, n.heading || 0); S.f(4); },
    // מבט מסביב (מצלמה חופשית סביב השחקן)
    look(n = 6, h = 3, fr = 2) {
      const R = A('render'), p = A('player').position(), y = (p.y || 0) + h;
      for (let a = 0; a < n; a++) { const q = a * Math.PI * 2 / n; R.setCameraOverride({ x: p.x - Math.cos(q) * 6, y, z: p.z - Math.sin(q) * 6, lx: p.x + Math.cos(q) * 40, ly: y - 2, lz: p.z + Math.sin(q) * 40, fov: 65 }); S.f(fr); }
      R.setCameraOverride(null); S.f(1);
    },
    drive(n = 60, k = 4) { T.input.hold('up'); for (let i = 0; i < n; i++) { S.f(1, k); if (i % 24 === 14) T.input.hold('left'); if (i % 24 === 19) T.input.release('left'); } T.input.clear(); },
  };
}

// ---------- התרחישים (רצים בדף; S = window.__NC) ----------
const PLACES = ['city_square', 'old_town_market', 'river_bridge_suspension', 'port_containers', 'airport_terminal', 'airport_runway', 'promenade', 'beach', 'marina', 'hills_lookout', 'mall', 'sky_tower', 'stadium', 'racetrack', 'garage_turbo', 'player_home', 'lighthouse', 'island_harbor', 'gas_station_1'];
const places = (ids) => `async () => { const S = window.__NC, W = S.A('world'); S.car(); for (const id of ${JSON.stringify(ids)}) { const p = W.poi(id) || (id === 'player_home' && S.A('home').poi && S.A('home').poi()); if (!p) { S.note('אין מקום ' + id); continue; } S.ph(id); S.go(p.x, p.z); S.f(12); S.look(8, 4); S.look(4, 30); S.drive(24); } }`;
const SCN = {
  start: { tod: 12, run: async () => { const S = window.__NC; S.ph('idle'); S.f(20); S.ph('drive'); S.drive(120); S.ph('foot'); S.foot(); S.T.input.hold('up'); S.f(20); S.T.input.clear(); S.look(8); } },
  // יום → לילה → יום, בצעדים קטנים סביב השקיעה והזריחה
  time: { tod: 12, run: async () => {
    const S = window.__NC; S.car(); S.f(5);
    const hs = [14, 16, 17]; for (let h = 17.25; h <= 20.5; h += 0.1) hs.push(Math.round(h * 100) / 100); hs.push(21, 22, 23.5, 0.5, 3); for (let h = 4; h <= 7.5; h += 0.1) hs.push(Math.round(h * 100) / 100); hs.push(8, 10, 12);
    for (const h of hs) { S.ph('tod ' + h); S.T.setTime(h); S.f(4); if (h === 22 || h === 12) { S.look(6); S.drive(30); } }
    // הדמדומים בקצב השעון של המשחק (דקת משחק = שנייה): סביב 5.81 ו-19.29 עוצמת האור הכיווני יורדת לרבע דקה מתחת לסף של הצל
    // (shadows.js: intensity > 0.002) — קפיצות של 0.1 שעה מדלגות על זה. במזג אוויר קודר החלון ארוך יותר
    const R = S.A('render');
    for (const k of ['clear', 'rain', 'storm']) for (const [n, h] of [['זריחה', 5.79], ['שקיעה', 19.26]]) { S.T.setTime(h); R.setWeather(k, 0); S.ph(n + ' ' + k); S.f(k === 'clear' ? 45 : 70, 4); }
  } },
  night_start: { tod: 22, run: async () => { const S = window.__NC; S.ph('drive22'); S.car(); S.drive(50); S.look(6); for (const h of [2, 5, 5.5, 6, 6.5, 7, 9, 12]) { S.ph('tod ' + h); S.T.setTime(h); S.f(6); } S.ph('drive12'); S.drive(40); S.look(6); } },
  weather: { tod: 12, run: async () => {
    const S = window.__NC, R = S.A('render'); S.car();
    for (const t of [12, 21.5]) { S.ph('tod ' + t); S.T.setTime(t); S.f(6); for (const k of ['cloudy', 'rain', 'storm', 'fog', 'clear']) { S.ph(k + ' ' + t); R.setWeather(k, k === 'rain' ? 3 : 0); S.f(10); S.drive(k === 'storm' ? 60 : 20); S.look(4); } }
  } },
  police: { tod: 12, run: async () => {
    const S = window.__NC, P = S.A('police'); S.car();
    const p = S.A('world').poi('city_square'); S.go(p.x, p.z);
    for (let n = 1; n <= 5; n++) {
      S.ph('wanted ' + n); P.setWanted(n, 'test'); S.f(20);
      for (let i = 0; i < 4; i++) { S.drive(24, 5); S.look(6, 5, 1); if (P.wanted() < n) P.setWanted(n, 'test'); }
      const h = S.T.state().police; if (n >= 3 && !(h && h.heli)) S.note('ברמה ' + n + ' עוד אין מסוק');
    }
    S.ph('night 5'); S.T.setTime(22); P.setWanted(5, 'test'); S.drive(48, 5); S.look(8, 6);
    S.ph('heli view'); { const h = S.T.state().police.heli; if (h) { S.A('render').setCameraOverride({ x: h.x + 25, y: h.y + 5, z: h.z + 25, lx: h.x, ly: h.y, lz: h.z, fov: 60 }); S.f(10, 1); S.A('render').setCameraOverride(null); } else S.note('אין מסוק בלילה'); }
    S.ph('stand'); S.f(60, 6);
    S.ph('clear'); P.clear('test'); S.f(60, 6);
  } },
  // (r10-landside) מהעיר אל חניוני השדה: הטבעת, הצומת החדש, P4, הרציפים, חניון העובדים וההשכרה, ביום ובלילה
  airlots: { tod: 12, run: async () => {
    const S = window.__NC; S.car(); S.drive(20); for (const h of [12, 21.5]) { S.ph('tod ' + h); S.T.setTime(h); S.f(4); for (const [n, x, z] of [['ring', 2330, 3259], ['junction', 2500, 3290], ['p4', 2547, 3300], ['platforms', 1500, 3345], ['staff', 1390, 3345], ['rent', 1600, 3345], ['terminal', 1880, 3345]]) { S.ph(n + ' ' + h); S.go(x, z); await S.fa(20, 6); S.look(6); S.drive(16); } }
  } },
  gate: { tod: 12, run: places(PLACES) },
  gate_night: { tod: 22, run: places(PLACES) },
  // לאורך קו: ‎--scn line --line 1092,2180,1116,1840 (מ-x,z אל x,z), צעד של 10 מ'. לעצירה שדווחה בנקודה אחת
  line: { tod: 12, run: `async () => { const S = window.__NC, L = ${JSON.stringify(arg('--line', '1092,2180,1116,1840').split(',').map(Number))}; S.car(); S.f(60);
    const n = Math.ceil(Math.hypot(L[2] - L[0], L[3] - L[1]) / 10); for (let i = 0; i <= n; i++) { const x = L[0] + (L[2] - L[0]) * i / n, z = L[1] + (L[3] - L[1]) * i / n; S.ph(Math.round(x) + ',' + Math.round(z)); S.go(x, z); S.f(8, 4); } }` },
  // כל סוגי הרכב: הופעה ליד השחקן, כניסה, נסיעה קצרה, מבט מסביב, יציאה; ואחר כך נזק/עשן/רכב הרוס
  sides: { tod: 12, run: async () => { // כל הסימנים של סיפורי הצד שעומדים בעולם (חפצים וקוד): מתקרבים לכל אחד ומחכים שייבנה
    const S = window.__NC, M = S.A('missions'); S.foot(); const all = M._sides().world.filter((w) => !w.room && w.want && (w.kind === 'prop' || w.kind === 'code')); let n = 0;
    for (const w of all) { const q = w.at || (M._sides().world.find((x) => x.key === w.key) || {}).at; if (!q) { S.note('בלי מקום ' + w.key); continue; } S.ph(w.key); S.go(q.x + 6, q.z + 6, false); S.f(5, 6); if (M._sides().world.find((x) => x.key === w.key).on) n++; else S.note('לא נבנה ' + w.key); }
    S.note(`נבנו ${n} מתוך ${all.length}`);
  } },
  vehicles: { tod: 12, run: async () => {
    const S = window.__NC, V = S.A('vehicles'), P = S.A('player'); S.foot();
    const p0 = S.A('world').poi('city_square'), n = S.A('city').nearestRoad(p0.x, p0.z, 300); const kinds = {}; let ent = 0, cnt = 0;
    const land = V.types().filter((t) => (V.spec(t) || {}).kind !== 'boat'), boats = V.types().filter((t) => (V.spec(t) || {}).kind === 'boat');
    for (const night of [false, true]) {
      if (night) { S.ph('night'); S.T.setTime(22); S.f(6); }
      for (const t of night ? land.filter((x) => /police|ambulance|firetruck|taxi|bus|moto|truck|tow|sport/.test(x)) : land) {
        S.ph((night ? 'night ' : '') + t); P.teleport(n.x + 3, n.z + 3, n.heading || 0); S.f(1);
        const id = V.spawn(t, { x: n.x, z: n.z, heading: n.heading || 0 }, { driver: 'none' }); if (!id) { S.note('לא נוצר ' + t); continue; } cnt++;
        S.f(3); V.setSiren(id, true); const v = V.get(id); P.teleport(v.x + 1.6, v.z, v.heading || 0); S.f(1); P.enter(id); S.f(8, 5); if (P.vehicle() === id) ent++; else S.note('לא נכנס ל-' + t);
        S.T.input.hold('up'); S.f(8, 5); S.T.input.clear(); S.T.input.hold('down'); S.f(3); S.T.input.clear(); S.look(4, 2, 1);
        P.exit(); S.f(8, 5); V.despawn(id); S.f(1);
      }
    }
    S.note(`נוצרו ${cnt}, נכנסו ל-${ent}`);
    S.ph('boats'); S.T.setTime(12); const m = S.A('world').poi('marina');
    for (const t of boats) {
      let q = null; for (let r = 20; r < 400 && !q; r += 15) for (let a = 0; a < 16; a++) { const x = m.x + Math.cos(a * Math.PI / 8) * r, z = m.z + Math.sin(a * Math.PI / 8) * r; if (S.A('world').heightAt(x, z) < -1.5) { q = { x, z }; break; } }
      S.ph('boat ' + t); if (!q) { S.note('אין מים'); break; }
      const id = V.spawn(t, { x: q.x, z: q.z, heading: -1.57 }, { driver: 'none' }); S.f(3); P.teleport(q.x, q.z, 0); P.enter(id); S.f(10); if (P.vehicle() !== id) S.note('לא נכנס ל-' + t);
      S.drive(24); S.look(6); P.exit(); S.f(4); V.despawn(id);
    }
  } },
  // בריכת הדיג: מגיעים מהכביש, הביתן והדוכן נטענים, והולכים על המזח; ואז אותו דבר בלילה, ובנמל — שולחן המיון (מכונה 86)
// r6-moored: עולים על סירות חונות מכל סוג (E), ביום ובלילה. הדגם נבנה ב-Worker כשמתקרבים; נמדד גם כמה לקח הצעד של החילוף
  moored: { tod: 12, run: async () => {
    const S = window.__NC, T = S.T, M = S.A('moored'), P = S.A('player'), V = S.A('vehicles'), W = S.A('world'); S.calm(); S.foot(); let max = 0, late = 0, n = 0;
    for (const tod of [12, 22]) {
      T.setTime(tod); S.f(4); const seen = new Set();
      for (const s of M.list().filter((q) => /^mar/.test(q.id) && q.on)) { // בלילה — סירות אחרות: מקום שלקחו ממנו נשאר ריק כל עוד השחקן קרוב
        const t = s.type.split('@')[0]; if (seen.has(t) || seen.size > 7) continue; seen.add(t); S.ph(t + ' ' + tod);
        const f = [Math.sin(s.heading), -Math.cos(s.heading)]; P.teleport(s.x + f[0] * (s.L / 2 + 1.6), s.z + f[1] * (s.L / 2 + 1.6), s.heading + Math.PI, 1.7);
        const g0 = performance.now(); while (!V.boatGeo(t, null) && performance.now() - g0 < 15000) await S.fa(2, 2); late = Math.max(late, performance.now() - g0); await S.fa(20, 2);
        const p = P.position(); T.input.hold('use'); const a = performance.now(); T.stepOnly(1); const ms = performance.now() - a; T.input.clear(); max = Math.max(max, ms); await S.fa(4); if (P.mode() !== 'drive') { S.note('לא עלה ' + s.id + ' ' + JSON.stringify([p.x, p.y, p.z])); continue; } n++;
        T.input.hold('down'); S.f(20); T.input.clear(); S.look(3); const v = P.vehicle(); V.teleport(v, { x: 2000, z: 2000, heading: 0 }); P.exit(true); V.despawn(v); P.teleport(900, 1050, 0, 1.7); S.f(2);
      }
    }
    void W; S.note(`עלו ${n}; צעד החילוף עד ${max.toFixed(1)} מ"ש; הדגם הגיע מה-Worker תוך עד ${late.toFixed(0)} מ"ש`);
  } },
  pond: { tod: 12, run: async () => {
    const S = window.__NC, P = S.A('player'), wait = () => new Promise((r) => setTimeout(r, 60)); S.foot();
    for (const [n, x, z, h, far] of [['pond', 1245.9, 1017, -Math.PI / 2, [1330, 1017]], ['night', 1245.9, 1017, -Math.PI / 2, [1330, 1017]]]) {
      S.ph(n + ' far'); if (n === 'night') S.T.setTime(22); P.teleport(far[0], far[1], -Math.PI / 2); S.f(20); await wait();
      S.ph(n + ' walk'); for (let k = 0; k <= 6; k++) { P.teleport(far[0] + ((x - far[0]) * k) / 6, far[1] + ((z - far[1]) * k) / 6, h); S.f(8, 5); await wait(); }
      S.ph(n + ' at'); S.look(8, 6); const F = S.A('fishing'); if (F.load) await F.load(); S.f(6); S.ph(n + ' fish'); S.note('דיג: ' + F.start()); await wait(); S.f(60, 4); await wait(); S.f(20, 4); F.stop(); S.f(6);
    }
  } },
  // נזק: שקעים, עשן, אש ורכב הרוס
  // r5-boats: המזח, התצוגה, ניסיון, קנייה, עבודה עם המבדוק הצף, ושיט — ביום ובלילה
  boats: { tod: 12, run: async () => {
    const S = window.__NC, T = S.T, B = S.A('boats'), P = S.A('player'); S.foot(); S.A('economy').add(2e5, 't');
    for (const tod of [12, 22]) {
      T.setTime(tod); S.ph('pier' + tod); P.teleport(904, 1050, -1.57); S.f(40);
      S.ph('preview' + tod); P.teleport(893.9, 1051.7, 3.14); S.f(20); B.openShop('M-650'); S.f(30); S.A('ui').closePhone(); S.f(10);
      S.ph('try' + tod); B.tryBoat('Y-60'); S.f(60); B.endTry(); S.f(20);
      S.ph('buy' + tod); const r = B.buy('J-110', 1); S.f(40); B.hurry(120); S.f(20);
      S.ph('work' + tod); P.teleport(910, 1048.3, 0); S.f(20); B.order(r.id, 'engine', 1); S.f(120); B.hurry(60); S.f(20);
    }
  } },
  damage: { tod: 12, run: async () => {
    const S = window.__NC, V = S.A('vehicles'), P = S.A('player'), id = S.car('sport'); V.setDamageMul(id, 5); S.f(2);
    const r = S.A('world').poi('airport_runway'), h = Math.PI / 2; let g = null;
    const hist = []; P.teleport(r.x - 60, r.z, h); S.f(2);
    for (let i = 0; i < 24; i++) { // נפילות מגובה — עד שהרכב הרוס (עשן מ-0.6, אש מ-0.85)
      S.ph('damage ' + (g ? Math.floor(g.damage * 5) / 5 : 0));
      V._testPose(id, { dy: 45, roll: i % 2 ? 180 : 0 }); S.f(40, 6); S.look(4, 3, 1);
      g = V.get(id); hist.push(g ? g.damage : null); if (!g || g.damage >= 1) break;
    }
    S.note('נזק: ' + hist.join(','));
    S.ph('destroyed'); S.f(60, 6); S.look(6); g = V.get(id); S.note('נזק סופי ' + (g ? g.damage : 'הרכב נעלם'));
  } },
  // שריפה בבניין (אירוע של traffic: אחרי 6–10 דקות נסיעה) והכבאית
  fire: { tod: 12, run: async () => {
    const S = window.__NC; S.car(); const p = S.A('world').poi('city_square'); S.go(p.x, p.z); S.ph('drive');
    const st = () => S.T.state().traffic.fire; let i = 0; for (; i < 700 && !(st() && st().state); i++) S.f(1, 60);
    const e = st(); S.note('שריפה: ' + JSON.stringify(e)); if (!e || !Number.isFinite(e.x)) { S.look(8, 60); S.f(200, 30); return; }
    S.ph('fire'); S.go(e.x, e.z); S.look(8, 20); S.f(120, 30); S.look(8, 20);
  } },
  cable: { tod: 12, run: async () => {
    const S = window.__NC, C = S.A('city').cablecar(); S.foot(); const pl = C.platform('bottom', 12, 6.3); S.ph('station'); S.A('player').teleport(pl.x, pl.z, 0); S.f(12); S.look(6);
    let ok = false; for (let k = 0; k < 400 && !ok; k++) { C.setTime(40 + k * 0.5); ok = C.poses().some((p) => p.st === 'bottom' && !p.arr && p.a > 5 && p.a < 12 && p.door > 0.9); }
    S.ph('ride'); try { C.board('bottom'); } catch (e) { S.note('board ' + e.message); } S.f(6); S.note('מצב: ' + C.state().mode); S.f(400, 12); S.ph('out'); try { C.abort('test'); } catch { /* */ } S.f(20); S.look(6);
    S.ph('top'); const t = C.stations().top.door; S.A('player').teleport(t.x, t.z, 0); S.f(12); S.look(6);
  } },
  train: { tod: 12, run: async () => {
    const S = window.__NC; S.foot(); for (const [id, x, z] of [['st_center', 2002, 1250], ['st_airport', 1902, 3291.7]]) { S.ph(id); S.A('player').teleport(x + 8, z + 14, 0); S.f(8); let seen = 0; for (let i = 0; i < 260; i++) { S.f(1, 24); const e = S.T.events(20).some((q) => q.type === 'transit:arrived' && q.payload.kind === 'train' && q.payload.stop === id); if (e) { seen = 1; S.look(8, 5); S.f(20, 10); break; } } S.note(id + (seen ? ': הרכבת הגיעה' : ': הרכבת לא הגיעה')); }
    S.ph('night'); S.T.setTime(21.5); S.f(60, 24); S.look(6);
  } },
  // כל משימות הסיפור: התחלה, שיחת הפתיחה, הסימון ליד המטרה
  missions: { tod: 12, run: async () => {
    const S = window.__NC, M = S.A('missions'), P = S.A('player'); let n = 0; const all = M.list().map((m) => m.id || m).filter((id) => /^m\d/.test(id));
    for (const id of all) {
      S.ph('start ' + id); let ok = false; try { ok = M.start(id, { force: true }); } catch (e) { S.note(id + ' ' + e.message); } if (!ok) { S.note('לא התחילה ' + id); continue; } n++;
      S.f(10, 6); for (let k = 0; k < 40 && M.active() && M.active().intro; k++) S.f(1, 60);
      const a = M.active(); if (a) { S.ph(id + ' ' + a.type); const tg = a.target; if (tg && Number.isFinite(tg.x)) { P.teleport(tg.x + 18, tg.z + 6, 0); S.f(4); S.look(4, 4, 2); } S.f(6, 6); if (P.vehicle()) { S.T.input.hold('up'); S.f(6, 6); S.T.input.clear(); } }
      S.ph('end ' + id); try { if (M.active()) M.complete(); } catch { /* */ } S.f(6, 6); try { if (M.active()) M.abort(); } catch { /* */ } S.calm(); S.f(2);
    }
    S.note('התחילו ' + n + '/' + all.length);
  } },
  jobs: { tod: 11, solver: true, run: async () => {
    const S = window.__NC, M = S.A('missions'), EC = S.A('economy'), H = window.__cmp;
    for (const id of ['delivery', 'taxi', 'tow', 'ambulance', 'ground', 'races', 'photo']) try { EC.unlock('jobs:' + id); } catch { /* */ }
    for (const job of ['delivery', 'taxi', 'tow', 'ambulance', 'ground']) {
      S.ph('job ' + job); let ok = false; try { if (M.active()) M.abort(); S.f(6); ok = !!M.startJob(job); } catch (e) { S.note(job + ' ' + e.message); }
      if (!ok) { S.note('לא התחילה ' + job); continue; }
      H.phase = () => { const a = M.active(); return 'job ' + job + ' ' + (a ? (a.intro ? 'intro' : a.type + '/' + (a.phase || a.need || '')) : 'end'); };
      const r = window.__solveMission(M.active().id, { noStart: true, maxTicks: 60 * 400 }); S.note(job + ': ' + (r.ok ? 'הושלמה' : 'נעצרה — ' + r.why) + ' · ' + r.steps.length + ' שלבים'); S.f(20, 6); S.look(4);
      await S.fa(2); S.calm();
    }
    const L = (M.list() || []).map((m) => m.id || m).concat((M.available ? M.available() : []).map((m) => m.id || m));
    for (const id of new Set(L.filter((x) => /^(race|photo|gig|stunt)/.test(x)).slice(0, 6))) { S.ph('side ' + id); try { if (M.active()) M.abort(); if (M.start(id, { force: true })) { S.f(20, 10); const a = M.active(); if (a && a.target) { S.A('player').teleport(a.target.x + 15, a.target.z, 0); S.f(4); S.look(4); } } else S.note('לא התחילה ' + id); } catch (e) { S.note(id + ' ' + e.message); } }
  } },
  npc: { tod: 12, run: async () => {
    const S = window.__NC, N = S.A('npc'), P = S.A('player'); S.foot();
    for (const id of ['zeev', 'mordechai', 'shuki', 'shmuel', 'shabtai', 'gideon', 'nahum', 'alon', 'mayor', 'yoni']) { S.ph('npc ' + id); try { N.scene(id); const g = N.get(id); if (g) { P.teleport(g.x + 3, g.z + 3, 0); S.f(4); S.look(4, 2, 2); } else S.note('אין ' + id); } catch (e) { S.note(id + ' ' + e.message); } }
    S.ph('converse'); try { S.note('שיחה: ' + JSON.stringify(N.converse('zeev', [{ id: 'x.1', char: 'zeev', text: 'שלום' }, { id: 'x.2', char: 'yosef', text: 'שלום וברכה' }]))); } catch (e) { S.note(e.message); } await S.fa(60, 6);
    S.ph('companion'); try { const p = P.position(), id = S.car(); N.spawn('shuki', { x: p.x + 2, z: p.z }); N.board('shuki', { vid: id, instant: true }); } catch (e) { S.note(e.message); } S.f(20); S.look(4, 2);
    S.ph('night'); S.T.setTime(21); S.f(10); S.look(4);
  } },
  // ---- פנים: נכנסים, הולכים, מסתובבים, יוצאים; ושוב בלילה (כניסה שנייה — אחרי שהכניסה הראשונה פורקה)
  mall: { tod: 12, run: async () => {
    const S = window.__NC, m = S.A('city').mall(), d = m.door(), P = S.A('player'); S.calm(); S.foot();
    for (const v of ['1', '2 night']) { if (v !== '1') { S.ph('night'); S.T.setTime(21); S.f(8); } S.ph('door ' + v); P.teleport(d.x + 3, d.z + 3, 0); S.f(8); S.ph('enter ' + v); m.enter(); if (!await S.until(400, () => m.inside())) S.note('לא נכנס'); await S.fa(20); S.ph('inside ' + v); for (let i = 0; i < 6; i++) { S.T.input.hold('up'); S.f(12, 6); S.T.input.release('up'); S.T.input.hold('right'); S.f(5, 6); S.T.input.clear(); } S.ph('exit ' + v); m.exit(); await S.until(300, () => !m.inside() && P.controlEnabled()); await S.fa(20); S.ph('outside ' + v); await S.fa(20); S.look(6); }
  } },
  terminal: { tod: 12, run: async () => {
    const S = window.__NC, m = S.A('city').terminal(), d = m.door(), P = S.A('player'); S.calm(); S.foot();
    for (const v of ['1', '2 night']) { if (v !== '1') { S.ph('night'); S.T.setTime(21); S.f(8); } S.ph('door ' + v); P.teleport(d.x + 3, d.z + 3, 0); S.f(8); S.ph('enter ' + v); m.enter(); if (!await S.until(400, () => m.inside())) S.note('לא נכנס'); await S.fa(20); S.ph('inside ' + v); for (let i = 0; i < 8; i++) { S.T.input.hold('up'); S.f(16, 6); S.T.input.release('up'); S.T.input.hold('right'); S.f(5, 6); S.T.input.clear(); }
      S.ph('gates ' + v); m.walkTo(0, 42, Math.PI); S.f(20, 6); S.ph('arrivals ' + v); m.walkTo(104, 30, -Math.PI / 2, -0.1, 1); S.f(30, 6);
      S.ph('exit ' + v); m.exit(); await S.until(300, () => m.state() === 'out' && P.controlEnabled()); await S.fa(20); S.ph('outside ' + v); await S.fa(20); S.look(6); }
  } },
  // אולם מיון המזוודות: נטען כשמתקרבים, נכנסים, רכבות נטענות ויוצאות, הטיילת, הרחבה וחזרה — יום ולילה
  baghall: { tod: 12, run: async () => {
    const S = window.__NC, m = S.A('city').terminal(), d = m.door(), P = S.A('player'); S.calm(); S.foot(); P.teleport(d.x + 3, d.z + 3, 0); S.f(8); S.ph('enter', 'transition'); m.enter(); if (!await S.until(400, () => m.inside())) S.note('לא נכנס'); await S.fa(20);
    for (const v of ['', ' night']) {
      if (v) { S.ph('night'); S.T.setTime(21); S.f(8); } S.ph('load' + v); m.walkTo(-142, 3.4, -Math.PI / 2, 0, 0); S.f(4); if (!await S.until(200, () => m.bagHall().ready)) S.note('האולם לא נטען'); S.ph('door' + v); S.T.input.hold('up'); await S.fa(30, 6); S.T.input.clear();
      for (const [n, x, z, y] of [['bays', -158, 18.6, -1.2], ['cart', -180.6, 17.6, 0.25], ['xray', -156.2, 15.4, 2.4], ['inbound', -195, 30.5, 1.5], ['ramp', -198, 36, 2.9]]) { S.ph(n + v); m.walkTo(x, z, y, 0, 0); await S.fa(12, 90); }
      S.ph('air door' + v); m.walkTo(-190.7, 31.4, Math.PI, 0, 0); S.T.input.hold('up'); await S.fa(40, 6); S.T.input.clear(); await S.fa(6);
      S.ph('drop' + v); { const B = m.bags(); for (const F of B.flow.flights.values()) if (B.drop(F.plane, 'TC-1111' + v.length, 34)) break; } m.walkTo(-176, 18.6, -0.35, 0, 0); await S.fa(40, 120);
      S.ph('apron' + v); m.walkTo(-202, 48, Math.PI, 0, 0); S.T.input.hold('up'); await S.until(200, () => m.state() === 'out', 4); S.T.input.clear(); await S.fa(20); S.look(6); S.ph('back' + v); P.teleport(1698, 3434, 0); S.f(20); S.T.input.hold('up'); if (!await S.until(300, () => m.inside(), 4)) S.note('לא חזר'); S.T.input.clear(); await S.fa(10);
    }
  } },
  // בית השחקן בכל רמה (חוץ + פנים), ואחר כך בית השכן — יום ולילה
  home: { tod: 12, run: async () => {
    const S = window.__NC, H = S.A('home'), P = S.A('player'), T = S.T; S.calm(); S.foot();
    const turn = () => { T.input.hold('up'); S.f(16, 6); T.input.clear(); for (let i = 0; i < 6; i++) { T.input.hold('right'); S.f(4, 6); T.input.clear(); S.f(2); } };
    const visit = async (tag, X, wt) => {
      const d = X.info().door; S.ph('door ' + tag); P.teleport(d.x, d.z, d.heading || 0); S.f(10); S.look(4);
      S.ph('enter ' + tag); X.enter(); if (!await S.until(200, () => H.inside())) { S.note('לא נכנס ' + tag); return; } await S.fa(10); S.ph('inside ' + tag); turn(); if (wt) { S.ph('basement ' + tag); H.walkTo(-7.3, 0.89, -Math.PI / 2, 'basement'); turn(); }
      S.ph('exit ' + tag); X.exit(); await S.until(200, () => !H.inside() && P.controlEnabled()); S.f(10); S.look(6);
    };
    const max = (H.levels() || { max: 1 }).max; for (let n = 1; n <= max; n++) { S.ph('level ' + n); H.setLevels(n, n); S.f(6); await visit('home L' + n, H); }
    await visit('neighbor', H.neighbor, true);
    S.ph('night'); T.setTime(21); S.f(8); await visit('home night', H); await visit('neighbor night', H.neighbor, true);
  } },
  garage: { tod: 12, run: async () => {
    const S = window.__NC, G = S.A('growth'), I = G.interior(), P = S.A('player'); S.calm(); S.foot();
    for (let st = 1; st <= 5; st++) {
      S.ph('stage ' + st); if (st > 1) { G.setStage(st); await S.fa(60, 6); }
      for (const pl of I.places()) {
        const n = st + ':' + pl.id; S.ph('door ' + n); P.teleport(pl.door.x, pl.door.z, pl.door.heading || 0); S.f(8); S.look(4); S.ph('enter ' + n); const p = I.enter(pl.id); if (!await S.until(400, () => I.inside())) { S.note('לא נכנס ' + n); continue; } if (p && p.then) await p; await S.fa(15);
        S.ph('inside ' + n); for (let i = 0; i < 4; i++) { S.T.input.hold('up'); S.f(10, 6); S.T.input.release('up'); S.T.input.hold('right'); S.f(6, 6); S.T.input.clear(); }
        // המתחם בשלב 5: הקומות העליונות (מעלית) — קומה מוצגת לבד, עם מנורות אחרות
        if (st === 5 && pl.id === 'compound') for (const [k, x, z, y] of [['lobby', 66, 6, 0], ['f1', 66, 15, 4], ['f2', 60, 9, 8], ['f3', 60, 8, 12], ['f4', 78, 10, 16], ['f5', 60, 12, 20], ['f6', 60, 8, 24], ['f7', 60, 8, 28], ['roof', 66, 20, 32], ['f2 again', 60, 9, 8], ['hall', 0, 3, 0]]) { S.ph('floor ' + k); I.walkTo(x, z, Math.PI, -0.05, y); S.f(6, 6); for (let i = 0; i < 4; i++) { S.T.input.hold('right'); S.f(6, 6); S.T.input.clear(); } S.note(k + ' y=' + I.pos().y); }
        S.ph('exit ' + n); I.exit(); await S.until(200, () => !I.inside()); await S.fa(20); S.ph('outside ' + n); await S.fa(15);
      }
    }
  } },
  // r9-mygarage: מסך השדרוגים, חישוקים ומדבקות על הרכב בעולם, והזמנת הרכב (T)
  mycar: { tod: 12, run: async () => {
    const S = window.__NC, T = S.T, P = S.A('player'), E = S.A('economy'), U = S.A('ui'); S.calm(); T.emit('story:chapter', { chapter: 5 }); E.unlock('garage'); E.unlock('garage_upgrades'); E.add(90000, 'בדיקה'); for (const id of ['sedan', 'sport']) if (!E.ownedVehicles().some((v) => v.id === id)) E.buyVehicle(id);
    const g = S.A('world').poi('garage_turbo'), L = { sedan: { rim: 'mesh', rimC: 'gold', rimS: 'l', calC: 'red', spoiler: 'wing', wrap: 'wave', wrapC: '#f5b700', tint: 3, stk: [{ k: 'bolt1', p: 'doors', s: 3, c: '#f5b700' }, { k: 'num7', p: 'hood', s: 2, c: '#f1f1ee' }] }, sport: { rim: 'split', rimC: 'black', skirt: 'sport', stk: [{ k: 'text', p: 'glass', s: 2, c: '#f1f1ee', t: 'טורבו' }] } };
    for (const id of ['sedan', 'sport']) {
      S.ph('take ' + id); S.foot(); P.teleport(g.x, g.z, g.heading || 0); S.f(12); E.takeVehicle(id, { enter: true }); await S.fa(30);
      for (const tab of ['rim', 'stk', 'kits']) { S.ph('hall ' + id + ' ' + tab); U.tuneHall({ tab }); await S.fa(24); U.closeTuneHall(); await S.fa(4); }
      S.ph('buy ' + id); if (!E.buyTune(L[id], { show: id === 'sedan' })) S.note('לא נקנה ' + id); if (id === 'sedan') await S.until(400, () => !E.tuneInstall(), 6); await S.fa(24); S.look(4);
    }
    for (const id of ['sedan', 'sport', 'sedan']) { S.ph('call ' + id); S.foot(); P.teleport(g.x + 260, g.z + 120, 0); S.f(12); const r = E.callCar ? E.callCar(id) : null; if (r && !r.ok) S.note('לא הגיע ' + id + ' ' + r.reason); await S.fa(40, 6); S.look(4); }
  } },
  // מוניות טורבו (r10-taxi): המסך והצילומים, המונית מגיעה, הנסיעה משתי המצלמות, ו"להגיע עכשיו"
  taxi: { tod: 12, run: async () => {
    const S = window.__NC, X = S.A('taxi'), ph = () => (X.state() || {}).ph; S.foot(); S.A('economy').add(5000, 'בדיקה'); S.go(1700, 3352, false); await X.load();
    S.ph('hall'); await X.open(); await S.fa(60, 1); S.T.stepOnly(1); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); await S.fa(10, 1);
    S.ph('come'); const d = S.A('city').mall().gates()[0]; X.order({ name: 'קניון', x: d.x, z: d.z, nx: d.out[0], nz: d.out[1] }, 'watch'); await S.until(300, () => ph() === 'go'); S.ph('cab'); S.f(70, 5); S.ph('look'); for (let i = 0; i < 12; i++) { S.A('player').view(i * 0.55, -0.1); S.f(3, 2); }
    S.ph('out'); S.T.input.tap('camera'); S.f(70, 5); S.ph('arrive'); X.arrive(); await S.until(200, () => ph() !== 'go' && ph() !== 'jump'); S.f(30, 4); S.look(8);
    S.ph('now'); X.order({ name: 'העירייה', x: 1861.5, z: 1690.6 }, 'now'); await S.fa(20, 2); await S.until(300, () => !ph() || ph() === 'leave'); S.f(30, 4); S.look(8); if (ph() && ph() !== 'leave') S.note('לא הגענו: ' + ph());
  } },
  taxi_night: { tod: 22, run: async () => {
    const S = window.__NC, X = S.A('taxi'), ph = () => (X.state() || {}).ph; S.foot(); S.A('economy').add(5000, 'בדיקה'); S.go(1700, 3352, false); await X.load();
    S.ph('hall'); await X.open(); await S.fa(60, 1); S.T.stepOnly(1); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); await S.fa(10, 1);
    S.ph('come'); const d = S.A('city').mall().gates()[0]; X.order({ name: 'קניון', x: d.x, z: d.z, nx: d.out[0], nz: d.out[1] }, 'watch'); await S.until(300, () => ph() === 'go'); S.ph('cab'); S.f(70, 5); S.ph('look'); for (let i = 0; i < 12; i++) { S.A('player').view(i * 0.55, -0.1); S.f(3, 2); }
    S.ph('out'); S.T.input.tap('camera'); S.f(70, 5); S.ph('arrive'); X.arrive(); await S.until(200, () => ph() !== 'go' && ph() !== 'jump'); S.f(30, 4); S.look(8);
    S.ph('now'); X.order({ name: 'העירייה', x: 1861.5, z: 1690.6 }, 'now'); await S.fa(20, 2); await S.until(300, () => !ph() || ph() === 'leave'); S.f(30, 4); S.look(8); if (ph() && ph() !== 'leave') S.note('לא הגענו: ' + ph());
  } },
  skytower: { tod: 12, run: async () => {
    const S = window.__NC, K = S.A('city').skytower(), P = S.A('player'), T = S.T, d = K.door(); S.calm(); S.foot(); const C = () => K.in();
    for (const v of ['1', '2 night']) {
      if (v !== '1') { S.ph('night'); T.setTime(21); S.f(8); } S.ph('door ' + v); P.teleport(d.x, d.z + 3, 0); S.f(10); S.look(6); S.ph('enter ' + v); K.enter('lobby'); if (!await S.until(400, () => K.inside())) { S.note('לא נכנס'); continue; } await S.fa(20);
      S.ph('lobby ' + v); T.input.hold('up'); S.f(20, 6); T.input.clear(); T.input.hold('right'); S.f(12, 6); T.input.clear();
      S.ph('lift ' + v); C().buyTicket(); C().goAction('lift'); S.f(2); C().act('lift'); S.f(24); T.input.tap('action'); /* F — מדלגים על רוב הנסיעה */ if (!await S.until(900, () => C() && C().floor() === 'deck' && C().mode() === 'walk', 4)) S.note('המעלית לא הגיעה');
      S.ph('deck ' + v); S.f(8); for (let i = 0; i < 6; i++) { T.input.hold('right'); S.f(5, 6); T.input.clear(); S.f(3); } S.ph('scope ' + v); C().goAction('scope0'); S.f(2); C().act('scope0'); S.f(10); T.input.tap('action'); S.f(4);
      S.ph('exit ' + v); K.exit(); await S.until(200, () => !K.inside()); await S.fa(20); S.ph('outside ' + v); await S.fa(15); S.look(6);
    }
    S.ph('show'); T.setTime(20); S.go(d.x, d.z + 60, false); S.f(200, 30); S.look(6);
  } },
  // שינוי איכות מהתפריט: 30 הפריימים שאחרי הלחיצה (התפריט עוד פתוח, המצלמה עומדת) — transition; הנסיעה שאחריהם — play
  quality: { tod: 12, run: async (Q) => {
    const S = window.__NC; S.car(); S.f(10);
    const seq = { low: ['medium', 'high', 'medium', 'low'], medium: ['high', 'medium', 'low', 'medium'], high: ['medium', 'low', 'medium', 'high'] }[Q];
    let prev = Q; for (const q of seq) { S.ph(prev + '→' + q, 'transition'); S.T.settings.set('quality', q); await S.until(1, () => { const g = document.querySelector('.tc-gl-lost'); return !g || g.style.display === 'none'; }, 1); await S.fa(30, 1); S.ph(prev + '→' + q + ' drive'); S.drive(40); S.look(8); S.ph(prev + '→' + q + ' night'); S.T.setTime(21); S.f(8); S.look(4); S.T.setTime(12); S.f(6); prev = q; }
  } },
};

// בדיקת הכלי עצמו (לא חלק מ-all): שלוש תוכניות חדשות בכוונה — חומר חדש, מצב שהשתנה בחומר קיים, ואחת מאחורי מסך מכוסה
const SELF = { tod: 12, run: async () => {
  const S = window.__NC, sc = S.A('render').scene(); let o = null; S.f(3); sc.traverse((x) => { if (!o && x.isMesh && !x.isInstancedMesh && x.visible && x.material.isMeshStandardMaterial && x.geometry.attributes.uv) o = x; });
  const m = o.material.clone(); m.defines = { ...m.defines, TC_SELFTEST: 1 }; const k = o.clone(false); k.material = m; k.name = 'selftest'; k.frustumCulled = false; k.visible = true; k.userData = { shadow: false, tcShadowSet: true }; k.castShadow = false; sc.add(k);
  S.ph('new'); await S.fa(20); S.ph('state'); m.flatShading = !m.flatShading; m.needsUpdate = true; await S.fa(20);
  S.ph('covered'); S.A('ui').fade(true, 0); m.defines.TC_SELFTEST = 2; m.needsUpdate = true; S.f(3); S.A('ui').fade(false, 0); S.note('צפוי על selftest: covered — transition; state — play (רשת הביטחון לא תופסת חומר מוכר שהשתנה); new — background, ועם --no-parallel play');
} };

// ---------- ההבדל בין מפתחות ----------
const cache = new Map();
const parse = (k) => { if (!cache.has(k)) cache.set(k, parseKey(k)); return cache.get(k); };
function cdiff(a = '', b = '') { let i = 0; while (i < a.length && a[i] === b[i]) i++; const c = (s) => JSON.stringify(s.slice(Math.max(0, i - 8), i + 50).replace(/\s+/g, ' ')); return `customKey:${c(a)}→${c(b)}`; }
function keyDiff(from, to) {
  const a = parse(from), b = parse(to), d = [];
  if (a.raw || b.raw) return a.raw === b.raw ? [] : ['RawShader'];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'flags') { for (const x of a.flags) if (!b.flags.includes(x)) d.push('−' + x); for (const x of b.flags) if (!a.flags.includes(x)) d.push('+' + x); }
    else if (k === 'defines') { for (const x of new Set([...Object.keys(a.defines), ...Object.keys(b.defines)])) if (a.defines[x] !== b.defines[x]) d.push(`define ${x}:${a.defines[x] ?? '∅'}→${b.defines[x] ?? '∅'}`); }
    else if (a[k] !== b[k]) d.push(k === 'custom' ? cdiff(a.custom, b.custom) : k === 'shader' ? 'shader(מקור)' : `${k}:${a[k] || '∅'}→${b[k] || '∅'}`);
  }
  return d;
}
function closest(key, cands) { let best = null; for (const c of cands) { const d = keyDiff(c.key, key); if (!best || d.length < best.d.length) best = { c, d }; } return best; }

// ---------- הרצה ----------
if (argv.includes('--list')) { console.log(Object.keys(SCN).join(',')); process.exit(0); }
const want = arg('--scn', 'all') === 'all' ? Object.keys(SCN).filter((k) => k !== 'line') : arg('--scn', '').split(',');
SCN.selftest = SELF;
const FROM = arg('--from', null); // סיכום משותף לכמה קובצי ‎--json של הרצות נפרדות, בלי דפדפן
const bad = want.filter((n) => !SCN[n]); if (bad.length) { console.error('אין תרחיש: ' + bad + ' (יש: ' + Object.keys(SCN) + ')'); process.exit(2); }
const src = srcMapper(DIST);
const server = FROM ? null : await serve(DIST, 0);
const browser = FROM ? null : await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const all = []; const brokenRuns = [];
if (FROM) for (const f of FROM.split(',')) all.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
else for (const Q of arg('--q', 'low').split(',')) for (const name of want) {
  const sc = SCN[name], t0 = Date.now(), errors = [];
  const page = await browser.newPage({ viewport: { width: 160, height: 90 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(600000);
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await trackMaterials(page, DIST); await hookPage(page); if (!argv.includes('--no-parallel')) await emulateParallel(page);
  let res = null, err = null;
  try {
    await page.goto(server.url + `?test&realidle&nosave&nomenu&rq=${Q}&tod=${sc.tod}&seed=3`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error');
    if (sc.solver) await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8') });
    await page.evaluate(`(${helpers.toString()})(${MAX})`);
    err = await page.evaluate(`(async () => { try { await (${sc.run.toString()})(${JSON.stringify(Q)}); return null; } catch (e) { return String(e && e.message || e); } })()`);
    res = await page.evaluate(() => { const H = window.__cmp; return { base: H.baseList, list: H.list, released: H.released, notes: window.__NC.notes, par: window.__cmpParallel || (window.__TC3D.api('render').renderer().extensions.has('KHR_parallel_shader_compile') ? 'native' : 'none'), total: window.__TC3D.api('render').renderer().info.programs.length, tick: window.__TC3D.state().tick, sys: Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v[0].error) }; });
  } catch (e) { err = 'הדף נפל: ' + e.message.split('\n')[0]; }
  await page.close().catch(() => {});
  if (!res) { console.log(`\n### ${Q} · ${name} — ${err}`); brokenRuns.push(`${Q}/${name}: ${err}`); continue; }
  if (err) brokenRuns.push(`${Q}/${name}: ${err}`);
  const seen = res.base.map((b) => ({ ...b })); const n = { play: 0, background: 0, transition: 0, load: 0 };
  const rows = res.list.map((p) => {
    n[p.cls]++;
    const id = p.key; const again = seen.find((s) => s.key === id);
    const head = parse(id).shader;
    const pool = p.info && p.info.sh ? seen.filter((s) => s.sh === p.info.sh || s.name === p.name) : seen.filter((s) => parse(s.key).shader === head);
    const near = again ? null : closest(id, pool);
    const ownKeys = [...new Set([...(p.info ? p.info.own : []), ...(p.info ? p.info.fromOwn : [])])].filter((k) => k !== id);
    const own = ownKeys.length ? closest(id, ownKeys.map((key) => ({ key }))) : null;
    seen.push({ name: p.name, key: id, user: `${p.mat} ${p.obj}`, sh: p.info && p.info.sh });
    const I = p.via === 'shadow' && p.objMat ? p.objMat : p.info;
    return { q: Q, scn: name, phase: p.phase, cls: p.cls, via: p.via, name: p.name, mat: p.mat, objMat: p.objMat && p.objMat.label, obj: p.obj, src: I ? src(I.fromSrc && I.fromSrc.length ? I.fromSrc : I.src) : '', born: I && I.born, key: id, again: !!again, own: own && own.d, near: near && { d: near.d, user: near.c.user, name: near.c.name }, stack: p.stack, fog: p.fog };
  });
  all.push(...rows);
  console.log(`\n### ${Q} · ${name} — אחרי הטעינה ${res.base.length} · בסוף ${res.total} (שוחררו ${res.released}) · play ${n.play} · transition ${n.transition} · background ${n.background}${n.load ? ' · load ' + n.load : ''} · קומפילציה מקבילה: ${res.par} · ${res.tick} צעדים, ${((Date.now() - t0) / 1000).toFixed(0)} שנ'${err ? ' · !! ' + err : ''}`);
  for (const r of rows) {
    if (r.cls === 'load') continue;
    console.log(`  ${r.cls === 'play' ? '✗ play' : '· ' + r.cls} [${r.phase}] ${r.name} · ${r.mat}${r.objMat ? ' ←' + r.objMat : ''} · ${r.obj} · ${r.via} · נוצר ב-${r.src || '?'} (${r.born || '?'})`);
    console.log('       ' + why(r));
  }
  if (res.notes.length) console.log('  הערות: ' + res.notes.join(' | '));
  if (res.sys.length || errors.length) console.log('  שגיאות: ' + [...res.sys, ...errors].slice(0, 5).join(' | '));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(all, null, 1));
}
if (browser) { await browser.close(); await server.close(); }
function why(r) {
  if (r.again) return 'אותה תוכנית כבר הייתה ושוחררה (dispose) — נבנית שוב';
  if (r.own) return `לחומר כבר הייתה תוכנית; השתנה: ${r.own.join(' ; ')}`;
  if (!r.near) return 'שיידר חדש לגמרי (אין תוכנית מאותו סוג)';
  return `חומר בלי תוכנית; הקרובה (${r.near.user || r.near.name}): ${r.near.d.join(' ; ')}`;
}

// ---------- סיכום ----------
for (const cls of ['play', 'transition', 'background']) {
  const L = all.filter((r) => r.cls === cls); if (!L.length) continue;
  const g = new Map(); for (const r of L) { const k = r.q + '|' + r.name + '|' + r.mat + '|' + r.src + '|' + why(r).replace(/\(.*?\): /, ''); if (!g.has(k)) g.set(k, { r, n: 0, at: new Set() }); const e = g.get(k); e.n++; e.at.add(r.scn + '[' + r.phase + ']'); }
  console.log(`\n=== ${cls}: ${L.length} תוכניות, ${g.size} שונות ===`);
  for (const { r, at } of g.values()) console.log(`${r.q} · ${r.name} · ${r.mat} · ${r.src || '?'} · ${why(r)}\n      ב: ${[...at].slice(0, 8).join(', ')}${at.size > 8 ? ` ועוד ${at.size - 8}` : ''}`);
}
const nPlay = all.filter((r) => r.cls === 'play').length, nTr = all.filter((r) => r.cls === 'transition').length, nBg = all.filter((r) => r.cls === 'background').length;
const fail = nPlay > 0 || (STRICT && nTr > 0) || brokenRuns.length > 0;
if (brokenRuns.length) console.log('\nתרחישים שלא הושלמו: ' + brokenRuns.join(' | '));
console.log(`\n${fail ? '✗ נכשל' : '✓ עבר'} — play ${nPlay} · transition ${nTr} · background ${nBg}${STRICT ? ' (--strict)' : ''}`);
process.exit(fail ? 1 : 0);
