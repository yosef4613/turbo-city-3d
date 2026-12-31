// כלי רכב — הקרקע לפיזיקה: גובה (world.heightAt), נורמל, משטח ואחיזה, גשרים (city.heightOnRoad), מים (world.isWater).
// במגרש הניסוי (?test=vehicles) — הקרקע של המגרש גוברת.
import { northKind } from '../../shared/north.js';
import { PORT } from '../../shared/portstate.js';
import { ferryDeck } from '../../shared/ferry.js';

const MU = { ground: 1, road: 1, asphalt: 1, grass: 0.78, sand: 0.62, rock: 0.88, water: 0.5, dirt: 0.82 };

// גלי עפר: קפיצות קטנות (עד ±3.5 ס"מ) שמרגישים במתלים ולא רואים בכביש; חוזרות תמיד באותו מקום
const rough = (x, z) => 0.018 * Math.sin(x * 1.9 + z * 0.7) + 0.017 * Math.sin(z * 2.3 - x * 0.9 + 1.3);
export function createGround(ctx, tg) {
  const W = () => ctx.api('world');
  const Cy = () => ctx.api('city');
  let cur = null; // מידע הקרקע של הרכב הנוכחי (מים עמוקים מתחת → גובה הקרקעית)
  const res = { nx: 0, ny: 1, nz: 0, mu: 1, surf: 'ground', bridge: null, water: null, fakeFloor: false };
  // begin(), פעם בצעד: הפונקציות עצמן של העולם ושל העיר. כל קריאה דרך ctx.api עוברת עטיפה (~0.1 מיקרו-שנייה), וכאן יש ~160 בצעד
  let hF = null, rF = null;
  function rawH(x, z) {
    const h = hF !== null ? hF(x, z) : W().heightAt(x, z);
    return Number.isFinite(h) ? h : 0;
  }
  // r4: רציפים (world.deckAt) — קודם רכב שעלה על רציף שקע דרך הדק אל המים (יוסף ברגל עמד עליו). קודם בדיקת מלבן זולה
  let piers = null;
  function pierDeck(x, z) {
    if (PORT.ferry) { const f = ferryDeck(x, z); if (f != null) return f; } // סיפון המעבורת (shared/ferry.js)
    const w = W();
    if (!piers) {
      const d = w.data && w.data();
      if (!d || !w.deckAt) return null;
      piers = [];
      for (const a of d.areas || []) if (a.kind === 'pier' && a.poly) { const X = a.poly.map((p) => p[0]), Z = a.poly.map((p) => p[1]); piers.push(Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)); }
    }
    for (let i = 0; i < piers.length; i += 4) if (x >= piers[i] && x <= piers[i + 1] && z >= piers[i + 2] && z <= piers[i + 3]) return w.deckAt(x, z);
    return null;
  }
  // הסיפון בנקודה: גשר, ואם אין — רציף
  function deckY(x, z) {
    const b = rF !== null ? rF(x, z) : Cy().heightOnRoad(x, z);
    return Number.isFinite(b) ? b : pierDeck(x, z);
  }
  const fnOf = (sys, key) => { const f = sys && typeof sys[key] === 'function' ? sys[key]() : null; return typeof f === 'function' ? f : null; };
  const api = {
    begin() { hF = fnOf(W(), 'heightFn'); rF = fnOf(Cy(), 'roadHeightFn'); },
    hole: null, // רק ב-?test (tests/player/unstuck.mjs): {x, z, r} — "בור" בקרקע, מדמה רכב שנפל מתחת לכביש
    height(x, z) {
      if (z < 0 && northKind(x, z) === 2) return rawH(x, z) + rough(x, z); // דרכי העפר של הצפון (r8-north)
      if (api.hole && (x - api.hole.x) ** 2 + (z - api.hole.z) ** 2 < api.hole.r * api.hole.r) return -80;
      if (tg && tg.inside(x, z)) return tg.height(x, z);
      const h = rawH(x, z);
      if (cur && cur.fakeFloor && cur.water != null && h >= cur.water - 0.02) return cur.water - 6;
      return h;
    },
    // סבב 4 (הקצאות): הגובה ב-n נקודות בבת אחת — B: [x, y, z, תוצאה] לכל נקודה. אותו חישוב כמו height, בלי לארוז את
    // הקואורדינטות והתוצאה בכל קריאה (12 גלגלים ו-8 נקודות גוף לכל רכב בפיזיקה המלאה בכל צעד)
    heights(B, n) {
      for (let i = 0; i < n; i++) B[i * 4 + 3] = api.height(B[i * 4], B[i * 4 + 2]);
    },
    // פעם אחת לרכב בצעד. out — אובייקט של הרכב לשימוש חוזר (r6-cpu: בלי הקצאה בכל צעד); בלי — אובייקט חדש
    info(x, z, y, out) {
      const o = out || {};
      o.nx = res.nx; o.ny = res.ny; o.nz = res.nz; o.mu = res.mu; o.surf = res.surf; o.bridge = res.bridge; o.water = res.water; o.fakeFloor = res.fakeFloor;
      if (tg && tg.inside(x, z)) {
        const n = tg.normal(x, z);
        o.nx = n[0]; o.ny = n[1]; o.nz = n[2];
        o.surf = tg.surface(x, z);
        o.mu = MU[o.surf] || 1;
        o.water = tg.water(x, z);
        o.bridge = null;
      } else {
        const w = W();
        const n = w.normalAt(x, z);
        if (n && Number.isFinite(n.y)) { o.nx = n.x; o.ny = n.y; o.nz = n.z; }
        const sf = w.surfaceAt(x, z) || 'ground';
        o.surf = sf;
        let water = null;
        if (sf === 'water' || w.isWater(x, z)) {
          const wl = Number(w.waterLevel(x, z)) || 0;
          const h = rawH(x, z);
          water = h < wl + 0.6 ? wl : wl + 0.3;
          o.fakeFloor = h >= water - 0.02;
        }
        o.water = water;
        const b = deckY(x, z);
        o.bridge = b != null && b > rawH(x, z) - 0.5 ? b : null;
        if (o.bridge != null && y != null && y > o.bridge - 1.5) o.water = null;
        o.mu = MU[sf] || 1;
        if (sf === 'water') o.mu = o.bridge == null ? MU.sand : 1; // על מזח או סיפון המעבורת — אחיזה רגילה
      }
      const wet = Number(ctx.api('render').wetness()) || 0;
      o.mu *= 1 - 0.17 * Math.max(0, Math.min(1, wet));
      cur = o;
      return o;
    },
    water(x, z) {
      if (tg && tg.inside(x, z)) return tg.water(x, z);
      return cur ? cur.water : null;
    },
    setCurrent(g) { cur = g || null; },
    // R5-09: הכביש הקרוב בנקודה הוא גשר? (world.nearestRoad → bridge) — להצבה (teleport/spawn), לא לכל צעד
    onBridgeRoad(x, z) {
      if (tg && tg.inside(x, z)) return false;
      const w = W();
      const r = w && w.nearestRoad ? w.nearestRoad(x, z, 12) : null;
      return !!(r && r.bridge);
    },
    // גובה הסיפון של גשר בנקודה (city.heightOnRoad), או null — לדגימה מתחת לכל גלגל (סבב 4: הרכב נוטה עם שיפוע הגשר)
    deck(x, z) {
      if (tg && tg.inside(x, z)) return null;
      return deckY(x, z);
    },
  };
  return api;
}
