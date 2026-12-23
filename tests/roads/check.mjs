#!/usr/bin/env node
// בדיקת חיבורי הכבישים על כל העיר (כל הקשתות, הצמתים והכיכרות). בונה את הרשת כמו המשחק (tests/roads/lib.mjs) ובודק:
//  א. מדרכה / אבן שפה בתוך משטח של כביש (פוליגון מול פוליגון)   ב. שני קטעי כביש שנחתכים בלי צומת בגרף
//  ג. חורים בצמתים וחפיפות של משטחי כביש (z-fighting)            ד. קצה מת שנוגע בכביש אחר
//  ה. מדרגה בגובה בין כביש/מדרכה לצומת                            ו. כיכרות ויציאות
//  ז. מעברי חצייה, קווי עצירה וסימונים — על הכביש
//  ח–י. (סבב 5, tests/roads/ride.mjs) קפיצה אנכית בנסיעה (פרופיל הקרקע הפיזית בכל highway/avenue ובגשרים), הכביש מול השטח
//       (שטח שבוקע, אספלט שמרחף/שוקע ביחס לקרקע של הרכב), שפות "תלויות"/קבורות; והדוח של הבוט (tests/roads/drive.mjs), אם קיים
// פלט: tests/roads/report.json (רשימה עם קואורדינטות וחומרה) + סיכום. קוד יציאה 1 אם יש בעיות "גבוהות".
// שימוש: node tests/roads/check.mjs [--out path] [--quiet]
import { TB } from '../../src/shared/bigbridges.js';
import fs from 'node:fs';
import path from 'node:path';
import { buildNet, hits, samplesIn, inTri, triY, ROOT } from './lib.mjs';
import { ROAD_LIFT, CURB_H } from '../../src/systems/city/roads.js';
import { rideChecks } from './ride.mjs';

const args = process.argv.slice(2);
const outPath = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'tests', 'roads', 'report.json');
const quiet = args.includes('--quiet');

const t0 = Date.now();
const B = buildNet();
const { net, tris, curbs, marks, H } = B;
const E = net.E, J = net.J;
const issues = [];
const add = (type, sev, x, z, info) => issues.push({ type, sev, x: +x.toFixed(1), z: +z.toFixed(1), info });
const own = (o) => (o.t === 'e' ? 'e' + o.id : 'n' + o.id);
const isRoad = (t) => t.cls === 'road';

// ---- א. מדרכה בתוך כביש ----
{
  const agg = new Map(); // walkOwner|roadOwner → {area, x, z}
  for (const w of tris) {
    if (w.cls !== 'walk') continue;
    const pts = samplesIn(w, 2);
    const per = w.area / pts.length;
    for (const [x, z] of pts) {
      const h = hits(B, x, z, (t) => isRoad(t) && Math.abs(triY(t, x, z) - (triY(w, x, z) - CURB_H)) < 1.2, 0.05);
      if (!h.length) continue;
      const key = own(w.o) + '|' + own(h[0].o);
      let a = agg.get(key); if (!a) agg.set(key, (a = { area: 0, x: 0, z: 0, n: 0 }));
      a.area += per; if (!a.n) { a.x = x; a.z = z; } a.n++;
    }
  }
  for (const [key, a] of agg) {
    if (a.area < 0.08) continue;
    const sev = a.area > 1 ? 'high' : a.area > 0.25 ? 'medium' : 'low';
    add('walk_in_road', sev, a.x, a.z, `${key} שטח ${a.area.toFixed(2)} מ"ר`);
  }
  // אבן שפה (דופן בגובה הכביש) שיש כביש משני צדיה
  const cagg = new Map();
  for (const c of curbs) {
    const mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2;
    const base = H(mx, mz) + ROAD_LIFT;
    if (c.y < base - 0.05) continue; // דופן חיצונית (יורדת לקרקע) — לא אבן השפה
    const L = Math.hypot(c.x1 - c.x0, c.z1 - c.z0) || 1;
    const nx = -(c.z1 - c.z0) / L, nz = (c.x1 - c.x0) / L;
    const on = (s) => hits(B, mx + nx * s, mz + nz * s, (t) => isRoad(t) && Math.abs(triY(t, mx + nx * s, mz + nz * s) - c.y) < 1.2, 0.05).length > 0;
    const walk = (s) => hits(B, mx + nx * s, mz + nz * s, (t) => t.cls === 'walk' || t.cls === 'island', 0.02).length > 0;
    if (on(0.3) && on(-0.3) && !walk(0.3) && !walk(-0.3)) {
      const key = own(c.o);
      let a = cagg.get(key); if (!a) cagg.set(key, (a = { len: 0, x: 0, z: 0, n: 0 }));
      a.len += L; if (!a.n) { a.x = mx; a.z = mz; } a.n++;
    }
  }
  for (const [key, a] of cagg) {
    if (a.len < 0.3) continue;
    add('curb_in_road', a.len > 1.5 ? 'high' : 'medium', a.x, a.z, `${key} אורך ${a.len.toFixed(1)} מ'`);
  }
}

