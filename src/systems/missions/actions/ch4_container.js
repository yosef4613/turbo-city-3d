// משימה 16 — "המכולה": קסדה מיעקב, הליכה בצל המכולות מאחורי שומר עם פנס, מנוף חצר שמפעילים ביד, גירוד הצבע מעל
// החותמת של "הנשר", הצצה בחריץ, ושומר שחוזר מוקדם. סוגי שלבים: port_meet · port_sneak · port_crane · port_stamp.
// התפאורה (מנוף, ערמה, מכולה, עמדת הפעלה, אבן 7·3·11, מצלמת השער) — "סט" אחד: נבנה כשמתקרבים (עד 400 מ'), שלב אחד בכל
// פריים, ונמחק כשהמשימה לא פעילה והשחקן רחוק. צבעי קודקוד עם AO, רשתות מאוחדות, בלי אורות חיים (הבריכות והאלומות — רשת מוארת אחת).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addFx, removeFx } from '../jobs/fx.js';
import { REAL, D, clamp, lerp, smooth, headingOf, fwdX, fwdZ, wrap, KEY, keyDown, lockPlayer, faceTo, createCam, createSeq, linesOf, npcPath, showMeter, sfx } from './ch34_kit.js';

// ---------- בניית רשתות: קופסאות וגלילים עם צבע ו-AO לפי גובה, הכול לרשת אחת ----------
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
export class MB {
  constructor() { this.list = []; this.n = 0; this.marks = {}; }
  // o: {rx,ry,rz, lo, hi} — lo/hi: בהירות למטה/למעלה (AO)
  put(g, x, y, z, color, o = {}) {
    if (g.index) { const h = g.toNonIndexed(); g.dispose(); g = h; }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, P = g.attributes.position, N = g.attributes.normal, n = P.count;
    const col = new Float32Array(n * 3), lo = o.lo ?? 0.62, hi = o.hi ?? 1;
    _c.set(color);
    for (let i = 0; i < n; i++) {
      const k = lerp(lo, hi, y1 > y0 ? (P.getY(i) - y0) / (y1 - y0) : 1) * (N.getY(i) > 0.7 ? 1.12 : N.getY(i) < -0.7 ? 0.6 : Math.abs(N.getX(i)) > 0.7 ? 0.94 : 1);
      col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s));
    this.list.push(g);
    this.n += n;
    return this;
  }
  box(w, h, l, x, y, z, color, o) { return this.put(new THREE.BoxGeometry(w, h, l), x, y, z, color, o); }
  cyl(r, len, x, y, z, color, o = {}) { return this.put(new THREE.CylinderGeometry(o.r2 ?? r, r, len, o.seg || 10), x, y, z, color, o); }
  ball(r, x, y, z, color, o = {}) { return this.put(new THREE.SphereGeometry(r, o.seg || 10, 7), x, y, z, color, o); }
  torus(r, t, x, y, z, color, o = {}) { return this.put(new THREE.TorusGeometry(r, t, 6, 16), x, y, z, color, o); }
  // קורה בין שתי נקודות
  beam(a, b, t, color, o = {}) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const g = new THREE.BoxGeometry(t, L, t);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.put(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, color, o);
  }
  // משטח חופשי: 4 נקודות וצבע לכל אחת
  quad(p, cols) {
    const g = new THREE.BufferGeometry(), I = [0, 1, 2, 0, 2, 3], pos = [], col = [];
    for (const i of I) { pos.push(...p[i]); _c.set(cols[i] || cols[0]); col.push(_c.r, _c.g, _c.b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.list.push(g); this.n += 6;
    return this;
  }
  mark(name) { this.marks[name] = this.n; return this; } // תחילת חלק נע
  geo() { const g = mergeGeometries(this.list, false); for (const q of this.list) q.dispose(); this.list = []; return g; }
}
export const solidMat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.r ?? 0.72, metalness: o.m ?? 0.1 });
export const glowMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
export const litMat = () => new THREE.MeshBasicMaterial({ vertexColors: true });
// תאורת לילה אפויה: לכל קודקוד — אור הסביבה + הפנסים (מרחק וזווית) × הצבע שלו. בלי אור חי ובלי שיידר
// lights: [{x,y,z, c:[r,g,b], r: מרחק, wrap}] במרחב הרשת (off — ההזזה שלה). inner: {from, to, light} — קודקודים שמוארים רק מהפנס של יוסף
const AMB = [0.15, 0.185, 0.3];
export function bake(g, lights, off = { x: 0, y: 0, z: 0 }, inner = null) {
  const U = g.userData, C = g.attributes.color, P = g.userData.base || g.attributes.position.array, N = g.attributes.normal.array, n = C.count;
  if (!U.day) U.day = C.array.slice();
  const A = C.array, D0 = U.day;
  for (let i = 0; i < n; i++) {
    const k = i * 3, inn = inner && i >= inner.from && i < inner.to, L = inn ? inner.lights : lights, up = N[k + 1] * 0.25 + 0.75;
    const px = P[k] + (inn ? 0 : off.x), py = P[k + 1] + (inn ? 0 : off.y), pz = P[k + 2] + (inn ? 0 : off.z);
    let r = AMB[0] * up, q = AMB[1] * up, b = AMB[2] * up; if (inn) { r *= 0.3; q *= 0.3; b *= 0.3; }
    for (const l of L) {
      const dx = l.x - px, dy = l.y - py, dz = l.z - pz, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1, w = l.wrap ?? 0.25;
      const nl = ((N[k] * dx + N[k + 1] * dy + N[k + 2] * dz) / d + w) / (1 + w); if (nl <= 0) continue;
      const s = nl / (1 + (d2 / (l.r * l.r)) * 2); r += l.c[0] * s; q += l.c[1] * s; b += l.c[2] * s;
    }
    A[k] = D0[k] * r; A[k + 1] = D0[k + 1] * q; A[k + 2] = D0[k + 2] * b;
  }
  C.needsUpdate = true;
}
export function unbake(g) { if (!g.userData.day) return; g.attributes.color.array.set(g.userData.day); g.attributes.color.needsUpdate = true; }
// אור מילוי עדין על הדמויות (יוסף והדמויות של הסיפור — שישה חומרים): בלעדיו הפנים שחורות בלילה. 0 — כבוי
let FILL = null;
export function fillPeople(E, k) {
  if (FILL && k && FILL.mats.length < 6 && ++FILL.n > 90) fillPeople(E, 0); // הדמויות עוד לא נוצרו — מחפשים שוב
  if (!FILL) {
    if (!k) return; const sc = E.api('render').scene(); if (!sc) return; const set = new Set();
    for (const nm of ['yosef-root', 'npc-yaakov', 'npc-m16_guard', 'npc-gideon']) { const o = sc.getObjectByName(nm); if (o) o.traverse((q) => { for (const m of [].concat(q.material || [])) if (m.emissive && m.isMeshStandardMaterial) set.add(m); }); }
    FILL = { k: 0, n: 0, mats: [...set].map((m) => ({ m, e: m.emissive.clone(), i: m.emissiveIntensity })) };
  }
  if (Math.abs(FILL.k - k) < 0.01 && k) return;
  FILL.k = k;
  for (const q of FILL.mats) { if (!k) { q.m.emissive.copy(q.e); q.m.emissiveIntensity = q.i; } else { if (q.m.roughness > 0.8 && !q.m.roughnessMap) q.m.emissive.setRGB(0.018, 0.019, 0.026); else q.m.emissive.setRGB(0.075, 0.057, 0.045); q.m.emissiveIntensity = k; } }
  if (!k) FILL = null;
}
const mulHex = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
// בריכת אור על הקרקע ואלומה (רשת מוארת: הצבע דועך לשחור = שקוף)
export function pool(mb, x, y, z, r, color) {
  const N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, m = 0.45;
    const p = (q, k) => [x + Math.cos(q) * r * k, y, z + Math.sin(q) * r * k];
    mb.quad([p(a, 0), p(b, m), p(a, m), p(a, 0)], [color, mulHex(color, 0.5), mulHex(color, 0.5), color]);
    mb.quad([p(a, m), p(b, m), p(b, 1), p(a, 1)], [mulHex(color, 0.5), mulHex(color, 0.5), '#000000', '#000000']);
  }
}
export function shaft(mb, a, b, r0, r1, color, k = 0.35) {
  const N = 12, d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize();
  const v = d.clone().cross(u), c0 = mulHex(color, k);
  const pt = (c, r, q) => [c[0] + (u.x * Math.cos(q) + v.x * Math.sin(q)) * r, c[1] + (u.y * Math.cos(q) + v.y * Math.sin(q)) * r, c[2] + (u.z * Math.cos(q) + v.z * Math.sin(q)) * r];
  for (let i = 0; i < N; i++) { const q0 = (i / N) * Math.PI * 2, q1 = ((i + 1) / N) * Math.PI * 2; mb.quad([pt(a, r0, q0), pt(a, r0, q1), pt(b, r1, q1), pt(b, r1, q0)], [c0, c0, '#000000', '#000000']); }
}
export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function txt(g, s, x, y, size, color, weight = 800, dir = 'rtl') { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = dir; g.fillText(s, x, y); }
// סמל מגה־מוטורס: משולש הרים כפול בתוך טבעת
export function megaLogo(g, cx, cy, r, fg, bg) {
  g.save();
  g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.strokeStyle = fg; g.lineWidth = r * 0.12; g.beginPath(); g.arc(cx, cy, r * 0.88, 0, 7); g.stroke();
  g.lineWidth = r * 0.2; g.lineJoin = 'miter'; g.beginPath();
  g.moveTo(cx - r * 0.58, cy + r * 0.42); g.lineTo(cx - r * 0.3, cy - r * 0.42); g.lineTo(cx, cy + r * 0.2); g.lineTo(cx + r * 0.3, cy - r * 0.42); g.lineTo(cx + r * 0.58, cy + r * 0.42);
  g.stroke(); g.restore();
}
function eagle(g, cx, cy, r, color) {
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round';
  g.lineWidth = r * 0.07; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.lineWidth = r * 0.03; g.beginPath(); g.arc(cx, cy, r * 0.86, 0, 7); g.stroke();
  // עוגן
  g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(cx, cy - r * 0.12); g.lineTo(cx, cy + r * 0.66); g.stroke();
  g.beginPath(); g.arc(cx, cy + r * 0.24, r * 0.42, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  g.beginPath(); g.moveTo(cx - r * 0.24, cy + r * 0.08); g.lineTo(cx + r * 0.24, cy + r * 0.08); g.stroke();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * r * 0.52, cy + r * 0.3); g.lineTo(cx + s * r * 0.4, cy + r * 0.5); g.lineTo(cx + s * r * 0.3, cy + r * 0.3); g.closePath(); g.fill(); }
  // נשר: שתי כנפיים עם נוצות, גוף, ראש וזנב
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx, cy - r * 0.32); g.quadraticCurveTo(cx + s * r * 0.3, cy - r * 0.74, cx + s * r * 0.76, cy - r * 0.5);
    for (let i = 0; i < 4; i++) { const x = 0.7 - i * 0.16; g.lineTo(cx + s * r * (x - 0.02), cy - r * (0.24 - i * 0.035)); g.lineTo(cx + s * r * (x - 0.1), cy - r * (0.36 - i * 0.04)); }
    g.lineTo(cx, cy - r * 0.06); g.closePath(); g.fill();
  }
  g.beginPath(); g.ellipse(cx, cy - r * 0.26, r * 0.11, r * 0.24, 0, 0, 7); g.fill();
  g.beginPath(); g.arc(cx, cy - r * 0.55, r * 0.1, 0, 7); g.fill();
  g.beginPath(); g.moveTo(cx + r * 0.07, cy - r * 0.6); g.lineTo(cx + r * 0.24, cy - r * 0.52); g.lineTo(cx + r * 0.07, cy - r * 0.5); g.fill();
  g.restore();
}
// משטחים של מדבקות: כולם על אטלס אחד → רשת אחת. rect בפיקסלים
export class Decals {
  constructor(w, h, draw) { this.w = w; this.h = h; this.tex = canvasTex(w, h, draw); this.list = []; }
  plane(pw, ph, rect, x, y, z, o = {}) {
    const g = new THREE.PlaneGeometry(pw, ph), U = g.attributes.uv, [rx, ry, rw, rh] = rect;
    for (let i = 0; i < U.count; i++) U.setXY(i, (rx + U.getX(i) * rw) / this.w, 1 - (ry + (1 - U.getY(i)) * rh) / this.h);
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'YXZ')), _s));
    _e.order = 'XYZ';
    this.list.push(g);
    return this;
  }
  mesh(ei = 0.3) {
    const m = ei ? new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, roughness: 0.8, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: ei, polygonOffset: true, polygonOffsetFactor: -2 }) : new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    const g = mergeGeometries(this.list, false); for (const q of this.list) q.dispose(); this.list = [];
    const o = new THREE.Mesh(g, m); o.userData.own = [this.tex, m];
    return o;
  }
}

