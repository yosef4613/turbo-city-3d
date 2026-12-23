// הים העמוק — חישוב נקי (בלי three, בלי DOM): עומק, הים והרוח, מי נושך ובאיזה סיכוי, גודל ומחיר, השכרה, ומבחן הסירה.
// המקור: quarry/fishing/old/074a_F3_fish3.js — ‏depthAt, seaAt, weights/odds, pickSize, makeRow, effDepth, biteWait, rent/closeRental, EXAM.
// tests/fishing/sea_model.mjs בודק אותו ב-Node.
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
export const KNOT = 0.5144; // מ"ש לקשר
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const kgText = (kg) => (kg < 1 ? Math.round(kg * 1000) + ' ג׳' : (kg < 10 ? kg.toFixed(1) : Math.round(kg)) + ' ק״ג');
export const SPOT_R = 26; // רדיוס הנקודה (הלהקה) — מ'

export function createModel(D, env = {}) {
  const height = env.heightAt || (() => -22);
  const spots = D.spots, B = D.marina.basin;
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
  function reach(cfg, S) { // כמה עמוק אפשר להגיע עם המשקולת והחכה
    const w = D.weights[cfg.weight], drift = 1 - cl((S.wind - 8) * 0.025 + (S.wave - 0.6) * 0.12, 0, 0.5);
    return Math.max(1, Math.round(Math.min(cfg.weight === 'w0' ? w.max : w.max * drift, D.rods[cfg.rod].cap * 0.9)));
  }
  const effDepth = (cfg, bottom, S) => Math.max(1, Math.min(cfg.bottom ? bottom : cfg.depth, bottom, reach(cfg, S)));
  // המלצה: כבדה מספיק כדי להגיע, ולא יותר; אם שום משקולת לא מגיעה — הכבדה ביותר
  function advise(boat, spot, bottom, S, have) {
    const rods = boat.rods, has = (b) => !have || have(b) > 0, T = spot ? spot.hab : 'none';
    const rod = bottom > 150 && rods.includes('SR-DEEP') ? 'SR-DEEP' : (T === 'open' || T === 'blue') && rods.includes('SR-TROLL') ? 'SR-TROLL' : 'SR-JIG';
    const order = T === 'reef' ? ['sea-live', 'sea-strip', 'sea-sardine', 'sea-jig'] : T === 'shelf' ? ['sea-jig', 'sea-sardine'] : bottom > 150 ? ['sea-strip', 'sea-live', 'sea-sardine', 'sea-jig'] : ['sea-live', 'sea-jig', 'sea-strip'];
    const bait = order.find((b) => (b in boat.baits || (have && have(b) > 0)) && has(b)) || 'sea-jig';
    let weight = boat.weights[boat.weights.length - 1];
    for (const w of boat.weights) if (w !== 'w0' && reach({ weight: w, rod }, S) >= Math.min(bottom, 200)) { weight = w; break; }
    return { rod, bait, weight, bottom: true, depth: Math.round(bottom * 0.85), tool: boat.tools.includes('gaff') ? 'gaff' : 'net' };
  }

  // ---------- מי נושך ----------
  // c: { spot, bottom, sea, hour, knots } — המקום, הקרקעית, הים, השעה, ומהירות הסירה (טרולינג 3–6 קשר)
  function weights(cfg, c) {
    const hab = c.spot ? c.spot.hab : 'none', T = tod(c.hour), rod = D.rods[cfg.rod], dep = c.depth ?? effDepth(cfg, c.bottom, c.sea), key = D.baits[cfg.bait].key, S = c.sea;
    const troll = c.knots >= 2.6 && c.knots <= 6.6;
    return D.fish.map((q) => {
      let w = (hab === 'none' ? 0.6 : q.hab[hab] || 0) * (q.b[key] || 0), why = '';
      if (!w) return { q, w: 0, why: 'לא במקום הזה או בפיתיון הזה' };
      const d = q.dn && T === 'night' ? q.dn : q.d;
      if (q.bot) {
        if (!(c.bottom >= d[0] && c.bottom <= d[1])) { w *= 0.05; why = 'הקרקעית לא בעומק שלו'; } else if (dep < c.bottom - 8) { w *= 0.08; why = 'צריך להגיע לקרקעית'; }
      } else if (dep < d[0] || dep > d[1]) { w *= 0.07; why = `נמצא ב-${d[0]}–${d[1]} מ׳`; }
      if (rod.cls < (q.rodN && T === 'night' ? q.rodN : q.rod)) { w *= 0.3; why = why || 'צריך חכה כבדה יותר'; }
      if (q.tod === 'dawn' && T === 'dawn') w *= 1.7; else if (q.tod === 'night') w *= T === 'night' ? 1.9 : 0.55; else if (q.tod === 'day' && T === 'day') w *= 1.3; else if (T === 'night') w *= 0.6;
      if (S.wave < 0.5 && !q.bot) w *= 0.8; else if (S.wave < 1.6) w *= 1.2; else w *= 0.6;
      if (cfg.weight === 'w0') { if (key === 'plug' && troll && !q.bot) w *= 2.2; else w *= 0.25; }
      if (key === 'jig') w *= 0.55 + 0.9 * cl(c.jig ?? 0.6, 0, 1); // ג'יג שלא מקפיצים — כמעט לא מושך
      return { q, w, why };
    });
  }
  function odds(cfg, c) {
    const r = weights(cfg, c), sum = r.reduce((n, x) => n + x.w, 0) || 1;
    return r.map((x) => ({ ...x, pct: (100 * x.w) / sum })).sort((a, b) => b.pct - a.pct);
  }
  // כמה זמן עד הנשיכה (שנ'), ומי. rnd — פונקציה 0..1. מקור: TUNE.w0 2.2, w1 4.4
  function bite(cfg, c, rnd) {
    const r = weights(cfg, c), sum = r.reduce((n, x) => n + x.w, 0);
    if (sum < 0.05) return { none: true, sec: 9 };
    let k = rnd() * sum, q = r[0].q;
    for (const x of r) { k -= x.w; if (k <= 0 && x.w > 0) { q = x.q; break; } }
    return { q, sec: (2.2 + rnd() * 4.4) / cl(sum / 14, 0.35, 1.7), sum };
  }
  function pickSize(cfg, rnd) {
    const o = D.sizes.odds[D.rods[cfg.rod].cls].slice(), key = D.baits[cfg.bait].key;
    if (key === 'live' || key === 'chunk') { o[0] -= 8; o[2] += 5; o[3] += 3; }
    let r = rnd() * 100;
    for (let i = 0; i < 4; i++) { r -= o[i]; if (r <= 0) return i; }
    return 1;
  }
  function makeFish(q, si, rnd) {
    const len = Math.max(12, Math.round(q.base * D.sizes.scale[si] * (0.88 + rnd() * 0.22))), kg = q.k * (len / 100) ** 3;
    return { id: q.id, name: q.name, size: si, len, kg: +kg.toFixed(kg < 10 ? 2 : 1), value: Math.max(8, Math.round((q.value * D.sizes.value[si] * len) / q.base)), keep: q.keep !== false, pow: q.pow };
  }
  // הרמה לסירה: רשת עד 15 ק"ג, גאף לגדולים. הכלי לא מתאים — חצי מהפעמים הדג נופל ליד הסירה (מקור: ‎.55)
  function landing(boat, fish, rnd) {
    const ok = (t) => boat.tools.includes(t) && fish.kg <= D.tools[t].max;
    const tool = ok('net') ? 'net' : ok('gaff') ? 'gaff' : boat.tools[boat.tools.length - 1] || 'net';
    const good = ok(tool);
    return { tool, good, ok: good || rnd() >= 0.55 };
  }

  // ---------- השכרה (שעות של שעון המשחק) ----------
  const price = (boat, hours) => boat.price * hours;
  function settle(boat, rental, nowMin, why) {
    const over = Math.max(0, nowMin - rental.from - rental.hours * 60), extra = Math.ceil(over / 60 - 1e-6) * boat.price, fee = why === 'berth' ? 0 : D.rental.leaveFee;
    return { over: Math.round(over), extra: Math.max(0, extra), fee, sum: Math.max(0, extra) + fee };
  }
  const leftMin = (r, nowMin) => r.from + r.hours * 60 - nowMin;

  return { D, spots, inBasin, nearSpot, depthAt, seaState, seaText, tod, reach, effDepth, advise, weights, odds, bite, pickSize, makeFish, landing, price, settle, leftMin };
}

// ================= מבחן הסירה (LIC-10) =================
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
      if (basin && kn > D.marina.knots * 1.15) { E.slow += dt; if (E.slow > 1.5) return fail('מהירות מעל 5 קשר במרינה'); } else E.slow = Math.max(0, E.slow - dt);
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
