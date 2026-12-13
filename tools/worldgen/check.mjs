// בדיקות אוטומטיות לעולם שנוצר. הרצה עצמאית: node tools/worldgen/check.mjs
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { isWater, inRiver, heightAt } from '../../src/shared/terrain.js';
import { Grid, polyBBox, polySegDist, segDist, convexOverlap, plLength } from './geom.mjs';
import { railChecks } from './railcheck.mjs';

const REQUIRED_POI = ['garage_turbo', 'mega_motors', 'radio_station', 'city_square', 'city_hall', 'archive', 'hospital', 'police_hq', 'fire_station', 'mall', 'old_town_market', 'promenade', 'beach', 'marina', 'port_gate', 'port_containers', 'airport_terminal', 'airport_runway', 'stadium', 'racetrack', 'hills_lookout', 'hills_road_top', 'river_bridge_suspension', 'island_bridge', 'island_harbor', 'lighthouse', 'ring_road_north', 'ring_road_south', 'gas_station_1', 'gas_station_2', 'gas_station_3', 'gas_station_4', 'shipwreck_site'];

export function loadFromDisk(dir) {
  const w = JSON.parse(readFileSync(join(dir, 'world.json'), 'utf8'));
  for (const p of w.parts || []) mergeWorldPart(w, JSON.parse(readFileSync(join(dir, p), 'utf8')));
  return w;
}

