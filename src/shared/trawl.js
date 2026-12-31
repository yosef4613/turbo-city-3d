// רציף הרשת וספינת הדיג "אורות הים" (r9-trawler, מכונה 182) — המידות המשותפות לעיר (הגאומטריה של המזח) ולמשחק. בלי three.
// המזח: עץ, מסוף סמטת הסירות שבנמל הדייגים באי, צפונה אל הים. הספינה קשורה בצד המערבי שלו, חרטום צפונה (הכיוון 0).
export const NETPIER = { x: 452, z0: 1770, ramp: 4, z1: 1712, hw: 1.7, y: 2.1, yFoot: 1.86, gap: [1723.2, 1726.4], crane: { x: 453.0, z: 1730.6 } };
/** המקום של הספינה ברציף: x — הציר שלה, z — האמצע */
export const TRAWL_BERTH = { x: 445.6, z: 1724.4, heading: 0 };
export const TRAWL = { L: 24, B: 7.2, near: 150, load: 420 };
/** הכבש: מהמזח אל פתח הדופן (‎+X של הספינה). z — מקומי לספינה */
export const GANG = { lz: 0.5, hw: 0.75, xDeck: 3.0, xPier: 4.75 };
/** שוק הדגים של הנמל: בכניסה למזח. a — הצד של הקונה */
export const NETMARKET = { x: 457.8, z: 1773.4, heading: -Math.PI / 2, r: 3.6 };
/** הסירה הקטנה מהמרינה לרציף: איפה עולים בכל צד (h — לאן מסתכלים אחרי ההגעה) */
export const TRAWL_FERRY = { marina: { x: 939, z: 1100, h: Math.PI / 2 }, pier: { x: 453.2, z: 1762, h: 0 } };
export function netpierDecks() {
  const P = NETPIER, d = (az, bz, ya, yb) => ({ ei: -1, ax: P.x, az, bx: P.x, bz, ya, yb, w: P.hw, ext: false, park: true });
  return [d(P.z0, P.z0 - P.ramp, P.yFoot, P.y), d(P.z0 - P.ramp, P.z1, P.y, P.y)];
}
/** בלי עצים ושיחים על הגישה, המזח והדוכן */
export function netpierKeepOut() {
  return [[[449, 1778], [449, 1762], [462, 1762], [462, 1778]], [[455, 1779], [451, 1776], [462, 1802], [469, 1806], [467, 1800]]];
}
/** המקום במפה ובניווט: סוף סמטת הסירות */
export function addNetpier(world) {
  if (!world || !Array.isArray(world.poi) || world.poi.some((p) => p.id === 'net_pier')) return world;
  world.poi.push({ id: 'net_pier', kind: 'place', name: 'רציף הרשת', x: 464.2, z: 1803.5, heading: 0.9 });
  return world;
}
