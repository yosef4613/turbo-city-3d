// משימה 8 — "השדרוג של שבתאי": יוסף באמת מרכיב מנוע ובלמים, ביד, מול תריס המוסך. שבתאי ויוני לידו.
//   { type: 'garage_build', at, lines:[7–11], done } — שלבונים: באים → המכסה נפתח → F מוריד את המנוע על השרשרת →
//   שלושה ברגים במפתח מומנט (משחררים על 40) → דיסק וקליפר בגלגל הקדמי השמאלי → התנעה.
// st.sub — ההתקדמות (engine · bolts · brakes · start · go), st.phase — ‏'walk' (הולכים) / 'work' (עובדים, המצלמה והשליטה אצלנו).
// בזמן העבודה המצלמה נעולה על העבודה; לחיצה על כפתורי ההליכה משחררת, והמטרה מובילה חזרה. exit מנקה הכול.
// השליטה ננעלת רק כשמחזיקים F (rescue.js משחרר לבד כל נעילה של יותר מ-6 שניות).
// הקואורדינטות כאן מקומיות לרכב: x ימינה, y מעל הקרקע, z אחורה (החרטום ב-‎z = -L/2) — כמו object3d של הרכב.
import * as THREE from 'three';
import { addFx, removeFx, box, cyl, mat, beam, textSign, sceneGroup, groundY } from '../jobs/fx.js';
import { npcOf, player, specOf, clamp, smooth, D, fwdX, fwdZ, headingOf, shellOf, hoodLine } from './ch1_kit.js';
import { garageFront, setWipe } from './ch1_m02.js';
import { install, KEY } from './real.js';

const RIG = 5.4; // שניות: המנוף נפתח ליד הארגז, מוציא ממנו את המנוע ומתגלגל אל הרכב
const LOWER = 4.5, BRAKE = 2, GO = 3.4; // שניות
const BOLTS = [{ n: 3, v: 14 }, { n: 2, v: 17 }, { n: 1, v: 20.5 }]; // מהירות המחוג (נ״מ לשנייה)
const GOAL = 40, MAX = 60;
const CREW = ['shabtai', 'yoni'];
const lerp = (a, b, t) => a + (b - a) * t;
const snd = (E, id, volume = 0.7, rate = 1) => { try { return E.api('audio').play(id, { volume, rate }); } catch { return null; } };
const quiet = (fn) => { try { return fn(); } catch { return null; } }; // ניקוי: ממשיכים גם כשמשהו כבר איננו

