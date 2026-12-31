// הידיים של השחקן בפרקים 7–8 (m31–m42): מה לוחצים בכל שלב, במקשים אמיתיים בלבד (h של human.mjs). בלי קפיצות ובלי enter() בפקודה.
// המהלכים עצמם לקוחים מ-ch7_play.mjs ו-ch8_play.mjs; כאן הוצאו מהם כל הקיצורים. הם יודעים את התשובה (debug של הבמה), ולכן לא מודדים "האם שחקן היה מבין" — את זה רואים בצילומים.
import { nroad } from '../../../src/shared/north.js';
import '../../../src/shared/terrain.js';
export async function makeMoves(h, { has = () => false } = {}) {
const ev = h.ev, console = { log: (...q) => h.log(...q) }, help = (t) => h.note('עזרתי לשחקן: ' + t);
const install = () => ev(() => { const H = window.__H, T = window.__TC3D; if (window.__k) return; const keys = ['left', 'right', 'up', 'down', 'action', 'boost', 'handbrake']; let kn = 0; window.__k = { set(o) { if (++kn % 40 === 0) H.off(); for (const a of keys) o[a] ? H.hold(a) : H.release(a); }, run(n) { for (let i = 0; i < n; i += 5) H.step(5); }, tap(a) { H.tap(a, 3); } }; });
let acc = 0; const run = async (n) => { await ev((n) => window.__k.run(n), n); if ((acc += n) >= 60) { acc = 0; await h.pull(); } };
const set = (o) => ev((o) => window.__k.set(o), o), tap = async (a) => { await ev((a) => window.__k.tap(a), a); await h.pull(); }, shot = (n) => h.shot(n);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const st = () => ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active(), p = T.api('player').position(), g = window.__st7; return { a: a && { id: a.id, step: a.stepId, phase: a.phase || '', obj: a.objective || '', target: a.target, intro: !!a.intro }, p: { x: p.x, z: p.z }, vid: T.api('player').vehicle(), d: g && a && !a.intro && g.debug ? g.debug() : null, say: !!(M.speaking && M.speaking()) }; });
// הליכה במקשים אל נקודה
async function walk(t, r = 1) {
  return ev(([t, r]) => { const T = window.__TC3D, P = T.api('player'), cam = T.api('render').camera(); let still = 0, last = null, d = 0;
    for (let i = 0; i < 700; i++) { const p = P.position(), dx = t.x - p.x, dz = t.z - p.z; d = Math.hypot(dx, dz); if (d < r) break; const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), a = Math.atan2(dx, -dz) - yaw + (still > 20 ? (still % 160 < 80 ? 1.3 : -1.3) : 0);
      window.__k.set({ up: Math.cos(a) > 0.38, down: Math.cos(a) < -0.38, right: Math.sin(a) > 0.38, left: Math.sin(a) < -0.38, boost: d > 8 }); window.__H.step(4);
      const q = P.position(); if (last && Math.hypot(q.x - last.x, q.z - last.z) < 0.02) still += 4; else still = Math.max(0, still - 1); last = q; }
    window.__k.set({}); return d; }, [t, r]);
}
let nScope = 0, far2 = false;
async function play7(s, bad) {
  const d = s.d;
  if (s.a.step === 'm31.s2' && d && d.mode === 'aim') {
    const g = d.gates[d.n], nx = d.gates[d.n + 1], S = d.ship, D = Math.hypot(g.x - S.x, g.z - S.z);
    let to = Math.atan2(g.x - S.x, -(g.z - S.z)); if (nx && D < 45) to = Math.atan2(nx.x - S.x, -(nx.z - S.z));
    const want = bad ? { x: S.x + 90, z: S.z - 120 } : { x: S.x + Math.sin(to) * 120, z: S.z - Math.cos(to) * 120 }, dx = want.x - d.aim.x, dz = want.z - d.aim.z, h = d.camH, r = Math.cos(h) * dx + Math.sin(h) * dz, f = Math.sin(h) * dx - Math.cos(h) * dz;
    await set({ right: r > 6, left: r < -6, up: f > 6, down: f < -6 }); await run(6); return true;
  }
  if (s.a.step === 'm32.s2' && d && d.mode === 'look' && d.goal) { const x = d.goal.u - d.u, y = d.goal.v - d.v; await set({ right: x > 0.8, left: x < -0.8, up: y > 0.8, down: y < -0.8 }); await run(4); return true; }
  if (s.a.step === 'm32.s3' && d && d.mode === 'mine') {
    const i = d.mine.length, v = bad ? 1 - d.word[i] : d.word[i];
    await set({}); await run(6); await set({ action: true }); await run(v ? 32 : 8); await set({}); await run(4); return true;
  }
  if (d && d.b && (d.mode === 'sail' || d.mode === 'ready')) {
    const b = d.b, T = (r, f) => Math.atan2(r - b.r, f - b.f); let h = b.h, o = {};
    if (s.a.step === 'm33.s3') h = T(0, 1.75);
    else if (s.a.step === 'm33.s5') { h = T(0, 1.75); if (d.off && !bad) o.down = true; if (bad) o.up = true; }
    else if (s.a.step === 'm33.s6') h = bad ? T(0.6, 0.1) : Math.abs(b.r) > 0.1 && b.f < -0.2 ? T(-0.05, b.f + 0.45) : T(0, 1.6);
    const e = wrap(h - b.h); await set({ ...o, right: e > 0.06, left: e < -0.06 }); await run(3); return true;
  }
  // --- m34: סירה וכננת ---
  if (s.a.step === 'm34.s2' && d && d.mode === 'sail' && s.vid) { // ישר לפי החץ, כמו שחקן שסומך עליו
    const w = d.way, D = Math.hypot(w.x - s.p.x, w.z - s.p.z), last = d.n === (d.last ?? 3) || /התורן|הנשר/.test(w.label || '');
    if (D > 45) { await h.driveTo(w, { pts: [[s.p.x, s.p.z], [w.x, w.z]], stopShort: 25, speed: 15, max: 60 * 45 }); return true; }
    const v = await ev(() => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v && { h: v.heading, s: v.speed }; }); if (!v) return false;
    const e = wrap(Math.atan2(w.x - s.p.x, -(w.z - s.p.z)) - v.h); await set({ up: v.s < (last ? 5 : 10), down: last && D < 30 && v.s > 3, right: e > 0.08, left: e < -0.08 }); await run(6); return true;
  }
  if (s.a.step === 'm34.s3' && d && d.mode === 'lift') { const w = d.wave; await set({ action: bad ? true : !(w.on || w.soon) }); await run(6); return true; }
  // --- m35: מסוק עם מטען ---
  const longWay = has('long'); if (d && d.road === 'long' && d.s && Math.hypot(d.s.x - d.way.long2.x, d.s.z - d.way.long2.z) < 65) far2 = true;
  if (s.a.step === 'm35.s2' && d && d.mode === 'cut') { await set({}); await run(10); return true; }
  if (s.a.step === 'm35.s2' && d && d.gust > 0 && d.gust < 5.8 && !bad) { const v = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return v ? v.speed : 0; }, d.s.vid); await set({ down: v > 1.5, up: v < -1.5 }); await run(4); return true; }
  if (s.a.step === 'm35.s2' && d && d.s && /hook|fly|hill|place/.test(d.mode)) {
    const q = d.s, L = d.L, to = d.mode === 'hook' ? d.cradle : d.mode === 'hill' && (d.road !== 'short') && !(d.road === 'long' && Math.hypot(q.x - d.way.long2.x, q.z - d.way.long2.z) < 65) && !far2 ? (!d.road ? (longWay ? d.way.long : d.way.short) : d.way.long2) : d.site, dx = to.x - (d.mode === 'place' ? q.x : q.x), dz = to.z - q.z, D = Math.hypot(dx, dz), o = {};
    const wantY = d.mode === 'hook' ? d.cradle.y + d.LH + 7 : d.mode === 'fly' ? 60 : d.mode === 'hill' ? Math.max(q.y - q.agl + 32, d.top + d.LH + d.ROPE + 12 - D * 0.12) : d.top + d.LH + d.ROPE + (D < 2.5 && L.a < 0.12 ? 0.4 : 5);
    const h = Math.atan2(dx, -dz), e = D > 5 ? wrap(h - q.heading) : 0, v = q.kmh / 3.6, f = Math.sin(q.heading) * dx - Math.cos(q.heading) * dz, want = Math.max(-3, Math.min(bad ? 30 : 16, f * 0.22));
    o.right = e > 0.06; o.left = e < -0.06; const vf = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return v ? v.speed : 0; }, q.vid);
    if (Math.abs(e) < 0.7 || D < 5) { o.up = vf < want - 0.3; o.down = vf > want + 0.5; } o.boost = q.y < wantY - 0.6 && q.vs < 3.5; o.handbrake = q.y > wantY + 0.7 && q.vs > -(q.y - wantY > 8 ? 4 : 1.2); void v;
    await set(o); await run(4); return true;
  }
  // --- m36: פנסים, ואור מעל אור ---
  if (s.a.step === 'm36.s2' && d && d.mode === 'aim') { if (bad) { await set({}); await tap('action'); await run(20); return true; } if (d.on && Math.abs(d.yaw) < 0.03 && Math.abs(d.pit) < 0.03) { await set({}); await tap('action'); await run(6); return true; } await set({ right: d.yaw < -0.02, left: d.yaw > 0.02, up: d.pit < -0.02, down: d.pit > 0.02 }); await run(3); return true; }
  if (s.a.step === 'm36.s3' && d && d.mode === 'steer') { const x = d.u + d.v * 0.8; await set(bad ? { right: true } : { right: x < -2, left: x > 2 }); await run(5); return true; }
  return false;
}
// הצעד הבא במשחקון, לפי המצב שהבמה חושפת
async function play8(s, bad) {
  const d = s.d; if (!d) return false;
  // ניווט: נוסעים לאורך הדרך עצמה (כמו מי שקורא את האבנים). bad — נכנסים לכל מבוי סתום
  if (s.a.step === 'm37.s2' && d.mode === 'road') {
    if (/^F — /.test(s.a.obj)) return false;
    if (d.n === 2 && !d.clean && Math.hypot(s.p.x - d.next.x, s.p.z - d.next.z) < 14) { if (s.vid) { await tap('use'); await run(110); } else await walk({ x: d.next.x + 0.9, z: d.next.z + 1.1 }, 1.6); await run(6); return true; }
    if (!s.vid) { await h.nearestCar(80); return true; }
    let to = null; if (bad && roadBad < 3) { const w = [['n8t', 1], ['n8x', 2], ['n8y', 3]][roadBad]; if (d.n >= Math.min(4, w[1] + 1) || (w[1] === 2 && d.n >= 3)) to = w[0]; }
    if (to) { await follow(to, true); await run(60); await shot('dead_' + to); await follow(to, false); roadBad++; return true; }
    await follow('main', true, 24); return true;
  }
  if (s.a.step === 'm38.s2' && d.end) { const t = s.a.target || d.end; if (s.vid) { await tap('use'); await run(100); return true; } await walk(t, 2.5); await run(20); return true; }
  if (s.a.step === 'm38.s3' && d.G) {
    if (s.vid) { await tap('use'); await run(110); return true; }
    if (d.mode === 'hold') { await set({ action: true }); await run(20); return true; } await set({});
    if (bad && waterBad < 6) { const L = { 0: 'c', 1: 'b', 2: 'a', 3: 'a', 4: 'c', 5: 'b' }[waterBad]; const P = GATE8[L]; await walk(P, 1); await set({ action: true }); await run(130); await set({}); await run(60); waterBad++; await shot('water_bad' + waterBad); return true; }
    if (bad && d.jam && !logBad) { logBad = 1; await walk(LOG8, 1.2); await tap('action'); await run(60); await shot('log_wet'); return true; }
    if (!d.at) { await run(40); return true; } if (d.near !== d.want) { await walk(d.at, 0.8); await run(4); return true; } await set({ action: true }); await run(d.want === 'log' ? 260 : 120); await set({}); await run(10); return true;
  }
  if (s.a.step === 'm41.s1' && d.open) { await ev(() => { const b = [...document.querySelectorAll('.opts .btn')]; if (b[0]) b[0].click(); }); await run(30); return true; }
  if (s.a.step === 'm41.s2') {
    if (d.mode === 'fix') { await set({ down: true }); await run(5); await set({}); await run(40); return true; }
    if (d.mode === 'place') {
      let c = d.adv ? d.adv.c : null; if (c == null) { await set({ down: true }); await run(5); await set({}); await run(60); return true; }
      if (bad && badTry < 7) c = [5, 0, 3, 3, 3, 0, 5][badTry]; // מקומות קבועים, גם כשהם לא טובים: סירוב, או נטייה
      if (d.col !== c) { await set({ right: d.col < c, left: d.col > c }); await run(5); await set({}); await run(5); return true; }
      await run(50); await tap('action'); await run(40); if (bad && badTry < 7) { badTry++; await shot('load_bad' + badTry); } return true;
    }
  }
  if (s.a.step === 'm39.s1') {
    if (d.mode === 'take') { await walk(d.near, 2.2); await tap('action'); await run(30); return true; }
    if (d.mode === 'board') { if (s.vid) { await run(20); return true; } await walk({ x: d.pad.x - 2.4, z: d.pad.z + 0.6 }, 1.2); await tap('use'); await run(90); if (!(await st()).vid) { console.log('      E לא הכניס למטוס'); help('E לא הכניס לרכב, גם אחרי שהלכנו אליו'); await h.enterCar(d.vid); await run(60); } return true; }
  }
  if (s.a.step === 'm39.s2' && d.s) { const f = d.s; await set({ up: f.ground, boost: f.kmh > 97 && f.agl < 30 }); await run(16); return true; }
  if (s.a.step === 'm39.s3' && d.mode === 'fly' && d.s) { await pilot(bad && d.passN < 3 ? -1 : 3); return true; }
  if (s.a.step === 'm40.s2' && d.mode === 'push' && d.b) { await boat(d.n, bad && d.n === 1 && ramT++ < 12); return true; }
  // m42: המפלסת. bad — נוסעים עם הכף למעלה, ונכנסים לערמה בלי תנופה
  if (s.a.step === 'm42.s1' && d.mode === 'in' && d.vid) { if (s.vid && s.vid !== d.vid) { await tap('use'); await run(90); return true; } await board(d.vid); return true; }
  if (s.a.step === 'm42.s2' && d.mode === 'plow') {
    if (!s.vid) { await board(d.vid); return true; } const lazy = bad && lazyN++ < 5; if (!d.down && !lazy) { await tap('action'); await run(20); return true; }
    if (d.block > 3.8) { await set({ down: true }); await run(bad ? 30 : 70); await set({}); return true; } const br = Math.abs(s.p.x - 1343) < 4 && s.p.z < -796 && s.p.z > -868; await steer(PLOWP, br ? 14 : 25, 14, 5.5); return true;
  }
  if (s.a.step === 'm42.s3' && d.mode === 'drive') {
    if (!s.vid) { await board(d.vid); return true; } if (d.gap > 40) { await set({ down: true }); await run(60); await set({}); await tap('action'); await run(120); return true; }
    const br = Math.abs(s.p.x - 1343) < 4 && s.p.z < -794 && s.p.z > -868; await steer(PLOWP.slice().reverse(), br ? 14 : bad && lazyN < 30 && lazyN++ ? 60 : 24, 16, 5.5); return true;
  }
  if (s.a.step === 'm42.s4' && d.mode === 'take') { await walk(d.at, 1.4); await tap('action'); await run(30); return true; }
  if (s.a.step === 'm42.s5' && d.mode === 'mine') { for (const n of [6, 40, 6]) { await set({ action: true }); await run(n); await set({}); await run(20); } await run(130); return true; }
  // השיירה: עולים למשאית בעצמנו (הולכים אליה ו-E), ואז נוהגים את כל הדרך, בלי קיצור. bad — דוהרים על הגשר פעם אחת
  if (/^m41\.s[34]$/.test(s.a.step) && d.vid) {
    if (s.vid && s.vid !== d.vid) { await tap('use'); await run(100); return true; }
    if (!s.vid) { const v = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return { x: v.x, z: v.z, h: v.heading }; }, d.vid); const e = await walk({ x: v.x - Math.cos(v.h) * 2.2 + Math.sin(v.h) * 2, z: v.z - Math.sin(v.h) * 2.2 - Math.cos(v.h) * 2 }, 1.2); await tap('use'); await run(120); if (!(await st()).vid) { console.log('      E לא הכניס, מרחק', e.toFixed(1)); help('E לא הכניס לרכב, גם אחרי שהלכנו אליו'); await h.enterCar(d.vid); await run(90); } return true; }
    if (d.mode === 'cut') { await run(20); return true; }
    let P; if (s.a.step === 'm41.s3') { const r = h.net.route(s.p, d.end) || []; P = r.map((q) => (Array.isArray(q) ? q : [q.x, q.z])); P.push([d.end.x, d.end.z]); } else P = CONVOY;
    const fast = bad && !fastDone && d.on; const r = await steer(P, d.on ? (fast ? 42 : 14) : s.a.step === 'm41.s4' ? 34 : 30, d.on ? 40 : 90); if (d.on && !shotOn) { shotOn = 1; await shot('bridge_on'); } if (fast && r.stop) { fastDone = 1; await shot('bridge_wave'); } return true;
  }
  return false;
}
let noE = 0, fastDone = 0, shotOn = 0, badTry = 0, roadBad = 0, waterBad = 0, logBad = 0;
const GATE8 = { a: { x: 1263.95, z: -898.6 }, b: { x: 1264.6, z: -883.25 }, c: { x: 1280.9, z: -876.8 } }, LOG8 = { x: 1293.35, z: -865.5 };
// נהיגה במקשים לאורך דרך עפר. max — כמה מטרים בקריאה אחת
const PTS = { main: ['n8a', 'n8b', 'n8c', 'n8d'].flatMap((id, i) => nroad(id).pts.slice(i ? 1 : 0)), n8t: nroad('n8t').pts, n8x: nroad('n8x').pts, n8y: nroad('n8y').pts };
async function follow(id, fwd, max = 400) {
  const P = fwd ? PTS[id] : PTS[id].slice().reverse(); 
  return ev(([P, max]) => { const T = window.__TC3D, A = T.api('player'); let gone = 0, last = A.position(), still = 0; const st0 = T.api('missions').active();
    for (let i = 0; i < 500; i++) { const p = A.position(); gone += Math.hypot(p.x - last.x, p.z - last.z); still = Math.hypot(p.x - last.x, p.z - last.z) < 0.03 ? still + 1 : 0; last = p; let b = 0, bd = 1e9; P.forEach((q, k) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = k; } }); if (gone > max || still > 60 || b >= P.length - 3) break; const g = window.__st7 && window.__st7.debug(); if (max < 100 && g && g.n === 2 && !g.clean && Math.hypot(p.x - g.next.x, p.z - g.next.z) < 11) break;
      const t = P[Math.min(P.length - 1, b + 3)], a = Math.atan2(t[0] - p.x, -(t[1] - p.z)) - p.heading, e = Math.atan2(Math.sin(a), Math.cos(a)); window.__k.set({ up: p.kmh < (Math.abs(e) > 0.4 ? 16 : 30), down: p.kmh > 36, right: e > 0.05, left: e < -0.05 }); window.__H.step(4); }
    window.__k.set({ down: true }); window.__H.step(max > 100 ? 40 : 1); window.__k.set({}); return { gone, step: st0 && st0.stepId }; }, [P, max]);
}
const CONVOY = [...nroad('n8a').pts, ...nroad('n8t').pts.slice(1), [1343, -799], [1343, -816], [1343, -832], [1343, -848], [1343, -865], ...nroad('n8k').pts.slice().reverse().slice(0, -5)];
const PLOWP = [...nroad('n8a').pts, ...nroad('n8t').pts.slice(1), [1343, -799], [1343, -816], [1343, -832], [1343, -848], [1343, -865], ...nroad('n8k').pts.slice().reverse()];
let lazyN = 0;
async function board(vid) { if (!(await h.enterCar(vid))) help('לא נכנס לרכב המשימה'); await run(30); }
async function steer(P, vmax, n, look = 7) { // נהיגה במקשים לאורך נקודות, n צעדים של 4 פריימים
  return ev(([P, vmax, n, look]) => { const T = window.__TC3D, A = T.api('player'); let stop = false; const p00 = { ...A.position() };
    for (let i = 0; i < n; i++) { const p = A.position(); let b = 0, bd = 1e9; P.forEach((q, k) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = k; } }); const e0 = P[P.length - 1], last = Math.hypot(e0[0] - p.x, e0[1] - p.z); let k = b; while (k < P.length - 1 && Math.hypot(P[k][0] - p.x, P[k][1] - p.z) < look) k++; const t = P[k], a = Math.atan2(t[0] - p.x, -(t[1] - p.z)) - p.heading, e = Math.atan2(Math.sin(a), Math.cos(a)), v = last < 14 ? 6 : Math.abs(e) > 0.4 ? Math.min(vmax, 16) : vmax;
      window.__k.set({ up: p.kmh < v, down: p.kmh > v + 5, right: e > 0.05, left: e < -0.05 }); window.__H.step(4); const g = window.__st7 && window.__st7.debug(); if (g && g.stop) { stop = true; break; } }
    window.__k.set({}); const pe = A.position(); if (Math.hypot(pe.x - p00.x, pe.z - p00.z) < 1 && vmax > 0) { window.__k.set({ down: true, left: (window.__zig = !window.__zig) }); window.__H.step(110); window.__k.set({}); } return { stop }; }, [P, vmax, n, look]);
}
// סירה: מקיפים את הדוברה דרך נקודות במים, ואז דוחפים באמצע שלה. ram — דוהרים אליה מהצד הלא נכון
const AROUND = { 1: [[1352, -843], [1386, -842]], 2: [[1353, -846], [1334, -847], [1327, -824], [1302, -823]], 3: [[1334, -852], [1351, -853], [1358, -832], [1389, -830]] };
let wayN = 0, wayI = 0, ramT = 0;
async function boat(n, ram) {
  if (n !== wayN) { wayN = n; wayI = 0; }
  wayI = await ev(([n, W, i0, ram]) => { const T = window.__TC3D; let i = i0; for (let q = 0; q < 90; q++) { const d = window.__st7.debug(); if (d.mode !== 'push' || d.n !== n || !d.b) break; const S = d.S, b = d.b; let x = b.x, z = b.z; if (!ram && !d.behind.ok && d.on) { window.__k.set({ down: true }); window.__H.step(50); i = 0; W.forEach((p, k) => { if (Math.hypot(p[0] - S.x, p[1] - S.z) < Math.hypot(W[i][0] - S.x, W[i][1] - S.z)) i = k; }); continue; } if (!ram && !d.behind.ok) { if (i < W.length) { [x, z] = W[i]; if (Math.hypot(x - S.x, z - S.z) < 4) i++; } else { x = d.behind.x; z = d.behind.z; } } else if (!ram) i = W.length;
    const a = Math.atan2(x - S.x, -(z - S.z)) - S.h, e = Math.atan2(Math.sin(a), Math.cos(a)); window.__k.set({ up: Math.abs(e) < 1.1 || Math.abs(S.u) < 1, right: e > 0.08, left: e < -0.08 }); window.__H.step(2); } window.__k.set({}); return i; }, [n, AROUND[n] || [], wayI, ram]);
}
// טיס: מכוונים ב-A ו-D ומטילים ב-F כשהרוח תביא את הארגז לעיגול. n = -1 — מטילים רחוק בכוונה
async function pilot(n) {
  return ev((n) => { const T = window.__TC3D; let k = 0; for (let i = 0; i < 700; i++) { const d = window.__st7.debug(); if (d.mode !== 'fly' || !d.s) break; const s = d.s; if (d.aim) { const dx = d.aim.x - s.x, dz = d.aim.z - s.z, f = dx * Math.sin(s.heading) - dz * Math.cos(s.heading); if (f > 25) { const a = Math.atan2(dx, -dz) - s.heading, e = Math.atan2(Math.sin(a), Math.cos(a)); window.__k.set({ right: e > 0.04, left: e < -0.04 }); } else window.__k.set({}); }
    window.__H.step(2); const far = (s.x - 1340) * Math.sin(s.heading); if (n < 0 ? (k === 0 && far > -122) || (k === 1 && far > 60) : d.hit != null && d.hit < 6 && k < n) { const l = d.left; window.__k.tap('action'); if (window.__st7.debug().left < l) k++; } } window.__k.set({}); return k; }, n);
}

const act = async (bad) => { await install(); const s = await st(); if (!s.a || s.a.intro) return false; const r = await (+s.a.id.slice(1) < 37 ? play7(s, bad) : play8(s, bad)); if (!r) { await set({}); await h.pull(); } return r; };
return { act, st, set, run, tap, walk, install };
}
