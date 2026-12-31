#!/usr/bin/env node
// מהירות בתוך הטרמינל: שתי בניות זו מול זו, לסירוגין, מאותם מקומות. node tests/airport/terminal_perf.mjs <dist בסיס> <dist חדש> [סבבים=4] [איכות=low]
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const [A, B, rounds = 4, q = 'low'] = process.argv.slice(2);
const SPOTS = [['כניסה', -5, 2.6, Math.PI - 0.22, 0], ["צ'ק-אין", -40, 12, 2.6, 0], ['בידוק', 1.2, 19.4, Math.PI + 0.4, 0], ['חנויות', -62, 40.5, -0.42, 0], ['שערים', -20, 41, 2.4, 0], ['מזון', 124, 40.5, 0.25, 0], ['גבולות', 50, 46, 0.72, 1], ['כבודה', 76, 46.5, 0.95, 1], ['סרט', 104.2, 36.5, 1.8, 1], ['יציאה', 141, 12.5, -1.01, 1]];
const med = (a) => Math.min(...a); // המינימום: הרעש של המחשב רק מוסיף זמן
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const P = [];
await Promise.all([A, B].map(async (d, i) => {
  const s = await serve(d, 0), page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(120000);
  await page.goto(s.url + `?test&nosave&nomenu&quality=${q}&tod=12`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.evaluate(() => { const T = window.__TC3D, p = T.api('player'); T.step(5); if (p.mode() === 'drive') { p.exit(); T.step(40); } const tm = T.api('city').terminal(), d = tm.door(); p.teleport(d.x, d.z, Math.PI); T.step(5); tm.enter(); });
  await page.waitForFunction(() => { window.__TC3D.step(1); return window.__TC3D.api('city').terminal().inside(); }, null, { polling: 300 }); P[i] = { page, s };
}));
const R = [0, 1].map(() => SPOTS.map(() => ({ gpu: [], cpu: [] })));
for (let r = 0; r < +rounds; r++) for (let k = 0; k < SPOTS.length; k++) for (const i of r % 2 ? [1, 0] : [0, 1]) {
  const m = await P[i].page.evaluate(([x, z, yaw, lv]) => {
    const T = window.__TC3D, tm = T.api('city').terminal(), gl = T.api('render').renderer().getContext(), px = new Uint8Array(4), fin = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    tm.walkTo(x, z, yaw, 0.05, lv); T.step(30); T.render(); fin(); let c = performance.now(); T.step(60); const cpu = (performance.now() - c) / 60; T.render(); fin(); const t = []; for (let n = 0; n < 7; n++) { c = performance.now(); T.render(); fin(); t.push(performance.now() - c); }
    const s = tm.stats(); return { gpu: Math.min(...t), cpu, calls: s.calls, tris: s.frameTris };
  }, SPOTS[k].slice(1));
  const o = R[i][k]; o.gpu.push(m.gpu); o.cpu.push(m.cpu); o.calls = m.calls; o.tris = m.tris;
}
const mid = (a) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const pc = (a, b) => `${b >= a ? '+' : ''}${((b / a - 1) * 100).toFixed(1)}%`, sum = (i, k, f) => R[i].reduce((v, o) => v + f(o[k]), 0);
SPOTS.forEach((s, k) => { const a = R[0][k], b = R[1][k]; console.log(`${s[0]}: ציור — מינימום ${med(a.gpu).toFixed(1)} → ${med(b.gpu).toFixed(1)} (${pc(med(a.gpu), med(b.gpu))}), חציון ${mid(a.gpu).toFixed(1)} → ${mid(b.gpu).toFixed(1)} מ"ש (${pc(mid(a.gpu), mid(b.gpu))}) · צעד ${mid(a.cpu).toFixed(2)} → ${mid(b.cpu).toFixed(2)} · קריאות ${a.calls} → ${b.calls} · משולשים ${Math.round(a.tris / 1000)}k → ${Math.round(b.tris / 1000)}k`); });
for (const [n, f] of [['מינימום', med], ['חציון', mid]]) console.log(`סך הכול (${n}): ציור ${pc(sum(0, 'gpu', f), sum(1, 'gpu', f))} · צעד ${pc(sum(0, 'cpu', f), sum(1, 'cpu', f))} (${sum(0, 'cpu', f).toFixed(2)} → ${sum(1, 'cpu', f).toFixed(2)} מ"ש ל-10 מקומות)`);
await browser.close(); for (const p of P) await p.s.close();
