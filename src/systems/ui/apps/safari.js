// אפליקציה: "ספארי" (r8-safari) — הרשימה "צילמתי את כולן" עם תמונה אמיתית של כל מין שצולם (צללית למי שעוד לא) והכוכבים, ניווט לשער, ומה מצב הספארי. הנתונים — מ-safari (status, list).
import './apps.css';
import { beast } from '../../safari/silhouette.js';

export default function create(K) {
  const { U, h, num, sec, empty, btn } = K, F = (fn, ...a) => U.api('safari', fn, ...a), css = (el, o) => { Object.assign(el.style, o); return el; };
  const pic = (kind, got) => { const c = document.createElement('canvas'); c.width = 132; c.height = 88; if (got) { c.width = 240; c.height = 160; F('picture', kind, c); return css(c, { width: '100%', display: 'block', borderRadius: '8px' }); } const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 88); q.addColorStop(0, got ? '#f7a13a' : '#5a6470'); q.addColorStop(1, got ? '#f6d27a' : '#78828c'); g.fillStyle = q; g.fillRect(0, 0, 132, 88); g.fillStyle = got ? '#7a4a1c' : '#4a535c'; g.fillRect(0, 78, 132, 10); try { beast(g, kind, 12, 8, 108, 72, got ? '#2f2413' : '#3a424a'); } catch { /* */ } return css(c, { width: '100%', display: 'block', borderRadius: '8px' }); };
  let cache = null, sig = '';
  function grid(L) { // הצלליות מצוירות פעם אחת, ושוב רק כשהרשימה משתנה
    const k = L.map((q) => q.stars).join(''); if (cache && sig === k) return cache; sig = k;
    cache = css(h('div', {}, ...L.map((q) => css(h('div', { class: 'ph-card' }, pic(q.kind, q.stars > 0), css(h('div', {}, h('b', { text: q.name }), css(h('small', { text: q.stars ? '★'.repeat(q.stars) + '☆'.repeat(3 - q.stars) : 'עוד לא צולם' }), { fontSize: 'var(--tc-fs-xs)', display: 'block', opacity: '.75', fontSize: '11px' })), { marginTop: '5px', textAlign: 'center' })), { display: 'block', padding: '6px', margin: '0' }))), { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }); return cache;
  }
  function view() {
    const s = F('status'), L = F('list') || []; if (!s) return [empty('paw', 'הספארי לא זמין כרגע')]; const st = (l, v) => h('div', { class: 'bz-stat' }, h('small', { text: l }), h('b', {}, num(String(v))));
    const out = [h('div', { class: 'bz-sum' }, h('div', { class: 'bz-stats' }, st('צולמו', `${s.n}/${s.total}`), st('סיבובים', s.tours), st('ענפים שנתתי', s.fed)))], g = F('gate');
    if (g) out.push(btn('נווט לספארי', () => { U.setGps({ x: g.x, z: g.z }, { user: true, label: 'ספארי טורבו' }); U.toast('ה-GPS מכוון אל ספארי טורבו', { kind: 'info', icon: 'nav' }); }, 'primary', 'nav'));
    out.push(sec('צילמתי את כולן')); out.push(h('div', { class: 'ph-card', text: s.prize ? 'צילמת את כולן! הכניסה לספארי חופשית לתמיד.' : 'עוצרים ליד חיה, מפנים אליה את המבט, ולוחצים F. מי שמצלם את כל המינים מקבל 3,000 ₪ וכניסה חופשית.' })); out.push(grid(L));
    if (!s.tours) { out.push(sec('איך מבקרים')); out.push(css(h('div', { class: 'ph-card' }, ...["1 · ברכב: עוצרים ליד הקופה, F לכרטיס", '2 · נוסעים לאט על השביל, ונחשון מסביר ברדיו', '3 · אצל האריות נשארים ברכב', "4 · ברגל: קיוסק, מרפאה, ושביל התצפית אל הג'ירפות"].map((t) => css(h('div', { text: t }), { padding: '2px 0' }))), { display: 'block' })); }
    if (s.owned) { const n = Object.values(s.added || {}).reduce((a, b) => a + b, 0); out.push(sec('הספארי שלך')); out.push(h('div', { class: 'ph-card', text: `${n} חיות שהוספת · ממתינים בקופה ${Math.floor(s.till)} ₪ מהמבקרים. מוסיפים חיות בקיוסק.` })); }
    return out;
  }
  let last = 0; return { views: { safari: view }, onEvent(type) { const v = K.view(); if (K.isOpen() && v && v.app === 'safari' && (type.startsWith('safari:') || type.startsWith('business:'))) { const t = Date.now(); if (t - last > 120) { last = t; K.refresh(); } } } };
}
