// הכניסות מבחוץ של המבנים הציבוריים (מכונה 63): קול טורבו, העירייה, הארכיון, מוזיאון המדע והיכל התערוכות.
// עד סבב 4 היו כאן חזיתות בלי דלת. כל כניסה היא פורטל שבולט מהחזית: משקופים, קורה, גגון, אור, שלט, ושתי כנפיים שזזות.
// הגוף הקבוע נכנס לגאומטריית האריח והשלטים לאטלס של העיר (בלי קריאות ציור נוספות); הכנפיים — רשת אחת לכל כניסה,
// שמוצגת רק עד 90 מ'.
// לא מחליט מתי נכנסים: זה walkDoor (src/core/walkdoor.js). כאן רק המקום, הכיוון ו-setOpen(0..1).
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { normRing } from '../buildings.js';
import { FONT } from '../brands.js';
import { PLACES } from './entrance_civic_data.js';

const PL = [K.PLAIN, 0, 3, 0], ST = [K.STONE, 0, 3, 0], LA = [K.LAMP, 0, 3, 0], GL = [K.GLASS, 0, 3, 0];
const SEE = 90, SIGN_EM = [0.25, 1.0];

// מסגרת מקומית: נקודה על קו החזית, u לאורך החזית, n החוצה
export function frameOf(place, world, env) {
  const b = (world.buildings || []).find((q) => (place.lm ? q.lm === place.lm : q.poi === place.poi));
  if (!b) return null;
  if (place.at) { // מבנה עגול: הנקודה והכיוון נתונים
    const [ox, oz] = place.at, L = Math.hypot(place.out[0], place.out[1]), n = [place.out[0] / L, place.out[1] / L];
    return { b, ox, oz, u: [-n[1], n[0]], n };
  }
  const poi = env.poi(place.poi), r = normRing(b.poly);
  // הקיר שפונה אל המקום של ה-POI (ליד הכביש) — אותו קיר שעליו השלט של landmarks
  let best = null;
  r.forEach((a, i) => {
    const c = r[(i + 1) % r.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    if (L < 6) return;
    const u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n = [u[1], -u[0]];
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    const side = (poi.x - a[0]) * n[0] + (poi.z - a[1]) * n[1];
    const d = Math.hypot(poi.x - mx, poi.z - mz);
    if (side > -1 && (!best || d < best.d)) best = { d, u, n, ox: mx, oz: mz };
  });
  if (!best) return null;
  const s = place.shift || 0;
  return { b, u: best.u, n: best.n, ox: best.ox + best.u[0] * s, oz: best.oz + best.u[1] * s };
}

function buildOne(place, world, env, mat) {
  const F = frameOf(place, world, env);
  if (!F) return null;
  const { u, n } = F, ang = Math.atan2(u[1], u[0]), S = place.style;
  const W = (a, o) => [F.ox + u[0] * a + n[0] * o, F.oz + u[1] * a + n[1] * o];
  const hw = place.w / 2, D = place.depth, H = place.h, J = place.jamb;
  // הרצפה: הגובה של הקרקע הגבוהה ביותר מתחת לפורטל (שלא תבצבץ דרכו)
  let y = -Infinity;
  for (const a of [-hw - J, 0, hw + J]) for (const o of [0.2, D, D + 1]) { const p = W(a, o); y = Math.max(y, env.H(p[0], p[1])); }
  y += 0.06;
  const g = env.geo(F.ox + n[0], F.oz + n[1], 'walls');
  // תיבה: מרכז a לאורך החזית, o0..o1 החוצה
  const box = (a, o0, o1, y0, w, h, c, par = PL, opts) => { const p = W(a, (o0 + o1) / 2); g.box(p[0], y + y0, p[1], w, Math.abs(o1 - o0), h, ang, col(c), par, opts); };
  const cyl = (a, o, y0, r0, r1, h, seg, c, par = PL, opts) => { const p = W(a, o); g.cyl(p[0], y + y0, p[1], r0, r1, h, seg, col(c), par, opts); };
  const C = S.colors;

  // --- הפתח: רקע מואר של המבואה, תקרה זוהרת, סף ---
  box(0, 0.02, 0.07, 0, place.w, H, C.inside, PL, { noTop: true });
  box(0, 0.07, 0.1, H * 0.62, place.w * 0.86, H * 0.12, C.glow, LA);
  box(0, 0.05, D - 0.25, H - 0.06, place.w, 0.06, C.glow, LA, { bottom: true, noTop: true });
  box(0, 0, D + 0.55, -0.5, place.w + J * 2 + 0.5, 0.5, C.step, ST);
  // --- משקופים וקורה ---
  for (const s of [-1, 1]) {
    box(s * (hw + J / 2), 0, D, 0, J, H, C.jamb, S.stone ? ST : PL);
    if (S.base) box(s * (hw + J / 2), -0.02, D + 0.08, 0, J + 0.16, 0.5, C.trim, ST);
  }
  box(0, 0, D, H, place.w + J * 2, place.head, C.jamb, S.stone ? ST : PL, { bottom: true });
  // --- גגון ---
  if (S.canopy) {
    const [cw, co, ch] = S.canopy;
    box(0, 0, co, H + place.head, cw, ch, C.canopy, PL, { bottom: true });
    box(0, 0.15, co - 0.12, H + place.head - 0.05, cw - 0.24, 0.05, C.glow, LA, { bottom: true, noTop: true });
    box(0, co, co + 0.05, H + place.head + ch * 0.3, cw, ch * 0.4, C.accent, LA);
  }
  // --- גמלון (העירייה) ---
  if (S.pediment) {
    const y0 = y + H + place.head, pw = hw + J + 0.35, ph = S.pediment, c = col(C.jamb), t = col(C.trim);
    const P3 = (a, o, h) => { const p = W(a, o); return [p[0], y0 + h, p[1]]; };
    const A = P3(-pw, D + 0.12, 0), B = P3(pw, D + 0.12, 0), T = P3(0, D + 0.12, ph);
    g.triAuto(A, T, B, c, ST); g.triAuto(A, B, T, c, ST);
    g.quadAuto(A, P3(-pw, 0, 0), P3(0, 0, ph), T, t, PL); g.quadAuto(T, P3(0, 0, ph), P3(-pw, 0, 0), A, t, PL);
    g.quadAuto(T, P3(0, 0, ph), P3(pw, 0, 0), B, t, PL); g.quadAuto(B, P3(pw, 0, 0), P3(0, 0, ph), T, t, PL);
  }
  // --- קשת אבן (הארכיון) ---
  if (S.arch) {
    const N = 11, R = hw + J * 0.75, y0 = y + H + place.head, k = S.arch;
    for (let i = 0; i < N; i++) {
      const t0 = Math.PI * (i / N), t1 = Math.PI * ((i + 1) / N);
      const p0 = W(-Math.cos(t0) * R, D * 0.6), p1 = W(-Math.cos(t1) * R, D * 0.6);
      g.beam(p0[0], y0 + Math.sin(t0) * R * k, p0[1], p1[0], y0 + Math.sin(t1) * R * k, p1[1], 0.42, col(i === (N - 1) / 2 ? C.accent : C.jamb), ST);
    }
    for (let i = 0; i < N; i++) { // חלון האור שמתחת לקשת
      const t0 = Math.PI * (i / N), t1 = Math.PI * ((i + 1) / N), o = 0.12, P3 = (t) => { const p = W(-Math.cos(t) * (R - 0.1), o); return [p[0], y0 + Math.sin(t) * (R - 0.1) * k, p[1]]; };
      const m = W(0, o), M = [m[0], y0, m[1]];
      g.triAuto(M, P3(t0), P3(t1), col(C.glow), LA); g.triAuto(M, P3(t1), P3(t0), col(C.glow), LA);
    }
  }
  // --- פנסים בצדדים ---
  for (const s of S.lanterns ? [-1, 1] : []) {
    const a = s * (hw + J + 0.35);
    box(a, 0, 0.3, 2.35, 0.08, 0.08, C.trim);
    cyl(a, 0.3, 1.95, 0.11, 0.15, 0.42, 8, C.glow, LA);
    cyl(a, 0.3, 2.37, 0.2, 0.03, 0.18, 8, C.trim);
  }
  // --- חלונות צד מזכוכית, עם מסגרת ---
  for (const s of S.side ? [-1, 1] : []) {
    const w = S.side, a = s * (hw + J + w / 2 + 0.02);
    box(a, 0.02, 0.1, 0.35, w, H - 0.35, C.glass, [K.STORE, 6300 + Math.round(F.ox) % 97, H, 0], { noTop: true });
    for (const e of [-1, 0, 1]) box(a + (e * w) / 2, 0.02, 0.16, 0, 0.07, H, C.trim);
    box(a, 0.02, 0.18, 0, w, 0.35, C.jamb, S.stone ? ST : PL); box(a, 0.02, 0.18, H, w + 0.07, 0.12, C.trim);
  }
  // --- גלגלי שיניים על קיר האבן (המוזיאון): [מקום לאורך החזית, גובה המרכז, רדיוס, שיניים] ---
  for (const [ga, gh, r, teeth] of S.gears || []) {
    const cy = y + gh, pt = (t, q) => { const p = W(ga + Math.cos(t) * q, 0.12); return [p[0], cy + Math.sin(t) * q, p[1]]; };
    for (let i = 0; i < teeth; i++) {
      const t0 = (i / teeth) * 6.2832, t1 = ((i + 1) / teeth) * 6.2832, tm = (t0 + t1) / 2;
      g.beam(...pt(t0, r * 0.8), ...pt(t1, r * 0.8), r * 0.2, col(C.accent), PL); g.beam(...pt(tm, r * 0.78), ...pt(tm, r), r * 0.2, col(C.accent), PL);
    }
    for (let i = 0; i < 3; i++) { const t = i * 2.0944 + 0.52; g.beam(...pt(t, 0), ...pt(t, r * 0.8), r * 0.15, col(C.accent), PL); }
  }

  // --- השלט ---
  if (place.sign) {
    const q = place.sign, cell = env.signBoard.cell(512, Math.round((512 * q.h) / q.w), (x, w, h) => {
      x.fillStyle = q.bg; x.fillRect(0, 0, w, h);
      if (q.line) { x.fillStyle = q.line; x.fillRect(0, h - h * 0.1, w, h * 0.05); }
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = q.fg;
      let fs = h * (q.sub ? 0.46 : 0.62); x.font = `900 ${fs}px ${FONT}`;
      const tw = x.measureText(q.text).width; if (tw > w * 0.9) { fs *= (w * 0.9) / tw; x.font = `900 ${fs}px ${FONT}`; }
      x.fillText(q.text, w / 2, q.sub ? h * 0.36 : h * 0.5);
      if (q.sub) { x.font = `700 ${h * 0.24}px ${FONT}`; x.fillStyle = q.fg2 || q.fg; x.fillText(q.sub, w / 2, h * 0.74); }
    });
    const p = W(0, q.out);
    env.signBoard.add(cell, new THREE.PlaneGeometry(q.w, q.h), p[0], y + q.y + q.h / 2, p[1], Math.atan2(n[0], n[1]), SIGN_EM);
  }

  // --- התנגשות: שני המשקופים (הפתח נשאר פנוי), וגוף המבואה כשאין לו ---
  // בלי ring: ההתנגשות של העיר מחלקת מצולע לתאים גדולים, ומשקוף של 30 ס"מ נעלם בחלוקה. החזיתות כמעט מיושרות לצירים (עד 4 מעלות)
  const solid = (a0, a1, o0, o1, h, tag) => {
    const r = [W(a0, o0), W(a1, o0), W(a1, o1), W(a0, o1)], xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
    env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h, id: 'door-' + place.id + tag, y0: y - 0.5, y1: y + h });
  };
  solid(-hw - J, -hw, 0, D, H, '-a'); solid(hw, hw + J, 0, D, H, '-b');
  const back = S.side ? hw + J + S.side : hw + J + 0.6;
  solid(-back, back, -1.6, -0.15, H, '-wall'); // הקיר שמאחורי הדלת: בלי זה נכנסו עד מטר לתוך החזית
  if (place.solid) solid(...place.solid, 8, '-hall');

  // --- השביל אל הדלת ---
  if (place.path) {
    const { len, w } = place.path, step = 3, half = w / 2;
    for (let o = D + 0.5; o < len && !place.path.paved; o += step) {
      const o1 = Math.min(len, o + step), gg = env.geo(...W(0, o), 'ground');
      const q = (a, oo) => { const p = W(a, oo); return [p[0], env.H(p[0], p[1]) + 0.07, p[1]]; };
      const a = q(-half, o), b = q(half, o), c = q(half, o1), d = q(-half, o1);
      const up = (c[2] - a[2]) * (d[0] - b[0]) - (c[0] - a[0]) * (d[2] - b[2]) >= 0;
      if (up) gg.quadAuto(a, b, c, d, col('#D9D2C2'), [K.PAVERS, 0, 3, 0]); else gg.quadAuto(a, d, c, b, col('#D9D2C2'), [K.PAVERS, 0, 3, 0]);
    }
    for (let o = 8; o < len - 2; o += 9) for (const s of [-1, 1]) { // עמודוני אור נמוכים
      const p = W(s * (half + 0.35), o), gy = env.H(p[0], p[1]);
      g.cyl(p[0], gy, p[1], 0.09, 0.09, 0.75, 8, col(C.trim), PL); g.cyl(p[0], gy + 0.75, p[1], 0.12, 0.12, 0.16, 8, col(C.glow), LA);
    }
  }

  // --- הכנפיים ---
  const lw = hw, leafGeo = (s) => {
    const q = new Geo(256), L = (x0, x1, y0, y1, d, c, par) => q.box((s * (x0 + x1)) / 2, y0, 0, Math.abs(x1 - x0), d, y1 - y0, 0, col(c), par, { bottom: true });
    const lh = H - 0.08, f = S.leaf === 'wood' ? 0.16 : 0.08;
    L(0.01, f, 0.02, lh, 0.08, C.leaf, PL); L(lw - f, lw - 0.01, 0.02, lh, 0.08, C.leaf, PL);
    L(f, lw - f, 0.02, S.leaf === 'wood' ? 0.95 : 0.14, 0.08, C.leaf, PL); L(f, lw - f, lh - f, lh, 0.08, C.leaf, PL);
    if (S.leaf === 'wood') { L(f + 0.08, lw - f - 0.08, 0.2, 0.78, 0.11, C.leaf2, PL); L(f, lw - f, lh * 0.66, lh * 0.66 + 0.08, 0.08, C.leaf, PL); }
    L(f, lw - f, S.leaf === 'wood' ? 0.95 : 0.14, lh - f, 0.03, C.glass, GL);
    L(0.1, 0.15, 0.85, 1.45, 0.2, C.handle, PL); // ידית ליד קו האמצע
    return q.build();
  };
  const group = new THREE.Group(), p0 = W(0, D - 0.2);
  group.name = 'door-' + place.id; group.position.set(p0[0], y, p0[1]); group.rotation.y = -ang;
  const leaves = [-1, 1].map((s) => {
    const m = new THREE.Mesh(leafGeo(s), mat); m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true;
    if (S.swing) { m.geometry.translate(-s * lw, 0, 0); m.position.x = s * lw; } // ציר בצד המשקוף
    group.add(m); return m;
  });
  group.visible = false;
  let amount = -1;
  const inward = n[0] * -Math.sin(-ang) + n[1] * -Math.cos(-ang) > 0 ? 1 : -1; // לאיזה צד נפתחות כנפי ציר (תמיד פנימה)
  const setOpen = (a) => {
    a = Math.max(0, Math.min(1, a)); if (a === amount) return; amount = a;
    leaves.forEach((m, i) => { const s = i ? 1 : -1; if (S.swing) m.rotation.y = s * inward * a * 1.45; else m.position.x = s * a * (lw - 0.12); });
  };
  setOpen(0);
  const th = W(0, D * 0.65);
  return {
    id: place.id, group, setOpen, open: () => amount,
    /** הנתונים ל-walkDoor: הסף, הכיוון החוצה, חצי הרוחב, הגובה */
    door: { at: th, out: [n[0], n[1]], halfW: hw - 0.1, y },
    see(px, pz) { group.visible = Math.hypot(px - p0[0], pz - p0[1]) < SEE; return group.visible; },
    dispose() { for (const m of leaves) m.geometry.dispose(); },
  };
}

