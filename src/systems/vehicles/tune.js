// שדרוגים שרואים על הרכב (r8-tuning): מה מותקן, מה מתאים לאיזה רכב, ואיך זה נכנס לבנייה. בלי three ובלי גאומטריה — רץ גם ב-Worker.
// st (נשמר בשמירה, רק מה שהותקן): { rim, rimC, spoiler, roof, lamps, skirt, bumper, exhaust, wrap, wrapC, tint: 1–3, plate, pf: { e, b, g, n } }
//   pf — רמות המנוע / הבלמים / הצמיגים / הניטרו (economy.upgrades), רק ברכבים של השחקן: פתחי מכסה, קליפרים צבועים, פס בצמיג, מכלים.
// מה שמשנה צורה (gkey) נבנה לתוך הגאומטריה של הרכב (mesh_tune.js, mesh_wheel.js) — בלי קריאת ציור נוספת;
// עטיפה, חלונות כהים, לוחית וצבע הפנסים — מדים בחומרים של אותו רכב (materials.js), מיד.
// השמות, ההסברים והמחירים — data/economy/tuning.json.

export const SLOTS = ['rim', 'spoiler', 'roof', 'lamps', 'skirt', 'bumper', 'exhaust', 'wrap', 'tint', 'plate'];
// 8 החישוקים של המשחק הישן (027_D3 · VEHICLE_RIMS): 5 חישורים, רשת, 10 חישורים, טורבינה, פלדה, כוכב, 7 חישורים, דיסק כרום
export const RIM_OLD = ['five', 'mesh', 'ten', 'turbine', 'steel', 'star', 'seven', 'disc'];
// r9-mygarage: הצורות ב-wheels_shop.js. ארבעת האחרונים נפתחים מהישגים (data/economy/tuning.json · goal)
export const RIM_IDS = [...RIM_OLD, 'blade', 'split', 'vee', 'spider', 'bolt', 'honey', 'petal', 'dish', 'wire', 'shield', 'rally', 'armor', 'saw', 'turbo', 'royal', 'fork', 'gear', 'steelie', 'champ', 'comet', 'crown', 'eagle'];
export const RIM_COLORS = ['silver', 'black', 'graphite', 'bronze', 'gold', 'white', 'chrome', 'red', 'blue', 'yellow'];
export const RIM_SIZES = ['s', 'l', 'x']; // בלי — הגודל הרגיל
export const CAL_COLORS = ['red', 'yellow', 'orange', 'blue', 'green', 'black', 'silver'];
// מדבקות (stickers.js): עד STK_MAX על רכב. { k — הציור, p — המקום, s — גודל 1–4, c — צבע, f — 1 הפוך, x, y — הזזה ‎-1..1, t — הטקסט }
export const STK_MAX = 6, STK_PLACES = ['hood', 'roof', 'trunk', 'doorL', 'doorR', 'doors', 'fenderL', 'fenderR', 'rear'], STK_TEXT = 14;
export const stickerText = (s) => String(s == null ? '' : s).replace(/[^0-9A-Za-zא-ת\-!?.'"&# ]/g, '').replace(/\s+/g, ' ').trim().slice(0, STK_TEXT);
const WRAPS = ['stripes', 'offset', 'side', 'checker', 'wave', 'slash', 'fade', 'flame', 'camo'];
const ALL = {
  rim: RIM_IDS, spoiler: ['lip', 'duck', 'wing', 'gt', 'bar', 'deflector', 'screen'], roof: ['black', 'sun', 'rack', 'box', 'light'], lamps: ['ice', 'amber', 'smoke', 'rally'],
  skirt: ['sport', 'black', 'steps'], bumper: ['lip', 'sport', 'bull'], exhaust: ['big', 'twin', 'quad', 'center', 'stack'], wrap: WRAPS,
};

/** סוג המרכב, לפי הצורה: trunk · hatch · pickup · van · open · jeepopen · truck · moto · scooter · atv · null (אין שדרוגים) */
export function bodyOf(info) {
  if (!info || info.kind === 'boat' || info.kind === 'bus' || !info.d) return null;
  const ds = info.ds || {}, f = ds.feat || [], dm = info.d;
  if (info.form) return info.form === 'atv' ? 'atv' : info.form !== 'bike' || ds.bk === 'bicycle' ? null : ds.bk === 'scooter' ? 'scooter' : 'moto';
  if (info.kind === 'truck') return 'truck';
  if (f.includes('vanBox')) return 'van';
  if (f.includes('bed') || f.includes('oldCargo') || f.includes('tonneau')) return 'pickup';
  if (f.includes('openTop')) return dm.rw < 0.06 ? 'jeepopen' : 'open';
  return dm.rw < 0.5 && dm.L - (dm.hood + dm.ws + dm.roof + dm.rw) < 0.45 ? 'hatch' : 'trunk';
}

/** מה אפשר להתקין על הדגם: { rim: [מזהים], …, tint: [1, 2, 3] או [], plate: [1] או [] } — או null */
export function fitsOf(info) {
  const b = bodyOf(info); if (!b) return null;
  const f = info.ds.feat || [], has = (k) => f.includes(k), dm = info.d, two = b === 'moto' || b === 'scooter';
  const tall = dm.H > 1.58 && !two, low = !tall && !two, mark = !!(info.livery || info.siren), roofL = dm.roof;
  const sup = has('superFront'), O = {};
  O.rim = two ? ['five', 'ten', 'star', 'disc'] : b === 'atv' ? RIM_OLD : RIM_IDS;
  O.spoiler = { trunk: ['lip', 'duck', 'wing', 'gt'], hatch: ['lip', 'wing'], open: ['lip', 'duck', 'wing'], van: ['lip'], pickup: has('rollbar') ? [] : ['bar'], truck: ['deflector'], moto: ['screen'], scooter: ['screen'] }[b] || [];
  const R = [];
  if (b === 'trunk' || b === 'hatch' || b === 'pickup') {
    if (!has('roofBlack') && !has('twoTone') && !has('glassRoof')) R.push('black');
    if (!has('sun') && !has('pano') && !has('glassRoof') && !has('roofScoop') && !info.siren && !has('taxiSign') && roofL > 0.95) R.push('sun');
    if (!has('taxiSign') && !info.siren && !has('roofScoop') && roofL > 0.8 && !sup && dm.H > 1.36) { R.push('rack'); if (roofL > 1.0) R.push('box'); }
    if (tall && !info.siren) R.push('light');
  } else if (b === 'van') R.push('rack', 'light');
  else if (b === 'truck' && !has('beaconAmber') && !has('beacon')) R.push('light');
  else if (two || b === 'atv') { if (!has('topBox')) R.push('box'); }
  O.roof = R;
  O.lamps = ['ice', 'amber', 'smoke']; if (!sup && b !== 'scooter' && b !== 'truck' && !has('pushguard')) O.lamps.push('rally');
  O.skirt = b === 'truck' || two || b === 'atv' ? [] : tall || b === 'pickup' || b === 'jeepopen' ? ['steps', 'black'] : ['sport', 'black'];
  O.bumper = two ? (b === 'moto' ? ['bull'] : []) : b === 'atv' ? ['bull'] : b === 'truck' ? ['bull'] : tall || b === 'pickup' || b === 'jeepopen' ? (has('pushguard') ? [] : ['bull']) : b === 'van' ? ['lip'] : ['lip', 'sport'];
  if (low && has('chromeBumpers')) O.bumper = ['bull'];
  O.exhaust = info.ev ? [] : b === 'moto' ? ['twin'] : b === 'truck' ? ['stack'] : two || b === 'atv' || b === 'van' || dm.H > 2.2 ? [] : ['big', 'twin', 'quad', 'center'];
  O.wrap = mark ? [] : two || b === 'atv' ? ['stripes', 'fade', 'camo'] : b === 'truck' ? ['side', 'slash', 'fade', 'camo'] : WRAPS;
  O.tint = two || b === 'atv' || b === 'jeepopen' ? [] : [1, 2, 3];
  O.plate = mark || has('taxiSign') ? [] : [1];
  O.cal = two || b === 'atv' || b === 'truck' || info.kind !== 'car' ? [] : CAL_COLORS;
  O.size = two || b === 'atv' ? [] : RIM_SIZES;
  O.stk = two || b === 'atv' || info.siren || info.kind !== 'car' ? [] : STK_PLACES; // משאית לא נמדדת, ואין לה מקומות; מה מהם באמת קיים — נמדד על הפח (stickers.js · placesOf)
  for (const k of info.ds.nofit || []) O[k] = []; // דגם שאין בו מקום לחלק (looks_c): גג משולש, כלוב, כנף משלו
  return O;
}

const HEX = /^#[0-9a-f]{6}$/i;
/** רק מדבקות תקינות, עד STK_MAX; null — אין */
export function cleanStickers(L) {
  if (!Array.isArray(L)) return null; const n = (v) => Math.round(Math.max(-1, Math.min(1, Number(v) || 0)) * 20) / 20, out = [];
  for (const q of L) {
    if (out.length >= STK_MAX || !q || typeof q.k !== 'string' || !/^[a-z0-9_:-]{2,40}$/i.test(q.k) || !STK_PLACES.includes(q.p)) continue; const t = q.k === 'text' ? stickerText(q.t) : ''; if (q.k === 'text' && !t) continue;
    const o = { k: q.k, p: q.p, s: Math.max(1, Math.min(4, Math.round(Number(q.s) || 2))), c: HEX.test(q.c || '') ? q.c.toLowerCase() : '#f1f1ee' }; if (q.f) o.f = 1; if (n(q.x)) o.x = n(q.x); if (n(q.y)) o.y = n(q.y); if (t) o.t = t; out.push(o);
  }
  return out.length ? out : null;
}
/** טקסט של לוחית אישית: אותיות, ספרות, רווח ומקף, עד 8 */
export const plateText = (s) => String(s == null ? '' : s).toUpperCase().replace(/[^0-9A-Zא-ת\- ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);

/** רק מה שמוכר ומתאים לדגם; null — הרכב כמו מהמפעל */
export function cleanStyle(info, st) {
  const F = st && typeof st === 'object' && fitsOf(info); if (!F) return null;
  const o = {};
  for (const k of Object.keys(ALL)) if (typeof st[k] === 'string' && F[k].includes(st[k])) o[k] = st[k];
  if (o.rim) { o.rimC = RIM_COLORS.includes(st.rimC) && (F.size.length || RIM_COLORS.indexOf(st.rimC) < 6) ? st.rimC : 'silver'; if (F.size.includes(st.rimS)) o.rimS = st.rimS; }
  if (F.cal.includes(st.calC)) o.calC = st.calC;
  { const L = F.stk.length ? cleanStickers(st.stk) : null; if (L) o.stk = L; }
  if (o.wrap) o.wrapC = HEX.test(st.wrapC || '') ? st.wrapC.toLowerCase() : '#f1f1ee';
  const t = Math.round(Number(st.tint)); if (F.tint.includes(t)) o.tint = t;
  if (o.roof !== 'black' && !info.form && !info.livery && HEX.test(st.roofC || '')) o.roofC = st.roofC.toLowerCase(); // גג צבוע (נקנה בגרסה 3)
  const p = F.plate.length ? plateText(st.plate) : ''; if (p) o.plate = p;
  const q = st.pf || {}, lv = (n) => Math.max(0, Math.min(3, n | 0)), pf = { e: lv(q.e), b: lv(q.b), g: lv(q.g), n: lv(q.n) };
  if (pf.e > 1 || pf.b || pf.g > 1 || pf.n) o.pf = pf;
  return Object.keys(o).length ? o : null;
}

/** רשומת הרכב: { st, gkey — מה שמשנה גאומטריה ('' — הגאומטריה של המפעל), key — הכול } */
export function tuneOf(info, st) {
  const s = cleanStyle(info, st); if (!s) return null;
  const pf = s.pf || { e: 0, b: 0, g: 0, n: 0 };
  const bare = s.wrap && (info.ds.feat || []).includes('stripes') ? 'w' : ''; // פסי המפעל יורדים כששמים עטיפה
  const g = [s.rim ? s.rim + '/' + s.rimC + (s.rimS || '') : '', s.calC, s.spoiler, s.roof, s.lamps, s.skirt, s.bumper, s.exhaust, s.pf ? `${pf.e}${pf.b}${pf.g}${pf.n}` : '', bare].map((x) => x || '').join('.');
  const gkey = /[^.]/.test(g) ? g : '';
  return { st: s, gkey, key: [gkey, s.wrap, s.wrapC, s.tint, s.plate, s.roofC, s.stk && JSON.stringify(s.stk)].map((x) => x || '').join('|') };
}

// מה שיש כבר בדגם באותו מקום יורד כשמתקינים חלק אחר
const SPOILERS = ['spoiler', 'wing', 'roofSpoiler', 'ducktail'];
const STYLE = (info) => info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy');
/** ה-info של הדגם עם מה שהותקן — לבוני הגאומטריה בלבד (הפיזיקה נשארת עם המקורי) */
export function styled(info, st) {
  const s = cleanStyle(info, st); if (!s) return info;
  let feat = (info.ds.feat || []).slice();
  if (s.spoiler) feat = feat.filter((f) => !SPOILERS.includes(f));
  if (s.wrap) feat = feat.filter((f) => f !== 'stripes');
  if (s.roof === 'black') feat = feat.filter((f) => f !== 'roofContrast' && f !== 'whiteRoof').concat('roofBlack');
  if (s.roof === 'sun') feat.push('sun');
  if (s.bumper === 'sport' && !feat.includes('diffuser') && bodyOf(info) !== 'pickup') feat.push('diffuser');
  if (s.exhaust) feat = feat.filter((f) => f !== 'quad' && f !== 'centerExhaust');
  const g = (s.pf && s.pf.g) || 0;
  const rim = s.rim || g > 1 ? `c:${s.rim || ''}:${s.rimC || ''}:${STYLE(info)}:${g}${s.rimS ? ':' + s.rimS : ''}` : info.ds.rim;
  return { ...info, ds: { ...info.ds, feat, rim }, tune: s };
}

// ---------- העטיפות: רצועות בשיידר של הצבע (materials.js · uLivB / uLivC) ----------
// מצב: 0 פס בצד · 1 משבצות · 3 פסים מלמעלה (x) · 4 שני גוונים בגל · 5 אלכסונים · 6 להבות · 7 הסוואה · 8 מעבר צבע
/** lk — LOOK של הדגם (L, W, H, belt, gc) → עד 3 רצועות { y0, y1, z0, z1, c, mode } */
export function wrapBands(s, lk) {
  if (!s || !s.wrap || !lk) return null;
  const c = s.wrapC || '#f1f1ee', h = lk.L / 2, b = lk.belt, gc = lk.gc, W = lk.W, m = b - gc, B = (y0, y1, z0, z1, mode) => ({ y0, y1, z0, z1, c, mode });
  const cab = !lk.gapsSide.length && lk.L > 6 ? -h + 2.2 : 0; // משאית: רק הקבינה צבועה
  switch (s.wrap) {
    case 'stripes': return W < 1.3 ? [B(0.02, 0.055, 0, 0, 3)] : [B(0.07, 0.07 + W * 0.11, 0, 0, 3)];
    case 'offset': return [B(W * 0.1, W * 0.26, 0, 1, 3), B(W * 0.285, W * 0.3, 0, 1, 3)];
    case 'side': return [B(gc + m * 0.2, gc + m * 0.34, -99, 99, 0), B(gc + m * 0.38, gc + m * 0.41, -99, 99, 0)];
    case 'checker': return [B(gc + m * 0.5, gc + m * 0.76, -h * 0.55, h * 0.62, 1), B(gc + m * 0.8, gc + m * 0.83, -99, 99, 0)];
    case 'wave': return [B(gc + m * 0.18, gc + m * 0.86, -h * 0.75, h * 0.8, 4)];
    case 'slash': return [cab ? B(gc, b, -h + 0.1, cab, 5) : B(gc, b, -h * 0.05, h * 0.86, 5)];
    case 'fade': return [cab ? B(0, 0, -h + 0.2, cab, 8) : B(0, 0, -h * 0.35, h * 0.75, 8)];
    case 'flame': return [B(gc, b, -h * 0.72, h * 0.35, 6)];
    case 'camo': return [B(0, 0, 0, 0, 7)];
    default: return null;
  }
}
// הפנסים: צבע האור, צבע ההילה והגוון של העדשה
export const LAMP_LOOK = {
  ice: { lc: '#cfe4ff', glow: '#cfe2ff', lens: [0.9, 1, 1.18] }, amber: { lc: '#ffc83a', glow: '#ffc64a', lens: [1.1, 0.82, 0.3] },
  smoke: { lc: '#fff4e0', glow: null, lens: [0.32, 0.33, 0.36] }, rally: { lc: '#fff4e0', glow: null, lens: [1, 1, 1] },
};
