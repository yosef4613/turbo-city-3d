// דלת שנכנסים ויוצאים בה בהליכה, בלי כפתור (כלל הבעלים 23.12; docs/BRIEF_V2_COMMON.md סעיף 6). מודול אחד לכל המקומות עם פנים.
//
// const D = walkDoor(ctx, { id, name, at: [x, z], out: [nx, nz], halfW, y, side: 'enter' | 'exit', open, preload, go });
//   at      — אמצע קו הסף. בחוץ: לשים אותו במקום שהשחקן באמת מגיע אליו (כ-0.4 מ' לפני הקיר שעוצר אותו)
//   out     — הכיוון החוצה מהבניין (גם בדלת היציאה), במערכת הצירים של pose
//   halfW   — חצי רוחב הדלת (מ') · y — גובה הסף (רשות; בבניין עם קומות: הדלת עובדת רק בקומה שלה, ±1.5 מ')
//   open    — () => true, או טקסט קצר שאומר למה סגור ("סגור עד 08:00") · preload — נקרא פעם אחת כשמתקרבים ל-25 מ'
//   go      — חצו את הסף: להיכנס / לצאת. נקרא פעם אחת לכל חצייה
// D.step(dt, pose) — בכל צעד. pose: { x, z, y?, foot? } — foot: false = ברכב (הדלת לא מגיבה). null = השחקן לא כאן
// D.amount — ‏0..1 כמה הדלת פתוחה (לאנימציה של הכנפיים) · D.locked — הסיבה שסגור, או '' · D.dispose()
//
// אותן קואורדינטות ב-at/out/pose: בחוץ — עולם; בפנים — המקומיות של המקום.
// בלי קפיצה הלוך ושוב: אחרי מעבר, שום דלת לא מגיבה עד שהתרחקו 1.5 מ' מהסף. מי שהונח ליד דלת (קפיצה במפה, טעינת שמירה,
// סרטון) לא "חוצה" אותה: קפיצה של המיקום היא לא הליכה.
// arrive(at, out, side) — איפה לעמוד אחרי המעבר: 1.2 מ' מעבר לסף, בכיוון ההליכה: { x, z, dir: [dx, dz] }.

export const DOOR = { OPEN_R: 3.5, PRELOAD_R: 25, REARM_R: 1.5, ARRIVE: 1.2, JUMP: 1.6, OPEN_SEC: 0.3, SIGN_R: 2.4, TURN_MS: 1000 };
let lastGo = -1e9; // מתי עברו לאחרונה בדלת כלשהי (מ"ש)
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function arrive(at, out, side = 'enter', dist = DOOR.ARRIVE) {
  const L = Math.hypot(out[0], out[1]) || 1, s = side === 'enter' ? -1 : 1, dx = s * out[0] / L, dz = s * out[1] / L;
  return { x: at[0] + dx * dist, z: at[1] + dz * dist, dir: [dx, dz] };
}

export function walkDoor(ctx, o) {
  const L = Math.hypot(o.out[0], o.out[1]) || 1, nx = o.out[0] / L, nz = o.out[1] / L;
  const from = o.side === 'exit' ? -1 : 1; // באיזה צד של הסף עומד מי שעומד לחצות: בחוץ (+) או בפנים (−)
  const halfW = o.halfW || 1;
  let px = NaN, pz = NaN, pd = 0;   // המיקום בצעד הקודם, והמרחק מהסף בצד של מי שעומד לחצות (חיובי = עוד לא חצה)
  let turned = false; // אחרי מעבר בדלת עמד לפחות רגע בצד הנכון של הסף (לא הונח עליו)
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
    if (!Number.isFinite(px) || Math.hypot(p.x - px, p.z - pz) > DOOR.JUMP) { armed = gap >= DOOR.REARM_R || (nowMs() - lastGo > 2000 && d > 0.3); turned = d > 0.3 && nowMs() - lastGo < 2000; pd = d; }
    px = p.x; pz = p.z;
    // מי שהסתובב מיד לצאת (נכנס בטעות) לא צריך להתרחק קודם: אחרי שנייה הדלת עובדת שוב, גם אם הוא כבר עומד עליה
    if (!armed && (gap >= DOOR.REARM_R || (turned && nowMs() - lastGo > DOOR.TURN_MS))) armed = true;

    const ok = o.open ? o.open() : true;
    locked = ok === true ? '' : String(ok || 'סגור');
    const near = gap < DOOR.OPEN_R && !locked;
    amount = near ? Math.min(1, amount + dt / DOOR.OPEN_SEC) : Math.max(0, amount - dt / DOOR.OPEN_SEC);
    sign(locked && gap < DOOR.SIGN_R && d > -0.5 ? locked : '');

    const crossed = pd > 0 && d <= 0 && Math.abs(side) <= halfW;
    if (crossed && !armed && turned) return; // לחץ על הדלת מוקדם מדי: זוכרים, והיא נפתחת כשהשנייה נגמרת
    pd = d;
    if (!crossed || locked || !armed) return;
    armed = false; px = NaN; lastGo = nowMs();
    try { o.go(); } catch (e) { ctx.warn && ctx.warn('דלת ' + o.id + ': ' + (e && e.message)); }
  }
  return {
    id: o.id, step,
    get amount() { return amount; },
    get locked() { return locked; },
    get armed() { return armed; },
    dispose() { off = true; if (signOn) sign(''); },
  };
}
