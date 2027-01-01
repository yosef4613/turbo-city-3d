// חניון המטוסים — מה שעומד (189): עמודי התאורה, לוחות המספרים, שלטי ההמתנה, השער עם הביתן והמחסומים. המצפה — lookout.js.
// הקרקע והקווים — ground.js. הכול בגאומטריית האריחים ובאטלס השלטים של העיר; רק הזרועות של המחסום נעות (קריאה אחת, מקרוב).
// המטוסים עצמם — traffic/airport/parking.js.
import * as THREE from 'three';
import { PARK, LOOKOUT } from '../../../../shared/airfield_ext.js';
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { FONT } from '../../brands.js';
import { stripe } from '../util.js';
import { PL, MET, ASP, PAV, C, slab, block, bollard } from '../landside/prims.js';
import { buildBarriers } from '../landside/barrier.js';
import { buildParkGround } from './ground.js';
import { plan } from './plan.js';
import { buildLookout } from './lookout.js';

const LAMP = [K.LAMP, 0, 3, 0], GLS = [K.GLASS, 7811, 3, 1];
const N = { navy: col('#12293A'), white: col('#F2F1EC'), gold: col('#F5B700'), warm: col('#FFF1D2'), cool: col('#EAF2FF'), glass: col('#9CC6DA') };

/** השער בגדר: נקרא לפני buildFence */
export function parkGap(L) {
  const g = PARK.gate, F = L.fence, i = F.findIndex((p, k) => k + 1 < F.length && p[1] === g.z && F[k + 1][1] === g.z && p[0] < g.x && F[k + 1][0] > g.x);
  if (i < 0) return; const a = [g.x - g.half - 0.4, g.z], b = [g.x + g.half + 0.4, g.z]; a.gap = true; L.fence = [...F.slice(0, i + 1), a, b, ...F.slice(i + 1)];
}

