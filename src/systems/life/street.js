// אנשי הרחוב הקבועים (r8-life): מי שעושה משהו במקום שלו — ליד הדברים שכבר עומדים ברחוב (שולחנות הקפה, הדוכנים, הסחורה שלפני החנות).
//  · בית קפה: יושבים ומדברים, ומלצר שיוצא אליהם · דוכן: מוכר שמסדר, ולקוח · חנות: בבוקר בעל החנות מגיע, מוציא את הסחורה ופותח; ביום
//    עומד ליד הדלת או מסדר; בערב מכניס הכול, נועל והולך · בחורים עומדים ומדברים · אבא וילד יד ביד · שליח על אופניים מחנות לחנות.
// נוצרים רק ליד השחקן ומחוץ לתמונה, ונעלמים כשהוא מתרחק. הציור — ברשתות של הולכי הרגל: בלי קריאת ציור. קבוע לפי המקום (hash):
// אותו בעל חנות באותה חנות בכל ביקור.
import { F, POSE } from './cast.js';
import { typeOfBrand, T } from '../city/street/types.js';

const hyp = Math.hypot, PI = Math.PI, TAU = PI * 2;
const CAP = { low: 20, medium: 30, high: 42 }, NEAR = 84, FAR = 118;
const h1 = (n) => { let t = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const GOODS = new Set(['crates', 'sacks', 'flowers', 'books', 'news', 'aboard', 'aboardSale']); // מה שנכנס פנימה בלילה
const FOOD = new Set([T.CAFE, T.RESTAURANT, T.ICECREAM, T.JUICE, T.BAKERY]), NO_KEEPER = new Set([T.BANK, T.HOTEL, T.GENERIC, T.GARAGE, T.TAXI, T.POST]);

export function createStreet({ ctx, call, cast, solid }) {
  const rnd = ctx.rng('life-street').next, sites = [], grid = new Map(), C = 60, on = new Map();
  let tick = 0, rain = false, simT = 0, fresh = true, lx = 1e9, lz = 0; // fresh — הגענו לכאן בקפיצה (טעינה, מפה, יציאה מבניין): מאכלסים מיד גם מה שמול העיניים
  const st = { shown: 0, opened: 0, closed: 0, rides: 0 };
  const cap = () => CAP[call('render', 'quality')] || CAP.low, tod = () => ctx.clock.tod;
  const add = (s) => { s.id = sites.length; s.r = h1(s.id * 7 + Math.round(s.x) * 131 + Math.round(s.z)); s.q = h1(Math.round(s.x * 3) * 17 + Math.round(s.z * 3)); sites.push(s); const k = Math.floor(s.x / C) * 4096 + Math.floor(s.z / C), l = grid.get(k); if (l) l.push(s); else grid.set(k, [s]); };

  function init() {
    const CT = ctx.api('city'), PD = ctx.api('peds'), fur = CT.streetFurniture() || [], shops = CT.shops() || [], inHole = new Set();
    // חנויות: הדלת, הסחורה שלפניה
    const byG = new Map(); for (const f of fur) if (GOODS.has(f.kind)) { const k = Math.floor(f.x / 12) * 4096 + Math.floor(f.z / 12), l = byG.get(k); if (l) l.push(f); else byG.set(k, [f]); }
    for (const s of shops) {
      const g = s.sign, ty = typeOfBrand(s.brand); if (!g || NO_KEEPER.has(ty) || inHole.has(s.bid)) continue; inHole.add(s.bid);
      const goods = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const f of byG.get((Math.floor(g.x / 12) + i) * 4096 + Math.floor(g.z / 12) + j) || []) { const dx = f.x - g.x, dz = f.z - g.z, o = dx * g.nx + dz * g.nz, u = Math.abs(-dx * g.nz + dz * g.nx); if (o > -0.4 && o < 3.4 && u < 6) goods.push(f); }
      add({ kind: 'shop', x: g.x, z: g.z, nx: g.nx, nz: g.nz, ty, goods, name: s.name, n: 1 });
    }
    for (const f of fur) {
      const fx = -Math.sin(f.ang), fz = -Math.cos(f.ang), o = { x: f.x, z: f.z, y: f.y, fx, fz, f };
      if (f.kind === 'cafe' || f.kind === 'cafeRed' || f.kind === 'cafeTeal') add({ kind: 'cafe', um: f.kind !== 'cafe', n: 2, ...o });
      else if (/^stall/.test(f.kind)) add({ kind: 'stall', n: 2, ...o });
      else if (f.kind === 'bench' || f.kind === 'planterLong') { if (h1(Math.round(f.x) * 91 + Math.round(f.z) * 7) < 0.30) { const w = PD.sidewalk(f.x, f.z, 6); if (w && w.w >= 2.9) add({ kind: 'talk', n: 3, w, ...o }); } }
    }
    return sites.length;
  }

  // ---------- מצלמה: לא נוצרים ולא נעלמים מול העיניים ----------
  const cam = { x: 0, z: 0, dx: 0, dz: 1 };
  function readCam() { const c = ctx.api('render').camera(); if (!c) return; const e = c.matrixWorld.elements, l = hyp(e[8], e[10]) || 1; cam.x = e[12]; cam.z = e[14]; cam.dx = -e[8] / l; cam.dz = -e[10] / l; }
  const seen = (x, z, r = 62) => { if (fresh) return false; const dx = x - cam.x, dz = z - cam.z, d = hyp(dx, dz); return d < 6 || (d < r && (dx * cam.dx + dz * cam.dz) / d > 0.5); };

  // ---------- מה קורה במקום הזה עכשיו: כמה אנשים (0 = ריק) ----------
  const openH = (s) => 7.4 + s.q * 1.1, closeH = (s) => (FOOD.has(s.ty) ? 21.3 : 19.2) + s.q * 0.9;
  function wants(s, h) {
    if (s.kind === 'shop') return h > openH(s) - 0.25 && h < closeH(s) + 0.3 && (s.r < 0.62 || Math.abs(h - openH(s)) < 0.35 || Math.abs(h - closeH(s)) < 0.35) ? 1 : 0;
    if (s.kind === 'cafe') return !rain && h > 8 && h < 21.4 && s.r < (h < 11 ? 0.55 : h < 16 ? 0.75 : 0.85) ? (s.q < 0.25 ? 1 : 2) : 0;
    if (s.kind === 'stall') return h > 7.3 && h < 19.6 && !rain ? (s.r < 0.55 ? 2 : 1) : 0;
    return !rain && h > 8.5 && h < 22 && s.r < (h > 16 ? 0.9 : 0.6) ? (s.q < 0.5 ? 2 : 3) : 0;
  }
  const seedOf = (s, k) => 1 + Math.floor(h1(s.id * 31 + k * 977) * 9000);
  function show(s) {
    const g = { s, A: [], t: 0, step: null, phase: '' }, put = (o) => { const a = cast.add(o); g.A.push(a); return a; };
    if (s.kind === 'cafe') {
      // המושבים: ‎±0.66 לאורך השולחן, ותחת שמשייה גם מצדו השני (furniture_kinds.js · cafe)
      const ux = -s.fz, uz = s.fx, seats = [[-0.62, 0, PI / 2], [0.62, 0, -PI / 2]], n = wants(s, tod());
      for (let i = 0; i < n; i++) {
        const [u, , w] = seats[(i + (s.q > 0.6 ? 1 : 0)) % 2], x = s.x + ux * u, z = s.z + uz * u; void w;
        const a = put({ x, z, yaw: Math.atan2(s.x - x, s.z - z), kind: s.r < 0.15 && i ? 'teen' : h1(s.id + i * 5) < 0.2 ? 'old' : 'man', seed: seedOf(s, i), seatY: s.y + 0.47 }); a.pose = n > 1 || s.q < 0.12 ? POSE.SITTALK : POSE.SIT; a.headYaw = 0;
      }
      if (n > 1 && s.r < 0.30) { // מלצר
        const w = put({ x: s.x + s.fx * 1.25 + ux * 0.5, z: s.z + s.fz * 1.25 + uz * 0.5, role: 'waiter', seed: seedOf(s, 9) }); cast.face(w, s); w.pose = POSE.CARRY; const home = [w.x, w.z];
        g.step = (dt) => { g.t += dt; if (w.path) return; if (g.phase === 'out') { g.phase = ''; g.t = 0; cast.walk(w, [home], 1.1); w.then = (a) => { cast.face(a, s); a.pose = POSE.TALK; }; } else if (g.t > 9 + s.q * 9) { g.phase = 'out'; g.t = 0; w.pose = POSE.CARRY; cast.walk(w, [[home[0] + s.fx * 0.4 + ux * 1.5, home[1] + s.fz * 0.4 + uz * 1.5]], 1.1); } };
      }
    } else if (s.kind === 'stall') {
      // המוכר מאחורי הדוכן, הלקוח מלפנים. צד שיש בו קיר — מתחלפים
      let k = 1; if (solid(s.x - s.fx * 1.05, s.z - s.fz * 1.05, 0.25)) k = -1; const bx = s.x - s.fx * 1.05 * k, bz = s.z - s.fz * 1.05 * k;
      const m = put({ x: bx, z: bz, role: s.q < 0.5 ? 'keeper' : 'baker', kind: s.q < 0.3 ? 'old' : 'man', seed: seedOf(s, 1) }); cast.face(m, s); m.yaw = m.face; m.pose = POSE.ARRANGE;
      const cx = s.x + s.fx * 1.2 * k - s.fz * 0.4, cz = s.z + s.fz * 1.2 * k + s.fx * 0.4; let c = null;
      if (wants(s, tod()) > 1 && !solid(cx, cz, 0.25)) { c = put({ x: cx, z: cz, kind: s.q < 0.8 ? 'man' : 'old', flags: F.SHOPBAG, seed: seedOf(s, 2) }); cast.face(c, s); c.yaw = c.face; c.pose = POSE.TALK; }
      g.t = s.q * 8; g.step = (dt) => { g.t += dt; const u = g.t % 16; m.pose = u < 9 ? POSE.ARRANGE : c ? POSE.TALK : u < 11.5 ? POSE.WAVE : 0; if (c) c.pose = u < 9 ? 0 : POSE.TALK; };
    } else if (s.kind === 'talk') {
      // מעגל קטן בצד המדרכה, מחוץ לפס ההליכה
      const w = s.w, n = wants(s, tod()), e = s.q < 0.5 ? 1 : -1, cx = s.x + w.tx * 1.9 * e, cz = s.z + w.tz * 1.9 * e, off = (cx - w.x) * w.ox + (cz - w.z) * w.oz, d = Math.max(0, w.w / 2 - 0.75 - off), X = cx + w.ox * Math.min(0, d), Z = cz + w.oz * Math.min(0, d);
      if (solid(X, Z, 0.7) || call('city', 'onRoad', X, Z)) return false;
      const base = s.r * TAU, bo = s.r < 0.55; for (let i = 0; i < n; i++) { const a = base + (i / n) * TAU, r = 0.52, p = put({ x: X + Math.sin(a) * r, z: Z + Math.cos(a) * r, yaw: a + PI, kind: bo ? 'teen' : i ? 'man' : 'old', seed: seedOf(s, i), flags: bo && i === 0 ? F.BOOK : i === 1 ? F.PACK : 0 }); p.pose = bo && i === 0 ? 0 : POSE.TALK; }
      g.step = (dt) => { g.t += dt; const k = Math.floor(g.t / 4.5) % g.A.length; for (let i = 0; i < g.A.length; i++) { g.A[i].pose = i === k ? POSE.TALK : 0; g.A[i].watch = i === k ? null : g.A[k]; } };
    } else shop(s, g, put);
    on.set(s, g); st.shown++;
    return true;
  }

  // ---------- בעל החנות ----------
  const tx = (s) => -s.nz, tz = (s) => s.nx;
  const P = (s, u, o) => ({ x: s.x + tx(s) * u + s.nx * o, z: s.z + tz(s) * u + s.nz * o });
  function goodsOut(s, out) { for (const f of s.goods) call('city', 'tuckProp', f.id, !out); s.tucked = !out; }
  function shop(s, g, put) {
    const h = tod(), oh = openH(s), ch = closeH(s), sd = s.q < 0.5 ? 1 : -1; let post = P(s, 1.45 * sd, 0.95); if (solid(post.x, post.z, 0.25) || s.goods.some((f) => hyp(f.x - post.x, f.z - post.z) < 0.75)) post = P(s, 1.15 * sd, 1.3);
    const door = P(s, 0, 0.55), far = P(s, 9 * sd, 1.5), out = h >= oh && h < ch, a = put({ ...(h < oh ? far : post), role: FOOD.has(s.ty) ? 'baker' : 'keeper', kind: s.r < 0.12 ? 'old' : 'man', seed: seedOf(s, 0) });
    const wall = Math.atan2(-s.nx, -s.nz), street = Math.atan2(s.nx, s.nz); a.yaw = street; let i = 0, wait = 0, n = 0;
    const goodAt = (f) => { const dx = f.x - s.x, dz = f.z - s.z, u = dx * tx(s) + dz * tz(s), o = dx * s.nx + dz * s.nz; return P(s, u - Math.sign(u || 1) * 0.2, Math.max(o, 0.2) + 0.85); };
    g.phase = out ? 'day' : h < oh ? 'come' : 'close';
    if (g.phase === 'come') { goodsOut(s, false); cast.walk(a, [[door.x, door.z]], 1.35); }
    g.step = (dt) => {
      const t = tod(); g.t += dt; if (a.path) return; if ((wait -= dt) > 0) return;
      if (g.phase === 'come') { g.phase = 'open'; a.face = wall; a.pose = POSE.ARRANGE; wait = 3.5; i = 0; call('audio', 'play', 'doorOpen', { x: s.x, z: s.z }); return; }
      if (g.phase === 'open') { // מוציא פריט אחרי פריט
        if (n === 1) { const f = s.goods[i - 1]; call('city', 'tuckProp', f.id, false); n = 0; a.pose = POSE.ARRANGE; a.face = Math.atan2(f.x - a.x, f.z - a.z); wait = 1.6; return; }
        if (i < s.goods.length) { const q = goodAt(s.goods[i++]); a.pose = POSE.CARRY; a.face = null; cast.walk(a, [[door.x, door.z], [q.x, q.z]], 1.2); n = 1; return; }
        a.pose = 0; cast.walk(a, [[post.x, post.z]], 1.2); g.phase = 'day'; g.t = 0; s.tucked = false; st.opened++; return;
      }
      if (g.phase === 'day') {
        if (t >= ch || t < oh - 0.5) { g.phase = 'close'; i = s.goods.length; n = 0; return; }
        const u = (g.t + s.q * 20) % 26; // מסדר סחורה, ואז עומד ומברך את מי שעובר
        if (u < 11 && s.goods.length) { const f = s.goods[Math.floor((g.t + s.q * 20) / 26) % s.goods.length], q = goodAt(f); if (hyp(q.x - a.x, q.z - a.z) > 0.3) { a.pose = 0; cast.walk(a, [[q.x, q.z]], 1.1); } else { a.face = Math.atan2(f.x - a.x, f.z - a.z); a.pose = POSE.ARRANGE; } } else if (hyp(post.x - a.x, post.z - a.z) > 0.3) { a.pose = 0; cast.walk(a, [[post.x, post.z]], 1.1); } else { a.face = street; a.pose = u > 22 ? POSE.WAVE : 0; }
        wait = 0.4; return;
      }
      if (g.phase === 'close') {
        if (n === 1) { const f = s.goods[i]; call('city', 'tuckProp', f.id, true); a.pose = POSE.CARRY; n = 0; cast.walk(a, [[door.x, door.z]], 1.2); wait = 0.3; return; }
        if (i > 0) { const q = goodAt(s.goods[--i]); a.pose = 0; a.face = null; cast.walk(a, [[q.x, q.z]], 1.3); n = 1; return; }
        g.phase = 'lock'; a.pose = 0; cast.walk(a, [[door.x, door.z]], 1.2); return;
      }
      if (g.phase === 'lock') { g.phase = 'go'; a.face = wall; a.pose = POSE.ARRANGE; wait = 3.2; s.tucked = true; st.closed++; call('audio', 'play', 'doorClose', { x: s.x, z: s.z }); return; }
      if (g.phase === 'go') { g.phase = 'gone'; a.pose = 0; a.face = null; cast.walk(a, [[far.x, far.z], [P(s, 26 * sd, 1.6).x, P(s, 26 * sd, 1.6).z]], 1.4); return; }
      if (g.phase === 'gone') g.over = true;
    };
  }
  function hide(g) { for (const a of g.A) cast.remove(a); on.delete(g.s); }

  // ---------- אבא וילד, ושליח על אופניים: הולכים לאורך המדרכה, מסתובבים בקצה ----------
  const movers = [];
  function spawnMover(kind, p) {
    const PD = ctx.api('peds'); for (let k = 0; k < 8; k++) {
      const a = rnd() * TAU, d = 45 + rnd() * 50, w = PD.sidewalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 24); if (!w || w.len < 46 || w.w < 2.3 || seen(w.x, w.z, 75)) continue;
      const dir = rnd() < 0.5 ? 1 : -1, m = { kind, w, dir, s: w.s, t: 0, stop: 0, off: 0, A: [] };
      if (kind === 'family') { m.off = 0.3; m.v = 0.95; const dad = cast.add({ x: w.x, z: w.z, kind: 'man', seed: 1 + Math.floor(rnd() * 9000) }); const kid = cast.add({ x: w.x, z: w.z, kind: 'kid', seed: 1 + Math.floor(rnd() * 9000) }); m.A.push(dad, kid); }
      else { m.off = 0.55; m.v = 4.0; const b = cast.add({ x: w.x, z: w.z, role: 'courier', kind: 'teen', seed: 1 + Math.floor(rnd() * 9000) }); m.A.push(b); st.rides++; }
      for (const q of m.A) q.gt = 1e9; movers.push(m); moveOne(m, 0); return true;
    } return false;
  }
  function moveOne(m, dt) {
    const PD = ctx.api('peds'), A = m.A[0]; let v = m.v; m.t += dt;
    if (m.kind === 'bike') { // לא דורסים איש: מאטים מאחורי מי שלפנים; ופעם בכמה זמן עוצרים (מסירה)
      if (m.stop > 0) { m.stop -= dt; v = 0; } else { if (m.t > 14) { m.t = 0; if (rnd() < 0.5) m.stop = 5; } if ((m.chk = (m.chk || 0) - dt) <= 0) { m.chk = 0.25; const f = PD.along(m.w.lane, m.s + m.dir * 3.2, m.dir * m.off * m.w.side); m.near = f ? PD.near(f.x, f.z, 1.5).length : 0; const pl = call('player', 'position'); if (pl && f && hyp(pl.x - f.x, pl.z - f.z) < 2) m.near = 1; } if (m.near) v = 1.0; }
    } else { m.stop -= dt; if (m.t > 11) { m.t = 0; if (rnd() < 0.4) m.stop = 3.5; } if (m.stop > 0) v = 0; }
    m.cv = (m.cv || 0) + Math.max(-dt * 5, Math.min(dt * 2.2, v - (m.cv || 0))); m.s += m.dir * m.cv * dt;
    if (m.s < 2 || m.s > m.w.len - 2) { m.dir = -m.dir; m.s = Math.max(2, Math.min(m.w.len - 2, m.s)); }
    const o = m.dir * m.off * m.w.side; m.o = m.o == null ? o : m.o + Math.max(-dt * 0.9, Math.min(dt * 0.9, o - m.o)); const p = PD.along(m.w.lane, m.s, m.o), q = PD.along(m.w.lane, m.s + m.dir * 0.8, m.o); if (!p || !q) { m.dead = true; return; }
    const yaw = Math.atan2(q.x - p.x, q.z - p.z); if (dt) cast.turnTo(A, yaw, dt * 4); else A.yaw = yaw;
    A.x = p.x; A.z = p.z; A.y = p.y;
    if (m.kind === 'bike') { A.pose = POSE.BIKE; A.ph = (A.ph + dt * m.cv * 1.9) % (TAU * 1000); }
    else {
      const K = m.A[1], s = Math.sin(A.yaw), c = Math.cos(A.yaw), walk = m.cv > 0.2; A.amp = Math.min(0.8, m.cv); A.ph = (A.ph + (dt * m.cv * TAU) / 1.45) % (TAU * 1000);
      K.x = A.x - c * 0.50; K.z = A.z + s * 0.50; const y = PD.along(m.w.lane, m.s, m.o + 0); K.y = y ? y.y : A.y; K.yaw = A.yaw; K.amp = Math.min(1, m.cv * 1.1); K.ph = (K.ph + (dt * m.cv * TAU) / 1.02) % (TAU * 1000); K.pose = POSE.HOLDHAND; K.headYaw = walk ? 0 : -0.8; A.headYaw = walk ? 0 : 0.8; A.pose = 0;
    }
  }

  // מקום של סיפור: סצנה שמפנה את הרחוב, או מטרה של משימה — אנשי הרחוב לא עומדים שם
  let story = [];
  const inStory = (x, z) => { for (let i = 0; i < story.length; i++) if ((story[i].x - x) ** 2 + (story[i].z - z) ** 2 < story[i].r * story[i].r) return true; return false; };
  function readStory() {
    story = []; const c = call('peds', 'clearZone'); if (c) story.push({ x: c.x, z: c.z, r: c.r + 1.5 });
    if (call('missions', 'active')) for (const m of call('ui', 'markers') || []) if (m.kind === 'target' || m.kind === 'item') story.push({ x: m.x, z: m.z, r: 8 });
  }
  // ---------- כל שנייה: מי נכנס ומי יוצא ----------
  function refresh(p, idle) {
    fresh = hyp(p.x - lx, p.z - lz) > 60; lx = p.x; lz = p.z; readCam(); readStory(); rain = !!call('peds', 'raining'); const h = tod(), max = cap(); let n = 0; for (const g of on.values()) n += g.A.length; for (const m of movers) n += m.A.length;
    for (const g of [...on.values()]) { const s = g.s, d = hyp(s.x - p.x, s.z - p.z); if (g.over || inStory(s.x, s.z) || d > FAR || (s.kind !== 'shop' && !wants(s, h) && !seen(s.x, s.z)) || (s.f && !call('city', 'propStands', s.f.id))) { n -= g.A.length; hide(g); } }
    if (!idle) return; const L = []; // מהקרוב לרחוק
    for (let i = Math.floor((p.x - NEAR) / C); i <= Math.floor((p.x + NEAR) / C); i++) for (let j = Math.floor((p.z - NEAR) / C); j <= Math.floor((p.z + NEAR) / C); j++) for (const s of grid.get(i * 4096 + j) || []) {
      const d = hyp(s.x - p.x, s.z - p.z); if (d > NEAR || on.has(s) || inStory(s.x, s.z)) continue;
      if (s.kind === 'shop' && s.goods.length) { const night = h < openH(s) || h > closeH(s); if (!!s.tucked !== night && !seen(s.x, s.z)) goodsOut(s, !night); }
      if (wants(s, h) && !seen(s.x, s.z, 50) && !(s.f && !call('city', 'propStands', s.f.id))) L.push([d * (s.kind === 'shop' ? 1.35 : s.kind === 'talk' ? 1.2 : 1), s]);
    }
    L.sort((a, b) => a[0] - b[0]); let made = 0; for (const [, s] of L) { if (n + s.n > max - 3 || (made > 3 && !fresh)) break; if (show(s)) { n += on.get(s).A.length; made++; } }
    for (let i = movers.length - 1; i >= 0; i--) { const m = movers[i], a = m.A[0], d = hyp(a.x - p.x, a.z - p.z); if (m.dead || inStory(a.x, a.z) || d > 125 || ((rain || h < 7.2 || h > 21.8) && !seen(a.x, a.z))) { for (const q of m.A) cast.remove(q); movers.splice(i, 1); } }
    if (!rain && h > 7.4 && h < 21.5) { const has = (k) => movers.some((m) => m.kind === k); if (!has('bike') && n < max) spawnMover('bike', p); else if (!has('family') && h < 20.5 && n + 1 < max) spawnMover('family', p); }
  }
  return {
    init, st,
    /** quiet — בתוך מבנה / סרט: בלי אף אחד */
    update(dt, quiet) {
      simT += dt; if (quiet) { if (on.size || movers.length) this.clear(); lx = 1e9; return; }
      if (++tick % 40 === 1) { const p = call('player', 'position'); if (p) refresh(p, true); }
      for (const g of on.values()) if (g.step) g.step(dt); for (let i = 0; i < movers.length; i++) if (!movers[i].A[0].pushed) moveOne(movers[i], dt);
    },
    clear() { lx = 1e9; for (const g of [...on.values()]) hide(g); for (const m of movers) for (const q of m.A) cast.remove(q); movers.length = 0; },
    groups: () => [...on.values()].map((g) => ({ kind: g.s.kind, x: g.s.x, z: g.s.z, n: g.A.length, phase: g.phase, name: g.s.name })).concat(movers.map((m) => ({ kind: m.kind, x: m.A[0].x, z: m.A[0].z, n: m.A.length, phase: '' }))),
    sites: () => { const o = {}; for (const s of sites) o[s.kind] = (o[s.kind] || 0) + 1; return o; },
    find: (kind, i = 0) => { const L = sites.filter((s) => s.kind === kind); return L[i % L.length] || null; },
  };
}
