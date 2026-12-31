// מה מצלמים לכל אפשרות: בגד — על יוסף · חדר או קומה — מהמקום עצמו · רכב — המודל שלו · מוצר — המודל שלו בסטודיו (models/).
//   subjectOf(q, api) → { type: 'wear' | 'room' | 'city' | 'car' | 'draw' | 'flat' | 'model', … } או null (אין מה לצלם — שורת טקסט)
import { artKind } from './art.js';
import { MODELS } from './models/index.js';

const FOCUS = { shirt: 'body', over: 'body', neck: 'body', trousers: 'legs', shoes: 'feet', hat: 'hat', brim: 'hat', kippah: 'top', glasses: 'head', hair: 'head', beard: 'head', set: 'all' };
// סוגים שיש להם ציור ישן ולא מודל בשם הזה
const ALIAS = { gift2: 'gift', helm: 'boat', metro: 'trainT', taxicar: 'taxi', hotel: 'key2', bed: 'bed', sleep: 'bed', garage: 'toolkit', doc: 'stamp', certificate: 'stamp', light: 'lamp', note2: 'radio2', shekel: 'coins', desk: 'bell', truck: 'parcel', telescope: 'binoc', ship: 'container', icetub: 'icup', port: 'container', restaurant: 'schnitzel', siren: 'medkit', cop: 'sign', flag: 'key2', firestation: 'jerry', horizon: null, sunrise: null };
export function subjectOf(q, api, key) {
  const a = q.art || {}, P = api('player');
  const w = q.wear || a.wear; if (w && P && P.wardrobe && P.wardrobe.tryLook) { const t = P.wardrobe.tryLook(w); if (t) return { type: 'wear', wear: t.look, key: t.key, focus: FOCUS[t.slot] || 'all' }; }
  if (a.view) return { type: 'room', v: a.view }; if (a.city) return { type: 'city', p: a.city }; if (a.car) return { type: 'car', car: a.car }; if (typeof a.draw === 'function') return { type: 'draw', draw: a.draw };
  if (a.none) return null;
  const k = { ...(a.kind ? a : /\?$/.test(q.name) ? null : artKind(q.name, null)) }; // שאלה אינה מוצר: בלי תמונה, והמקום עצמו גדול
  if (/^(store|chain|pin)$/.test(k.kind)) return { type: 'flat' }; // סניף, רשת, מקום במפה: אין מודל, הציור עצמו
  if (!k.kind) return null; if (k.kind === 'pizza' && /משולש/.test(q.name)) k.kind = 'pizzaslice'; if (key === 'pizza' && k.kind === 'familytray') k.kind = 'pizzabox'; const id = MODELS[k.kind] ? k.kind : ALIAS[k.kind]; if (!id || !MODELS[id]) return null; const { kind, ...o } = k; void kind;
  for (const n of Object.keys(o)) if (o[n] == null || typeof o[n] === 'function' || typeof o[n] === 'object') delete o[n];
  return { type: 'model', model: id, o };
}
