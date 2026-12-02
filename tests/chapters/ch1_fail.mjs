#!/usr/bin/env node
// פרק 1 — כישלונות ו"נסה שוב", כמו שחקן (r7-ch1, הבודק של הכישלונות).
// לכל משימה (m01–m05) ולכל דרך להיכשל: מופיעה ההודעה הנכונה (סיבה בעברית + שורות fail מ-missions_ch1.json),
// "נסה שוב" (מקש 1 / Enter / G / עכבר) מחזיר למקום הגיוני על הכביש עם רכב שלם, ואפשר לסיים את המשימה אחרי זה.
// מצב: ?test&rstill&keys — צעדים ידניים (T.step), מקלדת אמיתית (page.keyboard) לנהיגה, F, G, 1/2/Enter, Esc.
// קיצורים של __TC3D (start force/from, טלפורט, setDamageMul) — רק כדי להגיע למקום. הכישלון עצמו ו"נסה שוב" — במקלדת.
// שימוש: TC3D_DIST=/home/user/ch1-dist node tests/chapters/ch1_fail.mjs [--case=m03-time,m04-wreck] [--list] [--shots]
// צילומים (--shots, ותמיד אחרי "נסה שוב"): /tmp/ch1/b/ (או CH1_OUT). ✓/✗ בעברית; קוד יציאה 1 אם משהו נכשל.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { loadWorld } from '../missions/world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const OUT = process.env.CH1_OUT || '/tmp/ch1/b';
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const Q = '?test&rstill&keys&nosave&tod=12';
const SMALL = { width: 192, height: 108 };
const BIG = { width: 960, height: 540 };
const STORY = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_ch1.json'), 'utf8'));
const FAIL_IDS = Object.fromEntries(STORY.missions.map((m) => [m.id, ((m.fail && m.fail.lines) || []).map((l) => l.id)]));
const TITLE = Object.fromEntries(STORY.missions.map((m) => [m.id, m.name]));

// ---------- רשת הכבישים (ב-Node) — מסלולים לנהיגה במקלדת ----------
const world = loadWorld();
const net = createRoadNet(world.roads);
function roadPath(a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  // נתיב ימני: 2.5 מ' ימינה מקו האמצע (חוץ מהנקודה האחרונה)
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0], dz = q[1] - o[1], L = Math.hypot(dx, dz) || 1;
    const k = i === pts.length - 1 ? 0 : 2.5;
    out.push([p[0] + (-dz / L) * -k, p[1] + (dx / L) * -k]);
  }
  return out;
}

// ---------- עזרים בתוך הדף ----------
const PAGE_HELPERS = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'ch1_fail_page.js'), 'utf8');

// ---------- תוצאות ----------
const results = [];
const matrix = []; // {mission, way, msg, retry, where, finish, note}
let curCase = '';
function ok(name, cond, info = '') {
  results.push({ c: curCase, name, pass: !!cond, info });
  console.log(`  ${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`);
  return !!cond;
}
const note = (s) => console.log('    · ' + s);

// ---------- המשחק ----------
let browser, server;
async function game() {
  const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await page.goto(server.url + Q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  return wrapPage(page, errors);
}
// g — העטיפה של דף פתוח (גם ל-REPL של הבודק)
export async function wrapPage(page, errors = []) {
  await page.evaluate(PAGE_HELPERS);
  const ev = (fn, a) => page.evaluate(fn, a);
  const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
  const g = {
    page, ev, step, errors,
    // מקש אמיתי: לחוץ n צעדים
    tap: async (code, n = 3) => { await page.keyboard.down(code); await step(n); await page.keyboard.up(code); await step(2); },
    info: () => ev(() => window.__q.info()),
    pose: () => ev(() => window.__q.pose()),
    seq: () => ev(() => window.__q.lastSeq()),
    evs: (since, re) => ev(([s, r]) => window.__q.evs(s, r), [since, re]),
    rec: (since) => ev((s) => window.__q.rec.filter((r) => r.n > s), since),
    recN: () => ev(() => window.__q.rec.length ? window.__q.rec[window.__q.rec.length - 1].n : 0),
    active: () => ev(() => window.__q.M.active()),
    async shot(name) {
      await page.setViewportSize(BIG);
      await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
      await page.screenshot({ path: path.join(OUT, name + '.png') });
      await page.setViewportSize(SMALL);
      await ev(() => window.__TC3D.render());
    },
    close: () => page.close(),
  };
  return g;
}

// ---------- הכנה (קיצורים) ----------
async function complete(g, ids) {
  await g.ev((ids) => { const T = window.__TC3D, M = T.api('missions'); for (const id of ids) { if (M.isDone(id)) continue; M.start(id, { force: true }); T.step(5); M.complete(); T.step(30); } T.step(60); }, ids);
}
// מתחילים משימה בכוח (משלב from) ומחכים שהפתיח (שיחה חוסמת) ייגמר
async function forceStart(g, id, from = 0) {
  await g.ev(([id, from]) => { const T = window.__TC3D; T.api('missions').start(id, { force: true, from }); T.step(30); }, [id, from]);
  for (let k = 0; k < 40; k++) { const a = await g.active(); if (!a || !(a.intro || a.type === 'talk')) break; await g.step(300); }
  return g.active();
}
// טלפורט של הרכב (או של יוסף ברגל)
async function put(g, p) {
  await g.ev((p) => { const q = window.__q, vid = q.P.vehicle(); if (vid) q.V.teleport(vid, { x: p.x, z: p.z, heading: p.heading || 0 }); else q.P.teleport(p.x, p.z, p.heading || 0); q.T.step(p.settle ?? 40); }, p);
}
// נקודה על הכביש (הנתיב הימני) d מטרים לפני נקודה, בכיוון של המסלול אליה מנקודה אחרת
function roadBefore(target, from, d = 40) {
  const pts = roadPath(from, target);
  let acc = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + L >= d) { const t = (d - acc) / L; const x = b[0] + (a[0] - b[0]) * t, z = b[1] + (a[1] - b[1]) * t; return { x, z, heading: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }; }
    acc += L;
  }
  return { x: pts[0][0], z: pts[0][1], heading: 0 };
}
// יציאה מהרכב ב-F (במקום פנוי), הליכה (זמן אמיתי + טלפורט) אל הדלת, F
async function exitCar(g) {
  for (let k = 0; k < 4; k++) {
    if ((await g.ev(() => window.__q.P.mode())) === 'foot') return true;
    await g.tap('KeyF'); await g.step(90);
  }
  return (await g.ev(() => window.__q.P.mode())) === 'foot';
}
async function enterCar(g, vid) {
  for (let side = 0; side < 4; side++) {
    const cur = await g.ev(() => window.__q.P.vehicle());
    if (cur === vid) return true;
    if (cur && !(await exitCar(g))) {
      // הדלת חסומה — מזיזים את הרכב הנוכחי 40 מ' קדימה (רחוק מהרכב שרוצים), ויוצאים
      await g.ev(() => { const q = window.__q, v = q.V.get(q.P.vehicle()); q.V.teleport(v.id, { x: v.x + Math.sin(v.heading) * 40, z: v.z - Math.cos(v.heading) * 40, heading: v.heading }); q.T.step(30); });
      await exitCar(g);
    }
    const d = await g.ev((vid) => { const q = window.__q, v = q.V.get(vid), p = q.P.position(); return v ? Math.hypot(v.x - p.x, v.z - p.z) : -1; }, vid);
    if (d < 0) return false;
    await g.step(Math.min(3600, Math.round((d / 5) * 60))); // הליכה ~5 מ'/שנ'
    // ליד הדלת (ימין/שמאל לסירוגין)
    await g.ev(([vid, s]) => { const q = window.__q, v = q.V.get(vid), k = s % 2 ? -2.4 : 2.4; q.P.teleport(v.x + Math.cos(v.heading) * k, v.z + Math.sin(v.heading) * k, 0); q.T.step(10); }, [vid, side]);
    await g.tap('KeyF'); await g.step(120);
  }
  return (await g.ev(() => window.__q.P.vehicle())) === vid;
}
// ההכנה של m04 הצליחה? (בגרר, הניידת מחוברת) — אחרת אין טעם להמשיך את המקרה
async function mustTow(g) {
  const a = await g.active();
  const i = await g.info();
  if (!(a && a.stepId === 'm04.s3' && a.phase === 'drop' && i.type === 'tow')) throw new Error(`ההכנה של m04 לא הצליחה: ${i.a} · ${i.type}`);
}
// הרכב שהשלב דורש (needVid) — נכנסים אליו
async function enterNeeded(g) {
  const a = await g.active();
  if (a && a.needVid) return enterCar(g, a.needVid);
  return true;
}

