// m48 "הרכב שאוכל" (פרק 9, מכונה 168): סוס שחור צעיר ברח מהחווה בלילה סוער.
//   m48_chase — עולים על סוס של החווה, דוהרים אחריו צפונה בשדות, וקופצים מעל גדרות.
//   m48_calm  — ליד אגם הצפון יורדים, ומתקרבים ברגל עם תפוח: זזים רק כשהוא אוכל, ועומדים כשהוא מרים ראש. ואז מביאים אותו לאליקים.
// כישלון: איבדנו אותו, או שהוא נבהל והתרחק ארבע פעמים. אף חיה לא נפגעת. הרכיבה — farm/horse_ride.js; הסוס הבורח (פחם) — beast (st9_dkit.js).
import * as THREE from 'three';
import { mat, box, cyl } from '../jobs/fx.js';
import { pic } from './st9_kit.js';
import { tools, smooth, seen } from './st7_kit.js';
import { createSpray, noYoni } from './ch4_wreck.js';
import { clamp, dist, headingOf, wrap, fx, fz, easy, lose, won, keepFails, readFails, meter, hour, beast } from './st9_dkit.js';
import { farmH, farmL, farmW, PENS } from '../../../shared/farm.js';
import { lakeEdge } from '../../../shared/north.js';

const BLACK = ['#3b343b', 0, '#17131a', 0.5];
const f = (u, v) => { const [x, z] = farmW(u, v); return { x, z }; };
// הדרך של הסוס: מהפרצה שבגדר, דרך השדות הפתוחים, אל החוף הדרומי של האגם. j — כאן גדר
export const RUN = [f(1.2, 168.4), f(0.4, 140), f(-0.6, 100), f(0.6, 60), f(0, 24), f(0.4, 12), { x: 1893, z: 84 }, { x: 1892, z: 52 }, { x: 1868, z: 8 }, { x: 1846, z: -34, j: 1 }, { x: 1822, z: -88 }, { x: 1800, z: -138, j: 2 }, { x: 1770, z: -186 }, { x: 1742, z: -226, j: 3 }, { x: 1712, z: -262 }, { x: 1682.5, z: -282.5 }, { x: 1679, z: -298 }, { x: 1668, z: -314 }];
const LEN = [0]; for (let i = 1; i < RUN.length; i++) LEN.push(LEN[i - 1] + dist(RUN[i], RUN[i - 1])); const TOTAL = LEN[LEN.length - 1];
const at = (s) => { s = clamp(s, 0, TOTAL); let i = 1; while (i < RUN.length - 1 && LEN[i] < s) i++; const a = RUN[i - 1], b = RUN[i], t = (s - LEN[i - 1]) / (LEN[i] - LEN[i - 1] || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: headingOf(b.x - a.x, b.z - a.z), i }; };
const FENCES = RUN.map((q, i) => (q.j ? { ...q, s: LEN[i], h: headingOf(RUN[i + 1].x - RUN[i - 1].x, RUN[i + 1].z - RUN[i - 1].z) } : null)).filter(Boolean);
const sNear = (p) => { let b = 0, bd = 1e9; for (let s = 0; s <= TOTAL; s += 5) { const d = dist(at(s), p); if (d < bd) { bd = d; b = s; } } const c = b; for (let s = Math.max(0, c - 5); s <= Math.min(TOTAL, c + 5); s += 0.5) { const d = dist(at(s), p); if (d < bd) { bd = d; b = s; } } return b; }; // חצי מטר: לפי זה אומרים מתי לקפוץ
export const LAKE9 = { x: 1650, z: -322 };
const day = (E) => { const h = E.tod(); if (h < 6.5 || h > 16) hour(E, 8, h > 16); };
const horseOf = (k) => { const v = E0(k).vid; const g = v && k.vehicle(v); return g && g.type === 'horse' ? v : null; }, E0 = (k) => k.E.pos();

