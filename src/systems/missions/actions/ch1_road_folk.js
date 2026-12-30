// אנשים ושלטים בדרך: מעודדים עם שלט קרטון, שלטי הכוונה לפני פיצול, פועלי הפסטיבל על עגלת הרמה, בלונים שברחו, וכובע שעף ברוח.
// גברים, בחורים וילדים בלבד. החוזה — ch1_road_shows.js.
import { F, STYLE, pedBody } from '../../peds/mesh.js';
import { FONT, Boxes } from './ch7_kit.js';
import { makeShow, spot, free, roadAt, painted, people, flock, part, G, solid, threats, dodge, groundY, along, runLengths, rel, D, wrap, clamp, sound, inView, rand, night } from './ch1_road_kit.js';

const clearPeds = (E, at, r = 8) => { try { E.api('peds').keepClear(at.x, at.z, r, 0.8); } catch { /* */ } };
const text = (g, s, x, y, size, color, maxW, weight = 900) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; const w = g.measureText(s).width; if (w > maxW) g.font = `${weight} ${Math.floor((size * maxW) / w)}px ${FONT}`; g.fillText(s, x, y); };
// מטקסט לשתי שורות מאוזנות
function lines(s) { const w = s.split(' '); if (w.length < 2) return [s]; let best = 1, bd = 1e9; for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < bd) { bd = d; best = i; } } return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; }

// ---------- מעודדים עם שלט ----------
export function fans(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(125, b.ahead || 130), to: 215, side: 3.6, along: [-3, 0, 3], junction: 22 }); if (!q) return null;
  const s = q.side, n = clamp(b.count || 6, 4, 7), fh = q.h + Math.PI + s * 0.3, S = rel(q, s * (q.hw + 1.75), 0.8), W = 3.9, H = 2.15, L = lines(b.sign || 'צוות טורבו!');
  const P = painted(1024, 570, (g, w, h) => {
    g.fillStyle = '#e9cd97'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(140,96,44,0.16)'; g.lineWidth = 3; for (let x = 8; x < w; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 4, h); g.stroke(); } // גלי הקרטון
    g.strokeStyle = '#b98546'; g.lineWidth = 16; g.strokeRect(6, 6, w - 12, h - 12);
    L.forEach((t, i) => { const y = L.length > 1 ? h * (0.29 + i * 0.42) : h / 2; g.lineJoin = 'round'; text(g, t, w / 2, y, h * 0.5, i ? '#c0101a' : '#0b1c3c', w * 0.9); });
  }, '#8a6234', 0.32);
  P.quad([-W / 2, -H / 2, 0.02], [W / 2, -H / 2, 0.02], [W / 2, H / 2, 0.02], [-W / 2, H / 2, 0.02], [0, 0, 1, 1]);
  P.quad([W / 2, -H / 2, -0.02], [-W / 2, -H / 2, -0.02], [-W / 2, H / 2, -0.02], [W / 2, H / 2, -0.02]);
  for (const k of [-1, 1]) P.box(0.06, 1.15, 0.05, k * W * 0.36, -H / 2 - 0.4, -0.05);
  const root = flock(E, 'road-fans', S, [part().add(G.box(0.01, 0.01, 0.01), 0x8a6234)]), sign = P.mesh(), y = groundY(E, S.x, S.z) - root.y0; // הקבוצה בסצנה, והשלט בתוכה
  root.mesh.visible = false; root.root.add(sign); sign.rotation.y = Math.PI - fh;
  const K = people(E, 8), C = K.C, X = { x: S.x, z: S.z, h: fh }, face = { x: 0, z: 0 };
  // שניים מחזיקים את השלט; השאר לפניו ומצדדיו, הילדים קרוב למדרכה
  const put = (r, f, kind, pose) => { const c = rel(X, r, f); const a = C.add({ x: c.x, z: c.z, h: fh, kind, pose }); return a; };
  for (const k of [-1, 1]) { const a = put(k * W * 0.36, -0.12, 'bochur', 2); a.cheerK = 0; }
  const spots = [[0.1, 0.75, 'kid'], [-1.15, 0.9, 'man'], [1.2, 1.0, 'kid'], [-2.35, 0.35, 'bochur'], [2.4, 0.3, 'man']];
  for (let i = 0; i < n - 2; i++) { const a = put(...spots[i]); a.cheerK = 0.85 + (i % 2) * 0.15; }
  let t = 0, near = 99, ct = 0, yay = false;
  C.face = face;
  return makeShow(E, {
    at: () => S,
    step(dt) {
      t += dt; const p = E.pos(); near = D(p, S); face.x = p.x; face.z = p.z; C.cheer = near < 100 ? 1 : 0.5;
      if ((ct -= dt) < 0) { ct = 0.5; clearPeds(E, S, 6); }
      if (!yay && near < 45) { yay = true; sound(E, 'cheer', S, 0.8); }
      K.step(dt); return false;
    },
    draw() { const k = near < 100 ? 1 : 0.4, h = Math.abs(Math.sin(t * 5)) * 0.13 * k; root.root.visible = near < 240; sign.position.y = y + 2.18 + H / 2 + h; sign.rotation.z = Math.sin(t * 3.1) * 0.05 * k; K.draw(); },
    dispose() { root.dispose(); K.dispose(); },
  });
}