// ---------- נהיגה במקלדת ----------
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
// נוסעים לאורך pts במקשים W/S/A/D. o: speed (מ'/ש'), until(s) — עצירה, max — צעדים. מחזיר {why, s}
async function driveKeys(g, pts, o = {}) {
  const K = { KeyW: false, KeyS: false, KeyA: false, KeyD: false };
  const set = async (k, v) => { if (K[k] !== v) { K[k] = v; v ? await g.page.keyboard.down(k) : await g.page.keyboard.up(k); } };
  const off = async () => { for (const k in K) await set(k, false); };
  const N = o.N || 8; // צעדים בין החלטות (כל קריאה לדף מציירת פריים — ב-SwiftShader זה היקר)
  if (pts.length < 2) pts = [pts[0], pts[0]];
  let i = 1, ticks = 0, stuck = 0, rev = 0, s = null, why = 'max';
  const k0 = o.key0 ?? null;
  while (ticks < (o.max || 60 * 120)) {
    s = await g.ev((N) => window.__q.drv(N), N);
    ticks += N;
    if (!s.vid) { why = 'novehicle'; break; }
    if (o.until && o.until(s)) { why = 'until'; break; }
    if (k0 != null && s.key !== k0) { why = 'step'; break; }
    while (i < pts.length - 1 && Math.hypot(pts[i][0] - s.x, pts[i][1] - s.z) < 7 + Math.abs(s.spd) * 0.5) i++;
    const [tx, tz] = pts[i];
    const endD = Math.hypot(pts[pts.length - 1][0] - s.x, pts[pts.length - 1][1] - s.z);
    if (i === pts.length - 1 && endD < (o.stop || 5) && Math.abs(s.spd) < 1.5) { why = 'end'; break; }
    const err = wrap(Math.atan2(tx - s.x, -(tz - s.z)) - s.h);
    let v = o.speed || 13;
    if (Math.abs(err) > 0.6) v = Math.min(v, 6);
    v = Math.min(v, 2 + Math.sqrt(Math.max(0, endD - (o.stop || 5))) * 2);
    if (i === pts.length - 1 && endD < (o.stop || 5)) v = 0;
    if (Math.abs(s.spd) < 0.6 && v > 0) stuck += N; else stuck = Math.max(0, stuck - N);
    if (stuck > 150 && !rev) { rev = 80; stuck = 0; }
    if (rev > 0) {
      rev -= N;
      await set('KeyW', false); await set('KeyS', true); await set(err > 0 ? 'KeyA' : 'KeyD', true); await set(err > 0 ? 'KeyD' : 'KeyA', false);
    } else {
      await set('KeyS', v === 0 ? s.spd > 0.3 : s.spd > v + 2);
      await set('KeyW', s.spd < v);
      await set('KeyA', err < -0.05); await set('KeyD', err > 0.05);
    }
  }
  await off();
  return { why, s, ticks };
}
// נוסעים לכיוון היעד במשך secs שניות (מראה שהרכב זז על הכביש אחרי "נסה שוב")
async function driveAWhile(g, to, secs = 20) {
  const p = await g.pose();
  const pts = roadPath({ x: p.x, z: p.z }, to);
  const r = await driveKeys(g, pts, { max: secs * 60, speed: 12 });
  const p2 = await g.pose();
  return { moved: Math.round(Math.hypot(p2.x - p.x, p2.z - p.z)), why: r.why, dmg: p2.dmg, road: p2.road };
}
// מגיעים ליעד: טלפורט 60 מ' לפני (על הכביש), ומשם במקלדת עד שהמשימה מתקדמת
async function arrive(g, o = {}) {
  const a = await g.active();
  if (!a || !a.target) return { why: 'notarget' };
  const p = await g.pose();
  const tg = a.target;
  const pre = roadBefore(tg, { x: p.x, z: p.z }, o.before ?? 50);
  await put(g, pre);
  const key0 = await g.ev(() => window.__q.key());
  const pts = roadPath(pre, tg);
  let r = await driveKeys(g, pts, { key0, speed: o.speed || 9, stop: Math.min(5, (tg.radius || 10) * 0.4), max: 60 * 40 });
  if (r.why !== 'step' && r.why !== 'novehicle') {
    // לא הגיע (מכשול / שוליים): עוד ניסיון מ-15 מ' (חילוץ, כמו שחקן שמסתובב)
    await put(g, { ...roadBefore(tg, { x: p.x, z: p.z }, 15), settle: 30 });
    r = await driveKeys(g, [[tg.x, tg.z]], { key0, speed: 4, stop: 3, max: 60 * 15 });
    r.why += '+חילוץ';
  }
  await g.step(30);
  return r;
}

