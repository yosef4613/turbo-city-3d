/* עותק של quarry/liveries/index.js בשביל הצי של שדה התעופה (traffic/airport/fleet.js). ההבדלים מהמקור:
   1) במקום quarry/brands/index.js (שטוען לוגואים ב-import דינמי עם תבנית — vite היה אורז את כל 31 קובצי הנתונים) — shim קטן:
      רק החברות שבטבלה של הצי, כל אחת בייבוא מפורש, ופענוח דרך quarry/brands/rects.js.
   2) הכיוונים של הסמלים מותאמים למיפוי של הצי: בגליל של הפיוזלאז׳ u מהאף לזנב ו-v מהשדרה (0) דרך שמאל (0.25) לבטן (0.5) —
      צד שמאל נקרא ישר, צד ימין מסובב ב-180°; בזנב הסמל הפוך אופקית (המשטח ממופה מהקצה האחורי).
   3) כשהלוגו עוד לא נטען — מציירים בלי הסמלים (לא זורקים). 4) paintRow — שורה באטלס של הצי.
   ---- ההערה של המקור ----
/* עטיפות המטוסים של טורבו סיטי — 24 העטיפות של 12 חברות התעופה (סבב 3 של המעצב, liveries.html; זברנו ב׳ — Graphite Edition מסבב 2,
   כמו שהבעלים אישר, D‑710) ו-6 המטוסים הפרטיים (בלי לוגו). כתוב מחדש כמודול ES עצמאי מהקוד של המעצב (liveryPaintFactory,
   privateAircraftFactory): אותו שדה צבע (field — מה שהיה TC_LIV3.field במשחק הקודם), אותם משטחים, אותה מפת UV (getUVLayout) ואותו makeAtlas.
   הסמל ושם החברה — מהלוגו המאושר באיכות מלאה (quarry/brands, החיתוכים של השלט), הלבן נמחק כמו אצל המעצב.

   מזהים: 'aurelia:0', 'aurelia:1', ... (חברה:וריאנט), ו-'ga-pearl' / 'ga-pearl:jet' (פרטי, שלד ברירת המחדל או אחר).
   משטחים: fuselage_left / fuselage_right / fuselage_dorsal / fuselage_belly (u: מהאף לזנב, v: היקף), nose, tail_left / tail_right,
     wing_* / stabilizer_* (top / bottom), engine_left / engine_right, pylon, engine_intake, engine_exhaust.
   שימוש:
     import * as liveries from './quarry/liveries/index.js';
     await liveries.load(['zebrano:1']);                    // טוען את הלוגו של החברה (פרטיים — בלי טעינה)
     liveries.draw(ctx, 'zebrano:1', 'tail_left', x, y, 512, 512);
     const atlas = liveries.makeAtlas('zebrano:1', { resolution: 2048 });  // קנבס 2048×2560, atlas.uvLayout — המיקום של כל משטח
     liveries.draw(ctx, id, 'atlas', x, y, w, h);  liveries.draw(ctx, id, 'wrap', x, y, w, h)  // העטיפה של כל הפיוזלאז׳ (גליל)
   מפת ה-UV היא מפת הייחוס של המעצב (לא של מודל במשחק) — מי שבונה את המטוס בתלת־ממד מתאים אליה את ה-UV, או מצייר משטח-משטח. */
import { AIRLINES, PRIVATE, FRAMES } from '../../../../quarry/liveries/catalog.js';
import { canvas as create } from '../../../../quarry/brands/rects.js';
import { decodeLogo, queue } from './logo_decode.js';

/* ---- shim למותגים: רק החברות שבשימוש, בייבוא מפורש ---- */
const LOADERS = {
  aurelia: () => import('../../../../quarry/brands/data/hq_aurelia.js'),
  sunbeak: () => import('../../../../quarry/brands/data/hq_sunbeak.js'),
  zebrano: () => import('../../../../quarry/brands/data/hq_zebrano.js'),
  coral: () => import('../../../../quarry/brands/data/hq_coral.js'),
  tidewind: () => import('../../../../quarry/brands/data/hq_tidewind.js'),
  skyline: () => import('../../../../quarry/brands/data/hq_skyline.js'),
  crateway: () => import('../../../../quarry/brands/data/hq_crateway.js'),
  boxline: () => import('../../../../quarry/brands/data/hq_boxline.js'),
  mirage: () => import('../../../../quarry/brands/data/hq_mirage.js'),
  confetti: () => import('../../../../quarry/brands/data/hq_confetti.js'),
  swiftpak: () => import('../../../../quarry/brands/data/hq_swiftpak.js'),
  pelicarga: () => import('../../../../quarry/brands/data/hq_pelicarga.js'),
};
export const LOADABLE = Object.keys(LOADERS);
const BDATA = new Map(), BLOAD = new Map();
const brands = {
  load(ids) {
    return Promise.all([].concat(ids).filter((id) => LOADERS[id]).map((id) => {
      let p = BLOAD.get(id);
      // הייבוא והפענוח — בתור (אחד בכל פעם), הפענוח עצמו ב-Worker: החוט הראשי לא נתקע (המשחק ממשיך לרוץ בזמן הטעינה)
      if (!p) {
        p = queue(() => LOADERS[id]().then((m) => {
          const d = m.default || {};
          if (!d.logo || !d.sign) return;
          return decodeLogo(d.logo, 'ink').then((r) => { BDATA.set(id, { logo: { w: d.logo.w, h: d.logo.h }, sign: d.sign, bmp: r.bmp }); });
        }));
        BLOAD.set(id, p);
      }
      return p;
    }));
  },
  isLoaded: (id, part = 'logo') => !!(BDATA.get(id) && BDATA.get(id)[part]),
  raw: (id, part = 'logo') => { const d = BDATA.get(id); return (d && d[part]) || null; },
};

const PI = Math.PI, TAU = PI * 2, FUS_L = 37.6, FUS_C = 12.4;
const NAMES = ['fuselage_left', 'fuselage_right', 'fuselage_dorsal', 'fuselage_belly', 'nose', 'tail_left', 'tail_right', 'wing_left_top', 'wing_right_top',
  'wing_left_bottom', 'wing_right_bottom', 'stabilizer_left_top', 'stabilizer_right_top', 'stabilizer_left_bottom', 'stabilizer_right_bottom',
  'engine_left', 'engine_right', 'pylon', 'engine_intake', 'engine_exhaust'];
