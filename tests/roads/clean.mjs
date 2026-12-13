#!/usr/bin/env node
// "ניקוי נוסף של הכבישים" (גרסה 2, r2-roads-clean) — בדיקה אחת שעוברת על כל רשת הכבישים ובודקת את כל הסוגים
// שהבעלים ביקש, ונכשלת אם משהו מהם חוזר. בונה את הרשת כמו המשחק (tests/roads/lib.mjs), מריצה את check.mjs
// (הבדיקות הגאומטריות של סבבים 4–5) ומוסיפה את מה שלא נבדק עד היום:
//   1. float      — כביש שצף או שקוע בקרקע (surface_float / surface_hover / terrain_through / edge_gap / edge_buried)
//   2. zfight     — שני משטחים זה על זה: כביש מול כביש (road_overlap), כביש מול משטח של שטח (חניון, רחבה, מסלול) —
//                   area_zfight, וסימון שקרוב מדי לאספלט או נמוך ממנו — mark_zfight
//   3. walk       — מדרכה / אבן שפה בתוך הכביש (walk_in_road / curb_in_road)
//   4. cut        — קצוות חתוכים: חור במשטח (hole), קטעים שנחתכים בלי צומת (cross_no_node), קשת שלא נבנתה (edge_cut)
//   5. marks      — סימון מחוץ לכביש (marking_off_road), סימון כפול (mark_double — שני סימונים של בעלים שונים זה על זה),
//                   קו רציף שבור (mark_broken)
//   6. junction   — צמתים מבולגנים: כיכרות (roundabout), זרועות צמודות (junction_arms), שני צמתים שהמשטחים שלהם
//                   נבלעים זה בזה (junction_merge), שתי קשתות בין אותם שני צמתים (junction_double)
//   7. dead_end   — רחובות ללא מוצא: שלוחה קצרה (dead_end_stub), קצה שנוגע בכביש אחר (dead_end_touch), קצה שכמעט
//                   מגיע לכביש אחר ולא מתחבר (dead_end_near). רחוב סגור רגיל (כיפה) — נספר, לא בעיה
//   8. jump       — קפיצות גובה ומדרגות (height_step / ride_profile / ride_step, והבוט — drive_jump, אם רץ)
//   9. objects    — עצים, פנסים, רמזורים, תמרורים, ספסלים/פחים/ברזים, שלטי חוצות, בניינים ואבנים על הכביש או בתוכו
//                   (obj_on_road; ומדרכה — bld_on_walk)
//  10. dark       — קטעים בלי תאורה בלילה (unlit) בכל כביש מואר (מהיר, שדרה, רחוב, גשר; סמטה בעיר העתיקה ובאי)
// פלט: tests/roads/clean_report.json + סיכום לפי הסוגים. קוד יציאה 1 אם יש בעיה "גבוהה" או "בינונית" באחד הסוגים.
// (הבינוניות של check.mjs שנבדקו בעין ונשארו בכוונה — ALLOW למטה, עם הסבר.)
// שימוש: node tests/roads/clean.mjs [--out path] [--quiet] [--no-drive] [--before path]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildNet, hits, samplesIn, triY, ROOT } from './lib.mjs';
import * as ROADS from '../../src/systems/city/roads.js';
import { pointInPoly } from '../../src/shared/terrain.js';
import { SPEC as ROCKSLIDE } from '../../src/systems/city/rockslide.js';

const args = process.argv.slice(2);
const outPath = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'tests', 'roads', 'clean_report.json');
const quiet = args.includes('--quiet');
const t0 = Date.now();

// ---------- הבדיקות של check.mjs (תהליך נפרד, דוח זמני) ----------
const tmp = path.join(os.tmpdir(), `roads_check_${process.pid}.json`);
try {
  execFileSync(process.execPath, [path.join(ROOT, 'tests', 'roads', 'check.mjs'), '--out', tmp, '--quiet', ...(args.includes('--no-drive') ? ['--no-drive'] : [])], { stdio: 'ignore' });
} catch { /* קוד יציאה 1 = יש "גבוהות" — הדוח נכתב בכל זאת */ }
const base = JSON.parse(fs.readFileSync(tmp, 'utf8'));
fs.rmSync(tmp, { force: true });

