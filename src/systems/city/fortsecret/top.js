// "סוד המבצר" · מעל האדמה: 1 השער השווה · 2 התוכנית השבורה · 3 פנקס המחסנאי · 4 אש על החומה. גם החותמות, גלגלי הברז ושבעת הסימנים שבקירות.
import { hash1 } from '../geo.js';
import { TOWERS, KEEP, STORES } from '../../../shared/fortress.js';
import { Y, SIG, ARCH, BUCKET, HAMMER, LADDER, WHEEL, JAR, STONES, GATE_W, HOOKS, SCALES, PLAN0, planDone, GOODS, ROOMS as TAGS0, storeRules, storesSolved, EMPTY_ROOM, roomA, FIRES, BROKEN, plaque, FIRE_AT, RING, SEALS, MARKS, PIPES } from './data.js';
import { ROOMS, DOORS } from './layout.js';
import { sigSvg, esc } from './engine.js';
import { PAL, sig, slab, text, ease } from './kit.js';

export const SAFE = { a: 6, b: -9, y: Y, d: [-0.3, 1] };
const disc = (s) => `<svg viewBox="0 0 100 100" width="32" height="32"><circle cx="50" cy="50" r="46" fill="#c08a3e"/><g transform="translate(20 20) scale(.6)"><path d="${SIG[s].d}" fill="none" stroke="#2a1a0c" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
const valveIcon = (s) => `<svg viewBox="0 0 100 100" width="32" height="32"><circle cx="50" cy="50" r="40" fill="none" stroke="#5fd0c8" stroke-width="12"/><g transform="translate(25 25) scale(.5)"><path d="${SIG[s].d}" fill="none" stroke="#5fd0c8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
export const sealId = (s) => 'seal' + s, valveId = (s) => 'valve' + s;
export const ITEMS = { plan: { name: 'התוכנית של המפעל', desc: 'תשעה שברים שחוברו. אפשר להסתכל בה מהפנקס, בכל רגע', icon: '<svg viewBox="0 0 100 100" width="32" height="32"><path d="M12 14H88V86H12ZM12 38H60M60 14V60M34 38V86M34 60H88" fill="none" stroke="#ffe0a8" stroke-width="7"/></svg>', view: () => `<img alt="התוכנית" src="${planImg()}" style="display:block;margin:auto;max-height:62vh;max-width:100%">` } };
for (const q of SEALS) ITEMS[sealId(q.s)] = { name: `חותם: ${SIG[q.s].n}`, desc: `נמצא: ${q.place}. כתוב עליו: "${q.t}"`, icon: disc(q.s) };
for (const s of [JAR, LADDER, BUCKET]) ITEMS[valveId(s)] = { name: `גלגל ברז: ${SIG[s].n}`, desc: 'גלגל נחושת. מתאים לברז עם אותו סימן', icon: valveIcon(s) };
export const giveSeal = (G, s, t) => { const q = SEALS.find((x) => x.s === s); G.note(`חותם ${SIG[s].n}: "${q.t}"${G.S.mode === 'hard' ? ` (נמצא: ${q.place})` : ''}`); G.give(sealId(s), t); };