const RANGES = { fuselage_left: [0.125, 0.375], fuselage_right: [0.625, 0.875], fuselage_dorsal: [-0.125, 0.125], fuselage_belly: [0.375, 0.625] };
const mod = v => ((v % 1) + 1) % 1, frac = v => v - Math.floor(v), clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const col = n => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : n);
const limit = (map, max) => { while (map.size > max) map.delete(map.keys().next().value); };

/* ---- הקטלוג: הצבעים כמחרוזות ---- */
const AIR = {};
for (const a of AIRLINES) {
  AIR[a.id] = Object.assign({}, a, { variants: a.variants.map(v => { const q = {}; for (const k in v) q[k] = ['b', 'u', 's', 't', 'm', 'eng', 'detail', 'coverageBase'].includes(k) ? col(v[k]) : v[k]; return q; }) });
}
const PRIV = {};
for (const p of PRIVATE) { const pal = {}; for (const k in p.palette) pal[k] = col(p.palette[k]); PRIV[p.id] = Object.assign({}, p, { palette: pal }); }

// r6-cpu: נקרא לכל פיקסל בצביעת האטלס (sample) — התוצאה במטמון לפי המזהה (טהורה: אותו מזהה → אותה רשומה)
const parsed = new Map();
function parseId(id) {
  let r = parsed.get(id);
  if (!r) { r = parseIdRaw(id); parsed.set(id, r); }
  return r;
}
function parseIdRaw(id) {
  const [a, b] = String(id).split(':');
  if (AIR[a]) { const v = b === undefined ? 0 : Number(b); if (!AIR[a].variants[v]) throw new Error('liveries: אין וריאנט ' + id); return { kind: 'air', id: a, v, q: AIR[a].variants[v] }; }
  if (PRIV[a]) { const fr = b || PRIV[a].airframe; if (!FRAMES[fr]) throw new Error('liveries: אין שלד ' + fr); return { kind: 'priv', id: a, frame: fr, s: PRIV[a] }; }
  throw new Error('liveries: אין עטיפה ' + id);
}

/** כל העטיפות: 24 של חברות התעופה ('id:v') ואחריהן 6 הפרטיים */
export function list(group) {
  const out = [];
  for (const a of AIRLINES) if (!group || group === a.group) a.variants.forEach((v, i) => out.push(a.id + ':' + i));
  if (!group || group === 'private') for (const p of PRIVATE) out.push(p.id);
  return out;
}

/** שם, מהדורה, קבוצה וצבעים */
export function meta(id) {
  const r = parseId(id);
  if (r.kind === 'air') { const a = AIR[r.id]; return { id: r.id + ':' + r.v, airline: r.id, name: a.nameHe, nameEn: a.name, group: a.group, variant: r.v, edition: r.q.editionName, round: r.q.round || 3, coverage: r.q.coverage, colors: { b: r.q.b, u: r.q.u, s: r.q.s, t: r.q.t, m: r.q.m, eng: r.q.eng, detail: r.q.detail } }; }
  return { id: r.id, name: r.s.name, nameEn: r.s.nameEn, group: 'private', airframe: r.frame, frame: FRAMES[r.frame], recipe: r.s.recipe, colors: Object.assign({}, r.s.palette) };
}

export function surfaces() { return NAMES.slice(); }

/** טוען את הלוגו של החברות (לסמל ולשם על המטוס) */
export async function load(ids) {
  ids = ids ? [].concat(ids) : list();
  const need = [...new Set(ids.map(parseId).filter(r => r.kind === 'air').map(r => r.id))];
  await brands.load(need);
}
export function isLoaded(id) { const r = parseId(id); return r.kind !== 'air' || (brands.isLoaded(r.id, 'logo') && brands.isLoaded(r.id, 'sign')); }

/* ---- מפת ה-UV (הייחוס של המעצב: רשת 4×5, ריווח g) ---- */
function descriptor(name) {
  const p = { name, physicalW: 1, physicalH: 1, u: 'left-to-right', v: 'top-to-bottom' };
  if (RANGES[name]) { p.physicalW = FUS_L; p.physicalH = FUS_C / 4; p.range = RANGES[name].slice(); p.u = 'nose-to-tail'; p.v = 'increasing-circumference'; p.presentationFlipX = name === 'fuselage_left'; p.presentationFlipY = name === 'fuselage_right'; }
  else if (name === 'nose') { p.physicalW = FUS_L * 0.16; p.physicalH = FUS_C; p.range = [0, 1]; p.u = 'nose-to-fuselage'; p.v = 'spine-left-belly-right-spine'; }
  else if (name.indexOf('tail_') === 0) { p.physicalW = 7.6; p.physicalH = 6.6; p.u = name === 'tail_left' ? 'trailing-to-leading' : 'leading-to-trailing'; p.emblemCenter = [name === 'tail_left' ? 0.34 : 0.66, 0.55]; p.emblemMaxMetres = 3.95; }
  else if (name.indexOf('wing_') === 0) { p.physicalW = 16.3; p.physicalH = 5.4; p.u = 'root-to-tip'; p.v = 'leading-to-trailing'; }
  else if (name.indexOf('stabilizer_') === 0) { p.physicalW = 5.3; p.physicalH = 4.5; p.u = 'root-to-tip'; p.v = 'leading-to-trailing'; }
  else if (name === 'engine_left' || name === 'engine_right') { p.physicalW = 4.9; p.physicalH = 6.8; p.u = 'front-to-rear'; p.v = 'spine-left-belly-right-spine'; }
  else if (name === 'pylon') { p.physicalW = 4; p.physicalH = 1.4; }
  else { p.physicalW = 2.16; p.physicalH = 2.16; }
  return p;
}
export function surfaceInfo(name) { return descriptor(name); }

/** מפת ה-UV: רוחב = resolution, גובה = ×1.25, 20 משטחים ברשת 4×5; ‏V מלמעלה למטה (ב-WebGL — להפוך, או flipY) */
export function getUVLayout(resolution = 2048) {
  const w = Math.max(256, Math.round(resolution / 4) * 4), h = (w * 5) / 4, cell = w / 4, g = Math.max(2, Math.round(w / 512));
  const out = { width: w, height: h, columns: 4, rows: 5, gutter: g, origin: 'top-left', surfaces: {},
    fuselage: { u: '0 nose (+X) to 1 tail (-X)', v: '0 spine, .25 left (-Y), .5 belly, .75 right (+Y), 1 spine', circumference: FUS_C, length: FUS_L, ranges: RANGES } };
  NAMES.forEach((n, i) => {
    const x = (i % 4) * cell + g, y = Math.floor(i / 4) * cell + g, p = descriptor(n);
    Object.assign(p, { x, y, w: cell - 2 * g, h: cell - 2 * g, u0: x / w, v0: y / h, u1: (x + cell - 2 * g) / w, v1: (y + cell - 2 * g) / h, cell: [(i % 4) * cell, Math.floor(i / 4) * cell, cell, cell] });
    out.surfaces[n] = p;
  });
  return out;
}

