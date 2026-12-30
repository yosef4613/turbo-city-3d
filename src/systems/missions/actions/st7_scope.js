// m32 "מישהו במגדלור" (פרק 7, מכונה 125): הטלסקופ של סבא של זאב בחצר, שיחה בהבהובים, וגדעון שבא עם הפנקס.
//   m32_scope — חצים מזיזים את העדשה; שלושה דברים למצוא: פנס, ג׳יפ, ומי זה. עוצרים על כל אחד רגע, והוא מתבהר.
//   m32_flash — גדעון מהבהב, וחוזרים אחריו עם F: קצר / ארוך. שלוש מילים.
//   m32_gate  — הג׳יפ עולה בשביל, השיחה, והפנקס עובר מיד ליד.
// העדשה קרובה (54 מ') כי דמויות מצוירות עד 60 מ' מהמצלמה.
// כמו ב-h1: המבט "דרך העדשה" הוא מצלמה קרובה למגדלור, על אותו קו מבט מהגבעה.
import * as THREE from 'three';
import { clamp, dist, headingOf, fx, fz } from './ch56_kit.js';
import { mat, box, cyl } from '../jobs/fx.js';
import { makeProp, registerProp } from './props.js';
import { logAction } from './real.js';
import { overlay, lot, spot as homeSpot } from './ch8_kit.js';
import { tools, glow, lerp, smooth, NIGHT, seen } from './st7_kit.js';

const LH = { x: 196, z: 2050 }, DIR = { x: 0.931, z: -0.365 }; // הכיוון מהמגדלור אל הגבעה
const SIDE = { x: DIR.z, z: -DIR.x }; // ימינה, כמו שרואים בעדשה
const EYE_D = 54, DECK = 28.0, DECK_R = 4.7;

// הפנקס של גרשון ברק: כריכת עור, רצועה ודפים צהובים. open(k) — נפתח
registerProp('barak_book', () => {
  const g = new THREE.Group(), lt = mat('#5a3420', { r: 0.7, m: 0 }), pg = mat('#e9d9b0', { r: 0.95, m: 0 }), st = mat('#c79a4a', { r: 0.4, m: 0.4 });
  const L = new THREE.Group(), at = (o, x, y, z, p = g) => { o.position.set(x, y, z); p.add(o); return o; };
  at(box(0.17, 0.012, 0.23, lt), 0.085, 0.006, 0); at(box(0.155, 0.016, 0.215, pg), 0.08, 0.02, 0);
  at(box(0.17, 0.012, 0.23, lt), 0.085, 0, 0, L); at(box(0.012, 0.014, 0.235, st), 0.13, 0.001, 0, L); L.position.y = 0.034; g.add(L);
  return { group: g, size: [0.17, 0.05, 0.23], height: 0.05, open(k) { L.rotation.z = k * 2.9; }, dispose() {} };
});

const yard = (E) => homeSpot(E, 'yard');
function scopeAt(E) { // על הדשא שלפני הבית, בצד שממנו רואים את המפרץ
  const y = yard(E), C = E.api('city');
  const L = y ? [[-3.4, 1.5], [-4.4, 1.3], [3.4, 1.5], [2.6, 1.3], [-2.4, 1.6]].map(([a, b]) => ({ x: y.x + a, z: y.z + b })) : [lot(-14, 5.6)];
  const p = L.find((q) => !(C.collidersNear(q.x, q.z, 0.8) || []).some((b) => q.x > b.minX - 0.6 && q.x < b.maxX + 0.6 && q.z > b.minZ - 0.6 && q.z < b.maxZ + 0.6)) || L[0];
  return { ...p, h: headingOf(LH.x - p.x, LH.z - p.z) };
}
function putScope(k, side) { // side — בצד השני של הדלת, שלא יסתיר את השיחה
  const p = side ? { ...scopeAt(k.E), ...(yard(k.E) ? { x: yard(k.E).x + 3.4, z: yard(k.E).z + 1.2 } : {}) } : scopeAt(k.E), o = makeProp('telescope', {});
  o.open(1); o.group.position.set(p.x, k.ground(p.x, p.z), p.z); o.group.rotation.y = -p.h; k.add(o.group); k.onDispose(() => o.dispose());
  return { p, stand: { x: p.x - fx(p.h) * 0.8, z: p.z - fz(p.h) * 0.8, h: p.h } };
}

