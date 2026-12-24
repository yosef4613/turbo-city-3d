#!/usr/bin/env node
// כמה עולה פריים הצילום של "רואים את הפנים מבחוץ" (shared/see_through.js) — 3 נקודות, עם הצילום ובלי (‎?see=0), לסירוגין.
//   בכרטיס אמיתי (Windows):  $env:TC3D_GPU=1; node tests/see/cost.mjs --q low        (ואז ‎--q high)
//   [--dist <build>] [--rounds 2]. כל סיבוב הוא טעינה חדשה של המשחק, כי כל חדר מצולם פעם אחת.
// הנקודות: 1) הכניסה הצפונית של הקניון — החדר הכבד ביותר; 2) המאפייה — חנות רגילה; 3) הכניסה לקניון — הרחוב מצולם מאחורי מסך המעבר.
// "ארוך" — הפריים הארוך (מ"ש) ב-5 השניות מרגע ההתקרבות או הכניסה; "רגיל" — החציון ב-3 השניות שאחריהן (לא בזמן המעבר: מאחורי המסך האטום יש פריימים ריקים). ההפרש בין שתי השורות הוא המחיר של הצילום.
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), N = Number(arg('--rounds', 2)), GPU = !!process.env.TC3D_GPU, W = Number(arg('--w', GPU ? 1280 : 320));
const server = await serve(arg('--dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ headless: !GPU, args: [...(GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']), '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const all = {};
let card = '';
for (let i = 0; i < N * 2; i++) {
  const see = (i + (i >> 1)) % 2 === 0; // עם, בלי, בלי, עם — שהתחממות של המחשב לא תיפול על צד אחד
  const p = await b.newPage({ viewport: { width: W, height: Math.round(W * 0.5625) } }); p.setDefaultTimeout(240000);
  await p.goto(server.url + `?test&run&realidle&nosave&nomenu&rq=${Q}&tod=12${see ? '' : '&see=0'}`);
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const r = await p.evaluate(async () => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city'), sl = (ms) => new Promise((q) => setTimeout(q, ms));
    T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit();
    const g = C.mall().gates()[0], s = C.inside().doors().find((q) => q.brand === 'bakery'), at = (x, z, [ox, oz], d) => P.teleport(x + ox * d, z + oz * d, Math.atan2(-ox, oz));
    const rec = async (go) => { const f = []; let last = performance.now(), on = true; const t = (n) => { if (!on) return; f.push(n - last); last = n; requestAnimationFrame(t); }; requestAnimationFrame((n) => { last = n; requestAnimationFrame(t); }); await go(); await sl(5000); const top = f.splice(0).sort((a, c) => c - a).slice(0, 3); await sl(3000); on = false; f.sort((a, c) => a - c); return { mid: f[f.length >> 1], top }; };
    const out = {}, near = async (k, x, z, o, d) => { at(x, z, o, 26); await sl(6000); out[k] = await rec(async () => at(x, z, o, d)); };
    await near('mall', g.x, g.z, g.out, 5.5);
    await near('bakery', s.x, s.z, [s.nx, s.nz], 4);
    at(g.x, g.z, g.out, 3); await sl(4000); out.enter = await rec(async () => { await C.mall().enter(); });
    const gl = T.api('render').renderer().getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    return { out, info: C.see(), card: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '' };
  });
  card = r.card; for (const k in r.out) ((all[k] ||= { on: [], off: [] })[see ? 'on' : 'off']).push(r.out[k]);
  console.log(`· סיבוב ${i + 1}/${N * 2} ${see ? 'עם צילום' : 'בלי'} — צולמו: ${JSON.stringify(r.info.shots)} רחוב: ${!!r.info.street}`);
  await p.close();
}
const f1 = (v) => v.toFixed(1), NAME = { mall: 'ליד הכניסה הצפונית של הקניון', bakery: 'ליד המאפייה', enter: 'כניסה לקניון (צילום הרחוב)' };
console.log(`\nכרטיס: ${card} · ${Q} · ${W}×${Math.round(W * 0.5625)}`);
for (const k in all) for (const m of ['on', 'off']) console.log(`${NAME[k]} | ${m === 'on' ? 'עם צילום' : 'בלי (see=0)'} | רגיל ${all[k][m].map((q) => f1(q.mid)).join(' / ')} | ארוך ${all[k][m].map((q) => q.top.map(f1).join(', ')).join(' / ')} מ"ש`);
await b.close(); process.exit(0);