/* ---- שדה הצבע של הפיוזלאז׳ (u: אף→זנב 0..1, v: היקף 0..1) ---- */
function field(q, u, v) {
  v = mod(v); u = clamp(u, 0, 1);
  const a = TAU * v, co = Math.cos(a), e = q.edition || 0; let c = q.b, cut, band, z;
  switch (q.style) {
    case 'aurelia':
      if (!e) { if (co < -0.72) c = q.u; if (co > 0.37 && co < 0.47) c = q.t; if (co > 0.51 && co < 0.54) c = q.s; }
      else { c = q.t; if (co < -0.35) c = q.u; cut = 0.48 - 0.22 * Math.sin(PI * u); if (Math.abs(co - cut) < 0.045) c = q.s; if (co > cut + 0.09 && co < cut + 0.14) c = q.detail; if (co > 0.8 && u > 0.16 && u < 0.84) c = q.m; }
      break;
    case 'sunbeak':
      c = e ? q.u : q.m; cut = 0.22 + 0.26 * Math.sin(PI * u * 1.5);
      if (co < -0.28) c = q.s; if (co > cut && co < cut + 0.2) c = e ? q.m : q.s;
      if (co > cut + 0.26 && co < cut + 0.32) c = q.detail; if (u < 0.035) c = q.t;
      break;
    case 'zebrano':
      z = u * (e ? 9.5 : 8.0) + 0.16 * co + 0.025 * Math.sin(a * 3); band = frac(z);
      c = band < 0.39 ? q.t : q.b; if (band > 0.39 && band < 0.445) c = q.detail;
      if (Math.floor(z) % 3 === 1 && band > 0.445 && band < 0.463) c = q.s;
      break;
    case 'zebrano2':   // סבב 2 (Graphite Edition)
      if (co < -0.25) c = q.u;
      if (u > 0.49) { c = q.t; band = frac((u + 0.085 * co) * 8.5); if (band < 0.28) c = q.b; else if (band < 0.4) c = q.detail; }
      if (u > 0.475 && u < 0.492) c = q.s;
      if (co < -0.14 && co > -0.29) c = q.s;
      break;
    case 'coral':
      if (!e) { cut = 0.29 + 0.045 * co; c = u < cut ? q.t : q.b; if (Math.abs(u - cut) < 0.026) c = q.m; if (co < -0.48) c = q.u; }
      else { c = q.t; if (co < -0.3) c = q.u; if (co > 0.57) c = q.m; cut = 0.18 + 0.18 * Math.sin(TAU * u); if (Math.abs(co - cut) < 0.055) c = q.s; }
      break;
    case 'tidewind':
      cut = 0.02 + 0.26 * Math.sin(u * PI * 2.5);
      if (!e) { if (co < cut) c = q.t; if (co > cut && co < cut + 0.19) c = q.s; if (co > cut + 0.22 && co < cut + 0.25) c = q.m; if (co < -0.7) c = q.u; }
      else { c = co > cut ? q.s : q.u; if (Math.abs(co - cut) < 0.032) c = q.m; if (co > 0.83) c = q.detail; }
      break;
    case 'mirage':
      if (!e) { if (u < 0.16 + 0.04 * co) c = q.s; if (co < -0.42) c = q.u; if (co > -0.42 && co < -0.33) c = q.m; }
      else { c = q.u; z = u + 0.14 * co; if ((z > 0.17 && z < 0.3) || (z > 0.61 && z < 0.74)) c = q.s; if ((z > 0.3 && z < 0.335) || (z > 0.74 && z < 0.77)) c = q.m; if (co < -0.6) c = q.t; }
      break;
    case 'confetti':
      z = frac(u * (e ? 2.8 : 2.4) + 0.17 * co + 0.025 * Math.sin(a * 2));
      if (!e) { c = z < 0.22 ? q.s : z < 0.43 ? q.t : z < 0.63 ? q.detail : z < 0.85 ? q.m : q.u; if (z < 0.014) c = q.b; }
      else { c = q.u; if (z < 0.18) c = q.s; else if (z < 0.28) c = q.detail; else if (z < 0.43) c = q.m; else if (z < 0.52) c = q.t; if (z > 0.51 && z < 0.525) c = q.b; }
      break;
    case 'skyline':
      if (!e) { if (co > 0.62) c = q.t; if (co > 0.55 && co < 0.58) c = q.m; if (co < -0.78) c = q.u; }
      else { c = co > 0.02 ? q.b : q.u; const roofs = [0.08, 0.25, 0.14, 0.42, 0.18, 0.32, 0.12, 0.38, 0.16, 0.27, 0.45, 0.15], roof = roofs[Math.min(11, Math.floor(u * 12))]; if (co > -0.07 && co < roof) c = q.s; if (co > -0.15 && co < -0.09) c = q.m; }
      break;
    case 'crateway':
      if (!e) { c = q.s; if (co < -0.37) c = q.u; if (co > 0.83) c = q.t; if (frac(u * 4.5 + 0.1 * co) < 0.035 && co > 0.1) c = q.detail; }
      else { c = q.u; z = frac(u * 3.5 + 0.16 * co); if (z < 0.23) c = q.s; if (z > 0.23 && z < 0.255) c = q.detail; if (co < -0.74) c = q.t; }
      break;
    case 'boxline':
      if (!e) { z = u + 0.06 * co; c = z < 0.28 ? q.s : z < 0.63 ? q.b : q.u; if (Math.abs(z - 0.28) < 0.016 || Math.abs(z - 0.63) < 0.016) c = q.m; }
      else { c = co > 0.08 ? q.b : q.s; if (co < -0.58) c = q.u; if (co > 0.1 && co < 0.16) c = q.t; }
      break;
    case 'swiftpak':
      z = u - 0.12 * Math.abs(co);
      if (!e) { c = q.s; if (co < -0.4) c = q.u; if ((z > 0.18 && z < 0.215) || (z > 0.61 && z < 0.65)) c = q.b; }
      else { if (u < 0.19 + 0.035 * co) c = q.s; if (z > 0.4 && z < 0.47) c = q.s; if (z > 0.49 && z < 0.515) c = q.t; if (co < -0.65) c = q.u; }
      break;
    case 'pelicarga':
      if (!e) { if (co < -0.16) c = q.u; if (co > -0.13 && co < -0.045) c = q.s; if (u < 0.045) c = q.s; }
      else { c = q.t; cut = 0.59 - 0.3 * Math.sin(PI * u); if (co > cut || co < -0.65) c = q.u; if (Math.abs(co - cut) < 0.06) c = q.m; }
      break;
  }
  return c;
}

