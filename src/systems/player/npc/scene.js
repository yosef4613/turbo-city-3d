// התפאורה של דמויות הסיפור והמקום שלהן בעולם:
// - findSpot — מקום פתוח ליד נקודה (לא בתוך בניין, לא במים), בסדר קבוע (דטרמיניסטי).
// - buildStudio — אולפן הרדיו של מרדכי: במה, קיר אקוסטי, שולחן שידור עם מיקסר ושני מסכים, כיסא, מיקרופון על זרוע
//   מול הפנים ונורת "בשידור" (אדומה כשהוא מדבר). 4 קריאות ציור: גוף ממוזג (צבע לקודקוד) · מסכים ושלט (טקסטורת קנבס)
//   · נורת השידור · הכיסא והמיקרופון (נבנים מחדש פעם אחת לפי מיקום הראש והאגן האמיתיים של הדמות).
// - buildBlueprints — שולחן עבודה על חמורים עם שרטוטים פרושים וגלולים (קריאת ציור אחת).
// מרחב מקומי (כמו הדמות): Y למעלה, הדמות מסתכלת אל ‎-Z, ימין = ‎+X. הכול בקוד, בלי קובצי תמונה.
import * as THREE from 'three';
import { NPC_SIT } from './anim.js';

// ---------- מקום פתוח ----------
// env: { boxes(x,z,r) → [{minX,maxX,minZ,maxZ}], water(x,z) → bool }. pts — נקודות בדיקה מקומיות [ימינה, קדימה] (מטרים)
// roadPts — נקודות (באותה צורה) שאסור שיהיו על כביש (env.road) — הדמות לא עומדת באמצע הכביש
export function spotFree(env, x, z, h, pts, margin = 0.35, roadPts = null) {
  const s = Math.sin(h), c = Math.cos(h);
  if (roadPts && env.road) {
    for (let i = 0; i < roadPts.length; i += 2) {
      const r = roadPts[i], f = roadPts[i + 1];
      if (env.road(x + r * c + f * s, z + r * s - f * c)) return false;
    }
  }
  const boxes = env.boxes(x, z, 9) || [];
  for (let i = 0; i < pts.length; i += 2) {
    const r = pts[i], f = pts[i + 1];
    // ימינה = (cos h, sin h) · קדימה = (sin h, ‎-cos h)
    const px = x + r * c + f * s, pz = z + r * s - f * c;
    if (env.water(px, pz)) return false;
    // הקופסאות של city הן קירוב — בודקים גם בקרן מלמעלה שאין גג/קיר מעל הנקודה
    if (env.covered && env.covered(px, pz)) return false;
    for (const b of boxes) {
      if (px > b.minX - margin && px < b.maxX + margin && pz > b.minZ - margin && pz < b.maxZ + margin) return false;
    }
  }
  return true;
}

// נקודות בדיקה במעגל ברדיוס r (ועוד המרכז)
export function ringPts(r, n = 8, extra = []) {
  const out = [0, 0];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push(Math.cos(a) * r, Math.sin(a) * r); }
  for (const v of extra) out.push(v);
  return out;
}

// חיפוש בטבעות סביב (x0,z0): קודם המקום עצמו, אחר כך טבעות של 1 מ' עד maxR. headingFn(x,z) → הכיוון באותה נקודה
// קודם עם איסור הכביש (roadPts), ואם אין מקום כזה — בלעדיו
export function findSpot(env, x0, z0, headingFn, pts, maxR = 14, roadPts = null) {
  for (const rp of roadPts ? [roadPts, null] : [null]) {
    const h0 = headingFn(x0, z0);
    if (spotFree(env, x0, z0, h0, pts, 0.35, rp)) return { x: x0, z: z0, heading: h0, moved: 0, road: !rp };
    for (let d = 1; d <= maxR; d += 1) {
      const n = Math.max(8, Math.round(d * 4));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
        const h = headingFn(x, z);
        if (spotFree(env, x, z, h, pts, 0.35, rp)) return { x, z, heading: h, moved: d, road: !rp };
      }
    }
  }
  return { x: x0, z: z0, heading: headingFn(x0, z0), moved: -1, road: true };
}