// ---------- שלטי הכוונה לפני פיצול ----------
export function fork_sign(ctx, fork) {
  const { E, R } = ctx, net = E.env().net, p = E.pos(), to = (k) => { const f = fork[k], q = f && E.place(f.near || { x: f.x, z: f.z }, 'road'), r = q && net.route({ x: p.x, z: p.z }, { x: q.x, z: q.z }); return r && r.length > 1 ? r.map((v) => (Array.isArray(v) ? v : [v.x, v.z])) : null; };
  const A = to('a'), B = to('b'); if (!A || !B) return null;
  let i = 0; while (i < A.length && i < B.length && Math.hypot(A[i][0] - B[i][0], A[i][1] - B[i][1]) < 1.5) i++;
  if (i < 1 || i >= A.length || i >= B.length) return null; // אין פיצול: דרך אחת עוברת בשתי הנקודות
  const LA = runLengths(A), LB = runLengths(B), sd = LA[i - 1], inc = along(A, LA, Math.max(0, sd - 6)).heading;
  const turn = (P, L) => { const a = along(P, L, sd + 1), z = along(P, L, sd + 26); return wrap(Math.atan2(z.x - a.x, -(z.z - a.z)) - inc); };
  const ta = turn(A, LA), tb = turn(B, LB);
  // המקום: בשולי הימין, כ-30 מ' לפני הפיצול; לא מופיע קרוב מול העיניים
  let at = null;
  for (const side of [1, -1]) for (const k of [30, 24, 36, 43, 50, 18]) {
    if (at || sd - k < 2) continue;
    const q = along(A, LA, sd - k), W = roadAt(E, q.x, q.z); if (!W || W.bridge) continue;
    const c = rel({ x: q.x, z: q.z, h: q.heading }, side * (W.hw + 2.2), 0); if (!free(E, c.x, c.z, 1.1, E.api('world').heightAt(q.x, q.z)) || (D(p, c) < 70 && inView(E, c.x, c.z))) continue;
    at = { ...c, side };
  }
  if (!at) return null;
  const W = 4.1, H = 1.2, T = [[fork.a.sign, ta, '#1657a8', '#ffffff'], [fork.b.sign, tb, '#f5b700', '#14202e']];
  const P = painted(1024, 640, (g, w, h) => T.forEach(([s, a, bg, fg], k) => {
    const y0 = k * 304, hh = 296, left = a < -0.45, ax = left ? 118 : w - 118;
    g.fillStyle = bg; g.fillRect(0, y0, w, hh); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(16, y0 + 16, w - 32, hh - 32);
    text(g, s || '', left ? w * 0.58 : w * 0.42, y0 + hh / 2 + 6, 210, fg, w * 0.7);
    // החץ — בזווית האמיתית של הפנייה
    g.save(); g.translate(ax, y0 + hh / 2); g.rotate(clamp(a, -1.75, 1.75)); g.fillStyle = fg; g.beginPath(); g.moveTo(0, -88); g.lineTo(64, -14); g.lineTo(24, -14); g.lineTo(24, 82); g.lineTo(-24, 82); g.lineTo(-24, -14); g.lineTo(-64, -14); g.closePath(); g.fill(); g.restore();
  }), '#6d747c', 0.22);
  const y1 = 1.75 + H / 2, uv = (k) => [0, 1 - ((k * 304 + 296) / 640), 1, 1 - (k * 304) / 640];
  [0, 1].forEach((k) => { const y = y1 + (1 - k) * (H + 0.08); P.quad([-W / 2, y - H / 2, 0.06], [W / 2, y - H / 2, 0.06], [W / 2, y + H / 2, 0.06], [-W / 2, y + H / 2, 0.06], uv(k)); P.box(W, H, 0.06, 0, y, 0.02); });
  for (const k of [-1, 1]) P.box(0.1, y1 + H * 1.6, 0.1, k * W * 0.32, (y1 + H * 1.6) / 2, -0.06);
  const root = flock(E, 'road-fork', at, [part().add(G.box(0.01, 0.01, 0.01), 0x6d747c)]), m = P.mesh(); root.mesh.visible = false; root.root.add(m);
  m.rotation.y = Math.PI - (at.h + Math.PI + at.side * 0.12);
  let seen = false;
  const S = makeShow(E, {
    // עד שמתקרבים — "ליד השחקן": המנוע מסלק אירוע שרחוק ממנו
    at: () => { const q = E.pos(); if (D(q, at) < 120) seen = true; return seen || S.leave ? at : { x: q.x, z: q.z }; },
    step: () => false,
    dispose() { root.dispose(); },
  });
  S.pose = at; S.turns = { a: ta, b: tb };
  return S;
}