// ---------- הציור: כל חפץ נאפה לרשת אחת לכל חומר (מעט קריאות ציור) ----------
const rod = (r, len, m, n = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, n), m); o.userData.tmp = true; return o; };
const tube = (pts, r, m) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 10, r, 6), m); o.userData.tmp = true; return o; };
function bake(src) {
  src.updateMatrixWorld(true);
  const by = new Map();
  src.traverse((o) => { if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } });
  const out = new THREE.Group(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [m, list] of by) {
    const pos = [], nor = [], idx = [];
    for (const o of list) {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, base = pos.length / 3;
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i);
      if (o.userData.tmp) g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.own = [geo];
    out.add(mesh);
  }
  return out;
}
const put = (g, o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
const HALF = Math.PI / 2;
const C = {
  steel: () => mat('#a9afb5', { m: 0.8, r: 0.35 }), iron: () => mat('#6b7178', { m: 0.65, r: 0.5 }), dark: () => mat('#1d2024', { r: 0.8, m: 0.1 }),
  red: () => mat('#c22a1e', { r: 0.4, m: 0.25 }), yellow: () => mat('#f2b90f', { r: 0.45, m: 0.3 }), wood: () => mat('#a87d48', { r: 0.9, m: 0 }),
  woodD: () => mat('#7d5a30', { r: 0.95, m: 0 }), copper: () => mat('#a8683a', { r: 0.5, m: 0.6 }), rag: () => mat('#8d2f2a', { r: 1, m: 0 }),
};

// המנוע: תחתית ב-y=0, החזית ב-‎-z, גובה 0.5
const BOLT_X = [-0.2, 0, 0.2], BOLT_Y = 0.42, BOLT_Z = -0.3;
function engineMesh() {
  const g = new THREE.Group(), st = C.steel(), ir = C.iron(), dk = C.dark(), rd = C.red(), co = C.copper(), ye = C.yellow();
  put(g, box(0.36, 0.1, 0.42, dk), 0, 0.05, 0.02);
  put(g, box(0.44, 0.26, 0.5, ir), 0, 0.22, 0);
  for (const z of [-0.18, -0.06, 0.06, 0.18]) { put(g, box(0.46, 0.2, 0.03, ir), 0, 0.2, z); put(g, cyl(0.026, 0.13, co), 0.27, 0.3, z, 0, 0, 1.1); put(g, cyl(0.02, 0.2, st), 0, 0.46, z, 0, 0, HALF); }
  put(g, tube([[0.33, 0.27, -0.2], [0.35, 0.25, 0], [0.34, 0.2, 0.2], [0.3, 0.08, 0.3]], 0.034, co), 0, 0, 0);
  put(g, box(0.52, 0.07, 0.5, st), 0, 0.375, 0);
  for (const s of [-1, 1]) {
    put(g, box(0.17, 0.075, 0.46, rd), s * 0.155, 0.445, 0.02);
    put(g, box(0.1, 0.03, 0.42, rd), s * 0.155, 0.492, 0.02);
    for (const z of [-0.12, 0.02, 0.16]) put(g, box(0.105, 0.012, 0.03, st), s * 0.155, 0.51, z);
  }
  put(g, box(0.1, 0.06, 0.4, dk), 0, 0.5, 0.02);
  put(g, rod(0.032, 0.035, dk, 10), 0.155, 0.52, 0.09);
  // החזית: גלגלות וחגורות
  const zf = -0.285, P = [[0, 0.14, 0.095], [-0.17, 0.29, 0.06], [0.17, 0.27, 0.05]];
  for (const [x, y, r] of P) { put(g, rod(r, 0.045, st, 16), x, y, zf, HALF); put(g, rod(r * 0.45, 0.06, dk, 10), x, y, zf, HALF); }
  for (const [i, j, s] of [[0, 1, -1], [1, 2, -1], [2, 0, -1]]) { // משיק חיצוני בין שתי גלגלות
    const [ax, ay, ar] = P[i], [bx, by, br] = P[j], L = Math.hypot(bx - ax, by - ay), nx = (s * (by - ay)) / L, ny = (-s * (bx - ax)) / L;
    const x1 = ax + nx * ar, y1 = ay + ny * ar, x2 = bx + nx * br, y2 = by + ny * br;
    put(g, box(Math.hypot(x2 - x1, y2 - y1), 0.012, 0.03, dk), (x1 + x2) / 2, (y1 + y2) / 2, zf, 0, 0, Math.atan2(y2 - y1, x2 - x1));
  }
  put(g, rod(0.065, 0.15, st, 12), -0.29, 0.29, -0.16, HALF); // אלטרנטור
  put(g, tube([[-0.1, 0.4, -0.26], [-0.2, 0.52, -0.3], [-0.33, 0.44, -0.2], [-0.33, 0.24, 0.05]], 0.026, dk), 0, 0, 0);
  put(g, tube([[0.05, 0.53, 0.2], [0.14, 0.6, 0.26], [0.3, 0.48, 0.28], [0.32, 0.3, 0.2]], 0.022, dk), 0, 0, 0);
  // הפס של הברגים (לפני המכסים האדומים) ואוזני ההרמה
  put(g, box(0.52, 0.035, 0.08, st), 0, 0.392, BOLT_Z + 0.01);
  for (const z of [-0.17, 0.2]) put(g, box(0.02, 0.07, 0.05, ye), 0, 0.545, z);
  return bake(g);
}
const boltMesh = () => { const g = new THREE.Group(); put(g, rod(0.026, 0.03, C.steel(), 6), 0, 0.015, 0); put(g, rod(0.036, 0.008, C.dark(), 12), 0, 0.002, 0); return bake(g); };
// מפתח מומנט: הראש בראשית, הידית אל ‎-z
function wrenchMesh() {
  const g = new THREE.Group(), st = C.steel(), dk = C.dark(), rd = C.red();
  put(g, rod(0.032, 0.05, st, 12), 0, 0.02, 0);
  put(g, box(0.026, 0.02, 0.4, st), 0, 0.045, -0.19);
  put(g, box(0.05, 0.028, 0.07, rd), 0, 0.048, -0.2);
  put(g, rod(0.019, 0.16, dk, 10), 0, 0.045, -0.44, HALF);
  put(g, rod(0.021, 0.02, rd, 10), 0, 0.045, -0.35, HALF);
  return bake(g);
}
// המנוף: שני צידי חצובה צהובים על גלגלים, קורה מלמעלה ועגלה. X — חצי הרוחב, H — הגובה
function hoistMesh(X, H) {
  const g = new THREE.Group(), y = C.yellow(), dk = C.dark(), st = C.iron();
  const V3 = (x, yy, z) => ({ x, y: yy, z });
  for (const s of [-1, 1]) {
    for (const z of [-0.62, 0.62]) { const l = cyl(0.035, 1, y); beam(l, V3(s * X, 0.1, z), V3(s * (X - 0.1), H, 0), 0.036); g.add(l); put(g, rod(0.055, 0.045, dk, 10), s * X, 0.055, z, 0, 0, HALF); }
    const b = cyl(0.03, 1, y); beam(b, V3(s * X, 0.16, -0.6), V3(s * X, 0.16, 0.6), 0.03); g.add(b);
    const c = cyl(0.02, 1, y); beam(c, V3(s * (X - 0.045), H * 0.5, -0.31), V3(s * (X - 0.045), H * 0.5, 0.31), 0.022); g.add(c);
  }
  put(g, box(2 * X - 0.1, 0.13, 0.09, y), 0, H, 0);
  put(g, box(2 * X - 0.1, 0.02, 0.13, y), 0, H - 0.07, 0);
  put(g, box(0.26, 0.2, 0.2, dk), 0, H - 0.16, 0);
  put(g, rod(0.085, 0.24, C.red(), 14), 0, H - 0.17, 0, HALF);
  put(g, rod(0.03, 0.26, st, 8), 0, H - 0.17, 0, HALF);
  return bake(g);
}
// הוו, ומתחתיו שתי הרצועות אל אוזני המנוע
function hookMesh() {
  const g = new THREE.Group(), st = C.steel(), rd = C.red();
  put(g, box(0.09, 0.09, 0.06, rd), 0, 0.05, 0);
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 12, Math.PI * 1.5), st); t.userData.tmp = true;
  put(g, t, 0, -0.04, 0, 0, HALF, Math.PI);
  return bake(g);
}
function slingMesh() {
  const g = new THREE.Group(), st = C.iron();
  for (const z of [-0.17, 0.2]) { const l = cyl(0.01, 1, st); beam(l, { x: 0, y: -0.07, z: 0 }, { x: 0, y: -0.4, z }, 0.011); g.add(l); }
  return bake(g);
}
function crateMesh() {
  const g = new THREE.Group(), w = C.wood(), d = C.woodD(), L = 0.95, W = 0.75, H = 0.52;
  put(g, box(L, 0.04, W, d), 0, 0.02, 0);
  for (let i = 0; i < 3; i++) { const y = 0.12 + i * 0.165; for (const s of [-1, 1]) { put(g, box(L, 0.14, 0.03, w), 0, y, (s * W) / 2); put(g, box(0.03, 0.14, W, w), (s * L) / 2, y, 0); } }
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(g, box(0.06, H, 0.06, d), x * (L / 2 - 0.02), H / 2, z * (W / 2 - 0.02));
  for (let i = 0; i < 7; i++) put(g, box(0.3, 0.05, 0.1, mat('#d9c48c', { r: 1, m: 0 })), -0.3 + i * 0.1, 0.1 + (i % 3) * 0.02, -0.18 + ((i * 5) % 7) * 0.06, 0.2 * (i % 3), i * 0.9, 0.1);
  // המכסה נשען על הארגז
  put(g, box(L, 0.03, W, w), 0.1, 0.33, -W / 2 - 0.2, 1.12, 0, 0);
  const o = bake(g), sg = textSign(['ערכת המנוע'], { w: 0.62, h: 0.17, bg: '#a87d48', fg: '#3a2712' });
  put(o, sg, 0, 0.29, W / 2 + 0.017);
  return o;
}
// הבלמים: הדיסק (מאוורר) והקליפר האדום; הציר — x, הצד החיצוני ב-‎-x (גלגל שמאלי)
function discMesh(r) {
  const g = new THREE.Group(), st = C.steel(), ir = C.iron(), dk = C.dark();
  for (const x of [-0.013, 0.013]) put(g, rod(r, 0.01, st, 28), x, 0, 0, 0, 0, HALF);
  put(g, rod(r * 0.93, 0.02, dk, 20), 0, 0, 0, 0, 0, HALF);
  put(g, rod(r * 0.52, 0.05, ir, 18), -0.02, 0, 0, 0, 0, HALF);
  put(g, rod(r * 0.2, 0.07, dk, 12), -0.02, 0, 0, 0, 0, HALF);
  for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; put(g, rod(0.011, 0.075, st, 6), -0.03, Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, 0, 0, HALF); }
  for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, k = i % 2 ? 0.66 : 0.82; put(g, box(0.004, 0.012, 0.012, dk), -0.019, Math.sin(a) * r * k, Math.cos(a) * r * k); }
  return bake(g);
}
function caliperMesh(r) {
  const g = new THREE.Group(), rd = C.red(), st = C.steel();
  for (const a of [-0.36, 0, 0.36]) { put(g, box(0.1, r * 0.42, r * 0.36, rd), -0.005, Math.sin(a) * r * 0.86, Math.cos(a) * r * 0.86, -a); }
  for (const a of [-0.2, 0.2]) put(g, rod(0.022, 0.012, st, 10), -0.06, Math.sin(a) * r * 0.84, Math.cos(a) * r * 0.84, 0, 0, HALF);
  return bake(g);
}
function jackMesh(h) {
  const g = new THREE.Group(), rd = C.red(), st = C.steel();
  put(g, box(0.26, 0.05, 0.22, rd), 0, 0.03, 0); put(g, rod(0.06, h * 0.55, rd, 10), 0, h * 0.3, 0); put(g, rod(0.035, h * 0.9, st, 10), 0, h * 0.5, 0); put(g, box(0.12, 0.03, 0.12, rd), 0, h, 0);
  put(g, rod(0.013, 0.55, st, 6), -0.3, 0.16, 0, 0, 0, HALF + 0.35);
  return bake(g);
}

