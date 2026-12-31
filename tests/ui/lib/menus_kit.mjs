// כלי עזר לבדיקת התפריטים (all_menus.mjs): פותחים את המשחק, עומדים ליד פעולה, לוחצים מקשים אמיתיים, ומודדים מה על המסך.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const SIZES = { s: { width: 1366, height: 768 }, l: { width: 1920, height: 1080 } };

/** רץ בדפדפן: כל הלוחות שרואים, חפיפות ביניהם, טקסט חתוך או קטן מדי */
function install() {
  const PANELS = ['.tcui .objective', '.tcui .actprompt', '.tcui .toasts .toast', '.tcui .notif', '.tcui .handsfree', '.tcui .subs > *', '.tcui .choice', '.tcui .kline', '.tcui .minimap', '.tcui .speedo',
    '.tcui .banner', '.tcui .stationcard', '.tcui .phone', '.tcui .mbrief', '.tcui .hud-tl > *', '.tcui .hud-tr > *', '.tcui .footbox', '.fh-tackle', '.fh-opts', '.fh-tip', '#sea-ui > *', '.mzc', '[data-room-sheet]'];
  const shown = (e) => { if (!e.isConnected) return 0; const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || r.right < 2 || r.bottom < 2 || r.left > innerWidth - 2 || r.top > innerHeight - 2) return 0; let o = 1; for (let q = e; q && q.nodeType === 1; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none' || (q === e && c.visibility === 'hidden')) return 0; o *= +c.opacity; } return o > 0.15; };
  const box = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
  const cls = (e) => (e.id ? '#' + e.id : '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ').slice(0, 2).join('.'));
  const list = () => { const L = []; for (const s of PANELS) for (const e of document.querySelectorAll(s)) if (shown(e) && !L.some((q) => q.e === e)) L.push({ side: e.classList.contains('side'), big: e.classList.contains('big'), n: s.split(' ').pop() === '*' ? cls(e) : s.replace('.tcui ', '').replace('.toasts ', ''), e: (e.classList.contains('big') && e.querySelector('.sh-panel')) || e }); return L; };
  function text(root, out) {
    const vw = innerWidth, vh = innerHeight, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const s = n.nodeValue.trim(), e = n.parentElement; if (!s || !e || !shown(e)) continue;
      const c = getComputedStyle(e), px = parseFloat(c.fontSize) * (e.currentCSSZoom || 1), g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (!r.width) continue;
      let sc = false, cut = null;
      for (let q = e; q && q !== document.body; q = q.parentElement) {
        const k = getComputedStyle(q), b = q.getBoundingClientRect(); if (/auto|scroll/.test(k.overflowY + k.overflowX)) { sc = true; if (r.bottom < b.top || r.top > b.bottom) { cut = 'off'; break; } }
        if (k.animationName !== 'none' && /marquee/.test(k.animationName)) { cut = 'off'; break; }
        if (/hidden|clip/.test(k.overflowX) && !sc && (r.right > b.right + 1.5 || r.left < b.left - 1.5 || r.bottom > b.bottom + 3 || r.top < b.top - 3)) { cut = 'cut'; break; }
        if (/hidden|clip/.test(k.overflowX) && sc && (r.right > b.right + 1.5 || r.left < b.left - 1.5)) { cut = 'cut'; break; }
      }
      if (cut === 'off') continue;
      if (!cut && !sc && (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1)) cut = 'screen';
      if (cut) out.cut.push(cls(e) + ' "' + s.slice(0, 40) + '"' + (cut === 'screen' ? ' (מחוץ למסך)' : ''));
      if (px < 11.5) out.small.push(cls(e) + ' ' + px.toFixed(1) + 'px "' + s.slice(0, 24) + '"');
    }
  }
  window.__MK = {
    scan(only) {
      const L = list(), out = { panels: L.map((q) => ({ n: q.n, ...box(q.e) })), over: [], cut: [], small: [], cover: 0 };
      const big = L.find((q) => q.n === '.choice' && q.big && !q.side);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j]; if (a.e.contains(b.e) || b.e.contains(a.e) || (big && (a === big || b === big || 1))) continue;
        const A = a.e.getBoundingClientRect(), B = b.e.getBoundingClientRect(), w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        if (w > 3 && h > 3 && w * h > 0.015 * Math.min(A.width * A.height, B.width * B.height)) out.over.push(`${a.n} × ${b.n} ${Math.round(w)}×${Math.round(h)}`);
      }
      const roots = only ? [...document.querySelectorAll(only)].filter(shown) : L.map((q) => q.e); for (const e of roots) text(e, out);
      out.cut = [...new Set(out.cut)]; out.small = [...new Set(out.small)];
      return out;
    },
    choice() { const e = document.querySelector('.tcui .choice.on'); if (!e) return null; const s = e.classList, q = e.querySelector('.q, h2'); return { mode: s.contains('side') ? 'side' : s.contains('big') ? 'big' : 'small', title: q ? q.textContent : '', n: e.querySelectorAll('[data-nav]').length, opts: [...e.querySelectorAll('[data-nav]')].map((b) => b.textContent.slice(0, 60)), box: box(e.querySelector('.sh-panel') || e) }; },
    prompt() { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : null; },
    // שכבות זמניות של מקומות ומשימות (גיליון, חידה, משקפת): ילדים של body שאינם הממשק
    extra() { return [...document.body.children].filter((e) => !['SCRIPT', 'STYLE', 'LINK', 'CANVAS'].includes(e.tagName) && !e.matches('#game,#hud,.tcui,#app,noscript,[data-tc-version],.tc-version,#tc-ver') && shown(e) && e.textContent.trim().length + e.querySelectorAll('canvas').length > 0).map((e) => cls(e) + JSON.stringify(e.dataset || {})); },
  };
}

