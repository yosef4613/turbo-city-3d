/* ===== quarry/world/weather.js — מזג האוויר: מכונת מצבים ומספרים (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 074c_weather01.js (WEATHER — המצב, הזרע, המשבצות והמעבר) ו-074e_world_weather.js (WXV — הערכים שרואים,
   המעבר ההדרגתי, השלוליות, הרוח והגלים). בלי ציור ובלי עונות (PLAN — גרסה 2): משקלי הקיץ בלבד.
   מכונת המצבים: הזמן מחולק למשבצות של 3 שעות משחק. לכל משבצת — מצב מהזרע (דטרמיניסטי: אותו זרע → אותה תחזית), רוח (עוצמה וכיוון),
   עננות וגשם. בתחילת כל משבצת — מעבר רך מהמשבצת הקודמת במשך שעה וחצי (smoothstep). force(kind) — כופה מצב (משימה: "הסערה").
   חדש כאן (PLAN סעיף 2: "נשאר: יום ולילה, גשם, ערפל"): המצב 'fog' — ערפל בוקר: משקל גבוה במשבצות שמתחילות בין 03:00 ל-09:00,
   ונמוך בשאר היום; והמספר visibility (מטרים) לכל מצב — לערפל של three.js. ===== */
import { clamp } from './daynight.js';

export const SEG = 3, BLEND = 1.5;
export const KINDS = ['clear', 'cloudy', 'rain', 'wind', 'fog'];
export const HE = { clear: 'בהיר', cloudy: 'מעונן', rain: 'גשום', wind: 'סוער — רוח חזקה', fog: 'ערפל' };
/** משקלי הקיץ של המקור (clear .62, cloudy .22, rain .04, wind .12), ועכשיו גם ערפל: fogMorning — במשבצות של הבוקר, fogDay — בשאר */
export const WEIGHTS = { clear: .62, cloudy: .22, rain: .04, wind: .12, fogMorning: .22, fogDay: .015 };
/** טווח הרוח (מ׳/שנ׳), העננות והגשם (0–1) לכל מצב — מהמקור; fog ו-visibility — חדשים */
export const WIND = { clear: [4, 10], cloudy: [7, 14], rain: [12, 22], wind: [20, 32], fog: [1, 4] };
export const CLOUD = { clear: .08, cloudy: .7, rain: .95, wind: .45, fog: .55 };
export const RAIN = { clear: 0, cloudy: 0, rain: 1, wind: .15, fog: 0 };
export const FOG = { clear: 0, cloudy: .1, rain: .35, wind: 0, fog: 1 };
export const VISIBILITY = { clear: 6000, cloudy: 4000, rain: 1500, wind: 5000, fog: 220 };

