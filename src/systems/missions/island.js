// אי הדקל בעבודות ובפעילויות: כתובות הווילות (משלוחים ומונית), אורך נסיעה אמיתי על הכביש, קפיצת הפעלולים ברחבה
// המערבית ומסלול "סיבוב האי" (נגד השעון). קוד טהור (בלי three ובלי DOM) — הכול נגזר מ-shared/palm.js.
import { PALM, PALM_RAMP, palmXZ, palmDist, palmPlan, palmHeading, FRONDS } from '../../shared/palm.js';

const DEG = Math.PI / 180;
const r1 = (v) => Math.round(v * 10) / 10;

/** ערבוב מספר שלם ל-0..1 — כדי לבחור יעדים באי בלי לצרוך אקראיות מהזרם של המשימות (דטרמיניזם) */
export const hash01 = (n) => { let x = Math.imul((n | 0) ^ 0x5bd1e995, 0x2c9277b5); x ^= x >>> 15; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15; return (x >>> 0) / 4294967296; };

export const onIsland = (p) => !!p && palmDist(p.x, p.z) > 0;

const polyLen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
/** אורך הנסיעה על הכביש (אל האי מגיעים רק בגשר — קו אווירי מטעה) */
export function roadDist(net, a, b) {
  let p = null;
  try { p = net && net.count && net.route ? net.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }) : null; } catch { p = null; }
  return p && p.length > 1 ? polyLen(p) : Math.hypot(a.x - b.x, a.z - b.z) * 1.3;
}

// מספר הבית: לפי הסדר בסמטה, מהגזע החוצה (אי־זוגיים מצד אחד, זוגיים מהצד השני)
let HOUSES = null;
function houses() {
  if (HOUSES) return HOUSES;
  const lots = palmPlan().lots;
  HOUSES = [];
  for (let fr = 0; fr < FRONDS.length; fr++) {
    const n = [0, 0];
    const mine = lots.filter((v) => v.fr === fr).sort((a, b) => Math.hypot(a.s - FRONDS[fr].s0, a.l) - Math.hypot(b.s - FRONDS[fr].s0, b.l));
    for (const v of mine) {
      const q = FRONDS[fr].pts, a = q[0], b = q[q.length - 1];
      const side = v.tip ? 0 : (b[0] - a[0]) * (v.l - a[1]) - (b[1] - a[1]) * (v.s - a[0]) >= 0 ? 0 : 1;
      HOUSES.push({ lot: v, fr, number: 2 * n[side]++ + 1 + side });
    }
  }
  return HOUSES;
}

/** הווילות: נקודת הכביש שלפני כל בית + כתובת. net — רשת הכבישים של המשימות (roadnet) */
export function villaStops(net) {
  if (!net || !net.count) return [];
  const out = [];
  for (const h of houses()) {
    const [x, z] = palmXZ(h.lot.s, h.lot.l);
    const q = net.nearest(x, z, { maxDist: 40, filter: (e) => !e.bridge });
    if (!q) continue;
    const e = net.edge ? net.edge(q.edge) : null;
    const lane = (e && e.name) || 'סמטת התמר';
    out.push({ x: r1(q.x), z: r1(q.z), heading: q.heading, cls: q.cls, number: h.number, lane, label: `${lane} ${h.number}, ${PALM.name}` });
  }
  return out;
}

/** הווילה הקרובה לנקודה */
export function nearestVilla(net, p) {
  let best = null, bd = Infinity;
  for (const v of villaStops(net)) { const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < bd) { bd = d; best = v; } }
  return best;
}

// ---------- קפיצת הפעלולים (הרמפה: city/island/ramp.js; המידות: PALM_RAMP ב-shared/palm.js) ----------
const L = (id, char, text) => ({ id, char, text });
export function palmStunt() {
  const R = PALM_RAMP;
  return {
    id: 'stunt_palm', kind: 'island', name: 'הזינוק של אי הדקל', minSpeed: 65, minDist: 14, reward: 600, real: true,
    ramp: { x: R.x, z: R.z, heading: R.heading, length: R.len, width: R.wid, height: R.rise },
    landing: { x: r1(R.x + Math.sin(R.heading) * 30), z: r1(R.z - Math.cos(R.heading) * 30) },
    radio: [L('stunt.palm.1', 'mordechai', 'דיווח מאי הדקל: רכב נצפה באוויר ליד רחבת התצפית, ונחת בשלום. הדקלים מוחאים כפות.')],
  };
}

// ---------- "סיבוב האי": גשר ← שדרה ← טבעת ← פנס המפרץ, נגד השעון ----------
export function palmRace() {
  const sHub = -Math.hypot(PALM.C[0] - PALM.ax[0], PALM.C[1] - PALM.ax[1]);
  const cp = (s, l, heading, label) => { const [x, z] = palmXZ(s, l); return { x: r1(x), z: r1(z), heading: Math.round(heading * 1000) / 1000, lap: 1, ...(label ? { label } : {}) }; };
  const up = palmHeading(1, 0);
  const ring = (deg, label) => { const a = deg * DEG; return cp(PALM.R * Math.cos(a), PALM.R * Math.sin(a), palmHeading(-Math.sin(a), Math.cos(a)), label); };
  const checkpoints = [
    cp(sHub + (PALM.trunk.s0 - sHub) / 2, 0, up, PALM.bridgeName), cp(PALM.base + PALM.baseR, 0, up), cp(-66, 0, up),
    cp(180, 0, up), ring(35), ring(90), ring(PALM.RA - 6, PALM.lightName),
  ];
  const start = cp(sHub + 60, 0, up);
  let length = 0, p = start;
  for (const c of checkpoints) { length += Math.hypot(c.x - p.x, c.z - p.z); p = c; }
  return {
    id: 'race_palm', name: 'סיבוב האי', kind: 'sprint', laps: 1, giver: 'shuki', unlockAfter: null, rivals: 0, reward: 550, time: null, loop: false,
    start: { x: start.x, z: start.z, heading: start.heading }, checkpoints, length: Math.round(length),
    intro: [L('race.palm.i1', 'shuki', 'סיבוב האי: מהגשר האדום, לאורך שדרת הדקל, ועל הטבעת עד פנס המפרץ. בלי יריבים — רק אתה והשעון.')],
    win: [L('race.palm.w1', 'shuki', 'סגרת את האי! ראיתי אותך עובר ליד הפנס. יפה מאוד.')],
    lose: [L('race.palm.l1', 'shuki', 'לא נורא. הגשר מחכה, ננסה שוב.')],
  };
}