// ---------- בונה גאומטריה ממוזגת (צבע לקודקוד, בלי אינדקסים) ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _n3 = new THREE.Matrix3(), _v = new THREE.Vector3();
class Mesher {
  constructor(uv = false) { this.pos = []; this.nrm = []; this.col = []; this.uv = uv ? [] : null; }
  // g — גאומטריה של three (תימחק), color — '#rrggbb' (sRGB), t — {x,y,z, rx,ry,rz, sx,sy,sz}, uvRect — [u0,v0,u1,v1]
  add(g, color, t = {}, uvRect = null) {
    _e.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), _q, _s.set(t.sx || 1, t.sy || 1, t.sz || 1));
    _n3.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const idx = g.index ? g.index.array : null;
    const cnt = idx ? idx.length : P.count;
    const c = new THREE.Color(color);
    for (let k = 0; k < cnt; k++) {
      const i = idx ? idx[k] : k;
      _v.fromBufferAttribute(P, i).applyMatrix4(_m);
      this.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize();
      this.nrm.push(_v.x, _v.y, _v.z);
      this.col.push(c.r, c.g, c.b);
      if (this.uv) {
        const u = U ? U.getX(i) : 0, w = U ? U.getY(i) : 0;
        if (uvRect) this.uv.push(uvRect[0] + (uvRect[2] - uvRect[0]) * u, uvRect[1] + (uvRect[3] - uvRect[1]) * w);
        else this.uv.push(0, 0);
      }
    }
    g.dispose();
    return this;
  }
  box(w, h, d, color, t) { return this.add(new THREE.BoxGeometry(w, h, d), color, t); }
  cyl(r0, r1, h, color, t, seg = 10) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg, 1), color, t); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

// קטע (קופסה דקה) בין שתי נקודות — לזרוע המיקרופון ולרגלי החמורים
function strut(M, a, b, th, color) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 1e-3;
  const g = new THREE.BoxGeometry(th, len, th);
  // ציר Y של הקופסה → הכיוון a→b
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
  const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return M.add(g, color);
}

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

// ---------- אולפן הרדיו ----------
const ST = {
  plat: 0.14, // גובה הבמה
  w: 3.6, back: 1.15, front: -1.45, wallH: 2.55,
};
const COL = {
  plat: '#4a4640', carpet: '#5b6470', wall: '#aaa094', panelA: '#6a8094', panelB: '#b3a690', walnut: '#8a5d3b', walnutDark: '#5e3f27',
  deskFront: '#5e4130', metal: '#9aa0a8', black: '#16171a', console: '#1c1e22', fader: '#c9ccd1', knobR: '#c4473a', knobA: '#d6a04a', knobG: '#4f9a6a',
  monitor: '#2b2e34', chair: '#1d1f24', chairFrame: '#5d636b', foam: '#202226', trim: '#8a6a3a',
};

