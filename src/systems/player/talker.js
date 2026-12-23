// תנועות הידיים של מי שמדבר (יוסף ודמויות הסיפור). "משפט" = תנועה אחת ברורה: כף פתוחה, מכה קטנה להדגשה, ספירה על
// האצבעות, הצבעה, יד על הלב, פריסת ידיים, אצבעות אוספות. לכל דמות סגנון (גודל, קצב, אילו תנועות).
// היד נעה בקפיץ אל המטרה, הכף והאצבעות מקבלות כיוון ברור, וההדגשות נופלות על ההברות המודגשות של השורה (speech.js).
// גבולות: היד אף פעם לא נכנסת לגוף או לשולחן. דטרמיניסטי מהזרע, בלי הקצאות בכל צעד.
import { KL, KR, putHand, aimHand, fingers } from './animator.js';
import { rng32 } from './motion.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));

// amp — גודל · rate — הדגשות בשנייה · dur — אורך תנועה [מינ', מקס'] · pause — סיכוי להפוגה · one — יד אחת בלבד
// stiff — מהירות היד · crisp — חדות ההדגשה · y/z — הזזת הגובה/העומק · chest/lean — חזה/הטיה · nod — הנהונים · pocket — יד שמאל נחה
// kinds — משקלי התנועות: open כף פתוחה, beat הדגשה, pinch אצבעות אוספות, count ספירה, point הצבעה, heart יד על הלב, spread פריסת ידיים, frame שתי ידיים "מחזיקות" רעיון
export const STYLES = {
  calm: { amp: 0.6, rate: 1.2, dur: [2.0, 3.4], pause: 0.2, one: null, stiff: 6.5, crisp: 2, y: 0, z: 0, chest: 0, nod: 0.7, pocket: false, bob: 0, lean: 0, kinds: { open: 4, beat: 3, frame: 2, heart: 1, point: 1, count: 1, spread: 1 } },
  storyteller: { amp: 0.8, rate: 0.95, dur: [2.6, 4.2], pause: 0.15, one: null, stiff: 5, crisp: 1.5, y: 0.02, z: 0, chest: 0, nod: 0.8, pocket: false, bob: 0, lean: 0.02, kinds: { open: 4, beat: 1, frame: 3, heart: 2, point: 2, count: 2, spread: 3 } },
  lively: { amp: 0.85, rate: 1.9, dur: [1.4, 2.5], pause: 0.08, one: null, stiff: 8.5, crisp: 2.2, y: 0.03, z: 0, chest: 0, nod: 1.0, pocket: false, bob: 0, lean: 0.02, kinds: { open: 3, beat: 3, frame: 3, heart: 1, point: 3, count: 2, spread: 3 } },
  bouncy: { amp: 0.8, rate: 2.1, dur: [1.3, 2.3], pause: 0.1, one: null, stiff: 9, crisp: 1.8, y: 0.03, z: 0, chest: -0.01, nod: 1.1, pocket: false, bob: 1, lean: 0, kinds: { open: 4, beat: 2, frame: 2, heart: 2, point: 2, count: 1, spread: 3 } },
  eager: { amp: 0.75, rate: 1.8, dur: [1.4, 2.4], pause: 0.08, one: null, stiff: 8.5, crisp: 2, y: 0.02, z: -0.02, chest: 0.01, nod: 1.0, pocket: false, bob: 0.4, lean: 0.05, kinds: { open: 3, beat: 2, frame: 3, heart: 1, point: 3, count: 2, spread: 2 } },
  precise: { amp: 0.45, rate: 1.5, dur: [1.8, 3.0], pause: 0.2, one: 'R', stiff: 9, crisp: 3, y: 0.03, z: 0, chest: 0, nod: 0.5, pocket: false, bob: 0, lean: 0.01, kinds: { pinch: 5, beat: 2, open: 1, point: 1, count: 2 } },
  smooth: { amp: 0.65, rate: 1.0, dur: [2.2, 3.8], pause: 0.18, one: 'R', stiff: 5, crisp: 1.4, y: 0, z: 0, chest: -0.01, nod: 0.6, pocket: true, bob: 0, lean: -0.01, kinds: { open: 5, pinch: 2, heart: 1, point: 1, beat: 1 } },
  firm: { amp: 0.6, rate: 1.6, dur: [1.6, 2.7], pause: 0.18, one: null, stiff: 11, crisp: 4, y: -0.02, z: 0, chest: 0, nod: 1.2, pocket: false, bob: 0, lean: 0.02, kinds: { beat: 5, point: 2, frame: 2, open: 1, count: 1 } },
  grand: { amp: 1.0, rate: 1.0, dur: [2.4, 4.0], pause: 0.1, one: null, stiff: 5.5, crisp: 1.6, y: 0.04, z: 0, chest: -0.05, nod: 0.8, pocket: false, bob: 0, lean: 0, kinds: { spread: 5, open: 3, heart: 2, frame: 2, point: 1, count: 1, beat: 1 } },
};
const TWO = { frame: 1, spread: 1, count: 1 };

