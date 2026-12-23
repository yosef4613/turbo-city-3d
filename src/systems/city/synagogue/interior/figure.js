// בית הכנסת מבפנים — הדמות של הקהל: אותו שלד, אותן תכונות ואותו חומר של הולכי הרגל (peds/mesh.js — makePedMaterial), אבל גאומטריה
// עגולה וחלקה יותר, כי כאן רואים אנשים מקרוב: חליפה ארוכה, חולצה לבנה, זקן מעוגל, כובע שוליים עגול או כיפה.
// גברים ובנים בלבד. מרחב הדמות: Y למעלה, פנים אל ‎+z, גובה 1.75.
import * as THREE from 'three';
import { makePedMaterial, F, P } from '../../../peds/mesh.js';

const S = { SKIN: 0, SHIRT: 1, PANTS: 2, SHOE: 3, HAIR: 4, ACC: 5, SHADOW: 6, WHITE: 8, BLACK: 9, SLEEVE: 10 };
export const COAT = 512; // מעיל ארוך — רק לעומדים (ביושבים הוא לא מתכופף)
const TAU = Math.PI * 2, NY = 1.5;

function geometry(n, fine) {
  const pos = [], nrm = [], part = [], slot = [], flag = [], idx = [];
  const v = (p, q, a, s, f) => { pos.push(...p); const l = Math.hypot(...q) || 1; nrm.push(q[0] / l, q[1] / l, q[2] / l); part.push(a); slot.push(s); flag.push(f); return pos.length / 3 - 1; };
  // גוף מטבעות אליפטיות: [y, rx, rz, cx, cz]; slot — מספר או פונקציה
  function rings(a, sl, R, { seg = n, f = 0, cap = 0 } = {}) {
    const st = typeof sl === 'function' ? sl : () => sl; let prev = null;
    R.forEach((r, k) => {
      const q = R[Math.min(R.length - 1, k + 1)], o = R[Math.max(0, k - 1)], dy = q[0] - o[0] || 1e-3, sy = -((q[1] - o[1]) + (q[2] - o[2])) / 2 / dy, row = [];
      for (let i = 0; i <= seg; i++) { const w = i / seg * TAU, s = Math.sin(w), c = Math.cos(w), p = [(r[3] || 0) + s * r[1], r[0], (r[4] || 0) + c * r[2]]; row.push(v(p, [s / Math.max(0.3, r[1] / r[2]), sy, c], a, st(p), f)); }
      if (prev) for (let i = 0; i < seg; i++) idx.push(prev[i], prev[i + 1], row[i], prev[i + 1], row[i + 1], row[i]);
      prev = row;
    });
    if (cap) { const r = R[R.length - 1], p = [r[3] || 0, r[0] + cap * 0.01, r[4] || 0], c = v(p, [0, 1, 0], a, st(p), f); for (let i = 0; i < seg; i++) idx.push(prev[i], prev[i + 1], c); }
  }
  const tri = (a, s, f, A, B, C, q) => idx.push(v(A, q, a, s, f), v(B, q, a, s, f), v(C, q, a, s, f));
  // רגליים ונעליים
  for (const [s, th, sh] of [[-1, P.THL, P.SHL], [1, P.THR, P.SHR]]) {
    const x = s * 0.095, m = fine ? 6 : 4; rings(th, S.PANTS, [[0.46, 0.062, 0.068, x], [0.93, 0.085, 0.095, x]], { seg: m }); rings(sh, S.PANTS, [[0.05, 0.055, 0.062, x], [0.5, 0.062, 0.068, x]], { seg: m });
    rings(sh, S.SHOE, fine ? [[0, 0.05, 0.135, x, 0.05], [0.045, 0.05, 0.13, x, 0.045], [0.085, 0.04, 0.075, x, 0.015]] : [[0, 0.05, 0.135, x, 0.05], [0.08, 0.042, 0.09, x, 0.02]], { seg: m, cap: 1 });
  }
  // הגו והמעיל
  rings(P.BODY, S.SHIRT, fine ? [[0.82, 0.168, 0.125], [0.98, 0.17, 0.125], [1.14, 0.186, 0.132], [1.3, 0.212, 0.134], [1.4, 0.208, 0.12], [1.455, 0.15, 0.095], [1.5, 0.062, 0.066]] : [[0.82, 0.168, 0.125], [1.2, 0.195, 0.133], [1.4, 0.208, 0.12], [1.5, 0.062, 0.066]]);
  rings(P.BODY, S.SHIRT, [[0.4, 0.222, 0.175], [0.64, 0.196, 0.152], [0.86, 0.176, 0.132]], { f: COAT });
  // חולצה לבנה, צווארון ודשים
  tri(P.BODY, S.WHITE, 0, [-0.052, 1.478, 0.082], [0, 1.16, 0.137], [0.052, 1.478, 0.082], [0, 0.35, 1]); if (fine) rings(P.HEAD, S.SKIN, [[1.47, 0.048, 0.05, 0, 0.002], [1.58, 0.046, 0.05, 0, 0.004]], { seg: 6 }); rings(P.BODY, S.WHITE, [[1.475, 0.066, 0.07], [1.525, 0.052, 0.056]], { seg: fine ? 7 : 5 });
  if (fine) for (const s of [-1, 1]) tri(P.BODY, S.SHIRT, 0, [s * 0.056, 1.486, 0.08], [s * 0.01, 1.14, 0.143], [s * 0.115, 1.33, 0.137], [s * 0.25, 0.25, 1]);
  // הראש
  const hair = (p) => (p[1] > NY + 0.238 || (p[2] < -0.02 && p[1] > NY + 0.08) ? S.HAIR : S.SKIN);
  rings(P.HEAD, hair, fine ? [[NY + 0.045, 0.045, 0.055, 0, 0.022], [NY + 0.075, 0.066, 0.076, 0, 0.014], [NY + 0.13, 0.079, 0.094, 0, 0.006], [NY + 0.19, 0.083, 0.1, 0, 0.002], [NY + 0.245, 0.078, 0.095, 0, -0.002], [NY + 0.285, 0.055, 0.068, 0, -0.004]] : [[NY + 0.0, 0.05, 0.056, 0, 0.012], [NY + 0.12, 0.08, 0.094, 0, 0.005], [NY + 0.25, 0.078, 0.094, 0, 0]], { cap: 4, seg: fine ? 10 : 6 });
  if (fine) {
    rings(P.HEAD, S.SKIN, [[NY + 0.128, 0.015, 0.02, 0, 0.096], [NY + 0.145, 0.014, 0.022, 0, 0.1], [NY + 0.19, 0.006, 0.008, 0, 0.098]], { seg: 5, cap: 0.1 });
    for (const s of [-1, 1]) { rings(P.HEAD, S.BLACK, [[NY + 0.176, 0.011, 0.006, s * 0.034, 0.093], [NY + 0.19, 0.011, 0.006, s * 0.034, 0.094]], { seg: 4 }); rings(P.HEAD, S.HAIR, [[NY + 0.202, 0.02, 0.008, s * 0.035, 0.092], [NY + 0.212, 0.018, 0.008, s * 0.035, 0.09]], { seg: 4, cap: 0.1 }); rings(P.HEAD, S.SKIN, [[NY + 0.13, 0.008, 0.012, s * 0.084, 0], [NY + 0.165, 0.012, 0.022, s * 0.088, -0.002], [NY + 0.195, 0.008, 0.016, s * 0.086, -0.004]], { seg: 5 }); }
  }
  // זקן מעוגל (מהאוזניים אל מתחת לסנטר), כיפה, כובע
  rings(P.HEAD, S.HAIR, fine ? [[NY - 0.045, 0.012, 0.01, 0, 0.085], [NY - 0.01, 0.042, 0.026, 0, 0.076], [NY + 0.035, 0.064, 0.046, 0, 0.058], [NY + 0.085, 0.079, 0.058, 0, 0.03], [NY + 0.135, 0.085, 0.05, 0, 0.012]] : [[NY - 0.04, 0.02, 0.012, 0, 0.082], [NY + 0.04, 0.07, 0.05, 0, 0.055], [NY + 0.11, 0.083, 0.052, 0, 0.02]], { f: F.BEARD, seg: fine ? 9 : 6 });
  rings(P.HEAD, S.ACC, fine ? [[NY + 0.236, 0.082, 0.096, 0, -0.012], [NY + 0.272, 0.066, 0.08, 0, -0.012], [NY + 0.293, 0.034, 0.042, 0, -0.012]] : [[NY + 0.236, 0.084, 0.098, 0, -0.012], [NY + 0.285, 0.05, 0.06, 0, -0.012]], { f: F.KIPPAH, cap: 0.4, seg: fine ? 10 : 5 });
  const h = fine ? 14 : 7;
  rings(P.HEAD, S.BLACK, fine ? [[NY + 0.236, 0.09, 0.104, 0, 0], [NY + 0.232, 0.166, 0.182, 0, 0.004], [NY + 0.243, 0.172, 0.188, 0, 0.004], [NY + 0.244, 0.1, 0.116, 0, 0]] : [[NY + 0.236, 0.172, 0.188, 0, 0.004], [NY + 0.244, 0.1, 0.116, 0, 0]], { f: F.HAT, seg: h }); rings(P.HEAD, S.BLACK, fine ? [[NY + 0.24, 0.099, 0.115], [NY + 0.335, 0.093, 0.11], [NY + 0.362, 0.08, 0.098], [NY + 0.352, 0.04, 0.06]] : [[NY + 0.24, 0.099, 0.115], [NY + 0.35, 0.088, 0.105]], { f: F.HAT, seg: h, cap: fine ? -0.6 : 0.4 });
  // ידיים
  for (const [s, a] of [[-1, P.ARL], [1, P.ARR]]) {
    const x = s * 0.236, m = fine ? 7 : 4; rings(a, S.SLEEVE, fine ? [[0.81, 0.042, 0.047, x + s * 0.012], [1.33, 0.057, 0.066, x], [1.43, 0.045, 0.055, x - s * 0.02]] : [[0.81, 0.042, 0.047, x + s * 0.012], [1.35, 0.057, 0.066, x], [1.43, 0.045, 0.055, x - s * 0.02]], { seg: m, cap: fine ? 1 : 0 });
    if (fine) rings(a, S.WHITE, [[0.795, 0.036, 0.042, x + s * 0.012], [0.815, 0.037, 0.043, x + s * 0.012]], { seg: 6 }); rings(a, S.SKIN, fine ? [[0.66, 0.012, 0.02, x + s * 0.01], [0.72, 0.024, 0.042, x + s * 0.012], [0.805, 0.028, 0.034, x + s * 0.012]] : [[0.67, 0.016, 0.026, x + s * 0.01], [0.805, 0.028, 0.034, x + s * 0.012]], { seg: fine ? 6 : 4 });
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, z] of [['position', pos, 3], ['normal', nrm, 3], ['aPart', part, 1], ['aSlot', slot, 1], ['aFlag', flag, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
  return g;
}
export function makeFigures(max) {
  const material = makePedMaterial(); material.fog = false; material.side = THREE.DoubleSide;
  const mk = (g, name) => {
    for (const a of ['iShirt', 'iPants', 'iSkin', 'iAcc', 'iAnim']) { const t = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, t); }
    const m = new THREE.InstancedMesh(g, material, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.userData.shadow = false; m.name = name; return m;
  };
  return { near: mk(geometry(10, true), 'synagogue-men-near'), far: mk(geometry(6, false), 'synagogue-men-far'), material };
}