// ---- ב. קטעים שנחתכים בלי צומת ----
{
  const segs = [];
  for (const q of E) for (let i = 0; i + 1 < q.pts.length; i++) segs.push({ q, i, a: q.pts[i], b: q.pts[i + 1] });
  const cell = 40, G = new Map();
  segs.forEach((s, si) => {
    for (let x = Math.floor(Math.min(s.a[0], s.b[0]) / cell); x <= Math.floor(Math.max(s.a[0], s.b[0]) / cell); x++)
      for (let z = Math.floor(Math.min(s.a[1], s.b[1]) / cell); z <= Math.floor(Math.max(s.a[1], s.b[1]) / cell); z++) {
        const k = x * 1000 + z; let a = G.get(k); if (!a) G.set(k, (a = [])); a.push(si);
      }
  });
  const seen = new Set();
  for (const arr of G.values()) for (let u = 0; u < arr.length; u++) for (let v = u + 1; v < arr.length; v++) {
    const s = segs[arr[u]], r = segs[arr[v]];
    if (s.q === r.q) continue;
    const key = arr[u] < arr[v] ? arr[u] + ':' + arr[v] : arr[v] + ':' + arr[u];
    if (seen.has(key)) continue; seen.add(key);
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], ex = r.b[0] - r.a[0], ez = r.b[1] - r.a[1];
    const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((r.a[0] - s.a[0]) * ez - (r.a[1] - s.a[1]) * ex) / den, w = ((r.a[0] - s.a[0]) * dz - (r.a[1] - s.a[1]) * dx) / den;
    if (t <= 1e-6 || t >= 1 - 1e-6 || w <= 1e-6 || w >= 1 - 1e-6) continue;
    const x = s.a[0] + dx * t, z = s.a[1] + dz * t;
    // ליד צומת משותף? (קשתות שנפגשות בצומת ונחתכות מיד אחריו)
    const shared = [s.q.e.a, s.q.e.b].filter((n) => n === r.q.e.a || n === r.q.e.b);
    if (shared.some((n) => Math.hypot(net.nodes[n].x - x, net.nodes[n].z - z) < 3)) continue;
    // קצה מת שקוצר בבנייה לפני נקודת החיתוך — לא נוגע בפועל (נשאר בדוח כ"נמוכה")
    const trimmedAway = (q, px, pz) => {
      let best = 0, bd = Infinity;
      for (let i = 0; i < q.pts.length; i++) { const d = Math.hypot(q.pts[i][0] - px, q.pts[i][1] - pz); if (d < bd) { bd = d; best = q.arcS[i]; } }
      return (J[q.e.a].type === 'end' && best < q.trimA + 3) || (J[q.e.b].type === 'end' && best > q.L - q.trimB - 3);
    };
    if (trimmedAway(s.q, x, z) || trimmedAway(r.q, x, z)) { add('cross_no_node', 'low', x, z, `e${s.q.e.id} × e${r.q.e.id} — קצה מת, קוצר בבנייה (צומת חסר בגרף)`); continue; }
    const brg = s.q.e.bridge || r.q.e.bridge;
    if (brg) {
      const sq = s.q.e.bridge ? s.q : r.q;
      // גובה הסיפון בנקודה
      let best = null, bd = Infinity; for (const p of sq.samples || []) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } }
      if (best && best.deck != null && best.deck - H(x, z) > 4.5) continue; // מעבר עילי אמיתי
    }
    add('cross_no_node', shared.length ? 'medium' : 'high', x, z, `e${s.q.e.id} × e${r.q.e.id}${shared.length ? ' (אחרי צומת משותף)' : ''}`);
  }
}

