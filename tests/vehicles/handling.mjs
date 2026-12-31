#!/usr/bin/env node
// תחושת הנהיגה — בדיקות מספריות עם יעדים כתובים (סבב 4, משוב הבעלים: "הרווח לא עוצר מספיק — הרכב ממשיך לנסוע").
// רץ ב-Node בלי דפדפן (שניות): אותו physics.js, רכב אחד על קרקע שטוחה (tests/vehicles/sim.mjs), נהג 'player'.
// לכל דגמי הכביש (+ 3 הסירות — שפיות): בלם יד 100→0, בלם (S) 100→0, גלישה מ-50 קמ"ש בלי גז, בלם → רוורס,
// רדיוס סיבוב, סלאלום, היגוי מלא ב-60, דריפט מבוקר (כמו שחקן במקלדת), בלם יד + הגה עד עצירה, קפיצה ונחיתה.
// שימוש: node tests/vehicles/handling.mjs [--table]   (TC3D_PHYSICS=<קובץ> — להשוואה מול גרסה אחרת של physics.js)
import { makeCar, set, step, kmh, upY, LAND, BOAT, accelTo, stopFrom, flatGround, deckY, pitchOf, DT } from './sim.mjs';
import { mkInfo } from '../../src/systems/vehicles/specs.js';

const TABLE = process.argv.includes('--table');
const results = [];
const ok = (name, cond, info = '') => {
  results.push({ name, pass: !!cond, info });
  if (!cond || !TABLE) console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const deg = (r) => (r * 180) / Math.PI;
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : String(x));

// קבוצות (לפי המפרט, כדי שדגם חדש ייכנס לבד): כבדים (אוטובוס/משאית — vmax נמוך, בדיקות מ-80), כבדים־בינוניים (אמבולנס, גרר,
// מסחריות, הטנדר הישן — צמיגים ובלמים חלשים יותר), מכוניות־על, דו־גלגלי/טרקטורון, רגילים.
// r4 (ביקורת): הרשימות היו של 19 הדגמים הראשונים — 70 הדגמים נבדקו מול יעדים לא שלהם, והבדיקה קרסה בקטנוע (לא מגיע ל-100)
const grp = (t) => {
  const i = mkInfo(t), k = i.vmax * 3.6;
  if (i.form) return k < 30 ? 'cycle' : k < 80 ? 'slow' : 'moto';
  if ((i.kind === 'bus' || i.kind === 'truck') && k < 120) return 'big';
  if (i.kind === 'car' && k < 108) return 'mild'; // רכב ישן שלא מגיע ל-100 (מונית מספר 1 — 76 קמ"ש): נבדק מ-60
  if (i.kind === 'truck' || i.mass > 3000 || i.mu <= 1.02) return 'heavy';
  if (i.mu >= 1.28) return 'sporty';
  return 'car';
};
const SPEED = { car: 100, sporty: 100, heavy: 100, big: 80, mild: 60, moto: 100, slow: 45, cycle: 18 }; // קמ"ש — ממנה בולמים ובה הסלאלום (כבדים: 70)
const SLALOM = { ...SPEED, big: 70 };
// בדיקות המהירות הבינונית (גלישה, הגה מלא, דריפט, קפיצה) — מה שהדגם מגיע אליו
const cap = (t, k) => Math.min(k, Math.round(mkInfo(t).vmax * 3.6 * 0.8));
const turnOf = (t) => mkInfo(t).wb; // רדיוס הסיבוב תלוי בבסיס הגלגלים (לימוזינה, מיקרו)

// ---- היעדים (מטרים, שניות, מעלות) ----
const T = {
  // בלם יד בקו ישר: "100→0 בתוך ~35–40 מ'" לרכב רגיל; מכוניות־על (יותר אחיזה) קצר יותר; כבדים — מ-80 קמ"ש
  hb: { car: [33, 41], mild: [12, 18], sporty: [28, 35], heavy: [36, 46], big: [24, 34], moto: [30, 37], slow: [6, 9], cycle: [0.8, 2] },
  // בלם רגיל (ABS): חזק מבלם היד
  brk: { car: [28, 36], mild: [10, 16], sporty: [26, 32], heavy: [34, 43], big: [22, 31], moto: [26, 32], slow: [5.5, 8], cycle: [0.8, 2] },
  // גלישה מ-50 קמ"ש בלי גז ובלי בלם — עד עצירה מלאה (בלי "רחיפה")
  coast: { car: [4.5, 9, 60], mild: [4.5, 10, 65], sporty: [4.5, 8.5, 55], heavy: [6, 12, 80], big: [6, 12, 80], moto: [4.5, 9, 60], slow: [4.5, 9, 60], cycle: [1.5, 4, 10] },
  // רדיוס סיבוב ב-15 קמ"ש, ביחס לבסיס הגלגלים (מיקרו 1.9 מ' ולימוזינה 6.2 מ' — לא אותו מספר במטרים)
  turn: { car: [1.5, 1.75], long: [1.2, 1.75], two: [1.55, 2] },
};