// ---------- פועלי הפסטיבל: עגלת הרמה ושרשרת נורות מעל הרחוב ----------
const BULB = [0xffd24a, 0xff5a4a, 0x57c7ff, 0x7de06a, 0xffffff];
export function workers(ctx, b) {
  if (b.what === 'road') return roadWorkers(ctx, b);
  const { E } = ctx, q = spot(ctx, { from: Math.max(125, b.ahead || 130), to: 215, side: 2.6, along: [-1.5, 1.5], both: true, junction: 24 }); if (!q) return null;
  const s = q.side, at = rel(q, 0, 0), fr = flock(E, 'road-workers', at, [part().add(G.box(0.01, 0.01, 0.01), 0)]); fr.mesh.visible = false;
  fr.root.rotation.y = -q.h; // מכאן: x ימינה, ‎-z קדימה
  const gl = (r) => { const c = rel(q, r, 0); return fr.lift(c.x, c.z); }, X = s * (q.hw + 1.25), O = -s * (q.hw + 1.25), yx = gl(X), yo = gl(O), top = 6.3, T = part();
  // שני עמודים, ועגלת הרמה: בסיס עם גלגלים, מספריים, ומשטח עם מעקה
  for (const [x, y] of [[X + s * 0.95, yx], [O, yo]]) { T.add(G.cyl(0.07, 0.1, top + 0.25, 8), 0x4c545c, [x, y + top / 2 + 0.1, 0]); T.add(G.cyl(0.24, 0.3, 0.25, 8), 0x8d9298, [x, y + 0.12, 0]); T.add(G.ball(0.13, 8, 6), 0xf5b700, [x, y + top + 0.3, 0]); }
  const OR = 0xf07a18, PH = 3.55;
  T.add(G.box(1.15, 0.42, 2.3), OR, [X, yx + 0.5, 0]).add(G.box(1.17, 0.1, 2.32), 0x23272c, [X, yx + 0.3, 0]);
  for (const x of [-1, 1]) for (const z of [-0.78, 0.78]) T.add(G.cyl(0.26, 0.26, 0.2, 12), 0x1b1d20, [X + x * 0.55, yx + 0.26, z], [0, 0, Math.PI / 2]);
  for (let k = 0; k < 3; k++) for (const x of [-0.42, 0.42]) for (const d of [-1, 1]) T.add(G.box(0.07, 2.1, 0.09), 0xd8dde2, [X + x, yx + 0.72 + (k + 0.5) * 0.93, 0], [d * 1.11, 0, 0]);
  T.add(G.box(1.2, 0.1, 2.35), OR, [X, yx + PH, 0]);
  for (const x of [-0.57, 0.57]) for (const z of [-1.13, 0, 1.13]) T.add(G.box(0.05, 1, 0.05), 0xffd23f, [X + x, yx + PH + 0.5, z]);
  for (const h of [0.55, 1]) { for (const x of [-0.57, 0.57]) T.add(G.box(0.05, 0.05, 2.3), 0xffd23f, [X + x, yx + PH + h, 0]); for (const z of [-1.13, 1.13]) T.add(G.box(1.15, 0.05, 0.05), 0xffd23f, [X, yx + PH + h, z]); }
  // חרוטים, וארגז עם שאר הנורות
  for (const z of [2.6, 3.9]) T.add(G.cone(0.2, 0.62, 10), 0xf0561a, [s * (q.hw - 0.35), 0.33, z]).add(G.cyl(0.115, 0.145, 0.13, 10), 0xffffff, [s * (q.hw - 0.35), 0.36, z]).add(G.box(0.44, 0.04, 0.44), 0x222222, [s * (q.hw - 0.35), 0.03, z]);
  T.add(G.box(0.8, 0.45, 0.6), 0x9a6b35, [X - s * 0.1, yx + 0.23, 2.05]);
  // השרשרת: כבל ונורות גדולות; הקצה הקרוב עוד ביד של הפועל
  const B = new Boxes(), N = 17, cable = [], hand = [X + s * 0.1, yx + PH + 2.02], sag = (k) => 4 * k * (1 - k) * 0.75;
  for (let k = 0; k <= N; k++) { const f = k / N; cable.push([O + (hand[0] - O) * f, yo + top + (hand[1] - yo - top) * f - sag(f), 0]); }
  for (let k = 0; k < N; k++) { const a = cable[k], c = cable[k + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]); T.add(G.box(L, 0.035, 0.035), 0x1a1c1f, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0], [0, 0, Math.atan2(c[1] - a[1], c[0] - a[0])]); }
  for (let k = 0; k <= N; k++) { const a = cable[k]; T.add(G.cyl(0.05, 0.05, 0.1, 6), 0x1a1c1f, [a[0], a[1] - 0.06, 0]); B.add(0.34, 0.42, 0.34, a[0], a[1] - 0.52, 0, BULB[k % 5], 0.78); }
  for (let k = 0; k < 5; k++) B.add(0.17, 0.17, 0.17, X - s * 0.1 + (k - 2) * 0.14, yx + 0.42, 2.05 + (k % 2) * 0.16, BULB[k], k);
  const body = solid(T), glow = B.mesh(true); fr.root.add(body, glow);
  const K = people(E, 2);
  const up = rel(q, X, 0), dn = rel(q, X - s * 0.2, -2.9);
  const w1 = hivis(K.C.add({ x: up.x, z: up.z, y: fr.y0 + yx + PH + 0.06, h: q.h + (s * Math.PI) / 2, kind: 'man', pose: 2 })), w2 = hivis(K.C.add({ x: dn.x, z: dn.z, h: q.h + Math.PI, kind: 'man', pose: 4 }));
  const face = {}; w2.face = face;
  // העגלה — קיר, גם למי שעולה על המדרכה
  const C = E.api('city'), box = []; for (const f of [-0.7, 0.7]) { const c = rel(q, X, f); if (C.addSolid) box.push(C.addSolid({ minX: c.x - 0.6, maxX: c.x + 0.6, minZ: c.z - 0.6, maxZ: c.z + 0.6, y0: fr.y0, y1: fr.y0 + 4 })); }
  let t = 0, near = 99, ct = 0;
  return makeShow(E, {
    at: () => up,
    step(dt) { t += dt; const p = E.pos(); near = D(p, up); face.x = p.x; face.z = p.z; if ((ct -= dt) < 0) { ct = 0.5; clearPeds(E, up, 5); } K.step(dt); return false; },
    draw() { fr.root.visible = near < 260; glow.rotation.x = Math.sin(t * 1.3) * 0.004; K.draw(); },
    dispose() { for (const x of box) if (x) C.removeSolid(x); fr.dispose(); K.dispose(); },
  });
}