// ---------- המקום: קרחת בין המכולות ליד רחוב הרציף (בנתוני העולם: אין ערמות ב-x 1312–1334, z 2701–2756) ----------
const CX = 1323, CZ = 2722, SPAN = 9.5; // מרכז המנוף, חצי המפתח
const STACK_X = 5.2, DROP_X = -4.4, MID_X = 0.6; // ביחס ל-CX: הערמה, הסימון, המכולה הבודדת באמצע
const H = 2.59, W = 2.44, L = 6.06, TOP = 11.2, GIRDER = 12.4;
const CONSOLE = { x: CX - 0.6, z: CZ + 9.4 }, STAND = { x: CX - 0.6, z: CZ + 10.35 };
const GATE = { x: 1400, z: 2802 };
const DROP = { x: CX + DROP_X, z: CZ };
const STAMP_Z = 1.05, STAMP_Y = 1.32;
const YELLOW = '#f0ac1c', DARK = '#33383f', RED = '#a83226';

function containerGeo(color, o = {}) {
  const b = new MB(), dk = mulHex(color, 0.7), hw = W / 2, hl = L / 2;
  // מסגרת: עמודי פינה, קורות, ריתומי פינה
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(0.13, H - 0.1, 0.13, sx * (hw - 0.065), H / 2, sz * (hl - 0.065), dk);
    for (const y of [0.06, H - 0.06]) b.box(0.18, 0.12, 0.2, sx * (hw - 0.085), y, sz * (hl - 0.095), '#4a4d50', { lo: 0.9 });
  }
  for (const sx of [-1, 1]) for (const y of [0.09, H - 0.08]) b.box(0.08, 0.14, L - 0.36, sx * (hw - 0.04), y, 0, dk, { lo: 0.8 });
  for (const sz of [-1, 1]) for (const y of [0.09, H - 0.08]) b.box(W - 0.3, 0.14, 0.09, 0, y, sz * (hl - 0.05), dk, { lo: 0.8 });
  // דפנות גליות: פאה חיצונית, שיפוע, שקע. באזור החותמת — לוח חלק
  const y0 = 0.16, y1 = H - 0.15, rib = (x, za, zb, da, db, s, k) => {
    const X0 = s * (hw - 0.02 - da), X1 = s * (hw - 0.02 - db), lo = mulHex(color, k * 0.6), hi = mulHex(color, k);
    const q = [[X0, y0, za], [X1, y0, zb], [X1, y1, zb], [X0, y1, za]];
    b.quad(s > 0 ? [q[1], q[0], q[3], q[2]] : q, [lo, lo, hi, hi]);
  };
  for (const s of [-1, 1]) {
    const flat = s < 0 && o.stamp ? [STAMP_Z - 0.72, STAMP_Z + 0.72] : null, step = 0.268;
    let z = -hl + 0.13;
    while (z < hl - 0.14) {
      if (flat && z >= flat[0] - step && z < flat[1]) { const e = flat[1] + 0.02; rib(0, z, e, 0, 0, s, 1); z = e; continue; }
      const e = Math.min(z + step, hl - 0.13), w = e - z;
      rib(0, z, z + w * 0.34, 0, 0, s, 1); rib(0, z + w * 0.34, z + w * 0.5, 0, 0.045, s, 0.68); rib(0, z + w * 0.5, z + w * 0.84, 0.045, 0.045, s, 0.84); rib(0, z + w * 0.84, e, 0.045, 0, s, 1.08);
      z = e;
    }
  }
  // גג וקצה אחורי
  for (let i = 0; i < 9; i++) b.box(W - 0.2, 0.05, 0.42, 0, H - 0.045, -hl + 0.45 + i * 0.645, i % 2 ? color : mulHex(color, 0.88), { lo: 1 });
  b.box(W - 0.2, 0.04, L - 0.2, 0, H - 0.075, 0, dk, { lo: 1 });
  for (let i = 0; i < 8; i++) b.box(0.2, H - 0.3, 0.05, -hw + 0.28 + i * 0.27, H / 2, -hl + (i % 2 ? 0.06 : 0.03), color);
  b.box(W - 0.25, H - 0.3, 0.03, 0, H / 2, -hl + 0.09, dk);
  // דלתות (z+): שתי כנפיים, ארבעה מוטות נעילה וידיות. o.slit — חריץ בדלת
  const dz = hl - 0.05;
  if (o.slit) {
    b.box(W - 0.26, 1.2, 0.05, 0, 0.78, dz, color); b.box(W - 0.26, H - 0.16 - 1.56, 0.05, 0, (H - 0.16 + 1.56) / 2, dz, color, { lo: 0.9 });
    b.box(0.62, 0.18, 0.05, -0.78, 1.47, dz, color, { lo: 0.95 }); b.box(0.62, 0.18, 0.05, 0.78, 1.47, dz, color, { lo: 0.95 });
    b.box(0.98, 0.03, 0.09, 0, 1.37, dz + 0.01, '#1c1c1e'); b.box(0.98, 0.03, 0.09, 0, 1.57, dz + 0.01, '#1c1c1e');
  } else b.box(W - 0.26, H - 0.3, 0.05, 0, H / 2, dz, color);
  if (!o.slit) b.box(0.03, H - 0.3, 0.02, 0, H / 2, dz + 0.03, '#1a1a1c');
  for (const x of [-0.92, -0.62, 0.62, 0.92]) {
    b.cyl(0.022, H - 0.3, x, H / 2, dz + 0.055, '#9aa0a4', { seg: 6 });
    for (const y of [0.4, 1.9]) b.box(0.1, 0.08, 0.05, x, y, dz + 0.045, '#6b7074');
    b.box(0.26, 0.05, 0.03, x + (x < 0 ? 0.1 : -0.1), 1.08, dz + 0.085, '#c4c9cc');
  }
  if (o.slit) {
    // הפנים: ארגז כהה שרואים מהחריץ, וציוד הצלילה
    const x = hw - 0.12, z0 = -0.6, z1 = hl - 0.08, yb = 0.12, yt = H - 0.12, A = '#8a4a3a', Bk = '#7a4034';
    b.mark('inner');
    for (let i = 0; i < 6; i++) { const za = lerp(z1, z0, i / 6), zb = lerp(z1, z0, (i + 1) / 6), c = i % 2 ? A : Bk; for (const [ya, yc] of [[yb, 1.3], [1.3, yt]]) { b.quad([[-x, ya, za], [-x, ya, zb], [-x, yc, zb], [-x, yc, za]], [c]); b.quad([[x, ya, zb], [x, ya, za], [x, yc, za], [x, yc, zb]], [c]); } }
    b.quad([[-x, yt, z0], [x, yt, z0], [x, yt, z1], [-x, yt, z1]], ['#6a382c']);
    for (let i = 0; i < 8; i++) { const xa = lerp(-x, x, i / 8), xb = lerp(-x, x, (i + 1) / 8); for (const [ya, yc] of [[yb, 0.9], [0.9, 1.6], [1.6, yt]]) b.quad([[xa, ya, z0], [xb, ya, z0], [xb, yc, z0], [xa, yc, z0]], [i % 2 ? A : Bk]); }
    b.quad([[-x, yb, z1], [x, yb, z1], [x, yb, z0], [-x, yb, z0]], ['#8a6244']);
    // בלוני צלילה במעמד
    for (let i = 0; i < 4; i++) {
      const tx = -0.86 + i * 0.29, c = ['#f2c21a', '#2f86d8', '#f2c21a', '#e8662a'][i];
      b.cyl(0.115, 0.72, tx, 0.52, 1.0, c, { lo: 0.7, hi: 1.25 }); b.ball(0.113, tx, 0.88, 1.0, c, { lo: 1.2, hi: 1.3 });
      b.cyl(0.035, 0.12, tx, 1.03, 1.0, '#c9ced2', { seg: 6, lo: 1 }); b.box(0.13, 0.05, 0.05, tx, 1.08, 1.0, '#1d2024');
    }
    b.box(1.3, 0.06, 0.05, -0.43, 0.7, 1.14, '#8a9096');
    // סליל חבל, סנפירים ומסכה על ארגז
    for (let i = 0; i < 4; i++) b.torus(0.27 - (i % 2) * 0.03, 0.045, 0.55, 0.18 + i * 0.085, 1.75, i % 2 ? '#d9b871' : '#c7a155', { rx: Math.PI / 2, lo: 0.9 });
    b.box(0.62, 0.5, 0.5, -0.62, 0.38, 1.9, '#8a6640', { lo: 0.7, hi: 1.1 }); b.box(0.64, 0.04, 0.06, -0.62, 0.5, 2.16, '#5e4328');
    b.torus(0.1, 0.028, -0.62, 0.76, 1.92, '#15181c', { rx: -0.5 }); b.box(0.2, 0.1, 0.02, -0.62, 0.76, 1.91, '#8fd0e8', { rx: -0.5, lo: 1.1 });
    for (const s of [-1, 1]) {
      const fin = new THREE.CylinderGeometry(0.15, 0.075, 0.46, 4, 1); fin.rotateY(Math.PI / 4); fin.scale(1, 1, 0.16); b.put(fin, -0.62 + s * 0.15, 1.02, 1.7, '#ef7d1e', { rx: -0.25, rz: -s * 0.08, lo: 0.8, hi: 1.2 });
      b.box(0.13, 0.2, 0.09, -0.62 + s * 0.13, 0.72, 1.78, '#1b1e22', { rx: -0.25 });
    }
    // המנוף הקטן: שתי רגליים, קורה, תוף כבל וקרס
    const cy = '#ffc526';
    b.beam([0.22, 0.13, 0.75], [0.42, 1.95, 0.75], 0.07, cy, { hi: 1.15 }); b.beam([0.98, 0.13, 0.75], [0.78, 1.95, 0.75], 0.07, cy, { hi: 1.15 });
    b.box(0.5, 0.08, 0.1, 0.6, 1.95, 0.75, cy); b.beam([0.6, 1.93, 0.75], [0.6, 1.93, 1.75], 0.08, cy, { lo: 1 });
    b.cyl(0.13, 0.32, 0.6, 1.0, 0.8, '#b9bec2', { rz: Math.PI / 2 }); b.cyl(0.012, 0.5, 0.6, 1.66, 1.7, '#d8dde0', { seg: 5 }); b.torus(0.06, 0.02, 0.6, 1.37, 1.7, '#d8dde0');
  }
  const g = b.geo(); g.userData.marks = b.marks; return g;
}