const rows = [];
for (const t of LAND.filter((q) => q !== 'horse')) { // הסוס הולך לפי חוקים משלו (בלי בלמים ומנוע)
  const g = grp(t);
  const sp = SPEED[g];
  const r = { t, g, big: makeCar(t).ph.big };
  // 1) בלם יד בקו ישר
  { const v = makeCar(t); r.hb = stopFrom(v, sp, { handbrake: 1 }); }
  // 2) בלם רגיל (S)
  { const v = makeCar(t); r.brk = stopFrom(v, sp, { brake: 1 }); }
  // 3) גלישה מ-50 קמ"ש
  { const v = makeCar(t); accelTo(v, cap(t, 50)); set(v, {}); const z0 = v.p.z; let n = 0; for (; n < 60 * 60; n++) { step(v); if (Math.abs(v.speed) < 0.15 && v.vel.length() < 0.2) break; } r.coast = { t: n * DT, d: Math.abs(v.p.z - z0) }; }
  // 4) בלם → רוורס: מחזיקים S מ-30 קמ"ש. הזמן מ"כמעט עומד" (‎<0.3 מ"ש) עד הילוך אחורי, ועד ‎-1 מ"ש אחורה; מהירות מרבית לאחור
  {
    const v = makeCar(t); accelTo(v, cap(t, 30));
    let tStop = -1, tGear = -1, tBack = -1, minV = 0;
    for (let i = 0; i < 60 * 8; i++) {
      set(v, { brake: 1 }); step(v);
      if (tStop < 0 && Math.abs(v.speed) < 0.3) tStop = i * DT;
      if (tGear < 0 && v.gear < 0) tGear = i * DT;
      if (tBack < 0 && v.speed < -1) tBack = i * DT;
      minV = Math.min(minV, v.speed);
    }
    // S + רווח בעמידה: לא נכנסים לרוורס (הבלם יד מחזיק)
    const w = makeCar(t); for (let i = 0; i < 60; i++) { set(w, { brake: 1, handbrake: 1 }); step(w); }
    r.rev = { tStop, tGear, tBack, revKmh: -minV * 3.6, hold: w.gear > 0 && Math.abs(w.speed) < 0.05 };
  }
  // 5) רדיוס סיבוב ב-15 קמ"ש
  {
    const v = makeCar(t); accelTo(v, 15); const pts = [];
    for (let i = 0; i < 60 * 12; i++) { set(v, { throttle: kmh(v) < 15 ? 0.4 : 0, steer: 1 }); step(v); if (i > 60 * 4) pts.push([v.p.x, v.p.z]); }
    let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
    r.turn = pts.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cz), 0) / pts.length;
  }
  // 6) סלאלום: הגה מלא ימינה/שמאלה כל 0.67 שנ׳, 8 פעמים, ב-100 קמ"ש (כבדים 70) — ואחר כך 2 שנ׳ ישר
  {
    const v = makeCar(t); accelTo(v, SLALOM[g]); const h0 = v.heading; let maxB = 0, minUp = 1;
    for (let k = 0; k < 8; k++) for (let i = 0; i < 40; i++) { set(v, { throttle: 0.6, steer: k % 2 ? 1 : -1 }); step(v); maxB = Math.max(maxB, Math.abs(v.beta)); minUp = Math.min(minUp, upY(v)); }
    for (let i = 0; i < 120; i++) { set(v, { throttle: 0.3 }); step(v); maxB = Math.max(maxB, Math.abs(v.beta)); }
    r.slalom = { maxB: deg(maxB), endH: Math.abs(deg(wrap(v.heading - h0))), minUp };
  }
  // 7) הגה מלא ב-60 קמ"ש (3 שנ׳): תאוצה צידית יציבה, בלי החלקה ובלי "לגרד" את המהירות
  {
    const v6 = cap(t, 60), v = makeCar(t); accelTo(v, v6); let maxB = 0, lat = 0, minUp = 1;
    for (let i = 0; i < 180; i++) { set(v, { throttle: kmh(v) < v6 ? 0.5 : 0.2, steer: 1 }); step(v); maxB = Math.max(maxB, Math.abs(v.beta)); minUp = Math.min(minUp, upY(v)); if (i > 120) lat = Math.max(lat, Math.abs(v.w.y * v.speed) / 9.81); }
    r.s60 = { maxB: deg(maxB), lat, end: kmh(v), minUp };
  }
  // 8) דריפט מבוקר — כמו שחקן במקלדת: 80 קמ"ש, רווח+ימינה 0.4 שנ׳, אחר כך גז+ימינה 2 שנ׳, ואז גז חלקי והגה ישר
  {
    const v = makeCar(t); accelTo(v, cap(t, 80));
    for (let i = 0; i < 24; i++) { set(v, { steer: 1, handbrake: 1 }); step(v); }
    let held = 0, maxB = 0, minK = 999, turned = 0, prev = v.heading, minUp = 1;
    for (let i = 0; i < 120; i++) { set(v, { throttle: 1, steer: 1 }); step(v); const b = Math.abs(v.beta); maxB = Math.max(maxB, b); if (b > deg2rad(12)) held++; minK = Math.min(minK, kmh(v)); turned += wrap(v.heading - prev); prev = v.heading; minUp = Math.min(minUp, upY(v)); }
    let rec = -1; for (let i = 0; i < 60 * 4; i++) { set(v, { throttle: 0.6 }); step(v); if (Math.abs(v.beta) < deg2rad(5) && Math.abs(v.w.y) < 0.3) { rec = i * DT; break; } }
    r.drift = { held: held * DT, maxB: deg(maxB), minK, turned: Math.abs(deg(turned)), rec, minUp };
  }
  // 9) בלם יד + הגה מלא מ-70 קמ"ש עד עצירה: הזנב מסתובב, אבל הרכב עוצר (בלי "החלקה אינסופית")
  {
    const v = makeCar(t); accelTo(v, cap(t, 70)); const h0 = v.heading; let n = 0, minUp = 1;
    for (; n < 60 * 10; n++) { set(v, { steer: 1, handbrake: 1 }); step(v); minUp = Math.min(minUp, upY(v)); if (v.vel.length() < 0.3) break; }
    r.hbTurn = { t: n * DT, turned: Math.abs(deg(wrap(v.heading - h0))), minUp };
  }
  // 10) קפיצה מרמפה (2 מ', 14 מ' אורך) ב-80 קמ"ש (כבדים 70): נוחתים פעם אחת, בלי ניתור מעל גובה הנסיעה
  {
    const gr = flatGround({ ramp: { z0: -150, z1: -164, h: 2 } });
    const v = makeCar(t, { x: 0, z: 0, heading: 0 }, { ground: gr });
    const target = cap(t, g === 'big' ? 70 : 80);
    let air = 0, wasAir = false, landings = 0, tl = -1, maxY = -Infinity, minC = 4, minUp = 1;
    for (let i = 0; i < 60 * 30; i++) {
      set(v, { throttle: kmh(v) < target ? 1 : 0.3 }); step(v); minUp = Math.min(minUp, upY(v));
      if (!v.onGround) { air++; wasAir = true; } else if (wasAir) { landings++; wasAir = false; if (tl < 0) tl = i; }
      if (tl >= 0 && i > tl + 8 && i < tl + 90) { maxY = Math.max(maxY, v.p.y); minC = Math.min(minC, v.wheels.reduce((a, w) => a + (w.contact ? 1 : 0), 0)); }
      if (tl >= 0 && i > tl + 200) break;
    }
    r.jump = { air: air * DT, landings, over: maxY - v.p.y, minC, minUp };
  }
  rows.push(r);
}
function deg2rad(d) { return (d * Math.PI) / 180; }