const B = buildNet();
const { net, world, H, tris, marks } = B;
const { ROAD_LIFT } = ROADS;
const E = net.E, J = net.J;
const issues = [];
const add = (type, sev, x, z, info) => issues.push({ type, sev, x: +x.toFixed(1), z: +z.toFixed(1), info });
// הבוט (drive_jump): כמו ב-check.mjs — רק "גבוהה" (באוויר / נפילה / מדרגה ≥ 25 ס"מ) מכשילה; הבינוניות שלו (פסגות הגשרים של
// סבב 5, מדרגות של 8–24 ס"מ ב-raycast על הגשרים) נרשמות כנמוכות
for (const i of base.issues) issues.push(i.type === 'drive_jump' && i.sev === 'medium' ? { ...i, sev: 'low', info: i.info + ' (הבוט — בינונית)' } : i);
const own = (o) => (o.t === 'e' ? 'e' + o.id : 'n' + o.id);
const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
};
const along = (q, s) => {
  const P = q.pts, A = q.arcS;
  s = Math.max(0, Math.min(q.L, s));
  let i = 1; while (i < A.length - 1 && A[i] < s) i++;
  const a = P[i - 1], b = P[i], seg = A[i] - A[i - 1] || 1e-6, t = (s - A[i - 1]) / seg;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
};
// משטח נסיעה (אספלט / שוליים / משטח צומת) בגובה הקרקע בנקודה — לא סיפון של גשר שעובר מעל
const driveAt = (x, z, r = 0) => {
  const g = H(x, z) + ROAD_LIFT;
  const f = (t) => (t.cls === 'road' || t.cls === 'shoulder') && Math.abs(triY(t, x, z) - g) < 1.2;
  const pts = r > 0 ? [[x, z], [x + r, z], [x - r, z], [x, z + r], [x, z - r]] : [[x, z]];
  let best = null;
  for (const [px, pz] of pts) for (const t of hits(B, px, pz, f, 0)) if (!best || (best.cls === 'shoulder' && t.cls === 'road')) best = t;
  return best;
};

// ---------- 2. z-fighting: כביש מול משטחי השטחים, וסימונים מול האספלט ----------
{
  // הגובה של כל משטח שטח (areas.js, SURF): lift מעל הקרקע. כביש (ROAD_LIFT) שחופף לשטח בפחות מ-3 ס"מ הפרש — מהבהב
  const LIFT = { plaza: 0.13, site: 0.08, parking: 0.08, runway: 0.08, taxiway: 0.075, apron: 0.07, yard: 0.07 };
  const agg = new Map();
  const areas = (world.areas || []).filter((a) => LIFT[a.kind] != null && Array.isArray(a.poly) && a.poly.length >= 3).map((a) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of a.poly) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    return { a, minX, maxX, minZ, maxZ };
  });
  for (const t of tris) {
    if (t.cls !== 'road' && t.cls !== 'shoulder') continue;
    const A = areas.filter((r) => t.maxX >= r.minX && t.minX <= r.maxX && t.maxZ >= r.minZ && t.minZ <= r.maxZ);
    if (!A.length) continue;
    const pts = samplesIn(t, 1), per = t.area / pts.length;
    for (const [x, z] of pts) {
      for (const r of A) {
        if (!pointInPoly(x, z, r.a.poly)) continue;
        const d = Math.abs(triY(t, x, z) - (H(x, z) + LIFT[r.a.kind]));
        if (d >= 0.03) continue;
        const key = own(t.o) + '|' + r.a.id;
        let g = agg.get(key); if (!g) agg.set(key, (g = { area: 0, x, z, d }));
        g.area += per;
      }
    }
  }
  // בינונית: פחות מ-1.5 ס"מ (פחות מההפרש של הסימונים מעל האספלט — materials.js: "1.2–1.6 ס"מ"); 1.5–3 ס"מ — נמוכה
  for (const [key, g] of agg) if (g.area >= 0.5) add('area_zfight', g.area > 4 && g.d < 0.015 ? 'medium' : 'low', g.x, g.z, `${key.replace('|', ' ↔ שטח ')} — ${g.area.toFixed(1)} מ"ר בהפרש ${(g.d * 100).toFixed(1)} ס"מ`);
  // סימון: לפחות 8 מ"מ מעל המשטח שמתחתיו (ב-roads.js ‏15 מ"מ); מתחת לו — לא נראה / מהבהב
  const magg = new Map();
  for (const m of marks) {
    const x = (m.ax + m.bx + m.cx) / 3, z = (m.az + m.bz + m.cz) / 3;
    const under = hits(B, x, z, (t) => t.cls === 'road' && Math.abs(triY(t, x, z) - m.y) < 0.1, 0);
    if (!under.length) continue;
    const gap = m.y - Math.max(...under.map((t) => triY(t, x, z)));
    if (gap >= 0.008) continue;
    const key = own(m.o);
    let g = magg.get(key); if (!g) magg.set(key, (g = { area: 0, x, z, gap }));
    g.area += m.area; g.gap = Math.min(g.gap, gap);
  }
  for (const [key, g] of magg) if (g.area >= 0.1) add('mark_zfight', g.gap < 0 ? 'medium' : 'low', g.x, g.z, `${key} סימון ${(g.gap * 1000).toFixed(0)} מ"מ מעל האספלט · ${g.area.toFixed(2)} מ"ר`);
}

