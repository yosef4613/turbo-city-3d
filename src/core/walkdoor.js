// דלת שנכנסים ויוצאים בה בהליכה, בלי כפתור (כלל הבעלים 23.12; docs/BRIEF_V2_COMMON.md סעיף 6). מודול אחד לכל המקומות עם פנים.
//
// const D = walkDoor(ctx, { id, name, at: [x, z], out: [nx, nz], halfW, y, side: 'enter' | 'exit', open, preload, go });
//   at      — אמצע קו הסף. בחוץ: לשים אותו במקום שהשחקן באמת מגיע אליו (כ-0.4 מ' לפני הקיר שעוצר אותו)
//   out     — הכיוון החוצה מהבניין (גם בדלת היציאה), במערכת הצירים של pose
//   halfW   — חצי רוחב הדלת (מ') · y — גובה הסף (רשות; בבניין עם קומות: הדלת עובדת רק בקומה שלה, ±1.5 מ')
//   depth   — עד כמה מ' מעבר לסף עוד עומדים מולו בחוץ (עומק השקע עד הקיר). ברירת מחדל: DOOR.DEPTH
//   open    — (sent) => true, או טקסט קצר שאומר למה סגור ("סגור עד 08:00") · preload — נקרא פעם אחת כשמתקרבים ל-25 מ'
//             sent — המשטרה מחפשת, וזו הדלת שהמשימה שולחת אליה: לא נועלים אותה בגלל הכוכב
//   vis     — רוחב הפתח שרואים (מ', הרוחב המלא). הדלת מגיבה בכל הרוחב הזה, גם אם halfW צר ממנו (r8-doors)
//   clearCar — הרכב שהשחקן השאיר בתוך הפתח מתגלגל ממנו (clearer למטה). ברירת מחדל: כן. false — שערי מוסך, שם הרכב הוא העבודה
//   police  — false: פתוח גם כשהמשטרה מחפשת (תחנת המשטרה). אחרת כוכב נועל, חוץ מהדלת שהמשימה הפעילה שולחת אליה (doorGoal);
//             מי שנכנס ביעד של המשימה באמצע מרדף — הניידות מאבדות אותו. לא בודקים wanted במקום עצמו: policeShut כאן
//   spots   — כל הדלתות של אותו מבנה, [{x, z}] או פונקציה: משימה ששולחת לאחת מהן פותחת את כולן (רשות)
//   cue     — true (בחוץ): עד 6 מ' מולה כתוב "ללכת ישר פנימה, בלי כפתור"; מי שעומד שם 8 שנ' ולא נכנס — F מכניס אותו (fOk: () => bool — F לא תפוס בידי משימה)
//   go      — חצו את הסף: להיכנס / לצאת. נקרא פעם אחת לכל חצייה
// D.step(dt, pose) — בכל צעד. pose: { x, z, y?, foot? } — foot: false = ברכב (הדלת לא מגיבה). null = השחקן לא כאן
// D.amount — ‏0..1 כמה הדלת פתוחה (לאנימציה של הכנפיים) · D.locked — הסיבה שסגור, או '' · D.dispose()
//
// אותן קואורדינטות ב-at/out/pose: בחוץ — עולם; בפנים — המקומיות של המקום.
// בלי קפיצה הלוך ושוב: אחרי מעבר, שום דלת לא מגיבה עד שהתרחקו 1.5 מ' מהסף. מי שהונח ליד דלת (קפיצה במפה, טעינת שמירה,
// סרטון) לא "חוצה" אותה: קפיצה של המיקום היא לא הליכה. מי שהסתובב מיד וחזר אל הדלת לא נתקע: שנייה אחרי המעבר היא
// נפתחת לו — אבל רק בלחיצה חדשה: מקש הליכה שהיה לחוץ ברגע המעבר ועוד לא שוחרר לא פותח אותה.
// מי שעובר אחורה עם S: המקש מושתק (input.hush) עד שעוזבים אותו. המצלמה מתהפכת, ובלי זה אותו S מוליך חזרה פנימה.
// מי שעבר את קו הסף ליד הפתח (צמוד לחזית) וגלש אל מולו לא "חצה" אותו. הוא נכנס אם הוא הולך אל הדלת:
// יוסף זז ופונה פנימה (DOOR.FACE), 0.15 שנ'. מי שעובר לאורך החזית לא פונה פנימה, ולא נכנס.
// arrive(at, out, side) — איפה לעמוד אחרי המעבר: 1.2 מ' מעבר לסף, בכיוון ההליכה: { x, z, dir: [dx, dz] }.