// ---------- גרימת כישלון ----------
// מים: הכיוון הקרוב שבו יש מים, טלפורט 35 מ' לפני השפה, W עד שהרכב במים
async function driveIntoWater(g, near) {
  const wp = await g.ev((near) => window.__q.waterRun(near), near || null);
  if (!wp) return null;
  await put(g, wp.from);
  await g.page.keyboard.down('KeyW');
  let wet = false;
  for (let k = 0; k < 60; k++) { await g.step(6); const i = await g.info(); if (i.wet) { wet = true; break; } }
  await g.step(30);
  await g.page.keyboard.up('KeyW');
  return { ...wp, wet };
}
// ריסוק בקיר: מקדם נזק 5, נוסעים במקלדת אל בניין גדול מכמה צדדים עד שהמשימה נכשלת / הרכב "תוקן"
async function crashIntoWall(g, o = {}) {
  await g.ev((k) => { const q = window.__q; q.V.setDamageMul(q.P.vehicle(), k); }, o.mul || 5);
  const box = await g.ev(() => window.__q.bigBox());
  if (!box) return { rounds: 0 };
  let rounds = 0, peak = 0;
  for (let r = 0; r < (o.rounds || 12); r++) {
    rounds++;
    const okk = await g.ev(([b, r]) => { const q = window.__q, vid = q.P.vehicle(); if (!vid) return false; const side = r % 4, dx = [1, 0, -1, 0][side], dz = [0, 1, 0, -1][side];
      q.V.teleport(vid, { x: b.cx + dx * (b.hx + 30), z: b.cz + dz * (b.hz + 30), heading: Math.atan2(-dx, dz) }); q.T.step(30); return true; }, [box, r]);
    if (!okk) break;
    await g.page.keyboard.down('KeyW');
    let mx = 0;
    for (let k = 0; k < 60; k++) { const s = await g.ev(() => window.__q.drv(6)); mx = Math.max(mx, Math.abs(s.spd)); if (mx > 5 && Math.abs(s.spd) < 1) break; }
    await g.page.keyboard.up('KeyW');
    peak = Math.max(peak, mx);
    await g.step(60);
    const i = await g.info();
    if (o.until && (await o.until(i))) break;
    if (!i.a || i.choice) break;
  }
  await g.ev(() => { const q = window.__q, vid = q.P.vehicle(); if (vid) q.V.setDamageMul(vid, 1); });
  return { rounds, peak: Math.round(peak * 3.6) };
}
// מחכים לכישלון (או לסוף המשימה) — עד max צעדים
async function waitFail(g, since, max = 60 * 300, chunk = 120) {
  for (let n = 0; n < max; n += chunk) {
    const e = (await g.evs(since, 'mission:(failed|completed)'))[0];
    if (e) return e;
    await g.step(chunk);
  }
  return null;
}
// ההודעה: התראת הכישלון (toast), שורות ה-fail של המשימה, וחלון "לנסות שוב?"
async function failMessage(g, id, recN, reason) {
  await g.step(60 * 8); // השורות מתנגנות (תור)
  const rec = await g.rec(recN);
  const toast = rec.find((r) => r.k === 'toast' && /נכשלה/.test(r.text));
  const lines = new Set(rec.filter((r) => (r.k === 'say' || r.k === 'phone') && r.id).map((r) => r.id));
  const want = FAIL_IDS[id] || [];
  const choice = rec.find((r) => r.k === 'choice' && r.id === 'missions:retry');
  const res = { toast: toast && toast.text, lines: want.filter((x) => lines.has(x)), want, choice: choice && choice.text };
  const reasonOk = !reason || (toast && toast.text.includes(reason));
  return { ...res, ok: !!toast && reasonOk && res.lines.length === want.length && !!choice };
}
// "נסה שוב" — how: 'key1' | 'enter' | 'G' | 'click'
async function retry(g, how) {
  if (how === 'key1') await g.tap('Digit1');
  else if (how === 'enter') await g.tap('Enter');
  else if (how === 'G') await g.tap('KeyG');
  else if (how === 'click') {
    await g.page.setViewportSize(BIG); await g.ev(() => window.__TC3D.render());
    const b = g.page.locator('.choice.on').getByText('נסה שוב');
    await b.click({ timeout: 3000 }).catch(() => {});
    await g.page.setViewportSize(SMALL);
  }
  await g.step(150);
  return g.active();
}
// בדיקת המקום אחרי "נסה שוב": על הנתיב, לא במים, לא מתחת לגשר, נזק 0, המצלמה לא בתוך בניין
async function checkPlace(g, label, o = {}) {
  await g.step(30);
  const p = await g.pose();
  const cam = await g.ev(() => { window.__TC3D.render(); return window.__q.cam(); });
  const r = p.road || {};
  const under = p.roadY != null && p.y < p.roadY - 1.5;
  const where = `(${p.x},${p.z}) ${r.name || r.cls || '?'} d=${r.d}/${r.half} align=${r.align}° lat=${r.lat} y=${p.y}${p.roadY != null ? '/' + p.roadY : ''} נזק=${p.dmg}% מצלמה: ${cam ? (cam.inside ? 'בתוך בניין!' : 'פנויה') + ' ' + cam.toCar + 'מ\'' : '?'}`;
  const checks = {
    vehicle: !!p.vid || o.foot,
    dmg: o.foot || p.dmg === 0,
    road: !!r.onRoad,
    dir: r.align == null || r.align <= 35 || r.align >= 145 ? (r.align <= 35 ? r.lat > 0 : true) : false,
    water: !p.water,
    under: !under,
    cam: cam && !cam.inside && cam.toCar != null && cam.toCar < 16,
  };
  const bad = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  ok(`${label}: מקום הגיוני אחרי "נסה שוב"`, !bad.length, where + (bad.length ? ' ✗' + bad.join(',') : ''));
  await g.shot(`${curCase}_${label}`.replace(/[^\w.-]+/g, '_'));
  return { p, cam, where, ok: !bad.length, bad };
}
// מסיימים את המשימה מכאן: לכל שלב — נכנסים לרכב הנדרש, מגיעים ליעד (טלפורט קרוב + מקלדת), מחכים לשיחות
async function finishMission(g, id, o = {}) {
  const since = await g.seq();
  for (let k = 0; k < 30; k++) {
    const done = (await g.evs(since, 'mission:(completed|failed)')).find((e) => e.p.id === id);
    if (done) return done.type === 'mission:completed';
    const a = await g.active();
    if (!a) { await g.step(60); continue; }
    if (a.intro || a.type === 'talk') { await g.step(300); continue; }
    if (a.needVid) { await enterCar(g, a.needVid); continue; }
    if (a.need === 'vehicle') {
      const vid = await g.ev(() => { const q = window.__q, p = q.P.position(); return q.V.nearest(p.x, p.z, 60, (v) => v.driver !== 'ai' && v.kind !== 'boat'); });
      if (vid) { await enterCar(g, vid); continue; }
    }
    if (a.target) { await arrive(g, o); await g.step(60); continue; }
    await g.step(300);
  }
  return false;
}

// ---------- המקרים ----------
const CASES = [];
const C = (id, name, run) => CASES.push({ id, name, run });

