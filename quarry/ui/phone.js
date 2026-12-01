/* ===== quarry/ui/phone.js — הטלפון: האפליקציות והאייקונים (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 028_C2_D2_D3_p332.js שורות 274–281 (PI — האייקונים, ‏ic(), ‏PHONE_APPS). במקור האייקון היה מחרוזת של תגיות וקטור;
   כאן — אותם קווים בדיוק כנתונים (['p', d] — מסלול, ['c', cx, cy, r] — עיגול, ['r', x, y, w, h, rx] — מלבן), על רשת 24×24, קו 1.9, קצוות עגולים,
   ומצוירים בקנבס: drawIcon(ctx2d, name, x, y, size, color). drawAppTile — האריח של אפליקציה (הריבוע העגול בצבע שלה, כמו ‎.phoneIcon). ===== */

/** האייקונים של המקור (13) ועוד 4 חדשים לטורבו סיטי 3D, באותו סגנון: radio, msg, card, home */
export const ICONS = {"missions":[["p","M9 4h6l1 2h3v14H5V6h3z"],["p","M9 13l2 2 4-4"]],"map":[["p","M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"],["p","M9 4v14M15 6v14"]],"nav":[["p","M12 3l7 17-7-4-7 4z"]],"garage":[["p","M3 13l2-5a2 2 0 012-1h10a2 2 0 012 1l2 5v5h-3v-2H6v2H3zM3 13h18"],["c",7.5,14.5,1],["c",16.5,14.5,1]],"upgrades":[["p","M12 20V6M6 12l6-6 6 6M5 20h14"]],"shop":[["p","M5 8h14l-1 12H6zM9 8a3 3 0 016 0"]],"fish":[["p","M3 12c3-5 9-6 14-2l4-3v10l-4-3c-5 4-11 3-14-2z"],["p","M8 11h.01"]],"lic":[["r",3,5,18,14,2],["c",9,11,2],["p","M6 16c.5-2 5.5-2 6 0M14 10h4M14 14h4"]],"trophy":[["p","M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 1 4 4 5M16 6h4c0 3-1 4-4 5M12 13v4M8 20h8M10 17h4"]],"stats":[["p","M4 20V10M10 20V4M16 20v-7M22 20H2"]],"save":[["p","M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"]],"gear":[["c",12,12,3],["p","M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"]],"lock":[["r",5,11,14,9,2],["p","M8 11V8a4 4 0 018 0v3"]],"radio":[["r",3,9,18,11,2],["c",8.5,14.5,2.5],["p","M14 13h4M14 16h4M6 9l11-5"]],"msg":[["p","M4 5h16v11H9l-5 4z"],["p","M8 9h8M8 12h5"]],"card":[["c",12,9,3.5],["p","M5 20c1-4 4-6 7-6s6 2 7 6"]],"home":[["p","M3 11l9-7 9 7"],["p","M5 10v10h14V10"],["p","M10 20v-6h4v6"]]};

/** האפליקציות של המשחק הקודם (13) — id, שם, אייקון, צבע */
export const PHONE_APPS_OLD = [{"id":"missions","name":"עבודות","icon":"missions","c":"#e0a43a","live":1},{"id":"map","name":"מפה","icon":"map","c":"#32a56b","live":1},{"id":"nav","name":"ניווט","icon":"nav","c":"#2f8fd6","live":1},{"id":"taxi","name":"מונית","icon":"garage","c":"#e0bd32","live":1},{"id":"garage","name":"מוסך","icon":"garage","c":"#7a62d6","live":1},{"id":"upgrades","name":"שדרוגים","icon":"upgrades","c":"#d0643b","live":1},{"id":"shop","name":"חנות","icon":"shop","c":"#c24f86","live":1},{"id":"fishing","name":"דיג","icon":"fish","c":"#1fa3a8","live":1},{"id":"licenses","name":"רישיונות","icon":"lic","c":"#4f7be0","live":1},{"id":"achievements","name":"הישגים","icon":"trophy","c":"#d6b12f","live":1},{"id":"stats","name":"מצב","icon":"stats","c":"#3aa0b8","live":1},{"id":"save","name":"שמירה","icon":"save","c":"#4aa86a","live":1},{"id":"settings","name":"הגדרות","icon":"gear","c":"#7d8c99","live":1}];

