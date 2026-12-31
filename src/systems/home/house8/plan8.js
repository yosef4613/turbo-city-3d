// בית השחקן — מחולל הפנים: חדרים → קירות פנימיים, דלתות ומעברים פתוחים, ריהוט ונקודות פעולה. הועתק מהמשחק הקודם
// (074zz7_home_in_data.js HIN.gen / tpl / K / reach / blocked — "אותו קוד בדף התוכנית ובמשחק") והותאם:
//   · הפריסה (החדרים, הדלת, המדרגות) — לפי רמת החוץ (גודל הבניין); הריהוט, הפלטה והאיכות — לפי רמת הפנים (t).
//   · לפי הכללים: בלי טלוויזיה ובלי קולנוע — "tv" → מזנון / שידת איפור / ספרייה, "console" → שולחן שחמט, "arcade" → כדורגל שולחן,
//     "cinema" → hobby (חדר הדגמים: ויטרינות ושולחן דגמים).
// הקואורדינטות: מטרים במרחב הבניין — x מזרחה, y דרומה, 0,0 = הפינה הצפון-מערבית (כמו במקור).
import { PAL, ROOM_NAME } from './levels.js';
import { paint, arrange } from '../life/deco.js'; // מה שהשחקן בחר: צבעים, סידור הסלון

export const WT = 0.16, DW = 1.0;
export const EXT_IN = 0.336; // הפנים של ציפוי הקיר החיצוני, מקו הבניין פנימה (WALL_T + ציפוי) — הרהיטים נשענים עליו ולא שקועים בו (r4-gfx-inside2)
const CIRC = { entry: 1, hall: 1, living: 1, lounge: 1 };

// סוגי הריהוט: [רוחב לאורך הקיר, עומק, גובה, הפעולה]
export const K = {
  cot1: [1, 2, 0.55, 'sleep'], cot2: [1.6, 2.1, 0.55, 'sleep'], cot3: [2, 2.2, 0.6, 'sleep'], night: [0.5, 0.45, 0.55], wardrobe: [1, 0.62, 2.2, 'wear'], mirror: [0.7, 0.12, 1.85, 'wear'],
  shoes: [1, 0.38, 1.1, 'wear'], shoewall: [2.2, 0.4, 2.1, 'wear'], ottoman: [0.9, 0.55, 0.45], fridge: [0.8, 0.7, 2, 'fridge'], stove: [0.8, 0.65, 0.92, 'cook'], sink: [1, 0.65, 0.92],
  counter: [1.2, 0.65, 0.92], pantry: [0.8, 0.6, 2.1, 'fridge'], island: [2, 1, 0.92, 'cook'], table2: [0.8, 0.8, 0.75, 'eat'], table4: [1.4, 0.9, 0.75, 'eat'], table6: [2, 1, 0.75, 'eat'],
  table8: [2.6, 1.1, 0.75, 'eat'], table10: [3.2, 1.2, 0.75, 'eat'], chair: [0.48, 0.48, 0.95], sofa: [2.1, 0.9, 0.85, 'sit'], sofa3: [2.6, 0.95, 0.85, 'sit'], arm: [0.9, 0.9, 0.9, 'sit'],
  coffee: [1.1, 0.6, 0.42], cabinet: [1.7, 0.45, 0.85, 'shelf'], vanity: [1.1, 0.5, 0.78, 'wear'], fire: [1.6, 0.55, 1.3, 'sit'], desk: [1.4, 0.7, 1.15, 'work'], dchair: [0.55, 0.55, 1],
  books: [1.1, 0.36, 2.05, 'read'], trophy: [1.5, 0.42, 1.95, 'trophy'], vitrine: [1.4, 0.5, 1.65, 'shelf'], shelf: [1.1, 0.4, 1.6, 'shelf'], tools: [1.2, 0.5, 2, 'tools'], rods: [0.9, 0.3, 1.85, 'tools'],
  pingpong: [1.5, 2.7, 0.78, 'play'], cue: [1.4, 2.5, 0.85, 'play'], foosball: [0.75, 1.4, 0.92, 'play'], chess: [0.8, 0.8, 0.75, 'play'], tread: [0.85, 1.8, 1.25, 'gym'], bench: [0.6, 1.4, 0.5, 'gym'],
  weights: [1.2, 0.45, 1.3, 'gym'], minis: [2.2, 1.1, 0.9, 'view'], tub: [1.7, 0.8, 0.6, 'wash'], rain: [0.95, 0.95, 2, 'wash'], wc: [0.42, 0.62, 0.75], basin: [0.7, 0.45, 0.9, 'wash'],
  plant: [0.5, 0.5, 1.3], lamp: [0.4, 0.4, 1.6], coat: [0.5, 0.5, 1.8], shoebench: [1.1, 0.4, 0.48], panel: [0.7, 0.12, 1.5, 'house'], mat: [1.2, 0.6, 0.02, 'exit'], rug: [2, 1.4, 0.01],
  chairs2: [1.6, 0.7, 0.9, 'view'], stairs: [1.1, 3, 2.6, 'stairs'], turntable: [4.6, 4.6, 0.25, 'car'], ddesk: [2.4, 0.8, 1.25, 'design'], swatch: [2.4, 0.12, 2, 'design'], chand: [1, 1, 0.01],
  seforim: [1.9, 0.4, 2.15, 'study'], toys: [1.2, 0.34, 0.8],
  statue: [0.7, 0.7, 1.9], piano: [1.5, 1.4, 1.1, 'play'], snack: [1.6, 0.6, 1.05, 'eat'],
};

// מה כתוב ליד כל פריט שאפשר לעשות בו משהו (HIN.KL / ACT_HE)
export const KL = {
  wardrobe: 'להתלבש — הארון', mirror: 'להתלבש — המראה', shoes: 'להתלבש — הנעליים', shoewall: 'להתלבש — קיר הנעליים', vanity: 'להתלבש — השידה', fridge: 'המקרר', pantry: 'המזווה',
  stove: 'לבשל', island: 'לבשל — האי', table2: 'לאכול', table4: 'לאכול', table6: 'לאכול', table8: 'לאכול', table10: 'לאכול', snack: 'לאכול — הבר', sofa: 'לשבת', sofa3: 'לשבת',
  arm: 'לשבת — הכורסה', fire: 'להתחמם ליד האח', desk: 'המחשב — המשרד שלי', books: 'יומן המשימות', trophy: 'ארון הגביעים', vitrine: 'להסתכל בוויטרינה', shelf: 'להסתכל במדף',
  cabinet: 'המזנון', tools: 'הציוד — ארון הכלים', rods: 'הציוד — החכות', pingpong: 'לשחק פינג־פונג', cue: 'לשחק ביליארד', foosball: 'לשחק כדורגל שולחן', chess: 'לשחק שחמט',
  piano: 'לנגן בפסנתר', tread: 'להתאמן — הליכון', bench: 'להתאמן — ספסל', weights: 'להתאמן — משקולות', minis: 'להסתכל בדגמים', tub: 'אמבטיה', rain: 'להתרענן', basin: 'לשטוף פנים',
  chairs2: 'המרפסת — הנוף', panel: 'לוח הבית', mat: 'לצאת', turntable: 'הסטודיו — עיצוב הרכב', ddesk: 'הסטודיו — עיצוב הבית', swatch: 'הסטודיו — עיצוב הבית',
  seforim: 'ארון ספרי הקודש — ללמוד',
  cot1: 'לישון', cot2: 'לישון', cot3: 'לישון', stairs: 'מדרגות',
};