// גדר עץ לרוחב הדרך: שתי קורות ועמודים; רכב שנכנס בה נעצר, וסוס קופץ מעליה
function fences(k) {
  const V = k.V, w = mat('#8d6a45', { r: 0.95, m: 0 }), w2 = mat('#a88457', { r: 0.95, m: 0 }), ids = [];
  FENCES.forEach((q, n) => {
    const rx = Math.cos(q.h), rz = Math.sin(q.h), g = new THREE.Group(), half = 13, log = n === 1; k.add(g);
    if (log) { const L = cyl(0.38, 17, w), y = k.ground(q.x, q.z); L.rotation.set(0, -q.h, Math.PI / 2 - 0.02, 'YXZ'); L.position.set(q.x, y + 0.4, q.z); g.add(L); for (let i = 0; i < 7; i++) { const b = cyl(0.045, 1.5 + (i % 3) * 0.5, w), r = -7 + i * 2.3; b.position.set(q.x + rx * r, y + 0.95, q.z + rz * r); b.rotation.set(0.5 * (i % 2 ? 1 : -1), 0, 0.35); g.add(b); } }
    else for (let i = 0; i < 10; i++) { const r0 = -half + i * 2.6, r1 = r0 + 2.6, a = { x: q.x + rx * r0, z: q.z + rz * r0 }, b = { x: q.x + rx * r1, z: q.z + rz * r1 }, ya = k.ground(a.x, a.z), yb = k.ground(b.x, b.z), post = box(0.14, 1.25, 0.14, w); post.position.set(a.x, ya + 0.6, a.z); g.add(post); for (const y of [0.5, 0.98]) { const L = Math.hypot(2.6, yb - ya), o = box(L, 0.12, 0.06, w2); o.position.set((a.x + b.x) / 2, (ya + yb) / 2 + y, (a.z + b.z) / 2); o.rotation.set(0, -q.h, Math.atan2(yb - ya, 2.6), 'YXZ'); g.add(o); } }
    const hw = log ? 8 : half, d = log ? 0.4 : 0.12, id = 'm48-fence-' + n, P = [[-hw, -d], [hw, -d], [hw, d], [-hw, d]].map(([a, b]) => [q.x + rx * a + Math.sin(q.h) * b, q.z + rz * a - Math.cos(q.h) * b]); try { V.addStatic(P, 1.35, id, k.ground(q.x, q.z) - 0.35); ids.push(id); } catch { /* */ }
  });
  k.onDispose(() => { for (const id of ids) { try { V.removeStatic(id); } catch { /* */ } } });
}
/** סוס של החווה לרכיבה: זה שבחצר, או סוס שכבר בחוץ */
const MARE = 'ערמונית';
// mine — הסוס שכבר רכבו עליו במשימה: מי שירד באמצע הדהרה חוזר אליו, ולא לסוס השני שבחצר
function steed(k, mine) { const H = k.E.api('farm').herd && k.E.api('farm').herd(); if (!H) return null; const m = mine && k.vehicle(mine); if (m) return { vid: mine, x: m.x, z: m.z, name: MARE }; const a = H.sim.list.find((q) => q.k === 'horse' && !q.hide); if (a) { const q = f(a.u, a.v); return { a, x: q.x, z: q.z, name: MARE }; } for (const [vid, o] of H.steeds.outs) { const v = k.vehicle(vid); if (v) return { vid, x: v.x, z: v.z, name: MARE }; } return null; }

// "ערמונית" (מהדיאלוג): הסוס של החווה שרוכבים עליו נקרא כך רק בזמן המשימה
function mare(k) { const H = k.E.api('farm').herd && k.E.api('farm').herd(); if (!H) return; const L = H.rules.S.list.filter((a) => a.kind === 'horse').map((a) => { const o = H.sim.byId.get(a.id), was = [a, a.nm, o, o && o.name]; a.nm = MARE; if (o) o.name = MARE; return was; }); k.onDispose(() => { for (const [a, nm, o, n] of L) { a.nm = nm; if (nm === undefined) delete a.nm; if (o) o.name = n; } }); }

