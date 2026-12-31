// "שחקן אנושי" — הצד של Node. משחק משימות במקשים בלבד (?test&keys): נוהג, הולך, משיט, לוחץ E/F/G, ומחכה לשיחות.
// רושם ציר זמן מלא (שורות, שלבים, הודעות, פעולות, התנגשויות), מוצא "רגעים מתים", ומצלם כל שלב.
// שימוש כספרייה:  import { openGame } from './human.mjs';  const h = await openGame({ shots: dir });  await h.play('m01');
// שימוש ככלי:     node tests/missions/human/play.mjs --from=m01 --upto=m05 --shots=/tmp/x
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { ROOT, loadWorld, makeEnv, readJson } from '../world_node.mjs';
import { buildCourse } from '../../../src/systems/missions/routes.js';
import { computeLayout } from '../../../src/systems/home/house8/layout.js';
import { createRoadNet } from '../../../src/systems/missions/roadnet.js';

const INPAGE = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'inpage.js'), 'utf8');
const mmss = (t) => { t = Math.round(t / 60); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

// מנעול: לכל היותר 2 דפדפנים בבת אחת במחשב הזה (סוכנים במקביל)
const LOCKS = path.join('/tmp', 'tc3d_browser_slots');
export async function slot(max = +(process.env.TC3D_SLOTS || 2)) {
  fs.mkdirSync(LOCKS, { recursive: true });
  for (;;) {
    for (let i = 0; i < max; i++) {
      const f = path.join(LOCKS, 's' + i);
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.rmSync(f); } catch { /* */ } }; process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { free(); process.exit(1); }); return free; } catch { /* תפוס */ }
      try { const pid = +fs.readFileSync(f, 'utf8'); try { process.kill(pid, 0); } catch { fs.rmSync(f); i--; } } catch { /* */ }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

