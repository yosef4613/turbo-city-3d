// מרכז ההפצה D4 מבפנים (מחסן 234). אולם אחד גדול: חבילות יורדות בספירלה מהתקרה אל לולאה שנוסעת תמיד, ונופלות לכלובים לפי שכונה.
// מימין — קו 3, המיון הידני: משמרת אחת ביום משחק. מכוונים את המגלשה (ימינה ושמאלה) לפי מה שכתוב על החבילה, והקצב עולה.
// מהמשחק הקודם: המותג distribution, השכר של ACT-WH-1 (340) ובונוס "משמרת נקייה" 60 (040_C6_E6_D4_p520a.js). הציורים: distribution_draw.js
import * as THREE from 'three';
import { m } from './kit_mat.js';
import { RoomGeo } from './kit_geo.js';
import { expMat, cityMap } from './kit_signs.js';
import { sheet, sheetStep } from './civic_build.js';
import * as D from './distribution_draw.js';
const { PI, LOOP, HELIX, loopAt, helixAt, face, txt, BLK, RUB, STEEL, IRON, OR, WINE, WHITE, WOOD, HAZ, LAMP, GREEN, REDL } = D;

// שש השכונות של העיר (world.districts) והמקומות שלהן (world.poi): מה שכתוב על החבילות
export const AREAS = [
  { id: 'marina', name: 'המרינה והטיילת', color: '#1f86c9', poi: ['promenade', 'beach', 'marina', 'beach_wheel', 'sail_hotel'] },
  { id: 'oldtown', name: 'העיר העתיקה', color: '#c2532b', poi: ['old_town_market', 'fire_station', 'garage_turbo'] },
  { id: 'downtown', name: 'מרכז העסקים', color: '#6a4bb0', poi: ['city_hall', 'city_square', 'sky_tower', 'twin_towers', 'radio_station', 'mall', 'police_hq'] },
  { id: 'port_airport', name: 'הנמל והשדה', color: '#3c4a57', poi: ['airport_terminal', 'port_gate', 'port_containers'] },
  { id: 'island', name: 'האי', color: '#2f8f5b', poi: ['lighthouse', 'island_harbor'] },
  { id: 'suburbs', name: 'הפרברים', color: '#c08a12', poi: ['hospital', 'science_museum'] },
];
const N = 24, RATE = 12, FINE = 6, CLEAN = 60;
const S3 = { x: 11.5, z0: -23.4, scan: -14.4, junc: -9.3, end: -5.3, y: 1.02, X: [8.7, 11.5, 14.3], cz: -4.75 };
const CHX = [-11.2, -8.7, -6.2, -3.7, -1.2, 1.3];
const CLUES = [
  ['"סירה לבנה, רציף שלישי. אם הגעת לגלגל הענק, הלכת רחוק מדי"', 0], ['"סמטה צרה, הדלת הכחולה מול הדוכן של הזיתים"', 1], ['"קומה 40. לצלצל פעמיים, המעלית עייפה"', 2],
  ['"למסור לפני ההמראה. אחרי ההמראה כבר לא צריך"', 3], ['"אחרי הגשר הארוך, אצל הדייג שמדבר עם שחפים"', 4], ['"בית עם עץ לימון, מאחורי מוזיאון המדע"', 5],
];
const c3 = new THREE.Color(), tint = (h) => { c3.set(h); return c3.setRGB(Math.sqrt(c3.r), Math.sqrt(c3.g), Math.sqrt(c3.b)); };
const unit = (f) => { const g = new RoomGeo(300); g.room('*'); g.at(0, 0, 0, 0); f(g); return g.build().geo; };
const rnd = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (a, b, k) => a + (b - a) * k, wall = m('panel', '#c3c9c6');