export async function launch() {
  const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  return { server, browser, async close() { await browser.close(); server.close?.(); } };
}
export async function open(L, { size = SIZES.s, q = '' } = {}) {
  const page = await L.browser.newPage({ viewport: size }), errors = []; page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (/תפריט: |שגיאה בפעולה/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.goto(L.server.url + '?test&keys&nosave&nomenu&quality=' + ((q.match(/quality=(\w+)/) || [])[1] || 'low') + '&blur=0&tod=12&seed=5' + q.replace(/&quality=\w+/, ''));
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.evaluate(install);
  const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
  await ev(() => { const T = window.__TC3D; T.step(10); T.api('economy').add(400000, 'test'); try { T.api('traffic').setDensity(0); } catch { /* */ } });
  const step = async (n = 4, ms = 40) => { await ev((k) => window.__TC3D.stepOnly(k), n); await wait(ms); };
  const key = async (k, n = 4) => { await page.keyboard.press(k); await step(n); };
  const shot = async (file, size2) => { if (size2) { await page.setViewportSize(size2); await wait(80); } await ev(() => { window.__TC3D.step(1); window.__TC3D.render(); }); await wait(260); await page.screenshot({ path: file, type: 'jpeg', quality: 72 }); if (size2) await page.setViewportSize(size); };
  return { page, ev, wait, step, key, shot, errors, scan: (only) => ev((o) => window.__MK.scan(o), only), choice: () => ev(() => window.__MK.choice()), prompt: () => ev(() => window.__MK.prompt()) };
}

// ---------- כל המקומות שבפנים, בממשק אחד: enter, acts, stand(id) → ההנחיה של הפעולה הזו על המסך ----------
export async function drivers(G) {
  await G.ev(() => {
    const T = window.__TC3D, C = T.api('city'), nap = (ms) => new Promise((r) => setTimeout(r, ms)), till = async (f, ms = 30000) => { const t = performance.now(); while (performance.now() - t < ms) { if (f()) return true; T.stepOnly(2); await nap(12); } return false; };
    const leave = async () => { T.api('ui').closeChoice(); for (const f of [() => C.rooms().inside() && C.rooms().exit(), () => C.inside().inside() && C.inside().exit(), () => C.mall().inside() && C.mall().exit(), () => C.terminal().inside() && C.terminal().exit(), () => T.api('growth').interior().inside() && T.api('growth').interior().exit(), () => C.skytower().inside() && C.skytower().exit(), () => T.api('home').inside() && T.api('home').exit()]) { try { await f(); } catch { /* */ } } T.stepOnly(20); await nap(80); await till(() => !C.rooms().inside() && !C.inside().inside() && !C.mall().inside() && !C.terminal().inside(), 6000); T.stepOnly(30); };
    const D = {
      room: { on: () => C.rooms().inside(), enter: (id) => C.rooms().enter(id, { force: true, keep: true }), acts: () => C.rooms().actions(), put: (x, z, a) => { const W = C.rooms().R().walker, rm = W.roomAt(x, z, a.storey); if (!rm || (a.room && rm.id !== a.room) || W.blocked(x, z, a.storey, 0.27)) return false; C.rooms().walkTo(x, z, 0, a.storey); return true; }, near: () => C.rooms().near() },
      shop: { on: () => C.inside().inside(), enter: (id) => C.inside().enter(id), acts: () => C.inside().actions(), put: (x, z) => C.inside().walkTo(x, z, 0) },
      mall: { on: () => C.mall().inside(), enter: () => C.mall().enter(), acts: () => C.mall().actions(), put: (x, z, a) => C.mall().walkTo(x, z, 0, 0, a.lv || 0) },
      terminal: { on: () => C.terminal().inside(), enter: () => C.terminal().enter(), acts: () => C.terminal().actions(), put: (x, z, a) => C.terminal().walkTo(x, z, 0, 0, a.lv ?? null) },
      garage: { on: () => T.api('growth').interior().inside(), enter: (id) => T.api('growth').interior().enter(id), acts: () => T.api('growth').interior().actions(), put: (x, z) => T.api('growth').interior().walkTo(x, z, 0, 0) },
      sky: { on: () => C.skytower().inside(), enter: (id) => C.skytower().enter(id), acts: () => C.skytower().in().actions(), put: (x, z) => C.skytower().in().walkTo(x, z, 0) },
    };
    window.__DR = {
      D, leave, till,
      async enter(k, id) { await leave(); D[k].enter(id); const r = await till(() => D[k].on()); T.stepOnly(12); return r; },
      acts: (k) => D[k].acts().map((a) => ({ id: a.id, text: typeof a.text === 'string' ? a.text : '' })),
      // עומדים ליד הפעולה: מחפשים נקודה שבה ההנחיה היא שלה
      stand(k, id) { const a = D[k].acts().find((q) => q.id === id); if (!a) return null; for (let i = 0; i < 26; i++) { const t = i * 2.4, d = (a.r || 1.5) * 0.9 * Math.sqrt(i / 26); let ok = false; try { ok = D[k].put(a.x + Math.cos(t) * d, a.z + Math.sin(t) * d, a); } catch { /* */ } if (!ok) continue; T.stepOnly(2); const p = window.__MK.prompt(); if (!p) continue; if (D[k].near ? D[k].near() === id : true) return p; } return null; },
      stuck() { const p = T.api('player'); return null; },
    };
  });
}
