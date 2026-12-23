// מספר הגרסה בפינת המסך — תמיד: בטעינה, בתפריט, במשחק ובסרטונים (בקשת הבעלים, 23.12).
// הגרסה האמיתית: BUILD_ID.txt שליד index.html בגרסה שפורסמה. הקובץ קיים רק תחת ‎/play/‎, אז בבנייה מקומית לא מבקשים אותו (בלי 404).
let once = null;

/** המזהה המלא של הבנייה ("v2.0.8-ab12cd34"), או '' כשאין */
export function buildId() {
  if (once) return once;
  if (!/\/play\/(index\.html)?$/.test(location.pathname)) return (once = Promise.resolve(''));
  once = fetch('BUILD_ID.txt', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => {
    t = String(t || '').trim();
    return /^[\w.\-]{2,40}$/.test(t) ? t : '';
  }).catch(() => '');
  return once;
}

/** "v2.0.8-ab12cd34" → "גרסה 2.0.8" */
export function versionLabel(id) {
  const m = /^v?(\d+(?:\.\d+)*)/.exec(String(id || ''));
  return m ? 'גרסה ' + m[1] : 'גרסת בדיקה';
}

export function showVersion(doc = document) {
  if (doc.getElementById('tc-ver')) return;
  const el = doc.createElement('div');
  el.id = 'tc-ver';
  el.dir = 'rtl';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;left:6px;bottom:1px;z-index:9999;pointer-events:none;user-select:none;' +
    'font:600 12px/1.2 "Heebo","Assistant",Arial,sans-serif;color:#fff;opacity:.8;text-shadow:0 0 3px #000,0 1px 2px #000;white-space:nowrap';
  doc.body.appendChild(el);
  buildId().then((id) => { el.textContent = versionLabel(id); });
}