// === m03: הזמן נגמר → הודעה + "איחרת…" → נסה שוב (1) → המקום → מסיימים ===
C('m03-time', 'm03 — הזמן נגמר, נסה שוב במקש 1, ומסיימים', async (g) => {
  await complete(g, ['m01', 'm02']);
  await g.step(60 * 25);
  // כמו שחקן: m03 מגיעה בטלפון — G כדי לענות
  await g.tap('KeyG'); await g.step(60);
  let a = await g.active();
  ok('G עונה לשיחה ומתחיל את m03', a && a.id === 'm03', a ? a.objective : 'אין משימה');
  // איסוף בשוק (קיצור: טלפורט ליד השוק, ומשם במקלדת)
  await arrive(g, { before: 30 });
  a = await g.active();
  ok('השלט נאסף — הטיימר רץ', a && a.phase === 'drop' && a.timeLeft > 200, a && `${a.phase} ${a.timeLeft}`);
  const s0 = await g.seq(), r0 = await g.recN();
  // מחכים — לא מגיעים לקניון
  const e = await waitFail(g, s0, 60 * 260, 600);
  ok('אחרי 4 דק\' — המשימה נכשלת "נגמר הזמן"', e && e.type === 'mission:failed' && e.p.code === 'time', e && JSON.stringify(e.p));
  const m = await failMessage(g, 'm03', r0, 'נגמר הזמן');
  ok('ההודעה: "נכשלה: נגמר הזמן", השורה m03.07 של ריבי, וחלון "לנסות שוב?"', m.ok, `${m.toast} · ${m.lines.join(',')}/${m.want.join(',')} · ${m.choice}`);
  a = await retry(g, 'key1');
  ok('מקש 1 → המשימה מתחילה מחדש (השלב של המשלוח)', a && a.id === 'm03' && a.stepId === 'm03.s1', a && `${a.stepId} ${a.phase}`);
  const pl = await checkPlace(g, 'm03-time');
  const far = await g.ev(() => { const q = window.__q, a = q.M.active(), p = q.P.position(); return Math.round(Math.hypot(a.target.x - p.x, a.target.z - p.z)); });
  note(`אחרי "נסה שוב" — ${far} מ' מהשוק (נקודת הביקורת = המקום שבו ענינו לשיחה)`);
  const dr = await driveAWhile(g, (await g.active()).target, 15);
  ok('נוסעים במקלדת אחרי "נסה שוב"', dr.moved > 40, `${dr.moved} מ' ב-15 שנ', נזק ${dr.dmg}%`);
  const fin = await finishMission(g, 'm03');
  ok('אפשר לסיים את m03 אחרי "נסה שוב"', fin);
  matrix.push({ mission: 'm03', way: 'הזמן נגמר', msg: m.ok, retry: !!(a && a.id === 'm03'), where: pl.where, finish: fin });
});

// === m03: ברגל כשהזמן נגמר — המשימה לא נכשלת עד שנכנסים לרכב ===
C('m03-foot', 'm03 — יוצאים מהרכב (F) באמצע המשלוח, והזמן נגמר בזמן שהולכים ברגל', async (g) => {
  await complete(g, ['m01', 'm02']);
  await forceStart(g, 'm03');
  await arrive(g, { before: 30 });
  await exitCar(g);
  let a = await g.active();
  ok('ברגל: המטרה "היכנס לרכב (F)" והטיימר ממשיך', a && a.need === 'vehicle' && /היכנס לרכב/.test(a.objective), a && `${a.objective} · ${a.timeLeft}`);
  // הולכים ברגל 300 מ' (הזמן עובר)
  const p = await g.pose();
  for (let k = 1; k <= 6; k++) { await g.step(10 * 60); await put(g, { x: p.x - k * 50, z: p.z, settle: 5 }); }
  const s0 = await g.seq();
  await g.step(60 * 200);
  a = await g.active();
  const e = (await g.evs(s0, 'mission:failed'))[0];
  ok('הזמן נגמר בזמן שיוסף ברגל — המשימה נכשלת', !!e || !a, a ? `עדיין פעילה: "${a.objective}" · נשאר ${a.timeLeft} שנ'` : 'נכשלה');
  const back = await g.ev(() => { const q = window.__q, p = q.P.position(); return q.V.nearest(p.x, p.z, 400, (v) => v.driver !== 'ai'); });
  if (back) await enterCar(g, back);
  await g.step(120);
  const e2 = (await g.evs(s0, 'mission:failed'))[0];
  note(`חזרה לרכב: ${e2 ? 'נכשלה מיד ("' + e2.p.reason + '")' : 'לא נכשלה'}`);
  matrix.push({ mission: 'm03', way: 'יציאה מהרכב (הזמן נגמר ברגל)', msg: !!e, retry: null, where: e2 ? 'נכשלה רק כשנכנסו לרכב' : '-', finish: null });
});

// === m04: ריסוק הגרר → "הרכב הושבת" → נסה שוב ב-G → גרר חדש, הניידת → מסיימים ===
C('m04-wreck', 'm04 — הגרר מתרסק בקיר (נזק ×5), נסה שוב ב-G, ומסיימים', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1); // "סע אל הניידת" — בגרר
  await enterNeeded(g);
  let a = await g.active();
  ok('בגרר, בדרך לניידת', a && a.stepId === 'm04.s2' && !a.need, a && a.objective);
  await arrive(g); // אל הניידת
  a = await g.active();
  if (a && a.stepId === 'm04.s3' && a.phase === 'pickup') await arrive(g, { before: 30, speed: 5 });
  a = await g.active();
  ok('הניידת מחוברת לגרר', a && a.stepId === 'm04.s3' && a.phase === 'drop', a && `${a.stepId}/${a.phase} ${a.objective}`);
  const s0 = await g.seq(), r0 = await g.recN();
  const cr = await crashIntoWall(g);
  const e = (await g.evs(s0, 'mission:failed'))[0];
  ok('ריסוק → "הרכב הושבת"', e && /wrecked|damage/.test(e.p.code), e ? `${e.p.code} "${e.p.reason}" אחרי ${cr.rounds} מכות (שיא ${cr.peak} קמ"ש)` : `לא נכשלה (${cr.rounds} מכות)`);
  const m = await failMessage(g, 'm04', r0);
  ok('ההודעה + השורה m04.16 של מרדכי + "לנסות שוב?"', m.ok, `${m.toast} · ${m.lines.join(',')} · ${m.choice}`);
  a = await retry(g, 'G');
  ok('G → נסה שוב (שלב הגרירה)', a && a.id === 'm04' && a.stepId === 'm04.s3', a && `${a.stepId} ${a.objective}`);
  const n = await g.ev(() => { const q = window.__q; return { tows: q.V.list().filter((v) => v.type === 'tow' && v.driver !== 'ai').length, act: q.M.active() && q.M.active().id }; });
  note(`גררים של השחקן בעולם: ${n.tows}`);
  await enterNeeded(g);
  const pl = await checkPlace(g, 'm04-wreck');
  const fin = await finishMission(g, 'm04', { speed: 7 });
  ok('אפשר לסיים את m04 אחרי "נסה שוב"', fin);
  matrix.push({ mission: 'm04', way: 'רכב המשימה נהרס', msg: m.ok, retry: !!(a && a.id === 'm04'), where: pl.where, finish: fin });
});