function screensCanvas() {
  const W = 512, H = 256;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  // מסך 1 (שמאל למעלה, 256×160): צורת גל ומדי עוצמה
  const scr = (x0, y0, w, h, top, bot) => {
    const gr = g.createLinearGradient(0, y0, 0, y0 + h);
    gr.addColorStop(0, top); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(x0, y0, w, h);
  };
  scr(0, 0, 256, 160, '#0f2236', '#08131f');
  g.strokeStyle = '#3fc6c9'; g.lineWidth = 2; g.beginPath();
  for (let x = 12; x < 244; x += 2) {
    const a = Math.sin(x * 0.11) * Math.sin(x * 0.023 + 1) * 26 + Math.sin(x * 0.53) * 6;
    if (x === 12) g.moveTo(x, 62 + a); else g.lineTo(x, 62 + a);
  }
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(12, 104, 232, 1);
  for (let i = 0; i < 14; i++) {
    const hgt = 10 + ((i * 37) % 23) + (i % 3) * 4;
    g.fillStyle = i > 10 ? '#d9a441' : '#4fbf7a';
    g.fillRect(14 + i * 16, 148 - hgt, 10, hgt);
  }
  // מסך 2 (ימין למעלה): רשימת השידור
  scr(256, 0, 256, 160, '#1b1f2a', '#10131a');
  g.direction = 'rtl'; g.textAlign = 'right';
  g.fillStyle = '#e8b45a'; g.font = 'bold 22px sans-serif'; g.fillText('קול טורבו', 500, 30);
  g.fillStyle = '#c9d2de'; g.font = '17px sans-serif';
  const rows = ['בוקר טוב טורבו סיטי', 'מזג האוויר', 'שיר הבוקר', 'חדשות התנועה', 'פרסומות'];
  rows.forEach((r, i) => {
    if (i === 0) { g.fillStyle = 'rgba(232,180,90,0.18)'; g.fillRect(262, 42, 244, 24); g.fillStyle = '#ffffff'; } else g.fillStyle = '#aab4c2';
    g.fillText(r, 500, 60 + i * 24);
  });
  // השלט (רצועה תחתונה 512×96): "קול טורבו" — זהב חם על כהה
  g.fillStyle = '#17191d'; g.fillRect(0, 160, 512, 96);
  g.fillStyle = '#8a6a3a'; g.fillRect(0, 160, 512, 3); g.fillRect(0, 253, 512, 3);
  g.textAlign = 'center'; g.fillStyle = '#e9c07a'; g.font = 'bold 54px sans-serif';
  g.fillText('קול טורבו', 256, 226);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function onAirCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 96;
  const g = cv.getContext('2d');
  g.fillStyle = '#b3141b'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#ffd9d9'; g.lineWidth = 4; g.strokeRect(8, 8, 240, 80);
  g.fillStyle = '#fff4f0'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.direction = 'rtl';
  g.fillText('בשידור', 128, 66);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// k — קנה המידה של הדמות (גובה / 1.78). מחזיר { group, seatY, setOnAir(on), fit(head, hips), triangles, drawCalls, dispose }
export function buildStudio(k = 1) {
  const group = new THREE.Group();
  group.name = 'npc-studio';
  const P = ST.plat;
  const deskY = P + NPC_SIT.deskY * k, edgeZ = NPC_SIT.deskEdgeZ * k;
  const M = new Mesher();
  // במה (שוקעת באדמה — מסתירה שיפוע קל) ושטיח
  M.box(ST.w, 0.6, ST.back - ST.front, COL.plat, { y: P - 0.3, z: (ST.back + ST.front) / 2 });
  M.box(ST.w - 0.2, 0.012, ST.back - ST.front - 0.2, COL.carpet, { y: P + 0.006, z: (ST.back + ST.front) / 2 + 0.02 });
  M.box(ST.w + 0.02, 0.035, 0.05, COL.trim, { y: P - 0.02, z: ST.front + 0.0 });
  // הקיר האחורי + פאנלים אקוסטיים (5×3) + פס אגוז
  const bz = ST.back - 0.06;
  M.box(ST.w, ST.wallH, 0.12, COL.wall, { y: P + ST.wallH / 2, z: bz });
  const cols = 5, rows = 3, pw = 0.6, ph = 0.52;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c - (cols - 1) / 2) * (pw + 0.06), y = P + 0.62 + r * (ph + 0.06) + ph / 2;
    M.box(pw, ph, 0.05, (r + c) % 2 ? COL.panelA : COL.panelB, { x, y, z: bz - 0.085 });
  }
  M.box(ST.w - 0.1, 0.08, 0.06, COL.walnut, { y: P + 0.5, z: bz - 0.08 });
  M.box(ST.w, 0.06, 0.18, COL.walnutDark, { y: P + ST.wallH + 0.03, z: bz - 0.02 });
  // כנפיים בצדדים (קירות קצרים בזווית)
  for (const sx of [-1, 1]) {
    M.box(0.1, ST.wallH, 1.05, COL.wall, { x: sx * (ST.w / 2 - 0.05), y: P + ST.wallH / 2, z: bz - 0.5, ry: sx * 0.18 });
    M.box(0.03, ST.wallH - 0.7, 0.8, COL.panelA, { x: sx * (ST.w / 2 - 0.12), y: P + 0.35 + (ST.wallH - 0.7) / 2, z: bz - 0.52, ry: sx * 0.18 });
  }
  // שולחן השידור: משטח אגוז, לוח קדמי כהה (בלי לחסום את הברכיים — הוא בקצה הרחוק), דפנות
  const dz0 = edgeZ, dz1 = edgeZ - 0.78, dzc = (dz0 + dz1) / 2;
  M.box(1.9, 0.05, 0.8, COL.walnut, { y: deskY - 0.025, z: dzc });
  M.box(1.9, 0.012, 0.02, COL.trim, { y: deskY - 0.03, z: dz0 + 0.0 });
  M.box(1.86, deskY - P - 0.06, 0.04, COL.deskFront, { y: P + (deskY - P - 0.06) / 2 + 0.01, z: dz1 + 0.04 });
  M.box(1.5, 0.05, 0.012, COL.trim, { y: P + (deskY - P) * 0.62, z: dz1 + 0.016 });
  for (const sx of [-1, 1]) M.box(0.05, deskY - P - 0.05, 0.76, COL.deskFront, { x: sx * 0.92, y: P + (deskY - P - 0.05) / 2, z: dzc });
  // מיקסר משופע + פיידרים וכפתורים
  const cz = dzc - 0.08, tilt = -0.16;
  M.box(0.78, 0.06, 0.34, COL.console, { y: deskY + 0.03, z: cz, rx: tilt });
  for (let i = 0; i < 8; i++) {
    const x = -0.31 + i * 0.07;
    M.box(0.012, 0.012, 0.12, COL.black, { x, y: deskY + 0.066, z: cz + 0.06, rx: tilt });
    M.box(0.03, 0.02, 0.018, COL.fader, { x, y: deskY + 0.077, z: cz + 0.06 - ((i * 23) % 7) * 0.012, rx: tilt });
    for (let r = 0; r < 2; r++) M.cyl(0.011, 0.011, 0.018, r ? COL.knobA : i % 3 === 0 ? COL.knobR : COL.knobG, { x, y: deskY + 0.074 + r * 0.012, z: cz - 0.05 - r * 0.06, rx: tilt }, 8);
  }
  // שני מסכים בצדדים (מסגרת כאן, המסך עצמו — בטקסטורה)
  // המסכים נמוכים ובצדדים — לא מסתירים את הפנים ממי שעומד מול השולחן
  const monY = deskY + 0.2, mons = [];
  for (const sx of [-1, 1]) {
    const mx = sx * 0.8, mz = dzc - 0.05, ry = -sx * 0.62;
    M.box(0.44, 0.28, 0.03, COL.monitor, { x: mx, y: monY, z: mz, ry });
    M.box(0.04, 0.08, 0.04, COL.metal, { x: mx + Math.sin(ry) * 0.03, y: deskY + 0.04, z: mz + Math.cos(ry) * 0.03 });
    M.box(0.2, 0.012, 0.14, COL.metal, { x: mx, y: deskY + 0.006, z: mz + 0.02, ry });
    mons.push({ x: mx + Math.sin(ry) * 0.017, z: mz + Math.cos(ry) * 0.017, ry, uv: sx < 0 ? [0, 0.375, 0.5, 1] : [0.5, 0.375, 1, 1] });
  }
  // בסיס זרוע המיקרופון (קבוע, בפינה הימנית הרחוקה)
  const armBase = [0.5, deskY, dz0 - 0.2];
  M.box(0.07, 0.05, 0.07, COL.black, { x: armBase[0], y: deskY + 0.025, z: armBase[2] });
  M.cyl(0.012, 0.012, 0.34, COL.metal, { x: armBase[0], y: deskY + 0.17, z: armBase[2] }, 8);
  const gBody = M.geometry();
  const matBody = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0 });
  const body = new THREE.Mesh(gBody, matBody);
  body.name = 'studio-body';
  body.castShadow = false; body.receiveShadow = true; // בלי הטלת צל: זול יותר, והאולפן לא מחשיך את עצמו
  group.add(body);

  // מסכים + שלט: טקסטורת קנבס אחת
  const texS = screensCanvas();
  const U = new Mesher(true);
  for (const m of mons) U.add(new THREE.PlaneGeometry(0.4, 0.245), '#ffffff', { x: m.x, y: monY, z: m.z, ry: m.ry }, m.uv);
  // השלט על הקיר מעל הראש (פונה קדימה, אל ‎-Z)
  U.add(new THREE.PlaneGeometry(1.5, 0.28), '#ffffff', { x: -0.35, y: P + 2.27, z: bz - 0.065, ry: Math.PI }, [0, 0, 1, 0.375]);
  const gScr = U.geometry();
  const matScr = new THREE.MeshBasicMaterial({ map: texS, vertexColors: false, toneMapped: true });
  matScr.color.setScalar(0.9);
  const screens = new THREE.Mesh(gScr, matScr);
  screens.name = 'studio-screens';
  group.add(screens);

  // נורת "בשידור"
  const texA = onAirCanvas();
  const gAir = new THREE.BoxGeometry(0.46, 0.17, 0.05);
  const matAir = new THREE.MeshBasicMaterial({ map: texA, toneMapped: false });
  const air = new THREE.Mesh(gAir, matAir);
  air.position.set(0.92, P + 2.27, bz - 0.09);
  air.name = 'studio-onair';
  group.add(air);
  const OFF = new THREE.Color(0.2, 0.17, 0.17), ON = new THREE.Color(1.6, 1.5, 1.5);
  matAir.color.copy(OFF);
  let onAir = false;

  // הכיסא והמיקרופון — נבנים לפי הדמות (fit)
  const matFit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 });
  const fitted = new THREE.Mesh(new THREE.BufferGeometry(), matFit);
  fitted.name = 'studio-chair-mic';
  group.add(fitted);
  // head, hips — במרחב המקומי של האולפן (Vector3); null — לפי ההערכה
  function fit(head, hips) {
    const hx = hips ? hips.x : 0, hy = hips ? hips.y : P + NPC_SIT.seatH * k + 0.05, hz = hips ? hips.z : 0.035 * k;
    const F = new Mesher();
    // כיסא: מושב מעט מתחת לאגן, משענת מאחור, עמוד וכוכב 5 זרועות
    const seatTop = Math.min(hy - 0.04, P + NPC_SIT.seatH * k);
    F.box(0.5, 0.08, 0.48, COL.chair, { x: hx, y: seatTop - 0.04, z: hz + 0.04 });
    F.box(0.46, 0.58, 0.07, COL.chair, { x: hx, y: seatTop + 0.36, z: hz + 0.3, rx: -0.1 });
    F.box(0.06, 0.2, 0.05, COL.chairFrame, { x: hx, y: seatTop + 0.04, z: hz + 0.27 });
    F.cyl(0.025, 0.025, seatTop - P - 0.16, COL.chairFrame, { x: hx, y: P + 0.08 + (seatTop - P - 0.16) / 2, z: hz + 0.04 }, 8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      F.box(0.04, 0.03, 0.3, COL.chairFrame, { x: hx + Math.sin(a) * 0.14, y: P + 0.06, z: hz + 0.04 + Math.cos(a) * 0.14, ry: a });
    }
    // מיקרופון: לפני הפה, מעט נמוך ובצד, פונה אל הפה
    const fx = head ? head.x : 0, fy = head ? head.y : P + 1.16 * k, fz = head ? head.z : -0.05;
    // מיקרופון: מתחת לפה ומעט הצידה — הפנים נשארות גלויות; הזרוע עולה מימין ומגיעה מהצד, מתחת לגובה הסנטר
    const mouth = [fx, fy - 0.02 * k, fz - 0.1 * k];
    const mic = [mouth[0] + 0.1, mouth[1] - 0.1, mouth[2] - 0.15];
    const top = [armBase[0], deskY + 0.34, armBase[2]];
    const elbow = [mic[0] + 0.2, mic[1] - 0.02, mic[2] + 0.02];
    strut(F, top, elbow, 0.018, COL.black);
    strut(F, elbow, [mic[0] + 0.03, mic[1] - 0.03, mic[2] + 0.01], 0.016, COL.black);
    F.box(0.03, 0.03, 0.03, COL.metal, { x: elbow[0], y: elbow[1], z: elbow[2] });
    // גוף המיקרופון (גליל) + ראש ספוג, מכוונים אל הפה
    const dir = new THREE.Vector3(mouth[0] - mic[0], mouth[1] - mic[1], mouth[2] - mic[2]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const add = (geo, col, along) => {
      geo.applyQuaternion(q);
      geo.translate(mic[0] + dir.x * along, mic[1] + dir.y * along, mic[2] + dir.z * along);
      F.add(geo, col);
    };
    add(new THREE.CylinderGeometry(0.021, 0.019, 0.11, 12, 1), COL.black, -0.03);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.055, 12, 1), COL.foam, 0.05);
    add(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 12, 1), COL.metal, 0.02);
    // תושבת קפיצית סביב הגוף
    add(new THREE.CylinderGeometry(0.031, 0.031, 0.016, 12, 1), COL.metal, -0.035);
    const g = F.geometry();
    fitted.geometry.dispose();
    fitted.geometry = g;
  }
  fit(null, null);

  return {
    group,
    seatY: P,
    clearance: ringPts(2.1, 10, [0, 2.6, -1.2, 2.4, 1.2, 2.4]),
    setOnAir(on) {
      on = !!on;
      if (on === onAir) return;
      onAir = on;
      matAir.color.copy(on ? ON : OFF);
    },
    onAir: () => onAir,
    fit,
    get triangles() { return tris(gBody) + tris(gScr) + tris(gAir) + tris(fitted.geometry); },
    drawCalls: 4,
    dispose() {
      gBody.dispose(); gScr.dispose(); gAir.dispose(); fitted.geometry.dispose();
      matBody.dispose(); matScr.dispose(); matAir.dispose(); matFit.dispose();
      texS.dispose(); texA.dispose();
    },
  };
}