export async function openGame(o = {}) {
  const free = await slot();
  const world = loadWorld(), net = createRoadNet(world.roads);
  const server = await serve(path.resolve(o.dist || process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', ...(o.audio ? ['--autoplay-policy=no-user-gesture-required'] : [])] });
  let page = null; const errors = [];
  // keep — אותו חלון, דף חדש (reopen): ה-localStorage נשאר, ועם &persist השמירה האוטומטית נטענת מהדפדפן
  const boot = async (tick0 = 0, keep = false) => {
  if (!keep) {
  page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
  // בלי הקשר שמע: קולות מוקלטים מתנגנים לפי שעון אמיתי, והסימולציה רצה פי ~25 — רשת הביטחון של comms/converse הייתה "מדלגת" על שורות
  // (וב-20 שנ׳ משחק נשמעה שורה אחת מתוך שלוש). בלי שמע כל שורה נגמרת לפי זמן הקריאה שלה, בזמן משחק. עם שמע: openGame({audio:true})
  if (!o.audio) await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  }
  await page.goto(server.url + '?test&rstill&keys' + (o.params || ''));
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 90000 });
  await page.evaluate((q) => window.__TC3D.settings.set('quality', q), o.quality || 'low'); // כמו המחשב של הבעלים; חד בצילום
  await page.evaluate((n) => { window.__H0 = n; }, tick0); await page.addScriptTag({ content: INPAGE });
  await page.addScriptTag({ path: path.join(ROOT, 'tests/missions/solver.js') });
  await page.addScriptTag({ content: '(() => {' + fs.readFileSync(path.join(ROOT, 'src/systems/missions/roadnet.js'), 'utf8').replace(/^export /gm, '') + '\nwindow.__roadnet = createRoadNet; })();' });
  await page.evaluate((roads) => { window.__H = window.__mkH(window.__roadnet(roads)); }, world.roads);
  // שורה בלי הקלטה מוצגת ככתובית בלבד — נרשמת גם היא (אחרת נראה כאילו שקט)
  await page.evaluate(() => { const T = window.__TC3D, U = T.api('ui'), f = U.subtitle; window.__subt = []; if (f) U.subtitle = (who, text, ...r) => { if (text) window.__subt.push({ t: T.state().tick, who: String(who || ''), text: String(text) }); return f.call(U, who, text, ...r); }; });
  };
  await boot();
  const ev = (fn, a) => page.evaluate(fn, a);
  const h = { get page() { return page; }, ev, net, world, errors, notes: [], timeline: [], quiet: !!o.quiet, shotsDir: o.shots || null, shotN: 0 };
  const log = (...a) => { if (!h.quiet) console.log(...a); };
  h.log = log;
  h.note = (t) => { h.notes.push(t); log('  !! ' + t); };
  // הקירות של בית השחקן לפי הרמה (ההליכה ליד הבית עוקפת אותם, כמו עין אנושית)
  const HC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/home/house8.json'), 'utf8')); let ext0 = 0;
  const homeBlocks = (n) => {
    const L = computeLayout(HC, n), o = HC.origin, R = [];
    for (const s of L.sites) R.push([s.x0, s.z0, s.x1, s.z1]);
    const m = L.main, dx = m.x0 + m.doorX, w = m.T.palace ? 2.3 : m.T.grand ? 1.8 : 1.2; R.push([dx - w, m.z1, dx + w, m.z1 + (m.T.palace || m.T.grand ? 3.0 : 1.9)]);
    for (const g of [L.garage.north, L.garage.south]) if (g) { R.push([g.x0, g.z0, g.x0 + 0.4, g.z1], [g.x1 - 0.4, g.z0, g.x1, g.z1]); const z = g === L.garage.north ? g.z0 : g.z1; R.push([g.x0, z - 0.2, g.x1, z + 0.2]); }
    if (L.aqua) R.push([L.aqua.x0 - 1.2, L.aqua.z0 - 1.2, L.aqua.x1 + 1.2, L.aqua.z1 + 1.2]);
    if (L.pad) for (const [a, b] of [[0.75, 0.75], [1, 0.37], [0.37, 1]]) R.push([L.pad.x - L.pad.r * a, L.pad.z - L.pad.r * b, L.pad.x + L.pad.r * a, L.pad.z + L.pad.r * b]);
    if (L.fountain) R.push([L.fountain.x - L.fountain.r, L.fountain.z - L.fountain.r, L.fountain.x + L.fountain.r, L.fountain.z + L.fountain.r]);
    return R.map((b) => [b[0] + o[0], b[1] + o[1], b[2] + o[0], b[3] + o[1]]);
  };
  h.status = async (full) => { const s = await ev((f) => window.__H.status(f), full); if (s.ext && s.ext !== ext0) { ext0 = s.ext; await ev((l) => window.__H.setBlocks(l), homeBlocks(ext0)); } return s; };
  // יוצאים מהבית או ממבנה לפני שנוסעים הלאה: המדרגות ב-F, ומתוך הדלת החוצה
  h.leaveIn = async () => {
    for (let k = 0; k < 8; k++) {
      const s = await h.status(); if (s.rm && s.rm.s !== 'out') { const e = await ev(() => { const RM = window.__TC3D.api('city').rooms(), p = RM.pos(); const q = p && RM.exits().filter((x) => x.storey === p.storey)[0]; if (!q) return 'none'; window.__H.roomWalk({ to: { x: q.x, z: q.z }, near: 0.3 }); return window.__H.roomWalk({ to: { x: q.x + q.out[0] * 2, z: q.z + q.out[1] * 2 }, near: 0.2, max: 240, straight: true }).why; }); await h.enterWait(); await h.step(30); if (e === 'none') { h.note('יציאה ממבנה מקומה אחרת — בפקודה'); await ev(() => window.__TC3D.api('city').rooms().exit()); await h.step(60); } continue; }
      if (!s.in) return;
      const down = await ev(() => { const q = document.querySelector('.actprompt.on'); return !!q && /לרדת/.test(q.textContent); });
      if (s.in.f > 0 && down) { await h.tap('action'); await h.step(130); continue; }
      if (s.in.f > 0) { h.note('ירידה מהקומה העליונה בבית — בפקודה (home.exit)'); await ev(() => window.__TC3D.api('home').exit()); await h.step(60); continue; }
      const d = await ev(() => { const H = window.__TC3D.api('home'), q = H.info ? H.info() : null; return (q && q.door) || null; }); if (!d) { await ev(() => window.__TC3D.api('home').exit()); await h.step(60); continue; }
      await h.indoor({ x: d.x, z: d.z - 0.6, label: 'הדלת' }, { near: 0.25, max: 900 }); await ev(() => window.__H.indoorPush(0, 1)); await h.step(40);
    }
  };
  // בתוך הבית: הליכה עם מקשים; הדלת — בהליכה (או F, עד ש-walkdoor קיים), המדרגות — F
  h.indoor = async (t, op = {}) => { const r = await ev(([x, z, op]) => window.__H.indoor(x, z, op), [t.x, t.z, op]); await h.pull(); log(`      בפנים → ${t.label || ''} (${t.x.toFixed(1)},${t.z.toFixed(1)}): ${r.why}, ${Math.round(r.ticks / 60)} שנ׳, נשאר ${r.d}`); return r; };

  // אירועים מאז הקריאה הקודמת → ציר הזמן (הזמן המדויק נרשם בתוך הדף, inpage.js takeEvents)
  h.pull = async () => {
    const evs = await ev(() => window.__H.takeEvents());
    const voiced = new Set(evs.filter((e) => e.type === 'audio:voice-start').map((e) => e.p && e.p.text));
    for (const q of await ev(() => window.__subt.splice(0))) { if (voiced.has(q.text) || h.timeline.slice(-40).some((e) => (e.type === 'subtitle' || e.type === 'audio:voice-start') && e.info.includes(q.text))) continue; h.timeline.push({ t: q.t, type: 'subtitle', info: `${q.who}: ${q.text}` }); log(`      ${mmss(q.t)} 💬 ${q.who}: ${q.text}`); }
    for (const e of evs) {
      let info = '';
      try { info = e.type === 'audio:voice-start' ? `[${e.p.lineId}] ${e.p.who}: ${e.p.text}` : JSON.stringify(e.p).slice(0, 220); } catch { /* */ }
      h.timeline.push({ t: e.t, type: e.type, info, p: e.type.startsWith('mission') ? e.p : undefined });
      if (/voice-start|mission:|police|busted|destroyed|job:|toast/.test(e.type) && !/mission:step/.test(e.type)) log(`      ${mmss(e.t)} ${e.type.replace('audio:voice-start', '🗣')} ${info}`);
    }
    // more: צילום גם באמצע — בכל שורת דיבור ובכל more שניות משחק, עם השורה ביומן (מה רואים מול מה ששומעים)
    if (o.more && !h._in) {
      const now = await ev(() => window.__TC3D.state().tick), talk = h.timeline.slice(h._tlN || 0).filter((e) => /voice-start|subtitle/.test(e.type)).at(-1); h._tlN = h.timeline.length;
      if (h._mT === undefined || now < h._mT) h._mT = now;
      if (now - h._mT > 60 * (talk ? 4 : o.more)) { h._mT = now; h._in = true; try { const a = await ev(() => { const m = window.__TC3D.api('missions').active(); return m ? m.stepId + ' · ' + m.objective : ''; }); const f = await h.shot('t' + Math.round(now / 60) + (talk ? '_line' : '')); log(`      📷 ${path.basename(f || '')} · ${a}${talk ? ' · ' + talk.info.slice(0, 90) : ''}`); } finally { h._in = false; } }
    }
    return evs;
  };
  h.step = async (n) => { await ev((n) => { window.__H.step(n); }, n); await h.pull(); };
  h.tap = async (k, ticks) => { await ev(([k, t]) => window.__H.tap(k, t), [k, ticks || 6]); await h.pull(); };
  // push: ממשיך ללחוץ W גם בזמן שמחזיקים F (m21: הדלת של המיון משכה פנימה)
  h.hold = async (k, n) => { await ev(([k, n, push]) => { window.__H.hold(k); if (push) window.__H.hold('up'); for (let i = 0; i < n; i += 5) window.__H.step(5); window.__H.release(k); if (push) window.__H.release('up'); }, [k, n, !!h.push && k === 'action']); await h.pull(); };
  // קצב אמיתי: הסימולציה רצה בערך פי 25 מהזמן, אבל הטיימרים של הממשק (החשכה, כרטיס שיחה, טוסט) הם בזמן אמת.
  // לפני שמחליטים שמשהו בממשק "נתקע" או "חופף" — לשחק את הקטע ב-real(שניות) ולצלם שוב.
  h.real = async (sec) => { for (let k = 0; k < sec * 10; k++) { const t = Date.now(); await ev(() => window.__H.step(6)); await new Promise((r) => setTimeout(r, Math.max(0, 100 - (Date.now() - t)))); } await h.pull(); };
  // צילום: 960×540 של מה שהשחקן רואה (כולל הממשק)
  h.shot = async (name) => {
    if (!h.shotsDir) return null;
    fs.mkdirSync(h.shotsDir, { recursive: true });
    await page.setViewportSize({ width: 960, height: 540 });
    await ev(async () => { window.__H.draw(true); window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 450)); const g = window.__TC3D.api('render').renderer(); window.__pr = g.getPixelRatio(); g.setPixelRatio(1); for (let i = 0; i < 6; i++) window.__TC3D.render(); /* השמיים והתאורה מתעדכנים רק בציור */ });
    const f = path.join(h.shotsDir, String(h.shotN++).padStart(3, '0') + '_' + name.replace(/[^\w.-]/g, '_') + '.jpg');
    await page.screenshot({ path: f, type: 'jpeg', quality: 72 });
    await ev(() => { window.__TC3D.api('render').renderer().setPixelRatio(window.__pr); window.__H.draw(false); });
    await page.setViewportSize({ width: 192, height: 108 });
    return f;
  };
  h.road = (a, b, k = 1) => ev(([a, b, k]) => window.__H.road(a, b, k), [a, b, k]);
  // נהיגה אל נקודה. מחזיר {why, ...}; נתקע — מנסה שוב ממסלול חדש, ורושם הערה
  h.driveTo = async (t, op = {}) => {
    const s = await h.status();
    const boat = s.v && s.v.kind === 'boat';
    const pts = op.pts || (boat ? await ev(([a, b]) => window.__H.waterPath(a.x, a.z, b.x, b.z), [s.p, t]) : await h.road(s.p, t));
    let r, tot = 0, rs = null;
    const total = op.max || 60 * 300;
    // בנתחים של 20 שנ׳ — כדי למשוך אירועים בזמן
    let rest = pts, q0 = s.p, slow = 0;
    for (;;) {
      r = await ev(([p, op]) => window.__H.drive(p, op), [rest, { boat, ...op, max: Math.min(o.more ? 60 * Math.min(20, o.more) : 1200, total - tot) }]);
      tot += r.ticks; rs = rs || r; await h.pull();
      if (r.why !== 'timeout' || tot >= total) break;
      const q = (await h.status()).p;
      slow = Math.hypot(q.x - q0.x, q.z - q0.z) < 25 ? slow + 1 : 0; q0 = q; // 20 שנ׳ כמעט בלי להתקדם — מאחורי שורה של חונים
      rest = boat ? await ev(([a, b]) => window.__H.waterPath(a.x, a.z, b.x, b.z), [q, t]) : op.pts || (await h.road(q, t, slow ? 0.25 : 1));
    }
    log(`      ${boat ? 'שיט' : 'נהיגה'} → ${Math.round(t.x)},${Math.round(t.z)}: ${r.why}, ${Math.round(tot / 60)} שנ׳, שיא ${r.maxK} קמ"ש, מכות ${r.hits}, נזק ${Math.round(r.dmg * 100)}%${r.revs ? ', רוורס ×' + r.revs : ''}${r.rescues ? ', R לחילוץ ×' + r.rescues : ''}`);
    if (r.why === 'stuck') h.note(`נתקע בנהיגה ב-(${r.x},${r.z}) בדרך ל-(${Math.round(t.x)},${Math.round(t.z)})`);
    h.driveT = (h.driveT || 0) + tot;
    return { ...r, ticks: tot };
  };
  h.walkTo = async (t, op = {}) => {
    const r = await ev(([x, z, op]) => window.__H.walk(x, z, op), [t.x, t.z, op]);
    await h.pull();
    if (!op.quiet) log(`      הליכה → ${Math.round(t.x)},${Math.round(t.z)}: ${r.why}, ${Math.round(r.ticks / 60)} שנ׳, נשאר ${r.d} מ'${r.tries ? ', ניסיונות ' + r.tries : ''}${r.blocked ? ', חסום ×' + r.blocked : ''}`);
    return r;
  };
  // קודם בולמים עד עצירה, כמו נהג (יציאה מרכב נוסע — הוא מתגלגל הלאה בלי אף אחד)
  h.exitCar = async () => { for (let k = 0; k < 20; k++) { const s = await h.status(); if (!s.vid || !s.v || Math.abs(s.v.spd || 0) < 1.2) break; await h.hold('down', 12); } await h.tap('use'); for (let k = 0; k < 12; k++) { const s = await h.status(); if (!s.vid) return true; await h.step(30); } return false; };
  // הולכים אל רכב ולוחצים E
  h.enterCar = async (vid) => {
    for (let k = 0; k < 4; k++) {
      let s = await h.status(); if (s.in) { await h.leaveIn(); s = await h.status(); }
      if (s.vid === vid) return true;
      if (s.vid) { await h.exitCar(); continue; }
      const v = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return v && { x: v.x, z: v.z, h: v.heading, type: v.type }; }, vid);
      if (!v) return false;
      const side = (k % 2 ? 1 : -1) * 2.4;
      const w = await h.walkTo({ x: v.x + Math.cos(v.h) * side, z: v.z + Math.sin(v.h) * side }, { near: 2.2, until: 'none' });
      if (w.why === 'stuck' || w.d > 12) h.note(`לא הצלחתי להגיע ברגל לרכב ${v.type} ב-(${Math.round(v.x)},${Math.round(v.z)}) — נשאר ${w.d} מ'`);
      await h.tap('use');
      for (let j = 0; j < 10; j++) { await h.step(30); const q = await h.status(); if (q.vid && q.mode !== 'enter') break; }
      const q = await h.status();
      if (q.vid === vid) return true;
      if (q.vid) h.note(`E ליד ${v.type} הכניס לרכב אחר (${q.v && q.v.type})`);
    }
    return false;
  };
  // מחכים עד שמפתח המצב משתנה
  h.waitChange = async (max = 60 * 60) => {
    const k0 = await ev(() => window.__H.key()); let n = 0;
    while (n < max) { await h.step(30); n += 30; if (h.scenePics && n % 210 === 0) await h.shot('mid_' + k0.replace(/\|+/g, '_')); if ((await ev(() => window.__H.key())) !== k0) return n; }
    return n;
  };
  h.reopen = async () => { await h.pull(); await boot(await ev(() => window.__H.ticks()), true); ext0 = 0; await h.step(60); };
  h.save = () => ev(() => window.__TC3D.save('test'));
  h.load = async () => { const r = await ev(() => window.__TC3D.load('test')); await h.step(5); return r; };
  // המחרוזת של השמירה עצמה (במצב בדיקה האחסון בזיכרון בלבד), וטעינה שלה — גם בדף חדש, כמו שחקן שחוזר מחר
  h.dump = () => ev(() => { const T = window.__TC3D, J = JSON.stringify; let d = null; JSON.stringify = (v, ...a) => { const r = J(v, ...a); if (v && v.systems && v.clock) d = r; return r; }; T.save('test'); JSON.stringify = J; return d; });
  h.restore = async (raw) => { await ev((raw) => { const T = window.__TC3D, J = JSON.stringify; window.__H.step(20); JSON.stringify = (v, ...a) => (v && v.systems && v.clock ? raw : J(v, ...a)); T.save('test'); JSON.stringify = J; return T.load('test'); }, raw); await h.step(60); };
  h.reload = async (fresh) => {
    const had = !!(await h.status()).a;
    if (fresh) { const raw = await h.dump(), n = (await h.status()).tick; await h.pull(); await page.close(); await boot(n); ext0 = 0; await h.restore(raw); } else { await h.save(); await h.load(); }
    for (let k = 0; k < 40 && had && !(await h.status()).a; k++) { await h.step(15); await new Promise((r) => setTimeout(r, 30)); }
    await h.step(40);
  };
  // קיצור — רק כדי להגיע לנקודת ההתחלה של הפרק שבודקים (לא חלק מהמשחק עצמו)
  h.skipTo = async (id) => {
    const n = +id.slice(1);
    for (let i = 1; i < n; i++) await ev((k) => { const M = window.__TC3D.api('missions'); if (!M.isDone(k)) { M.start(k, { force: true }); window.__H.step(5); M.complete(); window.__H.step(5); } }, 'm' + String(i).padStart(2, '0'));
    // משימות המוסך והבית שבין משימות הסיפור: בלי זה m08 והלאה לא נפתחות אף פעם
    await ev((n) => { const M = window.__TC3D.api('missions'), L = M.list(); if (M._doneForTest) M._doneForTest(L.filter((m) => /^[gh]\d/.test(m.id) || (/^m\d/.test(m.id) && +m.id.slice(1) < n)).map((m) => m.id)); }, n);
    // השורות של המשימות שדילגנו עליהן — מדלגים ב-F עד שהתור ריק (אחרת הן מתערבבות במשימה הנבדקת)
    const q0 = h.quiet; h.quiet = true; h.timeline.length = 0;
    for (let k = 0; k < 400 && (await ev(() => window.__TC3D.state().missions.comms)); k++) await ev(() => { for (let i = 0; i < 6; i++) { window.__H.tap('action', 2); window.__H.step(30); } });
    await h.step(60 * 30); h.quiet = q0; h.timeline.length = 0;
    await ev(() => { const T = window.__TC3D, E = T.api('police'), M = T.api('missions'); if (E.clear) E.clear('test'); if (M.active()) { M.abort(); T.step(30); } }); // F ו-G של הדילוג פתחו עבודת צד
  };
  h.close = async () => { await browser.close(); await server.close?.(); free(); };

  // ---------- משימה אחת, מההתחלה ועד הסוף ----------
  // o: { maxFails, onStep(h, s) — קריאה בכל שינוי שלב; מחזיר true = "טיפלתי", hooks }
  h.play = async (id, op = {}) => {
    let s = await h.status(true), waited = 0;
    const drive0 = h.driveT || 0, T0 = s.tick, tl0 = h.timeline.length;
    if (op.running) s.avail = [{ id, title: id, x: null }]; // המשחק כבר התחיל אותה לבד (רצף, seq.mjs)
    if (op.force && !s.avail.some((a) => a.id === id)) s.avail = [{ id, x: null }];
    while (!s.avail.some((a) => a.id === id) && waited < 60 * 200) { await h.step(120); waited += 120; s = await h.status(true); }
    const av = s.avail.find((a) => a.id === id);
    const out = { id, ok: false, fails: [], secs: 0, waited: Math.round(waited / 60), steps: [], notes: [] };
    const notes0 = h.notes.length;
    log(`\n━━ ${id} ${av ? '"' + av.title + '"' : 'לא זמינה'} — ${mmss(s.tick)}, שעה ${s.tod}, ${s.vid ? 'ב-' + s.v.type : 'ברגל'} (${Math.round(s.p.x)},${Math.round(s.p.z)}), ₪${s.money}, הבא: ${s.next}`);
    if (!av) { out.why = 'לא נפתחה'; return out; }
    // נקודת התחלה על המפה — נוסעים אליה
    for (let k = 0; k < 4 && av.x != null; k++) {
      await h.leaveIn(); s = await h.status();
      const d = Math.hypot(av.x - s.p.x, av.z - s.p.z);
      if (d < 22) break;
      if (s.vid && s.v.kind === 'boat') await h.exitCar();
      if (!s.vid && d > 120) { if (!(await h.nearestCar())) break; }
      if ((await h.status()).vid) await h.driveTo(av, { stopShort: 8 }); else await h.walkTo(av, { near: 10, max: 60 * 60 });
    }
    await h.shot(id + '_start');
    if (op.running) { /* כבר רצה */ } else if (op.force) await ev(([id, from]) => { const M = window.__TC3D.api('missions'); if (!M.active() || M.active().id !== id) M.start(id, { force: true, from }); }, [id, op.from]); else await h.tap('mission');
    await h.step(10);
    s = await h.status();
    if (!s.a || s.a.id !== id) { out.why = 'G לא התחיל'; h.note(`${id}: G לא התחיל את המשימה ב-(${Math.round(s.p.x)},${Math.round(s.p.z)})`); return out; }
    const tStart = s.tick; let last = '', same = 0, guard = 0, stepT = s.tick;
    while (guard++ < (op.guard || 700)) {
      s = await h.status();
      const a = s.a;
      if (!a) {
        const evs = h.timeline.slice(tl0);
        if (evs.some((e) => e.type === 'mission:completed' && e.p && e.p.id === id)) { out.ok = true; break; }
        const f = evs.filter((e) => e.type === 'mission:failed' && e.p && e.p.id === id && e.p.code !== 'abort'); // טעינה באמצע משימה מפסיקה אותה — לא כישלון
        out.fails = f.map((e) => e.p.reason);
        await h.shot(id + '_fail_' + f.length);
        if (f.length >= (op.maxFails || 4)) { out.why = 'נכשלה ' + f.length + ' פעמים: ' + out.fails.join(','); break; }
        // כמו שחקן: G — נסה שוב
        await h.step(150); await h.tap('mission'); await h.step(60);
        const q = await h.status(true);
        if (!q.a) { h.note(`${id}: אחרי כישלון (${out.fails.at(-1)}) G לא מחזיר (retry=${q.retry}, prompt=${JSON.stringify(q.prompt)})`); await h.step(240); await h.tap('mission'); await h.step(30); if (!(await h.status()).a) { out.why = 'אי אפשר לנסות שוב'; break; } }
        last = ''; continue;
      }
      if (a.id !== id && op.onStep && /^job:/.test(a.id)) { // שחקן שטועה: G החליף את הסיפור בעבודה — מבטלים (G פעמיים) וחוזרים
        await h.step(240); await h.tap('mission'); await h.step(20); await h.tap('mission'); await h.step(240); if (!(await h.status()).a) await h.tap('mission'); await h.step(60); last = ''; op.back = (op.back || 0) + 1; if (op.back < 4) { h.log('   ↩ ביטלנו את ' + a.id + ' וחזרנו'); continue; }
      }
      if (a.id !== id) { if (h.timeline.slice(tl0).some((e) => e.type === 'mission:completed' && e.p && e.p.id === id)) out.ok = true; else out.why = 'פעילה אחרת ' + a.id; break; } // הבאה כבר התחילה לבד (chain)
      const k = [a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|');
      if (k !== last) {
        out.steps.push({ k, t: Math.round((s.tick - tStart) / 60), obj: a.objective });
        log(`   ${mmss(s.tick - tStart)} ${a.stepId} ${a.type}${a.phase ? '/' + a.phase : ''}${a.need ? ' need=' + a.need : ''}${a.intro ? ' (פתיח)' : ''} — "${a.objective}"${a.target ? ` → (${Math.round(a.target.x)},${Math.round(a.target.z)}) ${Math.round(Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z))} מ'` : ''}`);
        last = k; same = 0; stepT = s.tick;
        await h.step(45); await h.shot(id + '_' + k.replace(/\|+/g, '_'));
        if (op.onStep && (await op.onStep(h, s, k))) continue;
      } else same++;
      if (same > (op.patience || (['chase', 'follow', 'race', 'g_chase', 'g_convoy', 'g_parade'].includes(a.type) || s.rm || (a.type === 'scene' && !a.target) ? 80 : 24)) || s.tick - stepT > 60 * 60 * 10) { h.note(`${id}: תקוע ב-${k} — "${a.objective}" (${Math.round(s.p.x)},${Math.round(s.p.z)}) ${s.vid ? s.v.type : 'ברגל'}`); await h.shot(id + '_STUCK'); out.why = 'תקוע ב-' + k; break; }
      await h.act(s, a, same);
    }
    s = await h.status();
    out.secs = Math.round((s.tick - tStart) / 60); out.steps = out.steps; out.money = s.money; out.drive = Math.round(((h.driveT || 0) - drive0) / 60);
    const tl = h.timeline.slice(tl0);
    out.lines = tl.filter((e) => e.type === 'audio:voice-start').length;
    out.hits = tl.filter((e) => e.type === 'vehicle:collision').length;
    // רגעים מתים: פרק זמן בלי שורה / שלב / פעולה / הודעה
    let prev = tStart; out.dead = [];
    for (const e of [...tl.filter((x) => x.t >= tStart && /voice-start|subtitle|mission:|ui:phone|toast/.test(x.type)), { t: s.tick, type: 'end', info: '' }]) { if (e.t - prev > 60 * 25) out.dead.push(`${Math.round((e.t - prev) / 60)} שנ׳ (מ-${mmss(prev - tStart)})`); prev = Math.max(prev, e.t); }
    out.notes = h.notes.slice(notes0);
    await h.step(90); await h.shot(id + '_done');
    log(`━━ ${id}: ${out.ok ? 'הושלמה' : 'לא הושלמה — ' + out.why} · ${mmss(out.secs * 60)} · כישלונות ${out.fails.length ? out.fails.join(',') : 0} · שורות ${out.lines} · מכות ${out.hits} · רגעים מתים: ${out.dead.join(' ; ') || 'אין'}`);
    if (!out.ok) await ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else if (!M.isDone(id)) { M.start(id, { force: true }); M.complete(); } window.__H.step(30); }, id);
    return out;
  };
  h.nearestCar = async (r = 250) => {
    const s = await h.status();
    const vid = await ev(([p, r]) => window.__TC3D.api('vehicles').nearest(p.x, p.z, r, (o) => o.driver !== 'ai' && o.kind !== 'boat' && !/bicycle|scooter|tractor|forklift|quad|moped/.test(o.type) && (o.damage || 0) < 0.9), [s.p, r]);
    if (!vid) { h.note(`אין רכב פנוי עד ${r} מ' מ-(${Math.round(s.p.x)},${Math.round(s.p.z)})`); return false; }
    return h.enterCar(vid);
  };
  // מירוץ: אדם נוהג על הכביש שלפניו אל השער שהוא רואה — לאורך המסלול עצמו, לא לפי נתב הכבישים (במסלול המירוצים הנתב עושה סיבוב של 1.6 ק"מ)
  const courses = new Map();
  h.courseTo = (stepId, p, tg) => {
    if (!courses.has(stepId)) {
      let c = null;
      try {
        const ch = readJson('data/story/chapters.json').chapters, st = ch.flatMap((x) => readJson('data/story/' + x.file).missions).flatMap((m) => m.steps).find((x) => x.id === stepId);
        let ov = null; try { ov = readJson('data/activities/places.json').places; } catch { /* */ }
        if (st && st.route && !st.boat) c = buildCourse(st.route, makeEnv(world, ov), { laps: 1 });
      } catch { /* */ }
      courses.set(stepId, c);
    }
    const c = courses.get(stepId); if (!c) return null;
    let path = []; for (let i = 1; i < c.path.length; i++) { const [a, b] = [c.path[i - 1], c.path[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = 0; k < n; k++) path.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    const near = (q) => { let bi = 0, bd = 1e9; path.forEach((w, i) => { const d = Math.hypot(w[0] - q.x, w[1] - q.z); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
    if (c.loop) path = path.concat(path, path);
    let [j, jd] = near(tg); if (jd > 30) return null;
    let i = -1, bd = 1e9; if (c.loop) j += path.length / 3;
    for (let k = Math.max(0, j - 70); k <= j; k++) { const d = Math.hypot(path[k][0] - p.x, path[k][1] - p.z); if (d < bd) { bd = d; i = k; } }
    if (i < 0 || bd > 60) return null;
    return [[p.x, p.z], ...path.slice(i + 1, j + 14)];
  };
  // הפנים נטענים בזמן אמת, והסימולציה רצה פי 25: בזמן "נכנסים" מחכים באמת, אחרת המשימה מוותרת וממשיכה מבחוץ
  h.enterWait = async () => { for (let i = 0; i < 400; i++) { const r = await ev(() => window.__H.roomState()); if (!r || r.s !== 'entering') return r; await new Promise((q) => setTimeout(q, 100)); await ev(() => window.__H.step(2)); } h.note('הכניסה למבנה לא נגמרה תוך 40 שניות'); return null; };
  // צעד אחד של שחקן בתוך מבנה: הולכים אל מה שהחץ מראה, F, ובתפריט — האפשרות הראשונה שמתאימה (מקש ספרה)
  h.inRoom = async (s, a) => {
    if (/^F — /.test(a.objective || '')) { if (/החזק/.test(a.objective)) await h.hold('action', 60 * 7); else await h.tap('action'); await h.step(60); return; } // מה שכתוב במרכז המסך, גם בלי יעד בחדר
    const rm = s.rm;
    if (rm.menu) { const g = rm.goal || {}, want = /למטה/.test(g.label || '') ? /כניסה|קומה 0/ : /1/; let i = rm.menu.options.findIndex((o) => want.test(o)); if (i < 0) i = 0; log(`      תפריט "${rm.menu.title}": ${rm.menu.options.join(' / ')} → ${rm.menu.options[i]}`); await h.tap('Digit' + (i + 1)); await h.step(90); return; }
    if (h.scenePics && (h.roomPic = (h.roomPic || 0) + 1) % 3 === 1) await h.shot('in_' + rm.id);
    if (rm.locked || !rm.goal) { await h.waitChange(60 * 6); return; }
    const r = await ev((op) => window.__H.roomWalk(op), { near: /היציאה/.test(rm.goal.label || '') ? 0.1 : 0.7 }); await h.pull();
    log(`      בתוך ${rm.id} → ${rm.goal.label || ''}: ${r.why}, ${Math.round(r.ticks / 60)} שנ׳${r.d != null ? ', נשאר ' + r.d + " מ'" : ''}`);
    if (r.why === 'there') { const q = await ev(() => window.__H.roomState()); if (q && q.near && !/^(talk|ask):/.test(q.near)) await h.tap('action'); await h.step(r.ticks > 30 ? 50 : 120); }
    if (r.why === 'there' && /היציאה/.test(rm.goal.label || '')) { await ev(() => { const RM = window.__TC3D.api('city').rooms(), p = RM.pos(), e = p && RM.exits().filter((q) => q.storey === p.storey).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (e) window.__H.roomWalk({ to: { x: e.x + e.out[0] * 2, z: e.z + e.out[1] * 2 }, near: 0.2, max: 240, straight: true }); }); await h.enterWait(); await h.step(30); }
    if (r.why === 'stuck') h.note(`בתוך ${rm.id}: נתקע בדרך אל ${rm.goal.label || 'היעד'}`);
  };
  // פעולה אחת של שחקן לפי מה שכתוב על המסך
  h.act = async (s, a, same) => {
    if (s.rm && s.rm.s === 'entering') { await h.enterWait(); return; }
    if (s.rm && s.rm.s === 'in' && !a.intro) { await h.inRoom(s, a); return; }
    if (a.intro) { await h.waitChange(60 * 90); return; }
    if (a.type === 'talk' && !/^F — /.test(a.objective || '')) { await h.waitChange(60 * 90); return; }
    if (a.need === 'foot') { if (a.target && s.v && s.v.kind === 'boat' && /התקרב למזח/.test(a.objective)) await h.driveTo(a.target, { stopShort: 2, speed: 5, max: 60 * 60 }); await h.exitCar(); return; }
    if (a.need) {
      let vid = a.needVid || (a.target && (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)));
      if (!vid) { await h.nearestCar(); return; }
      if (a.target && Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) > 60 && s.vid) await h.driveTo(a.target, { stopShort: 12 });
      await h.enterCar(vid); return;
    }
    if (/^home_/.test(a.type) && a.target) {
      const t = a.target, was = !!s.in;
      if (t.label === 'הדלת') {
        if (s.vid) { if (Math.hypot(t.x - s.p.x, t.z - s.p.z) > 45) await h.driveTo(t, { stopShort: 18 }); await h.exitCar(); }
        // נכנסים ויוצאים בהליכה (core/walkdoor.js): מגיעים לדלת וממשיכים ישר דרך הסף, בלי כפתור
        for (let k = 0; k < 3; k++) {
          if (was) { await h.indoor({ ...t, z: t.z + 0.45 }, { near: 0.2, max: 900 }); await ev(() => window.__H.indoorPush(0, 1)); }
          else { await h.walkTo(t, { near: 0.5, max: 1200, slow: true }); await ev(([x, z]) => window.__H.look(x, z), [t.x, t.z - 3]); await h.hold('up', 70); }
          await h.step(40);
          const q = await h.status(); if (!!q.in !== was || !q.a || q.a.stepId !== a.stepId) break;
        }
        return;
      }
      if (was) { await h.indoor(t, { near: t.label === 'המדרגות' ? 0.7 : 0.6 }); await h.step(10); return; }
    }
    const obj = a.objective || '', tg = a.target, d = tg ? Math.hypot(tg.x - s.p.x, tg.z - s.p.z) : 0;
    if (/שחרר על 40/.test(obj)) { // מפתח המומנט: מחזיקים, מסתכלים על המחוג, ומשחררים
      await ev(() => { const v = () => { const q = document.querySelector('.tc-tq .v'); return q ? +q.textContent : 99; }; window.__H.hold('action'); for (let i = 0; i < 400; i++) { window.__H.step(1); if (i > 5 && v() >= 39) break; } window.__H.release('action'); window.__H.step(70); }); await h.pull(); return;
    }
    if (/^F — |(מעלית|מדרגות).*\(F\)/.test(obj) || (/\(F\)/.test(obj) && d < 2.4)) { if (/החזק|להחזיק/.test(obj) || a.type === 'install') await h.hold('action', 60 * 8); else await h.tap('action'); if (/מדרגות/.test(obj)) await h.step(110); await h.step(60); return; }
    if (/^R — /.test(obj)) { await h.tap('radio'); await h.step(60); return; }
    if (/^G — /.test(obj)) { await h.tap('mission'); await h.step(60); return; }
    if (h.useHop && s.vid && a.type === 'deliver' && tg && d > 900 && !(h.hopped = h.hopped || new Set()).has(a.stepId + a.phase)) { // שחקן שבוחר לדלג: נוסע, רואה "G — דלג", ולוחץ
      await h.driveTo(tg, { max: 60 * 14, speed: 19 }); const q = await h.status();
      if (q.a && /G — דלג/.test(q.a.objective)) { h.hopped.add(a.stepId + a.phase); log(`      ↷ ${q.a.objective}`); await h.tap('mission'); await h.step(90); await h.shot('hop'); const z = await h.status(); log(`      ↷ נשארו ${z.a && z.a.target ? Math.round(Math.hypot(z.a.target.x - z.p.x, z.a.target.z - z.p.z)) : '?'} מ'`); }
      return;
    }
    if (a.type === 'install') { if (tg && d > 2.5 && !s.vid) await h.walkTo(tg, { near: 1.6 }); else if (tg && s.vid && d > (tg.radius || 6)) await h.driveTo(tg, { stopShort: 5 }); else if (s.vid) await h.exitCar(); await h.hold('action', 60 * 6); return; }
    if (a.type === 'wait_time' && !tg) { await h.step(120); if (/G — /.test(obj)) await h.tap('mission'); await h.waitChange(60 * 20); return; }
    if (a.type === 'stunt' && tg && Number.isFinite(tg.heading) && s.vid) {
      const fx = Math.sin(tg.heading), fz = -Math.cos(tg.heading), far = { x: tg.x - fx * 280, z: tg.z - fz * 280 }; let run = far;
      if (/G — לנקודת התנופה/.test(obj)) { await h.tap('mission'); await h.step(90); const q = await h.status(); run = { x: q.p.x, z: q.p.z }; } else await h.driveTo(run, { stopShort: 6 });
      await h.driveTo(tg, { pts: [[run.x, run.z], [tg.x, tg.z], [tg.x + fx * 160, tg.z + fz * 160]], speed: 60, race: true, boost: true, max: 60 * 40 });
      await h.step(150); return;
    }
    if (/^היכנס ל.*\(E\)/.test(obj) && tg) { if (s.vid) { await h.exitCar(); return; } const vid = await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 5), tg); if (vid) { await h.enterCar(vid); return; } }
    // היעד ליד דלת של בניין שנכנסים אליו (city/rooms): הולכים אל הדלת וישר דרך הסף, כמו שחקן
    if (tg && !s.vid && d < 40 && !/^dlv_/.test(a.type) && !(/^g_(load|haul)$/.test(a.type) && /^(load|unload)$/.test(a.phase || '')) && !(a.type === 'deliver' && (/^(load|unload)$/.test(a.phase || '') || same < 2))) { // דבר שמונח ליד דלת: קודם הולכים אליו עצמו
      const D = await ev((t) => { const C = window.__TC3D.api('city'), R = C.rooms && C.rooms(); if (!R || !R.doors) return null; let b = null; for (const q of R.doors()) { const e = Math.hypot(q.x - t.x, q.z - t.z); if (e < 9 && (!b || e < b.e)) { const o = R.door(q.building, q.door); b = { e, x: q.x, z: q.z, ox: o.x, oz: o.z, name: q.name }; } } return b; }, tg);
      if (D) {
        await h.walkTo({ x: D.ox, z: D.oz }, { near: 0.8, max: 60 * 30, slow: true }); await ev(([x, z]) => window.__H.look(x, z), [D.x + (D.x - D.ox) * 2, D.z + (D.z - D.oz) * 2]); await h.hold('up', 110); await h.step(120);
        const q = await h.status(); log(`      דלת של ${D.name}: (${D.ox.toFixed(1)},${D.oz.toFixed(1)}) → (${q.p.x.toFixed(1)},${q.p.z.toFixed(1)})`);
        // הבניין נטען בזמן אמיתי, והסימולציה מהירה ממנו
        const in2 = await ev(async () => { const T = window.__TC3D, R = T.api('city').rooms(); for (let k = 0; k < 60 && R.state() !== 'out' && !R.inside(); k++) { await new Promise((r) => setTimeout(r, 150)); window.__H.step(3); } return R.inside() ? 'in' : ''; }); log(`      ${in2 ? 'נכנסנו' : 'לא נכנסנו'}`); if (in2) return; if (same > 2) await h.tap('action'); await h.step(30); return;
      }
    }
    // היעד הוא רכב ("קח את הגרר") — הולכים ונכנסים אליו
    if (tg && (tg.radius || 10) <= 5 && a.type === 'drive_to' && d < 60 && !/היכנס ל(תחנה|מ|בית|חנות|טרמינל)|אל ה(אולפן|דלת)/.test(obj)) {
      const vid = await ev((t) => { const T = window.__TC3D; const id = T.api('vehicles').nearest(t.x, t.z, 5); return id && id !== T.api('player').vehicle() ? id : null; }, tg);
      if (vid) { await h.enterCar(vid); return; }
    }
    // חדרים (city/rooms): דלת — ממשיכים ישר דרך הסף; בפנים — הולכים לפי מה שרואים בחדר, לא לפי הרחוב
    const goIn = /^היכנס ל/.test(obj) && !/\(E\)/.test(obj);
    if (tg && s.vid && goIn && d < 45) { await h.exitCar(); return; }
    if (tg && !s.vid) {
      if (await ev(() => window.__H.inRoom())) { const r = await ev(([x, z, n]) => window.__H.roomTo(x, z, { near: n }), [tg.x, tg.z, Math.min(0.5, (tg.radius || 1) * 0.45)]); await h.pull(); log(`      בחדר → ${tg.label || ''}: ${r.why}, ${Math.round(r.ticks / 60)} שנ׳, נשאר ${r.d} מ'`); await h.step(20); if (r.why !== 'blocked' || same < 3) return; }
      else if (d < (goIn ? 4 : 2.2) && (goIn || /דלת|כניסה/.test(tg.label || ''))) { await ev(() => window.__H.enterRoom()); for (let k = 0; k < 20 && !(await ev(() => window.__H.inRoom())); k++) await h.real(0.2); await h.pull(); log(`      דרך הדלת: ${(await ev(() => window.__H.inRoom())) ? 'בפנים' : 'עוד בחוץ'}`); if (same < 6) return; }
    }
    if (tg) {
      if ((a.type === 'chase' || a.type === 'follow' || (a.type === 'g_chase' && a.phase === 'run')) && s.vid) {
        if (a.type === 'g_chase' && d < 32) await h.tap('horn', 12);
        const gap = a.type === 'g_chase' ? 14 : a.type === 'follow' ? (tg.min ? Math.max(tg.min + 16, Math.min(60, (tg.max || 120) * 0.45)) : 45) : 0;
        const r = await ev((o) => window.__H.tail(o), { gap, boat: s.v.kind === 'boat', max: 60 * 15 }); await h.pull();
        log(`      ${a.type === 'follow' ? 'מעקב' : 'מרדף'}: ${r.why}, ${Math.round(r.ticks / 60)} שנ׳, מרחק ${r.dmin}–${r.dmax} מ', שיא ${r.maxK} קמ"ש, מכות ${r.hits}${r.revs ? ', רוורס ×' + r.revs : ''} (${r.x},${r.z})`);
        if (r.why === 'novehicle') await h.step(60);
        return;
      }
      const chase = false, race = a.type === 'race' && a.phase === 'run';
      if (s.vid) {
        const boat = s.v.kind === 'boat';
        let sp = boat ? 16 : 19, stopShort = Math.max(2, Math.min(5, (tg.radius || 10) * 0.35));
        if (race) sp = boat ? 24 : 30;
        if (a.type === 'chase') sp = 34;
        if (a.type === 'follow') { const gap = tg.min ? Math.max(tg.min + 14, Math.min(55, (tg.max || 120) * 0.45)) : 45; sp = d < gap ? 3 : d < gap + 25 ? 13 : 26; }
        const pts = (race && !boat && h.courseTo(a.stepId, s.p, tg)) || (race && d < 60 ? [[s.p.x, s.p.z], [tg.x, tg.z]] : undefined);
        const r = await h.driveTo(tg, { speed: process.env.TC3D_KMH && !chase && !race ? +process.env.TC3D_KMH / 3.6 : sp, stopShort, race: race || a.type === 'chase', chase, boost: race || a.type === 'chase', pts, max: chase ? 60 * 4 : race ? 60 * 40 : 60 * 240 });
        if (r.why === 'end' && d < (tg.radius || 10) + 6) await h.step(60);
        if (r.why === 'end' && same > 3 && !race) { await h.exitCar(); }
        if (r.why === 'novehicle') await h.step(60);
      } else {
        if (d > 160) { if (await h.nearestCar()) return; }
        await h.walkTo(tg, { near: Math.min(1.5, (tg.radius || 3) * 0.6), max: 60 * 60 });
        await h.step(20);
        // הסמן עומד מול דלת של מבנה: הולכים ישר פנימה, כמו מי שרואה אותה
        if (same >= 1 && d < 2 && (await ev(() => { const R = window.__TC3D.api('city').rooms, r = R && R(), p = window.__TC3D.api('player').position(); if (!r || !r.places) return false; let b = null, bd = 3; for (const q of r.places()) for (const o of q.doors) { if (o.hidden) continue; const e = Math.hypot(o.x - p.x, o.z - p.z); if (e < bd) { bd = e; b = o; } } if (!b) return false; window.__H.look(p.x - b.out[0] * 6, p.z - b.out[1] * 6); return true; }))) { await h.hold('up', 80); await h.step(30); return; }
        // עומדים בדיוק על הסמן ושום דבר לא קרה: כמו אדם מול דלת — ממשיכים ללכת קדימה, לכל כיוון בתורו
        if (same >= 2 && d < 1.6) { const g = (same - 2) * Math.PI / 4; await ev(([x, z]) => window.__H.look(x, z), [tg.x + Math.sin(g) * 6, tg.z - Math.cos(g) * 6]); await h.hold('up', 60); await h.enterWait(); }
      }
      return;
    }
    if (a.type === 'chase' && s.vid) { // בריחה: נוסעים רחוק ברחובות
      const ang = (h._esc = (h._esc || 0) + 1.3), t = { x: Math.max(300, Math.min(3700, s.p.x + Math.cos(ang) * 900)), z: Math.max(300, Math.min(3700, s.p.z + Math.sin(ang) * 900)) };
      const n = net.nearest(t.x, t.z, { maxDist: 600 }); await h.driveTo(n || t, { speed: 32, race: true, chase: true, boost: true, chaseTicks: 60 * 15, max: 60 * 30 }); return;
    }
    await h.waitChange(60 * 15);
  };
  await h.step(60);
  return h;
}
