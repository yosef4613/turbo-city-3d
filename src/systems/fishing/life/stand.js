// הדוכנים בעולם: שולחן המיון, שוק הדגים, ביתן הבריכה, ומתלה הרשת. נבנים רק כשמתקרבים (70 מ') ומשוחררים כשמתרחקים (100 מ').
// מערכת מקומית לכל דוכן: ‎+Z = הצד של השחקן, המוכר עומד מאחורי הדלפק (‎−Z). כשמכונה 86 מציבה שולחן / ביתן משלה — היא נותנת
// את המקום ב-places.anchor(id), ואז לא בונים כאן שולחן, רק צידנית, מוכר ושלט.
import * as THREE from 'three';
import { createStanders } from '../../peds/standers.js';
import { F, STYLE } from '../../peds/mesh.js';
import { box, mat, cooler, signBoard, disposeTree, mergeSteps } from './show.js';

const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export function clerkLook(o = {}) {
  return { kind: o.kind || 'man', h: o.h || 1.74, skin: lin(o.skin || '#c99673'), hair: o.hair ?? 0.04, pants: lin(o.pants || '#2a2d33'), shirt: lin(o.shirt || '#eceae4'), coat: lin(o.coat || '#3c5f6b'), acc: lin(o.acc || '#141821'), style: STYLE.HIVIS === undefined ? 0 : 0, flags: F.TUCK | F.KIPPAH | (o.kind === 'kid' ? 0 : F.BEARD) | (o.peot ? F.PEOT : 0) };
}

// מקומי → עולם (rotation.y = h)
export const toWorld = (S, lx, lz) => ({ x: S.x + Math.cos(S.h) * lx + Math.sin(S.h) * lz, z: S.z - Math.sin(S.h) * lx + Math.cos(S.h) * lz });
// הכיוון (במוסכמה של player: קדימה = (sin, −cos)) שפונה אל ‎−Z המקומי — אל הדלפק
export const facing = (S) => -S.h;

export const TRAY_Y = 0.9;

// הבנייה בצעדים: כל yield — אפשר לעצור עד הפריים הבא (בנסיעה: index.js · syncStands). buildStand — הכול מיד (תחילת משמרת, בדיקות)
export function buildStand(S, def, o = {}) { const it = standSteps(S, def, o); let r; while (!(r = it.next()).done); return r.value; }
export function* standSteps(S, def, o = {}) {
  const g = new THREE.Group(); g.name = 'fish-stand-' + def.id;
  g.position.set(S.x, S.y, S.z); g.rotation.y = S.h;
  const wood = '#8a5f38', top = '#c79a62', dark = '#4a3522';
  if (def.kind === 'nets') return yield* buildRack(g, S, def);
  if (!o.noTable) {
    box(g, 1.9, 0.07, 0.86, top, 0, 0.82, 0);
    box(g, 1.8, 0.14, 0.06, wood, 0, 0.73, 0.4); box(g, 1.8, 0.14, 0.06, wood, 0, 0.73, -0.4);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.09, 0.82, 0.09, dark, sx * 0.86, 0.41, sz * 0.36);
    yield; // מגש קרח
    box(g, 1.1, 0.04, 0.6, '#cfe8f4', 0.2, 0.875, 0);
    for (let i = 0; i < 30; i++) { const a = i * 2.4, r = ((i * 37) % 17) / 17; box(g, 0.08, 0.045, 0.08, i % 3 ? '#e8f6fc' : '#bfe2f2', 0.2 + Math.cos(a) * r * 0.5, 0.9, Math.sin(a) * r * 0.25, a); }
    // משקל
    box(g, 0.3, 0.1, 0.28, '#b9c0c6', -0.66, 0.91, -0.05); box(g, 0.34, 0.02, 0.3, '#e7ebee', -0.66, 0.975, -0.05); box(g, 0.14, 0.1, 0.02, '#1b2a33', -0.66, 0.92, 0.1);
    yield; // סוכך
    for (const sx of [-1, 1]) box(g, 0.07, 2.35, 0.07, dark, sx * 1.05, 1.17, -0.85);
    for (let i = 0; i < 8; i++) { const s = box(g, 0.28, 0.035, 1.15, i % 2 ? '#f1ece0' : '#2f6fa0', -0.98 + i * 0.28, 2.34, -0.45); s.rotation.x = 0.13; }
  }
  // ארגזים מאחורי המוכר ושלט — רק בדוכן שלנו; בביתן בנוי (noTable) יש כבר
  if (!o.noTable) for (const [x, z, y] of [[1.3, -0.75, 0.16], [1.3, -0.75, 0.48], [0.85, -1.05, 0.16]]) { box(g, 0.5, 0.3, 0.36, '#a57a4c', x, y, z, x * 0.2); box(g, 0.52, 0.04, 0.38, dark, x, y + 0.08, z, x * 0.2); }
  yield;
  if (!o.noTable) { const sign = signBoard([def.name, def.sub || ''], 1.9, 0.5); sign.position.set(0, 2.03, -0.82); g.add(sign); }
  yield;
  const drop = S.drop || 0, cz = drop ? 0.75 : 0.25, cool = cooler(); cool.position.set(-1.45, -drop, cz); cool.rotation.y = 0.25; g.add(cool);
  yield;
  yield* mergeSteps(g);
  yield;
  const c = toWorld(S, 0.05, -0.68);
  // במטבח אין מוכר: ר' ברוך עצמו עומד שם (world בקובץ הסיפור)
  const men = def.noClerk ? null : createStanders([{ x: c.x, y: S.y, z: c.z, yaw: S.h, L: clerkLook(def.look) }], 'fish-clerk');
  return {
    group: g, men, parent: g,
    lift: o.top ? o.top - TRAY_Y : 0, // שולחן של מכונה 86 בגובה אחר
    from: { x: -1.45, y: 0.45 - drop, z: cz }, to: { x: 0.2, y: o.top || TRAY_Y, z: 0 },
    frame(night, t, cam) { if (men) men.frame(night, t, cam); },
    dispose() { disposeTree(g); if (men) { men.group.removeFromParent(); men.dispose(); } },
  };
}