// המגדלור מקרוב: מרפסת, פנס, גדעון וג׳יפ
function tower(k) {
  const { E } = k, y0 = E.api('world').heightAt(LH.x, LH.z) - 0.5, W = { y0, a: 0.55 };
  const on = (a, r) => { const c = Math.atan2(DIR.z, DIR.x) + a; return { x: LH.x + Math.cos(c) * r, z: LH.z + Math.sin(c) * r }; };
  W.man = (a) => { const p = on(a, DECK_R); return { ...p, y: y0 + DECK + 0.35 }; };
  W.lamp = k.add(glow(0xffc870, 2.3, 1)); W.dot = k.add(glow(0xffffff, 0.6, 1));
  W.beam = k.add(glow(0xfff4d8, 9, 0));
  W.place = (a) => { W.a = a; const p = W.man(a + 0.17); for (const q of [W.lamp, W.dot, W.beam]) q.position.set(p.x + DIR.x * 0.5, p.y + 1.15, p.z + DIR.z * 0.5); };
  // האור הגדול של המגדלור מסנוור מקרוב: בזמן ההצצה ההילה מוסתרת והאלומה מורמת מעל המרפסת (כמו ב-lighthouse.deck.js)
  { const sc = E.api('render').scene(), b = sc && sc.getObjectByName('lighthouse_beam'); if (b && b.children[1]) { const y1 = b.children[0].position.y; b.children[0].position.y = 1.9; b.children[1].visible = false; k.onDispose(() => { b.children[0].position.y = y1; b.children[1].visible = true; }); } }
  W.show = (a, face) => { const p = W.man(a), h = face ? headingOf(DIR.x, DIR.z) : headingOf(LH.x - p.x, LH.z - p.z); k.npc('gideon', { ...p, h }); };
  // ג׳יפ שחור ליד הדלת (מצויר: רכב אמיתי במרחק 3 ק"מ מהשחקן לא מצויר)
  const g = new THREE.Group(), bk = mat('#15171b', { r: 0.3, m: 0.5 }), gl = mat('#31404c', { r: 0.1, m: 0.6 }), rb = mat('#0b0c0e', { r: 0.9 }), cr = mat('#c9ced3', { r: 0.25, m: 0.8 });
  const at = (o, x, y, z, rz = 0) => { o.position.set(x, y, z); o.rotation.z = rz; g.add(o); };
  at(box(1.95, 0.7, 4.6, bk), 0, 0.85, 0); at(box(1.8, 0.72, 2.9, bk), 0, 1.5, 0.5); at(box(1.84, 0.44, 2.5, gl), 0, 1.55, 0.5); at(box(1.6, 0.46, 2.94, gl), 0, 1.54, 0.5);
  at(box(2.0, 0.12, 0.2, cr), 0, 0.62, -2.32); at(box(2.0, 0.12, 0.2, cr), 0, 0.62, 2.32); at(box(1.2, 0.3, 0.05, mat('#1f56b8', { r: 0.4 })), 0, 1.0, 2.32); at(box(0.7, 0.08, 0.06, cr), 0, 1.02, 2.34);
  for (const x of [-0.95, 0.95]) for (const z of [-1.45, 1.45]) at(cyl(0.4, 0.28, rb), x, 0.4, z, Math.PI / 2);
  for (const x of [-0.75, 0.75]) { const r = glow(0xff3a20, 0.8, 0.9); r.position.set(x, 0.95, 2.4); g.add(r); }
  const j = { x: LH.x + DIR.x * 1 - SIDE.x * 15, z: LH.z + DIR.z * 1 - SIDE.z * 15 };
  g.position.set(j.x, k.ground(j.x, j.z), j.z); g.rotation.y = -headingOf(-SIDE.x * 0.5 - DIR.x, -SIDE.z * 0.5 - DIR.z); k.add(g); W.jeep = { ...j, y: g.position.y + 1.1 };
  W.place(0.55);
  return W;
}
// המצלמה דרך העדשה: u — הצידה (מטרים ליד המגדלור), v — גובה מעל הבסיס
const lens = (W, u, v, fov) => ({ x: LH.x + DIR.x * EYE_D, y: W.y0 + 38, z: LH.z + DIR.z * EYE_D, lx: LH.x + SIDE.x * u, ly: W.y0 + v, lz: LH.z + SIDE.z * u, fov });
const uv = (W, p) => { // איפה הנקודה נראית במישור של המגדלור
  const dx = p.x - LH.x, dz = p.z - LH.z, d = dx * DIR.x + dz * DIR.z, s = dx * SIDE.x + dz * SIDE.z, q = EYE_D / (EYE_D - d);
  return { u: s * q, v: 38 + (p.y - W.y0 - 38) * q };
};

