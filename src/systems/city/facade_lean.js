// שיידר החזיתות (materials.js · FACADE_FRAG), רק עם הענפים של סוגי המשטח שבאמת מצוירים. החפצים הקטנים (pull.js) משתמשים בחומר
// הבניינים, אבל אין בהם חלונות, חנויות, לבנים או צוקים — ובכל זאת המהדר של Windows (FXC) הידר את כולם שוב: 20 שנ' על Intel UHD.
// leanFrag(src, kinds): מוריד מהטקסט כל ענף if / else if ברמה העליונה שהתנאי שלו לא יכול להתקיים באף סוג מ-kinds. מה שנשאר זהה
// תו בתו, ולכן התמונה זהה. הסוגים נאספים מהקודקודים עצמם (PullSet.finish), כך שחפץ עם סוג חדש מקבל את הענף שלו לבד.
const WIN = new Set([1, 2, 3, 4, 5, 7, 11, 16, 17]); // רק בהם glass ו-lit יכולים להיות מעל אפס לפני בלוק הזכוכית
export const DEEP = new Set([1, 2, 3, 4, 7, 11, 16, 17]);   // רק הם קוראים את העומק בפתח (Tg, bw, pk, sk, vd, sunOn)
const ATOMS = [
  [/^\s*nf\s*>\s*0\.005\s*$/, (k) => DEEP.has(k)],
  [/^\s*glass\s*>\s*0\.004\s*$/, (k) => WIN.has(k)],
  [/^\s*lit\s*>\s*0\.004\s*$/, (k) => WIN.has(k)],
];
const derived = (k) => ({ fKind: k, openK: k > 0.5 && (k < 4.5 || k === 7 || k === 11 || k > 15.5), tower: k === 3 || k === 11 }); // כמו ב-FACADE_FRAG

function parts(cond) { // לפי && ברמה העליונה
  const out = []; let d = 0, s = 0;
  for (let i = 0; i < cond.length; i++) {
    const c = cond[i];
    if (c === '(') d++; else if (c === ')') d--;
    else if (!d && c === '|' && cond[i + 1] === '|') return [cond]; // "או" ברמה העליונה — חלק אחד
    else if (!d && c === '&' && cond[i + 1] === '&') { out.push(cond.slice(s, i)); s = i + 2; i++; }
  }
  out.push(cond.slice(s));
  return out;
}
// ביטוי שתלוי רק בסוג: מספרים, השוואות, וגם / או, סוגריים
const TOKEN = /\s*(fKind|openK|tower|\d+\.?\d*|==|!=|<=|>=|<|>|&&|\|\||\(|\)|!)/y;
function evalPure(src, env) {
  const t = []; TOKEN.lastIndex = 0;
  const s = src.trim();
  let at = 0;
  while (at < s.length) { TOKEN.lastIndex = at; const m = TOKEN.exec(s); if (!m) return null; t.push(m[1]); at = TOKEN.lastIndex; }
  let i = 0;
  const atom = () => {
    const x = t[i++];
    if (x === '(') { const v = or(); if (t[i++] !== ')') throw new Error('facade_lean: ' + src); return v; }
    if (x === '!') return !atom();
    return x in env ? env[x] : Number(x);
  };
  const cmp = () => {
    const a = atom(), o = t[i];
    if (!/^(==|!=|<=|>=|<|>)$/.test(o || '')) return a;
    i++; const b = atom();
    return o === '==' ? a === b : o === '!=' ? a !== b : o === '<' ? a < b : o === '>' ? a > b : o === '<=' ? a <= b : a >= b;
  };
  const and = () => { let v = cmp(); while (t[i] === '&&') { i++; const w = cmp(); v = v && w; } return v; };
  const or = () => { let v = and(); while (t[i] === '||') { i++; const w = and(); v = v || w; } return v; };
  const v = or();
  if (i !== t.length) throw new Error('facade_lean: ' + src);
  return v;
}
function possible(cond, kinds) {
  const P = parts(cond);
  return kinds.some((k) => P.every((p) => {
    for (const [re, f] of ATOMS) if (re.test(p)) return f(k);
    const v = evalPure(p, derived(k));
    return v === null || !!v; // לא רק לפי הסוג — אולי כן
  }));
}
function close(s, i, a, b) { let d = 0; for (; i < s.length; i++) { if (s[i] === a) d++; else if (s[i] === b && --d === 0) return i; } throw new Error('facade_lean: סוגריים'); }

