// הים החי (מכונה 139) — הדגים והצבים שרואים מלמעלה: להקות ליד המזחים, במעגנים ובאגמים, דג שקופץ מדי פעם, וצב ים ליד האי.
// הכול במשבצות קבועות של surface_mesh.js (קריאת ציור אחת); אין הקצאות בזמן משחק. רחוק מהמים, בנסיעה מהירה או בתוך מבנה — הרשת כבויה.
import * as THREE from 'three';
import { createSurfaceMesh, FISH, TURTLES, FX, T0, X0 } from './surface_mesh.js';
import { lifeSites, clearance, reach, weightsAt, pickSpecies, hash01 } from './sites.js';
import { topOf } from './look.js';
import { planParks } from '../../shared/parks.js';

const TAU = Math.PI * 2, SEA_Y = 0.25, cl = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NEAR = 58, FAR = 72, GROUPS = 6, PER = FISH / GROUPS; // PER = 12 דגים לכל היותר בלהקה
const CAP = { low: 9, medium: 12, high: 12 };

export function createSurface(ctx) {
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const M = createSurfaceMesh(), rng = ctx.rng('sealife'), rnd = () => rng.next();
  const L = new THREE.Vector3(1, 1, 1), S = new THREE.Vector3(0.6, 0.75, 0.9), cT = new THREE.Color(), cH = new THREE.Color(), cS = new THREE.Color();
  let sites = [], turtles = [], species = [], t = 0, scanT = 9, lightT = 0, on = true, active = 0, jumpT = 4, gone = false, day = -1, hold = false;
  const st = { jumps: 0, drawn: false };
  const G = Array.from({ length: GROUPS }, (_, g) => ({ g, s: null, row: null, n: 0, a: 0, v: 0, cx: 0, cz: 0, fade: 0, far: 0, scare: 0, sx: 0, sz: 0, surf: 0 }));
  const F = Array.from({ length: FISH }, () => ({ x: 0, z: 0, y: 0, h: 0, v: 0, ph: 0, bend: 0, len: 0.4, ox: 0, oz: 0, r: 0, dy: 0, jt: -1, jx: 0, jz: 0, jh: 0 }));
  const X = Array.from({ length: FX }, () => ({ t: 9, life: 1 })); let xi = 0;
  const W = Array.from({ length: TURTLES }, () => ({ on: false, x: 0, z: 0, y: -1, h: 0, ph: 0, a: 0, s: null }));
  const isWater = (x, z) => !!call('world', 'isWater', x, z), depthAt = (x, z) => -(call('world', 'heightAt', x, z) || 0);

  function init(world, spots, sp) {
    species = sp; const Q = lifeSites({ world, plan: planParks(world), spots, SEA_Y, depthAt });
    sites = Q.sites; turtles = Q.turtles;
    for (let i = 0; i < FISH; i++) M.top(i, 0, 0); for (let i = 0; i < TURTLES; i++) { M.paint(T0 + i, '#3a3a1e', '#5d6b52', 1, 1); M.top(T0 + i, 0, 0); } for (let i = 0; i < FX; i++) M.top(X0 + i, 0, 0);
    call('render', 'add', M.mesh); // מוסתרת: התוכנית נבנית במסך הטעינה, ולא בפעם הראשונה שמתקרבים למים (עצירה של 150 מ"ש ויותר במחשב אמיתי)
    if (ctx.sync) show();
  }
  // הרשת והשיידר: רק כשמתקרבים למים שיש בהם דגים (MESH_R), והידור ברקע — הרבה לפני שרואים אותם
  let shown = false; const MESH_R = 420;
  function show() { shown = true; const add = () => { if (!gone) call('render', 'add', M.mesh); }, pr = call('render', 'prepare', M.mesh); if (ctx.sync || !pr || !pr.then) add(); else pr.then(add, add); }
  const nearWater = (c) => sites.some((s) => Math.hypot(s.x - c.x, s.z - c.z) < MESH_R) || turtles.some((s) => Math.hypot(s.x - c.x, s.z - c.z) < MESH_R);
  // המינים של העמדה היום (גם למפה, ליומן ולבדיקות)
  function speciesAt(s) { if (s.day !== ctx.clock.day) { s.day = ctx.clock.day; const rows = weightsAt(species, s.water, s.zone), used = []; s.rows = []; for (let k = 0; k < s.n; k++) { const r = pickSpecies(rows, `${s.id}:${s.day}`, k, used); if (r) { used.push(r.id); s.rows.push(r); } } } return s.rows; }
  const surf = (g) => (g.s.water === 'pond' ? g.s.y : g.s.y + (call('render', 'surfaceAt', g.cx, g.cz, g.dep) || 0));

  function wake(g, s, k) {
    if (s.clear === undefined) s.clear = clearance(s, { isWater, depthAt });
    if (!s.clear) return false;
    const row = speciesAt(s)[k]; if (!row) return false;
    const L0 = topOf(row.id), seed = hash01(`${s.id}:${k}`), slow = s.spot ? cl(call('fishing', 'slow', { id: s.spot, water: s.water }) || 1, 1, 3) : 1;
    const cap = CAP[call('render', 'quality')] || 9, big = 0.34 + row.base * 0.0072;
    Object.assign(g, { s, k, row, n: Math.max(1, Math.round(Math.min(cap, L0[6]) / slow)), a: seed * TAU, v: 0.32 + 0.25 * seed, dir: seed > 0.5 ? 1 : -1, fade: 0, scare: 0, dep: 0 }); // מקום שדגו בו הרבה — פחות דגים (fishing.slow)
    centre(g, 0); g.dep = cl(depthAt(g.cx, g.cz), 0.8, 9); g.y = surf(g); g.up = s.water === 'pond' ? 0 : 0.55 * cl((4.2 - g.dep) / 1.8, 0, 1); // ליד החוף הגל והשטיפה מרימים את המים המצוירים מעל surfaceAt
    for (let i = 0; i < PER; i++) {
      const f = F[g.g * PER + i], q = g.g * PER + i, r = hash01(`${s.id}:${k}:${i}`), r2 = hash01(`${i}:${s.id}:${k}`), sp = big * (0.6 + 0.12 * Math.min(L0[6], 9)) * 1.25;
      f.r = r; f.ox = Math.sin(i * 2.4) * Math.sqrt((i + 0.4) / g.n) * sp; f.oz = Math.cos(i * 2.4) * Math.sqrt((i + 0.4) / g.n) * sp; f.len = big * (0.82 + 0.36 * r2); f.dy = 0.22 + r * Math.min(1.35, (s.water === 'pond' ? 1.3 : g.dep) * 0.42);
      f.x = g.cx + f.ox; f.z = g.cz + f.oz; f.h = r * TAU; f.v = 0.3; f.ph = r2 * 6; f.bend = 0; f.jt = -1;
      M.paint(q, L0[0], L0[1], L0[2], L0[3]); M.kind(q, L0[4], L0[5]); if (i >= g.n) M.top(q, 0, 0);
    }
    return true;
  }
  function sleep(g) { for (let i = 0; i < PER; i++) M.top(g.g * PER + i, 0, 0); g.s = null; }
  // מרכז הלהקה: מסלול איטי וסגור בתוך המים הפנויים
  function centre(g, dt) { g.a += g.v * g.dir * dt * 0.42; const a = g.a + 0.5 * Math.sin(g.a * 0.37 + g.k * 2), r = reach(g.s.clear, a) * (0.52 + 0.4 * Math.sin(g.a * 1.7 + g.k * 3)) ; g.cx = g.s.x + Math.sin(a) * r; g.cz = g.s.z + Math.cos(a) * r; }

  function eye() { const c = call('render', 'camera'); return c ? c.position : null; }
  function scan() {
    const p = call('player', 'position'), c = eye(), vid = call('player', 'vehicle'); if (!p || !c) return; if (!shown) { if (!nearWater(c)) return; show(); }
    const tm = vid ? call('vehicles', 'telemetry', vid) : null, boat = !!tm && tm.kind === 'boat', fast = !!vid && !boat && Math.abs(p.speed || 0) > 12.5;
    const max = !on || hold || fast ? 0 : vid && !boat ? 34 : NEAR; // ברכב — רק ממש ליד המים; מהר — כלום
    for (const g of G) if (g.s) { g.far = Math.hypot(g.s.x - c.x, g.s.z - c.z); if (g.far > (max ? max + FAR - NEAR : 0)) sleep(g); }
    if (max) {
      // הקרובים ביותר שעוד לא ערים
      for (let q = 0; q < 3; q++) {
        let g = G.find((e) => !e.s); let best = null, bk = 0, bd = max;
        for (const s of sites) { if (s.clear === null) continue; const d = Math.hypot(s.x - c.x, s.z - c.z); if (d >= bd) continue; for (let k = 0; k < s.n; k++) if (!G.some((e) => e.s === s && e.k === k)) { best = s; bk = k; bd = d; break; } }
        if (!best) break; if (!g) { for (const e of G) if (e.far > bd + 8 && (!g || e.far > g.far)) g = e; if (!g) break; sleep(g); } // הכול תפוס: הלהקה הרחוקה מפנה מקום לקרובה
        g.far = bd; if (!wake(g, best, bk)) { best.clear = best.clear || null; if (best.clear) break; }
      }
    }
    active = 0; for (const g of G) if (g.s) active++; 
    for (let i = 0; i < TURTLES; i++) {
      const s = turtles[i], w = W[i], d = s ? Math.hypot(s.x - c.x, s.z - c.z) : 1e9, was = w.on; w.on = !!max && d < 90;
      if (w.on && !was) { if (s.clear === undefined) s.clear = clearance(s, { isWater, depthAt }); if (!s.clear) { w.on = false; continue; } w.s = s; w.a = s.r; w.x = s.x; w.z = s.z; w.ph = i * 2; } else if (!w.on && was) M.top(T0 + i, 0, 0);
      if (w.on) active++;
    }
  }
  // מי שמפחיד: סירה בתנועה, או השחקן שבמים
  function threat() { const p = call('player', 'position'); if (!p) return null; const v = call('player', 'vehicle') && Math.abs(p.kmh || 0) > 3; if (!v && !(p.y < 0.6)) return null; return p; }

  function fx(kind, x, y, z, size, life, seed = rnd()) { const i = xi; xi = (xi + 1) % FX; X[i].t = 0; X[i].life = life; const q = X0 + i; M.pos(q, x, y + 0.02, z, 0); M.move(q, size, 0, 0, 0); M.kind(q, 0, kind); M.seed(q, seed); M.top(q, y, 1); }
  function splash(x, y, z, k) { fx(0, x, y, z, 1.6 + k * 2.2, 1.5); fx(1, x, y, z, 0.5 + k * 1.3, 1.6); fx(2, x, y - 0.03, z, 0.5 + k * 0.8, 0.5); }
  function jump(g, i = Math.floor(rnd() * g.n)) { const f = F[g.g * PER + i]; if (f.jt >= 0) return false; f.jt = 0; f.jx = f.x; f.jz = f.z; f.jh = f.h; f.jd = 0.65 + f.len * 0.35; splash(f.x, g.y, f.z, f.len * 0.5); st.jumps++; const c = eye(); if (c && Math.hypot(c.x - f.x, c.z - f.z) < 45) call('audio', 'play', 'splashSmall', { x: f.x, z: f.z, volume: 0.35 }); return true; }

  function update(dt) {
    if (gone || !sites.length) return;
    t += dt; if ((scanT += dt) > 0.5) { scanT = 0; scan(); }
    if (!active) return;
    const who = threat();
    for (const g of G) {
      if (!g.s) continue;
      g.fade = Math.min(1, g.fade + dt * 0.8); centre(g, dt); g.y += (surf(g) - g.y) * Math.min(1, dt * 8);
      if (who && Math.hypot(who.x - g.cx, who.z - g.cz) < 9) { g.scare = 2.4; g.sx = who.x; g.sz = who.z; }
      if (g.scare > 0) g.scare -= dt;
      for (let i = 0; i < g.n; i++) {
        const f = F[g.g * PER + i], q = g.g * PER + i, small = cl(Math.pow(0.45 / f.len, 0.45), 0.6, 1.5);
        if (f.jt >= 0) { // קפיצה: קשת מחוץ למים, הראש קודם
          f.jt += dt; const k = f.jt / f.jd, d = f.len * 2.4 + 0.5; if (k >= 1) { f.jt = -1; f.x = f.jx + Math.sin(f.jh) * d; f.z = f.jz - Math.cos(f.jh) * d; splash(f.x, g.y, f.z, f.len * 0.7); f.v = 1.2; } else {
            f.ph += dt * 26; const up = (0.35 + f.len * 0.75) * 4 * k * (1 - k); M.pos(q, f.jx + Math.sin(f.jh) * d * k, g.y + up - 0.05, f.jz - Math.cos(f.jh) * d * k, f.jh); M.move(q, f.len, f.ph, 0.6 * Math.sin(f.ph), Math.atan((0.35 + f.len * 0.75) * 4 * (1 - 2 * k) / d)); M.top(q, g.y, 1); continue; } }
        const w = t * (0.23 + 0.2 * f.r) + f.r * 9; let tx = g.cx + f.ox * (1 + 0.35 * Math.sin(w)) + 0.35 * Math.sin(w * 2.1), tz = g.cz + f.oz * (1 + 0.35 * Math.cos(w * 0.8)) + 0.35 * Math.cos(w * 1.7), want = 0.3;
        if (g.scare > 0) { const dx = f.x - g.sx, dz = f.z - g.sz, d = Math.hypot(dx, dz) || 1, k = Math.min(1, g.scare); tx += (dx / d) * 3.4 * k; tz += (dz / d) * 3.4 * k; want = 2.6; }
        const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz), th = d > 0.05 ? Math.atan2(dx, -dz) : f.h, e = wrap(th - f.h), turn = cl(e * 2.6, -3.4, 3.4) * (g.scare > 0 ? 2 : 1);
        f.h = wrap(f.h + turn * dt); f.bend += (cl(turn * 0.5, -1.2, 1.2) - f.bend) * Math.min(1, dt * 6);
        const v = Math.min(g.scare > 0 ? 3 : 1.5, want + d * 0.7) * (Math.abs(e) > 1.4 ? 0.45 : 1); f.v += (v - f.v) * Math.min(1, dt * 3);
        f.x += Math.sin(f.h) * f.v * dt; f.z -= Math.cos(f.h) * f.v * dt; f.ph += dt * (2.4 + 7.5 * f.v) * small; if (f.ph > 6283) f.ph -= 6283.185;
        // לא יוצאים אל הגדה
        const rx = f.x - g.s.x, rz = f.z - g.s.z, rr = Math.hypot(rx, rz), lim = reach(g.s.clear, Math.atan2(rx, rz)) + 0.9; if (rr > lim) { f.x = g.s.x + (rx / rr) * lim; f.z = g.s.z + (rz / rr) * lim; }
        const deep = f.dy + 0.07 * Math.sin(w * 3) + (g.scare > 0 ? 0.35 * Math.min(1, g.scare) : 0);
        f.y = g.y - deep; M.pos(q, f.x, f.y, f.z, f.h); M.move(q, f.len, f.ph, f.bend, 0); M.top(q, g.y + g.up, g.fade);
      }
    }
    // מדי פעם דג קופץ
    if ((jumpT -= dt) <= 0) { const list = G.filter((g) => g.s && g.fade > 0.9 && g.row.base >= 28 && g.row.id !== 'FS-SE-13' && g.row.id !== 'FS-SE-12' && g.row.id !== 'FS-LK-06'); jumpT = 7 + rnd() * 9; if (list.length) jump(list[Math.floor(rnd() * list.length)]); }
    for (let i = 0; i < TURTLES; i++) { const w = W[i]; if (w.on) turtle(w, i, dt); }
    for (let i = 0; i < FX; i++) { const x = X[i]; if (x.t >= x.life) continue; x.t += dt; const q = X0 + i; if (x.t >= x.life) M.top(q, 0, 0); else M.phase(q, x.t / x.life); }
  }
  // צב: גולש לאט, עולה לנשום (הראש והגב מעל המים), ויורד
  function turtle(w, i, dt) {
    const s = w.s, slow = 0.055; w.a += slow * dt * (i % 2 ? -1 : 1); const a = w.a + 0.6 * Math.sin(w.a * 0.7), r = reach(s.clear, a) * (0.6 + 0.3 * Math.sin(w.a * 1.9)), tx = s.x + Math.sin(a) * r, tz = s.z + Math.cos(a) * r, dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
    const cyc = (t * 0.045 + i * 0.37) % 1, up = Math.exp(-(((cyc - 0.5) / 0.11) ** 2)), base = s.y + (call('render', 'surfaceAt', w.x, w.z, 4) || 0);
    if (d > 0.3) w.h = wrap(w.h + cl(wrap(Math.atan2(dx, -dz) - w.h) * 0.8, -0.5, 0.5) * dt); const v = Math.min(0.75, 0.25 + d * 0.2) * (1 - 0.5 * up); w.x += Math.sin(w.h) * v * dt; w.z -= Math.cos(w.h) * v * dt;
    w.ph += dt * (1.5 + v); const y0 = w.y; w.y = -0.75 + 0.72 * up; if (up > 0.97 && !w.br) { w.br = true; fx(0, w.x + Math.sin(w.h) * 0.6, base, w.z - Math.cos(w.h) * 0.6, 1.4, 1.8); } else if (up < 0.5) w.br = false;
    M.pos(T0 + i, w.x, base + w.y, w.z, w.h); M.move(T0 + i, 1.4, w.ph, 0, cl((w.y - y0) / Math.max(dt, 1e-3) * 0.6, -0.3, 0.3) + 0.12 * up); M.top(T0 + i, base, 1);
  }

  const v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  // האם משהו מכל אלה בתוך התמונה (כדור לכל להקה מול כיוון המבט)
  function seen(c, o) {
    const E = o || c.position; if (o) v3.set(o.lx - o.x, o.ly - o.y, o.lz - o.z).normalize(); else c.getWorldDirection(v3); const cosF = Math.cos(Math.min(1.4, Math.atan(Math.tan((c.fov * Math.PI) / 360) * Math.hypot(1, c.aspect || 1.7))));
    const hit = (x, y, z, r) => { v4.set(x - E.x, y - E.y, z - E.z); const d = v4.length(); return d < r || v4.dot(v3) / d > cosF * Math.sqrt(Math.max(0, 1 - (r / d) ** 2)) - (r / d); };
    for (const g of G) if (g.s && hit(g.cx, g.y, g.cz, 5)) return true; for (const w of W) if (w.on && hit(w.x, 0, w.z, 1.5)) return true; return false;
  }
  function frame(dt) {
    const c = call('render', 'camera'), show = !gone && active > 0 && on && !hold && !!c && c.layers.isEnabled(0) && seen(c, call('render', 'cameraPose')); M.mesh.visible = st.drawn = show; if (!show) return;
    M.uniforms.uT.value = t % 1000; M.push();
    if ((lightT -= dt) <= 0) {
      lightT = 0.25; const R = ctx.api('render'); if (R.skyTint && R.skyTint(cT, cH, cS)) { // אותו חשבון אור כמו של דגמי הדיג
        const nt = R.isNight() ? 1 : 0, sd = R.sunDirection(), k = nt ? 0.02 : 0.5 * Math.sqrt(Math.max(0, sd.y)); S.set(cT.r * 0.45 + cH.r * 0.55, cT.g * 0.45 + cH.g * 0.55, cT.b * 0.45 + cH.b * 0.55); if (nt) S.addScalar(0.035);
        L.set(S.x * 0.8 + cS.r * k, S.y * 0.8 + cS.g * k, S.z * 0.8 + cS.b * k).addScalar(0.04); M.uniforms.uLight.value.copy(L); M.uniforms.uSky.value.copy(S); M.uniforms.uSunDir.value.set(sd.x, Math.max(0.1, sd.y), sd.z); } }
  }
  return {
    mesh: M.mesh, tris: M.tris, init, update, frame, sites: () => sites, speciesAt,
    hold(k) { hold = !!k; scan(); }, setEnabled(k) { on = !!k; scan(); return on; },
    fish: () => G.filter((g) => g.s).flatMap((g) => F.slice(g.g * PER, g.g * PER + g.n).map((f) => ({ id: g.row.id, site: g.s.id, x: f.x, z: f.z, air: f.jt >= 0 }))),
    turtles: () => W.filter((w) => w.on).map((w) => ({ x: w.x, z: w.z, y: w.y, h: w.h })),
    // לאלבום של מצלמת הטלפון (r8-goals): מי שמצויר עכשיו, במטרים. kind — המזהה מ-data/fishing/life.json, או 'sea_turtle'
    photoList(x, z, r) {
      const o = []; if (!st.drawn) return o; const near = (q) => Math.hypot(q.x - x, q.z - z) <= r;
      for (const g of G) if (g.s && g.fade > 0.5) for (let i = 0; i < g.n; i++) { const f = F[g.g * PER + i]; if (f.jt < 0 && near(f)) o.push({ kind: g.row.id, x: f.x, y: f.y - 0.05, z: f.z, h: Math.max(0.08, f.len * 0.3), w: f.len }); }
      for (const w of W) if (w.on && near(w)) o.push({ kind: 'sea_turtle', x: w.x, y: w.s.y + w.y - 0.1, z: w.z, h: 0.4, w: 1.4 });
      return o;
    },
    jump(id) { const g = G.find((q) => q.s && (!id || q.s.id === id)); return g ? jump(g) : false; },
    stats: () => ({ active, drawn: st.drawn, jumps: st.jumps, tris: M.tris, groups: G.filter((g) => g.s).map((g) => `${g.s.id}:${g.row.id}×${g.n}`) }),
    dispose() { gone = true; call('render', 'remove', M.mesh); M.dispose(); },
  };
}
