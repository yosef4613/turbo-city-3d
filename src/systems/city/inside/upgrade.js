// שדרוג של עסק, כך שרואים (r5-biz-inside). רמה 0 — החנות כמו שקונים אותה · 1 — אחרי שיפוץ: החנות גדלה, רצפה חדשה, פס אור מתחת לתקרה, עציצים, מדף מבצעים
// ועובד שמסדר סחורה · 2 — יוקרה: עוד הגדלה, רצפת אבן מבריקה עם פס פליז ושטיח כניסה, תקרה מונמכת עם אור נסתר, נברשות, ויטרינת "הבלעדיים", פינת המתנה ועוד עובד.
// חל על כל חדר ב-rooms/ בלי לגעת בו: levelDef משנה את המעטפת (והחדר, שבנוי לפי K.W / K.D, מוסיף לבד מדפים), ו-extras מוסיף רהיטים רק במקום פנוי.
// חדר שרוצה משהו משלו: ‎upgrade(K, o, level)‎ בהגדרת החדר; ‎upgradeDef: {1: {…}, 2: {…}}‎ — צבעים ומידות; ‎extras: false‎ — בלי הכללי; ‎chandelier: false‎ — בלי נברשות (מסתירות שלט).
import { showcase } from './rooms/shapes_show.js';
import { S } from './material.js';
import { shade, mixc } from './geom.js';