// ---------- שולחן השרטוטים של שבתאי ----------
export function buildBlueprints() {
  const group = new THREE.Group();
  group.name = 'npc-blueprints';
  const M = new Mesher();
  const top = 0.9, L = 1.5, D = 0.78;
  const wood = '#b48a5a', woodDark = '#7d5b38', blue = '#2c5d9e', paper = '#e9e4d6', line = '#d5e3f4';
  M.box(D, 0.035, L, wood, { y: top - 0.018 });
  // שני חמורים: זוג רגליים בצורת A + קורה
  for (const sz of [-1, 1]) {
    const z = sz * (L / 2 - 0.22);
    for (const sx of [-1, 1]) strut(M, [sx * 0.28, top - 0.05, z], [sx * 0.36, 0, z + 0.12], 0.045, woodDark);
    for (const sx of [-1, 1]) strut(M, [sx * 0.28, top - 0.05, z], [sx * 0.36, 0, z - 0.12], 0.045, woodDark);
    M.box(0.66, 0.07, 0.06, woodDark, { y: top - 0.08, z });
  }
  // שרטוט פרוש + קווים לבנים
  M.box(0.6, 0.004, 0.86, blue, { y: top + 0.002, z: -0.15, ry: 0.06 });
  const lines = [[-0.2, -0.4, 0.004, 0.6], [0.18, -0.15, 0.004, 0.5], [0, -0.52, 0.42, 0.004], [0, 0.18, 0.42, 0.004], [-0.04, -0.17, 0.2, 0.004], [-0.04, -0.27, 0.004, 0.2]];
  for (const [x, z, w, d] of lines) M.box(Math.max(w, 0.006), 0.002, Math.max(d, 0.006), line, { x, y: top + 0.0052, z, ry: 0.06 });
  // משקולות בפינות, גלילים ושפופרת
  M.box(0.06, 0.03, 0.06, '#5c6066', { x: -0.27, y: top + 0.02, z: -0.56 });
  M.box(0.06, 0.03, 0.06, '#5c6066', { x: 0.26, y: top + 0.02, z: 0.25 });
  M.cyl(0.035, 0.035, 0.66, paper, { x: 0.22, y: top + 0.035, z: 0.48, rx: Math.PI / 2, ry: 0.1 }, 12);
  M.cyl(0.03, 0.03, 0.6, '#d8e4f0', { x: 0.14, y: top + 0.03, z: 0.55, rx: Math.PI / 2, ry: -0.05 }, 12);
  M.cyl(0.034, 0.034, 0.7, blue, { x: -0.18, y: top + 0.034, z: 0.5, rx: Math.PI / 2, ry: 0.2 }, 12);
  M.cyl(0.006, 0.006, 0.14, '#1d2024', { x: 0.05, y: top + 0.008, z: -0.05, rx: Math.PI / 2, ry: 0.7 }, 6);
  const g = M.geometry();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = false; mesh.receiveShadow = true;
  group.add(mesh);
  return { group, triangles: tris(g), drawCalls: 1, dispose() { g.dispose(); mat.dispose(); } };
}
