// קומת משרדים שהמעלית של הלובי באמת עולה אליה (r9-inside): קיר חלונות עם הנוף האמיתי של הבניין הזה (views — upstairs.js), חדר גדול וחדר צד.
// שישה סוגים, לכל אחד עבודה אחת שמשחקים בה: אדריכלים — בונים מגדל קומה על קומה; עיתון — בוחרים כותרת ומדפיסים; סטארט־אפ — מחזירים שרת לחיים;
// ספנות — מכניסים אונייה לנמל; רואי חשבון — מוצאים קבלה עם טעות; אולפן — מרכיבים מקצב. הבניין קובע סוג, שם, צבעים וקומה.
import { m } from './kit_mat.js';
import { sheet, sheetStep } from './civic_build.js';
import { button } from './upstairs.js';
import { frontPic } from './up_press.js';
import * as A from './apt_parts_c.js';
import { PI, C, txt, fill, hider, ease, clamp, lerp, drum, disc, setAt, fl, vn, game, gameSay, dropGame, coats, gameStep, once, did, lift, liftAct, wall3, pend, mug } from './up_parts.js';

const LOOK = [
  { wall: '#ece7dc', wood: '#9a6a3e', ac: '#d98a2b', floor: ['wood', '#b98a5c'], dark: '#26323a', soft: '#3f6b52' },
  { wall: '#dfe6ea', wood: '#c9a87c', ac: '#2f8fb8', floor: ['carpet', '#7d8b97'], dark: '#1d2f3c', soft: '#c8602f' },
  { wall: '#f3ead9', wood: '#7a4a2a', ac: '#c8442f', floor: ['herring', '#a97c4e'], dark: '#3a2a20', soft: '#2f6f8a' },
  { wall: '#e2e6dc', wood: '#b58a5a', ac: '#5f9a4c', floor: ['wood', '#c2a27a'], dark: '#28331f', soft: '#8a5fa0' },
];
const nameSign = (K, place, L, o = {}) => K.sign({ x: o.x ?? 0.2, z: o.z ?? -0.13, y: o.y ?? 1.75, w: o.w ?? 3.6, h: 0.75, yaw: o.yaw ?? 0, key: 'up-name-' + place.id, px: 512, draw: (g, w, h) => { fill(g, w, h, L.dark); g.fillStyle = L.ac; g.fillRect(0, h * 0.88, w, h * 0.12); txt(g, place.name, w / 2, h * 0.38, h * 0.36, '#ffffff', 'center', 800, w * 0.92); txt(g, 'קומה ' + place.floor.floor, w / 2, h * 0.7, h * 0.2, L.ac); } });

// ================= אדריכלים =================
const TX = 0, TZ = -5.6, TY = 0.93, BH = 0.155, NB = 8;
function arch(place, L) {
  const tower = (g, x, z, y, w, n, c, twist = 0) => { for (let i = 0; i < n; i++) { const k = 1 - i / (n * 2.2); g.box(x + Math.sin(i * twist) * 0.03, y + i * 0.075, z + Math.cos(i * twist) * 0.03 - 0.03, w * k, 0.066, w * k, i % 2 ? c : C.white); } };
  const plan = (seed) => (g, w, h) => { fill(g, w, h, '#1f4f86'); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo((w * i) / 20, 0); g.lineTo((w * i) / 20, h); g.moveTo(0, (h * i) / 14); g.lineTo(w, (h * i) / 14); g.stroke(); } g.strokeStyle = '#e6f1fb'; g.lineWidth = 3; const X = w * 0.14, Y = h * 0.16, W = w * 0.72, H = h * 0.58; g.strokeRect(X, Y, W, H); for (let i = 0; i < 3; i++) { const x = X + W * (0.2 + ((seed * 3 + i * 5) % 7) / 12); g.beginPath(); g.moveTo(x, Y); g.lineTo(x, Y + H * (0.45 + (i % 2) * 0.55)); g.stroke(); g.beginPath(); g.arc(x, Y + H * 0.45, W * 0.07, 0, PI / 2); g.stroke(); } g.beginPath(); g.moveTo(X, Y + H * 0.55); g.lineTo(X + W * 0.6, Y + H * 0.55); g.stroke(); txt(g, ['קומת קרקע', 'חזית לרחוב', 'גג עם נוף', 'חדר מדרגות'][seed % 4], w * 0.8, h * 0.88, h * 0.09, '#ffffff', 'right'); };
  return {
    side: 'ספריית הדגמים', sstyle: { floor: m('concrete', '#c9c7c0') },
    main(K) {
      // שולחן הדגם: מגרש, רחובות, עצים ובניינים נמוכים. באמצע — המקום של המגדל
      K.table([TX, TZ, 0], { w: 2.7, d: 1.5, h: 0.86, color: L.wood }); K.put([TX, TZ, 0], 0, 0, 0, (g) => { g.box(0, 0.86, 0, 2.5, 0.05, 1.34, fl('#d9d4c6'), { bev: 0.01 }); g.box(0, 0.911, 0.42, 2.5, 0.004, 0.16, fl('#6d7378')); g.box(-0.72, 0.911, 0, 0.14, 0.004, 1.34, fl('#6d7378')); g.box(0, 0.911, 0, 0.78, 0.02, 0.6, fl('#f4f2ea')); for (const [x, z, w, h] of [[-1.05, -0.35, 0.26, 0.2], [-1.05, 0.05, 0.24, 0.32], [0.75, -0.4, 0.3, 0.26], [1.05, -0.1, 0.22, 0.42], [0.72, 0.12, 0.22, 0.16], [-0.4, -0.5, 0.3, 0.14]]) g.box(x, 0.91, z, w, h, w, C.white, { bev: 0.008 }); for (let i = 0; i < 16; i++) { const x = -1.15 + ((i * 7) % 16) * 0.15, z = i % 2 ? 0.58 : 0.28; g.cyl(x, 0.91, z, 0.008, 0.008, 0.05, C.walnut, 5); g.ball(x, 0.985, z, 0.04, 0.05, 0.04, fl(i % 3 ? '#6aa84a' : '#4f8f3e'), 7, 5); } });
      for (let i = 0; i <= NB; i++) K.prop('b' + i, [TX, TZ, 0], (g) => { const roof = i === NB; g.box(0, 0, 0, 1, roof ? 0.05 : BH - 0.004, 0.44, roof ? fl(L.ac) : fl(i % 2 ? '#f4f2ea' : '#e3ddd0'), { bottom: true }); if (!roof) for (const z of [-0.222, 0.222]) for (let k = 0; k < 6; k++) g.box(-0.41 + k * 0.164, 0.04, z, 0.11, 0.085, 0.004, fl('#4f8fb4', { gloss: 0.9, glow: 0.15 }), { bottom: true }); });
      K.prop('hook', [TX, TZ, 0], (g) => { g.rod([0, 0, 0], [0, 1.4, 0], 0.008, C.dark, 5); g.box(0, -0.02, 0, 0.12, 0.05, 0.06, fl('#f2b705'), { bottom: true }); });
      K.put([TX, TZ - 0.02, 0], 0, 0, 0, (g) => { g.box(0, 3.06, 0, 3.0, 0.07, 0.09, fl('#f2b705'), { bottom: true }); for (const s of [-1, 1]) g.rod([s * 1.3, 3.1, 0], [s * 1.3, 3.4, 0], 0.015, C.dark, 5); });
      // שולחנות שרטוט מול החלון
      for (const [x, y] of [[-4.6, 0], [4.4, 0]]) { K.put([x, -9.3, y], 1.7, 0.9, 1.1, (g) => { for (const s of [-1, 1]) { g.box(s * 0.7, 0, 0, 0.06, 0.82, 0.06, C.dark); g.box(s * 0.7, 0, 0, 0.07, 0.05, 0.7, C.dark); } g.quad([0.85, 0.8, -0.42], [-0.85, 0.8, -0.42], [-0.85, 1.06, 0.4], [0.85, 1.06, 0.4], [0, 0.95, -0.3], fl('#f7f6f0'), [[0, 0], [1.7, 0], [1.7, 0.9], [0, 0.9]]); g.quad([0.85, 1.06, 0.4], [-0.85, 1.06, 0.4], [-0.85, 0.8, -0.42], [0.85, 0.8, -0.42], [0, 0.95, -0.3], fl('#f7f6f0'), [[0, 0], [1.7, 0], [1.7, 0.9], [0, 0.9]]); g.quad([-0.6, 0.98, 0.12], [0.6, 0.98, 0.12], [0.6, 0.83, -0.36], [-0.6, 0.83, -0.36], [0, 0.95, -0.3], fl('#2a5f9a'), [[0, 0], [1, 0], [1, 0.4], [0, 0.4]]); g.rod([-0.7, 1.06, 0.3], [-0.55, 1.5, 0.1], 0.012, C.steel, 5); g.cyl(-0.5, 1.42, 0.02, 0.09, 0.04, 0.1, fl(L.ac), 10); }); K.chair([x, -8.35, PI], { kind: 'stool', color: L.soft }); }
      // קיר תוכניות ומדף דגמים
      for (let i = 0; i < 4; i++) K.picture(K.wall('w', 1.6 + i * 1.75, 0.03), { w: 1.45, h: 1.0, y: 1.35, draw: plan(i + place.look), key: 'up-plan' + i + place.look, frame: '#f4f2ea' });
      K.put(K.wall('w', 4.2, 0.3), 6.8, 0.5, 1.0, (g) => { g.box(0, 0, 0, 6.8, 0.9, 0.5, vn(L.wood), { bev: 0.01 }); for (let i = 0; i < 8; i++) { g.box(-2.98 + i * 0.85, 0.06, -0.256, 0.8, 0.78, 0.012, vn(L.wood), { bev: 0.004 }); g.box(-2.98 + i * 0.85, 0.7, -0.27, 0.2, 0.02, 0.02, C.steel); } for (let i = 0; i < 6; i++) tower(g, -2.8 + i * 1.12, 0, 0.9, 0.24 + (i % 3) * 0.05, 3 + ((i * 5) % 4), fl([L.ac, L.soft, '#8fb8cc'][i % 3]), i % 2 ? 0.5 : 0); for (let i = 0; i < 5; i++) drum(g, 2.7, 0.96 + (i % 2) * 0.09, -0.1 + i * 0.05, 0.035, 0.7, 'x', fl('#f3efe2'), fl('#d8d2c0'), 8); });
      K.plant([6.3, -10.2, 0], { s: 1.5 }); K.plant([-6.3, -0.8, 0], { s: 1.3 }); A.slatWall(K, 's', 4.4, 9.6, { h: 2.95, m: vn(L.wood) }); nameSign(K, place, L, { z: -0.2 }); A.rug(K, 0, -5.6, 4.8, 3.6, { color: '#efe8d8', border: L.ac, bw: 0.18 });
      // מגדלי דגם על כנים, פינת פגישות, ומנורות מעל השולחנות
      for (const [x, z, n, w, c, tw] of [[5.9, -7.4, 15, 0.34, L.ac, 0.3], [6.1, -5.9, 10, 0.4, L.soft, 0], [5.5, -4.5, 12, 0.32, '#2f8fb8', 0.6]]) K.put([x, z, 0], 0.62, 0.62, 1.7, (g) => { g.box(0, 0, 0, 0.6, 0.62, 0.6, fl(L.dark, { gloss: 0.3 }), { bev: 0.015 }); g.box(0, 0.62, 0, 0.64, 0.03, 0.64, vn(L.wood), { bottom: true }); tower(g, 0, 0, 0.65, w, n, fl(c), tw); });
      A.sofa(K, [-4.6, -2.2, 0], { w: 2.2, color: L.soft, pil: [L.ac, '#efe8d8'] }); for (const [x, a] of [[-5.5, 2.6], [-3.7, -2.6]]) A.lounge(K, [x, -4.7, a], { color: L.ac }); A.coffee(K, [-4.6, -3.5, 0], { round: true, w: 1.0, set: (g, h) => { A.pile(g, -0.18, h, 0.05, 3, 4); mug(g, 0.22, h, 0.1); mug(g, 0.1, h, -0.22); } }); A.rugRound(K, -4.6, -3.5, 1.75, [[1, L.dark], [0.93, '#e6dcc6']]);
      for (const s of [-1, 1]) A.pendant(K, s * 1.15, TZ + 1.0, 2.62, 'dome', { m: fl(L.ac, { gloss: 0.5 }), s: 1.25 }); for (const x of [-4.6, 4.4]) A.pendant(K, x, -9.2, 2.05, 'dome', { m: fl(L.dark, { gloss: 0.5 }), s: 1.1 }); A.tree(K, [1.9, -10.3, 0], { s: 1.4, kind: 'ficus', pot: L.dark });
    },
    room2(K) {
      // קיר דוגמאות: אבן, עץ, זכוכית ובד
      const T = [['stone', '#c9b48c'], ['marble', '#e9e2d4'], ['wood', '#a87546'], ['brick', '#b8694a'], ['terrazzo', '#c5cbcd'], ['herring', '#8a5a33'], ['metal', '#c0703a'], ['tile', '#4f8fa8'], ['concrete', '#a9aba6'], ['slats', '#b58a5a'], ['fabric', '#3f6b52'], ['leather', '#7a4a2a']];
      K.put(K.wall('e', 4.6, 0.03), 0, 0, 0, (g) => { g.box(0, 0.55, 0.0, 5.0, 2.2, 0.04, fl('#f4f2ea'), { bottom: true }); T.forEach((t, i) => g.box(-2.05 + (i % 6) * 0.82, 0.68 + Math.floor(i / 6) * 1.02, -0.05, 0.7, 0.88, 0.06, m(t[0], t[1]), { bev: 0.01, bottom: true })); });
      // מגדלי העיר, דגמים גבוהים
      for (const [x, z, w, n, tw] of [[8.2, -8.6, 0.42, 20, 0.25], [10.2, -9.4, 0.5, 14, 0], [9.0, -5.6, 0.5, 17, 0.5]]) K.put([x, z, 0], 0.8, 0.8, 1.9, (g) => { g.box(0, 0, 0, 0.8, 0.5, 0.8, C.dark, { bev: 0.01 }); tower(g, 0, 0, 0.5, w, n, fl(L.ac), tw); });
      K.table([9.3, -2.4, 0], { w: 1.6, d: 0.8, chairs: 2, chairKind: 'stool', color: L.wood }); K.put([9.3, -2.4, 0], 0, 0, 0, (g) => { mug(g, 0.3, 0.75, 0.1); g.box(-0.3, 0.75, 0, 0.42, 0.012, 0.3, fl('#7fae5a')); g.box(-0.3, 0.765, 0, 0.3, 0.05, 0.01, C.steel); }); K.shelf(K.wall('n', 0.6, 0.22), { w: 0.9, h: 1.0, kind: 'books' });
    },
    people: [
      { id: 'boss', role: 'visitor', v: 7, room: 'main', at: [2.2, -4.0, -0.9], do: 'point', name: 'גבי האדריכל', title: 'מודד הכול פעמיים', lines: ['תבנה לי מגדל על השולחן. כל קומה שלא יושבת טוב, נחתכת.', 'החלון הזה? אני תכננתי. את הנוף לא, הוא היה כאן קודם.', 'פעם ציירתי בית בלי דלת. מאז אני מתחיל מהדלת.'] },
      { id: 'draw', role: 'tech', v: 3, room: 'main', at: [4.4, -8.3, 0], do: 'type', name: 'אלעד המשרטט', lines: ['קו ישר זה קל. קו ישר שהלקוח אוהב, זה מקצוע.'] },
      { id: 'lib', role: 'elder', v: 4, room: 'room2', at: [10.0, -4.4, 0.9], name: 'רפאל, בונה הדגמים', lines: ['כל העיר עברה לי ביד. בגודל של קופסת גפרורים.'], extra: true },
    ],
    actions: [
      { id: 'play', room: 'main', at: [TX, TZ + 1.75], r: 1.7, text: 'לבנות מגדל', sub: (R) => `F מניח קומה · השיא: ${R.mem.tower || 0} קומות`, run: (R) => play(R) },
      { id: 'stone', room: 'room2', at: [10.9, -4.4], r: 1.6, text: 'לגעת בדוגמאות', run: (R) => { R.sfx('clank', { volume: 0.3 }); const L2 = ['אבן: קרירה, ויודעת סודות.', 'עץ אלון: חם ביד.', 'טרצו: כמו עוגת שיש, רק קשה יותר.', 'פליז: משאיר טביעות אצבע. גם שלך.']; return L2[(R.touch = (R.touch ?? -1) + 1) % L2.length]; } },
    ],
    start(R) { const h = hider(R); for (let i = 0; i <= NB; i++) h('b' + i, true); h('hook', true); this.show(R, R.mem['t' + place.bid]); },
    /** המגדל שנשאר על השולחן מהפעם הקודמת */
    show(R, S) { if (!S) return; S.forEach(([x, w], i) => { const o = R.props['b' + (i === NB ? NB : i)]; if (!o) return; o.hidden = false; o.scale.set(w, 1, 1); setAt(o, TX + x, TY + i * BH, TZ); }); },
  };
  function play(R) {
    const h = hider(R), W0 = 0.74, S = { L: [], x: 0, w: W0, dir: 1, cut: null, wait: 0 }; for (let i = 0; i <= NB; i++) h('b' + i, true); h('hook', false); R.sfx('crane', { volume: 0.2 });
    const cur = () => S.L.length, cube = (i) => R.props['b' + i];
    const finish = (won) => { const n = S.L.length; if (n > (R.mem.tower || 0)) R.mem.tower = n; const keep = S.L.map(([x, w]) => [+x.toFixed(3), +w.toFixed(3)]); R.mem['t' + place.bid] = keep; R.mem.tw = (R.mem.tw || []).filter((b) => b !== place.bid).concat(place.bid); while (R.mem.tw.length > 12) delete R.mem['t' + R.mem.tw.shift()]; const paid = once(R, 'arch' + place.bid + (won ? 'w' : ''), won ? 30 : n * 2); R.after(0.2, () => { R.sfx(won ? 'cheer' : 'clank', { volume: 0.5 }); R.say('boss', won ? 'שמונה קומות וגג! זה הולך ישר לעירייה.' + (paid ? ' קח ₪30.' : '') : n > 4 ? `${n} קומות. לא רע, השמונה מחכות.` : 'גם פיזה התחילה ככה. עוד פעם?', 4.5); }); };
    game(R, {
      cam: { x: 0.35, y: 1.75, z: -2.75, fov: 50 }, look: { x: 0, y: 1.42, z: TZ }, text: 'להניח קומה', sub: 'בדיוק מעל הקודמת · E — לצאת',
      step(dt, G) {
        if (S.cut) { const c = S.cut; c.v += 6 * dt; c.y -= c.v * dt; c.o.position.y = Math.max(TY - 0.3, c.y); c.o.rotation.z += dt * 2.5 * c.s; if (c.y < TY) { h(c.id, true); c.o.rotation.z = 0; S.cut = null; if (c.end) { finish(false); return false; } } return; }
        const i = cur(); if (i >= NB) { S.wait += dt; const o = cube(NB); h('b' + NB, false); o.scale.set(S.w, 1, 1); setAt(o, TX + S.cx, TY + NB * BH + Math.max(0, 0.6 - S.wait * 1.2), TZ); h('hook', true); if (S.wait > 1.1) { S.L.push([S.cx, S.w]); finish(true); return false; } return; }
        const a = 0.62, x = (S.x = Math.sin(G.t * (1.5 + i * 0.16)) * a), o = cube(i), y = TY + i * BH + 0.17; h('b' + i, false); o.scale.set(S.w, 1, 1); setAt(o, TX + x, y, TZ); setAt(R.props.hook, TX + x, y + BH + 0.02, TZ);
      },
      f() {
        if (S.cut) return; const i = cur(); if (i >= NB) return; const px = i ? S.cx : 0, pw = i ? S.w : W0, d = S.x - px, w = i ? pw - Math.abs(d) : W0, o = cube(i);
        if (i && w < 0.07) { S.cut = { o, id: 'b' + i, y: o.position.y, v: 0, s: Math.sign(d), end: true }; R.sfx('whoosh', { volume: 0.5 }); return; }
        const good = i && Math.abs(d) < 0.022; S.cx = !i ? S.x : good ? px : px + d / 2; S.w = good ? pw : w; if (!i) S.cx = clamp(S.x, -0.12, 0.12); o.scale.set(S.w, 1, 1); setAt(o, TX + S.cx, TY + i * BH, TZ); S.L.push([S.cx, S.w]); R.sfx(good ? 'ding' : 'place', { volume: 0.55 }); gameSay(R, `קומה ${Math.min(NB, i + 2)} מתוך ${NB}`, good ? 'מושלם! · E — לצאת' : 'בדיוק מעל הקודמת · E — לצאת');
      },
      end() { h('hook', true); const n = S.L.length; for (let i = n; i <= NB; i++) h('b' + i, true); if (S.cut) S.cut.o.rotation.z = 0; },
    });
  }
}