// ---- ג. חורים וחפיפות ----
{
  const roundC = J.filter((j) => j.type === 'round');
  const inIsland = (x, z) => roundC.some((j) => Math.hypot(x - j.n.x, z - j.n.z) < j.island + 0.9);
  const hagg = [];
  for (const q of E) {
    const step = 1.5;
    // קצה מת שהבנייה קיצרה (כדי שלא ייגע בכביש אחר) — הקטע המקוצר לא אמור להיות סלול
    const jA = J[q.e.a], jB = J[q.e.b];
    const sA = jA.type === 'end' ? q.trimA : 0, sB = jB.type === 'end' ? q.trimB : 0;
    for (let s = 0.2 + sA; s <= q.L - 0.2 - sB; s += step) {
      // נקודה וכיוון
      let i = 1; while (i < q.arcS.length - 1 && q.arcS[i] < s) i++;
      const a = q.pts[i - 1], b = q.pts[i], seg = q.arcS[i] - q.arcS[i - 1] || 1e-6, f = (s - q.arcS[i - 1]) / seg;
      const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
      const px = a[0] + (b[0] - a[0]) * f, pz = a[1] + (b[1] - a[1]) * f;
      const rx = -tz, rz = tx;
      // הנתיבים עצמם (מטר פנימה מהשפה — הפינות המעוגלות של הצמתים מעגלות את המטר החיצוני)
      for (let o = -q.hw + 1; o <= q.hw - 1 + 1e-6; o += Math.max(1, (q.hw * 2 - 2) / 4)) {
        const x = px + rx * o, z = pz + rz * o;
        if (inIsland(x, z)) continue;
        // (r4-bridges) בין הצירים של גשר המגדלים אין כביש קבוע — הכנפיים הנעות מכסות בדיוק את הפתח (tests/city/bigbridges.mjs)
        if (q.e.bridgeType === 'bascule' && z > TB.hingeN && z < TB.hingeS) continue;
        const h = hits(B, x, z, (t) => isRoad(t) || t.cls === 'island', 0);
        if (!h.length) {
          // על פיתולים חדים הקו האמצעי יכול לצאת מהרצועה עצמה — רק אם גם משטח השוליים לא מכסה
          if (hits(B, x, z, (t) => t.cls === 'shoulder' || t.cls === 'walk', 0).length && Math.abs(o) > q.hw - 1.2) continue;
          hagg.push({ x, z, e: q.e.id, near: s < 40 ? q.e.a : s > q.L - 40 ? q.e.b : -1 });
        }
      }
    }
  }
  // קיבוץ החורים
  const used = new Array(hagg.length).fill(false);
  for (let i = 0; i < hagg.length; i++) {
    if (used[i]) continue;
    const grp = [hagg[i]]; used[i] = true;
    for (let k = i + 1; k < hagg.length; k++) if (!used[k] && grp.some((g) => Math.hypot(g.x - hagg[k].x, g.z - hagg[k].z) < 4)) { grp.push(hagg[k]); used[k] = true; }
    const x = grp.reduce((s, g) => s + g.x, 0) / grp.length, z = grp.reduce((s, g) => s + g.z, 0) / grp.length;
    // עד 7 נקודות סמוך לצומת = קצה מעוגל של אי תנועה בזווית חדה (נבדק בצילומים) — בינונית; יותר — חור אמיתי
    const sev = grp.length >= 8 || (grp[0].near < 0 && grp.length >= 3) ? 'high' : 'medium';
    add('hole', sev, x, z, `e${grp[0].e}${grp[0].near >= 0 ? ' ליד n' + grp[0].near : ''} — ${grp.length} נקודות בלי משטח`);
  }
  // חפיפה של משטחי כביש משני בעלים (z-fighting): רק אם הגבהים כמעט שווים
  const agg = new Map();
  for (const r of tris) {
    if (!isRoad(r)) continue;
    const pts = samplesIn(r, 1);
    const per = r.area / pts.length;
    for (const [x, z] of pts) {
      const h = hits(B, x, z, (t) => isRoad(t) && t !== r && own(t.o) !== own(r.o) && Math.abs(triY(t, x, z) - triY(r, x, z)) < 0.3, 0.1);
      if (!h.length) continue;
      const k1 = own(r.o), k2 = own(h[0].o);
      const key = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
      let a = agg.get(key); if (!a) agg.set(key, (a = { area: 0, x: 0, z: 0, n: 0 }));
      a.area += per / 2; if (!a.n) { a.x = x; a.z = z; } a.n++;
    }
  }
  for (const [key, a] of agg) {
    if (a.area < 0.5) continue;
    add('road_overlap', a.area > 6 ? 'medium' : 'low', a.x, a.z, `${key} חפיפה ${a.area.toFixed(1)} מ"ר`);
  }
}