// נגזרות מתוך ענפים → מחוץ להם. FXC (D3D11) לא יכול להשאיר ענף שיש בו נגזרת: הוא משטח אותו ומחשב את כולו תמיד, ומהדר לאט.
// אותם ערכים: fwidth(f / c) = fwidth(f) / c לקבוע c, ובצוק — הנגזרת של yy לפי כלל השרשרת
const LIFT = [
  ['float far = smoothstep(0.18, 0.55, max(aa.x, aa.y));', 'vec2 fwF = vec2(fwidth(f.x), fwidth(f.y));\nfloat far = smoothstep(0.18, 0.55, max(aa.x, aa.y));'],
  ['float dUx = dFdx(f.x), dUy = dFdy(f.x);', 'vec3 fwW = abs(dWx) + abs(dWy);\nfloat dUx = dFdx(f.x), dUy = dFdy(f.x);'],
  ['max(fwidth(f.y), fwidth(f.x)) * 3.3', 'max(fwF.y, fwF.x) * 3.3'],
  ['float ra = max(fwidth(rp.x), fwidth(rp.y));', 'float ra = max(fwW.x, fwW.z);'],
  ['vec2 t = f / bs; vec2 ta = fwidth(t) + 1e-4;', 'vec2 t = f / bs; vec2 ta = fwF / bs + 1e-4;'],
  ['vec2 t = vec2(f.x / 0.62, f.y / 0.78); vec2 ta = fwidth(t) + 1e-4;', 'vec2 t = vec2(f.x / 0.62, f.y / 0.78); vec2 ta = fwF / vec2(0.62, 0.78) + 1e-4;'],
  ['float pa = fwidth(pb.x) + fwidth(pb.y)', 'float pa = (fwW.x + fwW.z) * 6.5'],
  ['float px = fwidth(yy) + fwidth(wx);', 'float wxa = dWx.x * 0.83 + dWx.z * 0.57, wxb = dWy.x * 0.83 + dWy.z * 0.57, dyw = 0.112 * cos(wx * 0.07) + 0.095 * cos(wx * 0.19 + 2.0);\n    float px = abs(dWx.y + dyw * wxa) + abs(dWy.y + dyw * wxb) + abs(wxa) + abs(wxb);'],
  ['vec2 sa = fwidth(st) + 1e-4;', 'vec2 sa = fwF / bs + 1e-4;'],
];
export function liftGrad(src) {
  for (const [a, b] of LIFT) { if (src.split(a).length !== 2) throw new Error('liftGrad: ' + a); src = src.replace(a, () => b); }
  return src;
}

export function leanFrag(source, kinds) {
  const s = source.replace(/\/\/[^\n]*/g, '');
  let out = '', i = 0;
  const RX = /\bif\s*\(|[{]/g;
  for (;;) {
    RX.lastIndex = i;
    const m = RX.exec(s);
    if (!m) return out + s.slice(i);
    if (m[0] === '{') { const e = close(s, m.index, '{', '}'); out += s.slice(i, e + 1); i = e + 1; continue; }
    out += s.slice(i, m.index);
    // שרשרת if / else if / else
    let at = m.index, chain = '';
    for (;;) {
      const c = /^\s*(else\s+)?if\s*(?=\()/.exec(s.slice(at)), p0 = at + c[0].length, p1 = close(s, p0, '(', ')');
      const cond = s.slice(p0 + 1, p1), br = /^\s*\{/.exec(s.slice(p1 + 1));
      const e = br ? close(s, p1 + 1 + br[0].length - 1, '{', '}') + 1 : s.indexOf(';', p1) + 1;
      if (possible(cond, kinds)) chain += `${chain ? '\nelse ' : ''}if (${cond})${s.slice(p1 + 1, e)}`;
      at = e;
      const n = /^\s*else\b(\s+if\b)?/.exec(s.slice(at));
      if (!n) break;
      if (!n[1]) { // else בלי תנאי
        const b0 = at + n[0].length, b1 = s.indexOf('{', b0), e2 = close(s, b1, '{', '}') + 1;
        chain += chain ? '\nelse ' + s.slice(b1, e2) : s.slice(b1, e2);
        at = e2; break;
      }
    }
    out += chain; i = at;
  }
}
