// מגדל הרקיע (r3-skytower): המגרש בגוש 191 במרכז העסקים — המגדל, ביתן המבקרים, מבני השוק סביב האגם, הכיכר,
// הדקלים והפנסים על הטיילת, והמקום 'sky_tower' (מפה, מיני־מפה, טלפון). הפריסה: src/systems/city/skytower/layout.js.
// המזהים של כל הבניינים נשמרים: 8 הבניינים שהיו בגוש מקבלים צורה ותפקיד חדשים (לא נמחקים) — כך המותגים, השלטים
// והכלכלה שקשורים למזהים של שאר העיר לא זזים.
//   skytowerSite(world, log) — על אובייקט העולם (נקרא מ-index.mjs אחרי fixups)
//   node tools/worldgen/skytower.mjs — תיקון במקום של data/world/*.json הקיימים (בלי לייצר את העיר מחדש). אידמפוטנטי.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKY, siteBuildings, plazaPoly, sitePalms, siteLamps, sitePoi, inLot, EXTRA, extraBuildings, EXTRA_POI } from '../../src/systems/city/skytower/layout.js';

export function skytowerSite(world, log = () => {}) {
  const res = { buildings: 0, trees: 0, lamps: 0 };
  const B = siteBuildings();
  const byId = new Map(world.buildings.map((b) => [b.id, b]));
  for (const id of Object.keys(B)) {
    const b = byId.get(+id);
    if (!b) throw new Error('skytower: בניין ' + id + ' לא נמצא');
    if (b.block !== SKY.block) throw new Error('skytower: בניין ' + id + ' לא בגוש ' + SKY.block);
    const n = B[id];
    b.poly = n.poly; b.h = Math.round(n.h * 10) / 10; b.floors = n.floors; b.style = n.style; b.use = n.use;
    if (n.poi) b.poi = n.poi; else delete b.poi;
    if (n.style === 'souk') b.brand = null; else delete b.brand;
    res.buildings++;
  }
  // אין בניין אחר בגוש
  const extra = world.buildings.filter((b) => b.block === SKY.block && !B[b.id]);
  if (extra.length) throw new Error('skytower: בניינים נוספים בגוש: ' + extra.map((b) => b.id).join(','));
  // הכיכר
  world.areas = (world.areas || []).filter((a) => a.id !== 'skytower_plaza');
  world.areas.push({ id: 'skytower_plaza', kind: 'plaza', name: 'כיכר מגדל הרקיע', poly: plazaPoly() });
  // עצים ופנסים: מה שהיה בתוך המגרש — יוצא; הדקלים והפנסים של הטיילת — נכנסים (פעם אחת)
  const P = world.props;
  const t0 = P.trees.length, l0 = P.lamps.length;
  P.trees = P.trees.filter((t) => !inLot(t[0], t[1], 0.5));
  P.lamps = P.lamps.filter((l) => !inLot(l[0], l[1], 0.5));
  res.trees = t0 - P.trees.length; res.lamps = l0 - P.lamps.length;
  for (const t of sitePalms()) P.trees.push(t);
  for (const l of siteLamps()) P.lamps.push(l);
  // המקום
  world.poi = world.poi.filter((p) => p.id !== 'sky_tower');
  const poi = sitePoi();
  // הקשת הקרובה (רחוב הירדן, מדרום לתצפית)
  let best = null;
  for (const e of world.roads.edges) for (let i = 0; i + 1 < e.pts.length; i++) {
    const a = e.pts[i], b = e.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((poi.x - a[0]) * dx + (poi.z - a[1]) * dz) / L2));
    const d = Math.hypot(a[0] + dx * t - poi.x, a[1] + dz * t - poi.z);
    if (!best || d < best.d) best = { d, id: e.id };
  }
  if (best) poi.edge = best.id;
  world.poi.push(poi);
  extrasSite(world, log);
  expoNames(world, log);
  log(`מגדל הרקיע: ${res.buildings} בניינים בגוש ${SKY.block} (מגדל ${SKY.H.toFixed(0)} מ'), יצאו ${res.trees} עצים ו-${res.lamps} פנסים מהמגרש, נכנסו ${sitePalms().length} דקלים ו-${siteLamps().length} פנסים; המקום sky_tower ליד הקשת e${poi.edge}`);
  return res;
}

