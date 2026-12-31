// המצנח: כנף רכה (ram-air) עם תאים, מיתרים ורצועות — רשת אחת; וציוד הקפיצה על הגוף: תרמיל עם רתמה, וקסדה עם משקפיים.
import * as THREE from 'three';
import { Geo, C, mesh, cl } from './kit.js';

export const COLORS = { gold: ['#F5B700', '#12293A', '#FFF4D6'], sky: ['#2E9BD6', '#F4F8FB', '#0F3D5C'], red: ['#D9362B', '#FFF1E0', '#7A1712'], green: ['#2F9E5B', '#F7F3DA', '#114B2A'], orange: ['#F07A1A', '#2B2F3A', '#FFE3C2'], violet: ['#6B4BC4', '#F2C230', '#2B1C5C'] };
export const HANG = 6.4; // מ' מהכתפיים אל הכנף
/** span, chord — מידות הכנף (לפי הדגם) */
export function canopyGeo(color, span = 8.6, chord = 3.1, cells = 11) {
  const G = new Geo(), P = (COLORS[color] || COLORS.gold).map(C), M = 8, arc = 0.86, R = span / arc / 2 * 1.02, at = (u, v, top) => {
    const a = (u - 0.5) * 2 * arc * 0.98, rib = Math.abs(((u * cells) % 1) - 0.5) * 2, th = 0.42 * Math.sqrt(cl(v * 5.5)) * (1 - v * 0.93) + 0.012, puff = top ? 0.1 * (1 - rib ** 2) : -0.045 * (1 - rib ** 2), r = R + (top ? th : 0) + puff * (1 - v * 0.6) - 0.1 * Math.sin(v * Math.PI) * (top ? 0 : 1);
    return [Math.sin(a) * r, Math.cos(a) * r - R + HANG, -chord * 0.42 + v * chord * (1 - 0.1 * Math.abs(u - 0.5) * 2) + 0.14 * Math.abs(a)];
  };
  for (const top of [true, false]) {
    for (let c0 = 0; c0 < cells; c0++) { // כל תא עם הקודקודים שלו: תפרים חדים בין הצבעים
      const mid = Math.abs(c0 - (cells - 1) / 2), b0 = G.p.length / 3;
      for (let i = 0; i <= 2; i++) for (let j = 0; j <= M; j++) {
        const u = (c0 + i / 2) / cells, v = j / M, q = at(cl(u, 1e-6, 1 - 1e-6), v, top), c = v < 0.13 ? P[2] : mid % 3 === 1 ? P[1] : mid < 0.6 && v > 0.36 && v < 0.72 ? P[2] : P[0], k = top ? 1 : 2; // הבד שקוף למחצה: מלמטה הוא זוהר מהשמש
        G.p.push(...q); G.n.push(0, top ? 1 : -1, 0); G.c.push(c[0] * k, c[1] * k, c[2] * k);
        if (i < 2 && j < M) { const a = b0 + i * (M + 1) + j, b = a + M + 1; if (top) G.i.push(a, a + 1, b, b, a + 1, b + 1); else G.i.push(a, b, a + 1, b, b + 1, a + 1); }
      }
    }
  }
  // נורמלים מהמשטח (לכל שכבה בנפרד)
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setIndex(G.i); g.computeVertexNormals(); G.n = Array.from(g.attributes.normal.array); g.dispose(); }
  // מיתרים: ארבע שורות לעומק, מתכנסים לשתי הרצועות שמעל הכתפיים; מייצבים בקצוות
  const line = C('#e9e4d6'), dark = C('#20262c'), side = (s) => [s * 0.23, 0.42, -0.02];
  for (let i = 0; i <= cells; i += 1) for (const v of i % 2 ? [0.12, 0.66] : [0.12, 0.4, 0.66, 0.93]) { const u = i / cells, q = at(u, v, false), s = u < 0.5 ? -1 : 1, o = side(s); G.rod([o[0], o[1] + 0.5, o[2] + (v - 0.4) * 0.16], q, 0.013, line, 3); }
  for (const s of [-1, 1]) { for (const z of [-0.07, 0.07]) G.rod([s * 0.17, 0, z * 0.4], [s * 0.23, 0.95, z], 0.02, dark, 4); const u = s < 0 ? 0.001 : 0.999, a = at(u, 0.06, false), b = at(u, 0.94, false), n = G.p.length / 3, d = P[1]; G.p.push(...a, ...b, a[0] * 1.0, a[1] - 0.85, a[2] + 0.35, b[0], b[1] - 0.6, b[2] - 0.2); for (let i = 0; i < 4; i++) { G.n.push(s, 0.2, 0); G.c.push(...d); } G.i.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  return G.build();
}
export function canopy(color, span, chord) { const m = mesh(canopyGeo(color, span, chord), 'sky-canopy'); m.frustumCulled = false; const g = new THREE.Group(); g.name = 'sky-chute'; g.add(m); g.visible = false; return { group: g, mesh: m, paint(c, s, h) { m.geometry.dispose(); m.geometry = canopyGeo(c, s, h); }, dispose() { m.geometry.dispose(); g.removeFromParent(); } }; }

