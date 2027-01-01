// מצפה המטוסים (189) — על הסוללה שמדרום לדרך: חניה לשמונה רכבים, מדרגות, סיפון עץ עם מעקה, סככת צל, ספסלים, שתי משקפות, ושלט צלליות.
// הולכים על הכול (addDeck), והמעקות עוצרים. בגאומטריית האריחים. הפריסה — shared/airfield_ext.js: LOOKOUT.
import { LOOKOUT } from '../../../../shared/airfield_ext.js';
import { addDry } from '../../../../shared/dry.js';
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { FONT } from '../../brands.js';
import { PLANE_INFO } from '../layout.js';
import { stripe } from '../util.js';
import { PL, MET, ASP, PAV, C, slab, block, bench, stallLines } from '../landside/prims.js';
import { plan } from './plan.js';

const LAMP = [K.LAMP, 0, 3, 0], DECK = [K.DECK, 0, 3, 0], STONE = [K.STONE, 0, 3, 0], GRASS = [K.GRASS, 0, 3, 0], ROOF = [K.METAL, 0, 3, 0], Z2 = [0, 0];
const N = { navy: col('#12293A'), white: col('#F2F1EC'), gold: col('#F5B700'), warm: col('#FFF1D2'), steel: col('#8E9499'), wood: col('#A9763F'), stone: col('#CDBB98'), stoneD: col('#B8A884') };
const NAMES = { 'AC-HC-01': 'מטען כבד', 'AC-LG-01': 'שתי קומות', 'AC-XG-01': 'רחב־גוף ענק', 'AC-CG-01': 'מטען רחב', 'AC-XW-01': 'רחב־גוף חדש', 'AC-MW-01': 'רחב־גוף', 'AC-NB-01': 'צר־גוף', 'AC-RJ-01': 'סילון אזורי', 'AC-QJ-01': 'צר־גוף קטן', 'AC-TP-01': 'מדחפים', 'AC-TB-01': 'מדחפים למטען' };