export function buildAirpark(L, env, ctx) {
  if (!L.park) return null;
  const G = L.ground, g = PARK.gate, board = env.signBoard, S = L.park.stands;
  const w = (x, z) => env.geo(x, z, 'walls'), gr = (x, z) => env.geo(x, z, 'ground'), mk = (x, z) => env.geo(x, z, 'marks');
  const solid = (id, x0, z0, x1, z1, y0, y1) => env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: y1 - y0, id, y0, y1, rail: true });
  const sign = (cell, pw, ph, x, y, z, ry, em = [0.16, 0.75], sub = null, tilt = 0) => { if (!board) return; const q = new THREE.PlaneGeometry(pw, ph); if (tilt) q.rotateX(tilt); board.add(cell, q, x, y, z, ry, em, sub); };
  const cell = (cw, ch, fn, max = 1024, near = 0) => (board ? board.cell(cw, ch, fn, max, near) : null);
  buildParkGround(L, env);

  // ---------- עמודי התאורה: 12, בין האפים של עמדות שכנות (מחוץ לכל כנף), ראש של שישה פנסים ----------
  const edges = (north) => S.filter((s, i) => (s.h < 1) === north && S[i + 1] && S[i + 1].h === s.h && Math.abs(S[i + 1].x - s.x - (s.w + S[i + 1].w) / 2) < 1).map((s) => s.x + s.w / 2), masts = [];
  const spread = (list, z, want) => { for (const x of want) { const q = list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)); if (!masts.some((m) => m[0] === q && m[1] === z)) masts.push([q, z]); } };
  spread(edges(true), PARK.box.z0 + 1.6, [1360, 1560, 1760, 1960, 2160, 2370]); spread(edges(false), PARK.box.z1 - 1.4, [1100, 1300, 1480, 2200, 2370, 2500]);
  for (const [x, z] of masts) {
    const b = w(x, z), y = G, hM = z < PARK.lane ? 17 : 21, s = z < PARK.lane ? 1 : -1;
    b.box(x, y, z, 0.95, 0.95, 0.9, 0, C.concrete, PL); for (const k of [0, 1]) b.box(x, y + 0.3 + k * 0.3, z, 0.99, 0.99, 0.14, 0, N.gold, PL); b.cyl(x, y + 0.9, z, 0.24, 0.12, hM - 0.9, 8, C.steel, MET);
    b.box(x, y + hM, z, 3.2, 0.22, 0.2, 0, C.steelD, MET, { bottom: true }); b.box(x, y + hM + 0.85, z, 3.2, 0.16, 0.16, 0, C.steelD, MET, { bottom: true });
    for (const u of [-1.2, 0, 1.2]) for (const v of [0, 0.85]) { b.box(x + u, y + hM - 0.42 + v, z + s * 0.28, 0.72, 0.34, 0.46, 0, C.dark, PL, { bottom: true }); b.box(x + u, y + hM - 0.38 + v, z + s * 0.47, 0.62, 0.03, 0.38, 0, N.cool, LAMP); }
    b.box(x, y + hM + 1.1, z, 0.16, 0.16, 0.3, 0, C.red, LAMP);
    solid('park-mast' + Math.round(x + z), x - 0.5, z - 0.5, x + 0.5, z + 0.5, y - 0.2, y + 3);
    if (env.spots) for (const d of [16, 52]) env.spots.push([x, z + s * d, 34, 0xf1f6ff, d < 20 ? 0.9 : 0.6, 0, hM]);
  }

  // ---------- לוח מספר מול האף של כל עמדה, קריא מהחניון ומהמצפה ----------
  const cols = 12, cw = 96, ch = 64, num = cell(cols * cw, 4 * ch, (q, W, h) => {
    q.fillStyle = '#12293A'; q.fillRect(0, 0, W, h); q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 ${ch * 0.82}px ${FONT}`; q.fillStyle = '#F5B700';
    for (const s of S) q.fillText(String(s.n), ((s.n - 1) % cols + 0.5) * cw, (Math.floor((s.n - 1) / cols) + 0.54) * ch);
  }, 1024, 14);
  for (const s of S) {
    const c = Math.cos(s.h), x = s.x + (s.w / 2 - 5.5), z = s.zNose + c * -1.6, b = w(x, z), i = s.n - 1, sub = [(i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / 4, (i % cols + 1) / cols, 1 - Math.floor(i / cols) / 4];
    for (const u of [-0.8, 0.8]) b.box(x + u, G, z, 0.09, 0.09, 2.3, 0, C.steelD, MET); b.box(x, G + 2.1, z, 2.3, 0.12, 1.56, 0, N.navy, PL, { bottom: true });
    for (const d of [1, -1]) sign(num, 2.16, 1.44, x, G + 2.88, z + d * 0.07, d > 0 ? 0 : Math.PI, [0.3, 0.8], sub);
    solid('park-no' + s.n, x - 1, z - 0.15, x + 1, z + 0.15, G, G + 3.6);
  }
  // שלטי קו ההמתנה, אדומים, בשני הצדדים של הדרך ההיקפית
  const hold = cell(512, 128, (q, W, h) => { q.fillStyle = '#C8312B'; q.fillRect(0, 0, W, h); q.strokeStyle = '#fff'; q.lineWidth = 6; q.strokeRect(6, 6, W - 12, h - 12); q.fillStyle = '#fff'; q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 58px ${FONT}`; q.fillText('עצור · המתן למגדל', W / 2, h * 0.53); }, 384);
  for (const [x0, z, ry] of [[L.ring.w, L.ring.holdW.z, Math.PI], [L.ring.e, L.ring.holdE.z, 0]]) for (const s of [-1, 1]) { const x = x0 + s * 17.5, b = w(x, z); for (const u of [-1.2, 1.2]) b.box(x + u, G, z, 0.1, 0.1, 0.5, 0, C.steelD, MET); b.box(x, G + 0.4, z, 3.3, 0.22, 0.9, 0, C.dark, PL, { bottom: true }); sign(hold, 3.1, 0.78, x, G + 0.85, z + (ry ? -0.13 : 0.13), ry, [0.5, 1]); }

  // ---------- השער: דרך מהכביש, ביתן שומר, שני מחסומים על אי, סככה ושלט ----------
  {
    const b = w(g.x, g.z), yR = G + 0.16, z0 = PARK.service.z + 1, zR = 3919.4, ix = g.x, c = N;
    slab(gr(g.x, g.z), g.x - g.half, z0, g.x + g.half, zR + 1.4, yR, C.asphalt, ASP, G, C.curb, [0, 1, 0, 1]);
    stripe(mk(ix, zR), ix + 0.9, zR - 0.6, ix + g.half - 0.5, zR - 0.6, 0.4, yR + 0.03, C.white); stripe(mk(ix, z0), ix - g.half + 0.5, z0 + 1.2, ix - 0.9, z0 + 1.2, 0.4, yR + 0.03, C.white);
    block(b, ix - 0.8, g.z - 1.9, ix + 0.8, g.z + 3.4, yR, 0.18, C.curb, PL);
    const bx = g.x + g.half + 2.6, bz = g.z - 0.2, yB = G + 0.2; slab(gr(bx, bz), bx - 2.2, bz - 2, bx + 2.4, bz + 2.2, yB, C.pavers, PAV, G);
    b.box(bx, yB, bz, 2.9, 2.5, 0.95, 0, c.navy, PL); for (const u of [-1.38, 1.38]) for (const v of [-1.18, 1.18]) b.box(bx + u, yB + 0.95, bz + v, 0.14, 0.14, 1.5, 0, c.white, PL); b.box(bx, yB + 0.95, bz, 2.78, 2.38, 1.5, 0, c.glass, GLS, { noTop: true });
    b.box(bx - 0.2, yB + 2.45, bz, 4.4, 3.5, 0.2, 0, c.white, PL, { bottom: true }); b.box(bx - 0.2, yB + 2.43, bz, 4.5, 3.6, 0.08, 0, c.gold, PL); b.box(bx, yB + 2.4, bz, 1.4, 0.3, 0.05, 0, c.warm, LAMP, { bottom: true });
    solid('park-booth', bx - 1.5, bz - 1.3, bx + 1.5, bz + 1.3, G, G + 2.8); if (env.spots) env.spots.push([bx - 2, bz + 1, 11, 0xffe2b0, 0.9, 0, 2.5], [ix, g.z + 2, 15, 0xf4f8ff, 0.8, 0, 5.6]);
    for (const s of [-1, 1]) { const x = ix + s * (g.half + 0.7); b.box(x, G, g.z + 1.2, 0.34, 0.34, 5.7, 0, c.navy, PL); solid('park-gate' + s, x - 0.25, g.z + 0.95, x + 0.25, g.z + 1.45, G, G + 5); }
    b.box(ix, G + 5.3, g.z + 1.2, g.half * 2 + 3.4, 0.5, 1.5, 0, c.navy, PL, { bottom: true }); b.box(ix, G + 5.24, g.z + 1.2, g.half * 2 + 3.5, 0.56, 0.1, 0, c.gold, PL, { bottom: true }); for (const u of [-3, 0, 3]) b.box(ix + u, G + 5.2, g.z + 1.2, 1.3, 0.3, 0.05, 0, c.cool, LAMP, { bottom: true });
    const big = cell(1024, 128, (q, W, h) => { q.fillStyle = '#12293A'; q.fillRect(0, 0, W, h); q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 84px ${FONT}`; q.fillStyle = '#F5B700'; q.fillText('חניון המטוסים', W * 0.5, h * 0.54); plan(q, W * 0.1, h * 0.5, 100, '#F2F1EC', Math.PI / 2); plan(q, W * 0.9, h * 0.5, 100, '#F2F1EC', -Math.PI / 2); });
    for (const d of [1, -1]) sign(big, 10.6, 1.32, ix, G + 6.07, g.z + 1.2 + d * 0.27, d > 0 ? 0 : Math.PI, [0.3, 1]);
    for (const s of [-1, 1]) { b.box(ix + s * 0.35, yR + 0.18, g.z + s, 0.42, 0.42, 1.1, 0, c.gold, PL); b.box(ix + s * 0.35, yR + 1.28, g.z + s, 0.48, 0.48, 0.08, 0, C.dark, PL); b.box(ix + s * (g.half - 0.25), yR, g.z + s, 0.16, 0.16, 1.1, 0, C.steelD, MET); }
    for (const [x, z] of [[g.x - g.half - 0.5, zR], [g.x + g.half + 0.5, zR], [g.x - g.half - 0.5, z0 + 3], [g.x + g.half + 0.5, z0 + 1.2]]) bollard(b, x, G, z, 0.95);
  }
  // הגדר הדרומית והמערבית — עוצרת
  solid('park-fence-s', 886, g.z - 0.12, g.x - g.half - 0.5, g.z + 0.12, G - 0.3, G + 3.3); solid('park-fence-e', g.x + g.half + 0.5, g.z - 0.12, L.field.x1, g.z + 0.12, G - 0.3, G + 3.3); solid('park-fence-w', 857.9, 3520, 858.1, 3886, G - 0.3, G + 3.3);

  const view = !LOOKOUT.on ? { step() {}, frame() {} } : buildLookout({ L, env, ctx, w, gr, mk, solid, sign, cell });
  // ---------- המחסומים: נפתחים לשחקן (ברכב או ברגל) משני הצדדים ----------
  const B = buildBarriers([{ x: g.x + 0.35, z: g.z + 1, yaw: Math.PI / 2, y: G + 1.35 }, { x: g.x - 0.35, z: g.z - 1, yaw: -Math.PI / 2, y: G + 1.35 }], { len: g.half - 0.65 }); B.group.name = 'airpark-barriers'; B.group.visible = false; const want = [false, false];
  return {
    object: B.group, masts, view, barriers: B.state,
    step(dt) {
      view.step(dt);
      if (B.group.visible) { let p = null; try { p = ctx.api('player').position(); } catch { /* */ } want[0] = want[1] = !!p && Math.hypot(p.x - g.x, p.z - g.z) < 15 && Math.abs(p.x - g.x) < 9; B.update(dt, 0, 0, want); }
    },
    frame(px, pz) { B.group.visible = Math.hypot(px - g.x, pz - g.z) < 180; view.frame(); },
  };
}