// === m04: נפילה לנהר עם הניידת → "הרכב הושבת" → Enter על "נסה שוב" ===
C('m04-water', 'm04 — הגרר נכנס לנהר, נסה שוב ב-Enter', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await enterNeeded(g);
  await arrive(g);
  let a = await g.active();
  if (a && a.phase === 'pickup') await arrive(g, { before: 30, speed: 5 });
  await mustTow(g);
  const s0 = await g.seq(), r0 = await g.recN();
  const w = await driveIntoWater(g, { x: 1429, z: 2211 });
  ok('הגרר במים', w && w.wet, w && JSON.stringify(w.water));
  const e = await waitFail(g, s0, 60 * 30, 60);
  ok('במים → "הרכב הושבת"', e && e.p.code === 'wrecked', e && JSON.stringify(e.p));
  const m = await failMessage(g, 'm04', r0, 'הרכב הושבת');
  ok('ההודעה + m04.16 + "לנסות שוב?"', m.ok, `${m.toast} · ${m.lines.join(',')} · ${m.choice}`);
  a = await retry(g, 'enter');
  ok('Enter → נסה שוב', a && a.id === 'm04', a && `${a.stepId} ${a.objective}`);
  await enterNeeded(g);
  const pl = await checkPlace(g, 'm04-water');
  const fin = await finishMission(g, 'm04', { speed: 7 });
  ok('אפשר לסיים את m04 אחרי "נסה שוב"', fin);
  matrix.push({ mission: 'm04', way: 'נפילה למים', msg: m.ok, retry: !!(a && a.id === 'm04'), where: pl.where, finish: fin });
});

// === m04: יוצאים מהגרר, הולכים רחוק → גרר חדש "מחכה לך כאן" — והניידת? ===
C('m04-leave', 'm04 — יוצאים מהגרר עם הניידת מחוברת, הולכים 800 מ\' ברגל', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await enterNeeded(g);
  await arrive(g);
  let a = await g.active();
  if (a && a.phase === 'pickup') await arrive(g, { before: 30, speed: 5 });
  await mustTow(g);
  a = await g.active();
  const van = await g.ev(() => window.__q.towed());
  ok('הניידת מחוברת', a && a.phase === 'drop' && van, van && JSON.stringify(van));
  await exitCar(g);
  a = await g.active();
  ok('ברגל: "היכנס לגרר (F)"', a && /היכנס לגרר/.test(a.objective), a && a.objective);
  const p0 = await g.pose();
  for (let d = 100; d <= 800; d += 100) { await g.step(20 * 60); await put(g, { x: p0.x - d, z: p0.z, settle: 5 }); }
  await g.step(180);
  const st = await g.ev(() => { const q = window.__q, a = q.M.active(); return { a: a && a.objective, need: a && a.needVid, tows: q.V.list().filter((v) => v.type === 'tow' && v.driver !== 'ai').map((v) => v.id) }; });
  note(`אחרי 800 מ': ${JSON.stringify(st)}`);
  const s0 = await g.seq();
  await enterNeeded(g);
  const fin = await finishMission(g, 'm04', { speed: 7 });
  const vanAfter = await g.ev((v) => { const q = window.__q; const x = v && q.V.get(v.vid); return x ? { x: Math.round(x.x), z: Math.round(x.z) } : null; }, van);
  const done = (await g.evs(s0, 'mission:completed'))[0];
  ok('אי אפשר "לגרור" למוסך בלי הניידת', !done, done ? `m04 הושלמה — הניידת נשארה ב-${vanAfter ? vanAfter.x + ',' + vanAfter.z : '(נמחקה)'}; הגרר הישן נשאר ב-${JSON.stringify(st.tows)}` : 'לא הושלמה');
  matrix.push({ mission: 'm04', way: 'יציאה מהרכב + התרחקות', msg: null, retry: null, where: 'גרר חדש ליד יוסף, הניידת נשארת', finish: !!done });
});

// === m04: משטרה — פגיעה בניידת משטרה, עוצרים → "נתפסת" ===
C('m04-busted', 'm04 — "נתפסת" באמצע הגרירה; 1 מיד (בזמן המסך הכהה)', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await enterNeeded(g);
  await arrive(g);
  let a = await g.active();
  if (a && a.phase === 'pickup') await arrive(g, { before: 30, speed: 5 });
  await mustTow(g);
  const s0 = await g.seq(), r0 = await g.recN();
  const b = await g.ev(() => window.__q.getBusted());
  note(`משטרה: ${JSON.stringify(b)}`);
  const ub = await g.ev(() => window.__q.untilBusted());
  const e = ub.e ? { p: ub.e } : null;
  ok('עומדים — הניידות מגיעות: נתפסת', !!e, e ? `${JSON.stringify(e.p)} אחרי ${Math.round(ub.ticks / 60)} שנ' · מסך כהה=${ub.releasing}` : JSON.stringify(ub));
  const f = (await g.evs(s0, 'mission:failed'))[0];
  ok('המשימה נכשלת "נתפסת"', f && f.p.code === 'busted', f && JSON.stringify(f.p));
  const i0 = await g.info();
  note(`מיד אחרי: ${JSON.stringify(i0)}`);
  // 1 מיד — עוד לפני שהמשטרה מעבירה את יוסף
  a = await retry(g, 'key1');
  await g.step(180);
  a = await g.active();
  const p = await g.pose();
  const hq = await g.ev(() => { const h = window.__q.W.poi('police_hq'); return h && { x: h.x, z: h.z }; });
  const dHq = hq ? Math.round(Math.hypot(p.x - hq.x, p.z - hq.z)) : -1;
  ok('1 מיד אחרי "נתפסת" → נסה שוב, וליד נקודת הביקורת (לא בתחנת המשטרה)', a && a.id === 'm04' && dHq > 300, `${a ? a.stepId + ' "' + a.objective + '"' : 'אין משימה'} · ${dHq} מ' מהמשטרה`);
  const m = await failMessage(g, 'm04', r0, 'נתפסת');
  note(`הודעה: ${m.toast} · ${m.lines.join(',')} · ${m.choice}`);
  await enterNeeded(g);
  const pl = await checkPlace(g, 'm04-busted');
  matrix.push({ mission: 'm04', way: 'נתפסת (1 מיד)', msg: m.ok, retry: !!(a && a.id === 'm04'), where: `${dHq} מ' מהמשטרה; ${pl.where}`, finish: null });
});

C('m04-busted-wait', 'm04 — "נתפסת" ומחכים: איפה יוסף, ואפשר לנסות שוב?', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await enterNeeded(g);
  await arrive(g);
  let a = await g.active();
  if (a && a.phase === 'pickup') await arrive(g, { before: 30, speed: 5 });
  await mustTow(g);
  const s0 = await g.seq(), r0 = await g.recN();
  await g.ev(() => window.__q.getBusted());
  const ub = await g.ev(() => window.__q.untilBusted());
  ok('עומדים — נתפסת', !!ub.e, JSON.stringify(ub.e || ub));
  await g.step(60 * 4);
  const i = await g.info();
  const hq = await g.ev(() => { const h = window.__q.W.poi('police_hq'); return h && { x: h.x, z: h.z }; });
  const p = await g.pose();
  note(`4 שנ' אחרי: ${Math.round(Math.hypot(p.x - hq.x, p.z - hq.z))} מ' מהמשטרה · חלון: ${i.choice || 'סגור'} · retry=${i.retry}`);
  const m = await failMessage(g, 'm04', r0, 'נתפסת');
  ok('ההודעה "נכשלה: נתפסת" + m04.16 + "לנסות שוב?"', m.ok, `${m.toast} · ${m.lines.join(',')} · ${m.choice}`);
  ok('אחרי ההעברה לתחנה — "לנסות שוב?" עדיין זמין', !!i.choice || !!i.retry, `חלון: ${i.choice ? 'פתוח' : 'סגור'}, retry=${i.retry}`);
  // כמו שחקן: G
  a = await retry(g, 'G');
  if (!a) {
    // הסמן/השיחה: m04 בלי "at" — שוב G (זמינה כשיחה)
    await g.step(60 * 2); await g.tap('KeyG'); await g.step(120); a = await g.active();
    note(`G נוסף (מהשיחה): ${a ? a.stepId + ' "' + a.objective + '"' : 'כלום'}`);
  }
  ok('אפשר לחזור ל-m04 (G)', a && a.id === 'm04', a && `${a.stepId} ${a.objective}`);
  let pl = { where: '-' };
  if (a) { await enterNeeded(g); pl = await checkPlace(g, 'm04-busted-wait'); }
  const fin = a ? await finishMission(g, 'm04', { speed: 7 }) : false;
  ok('אפשר לסיים את m04', fin);
  matrix.push({ mission: 'm04', way: 'נתפסת (מחכים)', msg: m.ok, retry: !!(a && a.id === 'm04'), where: pl.where, finish: fin });
});

