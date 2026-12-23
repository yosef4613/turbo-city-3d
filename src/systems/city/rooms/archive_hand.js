// כתב יד מצויר: כל אות היא קו עט (לא גופן), עם רעד קטן קבוע לכל אות. נקרא כמו כתיבה מסודרת של פקיד ישן, ונראה אותו
// דבר בכל מחשב. עברית מימין לשמאל; ספרות ולועזית נכתבות בגופן הרגיל, בכיוון שלהן.
// יחידה אחת = גובה האות. y=0 ראש האות, y=1 השורה. פקודות: M x,y · L x,y · Q cx,cy x,y (מספרים ברצף)
import { FONT } from './archive_font.js';

const S = { // [רוחב, קווים]
  א: [0.8, 'M.06,.02 L.76,1 M.72,.02 Q.74,.36 .46,.54 M.32,.4 Q.06,.58 .1,1'],
  ב: [0.82, 'M.1,.05 L.5,.05 Q.68,.05 .68,.3 L.68,.95 M.02,.96 L.82,.95'],
  ג: [0.58, 'M.12,.05 Q.44,0 .44,.3 L.43,.7 L.54,1 M.43,.68 Q.3,.76 .06,1'],
  ד: [0.76, 'M.02,.07 L.76,.05 M.6,.06 L.58,1'],
  ה: [0.78, 'M.06,.06 L.5,.05 Q.7,.05 .7,.3 L.69,1 M.15,.42 L.13,1'],
  ו: [0.36, 'M.05,.06 Q.28,0 .28,.25 L.27,1'],
  ז: [0.42, 'M.02,.09 L.4,.05 M.24,.07 Q.3,.5 .2,1'],
  ח: [0.78, 'M.04,.06 L.5,.05 Q.7,.05 .7,.3 L.69,1 M.14,.06 L.13,1'],
  ט: [0.78, 'M.24,.06 Q.04,.06 .06,.4 L.08,.76 Q.1,.98 .34,.98 L.46,.98 Q.72,.96 .72,.5 Q.72,.06 .46,.14 L.42,.26'],
  י: [0.32, 'M.05,.06 Q.26,0 .26,.2 L.2,.42'],
  כ: [0.74, 'M.1,.05 L.34,.05 Q.68,.08 .68,.5 Q.68,.94 .34,.96 L.06,.96'],
  ך: [0.66, 'M.05,.06 L.42,.05 Q.6,.06 .6,.26 L.58,1.42'],
  ל: [0.68, 'M.12,-.48 L.13,.06 L.48,.05 Q.66,.08 .6,.36 Q.5,.76 .24,1.02'],
  מ: [0.8, 'M.03,.03 L.2,.3 M.06,1 Q.1,.5 .2,.3 Q.36,.03 .5,.05 Q.72,.08 .72,.4 L.71,.97 L.4,.97'],
  ם: [0.8, 'M.12,.05 L.5,.05 Q.7,.05 .7,.26 L.69,.97 L.14,.97 L.12,.05'],
  נ: [0.52, 'M.16,.05 Q.42,.02 .42,.26 L.42,.96 L.04,.96'],
  ן: [0.36, 'M.05,.06 Q.28,0 .28,.26 L.26,1.42'],
  ס: [0.8, 'M.06,.05 L.44,.05 Q.72,.08 .72,.46 Q.7,.97 .4,.98 Q.1,.97 .12,.46 L.15,.06'],
  ע: [0.76, 'M.1,.03 Q.14,.48 .42,.8 M.68,.03 Q.7,.6 .42,.8 Q.26,.94 .04,1.04'],
  פ: [0.78, 'M.36,.5 L.14,.5 L.13,.06 L.4,.05 Q.7,.08 .7,.5 Q.68,.95 .4,.96 L.06,.96'],
  ף: [0.72, 'M.34,.5 L.14,.5 L.13,.06 L.42,.05 Q.64,.06 .64,.3 L.62,1.42'],
  צ: [0.76, 'M.1,.03 L.62,.96 L.05,.96 M.66,.03 Q.66,.42 .36,.52'],
  ץ: [0.7, 'M.08,.03 Q.18,.42 .36,.6 M.62,.03 Q.62,.46 .36,.6 L.34,1.42'],
  ק: [0.76, 'M.06,.06 L.46,.05 Q.72,.08 .66,.4 Q.6,.72 .4,.92 M.14,.42 L.13,1.42'],
  ר: [0.7, 'M.05,.06 L.4,.05 Q.63,.06 .63,.34 L.62,1'],
  ש: [0.96, 'M.06,.03 L.16,.96 L.48,.96 Q.88,.9 .9,.03 M.48,.03 Q.48,.52 .13,.7'],
  ת: [0.8, 'M.1,.06 L.5,.05 Q.72,.06 .72,.32 L.71,1 M.2,.06 L.19,.86 Q.17,.98 .02,.97'],
  '.': [0.26, 'M.12,.94 L.14,.99'], ',': [0.26, 'M.15,.92 L.07,1.18'], ':': [0.28, 'M.13,.36 L.15,.4 M.13,.9 L.15,.95'],
  ';': [0.28, 'M.13,.36 L.15,.4 M.15,.92 L.07,1.18'], '!': [0.28, 'M.15,-.1 L.13,.62 M.13,.92 L.14,.97'],
  '?': [0.56, 'M.08,.08 Q.24,-.2 .42,.02 Q.52,.24 .28,.44 L.26,.64 M.26,.92 L.27,.97'],
  '-': [0.42, 'M.06,.5 L.36,.49'], '־': [0.42, 'M.05,.1 L.36,.09'], '—': [0.86, 'M.06,.52 L.8,.5'], '–': [0.6, 'M.05,.51 L.54,.5'],
  '״': [0.36, 'M.1,-.12 L.07,.18 M.27,-.12 L.24,.18'], '׳': [0.2, 'M.12,-.12 L.08,.18'], '…': [0.8, 'M.1,.95 L.12,.98 M.36,.95 L.38,.98 M.62,.95 L.64,.98'],
  '(': [0.32, 'M.06,-.1 Q.32,.5 .06,1.12'], ')': [0.32, 'M.24,-.1 Q0,.5 .24,1.12'], // הפוכים, כי כותבים מימין לשמאל
};
S['"'] = S['״']; S["'"] = S['׳'];
const G = new Map();
for (const c in S) { const cmd = []; for (const m of S[c][1].matchAll(/([MLQ])([^MLQ]+)/g)) cmd.push([m[1], ...m[2].trim().split(/[ ,]+/).map(Number)]); G.set(c, { w: S[c][0], cmd }); }
export const handGlyphs = () => G;
const SPACE = 0.52, TRACK = 0.13;
const isLtr = (c) => /[0-9A-Za-z/%+]/.test(c);
function tokens(text) { // אותיות אחת־אחת; רצף ספרות = יחידה אחת
  const out = []; let run = '';
  for (const c of String(text)) { if (isLtr(c)) { run += c; continue; } if (run) { out.push([run, true]); run = ''; } out.push([c, false]); }
  if (run) out.push([run, true]);
  return out;
}
const runW = (r) => r.length * 0.66 + 0.06;
// size = גובה אות בפיקסלים (גובה אמיתי של ב׳). רוחב השורה בפיקסלים:
export function handWidth(text, size) { let w = 0; for (const [c, r] of tokens(text)) w += r ? runW(c) + TRACK : c === ' ' ? SPACE : (G.get(c)?.w ?? 0.6) + TRACK; return w * size; }
const rnd = (n) => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s) - 0.5; };
// כותב שורה אחת. x = הקצה הימני (align: right), האמצע (center) או השמאלי (left); y = קו השורה
export function hand(g, text, x, y, size, o = {}) {
  const W = handWidth(text, size), color = o.color || '#3b2616', pen = (o.pen || 0.115) * size, wob = o.wobble ?? 1;
  let cx = o.align === 'center' ? x + W / 2 : o.align === 'left' ? x + W : x, i = (o.seed || 0) * 131 + String(text).length;
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [c, run] of tokens(text)) {
    i++;
    if (c === ' ') { cx -= SPACE * size; continue; }
    if (run) {
      const w = runW(c) * size; cx -= w;
      g.save(); g.direction = 'ltr'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `italic 500 ${Math.round(size * 1.28)}px ${FONT}`; g.fillText(c, cx + w / 2, y); g.restore();
      cx -= TRACK * size; continue;
    }
    const q = G.get(c), w = (q ? q.w : 0.6) * size; cx -= w;
    if (!q) { g.save(); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `500 ${Math.round(size * 1.2)}px ${FONT}`; g.fillText(c, cx + w / 2, y); g.restore(); cx -= TRACK * size; continue; }
    const dy = rnd(i) * 0.09 * size * wob, sk = (0.07 + rnd(i + 9) * 0.07 * wob), sc = 1 + rnd(i + 5) * 0.08 * wob;
    const X = (a, b) => cx + (a + (1 - b) * sk) * size * sc, Y = (b) => y + dy + (b - 1) * size * sc;
    // קולמוס: שלוש העברות צמודות בגובה — קווי הרוחב יוצאים עבים יותר, כמו בעברית
    for (const off of [-0.03, 0, 0.03]) {
      g.lineWidth = pen; g.beginPath();
      for (const m of q.cmd) { if (m[0] === 'M') g.moveTo(X(m[1], m[2]), Y(m[2] + off)); else if (m[0] === 'L') g.lineTo(X(m[1], m[2]), Y(m[2] + off)); else g.quadraticCurveTo(X(m[1], m[2]), Y(m[2] + off), X(m[3], m[4]), Y(m[4] + off)); }
      g.stroke();
    }
    cx -= TRACK * size;
  }
  g.restore();
  return W;
}
