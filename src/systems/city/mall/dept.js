// כלבו השדרה (האגף המערבי): אזור גברים (חליפות, מתלים, כובעים, עניבות, חולצות מקופלות, תאי מדידה) ואזור הבית.
import { S } from '../inside/material.js';
import { shade } from '../inside/geom.js';
import { deep, accent } from '../inside/labels.js';
import { DEPT, WING_H } from './plan.js';

/** מתלה מוט דו־צדדי: בגדים מהצד (תא 'shirts' / 'suits') */
export function rail(K, L = 2.6, cell = 'shirts', o = {}) {
  const h = o.h || 1.55, { geo } = K; for (const x of [-L / 2, L / 2]) { geo.cyl(x, 0, 0, 0.022, h, '#cfd4d8', S.chrome, { seg: 6 }); geo.box(x - 0.03, 0, -0.32, x + 0.03, 0.05, 0.32, '#cfd4d8', S.metal); }
  K.rod([-L / 2, h, 0], [L / 2, h, 0], 0.02, '#cfd4d8', S.chrome, { seg: 5 });
  const n = Math.max(1, Math.round(L / 2.6)), w = L / n, hh = 1.15;
  for (let i = 0; i < n; i++) { const x = -L / 2 + w * (i + 0.5); K.card(cell, x, h - hh + 0.06, -0.17, w - 0.06, hh, { aoB: 0.78 }); K.at(x, 0.17, Math.PI, () => K.card(cell, 0, h - hh + 0.06, 0, w - 0.06, hh, { aoB: 0.78 })); K.card(cell, x, h - hh + 0.06, 0.02, w - 0.06, hh, { tint: '#77716a', ao: 0.7 }); }
  K.solid(-L / 2, -0.3, L / 2, 0.3, h);
}
function round(K, c) { const { geo } = K; geo.cyl(0, 0, 0, 0.3, 0.04, '#2a2e33', S.metal, { seg: 12 }); geo.cyl(0, 0, 0, 0.03, 1.55, '#cfd4d8', S.chrome, { seg: 6 }); K.torus(0, 1.45, 0, 0.58, 0.02, '#cfd4d8', S.chrome, { seg: 18, tube: 4 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; K.at(Math.cos(a) * 0.55, Math.sin(a) * 0.55, -a, () => geo.box(-0.21, 0.62, -0.05, 0.21, 1.4, 0.05, c[i % c.length], S.fabric, { aoB: 0.72 })); } K.solid(-0.75, -0.75, 0.75, 0.75, 1.4); }
/** מעמד ז'קט (קולב על עמוד — לא בובה) */
function jacket(K, c, t) { const { geo } = K; geo.cyl(0, 0, 0, 0.24, 0.04, '#6b4a2e', S.wood, { seg: 12 }); geo.cyl(0, 0, 0, 0.025, 1.75, '#6b4a2e', S.wood, { seg: 6 }); geo.box(-0.27, 0.78, -0.13, 0.27, 1.5, 0.13, c, S.fabric, { aoB: 0.75 }); for (const s of [-1, 1]) K.rod([s * 0.24, 1.46, 0], [s * 0.33, 0.85, 0.02], 0.075, shade(c, 0.9), S.fabric, { seg: 6 }); geo.box(-0.07, 1.05, -0.137, 0.07, 1.5, -0.13, '#f4f4f0', S.fabric, { skip: 'k' }); geo.box(-0.025, 1.08, -0.142, 0.025, 1.46, -0.137, t, S.fabric, { skip: 'k' }); geo.cyl(0, 1.75, 0, 0.21, 0.02, '#17181b', S.fabric, { seg: 14 }); geo.cyl(0, 1.77, 0, 0.12, 0.14, '#17181b', S.fabric, { seg: 12, r2: 0.105 }); K.solid(-0.3, -0.2, 0.3, 0.2, 1.4); }

export function* buildDept(K) {
  const { x0, x1, z0, z1 } = DEPT, { geo } = K, cd = deep('dept', '#2c0a3c'), ca = accent('dept', '#f5c518');
  // מסגרת: הדלת במזרח (x1), פנימה = מערבה
  yield* K.frameSteps(x1, 32, -Math.PI / 2, { W: z1 - z0, D: x1 - x0, H: WING_H, lv: 0, tag: 'dept', seed: 23, y: 0 }, function* () {
    yield;
    // x מקומי = z עולמי פחות 32 (הדלת באמצע הרחוב, לא באמצע האגף): ‎-26 (צפון, גברים) … 24 (דרום, הבית); D=26 פנימה
    const D = K.D, a = z0 - 32, b = z1 - 32;
    K.floor(a, 0, b, D, '#d9c8a8', S.stone, 9, WING_H); K.floor(a + 1, 6.6, b - 1, 8.4, '#b99a6c', S.stone, 9, WING_H, 0.004); K.floor(-1.6, 0, 1.6, D - 4, '#b99a6c', S.stone, 9, WING_H, 0.005);
    K.ceil(a, 0, b, D, WING_H, '#f0e7d6');
    K.wall(a, D, a, 0, 0, WING_H, '#e4d3b6'); K.wall(b, D, a, D, 0, WING_H, '#9a6a42', S.slats); K.at(0, D - 0.06, 0, () => { geo.box(-5.4, 2.75, -0.1, 5.4, 4.75, 0, cd, S.gloss); K.sign('dept', 0, 2.85, -0.12, 8.5, 1.79, 0.8); K.led(-5.4, 2.73, -0.12, 5.4, ca, 1); }); K.wall(b, 0, b, D, 0, WING_H, '#cfe0dc');
    K.seg(a, 0, a, D); K.seg(a, D, b, D); K.seg(b, D, b, 0); K.shadow(a - 0.1, 0, a + 0.1, D, 0.6); K.shadow(b - 0.1, 0, b + 0.1, D, 0.6); K.shadow(a, D - 0.1, b, D + 0.1, 0.6);
    yield;
    // החזית לרחוב: זכוכית ברוחב 12, וקיר בצדדים
    for (const [p, q] of [[a, -6], [6, b]]) { K.wall(p, 0, q, 0, 0, WING_H, '#e4d3b6'); K.seg(p, 0, q, 0, 0.24); }
    yield;
    for (const [p, q] of [[-6, -1.6], [1.6, 6]]) { K.glass.box(p, 0.12, -0.02, q, 3.9, 0.02, '#fff'); geo.box(p, 0, -0.08, q, 0.12, 0.08, '#24282d', S.metal); for (let x = p; x <= q + 0.01; x += 2.2) geo.box(x - 0.04, 0, -0.06, x + 0.04, 3.9, 0.06, '#24282d', S.metal); K.seg(p, 0, q, 0, 0.16); K.light((p + q) / 2, 0.9, 1.4, 0.7, null, 3, 0.2); K.at((p + q) / 2, 0.85, 0, () => { geo.box(-2.0, 0, -0.55, 2.0, 0.3, 0.55, shade(cd, 1.6), S.gloss); K.solid(-2, -0.55, 2, 0.55, 0.4); K.led(-2, 0.26, -0.56, 2, ca, 0.9); }); for (const [i, dx] of [-1.2, 0, 1.2].entries()) K.at((p + q) / 2 + dx, 0.85, 0, () => K.at(0, 0, 0, () => jacket(K, ['#1f2a44', '#23262b', '#4a3a2c'][i], ['#7c1f2b', '#b98a2f', '#2c6b46'][i]), 0.3)); }
    geo.box(-6, 3.9, -0.14, 6, 4.3, 0.1, '#24282d', S.metal); geo.box(-6, 4.3, -0.2, 6, 6.2, 0.1, cd, S.gloss); K.led(-6, 4.3, -0.22, 6, ca, 1);
    K.door(0, 0, 3.2, 3.1, 'dept');
    yield;
    for (let x = a + 3; x < b - 1; x += 4.4) for (let z = 3; z < D - 1; z += 4.6) K.lampPanel(x, z, 1.5, 1.5, { frame: '#a9713f', r: 2.7, i: 0.72 });
    yield;
    // ---- צד גברים (צפון) ----
    const n = -1, X = (v) => n * v, A = n > 0 ? b : -a, B = n > 0 ? -a : b; // A — חצי הרוחב בצד הגברים, B — בצד הבית
    const wallA = (z, fn) => K.at(X(A - 0.08), z, n > 0 ? Math.PI / 2 : -Math.PI / 2, fn), wallB = (z, fn) => K.at(X(-(B - 0.08)), z, n > 0 ? -Math.PI / 2 : Math.PI / 2, fn);
    yield;
    // קיר חליפות מואר לאורך הקיר, וכובעים/עניבות מעל
    for (const z of [5, 9.6, 14.2, 18.8]) wallA(z, () => { geo.box(-2.2, 0, -0.06, 2.2, 3.1, 0, '#d9bd94', S.wood); for (const y of [0.35, 1.75]) { K.rod([-2.1, y + 1.2, -0.4], [2.1, y + 1.2, -0.4], 0.02, '#c79a45', S.metal, { seg: 5 }); for (const x of [-1.05, 1.05]) { K.card('suits', x, y, -0.42, 2.05, 1.16, { aoB: 0.8 }); K.card('suits', x, y, -0.2, 2.05, 1.16, { tint: '#6d665f', ao: 0.7 }); } } K.led(-2.1, 3.05, -0.3, 2.1, '#ffe2b0', 1); geo.box(-2.25, 3.1, -0.5, 2.25, 3.2, 0, '#c79a45', S.metal); K.solid(-2.2, -0.5, 2.2, 0, 3); K.light(0, -0.9, 1.2, 0.5, null, 4, 0); });
    yield;
    K.at(X(A - 8), 0.1, Math.PI, () => K.sign('dept-wear', 0, 3.4, -0.1, 5.4, 1.16, 0.8));
    const PALS = [['#1f4e8c', '#2f80c8', '#8dbfe8'], ['#8a2f2a', '#b5502f', '#d9a35a'], ['#2e6b4a', '#5f8a4a', '#c9c28a'], ['#f4f1e8', '#b9b2a4', '#6a6f77']];
    PALS.forEach((c, i) => { K.at(X(8.5 + (i % 2) * 4.2), 11.4 + Math.floor(i / 2) * 5.2, 0, () => round(K, c)); });
    yield;
    for (const [i, z] of [10.6, 12.9, 15.2, 17.5].entries()) K.at(X(17.6), z, 0, () => rail(K, 5.2, i % 2 ? 'suits' : 'shirts'));
    yield;
    for (const [i, x] of [5.6, 9.6, 13.6].entries()) K.at(X(x), 4.2, 0, () => K.table(2.4, 1.2, i === 1 ? ['hats', 'ties', 'hats'] : ['folded', 'folded', 'folded'], { c: '#a9713f', sc: 0.95 }));
    yield;
    for (const x of [17.4, 20.4]) K.at(X(x), 4.3, 0, () => K.at(0, 0, 0.3 * n, () => jacket(K, x > 18 ? '#2b2f36' : '#1f2a44', '#7c1f2b')));
    yield;
    // תאי מדידה בקיר האחורי, מראות
    K.at(X(12), D - 0.1, 0, () => { K.sign('fitting', 0, 2.75, -1.72, 3.2, 0.68, 0.8); for (let i = 0; i < 4; i++) { const x = -3.6 + i * 2.4; geo.box(x - 1.2, 0, -1.6, x - 1.12, 2.6, 0, '#a9713f', S.wood); K.panel(x, 0.12, -1.55, 2.2, 2.3, i % 2 ? '#7a2f4a' : '#2f4f7a', S.fabric, { aoB: 0.7 }); for (let j = 0; j < 7; j++) geo.box(x - 1.0 + j * 0.3, 0.12, -1.6, x - 0.9 + j * 0.3, 2.42, -1.555, i % 2 ? '#8f3a5a' : '#3a5f8f', S.fabric, { skip: 'k' }); K.rod([x - 1.15, 2.45, -1.6], [x + 1.15, 2.45, -1.6], 0.025, '#c79a45', S.metal, { seg: 5 }); } geo.box(6.0, 0, -1.6, 6.08, 2.6, 0, '#a9713f', S.wood); geo.box(-4.8, 2.6, -1.66, 6.08, 2.72, 0, '#a9713f', S.wood); K.solid(-4.8, -1.62, 6.08, 0, 2.6); });
    yield;
    K.at(X(4.2), D - 0.12, 0, () => { K.shelf(4.6, ['bags', 'bags', 'bags', 'hats'], { h: 2.6, n: 4, d: 0.5, c: '#a9713f', led: '#ffe2b0' }); K.sign('dept-bags', 0, 2.75, -0.3, 3.0, 0.64, 0.8); });
    yield;
    // ---- צד הבית ----
    K.at(X(-(B - 9)), 0.1, Math.PI, () => K.sign('dept-home', 0, 3.4, -0.1, 5.4, 1.16, 0.8));
    const G = [['plates', 'mugs', 'plates', 'pots'], ['pots', 'pots', 'mugs', 'plates'], ['mugs', 'plates', 'jars', 'pots'], ['gifts', 'pots', 'plates', 'mugs']];
    G.forEach((g, i) => K.at(X(-10.5), 11 + i * 3.6, 0, () => K.gondola(8.5, g, g.slice().reverse(), { c: '#e4dcc8', k: S.wood, h: 1.75, endGoods: 'gifts', led: '#ffe2b0' })));
    yield;
    for (const [i, z] of [5, 10, 15, 20].entries()) wallB(z, () => K.shelf(4.4, i % 2 ? ['pots', 'plates', 'mugs', 'gifts', 'pots'] : ['folded', 'plates', 'pots', 'mugs', 'gifts'], { h: 3.0, n: 5, d: 0.5, c: '#a9713f', led: '#ffe2b0' }));
    yield;
    // פינת סלון לדוגמה: שטיח, ספה, מנורה, שולחן
    K.at(X(-17.5), 6.2, 0, () => { K.rug(-2.2, -1.9, 2.2, 1.9, '#8a3a2a', '#c98a5a'); K.at(0, 0.9, 0, () => K.sofa(2.4, '#3f6a5f', { sit: 0 })); K.cyl(0, 0, -0.6, 0.45, 0.4, '#a9713f', S.wood, { seg: 14 }); K.cyl(1.7, 0, 0.9, 0.15, 0.03, '#c79a45', S.metal); K.cyl(1.7, 0, 0.9, 0.02, 1.5, '#c79a45', S.metal, { seg: 5 }); K.cyl(1.7, 1.45, 0.9, 0.26, 0.3, '#ffe2b0', S.glow, { r2: 0.17, seg: 12, e: 130 }); K.light(1.7, 0.7, 1.8, 0.6, [1, 0.75, 0.45]); K.at(-1.8, 1.2, 0, () => K.plant({ kind: 'palm', s: 1.1 })); });
    yield;
    for (const x of [-6.4, -11.2]) K.at(X(x), 4.2, 0, () => K.table(2.4, 1.2, ['plates', 'mugs', 'gifts'], { c: '#a9713f', sc: 0.95 }));
    yield;
    // קופות
    for (const [id, x] of [['clothes', 4.6], ['home', -4.6]]) K.at(X(x), 8.6 + 1.2, 0, () => { K.F.tag = 'dept-' + id; K.counter(3.2, { c: shade(cd, 1.5), k: S.gloss, led: ca, accent: ca, logo: 'dept', r: 2.6 }); K.sign('till-' + id, 0, 2.75, 0, 2.2, 0.47, 0.9); for (const q of [-1.05, 1.05]) K.rod([q, 3.2, 0], [q, WING_H, 0], 0.012, '#17181b', S.plain, { seg: 3 }); K.person(0.6, -1.3, { yaw: Math.PI, kind: 'queue', act: 'wait', tag: 'dept-' + id }); K.F.tag = 'dept'; });
    K.person(X(9.6), 13.2, { yaw: 0.6, act: 'browse' }); K.person(X(16.4), 11.7, { yaw: 0, act: 'browse' }); K.person(X(12), D - 2.6, { yaw: 2.6, act: 'wait' }); K.person(X(-9.8), 12.8, { yaw: 0, act: 'browse' }); K.person(X(-8.9), 12.8, { kind: 'kid', yaw: 0.3, act: 'browse' });
    yield;
    for (const x of [a + 1, b - 1]) K.at(x, 1.1, 0, () => K.plant({ kind: 'palm', s: 1.4 }));
  });
}