// ---------- המד העגול של מפתח המומנט (DOM) ----------
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
const CSS = `.tc-tq{position:fixed;left:50%;top:50%;transform:translate(clamp(96px,17vw,330px),-54%);z-index:31;direction:rtl;font-family:${FONT};width:clamp(150px,33vmin,270px);box-sizing:border-box;padding:8px 10px 9px;border-radius:16px;background:rgba(14,18,24,.84);color:#f3f1ea;border:1px solid rgba(255,255,255,.14);box-shadow:0 6px 24px rgba(0,0,0,.4);pointer-events:none;text-align:center}
.tc-tq .h{display:flex;align-items:center;justify-content:space-between;font-weight:800;font-size:clamp(13px,2.5vmin,18px)}
.tc-tq .d{display:inline-flex;gap:5px}.tc-tq .d i{width:.62em;height:.62em;border-radius:50%;background:rgba(255,255,255,.2)}.tc-tq .d i.on{background:#ffd23f}.tc-tq .d i.ok{background:#4cd17b}
.tc-tq svg{display:block;width:100%;height:auto;margin:1px 0 0}
.tc-tq .m{font-weight:700;font-size:clamp(12px,2.35vmin,17px);min-height:1.35em;line-height:1.35}.tc-tq.ok .m{color:#6fe39a}.tc-tq.bad .m{color:#ff9d7a}
.tc-tq.ok{border-color:#4cd17b;box-shadow:0 0 26px rgba(76,209,123,.45)}.tc-tq.bad{border-color:#e8674a}`;
const SWEEP = 120; // מעלות לכל צד
const ang = (v) => ((v / MAX) * 2 - 1) * SWEEP;
const pt = (v, r) => { const a = (ang(v) * Math.PI) / 180; return [100 + Math.sin(a) * r, 96 - Math.cos(a) * r]; };
const arc = (a, b, r) => { const p = pt(a, r), q = pt(b, r); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}A${r} ${r} 0 ${ang(b) - ang(a) > 180 ? 1 : 0} 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; };
let dial = null;
function dialShow() {
  if (dial || typeof document === 'undefined') return;
  if (!document.getElementById('tc-tq-style')) { const s = document.createElement('style'); s.id = 'tc-tq-style'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div');
  el.className = 'tc-tq';
  let t = '';
  for (let v = 0; v <= MAX; v += 5) { const big = v % 10 === 0, a = pt(v, 74), b = pt(v, big ? 62 : 68); t += `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}" stroke="#f3f1ea" stroke-width="${big ? 2.6 : 1.4}" opacity="${big ? 0.95 : 0.5}"/>`; if (big) { const c = pt(v, 49); t += `<text x="${c[0].toFixed(1)}" y="${(c[1] + 5).toFixed(1)}" font-size="${v === GOAL ? 18 : 13}" font-weight="800" fill="${v === GOAL ? '#6fe39a' : '#cfd3d6'}" text-anchor="middle">${v}</text>`; } }
  el.innerHTML = `<div class="h"><span class="b"></span><span class="d"><i></i><i></i><i></i></span></div><svg viewBox="0 0 200 164" direction="ltr"><path d="${arc(0, MAX, 82)}" stroke="rgba(255,255,255,.2)" stroke-width="11" fill="none" stroke-linecap="round"/><path class="r" d="${arc(46, MAX, 82)}" stroke="#d9503a" stroke-width="11" fill="none" opacity=".75"/><path class="g" stroke="#4cd17b" stroke-width="15" fill="none"/>${t}<g class="n"><path d="M97 104L100 24L103 104Z" fill="#ffd23f"/><circle cx="100" cy="96" r="9" fill="#ffd23f"/><circle cx="100" cy="96" r="4" fill="#14181e"/></g><text class="v" x="100" y="140" font-size="25" font-weight="900" fill="#fff" text-anchor="middle">0</text><text x="100" y="157" font-size="11" fill="#cfd3d6" text-anchor="middle" direction="rtl">ניוטון־מטר</text></svg><div class="m"></div>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);
  dial = { el, b: q('.b'), dots: [...el.querySelectorAll('.d i')], g: q('.g'), n: q('.n'), v: q('.v'), m: q('.m'), key: '', a: null };
}
function dialSet(o) {
  if (!dial) return;
  const key = [o.i, o.tol, o.msg, o.cls].join('|');
  if (key !== dial.key) {
    dial.key = key;
    dial.b.textContent = 'בורג ' + BOLTS[Math.min(o.i, 2)].n;
    dial.dots.forEach((d, k) => { d.className = k < o.i ? 'ok' : k === o.i ? 'on' : ''; });
    dial.g.setAttribute('d', arc(GOAL - o.tol, GOAL + o.tol, 82));
    dial.m.textContent = o.msg; dial.el.className = 'tc-tq ' + (o.cls || '');
  }
  const a = Math.round(ang(o.v) * 5) / 5;
  if (a !== dial.a) { dial.a = a; dial.n.setAttribute('transform', `rotate(${a} 100 96)`); dial.v.textContent = Math.round(o.v); }
}
function dialHide() { if (dial) { dial.el.remove(); dial = null; } }

// ---------- הבמה: הרכב מול התריס, המנוף, המנוע, הארגז, הבלמים והגלגל שהורד ----------
let S = null; // הבמה הפעילה (אחת)
const isCar = (V, v) => { const sp = v && V.spec ? V.spec(v.type) : null; return !!sp && (sp.kind || 'car') === 'car' && !sp.form; };
const usable = (E, v) => v && v.driver !== 'ai' && !E.isTrafficAi(v.id) && (Number(v.damage) || 0) < 0.95 && isCar(E.api('vehicles'), v);

// הרכב של השחקן: מי שנהג בו במשימה, אחרת החונה הקרוב
function findCar(M, E, at, r) {
  const V = E.api('vehicles'), p = E.pos();
  const own = [p.vid, ...[...(M.touched || [])].reverse()];
  for (const id of own) { const v = id && V.get(id); if (usable(E, v) && D(v, at) < r) return id; }
  return V.nearest(at.x, at.z, r, (v) => usable(E, V.get(v.id))) || null;
}
// איפה הרכב חונה: לאורך המדרכה, צד הנהג אל הרחוב, המנוע מול אמצע הפתח
function parkPose(E, vid, s) {
  const sp = specOf(E, vid), G = garageFront(E);
  if (!G) { const q = E.place(s.at, 'road') || E.pos(); return { x: q.x, z: q.z, heading: q.heading || 0 }; }
  const f = G.f, h = f.h + HALF, out = 1.05 + 1.25 + (sp.w || 1.85) / 2, back = (sp.len || 4.8) / 2 - 0.9;
  return { x: f.x + f.nx * out - fwdX(h) * back, z: f.z + f.nz * out - fwdZ(h) * back, heading: Math.atan2(Math.sin(h), Math.cos(h)) };
}
function shutterOpen(E) { const G = garageFront(E); if (G) { G.want = 1; G.lock.visible = false; if (G.wipe < 1) setWipe(1); } return G; }
const W2 = (o, x, z) => ({ x: o.x + Math.cos(o.h) * x - fwdX(o.h) * z, z: o.z + Math.sin(o.h) * x - fwdZ(o.h) * z }); // מקומי → עולם

// המכסה הפתוח ותא המנוע, לפי הקו של הרכב
function hoodMesh(L, W, color) {
  const g = new THREE.Group(), src = new THREE.Group(), dk = C.dark(), st = C.steel(), w = W * 0.78, l = Math.hypot(L.len, L.y1 - L.y0);
  put(src, box(w, 0.03, l, mat('#0e1012', { r: 0.95, m: 0 })), 0, 0.012, l / 2);
  for (const s of [-1, 1]) put(src, box(0.035, 0.05, l, dk), (s * w) / 2, 0.02, l / 2);
  put(src, box(w, 0.05, 0.04, dk), 0, 0.02, 0.02);
  put(src, box(0.2, 0.13, 0.17, dk), w * 0.37, 0.08, l - 0.17); put(src, box(0.2, 0.02, 0.17, C.red()), w * 0.37, 0.15, l - 0.17);
  put(src, box(0.16, 0.1, 0.14, mat('#cfd6d2', { r: 0.6, m: 0 })), -w * 0.37, 0.07, l - 0.16); put(src, rod(0.03, 0.03, mat('#2f6fb0', { r: 0.5 }), 10), -w * 0.37, 0.135, l - 0.16);
  const bay = bake(src); g.add(bay);
  const piv = new THREE.Group(); piv.position.set(0, 0.03, l); g.add(piv);
  put(piv, box(W * 0.8, 0.03, l, mat(color, { m: 0.35, r: 0.4 })), 0, 0.012, -l / 2);
  put(piv, box(W * 0.7, 0.02, l * 0.86, mat('#2b2e33', { r: 0.95, m: 0 })), 0, -0.012, -l / 2);
  const bar = cyl(0.011, 1, st); beam(bar, { x: w * 0.44, y: 0.02, z: l * 0.42 }, { x: w * 0.44, y: 0.03 + Math.sin(1.05) * l * 0.5, z: l - Math.cos(1.05) * l * 0.5 }, 0.011); g.add(bar);
  g.name = 'story-hood';
  g.position.set(0, L.y0, L.z0); g.rotation.x = -Math.atan2(L.y1 - L.y0, L.len);
  const set = (k) => { piv.rotation.x = 1.05 * smooth(k); bay.visible = k > 0.05; bar.visible = k > 0.97; g.visible = k > 0.01; };
  set(0);
  return { group: g, set, dispose() { g.removeFromParent(); bay.traverse((q) => { for (const x of q.userData.own || []) x.dispose(); }); } };
}
function clearSpot(E, vid, pose) {
  const V = E.api('vehicles'), a = { x: pose.x, z: pose.z, h: pose.heading };
  for (let k = 0; k < 4; k++) {
    const id = V.nearest(pose.x, pose.z, 5.4, (v) => v.id !== vid), v = id && V.get(id);
    if (!v) return;
    if (v.driver === 'ai' || E.isTrafficAi(id)) V.despawn(id); // רכב תנועה שעומד בדיוק שם
    else { const q = W2(a, -1.2, 9 + k * 6); V.teleport(id, { x: q.x, z: q.z, heading: pose.heading }); }
  }
}
// גם לפני החרטום: שם עומדים הארגז והמנוף, ומשם מצלמים (רכב חונה כיסה את הארגז וחצי מהתמונה)
function clearNose(E, vid, pose, L) {
  const V = E.api('vehicles'), a = { x: pose.x, z: pose.z, h: pose.heading };
  for (const f of [2.4, 5.6]) for (let k = 0; k < 3; k++) {
    const c = W2(a, -0.6, -(L / 2 + f)), id = V.nearest(c.x, c.z, 3.6, (v) => v.id !== vid), v = id && V.get(id);
    if (!v) break;
    if (v.driver === 'ai' || E.isTrafficAi(id)) V.despawn(id);
    else { const q = W2(a, -1.2, 10 + k * 6); V.teleport(id, { x: q.x, z: q.z, heading: pose.heading }); }
  }
}
// הרכב נעלם (או שבאו באופנוע / משאית) — רכב של המוסך
function pickCar(M, s, st, E, at) {
  const V = E.api('vehicles');
  let vid = st.vid && usable(E, V.get(st.vid)) ? st.vid : findCar(M, E, at, 45);
  if (!vid) { const q = parkPose(E, null, s); clearSpot(E, null, q); vid = V.spawn('sedan', q, { driver: 'none' }); }
  st.vid = vid && V.get(vid) ? vid : null;
  return st.vid;
}
function stage(M, s, st, E) {
  stageOff(true);
  const V = E.api('vehicles'), G = shutterOpen(E), at = G ? G.f : E.pos();
  const vid = pickCar(M, s, st, E, at);
  if (!vid) return false;
  const pose = parkPose(E, vid, s);
  clearSpot(E, vid, pose);
  V.teleport(vid, pose);
  quiet(() => V.setControls(vid, { throttle: 0, steer: 0, brake: 1, handbrake: 1 }));
  quiet(() => install.effect(M, { effect: 'consumePlaced' }, { vid }, E)); // הקופסאות שהובאו נפתחות: הארגז והבלמים שלנו במקומן
  const sp = specOf(E, vid), L = sp.len || 4.8, W = sp.w || 1.85, Ht = sp.h || 1.5;
  const obj = V.object3d(vid), shell = shellOf(obj), hl = hoodLine(shell, -L / 2);
  const o = { E, vid, x: pose.x, z: pose.z, h: pose.heading, L, W, front: -L / 2, t: 0 };
  o.zE = hl.z0 + clamp(hl.len * 0.52, 0.42, 0.7); // אמצע תא המנוע, והגובה של המשטח שם
  clearNose(E, vid, pose, L);
  o.nose = lerp(hl.y0, hl.y1, (o.zE - hl.z0) / hl.len) + 0.02;
  o.r = 0.33; o.wx = -(W / 2 - 0.13); o.wz = -(sp.wb || L * 0.58) / 2;
  wheelFind(o, obj); // המידות האמיתיות של הגלגל
  o.y = groundY(E, pose.x, pose.z);
  const g = (o.g = sceneGroup(E, 'story-garage-build'));
  g.position.set(o.x, o.y, o.z); g.rotation.y = -o.h;
  const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  o.H = Math.max(2.85, Ht + 1.2, o.nose + 2.05);
  o.hoist = add(new THREE.Group(), 0, 0, o.zE); o.hoist.add(hoistMesh(W / 2 + 0.42, o.H));
  // השרשרת: חוליות (InstancedMesh) מהעגלה אל הוו
  const lg = new THREE.TorusGeometry(0.03, 0.0085, 4, 6); lg.scale(0.72, 1.25, 1);
  o.chain = new THREE.InstancedMesh(lg, C.iron(), 34); o.chain.userData.own = [lg, o.chain]; o.chain.frustumCulled = false;
  const mx = new THREE.Matrix4(), ro = new THREE.Matrix4();
  for (let i = 0; i < 34; i++) { ro.makeRotationY(i % 2 ? HALF : 0); mx.makeTranslation(0, -i * 0.06, 0).multiply(ro); o.chain.setMatrixAt(i, mx); }
  o.chain.position.y = o.H - 0.27; o.hoist.add(o.chain);
  o.hook = hookMesh(); o.hoist.add(o.hook);
  o.sling = slingMesh(); o.hook.add(o.sling);
  // המנוע והברגים; המקום הסופי — חצי שקוע מתחת למשטח של התא
  o.eng = add(engineMesh(), 0, 0, o.zE);
  o.yLow = o.nose - 0.29; o.yHigh = o.nose + 0.72;
  o.bolts = BOLT_X.map((x) => { const b = boltMesh(); b.position.set(x, BOLT_Y, BOLT_Z); o.eng.add(b); return b; });
  o.wrench = wrenchMesh(); o.eng.add(o.wrench);
  o.cx = 0.4; o.cz = o.front - 1.9; o.crate = add(crateMesh(), o.cx, 0, o.cz, 0);
  // הגלגל הקדמי השמאלי כבר למטה: על הקרקע, הרכב על מגבה, הדיסק והקליפר על סמרטוט
  const rag = (o.rag = box(0.62, 0.012, 0.5, C.rag())); rag.castShadow = false; add(rag, o.wx - 0.52, 0.008, o.wz - 1.24, 0.2);
  o.jack = add(jackMesh(o.r * 0.6), -(W / 2 - 0.16), 0, o.wz + o.r + 0.24);
  const hub = new THREE.Group(); put(hub, rod(0.075, 0.12, C.iron(), 12), 0.05, 0, 0, 0, 0, HALF); put(hub, rod(0.035, 0.18, C.steel(), 10), 0, 0, 0, 0, 0, HALF); put(hub, rod(o.r * 0.7, 0.03, C.dark(), 18), 0.13, 0, 0, 0, 0, HALF);
  o.hub = add(bake(hub), o.wx, o.r, o.wz);
  o.disc = add(discMesh(o.r * 0.66), 0, 0, 0); o.cal = add(caliperMesh(o.r * 0.66), 0, 0, 0);
  if (obj) { o.hood = hoodMesh(hl, W, shell ? '#' + shell.material.color.getHexString() : '#2f6fb0'); obj.add(o.hood.group); }
  for (const q of [o.hook, o.wrench, o.jack, o.hub, o.disc, o.cal, ...o.bolts]) q.traverse((m) => { m.castShadow = false; }); // חלקים קטנים — בלי מעבר צל
  o.k = 0; o.kWant = 1; o.low = st.low || 0; o.roll = st.sub === 'engine' || st.sub === 'bolts' ? 0 : 1; o.rollWant = o.roll;
  o.free = st.low >= 1 ? 1 : 0; o.brk = st.brk || 0; o.wheel = st.wheel || 0; o.bolt = st.bolt || 0; o.tq = 0;
  o.rg = o.low > 0 || st.sub !== 'engine' || st.rigged ? 1 : 0; // הרכבת המתקן: רק בפעם הראשונה
  o.offWant = st.sub === 'brakes' || st.sub === 'start' ? 1 : 0; o.off = o.offWant; // הגלגל יורד רק כשמגיעים לבלמים
  S = o;
  o.fx = addFx({ frame: (dt) => frame(o, dt) });
  crewUp(o, st);
  return true;
}
// מה שזז בין הפריימים (הציור בלבד — הלוגיקה ב-tick)
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4();
function frame(o, dt) {
  if (o !== S) return;
  o.t += dt;
  if (o.rg < 1) o.rg = Math.min(1, o.rg + dt / RIG);
  o.off += clamp(o.offWant - o.off, -dt, dt / 0.9);
  o.k += clamp((o.rg < 0.55 ? 0 : o.kWant) - o.k, -dt * 1.3, dt * 1.1); if (o.hood) o.hood.set(o.k);
  o.eng.visible = o.k > 0.02 || o.rg < 1;
  if (o.linger) lingerTick(o, dt);
  if (o !== S) return;
  const y = lerp(o.yHigh, o.yLow, smooth(o.low)) - (o.low >= 1 ? (1 - o.k) * 0.32 : 0); // המכסה נסגר — המנוע נעלם מתחתיו
  const sway = (1 - o.low) * 0.028;
  o.eng.position.set(Math.sin(o.t * 1.5) * sway, y, o.zE); o.eng.rotation.set(0, Math.sin(o.t * 0.9) * sway * 3, Math.sin(o.t * 1.5) * sway * 0.8);
  // אחרי הנחיתה: הרצועות משתחררות והוו עולה; אחרי הברגים המנוף נדחף אחורה, מעל הגג
  if (o.low >= 1) o.free = Math.min(1, o.free + dt * 0.9);
  o.roll += clamp(o.rollWant - o.roll, -dt, dt * 0.55);
  o.sling.visible = o.free <= 0;
  o.hook.position.set(o.free > 0 ? 0 : o.eng.position.x, lerp(y + 0.97, o.H - 0.42, smooth(o.free)), 0);
  o.hoist.position.z = o.zE + smooth(o.roll) * (o.L * 0.62);
  // לפני הכול — המתקן מורכב מול העיניים: נפתח מעל הארגז, השרשרת מרימה את המנוע, והמנוף מתגלגל איתו אל הרכב
  if (o.rg < 1) {
    const a = smooth(clamp(o.rg / 0.27, 0, 1)), b = smooth(clamp((o.rg - 0.32) / 0.3, 0, 1)), c = smooth(clamp((o.rg - 0.64) / 0.34, 0, 1));
    o.eng.position.set(lerp(o.cx, 0, c), lerp(0.36, o.yHigh, b), lerp(o.cz, o.zE, c)); o.eng.rotation.set(0, 0, 0);
    o.hoist.position.z = lerp(o.cz, o.zE, c); o.hoist.scale.y = lerp(0.16, 1, a);
    o.chain.visible = o.hook.visible = a >= 1; o.sling.visible = b > 0;
    o.hook.position.set(o.eng.position.x, lerp(o.H - 0.42, o.eng.position.y + 0.97, clamp((o.rg - 0.27) / 0.05, 0, 1)), 0); o.chain.position.x = o.hook.position.x;
  } else if (o.rgd !== 1) { o.rgd = 1; o.hoist.scale.y = 1; o.chain.position.x = 0; o.chain.visible = o.hook.visible = true; }
  o.chain.count = clamp(Math.floor((o.H - 0.27 - o.hook.position.y - 0.08) / 0.06) + 1, 1, 34);
  // המפתח על הבורג הנוכחי
  o.wrench.visible = o.low >= 1 && o.bolt < 3 && o.kWant > 0;
  if (o.wrench.visible) { o.wrench.position.set(BOLT_X[o.bolt], BOLT_Y + 0.025, BOLT_Z); o.wrench.rotation.y = 0.72 - (o.tq / MAX) * 0.85; }
  for (let i = 0; i < 3; i++) o.bolts[i].position.y = BOLT_Y + (i < o.bolt ? 0 : i === o.bolt ? 0.016 * (1 - o.tq / MAX) : 0.018);
  // הבלמים: מהסמרטוט אל הציר, ואז הקליפר
  fly(o.disc, clamp(o.brk / 0.55, 0, 1), o.wx - 0.42, 0.035, o.wz - 1.22, o.wx - 0.015, o.r, o.wz);
  fly(o.cal, clamp((o.brk - 0.45) / 0.55, 0, 1), o.wx - 0.64, 0.065, o.wz - 1.28, o.wx - 0.015, o.r, o.wz);
  wheelOff(o);
  const on = wheelK(o) < 1 && o.wheel < 1;
  o.rag.visible = o.offWant > 0; o.jack.visible = on; o.hub.visible = on; o.disc.visible = on; o.cal.visible = on;
}
function fly(m, k, x0, y0, z0, x1, y1, z1) {
  const a = smooth(clamp(k / 0.7, 0, 1)), b = smooth(clamp((k - 0.6) / 0.4, 0, 1)), px = x1 - 0.3; // קודם מול הציר, ואז פנימה
  m.position.set(lerp(lerp(x0, px, a), x1, b), lerp(y0, y1, a), lerp(z0, z1, a));
  m.rotation.set(0, 0, HALF * (1 - a));
}
// הגלגל הקדמי השמאלי: דורסים את המטריצה שלו (vehicles כותב אותה בכל פריים; frameJobs רץ אחריו)
function wheelFind(o, obj) {
  if (!obj) return false;
  if (o.obj !== obj) { o.obj = obj; o.inst = obj.children.find((c) => c.isInstancedMesh && c.count === 4) || null; o.idx = -1; }
  const I = o.inst;
  if (!I) return false;
  if (o.idx < 0) for (let i = 0; i < 4; i++) {
    I.getMatrixAt(i, _m);
    const e = _m.elements;
    if (e[12] < -0.2 && e[14] < -0.2) { o.idx = i; o.base = _m.clone().makeRotationY(Math.PI).setPosition(e[12], e[13], e[14]); o.wx = e[12]; o.wz = e[14]; if (e[13] > 0.15) o.r = e[13]; }
  }
  return o.idx >= 0;
}
// כמה הגלגל במקומו: עד הבלמים הוא על הרכב, אז יורד, ובסוף חוזר
const wheelK = (o) => (o.wheel > 0 ? o.wheel : 1 - o.off);
function wheelOff(o) {
  if (wheelK(o) >= 1 || !wheelFind(o, quiet(() => o.E.api('vehicles').object3d(o.vid)))) return;
  const I = o.inst;
  // שוכב על הצד ליד הרכב → מתגלגל חזרה למקום
  const w = wheelK(o), k = smooth(clamp(w / 0.7, 0, 1)), n = smooth(clamp((w - 0.55) / 0.45, 0, 1)), e = o.base.elements;
  _m.copy(o.base); _m.setPosition(0, 0, 0);
  _r.makeRotationZ(-HALF * (1 - k)); _r.multiply(_m);
  _r.setPosition(lerp(lerp(e[12] - 0.62, e[12] - 0.34, k), e[12], n), lerp(0.14, e[13], k), lerp(e[14] + 1.12, e[14], k));
  I.setMatrixAt(o.idx, _r); I.instanceMatrix.needsUpdate = true;
}
// אחרי שסיימנו: הבמה נשארת (לא נעלמת מול העיניים) עד שיוסף מתרחק
function lingerTick(o, dt) {
  if ((o.lt = (o.lt || 0) + dt) < 0.5) return;
  o.lt = 0;
  const p = quiet(() => o.E.pos()), v = quiet(() => o.E.api('vehicles').get(o.vid));
  if (o.hood && (o.k <= 0 || !v)) { o.hood.dispose(); o.hood = null; }
  if (!p || D(p, o) > 60) stageOff(true);
}
function stageOff(crew) {
  const o = S;
  if (!o) return;
  S = null;
  removeFx(o.fx);
  if (o.hood) quiet(() => o.hood.dispose());
  quiet(() => o.g.userData.dispose());
  if (crew) crewOff(o);
}

// ---------- הצוות ----------
const spotOf = (o, id) => (id === 'shabtai' ? { x: o.W / 2 + 0.62, z: o.zE + 0.1 } : { x: -(o.W / 2 + 0.72), z: o.zE + 1.0 });
function crewUp(o, st) {
  const E = o.E, N = npcOf(E);
  if (!N) return;
  // יוני החבר לדרך — עכשיו הוא עובד במוסך; בסוף הוא חוזר ללכת עם יוסף
  if (N.companion) { quiet(() => { if (N.get('yoni')) N.despawn('yoni'); N.companion({ with: false }); }); o.comp = true; }
  o.crew = {};
  for (const id of CREW) {
    const q = spotOf(o, id), w = W2(o, q.x, q.z), c = W2(o, 0, o.zE);
    if (N.spawn(id, { x: w.x, z: w.z, heading: headingOf(c.x - w.x, c.z - w.z) })) o.crew[id] = { talk: false };
  }
  o.look = 0;
  if (st.sub === 'brakes' || st.sub === 'start') crewMove(o);
}
// לבלמים יוני עובר לצד של שבתאי ומפנה את הגלגל (קורה בדיוק בחיתוך המצלמה)
function crewMove(o) {
  const N = npcOf(o.E), w = W2(o, o.W / 2 + 0.3, o.front - 0.5), c = W2(o, -o.W / 2, o.front + 0.6);
  if (N && o.crew && o.crew.yoni) N.spawn('yoni', { x: w.x, z: w.z, heading: headingOf(c.x - w.x, c.z - w.z) });
}
function crewTick(o, st, dt) {
  const E = o.E, N = npcOf(E);
  if (!N || !o.crew) return;
  const cur = E.speaking ? E.speaking() : null, p = E.pos();
  for (const id in o.crew) {
    const c = o.crew[id], on = !!(cur && cur.char === id);
    if (on !== c.talk) { c.talk = on; N.talk(id, on); }
  }
  // מסתכלים על יוסף, ומדי פעם על המנוע
  if ((o.look -= dt) <= 0) {
    o.look = 1.1; o.lk = (o.lk || 0) + 1;
    const e = W2(o, 0, o.zE);
    for (const id in o.crew) { if (!o.crew[id].talk && o.lk % 3 === (id === 'yoni' ? 0 : 1) && st.sub !== 'brakes') N.lookAt(id, e.x, o.y + o.nose + 0.2, e.z); else N.lookAt(id, p.x, null, p.z); }
  }
}
function crewOff(o) {
  const N = npcOf(o.E);
  if (N && o.crew) for (const id in o.crew) quiet(() => { const g = N.get(id); if (g && D(g, o) < 14 && !g.rider) N.despawn(id); });
  o.crew = null;
  compBack(o);
}
function compBack(o) { if (o.comp) { o.comp = false; const N = npcOf(o.E); quiet(() => { N.follow('yoni', null); if (N.wave) N.wave('yoni', false); N.companion({ with: true }); }); if (o.crew) delete o.crew.yoni; } }

// ---------- העבודה: איפה עומדים, לאן מסתכלים, ומה המצלמה רואה ----------
function workSpot(o, sub) {
  if (sub === 'brakes') return { x: o.wx - 0.74, z: o.wz + 0.06, lx: o.wx, lz: o.wz };
  if (sub === 'start' || sub === 'go') return { x: -(o.W / 2 + 0.5), z: o.wz + 1.25, lx: 0, lz: o.wz + 1.25 };
  const x = sub === 'bolts' ? BOLT_X[Math.min(o.bolt, 2)] : 0; // מול הבורג: הידיים על ידית המפתח
  return { x, z: o.front - 0.47, lx: x, lz: 0 };
}
const HINT = { engine: ['הנמך את המנוע', 'החזק'], bolts: ['הדק את הבורג', 'החזק, ושחרר על 40'], brakes: ['הרכב את הבלמים', 'החזק'], start: ['התנע', 'לחץ'] };
const POSE = { engine: 'pull', bolts: 'work', brakes: 'inspect', start: 'give' };
function shotOf(o, sub) {
  const f = o.front;
  if (sub === 'rig') return [-4.3, 2.2, f - 4.7, 0.15, 1.2, f - 0.7, 52];
  if (sub === 'open') return [-3.5, 2.15, f - 2.5, 0.05, 1.15, o.zE, 48];
  if (sub === 'engine') return [-2.55, 2.0, f - 1.75, 0.05, o.nose + 0.45, o.zE, 50];
  if (sub === 'bolts') return [-1.3, o.nose + 0.85, f - 0.72, 0.16, o.nose + 0.17, o.zE - 0.2, 47];
  if (sub === 'brakes') return [o.wx - 1.75, 0.98, o.wz - 1.75, o.wx - 0.15, 0.4, o.wz + 0.08, 46];
  return [-3.3, 1.5, f - 3.1, -0.25, 0.95, f + 1.3, 47];
}
function cut(o, sub) {
  const [x, y, z, lx, ly, lz, fov] = shotOf(o, sub), a = W2(o, x, z), b = W2(o, lx, lz);
  player(o.E).cameraCut({ x: a.x, y: o.y + y, z: a.z, lx: b.x, ly: o.y + ly, lz: b.z, fov, duration: 60, then: 'hold' });
}
function engage(M, st, E) {
  const o = S, w = workSpot(o, st.sub), a = W2(o, w.x, w.z), b = W2(o, w.lx, w.lz), P = player(E);
  P.teleport(a.x, a.z, headingOf(b.x - a.x, b.z - a.z));
  P.setAction(POSE[st.sub] || null, { prop: null });
  cut(o, st.sub);
  st.on = true; st.phase = 'work'; st.away = 0; st.left = false; st.hold = false; st.near = true;
  if (st.sub === 'bolts') dialShow();
  M.dirty = true;
}
function lock(st, E, on) { if (!!st.locked !== on) { st.locked = on; player(E).setControlEnabled(!on); } }
// ההנחיה שליד הפעולה (במקום "F — המוסך של טורבו" של תפריט המקום)
function hint(st, E, text, sub) { const k = text ? text + '|' + sub : ''; if (k !== (st.hk || '')) { st.hk = k; quiet(() => E.api('ui').prompt(text ? { keys: sub ? [KEY()] : [], text, sub, small: true } : null)); } }
function release(M, st, E) {
  dialHide(); lock(st, E, false); hint(st, E, null);
  st.phase = 'walk'; st.hold = false;
  if (!st.on) return;
  st.on = false;
  const P = player(E);
  P.setAction(null, { prop: null }); P.cameraCut(null);
  if (M) M.dirty = true;
}
const distTo = (st, E) => { const w = workSpot(S, st.sub), a = W2(S, w.x, w.z); return D(E.pos(), a); };
const holding = (st, E) => st.hold && (st.auto || E.actionDown());

const RUN = {
  // המנוע יורד כל עוד מחזיקים
  engine(M, s, st, E, dt) {
    if (holding(st, E)) {
      st.low = Math.min(1, st.low + dt / LOWER);
      if ((st.ck = (st.ck || 0) - dt) <= 0) { st.ck = 0.26; snd(E, 'click', 0.55, 0.75 + (Math.floor(st.low * 40) % 3) * 0.06); }
      const pc = Math.round(st.low * 20); if (pc !== st.pc) { st.pc = pc; M.dirty = true; }
      if (st.low > 0.72 && !st.said) { st.said = 1; speak(M, s, E, 0, 2); }
      if (st.low >= 1) { snd(E, 'clank', 0.9); E.emit('mission:action', { id: M.id, step: s.id, action: 'engine', prop: 'engine' }); st.sub = 'bolts'; st.hold = false; st.bt = null; S.free = 0.01; engage(M, st, E); }
    } else if (st.hold) { st.hold = false; snd(E, 'clank', 0.35); M.dirty = true; }
    S.low = st.low;
  },
  // מפתח המומנט: מחזיקים — עולה; משחררים על 40
  bolts(M, s, st, E, dt) {
    const b = st.bt || (st.bt = { v: 0, miss: 0, msg: '', cls: '', wait: 0 }), B = BOLTS[st.bolt], tol = b.miss >= 4 ? 6 : b.miss >= 2 ? 4 : 2;
    if (b.wait > 0) { // הבורג סגור — רגע של שמחה, והלאה
      b.wait -= dt;
      if (b.wait <= 0) {
        st.bolt++; S.bolt = st.bolt; S.tq = 0;
        st.bt = null;
        if (st.bolt >= 3) { dialHide(); S.rollWant = 1; S.roll = 0.4; crewMove(S); S.offWant = 1; snd(E, 'whoosh', 0.35); st.sub = 'brakes'; }
        engage(M, st, E);
        return;
      }
      return dialSet({ i: st.bolt, v: b.v, tol, msg: b.msg, cls: b.cls });
    }
    const down = holding(st, E);
    if (down) {
      b.v = Math.min(MAX, b.v + B.v * dt); b.msg = ''; b.cls = '';
      if (Math.floor(b.v / 4) !== b.tk) { b.tk = Math.floor(b.v / 4); snd(E, 'click', 0.5, 0.8 + b.v / 90); }
    }
    if (st.hold && (!down || (st.auto && b.v >= GOAL) || b.v >= MAX)) {
      st.hold = false; M.dirty = true;
      const v = b.v;
      if (Math.abs(v - GOAL) <= tol) {
        b.msg = Math.abs(v - GOAL) < 0.75 ? 'ארבעים בדיוק!' : 'מהודק!'; b.cls = 'ok'; b.wait = 0.75;
        snd(E, 'clank', 0.8, 1.2); snd(E, 'ding', 0.8);
        E.emit('mission:action', { id: M.id, step: s.id, action: 'bolt', prop: 'wrench', n: st.bolt + 1 });
        if (st.bolt === 0) speak(M, s, E, 2, 4); else if (st.bolt === 1) speak(M, s, E, 4, 6);
      } else if (v < 6) { b.msg = `החזק ${KEY()} ושחרר על 40`; b.cls = ''; } // רק נגיעה — לא נחשב
      else { b.miss++; b.msg = v > GOAL ? `${Math.round(v)} — יותר מדי, שוב` : `${Math.round(v)} — עוד קצת, שוב`; b.cls = 'bad'; snd(E, 'gearShift', 0.7); snd(E, 'pop', 0.3, 0.7); }
    }
    if (!down && !(b.wait > 0) && b.v > 0) b.v = Math.max(0, b.v - dt * 170); // המחוג חוזר
    S.tq = b.v;
    dialSet({ i: st.bolt, v: b.v, tol, msg: b.msg || (down ? '' : `החזק ${KEY()} ושחרר על 40`), cls: b.cls });
  },
  brakes(M, s, st, E, dt) {
    if (st.brk >= 1) { // הגלגל חוזר למקום לבד
      st.wheel = Math.min(1, st.wheel + dt / 1.0); S.wheel = st.wheel;
      if (st.wheel >= 1) { snd(E, 'clank', 0.9); st.sub = 'start'; engage(M, st, E); }
      return;
    }
    if (holding(st, E)) {
      const a = st.brk; st.brk = Math.min(1, st.brk + dt / BRAKE);
      if ((a < 0.55 && st.brk >= 0.55) || st.brk >= 1) snd(E, 'clank', 0.7, 1.1);
      if (st.brk >= 1) { st.hold = false; E.emit('mission:action', { id: M.id, step: s.id, action: 'brakes', prop: 'brakes' }); }
      const pc = Math.round(st.brk * 10); if (pc !== st.pc) { st.pc = pc; M.dirty = true; }
    } else if (st.hold) { st.hold = false; M.dirty = true; }
    S.brk = st.brk;
  },
  start() {},
  // מתניע: אורות, אדים קלים, המכסה נסגר ויוני קופץ
  go(M, s, st, E, dt) {
    const V = E.api('vehicles'), a = st.t; st.t += dt;
    const at = (t) => a <= t && st.t > t;
    if (at(0.55)) {
      snd(E, 'pop', 0.5); st.motor = quiet(() => E.api('audio').play('motor', { loop: true, volume: 0.9 }));
      V.setLights(st.vid, true); if (V.setSteam) V.setSteam(st.vid, true);
      install.effect(M, { effect: 'upgrade' }, { vid: st.vid }, E); M.built = st.vid;
      if (s.done) E.notify(s.done, { kind: 'ok' });
      E.emit('mission:action', { id: M.id, step: s.id, action: 'install', prop: null });
      player(E).setAction(null, { prop: null });
      jump(E);
    }
    if (at(1.1)) { S.kWant = 0; snd(E, 'cheer', 0.35); }
    if (at(1.9)) { if (V.setSteam) V.setSteam(st.vid, false); snd(E, 'clank', 0.8, 0.8); }
    if (st.t >= GO) { st.fin = true; return 'done'; }
    return null;
  },
};
function jump(E) {
  const o = S, N = npcOf(E), g = N && N.get('yoni');
  if (!g || !N.follow) return;
  const q = { x: g.x, z: g.z, y: groundY(E, g.x, g.z) }, p = E.pos(), h = headingOf(p.x - q.x, p.z - q.z), t0 = o.t;
  if (N.wave) N.wave('yoni', true);
  N.follow('yoni', () => { const t = o.t - t0; return { x: q.x, z: q.z, y: q.y + (t < 1.9 ? Math.abs(Math.sin(t * 5)) * 0.24 : 0), heading: h, state: 'stand' }; });
}
// השורות המוקלטות, קבוצה בכל פעם (פעם אחת בשלב)
function speak(M, s, E, a, b) { const l = (s.lines || []).slice(a, b); if (l.length) E.say(M, { kind: 'scene', lines: l }); }

// הרכב שלנו נעלם / זז: בונים את הבמה מחדש באותו שלבון
function carOk(st, E) { const v = S && E.api('vehicles').get(st.vid); return !!v && D(v, S) < 1.6; }

const garage_build = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.phase = 'walk'; st.mode = 'come'; st.sub = 'engine'; st.t = 0;
    st.low = 0; st.bolt = 0; st.brk = 0; st.wheel = 0;
    st.at = E.place(s.at, 'road') || E.pos();
    const G = shutterOpen(E);
    st.door = G ? { x: G.f.x + G.f.nx * 5, z: G.f.z + G.f.nz * 5 } : st.at;
    garage_build.come(M, st, E);
  },
  // כבר ברגל ליד המוסך והרכב שם — מתחילים מיד; אחרת מביאים את הרכב
  come(M, st, E) {
    const p = E.pos();
    st.mode = 'come'; st.phase = 'walk'; st.t = 0;
    if (!p.vid && D(p, st.door) < 45 && findCar(M, E, st.door, 45)) { st.req = null; garage_build.fade(st, E); } else st.req = { vehicle: true };
    M.dirty = true;
  },
  fade(st, E) { st.mode = 'fade'; st.t = 0; st.req = null; st.dark = true; E.api('ui').fade(true, 260); },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (st.mode === 'come') {
      if (!p.vid || D(p, st.door) > 24 || p.kmh > 5) return null;
      st.vid = p.vid; st.mode = 'out'; st.t = 0; st.req = null;
      quiet(() => E.api('vehicles').setControls(p.vid, { brake: 1, handbrake: 1 }));
      player(E).exit(); M.dirty = true;
      return null;
    }
    if (st.mode === 'out') { // יוסף יוצא מהרכב
      st.t += dt;
      if (E.pos().vid) { if (st.t > 1 && !(st.tryT > st.t)) { st.tryT = st.t + 1; player(E).exit(true); } return null; }
      if (st.t > 1.2) garage_build.fade(st, E);
      return null;
    }
    if (st.mode === 'fade') {
      st.t += dt;
      if (st.t < 0.32) return null;
      if (p.vid) player(E).exit(true);
      const vid = pickCar(M, s, st, E, st.door); // רכב חדש — מחכים (במסך השחור) שהמודל שלו ייבנה
      if (vid && st.t < 2 && !shellOf(E.api('vehicles').object3d(vid))) return null;
      const ok = stage(M, s, st, E);
      st.dark = false; E.api('ui').fade(false, 420);
      if (!ok) { garage_build.come(M, st, E); return null; }
      st.mode = 'run'; st.t = 0; st.intro = S.rg < 1 ? RIG + 0.5 : st.seen ? 0.01 : 1.5; st.seen = true;
      engage(M, st, E); player(E).setAction(null, { prop: null }); dialHide(); cut(S, S.rg < 1 ? 'rig' : 'open'); lock(st, E, true); hint(st, E, S.rg < 1 ? 'מרכיבים את המנוף' : 'פותחים את המכסה', ''); snd(E, S.rg < 1 ? 'ratchet' : 'doorOpen', 0.6);
      return null;
    }
    // ---- עובדים ----
    if (p.vid) { if (st.on) release(M, st, E); st.req = { foot: true }; M.dirty = true; return null; }
    st.req = null;
    if (!carOk(st, E)) {
      release(M, st, E);
      const v = E.api('vehicles').get(st.vid);
      if (D(p, st.door) < 45) { if (!v) st.vid = null; garage_build.fade(st, E); } else { stageOff(true); garage_build.come(M, st, E); }
      return null;
    }
    crewTick(S, st, dt);
    if (st.intro > 0) {
      st.intro -= dt;
      if (S.rg < 1 || !st.rigged) { const q = S.rg < 0.3 ? 1 : S.rg < 0.63 ? 2 : S.rg < 1 ? 3 : 4; if (q !== st.rq) { st.rq = q; if (q === 2) { snd(E, 'clank', 0.7); hint(st, E, 'מוציאים את המנוע מהארגז', ''); } else if (q === 3) { snd(E, 'reel', 0.5); hint(st, E, 'והוא מתגלגל אל הרכב', ''); } else if (q === 4) { st.rigged = true; hint(st, E, 'פותחים את המכסה', ''); snd(E, 'doorOpen', 0.5); } M.dirty = true; } }
      if (st.intro <= 0) { st.rigged = true; S.rg = 1; engage(M, st, E); }
      return null;
    }
    if (st.sub === 'go') { lock(st, E, true); hint(st, E, 'הוא מתניע!', ''); return RUN.go(M, s, st, E, dt); }
    const d = distTo(st, E);
    if (!st.on) {
      if (d > 1.5) st.left = false; // התרחק — כשיחזור נתחיל מיד
      if (d < 1.05 && !st.left) engage(M, st, E);
      const near = d < 2.2; if (near !== st.near) { st.near = near; M.dirty = true; }
      return null;
    }
    // כפתורי ההליכה משחררים את השחקן (אף פעם לא תקועים)
    const I = E.input, mv = I && I.axis ? Math.abs(I.axis('x')) + Math.abs(I.axis('y')) : 0;
    st.away = mv && !st.hold ? st.away + dt : 0;
    if (st.away > 0.3 || d > 3) { release(M, st, E); st.left = true; st.near = d < 2.2; return null; }
    // F כבר לחוץ (החזיק בזמן שהרכיבו את המנוף) — מתחילים, ולא מחכים שישחרר וילחץ שוב. בברגים צריך לחיצה חדשה לכל בורג
    if (!E.actionDown()) st.used = false;
    else if (!st.hold && !st.used && (st.sub === 'engine' || (st.sub === 'brakes' && st.brk < 1))) garage_build.interact(M, s, st, E);
    const sub0 = st.sub;
    RUN[st.sub](M, s, st, E, dt);
    lock(st, E, st.hold);
    if (st.sub !== sub0) st.used = true;
    const h = HINT[st.sub];
    if (h && st.on) hint(st, E, h[0], h[1]);
    return null;
  },
  interact(M, s, st, E) {
    if (st.mode !== 'run') return st.mode === 'fade' || st.mode === 'out';
    if (st.intro > 0 && st.sub !== 'go') { if (S && st.t !== null) st.intro = Math.min(st.intro, 0.01); return true; } // F — מדלגים על ההרכבה
    if (st.sub === 'go') return true;
    if (!S || E.pos().vid) return false;
    if (!st.on) { if (distTo(st, E) > 2.2) return false; engage(M, st, E); }
    if (st.sub === 'start') { st.sub = 'go'; st.t = 0; snd(E, 'gearShift', 0.8); M.dirty = true; return true; }
    if (st.hold || (st.sub === 'brakes' && st.brk >= 1) || (st.bt && st.bt.wait > 0)) return true;
    st.hold = true; st.auto = !E.actionDown(); // לחיצה של בדיקה, בלי מקש לחוץ — ממשיך לבד
    if (st.sub === 'bolts' && st.bt) st.bt.v = 0;
    M.dirty = true;
    return true;
  },
  target(M, s, st, E) {
    if (st.mode === 'come') return { x: st.door.x, z: st.door.z, radius: 14, label: 'המוסך' };
    if (st.mode !== 'run' || st.on || !S || st.near) return null;
    const w = workSpot(S, st.sub), a = W2(S, w.x, w.z);
    return { x: a.x, z: a.z, radius: 1.1, label: st.sub === 'brakes' ? 'הגלגל' : st.sub === 'start' ? 'דלת הנהג' : 'המנוע' };
  },
  objective(M, s, st) {
    if (st.mode === 'come') return 'סע אל המוסך ועצור מול התריס';
    if (st.mode !== 'run' || st.intro > 0) return S && S.rg < 1 ? 'שבתאי ויוני מרכיבים את המנוף ומוציאים את המנוע מהארגז' : 'שבתאי ויוני פותחים את מכסה המנוע…';
    if (!st.on && !st.near) return { engine: 'חזור אל המנוע', bolts: 'חזור אל המנוע — נשארו ברגים', brakes: 'לך אל הגלגל הקדמי השמאלי', start: 'לך אל דלת הנהג' }[st.sub] || s.objective;
    const K = KEY();
    if (st.sub === 'engine') return st.hold ? `מנמיך את המנוע… ${Math.round(st.low * 20) * 5}%` : `${K} — החזק: הנמך את המנוע`;
    if (st.sub === 'bolts') return `${K} — החזק, שחרר על ${GOAL}`;
    if (st.sub === 'brakes') return st.brk >= 1 ? 'הגלגל חוזר למקום…' : st.hold ? `מרכיב את הבלמים… ${Math.round(st.brk * 10) * 10}%` : `${K} — החזק: הרכב את הבלמים`;
    if (st.sub === 'start') return `${K} — התנע`;
    return 'הוא מתניע!';
  },
  timeLeft: () => null,
  exit(M, s, st, E) {
    if (st.dark) { st.dark = false; quiet(() => E.api('ui').fade(false, 300)); }
    quiet(() => release(null, st, E)); dialHide();
    if (st.motor) { quiet(() => E.api('audio').stop(st.motor)); st.motor = null; }
    const V = E.api('vehicles'), v = st.vid && V.get(st.vid);
    if (v) quiet(() => { if (V.setSteam) V.setSteam(st.vid, false); V.setLights(st.vid, null); });
    if (st.fin && S) {
      // נגמר טוב: יוסף נכנס לרכב, יוני מצטרף אליו, והמנוף נשאר ליד המוסך עד שמתרחקים
      S.linger = true; S.kWant = 0; compBack(S);
      if (v && !E.pos().vid) quiet(() => player(E).enter(st.vid));
    } else stageOff(true);
  },
};

export const HANDLERS = { garage_build };
// התריס הישן פתוח כבר כשמביאים את הארגזים (לא צץ מול העיניים)
const early = { tick(M, s, st, E, dt) { if ((st.gt = (st.gt ?? 1) + dt) > 1) { st.gt = 0; const q = E.api('world').poi('garage_turbo'); if (q && D(E.pos(), q) < 230) shutterOpen(E); } return null; } };
// שמירה שנעשתה באמצע ההרכבה זוכרת ש"יוני במוסך" — בשאר השלבים של m08 הוא חוזר להיות החבר לדרך.
// רק ב-m08: קודם זה רץ בכל המשימות, והחזיר את יוני גם כששלב שלח אותו (הוא עמד גלוי ליד יוסף המסתתר ב-m17)
const heal = { enter(M, s, st, E) { if (M.id !== 'm08' || s.type === 'garage_build') return; const N = npcOf(E), c = N && N.companion && quiet(() => N.companion()); if (c && c.want === false) quiet(() => N.companion({ with: true })); } };
// ההקפה: economy קובע שדרוגים לפי מה שנקנה בכל כניסה לרכב, והמתנה של m08 נרשמת שם רק בסוף המשימה — עד אז מחזירים את מה שהרכבנו
const lap = {
  tick(M, s, st, E, dt) {
    const vid = E.pos().vid;
    // המסלול 3.5 ק"מ מהמוסך, ובדרך לשם לא קורה כלום (r8-drives): נכנסים לרכב — מעבר קצר, וכבר ליד קו הזינוק
    if (vid && st.phase === 'gather' && st.start && !st.near && (st.at = (st.at || 0) + dt) > 2.2) {
      st.near = true; const h = st.start.heading || 0;
      if (D(E.pos(), st.start) > 1200) { E.travelTo({ x: st.start.x - Math.sin(h) * 46, z: st.start.z + Math.cos(h) * 46, heading: h }); E.stepChanged(M); }
    }
    if (vid !== st.uv) { st.uv = vid; st.ut = 0.1; }
    if (vid && st.ut > 0 && (st.ut -= dt) <= 0 && (!M.built || M.built === vid)) install.effect(M, { effect: 'upgrade' }, { vid }, E);
    return null;
  },
};
export const HOOKS = { 'm08.s1': early, 'm08.s2': early, 'm08.s3': early, 'm08.s5': lap, '*': heal };
