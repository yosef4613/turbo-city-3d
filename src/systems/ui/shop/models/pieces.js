// הרהיטים לבית (shared/furnish.js) בתמונה שבחנות: בדיוק הרהיט שיעמוד בבית — אותו ציור (home/mine/pieces.js), בחומרים של הסטודיו.
import * as THREE from 'three';
import { createInside, SURF } from '../../../home/inside.js';
import { drawPiece } from '../../../home/mine/pieces.js';
import { piece } from '../../../../shared/furnish.js';

const M = { [SURF.wood]: 'wood', [SURF.planks]: 'wood', [SURF.metal]: 'metal', [SURF.chrome]: 'steel', [SURF.gold]: 'brass', [SURF.fabric]: 'cloth', [SURF.carpet]: 'wool', [SURF.rubber]: 'rubber', [SURF.leather]: 'leather', [SURF.carpaint]: 'gloss', [SURF.marble]: 'gloss', [SURF.mirror]: 'steel', [SURF.glow]: 'glow', [SURF.leaf]: 'satin', [SURF.card]: 'paper', [SURF.terrazzo]: 'satin' };
const U = 40; // הסטודיו ממסגר לפי הגודל; 40 — כדי שגם ארון של 2 מ' יישאר בטווח המצלמה
const cache = new Map(); // הפריט → קבוצות לפי חומר
function parts(id) {
  if (cache.has(id)) return cache.get(id);
  const p = piece(id), B = createInside(30000); drawPiece(B, p); const g = B.build(), P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, Q = g.attributes.aPar.array, by = new Map();
  for (let i = 0; i < P.length / 3; i++) { const m = M[Math.round(Q[i * 4])] || 'matte'; if (!by.has(m)) by.set(m, { p: [], n: [], c: [] }); const e = by.get(m); e.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); e.n.push(N[i * 3] / 127, N[i * 3 + 1] / 127, N[i * 3 + 2] / 127); e.c.push([C[i * 3] / 65535, C[i * 3 + 1] / 65535, C[i * 3 + 2] / 65535]); }
  g.dispose(); const L = [...by]; if (cache.size > 12) cache.delete(cache.keys().next().value); cache.set(id, L); return L;
}
function pieceModel(K, o) {
  const p = piece(o.p); if (!p) return;
  K.at(0, p.top ? p.h * U : p.wall ? p.h * U * 0.5 : 0, 0, 0, 0, 0, U, () => { for (const [m, e] of parts(o.p)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(e.n, 3)); let i = 0; K.add(g, '#ffffff', m, { f: () => e.c[i++], ...(m === 'glow' ? { e: 0.9 } : {}) }); } });
}
export default { piece: pieceModel };