// ================= עיתון =================
function news(place, L) {
  const paper = place.name.replace(/^(עיתון|השבועון) /, ''), mem = () => { try { return place.ctx.api('city').rooms().mem('upstairs') || {}; } catch { return {}; } };
  const front = (H, dayN, wide) => (g, w, h) => {
    fill(g, w, h, '#f1ebdc'); g.fillStyle = '#1c1a17'; txt(g, paper, w / 2, h * 0.075, h * 0.085, '#1c1a17', 'center', 900, w * 0.86); g.fillRect(w * 0.05, h * 0.125, w * 0.9, 2); txt(g, `יום ${dayN} · גיליון ${1200 + dayN} · מחיר: חיוך`, w / 2, h * 0.148, h * 0.022, '#4a463e', 'center', 500); g.fillRect(w * 0.05, h * 0.168, w * 0.9, 1);
    txt(g, H.h, w / 2, h * 0.225, h * 0.06, '#1c1a17', 'center', 900, w * 0.88); txt(g, H.s, w / 2, h * 0.28, h * 0.028, '#5a4a30', 'center', 600, w * 0.88);
    const x = w * 0.07, y = h * 0.32, W = w * 0.86, Q = h * 0.32; frontPic(g, H.p, x, y, W, Q);
    const cols = wide ? 4 : 3; g.fillStyle = '#6a655a'; for (let c = 0; c < cols; c++) for (let i = 0; i < 15; i++) g.fillRect(w * (0.07 + (c * 0.86) / cols), h * (0.67 + i * 0.019), (w * 0.8) / cols * (i % 5 === 4 ? 0.6 : 1), Math.max(1, h * 0.006));
  };
  const heads = (R) => {
    const money = R.call('economy', 'money') || 0, w = String(R.call('render', 'weather') || ''), rain = /rain|storm|גשם/.test(w), s = (R.call('economy', 'ownedVehicles') || []).length, d = (R.ctx.clock && R.ctx.clock.day) || 1;
    return [
      { h: rain ? 'גשם! המטריות אזלו' : 'שמש! גם היום', s: rain ? 'מוכר המטריות: "חיכיתי לזה כל השנה"' : 'החזאי: "אמרתי לכם, לא הקשבתם"', p: rain ? 'rain' : 'sun' },
      { h: s > 1 ? `לנהג הזה יש ${s} רכבים` : 'נהג אחד, הרבה כביש', s: `מקורות: בארנק שלו ${money > 5000 ? 'לא חסר' : 'יש מקום'}. יוסף: "אין תגובה"`, p: 'car' },
      ...[0, 1].map((k) => DAILY[(d + k * 2) % DAILY.length]),
    ];
  };
  // כותרות היום: שתיים בכל יום, ולכל אחת התמונה שלה
  const DAILY = [
    { h: 'מישהו עלה במעלית וחזר', s: 'כתבנו לענייני גובה מדווח מהחלון', p: 'tower' },
    { h: 'הכבאים כיבו טוסט שרוף', s: 'כולם בסדר. הטוסט פחות', p: 'fire' },
    { h: 'אונייה עגנה ישר בנמל', s: 'הקברניט: "גם אני הופתעתי"', p: 'port' },
    { h: 'מבצע: נעליים שמאליות', s: 'בעל החנות: "הימניות בדרך"', p: 'shop' },
    { h: 'הפקק ברחוב הזה: תעלומה', s: 'הרכב הראשון חיכה לאחרון', p: 'car' },
  ];
  const last = () => mem().front, FRONTS = [{ h: 'היונים דורשות גג', s: 'הצעת פשרה: חצי גג', p: 'bird' }, { h: 'נחנך הגשר. שוב', s: 'הפעם עם סרט ארוך יותר', p: 'tower' }, { h: 'מונית הגיעה בזמן', s: 'הנוסע: "לא הייתי מוכן"', p: 'car' }, DAILY[1], DAILY[2], DAILY[3]];
  return {
    side: 'חדר הדפוס', sstyle: { floor: m('concrete', '#8c9195'), wall: m('brick', '#c9b8a4'), dado: null },
    main(K) {
      for (const [x, z] of [[-4.4, -8.6], [-1.2, -8.6], [-4.4, -5.2], [-1.2, -5.2]]) { const D = K.desk([x, z, PI], { w: 1.7, color: L.wood, chair: L.soft, lamp: true, pc: x < -2 }); K.put([x, z, PI], 0, 0, 0, (g) => { if (x > -2) { g.box(0, 0.76, 0.05, 0.42, 0.13, 0.36, C.dark, { bev: 0.03 }); g.box(0, 0.86, 0.16, 0.4, 0.05, 0.12, C.black); drum(g, 0, 0.93, -0.06, 0.035, 0.46, 'x', C.rubber, C.steel, 10); g.quad([0.13, 0.95, -0.07], [-0.13, 0.95, -0.07], [-0.13, 1.18, -0.12], [0.13, 1.18, -0.12], [0, 0.2, 0.97], fl('#fbfaf4'), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.quad([-0.13, 0.95, -0.07], [0.13, 0.95, -0.07], [0.13, 1.18, -0.12], [-0.13, 1.18, -0.12], [0, 0.2, -0.97], fl('#e9e6da'), [[0, 0], [1, 0], [1, 1], [0, 1]]); } mug(g, 0.55, 0.76, 0.1, L.ac); }); void D; }
      // שולחן העורכים: עמודים פרושים
      K.table([3.7, -6.6, 0], { w: 2.6, d: 1.3, color: L.wood }); for (let i = 0; i < 3; i++) K.sign({ flat: true, x: 2.85 + i * 0.85, z: -6.6 + (i % 2) * 0.12, y: 0.765, w: 0.62, h: 0.86, yaw: (i - 1) * 0.12, key: 'up-fr' + i + paper, px: 256, draw: front(FRONTS[i], 3 + i) });
      // קיר השערים; האחרון — מה שיוסף הדפיס
      K.put(K.wall('w', 5.5, 0.02), 0, 0, 0, (g) => g.box(0, 0.75, 0, 8.6, 2.1, 0.03, m('slats', L.wood), { bottom: true })); const cur = last(); for (let i = 0; i < 6; i++) { const mine = i === 0 && cur; K.sign({ x: -6.84, z: -1.75 - i * 1.42, y: 0.9, w: 1.2, h: 1.7, yaw: PI / 2, px: 300, key: 'up-w' + i + paper + (mine ? cur.h + cur.d : ''), draw: front(mine ? cur : FRONTS[i], mine ? cur.d : 40 + i * 7) }); }
      for (let i = 0; i < 3; i++) K.clock({ x: -0.6 + i * 0.6, z: -0.12, yaw: 0 }, { y: 2.65 }); nameSign(K, place, L); K.plant([6.2, -10.1, 0], { s: 1.4 });
      K.put([5.6, -3.2, -PI / 2], 0.9, 0.5, 1.1, (g) => { for (let i = 0; i < 5; i++) g.box((i % 2) * 0.03, i * 0.2, 0, 0.62, 0.19, 0.42, fl(i % 2 ? '#e9e3d3' : '#f4efe2')); }); K.board(K.wall('e', 9.6, 0.02), { w: 2.0, h: 1.1 }); K.rug(-2.8, -6.9, 6.0, 5.4, { color: L.soft });
    },
    room2(K) {
      // המכונה: גליל נייר ענק, שני גלילי דפוס, מסוע ומגש
      K.put([9.6, -7.0, 0], 2.0, 5.2, 2.0, (g) => { for (const s of [-1, 1]) { g.box(s * 0.95, 0, 0.9, 0.12, 1.7, 3.0, fl('#2f5f7a', { gloss: 0.4 }), { bev: 0.03 }); g.box(s * 0.95, 0.35, -1.7, 0.07, 0.5, 2.2, fl('#2f5f7a')); } drum(g, 0, 0.75, 1.7, 0.62, 1.7, 'x', fl('#f1ebdc'), fl('#c9b48c'), 26); drum(g, 0, 1.3, 0.55, 0.3, 1.74, 'x', C.black, C.steel, 20); drum(g, 0, 0.72, 0.55, 0.26, 1.74, 'x', C.steel, C.dark, 20); drum(g, 0, 1.62, 0.1, 0.14, 1.74, 'x', fl(L.ac), C.steel, 14); g.box(0, 0.78, -1.5, 1.7, 0.05, 2.4, C.rubber, { bottom: true }); g.box(0, 1.72, 0.9, 2.02, 0.1, 1.2, fl('#234a60'), { bottom: true, bev: 0.02 }); for (const s of [-1, 1]) g.box(s * 0.9, 0, -2.4, 0.07, 0.8, 0.07, C.dark); g.box(1.04, 1.1, 0.9, 0.06, 0.34, 0.5, C.dark); g.cyl(1.09, 1.28, 0.8, 0.04, 0.04, 0.03, C.go, 10); });
      K.prop('roll', [9.6, -6.45, 0], (g) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; g.box(0, Math.cos(a) * 0.3 - 0.01, Math.sin(a) * 0.3, 1.5, 0.02, 0.09, fl('#e9e3d3'), { bottom: true }); } }, { y: 1.3 });
      for (let i = 0; i < 5; i++) K.prop('np' + i, [9.6, -8, 0], (g) => { g.box(0, 0, 0, 0.62, 0.012, 0.82, fl('#f1ebdc'), { bottom: true }); g.box(0, 0.0125, 0.3, 0.52, 0.001, 0.1, fl('#1c1a17')); g.box(0, 0.0125, 0.05, 0.5, 0.001, 0.3, fl('#7a8790')); for (let k = 0; k < 4; k++) g.box(0, 0.0125, -0.16 - k * 0.055, 0.5, 0.001, 0.018, fl('#8a857a')); });
      for (const [x, z, n] of [[7.9, -9.9, 6], [11.2, -9.9, 4], [11.2, -2.0, 7]]) K.put([x, z, 0], 0.8, 0.7, n * 0.16, (g) => { for (let i = 0; i < n; i++) { g.box(((i * 7) % 3) * 0.02, i * 0.16, 0, 0.66, 0.15, 0.5, fl('#ece6d6')); g.box(((i * 7) % 3) * 0.02, i * 0.16, 0, 0.04, 0.153, 0.51, fl('#3a6ea8')); } });
      K.put([8.1, -1.6, 0], 1.2, 0.6, 1.1, (g) => { for (let i = 0; i < 4; i++) g.cyl(-0.42 + i * 0.28, 0, 0, 0.12, 0.12, 0.42, fl(['#19a7d8', '#e0357b', '#f5c518', '#17181c'][i], { gloss: 0.4 }), 12); });
    },
    people: [
      { id: 'boss', role: 'elder', v: 3, room: 'main', at: [3.7, -5.3, 0], do: 'point', name: 'העורך, ברוך', title: 'מוחק תארים מיותרים', lines: ['אני צריך כותרת! קצרה, נכונה, ושתיכנס בשורה.', 'קודם בודקים, אחר כך מדפיסים. להפך זה עולה לנו בהתנצלות.', 'פעם הדפסנו עיתון הפוך. מכרנו פי שניים.'] },
      { id: 'w1', role: 'clerk', v: 4, room: 'main', at: [-1.2, -7.75, PI], do: 'talk', name: 'הכתב, עקיבא', lines: ['יש לי סיפור על מעלית. הוא עולה ויורד.'] },
      { id: 'pr', role: 'worker', v: 5, room: 'room2', at: [11.3, -5.6, -PI / 2], name: 'סעדיה הדפס', lines: ['רועש? זה הצליל של חדשות.', 'אל תיגע בדיו. טוב, עכשיו כבר נגעת.'] },
    ],
    actions: [
      { id: 'play', room: 'main', at: [3.7, -7.75], r: 1.6, first: true, text: 'לבחור כותרת למחר', sub: 'ולשלוח לדפוס', run: (R) => { if (R.np) return 'המכונה עובדת. לך לראות!'; R.menu('הכותרת של מחר', heads(R).map((H) => ({ label: H.h, item: { name: H.h, note: H.s, verb: 'להדפיס', art: { draw(c) { const g = c.getContext('2d'); g.fillStyle = '#5a4632'; g.fillRect(0, 0, c.width, c.height); g.translate(c.width * 0.16, c.height * 0.05); front(H, 1)(g, c.width * 0.68, c.height * 1.3); } } }, run: () => { R.np = { t: 0, H, n: 0 }; R.sfx('click'); R.travel({ x: 7.9, z: -5.6, yaw: 0.5 }, 0, 'לחדר הדפוס…'); } }))); } },
      { id: 'type', room: 'main', at: [-1.2, -4.1], r: 1.2, text: 'להקליד במכונת כתיבה', run: (R) => { for (let i = 0; i < 9; i++) R.after(i * 0.11, () => R.sfx('click', { volume: 0.5 })); R.after(1.1, () => { R.sfx('ding'); R.toast(['כתבת: "יוסף היה כאן". העורך מחק את "כאן".', 'כתבת: "אין חדשות". זאת החדשה.', 'כתבת מכתב למערכת. המערכת אישרה קבלה.'][(R.ty = (R.ty ?? -1) + 1) % 3]); }); } },
      { id: 'read', room: 'room2', at: [8.4, -9.0], r: 1.4, text: 'לקרוא את הגיליון האחרון', run: (R) => { const H = R.mem.front || FRONTS[0]; sheet(R, { w: 620, h: 860, draw: front(H, H.d || 41, true) }); } },
    ],
    start(R) { const h = hider(R); for (let i = 0; i < 5; i++) h('np' + i, true); R.np = null; },
    step(R, dt) {
      const N = R.np; if (!N) return; N.t += dt; const h = hider(R); if (N.t < 0.8) return; if (!N.on) { N.on = 1; R.sfx('engine', { volume: 0.2 }); } if (R.props.roll) R.props.roll.rotation.x = -N.t * 7;
      for (let i = 0; i < 5; i++) { const k = (N.t - 1.4 - i * 0.55) / 2.4, o = R.props['np' + i]; if (k > 0 && k < 1) { h('np' + i, false); setAt(o, 9.6, 0.83 + Math.sin(N.t * 30 + i) * 0.004, lerp(-7.6, -9.55, k)); if (!(N.n & (1 << i))) { N.n |= 1 << i; R.sfx('whoosh', { volume: 0.25 }); } } else h('np' + i, true); }
      if (N.t > 5.4) { const d = (R.ctx.clock && R.ctx.clock.day) || 1; R.np = null; R.mem.front = { ...N.H, d }; const p = once(R, 'news' + place.bid, 20); R.sfx('ding'); sheet(R, { w: 620, h: 860, draw: front(N.H, d, true), done: () => R.say('pr', p ? 'חם מהמכונה! העורך שולח ₪20 על הכותרת.' : 'חם מהמכונה! לא לקפל לפני שמתייבש.', 4.5) }); }
    },
  };
}

