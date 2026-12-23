// סופר שיבולת (האגף המזרחי): 9 שורות מדפים עם הסחורה של המשחק הקודם, מקררים מוארים, שוק ירקות, קופות עם סרט נע ועגלות.
import { S } from '../inside/material.js';
import { shade } from '../inside/geom.js';
import { deep, accent } from '../inside/labels.js';
import { SUPER, STREET, SUPER_SHOP, WING_H } from './plan.js';

const GOODS = { 'מאפים': ['bread', 'pastry', 'bread', 'pastry'], 'דגני בוקר': ['cereal', 'cereal', 'cereal', 'cereal'], 'חטיפים': ['snacks', 'snacks', 'snacks', 'candy'], 'אורז ופסטה': ['pasta', 'pasta', 'pasta', 'pasta'], 'שימורים': ['cans', 'cans', 'cans', 'jars'], 'שתייה': ['bottles', 'bottles', 'juice', 'bottles'], 'קפה ותה': ['coffee', 'coffee', 'coffee', 'mugs'], 'ניקיון': ['cleaning', 'cleaning', 'cleaning', 'cleaning'], 'נייר': ['paper', 'paper', 'paper', 'paper'], 'ממתקים': ['candy', 'candy', 'snacks', 'candy'], 'תבלינים ושמן': ['oil', 'jars', 'oil', 'jars'], 'ממרחים': ['jars', 'jars', 'jars', 'jars'] };
const FR = { 'חלב': 'dairy', 'גבינות': 'cheese', 'יוגורט': 'yogurt', 'מיצים': 'juice', 'ביצים': 'eggs' };