// ---------- התוכנית: ציור אחד שלם, והשברים הם חלקים ממנו ----------
let PLAN = null; const PX = 720;
function planCanvas() {
  if (PLAN) return PLAN; const cv = PLAN = document.createElement('canvas'); cv.width = cv.height = PX; const g = cv.getContext('2d'); slab(g, PX, PX, '#d6ab78', '#d6ab78'); g.strokeStyle = '#4a2c14'; g.lineWidth = 16; g.strokeRect(12, 12, PX - 24, PX - 24); g.lineWidth = 3; g.strokeRect(30, 30, PX - 60, PX - 60);
  const X = (a) => 62 + a * 10.6, Z = (b) => 418 + b * 10.2; g.strokeStyle = PAL.ink; g.lineWidth = 6; g.fillStyle = 'rgba(255,238,200,.45)'; const box = (r) => { g.fillRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * 10.6, (r[3] - r[1]) * 10.2); g.strokeRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * 10.6, (r[3] - r[1]) * 10.2); };
  for (const k in ROOMS) box(ROOMS[k]); g.lineWidth = 12; for (const d of Object.values(DOORS)) { g.strokeStyle = '#d6ab78'; g.beginPath(); if (d.ax === 'a') { g.moveTo(X(d.p - 0.4), Z(d.c)); g.lineTo(X(d.p + d.d + 0.4), Z(d.c)); } else { g.moveTo(X(d.c), Z(d.p - 0.4)); g.lineTo(X(d.c), Z(d.p + d.d + 0.4)); } g.lineWidth = 16; g.stroke(); }
  g.strokeStyle = '#2b7f86'; g.lineWidth = 9; g.setLineDash([16, 9]); g.beginPath(); g.moveTo(X(-3), Z(-25)); g.lineTo(X(20.4), Z(-25)); g.lineTo(X(20.4), Z(-23)); g.lineTo(X(36), Z(-23)); g.lineTo(X(36), Z(-20.5)); g.lineTo(X(55.3), Z(-20.5)); g.lineTo(X(55.3), Z(-1)); g.lineTo(X(60), Z(-1)); g.stroke(); g.setLineDash([]);
  const T = (t, a, b, px = 21) => text(g, t, X(a), Z(b), px); T('הבור', -0.6, -28.6, 22); T('אולם הבנאים', 20.4, -30.3); T('חדר ההד', 18, -11.8); T('גלגלים', 35.1, -29.6); T('מפה', 47.6, -15); T('תעלות', 45.3, -4); T('הארמון', 57.2, 1.6, 22);
  // הצפון האמיתי: 128.7 מעלות עם כיוון השעון מהציר a
  { const t = (128.7 * Math.PI) / 180, x = 112, y = 372, c = Math.cos(t), s = Math.sin(t); g.strokeStyle = g.fillStyle = '#8a2a18'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - c * 34, y - s * 34); g.lineTo(x + c * 20, y + s * 20); g.stroke(); g.beginPath(); g.moveTo(x + c * 40, y + s * 40); g.lineTo(x + c * 14 - s * 14, y + s * 14 + c * 14); g.lineTo(x + c * 14 + s * 14, y + s * 14 - c * 14); g.fill(); text(g, 'צפון', x + 62, y - 6, 25, '#8a2a18'); }
  g.strokeStyle = PAL.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(44, 470); g.lineTo(PX - 44, 470); g.moveTo(452, 470); g.lineTo(452, PX - 44); g.stroke();
  text(g, 'צינורות ההד, אורך בצעדים', 240, 504, 24); PIPES.forEach((l, i) => { const y = 538 + i * 26; text(g, String(i + 1), 416, y, 26, '#8a2a18'); g.fillStyle = '#7b5230'; g.fillRect(392 - l * 13, y - 8, l * 13, 16); g.fillStyle = '#e9cd9d'; for (let k = 1; k < l; k++) g.fillRect(392 - k * 13, y - 8, 1.5, 16); text(g, String(l), 392 - l * 13 - 24, y, 25); });
  text(g, 'גלגלי השיניים', 584, 502, 24); text(g, '4 סיבובי ידית', 584, 534, 25, '#8a2a18'); text(g, 'הם סיבוב תוף אחד', 584, 562, 22); g.beginPath(); g.moveTo(452, 588); g.lineTo(PX - 44, 588); g.stroke(); text(g, 'הדלת של המכל', 584, 616, 24); text(g, '9 מידות בדיוק', 584, 648, 26, '#8a2a18'); return cv;
}
const planImg = () => planCanvas().toDataURL('image/jpeg', 0.88);
/** שבר t מסובב r רבעים, אל (x, y) בגודל s */
function shard(g, t, r, x, y, s, gap = 0) { const c = planCanvas(), q = PX / 3; g.save(); g.translate(x + s / 2, y + s / 2); g.rotate((r * Math.PI) / 2); const h = s / 2 - gap; g.drawImage(c, (t % 3) * q, Math.floor(t / 3) * q, q, q, -h, -h, 2 * h, 2 * h); if (gap) { g.strokeStyle = 'rgba(60,34,14,.7)'; g.lineWidth = 2; g.strokeRect(-h, -h, 2 * h, 2 * h); } g.restore(); }

const fires = (G) => G.ls('fires', { n: [0, 0, 0, 0, 0] }), tray = (G) => G.ls('plan', { tile: PLAN0.tile.slice(), rot: PLAN0.rot.slice() }), hooks = (G) => G.ls('stores', { h: TAGS0.slice() }).h, basket = (G) => G.ls('gate', { in: [] }).in;
const all3 = (G) => [JAR, LADDER, BUCKET].every((s) => G.has(valveId(s)) || G.solved('water'));

