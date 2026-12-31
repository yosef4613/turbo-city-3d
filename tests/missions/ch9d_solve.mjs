// הפתרון של כל משימה, במקשים: play(s, io) → true כשעשה משהו. s — המצב (st), io — מקשים, צעדים וצילום.
// סירה או רכב אל נקודה: n צעדים של 3 פריימים. vmax — קמ"ש. stop — עוצרים כשמגיעים
export const steer = (io, t, vmax, n = 30, o = {}) => io.ev(([t, vmax, n, o]) => {
  const T = window.__TC3D, A = T.api('player'); let d = 1e9;
  for (let i = 0; i < n; i++) { const p = A.position(), a = Math.atan2(t.x - p.x, -(t.z - p.z)) - p.heading, e = Math.atan2(Math.sin(a), Math.cos(a)); d = Math.hypot(t.x - p.x, t.z - p.z); const k = p.kmh || 0, v = Math.min(vmax, o.stop ? 2 + d * (o.stopK || 1.1) : vmax) * (Math.abs(e) > 0.9 ? 0.5 : 1);
    window.__k.set({ up: k < v, down: k > v + (o.over || 4), right: e > 0.06, left: e < -0.06, boost: !!o.boost, handbrake: !!o.jump }); T.simOnly(3); if (i % 6 === 5) T.render(); if (o.r && d < o.r) break; }
  window.__k.set({}); return d; }, [t, vmax, n, o]);
export const walk = (io, t, r = 1, o = {}) => io.ev(([t, r, o]) => { const T = window.__TC3D, P = T.api('player'), cam = T.api('render').camera(); let d = 0, still = 0, last = null;
  for (let i = 0; i < (o.n || 200); i++) { const p = P.position(), dx = t.x - p.x, dz = t.z - p.z; d = Math.hypot(dx, dz); if (d < r) break; const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), a = Math.atan2(dx, -dz) - yaw + (still > 20 ? (still % 160 < 80 ? 1.2 : -1.2) : 0);
    window.__k.set({ up: Math.cos(a) > 0.38, down: Math.cos(a) < -0.38, right: Math.sin(a) > 0.38, left: Math.sin(a) < -0.38, boost: !!o.run }); T.stepOnly(4); const q = P.position(); still = last && Math.hypot(q.x - last.x, q.z - last.z) < 0.02 ? still + 4 : Math.max(0, still - 1); last = q; }
  window.__k.set({}); return d; }, [t, r, o]);
const board = async (io, vid) => { await io.ev((v) => { window.__TC3D.api('player').enter(v, true); }, vid); await io.run(10); };
const wd = (o, r, f) => ({ x: o.x + Math.cos(o.h) * r + Math.sin(o.h) * f, z: o.z + Math.sin(o.h) * r - Math.cos(o.h) * f });

