// ספארי טורבו — מעטפת בטעינה עצלה (כמו farm/lazy.js): הקוד נטען ב-init בקובץ נפרד. ה-api יציב מרגע היצירה.
const API = { info: null, animals: [], near: [], site: null, herds: null, holdGates: null, names: null, gate: null, loop: null, ready: false, status: null, list: [], play: null, photoList: [], photoShape: null, picture: false, shot: false };
export default function create() {
  let inst = null, pending = null; const api = {};
  for (const [k, v] of Object.entries(API)) api[k] = (...a) => (inst ? inst.api[k](...a) : Array.isArray(v) ? [] : v);
  return {
    id: 'safari', needs: ['world', 'economy'],
    async init(ctx) { const m = await import('./index.js'), i = m.default(); await i.init(ctx); inst = i; if (pending) { i.load(pending); pending = null; } },
    update(dt) { if (inst) inst.update(dt); }, frame(alpha, real) { if (inst) inst.frame(alpha, real); },
    save() { return inst ? inst.save() : pending || {}; }, load(s) { if (inst) inst.load(s); else pending = s; },
    snapshot() { return inst ? inst.snapshot() : {}; }, dispose() { if (inst) { const i = inst; inst = null; i.dispose(); } }, api,
  };
}
/** גיבוי: אין ספארי (השטח ריק), אותו api. מה שנשמר נשאר כמו שהוא */
export function fallback() { let kept = {}; const api = {}; for (const [k, v] of Object.entries(API)) api[k] = () => (Array.isArray(v) ? [] : v); return { id: 'safari', needs: ['world', 'economy'], async init() {}, update() {}, frame() {}, save: () => kept, load(s) { kept = s || {}; }, snapshot: () => ({ fallback: true }), dispose() {}, api }; }