// ---------- שלב 2: מגדלי התאומים, כיפת המוזיאון, הגלגל בטיילת, מלון המפרש (רק מקום — הוא בים) ----------
const nearestEdge = (world, x, z) => {
  let best = null;
  for (const e of world.roads.edges) for (let i = 0; i + 1 < e.pts.length; i++) {
    const a = e.pts[i], b = e.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
    const d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
    if (!best || d < best.d) best = { d, id: e.id };
  }
  return best;
};
const TAU = Math.PI * 2;
const hdg = (fx, fz) => { let h = Math.atan2(fx, -fz) % TAU; if (h < 0) h += TAU; return Math.round(h * 1000) / 1000; };
const cen = (poly) => { let x = 0, z = 0; for (const p of poly) { x += p[0]; z += p[1]; } return [x / poly.length, z / poly.length]; };
export function extrasSite(world, log = () => {}) {
  const byId = new Map(world.buildings.map((b) => [b.id, b]));
  const res = { updated: 0, added: 0, trees: 0 };
  for (const n of extraBuildings()) {
    let b = n.id != null ? byId.get(n.id) : world.buildings.find((q) => q.lm === n.lm);
    if (n.id != null && (!b || b.block !== EXTRA.twins.block)) throw new Error('extras: בניין ' + n.id + ' לא בגוש ' + EXTRA.twins.block);
    if (!b) { b = { id: world.buildings.length, block: null, district: n.district }; world.buildings.push(b); res.added++; } else res.updated++;
    b.poly = n.poly; b.h = n.h; b.floors = n.floors; b.style = n.style; b.use = n.use;
    if (n.lm) { b.lm = n.lm; b.district = n.district; }
    delete b.brand; delete b.poi;
  }
  // עצים מתחת לבניינים החדשים (ומעגל פנוי סביב הכיפה)
  const P = world.props, t0 = P.trees.length;
  const [dx, dz] = EXTRA.dome.C, [wx, wz] = EXTRA.wheel.C;
  const twins = extraBuildings().filter((q) => q.style === 'twin').map((q) => cen(q.poly));
  P.trees = P.trees.filter((t) => Math.hypot(t[0] - dx, t[1] - dz) > EXTRA.dome.R + 9 && Math.hypot(t[0] - wx, t[1] - wz) > 13 && twins.every((c) => Math.hypot(t[0] - c[0], t[1] - c[1]) > EXTRA.twins.R + 3));
  res.trees = t0 - P.trees.length;
  // המקומות
  const ids = new Set(EXTRA_POI.map((p) => p.id));
  world.poi = world.poi.filter((p) => !ids.has(p.id));
  for (const q of EXTRA_POI) {
    const e = nearestEdge(world, q.at[0], q.at[1]);
    world.poi.push({ id: q.id, kind: 'place', name: q.name, x: q.at[0], z: q.at[1], heading: hdg(q.face[0] - q.at[0], q.face[1] - q.at[1]), edge: e ? e.id : undefined });
  }
  log(`בנייני ציון: ${res.updated} עודכנו (התאומים), ${res.added} נוספו בסוף המערך (כיפה, גלגל), ${res.trees} עצים פונו, ${EXTRA_POI.length} מקומות`);
  return res;
}

// ---------- האצטדיון → היכל התערוכות (בהוראת המתאם): רק השמות שמוצגים; המזהים (stadium, st_sports, sports) נשארים ----------
export const EXPO_RENAME = [['קריית הספורט', 'קריית התערוכות'], ['האצטדיון', 'היכל התערוכות'], ['אצטדיון', 'היכל התערוכות']];
export const expoRename = (t) => { let o = t; for (const [a, b] of EXPO_RENAME) o = o.split(a).join(b); return o; };
export function expoNames(world, log = () => {}) {
  let n = 0;
  const walk = (o) => {
    if (Array.isArray(o)) { for (const x of o) walk(x); return; }
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (k === 'name' && typeof v === 'string') { const r = expoRename(v); if (r !== v) { o[k] = r; n++; } } else if (v && typeof v === 'object') walk(v);
    }
  };
  for (const k of ['districts', 'areas', 'poi', 'rail', 'bus']) walk(world[k]);
  walk(world.roads && world.roads.edges);
  log(`היכל התערוכות: ${n} שמות הוחלפו (רובע, מקום, תחנות, קווים, רחובות)`);
  return n;
}

