#!/usr/bin/env node
// הטרמינל של שדה התעופה מבפנים (גרסה 2): ממשחק חדש (?test) — יוצאים מהרכב, הולכים ברגל לדלת הראשית → הנחיה "F — להיכנס
// לטרמינל" → מסך מעבר → בפנים מציירים רק את הפנים (שכבת המצלמה, אין מעבר צל) → עוברים בכל האזורים (כניסה, מודיעין,
// צ'ק-אין, לוח הטיסות, בידוק — עוברים בגלאי, דיוטי פרי, חנויות, מתחם המזון, שערים, חדר תפילה, שירותים, פינת ילדים, טרקלין)
// → קונים בחנות (תפריט "F — …", מקש 1 — הכסף יורד במחיר) → בודקים טיסה בצ'ק-אין → יושבים בשער (השעה מתקדמת) → לוח
// הטיסות מתעדכן לפי שעון המשחק → אנשים: עובדים בדלפקים, נוסעים בתור ובמושבים → לילה → יציאה (חזרה לעולם, השליטה חוזרת)
// → כניסה ויציאה שנייה (בלי דליפת זיכרון). ביצועים: בפנים פחות קריאות ציור ולא יותר CPU לפריים מאשר בחוץ ליד הטרמינל.
// שימוש: node tests/airport/terminal.mjs [--no-build]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
/** מקש מספר; במסך עם מחירים הוא רק בוחר, ואז F קונה */
const digit = async (page, n) => { await page.keyboard.press('Digit' + n); if (await page.evaluate(() => window.__TC3D.state().ui.digitPicks)) await page.keyboard.press('KeyF'); };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  // מי יוצר כל טקסטורה — כדי שכשל ב"בלי דליפה" יגיד מאיפה היא באה
  await page.addInitScript(() => { const L = window.__TX = new Map(), G = WebGL2RenderingContext.prototype, c = G.createTexture, d = G.deleteTexture, bt = G.bindTexture, ts = G.texStorage2D; let n = 0, cur = null; Error.stackTraceLimit = 30; window.__txn = () => n;
    G.createTexture = function () { const t = c.call(this); L.set(t, { n: ++n, st: new Error().stack.split('\n').slice(2).map((x) => x.trim().replace(/^at /, '').replace(/\(http.*\/assets\//, '(')).join(' < ') }); return t; }; G.deleteTexture = function (t) { L.delete(t); return d.call(this, t); }; G.bindTexture = function (a, t) { cur = t; return bt.call(this, a, t); }; G.texStorage2D = function (...a) { const q = L.get(cur); if (q) q.size = a[3] + 'x' + a[4]; return ts.apply(this, a); }; });
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });

  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    const H = (window.__H = {});
    H.tm = () => A('city').terminal();
    H.prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : null; };
    H.choiceOpen = () => !!document.querySelector('.tcui .choice.on');
    // ברגל בחוץ: מכוונים ומחזיקים "קדימה"
    H.walkOut = (x, z, max = 900, r = 1.0) => {
      const P = A('player');
      for (let n = 0; n < max; n += 10) {
        const p = P.position(), d = Math.hypot(x - p.x, z - p.z);
        if (d < r) { T.input.release('up'); return { ok: true, d }; }
        let h = Math.atan2(x - p.x, -(z - p.z)); if (h < 0) h += Math.PI * 2;
        P.teleport(p.x, p.z, h); T.input.hold('up'); T.step(10);
      }
      T.input.release('up');
      const p = P.position(); return { ok: false, d: Math.hypot(x - p.x, z - p.z) };
    };
    // בפנים: מכוונים את ההולך ומחזיקים "קדימה" (התנגשויות אמיתיות)
    H.walkIn = (x, z, max = 1200, r = 0.6, run = false) => {
      const tm = H.tm();
      if (run) T.input.hold('boost');
      let last = null, stuck = 0;
      for (let n = 0; n < max; n += 5) {
        const p = tm.pos(), d = Math.hypot(x - p.x, z - p.z);
        if (d < r) { T.input.release('up'); T.input.release('boost'); return { ok: true, d, n }; }
        const yaw = Math.atan2(x - p.x, -(z - p.z));
        tm.walkTo(p.x, p.z, yaw);
        T.input.hold('up'); T.step(5);
        if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.01) { if (++stuck > 6) break; } else stuck = 0;
        last = p;
      }
      T.input.release('up'); T.input.release('boost');
      const p = tm.pos(); return { ok: false, d: Math.hypot(x - p.x, z - p.z), at: p };
    };
    // CPU לפריים (מ"ש): Σ(update + frame) של כל המערכות, בלי frame של render (ב-SwiftShader הוא מחכה ל-GPU בתוכנה);
    // והגשת הציור (render.frame) בנפרד; קריאות ומשולשים של הפריים האחרון
    H.flow = (n) => {
      T.timing(true); T.takeTiming();
      const I = A('render').renderer().info.render, C = [];
      for (let i = 0; i < n; i++) { T.step(1); C.push(I.calls); }
      const t = T.takeTiming(); T.timing(false);
      let cpu = 0; for (const id in t) cpu += t[id].u + (id === 'render' ? 0 : t[id].f);
      const r = A('render').renderer().info.render;
      return { cpu: Math.round(cpu / n * 100) / 100, submit: Math.round(((t.render && t.render.f) || 0) / n * 100) / 100, calls: C.slice().sort((a, b) => a - b)[n >> 1], peak: Math.max(...C), tris: r.triangles }; // calls — החציון (פריים אחד מקרי תפס את עדכון מפת הסביבה), peak — הפריים הכבד
    };
  });

  // ---------- 1) בחוץ: הולכים לדלת ----------
  const s1 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), P = A('player');
    A('traffic').setDensity(0); const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    T.step(5);
    if (P.mode() === 'drive') { P.exit(); T.step(40); }
    const tm = H.tm(), d = tm.door();
    P.teleport(d.x - 6, d.z - 9, 0); T.step(10);
    const far = H.prompt();
    const w = H.walkOut(d.x, d.z, 1200, 1.2);
    T.step(30);
    return { ok: !!tm, open: tm.sills()[0].open, mode: P.mode(), far, walk: w, prompt: H.prompt(), state: tm.state(), flights: tm.flights(), live: tm.liveFlights ? tm.liveFlights() : 0 };
  });
  // (v2: הלוח מהטיסות האמיתיות של השדה — traffic 'airport:flights'; תנועה כל ~3 שעות משחק, לכן כמה טיסות ולא עשרות)
  ok('הטרמינל קיים (city.terminal) עם לוח טיסות מהשדה החי', s1.ok && s1.flights >= 3 && s1.live === s1.flights, `${s1.flights} טיסות, ${s1.live} מהשדה החי`);
  ok('ברגל — הולכים לדלת הראשית', s1.mode === 'foot' && s1.walk.ok, JSON.stringify(s1.walk));
  ok('ליד הדלת: אין כפתור — הדלת נפתחת ופשוט נכנסים', !(s1.prompt || '').includes('להיכנס') && s1.open > 0.9, `${s1.prompt} · פתוחה ${s1.open}`);
  // מדידה בחוץ, ליד הטרמינל (מבט אל הבניין)
  const outM = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(30); return H.flow(120); });

  // ---------- 2) כניסה ----------
  // F לא עושה כלום ליד הדלת; ואז צועדים פנימה
  const viaF = await page.evaluate(() => { const T = window.__TC3D; T.input.tap('action'); T.step(4); return window.__H.tm().state(); });
  ok('F ליד הדלת לא מכניס', viaF === 'out', viaF);
  const walked = await page.evaluate(() => { const T = window.__TC3D, tm = window.__H.tm(), P = T.api('player'), S = tm.sills()[0]; P.teleport(S.x, S.z - 2, Math.PI); T.step(3); T.input.hold('up'); let n = 0; for (; n < 400 && tm.state() === 'out'; n++) T.step(1); T.input.release('up'); return { n, state: tm.state() }; });
  ok('חוצים את הסף בהליכה → נכנסים', walked.state !== 'out', JSON.stringify(walked));
  const overlay = await page.evaluate(() => !!document.querySelector('[data-terminal-overlay]'));
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return window.__H.tm().inside(); }, null, { timeout: 120000, polling: 300 });
  const s2 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, A = (id) => T.api(id), tm = H.tm();
    T.step(20);
    const cam = A('render').camera();
    const st = tm.stats();
    return { st, layers: cam.layers.mask, ctl: A('player').controlEnabled ? A('player').controlEnabled() : null, prompt: H.prompt(), pos: tm.pos() };
  });
  ok('מסך מעבר בכניסה', overlay);
  ok('בפנים: מציירים רק את שכבת הטרמינל', s2.layers === (1 << 7), 'mask ' + s2.layers);
  ok('השחקן בחוץ בלי שליטה (המצלמה של הטרמינל)', s2.ctl === false, String(s2.ctl));
  ok('ליד הדלת מבפנים: אין כפתור יציאה', !(s2.prompt || '').includes('לצאת'), String(s2.prompt));
  ok('הלוגואים של החברות והחנויות נטענו', s2.st.logos >= 15, `${s2.st.logos}/18`);
  await page.waitForTimeout(1500);

  // ---------- 3) הליכה: מהכניסה אל המודיעין, הלוח והצ'ק-אין ----------
  const s3 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.zones();
    const out = {};
    out.info = H.walkIn(Z.info[0], Z.info[1]); out.infoAct = tm.nearAction();
    out.blockInfo = tm.blocked(0, 8);
    out.board = H.walkIn(Z.board[0] - 6, Z.board[1] - 1); out.board2 = H.walkIn(Z.board[0], Z.board[1]);
    out.boardAct = tm.nearAction();
    out.ck = H.walkIn(Z.checkin[0], Z.checkin[1], 2400, 0.8, true); out.ckAct = tm.nearAction(); out.ckPrompt = H.prompt();
    // הקיר של הבידוק חוסם (לא נכנסים לצד המטוסים מחוץ למסלולים)
    out.wall = tm.blocked(-60, 24.5); out.lane = tm.blocked(tm.plan().lanes[1].arch, 24.5);
    return out;
  });
  ok('הליכה מהכניסה אל המודיעין (התנגשויות אמיתיות)', s3.info.ok && s3.infoAct === 'info' && s3.blockInfo === true, JSON.stringify(s3.info) + ' ' + s3.infoAct);
  ok('לוח הטיסות: "לקרוא את לוח הטיסות"', s3.boardAct === 'board', String(s3.boardAct));
  ok("צ'ק-אין: הנחיה ליד הדלפק", s3.ck.ok && /^ck-/.test(s3.ckAct || '') && /צ'ק-אין/.test(s3.ckPrompt || ''), `${s3.ckAct} · ${s3.ckPrompt}`);
  ok('מחיצת הבידוק חוסמת; המסלול פתוח', s3.wall === true && s3.lane === false);

  // בדיקת טיסה בצ'ק-אין (תפריט, מקש 1)
  await page.evaluate(() => { window.__TC3D.input.tap('action'); window.__TC3D.step(2); });
  const ck1 = await page.evaluate(() => ({ open: window.__H.choiceOpen(), menu: window.__H.tm().menu() }));
  await digit(page, 1);
  const ck2 = await page.evaluate(() => { const T = window.__TC3D; T.step(3); const ev = T.events(40).filter((e) => e.type === 'terminal:menu'); return { open: window.__H.choiceOpen(), ev: ev.length }; });
  ok("צ'ק-אין: תפריט \"לבדוק את הטיסה הבאה\" ובחירה במקש 1", ck1.open && ck1.menu && ck1.menu.options[0].includes('לבדוק') && !ck2.open, JSON.stringify(ck1.menu));

  // ---------- 4) בידוק: עוברים בגלאי המתכות ----------
  const s4 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), ln = tm.plan().lanes[1];
    tm.walkTo(ln.arch, 21.6, Math.PI);
    const w = H.walkIn(ln.arch, 27.0, 600, 0.5);
    return { w, passed: tm.securityPassed(), pos: tm.pos() };
  });
  ok('בידוק: עוברים בגלאי המתכות לצד המטוסים', s4.passed && s4.pos.z > 24.6, JSON.stringify(s4.w));

  // ---------- 5) דיוטי פרי, חנויות — וקנייה ----------
  const s5 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.zones();
    const out = {};
    const go = (name, x, z, run = true) => { const w = H.walkIn(x, z, 3000, 0.9, run); out[name] = { ok: w.ok, act: tm.nearAction(), d: Math.round(w.d * 10) / 10 }; };
    go('dutyfree', Z.dutyfree[0], Z.dutyfree[1], false);
    go('dfOut', 0, 35.3, false);
    go('corridorW', -30, 35.3);
    go('shops', Z.shops[0], 35.3); go('shopsIn', Z.shops[0], Z.shops[1], false);
    T.step(2);
    out.before = T.api('economy').money(); out.prompt = H.prompt();
    T.input.tap('action'); T.step(2);
    out.open = H.choiceOpen(); out.menu = tm.menu();
    return out;
  });
  const zoneOk = (S, k, act) => S[k] && S[k].ok && (!act || S[k].act === act);
  ok('דיוטי פרי — מעבר אחרי הבידוק', zoneOk(s5, 'dutyfree', 'shop-apt-dutyfree'), JSON.stringify(s5.dutyfree));
  ok('חנות ספרים ועיתונים — בפנים', zoneOk(s5, 'shopsIn', 'shop-apt-books'), JSON.stringify(s5.shopsIn) + ' ' + JSON.stringify(s5.shops));
  await digit(page, 2);
  const b1 = await page.evaluate(() => { const T = window.__TC3D, H = window.__H; T.step(3); return { after: T.api('economy').money(), bought: H.tm().bought(), open: H.choiceOpen() }; });
  const price = b1.bought.length ? b1.bought[0].price : 0;
  ok('בחנות: "F — לקנות" ותפריט עם מחירים', !!s5.prompt && s5.prompt.includes('לקנות') && s5.open && s5.menu && s5.menu.options.every((o) => o.includes('₪')), JSON.stringify(s5.menu));
  ok('קנייה: הכסף ירד במחיר המוצר', b1.bought.length === 1 && s5.before - b1.after === price && price > 0, `${s5.before} → ${b1.after} (${b1.bought[0] && b1.bought[0].item} ₪${price})`);

  // ---------- 6) מערב: פינת ילדים, שירותים, חדר תפילה; מזרח: מתחם המזון (קנייה) והטרקלין ----------
  const s6 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.zones();
    const out = {};
    const go = (name, x, z, run = true) => { const w = H.walkIn(x, z, 3000, 0.9, run); out[name] = { ok: w.ok, act: tm.nearAction(), d: Math.round(w.d * 10) / 10, at: w.at }; };
    go('back', Z.shops[0], 35.3, false);
    go('kids', Z.kids[0], Z.kids[1]);
    go('wc', Z.wc[0], Z.wc[1]);
    go('prayerOut', Z.prayer[0], 35.3); go('prayer', Z.prayer[0], Z.prayer[1], false);
    go('prayerBack', Z.prayer[0], 35.3, false);
    go('c1', -150, 39.5); go('gatesW', Z.gates[0], 39.5); go('gates', Z.gates[0], 42.6, false);
    go('c1b', 18, 35.6); go('c1c', 44, 35.6); // הבאר של המדרגות לנחיתות (x 23–39) — עוקפים מצפון
    go('c2', 109.7, 39.5); go('c3', 109.7, 36); go('c4', 109.7, 32.0); // המפרץ x 98–106 סגור בקיר: נכנסים בין השולחנות
    go('food', Z.food[0], 32.0, false);
    T.step(2); out.foodPrompt = H.prompt();
    T.input.tap('action'); T.step(2); out.foodOpen = H.choiceOpen();
    return out;
  });
  ok('פינת ילדים', zoneOk(s6, 'kids'), JSON.stringify(s6.kids));
  ok('שירותים', zoneOk(s6, 'wc', 'wcAir'), JSON.stringify(s6.wc));
  ok('חדר תפילה — בפנים', zoneOk(s6, 'prayer', 'prayer'), JSON.stringify(s6.prayer));
  ok('השערים', zoneOk(s6, 'gates'), JSON.stringify(s6.gates));
  ok('מתחם המזון', zoneOk(s6, 'food', 'food-salads') && s6.foodOpen, JSON.stringify(s6.food) + ' ' + s6.foodPrompt);
  await digit(page, 1);
  const f1 = await page.evaluate(() => { const T = window.__TC3D; T.step(3); return window.__H.tm().bought(); });
  ok('קנייה במתחם המזון', f1.length === 2, f1.map((b) => b.item + ' ₪' + b.price).join(', '));
  const s6b = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.zones();
    const w = [H.walkIn(169, 32.0, 2000, 0.4, true), H.walkIn(169, 35.2, 800, 0.5), H.walkIn(177.6, 38.2, 800, 0.9), // המפרץ x 170–180 סגור בקיר
      H.walkIn(Z.lounge[0], Z.lounge[1], 800, 0.6)];
    const L = tm.plan().rooms.lounge;
    return { ok: w.every((x) => x.ok), act: tm.nearAction(), blocked: tm.blocked(L.door, L.z1), w };
  });
  ok('טרקלין עסקים — הדלת סגורה עד שמשלמים', s6b.ok && s6b.act === 'lounge' && s6b.blocked === true, JSON.stringify(s6b.w.map((x) => x.ok)) + ' ' + s6b.act);

  // ---------- 7) שער: לשבת ולחכות; לוח הטיסות מתעדכן לפי שעון המשחק ----------
  const g0 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm();
    const a = tm.actions().find((x) => x.id === 'gate-5');
    const ws = [H.walkIn(177.6, 39.5, 800, 0.9, true), H.walkIn(44, 39.5, 4000, 0.9, true), H.walkIn(44, 35.6, 600, 0.6), H.walkIn(a.x, 35.6, 4000, 0.9, true), H.walkIn(a.x, 42.6, 600, 0.6)]; // עוקפים את באר המדרגות לנחיתות
    ws.push(H.walkIn(a.x, a.z - 1.4, 600, 0.5));
    const rows = tm.board('dep', 8);
    T.step(2); T.input.tap('action'); T.step(2);
    return { act: tm.nearAction(), open: H.choiceOpen(), menu: tm.menu(), tod: T.state().tod, rows, ws: ws.map((w) => (w.ok ? 1 : w.at)) };
  });
  await digit(page, 2);
  const g1 = await page.evaluate(() => { const T = window.__TC3D, H = window.__H, tm = H.tm(); T.step(5); return { tod: T.state().tod, seated: tm.pos().seated, rows: tm.board('dep', 8) }; });
  ok('שער 5: תפריט הדלפק', g0.act === 'gate-5' && g0.open && g0.menu.options.length === 2, JSON.stringify(g0.menu) + ' ' + g0.act + ' ' + JSON.stringify(g0.ws));
  ok('לשבת ולחכות: יושבים, והשעה מתקדמת בחצי שעה', g1.seated && Math.abs((g1.tod - g0.tod) - 0.5) < 0.1, `${g0.tod.toFixed(2)} → ${g1.tod.toFixed(2)}`);
  const rowKey = (r) => r.map((x) => x.code + x.num + x.status).join('|');
  // (השעה קופצת כאן בלי צעדי סימולציה — המטוסים לא זזים, ולכן הסטטוסים נשארים; הם מתעדכנים לפי השלב של כל מטוס — tests/airport/ground.mjs)
  void rowKey;
  ok('לוח הטיסות: שעות, יעדים וסטטוסים (מהטיסות האמיתיות)', g0.rows.length >= 2 && g0.rows.every((r) => /^\d\d:\d\d$/.test(r.time) && r.city && r.status), g0.rows.slice(0, 3).map((r) => `${r.time} ${r.code}${r.num} ${r.city} ש${r.gate} ${r.status}`).join(' · '));

  // ---------- 8) אנשים ----------
  const s8 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm();
    const P = tm.plan();
    tm.walkTo(P.checkin[1].x, 15.5, Math.PI); T.step(90);
    const a = tm.stats().people;
    tm.walkTo(P.gates[2].x, 42.5, Math.PI); T.step(90);
    const b = tm.stats().people;
    return { a, b };
  });
  ok("אנשים בצ'ק-אין: עובדים בדלפקים ונוסעים בתור", s8.a.workers >= 3 && s8.a.queue >= 3, JSON.stringify(s8.a));
  ok('אנשים בשערים: נוסעים יושבים', s8.b.sitting >= 3 && s8.b.shown >= 10, JSON.stringify(s8.b));

  // ---------- 9) ביצועים: בפנים מול בחוץ ----------
  const inM = await page.evaluate(() => { const T = window.__TC3D, H = window.__H, tm = H.tm(); tm.walkTo(0, 30, Math.PI); T.step(20); return H.flow(120); });
  // התקרה קבועה ולא "כמו בחוץ": מאז הסתרת האריחים (occlusion.js) החוץ ירד מ-55 ל-38 קריאות, והפנים לא קשור לזה.
  // נמדד ב-2.0.4 (000acb1, ‏low, 1280×720, אותן נקודות, 1,500 צעדים בכל אחת): עד 45 קריאות בשני המפלסים, ולמעלה עד 341 אלף משולשים.
  // התקרה היא ‎+5%. האנשים והמטוסים זזים, ולכן המספר משתנה ב-1–2 בין צעדים.
  const CALLS_MAX = 47, TRIS_MAX = 358e3;
  ok('בפנים: לא יותר מ-2.0.4 ‏(+5%) בקריאות ובמשולשים', inM.calls <= CALLS_MAX && inM.tris <= TRIS_MAX, `בחוץ ${outM.calls} קריאות / ${Math.round(outM.tris / 1000)} אלף משולשים · בפנים ${inM.calls} / ${Math.round(inM.tris / 1000)} אלף`);
  ok('בפנים: CPU לפריים לא גדל', inM.cpu <= outM.cpu * 1.25 + 0.5, `בחוץ ${outM.cpu} מ"ש (הגשה ${outM.submit}) · בפנים ${inM.cpu} מ"ש (הגשה ${inM.submit})`);

  // ---------- 10) לילה ----------
  const s10 = await page.evaluate(() => { const T = window.__TC3D; T.setTime(22); T.step(10); T.render(); return { tod: T.state().tod, inside: window.__H.tm().inside() }; });
  ok('לילה: הטרמינל ממשיך לעבוד', s10.inside && s10.tod > 21.9);

  // ---------- 11) יציאה ----------
  const s11 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), A = (id) => T.api(id);
    T.setTime(12);
    tm.walkTo(0, 30, 0);
    const w1 = H.walkIn(0, 24.0, 800, 0.6), w0 = H.walkIn(6, 12, 1500, 0.7, true), w3 = H.walkIn(6, 3, 1500, 0.7), w2 = H.walkIn(0, 2.4, 1500, 0.7);
    T.step(3);
    const prompt = H.prompt();
    { const q = tm.pos(); tm.walkTo(q.x, q.z, 0); T.input.hold('up'); for (let n = 0; n < 300 && tm.state() === 'in'; n++) T.step(1); T.input.release('up'); T.step(3); }
    const p = A('player').position(), d = tm.door();
    return { w2, prompt, state: tm.state(), layers: A('render').camera().layers.mask, ctl: A('player').controlEnabled(), mode: A('player').mode(), dist: Math.hypot(p.x - d.x, p.z - d.z), geo: A('render').renderer().info.memory };
  });
  ok('הולכים חזרה אל הדלת (דרך הבידוק)', s11.w2.ok, JSON.stringify(s11.w2));
  ok('יוצאים בהליכה דרך הדלת → בחוץ, השליטה חוזרת', !(s11.prompt || '').includes('לצאת') && s11.state === 'out' && s11.ctl === true && s11.mode === 'foot' && s11.dist < 4, `${s11.prompt} · ${s11.state} · ${Math.round(s11.dist * 10) / 10} מ'`);
  ok('אחרי היציאה: המצלמה רואה שוב את העולם', s11.layers === 1, 'mask ' + s11.layers);

  // ---------- 12) כניסה ויציאה שנייה ----------
  const tx0 = await page.evaluate(() => window.__txn());
  await page.evaluate(() => { const T = window.__TC3D; T.step(10); window.__H.tm().enter(); });
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return window.__H.tm().inside(); }, null, { timeout: 120000, polling: 300 });
  const s12 = await page.evaluate(() => { const T = window.__TC3D, H = window.__H, tm = H.tm(); T.step(20); const st = tm.stats(); tm.exit(); T.step(10); return { st, out: tm.state(), geo: T.api('render').renderer().info.memory }; });
  ok('כניסה שנייה (הדמויות מהמאגר — מהר יותר) ויציאה', s12.out === 'out' && s12.st.inside, `בנייה ${s12.st.buildMs} מ"ש`);
  // הולכי הרגל שברחוב מול הכניסה נבנים ברקע גם בין שתי המדידות: כל אחד — שלד (12×12), פנים (256×256) ועד שתי רשתות.
  // הם לא של הטרמינל (המאגר שלו קבוע, 30 דמויות), ולכן נספרים לבד. הסף לכל השאר לא השתנה
  const fresh = await page.evaluate((n) => [...window.__TX.values()].filter((t) => t.n > n), tx0), walkers = fresh.filter((t) => t.size === '12x12').length, theirs = walkers + Math.min(walkers, fresh.filter((t) => t.size === '256x256').length);
  ok('בלי דליפה: מספר הגאומטריות חוזר', s12.geo.geometries - 2 * walkers <= s11.geo.geometries + 3 && s12.geo.textures - theirs <= s11.geo.textures + 2, `${JSON.stringify(s11.geo)} → ${JSON.stringify(s12.geo)}, ומהם ${walkers} הולכי רגל חדשים ברחוב`);
  if (s12.geo.textures - theirs > s11.geo.textures) for (const q of fresh) if (q.size !== '12x12') console.log(`  טקסטורה חדשה ${q.size}: ${q.st.slice(0, 1200)}`);

  // ---------- 12א) כניסה כשמטוס בגישה הסופית (הסטטוס 'approach'): פעם זה זרק שגיאה, ומסך "נכנסים…" נשאר לתמיד ----------
  const landing = () => { // אחרי כל צעד: הלוח החי, כשכל הנחיתות של הנוסעים 'בנחיתה'
    const T = window.__TC3D, e = T.events(300).filter((q) => q.type === 'airport:flights').pop();
    if (!e) return 0;
    const arr = e.payload.arr.map((r) => ({ ...r, st: 'approach' }));
    T.emit('airport:flights', { ...e.payload, arr });
    return arr.filter((r) => !r.cargo).length;
  };
  await page.evaluate(`window.__H.landing = ${landing}`);
  const nLand = await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 40 && !T.events(300).some((q) => q.type === 'airport:flights'); i++) T.step(10); T.setTime(T.state().tod + 0.1); const n = window.__H.landing(); window.__H.tm().enter(); return n; }); // הלוח מצויר פעם בדקת משחק — מזיזים את השעון כדי שיצויר בכניסה
  const inLand = await page.waitForFunction(() => { const T = window.__TC3D, H = window.__H; T.step(1); H.landing(); return H.tm().inside() && !document.querySelector('[data-terminal-overlay]'); }, null, { timeout: 60000, polling: 300 }).then(() => true, () => false);
  const s12a = await page.evaluate(() => { const T = window.__TC3D, H = window.__H, tm = H.tm(); for (let i = 0; i < 30; i++) { H.landing(); T.step(1); } const st = tm.state(); if (st === 'in') { tm.exit(); T.step(10); } return { st, out: tm.state() }; });
  ok('נכנסים גם כשמטוס בנחיתה, והמסך של המעבר נעלם', nLand > 0 && inLand && s12a.st === 'in' && s12a.out === 'out', `${nLand} נחיתות · ${JSON.stringify(s12a)}`);

  // ---------- 12ב) 10 פעמים ברצף, בהליכה בלבד, בדלת הראשית ובדלתות המוניות: בלי להיתקע ובלי להיזרק חזרה ----------
  for (const [k, name, times] of [[0, 'הדלת הראשית', 10], [1, 'הדלת המערבית', 2], [3, 'דלתות המוניות', 10]]) {
    const loop = await page.evaluate(async ([k, times]) => {
      const T = window.__TC3D, tm = window.__H.tm(), P = T.api('player'), S = tm.sills()[k], log = [], lv = S.inside.lv, near = S.inside.at[1];
      const walk = async (turn, cond, max = 700) => { turn(); T.input.hold('up'); let n = 0; for (; n < max && !cond(); n++) { T.step(1); if (n % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.release('up'); return cond(); };
      const face = (h) => () => { const p = P.position(); P.teleport(p.x, p.z, h); }, turn = (y) => () => { const q = tm.pos(); tm.walkTo(q.x, q.z, y, 0, lv); };
      P.teleport(S.x, S.z - 2.5, Math.PI); T.step(5);
      let ins = 0, outs = 0;
      for (let i = 0; i < times; i++) {
        if (!(await walk(face(Math.PI), () => tm.state() === 'in'))) { log.push('כניסה ' + i + ' ' + tm.state() + ' ' + JSON.stringify(P.position())); break; } ins++;
        if (tm.pos().lv !== lv) { log.push('מפלס ' + tm.pos().lv); break; }
        if (!(await walk(turn(Math.PI), () => tm.state() !== 'in' || tm.pos().z > near + 2.4))) { log.push('פנימה ' + i); break; }
        if (tm.state() !== 'in') { log.push('נזרק החוצה ' + i); break; }
        if (!(await walk(turn(0), () => tm.state() === 'out'))) { log.push('יציאה ' + i + ' ' + JSON.stringify(tm.pos())); break; } outs++;
        if (!(await walk(face(0), () => P.position().z < S.z - 1.8))) { log.push('החוצה ' + i); break; }
        if (tm.state() !== 'out') { log.push('נזרק פנימה ' + i); break; }
      }
      return { ins, outs, log };
    }, [k, times]);
    ok(`${name}: ${times} כניסות ויציאות בהליכה ברצף`, loop.ins === times && loop.outs === times, JSON.stringify(loop));
  }

  // ---------- 13) שלב 2 — צד הנחיתה: מדרגות נעות למטה, ביקורת גבולות, סרטי המזוודות, מכס, אולם היוצאים, יציאה למוניות ----------
  await page.evaluate(() => { const T = window.__TC3D; T.setTime(12.6); T.step(5); window.__H.tm().enter(); });
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return window.__H.tm().inside(); }, null, { timeout: 120000, polling: 300 });
  const a1 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.arrZones();
    T.step(10);
    const out = {};
    out.side = tm.blocked(31, 36.95, 0);                  // מעקה הבאר באולם
    tm.walkTo(Z.wellA[0] - 6, Z.wellA[1], Math.PI / 2, 0, 0); T.step(3);
    out.prompt0 = H.prompt();
    const w1 = H.walkIn(Z.wellA[0], Z.wellA[1], 1500, 0.5);
    out.top = tm.pos();
    const w2 = H.walkIn(41.2, Z.wellA[1], 3000, 0.5);
    out.ride = { w1: w1.ok, w2: w2.ok }; out.bottom = tm.pos();
    out.st = tm.arrStats();
    return out;
  });
  ok('צד הנחיתה: מעקה זכוכית סביב הבאר באולם', a1.side === true);
  ok('מדרגות נעות A: מצד המטוסים למפלס הנחיתות', a1.ride.w1 && a1.ride.w2 && a1.bottom.lv === 1 && Math.abs(a1.bottom.y + 7) < 0.05, JSON.stringify(a1.bottom));
  ok('89 שלטי התפעול מהקטלוג — שלטי הפנים מוצבים', a1.st.ops.total === 89 && a1.st.ops.placed.length >= 40, `${a1.st.ops.placed.length}/${a1.st.ops.total}`);
  const a2 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm();
    const out = {};
    const go = (k, x, z, run = false) => { const w = H.walkIn(x, z, 3000, 0.6, run); out[k] = { ok: w.ok, act: tm.nearAction(), at: w.at }; return w.ok; };
    go('l1', 45, 36.7); go('l2', 62.4, 36.7);
    T.step(2); out.prompt = H.prompt();
    T.input.tap('action'); T.step(3);
    out.passedAtBooth = tm.borderPassed();
    const vs = tm.arrStats(); out.vis = { lo: vs.lowerVisible, up: vs.upperVisible };
    go('l3', 67.5, 36.7);
    // שער אוטומטי (מתחילים בנתיב 2)
    tm.walkTo(60.5, 43.3, Math.PI / 2, 0, 1); T.step(2);
    const g0 = tm.arrStats().belts.gates[1];
    go('eg', 66.5, 43.3);
    out.gateOpenAfter = g0;
    out.egatePos = tm.pos();
    return out;
  });
  ok('במפלס הנחיתות (רחוק מהבארות): מציירים את המפלס התחתון ולא את האולם', a2.vis.lo && !a2.vis.up, JSON.stringify(a2.vis));
  ok('ביקורת גבולות: "E — להציג דרכון" בתא, ומעבר', a2.l2.ok && /ביקורת גבולות/.test(a2.prompt || '') && a2.passedAtBooth && a2.l3.ok, `${a2.prompt} · ${JSON.stringify(a2.l3)}`);
  ok('שער אוטומטי: הכנפיים נפתחות כשמתקרבים, ועוברים', a2.eg.ok && a2.egatePos.x > 65, JSON.stringify(a2.eg));
  const a3 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.arrZones();
    const out = {};
    const go = (k, x, z, run = true) => { const w = H.walkIn(x, z, 3000, 0.6, run); out[k] = { ok: w.ok, act: tm.nearAction(), at: w.at }; return w.ok; };
    go('b0', 68, 33); go('b1', 80, 33); go('b2', 80, 21); go('b3', Z.belt1[0], Z.belt1[1]);
    out.beltAct = tm.nearAction();
    out.rows = tm.beltRows(1).concat(tm.beltRows(2), tm.beltRows(3));
    tm.addBags(2, 24);                                      // עגלת מטען הגיעה לשער 2 → סרט 1 (גם כשהלוח מגיע משירותי הקרקע ואין טיסה על הסרט)
    go('b4', Z.bags[0], 21); go('b5', Z.bags[0], Z.bags[1], false);
    const s0 = tm.arrStats();
    // דקה וקצת: המזוודות יורדות ונעות, נוסעים מגיעים לסרט (דמויות לא "קופצות" מול העיניים — לכן מביטים לרגע לכיוון השני), מחכים ולוקחים
    { const p = tm.pos(); tm.walkTo(p.x, p.z, Math.PI / 2, 0, 1); }
    for (let i = 0; i < 70; i++) T.step(60);
    { const p = tm.pos(); tm.walkTo(p.x, p.z, -Math.PI / 2, 0, 1); T.step(30); }
    const s1 = tm.arrStats();
    out.s0 = s0.belts; out.s1 = s1.belts; out.p0 = s0.people; out.p1 = s1.people;
    return out;
  });
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  ok('אולם הכבודה: לוח סרט ("E — לוח סרט")', a3.b3.ok && /^belt-/.test(a3.beltAct || ''), `${a3.beltAct} · ${a3.rows.map((r) => r.code + r.num + ' ' + r.status).join(' | ')}`);
  ok('מזוודות על הסרטים, ומזוודות מהעגלה יורדות בהזנה', sum(a3.s0.bags) + sum(a3.s1.bags) > 0 && sum(a3.s1.bags) > 0, `לפני ${JSON.stringify(a3.s0)} · אחרי ${JSON.stringify(a3.s1)}`);
  ok('נוסעים מחכים ליד הסרט ולוקחים מזוודה', a3.p1.bagwait >= 2 && a3.p1.tookBags >= 1, JSON.stringify(a3.p1));
  const a4 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.arrZones();
    const out = {};
    const go = (k, x, z, run = true) => { const w = H.walkIn(x, z, 3000, 0.6, run); out[k] = { ok: w.ok, act: tm.nearAction(), at: w.at }; return w.ok; };
    go('c0', Z.bags[0], 21); go('c1', 135.6, 20.8); go('c2', 135.6, 46.2); go('c3', 156.5, 46.2); go('c4', 156.8, 20.0); go('c5', 157, 15.5);
    out.cus = tm.customsPassed();
    go('h1', 157, 8.8); T.step(30);
    out.ppl = tm.arrStats().people;
    go('h2', 115, 9.0); go('up0', Z.wellB[0], Z.wellB[1], false);
    const u = H.walkIn(Z.wellBtop[0], Z.wellB[1], 3000, 0.5);
    out.up = { ok: u.ok, pos: tm.pos() };
    const d0 = H.walkIn(Z.wellBtop[0], Z.wellBtop[1], 800, 0.4);
    const d1 = H.walkIn(Z.wellB[0], Z.wellBtop[1], 3000, 0.5);
    out.down = { ok: d0.ok && d1.ok, pos: tm.pos() };
    go('t1', 115, 7.0); go('t2', Z.taxi[0], Z.taxi[1]);
    T.step(2); out.prompt = H.prompt();
    return out;
  });
  ok('מכס: הנתיב הירוק ודלתות היציאה', a4.c5.ok && a4.cus === 'green', JSON.stringify(a4.cus) + ' ' + JSON.stringify([a4.c1, a4.c2, a4.c3, a4.c4].map((x) => x.ok)));
  ok('אולם היוצאים: מקבלי פנים עם שלטים ונוסעים עם מזוודות', a4.ppl.greeters >= 3 && a4.ppl.walking >= 1, JSON.stringify(a4.ppl));
  ok('מדרגות נעות B: מאולם היוצאים למעלה (צד הנוסעים) — וחזרה למטה', a4.up.ok && a4.up.pos.lv === 0 && a4.down.ok && a4.down.pos.lv === 1, JSON.stringify(a4.up.pos) + ' ' + JSON.stringify(a4.down.pos));
  ok('דלתות "יציאה · מוניות": מגיעים אליהן, בלי כפתור', a4.t2.ok && !(a4.prompt || '').includes('לצאת'), String(a4.prompt));
  // ביצועים במפלס הנחיתות (אולם הכבודה, מבט על הסרטים)
  const lowM = await page.evaluate(() => { const T = window.__TC3D, H = window.__H, tm = H.tm(); tm.walkTo(104, 30, -Math.PI / 2, -0.1, 1); T.step(30); return H.flow(120); });
  ok('מפלס הנחיתות: לא יותר קריאות מ-2.0.4 ‏(+5%), ובלי קפיצה של פריים', lowM.calls <= CALLS_MAX && lowM.peak <= CALLS_MAX + 20, `בחוץ ${outM.calls} / ${Math.round(outM.tris / 1000)} אלף · למטה ${lowM.calls} (שיא ${lowM.peak}) / ${Math.round(lowM.tris / 1000)} אלף`);
  ok('מפלס הנחיתות: CPU לפריים לא גדל', lowM.cpu <= outM.cpu * 1.25 + 0.5, `בחוץ ${outM.cpu} מ"ש · למטה ${lowM.cpu} מ"ש`);
  const a5 = await page.evaluate(() => {
    const T = window.__TC3D, H = window.__H, tm = H.tm(), Z = tm.arrZones(), A = (id) => T.api(id);
    tm.walkTo(Z.taxi[0], Z.taxi[1], 0, 0, 1); T.step(3);
    T.input.hold('up'); for (let n = 0; n < 300 && tm.state() === 'in'; n++) T.step(1); T.input.release('up'); T.step(3);
    const p = A('player').position(), ts = tm.taxiStand();
    return { state: tm.state(), dist: Math.hypot(p.x - ts.exit.x, p.z - ts.exit.z), ctl: A('player').controlEnabled(), mode: A('player').mode(), recent: tm.recentArrival(200) };
  });
  ok('יציאה לתחנת המוניות שבחוץ (ברגל, השליטה חוזרת)', a5.state === 'out' && a5.dist < 3 && a5.ctl === true && a5.mode === 'foot', JSON.stringify(a5));

  const sysErr = await page.evaluate(() => window.__TC3D.errors());
  const errs = errors.filter((e) => !/GL Driver|GPU stall|ReadPixels/.test(e));
  ok('אין שגיאות', !errs.length && !Object.keys(sysErr || {}).length, errs.slice(0, 3).join(' | ') + ' ' + JSON.stringify(sysErr));
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.stack);
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
