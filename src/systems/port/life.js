// החיים בנמל (r7-port): מחסומים ורמזורים בשערים, מלגזות עם משטחים, עובדים באפוד ובקסדה, חבלי קשירה, מהבהבים וצלילים.
// החישוב — life_sim.js; מה שעומד במקום — city/portyard.js. מה שזז מצויר בשכבה המשותפת (view.extra, 0 קריאות ציור), והאנשים —
// peds/standers.js (קריאה אחת, שתיים כשעומדים ממש לידם, עד 150 מ'). מעל FAR מ' מהנמל — אפס עבודה.
import * as THREE from 'three';
import * as M from './life_mesh.js';
import { createLifeSim, ARM, LIGHT } from './life_sim.js';
import { CENTER, RTG } from './plan.js';
import { shipSize } from './sizes.js';
import { boatOutline } from '../../../quarry/vehicles/boats.js';
import { PORT } from '../../shared/portstate.js';
import { createStanders } from '../peds/standers.js';
import { makeLook } from '../peds/sim.js';
import { F as PF, HELMET, STYLE } from '../peds/mesh.js';

const FAR = 400, LIFT = 0.07, SEE = 270;      // מ' מהמרכז: שחקן / מצלמה; ומרחק הציור של הדברים הקטנים
const HEAR = 180;                             // שומעים עד
const BOLL = { x: 1194.95, z0: 2587, d: 24, n: 18, h: 0.55 }; // עמודי הקשירה (city/portquay.js)
const RED = new THREE.Color(1, 0.09, 0.05), GREEN = new THREE.Color(0.1, 1, 0.3), OFF = new THREE.Color(0.05, 0.05, 0.05), WHITE = new THREE.Color(1, 1, 1);
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** המראה של עובד: גבר, אפוד זוהר, קסדה ובגדי עבודה */
function look(i, role) {
  const L = makeLook(9100 + i * 7919, false, i % 6 === 5 ? 'old' : 'man');
  L.flags = (L.flags & (PF.BEARD | PF.GLASSES | PF.PEOT | PF.TZITZIT)) | PF.VEST | HELMET;
  L.style = STYLE.HIVIS; L.pat = 0; L.stoop = 0;
  L.coat = lin(role === 'signal' ? '#f07a1a' : role === 'guard' ? '#e8d21c' : i % 3 ? '#e8d21c' : '#f07a1a');
  L.shirt = lin(['#26364f', '#3e5a7d', '#4c5358', '#22313c'][i % 4]); L.pants = lin(['#1f2b3d', '#30343a', '#3b3a33'][i % 3]);
  L.acc = lin(role === 'signal' ? '#f4f5f3' : role === 'guard' ? '#1f5fa8' : ['#f0b818', '#f4f5f3', '#e2661a'][i % 3]);
  return L;
}

