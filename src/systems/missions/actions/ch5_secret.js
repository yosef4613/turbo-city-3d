// במות: m24 החצי השני, m25 הסוד. החתימה — stage.js; הערכה — ch56_kit.js.
//   m24.road   — הדרך למגדלור: דייג עם פנס ליד הג'יפ, בוץ ושלוליות, והאור היחיד בדלת
//   m24.tower  — בתוך המגדלור (ch56_lighthouse.js): נכנסים בהליכה, התא ריק, גדעון בטלפון, ופנסי המכונית שלו נדלקים בחלון
//   m24.chase  — המרדף: ענפים ושלוליות, הניידות פותחות נתיב בגשר, ובסוף המחסום של אלון — גדעון מחליק ונעצר לרוחב
//   m24.block  — אלון, גדעון ויוסף בתמונה אחת. החצי: גדעון → אלון → יוסף, שתי מסירות
//   m25.home / m25.join / m25.drive — השולחן המואר בפתח המוסך: שבתאי, יוני ושוקי, ריבי ברמקול; מחברים את החצאים והכתב מתגלה
//   m25.archive — אולם העיון בארכיון (החדר האמיתי): הספר, הזכוכית המגדלת, הסדק בכנף, והשחר בחלון
import { HALF_MAP, paintHalfMap } from './ch4_wreck.js'; // חצי המפה של m20
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lighthouseRoom, TOWER, baker, M4, quad, solid, persist, ready, built } from './ch56_lighthouse.js';
import { rel, dist, wrap, ease, clamp, groundY, headingOf, LOOKS, rand } from './ch56_kit.js';
import { sceneGroup } from '../jobs/fx.js';
import { createDriver } from '../driver.js';
import { progressOn, runLengths, pointAlong } from '../roadnet.js';
import { drawEagleStamp } from './props.js';
import { logAction } from './real.js';
import { keyDown } from './ch34_kit.js';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","DejaVu Sans",sans-serif';
const TAU = Math.PI * 2;
const pick = (s, ...ids) => (s.lines || []).filter((l) => ids.includes(l.id));
const night = (k) => { if (!k.E.isPhase('night')) k.E.setTimeOfDay('night'); };
const setWeather = (k, w, sec) => { try { k.E.api('render').setWeather(w, sec); } catch { /* */ } };
// שלב פנימי של הבמה: שם (לבדיקות ולמסך), ומה נדרש (ברגל / כלום)
const phase = (k, name, req = null) => { k.st.phase = name; k.st.req = req; k.dirty(); };
const act = (k, action, prop) => logAction(k.M, k.s, k.E, action, prop);
const face = (k, at, h) => { try { k.P.teleport(at.x, at.z, h ?? at.h); } catch { /* */ } };
const camAt = (p, l, fov) => ({ x: p.x, y: p.y, z: p.z, lx: l.x, ly: l.y, lz: l.z, fov });
const HOLD = { sec: 60, hold: true };
// ברגל — רק כשכבר ליד (30 מ'): מי שממשיך מרחוק אחרי טעינה נוסע לשם קודם
const footNear = (k, at) => ({ get foot() { return dist(k.pos(), at) < 30; } });

// ---------- השטר: גיליון קרוע לשניים, והכתב שמתגלה ----------
// הגיליון הוא המפה עצמה: משמאל — החצי מהתיבה של "הנשר" (m20, אותו ציור בדיוק: ch4_wreck.js paintHalfMap), מימין — החצי שהיה במגדלור
const FULL = 1200, PK = 820 / HALF_MAP.H, SW = Math.round(FULL * PK), SH = 820; // FULL — רוחב הגיליון ביחידות של חצי המפה
const TEXT = ['אני, אליקים בן־ארי,', 'מעניק את האי ואת המגדלור', 'לתושבי העיר, לעולמים.', 'לא יימכר ולא יינתן לזר.'];
const STAMP = { x: 0.51, y: 0.8 }; // על קו הקרע: חצי חותמת בכל חצי
let TEAR = null; // קו הקרע, מתוך הציור של m20
const tear = (v) => { const T = TEAR || (paperBase(), TEAR), y = clamp(v, 0, 1) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(y)); return (T[i][0] + (T[i + 1][0] - T[i][0]) * (y - i)) / FULL; };
let PAPER = null; // ציור הרקע — פעם אחת
function paperBase() {
  if (PAPER) return PAPER;
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
  const q = cv.getContext('2d'), H = HALF_MAP.H, W = FULL, ink = '#4a2c12', F = `${FONT}`, rnd = rand(411);
  q.scale(PK, PK);
  q.fillStyle = '#ecd7a2'; q.fillRect(0, 0, W, H);
  TEAR = paintHalfMap(q);
  // ---- החצי השני: אותו קלף, אותה יד. הנתיב האדום ממשיך מהקרע אל האור ----
  const edge = () => { q.beginPath(); TEAR.forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](x, Math.min(H - 8, Math.max(8, y)))); q.lineTo(W - 9, H - 9); q.lineTo(W - 10, 8); q.closePath(); };
  q.save(); edge(); q.clip();
  q.fillStyle = '#ecd7a2'; q.fillRect(0, 0, W, H);
  for (let i = 0; i < 55; i++) { q.fillStyle = `rgba(150,100,45,${0.03 + rnd() * 0.05})`; q.beginPath(); q.arc(500 + rnd() * 700, rnd() * H, 10 + rnd() * 60, 0, TAU); q.fill(); }
  // החוף: ממשיך את הקו של החצי הראשון (60 בקצה), ויורד אל צוק המגדלור
  q.fillStyle = 'rgba(200,160,90,.75)'; q.strokeStyle = ink; q.lineWidth = 5; q.beginPath(); q.moveTo(560, 0); q.lineTo(W, 0); q.lineTo(W, 420); q.bezierCurveTo(1150, 400, 1130, 330, 1060, 318); q.bezierCurveTo(960, 300, 950, 240, 985, 190); q.bezierCurveTo(1010, 140, 930, 96, 860, 88); q.bezierCurveTo(780, 78, 720, 78, 560, 88); q.closePath(); q.fill(); q.stroke();
  q.lineWidth = 2; q.strokeStyle = 'rgba(74,44,18,.45)'; for (let i = 0; i < 15; i++) { const x = 600 + rnd() * 330, y = 225 + rnd() * 240; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + 9, y - 9, x + 18, y); q.quadraticCurveTo(x + 27, y - 9, x + 36, y); q.stroke(); }
  // המגדלור, והאור שלו
  q.strokeStyle = 'rgba(214,150,30,.85)'; q.lineWidth = 7; for (let i = 0; i < 9; i++) { const a = Math.PI * (0.72 + i * 0.16); q.beginPath(); q.moveTo(1055 + Math.cos(a) * 46, 150 + Math.sin(a) * 46); q.lineTo(1055 + Math.cos(a) * (i % 2 ? 74 : 92), 150 + Math.sin(a) * (i % 2 ? 74 : 92)); q.stroke(); }
  q.strokeStyle = ink; q.fillStyle = '#f3e4b8'; q.lineWidth = 5; q.beginPath(); q.moveTo(1026, 300); q.lineTo(1038, 178); q.lineTo(1072, 178); q.lineTo(1084, 300); q.closePath(); q.fill(); q.stroke();
  q.fillStyle = '#7a1c12'; for (const [y, a, b] of [[206, 22, 24], [252, 26, 29]]) { q.beginPath(); q.moveTo(1055 - a + 2, y); q.lineTo(1055 + a - 2, y); q.lineTo(1055 + b - 2, y + 22); q.lineTo(1055 - b + 2, y + 22); q.closePath(); q.fill(); }
  q.fillStyle = '#f0b53a'; q.beginPath(); q.rect(1042, 146, 26, 32); q.fill(); q.stroke(); q.fillStyle = ink; q.beginPath(); q.moveTo(1034, 146); q.lineTo(1055, 122); q.lineTo(1076, 146); q.closePath(); q.fill();
  q.font = `700 30px ${F}`; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.direction = 'rtl'; q.fillText('המגדלור', 1050, 356);
  // אותו נתיב מקווקו: מתחיל בחצי הראשון, עובר את הקרע, ונגמר בסימן ליד הדלת
  q.strokeStyle = '#a3271c'; q.lineWidth = 7; q.setLineDash([20, 14]); q.beginPath(); q.moveTo(360, 300); q.bezierCurveTo(420, 210, 560, 200, 768, 170); q.bezierCurveTo(850, 160, 900, 270, 1004, 292); q.stroke(); q.setLineDash([]);
  q.lineWidth = 8; q.beginPath(); q.moveTo(998, 280); q.lineTo(1020, 304); q.moveTo(1020, 280); q.lineTo(998, 304); q.stroke();
  q.strokeStyle = 'rgba(110,70,30,.35)'; q.lineWidth = 4; for (const x of [750, 1000]) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x + 6, H); q.stroke(); }
  q.restore(); edge(); q.strokeStyle = 'rgba(120,75,30,.8)'; q.lineWidth = 9; q.stroke();
  PAPER = cv;
  return cv;
}
// n: 0 — רק המפה · 1..4 — שורות הכתב · 5 — חתימה · 6 — חותמת (ערך שבור — השורה באמצע הכתיבה, מימין לשמאל)
function paintDeed(q, n) {
  q.drawImage(paperBase(), 0, 0);
  if (n <= 0) return;
  const wipe = (u, x0, x1, y0, y1, f) => { if (u <= 0) return; const w = (x1 - x0) * Math.min(1, u); q.save(); q.beginPath(); q.rect(x1 - w, y0, w, y1 - y0); q.clip(); f(); q.restore(); };
  // המפה דוהה מתחת לכתב (בלי קצה חד)
  q.fillStyle = `rgba(238,222,176,${0.13 * Math.min(1, n)})`; for (let i = 0; i < 9; i++) q.fillRect(SW * (0.04 + i * 0.011), SH * (0.05 + i * 0.008), SW * (0.92 - i * 0.022), SH * (0.66 - i * 0.016));
  q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle';
  wipe(n * 2, 0, SW, 0, SH * 0.2, () => { q.fillStyle = '#5a1f14'; q.font = `900 66px ${FONT}`; q.fillText('שטר הענקה', SW / 2, SH * 0.125); q.fillRect(SW * 0.36, SH * 0.182, SW * 0.28, 4); });
  TEXT.forEach((t, i) => { const y = SH * (0.27 + i * 0.108); wipe(n - i, SW * 0.05, SW * 0.95, y - 46, y + 46, () => { q.fillStyle = '#2c180b'; q.font = `700 62px ${FONT}`; q.fillText(t, SW / 2, y); }); });
  wipe(n - 4, SW * 0.4, SW * 0.92, SH * 0.68, SH * 0.97, () => {
    q.strokeStyle = '#1c2a5a'; q.lineWidth = 6; q.lineCap = 'round';
    const x = SW * 0.84, y = SH * 0.8;
    q.beginPath(); q.moveTo(x, y - 26); q.bezierCurveTo(x - 18, y + 34, x - 46, y + 20, x - 50, y - 8); q.bezierCurveTo(x - 54, y - 44, x - 92, y - 40, x - 88, y + 6);
    q.bezierCurveTo(x - 84, y + 34, x - 130, y + 24, x - 140, y - 4); q.bezierCurveTo(x - 152, y - 60, x - 190, y - 34, x - 178, y + 10); q.bezierCurveTo(x - 168, y + 30, x - 240, y + 26, x - 262, y - 14); q.stroke();
    q.lineWidth = 4; q.beginPath(); q.moveTo(x + 14, y + 40); q.quadraticCurveTo(x - 150, y + 20, x - 300, y + 46); q.stroke();
    q.fillStyle = '#2c180b'; q.font = `600 34px ${FONT}`; q.fillText('אליקים בן־ארי, מייסד העיר', SW * 0.72, SH * 0.905);
  });
  if (n > 5) {
    const a = Math.min(1, (n - 5) * 1.6), s = 1 + (1 - a) * 0.5;
    q.save(); q.globalAlpha = a; q.translate(SW * STAMP.x, SH * STAMP.y); q.rotate(-0.12); q.scale(s, s); drawEagleStamp(q, 0, 0, 122, 'rgba(150,26,24,.92)', true); q.restore();
  }
}
// { group, left, right, w, d, reveal(n), join(k) } — שוכב על XZ, הקורא בצד +Z. join: 0 — מופרדים, 1 — צמודים
export function deedSheet(w = 0.72) {
  const d = (w * SH) / SW, cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
  const q = cv.getContext('2d');
  paintDeed(q, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: 0xf2ead8 }); // הגוון של החצי ב-m20
  const half = (left) => {
    const N = 52, P = [], U = [], I = [];
    for (let i = 0; i <= N; i++) {
      const v = i / N, t = tear(v);
      for (const x of left ? [0, t] : [t, 1]) { P.push((x - 0.5) * w, 0, (v - 0.5) * d); U.push(x, 1 - v); }
      if (i < N) { const o = i * 2; I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  };
  const group = new THREE.Group(), left = half(true), right = half(false);
  group.add(left, right);
  let shown = 0;
  return {
    group, left, right, w, d, mat, tex,
    reveal(n) { n = clamp(n, 0, 6); if (n === shown || (Math.abs(n - shown) < 0.09 && n > 0 && n < 6)) return; shown = n; paintDeed(q, n); tex.needsUpdate = true; },
    join(j) { const g = 1 - ease(clamp(j, 0, 1)); right.position.set(0.17 * w * g, 0.0003 + 0.004 * g, -0.05 * w * g); right.rotation.y = -0.16 * g; left.position.set(-0.03 * w * g, 0, 0); left.rotation.y = 0.05 * g; },
    dispose() { group.removeFromParent(); left.geometry.dispose(); right.geometry.dispose(); mat.dispose(); tex.dispose(); },
  };
}

let GLOW = null;
function glowTex() {
  if (GLOW) return GLOW;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const q = cv.getContext('2d'), g = q.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.4, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64);
  GLOW = new THREE.CanvasTexture(cv);
  return GLOW;
}
const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

