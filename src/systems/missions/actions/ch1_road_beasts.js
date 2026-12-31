// חיות ודברים על הכביש: ברווזים, עדר כבשים, אבטיחים שנפלו ממשאית, ועץ שנופל בסערה. החוזה — ch1_road_shows.js.
// חיות ואנשים לא נפגעים לעולם: dodge מזיז אותם הצידה עוד לפני הרכב, ומי שהרכב כבר נוגע בו — מיד החוצה.
import * as THREE from 'three';
import { F, pedBody } from '../../peds/mesh.js';
import { makeShow, spot, people, flock, part, G, threats, dodge, roadCar, detour, roadAt, groundY, rel, D, wrap, clamp, sound, rand, cars, headingOf } from './ch1_road_kit.js';

const PI = Math.PI;
const toward = (o, x, z, v, dt) => { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < 0.02) return 0; const s = Math.min(d, v * dt); o.x += (dx / d) * s; o.z += (dz / d) * s; return s / dt; };
const face = (o, dx, dz, dt, k = 7) => { if (dx || dz) o.h += wrap(headingOf(dx, dz) - o.h) * Math.min(1, dt * k); };
// כמה מהר חוצים: אמצע הטור (mid) מגיע לאמצע הכביש כשהשחקן כ-20 מ' משם. תמיד ממשיכים, גם אם הוא עצר — הדרך לא נשארת חסומה
const pace = (d, mid, near, slow, fast) => { if (near < 21 || d > mid) return fast * 0.8; const want = mid * clamp(1 - (near - 21) / 66, 0, 1); return clamp((want - d) * 1.6, slow, fast * 1.7); };
// r — מרחק מאמצע הכביש (חיובי: הצד שממנו באים). מעבר למדרכה לא ממשיכים אל הבניינים אלא פונים לאורכה
const path = (q, s, r, f, edge) => (r > edge ? rel(q, s * edge, f + (r - edge)) : r < -edge ? rel(q, -s * edge, f + (-edge - r)) : rel(q, s * r, f));
const inside = (a, list) => list.some((v) => { const dx = a.x - v.x, dz = a.z - v.z, f = dx * Math.sin(v.heading) - dz * Math.cos(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); return Math.abs(f) < v.hl - 0.3 && Math.abs(r) < v.hw - 0.2; });

