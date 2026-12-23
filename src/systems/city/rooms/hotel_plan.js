// מלון המפרש — המידות (משותף לחוץ, לפנים ולבדיקות). הכול בקואורדינטות עולם, מטרים.
// הצורה מלמעלה: קודקוד במערב (אל הים), שתי צלעות, וחזית מתעגלת במזרח — אל הגשר, הטיילת והעיר. כל קומה קצת קטנה מזו שמתחתיה.
export const HOTEL = {
  A: [762, 1700],              // הקודקוד המערבי בקרקע
  Z: 1700,                     // ציר הסימטריה (הכניסה, השדרה, המעלית)
  I: [788, 1700], R: 44,       // האי: מרכז ורדיוס
  Y: 2.2,                      // פני האי והלובי
  H: 162,                      // גובה המבנה
  FL: 4, G: 10,                // גובה קומה; גובה הזכוכית של הלובי
  bridge: { x0: 829, x1: 906.5, z0: 1700, z1: 1704.1, w: 5, y1: 1.86, arch: 1.5 }, // w — חצי רוחב
  door: { x: 810.7, z: 1700, w: 4.4, h: 3.3 },
  NS: 9, NF: 14,
};
export const FLOORS = Math.round((HOTEL.H - HOTEL.G) / HOTEL.FL);          // 38 קומות מעל הלובי
export const floorY = (k) => HOTEL.Y + HOTEL.G + k * HOTEL.FL;               // רצפת קומה k (0 — הראשונה מעל הלובי)

// חתך בגובה h (מעל האי): { ax, bx, hz, bulge }
export function section(h) {
  const t = Math.max(0, Math.min(1, h / HOTEL.H));
  const ax = HOTEL.A[0] + 5 * t * t, Lx = 36 * (1 - Math.pow(t, 1.7)) + 5, W = 32 * (1 - Math.pow(t, 2.2)) + 3;
  return { ax, bx: ax + Lx, hz: W / 2, bulge: W * 0.22 };
}
// נקודה על החזית המזרחית: s = 0 (דרום... z קטן) עד 1
export function front(h, s, out = 0) {
  const q = section(h);
  return [q.bx + q.bulge * Math.sin(Math.PI * s) + out, HOTEL.Z - q.hz + 2 * q.hz * s];
}
// הטבעת בגובה h (כיוון חיובי): מהקודקוד לאורך הצלע הצפונית, החזית, והצלע הדרומית. אותו מספר נקודות בכל גובה
export function outline(h) {
  const q = section(h), out = [], { NS, NF, Z } = HOTEL;
  for (let i = 0; i < NS; i++) { const t = i / NS; out.push([q.ax + (q.bx - q.ax) * t, Z - q.hz * t]); }
  for (let i = 0; i < NF; i++) out.push(front(h, i / NF));
  for (let i = 0; i < NS; i++) { const t = 1 - i / NS; out.push([q.ax + (q.bx - q.ax) * t, Z + q.hz * t]); }
  return out;
}
export const isFront = (j) => j >= HOTEL.NS && j < HOTEL.NS + HOTEL.NF;

// הגשר: גובה וציר בנקודה x
export function bridgeAt(x) {
  const B = HOTEL.bridge, t = Math.max(0, Math.min(1, (x - B.x0) / (B.x1 - B.x0)));
  return { z: B.z0 + (B.z1 - B.z0) * t, y: HOTEL.Y + (B.y1 - HOTEL.Y) * t + B.arch * Math.sin(Math.PI * t) };
}
export function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1] || 1e-9) + a[0]) inside = !inside;
  }
  return inside;
}

// ---------- הלובי (קואורדינטות עולם) ----------
export const LOBBY = {
  top: 21.6,                    // גובה התקרה של החלל הגבוה (מעל האי)
  basin: { x: 797.5, z: 1700, r: 2.7 },
  lift: { x: 781.5, z: 1700, r: 2.1 },
  desk: { x0: 785, x1: 797, z: 1707.4 },
  core: 776,                    // ממערב לקו הזה — קיר השירות (סגור)
  columns: [[803.5, 1693.4], [803.5, 1706.6], [782.5, 1695.6], [782.5, 1704.4]],
  sofas: [ // x, z, רוחב, עומק (לאורך הצירים)
    [798.5, 1689.6, 4.4, 0.95], [798.5, 1686.0, 4.4, 0.95], [795.0, 1687.8, 0.95, 2.4], [789.0, 1691.0, 3.2, 0.95],
  ],
  tables: [[798.6, 1687.8, 1.7, 0.9]],
};