// ================= סטארט־אפ =================
const BTN = [['up', 0, 0.34, '#2ecc71'], ['right', 0.42, 0, '#e5392c'], ['down', 0, -0.34, '#f5c518'], ['left', -0.42, 0, '#2f8fe0']], SV = { x: 11.62, y: 1.38, z: -5.4 };
function startup(place, L) {
  return {
    side: 'חדר השרתים', sstyle: { floor: m('epoxy', '#4a5561'), wall: m('plaster', '#5d6b7c'), dado: null, ceil: m('panel', '#77828f'), light: 0.75 },
    main(K) {
      for (const [x, z, y] of [[-4.7, -8.4, PI], [-4.7, -5.6, PI], [-1.7, -8.4, PI]]) { K.desk([x, z, y], { w: 1.8, color: '#f0ede4', body: '#cfd6db', chair: L.ac }); K.put([x, z, y], 0, 0, 0, (g) => { mug(g, -0.62, 0.76, -0.15, L.ac); g.box(0.55, 0.76, 0.1, 0.12, 0.12, 0.12, fl(L.soft), { bev: 0.02 }); }); }
      // פופים, שולחן נמוך ושטיח; לוח מחיק ענק
      K.rug(2.6, -7.9, 4.4, 3.8, { color: L.ac }); for (const [x, z, c] of [[1.4, -8.9, L.ac], [3.9, -9.0, L.soft], [4.1, -7.0, '#e8b93a'], [1.3, -7.0, '#7a8fa8']]) K.put([x, z, 0], 0.9, 0.9, 0.45, (g) => { g.ball(0, 0.26, 0, 0.46, 0.28, 0.46, m('fabric', c), 14, 8); g.ball(0, 0.52, 0.2, 0.34, 0.26, 0.22, m('fabric', c), 12, 7); }); K.table([2.65, -7.95, 0], { w: 0.9, round: true, h: 0.4, color: '#f0ede4' });
      K.board(K.wall('w', 5.8, 0.02), { kind: 'white', w: 4.4, h: 1.5, y: 0.95 }); K.sign({ x: -6.82, z: -5.2, y: 1.02, w: 4.2, h: 1.38, yaw: PI / 2, px: 640, key: 'up-wb' + place.look, draw: (g, w, h) => { fill(g, w, h, '#fafbfa'); txt(g, 'התוכנית', w * 0.93, h * 0.14, h * 0.15, L.ac, 'right', 900); ['1. רובוט שמביא קפה', '2. ???', '3. עוד קפה'].forEach((s, i) => txt(g, s, w * 0.93, h * (0.38 + i * 0.2), h * 0.12, '#2a3a5a', 'right', 600)); g.strokeStyle = '#c8442f'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.06, h * 0.85); g.lineTo(w * 0.16, h * 0.6); g.lineTo(w * 0.24, h * 0.7); g.lineTo(w * 0.42, h * 0.15); g.stroke(); g.strokeStyle = '#2a3a5a'; g.beginPath(); g.moveTo(w * 0.05, h * 0.1); g.lineTo(w * 0.05, h * 0.88); g.lineTo(w * 0.45, h * 0.88); g.stroke(); txt(g, 'כוסות ליום', w * 0.25, h * 0.95, h * 0.08, '#2a3a5a'); } });
      // מטבחון, ותחנת הטעינה של קוביקו
      K.kitchen(K.wall('s', 9.6, 0.33), { w: 2.8, color: '#f0ede4', top: L.dark, splash: L.ac }); K.put([-1.0, -1.0, PI], 0, 0, 0, (g) => { g.box(0, 0, 0, 0.8, 0.03, 0.7, C.dark); g.box(0, 0.03, 0.3, 0.6, 0.5, 0.08, fl('#eef2f5'), { bev: 0.03 }); g.box(0, 0.36, 0.255, 0.3, 0.05, 0.01, C.go); });
      K.prop('bot', [-1.0, -1.2, PI], (g) => { const w = fl('#eef2f5', { gloss: 0.6 }), t = fl(L.ac, { gloss: 0.4 }); for (const s of [-1, 1]) drum(g, s * 0.2, 0.09, 0.02, 0.09, 0.07, 'x', C.rubber, C.steel, 12); g.cyl(0, 0.09, 0, 0.2, 0.23, 0.4, w, 18); g.cyl(0, 0.47, 0, 0.235, 0.235, 0.04, t, 18); g.box(0, 0.51, 0, 0.36, 0.02, 0.36, C.steel, { bottom: true }); g.cyl(0, 0.53, 0.12, 0.03, 0.03, 0.2, C.steel, 8); g.box(0, 0.7, 0.1, 0.3, 0.22, 0.2, w, { bev: 0.05, bottom: true }); g.box(0, 0.74, -0.005, 0.24, 0.13, 0.012, C.black, { bottom: true }); for (const s of [-1, 1]) g.cyl(s * 0.055, 0.785, -0.012, 0.022, 0.022, 0.03, fl('#7fe8ff', { glow: 1 }), 10); g.rod([0, 0.92, 0.1], [0, 1.02, 0.1], 0.008, C.steel, 5); g.ball(0, 1.03, 0.1, 0.022, 0.022, 0.022, fl('#ff7a3a', { glow: 0.9 }), 8, 6); });
      K.prop('cup', [-1.0, -1.2, 0], (g) => mug(g, 0, 0, 0, L.ac), { y: 0.53 });
      nameSign(K, place, L, { x: 0.9, w: 3.0 }); K.plant([6.3, -10.2, 0], { s: 1.6, pot: L.ac }); K.plant([-6.3, -10.2, 0], { s: 1.2 });
    },
    room2(K) {
      for (const z of [-9.6, -8.5, -1.7]) K.shelf([11.4, z, -PI / 2], { kind: 'rack', w: 1.0, h: 2.1, d: 0.7 }); for (const z of [-9.6, -8.5, -7.4]) K.shelf([7.6, z, PI / 2], { kind: 'rack', w: 1.0, h: 2.1, d: 0.7 });
      // לוח האיפוס: ארבעה כפתורים ענקיים בצלב כיוונים
      K.put([SV.x + 0.1, SV.z, -PI / 2], 1.9, 0.4, 2.3, (g) => { g.box(0, 0, 0, 1.9, 2.3, 0.4, fl('#2a323c', { gloss: 0.3 }), { bev: 0.03 }); for (const [, u, v, c] of BTN) { disc(g, u, SV.y + v, -0.206, 0.165, 'z', -1, fl('#11161b'), 22); disc(g, u, SV.y + v, -0.212, 0.14, 'z', -1, fl(c, { gloss: 0.5 }), 22); } g.box(0, 2.0, -0.21, 1.3, 0.16, 0.01, fl('#0d2a22', { glow: 0.3 }), { bottom: true }); });
      BTN.forEach(([, u, v, c], i) => K.prop('lit' + i, [SV.x - 0.12, SV.z + u, -PI / 2], (g) => { disc(g, 0, 0, 0, 0.155, 'z', -1, fl(c, { glow: 1 }), 22); disc(g, 0, 0, -0.004, 0.07, 'z', -1, fl('#ffffff', { glow: 1 }), 16); }, { y: SV.y + v }));
      K.tv([9.5, -10.86, PI], { w: 2.6, h: 1.4, y: 1.3, id: 'srv', fps: 2, draw: (g, w, h, t, R) => { const ok = R && did(R, 'srv' + place.bid); fill(g, w, h, ok ? '#062a1a' : '#2a0c0c'); txt(g, ok ? 'הכול עובד' : 'השרת נרדם', w / 2, h * 0.24, h * 0.2, ok ? '#7dffb0' : '#ff9a8a'); for (let i = 0; i < 22; i++) { const v = ok ? 0.3 + 0.3 * Math.abs(Math.sin(t * 2 + i)) : 0.04; g.fillStyle = ok ? '#35d07f' : '#7a2a22'; g.fillRect(w * (0.06 + i * 0.041), h * (0.9 - v * 0.7), w * 0.028, h * v * 0.7); } } });
      K.cooler([11.5, -3.2, -PI / 2]);
    },
    people: [
      { id: 'boss', role: 'tech', v: 6, room: 'main', at: [0.2, -5.6, 2.6], do: 'talk', name: 'נחום המייסד', title: 'ישן מתחת לשולחן, מבחירה', lines: ['קוביקו מביא קפה לבד! ברוב הימים, אפילו לכוס.', 'השרת נרדם שוב. מי שיעיר אותו, מקבל ₪25 וחולצה. החולצות נגמרו.', 'אנחנו עוד רגע מצליחים. כבר שלוש שנים, עוד רגע.'] },
      { id: 'dev', role: 'tech', v: 2, room: 'main', at: [-4.7, -7.6, PI], do: 'type', name: 'איציק המתכנת', lines: ['זה לא באג. זה רובוט עם אופי.'] },
      { id: 'dev2', role: 'tech', v: 4, room: 'main', at: [-1.7, -7.6, PI], do: 'type', extra: true },
    ],
    actions: [
      { id: 'play', room: 'room2', at: [10.3, SV.z], r: 1.5, text: 'להעיר את השרת', sub: 'לחזור על סדר האורות', run: (R) => play(R) },
      { id: 'bot', room: 'main', at: [0.6, -2.6], r: 1.7, text: 'לבקש קפה מקוביקו', when: (R) => !R.bt, run: (R) => { const p = R.pos(); R.bt = { t: 0, x: clamp(p.x, -4, 4), z: clamp(p.z, -4.4, -2.2), n: (R.btN = (R.btN || 0) + 1) }; R.sfx('chirp'); return 'קוביקו: ביפ. הזמנה התקבלה.'; } },
      { id: 'pouf', room: 'main', at: [2.6, -6.6], r: 1.4, text: 'לשקוע בפוף', run: (R) => { R.sit({ x: 4.1, z: -7.0, yaw: -0.6, sit: true }); return 'קל להיכנס. לצאת, זה כבר פרויקט.'; } },
    ],
    start(R) { const h = hider(R); BTN.forEach((_, i) => h('lit' + i, true)); R.bt = null; },
    step(R, dt) {
      const B = R.bt, b = R.props.bot, c = R.props.cup; if (!b) return; const put = (x, z, y) => { b.position.set(x, 0, z); b.rotation.y = -y; c.position.set(x - Math.sin(y) * 0, 0.535, z); }; if (!B) { put(-1, -1.35, PI); return; }
      B.t += dt; const spin = B.n % 3 === 2 ? 1 : 0, home = [-1, -1.35], T = [B.x + 0.75, B.z + 0.2], k1 = clamp(B.t / 2.4), dx = T[0] - home[0], dz = T[1] - home[1], y = Math.atan2(dx, -dz);
      if (B.t < 2.4) { const e = ease(k1); put(home[0] + dx * e, home[1] + dz * e, y + (spin ? Math.sin(B.t * 5) * 1.6 : Math.sin(B.t * 9) * 0.07)); c.position.y = 0.535 + Math.abs(Math.sin(B.t * 16)) * 0.006; if (!B.s) { B.s = 1; R.sfx('reel', { volume: 0.25 }); } }
      else if (B.t < 5) { put(T[0], T[1], y); if (B.s < 2) { B.s = 2; R.sfx('ding'); R.toast(spin ? 'קוביקו הסתובב, התבלבל, והגיש. חצי כוס. החצי השני על הרצפה.' : 'קוביקו: ביפ! קפה שחור, 82 מעלות, בלי לשפוך.', 'info', 4200); } c.visible = B.t < 3.4; c.hidden = !c.visible; }
      else if (B.t < 7.4) { const e = ease((B.t - 5) / 2.4); put(T[0] - dx * e, T[1] - dz * e, y + PI); } else { c.hidden = false; R.bt = null; }
    },
  };
  function play(R) {
    const h = hider(R), S = { seq: [], i: 0, mode: 'show', t: 0, on: -1, off: 0, n: 3 }, add = () => S.seq.push(Math.floor(Math.random() * 4)); for (let i = 0; i < 3; i++) add();
    const light = (i, sec) => { if (S.on >= 0) h('lit' + S.on, true); S.on = i; S.off = sec; if (i >= 0) { h('lit' + i, false); R.sfx('portBeep', { volume: 0.4 }); } };
    game(R, {
      cam: { x: 9.55, y: 1.5, z: SV.z, fov: 46 }, look: { x: SV.x, y: SV.y, z: SV.z }, text: 'להסתכל על האורות', sub: 'ואז לחזור עליהם עם החצים · E — לצאת',
      step(dt) {
        S.t += dt; if (S.on >= 0 && (S.off -= dt) <= 0) light(-1);
        if (S.mode === 'show') { const k = Math.floor((S.t - 0.7) / 0.62); if (k >= 0 && k < S.seq.length && k !== S.k) { S.k = k; light(S.seq[k], 0.4); } if (k >= S.seq.length) { S.mode = 'play'; S.i = 0; gameSay(R, 'עכשיו אתה: ↑ → ↓ ←', `${S.seq.length} אורות · E — לצאת`); } return; }
        if (S.mode === 'won' || S.mode === 'bad') { if (S.t > 1.0) return false; return; }
        const I = R.ctx.input; for (let i = 0; i < 4; i++) if (I.pressed(BTN[i][0])) { I.consume(BTN[i][0]); light(i, 0.25); if (i !== S.seq[S.i]) { S.mode = 'bad'; S.t = 0; R.sfx('clank'); R.alarm(true); R.after(1.4, () => R.alarm(false)); return; } if (++S.i >= S.seq.length) { if (S.seq.length >= 6) { S.mode = 'won'; S.t = 0; return; } add(); S.mode = 'show'; S.t = -0.3; S.k = -1; gameSay(R, 'יפה! עוד אחד', 'להסתכל · E — לצאת'); } return; }
      },
      end() { light(-1); if (S.mode === 'won') { const p = once(R, 'srv' + place.bid, 25); R.redraw('srv'); R.sfx('cheer', { volume: 0.4 }); R.toast(`השרת התעורר! ${p ? 'נחום שולח ₪25.' : 'נחום מריע מהחדר השני.'}`, 'info', 4400); } else if (S.mode === 'bad') R.toast('השרת התהפך לצד השני והמשיך לישון. לנסות שוב?', 'info', 3800); },
    });
  }
}