/* שדה הצבע של הפרטיים */
function pfield(s, u, v) {
  const q = s.palette; v = mod(v);
  const co = Math.cos(v * TAU), si = Math.sin(v * TAU), side = Math.min(Math.abs(v - 0.25), Math.abs(v - 0.75)); let c = q.base, d;
  if (s.recipe === 'classic') { if (co < -0.62) c = q.dark; if (side < 0.012) c = q.dark; if (side > 0.016 && side < 0.021) c = q.accent; if (u > 0.82 && co > 0.2) c = q.dark; }
  else if (s.recipe === 'midnight') { if (co < -0.35) c = q.dark; if (side < 0.01) c = q.accent; if (side > 0.017 && side < 0.02) c = q.light; if (u > 0.8 && co > 0.3) c = q.accent; }
  else if (s.recipe === 'aerobatic') { if (u < 0.12 || co < -0.52) c = q.dark; if (Math.abs(u - 0.48 - 0.1 * co) < 0.023) c = q.light; if (u > 0.76 && co > 0.15) c = (Math.floor(u * 28) + Math.floor(v * 16)) % 2 ? q.dark : q.light; }
  else if (s.recipe === 'lagoon') { const wave = 0.5 - 0.2 * Math.abs(si) + 0.065 * co; if (u > wave) c = q.accent; if (u > wave - 0.035 && u < wave) c = q.light; if (co < -0.24) c = q.dark; if (side < 0.006) c = q.light; }
  else if (s.recipe === 'silver') { if (co < -0.38) c = q.dark; d = u + 0.1 * co; if ((d > 0.28 && d < 0.32) || (d > 0.67 && d < 0.71)) c = q.dark; if ((d > 0.323 && d < 0.344) || (d > 0.715 && d < 0.735)) c = q.accent; }
  else if (s.recipe === 'sunset') { if (co < -0.4) c = q.dark; d = frac(u + 0.16 * co); if (d > 0.16 && d < 0.29) c = q.accent; if (d > 0.3 && d < 0.345) c = q.light; if (side < 0.008) c = q.light; }
  return c;
}

/** הצבע של הפיוזלאז׳ בנקודה (u מהאף לזנב, v היקף) — מה שהיה TC_LIV3.field */
export function sample(id, u, v) { const r = parseId(id); return r.kind === 'air' ? field(r.q, u, v) : pfield(r.s, u, v); }

/* ---- הסמל ושם החברה מהלוגו המאושר ---- */
const MASTER = new Map(), INK = new Map(), PANEL = new Map(), WRAP = new Map();
function master(id) {
  if (MASTER.has(id)) return MASTER.get(id);
  const logo = brands.raw(id, 'logo'), sign = brands.raw(id, 'sign');
  if (!logo || !sign) throw new Error('liveries: הלוגו של ' + id + ' לא נטען (await load)');
  // הלוגו כבר מפוענח והלבן כבר נמחק (logo_decode / Worker) — רק ציור לקנבס
  const c = create(logo.w, logo.h), g = c.getContext('2d');
  g.drawImage(BDATA.get(id).bmp, 0, 0);
  const out = { canvas: c, crops: { emblem: sign.pieces[0].crop.slice(), wordmark: sign.pieces[1].crop.slice() } };
  MASTER.set(id, out); return out;
}
function inked(id, part) {
  const key = id + '|' + part; if (INK.has(key)) return INK.get(key);
  const m = master(id), cr = m.crops[part], c = create(Math.ceil(cr[2]), Math.ceil(cr[3]));
  c.getContext('2d').drawImage(m.canvas, cr[0], cr[1], cr[2], cr[3], 0, 0, c.width, c.height);
  INK.set(key, c); limit(INK, 48); return c;
}
function drawMark(ctx, id, part, cx, cy, maxW, maxH, physW, physH, flipX, flipY) {
  const cr = master(id).crops[part], aspect = cr[2] / cr[3], pw = Math.min(maxW, maxH * aspect), ph = pw / aspect, im = inked(id, part);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, -pw / (2 * physW), -ph / (2 * physH), pw / physW, ph / physH);
  ctx.restore();
}
function polygon(ctx, c, pts) { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); }

/* הילה בצבע הבסיס שמקיפה את הסמל לפי הצורה שלו (כמו מדבקה חתוכה) — במקום מלבן לבן מאחורי הלוגו. r — עובי במטרים */
const HALO = new Map();
function halo(ctx, id, part, cx, cy, maxW, maxH, physW, physH, flipX, flipY, color, r) {
  const im = inked(id, part), cr = master(id).crops[part], aspect = cr[2] / cr[3], pw = Math.min(maxW, maxH * aspect), ph = pw / aspect;
  const key = id + '|' + part + '|' + color + '|' + r + '|' + pw.toFixed(2); let h = HALO.get(key);
  if (!h) {
    const s = Math.min(1, 420 / im.width), w = im.width * s, hh = im.height * s, R = r / pw * w, m = Math.ceil(R) + 2, c = create(Math.ceil(w + 2 * m), Math.ceil(hh + 2 * m)), g = c.getContext('2d');
    for (const f of [1, 0.55]) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; g.drawImage(im, m + Math.cos(a) * R * f, m + Math.sin(a) * R * f, w, hh); }
    g.drawImage(im, m, m, w, hh);
    for (let k = 0; k < 2; k++) g.drawImage(c, 0, 0); // הדיו חצי שקוף בקצוות — מחזקים
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    h = { c, w: c.width / w * pw, h: c.height / hh * ph }; HALO.set(key, h); limit(HALO, 48);
  }
  ctx.save(); ctx.translate(cx, cy); ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(h.c, -h.w / (2 * physW), -h.h / (2 * physH), h.w / physW, h.h / physH); ctx.restore();
}
/* שם החברה גדול מתחת לחלונות ולפני הכנף, הסמל בחלק האחורי, וסמל קטן על השדרה (נראה מלמעלה) */
function markFuselage(ctx, id, q) {
  [0, 1].forEach(side => {
    const center = side === 0 ? 0.259 : 0.741, flipX = side === 1, flipY = side === 1;   // הצי: שמאל ישר, ימין ב-180°
    if (q.wordmarkPlate) halo(ctx, id, 'wordmark', 0.279, center, 12.9, 1.22, FUS_L, FUS_C, flipX, flipY, q.b, 0.24);
    drawMark(ctx, id, 'wordmark', 0.279, center, 12.9, 1.22, FUS_L, FUS_C, flipX, flipY);
    halo(ctx, id, 'emblem', 0.755, side === 0 ? 0.252 : 0.748, 4.9, 2.45, FUS_L, FUS_C, flipX, flipY, q.b, 0.2);
    drawMark(ctx, id, 'emblem', 0.755, side === 0 ? 0.252 : 0.748, 4.9, 2.45, FUS_L, FUS_C, flipX, flipY);
  });
  [0, 1].forEach(v => drawMark(ctx, id, 'emblem', 0.25, v, 2.6, 1.9, FUS_L, FUS_C, false, false));
}