// ================= הדהרה =================
function chaseStage(k) {
  const { E, st, V, P } = k, T = tools(k); let booted = false, B = null, mode = 'go', s = 18, t = 0, lostT = 0, hopT = -1, dust = null, cp = 0, off = 0, stuck = 0, graze = 0, jumped = 0, fk = 0, bumpT = 0, ride = null, tick = 0, mine = null;
  function boot() {
    booted = true; const d = st.stgData; readFails(k, d); day(E); noYoni(E, k.M); fences(k); mare(k); dust = createSpray(E, 60, true); k.onDispose(() => dust.dispose()); cp = d ? clamp(d.s || 0, 0, TOTAL - 60) : 0; s = d && d.on ? cp + 34 : 8; const q = at(s); B = beast(k, BLACK, { x: q.x, z: q.z, h: q.h, k: 0.96 }); B.eat = 1;
    people(); if (d && d.on) { mount(at(Math.max(0, cp)), true); start(); } else { mode = 'go'; st.phase = 'go'; }
  }
  function people() { const g = f(-4.8, 160), h = f(-4.9, 157.6), i = f(-5.2, 162.2); k.npc('m48_farmer', { ...g, h: 1.6 }, { look: 'worker' }); k.npc('elyakim', { ...h, h: 1.7 }, { keep: true }); k.npc('yoni', { ...i, h: 1.4 }, { keep: true }); }
  // סוס רתום מתחת ליוסף, בנקודה (טעינה, "נסה שוב")
  function mount(p, tp) { let v = horseOf(k); if (!v) { const q = steed(k, mine); if (!q) return false; if (E.pos().vid) P.exit(true); if (q.vid) P.enter(q.vid, true); else { const H = E.api('farm').herd(), rec = H.rules.S.list.find((r) => r.id === q.a.id); if (rec) H.steeds.mount(rec); } v = horseOf(k); } if (v && tp) V.teleport(v, { x: p.x, z: p.z, heading: p.h }); return !!v; }
  function start() { mode = 'chase'; st.phase = 'run' + Math.floor(cp / 90); st.req = null; k.after(5, () => T.say('see')); try { E.api('ui').closeBrief(); } catch { /* */ } k.dirty(); }
  function runaway(dt, p) {
    const me = sNear(p), gap = s - me, d = dist(B, p), top = easy(k) ? 8.6 : 10.4; let want;
    if (mode === 'go') want = 0; else if (gap > (me > 20 && !easy(k) ? 112 : 74)) want = 0; /* בתחילת הדרך, ואחרי שני כישלונות, הוא מחכה */ else want = clamp(lerpK(gap), 3.6, top); if (s >= TOTAL - 1) want = 0;
    B.eat = want === 0 && d > 40 ? 1 : 0; B.look = want === 0 ? wrap(headingOf(p.x - B.x, p.z - B.z) - B.h) * 0.6 : 0; s = Math.min(TOTAL, s + B.v * dt); const q = at(s + 3), e = B.go(q.x + Math.cos(q.h) * Math.sin(s * 0.05) * 2.2, q.z + Math.sin(q.h) * Math.sin(s * 0.05) * 2.2, want, dt, 3.2); void e;
    const F = FENCES.find((g) => s > g.s - 4 && s < g.s + 1 && fk < g.j); if (F && B.v > 3) { fk = F.j; hopT = 0; k.sound('whoosh'); } if (hopT >= 0) { hopT += dt / 0.95; B.hop = Math.sin(clamp(hopT) * Math.PI) * 1.55; B.tilt = Math.cos(clamp(hopT) * Math.PI) * 0.35; if (hopT >= 1) { hopT = -1; B.hop = 0; dust.burst(B.x, B.y + 0.1, B.z, 10, 0.8); } }
    if (B.v > 5 && B.hop < 0.1 && ++tick % 7 === 0) dust.burst(B.x - fx(B.h), (B.y || 0) + 0.12, B.z - fz(B.h), 2, 0.5); return { me, gap, d };
  }
  const lerpK = (gap) => (gap < 14 ? 11.4 : gap < 40 ? 10.6 - (gap - 14) * 0.09 : 8 - (gap - 40) * 0.13);
  return {
    reopen: true,
    tick(dt) {
      if (!booted) boot(); t += dt; dust.tick(dt); const p = E.pos(), r = runaway(dt, p), hv = horseOf(k); if (hv) mine = hv;
      if (mode === 'go') { const q = steed(k); ride = q; /* E ליד הסוסה מעלה עליה תמיד: ליד האבוס או בזמן דיבור, החווה הציעה משהו אחר ובלעה את המקש */ if (!hv && q && !p.vid && dist(p, q) < 2.6 && E.input && E.input.pressed('use')) { E.input.consume('use'); mount(p, false); return 'hold'; } if (hv) { start(); if (dist(p, at(0)) > 5) k.after(0.9, () => { const v = horseOf(k); if (v) T.blink(() => { const c = at(15), q = at(s = Math.max(s, 40)); V.teleport(v, { x: c.x, z: c.z, heading: c.h }); Object.assign(B, { x: q.x, z: q.z, h: q.h, y: null }); }); }); } return 'hold'; } // מהחצר — ישר אל מחוץ לשער, כשפחם לפניך
      if (!hv) { off += dt; meter(null); if (off > 20 && r.d > 200) { off = 0; T.blink(() => mount(at(Math.max(0, r.me)), true)); } return 'hold'; } off = 0;
      const v = V.get(hv), kmh = Math.abs(v.speed || 0) * 3.6; if (kmh > 26 && ++tick % 9 === 0) dust.burst(p.x - fx(p.heading), k.ground(p.x, p.z) + 0.12, p.z - fz(p.heading), 1, 0.4);
      const nx = FENCES.find((g) => g.s > r.me - 2 && g.s - r.me < 26); if (nx && !k['f' + nx.j]) { k['f' + nx.j] = 1; }
      if (nx && kmh < 4 && nx.s - r.me < 7) { if ((stuck += dt) > (easy(k) ? 4 : 9)) { stuck = 0; T.blink(() => { const q = at(nx.s + 7); V.teleport(hv, { x: q.x, z: q.z, heading: q.h }); }); k.note('הקורה למעלה ירדה. עוברים'); } } else stuck = Math.max(0, stuck - dt);
      const far = r.me > 8 && (r.gap > 100 || r.d > 130); lostT = far ? lostT + dt : Math.max(0, lostT - dt * 2); if (far && !k.busy()) T.say('lost', null, 25); if (lostT > (easy(k) ? 26 : 12)) { meter(null); return lose(k, 'lost'); }
      if (r.me > cp + 90) { cp = Math.floor(r.me / 90) * 90; st.phase = 'run' + Math.floor(cp / 90); k.dirty(); }
      meter({ label: far ? 'הוא מתרחק!' : nx && nx.s - r.me > 0 ? (nx.s - r.me < 9 ? 'עכשיו!' : 'גדר לפניך') : 'פחם', k: far ? clamp(1 - lostT / 12) : nx && nx.s - r.me > 0 ? clamp(1 - (nx.s - r.me) / 26) : clamp(1 - r.gap / 100), color: far ? '#e5533d' : nx ? '#f2b33a' : '#5cc87a', hint: !far && nx && nx.s - r.me > 0 && nx.s - r.me < 15 && dist(p, nx) < 18 ? 'רווח — לקפוץ' : kmh < 24 ? 'Shift — לדהור' : `עוד ${Math.round(r.d)} מ׳` });
      if (s >= TOTAL - 4 && r.me > TOTAL - 34) { meter(null); return won(k); } return 'hold';
    },
    event(type) { if (type === 'horse:jump' && FENCES.some((g) => Math.hypot(g.x - E.pos().x, g.z - E.pos().z) < 12)) { jumped++; k.after(1.1, () => T.say('jump')); } },
    target() { if (!booted) { const q = f(3, 166); return { x: q.x, z: q.z, radius: 6, label: 'האורווה' }; } if (mode === 'go') { if (dist(E.pos(), f(3, 164)) > 30 || !ride) { const q = f(3, 164); return { x: q.x, z: q.z, radius: 4, label: 'האורווה' }; } const p = E.pos(), [pu, pv] = farmL(p.x, p.z), gu = PENS.horses.gate[1], v0 = PENS.horses.v0; if (pv < v0 + 1) { const near = Math.abs(pu - gu) < 0.9 && pv > v0 - 3; return { ...f(gu, near ? v0 + 2.2 : v0 - 1.8), radius: 0.7, label: 'שער החצר' }; } return { x: ride.x, z: ride.z, radius: 1.8, label: ride.name }; } if (!horseOf(k)) { const q = steed(k, mine); return q ? { x: q.x, z: q.z, radius: 2, label: q.name } : null; } return { x: B.x, z: B.z, radius: 6, label: 'פחם' }; },
    objective: () => (mode === 'go' ? (E.pos().vid ? 'סע אל האורווה, ורד מהרכב' : ride && dist(E.pos(), ride) < 4 ? `E — עלה על ${ride.name}` : `לך אל ${ride ? ride.name : 'האורווה'}, ועלה עליה (E)`) : !horseOf(k) ? 'עלה בחזרה על ערמונית (E)' : 'דהר אחרי פחם'),
    help: () => 'W ו-Shift — דהירה. רווח — קפיצה מעל גדר, קצת לפני שמגיעים אליה.',
    save: () => keepFails(k, { on: mode === 'chase' ? 1 : 0, s: cp }),
    exit() { meter(null); st.req = undefined; },
    debug: () => ({ mode, s: Math.round(s), total: Math.round(TOTAL), me: Math.round(sNear(E.pos())), gap: Math.round(s - sNear(E.pos())), b: { x: B && B.x, z: B && B.z }, next: at(sNear(E.pos()) + 9), fences: FENCES.map((g) => g.s), ride: ride && { x: ride.x, z: ride.z, id: ride.a && ride.a.id }, jumped, easy: easy(k) }),
  };
}