// ---------- התזה: בוץ ומים כשהרכב עובר בשלולית ----------
function splashes(k, spots, color, other) {
  const N = 40;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.4, emissive: color, emissiveIntensity: 0.25, transparent: true, opacity: 0.8 }), N);
  mesh.userData.free = true; mesh.frustumCulled = false; mesh.count = 0;
  k.add(mesh);
  const P = Array.from({ length: N }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0 }));
  const m4 = new THREE.Matrix4(); let head = 0, cool = 0;
  k.onTick((dt) => {
    cool -= dt;
    if (cool > 0) return;
    const p = k.pos(), q = other && other();
    if (p.vid && Math.abs(p.kmh) >= 18 && burst(p, Math.abs(p.kmh))) return;
    if (q && Math.abs(q.speed) > 5) burst(q, Math.abs(q.speed) * 3.6);
  });
  function burst(p, kmh) {
    for (const s of spots) if (Math.abs(p.x - s.x) < s.r + 1 && Math.abs(p.z - s.z) < s.r + 1) {
      cool = 0.35;
      const h = p.heading, sp = Math.min(20, kmh / 3.6), rx = Math.cos(h), rz = Math.sin(h);
      for (let i = 0; i < 14; i++) {
        const o = P[head++ % N], side = i % 2 ? 1 : -1, a = (i * 0.37) % 1, out = side * (1.6 + a * 2.2);
        o.on = true; o.t = 0; o.y = s.y + 0.1; o.vy = 1.8 + a * 2.4;
        o.x = p.x + rx * side * 0.95 + rz * (a * 2 - 0.6); o.z = p.z + rz * side * 0.95 - rx * (a * 2 - 0.6);
        o.vx = rx * out + rz * sp * 0.45; o.vz = rz * out - rx * sp * 0.45;
      }
      return true;
    }
    return false;
  }
  k.onFrame((dt) => {
    let n = 0;
    for (const o of P) {
      if (!o.on) continue;
      o.t += dt; o.vy -= 9.5 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.t > 0.95) { o.on = false; continue; }
      const s = 1.3 - o.t; m4.makeScale(s, s * 1.4, s); m4.setPosition(o.x, o.y, o.z); mesh.setMatrixAt(n++, m4);
    }
    mesh.count = n; if (n) mesh.instanceMatrix.needsUpdate = true;
  });
}
// שלוליות וענפים לאורך מסלול [[x,z]...]: רשת אחת לכל סוג
function roadDebris(k, path, o) {
  const rnd = rand(o.seed || 5), pud = [], br = [], spots = [], m = new THREE.Matrix4(), c = new THREE.Color();
  const cy = new THREE.CylinderGeometry(1, 0.7, 1, 6), lf = new THREE.SphereGeometry(1, 6, 4);
  const put = (geo, col, px, py, pz, ry, rz, sx, sy, sz) => {
    const e = geo.toNonIndexed(); e.deleteAttribute('uv'); c.set(col);
    const n = e.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    e.setAttribute('color', new THREE.BufferAttribute(a, 3)); e.applyMatrix4(M4(px, py, pz, 0, ry, rz, sx, sy, sz)); br.push(e);
  };
  let L = 0, next = o.start || 30, bn = o.branchStart || 80;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], sl = Math.hypot(bx - ax, bz - az), h = headingOf(bx - ax, bz - az);
    while (next < L + sl) {
      const u = (next - L) / sl, off = (rnd() - 0.5) * (o.spread || 5), x = ax + (bx - ax) * u + Math.cos(h) * off, z = az + (bz - az) * u + Math.sin(h) * off, r = 1.1 + rnd() * 1.5, y = groundY(k.E, x, z) + 0.035;
      const g = new THREE.CircleGeometry(1, 18), P = g.attributes.position;
      for (let j = 1; j < P.count; j++) { const w = 0.78 + 0.15 * Math.sin(j * 1.7 + next) + rnd() * 0.12; P.setXY(j, P.getX(j) * w, P.getY(j) * w); }
      P.setXY(P.count - 1, P.getX(1), P.getY(1));
      g.applyMatrix4(m.makeRotationX(-Math.PI / 2)); g.applyMatrix4(m.makeScale(r, 1, r * 1.5)); g.applyMatrix4(m.makeRotationY(-h)); g.applyMatrix4(m.makeTranslation(x, y, z)); g.deleteAttribute('uv');
      pud.push(g); spots.push({ x, z, y, r });
      next += (o.step || 34) * (0.6 + rnd() * 0.8);
    }
    while (bn < L + sl) {
      const u = (bn - L) / sl, off = (rnd() < 0.5 ? -1 : 1) * (o.edge || 5.2) * (0.75 + rnd() * 0.4), x = ax + (bx - ax) * u + Math.cos(h) * off, z = az + (bz - az) * u + Math.sin(h) * off, y = groundY(k.E, x, z), a0 = rnd() * TAU, len = 2.2 + rnd() * 1.8;
      put(cy, '#5b4128', x, y + 0.14, z, a0, Math.PI / 2, 0.09, len, 0.09);
      for (let j = 0; j < 5; j++) {
        const t = (j / 5 - 0.3) * len * 0.7, sd = j % 2 ? 1 : -1, tx = x + Math.cos(a0) * t, tz = z - Math.sin(a0) * t;
        put(cy, '#6a4c30', tx + Math.sin(a0) * 0.3 * sd, y + 0.2, tz + Math.cos(a0) * 0.3 * sd, a0 + sd * 0.9, Math.PI / 2 - 0.15, 0.035, 0.95, 0.035);
        put(lf, j % 2 ? '#2f5a2c' : '#3d6b33', tx + Math.sin(a0) * 0.65 * sd, y + 0.22, tz + Math.cos(a0) * 0.65 * sd, a0, 0.2, 0.5 + rnd() * 0.2, 0.2, 0.38);
      }
      bn += (o.branchStep || 95) * (0.7 + rnd() * 0.7);
    }
    L += sl;
  }
  const add = (list, mt) => { if (!list.length) { mt.dispose(); return; } const q = new THREE.Mesh(mergeGeometries(list), mt); for (const g of list) g.dispose(); q.userData.free = true; q.receiveShadow = true; k.add(q); };
  add(pud, new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.12, metalness: 0.1, transparent: true, opacity: o.opacity || 0.85, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false }));
  add(br, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  cy.dispose(); lf.dispose();
  splashes(k, spots, o.splash || o.color, o.other);
}
// תנועה קינמטית קצרה של רכב בלי נהג (ניידת שזזה הצידה)
function slideCar(k, vid, to, sec) {
  const v = k.vehicle(vid); if (!v) return;
  const a = { x: v.x, z: v.z, h: v.heading }, dh = wrap(to.h - v.heading); let u = 0;
  k.onTick((dt) => {
    if (u >= 1) return;
    u = Math.min(1, u + dt / sec); const e = ease(u);
    k.V.teleport(vid, { x: a.x + (to.x - a.x) * e, z: a.z + (to.z - a.z) * e, heading: a.h + dh * e });
    if (u >= 1) k.V.setControls(vid, { handbrake: 1 });
  });
}
// פנסים שרואים מולם (הילה וכתם אור על הכביש) — על המכונית של גדעון, שהיא שחורה בלילה. set(0..1)
function headGlow(E, vid) {
  const V = E.api('vehicles'), v = V.get(vid), obj = V.object3d && V.object3d(vid), g = new THREE.Group();
  const sp = (v && V.spec && V.spec(v.type)) || { len: 4.5, w: 1.9 }, sm = new THREE.SpriteMaterial({ map: glowTex(), color: 0xfff1d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), pm = glowMat(0xffe9bd, 0);
  for (const x of [-1, 1]) { const o = new THREE.Sprite(sm); o.scale.setScalar(1.15); o.position.set(x * sp.w * 0.34, 0.6, -sp.len / 2 - 0.06); g.add(o); }
  // אחוריים אדומים: מתחזקים בבלימה — רואים מרחוק לאן פנה
  const tm = new THREE.SpriteMaterial({ map: glowTex(), color: 0xff2a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const x of [-1, 1]) { const o = new THREE.Sprite(tm); o.scale.setScalar(1.3); o.position.set(x * sp.w * 0.36, 0.72, sp.len / 2 + 0.08); g.add(o); }
  const pg = new THREE.CircleGeometry(1, 24), pool = new THREE.Mesh(pg, pm); pool.rotation.x = -Math.PI / 2; pool.scale.set(1.9, 4.6, 1); pool.position.set(0, 0.07, -sp.len / 2 - 4.2); g.add(pool);
  if (obj) obj.add(g);
  V.setLights(vid, true);
  return { set(q, brake = 0) { sm.opacity = 0.95 * q; pm.opacity = 0.5 * q; tm.opacity = q * (0.55 + 0.45 * brake); }, dispose() { g.removeFromParent(); sm.dispose(); tm.dispose(); pm.dispose(); pg.dispose(); } };
}
const siren = (k, vid) => { try { k.V.setSiren(vid, true); k.V.setLights(vid, true); } catch { /* */ } };

// ---------- m24.s1: הדרך למגדלור ----------
// פנס נפט ליד היד של דמות, וכתם אור על הקרקע
function lantern(k, at) {
  const y = k.ground(at.x, at.z), l = rel(at, 0.42, 0.2);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc766 }));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.09, 8), new THREE.MeshStandardMaterial({ color: '#7a5a22', metalness: 0.6, roughness: 0.4 }));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.4, 28), glowMat(0xffb964, 0.6));
  glow.position.set(l.x, y + 0.72, l.z); cap.position.set(l.x, y + 0.84, l.z); pool.rotation.x = -Math.PI / 2; pool.position.set(l.x, y + 0.06, l.z);
  for (const o of [glow, cap, pool]) { o.userData.free = true; k.add(o); }
}
const FISHER = { ...LOOKS.elder, age: 66, beard: { style: 'full', color: '#cfcac0' }, outfit: { top: 'vest', shirt: '#e8e2d2', main: '#d8a11e', trousers: '#34404a', trim: '#f0c64a' } };
const road = (k) => {
  let room = null, waved = false, stood = false;
  function fisherman(v) {
    // הדייג ליד הג'יפ, פנס ביד, מצביע אל המגדלור
    stood = true;
    const p = k.pos(), at = rel({ x: v.x, z: v.z, h: v.heading }, -2.3, 1.0); at.h = headingOf(p.x - at.x, p.z - at.z);
    k.npc('client', at, { look: FISHER });
    lantern(k, at);
    if (!k.N) return;
    k.N.talk('client', true); k.after(1.2, () => k.N.point('client', true)); k.after(5, () => { k.N.point('client', false); k.N.talk('client', false); });
  }
  return {
    enter() {
      night(k);
      const to = k.place('lighthouse', 'road'), p = k.pos(), path = to && k.E.routePath([{ x: p.x, z: p.z }, { x: to.x, z: to.z }]);
      if (path && path.length > 1) roadDebris(k, path, { seed: 9, start: 22, step: 21, spread: 4.4, color: '#3a2a1a', opacity: 0.93, splash: '#6b4e30', branchStart: 60, branchStep: 85, edge: 4.2 });
    },
    tick() {
      const jeep = k.M.vehicles.island_jeep, v = jeep && k.vehicle(jeep), p = k.pos();
      if (v && !stood && dist(p, v) < 80) fisherman(v);
      if (stood && !waved && p.vid === jeep) { waved = true; if (k.N) { k.N.wave('client', true); k.after(3, () => k.N.wave('client', false)); } }
      if (!room && dist(p, TOWER) < 150) { room = lighthouseRoom(k); room.gear(false); room.lamp(false); room.prints(true); room.cell(0); }
      return undefined;
    },
    objective: (base) => (k.pos().vid ? base + ' · לך לפי האור' : undefined),
  };
};

