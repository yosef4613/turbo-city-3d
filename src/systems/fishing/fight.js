// הדיג הגדול — המאבק עם הדג: מתח החוט, עייפות, בריחות ומשיכה. משותף ליבשה (shore.js) ולים (sea/*). חישוב בלבד, בלי three.
// הנוסחה מהמשחק הקודם (074a fishStep, שלב fight): כוח = משקל × pow × 0.32, יחס = כוח × בריחה ÷ חוזק החוט; גלגול מעלה את המתח,
// שחרור נותן לדג לקחת חוט. חדש: הדג בורח גם לצדדים — מטים את החכה (A / D) נגדו, המתח יורד והוא מתעייף מהר יותר.
// והוגן יותר: החוט נקרע רק אחרי שהמתח נשאר באדום BREAK שניות, ולא ברגע אחד.
//
// const f = createFight({ kg, pow, line, reelSpeed, dist, cap, wave, storm, easy, reef, rnd });
//   line — חוזק (ק"ג: power של חכת יבשה, line של חכת ים) · dist — כמה חוט בחוץ (מ') · cap — כמה חוט יש בסליל
//   shore — מהחוף: הדג קרוב, ולכן הגלגול איטי יותר והוא חזק יותר ביחס לחוט (בים — המספרים המקוריים)
// f.step(dt, { reel: bool, side: -1|0|1 }) → f     (side: ‎+1 — החכה ימינה)
// f.T מתח 0..1.2 · f.dist · f.stam עייפות 1→0.18 · f.run עוצמת הבריחה עכשיו · f.side לאן הדג מושך (-1..1) · f.red אדום
// f.slip() — אחרי 'landed': הדג נשמט מהרשת וממשיכים
// f.done: null | 'landed' | 'lost' · f.why: 'line' | 'spool' | 'hook' | 'slack' | 'reef'
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const LAND_DIST = 1.6;  // מ' — הדג ליד המזח / הסירה: מרימים
export const BREAK = 0.35;     // שניות באדום עד שהחוט נקרע
const SLACK = 9;               // שניות בלי גלגול בזמן שהדג רגוע — הקרס נושר
export const LOST_TEXT = {
  line: 'החוט נקרע — המתח היה גבוה מדי', spool: 'הסליל התרוקן — הדג לקח את כל החוט', hook: 'הקרס השתחרר', slack: 'החוט התרופף והדג השתחרר',
  reef: 'הלוקוס נכנס לסלעים וקרע את החוט', net: 'הדג היה גדול לרשת הקטנה ונשמט. עם רשת הרמה משלך זה לא קורה', time: 'הדג עזב — לא משכת בזמן',
};

export function createFight(o) {
  const rnd = o.rnd || Math.random, line = Math.max(0.5, o.line || 2), wave = o.wave || 0;
  const pow = (o.kg || 0.5) * (o.pow || 1) * (o.shore ? 0.6 : 0.32), reelV = (o.reelSpeed || 2) * (o.shore ? 0.62 : 1.25), cap = o.cap || 60;
  const f = { T: 0.35, dist: Math.max(LAND_DIST + 0.6, o.dist || 8), stam: 1, run: 0, side: 0, red: false, t: 0, done: null, why: null, cap, big: 0, step, slip };
  let lastRun = !(o.shore && !o.easy && (o.kg || 0) > 0.4), runT = 0, sideTo = 0, redT = 0, slackT = 0;
  // דג גדול נשמט ברגע ההרמה (shore.js): חוזר למים לעוד בריחה, והמאבק ממשיך
  function slip() { f.done = null; f.why = null; f.dist = LAND_DIST + 3; f.stam = Math.max(f.stam, 0.55); f.run = 0.8; f.big = 1; f.T = 0.5; redT = 0; slackT = 0; lastRun = true; runT = f.t + 1.1; sideTo = f.side > 0 ? -0.8 : 0.8; return f; }
  const end = (done, why) => { f.done = done; f.why = why || null; return f; };

  function step(dt, inp) {
    if (f.done) return f;
    const hold = !!inp.reel, lean = inp.side || 0;
    f.t += dt;
    if (f.t > runT) {
      const big = rnd() < (o.easy ? 0.25 : 0.45);
      f.run = (big ? 0.45 + rnd() * 0.55 : 0.12) * f.stam; f.big = big ? 1 : 0;
      runT = f.t + (big ? 0.9 + rnd() * 1.9 : 0.7 + rnd() * 1.3);
      sideTo = big ? (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.4) : (rnd() - 0.5) * 0.6;
    }
    // קרוב למזח הדג רואה את הרשת ובורח פעם אחרונה
    if (!lastRun && f.dist < 3.4) { lastRun = true; f.run = Math.max(f.run, 0.85 * Math.max(0.5, f.stam)); f.big = 1; runT = f.t + 1.3; sideTo = f.side > 0 ? -0.9 : 0.9; }
    f.side += (sideTo - f.side) * Math.min(1, dt * 2.2);
    const pull = Math.abs(f.side) > 0.4 && f.big ? Math.sign(f.side) : 0;
    const counter = pull && lean === -pull, wrong = pull && lean === pull;
    const ratio = clamp((pow * f.run) / line, 0, 2.2), noise = wave * 0.07 * Math.sin(f.t * 7.1) + (o.storm ? 0.08 * Math.sin(f.t * 17.5) : 0);
    let to;
    if (hold) { f.dist = Math.max(0, f.dist - reelV * (1 - Math.min(0.88, ratio * 0.75)) * dt); to = 0.24 + ratio * 0.62 + noise; }
    else { if (f.run > 0.3) f.dist += Math.min(ratio * 4.2, o.shore ? 1.8 : 9) * dt; to = 0.1 + ratio * 0.36 + noise * 0.5; }
    if (counter) to *= 0.78; else if (wrong) to += 0.08;
    if (o.easy) to = Math.min(to, 0.86);
    f.T += (to - f.T) * Math.min(1, dt * 4.5);
    f.stam = Math.max(0.18, f.stam - dt * (hold ? 0.045 : 0.02) * (f.run > 0.3 ? 1.6 : 1) * (counter ? 1.8 : 1));
    f.red = f.T >= 0.95;
    redT = f.T >= 1 ? redT + dt : Math.max(0, redT - dt * 2);
    if (redT >= BREAK) return end('lost', 'line');
    if (f.dist > cap) return end('lost', 'spool');
    slackT = hold || f.run > 0.3 ? 0 : slackT + dt;
    if (!o.easy) {
      if (slackT > SLACK) return end('lost', 'slack');
      if (o.reef && f.t < 4.5 && !hold && rnd() < 0.035 * dt) return end('lost', 'reef');
      if (rnd() < (0.004 + wave * 0.004) * dt * (hold ? 1 : 0.5)) return end('lost', 'hook');
    }
    if (f.dist <= LAND_DIST) return end('landed');
    return f;
  }
  return f;
}
