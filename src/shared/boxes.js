// קופסאות התנגשות חסכוניות (r4-stall-gc): ~35 אלף קופסאות, וכל אחת מהן החזיקה 7 מספרים עשרוניים עטופים כאובייקטים — 540 אלף צמתים
// שכל איסוף זבל גדול עובר עליהם. כאן המספרים במערך שטוח אחד, והקופסה היא "חלון" קטן אליו: אותם שמות שדות לקריאה ולכתיבה
// (minX, maxX, minZ, maxZ, h, y0, y1), אותם ערכים בדיוק (Float64). ערך חסר נשאר undefined. שדות אחרים (id, rail) — על הקופסה עצמה.
const F = ['minX', 'maxX', 'minZ', 'maxZ', 'h', 'y0', 'y1'];
const N = F.length;
let D = new Float64Array(N * 4096).fill(NaN), used = 0;

class ColBox {
  constructor(i, id) { this.i = i; this.id = id; this.rail = false; }
  get minX() { return D[this.i]; } set minX(v) { D[this.i] = v; }
  get maxX() { return D[this.i + 1]; } set maxX(v) { D[this.i + 1] = v; }
  get minZ() { return D[this.i + 2]; } set minZ(v) { D[this.i + 2] = v; }
  get maxZ() { return D[this.i + 3]; } set maxZ(v) { D[this.i + 3] = v; }
  get h() { const v = D[this.i + 4]; return v === v ? v : undefined; } set h(v) { D[this.i + 4] = v == null ? NaN : v; }
  get y0() { const v = D[this.i + 5]; return v === v ? v : undefined; } set y0(v) { D[this.i + 5] = v == null ? NaN : v; }
  get y1() { const v = D[this.i + 6]; return v === v ? v : undefined; } set y1(v) { D[this.i + 6] = v == null ? NaN : v; }
  // ‏JSON (בדיקות, אבחון)
  toJSON() { const o = { id: this.id }; if (this.rail) o.rail = this.rail; for (const k of F) if (this[k] !== undefined) o[k] = this[k]; return o; }
}

/** קופסה רגילה → קופסה חסכונית */
export function colBox(b) {
  if (b instanceof ColBox) return b;
  const i = used; used += N;
  if (used > D.length) { const d = new Float64Array(D.length * 2).fill(NaN); d.set(D); D = d; }
  const c = new ColBox(i, b.id);
  for (let k = 0; k < N; k++) { const v = b[F[k]]; D[i + k] = v == null ? NaN : v; }
  if (b.rail) c.rail = b.rail;
  for (const k in b) if (k !== 'id' && k !== 'rail' && !F.includes(k)) c[k] = b[k];
  return c;
}