// ---------- ברווז ותשעה ברווזונים ----------
function duckParts(kid) {
  // פונה אל ‎-z, עומד על y=0. גוף, צוואר, ראש, מקור, זנב, רגליים; הכנפיים בנפרד
  const body = kid ? 0xffd21f : 0xf6f4ec, dark = kid ? 0xf2b705 : 0xd9d5c6, or = 0xff7d12, T = part();
  T.add(G.ball(0.2, 10, 7), body, [0, 0.27, 0.02], [0.12, 0, 0], [0.92, 0.82, 1.45], 0.35).add(G.cone(0.11, 0.24, 7), dark, [0, 0.35, 0.33], [1.15, 0, 0], [1, 1, 0.6]);
  T.add(G.cyl(0.07, 0.1, kid ? 0.14 : 0.26, 8), body, [0, kid ? 0.42 : 0.47, -0.19], [-0.2, 0, 0]).add(G.ball(kid ? 0.135 : 0.115, 9, 7), kid ? body : 0x1f7a4a, [0, kid ? 0.54 : 0.64, -0.23]);
  if (!kid) T.add(G.cyl(0.082, 0.09, 0.035, 9), 0xffffff, [0, 0.53, -0.205], [-0.2, 0, 0]);
  T.add(G.box(0.1, 0.035, 0.15), or, [0, kid ? 0.52 : 0.62, -0.37]);
  for (const s of [-1, 1]) T.add(G.ball(0.021, 5, 4), 0x111111, [s * 0.075, kid ? 0.575 : 0.675, -0.31]);
  return T;
}
const wingPart = (kid) => part().add(G.ball(0.15, 8, 5), kid ? 0xf7c012 : 0xe4e0d2, [0.05, -0.07, 0.03], [0, 0, 0], [0.32, 0.8, 1.5]);
const footPart = () => part().add(G.box(0.035, 0.13, 0.035), 0xff7d12, [0, -0.06, 0]).add(G.box(0.12, 0.025, 0.15), 0xff7d12, [0, -0.125, -0.04]);
export function ducks(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(130, b.ahead || 150), to: 215, side: 2.2, both: true, along: [-1.5, 1.5, 5, 9], junction: 28 }); if (!q) return null;
  const s = q.side, EDGE = q.hw + 1.5, N = 10, at = rel(q, 0, 0), r = rand(77 + Math.round(at.x)), T = [];
  for (let i = 0; i < N; i++) { const k = i > 0, w = wingPart(k), f = footPart(); T.push(duckParts(k), w, w, f, f); }
  const fl = flock(E, 'road-ducks', at, T, N), K = people(E, 1);
  const R0 = q.hw + 1, step = 1.05, hx = Math.cos(q.h), hz = Math.sin(q.h); // הולכים לרוחב הכביש, מהצד s אל הצד השני
  const H = headingOf(-hx * s, -hz * s), L = [];
  // מתחילים כשהראשון כבר על שפת הכביש — הטור מאחוריו על המדרכה
  for (let i = 0; i < N; i++) { const p = path(q, s, R0 + i * step, (r() - 0.5) * 0.3, EDGE); L.push({ x: p.x, z: p.z, h: H, r: i ? 0.38 : 0.55, k: i ? 1.6 + r() * 0.2 : 2.6, o: r() * 6.3, y: 0, vy: 0, w: 0, fl: 0, i, lean: i % 2 ? 1 : -1, wob: r() * 6.3 }); }
  const man = K.C.add({ ...rel(q, s * (q.hw + 0.55), -2.6), h: q.h + PI, kind: 'man', pose: 4 }); man.cheerK = 0; man.L.flags |= F.HAT; const look = {}; man.face = look;
  const trail = []; let go = false, d = 0, near = 999, t = 0, hits = 0, qt = 0; const total = 2 * q.hw + 3.2 + N * step;
  const S = makeShow(E, {
    at: () => at,
    step(dt) {
      t += dt; const p = E.pos(); near = D(p, at); look.x = p.x; look.z = p.z;
      if (!go && near < 92) go = true;
      const th = near < 140 ? threats(E, at) : [];
      if (go) {
        d = Math.min(total, d + dt * pace(d, q.hw + 1 + N * step * 0.45, near, 0.4, 1.7));
        if ((qt -= dt) < 0 && near < 60) { qt = 0.55 + r() * 0.7; sound(E, 'chirp', L[1 + Math.floor(r() * 8)], 0.8); }
      }
      for (const a of L) {
        const e = dodge(E, a, th);
        const g = path(q, s, R0 + a.i * step - d, Math.sin(d * 0.8 - a.i * 0.5) * 0.28, EDGE), ox = a.x, oz = a.z;
        if (e) { // בורח הצידה, ומי שהרכב קרוב אליו — מתעופף קצת
          const v = 3.4 + e.near * 4.5; a.x += e.x * v * dt; a.z += e.z * v * dt; a.fl = 0.7; if (e.near > 0.45 && a.y < 0.02) a.vy = 2.3 + (a.i % 3) * 0.35;
        } else if (go || a.fl > 0) toward(a, g.x, g.z, a.fl > 0 ? 0.6 : 2.3, dt);
        a.fl = Math.max(0, a.fl - dt * 0.6);
        a.vy -= 6.5 * dt; a.y = Math.max(0, a.y + a.vy * dt); if (!a.y && a.vy < 0) a.vy = 0;
        const mx = a.x - ox, mz = a.z - oz, sp = Math.hypot(mx, mz) / dt; if (sp > 0.12) face(a, mx, mz, dt, 9); else if (d >= total) face(a, p.x - a.x, p.z - a.z, dt, 2); a.w = sp;
        a.wob += dt * (sp > 0.12 ? 7 + sp * 2.6 : 0); if (inside(a, th)) hits++;
      }
      K.step(dt); man.h = q.h + PI - s * 0.25; return false;
    },
    draw() {
      const on = near < 250; fl.root.visible = on; K.draw(); if (!on || near > 150 && t > 1 && !go) return;
      for (const a of L) {
        const j = a.i * 5, x = a.x - at.x, z = a.z - at.z, y = fl.lift(a.x, a.z), run = a.w > 0.12 ? 1 : 0, roll = Math.sin(a.wob) * 0.17 * run, Y = y + a.y + (0.13 + Math.abs(Math.sin(a.wob)) * 0.03 * run) * a.k * 0.95, ry = -a.h, c = Math.cos(ry), n = Math.sin(ry);
        fl.set(j, x, Y - 0.07 * a.k, z, a.y > 0.05 ? -0.35 : 0, ry, roll, a.k);
        const fly = a.y > 0.03 || a.fl > 0.25, flap = fly ? 1.15 + Math.sin(t * 34 + a.o) * 0.75 : 0.06 + Math.max(0, Math.sin(t * 0.9 + a.o) - 0.96) * 12;
        for (const w of [-1, 1]) { const lx = w * 0.17 * a.k, ly = 0.3 * a.k; fl.set(j + (w < 0 ? 1 : 2), x + lx * c, Y + ly, z - lx * n, 0, ry, w * flap, a.k, a.k * (fly ? 1.45 : 1), a.k); }
        for (const w of [-1, 1]) { const lx = w * 0.09 * a.k, sw = Math.sin(a.wob + (w > 0 ? 0 : PI)) * 0.55 * run; fl.set(j + (w < 0 ? 3 : 4), x + lx * c, Y + 0.02, z - lx * n, sw, ry, 0, a.k); }
        fl.blob(a.i, x, y, z, a.k * (0.38 - Math.min(0.2, a.y * 0.1)));
      }
      fl.commit();
    },
    dispose() { fl.dispose(); K.dispose(); },
  });
  S.hits = () => hits; return S;
}

