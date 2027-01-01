// מגרש היבוא, החלק הכבד (r9-import-heavy) — הפריסה של שלושת המגרשים שממערב למגרש הרכבים: אוטובוסים (צפון), מסחריות (אמצע) ומשאיות (דרום).
// בלי three: הקרקע והמפה (importlot.js · applyImport), הבנייה (city/importheavy.js), הקנייה והרכב מהאונייה (systems/port). heading 0 = צפון.
// המקום: מה שהיה חצר המכולות המזרחית (port_yard3). הערימות שעמדו כאן צופפו לחצר שמצפון לדרך הנמל (STACKS_TO).
export const SITE = { x0: 1311.6, x1: 1371.6, z0: 2816, z1: 3021.9, y: 2.684 };   // y — פני האספלט, מעל הבטון של החצר (כמו WEST)
/** בצבע המופע ברשת התפאורה: רכב יבוא חדש, בלי מספר — במקום הלוחית מסגרת כהה ריקה (city/pull.js) */
export const NO_PLATE = 40;
/** השדרה: מעבר אחד רחב לכל האורך, דרך שלושת המגרשים. כאן גם משאית מסתובבת */
export const SPINE = { x: 1344.9, x0: 1338.2, x1: 1351.8 };
const XW = 1312.1, DW = 26, XE = 1351.9, DE = 19.4;                             // הקצה המערבי והעומק של הגוש המערבי והמזרחי
/** השערים: אל דרך הנמל (דרך כביש הגישה), אל מגרש הרכבים, ואל הדרך מהרציף */
export const GATE_BUS = { x: SITE.x1, z: 2846, hw: 4.2 }, GATE_VAN = { x: SITE.x1, z: 2925.6, hw: 2.55 }, GATE_TRUCK = { x: SPINE.x, z: SITE.z1, hw: 6.2 };
/** הדרך משער האוטובוסים אל כביש הגישה */
export const ROAD_BUS = { x0: SITE.x1, x1: 1388.7, z0: GATE_BUS.z - GATE_BUS.hw, z1: GATE_BUS.z + GATE_BUS.hw };

const W = '#F1F1EE', S = '#AEB4BA', G = '#4A4F55', K = '#15181C', B = '#2F7FD1', D = '#24476B', R = '#C8312B', N = '#1F8A70', T = '#2AA6B8', O = '#E06A1A', Y = '#F5B700';
/** דגם: [אורך, מרחק בין שורות] — האורך כמו ב-street/parked_data.js */
const M = { cargovan: [5.7, 2.38], longvan: [6.4, 2.38], citivan: [4.56, 2.24], workpickup: [5.66, 2.26], truck: [8, 3], lighttruck: [6.95, 2.78], conttruck: [8.4, 3], semi: [6.3, 3], tanker: [9.2, 3], tow: [7.34, 2.72], bus: [12, 3.12], turbo_citybus: [12, 3.12], turbo_bus: [6.1, 2.72] };
/** המגרשים. z0/z1 — מגדר לגדר. רשימת השורות מצפון לדרום: [דגם או דגמים בטור, [צבע, כמה שורות]…]. מספר — רווח ריק במטרים (שער או ביתן).
 *  load — כמה שורות אחרונות עומדות חצי ריקות, ומתמלאות מהאונייה */