const RGB = new Map();
function rgb(h) { let c = RGB.get(h); if (!c) { c = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; RGB.set(h, c); } return c; }
/* שדה הצבע → קנבס, עם קצוות חלקים: דגימה אחת לכל פיקסל, ורק היכן שהצבע מתחלף — ממוצע של 4×4 דגימות (בלי "מדרגות" בפסים) */
function paintField(W, H, fn) {
  const c = create(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, F = new Array(W * H);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++) F[k++] = fn(x, y);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
    const o = F[k]; let r, gg, b;
    if ((x && F[k - 1] !== o) || (x < W - 1 && F[k + 1] !== o) || (y && F[k - W] !== o) || (y < H - 1 && F[k + W] !== o)) {
      r = gg = b = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const p = rgb(fn(x + (i - 1.5) / 4, y + (j - 1.5) / 4)); r += p[0]; gg += p[1]; b += p[2]; }
      r /= 16; gg /= 16; b /= 16;
    } else { const p = rgb(o); r = p[0]; gg = p[1]; b = p[2]; }
    const q = k * 4; d[q] = r; d[q + 1] = gg; d[q + 2] = b; d[q + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}

/* משטח של הפיוזלאז׳: השדה פיקסל-פיקסל, ואז הסמלים */
function copyFuselage(ctx, r, name, W, H) {
  W = Math.max(2, Math.round(W)); H = Math.max(2, Math.round(H));
  const key = r.id + '|' + r.v + '|' + name + '|' + W + 'x' + H; let c = PANEL.get(key);
  if (!c) {
    const p = descriptor(name), rg = p.range, len = rg[1] - rg[0], maxU = name === 'nose' ? 0.16 : 1;
    c = paintField(W, H, (x, y) => field(r.q, (x / (W - 1)) * maxU, rg[0] + (y / (H - 1)) * len));
    if (name !== 'nose') { const g = c.getContext('2d'); g.save(); g.scale(W, H); g.translate(0, -rg[0] / len); g.scale(1 / maxU, 1 / len); markFuselage(g, r.id, r.q); g.restore(); }
    PANEL.set(key, c); limit(PANEL, 32);
  }
  ctx.drawImage(c, 0, 0, 1, 1);
}

function logoPlacement(id, surface) {
  const cr = master(id).crops.emblem, aspect = cr[2] / cr[3], left = surface === 'tail_left', cx = left ? 0.34 : 0.66, cy = 0.55;
  let w = Math.min(3.95, 3.95 * aspect), h = w / aspect;
  for (let k = 0; k < 35; k++) {
    const minX = cx - w / 15.2, maxX = cx + w / 15.2, minY = cy - h / 13.2; let ok = true;
    [minY, cy + h / 13.2].forEach(y => { let lo = 0.098684210526 * (1 - y) + 0.02, hi = 0.375 + 0.625 * y - 0.02; if (!left) { const z = lo; lo = 1 - hi; hi = 1 - z; } if (minX < lo || maxX > hi || y < 0.05 || y > 0.94) ok = false; });
    if (ok) break; w *= 0.97; h *= 0.97;
  }
  return { center: [cx, cy], maxMetres: [w, h] };
}

function tail(ctx, r, name) {
  const q = r.q, id = r.id, has = isLoaded(id), fit = has ? logoPlacement(id, name) : { center: [name === 'tail_left' ? 0.34 : 0.66, 0.55], maxMetres: [3.95, 2.6] }, left = name === 'tail_left';
  if (q.round === 2) {   // סבב 2: הסחף הצבעוני של הזנב, והפס הדק של זברנו
    ctx.fillStyle = q.b; ctx.fillRect(0, 0, 1, 1); ctx.save(); if (!left) { ctx.translate(1, 0); ctx.scale(-1, 1); }
    polygon(ctx, q.t, [[0, 0], [0.085, 0], [0.15, 0.68], [0.82, 1], [0, 1]]);
    polygon(ctx, q.s, [[0, 0.67], [0.075, 0.65], [0.92, 1], [0.72, 1]]);
    polygon(ctx, q.s, [[0.015, 0.03], [0.04, 0.03], [0.115, 0.68], [0.085, 0.68]]);
    ctx.restore();
  } else {
    ctx.fillStyle = q.coverageBase || q.b; ctx.fillRect(0, 0, 1, 1);
    if (q.coverage === 'pattern') { for (let k = -3; k < 8; k++) polygon(ctx, q.t, [[0, k * 0.22], [1, k * 0.22 + 0.2], [1, k * 0.22 + 0.3], [0, k * 0.22 + 0.1]]); }
    else if (q.style === 'confetti') { polygon(ctx, q.s, [[0, 0], [0.7, 0], [0, 0.8]]); polygon(ctx, q.m, [[1, 0.25], [1, 1], [0.2, 1]]); polygon(ctx, q.detail, [[0.55, 0], [1, 0], [1, 0.22], [0.3, 0.8]]); }
    else { ctx.save(); if (!left) { ctx.translate(1, 0); ctx.scale(-1, 1); } polygon(ctx, q.t, [[0, 0], [0.085, 0], [0.15, 0.68], [0.82, 1], [0, 1]]); polygon(ctx, q.s, [[0, 0.67], [0.075, 0.65], [0.92, 1], [0.72, 1]]); ctx.restore(); }
  }
  const p = descriptor(name);
  if (has && q.round !== 2 && (q.coverage === 'full' || q.coverage === 'pattern')) halo(ctx, id, 'emblem', fit.center[0], fit.center[1], fit.maxMetres[0], fit.maxMetres[1], p.physicalW, p.physicalH, true, false, q.b, 0.17);
  if (has) drawMark(ctx, id, 'emblem', fit.center[0], fit.center[1], fit.maxMetres[0], fit.maxMetres[1], p.physicalW, p.physicalH, true, false);   // הצי: הפוך אופקית
}

