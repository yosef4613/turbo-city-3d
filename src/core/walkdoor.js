// דלת שנכנסים ויוצאים בה בהליכה, בלי כפתור (כלל הבעלים 23.12; docs/BRIEF_V2_COMMON.md סעיף 6). מודול אחד לכל המקומות עם פנים.
//
// const D = walkDoor(ctx, { id, name, at: [x, z], out: [nx, nz], halfW, y, side: 'enter' | 'exit', open, preload, go });
//   at      — אמצע קו הסף. בחוץ: לשים אותו במקום שהשחקן באמת מגיע אליו (כ-0.4 מ' לפני הקיר שעוצר אותו)
//   out     — הכיוון החוצה מהבניין (גם בדלת היציאה), במערכת הצירים של pose
//   halfW   — חצי רוחב הדלת (מ') · y — גובה הסף (רשות; בבניין עם קומות: הדלת עובדת רק בקומה שלה, ±1.5 מ')
//   depth   — עד כמה מ' מעבר לסף עוד עומדים מולו בחוץ (עומק השקע עד הקיר). ברירת מחדל: DOOR.DEPTH
//   open    — () => true, או טקסט קצר שאומר למה סגור ("סגור עד 08:00") · preload — נקרא פעם אחת כשמתקרבים ל-25 מ'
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

export const DOOR = { OPEN_R: 3.5, PRELOAD_R: 25, REARM_R: 1.5, ARRIVE: 1.2, REARM_SEC: 1, PUSH_SEC: 0.15, JUMP: 1.6, OPEN_SEC: 0.3, SIGN_R: 2.4, DEPTH: 1, FACE: 0.35 };
let lastGo = -1e9; // מתי עברו לאחרונה בדלת כלשהי (מ"ש)
const WALK = ['up', 'down'];
const held = { up: false, down: false }; // מקשי ההליכה שהיו לחוצים במעבר האחרון ועוד לא שוחררו — משותף לכל הדלתות
const _me = {};
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function arrive(at, out, side = 'enter', dist = DOOR.ARRIVE) {
  const L = Math.hypot(out[0], out[1]) || 1, s = side === 'enter' ? -1 : 1, dx = s * out[0] / L, dz = s * out[1] / L;
  return { x: at[0] + dx * dist, z: at[1] + dz * dist, dir: [dx, dz] };
}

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

export function walkDoor(ctx, o) {
  const L = Math.hypot(o.out[0], o.out[1]) || 1, nx = o.out[0] / L, nz = o.out[1] / L;
  const from = o.side === 'exit' ? -1 : 1; // באיזה צד של הסף עומד מי שעומד לחצות: בחוץ (+) או בפנים (−)
  const halfW = o.halfW || 1, depth = o.depth || DOOR.DEPTH;
  const spot = o.side === 'exit' ? null : { x: o.at[0], z: o.at[1], nx, nz, w: halfW, y: o.y };
  if (spot) OUTSIDE.add(spot);
  let px = NaN, pz = NaN, pd = 0;   // המיקום בצעד הקודם, והמרחק מהסף בצד של מי שעומד לחצות (חיובי = עוד לא חצה)
  let since = 0, pushT = 0;         // כמה זמן עבר מאז שהדלת הפסיקה להיות דרוכה · כמה זמן דוחפים אותה
  // לוחצים עכשיו על מקש הליכה, בלחיצה שהתחילה אחרי המעבר
  const down = (k) => { try { return !!(ctx.input && ctx.input.down(k)); } catch { return false; } };
  const freshPress = () => { let any = false, old = false; for (const k of WALK) { const d = down(k); if (!d) held[k] = false; else if (held[k]) old = true; else any = true; } return any && !old; };
  // השחקן הולך עכשיו פנימה (לא לאורך הקיר). בחוץ בלבד, ונקרא רק כשהוא כבר עומד בפתח
  const inward = () => { try { const P = ctx.api('player'), q = P && P.positionInto && P.positionInto(_me); return !!q && q.speed > 0.4 && -(Math.sin(q.heading) * nx - Math.cos(q.heading) * nz) > DOOR.FACE; } catch { return false; } };
  let armed = true, loaded = false, amount = 0, locked = '', signOn = false, off = false;

  function sign(text) {
    if (!text && !signOn) return;
    signOn = !!text;
    try { const U = ctx.api('ui'); if (U && typeof U.prompt === 'function') U.prompt(text ? { keys: [], text, sub: o.name || '' } : null); } catch { /* */ }
  }
  function idle(dt) { px = NaN; amount = Math.max(0, amount - dt / DOOR.OPEN_SEC); if (signOn) sign(''); }

  function step(dt, p) {
    if (off) return;
    if (!p || p.foot === false || (o.y != null && p.y != null && Math.abs(p.y - o.y) > 1.5)) { idle(dt); return; }
    const x = p.x - o.at[0], z = p.z - o.at[1];
    const d = (x * nx + z * nz) * from, side = -x * nz + z * nx;           // מרחק מהסף · לאורך הסף
    const gap = Math.hypot(d, Math.max(0, Math.abs(side) - halfW));       // המרחק מהפתח עצמו
    if (gap > DOOR.PRELOAD_R * 2) loaded = false;
    if (gap > DOOR.PRELOAD_R) { idle(dt); armed = true; return; }
    if (!loaded) { loaded = true; if (o.preload) { try { o.preload(); } catch (e) { ctx.warn && ctx.warn('דלת ' + o.id + ': ' + (e && e.message)); } } }
    // הופיע כאן בבת אחת (קפיצה, טעינה, או מעבר בדלת): אין חצייה. מיד אחרי מעבר — הדלת דרוכה רק אחרי 1.5 מ'
    if (!Number.isFinite(px) || Math.hypot(p.x - px, p.z - pz) > DOOR.JUMP) { armed = gap >= DOOR.REARM_R || (nowMs() - lastGo > 2000 && d > 0.3); pd = d; since = 0; }
    px = p.x; pz = p.z;
    if (!armed && gap >= DOOR.REARM_R) armed = true;

    const ok = o.open ? o.open() : true;
    locked = ok === true ? '' : String(ok || 'סגור');
    const near = gap < DOOR.OPEN_R && !locked;
    amount = near ? Math.min(1, amount + dt / DOOR.OPEN_SEC) : Math.max(0, amount - dt / DOOR.OPEN_SEC);
    sign(locked && gap < DOOR.SIGN_R && d > -0.5 ? locked : '');

    const inW = Math.abs(side) <= halfW, crossed = pd > 0 && d <= 0 && inW, away = d > pd + 1e-4;
    pd = d;
    const fresh = freshPress();
    if (!armed) since += dt;
    // הסתובב מיד וחזר (פחות מ-1.5 מ'): דוחף את הדלת בלחיצה חדשה, לפחות שנייה אחרי המעבר. בחוץ — רק מי שפונה פנימה; בפנים — מי שלא מתרחק
    // וגם מי שהדלת דרוכה לו, והגיע אל מולה מהצד: כבר מעבר לסף, ופונה פנימה
    pushT = d <= 0 && inW && (armed ? spot && d >= -depth : fresh) && (spot ? inward() : !away) ? pushT + dt : 0;
    const again = pushT >= DOOR.PUSH_SEC && (armed || since >= DOOR.REARM_SEC);
    if (locked || !(again || (crossed && armed))) return;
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
    dispose() { off = true; if (spot) OUTSIDE.delete(spot); if (signOn) sign(''); },
  };
}
