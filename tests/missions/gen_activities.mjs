#!/usr/bin/env node
// מחולל הפעילויות (data/activities/*.json) מתוך data/story/side.json ו-world.json:
//   races.json   — 8 המירוצים: נקודת זינוק ונקודות ביקורת לאורך כבישים אמיתיים (מהגרף של world.roads)
//   stunts.json  — 10 הקפיצות (+ הרמפה של משימה 14): מיקום, כיוון, מידות הרמפה, אזור הנחיתה — ל-city/world שיציבו אותן
//   journal.json — 40 דפי היומן: מיקום על מדרכה ליד המקום (near), לא בתוך בניין ולא במים
//   places.json  — הנקודות המשוערות (approx) של הסיפור אחרי ההצמדה (המנוע קורא אותן; בלעדיהן — מצמיד בעצמו באותה דרך)
// שימוש: node tests/missions/gen_activities.mjs [--map out.html]  (המפה — לבדיקה בעין, מחוץ למאגר)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, loadWorld, makeEnv } from './world_node.mjs';
import { resolvePlace, placeKey } from '../../src/systems/missions/places.js';
import { buildCourse } from '../../src/systems/missions/routes.js';
import { pointAlong, polyLength, sampleCheckpoints } from '../../src/systems/missions/roadnet.js';
import { RAMPS, realStunt, rampAt } from '../../src/shared/ramps.js';
import { pointInPoly } from '../../src/shared/terrain.js';

const argv = process.argv.slice(2);
const world = loadWorld();
const env = makeEnv(world);
const side = readJson('data/story/side.json');
const OUT = path.join(ROOT, 'data/activities');
fs.mkdirSync(OUT, { recursive: true });
const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;

// אינדקס בניינים — לבדוק שנקודה לא בתוך בניין
const BCELL = 80;
const bgrid = new Map();
for (const b of world.buildings || []) {
  if (!b.poly) continue;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of b.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let i = Math.floor(x0 / BCELL); i <= Math.floor(x1 / BCELL); i++) for (let j = Math.floor(z0 / BCELL); j <= Math.floor(z1 / BCELL); j++) {
    const k = i * 1000 + j;
    if (!bgrid.has(k)) bgrid.set(k, []);
    bgrid.get(k).push(b.poly);
  }
}
const inBuilding = (x, z, pad = 2) => {
  const a = bgrid.get(Math.floor(x / BCELL) * 1000 + Math.floor(z / BCELL)) || [];
  for (const poly of a) {
    if (pointInPoly(x, z, poly)) return true;
    if (pad && (pointInPoly(x + pad, z, poly) || pointInPoly(x - pad, z, poly) || pointInPoly(x, z + pad, poly) || pointInPoly(x, z - pad, poly))) return true;
  }
  return false;
};
const nodeNear = (x, z, r) => world.roads.nodes.some((n) => (n.x - x) ** 2 + (n.z - z) ** 2 < r * r);

// ---------- places.json: כל הנקודות המשוערות של הסיפור ----------
const approx = [];
const walk = (o, ctxMode) => {
  if (Array.isArray(o)) return o.forEach((x) => walk(x, ctxMode));
  if (!o || typeof o !== 'object') return;
  let mode = ctxMode;
  if (o.type === 'race' || o.type === 'boat_to' || o.type === 'chase') mode = o.boat || o.vehicleKind === 'boat' || o.type === 'boat_to' ? 'water' : 'road';
  if (o.type === 'collect') mode = o.onFoot ? 'foot' : o.winch ? 'water' : 'road';
  if (o.type === 'drive_to' && o.onFoot) mode = 'foot';
  if (o.approx) approx.push({ p: o, mode: mode || 'road' });
  for (const k of Object.keys(o)) walk(o[k], k === 'items' ? mode : k === 'route' || k === 'target' ? mode : mode);
};
for (let c = 1; c <= 6; c++) walk(readJson(`data/story/missions_ch${c}.json`).missions, null);
walk(side.races, 'road');
const places = {};
for (const { p, mode } of approx) {
  const k = placeKey(p) + '|' + mode;
  if (places[k]) continue;
  const q = resolvePlace(p, env, mode);
  places[k] = { x: r1(q.x), z: r1(q.z), heading: r3(q.heading || 0), label: p.label || null, near: p.near || null };
}