let shotN = 0;
const m44 = { at: [955, 1192], async play(s, io) {
  const d = s.d; if (!d) return false;
  if (d.mode === 'go') { if (!s.vid) await board(io, d.small); return true; }
  if (d.mode === 'chase') {
    if (io.bad) { await io.run(300); return true; }
    const q = { r: (s.p.x - d.Y.x) * Math.cos(d.Y.h) + (s.p.z - d.Y.z) * Math.sin(d.Y.h), f: (s.p.x - d.Y.x) * Math.sin(d.Y.h) - (s.p.z - d.Y.z) * Math.cos(d.Y.h) }, sd = Math.sign(q.r) || 1, D = Math.hypot(s.p.x - d.Y.x, s.p.z - d.Y.z);
    if (d.near >= 1) { await io.shot('m44_close'); await io.tap('action'); await io.run(4); return true; }
    if (D > 30) { await steer(io, wd(d.Y, sd * 9, -16), 60, 12, { stop: true, stopK: 1 }); return true; }
    if (Math.abs(q.f) < 5 && Math.abs(q.r) < 6.2) { await io.set({ down: s.p.kmh > 4 }); await io.run(5); await io.set({}); return true; }
    await steer(io, Math.abs(q.f) > 9 || Math.abs(q.r) > 8 ? wd(d.Y, sd * 5.2, q.f < 0 ? -5 : 5) : wd(d.Y, sd * 4.4, 2), 11, 5, { stop: true, stopK: 1.2, over: 2 }); return true;
  }
  if (d.mode === 'leap') { await io.run(14); if (++shotN % 2 === 1 && shotN < 16) await io.shot('m44_leap'); return true; }
  if (d.mode === 'start') { if (io.bad) { await io.run(120); return true; } await io.set({ action: true }); await io.run(20); return true; }
  if (d.mode === 'clear') { await io.set({ down: true }); await io.run(30); return true; }
  if (d.mode === 'sail') { await steer(io, d.way, d.n > 2 ? 18 : 34, 14, { r: 8 }); return true; }
  if (d.mode === 'park') { await steer(io, d.home, 9, 8, { stop: true, stopK: 0.9, over: 1 }); const D = Math.hypot(s.p.x - d.home.x, s.p.z - d.home.z); if (D < 3) { await io.set({ down: s.p.kmh > 3 }); await io.run(8); await io.set({}); } return true; }
  if (d.mode === 'rise') { await io.run(150); await io.shot('m44_rise'); return true; }
  return false;
} };
// ---------- m45 ----------
let hornN = 0, shN = {};
const once = async (io, n) => { if (!shN[n]) { shN[n] = 1; await io.shot(n); } };
const m45 = { at: [3868, 2528], async play(s, io) {
  const d = s.d; if (!d) return false;
  if (d.mode === 'go') { if (s.vid && s.vid !== d.truck) return false; await board(io, d.truck); return true; }
  if (d.mode === 'dark') { await io.run(60); await once(io, 'm45_dark' + Math.floor((hornN = (hornN + 1) % 40) / 4)); return d.dk < 2; }
  if (d.mode === 'talk') { await io.run(50); await once(io, 'm45_dawn' + (hornN++ % 12)); return true; }
  if (d.mode === 'home') { await io.run(60); await once(io, 'm45_home' + (hornN++ % 6)); return true; }
  if (d.mode !== 'lead') return false; if (!s.vid) { await io.tap('use'); await io.run(60); return true; }
  if (io.bad) { await io.set({ horn: true }); await io.run(40); await io.set({}); return true; }
  if (d.fear > 0.6) { await io.set({ down: s.p.kmh > 1 }); await io.run(s.p.kmh > 6 ? 20 : 8); await io.set({}); /* לא לוחצים עד רוורס: המכלית נסעה אל הפילים */ if (s.p.kmh > 2) return true; if (s.p.kmh < 2) await io.tap('action'); await io.run(60); return true; }
  if (d.calf || d.gap > 34) { await io.set({ down: s.p.kmh > 3 }); await io.run(20); await io.set({}); if (d.calf) await once(io, 'm45_calf'); return true; }
  if (/אריות|מנוע/.test(s.a.obj)) { if (d.ready) { await io.tap('action'); await io.run(10); return true; } await io.set({ down: s.p.kmh > 1 }); await io.run(10); await io.set({}); return true; }
  await steer(io, d.next, 13, 22, { over: 2 }); if (d.s % 90 < 12) await once(io, 'm45_road' + Math.floor(d.s / 90)); return true;
} };
// ---------- m47 ----------
const m47 = { at: [1640, 1268], async play(s, io) {
  const d = s.d;
  if (s.a.step === 'm47.s1') { const r = await io.ev(() => { const T = window.__TC3D, R = T.api('city').rooms(), a = T.api('missions').active(); return { st: R.state(), b: R.building(), acts: R.actions ? R.actions().map((q) => q.id) : [], t: a && a.target }; });
    if (r.st !== 'in') { if (s.a.target && !globalThis.in47) { const D = await walk(io, s.a.target, 1.2, { n: 120 }); globalThis.w47 = (globalThis.w47 || 0) + 1; if (globalThis.w47 > 12 || D < 1.3) { globalThis.in47 = 1; await io.ev(async () => { await window.__TC3D.api('city').rooms().enter('twins', { force: true }); }); } } await io.run(40); return true; }
    globalThis.r47 = (globalThis.r47 || 0) + 1; if (globalThis.r47 < 3) { await io.shot('m47_lobby'); } await io.ev(() => { const T = window.__TC3D, R = T.api('city').rooms(); const id = R.actions && R.actions().map((q) => q.id).find((q) => /^m47/.test(q)); if (id && R.run) R.run(id); }); await io.set({ up: true }); await io.run(20); await io.set({}); await io.tap('action'); await io.run(40); return true; }
  if (!d) return false;
  if (d.mode === 'look') { await walk(io, d.glass, 0.8, { n: 60 }); await io.tap('action'); await io.run(10); return true; }
  if (d.mode === 'down') { await io.run(50); await once(io, 'm47_down' + (hornN++ % 4)); return true; }
  if (d.mode === 'lower') { await walk(io, d.win, 0.7, { n: 60 }); await io.set({ action: true }); await io.run(60); if (d.low > 0.5) await once(io, 'm47_lower'); return true; }
  if (d.mode === 'catch') { await io.set({}); for (let i = 0; i < 60; i++) { await io.ev(() => window.__TC3D.stepOnly(2)); const q = await io.st(); if (q.d && q.d.good) { await once(io, 'm47_catch'); await io.tap('action'); break; } } await io.run(4); return true; }
  if (d.mode === 'pull') { const go = io.bad ? true : d.gust === 0; await io.set({ action: go }); await io.run(d.gust || !go ? 8 : 12); if (d.gust === 2) await once(io, 'm47_gust' + Math.floor(d.p * 4)); else if (go) await once(io, 'm47_pull' + Math.floor(d.p * 4)); if (io.bad && d.strain === 0) { await io.set({}); await io.run(4); } return true; }
  if (d.mode === 'in' || d.mode === 'talk') { await io.run(60); await once(io, 'm47_in' + (hornN++ % 8)); return true; }
  return false;
} };
// ---------- m48 ----------
const m48 = { at: [1878, 236], async play(s, io) {
  const d = s.d; if (!d) return false;
  if (s.a.step === 'm48.s1') {
    if (d.mode === 'go') { if (!d.ride) { await io.run(30); return true; } const W48 = [{ x: 1892, z: 250 }, { x: 1892, z: 261.7 }, { x: 1910.1, z: 261.7 }]; let w = globalThis.i48 || 0; const near = Math.hypot(s.p.x - d.ride.x, s.p.z - d.ride.z); if (w < W48.length) { const D = await walk(io, W48[w], 1.2, { n: 40 }); if (D < 1.6) globalThis.i48 = w + 1; } else await walk(io, d.ride, 0.6, { n: 25 }); globalThis.g48 = (globalThis.g48 || 0) + 1; if (globalThis.g48 % 8 === 0) console.log('      ברגל אל הסוסה', JSON.stringify([s.p.x | 0, s.p.z | 0, w, near | 0])); if (near < 3) { await io.tap('use'); await io.run(20); } return true; }
    if (!s.vid) { await io.tap('use'); await io.run(30); return true; } if (io.bad && d.me > 40) { await io.set({ down: s.p.kmh > 2 }); await io.run(60); return true; }
    globalThis.z48 = s.p.kmh < 1.5 ? (globalThis.z48 || 0) + 1 : 0; if (globalThis.z48 > 3) { globalThis.z48 = 0; await io.set({ down: true, left: Math.random() > 0.5 }); await io.run(50); await io.set({ up: true, right: true }); await io.run(25); await io.set({}); return true; } const F = d.fences.find((q) => q - d.me > 0 && q - d.me < 7.5); await steer(io, s.p.x > 1896 && s.p.z > 252 ? (s.p.z > 262.5 ? (Math.abs(s.p.x - 1910.3) < 1.6 ? { x: 1910.1, z: 259 } : { x: 1910.6, z: 267 }) : { x: 1892, z: 261.7 }) : d.next, 60, F ? 3 : 10, { boost: true, jump: !!F }); if (F) await once(io, 'm48_jump' + Math.round(F)); else if (d.gap < 40) await once(io, 'm48_run' + Math.floor(d.me / 100)); return true;
  }
  if (d.mode === 'off') { await io.set({ down: s.p.kmh > 2 }); await io.run(20); await io.set({}); await io.tap('use'); await io.run(40); return true; }
  if (d.mode === 'near') { if (io.bad) { await walk(io, d.b, 1, { n: 30, run: true }); if (d.d < 1.6) await io.run(20); return true; } if (d.d < 2.8) { await io.set({}); await once(io, 'm48_near'); await io.tap('action'); await io.run(20); return true; } if (d.ph !== 'eat' && d.d < 18) { await io.set({}); await io.run(6); await once(io, 'm48_alert'); return true; } await walk(io, d.b, 2.2, { n: d.d > 20 ? 20 : 2 }); return true; }
  if (d.mode === 'feed' || d.mode === 'talk') { await io.run(60); await once(io, `m48_${d.mode}${hornN++ % 14}`); return true; }
  return false;
} };
export const SOLVE = { m44, m45, m47, m48 };