const BR = '#c79a45', INK = '#1d2126';
// לכל חדר: הרצפה והקירות אחרי שיפוץ ובשדרוג היוקרה. מה שלא כתוב — נגזר מהצבעים של החדר
const LOOK = {
  bakery: { 1: { floor: ['#e6d2ae', S.checker, 6], wall: '#fbeccd' }, 2: { floor: ['#c98a5a', S.checker, 7], wall: '#f7e6c6', back: '#7a3a22', runner: '#5b2f1a' } },
  grocery: { 1: { floor: ['#e8dcc0', S.stone, 6], wall: '#fff3cf' }, 2: { floor: ['#b9b09a', S.stone, 10], runner: '#234a37', wall: '#f6ecd2', back: '#2f5a42', wains: { h: 1.0, c: '#274d39', k: S.gloss } } },
  fish: { 1: { floor: ['#c5dbe2', S.stone, 6] }, 2: { floor: ['#7fa3b5', S.stone, 8], runner: '#123a5c', back: '#123a5c', wains: { h: 1.1, c: '#123a5c', k: S.gloss } } },
  cafe: { 1: { floor: ['#a8703f', S.parquet], wall: '#f2e2c6', wallK: S.plaster }, 2: { floor: ['#a06a40', S.parquet], runner: '#7a3a1e', wall: '#3a6354', wallK: S.plaster, back: '#5b3420', ceil: '#2f2a26' } },
  restaurant: { 1: { floor: ['#94603a', S.parquet], wall: '#d9a47c' }, 2: { floor: ['#a8896a', S.checker, 8], wall: '#7a352a', back: '#efe6d2', wains: { h: 1.05, c: '#3a2014' }, ceil: '#efe2c4' } },
  icecream: { 1: { floor: ['#ffe6de', S.checker, 5], wall: '#ffd3df' }, 2: { floor: ['#f7c3cf', S.checker, 8], runner: '#2f9a80', wall: '#ffb7cb', back: '#f7fffb', wains: { h: 1.0, c: '#5fc3a6', k: S.gloss } } },
  cellar: { 1: { floor: ['#a08a6c', S.stone, 6] }, 2: { floor: ['#5b4734', S.stone, 9], wall: '#8c6f50', ceil: '#4c3a2a' } },
  books: { 1: { floor: ['#a5703f', S.parquet], wall: '#37584a' }, 2: { floor: ['#6b4024', S.parquet], runner: '#5a1a22', wall: '#1f3a48', back: '#1f3a48', wains: { h: 1.0, c: '#4a2816' }, ceil: '#f2e6cb' } },
  phones: { 1: { floor: ['#dbe2ea', S.stone, 8], wall: '#3563a8' }, 2: { floor: ['#8d99a8', S.stone, 12], runner: '#0f2a5a', wall: '#14233f', back: '#0e1a30', ceil: '#1a2742' } },
  optics: { 1: { floor: ['#dcc6a0', S.parquet] }, 2: { floor: ['#c4a578', S.parquet], runner: '#0f3b56', wall: '#f7f5ee', back: '#0f3b56' } },
  shoes: { 1: { floor: ['#a57a52', S.parquet], wall: '#e6dac6' }, 2: { floor: ['#a89a88', S.stone, 10], runner: '#8a3f12', wall: '#3a3f46', back: '#a34d12', ceil: '#f4eee2' } },
  clothes: { 1: { floor: ['#b98a55', S.parquet], wall: '#f3ecdd' }, 2: { floor: ['#8a6242', S.parquet], runner: '#1b2942', wall: '#24344f', back: '#1b2942', ceil: '#f6f1e6' } },
  flowers: { 1: { floor: ['#d9a277', S.tile, 30] }, 2: { floor: ['#b7ad94', S.stone, 9], runner: '#2f5a38', back: '#3f6f48', wall: '#f7f0dd' } },
  fishing: { 1: { floor: ['#b39a78', S.parquet] }, 2: { floor: ['#7a5636', S.parquet], runner: '#123a4a', wall: '#2a5d70', back: '#163a4a' } },
  tools: { 1: { floor: ['#b9bcbc', S.concrete], wall: '#b9c6ce' }, 2: { floor: ['#7d8488', S.stone, 8], runner: '#22282d', wall: '#46535d', back: '#2a333b', wains: { h: 0.9, c: '#f2b01e', k: S.gloss } } },
  pharmacy: { 1: { floor: ['#eef3ec', S.stone, 6] }, 2: { floor: ['#86a892', S.stone, 10], runner: '#1c6b4a', back: '#1c6b4a', wains: { h: 1.0, c: '#1c6b4a', k: S.gloss } } },
  toys: { 1: { floor: ['#f2d59c', S.parquet] }, 2: { floor: ['#ffd98a', S.checker, 9], runner: '#d23a34', wall: '#8fd6ff', back: '#5fbcf2' } },
  judaica: { 1: { floor: ['#c2a273', S.stone, 6] }, 2: { floor: ['#bba277', S.stone, 10], runner: '#1f3558', wall: '#f3e6c8', back: '#1f3558', backK: S.plaster } },
  bank: { 1: { floor: ['#ddd2be', S.stone, 10] }, 2: { floor: ['#b7a98e', S.stone, 12], runner: '#142f58', wains: { h: 1.2, c: '#142f58', k: S.marble } } },
  post: { 1: { floor: ['#e2dfd7', S.stone, 6] }, 2: { floor: ['#b5aea2', S.stone, 10], back: '#8f1414' } },
  barber: { 1: { floor: ['#f4efe4', S.checker, 6], wall: '#4a98a2' }, 2: { floor: ['#d9cdb8', S.checker, 9], runner: '#4a2014', wall: '#2f5a62', back: '#22444a', wains: { h: 1.1, c: '#4a2014' } } },
  garage: { 1: { floor: ['#a7acad', S.concrete], wall: '#e2dccf' }, 2: { floor: ['#7d8386', S.stone, 10], runner: '#2a2e33', wall: '#e9e4d8', wains: { h: 1.25, c: '#e07b1f', k: S.gloss } } },
  hotel: { 1: { floor: ['#eadcc4', S.stone, 14] }, 2: { floor: ['#c2ab84', S.stone, 14], runner: '#5a1a22', wall: '#f1e2c4', wains: { h: 1.3, c: '#5a2f1a' } } },
  taxi: { 1: { floor: ['#868a8e', S.stone, 8], wall: '#6d737c' }, 2: { floor: ['#8b8f94', S.stone, 10], runner: '#17181b', wall: '#3a3f47', back: '#22262c' } },
};
const OWN_RUG = new Set(['bank', 'judaica', 'hotel', 'seahotel', 'hats', 'taxi', 'clothes', 'books', 'kiosk', 'supermarket', 'lakecafe']); // יש בהם כבר שטיח בכניסה
const GROW = [0, 1.1, 2.0], cache = new Map();

