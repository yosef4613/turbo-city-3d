#!/usr/bin/env node
// בדיקות הטיסה — הכול במקשים אמיתיים (page.keyboard), והזמן מתקדם ב-stepOnly (דטרמיניסטי).
// node tests/air/air.mjs [heli] [plane] [pads] [crash] [save] [six] [mission] [--no-build] — בלי שמות: הכול. TC3D_DIST=<בנייה קיימת>
import { start, ok, finish, SHOTS, argv } from './lib.mjs';

const want = argv.filter((a) => !a.startsWith('-')), on = (n) => !want.length || want.includes(n);
const S = await start();
const KEY = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', climb: 'ShiftLeft', sink: 'Space', use: 'KeyE', mode: 'KeyF', phone: 'KeyP', cam: 'KeyC' };

async function game() {
  const { page, errors } = await S.open('?test&keys&nosave&nomenu&seed=7&quality=low&tod=12');
  await page.evaluate(() => { window.T = __TC3D; window.V = T.api('vehicles'); window.A = V.air; window.P = T.api('player'); P.exit(); T.stepOnly(90); const R = T.api('air'); if (R && R.grant) { R.grant('LIC-14'); R.grant('LIC-16'); } T.api('economy').add(20000, 'test'); T.stepOnly(2); }); // הרישיון והשכירות של "טורבו אוויר"
  const held = new Set();
  const g = {
    page, errors,
    ev: (f, a) => page.evaluate(f, a),
    async set(keys) { // המקשים שמוחזקים עכשיו
      for (const k of [...held]) if (!keys.includes(k)) { await page.keyboard.up(KEY[k]); held.delete(k); }
      for (const k of keys) if (!held.has(k)) { await page.keyboard.down(KEY[k]); held.add(k); }
    },
    step: (n) => page.evaluate((n) => { T.engine.loop.step(n, false); // בלי ציור — מהיר
      const id = A.current(); return id ? A.state(id) : { foot: P.position(), deck: (T.api('city').decks() || { active() {} }).active() }; }, n),
    async hold(keys, sec) { await g.set(keys); return g.step(Math.round(sec * 60)); },
    async tap(k) { await page.keyboard.press(KEY[k]); return g.step(2); },
    toasts: () => page.evaluate(() => T.events(80).filter((e) => /^air:|exit-blocked/.test(e.type)).map((e) => e.type + ':' + JSON.stringify(e.payload))),
    coach: () => page.evaluate(() => { T.step(3); const c = document.querySelector('.airhud .coach.on'); return c ? c.textContent : ''; }),
    shot: async (n) => { await page.evaluate(() => T.step(2)); await page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 30000 }).catch(() => {}); },
    // שחקן חדש שמסתכל על הסימון ומתקן ב-A/D כל רבע שנייה. רץ בתוך הדף (אירועי keydown/keyup אמיתיים) — אחרת כל תיקון מחכה לציור
    async steer(o) {
      await g.set([]);
      return page.evaluate(([o, KEY]) => {
        const held = new Set(), send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { code: KEY[k], bubbles: true }));
        const set = (ks) => { for (const k of [...held]) if (!ks.includes(k)) { send('keyup', k); held.delete(k); } for (const k of ks) if (!held.has(k)) { send('keydown', k); held.add(k); } };
        const id = A.current(), wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
        let s = A.state(id), t = 0, done = false; const tol = o.tol || 0.09;
        for (; t < (o.max || 60); t += 0.25) {
          const d = o.x != null ? Math.hypot(o.x - s.x, o.z - s.z) : 0;
          if (o.x != null && !o.taxi && d < o.near) { done = true; break; }
          if (o.untilGround && s.ground) { done = true; break; }
          if (o.taxi && s.z > o.z - 8) { done = true; break; }
          const want = o.heading != null ? o.heading + (o.line != null ? Math.max(-0.2, Math.min(0.2, (o.line - s.z) * 0.01)) : 0) : Math.atan2(o.x - s.x, -(o.z - s.z));
          const a = wrap(want - s.heading); if (o.heading != null && o.line == null && Math.abs(a) < tol) { done = true; break; }
          const k = [...(o.keys || [])]; if (a > tol) k.push('right'); else if (a < -tol) k.push('left');
          if (o.alt != null) { if (s.agl < o.alt - 6) k.push('climb'); else if (s.agl > o.alt + 10) k.push('sink'); }
          if (o.kmh != null) { if (s.kmh < o.kmh && Math.abs(a) < 0.5 || (o.taxi || o.heading != null) && s.kmh < o.kmh) k.push('up'); else if (s.thr > 0.1 && s.air === 'plane' && s.kmh > o.kmh) k.push('down'); }
          set(k); T.engine.loop.step(o.fine ? 6 : 15, false); if (o.fine) t -= 0.15; s = A.state(id);
        }
        set([]); T.engine.loop.step(1, false);
        return { ...A.state(id), t, timeout: !done };
      }, [o, KEY]);
    },
  };
  return g;
}
const near = (g, padId) => g.ev((id) => { const p = A.pad(id); P.teleport(p.x + 2.4, p.z + 1, -Math.PI / 2); T.stepOnly(150); return A.occupant(id); }, padId);

