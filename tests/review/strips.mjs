#!/usr/bin/env node
// רצועות הטקסטורה של הפנים (מכונה 91): כמה רצועות עולות בפריים אחד, כמה זמן הבנייה ברקע והכניסה, והאם אחרי כניסה
// באמצע ההעלאה כל אטלס שבכרטיס זהה לקנבס שלו (שום כיתוב לא חסר).
//   node tests/review/strips.mjs <בנייה> [--place terminal,mall] [--at -1,0,3,12 — להיכנס אחרי כך וכך רצועות; ‎-1 — לחכות עד שהבנייה ברקע מסתיימת]
// הלולאה האמיתית (‏?test&run&realidle), בלי הציור עצמו — כך SwiftShader לא קובע את קצב הפריימים.
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const s = await serve(path.resolve(argv[0]), 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const place of arg('--place', 'terminal').split(',')) for (const at of arg('--at', '-1,3').split(',').map(Number)) {
  const p = await br.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(240000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await p.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype, Q = window.__S = { n: 0, cur: 0, fr: [], f: 0, on: false };
    const up = P.texSubImage2D; P.texSubImage2D = function (...a) { const c = a[a.length - 1]; if (Q.on && c && c.getContext && c.width >= 1024 && c.height <= 256 && c.height >= 64) { Q.n++; Q.cur++; if (c.width === 2048 && c.height === 256) Q.big = (Q.big || 0) + 1; } return up.apply(this, a); };
    for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'blitFramebuffer']) P[n] = function () {};
    const tick = () => { Q.f++; if (Q.cur) { Q.fr.push([Q.f, Q.cur, Q.big || 0]); Q.cur = Q.big = 0; } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  });
  await p.goto(s.url + '?test&run&realidle&nosave&nomenu&rq=low&rsoft=0&rweak=1&tod=12&seed=3');
  await p.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''));
  const r = await p.evaluate(async ([place, at]) => {
    const T = window.__TC3D, Q = window.__S, A = (i) => T.api(i), I = () => A('city')[place](), nap = (ms) => new Promise((q) => setTimeout(q, ms)), st = () => (T.interiors().places[place] || {}), P = A('player');
    const wait = async (f, ms) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await new Promise((q) => { const c = new MessageChannel(); c.port1.onmessage = q; c.port2.postMessage(0); }); } return true; };
    if (P.mode() === 'drive') P.exit();
    const pre = st().state; // בשדה התעופה המשחק מתחיל קרוב לטרמינל: אולי כבר נבנה
    P.teleport(-9000, -9000, 0); await nap(300);
    const d = I().door(); Q.on = true;
    const f0 = Q.f, t0 = performance.now(); P.teleport(d.x + 40, d.z + 40, 0);
    const ok = await wait(() => (at < 0 ? st().state === 'ready' : Q.n >= Math.max(1, at)) || st().state === 'ready', 120000);
    const bgMs = performance.now() - t0, bgF = Q.f - f0, atN = Q.n, state0 = st().state;
    const t1 = performance.now(); I().enter(); const inn = await wait(() => I().inside(), 120000); const inMs = performance.now() - t1;
    const R = A('render').renderer(), gl = R.getContext(), check = () => {
      const seen = new Map(); A('render').scene().traverse((o) => { if (!o.visible || !o.material) return; for (const m of [].concat(o.material)) { for (const k of ['map', 'emissiveMap']) if (m[k]) seen.set(m[k], o.name); for (const u of Object.values(m.uniforms || {})) if (u && u.value && u.value.isTexture) seen.set(u.value, o.name); } });
      const out = [];
      for (const [t, name] of seen) {
        const im = t.image; if (!im || !(im instanceof HTMLCanvasElement) || im.height <= 256 || im.width < 512) continue;
        const h = R.properties.get(t).__webglTexture; if (!h) { out.push({ name, W: im.width, H: im.height, miss: 'לא בכרטיס' }); continue; }
        const W = im.width, H = im.height, fb = gl.createFramebuffer(), px = new Uint8Array(W * H * 4), old = gl.getParameter(gl.FRAMEBUFFER_BINDING);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, h, 0); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, old); gl.deleteFramebuffer(fb);
        const c = im.getContext('2d').getImageData(0, 0, W, H).data; let diff = 0;
        for (let y = 0; y < H; y++) { const g = (t.flipY ? H - 1 - y : y) * W * 4, q = y * W * 4; for (let x = 0; x < W * 4; x += 4) if (c[q + x + 3] === 255 && Math.abs(px[g + x] - c[q + x]) + Math.abs(px[g + x + 1] - c[q + x + 1]) + Math.abs(px[g + x + 2] - c[q + x + 2]) > 12) diff++; }
        out.push({ name, W, H, diff });
      }
      return out;
    };
    const first = check(); Q.fr.length = 0; const fIn = []; await nap(9000); fIn.push(...Q.fr.map((x) => x[1] + (x[2] ? '(' + x[2] + ' שלמות)' : '')));
    return { pre, ok, bgMs, bgF, atN, state0, inn, inMs, first, later: check(), all: Q.n, inside: fIn, log: st().log };
  }, [place, at]).catch((e) => ({ err: e.message }));
  // רצועות בפריים ברקע: נמדד בנפרד, כי בכניסה מאחורי המסך כל הרצועות עולות יחד בכוונה
  if (r.err) { console.log(place, at, '✗', r.err); bad++; } else {
    const w = (L) => L.map((x) => `${x.name} ${x.W}×${x.H}: ${x.miss || x.diff}`).join(' · ');
    const miss = r.later.some((x) => x.diff) || r.first.some((x) => x.diff); if (miss || !r.inn || errs.length) bad++;
    console.log(`${place} כניסה ב-${at}: לפני ${r.pre} · רקע ${Math.round(r.bgMs)} מ"ש ${r.bgF} פריימים (${r.atN} רצועות, ${r.state0}) · כניסה ${Math.round(r.inMs)} מ"ש · בפנים, רצועות לפריים: ${r.inside.join(',') || 'אין'}\n   מיד: ${w(r.first)}\n   אחרי 9 שנ': ${w(r.later)}\n   ${(r.log || []).join(' | ')}${errs.length ? '\n   שגיאות: ' + errs.join(' | ') : ''}`);
  }
  await p.close();
}
await br.close(); await s.close(); process.exit(bad ? 1 : 0);
