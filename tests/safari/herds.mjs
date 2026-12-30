#!/usr/bin/env node
// העדרים: כמה רואים מהדרך, אף חיה לא על המסלול או במים אחרי דקות של שיטוט, הגבעות להליכה, והחיבור לאלבום (photoList, photoShape).
import { ok, start } from './lib.mjs'; import { HERDS, LOOP, MOUNDS, WATERS, loopAt } from '../../src/shared/safari.js';
{ // חישוב בלבד: בכל נקודה, בשדה הראייה קדימה ועד 70 מ' — כמה קבוצות (רווח של 16 מ' ומעלה, או מין אחר)
  let good = 0, tot = 0, close = 0; for (let i = 0; i < LOOP.length; i += 3) { const p = LOOP[i], q = LOOP[(i + 2) % LOOP.length], h = Math.atan2(q[0] - p[0], q[1] - p[1]), g = []; let near = 99; for (const k in HERDS) for (const a of HERDS[k]) { const du = a.u - p[0], dv = a.v - p[1], d = Math.hypot(du, dv), w = Math.abs(((Math.atan2(du, dv) - h + 9.42478) % 6.28318) - 3.14159); if (d < 24) near = Math.min(near, d); if (d < 70 && w < 1) { if (!g.some((e) => e[0] === k && Math.hypot(e[1] - a.u, e[2] - a.v) < 16)) g.push([k, a.u, a.v]); } } tot++; if (g.length >= 2) good++; if (near < 24) close++; }
  ok('שתי קבוצות ומעלה בשדה הראייה לאורך הדרך', good / tot >= 0.95, `${good} מתוך ${tot} נקודות`); ok('חיה קרובה (עד 24 מ\') ברוב הדרך', close / tot >= 0.75, `${close} מתוך ${tot}`);
}
const T = await start({ viewport: { width: 480, height: 270 } }), { E } = T;
ok('רחוק מהפארק: האלבום לא מקבל חיות', (await E(() => { __S.out(); __S.go(1961 - 3880, 1720 - 2600); __S.draw(4); return __S.sf().photoList(1961, 1720, 5000).length; })) === 0);
const pos = async () => E(() => { const A = __S.sf().animals(); return A.map((a) => [a.kind, a.x - 3880, a.z - 2600]); }); await E(() => { __S.go(0, 86, Math.PI); __S.st(60); }); for (let i = 0; i < 5; i++) await T.step(1800); const L = await pos(), onRoad = L.filter((a) => loopAt(a[1], a[2]).d < 4.6), wet = L.filter((a) => a[0] !== 'hippo' && a[0] !== 'elephant' && WATERS.some((P) => ((a[1] - P.u) / P.a) ** 2 + ((a[2] - P.v) / P.b) ** 2 < 0.95));
ok('אחרי 2.5 דקות: אף חיה לא על המסלול', !onRoad.length, onRoad.slice(0, 4)); ok('ואף חיית יבשה לא במים', !wet.length, wet.slice(0, 4)); ok('יותר מ-120 חיות', L.length > 120, L.length);
const al = await E(() => { __S.go(51, 150, Math.PI); __S.draw(3); const s = __S.sf(), l = s.photoList(3931, 2750, 90), ks = Object.keys(s.names()), sh = ks.filter((k) => { const g = s.photoShape(k); return g && g.attributes.position.count > 60; }).length; return { n: l.length, bad: l.filter((a) => !(a.h > 0.2 && a.w > 0.2 && Number.isFinite(a.y))).length, sh, all: ks.length, none: s.photoShape('cat') }; });
ok('photoList: חיות מצוירות עם מידות', al.n > 6 && !al.bad, al); ok('photoShape לכל 12 המינים', al.sh === al.all && al.none === null, al.sh);
const md = await E((M) => { const [u, v, r, h] = M, S = __S, W = S.A('world'); S.go(u + r + 1.5, v, -Math.PI / 2); S.A('player').view(-Math.PI / 2, 0); S.T.input.hold('up'); let top = 0; for (let i = 0; i < 60; i++) { S.st(15); const p = S.pos(); top = Math.max(top, p.y - W.heightAt(p.x, p.z)); if (p.u < u - 1) break; } S.T.input.release('up'); return { top, u: S.pos().u, h, cu: u }; }, MOUNDS[0]);
ok('עולים ברגל על גבעה', md.top > md.h * 0.6 && md.u < md.cu + 2, md);
await T.end();