// ================= ספנות =================
function ship(place, L) {
  const sea = (g, w, h, t, R) => {
    const S = R && R.sea; fill(g, w, h, '#0f3a56'); g.strokeStyle = 'rgba(140,210,240,.14)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = ((i * h) / 8 + (S ? S.t * 26 : t * 5)) % h; g.beginPath(); for (let x = 0; x <= w; x += 24) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 5); g.stroke(); }
    g.fillStyle = '#6a7f5a'; g.fillRect(0, 0, w * 0.06, h); g.fillRect(w * 0.94, 0, w * 0.06, h);
    if (!S) { txt(g, 'לוח הכניסה לנמל', w / 2, h * 0.16, h * 0.11, '#e9f4fa'); [['כוכב הים', 'מחכה בחוץ'], ['אורית הרוח', 'מחכה בחוץ'], ['עוגן 7', 'מחכה בחוץ']].forEach(([a, b], i) => { txt(g, a, w * 0.86, h * (0.36 + i * 0.16), h * 0.085, '#ffffff', 'right'); txt(g, b, w * 0.14, h * (0.36 + i * 0.16), h * 0.07, '#f0b94a', 'left', 600); }); txt(g, 'צריך נתב', w / 2, h * 0.88, h * 0.09, '#7fe0c0'); return; }
    for (const b of S.buoys) { const y = h * 0.78 - (b.d - S.d) * h * 0.16; if (y < -20 || y > h + 20) continue; for (const [x, c] of [[b.x - b.w, '#e5392c'], [b.x + b.w, '#2ecc71']]) { g.fillStyle = c; g.beginPath(); g.arc(w * x, y, h * 0.026, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke(); } }
    { const y = h * 0.78 - (S.end - S.d) * h * 0.16; if (y > -80) { g.fillStyle = '#b9a48c'; g.fillRect(w * 0.06, y - h * 0.1, w * 0.26, h * 0.1); g.fillRect(w * 0.68, y - h * 0.1, w * 0.26, h * 0.1); g.fillStyle = '#f5c518'; g.fillRect(w * 0.32, y - h * 0.02, w * 0.02, h * 0.02); g.fillRect(w * 0.66, y - h * 0.02, w * 0.02, h * 0.02); txt(g, 'הרציף', w / 2, y - h * 0.16, h * 0.07, '#ffe9a8'); } }
    g.save(); g.translate(w * S.x, h * 0.78); g.rotate(S.v * 1.1); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(-h * 0.03, h * 0.09); g.lineTo(-h * 0.09, h * 0.3); g.lineTo(h * 0.09, h * 0.3); g.lineTo(h * 0.03, h * 0.09); g.fill(); g.fillStyle = ['#c8442f', '#2f6f8a', '#3f6b52'][S.n % 3]; g.beginPath(); g.moveTo(0, -h * 0.15); g.quadraticCurveTo(h * 0.055, -h * 0.07, h * 0.045, h * 0.1); g.lineTo(-h * 0.045, h * 0.1); g.quadraticCurveTo(-h * 0.055, -h * 0.07, 0, -h * 0.15); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = ['#f0b94a', '#eef2f5', '#5f8fa8'][(i + S.n) % 3]; g.fillRect(-h * 0.03 + (i % 2) * h * 0.031, -h * 0.06 + Math.floor(i / 2) * h * 0.038, h * 0.028, h * 0.034); } g.fillStyle = '#ffffff'; g.fillRect(-h * 0.035, h * 0.058, h * 0.07, h * 0.03); g.restore();
    txt(g, `אונייה ${S.n + 1} מתוך 3`, w * 0.9, h * 0.07, h * 0.06, '#ffffff', 'right'); if (S.msg) txt(g, S.msg, w / 2, h * 0.4, h * 0.12, S.bad ? '#ff9a8a' : '#8dffc0');
  };
  const SX = -6.82, SZ = -5.4;
  return {
    side: 'חדר הקשר', sstyle: { style: 'wood', floor: m('wood', '#8a5f3c'), wall: m('plaster', '#d9e2e2') },
    main(K) {
      K.tv(K.wall('w', 5.5, 0.04), { w: 4.6, h: 2.1, y: 0.95, id: 'sea', fps: 15, px: 512, draw: sea });
      // ההגה: עמדת הנתב מול המפה
      K.put([-4.0, SZ, -PI / 2], 0.7, 0.6, 1.2, (g) => { g.box(0, 0, 0, 0.5, 0.95, 0.42, vn('#6a4226'), { bev: 0.03 }); g.box(0, 0.95, 0, 0.6, 0.05, 0.5, C.brass, { bev: 0.01 }); g.rod([0, 1.18, 0.1], [0, 1.18, -0.24], 0.03, C.brass, 8); g.box(0, 0.98, 0.08, 0.12, 0.2, 0.12, vn('#6a4226')); });
      K.prop('wheel', [-4.27, SZ, -PI / 2], (g) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, b = ((i + 1) / 24) * 2 * PI; g.rod([Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0], [Math.cos(b) * 0.3, Math.sin(b) * 0.3, 0], 0.024, vn('#8a5a33'), 6); } for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; g.rod([0, 0, 0], [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0], 0.014, i ? vn('#a87546') : C.brass, 6); } g.ball(0, 0, 0, 0.05, 0.05, 0.05, C.brass, 10, 7); }, { y: 1.18 });
      // דגם אונייה בתיבת זכוכית
      K.put([1.2, -6.0, 0], 2.6, 0.9, 1.0, (g) => { g.box(0, 0, 0, 2.6, 0.8, 0.9, vn(L.wood), { bev: 0.02 }); g.box(0, 0.8, 0, 2.5, 0.02, 0.8, fl('#2f7fa8', { gloss: 0.9 })); const hull = fl('#b8342a', { gloss: 0.4 }); g.box(0, 0.86, 0, 1.8, 0.15, 0.34, hull, { bev: 0.02 }); for (const s of [-1, 1]) { g.quad([0.9, 0.86, s * 0.17], [1.18, 0.98, 0], [1.18, 1.04, 0], [0.9, 1.01, s * 0.17], [0.4, 0, s], hull, [[0, 0], [0.3, 0], [0.3, 0.1], [0, 0.1]]); g.quad([1.18, 0.98, 0], [0.9, 0.86, s * 0.17], [0.9, 1.01, s * 0.17], [1.18, 1.04, 0], [0.4, 0, s], hull, [[0, 0], [0.3, 0], [0.3, 0.1], [0, 0.1]]); } g.box(1.0, 1.01, 0, 0.2, 0.01, 0.2, hull); for (let i = 0; i < 9; i++) for (let j = 0; j < 2 + (i % 2); j++) for (const s of [-1, 1]) g.box(-0.42 + i * 0.145, 1.01 + j * 0.075, s * 0.075, 0.135, 0.07, 0.13, fl(['#e8b93a', '#2f8fb8', '#eef2f5', '#3f8a5a', '#d8702c'][(i * 3 + j + (s > 0 ? 1 : 0)) % 5])); g.box(-0.72, 1.01, 0, 0.2, 0.34, 0.3, C.white, { bev: 0.01 }); g.box(-0.618, 1.27, 0, 0.004, 0.04, 0.26, C.black); g.cyl(-0.8, 1.35, 0, 0.04, 0.035, 0.12, fl('#f0b94a'), 10); }); for (const [x, z, w, y] of [[1.2, -6.42, 2.5, 0], [1.2, -5.58, 2.5, 0], [-0.05, -6, 0.84, PI / 2], [2.45, -6, 0.84, PI / 2]]) K.glass(x, 0.82, z, w, 0.68, y);
      for (const [x, z] of [[-3.8, -9.0], [3.6, -9.0]]) K.desk([x, z, PI], { w: 1.8, color: L.wood, chair: L.soft, lamp: true });
      // משקפת פליז על חצובה מול החלון, גלובוס, עוגן
      K.put([0.2, -9.9, 0], 0.7, 0.7, 1.4, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; g.rod([0, 1.15, 0], [Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], 0.018, vn('#8a5a33'), 6); } g.rod([0, 1.3, 0.35], [0, 1.4, -0.3], 0.05, C.brass, 12); g.rod([0, 1.4, -0.3], [0, 1.45, -0.62], 0.065, C.brass, 12); g.cyl(0, 1.12, 0, 0.05, 0.05, 0.1, C.brass, 10); });
      K.put([5.7, -2.4, 0], 0.7, 0.7, 1.2, (g) => { g.rod([0, 0.12, 0], [0, 1.3, 0], 0.045, C.dark, 8); g.rod([-0.34, 1.05, 0], [0.34, 1.05, 0], 0.035, C.dark, 7); for (const s of [-1, 1]) { g.rod([0, 0.12, 0], [s * 0.36, 0.34, 0], 0.045, C.dark, 7); g.rod([s * 0.36, 0.34, 0], [s * 0.44, 0.54, 0], 0.03, C.dark, 6); } g.ball(0, 1.36, 0, 0.09, 0.09, 0.03, C.brass, 12, 8); g.cyl(0, 0, 0, 0.4, 0.36, 0.1, vn('#6a4226'), 16); });
      nameSign(K, place, L); K.plant([6.2, -10.2, 0], { s: 1.4 }); K.rug(1.2, -6, 4.4, 2.8, { color: '#2f5f8a' }); K.sofa([1.2, -2.6, 0], { w: 2.2, color: L.dark });
    },
    room2(K) {
      K.put(K.wall('e', 5.0, 0.35), 3.4, 0.7, 1.6, (g) => { g.box(0, 0, 0, 3.4, 0.76, 0.66, vn('#6a4226'), { bev: 0.015 }); g.box(0, 0.76, 0.16, 3.2, 0.85, 0.3, fl('#39434c', { gloss: 0.3 }), { bev: 0.03 }); for (let i = 0; i < 4; i++) { disc(g, -1.2 + i * 0.8, 1.25, 0.004, 0.17, 'z', -1, fl('#f3e9cf', { glow: 0.35 }), 20); g.rod([-1.2 + i * 0.8, 1.25, -0.005], [-1.2 + i * 0.8 + Math.sin(i * 1.7 - 1) * 0.13, 1.25 + 0.1, -0.005], 0.007, C.stop, 4); for (let k = 0; k < 3; k++) { g.rod([-1.36 + i * 0.8 + k * 0.16, 0.92, 0.01], [-1.36 + i * 0.8 + k * 0.16, 0.92, -0.045], 0.03, C.black, 10); } } g.box(-0.4, 0.76, -0.16, 0.16, 0.05, 0.16, C.dark); g.rod([-0.4, 0.81, -0.16], [-0.4, 1.06, -0.2], 0.012, C.steel, 6); g.ball(-0.4, 1.09, -0.21, 0.045, 0.05, 0.045, C.dark, 10, 7); });
      K.chair([10.35, -5.7, PI / 2], { kind: 'office', color: L.soft }); K.bed([8.2, -9.5, 0], { blanket: '#2f5f8a' });
      // ידית הצופר
      K.put(K.wall('w', 3.0, 0.1), 0.4, 0.2, 2, (g) => { g.box(0, 1.1, 0, 0.36, 0.5, 0.12, C.brass, { bottom: true, bev: 0.02 }); g.box(0, 1.6, 0, 0.08, 1.6, 0.08, C.brass, { bottom: true }); }); K.prop('horn', { ...K.wall('w', 3.0, 0.2) }, (g) => { g.rod([0, 0, 0], [0, 0.3, -0.22], 0.018, C.steel, 6); g.ball(0, 0.32, -0.24, 0.05, 0.05, 0.05, C.stop, 10, 7); }, { y: 1.35 });
      K.sign({ x: 7.14, z: -7.6, y: 1.0, w: 2.2, h: 1.5, yaw: PI / 2, px: 512, key: 'up-chart', draw: (g, w, h) => { fill(g, w, h, '#efe6cf'); g.fillStyle = '#c9b48c'; g.beginPath(); g.moveTo(w, 0); g.lineTo(w * 0.62, 0); g.quadraticCurveTo(w * 0.5, h * 0.3, w * 0.66, h * 0.55); g.quadraticCurveTo(w * 0.55, h * 0.8, w * 0.75, h); g.lineTo(w, h); g.fill(); g.strokeStyle = '#2f6f8a'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * 0.62, h * 0.55, h * (0.2 + i * 0.14), 1.7, 4.6); g.stroke(); } g.setLineDash([10, 8]); g.strokeStyle = '#c8442f'; g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.05, h * 0.12); g.quadraticCurveTo(w * 0.35, h * 0.2, w * 0.6, h * 0.55); g.stroke(); g.setLineDash([]); txt(g, 'הדרך הביתה', w * 0.28, h * 0.88, h * 0.09, '#5a3a22'); } });
    },
    people: [
      { id: 'boss', role: 'elder', v: 6, room: 'main', at: [-3.6, -3.5, -PI / 2 - 0.4], do: 'point', name: 'קברניט משה', title: 'ארבעים שנה בים, שנתיים בקומה', lines: ['שלוש אוניות מחכות בחוץ, והנתב בחופש. קח את ההגה!', 'בין אדום לירוק. זה כל הסוד של הים.', 'מהחלון הזה אני סופר ספינות. להירדם קשה יותר בלי גלים.'] },
      { id: 'clk', role: 'clerk', v: 6, room: 'main', at: [3.6, -8.15, PI], do: 'type', name: 'שמשון מהמשלוחים', lines: ['מכולה אחת הלכה לאיבוד. מצאנו אותה. היא הייתה כחולה, כמו כל האחרות.'] },
      { id: 'rad', role: 'officer', v: 4, room: 'room2', at: [10.9, -3.4, 0.2], name: 'האלחוטן, זכריה', lines: ['כאן מגדל, עבור. …לא אתה. האונייה.', 'הצופר בפינה. פעם אחת, בבקשה. השכנים.'] },
    ],
    actions: [
      { id: 'play', room: 'main', at: [-3.55, SZ], r: 1.35, text: 'לנתב אוניות לנמל', sub: '← → הגה · ₪10 לכל אונייה', run: (R) => play(R) },
      { id: 'scope', room: 'main', at: [0.2, -9.1], r: 1.3, text: 'להביט במשקפת', run: (R) => { R.shot({ x: 0.2, y: 1.6, z: -10.4, fov: 26 }, { x: -2.5, y: 1.35, z: -20 }, 5); } },
      { id: 'horn', room: 'room2', at: [8.1, -3.0], r: 1.4, text: 'למשוך בצופר', run: (R) => { R.hn = 1; R.sfx('shipHorn', { volume: 0.7 }); R.after(2.6, () => R.say('rad', ['עונים לנו! שלוש אוניות ומונית אחת.', 'יפה. עכשיו כל המרינה ערה.', 'אמרתי פעם אחת…'][(R.hN = (R.hN ?? -1) + 1) % 3])); } },
    ],
    start(R) { R.sea = null; R.hn = 0; },
    step(R, dt) { if (R.props.horn) { R.hn = Math.max(0, (R.hn || 0) - dt * 0.7); R.props.horn.rotation.x = 0; R.props.horn.position.y = 1.35 - ease(clamp(R.hn * 2)) * 0.22; } if (R.props.wheel) R.props.wheel.rotation.z = R.sea ? R.sea.v * 5 : R.props.wheel.rotation.z * 0.94; },
  };
  function play(R) {
    const S = (R.sea = { n: 0, ok: 0, d: 0, x: 0.5, v: 0, t: 0, buoys: [], end: 0, msg: '', hold: 0 });
    const lay = () => { S.d = 0; S.x = 0.5; S.v = 0; S.buoys = []; let x = 0.5; for (let i = 0; i < 7 + S.n; i++) { x = clamp(x + (Math.random() - 0.5) * 0.36, 0.24, 0.76); S.buoys.push({ d: 4 + i * 2.7, x, w: 0.13 - S.n * 0.014, ok: 0 }); } S.end = 4 + (7 + S.n) * 2.7 + 1.6; S.msg = ''; S.bad = false; }; lay(); R.sfx('boatHorn', { volume: 0.4 });
    game(R, {
      cam: { x: -2.85, y: 1.95, z: SZ, fov: 58 }, look: { x: SX, y: 1.85, z: SZ }, keys: ['←', '→'], text: 'לעבור בין המצופים', sub: 'E — לצאת',
      step(dt) {
        const I = R.ctx.input; S.t += dt; if (S.hold > 0) { S.hold -= dt; if (S.hold <= 0) { S.n++; if (S.n >= 3) return false; lay(); } return; }
        const u = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0); S.v += (u * 0.42 - S.v) * Math.min(1, dt * 1.8); S.x += S.v * dt; S.d += dt * (2.5 + S.n * 0.35);
        const fail = (t) => { S.msg = t; S.bad = true; S.hold = 1.5; R.sfx('clank'); };
        if (S.x < 0.1 || S.x > 0.9) return fail('עלינו על החוף!'); for (const b of S.buoys) if (!b.ok && S.d >= b.d) { b.ok = 1; if (Math.abs(S.x - b.x) > b.w) return fail('פספסנו מצוף!'); R.sfx('ding', { volume: 0.25 }); }
        if (S.d >= S.end) { if (Math.abs(S.x - 0.5) < 0.17) { S.ok++; S.msg = 'קשורה לרציף!'; S.hold = 1.5; R.sfx('boatHorn', { volume: 0.5 }); } else fail('הרציף הוא באמצע!'); }
      },
      end() { const n = S.ok; R.sea = null; if (S.n < 1 && !n) return; const p = n && once(R, 'ship' + place.bid + n, n * 10); R.say('boss', n === 3 ? `שלוש מתוך שלוש!${p ? ' ₪30, והכובע שלי. הכובע בהשאלה.' : ''}` : n ? `${n} נכנסו.${p ? ` ₪${n * 10} שלך.` : ''} השאר מחכות בסבלנות של אוניות.` : 'הים סולח. האדום משמאל, הירוק מימין.', 5); },
    });
  }
}

