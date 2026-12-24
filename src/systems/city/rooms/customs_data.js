// אולם המכס — הנתונים והכללים: מה יש במכולות (צלליות השיקוף), משמרת הבודק, והארגזים שלא נאספו. בלי three: הבדיקה קוראת מכאן ישר.
export const PAY = { right: 30, bonus: 60, count: 6 };             // ₪ לתשובה נכונה · תוספת על משמרת בלי טעות · מכולות במשמרת (עד 240 ליום)
export const CRATE = { price: 120, perDay: 3 };                    // ארגז סגור, עד 3 ביום משחק

export const rng = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mixIn = (...a) => { let h = 2166136261; for (const v of a) { h ^= v + 0x9e37; h = Math.imul(h, 16777619); h ^= h >>> 13; } return h >>> 0; };

// ---------- מה יש במכולה ----------
// כל סוג: שם ברשימה, כמה (min–max), וציור של פריט אחד בתוך ריבוע 1×1 (0,0 — מרכז התחתית, y למעלה שלילי). הצללית: מתכת כהה, עץ ובד בהירים
const TAU = Math.PI * 2, METAL = 'rgba(8,32,70,.92)', WOOD = 'rgba(176,92,24,.8)', SOFT = 'rgba(214,142,60,.62)', MID = 'rgba(38,112,92,.8)';
const ring = (g, x, y, r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const path = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
export const GOODS = {
  rugs: { name: 'שטיחים מגולגלים', n: [3, 6], draw(g) { dot(g, 0, -0.32, 0.31, SOFT); for (let k = 1; k < 6; k++) ring(g, 0, -0.32, 0.055 * k, 0.018, WOOD); } },
  bikes: { name: 'אופניים', n: [1, 4], draw(g) { for (const s of [-1, 1]) { ring(g, s * 0.3, -0.2, 0.18, 0.035, METAL); for (let a = 0; a < 4; a++) path(g, MID, 0.008, [s * 0.3 - Math.cos(a * 0.785) * 0.17, -0.2 - Math.sin(a * 0.785) * 0.17], [s * 0.3 + Math.cos(a * 0.785) * 0.17, -0.2 + Math.sin(a * 0.785) * 0.17]); } path(g, METAL, 0.04, [-0.3, -0.2], [-0.12, -0.5], [0.2, -0.5], [0, -0.2], [-0.3, -0.2]); path(g, METAL, 0.04, [0, -0.2], [-0.15, -0.6]); path(g, METAL, 0.04, [0.3, -0.2], [0.18, -0.66], [0.3, -0.7]); path(g, METAL, 0.06, [-0.25, -0.61], [-0.06, -0.61]); } },
  oranges: { name: 'ארגזי תפוזים', n: [2, 5], draw(g) { g.fillStyle = 'rgba(176,92,24,.35)'; g.fillRect(-0.42, -0.56, 0.84, 0.56); g.strokeStyle = WOOD; g.lineWidth = 0.035; g.strokeRect(-0.42, -0.56, 0.84, 0.56); for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - (j % 2); i++) dot(g, -0.31 + i * 0.155 + (j % 2) * 0.077, -0.1 - j * 0.155, 0.072, SOFT); } },
  piano: { name: 'פסנתר כנף', n: [1, 1], draw(g) { poly(g, WOOD, [-0.48, -0.34], [0.48, -0.34], [0.48, -0.5], [0.3, -0.52], [-0.05, -0.56], [-0.48, -0.56]); poly(g, 'rgba(176,92,24,.5)', [-0.46, -0.57], [0.36, -0.97], [0.44, -0.93], [0.1, -0.57]); for (const x of [-0.4, 0.1, 0.42]) path(g, METAL, 0.05, [x, -0.34], [x, 0]); for (let i = 0; i < 9; i++) path(g, METAL, 0.012, [-0.36 + i * 0.07, -0.53], [-0.3 + i * 0.07, -0.37]); g.fillStyle = METAL; g.fillRect(0.3, -0.5, 0.18, 0.05); } },
  engine: { name: 'מנוע סירה', n: [1, 2], draw(g) { g.fillStyle = METAL; g.fillRect(-0.36, -0.5, 0.66, 0.42); for (let i = 0; i < 4; i++) { g.fillRect(-0.33 + i * 0.16, -0.72, 0.11, 0.24); dot(g, -0.275 + i * 0.16, -0.29, 0.05, MID); } dot(g, 0.36, -0.3, 0.19, METAL); ring(g, 0.36, -0.3, 0.11, 0.025, MID); path(g, METAL, 0.05, [-0.36, -0.2], [-0.48, -0.2], [-0.48, -0.75]); g.fillRect(-0.4, -0.08, 0.76, 0.08); } },
  chairs: { name: 'כיסאות עץ', n: [2, 5], draw(g) { g.fillStyle = WOOD; for (const x of [-0.24, 0.18]) g.fillRect(x, -0.42, 0.06, 0.42); g.fillRect(-0.26, -0.48, 0.52, 0.07); g.fillRect(-0.26, -0.98, 0.06, 0.52); for (const y of [-0.92, -0.78, -0.64]) g.fillRect(-0.26, y, 0.17, 0.05); } },
  clocks: { name: 'שעוני קיר', n: [2, 5], draw(g) { ring(g, 0, -0.36, 0.3, 0.05, WOOD); dot(g, 0, -0.36, 0.26, 'rgba(214,142,60,.28)'); for (let i = 0; i < 12; i++) dot(g, Math.cos(i * 0.5236) * 0.21, -0.36 + Math.sin(i * 0.5236) * 0.21, 0.018, METAL); path(g, METAL, 0.03, [0, -0.52], [0, -0.36], [0.12, -0.3]); dot(g, 0, -0.36, 0.05, METAL); } },
  ducks: { name: 'ברווזי גומי', n: [3, 6], draw(g) { g.fillStyle = SOFT; g.beginPath(); g.ellipse(0, -0.2, 0.34, 0.2, 0, 0, TAU); g.fill(); poly(g, SOFT, [-0.36, -0.44], [-0.2, -0.3], [-0.3, -0.16]); dot(g, 0.2, -0.48, 0.17, SOFT); poly(g, WOOD, [0.34, -0.5], [0.5, -0.45], [0.34, -0.39]); dot(g, 0.24, -0.52, 0.025, METAL); } },
  pots: { name: 'סירי נחושת', n: [2, 5], draw(g) { g.fillStyle = MID; g.fillRect(-0.3, -0.42, 0.6, 0.4); g.fillStyle = METAL; g.fillRect(-0.34, -0.46, 0.68, 0.06); g.fillRect(-0.05, -0.56, 0.1, 0.1); for (const s of [-1, 1]) ring(g, s * 0.36, -0.3, 0.07, 0.035, METAL); } },
  tyres: { name: 'צמיגים', n: [2, 5], draw(g) { ring(g, 0, -0.34, 0.24, 0.17, MID); ring(g, 0, -0.34, 0.33, 0.02, METAL); ring(g, 0, -0.34, 0.15, 0.02, METAL); } },
  lamps: { name: 'מנורות עומדות', n: [2, 4], draw(g) { path(g, METAL, 0.04, [0, 0], [0, -0.66]); g.fillStyle = METAL; g.fillRect(-0.18, -0.05, 0.36, 0.05); poly(g, SOFT, [-0.27, -0.6], [0.27, -0.6], [0.15, -0.95], [-0.15, -0.95]); dot(g, 0, -0.68, 0.055, MID); } },
  violins: { name: 'כינורות', n: [2, 4], draw(g) { dot(g, 0, -0.2, 0.2, WOOD); dot(g, 0, -0.44, 0.155, WOOD); path(g, METAL, 0.045, [0, -0.5], [0, -0.92]); dot(g, 0, -0.94, 0.045, WOOD); for (const x of [-0.03, 0, 0.03]) path(g, METAL, 0.008, [x, -0.14], [x, -0.9]); path(g, METAL, 0.03, [0.27, -0.02], [0.31, -0.9]); } },
  sewing: { name: 'מכונות תפירה', n: [1, 3], draw(g) { g.fillStyle = METAL; g.fillRect(-0.42, -0.14, 0.84, 0.13); g.fillRect(0.2, -0.6, 0.17, 0.48); g.fillRect(-0.34, -0.64, 0.7, 0.17); g.fillRect(-0.34, -0.5, 0.1, 0.18); path(g, METAL, 0.018, [-0.29, -0.34], [-0.29, -0.13]); ring(g, 0.44, -0.5, 0.11, 0.035, MID); dot(g, 0.05, -0.7, 0.05, SOFT); } },
  melons: { name: 'אבטיחים', n: [3, 6], draw(g) { g.fillStyle = 'rgba(214,142,60,.5)'; g.beginPath(); g.ellipse(0, -0.28, 0.36, 0.27, 0, 0, TAU); g.fill(); for (let i = -2; i <= 2; i++) { g.strokeStyle = MID; g.lineWidth = 0.022; g.beginPath(); g.ellipse(0, -0.28, Math.abs(i) * 0.15 + 0.02, 0.27, 0, i < 0 ? Math.PI / 2 : -Math.PI / 2, i < 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); } } },
};
export const KINDS = Object.keys(GOODS);