/** הציוד על הגוף: { chest, head } לעצמות (player.wearParts) */
export function gear(color) {
  const P = (COLORS[color] || COLORS.gold).map(C), bk = C('#1b2127'), gl = C('#2b3a45'), mt = C('#aab4ba'), M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide }); M.name = 'sky-gear';
  const chest = new Geo(), head = new Geo();
  chest.add(new THREE.CapsuleGeometry(0.15, 0.24, 4, 12), { p: [0, 0.0, 0.205], s: [1.08, 1, 0.62] }, (x, y) => (y > 0.13 ? P[0] : y < -0.12 ? bk : Math.abs(x) > 0.1 ? bk : P[0])); chest.box(0, -0.02, 0.305, 0.16, 0.06, 0.02, P[2]);
  for (const s of [-1, 1]) { chest.rod([s * 0.1, 0.18, 0.15], [s * 0.125, 0.245, 0.02], 0.021, bk, 5); chest.rod([s * 0.125, 0.245, 0.02], [s * 0.125, 0.15, -0.128], 0.021, bk, 5); chest.rod([s * 0.125, 0.15, -0.128], [s * 0.13, -0.16, -0.135], 0.02, bk, 5); chest.rod([s * 0.13, -0.16, -0.135], [s * 0.17, -0.2, 0.08], 0.018, bk, 5); }
  chest.rod([-0.12, 0.05, -0.15], [0.12, 0.05, -0.15], 0.017, bk, 5); chest.box(0, 0.05, -0.165, 0.05, 0.035, 0.015, mt); chest.box(0.145, -0.02, -0.16, 0.035, 0.07, 0.03, C('#d8342a')); // ידית הפתיחה
  head.add(new THREE.SphereGeometry(0.133, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), { p: [0, 0.085, 0.012], s: [0.94, 1.04, 1.12] }, (x, y, z) => (Math.abs(x) < 0.022 ? P[2] : P[0])); head.add(new THREE.TorusGeometry(0.128, 0.011, 5, 28), { p: [0, 0.045, 0.012], r: [Math.PI / 2, 0, 0], s: [0.95, 1.12, 1] }, bk);
  head.add(new THREE.CylinderGeometry(0.103, 0.103, 0.05, 20, 1, true, Math.PI * 0.68, Math.PI * 0.64), { p: [0, 0.066, -0.012], s: [0.98, 1, 1.14] }, gl); for (const s of [-1, 1]) head.rod([s * 0.115, 0.05, 0.01], [s * 0.05, -0.085, -0.06], 0.007, bk, 4);
  const parts = {}; for (const [k, G] of [['chest', chest], ['head', head]]) { const o = mesh(G.build(), 'sky-gear-' + k, M); o.frustumCulled = false; parts[k] = o; }
  return { parts, dispose() { for (const o of Object.values(parts)) { o.removeFromParent(); o.geometry.dispose(); } M.dispose(); } };
}