// ---------- 4. קשת שלא נבנתה (קצה חתוך) ----------
// קשת שהרצועה שלה לא נבנתה (נבלעה בין שני צמתים) — בעיה רק אם יש בה מקום בלי משטח (אחרת היא "צמתים צמודים" — סעיף 6)
for (const q of E) {
  const drawn = q.draw && q.draw.length >= 2;
  if (drawn || q.L <= 1) continue;
  let open = 0, ox = 0, oz = 0;
  for (let s = 0; s <= q.L; s += 1) for (const o of [-q.hw + 1, 0, q.hw - 1]) {
    const p = along(q, s), x = p[0] - p[3] * o, z = p[1] + p[2] * o;
    if (!hits(B, x, z, (t) => t.cls === 'road' || t.cls === 'island', 0).length) { open++; ox = x; oz = z; }
  }
  if (open) add('edge_cut', open > 6 ? 'high' : 'medium', ox, oz, `e${q.e.id} (${q.e.cls}, ${q.L.toFixed(1)} מ') — לא נבנה משטח, ${open} נקודות פתוחות`);
}

// ---------- 5. סימונים: כפול ושבור ----------
{
  // כפול: משולש סימון של בעלים אחד שהמרכז שלו בתוך משולש סימון של בעלים אחר (שני מעברי חצייה / קו של קשת על מעבר)
  const MG = new Map(), C = 4;
  marks.forEach((m, i) => {
    for (let a = Math.floor(m.minX / C); a <= Math.floor(m.maxX / C); a++) for (let b = Math.floor(m.minZ / C); b <= Math.floor(m.maxZ / C); b++) {
      const k = a * 100003 + b; let l = MG.get(k); if (!l) MG.set(k, (l = [])); l.push(i);
    }
  });
  const inT = (t, x, z) => {
    const d1 = (x - t.bx) * (t.az - t.bz) - (t.ax - t.bx) * (z - t.bz), d2 = (x - t.cx) * (t.bz - t.cz) - (t.bx - t.cx) * (z - t.cz), d3 = (x - t.ax) * (t.cz - t.az) - (t.cx - t.ax) * (z - t.az);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  const agg = new Map();
  for (const m of marks) {
    const x = (m.ax + m.bx + m.cx) / 3, z = (m.az + m.bz + m.cz) / 3;
    for (const i of MG.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) {
      const o = marks[i];
      if (o === m || own(o.o) === own(m.o) || Math.abs(o.y - m.y) > 0.3 || !inT(o, x, z)) continue;
      const a = own(m.o), b = own(o.o), key = a < b ? a + '|' + b : b + '|' + a;
      let g = agg.get(key); if (!g) agg.set(key, (g = { area: 0, x, z }));
      g.area += m.area / 2;
      break;
    }
  }
  for (const [key, g] of agg) if (g.area >= 0.15) add('mark_double', g.area > 0.8 ? 'medium' : 'low', g.x, g.z, `${key} — סימונים זה על זה, ${g.area.toFixed(2)} מ"ר`);
  // שבור: הקווים הרציפים (כביש מהיר — קווי השפה; שדרה דו־סטרית — הקו הכפול באמצע) לאורך כל הקטע הבנוי
  const MGc = (x, z) => MG.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || [];
  const onMark = (x, z) => MGc(x, z).some((i) => { const m = marks[i]; return m.o.t === 'e' && inT(m, x, z); });
  for (const q of E) {
    const S = q.draw;
    if (!S || S.length < 2 || q.race) continue;
    const cls = q.e.cls, Bk = q.e.lanesB || 0;
    const offs = cls === 'highway' ? [-(q.hw - 0.55), q.hw - 0.55] : cls === 'avenue' && Bk > 0 ? [0.14] : [];
    if (!offs.length) continue;
    const s0 = S[0].s + 1, s1 = S[S.length - 1].s - 1;
    for (const off of offs) {
      let run = 0, worst = 0, wx = 0, wz = 0;
      for (let s = s0; s <= s1; s += 0.5) {
        let i = 1; while (i < S.length - 1 && S[i].s < s) i++;
        const a = S[i - 1], b = S[i], f = (s - a.s) / (b.s - a.s || 1);
        const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
        const tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f, tl = Math.hypot(tx, tz) || 1;
        const px = x - (tz / tl) * off, pz = z + (tx / tl) * off;
        if (onMark(px, pz)) { run = 0; continue; }
        run += 0.5;
        if (run > worst) { worst = run; wx = px; wz = pz; }
      }
      if (worst >= 1.5) add('mark_broken', worst > 4 ? 'medium' : 'low', wx, wz, `e${q.e.id} (${cls}) קו רציף שבור — ${worst.toFixed(1)} מ' בלי סימון`);
    }
  }
}

// ---------- 6. צמתים מבולגנים ----------
{
  for (const j of J) {
    if (j.type !== 'junction' && j.type !== 'round') continue;
    const L = j.list.filter((it) => it.ok);
    if (L.length < 2) continue;
    // זרועות צמודות: זווית קטנה בין שתי זרועות שכנות (המשטחים והמדרכות נבלעים זה בזה)
    const ang = L.map((it) => Math.atan2(it.tz, it.tx)).sort((a, b) => a - b);
    let minA = Infinity;
    for (let k = 0; k < ang.length; k++) { let d = (k + 1 < ang.length ? ang[k + 1] : ang[0] + Math.PI * 2) - ang[k]; minA = Math.min(minA, d); }
    const deg = (minA * 180) / Math.PI;
    if (j.type === 'junction' && deg < 25) add('junction_arms', deg < 15 ? 'medium' : 'low', j.n.x, j.n.z, `n${j.ni} — שתי זרועות בזווית ${deg.toFixed(0)}°`);
  }
  // שתי קשתות בין אותם שני צמתים (אחת "מסתובבת" סביב השנייה): הרצועות והצמתים נבלעים זה בזה — משולש אספלט, קווים שבורים
  const pairs = new Map();
  for (const q of E) { if (q.e.a === q.e.b || q.e.bridge) continue; const k = Math.min(q.e.a, q.e.b) + ':' + Math.max(q.e.a, q.e.b); if (!pairs.has(k)) pairs.set(k, []); pairs.get(k).push(q); }
  // (רק כשהן צמודות: הקצרה קצרה מ-40 מ', או שאמצע הארוכה עד 25 מ' ממנה — לולאה רחוקה, כמו גוש משולש, היא רחוב רגיל)
  const plD = (x, z, P) => { let d = Infinity; for (let i = 0; i + 1 < P.length; i++) d = Math.min(d, segDist(x, z, P[i], P[i + 1])); return d; };
  for (const L of pairs.values()) if (L.length > 1 && (L.sort((a, b) => a.L - b.L), L[0].L < 40 || plD(...along(L[1], L[1].L / 2).slice(0, 2), L[0].pts) <= 25)) { const p = along(L[0], L[0].L / 2); add('junction_double', 'medium', p[0], p[1], `n${L[0].e.a}–n${L[0].e.b}: ${L.map((q) => `e${q.e.id} (${q.e.cls}, ${q.L.toFixed(0)} מ')`).join(' + ')} — שתי קשתות בין אותם צמתים`); }
  // שני צמתים שהקשת ביניהם נבלעה (הקטע הבנוי קצר ממטר) — משטח אחד מבולגן עם מעברים וקווי עצירה צפופים
  for (const q of E) {
    const ja = J[q.e.a], jb = J[q.e.b];
    const real = (j) => j.type === 'junction' || j.type === 'round';
    if (!real(ja) || !real(jb) || q.e.a === q.e.b) continue;
    const left = q.L - q.trimA - q.trimB;
    if (left < 1 && q.L < 25) {
      const p = along(q, q.L / 2);
      add('junction_merge', q.L < 8 ? 'medium' : 'low', p[0], p[1], `n${q.e.a}–n${q.e.b} (e${q.e.id}, ${q.L.toFixed(1)} מ') — שני צמתים צמודים, משטח אחד`);
    }
  }
}

// ---------- 7. רחובות ללא מוצא ----------
let culDeSacs = 0;
{
  for (const j of J) {
    if (j.type !== 'end') continue;
    const it = j.list[0], q = E[it.ei];
    const x = j.n.x, z = j.n.z;
    let best = null;
    for (const o of E) {
      if (o === q) continue;
      for (let i = 0; i + 1 < o.pts.length; i++) {
        const d = segDist(x, z, o.pts[i], o.pts[i + 1]) - o.hw;
        if (!best || d < best.d) best = { d, o };
      }
    }
    const built = q.L - q.trimA - q.trimB;
    if (q.L < 15 || built < 8) { add('dead_end_stub', 'medium', x, z, `n${j.ni} (e${q.e.id}) — שלוחה ללא מוצא באורך ${q.L.toFixed(1)} מ' (נבנו ${built.toFixed(1)} מ')`); continue; }
    if (best && best.d < 1) { add('dead_end_touch', 'high', x, z, `n${j.ni} (e${q.e.id}) — נגמר על e${best.o.e.id} (${best.d.toFixed(1)} מ' מהאספלט) בלי צומת`); continue; }
    if (best && best.d < 18 && best.o.e.cls !== 'dirt' && !best.o.e.bridge) { add('dead_end_near', 'medium', x, z, `n${j.ni} (e${q.e.id}, ${q.e.cls}) — נגמר ${best.d.toFixed(1)} מ' מ-e${best.o.e.id} (${best.o.e.cls}) ולא מתחבר`); continue; }
    culDeSacs++;
  }
}

// ---------- 9. עצמים על הכביש ----------
const objCount = {};
{
  const agg = new Map();
  const check = (kind, x, z, r, info, sevRoad = 'high') => {
    objCount[kind] = (objCount[kind] || 0) + 1;
    const t = driveAt(x, z, r);
    if (!t) return;
    const key = kind + '|' + Math.round(x) + ':' + Math.round(z);
    if (agg.has(key)) return;
    agg.set(key, 1);
    add('obj_on_road', t.cls === 'road' ? sevRoad : 'medium', x, z, `${info} על ה${t.cls === 'road' ? 'אספלט' : 'שוליים'} של ${own(t.o)}`);
  };
  const P = world.props || {};
  (P.trees || []).forEach((t, i) => check('tree', t[0], t[1], 0.35, `עץ #${i} (${t[2]})`));
  (P.lamps || []).forEach((l, i) => check('lamp', l[0], l[1], 0.15, `פנס #${i}`));
  for (const b of P.billboards || []) {
    const W = b.size === 'large' ? 12 : 6.4, ux = Math.cos(b.heading), uz = Math.sin(b.heading);
    for (const s of [-0.5, 0, 0.5]) check('billboard', b.x + ux * W * s, b.z + uz * W * s, 0.3, `שלט חוצות ${b.id}`);
  }
  for (const s of B.signalHeads || []) check('signal', s.x, s.z, 0.15, `עמוד רמזור (n${s.node})`);
  // תפאורת רחוב (props.js — אותו חישוב): ספסלים, פחים, ברזים ותמרורי עצור
  const hash1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const sampleAt = (S, s) => {
    let i = 1; while (i < S.length - 1 && S[i].s < s) i++;
    const a = S[i - 1], b = S[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx + (b.tx - a.tx) * t, tz: a.tz + (b.tz - a.tz) * t };
  };
  for (const qd of E) {
    if (!qd.samples || qd.samples.length < 2 || qd.sw < 2.4 || qd.e.bridge) continue;
    if (qd.dist === 'rural' || qd.dist === 'port_airport') continue;
    const S = qd.samples;
    if (S[S.length - 1].s - S[0].s < 30) continue;
    let k = 0;
    for (let s = S[0].s + 12; s < S[S.length - 1].s - 12; s += 26, k++) {
      const p = sampleAt(S, s), tl = Math.hypot(p.tx, p.tz) || 1, rx = -p.tz / tl, rz = p.tx / tl;
      const side = (k + qd.e.id) % 2 ? 1 : -1;
      const hsh = hash1(qd.e.id * 101 + k);
      if (hsh >= 0.8) continue;
      const off = hsh < 0.7 ? qd.hw + qd.sw - 0.7 : qd.hw + 0.45;
      check(hsh < 0.42 ? 'bench' : hsh < 0.7 ? 'bin' : 'hydrant', p.x + rx * off * side, p.z + rz * off * side, 0.2, `${hsh < 0.42 ? 'ספסל' : hsh < 0.7 ? 'פח' : 'ברז כיבוי'} (e${qd.e.id})`);
    }
  }
  for (const j of J) {
    if (j.type !== 'junction' || j.n.signal || j.list.length < 3) continue;
    const maxHw = Math.max(...j.list.map((it) => E[it.ei].hw));
    for (const it of j.list) {
      const qd = E[it.ei];
      if (!it.ok || qd.hw >= maxHw - 0.1 || qd.e.cls === 'highway') continue;
      const rx = -it.tz, rz = it.tx, off = qd.sw > 0 ? qd.hw + Math.max(0.5, Math.min(1.0, qd.sw * 0.4)) : qd.hw + (qd.shoulder ? 1.6 : 0.6) + 0.4;
      let x = it.px - rx * off, z = it.pz - rz * off;
      if (net.clearAt) { const to = ROADS.placeClear(net.clearAt, x, z, -rx, -rz, it.tx, it.tz); if (!to) continue; [x, z] = to; }
      check('stop', x, z, 0.1, `תמרור עצור (n${j.ni}, e${qd.e.id})`);
    }
  }
  const RING8 = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
  // בניינים: דגימה של המצולע (פנים + היקף) מול משטחי הנסיעה; ומול המדרכה
  const bagg = new Map();
  for (const b of world.buildings || []) {
    const poly = b.poly; if (!poly || poly.length < 3) continue;
    objCount.building = (objCount.building || 0) + 1;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of poly) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    const pts = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], c = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 1));
      for (let k = 0; k < n; k++) pts.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
    }
    for (let x = minX + 1; x < maxX; x += 2) for (let z = minZ + 1; z < maxZ; z += 2) if (pointInPoly(x, z, poly)) pts.push([x, z]);
    for (const [x, z] of pts) {
      const g = H(x, z) + ROAD_LIFT;
      const h = hits(B, x, z, (t) => t.cls !== 'island' && Math.abs(triY(t, x, z) - g) < 1.2, 0.05);
      if (!h.length) continue;
      const onRoad = h.find((t) => t.cls === 'road' || t.cls === 'shoulder');
      const t = onRoad || h[0];
      // מדרכה: רק נקודה "עמוקה" — כל הסביבה שלה ברדיוס 0.6 מ' על המדרכה (קיר שעומד על המדרכה, לא נוגע בשפה שלה)
      const walkR = (r) => RING8.every(([u, v]) => hits(B, x + u * r, z + v * r, (w) => w.cls === 'walk' && Math.abs(triY(w, x + u * r, z + v * r) - g) < 1.2, 0).length);
      if (!onRoad && !walkR(0.6)) continue;
      const deep = !onRoad && walkR(1.0);
      const key = b.id + '|' + (onRoad ? 'r' : 'w');
      let a = bagg.get(key); if (!a) bagg.set(key, (a = { n: 0, deep: 0, x, z, o: own(t.o), road: !!onRoad, cls: t.cls }));
      a.n++; if (deep) a.deep++;
    }
  }
  for (const [key, a] of bagg) {
    const id = key.split('|')[0];
    if (a.road) add('obj_on_road', a.n >= 3 ? 'high' : 'medium', a.x, a.z, `בניין ${id} נכנס ל${a.cls === 'road' ? 'אספלט' : 'שוליים'} של ${a.o} (${a.n} נקודות)`);
    // בינונית: קיר שנכנס מטר ויותר לתוך המדרכה (ב-6 נקודות לפחות); נמוכה: 0.6–1 מ'
    else if (a.n >= 2) add('bld_on_walk', a.deep >= 6 ? 'medium' : 'low', a.x, a.z, `בניין ${id} עומד על המדרכה של ${a.o} (${a.n} נקודות 0.6 מ' פנימה, ${a.deep} — מטר ויותר)`);
  }
  // האבנים של המפולת (rockslide.js) — על הכביש בכוונה (משימה); נספרות, לא בעיה
  objCount.rockslide = ROCKSLIDE.rocks.n;
}

