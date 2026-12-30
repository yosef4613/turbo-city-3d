// קפה הפסגה — נתונים: המחירים מהמשחק הקודם (074zzP_places · EAT['IS-CABLE-TOP'] 16 ₪ ו-20 דקות, VIEW משקפת במטבע 2 ₪), והמקומות שהמשקפת מקרבת.
export const SCOPE_PRICE = 2, DRINK_MIN = 20;
export const MENU = [
  { id: 'coffee', name: 'קפה ומאפה', price: 16, cup: '#f4f1ea', say: 'קפה מההר, והמאפה יצא עכשיו מהתנור. שב מול החלון.' },
  { id: 'cocoa', name: 'שוקו חם ועוגיית שוקולד', price: 14, cup: '#b3261e', say: 'שוקו סמיך, כמו שצריך. בזהירות, חם.' },
  { id: 'tea', name: 'תה צמחים מהגבעה', price: 12, cup: '#0b6a64', say: 'מרווה ולואיזה, קטפתי הבוקר מאחורי התחנה.' },
];
// poi — נקודה בעולם · up — לאיזה גובה מעל הקרקע מביטים · fov — כמה מקרבים
export const TARGETS = [
  { id: 'sky_tower', name: 'מגדל הרקיע', up: 150, fov: 13, note: 'המגדל הגבוה בעיר' },
  { id: 'great_synagogue', name: 'בית הכנסת הגדול', up: 26, fov: 6.5, note: 'חלונות הקשת והגג המעוטר' },
  { id: 'twin_towers', name: 'מגדלי התאומים', up: 96, fov: 10, bids: [1118, 1126], note: 'מכאן הם נראים כמעט כאחד' },
];
const poiOf = (world, id) => (world.poi || []).find((p) => p.id === id) || null;
// המפה — אל הכניסה (poi); המבט (ax, az) — אל אמצע הבניין עצמו
export const targetsOf = (world) => TARGETS.map((t) => {
  const p = poiOf(world, t.id); if (!p) return null; const P = (world.buildings || []).filter((b) => (t.bids ? t.bids.includes(b.id) : b.poi === t.id) && b.poly).flatMap((b) => b.poly), k = P.length;
  return { ...t, x: p.x, z: p.z, ax: k ? P.reduce((s, q) => s + q[0], 0) / k : p.x, az: k ? P.reduce((s, q) => s + q[1], 0) / k : p.z };
}).filter(Boolean);
/** סימון על המפה (ui.setMarker): רק מה שראו במשקפת. ids ריק — מוריד הכול */
export function markPlaces(ctx, world, ids) {
  let ui = null; try { ui = ctx.api('ui'); } catch { /* */ } if (!ui || !ui.setMarker) return 0; let n = 0;
  for (const t of targetsOf(world)) { if (ids.includes(t.id)) { ui.setMarker('summit:' + t.id, { x: t.x, z: t.z, kind: 'item', icon: 'eye', label: t.name + ' — מהמשקפת', color: '#f2d28e' }); n++; } else if (ui.removeMarker) ui.removeMarker('summit:' + t.id); }
  return n;
}
