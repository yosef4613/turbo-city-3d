// מסך הטעינה הפשוט (הסמל המלא ולוגו הפתיחה — אבן דרך 10). ה-HTML שלו ב-index.html.
export function createLoading(root) {
  const bar = root && root.querySelector('.ld-bar > i');
  const msg = root && root.querySelector('.ld-msg');
  return {
    set(p, text) {
      if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%';
      if (msg && text) msg.textContent = text;
    },
    done() {
      if (!root) return;
      root.classList.add('ld-hide');
      setTimeout(() => { root.style.display = 'none'; }, 500);
    },
    fail(text) {
      if (!root) return;
      root.classList.add('ld-err');
      if (msg) msg.textContent = text;
    },
  };
}