function lifting(ctx, q, name) {
  const bottom = name.indexOf('_bottom') >= 0, stab = name.indexOf('stabilizer') === 0, r2 = q.round === 2;
  ctx.fillStyle = !r2 && q.wholeWings ? q.coverageBase || q.b : bottom ? q.u : '#e6ecef'; ctx.fillRect(0, 0, 1, 1);
  if (!r2 && q.style === 'zebrano') { for (let k = -3; k < 12; k++) polygon(ctx, q.t, [[k * 0.18, 0], [k * 0.18 + 0.09, 0], [k * 0.18 + 0.35, 1], [k * 0.18 + 0.26, 1]]); }
  else if (!r2 && q.style === 'confetti') { polygon(ctx, q.s, [[0, 0], [0.65, 0], [0.12, 1], [0, 1]]); polygon(ctx, q.m, [[0.65, 0], [1, 0], [1, 0.5], [0.12, 1]]); polygon(ctx, q.detail, [[0.48, 0.4], [0.8, 0.5], [0.12, 1]]); }
  else { ctx.fillStyle = bottom ? q.t : '#c5cdd2'; ctx.fillRect(0, 0.83, 1, 0.17); polygon(ctx, q.t, [[0.74, 0], [1, 0], [1, 1], [0.87, 1]]); polygon(ctx, q.s, [[0.7, 0], [0.745, 0], [0.875, 1], [0.83, 1]]); }
  if (!stab) polygon(ctx, q.m, [[0.86, 0], [1, 0], [1, 0.27]]);
  ctx.strokeStyle = bottom ? q.detail : '#aebcc3'; ctx.lineWidth = 0.004;
  [0.3, 0.6].forEach(a => { ctx.beginPath(); ctx.moveTo(a, 0.06); ctx.lineTo(a, 0.78); ctx.stroke(); });
}

function engine(ctx, r) {
  const q = r.q, id = r.id, r2 = q.round === 2;
  ctx.fillStyle = r2 ? q.b : q.coverageBase || q.b; ctx.fillRect(0, 0, 1, 1);
  if (!r2) {   // סבב 3: פסי זברה על המנוע, והילה בצבע הבסיס סביב הסמלים
    if (q.style === 'zebrano') for (let k = -2; k < 8; k++) polygon(ctx, q.t, [[k * 0.24, 0], [k * 0.24 + 0.1, 0], [k * 0.24 + 0.45, 1], [k * 0.24 + 0.35, 1]]);
    halo(ctx, id, 'emblem', 0.37, 0.25, 1.8, 1.55, 4.9, 6.8, true, false, q.b, 0.1); halo(ctx, id, 'emblem', 0.37, 0.75, 1.8, 1.55, 4.9, 6.8, false, true, q.b, 0.1);
  }
  ctx.fillStyle = q.eng; ctx.fillRect(0.7, 0, 0.3, 1); ctx.fillStyle = q.s; ctx.fillRect(0.665, 0, 0.025, 1);
  ctx.fillStyle = '#b9c7cf'; ctx.fillRect(0, 0, 0.05, 1);
  drawMark(ctx, id, 'emblem', 0.37, 0.25, 1.8, 1.55, 4.9, 6.8, true, false);
  drawMark(ctx, id, 'emblem', 0.37, 0.75, 1.8, 1.55, 4.9, 6.8, false, true);
}

function night(ctx, a) { ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(5,14,32,' + a + ')'; ctx.fillRect(0, 0, 1, 1); ctx.restore(); }

/* ---- הפרטיים ---- */
function privLayout(frame, res = 1024) {
  const m = FRAMES[frame], w = Math.max(256, Math.round(res / 4) * 4), h = w * 1.25, cell = w / 4, g = Math.max(2, Math.round(w / 512));
  const out = { frame: m.id, width: w, height: h, columns: 4, rows: 5, gutter: g, origin: 'top-left', surfaces: {} };
  NAMES.forEach((n, i) => {
    const p = { name: n, x: (i % 4) * cell + g, y: Math.floor(i / 4) * cell + g, w: cell - g * 2, h: cell - g * 2, cell: [(i % 4) * cell, Math.floor(i / 4) * cell, cell, cell], physicalW: 1, physicalH: 1 };
    if (RANGES[n]) { p.physicalW = m.length; p.physicalH = m.circumference / 4; p.range = RANGES[n].slice(); p.presentationFlipX = n === 'fuselage_left'; p.presentationFlipY = n === 'fuselage_right'; }
    else if (n === 'nose') { p.physicalW = m.length * 0.16; p.physicalH = m.circumference; p.range = [0, 1]; }
    else if (n.indexOf('tail_') === 0) { p.physicalW = m.tailWidth; p.physicalH = m.tailHeight; }
    else if (n.indexOf('wing_') === 0) { p.physicalW = m.span / 2 - m.width / 2; p.physicalH = m.rootChord; }
    else if (n.indexOf('stabilizer_') === 0) { p.physicalW = m.stabSpan; p.physicalH = m.stabChord; }
    else if (n.indexOf('engine_') === 0) { p.physicalW = m.engineLength; p.physicalH = m.engineCircumference; }
    p.u0 = p.x / w; p.v0 = p.y / h; p.u1 = (p.x + p.w) / w; p.v1 = (p.y + p.h) / h; out.surfaces[n] = p;
  });
  return out;
}
function privSurface(ctx, r, name, w, h) {
  const s = r.s, q = s.palette;
  if (RANGES[name] || name === 'nose') {
    const rg = name === 'nose' ? [0, 1] : RANGES[name], len = rg[1] - rg[0], U = name === 'nose' ? 0.16 : 1, W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h));
    ctx.drawImage(paintField(W, H, (x, y) => pfield(s, (x / (W - 1)) * U, rg[0] + (y / (H - 1)) * len)), 0, 0, 1, 1);
  } else if (name.indexOf('tail_') === 0) {
    ctx.fillStyle = s.recipe === 'classic' || s.recipe === 'lagoon' || s.recipe === 'silver' ? q.base : q.dark; ctx.fillRect(0, 0, 1, 1);
    ctx.save(); if (name !== 'tail_left') { ctx.translate(1, 0); ctx.scale(-1, 1); }
    polygon(ctx, s.recipe === 'classic' ? q.dark : q.accent, [[0, 0.6], [1, 0.27], [1, 0.45], [0, 0.78]]); polygon(ctx, q.light, [[0, 0.82], [1, 0.49], [1, 0.55], [0, 0.88]]);
    ctx.restore();
  } else if (name.indexOf('wing_') === 0 || name.indexOf('stabilizer_') === 0) {
    const bottom = name.indexOf('bottom') > 0;
    ctx.fillStyle = s.recipe === 'midnight' || s.recipe === 'sunset' || s.recipe === 'aerobatic' ? q.base : bottom ? q.dark : q.base; ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = bottom ? q.dark : '#c7ced0'; ctx.fillRect(0, 0.83, 1, 0.17);
    polygon(ctx, q.dark, [[0.76, 0], [1, 0], [1, 1], [0.9, 1]]); polygon(ctx, q.accent, [[0.69, 0], [0.76, 0], [0.9, 1], [0.83, 1]]);
    if (s.recipe === 'aerobatic') for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { ctx.fillStyle = (a + b) % 2 ? q.dark : q.light; ctx.fillRect(0.75 + a * 0.05, b * 0.25, 0.05, 0.25); }
    if (s.recipe === 'sunset') polygon(ctx, q.light, [[0.35, 0], [0.42, 0], [0.6, 1], [0.53, 1]]);
  } else if (name === 'engine_left' || name === 'engine_right') {
    ctx.fillStyle = q.base; ctx.fillRect(0, 0, 1, 1); ctx.fillStyle = q.dark; ctx.fillRect(0.75, 0, 0.25, 1);
    ctx.fillStyle = q.accent; ctx.fillRect(0.675, 0, 0.03, 1); ctx.fillStyle = '#bfc8ce'; ctx.fillRect(0, 0, 0.055, 1);
  } else { ctx.fillStyle = name === 'pylon' ? q.dark : name === 'engine_intake' ? '#263139' : '#788792'; ctx.fillRect(0, 0, 1, 1); }
}

