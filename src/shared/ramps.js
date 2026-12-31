// עשר הקפיצות בעיר — הרמפות עצמן (r8-story-c). מקור אחד לגוף ולמשטח (city/stunt_ramps.js), לשיפוט ולפרס (missions/side.js),
// ול-data/activities/stunts.json (tests/missions/gen_activities.mjs). קוד טהור.
// x,z — תחילת הרמפה, על הקרקע · heading — כיוון הנסיעה (0 צפון, עם כיוון השעון) · len/wid/rise — מטרים
// כל מקום נבחר מהמפה ונבדק: 110 מ' של תאוצה, 80 מ' נחיתה פנויים, והרמפה והנחיתה מחוץ לכל נתיב תנועה.
// type: wood — קורות עץ · steel — רמפת פלדה עם דגלים · containers — רמפת פלדה ומכולות לרוחב המסלול · bridge — גשר שלא נגמר ·
//       carrier — משאית מוביל עם משטח מורם · dirt — תל עפר
export const RAMPS = {
  stunt_01: { x: 1280, z: 2650, heading: 3.142, len: 14, wid: 6, rise: 2.9, type: 'containers', minSpeed: 75 },
  stunt_02: { x: 1160, z: 2120, heading: 3.142, len: 11, wid: 6, rise: 2.0, type: 'wood', minSpeed: 60 },
  stunt_03: { x: 2560, z: 1640, heading: 3.338, len: 13, wid: 6, rise: 2.6, type: 'bridge', minSpeed: 65 },
  stunt_04: { x: 1320, z: 1170, heading: 6.087, len: 11, wid: 6, rise: 2.1, type: 'wood', minSpeed: 65 },
  stunt_05: { x: 3370, z: 3160, heading: 5.89, len: 12, wid: 6.5, rise: 2.4, type: 'steel', minSpeed: 65 },
  stunt_06: { x: 1980, z: 3180, heading: 2.16, len: 14, wid: 5.6, rise: 2.8, type: 'carrier', minSpeed: 65 },
  stunt_07: { x: 2230, z: 2060, heading: 4.516, len: 14, wid: 6, rise: 2.9, type: 'bridge', minSpeed: 70 },
  stunt_08: { x: 3550, z: 1190, heading: 5.694, len: 12, wid: 6.5, rise: 2.2, type: 'dirt', minSpeed: 60 },
  stunt_09: { x: 2650, z: 3290, heading: 3.142, len: 13, wid: 6, rise: 2.5, type: 'dirt', minSpeed: 65 },
  stunt_10: { x: 240, z: 2180, heading: 2.553, len: 11, wid: 6, rise: 2.0, type: 'wood', minSpeed: 60 },
};

const G = 9.81;
/** לאן עפים מרמפה כזאת במהירות kmh: {dist, air} — קליעה בלי התנגדות אוויר, נחיתה בגובה תחתית הרמפה */
export function flight(R, kmh) {
  const a = Math.atan2(R.rise, R.len), v = kmh / 3.6, vy = v * Math.sin(a), vx = v * Math.cos(a), t = (vy + Math.sqrt(vy * vy + 2 * G * R.rise)) / G;
  return { dist: vx * t, air: t };
}
/** נקודה יחסית לרמפה: u — לאורך הנסיעה, l — ימינה */
export function rampAt(R, u, l) { const fx = Math.sin(R.heading), fz = -Math.cos(R.heading); return [R.x + fx * u - fz * l, R.z + fz * u + fx * l]; }

/** מה שהיה באוויר מקצה הרמפה והלאה: הפיזיקה מודדת כבר מהגלגל הראשון שמתרומם על המשטח. r: {x0, z0, distance, airtime} */
export function fromEdge(R, r) {
  const u0 = (r.x0 - R.x) * Math.sin(R.heading) - (r.z0 - R.z) * Math.cos(R.heading), d = r.distance || 0, k = d > 0 ? Math.max(0, Math.min(1, (u0 + d - R.len) / d)) : 0;
  return { dist: d * k, air: (r.airtime || 0) * k };
}

/** הקפיצה כמו שהמשימות רואות אותה, מעל הנתונים (שם, פרס, שורת רדיו) */
export function realStunt(st) {
  const R = RAMPS[st.id];
  if (!R) return st;
  const [lx, lz] = rampAt(R, R.len + flight(R, R.minSpeed).dist, 0);
  return { ...st, minSpeed: R.minSpeed, minDist: Math.round(flight(R, R.minSpeed).dist * 0.75), real: true, type: R.type,
    ramp: { x: R.x, z: R.z, heading: R.heading, length: R.len, width: R.wid, height: R.rise }, landing: { x: Math.round(lx * 10) / 10, z: Math.round(lz * 10) / 10, radius: 30 } };
}