// ---------- החידות ----------
export const PUZ = {
  gate: { id: 'gate', zone: 0, at: [14, -41], title: 'השער השווה', next: () => 'השער נפתח רק מול משקל שווה לו. המאזניים חרוטים על המגדל',
    hints: ['תן לסולם את המשקל 1. מהמאזניים העליונים יוצא הדלי, ומאלה שמתחתיהם הפטיש. תמשיך למטה, שורה אחרי שורה.', 'הדלי שוקל 2, הפטיש 3 והקשת 5. עכשיו אפשר לחשב את הגלגל, את הכד ואת השער עצמו. וזכור: שלושה ווים, וכולם מלאים.', 'השער שוקל 12. סולם 1, פטיש 3 וכד 8.'] },
  plan: { id: 'plan', zone: 0, at: [17.4, 22.4], open: (G) => G.solved('gate'), title: 'התוכנית השבורה', next: () => 'לד"ר אלקנה יש תשעה שברי חרס, בבית המפקד שמעבר לרחבה', onHint(G, n) { if (n !== 3) return; const p = tray(G); for (const i of [0, 4, 8]) { const j = p.tile.indexOf(i); [p.tile[i], p.tile[j]] = [p.tile[j], p.tile[i]]; [p.rot[i], p.rot[j]] = [0, p.rot[i]]; } const M = G.ui.modal; if (M && M.redraw) M.redraw(); },
    hints: ['המסגרת הכהה נמצאת רק בקצוות. מי שיש לו פינה של מסגרת הוא שבר פינה.', 'בשורה התחתונה הכתב ישר, והחלק של "צינורות ההד" משמאל לחלק של "גלגלי השיניים". שלושת החדרים הגדולים הם בשורה העליונה והאמצעית.', 'האלכסון, מלמעלה משמאל ועד למטה מימין, הונח במקומו. נשארו שישה.'],
    async after(G) { G.give('plan', false); G.note('התוכנית: חץ הצפון, אורכי ששת הצינורות, ארבעה סיבובי ידית לסיבוב תוף אחד, ותשע מידות בדלת של המכל.'); await G.R.line('fort.plan.1'); G.give(valveId(JAR), 'גלגל ברז עם סימן של כד.'); await G.sleep(1500); giveSeal(G, HAMMER, 'וגם חותם נחושת: פטיש.'); three(G); } },
  stores: { id: 'stores', zone: 0, at: [2.4, 18], open: (G) => G.solved('gate'), title: 'פנקס המחסנאי', next: (G) => (G.solved('stores') ? 'משהו זז בחדר 3 של המחסנים' : 'במחסנים, בקצה השורה, תלוי הלוח של המחסנאי. מישהו ערבב את התגים'),
    hints: ['רק לשלושה חדרים יש גג. שלוש סחורות עמדו שם, ושתיים מהן לא היו שכנות. מי חייב לעמוד ביניהן?', 'התמרים בחדר 5. עכשיו תניח את השמן ב־4, ואחר כך ב־6, ותבדוק איפה התבואה והמים נתקעים.', 'שמן 4, תמרים 5, דבש 6, תבואה 7, חבלים 8, מים 1.'], async after(G) { G.sfx('door'); await G.sleep(900); await G.R.line('fort.stores.1'); } },
  fires: { id: 'fires', zone: 0, at: [-50, 2], open: (G) => G.solved('gate'), title: 'אש על החומה', next: () => 'בחמשת מגדלי החומה יש סלי אש. ההוראה חרוטה ליד הדלת של מגדל התצפית', keep: true,
    hints: ['שומר לא סופר את האש שלו. הוא סופר רק את שני השכנים שלו לאורך החומה.', 'מצא שני לוחות שיחד סופרים ארבעה מגדלים שונים. מה שחסר עד תשע הוא המגדל החמישי.', 'במגדל שהלוח שלו נשבר שורפים שלושה עצים. במגדל שלידו, המזרחי, רק עץ אחד.'], async after(G) { G.sfx('unlock'); await G.R.line('fort.fires.1'); G.say('על גג מגדל התצפית נפתחה תיבה.'); } },
};
async function three(G) { if (all3(G) && !G.S.seen.three) { G.S.seen.three = 1; await G.sleep(1800); await G.R.line('fort.three.1'); } }