if (on('heli')) {
  const g = await game();
  const id = await near(g, 'airport_heli');
  ok('מסוק של מועדון הטיסה מחכה בשדה', !!id);
  let s = await g.tap('use'); ok('E — נכנסים למסוק', !!s.vid, s.type);
  await g.step(170); ok('על המסך כתוב איך ממריאים', /Shift/.test(await g.coach()), await g.coach());
  ok('לוח הטיסה מוצג במקום מד המהירות', await g.ev(() => !!document.querySelector('.airhud.on') && getComputedStyle(document.querySelector('.speedo')).display === 'none'));
  const bar = await g.ev(() => { T.step(20); return document.querySelector('.kline').textContent; }); ok('שורת המקשים של הטיסה', /לעלות/.test(bar) && /לרדת/.test(bar), bar);
  s = await g.hold(['climb'], 6); ok('Shift — ממריאים', s.agl > 25 && !s.ground, `גובה ${s.agl}`);
  s = await g.hold([], 3); ok('עוזבים הכול — מרחפים', Math.abs(s.vs) < 0.3 && s.kmh < 4, `${s.vs} מ/ש`);
  const p = await g.ev(() => A.pad('hospital'));
  s = await g.steer({ x: p.x, z: p.z, near: 95, alt: 75, max: 80, keys: ['up'] }); ok('טסים משדה התעופה לבית החולים', !s.timeout, `${s.t} שנ', נזק ${s.damage}`);
  await g.shot('heli_city');
  s = await g.hold([], 5);
  s = await g.steer({ x: p.x, z: p.z, near: 7, kmh: 22, tol: 0.2, max: 40 });
  await g.hold([], 2);
  s = await g.hold(['sink'], 26); ok('רווח — נוחתים על מנחת בית החולים, נחיתה רכה', s.ground && s.pad === 'hospital' && s.damage === 0, `${s.pad} נזק ${s.damage}`);
  await g.shot('heli_hospital');
  s = await g.tap('use'); s = await g.step(30); ok('E — יוצאים אל הגג', s.deck === 'hospital_roof' && s.foot && s.foot.y > 30, JSON.stringify(s));
  await g.set([]); s = await g.tap('use'); s = await g.step(20); ok('E — חוזרים למסוק', !!s.vid);
  s = await g.hold(['climb'], 5); const b = await g.tap('use'); ok('באוויר E לא מוציא מהמסוק', !!b.vid && (await g.toasts()).some((t) => t.includes('exit-blocked')));
  await g.set([]); await g.tap('phone'); const ph = await g.ev(() => { T.step(5); return T.api('ui').isOpen(); }); s = await g.hold([], 3); ok('P — הטלפון נפתח גם בטיסה, והמסוק מרחף', !!ph && Math.abs(s.vs) < 0.5, String(ph));
  ok('בלי שגיאות (מסוק)', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('plane')) {
  const g = await game();
  const id = await near(g, 'airport_ga'); ok('מטוס של מועדון הטיסה מחכה', !!id);
  let s = await g.tap('use'); ok('E — נכנסים למטוס', !!s.vid && s.air === 'plane');
  await g.step(120);
  // הסעה אל המסלול, ופנייה מערבה
  s = await g.steer({ x: 2598, z: 3600, taxi: true, kmh: 32, max: 60 }); s = await g.steer({ heading: -Math.PI / 2, tol: 0.03, kmh: 18, fine: true, max: 40 });
  ok('מסיעים אל המסלול ומתיישרים', Math.abs(s.z - 3600) < 24 && s.ground, `z ${s.z} כיוון ${s.heading.toFixed(2)}`);
  s = await g.hold(['up'], 8); ok('צוברים מהירות', s.kmh > 90, s.kmh + ' קמ"ש');
  s = await g.hold(['up', 'climb'], 6); ok('Shift — ממריאים', !s.ground && s.agl > 12, `גובה ${s.agl}`);
  s = await g.hold([], 6); ok('עוזבים הכול — ממשיך לטוס ישר', !s.ground && s.kmh > 100 && Math.abs(s.roll) < 0.05, `${s.kmh} קמ"ש, גובה ${s.agl}`);
  await g.shot('plane_air');
  s = await g.steer({ x: 300, z: 3000, near: 160, alt: 90, max: 60 }); s = await g.steer({ x: 250, z: 3600, near: 150, alt: 80, max: 40 }); s = await g.steer({ x: 900, z: 3600, near: 120, alt: 60, max: 60 });
  ok('חוזרים אל קצה המסלול', !s.timeout && s.damage === 0, `גובה ${s.agl}`);
  s = await g.hold(['down'], 1.6);
  s = await g.steer({ heading: Math.PI / 2, line: 3600, keys: ['sink'], untilGround: true, max: 45 });
  ok('נוחתים על המסלול בלי נזק', s.ground && s.damage === 0 && Math.abs(s.z - 3600) < 24, `${s.pad} z ${s.z}`);
  s = await g.hold(['down'], 10); ok('S — עוצרים, ולא נוסעים אחורה', s.kmh < 2, s.kmh + ' קמ"ש'); await g.shot('plane_landed');
  await g.set([]); s = await g.tap('use'); ok('E — יוצאים', !!s.foot && Math.abs(s.foot.z - 3600) < 30, JSON.stringify(s.foot));
  ok('בלי שגיאות (מטוס)', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('pads')) {
  const g = await game();
  for (const pad of ['sky_tower', 'sail_hotel', 'hospital', 'airport_heli']) {
    await g.ev((pad) => { const p = A.pad(pad), o = A.occupant(pad); if (o) V.despawn(o); if (!window.h || !V.get(h)) window.h = A.spawn('heli_light', { x: p.x, z: p.z, heading: 0, y: p.y + 1, alt: 24 }); else V.teleport(h, { x: p.x + 5, z: p.z + 3, y: p.y + 1, heading: 1, alt: 24 }); if (!A.current()) P.enter(h); T.stepOnly(5); }, pad);
    let s = await g.hold(['sink'], 11); const land = s.pad === pad && s.damage === 0;
    await g.set([]); s = await g.tap('use'); s = await g.step(20); const y = s.foot && s.foot.y, deck = s.deck;
    const yp = await g.ev((pad) => A.pad(pad).y, pad);
    s = await g.tap('use'); s = await g.step(10);
    ok(`${pad}: נוחתים, יוצאים, וחוזרים`, land && y != null && Math.abs(y - yp) < 0.5 && !!s.vid, `גובה ${y} · ${deck || 'קרקע'}`);
  }
  // הבית ברמה 8
  const home = await g.ev(() => { const H = T.api('home'); if (H.grant) { H.grant('ext', 8); T.stepOnly(120); } return A.pad('home'); });
  if (home) { await g.ev((p) => { V.teleport(h, { x: p.x, z: p.z, y: p.y + 1, heading: 0, alt: 15 }); T.stepOnly(3); }, home); let s = await g.hold(['sink'], 9); await g.shot('home_pad'); ok('home: נוחתים בבית', s.ground && s.pad === 'home' && s.damage === 0, JSON.stringify([s.pad, s.floor, s.y])); await g.set([]); s = await g.tap('use'); ok('home: יוצאים בחצר', !!s.foot); } else ok('home: יש מנחת ברמה 8', false);
  ok('בלי שגיאות (מנחתים)', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('crash')) {
  const g = await game();
  // מצב קל: מלוא המהירות אל מגדל — נעצרים לפניו, לא נתקעים
  await g.ev(() => { window.h = A.spawn('heli_light', { x: 1900, z: 1470, heading: Math.PI / 2, alt: 40 }); P.enter(h); T.stepOnly(5); });
  let s = await g.hold(['up'], 15); ok('מצב קל: המסוק נעצר לפני בניין', s.damage === 0 && s.kmh < 8, `${s.kmh} קמ"ש, אזהרה ${s.warn}`); const x0 = s.x, z0 = s.z;
  s = await g.hold(['up', 'climb'], 22); ok('עולים מעל הבניין וממשיכים', Math.hypot(s.x - x0, s.z - z0) > 40, `גובה ${s.y}`);
  await g.set([]); // W עוד לחוץ = המסוק ממריא שוב, ואי אפשר לצאת ממנו
  await g.ev(() => { const p = A.spawn('plane_light', { x: 1500, z: 1470, heading: Math.PI / 2, alt: 60 }); V.teleport(h, { x: 2560, z: 3700, heading: 0 }); T.stepOnly(5); window.left = P.exit(); T.stepOnly(5); window.p = p; });
  await g.ev(() => { V.teleport(p, { x: 1500, z: 1470, heading: Math.PI / 2, alt: 60 }); P.enter(p); });
  await g.set(['up']); s = await g.ev(() => { let far = 0, x = 1500, z = 1470, s; for (let i = 0; i < 30; i++) { T.engine.loop.step(60, false); s = A.state(p); far += Math.hypot(s.x - x, s.z - z); x = s.x; z = s.z; } return { ...s, far }; }); const far = s.far; ok('מצב קל: מטוס דרך מרכז העסקים ממשיך לטוס', !s.destroyed && far > 1200, `${Math.round(far)} מ', נזק ${s.damage}`);
  // מצב אמיתי: התרסקות — נזק מלא, ואז חזרה למנחת
  await g.ev(() => { A.setMode('real'); V.teleport(p, { x: 1700, z: 1541, heading: Math.PI / 2, alt: 30 }); });
  s = await g.hold(['up'], 6); const dmg = s.damage; s = await g.hold([], 20);
  const ev = await g.toasts(); ok('מצב אמיתי: פגיעה בבניין — נזק, וחזרה למנחת', dmg > 0.4 || ev.some((e) => e.startsWith('air:recovered')), `נזק ${dmg} · ${ev.filter((e) => /crash|recovered/.test(e)).join(' ')}`);
  await g.ev(() => { V.repair(A.current()); V.teleport(A.current(), { x: 500, z: 2300, heading: 0, alt: 12 }); }); s = await g.hold(['sink'], 14); s = await g.hold([], 3);
  ok('מצב אמיתי: ירידה למים — חוזרים למנחת, לא נתקעים', s.pad && s.ground, `${s.pad}`);
  s = await g.ev(() => { V.teleport(h, { x: 2000, z: 3300, heading: 0 }); return A.setMode('easy'); }); ok('חוזרים למצב קל', s === 'easy');
  ok('אין כוכבי משטרה בגלל פגיעה בטיסה', (await g.ev(() => { const w = T.api('police').wanted(); return typeof w === 'number' ? w : w.level; })) === 0);
  ok('בלי שגיאות (התנגשויות)', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('save')) {
  const g = await game();
  await g.ev(() => { window.h = A.spawn('heli_light', { x: 2300, z: 1500, heading: 1, alt: 120 }, { color: '#1f8a70' }); P.enter(h); T.stepOnly(30); T.save('air'); V.teleport(h, { x: 3000, z: 3000, heading: 0, alt: 30 }); T.stepOnly(10); T.load('air'); T.stepOnly(60); });
  let s = await g.step(1); ok('שמירה באוויר נטענת על מנחת, בתוך המסוק ובצבע שלו', s.vid && s.ground && !!s.pad, JSON.stringify([s.type, s.pad]));
  ok('הצבע נשמר', (await g.ev(() => V.saveState(A.current()).color)) === '#1f8a70');
  s = await g.hold(['climb'], 5); ok('ואפשר להמריא', s.agl > 8);
  await g.set([]); s = await g.ev(() => { T.load('air'); T.stepOnly(30); T.load('air'); T.stepOnly(30); return V.list(true).filter((v) => v.type === 'heli_light').length; }); ok('טעינה חוזרת לא מכפילה כלי טיס', s === 1, String(s));
  const gate = await g.ev(() => { T.api('player').exit(); T.stepOnly(20); A.setGate(() => 'צריך רישיון מסוק'); const id = V.nearest(P.position().x, P.position().z, 30, (v) => A.is(v.type)); const r = A.enter(id); A.setGate(null); return [r, P.mode()]; }); ok('setGate: בלי רישיון לא נכנסים, והסיבה חוזרת', gate[0] === 'צריך רישיון מסוק' && gate[1] === 'foot', gate.join(' '));
  ok('בלי שגיאות (שמירה)', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('six')) {
  // כל ששת הכלים: ממריאים, טסים ונוחתים בלי נזק, וכל אחד מרגיש אחרת
  const g = await game();
  const r = await g.ev(async () => {
    const L = T.engine.loop, out = {}; if (A.prepare) await A.prepare(A.types()); A.setGate(null);
    for (const t of A.types()) {
      const heli = t.startsWith('heli'), id = A.spawn(t, { x: heli ? 2000 : 1000, z: 3600, heading: Math.PI / 2 });
      if (A.current()) { V.teleport(A.current(), { x: 2500, z: 3700, heading: 0 }); L.step(10, false); P.exit(); L.step(5, false); }
      P.enter(id); const X = (k, n) => { for (const q of k) T.input.hold(q); L.step(n, false); for (const q of k) T.input.release(q); L.step(1, false); return A.state(id); };
      if (A.current() !== id) { out[t] = null; continue; }
      let s = X([], 180); const o = {};
      if (heli) { X(['boost'], 600); X(['up'], 180); o.acc = A.state(id).kmh; s = X(['up'], 720); o.max = s.kmh; X([], 300); const h = A.state(id).heading; s = X(['right'], 60); o.turn = s.heading - h; s = X(['handbrake'], 3000); } else {
        const x0 = s.x; T.input.hold('up'); for (let i = 0; i < 300 && A.state(id).ground; i++) L.step(6, false); o.acc = Math.round(A.state(id).x - x0); L.step(900, false); T.input.clear(); s = A.state(id); o.max = s.kmh;
        const h = s.heading; s = X(['right'], 120); o.turn = s.heading - h; V.teleport(id, { x: 850, z: 3600, heading: Math.PI / 2, alt: 45 }); X(['down'], 100); T.input.hold('handbrake'); for (let i = 0; i < 400 && !A.state(id).ground; i++) L.step(6, false); L.step(700, false); T.input.clear(); s = A.state(id); }
      o.ok = s.ground && s.damage === 0; out[t] = o;
    }
    return out;
  });
  for (const [t, o] of Object.entries(r)) ok(`${t}: ממריא, טס ונוחת`, o && o.ok && o.max > 90 && Math.abs(o.turn) > 0.1, JSON.stringify(o)); // r9-planes: מהירות וסיבוב אמיתיים — כלי שנשאר על הקרקע לא עובר
  // שלושת הכלים הוותיקים מכל סוג: מהירות וסיבוב שונים; ובין כולם (גם r9-planes) אין שניים עם אותו צירוף של תאוצה, מהירות וסיבוב
  const OLD = { heli: ['heli_light', 'heli_tour', 'heli_exec'], plane: ['plane_light', 'plane_twin', 'plane_jet'] };
  for (const k of ['heli', 'plane']) { const q = OLD[k].map((t) => r[t]).filter(Boolean), all = Object.entries(r).filter(([t, o]) => o && t.startsWith(k)).map(([, o]) => `${o.acc}/${o.max}/${o.turn.toFixed(2)}`); ok(`${k}: כל כלי מרגיש אחרת`, q.length === 3 && new Set(q.map((o) => o.max)).size === 3 && new Set(q.map((o) => o.turn.toFixed(2))).size === 3 && new Set(all).size === all.length, all.join(' ')); }
  ok('בלי שגיאות (ששת הכלים)', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('mission')) {
  // טסים עם משימה פעילה: היעד מסומן גם באוויר, והמשימה ומערכות המשחק לא נשברות
  const g = await game();
  const m = await g.ev(() => { const M = T.api('missions'), a = (M.available() || [])[0], id = a && (a.id || a); const r = M.start(id); T.stepOnly(200); const act = M.active(); return [id, !!r, act && act.id]; });
  await g.ev(() => { window.h = A.spawn('heli_light', { x: 1700, z: 2300, heading: 0, alt: 60 }); if (P.mode() === 'drive') { P.exit(); T.stepOnly(90); } P.enter(h); T.stepOnly(5); });
  const tg = await g.ev(() => (T.api('ui').markers() || []).find((q) => q.id === 'mission:target') || null);
  let s = await g.step(1); ok('משימה פעילה ונכנסים למסוק', !!m[2] && !!s.vid, JSON.stringify([m, tg && [tg.x, tg.z]]));
  if (tg) { s = await g.steer({ x: tg.x, z: tg.z, near: 60, alt: 70, max: 90, keys: ['up'] }); ok('טסים אל היעד של המשימה', !s.timeout && s.damage === 0, `${s.t} שנ'`); await g.hold([], 5); s = await g.hold(['sink'], 20); ok('נוחתים ליד היעד', s.ground && s.damage === 0, s.floor); } else ok('יש יעד למשימה', false, 'אין סמן');
  const bad = await g.ev(() => Object.entries(T.statuses()).filter(([, v]) => v === 'fallback' || v === 'failed').map(([k]) => k)); ok('כל המערכות תקינות', bad.length === 0, bad.join());
  ok('בלי שגיאות (משימה)', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
await S.close(); finish();