/** הגדרת החדר ברמה: מידות וצבעים. המקור לא משתנה */
export function levelDef(def, level) {
  level = Math.max(0, Math.min(2, level | 0)); if (!level) return def;
  const k = def.id + ':' + level + (def.skin || ''); if (cache.has(k)) return cache.get(k);
  const g = def.grow === 0 ? 0 : GROW[level], L = { ...((LOOK[def.id] || {})[level] || {}), ...((def.upgradeDef || {})[level] || {}) };
  const d = { ...def, D: def.D + g, H: def.H + (def.H < 4 ? 0.15 * level : 0), trim: level > 1 ? BR : def.trim, ...L, level };
  cache.set(k, d); return d;
}

const hit = (K, x0, z0, x1, z1, m = 0) => { const a = K.geo.pt(x0, z0), b = K.geo.pt(x1, z1), X0 = Math.min(a[0], b[0]) - m, X1 = Math.max(a[0], b[0]) + m, Z0 = Math.min(a[1], b[1]) - m, Z1 = Math.max(a[1], b[1]) + m; return K.boxes.some((q) => q.x - q.hw < X1 && q.x + q.hw > X0 && q.z - q.hd < Z1 && q.z + q.hd > Z0); };
/** פנוי: אין רהיט, לא על הדרך מהדלת, ולא על אדם או נקודת שירות */
const free = (K, x0, z0, x1, z1, def, lane = false) => {
  const w = K.W / 2, dx = def.doorX || 0; if (x0 < -w + 0.05 || x1 > w - 0.05 || z0 < 0.35 || z1 > K.D - 0.05) return false;
  if (x0 < dx + 0.95 && x1 > dx - 0.95 && z0 < (lane ? K.D : 2.6)) return false;
  if (hit(K, x0, z0, x1, z1, 0.02)) return false;
  for (const s of K.spots) { const a = K.geo.pt((x0 + x1) / 2, (z0 + z1) / 2); if (Math.abs(s.x - a[0]) < (x1 - x0) / 2 + 0.32 && Math.abs(s.z - a[1]) < (z1 - z0) / 2 + 0.32) return false; }
  return true;
};
/** מחפש מקום פנוי של w×d לאורך הקירות ובאמצע; near — העדפה (z). מחזיר {x, z, side} */
function place(K, w, d, def, o = {}) {
  const W = K.W / 2, L = [];
  for (const side of o.sides || ['l', 'r', 'm']) for (let z = 0.5 + w / 2; z < K.D - w / 2; z += 0.2) {
    if (side === 'm') { for (let x = -W + 1 + w / 2; x < W - 1 - w / 2; x += 0.25) L.push({ side, x, z: z, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, q: Math.abs(z - (o.near ?? 3)) + Math.abs(x) * 0.2 + 1.5 }); } else { const s = side === 'l' ? -1 : 1, x = s * (W - 0.08); L.push({ side, x, z, x0: s < 0 ? x : x - d, x1: s < 0 ? x + d : x, z0: z - w / 2, z1: z + w / 2, q: Math.abs(z - (o.near ?? 3)) }); }
  }
  L.sort((a, b) => a.q - b.q); const gap = o.gap ?? 0.75;
  return L.find((p) => free(K, p.x0, p.z0, p.x1, p.z1, def, p.side === 'm' && (o.gap ?? 0.75) > 0.5) && (p.side !== 'm' || !hit(K, p.x0, p.z0, p.x1, p.z1, gap))) || null;
}
const put = (K, p, fn) => K.at(p.x, p.z, p.side === 'l' ? -Math.PI / 2 : p.side === 'r' ? Math.PI / 2 : 0, fn);

