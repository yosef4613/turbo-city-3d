// חניון המטוסים שמדרום למסלול (189): מי חונה בכל עמדה. מי זז, מתי ובאיזו דרך — ops/moves.js (184), והחניון רק נותן ומקבל מטוסים.
// בלי תנועה — אפס עבודה בצעד. הציור ב-park_draw.js, באצווה אחת. הפריסה: shared/airfield_ext.js.
//
// createParking({ ctx, root, layout, fleet }) → הממשק ש-moves.js מצפה לו:
//   take(types)                → { stand, type, livery } או null: מטוס יוצא מהעמדה, ומעכשיו ops מצייר אותו
//   give(stand, type, livery)  : מטוס הגיע לעמדה, ומעכשיו הוא חונה כאן
//   free(type, taken)          → עמדה פנויה, הקטנה שמתאימה, או null
//   planes() · stands() · frame(cam, night, cam3, t) · snapshot() · dispose()
import { PLANE_INFO, PASSENGER_AIRLINES, CARGO_AIRLINES } from './layout.js';
import { PARK, PARK_STANDS, parkPose } from '../../../shared/airfield_ext.js';
import { createParkDraw } from './park_draw.js';

const FREE0 = ['P04', 'P19', 'P28', 'P42'];
const CARGO_T = new Set(['AC-CG-01', 'AC-HC-01', 'AC-TB-01']), OFF = { nav: false, beacon: false, strobe: false, landing: false, taxi: false };
const FILL = { 'AC-NB-01': 1.5, 'AC-RJ-01': 1, 'AC-QJ-01': 1.1, 'AC-TP-01': 0.8, 'AC-TB-01': 0.6, 'AC-MW-01': 1.2, 'AC-XW-01': 1.2, 'AC-LG-01': 1, 'AC-XG-01': 1, 'AC-CG-01': 0.8, 'AC-HC-01': 1 };

export function createParking({ ctx = null, root = null, layout, fleet }) {
  const L = layout, gY = L.ground + 0.07, rng = ctx && ctx.rng ? ctx.rng('airport-park') : mulberry(11), rand = () => (typeof rng === 'function' ? rng() : rng.next());
  const S = PARK_STANDS, at = new Map(), all = [], none = [], stats = { in: 0, out: 0 };
  let serial = 0, dirty = true;

  // ---------- המצב ההתחלתי: 42 מטוסים, כל הסוגים וכל החברות, ואין שניים דומים זה ליד זה ----------
  const nT = {}, nA = {};
  const least = (list, n, w) => { let b = null, m = 1e9; for (const t of list) { const k = ((n[t] || 0) + rand() * 0.5) / (w ? w[t] : 1); if (k < m) { m = k; b = t; } } n[b] = (n[b] || 0) + 1; return b; };
  let prev = null;
  for (const s of S) {
    if (FREE0.includes(s.id)) { prev = null; continue; }
    const list = s.types.filter((t) => t !== 'AC-HC-01' || s.cls === 'F'), type = s.cls === 'F' ? 'AC-HC-01' : least(list.filter((t) => !prev || t !== prev.type), nT, FILL);
    const pool = CARGO_T.has(type) ? CARGO_AIRLINES : PASSENGER_AIRLINES, air = least(pool.filter((a) => !prev || !String(prev.livery).startsWith(a)), nA);
    const id = (fleet && fleet.liveries ? fleet.liveries() : []).find((x) => String(x).split(':')[0] === air) || air + ':0';
    const p = { id: 'PK' + (++serial), type, info: PLANE_INFO[type], livery: id, h: null, phase: 'parked', t0: -600 - rand() * 3000, stand: s, rev: false, lights: OFF, v: 0, s: 0, path: null, pitch: 0, roll: 0, gear: 1, vx: 0, vyw: 0, vz: 0, t: 0,
      svc: PARK.svc.includes(s.id), cov: false };
    p.cov = !p.svc && rand() < 0.42; place(p); at.set(s.id, p); all.push(p); prev = p;
  }
  function place(p) { const q = parkPose(p.stand, p.info); p.x = q.x; p.z = q.z; p.nx = q.nx; p.nz = q.nz; p.heading = q.heading; p.y = gY; }

  const twin = (s, type, livery) => [S[s.n - 2], S[s.n]].some((q) => { const o = q && at.get(q.id); return o && o.type === type && String(o.livery) === String(livery); });
  const api = {
    take(types) { // לא מי שמכוסה, ולא מי שהטכנאים עובדים עליו
      const c = all.filter((p) => !p.cov && !p.svc && types.includes(p.type)); if (!c.length) return null;
      const p = c[Math.floor(rand() * c.length)]; at.delete(p.stand.id); all.splice(all.indexOf(p), 1); stats.out++; dirty = true;
      return { stand: p.stand, type: p.type, livery: p.livery };
    },
    give(stand, type, livery) {
      const p = { id: 'PK' + (++serial), type, info: PLANE_INFO[type], livery, h: null, phase: 'parked', stand, lights: OFF, v: 0, pitch: 0, roll: 0, gear: 1, vx: 0, vyw: 0, vz: 0, svc: false, cov: false };
      place(p); at.set(stand.id, p); all.push(p); stats.in++; dirty = true;
    },
    free(type, taken = new Set(), livery = null) { const c = S.filter((s) => !at.has(s.id) && !taken.has(s.id) && s.types.includes(type)).map((s) => ({ s, k: s.w + rand() * 4 + (livery != null && twin(s, type, livery) ? 30 : 0) })).sort((a, b) => a.k - b.k); return c.length ? c[0].s : null; },
    count: () => all.length, planes: () => all, movers: () => none, tugs: () => TUGS,
    stands: () => S.map((s) => ({ id: s.id, n: s.n, x: s.x, z: s.zNose, h: s.h, cls: s.cls, plane: at.get(s.id) || null })),
    dirty: () => { const d = dirty; dirty = false; return d; },
    snapshot: () => ({ parked: all.length, free: S.filter((s) => !at.has(s.id)).map((s) => s.id), ...stats }),
    frame() {}, dispose() {},
  };
  const N0 = PARK.tugN, TUGS = [{ x: PARK.tugs[0][0], z: PARK.tugs[0][1], h: 0, p: null, mode: 'idle' }, { x: N0.x, z: N0.z, h: Math.PI, p: null, mode: 'idle' }]; // שני הגוררים עומדים במקומם
  if (root) { const D = createParkDraw({ ctx, root, layout: L, fleet, parking: api }); api.frame = D.frame; api.dispose = D.dispose; api.draw = D; }
  return api;
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