// מקומות (POI) שמגיעים אליהם בסירה — הנקודה במים פתוחים (החיפוש יקר בזמן ריצה)
for (let c = 1; c <= 6; c++) for (const m of readJson(`data/story/missions_ch${c}.json`).missions) for (const s of m.steps) {
  const boat = s.type === 'boat_to' || s.boat || s.vehicleKind === 'boat' || s.winch;
  if (!boat) continue;
  const ids = [s.poi, ...(s.route || []), ...((s.items || []).map((i) => i.poi))].filter((x) => typeof x === 'string');
  for (const id of ids) {
    if (places[id + '|water']) continue;
    const q = resolvePlace(id, env, 'water');
    places[id + '|water'] = { x: r1(q.x), z: r1(q.z), heading: 0, label: null, near: id };
  }
}

// ---------- races.json ----------
// מסלולים שתוכננו ביד מול העיר האמיתית (המסלולים בסיפור נכתבו לפני שהעיר נוצרה; הרוח שלהם נשמרת):
const P = (x, z) => ({ x, z });
const RACE_ROUTE = {
  // ספרינט הטיילת: מהקצה הצפוני של טיילת הדקלים, דרך המרינה, לאורך הטיילת עד הקצה הדרומי
  race_promenade: [P(1050, 668), 'marina', 'promenade', P(1088, 2250)],
  // הלילה של העיר העתיקה: מהשוק, דרך תחנת הכיבוי ותחנת הדלק, חזרה למוסך
  race_oldtown: ['old_town_market', 'fire_station', 'gas_station_1', 'garage_turbo'],
  // הדרך המפותלת: מראש הגבעה, בירידה בכל הפיתולים, עד תחנת הדלק שלמטה
  race_hills: ['hills_road_top', P(3374.3, 573.8), P(3266.3, 617), P(3556, 724), P(3326.9, 769.2), P(3211.4, 807.7), P(3318.3, 859.1), P(3229.9, 999.9), 'gas_station_2'],
};
// ספרינט המסלול: על מסלול ההמראה עצמו (לא כביש — משטח שטוח), ממערב למזרח
const RACE_PATH = { race_runway: [[1010, 3600], [2640, 3600]] };
const races = side.races.map((r) => {
  let c;
  if (RACE_PATH[r.id]) {
    const path = RACE_PATH[r.id];
    const cps = sampleCheckpoints(path, 200).map((p) => ({ ...p, lap: 1 }));
    c = { start: cps[0], checkpoints: cps.slice(1), length: Math.round(polyLength(path)), loop: false };
  } else c = buildCourse(RACE_ROUTE[r.id] || r.route, env, { laps: r.laps || 1 });
  if (r.kind === 'drift') {
    // דריפט: אזור (חצרות המכולות), בלי נקודות ביקורת — הניקוד בתוך האזור
    const yard = world.areas.filter((a) => a.kind === 'yard');
    let x = 0, z = 0, n = 0;
    for (const a of yard) for (const [px, pz] of a.poly) { x += px; z += pz; n++; }
    c.zone = { x: r1(x / n), z: r1(z / n), radius: 260 };
    c.checkpoints = [];
  }
  return {
    id: r.id, name: r.name, kind: r.kind, laps: r.laps || 1, giver: r.giver || 'shuki', unlockAfter: r.unlockAfter || null,
    rivals: r.rivals || 0, reward: r.reward || 0, time: r.time || null, scoreTarget: r.scoreTarget || null, timeLimit: r.timeLimit || null,
    start: c.start, zone: c.zone || null, checkpoints: c.checkpoints.map((p) => ({ x: p.x, z: p.z, heading: p.heading, lap: p.lap, label: p.label })), length: c.length, loop: c.loop,
  };
});