// התבנית: מה כל חדר מקבל, לפי הסוג והרמה t
function tpl(type, t, ctx) {
  const A = ctx.w * ctx.h, I = [], add = (k, w, a, o) => I.push(Object.assign({ k, w, a: a || 'c' }, o || {}));
  switch (type) {
    case 'entry': add('mat', 'DOOR'); add('panel', 'S', 's'); add('coat', 'W', 's'); add('shoebench', 'E', 'e'); if (t >= 3) add('plant', 'N', 's'); if (t >= 6) add('statue', 'N', 'e'); if (t >= 7) add('chand', 'C'); if (t >= 2 && !ctx.display) add('shelf', 'N', 'c'); break;
    case 'hall': add('plant', 'N', 'e', { again: 1 }); if (t >= 5) add('lamp', 'S', 'e'); if (A > 9) add('cabinet', 'E', 'c', { again: 1, act: null, ws: [1, 0.7] }); if (A > 15) add('books', 'W', 'c', { again: 1, noWin: 1 }); if (A > 24) add('arm', 'S', 'c', { again: 1 }); break;
    case 'kitchen': add('fridge', 'N', 'e'); add('stove', 'N', 'c'); add('sink', 'N', 's', { ws: [1, 0.85] }); add('counter', 'N', 's'); add('counter', 'N', 'e'); if (t >= 4) add('pantry', 'S', 'e'); if (t >= 3 && A > 12.5) add('island', 'C'); if (t === 1) add('shelf', 'W', 'e'); break;
    case 'dining': add(t >= 8 ? 'table10' : t >= 6 ? 'table8' : t >= 4 ? 'table6' : t >= 2 ? 'table4' : 'table2', 'C', null, { alt: ['table8', 'table6', 'table4', 'table2'].slice(t >= 8 ? 0 : t >= 6 ? 1 : t >= 4 ? 2 : 3) }); if (t >= 5) add('snack', 'N', 'c'); if (t >= 6) add('chand', 'C'); add('plant', 'S', 'e'); break;
    // הסלון: הספה לאורך הקיר הדרומי והשולחן הקטן לידה — באמצע נשאר שטח פנוי (כ-3×3 מ') לאורחים ולאירועים
    case 'living': add('cabinet', 'N', 'c'); add(t >= 4 ? 'sofa3' : 'sofa', 'S', 'c', { centre: { face: 'N', oy: 0.2 } }); add('coffee', 'BESIDE'); add('rug', 'C', null, { oy: 0 }); if (t >= 2) add('arm', 'E', 'c'); if (t >= 5) add('fire', 'W', 'c'); if (t >= 8) add('piano', 'W', 's'); add('seforim', 'W', 'c', { again: 1, noWin: 1, ws: [1, 0.78, 0.58] }); if (t >= 6) add('books', 'S', 's'); add('plant', 'N', 's'); add('lamp', 'S', 'e'); if (t >= 7) add('chand', 'C'); break;
    case 'lounge': add('books', 'N', 'c'); add('sofa', 'C', null, { face: 'N', oy: 0.15 }); add('coffee', 'C', null, { oy: -0.08 }); add('rug', 'C'); if (t >= 7) add('chess', 'S', 'c'); add('plant', 'N', 'e'); if (A > 20) { add('arm', 'E', 'c', { again: 1 }); add('cabinet', 'W', 'c', { again: 1, act: null }); } if (A > 32) { add('arm', 'E', 's', { again: 1 }); add('lamp', 'E', 'e', { again: 1 }); add('seforim', 'N', 's', { again: 1, noWin: 1 }); } break;
    case 'master': add(t >= 5 ? 'cot3' : t >= 2 ? 'cot2' : 'cot1', 'N', 'c', { night: 1, alt: ['cot2', 'cot1'] }); add('rug', 'C', null, { oy: 0.25 }); if (!ctx.closet) { add('wardrobe', 'E', 's'); add('mirror', 'E', 'e'); } if (t >= 5 && ctx.h >= 3.8) add('vanity', 'S', 'c'); if (t >= 4 && ctx.w >= 4.6) add('arm', 'W', 'e'); add('lamp', 'S', 's'); break;
    case 'guest': add('cot2', 'N', 'c', { night: 1, alt: ['cot1'] }); add('wardrobe', 'E', 's'); add('rug', 'C', null, { oy: 0.25 }); add('plant', 'S', 'e'); if (ctx.kids) add('toys', 'W', 'c', { again: 1, ws: [1, 0.68] }); break;
    case 'closet': { const n = Math.max(2, Math.min(6, Math.floor((ctx.w - 0.6) / 1.05))); for (let i = 0; i < n; i++) add('wardrobe', 'N', i % 2 ? 'e' : 's', i ? { again: 1, noWin: 1 } : {}); add('mirror', 'W', 'c'); add('ottoman', 'C'); if (t >= 3) add('shoes', 'E', 's'); if (t >= 6) add('shoewall', 'S', 'c', { again: 1, noWin: 1 }); if (t >= 5) add('shoes', 'E', 'e'); break; }
    case 'wet': if (t >= 3 && ctx.w >= 2.55) add('tub', 'W', 's'); else add('rain', 'W', 's'); add('basin', 'N', 'e'); add('wc', 'E', 'e'); add('plant', 'S', 'e'); if (t >= 5 && ctx.w * ctx.h > 13) add('rain', 'W', 'e', { act: null, opt: 1 }); break;
    case 'office': add('desk', 'N', 'c', { chair: 1 }); add('books', 'W', 'e', { again: 1, noWin: 1 }); if (t >= 3) add('trophy', 'E', 's', { again: 1, noWin: 1 }); add('plant', 'S', 'e'); break;
    case 'storage': add('tools', 'N', 's'); add('rods', 'N', 'e'); add('shelf', 'E', 's'); if (t >= 5) add('shelf', 'W', 'e'); break;
    case 'game': if (t >= 5) add('cue', 'C'); else add('pingpong', 'C'); if (t >= 6) add('foosball', 'N', 's'); add('chess', 'S', 'c'); add('plant', 'S', 'e'); if (A > 24) { add('sofa', 'W', 'c', { again: 1 }); add('cabinet', 'E', 'c', { again: 1, act: null }); } if (A > 45) { add('arm', 'W', 's', { again: 1 }); add('arm', 'W', 'e', { again: 1 }); add('books', 'N', 'e', { again: 1, noWin: 1 }); } break;
    case 'gym': add('tread', 'N', 's'); add('bench', 'C'); add('weights', 'N', 'e'); add('mirror', 'E', 'c', { act: null }); break;
    case 'hobby': add('minis', 'C'); add('vitrine', 'N', 's'); add('vitrine', 'N', 'e'); add('shelf', 'E', 'c'); add('plant', 'S', 'e'); break;
    case 'library': add('books', 'N', 's'); add('books', 'N', 'e'); add('books', 'E', 'c'); add('arm', 'C', null, { ox: -0.15 }); add('lamp', 'C', null, { ox: 0.12 }); break;
    case 'trophy': add('trophy', 'N', 's'); add('trophy', 'N', 'e'); if (ctx.w >= 5) add('trophy', 'N', 'c'); add('statue', 'C'); add('plant', 'S', 'e'); break;
    case 'display': add('vitrine', 'N', 's'); add('vitrine', 'N', 'e'); add('vitrine', 'E', 'c'); add('vitrine', 'W', 'c'); add('statue', 'C'); break;
    case 'balcony': case 'terrace': add('chairs2', 'C'); add('plant', 'N', 'e'); if (type === 'terrace') { add('plant', 'N', 's'); add('chairs2', 'C', null, { ox: 0.25 }); } break;
    case 'studio': add('mat', 'DOOR'); add('turntable', 'C', null, { ox: -0.12 }); add('ddesk', 'N', 'e'); add('swatch', 'N', 's'); add('shelf', 'E', 'c'); add('plant', 'S', 'e'); break;
    default: break;
  }
  return I;
}