// ================= רואי חשבון =================
function accounts(place, L) {
  const code = String(place.floor.floor).repeat(2);
  const receipt = (q, n, show) => (g, w, h) => {
    fill(g, w, h, '#e9e4d6'); q.forEach((r, i) => { const cw = w / 4, x = cw * i + cw * 0.07, W = cw * 0.86; g.save(); g.translate(0, (i % 2) * h * 0.02); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x + 6, h * 0.05 + 6, W, h * 0.86); g.fillStyle = '#fffdf6'; g.fillRect(x, h * 0.05, W, h * 0.86); txt(g, r.t, x + W / 2, h * 0.12, h * 0.055, '#1c1a17', 'center', 800, W * 0.9); r.l.forEach(([a, b], k) => { txt(g, a, x + W * 0.94, h * (0.25 + k * 0.12), h * 0.05, '#4a463e', 'right', 500, W * 0.55); txt(g, '₪' + b, x + W * 0.06, h * (0.25 + k * 0.12), h * 0.055, '#1c1a17', 'left', 700); }); g.fillStyle = '#1c1a17'; g.fillRect(x + W * 0.05, h * 0.64, W * 0.9, 2); txt(g, 'סה״כ', x + W * 0.94, h * 0.71, h * 0.055, '#1c1a17', 'right'); txt(g, '₪' + r.sum, x + W * 0.06, h * 0.71, h * 0.07, show && r.bad ? '#c8442f' : '#1c1a17', 'left', 900); txt(g, 'קבלה ' + 'אבגד'[i], x + W / 2, h * 0.84, h * 0.05, L.ac); g.restore(); });
  };
  const deal = (n) => { const T = ['המכולת', 'המאפייה', 'המוסך', 'הפרחים', 'הדואר', 'הספרים'], I = ['לחם', 'חלב', 'גיר', 'נורה', 'בורג', 'חוט', 'דבק', 'בול', 'עט', 'תפוח'], r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), bad = r(0, 3); return Array.from({ length: 4 }, (_, i) => { const l = Array.from({ length: 3 }, (_, k) => [I[(i * 3 + k + n * 2) % I.length], r(2, 9 + n * 7)]), s = l.reduce((a, q) => a + q[1], 0); return { t: T[(i + n * 2) % T.length], l, sum: i === bad ? s + (r(0, 1) ? 1 : -1) * r(1, 1 + n) : s, bad: i === bad }; }); };
  return {
    side: 'חדר הכספת', sstyle: { floor: m('marble', '#c9c2b2'), wall: m('plaster', '#cfd3cf') },
    main(K) {
      for (const [x, z] of [[-4.4, -8.4], [-0.9, -8.4], [-4.4, -5.0], [3.2, -8.4]]) { K.desk([x, z, PI], { w: 1.8, color: '#6a4226', chair: '#2f4f3f', lamp: true, pc: false }); K.put([x, z, PI], 0, 0, 0, (g) => { g.box(0.05, 0.76, 0.06, 0.24, 0.1, 0.3, fl('#e9e4d6'), { bev: 0.02 }); g.box(0.05, 0.86, 0.1, 0.2, 0.004, 0.16, m('keys', '#c9ced3')); for (let i = 0; i < 5; i++) g.quad([-0.02 + 0.12, 0.88 + i * 0.05, -0.1 - i * 0.012], [-0.02, 0.88 + i * 0.05, -0.1 - i * 0.012], [-0.02, 0.93 + i * 0.05, -0.112 - i * 0.012], [0.1, 0.93 + i * 0.05, -0.112 - i * 0.012], [0, 0.2, 0.9], fl('#fffdf6'), [[0, 0], [1, 0], [1, 1], [0, 1]]); for (let i = 0; i < 7; i++) g.box(-0.6 + (i % 2) * 0.02, 0.79 + i * 0.045, 0.02, 0.24, 0.042, 0.32, fl(['#f4efe2', '#e6dcc4', '#d8b45a'][i % 3])); mug(g, 0.45, 0.76, 0.2, '#2f4f3f'); }); }
      // קיר קלסרים
      K.put(K.wall('w', 5.5, 0.2), 9.2, 0.36, 2.5, (g) => { g.box(0, 0, 0.1, 9.2, 2.6, 0.06, vn('#6a4226')); for (let j = 0; j < 6; j++) { g.box(0, j * 0.43, 0, 9.2, 0.03, 0.34, vn('#6a4226'), { bottom: true }); if (j < 6) for (let i = 0; i < 74; i++) { if ((i * 7 + j * 5) % 11 === 0) continue; const c = ['#2f4f3f', '#7a2a22', '#23405f', '#b08a3a', '#4a3a2a'][(Math.floor(i / 6) + j) % 5]; g.box(-4.5 + i * 0.122, 0.03 + j * 0.43, 0, 0.108, 0.32 + ((i * 3) % 3) * 0.015, 0.24, fl(c)); } } });
      // חשבונייה ענקית, ומכונת המטבעות
      K.put([3.8, -4.6, 0], 2.0, 0.5, 1.5, (g) => { for (const s of [-1, 1]) g.box(s * 0.95, 0, 0, 0.08, 1.55, 0.3, vn('#8a5a33'), { bev: 0.01 }); for (const y of [0.12, 1.47]) g.box(0, y, 0, 1.9, 0.08, 0.12, vn('#8a5a33'), { bottom: true }); for (let r = 0; r < 5; r++) { const y = 0.36 + r * 0.24; g.rod([-0.92, y, 0], [0.92, y, 0], 0.011, C.steel, 6); } });
      for (let r = 0; r < 5; r++) for (const s of [0, 1]) K.prop(`ab${r}${s}`, [3.8, -4.6, 0], (g) => { const c = fl(['#c8442f', '#e8b93a', '#3f8a5a', '#2f6fb3', '#d8702c'][r], { gloss: 0.5 }); for (let i = 0; i < 5; i++) g.ball((s ? 0.88 : -0.88) + (s ? -1 : 1) * i * 0.105, 0, 0, 0.05, 0.09, 0.09, c, 10, 7); }, { y: 0.36 + r * 0.24 });
      K.sofa([0.2, -1.2, 0], { w: 1.8, color: '#7a4a2a' }); nameSign(K, place, L, { x: -3.0, w: 3.4 }); K.plant([6.2, -10.2, 0], { s: 1.4 }); K.rug(-0.9, -6.7, 9, 5.4, { color: '#7a2a22' }); K.sign({ x: 6.86, z: -9.3, y: 1.35, w: 1.1, h: 0.8, yaw: -PI / 2, key: 'up-code' + place.id, px: 256, draw: (g, w, h) => { fill(g, w, h, '#ffe98a'); txt(g, 'קוד הכספת:', w / 2, h * 0.24, h * 0.17, '#3a2a10'); txt(g, 'מספר הקומה,', w / 2, h * 0.52, h * 0.15, '#3a2a10', 'center', 600); txt(g, 'פעמיים. (סודי!)', w / 2, h * 0.76, h * 0.15, '#3a2a10', 'center', 600); } });
    },
    room2(K) {
      // הכספת הגדולה: קיר פלדה, פתח עגול, ומדפים בפנים
      const cx = 9.5, z = -9.2; K.put([cx, z, PI], 3.6, 0.5, 2.9, (g) => { const st = m('metal', '#8f9aa3', { gloss: 0.6 }), n = 28; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, R0 = 0.92, P = (q, r) => { const c = Math.cos(q), s = Math.sin(q); if (r === R0) return [c * r, 1.25 + s * r]; const k = Math.min(1.8 / Math.max(1e-6, Math.abs(c)), (s > 0 ? 1.7 : 1.25) / Math.max(1e-6, Math.abs(s))); return [c * k, 1.25 + s * k]; }, A = P(a, R0), B = P(b, R0), D = P(b, 9), E = P(a, 9); g.quad([A[0], A[1], -0.25], [B[0], B[1], -0.25], [D[0], D[1], -0.25], [E[0], E[1], -0.25], [0, 0, -1], st, [A, B, D, E]); g.quad([B[0], B[1], -0.25], [A[0], A[1], -0.25], [A[0], A[1], 0.3], [B[0], B[1], 0.3], [-Math.cos(a), -Math.sin(a), 0], C.brass, [[0, 0], [0.2, 0], [0.2, 0.5], [0, 0.5]], 0.8); } });
      K.put([cx, z - 0.95, PI], 0, 0, 0, (g) => { g.box(0, 0.4, 0.4, 2.0, 1.75, 0.06, C.dark); for (let j = 0; j < 3; j++) { g.box(0, 0.62 + j * 0.45, 0.05, 1.8, 0.03, 0.6, C.steel, { bottom: true }); for (let i = 0; i < 6; i++) if (j < 2) for (let k = 0; k < 2 + ((i + j) % 3); k++) g.box(-0.62 + i * 0.25, 0.65 + j * 0.45 + k * 0.05, 0.02, 0.2, 0.045, 0.1, C.brass, { bev: 0.008 }); else if (i === 3) { g.cyl(0, 1.55, 0, 0.15, 0.15, 0.16, fl('#c8442f', { gloss: 0.4 }), 18, { top: fl('#d8b45a') }); } } g.box(0, 0.32, 0.05, 1.5, 0.03, 0.9, C.steel); });
      K.prop('vault', [cx - 1.0, z + 0.27, PI], (g) => { const x = -1.0, st = m('metal', '#aab4bb', { gloss: 0.8 }); for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, b = ((i + 1) / 24) * 2 * PI; for (const [z0, r, mt] of [[-0.16, 0.98, st]]) { g.quad([x, 1.25, z0], [x, 1.25, z0], [x + Math.cos(b) * r, 1.25 + Math.sin(b) * r, z0], [x + Math.cos(a) * r, 1.25 + Math.sin(a) * r, z0], [0, 0, -1], mt, [[0, 0], [0, 0], [Math.cos(b), Math.sin(b)], [Math.cos(a), Math.sin(a)]]); g.quad([x, 1.25, z0], [x, 1.25, z0], [x + Math.cos(a) * r, 1.25 + Math.sin(a) * r, z0], [x + Math.cos(b) * r, 1.25 + Math.sin(b) * r, z0], [0, 0, -1], mt, [[0, 0], [0, 0], [Math.cos(a), Math.sin(a)], [Math.cos(b), Math.sin(b)]]); g.quad([x + Math.cos(a) * r, 1.25 + Math.sin(a) * r, z0], [x + Math.cos(b) * r, 1.25 + Math.sin(b) * r, z0], [x + Math.cos(b) * r, 1.25 + Math.sin(b) * r, 0.02], [x + Math.cos(a) * r, 1.25 + Math.sin(a) * r, 0.02], [Math.cos(a), Math.sin(a), 0], C.brass, [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]]); } if (i % 3 === 0) g.ball(x + Math.cos(a) * 0.82, 1.25 + Math.sin(a) * 0.82, -0.17, 0.045, 0.045, 0.02, C.brass, 8, 5); } for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI + 0.3; g.rod([x, 1.25, -0.24], [x + Math.cos(a) * 0.4, 1.25 + Math.sin(a) * 0.4, -0.24], 0.022, C.brass, 7); g.ball(x + Math.cos(a) * 0.4, 1.25 + Math.sin(a) * 0.4, -0.24, 0.045, 0.045, 0.045, C.dark, 8, 6); } g.rod([x, 1.25, -0.14], [x, 1.25, -0.27], 0.07, C.brass, 12); });
      K.table([9.5, -3.6, 0], { w: 1.8, d: 0.9, color: '#6a4226', chairs: 2, chairKind: 'wood' }); K.put([9.5, -3.6, 0], 0, 0, 0, (g) => { for (let i = 0; i < 10; i++) for (let k = 0; k < 2 + ((i * 5) % 7); k++) g.cyl(-0.7 + (i % 5) * 0.16, 0.75 + k * 0.012, -0.15 + Math.floor(i / 5) * 0.2, 0.05, 0.05, 0.011, i % 3 ? C.brass : C.steel, 12); });
    },
    people: [
      { id: 'boss', role: 'clerk', v: 9, room: 'main', at: [0.7, -5.4, 2.7], do: 'talk', name: 'ניר, רואה חשבון', title: 'ישן טוב כשהטור מתאזן', lines: ['חסר לנו שקל. אחד! כל המשרד לא ישן בגללו.', 'אחת הקבלות משקרת. תמצא אותה, ואני מזמין. בסכום סביר.', 'מספרים הם כמו חתולים. צריך לספור אותם בשקט.'] },
      { id: 'w1', role: 'elder', v: 5, room: 'main', at: [-4.4, -7.55, PI], do: 'type', name: 'זלמן מהחשבונאות', lines: ['אני סופר בראש. המחשב בא לבדוק את עצמו.'] },
      { id: 'w2', role: 'clerk', v: 2, room: 'main', at: [3.2, -7.55, PI], do: 'type', extra: true },
    ],
    actions: [
      { id: 'play', room: 'main', at: [-0.9, -7.2], r: 1.5, first: true, text: 'למצוא את הקבלה עם הטעות', sub: 'שלושה סיבובים · ₪8 לכל אחד', run: (R) => { R.ac = { n: 0, ok: 0 }; round(R); } },
      { id: 'abacus', room: 'main', at: [3.8, -5.7], r: 1.4, text: 'להזיז חרוזים בחשבונייה', run: (R) => { R.ab = R.ab || [0, 0, 0, 0, 0]; const i = Math.floor(Math.random() * 5); R.ab[i] = R.ab[i] ? 0 : 1; R.sfx('place', { volume: 0.4 }); return `יצא ${R.ab.reduce((a, b) => a * 2 + b, 0) * 5}. זלמן מהנהן.`; } },
      { id: 'safe', room: 'room2', at: [9.5, -7.4], r: 1.6, text: (R) => (R.vo ? 'לטעום מהקופסה' : 'לפתוח את הכספת'), run: (R) => { if (R.vo) { R.sfx('pop'); return ['עוגיות קינמון. הסוד השמור במשרד.', 'עוד אחת. נרשמה בספרים כ"הוצאות משרד".', 'נשארה אחת. רואה חשבון תמיד יודע כמה נשארו.'][(R.ck = (R.ck ?? -1) + 1) % 3]; } const f = place.floor.floor, L2 = [code, String(f + 1).repeat(2), String(f) + String(f + 2)].sort(); R.menu('הקוד של הכספת', L2.map((c) => ({ label: c, item: { name: c, note: 'הקוד כתוב על פתק, ליד החלון', verb: 'לסובב', art: button(c, '#8f9aa3') }, run: () => { if (c !== code) { R.sfx('clank'); return 'קליק… ולא. הפתק הצהוב ליד החלון אולי יעזור.'; } R.sfx('ratchet'); R.vo = 0.01; R.after(1.6, () => { R.sfx('ding'); R.toast('בפנים: מטילי נייר זהב, וקופסת עוגיות.', 'info', 4200); }); } }))); } },
    ],
    start(R) { R.vo = 0; R.ab = [0, 0, 0, 0, 0]; R.ac = null; },
    step(R, dt) { if (R.vo) R.vo = Math.min(1, R.vo + dt * 0.45); const v = R.props.vault; if (v) v.rotation.y = -PI + ease(R.vo || 0) * 1.9; for (let r = 0; r < 5; r++) for (const s of [0, 1]) { const o = R.props[`ab${r}${s}`]; if (o) { const to = 3.8 + (R.ab && R.ab[r] ? (s ? -0.72 : 0) : s ? 0 : 0.72); o.position.x += (to - o.position.x) * Math.min(1, dt * 9); } } },
  };
  function round(R) {
    const A = R.ac, q = deal(A.n), S = sheet(R, { w: 1080, h: 520, title: `סיבוב ${A.n + 1} מתוך 3: איזו קבלה טועה?`, draw: receipt(q, A.n), options: q.map((r, i) => ({ label: 'קבלה ' + 'אבגד'[i], item: { name: `קבלה ${'אבגד'[i]} — ${r.t}`, note: r.l.map((x) => '₪' + x[1]).join(' + ') + ' = ₪' + r.sum, verb: 'זאת!', art: button('אבגד'[i], L.ac) }, run: () => { S.close(true); if (r.bad) { A.ok++; R.sfx('coin'); } else R.sfx('clank'); const t = q.find((z) => z.bad), sum = t.l.reduce((a, z) => a + z[1], 0); A.n++; const more = A.n < 3; R.toast(r.bad ? `נכון! זה ₪${sum}, לא ₪${t.sum}.` : `הטעות הייתה בקבלה ${'אבגד'[q.indexOf(t)]}: ₪${sum}, לא ₪${t.sum}.`, 'info', 3000); R.after(more ? 1.5 : 1.8, () => { if (R.ac !== A) return; if (more) round(R); else { R.ac = null; const p = A.ok && once(R, 'acc' + place.bid + A.ok, A.ok * 8); R.say('boss', A.ok === 3 ? `שלוש משלוש! השקל נמצא.${p ? ' ₪24 שלך.' : ''}` : A.ok ? `${A.ok} מתוך 3.${p ? ` ₪${A.ok * 8} שלך.` : ''} הלילה אני ישן חצי לילה.` : 'השקל עדיין שם בחוץ. לבד. בקור.', 5); } }); } })) });
  }
}