// ---------- m24.s2: בתוך המגדלור ----------
const GCAR = { x: 273, z: 2140 };
const tower = (k) => {
  let L, gid = null, s3 = false, s4 = false, cellK = 0, open = false, hl = 0, hlT = 0, hold = 0;
  const lines = (...ids) => pick(k.s, ...ids);
  const near = () => dist(k.pos(), L.A.standYosef) <= 2.4;
  function look() {
    phase(k, 'look'); act(k, 'inspect', 'lighthouse_mech');
    k.lock(true); k.cinema(true); k.lightYosef(); face(k, L.A.standCell); k.pose('work');
    k.cam({ ...L.shot('cell'), ...HOLD });
    L.toCell(1.9);
    k.after(1.7, () => { open = true; });
    k.after(3.0, () => { k.pose('look'); k.say(lines('m24.05'), 'scene', call); });
  }
  function call() {
    k.pose(null); k.sound('phoneRing');
    k.cam({ ...L.shot('mech'), ...HOLD });
    k.after(1.3, () => k.say(lines('m24.06', 'm24.07'), 'call', run));
  }
  // הפנסים של גדעון: קודם האור בחלון, ואז המכונית עצמה בחוץ, עם המגדלור מאחוריה
  function lights() {
    face(k, L.A.standWindow); hlT = 1; hold = k.t + 5.8; k.cam({ ...L.shot('window'), ...HOLD });
    k.after(2.6, () => {
      const v = gid && k.vehicle(gid); if (!v || k.st.phase !== 'look') return;
      const hg = headGlow(k.E, gid); k.onDispose(() => hg.dispose());
      let on = 0; k.onTick((dt) => { if (on < 1) { on = Math.min(1, on + dt / 0.35); hg.set(on); } });
      const a = rel({ x: v.x, z: v.z, h: v.heading }, 2.1, 7.8);
      k.cam({ x: a.x, y: k.ground(a.x, a.z) + 1.05, z: a.z, lx: v.x, ly: k.ground(v.x, v.z) + 0.75, lz: v.z, fov: 42, ...HOLD });
    });
  }
  // הצילום של הפנסים תמיד נראה עד הסוף, גם כשהדיבור קצר
  function run() {
    if (!hlT) lights();
    if (k.t < hold) { k.after(hold - k.t + 0.05, run); return; }
    k.cam(null); k.cinema(false); k.lock(false); hlT = 0; phase(k, 'run'); k.warn('גדעון בורח — רוץ לג׳יפ!');
  }
  return {
    enter() {
      night(k); L = lighthouseRoom(k); L.gear(false); L.lamp(false); L.prints(true); L.cell(0); // הגלגל הראשי חסר עד m28
      phase(k, 'walk', footNear(k, L.A.outside));
      const r = k.E.routePath([GCAR, 'island_bridge']), h = r && r.length > 1 ? headingOf(r[1][0] - r[0][0], r[1][1] - r[0][1]) : 2.5;
      gid = k.car('gideon_gt', { x: r ? r[0][0] : GCAR.x, z: r ? r[0][1] : GCAR.z, h });
      if (gid) { try { k.V.setLights(gid, false); } catch { /* */ } }
    },
    exit() { if (gid) k.V.despawn(gid); k.st.req = null; },
    tick(dt) {
      const p = k.pos(), ph = k.st.phase;
      if (open && cellK < 1) { cellK = Math.min(1, cellK + dt / 1.1); L.cell(ease(cellK)); }
      hl += (hlT - hl) * Math.min(1, dt * 3); L.headlights(hl);
      if (ph === 'walk') {
        const inn = L.inside();
        if (!s3 && !p.vid && (inn || dist(p, L.A.outside) < 7)) { s3 = true; k.say(lines('m24.03'), 'scene'); }
        if (!s4 && inn) { s4 = true; k.say(lines('m24.04'), 'call'); }
      }
      if (ph === 'run' && (p.vid || !L.wayOut())) return 'done';
      return 'hold';
    },
    event(type, e) { if (type === 'audio:voice-start' && k.st.phase === 'look' && /^m24\.07/.test(e.lineId || '') && !hlT) k.after(1.2, lights); },
    interact() { if (k.st.phase !== 'walk' || !L.inside() || !near()) return false; look(); return true; },
    target() {
      const ph = k.st.phase;
      if (ph === 'walk') return L.way('הדלת הפתוחה') || (near() ? null : { ...L.A.standYosef, radius: 1.4, label: 'גלגל השיניים' });
      return ph === 'run' ? L.wayOut('החוצה, לג׳יפ') : null;
    },
    objective() {
      const ph = k.st.phase;
      if (ph === 'walk') return !L.inside() ? 'היכנס למגדלור — הדלת פתוחה' : near() ? 'F — פתח את התא הסודי' : 'גש אל גלגל השיניים הגדול';
      return ph === 'run' ? 'גדעון בורח! רוץ לג׳יפ' : 'התא הסודי';
    },
  };
};

// ---------- המחסום של אלון על כביש המפרץ ----------
const BLOCK = { x: 914.2, z: 1503 };
function blockade(k) {
  return persist('m24-block', k, (kk) => {
    const E = kk.E, M = kk.M, q = E.env().net.nearest(BLOCK.x, BLOCK.z, { maxDist: 40 }) || { ...BLOCK, heading: 0 };
    const h = Math.cos(q.heading) < 0 ? wrap(q.heading + Math.PI) : q.heading, B = { x: q.x, z: q.z, h }, y = groundY(E, B.x, B.z), vids = [], later = [];
    // הרכבים כאן שייכים למחסום (לא למשימה) — נשארים עד שמתרחקים
    const adopt = (vid) => { const i = M.npcs.indexOf(vid); if (i >= 0) M.npcs.splice(i, 1); vids.push(vid); return vid; };
    const own = (role, r, f, dh) => { const a = rel(B, r, f), vid = E.spawnNpc(M, role, { x: a.x, z: a.z, heading: wrap(h + dh) }, { driver: 'none' }); return vid ? adopt(vid) : null; };
    for (const [r, f, dh] of [[-6.4, 4.4, 1.25], [0, 5.2, Math.PI / 2], [6.4, 4.4, 1.9]]) { later.push(() => { const v = own('police_block', r, f, dh); if (v) siren(kk, v); }); }
    // קונוסים ופנסי אזהרה על הכביש — רשת אחת
    const root = sceneGroup(E, 'm24-block'), b = baker([], 1), cone = new THREE.ConeGeometry(0.2, 0.62, 10), band = new THREE.CylinderGeometry(0.115, 0.15, 0.13, 10), base = new THREE.BoxGeometry(0.46, 0.05, 0.46), lamp = new THREE.SphereGeometry(0.07, 8, 6);
    for (let i = -4; i <= 4; i++) {
      const a = rel(B, i * 1.9, 1.3 - Math.abs(i) * 0.25), gy = groundY(E, a.x, a.z);
      b.add(cone, '#d9541e', M4(a.x, gy + 0.34, a.z), { glow: 0.55 }); b.add(band, '#f4f1ea', M4(a.x, gy + 0.36, a.z), { glow: 0.6 }); b.add(base, '#22252a', M4(a.x, gy + 0.03, a.z), { glow: 0.6 });
      if (i % 2 === 0) b.add(lamp, '#ffb52e', M4(a.x, gy + 0.7, a.z), { glow: 1.6 });
    }
    const m = new THREE.MeshBasicMaterial({ vertexColors: true }); root.add(b.mesh(m, later));
    // כתמי האור של הניידות על האספלט — מהבהבים לסירוגין
    const pg = new THREE.CircleGeometry(5.5, 28); pg.rotateX(-Math.PI / 2);
    const pools = [[-4, 0.5, 0x3a6bff], [4, 0.5, 0xff3a2e], [0, -7, 0xbfd0ff]].map(([r, f, c]) => { const pm = glowMat(c, 0.4), a = rel(B, r, f), o = new THREE.Mesh(pg, pm); o.position.set(a.x, y + 0.07, a.z); root.add(o); return pm; });
    // הכביש סגור: תנועה רגילה לא נכנסת אל בין הניידות
    const clear = (rad) => { try { E.api('traffic').clearArea(B.x, B.z, rad); } catch { /* */ } };
    clear(60);
    let t = 0, ct = 0;
    const O = {
      B, y, vids, later, gid: null, at: B, far: 130, adopt,
      stop: { ...rel(B, -0.4, -5.4), h: wrap(h + Math.PI / 2 + 0.16) },
      gideonAt: { ...rel(B, 1.35, -7.9), h: wrap(h + Math.PI) }, alonAt: { ...rel(B, -1.25, -8.2), h: wrap(h + Math.PI) }, yosefAt: { ...rel(B, 0.1, -10.3), h },
      people() {
        const N = E.api('npc'); if (!N || !N.get) return;
        const g = N.get('alon');
        if (!g || dist(g, B) > 40) N.spawn('alon', { ...rel(B, -2.6, -1.2), heading: wrap(h + Math.PI) });
        N.lookAt('alon', O.yosefAt.x, y + 1.6, O.yosefAt.z);
      },
      // המכונית של גדעון לרוחב הכביש: אחרי ההחלקה (vid), או כשמתחילים ישר מהשיחה
      park(vid) { O.gid = vid ? adopt(vid) : own('gideon_gt', -0.4, -5.4, Math.PI / 2 + 0.16); if (O.gid) O.light(O.gid); },
      light(vid) { if (!O.glow) { O.glow = headGlow(E, vid); O.glow.set(1); } },
      tick(dt) { t += dt; if (t > ct) { ct = t + 4; clear(34); } const f = Math.floor(t * 3.2) % 2; pools[0].opacity = f ? 0.5 : 0.08; pools[1].opacity = f ? 0.08 : 0.42; pools[2].opacity = 0.55; },
      destroy() {
        const V = E.api('vehicles'), N = E.api('npc'), pv = E.pos().vid;
        if (O.glow) O.glow.dispose();
        for (const v of vids) if (v !== pv) V.despawn(v);
        for (const id of ['alon', 'gideon']) { const g = N && N.get && N.get(id); if (g && dist(g, B) < 60) N.despawn(id); }
        root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); m.dispose(); for (const p of pools) p.dispose(); root.userData.dispose();
      },
    };
    return O;
  });
}