export function runChecks(dir, log = console.log) {
  const w = loadFromDisk(dir);
  const res = [];
  const ok = (name, pass, info = '') => { res.push(pass); log(`${pass ? '✔' : '✘'} ${name}${info ? ' — ' + info : ''}`); };
  const { nodes, edges, classes } = w.roads;

  // 1. רשת הכבישים: מחוברת, קצוות תקינים
  const adj = nodes.map(() => []);
  let badRef = 0;
  for (const e of edges) {
    if (!nodes[e.a] || !nodes[e.b]) { badRef++; continue; }
    const A = nodes[e.a], B = nodes[e.b], p0 = e.pts[0], p1 = e.pts[e.pts.length - 1];
    if (Math.hypot(A.x - p0[0], A.z - p0[1]) > 0.2 || Math.hypot(B.x - p1[0], B.z - p1[1]) > 0.2) badRef++;
    adj[e.a].push(e.b); adj[e.b].push(e.a);
  }
  ok('קצוות הקשתות תואמים לצמתים', badRef === 0, `${badRef} שגויות`);
  const seen = new Uint8Array(nodes.length); const st = [0]; seen[0] = 1; let cnt = 1;
  while (st.length) { const u = st.pop(); for (const v of adj[u]) if (!seen[v]) { seen[v] = 1; cnt++; st.push(v); } }
  const used = nodes.filter(n => adj[n.id].length).length;
  ok('כל הכבישים ברכיב קשירות אחד', cnt === used, `${cnt}/${used} צמתים`);

  // 2. גשרים: 3 על הנהר (אחד תלוי), גשר האי ארוך
  const riverBridges = [], types = new Set();
  for (const e of edges) if (e.bridge && e.pts.some(p => inRiver(p[0], p[1]))) { riverBridges.push(e.name + (e.bridgeType === 'suspension' ? ' (תלוי)' : '')); types.add(e.bridgeType); }
  // כל כביש שאינו גשר לא חוצה את הנהר
  ok('3 גשרים על הנהר, אחד תלוי', riverBridges.length === 3 && types.has('suspension'), riverBridges.join(', '));
  const isl = edges.filter(e => e.bridge && e.bridgeType === 'long');
  ok('גשר ארוך לאי', isl.length === 1 && plLength(isl[0].pts) > 250, isl.length ? Math.round(plLength(isl[0].pts)) + ' מ׳' : '');
  // כבישים שאינם גשר — לא במים
  let wetRoad = 0;
  for (const e of edges) if (!e.bridge) for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i]; if (isWater((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) { wetRoad++; break; } }
  ok('אין כביש רגיל במים', wetRoad === 0, `${wetRoad} קשתות`);

  // 3. בניינים: לא חותכים כביש, לא במים, לא חופפים זה לזה
  const RS = []; const rg = new Grid(50);
  for (const e of edges) { const h = classes[e.cls].width / 2; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i]; RS.push([a[0], a[1], b[0], b[1], h]); rg.insert(RS.length - 1, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); } }
  let onRoad = 0, wet = 0, overl = 0; const bg = new Grid(40); const ex = [];
  for (const b of w.buildings) {
    const bb = polyBBox(b.poly);
    for (const i of rg.query(bb[0] - 15, bb[1] - 15, bb[2] + 15, bb[3] + 15)) { const s = RS[i]; if (polySegDist(b.poly, s[0], s[1], s[2], s[3]) < s[4] - 0.05) { onRoad++; if (ex.length < 5) ex.push(b.id); break; } }
    if (b.poly.some(p => isWater(p[0], p[1]))) wet++;
    for (const j of bg.query(bb[0], bb[1], bb[2], bb[3])) if (convexOverlap(b.poly, w.buildings[j].poly, -0.05)) { overl++; break; }
    bg.insert(b.id, bb[0], bb[1], bb[2], bb[3]);
  }
  ok('אין בניין שחותך כביש', onRoad === 0, `${onRoad}${ex.length ? ' (למשל ' + ex.join(',') + ')' : ''} מתוך ${w.buildings.length}`);
  ok('אין בניין במים', wet === 0, `${wet}`);
  ok('אין בניינים חופפים', overl === 0, `${overl}`);

  // 4. מקומות: כולם קיימים, על יבשה, ליד כביש (חוץ מהאונייה)
  const ids = new Set(w.poi.map(p => p.id));
  const missing = REQUIRED_POI.filter(i => !ids.has(i));
  ok('כל המקומות מהטבלה קיימים', missing.length === 0, missing.join(', '));
  const roadEdgeDist = (x, z) => { let d = Infinity; for (const i of rg.query(x - 300, z - 300, x + 300, z + 300)) { const s = RS[i]; d = Math.min(d, segDist(x, z, s[0], s[1], s[2], s[3]) - s[4]); } return d; };
  const bad = [];
  for (const p of w.poi) {
    if (p.id === 'shipwreck_site') { if (!isWater(p.x, p.z)) bad.push(p.id + ':לא במים'); continue; }
    const bridge = p.kind === 'bridge';
    if (!bridge && isWater(p.x, p.z)) bad.push(p.id + ':במים');
    const d = roadEdgeDist(p.x, p.z);
    const lim = p.id === 'airport_runway' ? 300 : ['airport_runway', 'hills_lookout', 'port_containers', 'beach', 'old_town_market', 'city_square'].includes(p.id) ? 90 : 25;
    if (d > lim) bad.push(`${p.id}:${Math.round(d)}מ׳ מכביש`);
  }
  ok('כל מקום על יבשה ונגיש מכביש', bad.length === 0, bad.join(', '));

  // 5. מסלולים במים (אוניות ומעבורת), רכבת, אוטובוסים, נקודת התחלה
  let dry = 0;
  for (const p of [...w.paths.ships, ...w.paths.ferry]) for (let i = 1; i < p.pts.length - 1; i++) { const a = p.pts[i - 1], b = p.pts[i]; for (let t = 0; t <= 1; t += 0.1) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (!isWater(x, z) && (x > 0 && x < 4000)) { dry++; break; } } }
  ok('מסלולי אוניות ומעבורת במים', dry === 0, `${dry} קטעים ביבשה`);
  ok('רכבת: לולאה ותחנות', w.rail.loop.length > 50 && w.rail.stations.length >= 5, `${w.rail.stations.length} תחנות`);
  // (r3-rail) המסילה: פרופיל, עמודים מחוץ לכבישים, רצועה נקייה, תחנות (tools/worldgen/railcheck.mjs)
  railChecks(w, ok);
  const busOk = w.bus.loops.length >= 2 && w.bus.loops.every(L => {
    // הקשתות רצופות וחוזרות להתחלה
    let cur = null, first = null;
    for (let i = 0; i < L.edges.length; i++) { const e = edges[L.edges[i]]; const [s, t] = L.dirs[i] > 0 ? [e.a, e.b] : [e.b, e.a]; if (cur !== null && s !== cur) return false; if (first === null) first = s; cur = t; }
    return cur === first && L.stops.length >= 3;
  });
  ok('קווי אוטובוס סגורים ורציפים', busOk, w.bus.loops.map(L => `${L.id}: ${L.stops.length} תחנות, ${(L.length / 1000).toFixed(1)} ק"מ`).join(' · '));
  const sp = w.spawns.player;
  ok('נקודת התחלה על כביש', sp && roadEdgeDist(sp.x, sp.z) < 0, sp ? `${sp.x},${sp.z}` : '');
  const hOk = [...w.poi, ...w.props.billboards, ...w.spawns.parked].every(o => o.heading >= 0 && o.heading < 6.2832);
  ok('כיוונים בטווח [0, 2π)', hOk);

  // 6. קבצים: גודל וציון סינון
  const files = ['world.json', ...(w.parts || [])];
  const big = files.filter(f => statSync(join(dir, f)).size > 1_300_000);
  ok('כל קובץ ≤ 1.3 מ"ב', big.length === 0, files.map(f => `${f} ${(statSync(join(dir, f)).size / 1e6).toFixed(2)}`).join(', '));
  const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const nfDirs = [join(ROOT, 'tools'), '/home/user/turbo-city/work/deliver/2026-11-17/nfkiss/tools'].filter(d => existsSync(join(d, 'nf_words.py')));
  if (!nfDirs.length) ok('ציון סינון', true, 'דילוג: nf_words.py לא נמצא');
  else {
    let worst = 0;
    for (const f of files) {
      const out = execFileSync('python3', [join(ROOT, 'tools/nf_score.py'), join(dir, f), '--mb', '1.3', '--show', '1'], { env: { ...process.env, PYTHONPATH: nfDirs[0] }, encoding: 'utf8' });
      const m = out.match(/מקסימום ([\d.]+)/); if (m) worst = Math.max(worst, +m[1]);
    }
    ok('ציון סינון ≤ 20 בכל קובץ', worst <= 20, `מקסימום ${worst}`);
  }
  const pass = res.every(Boolean);
  log(pass ? 'כל הבדיקות עברו' : 'יש בדיקות שנכשלו');
  return pass;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../../data/world');
  process.exitCode = runChecks(dir) ? 0 : 1;
}