export const DOOR = { OPEN_R: 3.5, PRELOAD_R: 25, REARM_R: 1.5, ARRIVE: 1.2, REARM_SEC: 1, PUSH_SEC: 0.15, JUMP: 1.6, OPEN_SEC: 0.3, SIGN_R: 3.5, DEPTH: 1, FACE: 0.35, GOAL_R: 6, EDGE: 0.15, STUCK_SEC: 1.2, STUCK_R: 3, STUCK_GOAL_R: 7 };
let left = null; // הרכב האחרון שהשחקן נהג בו ליד דלת — רק הוא מתגלגל ממנה
let lastGo = -1e9; // מתי עברו לאחרונה בדלת כלשהי (מ"ש)
const WALK = ['up', 'down'];
const held = { up: false, down: false }; // מקשי ההליכה שהיו לחוצים במעבר האחרון ועוד לא שוחררו — משותף לכל הדלתות
const _me = {};
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function arrive(at, out, side = 'enter', dist = DOOR.ARRIVE) {
  const L = Math.hypot(out[0], out[1]) || 1, s = side === 'enter' ? -1 : 1, dx = s * out[0] / L, dz = s * out[1] / L;
  return { x: at[0] + dx * dist, z: at[1] + dz * dist, dir: [dx, dz] };
}

