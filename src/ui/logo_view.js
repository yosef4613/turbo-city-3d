// הלוגו החי באלמנט: mountLogoView(el, {fps: () => 30, dpr}) → { ready: Promise<bool>, stop() } — כמו mountLogo של logo.js,
// אבל ב-Worker (logo_worker.js) על OffscreenCanvas. בלי תמיכה / כשל — logo.js בחוט הראשי, כמו קודם.
// Worker אחד לכל התצוגות (מסך הטעינה ואז מסך הפתיחה): הנתונים נפתחים פעם אחת. נסגר דקה אחרי שהאחרונה נעצרה.
let W = null, dead = false, seq = 0, closeT = 0;
const live = new Map(); // id → { res }

const can = () => !dead && typeof Worker !== 'undefined' && typeof DecompressionStream === 'function' && typeof OffscreenCanvas !== 'undefined'
  && typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.transferControlToOffscreen;
function worker() {
  if (W) return W;
  W = new Worker(new URL('./logo_worker.js', import.meta.url), { type: 'module' });
  W.onmessage = (e) => { const v = live.get(e.data.id); if (v) v.res(!!e.data.ok); };
  W.onerror = () => { dead = true; try { W.terminate(); } catch { /* */ } W = null; for (const v of [...live.values()]) v.res(false); };
  return W;
}

export function mountLogoView(el, o = {}) {
  const fpsOf = () => (o.fps ? o.fps() : 30);
  const M = { ready: null, stop: () => {} };
  let stopped = false;
  const onMain = async () => {
    try {
      const L = await import('./logo.js');
      if (stopped) return false;
      const m = L.mountLogo(el, o);
      M.stop = () => { stopped = true; m.stop(); };
      return !!(await L.logoReady());
    } catch { return false; }
  };
  M.stop = () => { stopped = true; };
  if (!can()) { M.ready = onMain(); return M; }

  const c = document.createElement('canvas');
  c.className = 'tcLogoCv'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'טורבו סיטי');
  c.style.cssText = 'display:block;width:100%;height:auto;aspect-ratio:1536/1024';
  el.appendChild(c);
  const id = ++seq, dpr = Math.min(o.dpr || 1.5, devicePixelRatio || 1);
  let fps = fpsOf(), iv = 0, ro = null, lastW = el.clientWidth || 600;
  clearTimeout(closeT);
  const first = new Promise((res) => live.set(id, { res }));
  const send = (m, tr) => { if (W && live.has(id)) W.postMessage({ id, ...m }, tr || []); };
  const end = () => {
    clearInterval(iv); if (ro) ro.disconnect();
    send({ t: 'stop' }); live.delete(id); c.remove();
    if (!live.size) closeT = setTimeout(() => { if (W && !live.size) { W.terminate(); W = null; } }, 60000);
  };
  M.stop = () => { if (stopped) return; stopped = true; const v = live.get(id); if (v) v.res(false); end(); };
  try {
    const off = c.transferControlToOffscreen();
    worker();
    send({ t: 'mount', canvas: off, w: lastW, dpr, fps }, [off]);
  } catch { dead = true; end(); M.stop = () => { stopped = true; }; M.ready = onMain(); return M; }
  // קצב מבחוץ (0 — עצור): נבדק כמה פעמים בשנייה, נשלח רק כשהשתנה
  iv = setInterval(() => { const f = fpsOf(); if (f !== fps) { fps = f; send({ t: 'fps', fps }); } }, 200);
  try { ro = new ResizeObserver(() => { const w = el.clientWidth; if (w && w !== lastW) { lastW = w; send({ t: 'size', w, dpr }); } }); ro.observe(el); } catch { /* */ }
  M.ready = first.then((ok) => { if (ok || stopped) return ok; dead = true; end(); return onMain(); });
  return M;
}