export const LOTS = [
  { id: 'buses', name: 'יבוא אוטובוסים', z0: SITE.z0, z1: 2868.6, z: 2818.4, hue: '#1F7A4D', west: { id: 'ל', rows: [['bus', [[N, 4], [W, 4], [B, 4], [W, 3]]]] },
    east: { id: 'מ', rows: [['turbo_bus', [[Y, 3]]], ['longvan', [[W, 4], [S, 2]]], 9.4, [['bus', 'longvan'], [[W, 2], [T, 2]]]] } },
  { id: 'vans', name: 'יבוא מסחריות', z0: 2868.6, z1: 2941.4, z: 2870.6, hue: '#1F6FB0', west: { id: 'נ', rows: [['cargovan', [[W, 7], [S, 3], [G, 1]]], ['longvan', [[W, 4], [S, 2]]], ['citivan', [[W, 5], [S, 2]]], ['workpickup', [[W, 4], [S, 2]]]] },
    east: { id: 'ס', rows: [['citivan', [[W, 7], [S, 3], [R, 2]]], ['cargovan', [[W, 7], [S, 3]]], 7.2, ['workpickup', [[W, 3], [G, 1]]]] } },
  { id: 'trucks', name: 'יבוא משאיות', z0: 2941.4, z1: SITE.z1, z: 2944.6, hue: '#B4541A', west: { id: 'ע', rows: [['semi', [[W, 3], [B, 2], [R, 1]]], ['truck', [[W, 5], [B, 1]]], ['conttruck', [[W, 3], [O, 1]]], ['lighttruck', [[W, 3], [B, 2]]], ['tow', [[O, 2], [Y, 2]]]] },
    east: { id: 'פ', rows: [['truck', [[W, 6]]], ['tanker', [[W, 4], [B, 1]]], 6.4, ['semi', [[W, 2], [N, 1], [R, 1]]], ['conttruck', [[W, 3], [B, 2]]], ['lighttruck', [[W, 2]]]] } },
];
/** מקומות ריקים שמתמלאים מהאונייה: [מגרש, אות, דגם, כמה מהשורות האחרונות שלו] */
const LOAD = [['vans', 'נ', 'cargovan', 2], ['vans', 'ס', 'cargovan', 2], ['trucks', 'פ', 'lighttruck', 1]];
/** כל המקומות, כמו SLOTS של importlot.js, ועוד lot — המגרש. החזית אל השדרה; בשורות שמתמלאות נכנסים עם האף פנימה */
export const HSLOTS = [], HLANES = [], HBLOCKS = [];
for (const L of LOTS) for (const side of ['west', 'east']) {
  const q = L[side], west = side === 'west', x0 = west ? XW : XE, deep = west ? DW : DE, out = west ? Math.PI / 2 : -Math.PI / 2; let z = L.z, lane = 0; const first = z;
  for (const r of q.rows) { if (typeof r === 'number') { z += r; continue; }
    const types = Array.isArray(r[0]) ? r[0] : [r[0]], step = Math.max(...types.map((t) => M[t][1])), total = r[1].reduce((s, c) => s + c[1], 0), load = LOAD.find((l) => l[0] === L.id && l[1] === q.id && l[2] === types[0]); let nth = 0;
    for (const [hex, k] of r[1]) for (let j = 0; j < k; j++, lane++, nth++) {
      const row = []; for (let u = 0, i = 0; ; i++) { const t = types.length > 1 ? types[i] : types[0]; if (!t) break; const l = M[t][0], gap = types.length > 1 ? 0.5 : Math.min(0.42, Math.max(0.08, (deep % l) / Math.max(1, Math.floor(deep / l)))); if (u + l > deep + 0.01) break; row.push([t, u + l / 2]); u += l + gap; }
      const cz = z + step / 2, far = load && nth >= total - load[3], n = row.length; HLANES.push({ types, lot: L.id, block: q.id, lane, z: cz, step, x0, x1: x0 + deep, full: !far });
      row.forEach(([type, u], i) => HSLOTS.push({ i: 0, lot: L.id, block: q.id, lane, ord: i, x: west ? x0 + deep - u : x0 + u, z: cz, h: far ? out + Math.PI : out, a: SPINE.x, type, hex: i && hex === W && L.id !== 'trucks' && (lane * 2 + i) % 3 === 0 ? [G, S, D][(lane + i) % 3] : hex, /* מאחורי השורה החזיתית: אחד מכל שלושה אפור, כסף או כחול כהה */ full: !far || i === n - 1 })); // i 0 — צמוד לשדרה
      z += step;
    } }
  HBLOCKS.push({ lot: L.id, id: q.id, x0, x1: x0 + deep, z0: first, z1: z, west });
  if (z > L.z1 - 0.4) console.warn(`[import] ${L.id} ${q.id}: השורות גולשות מהגדר ב-${(z - L.z1).toFixed(1)} מ'`);
}
export const heavyCount = () => { const n = {}; for (const q of HSLOTS) if (q.full) n[q.lot] = (n[q.lot] || 0) + 1; return n; };

/** המקומות על המפה, ב"לאן נוסעים?" וב-F4: בשער של כל מגרש, מבחוץ. יחד עם import_lot — אתר אחד בארבעה חלקים */
export const heavyPois = () => [['import_vans', 'מגרש היבוא: מסחריות', SPINE.x, 2873.4, Math.PI], ['import_trucks', 'מגרש היבוא: משאיות', GATE_TRUCK.x, 3018, 0], ['import_buses', 'מגרש היבוא: אוטובוסים', 1368, GATE_BUS.z, -Math.PI / 2]].map(([id, name, x, z, heading]) => ({ id, kind: 'place', name, x, z, heading, radius: 14, building: null }));