function rigGeo() {
  const b = new MB(), zz = 4.3;
  for (const s of [-1, 1]) {
    const x = s * SPAN;
    b.box(0.72, 0.62, 2 * zz + 1.6, x, 1.25, 0, YELLOW); // קורת הבסיס
    for (let i = 0; i < 11; i++) b.box(0.74, 0.2, 0.42, x, 1.05, -zz - 0.35 + i * 0.93, i % 2 ? '#26292d' : '#f7d64a', { lo: 0.9 });
    for (const z of [-zz, zz]) {
      b.box(0.5, GIRDER - 1.4, 0.62, x, (GIRDER + 1.4) / 2, z, YELLOW, { lo: 0.72 });
      for (const w of [-0.62, 0.62]) { b.cyl(0.5, 0.42, x, 0.5, z + w, '#1b1d20', { rz: Math.PI / 2, seg: 14, lo: 0.8 }); b.cyl(0.24, 0.46, x, 0.5, z + w, '#c9a227', { rz: Math.PI / 2, seg: 10 }); }
      b.beam([x, GIRDER - 2.6, z], [x - s * 2.2, GIRDER, z], 0.26, YELLOW);
    }
    b.box(0.46, 0.5, 2 * zz, x, GIRDER - 0.1, 0, YELLOW, { lo: 0.8 });
    b.beam([x, 2, -zz], [x, GIRDER - 1, zz], 0.16, mulHex(YELLOW, 0.85)); 
    for (const z of [-2.1, 2.1]) b.box(0.3, 0.2, 0.3, x, GIRDER + 0.9, z, '#c23a2a');
  }
  // קורות ראשיות, מסילות, שביל ומעקה
  for (const z of [-1.7, 1.7]) {
    b.box(2 * SPAN + 1.2, 0.95, 0.5, 0, GIRDER + 0.25, z, YELLOW, { lo: 0.66 });
    b.box(2 * SPAN + 0.6, 0.1, 0.16, 0, GIRDER + 0.78, z, '#6c7278');
  }
  b.box(2 * SPAN, 0.06, 0.7, 0, GIRDER + 0.72, 2.35, '#7d838a');
  for (let i = 0; i <= 10; i++) b.box(0.05, 1, 0.05, -SPAN + i * 1.9, GIRDER + 1.25, 2.66, '#d9dde0', { lo: 0.9 });
  b.box(2 * SPAN, 0.05, 0.05, 0, GIRDER + 1.74, 2.66, '#d9dde0');
  // סולם על הרגל, תיבת חשמל
  for (const o of [-0.22, 0.22]) b.box(0.05, GIRDER - 2, 0.05, SPAN + 0.36, GIRDER / 2 + 0.9, zz + o, '#d9dde0', { lo: 0.8 });
  for (let i = 0; i < 24; i++) b.box(0.04, 0.04, 0.44, SPAN + 0.36, 2.2 + i * 0.42, zz, '#c4c9cc');
  b.box(0.9, 1.7, 2.4, SPAN, 2.45, 0, '#dfe3e5', { lo: 0.7 }); for (let i = 0; i < 5; i++) b.box(0.02, 0.05, 1.7, SPAN - 0.46, 2 + i * 0.2, 0, '#5b6167');
  // פנסים (הגוף; האור — ברשת המוארת)
  for (const x of [-6, 0, 6]) for (const z of [-2.2, 2.2]) b.box(0.6, 0.22, 0.4, x, GIRDER - 0.35, z, DARK);
  // הערמה: שתי מכולות מתחת למכולה שלנו, ומכולה בודדת באמצע. מיכלים קרובים — אמיתיים
  const add = (color, x, y) => { const g = containerGeo(color); g.translate(x, y, 0); b.list.push(g); };
  add('#2c6a86', STACK_X, 0); add('#6d7a35', STACK_X, H); add('#3b5f9a', MID_X, 0);
  // עמדת ההפעלה: עמוד, לוח משופע, שתי ידיות
  const x = CONSOLE.x - CX, z = CONSOLE.z - CZ;
  b.box(1.0, 0.08, 0.8, x, 0.04, z + 0.05, '#777d83'); b.box(0.5, 0.86, 0.34, x, 0.5, z, '#3d434a'); b.box(1.0, 0.12, 0.52, x, 0.98, z, YELLOW, { rx: 0.42 });
  b.box(0.92, 0.03, 0.44, x, 1.05, z + 0.01, '#22262b', { rx: 0.42 });
  for (const s of [-1, 1]) { b.cyl(0.02, 0.24, x + s * 0.3, 1.16, z + 0.02, '#d5dadd', { seg: 6, lo: 1 }); b.ball(0.05, x + s * 0.3, 1.3, z + 0.02, s < 0 ? '#e2402c' : '#2fae5a', { lo: 0.9 }); }
  b.box(0.06, 2.5, 0.06, x + 0.66, 1.25, z - 0.2, '#8a9096'); b.box(0.5, 0.1, 0.24, x + 0.48, 2.5, z - 0.1, DARK);
  // האבן הישנה: 7 · 3 · 11 (הטקסט — במדבקות)
  b.box(1.25, 0.2, 0.62, -7.0, 0.1, 4.2, '#8f887a', { lo: 0.55 }); b.box(1.02, 0.95, 0.34, -7.0, 0.62, 4.2, '#b5ad9b', { lo: 0.6 }); b.box(1.12, 0.14, 0.44, -7.0, 1.15, 4.2, '#a69e8c', { lo: 0.85 });
  // חבית וקונוסים ליד הסימון
  for (const [cx, cz] of [[-6.2, -3.6], [-2.6, -3.6], [-2.5, 3.9]]) { b.box(0.4, 0.04, 0.4, cx, 0.02, cz, '#d9551e'); b.cyl(0.15, 0.6, cx, 0.34, cz, '#ef6a24', { r2: 0.03, seg: 8 }); b.cyl(0.1, 0.12, cx, 0.38, cz, '#f4f4f0', { r2: 0.085, seg: 8 }); }
  return b.geo();
}
// החלק הנע: עגלה, ארבעה כבלים, תופסן. הקודקודים זזים כאן (כמה מאות, רק כשהמנוף זז)
function moverGeo() {
  const b = new MB();
  b.box(3.2, 0.5, 4.4, 0, GIRDER + 1.1, 0, '#6a7178', { lo: 0.7 }); b.box(1.5, 0.9, 2.2, 0, GIRDER + 1.75, 0, YELLOW);
  for (const z of [-0.8, 0.8]) b.cyl(0.36, 0.7, 0.9, GIRDER + 1.7, z, '#3a4046', { rx: Math.PI / 2 });
  for (const x of [-1.4, 1.4]) for (const z of [-1.7, 1.7]) b.cyl(0.18, 0.2, x, GIRDER + 0.86, z, '#22262b', { rx: Math.PI / 2, seg: 8 });
  b.mark('cable');
  for (const x of [-0.8, 0.8]) for (const z of [-1.2, 1.2]) b.box(0.05, 1, 0.05, x, 0.5, z, '#20242a', { lo: 1 });
  b.mark('spreader');
  b.box(0.7, 0.34, 5.6, 0, 0.3, 0, '#d8461f', { lo: 0.7 }); b.box(1.9, 0.5, 2.9, 0, 0.62, 0, '#3f464d', { lo: 0.75 });
  for (const z of [-2.86, 2.86]) { b.box(W, 0.3, 0.32, 0, 0.26, z, '#d8461f', { lo: 0.8 }); for (const x of [-1.06, 1.06]) { b.box(0.2, 0.36, 0.26, x, 0.12, z, '#f7d64a'); b.cyl(0.05, 0.18, x, -0.05, z, '#c4c9cc', { seg: 6 }); } }
  const g = b.geo(); g.userData.marks = b.marks; g.userData.base = g.attributes.position.array.slice();
  g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  return g;
}

