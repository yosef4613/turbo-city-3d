// ספרים ("דף ועט"): עץ כהה, ירוק בקבוק, אור חם — כמו ספרייה ישנה.
export default {
  id: 'books', W: 9.5, D: 9.5, H: 3.5,
  floor: ['#8a5a36', 10], wall: '#2f4a3e', back: '#2f4a3e', wains: { h: 0.95, c: '#5b3a22' }, ceil: '#e8dcc4', trim: '#3a2416', frame: '#3a2416',
  build(K, o) {
    const { S, COL } = K, W = K.W, D = K.D, wood = '#6e4527';
    const n = Math.floor((D - 2.6) / 2.4), L = (D - 2.6) / n;
    for (let i = 0; i < n; i++) for (const side of ['left', 'right']) K[side](1.7 + L * (i + 0.5), () => K.shelf(L - 0.06, ['books0', 'books1', 'books2', 'books1', 'books0'], { h: 2.5, n: 5, d: 0.36, c: wood, led: '#ffd9a0' }));
    K.back(-W / 2 + 2.0, () => K.shelf(3.0, ['books2', 'books0', 'books1', 'books0', 'books2'], { h: 2.5, n: 5, d: 0.36, c: wood, led: '#ffd9a0' }));
    K.back(W / 2 - 1.7, () => { K.picture('pic2', 1.95, 1.5, 1.05); }); K.back(W / 2 - 3.3, () => K.clock(2.5));
    // הדלפק
    K.at(W / 2 - 2.4, D - 1.75, 0, () => K.counter(2.4, { c: wood, top: '#3a2416', topK: S.wood, accent: COL.brass, logo: o.logo }));
    // שולחנות הספרים החדשים
    for (const z of [3.3, 5.9]) if (z < D - 3) K.at(-0.4, z, 0, () => { K.table(2.3, 1.15, ['books1', 'books2', 'books0'], { c: '#9a6a3e', sc: 0.72 }); });
    K.rug(-W * 0.24, 1.9, W * 0.2, D - 2.6, '#6b1f24', '#7f2c2c');
    // פינת קריאה
    K.at(W / 2 - 1.35, 1.5, 0.5, () => K.sofa(0.8, '#7a4a2a', { k: S.gloss }));
    K.at(-W / 2 + 0.9, 1.0, 0, () => K.plant({ kind: 'palm', s: 1.05 }));
    for (const x of [-1.9, 1.1]) for (const z of [2.6, 5.4, 8.0]) if (z < D - 0.8) K.pendant(x, z, K.H - 1.05, { style: 'dome', color: '#1f3a30', r: 0.3, lr: 2.1, i: 0.95 });
    for (const s of [-1, 1]) K.light(s * (W / 2 - 0.7), D * 0.5, 1.3, 0.55, [1, 0.8, 0.55], 0, D - 3);
    K.person(-W / 2 + 1.25, 4.6, { yaw: -Math.PI / 2, act: 'browse' }); K.person(1.35, 3.6, { yaw: -Math.PI / 2, act: 'browse' }); K.person(-W / 2 + 2.4, D - 1.35, { yaw: Math.PI, act: 'browse', role: 'kid', kind: 'kid' });
  },
};