// ארבעה פועלים ובור קטן אחד: שלושה מסתכלים, אחד עובד (m12.s3)
const hivis = (a) => { a.L.flags = (a.L.flags & F.BEARD) | F.CAP | F.VEST; a.L.coat = [0.95, 0.28, 0.02]; a.L.style = STYLE.HIVIS; a.L.acc = [0.9, 0.62, 0.02]; pedBody(a.L); a.cheerK = 0; return a; };
function roadWorkers(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(125, b.ahead || 130), to: 215, side: 2.6, along: [-2, 0, 2], junction: 24 }); if (!q) return null;
  const s = q.side, pit = rel(q, s * (q.hw - 0.75), 0), fr = flock(E, 'road-pit', pit, [part().add(G.cyl(0.02, 0.025, 1.35, 6), 0x9a6b35, [0, 0.35, 0]).add(G.box(0.26, 0.34, 0.03), 0x8f979e, [0, -0.46, 0])]), T = part();
  T.add(G.cyl(0.98, 1.02, 0.05, 14), 0x8a7a66, [0, 0.03, 0], [0, 0, 0], [1, 1, 1.15]).add(G.cyl(0.8, 0.8, 0.055, 14), 0x15110e, [0, 0.035, 0], [0, 0, 0], [1, 1, 1.15], 0); // הבור
  T.add(G.lump(0.62, 1, 0.5, 4), 0x7a6046, [s * 0.35, 0.1, -1.95], [0, 0, 0], [1.25, 0.75, 1]).add(G.lump(0.35, 1.4, 0.5, 7), 0x6a5340, [s * -0.3, 0.05, -1.75]); // ערמת עפר
  // חרוטים מסביב, בצד הנוסעים, ותמרור עבודות
  for (const [x, z] of [[-1.35, -1.6], [-1.4, 0], [-1.35, 1.6], [-0.85, 3.2], [-0.25, 4.8]]) T.add(G.cone(0.26, 0.82, 10), 0xf0561a, [s * x, 0.43, z]).add(G.cyl(0.13, 0.18, 0.17, 10), 0xffffff, [s * x, 0.45, z], [0, 0, 0], [1.02, 1, 1.02], 0).add(G.box(0.56, 0.05, 0.56), 0x22252a, [s * x, 0.04, z]);
  T.add(G.cyl(0.04, 0.04, 1.6, 6), 0x7d858c, [s * -1.45, 0.8, 6.4]).add(G.tri(0.78), 0xd1202a, [s * -1.45, 1.75, 6.43], [0, 0, 0], [1, 1, 1], 0).add(G.tri(0.55), 0xffd23f, [s * -1.45, 1.73, 6.49], [0, 0, 0], [1, 1, 1], 0).add(G.box(0.09, 0.3, 0.03), 0x14161a, [s * -1.45, 1.72, 6.56], [0, 0, 0.5], [1, 1, 1], 0);
  fr.root.rotation.y = -q.h; fr.root.add(solid(T));
  const K = people(E, 4), men = [[0, 0.1, -0.62], [1.75, -1.1], [2.05, 0.2], [1.7, 1.45]].map(([r, f, dy], i) => { const c = rel(pit, s * r, f); return hivis(K.C.add({ x: c.x, z: c.z, y: i ? undefined : fr.y0 + dy, h: Math.atan2(pit.x - c.x, -(pit.z - c.z)), kind: i === 3 ? 'elder' : 'man', pose: i ? 0 : 3 })); });
  men[0].h = q.h + Math.PI; const C = E.api('city'), box = C.addSolid ? C.addSolid({ minX: pit.x - 0.7, maxX: pit.x + 0.7, minZ: pit.z - 0.7, maxZ: pit.z + 0.7, y0: fr.y0, y1: fr.y0 + 1.6 }) : null;
  let t = 0, near = 99, ct = 0;
  return makeShow(E, {
    at: () => pit,
    step(dt) { t += dt; const p = E.pos(); near = D(p, pit); if ((ct -= dt) < 0) { ct = 0.5; clearPeds(E, pit, 5); } K.step(dt); men[0].pose = 3; men.forEach((a, i) => { if (!i) return; const wave = i === 2 && near < 38; a.base = wave ? 4 : 0; a.face = wave ? { x: p.x, z: p.z } : pit; a.yaw += Math.sin(t * 0.8 + i * 2) * 0.2; }); return false; },
    draw() { fr.root.visible = near < 260; const k = Math.sin(t * 3.2); fr.set(0, 0.18, 0.75 + k * 0.16, 0.55, 0.55 + k * 0.22, 0, 0.15); fr.commit(); K.draw(); },
    dispose() { if (box) C.removeSolid(box); fr.dispose(); K.dispose(); },
  });
}