// ---------- ערימות המכולות שעמדו כאן ----------
const inSite = (x, z) => x > SITE.x0 - 1 && x < SITE.x1 + 1 && z > SITE.z0 - 2 && z < SITE.z1 + 2;
/** התאים הפנויים בחצר שמצפון לדרך הנמל (אותה רשת של world.json): [x, z] של הפינה */
const CELL = { xs: [1317, 1336, 1355], z0: 2586, dz: 17, n: 12, w: 15, d: 12.4 };
export function applyHeavy(world) {
  const Bl = (world && world.buildings) || [], stacks = Bl.filter((b) => b && b.style === 'containers' && b.poly), at = (b) => [b.poly.reduce((s, p) => s + p[0], 0) / b.poly.length, b.poly.reduce((s, p) => s + p[1], 0) / b.poly.length];
  const pos = stacks.map((b) => [b, ...at(b)]), mine = pos.filter(([, x, z]) => inSite(x, z)).map((q) => q[0]), free = [];
  for (let k = CELL.n - 1; k >= 0; k--) for (const x of [...CELL.xs].reverse()) { const z = CELL.z0 + k * CELL.dz; if (k === 0 && x === 1355) continue; /* כביש הטבעת עובר כאן */ if (x === 1317 && z > 2700 && z < 2757) continue; /* כאן עומד המנוף של "המכולה מהנמל" (missions/actions/ch4_container.js): החצר נשארת פנויה */ if (!pos.some(([, a, b]) => Math.abs(a - x - CELL.w / 2) < 9 && Math.abs(b - z - CELL.d / 2) < 8)) free.push([x, z]); }
  mine.sort((a, b) => (b.id === 115) - (a.id === 115) || (b.id === 114) - (a.id === 114) || b.h - a.h || a.id - b.id); // 114, 115 — הטורים עם הסימן של טורבו (economy/port_mark.js): ראשונים, הכי קרוב לשער
  mine.forEach((b, i) => { const c = free[i]; if (c) { b.poly = [[c[0], c[1]], [c[0] + CELL.w, c[1]], [c[0] + CELL.w, c[1] + CELL.d], [c[0], c[1] + CELL.d]]; b.h = 10.4; b.floors = 4; } else { const o = mine[i % free.length]; b.poly = o.poly.map((p) => p.slice()); b.gone = true; } }); // gone — לא מצויר ולא על המפה. הרשומה נשארת (הבניינים נשלפים לפי מקום ברשימה), ובמקום של ערימה אחרת, שלא יהיה קיר בלתי נראה
  for (const [b, x, z] of pos) if (!b.gone && x > 1312 && x < 1385 && z > 2580 && z < 2790 && b.h < 7.8) { b.h = 10.4; b.floors = 4; } // צפוף יותר: ערימות נמוכות עלו לארבע קומות
  const y3 = (world.areas || []).find((a) => a.id === 'port_yard3'); if (y3) y3.bare = true; // בלי סימוני המכולות והתרנים שלהן (city/areas.js)
  const rc = (id, name, a, b, c, d) => ({ id, kind: 'dealer', name, poly: [[a, c], [b, c], [b, d], [a, d]] });
  for (const L of LOTS) world.areas.push(rc('import_' + L.id, L.name, SITE.x0, SITE.x1, L.z0, L.z1));
  world.areas.push(rc('import_road2', '', ROAD_BUS.x0, ROAD_BUS.x1, ROAD_BUS.z0, ROAD_BUS.z1));
  const pr = world.props || {}, out = (q) => !(q[0] > SITE.x0 - 1.5 && q[0] < SITE.x1 + 2 && q[1] > SITE.z0 - 2 && q[1] < SITE.z1 + 2) && !(q[0] > ROAD_BUS.x0 - 1 && q[0] < ROAD_BUS.x1 + 1 && q[1] > ROAD_BUS.z0 - 1.5 && q[1] < ROAD_BUS.z1 + 1.5);
  for (const k of ['trees', 'lamps']) if (Array.isArray(pr[k])) pr[k] = pr[k].filter(out);
}
