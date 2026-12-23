// מתחם המזון של הקניון: שלושה דוכנים עם מטבח, מנורות תלויות, תקרת עץ עם חלון גג, ו-9 שולחנות.
import { S } from '../inside/material.js';
import { shade } from '../inside/geom.js';
import { deep, accent } from '../inside/labels.js';
import { FOOD } from './plan.js';

const H = 5.9;
export function* buildFood(K, P) {
  const { geo, map } = K, { x0, x1, z0, z1 } = FOOD, W = x1 - x0;
  yield* K.frameSteps(0, z0, 0, { W, D: z1 - z0, H, lv: 0, tag: 'food', seed: 21, y: 0 }, function* () {
    const D = K.D, w = W / 2, sk = [-6, 4, 6, 13];
    K.floor(-w, 0, w, D, '#b98a5c', S.parquet, 0, H); K.floor(-w, 0, w, 0.5, '#7a5a40', S.stone, 12, H, 0.004); K.floor(-w + 0.6, 16.4, w - 0.6, 17.6, '#3a2c24', S.tile, 30, H, 0.006);
    K.walls({ c: '#d9b98a', back: '#3a2418', wains: { h: 1.2, c: '#6b4327' } });
    yield;
    for (const [a, b, c, d] of [[-w, 0, w, sk[1]], [-w, sk[3], w, D], [-w, sk[1], sk[0], sk[3]], [sk[2], sk[1], w, sk[3]]]) geo.quad([a, H, b], [c, H, b], [c, H, d], [a, H, d], [0, -1, 0], '#b07a48', S.slats, 0.92);
    geo.quad([sk[0], H + 0.5, sk[1]], [sk[2], H + 0.5, sk[1]], [sk[2], H + 0.5, sk[3]], [sk[0], H + 0.5, sk[3]], [0, -1, 0], '#ffffff', S.sky);
    yield;
    for (let x = sk[0]; x <= sk[2]; x += 3) geo.box(x - 0.08, H - 0.05, sk[1], x + 0.08, H + 0.5, sk[3], '#8a6a48', S.wood); for (let z = sk[1]; z <= sk[3] + 0.1; z += 3) geo.box(sk[0], H - 0.05, z - 0.08, sk[2], H + 0.5, z + 0.08, '#8a6a48', S.wood);
    map.day(sk[0], z0 + sk[1], sk[2], z0 + sk[3], 0.8, 4); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = sk[0] + i * 3 + 1.2, z = z0 + sk[1] + j * 3 + 1; map.sun([[x, z], [x + 2.6, z], [x + 3.4, z + 2.4], [x + 0.8, z + 2.4]], 0.4); }
    yield;
    // קיר ירוק וספסל מרופד לאורך הצדדים
    for (const s of ['left', 'right']) { K[s](7.4, () => { K.card('ivy', -2.2, 1.35, -0.05, 4.2, 3.0); K.card('ivy', 2.2, 1.35, -0.05, 4.2, 3.0); geo.box(-4.5, 1.25, -0.12, 4.5, 1.36, 0, '#4a2c1a', S.wood); geo.box(-4.5, 4.35, -0.12, 4.5, 4.46, 0, '#4a2c1a', S.wood); K.led(-4.4, 4.33, -0.1, 4.4, '#ffd9a0', 0.9); K.light(0, -0.7, 1.4, 0.5, null, 8, 0); }); }
    yield;
    for (const f of P.foods) K.at(f.x, 0, 0, () => stand(K, f, D));
    let k = 0; for (const z of [4.3, 8.6, 12.7]) for (const x of [-8.6, 0, 8.6]) { K.at(x, z, 0, () => { K.cafeTable({ r: 0.55, n: 4, kid: k % 2 ? -1 : 3, chair: ['#c9572f', '#3f7a6a', '#d9a13a'][k % 3], chairK: S.gloss, c: '#f1ead9', foodC: ['#c8653a', '#e0a43a', '#6f9a3a'][k % 3] }); }); k++; }
    yield;
    for (const x of [-9.5, -4.3, 4.3, 9.5]) for (const z of [2.4, 6.5, 10.6]) if (Math.abs(x) > 6 || z < 3) K.pendant(x, z, 3.3, { style: 'dome', color: ['#c9572f', '#2f5f55', '#d9a13a'][(z | 0) % 3], r: 0.4, lr: 2.6, i: 0.8 });
    yield;
    for (const x of [-4.3, 4.3]) for (const z of [6.4, 10.6]) K.pendant(x, z, 3.1, { style: 'globe', r: 0.3, lr: 2.3, i: 0.7, top: H + 0.4 });
    yield;
    for (const x of [-12.8, 12.8]) for (const z of [1.4, 14.6]) K.at(x, z, 0, () => K.plant({ kind: 'palm', s: 1.5 }));
  });
}
function stand(K, f, D) {
  const { geo } = K, w = 7.7, zc = 18.4, cd = deep(f.brand, '#4a1f1a'), ca = accent(f.brand, '#ffd9a0');
  const wall = { table: ['#8a3a26', S.brick], cafe: ['#f0e6d4', S.tile], icecream: ['#f2c9cf', S.tile] }[f.id];
  // המטבח מאחור
  K.panel(0, 0, D - 0.14, w - 0.2, 4.3, wall[0], wall[1], { p: 18, aoB: 0.7 });
  for (const s of [-1, 1]) geo.box(s * w / 2 - 0.12, 0, zc - 0.5, s * w / 2 + 0.12, 4.9, D, '#4a2c1a', S.wood);
  geo.box(-w / 2, 3.35, zc - 0.62, w / 2, 4.75, zc - 0.2, cd, S.gloss); K.sign('food-' + f.id, 0, 3.52, zc - 0.64, 6.9, 1.03, 0.85); K.led(-w / 2 + 0.1, 3.33, zc - 0.62, w / 2 - 0.1, ca, 1); K.led(-w / 2 + 0.1, 4.7, zc - 0.64, w / 2 - 0.1, ca, 0.8);
  K.sign('menu-' + f.id, f.id === 'cafe' ? -1.7 : 1.7, 1.95, D - 0.18, 2.7, 1.25, 0.8);
  for (const x of [-2.4, 0, 2.4]) { geo.cyl(x, 2.62, zc, 0.2, 0.2, '#2b2018', S.gloss, { r2: 0.07, seg: 10 }); geo.cyl(x, 2.6, zc, 0.17, 0.01, '#fff0d0', S.lamp, { caps: 'b', seg: 10 }); K.rod([x, 2.8, zc], [x, 3.4, zc], 0.012, '#17181b', S.plain, { seg: 3 }); K.light(x, zc - 0.7, 1.4, 0.75, [1, 0.82, 0.56], 0.3, 0.3); }
  K.light(0, D - 1.6, 2.4, 0.9, [1, 0.88, 0.68], 4, 0);
  // הדלפק
  K.at(-1.3, zc, 0, () => K.display(4.7, f.id === 'icecream' ? ['icecream', 'icecream'] : f.id === 'cafe' ? ['pastry', 'pastry'] : ['dishes', 'dishes'], { c: shade(cd, 1.5), k: S.gloss, sc: 1.05 }));
  K.at(2.55, zc, 0, () => K.counter(2.6, { d: 0.75, h: 1.2, c: shade(cd, 1.35), k: S.gloss, led: ca, wx: -2.2, r: 0.01, till: 0.4 }));
  K.services.pop(); K.F.tag = 'food-' + f.id; K.service(0, zc - 1.2, 2.9, 'food-' + f.id); K.F.tag = 'food';
  K.person(0.9, zc - 1.25, { yaw: Math.PI, kind: 'queue', act: 'wait', tag: 'food-' + f.id }); K.person(1.9, D - 1.35, { kind: 'worker', yaw: Math.PI, act: 'stock', tag: 'food-' + f.id });
  // ציוד לפי הדוכן
  K.at(f.id === 'cafe' ? 1.6 : -1.6, D - 0.16, 0, () => {
    geo.box(-1.9, 0, -0.6, 1.9, 0.9, 0, '#8a929b', S.metal); geo.box(-1.92, 0.9, -0.62, 1.92, 0.95, 0, '#cfd4d8', S.metal);
    if (f.id === 'table') { for (const x of [-1.3, -0.5, 0.3]) { geo.cyl(x, 0.95, -0.32, 0.24, 0.3, '#b9c0c7', S.chrome, { seg: 12 }); geo.cyl(x, 0.95, -0.32, 0.27, 0.02, '#ff7a2a', S.glow, { seg: 10, e: 200 }); } geo.box(-1.6, 2.1, -0.7, 0.7, 2.6, 0, '#8a929b', S.metal, { aoB: 0.6 }); K.row('pots', 0.8, 1.85, 0.95, -0.3, { sc: 0.8 }); K.row('plates', -1.8, 1.8, 1.75, -0.2, { sc: 0.7 }); }
    else if (f.id === 'cafe') { geo.box(-1.2, 0.95, -0.5, 0.3, 1.55, -0.05, '#b02a22', S.gloss); geo.box(-1.25, 1.55, -0.52, 0.35, 1.62, 0, '#cfd4d8', S.chrome); for (const x of [-0.9, -0.45, 0]) geo.cyl(x, 1.12, -0.55, 0.05, 0.12, '#17181b', S.gloss, { seg: 6 }); K.row('mugs', 0.5, 1.8, 0.95, -0.3, { sc: 0.9 }); geo.box(-1.8, 1.9, -0.3, 1.8, 1.94, 0, '#6b4327', S.wood); K.row('coffee', -1.75, 1.75, 1.94, -0.22, { sc: 0.9 }); }
    else { K.row('jars', -1.8, 0.4, 0.95, -0.35, { sc: 0.9 }); geo.cyl(1.2, 0.95, -0.35, 0.22, 0.5, '#f7f1e4', S.gloss, { seg: 12 }); geo.cyl(1.2, 1.45, -0.35, 0.05, 0.9, '#d9a35a', S.plain, { r2: 0.26, seg: 12 }); for (const [i, c] of ['#f7b8c8', '#f7e3b0', '#7a3f1d'].entries()) geo.ball(1.2 + (i - 1) * 0.16, 2.45 + (i === 1 ? 0.2 : 0), -0.35, 0.24, c, S.gloss, { seg: 9, rings: 6 }); geo.box(-1.8, 1.9, -0.3, 0.6, 1.94, 0, '#f7f1e4', S.wood); K.row('candy', -1.75, 0.55, 1.94, -0.22, { sc: 0.9 }); }
  });
}