/** מכולה: {no, list: [{kind, n}] — מה כתוב, seen: [{kind, n} | null] — מה רואים, bad: −1 או האינדקס שלא תואם, why} */
export function makeBox(day, i) {
  const r = rng(mixIn(day, i, 77)), pick = () => KINDS[Math.floor(r() * KINDS.length)], count = (k) => { const [a, b] = GOODS[k].n; return a + Math.floor(r() * (b - a + 1)); };
  const list = []; while (list.length < 3) { const k = pick(); if (!list.some((q) => q.kind === k)) list.push({ kind: k, n: count(k) }); }
  const seen = list.map((q) => ({ ...q })), no = 1000 + Math.floor(r() * 8999); let bad = -1, why = 'הכול לפי הרשימה';
  if (r() < 0.66) {
    bad = Math.floor(r() * 3); const q = list[bad], how = r();
    if (how < 0.5) { let k = pick(); while (list.some((z) => z.kind === k)) k = pick(); seen[bad] = { kind: k, n: count(k) }; why = `כתוב ${GOODS[q.kind].name}, ובפנים ${GOODS[k].name}`; }
    else if (how < 0.85 && GOODS[q.kind].n[1] > 2) { const n = q.n > GOODS[q.kind].n[0] && r() < 0.5 ? q.n - 1 : q.n + 1; seen[bad] = { kind: q.kind, n }; why = `${GOODS[q.kind].name}: כתוב ${q.n}, ובפנים ${n}`; }
    else { seen[bad] = null; why = `${GOODS[q.kind].name}: כתוב ברשימה, ובמכולה אין`; }
  }
  return { no, list, seen, bad, why };
}
export const rowText = (q) => `${GOODS[q.kind].name} × ${q.n}`;