/* ---- ציור משטח ---- */
export function drawSurface(ctx, id, name, x = 0, y = 0, w = 512, h = 512, opts = {}) {
  if (!NAMES.includes(name)) throw new Error('liveries: אין משטח ' + name);
  const r = parseId(id);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); ctx.scale(w, h);
  if (r.kind === 'priv') { privSurface(ctx, r, name, w, h); if (opts.night) night(ctx, 0.24); ctx.restore(); return; }
  const q = r.q;
  if (RANGES[name] || name === 'nose') copyFuselage(ctx, r, name, w, h);
  else if (name.indexOf('tail_') === 0) tail(ctx, r, name);
  else if (name.indexOf('wing_') === 0 || name.indexOf('stabilizer_') === 0) lifting(ctx, q, name);
  else if (name === 'engine_left' || name === 'engine_right') engine(ctx, r);
  else if (name === 'pylon') { ctx.fillStyle = q.u; ctx.fillRect(0, 0, 1, 1); ctx.fillStyle = q.s; ctx.fillRect(0, 0, 1, 0.12); }
  else {
    ctx.fillStyle = name === 'engine_intake' ? q.s : q.u; ctx.fillRect(0, 0, 1, 1);
    [[q.u, 0.47], [q.s, 0.36], [q.t, 0.1]].forEach(([c, rr]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0.5, 0.5, rr, 0, TAU); ctx.fill(); });
  }
  if (opts.night) night(ctx, 0.28);
  ctx.restore();
}

function extrude(ctx, p, g) {
  const { x, y, w, h } = p; ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(ctx.canvas, x, y, 1, h, x - g, y, g, h); ctx.drawImage(ctx.canvas, x + w - 1, y, 1, h, x + w, y, g, h);
  ctx.drawImage(ctx.canvas, x - g, y, w + 2 * g, 1, x - g, y - g, w + 2 * g, g); ctx.drawImage(ctx.canvas, x - g, y + h - 1, w + 2 * g, 1, x - g, y + h, w + 2 * g, g);
  ctx.restore();
}

/** מפת UV מלאה (כל 20 המשטחים, עם ריווח מוארך נגד תפרים). canvas.uvLayout — המיקומים. */
export function makeAtlas(id, opts = {}) {
  const r = parseId(id), L = r.kind === 'priv' ? privLayout(r.frame, opts.resolution || 1024) : getUVLayout(opts.resolution || 2048);
  const c = create(L.width, L.height), g = c.getContext('2d');
  for (const n of NAMES) { const p = L.surfaces[n]; drawSurface(g, id, n, p.x, p.y, p.w, p.h, opts); extrude(g, p, L.gutter); }
  c.uvLayout = L; return c;
}

/** העטיפה של כל הפיוזלאז׳ כגליל (u: אף→זנב, v: היקף מהשדרה), 2048 × 675 */
export function wrap(id) {
  if (WRAP.has(id)) return WRAP.get(id);
  const r = parseId(id), W = 2048, H = Math.round((W * FUS_C) / FUS_L);
  const c = paintField(W, H, (x, y) => (r.kind === 'air' ? field(r.q, x / (W - 1), y / (H - 1)) : pfield(r.s, x / (W - 1), y / (H - 1))));
  if (r.kind === 'air') { const g = c.getContext('2d'); g.save(); g.scale(W, H); markFuselage(g, r.id, r.q); g.restore(); }
  WRAP.set(id, c); limit(WRAP, 4); return c;
}

/** משטח כמו שרואים אותו מבחוץ (הצד השמאלי / הימני של הפיוזלאז׳ הפוכים במפת ה-UV — כאן הם ישרים, לתצוגה) */
export function drawPhysical(ctx, id, name, x = 0, y = 0, w = 512, h = 512, opts = {}) {
  const p = descriptor(name);
  ctx.save(); ctx.translate(x, y);
  if (p.presentationFlipX) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  if (p.presentationFlipY) { ctx.translate(0, h); ctx.scale(1, -1); }
  drawSurface(ctx, id, name, 0, 0, w, h, opts); ctx.restore();
}