// ---------- המשטרה והמשימה: כלל אחד לכל הדלתות (r8-doors; הבעלים נתקע במחסן 228, 30.12) ----------
export const POLICE_SHUT = 'סגור — המשטרה מחפשת אותך';
const ask = (ctx, id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
let asking = false, goalT = null, goalTick = NaN, goalMs = -1e9;
// מעמיסים או פורקים עכשיו (r8-trunk; missions/engine.js קובע בכל צעד): דלתות שבחוץ לא מגיבות ולא מזמינות להיכנס — מי שעם ארגז ביד
// ליד תחנת הכיבוי נבלע פנימה. חוץ מהמבנה שהמשימה שולחת אליו: היעד בפתח עצמו, או מעבר לסף שלו.
let working = false;
export const doorWork = (on) => { working = !!on; };
const workShut = (ctx, d) => {
  if (!working) return false;
  const t = goalPoint(ctx); if (!t || !Number.isFinite(t.x)) return true;
  const ax = t.x - d.x, az = t.z - d.z, f = ax * d.nx + az * d.nz, side = Math.abs(-ax * d.nz + az * d.nx);
  return !(Math.hypot(f, Math.max(0, side - d.w)) < 1.6 || (f < -0.3 && f > -25 && side < 12));
};
/** המשימה הפעילה שולחת עכשיו אל אחת הנקודות האלה ([{x, z}]) */
export function doorGoal(ctx, spots) {
  const t = goalPoint(ctx);
  return !!t && Number.isFinite(t.x) && spots.some((d) => Math.hypot(d.x - t.x, d.z - t.z) < DOOR.GOAL_R);
}
function goalPoint(ctx) {
  // המשימה עצמה שואלת לפעמים "הדלת נעולה?" (rooms.places → shut) כדי לקבוע את היעד. בלי asking השאלות קוראות זו לזו בלי סוף, והמשחק קופא.
  // המטמון: חישוב אחד לכל הדלתות באותו צעד (ולכל היותר 50 מ"ש, כשהשעון עומד)
  if (asking) return null;
  const now = nowMs(), tick = ctx.clock ? ctx.clock.t : now;
  if (tick !== goalTick || now - goalMs > 50 || now < goalMs) { goalT = null; asking = true; try { const a = ask(ctx, 'missions', 'active'); goalT = (a && a.target) || null; } finally { asking = false; goalTick = tick; goalMs = now; } }
  return goalT;
}
/** '' — פתוח; אחרת למה סגור: המשטרה מחפשת, וזה לא היעד של המשימה */
export const policeShut = (ctx, spots) => ((ask(ctx, 'police', 'wanted') || 0) > 0 && !doorGoal(ctx, spots) ? POLICE_SHUT : '');

// כל הדלתות שקיימות עכשיו, בחוץ ובפנים — לבדיקה tests/city/all_doors.mjs (דרך testapi)
const ALL = new Set();
export const doorsAll = () => [...ALL];

// הדלתות שבחוץ (side: 'enter'), כדי שמשימה לא תשים חפץ או נקודת עבודה על סף: doorGap(x, z) — המרחק מהפתח הקרוב ביותר (מ')
const OUTSIDE = new Set();
// כל הדלתות שבחוץ — לבדיקת הפנוי (tests/city/clear_roads.mjs, דרך testapi)
export const doorList = () => [...OUTSIDE];
export function doorGap(x, z) {
  let best = Infinity;
  for (const d of OUTSIDE) {
    const ax = x - d.x, az = z - d.z, f = ax * d.nx + az * d.nz, side = Math.abs(-ax * d.nz + az * d.nx);
    best = Math.min(best, Math.hypot(f, Math.max(0, side - d.w)));
  }
  return best;
}

// רכב שהשחקן השאיר בתוך הפתח (המשימה מובילה עד הדלת, והוא עוצר ויורד): בלי זה אי אפשר להיכנס, ולפעמים גם לא לחזור לרכב.
// הרכב מתגלגל בציר שלו, קדימה או אחורה, עד שהמעבר פנוי. clearShift — כמה מ' להזיז (0 — לא חוסם, null — אין לאן)
export const CLEAR = { NEAR: 6, WIDE: 0.75, DEEP: 2.4, FAR: 9, LONG: 5.5, STUCK: 0.6, LATE: 4, MAX: 9, SEC: 0.7 }; // FAR/LONG — מי שנתקע ברכב בדרך אל הדלת (STUCK שנ' של דחיפה): גם רכב רחוק יותר זז
export const CUE = { R: 6, WAIT: 8, TEXT: 'ללכת ישר פנימה, בלי כפתור', F: 'להיכנס' };
const cues = new Set(); export const cueOn = () => cues.size > 0; // כתובית הכניסה על המסך: הרמז "לשאול את יוני" מחכה (missions/engine.js)
const boxOf = (v, k, sp) => { const s = Math.sin(v.heading), c = Math.cos(v.heading); return { x: v.x + s * k, z: v.z - c * k, fx: s, fz: -c, hl: sp.len / 2 + 0.15, hw: sp.w / 2 + 0.15 }; };
const inBox = (b, x, z, r = 0) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.fx + dz * b.fz) < b.hl + r && Math.abs(-dx * b.fz + dz * b.fx) < b.hw + r; };
export function blocksDoor(d, b, deep = CLEAR.DEEP) { // d: {x, z, nx, nz} — דוגמים את המעבר שמול הסף
  for (let f = 0; f <= deep; f += 0.4) for (const s of [-CLEAR.WIDE, 0, CLEAR.WIDE]) if (inBox(b, d.x + d.nx * f - d.nz * s, d.z + d.nz * f + d.nx * s)) return true;
  return false;
}
export function clearShift(d, v, sp, free, deep) {
  if (!blocksDoor(d, boxOf(v, 0, sp), deep)) return 0;
  for (let k = 0.5; k <= CLEAR.MAX; k += 0.5) for (const s of [-k, k]) { const b = boxOf(v, s, sp); if (!blocksDoor(d, b, deep) && free(b, s)) return s; }
  return null;
}
const OUT = 1.5; // היציאה מהרכב נמשכת 1.42 שנ' (player/seat.js · EXIT.done) — עד אז יוסף עוד צמוד לרכב, והיה מתגלגל איתו
function clearer(ctx, spot) {
  let t = 0, foot = 0, stuck = 0, sx = NaN, sz = NaN, roll = null;
  const walking = () => { try { return !!ctx.input && WALK.some((k) => ctx.input.down(k)); } catch { return false; } };
  return (dt, p, gap) => {
    if (roll) { // מתגלגל
      const V = ctx.api('vehicles'), v = V.get(roll.id); if (!v || v.driver !== 'none') { roll = null; return; }
      roll.t = Math.min(1, roll.t + dt / CLEAR.SEC); const k = roll.k * roll.t * roll.t * (3 - 2 * roll.t);
      V.teleport(roll.id, { x: roll.x + Math.sin(roll.h) * k, z: roll.z - Math.cos(roll.h) * k, heading: roll.h }); if (roll.t >= 1) roll = null; return;
    }
    if (gap > CLEAR.FAR) { foot = stuck = 0; return; }
    stuck = walking() && Math.hypot(p.x - sx, p.z - sz) < 0.4 * dt ? stuck + dt : Math.max(0, stuck - dt * 2); sx = p.x; sz = p.z; // הולך ולא זז
    foot = gap > CLEAR.NEAR ? 0 : foot + dt; const pushing = stuck > CLEAR.STUCK; if ((t += dt) < 0.4 || (foot < OUT && (gap <= CLEAR.NEAR || !pushing))) return; t = 0; // קרוב: גם מי שלוחץ W — קודם מסיים לצאת מהרכב
    const V = ctx.api('vehicles'), all = (V.list() || []).filter((v) => Math.hypot(v.x - spot.x, v.z - spot.z) < 22);
    let mine = left; try { mine = left || ctx.api('player').lastVehicle(); } catch { /* */ }
    for (const v of all) { // רכב אחר שחוסם (גם אחרי טעינת שמירה) — רק כשיוסף באמת תקוע
      if ((v.id !== mine && !pushing && foot < CLEAR.LATE) || v.driver !== 'none' || Math.abs(v.speed || 0) > 0.6) continue;
      const sp = V.spec(v.type); if (!sp || sp.kind === 'boat' || !(sp.len > 0)) continue;
      const cols = (ctx.api('city').collidersNear(v.x, v.z, 16) || []).filter((c) => !(c.h < 0.4));
      const free = (b) => {
        if (inBox(b, p.x, p.z, 0.35)) return false;
        for (const q of all) if (q.id !== v.id && Math.hypot(q.x - b.x, q.z - b.z) < b.hl + ((V.spec(q.type) || {}).len || 4.5) / 2 && inBox(b, q.x, q.z, 1.1)) return false;
        for (let i = -b.hl; i <= b.hl + 0.01; i += b.hl / 3) for (const j of [-b.hw, 0, b.hw]) { const x = b.x + b.fx * i - b.fz * j, z = b.z + b.fz * i + b.fx * j; if (ctx.api('world').isWater(x, z)) return false; for (const c of cols) if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && Math.abs(c.maxX - c.minX) > 0.9 && Math.abs(c.maxZ - c.minZ) > 0.9) return false; }
        return true;
      };
      const k = clearShift(spot, v, sp, free, pushing ? CLEAR.LONG : CLEAR.DEEP);
      if (k) { roll = { id: v.id, x: v.x, z: v.z, h: v.heading, k, t: 0 }; return; }
    }
  };
}

