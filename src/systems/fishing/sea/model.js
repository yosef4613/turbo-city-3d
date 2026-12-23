// הים העמוק — חישוב נקי (בלי three, בלי DOM): עומק, הים והרוח, המלצת ציוד, השכרה, ומבחן הסירה. הדגים עצמם — engine.js.
// המקור: quarry/fishing/old/074a_F3_fish3.js — ‏depthAt, seaAt, defaultCfg, rent/closeRental, EXAM.
// tests/fishing/sea_model.mjs בודק אותו ב-Node.
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
export const KNOT = 0.5144; // מ"ש לקשר
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const SPOT_R = 26; // רדיוס הנקודה (הלהקה) — מ'

export function createModel(D, env = {}) {
  const height = env.heightAt || (() => -22);
  const spots = D.spots, B = D.marina.basin, eng = env.engine;
  const inBasin = (x, z) => x > B[0] && x < B[2] && z > B[1] && z < B[3];

  function nearSpot(x, z, r = SPOT_R) {
    let best = null, bd = r;
    for (const s of spots) { const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  // העומק במפת הים: הקרקעית האמיתית של העולם (עד 22 מ'), וליד נקודת דיג — השונית / הקניון שלה. גל קטן בקרקעית, שהסונאר לא יהיה קו ישר
  function depthAt(x, z) {
    let d = Math.max(0.4, -height(x, z));
    for (const s of spots) {
      const r = Math.hypot(x - s.x, z - s.z);
      if (r < 260) { const f = r < SPOT_R ? 1 : Math.exp(-((r - SPOT_R) ** 2) / (2 * 75 * 75)); d = lerp(d, s.depth, f); }
    }
    const bump = Math.sin(x * 0.21 + z * 0.08) * 0.5 + Math.sin(z * 0.17 - x * 0.05) * 0.5, reef = nearSpot(x, z, 90);
    return Math.max(0.4, d * (1 + bump * (reef && reef.hab === 'reef' ? 0.07 : 0.018)));
  }

  // הים: מזג האוויר של המשחק (render/weather.js PRESETS: wind 0.15–1, swell 0–1) → קשרים ומטרים, כמו seaAt הישן
  function seaState(w) {
    const wind = Math.round(cl((w.wind ?? 0.35) * 26 + (w.gust || 0), 2, 34) * 10) / 10, storm = w.kind === 'storm';
    const wave = Math.round(cl(0.15 + wind * 0.055 + (w.swell || 0) * 1.2, 0.1, 3.6) * 10) / 10;
    const sky = { clear: 'בהיר', cloudy: 'מעונן', rain: 'גשום', fog: 'ערפל', storm: 'סוער' }[w.kind] || 'בהיר';
    return { wind, wave, storm, sky, kind: w.kind, dir: w.dir ?? 2.0 };
  }
  function seaText(S) {
    if (S.storm) return 'סערה: גלים גבוהים והחוט נקרע בקלות. חוזרים למרינה.';
    const a = S.wave >= 1.8 ? 'ים גבוה: יותר דגים בורחים, וצריך משקולת כבדה.' : S.wave >= 0.9 ? 'גלים בינוניים: הדגים פעילים.' : 'ים שקט: קל לדוג.';
    return S.wind >= 14 ? a + ' הרוח סוחפת את הסירה.' : a;
  }
  const tod = (h) => (h >= 20 || h < 5 ? 'night' : (h >= 5 && h < 8) || (h >= 17 && h < 20) ? 'dawn' : 'day');

  // ---------- הפיתיון והעומק ----------
  // מי נושך, מתי וכמה גדול — engine.js של מכונה 84 (אותן נוסחאות מהמקור); כאן רק מה שתלוי בסירה ובמקום
  const cfgOf = (c) => ({ rod: c.rod, bait: c.bait, weight: c.weight, depth: c.depth, bottomMode: c.bottom });
  const reach = (cfg, S) => eng.effDepth({ ...cfgOf(cfg), bottomMode: true }, 9999, S); // כמה עמוק אפשר להגיע עם המשקולת והחכה
  const effDepth = (cfg, bottom, S) => Math.round(eng.effDepth(cfgOf(cfg), bottom, S));
  const envOf = (c) => ({ hab: c.spot ? c.spot.hab : null, bottom: c.bottom, sea: c.sea, hour: c.hour, moving: c.knots >= 2.6 && c.knots <= 6.6 });
  // המלצה: קלה ככל שאפשר, כל עוד מגיעים לקרקעית; אם שום משקולת לא מגיעה — הכבדה ביותר
  function advise(boat, spot, bottom, S, have) {
    const rods = boat.rods, has = (b) => (have ? have(b) > 0 : b in boat.baits), T = spot ? spot.hab : 'none';
    const rod = bottom > 150 && rods.includes('SR-DEEP') ? 'SR-DEEP' : (T === 'open' || T === 'blue') && rods.includes('SR-TROLL') ? 'SR-TROLL' : 'SR-JIG';
    const order = T === 'reef' ? ['sea-live', 'sea-mackerel', 'sea-sardine', 'sea-jig'] : T === 'shelf' ? ['sea-jig', 'sea-sardine'] : bottom > 150 ? ['sea-mackerel', 'sea-live', 'sea-sardine', 'sea-jig'] : ['sea-live', 'sea-jig', 'sea-mackerel'];
    const bait = order.find(has) || 'sea-jig';
    let weight = boat.weights[boat.weights.length - 1];
    for (const w of boat.weights) if (w !== 'w0' && reach({ weight: w, rod, bait }, S) >= bottom) { weight = w; break; }
    return { rod, bait, weight, bottom: true, depth: Math.round(bottom * 0.85) };
  }
  const odds = (cfg, c) => eng.seaOdds(cfgOf(cfg), envOf(c));
  // שניות עד הנשיכה, או null. ג'יג שלא מקפיצים (jig ‏0..1) כמעט לא מושך
  function bite(cfg, c, rnd) {
    const s = eng.seaWaitSec(cfgOf(cfg), envOf(c), rnd);
    if (s == null) return null;
    const still = cfg.weight === 'w0' && !envOf(c).moving ? 3 : 1; // רפלה בלי שיט — כמעט לא שוחה
    return 1.5 + s * still * (eng.bait(cfg.bait).key === 'jig' ? 2.1 - 1.5 * cl(c.jig ?? 0.6, 0, 1) : 1);
  }
  function catchFish(cfg, c, rnd) { const f = eng.seaCatch(cfgOf(cfg), envOf(c), rnd); return f ? { ...f, pow: (eng.species(f.id).sea || {}).pow || 1 } : null; }
  // הרמה לסירה: רשת עד 15 ק"ג, גאף לגדולים. הכלי לא מתאים — חצי מהפעמים הדג נופל ליד הסירה (מקור: ‎.55)
  const MAX = { net: 15, gaff: 400 };
  // own — רשת הרמה גדולה שקנו: עד 40 ק"ג גם בסירה בלי גאף
  function landing(boat, fish, rnd, own = false) {
    const ok = (t) => boat.tools.includes(t) && fish.kg <= (own && t === 'net' ? 40 : MAX[t]), tool = ok('net') ? 'net' : ok('gaff') ? 'gaff' : boat.tools[boat.tools.length - 1] || 'net', good = ok(tool);
    return { tool, good, ok: good || rnd() >= 0.55 };
  }

  // ---------- השכרה (שעות של שעון המשחק) ----------
  const price = (boat, hours) => boat.price * hours;
  function settle(boat, rental, nowMin, why) {
    const over = Math.max(0, nowMin - rental.from - rental.hours * 60), extra = Math.ceil(over / 60 - 1e-6) * boat.price, fee = why === 'berth' ? 0 : D.rental.leaveFee;
    return { over: Math.round(over), extra: Math.max(0, extra), fee, sum: Math.max(0, extra) + fee };
  }
  const leftMin = (r, nowMin) => r.from + r.hours * 60 - nowMin;

  return { D, spots, inBasin, nearSpot, depthAt, seaState, seaText, tod, reach, effDepth, advise, odds, bite, catchFish, landing, price, settle, leftMin };
}

// ================= מבחן הסירה (BOAT-B) =================
// השערים לפי הסדר, עד 4 דקות, בלי פגיעה, באגן עד 5 קשר, ולא יוצאים מהמסלול יותר מ-3 שניות. מצב נקי: step(dt, boat) → אירוע
export function createExam(D, model) {
  const X = D.exam, E = { phase: 'run', next: 0, t: 0, slow: 0, out: 0, why: null, px: null, pz: null };
  const fail = (why) => { E.phase = 'failed'; E.why = why; return { type: 'fail', why }; };
  return {
    state: E,
    left: () => Math.max(0, X.limit - E.t),
    hit(what) { return E.phase === 'run' ? fail('הסירה נגעה ב' + what) : null; },
    step(dt, b) {
      if (E.phase !== 'run') return null;
      E.t += dt;
      if (E.t > X.limit) return fail('הזמן נגמר');
      const basin = model.inBasin(b.x, b.z), kn = Math.abs(b.speed) / KNOT;
      if (basin && kn > D.marina.knots * 1.5) { E.slow += dt; if (E.slow > 3) return fail('מהירות מעל 5 קשר במרינה'); } else E.slow = Math.max(0, E.slow - dt);
      const Q = X.box, inside = basin || (b.x > Q[0] && b.x < Q[2] && b.z > Q[1] && b.z < Q[3]);
      if (!inside) { E.out += dt; if (E.out > X.outSec) return fail('יצאת ממסלול המבחן'); } else E.out = 0;
      let ev = null;
      const g = X.gates[E.next];
      if (g && E.px != null) {
        // חציית הקו של השער בכיוון הנכון: s — לאורך הכיוון, w — הסטייה מהאמצע
        const fx = Math.sin(g.h), fz = -Math.cos(g.h), s0 = (E.px - g.x) * fx + (E.pz - g.z) * fz, s1 = (b.x - g.x) * fx + (b.z - g.z) * fz;
        if (s0 < 0 && s1 >= 0) {
          const k = s0 / (s0 - s1), w = (E.px + (b.x - E.px) * k - g.x) * Math.cos(g.h) + (E.pz + (b.z - E.pz) * k - g.z) * Math.sin(g.h);
          if (Math.abs(w) <= X.width / 2) { E.next++; ev = { type: 'gate', n: E.next, all: E.next >= X.gates.length }; }
          else if (Math.abs(w) < 60) ev = { type: 'missed', n: E.next + 1 }; // עברו לידו: לא נכשלים — מסתובבים וחוזרים אליו
        }
      }
      E.px = b.x; E.pz = b.z;
      return ev;
    },
    finish() { const ok = E.phase === 'run' && E.next >= X.gates.length; E.phase = ok ? 'passed' : 'failed'; if (!ok && !E.why) E.why = `עברת ${E.next} מתוך ${X.gates.length} שערים`; return { ok, why: ok ? null : E.why, sec: Math.round(E.t) }; },
  };
}
