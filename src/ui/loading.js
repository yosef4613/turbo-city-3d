// מסך הטעינה (ה-HTML שלו ב-index.html). בזמן הטעינה עולה גם הלוגו החי (src/ui/logo.js — קובץ נפרד, import דינמי);
// עד שהוא מוכן — הכותרת בטקסט. אותו מודול משמש אחר כך את מסך הפתיחה של ui, כך שהוא כבר בזיכרון.
export function createLoading(root) {
  const bar = root && root.querySelector('.ld-bar > i');
  const msg = root && root.querySelector('.ld-msg');
  const title = root && root.querySelector('.ld-title');
  let logo = null;
  let finished = false;
  if (root && title && typeof DecompressionStream === 'function') {
    import('./logo.js').then((L) => {
      if (finished) return;
      const box = document.createElement('div');
      box.className = 'ld-logo';
      box.style.cssText = 'width:min(640px,60vw);aspect-ratio:1536/1024;display:none';
      title.before(box);
      logo = L.mountLogo(box, { fps: () => 30, dpr: 1.25 });
      L.logoReady().then((d) => { if (d && !finished) { box.style.display = ''; title.style.display = 'none'; } });
    }).catch(() => {});
  }
  return {
    set(p, text) {
      if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%';
      if (msg && text) msg.textContent = text;
    },
    done() {
      if (!root) return;
      finished = true;
      root.classList.add('ld-hide');
      setTimeout(() => { root.style.display = 'none'; if (logo) { logo.stop(); logo = null; } }, 500);
    },
    fail(text) {
      if (!root) return;
      root.classList.add('ld-err');
      if (msg) msg.textContent = text;
    },
  };
}