// ---------- m24.s3: המרדף ----------
const GATE = { x: 612, z: 2040 }; // העלייה לגשר מצד האי
const S_BRIDGE = 480, S_CITY = 880; // מטרים על המסלול: תחילת הגשר, וסוף הגשר בצד העיר. עד S_CITY לא נכשלים
const GUIDES = [{ x: 262, z: 2049, to: { x: 263, z: 2085 } }, { x: 540, z: 2037, to: { x: 594, z: 2040 } }]; // בצומת: מישהו עם פנס מראה לאן פנה
const chaseStage = (k) => {
  const todo = []; // בנייה בפריסה: דבר אחד בכל צעד
  let set = false, cars = [], opened = false, O = null, sk = null, noted = false, saidMid = false, hitT = -99, smoke = null, puffs = [], stall = null, far = 0, lamp = null, brake = 0, ckT = 0, trail = null, best = 0, idle = 0, lostT = 0, last = null, offT = 0;
  const st = k.st;
  const prog = () => st.drv.progress() / Math.max(1, st.drv.total);
  function setup() {
    set = true;
    todo.push(() => roadDebris(k, st.path, { seed: 31, start: 60, step: 46, spread: 8, color: '#17222c', opacity: 0.8, splash: '#8fa6b8', branchStart: 110, branchStep: 82, edge: 5.4, other: () => (st.vid ? k.vehicle(st.vid) : null) }));
    todo.push(() => { if (st.vid) { lamp = headGlow(k.E, st.vid); lamp.set(1); k.onDispose(() => { if (!O || O.glow !== lamp) lamp.dispose(); }); } });
    GUIDES.forEach((g, i) => todo.push(() => guide(g, i)));
    // שתי ניידות סוגרות את העלייה לגשר, ויפתחו נתיב
    const n = k.E.env().net.nearest(GATE.x, GATE.z, { maxDist: 40 }) || GATE, c = { x: n.x, z: n.z, h: Math.PI / 2 };
    for (const sd of [-1, 1]) todo.push(() => { const a = rel(c, sd * 2.9, sd * 0.6), to = { ...rel(c, sd * 6.6, sd * 3), h: Math.PI / 2 }, vid = k.car('police_block', opened ? to : { x: a.x, z: a.z, h: sd * 0.12 }); if (vid) siren(k, vid); cars.push({ vid, to }); }); // אחרי "נסה שוב" על הגשר הנתיב כבר פתוח
  }
  // תושב עם פנס בפינה, מצביע לכיוון שאליו גדעון פנה
  function guide(g, i) {
    const h = headingOf(g.to.x - g.x, g.to.z - g.z), n = k.E.env().net.nearest(g.x, g.z, { maxDist: 20 }) || g, at = { ...rel({ x: n.x, z: n.z, h }, i ? -8.6 : 7.2, 3), h }, id = 'guide' + i;
    k.npc(id, at, { look: i ? LOOKS.worker : FISHER });
    if (k.N && k.N.point) k.N.point(id, true);
    lantern(k, at);
  }
  // גדעון נדחף מהכביש (יותר מ-8 מ') ונתקע 3 שנ' — חוזר למסלול כשלא מסתכלים עליו, ואחרי 6 שנ' בכל מקרה
  function offRoad(v, p, dt) {
    const L = st.drv.lens, q = progressOn(st.path, L, v.x, v.z, 1, st.path.length), at = pointAlong(st.path, q.s);
    const off = dist(v, at), wet = off > 8 && k.E.isWater(v.x, v.z) && !(k.V.telemetry(st.vid) || {}).onGround;
    offT = off > 8 && (Math.abs(v.speed) < 3 || off > 18) ? offT + dt : Math.max(0, offT - dt);
    // נדחף אל המים או התרחק מאוד מהמסלול גם בנסיעה: לא מחכים שיעצור — קודם הוא שקע, והמשימה נכשלה ב"הרכב הושבת" בלי אשמת השחקן
    if (!wet && !(off > 18 && offT > 1.5) && (offT < 3 || (offT < 6 && dist(p, v) < 220 && seen(v)))) return false;
    offT = 0; stall = null;
    const s1 = Math.min(L[L.length - 1] - 60, Math.max(q.s, st.drv.progress())), b = pointAlong(st.path, s1);
    st.drv = createDriver(st.path, { speed: 19, startS: s1 });
    k.V.teleport(st.vid, { x: b.x, z: b.z, heading: b.heading }); k.dirty();
    return true;
  }
  function seen(o) {
    const R = k.E.api('render'), c = R && R.camera && R.camera(); if (!c) return false;
    const e = c.matrixWorld.elements, dx = o.x - e[12], dz = o.z - e[14], l = Math.hypot(dx, dz) || 1, fl = Math.hypot(e[8], e[10]) || 1;
    return (-e[8] * dx - e[10] * dz) / (l * fl) > 0.6;
  }
  // ---- גדעון נוהג: מתאים את עצמו לשחקן. קרוב — מאיץ, רחוק — מאט, רחוק מאוד — מחליק בסיבוב ומסתבך עד שמתקרבים ("בפניות הוא נוהג כמו מקרר")
  function flee(v, p, dt) {
    if (offRoad(v, p, dt)) return null;
    const d = dist(p, v), s = st.drv.progress(), isle = s < S_CITY, V = k.V;
    if (!stall && d > (isle ? 180 : 260)) stall = { t: 0, n: 0, side: Math.floor(s) % 2 ? 1 : -1, moving: Math.abs(v.speed) > 4 };
    if (stall && d < (isle ? 115 : 170)) { stall = null; k.dirty(); }
    if (stall) {
      stall.t += dt; brake = 1;
      // קודם הזנב בורח, ואז הגלגלים מסתובבים במקום
      const spin = stall.t > 1.4 && Math.floor(stall.t / 1.1) % 2 === 0;
      V.setControls(st.vid, stall.t < 1.4 && stall.moving ? { handbrake: 1, steer: 0.9 * stall.side } : { brake: 1, handbrake: 1, steer: 0.5 * stall.side });
      const n = Math.floor(stall.t * 7);
      if (n !== stall.n && (spin || stall.t < 1.4)) { stall.n = n; const w = rel({ x: v.x, z: v.z, h: v.heading }, n % 2 ? 0.8 : -0.8, -1.6); puff(w.x, w.z); }
    } else {
      const want = d < 40 ? 20 : isle ? (d < 80 ? 14.5 : d < 120 ? 11 : 6.5) : d < 90 ? 18 : d < 130 ? 14 : 9;
      const out = st.drv.control(v, dt, want);
      brake += ((out.controls.brake > 0.1 || want < Math.abs(v.speed) - 1 ? 1 : 0) - brake) * Math.min(1, dt * 8);
      V.setControls(st.vid, out.controls);
      if (out.teleport && (d > 30 || out.jam > 1)) V.teleport(st.vid, out.teleport);
    }
    if (lamp) lamp.set(1, brake);
    // "רחוק מדי" — רק אחרי הגשר, ורק אחרי 15 שניות רצופות
    far = !isle && d > (k.s.maxDistance || 400) ? far + dt : 0;
    return far > 15 ? { fail: 'lost' } : null;
  }
  // מי שנתקע בקיר, הסתובב או חזר לכביש בסמטה — חוזר למסלול של המרדף, במקום הכי רחוק שהגיע אליו. זה לא עולה כלום: גדעון מחכה
  function rescue(p, dt) {
    if (!trail) {
      const a = k.E.routePath([{ x: TOWER.x + 18, z: TOWER.z }, { x: st.path[0][0], z: st.path[0][1] }]) || [], pts = a.concat(st.path);
      trail = { pts, L: runLengths(pts) };
    }
    if (!p.vid) { idle = lostT = 0; last = null; return; }
    const q = progressOn(trail.pts, trail.L, p.x, p.z, 1, trail.pts.length), at = pointAlong(trail.pts, q.s), off = dist(p, at);
    if (off < 9) best = Math.max(best, q.s);
    const g = k.vehicle(st.vid), jump = last && dist(p, last) > 12 && !(g && dist(p, g) < 60); // הוחזר לכביש (R או לבד) — אולי לסמטה הלא נכונה
    last = { x: p.x, z: p.z };
    const wrong = Math.cos(at.heading - p.heading) < 0.3;
    idle = Math.abs(p.kmh) < 7 ? idle + dt : Math.max(0, idle - dt * 2);
    lostT = off > 30 && !(g && dist(p, g) < 60) ? lostT + dt : 0;
    if (!(jump && (off > 8 || wrong)) && idle < (off > 6 || wrong ? 4 : 9) && lostT < 10) return;
    idle = lostT = 0;
    const b = pointAlong(trail.pts, best + 6), pose = { x: b.x + Math.cos(b.heading) * 2.4, z: b.z + Math.sin(b.heading) * 2.4, heading: b.heading };
    k.E.travelTo(pose); last = { x: pose.x, z: pose.z };
    k.note('חזרת לכביש — הוא עדיין קרוב', { kind: 'info' });
  }
  // נקודת הביקורת זזה עם השחקן לאורך המסלול: "נסה שוב" מתחיל קרוב למקום שבו נכשלו
  function mark(p) {
    const c = k.M.ckpt; if (!c || !p.vid) return;
    const L = st.drv.lens, q = progressOn(st.path, L, p.x, p.z, 1, st.path.length), at = pointAlong(st.path, q.s);
    if (q.s > 25 && dist(p, at) < 22) c.pose = { x: at.x, z: at.z, heading: at.heading };
  }
  // התחלה באמצע המסלול (אחרי "נסה שוב"): גדעון 70 מ' לפני השחקן, לא במגדלור
  function rejoin() {
    const p = k.pos(), L = runLengths(st.path), q = progressOn(st.path, L, p.x, p.z, 1, st.path.length);
    if (q.s < 60 || dist(p, pointAlong(st.path, q.s)) > 30) return;
    const s0 = Math.min(L[L.length - 1] - 260, q.s + 70), a = pointAlong(st.path, s0);
    st.drv = createDriver(st.path, { speed: 19, startS: s0 });
    if (st.vid) k.V.teleport(st.vid, { x: a.x, z: a.z, heading: a.heading });
    if (s0 > S_BRIDGE - 60) opened = noted = true;
    if (s0 > S_CITY) saidMid = true;
  }
  function skid(v) {
    sk = { u: 0, n: -1, a: { x: v.x, z: v.z, h: v.heading }, dh: wrap(O.stop.h - v.heading) };
    phase(k, 'skid'); k.lock(true); k.cinema(true); k.sound('skid'); if (!O.glow) O.glow = lamp; O.light(st.vid);
    const c = rel(O.B, 4.4, -0.6);
    // המצלמה מלווה את המכונית במבט בכל רגע, מהרגע שהיא נכנסת לתמונה ועד שהיא עומדת לרוחב (skidTick). קודם המבט זז בקצב משלו והמכונית יצאה מהתמונה
    const eye = { x: c.x, y: O.y + 1.5, z: c.z };
    sk.eye = eye; k.P.cameraCut({ ...camAt(eye, { x: v.x, y: O.y + 0.8, z: v.z }, 44), duration: 9, then: 'hold', hard: true }); // חיתוך ישר: במעבר רך של שנייה ראו רק את החוף, וההחלקה כבר נגמרה
  }
  // עשן צמיגים
  function puff(x, z) {
    if (!smoke) {
      const m = new THREE.Matrix4();
      smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc3cad2, transparent: true, opacity: 0.36, depthWrite: false }), 30);
      smoke.userData.free = true; smoke.frustumCulled = false; smoke.count = 0; k.add(smoke);
      k.onFrame(() => {
        if (!puffs.length && !smoke.count) return;
        let n = 0; puffs = puffs.filter((q) => (q.t = k.t - q.t0) < 1.6); // לפי זמן המשחק, לא לפי קצב התמונות
        for (const q of puffs) { const s = (0.7 + q.t * 1.9) * (1 - Math.max(0, q.t - 1.1) * 1.6); m.makeScale(s, s * 0.7, s); m.setPosition(q.x, q.y + 0.28 + q.t * 0.7, q.z); smoke.setMatrixAt(n++, m); }
        smoke.count = n; smoke.instanceMatrix.needsUpdate = true;
      });
    }
    puffs.push({ x, z, y: k.ground(x, z), t: 0, t0: k.t }); if (puffs.length > 30) puffs.shift();
  }
  // ההחלקה: בלימה, הזנב בורח, ונעצר לרוחב
  function skidTick(dt) {
    if (sk.u >= 1) return;
    const S = O.stop; sk.u = Math.min(1, sk.u + dt / 1.9);
    const e = 1 - (1 - sk.u) ** 2.2, x = sk.a.x + (S.x - sk.a.x) * e, z = sk.a.z + (S.z - sk.a.z) * e, h = sk.a.h + sk.dh * ease(clamp((sk.u - 0.12) / 0.8, 0, 1));
    k.V.teleport(st.vid, { x, z, heading: h }); k.V.setControls(st.vid, { brake: 1, handbrake: 1 });
    if (!k.P.cameraMove || !k.P.cameraMove(sk.eye.x, sk.eye.y, sk.eye.z, x, O.y + 0.78, z, 44 + 12 * e)) k.cam({ ...camAt(sk.eye, { x, y: O.y + 0.78, z }, 44 + 12 * e), hold: true });
    const n = Math.floor(sk.u * 26);
    if (sk.u < 0.85 && n !== sk.n) { sk.n = n; const w = rel({ x, z, h }, n % 2 ? 0.8 : -0.8, -1.4); puff(w.x, w.z); }
    if (sk.u >= 1) { O.park(st.vid); k.after(1.1, () => { k.cam(null); k.cinema(false); k.lock(false); phase(k, 'arrive'); }); }
  }
  return {
    enter() {
      night(k);
      if (k.M.retryPose) st.noSay = true; // "נסה שוב" — בלי לשמוע שוב את שוקי
      if (st.path && st.drv) rejoin();
    },
    tick(dt) {
      const p = k.pos();
      if (!set && st.path) setup(); else if (todo.length) todo.shift()();
      if (!st.vid || !st.drv) return undefined;
      if (sk) { skidTick(dt); return st.phase === 'arrive' && dist(p, O.B) < 46 ? 'done' : 'hold'; }
      const v = k.vehicle(st.vid);
      if (!v || !st.go) return undefined;
      // הנהיגה של גדעון כולה כאן (ה-handler הרגיל עוצר אחרי מגע ונכשל על מרחק גם באי)
      if ((ckT -= dt) <= 0) { ckT = 1.5; mark(p); }
      rescue(p, dt);
      if (st.hits) { st.hits = 0; if (k.t - hitT > 12) { hitT = k.t; k.note('נגעת בו, והוא ממשיך. תישאר צמוד!', { kind: 'info' }); } }
      const pr = prog();
      if (!opened && dist(v, GATE) < 105) { opened = true; for (const c of cars) if (c.vid) slideCar(k, c.vid, c.to, 2.2); if (k.s.lane) k.say(k.s.lane.lines, 'radio'); }
      if (!noted && opened && dist(p, GATE) < 90) { noted = true; k.note('הניידות פתחו נתיב — ישר ביניהן!', { kind: 'info' }); }
      if (!saidMid && pr > 0.52 && k.s.onFar && !k.busy()) { saidMid = true; st.saidFar = true; k.say(k.s.onFar.lines, 'call'); }
      if (!O && pr > 0.6) { O = blockade(k); O.later.push(() => O.people()); }
      if (O && dist(v, O.stop) < 40 && v.z > O.stop.z) { stall = null; skid(v); return 'hold'; }
      return flee(v, p, dt) || 'hold';
    },
    target() { return st.phase === 'skid' ? null : st.phase === 'arrive' ? { x: O.yosefAt.x, z: O.yosefAt.z + 8, radius: 28, label: 'המחסום' } : undefined; },
    objective(base) { return st.phase === 'skid' ? 'המחסום של אלון!' : st.phase === 'arrive' ? 'עצור ליד המחסום' : stall ? base.replace(/^[^·]*/, 'גדעון החליק והסתבך — סגור עליו! ') : O ? base.replace(/^[^·]*/, 'אלון חוסם את כביש המפרץ — אל תאבד אותו ') : undefined; },
  };
};

