// האריחים הרחוקים בקריאת ציור אחת (r4-crit-look, סבב 8; ב-medium/high — r4-fast2x). קודם כל אריח רחוק היה קריאה לקירות וקריאה לקרקע (ובזוגות — חצי
// מזה): ברחוב 8–12 קריאות, ומכלי טיס 26–34. עכשיו כל האריחים חולקים מאגר קודקודים אחד (unify), ורשת אחת לקירות ואחת לקרקע
// מציירות את כל הרחוקים שבתמונה: האינדקס שלהן דינמי, והוא רק העתק של טווחי האריחים שנראים. אותם משולשים, אותו חומר.
//   · אריח שנכנס לתמונה מתווסף בסוף (העלאה של החלק שלו בלבד); מי שיצא נשאר עד שהעודף גדול מהסף, ואז בונים מחדש, קרוב קודם.
//   · אריח שעבר לרמה קרובה (הרשת שלו עצמו) יוצא מיד: שתי הרמות יחד היו מכסות זו את זו.
import * as THREE from 'three';

const KEYS = [['p', 3], ['nor', 3], ['col', 3], ['f', 2], ['q', 4]];
const WASTE = 24000, WASTE_K = 0.2; // העודף המותר: אינדקסים (8k משולשים), או חמישית ממה שבתמונה

/** מאחד את המאגרים של כל הזוגות (outs[k][kind] של tiles.js) למאגר אחד, ומזיז את האינדקסים והטווחים. מחזיר { p, nor, col, f, q, i } או null */
export function* unify(outs, kind) {
  // מאגר עם צבע מחוץ ל-0..1 (float) נשאר לבדו — סוג אחר של תכונה
  const list = outs.filter((o) => o[kind] && o[kind].col instanceof Uint16Array);
  if (list.length < 2) return null;
  let nv = 0, ni = 0;
  for (const o of list) { nv += o[kind].p.length / 3; ni += o[kind].i.length; }
  const G = { i: new Uint32Array(ni) };
  let v = 0, i0 = 0;
  for (const o of list) {
    const s = o[kind].i, d = G.i;
    for (let k = 0; k < s.length; k++) d[i0 + k] = s[k] + v;
    const shift = (r) => { if (r) for (let k = 0; k < r.length; k += 2) r[k] += i0; };
    for (const q of o.sides) { shift(kind === 'w' ? q.wr : q.gr); if (kind === 'w') shift(q.pz); }
    if (o.pair) for (const k of kind === 'w' ? ['r2', 'r3'] : ['g2', 'g3']) shift(o.pair[k]);
    v += o[kind].p.length / 3; i0 += s.length;
    yield;
  }
  for (const [k, n] of KEYS) { // תכונה אחרי תכונה — המקור משתחרר מיד, בלי שני עותקים של הכול
    const T = list[0][kind][k].constructor, a = G[k] = new T(nv * n);
    let o0 = 0;
    for (const o of list) { a.set(o[kind][k], o0); o0 += o[kind][k].length; o[kind][k] = null; }
    yield;
  }
  for (const o of list) o[kind] = G;
  return G;
}