/** ההצעה לטורבו סיטי 3D: 12 אפליקציות (בלי דיג ורישיונות — לא בגרסה 1; ‏"שדרוגים" ו"נכסים" במקום "חנות"; ועוד כרטיס, הודעות ורדיו) */
export const PHONE_APPS = [
  { id: 'card', name: 'כרטיס', icon: 'card', c: '#ffd166' },
  { id: 'missions', name: 'עבודות', icon: 'missions', c: '#e0a43a' },
  { id: 'msg', name: 'הודעות', icon: 'msg', c: '#19c3c7' },
  { id: 'map', name: 'מפה', icon: 'map', c: '#32a56b' },
  { id: 'nav', name: 'ניווט', icon: 'nav', c: '#2f8fd6' },
  { id: 'radio', name: 'רדיו', icon: 'radio', c: '#ff5a5f' },
  { id: 'garage', name: 'מוסך', icon: 'garage', c: '#7a62d6' },
  { id: 'upgrades', name: 'שדרוגים', icon: 'upgrades', c: '#d0643b' },
  { id: 'business', name: 'נכסים', icon: 'shop', c: '#c24f86' },
  { id: 'achievements', name: 'הישגים', icon: 'trophy', c: '#d6b12f' },
  { id: 'save', name: 'שמירה', icon: 'save', c: '#4aa86a' },
  { id: 'settings', name: 'הגדרות', icon: 'gear', c: '#7d8c99' }
];

const P2D = new Map();
/** מצייר אייקון בקנבס: (x, y) — הפינה, size — הגודל (24 = 1:1), color — צבע הקו, lw — עובי (1.9 כמו במקור) */
export function drawIcon(g, name, x, y, size, color, lw) {
  const I = ICONS[name]; if (!I) return false; const k = (size || 24) / 24; g.save(); g.translate(x, y); g.scale(k, k);
  g.strokeStyle = color || '#fff'; g.lineWidth = lw || 1.9; g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = 'transparent';
  for (const q of I) { g.beginPath();
    if (q[0] === 'p') { let p = P2D.get(q[1]); if (!p) { p = new Path2D(q[1]); P2D.set(q[1], p) } g.stroke(p); continue }
    if (q[0] === 'c') g.arc(q[1], q[2], q[3], 0, Math.PI * 2);
    else { const [, rx, ry, w, h, r] = q; if (g.roundRect) g.roundRect(rx, ry, w, h, r); else g.rect(rx, ry, w, h) }
    g.stroke() }
  g.restore(); return true;
}
const mix = (hex, to, f) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16), ch = s => Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * f); return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')' };
/** האריח של אפליקציה (‎.phoneIcon): ריבוע עגול (רדיוס 15/48) עם מעבר מהצבע שלה לצבע כהה ב-55%, צל, והאייקון הלבן במרכז */
export function drawAppTile(g, app, x, y, size) {
  const s = size || 48, r = s * 15 / 48, gr = g.createLinearGradient(x, y, x + s, y + s); gr.addColorStop(0, app.c); gr.addColorStop(1, mix(app.c, '#000000', .45));
  g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = s * .2; g.shadowOffsetY = s * .08; g.fillStyle = gr; g.beginPath();
  if (g.roundRect) g.roundRect(x, y, s, s, r); else g.rect(x, y, s, s); g.fill(); g.restore();
  g.save(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); if (g.roundRect) g.roundRect(x + .5, y + .5, s - 1, s - 1, r); g.stroke(); g.restore();
  drawIcon(g, app.icon, x + s * .25, y + s * .25, s * .5, '#ffffff');
}