// === m04: הניידת נפגעת יותר מ-40% → "המטען נפגע" ===
C('m04-damage', 'm04 — הניידת הנגררת נפגעת (מכות), נסה שוב בעכבר', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await enterNeeded(g);
  await arrive(g);
  let a = await g.active();
  if (a && a.phase === 'pickup') await arrive(g, { before: 30, speed: 5 });
  await mustTow(g);
  const s0 = await g.seq(), r0 = await g.recN();
  // מכות קלות בקיר (מקדם נזק 1 לגרר) — הנזק לניידת נספר מכל מכה
  const cr = await crashIntoWall(g, { mul: 0.3, rounds: 16 });
  const e = (await g.evs(s0, 'mission:failed'))[0];
  ok('מכות → "המטען נפגע"', e && e.p.code === 'damage', e ? `${e.p.code} "${e.p.reason}" אחרי ${cr.rounds} מכות` : `לא נכשלה (${cr.rounds})`);
  const m = await failMessage(g, 'm04', r0);
  ok('ההודעה + m04.16 + "לנסות שוב?"', m.ok, `${m.toast} · ${m.lines.join(',')} · ${m.choice}`);
  await g.step(60);
  a = await retry(g, 'click');
  ok('לחיצה בעכבר על "נסה שוב"', a && a.id === 'm04', a && `${a.stepId} ${a.objective}`);
  await enterNeeded(g);
  const pl = await checkPlace(g, 'm04-damage');
  matrix.push({ mission: 'm04', way: 'המטען (הניידת) נפגע', msg: m.ok, retry: !!(a && a.id === 'm04'), where: pl.where, finish: null });
});

// === m05: הזמן נגמר בכל אחת משלוש העבודות; נסה שוב → המקום → מסיימים ===
for (const [k, st] of [[1, 's2'], [2, 's3'], [3, 's4']]) {
  C(`m05-time-${st}`, `m05.${st} — הזמן נגמר, נסה שוב (1)`, async (g) => {
    await complete(g, ['m01', 'm02', 'm03', 'm04']);
    // מתחילים משלב הקודם (כדי שנקודת הביקורת תהיה במקום אמיתי: היעד של העבודה הקודמת)
    let a = await forceStart(g, 'm05', k);
    a = await g.active();
    ok(`m05 בשלב ${st}`, a && a.stepId === 'm05.' + st, a && a.objective);
    await arrive(g, { before: 30, speed: 5 }); // איסוף
    a = await g.active();
    ok('נאסף — הטיימר רץ', a && a.phase === 'drop', a && `${a.phase} ${a.timeLeft}`);
    const s0 = await g.seq(), r0 = await g.recN();
    const e = await waitFail(g, s0, 60 * 300, 600);
    ok('הזמן נגמר → נכשלה "נגמר הזמן"', e && e.type === 'mission:failed' && e.p.code === 'time', e && JSON.stringify(e.p));
    const m = await failMessage(g, 'm05', r0, 'נגמר הזמן');
    ok('ההודעה + m05.14 של ריבי + "לנסות שוב?"', m.ok, `${m.toast} · ${m.lines.join(',')} · ${m.choice}`);
    a = await retry(g, 'key1');
    ok(`1 → נסה שוב מ-${st} (לא מההתחלה)`, a && a.stepId === 'm05.' + st, a && `${a.stepId} ${a.objective}`);
    const pl = await checkPlace(g, `m05-time-${st}`);
    const fin = await finishMission(g, 'm05', { speed: 8 });
    ok('אפשר לסיים את m05 אחרי "נסה שוב"', fin);
    matrix.push({ mission: 'm05.' + st, way: 'הזמן נגמר', msg: m.ok, retry: !!(a && a.stepId === 'm05.' + st), where: pl.where, finish: fin });
  });
}

// === m05.s2: העוגה (עדין) — מכות → "המטען נפגע" ===
C('m05-cake', 'm05.s2 — העוגה נפגעת, נסה שוב, וכישלון נוסף מיד ("נסה שוב" פעמיים)', async (g) => {
  await complete(g, ['m01', 'm02', 'm03', 'm04']);
  await forceStart(g, 'm05', 1);
  await arrive(g, { before: 30, speed: 5 });
  let a = await g.active();
  ok('העוגה נאספה', a && a.stepId === 'm05.s2' && a.phase === 'drop', a && a.objective);
  for (let round = 1; round <= 2; round++) {
    if (round === 2) { await arrive(g, { before: 30, speed: 5 }); a = await g.active(); }
    const s0 = await g.seq(), r0 = await g.recN();
    const cr = await crashIntoWall(g, { mul: 0.2, rounds: 10 });
    const e = (await g.evs(s0, 'mission:failed'))[0];
    ok(`סבב ${round}: מכות → "המטען נפגע"`, e && e.p.code === 'damage', e ? `"${e.p.reason}" אחרי ${cr.rounds} מכות` : 'לא נכשלה');
    const m = await failMessage(g, 'm05', r0, 'המטען נפגע');
    ok(`סבב ${round}: ההודעה + m05.14 + "לנסות שוב?"`, m.ok, `${m.toast} · ${m.lines.join(',')}`);
    a = await retry(g, 'key1');
    ok(`סבב ${round}: נסה שוב → m05.s2`, a && a.stepId === 'm05.s2', a && a.objective);
    const vs = await g.ev(() => window.__q.myCars());
    note(`רכבים של השחקן: ${vs.length} · ${vs.join(' ')}`);
    const pl = await checkPlace(g, `m05-cake-${round}`);
    if (round === 2) matrix.push({ mission: 'm05.s2', way: 'מטען עדין נפגע (×2 ברצף)', msg: m.ok, retry: !!a, where: pl.where, finish: null });
  }
});

