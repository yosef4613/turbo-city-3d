#!/usr/bin/env node
// כמה מרוויחים בדיג לדקת משחק — סימולציה של המנוע עצמו (engine.js, fight.js, market.js), מול עבודה רגילה (מונית / משלוחים: ₪175 בדרגה 1, ₪210 בדרגה 5 — r5-econ, tests/economy/pace.mjs).
// סיבוב של 15 דקות: נסיעה, הליכה ומכירה — 3 דקות (כמו שנמדד ב-round.mjs), והשאר דיג. שחקן סביר: מגלגל, משחרר לפני האדום, מטה נגד הדג.
// node tests/fishing/income.mjs [--raw] (‎--raw — המחירים של המשחק הקודם, בלי המכפיל, השוק והמקום שמתרוקן)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './old.mjs';
import { createFishEngine, todOf } from '../../src/systems/fishing/engine.js';
import { createFight } from '../../src/systems/fishing/fight.js';
import { createRng } from '../../src/core/rng.js';
const J = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fishing', n + '.json'), 'utf8')), raw = process.argv.includes('--raw');
const species = J('species'), gear = J('gear'), sea = J('sea'), E = createFishEngine({ species, gear: raw ? { ...gear, pay: null } : gear }), PAY = gear.pay;
import * as M from '../../src/systems/fishing/market.js';
const HAND = { shore: 5.2, sea: 6.5 }; // שניות ידיים לכל דג, בלי ההמתנה והמאבק: הטלה, הכאה, הרמה, הדג ביד, לצידנית
export const G0 = gear; // (לכיוונון)
export function session(o, seed, minutes = 15, travel = o.travel || 3) {
  const rnd = createRng(seed).next, end = (minutes - travel) * 60; let t = 0, cost = 0, n = 0, lost = 0, bites = 0, waits = 0, grant = 0; const creel = [], market = raw ? null : M.createMarket(PAY), rest = raw ? null : M.createRest(PAY.rest);
  const S = o.water === 'sea', rod = E.rod(o.rod), bait = E.bait(o.bait), tools = new Set(o.tools || []);
  while (t < end) {
    const spot = o.spots[Math.floor(t / 60 / (o.stay || 99)) % o.spots.length], slow = rest ? rest.slow(spot.id, t) : 1;
    let w, c, f; const env = { hab: spot.hab, bottom: spot.depth, sea: { wind: 8, wave: 0.7, storm: false }, hour: 10, moving: false }, cfg = { rod: o.rod, bait: o.bait, weight: o.weight, depth: spot.depth, bottomMode: true };
    if (S) { w = E.seaWaitSec(cfg, env, rnd); if (w == null) return null; w = (1.5 + w * slow * (raw ? 1 : PAY.seaWait)) + E.effDepth(cfg, spot.depth, env.sea) / ((gear.weights.find((q) => q.id === o.weight).sink) * 1.6) + 0.9; c = E.seaCatch(cfg, env, rnd); } else { w = E.waitSec({ far: 0.6, tod: todOf(10) }, rnd) * slow; c = E.catchFish({ rod: o.rod, bait: o.bait, water: o.water, zone: 'pier' }, rnd); }
    waits += w; bites++; t += w; if (!bait.reuse) cost += bait.price / (bait.pack || 1);
    const pow = S ? E.species(c.id).sea.pow : 1, strong = tools.has('line-strong') ? 1.25 : 1; f = createFight({ kg: c.kg, pow, line: (S ? rod.line : rod.power) * strong, reelSpeed: rod.reelSpeed, dist: S ? Math.min(spot.depth, 70) + 9 : rod.throw * 0.6, cap: S ? rod.cap : rod.throw * 2 + 14, shore: !S, wave: S ? 0.7 : 0, rnd });
    let hold = false; for (let slips = 0; ;) { while (!f.done && f.t < 180) { hold = f.T < (o.sloppy ? (hold ? 1.02 : 0.9) : hold ? 0.8 : 0.62); f.step(1 / 30, { reel: hold, side: o.sloppy ? 0 : f.big ? -Math.sign(f.side) : 0 }); } if (!S && f.done === 'landed' && c.kg > 4 && !tools.has('net') && rnd() < 0.4) { if (rnd() < 1 / 3) { f.done = 'lost'; break; } f.slip(); slips++; continue; } break; }
    t += f.t + (S ? HAND.sea : HAND.shore) / (f.done === 'landed' ? 1 : 2); if (f.done !== 'landed') { lost++; continue; }
    n++; if (rest) rest.take(spot.id, t); const v = c.value; if (c.keep) creel.push({ id: c.id, value: v }); else grant += market ? v * market.apply([{ id: c.id, value: v }], 9 + t / 60, true)[0] : v;
  }
  const rate = (o.rate || 1) * (tools.has('scale') ? 1.05 : 1), k = market ? market.apply(creel, 9 + end / 60, true) : null, sold = creel.reduce((a, r, i) => a + Math.floor(r.value * rate * (k ? k[i] : 1)), 0), rent = S ? (o.boat.price / (sea.rental.slow || 1)) * (end / 60) : 0;
  return { gross: (sold + grant) / minutes, net: (sold + grant - cost) / minutes, after: (sold + grant - cost - rent) / minutes, n: n / (end / 60), lost: lost / bites, wait: waits / bites, gap: end / bites, big: Math.max(0, ...creel.map((r) => r.value)) };
}
const sp = (id) => sea.spots.find((s) => s.id === id), B = (id) => sea.boats.find((b) => b.id === id), P = [{ id: 'a' }, { id: 'b' }];
export const TIERS = [
  ['מתחיל: חכה טלסקופית ולחם, במזח', { water: 'shore', rod: 'rod-l1', bait: 'bait-bread', spots: P, stay: 6 }],
  ['מתחיל: חכה טלסקופית ולחם, בבריכה', { water: 'pond', rod: 'rod-l1', bait: 'bait-bread', spots: P, stay: 6 }],
  ['מתחיל: חכת מצוף ותולעת ים', { water: 'shore', rod: 'rod-l2', bait: 'bait-sea-worm', spots: P, stay: 6 }],
  ['מתחיל שלא משחרר בזמן ולא מטה', { water: 'shore', rod: 'rod-l1', bait: 'bait-bread', spots: P, stay: 6, sloppy: true }],
  ['מתחיל שעומד כל הזמן במקום אחד, 45 דק׳', { water: 'shore', rod: 'rod-l1', bait: 'bait-bread', spots: [P[0]], minutes: 45 }],
  ['בינוני: חכת קרבון, פלאג, רשת ומשקל', { water: 'shore', rod: 'rod-l3', bait: 'lure-coast-plug', spots: P, stay: 6, tools: ['net', 'scale'] }],
  ['בינוני: חכת תחתית, מקרל, רשת ומשקל', { water: 'shore', rod: 'rod-l4', bait: 'bait-mackerel', spots: P, stay: 6, tools: ['net', 'scale'] }],
  ['טוב: חכת חוף ארוכה, סרדין, כל הציוד', { water: 'shore', rod: 'rod-l5', bait: 'bait-sea-chunk', spots: P, stay: 6, tools: ['net', 'scale', 'line-strong'] }],
  ['ים: "שחף", ג׳יג, השונית והמדף', { water: 'sea', rod: 'SR-JIG', bait: 'sea-jig', weight: 'w150', spots: [sp('SEA-1'), sp('SEA-2')], stay: 6, travel: 4, boat: B('shahaf'), tools: ['scale'] }],
  ['ים עמוק: "אלבטרוס", דגיג חי, התעלה', { water: 'sea', rod: 'SR-TROLL', bait: 'sea-live', weight: 'w300', spots: [sp('SEA-3'), sp('SEA-4')], stay: 6, travel: 5, boat: B('albatros'), tools: ['scale', 'net', 'line-strong'] }],
  ['ים עמוק: "אלבטרוס", חכת עומק, מים כחולים', { water: 'sea', rod: 'SR-DEEP', bait: 'sea-live', weight: 'w600', spots: [sp('SEA-4'), sp('SEA-5')], stay: 6, travel: 5, boat: B('albatros'), tools: ['scale', 'net', 'line-strong'] }],
];
export function table(N = 400) { return TIERS.map(([name, o]) => { const L = Array.from({ length: N }, (_, i) => session(o, i + 1, o.minutes || 15)), a = (k) => L.reduce((s, r) => s + r[k], 0) / N, nets = L.map((r) => r.net).sort((x, y) => x - y); return { name, gross: a('gross'), net: a('net'), after: a('after'), lo: nets[Math.floor(N * 0.1)], hi: nets[Math.floor(N * 0.9)], n: a('n'), lost: a('lost'), wait: a('wait'), gap: a('gap'), big: a('big') }; }); }
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) for (const r of table()) console.log(`${r.name.padEnd(42)} ₪${r.net.toFixed(0).padStart(4)} לדקה (${r.lo.toFixed(0)}–${r.hi.toFixed(0)}) · אחרי סירה ₪${r.after.toFixed(0)} · ${r.n.toFixed(1)} דגים בדקת דיג · ברחו ${(r.lost * 100).toFixed(0)}% · נגיסה כל ${r.gap.toFixed(0)} שנ׳ (המתנה ${r.wait.toFixed(1)}) · היקר ביותר ₪${r.big.toFixed(0)}`);