// ---------- עדר כבשים ורועה עם פנס ----------
function sheepPart(o) {
  const wool = o.black ? 0x3b3532 : o.tone, T = part();
  T.add(G.lump(0.4, 1, 0.55, o.seed), wool, [0, 0.72, 0.05], [0, 0, 0], [0.86, 0.84, 1.36], 0.18).add(G.lump(0.2, 1.4, 0.4, o.seed + 2), wool, [0, 0.8, 0.62], [0, 0, 0], [0.8, 0.8, 0.8], 0.15); // גוף וזנב
  return T;
}
const headPart = (o) => { const wool = o.black ? 0x3b3532 : o.tone, skin = o.black ? 0x1d1a19 : 0x4a3d36, T = part(); T.add(G.ball(0.15, 8, 6), skin, [0, 0, -0.16], [0.35, 0, 0], [0.8, 0.95, 1.45], 0.25).add(G.lump(0.17, 1.6, 0.4, o.seed), wool, [0, 0.1, 0.02], [0, 0, 0], [1, 0.85, 1]); for (const s of [-1, 1]) { T.add(G.ball(0.08, 6, 4), skin, [s * 0.2, 0.03, -0.02], [0, 0, s * -0.45], [1.5, 0.45, 0.8]); T.add(G.ball(0.028, 5, 4), 0xf4f0e4, [s * 0.095, 0.06, -0.27]); T.add(G.ball(0.016, 5, 4), 0x0a0a0a, [s * 0.108, 0.06, -0.29]); } return T; };
export function sheep(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(130, b.ahead || 150), to: 215, side: 2.6, along: [-2, 1, 4], junction: 26, bend: 0.3, highway: false }); if (!q) return null;
  // שני צדדים פנויים — חוצים; צד אחד (דרך הגבעה: קיר או מדרון ממול) — העדר כבר על הכביש, ויוצא אל הצד הפנוי
  const two = q.sides.length > 1, s = two ? q.side : -q.side, EDGE = q.hw + 1.9, IN = two ? q.hw + 0.9 : q.hw - 6, N = 14, at = rel(q, 0, 0), r = rand(41 + Math.round(at.x)), T = [], L = [], tones = [0xfffaf0, 0xf8f1e2, 0xffffff, 0xf1e8d6];
  const leg = (o) => part().add(G.cyl(0.05, 0.042, 0.44, 6), o.black ? 0x1d1a19 : 0x4a3d36, [0, -0.21, 0]);
  for (let i = 0; i < N; i++) { const o = { black: i === 4 || i === 11, tone: tones[i % 4], seed: i + 1 }, l = leg(o); T.push(sheepPart(o), headPart(o), l, l, l, l); }
  T.push(part().add(G.cyl(0.022, 0.028, 1.75, 6), 0x7a5230, [0, 0.875, 0]).add(G.cyl(0.02, 0.022, 0.26, 6), 0x7a5230, [0.08, 1.8, 0], [0, 0, -0.9])); // מקל הרועה
  T.push(part().add(G.cyl(0.1, 0.12, 0.05, 8), 0x2b2f33, [0, -0.15, 0]).add(G.cyl(0.03, 0.12, 0.09, 8), 0x2b2f33, [0, 0.15, 0]).add(G.cyl(0.012, 0.012, 0.3, 5), 0x2b2f33, [0, 0.3, 0])); // הפנס
  const fl = flock(E, 'road-sheep', at, T, N), glow = flock(E, 'road-lantern', at, [part().add(G.cyl(0.085, 0.085, 0.24, 8), 0xffc35a, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0)]);
  glow.mesh.material = glow.mesh.material.clone(); glow.mesh.material.emissive.set(0xffa63d); glow.mesh.material.emissiveIntensity = 2.4; glow.mesh.castShadow = false;
  const H = headingOf(-Math.cos(q.h) * s, -Math.sin(q.h) * s);
  // שלוש שורות פרועות. חמש כבר על הכביש כשמגיעים, השאר אחריהן
  for (let i = 0; i < N; i++) { const c = Math.floor(i / 3), w = (i % 3) - 1, back = c * 1.7 + r() * 0.5 - 2.2, sd = w * 1.6 + (r() - 0.5) * 0.8, p = path(q, s, IN + back, sd, EDGE); L.push({ x: p.x, z: p.z, h: H, back, sd, r: 0.68, k: (i % 5 === 2 ? 0.85 : 1.2 + r() * 0.18), o: r() * 6.3, ph: r() * 6.3, y: 0, vy: 0, w: 0, i, lean: i % 2 ? 1 : -1, nod: 0 }); }
  const K = people(E, 1), MR = two ? q.hw + 1.4 : q.hw - 0.8, m0 = rel(q, s * MR, -3.1), man = K.C.add({ x: m0.x, z: m0.z, h: H, kind: 'elder', pose: 0 }); man.cheerK = 0; man.r = 0.45;
  man.L.flags = F.HAT | F.BEARD | F.LONG | F.COAT; man.L.coat = [0.2, 0.13, 0.07]; man.L.pants = [0.09, 0.07, 0.06]; man.L.stoop = 0.05; pedBody(man.L);
  const total = IN + q.hw + 1.5 + 7; let d = 0, near = 999, t = 0, tg = 0, go = false, hits = 0;
  const S = makeShow(E, {
    at: () => at,
    step(dt) {
      t += dt; const p = E.pos(); near = D(p, at); if (near < 85) go = true; if (go) tg += dt;
      const th = near < 140 ? threats(E, at) : [], close = th.some((v) => D(v, at) < 20);
      if (go) d = Math.min(total, d + dt * pace(d, Math.max(0.8, IN + 1.2), near, Math.min(0.5, 0.1 + tg * 0.03), 1.35));
      for (const a of L) {
        const ox = a.x, oz = a.z, e = dodge(E, a, th), g = path(q, s, IN + a.back - d, a.sd + Math.sin(d * 0.5 + a.o) * 0.35, EDGE);
        if (e) { const v = 1.6 + e.near * 5.4; a.x += e.x * v * dt; a.z += e.z * v * dt; if (e.near > 0.55 && a.y < 0.01) a.vy = 1.9; } else toward(a, g.x, g.z, 2, dt);
        for (const o of L) if (o !== a) { const dx = a.x - o.x, dz = a.z - o.z, l = Math.hypot(dx, dz) || 0.01, m = 0.95 * (a.k + o.k) / 2; if (l < m) { const f = Math.min(0.5, (m - l)) * dt * 3; a.x += (dx / l) * f; a.z += (dz / l) * f; } } // לא זו בתוך זו
        dodge(E, a, th);
        a.vy -= 7 * dt; a.y = Math.max(0, a.y + a.vy * dt); if (!a.y && a.vy < 0) a.vy = 0;
        const mx = a.x - ox, mz = a.z - oz, sp = Math.hypot(mx, mz) / dt; a.w += (sp - a.w) * Math.min(1, dt * 8); if (a.w > 0.25) face(a, mx, mz, dt, 5); a.ph += dt * (a.w > 0.15 ? 5 + a.w * 2.4 : 0); if (inside(a, th)) hits++;
      }
      // הרועה הולך אחריהן, ובצד: מחכה שהרכב יעבור
      const e = dodge(E, man, th), g = path(q, s, MR - Math.max(0, d - 5.5), -3.1, EDGE), ox = man.x, oz = man.z;
      if (e) { man.x += e.x * 3.4 * dt; man.z += e.z * 3.4 * dt; } else if (d > 5.5 && !(close && d < 8)) toward(man, g.x, g.z, 1.35, dt);
      const sp = Math.hypot(man.x - ox, man.z - oz) / dt; K.step(dt); man.amp = sp > 0.15 ? 0.8 : 0; if (sp > 0.15) { man.ph += dt * 5.5; face(man, man.x - ox, man.z - oz, dt); } else man.h += wrap(headingOf(p.x - man.x, p.z - man.z) - man.h) * Math.min(1, dt * 3); man.y = groundY(E, man.x, man.z); man.pose = sp > 0.15 ? 0 : 4;
      return false;
    },
    draw() {
      const on = near < 250; fl.root.visible = glow.root.visible = on; K.draw(); if (!on || (near > 150 && !go && t > 1)) return;
      for (const a of L) {
        const j = a.i * 6, x = a.x - at.x, z = a.z - at.z, y = fl.lift(a.x, a.z), run = clamp(a.w * 1.6, 0, 1), ry = -a.h, c = Math.cos(ry), n = Math.sin(ry), Y = y + a.y + Math.abs(Math.sin(a.ph)) * 0.035 * run, put = (i, lx, ly, lz, rx, rz = 0, dy = 0) => fl.set(i, x + (lx * c + lz * n) * a.k, Y + ly * a.k, z + (-lx * n + lz * c) * a.k, rx, ry + dy, rz, a.k);
        put(j, 0, 0, 0, Math.sin(a.ph) * 0.05 * run, Math.sin(a.ph * 0.5) * 0.05 * run);
        put(j + 1, 0, 0.98 - Math.max(0, Math.sin(t * 0.5 + a.o) - 0.7) * (1 - run) * 1.2, -0.56, 0.1 + Math.sin(a.ph) * 0.12 * run, 0, Math.sin(t * 0.8 + a.o) * 0.35);
        [[-0.2, -0.33, 0], [0.2, -0.33, PI], [-0.2, 0.42, PI], [0.2, 0.42, 0]].forEach(([lx, lz, o], i) => put(j + 2 + i, lx, 0.45, lz, Math.sin(a.ph + o) * 0.5 * run));
        fl.blob(a.i, x, y, z, a.k * 1.05);
      }
      const mh = man.h, y = fl.lift(man.x, man.z), hx = man.x - at.x, hz = man.z - at.z, R = (rr, f) => [hx + Math.cos(mh) * rr + Math.sin(mh) * f, hz + Math.sin(mh) * rr - Math.cos(mh) * f], a = R(-0.42, 0.2), l = R(0.46, 0.24), sw = Math.sin(t * 2.2) * 0.12;
      fl.set(N * 6, a[0], y, a[1], 0.06, -mh, 0.05); fl.set(N * 6 + 1, l[0], y + 0.86, l[1], sw, -mh, 0, 1.35); fl.commit(); glow.set(0, l[0], y + 0.86, l[1], sw, -mh, 0, 1.35); glow.commit();
    },
    dispose() { fl.dispose(); const m = glow.mesh.material; glow.dispose(); m.dispose(); K.dispose(); },
  });
  S.hits = () => hits; return S;
}

