// הנמל — הסימולציה: "פנקס מכולות" אחד. כל מכולה היא רשומה אחת (מספר, צבע, אורך) שעוברת בין מחזיקים:
// סיפון האונייה ← עגורן רציף ← גורר ← מנוף חצר ← ערימה ← מנוף חצר ← גורר ← עגורן הרכבת ← קרון, או ← משאית כביש ← העיר.
// בלי THREE ובלי ציור (view.js). רצה תמיד; רחוק מהשחקן — בצעדים גדולים יותר (index.js). דטרמיניסטית (rng מבחוץ).
import {
  LEN40, LEN20, BOX_H, COLORS, OWNERS, OWN_CI, WHITE_CI, typeFor, shapeOf, ROWS, BAYS, TIERS, bayZ, RTG, RTG_ZONE, LANE_STOP, LANE_PASS, LANE_IN, LANE_OUT,
  RAIL_LANE, RAIL_BUF, RAIL_H, loopRoute, railRoute, at, nearS, CROSS,
} from './plan.js';

export const TRAILER_Y = 1.25;   // ראש הנגרר
export const TRAILER_MID = 5.55;        // מפין הגרירה למרכז המכולה, לאחור (mesh.js TRAILER_DECK.z)
const NTRACT = 8;

// ציר אחד של מנוף: תאוצה מוגבלת ועצירה מדויקת
const VK = { a: 'va', b: 'vb', y: 'vy' }; // בלי לחבר מחרוזת בכל צעד
function axis(o, k, target, vmax, acc, dt) {
  const d = target - o[k], vk = VK[k], ad = Math.abs(d);
  const want = Math.sign(d) * Math.min(vmax, Math.sqrt(2 * acc * 0.8 * ad));
  o[vk] += Math.max(-acc * dt, Math.min(acc * dt, want - o[vk]));
  let step = o[vk] * dt;
  if (ad < 0.03 || (Math.abs(step) >= ad && Math.sign(step) === Math.sign(d))) { o[k] = target; o[vk] = 0; return true; }
  o[k] += step;
  return false;
}