export function createWeather(opt) {
  const ST = { seed: (opt && opt.seed) >>> 0 || 20261108, override: null };
  const rnd = (a, b) => { let h = Math.imul(ST.seed ^ Math.imul(a + 1, 2654435761), 1597334677) ^ Math.imul(b + 7, 374761393); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
  function pick(i) { const h0 = ((i * SEG) % 24 + 24) % 24, fog = h0 >= 3 && h0 < 9 ? WEIGHTS.fogMorning : WEIGHTS.fogDay;
    const w = { clear: WEIGHTS.clear, cloudy: WEIGHTS.cloudy, rain: WEIGHTS.rain, wind: WEIGHTS.wind, fog }, sum = Object.values(w).reduce((a, b) => a + b, 0);
    const r = rnd(i, 1) * sum; let acc = 0; for (const k of KINDS) { acc += w[k]; if (r < acc) return k } return 'clear' }
  function cell(i) { const kind = ST.override || pick(i), [a, b] = WIND[kind], wind = a + (b - a) * rnd(i, 2), dir = rnd(Math.floor(i / 4), 3) * Math.PI * 2 + (rnd(i, 4) - .5) * .8;
    return { kind, wind, dir, cloud: CLOUD[kind], rain: RAIN[kind], fog: FOG[kind], vis: VISIBILITY[kind] } }
  /** המצב בזמן מוחלט (H — שעות משחק מתחילת יום 1): kind (החצי הראשון של המעבר — הקודם), from / next, t (0–1 של המעבר), wind, dir (רדיאנים), cloud, rain, fog, vis */
  function atAbs(H) { const i = Math.floor(H / SEG), f = (H - i * SEG) / SEG, cur = cell(i), prev = cell(i - 1), u = Math.min(1, f * SEG / BLEND), e = u * u * (3 - 2 * u), mix = (a, b) => a + (b - a) * e;
    let d = cur.dir - prev.dir; d = Math.atan2(Math.sin(d), Math.cos(d));
    return { kind: e < .5 ? prev.kind : cur.kind, next: cur.kind, from: prev.kind, t: +e.toFixed(3), wind: +mix(prev.wind, cur.wind).toFixed(1), dir: prev.dir + d * e,
      cloud: +mix(prev.cloud, cur.cloud).toFixed(2), rain: +mix(prev.rain, cur.rain).toFixed(2), fog: +mix(prev.fog, cur.fog).toFixed(2), vis: Math.round(Math.exp(mix(Math.log(prev.vis), Math.log(cur.vis)))),
      he: HE[e < .5 ? prev.kind : cur.kind], cell: i, seed: ST.seed } }
  const at = (day, hour) => atAbs((Math.max(1, day | 0) - 1) * 24 + (+hour || 0));
  /** תחזית: המצבים של המשבצות הבאות (לרדיו: "מחר — גשם") */
  function forecast(H, n) { const i0 = Math.floor(H / SEG), out = []; for (let k = 0; k < (n || 8); k++) { const s = cell(i0 + k); out.push({ fromH: (i0 + k) * SEG, kind: s.kind, he: HE[s.kind], wind: +s.wind.toFixed(1) }) } return out }
  function audit() { let bad = 0, jump = 0; for (let H = 0; H < 24 * 14; H += .25) { const a = atAbs(H), b = atAbs(H + .25); if (!KINDS.includes(a.kind)) bad++; if (Math.abs(a.wind - b.wind) > 6) jump++ }
    const cnt = {}; for (let i = 0; i < 400; i++) { const k = pick(i); cnt[k] = (cnt[k] || 0) + 1 } return { ok: !bad && !jump, bad, jump, count: cnt, seed: ST.seed } }

  /** הערכים שרואים (WXV): הולכים אל המצב בהדרגה (k = 1 − e^(−dt/2.2) — כ-6 שניות), גם כשכופים מצב.
      wet — הכביש הרטוב / השלוליות: מתמלא בכ-20 שנ׳ של גשם (rain > 0.3), מתייבש בכ-70 (בקצב השעון 0.5);
      windGain = clamp(0.55 + wind/16, 0.6, 2.6) — לעשן, לדגלים, לעצים; waveGain = clamp(0.8 + max(0, wind − 8)/11, 0.8, 2.6) — לגלים;
      hurry — rain > 0.35 (במקור: הולכי הרגל ממהרים). tick(dt שניות אמיתיות, H שעות משחק, rate דקות לשנייה) */
  function createVisual() {
    const V = { cloud: .08, rain: 0, wind: 6, dir: 0, fog: 0, vis: 6000 }, X = { v: V, wet: 0, windGain: 1, waveGain: 1, hurry: false, kind: 'clear' };
    X.tick = function (dt, H, rate) { dt = clamp(dt, 0, 1); const W = atAbs(H), k = 1 - Math.exp(-dt / 2.2); X.kind = W.kind;
      for (const q of ['cloud', 'rain', 'wind', 'fog']) V[q] += (W[q] - V[q]) * k; V.vis = Math.exp(Math.log(V.vis) + (Math.log(W.vis) - Math.log(V.vis)) * k);
      let dd = W.dir - V.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); V.dir += dd * k;
      const gw = dt * (rate || .5) / .5; X.wet = clamp(X.wet + (V.rain > .3 ? gw * V.rain / 20 : -gw / 70), 0, 1);
      X.windGain = clamp(.55 + V.wind / 16, .6, 2.6); X.waveGain = clamp(.8 + Math.max(0, V.wind - 8) / 11, .8, 2.6); X.hurry = V.rain > .35; return X };
    return X;
  }
  return { at, atAbs, forecast, audit, createVisual, KINDS, HE, state: ST, setSeed: s => { ST.seed = s >>> 0 }, force: k => { ST.override = KINDS.includes(k) ? k : null },
    save: () => ({ v: 1, seed: ST.seed, force: ST.override }), load: o => { if (o && o.v === 1) { ST.seed = o.seed >>> 0 || ST.seed; ST.override = KINDS.includes(o.force) ? o.force : null } } };
}
