// בית השכן: כל שכבות הטקסטורה הגיעו באמת לכרטיס המסך (רצפה, קירות, שטיחים). שכבה ריקה = אלפא 0, וה-shader לא מצייר אותה: הבית נראה בלי רצפה.
// ‎?realidle — בונים בחלקים כמו במשחק; ב-‎?test רגיל הכול עולה בבת אחת, ולכן שאר בדיקות הבית לא ראו את התקלה.
// שימוש: node tests/home/atlas7.mjs [--no-build]   (הבנייה — ל-TC3D_DIST או ל-dist)
import { open } from '../missions/probe_lib.mjs';
const h = await open(process.env.TC3D_DIST || 'dist', '&realidle&nomenu&tod=12&rq=low'); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const s = await h.ev(async () => {
  const T = window.__TC3D, N = T.api('home').neighbor, i = N.info(), wait = (ms) => new Promise((r) => setTimeout(r, ms)); T.api('player').teleport(i.x - 14, i.z + 2, 0); T.step(10); N.enter(0);
  const find = () => { let m = null; T.api('render').scene().traverse((o) => { if (o.name === 'n7-inside') m = o; }); return m; }; let m = null;
  for (let k = 0; k < 900 && !m; k++) { T.step(2); await wait(100); m = find(); } T.step(5);
  if (!m) return { err: 'לא נכנסנו', near: N.stats && N.stats() }; const R = T.api('render').renderer(), gl = R.getContext();
  const t = R.properties.get(m.material).uniforms.uTx.value, S = t.image.width, n = t.image.depth, fb = gl.createFramebuffer(), old = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), px = new Uint8Array(S * S * 4), empty = [], diff = [];
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
  for (let k = 0; k < n; k++) {
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, R.properties.get(t).__webglTexture, 0, k); px.fill(0); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const src = t.image.data, o = k * S * S * 4; let a = 0, b = 0, d = 0; for (let q = 0; q < px.length; q += 52) { a += px[q | 3]; b += src[(o + q) | 3]; d = Math.max(d, Math.abs(px[q] - src[o + q])); } if (b && !a) empty.push(k); else if (d > 2) diff.push(k);
  }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old); gl.deleteFramebuffer(fb); return { n, empty, diff, e: gl.getError() };
});
ok('נכנסנו לבית השכן כמו במשחק', !s.err, JSON.stringify(s.err ? s : { n: s.n }));
ok('אין שכבה ריקה בכרטיס', !s.err && !s.empty.length, s.empty && s.empty.join(','));
ok('כל שכבה זהה למקור', !s.err && !s.diff.length && !s.e, s.diff && s.diff.join(','));
ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 2).join(' | '));
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