function scopeStage(k) {
  const { E, st } = k, T = tools(k);
  let W = null, sc = null, mode = 'go', booted = false, n = 0, u = 15, v = 12, foc = 0, idle = 0, fov = 32, t0 = 0, wipe = 0;
  const GOAL = [
    { id: 'lamp', at: () => W.lamp.position, tip: 'חפש אור, למעלה במגדלור' },
    { id: 'jeep', at: () => W.jeep, tip: 'חפש למטה, ליד הדלת' },
    { id: 'man', at: () => { const p = W.man(W.a); return { x: p.x, y: p.y + 1.1, z: p.z }; }, tip: 'חזור למעלה. מי מחזיק את הפנס?' },
  ];
  function boot() { booted = true; NIGHT(E); sc = putScope(k); W = tower(k); st.phase = 'go'; const d = st.stgData; if (d) { n = clamp(d.n | 0, 0, 2); start(); } }
  function start() {
    T.stand(sc.stand); k.lock(true); k.pose('look'); k.cinema(true); mode = 'look'; st.phase = 'look' + n; t0 = k.t; k.sound('click');
    W.show(n < 2 ? 0.95 : 0.45, false); W.place(n < 2 ? 0.95 : 0.45); logAction(k.M, k.s, E, 'peek', null); k.dirty();
  }
  function found() {
    const g = GOAL[n]; n++; foc = 0; idle = 0; k.sound('ding'); mode = 'say'; st.phase = 'look' + n; T.topLine(null); k.dirty();
    if (g.id === 'man') { wipe = 1; k.after(4.2, () => { wipe = 0; W.show(0.45, true); }); }
    T.say(g.id, () => {
      if (n < 3) { if (n === 2) { W.place(0.45); W.show(0.45, false); } mode = 'look'; k.dirty(); } else { mode = 'end'; T.fade(true, 400); k.after(0.55, () => { mode = 'done'; }); }
    });
  }
  return {
    tick(dt) {
      if (!booted) boot();
      if (mode === 'go') { const p = E.pos(); st.req = p.vid && dist(p, sc.p) < 34 ? { foot: true } : null; return 'hold'; }
      if (mode === 'done') return 'done';
      const flick = 0.82 + 0.18 * Math.sin(k.t * 11) * Math.sin(k.t * 4.3); W.lamp.material.opacity = flick; W.dot.material.opacity = flick;
      if (wipe && k.N && k.N.get('gideon')) k.N.point('gideon', Math.sin(k.t * 7) > 0); // מנגב את הזכוכית
      if (mode === 'look') {
        const ax = T.axis('x'), ay = T.axis('y'), c = 13 * dt * (foc > 0.05 ? 0.55 : 1);
        u = clamp(u + ax * c, -24, 24); v = clamp(v + ay * c, -7, 37);
        const g = GOAL[n], q = uv(W, g.at()), d = Math.hypot(u - q.u, v - q.v), in1 = d < 2.6;
        idle += dt;
        if (d < 5 && !ax && !ay) { u = lerp(u, q.u, dt * 1.2); v = lerp(v, q.v, dt * 1.2); } // קרוב: העדשה נרגעת עליו לבד
        foc = clamp(foc + (in1 ? dt / 1.5 : -dt), 0, 1);
        if (foc >= 1) found();
        else T.topLine(foc > 0.05 ? 'תחזיק עליו רגע…' : `חצים: הזז את הטלסקופ · ${idle > 9 ? g.tip : `מצאת ${n} מתוך 3`}`);
        if (idle > 40) { u = lerp(u, q.u, dt * 0.35); v = lerp(v, q.v, dt * 0.35); } // תקועים: העדשה נמשכת לשם לאט
      }
      if (mode !== 'end') {
        fov = lerp(fov, mode === 'say' ? 17 : lerp(32, 21, smooth(foc)), dt * 2.5);
        const w = Math.sin(k.t * 1.1) * 0.12, w2 = Math.cos(k.t * 0.83) * 0.1;
        T.hold(lens(W, u + w, v + w2, fov)); overlay('scope', clamp((k.t - t0) / 0.6, 0.06, 1));
        if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      }
      return 'hold';
    },
    interact() { if (mode !== 'go' || E.pos().vid || dist(E.pos(), sc.stand) > 2.6) return false; start(); return true; },
    target() { if (!sc) return undefined; if (mode !== 'go') return null; return dist(E.pos(), sc.stand) < 1.5 && !E.pos().vid ? null : { x: sc.stand.x, z: sc.stand.z, radius: 1.3, label: 'הטלסקופ' }; },
    objective: () => (mode === 'go' ? (sc && !E.pos().vid && dist(E.pos(), sc.stand) <= 2.6 ? 'F — הסתכל בטלסקופ' : 'לך אל הטלסקופ בחצר') : n < 3 ? `מצא מי במגדלור · ${n} מתוך 3` : 'זה גדעון'),
    save: () => (mode === 'go' ? null : { n: Math.min(n, 2) }),
    load(d) { if (booted && mode === 'go') { n = clamp(d.n | 0, 0, 2); start(); } },
    exit() { overlay(null); k.pose(null); st.req = undefined; },
    debug: () => ({ mode, n, u, v, foc, goal: W && n < 3 ? uv(W, GOAL[n].at()) : null }),
  };
}