export function cart(K, goods) {
  const { geo } = K, c = '#aeb6bd';
  for (const x of [-0.22, 0.22]) for (const z of [-0.36, 0.36]) geo.cyl(x, 0, z, 0.05, 0.1, '#17181b', S.plain, { seg: 6 });
  geo.box(-0.24, 0.14, -0.4, 0.24, 0.18, 0.4, c, S.metal); for (const x of [-0.24, 0.24]) K.rod([x, 0.16, 0.38], [x, 1.0, 0.5], 0.018, c, S.metal, { seg: 4 });
  for (const [a, b, q, r] of [[-0.27, -0.46, -0.25, 0.42], [0.25, -0.46, 0.27, 0.42], [-0.27, -0.46, 0.27, -0.44], [-0.27, 0.4, 0.27, 0.42]]) { geo.box(a, 0.5, b, q, 0.54, r, c, S.metal); geo.box(a, 0.68, b, q, 0.71, r, c, S.metal); geo.box(a, 0.88, b, q, 0.93, r, c, S.metal); }
  geo.box(-0.26, 0.47, -0.45, 0.26, 0.5, 0.41, shade(c, 0.6), S.metal); geo.box(-0.28, 0.98, 0.47, 0.28, 1.03, 0.53, '#d9531e', S.gloss);
  if (goods) for (const [i, g] of goods.entries()) K.row(g, -0.24, 0.24, 0.5, -0.3 + i * 0.22, { sc: 0.9, deep: 0 });
}
export function* buildSuper(K) {
  const { x0, x1, z0, z1 } = SUPER, { geo } = K, cd = deep('shibolet', '#0f3a14'), ca = accent('shibolet', '#f2b705');
  yield* K.frameSteps(0, 0, 0, { W: 148, D: 60, H: WING_H, lv: 0, tag: 'super', seed: 25, y: 0, clip: false }, function* () {
    const lampClip = [x0, z0, x1, z1]; K.F.clip = lampClip;
    K.floor(x0, z0, x1, z1, '#e2d8c4', S.tile, 60, WING_H); K.floor(x0 + 0.4, 9, x0 + 7.6, 27.5, '#b9c9a4', S.tile, 60, WING_H, 0.004); K.floor(x0 + 0.6, 39.5, x0 + 12.6, 49, '#a98458', S.parquet, 0, WING_H, 0.004);
    K.ceil(x0, z0, x1, z1, WING_H, '#ece6da');
    K.wall(x0, z0, x1, z0, 0, WING_H, '#dfe6cf'); K.wall(x1, z0, x1, z1, 0, WING_H, '#dfe6cf'); K.wall(x1, z1, x0, z1, 0, WING_H, '#e9dcb8'); K.wall(x0, STREET.z0, x0, z0, 0, WING_H, '#dfe6cf'); K.wall(x0, z1, x0, STREET.z1, 0, WING_H, '#dfe6cf');
    yield;
    for (const [a, b, c, d] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z0, x0, STREET.z0], [x0, STREET.z1, x0, z1]]) { K.seg(a, b, c, d, 0.24); K.shadow(Math.min(a, c) - 0.1, Math.min(b, d) - 0.1, Math.max(a, c) + 0.1, Math.max(b, d) + 0.1, 0.6); }
    yield;
    // החזית לרחוב (x0), הדלת ב-z=32
    K.at(x0, 32, -Math.PI / 2, () => { for (const [p, q] of [[-6, -1.6], [1.6, 6]]) { K.glass.box(p, 0.12, -0.02, q, 3.9, 0.02, '#fff'); geo.box(p, 0, -0.08, q, 0.12, 0.08, '#24282d', S.metal); for (let x = p; x <= q + 0.01; x += 2.2) geo.box(x - 0.04, 0, -0.06, x + 0.04, 3.9, 0.06, '#24282d', S.metal); K.seg(p, 0, q, 0, 0.16); } geo.box(-6, 3.9, -0.1, 6, 4.3, 0.14, '#24282d', S.metal); geo.box(-6, 4.3, -0.1, 6, 6.2, 0.2, cd, S.gloss); K.led(-6, 4.3, 0.22, 6, ca, 1); K.door(0, 0, 3.2, 3.1, 'super'); });
    yield;
    for (let x = x0 + 3; x < x1 - 1; x += 4.4) for (let z = z0 + 2.5; z < z1 - 1; z += 4.2) K.lampPanel(x, z, 2.6, 0.34, { r: 2.6, i: 0.7, c: [1, 0.94, 0.82] });
    yield;
    // 9 שורות
    SUPER_SHOP.aisles.forEach((name, i) => { const z = 9.6 + i * 3.25; K.at(64, z, 0, () => { K.gondola(13.4, GOODS[name], GOODS[name], { h: 1.9, n: 4, c: '#d9d6cc', endGoods: GOODS[name][0], price: i % 2 ? '#f2c230' : '#f6f2e4' }); for (const s of [-1, 1]) K.at(s * 7.35, 0, s < 0 ? -Math.PI / 2 : Math.PI / 2, () => K.at(0, 0, Math.PI, () => { K.sign('aisle-' + i, 0, 2.45, -0.02, 2.0, 0.55, 0.75); })); for (const s of [-1, 1]) K.rod([s * 7.35, 3.0, 0], [s * 7.35, WING_H, 0], 0.012, '#17181b', S.plain, { seg: 3 }); }); });
    SUPER_SHOP.short.forEach((name, i) => { const z = 40.4 + i * 3.2; K.at(67, z, 0, () => { K.gondola(7.4, GOODS[name], GOODS[name], { h: 1.6, n: 3, c: '#b98a5a', k: S.wood, endGoods: GOODS[name][0] }); K.at(-4.35, 0, -Math.PI / 2 + Math.PI, () => K.sign('short-' + i, 0, 2.0, -0.02, 1.9, 0.46, 0.75)); }); });
    yield;
    // מקררים: קיר צפוני וקיר מזרחי
    SUPER_SHOP.fridges.slice(0, 4).forEach((n, i) => K.at(58.2 + i * 4.15, z0 + 0.08, Math.PI, () => K.fridge(4.1, FR[n], { sign: 'fr-' + n, d: 0.75, h: 2.3 })));
    yield;
    ['חלב', 'ביצים', 'גבינות', 'מיצים', 'יוגורט', 'מיצים'].forEach((n, i) => K.at(x1 - 0.08, 11.5 + i * 7.1, Math.PI / 2, () => K.fridge(6.9, FR[n], { sign: 'fr-' + n, d: 0.75, h: 2.3 })));
    yield;
    // מאפייה פנימית בקיר הדרומי
    K.at(56, z1 - 0.08, 0, () => { K.shelf(5, ['bread', 'pastry', 'bread', 'bread'], { h: 2.3, n: 4, d: 0.5, c: '#a9713f', led: '#ffcf8a' }); });
    yield;
    // שוק הירקות: דוכנים מדורגים תחת סוכך
    for (const [i, x] of [51.8, 55.8, 59.6].entries()) K.at(x, 43.6, 0, () => { const w = 1.65; for (const s of [0, Math.PI]) K.at(0, 0, s, () => { for (let j = 0; j < 3; j++) { geo.box(-w, 0, -1.35 + j * 0.42, w, 0.42 + j * 0.24, -0.93 + j * 0.42, '#8a5f35', S.wood); K.row('fruit', -w + 0.04, w - 0.04, 0.36 + j * 0.24, -1.3 + j * 0.42, { sc: 0.95, u: ((i * 3 + j) * 0.167) % 0.8, jit: 0 }); K.row('fruit', -w + 0.04, w - 0.04, 0.38 + j * 0.24, -1.1 + j * 0.42, { sc: 0.95, u: ((i * 3 + j) * 0.167) % 0.8, jit: 0, deep: 0 }); } }); K.solid(-w, -1.4, w, 1.4, 1); K.pendant(0, -0.7, 2.7, { style: 'cone', color: '#2f7a3a', r: 0.3, lr: 1.7, i: 0.8 }); K.pendant(0, 0.7, 2.7, { style: 'cone', color: '#2f7a3a', r: 0.3, lr: 1.7, i: 0.8 }); });
    yield;
    K.at(55.7, 41.2, 0, () => { K.sign('veg', 0, 3.0, 0, 5.2, 0.96, 0.8); for (const s of [-2.4, 2.4]) K.rod([s, 3.9, 0], [s, WING_H, 0], 0.015, '#17181b', S.plain, { seg: 3 }); });
    yield;
    // הקיר שליד הקופות: שלט גדול, מדף עיתונים וממתקים, לוחות עץ
    K.at(x0 + 0.1, 16, -Math.PI / 2, () => { geo.box(-9.2, 0.3, -0.06, 9.2, 4.6, 0, '#b07a48', S.slats, { aoB: 0.75 }); geo.box(-5.2, 2.7, -0.14, 5.2, 4.5, 0, cd, S.gloss); K.sign('super', 0, 2.8, -0.16, 7.6, 1.6, 0.8); K.led(-5.2, 2.68, -0.16, 5.2, ca, 1); for (const x of [-6.6, -2.2, 2.2, 6.6]) K.at(x, -0.06, 0, () => K.shelf(3.6, Math.abs(x) > 3 ? ['paper', 'snacks', 'candy'] : ['books1', 'candy', 'snacks'], { h: 1.7, n: 3, d: 0.4, c: '#a9713f', led: '#ffe2b0' })); });
    yield;
    // 4 קופות עם סרט נע
    for (let i = 0; i < 4; i++) K.at(52.6, 10.2 + i * 4.2, 0, () => { geo.box(-0.45, 0, -1.4, 0.45, 0.86, 1.4, shade(cd, 1.5), S.gloss); geo.box(-0.38, 0.86, -1.35, 0.38, 0.9, 0.55, '#17181b', S.fabric); geo.box(-0.45, 0.86, 0.55, 0.45, 0.92, 1.4, '#cfd4d8', S.metal); K.led(-0.44, 0.8, -1.41, 0.44, ca, 1); for (const [j, g] of ['cereal', 'juice', 'cans'].entries()) if ((i + j) % 2 === 0) K.at(0, -0.9 + j * 0.45, 0, () => K.row(g, -0.3, 0.3, 0.9, 0, { sc: 0.8, deep: 0 })); K.at(0.75, 0.55, -Math.PI / 2, () => { geo.box(-0.45, 0, -0.18, 0.45, 0.95, 0.2, '#d9d6cc', S.metal); K.till(0, 0.95); }); geo.cyl(-0.36, 0.9, 1.25, 0.03, 1.6, '#cfd4d8', S.metal, { seg: 6 }); for (const s of [0, Math.PI]) K.at(-0.36, 1.25, s, () => K.sign('till-' + (i + 1), 0, 2.4, -0.03, 0.5, 0.5, 1)); K.solid(-0.45, -1.4, 0.95, 1.4, 1.0); K.person(1.45, 0.4, { kind: 'worker', yaw: -Math.PI / 2, tag: 'super-till', act: 'serve' }); if (i % 2 === 0) K.person(-0.95, -0.4, { kind: 'queue', yaw: Math.PI / 2, tag: 'super-till', act: 'wait' }); });
    K.F.tag = 'super'; K.service(51.0, 17.0, 4.4, 'super');
    yield;
    // עגלות
    for (let i = 0; i < 6; i++) K.at(49.6 + i * 0.42, 52.4, Math.PI / 2, () => cart(K)); K.solid(49.2, 51.9, 52.3, 52.9, 1);
    yield;
    for (const [x, z, r, g] of [[60.5, 11.2, 0.3, ['cereal', 'juice']], [66, 21.0, -0.2, ['paper', 'cans']], [59, 30.8, 0.1, ['bread', 'dairy']], [58, 39.6, 1.2, ['fruit', 'bottles']]]) { K.at(x, z, r + Math.PI / 2, () => cart(K, g)); K.solid(x - 0.45, z - 0.35, x + 0.45, z + 0.35, 1); }
    K.person(59.6, 11.2, { yaw: Math.PI / 2, act: 'stock' }); K.person(66.9, 21.0, { yaw: Math.PI, act: 'browse' }); K.person(58, 31.0, { yaw: 0, act: 'browse' }); K.person(64, 14.5, { yaw: Math.PI, act: 'browse' }); K.person(65, 14.6, { kind: 'kid', yaw: Math.PI, act: 'browse' }); K.person(54, 41.6, { yaw: Math.PI, act: 'browse' });
    K.person(70, 27.6, { kind: 'worker', yaw: 0, act: 'stock' });
  });
}