// ================= אולפן הקלטות =================
const TRK = [['תוף', 'step', '#c8442f', 1], ['פח', 'clank', '#e8b93a', 0.35], ['פעמון', 'ding', '#3f8fc8', 0.4], ['ציפור', 'chirp', '#4fa860', 0.5]];
function studio(place, L) {
  const grid = (g, w, h, t, R) => {
    const S = R && R.bt; fill(g, w, h, '#12161c'); const x0 = w * 0.05, W = w * 0.75, cw = W / 8, ch = h * 0.17; txt(g, S && S.rec ? '● מקליטים' : 'המקצב', w * 0.9, h * 0.1, h * 0.09, S && S.rec ? '#ff5a4a' : '#ffffff', 'center', 800, w * 0.18);
    for (let r = 0; r < 4; r++) { const y = h * (0.14 + r * 0.205); txt(g, TRK[r][0], w * 0.9, y + ch / 2, h * 0.085, TRK[r][2]); for (let c = 0; c < 8; c++) { const on = S && S.g[r][c], now = S && S.on && S.c === c; g.fillStyle = on ? TRK[r][2] : c % 4 ? '#262d36' : '#323b46'; g.globalAlpha = on && !now ? 0.75 : 1; g.beginPath(); g.roundRect(x0 + c * cw + 4, y, cw - 8, ch, 8); g.fill(); g.globalAlpha = 1; if (now) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x0 + c * cw + 4, y, cw - 8, ch); } if (S && S.on && S.cr === r && S.cc === c) { g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(x0 + c * cw + 3, y - 1, cw - 6, ch + 2); } } }
  };
  const def = () => { const s = R4(place.bid); return [[1, 0, 0, 0, 1, 0, 0, 0], [0, 0, 1, 0, 0, 0, 1, s % 2], [0, 0, 0, s % 3 ? 0 : 1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]]; }, R4 = (n) => (n * 37) % 97, CX = -1.6, CZ = -7.4;
  return {
    side: 'תא ההקלטה', sstyle: { floor: m('carpet', '#5a4636'), wall: m('acoustic', '#6a5a4c'), dado: null, base: null, ceil: m('acoustic', '#8a7a68') }, glassy: true,
    main(K) {
      // הקונסולה: משטח משופע, פיידרים, ארבעה פדים
      K.put([CX, CZ, PI], 4.4, 1.1, 1.0, (g) => { g.box(0, 0, 0.1, 4.4, 0.72, 0.8, vn('#5a3a22'), { bev: 0.02 }); const T = (u, v) => [u, 0.98 - v * 0.24, 0.5 - v * 0.95]; g.quad(T(2.2, 1), T(-2.2, 1), T(-2.2, 0), T(2.2, 0), [0, 0.96, -0.25], fl('#1c2127', { gloss: 0.3 }), [[0, 0], [4.4, 0], [4.4, 1], [0, 1]]); for (const s of [-1, 1]) g.box(s * 2.22, 0.5, 0.03, 0.08, 0.5, 1.0, vn('#8a5a33'), { bev: 0.02 }); for (let i = 0; i < 16; i++) { const u = -2.0 + i * 0.105 + (i > 7 ? 2.36 : 0), p = T(u, 0.62); g.box(u, p[1], p[2], 0.018, 0.01, 0.36, C.black); const q = T(u, 0.45 + ((i * 7) % 5) * 0.08); g.box(u, q[1], q[2], 0.05, 0.035, 0.05, i % 4 ? C.steel : fl(L.ac)); const k = T(u, 0.16); g.cyl(u, k[1], k[2], 0.022, 0.018, 0.035, fl(['#c8442f', '#e8b93a', '#3f8fc8'][i % 3]), 8); } for (let i = 0; i < 4; i++) { const u = -0.6 + i * 0.4, p = T(u, 0.6); g.box(u, p[1] - 0.01, p[2], 0.33, 0.045, 0.33, fl('#39434c'), { bev: 0.02 }); } });
      for (let i = 0; i < 4; i++) K.prop('pad' + i, [CX, CZ, PI], (g) => g.box(-0.6 + i * 0.4, 0.98 - 0.6 * 0.24 + 0.036, 0.5 - 0.6 * 0.95, 0.27, 0.014, 0.27, fl(TRK[i][2], { glow: 1 }), { bev: 0.005 }));
      K.tv([CX, -10.0, PI], { w: 3.0, h: 1.25, y: 1.12, id: 'beat', fps: 12, px: 512, draw: grid }); K.put([CX, -10.08, PI], 3.4, 0.4, 1.0, (g) => { g.box(0, 0, 0, 3.4, 1.05, 0.36, vn('#5a3a22'), { bev: 0.02 }); for (const s of [-1, 1]) { g.box(s * 2.15, 0, 0, 0.62, 1.75, 0.5, vn('#2a211a'), { bev: 0.03 }); disc(g, s * 2.15, 0.62, -0.256, 0.23, 'z', -1, C.black, 22); disc(g, s * 2.15, 0.62, -0.262, 0.09, 'z', -1, C.steel, 14); disc(g, s * 2.15, 1.22, -0.256, 0.13, 'z', -1, C.black, 18); disc(g, s * 2.15, 1.22, -0.262, 0.05, 'z', -1, C.steel, 12); } });
      K.chair([CX, -6.2, 0], { kind: 'office', color: L.ac }); K.sofa([-4.9, -2.2, PI], { w: 2.2, color: L.soft, tex: 'fabric' }); K.table([-4.9, -3.6, 0], { w: 1.0, d: 0.6, h: 0.42, color: '#5a3a22' });
      // קיר תקליטים וכינורות
      for (let i = 0; i < 6; i++) K.put(K.wall('w', 5.6 + (i % 3) * 1.15, 0.03), 0, 0, 0, (g) => { const y = 1.15 + Math.floor(i / 3) * 0.95; g.box(0, y - 0.38, 0.0, 0.84, 0.84, 0.03, vn('#f4f2ea'), { bottom: true }); disc(g, 0, y + 0.04, -0.03, 0.36, 'z', -1, fl('#16181c', { gloss: 0.8 }), 28); disc(g, 0, y + 0.04, -0.034, 0.12, 'z', -1, fl([L.ac, '#e8b93a', '#3f8fc8'][i % 3]), 18); });
      K.put([5.6, -9.4, -0.5], 0.7, 0.5, 1.1, (g) => { const w = vn('#a8622c', { gloss: 0.7 }); g.ball(0, 0.42, 0, 0.26, 0.3, 0.1, w, 16, 9); g.ball(0, 0.8, 0, 0.2, 0.22, 0.09, w, 16, 9); g.box(0, 0.92, -0.02, 0.055, 0.62, 0.04, C.dark); g.ball(0, 1.56, 0, 0.05, 0.07, 0.04, w, 8, 6); disc(g, 0, 0.62, -0.1, 0.06, 'z', -1, C.black, 14); for (const s of [-0.014, 0.014]) g.rod([s, 0.3, -0.115], [s, 1.5, -0.05], 0.003, C.steel, 3); });
      nameSign(K, place, L); K.plant([6.2, -1.0, 0], { s: 1.2 }); K.rug(CX, -6.8, 5.4, 3.0, { color: L.ac });
    },
    room2(K) {
      // גלי ספוג על הקירות, מיקרופון, תוף מרים ושטיח
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) K.put(K.wall('e', 1.4 + i * 1.75, 0.05), 0, 0, 0, (g) => { for (let k = 0; k < 4; k++) g.box(-0.6 + k * 0.4, 0.6 + j * 1.25, 0, 0.32, 1.1, 0.12, m('acoustic', (i + j) % 2 ? L.ac : '#8a7a68'), { bev: 0.05, bottom: true }); });
      K.put([9.3, -6.6, 0], 0.4, 0.4, 1.5, (g) => { g.cyl(0, 0, 0, 0.2, 0.18, 0.03, C.dark, 14); g.rod([0, 0.03, 0], [0, 1.45, 0], 0.014, C.steel, 6); g.rod([0, 1.45, 0], [0.12, 1.55, -0.05], 0.014, C.steel, 6); g.ball(0.16, 1.58, -0.06, 0.05, 0.08, 0.05, C.steel, 10, 8); disc(g, 0.16, 1.58, 0.1, 0.1, 'z', 1, C.black, 16); });
      K.put([10.7, -9.3, 0], 1.0, 0.9, 0.9, (g) => { drum(g, 0, 0.36, 0, 0.36, 0.42, 'z', fl(L.ac, { gloss: 0.5 }), fl('#f4f2ea'), 24); g.cyl(-0.42, 0.5, -0.2, 0.17, 0.17, 0.16, fl(L.ac, { gloss: 0.5 }), 18, { top: fl('#f4f2ea') }); g.cyl(0.42, 0.45, -0.2, 0.2, 0.2, 0.2, fl(L.ac, { gloss: 0.5 }), 18, { top: fl('#f4f2ea') }); for (const s of [-1, 1]) { g.rod([s * 0.6, 0, 0.1], [s * 0.6, 1.1, 0.1], 0.011, C.steel, 5); g.cyl(s * 0.6, 1.1, 0.1, 0.24, 0.02, 0.03, C.brass, 20); } });
      K.chair([8.0, -9.2, 0.3], { kind: 'stool', color: L.ac }); K.rug(9.5, -6.9, 3.2, 4.2, { color: '#7a2a22' }); K.sign({ x: 9.5, z: -0.13, y: 2.25, w: 1.6, h: 0.4, yaw: 0, text: 'שקט, מקליטים', bg: '#7a1c14', fg: '#ffffff', glow: 0.7 });
    },
    people: [
      { id: 'boss', role: 'tech', v: 8, room: 'main', at: [0.9, -5.2, 2.6], do: 'talk', name: 'שרוליק הטכנאי', title: 'שומע נמלים', lines: ['יש לנו נגן בלי מקצב. תרכיב אחד, ואני מקליט.', 'חצים לזוז, F להדליק משבצת. כמו לסדר ביצים בתבנית.', 'שקט זה הצליל הכי יקר כאן.'] },
      { id: 'cl', role: 'visitor', v: 11, room: 'room2', at: [9.0, -7.5, PI - 0.5], do: 'talk', name: 'עמירם הנגן', lines: ['אני מוכן מהבוקר. הבוקר היה אתמול.', 'תן לי מקצב, ואני נותן לך ניגון.'] },
      { id: 'wt', role: 'boy', v: 2, room: 'main', at: [-4.6, -3.0, PI], extra: true, name: 'הבן של שרוליק', lines: ['אבא אמר לא לגעת. נגעתי רק בקטנה.'] },
    ],
    actions: [
      { id: 'play', room: 'main', at: [CX, -5.9], r: 1.6, first: true, text: 'להרכיב מקצב', sub: 'חצים ו-F', run: (R) => play(R) },
      { id: 'mic', room: 'room2', at: [9.3, -5.6], r: 1.4, text: 'לדבר למיקרופון', run: (R) => { R.sfx('tuning', { volume: 0.3 }); return ['"אחת, שתיים, בדיקה." שרוליק: "שמעתי את האחת."', '"שלום לכל המאזינים." יש מאזין אחד. הוא הבן של שרוליק.', 'השתעלת. זה הטייק הכי טוב היום.'][(R.mc = (R.mc ?? -1) + 1) % 3]; } },
      { id: 'rest', room: 'main', at: [-3.7, -3.6], r: 1.3, text: 'לשבת להקשיב', run: (R) => { R.sit({ x: -4.9, z: -2.25, yaw: 0, sit: true }); } },
    ],
    start(R) { const h = hider(R), S = (R.bt = { g: (R.mem.beat || def()).map((r) => r.slice()), c: 0, t: 0, on: false, cr: 0, cc: 0, rec: 0 }); void S; for (let i = 0; i < 4; i++) h('pad' + i, true); },
    step(R, dt) {
      const S = R.bt; if (!S || !(S.on || S.rec)) return; S.t += dt; if (S.pd) { S.pd -= dt; if (S.pd <= 0) { S.pd = 0; const h = hider(R); for (let i = 0; i < 4; i++) h('pad' + i, true); } }
      const c = Math.floor(S.t / 0.21); if (c === S.k) return; S.k = c; S.c = c % 8; const h = hider(R); for (let r = 0; r < 4; r++) if (S.g[r][S.c]) { h('pad' + r, false); S.pd = 0.13; R.sfx(TRK[r][1], { volume: TRK[r][3] }); }
      if (S.rec && c >= 32) { S.rec = 0; S.on = false; const n = S.g.flat().filter(Boolean).length, p = n > 5 && once(R, 'beat' + place.bid, 22); R.sfx('cheer', { volume: 0.4 }); R.say('boss', p ? 'יש! נכנס לתקליט. ₪22, והשם שלך בקטן מאחור.' : n > 5 ? 'עוד להיט. איפה היית עד היום?' : 'יפה, אבל קצת ריק. אולי עוד ציפור?', 4.6); }
    },
  };
  function play(R) {
    const S = R.bt; if (S.rec) return; S.on = true; S.t = 0; S.k = -1;
    game(R, {
      cam: { x: CX, y: 1.85, z: -6.7, fov: 54 }, look: { x: CX, y: 1.52, z: -10 }, text: 'להדליק או לכבות משבצת', sub: 'חצים לזוז · E — לסיים ולהקליט',
      step() { const I = R.ctx.input; for (const [k, a, b] of [['left', 0, -1], ['right', 0, 1], ['up', -1, 0], ['down', 1, 0]]) if (I.pressed(k)) { I.consume(k); S.cr = (S.cr + a + 4) % 4; S.cc = (S.cc + b + 8) % 8; } },
      f() { S.g[S.cr][S.cc] = S.g[S.cr][S.cc] ? 0 : 1; }, end() { R.mem.beat = S.g.map((r) => r.slice()); S.rec = 1; S.t = 0; S.k = -1; R.say('boss', 'מקליטים! שקט… חוץ מהרעש.', 2.4); },
    });
  }
}