// ---------- ההבהובים ----------
const WORDS = [[0, 0, 1], [0, 1, 0, 1], [1, 0, 0, 1, 1]]; // 0 קצר, 1 ארוך
const LONG = 0.34; // שנ' החזקה
function panel() { // הנקודות והקווים: שלו למעלה, שלי למטה
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:32;padding:12px 20px;border-radius:14px;background:rgba(10,14,20,.8);border:1px solid rgba(255,220,150,.28);color:#f3f1ea;font:700 15px Rubik,Assistant,Heebo,Arial,sans-serif;direction:rtl;min-width:250px';
  const row = (t) => { const r = document.createElement('div'), a = document.createElement('span'), b = document.createElement('div'); r.style.cssText = 'display:flex;align-items:center;gap:14px;height:32px'; a.style.cssText = 'width:54px;opacity:.75'; a.textContent = t; b.style.cssText = 'display:flex;gap:9px;direction:rtl'; r.append(a, b); el.append(r); return b; };
  const A = row('גדעון'), B = row('אתה'), H = document.createElement('div'); H.style.cssText = 'margin-top:5px;text-align:center;opacity:.9;font-weight:600'; el.append(H); document.body.appendChild(el);
  const dot = (v, st) => { const q = document.createElement('i'); q.style.cssText = `display:block;height:13px;border-radius:7px;width:${v ? 36 : 13}px;background:${st === 'on' ? '#ffd98a' : st === 'bad' ? '#e8503a' : 'rgba(255,255,255,.2)'};${st === 'on' ? 'box-shadow:0 0 12px #ffcf70' : ''}`; return q; };
  return { say(t) { if (H.textContent !== t) H.textContent = t; }, set(word, lit, mine, bad) { A.replaceChildren(...word.map((x, i) => dot(x, i < lit ? 'on' : ''))); B.replaceChildren(...word.map((x, i) => (i < mine.length ? dot(mine[i], bad === i ? 'bad' : 'on') : dot(0, '')))); }, remove() { el.remove(); } };
}
function flashStage(k) {
  const { E, st } = k, T = tools(k);
  let W = null, sc = null, booted = false, mode = 'teach', w = 0, i = 0, tt = 0, lit = 0, mine = [], bad = -1, errs = 0, down = false, hold = 0, armed = false, ui = null, quiet = 0, mineOn = 0;
  const slow = () => 1 + Math.min(0.8, errs * 0.3);
  function boot() {
    booted = true; NIGHT(E); sc = putScope(k); W = tower(k); W.show(0.95, true); W.place(0.95); T.stand(sc.stand); k.lock(true); k.cinema(true); k.pose('look');
    ui = panel(); k.onDispose(() => { if (ui) ui.remove(); });
    const d = st.stgData; w = d ? clamp(d.w | 0, 0, 2) : 0; st.phase = 'w' + w;
    if (d) show(0.8); else T.say('teach', () => show(0.4));
    T.fade(false, 500);
  }
  function show(wait) { mode = 'show'; i = 0; tt = -wait; lit = 0; mine = []; bad = -1; k.dirty(); }
  function sym(v) {
    const W1 = WORDS[w]; if (mode !== 'mine') return;
    const okS = v === W1[mine.length] || errs >= 3; // אחרי שלוש טעויות מספיק הקצב
    mine.push(okS ? W1[mine.length] : v); quiet = 0;
    if (!okS) { bad = mine.length - 1; errs++; mode = 'bad'; k.sound('click'); k.after(0.9, () => show(0.3)); k.dirty(); return; }
    if (mine.length === W1.length) {
      mode = 'read'; k.sound('ding'); k.dirty();
      const c = w; T.say('w' + c, () => { errs = 0; if (c >= 2) { mode = 'end'; T.fade(true, 450); k.after(0.6, () => { mode = 'done'; }); return; } w = c + 1; st.phase = 'w' + w; show(0.5); });
    }
  }
  return {
    tick(dt) {
      if (!booted) boot();
      if (mode === 'done') return 'done';
      const W1 = WORDS[w]; let on = 0;
      if (mode === 'show') {
        tt += dt / slow();
        // כל אות: אור, ואז חושך
        let q = tt; lit = 0; on = 0;
        for (let j = 0; j < W1.length; j++) { const L = W1[j] ? 0.75 : 0.24; if (q >= 0) lit = j + (q > 0.05 ? 1 : 0); if (q >= 0 && q < L) { on = 1; break; } q -= L + 0.36; if (q < 0) break; }
        if (tt > 0 && Math.floor(lit) !== i) { i = lit; k.sound('click'); }
        const total = W1.reduce((a, x) => a + (x ? 0.75 : 0.24) + 0.36, 0);
        if (tt > total + 0.1) { mode = 'mine'; armed = !E.actionDown(); lit = W1.length; quiet = 0; k.dirty(); }
      }
      if (mode === 'mine') {
        const d = !!E.actionDown();
        if (!armed) armed = !d;
        else if (d && !down) { down = true; hold = 0; } else if (d) hold += dt; else if (down) { down = false; sym(hold >= LONG ? 1 : 0); }
        mineOn = d && armed ? 1 : 0; quiet = d ? 0 : quiet + dt;
        if (quiet > 9) { quiet = 0; show(0.2); } // לא ענו: הוא מהבהב שוב
        } else mineOn = 0;
      ui.say(mode === 'mine' ? 'תורך: F קצר לנקודה, F ארוך לקו' : mode === 'bad' ? 'לא בדיוק. הוא יהבהב שוב' : mode === 'read' ? 'יפה!' : 'הסתכל על הפנס של גדעון');
      W.beam.material.opacity = on ? 1 : lerp(W.beam.material.opacity, 0, dt * 16); W.lamp.material.opacity = on ? 1 : 0.35; W.dot.material.opacity = on ? 1 : 0.4;
      ui.set(W1, mode === 'show' ? lit : mode === 'teach' ? 0 : W1.length, mine, bad);
      if (mode !== 'end') {
        const q = uv(W, W.lamp.position); T.hold(lens(W, q.u + Math.sin(k.t * 1.1) * 0.1, q.v - 0.2, 17)); overlay('scope', 1);
        // הפנס שלי: הילה חמה בשולי העדשה כשלוחצים
        const o = document.querySelector('.tc-ch8'); if (o) o.style.boxShadow = mineOn ? 'inset 0 0 26vmin rgba(255,205,120,.55)' : 'none';
        if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      }
      return 'hold';
    },
    interact: () => mode === 'mine' || mode === 'show' || mode === 'bad', // F הוא הפנס
    target: () => null,
    objective: () => (mode === 'mine' ? 'חזור אחרי ההבהובים עם F · קצר או ארוך' : mode === 'show' ? `גדעון מהבהב · מילה ${w + 1} מתוך 3` : 'ענה לגדעון בפנס'),
    save: () => ({ w }),
    load(d) { if (booted) { w = clamp(d.w | 0, 0, 2); st.phase = 'w' + w; show(0.6); } },
    exit() { overlay(null); const o = document.querySelector('.tc-ch8'); if (o) o.style.boxShadow = 'none'; k.pose(null); },
    debug: () => ({ mode, w, word: WORDS[w], mine: mine.slice(), errs }),
  };
}

