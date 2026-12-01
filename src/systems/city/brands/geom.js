// בונה גאומטריה פשוט לשלטים: מלבנים עם UV לתא באטלס, וקופסאות (עמודים, מסגרות) בצבע אחיד מתא קטן.
// כל מלבן שמור עם המיקום שלו במערך ה-uv — כך אפשר להחליף לו תא (סיבוב סמלים, טעינת שם) בלי לבנות מחדש.
import * as THREE from 'three';

export function builder() {
  const P = [], N = [], UV = [];
  const B = {
    count: () => P.length / 3,
    /** מלבן אנכי: מרכז (x,y,z), רוחב w, גובה h, הכיוון שהפנים פונות אליו (nx, nz) — היחידה. uv=[u0,vTop,u1,vBot].
     *  הטקסט נקרא נכון כשמביטים מהצד של הנורמל. מחזיר את האינדקס (בקודקודים) לעדכון ה-uv. */
    panel(x, y, z, w, h, nx, nz, uv) {
      const rx = nz, rz = -nx; // ימינה כשמביטים על הפנים: נורמל (0,0,1) → ימין (+x)... (נבדק: n=(0,1)→r=(1,0))
      const hw = w / 2, hh = h / 2;
      const a = [x - rx * hw, y - hh, z - rz * hw], b = [x + rx * hw, y - hh, z + rz * hw];
      const c = [x + rx * hw, y + hh, z + rz * hw], d = [x - rx * hw, y + hh, z - rz * hw];
      const at = P.length / 3;
      quad(a, b, c, d, [nx, 0, nz], uv);
      return at;
    },
    /** מלבן אופקי לגמרי כללי: ארבע פינות (נגד כיוון השעון מהצד של הנורמל), נורמל */
    quad(a, b, c, d, n, uv) { const at = P.length / 3; quad(a, b, c, d, n, uv); return at; },
    /** קופסה מסובבת סביב y בזווית ang (רוחב לאורך הכיוון (cos,sin)) בצבע אחיד: uv נקודה אחת */
    box(x, y, z, w, h, d, ang, pt) {
      const c = Math.cos(ang), s = Math.sin(ang);
      const ax = [c * w / 2, s * w / 2], az = [-s * d / 2, c * d / 2];
      const corner = (i, j, k) => [x + ax[0] * i + az[0] * k, y + (h / 2) * j, z + ax[1] * i + az[1] * k];
      const uv = [pt[0], pt[1], pt[0], pt[1]];
      const f = (p, q, r, t, n) => quad(p, q, r, t, n, uv);
      f(corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1), [az[0] * 2 / d, 0, az[1] * 2 / d]);
      f(corner(1, -1, -1), corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1), [-az[0] * 2 / d, 0, -az[1] * 2 / d]);
      f(corner(1, -1, 1), corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), [c, 0, s]);
      f(corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1), [-c, 0, -s]);
      f(corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1), [0, 1, 0]);
    },
    finish(name) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      const uv = new THREE.Float32BufferAttribute(UV, 2);
      uv.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('uv', uv);
      g.computeBoundingSphere();
      g.name = name || 'brands';
      return g;
    },
  };
  function quad(a, b, c, d, n, uv) {
    const [u0, v0, u1, v1] = uv; // v0 — למעלה, v1 — למטה
    const T = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
    for (const [p, t] of [[a, T[0]], [b, T[1]], [c, T[2]], [a, T[0]], [c, T[2]], [d, T[3]]]) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(t[0], t[1]); }
  }
  return B;
}

/** החלפת התא של מלבן (6 קודקודים מ-at) ב-uv חדש */
export function setQuadUV(attr, at, uv) {
  const [u0, v0, u1, v1] = uv, a = attr.array, o = at * 2;
  const T = [u0, v1, u1, v1, u1, v0, u0, v1, u1, v0, u0, v0];
  for (let i = 0; i < 12; i++) a[o + i] = T[i];
}