/** אחרי build של החדר: מה שהשדרוג מוסיף */
export function extras(K, o, level, def) {
  // העובד ששכר השחקן מסדר סחורה כבר ברמה 0; ברמות הגבוהות הוא אחד משני העובדים
  const spot = (act, near, yaw) => { const e = place(K, 0.7, 0.7, def, { near, sides: ['m'], gap: 0.12 }) || place(K, 0.7, 0.7, def, { near, gap: 0 }); if (e) K.person((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2, { yaw, kind: 'worker', act }); };
  if (o.hired) spot('stock', K.D - 4.4, Math.PI / 2);
  if (!level) return;
  if (def.upgrade) def.upgrade(K, o, level);
  if (def.extras === false) return;
  const { geo } = K, w = K.W / 2, D = K.D, H = K.H, warm = [1, 0.86, 0.62], dx = def.doorX || 0;
  // ---- פס אור נסתר סביב התקרה: כרכוב, ובשדרוג היוקרה — מונמך ורחב יותר
  const cd = level > 1 ? 0.55 : 0.2, ch = level > 1 ? 0.24 : 0.14, cc = level > 1 ? '#f6efe0' : mixc(def.ceil && def.ceil[0] === '#' ? def.ceil : '#f4eee2', '#ffffff', 0.4), y = H - ch;
  for (const s of [-1, 1]) { const a = s < 0 ? -w : w - cd; geo.box(a, y, 0, a + cd, H, D, cc, S.plaster); const e = s < 0 ? a + cd : a; geo.box(Math.min(e, e - s * 0.03), y + 0.05, 0.25, Math.max(e, e - s * 0.03), y + 0.09, D - 0.2, '#ffdfa6', S.glow, { e: 235 }); }
  geo.box(-w + cd, y, D - cd, w - cd, H, D, cc, S.plaster); geo.box(-w + cd, y + 0.05, D - cd - 0.03, w - cd, y + 0.09, D - cd, '#ffdfa6', S.glow, { e: 235 });
  for (const s of [-1, 1]) K.light(s * (w - 0.7), D / 2, 1.5, level > 1 ? 0.42 : 0.34, warm, 0, D - 1.6); K.light(0, D - 0.9, 1.5, 0.35, warm, K.W - 2, 0);
  // ---- הרצפה: פס פליז לאורך הקירות, ושטיח כניסה
  if (level > 1) {
    const b = 0.62, t = 0.05; for (const [x0, z0, x1, z1] of [[-w + b, b, -w + b + t, D - b], [w - b - t, b, w - b, D - b], [-w + b, D - b - t, w - b, D - b], [-w + b, b, w - b, b + t]]) K.floor(x0, z0, x1, z1, BR, S.gloss, 0, H, 0.004);
    let z1 = 1.4; while (z1 < Math.min(D - 2.4, 4.2) && !hit(K, dx - 0.6, 1.2, dx + 0.6, z1 + 0.6)) z1 += 0.2;
    if (z1 > 2 && def.runner !== 0 && !OWN_RUG.has(def.id)) { K.floor(dx - 0.62, 1.32, dx + 0.62, z1, BR, S.gloss, 0, H, 0.013); K.floor(dx - 0.57, 1.37, dx + 0.57, z1 - 0.05, def.runner || '#6e1f2a', S.carpet, 0, H, 0.016); }
  }
  // ---- עציצים בשני צדי הדלת
  for (const s of [-1, 1]) { const x = s * (w - 0.45); if (free(K, x - 0.3, 0.42, x + 0.3, 1.02, def)) K.at(x, 0.72, 0, () => K.plant({ kind: level > 1 ? 'tree' : 'bush', s: level > 1 ? 1.1 : 0.9 })); }
  // ---- עמדה חדשה: רמה 1 — שולחן מבצעים; רמה 2 — ויטרינת הבלעדיים, מוארת, עם לוח המוצרים
  const items = (o.items || []).slice().sort((a, b) => b[1] - a[1]).slice(0, 4), ac = level > 1 ? '#14181d' : '#f7efdc', fg = level > 1 ? '#f3d9a0' : '#3a2a1a';
  K.label('up_items', 512, 320, (g, W, Hh) => { g.fillStyle = ac; g.fillRect(0, 0, W, Hh); g.strokeStyle = BR; g.lineWidth = 8; g.strokeRect(9, 9, W - 18, Hh - 18); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.font = '800 46px Rubik,Arial'; g.fillText(level > 1 ? 'רק אצלנו' : 'חדש במדף', W / 2, 48); g.font = '600 34px Rubik,Arial'; items.forEach((it, i) => { g.textAlign = 'right'; g.fillText(it[0], W - 34, 112 + i * 52, 330); g.textAlign = 'left'; g.fillText('₪' + it[1], 34, 112 + i * 52); }); });
  const show = GEMS.has(def.id) ? null : showcase(def.id, items); // המוצרים שבלוח, בצורות אמיתיות (rooms/shapes_show.js)
  const p = place(K, 1.7, 0.62, def, { near: 3.2 });
  if (p) put(K, p, () => {
    const back = p.side === 'm' ? 0.31 : 0;
    if (level > 1) {
      geo.box(-0.85, 0, back - 0.55, 0.85, 0.86, back, INK, S.gloss); geo.box(-0.87, 0.86, back - 0.57, 0.87, 0.9, back, BR, S.gloss); K.led(-0.8, 0.05, back - 0.56, 0.8, '#ffdfa6', 1);
      const n = show ? show.length : 4; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.4; geo.cyl(x, 0.9, back - 0.28, 0.13, 0.05 + (i % 2) * 0.1, '#f2ece0', S.marble, { seg: 12 }); const y = 0.95 + (i % 2) * 0.1; if (show) show[i](K, x, y, back - 0.28); else gem(K, x, y, back - 0.28, i, def); }
      K.glass.box(-0.85, 0.9, back - 0.555, 0.85, 1.42, back - 0.545, '#ffffff'); for (const s of [-1, 1]) geo.box(s * 0.85 - 0.012, 0.9, back - 0.56, s * 0.85 + 0.012, 1.44, back - 0.535, BR, S.gloss); geo.box(-0.86, 1.42, back - 0.56, 0.86, 1.45, back, BR, S.gloss); K.led(-0.8, 1.4, back - 0.5, 0.8, '#fff1d0', 1);
    } else { geo.box(-0.8, 0.72, back - 0.58, 0.8, 0.78, back, '#c99a63', S.wood); geo.box(-0.74, 0, back - 0.52, 0.74, 0.72, back - 0.04, '#e9dcc0', S.wood); if (show) show.forEach((f, i) => f(K, (i - (show.length - 1) / 2) * 0.38, 0.78, back - 0.3)); else K.row(def.goods || KINDS[def.id] || 'parcels', -0.74, 0.74, 0.78, back - 0.46, { sc: 0.85 }); }
    K.sign('up_items', 0, level > 1 ? 1.52 : 1.3, back - (p.side === 'm' ? 0.1 : 0.03), 1.15, 0.72, level > 1 ? 0.95 : 0.7); if (p.side === 'm') { geo.box(-0.6, level > 1 ? 1.45 : 0.78, back - 0.09, 0.6, level > 1 ? 2.26 : 2.04, back - 0.06, INK, S.gloss); K.at(0, back - 0.05, Math.PI, () => K.sign('up_items', 0, level > 1 ? 1.52 : 1.3, 0, 1.15, 0.72, 0.8)); }
    K.solid(-0.87, back - 0.6, 0.87, back, 1.45); K.light(0, back - 0.8, 1.2, 0.6, warm); { const a = geo.pt(0, back - 0.3), f = geo.pt(-0.45, back - 1.75); K.show = { x: f[0], z: f[1], ax: a[0], az: a[1], yaw: Math.atan2(a[0] - f[0], f[1] - a[1]), pitch: -0.12, n: show ? show.length : 4 }; } // לצילומים ולבדיקות
  });
  // ---- יוקרה: נברשות ופינת המתנה
  if (level > 1) {
    const n = def.chandelier === false ? 0 : D > 9.5 ? 2 : 1; for (let i = 0; i < n; i++) chandelier(K, 0, D * (n > 1 ? 0.3 + i * 0.4 : 0.45), H);
    const q = place(K, 1.7, 0.9, def, { near: 2.2, sides: ['l', 'r'] }); if (q) put(K, q, () => { const b = q.side === 'm' ? 0.45 : 0; K.at(0, b - 0.45, 0, () => K.sofa(1.5, '#31443f')); K.solid(-0.85, b - 0.9, 0.85, b, 0.8); });
  }
  // ---- עובדים: אחד מסדר סחורה (רמה 1), ועוד אחד שמציע ללקוחות (רמה 2)
  spot('stock', D - 3.4, -Math.PI / 2); if (level > 1) spot('chat', 3.6, 0.5);
}
const KINDS = { bakery: 'bread', grocery: 'cereal', fish: 'cans', cafe: 'pastry', restaurant: 'jars', icecream: 'candy', cellar: 'wine0', books: 'books1', clothes: 'parcels', tools: 'cans', pharmacy: 'jars', toys: 'candy' };
const GEMS = new Set(['cellar', 'pharmacy', 'grocery', 'restaurant', 'books', 'phones', 'bakery', 'cafe', 'icecream', 'shoes', 'optics', 'clothes', 'tools', 'fish', 'fishing']); // הצורות שלהם — gem
/** חפץ תצוגה קטן על כן, לפי סוג החנות */
function gem(K, x, y, z, i, def) {
  const { geo } = K, c = ['#c79a45', '#b03a3a', '#2f5d8a', '#3f7a45'][i % 4];
  switch (def.id) {
    case 'cellar': case 'pharmacy': case 'grocery': case 'restaurant': geo.cyl(x, y, z, 0.045, 0.2, c, S.gloss, { seg: 9 }); geo.cyl(x, y + 0.2, z, 0.045, 0.06, c, S.gloss, { seg: 9, r2: 0.016 }); geo.cyl(x, y + 0.26, z, 0.018, 0.08, BR, S.gloss, { seg: 7 }); break;
    case 'books': geo.box(x - 0.08, y, z - 0.03, x + 0.08, y + 0.24, z + 0.03, c, S.gloss); geo.box(x - 0.055, y + 0.05, z - 0.034, x + 0.055, y + 0.19, z - 0.03, BR, S.gloss); break;
    case 'phones': geo.box(x - 0.055, y, z - 0.008, x + 0.055, y + 0.21, z + 0.008, '#0e1116', S.gloss); geo.box(x - 0.048, y + 0.012, z - 0.012, x + 0.048, y + 0.198, z - 0.008, ['#3aa0ff', '#7ad0a0', '#ffb13a', '#c9b3ff'][i], S.glow, { e: 170 }); break;
    case 'bakery': case 'cafe': case 'icecream': geo.cyl(x, y, z, 0.11, 0.07, ['#7a4322', '#f0c0cf', '#f4e2b8', '#8c5a3a'][i], S.gloss, { seg: 12 }); geo.cyl(x, y + 0.07, z, 0.085, 0.06, '#fff4e2', S.gloss, { seg: 12 }); geo.ball(x, y + 0.15, z, 0.03, '#c0302b', S.gloss, { seg: 6 }); break;
    case 'shoes': geo.box(x - 0.045, y, z - 0.13, x + 0.045, y + 0.03, z + 0.13, '#17181b', S.gloss); geo.box(x - 0.043, y + 0.03, z - 0.02, x + 0.043, y + 0.13, z + 0.125, ['#5b3420', '#1b1c20', '#8a5a33', '#2b3a55'][i], S.gloss); geo.box(x - 0.042, y + 0.03, z - 0.125, x + 0.042, y + 0.075, z - 0.02, ['#5b3420', '#1b1c20', '#8a5a33', '#2b3a55'][i], S.gloss); break;
    case 'optics': { const f = ['#1d2126', '#8a5a33', '#b03a3a', '#2f5d8a'][i]; for (const q of [-1, 1]) { geo.torus(x + q * 0.055, y + 0.11, z, 0.042, 0.008, f, S.gloss, { seg: 10, tube: 4, up: 0 }); geo.rod([x + q * 0.1, y + 0.12, z], [x + q * 0.1, y + 0.1, z + 0.13], 0.005, f, S.gloss, { seg: 4 }); } geo.rod([x - 0.02, y + 0.12, z], [x + 0.02, y + 0.12, z], 0.006, f, S.gloss, { seg: 4 }); geo.cyl(x, y, z + 0.03, 0.012, 0.1, BR, S.gloss, { seg: 6 }); break; }
    case 'clothes': for (let k = 0; k < 3; k++) geo.box(x - 0.11, y + k * 0.045, z - 0.09, x + 0.11, y + 0.04 + k * 0.045, z + 0.09, [['#f2efe6', '#2b3a55', '#8a5a33'], ['#dfe8f2', '#6e1f2a', '#1d2126'], ['#e8dcc4', '#3f5a44', '#2b3a55'], ['#2b3a55', '#f2efe6', '#7a5a3a']][i][k], S.fabric); break;
    case 'tools': geo.box(x - 0.1, y, z - 0.05, x + 0.1, y + 0.1, z + 0.05, ['#c0302b', '#e8a81e', '#2f5d8a', '#3f7a45'][i], S.gloss); geo.box(x - 0.06, y + 0.1, z - 0.012, x + 0.06, y + 0.15, z + 0.012, '#1d2126', S.gloss); geo.box(x - 0.03, y + 0.04, z - 0.056, x + 0.03, y + 0.075, z - 0.05, '#cfd4d8', S.chrome); break;
    case 'fish': case 'fishing': geo.ball(x, y + 0.1, z, 0.1, ['#8fb3c4', '#e0905a', '#c9cfd4', '#5f8a6a'][i], S.gloss, { seg: 10, rings: 5, sy: 0.55, sz: 0.4 }); geo.box(x + 0.09, y + 0.05, z - 0.006, x + 0.15, y + 0.15, z + 0.006, ['#6f98ab', '#c8703a', '#a9b2b9', '#456b50'][i], S.gloss); geo.cyl(x, y, z, 0.012, 0.07, BR, S.gloss, { seg: 6 }); break;
    default: geo.box(x - 0.09, y, z - 0.09, x + 0.09, y + 0.15, z + 0.09, c, S.gloss); geo.box(x - 0.094, y + 0.06, z - 0.094, x + 0.094, y + 0.085, z + 0.094, BR, S.gloss); geo.box(x - 0.012, y, z - 0.095, x + 0.012, y + 0.155, z + 0.095, BR, S.gloss);
  }
}
function chandelier(K, x, z, H) {
  const { geo } = K, y = H - 0.85; geo.rod([x, y, z], [x, H, z], 0.014, BR, S.gloss, { seg: 4 }); geo.torus(x, y, z, 0.46, 0.022, BR, S.gloss, { seg: 14, tube: 4 }); geo.torus(x, y + 0.24, z, 0.26, 0.018, BR, S.gloss, { seg: 12, tube: 4 });
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; geo.rod([x + Math.cos(a) * 0.46, y, z + Math.sin(a) * 0.46], [x, y + 0.5, z], 0.006, BR, S.gloss, { seg: 3 }); geo.ball(x + Math.cos(a) * 0.46, y + 0.06, z + Math.sin(a) * 0.46, 0.05, '#fff0d0', S.lamp, { seg: 6 }); }
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 + 0.3; geo.ball(x + Math.cos(a) * 0.26, y + 0.29, z + Math.sin(a) * 0.26, 0.04, '#fff0d0', S.lamp, { seg: 6 }); }
  K.light(x, z, 2.8, 0.75, [1, 0.86, 0.62], 0.6, 0.6, true);
}
void shade;
