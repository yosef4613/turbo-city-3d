// גג בית החולים: המנחת, בית המעלית, השביל, גינת הגג ומרפסת התצפית שפונה לעיר (r9-hospital).
// הכול גאומטריה של האריח (env.geo) — נראה גם מהאוויר, בלי קריאת ציור נוספת. ההליכה: rooms/hospital_roof.deck.js.
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';

const PL = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0];

/** רהיטי הגג: [סוג, x, z, רוחב (x), עומק (z)] — אותה רשימה לציור ולהתנגשות */
export function roofItems(L) {
  const { roof: r, pad: p, lift: l } = L, it = [];
  for (const s of [-1, 1]) {
    const z = s < 0 ? r.z0 + 1.5 : r.z1 - 1.5;
    it.push(['bed', r.x0 + 15, z, 9, 1.7], ['bed', r.x0 + 27.5, z, 9, 1.7]); // ערוגות לאורך הצדדים
    it.push(['tub', r.x0 + 8.2, z, 1.7, 1.7], ['tub', r.x0 + 34.4, z, 1.7, 1.7]);
    it.push(['bench', r.x0 + 4.6, p.z + s * 4.4, 0.7, 2.6], ['bench', r.x0 + 4.6, p.z + s * 9.6, 0.7, 2.6]); // מביטים מערבה, אל העיר
  }
  it.push(['lift', l.x, l.z, l.w, l.d]);
  return it;
}
/** המשקפות על המעקה המערבי, כל אחת מכוונת למקום אמיתי */
export function roofScopes(L, world) {
  const r = L.roof, poi = (id) => (world.poi || []).find((q) => q.id === id), X = r.x0 + 0.75;
  return [['twin_towers', 'מגדלי התאומים', -7, 70], ['city_square', 'כיכר העיר', 0, 6], ['sky_tower', 'מגדל הרקיע', 7, 90]].map(([id, name, o, up]) => {
    const q = poi(id); if (!q) return null; const z = L.pad.z + o, d = Math.hypot(q.x - X, q.z - z);
    return { id, name, x: X, z, d, a: Math.atan2(q.x - X, -(q.z - z)), pitch: Math.atan2(up - r.y, d) };
  }).filter(Boolean);
}