// ---------- תיקון במקום של הקבצים הקיימים ----------
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../data/world');
  const main = JSON.parse(readFileSync(join(DIR, 'world.json'), 'utf8'));
  const parts = (main.parts || []).map((n) => ({ n, j: JSON.parse(readFileSync(join(DIR, n), 'utf8')) }));
  // אובייקט עולם "מאוחד" שמצביע על אותם אובייקטים — כך השינויים נכתבים בחזרה למקום שלהם
  const w = { ...main, buildings: [], props: { trees: [], lamps: [] }, areas: main.areas || [], poi: main.poi || [], roads: { ...main.roads, edges: [...(main.roads.edges || [])] } };
  const srcOf = [main, ...parts.map((p) => p.j.data)];
  for (const s of srcOf) {
    if (s.buildings) w.buildings.push(...s.buildings);
    if (s.roads && s.roads.edges && s !== main) w.roads.edges.push(...s.roads.edges);
  }
  // עצים ופנסים: מסננים בכל קובץ בנפרד; החדשים — לקובץ הראשון שיש בו את המערך
  const allTrees = [], allLamps = [];
  for (const s of srcOf) { if (s.props && s.props.trees) allTrees.push(...s.props.trees); if (s.props && s.props.lamps) allLamps.push(...s.props.lamps); }
  w.props = { trees: allTrees, lamps: allLamps };
  const before = { trees: allTrees.length, lamps: allLamps.length };
  skytowerSite(w, (m) => console.log('· ' + m));
  // כבר היו? (הרצה חוזרת) — הדקלים/הפנסים של המגרש יצאו ונכנסו מחדש; מחזירים לקבצים
  const keepT = new Set(w.props.trees.map((t) => t.join(','))), keepL = new Set(w.props.lamps.map((l) => l.join(',')));
  let firstT = null, firstL = null;
  for (const s of srcOf) {
    if (s.props && s.props.trees) { s.props.trees = s.props.trees.filter((t) => keepT.has(t.join(','))); if (!firstT) firstT = s.props.trees; }
    if (s.props && s.props.lamps) { s.props.lamps = s.props.lamps.filter((l) => keepL.has(l.join(','))); if (!firstL) firstL = s.props.lamps; }
  }
  const have = (arr) => new Set(arr.map((x) => x.join(',')));
  const hT = new Set(), hL = new Set();
  for (const s of srcOf) { if (s.props && s.props.trees) for (const k of have(s.props.trees)) hT.add(k); if (s.props && s.props.lamps) for (const k of have(s.props.lamps)) hL.add(k); }
  for (const t of sitePalms()) if (!hT.has(t.join(','))) firstT.push(t);
  for (const l of siteLamps()) if (!hL.has(l.join(','))) firstL.push(l);
  // בניינים חדשים (שלב 2) — לסוף מערך הבניינים בחלק האחרון שיש בו בניינים
  const known = new Set(); for (const s of srcOf) if (s.buildings) for (const b of s.buildings) known.add(b);
  const lastB = [...srcOf].reverse().find((s) => s.buildings && s.buildings.length);
  for (const b of w.buildings) if (!known.has(b)) lastB.buildings.push(b);
  main.areas = w.areas; main.poi = w.poi;
  const out = [['world.json', main], ...parts.map((p) => [p.n, p.j])];
  for (const [n, j] of out) {
    const s = JSON.stringify(j);
    if (Buffer.byteLength(s) > 1_300_000) throw new Error(n + ' גדול מדי');
    writeFileSync(join(DIR, n), s);
    console.log(`· נכתב ${n} (${(Buffer.byteLength(s) / 1e6).toFixed(3)} מ"ב)`);
  }
  void before;
}
