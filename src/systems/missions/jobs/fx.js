// עזרים משותפים לעבודות הגרר והאמבולנס (tow.js, ambulance.js): ציור תלת־ממדי פשוט, דמויות, וחיבור לפריים.
// הלוגיקה רצה בצעד של המשימות (60 בשנייה). הציור (הזרוע, הכבל, האלונקה, ההרמה של הרכב הנגרר) — ב-frame:
// missions/index.js קורא ל-frameJobs אחרי ה-frame של vehicles ולפני הציור, כך שמותר "לתקן" את התנוחה של רכב.
import * as THREE from 'three';

const live = new Set(); // אובייקטים עם frame(real) — רק בזמן עבודה פעילה

export function addFx(o) { live.add(o); return o; }
export function removeFx(o) { live.delete(o); }
export function frameJobs(real) {
  if (!live.size) return;
  const dt = Math.min(0.1, real || 1 / 60);
  for (const o of live) { try { o.frame(dt); } catch (err) { live.delete(o); console.warn('ציור של משימה נכבה:', err && err.stack ? err.stack : err); } }
}
// הטיה של מודל רכב (שוכב / נוטה) אחרי ה-frame של vehicles. רכב שלא זז אולי לא מתעדכן בכל פריים — לא מטים פעמיים
export function tiltModel(o, angle, dy) {
  if (!o || (o.userData.tilt && o.quaternion.equals(o.userData.tilt))) return;
  _tq.setFromAxisAngle(_tz, angle);
  o.quaternion.multiply(_tq);
  o.position.y += dy;
  (o.userData.tilt || (o.userData.tilt = new THREE.Quaternion())).copy(o.quaternion);
}
const _tq = new THREE.Quaternion(), _tz = new THREE.Vector3(0, 0, 1);
export const fxCount = () => live.size;

// גובה הקרקע (כביש קודם, אחרת שטח)
export function groundY(E, x, z) {
  const C = E.api('city');
  const up = (C && C.standLift && C.standLift(x, z)) || 0; // המשטח שרואים, לא קרקע הפיזיקה
  const r = C && C.heightOnRoad ? C.heightOnRoad(x, z) : null;
  if (r != null && Number.isFinite(r)) return r + up;
  const h = E.api('world').heightAt(x, z);
  return (Number.isFinite(h) ? h : 0) + up;
}

// כיוון "קדימה" של רכב לפי heading (כמו ב-vehicles: קדימה = (sin h, -cos h))
export const fwd = (h) => ({ x: Math.sin(h), z: -Math.cos(h) });
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const round10 = (v) => Math.round(v / 10) * 10;

// ---------- חומרים וגיאומטריה ----------
const MATS = new Map();
export function mat(color, o = {}) {
  const key = color + '|' + JSON.stringify(o);
  if (!MATS.has(key)) MATS.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0.2, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, side: o.ds ? THREE.DoubleSide : THREE.FrontSide }));
  return MATS.get(key);
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const SPH = new THREE.SphereGeometry(0.5, 10, 8);
export function box(w, h, l, m) { const o = new THREE.Mesh(BOX, m); o.scale.set(w, h, l); o.castShadow = true; return o; }
export function sphere(r, m) { const o = new THREE.Mesh(SPH, m); o.scale.setScalar(r * 2); return o; }
export function cyl(r, len, m) { const o = new THREE.Mesh(CYL, m); o.scale.set(r * 2, len, r * 2); o.castShadow = true; return o; }

// קורה (גליל) בין שתי נקודות בעולם
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function beam(o, a, b, r) {
  _a.set(a.x, a.y, a.z); _b.set(b.x, b.y, b.z);
  const len = _a.distanceTo(_b);
  o.visible = len > 0.01;
  if (!o.visible) return;
  o.position.copy(_a).add(_b).multiplyScalar(0.5);
  o.scale.set(r * 2, len, r * 2);
  o.quaternion.setFromUnitVectors(_up, _b.sub(_a).normalize());
}

// שלט טקסט קטן (קנבס) — בלי קובצי תמונה
export function textSign(lines, { w = 2.4, h = 0.8, bg = '#ffffff', fg = '#c8102e', magen = false } = {}) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = Math.round(512 * (h / w));
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const n = lines.length;
  const R = magen ? cv.height * 0.28 : 0, W = cv.width - (magen ? R * 2 + 44 : 0), cx = W / 2; // R: רדיוס המגן דוד, W: מה שנשאר לכיתוב
  lines.forEach((t, i) => { g.font = `bold ${i === 0 ? 72 : 46}px Arial, sans-serif`; g.fillText(t, cx, (cv.height * (i + 0.5)) / n, magen ? W - 28 : undefined); });
  if (magen) { // מגן דוד אדום, כמו על האמבולנס: שני משולשים בקו
    const x = cv.width - R - 26, y = cv.height / 2;
    g.strokeStyle = fg; g.lineWidth = R * 0.2; g.lineJoin = 'miter';
    for (const up of [-1, 1]) { g.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; g.lineTo(x + Math.sin(a) * R, y + up * Math.cos(a) * R); } g.closePath(); g.stroke(); }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  o.userData.own = [tex, m, o.geometry];
  return o;
}

// קבוצה בסצנה + שחרור מסודר
export function sceneGroup(E, name) {
  const g = new THREE.Group();
  g.name = name;
  const R = E.api('render');
  if (R && R.add) R.add(g);
  g.userData.dispose = () => {
    if (R && R.remove) R.remove(g);
    g.traverse((o) => { for (const x of o.userData.own || []) x.dispose(); });
    g.removeFromParent();
  };
  return g;
}