// ---------- המקומות ----------
export function spots(R) {
  const L = [
    { id: 'relief', a: 11.9, b: -40.9, r: 1.0, pri: 0.4, text: 'להסתכל על המאזניים החרוטים', run: (G) => G.view('המאזניים שעל השער', `<img alt="מאזניים" src="${G.h.relief.material.map.image.toDataURL()}" style="display:block;margin:auto;max-height:56vh">`, { puzzle: PUZ.gate, note: 'השער: דלי שווה שני סולמות. דלי ועוד דלי שווים פטיש ועוד סולם. קשת שווה דלי ועוד פטיש. גלגל ועוד סולם שווים קשת ועוד פטיש. כד ועוד סולם שווים גלגל ועוד דלי. השער שווה גלגל ועוד קשת.' }) },
    { id: 'gate', a: 14.3, b: -41.3, r: 1.9, text: 'לשקול את השער', sub: 'סל, שלושה ווים וחמש אבנים', when: (G) => !G.solved('gate'), run: gateFocus },
    { id: 'gateSeal', a: 16.1, b: -40.6, r: 1.6, pri: 1, text: 'לקחת את מה שבתחתית הסל', when: (G) => G.solved('gate') && !G.S.seen.gateSeal, run(G) { G.S.seen.gateSeal = 1; giveSeal(G, ARCH, 'בתחתית הסל היה חותם נחושת: קשת.'); } },
    { id: 'elkana', a: 24.4, b: 21.2, r: 2.2, text: 'לדבר עם ד"ר אלקנה', when: (G) => G.solved('gate'), run: (G) => G.say(G.solved('flow') ? 'תעלה את החותמות לאולם העמודים. שם מנחם השאיר את השולחן האחרון.' : !G.solved('plan') ? 'השברים על השולחן הקטן, ליד הפסיפס. אני מנסה כבר שנים, ואולי צריך עיניים חדשות.' : all3(G) ? 'שלושת הברזים בירידה לבור. תסתכל על הקו הלבן שעל הקיר, הוא לא שם סתם.' : 'בפנקס יש לך את התוכנית. חסרים עוד גלגלי ברז: אחד קשור למחסנים, ואחד לשומרים שעל החומה.', 'ד"ר אלקנה') },
    { id: 'plan', a: 17.6, b: 22.5, r: 1.7, text: (G) => (G.solved('plan') ? 'להסתכל בתוכנית' : 'לחבר את השברים'), when: (G) => G.solved('gate'), run: (G) => (G.solved('plan') ? G.view('התוכנית של המפעל', ITEMS.plan.view()) : planWin(G)) },
    { id: 'stores', a: 2.3, b: 18, r: 1.9, text: 'לסדר את לוח המחסנאי', when: (G) => G.solved('gate') && !G.solved('stores'), run: storesWin },
    { id: 'slab', a: roomA(EMPTY_ROOM), b: 24.6, r: 1.8, text: 'לפתוח את התיבה', when: (G) => G.solved('stores') && !G.S.seen.slab, run(G) { G.S.seen.slab = 1; G.sfx('creak'); G.give(valveId(LADDER), 'גלגל ברז עם סימן של סולם.'); setTimeout(() => { if (!G.dead) { giveSeal(G, JAR, 'ומתחתיו חותם נחושת: כד.'); three(G); } }, R.quick ? 20 : 1700); } },
    { id: 'keepSign', a: KEEP.a + KEEP.h + 1.5, b: -1.4, r: 1.5, text: 'לקרוא את הוראות השומרים', when: (G) => G.solved('gate'), run: (G) => G.view('הוראות לשומרי החומה', `<img alt="הוראות" src="${G.h.keepSign.material.map.image.toDataURL()}" style="display:block;margin:auto;max-height:52vh;max-width:100%">`, { puzzle: PUZ.fires, note: 'החומה: שורפים הלילה תשעה עצים, אף מגדל לא נשאר חשוך. כל שומר סופר רק את שני השכנים שלו לאורך החומה.' }) },
    { id: 'keepBox', a: -53.6, b: 0.4, y: Y + KEEP.top, r: 1.7, text: 'לפתוח את התיבה של השומר', when: (G) => G.solved('fires') && !G.S.seen.keepBox, run(G) { G.S.seen.keepBox = 1; G.sfx('creak'); G.give(valveId(BUCKET), 'גלגל ברז עם סימן של דלי.'); setTimeout(() => { if (!G.dead) { giveSeal(G, LADDER, 'ובתחתית חותם נחושת: סולם.'); three(G); } }, R.quick ? 20 : 1700); } },
  ];
  FIRE_AT.forEach((q, i) => L.push({ id: 'fire' + i, a: q.a, b: q.b, r: 2.1, text: (G) => (G.solved('fires') ? 'סל האש' : ['לשים עץ אחד בסל', 'להוסיף עץ שני', 'להוסיף עץ שלישי', 'להוציא את כל העצים'][fires(G).n[i]]), sub: (G) => `${i === BROKEN ? 'הלוח שבור' : `על הלוח: "אצל השכנים שלי ${plaque(i)} עצים"`} · בסל עכשיו ${fires(G).n[i]}`, when: (G) => G.solved('gate') && !G.solved('fires'), run(G) { const n = fires(G).n; n[i] = (n[i] + 1) % 4; G.sfx(n[i] ? 'ignite' : 'splash'); if (i !== BROKEN) G.note(`${NAMES[i]}: "אצל השכנים שלי ${plaque(i)} עצים".`); else G.note(`${NAMES[i]}: הלוח שבור.`); if (n.every((v, k) => v === FIRES[k])) G.solve('fires'); else if (n.reduce((s, v) => s + v, 0) === 9 && !n.includes(0)) G.say('תשעה עצים, אבל לפחות שומר אחד סופר אחרת.'); } }));
  MARKS.forEach((q, i) => L.push({ id: 'mark' + i, a: q.a + q.d[0] * 0.9, b: q.b + q.d[1] * 0.9, y: q.y, r: 1.2, pri: -0.5, text: 'לנקות את האבק מהסימן', when: (G) => !G.S.marks.includes(q.s) && G.solved(q.s === WHEEL ? 'arch' : 'gate'), run(G) { G.S.marks.push(q.s); G.sfx('gold'); G.say(G.S.marks.length === 7 ? 'שבעת סימני הבנאים אצלך. זה מה שראש הבנאים היה בודק ראשון.' : `סימן של קבוצת בנאים: ${SIG[q.s].n}. ${G.S.marks.length} מתוך 7.`); } }));
  return L;
}
const NAMES = ['המגדל המזרחי', 'המגדל שמעל הבור', 'המגדל שליד הסככה', 'המגדל שליד בית המפקד', 'המגדל שמאחורי המחסנים'];