// ---------- m24.s4: שלושתם במחסום ----------
const block = (k) => {
  let O, sheet, by = 'gideon', mv = null, said11 = false, wide = null;
  const N = k.N, pos = new THREE.Vector3(), tmp = new THREE.Vector3();
  // היד של מי שמחזיק בנייר: מול החזה
  const hand = (who, out) => {
    const g = who === 'yosef' ? k.pos() : N && N.get(who); if (!g) return null;
    // דמות מחזיקה בשתי ידיים לפני החזה ('brace'); יוסף — ביד ימין ('carrySmall')
    const h = g.heading, Y = who === 'yosef', f = Y ? 0.36 : 0.44, r = Y ? 0.2 : 0, y = k.ground(g.x, g.z);
    out.set(g.x + Math.sin(h) * f + Math.cos(h) * r, y + (Y ? 1.08 : 1.25), g.z - Math.cos(h) * f + Math.sin(h) * r); out.h = h;
    return out;
  };
  function place() {
    if (!hand(mv ? mv.from : by, pos)) return;
    let h = pos.h;
    if (mv && hand(mv.to, tmp)) { const e = ease(mv.u); h += wrap(tmp.h + Math.PI - h) * 0.5; pos.lerp(tmp, e); pos.y += Math.sin(e * Math.PI) * 0.06; }
    // הנייר זקוף ונטוי מעט, הציור אל מי שמולו
    sheet.group.position.copy(pos); sheet.group.rotation.set(0, Math.PI - h, 0);
  }
  const hold = (who, on) => { if (N && who !== 'yosef') N.gesture(who, on ? 'brace' : null, 90); };
  const pass = (from, to, then) => { hold(to, true); mv = { from, to, u: 0, then: () => { hold(from, false); then(); } }; act(k, to === 'yosef' ? 'receive' : 'give', 'paper'); };
  function talk() {
    phase(k, 'talk'); face(k, O.yosefAt); k.lock(true); k.cinema(true); k.lightYosef();
    const w = rel(O.B, 4.3, -13.4), l = rel(O.B, -0.5, -6.6), hx = rel(O.B, 0.2, -9.7), g = O.gideonAt;
    wide = { x: w.x, y: O.y + 2.0, z: w.z, lx: l.x, ly: O.y + 1.05, lz: l.z, fov: 46 };
    k.dialogue(pick(k.s, 'm24.12', 'm24.13', 'm24.14', 'm24.15', 'm24.16'), {
      wide, holdCam: true, shots: { 'm24.12': 'wide', 'm24.15': camAt({ x: hx.x, y: O.y + 1.5, z: hx.z }, { x: g.x, y: O.y + 1.2, z: g.z }, 40) },
      then: () => { k.lock(true); give(); },
    });
  }
  // הרגע שבו אלון בוחר צד: לוקח מגדעון, הולך אל יוסף, ושם בידו
  function give() {
    phase(k, 'pass');
    const g = O.gideonAt, a1 = rel(O.B, 0.25, -8.15), a2 = rel(O.B, 0.0, -9.3), c1 = rel(O.B, 0.95, -10.5), c2 = rel(O.B, -2.35, -9.75);
    k.cam({ x: c1.x, y: O.y + 1.65, z: c1.z, lx: (g.x + a1.x) / 2, ly: O.y + 1.2, lz: (g.z + a1.z) / 2, fov: 42, ...HOLD });
    const toYosef = () => {
      k.cam({ x: c2.x, y: O.y + 1.6, z: c2.z, lx: (O.yosefAt.x + a2.x) / 2, ly: O.y + 1.24, lz: (O.yosefAt.z + a2.z) / 2, fov: 44, ...HOLD });
      k.walk('alon', [a2], { h: wrap(O.B.h + Math.PI), then: () => { k.pose('give'); pass('alon', 'yosef', () => { by = 'yosef'; k.sound('pickup'); k.pose('carrySmall'); k.note('החצי השני אצלך', { kind: 'ok' }); k.after(1.3, last); }); } });
    };
    k.walk('alon', [a1], { h: headingOf(g.x - a1.x, g.z - a1.z), then: () => pass('gideon', 'alon', () => { by = 'alon'; k.after(0.7, toYosef); }) });
  }
  function last() {
    const g = N.get('gideon') || O.gideonAt, c = rel(O.B, 0.75, -10.0);
    k.cam({ x: c.x, y: O.y + 1.62, z: c.z, lx: g.x, ly: O.y + 1.5, lz: g.z, fov: 38, ...HOLD });
    N.lookAt('gideon', O.yosefAt.x, O.y + 1.6, O.yosefAt.z); N.talk('gideon', true);
    k.say(pick(k.s, 'm24.18'), 'scene', () => {
      N.talk('gideon', false); k.cam({ ...wide, ...HOLD });
      k.walk('gideon', [rel(O.B, 2.6, -6.2)]);
      k.after(2.4, () => { k.st.fin = true; });
    });
  }
  return {
    enter() {
      night(k); O = blockade(k); phase(k, 'stop');
      const own = [() => { paperBase(); }, () => { if (!O.gid) O.park(null); }, () => O.people(), () => {
        sheet = deedSheet(0.86); sheet.left.visible = false; sheet.right.position.set(-0.24, 0, 0); sheet.right.rotation.x = 1.15; sheet.group.visible = false;
        k.add(sheet.group); k.onDispose(() => sheet.dispose());
      }];
      ready(k, O, () => k.onTick(() => { const f = own.shift(); if (f) f(); }));
    },
    exit() { k.st.req = null; },
    tick(dt) {
      if (!sheet) return 'hold';
      const p = k.pos(), ph = k.st.phase;
      if (ph === 'stop') {
        if (!said11 && dist(p, O.B) < 48) { said11 = true; if (N) N.talk('alon', true); k.say(pick(k.s, 'm24.11'), 'scene', () => { if (N) N.talk('alon', false); }); }
        if (said11 && (!p.vid || p.kmh < 12)) {
          phase(k, 'walk', footNear(k, O.yosefAt));
          // גדעון יוצא מהמכונית שלו, והנייר ביד
          k.npc('gideon', { ...rel(O.B, 1.9, -7.1), h: wrap(O.B.h + Math.PI) }, { keep: true }); k.npc('alon', O.alonAt, { force: false, keep: true });
          k.walk('gideon', [O.gideonAt], { h: O.gideonAt.h, then: () => { if (by === 'gideon' && !mv) hold('gideon', true); } }); k.walk('alon', [O.alonAt], { h: O.alonAt.h });
          sheet.group.visible = true;
        }
      }
      if (ph === 'walk' && !p.vid && (dist(p, O.yosefAt) < 1.8 || dist(p, O.alonAt) < 3) && !k.busy()) talk(); // גם מי שניגש לאלון עצמו
      if (mv) { mv.u = Math.min(1, mv.u + dt / 0.85); if (mv.u >= 1) { const f = mv.then; mv = null; f(); } }
      if (sheet.group.visible) place();
      return k.st.fin ? 'done' : 'hold';
    },
    target() { const ph = k.st.phase; return ph === 'stop' ? { x: O.yosefAt.x, z: O.yosefAt.z, radius: 24, label: 'המחסום' } : ph === 'walk' ? { ...O.yosefAt, radius: 1.2, label: 'רס"ר אלון' } : null; },
    objective() { const ph = k.st.phase; return ph === 'stop' ? 'עצור ליד המחסום של רס"ר אלון' : ph === 'walk' ? 'גש אל רס"ר אלון' : 'הקשב לרס"ר אלון'; },
  };
};

