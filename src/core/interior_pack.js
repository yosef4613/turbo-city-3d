// אריזה של תוצאת בנייה למעבר בין ה-Worker לחוט הראשי (r4-stall-doors): BufferGeometry → מערכים שעוברים בלי העתקה
// (transfer), וכל השאר (שלטים, קירות, נקודות) — כמו שהוא. pack(value) → { v, tr } ; unpack(v) → אותו מבנה עם BufferGeometry.
import { BufferGeometry, BufferAttribute, Box3, Sphere, Vector3 } from 'three';

const plain = (o) => { const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null; };

export function pack(value) {
  const tr = new Set();
  const attr = (a) => { const arr = a.array; if (arr.byteOffset === 0 && arr.byteLength === arr.buffer.byteLength) tr.add(arr.buffer); return [arr, a.itemSize, !!a.normalized]; };
  const walk = (x, at) => {
    if (x === null || typeof x !== 'object') { if (typeof x === 'function') throw new Error('פונקציה בתוצאת בנייה (' + at + ') — לא עוברת מ-Worker'); return x; }
    if (x.isBufferGeometry) {
      const A = {};
      for (const k of Object.keys(x.attributes)) A[k] = attr(x.attributes[k]);
      if (!x.boundingSphere) x.computeBoundingSphere();
      if (!x.boundingBox) x.computeBoundingBox();
      const b = x.boundingBox, s = x.boundingSphere;
      return { __geo: 1, A, I: x.index ? attr(x.index) : null, groups: x.groups.slice(), bb: [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z], bs: [s.center.x, s.center.y, s.center.z, s.radius], ud: Object.keys(x.userData).length ? walk(x.userData, at + '.userData') : null };
    }
    if (x.__raw) { for (const a of x.tr) tr.add(a.buffer); return { __raw: x.__raw }; } // מבנה עם הפניות הדדיות: עובר כמו שהוא (structuredClone שומר עליהן)
    if (ArrayBuffer.isView(x)) { if (x.byteOffset === 0 && x.byteLength === x.buffer.byteLength) tr.add(x.buffer); return x; }
    if (Array.isArray(x)) {
      let same = true; const out = new Array(x.length);
      for (let i = 0; i < x.length; i++) { out[i] = walk(x[i], at + '[]'); if (out[i] !== x[i]) same = false; }
      return same ? x : out;
    }
    if (x instanceof Map || x instanceof Set) return x;
    if (!plain(x)) throw new Error('אובייקט לא פשוט בתוצאת בנייה (' + at + ')');
    let same = true; const out = {};
    for (const k of Object.keys(x)) { out[k] = walk(x[k], at + '.' + k); if (out[k] !== x[k]) same = false; }
    return same ? x : out;
  };
  const v = walk(value, '');
  return { v, tr: [...tr] };
}

export function unpack(x) {
  if (x === null || typeof x !== 'object' || ArrayBuffer.isView(x) || x instanceof Map || x instanceof Set) return x;
  if (Array.isArray(x)) { const t = x.length ? x[0] : null; if (t === null || typeof t !== 'object') return x; for (let i = 0; i < x.length; i++) x[i] = unpack(x[i]); return x; }
  if (x.__raw) return x.__raw;
  if (x.__geo) {
    const g = new BufferGeometry();
    for (const k of Object.keys(x.A)) { const [a, n, nz] = x.A[k]; g.setAttribute(k, new BufferAttribute(a, n, nz)); }
    if (x.I) g.setIndex(new BufferAttribute(x.I[0], 1));
    g.groups = x.groups;
    g.boundingBox = new Box3(new Vector3(x.bb[0], x.bb[1], x.bb[2]), new Vector3(x.bb[3], x.bb[4], x.bb[5]));
    g.boundingSphere = new Sphere(new Vector3(x.bs[0], x.bs[1], x.bs[2]), x.bs[3]);
    if (x.ud) g.userData = unpack(x.ud);
    return g;
  }
  for (const k of Object.keys(x)) x[k] = unpack(x[k]);
  return x;
}