// site: { W, D, doorX, st, floors, pal } (מ-layout), t — רמת הפנים, f — הקומה
export function gen(site, t, f, deco = null) {
  const rooms0 = site.floors[f];
  if (!rooms0) return null;
  const W = site.W, D = site.D, doorX = site.doorX, nf = site.floors.length;
  const P = paint(Object.assign({}, PAL[site.pal || t]), deco);
  const rooms = rooms0.map((r, i) => ({ i, t: r[0], x0: r[1], y0: r[2], x1: r[3], y1: r[4], he: r[5] || ROOM_NAME[r[0]] || r[0] }));
  const has = (k) => rooms.some((r) => r.t === k) || site.floors.some((fl) => fl.some((r) => r[0] === k));
  // הצלעות המשותפות
  const E = [];
  for (let a = 0; a < rooms.length; a++) for (let c = a + 1; c < rooms.length; c++) {
    const A = rooms[a], B = rooms[c];
    let e = null;
    if (Math.abs(A.x1 - B.x0) < 1e-6 || Math.abs(B.x1 - A.x0) < 1e-6) { const x = Math.abs(A.x1 - B.x0) < 1e-6 ? A.x1 : A.x0, y0 = Math.max(A.y0, B.y0), y1 = Math.min(A.y1, B.y1); if (y1 - y0 >= 0.05) e = { v: 1, x, y0, y1, small: y1 - y0 < 0.99 }; }
    else if (Math.abs(A.y1 - B.y0) < 1e-6 || Math.abs(B.y1 - A.y0) < 1e-6) { const y = Math.abs(A.y1 - B.y0) < 1e-6 ? A.y1 : A.y0, x0 = Math.max(A.x0, B.x0), x1 = Math.min(A.x1, B.x1); if (x1 - x0 >= 0.05) e = { v: 0, y, x0, x1, small: x1 - x0 < 0.99 }; }
    if (e) { e.a = A; e.b = B; E.push(e); }
  }
  const pair = (e, p, q) => (e.a.t === p && e.b.t === q) || (e.a.t === q && e.b.t === p);
  for (const e of E) {
    const open = pair(e, 'kitchen', 'dining') || (t <= 3 && (pair(e, 'dining', 'living') || pair(e, 'kitchen', 'living'))) || (t <= 1 && pair(e, 'kitchen', 'living'));
    const door = CIRC[e.a.t] || CIRC[e.b.t] || pair(e, 'master', 'closet') || pair(e, 'master', 'wet') || pair(e, 'dining', 'living') || pair(e, 'kitchen', 'living');
    e.k = e.small ? 'wall' : open ? 'open' : door ? 'door' : 'wall'; // חפיפה קצרה ממטר — תמיד קיר (פעם נשאר שם רווח בלי קיר)
  }
  // הארמון, קומת הגג: היציאה למרפסת הגג — מאולם המשחקים, דרך דלתות הזכוכית שבקיר החיצוני
  const roofT = site.type === 'PH8' && f === 2;
  if (roofT) for (const e of E) if (e.a.t === 'terrace' || e.b.t === 'terrace') { const o = e.a.t === 'terrace' ? e.b : e.a; e.k = o.t === 'game' ? 'door' : 'wall'; e.at = 6.2; e.ext = 1; }
  // מקום הדלת על כל גבול: האמצע — אלא אם גרם המדרגות (או הפתח שלו) עומד מולה וחוסם אותה; אז המקום הפנוי הקרוב, ואם אין — אין שם דלת
  // (r4: ברמות 2–8 היו חדרים שלמים שאי אפשר להיכנס אליהם)
  const wells = [];
  if (site.st) for (const q of [f, f - 1]) if (q >= 0 && q < nf - 1) { const o = q * (site.st[2] + 0.12); wells.push([site.st[0] + o, site.st[1], site.st[0] + o + site.st[2], site.st[1] + site.st[3]]); }
  const spot = (e) => {
    const lo = (e.v ? e.y0 : e.x0) + 0.5, hi = (e.v ? e.y1 : e.x1) - 0.5, mid = e.at || (lo + hi) / 2, L = e.v ? e.x : e.y;
    const bad = (m) => wells.some((w) => { const [c0, c1, a0, a1] = e.v ? [w[0], w[2], w[1], w[3]] : [w[1], w[3], w[0], w[2]]; const side = e.v ? 0.55 : 0.35; return L > c0 - side && L < c1 + side && m + 0.3 > a0 && m - 0.3 < a1; });
    for (let d = 0; d < 6; d += 0.1) for (const m of d ? [mid + d, mid - d] : [mid]) if (m >= lo - 1e-6 && m <= hi + 1e-6 && !bad(m)) return m;
    return null;
  };
  for (const e of E) { e.m = e.small ? null : spot(e); if (e.k === 'door' && e.m == null) e.k = 'wall'; }
  const PRI = { hall: 0, entry: 1, master: 2, guest: 3, living: 4, lounge: 5, closet: 6, office: 7, kitchen: 8 };
  // מאיפה פותחים דלת לחדר שאין אליו דרך: קודם מסדרון ואזורים משותפים, ורק בסוף דרך חדר שינה, מחסן או אמבטיה
  const VIA = { hall: 0, entry: 1, living: 2, lounge: 3, closet: 4, trophy: 6, game: 6, hobby: 6, office: 7, library: 7, dining: 7.5, kitchen: 8, master: 9, guest: 10, storage: 25, wet: 30 }, via = (q) => VIA[q.t] ?? 9;
  for (const r of rooms) {
    if (r.t !== 'wet' && r.t !== 'storage') continue;
    const ds = E.filter((e) => e.k !== 'wall' && (e.a === r || e.b === r));
    if (ds.length < 2) continue;
    ds.sort((p, q) => { const o = (e) => (e.a === r ? e.b : e.a); return (PRI[o(p).t] ?? 9) - (PRI[o(q).t] ?? 9); });
    for (const e of ds.slice(1)) e.k = 'wall';
  }
  for (const e of E) if (e.a.t === 'balcony' || e.b.t === 'balcony') { const o = e.a.t === 'balcony' ? e.b : e.a; const q = e.v ? null : (site.openings || []).find((w) => w.f === f && w.kind === 'french' && w.a > e.x0 - 0.1 && w.b < e.x1 + 0.1); e.k = q ? 'door' : 'wall'; e.m = q ? (q.a + q.b) / 2 : null; e.fixed = 1; } // דלת המרפסת — במקום של דלת הזכוכית האמיתית
  const st0 = rooms.find((r) => r.t === 'entry') || rooms.find((r) => r.t === 'hall') || rooms[0], seen = new Set([st0]);
  let grow = true;
  while (grow) {
    grow = false;
    for (const e of E) { if (e.k === 'wall') continue; const A = seen.has(e.a), B = seen.has(e.b); if (A !== B) { seen.add(A ? e.b : e.a); grow = true; } }
    if (!grow) { const r = rooms.find((q) => !seen.has(q)); if (r) { const o = (q) => (q.a === r ? q.b : q.a), e = E.filter((q) => q.k === 'wall' && q.m != null && !q.ext && !q.fixed && ((q.a === r && seen.has(q.b)) || (q.b === r && seen.has(q.a)))).sort((p, q) => via(o(p)) - via(o(q)))[0]; if (e) { e.k = 'door'; grow = true; } } }
  }
  const unreach = rooms.filter((r) => !seen.has(r)).map((r) => r.he);
  // השוליים של כל חדר: קיר פנימי — חצי עובי; קיר חיצוני — עד הציפוי הפנימי
  const eq = (a, b) => Math.abs(a - b) < 1e-6;
  for (const r of rooms) {
    const out = r.t === 'balcony' || r.t === 'terrace', H = WT / 2;
    r.mN = !out && eq(r.y0, 0) ? EXT_IN : H; r.mS = !out && eq(r.y1, D) ? EXT_IN : H; r.mW = !out && eq(r.x0, 0) ? EXT_IN : H; r.mE = !out && eq(r.x1, W) ? EXT_IN : H;
    if (roofT && !out) { if (eq(r.y1, 7) && r.x0 < 12.3) r.mS = EXT_IN; if (eq(r.x0, 12.4) && r.y0 > 6.9) r.mW = EXT_IN; }
  }
  const front = f === 0 ? { x: doorX, y: D, a: doorX - DW / 2, b: doorX + DW / 2 } : null;
  // הקירות הפנימיים (המשותפים) — עם הדלת שלהם; הקירות החיצוניים בנויים כבר במעטפת (רק מעקה במרפסת)
  let gaps = [], walls = [];
  const seg = (x0, y0, x1, y1, o) => { if (Math.hypot(x1 - x0, y1 - y0) > 0.02) walls.push(Object.assign({ x0, y0, x1, y1 }, o)); };
  const cut = (x0, y0, x1, y1, gs, o) => {
    const v = Math.abs(x1 - x0) < 1e-6;
    let s = v ? y0 : x0;
    const e = v ? y1 : x1;
    for (const g of gs.slice().sort((p, q) => p[0] - q[0])) { if (g[1] <= s || g[0] >= e) continue; if (v) seg(x0, s, x0, g[0], o); else seg(s, y0, g[0], y0, o); s = g[1]; }
    if (v) seg(x0, s, x0, e, o); else seg(s, y0, e, y0, o);
  };
  const raise = () => {
    gaps = []; walls = [];
    for (const e of E) {
      e.g = null;
      if (e.k === 'door') { const m = e.m ?? (e.at || (e.v ? e.y0 + e.y1 : e.x0 + e.x1) / 2); e.g = [m - DW / 2, m + DW / 2]; gaps.push(e.v ? { v: 1, x: e.x, a: e.g[0], b: e.g[1], r: [e.a, e.b] } : { v: 0, y: e.y, a: e.g[0], b: e.g[1], r: [e.a, e.b], ext: e.ext }); }
      if (e.k === 'open') continue;
      const o = { k: 'in', bal: e.a.t === 'balcony' || e.b.t === 'balcony' || !!e.ext };
      if (e.v) cut(e.x, e.y0, e.x, e.y1, e.g ? [e.g] : [], o); else cut(e.x0, e.y, e.x1, e.y, e.g ? [e.g] : [], o);
    }
  };
  // בדיקת ההליכה בבית הריק (קירות, דלתות וגרם המדרגות): חדר שאין אליו דרך — מקבל דלת לחדר שכן שיש אליו
  let start = null;
  if (f > 0 && site.st) { const w = wells[wells.length - 1], n = (f - 1) % 2 === 0; start = [(w[0] + w[2]) / 2, n ? w[1] - 0.3 : w[3] + 0.4]; }
  for (let n = 0; n < 7; n++) {
    raise();
    const lost = reach({ W, D, rooms: rooms.filter((q) => q.t !== 'balcony' && q.t !== 'terrace'), walls, items: [], front, start, wells }).lost;
    if (!lost.size) break;
    const c = E.filter((e) => e.k === 'wall' && e.m != null && !e.ext && !e.fixed && lost.has(e.a) !== lost.has(e.b)).map((e) => { const o = lost.has(e.a) ? e.b : e.a; return [e, via(o)]; }).sort((p, q) => p[1] - q[1])[0];
    if (!c) break;
    c[0].k = 'door';
  }
  // צלעות חיצוניות (לבדיקת ההליכה ולמעקים במרפסת)
  const outer = [];
  for (const r of rooms) {
    const sides = [['N', r.x0, r.y0, r.x1, r.y0], ['S', r.x0, r.y1, r.x1, r.y1], ['W', r.x0, r.y0, r.x0, r.y1], ['E', r.x1, r.y0, r.x1, r.y1]];
    for (const [sd, x0, y0, x1, y1] of sides) {
      const v = sd === 'W' || sd === 'E', cov = [];
      for (const q of rooms) {
        if (q === r) continue;
        if (v) { if (Math.abs((sd === 'W' ? q.x1 : q.x0) - x0) < 1e-6) { const a = Math.max(y0, q.y0), b = Math.min(y1, q.y1); if (b > a) cov.push([a, b]); } }
        else if (Math.abs((sd === 'N' ? q.y1 : q.y0) - y0) < 1e-6) { const a = Math.max(x0, q.x0), b = Math.min(x1, q.x1); if (b > a) cov.push([a, b]); }
      }
      const gs = cov.slice();
      if (front && sd === 'S' && Math.abs(y0 - D) < 1e-6 && front.a >= x0 - 1e-6 && front.b <= x1 + 1e-6 && r.t !== 'balcony') gs.push([front.a, front.b]);
      const rail = (r.t === 'balcony' || r.t === 'terrace') && sd !== 'N';
      const before = walls.length;
      cut(x0, y0, x1, y1, gs, { k: 'out', side: sd, rail, room: r.t });
      for (const w of walls.splice(before)) outer.push(w);
    }
  }
  // חלון, דלת זכוכית או גבול פתוח (בלי קיר) מאחורי פריט שנשען על קיר חיצוני
  const line = (r, sd) => (sd === 'N' ? r.y0 : sd === 'S' ? r.y1 : sd === 'W' ? r.x0 : r.x1);
  const winBehind = (r, sd, c) => E.some((e) => e.k === 'open' && (e.a === r || e.b === r) && !!e.v === (sd === 'E' || sd === 'W') && eq(e.v ? e.x : e.y, line(r, sd)) && (e.v ? e.y0 < c.y1 && e.y1 > c.y0 : e.x0 < c.x1 && e.x1 > c.x0)) || (sd === 'N' ? eq(r.y0, 0) : sd === 'S' ? eq(r.y1, D) : sd === 'W' ? eq(r.x0, 0) : eq(r.x1, W)) && (site.openings || []).some((o) => o.f === f && o.side === sd && (sd === 'N' || sd === 'S' ? o.a < c.x1 + 0.1 && o.b > c.x0 - 0.1 : o.a < c.y1 + 0.1 && o.b > c.y0 - 0.1));
  // הריהוט
  const items = [], stairs = site.st ? { x0: site.st[0], y0: site.st[1], x1: site.st[0] + site.st[2], y1: site.st[1] + site.st[3] } : null;
  const solid = (it) => !(it.k === 'rug' || it.k === 'mat' || it.k === 'chand' || it.k === 'panel' || it.k === 'swatch');
  const clear = [];
  for (const g of gaps) {
    const m = (g.a + g.b) / 2;
    for (const r of g.r) {
      if (r.t === 'balcony') { clear.push({ x0: m - 0.5, y0: g.y, x1: m + 0.5, y1: g.y + 0.45 }); continue; }
      if (g.v) { const left = r.x1 <= g.x + 1e-6; clear.push({ x0: left ? g.x - 1.15 : g.x, y0: m - 0.62, x1: left ? g.x : g.x + 1.15, y1: m + 0.62 }); }
      else { const up = r.y1 <= g.y + 1e-6; clear.push({ x0: m - 0.62, y0: up ? g.y - 1.15 : g.y, x1: m + 0.62, y1: up ? g.y : g.y + 1.15 }); }
    }
  }
  // החלונות של הקירות החיצוניים (דלתות זכוכית / מרפסת) — גם לפניהן שטח פנוי
  for (const o of site.openings || []) {
    if (o.f !== f || (o.kind !== 'french' && o.kind !== 'garden')) continue;
    if (o.side === 'S') clear.push({ x0: o.a - 0.1, y0: D - 1.1, x1: o.b + 0.1, y1: D });
    else if (o.side === 'N') clear.push({ x0: o.a - 0.1, y0: 0, x1: o.b + 0.1, y1: 1.1 });
    else if (o.side === 'E') clear.push({ x0: W - 1.1, y0: o.a - 0.1, x1: W, y1: o.b + 0.1 });
    else clear.push({ x0: 0, y0: o.a - 0.1, x1: 1.1, y1: o.b + 0.1 });
  }
  if (front) clear.push({ x0: front.a - 0.15, y0: D - 1.25, x1: front.b + 0.15, y1: D });
  if (stairs) { clear.push({ x0: stairs.x0 - 0.1, y0: stairs.y1, x1: stairs.x1 + 0.1, y1: stairs.y1 + 0.9 }); clear.push({ x0: stairs.x0 - 0.1, y0: stairs.y0 - 0.9, x1: stairs.x1 + 0.1, y1: stairs.y0 }); clear.push(Object.assign({}, stairs)); }
  const hit = (a, b) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.y0 < b.y1 - 1e-6 && a.y1 > b.y0 + 1e-6;
  const free = (q, r) => q.x0 >= r.x0 + r.mW - 1e-6 && q.x1 <= r.x1 - r.mE + 1e-6 && q.y0 >= r.y0 + r.mN - 1e-6 && q.y1 <= r.y1 - r.mS + 1e-6 && !items.some((o) => solid(o) && solid(q) && hit(o, q)) && !clear.some((c) => solid(q) && hit(c, q));
  if (stairs && (f < nf - 1 || f > 0)) {
    const r = rooms.find((q) => (stairs.x0 + stairs.x1) / 2 > q.x0 && (stairs.x0 + stairs.x1) / 2 < q.x1 && (stairs.y0 + stairs.y1) / 2 > q.y0 && (stairs.y0 + stairs.y1) / 2 < q.y1);
    if (r) items.push({ k: 'stairs', act: 'stairs', room: r.i, h: 2.6, x0: stairs.x0, y0: stairs.y0, x1: stairs.x1, y1: stairs.y1, face: 'S', up: f < nf - 1, down: f > 0 });
  }
  const avoid = deco && deco.plan && rooms.some((r) => r.t === 'living') ? Array.from({ length: deco.plan }, (_, p) => { const g = gen(site, t, f, { ...deco, plan: p || undefined }), i = g.rooms.findIndex((r) => r.t === 'living'); return g.items.find((q) => /^sofa/.test(q.k) && q.room === i); }).filter(Boolean) : null; // הספה בסידורים הקודמים
  const kidsRoom = rooms.find((r) => r.t === 'guest'); // חדר ילדים: החדר הקטן הראשון בקומה
  for (const r of rooms) {
    const rw = r.x1 - r.x0, rh = r.y1 - r.y0, ctx = { w: rw, h: rh, closet: has('closet'), display: has('display'), kids: kidsRoom === r }, list = arrange(r.t, tpl(r.t, t, ctx), deco, avoid);
    const later = new Set(['mirror', 'wardrobe', 'shelf', 'desk', 'basin', 'arm', 'trophy', 'tools', 'vitrine', 'cot1', 'cot2', 'cot3', 'vanity', 'chairs2']);
    for (const s0 of list) {
     let done = false;
     // הניסיונות: כמו בתבנית, אחר כך החלופות (מיטה/שולחן קטנים יותר), אי מוקטן, ולבסוף קיר אחר (r4: כשהקיר החיצוני בעוביו האמיתי צפוף יותר; again — סיבוב שני, אחרי שכל החדר סודר)
     const tries = [s0, ...(s0.alt || []).map((k) => Object.assign({}, s0, { k }))];
     if (s0.back) { for (const w of s0.back) tries.push(Object.assign({}, s0, { w, face: w === 'C' ? 'N' : undefined, a: 'c' })); tries.push(Object.assign({}, s0, { avoid: null }), Object.assign({}, s0, { w: 'S', face: undefined, avoid: null })); } // סידור של השחקן שלא נכנס בחדר הזה
     if (s0.centre) tries.push(Object.assign({}, s0, { w: 'E' }), Object.assign({}, s0, { w: 'C' }, s0.centre));
     if (s0.k === 'island') tries.push(Object.assign({}, s0, { sc: 0.72 }), Object.assign({}, s0, { sc: 0.55 }));
     if (s0.again) for (const w of 'NESW') if (w !== s0.w) tries.push(Object.assign({}, s0, { w }));
     if (s0.ws) { const base = tries.splice(0); for (const q of s0.ws) for (const b of base) tries.push(Object.assign({}, b, { wk: q })); } // רוחב קטן יותר — רק אחרי שכל הקירות נוסו
     for (const s of tries) {
      const d0 = K[s.k];
      if (!d0) break;
      let [w, d, h, act] = d0;
      if (s.sc) { w *= s.sc; d *= s.sc; }
      if (s.wk) w *= s.wk;
      const it = { k: s.k, act: ('act' in s) ? s.act : (act || null), room: r.i, h, opt: !!s.again || !!s.opt || s.w === 'BESIDE' || (s !== s0 && /^table/.test(s.k)) };
      const put = (q) => { Object.assign(it, q); if (!free(it, r) && !(s.w === 'DOOR')) return false; items.push(it); return true; };
      if (s.w === 'DOOR') { if (!front || !(front.x >= r.x0 && front.x <= r.x1 && Math.abs(r.y1 - D) < 1e-6)) continue; put({ x0: front.x - w / 2, y0: D - d - 0.05, x1: front.x + w / 2, y1: D - 0.05, face: 'N' }); continue; }
      const cands = [], stp = 0.2;
      if (s.w === 'BESIDE') { // שולחן קטן: ליד הספה (על אותו קיר), ליד הכורסה, או לפני הספה
        const so = items.find((q) => q.room === r.i && /^sofa/.test(q.k)), k = 0.62;
        if (so) { const y1 = so.y1 - 0.05; if (so.face === 'W') { const x1 = so.x1 - 0.05; cands.push({ x0: x1 - d, x1, y0: so.y1 + 0.08, y1: so.y1 + 0.08 + k, face: 'W' }, { x0: x1 - d, x1, y0: so.y0 - 0.08 - k, y1: so.y0 - 0.08, face: 'W' }, { x0: so.x0 - 0.42 - d, x1: so.x0 - 0.42, y0: (so.y0 + so.y1 - w) / 2, y1: (so.y0 + so.y1 + w) / 2, face: 'W' }); } else cands.push({ x0: so.x1 + 0.08, x1: so.x1 + 0.08 + k, y0: y1 - d, y1, face: 'N' }, { x0: so.x0 - 0.08 - k, x1: so.x0 - 0.08, y0: y1 - d, y1, face: 'N' }, { x0: (so.x0 + so.x1 - w) / 2, x1: (so.x0 + so.x1 + w) / 2, y0: so.y0 - 0.42 - d, y1: so.y0 - 0.42, face: 'S' }); }
      } else if (s.w === 'C') {
        if (s.face === 'E' || s.face === 'W') [w, d] = [d, w];
        const cx = (r.x0 + r.mW + r.x1 - r.mE) / 2 + (s.ox || 0) * rw, cy = s.k === 'island' ? r.y0 + r.mN + 0.67 + 1.0 + d / 2 : (r.y0 + r.mN + r.y1 - r.mS) / 2 + (s.oy || 0) * rh; // האי — מטר מהארונות, והדרום פנוי
        for (const [dx, dy] of [[0, 0], [0, 0.4], [0, -0.4], [0.4, 0], [-0.4, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], [0, 0.8], [0, -0.8], [0.8, 0], [-0.8, 0]]) cands.push({ x0: cx - w / 2 + dx, y0: cy - d / 2 + dy, x1: cx + w / 2 + dx, y1: cy + d / 2 + dy, face: s.face || 'S' });
      } else {
        const v = s.w === 'E' || s.w === 'W', ww = w, dd = d, lo = (v ? r.y0 + r.mN : r.x0 + r.mW) + 0.05, hi = (v ? r.y1 - r.mS : r.x1 - r.mE) - 0.05 - ww, pos = [];
        if (hi < lo) continue;
        const mid = (lo + hi) / 2;
        if (s.a === 's') for (let p = lo; p <= hi + 1e-6; p += stp) pos.push(p);
        else if (s.a === 'e') for (let p = hi; p >= lo - 1e-6; p -= stp) pos.push(p);
        else { pos.push(mid); for (let k = 1; k < 60; k++) { if (mid + k * stp <= hi) pos.push(mid + k * stp); if (mid - k * stp >= lo) pos.push(mid - k * stp); } }
        for (const p of pos) {
          if (s.w === 'N') cands.push({ x0: p, y0: r.y0 + r.mN + 0.02, x1: p + ww, y1: r.y0 + r.mN + 0.02 + dd, face: 'S' });
          else if (s.w === 'S') cands.push({ x0: p, y0: r.y1 - r.mS - 0.02 - dd, x1: p + ww, y1: r.y1 - r.mS - 0.02, face: 'N' });
          else if (s.w === 'W') cands.push({ x0: r.x0 + r.mW + 0.02, y0: p, x1: r.x0 + r.mW + 0.02 + dd, y1: p + ww, face: 'E' });
          else cands.push({ x0: r.x1 - r.mE - 0.02 - dd, y0: p, x1: r.x1 - r.mE - 0.02, y1: p + ww, face: 'W' });
        }
      }
      if (s.w !== 'C' && s.w !== 'BESIDE' && TALL.has(s.k)) { const q = cands.map((c) => winBehind(r, s.w, c)); cands.splice(0, cands.length, ...cands.filter((c, i) => !q[i]), ...cands.filter((c, i) => q[i])); } // רהיט גבוה — קודם לא מול חלון
      let ok = false;
      for (const c of cands) if (!(s.avoid && s.avoid.some((q) => q.face === c.face && Math.hypot(q.x0 - c.x0, q.y0 - c.y0) < 0.7)) && !(s.noWin && winBehind(r, s.w, c)) && put(c)) { ok = true; break; }
      if (!ok) continue; // החלופה הבאה (מיטה קטנה יותר)
      if (it.k === 'panel' || it.k === 'mirror') { const F = it.face, dd = 0.85; clear.push(F === 'N' ? { x0: it.x0 - 0.1, y0: it.y0 - dd, x1: it.x1 + 0.1, y1: it.y0 } : F === 'S' ? { x0: it.x0 - 0.1, y0: it.y1, x1: it.x1 + 0.1, y1: it.y1 + dd } : F === 'E' ? { x0: it.x1, y0: it.y0 - 0.1, x1: it.x1 + dd, y1: it.y1 + 0.1 } : { x0: it.x0 - dd, y0: it.y0 - 0.1, x1: it.x0, y1: it.y1 + 0.1 }); }
      if (s.night && it.face === 'S') for (const sx of [-1, 1]) { const q = { k: 'night', act: null, room: r.i, h: K.night[2], face: 'S', y0: it.y0, y1: it.y0 + K.night[1] }; q.x0 = sx < 0 ? it.x0 - 0.06 - K.night[0] : it.x1 + 0.06; q.x1 = q.x0 + K.night[0]; if (free(q, r)) items.push(q); }
      if (/^table/.test(it.k)) {
        const tw = it.x1 - it.x0, nx = Math.max(1, Math.round(tw / 0.75)), cw = K.chair[0];
        for (const sd of [-1, 1]) for (let k = 0; k < nx; k++) { const cx = it.x0 + (tw * (k + 0.5)) / nx, q = { k: 'chair', act: null, room: r.i, h: K.chair[2], face: sd < 0 ? 'S' : 'N', x0: cx - cw / 2, x1: cx + cw / 2, y0: sd < 0 ? it.y0 - 0.05 - cw : it.y1 + 0.05, y1: sd < 0 ? it.y0 - 0.05 : it.y1 + 0.05 + cw, seat: it }; if (free(q, r)) items.push(q); }
        for (const sx of [-1, 1]) { const cy = (it.y0 + it.y1) / 2, q = { k: 'chair', act: null, room: r.i, h: K.chair[2], face: sx < 0 ? 'E' : 'W', y0: cy - cw / 2, y1: cy + cw / 2, x0: sx < 0 ? it.x0 - 0.05 - cw : it.x1 + 0.05, x1: sx < 0 ? it.x0 - 0.05 : it.x1 + 0.05 + cw, seat: it }; if (free(q, r)) items.push(q); }
      }
      // שולחן בלי אף כיסא — אי אפשר לשבת לידו (הבית הקטן, פנים 4–8): שולחן קטן יותר
      if (/^table/.test(it.k) && !items.some((q) => q.seat === it) && s !== tries[tries.length - 1]) { items.splice(items.indexOf(it), 1); continue; }
      if (s.chair) { const q = { k: 'dchair', act: null, room: r.i, h: K.dchair[2], face: 'N', x0: (it.x0 + it.x1) / 2 - 0.28, x1: (it.x0 + it.x1) / 2 + 0.28, y0: it.y1 + 0.08, y1: it.y1 + 0.64 }; if (free(q, r)) items.push(q); }
      if (it.k === 'island' || it.k === 'snack') { const q0 = it.y1 + 0.06, nn = it.k === 'snack' ? 2 : 3; for (let k = 0; k < nn; k++) { const cx = it.x0 + ((it.x1 - it.x0) * (k + 0.5)) / nn, q = { k: 'chair', act: null, room: r.i, h: 0.9, stool: 1, face: 'N', x0: cx - 0.2, x1: cx + 0.2, y0: q0, y1: q0 + 0.4 }; if (free(q, r)) items.push(q); } }
      done = true;
      break; // הוצב
     }
     if (!done && !s0.again && later.has(s0.k)) list.push(Object.assign({}, s0, { again: 1 }));
    }
  }
  // נקודות הפעולה: מסביב לכל פריט עם פעולה (הצד הפתוח קודם); הראשונה שאפשר להגיע אליה מהדלת / מהמדרגות
  const G0 = { W, D, rooms, walls: walls.concat(outer.filter((w) => !w.rail)), items, front, stairs, start, wells, gaps };
  const NEED = new Set(['sleep', 'fridge', 'cook', 'wash', 'eat']);
  const solve = () => {
    let lost = 0, val = 0, miss = 0;
    const plan = [], RC = reach(G0);
    for (const it of items) {
      const act = it.act || it.noAp;
      if (!act) continue;
      const cx = (it.x0 + it.x1) / 2, cy = (it.y0 + it.y1) / 2, F = it.face, g = 0.42, Cc = [];
      if (it.k === 'stairs') Cc.push([cx, it.y1 + 0.42], [it.x1 + 0.4, it.y1 - 0.35], [it.x0 - 0.4, it.y1 - 0.35], [cx, it.y0 - 0.42]);
      else if (it.k === 'mat') Cc.push([cx, it.y0 + 0.1]);
      else if (/^table|^snack$/.test(it.k)) { for (const ch of items.filter((q) => q.seat === it || (it.k === 'snack' && q.stool && q.y0 >= it.y1 - 0.01 && q.x0 >= it.x0 - 0.01 && q.x1 <= it.x1 + 0.01))) Cc.push([(ch.x0 + ch.x1) / 2, (ch.y0 + ch.y1) / 2, ch]); }
      else { const sides = { S: [cx, it.y1 + g], N: [cx, it.y0 - g], E: [it.x1 + g, cy], W: [it.x0 - g, cy] }; const ord = F === 'S' ? 'SEWN' : F === 'N' ? 'NEWS' : F === 'E' ? 'ENSW' : 'WNSE'; for (const ch of ord) Cc.push(sides[ch]); }
      const c = Cc.find((p) => RC.can(p[0], p[1]) && (p[2] || !blocked(G0, p[0], p[1], 0.25)));
      if (c) val += NEED.has(act) ? 10 : 1; else { miss++; if (NEED.has(act)) lost++; }
      plan.push([it, it.k === 'mat' ? 'exit' : act, c]);
    }
    return { RC, plan, lost, val: val - RC.rooms.length * 5, miss };
  };
  let sol = solve();
  // פריט שנוסף בסיבוב השני (או שולחן חלופי) וחוסם מיטה / מטבח / אוכל — יורד
  // האי במטבח צר חוסם את הכיריים או את המקרר — אי קטן יותר, מעט דרומה
  const isl = items.find((it) => it.k === 'island');
  if (sol.lost && isl) {
    const was = { ...isl }, r = rooms[isl.room], cx = (isl.x0 + isl.x1) / 2, w2 = (isl.x1 - isl.x0) / 2, d2 = (isl.y1 - isl.y0) / 2, cy = (isl.y0 + isl.y1) / 2;
    const stools = items.filter((q) => q.stool && q.room === isl.room && q.y0 >= isl.y1 - 0.01 && q.y0 < isl.y1 + 0.1);
    for (const q of stools) items.splice(items.indexOf(q), 1);
    let best = null;
    for (const [sw, sd, dy] of [[0.8, 0.75, 0.25], [0.6, 0.62, 0.3], [0.6, 0.62, 0.5], [0.5, 0.55, 0.6]]) {
      Object.assign(isl, was, { x0: cx - w2 * sw, x1: cx + w2 * sw, y0: cy - d2 * sd + dy, y1: cy + d2 * sd + dy });
      if (isl.y1 > r.y1 - 0.5) continue;
      const s2 = solve();
      if (s2.lost < (best ? best.s.lost : sol.lost)) best = { s: s2, at: { ...isl } };
    }
    if (best) { Object.assign(isl, best.at); sol = best.s; } else { Object.assign(isl, was); items.push(...stools); }
  }
  const bad = () => new Set(sol.plan.filter((p) => !p[2]).map((p) => p[0].room));
  let rs = bad(), all = sol.lost || sol.RC.rooms.length;
  for (let q = items.length - 1; q >= 0 && sol.miss; q--) {
    if (!items[q] || !items[q].opt || !(all || rs.has(items[q].room))) continue;
    const it = items[q], keep = items.slice();
    for (let j = items.length - 1; j >= 0; j--) if (items[j] === it || items[j].seat === it) items.splice(j, 1);
    const s2 = solve();
    if (s2.val > sol.val) { sol = s2; rs = bad(); all = sol.lost || sol.RC.rooms.length; } else { items.length = 0; items.push(...keep); }
  }
  const RC = sol.RC;
  for (const [it, act, c] of sol.plan) {
    if (c) { it.act = act; it.ap = [c[0], c[1]]; if (c[2]) it.chair = c[2]; } else { it.noAp = act; it.act = null; }
  }
  return { t, f, nf, W, D, P, rooms, walls, outer, items, clear, kidsRoom, edges: E, gaps, front, stairs, unreach, doorX, reachRooms: RC.rooms };
}