// ---------- m25: השולחן בפתח המוסך ----------
function nearestOnPoly(R, p) {
  let best = null;
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length], dx = b[0] - a[0], dz = b[1] - a[1], u = clamp(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), x = a[0] + dx * u, z = a[1] + dz * u, d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.d) best = { d, x, z };
  }
  return best;
}
function garageSet(k) {
  return persist('m25-table', k, (kk) => {
    const E = kk.E, W = E.api('world'), poi = W.poi('garage_turbo'), r = W.nearestRoad(poi.x, poi.z, 60);
    let ox = r ? r.x - poi.x : 0, oz = r ? r.z - poi.z : -1; const l = Math.hypot(ox, oz) || 1; ox /= l; oz /= l;
    const later = [() => { paperBase(); }];
    let sheet = null;
    // T.h — אל הרחוב; יוסף עומד בצד הרחוב, שבתאי בצד המוסך
    // 1.85 מ' מהקיר של המוסך: שבתאי עומד בין השולחן לקיר. בלי בניין ליד (רחבת המתחם) — ליד הנקודה עצמה
    const bd = poi.building != null && (W.data().buildings || []).find((q) => q.id === poi.building), hit = bd ? nearestOnPoly(bd.poly, poi) : null, wall = !!hit && hit.d < 6, off = wall ? 1.85 - hit.d : -0.35;
    const T = { x: poi.x + ox * off, z: poi.z + oz * off, h: headingOf(ox, oz) }, y = Math.max(groundY(E, T.x, T.z), groundY(E, T.x + ox, T.z + oz)) + 0.01, top = 0.84;
    const root = sceneGroup(E, 'm25-table'); root.position.set(T.x, y, T.z); root.rotation.y = -T.h; // מקומי: ‎-Z אל הרחוב
    const b = baker([{ x: 0, y: 1.95, z: 0, k: 1.7 }, { x: 0, y: 2.4, z: -1.5, k: 0.5 }], 0.13), box = new THREE.BoxGeometry(1, 1, 1), cy = new THREE.CylinderGeometry(1, 1, 1, 14), ball = new THREE.SphereGeometry(1, 10, 8);
    const B = (c, x, yy, z, sx, sy, sz, ry = 0, o) => b.add(box, c, M4(x, yy, z, 0, ry, 0, sx, sy, sz), o), C = (c, x, yy, z, rr, h, o) => b.add(cy, c, M4(x, yy, z, 0, 0, 0, rr, h, rr), o);
    // שולחן עבודה מעץ עבה על רגלי ברזל
    for (let i = 0; i < 5; i++) B(i % 2 ? '#8a5c36' : '#7c5230', 0, top - 0.035, -0.4 + i * 0.2, 2.3, 0.07, 0.192);
    for (const x of [-1.02, 1.02]) for (const z of [-0.4, 0.4]) B('#33383f', x, 0.4, z, 0.08, 0.8, 0.08);
    B('#33383f', 0, 0.22, 0.4, 2.04, 0.06, 0.06);
    // צלחת עוגיות, קומקום, כוסות תה, ארגז כלים, צמיגים
    C('#eef0f0', -0.78, top + 0.012, -0.18, 0.17, 0.02); C('#d5dada', -0.78, top + 0.02, -0.18, 0.12, 0.012);
    const rn = rand(8);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, q = i < 6 ? 0.095 : 0.04, up = i < 6 ? 0 : 0.022, x = -0.78 + Math.cos(a) * q, z = -0.18 + Math.sin(a) * q;
      C(i % 3 ? '#c98d48' : '#a86c30', x, top + 0.036 + up, z, 0.042, 0.02);
      for (let j = 0; j < 3; j++) B('#4a2a16', x + (rn() - 0.5) * 0.045, top + 0.05 + up, z + (rn() - 0.5) * 0.045, 0.011, 0.01, 0.011);
    }
    C('#2f6f8f', -0.95, top + 0.1, 0.26, 0.085, 0.2); C('#23566f', -0.95, top + 0.21, 0.26, 0.05, 0.03); B('#23566f', -0.83, top + 0.13, 0.26, 0.09, 0.03, 0.03);
    for (const [x, z] of [[-0.55, 0.3], [0.5, 0.33], [0.98, -0.3]]) { C('#dfe9ea', x, top + 0.05, z, 0.036, 0.1); C('#a5541c', x, top + 0.098, z, 0.031, 0.006); }
    B('#c8312b', 1.0, 0.16, 0.95, 0.5, 0.26, 0.26, 0.2); B('#9aa1a6', 1.0, 0.32, 0.95, 0.3, 0.03, 0.05, 0.2);
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.25, 0.1, 8, 18), i % 2 ? '#24262a' : '#1b1d20', M4(-1.75, 0.1 + i * 0.2, 1.0, Math.PI / 2));
    // סוכך בד (כחול ולבן), עמודים, ושרשרת נורות
    for (const [x, z, h] of [[-2.15, 1.25, 2.95], [2.15, 1.25, 2.95], [-2.15, -1.75, 2.55], [2.15, -1.75, 2.55]]) C('#454b53', x, h / 2, z, 0.035, h);
    for (let i = 0; i < 10; i++) {
      const x0 = -2.25 + i * 0.45, x1 = x0 + 0.45, c = i % 2 ? '#e9ecee' : '#1f63b5';
      b.add(quad([x0, 2.96, 1.35], [x1, 2.96, 1.35], [x1, 2.56, -1.85], [x0, 2.56, -1.85]), c, null, { glow: 0.2 });
      b.add(quad([x0, 2.95, 1.35], [x0, 2.55, -1.85], [x1, 2.55, -1.85], [x1, 2.95, 1.35]), c);
      b.add(quad([x1, 2.38, -1.86], [x0, 2.38, -1.86], [x0, 2.56, -1.86], [x1, 2.56, -1.86]), c, null, { glow: 0.35 });
    }
    for (let i = 0; i <= 12; i++) { const u = i / 12, x = -2.15 + 4.3 * u, yy = 2.36 - Math.abs(Math.sin(u * 3 * Math.PI)) * 0.14; b.add(ball, '#ffd98a', M4(x, yy, -1.8, 0, 0, 0, 0.045, 0.045, 0.045), { glow: 1.5 }); if (i < 12) { const y2 = 2.36 - Math.abs(Math.sin(((i + 1) / 12) * 3 * Math.PI)) * 0.14; b.add(box, '#22252a', M4(x + 0.18, (yy + y2) / 2 + 0.05, -1.8, 0, 0, Math.atan2(y2 - yy, 0.358), 0.36, 0.012, 0.012)); } }
    C('#22252a', 0, 2.52, 0, 0.008, 0.42); b.add(new THREE.CylinderGeometry(0.06, 0.24, 0.17, 16, 1, true), '#1f7a4c', M4(0, 2.26, 0), { glow: 0.6 }); b.add(ball, '#fff0c0', M4(0, 2.17, 0, 0, 0, 0, 0.075, 0.075, 0.075), { glow: 1.6 });
    const m = new THREE.MeshBasicMaterial({ vertexColors: true }); root.add(b.mesh(m, later));
    const pm = glowMat(0xffa552, 0.8), pool = new THREE.Mesh(new THREE.CircleGeometry(4.4, 32), pm); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.06, -0.3); root.add(pool);
    // אור המנורה על קיר המוסך שמאחורי השולחן
    if (wall) { const wl = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.6), pm); wl.rotation.y = Math.PI; wl.position.set(0, 1.55, 1.78); root.add(wl); }
    // הטלפון של ריבי: מסך דולק עם גלי קול
    const pc = document.createElement('canvas'); pc.width = 128; pc.height = 224;
    const pq = pc.getContext('2d'), pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
    let level = 0, drawn = -1, t = 0;
    const phoneDraw = (n) => {
      if (n === drawn) return; drawn = n;
      pq.fillStyle = '#10222e'; pq.fillRect(0, 0, 128, 224); pq.fillStyle = '#25c2a0'; pq.beginPath(); pq.arc(64, 70, 34, 0, TAU); pq.fill();
      pq.textAlign = 'center'; pq.textBaseline = 'middle'; pq.fillStyle = '#06251d'; pq.font = `900 44px ${FONT}`; pq.fillText('ר', 64, 72); pq.fillStyle = '#eafff8'; pq.font = `800 26px ${FONT}`; pq.fillText('ריבי', 64, 126);
      for (let i = 0; i < 7; i++) { const h = n ? 8 + ((i * 37 + n * 23) % 34) : 6; pq.fillStyle = n ? '#7dffd8' : '#3d6a62'; pq.fillRect(24 + i * 12, 172 - h / 2, 7, h); }
      pt.needsUpdate = true;
    };
    phoneDraw(0);
    const phm = new THREE.MeshBasicMaterial({ map: pt }), bodyM = new THREE.MeshBasicMaterial({ color: 0x14171b }), ph = new THREE.Group();
    ph.position.set(0.72, top + 0.105, 0.02); ph.rotation.set(-0.28, Math.PI + 0.25, 0, 'YXZ'); root.add(ph);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.184), phm); scr.position.z = 0.009; ph.add(scr, new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.014), bodyM));
    // הגיליון על השולחן, אל הקורא
    later.push(() => { sheet = deedSheet(1.1); sheet.group.position.set(0, top + 0.006, -0.06); sheet.group.rotation.y = Math.PI; root.add(sheet.group); sheet.left.visible = sheet.right.visible = false; });
    const unsolid = solid(E, { x: T.x, z: T.z, r: 4, boxes: [-0.8, 0, 0.8].map((x) => { const a = rel(T, x, 0); return { minX: a.x - 0.44, maxX: a.x + 0.44, minZ: a.z - 0.44, maxZ: a.z + 0.44, h: 1, id: 'm25-table' }; }) });
    const crew = { shabtai: { ...rel(T, 0.25, -0.95), h: T.h }, yoni: { ...rel(T, -1.62, 0.05), h: wrap(T.h + Math.PI / 2) }, shuki: { ...rel(T, 1.62, 0.15), h: wrap(T.h - Math.PI / 2) } };
    const N = E.api('npc'), ids = Object.keys(crew);
    if (N && N.spawn) for (const id of ids) later.push(() => { const a = crew[id]; N.spawn(id, { x: a.x, z: a.z, heading: a.h }); N.lookAt(id, T.x, y + 1.0, T.z); });
    return {
      T, y, top, crew, later, get sheet() { return sheet; }, at: T, far: 95, yosefAt: { ...rel(T, 0, 1.02), h: wrap(T.h + Math.PI) },
      P: (rr, f, yy) => { const a = rel(T, rr, f); return { x: a.x, y: y + yy, z: a.z }; },
      speak(on) { level = on ? 1 : 0; },
      cast(k2) { for (const id of ids) k2.npc(id, crew[id], { force: false, keep: true }); }, // הצוות רשום אצל הבמה (מבטים, קולות) בלי להזיז אותו
      tick(dt) { t += dt; phoneDraw(level ? 1 + (Math.floor(t * 9) % 6) : 0); },
      destroy() {
        unsolid(); if (sheet) sheet.dispose();
        for (const id of ids) { const g = N && N.get && N.get(id); if (g && dist(g, T) < 12) { N.follow(id, null); N.despawn(id); } }
        root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const o of [m, pm, phm, bodyM, pt]) o.dispose(); root.userData.dispose();
      },
    };
  });
}
// הרחבה מול השולחן פנויה: הרכב של יוסף חונה 15 מ' בצד ולא על הדרך אל השולחן ולא מול המצלמה (גם מי שממשיך מכאן אחרי טעינה)
function clearFront(k) {
  const E = k.E, g = k.poi('garage_turbo'), r = E.api('world').nearestRoad(g.x, g.z, 60);
  try { E.api('traffic').clearArea(g.x, g.z, 14); const C = E.api('city'), L = []; for (let x = -9; x <= 9; x += 3) for (let z = -9; z <= 9; z += 3) L.push({ x: g.x + x, z: g.z + z }); if (C.parkedClear) C.parkedClear(L, 2); } catch { /* */ }
  const C = E.api('city'), all = k.V.list ? k.V.list() : [], used = [];
  // במוסך הישן — ליד המדרכה, לאורך הרחוב. במתחם אין רחוב ליד השולחן: מצידי הרחבה
  const onRoad = r && dist(r, g) < 14, h = g.heading || 0, spots = [];
  if (onRoad) for (const f of [15, -15, 23, -23, 31, -31, 40, -40, 50, -50]) { const q = E.shoulder(rel({ x: r.x, z: r.z, h: r.heading }, 0, f), 0.3); if (q) spots.push(q); }
  else for (const [x, f] of [[14, 0], [-14, 0], [14, -8], [-14, -8], [20, 0], [-20, 0], [0, -18]]) { const q = rel({ x: g.x, z: g.z, h }, x, f); spots.push({ x: q.x, z: q.z, heading: h }); }
  for (const v of all) {
    if (v.driver === 'ai' || (dist(v, g) > 11 && !(onRoad && dist(v, r) < 9))) continue;
    const q = spots.find((a) => !used.includes(a) && dist(a, g) > 11 && !E.isWater(a.x, a.z) && !all.some((o) => o.id !== v.id && dist(o, a) < 5) && (onRoad || !(C.collidersNear(a.x, a.z, 2.6) || []).length))
      || spots.find((a) => !used.includes(a) && dist(a, g) > 11 && !E.isWater(a.x, a.z) && !all.some((o) => o.id !== v.id && dist(o, a) < 3.6)); // הכול צפוף — העיקר לא על מקום השולחן
    if (!q) continue;
    used.push(q); k.V.teleport(v.id, { x: q.x, z: q.z, heading: q.heading });
  }
}
const home = (k) => {
  let S = null, waved = false;
  return {
    enter() { night(k); setWeather(k, 'cloudy', 25); if (dist(k.pos(), k.poi('garage_turbo')) < 30) clearFront(k); },
    tick() {
      const p = k.pos();
      if (!S && dist(p, k.poi('garage_turbo')) < 200) { S = garageSet(k); ready(k, S, () => S.cast(k)); }
      if (S && built(S) && k.N && !waved && dist(p, S.T) < 45) { waved = true; k.N.wave('yoni', true); k.after(3.5, () => k.N.wave('yoni', false)); }
      return undefined;
    },
    objective: (base) => (S ? 'כולם מחכים ליד השולחן המואר — עצור ליד המוסך' : base),
  };
};
const joinStage = (k) => {
  let S, C, j = -1, inT = -1, inR = -1, revT = -1, hop = false;
  const by = (...ids) => pick(k.s, ...ids);
  const near = () => dist(k.pos(), S.yosefAt) <= 2.4;
  // החצי הראשון, ואז החצי השני — שתי תנועות
  // החצי השני ביד: A/D מסובבים אותו עד ששולי הקרע מתאימים, ואז הוא נצמד. מי שלא מסובב — אחרי 12 שנ' הוא מסתובב לשם לבד
  const FIT = { from: 0.95, max: 1.25, speed: 0.75, hit: 0.1, tip: 5, auto: 12 };
  let fit = null;
  function turn() {
    try { const u = k.E.api('ui'); if (u.closeBrief) u.closeBrief(); } catch { /* */ } // כרטיס המשימה (נסגר רק בנסיעה) כיסה את החצי הראשון
    phase(k, 'fit'); k.lock(true); k.lightYosef(); face(k, S.yosefAt); k.pose('work'); k.cam({ ...C.fit, ...HOLD });
    S.sheet.right.visible = true; inR = 2; fit = { a: FIT.from, v: 0, t: 0, on: 0, side: 0 };
  }
  function fitTick(dt) {
    const f = fit, l = keyDown(k.E, 'left'), r = keyDown(k.E, 'right'), auto = f.t > FIT.auto, key = l === r ? 0 : l ? 1 : -1; f.t += dt;
    f.v += ((auto ? -Math.sign(f.a) * 0.6 : key * FIT.speed) - f.v) * Math.min(1, dt * 7);
    f.a = clamp(f.a + f.v * dt, -FIT.max, FIT.max);
    S.sheet.join(0); S.sheet.right.rotation.y += f.a;
    const side = f.t > FIT.tip ? Math.sign(f.a) : 0; if (side !== f.side) { f.side = side; k.M.dirty = true; }
    f.on = Math.abs(f.a) < FIT.hit && (!key || auto) ? f.on + dt : 0;
    if (f.on > 0.25) { fit = null; k.sound('click'); put(true); }
  }
  function put(second) {
    phase(k, second ? 'join' : 'first'); k.lock(true); k.cinema(true); k.lightYosef(); face(k, S.yosefAt); k.pose('work'); k.cam({ ...C.sheet, ...HOLD });
    if (!second) {
      S.sheet.left.visible = true; inT = 0;
      // המצלמה נשארת מעל השולחן: רואים את החצי הראשון ואת המקום של השני
      k.after(1.1, () => { S.sheet.right.visible = true; inR = 0; });
      k.after(2.0, () => { k.pose(null); k.cinema(false); phase(k, 'second', footNear(k, S.yosefAt)); });
      return;
    }
    act(k, 'inspect', 'map_join'); j = 0;
    k.after(2.3, () => { k.pose('look'); read(); });
  }
  function read() {
    phase(k, 'read');
    k.dialogue(by('m25.02', 'm25.03', 'm25.04', 'm25.05', 'm25.06'), {
      wide: C.wide, holdCam: true, shots: { 'm25.02': C.side, 'm25.03': C.phone, 'm25.04': C.read },
      onLine: (id) => {
        S.speak(id === 'm25.03');
        if (id === 'm25.04') revT = 0; else if (revT >= 0) { revT = -1; S.sheet.reveal(6); }
        if (id === 'm25.05') yoni(true);
        if (id === 'm25.06') yoni(false);
      },
      then: () => { S.speak(true); S.sheet.reveal(6); k.pose(null); k.lock(true); k.cam({ ...C.phone, ...HOLD }); k.cinema(false); phase(k, 'phone', footNear(k, S.yosefAt)); },
    });
  }
  // יוני: העיניים יורדות אל השולחן (אין זהב), ואז הוא מבין, מביט בשבתאי ושם יד על הלב
  function yoni(sad) {
    const N = k.N; if (!N) return;
    if (sad) k.after(1.5, () => N.lookAt('yoni', S.T.x, S.y + 0.3, S.T.z));
    else k.after(2.4, () => { const g = N.get('shabtai'); if (g) N.lookAt('yoni', g.x, g.y + 1.6, g.z); N.gesture('yoni', 'thanks', 2.2); });
  }
  function plan() {
    phase(k, 'plan'); k.lock(true); k.cinema(true); k.lightYosef(); face(k, S.yosefAt);
    k.dialogue(by('m25.07', 'm25.08', 'm25.09', 'm25.10', 'm25.11'), {
      wide: C.wide, holdCam: true, shots: { 'm25.07': C.phone, 'm25.09': 'wide', 'm25.10': C.shuki, 'm25.11': C.phone },
      onLine: (id) => { S.speak(/07|09|11/.test(id)); if (id === 'm25.10') jump(); },
      then: () => { S.speak(false); k.cam(null); k.st.fin = true; },
    });
  }
  // שוקי קופץ מרוב התלהבות
  function jump() {
    if (hop || !k.N || !k.N.follow) return;
    hop = true; let t = 0; const a = S.crew.shuki, y = k.ground(a.x, a.z);
    k.N.wave('shuki', true);
    k.onTick((dt) => { t += dt; if (t > 1.5 && hop) { hop = false; k.N.follow('shuki', null); k.N.wave('shuki', false); } });
    k.N.follow('shuki', () => ({ x: a.x, z: a.z, y: y + Math.abs(Math.sin(t * 4.2)) * 0.24, heading: a.h, state: 'stand' }));
  }
  return {
    enter() {
      night(k); clearFront(k); S = garageSet(k);
      const P = S.P;
      C = {
        sheet: camAt(P(0, 0.2, S.top + 0.98), P(0, 0.055, S.top), 44),
        // fit — מסובבים את החצי: כל השטר בין לוחות המסך · read — כל השטר מעל הכתובית, גם החתימה והחותמת
        fit: camAt(P(0.08, 0.17, S.top + 1.2), P(0.08, 0.025, S.top), 44), read: camAt(P(0, 0.42, S.top + 1.2), P(0, 0.2, S.top), 44),
        phone: camAt(P(0.38, 0.62, 1.22), P(0.76, -0.1, 0.96), 40),
        wide: camAt(P(-1.45, 3.1, 1.95), P(0.15, -0.1, 1.12), 50), side: camAt(P(1.55, 1.5, 1.72), P(-0.7, -0.25, 1.22), 46), shuki: camAt(P(-0.45, 0.75, 1.62), P(1.62, 0.15, 1.6), 52),
      };
      ready(k, S, () => { S.cast(k); S.sheet.left.visible = S.sheet.right.visible = false; S.sheet.reveal(0); S.sheet.join(0); k.warmFaces(); });
      phase(k, 'walk', footNear(k, S.yosefAt));
    },
    exit() { k.st.req = null; if (hop) k.N.follow('shuki', null); if (S) S.speak(false); },
    tick(dt) {
      if (inT >= 0 && inT < 1) { inT = Math.min(1, inT + dt / 0.8); S.sheet.join(0); S.sheet.left.position.z += (1 - ease(inT)) * 0.28; }
      if (inR >= 0 && inR < 1) { inR = Math.min(1, inR + dt / 0.7); S.sheet.join(0); S.sheet.right.position.z += (1 - ease(inR)) * 0.28; }
      if (j >= 0 && j < 1) { j = Math.min(1, j + dt / 1.5); S.sheet.join(j); if (j >= 1) k.sound('pickup'); }
      if (revT >= 0) { revT += dt; S.sheet.reveal(revT / 1.75); }
      if (fit) fitTick(dt);
      return k.st.fin ? 'done' : 'hold';
    },
    interact() {
      const ph = k.st.phase; if (k.pos().vid || !near() || !built(S)) return false;
      if (ph === 'walk') put(false); else if (ph === 'second') turn(); else if (ph === 'phone') plan(); else return false;
      return true;
    },
    target() { return /walk|second|phone/.test(k.st.phase) && !near() ? { ...S.yosefAt, radius: 1.2, label: 'השולחן' } : null; },
    objective() {
      const ph = k.st.phase;
      if (/walk|second|phone/.test(ph) && !near()) return 'גש אל השולחן';
      return ph === 'walk' ? 'F — הנח את החצי הראשון' : ph === 'second' ? 'F — הצמד אליו את החצי השני' : ph === 'fit' ? (fit && fit.side ? (fit.side > 0 ? 'D — עוד קצת, עד ששולי הקרע נפגשים' : 'A — עוד קצת, עד ששולי הקרע נפגשים') : 'A/D — סובב את החצי עד ששולי הקרע נפגשים') : ph === 'phone' ? 'F — ריבי רוצה לומר משהו: הגבר את הרמקול' : ph === 'read' ? 'קרא את הכתב שמתגלה' : ph === 'plan' ? 'הקשב לצוות — מתכננים את הלילה' : 'חבר את שני חלקי השטר';
    },
  };
};
// הנסיעה לארכיון: הצוות נשאר ליד השולחן ומנופף, והעננים נפתחים
const drive = (k) => {
  return {
    enter() {
      night(k); setWeather(k, 'clear', 30);
      if (dist(k.pos(), k.poi('garage_turbo')) > 60) return;
      const S = garageSet(k);
      ready(k, S, () => {
        S.cast(k); S.sheet.left.visible = S.sheet.right.visible = false; // השטר עם יוסף
        if (k.N) { k.N.wave('yoni', true); k.after(6, () => k.N.wave('yoni', false)); }
      });
    },
    objective: (base) => (k.pos().vid ? base + ' · ריבי על הקו' : undefined),
  };
};

