// כלי רכב — הגלגל: צמיג (פרופיל מסובב), חישוק לפי סגנון, דיסק בלם. גאומטריה אחת לגלגל ('detail': color, aMR, aGrp),
// משותפת לכל הרכבים מאותו גודל וסגנון (InstancedMesh של 4 גלגלים ב-index.js). הציר — x; המרכז בראשית.
// buildWheel(r, tw, style, lod, info?) — r רדיוס חיצוני, tw רוחב הצמיג, style ('alloy' | 'sport' | 'steel' | 'truck' | …),
// lod: false/0 מלא · 1 קרוב · true/2 פשוט.
import * as THREE from 'three';
import { GeoBuilder, lin } from './geo.js';

const A = {
  black: { c: lin('#0d0f11'), mr: [0, 0.55] }, chrome: { c: lin('#d9dee3'), mr: [1, 0.12] }, rubber: { c: lin('#1a1b1d'), mr: [0, 0.9] },
  steel: { c: lin('#9aa2a8'), mr: [0.8, 0.4] },
};

export function buildWheel(r, tw, style, lod) {
  const B = new GeoBuilder();
  const rimR = r * (style === 'sport' ? 0.74 : style === 'truck' ? 0.58 : 0.64);
  const seg = lod ? 10 : 24;
  // צמיג: פרופיל מסובב (Lathe סביב Y, ואז ציר X)
  const prof = [];
  const h = tw / 2, sh = Math.min(0.045, tw * 0.18);
  const pr = lod ? [[rimR, -h * 0.9], [r - sh, -h], [r, -h + sh], [r, h - sh], [r - sh, h], [rimR, h * 0.9]]
    : [[rimR, -h * 0.86], [rimR + (r - rimR) * 0.5, -h * 1.02], [r - sh, -h], [r - sh * 0.3, -h + sh * 0.5], [r, -h + sh], [r, -h * 0.35], [r - 0.006, -h * 0.3], [r - 0.006, -h * 0.22], [r, -h * 0.17], [r, h * 0.17], [r - 0.006, h * 0.22], [r - 0.006, h * 0.3], [r, h * 0.35], [r, h - sh], [r - sh * 0.3, h - sh * 0.5], [r - sh, h], [rimR + (r - rimR) * 0.5, h * 1.02], [rimR, h * 0.86]];
  for (const [x, y] of pr) prof.push(new THREE.Vector2(x, y));
  const toX = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  B.addGeom(new THREE.LatheGeometry(prof, seg), toX, A.rubber);
  // חישוק
  const face = h * 0.62;
  const rimA = style === 'sport' ? { c: lin('#3a3d42'), mr: [0.85, 0.28] } : style === 'steel' ? { c: lin('#eeeae0'), mr: [0.3, 0.45] } : style === 'truck' ? { c: lin('#c7ccd1'), mr: [0.7, 0.35] } : { c: lin('#c8ccd0'), mr: [0.95, 0.22] };
  B.cyl(0, 0, 0, rimR, rimR, tw * 0.86, 'x', { c: lin('#2a2c2f'), mr: [0.6, 0.5] }, lod ? 10 : 24, true);
  const lipM = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(face, 0, 0);
  B.addGeom(new THREE.TorusGeometry(rimR - 0.012, 0.014, 4, lod ? 10 : 28), lipM, rimA);
  if (!lod) {
    // דיסק בלם מאחורי החישורים
    B.cyl(face - 0.08, 0, 0, rimR * 0.82, rimR * 0.82, 0.02, 'x', { c: lin('#6a6e72'), mr: [0.9, 0.45] }, 20);
    const n = style === 'sport' ? 10 : style === 'truck' ? 0 : style === 'steel' ? 0 : 5;
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2;
      const len = rimR - 0.06;
      const m = new THREE.Matrix4().makeRotationX(ang).multiply(new THREE.Matrix4().makeTranslation(face - 0.01, len / 2 + 0.03, 0));
      B.addGeom(new THREE.BoxGeometry(0.035, len, style === 'sport' ? 0.03 : 0.065), m, rimA);
    }
    if (n === 0) {
      B.cyl(face - 0.015, 0, 0, rimR * 0.95, rimR * 0.95, 0.02, 'x', rimA, 24);
      const holes = style === 'truck' ? 8 : 6;
      for (let k = 0; k < holes; k++) {
        const ang = (k / holes) * Math.PI * 2;
        B.cyl(face, Math.cos(ang) * rimR * 0.62, Math.sin(ang) * rimR * 0.62, 0.04, 0.04, 0.012, 'x', { c: lin('#1a1c1e'), mr: [0, 0.8] }, 10);
      }
      if (style === 'steel') B.cyl(face + 0.01, 0, 0, rimR * 0.42, rimR * 0.36, 0.05, 'x', A.chrome, 18);
    }
    B.cyl(face + 0.006, 0, 0, rimR * 0.2, rimR * 0.16, 0.04, 'x', style === 'sport' ? A.black : rimA, 14);
    if (style !== 'steel') for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      B.cyl(face + 0.026, Math.cos(ang) * rimR * 0.11, Math.sin(ang) * rimR * 0.11, 0.009, 0.009, 0.012, 'x', A.chrome, 6);
    }
  } else {
    B.cyl(face, 0, 0, rimR, rimR, 0.02, 'x', rimA, 10);
  }
  return B.build('detail');
}