// ---- ד. קצוות מתים ----
{
  for (const j of J) {
    if (j.type !== 'end') continue;
    const it = j.list[0]; const q0 = E[it.ei];
    if (!it.ok) continue;
    // נקודת הקצה האמיתית (אחרי הקיצוץ בבנייה)
    const x = it.px, z = it.pz;
    let best = null;
    for (const q of E) {
      if (q === q0) continue;
      if (q.e.a === j.ni || q.e.b === j.ni) continue;
      for (let i = 0; i + 1 < q.pts.length; i++) {
        const a = q.pts[i], b = q.pts[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        const d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) - q.hw - q.sw - q0.hw - q0.sw;
        if (!best || d < best.d) best = { d, q };
      }
    }
    if (best && best.d < 0.5) add('dead_end_touch', best.d < 0 ? 'high' : 'medium', x, z, `n${j.ni} (e${q0.e.id}) ↔ e${best.q.e.id}, מרווח ${best.d.toFixed(1)} מ'`);
  }
}

// ---- ה. מדרגות גובה ----
{
  const V = new Map();
  for (const t of B.raw) {
    if (t.l !== 'ground' || (t.cls !== 'road' && t.cls !== 'walk')) continue;
    const ar = Math.abs((t.b[0] - t.a[0]) * (t.c[2] - t.a[2]) - (t.c[0] - t.a[0]) * (t.b[2] - t.a[2]));
    if (ar < 1e-4) continue;
    for (const p of [t.a, t.b, t.c]) {
      const k = Math.round(p[0] * 20) + ':' + Math.round(p[2] * 20);
      let a = V.get(k); if (!a) V.set(k, (a = [])); a.push({ y: p[1], o: own(t.o), x: p[0], z: p[2] });
    }
  }
  const agg = new Map();
  for (const arr of V.values()) {
    if (arr.length < 2) continue;
    const owners = new Set(arr.map((a) => a.o)); if (owners.size < 2) continue;
    // קבוצות לפי בעלים: ההפרש בין בעלים שונים, בהתעלמות מההבדל הקבוע של אבן השפה (0 או CURB_H)
    for (let i = 0; i < arr.length; i++) for (let k = i + 1; k < arr.length; k++) {
      if (arr[i].o === arr[k].o) continue;
      const d = Math.abs(arr[i].y - arr[k].y);
      const dd = Math.min(d, Math.abs(d - CURB_H));
      if (dd > 0.04 && d < 5) {
        const key = [arr[i].o, arr[k].o].sort().join('|');
        let a = agg.get(key); if (!a || a.d < dd) agg.set(key, { d: dd, x: arr[i].x, z: arr[i].z });
      }
    }
  }
  for (const [key, a] of agg) add('height_step', a.d > 0.3 ? 'high' : a.d > 0.1 ? 'medium' : 'low', a.x, a.z, `${key} מדרגה ${a.d.toFixed(2)} מ'`);
}