// דלת חיצונית פתוחה או עם הנחיה, שהשחקן קפץ ממנה (מעצר, בית חולים, נסיעה מהירה, תחילת משימה): המערכת שלה מפסיקה לעדכן אותה מרחוק,
// וההנחיה הייתה נשארת על המסך. sweepDoors (city/rooms, בכל צעד בחוץ) מאפס אותה, של מי שלא תהיה.
const LIVE = new Map(); // הנקודה → האיפוס
export function sweepDoors(p) { if (LIVE.size) for (const [at, reset] of LIVE) if (Math.abs(p.x - at.x) > DOOR.PRELOAD_R || Math.abs(p.z - at.z) > DOOR.PRELOAD_R) { LIVE.delete(at); reset(); } }

export function walkDoor(ctx, o) {
  const L = Math.hypot(o.out[0], o.out[1]) || 1, nx = o.out[0] / L, nz = o.out[1] / L;
  const from = o.side === 'exit' ? -1 : 1; // באיזה צד של הסף עומד מי שעומד לחצות: בחוץ (+) או בפנים (−)
  const halfW = Math.max(o.halfW || (o.vis ? 0 : 1), o.vis ? o.vis / 2 + DOOR.EDGE : 0), depth = o.depth || DOOR.DEPTH, FAR2 = (DOOR.PRELOAD_R * 2 + halfW) ** 2;
  const spot = o.side === 'exit' ? null : { x: o.at[0], z: o.at[1], nx, nz, w: halfW, y: o.y };
  if (spot) OUTSIDE.add(spot);
  const clear = spot && o.clearCar !== false ? clearer(ctx, spot) : null; // רק מבנים שנכנסים אליהם ברגל. שערי מוסך — לא: שם הרכב הוא העבודה
  const info = { id: o.id, name: o.name || '', side: o.side, x: o.at[0], z: o.at[1], nx, nz, y: o.y, w: halfW, vis: o.vis || 0, went: 0, steps: 0, p: null, get amount() { return amount; }, get locked() { return locked; }, get armed() { return armed; } };
  if (ctx.test) ALL.add(info);
  const police = spot && o.police !== false;
  const goal = () => doorGoal(ctx, [spot]) || (!!o.spots && doorGoal(ctx, typeof o.spots === 'function' ? o.spots() : o.spots));
  const chased = () => (ask(ctx, 'police', 'wanted') || 0) > 0;
  let px = NaN, pz = NaN, pd = 0;   // המיקום בצעד הקודם, והמרחק מהסף בצד של מי שעומד לחצות (חיובי = עוד לא חצה)
  let since = 0, pushT = 0;         // כמה זמן עבר מאז שהדלת הפסיקה להיות דרוכה · כמה זמן דוחפים אותה
  // לוחצים עכשיו על מקש הליכה, בלחיצה שהתחילה אחרי המעבר
  const down = (k) => { try { return !!(ctx.input && ctx.input.down(k)); } catch { return false; } };
  const freshPress = () => { let any = false, old = false; for (const k of WALK) { const d = down(k); if (!d) held[k] = false; else if (held[k]) old = true; else any = true; } return any && !old; };
  // השחקן הולך עכשיו פנימה (לא לאורך הקיר). בחוץ בלבד, ונקרא רק כשהוא כבר עומד בפתח
  const inward = () => { try { const P = ctx.api('player'), q = P && P.positionInto && P.positionInto(_me); return !!q && q.speed > 0.4 && -(Math.sin(q.heading) * nx - Math.cos(q.heading) * nz) > DOOR.FACE; } catch { return false; } };
  let armed = true, loaded = false, amount = 0, locked = '', signOn = false, off = false;

  let low = false; // הכתובית מוצגת בעדיפות נמוכה: הנחיה של מקום, סירה או משימה קודמת לה
  function sign(text, F) {
    if (!text && !signOn) return;
    const cue = text === CUE.TEXT; if (cue && signOn && low) return;
    signOn = !!text;
    try {
      const U = ctx.api('ui'), q = text ? { keys: F ? ['F'] : [], text, sub: o.name || '' } : null; if (!U || typeof U.prompt !== 'function') return;
      if (low !== cue && U.promptLow) U.promptLow(cue ? q : null);
      if (!cue && !(low && !text)) U.prompt(q);
      if (cue && !low) U.prompt(null);
      low = cue; if (cue) cues.add(o.id); else cues.delete(o.id);
    } catch { /* */ }
  }
  let wait = 0; // כמה זמן עומדים מול הדלת בלי להיכנס
  function idle(dt) { px = NaN; wait = 0; amount = Math.max(0, amount - dt / DOOR.OPEN_SEC); if (signOn) sign(''); }

  // רשת ביטחון: השחקן הולך אל הפתח (W, פונה אליו) ומשהו עוצר אותו יותר משנייה — רכב, מלווה, מעקה, קיר ליד הפתח — נכנסים.
  // מול הדלת שהמשימה שולחת אליה: מ-7 מ'. בשאר: מ-3 מ', ורק מי שפונה אל הפתח
  const jam = { x: NaN, z: 0, t: 0 };
  function stuck(dt, p, d, side, gap) {
    // ההליכה נעולה (עבודה, סצנה): הוא עומד כי המשחק עצר אותו, לא כי נתקע (m21, חיבור הגנרטור ליד המיון)
    const q = gap < DOOR.STUCK_GOAL_R && down('up') && ask(ctx, 'player', 'controlEnabled') !== false ? ask(ctx, 'player', 'positionInto', _me) : null;
    if (!q || d < -depth) { jam.x = NaN; return false; }
    if (gap > 0.6) { // פונה אל הנקודה הקרובה בפתח
      const s = Math.max(-halfW, Math.min(halfW, side)), tx = o.at[0] - nz * s - p.x, tz = o.at[1] + nx * s - p.z, L = Math.hypot(tx, tz) || 1;
      if ((tx * Math.sin(q.heading) - tz * Math.cos(q.heading)) / L < 0.55) { jam.x = NaN; return false; }
    } else if (-(Math.sin(q.heading) * nx - Math.cos(q.heading) * nz) < DOOR.FACE) { jam.x = NaN; return false; }
    if (!(Math.hypot(p.x - jam.x, p.z - jam.z) <= 0.35)) { jam.x = p.x; jam.z = p.z; jam.t = 0; return false; }
    if ((jam.t += dt) < DOOR.STUCK_SEC) return false;
    jam.t = 0; return gap < DOOR.STUCK_R || goal();
  }

  // אותו דבר מבפנים: עומד צמוד לסף, לוחץ W אל הדלת ולא זז (פתח צר, המשקוף תופס את הכתף) — יוצאים
  function caught(dt, p, d, inW) {
    const yaw = Number.isFinite(p.yaw) ? p.yaw : p.heading;
    if (!(d > 0 && d < 0.6 && inW && down('up')) || (Number.isFinite(yaw) && Math.sin(yaw) * nx - Math.cos(yaw) * nz < 0.7)) { jam.x = NaN; return false; }
    if (!(Math.hypot(p.x - jam.x, p.z - jam.z) <= 0.1)) { jam.x = p.x; jam.z = p.z; jam.t = 0; return false; }
    return (jam.t += dt) > 0.5;
  }

  function step(dt, p) { if (off) return; run(dt, p); if (spot) { if (amount > 0 || signOn) LIVE.set(spot, reset); else LIVE.delete(spot); } }
  const reset = () => step(1, null);
  function run(dt, p) {
    info.steps++; info.p = p;
    if (clear && p && p.foot === false && (p.x - o.at[0]) ** 2 + (p.z - o.at[1]) ** 2 < 625) { try { left = ctx.api('player').vehicle() || left; } catch { /* */ } }
    if (!p || p.foot === false || (o.y != null && p.y != null && Math.abs(p.y - o.y) > 1.5)) { idle(dt); return; }
    const x = p.x - o.at[0], z = p.z - o.at[1];
    if (x * x + z * z > FAR2) { loaded = false; armed = true; if (amount > 0 || signOn) idle(dt); else { px = NaN; wait = 0; } return; } // רחוק (רוב הדלתות שמסביב): כמו gap > PRELOAD_R * 2 למטה, בלי החישוב
    const d = (x * nx + z * nz) * from, side = -x * nz + z * nx;           // מרחק מהסף · לאורך הסף
    const gap = Math.hypot(d, Math.max(0, Math.abs(side) - halfW));       // המרחק מהפתח עצמו
    if (gap > DOOR.PRELOAD_R * 2) loaded = false;
    if (gap > DOOR.PRELOAD_R) { idle(dt); armed = true; return; }
    if (clear) { try { clear(dt, p, gap); } catch { /* הדלת עובדת גם בלי זה */ } }
    if (!loaded) { loaded = true; if (o.preload) { try { o.preload(); } catch (e) { ctx.warn && ctx.warn('דלת ' + o.id + ': ' + (e && e.message)); } } }
    if (spot && working && gap < DOOR.STUCK_GOAL_R + 1 && workShut(ctx, spot)) { idle(dt); return; }
    // הופיע כאן בבת אחת (קפיצה, טעינה, או מעבר בדלת): אין חצייה. מיד אחרי מעבר — הדלת דרוכה רק אחרי 1.5 מ'
    if (!Number.isFinite(px) || Math.hypot(p.x - px, p.z - pz) > DOOR.JUMP) { armed = gap >= DOOR.REARM_R || (nowMs() - lastGo > 2000 && d > 0.3); pd = d; since = 0; }
    px = p.x; pz = p.z;
    if (!armed && gap >= DOOR.REARM_R) armed = true;

    const wanted = !!spot && chased(), sent = wanted && goal(), ok = wanted && police && !sent ? POLICE_SHUT : o.open ? o.open(sent) : true;
    locked = ok === true ? '' : String(ok || 'סגור');
    const near = gap < DOOR.OPEN_R && !locked;
    amount = near ? Math.min(1, amount + dt / DOOR.OPEN_SEC) : Math.max(0, amount - dt / DOOR.OPEN_SEC);
    const front = !!(o.cue && spot && !locked && gap < CUE.R && d > -depth); wait = front ? wait + dt : 0; const byF = front && wait > CUE.WAIT && gap < DOOR.OPEN_R && (!o.fOk || o.fOk());
    sign(locked && gap < DOOR.SIGN_R && d > -0.5 ? locked : front ? (byF ? CUE.F : CUE.TEXT) : '', byF);
    if (byF && ctx.input && ctx.input.pressed && ctx.input.pressed('action')) { if (ctx.input.consume) ctx.input.consume('action'); wait = 0; pass(sent); return; } // רשת ביטחון: לא הצליח להיכנס בהליכה

    const inW = Math.abs(side) <= halfW, crossed = pd > 0 && d <= 0 && inW, away = d > pd + 1e-4;
    pd = d;
    const fresh = freshPress();
    if (!armed) since += dt;
    // הסתובב מיד וחזר (פחות מ-1.5 מ'): דוחף את הדלת בלחיצה חדשה, לפחות שנייה אחרי המעבר. בחוץ — רק מי שפונה פנימה; בפנים — מי שלא מתרחק
    // וגם מי שהדלת דרוכה לו, והגיע אל מולה מהצד: כבר מעבר לסף, ופונה פנימה
    pushT = d <= 0 && inW && (armed ? spot && d >= -depth : fresh) && (spot ? inward() : !away) ? pushT + dt : 0;
    const again = pushT >= DOOR.PUSH_SEC && (armed || since >= DOOR.REARM_SEC);
    const jammed = !locked && (spot ? armed && stuck(dt, p, d, side, gap) : (armed || (fresh && since >= DOOR.REARM_SEC)) && caught(dt, p, d, inW));
    if (locked || !(again || jammed || (crossed && armed))) return;
    pass(sent);
  }
  function pass(sent) {
    if (sent) ask(ctx, 'police', 'clear', 'hidden'); // נכנסו ליעד של המשימה באמצע מרדף: הניידות איבדו אותו
    info.went++;
    armed = false; px = NaN; pushT = 0; lastGo = nowMs();
    for (const k of WALK) held[k] = down(k);
    // S שהיה לחוץ במעבר מושתק עד שעוזבים אותו: המצלמה התהפכה, ובלי זה הוא מוליך חזרה אל הדלת ודרכה
    if (ctx.input && ctx.input.hush) ctx.input.hush('down');
    try { o.go(); } catch (e) { ctx.warn && ctx.warn('דלת ' + o.id + ': ' + (e && e.message)); }
  }
  return {
    id: o.id, step,
    get amount() { return amount; },
    get locked() { return locked; },
    get armed() { return armed; },
    dispose() { off = true; ALL.delete(info); cues.delete(o.id); if (spot) { OUTSIDE.delete(spot); LIVE.delete(spot); } if (signOn) sign(''); },
  };
}