/** רשומת דלת ל-‎*.place.js של ערכת החדרים: הדלת כבר בנויה כאן (draw: false). o — to / inside / r */
export function civicDoor(id, { world, env }, o = {}) {
  const place = PLACES.find((p) => p.id === id), F = place && frameOf(place, world, env); if (!F) return null;
  const [nx, nz] = F.n, D = place.depth, at = (d) => [F.ox + nx * d, F.oz + nz * d], [x, z] = at(D + 0.9), [tx, tz] = at(D * 0.65);
  return { id: 'main', x, z, heading: (Math.atan2(-nx, nz) + Math.PI * 2) % (Math.PI * 2), wx: F.ox, wz: F.oz, nx, nz, w: place.w, draw: false, civic: id, threshold: { at: [tx, tz], out: [nx, nz], halfW: place.w / 2 - 0.1 }, ...o };
}

/** בונה את חמש הכניסות. לקרוא אחרי buildLandmarks/withSkytower ולפני סגירת האריחים. מחזיר { group, get(id), ids, see(x, z) } */
export function buildCivicEntrances({ world, env, ctx }) {
  const group = new THREE.Group(), all = new Map(); let last = 0;
  group.name = 'civic-entrances';
  for (const place of PLACES) {
    try { const e = buildOne(place, world, env, env.mats.facade); if (e) { all.set(place.id, e); group.add(e.group); } } catch (err) { ctx.warn('הכניסה של ' + place.name + ' לא נבנתה: ' + (err && err.message)); }
  }
  return { group, ids: [...all.keys()], get: (id) => all.get(id) || null, see(x, z, foot) { const n = performance.now(), dt = Math.min(0.1, (n - last) / 1000); last = n; for (const e of all.values()) { if (!e.see(x, z)) continue; const d = e.door, w = foot && Math.hypot(foot.x - d.at[0], foot.z - d.at[1]) < 3.5 ? 1 : 0, o = e.open(); if (o !== w && (foot || o)) e.setOpen(o + Math.sign(w - o) * Math.min(Math.abs(w - o), dt * 2.6)); } }, dispose() { for (const e of all.values()) e.dispose(); } };
}