// ================= התפוח =================
function calmStage(k) {
  const { E, s, st, V, P } = k, T = tools(k); let booted = false, B = null, mode = 'off', t = 0, trust = 0, wary = 0, up = 0, gz = 3.2, ph = 'eat', shied = 0, run = null, apple = null, last = null, sp = 0, w0 = 0, end = false, lead = null, press = 0;
  const spots = [LAKE9, { x: 1628, z: -326 }, { x: 1664, z: -320 }, { x: 1640, z: -325 }];
  function boot() {
    booted = true; const d = st.stgData; readFails(k, d); day(E); noYoni(E, k.M); const q = spots[0]; B = beast(k, BLACK, { x: q.x, z: q.z, h: headingOf(1640 - q.x, -440 - q.z), k: 0.96 }); trust = 0; const p = E.pos(); if (dist(p, q) > 90 || (d && d.on)) { if (p.vid) P.exit(true); P.teleport(1674, -290, headingOf(q.x - 1674, q.z + 290)); } mode = E.pos().vid ? 'off' : 'near'; st.phase = mode; apple = new THREE.Group(); const a = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mat('#c8321f', { r: 0.45, m: 0 })); a.userData.free = false; const l = cyl(0.006, 0.04, mat('#5a3b20', { r: 0.9, m: 0 })); l.position.y = 0.06; apple.add(a, l); apple.visible = false; k.add(apple);
  }
  function shy(why) { shied++; ph = 'run'; up = 0; wary = 0; const p = E.pos(); let best = spots[1], bd = -1; for (const q of spots) { const d = dist(q, p); if (d > bd && dist(q, B) > 6) { bd = d; best = q; } } run = best; try { E.api('audio').play('neigh', { x: B.x, z: B.z, volume: 0.7 }); } catch { /* */ } T.say('scared', null, 7); void why; k.dirty(); }
  function hand() { // התפוח: יוסף מושיט, הסוס מתקרב לבד צעד אחד, ואוכל מהיד
    mode = 'feed'; st.phase = 'feed'; meter(null); k.lock(true); k.cinema(true); const p = E.pos(), h = headingOf(B.x - p.x, B.z - p.z); P.teleport(p.x, p.z, h); B.h = wrap(h + Math.PI); B.look = 0; B.eat = 0; const m = { x: p.x + fx(h) * 1.02, z: p.z + fz(h) * 1.02 }, to = { x: p.x + fx(h) * 1.87, z: p.z + fz(h) * 1.87 }, g = k.ground(p.x, p.z), r = h + Math.PI / 2; apple.visible = true; apple.position.set(p.x + fx(h) * 0.66, g + 1.12, p.z + fz(h) * 0.66); k.pose('give', {});
    T.hold({ x: m.x + fx(r) * 3.6, y: g + 1.55, z: m.z + fz(r) * 3.6, lx: m.x + fx(h) * 0.4, ly: g + 1.25, lz: m.z + fz(h) * 0.4, fov: 44 }); let u = 0; const a = { x: B.x, z: B.z }; k.onTick((dt) => { if (mode !== 'feed') return; u += dt; const e = smooth(clamp((u - 1.4) / 2)); B.x = a.x + (to.x - a.x) * e; B.z = a.z + (to.z - a.z) * e; B.v = e > 0 && e < 1 ? 0.7 : 0; B.eat = u > 3.3 && u < 6.4 ? 0.2 + 0.05 * Math.sin(u * 9) : 0; if (u > 4.1) apple.visible = false; }); k.after(4.4, () => T.say('caught'));
    k.after(8, () => T.blink(meetUp));
  }
  function meetUp() { // חזרה באורווה: פחם, נתנאל, אליקים ויוני; והציור
    k.pose(null); mode = 'talk'; const c = f(-0.4, 163), h = farmH(Math.PI / 2); if (E.pos().vid) P.exit(true); B.x = c.x; B.z = c.z; B.y = null; B.h = h; B.v = 0; B.eat = 0; B.look = 0; const q = (r, d) => { const a = h + r, o = { x: c.x + fx(a) * d, z: c.z + fz(a) * d }; return { ...o, h: headingOf(c.x - o.x, c.z - o.z) }; }; T.stand(q(0.62, 2.5)); k.npc('elyakim', q(0.05, 2.2), { keep: true }); k.npc('yoni', q(1.0, 3.5), { keep: true }); k.npc('m48_farmer', q(1.5, 2.5), { look: 'worker' });
    const g = k.ground(c.x, c.z), v = q(-1.15, 6.4), w = { x: v.x, y: g + 1.8, z: v.z, lx: c.x + fx(h) * 1.1, ly: g + 1.15, lz: c.z + fz(h) * 1.1, fov: 46 }, pg = pic(k, 'm48'); T.hold(w); k.after(0.7, () => k.dialogue(s.lines || [], { wide: w, alias: { client: 'm48_farmer' }, shots: Object.fromEntries((s.wideLines || []).map((id) => [id, 'wide'])), holdCam: true, onLine: (id) => { if (id === s.color) { pg.color(); T.blink(saddle, 200); } if (id === s.neigh) { try { E.api('audio').play('neigh', { volume: 0.6 }); } catch { /* */ } } }, then: () => k.after(2, () => { end = true; }) }));
  }
  function saddle() { if (lead || !k.N) return; lead = true; k.sound('step'); k.N.follow('elyakim', () => ({ x: B.x - fx(B.h) * 0.02, y: (B.y || 0) + 0.98 * B.k, z: B.z - fz(B.h) * 0.02, heading: B.h, state: 'sit' })); }
  return {
    reopen: true,
    tick(dt) {
      if (!booted) boot(); t += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } if (end) return won(k); const p = E.pos(), d = dist(p, B), ez = easy(k); if (mode === 'feed' || mode === 'talk') return 'hold';
      sp += ((last ? Math.hypot(p.x - last.x, p.z - last.z) / Math.max(dt, 1e-3) : 0) - sp) * Math.min(1, dt * 7); last = { x: p.x, z: p.z };
      if (p.vid) { mode = 'off'; if (d < 60) T.say('lake'); if (d < 15 && ph !== 'run') shy('spook'); B.eat = ph === 'run' ? 0 : 1; move(dt); meter(null); return 'hold'; }
      if (mode === 'off') { mode = 'near'; st.phase = 'near'; T.say('lake'); k.dirty(); }
      if (ph === 'run') { move(dt); press = d < 7 && sp > 3.1 ? press + dt : Math.max(0, press - dt); if (press > 1.6) { press = 0; shy('ran'); if (shied < (ez ? 8 : 4)) return 'hold'; } /* ממשיכים לרדוף אחריו — הוא מתרחק שוב */ meter({ label: 'הוא התרחק קצת', k: shied / (ez ? 8 : 4), color: '#f2b33a', hint: 'לאט יותר. הוא לא ממהר' }); if (shied >= (ez ? 8 : 4)) return lose(k, 'shy'); return 'hold'; }
      const close = d < 17; gz -= dt;
      if (ph === 'eat') { B.eat = 1; B.look = 0; B.halt(dt); if (gz <= 0 && close) { ph = 'alert'; gz = 1.7 + 0.8 * Math.abs(Math.sin(t * 3)); if (d < 9) T.say('calm'); k.sound('ding'); k.dirty(); } } else { B.eat = 0; B.look = wrap(headingOf(p.x - B.x, p.z - B.z) - B.h); if (gz <= 0 && wary < 0.5) { ph = 'eat'; gz = (ez ? 5 : 2.8) + 1.6 * Math.abs(Math.sin(t * 1.7)); k.dirty(); } }
      // ראש למטה — מותר ללכת, לא לרוץ. ראש למעלה — לעמוד
      let add = -0.5; if (close && sp > 3.1) add = 1.9; else if (close && ph === 'alert' && sp > 0.4) add = (ez ? 0.6 : 1.15) * (gz > 1.5 ? 0.35 : 1); wary = clamp(wary + add * dt); if (wary >= 1) { shy(sp > 3.1 ? 'ran' : 'moved'); return 'hold'; }
      meter(close ? { label: ph === 'eat' ? 'הוא אוכל. אפשר להתקרב' : 'הוא מסתכל. לעמוד!', k: wary > 0.05 ? wary : clamp(1 - (d - 2) / 15), color: wary > 0.4 || ph === 'alert' ? '#e5533d' : '#5cc87a', hint: d < 2.9 ? 'F — להושיט את התפוח' : `עוד ${Math.max(1, Math.round(d - 2))} מ׳` } : null); const n = d < 2.9; if (n !== k.n0) { k.n0 = n; k.dirty(); } return 'hold';
    },
    interact() { if (mode !== 'near' || ph === 'run' || dist(E.pos(), B) > 2.9) return false; hand(); return true; },
    target: () => (!booted ? { ...LAKE9, radius: 8, label: 'אגם הצפון' } : mode === 'off' || (mode === 'near' && dist(E.pos(), B) > 3) ? { x: B.x, z: B.z, radius: 2, label: 'פחם' } : null),
    objective: () => (mode === 'off' ? 'רד מערמונית (E), והתקרב ברגל' : mode === 'near' ? (ph === 'run' ? 'חכה שיירגע' : dist(E.pos(), B) < 2.9 ? 'F — הושט את התפוח' : ph === 'alert' && dist(E.pos(), B) < 17 ? 'עמוד במקום' : 'התקרב לאט אל פחם') : mode === 'feed' ? 'הוא אוכל מהיד' : 'פחם בבית'),
    help: () => 'הולכים רק כשהראש שלו למטה. הרים ראש? עומדים. לא רצים.',
    save: () => keepFails(k, { on: mode === 'near' || mode === 'feed' || mode === 'talk' ? 1 : 0 }),
    exit() { meter(null); k.pose(null); if (k.N && k.N.get('elyakim') && lead) { k.N.follow('elyakim', null); } },
    debug: () => ({ mode, ph, wary: +wary.toFixed(2), d: B ? +dist(E.pos(), B).toFixed(1) : 0, b: B && { x: B.x, z: B.z }, shied, sp: +sp.toFixed(1), easy: easy(k) }),
  };
  function move(dt) { if (!run) return; const d = B.go(run.x, run.z, d0(run) > 6 ? 6.5 : 2.5, dt, 3); B.eat = 0; B.look = 0; if (lakeEdge(B.x, B.z) < 3) { B.x += 0; B.z += 3 * dt; } if (d < 2) { run = null; ph = 'eat'; gz = 3; B.v = 0; k.dirty(); } }
  function d0(q) { return Math.hypot(q.x - B.x, q.z - B.z); }
}
export const STAGES = { m48_chase: seen(chaseStage), m48_calm: seen(calmStage) };
