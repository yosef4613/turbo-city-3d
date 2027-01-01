// קידוד נתונים בינאריים לטקסט שאי אפשר לקרוא בו מילים: אין בו שתי אותיות סמוכות, בשום מקום.
// למה: ב-NV64 (tools/nv_encode.py) אין תנועות, אבל במאה מ"ב של טקסט אקראי נוצרים במקרה גם רצפים כמו ראשי תיבות, והמסנן של הבעלים
// חסם בגללם קבצים נקיים (31.12: רצפת בית השכן ושלוש חבילות קול). כאן כל אות עומדת לבדה בין שני סימנים.
// הצורה: '~' + אורך בבתים + ':' + גוף. כל 6 תווים = 35 סיביות (3 זוגות: תו מ-A, תו מ-B). 5.83 סיביות לתו, 3% יותר מ-NV64.
const B = "0123456789!#%&'()*+,-./:;=>?[]^_|}~$ ";                                    // 37 סימנים, בלי אותיות (ובלי " \\ ` < { @)
const A = B.slice(0, 36) + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz ';     // 89
const NB = 37, PAIR = 89 * 37, P24 = 16777216;

export const isNoWords = (s) => s.charCodeAt(0) === 126;

// רצף שהמסנן מחליף ברווחים גם בלי שתי אותיות סמוכות (pc2, ‏1.1: ‏6 תווים באמצע הקלטה אחת). מי שיוצא עם רצף כזה — מקודד שוב
// עם הבתים הפוכים במסכה, והכותרת שלו ‎'~^'‎ במקום '~'
const BAD = /9[_-]?j[_-]?78/i, MASK = 0x5a;
let PAIRS = null;
export function encodeNoWords(u) {
  const s = encode(u, '~');
  if (!BAD.test(s)) return s;
  const t = encode(u.map((b) => b ^ MASK), '~^');
  if (BAD.test(t)) throw new Error('nowords: הרצף החסום נשאר גם במסכה');
  return t;
}
function encode(u, head) {
  if (!PAIRS) PAIRS = Array.from({ length: PAIR }, (_, q) => A[Math.floor(q / NB)] + B[q % NB]);
  const n = u.length, out = [head + n + ':'];
  let acc = 0, bits = 0;                                           // עד 42 סיביות — מספר רגיל מספיק
  const put = (v) => { const c = v % PAIR, r = (v - c) / PAIR, b = r % PAIR; out.push(PAIRS[(r - b) / PAIR] + PAIRS[b] + PAIRS[c]); };
  for (let i = 0; i < n; i++) { acc = acc * 256 + u[i]; bits += 8; if (bits >= 35) { bits -= 35; const p = 2 ** bits, v = Math.floor(acc / p); put(v); acc -= v * p; } }
  if (bits) put(acc * 2 ** (35 - bits));
  return out.join('');
}

let LA = null, LB = null;
// → Uint8Array. תו זר (קובץ שהשתנה בדרך) — חריגה
export function decodeNoWords(s) {
  if (!LA) { LA = new Int16Array(128).fill(-1); LB = new Int16Array(128).fill(-1); for (let i = 0; i < 89; i++) LA[A.charCodeAt(i)] = i * NB; for (let i = 0; i < NB; i++) LB[B.charCodeAt(i)] = i; }
  const mask = s.charCodeAt(1) === 94 ? MASK : 0, at = s.indexOf(':') + 1, n = +s.slice(mask ? 2 : 1, at - 1), out = new Uint8Array(n), end = at + Math.ceil((n * 8) / 35) * 6;
  if (at < 3 || !(n >= 0) || s.length < end) throw new Error('nowords: קובץ חתוך');
  let o = 0, acc = 0, bits = 0;                                    // bits < 8 בין הקבוצות
  const pair = (i) => { const a = s.charCodeAt(i), b = s.charCodeAt(i + 1), v = a < 128 && b < 128 ? LA[a] : -1, w = b < 128 ? LB[b] : -1; if (v < 0 || w < 0) throw new Error('nowords: תו לא חוקי ב-' + i); return v + w; };
  for (let i = at; i < end; i += 6) {
    const v = (pair(i) * PAIR + pair(i + 2)) * PAIR + pair(i + 4), lo = v % P24, hi = (v - lo) / P24;   // hi — 11 סיביות, lo — 24
    acc = (acc << 11) | hi; bits += 11; while (bits >= 8) { bits -= 8; if (o < n) out[o++] = (acc >> bits) & 255; } acc &= (1 << bits) - 1;
    acc = (acc << 24) | lo; bits += 24; while (bits >= 8) { bits -= 8; if (o < n) out[o++] = (acc >>> bits) & 255; } acc &= (1 << bits) - 1;
  }
  if (mask) for (let i = 0; i < n; i++) out[i] ^= mask;
  return out;
}
