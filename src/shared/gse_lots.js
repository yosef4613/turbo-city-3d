// מגרשי כלי השירות של השדה (185): איפה כל כלי חונה, והמעברים שבתוך המגרש. קוד טהור, בלי three.
// מכאן קוראים גם הסימולציה (traffic/airport/ground/depot.js) וגם הסימונים על האספלט (city/airport/equipment.js), ולכן תמיד יש התאמה.
//   W — מערב הרחבה, לאורך המעבר ; E — מזרח, צפונית לעמדות R ; C — ליד מסוף המטען, למטען ולמרוחקות W ; P — הפרטיים ; T — רכבות המזוודות ; B — אוטובוסים
// כמה כלים מכל סוג, ובאיזה חניון. שורה לכל סוג; הסדר — מהקרוב לכביש
const WEST = ['push', 'push', 'push', 'water', 'lav', 'fuel', 'fuel', 'cater', 'cater', 'clean', 'clean', 'loader', 'loader'];
const EAST = ['push', 'push', 'push', 'push', 'push', 'water', 'water', 'lav', 'lav', 'fuel', 'fuel', 'fuel', 'fuel', 'cater', 'cater', 'cater', 'cater', 'clean', 'clean', 'clean', 'clean', 'crew', 'crew'];
// מגרש התובלה (ליד המסוף): משרת את המטען ואת המרוחקות שבמערב. מהעמודות שבמזרח אל קצה המגרש
const CARGO = ['bus', 'bus', 'bus', 'push', 'push', 'push', 'loader', 'water', 'lav', 'fuel', 'fuel', 'cater', 'cater', 'clean', 'clean', 'crew'];
// המגרש של הפרטיים: שני גושים, משני צדי מועדון הטיסה. נכנסים מדרום ויוצאים קדימה, צפונה, אל הנתיב
const GA = [['crew', 'push', 'fuel'], ['lav', 'crew', 'push']];
const N_BUS = 3;
const PITCH = (k) => ({ loader: 4.4, bus: 5, fuel: 4, cater: 3.6, clean: 3.5 }[k] || 3.2);   // הארוכים רחבים יותר: החזית שלהם מסתובבת אל השכן כשהם יוצאים ברוורס

/** כל המקומות: { id, yard, kind, x, z, h, busy } */
export function lotsOf(L) {
  const x0 = L.terminal.x0, x1 = L.terminal.x1, zF = L.terminal.zFace, slots = [];
  const W = { id: 'W', S: x0 - 13.5, N: x0 - 8.1, bay: x0 - 23.5 }, E = { id: 'E', S: x1 + 2.3, N: x1 + 6.5, bay: zF - 20, lw: zF - 10.5, le: zF - 6, bus: zF + 2.6, sg: 1 };
  const cg = L.stands.some((s) => s.id === 'K3'), Q = cg ? { id: 'C', S: 1474.7, N: 1470.5, bay: zF + 48, lw: zF + 58.3, le: zF + 62.8, sg: -1, end: 1404 } : null;
  const ga = L.ga && L.ga.stands ? gaLanes(L) : null;
  let z = zF + 62.4;
  for (const k of WEST) { z -= PITCH(k) / 2; slots.push({ id: 'W' + slots.length, yard: 'W', kind: k, x: W.bay, z, h: 1.5 * Math.PI, busy: 0 }); z -= PITCH(k) / 2; }
  let x = x1 + 10.6;
  if (Q) { let q = Q.N - 4.1; CARGO.forEach((k, i) => { q -= PITCH(k) / 2; slots.push({ id: 'C' + i, yard: 'C', kind: k, x: q, z: Q.bay + (k === 'bus' ? 1.5 : 0), h: 0, busy: 0 }); q -= PITCH(k) / 2; }); }
  if (ga) ga.cols.forEach((c, j) => GA[j].forEach((k, i) => slots.push({ id: 'P' + j + i, yard: 'P', kind: k, col: c, x: c + 7 + i * 3.2, z: ga.bay, h: 0, busy: 0, scale: k === 'fuel' ? 0.72 : 1 })));
  EAST.forEach((k, i) => { x += PITCH(k) / 2; slots.push({ id: 'E' + i, yard: 'E', kind: k, x, z: E.bay, h: 0, busy: 0 }); x += PITCH(k) / 2; });
  // רציפי הרכבות: נכנסות מצפון, יוצאות דרומה. n — הטור שבו עולים אליהם
  for (let i = 0; i < 5; i++) slots.push({ id: 'T' + i, yard: 'T', n: W.N, kind: 'train', x: x0 - 4.2 + i * 2.05, z: zF + 60, h: Math.PI, busy: 0 });
  for (let i = 0; i < 4; i++) slots.push({ id: 'U' + i, yard: 'T', n: x1 - 12.6, kind: 'train', x: x1 - 9.6 + i * 2.4, z: zF + 60, h: Math.PI, busy: 0 });
  for (let i = 0; i < N_BUS; i++) slots.push({ id: 'B' + i, yard: 'B', kind: 'bus', x: L.apron.x1 - 7.75 + i * 3.2, z: zF + 30, h: 0, busy: 0 });
  const yard = { x0: x1 + 0.5, x1: L.apron.x1, z0: zF - 27, z1: zF + 0.5 };
  return { W, E, Q, ga, slots, player: { x: W.bay, z: z - 2, h: 0.5 * Math.PI }, yard };
}
const NAMES = { E: ['east', 'מגרש המזרח'], W: ['west', 'מגרש המערב'], C: ['cargo', 'מגרש התובלה'], P: ['private', 'מגרש הפרטיים'] };
/** L.gse: [{ id, name, x0, z0, x1, z1, rows: [{ kind, slots: [{x, z, h}] }] }] */
export function gseLots(L) {
  const D = lotsOf(L), out = [];
  for (const y in NAMES) {
    const S = D.slots.filter((s) => s.yard === y); if (!S.length) continue; const rows = new Map();
    for (const s of S) { if (!rows.has(s.kind)) rows.set(s.kind, []); rows.get(s.kind).push({ x: s.x, z: s.z, h: s.h }); }
    const X = S.map((s) => s.x), Z = S.map((s) => s.z), side = Math.abs(Math.sin(S[0].h)) > 0.5, hx = side ? 5.4 : 2.2, hz = side ? 2.2 : 5.4;
    out.push({ id: NAMES[y][0], name: NAMES[y][1], x0: Math.min(...X) - hx, x1: Math.max(...X) + hx, z0: Math.min(...Z) - hz, z1: Math.max(...Z) + hz, rows: [...rows].map(([kind, slots]) => ({ kind, slots })) });
  }
  return out;
}

/** הפרטיים: שני נתיבי שירות בין הנתיב של הקלים לבין הסילונים. booths — ביתני העובדים */
function gaLanes(L) {
  const z = L.ga.laneZ, x = L.ga.box.x0;   // הנתיבים צמודים לנתיב של הקלים, מצפון למנחת, לשלט ולפנסים של מועדון הטיסה
  return { ZW: z + 7.6, ZE: z + 10.6, lane: z + 2, bay: z + 18, aisle: z + 27.5, x0: x + 8, x1: x + 120, cols: [x + 18, x + 98.7], zFace: L.terminal.zFace, booths: [{ x: x + 68, z: z + 24 }, { x: x + 119, z: z + 29 }] };
}