// ---------- צרור בלונים שברח ----------
const BAL = [0xe8232e, 0xffc400, 0x1f7be0, 0x2fb344, 0xff7a1a, 0x9b3fd1, 0xffffff];
export function balloons(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(125, b.ahead || 130), to: 215, side: 2.6, junction: 20 }); if (!q) return null;
  const eve = b.kids || E.tod() >= 17.5 || E.tod() < 5, M = eve ? 4 : 0, s = q.side, at = rel(q, s * (q.hw + 1.3), 0), N = 24, r = rand(31 + Math.round(at.x)), T = [];
  for (let i = 0; i < N + M * 2; i++) { const c = BAL[i % BAL.length]; T.push(part().add(G.ball(0.46, 10, 8), c, [0, 0, 0], [0, 0, 0], [1, 1.2, 1], 0.35).add(G.ball(0.07, 5, 4), 0xffffff, [-0.18, 0.27, -0.34], [0, 0, 0], [1, 1.5, 0.5], 0).add(G.cone(0.07, 0.1, 6), c, [0, -0.6, 0]).add(G.box(0.018, 1.5, 0.018), 0xe8e8e8, [0, -1.22, 0], [0, 0, 0], [1, 1, 1], 0)); }
  const fl = flock(E, 'road-balloons', at, T, 0, night(E) > 0.4 ? 0.62 : 0), K = people(E, 2 + M), h = q.h + Math.PI + s * 0.5;
  const boy = K.C.add({ x: at.x, z: at.z, h, kind: 'bochur', pose: 2 }), kid = K.C.add({ ...rel({ ...at, h }, s * 1.1, 0.3), h, kind: 'kid' }); kid.h = h; boy.cheerK = kid.cheerK = 0;
  // הצרור: כדור צפוף מעל היד; אחרי הבריחה כל אחד עולה בקצב שלו, והרוח לוקחת אותם מעל הכביש
  const L = T.slice(0, N).map((_, i) => { const y = 1 - (2 * (i + 0.5)) / N, a = i * 2.4, w = Math.sqrt(1 - y * y); return { x: Math.cos(a) * w * 1.25, y: 4 + y * 1.2, z: Math.sin(a) * w * 1.25, a: r() * 6.3, up: 1.25 + r() * 0.75, dr: 0.8 + r() * 0.8, sx: (r() - 0.5) * 0.7, k: 0.9 + r() * 0.25 }; });
  // בערב: עוד ילדים לאורך המדרכה, לכל אחד שני בלונים ביד
  const kids = Array.from({ length: M }, (_, i) => { const p = rel(q, s * (q.hw + 1 + (i % 2) * 0.7), [-5.4, -3.6, -1.9, 2.4][i]), a = K.C.add({ x: p.x, z: p.z, h, kind: 'kid', pose: 4 }); a.cheerK = 0; return a; });
  const off = { x: -Math.cos(q.h) * s, z: -Math.sin(q.h) * s }; // אל הכביש
  let t = 0, near = 99, free0 = -1;
  return makeShow(E, {
    at: () => at,
    step(dt) {
      t += dt; const p = E.pos(); near = D(p, at); boy.face = kid.face = free0 < 0 ? { x: p.x, z: p.z } : null; for (const a of kids) a.face = { x: p.x, z: p.z };
      if (free0 < 0 && (near < 34 || (near < 60 && ((at.x - p.x) * Math.sin(p.heading) - (at.z - p.z) * Math.cos(p.heading)) / near > 0.94))) { free0 = 0; boy.base = boy.pose = 4; kid.base = kid.pose = 2; sound(E, 'whoosh', at, 0.4); }
      if (free0 >= 0) { free0 += dt; for (const o of L) { const k = Math.min(1, free0 / 1.4); o.y += o.up * k * dt; o.x += (off.x * o.dr + o.sx * off.z) * k * dt; o.z += (off.z * o.dr - o.sx * off.x) * k * dt; } }
      K.step(dt); return false;
    },
    draw() {
      fl.root.visible = near < 260 && free0 < 55; K.draw(); if (!fl.root.visible) return;
      for (let i = 0; i < N; i++) { const o = L[i], w = Math.sin(t * 1.4 + o.a) * 0.13, tie = free0 < 0 ? 1 : Math.max(0, 1 - free0); fl.set(i, o.x + w, o.y + Math.sin(t * 1.9 + o.a) * 0.05, o.z + w * 0.6, (o.z * 0.35) * tie + w * 0.7, 0, -(o.x * 0.35) * tie + w, o.k); }
      kids.forEach((a, i) => { const y = fl.lift(a.x, a.z); for (const e of [0, 1]) { const w = Math.sin(t * 1.6 + i * 2 + e * 3) * 0.12; fl.set(N + i * 2 + e, a.x - at.x + (e - 0.5) * 0.85 + w, y + 3.1 + e * 0.35, a.z - at.z + w * 0.5, 0, 0, w * 0.8, 1); } });
      fl.commit();
    },
    dispose() { fl.dispose(); K.dispose(); },
  });
}

