// המנחתים: איפה ממריאים ונוחתים, ואיפה כלי הטיס מחכים. כולם מקומות אמיתיים שקיימים בעולם:
//   airport_heli · airport_ga · runway_09 / runway_27 (קצות המסלול) · hospital (הגג) · sky_tower (מרפסת על המגדל) · sail_hotel (גג התצפית) · home (הבית, רמות 7–8)
// רשומה: { id, name, kind: 'heli' | 'plane' | 'runway' | 'sea' (עוגן למטוס ים — רק nearest(…, 'sea') ו-seaAt רואים אותו), x, z, y, r (מ'), heading, high (מעל העיר — יוצאים אל מרפסת), deck (id ב-city.decks) }
// רישום נוסף (מכונה 75 — האנגר, מנחת קנוי): air.registerPad({...}). מנחת שמשתנה בזמן המשחק (הבית) — at(ctx) → הרשומה או null.
import { airportLayout } from '../../city/airport/layout.js';
import { SKYPAD, skypadY } from '../../city/skytower/layout.js';
import { ROOF as HOTEL_ROOF } from '../../city/rooms/hotel.deck.js';

const E90 = Math.PI / 2;

export function createPads(ctx) {
  const list = new Map();
  const add = (p) => { if (!p || !p.id || !(p.at || (Number.isFinite(p.x) && Number.isFinite(p.z)))) return false; list.set(p.id, { r: 7, kind: 'heli', heading: 0, high: false, deck: null, ...p }); return true; };
  let built = false;
  function build() {
    if (built) return;
    const W = ctx.api('world'), w = W && W.data && W.data();
    if (!w) return;
    built = true;
    const L = airportLayout(w);
    if (L) {
      const gy = L.ground;
      // כלי הטיס הקלים: מזרחית להאנגר המזרחי, ליד מסלול ההסעה
      add({ id: 'airport_heli', name: 'מנחת שדה התעופה', kind: 'heli', x: 2560, z: 3462, y: gy, r: 9, heading: Math.PI });
      add({ id: 'airport_ga', name: 'רחבת המטוסים הקלים', kind: 'plane', x: 2598, z: 3466, y: gy, r: 9, heading: Math.PI });
      add({ id: 'runway_09', name: 'המסלול — מזרחה', kind: 'runway', x: L.runway.x0 + 70, z: L.runway.z, y: gy, r: L.runway.w / 2, heading: E90, len: L.runway.x1 - L.runway.x0 });
      add({ id: 'runway_27', name: 'המסלול — מערבה', kind: 'runway', x: L.runway.x1 - 70, z: L.runway.z, y: gy, r: L.runway.w / 2, heading: -E90, len: L.runway.x1 - L.runway.x0 });
    }
    const b = (w.buildings || []).find((q) => q.poi === 'hospital');
    if (b) {
      // המרכז כמו בציור העיגול (landmarks.js: מרכז הכובד של הטבעת); הגובה — הגג האמיתי, נמדד בקרן בפעם הראשונה
      let a = 0, x = 0, z = 0;
      for (let i = 0, n = b.poly.length; i < n; i++) { const p = b.poly[i], q = b.poly[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; }
      x /= 3 * a; z /= 3 * a;
      add({ id: 'hospital', name: 'מנחת בית החולים', x, z, y: null, r: 9, heading: 0, high: true, deck: 'hospital_roof', roofOf: b });
    }
    // r9-planes: שני מעגנים למטוס ים — ליד מזח הטיילת (יורדים אל המזח), ומול קצה המסלול (עולים על החוף עם הגלגלים אל השדה)
    add({ id: 'sea_jetty', name: 'מעגן המטוסים, מזח הטיילת', kind: 'sea', x: 829, z: 1590, y: 0, r: 26, heading: -E90 });
    add({ id: 'sea_airport', name: 'המים שמול המסלול', kind: 'sea', x: 612, z: 3600, y: 0, r: 34, heading: -E90 });
    add({ id: 'sky_tower', name: 'מנחת מגדל הרקיע', x: SKYPAD.x, z: SKYPAD.z, y: skypadY((x, z) => W.heightAt(x, z)), r: SKYPAD.r - 1.5, heading: SKYPAD.heading, high: true, deck: 'skytower_pad' });
    add({ id: 'sail_hotel', name: 'מנחת מלון המפרש', x: HOTEL_ROOF.x, z: HOTEL_ROOF.z, y: HOTEL_ROOF.y, r: 9, heading: E90, high: true, deck: 'hotel_roof' });
    add({
      id: 'home', name: 'המנחת בבית', high: false,
      at() { let p = null; try { p = ctx.api('home').padInfo(); } catch { p = null; } return p ? { x: p.x, z: p.z, y: p.y, r: Math.max(5, p.r) } : null; },
    });
  }
  // הרשומה העדכנית (null — המנחת עוד לא קיים, למשל בית ברמה נמוכה)
  const out = new Map();
  function get(id) {
    build();
    const p = list.get(id);
    if (!p) return null;
    let o = out.get(id);
    if (!o) out.set(id, o = { id, name: p.name, kind: p.kind, x: 0, y: 0, z: 0, r: p.r, heading: p.heading, high: p.high, deck: p.deck, len: p.len || 0 });
    if (p.at) { const q = p.at(); if (!q) return null; o.x = q.x; o.y = q.y; o.z = q.z; o.r = q.r || p.r; if (Number.isFinite(q.heading)) o.heading = q.heading; return o; }
    if (p.y == null) p.y = roofY(p);
    o.x = p.x; o.y = p.y; o.z = p.z;
    return o;
  }
  function roofY(p) {
    const C = ctx.api('city'), W = ctx.api('world'), g = W.heightAt(p.x, p.z) || 0;
    const h = C.raycast ? C.raycast({ x: p.x, y: g + 300, z: p.z }, { x: 0, y: -1, z: 0 }, 299) : null;
    return h ? h.point.y : p.roofOf ? g + (p.roofOf.h || 30) : g;
  }
  function all() { build(); const r = []; for (const id of list.keys()) { const p = get(id); if (p) r.push(p); } return r; }
  // המנחת שמתחת לנקודה (בגובה y — עד 3 מ' מתחת / מעל המשטח), או null
  function at(x, z, y, m = 1.5) {
    build();
    for (const id of list.keys()) {
      const q = list.get(id);
      if (q.kind === 'runway' || q.kind === 'sea' || (!q.at && (Math.abs(q.x - x) > 30 || Math.abs(q.z - z) > 30))) continue;
      const p = get(id);
      if (p && Math.hypot(p.x - x, p.z - z) < p.r + m && (y == null || Math.abs(y - p.y) < 3)) return p;
    }
    return null;
  }
  /** המעגן של מטוס הים שהנקודה בתוכו, או null */
  function seaAt(x, z) { build(); for (const [id, q] of list) if (q.kind === 'sea' && Math.hypot(q.x - x, q.z - z) < q.r) return get(id); return null; }
  // על המסלול? (מלבן לאורך המסלול)
  function runwayAt(x, z, m = 0) {
    const p = get('runway_09');
    return p && Math.abs(z - p.z) < p.r + m && x > p.x - 75 - m && x < p.x - 70 + p.len + m ? p : null;
  }
  function nearest(x, z, kind) {
    let best = null, bd = Infinity;
    for (const p of all()) {
      if ((p.kind === 'sea') !== (kind === 'sea')) continue;
      if (kind === 'heli' ? p.kind !== 'heli' : kind === 'plane' ? p.kind === 'heli' : false) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  return { get, all, at, seaAt, runwayAt, nearest, add: (p) => { build(); return add(p); }, remove: (id) => { out.delete(id); return list.delete(id); } };
}
