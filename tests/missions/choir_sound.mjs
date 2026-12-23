#!/usr/bin/env node
// המקהלה המסונתזת של m29 (actions/ch56_choir_sound.js), ב-OfflineAudioContext של הדפדפן: שיא, עיוות, אורך, רצף, והתדר הבסיסי של כל תו מול התווים.
// שימוש: node tests/missions/choir_sound.mjs   (המאזין הוא מחשב — הבדיקה לא אומרת אם זה נעים לאוזן)
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
const srv = await serve(ROOT, 0), b = await chromium.launch(), p = await b.newPage();
await p.goto(srv.url + 'package.json');
const r = await p.evaluate(async () => {
  const C = await import('/src/systems/missions/actions/ch56_choir_sound.js'), out = {};
  const t0 = performance.now(), full = await C.renderChoir(); out.ms = Math.round(performance.now() - t0);
  const L = full.getChannelData(0), Rr = full.getChannelData(1), sr = full.sampleRate;
  out.dur = full.duration; out.peak = 0; out.nan = 0; let clip = 0, dc = 0;
  for (let i = 0; i < L.length; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); if (!(a >= 0)) out.nan++; if (a > out.peak) out.peak = a; if (a > 0.98) clip++; dc += L[i]; }
  out.clip = clip; out.dc = Math.abs(dc / L.length);
  const rms = (x, a, z) => { let s = 0; const i0 = Math.floor(a * sr), i1 = Math.floor(z * sr); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return Math.sqrt(s / (i1 - i0)); };
  out.rms = []; for (let t = 0; t < 48; t += 4) out.rms.push(+rms(L, t, t + 4).toFixed(3));
  let q = 0; for (let t = 0.3; t < 46.9; t += 0.25) if (rms(L, t, t + 0.25) < 0.01) q++; out.silent = q;
  out.tail = +rms(L, 49.2, 49.9).toFixed(4); out.end = +rms(L, 45, 47).toFixed(3);
  // גובה: כל קול לבד ויבש; מתאם עצמי מנורמל סביב כל התדרים 150–1200, בלי לדעת את התו מראש
  out.parts = [];
  for (let k = 0; k < 4; k++) {
    const d = (await C.renderChoir({ parts: [k], dry: true })).getChannelData(0), bad = []; let n = 0, worst = 0;
    for (const x of C.SCORE[k]) {
      if (x.d < 0.3) continue;
      const N = 2048, s0 = Math.floor((x.t + Math.min(0.28, x.d * 0.5) + 0.06) * sr), lo = Math.floor(sr / 1200), hi = Math.ceil(sr / 150), ac = [];
      for (let lag = lo; lag <= hi; lag++) { let s = 0, e1 = 0, e2 = 0; for (let i = 0; i < N; i++) { const a = d[s0 + i], c = d[s0 + i + lag]; s += a * c; e1 += a * a; e2 += c * c; } ac.push(s / Math.sqrt(e1 * e2 + 1e-12)); }
      const mx = Math.max(...ac); let j = ac.findIndex((v, i) => i > 0 && i < ac.length - 1 && v > mx * 0.93 && v >= ac[i - 1] && v >= ac[i + 1]); if (j < 1) j = ac.indexOf(mx);
      const y0 = ac[j - 1] ?? ac[j], y1 = ac[j], y2 = ac[j + 1] ?? ac[j], f = sr / (lo + j + (y0 - y2) / (2 * (y0 - 2 * y1 + y2) || 1)), cents = 1200 * Math.log2(f / C.hz(x.m));
      n++; if (Math.abs(cents) > worst) worst = Math.abs(cents); if (Math.abs(cents) > 35) bad.push([+x.t.toFixed(2), x.m, Math.round(f), Math.round(cents)]);
    }
    out.parts.push({ k, n, worst: Math.round(worst), bad: bad.slice(0, 5), nb: bad.length });
  }
  return out;
});
await b.close(); srv.close?.();
let fails = 0; const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
ok('השיא מתחת ל-0.9 (ולא חלש מדי)', r.peak < 0.9 && r.peak > 0.5, r.peak.toFixed(3));
ok('אין דגימות קטועות, NaN או היסט', !r.clip && !r.nan && r.dc < 0.005, `${r.clip} / ${r.nan} / ${r.dc.toFixed(5)}`);
ok('האורך 50 שנ׳, שרים עד הסוף, והזנב דועך', Math.abs(r.dur - 50) < 0.1 && r.end > 0.03 && r.tail < 0.01, `סוף ${r.end}, זנב ${r.tail}`);
ok('אין חורים של שקט בתוך השיר', r.silent <= 3, r.silent + ' · rms לכל 4 שנ׳: ' + r.rms.join(' '));
for (const q of r.parts) ok(`קול ${q.k + 1}: ${q.n} תווים בגובה הנכון (עד 35 סנט)`, !q.nb, `הסטייה הגדולה ${q.worst} סנט${q.nb ? ' ' + JSON.stringify(q.bad) : ''}`);
console.log('זמן רינדור כאן: ' + r.ms + ' מ"ש');
process.exit(fails ? 1 : 0);