export default (place) => {
  const G = { on: false, n: N, lanes: [AREAS[0], AREAS[1], AREAS[2]], sel: 1, items: [], count: [0, 0, 0], ok: 0, bad: 0, streak: 0, top: 0, pay: 0, flash: 0, flashOk: true, best: 0, doneToday: false };
  const sim = { s: 0, speed: 1, step: 0, trays: 46, list: [], sorted: [0, 0, 0, 0, 0, 0], chuteX: CHX, next: 0, stop: 0, dock: 0 }; sim.step = LOOP.L / sim.trays;
  let ims = null, labels = null, gate = 0, beamT = 0, loaded = 0, promptKey = '', leverA = 0;
  const day = (R) => (R.ctx.clock ? R.ctx.clock.day : 0), logoDraw = (bg) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (!(place.logo && place.logo(g, w * 0.04, h * 0.04, w * 0.92, h * 0.92))) { txt(g, 'מרכז', w / 2, h * 0.34, h * 0.24, D.DEEP); txt(g, 'ההפצה', w / 2, h * 0.64, h * 0.24, D.ORG); } };

  // ================= משמרת המיון =================
  const laneOf = (x) => S3.X[x];
  function startShift(R) {
    if (R.mem.day === day(R)) return 'המשמרת של היום כבר נעשתה. קו 3 פותח שוב מחר בבוקר.';
    const r = rnd(day(R) * 131 + 17 + (R.mem.n || 0) * 7), A = AREAS.slice(); for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [A[i], A[j]] = [A[j], A[i]]; }
    Object.assign(G, { on: true, lanes: A.slice(0, 3), sel: 1, items: [], count: [0, 0, 0], ok: 0, bad: 0, streak: 0, top: 0, pay: 0, t: 0, day: day(R), spawned: 0, next: 0.5, flash: 0, r, last: '' });
    R.locked = true; R.move({ x: 14.5, z: -11.2, yaw: -PI / 2 }); redrawAll(R); R.sfx('horn', { volume: 0.12 });
    const P = R.people.get('gedalia'); if (P) { P.anim.point(true); }
    R.after(0.12, () => { if (G.on) R.shot({ x: 11.5, y: 5.5, z: -0.45, fov: 63 }, { x: 11.5, y: 0.4, z: -10.4 }, 1e9); });
    return null;
  }
  const redrawAll = (R) => { for (const id of ['big', 'lane0', 'lane1', 'lane2']) R.redraw(id); };
  function spawn(R) {
    const i = G.spawned++, k = i / (N - 1), r = G.r, dest = i < 3 ? [1, 0, 2][i] : Math.floor(r() * 3), area = G.lanes[dest]; let text = area.name, hard = 0;
    if (i >= 6) { const L = area.poi.map((id) => (R.world.poi || []).find((p) => p.id === id)).filter(Boolean).map((p) => p.name).filter((n) => n !== G.last); if (L.length) { text = L[Math.floor(r() * L.length)]; G.last = text; } hard = i >= 14 && r() < 0.6 ? 2 : 1; }
    G.items.push({ dest, area, text, hard, z: S3.z0, x: S3.x, y: S3.y, lane: null, u: 0, v: mix(2.3, 3.3, k), w: 0.74 + r() * 0.16, h: 0.42 + r() * 0.16, d: 0.62 + r() * 0.12, k: Math.floor(r() * 5), label: null });
    G.next = mix(3.1, 1.75, k);
  }
  function judge(R, q) {
    const ok = q.lane === q.dest; G.count[q.lane]++; G.flash = 0.35; G.flashOk = ok;
    if (ok) { G.ok++; G.streak++; G.top = Math.max(G.top, G.streak); R.sfx('ding', { volume: 0.3, rate: 1 + Math.min(8, G.streak) * 0.05 }); } else { G.bad++; G.streak = 0; R.sfx('clank', { volume: 0.4 }); if (G.bad < 3) R.toast(`${q.text} שייך ל${q.area.name}`, 'info', 2400); }
    G.pay = Math.max(0, G.ok * RATE - G.bad * FINE); R.redraw('lane' + q.lane); R.redraw('big');
  }
  function stepShift(R, dt) {
    const I = R.ctx.input; G.t += dt; if (G.flash > 0) G.flash -= dt;
    const d = (I.pressed('right') ? 1 : 0) - (I.pressed('left') ? 1 : 0); I.consume && (I.consume('right'), I.consume('left'));
    if (d) { const was = G.sel; G.sel = Math.max(0, Math.min(2, G.sel + d)); if (G.sel !== was) { R.sfx('click', { volume: 0.35 }); redrawAll(R); } }
    if (G.spawned < N && (G.next -= dt) <= 0) spawn(R);
    for (const q of G.items) {
      if (q.lane == null) { q.z += q.v * dt; if (q.z >= S3.junc) { q.lane = G.sel; q.u = 0; } } else { q.u += dt * q.v / 4.4; const u = Math.min(1, q.u); q.x = mix(S3.x, laneOf(q.lane), u); q.z = mix(S3.junc, S3.end, u); q.y = S3.y - u * 0.3 - Math.max(0, u - 0.86) * 2.6; if (q.u >= 1) { q.done = true; judge(R, q); } }
    }
    for (const q of G.items) if (q.done && q.label) { q.label.visible = false; q.label.used = false; q.label = null; } G.items = G.items.filter((q) => !q.done);
    const lead = G.items.find((q) => q.lane == null && q.z > S3.scan), key = (lead ? lead.text : '-') + G.sel + G.ok + G.bad;
    if (key !== promptKey || G.t % 1 < dt) { promptKey = key; R.call('ui', 'prompt', { keys: ['A', 'D'], text: lead ? `${lead.text} — לאן?` : 'לכוון את המגלשה', sub: `פתוח: ${G.lanes[G.sel].name} · ${G.ok + G.bad}/${N} · E לסיים` }); }
    if (I.pressed('use')) { I.consume('use'); endShift(R, true); return; }
    if (G.spawned >= N && !G.items.length) endShift(R, false);
  }
  function endShift(R, early) {
    if (!G.on) return; G.on = false; R.locked = false; R.shot(null, null, 0); R.call('ui', 'prompt', null); promptKey = ''; for (const q of G.items) if (q.label) { q.label.visible = false; q.label.used = false; } G.items = [];
    const P = R.people.get('gedalia'); if (P) P.anim.point(false); const M = R.mem, done = G.ok + G.bad; redrawAll(R);
    if (!done) { R.toast('המשמרת לא התחילה. קו 3 מחכה לך.', 'info'); return; }
    const clean = !early && G.bad === 0, pay = Math.max(0, G.ok * RATE - G.bad * FINE) + (clean ? CLEAN : 0), record = G.ok > (M.best || 0);
    M.day = G.day; M.n = (M.n || 0) + 1; M.total = (M.total || 0) + G.ok; if (record) M.best = G.ok; M.last = { ok: G.ok, bad: G.bad, pay }; G.best = M.best; G.doneToday = true; if (pay > 0) R.earn(pay, 'sorting'); R.sfx(pay > 0 ? 'coin' : 'click', { volume: 0.6 }); R.redraw('best'); redrawAll(R);
    R.emit('rooms:shift', { building: 'distribution', ok: G.ok, bad: G.bad, pay, early: !!early });
    sheet(R, { w: 620, h: 700, draw: D.slip({ ok: G.ok, bad: G.bad, n: N, streak: G.top, rate: RATE, fine: FINE, bonus: clean ? CLEAN : 0, pay, record, best: M.best }), done: () => R.say('gedalia', clean ? 'אפס טעויות! אני תולה את זה ליד מכונת התה.' : G.bad < 4 ? 'עבודה יפה. מחר אותה שעה, אותו קו.' : 'קורה. גם אני שלחתי פעם פסנתר למגדלור.') });
  }

  // ================= הלולאה והספירלה (תמיד) =================
  const CONV = { x0: 16.6, x1: HELIX.x + (HELIX.r0 + HELIX.r1) / 2, y: HELIX.top }, T1 = (CONV.x0 - CONV.x1) / 1.5, T2 = T1 + 9, T3 = T2 + 1.7, ex = { x: HELIX.x - (HELIX.r0 + HELIX.r1) / 2, z0: HELIX.z, z1: LOOP.cz + LOOP.r - 0.2 }, mergeS = ex.x - (LOOP.cx - LOOP.a), rs = rnd(77), P0 = {};
  const parcel = () => ({ mode: 'in', t: 0, area: Math.floor(rs() * 6), w: 0.4 + rs() * 0.26, h: 0.24 + rs() * 0.24, d: 0.4 + rs() * 0.2, k: Math.floor(rs() * 5) });
  function inAt(t, o) { if (t < T1) { o.x = mix(CONV.x0, CONV.x1, t / T1); o.y = CONV.y; o.z = HELIX.z; o.yaw = -PI / 2; } else if (t < T2) helixAt((t - T1) / (T2 - T1), o); else { const k = Math.min(1, (t - T2) / (T3 - T2)); o.x = ex.x; o.y = mix(HELIX.low, LOOP.y + 0.05, k); o.z = mix(ex.z0, ex.z1, k); o.yaw = PI; } return o; }
  const trayPos = (i, o) => loopAt(sim.s + i * sim.step, o), busy = new Set();
  function stepLoop(dt) {
    if (sim.stop > 0) { sim.stop -= dt; return; }
    const v = sim.speed * dt; sim.s = (sim.s + v) % LOOP.L; sim.dock += dt * 0.7; const T = dt * (0.6 + sim.speed * 0.4);
    if ((sim.next -= T) <= 0) { sim.next = 2.1 + rs() * 1.3; if (sim.list.length < 40) sim.list.push(parcel()); }
    busy.clear(); for (const p of sim.list) if (p.mode === 'tray') busy.add(p.tray);
    let waiting = 0;
    for (const p of sim.list) {
      if (p.mode === 'in') { const lim = T3 - waiting * 0.45; if (p.t + T < lim) p.t += T; else p.t = Math.max(p.t, lim); if (p.t > T2) waiting++; if (p.t >= T3 - 0.01) for (let i = 0; i < sim.trays; i++) { if (busy.has(i)) continue; const s = (sim.s + i * sim.step) % LOOP.L, e = s - mergeS; if (e >= 0 && e < v + 0.02) { p.mode = 'tray'; p.tray = i; p.t = 0; busy.add(i); waiting--; break; } } }
      else if (p.mode === 'tray') { p.t += dt; const s = (sim.s + p.tray * sim.step) % LOOP.L, e = LOOP.cx - LOOP.a + s - CHX[p.area]; if (s < LOOP.a * 2 && e >= 0 && e < v + 0.02 && p.t > 1) { p.mode = 'chute'; p.t = 0; sim.sorted[p.area]++; } }
      else p.t += dt;
    }
    sim.list = sim.list.filter((p) => p.mode !== 'chute' || p.t < 1.15);
  }
  // ---- הציור: שלוש רשתות מופעים (מגשים, קרטונים, סרט צבעוני) ----
  const M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(0, 0, 0, 'YXZ'), p4 = new THREE.Vector3(), s4 = new THREE.Vector3(); let nBox = 0;
  function box(x, y, z, yaw, w, h, d, k, tape, pitch = 0) { if (nBox >= 110) return; M4.compose(p4.set(x, y, z), q4.setFromEuler(e4.set(pitch, -yaw, 0)), s4.set(w, h, d)); ims.box.setMatrixAt(nBox, M4); ims.tape.setMatrixAt(nBox, M4); ims.box.setColorAt(nBox, tint(D.CARD[k])); ims.tape.setColorAt(nBox, tint(tape)); nBox++; }
  function draw(R) {
    nBox = 0; const o = P0;
    for (let i = 0; i < sim.trays; i++) { trayPos(i, o); M4.compose(p4.set(o.x, LOOP.y - 0.06, o.z), q4.setFromEuler(e4.set(0, -o.yaw, 0)), s4.set(1, 1, 1)); ims.tray.setMatrixAt(i, M4); } ims.tray.instanceMatrix.needsUpdate = true;
    for (const p of sim.list) {
      const tape = AREAS[p.area].color;
      if (p.mode === 'in') { inAt(p.t, o); box(o.x, o.y + 0.01, o.z, o.yaw, p.w, p.h, p.d, p.k, tape); }
      else if (p.mode === 'tray') { trayPos(p.tray, o); const k = Math.min(1, p.t / 0.25); box(o.x, LOOP.y + 0.02 + (1 - k) * 0.06, o.z - (1 - k) * 0.15, o.yaw, p.w, p.h, p.d, p.k, tape); }
      else { const k = Math.min(1, p.t / 1.1), z = mix(LOOP.cz + LOOP.r, -9.95, k), y = k < 0.75 ? mix(LOOP.y, 0.66, k / 0.75) : mix(0.66, 0.42, (k - 0.75) / 0.25); box(CHX[p.area], y, z, PI, p.w, p.h, p.d, p.k, tape, 0.22 * Math.sin(k * PI)); }
    }
    // הרציף: גלגלות אל תוך הטנדר
    for (let i = 0; i < 4; i++) { const u = (sim.dock / 6.4 + i / 4) % 1, x = mix(18.0, 24.4, u); box(x, 0.88 + u * 0.06, -16, PI / 2, 0.46 + (i % 3) * 0.06, 0.34 + (i % 2) * 0.12, 0.5, i, AREAS[(i * 2 + 1) % 6].color); }
    // קו 3
    for (const q of G.items) { box(q.x, q.y, q.z, PI, q.w, q.h, q.d, q.k, q.hard === 2 ? '#efe4cb' : q.area.color); label(q); }
    for (let l = 0; l < 3; l++) for (let j = 0; j < Math.min(8, G.count[l]); j++) box(S3.X[l] + ((j % 2) * 2 - 1) * 0.29, 0.18 + (j >> 2) * 0.36, S3.cz + ((j >> 1) % 2 ? 0.2 : -0.24), PI + ((j * 37) % 7 - 3) * 0.05, 0.5, 0.34, 0.38, (j + l) % 5, G.lanes[l].color);
    for (const k of ['box', 'tape']) { ims[k].count = nBox; ims[k].instanceMatrix.needsUpdate = true; ims[k].instanceColor.needsUpdate = true; }
    const P = R.props; if (P.gate) P.gate.rotation.y = gate; if (P.beam) { const on = G.on || (sim.dock % 3) < 2.2; P.beam.scale.set(1, on ? 0.35 + 0.65 * Math.abs(Math.sin(beamT * 5)) : 0.01, 1); }
  }
  // התווית על החבילה (קו 3): מדבקה לבנה עם השם, מצוירת פעם אחת לכל חבילה
  function label(q) {
    if (!q.label) { const L = labels.find((l) => !l.used); if (!L) return; L.used = true; L.visible = true; q.label = L; const g = L.cv.getContext('2d'), w = L.cv.width, h = L.cv.height; g.fillStyle = q.hard === 2 ? '#fbf7ec' : q.area.color; g.fillRect(0, 0, w, h); g.fillStyle = '#fbf7ec'; g.fillRect(6, 6, w - 12, h - 12); txt(g, q.text, w / 2, h * 0.52, h * 0.46, '#17191c', { w: 900, max: w * 0.9 }); L.material.map.needsUpdate = true; }
    q.label.position.set(q.x, q.y + q.h + 0.006, q.z); q.label.scale.set(q.w * 0.94, 1, q.d * 0.8);
  }

  // ================= ריהוט =================
  const line = (g, x0, z0, x1, z1, c = '#e8b81f') => g.flat(x0, z0, x1, z1, 0.012, m('flat', c), true);
  function slide(g, x0, y0, z0, x1, y1, z1, w, mt = STEEL, side = OR) { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, nx = -uz, nz = ux, h = w / 2, P = (e, s, dy) => [(e ? x1 : x0) + nx * s, (e ? y1 : y0) + dy, (e ? z1 : z0) + nz * s]; face(g, P(0, -h, 0), P(0, h, 0), P(1, h, 0), P(1, -h, 0), [0, 1, 0], mt, [[0, 0], [w, 0], [w, L], [0, L]]); for (const s of [-1, 1]) { const uv = [[0, 0], [L, 0], [L, 0.2], [0, 0.2]]; face(g, P(0, s * h, -0.16), P(1, s * h, -0.16), P(1, s * h, 0.15), P(0, s * h, 0.15), [nx * s, 0, nz * s], side, uv); face(g, P(0, s * (h - 0.03), 0), P(1, s * (h - 0.03), 0), P(1, s * (h - 0.03), 0.15), P(0, s * (h - 0.03), 0.15), [-nx * s, 0, -nz * s], mt, uv); g.rod(P(0, s * (h - 0.015), 0.15), P(1, s * (h - 0.015), 0.15), 0.022, STEEL, 5); g.rod([(x0 + x1) / 2 + nx * s * h, 0, (z0 + z1) / 2 + nz * s * h], [(x0 + x1) / 2 + nx * s * h, (y0 + y1) / 2, (z0 + z1) / 2 + nz * s * h], 0.035, IRON, 5); } }
  const furnish = {
    hall(K) {
      const g = K.G; g.at(0, 0, 0, 0); D.loopBody(g); D.helixBody(g);
      slide(g, ex.x, HELIX.low, ex.z0, ex.x, LOOP.y + 0.06, ex.z1 - 0.1, 0.8);
      K.solid(LOOP.cx, LOOP.cz, LOOP.a * 2 + LOOP.r * 2 + 1.1, LOOP.r * 2 + 1.1, 0, 1.1, { a: 0.5 });
      // המסוע העילי שמגיע מהרציף
      const cl = CONV.x0 - CONV.x1, cm = (CONV.x0 + CONV.x1) / 2; g.box(cm, CONV.y - 0.14, HELIX.z, cl + 0.4, 0.12, 0.76, RUB, { bottom: true }); for (const s of [-1, 1]) g.box(cm, CONV.y - 0.24, HELIX.z + s * 0.42, cl + 0.4, 0.36, 0.06, s > 0 ? OR : WINE, { bottom: true }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.rod([CONV.x1 + 1.5 + i * 3.7, CONV.y, HELIX.z + s * 0.44], [CONV.x1 + 1.5 + i * 3.7, 8.4, HELIX.z + s * 0.44], 0.02, IRON, 4);
      g.box(16.88, CONV.y - 0.35, HELIX.z, 0.1, 1.3, 1.5, HAZ, { bottom: true }); g.box(16.84, CONV.y - 0.2, HELIX.z, 0.08, 1.0, 1.1, BLK, { bottom: true });
      // הארון במרכז הלולאה, ולידו פנסי הסימון
      g.box(-11.2, 0, -16, 1.5, 1.9, 1.0, m('metal', '#5b2036', { gloss: 0.3 }), { bev: 0.03, front: m('rack', '#ffffff') }); for (let i = 0; i < 3; i++) g.cyl(-11.2, 1.9 + i * 0.17, -16, 0.09, 0.09, 0.16, [GREEN, LAMP, REDL][i], 12); g.box(1.2, 0, -16, 1.6, 0.95, 1.1, m('metal', '#8d969d', { gloss: 0.4 }), { bev: 0.03 }); g.rod([1.2, 1.1, -16.5], [1.2, 1.1, -15.5], 0.34, IRON, 16);
      // שש המגלשות והכלובים
      AREAS.forEach((A, i) => {
        const x = CHX[i]; g.at(0, 0, 0, 0); slide(g, x, LOOP.y, -12.0, x, 0.66, -10.35, 0.92, STEEL, m('flat', A.color, { gloss: 0.3 }));
        K.put([x, -9.85, PI], 1.36, 1.0, 1.05, (q) => { D.cage(q, 1.36, 1.0, 1.05); for (let j = 0; j < 6; j++) D.carton(q, ((j % 3) - 1) * 0.4, 0.17 + (j > 2 ? 0.34 : 0), (j % 2 ? 0.14 : -0.16), 0.38, 0.32, 0.42, i + j, A.color); q.box(0, 0.5, -0.5, 1.0, 0.34, 0.03, m('flat', A.color), { bottom: true }); });
        K.solid(x, -11.2, 1.0, 1.7, 0, 1.1, { a: 0.35 }); K.sign({ x, z: -9.33, y: 0.53, w: 0.96, h: 0.28, yaw: PI, draw: D.areaSign(A), key: 'a' + i, px: 320 });
        g.at(0, 0, 0, 0); for (const s of [-1, 1]) g.rod([x + s * 0.62, 1.0, -11.9], [x + s * 0.62, 2.9, -11.9], 0.03, IRON, 5); g.box(x, 2.35, -11.9, 2.2, 0.58, 0.06, m('flat', A.color), { bottom: true }); for (const s of [-1, 1]) K.sign({ x, z: -11.9 + s * 0.035, y: 2.37, w: 2.14, h: 0.53, yaw: s > 0 ? PI : 0, draw: D.areaSign(A), key: 'a' + i, px: 320 });
      });
      // קו 3: מסוע, קשת סורק, צומת ושלוש מגלשות
      g.at(0, 0, 0, 0); const len = S3.junc - S3.z0 + 0.4, mz = (S3.junc + S3.z0 - 0.4) / 2; g.box(S3.x, S3.y - 0.16, mz, 1.0, 0.15, len, RUB, { bottom: true }); for (const s of [-1, 1]) { g.box(S3.x + s * 0.56, S3.y - 0.3, mz, 0.1, 0.36, len, OR, { bottom: true }); for (let i = 0; i < 6; i++) g.box(S3.x + s * 0.5, 0, S3.z0 + 0.6 + i * 2.6, 0.08, 0.75, 0.08, IRON); }
      for (let i = 0; i < 26; i++) g.box(S3.x, S3.y - 0.012, S3.z0 + 0.3 + i * 0.52, 0.96, 0.015, 0.05, m('flat', '#3a3f45'), { ao: 1 }); K.solid(S3.x, mz, 1.3, len, 0, 1.0, { a: 0.4 });
      g.box(S3.x, 0, -23.75, 1.9, 2.5, 0.3, m('metal', '#59636b')); g.box(S3.x, S3.y - 0.1, -23.58, 1.3, 1.1, 0.06, BLK); for (let i = 0; i < 6; i++) g.box(S3.x - 0.55 + i * 0.22, S3.y + 0.2, -23.54, 0.2, 0.8, 0.02, m('flat', '#8a9299', { gloss: 0.4 }), { bottom: true });
      for (const s of [-1, 1]) g.box(S3.x + s * 0.86, 0, S3.scan, 0.24, 2.35, 0.5, m('metal', '#e8ecee', { gloss: 0.5 }), { bev: 0.03 }); g.box(S3.x, 2.2, S3.scan, 1.96, 0.36, 0.56, m('metal', '#e8ecee', { gloss: 0.5 }), { bev: 0.04, bottom: true }); g.box(S3.x, 2.19, S3.scan, 1.3, 0.02, 0.06, REDL, { bottom: true }); for (const s of [-1, 1]) g.box(S3.x + s * 0.735, 0.95, S3.scan, 0.01, 1.2, 0.05, REDL);
      K.sign({ text: 'סורק', x: S3.x, z: S3.scan + 0.285, y: 2.25, w: 0.9, h: 0.26, yaw: PI, bg: '#e8ecee', fg: '#a01f1f' });
      g.cyl(S3.x, 0, S3.junc, 0.3, 0.3, 0.86, IRON, 14); g.cyl(S3.x, 0.86, S3.junc, 0.8, 0.8, 0.1, WINE, 24);
      for (let i = 0; i < 3; i++) { const X = S3.X[i]; slide(g, mix(S3.x, X, 0.17), S3.y - 0.02, mix(S3.junc, S3.end, 0.17), X, 0.72, S3.end - 0.05, 0.94); }
      for (let i = 0; i < 3; i++) K.put([S3.X[i], S3.cz, PI], 0, 0, 0, (q) => D.cage(q, 1.45, 1.1, 1.0)); K.solid(S3.x, -6.6, 7.2, 5.0, 0, 1.0, { a: 0.35 });
      for (let i = 0; i < 3; i++) K.tv([S3.X[i], S3.cz + 0.62, PI], { w: 1.4, h: 0.6, y: 0.3, id: 'lane' + i, px: 320, fps: 0.5, draw: D.laneBoard(G, i) });
      g.at(0, 0, 0, 0); for (const s of [-1, 1]) g.box(S3.x + s * 2.5, 0, -16.6, 0.16, 4.9, 0.16, OR); g.box(S3.x, 4.75, -16.6, 5.2, 0.16, 0.2, OR, { bottom: true }); K.solid(S3.x - 2.5, -16.6, 0.2, 0.2); K.solid(S3.x + 2.5, -16.6, 0.2, 0.2);
      K.tv([S3.x, -16.45, PI], { w: 4.7, h: 1.9, y: 2.75, id: 'big', px: 640, fps: 5, draw: D.bigBoard(G, S3) });
      // עמדת הניתוב
      K.put([13.35, -11.2, PI / 2], 0.9, 0.55, 1.1, (q) => { q.box(0, 0, 0.06, 0.86, 0.92, 0.42, WINE, { bev: 0.03 }); q.box(0, 0.92, 0, 0.94, 0.08, 0.56, STEEL, { bev: 0.02 }); for (const [x, c] of [[-0.28, REDL], [0.28, GREEN]]) q.cyl(x, 1.0, -0.08, 0.055, 0.05, 0.03, c, 12); q.box(0, 0.3, -0.16, 0.5, 0.3, 0.02, HAZ); });
      K.prop('lever', [13.35, -11.2, PI / 2], (q) => { q.cyl(0, 0, 0, 0.05, 0.05, 0.05, IRON, 10); q.rod([0, 0.03, 0], [0, 0.34, 0], 0.018, STEEL, 6); q.ball(0, 0.37, 0, 0.05, 0.05, 0.05, m('flat', '#c8372d', { gloss: 0.6 }), 10, 7); }, { y: 1.0 });
      K.prop('gate', [S3.x, S3.junc, 0], (q) => { q.cyl(0, 0, 0, 0.72, 0.72, 0.045, m('metal', '#2b3036', { gloss: 0.4 }), 24); const Y = m('flat', '#ffd21f', { glow: 0.9 }); q.box(0, 0.045, -0.1, 0.16, 0.012, 0.6, Y); for (let i = 0; i < 8; i++) q.box(0, 0.045, 0.18 + i * 0.045, 0.52 - i * 0.065, 0.012, 0.046, Y); for (const s of [-1, 1]) q.box(s * 0.52, 0.04, 0, 0.05, 0.16, 0.86, OR); }, { y: 0.965 });
      K.prop('beam', [S3.x, S3.scan, 0], (q) => { q.box(0, 0, 0, 1.44, 1.15, 0.012, m('flat', '#ff3a2a', { glow: 1 }), { ao: 1 }); }, { y: 1.0 });
      // מדפים, משטחים וסימוני רצפה
      K.put([-4.4, -23.28, PI], 25.2, 1.1, 6.6, (q) => D.pallets(q, 10, 4, { seed: 5 })); K.put([-11.2, -0.72, 0], 10.2, 1.1, 5.0, (q) => D.pallets(q, 4, 3, { seed: 11 }));
      K.put([5.4, -0.9, 0], 1.3, 1.1, 1.1, (q) => { q.box(0, 0, 0, 1.2, 0.13, 1.0, WOOD); for (let i = 0; i < 6; i++) D.carton(q, ((i % 3) - 1) * 0.38, 0.13 + (i > 2 ? 0.42 : 0), 0, 0.36, 0.4, 0.84, i, ['#1f86c9', '#de6715'][i % 2]); });
      K.put([3.6, -1.1, 0.5], 0.6, 1.3, 0.3, (q) => { for (const s of [-1, 1]) q.box(s * 0.2, 0.07, -0.15, 0.16, 0.06, 1.1, m('metal', '#d8a514'), { bottom: true }); q.box(0, 0.05, 0.5, 0.56, 0.4, 0.22, m('metal', '#d8a514'), { bev: 0.03 }); q.rod([0, 0.45, 0.52], [0, 1.15, 0.78], 0.025, IRON, 6); q.rod([-0.17, 1.15, 0.78], [0.17, 1.15, 0.78], 0.025, BLK, 6); q.rod([-0.05, 0.08, 0.6], [0.05, 0.08, 0.6], 0.08, BLK, 10); });
      // הגורר של הכלובים, כלובים ריקים שמחכים, ודלפק הקבלה ליד הדלת
      K.put([-1.9, -5.9, PI / 2], 0.95, 1.6, 1.3, (q) => { q.box(0, 0.16, 0, 0.92, 0.42, 1.5, m('metal', '#e8b81f', { gloss: 0.4 }), { bev: 0.05, bottom: true }); q.box(0, 0.58, 0.35, 0.8, 0.1, 0.5, BLK, { bev: 0.03 }); q.box(0, 0.68, 0.62, 0.8, 0.5, 0.1, BLK, { bev: 0.04 }); q.rod([0, 0.55, -0.35], [0, 1.05, -0.15], 0.025, IRON, 6); q.rod([-0.18, 1.06, -0.14], [0.18, 1.06, -0.14], 0.03, BLK, 6); for (const sx of [-1, 1]) { q.box(sx * 0.3, 0.36, -0.765, 0.16, 0.1, 0.02, LAMP); } q.at(-1.9, -5.9, 0, 0); for (const x of [-0.48, 0.5]) for (const z of [-0.45, 0.45]) D.wheel(q, x, 0.17, z, 0.17, 0.12); });
      [[-3.7, 1], [-5.4, 3], [-7.1, 4]].forEach(([x, i]) => { K.put([x, -5.9, 0], 1.36, 1.0, 1.05, (q) => { D.cage(q, 1.36, 1.0, 1.05); for (let j = 0; j < 5; j++) D.carton(q, ((j % 3) - 1) * 0.4, 0.17 + (j > 2 ? 0.36 : 0), 0, 0.38, 0.34, 0.7, i + j, AREAS[i].color); q.box(-0.85, 0.2, 0, 0.36, 0.05, 0.06, IRON, { bottom: true }); }); K.sign({ x, z: -5.36, y: 0.5, w: 0.96, h: 0.28, yaw: PI, draw: D.areaSign(AREAS[i]), key: 'a' + i, px: 320 }); });
      for (const x of [-12.0, -13.5]) K.put([x, -5.9, 0], 1.36, 1.0, 1.05, (q) => D.cage(q, 1.36, 1.0, 1.05));
      K.counter([3.9, -3.7, PI], { w: 2.4, n: 1, color: '#8a3a16', top: '#f0d4ab', glow: '#ffb25a', body: '#c9a57a' });
      g.at(0, 0, 0, 0); for (const z of [-8.6, -3.2]) line(g, -16.4, z - 0.05, z < -5 ? 7.4 : 7.6, z + 0.05); line(g, 7.5, -8.65, 7.6, -3.15); for (const x of [-2.1, 2.0]) line(g, x, -3.2, x + 0.1, -0.2); line(g, 15.35, -13.4, 15.45, -3.2); for (let i = 0; i < 4; i++) { const x = -13 + i * 5; for (let k = 0; k < 6; k++) g.flat(x + k * 0.1, -5.9 - 0.3 + k * 0.05, x + 0.1 + k * 0.1, -5.9 + 0.3 - k * 0.05, 0.012, m('flat', '#e8b81f'), true); g.flat(x - 1.0, -6.0, x, -5.8, 0.012, m('flat', '#e8b81f'), true); }
      // קורות פלדה בתקרה, הלוגו הגדול ומטף
      for (let i = 0; i < 6; i++) { const x = -14 + i * 5.6; g.box(x, 7.7, -12, 0.2, 0.5, 23.8, m('metal', '#7c3a22', { gloss: 0.2 }), { bottom: true, ao: 1 }); }
      K.put(K.wall('e', 19, 0.06), 0, 0, 0, (q) => q.box(0, 3.3, 0, 3.5, 2.8, 0.08, m('flat', D.SAND), { bottom: true, ao: 1 })); { const p = K.wall('e', 19, 0.115); K.sign({ x: p.x, z: p.z, yaw: p.yaw, y: 3.38, w: 3.36, h: 2.64, draw: logoDraw(D.SAND), key: 'dlogo', px: 480 }); }
      { const p = K.wall('s', 12.0, 0.03); K.sign({ x: p.x, z: p.z, yaw: p.yaw, y: 3.5, w: 6.4, h: 0.95, text: 'כל חבילה מגיעה. בסוף.', bg: D.DEEP, fg: D.SAND, px: 512 }); }
      K.put(K.wall('s', 11.6, 0.12), 0.3, 0.2, 0.8, (q) => { q.cyl(0, 0.5, 0, 0.09, 0.09, 0.5, m('flat', '#d8281f', { gloss: 0.5 }), 12); q.cyl(0, 1.0, 0, 0.03, 0.03, 0.09, BLK, 8); });
      K.put([-13.9, -8.0, -PI / 2], 0.5, 0.4, 1.2, (q) => { q.box(0, 0, 0, 0.16, 1.05, 0.16, HAZ); q.cyl(0, 1.05, 0, 0.13, 0.13, 0.06, m('flat', '#f2b705'), 14); q.cyl(0, 1.11, 0, 0.1, 0.085, 0.07, m('flat', '#e02a1c', { glow: 0.35 }), 14); });
    },
    dock(K) {
      const g = K.G; K.put([25.3, -16, 0], 6.6, 2.2, 2.6, (q) => { q.at(25.3, -16, 0, 0); D.van(q); });
      for (const s of [-1, 1]) K.sign({ x: 24.3, z: -16 + s * 1.045, y: 1.25, w: 1.5, h: 1.18, yaw: s > 0 ? PI : 0, draw: logoDraw('#f3efe6'), key: 'dlogo2', px: 256 });
      // גלגלות אל הטנדר
      g.at(0, 0, 0, 0); for (const s of [-1, 1]) g.box(20.1, 0.76, -16 + s * 0.4, 4.6, 0.12, 0.06, OR, { bottom: true }); for (let i = 0; i < 18; i++) g.rod([17.95 + i * 0.255, 0.84, -16.37], [17.95 + i * 0.255, 0.84, -15.63], 0.035, STEEL, 7); for (const x of [18.2, 20.1, 22]) for (const s of [-1, 1]) g.box(x, 0, -16 + s * 0.4, 0.06, 0.78, 0.06, IRON); K.solid(20.1, -16, 4.6, 0.9, 0, 0.9);
      // שער הגלילה שמאחורי הטנדר, פסי בטיחות, פגושי גומי ומשטחים
      K.put(K.wall('e', 6, 0.05), 0, 0, 0, (q) => { q.box(0, 0, 0, 4.6, 4.2, 0.06, m('roller', '#c9ced2')); for (const s of [-1, 1]) q.box(s * 2.4, 0, 0, 0.24, 4.3, 0.14, HAZ); q.box(0, 4.2, 0, 5.04, 0.4, 0.3, IRON, { bottom: true }); });
      for (const z of [-17.5, -14.5]) line(g, 22.2, z - 0.05, 29.4, z + 0.05);
      K.put([18.7, -20.6, 0], 2.4, 1.1, 1.4, (q) => { q.box(0, 0, 0, 2.4, 0.13, 1.0, WOOD); for (let i = 0; i < 9; i++) D.carton(q, (i % 4 - 1.5) * 0.56, 0.13 + Math.floor(i / 4) * 0.44, 0, 0.52, 0.42, 0.84, i, AREAS[i % 6].color); });
      K.put([28.6, -20.8, 0], 1.9, 1.1, 2.4, (q) => { q.box(0, 0, 0, 1.2, 0.13, 1.0, WOOD); for (let i = 0; i < 4; i++) q.box(0, 0.15 + i * 0.16, 0, 1.2, 0.12, 1.0, WOOD, { bottom: true }); });
      K.prop('dbox', [18.1, -19.1, 0], (q) => D.carton(q, 0, 0, 0, 0.5, 0.42, 0.46, 1, '#de6715'), { y: 0.0 });
      { const p = K.wall('n', 6, 0.03); K.sign({ x: p.x, z: p.z, yaw: p.yaw, y: 3.0, w: 4.6, h: 0.8, text: 'רציף 1 · יוצא כל שעה', bg: D.ORG, fg: '#ffffff' }); }
      K.board(K.wall('s', 5, 0.03), { w: 1.6, h: 0.9 });
    },
    lost(K) {
      // מדפי החבילות שאף אחד לא בא לקחת
      K.shelf(K.wall('n', 5.9, 0.32), { kind: 'shelves', w: 4.6, h: 2.5, d: 0.6, n: 4, color: '#8a6a45', fill: ['#c89a62', '#b98a55', '#1f86c9', '#d6ad78', '#a87d4e', '#c2532b'] }); K.rackShelf(K.wall('e', 1.9, 0.36), { w: 3, h: 2.4, n: 4, color: '#6a1a34' });
      K.desk([-19.6, -14.9, 0], { w: 1.8, color: '#9a6b42', lamp: true, pcx: 0.35 });
      K.put([-22.4, -13.0, 0], 0.9, 0.8, 1.2, (q) => { q.box(0, 0, 0, 0.9, 0.16, 0.8, IRON, { bev: 0.02 }); q.box(0, 0.16, 0, 0.8, 0.02, 0.7, STEEL); q.box(0, 0.16, 0.36, 0.08, 0.95, 0.06, IRON); }); K.tv([-22.4, -12.72, 0], { w: 0.42, h: 0.24, y: 1.02, id: 'kg', px: 128, fps: 1, draw: (g, w, h, t, R) => { g.fillStyle = '#10180f'; g.fillRect(0, 0, w, h); txt(g, `${((R && R.dkg) || 0).toFixed(1)}`, w / 2, h * 0.52, h * 0.7, '#8dff7a'); } });
      { const p = K.wall('w', 10.0, 0.03); K.sign({ x: p.x, z: p.z, yaw: p.yaw, y: 1.75, w: 2.4, h: 0.55, text: 'חבילות אבודות', bg: '#2f4a3a', fg: '#ffe2a6' }); }
      K.prop('mbox', [-19.85, -14.95, 0.2], (q) => { D.carton(q, 0, 0, 0, 0.42, 0.3, 0.34, 2, '#efe4cb'); q.box(0.08, 0.1, -0.175, 0.2, 0.12, 0.004, WHITE); }, { y: 0.76 });
      K.plant([-17.6, -12.6, 0], { s: 0.9 });
      // מה שנשאר מאחור: מדף באמצע, מתקן מטריות, סוס נדנדה ארוז, שעון סבא וגלגל
      for (const s of [-1, 1]) K.rackShelf([-20.9 + s * 0.32, -19.4, s * PI / 2], { w: 3.4, h: 2.0, n: 4, d: 0.56, color: '#2f4a3a', fill: ['#c89a62', '#c2532b', '#d6ad78', '#1f86c9', '#e2c98f'] });
      K.put([-17.7, -19.0, -PI / 2], 1.0, 0.45, 1.1, (q) => { q.box(0, 0, 0, 1.0, 0.5, 0.4, IRON, { bev: 0.02 }); for (let i = 0; i < 8; i++) { const x = -0.42 + i * 0.12, c = m('fabric', ['#1f86c9', '#c2532b', '#24272b', '#2f8f5b', '#e2b23a'][i % 5]); q.cyl(x, 0.3, (i % 2 ? 0.08 : -0.08), 0.012, 0.045, 0.62, c, 8); q.rod([x, 0.92, (i % 2 ? 0.08 : -0.08)], [x + 0.02, 1.08, (i % 2 ? 0.08 : -0.08)], 0.012, WOOD, 5); } });
      K.put([-17.6, -21.2, -PI / 2], 0.6, 0.4, 2.1, (q) => { const w = m('veneer', '#5a3420', { gloss: 0.3 }); q.box(0, 0, 0, 0.6, 0.35, 0.4, w, { bev: 0.02 }); q.box(0, 0.35, 0, 0.46, 1.15, 0.32, w); q.box(0, 1.5, 0, 0.6, 0.6, 0.4, w, { bev: 0.05 }); q.box(0, 0.45, -0.165, 0.3, 0.95, 0.01, m('flat', '#1d2a30', { gloss: 0.9 })); q.box(0, 1.6, -0.205, 0.4, 0.4, 0.01, WHITE); q.box(0.0, 1.8, -0.213, 0.02, 0.15, 0.006, BLK, { bottom: true }); q.box(0.05, 1.79, -0.213, 0.12, 0.02, 0.006, BLK, { bottom: true }); });
      K.put([-23.9, -23.2, 0.4], 0.8, 0.6, 1.0, (q) => { const pap = m('fabric', '#c9a878'); q.ball(0, 0.55, 0, 0.42, 0.2, 0.18, pap, 12, 8); q.ball(-0.42, 0.85, 0, 0.17, 0.12, 0.1, pap, 10, 6); q.rod([-0.3, 0.62, 0], [-0.42, 0.85, 0], 0.09, pap, 8); for (const x of [-0.28, 0.28]) for (const z of [-0.12, 0.12]) q.rod([x, 0.5, z], [x * 1.3, 0.1, z * 1.3], 0.045, pap, 6); for (const z of [-0.17, 0.17]) q.box(0, 0.03, z, 1.0, 0.07, 0.05, WOOD); for (const x of [-0.15, 0.15]) q.box(x, 0.38, 0, 0.03, 0.38, 0.4, m('flat', '#c2532b')); });
      { const p = K.wall('s', 4.8, 0.03); K.sign({ x: p.x, z: p.z, yaw: p.yaw, y: 1.45, w: 2.0, h: 1.0, draw: (g, w, h) => { g.fillStyle = '#f7efd9'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f4a3a'; g.fillRect(0, 0, w, h * 0.22); txt(g, 'נמצאו השבוע', w / 2, h * 0.115, h * 0.13, '#ffe2a6'); ['14 מטריות (13 שחורות)', 'נעל שמאל, מידה 44', 'סוס נדנדה אחד, רגוע', 'שעון שמאחר ב-20 דקות'].forEach((q, i) => txt(g, '• ' + q, w * 0.94, h * (0.36 + i * 0.165), h * 0.105, '#2a2a2a', { a: 'right', w: 600 })); } }); }
    },
    control(K) {
      K.tv(K.wall('n', 6.1, 0.04), { w: 4.4, h: 2.0, y: 0.85, id: 'loop', px: 640, fps: 4, draw: D.loopScreen(sim, AREAS) });
      K.tv(K.wall('w', 5.4, 0.04), { w: 2.2, h: 1.5, y: 1.0, id: 'cmap', fps: 0.5, draw: cityMap({ title: 'הטנדרים בדרך', marks: (R, t) => AREAS.map((A, i) => { const p = (R.world.poi || []).find((q) => q.id === A.poi[0]) || { x: 2000, z: 2000 }, u = 0.5 + 0.5 * Math.sin(t * 0.05 + i * 1.3); return { x: 1160 + (p.x - 1160) * u, z: 2424 + (p.z - 2424) * u, r: 7, color: A.color, label: A.name }; }) }) });
      // שולחן בקרה ארוך מול הזכוכית אל האולם
      K.put([-17.75, -20.2, PI / 2], 5.6, 0.8, 0.95, (g) => { g.box(0, 0, 0, 5.6, 0.78, 0.7, m('metal', '#3a2a33', { gloss: 0.3 }), { bev: 0.02 }); g.box(0, 0.78, 0, 5.7, 0.06, 0.84, m('veneer', '#7a4a2e', { gloss: 0.3 }), { bev: 0.015 }); for (let i = 0; i < 18; i++) g.cyl(-1.4 + (i % 9) * 0.16, 0.84, 0.1 + Math.floor(i / 9) * 0.16, 0.04, 0.035, 0.025, [GREEN, REDL, LAMP, m('flat', '#3fa4ff', { glow: 0.8 })][(i * 7) % 4], 8); for (const x of [-2.2, 1.6]) g.box(x, 0.84, 0.16, 0.5, 0.02, 0.18, m('keys', '#c9ced3')); });
      for (const z of [-22, -18.6]) K.chair([-18.75, z, PI / 2], { kind: 'office', color: '#6a1a34' }); K.shelf(K.wall('s', 4.4, 0.24), { kind: 'rack', w: 0.8, h: 2.0 }); K.shelf(K.wall('s', 3.4, 0.24), { kind: 'rack', w: 0.8, h: 2.0 }); K.cooler([-17.6, -17.1, -PI / 2]);
      const g = K.G; g.at(0, 0, 0, 0); g.box(-25.0, 0, -19.6, 0.05, 0.95, 6.0, STEEL, { bottom: true }); K.solid(-25.0, -19.6, 0.08, 6.0, 0, 1);
    },
    break(K) {
      K.kitchen(K.wall('w', 3, 0.33), { w: 3.6, color: '#c2532b', top: '#3b3f45', splash: '#f0d4ab' }); K.fridge(K.wall('w', 5.4, 0.37), { color: '#e8d9b8' }); K.vending(K.wall('w', 6.7, 0.4), { color: '#6a1a34' });
      K.table([-22.4, -4.2, 0], { w: 2.4, d: 1.0, chairs: 3, color: '#c39a63', chairColor: '#c2532b' }); K.table([-22.4, -8.6, 0], { w: 1.3, round: true, chairs: 4, color: '#c39a63', chairColor: '#1f86c9' });
      K.sofa(K.wall('s', 5.2, 0.45), { w: 2.4, color: '#6a1a34' }); K.shelf(K.wall('n', 2.6, 0.24), { kind: 'lockers', w: 4.4, h: 1.95, d: 0.45, color: '#de6715' }); K.tv(K.wall('n', 7.4, 0.04), { w: 2.6, h: 1.7, y: 0.95, id: 'best', px: 420, fps: 0.3, draw: D.recordBoard() });
      K.put([-22.4, -4.2, 0], 0, 0, 0, (g) => { for (const [x, z] of [[-0.8, 0.2], [0.1, -0.25], [0.8, 0.15]]) g.cyl(x, 0.75, z, 0.045, 0.04, 0.1, m('flat', ['#c2532b', '#1f86c9', '#f4f1ea'][Math.abs(Math.round(x * 2)) % 3], { gloss: 0.5 }), 10); g.cyl(-0.3, 0.75, 0.05, 0.16, 0.19, 0.04, WHITE, 14); for (let i = 0; i < 5; i++) g.ball(-0.3 + Math.cos(i * 1.3) * 0.09, 0.81, 0.05 + Math.sin(i * 1.3) * 0.09, 0.05, 0.03, 0.05, m('flat', '#c98a3e'), 8, 5); });
      K.clock(K.wall('e', 9.6, 0.03), { y: 2.2 }); K.plant([-17.7, -0.7, 0], { s: 1.2 }); K.plant([-26.4, -11.4, 0], { s: 1 });
    },
  };

  return {
    id: place.id, style: 'yard',
    storeys: [
      { id: 'g', y: 0, h: 3.4, rooms: [
        { id: 'hall', name: 'אולם המיון', r: [-17, -24, 17, 0], h: 8.4, link: 'control', floor: m('epoxy', '#a9aca8', { gloss: 0.35 }), wall, dado: m('metal', '#7a3a22', { gloss: 0.2 }), dadoH: 1.3, rail: m('hazard', '#ffffff'), base: null, ceil: m('metal', '#7e878c'), light: 1.05,
          lamps: [-14, -7, 0, 7, 14].flatMap((x) => [-20.5, -12.5, -4.5].map((z) => ({ x: x + 0.6, z, w: 1.0, d: 1.0, y: 7.2, round: true, power: 1.7, range: 6.6 }))), windows: [{ side: 'n', n: 6, w: 2.8, y0: 7.0, y1: 8.0 }, { side: 's', a: 1, b: 8, y0: 5.6, y1: 7.4 }, { side: 's', a: 26, b: 33, y0: 5.6, y1: 7.4 }],
          glass: [{ side: 'w', a: 17.2, b: 23.4, y0: 4.55, y1: 6.45 }, { side: 'w', a: 7.2, b: 10.6, y0: 1.0, y1: 2.5 }] },
        { id: 'dock', name: 'הרציף', r: [17, -22, 30, -10], h: 5.4, floor: m('concrete', '#8f9496'), wall: m('panel', '#b7bdba'), dado: m('metal', '#7a3a22', { gloss: 0.2 }), dadoH: 1.3, rail: m('hazard', '#ffffff'), base: null, ceil: m('metal', '#767f85'), lamps: [[19.5, -19], [19.5, -13], [25, -19.4], [25, -12.4]].map(([x, z]) => ({ x, z, w: 1.4, d: 0.24, y: 5.0, power: 1.5, range: 5 })) },
        { id: 'lost', name: 'חבילות אבודות', r: [-27, -24, -17, -12], h: 3.6, floor: m('wood', '#a98a62'), wall: m('plaster', '#cfe0cf'), dado: m('veneer', '#7a5a3a'), dadoH: 1.0, base: m('veneer', '#5a4028'), ceil: m('panel', '#e9e4d6'), ceilHole: [-26.85, -22.6, -25.05, -16.6], link: ['control', 'hall'], light: 1.05, lamps: [{ x: -21, z: -21, w: 1.4, d: 0.2 }, { x: -21, z: -17.4, w: 1.4, d: 0.2 }, { x: -19.6, z: -14.6, w: 0.5, d: 0.5, y: 2.6, round: true, power: 1.2 }, { x: -24.6, z: -14, w: 1.4, d: 0.2 }] },
        { id: 'break', name: 'פינת ההפסקה', r: [-27, -12, -17, 0], h: 3.2, floor: m('checker', '#e2c9a0'), wall: m('plaster', '#f3e3c4'), dado: m('tile', '#c2532b'), dadoH: 1.0, rail: m('veneer', '#7a4a2e'), base: m('flat', '#6a1a34'), ceil: m('panel', '#f7f2e6'), windows: [{ side: 's', a: 0.8, b: 3.2 }], lamps: [{ x: -22.4, z: -4.2, w: 0.7, d: 0.7, y: 2.3, round: true, power: 1.3, range: 3.2 }, { x: -22.4, z: -8.6, w: 0.7, d: 0.7, y: 2.3, round: true, power: 1.3, range: 3.2 }, { x: -18.6, z: -3, w: 1.2, d: 0.2 }, { x: -25.6, z: -7, w: 0.2, d: 1.6 }] },
      ], doors: [
        { at: [0, 0], w: 3.2, h: 3.0, kind: 'slide' }, { at: [17, -16], w: 5.4, h: 4.2, kind: 'open' }, { at: [-17, -14.2], w: 1.3, sign: 'חבילות אבודות · בקרה', color: '#7a4a2e' }, { at: [-17, -3.4], w: 1.3, sign: 'פינת ההפסקה', color: '#c2532b' },
      ], stairs: [{ r: [-26.85, -22.6, -25.05, -16.6], dir: 'n', rise: 3.7, room: 'lost' }] },
      { id: 'up', name: 'חדר הבקרה', y: 3.7, h: 3.2, horizon: 4, rooms: [
        { id: 'control', name: 'חדר הבקרה', r: [-27, -24, -17, -16.6], h: 3.2, style: 'tech', link: ['hall', 'lost'], floor: m('carpet', '#5a3a44'), wall: m('plaster', '#8a7a82'), dado: m('veneer', '#5a3426'), dadoH: 0.8, ceil: m('panel', '#a59aa0'), floorHole: [-26.85, -22.6, -25.05, -16.6], light: 0.85, lamps: 'spot', glass: [{ side: 'e', a: 0.6, b: 6.8, y0: 0.85, y1: 2.75 }] },
      ], doors: [] },
    ],
    furnish,
    people: [
      { id: 'gedalia', role: 'guard', v: 3, room: 'hall', at: [15.9, -8.9, -PI / 2], name: 'גדליה, אחראי המשמרת', lines: ['צבע לכלוב, שם לכלוב. ומי שטועה, מכין תה.', 'רואה את הספירלה? פעם ירד בה חתול. הוא גר היום אצל השומר.', 'קו 3 ידני, כי יש חבילות שמכונה לא מבינה. ויש כאלה שגם אני לא.'] },
      { id: 'pinchas', role: 'worker', v: 2, room: 'hall', name: 'פינחס הממיין', lines: ['23 מתוך 24. את ה-24 אני רואה בלילה.', 'המגדלור זה האי. כולם טועים בזה פעם אחת.'], roam: [[-9.9, -8.7, 0], [-4.9, -8.7, 0], [0.1, -8.7, 0], [2.9, -10.4, -PI / 2]], wait: [4, 9] },
      { id: 'nachum', extra: true, role: 'worker', v: 5, room: 'hall', name: 'נחום מהמדפים', lines: ['קומה רביעית, משטח שלישי. אני זוכר הכול, חוץ מאיפה שמתי את המשקפיים.'], roam: [[7.6, -21.5, 0], [-2, -21.4, 0], [-10, -21.4, 0], [8.4, -18, PI]], wait: [5, 11] },
      { id: 'doorman', role: 'clerk', v: 1, room: 'hall', at: [3.9, -4.5, PI], name: 'קלמן מהקבלה', lines: ['ברוך הבא ל-D4. האותיות זה המפה, המספר זה המזל.', 'ארבעים אלף חבילות ביום. ותמיד אחת שצריכה "עוד רגע".'], first: false },
      { id: 'ezra', role: 'worker', v: 1, room: 'dock', at: [18.9, -14.7, 0], do: 'point', name: 'עזרא המעמיס', lines: ['כבד למטה, ביצים למעלה. ככה אמא שלי ארזה, וככה אני.', 'הטנדר יוצא מלא או לא יוצא.'] },
      { id: 'driver', role: 'visitor', v: 4, room: 'dock', at: [27.6, -13.6, 0], name: 'שמריה הנהג', lines: ['שש שכונות, שלוש עצירות, תרמוס אחד.', 'אם שומעים צפירה, זה לא אני. טוב, זה אני.'] },
      { id: 'zevulun', role: 'elder', v: 1, room: 'lost', at: { x: -19.6, z: -14.15, yaw: 0, sit: true }, name: 'זבולון, חבילות אבודות', lines: ['אין חבילה אבודה. יש חבילה שעוד לא מצאו אותה.', 'המטרייה הזאת כאן משנת תשמ״ב. עוד יבואו.'] },
      { id: 'elchanan', role: 'tech', v: 1, room: 'control', at: { x: -18.75, z: -22, yaw: PI / 2, sit: true }, do: 'type', name: 'אלחנן מהבקרה', lines: ['כל ריבוע על המסך הוא חבילה אמיתית שם למטה. תסתכל ותראה.', 'מהר יותר? אפשר. אבל אז פינחס מתלונן.'] },
      { id: 'rest1', role: 'worker', v: 1, room: 'break', at: { x: -21.6, z: -3.44, yaw: 0, sit: true }, do: 'talk', extra: true }, { id: 'rest2', role: 'worker', v: 2, room: 'break', at: { x: -23.2, z: -4.96, yaw: PI, sit: true }, name: 'דב, בהפסקה', lines: ['שבע דקות הפסקה. השמינית היא על חשבון גדליה.'] },
    ],
    actions: [
      { id: 'shift', room: 'hall', at: [14.5, -11.2], r: 1.7, text: () => (G.doneToday ? 'קו 3 — המשמרת הבאה מחר' : 'להתחיל משמרת מיון'), sub: () => (G.doneToday ? `השיא שלך: ${G.best}/${N}` : `${N} חבילות · ₪${RATE} לכל אחת · נקייה: ועוד ₪${CLEAN}`), when: () => !G.on, run: (R) => startShift(R) },
      { id: 'estop', room: 'hall', at: [-13.2, -8.0], r: 1.4, text: 'לחצן העצירה האדום', run: (R) => { if (sim.stop > 0) return 'הלולאה כבר עצרה.'; sim.stop = 5; R.sfx('clank', { volume: 0.5 }); R.alarm(true); R.after(5, () => { R.alarm(false); R.sfx('ding', { volume: 0.5 }); }); R.say('pinchas', 'מי עצר?! אה, זה אתה. תנשום ותשחרר.'); } },
      { id: 'cagelook', room: 'hall', at: [-2.4, -8.5], r: 1.3, text: 'להציץ לכלובים', run: (R) => { const i = Math.max(0, Math.min(5, Math.round((R.pos().x - CHX[0]) / 2.5))); return `${AREAS[i].name}: ${sim.sorted[i]} חבילות מאז שנכנסת. ואחת מהן מצייצת.`; } },
      { id: 'loadbox', room: 'dock', at: [18.1, -18.5], r: 1.3, text: () => 'לקחת ארגז לטנדר', sub: () => `${loaded} מתוך 3`, when: (R) => !R.carrying() && loaded < 3, run: (R) => { R.props.dbox.hidden = false; R.carry('dbox'); return 'לדלת האחורית של הטנדר. לא דרך עזרא.'; } },
      { id: 'putbox', room: 'dock', at: [21.4, -14.4], r: 1.6, first: true, text: 'להניח בטנדר', when: (R) => !!R.carrying(), run: (R) => { const o = R.carry(null, { at: { x: 21.7, y: 0.95, z: -15.2, yaw: PI / 2 } }); R.sfx('place', { volume: 0.5 }); loaded++; R.slide(o, { x: 24.2, y: 0.7, z: -15.6 }, 0.9, () => { o.position.set(18.1, 0, -19.1); o.rotation.y = 0; }); if (loaded >= 3) { if (R.mem.tip !== day(R)) { R.mem.tip = day(R); R.earn(30, 'loading'); R.sfx('coin'); R.say('ezra', 'שלושה ארגזים בלי שהתבקשת! קח ₪30, ותגיד שזה מגדליה.'); } else R.say('ezra', 'שוב? תישאר, אני אביא לך קסדה.'); R.after(20, () => { loaded = 0; }); } } },
      { id: 'horn', room: 'dock', at: [27.3, -14.3], r: 1.5, text: 'לצפור בטנדר', run: (R) => { R.sfx('horn', { volume: 0.4 }); R.say('driver', 'זהו, עכשיו כל הרציף ער.'); } },
      { id: 'mystery', room: 'lost', at: [-19.6, -16.2], r: 1.4, text: 'החבילה בלי הכתובת', sub: (R) => (R.mem.lost === day(R) ? 'מחר תגיע עוד אחת' : 'לפענח — ₪40'), run: (R) => {
        if (R.mem.lost === day(R)) return 'זבולון כבר ארז את זו של היום. מחר תגיע עוד אחת.';
        const [clue, a] = CLUES[(day(R) * 5 + 1) % CLUES.length]; R.toast('על הקופסה כתוב רק: ' + clue, 'info', 9000);
        R.menu('לאן שולחים? ' + clue, AREAS.map((A, i) => ({ label: A.name, run: () => { R.mem.lost = day(R); if (i === a) { R.mem.found = (R.mem.found || 0) + 1; R.earn(40, 'lost'); R.sfx('coin'); R.props.mbox.hidden = true; R.say('zevulun', 'בדיוק! תשעה חודשים היא חיכתה לך. הנה ₪40.'); } else { R.sfx('clank', { volume: 0.3 }); R.say('zevulun', `חזרה עם פתק: "לא אצלנו". זה היה ${AREAS[a].name}.`); } } })));
      } },
      { id: 'scale', room: 'lost', at: [-22.4, -13.5], r: 1.1, text: 'לעלות על המשקל', run: (R) => { R.dkg = R.carrying() ? 81.6 : 74.2; R.redraw('kg'); R.sfx('click'); return R.dkg > 80 ? '81.6. הארגז אשם.' : '74.2 ק"ג. דמי משלוח: עשרים ושלושה שקלים, אם מישהו שואל.'; } },
      { id: 'speed', room: 'control', at: [-19.0, -20.3], r: 1.4, text: 'לשנות את מהירות הלולאה', sub: () => `עכשיו ${sim.speed.toFixed(1)} מ' לשנייה`, run: (R) => { R.menu('כמה מהר?', [[0.6, 'לאט. יום שישי'], [1, 'רגיל'], [1.7, 'מהר. ערב חג']].map(([v, l]) => ({ label: l, run: () => { sim.speed = v; R.mem.speed = v; R.sfx('click'); R.redraw('loop'); R.say('elchanan', v > 1.5 ? 'תראה איך הן רצות בספירלה!' : v < 1 ? 'שקט פתאום. אפשר לשמוע את הקומקום.' : 'קצב מצוין.'); } }))); } },
      { id: 'lookdown', room: 'control', at: [-18.6, -17.6], r: 1.2, text: 'להביט על האולם מלמעלה', run: (R) => { R.shot({ x: -17.6, y: 5.6, z: -19.0, fov: 62 }, { x: -4, y: 1.2, z: -13.5 }, 5); } },
      { id: 'mic', room: 'control', at: [-21.2, -22.7], r: 1.3, text: 'לכרוז ברמקול', run: (R) => { R.sfx('ding'); const L = ['"פינחס, המשקפיים של נחום אצלך על הראש."', '"תזכורת: אין לרדת בספירלה. גם לא בצהריים."', '"מי שהזמין אלף ברווזים, הם כאן, והם רועשים."']; R.toast(L[(R.mic = ((R.mic ?? -1) + 1)) % L.length], 'talk', 4600); } },
      { id: 'tea', room: 'break', at: [-25.5, -3.2], r: 1.4, text: 'להכין תה', run: (R) => R.work(2.2, 'המים רותחים…', () => R.toast('תה חם עם שתי סוכריות. גדליה שותה עם שלוש.', 'shop')) },
      { id: 'snack', room: 'break', at: [-25.4, -6.8], r: 1.1, text: 'מכונת החטיפים', sub: '₪8', run: (R) => { if (!R.pay(8, 'snack')) return; R.sfx('clank', { volume: 0.4 }); return 'ופלים. נפלו שניים! אל תספר לאף אחד.'; } },
      { id: 'sofa', room: 'break', at: [-22.2, -1.4], r: 1.0, text: 'להתרווח בספה', run: (R) => R.sit({ x: -22.2, z: -0.62, yaw: 0, outX: -22.2, outZ: -1.5 }) },
      { id: 'best', room: 'break', at: [-19.6, -10.8], r: 1.4, text: 'לוח אלופי המיון', run: (R) => { R.shot({ x: -19.6, y: 1.75, z: -9.4, fov: 46 }, { x: -19.6, y: 1.8, z: -11.9 }, 3); return R.mem.best ? `השיא שלך: ${R.mem.best} מתוך ${N}, ב-${R.mem.n} משמרות` : 'השם שלך עוד לא על הלוח. קו 3 מחכה.'; } },
    ],
    start(R) {
      const M = R.mem; Object.assign(G, { on: false, items: [], count: [0, 0, 0], best: M.best || 0, doneToday: M.day === day(R), sel: 1 }); R.locked = false; loaded = 0; sim.speed = M.speed || 1; sim.stop = 0; sim.list = []; sim.sorted.fill(0); sim.next = 0; sim.s = 0; R.dkg = 0; promptKey = ''; if (R.props.mbox) R.props.mbox.hidden = M.lost === day(R);
      // החבילות של קו 3 והלולאה — שלוש רשתות מופעים בחומר של החדר
      const mat = R.props.gate.material, FL = m('flat', '#ffffff'), mk = (geo, n, name) => { const im = new THREE.InstancedMesh(geo, mat, n); im.name = 'rooms-dist-' + name; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) im.setColorAt(i, tint('#ffffff')); im.userData.shadow = false; im.userData.tcShadowSet = true; R.add(im, { x: 0, y: 0, z: 0, yaw: 0, storey: 0 }); return im; };
      ims = { tray: mk(unit((g) => { g.box(0, 0, 0, 0.84, 0.05, 0.94, m('flat', '#3b4148', { gloss: 0.2 }), { bev: 0.02 }); g.box(0, 0.05, 0.42, 0.84, 0.05, 0.04, m('flat', '#ffb25a')); g.box(0, 0.05, 0, 0.7, 0.006, 0.7, m('flat', '#565e66')); }), sim.trays, 'tray'), box: mk(unit((g) => g.box(0, 0, 0, 1, 1, 1, FL, { ao: 0.85, bottom: true })), 110, 'box'), tape: mk(unit((g) => { g.box(0, -0.004, 0, 0.16, 1.012, 1.012, FL, { ao: 0.95 }); for (const s of [-1, 1]) g.box(-0.29, 0.42, s * 0.503, 0.3, 0.34, 0.008, FL, { ao: 1 }); }), 110, 'tape') };
      labels = []; for (let i = 0; i < 6; i++) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const geo = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); const mt = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, alphaTest: 0.4 }); mt.fog = false; expMat(mt, R.U); const me = new THREE.Mesh(geo, mt); me.name = 'rooms-dist-label'; me.cv = cv; me.used = false; R.add(me, { x: 0, y: 0, z: 0, storey: 0 }); me.visible = i === 0; labels.push(me); }
      for (let i = 0; i < 1500; i++) stepLoop(1 / 30); sim.sorted.fill(0); draw(R); labels[0].visible = false; R.dist = { G, sim, AREAS, N };
    },
    step(R, dt) {
      sheetStep(R, false); stepLoop(dt); beamT += dt; if (G.on) stepShift(R, dt); else { G.flash = 0; const dn = R.mem.day === day(R); if (dn !== G.doneToday) { G.doneToday = dn; redrawAll(R); } }
      gate += ((G.sel - 1) * 0.62 - gate) * Math.min(1, dt * 14); leverA += ((G.sel - 1) * 0.5 - leverA) * Math.min(1, dt * 14); if (R.props.lever) R.props.lever.rotation.x = -leverA;
      draw(R);
    },
    stop(R) { G.on = false; R.call('ui', 'prompt', null); if (R._sheet) R._sheet.close(true); if (ims) for (const k in ims) { ims[k].geometry.dispose(); ims[k].dispose(); } if (labels) for (const l of labels) { l.geometry.dispose(); l.material.map.dispose(); l.material.dispose(); } ims = labels = null; },
  };
};