// ---------- אבטיחים שנופלים ממשאית ----------
function melonPart() {
  const g = G.ball(1, 10, 7), T = part(), P = g.attributes.position, n = P.count, pos = P.array.slice();
  T.add(g, 0x7cc552, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0.2);
  // פסים כהים מקוטב לקוטב, גבעול בקצה
  for (let i = 0; i < n; i++) { const a = Math.atan2(pos[i * 3 + 2], pos[i * 3]); if (Math.round(((a + PI) / (2 * PI)) * 10) % 2) { T.c[i * 3] *= 0.12; T.c[i * 3 + 1] *= 0.2; T.c[i * 3 + 2] *= 0.14; } }
  return T.add(G.cyl(0.05, 0.07, 0.18, 5), 0x8a6a35, [0, 1.05, 0]);
}
function splatPart(r) {
  const T = part(); // כתם אדום שטוח, פלחים ירוקים־לבנים־אדומים, גרעינים
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + r() * 0.4, d = i ? 0.28 + r() * 0.38 : 0; T.add(G.cyl(0.34 - i * 0.02, 0.36 - i * 0.02, 0.02, 11), i % 3 ? 0xe01f35 : 0xf0445a, [Math.cos(a) * d, 0.012 + i * 0.002, Math.sin(a) * d], [0, a, 0], [1.25, 1, 0.85], 0); }
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(), d = 0.32 + r() * 0.4, at = [Math.cos(a) * d, 0.07, Math.sin(a) * d], ro = [r() * 0.5 - 0.25, a, r() * 0.6]; T.add(G.ball(0.17, 8, 5), 0x2a7a30, at, ro, [1.2, 0.5, 0.75], 0.1).add(G.ball(0.155, 8, 5), 0xf3f2dc, [at[0], at[1] + 0.025, at[2]], ro, [1.2, 0.5, 0.75], 0).add(G.ball(0.14, 8, 5), 0xf0283f, [at[0], at[1] + 0.05, at[2]], ro, [1.2, 0.5, 0.75], 0); }
  for (let i = 0; i < 12; i++) { const a = r() * 6.3, d = r() * 0.75; T.add(G.ball(0.022, 4, 3), 0x1a1210, [Math.cos(a) * d, 0.035, Math.sin(a) * d], [0, a, 0], [1.6, 0.7, 1], 0); }
  return T;
}
// הכפתורים של הנוסע (m05.s7): אותו אירוע, מטען אחר. מתגלגלים על הצד, ומי שנדרס נשבר לשניים
const BTN = [0xe8232e, 0x1f7be0, 0xffc400, 0x2fb344, 0xffffff, 0x9b3fd1, 0xff7a1a];
function buttonPart(c) { // הציר ב-y (כמו האבטיח): דיסקית עם שוליים וארבעה חורים
  const T = part().add(G.cyl(1, 1, 0.26, 18), c, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0.12); for (const y of [-1, 1]) { T.add(G.cyl(0.78, 0.84, 0.05, 18), new THREE.Color(c).multiplyScalar(0.72).getHex(), [0, y * 0.14, 0], [0, 0, 0], [1, 1, 1], 0); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; T.add(G.cyl(0.13, 0.13, 0.04, 8), 0x14161a, [Math.cos(a) * 0.32, y * 0.165, Math.sin(a) * 0.32], [0, 0, 0], [1, 1, 1], 0); } }
  return T;
}
function snapPart(c) { const T = part(); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) T.add(G.box(0.36, 0.05, 0.2), c, [s * 0.14 + (i - 1.5) * 0.05, 0.03 + i * 0.012, (i - 1.5) * 0.17 * s], [0, s * 0.5 + i * 0.35, 0.05 * s], [1, 1, 1], 0); return T; }
export const buttons = (ctx, b) => melons(ctx, { ...b, load: 'buttons' });
export function melons(ctx, b) {
  const BT = b.load === 'buttons';
  const { E, R } = ctx, V = E.api('vehicles'), from = Math.max(122, b.ahead || 130); if (!R.path) return null;
  let q = null, W = null; for (let m = from; m < from + 90 && !q; m += 10) { const x = ctx.ahead(m, 0), w = x && roadAt(E, x.x, x.z); if (x && w && !w.bridge) { const c = rel(x, w.lane, 0); if (!V.nearest(c.x, c.z, 9)) { q = x; W = w; } } }
  if (!q || R.lens[R.lens.length - 1] - q.s < 150) return null;
  const c = roadCar(E, 'workpickup', R.path, q.s, W.lane, { color: BT ? 0xf2f2ee : 0x3f7f4a, speed: 6 }); if (!c) return null;
  const N = BT ? 18 : 16, LOAD = BT ? 19 : 30, // אבטיח אמיתי: 28–34 ס"מ, ולכן יותר מהם
    r = rand(19 + Math.round(q.x)), mp = BT ? null : melonPart(), one = BT ? BTN.map(buttonPart) : null, T = [], pc = (i) => (BT ? one[i % 7] : mp); let crushed = 0, told = false; for (let i = 0; i < N; i++) T.push(pc(i)); for (let i = 0; i < N; i++) T.push(BT ? snapPart(BTN[i % 7]) : splatPart(r)); for (let i = 0; i < LOAD; i++) T.push(pc(i)); T.push(crate());
  let at = { x: q.x, z: q.z }, fl = flock(E, 'road-melons', at, T, N), t = 0, ph = 'drive', drop = 0, dt0 = 0, near = 999, center = null, away = 0; const L = [], sp = V.spec('workpickup'), OUT = V.object3d(c.vid);
  function crate() { const K = part(), w = 0.82, l = 1.12, col = 0xb98a4e; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) K.add(G.box(0.05, 0.13, l * 2), col, [s * w, 0.1 + k * 0.17, 0]).add(G.box(w * 2, 0.13, 0.05), col, [0, 0.1 + k * 0.17, s * l]); return K; }
  for (let i = 0; i < N; i++) { fl.hide(i); fl.hide(N + i); }
  // מיקום בארגז (מקומי לרכב: x ימינה, z אחורה) ← עולם
  const w3 = (lx, ly, lz) => { const v = c.v, h = v.heading, f = -lz; return { x: v.x + Math.cos(h) * lx + Math.sin(h) * f, z: v.z + Math.sin(h) * lx - Math.cos(h) * f, y: groundY(E, v.x, v.z) + ly }; };
  const bed = { y: 0.86, z: sp.len / 2 - 1.28 }, load = Array.from({ length: LOAD }, (_, i) => (BT ? { x: ((i % 4) - 1.5) * 0.39, y: bed.y + 0.24 + (i > 7 ? 0.36 : 0) + (i > 15 ? 0.3 : 0), z: bed.z + (Math.floor(i / 4) % 3 - 1) * 0.62 + (i > 7 ? 0.25 : 0), r: 0.23 + r() * 0.03, a: r() * 6, on: true }
      : { x: ((i % 5) - 2) * 0.32 + (r() - 0.5) * 0.03 + (i > 24 ? 0.1 : 0), y: bed.y + 0.19 + (i > 24 ? 0.25 : 0), z: bed.z + (i > 24 ? (r() - 0.5) * 1.4 : (Math.floor(i / 5) - 2) * 0.42), r: 0.14 + r() * 0.03, a: r() * 6, on: true }));
  return makeShow(E, {
    at: () => center || c.v,
    gone: () => !c.get() && !center,
    step(dt) {
      t += dt; const p = E.pos(), v = c.get(); if (v) c.v = v; near = D(p, center || c.v); const w = v && roadAt(E, v.x, v.z) || W;
      if (ph === 'drive') { c.drive(dt, D(p, c.v) > 95 ? 6 : 9, w.lane); const dd = D(p, c.v), al = ((c.v.x - p.x) * Math.sin(p.heading) - (c.v.z - p.z) * Math.cos(p.heading)) / (dd || 1); if ((dd < 62 && al > 0.985 && Math.abs(wrap(c.v.heading - p.heading)) < 0.25) || dd < 24) { ph = 'fall'; at = { x: c.v.x, z: c.v.z }; fl.root.position.x = at.x; fl.root.position.z = at.z; fl.y0 = groundY(E, at.x, at.z); fl.root.position.y = fl.y0; c.horn(0.4); } return false; }
      if (ph === 'fall') {
        c.drive(dt, 8.5, w.lane + Math.sin(t * 3) * 0.35, 1.4); // מתנדנדת
        if ((dt0 -= dt) < 0 && drop < N) {
          dt0 = BT ? 0.15 : 0.16; const o = w3((r() - 0.5) * 1.1, bed.y + 0.75, sp.len / 2 + 0.1), h = c.v.heading, sv = c.v.speed, side = ((drop % 5) - 2) * 1.05 + (r() - 0.5) * 0.6, f = sv * (0.35 + r() * 0.4);
          L.push({ x: o.x, y: o.y, z: o.z, vx: Math.sin(h) * f + Math.cos(h) * side, vz: -Math.cos(h) * f + Math.sin(h) * side, vy: 1.6 + r() * 1.4, r: BT ? 0.46 + r() * 0.08 : 0.14 + r() * 0.03, q: [r() * 6, r() * 6], ax: r() * 6, alive: true, i: drop }); if (load[LOAD - 1 - drop]) load[LOAD - 1 - drop].on = false; if (++drop === N) ph = 'roll';
          sound(E, 'plop', o, 1);
        }
      } else if (c.get()) { c.drive(dt, 21, w.lane); if (D(p, c.v) > 185) c.dispose(); }
      if (ph === 'roll' && !center && away < 1) { away += dt; if (away > 0.6) { let x = 0, z = 0; for (const o of L) { x += o.x / N; z += o.z / N; } center = { x, z }; } }
      const th = L.length && near < 90 ? cars(E).filter((k) => k.id !== c.vid && Math.abs(k.x - at.x) < 70 && Math.abs(k.z - at.z) < 70) : [];
      for (const o of L) {
        if (!o.alive) continue;
        const g = groundY(E, o.x, o.z) + o.r; o.vy -= 9.8 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt;
        if (o.y < g) { o.y = g; if (o.vy < -1.2) { if (o.vy < -2.4) sound(E, 'plop', o, 0.6); if (!BT && o.i % 4 === 1) { o.alive = false; o.sy = g - o.r; sound(E, 'splashSmall', o, 0.8); continue; } o.vy *= -0.42; } else o.vy = 0; const k = Math.max(0, 1 - dt * 0.42); o.vx *= k; o.vz *= k; }
        const sv = Math.hypot(o.vx, o.vz); if (sv > 0.05) { o.ax = headingOf(o.vx, o.vz); o.q[0] -= (sv / o.r) * dt; }
        for (const k of th) { const sq = V.spec(k.type) || {}, dx = o.x - k.x, dz = o.z - k.z, f = dx * Math.sin(k.heading) - dz * Math.cos(k.heading), rr = dx * Math.cos(k.heading) + dz * Math.sin(k.heading); if (Math.abs(f) < (sq.len || 4.6) / 2 + 0.1 && Math.abs(rr) < (sq.w || 1.9) / 2 + 0.12 && o.y < g + 0.8) { o.alive = false; o.sy = groundY(E, o.x, o.z); if (BT) { sound(E, 'clank', o, 0.7); if (k.id === p.vid) crushed++; } else { sound(E, 'splashSmall', o, 1); sound(E, 'plop', o, 1); } break; } } // נמעך: כתם, בלי נזק
      }
      // עברו את הכפתורים: כמה נשברו — הנוסע ספר
      if (BT && !told && center && near > 14 && (center.x - p.x) * Math.sin(p.heading) - (center.z - p.z) * Math.cos(p.heading) < 0) { told = true; ctx.pick(crushed > 1 ? 'crushed' : 'saved'); }
      return false;
    },
    draw() {
      fl.root.visible = near < 250; const o3 = OUT, y0 = fl.y0;
      const v = c.get(); if (v && o3) { const px = o3.position.x - at.x, py = o3.position.y - y0, pz = o3.position.z - at.z, h = v.heading, C = Math.cos(h), Sn = Math.sin(h), P = (lx, lz) => [px + C * lx - Sn * lz, pz + Sn * lx + C * lz]; for (let i = 0; i < LOAD; i++) { const k = load[i], j = 2 * N + i; if (!k.on) { fl.hide(j); continue; } const a = P(k.x, k.z); fl.set(j, a[0], py + k.y, a[1], k.a, -h, PI / 2, k.r, k.r * 1.22, k.r); } const a = P(0, bed.z); fl.set(2 * N + LOAD, a[0], py + bed.y, a[1], 0, -h, 0); } else if (!o3 || !v) for (let i = 0; i <= LOAD; i++) fl.hide(2 * N + i);
      for (const o of L) { const x = o.x - at.x, z = o.z - at.z; if (o.alive) { if (BT) { const e = clamp(Math.hypot(o.vx, o.vz) * 0.9, 0, 1); o.e = o.e == null ? 1 : Math.min(1, Math.max(e, o.e - 0.06)); fl.set(o.i, x, o.y - y0 - o.r * (1 - o.e) * 0.84, z, o.q[0], -o.ax, (PI / 2) * o.e, o.r); /* נעצר — נופל על הצד */ } else fl.set(o.i, x, o.y - y0, z, o.q[0], -o.ax, PI / 2, o.r, o.r * 1.22, o.r); fl.blob(o.i, x, o.y - y0 - o.r, z, 1); } else { fl.hide(o.i); fl.set(N + o.i, x, o.sy - y0 + 0.01, z, 0, o.ax, 0, BT ? 2.1 : 0.8); fl.blob(o.i, x, -50, z, 0.01); } }
      fl.commit();
    },
    dispose() { fl.dispose(); c.dispose(); },
  });
}