/** near — הפרטים הקטנים (כבלי המעקה, קרשים, סימונים, אורות, פרחים, משקפות): נבנים רק כשעומדים על הגג (hospital_roof.deck.js) */
export function buildHospitalRoof(g, L, scopes, near = false) {
  const { roof: r, pad: p, lift: l } = L, Y = r.y;
  const w = col('#F3F5F4'), steel = col('#B9C4C8'), teal = col('#2C7F92'), dark = col('#2C3A42'), wood = col('#A9784C'), floor = col('#B8B4AA'), deck = col('#B98C5E'), soil = col('#5C4632');
  const greens = ['#4F8A45', '#6AA653', '#3F7540'].map((c) => col(c));
  const flat = (x0, z0, x1, z1, y, c, par = PL) => g.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], c, [x0, z0], [x0, z1], [x1, z1], [x1, z0], par);
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  // המשטח: בטון בהיר, שפה כהה, ורצפת עץ במרפסת התצפית
  if (!near) g.box(cx, Y - 1.1, cz, r.x1 - r.x0, r.z1 - r.z0, 1.1, 0, teal, PL, { topCol: floor, bottom: true });
  const TX = r.x0 + 8.2;
  if (!near) flat(r.x0 + 0.35, r.z0 + 0.35, TX - 0.9, r.z1 - 0.35, Y + 0.012, deck);
  if (near) for (let x = r.x0 + 1; x < TX - 1; x += 0.9) flat(x, r.z0 + 0.35, x + 0.05, r.z1 - 0.35, Y + 0.018, mixCol(deck, [0, 0, 0], 0.35));
  // השביל: מהמעלית אל המנחת, ומסביבו אל המרפסת
  const path = col('#D9D4C8'), ln = col('#F2C230');
  if (!near) flat(p.x + p.r + 0.8, p.z - 1.3, l.x - l.w / 2, p.z + 1.3, Y + 0.012, path);
  for (const s of [-1, 1]) {
    const a = p.z + s * (p.r + 1.1), b = a + s * 1.9; if (!near) flat(TX - 0.9, Math.min(a, b), l.x - l.w / 2 - 0.6, Math.max(a, b), Y + 0.012, path);
    if (!near) flat(l.x - l.w / 2 - 2.5, Math.min(p.z + s * 1.3, a), l.x - l.w / 2 - 0.6, Math.max(p.z + s * 1.3, a), Y + 0.012, path);
    if (near) for (let x = TX; x < l.x - l.w / 2 - 3; x += 2.4) flat(x, a + s * 0.86, x + 1.2, a + s * 1.0, Y + 0.018, ln);
  }
  // המעקה: מסעד לבן ושלושה כבלים דקים — רואים דרכו
  const rail = (ax, az, bx, bz) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3));
    if (!near) g.beam(ax, Y + 1.08, az, bx, Y + 1.08, bz, 0.09, w, PL);
    else for (const [h, t, c] of [[0.78, 0.025, steel], [0.52, 0.025, steel], [0.26, 0.025, steel]]) g.beam(ax, Y + h, az, bx, Y + h, bz, t, c, PL);
    for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; if (!near) g.beam(x, Y, z, x, Y + 1.08, z, 0.06, w, PL); else if (i % 3 === 0) g.box(x, Y + 0.02, z, 0.2, 0.2, 0.12, 0, col('#FFD9A0'), LAMP); }
  };
  const e = 0.2; rail(r.x0 + e, r.z0 + e, r.x0 + e, r.z1 - e); rail(r.x0 + e, r.z0 + e, r.x1 - e, r.z0 + e); rail(r.x0 + e, r.z1 - e, r.x1 - e, r.z1 - e); rail(r.x1 - e, r.z0 + e, r.x1 - e, r.z1 - e);
  // אורות המנחת
  if (near) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.box(p.x + Math.sin(a) * (p.r + 0.35), Y, p.z - Math.cos(a) * (p.r + 0.35), 0.24, 0.24, 0.1, a, col(k % 2 ? '#9FFFC8' : '#FFD35C'), LAMP); }
  for (const [kind, x, z, sx, sz] of roofItems(L)) {
    if (kind === 'bed' || kind === 'tub') {
      if (near) { if (kind === 'bed') for (let i = 1; i < 6; i += 2) g.box(x + ((i + 0.5) / 6 - 0.5) * (sx - 0.8), Y + 1.0, z, 0.3, 0.3, 0.16, i, col(['#F2C14E', '#E8806A', '#FFFFFF'][i >> 1]), PL); continue; }
      g.box(x, Y, z, sx, sz, 0.55, 0, w, PL, { topCol: soil });
      if (kind === 'tub') { g.cyl(x, Y + 0.5, z, 0.09, 0.07, 1.5, 6, col('#6B4E34'), PL); for (const [ox, oy, oz, q] of [[0, 1.6, 0, 1.5], [0.35, 2.3, 0.2, 1.05], [-0.3, 2.2, -0.25, 1.0]]) blob(g, x + ox, Y + oy, z + oz, q, greens[(ox > 0 ? 1 : 0)]); continue; }
      for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 - 0.5; blob(g, x + t * (sx - 0.8), Y + 0.45, z + (i % 2 ? 0.18 : -0.18), 1.05 + (i % 3) * 0.14, greens[i % 3], 0.75); }
    } else if (kind === 'bench') {
      if (!near) { g.box(x, Y + 0.36, z, 0.6, sz, 0.1, 0, wood, PL); g.box(x + 0.36, Y + 0.4, z, 0.05, sz, 0.55, 0, wood, PL); continue; }
      for (const o of [-0.18, 0.05, 0.28]) g.box(x - o, Y + 0.45, z, 0.19, sz, 0.05, 0, wood, PL, { bottom: true });
      g.box(x + 0.33, Y + 0.62, z, 0.05, sz, 0.36, 0, wood, PL, { bottom: true }); // המשענת ממזרח — יושבים עם הפנים לעיר
      for (const s of [-1, 1]) { g.box(x, Y, z + s * (sz / 2 - 0.3), 0.6, 0.07, 0.42, 0, dark, PL); g.box(x + 0.36, Y + 0.4, z + s * (sz / 2 - 0.3), 0.05, 0.07, 0.55, 0, dark, PL); }
    } else if (kind === 'lift') {
      const fx = x - sx / 2; if (near) continue;
      g.box(x, Y, z, sx, sz, 3.5, 0, w, PL, { topCol: mixCol(w, [0.4, 0.4, 0.4], 0.3) }); g.box(x, Y + 3.5, z, sx + 0.7, sz + 0.7, 0.35, 0, teal, PL, { bottom: true });
      for (const s of [-1, 1]) { g.box(fx - 0.03, Y, z + s * 1.55, 0.08, 1.7, 2.35, 0, steel, PL); g.box(fx - 0.06, Y + 0.05, z + s * 1.55, 0.06, 0.05, 2.2, 0, dark, PL); g.box(fx - 0.06, Y + 2.5, z + s * 1.55, 0.06, 0.7, 0.22, 0, col('#FFB547'), GLOW); }
      g.box(fx - 0.8, Y + 2.95, z, 1.7, sz, 0.14, 0, teal, PL, { bottom: true }); g.box(fx - 0.8, Y + 2.9, z, 0.5, sz - 1, 0.04, 0, col('#F4F8FF'), LAMP, { bottom: true });
      g.box(fx - 0.05, Y + 1.0, z, 0.06, 0.2, 0.34, 0, dark, PL, { bottom: true });
    }
  }
  // המשקפות ושק הרוח
  if (near) for (const s of scopes) {
    const dx = Math.sin(s.a), dz = -Math.cos(s.a);
    g.cyl(s.x, Y, s.z, 0.18, 0.08, 1.2, 8, steel, PL); g.beam(s.x - dx * 0.3, Y + 1.32, s.z - dz * 0.3, s.x + dx * 0.4, Y + 1.36, s.z + dz * 0.4, 0.24, teal, PL); g.beam(s.x + dx * 0.4, Y + 1.36, s.z + dz * 0.4, s.x + dx * 0.47, Y + 1.365, s.z + dz * 0.47, 0.17, dark, PL);
  }
  if (near) return;
  const wx = r.x1 - 1.2, wz = r.z0 + 1.2; g.cyl(wx, Y, wz, 0.06, 0.04, 5, 6, w, PL);
  for (let i = 0; i < 4; i++) g.beam(wx + i * 0.55, Y + 4.8 - i * 0.05, wz, wx + 0.55 + i * 0.55, Y + 4.75 - i * 0.05, wz, 0.42 - i * 0.07, i % 2 ? w : col('#E0662C'), PL);
}
// שיח / צמרת: שני חרוטים קטומים זה על זה (7 צלעות), בהיר למעלה וכהה למטה — קורא כצמחייה ולא כקופסה
function blob(g, x, y, z, s, c, k = 0.9) {
  const h = s * k, a = s * 0.42, b = s * 0.62;
  g.cyl(x, y, z, a, b, h * 0.45, 7, mixCol(c, [0, 0, 0], 0.18), PL, { noTop: true });
  g.cyl(x, y + h * 0.45, z, b, s * 0.26, h * 0.55, 7, mixCol(c, [1, 1, 0.8], 0.1), PL);
}