/** הרשת. range(t) → [התחלה, אורך] באינדקס המשותף לרמה הנוכחית של האריח */
export function createFarSheet({ attrs, name, material, tag }) {
  let src = attrs.index.array;
  const chunk = tag + 'i'; // t[chunk] — { a, s }: האינדקסים של הרמות הרחוקות של האריח. עותק: המאגר עצמו עובר מהזיכרון אחרי ההעלאה (render/keep.js)
  let cap = 0, arr = null, attr = null, n = 0;
  const cur = [];
  const g = new THREE.BufferGeometry();
  for (const k in attrs) if (k !== 'index') g.setAttribute(k, attrs[k]);
  const alloc = (c) => { cap = c; arr = new Uint32Array(cap); attr = new THREE.BufferAttribute(arr, 1); g.setIndex(attr); }; // בשימוש סטטי בכוונה: ב-ANGLE/D3D11 אינדקס "דינמי" מועתק מחדש בכל ציור, ואצלנו הוא משתנה רק כשאריח נכנס לתמונה
  alloc(300000);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e5, -1e3, -1e5), new THREE.Vector3(1e5, 1e4, 1e5));
  g.setDrawRange(0, 0);
  const m = new THREE.Mesh(g, material);
  m.name = name; m.matrixAutoUpdate = false; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.renderOrder = 1; /* אחרי הקרובים שמסתירים אותה: המרכז שלה (0,0,0) לא אומר כלום למיון לפי מרחק */ m.userData.tcShadowSet = true; m.visible = false;
  const stats = { builds: 0, adds: 0, mb: 0 };

  function put(t, s, c) { // בסוף
    const h = t[chunk];
    arr.set(h.a.subarray(s - h.s, s - h.s + c), n);
    const e = t[tag] || (t[tag] = { t, s: 0, c: 0, live: false, ok: false });
    e.s = s; e.c = c; e.live = true; cur.push(e);
    n += c;
  }
  function flush(from) {
    g.setDrawRange(0, n);
    if (n > from) { attr.clearUpdateRanges(); attr.addUpdateRange(from, n - from); attr.needsUpdate = true; }
  }
  /** list — האריחים שבתמונה וברמה רחוקה; nl — כמה; K — שדה הטווחים של האריח ('wr' / 'gr') */
  function update(list, nl, K) {
    if (!nl) { m.visible = false; return; }
    let add = 0, want = 0, waste = 0, all = false;
    for (let k = 0; k < cur.length; k++) cur[k].ok = false;
    for (let k = 0; k < nl; k++) {
      const t = list[k], o = t.lod * 2, s = t[K][o], c = t[K][o + 1], e = t[tag];
      want += c;
      if (!e || !e.live) { add += c; continue; }
      if (s < e.s || s + c > e.s + e.c) all = true; else { e.ok = true; waste += e.c - c; }
    }
    for (let k = 0; k < cur.length; k++) { const e = cur[k]; if (!e.ok) { waste += e.c; if (e.t.lod < 2) all = true; } }
    if (n + add > cap || waste > Math.max(WASTE, want * WASTE_K)) all = true;
    if (all) {
      for (let k = 0; k < cur.length; k++) cur[k].live = false;
      cur.length = 0; n = 0;
      if (want > cap) alloc(Math.ceil(want * 1.3));
      for (let a = 1; a < nl; a++) { const t = list[a]; let b = a - 1; for (; b >= 0 && list[b].dd > t.dd; b--) list[b + 1] = list[b]; list[b + 1] = t; } // קרוב קודם
      for (let k = 0; k < nl; k++) { const t = list[k], o = t.lod * 2; put(t, t[K][o], t[K][o + 1]); }
      flush(0); stats.builds++;
    } else if (add) {
      const from = n;
      for (let k = 0; k < nl; k++) { const t = list[k], o = t.lod * 2, e = t[tag]; if (!e || !e.live) put(t, t[K][o], t[K][o + 1]); }
      flush(from); stats.adds++;
    }
    m.visible = n > 0;
  }
  /** פעם אחת לכל אריח, מיד כשהוא נבנה (לפני שהמאגר עולה לכרטיס): שומר את האינדקסים של רמות 2–3 שלו. אריח שלא מהמאגר הזה — בלי t[chunk], ומצויר לבדו */
  function take(t, K, geo) {
    if (geo.index !== attrs.index ) return;
    const r = t[K], s = Math.min(r[4], r[6]), e = Math.max(r[4] + r[5], r[6] + r[7]);
    t[chunk] = { a: src.slice(s, e), s }; stats.mb += (e - s) / 262144;
  }
  const taken = () => { src = null; stats.mb = Math.round(stats.mb * 10) / 10; };
  return { mesh: m, update, take, taken, hide() { m.visible = false; }, reset() { for (const e of cur) e.live = false; cur.length = 0; n = 0; }, stats: () => ({ ...stats, idx: n, cap, tiles: cur.length }) };
}