// ---------- m25.s4: חדר העיון בארכיון (הפנים האמיתי: city/rooms/archive.js, העוגן reading_stand) ----------
const roomsOf = (E) => { try { const C = E.api('city'); return C && typeof C.rooms === 'function' ? C.rooms() : null; } catch { return null; } };
// השטר, ספר החותמות והזכוכית המגדלת. G — על משטח השולחן; הקורא בצד ‎-Z. steps — הבנייה, אחד בכל צעד
function stampDesk() {
  const G = new THREE.Group(), own = [], box = new THREE.BoxGeometry(1, 1, 1), AX = -0.42, BX = 0.42; // השטר משמאל, הספר מימין
  const BW = 1100, BH = 760, bw = 0.72, bdp = 0.5, SWD = 0.84, SDP = (SWD * SH) / SW;
  const stampA = { x: AX - (STAMP.x - 0.5) * SWD, z: -(STAMP.y - 0.5) * SDP }, stampB = { x: BX - (0.25 - 0.5) * bw, z: -(320 / BH - 0.5) * bdp };
  let sheet = null, look = null, bm = null;
  const steps = [() => { paperBase(); }, () => {
    const cover = new THREE.MeshBasicMaterial({ vertexColors: true }); own.push(cover);
    const bc = document.createElement('canvas'); bc.width = BW; bc.height = BH;
    {
      const q = bc.getContext('2d'); q.fillStyle = '#eadfbf'; q.fillRect(0, 0, BW, BH);
      const g = q.createLinearGradient(BW * 0.4, 0, BW * 0.6, 0); g.addColorStop(0, 'rgba(70,44,16,0)'); g.addColorStop(0.5, 'rgba(70,44,16,.55)'); g.addColorStop(1, 'rgba(70,44,16,0)'); q.fillStyle = g; q.fillRect(0, 0, BW, BH);
      q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#3a2412'; q.font = `900 44px ${FONT}`; q.fillText('ספר החותמות', BW * 0.76, 70); q.fillText('חותם המייסד', BW * 0.25, 70); q.font = `700 32px ${FONT}`; q.fillText('השנה הראשונה לעיר', BW * 0.76, 122);
      q.fillStyle = 'rgba(58,36,18,.5)'; for (let i = 0; i < 14; i++) q.fillRect(BW * 0.56 + (i % 3) * 20, 180 + i * 38, BW * 0.38 - (i % 3) * 20, 4); for (let i = 0; i < 4; i++) q.fillRect(BW * 0.07 + i * 22, 560 + i * 38, BW * 0.36 - i * 22, 4);
      drawEagleStamp(q, BW * 0.25, 320, 160, 'rgba(150,26,24,.9)', true);
    }
    const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8; bm = new THREE.MeshBasicMaterial({ map: bt }); own.push(bt, bm);
    const bookG = new THREE.PlaneGeometry(bw, bdp, 12, 1);
    { const p = bookG.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.035 * Math.sin(Math.min(1, Math.abs(p.getX(i)) / 0.36) * Math.PI * 0.8)); bookG.rotateX(-Math.PI / 2); bookG.rotateY(Math.PI); }
    const book = new THREE.Mesh(bookG, bm); book.userData.free = true; book.position.set(BX, 0.03, 0); G.add(book);
    const cb = baker([], 1); cb.add(box, '#5a2418', M4(BX, 0.012, 0, 0, 0, 0, 0.78, 0.022, 0.55), { glow: 0.55 }); G.add(cb.mesh(cover));
  }, () => {
    sheet = deedSheet(SWD); sheet.join(1); sheet.reveal(6); sheet.group.position.set(AX, 0.012, 0); sheet.group.rotation.y = Math.PI; G.add(sheet.group);
    // הזכוכית המגדלת: בתוך הטבעת — אותו ציור, מוגדל
    const mag = new THREE.Group(); G.add(mag);
    const rm = new THREE.MeshBasicMaterial({ color: 0xc9a24a }), hm = new THREE.MeshBasicMaterial({ color: 0x3a2414 }); own.push(rm, hm);
    const ringG = new THREE.TorusGeometry(0.085, 0.009, 8, 30); ringG.rotateX(Math.PI / 2);
    const hG = new THREE.CylinderGeometry(0.011, 0.014, 0.15, 8); hG.rotateX(Math.PI / 2); hG.translate(0, 0, -0.165);
    const lensG = new THREE.CircleGeometry(0.083, 32); lensG.rotateX(-Math.PI / 2);
    const lens = new THREE.Mesh(lensG, sheet.mat), ring = new THREE.Mesh(ringG, rm), hd = new THREE.Mesh(hG, hm); for (const o of [lens, ring, hd]) { o.userData.free = true; mag.add(o); }
    look = (x, z, onBook) => {
      mag.position.set(x, 0.085, z); lens.material = onBook ? bm : sheet.mat;
      const w = onBook ? bw : sheet.w, d = onBook ? bdp : sheet.d, cx = onBook ? BX : AX, U = lensG.attributes.uv, p = lensG.attributes.position, zoom = onBook ? 1.75 : 2.3;
      for (let i = 0; i < p.count; i++) U.setXY(i, 0.5 - (x + p.getX(i) / zoom - cx) / w, 0.5 + (z + p.getZ(i) / zoom) / d);
      U.needsUpdate = true;
    };
    look(stampA.x + 0.1, stampA.z - 0.16, false);
  }];
  return { G, steps, stampA, stampB, look: (x, z, onBook) => look(x, z, onBook), dispose() { G.removeFromParent(); if (sheet) sheet.dispose(); G.traverse((o) => { if (o.userData.free && o.geometry) o.geometry.dispose(); }); box.dispose(); for (const o of own) o.dispose(); } };
}
const archive = (k) => {
  const RM = roomsOf(k.E), door = RM && RM.door ? RM.door('archive') : null, at = door || k.place('archive', 'foot');
  let R = null, D = null, T = null, off = null, u = -1, dawnT = -1, day = null, pan = null, doorT = 0;
  const smooth = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
  const shut = () => !door || doorT > 10; // אין חדרים, או שהחדר לא נפתח: משווים ליד הדלת, ולא נתקעים
  const here = () => !!R && RM.building() === 'archive';
  const setTime = (tod) => { try { k.E.api('core').setTime(tod, day); } catch { /* */ } };
  // נקודה על השולחן (במערכת של stampDesk) → צירי החדר
  const P = (x, up, z) => ({ x: T.x - x, y: T.y + up, z: T.z - z });
  const over = (x, z, h, fov) => ({ c: { ...P(x, h, z - 0.14), fov }, l: P(x, 0, z) });
  const cut = (s) => { if (here()) R.shot(s.c, s.l, 60); };
  function move(a, b, sec, then) { pan = { a, b, sec, t: 0, then }; cut(a); }
  function build() {
    const a = R.anchor('reading_stand'); T = { x: a.x - 1.2, y: 0.792, z: a.z - 0.98, yaw: a.yaw, storey: a.storey }; // שולחן העיון הראשון, ליד המנורה
    D = stampDesk(); D.G.position.set(T.x, T.y, T.z); D.G.rotation.y = Math.PI;
  }
  function entered(r) {
    if (k.st.phase !== 'walk') return;
    if (D) D.dispose();
    R = r; build();
    const mine = D, sc = k.group().parent, root = sc && sc.getObjectByName('rooms-archive');
    mine.steps.push(() => { mine.G.traverse((o) => o.layers.set(8)); if (root) root.add(mine.G); }); // 8 — שכבת הפנים (kit_run.js ROOMS_LAYER)
    r.goal = { x: T.x, z: T.z + 0.95, storey: T.storey, label: 'שולחן העיון' };
    r.removeAction('archive_book'); r.removeAction('read');
    k.roomAction(r, { id: 'm25_stamps', room: 'hall', at: [T.x, T.z + 0.95], r: 2.2, text: 'להשוות את החותמות', when: () => k.st.phase === 'walk' && !mine.steps.length, run: compare });
    k.dirty();
  }
  function compare() {
    phase(k, 'look'); act(k, 'inspect', 'stamp_compare'); R.goal = null; R.locked = true; k.cinema(true); u = 0;
    R.walker.place(T.x, T.z + 0.98, 0, T.storey);
    // קודם שני המסמכים מלמעלה, ואז המצלמה צמודה לזכוכית: החותמת והסדק ממלאים את התמונה
    const all = over(0, -0.02, 1.1, 46), a = over(D.stampA.x - 0.02, D.stampA.z + 0.02, 0.78, 24), b = over(D.stampB.x - 0.03, D.stampB.z + 0.03, 0.78, 26);
    move(all, all, 0.9, () => move(all, a, 1.4, () => k.after(2.2, () => move(a, b, 1.7))));
    k.after(1.2, () => k.say(pick(k.s, 'm25.15'), k.s.kind, sunrise));
  }
  // השחר: השעון זז קדימה, ויוסף מביט אל החלונות של האולם
  function sunrise() {
    if (u >= 0 && u < 8.4) { k.after(8.4 - u, sunrise); return; } // קודם רואים גם את החותמת שבספר
    const t = k.E.api('core').time(); day = t.day + (t.tod > 12 ? 1 : 0); dawnT = 0; pan = null;
    if (here()) { R.walker.place(T.x - 0.9, -3.1, Math.PI, T.storey); cut({ c: { x: T.x - 3.4, y: 1.9, z: -7.2, fov: 58 }, l: { x: T.x - 0.5, y: 1.5, z: -0.5 } }); }
    k.after(1.6, () => k.say(pick(k.s, 'm25.16'), k.s.kind, () => k.after(1.6, () => { k.st.fin = true; })));
  }
  const free = () => { if (here()) { R.shot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0); R.locked = false; } };
  return {
    enter() {
      night(k); phase(k, 'walk', { get foot() { return !here() && dist(k.pos(), at) < 30; } });
      if (RM && RM.onEnter) off = RM.onEnter('archive', entered);
      k.onDispose(() => { if (typeof off === 'function') off(); free(); if (D) D.dispose(); });
    },
    exit(ok) { k.st.req = null; if (ok && dawnT >= 0) setTime(6.3); },
    tick(dt) {
      if (door && k.st.phase === 'walk') { const p = k.pos(); if (here() || p.vid || dist(p, at) > 2.4) { if (doorT <= 10) doorT = 0; } else if (RM.state() === 'out') doorT += dt; }
      if (R && !here() && k.st.phase === 'walk') { R = null; if (D) { D.dispose(); D = null; } }
      if (D && D.steps.length) { D.steps.shift()(); if (!D.steps.length) k.dirty(); }
      if (pan) {
        const q = pan, m = (q.t = Math.min(q.sec, q.t + dt)) / q.sec, e = ease(m), mix = (a, b) => ({ x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, z: a.z + (b.z - a.z) * e, fov: a.fov + (b.fov - a.fov) * e });
        cut({ c: mix(q.a.c, q.b.c), l: mix(q.a.l, q.b.l) });
        if (m >= 1) { pan = null; if (q.then) q.then(); }
      }
      if (u >= 0 && D) {
        // מעל החותמת של השטר → מעבר → מעל החותמת שבספר. הסדק למעלה ומימין למרכז החותמת, ולכן ‎-x ו-‎+z
        u += dt; const a = D.stampA, b = D.stampB, m = smooth(4.5, 6.2, u), w = 0.006;
        D.look(a.x + (b.x - a.x) * m - 0.026 - 0.022 * m + Math.sin(u * 1.7) * w, a.z + (b.z - a.z) * m + 0.029 + 0.023 * m + Math.cos(u * 1.3) * w, m > 0.5);
      }
      if (dawnT >= 0) { const o = dawnT; dawnT += dt; const q = smooth(0, 5, dawnT); if (q < 1 && Math.floor(o * 5) !== Math.floor(dawnT * 5)) setTime(4.7 + 1.55 * q); }
      return k.st.fin ? 'done' : 'hold';
    },
        interact() { if (!shut() || here() || k.st.phase !== 'walk' || dist(k.pos(), at) > 3) return false; phase(k, 'look'); act(k, 'inspect', 'stamp_compare'); k.say(pick(k.s, 'm25.15'), k.s.kind, sunrise); return true; },
    target() { return k.st.phase !== 'walk' || (shut() && dist(k.pos(), at) < 2.6) || (RM && RM.state && RM.state() !== 'out') ? null : { x: at.x, z: at.z, radius: 1.6, label: 'דלת הארכיון' }; },
    objective() { return k.st.phase !== 'walk' ? 'אותו סדק בכנף' : here() ? (RM.room() === 'hall' ? 'לך לשולחן עם המנורה הירוקה והשווה חותמות (F)' : 'חזור לאולם העיון') : !shut() ? 'היכנס לארכיון' : 'F — השווה את החותמות'; },
  };
};

export const STAGES = { 'm24.road': road, 'm24.tower': tower, 'm24.chase': chaseStage, 'm24.block': block, 'm25.home': home, 'm25.join': joinStage, 'm25.drive': drive, 'm25.archive': archive };