// האם השחקן יכול לעמוד ב-(x, y) ברדיוס r
export function blocked(G, x, y, r) {
  r = r == null ? 0.24 : r;
  let inRoom = false;
  for (const q of G.rooms) if (x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) { inRoom = true; break; }
  if (!inRoom) return 'out';
  for (const w of G.walls) {
    const h = WT / 2 + r;
    if (Math.abs(w.x1 - w.x0) < 1e-6) { if (x > w.x0 - h && x < w.x0 + h && y > Math.min(w.y0, w.y1) - r * 0.2 && y < Math.max(w.y0, w.y1) + r * 0.2) return w; }
    else if (y > w.y0 - h && y < w.y0 + h && x > Math.min(w.x0, w.x1) - r * 0.2 && x < Math.max(w.x0, w.x1) + r * 0.2) return w;
  }
  for (const it of G.items) {
    if (SOFT.has(it.k)) continue;
    if (x > it.x0 - r && x < it.x1 + r && y > it.y0 - r && y < it.y1 + r) return it;
  }
  return null;
}

const TALL = new Set(['mirror', 'books', 'wardrobe', 'shelf', 'vitrine', 'trophy', 'pantry', 'tools', 'shoes', 'shoewall', 'fire']);
const SOFT = new Set(['rug', 'mat', 'chand', 'panel', 'swatch', 'chair', 'dchair', 'stairs']); // לא חוסמים הליכה
// בדיקת ההליכה: מהדלת (או מהמדרגות) לכל חדר ולכל נקודת פעולה, ברשת של 0.15 מ'
export function reach(G) {
  const s = 0.15, nx = Math.ceil(G.W / s) + 1, ny = Math.ceil((G.D + 1.5) / s) + 1, ok = new Uint8Array(nx * ny), q = [];
  const st = G.front ? [G.front.x, G.D - 0.45] : G.start ? G.start.slice() : G.stairs ? [(G.stairs.x0 + G.stairs.x1) / 2, G.stairs.y1 + 0.45] : [(G.rooms[0].x0 + G.rooms[0].x1) / 2, (G.rooms[0].y0 + G.rooms[0].y1) / 2];
  const id = (x, y) => Math.round(y / s) * nx + Math.round(x / s);
  if (blocked(G, st[0], st[1], 0.22)) { let f = null; for (let k = 1; k < 14 && !f; k++) for (let a = 0; a < 16 && !f; a++) { const X = st[0] + Math.cos((a / 16) * Math.PI * 2) * k * s, Y = st[1] + Math.sin((a / 16) * Math.PI * 2) * k * s; if (!blocked(G, X, Y, 0.22)) f = [X, Y]; } if (f) { st[0] = f[0]; st[1] = f[1]; } }
  // מפת החסימה פעם אחת (כל רהיט וקיר מסמן את התאים שלו) — במקום לבדוק את כולם בכל תא
  const bl = new Uint8Array(nx * ny).fill(1), r0 = 0.22, mark = (ax, ay, bx, by, v, open) => { for (let j = Math.max(0, Math.floor(ay / s)); j <= Math.min(ny - 1, Math.ceil(by / s)); j++) for (let i = Math.max(0, Math.floor(ax / s)); i <= Math.min(nx - 1, Math.ceil(bx / s)); i++) { const X = i * s, Y = j * s; if (open ? X > ax && X < bx && Y > ay && Y < by : X >= ax && X <= bx && Y >= ay && Y <= by) bl[j * nx + i] = v; } };
  const ex = (m) => (m > WT ? m + 0.074 : 0); // קיר חיצוני: העובי שלו ורדיוס הגוף (walker8)
  for (const r of G.rooms) { const o = r.t === 'balcony' || r.t === 'terrace' ? 0.28 : 0; mark(r.x0 + Math.max(o, ex(r.mW)), r.y0 + ex(r.mN), r.x1 - Math.max(o, ex(r.mE)), r.y1 - Math.max(o, ex(r.mS)), 0, false); } // במרפסת — המעקה ורדיוס הגוף
  if (G.front) mark(G.front.a + 0.2, G.D - 1, G.front.b - 0.2, G.D - 0.3, 0, false);
  for (const g of G.gaps || []) if (!g.v && (g.ext || g.r.some((r) => r.t === 'balcony'))) mark(g.a + 0.3, g.y - 0.6, g.b - 0.3, g.y + 0.4, 0, false); // דלת הזכוכית למרפסת
  for (const w of G.wells || []) mark(w[0] - 0.07, w[1] - 0.05, w[2] + 0.07, w[3] + 0.05, 1, true); // גרם המדרגות
  for (const w of G.walls) { const h = WT / 2 + r0, e = r0 * 0.2; if (Math.abs(w.x1 - w.x0) < 1e-6) mark(w.x0 - h, Math.min(w.y0, w.y1) - e, w.x0 + h, Math.max(w.y0, w.y1) + e, 1, true); else mark(Math.min(w.x0, w.x1) - e, w.y0 - h, Math.max(w.x0, w.x1) + e, w.y0 + h, 1, true); }
  for (const it of G.items) if (!SOFT.has(it.k)) mark(it.x0 - r0, it.y0 - r0, it.x1 + r0, it.y1 + r0, 1, true);
  const i0 = id(st[0], st[1]); ok[i0] = 1; q.push(i0);
  while (q.length) {
    const i = q.pop(), x = (i % nx) * s, y = Math.floor(i / nx) * s;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx * s, Y = y + dy * s;
      if (X < 0 || Y < 0 || X > G.W + 0.01 || Y > G.D + 1.5) continue;
      const j = id(X, Y);
      if (ok[j] || bl[j]) continue;
      ok[j] = 1; q.push(j);
    }
  }
  const can = (x, y) => { for (let k = -2; k <= 2; k++) for (let l = -2; l <= 2; l++) { const X = x + k * s, Y = y + l * s; if (X < 0 || Y < 0) continue; if (ok[id(X, Y)]) return true; } return false; };
  const lost = new Set(G.rooms.filter((r) => { for (let x = r.x0 + 0.3; x < r.x1; x += 0.3) for (let y = r.y0 + 0.3; y < r.y1; y += 0.3) if (ok[id(x, y)]) return false; return true; }));
  return { start: st, rooms: [...lost].map((r) => r.he), lost, can };
}

const OWN = { 'desk-work': 'המשרד שלי', aqua: 'האקווריום שלך', 'aqua-wall': 'קיר המים שלך', guitar: 'לנגן בגיטרה', train: 'להסתכל ברכבת', 'arm-rock': 'לשבת — כיסא הנדנדה' };
export function label(it, f) {
  if (!it || !it.act) return '';
  if (it.k === 'stairs') return it.up && it.down ? 'מדרגות — למעלה / למטה' : it.up ? 'לעלות לקומה ' + ((f | 0) + 2) : 'לרדת לקומה ' + (f | 0);
  return OWN[it.p] || KL[it.k] || it.act;
}