/** opts: { rng, groundAt(x,z), rail: {x,z,y} | null, crossClear() → bool, playerAt() → {x,z}|null } */
export function createPortSim(opts) {
  const { rng, groundAt } = opts;
  const rnd = () => rng.next();
  const S = {
    t: 0, units: new Set(), cranes: [], tractors: [], cells: [], jobsDone: 0,
    stats: { sts: 0, stackIn: 0, stackOut: 0, railIn: 0, railOut: 0, road: 0, made: 0, gone: 0 },
    ship: null, loads: new Map(), wagons: [null, null, null, null], buf: [], roadWait: [], log: [],
  };
  let nextId = 1;

  // ---------- מכולות ויחידות ----------
  function makeBox(len) {
    const id = nextId++;
    const serial = String(100000 + Math.floor(rnd() * 899999));
    const own = Math.floor(rnd() * OWNERS.length), c = rnd(), ty = typeFor(id, len); // סוג: רגילה / קירור / גג פתוח / מכל
    S.stats.made++;
    return { id, num: OWNERS[own] + ' ' + serial + ' ' + (id * 7) % 10, own, ci: ty === 'reefer' ? WHITE_CI : c < 0.55 ? OWN_CI[own] : Math.floor(((c - 0.55) / 0.45) * (COLORS.length - 1)), ty, sk: shapeOf(ty, len), len, oz: 0, hist: [], u: null };
  }
  // יחידה: מכולת 40 אחת, או שתי מכולות 20 שנעות יחד (twin), או 20 אחת
  function makeUnit(kind) {
    const u = { boxes: [], x: 0, y: 0, z: 0, h: 0, held: null, stage: '', dest: kind === '40' ? 'rail' : 'road', busy: false, t: S.t };
    if (kind === '40') u.boxes.push(makeBox(LEN40));
    else { for (const sd of [-1, 1]) { const b = makeBox(LEN20); b.oz = sd * (LEN20 / 2 + 0.035); u.boxes.push(b); } }
    if (kind === '40' && (Math.imul(u.boxes[0].id, 40503) >>> 4) % 100 < 28) u.dest = 'road'; // כרבע מה-40 יוצאות על ראש תורן, והשאר ברכבת
    for (const b of u.boxes) b.u = u;
    S.units.add(u);
    return u;
  }
  function stage(u, st) {
    if (u.stage === st) return;
    if (st === 'sts') u.tq = S.t; // תחילת הדרך (לבדיקות)
    u.stage = st;
    for (const b of u.boxes) { b.hist.push(st); if (b.hist.length > 24) b.hist.shift(); }
  }
  // כיוון חדש ליחידה: אם התהפך הצד — זוג מכולות 20 לא מתחלף במקום
  function face(u, h) { if (Math.cos(h - u.h) < -0.1) for (const b of u.boxes) b.oz = -b.oz; u.h = h; }
  function kill(u) { S.units.delete(u); S.stats.gone += u.boxes.length; for (const b of u.boxes) b.u = null; }
  // מפריד מכולת 20 אחת מיחידה כפולה — למשאית כביש
  function split(u, i) {
    const b = u.boxes.splice(i, 1)[0];
    const c = Math.cos(u.h), s = Math.sin(u.h); // האורך: קדימה = (sin h, ‎−cos h); oz חיובי — לאחור
    const n = { boxes: [b], x: u.x - s * b.oz, y: u.y, z: u.z + c * b.oz, h: u.h, held: null, stage: u.stage, dest: 'road', busy: true, t: u.t, tq: u.tq };
    b.oz = 0; b.u = n;
    S.units.add(n);
    return n;
  }

  // ---------- הערימה ----------
  const gy = groundAt(ROWS[1], bayZ(5)) + 0.04;
  for (let b = 0; b < BAYS; b++) { const r = []; for (let k = 0; k < ROWS.length; k++) r.push({ b, k, x: ROWS[k], z: bayZ(b), us: [], rsv: 0 }); S.cells.push(r); }
  const cellY = (c, tier) => gy + tier * (BOX_H + 0.02);
  function place(u, c) { u.x = c.x; u.z = c.z; face(u, 0); u.y = cellY(c, c.us.length); u.held = null; u.cell = c; c.us.push(u); stage(u, 'stack'); u.t = S.t; }
  const count = () => { let n = 0; for (const r of S.cells) for (const c of r) n += c.us.length; return n; };
  for (const r of S.cells) for (const c of r) {
    const n = 1 + (rnd() < 0.55 ? 1 : 0) + (rnd() < 0.18 ? 1 : 0);
    for (let k = 0; k < n; k++) place(makeUnit(rnd() < 0.55 ? '40' : '20'), c);
  }
  function freeCell(zone) {
    // המפרץ הנמוך ביותר באזור, עם מעט אקראיות; לא על מכולה שמישהו בדרך לקחת
    let best = null, bs = 1e9;
    for (let b = zone[0]; b <= zone[1]; b++) for (const c of S.cells[b]) {
      const h = c.us.length + c.rsv;
      if (h >= TIERS - 1 || c.lock) continue;
      const top = c.us[c.us.length - 1], sc = h + rnd() * 1.6 + (top && top.tq ? 2.5 : 0); // לא קוברים מכולה שירדה מהאונייה וממתינה ליציאה
      if (sc < bs) { bs = sc; best = c; }
    }
    return best;
  }
  // המכולה הבאה ליציאה: רק מראש ערימה (הקומה הראשונה נשארת), החדשה ביותר קודם — כך רואים את אותה מכולה ממשיכה בדרך
  function pickOut(dest, zone, maxZ = 1e9, big = null) {
    let best = null, bt = -1;
    for (let b = zone[0]; b <= zone[1]; b++) for (const c of S.cells[b]) {
      if (c.us.length < 2 || c.lock || c.rsv || c.z > maxZ) continue;
      const u = c.us[c.us.length - 1];
      if (u.busy || u.dest !== dest || (big !== null && (u.boxes[0].len > 9) !== big)) continue;
      if (S.t - u.t < 4 && S.t > 60) continue;
      const sc = u.t + (u.tq ? 1e5 : 0); // מה שירד מהאונייה — קודם
      if (sc > bt) { bt = sc; best = u; }
    }
    return best;
  }

  // ---------- מנוף ----------
  // a — לאורך (נסיעת המנוף), b — העגלה, y — ראש המכולה / תחתית התופסן. world(a,b) → x,z
  function makeCrane(o) {
    const c = {
      a: 0, b: 0, y: 0, va: 0, vb: 0, vy: 0, sa: 1.8, sb: 4.0, sy: 3.4, aa: 0.9, ab: 2.0, ay: 2.4,
      job: null, ph: 0, w: 0, cargo: null, travel: 14, h: 0, moves: 0, queue: [], manual: false, ...o,
    };
    c.x = 0; c.z = 0; c.world(c);
    S.cranes.push(c);
    return c;
  }
  function crane(c, dt) {
    if (c.manual) { hold(c); return; }
    let j = c.job;
    if (!j) {
      // בוחרים עבודה שאפשר לסיים עכשיו: גורר שכבר עומד במקום (מי שמחכה מאחוריו לא חוסם), או עבודה בלי גורר
      const k = c.queue.findIndex((q) => (q.tr ? !!(q.tr.stop && q.tr.stop.here) || (q.out && clearTo(q.tr, q.z)) : !q.can || q.can()));
      j = c.job = k >= 0 ? c.queue.splice(k, 1)[0] : null;
      c.ph = 0; c.w = 0;
      if (!j) { axis(c, 'y', c.travel, c.sy, c.ay, dt); if (c.queue.length) { const P = c.queue[0].from(); axis(c, 'a', P.a, c.sa, c.aa, dt); axis(c, 'b', P.b, c.sb, c.ab, dt); } /* כבר נוסע אל מי שבדרך */ else if (c.rest != null) axis(c, 'b', c.rest, c.sb, c.ab, dt); c.world(c); return; }
    }
    if (j.dead) { if (!c.cargo) { c.job = null; return; } }
    const P = c.ph < 4 ? j.from() : j.to();
    if (c.ph === 0 || c.ph === 4) { // למעלה, ואז אל מעל הנקודה
      const up = axis(c, 'y', Math.max(c.travel, (P.y || 0) + BOX_H + 1.5), c.sy, c.ay, dt);
      if (up || c.y > c.travel - 2.2) { const A = axis(c, 'a', P.a, c.sa, c.aa, dt), B = axis(c, 'b', P.b, c.sb, c.ab, dt); if (A && B && up) c.ph++; }
    } else if (c.ph === 1 || c.ph === 5) { // יורדים — רק כשהצד השני מוכן (גורר עומד מתחת); עד אז מחכים 5 מ' מעליו
      const top = P.y + BOX_H, ready = c.ph === 1 ? j.ready() : j.dropReady();
      axis(c, 'a', P.a, c.sa, c.aa, dt); axis(c, 'b', P.b, c.sb, c.ab, dt);
      if (axis(c, 'y', ready ? top : Math.min(c.travel, top + 5), c.sy, c.ay, dt) && ready) { c.ph++; c.w = 0; }
    } else if (c.ph === 2) { // נועלים
      c.w += dt;
      if (c.w > 0.8) { const u = j.take(); c.cargo = u; u.held = c; face(u, c.h); stage(u, c.kind); c.ph = 4; c.y = Math.max(c.y, u.y + BOX_H); }
    } else if (c.ph === 6) { // משחררים
      c.w += dt;
      if (c.w > 0.6) { const u = c.cargo; c.cargo = null; u.held = null; u.x = P.x ?? c.x; u.z = P.z ?? c.z; u.y = P.y; j.put(u); c.moves++; S.jobsDone++; c.job = null; c.ph = 0; }
    }
    hold(c);
  }
  // הגורר בדרך אל z בנתיב הפנימי, ואין לפניו אף אחד — אפשר להרים לו את המכולה עוד לפני שהגיע
  function clearTo(t, z) {
    if (!t.stop || Math.abs(t.x - LANE_IN) > 1.5 || t.z < z || t.z > z + 70) return false;
    for (const o of S.tractors) if (o !== t && Math.abs(o.x - LANE_IN) < 3 && o.z < t.z && o.z > z - 28) return false; // 28: הנגרר שלו, ומקום לקבינה שלי
    return true;
  }
  function hold(c) {
    c.world(c);
    const u = c.cargo;
    if (u) { u.x = c.x; u.z = c.z; u.y = c.y - BOX_H; u.h = c.h; }
  }

  // עגורני הרציף (המיקום מ-landmarks.js דרך PORT.cranes)
  const sts = [];
  function addSts(p) {
    const c = makeCrane({ kind: 'sts', k: p.k, z0: p.z, y0: p.y0, travel: p.y0 + 27, a: p.z, b: LANE_STOP + 3, y: p.y0 + 27, rest: LANE_STOP + 3, sb: 4.4, ab: 1.8, sy: 3.6, ay: 2.4, world(o) { o.x = o.b; o.z = o.a; } });
    sts.push(c);
    return c;
  }
  // מנופי החצר
  const rtg = RTG_ZONE.map((zone, k) => makeCrane({
    kind: 'rtg', k, zone, travel: gy + RTG.travel, a: bayZ(zone[0] + 1), b: RTG.cx, y: gy + RTG.travel, sa: 5, aa: 1.3, sb: 4.6, sy: 4.4, ay: 3,
    world(o) { o.x = o.b; o.z = o.a; },
  }));
  // עגורן הרכבת בנמל: b — לרוחב מהמסילה דרומה, a — לאורך (קבוע)
  const rail = opts.rail ? makeCrane({ kind: 'rail', k: 0, travel: opts.rail.y + 9.2, a: opts.rail.x, b: RAIL_BUF[0], y: opts.rail.y + 9.2, h: Math.PI / 2, sb: 2.4, world(o) { o.x = o.a; o.z = opts.rail.z + o.b; } }) : null;
  const railY = opts.rail ? groundAt(opts.rail.x, opts.rail.z + 9.7) + 0.06 : 0;
  if (rail) for (const lat of RAIL_BUF) for (let t = 0; t < 1; t++) { // ערימת הרכבת: עד 6 מכולות ליד העגורן
    const u = makeUnit('40'); u.x = opts.rail.x; u.z = opts.rail.z + lat; u.y = railY + t * (BOX_H + 0.02); u.h = Math.PI / 2; stage(u, 'railbuf'); S.buf.push(u); u.lat = lat;
  }

  // ---------- גוררים ----------
  const A = loopRoute(), B = opts.rail ? railRoute(opts.rail) : null;
  const Q0 = 12, sEndQ = (R) => nearS(R, LANE_PASS, 2770, 0, 220); // קטע הרציף — אותו s בשני המסלולים
  const quayEnd = sEndQ(A);
  // הקטע הפנימי (צפונה, מתחת למנופי החצר): s לפי המסלול
  const innerS = (R, z) => nearS(R, LANE_IN, z, R.L - 230, R.L);
  const railStop = B ? nearS(B, opts.rail.x - TRAILER_MID, opts.rail.z + RAIL_LANE, 200, B.L) : 0;
  const cross0 = B ? nearS(B, CROSS.x0 - 5, 3035.5, 300, 600) : 0, crossB0 = B ? nearS(B, CROSS.x1 + 5, 3031, 600, B.L) : 0;
  const mergeB = B ? nearS(B, 1215, 2799, 900, B.L) : 0; // קו ההמתנה של מי שחוזר מהרכבת
  for (let i = 0; i < NTRACT; i++) S.tractors.push({ i, R: A, s: 20 + i * 47, v: 0, lat: 0, cargo: null, stop: null, x: 0, z: 0, h: 0, th: 0, tx: 0, tz: 0, wait: 0, col: i % 3, far: false });
  const _p = { x: 0, z: 0, h: 0 };
  function pose(t) {
    at(t.R, t.s, _p);
    const rx = Math.cos(_p.h), rz = Math.sin(_p.h);
    t.x = _p.x + rx * t.lat; t.z = _p.z + rz * t.lat; t.h = _p.h;
    // הנגרר נגרר אחרי פין הגרירה (כיוון לפי הדרך שעבר הפין)
    if (!t.init) { t.init = true; t.th = t.h; }
    else {
      const mx = t.x - t.px, mz = t.z - t.pz, d = Math.hypot(mx, mz);
      if (d > 1e-5) { const mh = Math.atan2(mx, -mz); t.th += Math.sin(mh - t.th) * d / 9.4; }
    }
    t.px = t.x; t.pz = t.z;
    // הכיוונים וזנב הנגרר — פעם אחת בצעד (כל גורר בודק את כל האחרים)
    t.fx = Math.sin(t.h); t.fz = -Math.cos(t.h); t.sx = Math.sin(t.th); t.cx = Math.cos(t.th);
    t.ex = t.x - t.sx * 12.4; t.ez = t.z + t.cx * 12.4;
    const u = t.cargo;
    if (u) { u.x = t.x - t.sx * TRAILER_MID; u.z = t.z + t.cx * TRAILER_MID; u.y = t.gy + TRAILER_Y; u.h = t.th; }
  }
  // גובה הקרקע לאורך המסלול — טבלה כל 2 מ' (heightAt יקר לכל גורר בכל צעד)
  function roadY(R, s) {
    const Y = R.ys || (R.ys = new Float32Array(Math.ceil(R.L / 2) + 2).fill(NaN)), i = Math.max(0, Math.round(s / 2));
    if (Y[i] !== Y[i]) { at(R, i * 2, _p); Y[i] = groundAt(_p.x, _p.z); }
    return Y[i];
  }
  const smid = (t) => t.s - TRAILER_MID; // ה-s של מרכז הנגרר
  function setStop(t, s, kind, ref) { t.stop = { s: s + TRAILER_MID, kind, ref, here: false }; }
  const onQuay = (t) => t.s < quayEnd;
  function tractor(t, dt) {
    const inner = t.s > t.R.L - 225;
    let vmax = t.R === B && t.s > quayEnd && t.s < B.L - 240 ? 9 : 7.4;
    // פניות
    at(t.R, Math.min(t.R.L, t.s + 7), _p);
    const dh = Math.abs(Math.atan2(Math.sin(_p.h - t.h), Math.cos(_p.h - t.h)));
    if (dh > 0.12) vmax = 3.6;
    // מי שלפניי
    const fx = t.fx, fz = t.fz;
    let gap = 1e9;
    for (const o of S.tractors) {
      if (o === t || Math.abs(o.z - t.z) > 44 || Math.abs(o.x - t.x) > 44) continue;
      for (let q = 0; q < 2; q++) { // הקבינה, וזנב הנגרר
        const ox = q ? o.ex : o.x, oz = q ? o.ez : o.z;
        const dx = ox - t.x, dz = oz - t.z, al = dx * fx + dz * fz, la = Math.abs(-dx * fz + dz * fx);
        if (al > 0.5 && al < 30 && la < (o.merge && !t.merge ? 5.2 : onQuay(t) && t.lat < 0.2 && o.lat > 4 ? 1.5 : 2.6) + Math.max(0, dh) * 3) gap = Math.min(gap, al);
      }
    }
    const pl = opts.playerAt ? opts.playerAt() : null;
    if (pl) { const dx = pl.x - t.x, dz = pl.z - t.z, al = dx * fx + dz * fz, la = Math.abs(-dx * fz + dz * fx); if (al > -1 && al < 24 && la < 2.6) gap = Math.min(gap, al - 1.5); }
    if (gap < 24) vmax = Math.min(vmax, Math.max(0, (gap - 7.4) * 0.7));
    // חציית רחוב הרציף: עוצרים לפני השפה עד שהכביש פנוי
    if (B && t.R === B) for (let q = 0; q < 2; q++) {
      const d = (q ? crossB0 : cross0) - t.s;
      if (d > -1 && d < 26) { if (d > 0.6 || !opts.crossClear || opts.crossClear()) { if (d > 0.6 && opts.crossClear && !opts.crossClear()) vmax = Math.min(vmax, Math.max(0, (d - 0.5) * 0.6)); } else vmax = 0; }
    }
    // מיזוג לנתיב הפנימי: מי שחוזר מהרכבת נותן קדימות למי שמסתובב בלולאה הקצרה
    // (רק אחד מהם בפינה בכל רגע: מי שכבר בתוכה ממשיך)
    if (B) {
      if (t.R === B && t.s > mergeB - 20 && t.s < mergeB) { let busy = false; for (const o of S.tractors) if (o.R === A && o.s > quayEnd - 12 - o.v * 2.8 && o.s < quayEnd + 42) busy = true; /* o.v — מי שמתקרב מהר לא יספיק לעצור אם אצא עכשיו: שניהם היו ננעלים בפינה לתמיד */ if (busy) vmax = Math.min(vmax, Math.max(0, (mergeB - 0.6 - t.s) * 0.6)); }
      if (t.R === A && t.s > quayEnd - 14 && t.s < quayEnd + 0.5) { let busy = false; for (const o of S.tractors) if (o.R === B && o.s >= mergeB && o.s < mergeB + 44) busy = true; if (busy) vmax = Math.min(vmax, Math.max(0, (quayEnd - t.s) * 0.6)); }
    }
    let latT = 0;
    if (t.stop) {
      const d = t.stop.s - t.s;
      if (t.stop.kind === 'sts') latT = d < 26 && d > -0.5 ? LANE_PASS - LANE_STOP : 0;
      vmax = Math.min(vmax, Math.max(0, d * 0.55 + (d > 0.05 ? 0.12 : 0)));
      t.stop.here = d < 0.08 && t.v < 0.12;
    }
    // יוצאים מנתיב העצירה לנתיב העוקף: עומדים עד שיש חלון (מי שלידי או מתקרב — עובר קודם), ואז משתלבים בלי להתחרט;
    // מי שמאחור רואה את המשתלב כאילו הוא כבר בנתיב שלו
    if (t.merge && t.lat < 0.05) t.merge = false;
    if (!t.merge && t.lat > 4 && !(t.stop && t.stop.kind === 'sts')) {
      let free = true;
      for (const o of S.tractors) {
        if (o === t || !onQuay(o) || (o.lat > 4.5 && !o.merge)) continue;
        const back = t.z - o.z; // נוסעים דרומה: מי שמאחור — z קטן יותר
        if (o.stop && o.stop.kind === 'sts' && Math.abs(o.stop.s - t.s) < 3 && back > 6) continue; // נכנס לאותה עמדה, יעצור מאחוריי
        if (back > -14 && back < 10 + o.v * 4.2) { free = false; break; }
      }
      if (free) t.merge = true; else vmax = 0;
    }
    // הצידה (נוסעים דרומה: ימין = מערב = לכיוון המים)
    if (t.lat !== latT) { const st = Math.min(1.5, 0.25 + t.v * 0.28) * dt; if (t.v > 0.15) t.lat = Math.abs(latT - t.lat) <= st ? latT : t.lat + Math.sign(latT - t.lat) * st; }
    t.v += Math.max(-3.2 * dt, Math.min(1.1 * dt, vmax - t.v));
    if (t.v < 0) t.v = 0;
    t.s += t.v * dt;
    if (t.stop && t.s > t.stop.s) { t.s = t.stop.s; t.v = 0; }
    t.wait = t.v < 0.05 ? t.wait + dt : 0;
    // סוף הסיבוב: בוחרים את המסלול הבא לפי המטען (אותה נקודה בשני המסלולים)
    if (t.s >= t.R.L - 0.01) { t.s = 0; t.R = B && ((t.cargo && t.cargo.dest === 'rail' && t.cargo.out) || (!t.cargo && !t.toRail && backs() && !S.tractors.some((o) => o !== t && o.R === B && !o.cargo))) ? B : A; if (t.R === B) setStop(t, railStop - TRAILER_MID, 'rail', null); }
    t.gy = roadY(t.R, t.s) + 0.02;
    pose(t);
    void inner;
  }
  const freeTractor = (R0, s0, s1, test) => { let best = null, bs = -1; for (const t of S.tractors) if (t.R === R0 && !t.cargo && !t.stop && !t.defer && !t.toRail && t.s >= s0 && t.s < s1 && (!test || test(t)) && t.s > bs) { bs = t.s; best = t; } return best; };

  // ---------- שיבוץ ----------
  function trailerPoint(t) { return { x: t.x - Math.sin(t.th) * TRAILER_MID, z: t.z + Math.cos(t.th) * TRAILER_MID, y: (t.gy || 0) + TRAILER_Y }; }
  function put2tractor(t, out) { return (u) => { face(u, t.th); t.cargo = u; t.stop = null; u.out = out; stage(u, 'tractor'); pose(t); }; }
  function shipPoint(sl) { // מקום על הסיפון → עולם
    const sh = S.ship.sh, c = Math.cos(sh.h), s = Math.sin(sh.h);
    return { x: sh.x + sl.x * c - sl.z * s, z: sh.z + sl.x * s + sl.z * c, y: (sh.oy || 0) + sl.y };
  }
  function dispatchSts() {
    if (!S.ship || !S.ship.docked) return;
    const load = S.loads.get(S.ship.sh);
    if (!load) return;
    for (const c of sts) {
      if (c.job || c.queue.length || (c.manual && !c.open)) continue; // open — השחקן מפעיל אותו (shift.js) ומקבל את אותן עבודות
      let i = -1;
      for (let k = 0; k < load.length; k++) { if (!load[k] || load[k].busy) continue; const p = shipPoint(load[k].stow); if (Math.abs(p.z - c.z0) < 4 && (i < 0 || p.x > shipPoint(load[i].stow).x)) i = k; }
      if (i < 0) continue;
      const u = load[i];
      u.busy = true;
      const j = { u, t: null };
      j.from = () => { const p = shipPoint(u.stow); return { a: p.z, b: p.x, y: p.y }; };
      j.ready = () => true;
      j.take = () => { load[i] = null; u.stow = null; u.sh = null; return u; }; // (sh — רק על הסיפון: לפיו מציירים)
      j.to = () => (j.t && j.t.stop && j.t.stop.here ? (() => { const p = trailerPoint(j.t); return { a: p.z, b: p.x, y: p.y }; })() : { a: c.z0, b: LANE_STOP, y: c.y0 + TRAILER_Y });
      j.dropReady = () => !!(j.t && j.t.stop && j.t.stop.here);
      j.put = (q) => { q.busy = false; S.stats.sts++; put2tractor(j.t, false)(q); assignIn(j.t); };
      j.call = () => { if (!j.t) { const s1 = nearS(A, LANE_PASS, c.z0, 0, 220) + TRAILER_MID - 20; j.t = freeTractor(A, 0, s1) || freeTractor(A, A.L - 60, A.L); if (j.t) { j.t.want = c; setStop(j.t, nearS(A, LANE_PASS, c.z0, 0, 220), 'sts', c); if (j.t.s > A.L - 61) { j.t.defer = j.t.stop; j.t.stop = null; } } } };
      c.job = j; c.ph = 0;
    }
    for (const c of sts) if (c.job && c.job.call && !c.job.t) c.job.call();
    for (const t of S.tractors) if (t.defer && t.s < 60) { t.stop = t.defer; t.defer = null; }
  }
  const _bl = [];
  function byLoad() { // מנופי החצר, הפנוי קודם
    _bl.length = 0; for (const c of rtg) _bl.push(c);
    return _bl.sort((p, q) => p.queue.length + (p.job ? 1 : 0) - q.queue.length - (q.job ? 1 : 0) || p.k - q.k);
  }
  // גורר עם מכולה מהאונייה → מנוף חצר ומקום בערימה
  function assignIn(t) {
    let cr = null, cell = null;
    for (const c of byLoad()) { if (c.manual && !c.open) continue; cell = freeCell(c.zone); if (cell) { cr = c; break; } }
    if (!cell) { t.retry = true; return; }
    t.retry = false;
    cell.rsv++;
    setStop(t, innerS(t.R, cell.z), 'rtg', cr);
    const u = t.cargo, y = () => cellY(cell, cell.us.length);
    cr.queue.push({
      u, tr: t, from: () => { const p = t.stop && t.stop.here ? trailerPoint(t) : { x: LANE_IN, z: cell.z, y: gy + TRAILER_Y }; return { a: p.z, b: p.x, y: p.y }; },
      ready: () => !!(t.stop && t.stop.here), take: () => { t.cargo = null; t.stop = null; return u; },
      to: () => ({ a: cell.z, b: cell.x, y: y(), x: cell.x, z: cell.z }), dropReady: () => true,
      put: (q) => { cell.rsv--; place(q, cell); S.stats.stackIn++; },
    });
  }
  // מהערימה לגורר ריק שנכנס לנתיב הפנימי → הרכבת
  function dispatchRail() {
    if (!rail) return;
    let onway = 0;
    for (const t of S.tractors) if ((t.cargo && t.cargo.out) || t.toRail) onway++;
    const busy = sts.some((c) => c.cargo) || S.tractors.some((t) => t.cargo && !t.cargo.out); // פורקים אונייה — המכולות שלה קודם
    if (onway + S.buf.length >= 7 || onway >= (busy ? 2 : 3)) return;
    for (const cr of rtg) {
      if (cr.queue.length > 1 || (cr.manual && !cr.open)) continue;
      const t = freeTractor(A, quayEnd + 4, A.L - 30) || freeTractor(B, B.L - 260, B.L - 30);
      if (!t) return;
      const at0 = t.s > t.R.L - 215 ? t.z - 16 : 1e9;
      const u = pickOut('rail', cr.zone, at0);
      if (!u || (!u.tq && onway + S.buf.length >= 3)) continue; // המקום ברכבת נשמר קודם למה שירד מהאונייה
      const cell = u.cell;
      u.busy = true; cell.lock = true; t.toRail = true;
      setStop(t, innerS(t.R, cell.z), 'rtg', cr);
      const put = put2tractor(t, true);
      cr.queue.push({
        u, tr: t, out: true, z: cell.z, from: () => ({ a: cell.z, b: cell.x, y: u.y }), ready: () => true,
        take: () => { cell.us.pop(); cell.lock = false; u.cell = null; return u; },
        to: () => { const p = t.stop && t.stop.here ? trailerPoint(t) : { x: LANE_IN, z: cell.z, y: gy + TRAILER_Y }; return { a: p.z, b: p.x, y: p.y }; },
        dropReady: () => !!(t.stop && t.stop.here), put: (q) => { q.busy = false; t.toRail = false; S.stats.stackOut++; put(q); },
      });
      return;
    }
  }
  // משאית כביש שעומדת בנתיב היציאה (road.js): מקבלת מכולת 20 אחת. truck: { x, z, h, y, ready(), got(u) }
  function requestRoad(kind = '20', maxZ = 1e9) { // בוחרים מראש את המפרץ שבו המשאית תעצור → { z, load(truck) }
    for (const cr of byLoad()) {
      if (cr.manual && !cr.open) continue;
      const src = pickOut('road', cr.zone, maxZ, kind === '40') || (kind === '40' ? pickOut('rail', cr.zone, maxZ, true) : null); // אין 40 לכביש — גם אחת שממתינה לרכבת
      if (!src) continue;
      const cell = src.cell;
      cell.lock = true; src.busy = true;
      const one = src.boxes.length < 2, bi = one ? 0 : src.boxes[0].oz > 0 ? 0 : 1; // המכולה הדרומית קודם
      const z = cell.z + src.boxes[bi].oz;
      return {
        z, num: src.boxes[bi].num,
        cancel() { cell.lock = false; src.busy = false; },
        load(truck) {
          cr.queue.push({
            u: src, can: () => truck.ready(), from: () => ({ a: z, b: cell.x, y: src.y }), ready: () => true, // מרימים רק כשהמשאית כבר במקום
            take: () => {
              let u;
              if (one) { cell.us.pop(); u = src; u.cell = null; const b = u.boxes[0]; u.z = cell.z + b.oz; b.oz = 0; } else { u = split(src, bi); src.busy = false; }
              cell.lock = false;
              return u;
            },
            to: () => ({ a: truck.z, b: truck.x, y: truck.y, x: truck.x, z: truck.z }), dropReady: () => truck.ready(),
            put: (q) => { q.busy = false; stage(q, 'truck'); S.stats.road++; S.stats.stackOut++; truck.got(q); },
          });
        },
      };
    }
    return null;
  }
  /** משאית שחזרה עם מכולה (מאזור התובלה): מנוף החצר מוריד אותה לערימה, במפרץ הראשון שעל הדרך. → { z — איפה לעצור, run(u, truck), cancel() } | null */
  function returnRoad() {
    const cr = rtg[2]; if (cr.manual && !cr.open) return null; const cell = freeCell(cr.zone); if (!cell) return null; cell.rsv++;
    return {
      z: cell.z, cancel() { cell.rsv--; },
      run(u, truck) { cr.queue.push({ u, can: () => truck.ready(), from: () => ({ a: truck.z, b: truck.x, y: truck.y }), ready: () => truck.ready(), take: () => { truck.gone(); return u; }, to: () => ({ a: cell.z, b: cell.x, y: cellY(cell, cell.us.length), x: cell.x, z: cell.z }), dropReady: () => true, put: (q) => { cell.rsv--; q.busy = false; q.truck = null; q.dest = q.boxes[0].len > 9 ? 'rail' : 'road'; place(q, cell); S.stats.back = (S.stats.back || 0) + 1; } }); },
    };
  }
  /** רחוק מהשחקן: אותו דבר, בלי מנוף */
  function returnNow(u) { const c = freeCell(RTG_ZONE[2]) || freeCell(RTG_ZONE[1]); if (!c) { kill(u); return; } u.busy = false; u.truck = null; u.dest = u.boxes[0].len > 9 ? 'rail' : 'road'; place(u, c); S.stats.back = (S.stats.back || 0) + 1; }
  // רחוק מהשחקן: מכולת 20 מראש ערימה, בלי מנוף (או חדשה, כשהערימה נמוכה)
  function takeNow(kind = '20') {
    let u = null;
    for (const cr of rtg) { if (cr.manual) continue; const src = pickOut('road', cr.zone, 1e9, kind === '40'); if (!src) continue; if (src.boxes.length < 2) { src.cell.us.pop(); src.cell = null; src.boxes[0].oz = 0; u = src; } else u = split(src, 0); break; }
    if (!u) { u = makeUnit(kind); u.boxes.length = 1; u.boxes[0].oz = 0; }
    u.busy = true; stage(u, 'truck'); S.stats.road++;
    return u;
  }
  // מכולות שחזרו ברכבת משדה התעופה (back): גורר שמתרוקן ליד המסילה, או אחד שבא ריק, לוקח אותן לערימה
  const backs = () => S.wagons.some((u) => u && u.back) && !!train && train.at;
  // הרכבת: גורר → ערימת הרכבת או ישר לקרון; ערימה → קרון. train: { ready(i) — הקרון i מתחת לעגורן, y — ראש הקרון }
  let train = null;
  const wagonPending = new Set();
  function dispatchTrain() {
    if (!rail || rail.job || rail.queue.length || rail.manual) return;
    const te = S.tractors.find((t) => t.stop && t.stop.kind === 'rail' && t.stop.here && !t.cargo);
    if (te) {
      const k = train && train.at ? S.wagons.findIndex((u) => u && u.back) : -1; if (k < 0) { te.stop = null; return; }
      const u = S.wagons[k]; wagonPending.add(k); train.want = k;
      rail.queue.push({ u, from: () => ({ a: opts.rail.x, b: 0, y: train.y }), ready: () => train.ready(k), take: () => { S.wagons[k] = null; wagonPending.delete(k); u.wagon = 0; u.back = false; u.dest = 'road'; return u; }, to: () => { const p = trailerPoint(te); return { a: p.x, b: p.z - opts.rail.z, y: p.y }; }, dropReady: () => true, put: (q) => { S.stats.railBack = (S.stats.railBack || 0) + 1; put2tractor(te, false)(q); assignIn(te); } });
      return;
    }
    const tr = S.tractors.find((t) => t.stop && t.stop.kind === 'rail' && t.stop.here && t.cargo);
    const i = train && train.at ? S.wagons.findIndex((w, k) => !w && !wagonPending.has(k)) : -1;
    const toWagon = (u, take, from, ready) => {
      wagonPending.add(i); train.want = i;
      rail.queue.push({ u, from, ready, take, to: () => ({ a: opts.rail.x, b: 0, y: train.y }), dropReady: () => train.ready(i), put: (q) => { S.wagons[i] = q; wagonPending.delete(i); q.busy = false; S.stats.railOut++; stage(q, 'train'); } });
    };
    const trFrom = () => { const p = trailerPoint(tr); return { a: p.x, b: p.z - opts.rail.z, y: p.y }; };
    const trTake = () => { const u = tr.cargo; tr.cargo = null; if (!backs()) tr.stop = null; return u; };
    if (i >= 0 && tr) { toWagon(tr.cargo, trTake, trFrom, () => true); return; }
    if (i >= 0 && S.buf.length) {
      let u = null;
      for (const q of S.buf) { const top = !S.buf.some((o) => o !== q && o.lat === q.lat && o.y > q.y + 1); if (top && (!u || (q.tq || 0) > (u.tq || 0))) u = q; }
      toWagon(u, () => { S.buf.splice(S.buf.indexOf(u), 1); return u; }, () => ({ a: u.x, b: u.z - opts.rail.z, y: u.y }), () => true);
      return;
    }
    if (tr && S.buf.length < 6) {
      const lat = S.buf.filter((u) => u.lat === RAIL_BUF[0]).length <= S.buf.filter((u) => u.lat === RAIL_BUF[1]).length ? RAIL_BUF[0] : RAIL_BUF[1];
      const n = S.buf.filter((u) => u.lat === lat).length;
      rail.queue.push({ u: tr.cargo, from: trFrom, ready: () => true, take: trTake, to: () => ({ a: opts.rail.x, b: lat, y: railY + n * (BOX_H + 0.02) }), dropReady: () => true, put: (q) => { q.lat = lat; S.buf.push(q); S.stats.railIn++; stage(q, 'railbuf'); } });
    }
  }

  // ---------- אוניות: מטען חדש כשהאונייה בים ----------
  function shipLoads(fleet) {
    for (const sh of fleet) {
      const stows = sh.obj && sh.obj.userData && sh.obj.userData.liveSlots;
      if (!stows) continue;
      let L = S.loads.get(sh);
      const away = (sh.phases && sh.phases[sh.ph] && sh.phases[sh.ph].kind === 'away') || sh.x < -800; // רחוק בים
      if (!L || (away && !L.fresh)) {
        if (L) for (const u of L) if (u) kill(u);
        L = stows.map((sl, i) => { const u = makeUnit(i % 2 ? '20' : '40'); u.stow = sl; u.sh = sh; stage(u, 'ship'); return u; });
        L.fresh = true;
        S.loads.set(sh, L);
      } else if (!away) L.fresh = false;
    }
  }
  function setShip(ps) {
    const was = S.ship;
    S.ship = ps && ps.sh ? ps : null;
    if (was && (!S.ship || !S.ship.docked)) for (const c of sts) if (c.job && !c.cargo && (!c.manual || c.open)) { // האונייה עוזבת: מבטלים מה שעוד לא הורם
      const j = c.job; j.u.busy = false; if (j.t) { j.t.stop = null; j.t.defer = null; } c.job = null;
    }
  }

  let slow = 0;
  function step(dt) {
    S.t += dt;
    slow -= dt;
    if (slow <= 0) { slow = 0.25; dispatchSts(); dispatchRail(); dispatchTrain(); for (const t of S.tractors) if (t.retry && t.cargo && !t.stop) assignIn(t); }
    for (const t of S.tractors) tractor(t, dt);
    for (const c of S.cranes) crane(c, dt);
    // חלקי המנופים שלא מתנגשים: שני מנופי החצר לא עוברים זה את זה (אזורים נפרדים, מרווח של מפרץ)
  }
  for (const t of S.tractors) { t.gy = gy; pose(t); }
  return {
    S, step, addSts, sts, rtg, rail, setShip, shipLoads, requestRoad, returnRoad, returnNow, takeNow, count, kill, stage, makeUnit, shipPoint, place, freeCell, cellY, face,
    setTrain(t) { train = t; }, train: () => train, routes: { A, B }, wagonPending, gy, railY, onQuay,
    find: (num) => { for (const u of S.units) for (const b of u.boxes) if (b.num === num) return { b, u }; return null; },
  };
}