// ---- ו. כיכרות ----
{
  for (const j of J) {
    if (j.type !== 'round') continue;
    const L = j.list.filter((it) => it.ok);
    if (L.length < 2) { add('roundabout', 'medium', j.n.x, j.n.z, `n${j.ni} — כיכר עם ${L.length} יציאות`); continue; }
    for (let k = 0; k < L.length; k++) {
      const a = L[k], b = L[(k + 1) % L.length];
      const qa = E[a.ei], qb = E[b.ei];
      const ang = (it, q, side) => { const [rx, rz] = [-it.tz, it.tx]; return Math.atan2(it.pz + rz * q.hw * side - j.n.z, it.px + rx * q.hw * side - j.n.x); };
      const a0 = ang(a, qa, 1), a1 = ang(b, qb, -1);
      let d = a1 - a0; while (d < 0) d += Math.PI * 2;
      if (d > Math.PI * 1.6 && L.length > 2) add('roundabout', 'high', j.n.x, j.n.z, `n${j.ni} — יציאות e${qa.e.id}/e${qb.e.id} חופפות (קשת ${(d * 57.3).toFixed(0)}°)`);
      const dist = Math.hypot(a.px - j.n.x, a.pz - j.n.z);
      if (dist < j.R) add('roundabout', 'medium', a.px, a.pz, `n${j.ni} — יציאה e${qa.e.id} מתחילה בתוך הטבעת`);
    }
  }
}

// ---- ז. סימונים ----
{
  const agg = new Map();
  for (const m of marks) {
    const x = (m.ax + m.bx + m.cx) / 3, z = (m.az + m.bz + m.cz) / 3;
    const onRoad = hits(B, x, z, (t) => isRoad(t) && Math.abs(triY(t, x, z) - m.y) < 0.1, 0).length > 0;
    const onWalk = hits(B, x, z, (t) => (t.cls === 'walk' || t.cls === 'island') && Math.abs(triY(t, x, z) - m.y) < 1, 0.02).length > 0;
    if (onRoad && !onWalk) continue;
    const kind = m.o.t === 'n' ? 'xwalk_stop' : 'lane_mark';
    const key = kind + '|' + own(m.o);
    let a = agg.get(key); if (!a) agg.set(key, (a = { area: 0, x: 0, z: 0, n: 0, walk: 0 }));
    a.area += m.area; if (!a.n) { a.x = x; a.z = z; } a.n++; if (onWalk) a.walk++;
  }
  for (const [key, a] of agg) {
    if (a.area < 0.15) continue;
    const [kind, o] = key.split('|');
    const sev = kind === 'xwalk_stop' ? (a.area > 1 ? 'high' : 'medium') : a.area > 2 ? 'medium' : 'low';
    add('marking_off_road', sev, a.x, a.z, `${o} ${kind === 'xwalk_stop' ? 'מעבר חצייה/קו עצירה' : 'קו נתיב'} — ${a.area.toFixed(2)} מ"ר מחוץ לכביש${a.walk ? ' (על מדרכה)' : ''}`);
  }
}