// === m05.s4: הנוסע — יוצאים מהרכב באמצע ===
C('m05-passenger', 'm05.s4 — יוצאים מהמונית עם הנוסע, הולכים, חוזרים', async (g) => {
  await complete(g, ['m01', 'm02', 'm03', 'm04']);
  await forceStart(g, 'm05', 3);
  await arrive(g, { before: 30, speed: 4 });
  let a = await g.active();
  ok('הנוסע עלה', a && a.stepId === 'm05.s4' && a.phase === 'drop', a && a.objective);
  const car = await g.ev(() => window.__q.P.vehicle());
  await exitCar(g);
  a = await g.active();
  ok('ברגל: "היכנס לרכב (F)"', a && /היכנס לרכב/.test(a.objective), a && `${a.objective} · ${a.timeLeft}`);
  // רכב אחר (לא הרכב שבו הנוסע ישב)
  const other = await g.ev((car) => { const q = window.__q, p = q.P.position(); const vid = q.V.spawn('sedan', { x: p.x + 12, z: p.z, heading: 0 }, { driver: 'none' }); q.T.step(30); return vid; }, car);
  await enterCar(g, other);
  a = await g.active();
  note(`ברכב אחר (${other}): "${a && a.objective}" — הנוסע "עבר" איתנו? המשימה ממשיכה: ${a && a.phase}`);
  ok('ברכב אחר — המשימה לא ממשיכה כאילו הנוסע איתנו', !(a && a.phase === 'drop' && !a.need), a && `${a.phase} ${a.objective}`);
  const fin = await finishMission(g, 'm05', { speed: 8 });
  note(`סיום: ${fin}`);
  matrix.push({ mission: 'm05.s4', way: 'יציאה מהרכב (נוסע)', msg: true, retry: null, where: '-', finish: fin });
});

// === הדרכה (m01–m03): ריסוק ומים — תיקון/חילוץ, לא כישלון ===
C('tutorial', 'm01/m02/m03 — ריסוק ונפילה לנהר בהדרכה (תיקון/חילוץ, לא כישלון)', async (g) => {
  for (const [id, from, pre] of [['m01', 2, []], ['m02', 0, ['m01']], ['m03', 0, ['m01', 'm02']]]) {
    await complete(g, pre);
    let a = await forceStart(g, id, from);
    if (id === 'm03') { await arrive(g, { before: 30 }); a = await g.active(); }
    await enterNeeded(g);
    a = await g.active();
    const s0 = await g.seq(), r0 = await g.recN();
    const cr = await crashIntoWall(g, { rounds: 8, until: async () => { const rec = await g.rec(r0); return rec.some((r) => r.k === 'toast' && /תוקן/.test(r.text)); } });
    let rec = await g.rec(r0);
    let f = (await g.evs(s0, 'mission:failed'))[0];
    const fixed = rec.find((r) => r.k === 'toast' && /תוקן/.test(r.text));
    ok(`${id}: ריסוק → "תוקן", לא כישלון`, !f && !!fixed, `${fixed ? fixed.text : 'אין הודעת תיקון'} · ${cr.rounds} מכות · ${f ? 'נכשלה!' : 'פעילה'}`);
    const s1 = await g.seq(), r1 = await g.recN();
    const w = await driveIntoWater(g, { x: 1429, z: 2211 });
    await g.step(60 * 4);
    rec = await g.rec(r1);
    f = (await g.evs(s1, 'mission:failed'))[0];
    const res = rec.find((r) => r.k === 'toast' && /חילצנו/.test(r.text));
    ok(`${id}: נהר → "חילצנו", לא כישלון`, !f && !!res, `${res ? res.text : 'אין חילוץ'} · ${w && w.wet ? 'נכנס למים' : 'לא נכנס'} · ${f ? 'נכשלה! ' + f.p.reason : 'פעילה'}`);
    const pl = await checkPlace(g, `tutorial-${id}-rescue`);
    a = await g.active();
    const fin = id === 'm02' ? null : await finishMission(g, id, { speed: 9 });
    if (fin !== null) ok(`${id}: אפשר לסיים אחרי ריסוק+נהר`, fin);
    matrix.push({ mission: id, way: 'ריסוק + מים (הדרכה)', msg: !!fixed && !!res, retry: null, where: pl.where, finish: fin });
    // ניקוי לסבב הבא
    await g.ev(() => { const M = window.__q.M; if (M.active()) M.complete(); window.__TC3D.step(60); });
  }
});

// === הדרכה: משטרה כבויה; ונשארת כבויה אחרי שנכשלים ומוותרים? ===
C('tutorial-police', 'm01–m03 — המשטרה כבויה בהדרכה, וחוזרת אחריה', async (g) => {
  await complete(g, ['m01', 'm02']);
  await forceStart(g, 'm03');
  const p1 = await g.ev(() => window.__TC3D.state().police.enabled);
  ok('בזמן m03 — המשטרה כבויה', p1 === false, String(p1));
  // m03 נכשלת (הזמן) ו"לא עכשיו"
  await arrive(g, { before: 30 });
  const s0 = await g.seq();
  await waitFail(g, s0, 60 * 260, 600);
  await g.step(60 * 3);
  await g.tap('Digit2'); await g.step(60);
  const p2 = await g.ev(() => window.__TC3D.state().police.enabled);
  const i = await g.info();
  ok('"לא עכשיו" — החלון נסגר', !i.choice, i.choice || 'סגור');
  note(`אחרי כישלון + "לא עכשיו" (נסיעה חופשית): משטרה ${p2 ? 'פעילה' : 'כבויה'}`);
  // G מהשיחה (m03 בלי סמן) — חוזרים מנקודת הביקורת
  await g.step(60 * 3);
  await g.tap('KeyG'); await g.step(90);
  const a = await g.active();
  ok('"לא עכשיו" ואחר כך G — המשימה חוזרת', a && a.id === 'm03', a && `${a.stepId} ${a.phase}`);
  matrix.push({ mission: 'm03', way: '"לא עכשיו" → G', msg: true, retry: !!(a && a.id === 'm03'), where: '-', finish: null });
});

// === לחיצות כפולות: G+G, Enter+Enter, 1+G באותו פריים ===
C('double', 'לחיצות כפולות על "נסה שוב" — לא נוצרים שני רכבים/שתי משימות', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await enterNeeded(g);
  for (const how of ['GG', 'EnterEnter', '1+G']) {
    const s0 = await g.seq();
    // כישלון מהיר: מים
    const w = await driveIntoWater(g, null);
    const e = await waitFail(g, s0, 60 * 20, 60);
    if (!e) { ok(`${how}: כישלון`, false, 'לא נכשלה'); continue; }
    await g.step(60);
    const before = await g.ev(() => window.__q.myCars());
    const s1 = await g.seq();
    if (how === 'GG') { await g.page.keyboard.press('KeyG'); await g.page.keyboard.press('KeyG'); await g.step(2); await g.page.keyboard.press('KeyG'); }
    else if (how === 'EnterEnter') { await g.page.keyboard.press('Enter'); await g.page.keyboard.press('Enter'); }
    else { await g.page.keyboard.down('Digit1'); await g.page.keyboard.down('KeyG'); await g.step(1); await g.page.keyboard.up('Digit1'); await g.page.keyboard.up('KeyG'); }
    await g.step(150);
    const starts = (await g.evs(s1, 'mission:started')).length;
    const after = await g.ev(() => window.__q.myCars());
    const a = await g.active();
    const i = await g.info();
    ok(`${how}: משימה אחת התחילה, בלי רכב כפול`, starts === 1 && a && a.id === 'm04' && after.length <= before.length + 1, `התחלות=${starts} · רכבים ${before.length}→${after.length} · ${a ? a.stepId : '-'} · מצב ${i.mode}`);
    await enterNeeded(g);
  }
});