for (const r of rows) {
  const { t, g } = r;
  const sp = SPEED[g];
  const [a, b] = T.hb[g];
  ok(`בלם יד ${sp}→0 (${t})`, r.hb && r.hb.done && r.hb.dist >= a && r.hb.dist <= b, `${f1(r.hb.dist)} מ', ${r.hb.t.toFixed(2)} שנ׳ (יעד ${a}–${b})`);
  ok(`בלם יד ישר (${t})`, r.hb.lat < 0.5 && r.hb.yaw < 3, `סטייה ${r.hb.lat.toFixed(2)} מ', סיבוב ${r.hb.yaw.toFixed(1)}°`);
  const [c, d] = T.brk[g];
  ok(`בלם ${sp}→0 (${t})`, r.brk && r.brk.done && r.brk.dist >= c && r.brk.dist <= d && r.brk.lat < 0.3, `${f1(r.brk.dist)} מ', ${r.brk.t.toFixed(2)} שנ׳ (יעד ${c}–${d}), סטייה ${r.brk.lat.toFixed(2)} מ'`);
  ok(`הבלם (S) חזק מבלם היד (${t})`, r.brk.dist <= r.hb.dist + 0.5, `${f1(r.brk.dist)} ≤ ${f1(r.hb.dist)} מ'`);
  const [e1, e2, e3] = t === 'bicycle' ? [6, 14, 40] : T.coast[g]; // אופניים מתגלגלים בלי מנוע שבולם — כמו במציאות, יותר זמן ויותר דרך
  ok(`גלישה 50→0 בלי גז (${t})`, r.coast.t >= e1 && r.coast.t <= e2 && r.coast.d <= e3, `${r.coast.t.toFixed(1)} שנ׳, ${r.coast.d.toFixed(0)} מ' (יעד ${e1}–${e2} שנ׳, ≤ ${e3} מ')`);
  const rv = r.rev;
  ok(`בלם → רוורס בלי השהיה (${t})`, rv.tGear >= 0 && rv.tGear - rv.tStop <= 0.15 && rv.tBack - rv.tStop <= 0.6, `עמד ${rv.tStop.toFixed(2)} → הילוך אחורי ${rv.tGear.toFixed(2)} → ‎-1 מ"ש ${rv.tBack.toFixed(2)} שנ׳`);
  ok(`רוורס: עד ~30 קמ"ש (דו־גלגלי ~10); S+רווח בעמידה — לא רוורס (${t})`, rv.revKmh > (mkInfo(t).form === 'bike' ? 6 : 12) && rv.revKmh < (mkInfo(t).form === 'bike' ? 14 : 33) && rv.hold, `${rv.revKmh.toFixed(0)} קמ"ש, מחזיק: ${rv.hold}`);
  const two = !!mkInfo(t).form, cyc = g === 'cycle', wb = turnOf(t), [t1, t2] = T.turn[two ? 'two' : wb > 4 ? 'long' : 'car'];
  ok(`רדיוס סיבוב ב-15 קמ"ש (${t})`, r.turn / wb >= t1 && r.turn / wb <= t2, `${r.turn.toFixed(2)} מ', ${(r.turn / wb).toFixed(2)} × בסיס הגלגלים (יעד ${t1}–${t2})`);
  const sl = r.slalom, slB = g === 'big' ? 6 : cyc ? 25 : 14;
  ok(`סלאלום ${SLALOM[g]} קמ"ש יציב (${t})`, sl.maxB < slB && sl.endH < (cyc ? 20 : 10) && sl.minUp > 0.9, `החלקה מרבית ${sl.maxB.toFixed(1)}° (< ${slB}), סטיית כיוון בסוף ${sl.endH.toFixed(1)}°, up ${sl.minUp.toFixed(2)}`);
  // (לפי האחיזה של הדגם: רכבי שטח וטנדרים — פחות)
  const s6 = r.s60, latMin = g === 'big' ? 0.65 : g === 'heavy' || g === 'slow' ? 0.83 * mkInfo(t).mu : cyc ? 0.5 : Math.min(1.0, 0.88 * mkInfo(t).mu), v6 = cap(t, 60);
  ok(`הגה מלא ב-${v6} קמ"ש (${t})`, s6.lat >= latMin && s6.maxB < (cyc ? 20 : 8) && s6.end > (cyc ? 0.55 : two || g === 'mild' ? 0.72 : 0.8) * v6 && s6.minUp > 0.9, `${s6.lat.toFixed(2)}g (≥ ${latMin.toFixed(2)}), החלקה ${s6.maxB.toFixed(1)}°, מהירות בסוף ${s6.end.toFixed(0)} קמ"ש`);
  const dr = r.drift;
  if (r.big) ok(`בלם יד בכבד — בלי דריפט (${t})`, dr.maxB < 20 && dr.minUp > 0.9, `החלקה מרבית ${dr.maxB.toFixed(0)}°`);
  else if (two) ok(`בלם יד + הגה בדו־גלגלי/טרקטורון: בלי סחרור, מתיישר (${t})`, dr.maxB < 45 && dr.turned < 200 && dr.rec >= 0 && dr.rec <= 2 && dr.minUp > 0.9, `זווית מרבית ${dr.maxB.toFixed(0)}°, הסתובב ${dr.turned.toFixed(0)}° ב-2 שנ׳, התיישר תוך ${dr.rec.toFixed(2)} שנ׳`);
  else {
    ok(`דריפט מבוקר: נכנס ומחזיק (${t})`, dr.maxB >= 20 && dr.maxB < 70 && dr.held >= 0.8 && dr.minK > 30, `זווית מרבית ${dr.maxB.toFixed(0)}°, ‎>12° במשך ${dr.held.toFixed(2)} שנ׳, מהירות מזערית ${dr.minK.toFixed(0)} קמ"ש`);
    ok(`דריפט מבוקר: לא מסתחרר ומתיישר (${t})`, dr.turned < 200 && dr.rec >= 0 && dr.rec <= 2 && dr.minUp > 0.9, `הסתובב ${dr.turned.toFixed(0)}° ב-2 שנ׳, התיישר תוך ${dr.rec.toFixed(2)} שנ׳`);
  }
  ok(`בלם יד + הגה מ-70: עוצר (${t})`, r.hbTurn.t < 3.5 && r.hbTurn.minUp > 0.85, `נעצר תוך ${r.hbTurn.t.toFixed(2)} שנ׳, הסתובב ${r.hbTurn.turned.toFixed(0)}°`);
  const j = r.jump, cMin = g === 'big' || two ? 2 : 4;
  if (!cyc) ok(`קפיצה ונחיתה (${t})`, j.landings === 1 && j.over < 0.06 && j.minC >= cMin && j.minUp > 0.85, `באוויר ${j.air.toFixed(2)} שנ׳, נחיתות ${j.landings}, מעל גובה הנסיעה ${(j.over * 100).toFixed(1)} ס"מ, גלגלים על הקרקע ≥ ${j.minC}`);
}