function cvs(doc, w, h, draw) { const c = doc.createElement('canvas'), d = Math.min(3, (doc.defaultView && doc.defaultView.devicePixelRatio) || 1); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px';
  const g = c.getContext('2d'); g.scale(d, d); draw(g); return c }
/** בונה את הטלפון של המקור ב-DOM (אותם מזהים ומחלקות כמו ב-shell.html הישן, כדי ש-CSS של styles.js יחול כמו שהוא).
    opt: {apps (PHONE_APPS), title ('טלפון'), time ('22:00'), carrier ('TurboTel'), hero: {label, value, chips:[…]}, onApp(id)} → {overlay, shell, main, show(on)} */
export function buildPhone(doc, opt) {
  doc = doc || document; opt = opt || {}; const apps = opt.apps || PHONE_APPS, el = (t, a, kids) => { const e = doc.createElement(t); for (const k in a || {}) if (k === 'text') e.textContent = a[k]; else e.setAttribute(k, a[k]); for (const c of kids || []) e.appendChild(c); return e };
  const sig = cvs(doc, 16, 11, g => { g.fillStyle = '#dce9ef'; [[0, 7, 4], [4.3, 5, 6], [8.6, 2.5, 8.5], [13, 0, 11]].forEach(([x, y, h]) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, 3, h, 1) : g.rect(x, y, 3, h); g.fill() }) });
  const bat = cvs(doc, 22, 11, g => { g.strokeStyle = g.fillStyle = '#dce9ef'; g.beginPath(); g.roundRect ? g.roundRect(.5, .5, 18, 10, 3) : g.rect(.5, .5, 18, 10); g.stroke(); g.beginPath(); g.roundRect ? g.roundRect(2.5, 2.5, 12, 6, 1.5) : g.rect(2.5, 2.5, 12, 6); g.fill(); g.beginPath(); g.moveTo(20.5, 3.5); g.lineTo(20.5, 7.5); g.stroke() });
  const glyph = d => cvs(doc, 18, 18, g => { g.scale(.75, .75); g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)) });
  const status = el('div', { id: 'phoneStatus' }, [el('span', { id: 'phoneTime', text: opt.time || '22:00' }), el('span', { class: 'sig' }, [doc.createTextNode(opt.carrier || 'TurboTel'), sig, bat])]);
  const head = el('div', { id: 'phoneHead' }, [el('button', { id: 'phoneBack', 'aria-label': 'חזרה' }, [glyph('M9 5l7 7-7 7')]), el('div', { id: 'phoneTitle', text: opt.title || 'טלפון' }), el('button', { id: 'phoneClose', 'aria-label': 'סגור' }, [glyph('M6 6l12 12M18 6L6 18')])]);
  const main = el('div', { id: 'phoneMain' });
  if (opt.hero) main.appendChild(el('div', { class: 'phero' }, [el('div', {}, [el('small', { text: opt.hero.label }), el('strong', { text: opt.hero.value })]), el('div', { class: 'phs' }, (opt.hero.chips || []).map(t => el('span', { text: t })))]));
  const grid = el('div', { class: 'phoneGrid' });
  for (const a of apps) { const b = el('button', { class: 'phoneApp', 'data-app': a.id }, [el('i', { class: 'phoneIcon', style: '--c:' + a.c }, [cvs(doc, 26, 26, g => drawIcon(g, a.icon, 1, 1, 24, '#ffffff'))]), el('span', { text: a.name })]);
    if (opt.onApp) b.addEventListener('click', () => opt.onApp(a.id)); grid.appendChild(b) }
  main.appendChild(grid);
  const shell = el('div', { id: 'phoneShell' }, [status, head, main, el('div', { id: 'phoneHomeBar', title: 'מסך הבית' }, [el('div', { class: 'phonePill' })])]);
  const overlay = el('div', { id: 'phoneOverlay' }, [shell]); doc.documentElement.lastElementChild.appendChild(overlay);
  return { overlay, shell, main, grid, show(on) { overlay.classList.toggle('show', on !== false) } };
}