// ---------- מתלה הרשת ----------
export const NET = { w: 2.6, y0: 0.55, y1: 1.95, step: 0.11 };
export const HOLES = [[-0.95, 1.55], [-0.6, 0.95], [-0.15, 1.4], [0.28, 0.9], [0.62, 1.6], [1.0, 1.1]];
const HOLE_R = 0.17;
function netLines(x0, x1, y0, y1, keep) {
  const pts = [], s = NET.step;
  // שתי משפחות אלכסונים — רשת מעוינים, נחתכת לקטעים כדי להשאיר חורים
  for (const dir of [1, -1]) for (let k = x0 - (y1 - y0); k < x1 + (y1 - y0); k += s) {
    for (let u = 0; u < y1 - y0 - 1e-3; u += 0.07) {
      const u2 = Math.min(y1 - y0, u + 0.07);
      const ax = k + u * dir, ay = y0 + u, bx = k + u2 * dir, by = y0 + u2;
      if (ax < x0 || ax > x1 || bx < x0 || bx > x1) continue;
      if (keep && !keep((ax + bx) / 2, (ay + by) / 2)) continue;
      pts.push(ax, ay, 0, bx, by, 0);
    }
  }
  return pts;
}
const lineGeo = (pts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g; };

function* buildRack(g, S, def) {
  const dark = '#5a4128';
  for (const sx of [-1, 1]) { box(g, 0.1, 2.2, 0.1, dark, sx * (NET.w / 2 + 0.08), 1.1, 0); box(g, 0.1, 0.08, 0.8, dark, sx * (NET.w / 2 + 0.08), 0.04, 0); }
  box(g, NET.w + 0.3, 0.08, 0.08, dark, 0, NET.y1 + 0.06, 0); box(g, NET.w + 0.3, 0.06, 0.06, dark, 0, NET.y0 - 0.06, 0);
  const lm = new THREE.LineBasicMaterial({ color: '#2c6b5e' });
  const whole = (x, y) => HOLES.every(([hx, hy]) => Math.hypot(x - hx, y - hy) > HOLE_R);
  const net = new THREE.LineSegments(lineGeo(netLines(-NET.w / 2, NET.w / 2, NET.y0, NET.y1, whole)), lm);
  net.userData.ownMat = true; g.add(net);
  yield;
  // מצופים ומשקולות
  for (let i = 0; i < 9; i++) { const x = -NET.w / 2 + 0.15 + i * (NET.w - 0.3) / 8; const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(i % 2 ? '#e8722a' : '#f4f1e8')); f.position.set(x, NET.y1 + 0.01, 0.05); g.add(f); box(g, 0.035, 0.06, 0.035, '#5b6168', x, NET.y0 - 0.1, 0.04); }
  box(g, 0.5, 0.4, 0.4, '#a57a4c', NET.w / 2 + 0.55, 0.2, 0.15, 0.3);
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.16 - i * 0.02, 0.028, 6, 14), mat('#d8bd86')); r.rotation.x = Math.PI / 2; r.position.set(NET.w / 2 + 0.55, 0.43 + i * 0.05, 0.15); g.add(r); }
  yield;
  const sign = signBoard([def.name, def.sub || ''], 1.5, 0.4); sign.position.set(0, 2.38, 0); g.add(sign);
  yield;
  // טבעות אדומות סביב הקרעים (מוצגות בזמן משמרת)
  const rings = HOLES.map(([x, y]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(HOLE_R, 0.014, 6, 24), new THREE.MeshBasicMaterial({ color: '#e2372b' })); m.userData.ownMat = true; m.position.set(x, y, 0.01); m.visible = false; g.add(m); return m; });
  // הטלאים: חוט בהיר שנתפר על הקרע (setDrawRange לפי ההתקדמות)
  const patches = HOLES.map(([hx, hy]) => {
    const pts = netLines(hx - HOLE_R - 0.05, hx + HOLE_R + 0.05, hy - HOLE_R - 0.05, hy + HOLE_R + 0.05, (x, y) => Math.hypot(x - hx, y - hy) <= HOLE_R + 0.02);
    const m = new THREE.LineSegments(lineGeo(pts), new THREE.LineBasicMaterial({ color: '#e8d79a' }));
    m.userData.ownMat = true; m.geometry.setDrawRange(0, 0); m.position.z = 0.012; g.add(m);
    return { line: m, n: pts.length / 3 };
  });
  const needle = new THREE.Group(); box(needle, 0.16, 0.018, 0.018, '#e7ebee', 0, 0, 0); box(needle, 0.05, 0.026, 0.026, '#c9a25a', -0.09, 0, 0); needle.visible = false; g.add(needle);
  yield;
  yield* mergeSteps(g);
  return { group: g, parent: g, rings, patches, needle, frame() {}, dispose() { disposeTree(g); } };
}