// ---------- 10. תאורה בלילה ----------
const lit = { km: 0, darkKm: 0 };
{
  // ראשי הפנסים (props.js): מודרני — 1.75 מ' לכיוון ה-heading; קלאסי (עיר עתיקה, אי) — על העמוד. רדיוס שימושי ~0.65 × r
  const classicD = new Set(['oldtown', 'island']);
  const heads = [];
  for (const l of world.props.lamps || []) {
    const d = B.districtAt(l[0], l[1]);
    if (classicD.has(d)) heads.push([l[0], l[1], 12.5 * 0.7]);
    else heads.push([l[0] + Math.sin(l[2]) * 1.75, l[1] - Math.cos(l[2]) * 1.75, 19 * 0.65]);
  }
  // (r3-rail) תאורה מתחת לסיפון הרכבת, איפה שהגשר עובר מעל רחוב מואר (city/rail.js — כתם אור בגובה ~6 מ')
  for (const l of (world.rail && world.rail.lights) || []) heads.push([l[0], l[1], 12]);
  for (const a of world.areas || []) {
    if (a.kind !== 'plaza' || !a.poly) continue;
    for (const p of a.poly) heads.push([p[0], p[1], 12.5 * 0.7]); // (כיכרות — פנסים לאורך השוליים; קירוב גס)
  }
  for (const a of world.areas || []) {
    if (!['yard', 'apron', 'parking', 'runway', 'taxiway'].includes(a.kind) || !a.poly) continue;
    for (const p of a.poly) heads.push([p[0], p[1], 40]); // תורנים ותאורת שדה התעופה
  }
  for (const s of B.signalHeads || []) heads.push([s.x, s.z, 6]); // רמזור — קצת אור, לא פנס
  const HG = new Map(), HC = 25;
  for (const h of heads) { const k = Math.floor(h[0] / HC) * 100003 + Math.floor(h[1] / HC); let l = HG.get(k); if (!l) HG.set(k, (l = [])); l.push(h); }
  const litAt = (x, z) => {
    const gx = Math.floor(x / HC), gz = Math.floor(z / HC);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const h of HG.get((gx + a) * 100003 + gz + b) || []) if (Math.hypot(h[0] - x, h[1] - z) <= h[2]) return true;
    return false;
  };
  // על גשר: פנסי הסיפון של bridges.js (מעקה עם פנסים) — מוארים תמיד
  const wantLit = (q) => {
    if (q.e.bridge) return false;
    const c = q.e.cls;
    if (c === 'highway' || c === 'avenue' || c === 'street') return true;
    if (c === 'lane') return classicD.has(q.dist);
    return false;
  };
  for (const q of E) {
    if (!wantLit(q)) continue;
    const s0 = q.trimA, s1 = q.L - q.trimB;
    if (s1 - s0 < 10) continue;
    lit.km += (s1 - s0) / 1000;
    let run = 0, worst = 0, wx = 0, wz = 0, dark = 0;
    for (let s = s0; s <= s1; s += 2) {
      // מואר = אחד משני הנתיבים (רבע רוחב מכל צד של הקו) בטווח של פנס
      const p = along(q, s), o = q.hw / 2;
      if (litAt(p[0] - p[3] * o, p[1] + p[2] * o) || litAt(p[0] + p[3] * o, p[1] - p[2] * o)) { run = 0; continue; }
      run += 2; dark += 2;
      if (run > worst) { worst = run; const m = along(q, s - run / 2); wx = m[0]; wz = m[1]; }
    }
    lit.darkKm += dark / 1000;
    if (worst >= 40) add('unlit', worst >= 120 ? 'high' : 'medium', wx, wz, `e${q.e.id} (${q.e.cls}, ${q.dist}) — ${worst.toFixed(0)} מ' רצופים בלי פנס (מתוך ${(s1 - s0).toFixed(0)})`);
    else if (worst >= 24) add('unlit', 'low', wx, wz, `e${q.e.id} (${q.e.cls}) — ${worst.toFixed(0)} מ' בלי פנס`);
  }
}