export function createLife({ ctx, group, sim: port, road, groundAt }) {
  const sim = createLifeSim({ road, sim: port });
  const Y = groundAt(1285, 2760) + LIFT;
  const st = { awake: false, steps: 0, draws: 0, puts: 0, slow: 0, clock: 0, ship: 0, men: null };

  // ---------- צליל: עד שתי לולאות של מנוע מנוף (הקרובים שעובדים), צפצוף של מנוף נוסע, חבטה של מכולה, צופר אונייה ----------
  const A = () => { try { return ctx.api('audio'); } catch { return null; } };
  const loops = [{ c: null, h: null }, { c: null, h: null }], had = new Map(), phase = new Map();
  let beep = 0, lx = 0, lz = 0;
  const one = (id, x, y, z, volume, ref) => { const a = A(); if (a) a.play(id, { x, y, z, volume, ref, max: HEAR }); };
  const near2 = (x, z) => (x - lx) ** 2 + (z - lz) ** 2;
  const works = (c) => !!(c.job || c.cargo) && near2(c.x, c.z) < 150 * 150;
  const motion = (c) => Math.min(1, Math.abs(c.vy) / 3 + Math.abs(c.vb) / 4 + Math.abs(c.va) / 4);
  function hush() { const a = A(); for (const L of loops) { if (L.h && a) a.stop(L.h); L.c = L.h = null; } }
  function pick() { // פעמיים בשנייה: מי שני המנופים הקרובים שעובדים
    const a = A(); if (!a) return;
    let b0 = null, b1 = null, d0 = 1e9, d1 = 1e9;
    for (const c of port.S.cranes) { if (!works(c)) continue; const d = near2(c.x, c.z) - (c === loops[0].c || c === loops[1].c ? 300 : 0); if (d < d0) { b1 = b0; d1 = d0; b0 = c; d0 = d; } else if (d < d1) { b1 = c; d1 = d; } }
    for (const L of loops) if (L.c && L.c !== b0 && L.c !== b1) { if (L.h) a.stop(L.h); L.c = L.h = null; }
    for (let i = 0; i < 2; i++) { const c = i ? b1 : b0; if (!c || loops[0].c === c || loops[1].c === c) continue; const L = loops[0].c ? loops[1] : loops[0]; L.c = c; }
    for (const L of loops) if (L.c && !L.h) L.h = a.play('crane', { loop: true, x: L.c.x, y: Y + 14, z: L.c.z, volume: 0.6, ref: 14, max: HEAR, prio: 1, mo: 0 });
  }
  function sounds(dt) {
    const a = A(); if (!a) return;
    for (const L of loops) if (L.h) a.tune(L.h, L.c.x, Y + 14, L.c.z, motion(L.c));
    for (const c of port.S.cranes) { const q = c.cargo; if (had.get(c) && !q && near2(c.x, c.z) < HEAR * HEAR) one('boxDrop', c.x, c.y - 2.6, c.z, 0.5, 12); had.set(c, !!q); }
    beep -= dt;
    if (beep <= 0) {
      beep = 1.05;
      let b = null, d = 110 * 110, f = null;
      for (const c of port.rtg) if (Math.abs(c.va) > 0.5) { const e = near2(c.x, c.z); if (e < d) { d = e; b = c; } }
      for (const k of sim.forks) if (k.back && k.v > 0.2) { const e = near2(k.x, k.z) * 4; if (e < d) { d = e; f = k; } } // המלגזה חלשה יותר
      if (f) one('portBeep', f.x, Y + 1.5, f.z, 0.45, 7); else if (b) one('portBeep', b.x, Y + 8, b.z, 0.8, 12);
    }
  }

  // ---------- האוניות: חבלים וצופר ----------
  const moored = []; // { sh, ph, L: Float32Array של [x0,y0,z0, x1,y1,z1] × 6 }
  function lines(sh) {
    const d = shipSize(sh.kind), T = boatOutline(d.type, d.L, d.B);
    if (!T) return null;
    const S = T.stations, half = (x) => { for (let i = 0; i + 1 < S.length; i++) if (x >= S[i][0] && x <= S[i + 1][0]) { const t = (x - S[i][0]) / (S[i + 1][0] - S[i][0] || 1); return [S[i][1] + (S[i + 1][1] - S[i][1]) * t, S[i][2] + (S[i + 1][2] - S[i][2]) * t]; } return [S[S.length - 1][1], S[S.length - 1][2]]; };
    const out = new Float32Array(36), dir = Math.cos(sh.h) > 0 ? -1 : 1, base = sh.obj ? sh.obj.position.y : 0; // dir — לאן החרטום על z
    let k = 0;
    for (const e of [1, -1]) for (const [f, reach] of [[0.465, 17], [0.43, 7], [0.35, -20]]) { // ראש, אלכסון, וקפיץ לאחור
      const x = e * f * d.L, [w, s] = half(x), z = sh.z + dir * x, want = z + e * dir * reach;
      const b = Math.max(0, Math.min(BOLL.n - 1, Math.round((want - BOLL.z0) / BOLL.d)));
      out.set([sh.x + w - 0.05, base + d.fb + Math.max(0, s) * 0.8 + 0.25, z, BOLL.x, Y + BOLL.h, BOLL.z0 + b * BOLL.d], k); k += 6;
    }
    return out;
  }
  function ships() { // פעמיים בשנייה
    const F = PORT.fleet; let s = 0;
    if (!F) return;
    for (const sh of F) {
      if (sh.role !== 'crane' && sh.role !== 'south') continue;
      const kind = sh.phases[sh.ph].kind, was = phase.get(sh), close = Math.abs(sh.x - 1182) < 60;
      if (kind !== was) {
        phase.set(sh, kind);
        for (let i = moored.length - 1; i >= 0; i--) if (moored[i].sh === sh) moored.splice(i, 1);
        if (kind === 'dock') { const L = lines(sh); if (L) moored.push({ sh, L }); }
        if (was && (kind === 'dock' || was === 'dock') && near2(sh.x, sh.z) < HEAR * HEAR) one('shipHorn', sh.x, 14, sh.z, 0.7, 45); // נצמדה לרציף, או יוצאת
      }
      if (sh.role === 'crane' && close && Math.abs(sh.z - 2700) < 90) s = kind === 'dock' && sh.t > 12 && sh.t < sh.phases[sh.ph].t - 12 ? Math.max(s, 1) : 2;
    }
    st.ship = s;
  }

  function makeMen() {
    sim.step(0, null, 0, true); // המכוונים מצטרפים כשעגורני הרציף ידועים
    for (const m of sim.men) { m.L = look(m.k, m.role); m.y = Y + (m.role === 'fuel' ? 0.18 : m.role === 'guard' ? 0 : 0); m.hidden = false; }
    st.men = createStanders(sim.men, 'port-men');
    st.men.group.visible = false; group.add(st.men.group);
  }

  /** בכל צעד. d — מהשחקן למרכז הנמל; pl — { x, z, half } או null */
  function step(dt, d, f, pl) {
    if (!st.men && (port.sts.length >= 4 || ++st.clock > 600)) makeMen();
    if (d > FAR) { if (st.awake) { st.awake = false; hush(); had.clear(); phase.clear(); moored.length = 0; } return; }
    const snap = !st.awake; st.awake = true; st.steps++;
    lx = f.x; lz = f.z;
    if ((st.slow -= dt) <= 0) { st.slow = 0.5; ships(); pick(); }
    sim.step(dt, pl, st.ship, snap);
    sounds(dt);
  }

  // ---------- הציור ----------
  const sh = {}, glow = (K, g) => { const s = K.F.shape([{ g, glow: 4 }]); g.dispose(); return s; };
  const lit = (K, g) => { const L = g.userData.lamps, s = K.F.shape([{ g }, L ? { g: L, glow: 1 } : null]); g.dispose(); if (L) L.dispose(); return s; };
  const steps = [
    (K) => { sh.arm = lit(K, M.arm()); const g = M.lens(); sh.lens = K.F.shape([{ g, tint: 1, glow: 4 }]); g.dispose(); sh.beacon = glow(K, M.beacon()); },
    (K) => { sh.body = lit(K, M.truckBody()); },
    (K) => { sh.mast = lit(K, M.truckMast()); sh.forks = lit(K, M.truckForks()); sh.clip = lit(K, M.clipboard()); sh.rope = lit(K, M.rope()); },
    (K) => { sh.pal = [0, 1, 2].map((k) => lit(K, M.pallet(k))); },
  ];
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), v3 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  let built = 0, time = 0, cam = null;
  const seen = (x, z, r = SEE) => (x - cam.x) ** 2 + (z - cam.z) ** 2 < r * r;
  const extra = {
    active: () => false, // לא מעיר את הציור של הנמל לבד: כשהנמל מצויר — גם אנחנו
    draw(K) {
      if (!st.awake || !cam) return;
      if (built < steps.length) { steps[built++](K); return; }
      st.draws++; let n = 0;
      const put = (id, x, y, z, h, col) => { K.put(id, x, y, z, h, col); n++; };
      for (const q of sim.gates) {
        const g = q.g; if (!seen(g.x, g.z)) continue;
        const a = q.a * q.a * (3 - 2 * q.a);
        m4.compose(p3.set(g.x, Y + ARM.y, ARM.z(g)), q4.setFromAxisAngle(X, -a * 1.46), s3.set(1, 1, ARM.len(g))); K.F.put(sh.arm, m4, WHITE); n++;
        const lx0 = g.x - g.dir * 0.165, z = ARM.z(g) - LIGHT.dz, go = q.a > 0.8;
        put(sh.lens, lx0, Y + LIGHT.y + 0.19, z, 0, go ? OFF : RED); put(sh.lens, lx0, Y + LIGHT.y - 0.19, z, 0, go ? GREEN : OFF);
      }
      const on = time % 0.9 < 0.45;
      for (const f of sim.forks) {
        if (seen(f.x, f.z)) {
          put(sh.body, f.x, Y, f.z, f.h); put(sh.mast, f.x, Y + f.fork * 0.5, f.z, f.h); put(sh.forks, f.x, Y + f.fork, f.z, f.h);
          if ((time + f.i * 0.3) % 0.9 < 0.45) put(sh.beacon, f.x - Math.sin(f.h) * 1.0 + Math.cos(f.h) * 0.3, Y + 2.15, f.z + Math.cos(f.h) * 1.0 + Math.sin(f.h) * 0.3, f.h);
        }
        for (const p of f.pals) if (seen(p.x, p.z, 200)) put(sh.pal[p.kind], p.x, Y + p.y, p.z, p.h);
      }
      // מהבהבים: גוררים בתנועה, ומנופי חצר שנוסעים
      for (const t of port.S.tractors) if (t.v > 0.3 && (time + t.i * 0.37) % 0.9 < 0.45 && seen(t.x, t.z, 220)) { const c = Math.cos(t.h), s = Math.sin(t.h); put(sh.beacon, t.x - 0.5 * c + 2.7 * s, t.gy + 3.27, t.z - 0.5 * s - 2.7 * c, t.h); }
      if (on) for (const c of port.rtg) if (Math.abs(c.va) > 0.2) for (const e of [-1, 1]) if (seen(c.x, c.a)) put(sh.beacon, RTG.cx + e * (RTG.span / 2), port.gy + 4.6, c.a, 0);
      for (const m of sim.men) if (m.clip && m.pose === 3 && seen(m.x, m.z, 60)) put(sh.clip, m.x + Math.sin(m.yaw) * 0.44, m.y + 1.07 * m.L.h / 1.75, m.z + Math.cos(m.yaw) * 0.44, -m.yaw + Math.PI);
      for (const o of moored) {
        const s = o.sh, L = o.L; if (s.t < 5 || s.t > s.phases[s.ph].t - 7 || !seen(s.x, s.z, 330)) continue;
        for (let i = 0; i < 36; i += 6) {
          let ax = L[i], ay = L[i + 1], az = L[i + 2]; const N = seen(L[i + 3], L[i + 5], 110) ? 4 : 2, sag = 0.25 + Math.abs(L[i + 5] - L[i + 2]) * 0.03;
          for (let k = 1; k <= N; k++) {
            const t = k / N, x = L[i] + (L[i + 3] - L[i]) * t, z = L[i + 2] + (L[i + 5] - L[i + 2]) * t, y = L[i + 1] + (L[i + 4] - L[i + 1]) * t - Math.sin(t * Math.PI) * sag;
            v3.set(x - ax, y - ay, z - az); const l = v3.length(); q4.setFromUnitVectors(Z, v3.divideScalar(l)); K.F.put(sh.rope, m4.compose(p3.set(ax, ay, az), q4, s3.set(1, 1, l)), WHITE); n++; ax = x; ay = y; az = z;
          }
        }
      }
      st.puts = n;
    },
  };
  /** בכל פריים, לפני הציור של view.js */
  function frame(camera, real, night) {
    cam = null;
    const G = st.men && st.men.group;
    if (!st.awake || !camera) { if (G && G.visible) G.visible = false; return; }
    const c = camera.position, d2 = (c.x - CENTER.x) ** 2 + (c.z - CENTER.z) ** 2;
    if (d2 > (FAR + 60) ** 2) { if (G && G.visible) G.visible = false; return; }
    cam = c; time += real;
    if (G) { st.men.frame(night, time, c); G.visible = st.men.count() > 0; }
  }
  return {
    sim, step, frame, extra, moored,
    /** מלגזות — קיר שזז לשחקן ברגל (כמו הגוררים, index.js) */
    near(x, z, r, out) { if (st.awake) for (const f of sim.forks) if ((f.x - x) ** 2 + (f.z - z) ** 2 < (r + 4) ** 2) out.push({ x: f.x - Math.sin(f.h) * 0.3, y: Y, z: f.z + Math.cos(f.h) * 0.3, heading: f.h, len: 3.3, w: 1.25, h: 2.1, side: f.v > 0.3, v: f.v }); },
    info: () => ({ awake: st.awake, visible: !!(st.men && st.men.group.visible), men: st.men ? st.men.count() : 0, workers: sim.men.length, puts: st.puts, steps: st.steps, draws: st.draws, ship: st.ship, moored: moored.map((o) => o.sh.name), loops: loops.filter((L) => L.h).length }),
    dispose() { hush(); if (st.men) { group.remove(st.men.group); st.men.dispose(); } },
  };
}