// ---------- דמויות (מערכת הדמויות הקיימת: player/npc/build.js + anim.js) ----------
// נטען בעצלות — אותו קובץ נפרד כמו מערכת הדמויות, כדי שקובץ המשחק הראשי לא יגדל
let npcMods = null;
function loadNpcMods() {
  if (!npcMods) npcMods = Promise.all([import('../../player/npc/anim.js'), import('../../player/npc/pool.js')]).then(([a, g]) => ({ npcSoon: g.npcSoon, createNpcAnim: a.createNpcAnim })).catch(() => null);
  return npcMods;
}
// רק גברים, בחורים וילדים (לעולם לא אישה או בת מעל גיל 6)
export const LOOKS = {
  man: { height: 1.76, age: 42, build: { width: 1.05, belly: 0.3 }, skin: '#c8956f', hair: { style: 'short', color: '#2b221b' }, beard: { style: 'short', color: '#2b221b' }, outfit: { top: 'shirt', shirt: '#9db7d6', main: '#3b4250', trousers: '#3b4250' }, accessories: ['kippah', 'watch'] },
  youth: { height: 1.74, age: 18, build: { width: 0.92 }, skin: '#d9a982', hair: { style: 'short', color: '#3a2a1c' }, outfit: { top: 'shirt', shirt: '#f2f2ee', main: '#22252c', trousers: '#22252c' }, accessories: ['kippah'] },
  child: { height: 1.24, age: 9, build: { width: 0.9 }, skin: '#e2b391', hair: { style: 'short', color: '#4a3424' }, outfit: { top: 'shirt', shirt: '#e0e6ef', main: '#2c3446', trousers: '#2c3446' }, accessories: ['kippah'] },
  elder: { height: 1.7, age: 88, build: { width: 1.0, belly: 0.4 }, skin: '#c99673', hair: { style: 'receding', color: '#d4d1cb' }, beard: { style: 'full', color: '#e2e0dc' }, face: { wrinkles: 0.9 }, glasses: { style: 'round', color: '#3a3226' }, outfit: { top: 'suit', shirt: '#ffffff', main: '#26272b', trousers: '#26272b' }, accessories: ['kippah'] },
  worker: { height: 1.8, age: 35, build: { width: 1.12, shoulders: 1.08 }, skin: '#b9845e', hair: { style: 'short', color: '#1f1915' }, beard: { style: 'stubble', color: '#1f1915' }, outfit: { top: 'overalls', shirt: '#d8d2c4', main: '#2f5d8a', trousers: '#2f5d8a' }, accessories: ['kippah'] },
  medic: { height: 1.8, age: 30, build: { width: 1.0 }, skin: '#cf9f80', hair: { style: 'short', color: '#2e241d' }, outfit: { top: 'vest', shirt: '#ffffff', main: '#d9531e', trousers: '#2a2f3a', trim: '#f2f2f2' }, accessories: ['kippah', 'radio'] },
  driver: { height: 1.77, age: 50, build: { width: 1.06, belly: 0.5 }, skin: '#c48a64', hair: { style: 'receding', color: '#5b5048' }, beard: { style: 'short', color: '#6a5f57' }, outfit: { top: 'shirt', shirt: '#c9b48a', main: '#4a4038', trousers: '#4a4038' }, accessories: ['kippah', 'watch'] },
};

// דמות: {root, set(state), update(dt), dispose} — או null אם המודולים לא נטענו (ממשיכים בלי דמות)
export async function makePerson(look, seed = 7) {
  const M = await loadNpcMods();
  if (!M) return null;
  try {
    const b = await M.npcSoon(look, [1]); // בפריים משלה, דמות אחת בכל פעם (r4-stall-warp)
    const anim = M.createNpcAnim(b, { seed, posture: look.age > 70 ? 0.6 : 0.2, energy: 0.5, gesture: 'calm' });
    const root = new THREE.Group();
    root.add(b.root);
    let st = 'stand';
    return {
      root, body: b.root,
      set(s) { if (s !== st) { st = s; anim.set(s); if (s === 'walk') anim.setWalk(1.2); } },
      update(dt) { anim.update(dt); anim.apply(); },
      dispose() { try { b.dispose(); } catch { /* */ } root.removeFromParent(); },
    };
  } catch { return null; }
}

// סימון חנייה על הקרקע: מלבן צהוב, וחץ בכיוון שאליו הרכב צריך לפנות (שירותי הקרקע, הגרר)
export function padMesh(E, name, w, l) {
  const g = sceneGroup(E, name);
  const m = mat(0xffd23f, { r: 0.6, m: 0, e: 0xffc400, ei: 0.5 });
  const bar = (bw, bl, x, z, r = 0) => { const b = box(bw, 0.03, bl, m); b.castShadow = false; b.position.set(x, 0, z); b.rotation.y = r; g.add(b); };
  bar(0.16, l, -w / 2, 0); bar(0.16, l, w / 2, 0); bar(w, 0.16, 0, l / 2); bar(w, 0.16, 0, -l / 2);
  bar(0.2, 2, 0, 0.5); bar(0.2, 1.1, -0.34, -0.65, -0.7); bar(0.2, 1.1, 0.34, -0.65, 0.7); // החץ — קדימה (‎-Z)
  g.visible = false;
  return g;
}