// ---------- הסט ----------
let SET = null;
const missionId = (E) => { try { const a = E.api('missions').active(); return a ? a.id : null; } catch { return null; } };
function setOf(E) {
  if (SET) return SET;
  const R = E.api('render'), root = new THREE.Group();
  root.name = 'm16-port'; root.position.set(CX, REAL.groundY(E, CX, CZ), CZ);
  if (R && R.add) R.add(root);
  const S = SET = { E, root, y: root.position.y, built: 0, tx: 0, h: TOP - 0.6, sw: 0, vt: 0, at: 'stack', cols: [], t: 0, far: 0, cam: 0, solids: new Map(), scrape: 0 };
  S.fx = addFx({ frame: (dt) => setFrame(S, dt) });
  return S;
}
function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }
const BUILD = [
  (S) => { S.day = solidMat({ r: 0.62 }); S.lit = litMat(); S.box = shadowed(new THREE.Mesh(containerGeo(RED, { stamp: true, slit: true }), S.day)); S.box.userData.own = [S.day, S.lit]; S.root.add(S.box); },
  (S) => { S.rig = shadowed(new THREE.Mesh(rigGeo(), S.day)); S.root.add(S.rig); },
  (S) => { S.mover = shadowed(new THREE.Mesh(moverGeo(), S.day)); S.mover.frustumCulled = false; S.root.add(S.mover); },
  (S) => {
    // מדבקות העולם: האבן, המספרים על הרצפה, מסגרת הסימון, לוח השער. ועל המכולה: השם והמספר
    const D1 = new Decals(1024, 512, (g) => {
      g.save(); g.shadowColor = 'rgba(255,255,255,.35)'; g.shadowOffsetY = 3; txt(g, '7 · 3 · 11', 256, 74, 104, '#3b362c', 900, 'ltr'); g.restore();
      txt(g, 'מזח · שורה · תא', 256, 158, 40, '#4a4437', 700);
      txt(g, '7·3·11', 256, 330, 170, 'rgba(238,224,170,.72)', 900, 'ltr');
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + ((i * 37) % 60) / 100})`; g.beginPath(); g.ellipse((i * 97) % 512, 220 + ((i * 61) % 220), 3 + ((i * 13) % 16), 2 + (i % 5), i, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = '#ffe27a'; g.lineWidth = 16; g.setLineDash([46, 18]); g.strokeRect(540, 20, 200, 470); g.setLineDash([]);
      txt(g, 'הנח כאן', 640, 255, 44, '#ffe27a', 900);
      g.fillStyle = '#f4f4ef'; g.fillRect(780, 20, 224, 224); g.fillStyle = '#c8202a'; g.fillRect(780, 20, 224, 52); txt(g, 'שטח מצולם', 892, 47, 34, '#fff', 900); txt(g, 'נמל טורבו', 892, 120, 40, '#22303f', 900); txt(g, 'חניה אסורה', 892, 186, 36, '#22303f', 800);
    });
    D1.plane(0.96, 0.36, [0, 10, 512, 184], -7.0, 0.72, 4.38);
    D1.plane(3.4, 1.45, [0, 230, 512, 218], -7.3, 0.035, 6.3, { rx: -Math.PI / 2 });
    D1.plane(2.9, 6.6, [530, 10, 220, 490], DROP_X, 0.03, 0, { rx: -Math.PI / 2 });
    S.dec = D1.mesh(0); S.root.add(S.dec); S.decTex = D1;
    const D2 = new Decals(1024, 256, (g) => {
      megaLogo(g, 110, 128, 92, '#f6f2e8', '#7c1f18'); txt(g, 'MEGA MOTORS', 560, 96, 92, '#f6f2e8', 900, 'ltr'); txt(g, 'מגה־מוטורס', 560, 190, 74, '#f6f2e8', 800);
    });
    D2.plane(3.0, 0.75, [0, 0, 1024, 256], -W / 2 + 0.004, 1.95, -1.35, { ry: -Math.PI / 2 }); D2.plane(3.9, 0.97, [0, 0, 1024, 256], W / 2 - 0.004, 1.75, 0, { ry: Math.PI / 2 });
    S.boxDec = D2.mesh(0); S.box.add(S.boxDec);
  },
  (S) => {
    // האור: ראשי הפנסים, אלומות ובריכות. בלי אורות חיים
    const b = new MB();
    for (const x of [-6, 0, 6]) for (const z of [-2.2, 2.2]) { b.box(0.5, 0.05, 0.32, x, GIRDER - 0.49, z, '#fff3cf', { lo: 1 }); shaft(b, [x, GIRDER - 0.5, z], [x, 0.4, z * 1.3], 0.16, 2.6, '#ffe3a6', 0.035); }
    pool(b, DROP_X, 0.12, 0.4, 7.5, '#7d6a40'); pool(b, 5, 0.12, 0, 7, '#6b5a34'); pool(b, CONSOLE.x - CX, 0.13, CONSOLE.z - CZ + 0.8, 3.4, '#7a683e'); b.box(0.42, 0.03, 0.18, CONSOLE.x - CX + 0.48, 2.44, CONSOLE.z - CZ - 0.1, '#fff3cf', { lo: 1 });
    b.box(0.5, 0.02, 0.2, CONSOLE.x - CX, 1.1, CONSOLE.z - CZ - 0.05, '#3fd08a', { rx: 0.42, lo: 1 });
    S.glow = new THREE.Mesh(b.geo(), glowMat()); S.glow.userData.own = [S.glow.material]; S.root.add(S.glow);
  },
  (S) => {
    // השער: ביתן, מחסום מורם ומצלמה מסתובבת
    const E = S.E, b = new MB(), gx = 1379 - CX, gz = 2790.4 - CZ, gy = REAL.groundY(E, 1379, 2790.4) - S.y;
    b.box(2.6, 0.16, 2.2, gx, gy + 0.08, gz, '#8b9197'); b.box(2.3, 1.1, 1.9, gx, gy + 0.7, gz, '#e9ecee', { lo: 0.7 }); b.box(2.24, 1.0, 1.84, gx, gy + 1.74, gz, '#2b3f52', { lo: 0.8, hi: 1.3 }); b.box(2.8, 0.18, 2.4, gx, gy + 2.36, gz, '#d2452c', { lo: 0.8 });
    for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) b.box(0.1, 1.05, 0.1, gx + x, gy + 1.74, gz + z, '#e9ecee');
    b.box(0.4, 1.1, 0.4, gx + 2.6, gy + 0.55, gz + 1.7, '#f0ac1c'); for (let i = 0; i < 7; i++) b.box(0.12, 0.8, 0.1, gx + 2.6 + i * 0.09, gy + 1.4 + i * 0.79, gz + 1.7, i % 2 ? '#f4f4ef' : '#d2312a', { rz: -0.11, lo: 0.9 });
    b.cyl(0.07, 5, gx - 1.9, gy + 2.5, gz + 1.3, '#8a9096', { seg: 8 }); b.box(1.3, 1.3, 0.05, gx - 1.9, gy + 2.1, gz + 1.42, '#c9ced2');
    S.gate = shadowed(new THREE.Mesh(b.geo(), S.day)); S.root.add(S.gate);
    const c = new MB(); c.box(0.22, 0.2, 0.5, 0, 0, 0.12, '#e9ecee'); c.box(0.26, 0.03, 0.6, 0, 0.12, 0.16, '#c9ced2'); c.cyl(0.08, 0.06, 0, 0, 0.4, '#14181c', { rx: Math.PI / 2 }); c.ball(0.03, 0.07, 0.05, 0.38, '#ff3020', { lo: 3, hi: 3 });
    S.eye = new THREE.Mesh(c.geo(), S.day); S.eye.position.set(gx - 1.9, gy + 5.05, gz + 1.3); S.root.add(S.eye);
  },
];
function buildAll(S) { while (S.built < BUILD.length) BUILD[S.built++](S); applyCrane(S, true); }
function applyCrane(S, force) {
  if (!S.mover) return;
  const key = `${S.tx.toFixed(3)}|${S.h.toFixed(3)}|${S.sw.toFixed(3)}|${S.at}`;
  if (!force && key === S.key) return;
  S.key = key;
  const g = S.mover.geometry, P = g.attributes.position, A = P.array, B = g.userData.base, m = g.userData.marks, n = P.count, sy = S.h, top = GIRDER + 0.9;
  for (let i = 0; i < n; i++) {
    const k = i * 3;
    if (i < m.cable) A[k] = B[k] + S.tx;
    else if (i < m.spreader) { const u = B[k + 1]; A[k] = B[k] + S.tx + S.sw * (1 - u); A[k + 1] = lerp(sy + 0.8, top, u); } else { A[k] = B[k] + S.tx + S.sw; A[k + 1] = B[k + 1] + sy; }
  }
  P.needsUpdate = true;
  if (S.at === 'hook') { S.box.position.set(S.tx + S.sw, S.h - H, 0); S.box.rotation.z = -S.sw * 0.05; } else { S.box.position.set(S.at === 'stack' ? STACK_X : DROP_X, S.at === 'stack' ? 2 * H : 0, 0); S.box.rotation.z = 0; }
}
// ---------- אור הלילה ----------
const LAMPS = []; for (const x of [-6, 0, 6]) for (const z of [-2.2, 2.2]) LAMPS.push({ x, y: GIRDER - 0.5, z, c: [0.62, 0.52, 0.36], r: 9, wrap: 0.45 });
LAMPS.push({ x: CONSOLE.x - CX + 0.5, y: 2.6, z: CONSOLE.z - CZ + 0.6, c: [0.55, 0.47, 0.33], r: 4, wrap: 0.4 }, { x: -9, y: 7, z: 17, c: [0.34, 0.36, 0.42], r: 18, wrap: 0.5 }, { x: -16, y: 8, z: 0, c: [0.4, 0.4, 0.42], r: 16, wrap: 0.5 });
const INNER = [{ x: 0.1, y: 1.5, z: 2.7, c: [1.25, 1.12, 0.82], r: 2.4, wrap: 0.25 }];
const bakeBox = (S) => { const m = S.box.geometry.userData.marks; bake(S.box.geometry, LAMPS, S.box.position, { from: m.inner, to: 1e9, lights: INNER }); };
function setNight(S, on) {
  if (S.night === on) return; S.night = on; S.glow.visible = on; if (!on) fillPeople(S.E, 0);
  const gl = [{ x: 1379 - CX, y: 6.5, z: 2795 - CZ, c: [0.75, 0.66, 0.5], r: 9, wrap: 0.5 }];
  for (const [m, l] of [[S.rig, LAMPS], [S.mover, LAMPS], [S.gate, gl], [S.eye, gl]]) { m.material = on ? S.lit : S.day; if (on) bake(m.geometry, l, m === S.eye ? m.position : undefined); else unbake(m.geometry); }
  S.box.material = on ? S.lit : S.day; if (on) bakeBox(S); else unbake(S.box.geometry);
  tintStamp(S);
}
function tintStamp(S) {
  // המדבקות והחותמת: חומר בסיסי — מקבלות את אור המקום
  const n = S.night, a = n ? [0.78, 0.7, 0.58] : [0.92, 0.92, 0.92];
  if (S.boxDec) S.boxDec.material.color.setRGB(...a); if (S.dec) S.dec.material.color.setRGB(...(n ? [0.85, 0.78, 0.64] : a));
  if (S.stamp) { const k = S.stamp.k > 0 ? S.stamp.k : 0, f = n ? lerp(0.62, 1.05, k) : 0.95; S.stamp.m.color.setRGB(f, f * (n ? 0.9 : 1), f * (n ? 0.76 : 1)); }
}
function solidsFor(S) {
  const C = S.E.api('city');
  if (!C || !C.addSolid) return;
  const want = { legL: [-SPAN - 0.5, -SPAN + 0.5, -5.2, 5.2, 2.2], legR: [SPAN - 0.5, SPAN + 0.5, -5.2, 5.2, 2.2], stack: [STACK_X - 1.25, STACK_X + 1.25, -3.05, 3.05, 7.7], mid: [MID_X - 1.25, MID_X + 1.25, -3.05, 3.05, 2.6], cons: [CONSOLE.x - CX - 0.55, CONSOLE.x - CX + 0.55, CONSOLE.z - CZ - 0.3, CONSOLE.z - CZ + 0.25, 1.1], stone: [-7.6, -6.4, 3.95, 4.5, 1.2], booth: [1377.8 - CX, 1380.3 - CX, 2789.4 - CZ, 2791.4 - CZ, 2.4] };
  if (S.at === 'ground') want.drop = [DROP_X - 1.24, DROP_X + 1.24, -3.05, 3.05, 2.6];
  for (const [k, q] of S.solids) if (!want[k]) { C.removeSolid(q); S.solids.delete(k); }
  for (const [k, b] of Object.entries(want)) if (!S.solids.has(k)) { const q = C.addSolid({ minX: CX + b[0], maxX: CX + b[1], minZ: CZ + b[2], maxZ: CZ + b[3], y0: S.y, y1: S.y + b[4] }); if (q) S.solids.set(k, q); }
}
// הקופסאות שמסתירות מהשומר (שלנו — העיר לא מכירה אותן ב-raycast)
function hidBySet(S, a, b) {
  const bx = [[STACK_X, 0], [MID_X, 0]]; if (S.at === 'ground') bx.push([DROP_X, 0]);
  for (const [x, z] of bx) if (segBox(a, b, CX + x - W / 2, CX + x + W / 2, CZ + z - L / 2, CZ + z + L / 2)) return true;
  return false;
}
export function segBox(a, b, x0, x1, z0, z1) {
  let t0 = 0, t1 = 1; const dx = b.x - a.x, dz = b.z - a.z;
  for (const [p, d, lo, hi] of [[a.x, dx, x0, x1], [a.z, dz, z0, z1]]) {
    if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
    let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
  }
  return true;
}
export function cityBlocks(E, a, b) {
  try { const C = E.api('city'), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); if (l < 0.5) return false; const r = C.raycast(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.3); return !!(r && r.distance < l - 0.4); } catch { return false; }
}
function setFrame(S, dt) {
  S.t += dt;
  if (S.built < BUILD.length) { BUILD[S.built++](S); if (S.built === BUILD.length) { applyCrane(S, true); solidsFor(S); } return; }
  applyCrane(S);
  const vis = (S.nightT = (S.nightT || 0) - dt) <= 0;
  if (vis) { S.nightT = 1; let tod = 21; try { tod = S.E.api('core').time().tod; } catch { /* */ } setNight(S, tod > 17.8 || tod < 6.2); }
  if (S.night) { if (S.at === 'hook' && (S.bakeT = (S.bakeT || 0) - dt) <= 0) { S.bakeT = 0.25; bakeBox(S); } let k = 0; try { const p = S.E.pos(), d = Math.min(D(p, { x: CX, z: CZ + 3 }) / 1.3, D(p, { x: 1392, z: 2790 }) + 4); k = p.vid || missionId(S.E) !== 'm16' ? 0 : clamp(1.35 - d / 34, 0.55, 1); } catch { /* */ } fillPeople(S.E, k); }
  // המצלמה בשער מסתובבת לאט; הפנס של השומר
  S.eye.rotation.y = Math.PI * 0.5 + Math.sin(S.t * 0.45) * 0.9;
  S.eye.rotation.x = 0;
  if (S.guard) guardFrame(S, dt);
  if (S.helmet) helmetFrame(S);
  // ניקוי: המשימה לא פעילה והשחקן רחוק (או עברו 8 דקות)
  if ((S.chk = (S.chk || 0) + dt) > 1) {
    S.chk = 0;
    if (missionId(S.E) === 'm16') S.far = 0;
    else {
      S.far += 1;
      if (S.guard) endGuard(S);
      let d = 1e9; try { d = D(S.E.pos(), { x: CX, z: CZ }); } catch { /* */ }
      const N = REAL.npcOf(S.E); if (N && S.yaakov && N.get('yaakov') && (d > 60 || S.far > 40)) { N.despawn('yaakov'); S.yaakov = null; }
      if (d > 260 || S.far > 480) disposeSet();
    }
  }
}
function disposeSet() {
  const S = SET; if (!S) return; SET = null;
  removeFx(S.fx); endGuard(S); wearHelmet(S, false); fillPeople(S.E, 0);
  const C = S.E.api('city'); for (const q of S.solids.values()) if (C && C.removeSolid) C.removeSolid(q);
  const N = REAL.npcOf(S.E); if (N && S.yaakov) N.despawn('yaakov');
  S.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const q of o.userData.own || []) q.dispose(); });
  const R = S.E.api('render'); if (R && R.remove) R.remove(S.root); S.root.removeFromParent();
}
// מצב ההתחלה של כל שלב: איפה המכולה
function ensureSet(E, at) {
  const S = setOf(E);
  if (S.box == null || S.built < BUILD.length) buildAll(S);
  if (at) { S.at = at; S.tx = at === 'ground' ? DROP_X : 0; S.h = TOP - 0.6; S.sw = 0; }
  applyCrane(S, true); solidsFor(S); if (S.night) bakeBox(S);
  return S;
}

// ---------- הקסדה: על עצם הראש של יוסף ----------
function headBone(E) {
  let R = null, y = null; try { R = E.api('render').scene(); y = R && R.getObjectByName('yosef-root'); } catch { return null; }
  let h = null; if (y) y.traverse((o) => { if (!h && o.isBone && o.name === 'head') h = o; });
  return h;
}
function helmetMesh() {
  const b = new MB(), c = '#f7f3e6';
  const dome = new THREE.SphereGeometry(0.114, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.52); dome.scale(1, 0.98, 1.16); b.put(dome, 0, 0, 0, c, { lo: 0.86, hi: 1.08 });
  b.cyl(0.133, 0.012, 0, -0.004, -0.012, c, { seg: 20, lo: 0.8 }); b.box(0.15, 0.012, 0.07, 0, -0.008, -0.148, c, { rx: 0.18, lo: 0.8 });
  for (const x of [-0.045, 0, 0.045]) b.box(0.014, 0.014, 0.15, x, 0.108 - Math.abs(x) * 0.32, 0, mulHex(c, 0.94), { lo: 0.9 });
  b.box(0.05, 0.036, 0.008, 0, 0.05, -0.119, '#2264c0', { rx: -0.42, lo: 1 });
  const g = b.geo(), m = new THREE.Mesh(g, solidMat({ r: 0.4 })); m.material.emissive.setRGB(0.16, 0.155, 0.14); m.castShadow = true; m.name = 'm16-helmet';
  return m;
}
function wearHelmet(S, on) {
  if (on) {
    if (S.worn) return;
    const h = headBone(S.E); S.worn = helmetMesh(); S.wornOn = h;
    if (h) { h.updateWorldMatrix(true, false); h.add(S.worn); S.worn.position.set(0, HEAD_UP, 0.004); }
  } else if (S.worn) { S.worn.removeFromParent(); S.worn.geometry.dispose(); S.worn.material.dispose(); S.worn = null; }
}
const HEAD_UP = 0.128;
// הקסדה ביד של יעקב לפני המסירה
function helmetFrame(S) {
  const N = REAL.npcOf(S.E), g = N && N.get('yaakov'); if (!g) return;
  const h = g.heading, o = S.helmet, k = S.helmetK || 0;
  o.position.set(g.x + fwdX(h) * lerp(0.34, 0.6, k) + Math.cos(h) * 0.1 - S.root.position.x, (g.y || S.y) + lerp(1.02, 1.2, k) - S.root.position.y, g.z + fwdZ(h) * lerp(0.34, 0.6, k) + Math.sin(h) * 0.1 - S.root.position.z);
  o.rotation.y = -h;
}

// ---------- השומר והפנס ----------
const GUARD_LOOK = { height: 1.84, age: 46, build: { width: 1.14, belly: 0.35, shoulders: 1.08 }, skin: '#b9845e', hair: { style: 'short', color: '#241d18' }, beard: { style: 'stubble', color: '#241d18' }, outfit: { top: 'vest', shirt: '#28384f', main: '#1c2430', trousers: '#1a202a', trim: '#d9dde0', shoes: '#101010' }, accessories: ['police_cap', 'radio'], anim: { posture: 0.1, energy: 0.4, gesture: 'calm' } };
function beamMesh() {
  const b = new MB();
  shaft(b, [0, 1.12, -0.5], [0, 0.35, -13], 0.05, 1.9, '#fff0c0', 0.1); shaft(b, [0, 1.12, -0.5], [0, 0.6, -8], 0.03, 0.7, '#fff6da', 0.14);
  // כתם האור על הקרקע (אליפסה ארוכה)
  const p = new MB(); pool(p, 0, 0, 0, 1, '#a8976a'); const q = p.geo(); q.scale(2.3, 1, 5.2); q.translate(0, 0.1, -8.2); b.list.push(q);
  b.ball(0.07, 0, 1.12, -0.5, '#fffbe8', { lo: 1, hi: 1 });
  const m = new THREE.Mesh(b.geo(), glowMat()); m.userData.own = [m.material];
  return m;
}
function startGuard(S, pts, speed) {
  const N = REAL.npcOf(S.E); endGuard(S);
  const a = pts[0];
  S.guard = { pts, x: a.x, z: a.z, h: headingOf(pts[1].x - a.x, pts[1].z - a.z), sweep: 0, t: 0, seen: 0 };
  if (N) { N.spawn('m16_guard', { x: a.x, z: a.z, heading: S.guard.h, look: GUARD_LOOK }); S.guard.path = npcPath(S.E, 'm16_guard', pts.slice(1), { speed }); }
  S.guard.beam = beamMesh(); S.root.add(S.guard.beam);
}
function guardFrame(S, dt) {
  const G = S.guard; G.t += dt;
  const N = REAL.npcOf(S.E), g = N && N.get('m16_guard'); if (g) { G.x = g.x; G.z = g.z; G.h = g.heading; G.y = g.y; }
  G.sweep = (G.aim != null ? wrap(G.aim - G.h) : Math.sin(G.t * 1.15) * 0.42) * Math.min(1, dt * 3) + (G.sweep || 0) * (1 - Math.min(1, dt * 3));
  G.beam.position.set(G.x - S.root.position.x, (G.y || S.y) - S.root.position.y, G.z - S.root.position.z);
  G.beam.rotation.y = -(G.h + G.sweep);
  if (g) { const h = G.h + G.sweep; N.lookAt('m16_guard', G.x + fwdX(h) * 8, (G.y || S.y) + 1.1, G.z + fwdZ(h) * 8); }
}
function endGuard(S) {
  const G = S.guard; if (!G) return; S.guard = null;
  G.beam.removeFromParent(); G.beam.geometry.dispose(); G.beam.material.dispose();
  const N = REAL.npcOf(S.E); if (N) N.despawn('m16_guard');
}
function guardSees(S, p) {
  const G = S.guard; if (!G) return false;
  const dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz);
  if (d > 16) return false;
  if (d > 1.6 && Math.abs(wrap(headingOf(dx, dz) - G.h - G.sweep)) > 0.3) return false;
  const a = { x: G.x, y: S.y + 1.6, z: G.z }, b = { x: p.x, y: S.y + 1.2, z: p.z };
  return !hidBySet(S, a, b) && !cityBlocks(S.E, a, b);
}

// ---------- יעקב ----------
function yaakov(S, pose) {
  const N = REAL.npcOf(S.E); if (!N) return null;
  const g = N.get('yaakov');
  if (!g || (pose && Math.hypot(g.x - pose.x, g.z - pose.z) > (pose.keep ?? 40))) N.spawn('yaakov', { x: pose.x, z: pose.z, heading: pose.h || 0 });
  S.yaakov = 'yaakov';
  return N;
}
const lookYosef = (E, id) => { const N = REAL.npcOf(E), p = E.pos(); if (N) N.lookAt(id, p.x, (p.y || 0) + 1.6, p.z); };
function turnTo(E, id, x, z) { const N = REAL.npcOf(E), g = N && N.get(id); if (!g) return; const h = headingOf(x - g.x, z - g.z), q = { x: g.x, z: g.z, heading: h, state: 'stand' }; N.follow(id, () => q); }
// מוביל: הולך במסלול ומחכה כשיוסף נשאר מאחור
function leader(S, pts, o = {}) {
  const P = npcPath(S.E, 'yaakov', pts, { speed: o.speed || 2.1, face: o.face });
  return P && {
    done: P.done, pos: P.pos, stop: P.stop,
    tick() {
      const N = REAL.npcOf(S.E), q = P.pos(), d = D(S.E.pos(), q);
      if (this.wait ? d < 4.5 : d < 9) { if (this.wait) N.wave('yaakov', false); this.wait = false; } else if (!this.wait && !P.done()) { this.wait = true; N.wave('yaakov', true); lookYosef(S.E, 'yaakov'); }
      P.speed(this.wait ? 0 : d < 3 ? (o.speed || 2.1) * 1.12 : o.speed || 2.1);
      if (!this.wait) N.lookAt('yaakov', null);
    },
  };
}
const FPRESS = (s) => `${KEY()} — ${s}`;
function hint(E, text) { E.notify(text, { ms: 3200, now: true }); }
const skipOnly = () => false;

// ---------- s2: פוגשים את יעקב, הקסדה ----------
const MEET = { x: 1394, z: 2788.6 };
const port_meet = {
  wantsInteract: () => true,
  enter(M, s, st, E) { const S = st.S = ensureSet(E, 'stack'); yaakov(S, { x: MEET.x, z: MEET.z, h: Math.PI / 2 }); st.phase = 'go'; },
  tick(M, s, st, E, dt) {
    const S = st.S, p = E.pos(), N = REAL.npcOf(E);
    if (st.phase === 'go') {
      if (N && !N.get('yaakov')) yaakov(S, { x: MEET.x, z: MEET.z, h: Math.PI / 2 });
      const d = D(p, MEET);
      if (d < 26 && !st.wv) { st.wv = 1; N && N.wave('yaakov', true); }
      if (d < 26) lookYosef(E, 'yaakov');
      // הוא יוצא מהצל ובא לקראת יוסף
      if (d < 14 && !st.walk) { st.walk = npcPath(E, 'yaakov', [{ x: lerp(MEET.x, p.x, 0.55), z: lerp(MEET.z, p.z, 0.55) }], { speed: 1.5 }); N && N.wave('yaakov', false); }
      const g = N && N.get('yaakov');
      if (d < 3 || (g && D(p, g) < 2.3)) port_meet.begin(M, s, st, E);
      return null;
    }
    return st.seq.tick(dt) ? 'done' : null;
  },
  begin(M, s, st, E) {
    const S = st.S, N = REAL.npcOf(E), p = E.pos(), g = (N && N.get('yaakov')) || MEET;
    st.phase = 'talk'; lockPlayer(E, true); E.stepChanged(M);
    if (st.walk) st.walk.stop();
    // עומדים מולו, במרחק של יד
    const h = headingOf(g.x - p.x, g.z - p.z), y = REAL.groundY(E, g.x, g.z), P = { x: g.x - fwdX(h) * 1.25, z: g.z - fwdZ(h) * 1.25 };
    E.api('player').teleport(P.x, P.z, h); turnTo(E, 'yaakov', P.x, P.z);
    const mx = (P.x + g.x) / 2, mz = (P.z + g.z) / 2, rx = Math.cos(h), rz = Math.sin(h);
    S.helmet = helmetMesh(); S.root.add(S.helmet); S.helmetK = 0;
    const two = (side, d, up, fov, lift = 1.35) => ({ x: mx + rx * side * d, y: y + up, z: mz + rz * side * d, lx: mx, ly: y + lift, lz: mz, fov });
    const face = (who, o, dist, sd) => { const dx = o.x - who.x, dz = o.z - who.z, l = Math.hypot(dx, dz) || 1; return { x: who.x + (dx / l) * dist - (dz / l) * sd, y: y + 1.62, z: who.z + (dz / l) * dist + (dx / l) * sd, lx: who.x, ly: y + 1.52, lz: who.z, fov: 36 }; };
    const hat = () => { if (S.helmet) { S.helmet.removeFromParent(); S.helmet.geometry.dispose(); S.helmet.material.dispose(); S.helmet = null; } };
    const ln = (id) => linesOf(s, id);
    st.clean = () => { hat(); N && (N.talk('yaakov', false), N.follow('yaakov', null)); REAL.setPose(E, null); };
    st.seq = createSeq(E, M, [
      { lines: ln('m16.03'), start: () => N && N.talk('yaakov', true), cam: (c) => c.go(two(-1, 2.9, 1.5, 48), two(-1, 2.3, 1.5, 42), 5), tick: (dt, t) => { S.helmetK = smooth((t - 0.4) / 0.7); if (t > 1.1 && !st.took) { st.took = 1; REAL.setPose(E, 'give'); } if (t > 2 && !st.wore) { st.wore = 1; hat(); wearHelmet(S, true); REAL.setPose(E, null); sfx(E, 'click', 0.8); REAL.act(M, s, E, 'wear', { kind: 'helmet' }); } }, end: () => { if (!st.wore) { st.wore = 1; hat(); wearHelmet(S, true); REAL.setPose(E, null); REAL.act(M, s, E, 'wear', { kind: 'helmet' }); } N && N.talk('yaakov', false); } },
      { lines: ln('m16.04'), min: 1.2, cam: (c) => c.go(face(P, g, 1.35, 0.5), face(P, g, 1.15, 0.42), 4) },
      { lines: ln('m16.05'), min: 1.4, start: () => N && (N.talk('yaakov', true), N.gesture('yaakov', 'thanks', 1.6)), cam: (c) => c.go(face(g, P, 1.4, -0.5), face(g, P, 1.2, -0.42), 4), end: () => N && N.talk('yaakov', false) },
    ]);
  },
  interact: skipOnly,
  target(M, s, st, E) { if (st.phase !== 'go') return null; const N = REAL.npcOf(E), g = N && N.get('yaakov'); return { x: g ? g.x : MEET.x, z: g ? g.z : MEET.z, radius: 2, label: 'יעקב' }; },
  objective: (M, s, st) => (st.phase === 'go' ? s.objective : 'הקשב ליעקב'),
  exit(M, s, st, E) { if (st.seq) { st.seq.stop(); lockPlayer(E, false); } if (st.clean) st.clean(); if (st.walk) st.walk.stop(); const N = REAL.npcOf(E); if (N) N.wave('yaakov', false); if (missionId(E) === 'm16') wearHelmet(st.S, true); },
};

// ---------- s3: בצל המכולות, השומר עם הפנס ----------
const COR = 1353.2; // המעבר בין הטורים
const ROUTE_A = [{ x: 1386, z: 2788.8 }, { x: COR, z: 2786.5 }, { x: COR, z: 2763 }];
const NOOK = { x: 1344.6, z: 2753.7 }, NOOK_Y = { x: 1343.4, z: 2752.5 };
const ROUTE_B = [{ x: 1334.6, z: 2753.7 }, { x: 1328.5, z: 2738 }, { x: STAND.x + 2.2, z: STAND.z + 0.4 }];
const PATROL_A = [{ x: 1368, z: 2736.7 }, { x: COR, z: 2736.7 }, { x: COR, z: 2782 }, { x: 1378, z: 2784 }];
const inNook = (p) => p.x < 1350.6 && p.x > 1335.4 && p.z > 2751 && p.z < 2756.4;
const port_sneak = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const S = st.S = ensureSet(E, 'stack'); wearHelmet(S, true);
    const p = E.pos(); yaakov(S, { x: p.x + 1.4, z: p.z - 0.6, h: -Math.PI / 2, keep: 30 });
    st.phase = 'walk'; st.lead = leader(S, ROUTE_A);
  },
  tick(M, s, st, E, dt) {
    const S = st.S, p = E.pos(), N = REAL.npcOf(E);
    if (N && !N.get('yaakov')) { const at = st.phase === 'walk' ? { x: p.x + 1, z: p.z } : st.phase === 'on' ? { x: p.x + 1, z: p.z } : NOOK; N.spawn('yaakov', { x: at.x, z: at.z, heading: 0 }); st.lead = leader(S, st.phase === 'walk' ? ROUTE_A.filter((q) => q.x < p.x - 2 || q.z < p.z - 4).slice(-3) : st.phase === 'on' ? ROUTE_B : [NOOK]); }
    if (st.lead) st.lead.tick();
    if (st.phase === 'walk') {
      if (p.x < COR + 9 && p.z < 2784 && p.z > 2752 && D(p, { x: COR, z: 2763 }) < 13 && st.lead && D(st.lead.pos(), { x: COR, z: 2763 }) < 4) port_sneak.hide(M, s, st, E);
      return null;
    }
    if (st.phase === 'hide') {
      st.ht += dt;
      const G = S.guard, safe = inNook(p);
      if (safe && !st.safe) { st.safe = true; REAL.setPose(E, 'look'); REAL.setPose(E, null); E.stepChanged(M); }
      if (!safe) st.safe = false;
      if (!G) { port_sneak.hide(M, s, st, E, true); return null; }
      if (!st.cam && guardSees(S, p) && (G.seen += dt) > 0.45) { port_sneak.caught(M, s, st, E); return null; }
      // מול הפתח הוא עוצר לרגע, והאלומה מחליקה על הקיר ממול
      if (G.z > 2741 && safe && !st.cam) { st.cam = createCam(E); lockPlayer(E, true); const y = S.y; faceTo(E, COR, 2753.7); st.cam.go({ x: 1339.6, y: y + 2.1, z: 2752.6, lx: 1351, ly: y + 1.25, lz: 2754.2, fov: 46 }, { x: 1340.6, y: y + 1.9, z: 2752.6, lx: 1352, ly: y + 1.2, lz: 2754.2, fov: 40 }, 9); }
      if (G.z > 2751 && !G.stop) { G.stop = 1; G.st = 2.2; G.path && G.path.speed(0); G.aim = Math.PI + 0.5; sfx(E, 'step', 0.5); }
      if (G.stop === 1 && (G.st -= dt) < 0) { G.stop = 2; G.aim = null; G.path && G.path.speed(1.55); }
      if (st.cam) st.cam.tick(dt);
      if (G.z > 2765) { if (st.cam) { st.cam.end(); st.cam = null; lockPlayer(E, false); } st.phase = 'on'; st.lead = leader(S, ROUTE_B, { face: headingOf(CONSOLE.x - ROUTE_B[2].x, CONSOLE.z - ROUTE_B[2].z) }); if (N) { N.point('yaakov', true); st.pt = 2.2; } REAL.act(M, s, E, 'hide', { kind: 'guard' }); E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'on') {
      if (st.pt > 0 && (st.pt -= dt) <= 0 && N) N.point('yaakov', false);
      if (S.guard && S.guard.path && S.guard.path.done()) endGuard(S);
      return D(p, ROUTE_B[2]) < 4.2 ? 'done' : null;
    }
    return null;
  },
  save: (st) => ({ ph: st.phase }),
  restore(M, s, st, E, d) {
    if (d && d.ph === 'hide') port_sneak.hide(M, s, st, E, true);
    else if (d && d.ph === 'on') { st.phase = 'on'; st.lead = leader(st.S, ROUTE_B); }
  },
  hide(M, s, st, E, again) {
    const S = st.S; st.phase = 'hide'; st.ht = 0; st.safe = false;
    startGuard(S, PATROL_A, 1.55);
    st.lead = leader(S, [{ x: COR, z: 2755.4 }, NOOK_Y], { speed: 2.6, face: Math.PI / 2 });
    if (!again && !st.said) { st.said = true; const N = REAL.npcOf(E); N && N.talk('yaakov', true); E.say(M, { kind: 'scene', lines: linesOf(s, 'm16.14') }, () => N && N.talk('yaakov', false)); }
    E.stepChanged(M);
  },
  caught(M, s, st, E) {
    // לא נכשלים: יעקב מושך חזרה לצל, והשומר מתחיל את הסיבוב מחדש
    const U = E.api('ui'); U.fade(true, 200); E.api('player').teleport(COR, 2768, 0); endGuard(st.S);
    const N = REAL.npcOf(E); if (N) N.spawn('yaakov', { x: COR + 0.8, z: 2764, heading: 0 });
    U.fade(false, 500); hint(E, 'האלומה תפסה אותך. שוב: היכנס למעבר שמשמאל לפני שהוא מגיע');
    st.resets = (st.resets || 0) + 1; port_sneak.hide(M, s, st, E, true);
  },
  interact: skipOnly,
  target(M, s, st, E) {
    const p = E.pos();
    if (st.phase === 'hide') return st.safe ? null : { x: NOOK.x + 1.5, z: NOOK.z, radius: 2, label: 'מחבוא' };
    if (st.phase === 'on') return { ...ROUTE_B[2], radius: 3, label: 'עמדת המנוף' };
    const q = st.lead ? st.lead.pos() : ROUTE_A[2]; return D(p, q) < 1.2 ? { x: COR, z: 2763, radius: 3, label: 'יעקב' } : { x: q.x, z: q.z, radius: 2, label: 'יעקב' };
  },
  objective: (M, s, st) => (st.phase === 'hide' ? (st.safe ? 'חכה בשקט עד שהשומר עובר' : 'היכנס בין המכולות, משמאל') : st.phase === 'on' ? 'לך עם יעקב אל המנוף' : s.objective),
  exit(M, s, st, E) { if (st.cam) { st.cam.end(); st.cam = null; lockPlayer(E, false); } if (st.lead && st.lead.stop) st.lead.stop(); endGuard(st.S); const N = REAL.npcOf(E); if (N) { N.wave('yaakov', false); N.point('yaakov', false); N.lookAt('yaakov', null); } },
};

// ---------- s3b: המנוף ----------
const under = (S, x, half) => { let top = 0; const ov = (cx) => Math.abs(x - cx) < W / 2 + half; if (ov(STACK_X)) top = S.at === 'stack' ? 3 * H : 2 * H; if (ov(MID_X)) top = Math.max(top, H); return top; };
const port_crane = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const S = st.S = ensureSet(E, 'stack'); wearHelmet(S, true); st.phase = 'go'; st.vh = 0; st.vs = 0; st.k = 0;
    const N = yaakov(S, { x: ROUTE_B[2].x, z: ROUTE_B[2].z, h: Math.PI, keep: 60 }); if (N) N.follow('yaakov', null);
  },
  tick(M, s, st, E, dt) {
    const S = st.S, p = E.pos(), N = REAL.npcOf(E);
    if (st.phase === 'go') {
      if (N && !st.ptd) { st.ptd = 1; turnTo(E, 'yaakov', CX + STACK_X, CZ); N.lookAt('yaakov', CX + STACK_X, S.y + 7, CZ); N.point('yaakov', true); }
      return null;
    }
    if (st.phase === 'mini:show') return st.seq.tick(dt) ? (port_crane.run(M, s, st, E), null) : null;
    if (st.phase === 'mini:crane') { port_crane.drive(M, s, st, E, dt); st.cam.tick(dt); return null; }
    if (st.phase === 'down') { S.h = Math.min(TOP - 0.6, S.h + dt * 1.6); st.dt = (st.dt || 0) + dt; st.cam.tick(dt); return st.dt > 2 ? 'done' : null; }
    return null;
  },
  interact(M, s, st, E) {
    const S = st.S;
    if (st.phase === 'go') {
      if (D(E.pos(), STAND) > 2.2) return false;
      E.api('player').teleport(STAND.x, STAND.z, 0); lockPlayer(E, true); REAL.setPose(E, 'work');
      const N = REAL.npcOf(E); if (N) { N.point('yaakov', false); N.lookAt('yaakov', null); }
      st.phase = 'mini:show'; st.cam = createCam(E); sfx(E, 'airBrake', 0.5);
      const y = S.y, look = { x: CX + STACK_X, y: y + 6.6, z: CZ + 1 };
      // המטרה: קודם המכולה שלמעלה, אחר כך הסימון והאבן, ואז אחורה אל העמדה
      st.seq = createSeq(E, M, [
        { min: 2.3, cam: (c) => c.go({ x: CX + 0.5, y: y + 5.2, z: CZ + 8.6, lx: look.x, ly: look.y, lz: look.z, fov: 46 }, { x: CX + 1.4, y: y + 6.6, z: CZ + 7.6, lx: look.x, ly: look.y, lz: look.z, fov: 40 }, 2.4) },
        { min: 2.5, cam: (c) => c.go({ x: CX - 5.6, y: y + 2.7, z: CZ + 9.4, lx: CX - 6.6, ly: y + 0.7, lz: CZ + 3.6, fov: 48 }, { x: CX - 5.2, y: y + 2.3, z: CZ + 8.4, lx: CX - 6.2, ly: y + 0.6, lz: CZ + 3, fov: 44 }, 2.5) },
      ], { cam: st.cam, keepCam: true });
      E.stepChanged(M);
      return true;
    }
    if (st.phase === 'mini:show') { st.seq.stop(); port_crane.run(M, s, st, E); return true; }
    if (st.phase !== 'mini:crane') return false;
    if (S.at === 'stack' && st.can === 'lock') { S.at = 'hook'; st.vs += 0; sfx(E, 'clank', 1); REAL.act(M, s, E, 'lift', { kind: 'container' }); solidsFor(S); E.stepChanged(M); return true; }
    if (S.at === 'hook' && st.can === 'release') { port_crane.landed(M, s, st, E); return true; }
    sfx(E, 'click', 0.5); hint(E, st.tip || 'עוד לא במקום');
    return true;
  },
  save: (st) => ({ at: st.S.at, x: +st.S.tx.toFixed(2), h: +st.S.h.toFixed(2) }),
  restore(M, s, st, E, d) { const S = st.S; if (!d || !d.at) return; S.at = d.at; S.tx = d.x; S.h = d.h; solidsFor(S); applyCrane(S, true); if (d.at === 'ground') { st.phase = 'down'; st.cam = createCam(E); st.dt = 0; } },
  run(M, s, st, E) {
    const S = st.S; st.phase = 'mini:crane'; st.f = { x: CX + 0.2, y: S.y + 5 };
    st.cam.track(() => {
      const f = st.f, y = S.y;
      return { x: CX + (f.x - CX) * 0.42, y: y + 5.4 + (f.y - y - 5) * 0.12, z: CZ + 17.8, lx: CX + (f.x - CX) * 0.6, ly: lerp(y + 4.0, f.y, 0.38), lz: CZ, fov: 57 };
    });
    E.stepChanged(M);
  },
  drive(M, s, st, E, dt) {
    const S = st.S, calm = st.k > 0.75 ? 0.35 : 1;
    if (st.k > 0.75) { if (!st.warn) { st.warn = true; sfx(E, 'brake', 0.35); const N = REAL.npcOf(E); if (N) N.wave('yaakov', true); st.warnT = 2.4; } } else if (st.k < 0.3) st.warn = false;
    if (st.warnT > 0 && (st.warnT -= dt) <= 0) { const N = REAL.npcOf(E); if (N) N.wave('yaakov', false); }
    const ax = (keyDown(E, 'right') ? 1 : 0) - (keyDown(E, 'left') ? 1 : 0), ay = (keyDown(E, 'up') ? 1 : 0) - (keyDown(E, 'down') ? 1 : 0);
    // העגלה: תאוצה מוגבלת; קרוב ליעד — איטית יותר, כדי שיהיה קל לדייק
    const goal = S.at === 'stack' ? STACK_X : DROP_X, near = Math.abs(S.tx - goal) < 1 ? 0.55 : 1;
    const want = ax * 2.3 * calm * near, dv = clamp(want - S.vt, -2.2 * dt, 2.2 * dt), acc = dv / dt;
    let v = S.vt + dv, nx = clamp(S.tx + v * dt, -SPAN + 1.6, SPAN - 1.6);
    // לא נכנסים בתוך מכולה: נעצרים ונשמעת נקישה
    const bottom = S.at === 'hook' ? S.h - H : S.h, half = S.at === 'hook' ? W / 2 : 0.9;
    const lim = under(S, nx, half - 0.06);
    if (bottom < lim - 0.02 && !(S.at === 'stack' && Math.abs(nx - STACK_X) < 0.02)) { if (Math.abs(v) > 0.4) { st.vs += Math.sign(v) * 0.5; sfx(E, 'clank', 0.5); } nx = S.tx; v = 0; }
    S.vt = nx === S.tx && Math.abs(nx) > SPAN - 1.7 ? 0 : v; S.tx = nx;
    // הכבל
    st.vh += clamp(ay * 1.9 * (S.at === 'hook' ? 0.85 : 1) - st.vh, -4 * dt, 4 * dt);
    const floor = under(S, S.tx + S.sw, half - 0.12) + (S.at === 'hook' ? H : 0) + 0.02;
    let nh = clamp(S.h + st.vh * dt, 0.3, TOP);
    if (nh < floor) { if (st.vh < -0.5) sfx(E, 'clank', 0.6); nh = Math.max(floor, S.h > floor ? floor : S.h); st.vh = 0; }
    S.h = nh;
    // נדנוד: מטוטלת לפי אורך הכבל
    const len = Math.max(2.2, GIRDER + 0.9 - S.h), w2 = 9.8 / len, load = S.at === 'hook' ? 1 : 0.45, rest = S.at !== 'hook' ? 1.6 : 0.62;
    st.vs += (-w2 * S.sw - rest * st.vs - acc * load) * dt; S.sw = clamp(S.sw + st.vs * dt, -1.6, 1.6);
    if ((S.at === 'hook' ? S.h - H : S.h) <= floor - (S.at === 'hook' ? H : 0) + 0.05) { S.sw *= 1 - Math.min(1, dt * 5); st.vs *= 1 - Math.min(1, dt * 5); }
    const amp = Math.sqrt(S.sw * S.sw + (st.vs * st.vs) / w2); st.k += (clamp(amp / 0.95) - st.k) * Math.min(1, dt * 5);
    // מה עושים עכשיו
    const x = S.tx + S.sw; let can = null, tip;
    if (S.at === 'stack') {
      const dx = STACK_X - S.tx;
      if (Math.abs(dx) > 0.4) tip = dx > 0 ? 'D — עוד ימינה, אל המכולה האדומה' : 'A — עוד שמאלה, אל המכולה האדומה';
      else if (S.h > 3 * H + 0.12) tip = 'S — הורד את התופסן'; else if (st.k > 0.4) tip = 'חכה רגע, שיירגע'; else { can = 'lock'; tip = FPRESS('נעל את המכולה'); }
    } else {
      const dx = DROP_X - S.tx, low = S.h - H;
      if (Math.abs(dx) > 0.45) tip = low < 2 * H + 0.15 && S.tx > STACK_X - 2.4 ? 'W — הרם מעל הערמה' : dx < 0 ? (low < H + 0.15 && S.tx < MID_X + 2.6 && S.tx > MID_X - 2.4 ? 'W — הרם מעל המכולה הכחולה' : 'A — הזז שמאלה, אל הסימון הצהוב') : 'D — עוד קצת ימינה';
      else if (low > 0.1) tip = 'S — הורד לאט אל הסימון'; else { can = 'release'; tip = FPRESS('שחרר את המכולה'); }
    }
    if (Math.abs(S.h - 3 * H) < 0.2 && can === 'lock') { S.tx += (STACK_X - S.tx) * Math.min(1, dt * 4); }
    if (can !== st.can || tip !== st.tip) { st.can = can; st.tip = tip; E.stepChanged(M); }
    showMeter('m16', { k: st.k, label: 'נדנוד', hint: st.k > 0.75 ? 'לאט! המכולה מתנדנדת' : st.k > 0.4 ? 'עזוב רגע את הידית' : 'יציב' });
    st.f.x += (CX + x - st.f.x) * Math.min(1, dt * 2.5); st.f.y += (S.y + S.h - 1 - st.f.y) * Math.min(1, dt * 2.5);
    // המנוע נשמע כשזזים
    if ((Math.abs(S.vt) > 0.3 || Math.abs(st.vh) > 0.3) && (st.sT = (st.sT || 0) - dt) <= 0) { st.sT = 1.1; sfx(E, 'motor', 0.25); }
  },
  landed(M, s, st, E) {
    const S = st.S; S.at = 'ground'; S.sw = 0; st.vs = 0; S.tx = DROP_X; S.h = H + 0.05; st.phase = 'down'; st.dt = 0; showMeter('m16', null);
    if (st.seq) st.seq.stop(); st.cam = st.cam || createCam(E);
    sfx(E, 'land', 0.9); sfx(E, 'clank', 0.8); solidsFor(S); applyCrane(S, true); if (S.night) bakeBox(S); REAL.act(M, s, E, 'lower', { kind: 'container' });
    const y = S.y; st.cam.go({ x: CX - 11.5, y: y + 2.6, z: CZ + 9.5, lx: CX + DROP_X - 1, ly: y + 1.2, lz: CZ + 1.6, fov: 50 }, { x: CX - 10.4, y: y + 2, z: CZ + 8.2, lx: CX + DROP_X - 1, ly: y + 1.1, lz: CZ + 2, fov: 46 }, 2.2);
    E.stepChanged(M);
  },
  manual(M, s, st, E, name) { if (name !== 'solve' || !/^mini/.test(st.phase || '')) return false; port_crane.landed(M, s, st, E); return true; },
  target: (M, s, st, E) => (st.phase === 'go' && D(E.pos(), STAND) > 2 ? { x: STAND.x, z: STAND.z, radius: 1.4, label: 'עמדת המנוף' } : null),
  objective: (M, s, st, E) => (st.phase === 'go' ? (D(E.pos(), STAND) > 2 ? s.objective : FPRESS('הפעל את המנוף')) : st.phase === 'mini:show' ? 'הורד את המכולה האדומה אל הסימון' : st.phase === 'mini:crane' ? st.tip || s.objective : 'המכולה למטה'),
  exit(M, s, st, E) { showMeter('m16', null); if (st.seq) st.seq.stop(); if (st.cam) st.cam.end(); lockPlayer(E, false); REAL.setPose(E, null); const N = REAL.npcOf(E); if (N) { N.wave('yaakov', false); N.point('yaakov', false); N.follow('yaakov', null); N.lookAt('yaakov', null); } },
};

// ---------- s4: החותמת, החריץ, והשומר שחזר ----------
const SCRAPE = { x: DROP.x - W / 2 - 0.72, z: DROP.z + STAMP_Z };
const PEEK = { x: DROP.x, z: DROP.z + L / 2 + 0.75 };
const COVER = { x: CX + (DROP_X + MID_X) / 2, z: CZ + 0.2 };
const PATROL_B = [{ x: 1307, z: 2763 }, { x: 1309.3, z: 2742 }, { x: 1309.6, z: 2700 }, { x: 1304, z: 2690 }];
function stampPlane(S) {
  if (S.stamp) { S.stamp.o.removeFromParent(); S.stamp.o.geometry.dispose(); for (const q of S.stamp.o.userData.own) q.dispose(); S.stamp = null; }
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const base = document.createElement('canvas'); base.width = base.height = N;
  { const g = base.getContext('2d'); g.fillStyle = '#5c201a'; g.fillRect(0, 0, N, N); for (let i = 0; i < 70; i++) { g.fillStyle = i % 3 ? 'rgba(150,84,40,.35)' : 'rgba(40,14,10,.4)'; g.beginPath(); g.ellipse((i * 71) % N, (i * 113) % N, 4 + (i * 7) % 20, 3 + (i * 5) % 11, i, 0, 7); g.fill(); } eagle(g, N / 2, N / 2, N * 0.4, '#f3e6c0'); }
  const paint = document.createElement('canvas'); paint.width = paint.height = N;
  { const g = paint.getContext('2d'); g.fillStyle = mulHex(RED, 0.92); g.fillRect(0, 0, N, N); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 12; i++) g.fillRect(0, i * 22, N, 6); g.globalAlpha = 0.1; eagle(g, N / 2, N / 2, N * 0.4, '#3a0e0a'); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: tex });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), m); o.rotation.y = -Math.PI / 2; o.position.set(-W / 2 + 0.006, STAMP_Y, STAMP_Z); o.userData.own = [tex, m];
  S.box.add(o); S.stamp = { o, tex, m, k: -1, c, base, paint };
  drawStamp(S, 0); tintStamp(S);
}
function drawStamp(S, k) {
  const q = S.stamp; if (!q || Math.abs(k - q.k) < 0.02 && k !== 1) return; const N = 256, k0 = Math.max(0, q.k); q.k = k;
  // המגרד עובר בזיגזג: קווים אלכסוניים שמורידים את הצבע
  const p = q.paint.getContext('2d'); p.globalAlpha = 1; p.globalCompositeOperation = 'destination-out'; p.lineCap = 'round'; p.lineWidth = 34;
  const at = (t) => { const row = t * 9.999, r = Math.floor(row), f = row - r; return [r % 2 ? N * (0.95 - 0.9 * f) : N * (0.05 + 0.9 * f), N * (0.06 + 0.093 * (r + f))]; };
  p.beginPath(); p.moveTo(...at(k0)); for (let i = 1; i <= 24; i++) p.lineTo(...at(lerp(k0, Math.min(1, k), i / 24))); p.stroke();
  if (k >= 1) { p.lineWidth = 60; p.beginPath(); for (let i = 0; i <= 80; i++) p.lineTo(...at(i / 80)); p.stroke(); }
  p.globalCompositeOperation = 'source-over';
  const g = q.c.getContext('2d'); g.drawImage(q.base, 0, 0); g.drawImage(q.paint, 0, 0);
  q.tex.needsUpdate = true; tintStamp(S);
}
const port_stamp = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const S = st.S = ensureSet(E, 'ground'); wearHelmet(S, true); stampPlane(S);
    st.phase = 'go'; st.k = 0;
    yaakov(S, { x: STAND.x + 2, z: STAND.z, h: Math.PI, keep: 60 });
    st.lead = leader(S, [{ x: CX - 5, z: CZ + 7.6 }, { x: SCRAPE.x - 1.1, z: SCRAPE.z + 2.1 }], { speed: 1.9 });
    port_stamp.talk(M, s, st, E, ['m16.07']);
  },
  tick(M, s, st, E, dt) {
    const S = st.S, p = E.pos(), N = REAL.npcOf(E), ph = st.phase;
    if (N && !N.get('yaakov')) { N.spawn('yaakov', { x: SCRAPE.x - 1.1, z: SCRAPE.z + 2.1, heading: Math.PI / 2 }); st.lead = null; }
    if (st.cam) st.cam.tick(dt);
    if (ph === 'go') {
      if (st.lead && st.lead.done()) { st.lead = null; turnTo(E, 'yaakov', DROP.x, SCRAPE.z); }
      return null;
    }
    if (ph === 'mini:scrape') {
      const down = E.actionDown() || st.auto;
      if (down) { st.k = Math.min(E.busy(M) ? 0.94 : 1, st.k + dt / 4.6); drawStamp(S, st.k); if ((st.sT = (st.sT || 0) - dt) <= 0) { st.sT = 0.36; sfx(E, 'step', 0.55); } }
      REAL.showBar({ k: st.k, label: 'מגרד את הצבע החדש', hint: down ? '' : `החזק ${KEY()}` });
      if (st.k >= 1) { REAL.showBar(null); REAL.setPose(E, null); st.phase = 'reveal'; REAL.act(M, s, E, 'scrape', { kind: 'container' }); sfx(E, 'ding', 0.7); port_stamp.reveal(M, s, st, E); E.stepChanged(M); }
      return null;
    }
    if (ph === 'reveal' || ph === 'peek' || ph === 'end') {
      if (!st.seq.tick(dt)) return null;
      if (ph === 'reveal') { st.phase = 'slit'; lockPlayer(E, false); if (N) st.lead = leader(S, [{ x: DROP.x - 1.7, z: PEEK.z + 0.9 }], { speed: 1.5, face: Math.PI / 4 }); E.stepChanged(M); return null; }
      if (ph === 'peek') { port_stamp.early(M, s, st, E); return null; }
      return 'done';
    }
    if (ph === 'slit') return null;
    if (ph === 'hide') {
      const G = S.guard; if (!G) { startGuard(S, PATROL_B, 1.9); return null; }
      if (st.lead) st.lead.tick();
      // האלומה נצמדת למכולה כשהוא עובר מולה
      const dz = G.z - CZ; G.aim = dz < 17 && dz > -5 ? headingOf(DROP.x - G.x, CZ + 0.5 - G.z) : null;
      st.safe = p.x > DROP.x + 1.1 && p.x < CX + MID_X - 1 && Math.abs(p.z - CZ) < 2.9;
      if (st.safe && dz < 15 && !st.cam) { st.cam = createCam(E); lockPlayer(E, true); faceTo(E, p.x - 1, p.z); const y = S.y; st.cam.go({ x: CX - 1.3, y: y + 5.4, z: CZ + 9.4, lx: CX - 5.4, ly: y + 0.8, lz: CZ + 0.4, fov: 52 }, { x: CX - 1.5, y: y + 4.9, z: CZ + 8.2, lx: CX - 5.6, ly: y + 0.8, lz: CZ - 1, fov: 48 }, 9); }
      if (st.safe !== st.was) { st.was = st.safe; E.stepChanged(M); }
      if (!st.cam && guardSees(S, p) && (G.seen += dt) > 0.5) {
        const U = E.api('ui'); U.fade(true, 200); endGuard(S); E.api('player').teleport(PEEK.x + 1.4, PEEK.z + 0.4, 0); U.fade(false, 500); hint(E, 'כמעט ראה אותך. שוב: רוץ אל מאחורי המכולה'); startGuard(S, PATROL_B, 1.9); return null;
      }
      if (G.z < 2707 && st.safe !== false) { REAL.act(M, s, E, 'hide', { kind: 'guard' }); port_stamp.ending(M, s, st, E); } else if (G.z < 2698) { endGuard(S); startGuard(S, PATROL_B, 1.9); }
      return null;
    }
    return null;
  },
  save: (st) => ({ ph: /scrape|go/.test(st.phase) ? 'go' : st.phase === 'hide' || st.phase === 'end' ? 'hide' : 'slit', k: +st.k.toFixed(2) }),
  restore(M, s, st, E, d) {
    if (!d) return;
    st.k = d.k || 0; drawStamp(st.S, st.k);
    if (d.ph !== 'go') { st.k = 1; drawStamp(st.S, 1); if (d.ph === 'hide') port_stamp.early(M, s, st, E); else st.phase = 'slit'; }
  },
  talk(M, s, st, E, ids, done) { const N = REAL.npcOf(E); if (N) N.talk('yaakov', true); E.say(M, { kind: 'scene', lines: linesOf(s, ...ids) }, () => { const n = REAL.npcOf(E); if (n) n.talk('yaakov', false); if (done) done(); }); },
  interact(M, s, st, E) {
    const p = E.pos(), S = st.S, y = S.y;
    if (st.phase === 'go' && D(p, SCRAPE) < 1.9) {
      port_stamp.talk(M, s, st, E, ['m16.08']);
      st.phase = 'mini:scrape'; E.api('player').teleport(SCRAPE.x, SCRAPE.z, Math.PI / 2); lockPlayer(E, true); REAL.setPose(E, 'look');
      st.cam = createCam(E); st.cam.go({ x: SCRAPE.x - 1.5, y: y + 1.9, z: SCRAPE.z + 1.75, lx: DROP.x - W / 2, ly: y + 1.34, lz: SCRAPE.z - 0.05, fov: 48 }, { x: SCRAPE.x - 1.0, y: y + 1.75, z: SCRAPE.z + 1.4, lx: DROP.x - W / 2, ly: y + 1.34, lz: SCRAPE.z - 0.05, fov: 44 }, 5);
      E.stepChanged(M); return true;
    }
    if (st.phase === 'mini:scrape') return true;
    if (st.phase === 'slit' && D(p, PEEK) < 1.9) { port_stamp.peek(M, s, st, E); return true; }
    return false;
  },
  reveal(M, s, st, E) {
    const S = st.S, y = S.y, X = DROP.x - W / 2, N = REAL.npcOf(E), dc = st.cam || (st.cam = createCam(E)); st.cam = null;
    REAL.setPose(E, null); E.api('player').teleport(SCRAPE.x - 0.5, SCRAPE.z - 0.95, headingOf(0.9, 0.75));
    st.seq = createSeq(E, M, [
      { min: 2.2, cam: (c) => c.go({ x: X - 2.1, y: y + 1.5, z: SCRAPE.z + 0.5, lx: X, ly: y + STAMP_Y, lz: SCRAPE.z, fov: 46 }, { x: X - 1.55, y: y + 1.42, z: SCRAPE.z + 0.2, lx: X, ly: y + STAMP_Y, lz: SCRAPE.z, fov: 42 }, 2.6) },
      { min: 1.4, lines: linesOf(s, 'm16.09'), cam: (c) => c.go({ x: X - 0.25, y: y + 1.75, z: SCRAPE.z + 1.1, lx: SCRAPE.x - 0.5, ly: y + 1.55, lz: SCRAPE.z - 0.95, fov: 40 }, { x: X - 0.25, y: y + 1.72, z: SCRAPE.z + 0.8, lx: SCRAPE.x - 0.5, ly: y + 1.57, lz: SCRAPE.z - 0.95, fov: 36 }, 3) },
    ], { cam: dc });
    void N;
  },
  peek(M, s, st, E) {
    const S = st.S, y = S.y, x = DROP.x, z = DROP.z + L / 2, N = REAL.npcOf(E); st.phase = 'peek'; lockPlayer(E, true); E.api('player').teleport(PEEK.x + 0.06, PEEK.z - 0.12, 0); REAL.setPose(E, 'look');
    if (st.lead) { st.lead.stop(); st.lead = null; } if (N) turnTo(E, 'yaakov', x, z);
    if (!S.torch) { const b = new MB(); const q = new MB(); pool(q, 0, 0, 0, 1, '#8a7a50'); const g = q.geo(); g.rotateX(Math.PI / 2); g.scale(0.9, 0.9, 1); g.translate(0, -0.15, -3.2); b.list.push(g); S.torch = new THREE.Mesh(b.geo(), glowMat()); S.torch.userData.own = [S.torch.material]; S.box.add(S.torch); S.torch.position.set(0.1, 1.47, L / 2 - 0.1); }
    S.torch.visible = true; REAL.act(M, s, E, 'peek', { kind: 'container' }); sfx(E, 'click', 0.8);
    st.seq = createSeq(E, M, [
      { min: 1.3, cam: (c) => c.go({ x: x - 1.5, y: y + 1.85, z: z + 1.9, lx: x + 0.05, ly: y + 1.42, lz: z, fov: 46 }, { x: x - 0.7, y: y + 1.62, z: z + 1.5, lx: x + 0.05, ly: y + 1.46, lz: z, fov: 44 }, 1.4), end: () => { try { E.api('player').teleport(PEEK.x + 0.9, PEEK.z + 1.2, -0.4); } catch { /* */ } } },
      { min: 6.5, lines: linesOf(s, 'm16.10'), start: () => N && N.talk('yaakov', true), end: () => N && N.talk('yaakov', false), tick: (dt, t) => { S.torch.rotation.y = Math.sin(t * 0.8) * 0.42; S.torch.rotation.x = -0.12 + Math.sin(t * 0.55) * 0.12; },
        cam: (c) => c.track((k, t) => { const a = Math.sin(t * 0.8 - 0.3); return { x: x + a * 0.2, y: y + 1.475, z: z + 0.2 - smooth(t / 1.2) * 0.13, lx: x + a * 0.75, ly: y + 1.02 + Math.sin(t * 0.55) * 0.12, lz: DROP.z + 1.1, fov: 58 }; }) },
    ]);
    E.stepChanged(M);
  },
  early(M, s, st, E) {
    const S = st.S; if (S.torch) S.torch.visible = false; REAL.setPose(E, null); lockPlayer(E, false); st.phase = 'hide'; st.safe = false; st.was = null;
    startGuard(S, PATROL_B, 1.9); port_stamp.talk(M, s, st, E, ['m16.18']);
    st.lead = leader(S, [{ x: DROP.x + 1.6, z: DROP.z + 4.4 }, { x: COVER.x, z: CZ - 1.4 }], { speed: 3, face: -Math.PI / 2 }); st.lead.tick = () => {};
    E.stepChanged(M);
  },
  ending(M, s, st, E) {
    const S = st.S, y = S.y, N = REAL.npcOf(E), p = E.pos(); st.phase = 'end'; if (st.cam) { st.cam.end(); st.cam = null; } lockPlayer(E, true); if (st.lead) { st.lead.stop(); st.lead = null; }
    const g = (N && N.get('yaakov')) || COVER; turnTo(E, 'yaakov', p.x, p.z); faceTo(E, g.x, g.z);
    const dx = g.x - p.x, dz = g.z - p.z, l = Math.hypot(dx, dz) || 1, side = 0.42;
    st.seq = createSeq(E, M, [
      { lines: linesOf(s, 'm16.11'), min: 2, start: () => N && N.talk('yaakov', true), end: () => N && N.talk('yaakov', false), cam: (c) => c.go({ x: p.x - (dx / l) * 0.7 - (dz / l) * side, y: y + 1.78, z: p.z - (dz / l) * 0.7 + (dx / l) * side, lx: g.x, ly: y + 1.5, lz: g.z, fov: 46 }, { x: p.x - (dx / l) * 0.35 - (dz / l) * side, y: y + 1.72, z: p.z - (dz / l) * 0.35 + (dx / l) * side, lx: g.x, ly: y + 1.52, lz: g.z, fov: 40 }, 7) },
      { min: 2.6, start: () => { if (N) { N.gesture('yaakov', 'watch', 1.4); } st.w = 0; }, tick: (dt, t) => { if (t > 1.3 && !st.w) { st.w = 1; npcPath(E, 'yaakov', [{ x: g.x, z: CZ + 5 }, { x: CX + 6, z: CZ + 13 }, { x: 1334.6, z: 2753.7 }, { x: 1350, z: 2753.7 }], { speed: 1.5 }); } }, cam: (c) => c.go({ x: CX - 12.5, y: y + 5, z: CZ + 13, lx: CX - 2, ly: y + 2.6, lz: CZ, fov: 50 }, { x: CX - 14, y: y + 7.5, z: CZ + 15, lx: CX - 1, ly: y + 4, lz: CZ, fov: 52 }, 3) },
    ]);
    E.stepChanged(M);
  },
  manual(M, s, st, E, name) { if (name !== 'solve' || st.phase !== 'mini:scrape') return false; st.auto = true; st.k = Math.max(st.k, 0.8); return true; },
  target(M, s, st, E) {
    const p = E.pos();
    if (st.phase === 'go') return D(p, SCRAPE) < 1.7 ? null : { ...SCRAPE, radius: 1.2, label: 'המכולה' };
    if (st.phase === 'slit') return D(p, PEEK) < 1.7 ? null : { ...PEEK, radius: 1.2, label: 'החריץ בדלת' };
    if (st.phase === 'hide') return st.safe ? null : { ...COVER, radius: 1.4, label: 'מאחורי המכולה' };
    return null;
  },
  objective(M, s, st, E) {
    const p = E.pos();
    if (st.phase === 'go') return D(p, SCRAPE) < 1.7 ? FPRESS('גרד את הצבע') : s.objective;
    if (st.phase === 'mini:scrape') return FPRESS('החזק וגרד את הצבע החדש');
    if (st.phase === 'slit') return D(p, PEEK) < 1.7 ? FPRESS('הצץ בחריץ') : 'לך אל הדלת של המכולה';
    if (st.phase === 'hide') return st.safe ? 'אל תזוז עד שהשומר עובר' : 'הסתתר מאחורי המכולה';
    return st.phase === 'reveal' ? 'החותמת של "הנשר"' : st.phase === 'peek' ? 'הסתכל פנימה' : 'הקשב ליעקב';
  },
  exit(M, s, st, E) {
    const S = st.S; if (st.seq) st.seq.stop(); if (st.cam) st.cam.end(); lockPlayer(E, false); REAL.setPose(E, null); REAL.showBar(null); if (S.torch) S.torch.visible = false; endGuard(S);
    const N = REAL.npcOf(E); if (N) { N.talk('yaakov', false); N.lookAt('yaakov', null); }
  },
};

export const HANDLERS = { port_meet, port_sneak, port_crane, port_stamp };
export const HOOKS = {
  // הסט נבנה בדרך, כשמתקרבים (שלב אחד בפריים)
  'm16.s1': { tick(M, s, st, E) { if (!SET && D(E.pos(), GATE) < 400) setOf(E); } },
};