const KIND = { arch, news, startup, ship, accounts, studio };
export default (place) => {
  const L = LOOK[place.look], T = KIND[place.floor.kind](place, L), glassy = [{ side: 'e', a: 0.8, b: 6.6, y0: 0.9, y1: 2.6 }], ss = T.sstyle || {};
  return {
    id: place.id, style: 'office', storeys: [{ id: 'up', y: 0, h: 3.4, horizon: 0.25, rooms: [
      { id: 'main', name: place.name, r: [-7, -11, 7, 0], floor: m(...L.floor), wall: m('plaster', L.wall), base: vn(L.wood), windows: wall3(14), frameDark: true, glass: glassy, lamps: [[-4.6, -3], [0, -3], [4.4, -2.6], [-4.6, -7.4], [0, -7.6], [4.4, -7.4]].map(([x, z]) => pend(x, z, 2.75)) },
      { id: 'room2', name: T.side, r: [7, -11, 12, 0], wall: m('plaster', L.wall), floor: m(...L.floor), ...ss, windows: T.glassy ? [] : [{ side: 'n', a: 0.5, b: 4.5, y0: 0.6, y1: 2.8 }], frameDark: true },
    ], doors: [{ at: [7, -2.4], w: 1.2, h: 2.2, kind: 'swing', sign: T.side, color: L.wood, signBg: L.dark }] }],
    furnish: { main(K) { lift(K, 's', 2.6); T.main(K); if (place.floor.kind !== 'startup') coats(K, 's', 11.6, L.wood); K.cooler([6.7, -4.6, -PI / 2]); }, room2: T.room2 },
    people: T.people, actions: [liftAct(place, 'main', [4.4, -1.0]), ...T.actions],
    start(R) { R._game = null; if (T.start) T.start(R); }, step(R, dt) { if (T.step) T.step(R, dt); if (gameStep(R, dt)) return; sheetStep(R, !!R.api('city').rooms().menu()); },
    stop(R) { if (R._sheet) R._sheet.close(true); dropGame(R); },
    ambience: [{ id: 'crowd', volume: 0.03 }],
  };
};