export function createTalker({ seed = 1, energy = 0.5, style = 'calm', posture = 0, belly = 0 } = {}) {
  const S = STYLES[style] || STYLES.calm;
  const rnd = rng32((seed | 0) * 7919 + 17);
  const rand = (a, b) => a + (b - a) * rnd();
  const kinds = Object.keys(S.kinds); let tot = 0; for (const k of kinds) tot += S.kinds[k];
  const ph = { kind: null, hand: 0, dur: 1, tt: 0, a: 0.5, b: 0.5, n: 0 };
  let lastHand = 1, lastKind = null, beatPh = rnd(), t = rand(0, 90), bt = 0;
  // לכל יד: מקום+מהירות (קפיץ), כיוון אצבעות, כיוון כף, אצבעות, השתתפות
  const mkH = (K) => ({ K, sx: K.sx, x: 0.22 * K.sx, y: 0.92, z: -0.1, vx: 0, vy: 0, vz: 0, fx: 0, fy: -1, fz: -0.3, nx: -K.sx, ny: 0, nz: 0, c: 0.36, th: 0.3, p: 0, act: 0, tx: 0, ty: 0, tz: 0, tfx: 0, tfy: 0, tfz: 0, tnx: 0, tny: 0, tnz: 0, tc: 0, tth: 0, tp: 0 });
  const H = [mkH(KL), mkH(KR)];
  const mo = rand(0, TAU);

  function next() {
    ph.tt = 0;
    if (lastKind && rnd() < S.pause * (1 - 0.4 * energy)) { ph.kind = null; ph.hand = 0; ph.dur = rand(0.7, 1.4); lastKind = null; return; }
    let kd = null;
    for (let tr = 0; tr < 3; tr++) { let r = rnd() * tot; for (const k of kinds) { r -= S.kinds[k]; if (r <= 0) { kd = k; break; } } kd = kd || kinds[0]; if (kd !== lastKind) break; }
    lastKind = ph.kind = kd;
    if (S.one && kd !== 'count') ph.hand = S.one === 'R' ? 1 : -1;
    else if (TWO[kd]) ph.hand = 2;
    else if (kd === 'heart') ph.hand = 1;
    else { lastHand = rnd() < 0.62 ? 1 : -1; ph.hand = lastHand; }
    ph.dur = rand(S.dur[0], S.dur[1]) * (1 - 0.2 * energy) * (kd === 'count' ? 1.25 : 1);
    ph.a = rnd(); ph.b = rnd(); ph.n = 0;
  }
  next();

  function set(h, x, y, z, fx, fy, fz, nx, ny, nz, c, th, p) {
    h.tx = x * h.sx; h.ty = y; h.tz = z; h.tfx = fx * h.sx; h.tfy = fy; h.tfz = fz; h.tnx = nx * h.sx; h.tny = ny; h.tnz = nz; h.tc = c; h.tth = th; h.tp = p;
  }
  // המטרה של היד (x, וכיוונים — "החוצה" חיובי לשתי הידיים)
  function target(h, wSit, beat, car) {
    const A = S.amp, g = ease(smooth(0, 0.7, ph.tt / ph.dur)), a = ph.a, b = ph.b;
    const y0 = lerp(1.1 + S.y, 0.93 + S.y * 0.3, wSit), z0 = lerp(-0.33 + S.z, -0.4, wSit), d = beat * (0.03 + 0.03 * A);
    const main = h.sx > 0 || ph.hand !== 2;
    switch (ph.kind) {
      case 'open': // כף פתוחה כלפי מעלה, נפתחת החוצה — "בבקשה, תראה"
        set(h, 0.2 + (0.05 + 0.1 * a) * A * g, y0 - 0.02 + 0.06 * b * A + 0.03 * g - d, z0 - 0.05 * g, 0.28 + 0.35 * g, 0.12, -0.9, -0.12 + 0.1 * g, 0.98, -0.1, 0.16, 0.05, 0); break;
      case 'beat': // כף ישרה, האגודל למעלה — מכה קטנה בכל הדגשה
        set(h, 0.17 + 0.04 * a, y0 + 0.07 + 0.05 * b - d * 1.9, z0 - 0.03 - d * 0.5, -0.12, 0.18 - beat * 0.35, -0.95, -1, 0.1, 0.05, 0.2, 0.15, 0); break;
      case 'pinch': // אגודל ואצבע מורה יחד — דיוק
        set(h, 0.17 + 0.04 * a, y0 + 0.13 + 0.04 * b - d * 1.2, z0 - 0.02, -0.25, 0.45 - beat * 0.3, -0.85, -0.75, -0.35, -0.3, 0.62, 0.95, 0.25); break;
      case 'point': // אצבע מורה — הצידה־קדימה, אל משהו שם
        set(h, 0.22 + 0.2 * a * A, y0 + 0.16 + 0.06 * b, z0 - 0.1 * (0.5 + A * 0.5), 0.1 + 0.55 * a, 0.12 + 0.12 * b - beat * 0.12, -0.92, -0.75, -0.6, 0, 0.95, 0.6, 1); break;
      case 'heart': // יד ימין על הלב
        set(h, -0.055, lerp(1.27, 1.05, wSit) - beat * 0.008, lerp(-0.165, -0.15, wSit) - 0.07 * belly, -0.86, 0.42, 0.05, -0.1, 0.05, 1, 0.12, 0.2, 0); break;
      case 'spread': // שתי ידיים נפתחות לצדדים, כפות למעלה
        set(h, 0.18 + (0.16 + 0.1 * a) * A * g, y0 - 0.03 + 0.08 * g * A - d, z0 + 0.04 * g, 0.3 + 0.4 * g, 0.18, -0.8, -0.25, 0.93, -0.2, 0.1, 0.02, 0); break;
      case 'frame': // שתי הידיים מחזיקות "כדור" — הרעיון; נעות יחד
        set(h, 0.145 + 0.035 * Math.sin(ph.tt * 1.7) * A, y0 + 0.06 + 0.04 * b - d * 1.3, z0 - 0.02, -0.15, 0.3 - 0.25 * beat, -0.92, -0.95, 0.1, -0.05, 0.3, 0.1, 0); break;
      case 'count': // האצבע של ימין סופרת על אצבעות שמאל
        if (h.sx < 0) set(h, 0.07, y0 + 0.02, z0 + 0.0, -0.42, 0.12, -0.9, -0.1, 0.95, 0.2, 0.12, 0.1, 0);
        else set(h, 0.085 - 0.012 * Math.min(4, ph.n), y0 + 0.13 + 0.05 * (1 - beat) , z0 - 0.015 - 0.012 * Math.min(4, ph.n), -0.62, -0.62, -0.48, -0.4, -0.35, 0.85, 0.85, 0.6, 1);
        break;
      default:
        rest(h, wSit, car); return;
    }
    if (main && ph.hand !== 2 && ph.hand !== h.sx) { rest(h, wSit, car); return; }
    // גבולות: לא בתוך הגוף (מול החזה — רחוק מספיק קדימה), ולא דרך השולחן / הירכיים
    if (ph.kind !== 'heart') {
      const ax = Math.abs(h.tx), inn = 1 - smooth(0.2, 0.3, ax);
      h.tz = Math.min(h.tz, lerp(0.1, -0.235 - 0.07 * belly, inn)) - 0.05 * posture * (1 - wSit);
      if (wSit > 0.01) h.ty = Math.max(h.ty, lerp(-1, car ? 0.7 : h.tz < -0.28 ? 0.85 : 0, wSit));
    }
  }
  function rest(h, wSit, car) {
    // נחה: בעמידה — תלויה; בישיבה — על השולחן / הירך
    const x = lerp(0.215, car ? 0.13 : 0.19, wSit), y = lerp(0.93, car ? 0.6 : 0.79, wSit), z = lerp(-0.08, car ? -0.24 : -0.45, wSit);
    set(h, x, y, z, lerp(0.05, -0.15, wSit), lerp(-0.95, car ? -0.35 : 0, wSit), lerp(-0.3, -0.95, wSit), lerp(-0.9, 0, wSit), lerp(0, -1, wSit), lerp(0.4, 0, wSit), 0.32, 0.25, 0);
  }

  return {
    S, act: (i) => H[i].act, beat: () => bt, kind: () => ph.kind,
    // force — לבדיקות וצילומים: תנועה מסוימת
    force(kind, a = 0.6, b = 0.5) { ph.kind = kind; ph.tt = 0; ph.dur = 4; ph.a = a; ph.b = b; ph.n = 1; ph.hand = TWO[kind] ? 2 : 1; lastKind = kind; },
    // on — מדברים עכשיו · stress — הדגשה מהשורה (0..1) · pause — הפסקה בדיבור
    update(dt, on, wSit, car, stress, pause) {
      t += dt;
      beatPh += S.rate * (0.8 + 0.4 * energy) * dt * (1 + 0.12 * Math.sin(t * 0.7 + mo));
      if (beatPh >= 1) beatPh -= 1;
      // הדגשה: מהשורה אם יש, אחרת קצב פנימי
      const s = Math.sin(TAU * beatPh), own = Math.pow(s > 0 ? s : 0, S.crisp);
      const want = stress === undefined ? own : Math.max(stress * stress, own * 0.3);
      const b0 = bt;
      bt += (want - bt) * (1 - Math.exp(-dt * (want > bt ? 22 : 9)));
      if (bt > 0.5 && b0 <= 0.5) ph.n++;
      if (on) { ph.tt += dt; if (ph.tt >= ph.dur || (pause && ph.tt > ph.dur * 0.6)) next(); } else if (ph.kind) { ph.kind = null; ph.hand = 0; ph.tt = 0; ph.dur = 0.2; }
      const w = S.stiff * (0.8 + 0.4 * energy), h = Math.min(dt, 0.04), kr = 1 - Math.exp(-dt * w * 1.1);
      for (let i = 0; i < 2; i++) {
        const o = H[i];
        let use = ph.hand === 2 || ph.hand === o.sx ? 1 : 0;
        if (S.pocket && i === 0 && ph.kind !== 'count') use = 0;
        if (use) target(o, wSit, bt, car); else rest(o, wSit, car);
        o.act += (use - o.act) * (1 - Math.exp(-dt * (use ? 5.5 : 3.6)));
        o.vx += (w * w * (o.tx - o.x) - 2 * w * o.vx) * h; o.x += o.vx * h;
        o.vy += (w * w * (o.ty - o.y) - 2 * w * o.vy) * h; o.y += o.vy * h;
        o.vz += (w * w * (o.tz - o.z) - 2 * w * o.vz) * h; o.z += o.vz * h;
        o.fx += (o.tfx - o.fx) * kr; o.fy += (o.tfy - o.fy) * kr; o.fz += (o.tfz - o.fz) * kr;
        o.nx += (o.tnx - o.nx) * kr; o.ny += (o.tny - o.ny) * kr; o.nz += (o.tnz - o.nz) * kr;
        o.c += (o.tc - o.c) * kr; o.th += (o.tth - o.th) * kr; o.p += (o.tp - o.p) * kr;
      }
    },
    // k — משקל הדיבור · wSit — ישיבה · freeL/freeR — האם היד פנויה (לא מחזיקה חפץ / הגה)
    apply(p, k, wSit, freeL = 1, freeR = 1) {
      if (k <= 0.001) return;
      for (let i = 0; i < 2; i++) {
        const o = H[i], fr = i ? freeR : freeL;
        const g = k * fr * (clamp(o.act * 1.35, 0, 1) * (1 - wSit) + wSit);
        if (g <= 0.001) continue;
        putHand(p, o.K, g, o.x + p.hx * 0.6, o.y + (p.hy - lerp(0.935, 0.495, wSit)) * 0.8, o.z, o.sx * 0.1);
        aimHand(p, o.K, g, o.fx, o.fy, o.fz, o.nx, o.ny, o.nz);
        fingers(p, o.K, g, o.c, o.th, o.p);
      }
      if (S.pocket && freeL) { // יד שמאל נחה ליד הכיס
        const g = k * (1 - wSit) * (1 - clamp(H[0].act, 0, 1));
        putHand(p, KL, g, -0.222, 0.9 + p.hy - 0.935, -0.045, -0.45); aimHand(p, KL, g, 0.12, -0.96, -0.25, 1, 0.05, 0.25); fingers(p, KL, g, 0.5, 0.05, 0);
      }
      // ראש וגוף: הנהון קטן בהדגשה, הטיה איטית, הכתפיים אל היד שמדברת
      const nod = bt * 0.055 * S.nod * (0.7 + 0.5 * energy) * k;
      p.hdp += nod; p.np += nod * 0.3;
      p.hdr += k * 0.04 * Math.sin(t * 0.55 + mo);
      p.cy += k * 0.07 * (H[1].act * freeR - H[0].act * freeL) * (1 - wSit * 0.5);
      p.cp += k * (S.chest + S.lean) * (1 - wSit) + k * bt * 0.012;
      p.hdp -= k * S.chest * 0.6 * (1 - wSit);
      if (S.bob > 0) p.hy -= 0.007 * S.bob * k * bt;
      p.brw = lerp(p.brw, clamp(bt * 0.55 + 0.1 * Math.sin(t * 0.9 + mo), -1, 1), k);
    },
  };
}
