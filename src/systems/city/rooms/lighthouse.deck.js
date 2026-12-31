// מרפסת המגדלור — הטבעת האמיתית סביב הפנס, 28 מ' מעל הצוק (r4-inside-towers). מגיעים מהדלת של חדר הפנס (lighthouse.js).
// הבניין עצמו מצויר ב-landmarks.js (safe('lighthouse')); כאן רק מה שרואים מקרוב: מעקה, רצפה, מסגרות הזכוכית, הדלת והמשקפות.
export default ({ world, env }) => {
  const b = (world.buildings || []).find((q) => q.poi === 'lighthouse'); if (!b) return null;
  const n = b.poly.length, X = b.poly.reduce((s, q) => s + q[0], 0) / n, Z = b.poly.reduce((s, q) => s + q[1], 0) / n, r0 = Math.max(3.5, ...b.poly.map((q) => Math.hypot(q[0] - X, q[1] - Z)));
  const rt = r0 * 0.68, Y = env.H(X, Z) - 0.5 + (b.h || 34) - 6 + 0.35, RL = rt * 0.82, RO = rt + 1.2; // הפנס והשפה של המרפסת — כמו ב-landmarks.js
  const poi = (id) => (world.poi || []).find((p) => p.id === id), P = (a, r) => [X + Math.sin(a) * r, Z - Math.cos(a) * r], DOOR = Math.PI / 2;
  const marks = [['port_gate', 'הנמל'], ['sky_tower', 'מגדל הרקיע'], ['marina', 'המרינה'], ['airport_terminal', 'שדה התעופה']].map(([id, name]) => { const p = poi(id); return p ? { name, a: Math.atan2(p.x - X, -(p.z - Z)), d: Math.hypot(p.x - X, p.z - Z) } : null; }).filter(Boolean);
  // משקפת לכל יעד; יעדים באותו כיוון — רק הראשון
  const gap = (a, c) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))), scopes = []; for (const q of marks) if (scopes.length < 3 && scopes.every((s) => gap(s.a, q.a) > 0.42) && gap(q.a, DOOR) > 0.3) scopes.push(q);
  const lit = (D) => { const m = D.ctx.api('missions'); return !!(m && m.flag && m.flag('lighthouse_lit')); };
  let beam = null;
  return {
    id: 'lighthouse_deck', name: 'מרפסת המגדלור', dims: { X, Z, Y, RL, RO } /* ל"שומר האור" (keeper/floors/f5_deck.js) */, ground: (x, z) => { const r = Math.hypot(x - X, z - Z); return r > RL + 0.44 && r < RO - 0.28 ? Y : null; },
    spots: { main: { x: P(DOOR + 0.42, 4.4)[0], z: P(DOOR + 0.42, 4.4)[1], heading: DOOR - 1.0 } } /* לאורך הטבעת: שהמצלמה לא תהיה בתוך הפנס */,
    actions: [
      { id: 'in', x: P(DOOR, RL + 0.6)[0], z: P(DOOR, RL + 0.6)[1], r: 1.25, text: 'לחזור אל הפנס', run: (D) => { D.room('lighthouse', { room: 'lamp', at: [0, -7.2], yaw: Math.PI, storey: 2 }); } },
      ...scopes.map((m, i) => { const p = P(m.a, RO - 0.75); return { id: 'scope' + i, x: p[0], z: p[1], r: 1.2, text: 'משקפת — ' + m.name, sub: `${(m.d / 1000).toFixed(1)} ק"מ`, run: (D) => D.scope({ x: X + Math.sin(m.a) * (RO + 0.25), y: Y + 1.55, z: Z - Math.cos(m.a) * (RO + 0.25), yaw: m.a, pitch: -0.05 }) }; }),
      { id: 'buoy', x: P(DOOR + Math.PI, 4.3)[0], z: P(DOOR + Math.PI, 4.3)[1], r: 1.3, text: 'להקשיב לים', run: (D) => { D.call('audio', 'play', 'gull', { volume: 0.7 }); return lit(D) ? 'שחף, רוח, וסירה שצופרת תודה' : 'שחף אחד. הוא לא מתרשם מהגובה'; } },
    ],
    // האלומה המסתובבת (landmarks.js) עוברת בדיוק בגובה העיניים: כל עוד עומדים כאן היא מורמת מעל הראש, וההילה (שמכסה את כל המסך מקרוב) מוסתרת
    open(D) { const sc = D.call('render', 'scene'); if (sc) sc.traverse((o) => { if (o.name === 'lighthouse_beam') beam = o; }); if (beam) { beam.children[0].position.y = 1.35; beam.children[1].visible = false; } },
    close() { if (beam) { beam.children[0].position.y = 0; beam.children[1].visible = true; } beam = null; },
    build(g, { col, PL, LAMP }) {
      const iron = col('#35564D'), brass = col('#C9963A'), red = col('#B93226'), plate = col('#6E6A5C'), plate2 = col('#5E5B50'), white = col('#F1ECDF'), glass = col('#86AEB8'), N = 40;
      for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2, c = ((k + 1) / N) * Math.PI * 2, p = P(a, RO), q = P(c, RO), am = (a + c) / 2;
        g.beam(p[0], Y + 1.12, p[1], q[0], Y + 1.12, q[1], 0.09, brass, PL); g.beam(p[0], Y + 0.75, p[1], q[0], Y + 0.75, q[1], 0.035, iron, PL); g.beam(p[0], Y + 0.4, p[1], q[0], Y + 0.4, q[1], 0.035, iron, PL); g.beam(p[0], Y + 0.06, p[1], q[0], Y + 0.06, q[1], 0.12, iron, PL);
        g.beam(p[0], Y, p[1], p[0], Y + 1.1, p[1], k % 5 ? 0.035 : 0.09, iron, PL);
        const f = (t, r) => { const w = P(t, r); return [w[0], Y + 0.02, w[1]]; }; g.quadAuto(f(a, RL), f(c, RL), f(c, RO), f(a, RO), k % 2 ? plate : plate2, PL); void am; // לוחות הרצפה
      }
      // הפנס מבחוץ: מסד ירוק, זגוגיות, רשת אלכסונית ומסגרת פליז
      const S = 12; for (let k = 0; k < S; k++) { const a = Math.PI / 2 - ((k + 0.5) / S) * Math.PI * 2, h = Math.PI / S, w = 2 * RL * Math.sin(h), ap = RL * Math.cos(h), m = P(a, ap + 0.02), q = P(a, ap + 0.15); g.box(q[0], Y, q[1], w * 1.045, 0.1, 0.85, a, iron, PL); g.box(m[0], Y + 0.85, m[1], w, 0.05, 1.95, a, glass, PL); g.box(P(a, ap + 0.16)[0], Y + 0.85, P(a, ap + 0.16)[1], w * 1.045, 0.12, 0.08, a, brass, PL); g.box(P(a, ap + 0.16)[0], Y + 2.75, P(a, ap + 0.16)[1], w * 1.045, 0.12, 0.1, a, brass, PL); const e = P(a - h, RL + 0.2), f = P(a + h, RL + 0.2); g.beam(e[0], Y, e[1], e[0], Y + 2.85, e[1], 0.09, iron, PL); g.beam(e[0], Y + 0.9, e[1], f[0], Y + 2.75, f[1], 0.035, iron, PL); g.beam(f[0], Y + 0.9, f[1], e[0], Y + 2.75, e[1], 0.035, iron, PL); }
      { const d = P(DOOR, RL + 0.16), w = 1.0; g.box(d[0], Y, d[1], w, 0.16, 2.05, DOOR, red, PL); g.box(P(DOOR, RL + 0.22)[0], Y + 1.05, P(DOOR, RL + 0.22)[1], 0.6, 0.08, 0.7, DOOR, col('#FFD48A'), LAMP); const t = P(DOOR, RL + 0.21); for (const s of [-0.55, 0.55]) g.beam(t[0], Y, t[1] + s, t[0], Y + 2.15, t[1] + s, 0.1, brass, PL); g.beam(t[0], Y + 2.15, t[1] - 0.6, t[0], Y + 2.15, t[1] + 0.6, 0.1, brass, PL); }
      for (const m of scopes) { const p = P(m.a, RO - 0.28), s = Math.sin(m.a), c = -Math.cos(m.a); g.cyl(p[0], Y, p[1], 0.13, 0.06, 1.3, 8, iron, PL); g.beam(p[0] - s * 0.16, Y + 1.4, p[1] - c * 0.16, p[0] + s * 0.42, Y + 1.4, p[1] + c * 0.42, 0.12, brass, PL); g.beam(p[0] + s * 0.3, Y + 1.4, p[1] + c * 0.3, p[0] + s * 0.46, Y + 1.4, p[1] + c * 0.46, 0.17, iron, PL); }
      { const w = DOOR + Math.PI, p = P(w, RL + 0.28); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, c = ((i + 1) / 14) * Math.PI * 2; g.beam(p[0], Y + 1.35 + Math.sin(a) * 0.3, p[1] + Math.cos(a) * 0.3, p[0], Y + 1.35 + Math.sin(c) * 0.3, p[1] + Math.cos(c) * 0.3, 0.12, i % 4 < 2 ? red : white, PL); } }
    },
  };
};