/** ציור: part = שם משטח | 'atlas' (כל המפה) | 'wrap' (הגליל של הפיוזלאז׳). opts.physical — המשטח כמו שרואים מבחוץ.
 *  מחזיר false כשהלוגו עוד לא נטען. */
export function draw(ctx, id, part = 'atlas', x = 0, y = 0, w = 512, h = 512, opts = {}) {
  if (!isLoaded(id)) return false;
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (part === 'atlas') ctx.drawImage(makeAtlas(id, { resolution: opts.resolution || Math.max(1024, Math.round(w)), night: opts.night }), x, y, w, h);
  else if (part === 'wrap') ctx.drawImage(wrap(id), x, y, w, h);
  else if (opts.physical) drawPhysical(ctx, id, part, x, y, w, h, opts);
  else drawSurface(ctx, id, part, x, y, w, h, opts);
  ctx.restore();
  return true;
}

/* ---- הצי: שורה באטלס ----
   paintRow(ctx, id, x, y, W, H, fusW, tailW): הגליל של הפיוזלאז׳ (fusW × H; ‏u אף→זנב, ‏v מ-0.05- עד 1.05 — שוליים נגד התפר בשדרה),
   ארבעה ריבועי צבע (eng, t, b, u) ברוחב W − fusW − 2·tailW, וזנב שמאל / ימין (tailW × H). בלי לוגו טעון — בלי הסמלים.
   ההיקף פרוס לא אחיד: הצדדים (שם החברה, הסמל, הפסים) מקבלים פי 1.5 שורות, הגג והבטן — פחות. כך השם חד יותר באותו גודל אטלס.
   rowV(v) → 0..1 בתוך השורה (גם fleet_mesh.js ממפה דרכה); ROW_KNOTS — הקפלים (שם יש קודקודים ברשת). */
export const ROW_V0 = -0.05, ROW_V1 = 1.05;
export const ROW_KNOTS = [0.13, 0.38, 0.62, 0.87];
const VK = [ROW_V0, ...ROW_KNOTS, ROW_V1], VW = [0.66, 1.5, 0.4667, 1.5, 0.66], VY = [0];
VW.forEach((w, i) => VY.push(VY[i] + w * (VK[i + 1] - VK[i])));
VY.forEach((y, i) => { VY[i] = y / VY[5]; });
VY[5] = 1;
const pw = (X, Y, x) => { let i = 0; while (i < X.length - 2 && x > X[i + 1]) i++; return Y[i] + ((x - X[i]) / (X[i + 1] - X[i])) * (Y[i + 1] - Y[i]); };
export const rowV = (v) => pw(VK, VY, v);
const unrowV = (y) => pw(VY, VK, y);
/* קווי הלוחות על הגוף: חיבורי החתכים, כיפת המכ״ם וקו אורך עדין מתחת לדלתות — דקים וחלשים (כמו במטוס אמיתי מקרוב) */
function panelLines(ctx, x, y, w, h) {
  ctx.save(); ctx.fillStyle = 'rgba(12,20,30,0.17)';
  for (const u of [0.036, 0.085, 0.155, 0.235, 0.33, 0.43, 0.53, 0.62, 0.7, 0.79, 0.88, 0.945]) ctx.fillRect(Math.round(x + u * w), y, 1, h);
  for (const v of [0.075, 0.33, 0.67, 0.925]) ctx.fillRect(x + 0.085 * w, Math.round(y + rowV(v) * h), 0.86 * w, 1);
  ctx.restore();
}
/* הזנב: ציר ההגה (30% אחוריים, מקביל לשפת הזרימה) וקווי הלוחות. ‏(s,h): לאורך הסנפיר מקדימה 0 לאחור 1, מלמעלה 0 למטה 1 */
function tailLines(ctx, x, y, w, h, left) {
  const X = (s) => x + (left ? 1 - s : s) * w, line = (a, b) => { ctx.beginPath(); ctx.moveTo(X(a[0]), y + a[1] * h); ctx.lineTo(X(b[0]), y + b[1] * h); ctx.stroke(); };
  ctx.save(); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(12,20,30,0.34)';
  line([0.875, 0.02], [0.655, 1]); line([0.8, 0.36], [1, 0.36]);
  ctx.strokeStyle = 'rgba(12,20,30,0.16)'; line([0.56, 0.06], [0.05, 1]);
  ctx.restore();
}
//   marksOnly — השורה כבר צוירה בלי הסמלים (הלוגו הגיע עכשיו): רק הסמלים והזנבות מעליה. שדה הצבע (חישוב לכל פיקסל,
//   ‏~280 אלף פיקסלים) לא משתנה, ובציור המלא הסמלים מצוירים אחריו בדיוק כך — אותה תוצאה בלי החישוב.
export function paintRow(ctx, id, x, y, W, H, fusW, tailW, marksOnly = false) {
  const r = parseId(id);
  if (r.kind !== 'air') throw new Error('liveries: הצי צריך עטיפה של חברה ' + id);
  const q = r.q, has = isLoaded(id);
  if (!marksOnly) {
    const fc = paintField(fusW, H, (px, py) => field(q, px / (fusW - 1), unrowV(py / (H - 1))));
    ctx.drawImage(fc, x, y);
    panelLines(ctx, x, y, fusW, H);
  }
  if (has) {   // הסמלים: בכל אזור של ההיקף — המתיחה הישרה שלו
    for (let i = 0; i < 5; i++) {
      if (i === 2) continue;
      const y0 = y + VY[i] * H, h = (VY[i + 1] - VY[i]) * H, k = h / (VK[i + 1] - VK[i]);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y0, fusW, h); ctx.clip();
      ctx.translate(x, y0 - VK[i] * k); ctx.scale(fusW, k);
      markFuselage(ctx, r.id, q); ctx.restore();
    }
  }
  const sw = W - fusW - 2 * tailW, cells = [q.eng, q.t, q.b, q.u];
  if (!marksOnly) cells.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + fusW, y + (i * H) / 4, sw, H / 4); });
  drawSurface(ctx, id, 'tail_left', x + W - 2 * tailW, y, tailW, H);
  drawSurface(ctx, id, 'tail_right', x + W - tailW, y, tailW, H);
  tailLines(ctx, x + W - 2 * tailW, y, tailW, H, true); tailLines(ctx, x + W - tailW, y, tailW, H, false);
}
export function loadLogos(ids) { return load(ids); }
export function logosLoaded(id) { try { return isLoaded(id); } catch { return false; } }