// ---------- עץ שנופל בסערה ----------
export function tree(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(118, b.ahead || 125), to: 215, side: 3, along: [-1.5, 0, 1.5], junction: 34, highway: false, minW: 10 }); if (!q) return null;
  const s = q.sides.includes(1) ? 1 : -1, base = rel(q, s * (q.hw + 1.7), 0), len = q.hw + 1.7 - 0.35, r = rand(5 + Math.round(base.x)), T = part(), LEAF = [0x1f4420, 0x2a5426, 0x18381b, 0x355f2b];
  // עומד על y=0; נופל סביב הבסיס אל הכביש. הצמרת מגיעה עד קו האמצע ולא מעבר לו
  T.add(G.cyl(0.24, 0.44, len * 0.78, 9), 0x3d2b1e, [0, len * 0.39, 0], [0, 0, 0], [1, 1, 1], 0.1);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, y = len * (0.42 + i * 0.06); T.add(G.cyl(0.05, 0.1, 1.7, 6), 0x35251a, [Math.cos(a) * 0.62, y + 0.4, Math.sin(a) * 0.62], [Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95]); }
  for (let i = 0; i < 30; i++) { const a = i * 2.4, u = i / 29, y = len * (0.5 + u * 0.33), w = 1.95 * Math.sqrt(1 - (u - 0.35) ** 2 * 1.6), k = 0.55 + r() * 0.45; T.add(G.lump(k, 1.5, 0.75, i + 1), LEAF[i % 4], [Math.cos(a) * w, y, Math.sin(a) * w], [r() * 3, r() * 3, 0], [1, 0.85, 1], 0.6); }
  const root = part(); for (let i = 0; i < 9; i++) { const a = i * 0.7; root.add(G.cyl(0.03, 0.11, 1, 5), 0x4a3422, [Math.cos(a) * 0.38, 0.05, Math.sin(a) * 0.38], [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2]); } root.add(G.lump(0.62, 1, 0.5, 9), 0x5b4129, [0, -0.12, 0], [0, 0, 0], [1, 0.45, 1]);
  const NL = 26, lf = part().add(G.box(0.24, 0.02, 0.15), 0x4f8f3e), fl = flock(E, 'road-tree', base, [T, root, ...Array.from({ length: NL }, () => lf)]);
  const dx = -Math.cos(q.h) * s, dz = -Math.sin(q.h) * s, ry = -headingOf(dx, dz); // כיוון הנפילה: אל הכביש
  const leaves = Array.from({ length: NL }, () => ({ d: len * (0.4 + r() * 0.75), w: (r() - 0.5) * 5, y: 0, vy: 0, a: r() * 6, b: r() * 6, on: false }));
  const C = E.api('city'), box = [], way = ctx.R.path.slice(); let by = null, t = 0, a = 0, va = 0, ph = 'stand', near = 999, dirty = true;
  const S = makeShow(E, {
    at: () => { const k = ph === 'stand' ? 0 : len * 0.6; return { x: base.x + dx * k, z: base.z + dz * k }; },
    step(dt) {
      t += dt; near = D(E.pos(), base); const f = (q.x - E.pos().x) * Math.sin(E.pos().heading) - (q.z - E.pos().z) * Math.cos(E.pos().heading);
      if (ph === 'stand' && near < 66 && f > 20) { ph = 'fall'; t = 0; sound(E, 'crash', base, 0.7); by = detour(E, way, q.s, s, q); }
      if (ph === 'fall') { va += (0.35 + Math.sin(a) * 2.6) * dt; a += va * dt; dirty = true; if (a >= 1.5) { a = 1.5; if (va > 0.7) { va *= -0.16; for (const l of leaves) { l.on = true; l.y = 0.6 + r(); l.vy = 2 + r() * 2.4; } sound(E, 'land', base, 1); sound(E, 'crash', base, 0.8); } else { ph = 'down'; t = 0; } } }
      // הקיר נכנס רק כשאין רכב מתחתיו
      if (ph === 'down' && !box.length && C.addSolid) { const L = []; for (let k = 0.2; k < len - 0.5; k += 1.1) L.push([base.x + dx * k, base.z + dz * k]); if (!cars(E).some((v) => L.some(([x, z]) => Math.hypot(v.x - x, v.z - z) < 3.4))) for (const [x, z] of L) { const y = fl.y0; box.push(C.addSolid({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5, y0: y, y1: y + 1.1 })); } }
      for (const l of leaves) if (l.on && l.y > 0) { l.vy = Math.max(-1.1, l.vy - 6 * dt); l.y = Math.max(0, l.y + l.vy * dt); l.w += dt * 0.7; l.a += dt * 3; l.b += dt * 2; dirty = true; }
      return false;
    },
    draw() {
      fl.root.visible = near < 260; const sway = ph === 'stand' ? Math.sin(t * 1.7) * 0.035 + 0.03 : 0; if (!dirty && ph !== 'stand') return; dirty = false;
      fl.set(0, 0, ph === 'down' || a > 1.4 ? 0.28 : a * 0.18, 0, -(a + sway), ry, 0); fl.set(1, 0, a * 0.12, 0, -a * 0.55, ry, 0);
      leaves.forEach((l, i) => { if (!l.on) { fl.hide(2 + i); return; } const n = [-dz, dx]; fl.set(2 + i, dx * l.d + n[0] * l.w, l.y + 0.14, dz * l.d + n[1] * l.w, l.y ? l.a : 0, l.b, l.y ? l.a * 0.6 : 0); });
      fl.commit();
    },
    dispose() { if (by) by.dispose(); for (const x of box) if (x) C.removeSolid(x); fl.dispose(); },
  });
  return S;
}
