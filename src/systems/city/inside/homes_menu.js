// משרד התיווך (r9-shops · tivuch): מסך הבתים והווילות שקונים כדי לגור בהם (r9-homes). תמונה מהעיר, מחיר, אזור ו"סמן במפה".
// הקנייה עצמה — בבית (הלוח ליד הדלת) או בטלפון. הרשימה: economy.homes().list(); המקום והמידות: shared/homes.js.
import { HOME, homeXZ, ils } from '../../../shared/homes.js';

// מאיפה מצלמים כל בית: [x, z, גובה, גובה המבט] במסגרת הדלת; בית בתוך בניין גבוה — מרחוק, שרואים את הבניין
const CAM = { casa_marina: [26, 34, 22, 16], casa_sky: [40, 62, 34, 42], casa_palace: [2.5, 20, 5.5, 3.6], casa_water: [7, 17, 5.5, 3], casa_hills: [8, 20, 6, 3.4], casa_family: [6, 15, 5, 3] };
const photo = (id, call) => { const h = HOME.get(id), [x, z, y, ly] = CAM[id] || [5, 13, 4, 2.2]; return { city: { at: homeXZ(h, 0, 0), from: homeXZ(h, x, z), h: y, ly, fov: 52, ...(h.lot != null ? { extra: () => { const I = call('city', 'island'); return I && I.still ? I.still(h.lot) : Promise.resolve(null); } } : {}) } }; };

const listOf = (call) => { const H = call('economy', 'homes'); return H && H.list ? H.list().sort((a, b) => a.price - b.price) : []; };

/** השורה במסך של המשרד. T: { call, toast, open } */
export function homesRow(T) {
  const L = listOf(T.call), n = L.filter((b) => !b.owned).length, sale = L.filter((b) => !b.owned && !b.locked).pop() || L.find((b) => b.id === 'casa_hills') || L[0];
  if (!L.length) return null;
  return { label: 'בתים ווילות למכירה', item: { group: 'הבית הבא שלך', art: photo(sale.id, T.call), note: n ? `${n} בתים, מ-${ils(Math.min(...L.filter((b) => !b.owned).map((b) => b.price)))}` : 'כל הבתים כבר שלך', verb: 'לראות את הבתים' }, run: () => T.open(homesMenu(T)) };
}

export function homesMenu(T) {
  return { shop: true, title: 'בתים ווילות למכירה', opts: listOf(T.call).map((b) => ({
    label: b.name,
    item: { name: b.name, group: b.owned ? 'כבר שלך' : 'למכירה', art: photo(b.id, T.call), tag: b.owned ? 'שלך' : ils(b.price), verb: 'סמן במפה', say: b.owned ? b.text : `${ils(b.price)}${b.locked ? `, נפתח בפרק ${b.chapter}` : ''}. ${b.text}`, note: `${b.type} · ${b.area}` },
    run: () => { T.call('ui', 'setGps', { x: b.x, z: b.z, kind: 'user', label: b.name }); T.toast(`${b.name} מסומן במפה${b.owned ? '' : '. נכנסים לראות, וקונים ליד הדלת או בטלפון'}`, 'nav'); },
  })) };
}
