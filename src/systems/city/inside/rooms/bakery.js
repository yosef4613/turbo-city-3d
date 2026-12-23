// מאפייה: אריחים לבנים, קיר לבנים, תנור אבן עם אש, מדפי לחם מוטים וויטרינת מאפים.
export default {
  id: 'bakery', W: 8.5, D: 8.5, H: 3.4,
  floor: ['#d8c6a4', 14, 5], wall: '#f3e6cd', back: '#a85a3a', backK: 23, wains: { h: 1.15, c: '#f4efe4', k: 11 }, ceil: '#efe4cf', trim: '#7a4a2a', frame: '#5b3a22',
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, wood = '#b07a45';
    // תנור האבן בקיר האחורי
    K.back(-W / 2 + 1.7, () => {
      geo.box(-1.25, 0, -1.0, 1.25, 2.1, 0, '#b8623f', S.brick); geo.box(-1.35, 2.1, -1.08, 1.35, 2.22, 0, '#e6dcc8', S.marble); geo.box(-0.6, 2.22, -0.7, 0.6, K.H, 0, '#a85a3a', S.brick);
      geo.box(-0.62, 0.95, -1.03, 0.62, 1.6, -0.9, '#2a1a12', S.plain); geo.box(-0.55, 1.0, -1.036, 0.55, 1.5, -1.0, '#ff8a2a', S.glow, { e: 200 }); geo.box(-0.72, 1.6, -1.06, 0.72, 1.74, -0.95, '#d9cbb0', S.marble); geo.box(-0.72, 0.86, -1.16, 0.72, 0.95, -0.95, '#d9cbb0', S.marble);
      K.row('bread', -0.5, 0.5, 0.96, -1.05, { sc: 0.55, deep: 0, tint: '#ffd9a8' }); K.solid(-1.35, -1.1, 1.35, 0, 2.2); K.light(0, -1.7, 1.5, 1.1, [1, 0.55, 0.22]);
      geo.rod([1.05, 0.05, -1.25], [1.25, 1.95, -1.1], 0.02, '#a87a4a', S.wood); geo.box(1.1, 1.9, -1.24, 1.42, 2.2, -1.22, '#c99a63', S.wood);
    });
    K.back(1.0, () => K.shelf(3.0, ['bread', 'bread', 'pastry', 'bread'], { h: 2.35, n: 4, d: 0.45, c: wood, led: '#ffcf8a' }));
    K.back(W / 2 - 0.85, () => K.shelf(1.3, ['jars', 'coffee', 'jars', 'coffee'], { h: 2.35, n: 4, d: 0.36, c: wood }));
    // דלפק וויטרינה
    K.at(-0.9, D - 2.75, 0, () => { K.at(-0.95, 0, 0, () => K.display(3.2, ['pastry', 'pastry'], { c: '#f1e7d2', sc: 0.95 })); K.at(1.55, 0, 0, () => K.counter(1.7, { d: 0.75, h: 1.2, c: wood, accent: COL.brass, till: 0.2, logo: o.logo, wx: -1.2 })); });
    // סלסלות לחם באמצע ועל הקיר
    K.left(2.6, () => K.shelf(2.6, ['bread', 'bread', 'bread'], { h: 1.7, n: 3, d: 0.5, c: wood }));
    K.at(0.9, 2.7, 0, () => K.table(1.7, 0.95, ['bread', 'pastry', 'bread'], { c: wood, sc: 0.8 }));
    K.right(2.7, () => { K.sign(o.menu, 0, 1.35, -0.04, 1.7, 1.7 / K.labels.ratio(o.menu), 0.5); });
    K.right(4.9, () => K.picture('pic0', 1.9, 1.15, 0.8));
    // שקי קמח
    for (let i = 0; i < 4; i++) { const x = W / 2 - 0.5 - (i % 2) * 0.55, z = D - 2.4 + Math.floor(i / 2) * 0.1; geo.ball(x, 0.24 + Math.floor(i / 2) * 0.4, z, 0.3, '#e9dcc0', S.fabric, { sy: 0.8, seg: 8 }); } K.solid(W / 2 - 1.35, D - 2.75, W / 2 - 0.2, D - 2.05, 0.8);
    for (const x of [-2.1, -0.1, 1.9]) K.pendant(x, D - 3.1, K.H - 1.0, { style: 'cone', color: '#b5502f', r: 0.22, lr: 1.7, i: 0.95 });
    for (const x of [-1.9, 1.9]) K.pendant(x, 2.3, K.H - 0.85, { style: 'dome', color: '#5b3a22', r: 0.3, lr: 2.3, i: 0.95 });
    K.at(W / 2 - 0.65, 0.85, 0, () => K.plant({ kind: 'bush', s: 1.1, pot: '#b5502f' }));
    K.person(0.6, D - 3.95, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-W / 2 + 1.4, 2.4, { yaw: -Math.PI / 2, act: 'browse' });
  },
};
