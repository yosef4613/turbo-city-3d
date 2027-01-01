// עזרים ל-DOM של הממשק: יצירת אלמנטים, מספרים וכסף בעברית, קנבס חד, וקריאת אסימוני העיצוב (‎--tc-*‎ / ‎--ui-*‎).

export const nf = new Intl.NumberFormat('he-IL');
export const nf1 = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 1 });

/** יוצר אלמנט: h('div', {class, text, style, data:{}, on:{click}}, ...ילדים) */
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k === 'data') for (const [dk, dv] of Object.entries(v)) e.dataset[dk] = dv;
      else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
      else if (k === 'vars') for (const [vk, vv] of Object.entries(v)) e.style.setProperty(vk, vv);
      else e.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
  return e;
}

/** מספר בתוך <bdi> בכיוון LTR (מספרים בעברית — תמיד משמאל לימין) */
export const num = (text, cls) => h('bdi', { class: cls ? 'num ' + cls : 'num', dir: 'ltr', text: String(text) });
export const fmtMoney = (n) => '₪' + nf.format(Math.round(n || 0));

/** קנבס חד לפי devicePixelRatio (עד 2): מחזיר {c, g, w, h, dpr}; g כבר מותאם ליחידות CSS */
/** cpu — קנבס בזיכרון הרגיל: למי שקורא ממנו (toDataURL). בלי זה כל קריאה מחכה שהכרטיס יגמור את הפריים */
export function hiCanvas(w, hgt, cls, maxDpr = 2, cpu = false) {
  const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = Math.round(w * dpr);
  c.height = Math.round(hgt * dpr);
  c.style.width = w + 'px';
  c.style.height = hgt + 'px';
  if (cls) c.className = cls;
  const g = c.getContext('2d', cpu ? { willReadFrequently: true } : undefined);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, g, w, h: hgt, dpr };
}

/** אסימוני העיצוב מתוך ה-CSS (צבעים לקנבס) — נקראים פעם אחת מהאלמנט השורש */
export function readTokens(el, names) {
  const cs = getComputedStyle(el);
  const out = {};
  for (const n of names) out[n] = cs.getPropertyValue('--' + n).trim();
  return out;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** צבע hex → rgba עם שקיפות */
export function rgba(hex, a) {
  const s = String(hex || '#000').replace('#', '');
  const v = s.length === 3 ? s.split('').map((c) => c + c).join('') : s.slice(0, 6);
  const n = parseInt(v, 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** ערבוב שני צבעי hex (f = 0 → a, 1 → b) */
export function mix(a, b, f) {
  const pa = parseInt(String(a).replace('#', '').slice(0, 6), 16) || 0;
  const pb = parseInt(String(b).replace('#', '').slice(0, 6), 16) || 0;
  const ch = (s) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * f);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