// ---------- המשמרת: מצב שנשמר ב-R.mem.shift = {day, i, ok} ----------
/** אפשר לעבוד היום? null — כן; אחרת הסיבה */
export const shiftState = (mem, day) => { const s = mem.shift; return !s || s.day !== day ? 'new' : s.i < PAY.count ? 'open' : 'done'; };
export function startShift(mem, day) { if (shiftState(mem, day) === 'new') mem.shift = { day, i: 0, ok: 0 }; return mem.shift; }
/** תשובה: −1 (הכול תואם) או האינדקס של השורה. מחזיר {right, pay, bonus, box, last} ומקדם את המשמרת */
export function answer(mem, ans) {
  const s = mem.shift; if (!s || s.i >= PAY.count) return null; const box = makeBox(s.day, s.i), right = ans === box.bad; s.i++; if (right) s.ok++; const last = s.i >= PAY.count, bonus = last && s.ok === PAY.count ? PAY.bonus : 0;
  if (last) { mem.shifts = (mem.shifts || 0) + 1; if (bonus) mem.clean = (mem.clean || 0) + 1; }
  return { right, pay: right ? PAY.right : 0, bonus, box, last };
}

// ---------- ארגזים שלא נאספו: [מזהה, מה בפנים, כמה הסוחר משלם, משקל, משפט] ----------
export const FINDS = [
  ['socks', 'ארבעים גרביים בלי זוג', 20, 14, 'כל אחת מחכה לשנייה. כבר שלוש שנים.'],
  ['umbrella', 'מטריות מקופלות', 50, 14, 'הגיעו באוגוסט. אף אחד לא בא.'],
  ['books', 'ספרי הפעלה למכונה שלא קיימת', 70, 12, 'עמוד 1: "ברכות על רכישתך!"'],
  ['pots', 'סירי נחושת', 95, 14, 'מבריקים. אפשר להתגלח מולם.'],
  ['toys', 'מכוניות פח קטנות', 110, 12, 'אחת מהן כחולה, עם פס. מוכרת?'],
  ['clock', 'שעון קיר עם מטוטלת', 140, 12, 'מפגר בדקה. כמו כולנו.'],
  ['radio', 'מקלט רדיו ישן', 170, 9, 'מנגן רק את התחנה של מרדכי.'],
  ['sewing', 'מכונת תפירה', 210, 6, 'מהסוג ששוקל כמו כבש.'],
  ['gramophone', 'גרמופון עם חצוצרה', 320, 4, 'הסוחר כבר מחייך.'],
  ['violin', 'כינור בקופסת עץ', 450, 3, 'מישהו מחפש אותו שלושים שנה!'],
];
export const crateEV = () => { let a = 0, w = 0; for (const f of FINDS) { a += f[2] * f[3]; w += f[3]; } return a / w; };
export const cratesLeft = (mem, day) => (mem.crates && mem.crates.day === day ? Math.max(0, CRATE.perDay - mem.crates.n) : CRATE.perDay);
/** פותח ארגז: התוכן נקבע לפי היום והמספר (טעינה חוזרת של שמירה לא מחליפה אותו) */
export function openCrate(mem, day) {
  if (!cratesLeft(mem, day)) return null; if (!mem.crates || mem.crates.day !== day) mem.crates = { day, n: 0 };
  const r = rng(mixIn(day, mem.crates.n, 4021)); r(); let q = r() * FINDS.reduce((a, f) => a + f[3], 0), f = FINDS[0]; for (const z of FINDS) { f = z; if ((q -= z[3]) < 0) break; }
  mem.crates.n++; mem.found = mem.found || {}; mem.found[f[0]] = (mem.found[f[0]] || 0) + 1;
  return { id: f[0], name: f[1], value: f[2], line: f[4] };
}