// ---------- stunts.json ----------
// רמפה על כביש שקט, רחוק מצמתים, כשהכביש ממשיך ישר אחריה לפחות לאורך הקפיצה
function rampFor(at, minDist, label) {
  const base = resolvePlace(at, env, 'road');
  let best = null;
  for (let r = 0; r <= 320; r += 20) for (let k = 0; k < Math.max(1, r / 10); k++) {
    const a = (k / Math.max(1, r / 10)) * Math.PI * 2;
    const q = env.net.nearest(base.x + Math.cos(a) * r, base.z + Math.sin(a) * r, { maxDist: 60, filter: (e) => !e.bridge && e.cls !== 'highway' && e.cls !== 'lane' });
    if (!q) continue;
    const e = env.net.edge(q.edge);
    // הכיוון: בוחרים את הכיוון שבו נשאר יותר כביש
    const L = polyLength(e.pts);
    let s = 0;
    for (let i = 1; i < q.seg; i++) s += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]);
    s += Math.hypot(e.pts[q.seg][0] - e.pts[q.seg - 1][0], e.pts[q.seg][1] - e.pts[q.seg - 1][1]) * q.t;
    const ahead = L - s, behind = s;
    const fwd = ahead >= behind;
    const room = Math.max(ahead, behind);
    const need = minDist + 45;
    if (room < need) continue;
    // גישה ישרה: לפחות 90 מ' של כביש ישר לפני הרמפה
    const back = fwd ? s - 90 : s + 90;
    if (back < 0 || back > L) continue;
    const pb = pointAlong(e.pts, back);
    const hb = fwd ? pb.heading : (pb.heading + Math.PI) % (Math.PI * 2);
    const s1 = fwd ? s + minDist : s - minDist;
    const land = pointAlong(e.pts, s1);
    const h0 = fwd ? q.heading : (q.heading + Math.PI) % (Math.PI * 2);
    // ישר: הכיוון בנקודת הנחיתה קרוב לכיוון הרמפה
    const hl = fwd ? land.heading : (land.heading + Math.PI) % (Math.PI * 2);
    let dh = Math.abs(((hl - h0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (dh > 0.3) continue;
    const dhb = Math.abs(((hb - h0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (dhb > 0.25) continue;
    if (nodeNear(q.x, q.z, 45) || nodeNear(land.x, land.z, 25)) continue;
    if (env.isWater(land.x, land.z)) continue;
    const score = r + (dh + dhb) * 200;
    if (!best || score < best.score) best = { score, x: q.x, z: q.z, heading: h0, land, cls: q.cls };
  }
  if (!best) return { x: base.x, z: base.z, heading: base.heading || 0, land: { x: base.x, z: base.z }, cls: 'street', fallback: true };
  return best;
}
const RAMP = { length: 12, width: 5.5, height: 2.4 };
const stuntList = side.stunts.map((s) => ({ ...s, kind: 'side' }));
stuntList.push({ id: 'story_m14', name: 'רמפת העפר באתר הבנייה', near: 'hills_road_top', at: { x: 3330, z: 668, approx: true, near: 'hills_road_top' }, minSpeed: 120, minDist: 60, kind: 'story', mission: 'm14' });
const stunts = stuntList.map((s) => realRamp(place(s)));
// המקום, המידות והמהירות של עשר הקפיצות בעיר — הרמפות עצמן, מחוץ לנתיבי התנועה (src/shared/ramps.js)
function realRamp(s) {
  const R = RAMPS[s.id]; if (!R) return s;
  const { radio, ...t } = realStunt(s), [ax, az] = rampAt(R, -110, 0); void radio;
  return { ...t, approach: { x: r1(ax), z: r1(az) } };
}
function place(s) {
  const b = rampFor(s.at, s.minDist || 40, s.name);
  const cls = world.roads.classes[b.cls] || { width: 11 };
  // הרמפה על הנתיב הימני (לא חוסמת את כל הכביש)
  const side = Math.max(0, cls.width / 2 - RAMP.width / 2 - 0.5);
  const rx = b.x + Math.cos(b.heading) * side, rz = b.z + Math.sin(b.heading) * side;
  return {
    id: s.id, name: s.name, near: s.near, kind: s.kind, mission: s.mission || null, minSpeed: s.minSpeed, minDist: s.minDist, reward: s.reward || 0,
    ramp: { x: r1(rx), z: r1(rz), heading: r3(b.heading), ...RAMP, road: { x: r1(b.x), z: r1(b.z), cls: b.cls } },
    landing: { x: r1(b.land.x + Math.cos(b.heading) * side), z: r1(b.land.z + Math.sin(b.heading) * side), radius: 30 },
    approach: { x: r1(rx - Math.sin(b.heading) * 120), z: r1(rz + Math.cos(b.heading) * 120) },
  };
}

// ---------- journal.json ----------
const pages = [];
const byNear = {};
for (const p of side.journal.pages) (byNear[p.near] = byNear[p.near] || []).push(p);
for (const [near, list] of Object.entries(byNear)) {
  const a = env.poi(near);
  list.forEach((pg, idx) => {
    let placed = null;
    for (let r = 45; r <= 260 && !placed; r += 15) {
      for (let k = 0; k < 16 && !placed; k++) {
        const ang = ((pg.num * 2.399) + k * (Math.PI / 8) + idx * Math.PI) % (Math.PI * 2);
        const tx = a.x + Math.cos(ang) * r, tz = a.z + Math.sin(ang) * r;
        const q = resolvePlace({ x: tx, z: tz, approx: true }, { ...env, poi: () => null }, 'foot');
        if (!q || env.isWater(q.x, q.z) || inBuilding(q.x, q.z)) continue;
        if (Math.hypot(q.x - a.x, q.z - a.z) > 300) continue;
        if (pages.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 35)) continue;
        placed = q;
      }
    }
    if (!placed) placed = { x: a.x + 8, z: a.z + 8 };
    pages.push({ id: pg.id, num: pg.num, near, x: r1(placed.x), z: r1(placed.z) });
  });
}
pages.sort((a, b) => a.num - b.num);

const note = 'נוצר ב-tests/missions/gen_activities.mjs מתוך data/story/side.json ו-world.json — לא לערוך ביד.';
const write = (name, obj) => { fs.writeFileSync(path.join(OUT, name), JSON.stringify(obj, null, 1) + '\n'); console.log('נכתב', 'data/activities/' + name, (fs.statSync(path.join(OUT, name)).size / 1024).toFixed(1), 'ק"ב'); };
write('races.json', { version: 1, note, races });
write('stunts.json', { version: 1, note: note + ' הרמפה: x,z = מרכז הרמפה, heading = כיוון הקפיצה (0 צפון, עם כיוון השעון), length/width/height במטרים; landing — אזור הנחיתה.', stunts });
write('journal.json', { version: 1, note, pages });
write('places.json', { version: 1, note: note + ' המפתח: "x,z|mode" של הנקודה המשוערת בסיפור.', places });

// בדיקות בסיסיות
let bad = 0;
for (const r of races) if (!RACE_PATH[r.id]) for (const c of r.checkpoints) { const q = env.net.nearest(c.x, c.z, { maxDist: 30 }); if (!q) { bad++; console.log('✗ נקודת ביקורת רחוקה מכביש', r.id, c); } }
for (const s of stunts) if (env.isWater(s.ramp.x, s.ramp.z) || env.isWater(s.landing.x, s.landing.z)) { bad++; console.log('✗ רמפה במים', s.id); }
for (const p of pages) if (env.isWater(p.x, p.z) || inBuilding(p.x, p.z, 0)) { bad++; console.log('✗ דף במים/בבניין', p.id); }
console.log(bad ? `✗ ${bad} בעיות` : '✓ הכול על כביש / ביבשה');
for (const r of races) console.log(`  ${r.id}: ${r.checkpoints.length} נקודות, ${r.length} מ'`);
for (const s of stunts) console.log(`  ${s.id}: ${(s.ramp.road || {}).cls || s.type} ${Math.round(Math.hypot(s.ramp.x - env.poi(s.near).x, s.ramp.z - env.poi(s.near).z))} מ' מ-${s.near}`);

// מפה לבדיקה בעין
const mi = argv.indexOf('--map');
if (mi >= 0) {
  const out = argv[mi + 1];
  const data = { roads: world.roads.edges.map((e) => [e.cls, e.pts]), sea: world.water.sea, island: world.water.island, river: world.water.river, poi: world.poi, races, stunts, pages, places: Object.values(places), approx: approx.map((a) => a.p) };
  fs.writeFileSync(out, `<!doctype html><meta charset=utf-8><body style="margin:0;background:#111"><canvas id=c width=2000 height=2000></canvas><script>const D=${JSON.stringify(data)};
const c=document.getElementById('c').getContext('2d');const S=0.5;c.scale(S,S);c.fillStyle='#2a2f2a';c.fillRect(0,0,4000,4000);
const poly=(p,f)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fillStyle=f;c.fill();};
const seas=Array.isArray(D.sea[0][0])?D.sea:[D.sea];seas.forEach(s=>poly(s,'#1d4f6b'));if(D.island)poly(Array.isArray(D.island[0][0])?D.island[0]:D.island,'#2a2f2a');if(D.river)poly(Array.isArray(D.river[0][0])?D.river[0]:D.river,'#1d4f6b');
for(const [cls,p] of D.roads){c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.strokeStyle=cls=='highway'?'#bbb':cls=='avenue'?'#999':'#666';c.lineWidth=cls=='highway'?10:cls=='avenue'?7:4;c.stroke();}
c.font='bold 22px sans-serif';for(const p of D.poi){c.fillStyle='#ff0';c.fillRect(p.x-6,p.z-6,12,12);c.fillText(p.id,p.x+8,p.z-8);}
const cols=['#f44','#4f4','#48f','#f4f','#4ff','#fa4','#fff','#a8f'];D.races.forEach((r,i)=>{c.strokeStyle=cols[i];c.lineWidth=6;c.beginPath();r.checkpoints.forEach((q,j)=>{j?c.lineTo(q.x,q.z):c.moveTo(r.start.x,r.start.z),c.lineTo(q.x,q.z)});c.stroke();r.checkpoints.forEach(q=>{c.beginPath();c.arc(q.x,q.z,9,0,7);c.fillStyle=cols[i];c.fill();});c.fillStyle=cols[i];c.fillText(r.id,r.start.x+10,r.start.z+24);});
for(const s of D.stunts){c.fillStyle='#f80';c.save();c.translate(s.ramp.x,s.ramp.z);c.rotate(s.ramp.heading);c.fillRect(-8,-18,16,36);c.restore();c.beginPath();c.moveTo(s.ramp.x,s.ramp.z);c.lineTo(s.landing.x,s.landing.z);c.strokeStyle='#f80';c.lineWidth=4;c.stroke();c.fillText(s.id,s.ramp.x+10,s.ramp.z+10);}
for(const p of D.pages){c.fillStyle='#fff';c.beginPath();c.arc(p.x,p.z,7,0,7);c.fill();}
for(const a of D.approx){c.strokeStyle='#f0f';c.lineWidth=2;c.beginPath();c.arc(a.x,a.z,10,0,7);c.stroke();}
for(const p of D.places){c.fillStyle='#0ff';c.beginPath();c.arc(p.x,p.z,8,0,7);c.fill();if(p.label)c.fillText(p.label,p.x+8,p.z+20);}
</script>`);
  console.log('מפה:', out);
}
