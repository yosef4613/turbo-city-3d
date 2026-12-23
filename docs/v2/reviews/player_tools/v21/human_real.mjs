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
export async function slot(max = 2) {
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
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
  // בלי הקשר שמע: קולות מוקלטים מתנגנים לפי שעון אמיתי, והסימולציה רצה פי ~25 — רשת הביטחון של comms/converse הייתה "מדלגת" על שורות
  // (וב-20 שנ׳ משחק נשמעה שורה אחת מתוך שלוש). בלי שמע כל שורה נגמרת לפי זמן הקריאה שלה, בזמן משחק. עם שמע: openGame({audio:true})
  if (!o.audio) await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (o.ls) { await page.route('**/blank', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' })); await page.goto(server.url + 'blank'); await page.evaluate((l) => { for (const k in l) localStorage.setItem(k, l[k]); }, o.ls); }
  await page.goto(server.url);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 90000 });
  await page.waitForTimeout(1200);
  if (o.ls) { await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^\s*המשך/.test(b.innerText) && b.offsetParent).click()); await page.waitForFunction(() => window.__TC3D.api('core').mode() === 'play'); }
  else { await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' })); await page.waitForTimeout(2500); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__TC3D.api('missions').active()); await page.waitForTimeout(3500); }
  await page.evaluate(() => { const l = window.__TC3D.engine.loop; l.manual = true; l.stop(); });
  await page.evaluate((q) => window.__TC3D.settings.set('quality', q), o.quality || 'low'); // כמו המחשב של הבעלים; חד בצילום
  await page.addScriptTag({ content: INPAGE });
  await page.addScriptTag({ content: '(() => {' + fs.readFileSync(path.join(ROOT, 'src/systems/missions/roadnet.js'), 'utf8').replace(/^export /gm, '') + '\nwindow.__roadnet = createRoadNet; })();' });
  await page.evaluate((roads) => { window.__H = window.__mkH(window.__roadnet(roads)); }, world.roads);
  // שורה בלי הקלטה מוצגת ככתובית בלבד — נרשמת גם היא (אחרת נראה כאילו שקט)
  await page.evaluate(() => { const T = window.__TC3D, U = T.api('ui'), f = U.subtitle; window.__subt = []; if (f) U.subtitle = (who, text, ...r) => { if (text) window.__subt.push({ t: T.state().tick, who: String(who || ''), text: String(text) }); return f.call(U, who, text, ...r); }; });
  const ev = (fn, a) => page.evaluate(fn, a);
  const h = { page, ev, net, world, errors, notes: [], timeline: [], quiet: !!o.quiet, shotsDir: o.shots || null, shotN: 0 };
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
    return evs;
  };
  h.step = async (n) => { await ev((n) => { window.__H.step(n); }, n); await h.pull(); };
  h.tap = async (k, ticks) => { await ev(([k, t]) => window.__H.tap(k, t), [k, ticks || 6]); await h.pull(); };
  h.hold = async (k, n) => { await ev(([k, n]) => { window.__H.hold(k); for (let i = 0; i < n; i += 5) window.__H.step(5); window.__H.release(k); }, [k, n]); await h.pull(); };
  // קצב אמיתי: הסימולציה רצה בערך פי 25 מהזמן, אבל הטיימרים של הממשק (החשכה, כרטיס שיחה, טוסט) הם בזמן אמת.
  // לפני שמחליטים שמשהו בממשק "נתקע" או "חופף" — לשחק את הקטע ב-real(שניות) ולצלם שוב.
  h.real = async (sec) => { for (let k = 0; k < sec * 10; k++) { const t = Date.now(); await ev(() => window.__H.step(6)); await new Promise((r) => setTimeout(r, Math.max(0, 100 - (Date.now() - t)))); } await h.pull(); };
  // צילום: 960×540 של מה שהשחקן רואה (כולל הממשק)
  h.shot = async (name) => {
    if (!h.shotsDir) return null;
    fs.mkdirSync(h.shotsDir, { recursive: true });
    await page.setViewportSize({ width: 960, height: 540 });
    await ev(async () => { window.__H.draw(true); window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 450)); const g = window.__TC3D.api('render').renderer(); window.__pr = g.getPixelRatio(); g.setPixelRatio(1); window.__TC3D.render(); window.__TC3D.render(); });
    const f = path.join(h.shotsDir, String(h.shotN++).padStart(3, '0') + '_' + name.replace(/[^\w.-]/g, '_') + '.jpg');
    await page.screenshot({ path: f, type: 'jpeg', quality: 72 });
    await ev(() => { window.__TC3D.api('render').renderer().setPixelRatio(window.__pr); window.__H.draw(false); });
    await page.setViewportSize({ width: 192, height: 108 });
    return f;
  };
  h.road = (a, b) => ev(([a, b]) => window.__H.road(a, b), [a, b]);
  // נהיגה אל נקודה. מחזיר {why, ...}; נתקע — מנסה שוב ממסלול חדש, ורושם הערה
  h.driveTo = async (t, op = {}) => {
    if (Math.hypot(t.x - 1404, t.z - 2788) < 3) t = { ...t, x: t.x + 12, z: t.z + 9 };
    if (Math.hypot(t.x - 1640, t.z - 3016) < 3) { t = { ...t, x: t.x - 9, z: t.z - 5 }; }
    const s = await h.status();
    const boat = s.v && s.v.kind === 'boat';
    const pts = op.pts || (boat ? await ev(([a, b]) => window.__H.waterPath(a.x, a.z, b.x, b.z), [s.p, t]) : await h.road(s.p, t));
    let r, tot = 0, rs = null;
    const total = op.max || 60 * 300;
    // בנתחים של 20 שנ׳ — כדי למשוך אירועים בזמן
    let rest = pts;
    for (;;) {
      r = await ev(([p, op]) => window.__H.drive(p, op), [rest, { boat, ...op, max: Math.min(1200, total - tot) }]);
      tot += r.ticks; rs = rs || r; await h.pull();
      if (r.why === 'timeout' && r.maxK < 20) { const q = await ev(() => { const T = window.__TC3D, p = T.api('player').position(), v = T.api('vehicles').get(p.vid); return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), kmh: Math.round(p.kmh || 0), h: +p.heading.toFixed(2), type: v && v.type, near: (T.api('traffic') && T.api('traffic').list ? T.api('traffic').list() : []).filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 14).length }; }); log('      איטי מאוד ' + JSON.stringify(q)); await h.shot('SLOW_' + Math.round(q.x) + '_' + Math.round(q.z)); }
      if (r.why !== 'timeout' || tot >= total) break;
      const q = (await h.status()).p;
      rest = boat ? await ev(([a, b]) => window.__H.waterPath(a.x, a.z, b.x, b.z), [q, t]) : op.pts || (await h.road(q, t));
    }
    log(`      ${boat ? 'שיט' : 'נהיגה'} → ${Math.round(t.x)},${Math.round(t.z)}: ${r.why}, ${Math.round(tot / 60)} שנ׳, שיא ${r.maxK} קמ"ש, מכות ${r.hits}, נזק ${Math.round(r.dmg * 100)}%${r.revs ? ', רוורס ×' + r.revs : ''}`);
    if (r.why === 'stuck') h.note(`נתקע בנהיגה ב-(${r.x},${r.z}) בדרך ל-(${Math.round(t.x)},${Math.round(t.z)})`);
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
      const s = await h.status();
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
    while (n < max) { await h.step(30); n += 30; if ((await ev(() => window.__H.key())) !== k0) return n; }
    return n;
  };
  h.save = () => ev(() => window.__TC3D.save('test'));
  h.load = async () => { const r = await ev(() => window.__TC3D.load('test')); await h.step(5); return r; };
  // קיצור — רק כדי להגיע לנקודת ההתחלה של הפרק שבודקים (לא חלק מהמשחק עצמו)
  h.skipTo = async (id) => {
    const n = +id.slice(1);
    for (let i = 1; i < n; i++) await ev((k) => { const M = window.__TC3D.api('missions'); if (!M.isDone(k)) { M.start(k, { force: true }); window.__H.step(5); M.complete(); window.__H.step(5); } }, 'm' + String(i).padStart(2, '0'));
    // השורות של המשימות שדילגנו עליהן — מדלגים ב-F עד שהתור ריק (אחרת הן מתערבבות במשימה הנבדקת)
    const q0 = h.quiet; h.quiet = true; h.timeline.length = 0;
    for (let k = 0; k < 400 && (await ev(() => window.__TC3D.state().missions.comms)); k++) await ev(() => { for (let i = 0; i < 6; i++) { window.__H.tap('action', 2); window.__H.step(30); } });
    await h.step(60 * 30); h.quiet = q0; h.timeline.length = 0;
    await ev(() => { const E = window.__TC3D.api('police'); if (E.clear) E.clear('test'); });
  };
  h.close = async () => { await browser.close(); await server.close?.(); free(); };

  // ---------- משימה אחת, מההתחלה ועד הסוף ----------
  // o: { maxFails, onStep(h, s) — קריאה בכל שינוי שלב; מחזיר true = "טיפלתי", hooks }
  h.play = async (id, op = {}) => {
    let s = await h.status(true), waited = 0;
    const T0 = s.tick, tl0 = h.timeline.length;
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
      s = await h.status();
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
        const f = evs.filter((e) => e.type === 'mission:failed' && e.p && e.p.id === id);
        out.fails = f.map((e) => e.p.reason);
        await h.shot(id + '_fail_' + f.length);
        if (f.length >= (op.maxFails || 4)) { out.why = 'נכשלה ' + f.length + ' פעמים: ' + out.fails.join(','); break; }
        // כמו שחקן: G — נסה שוב
        await h.step(150); await h.tap('mission'); await h.step(60);
        const q = await h.status(true);
        if (!q.a) { h.note(`${id}: אחרי כישלון (${out.fails.at(-1)}) G לא מחזיר (retry=${q.retry}, prompt=${JSON.stringify(q.prompt)})`); await h.step(240); await h.tap('mission'); await h.step(30); if (!(await h.status()).a) { out.why = 'אי אפשר לנסות שוב'; break; } }
        last = ''; continue;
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
      if (same > (op.patience || (a.type === 'alley_chase' ? 500 : ['chase', 'follow', 'race', 'g_chase', 'g_convoy', 'g_parade'].includes(a.type) ? 90 : 60)) || s.tick - stepT > 60 * 60 * 25) { h.note(`${id}: תקוע ב-${k} — "${a.objective}" (${Math.round(s.p.x)},${Math.round(s.p.z)}) ${s.vid ? s.v.type : 'ברגל'}`); await h.shot(id + '_STUCK'); out.why = 'תקוע ב-' + k; break; }
      await h.act(s, a, same);
    }
    s = await h.status();
    out.secs = Math.round((s.tick - tStart) / 60); out.steps = out.steps; out.money = s.money;
    const tl = h.timeline.slice(tl0);
    out.lines = tl.filter((e) => e.type === 'audio:voice-start').length;
    out.hits = tl.filter((e) => e.type === 'vehicle:collision').length;
    // רגעים מתים: פרק זמן בלי שורה / שלב / פעולה / הודעה
    let prev = tStart; out.dead = [];
    for (const e of [...tl.filter((x) => x.t >= tStart && /voice-start|subtitle|mission:|ui:phone|toast/.test(x.type)), { t: s.tick, type: 'end', info: '' }]) { if (e.t - prev > 60 * 25) out.dead.push(`${Math.round((e.t - prev) / 60)} שנ׳ (מ-${mmss(prev - tStart)})`); prev = Math.max(prev, e.t); }
    out.notes = h.notes.slice(notes0);
    await h.step(90); await h.shot(id + '_done');
    log(`━━ ${id}: ${out.ok ? 'הושלמה' : 'לא הושלמה — ' + out.why} · ${mmss(out.secs * 60)} · כישלונות ${out.fails.length ? out.fails.join(',') : 0} · שורות ${out.lines} · מכות ${out.hits} · רגעים מתים: ${out.dead.join(' ; ') || 'אין'}`);
    return out;
  };
  h.nearestCar = async (r = 250) => {
    const s = await h.status();
    const vid = await ev(([p, r]) => window.__TC3D.api('vehicles').nearest(p.x, p.z, r, (o) => o.driver !== 'ai' && o.kind !== 'boat' && (o.damage || 0) < 0.9), [s.p, r]);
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
  h.inRoom = () => ev(() => { const C = window.__TC3D.api('city'), RM = C.rooms && C.rooms(); if (!RM || RM.state() === 'out') return null; const r = RM.R(), p = RM.pos(); return r ? { b: RM.building(), locked: !!r.locked, goal: r.goal ? { x: r.goal.x, z: r.goal.z, storey: r.goal.storey } : null, p, near: RM.near() } : { locked: true }; });
  h.roomWalk = async (g) => { const r = await ev(async (g) => { const H = window.__H, RM = window.__TC3D.api('city').rooms(); let n = 0, stuck = 0, lp = null; const pth = g.direct ? [] : (g.storey != null && g.storey !== RM.pos().storey ? [] : RM.path(g.x, g.z) || []).map((q) => (Array.isArray(q) ? { x: q[0], z: q[1] } : q)); pth.push(g); let i = 0; H.hold('up');
      while (n < 3000 && RM.state() === 'in' && i < pth.length) { const p = RM.pos(), q = pth[i], d = Math.hypot(q.x - p.x, q.z - p.z); if (d < (i === pth.length - 1 ? 0.6 : 0.45)) { i++; continue; } RM.face(Math.atan2(q.x - p.x, -(q.z - p.z))); H.step(4); n += 4; const e = RM.pos() || p; if (lp && Math.hypot(e.x - lp.x, e.z - lp.z) < 0.004) stuck += 4; else stuck = 0; lp = e; if (stuck > 200) break; if (n % 60 === 0) await new Promise((r) => setTimeout(r, 0)); } H.release('up'); H.step(5); const p = RM.pos(); return { n, stuck, d: p ? +Math.hypot(g.x - p.x, g.z - p.z).toFixed(2) : -1 }; }, g); await h.pull(); log(`      בחדר → ${g.x.toFixed(1)},${g.z.toFixed(1)} ${JSON.stringify(r)}`); return r; };
  // פעולה אחת של שחקן לפי מה שכתוב על המסך
  h.act = async (s, a, same) => {
    if (!a.intro && a.target && !(a.need && a.need !== 'foot') && await ev((t) => { const G = window.__TC3D.api('growth').interior(); return G.inside() && Math.hypot(t.x - window.__TC3D.api('player').position().x, t.z - window.__TC3D.api('player').position().z) > 12; }, a.target)) {
      h.note(`${a.stepId}: נבלע במוסך, היעד בחוץ — "${a.objective}"`); await ev(() => { window.__TC3D.api('growth').interior().exit({ smooth: true }); }); await new Promise((r) => setTimeout(r, 500)); await h.step(120);
      const q = await h.status(true); await h.walkTo({ x: q.p.x, z: q.p.z - 5 }, { near: 1, max: 600 }); if (a.target.z < 2190 && a.target.x > q.p.x) await h.walkTo({ x: a.target.x, z: q.p.z - 5 }, { near: 1.5, max: 1200 }); return; }
    if (a.target && !a.intro) { const lg = await ev((t) => { const RM = window.__TC3D.api('city').rooms && window.__TC3D.api('city').rooms(); if (!RM || RM.state() !== 'in' || RM.building() !== 'lighthouse' || (RM.R() && RM.R().locked)) return null; const w = RM.where(), p = RM.pos(); return { x: t.x - (w.x - p.x), z: t.z - (w.z - p.z), d: Math.hypot(t.x - w.x, t.z - w.z) }; }, a.target); if (lg && lg.d < 14) { if (lg.d > 0.8) await h.roomWalk({ x: lg.x, z: lg.z }); await h.tap('action'); await h.step(60); return; } }
    if (a.type !== 'archive_search' && await ev(() => { const RM = window.__TC3D.api('city').rooms(), R = RM && RM.state() === 'in' && RM.R(); return !!(R && R._sheet); })) { await h.tap('action'); await h.step(60); return; }
    { const q = await ev((id) => { const RM = window.__TC3D.api('city').rooms(); if (!RM || RM.state() !== 'in' || (RM.R() && RM.R().locked) || RM.R().goal) return null; const p = RM.pos(), l = RM.actions().filter((x) => x.id && x.id.startsWith(id + '_') && (!x.when || x.when())); const q = l[0]; return { b: RM.building(), st: p.storey, room: p.room, q: q && { id: q.id, x: q.x ?? q.at[0], z: q.z ?? q.at[1], storey: q.storey } }; }, (a.id || (a.stepId || '').split('.')[0]));
      if (q && a.type !== 'archive_search') {
        if (q.b === 'cityhall' || q.b === 'city_hall') { const up = /עלה במדרגות|אולם המועצה|שולחן החתימה|לאלון/.test(a.objective || ''); if (up && q.st === 0) { await h.roomWalk({ x: 0, z: -8.2 }); await h.roomWalk({ x: 0, z: -18, direct: true }); log('      עלה: ' + JSON.stringify(await ev(() => window.__TC3D.api('city').rooms().pos()))); return; } if (/^צא|צא מ/.test(a.objective || '') && q.st === 1) { await h.roomWalk({ x: 0, z: -18 }); await h.roomWalk({ x: 0, z: -8.2, direct: true }); return; } if (up && q.room !== 'council' && !q.q) { await h.roomWalk({ x: 0, z: -24 }); return; } }
        if (/^צא|צא מ/.test(a.objective || '')) { const ex = await ev(() => { const E = window.__TC3D.api('city').rooms().exits(); return E && E[0]; }); log('      יציאה ' + JSON.stringify(ex)); const x = ex && (ex.x ?? (ex.at && ex.at[0])), z = ex && (ex.z ?? (ex.at && ex.at[1])); if (Number.isFinite(x)) { await h.roomWalk({ x, z }); await ev(() => { const H = window.__H; H.hold('up'); H.step(60); H.release('up'); }); } await h.step(60); return; }
        if (q.q) { log('      פעולה בחדר ' + JSON.stringify(q)); await h.roomWalk({ x: q.q.x, z: q.q.z }); await h.tap('action'); await h.step(90); return; } } }
    if (/^E — רד/.test(a.objective || '')) { await h.tap('use'); await h.step(150); return; }
    if (s.vid && a.target && /^היכנס ל(מחסן|ארכיון|תחנ|מגדלור|עירי|מטה)/.test(a.objective || '') && Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) < 22) { await h.exitCar(); return; }
    if (/^היכנס למשרד של יעקב/.test(a.objective || '')) { await h.roomWalk({ x: -2.85, z: -3.1 }); await new Promise((r) => setTimeout(r, 300)); await h.step(120); return; }
    if (/מעלית \(F\)/.test(a.objective || '')) { const q = await ev(() => { const RM = window.__TC3D.api('city').rooms(); if (RM.state() !== 'in') return null; const t = (x) => typeof x.text === 'function' ? '' : x.text || ''; const L = RM.actions(); const q = L.find((x) => /lift|elev/i.test(x.id || '') || /מעלית/.test(t(x))); return { q: q && { id: q.id, x: q.x ?? q.at[0], z: q.z ?? q.at[1], st: q.storey, t: t(q) }, p: RM.pos(), ids: L.map((x) => x.id).slice(0, 30) }; }); log('      מעלית ' + JSON.stringify(q)); if (q && q.q) { await h.roomWalk(q.q.st === q.p.storey ? { x: q.q.x, z: q.q.z } : { x: q.q.x, z: q.q.z, direct: true }); await h.tap('action'); await h.step(30); await page.keyboard.press('Digit1'); await new Promise((r) => setTimeout(r, 400)); await h.step(240); return; } }
    if (/^היכנס למשרד של אלון/.test(a.objective || '')) { const q = await ev(() => { const x = window.__TC3D.api('city').rooms().actions().find((x) => x.id === 'evidence'); return x && { x: x.x ?? x.at[0], z: x.z ?? x.at[1], storey: x.storey }; }); log('      משרד אלון ' + JSON.stringify(q)); if (q) { await h.roomWalk(q); await h.tap('action'); await h.step(200); return; } }
    if (/^F — יישר/.test(a.objective || '')) { await h.step(20 + Math.floor(Math.random() * 60)); await h.tap('action'); await h.step(60); return; }
    if (a.type === 'alley_chase' && s.vid) {
      if (/תציץ אחורה/.test(a.objective || '')) { await h.hold('lookBack', 120); return; }
      if (a.phase === 'mini_flee') { const NODES = [158, 721, 676, 672, 668, 450, 159, 161, 162, 452, 661, 677, 669, 674, 670, 673, 678, 680, 720, 721, 158, 155, 448, 151, 449, 582, 641, 704, 702, 650, 705, 706];
        if (!h._gp) { const num = (id) => Number(String(id).replace(/\D/g, '')), raw = []; for (let i = 0; i < NODES.length; i++) { const n = net.nodes.find((q) => num(q.id) === NODES[i]); if (!i) { raw.push([n.x, n.z]); continue; } const A = NODES[i - 1], B = NODES[i], e = net.edges.find((q) => (num(q.a) === A && num(q.b) === B) || (num(q.b) === A && num(q.a) === B)); for (const p of e ? (num(e.a) === A ? e.pts : e.pts.slice().reverse()) : [[n.x, n.z]]) { const l = raw[raw.length - 1]; if (Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.6) raw.push([p[0], p[1]]); } } h._gp = raw; h._gi = 0; }
        let bi = h._gi; for (let i = h._gi; i < Math.min(h._gp.length, h._gi + 4); i++) { if (Math.hypot(h._gp[i][0] - s.p.x, h._gp[i][1] - s.p.z) < 11) bi = i + 1; } h._gi = Math.min(bi, h._gp.length - 1); bi = h._gi - 1;
        const g = await ev(() => window.__TC3D.api('ui').markers().find((m) => m.id === 'm13:grey')); const r = await ev(([p, o]) => window.__H.drive(p, o), [h._gi === 0 ? await h.road(s.p, { x: h._gp[0][0], z: h._gp[0][1] }) : [[s.p.x, s.p.z], ...h._gp.slice(bi + 1, bi + 90)], { speed: 9, race: true, chase: true, chaseTicks: 60 * 5, max: 60 * 6 }]); await h.pull(); log(`      מרדף אפור ${bi}/${h._gp.length} ${r.why} מכות ${r.hits} שיא ${r.maxK} (${Math.round(r.x)},${Math.round(r.z)}) אפור ${g && Math.round(Math.hypot(g.x - r.x, g.z - r.z))} מ'`); { const mv = h._gl ? Math.hypot(h._gl[0] - r.x, h._gl[1] - r.z) : 99; h._gl = [r.x, r.z]; if (mv < 6) { await h.hold('down', 130); h._gl = null; } } return; } }
    if (/^היכנס ל/.test(a.objective || '') && a.target && !s.vid) { const dr = await ev((t) => { const RM = window.__TC3D.api('city').rooms(); if (!RM || RM.state() !== 'out') return null; const p = window.__TC3D.api('player').position(); const d = RM.doors().map((q) => ({ x: q.x, z: q.z, b: q.building, d: Math.hypot(q.x - t.x, q.z - t.z) })).sort((m, n) => m.d - n.d)[0]; return d && d.d < 5 && Math.hypot(p.x - t.x, p.z - t.z) < 3 ? d : null; }, a.target); if (dr) { log(`      דוחף את הדלת של ${dr.b}`); await ev(([x, z]) => window.__H.look(x, z), [dr.x, dr.z]); await h.hold('up', 100); await new Promise((r) => setTimeout(r, 1500)); await h.step(60); return; } }
    if (/m25\.s4/.test(a.stepId || '')) { const q = await ev(() => { const RM = window.__TC3D.api('city').rooms(); if (RM.state() !== 'in') return null; const q = RM.actions().find((x) => x.id === 'm25_stamps'); return q && { x: q.x, z: q.z, storey: q.storey }; }); if (q) { await h.roomWalk(q); await h.tap('action'); await h.step(120); return; } }
    if (a.type === 'archive_search') { const z = await ev(() => { const RM = window.__TC3D.api('city').rooms(); if (RM.state() !== 'in' || RM.building() !== 'archive') return null; const R = RM.R(); if (R._sheet) return { sheet: true }; const f = R.arch.find; const id = !f.found ? (!f.ships ? 'shelf_ships' : !f.maps ? 'map_table' : 'shelf_recipes') : f.carrying ? 'read' : f.read ? 'guest_book' : null; const q = id && RM.actions().find((x) => x.id === id); return { id, q: q && { x: q.x, z: q.z, storey: q.storey, text: q.text }, f: { ...f }, ids: RM.actions().map((x) => x.id) }; });
      if (z && !/A\/D/.test(a.objective || '')) { log('      ארכיון ' + JSON.stringify(z).slice(0, 260)); if (z.sheet) { await h.step(240); await h.tap('action'); await h.step(40); return; } if (z.q) { await h.roomWalk(z.q); await h.tap('action'); await h.step(90); return; } await h.step(120); return; }
      if (/A\/D/.test(a.objective || '')) { h._k = (h._k || 0) + 1; if (h._k > 1) { await h.tap('right'); await h.step(30); } await h.tap('action'); await h.step(180); return; } }
    { const rm = await h.inRoom(); if (rm && !a.intro) { await new Promise((r) => setTimeout(r, 120));
      if (rm.locked) { await h.step(60); return; }
      if (rm.goal) { h.nogoal = 0; const d = Math.hypot(rm.goal.x - rm.p.x, rm.goal.z - rm.p.z); if (d > 0.8) await h.roomWalk(rm.goal); if (/^F — |\(F\)/.test(a.objective || '') || same > 1) { if (/החזק/.test(a.objective || '')) await h.hold('action', 480); else await h.tap('action'); } await h.step(40); return; }
      if (/^F — |\(F\)/.test(a.objective || '')) { if (/החזק/.test(a.objective)) await h.hold('action', 480); else await h.tap('action'); await h.step(40); return; }
      if (a.type === 'talk') { await h.step(60); return; }
      if ((h.nogoal = (h.nogoal || 0) + 1) < 8) { await new Promise((r) => setTimeout(r, 250)); await h.step(20); return; } h.nogoal = 0; if (a.target || a.need || /צא /.test(a.objective || '')) { h.note(`${a.stepId}: בתוך ${rm.b} בלי סימון לאן ללכת — "${a.objective}"`); if (rm.b === 'mega' && rm.p.storey === 1) { await h.roomWalk({ x: 16.5, z: -15.8 }); await h.roomWalk({ x: 5.7, z: -15.8, storey: 0 }); }
        const ex = await ev(() => { const E = window.__TC3D.api('city').rooms().exits(); return E && E[0]; }); if (ex) { const x = ex.x ?? (ex.at && ex.at[0]), z = ex.z ?? (ex.at && ex.at[1]); if (Number.isFinite(x)) { await h.roomWalk({ x, z }); await ev(() => { const H = window.__H; H.hold('up'); H.step(60); H.release('up'); }); } } await h.step(40); return; }
      await h.step(60); return; } }
    if (a.intro) { await h.waitChange(60 * 90); return; }
    if (a.type === 'talk' && a.phase !== 'walk' && !/^F — /.test(a.objective || '')) { await h.waitChange(60 * 90); return; }
    if (a.need === 'foot') { await h.exitCar(); return; }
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
    if (/^R — /.test(obj)) { await h.step(200); await h.tap('radio'); await h.step(90); return; }
    if (/^רגע — /.test(obj)) { await h.step(30); return; }
    if (/^F — /.test(obj) && /שחרר על/.test(obj)) { const B = [172, 141, 117]; h.bolt = h.bolt || 0; await h.hold('action', B[h.bolt++ % 3]); await h.step(90); return; }
    if (/^F — |\(F\)/.test(obj)) { if (/החזק|להחזיק/.test(obj) || a.type === 'install') await h.hold('action', 60 * 8); else await h.tap('action'); if (/מדרגות/.test(obj)) await h.step(110); await h.step(60); return; }
    if (/^G — /.test(obj)) { await h.tap('mission'); await h.step(60); return; }
    if (a.type === 'install') { if (tg && d > 2.5 && !s.vid) await h.walkTo(tg, { near: 1.6 }); else if (tg && s.vid && d > (tg.radius || 6)) await h.driveTo(tg, { stopShort: 5 }); else if (s.vid) await h.exitCar(); await h.hold('action', 60 * 6); return; }
    if (a.type === 'wait_time' && !tg) { await h.step(120); if (/G — /.test(obj)) await h.tap('mission'); await h.waitChange(60 * 20); return; }
    if (a.type === 'stunt' && tg && Number.isFinite(tg.heading) && s.vid) { if (!/m14/.test(a.stepId || '')) {} else { await h.tap('mission'); await h.step(120); const r = await ev(async () => { const T = window.__TC3D, H = window.__H, P = T.api('player'); const p0 = P.position(); let mk = 0, k0 = T.api('missions').active()?.stepId; H.hold('up'); H.hold('boost'); for (let i = 0; i < 60 * 14; i += 6) { T.stepOnly(6); const p = P.position(); mk = Math.max(mk, p.kmh || 0); if (T.api('missions').active()?.stepId !== k0) break; if (i > 300 && (p.kmh || 0) < 3) break; } H.release('up'); H.release('boost'); const p = P.position(); return { from: [Math.round(p0.x), Math.round(p0.z)], to: [Math.round(p.x), Math.round(p.z)], mk: Math.round(mk), step: T.api('missions').active()?.stepId, dmg: T.api('vehicles').get(P.vehicle())?.damage }; }); await h.pull(); log('      קפיצה ' + JSON.stringify(r)); await h.shot('JUMP'); await h.step(120); return; }

      const fx = Math.sin(tg.heading), fz = -Math.cos(tg.heading), run = { x: tg.x - fx * 280, z: tg.z - fz * 280 };
      await h.driveTo(run, { stopShort: 6 });
      await h.driveTo(tg, { pts: [[run.x, run.z], [tg.x, tg.z], [tg.x + fx * 160, tg.z + fz * 160]], speed: 60, race: true, boost: true, max: 60 * 40 });
      await h.step(150); return;
    }
    if (/^היכנס ל.*\(E\)/.test(obj) && tg) { if (s.vid) { await h.exitCar(); return; } const vid = await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 5), tg); if (vid) { await h.enterCar(vid); return; } }
    // היעד הוא רכב ("קח את הגרר") — הולכים ונכנסים אליו
    if (tg && (tg.radius || 10) <= 5 && a.type === 'drive_to' && d < 60) {
      const vid = await ev((t) => { const T = window.__TC3D; const id = T.api('vehicles').nearest(t.x, t.z, 5); return id && id !== T.api('player').vehicle() ? id : null; }, tg);
      if (vid) { await h.enterCar(vid); return; }
    }
    if (a.type === 'tail' && s.vid && /תן למשאית/.test(a.objective || '')) { await h.step(90); return; }
    if (tg) {
      if ((a.type === 'chase' || a.type === 'follow' || (a.type === 'tail' && a.phase !== 'park' && !/תן למשאית/.test(a.objective || '')) || (a.type === 'g_chase' && a.phase === 'run')) && s.vid) {
        if (a.type === 'g_chase' && d < 32) await h.tap('horn', 12);
        const gap = a.type === 'tail' ? 85 : a.type === 'g_chase' ? 14 : a.type === 'follow' ? (tg.min ? Math.max(tg.min + 16, Math.min(60, (tg.max || 120) * 0.45)) : 45) : 0;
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
        const r = await h.driveTo(tg, { speed: sp, stopShort, race: race || a.type === 'chase', chase, boost: race || a.type === 'chase', pts, max: chase ? 60 * 4 : race ? 60 * 40 : 60 * 240 });
        if (r.why === 'end' && d < (tg.radius || 10) + 6) await h.step(60);
        if (r.why === 'end' && same > 3 && !race) { await h.exitCar(); }
        if (r.why === 'novehicle') await h.step(60);
      } else {
        if (d > 160) { if (await h.nearestCar()) return; }
        await h.walkTo(tg, { near: Math.min(1.5, (tg.radius || 3) * 0.6), max: 60 * 60 });
        await h.step(20);
        // עומדים בדיוק על הסמן ושום דבר לא קרה: כמו אדם מול דלת — ממשיכים ללכת קדימה, לכל כיוון בתורו
        if (same >= 2 && d < 1.6) { const g = (same - 2) * Math.PI / 4; await ev(([x, z]) => window.__H.look(x, z), [tg.x + Math.sin(g) * 6, tg.z - Math.cos(g) * 6]); await h.hold('up', 60); }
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