// ---------- ליד הבית ----------
function gateStage(k) {
  const { E, s, st } = k, T = tools(k);
  let on = false, mode = 'dark', t = 0, me = null, him = null, car = null, book = null, wide = null, x0 = 0;
  const path = { a: null, b: null };
  function boot() {
    on = true; NIGHT(E); T.fade(true, 1); k.cinema(true); k.lock(true); st.phase = 'come';
    const y = yard(E) || { ...lot(-8, 6), h: Math.PI };
    putScope(k, true);
    me = { x: y.x - 1.2, z: y.z + 1.3, h: -Math.PI / 2 }; T.stand(me);
    path.a = lot(-58, 0.2); path.b = lot(-19, 0.4);
    car = k.car('mm_black_suv', { x: path.a.x, z: path.a.z, heading: Math.PI / 2 }); if (car) k.V.setLights(car, true);
    him = { x: me.x - 1.75, z: me.z + 0.1, h: Math.PI / 2 };
    // מי שחנה ליד הטלסקופ: הרכב עובר לרחוב. קודם יוסף עמד בתוך מכסה המנוע לאורך כל השיחה
    try { for (const v of k.V.list().filter((o) => o.id !== car && o.id !== E.pos().vid && Math.hypot(o.x - me.x, o.z - me.z) < 9)) k.V.respawnNear(v.id, path.a); } catch { /* */ }
    book = makeProp('barak_book', {}); k.onDispose(() => { k.pose(null, { prop: null }); book.dispose(); });
    const g = k.ground(me.x, me.z); wide = { x: me.x + 2.5, y: g + 1.85, z: me.z - 0.75, lx: me.x - 1.6, ly: g + 1.2, lz: me.z + 0.05, fov: 48 }; // מתוך החצר: גדעון מולנו, והג׳יפ מאחוריו
    k.after(0.7, () => { mode = 'drive'; x0 = k.t; T.fade(false, 700); });
  }
  function talk() {
    mode = 'talk'; st.phase = 'talk'; k.dirty();
    k.dialogue(s.lines, { wide, shots: { 'm32.20': 'wide' }, holdCam: true, onLine(id) { if (id === 'm32.25') T.hold({ ...wide, fov: 34 }); }, then() { mode = 'take'; st.phase = 'take'; k.cam(null); k.cinema(false); k.lock(false); if (k.N) k.N.point('gideon', true); show(); k.dirty(); } });
  }
  function show() { const g = k.get('gideon') || him, y = (g.y ?? k.ground(him.x, him.z)) + 1.12; book.group.position.set(g.x + 0.42, y, g.z); book.group.rotation.set(0.3, -Math.PI / 2, 0); k.add(book.group); }
  return {
    tick(dt) {
      if (!on) boot();
      t += dt;
      if (mode === 'drive') {
        // הג׳יפ עולה בשביל לאט, עם אורות, ועוצר
        const q = clamp((k.t - x0) / 4.6, 0, 1), e = 1 - (1 - q) * (1 - q), v = car && k.vehicle(car), c = { x: lerp(path.a.x, path.b.x, e), z: lerp(path.a.z, path.b.z, e) };
        if (v) k.V.teleport(car, { x: c.x, z: c.z, heading: Math.PI / 2 });
        const g = k.ground(me.x, me.z); T.hold({ x: me.x + 2.4, y: g + 2.2, z: me.z - 0.9, lx: lerp(c.x, me.x - 6, 0.4), ly: g + 0.9, lz: c.z, fov: 50 });
        if (q >= 1) { mode = 'walk'; if (car) k.V.setControls(car, { brake: 1 }); k.sound('doorOpen'); k.npc('gideon', { x: path.b.x + 4.6, z: path.b.z + 2.6, h: Math.PI / 2 }); k.after(0.4, () => k.sound('doorClose')); x0 = k.t; k.walk('gideon', [{ x: him.x, z: him.z }], { h: him.h, then: talk }); }
      }
      if (mode === 'walk') { k.look('gideon', { x: me.x, z: me.z }); T.hold(wide); if (k.t - x0 > 14) { k.npc('gideon', him); talk(); } }
      if (mode === 'come' || mode === 'drive' || mode === 'walk') { if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } }
      if (mode === 'done') return 'done';
      return 'hold';
    },
    interact() {
      if (mode !== 'take' || dist(E.pos(), him) > 3.4) return false;
      mode = 'got'; if (k.N) k.N.point('gideon', false); book.group.removeFromParent(); book.group.rotation.set(0, 0, 0); k.pose('carrySmall', { prop: book.group }); logAction(k.M, s, E, 'give', 'barak_book'); k.sound('place');
      k.note('הפנקס של גרשון ברק אצלך'); if (k.N) k.N.wave('gideon', true); k.dirty();
      k.after(2.2, () => { mode = 'done'; });
      return true;
    },
    target: () => (mode === 'take' && dist(E.pos(), him) > 3 ? { x: him.x + 1.2, z: him.z, radius: 1.3, label: 'גדעון' } : null),
    objective: () => (mode === 'take' ? (dist(E.pos(), him) <= 3.4 ? 'F — קח את הפנקס' : 'גש אל גדעון') : mode === 'got' ? 'הפנקס אצלך' : 'גדעון בדרך אליך'),
    save: () => (mode === 'take' ? { m: 1 } : null),
    debug: () => ({ mode, t }),
  };
}
export const STAGES = { m32_scope: seen(scopeStage), m32_flash: seen(flashStage), m32_gate: seen(gateStage) };