// ---- נהגים אוטומטיים: העקומה הישנה של ההגה נשמרת בדיוק (traffic/drive.js ו-police/driver.js מחשבים לפיה) ----
// גם כשתסריט נוהג ברכב של השחקן (driver 'player' בלי keys — למשל תסריט הבדיקה של המשטרה)
for (const [who, driver, keys] of [['נהג מחשב', 'ai', 0], ['תסריט ברכב השחקן (בלי keys)', 'player', 0]]) {
  const v = makeCar('sedan', undefined, { driver });
  accelTo(v, 72);
  for (let i = 0; i < 12; i++) { set(v, { throttle: 0.3, steer: 0.5, keys }); step(v); }
  const spd = Math.abs(v.speed), s = v.ph;
  const old = s.maxSteer + (s.steerHi - s.maxSteer) * Math.min(1, Math.max(0, (spd - 3) / 42));
  ok(`${who}: גבול ההגה כמו קודם (חוזה עם traffic/police)`, Math.abs(Math.abs(v.steer) - 0.5 * old) < 0.01, `${v.steer.toFixed(3)} מול ${(0.5 * old).toFixed(3)}`);
}
// ---- משוב: בלם יד נועל — סימני בלימה, עשן וחריקה (w.skid → fx ו-telemetry.slip לקול) גם בקו ישר; ABS — בלי ----
{
  const v = makeCar('sedan'); accelTo(v, 80);
  let hbSkid = 0; for (let i = 0; i < 40; i++) { set(v, { handbrake: 1 }); step(v); hbSkid = Math.max(hbSkid, v.wheels[2].skid, v.wheels[3].skid); }
  const u = makeCar('sedan'); accelTo(u, 80);
  let absSkid = 0; for (let i = 0; i < 40; i++) { set(u, { brake: 1 }); step(u); absSkid = Math.max(absSkid, ...u.wheels.map((w) => w.skid)); }
  ok('בלם יד: סימני בלימה וחריקה מהגלגלים הנעולים; ABS — בלי', hbSkid > 0.6 && absSkid < 0.2, `בלם יד ${hbSkid.toFixed(2)}, ABS ${absSkid.toFixed(2)}`);
}
// ---- שיפועים (משוב הבעלים: "הרכב צריך לזהות עלייה ולהטות את הרכב למעלה, ולא להמשיך באותה זווית ורק לעלות") ----
{
  const D = (r) => (r * 180) / Math.PI;
  // עלייה של 8%: הרכב נוטה עם השיפוע; הכבידה מאטה בעלייה ומאיצה בירידה (גלישה מ-60 ל-40 קמ"ש)
  const coast = (k, heading) => {
    const v = makeCar('sedan', { x: 0, z: 0, heading }, { ground: flatGround({ incline: k }) });
    accelTo(v, 60); let n = 0;
    for (; n < 60 * 30; n++) { set(v, {}); step(v); if (kmh(v) < 40) break; }
    return { t: n * DT, pitch: D(pitchOf(v)) };
  };
  const up = coast(0.08, 0), flat = coast(0, 0), down = coast(0.08, Math.PI);
  const want = D(Math.atan(0.08));
  ok('עלייה 8%: הרכב נוטה עם השיפוע (סטייה < 0.5°)', Math.abs(up.pitch - want) < 0.5 && Math.abs(down.pitch + want) < 0.5, `${up.pitch.toFixed(2)}° בעלייה, ${down.pitch.toFixed(2)}° בירידה (השיפוע ${want.toFixed(2)}°)`);
  ok('הכבידה לאורך השיפוע: בעלייה מאט מהר יותר, בירידה לאט יותר', up.t < flat.t * 0.8 && down.t > flat.t * 1.3, `60→40 קמ"ש בגלישה: עלייה ${up.t.toFixed(1)} · שטוח ${flat.t.toFixed(1)} · ירידה ${down.t.toFixed(1)} שנ׳`);
  // עומדים בעלייה עם בלם יד — לא זזים
  { const v = makeCar('sedan', { x: 0, z: 0, heading: Math.PI }, { ground: flatGround({ incline: 0.12 }) }); const z0 = v.p.z; for (let i = 0; i < 180; i++) { set(v, { handbrake: 1 }); step(v); } ok('עומדים בירידה של 12% עם בלם יד — לא זזים', Math.abs(v.p.z - z0) < 0.15, `זז ${Math.abs(v.p.z - z0).toFixed(3)} מ'`); }
  // גשר מעל ערוץ: סיפון שעולה ל-7 מ' ברמפות חלקות (עד ~12°). ה-pitch לפי הסיפון מתחת לגלגלים — סטייה < 2°, בלי קפיצות
  const B = { z0: -50, z1: -210, h: 7, w: 5 };
  for (const [t, simple] of [['sedan', false], ['sport', false], ['bus', false], ['sedan', true], ['truck', true]]) {
    const g = flatGround({ bridge: B });
    const v = makeCar(t, { x: 0, z: 0, heading: 0 }, { ground: g, driver: simple ? 'ai' : 'player' });
    const tgt = t === 'bus' || t === 'truck' ? 40 : 50;
    let worst = 0, maxSlope = 0, air = 0, minUp = 1;
    for (let i = 0; i < 60 * 40; i++) {
      set(v, { throttle: kmh(v) < tgt ? 0.7 : 0 }); step(v, 1, simple);
      // הכיוון הצפוי: המיתר בין הסרן הקדמי והאחורי על הסיפון
      const zc = v.p.z + v.ph.comZ, zf = zc - v.info.wb * 0.5 + (v.info.zF + v.info.zR) * 0.5, zr = zf + v.info.wb;
      if (zr < B.z0 - 1 && zf > B.z1 + 1) {
        const exp = Math.atan2(deckY(B, zf) - deckY(B, zr), v.info.wb);
        worst = Math.max(worst, Math.abs(D(pitchOf(v) - exp))); maxSlope = Math.max(maxSlope, Math.abs(D(exp)));
        if (!v.onGround) air++;
        minUp = Math.min(minUp, upY(v));
      }
      if (v.p.z < B.z1 - 30) break;
    }
    ok(`גשר (${t}${simple ? ', מצב פשוט' : ''}): הרכב נוטה עם הסיפון (סטייה < 2°)`, worst < 2 && maxSlope > 8 && air === 0 && v.p.z < B.z1, `סטייה מרבית ${worst.toFixed(2)}°, שיפוע עד ${maxSlope.toFixed(1)}°, באוויר ${air} צעדים`);
  }
  // מצב פשוט (רכבים רחוקים): גם בו הכבידה לאורך השיפוע
  {
    const run = (k) => { const v = makeCar('sedan', { x: 0, z: 0, heading: 0 }, { ground: flatGround({ incline: k }), driver: 'ai' }); for (let i = 0; i < 60 * 6; i++) { set(v, { throttle: 0.5 }); step(v, 1, true); } return kmh(v); };
    const flat = run(0), up = run(0.1);
    ok('מצב פשוט: בעלייה של 10% אותו גז נותן פחות מהירות', up < flat - 8, `${up.toFixed(0)} מול ${flat.toFixed(0)} קמ"ש`);
  }
}
// ---- נהג מחשב: רוורס עם controls.reverse, ועצירה בבלם יד ----
{
  const v = makeCar('police', undefined, { driver: 'ai' });
  for (let i = 0; i < 90; i++) { set(v, { throttle: 0.6, reverse: 1 }); step(v); }
  const back = v.speed;
  for (let i = 0; i < 90; i++) { set(v, { handbrake: 1 }); step(v); }
  ok('נהג מחשב: רוורס ועצירה בבלם יד', back < -2 && Math.abs(v.speed) < 0.05, `${back.toFixed(2)} מ"ש → ${v.speed.toFixed(3)}`);
}
// ---- דטרמיניזם: אותו קלט → אותו מסלול ----
{
  const run = () => { const v = makeCar('sport'); for (let i = 0; i < 600; i++) { set(v, { throttle: i % 200 < 120 ? 1 : 0, steer: Math.sin(i / 40), handbrake: i % 170 < 20 ? 1 : 0, brake: i % 300 > 280 ? 1 : 0 }); step(v); } return [v.p.x, v.p.z, v.heading].map((x) => x.toFixed(6)).join(','); };
  const a = run(), b = run();
  ok('דטרמיניזם', a === b, a);

  // ---------- פניות (הבעלים 30.12: "בפניות בנהיגה רגילה ומהירה הוא נשאר מידי ישר ולא פונה") ----------
  // 90 מעלות עם גז לחוץ והגה מלא: כמה מטרים קדימה עד שהרכב פונה לגמרי, ומה המהירות בסוף. לפני: משפחתית 36 / 43 / 54 / 72 / 98 מ'
  {
    const LIM = { car: [[40, 14], [50, 20], [60, 27], [80, 44], [100, 66]], big: [[40, 18], [50, 25], [60, 34]] };
    for (const [t, g] of [['sedan', 'car'], ['oldpickup', 'car'], ['hatch', 'car'], ['suv', 'car'], ['sport', 'car'], ['luxury', 'car'], ['police', 'car'], ['truck', 'big'], ['tow', 'big'], ['bus', 'big']]) {
      const got = LIM[g].map(([K, max]) => {
        const c = makeCar(t); accelTo(c, K); const x0 = c.p.x, z0 = c.p.z, F = [Math.sin(c.heading), -Math.cos(c.heading)]; let prev = c.heading, tot = 0, n = 0;
        while (Math.abs(tot) < Math.PI / 2 && n++ < 600) { set(c, { throttle: 1, steer: 1, keys: 1 }); step(c); let d = c.heading - prev; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; tot += d; prev = c.heading; }
        const m = (c.p.x - x0) * F[0] + (c.p.z - z0) * F[1]; return { K, m, v: kmh(c), good: m <= max && kmh(c) < K + 12 && kmh(c) > K * 0.7 && upY(c) > 0.9 };
      });
      ok(`פנייה של 90° עם גז (${t})`, got.every((q) => q.good), got.map((q) => `${q.K} קמ"ש: ${q.m.toFixed(0)} מ' (יוצאים ב-${q.v.toFixed(0)})`).join(' · '));
    }
    // דיוק: לחיצה קצרה (0.1 שנ') מתקנת מעט ומתייצבת, גם במהירות
    for (const K of [60, 100, 140]) { const c = makeCar('sedan'); accelTo(c, K); const h0 = c.heading; for (let i = 0; i < 90; i++) { set(c, { throttle: 0.5, steer: i < 6 ? 1 : 0, keys: 1 }); step(c); } const d = Math.abs(c.heading - h0) * 57.3, w = Math.abs(c.w.y); ok(`לחיצה קצרה על ההגה ב-${K} קמ"ש: תיקון קטן ויציב`, d > 1 && d < 5 && w < 0.02, `${d.toFixed(1)}°`); }
  }
}
// ---- סירות (שפיות): מאיצות, פונות, עוצרות ----
{
  const water = { ...flatGround(), height: () => -12, water: () => 0 };
  for (const t of BOAT) {
    const v = makeCar(t, { x: 0, z: 0, heading: 0 }, { ground: water });
    for (let i = 0; i < 60 * 8; i++) { set(v, { throttle: 1 }); step(v); }
    const top = kmh(v), h0 = v.heading;
    for (let i = 0; i < 60 * 3; i++) { set(v, { throttle: 1, steer: 1 }); step(v); }
    const turned = Math.abs(deg(wrap(v.heading - h0)));
    let n = 0; for (; n < 60 * 30; n++) { set(v, { brake: 1 }); step(v); if (kmh(v) < 2) break; }
    // ממשיכים להחזיק S: רוורס — הסירה נוסעת אחורה (ולא מאיצה קדימה)
    for (let i = 0; i < 60 * 4; i++) { set(v, { brake: 1 }); step(v); }
    const back = v.speed;
    ok(`סירה (${t}): מאיצה, פונה, עוצרת, רוורס`, top > 15 && turned > 20 && n < 60 * 30 && back < -0.5 && upY(v) > 0.9 && Number.isFinite(v.p.x), `${top.toFixed(0)} קמ"ש, פנתה ${turned.toFixed(0)}°, עצרה תוך ${(n * DT).toFixed(1)} שנ׳, אחורה ${back.toFixed(1)} מ"ש`);
  }
}
// ---- עלות: צעד פיזיקה מלא (ב-Node; לשער הביצועים בדפדפן — tests/perf) ----
{
  const v = makeCar('sedan');
  const N = 60 * 60;
  const t0 = performance.now();
  for (let i = 0; i < N; i++) { set(v, { throttle: i % 300 < 200 ? 1 : 0, steer: Math.sin(i / 50), handbrake: i % 400 < 30 ? 1 : 0 }); step(v); }
  const us = ((performance.now() - t0) / N) * 1000;
  // (גבול שפיות בלבד — במחשב עמוס בבדיקות אחרות המדידה קופצת; שער הביצועים האמיתי בדפדפן: vehicles.mjs)
  ok('עלות צעד מלא לרכב', us < 150, `${us.toFixed(1)} מיקרו־שניות לצעד`);
}

if (TABLE) {
  console.log('\nדגם       | בלם יד  | בלם    | גלישה 50→0     | רדיוס | סלאלום | 60: g  | דריפט: זווית/נשמר/התיישר | נחיתה');
  for (const r of rows) {
    console.log(`${r.t.padEnd(10)} | ${f1(r.hb.dist).padStart(5)} מ' | ${f1(r.brk.dist).padStart(4)} מ' | ${r.coast.t.toFixed(1).padStart(4)} שנ׳ ${r.coast.d.toFixed(0).padStart(3)} מ' | ${r.turn.toFixed(1).padStart(4)} | ${r.slalom.maxB.toFixed(0).padStart(4)}° | ${r.s60.lat.toFixed(2)} | ${r.drift.maxB.toFixed(0).padStart(3)}° / ${r.drift.held.toFixed(1)} / ${r.drift.rec.toFixed(1)} | ${(r.jump.over * 100).toFixed(1)} ס"מ`);
  }
}
const failed = results.filter((r) => !r.pass);
console.log(`\nתחושת הנהיגה: ${results.length - failed.length}/${results.length} עברו`);
if (failed.length) { for (const f of failed) console.log('  ✗ ' + f.name + ' — ' + f.info); process.exit(1); }