export function buildLookout({ L, env, ctx, gr, mk, w, solid, sign, cell }) {
  const Q = LOOKOUT, D = Q.deck, T = Q.stairs, P = Q.pad, G = L.ground, cx = (D.x0 + D.x1) / 2, cz = (D.z0 + D.z1) / 2, b = w(cx, D.z0), y = D.y, low = 2.9;
  // ---------- החניה: ירידה מהכביש מעל המדרכה, שמונה מקומות, ושביל מרוצף למדרגות ----------
  slab(gr(P.x0, P.z0), P.x0, P.z0 - 2.8, P.x1, P.z1, P.y, C.asphaltL, ASP, G, C.curb, [0, 1, 1, 1]);
  for (let i = 0; i < Q.stall.n; i++) { const x = Q.stall.x + i * Q.stall.step; stallLines(mk(x, Q.stall.z), { x, z: Q.stall.z, h: Math.PI }, Q.stall.step, 5.2, P.y + 0.03); b.box(x, P.y, P.z1 - 0.75, 1.7, 0.16, 0.12, 0, C.concrete, PL); }
  const yB = P.y + 0.06, px = T.x1 - 0.6;
  slab(gr(px, P.z1), px, P.z1, px + 5.2, T.z1 + 0.7, yB, C.pavers, PAV, G, C.curb, [0, 1, 1, 1]); slab(gr(D.x1, P.z1), D.x1 + 0.4, 3934.2, P.x0, P.z1 - 0.2, P.y + 0.03, C.pavers, PAV, G, C.curb, [0, 0, 1, 1]);
  // ---------- הסיפון: קיר תמך אבן, שפת בטון, רצפת עץ ----------
  const W = D.x1 - D.x0, H = D.z1 - D.z0; b.box(cx, low, cz, W, H, y - 0.28 - low, 0, N.stoneD, STONE, { noTop: true }); b.box(cx, y - 0.28, cz, W + 0.5, H + 0.5, 0.2, 0, N.white, PL, { bottom: true, topCol: N.stone }); b.box(cx, y - 0.08, cz, W, H, 0.079, 0, N.wood, PL, { noTop: true });
  for (let x = D.x0; x < D.x1 - 0.1; x += 4) { const e = Math.min(D.x1, x + 4); gr(cx, cz).quad([x, y, D.z0], [x, y, D.z1], [e, y, D.z1], [e, y, D.z0], [0, 1, 0], N.wood, Z2, Z2, Z2, Z2, DECK); }
  const deck = (ax, az, bx, bz, ya, yb, hw) => env.addDeck({ ei: -1, ax, az, bx, bz, ya, yb, w: hw, ext: false, park: true });
  deck(D.x0, cz, D.x1, cz, y, y, H / 2);
  // ---------- המדרגות ----------
  const n = 15, run = (T.x1 - T.x0) / n, rise = (y - yB) / n, zc = (T.z0 + T.z1) / 2, tw = T.z1 - T.z0;
  for (let i = 0; i < n; i++) { const x = T.x0 + (i + 0.5) * run, t = y - (i + 1) * rise; b.box(x, low, zc, run + 0.02, tw, t - low + 0.001, 0, N.stone, PL); stripe(mk(x, zc), x + run / 2 - 0.05, T.z0 + 0.1, x + run / 2 - 0.05, T.z1 - 0.1, 0.06, t + 0.012, N.gold); }
  deck(T.x0, zc, T.x1 + 0.1, zc, y, yB, tw / 2);
  for (const z of [T.z0 - 0.06, T.z1 + 0.06]) {
    b.beam(T.x0, y + 1, z, T.x1, yB + 1, z, 0.07, N.steel, MET); b.beam(T.x0, y + 0.5, z, T.x1, yB + 0.5, z, 0.04, N.steel, MET);
    for (let i = 0; i <= 5; i++) { const t = i / 5; b.box(T.x0 + (T.x1 - T.x0) * t, y + (yB - y) * t - 0.2, z, 0.06, 0.06, 1.2, 0, N.steel, MET); }
    solid('look-st' + Math.round(z), T.x0, z - 0.08, T.x1, z + 0.08, G, y + 1);
  }
  // ---------- המעקה: שני מוטות דקים בחזית (לא מסתירים), שלושה בשאר; פתוח רק במדרגות ----------
  const rail = (ax, az, bx, bz, front) => {
    const m = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2)), vx = (bx - ax) / m, vz = (bz - az) / m; for (let i = 0; i <= m; i++) b.box(ax + vx * i, y, az + vz * i, 0.07, 0.07, 1.06, 0, N.steel, MET);
    b.beam(ax, y + 1.08, az, bx, y + 1.08, bz, 0.1, N.wood, PL); for (const h of front ? [0.14, 0.6] : [0.3, 0.55, 0.8]) b.beam(ax, y + h, az, bx, y + h, bz, 0.035, N.steel, MET);
    solid('look-rail' + Math.round(ax * 7 + az), Math.min(ax, bx) - 0.08, Math.min(az, bz) - 0.08, Math.max(ax, bx) + 0.08, Math.max(az, bz) + 0.08, G, y + 1.12);
  };
  const e = 0.14, xa = D.x0 + e, xb = D.x1 - e, za = D.z0 + e, zb = D.z1 - e; rail(xa, za, xb, za, true); rail(xa + 0.01, zb, xb, zb); rail(xa, za, xa, zb); rail(xb, za, xb, T.z0 - 0.08); rail(xb, T.z1 + 0.08, xb, zb);
  // ---------- הצל ----------
  const r0 = 2234, r1 = 2252, zF = D.z0 + 2.3, zK = D.z1 - 0.5, yF = y + 3.25, yK = y + 2.75;
  for (const x of [r0 + 1, r1 - 1]) for (const [z, t] of [[zF + 0.5, yF - 0.08], [zK, yK]]) { b.box(x, y, z, 0.2, 0.2, t - y, 0, N.navy, PL); solid('look-post' + Math.round(x * 3 + z), x - 0.14, z - 0.14, x + 0.14, z + 0.14, y, y + 2.6); }
  for (let x = r0; x <= r1 + 0.01; x += 2) b.beam(x, yF - 0.08, zF - 0.4, x, yK - 0.03, zK + 0.5, 0.12, N.wood, PL);
  const R = [[r0 - 0.5, yF + 0.06, zF - 0.7], [r1 + 0.5, yF + 0.06, zF - 0.7], [r1 + 0.5, yK + 0.02, zK + 0.8], [r0 - 0.5, yK + 0.02, zK + 0.8]], up = (q) => [q[0], q[1] + 0.14, q[2]];
  b.quadAuto(up(R[3]), up(R[2]), up(R[1]), up(R[0]), N.white, ROOF); b.quadAuto(R[0], R[1], R[2], R[3], N.warm, PL); for (let i = 0; i < 4; i++) { const A = R[(i + 1) % 4], B = R[i]; b.quadAuto(A, B, up(B), up(A), N.navy, PL); }
  addDry('air-lookout', R.map((q) => [q[0], q[2]]), y - 1, yF + 0.5); for (const x of [r0 + 4.5, r1 - 4.5]) b.box(x, yF - 0.3, zF + 1.4, 1.2, 0.16, 0.06, 0, N.warm, LAMP, { bottom: true });
  if (env.spots) env.spots.push([2239, 3945, 10, 0xffe2b0, 0.9, 0, y - G + 2.9], [2248, 3945, 10, 0xffe2b0, 0.9, 0, y - G + 2.9], [2276, 3938, 14, 0xffe8c8, 0.7, 0, 4.4]);
  // ---------- ספסלים אל הנוף, פחים, ושתי משקפות (אחת נמוכה, לילדים) ----------
  for (const x of [2238.5, 2243, 2247.5]) { bench(b, x, y, D.z1 - 1.5, 2.6, 0); solid('look-bench' + x, x - 1.3, D.z1 - 1.85, x + 1.3, D.z1 - 1.15, y, y + 0.5); } for (const x of [2229.5, 2255]) { bench(b, x, y, D.z1 - 0.8, 2.2, 0); b.cyl(x + 1.8, y, D.z1 - 0.75, 0.25, 0.25, 0.85, 10, col('#2B6B3F'), PL); }
  Q.scopes.forEach(([x, z], i) => { const h = y + (i ? 1.05 : 1.28); b.cyl(x, y, z, 0.2, 0.16, 0.08, 10, C.dark, PL); b.cyl(x, y, z, 0.06, 0.06, h - y, 8, N.steel, MET); b.box(x, h, z, 0.34, 0.5, 0.26, 0, N.navy, PL); for (const s of [-0.09, 0.09]) { b.beam(x + s, h + 0.13, z - 0.25, x + s, h + 0.14, z - 0.42, 0.13, C.dark, PL); b.beam(x + s, h + 0.16, z + 0.25, x + s, h + 0.17, z + 0.34, 0.07, C.dark, PL); } b.box(x, h + 0.26, z, 0.36, 0.52, 0.03, 0, N.gold, PL); solid('look-scope' + i, x - 0.2, z - 0.3, x + 0.2, z + 0.3, y, y + 1.3); });
  // ---------- השלט: צלליות של כל הסוגים באותו קנה מידה, על לוח נטוי ליד המעקה ----------
  const kinds = Object.entries(PLANE_INFO).sort((p, q) => q[1].span - p[1].span);
  const info = cell(1408, 288, (q, cw, h) => {
    q.fillStyle = '#F2F1EC'; q.fillRect(0, 0, cw, h); q.fillStyle = '#12293A'; q.fillRect(0, 0, cw, 54); q.fillStyle = '#F5B700'; q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 36px ${FONT}`; q.fillText('איזה מטוס עומד מולך? הכול באותו קנה מידה', cw / 2, 29);
    const tot = kinds.reduce((t, [, I]) => t + I.span + 9, 0), k = (cw - 20) / tot; let x = cw - 10;
    for (const [id, I] of kinds) { const ww = (I.span + 9) * k; x -= ww; plan(q, x + ww / 2, 145, I.span * k * 1.1, '#1d3f58', 0, id); q.fillStyle = '#12293A'; q.font = `800 ${Math.min(21, ww * 0.17 + 5)}px ${FONT}`; q.fillText(NAMES[id] || '', x + ww / 2, 240); q.font = `700 17px ${FONT}`; q.fillStyle = '#5a6166'; q.fillText(`${Math.round(I.span)} מ׳`, x + ww / 2, 265); }
  }, 1024, 3);
  for (const x of [2239.4, 2244.6]) b.box(x, y, D.z0 + 0.72, 0.08, 0.3, 1.0, 0, N.steel, MET);
  sign(info, 6.5, 1.33, 2242, y + 1.1, D.z0 + 0.76, 0, [0.22, 0.8], null, -1.0); b.beam(2238.7, y + 0.72, D.z0 + 1.33, 2245.3, y + 0.72, D.z0 + 1.33, 0.06, N.navy, PL); b.beam(2238.7, y + 1.46, D.z0 + 0.2, 2245.3, y + 1.46, D.z0 + 0.2, 0.06, N.navy, PL); solid('look-info', 2238.7, D.z0 + 0.1, 2245.3, D.z0 + 1.3, y, y + 1.4);
  // ---------- השם אל הכביש, וערוגה לפניו ----------
  const name = cell(1024, 160, (q, cw, h) => { q.fillStyle = '#12293A'; q.fillRect(0, 0, cw, h); q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 104px ${FONT}`; q.fillStyle = '#F5B700'; q.fillText('מצפה המטוסים', cw * 0.5, h * 0.54); plan(q, cw * 0.09, h * 0.5, 120, '#F2F1EC', 0.6); plan(q, cw * 0.91, h * 0.5, 120, '#F2F1EC', -0.6); });
  b.box(cx, 3.95, D.z0 - 0.1, 9.9, 0.12, 1.5, 0, N.navy, PL, { bottom: true }); sign(name, 9.6, 1.4, cx, 4.7, D.z0 - 0.17, Math.PI, [0.25, 1]);
  block(b, D.x0 + 1, D.z0 - 1.7, D.x1 - 1, D.z0 - 0.02, low, 0.6, N.stone, PL, { topCol: C.soil }); gr(cx, D.z0).quad([D.x0 + 1.2, 3.53, D.z0 - 1.5], [D.x0 + 1.2, 3.53, D.z0 - 0.2], [D.x1 - 1.2, 3.53, D.z0 - 0.2], [D.x1 - 1.2, 3.53, D.z0 - 1.5], [0, 1, 0], C.grass, Z2, Z2, Z2, Z2, GRASS);
  for (let i = 0, x = D.x0 + 2; x < D.x1 - 1.5; x += 1.15, i++) { const s = Math.abs(x - cx) < 5.4; b.cyl(x, 3.5, D.z0 - 1, s ? 0.3 : 0.42, s ? 0.16 : 0.24, s ? 0.34 : 0.62 + (i % 3) * 0.1, 7, i % 2 ? col('#4f7f3a') : col('#5f9144'), PL); }
  solid('look-bed', D.x0 + 1, D.z0 - 1.75, D.x1 - 1, D.z0, G - 0.5, 3.6);
  for (const [id, x0, z0, x1, z1] of [['n', D.x0, D.z0, D.x1, D.z0 + 0.2], ['s', D.x0, D.z1 - 0.2, D.x1, D.z1], ['w', D.x0, D.z0, D.x0 + 0.2, D.z1]]) solid('look-wall-' + id, x0, z0, x1, z1, G - 0.5, y - 0.3);
  (env.realCars = env.realCars || []).push(...[['van', '#F2F1EC', 1], ['sedan', '#2f5f8f', 3], ['suv', '#8a1f1c', 4]].map(([type, color, i]) => ({ x: Q.stall.x + i * Q.stall.step, z: Q.stall.z, heading: Math.PI, type, color, y: P.y + 0.02, flat: true, drive: true })));

  // ---------- המשקפת: F — מביטים, חצים — מכוונים, ורואים איזה מטוס זה ----------
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  let sc = null, added = false, wait = 0;
  const facing = () => { let best = null, bd = 0.05; for (const p of (call('traffic', 'transit') || {}).planes || []) { const r = Math.hypot(p.x - sc.x, p.z - sc.z), d0 = Math.atan2(p.x - sc.x, -(p.z - sc.z)) - sc.yaw, d = Math.abs(Math.atan2(Math.sin(d0), Math.cos(d0))) + r * 2e-5; if (d < bd) { bd = d; best = [p, r]; } } return best; };
  const hint = () => { const f = facing(), t = f ? `${NAMES[f[0].type] || 'מטוס'} — ${Math.round(f[1] / 10) * 10} מ׳` : 'המשקפת'; if (t === sc.txt) return; sc.txt = t; call('ui', 'prompt', { keys: ['←', '→', '↑', '↓'], text: t, sub: 'F — לסיים' }); };
  const look = (i) => { if (sc) return; const [x, z] = Q.scopes[i]; sc = { x, y: y + 1.55, z: z - 0.6, yaw: 0, pitch: -0.04, txt: '', t: 0 }; call('player', 'setControlEnabled', false); hint(); };
  const end = () => { if (!sc) return; sc = null; call('render', 'setCameraOverride', null); call('player', 'setControlEnabled', true); call('ui', 'prompt', null); };
  return {
    look, end, scope: () => !!sc,
    step(dt) {
      if (!added && (wait += dt) > 1) { wait = 0; let ui = null; try { ui = ctx.api('ui'); } catch { /* */ } if (ui && ui.addPlace) { added = true; Q.scopes.forEach(([x, z], i) => ui.addPlace({ id: 'airpark_scope' + i, name: 'משקפת', sub: 'להביט אל המטוסים', x, z: z + 0.7, r: 1.6, when: () => !sc && call('player', 'mode') === 'foot', open: () => look(i) })); } }
      if (!sc) return; const I = ctx.input, ax = (p, m) => (I.down(p) ? 1 : 0) - (I.down(m) ? 1 : 0); sc.t += dt;
      sc.yaw = Math.max(-1.45, Math.min(1.45, sc.yaw + ax('right', 'left') * 0.45 * dt)); sc.pitch = Math.max(-0.3, Math.min(0.25, sc.pitch + ax('up', 'down') * 0.22 * dt)); hint();
      if (sc.t > 0.3 && (I.pressed('action') || I.pressed('use'))) { I.consume('action'); I.consume('use'); end(); }
    },
    frame() { if (sc) { const c = Math.cos(sc.pitch); call('render', 'setCameraOverride', { x: sc.x, y: sc.y, z: sc.z, lx: sc.x + Math.sin(sc.yaw) * c * 10, ly: sc.y + Math.sin(sc.pitch) * 10, lz: sc.z - Math.cos(sc.yaw) * c * 10, fov: 18 }); } },
  };
}
