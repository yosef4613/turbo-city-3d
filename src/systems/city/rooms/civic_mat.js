// הפלטה של המבנים הציבוריים (מכונה 63): הצבעים כוונו לאור חזק יותר, ומול עקומת הטון של render/tone.js הם יוצאים כהים.
// כאן מבהירים את כולם במקום אחד (כפל ליניארי ששומר על הגוון), בלי לגעת בכיול של הערכה. משטחים זוהרים וחלונות — בלי שינוי.
import * as THREE from 'three';
import { m as raw } from './kit_mat.js';

export const LIFT = 1.36;
const c = new THREE.Color(), seen = new Map();
export function lift(color) {
  let v = seen.get(color); if (v) return v;
  c.set(color); const top = Math.max(c.r, c.g, c.b, 1e-4), k = Math.max(1, Math.min(LIFT, 0.94 / top));
  c.multiplyScalar(k); v = '#' + c.getHexString(); seen.set(color, v); return v;
}
export const m = (tex, color = '#ffffff', o = null) => raw(tex, o && (o.glow || o.kind) ? color : lift(color), o);