// ---------- 1. השער ----------
function gateFocus(G) {
  const b = basket(G), A = G.h.gateA; let busy = false;
  G.openFocus({ title: 'השער השווה', puzzle: 'gate', cam: { a: 13.3, b: -46.6, y: Y + 2.5, fov: 56 }, look: { a: 13.7, b: -39.5, y: Y + 1.75 },
    status: () => (busy ? 'השער זז…' : `בסל ${b.length} מתוך ${HOOKS}. F על אבן: להניח או להוציא`), buttons: () => [...STONES.map((q, i) => ({ id: 's' + i, label: SIG[q.s].n, on: b.includes(i), off: busy })), { id: 'go', label: 'לשחרר את החבל', off: busy }],
    async press(id) {
      if (busy) return; if (id !== 'go') { const i = +id.slice(1), k = b.indexOf(i); if (k >= 0) b.splice(k, 1); else if (b.length < HOOKS) b.push(i); else { G.wrong('יש רק שלושה ווים, וכולם תפוסים.'); return; } G.sfx('slide'); G.save(); return; }
      if (b.length < HOOKS) { G.wrong('וו ריק נתפס בחבל. כל שלושת הווים צריכים להיות מלאים.'); return; } const w = b.reduce((s, i) => s + STONES[i].w, 0); busy = true; G.sfx('lever'); A.mode = w < GATE_W ? 'light' : w > GATE_W ? 'heavy' : 'open'; A.t = 0; A.k = w / GATE_W;
      if (w === GATE_W) { await G.sleep(1500); G.R.D.gate.set(false); await G.solve('gate'); await G.R.line('fort.gate.1'); return; } await G.sleep(1900); if (G.dead) return; busy = false; A.mode = ''; G.wrong(w < GATE_W ? 'קל מדי: השער רעד ונשאר במקום.' : 'כבד מדי: הסל נחבט ברצפה, והשער קפץ וחזר.');
    } });
}
// ---------- 2. התוכנית ----------
function planWin(G) {
  const p = tray(G); let sel = -1, turned = false; G.openPuzzle('plan', (el, M) => {
    el.innerHTML = '<p>F בוחר שבר. עוד F מסובב אותו. מיד אחרי שבחרת, F על שבר אחר מחליף ביניהם.</p><div class="fs-grid" style="grid-template-columns:repeat(3,auto)"></div>'; const grid = el.querySelector('.fs-grid'), s = Math.min(170, Math.floor((innerHeight - 330) / 3)); grid.style.gap = '3px';
    for (let i = 0; i < 9; i++) { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.style.padding = '2px'; const c = document.createElement('canvas'); c.width = c.height = 240; c.style.cssText = `display:block;width:${s}px;height:${s}px`; b.append(c); grid.append(b); }
    const draw = M.redraw = () => { [...grid.children].forEach((b, i) => { b.classList.toggle('on', i === sel); const g = b.firstChild.getContext('2d'); g.clearRect(0, 0, 240, 240); shard(g, p.tile[i], p.rot[i], 0, 0, 240); }); }; draw();
    grid.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || G.solved('plan')) return; const i = +b.dataset.i; if (sel < 0 || (turned && sel !== i)) { sel = i; turned = false; } else if (sel === i) { p.rot[i] = (p.rot[i] + 1) % 4; turned = true; G.sfx('slide'); } else { [p.tile[i], p.tile[sel]] = [p.tile[sel], p.tile[i]]; [p.rot[i], p.rot[sel]] = [p.rot[sel], p.rot[i]]; sel = -1; G.sfx('paper'); } draw(); G.save(); if (planDone(p)) G.solve('plan'); });
    return () => {};
  });
}
// ---------- 3. המחסנים ----------
function storesWin(G) {
  const h = hooks(G); let sel = -1; G.openPuzzle('stores', (el) => {
    const draw = () => { el.innerHTML = `<div class="fs-tablet">${storeRules.map((r) => `<p>· ${esc(r.t)}</p>`).join('')}</div><p class="muted">החדרים ממוספרים מ־1 עד 8, וגג מסומן ב־⌂. בוחרים תג, ואז וו: הם מתחלפים.</p><div class="fs-grid" style="direction:rtl;grid-template-columns:repeat(8,1fr)">${h.map((g, i) => `<button type="button" data-i="${i}" class="${i === sel ? 'on' : ''}" style="padding:8px 2px"><small>חדר ${i + 1}${i > 2 && i < 6 ? ' ⌂' : ''}</small><br>${GOODS[g]}</button>`).join('')}</div><div class="row" style="justify-content:center"><button type="button" class="gold" data-go>למשוך בידית</button></div>`; }; draw();
    const on = (e) => { const b = e.target.closest('button'); if (!b || G.solved('stores')) return; if (b.dataset.go != null) { G.sfx('lever'); if (storesSolved(h)) G.solve('stores'); else G.wrong(`הידית חזרה למקום. ${G.S.mode === 'hard' ? (() => { const p = []; h.forEach((g, i) => { p[g] = i + 1; }); const n = storeRules.filter((r) => r.f(p)).length; return `${n} מתוך ${storeRules.length} המשפטים מתקיימים.`; })() : 'משהו בלוח לא מסתדר עם מה שכתוב.'}`); return; } const i = +b.dataset.i; if (sel < 0) sel = i; else { [h[i], h[sel]] = [h[sel], h[i]]; sel = -1; G.sfx('click'); G.h.tags.redraw(); G.save(); } draw(); };
    el.addEventListener('click', on); return () => el.removeEventListener('click', on);
  });
}