// ---- ח–י. נסיעה והכביש מול השטח (ride.mjs) ----
const ride = rideChecks(B, add);
// ---- הבוט עם הפיזיקה האמיתית (tests/roads/drive.mjs) — הדוח שלו מצורף (drive_jump), אם רץ; ‎--no-drive — בלי ----
let drive = null;
{
  const dp = path.join(ROOT, 'tests', 'roads', 'drive_report.json');
  if (!args.includes('--no-drive') && fs.existsSync(dp)) {
    try {
      const d = JSON.parse(fs.readFileSync(dp, 'utf8'));
      drive = { generated: d.generated, issues: (d.issues || []).length, blocking: 0 };
      for (const i of d.issues || []) {
        add(i.type || 'drive_jump', i.sev, i.x, i.z, i.info);
        // כישלון של ממש בנסיעה: הרכב באוויר, נפילה, או מדרגה של 25 ס"מ ומעלה (תאוצה גבוהה בלבד — מסומנת, לא מכשילה)
        if (i.sev === 'high' && (i.kind === 'air' || i.kind === 'fall' || (i.kind === 'step' && Math.abs(i.value || 0) >= 0.25))) drive.blocking++;
      }
    } catch (e) { drive = { error: String(e.message || e) }; }
  }
}

// ---- סיכום ----
const bySev = { high: 0, medium: 0, low: 0 };
const byType = {};
for (const i of issues) { bySev[i.sev]++; byType[i.type] = byType[i.type] || { high: 0, medium: 0, low: 0 }; byType[i.type][i.sev]++; }
const order = { high: 0, medium: 1, low: 2 };
issues.sort((a, b) => order[a.sev] - order[b.sev] || a.type.localeCompare(b.type));
let km = 0; for (const q of E) km += q.L;
const report = {
  generated: new Date().toISOString(),
  stats: { edges: E.length, nodes: J.length, km: +(km / 1000).toFixed(1), junctions: J.filter((j) => j.type === 'junction').length, roundabouts: J.filter((j) => j.type === 'round').length, ends: J.filter((j) => j.type === 'end').length, tris: tris.length, curbs: curbs.length, marks: marks.length, ms: Date.now() - t0, ride: { profiles: ride.profiles, km: +ride.km.toFixed(1), surfacePts: ride.surfacePts }, drive },
  bySev, byType, issues,
};
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(report, null, 1));
console.log(`כבישים: ${report.stats.km} ק"מ, ${E.length} קשתות, ${report.stats.junctions} צמתים, ${report.stats.roundabouts} כיכרות, ${report.stats.ends} קצוות — ${report.stats.ms} מ"ש`);
for (const [t, c] of Object.entries(byType)) console.log(`  ${t.padEnd(18)} גבוהה ${c.high}  בינונית ${c.medium}  נמוכה ${c.low}`);
console.log(`סה"כ: גבוהה ${bySev.high}, בינונית ${bySev.medium}, נמוכה ${bySev.low} → ${outPath}`);
if (!quiet) for (const i of issues.filter((i) => i.sev === 'high').slice(0, 40)) console.log(`  [${i.sev}] ${i.type} (${i.x}, ${i.z}) ${i.info}`);
// קוד היציאה: בעיה "גבוהה" בבדיקות הגאומטריה (א–י), או כישלון של ממש בנסיעת הבוט (ראו למעלה)
const geoHigh = issues.filter((i) => i.sev === 'high' && i.type !== 'drive_jump').length;
if (drive && drive.issues) console.log(`הבוט (${drive.generated}): ${drive.issues} בעיות, ${drive.blocking} מכשילות (באוויר / נפילה / מדרגה ≥ 25 ס"מ)`);
process.exitCode = geoHigh > 0 || (drive && drive.blocking > 0) ? 1 : 0;