// ---------- סיכום לפי הסוגים שהבעלים ביקש ----------
const GROUP = {
  float: ['surface_float', 'surface_hover', 'terrain_through', 'edge_gap', 'edge_buried'],
  zfight: ['road_overlap', 'area_zfight', 'mark_zfight'],
  walk: ['walk_in_road', 'curb_in_road'],
  cut: ['hole', 'cross_no_node', 'edge_cut'],
  marks: ['marking_off_road', 'mark_double', 'mark_broken'],
  junction: ['roundabout', 'junction_arms', 'junction_merge', 'junction_double'],
  dead_end: ['dead_end_stub', 'dead_end_touch', 'dead_end_near'],
  jump: ['height_step', 'ride_profile', 'ride_step', 'drive_jump'],
  objects: ['obj_on_road', 'bld_on_walk'],
  dark: ['unlit'],
};
const NAME = { float: 'כביש צף / שקוע', zfight: 'הבהוב (z-fighting)', walk: 'מדרכה בכביש', cut: 'קצוות חתוכים', marks: 'סימון שבור / כפול', junction: 'צמתים מבולגנים', dead_end: 'ללא מוצא', jump: 'קפיצות ומדרגות', objects: 'עצמים על הכביש', dark: 'בלי תאורה' };
// בינוניות שנבדקו בעין (צילומים) ונשארות בכוונה: [סוג, x, z, רדיוס, הסבר]
const ALLOW = [
  // צמתים בזווית חדה בין שתי זרועות — נבדקו בצילומים: משטח אחד רציף, מדרכות ומעברים תקינים
  ['junction_arms', 2888.8, 1371.3, 3, 'n142 — הצומת המשולש של n267/n268/n142 (שלוש שדרות נפגשות); משטח אחד בלי חורים'],
  ['junction_arms', 963.5, 992, 3, 'n169 — פיצול שדרה בזווית 14°; נראה תקין'],
  ['junction_arms', 3006.5, 2602.9, 3, 'n928 — רחוב שמתפצל מרחוב בזווית 9°; נראה תקין'],
  // הסיפונים של סבב 5 (שיפוע ≤ 6.6%, קשת R=300): 6–8 מ'/ש² בפסגה — מתחת לניתוק (9.8), והבוט לא מתנתק שם
  ['ride_profile', 3694.5, 2148.6, 6, 'e14 — פסגת הגשר במהירות 90'],
  ['ride_profile', 1151.4, 2250.7, 6, 'e38 — פסגת הגשר במהירות 110'],
  ['ride_profile', 1140.4, 2251.3, 6, 'e38 — פסגת הגשר במהירות 110 (בכיוון השני)'],
  // פה הצומת של e381 על גדת הנהר (שיפוע רוחבי 17%): הדגימה האחרונה משותפת עם משטח הצומת, ולכן בלי הגבהה — 4 נקודות
  ['surface_hover', 1823.1, 2033.2, 3, 'e381 — פה הצומת n81 על הגדה'],
  // השפה החיצונית של המדרכה מעל החוף/הגדה: נמדדת מול רשת השטח שיורדת מעבר לשפה; בצילום הדופן נוגעת בחול — אין רווח נראה
  ['edge_gap', 380, 300, 40, 'e333 — הטיילת בחוף הצפון־מערבי'],
  ['edge_gap', 749, 820, 15, 'e949 — הטיילת מעל החוף'],
  ['edge_gap', 324, 2307.2, 3, 'e1155 — שוליים מעל הגדה'],
];
const allowed = (i) => ALLOW.some(([t, x, z, r]) => t === i.type && Math.hypot(i.x - x, i.z - z) <= r);
const groupOf = {}; for (const [g, ts] of Object.entries(GROUP)) for (const t of ts) groupOf[t] = g;
const sum = {};
for (const g of Object.keys(GROUP)) sum[g] = { high: 0, medium: 0, low: 0, allowed: 0 };
for (const i of issues) {
  const g = groupOf[i.type]; if (!g) continue;
  if (i.sev !== 'low' && allowed(i)) { i.allowed = true; sum[g].allowed++; continue; }
  sum[g][i.sev]++;
}
const order = { high: 0, medium: 1, low: 2 };
issues.sort((a, b) => order[a.sev] - order[b.sev] || a.type.localeCompare(b.type));
const report = {
  generated: new Date().toISOString(),
  stats: { ...base.stats, ms: Date.now() - t0, culDeSacs, objects: objCount, lit: { km: +lit.km.toFixed(1), darkKm: +lit.darkKm.toFixed(2) } },
  groups: sum, issues,
};
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(report, null, 1));
console.log(`ניקוי הכבישים: ${base.stats.km} ק"מ, ${E.length} קשתות, ${J.filter((j) => j.type === 'junction').length} צמתים; ${culDeSacs} רחובות סגורים תקינים; ${Object.values(objCount).reduce((a, b) => a + b, 0)} עצמים; מואר ${lit.km.toFixed(1)} ק"מ (חושך ${lit.darkKm.toFixed(2)}) — ${report.stats.ms} מ"ש`);
let fail = 0;
for (const [g, c] of Object.entries(sum)) {
  const bad = c.high + c.medium;
  fail += bad;
  console.log(`  ${bad ? '✗' : '✓'} ${NAME[g].padEnd(18)} גבוהה ${c.high}  בינונית ${c.medium}  נמוכה ${c.low}${c.allowed ? `  (מאושרות ${c.allowed})` : ''}`);
}
if (!quiet) for (const i of issues.filter((i) => i.sev !== 'low' && !i.allowed).slice(0, 60)) console.log(`  [${i.sev}] ${i.type} (${i.x}, ${i.z}) ${i.info}`);
console.log(fail ? `נכשל: ${fail} בעיות גבוהות/בינוניות → ${outPath}` : `עבר → ${outPath}`);
process.exitCode = fail ? 1 : 0;