// ---------- מה שרואים ----------
export function build(R, K) {
  const G = R.G, h = G.h, o = K.out(0.34), W = PAL; G.R = R; h.gateA = { mode: '', t: 0, k: 0 };
  // השער: תבליט המאזניים, האבנים, הסל והסבכה
  const arm = (g, x, y, s) => { g.strokeStyle = W.ink; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y); g.lineTo(x, y + 26); g.moveTo(x - 15, y + 28); g.lineTo(x + 15, y + 28); g.stroke(); };
  h.relief = K.board(11.36, Y + 2.0, -39.57, [0, -1], 1.72, 2.6, 440, (g, w, q) => { slab(g, w, q); SCALES.forEach(([l, r], i) => { const y = 84 + i * 104; arm(g, w / 2, y, 150); const row = (L, cx) => L.forEach((s, k) => { const x = cx + (k - (L.length - 1) / 2) * 72; if (s === 'gate') { g.strokeStyle = '#8a2a18'; g.lineWidth = 7; g.strokeRect(x - 32, y - 66, 64, 58); g.beginPath(); for (const d of [-17, 0, 17]) { g.moveTo(x + d, y - 66); g.lineTo(x + d, y - 8); } g.moveTo(x - 32, y - 37); g.lineTo(x + 32, y - 37); g.stroke(); } else sig(g, s, x, y - 38, 58); }); row(l, w / 2 - 92); row(r, w / 2 + 92); }); });
  h.stones = STONES.map((q, i) => { const m = K.mv(10.95, Y, -43.75 + i * 0.62, [1, 0], (p) => { p.box(0, 0, 0, 0.5, 0.5, 0.42, W.stone).box(0, 0.5, 0, 0.12, 0.1, 0.12, W.iron); }), b = K.board(0, 0, 0, [1, 0], 0.4, 0.4, 96, (g, w) => { slab(g, w, w, '#e2be88'); sig(g, q.s, w / 2, w / 2, w * 0.7); }); b.removeFromParent(); m.add(b); b.position.set(0, 0.26, -0.225); b.rotation.set(0, 0, 0); m.userData.q = -43.75 + i * 0.62; return m; });
  o.at2(11.0, -40.35, Y, [0.4, -1]); o.box(-0.2, 0, 0, 0.3, 0.42, 0.34, W.stone).box(0.24, 0, 0.1, 0.26, 0.24, 0.34, W.stoneD); { const b = K.board(11.0, Y + 0.2, -40.62, [0.4, -1], 0.34, 0.34, 96, (g, w) => { g.save(); g.beginPath(); g.rect(0, 0, w * 0.52, w); g.clip(); sig(g, WHEEL, w / 2, w / 2, w * 0.8); g.restore(); }, { clear: true }); void b; }
  o.at2(16.2, -39.7, Y, [0, -1]); o.box(0, 4.3, 0.1, 0.16, 0.16, 1.6, W.woodD).cyl(0, 4.12, -0.55, 0.14, 0.14, 0.12, W.iron); o.box(-2.2, 4.32, 0.7, 4.6, 0.12, 0.12, W.woodD);
  h.rope = K.mv(16.2, Y + 4.2, -40.25, [0, -1], (p) => p.box(0, -1, 0, 0.05, 1, 0.05, W.rope), 0.4); h.basket = K.mv(16.2, Y + 2.4, -40.25, [0, -1], (p) => { p.box(0, 0, 0, 0.9, 0.07, 0.62, W.wood); for (const s of [-1, 1]) { p.box(s * 0.43, 0.05, 0, 0.05, 0.34, 0.62, W.woodD).box(0, 0.05, s * 0.3, 0.9, 0.22, 0.05, W.woodD); p.rod([s * 0.42, 0.36, 0], [0, 0.95, 0], 0.02, W.rope); } for (const x of [-0.28, 0, 0.28]) p.box(x, 0.3, -0.33, 0.04, 0.16, 0.06, W.bronze); }, 0.4);
  h.grate = K.mv(14, Y, -38.5, [0, -1], (p) => { for (let i = 0; i < 9; i++) p.box(-1.6 + i * 0.4, 0, 0, 0.08, 3.9, 0.08, W.iron); for (const y of [0.35, 1.35, 2.35, 3.35]) p.box(0, y, 0, 3.36, 0.1, 0.1, '#62686c'); for (let i = 0; i < 9; i++) p.cyl(-1.6 + i * 0.4, -0.12, 0, 0.01, 0.06, 0.14, W.iron, 5); }, 0.42); h.gy = 0;
  // בית המפקד: שולחן השברים
  o.at2(16.6, 23.7, Y, [1, -1]); o.box(0, 0.72, 0, 1.9, 0.07, 1.5, W.wood); for (const x of [-0.85, 0.85]) for (const z of [-0.65, 0.65]) o.box(x, 0, z, 0.09, 0.72, 0.09, W.woodD); o.box(0, 0.5, -0.72, 0.9, 0.2, 0.05, W.woodD).lantern(0.8, 0.79, 0.55); h.drawer = K.mv(16.6, Y, 23.7, [1, -1], (p) => p.box(0, 0.52, -0.72, 0.8, 0.16, 0.5, W.wood));
  h.shards = K.board(16.6, Y + 0.82, 23.7, [1, -1], 1.34, 1.34, 512, (g, w) => { const p = tray(G), q = w / 3, d = G.solved('plan'); for (let i = 0; i < 9; i++) shard(g, d ? i : p.tile[i], d ? 0 : p.rot[i], (i % 3) * q, Math.floor(i / 3) * q, q, d ? 0 : 5); }, { clear: true, flat: true });
  // המחסנים: מספרים, לוח התגים, לוח הרצפה והתיבה
  for (let n = 1; n <= 8; n++) K.board(roomA(n) + 1.35, Y + 1.25, 19.53, [0, -1], 0.52, 0.52, 96, (g, w) => { slab(g, w, w, '#e8cd9c'); text(g, String(n), w / 2, w * 0.54, w * 0.72); });
  o.at2(3.9, 18, Y, [-1, 0]); for (const s of [-1, 1]) o.box(s * 1.5, 0, 0, 0.12, 2.5, 0.12, W.woodD); o.box(0, 0.86, 0.04, 3.1, 1.5, 0.06, W.wood).box(0, 2.4, 0, 3.3, 0.1, 0.4, W.woodD).lantern(1.2, 2.05, -0.2);
  h.tags = K.board(3.82, Y + 1.6, 18, [-1, 0], 2.9, 1.34, 1024, (g, w, q) => { slab(g, w, q, '#c99f6b', '#6d4524'); text(g, 'לוח המחסנאי', w / 2, 44, 46); const H = hooks(G); for (let i = 0; i < 8; i++) { const x = w - 84 - i * 122, on = i > 2 && i < 6; if (on) { g.strokeStyle = '#7a4a24'; g.lineWidth = 8; g.beginPath(); g.moveTo(x - 56, 112); g.lineTo(x, 80); g.lineTo(x + 56, 112); g.stroke(); } text(g, String(i + 1), x, 142, 54, '#7a2f1d'); g.fillStyle = '#f0e0bb'; g.fillRect(x - 55, 200, 110, 92); g.fillStyle = '#3a2413'; g.beginPath(); g.arc(x, 196, 9, 0, 7); g.fill(); text(g, GOODS[H[i]], x, 248, 38, W.ink, 100); } text(g, 'ההוראות: F', w / 2, q - 60, 34, '#5a3b22'); });
  { const a = roomA(EMPTY_ROOM), b = 26.1; o.at2(a, b, Y, [0, -1]); o.box(0, -0.02, 0, 1.7, 0.05, 1.5, '#4a3220'); h.slab = K.mv(a, Y + 0.02, b, [0, -1], (p) => p.box(0, 0, 0, 1.6, 0.14, 1.4, W.stoneL).box(0, 0.14, -0.4, 0.3, 0.04, 0.06, W.iron)); h.chest = K.mv(a, Y - 0.6, b, [0, -1], (p) => p.box(0, 0, 0, 0.8, 0.4, 0.5, W.wood).box(0, 0.4, 0, 0.84, 0.08, 0.54, W.bronze), 0.7); }
  // החומה: סלי אש על המגדלים, סל עצים ולוח בתחתית, ההוראות והתיבה שעל הגג
  h.flames = []; h.logs = []; RING.forEach(([a, b], i) => {
    const k = TOWERS.indexOf(RING[i]), y = Y + 5.2 + hash1(k * 6151 + 3 * 9176 + 5) * 1.6, q = FIRE_AT[i], d = [q.da, q.db]; o.at2(a, b, y); o.cyl(0, 0, 0, 0.1, 0.1, 0.9, W.iron).cyl(0, 0.9, 0, 0.35, 0.62, 0.35, W.iron, 10); const F = K.flame(a, y + 1.15, b); F.top = 1; h.flames.push(F);
    const x = q.a + q.da * 0.9, z = q.b + q.db * 0.9; o.at2(x, z, Y, [-q.da, -q.db]); if (i !== BROKEN) o.box(-0.45, 1.06, 0.06, 0.9, 0.66, 0.04, W.woodD); o.cyl(0.55, 0, 0, 0.34, 0.42, 0.5, W.iron, 10).box(-0.45, 0, 0.05, 0.1, 1.2, 0.1, W.woodD); K.board(x - 0.45 * -q.db, Y + 1.38, z - 0.45 * q.da, [-q.da, -q.db], 0.86, 0.62, 200, (g, w, u) => { if (i === BROKEN) { g.beginPath(); g.moveTo(0, u); g.lineTo(0, u * 0.52); g.lineTo(w * 0.3, u * 0.64); g.lineTo(w * 0.52, u * 0.4); g.lineTo(w * 0.8, u * 0.7); g.lineTo(w, u * 0.6); g.lineTo(w, u); g.clip(); } slab(g, w, u); if (i === BROKEN) return; text(g, 'אצל השכנים שלי', w / 2, 32, 23); text(g, String(plaque(i)), w * 0.62, 90, 66, '#8a2a18'); g.fillStyle = '#6b4426'; for (let n = 0; n < 3; n++) g.fillRect(w * 0.18, 72 + n * 16, 56, 10); }, { clear: true });
    h.logs.push([0, 1, 2].map((n) => K.mv(x, Y, z, [-q.da, -q.db], (p) => { p.k = 0.6; p.rod([0.55 - 0.16 + n * 0.16, 0.2, -0.1], [0.55 - 0.3 + n * 0.3, 0.95, 0.12], 0.06, '#8a5a30'); })));
  });
  h.keepSign = K.board(KEEP.a + KEEP.h + 0.06, Y + 1.7, -1.4, [1, 0], 1.5, 1.7, 520, (g, w, q) => { slab(g, w, q); text(g, 'לשומרי החומה', w / 2, 52, 44); ['הלילה שורפים תשעה עצים.', 'אף מגדל לא נשאר חשוך.', 'שומר סופר רק את', 'שני השכנים שלו.'].forEach((s, i) => text(g, s, w / 2, 112 + i * 42, 33)); g.strokeStyle = W.ink; g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283 - 1.57, x = w / 2 + Math.cos(t) * 128, y = 430 + Math.sin(t) * 110; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.stroke(); for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283 - 1.57, x = w / 2 + Math.cos(t) * 128, y = 430 + Math.sin(t) * 110; g.fillStyle = '#a8452f'; g.fillRect(x - 24, y - 24, 48, 48); g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); } });
  { const a = -52.6, b = 0.4, y = Y + KEEP.top; h.box = K.mv(a, y, b, [-1, 0], (p) => p.box(0, 0, 0, 0.9, 0.5, 0.55, W.wood).box(0, 0.12, 0, 0.94, 0.08, 0.59, W.bronze)); h.lid = K.mv(a + 0.27, y + 0.5, b, [-1, 0], (p) => p.box(0, 0, -0.27, 0.94, 0.12, 0.6, W.woodD).box(0, 0.02, -0.56, 0.14, 0.14, 0.05, W.bronzeL)); h.lid.rotation.order = 'YXZ'; }
  // שבעת הסימנים
  h.marks = MARKS.map((q) => K.board(q.a, q.y + (q.dy || 1.5), q.b, q.d, 0.5, 0.5, 96, (g, w) => sig(g, q.s, w / 2, w / 2, w * 0.86, G.S.marks.includes(q.s) ? '#2f9d96' : '#4a2c14', 11), { clear: true }));
  o.done('top'); let slabK = 0, lidK = 0, marksN = -1, planK = -1;
  return {
    sync() { const n = fires(G).n; n.forEach((v, i) => { h.flames[i].set(v ? 0.45 + v * 0.45 : 0); h.logs[i].forEach((m, k) => { m.visible = k < v; }); }); if (G.S.marks.length !== marksN) { marksN = G.S.marks.length; h.marks.forEach((m) => m.redraw()); } const pk = tray(G).tile.join() + tray(G).rot.join() + !!G.solved('plan'); if (pk !== planK) { planK = pk; h.shards.redraw(); } R.D.gate.set(!G.solved('gate')); if (h.tagK !== hooks(G).join()) { h.tagK = hooks(G).join(); h.tags.redraw(); } },
    snap() { h.flames.forEach((f) => f.snap()); h.gy = G.solved('gate') ? 3.5 : 0; slabK = G.solved('stores') ? 1 : 0; lidK = G.solved('fires') ? 1 : 0; },
    step(_, dt, t) {
      const A = h.gateA, b = basket(G), open = G.solved('gate') || A.mode === 'open'; A.t += dt; let want = open ? 3.5 : 0; if (A.mode === 'light') want = Math.max(0, Math.sin(A.t * 14) * 0.05 * A.k * (A.t < 1.2 ? 1 : 0)); if (A.mode === 'heavy') want = A.t < 0.5 ? 1.5 * A.k : 0; h.gy = ease(h.gy, want, dt, A.mode === 'heavy' ? 7 : 1.8);
      const load = b.reduce((s, i) => s + STONES[i].w, 0) * 0.012, by = Y + 2.35 - load - (h.gy / 3.5) * 1.9; K.place(h.grate, 14, Y + h.gy, -38.5); K.place(h.basket, 16.2, by, -40.25); h.rope.scale.y = Math.max(0.1, Y + 4.2 - by - 0.9);
      h.stones.forEach((m, i) => { const k = b.indexOf(i); if (k < 0) K.place(m, 10.95, Y, m.userData.q); else K.place(m, 16.2 - 0.28 + k * 0.28, by + 0.08, -40.25); const s = k < 0 ? 1 : 0.56; m.scale.setScalar(s); m.rotation.y = -K.yawOf(k < 0 ? [1, 0] : [0, -1]); });
      for (const f of h.flames) f.step(dt, t); slabK = ease(slabK, G.solved('stores') ? 1 : 0, dt, 1.4); K.place(h.slab, roomA(EMPTY_ROOM) + slabK * 1.55, Y + 0.02 + Math.sin(Math.min(1, slabK * 1.3) * 3.14) * 0.25, 26.1); K.place(h.chest, roomA(EMPTY_ROOM), Y - 0.6 + slabK * 0.62, 26.1); h.chest.visible = slabK > 0.02;
      lidK = ease(lidK, G.solved('fires') ? 1 : 0, dt, 2); h.lid.rotation.x = lidK * 1.5; h.drawer.position.copy(K.world(16.6 + (G.solved('plan') ? 0.18 : 0), Y, 23.7 - (G.solved('plan') ? 0.18 : 0)));
    },
  };
}
void STORES; void sigSvg;