// ---------- כובע שעף ברוח ----------
export function hat(ctx, b) {
  const { E } = ctx, q = spot(ctx, { from: Math.max(125, b.ahead || 130), to: 215, side: 2.6, both: true, junction: 22 }); if (!q) return null;
  const s = q.side, a0 = rel(q, s * (q.hw + 1.4), 1), z1 = rel(q, -s * (q.hw + 1.6), -5), len = D(a0, z1);
  const HT = part().add(G.cyl(0.2, 0.22, 0.24, 14), 0x1c1e26, [0, 0.15, 0]).add(G.cyl(0.37, 0.37, 0.04, 18), 0x1c1e26, [0, 0.02, 0]).add(G.cyl(0.3, 0.3, 0.035, 18), 0xf6ecd2, [0, 0.03, 0]).add(G.cyl(0.226, 0.23, 0.07, 14), 0xc8202a, [0, 0.08, 0]);
  const fl = flock(E, 'road-hat', a0, [HT], 1), K = people(E, 1), man = K.C.add({ x: a0.x, z: a0.z, h: q.h + Math.PI, kind: 'man' }); man.cheerK = 0;
  man.L.flags = (man.L.flags & ~(F.HAT | F.CAP)) | F.KIPPAH | F.JACKET | F.BEARD;
  const P = { x: 0, y: man.k * 1.72, z: 0 }; let t = 0, k = 0, near = 99, ph = 'wear', vy = 0, roll = 0;
  const dir = { x: (z1.x - a0.x) / len, z: (z1.z - a0.z) / len };
  return makeShow(E, {
    at: () => (ph === 'done' ? man : { x: a0.x + P.x, z: a0.z + P.z }),
    step(dt) {
      const p = E.pos(), th = threats(E, q); near = D(p, q);
      if (ph === 'wear') { const al = ((q.x - p.x) * Math.sin(p.heading) - (q.z - p.z) * Math.cos(p.heading)) / (near || 1); if ((near < 52 && al > 0.94) || near < 24) { ph = 'fly'; vy = 3.4; sound(E, 'whoosh', a0, 0.6); } K.step(dt); return false; }
      t += dt;
      // הכובע: קשתות נמוכות עם הרוח, מתגלגל, עד המדרכה השנייה
      if (k < len) { const v = 2.1 + Math.sin(t * 2.1) * 0.8; k = Math.min(len, k + v * dt); P.x = dir.x * k; P.z = dir.z * k; vy -= 4.2 * dt; P.y += vy * dt; const g = fl.lift(a0.x + P.x, a0.z + P.z) + 0.12; if (P.y < g) { P.y = g; vy = k < len - 1.5 ? 2.2 + Math.sin(k) * 0.5 : 0; } roll += dt * (vy ? 7 : 2); } else { P.y = Math.max(fl.lift(a0.x + P.x, a0.z + P.z) + 0.02, P.y - 2 * dt); roll *= Math.max(0, 1 - dt * 5); }
      // האיש רץ אחריו. לפני שיורדים לכביש — מחכים שהרכב יעבור
      if (ph === 'fly') {
        const hx = a0.x + P.x, hz = a0.z + P.z, dx = hx - man.x, dz = hz - man.z, d = Math.hypot(dx, dz) || 1, cr = (man.x - q.x) * Math.cos(q.h) + (man.z - q.z) * Math.sin(q.h), nx = man.x + (dx / d) * 0.6, nz = man.z + (dz / d) * 0.6, nr = (nx - q.x) * Math.cos(q.h) + (nz - q.z) * Math.sin(q.h);
        const danger = Math.abs(cr) >= q.hw - 0.3 && Math.abs(nr) < q.hw && Math.abs(nr) < Math.abs(cr) && th.some((v) => { const f = (man.x - v.x) * Math.sin(v.heading) - (man.z - v.z) * Math.cos(v.heading), sp = Math.abs(v.speed); return f > -3 && f < Math.max(5, sp * 3.2); });
        man.r = 0.4; const e = dodge(E, man, th);
        if (e) { man.x += e.x * 4.5 * dt; man.z += e.z * 4.5 * dt; man.amp = 1.4; man.ph += dt * 14; }
        else if (danger || t < 0.5) { man.amp *= 0.9; man.pose = 2; man.base = 2; }
        else if (d < 0.7 && k >= len) { ph = 'done'; man.L.flags |= F.HAT; man.amp = 0; man.base = man.pose = 4; fl.hide(0); fl.commit(); } else { const v = Math.min(d / dt, 3.9); man.x += (dx / d) * v * dt; man.z += (dz / d) * v * dt; man.amp = 1.5; man.ph += dt * 14; man.pose = man.base = 0; }
        man.h += wrap(Math.atan2(dx, -dz) - man.h) * Math.min(1, dt * 8); man.y = groundY(E, man.x, man.z);
      } else man.face = { x: p.x, z: p.z };
      const amp = man.amp, phs = man.ph; K.step(dt); man.amp = amp; man.ph = ph === 'done' ? man.ph : phs;
      return false;
    },
    draw() { if (ph !== 'done') { fl.set(0, P.x, P.y, P.z, ph === 'wear' ? 0 : roll, -q.h, ph === 'wear' ? 0 : roll * 0.4, ph === 'wear' ? 1.15 : 2.3); fl.blob(0, P.x, fl.lift(a0.x + P.x, a0.z + P.z), P.z, 0.5); fl.commit(); } K.draw(); },
    dispose() { fl.dispose(); K.dispose(); },
  });
}