// === חלון "לנסות שוב?": נסגר אחרי 20 שנ' / 150–400 מ', ולא בולע חצים בנסיעה (R5-03) ===
C('choice', 'חלון "לנסות שוב?" — נסגר לבד, וחצים לא נבלעים בנסיעה (R5-03)', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await enterNeeded(g);
  let s0 = await g.seq();
  await driveIntoWater(g, null);
  await waitFail(g, s0, 60 * 20, 60);
  await g.step(30);
  // חצים — הרכב במים; יוצאים ממנו? לא: בודקים על היבשה. מעבירים את הרכב לכביש (קיצור)
  const p = await g.ev(() => { const q = window.__q, a = q.T.api('world').poi('garage_turbo'); return { x: 1414, z: 2160 }; });
  const tgt = roadBefore({ x: 1200, z: 2160 }, { x: 1600, z: 2160 }, 100);
  await put(g, tgt);
  let i = await g.info();
  ok('החלון פתוח', !!i.choice, i.choice);
  await g.page.keyboard.down('ArrowUp'); for (let k = 0; k < 30; k++) await g.step(6); await g.page.keyboard.up('ArrowUp');
  i = await g.info();
  ok('↑ מאיץ גם כשהחלון פתוח', i.kmh > 20, `${i.kmh} קמ"ש · חלון ${i.choice ? 'פתוח' : 'נסגר'}`);
  await g.step(60 * 21);
  i = await g.info();
  ok('אחרי 20 שנ\' — החלון נסגר וההצעה בוטלה', !i.choice && !i.retry, `${i.choice || 'סגור'} · retry=${i.retry}`);
  // G אחרי שנסגר: m04 בלי סמן — זמינה כשיחה, ממשיכים מנקודת הביקורת
  await g.tap('KeyG'); await g.step(90);
  const a = await g.active();
  ok('G אחר כך — m04 חוזרת מנקודת הביקורת', a && a.id === 'm04' && a.stepId !== 'm04.s1', a && `${a.stepId} ${a.objective}`);
});

// === נטישת משימה: Esc → התפריט, והטלפון ===
C('abort', 'נטישת משימה — יש אפשרות בתפריט Esc או בטלפון?', async (g) => {
  await complete(g, ['m01', 'm02', 'm03']);
  await forceStart(g, 'm04', 1);
  await g.tap('Escape'); await g.step(30);
  await g.page.setViewportSize(BIG); await g.ev(() => window.__TC3D.render());
  const btns = await g.ev(() => [...document.querySelectorAll('.scr.on button, .scr.on .btn')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean));
  await g.page.screenshot({ path: path.join(OUT, 'abort_pause.png') });
  await g.page.setViewportSize(SMALL);
  ok('בתפריט Esc יש "נטוש משימה"', btns.some((t) => /נטוש|בטל משימה|הפסק משימה|עזוב/.test(t)), btns.join(' | '));
  await g.tap('Escape'); await g.step(30);
  await g.tap('KeyP'); await g.step(30);
  await g.page.setViewportSize(BIG); await g.ev(() => window.__TC3D.render());
  // אפליקציית הצוות
  await g.ev(() => { const b = [...document.querySelectorAll('.phone button, .phone [data-app], .ph-app')].find((e) => /צוות|team/.test(e.innerText + (e.dataset.app || ''))); if (b) b.click(); window.__TC3D.render(); });
  await g.step(10);
  const ph = await g.ev(() => { const p = document.querySelector('.phone'); return p ? p.innerText.replace(/\s+/g, ' ').slice(0, 300) : ''; });
  await g.page.screenshot({ path: path.join(OUT, 'abort_phone.png') });
  await g.page.setViewportSize(SMALL);
  ok('בטלפון יש "נטוש משימה"', /נטוש|בטל|הפסק|ויתור/.test(ph), ph.slice(0, 160));
  matrix.push({ mission: 'כולן', way: 'נטישת משימה', msg: false, retry: null, where: 'אין אפשרות בממשק', finish: null });
});

// ---------- הרצה ----------
async function main() {
  if (argv.includes('--list')) { for (const c of CASES) console.log(`${c.id.padEnd(18)} ${c.name}`); return 0; }
  const only = arg('case') ? arg('case').split(',') : null;
  fs.mkdirSync(OUT, { recursive: true });
  server = await serve(DIST, 0);
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  console.log(`פרק 1 — כישלונות ו"נסה שוב" · ${DIST}`);
  // בסדר של --case (אם ניתן), אחרת בסדר הרשימה
  const pick = (o) => CASES.filter((c) => c.id === o || (o.endsWith('*') && c.id.startsWith(o.slice(0, -1))));
  const run = only ? [...new Set(only.flatMap(pick))] : CASES;
  for (const c of run) {
    curCase = c.id;
    console.log(`\n— ${c.id}: ${c.name}`);
    const t0 = Date.now();
    let g = null;
    try {
      g = await game();
      await c.run(g);
      const se = await g.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
      ok('בלי שגיאות מערכת/קונסול', !se.length && !g.errors.length, [...se, ...g.errors].slice(0, 3).join(' | '));
    } catch (e) {
      ok('בלי חריגה בתסריט', false, (e.stack || e.message).split('\n').slice(0, 3).join(' ⟵ '));
    }
    if (g) await g.close().catch(() => {});
    console.log(`  (${((Date.now() - t0) / 1000).toFixed(0)} שנ')`);
  }
  await browser.close();
  await server.close();
  if (matrix.length) {
    console.log('\nמטריצה:');
    const m = (v) => (v === true ? '✓' : v === false ? '✗' : '—');
    for (const r of matrix) console.log(`  ${r.mission.padEnd(7)} ${r.way.padEnd(28)} הודעה ${m(r.msg)} · נסה שוב ${m(r.retry)} · סיום ${m(r.finish)} · ${r.where}`);
  }
  const bad = results.filter((r) => !r.pass);
  console.log(bad.length ? `\n✗ ${bad.length} בדיקות נכשלו מתוך ${results.length}:\n` + bad.map((b) => `  ${b.c}: ${b.name}${b.info ? ' — ' + b.info : ''}`).join('\n') : `\n✓ כל ${results.length} הבדיקות עברו`);
  return bad.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(2); });
}

// לניסויים (REPL): הפונקציות של התסריט
export { complete, forceStart, put, roadBefore, exitCar, enterCar, enterNeeded, mustTow, driveKeys, driveAWhile, arrive, driveIntoWater, crashIntoWall, waitFail, failMessage, retry, checkPlace, finishMission, CASES };
