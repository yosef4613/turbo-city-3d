// סרט הפתיחה — מודלים תלת־ממדיים בקוד בלבד (בלי קובצי מודל/תמונה): מטוס נוסעים של "טורבו אוויר",
// זאב המכונאי, ואולפן הרדיו של מרדכי. "ריאליזם מסוגנן" (PLAN.md §15): צורות נקיות, פרטים מעטים ומדויקים.
// יחידות: מטרים, Y למעלה, החזית אל ‎-Z (צפון) — כך ש-rotation.y = -heading מסובב נכון (§12.0).
// ביצועים (Intel HD 620): הגאומטריות מוזגו לפי חומר, צבע לקודקוד, אין אורות three — רק Basic/emissive והילות אדיטיביות.
// אין Math.random: כל "אקראיות" מזרע קבוע.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// =====================================================================================
// עזרים משותפים
// =====================================================================================
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const C = (hex) => new THREE.Color(hex);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function mat(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  _e.set(r[0], r[1], r[2], r[3] || 'XYZ');
  _q.setFromEuler(_e);
  if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(_v.set(p[0], p[1], p[2]), _q, _s);
}

// מכין גאומטריה למיזוג: לא־ממופתחת, רק position/normal/uv/color, עם טרנספורמציה וצבע לקודקוד.
// color: hex / Color / (x,y,z,out:Color)=>void · opt: {p,r,s} או {m} · uv: [u,v] קבוע או (x,y,z)=>[u,v]
const KEEP = new Set(['position', 'normal', 'uv']);
const _c = new THREE.Color();
function prep(geo, color = 0xffffff, opt = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  for (const k of Object.keys(g.attributes)) if (!KEEP.has(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  if (!g.attributes.normal) g.computeVertexNormals();
  if (opt.m) g.applyMatrix4(opt.m);
  else if (opt.p || opt.r || opt.s !== undefined) g.applyMatrix4(mat(opt.p, opt.r, opt.s ?? 1));
  const pos = g.attributes.position, n = pos.count;
  if (opt.uv || !g.attributes.uv) {
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const w = typeof opt.uv === 'function' ? opt.uv(pos.getX(i), pos.getY(i), pos.getZ(i)) : (opt.uv || [0.99, 0.01]);
      uv[i * 2] = w[0]; uv[i * 2 + 1] = w[1];
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  const col = new Float32Array(n * 3);
  const fixed = typeof color === 'function' ? null : (color instanceof THREE.Color ? color : C(color));
  for (let i = 0; i < n; i++) {
    if (fixed) _c.copy(fixed); else color(pos.getX(i), pos.getY(i), pos.getZ(i), _c);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// שיקוף ב-X של גאומטריה מוכנה (מהפך את סדר המשולשים כדי שהפנים יישארו בחוץ)
function mirrorX(src) {
  const g = src.clone();
  const p = g.attributes.position.array, nn = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; nn[i] = -nn[i]; }
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k].array, s = g.attributes[k].itemSize;
    for (let t = 0; t < a.length; t += s * 3) {
      for (let c = 0; c < s; c++) { const tmp = a[t + s + c]; a[t + s + c] = a[t + 2 * s + c]; a[t + 2 * s + c] = tmp; }
    }
  }
  return g;
}

class Parts {
  constructor() { this.lists = new Map(); }
  add(key, geo, color, opt) { return this.push(key, prep(geo, color, opt)); }
  push(key, g) { if (!this.lists.has(key)) this.lists.set(key, []); this.lists.get(key).push(g); return g; }
  merge(key) {
    const l = this.lists.get(key);
    if (!l || !l.length) return null;
    const g = l.length === 1 ? l[0] : mergeGeometries(l, false);
    if (l.length > 1) l.forEach((x) => x.dispose());
    this.lists.delete(key);
    g.computeBoundingSphere();
    return g;
  }
}

// משטח פרמטרי (u סביב, v לאורך). center(j) — נקודה פנימית לכל טבעת: מכוון את המשולשים החוצה.
function gridGeo(nu, vs, fn, { uvFn = null, center = null } = {}) {
  const nv = vs.length - 1, W = nu + 1;
  const P = new Float32Array(W * (nv + 1) * 3), UV = new Float32Array(W * (nv + 1) * 2);
  const v3 = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      fn(i / nu, vs[j], v3, j);
      const k = j * W + i;
      P[k * 3] = v3.x; P[k * 3 + 1] = v3.y; P[k * 3 + 2] = v3.z;
      const w = uvFn ? uvFn(i / nu, vs[j], v3) : [i / nu, vs[j]];
      UV[k * 2] = w[0]; UV[k * 2 + 1] = w[1];
    }
  }
  const idx = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal.array;
  // תפר (i=0 ו-i=nu באותו מקום) — ממוצע נורמלים
  for (let j = 0; j <= nv; j++) {
    const a = j * W, b = j * W + nu;
    if (Math.abs(P[a * 3] - P[b * 3]) + Math.abs(P[a * 3 + 1] - P[b * 3 + 1]) + Math.abs(P[a * 3 + 2] - P[b * 3 + 2]) < 1e-5) {
      for (let c = 0; c < 3; c++) { const m = (N[a * 3 + c] + N[b * 3 + c]) / 2; N[a * 3 + c] = m; N[b * 3 + c] = m; }
    }
  }
  // קטבים (טבעת שכל נקודותיה מתלכדות) — נורמל ממוצע
  for (let j = 0; j <= nv; j++) {
    let spread = 0;
    for (let i = 1; i <= nu; i++) for (let c = 0; c < 3; c++) spread += Math.abs(P[(j * W + i) * 3 + c] - P[j * W * 3 + c]);
    if (spread < 1e-5) {
      const s = [0, 0, 0];
      for (let i = 0; i <= nu; i++) for (let c = 0; c < 3; c++) s[c] += N[(j * W + i) * 3 + c];
      const l = Math.hypot(s[0], s[1], s[2]) || 1;
      for (let i = 0; i <= nu; i++) for (let c = 0; c < 3; c++) N[(j * W + i) * 3 + c] = s[c] / l;
    }
  }
  if (center) {
    let sum = 0;
    for (let j = 0; j <= nv; j++) {
      const cc = center(vs[j], j);
      for (let i = 0; i <= nu; i++) {
        const k = (j * W + i) * 3;
        sum += (P[k] - cc.x) * N[k] + (P[k + 1] - cc.y) * N[k + 1] + (P[k + 2] - cc.z) * N[k + 2];
      }
    }
    if (sum < 0) {
      const ix = g.index.array;
      for (let t = 0; t < ix.length; t += 3) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp; }
      for (let k = 0; k < N.length; k++) N[k] = -N[k];
    }
  }
  return g;
}
const linspace = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// פרופיל כנף (NACA 4 ספרות, קצה אחורי סגור). xc 0=קצה קדמי, 1=אחורי. מחזיר חצי עובי יחסי.
function nacaHalf(xc, T) {
  const x = clamp01(xc);
  return 5 * T * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
}
// משטח אווירודינמי לאורך מסלול. sec(s) → {le, chord, T, cd (כיוון המיתר), nd (כיוון העובי), x0, x1, camber}
function airfoilPoint(S, a, out) {
  const x0 = S.x0 ?? 0, x1 = S.x1 ?? 1;
  const xc = x0 + (x1 - x0) * (1 + Math.cos(2 * Math.PI * a)) / 2;
  let h = nacaHalf(xc, S.T);
  if (x1 < 1) h *= Math.sqrt(Math.max(0, 1 - Math.pow(clamp01((xc - (x1 - 0.14)) / 0.14), 2))); // קצה קטום נסגר
  const camb = (S.camber ?? 0) * Math.sin(Math.PI * xc);
  const y = camb + (a < 0.5 ? h : -h * (S.lower ?? 0.8));
  out.copy(S.le).addScaledVector(S.cd, xc * S.chord).addScaledVector(S.nd, y * S.chord);
  return out;
}
function loft(sec, stations, nu = 18, { uvFn = null, caps = '' } = {}) {
  const secs = stations.map(sec);
  const g = gridGeo(nu, stations, (u, s, out, j) => airfoilPoint(secs[j], u, out), {
    uvFn,
    center: (s, j) => secs[j].le.clone().addScaledVector(secs[j].cd, secs[j].chord * 0.35),
  });
  const out = [g];
  const capAt = (j, dirSign) => {
    const S = secs[j];
    const cen = S.le.clone().addScaledVector(S.cd, S.chord * (((S.x0 ?? 0) + (S.x1 ?? 1)) * 0.45));
    const pts = [];
    for (let i = 0; i < nu; i++) pts.push(airfoilPoint(S, i / nu, new THREE.Vector3()));
    const arr = [];
    for (let i = 0; i < nu; i++) { const a = pts[i], b = pts[(i + 1) % nu]; arr.push(cen.x, cen.y, cen.z, a.x, a.y, a.z, b.x, b.y, b.z); }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    cg.computeVertexNormals();
    // כיוון: החוצה לאורך המסלול
    const other = secs[j === 0 ? 1 : j - 1].le;
    const dir = S.le.clone().sub(other).multiplyScalar(dirSign);
    const n = cg.attributes.normal;
    if (n.getX(0) * dir.x + n.getY(0) * dir.y + n.getZ(0) * dir.z < 0) {
      const p = cg.attributes.position.array;
      for (let t = 0; t < p.length; t += 9) for (let c = 0; c < 3; c++) { const tmp = p[t + 3 + c]; p[t + 3 + c] = p[t + 6 + c]; p[t + 6 + c] = tmp; }
      cg.computeVertexNormals();
    }
    if (uvFn) {
      const p = cg.attributes.position, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const w = uvFn(0, 0, _v.set(p.getX(i), p.getY(i), p.getZ(i))); uv[i * 2] = w[0]; uv[i * 2 + 1] = w[1]; }
      cg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    return cg;
  };
  if (caps.includes('start')) out.push(capAt(0, 1));
  if (caps.includes('end')) out.push(capAt(secs.length - 1, 1));
  return out;
}

// טקסטורת הילה רדיאלית (Canvas, משותפת)
let glowTexShared = null, glowUsers = 0;
function glowTexture() {
  if (!glowTexShared) {
    const N = 64, cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.12, 'rgba(255,255,255,0.85)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.22)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.05)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
    glowTexShared = new THREE.CanvasTexture(cv);
    glowTexShared.colorSpace = THREE.SRGBColorSpace;
  }
  glowUsers++;
  return glowTexShared;
}
function releaseGlow() {
  glowUsers--;
  if (glowUsers <= 0 && glowTexShared) { glowTexShared.dispose(); glowTexShared = null; glowUsers = 0; }
}
function glowMaterial() {
  // הילה אדיטיבית שדוהה כשהריבוע נראה מהצד (בלי "קווים" חדים)
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTexture() }, opacity: { value: 1 } },
    vertexColors: true,
    vertexShader: `varying vec3 vC; varying vec2 vUv; varying float vF;
      void main() {
        vUv = uv; vC = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vF = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; uniform float opacity; varying vec3 vC; varying vec2 vUv; varying float vF;
      void main() {
        // u > 1.5 — הילה כיוונית (פנס נחיתה): נראית רק מקדימה
        bool dirl = vUv.x > 1.5;
        float a = texture2D(map, vec2(dirl ? vUv.x - 2.0 : vUv.x, vUv.y)).a;
        float f = dirl ? smoothstep(0.55, 0.97, vF) : smoothstep(0.08, 0.7, vF);
        gl_FragColor = vec4(vC * a * opacity * f, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
// הילה: שלושה ריבועים מצטלבים (נראית מכל כיוון) או ריבוע אחד קדימה (-Z)
function addGlow(parts, key, p, size, color, forwardOnly = false) {
  const q = (r) => parts.add(key, new THREE.PlaneGeometry(size, size), color, { p, r, uv: null });
  if (forwardOnly) {
    const g = q([0, Math.PI, 0]), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 2);
    return;
  }
  q([0, 0, 0]); q([0, Math.PI / 2, 0]); q([Math.PI / 2, 0, 0]);
}

function finishMesh(geo, material, { cast = true, receive = true, name = '' } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast; m.receiveShadow = receive; m.name = name;
  return m;
}
function countStats(root) {
  let drawCalls = 0, triangles = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    drawCalls++;
    const g = o.geometry;
    triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  return { drawCalls, triangles: Math.round(triangles) };
}
function disposeTree(root, extra = []) {
  const mats = new Set(), geos = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    geos.add(o.geometry);
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => {
    for (const k of ['map', 'emissiveMap']) if (m[k] && m[k] !== glowTexShared) m[k].dispose();
    if (m.uniforms && m.uniforms.map && m.uniforms.map.value === glowTexShared) releaseGlow();
    m.dispose();
  });
  extra.forEach((x) => x && x.dispose && x.dispose());
}
function envSetter(materials) {
  return (tex) => {
    for (const m of materials) {
      if (!m || m.isMeshBasicMaterial || m.isShaderMaterial) continue;
      m.envMap = tex || null;
      m.needsUpdate = true;
    }
  };
}

// =====================================================================================
// 1. מטוס נוסעים צר־גוף — "טורבו אוויר"
// =====================================================================================
// ראשית: על הקרקע, מתחת למרכז המטוס (הגלגלים נוגעים ב-y=0 כשהם פתוחים). החרטום ב-‎-Z.
export const AIRLINER_DIM = {
  length: 38.7, span: 34.8, height: 11.6, fuselageY: 3.6, radius: 1.98, noseZ: -19.2, tailZ: 19.5,
};

const LIVERY_DEFAULT = {
  name: 'טורבו אוויר',
  body: '#F1F1EE', // לבן פנינה
  belly: '#B4BAC0', // אפור־כסף
  blue: '#62C8F4',
  deep: '#2F5873',
  gold: '#FFE08A',
  window: '#0F161D',
};

export function createAirliner({ livery = {} } = {}) {
  const L = { ...LIVERY_DEFAULT, ...(typeof livery === 'object' && livery ? livery : {}) };
  const YC = AIRLINER_DIM.fuselageY, R = AIRLINER_DIM.radius;
  const ZN = AIRLINER_DIM.noseZ, ZNE = -13.0, ZT0 = 7.5, ZTE = 19.0, ZTIP = AIRLINER_DIM.tailZ;
  const fusR = (z) => {
    if (z < ZNE) { const t = clamp01((z - ZN) / (ZNE - ZN)); return R * Math.pow(1 - Math.pow(1 - t, 2.1), 0.6); }
    if (z <= ZT0) return R;
    if (z <= ZTE) { const t = (z - ZT0) / (ZTE - ZT0); return R * (1 - 0.8 * Math.pow(t, 1.5)); }
    const t = clamp01((z - ZTE) / (ZTIP - ZTE));
    return R * 0.2 * Math.sqrt(Math.max(0, 1 - t * t));
  };
  const fusDY = (z) => {
    const r = fusR(z);
    if (z < ZNE) return -(R - r) * 0.5;
    if (z <= ZT0) return 0;
    const zz = Math.min(z, ZTE);
    const rr = fusR(zz);
    return (R - rr) * 0.78;
  };

  // ---------- טקסטורת הצביעה (Canvas 2048×1024): גוף למעלה (שורות 0–640), זנב למטה ----------
  const TW = 2048, TH = 1024, FH = 624, FM = 8, ZA = -19.6, ZB = 19.6;
  const SX = TW / (ZB - ZA), SA = FH / (Math.PI * 2);
  const FIN = { z0: 11.0, y1: 11.6, S: 52, top: 660 };
  const cv = document.createElement('canvas');
  cv.width = TW; cv.height = TH;
  const g2 = cv.getContext('2d');
  g2.fillStyle = '#ffffff';
  g2.fillRect(0, 0, TW, TH);
  const fz = (z) => (z - ZA) * SX; // פיקסל x לפי z
  const fa = (a) => FM + a * SA; // פיקסל y לפי זווית (0=למעלה, π/2=ימין, π=בטן, 3π/2=שמאל)
  const aAt = (h, side) => (side > 0 ? Math.acos(Math.max(-1, Math.min(1, h / R))) : Math.PI * 2 - Math.acos(Math.max(-1, Math.min(1, h / R))));
  // גוף לבן פנינה
  g2.fillStyle = L.body;
  g2.fillRect(0, 0, TW, FH + 2 * FM);
  // בטן אפורה־כסף + קו הפרדה כחול עמוק דק
  const bellyA = 1.02;
  g2.fillStyle = L.belly;
  g2.fillRect(0, fa(Math.PI - bellyA), TW, fa(2 * bellyA));
  g2.fillStyle = L.deep;
  g2.fillRect(0, fa(Math.PI - bellyA) - 3, TW, 4);
  g2.fillRect(0, fa(Math.PI + bellyA) - 1, TW, 4);
  // "הסוויש" האחורי — כחול עמוק עם כחול בהיר ופס זהב, עולה אל הזנב
  const swoosh = (zs, w0, w1, color) => {
    g2.fillStyle = color;
    for (const side of [1, -1]) {
      g2.beginPath();
      const N = 60;
      for (let i = 0; i <= N; i++) {
        const z = lerp(zs, ZB, i / N);
        const w = lerp(w0, w1, smooth(zs, 17.5, z));
        const a = side > 0 ? w : Math.PI * 2 - w;
        if (i === 0) g2.moveTo(fz(z), fa(side > 0 ? 0 : Math.PI * 2)); g2.lineTo(fz(z), fa(a));
      }
      g2.lineTo(fz(ZB), fa(side > 0 ? 0 : Math.PI * 2));
      g2.closePath();
      g2.fill();
    }
  };
  swoosh(4.5, 0.0, 1.95, L.gold);
  swoosh(5.6, 0.0, 1.85, L.deep);
  swoosh(8.5, 0.0, 1.35, L.blue);
  swoosh(11.5, 0.0, 0.8, L.deep);
  // חלונות הנוסעים, דלתות ויציאות חירום
  const winH = 0.27; // גובה מרכז החלונות מעל ציר הגוף
  const doorZ = [-14.15, 12.7], exitZ = [-1.55, -0.75];
  const rrect = (x, y, w, h, r) => { g2.beginPath(); g2.roundRect(x, y, w, h, r); };
  for (const side of [1, -1]) {
    const a0 = aAt(winH + 0.17, side), a1 = aAt(winH - 0.17, side);
    const ya = Math.min(fa(a0), fa(a1)), yb = Math.max(fa(a0), fa(a1));
    g2.fillStyle = L.window;
    for (let z = -12.9; z <= 11.6; z += 0.53) {
      if (exitZ.some((e) => Math.abs(z - e) < 0.18)) continue;
      const w = 0.23 * SX;
      rrect(fz(z) - w / 2, ya, w, yb - ya, Math.min(w, yb - ya) * 0.45);
      g2.fill();
    }
    // דלתות: מתאר אפור דק
    g2.strokeStyle = 'rgba(90,98,108,0.85)';
    g2.lineWidth = 2;
    for (const dz of doorZ) {
      const t0 = aAt(1.05, side), t1 = aAt(-0.85, side);
      const y0 = Math.min(fa(t0), fa(t1)), y1 = Math.max(fa(t0), fa(t1));
      rrect(fz(dz) - 0.42 * SX, y0, 0.84 * SX, y1 - y0, 10);
      g2.stroke();
      // חלון קטן בדלת
      const wa = aAt(winH + 0.13, side), wb = aAt(winH - 0.13, side);
      g2.fillStyle = L.window;
      rrect(fz(dz) - 0.1 * SX, Math.min(fa(wa), fa(wb)), 0.2 * SX, Math.abs(fa(wa) - fa(wb)), 5);
      g2.fill();
    }
    for (const ez of exitZ) {
      const t0 = aAt(winH + 0.45, side), t1 = aAt(winH - 0.5, side);
      const y0 = Math.min(fa(t0), fa(t1)), y1 = Math.max(fa(t0), fa(t1));
      rrect(fz(ez) - 0.26 * SX, y0, 0.52 * SX, y1 - y0, 6);
      g2.stroke();
      const wa = aAt(winH + 0.17, side), wb = aAt(winH - 0.17, side);
      g2.fillStyle = L.window;
      rrect(fz(ez) - 0.115 * SX, Math.min(fa(wa), fa(wb)), 0.23 * SX, Math.abs(fa(wa) - fa(wb)), 6);
      g2.fill();
    }
    // דלת מטען (צד ימין בלבד)
    if (side > 0) {
      for (const cz of [-8.5, 7.0]) {
        const t0 = aAt(-0.95, side), t1 = aAt(-1.75, side);
        rrect(fz(cz) - 0.9 * SX, Math.min(fa(t0), fa(t1)), 1.8 * SX, Math.abs(fa(t0) - fa(t1)), 6);
        g2.stroke();
      }
    }
  }
  // חלונות הקוקפיט. פינות: [z, y] — גובה מעל ציר הגוף (מומר לזווית לפי הרדיוס המקומי), או [z, 'a', מעלות] — זווית מהקודקוד
  g2.fillStyle = L.window;
  const deg = Math.PI / 180;
  const aY = (z, y, side) => aAt((y - fusDY(z)) * (R / fusR(z)), side);
  const cockpit = [
    [[-17.55, 0.3], [-17.0, 0.36], [-16.55, 'a', 34], [-16.45, 'a', 1.5], [-17.25, 'a', 1.5]], // שמשה קדמית
    [[-16.9, 0.38], [-16.25, 0.44], [-16.05, 0.98], [-16.48, 1.02]], // חלון צד 1
    [[-16.12, 0.45], [-15.5, 0.48], [-15.45, 0.94], [-15.9, 0.98]], // חלון צד 2
  ];
  for (const side of [1, -1]) {
    for (const poly of cockpit) {
      g2.beginPath();
      poly.forEach((c, i) => {
        const a = c[1] === 'a' ? (side > 0 ? c[2] * deg : Math.PI * 2 - c[2] * deg) : aY(c[0], c[1], side);
        if (i === 0) g2.moveTo(fz(c[0]), fa(a)); else g2.lineTo(fz(c[0]), fa(a));
      });
      g2.closePath();
      g2.fill();
    }
  }
  // הכתובת "טורבו אוויר" — RTL, קריאה נכונה בשני הצדדים
  const drawName = (side) => {
    const z0 = -8.2, h0 = 1.08, a0 = aAt(h0, side);
    g2.save();
    if (side > 0) g2.setTransform(-SX, 0, 0, SA / R, fz(z0), fa(a0));
    else g2.setTransform(SX, 0, 0, -SA / R, fz(z0), fa(a0));
    g2.direction = 'rtl';
    g2.textAlign = 'center';
    g2.textBaseline = 'middle';
    g2.font = '700 1px Rubik, Heebo, Assistant, "Noto Sans Hebrew", Arial, sans-serif';
    // הקנבס מצייר בגופן של פיקסל אחד ומוגדל — מקטינים את קנה המידה פי 100 לחדות
    g2.scale(0.01, 0.01);
    g2.font = '700 100px Rubik, Heebo, Assistant, "Noto Sans Hebrew", Arial, sans-serif';
    g2.fillStyle = L.deep;
    g2.fillText(L.name, 0, 0);
    // קו זהב מתחת
    const w = g2.measureText(L.name).width;
    g2.fillStyle = L.blue;
    g2.beginPath();
    g2.moveTo(-w / 2 - 20, 50); g2.quadraticCurveTo(0, 38, w / 2 + 60, 42); g2.lineTo(w / 2 + 60, 52); g2.quadraticCurveTo(0, 50, -w / 2 - 20, 62);
    g2.closePath();
    g2.fill();
    g2.fillStyle = L.gold;
    g2.beginPath();
    g2.moveTo(-w / 2 + 10, 66); g2.quadraticCurveTo(0, 54, w / 2 + 60, 56); g2.lineTo(w / 2 + 60, 61); g2.quadraticCurveTo(0, 62, -w / 2 + 10, 72);
    g2.closePath();
    g2.fill();
    g2.restore();
  };
  drawName(1); drawName(-1);
  // אמנות הזנב (מיפוי מישורי z,y → אזור FIN)
  g2.save();
  g2.setTransform(FIN.S, 0, 0, -FIN.S, -FIN.z0 * FIN.S, FIN.top + FIN.y1 * FIN.S);
  g2.fillStyle = L.deep;
  g2.fillRect(FIN.z0, 4.0, 9, 8);
  g2.fillStyle = L.blue;
  g2.beginPath(); g2.moveTo(11.0, 12.0); g2.lineTo(13.6, 12.0); g2.quadraticCurveTo(16.2, 8.0, 20.0, 6.6); g2.lineTo(20.0, 12.0); g2.closePath(); g2.fill();
  g2.fillStyle = L.gold;
  g2.beginPath(); g2.moveTo(12.6, 12.0); g2.lineTo(13.6, 12.0); g2.quadraticCurveTo(16.2, 8.0, 20.0, 6.6); g2.lineTo(20.0, 6.1); g2.quadraticCurveTo(15.8, 7.6, 12.6, 12.0); g2.closePath(); g2.fill();
  g2.beginPath(); g2.moveTo(11.0, 7.4); g2.quadraticCurveTo(15.0, 6.6, 20.0, 4.4); g2.lineTo(20.0, 4.0); g2.quadraticCurveTo(15.0, 6.2, 11.0, 6.95); g2.closePath(); g2.fill();
  // סמל: עיגול זהב עם "T" לבן מהיר
  g2.beginPath(); g2.arc(16.1, 8.6, 1.05, 0, Math.PI * 2); g2.fillStyle = L.gold; g2.fill();
  g2.beginPath(); g2.arc(16.1, 8.6, 0.88, 0, Math.PI * 2); g2.fillStyle = L.deep; g2.fill();
  g2.fillStyle = '#ffffff';
  g2.beginPath(); g2.moveTo(15.4, 9.15); g2.lineTo(16.95, 9.15); g2.lineTo(16.8, 8.85); g2.lineTo(16.35, 8.85); g2.lineTo(16.2, 7.95); g2.lineTo(15.9, 7.95); g2.lineTo(16.05, 8.85); g2.lineTo(15.55, 8.85); g2.closePath(); g2.fill();
  g2.restore();
  // פינה לבנה טהורה לחלקים בצבע קודקוד
  g2.fillStyle = '#ffffff';
  g2.fillRect(TW - 96, TH - 96, 96, 96);
  const paintTex = new THREE.CanvasTexture(cv);
  paintTex.colorSpace = THREE.SRGBColorSpace;
  paintTex.anisotropy = 8;
  const UVW = [(TW - 48) / TW, 48 / TH];
  const fusUV = (u, v, p) => [fz(p.z) / TW, 1 - fa(u * Math.PI * 2) / TH];
  const finUV = (x, y, z) => [((z - FIN.z0) * FIN.S) / TW, 1 - (FIN.top + (FIN.y1 - y) * FIN.S) / TH];

  // ---------- חומרים ----------
  const paint = new THREE.MeshPhysicalMaterial({
    map: paintTex, vertexColors: true, roughness: 0.38, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06,
  });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.75 });
  const gearMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 });
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const glowMat = glowMaterial();
  const strobeMat = glowMaterial();

  const P = new Parts();
  const white = C(L.body), belly = C(L.belly), deepC = C(L.deep), blueC = C(L.blue), goldC = C(L.gold);

  // ---------- גוף ----------
  const zs = [];
  linspace(ZTIP, ZTE, 4).forEach((z) => zs.push(z));
  linspace(ZTE, ZT0, 20).slice(1).forEach((z) => zs.push(z));
  linspace(ZT0, ZNE, 28).slice(1).forEach((z) => zs.push(z));
  linspace(0, 1, 24).slice(1).forEach((t) => zs.push(lerp(ZNE, ZN, Math.pow(t, 0.75))));
  const fusGeo = gridGeo(48, zs, (u, z, out) => {
    const a = u * Math.PI * 2, r = fusR(z);
    out.set(r * Math.sin(a), YC + fusDY(z) + r * Math.cos(a) * 1.0, z);
  }, { uvFn: fusUV, center: (z) => new THREE.Vector3(0, YC + fusDY(z), z) });
  P.add('paint', fusGeo, 0xffffff, { uv: null });
  // הכלי של prep מחליף uv רק אם ביקשנו; כאן נשמר ה-uv של הגוף

  // שריון כנף־גוף (belly fairing)
  P.add('paint', new THREE.SphereGeometry(1, 28, 14), (x, y, z, o) => o.copy(belly), { p: [0, 2.32, -0.6], s: [2.28, 0.86, 6.6], uv: UVW });

  // ---------- כנפיים ----------
  const DIH = 5.5 * deg, TAN_SW = Math.tan(27 * deg);
  const wLE = (x) => (x < 1.6 ? -4.0 : -4.0 + (x - 1.6) * TAN_SW);
  const wTE = (x) => (x <= 6.6 ? 2.6 + 0.08 * x : lerp(2.6 + 0.08 * 6.6, 5.45, (x - 6.6) / (17.0 - 6.6)));
  const wY = (x) => 2.3 + x * Math.tan(DIH);
  const wT = (x) => (x <= 6.6 ? lerp(0.135, 0.105, x / 6.6) : lerp(0.105, 0.09, (x - 6.6) / 10.4));
  const ND = new THREE.Vector3(-Math.sin(DIH), Math.cos(DIH), 0), CD = new THREE.Vector3(0, 0, 1);
  const wingSec = (x1) => (x) => ({
    le: new THREE.Vector3(x, wY(x), wLE(x)), chord: wTE(x) - wLE(x), T: wT(x), cd: CD, nd: ND, x1, camber: 0.018, lower: 0.75,
  });
  const XF0 = 2.25, XF1 = 11.95, XTIP = 17.0;
  const wingPieces = [
    ...loft(wingSec(1), linspace(0.2, XF0, 3), 22, { caps: 'end' }),
    ...loft(wingSec(0.755), [...linspace(XF0, 6.6, 6), ...linspace(6.6, XF1, 7).slice(1)], 22),
    ...loft(wingSec(1), linspace(XF1, XTIP, 7), 22, { caps: 'start' }),
  ];
  // לבן מלמעלה, אפור־כסף בתחתית (לפי כיוון הנורמל)
  const wingColor = (geo) => {
    const g = prep(geo, 0xffffff, { uv: UVW });
    const n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < n.count; i++) {
      const up = smooth(-0.25, 0.2, n.getY(i));
      _c.copy(belly).lerp(white, up);
      c.setXYZ(i, _c.r, _c.g, _c.b);
    }
    return g;
  };
  for (const piece of wingPieces) { const g = wingColor(piece); P.push('paint', g); P.push('paint', mirrorX(g)); }
  // שרקלט (winglet) — המשך הקצה, מתעקם כלפי מעלה
  {
    const tipLE = new THREE.Vector3(XTIP, wY(XTIP), wLE(XTIP)), tipC = wTE(XTIP) - wLE(XTIP);
    const sec = (s) => {
      const ang = smooth(0, 0.45, s) * (82 * deg) + DIH; // התעקמות מאופקי לכמעט אנכי
      const bend = 0.55; // רדיוס הכיפוף
      const along = s * 2.9;
      const px = along < bend * 1.2 ? Math.sin(Math.min(along / bend, Math.PI / 2)) * bend : bend + (along - bend * 1.2) * 0.17;
      const py = along < bend * 1.2 ? (1 - Math.cos(Math.min(along / bend, Math.PI / 2))) * bend : bend * 0.9 + (along - bend * 1.2);
      const chord = lerp(tipC, 0.62, smooth(0, 1, s));
      const le = tipLE.clone().add(new THREE.Vector3(px, py, lerp(0, tipC - chord + 0.55, smooth(0, 1, s))));
      const nd = new THREE.Vector3(-Math.sin(ang), Math.cos(ang), 0);
      return { le, chord, T: lerp(0.09, 0.07, s), cd: CD, nd, camber: 0.01 };
    };
    const pieces = loft(sec, linspace(0, 1, 10), 18, { caps: 'end' });
    for (const piece of pieces) {
      const g = prep(piece, (x, y, z, o) => o.copy(y > wY(XTIP) + 1.05 ? deepC : white).lerp(goldC, gauss(y - (wY(XTIP) + 0.95), 0.1) * 0.95), { uv: UVW });
      P.push('paint', g); P.push('paint', mirrorX(g));
    }
  }

  // ---------- מדפים (flaps) — morph: 0 מקופלים, 1 פתוחים ----------
  const flapRetract = [], flapDeploy = [];
  {
    const mk = (xa, xb, n) => {
      const sec = (x) => {
        const c = wTE(x) - wLE(x);
        const le = new THREE.Vector3(x, wY(x), wLE(x)).addScaledVector(CD, c * 0.715).addScaledVector(ND, 0.006 * c);
        return { le, chord: c * 0.29, T: 0.11, cd: CD, nd: ND, camber: 0.02, lower: 0.6 };
      };
      const pieces = loft(sec, linspace(xa, xb, n), 14, { caps: 'start end' });
      const hingeA = sec(xa).le, hingeB = sec(xb).le;
      const axis = hingeB.clone().sub(hingeA).normalize();
      const midC = (wTE((xa + xb) / 2) - wLE((xa + xb) / 2)) * 0.29;
      // סיבוב מטה סביב ציר הקצה הקדמי + הזזה אחורה (Fowler)
      let ang = 36 * deg;
      const test = new THREE.Vector3(0, 0, 1).applyAxisAngle(axis, ang);
      if (test.y > 0) ang = -ang;
      const M = new THREE.Matrix4().makeTranslation(hingeA.x, hingeA.y, hingeA.z)
        .multiply(new THREE.Matrix4().makeRotationAxis(axis, ang))
        .multiply(new THREE.Matrix4().makeTranslation(-hingeA.x, -hingeA.y, -hingeA.z));
      const T = new THREE.Matrix4().makeTranslation(0, -0.06 * midC, 0.42 * midC).multiply(M);
      for (const piece of pieces) {
        const g = wingColor(piece);
        const d = g.clone(); d.applyMatrix4(T);
        flapRetract.push(g, mirrorX(g)); flapDeploy.push(d, mirrorX(d));
      }
    };
    mk(XF0 + 0.05, 6.55, 5);
    mk(6.65, XF1 - 0.05, 6);
  }
  const flapGeo = mergeGeometries(flapRetract, false);
  const flapDep = mergeGeometries(flapDeploy, false);
  flapGeo.morphAttributes.position = [flapDep.attributes.position];
  flapGeo.morphAttributes.normal = [flapDep.attributes.normal];
  flapRetract.forEach((g) => g.dispose()); flapDeploy.forEach((g) => { if (g !== flapDep) g.dispose(); });

  // ---------- מייצבים וזנב ----------
  {
    const TSW = Math.tan(32 * deg), SD = 6 * deg;
    const ndS = new THREE.Vector3(-Math.sin(SD), Math.cos(SD), 0);
    const sec = (x) => {
      const chord = lerp(3.75, 1.35, x / 6.3);
      return { le: new THREE.Vector3(x, 4.2 + x * Math.tan(SD), 13.9 + x * TSW), chord, T: 0.1, cd: CD, nd: ndS, lower: 1 };
    };
    for (const piece of loft(sec, linspace(0, 6.3, 7), 18, { caps: 'end' })) {
      const g = prep(piece, (x, y, z, o) => o.copy(white).lerp(deepC, smooth(5.95, 6.05, x)), { uv: UVW });
      P.push('paint', g); P.push('paint', mirrorX(g));
    }
    // זנב אנכי — ממופה לאמנות הזנב
    const FSW = Math.tan(40 * deg);
    const finSec = (y) => {
      const t = (y - 4.7) / (11.4 - 4.7);
      const le = new THREE.Vector3(0, y, 11.2 + (y - 4.7) * FSW);
      return { le, chord: lerp(6.4, 1.95, t), T: 0.105, cd: CD, nd: new THREE.Vector3(1, 0, 0), lower: 1 };
    };
    for (const piece of loft(finSec, linspace(4.7, 11.4, 9), 20, { caps: 'end', uvFn: (u, v, p) => finUV(p.x, p.y, p.z) })) {
      P.add('paint', piece, 0xffffff, {});
    }
    // סנפיר גב קטן (dorsal) בבסיס הזנב
    const dSec = (s) => {
      const y = lerp(4.9, 6.2, s);
      const le = new THREE.Vector3(0, y, lerp(8.6, 12.2, s));
      return { le, chord: lerp(4.4, 1.2, s), T: 0.12, cd: CD, nd: new THREE.Vector3(1, 0, 0), lower: 1 };
    };
    for (const piece of loft(dSec, linspace(0, 1, 3), 14, { caps: 'end', uvFn: (u, v, p) => finUV(p.x, p.y, p.z) })) {
      P.add('paint', piece, 0xffffff, {});
    }
  }

  // ---------- מנועים (CFM-ish) ----------
  const ENG_X = 5.85, ENG_Y = 1.58, ENG_Z = -5.3;
  {
    // פרופיל: [dz, r] מהמאוורר הפנימי, שפת הכניסה, החוצה ואחורה
    const prof = [[0.62, 0.8], [0.3, 0.84], [0.08, 0.88], [0.0, 0.93], [0.03, 0.99], [0.15, 1.03], [0.5, 1.06], [1.2, 1.07],
      [2.0, 1.04], [2.8, 0.95], [3.4, 0.84], [3.75, 0.76]];
    const vs = prof.map((_, i) => i);
    for (const sx of [1, -1]) {
      const cx = ENG_X * sx;
      const geo = gridGeo(36, vs, (u, j, out) => {
        const [dz, r] = prof[j]; const a = u * Math.PI * 2;
        out.set(cx + r * Math.sin(a), ENG_Y + r * Math.cos(a), ENG_Z + dz);
      }, { center: (j) => new THREE.Vector3(cx, ENG_Y, ENG_Z + prof[j][0]) });
      // צבע: פנים כהה, שפה כסופה, מעטפת כחול עמוק עם פס זהב
      P.add('paint', geo, (x, y, z, o) => {
        const dz = z - ENG_Z, r = Math.hypot(x - cx, y - ENG_Y);
        if (r < 0.9 && dz > 0.05) o.set(0.05, 0.055, 0.06);
        else if (dz < 0.16) o.copy(C('#C9CED3'));
        else if (dz > 0.42 && dz < 0.58) o.copy(goldC);
        else o.copy(deepC);
      }, { uv: UVW });
      // מאוורר: דיסק כהה, להבים, ספינר
      P.add('metal', new THREE.CircleGeometry(0.82, 28), '#2A2D31', { p: [cx, ENG_Y, ENG_Z + 0.6], r: [0, Math.PI, 0] });
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2;
        P.add('metal', new THREE.BoxGeometry(0.1, 0.66, 0.012), '#8C939A', {
          m: mat([cx + Math.sin(a) * 0.48, ENG_Y + Math.cos(a) * 0.48, ENG_Z + 0.55], [0, 0, -a]).multiply(mat([0, 0, 0], [0, 0.55, 0])),
        });
      }
      P.add('metal', new THREE.ConeGeometry(0.27, 0.5, 18, 1), '#D8DCE0', { p: [cx, ENG_Y, ENG_Z + 0.3], r: [-Math.PI / 2, 0, 0] });
      // פליטה: חרוט ליבה + טבעת
      P.add('metal', new THREE.CylinderGeometry(0.62, 0.55, 0.6, 28, 1, true), '#5E646B', { p: [cx, ENG_Y, ENG_Z + 4.0], r: [Math.PI / 2, 0, 0] });
      P.add('metal', new THREE.ConeGeometry(0.42, 1.2, 20, 1), '#7A8087', { p: [cx, ENG_Y, ENG_Z + 4.75], r: [Math.PI / 2, 0, 0] });
      P.add('metal', new THREE.CircleGeometry(0.62, 24), '#1A1C1F', { p: [cx, ENG_Y, ENG_Z + 3.72], r: [0, 0, 0] });
    }
    // פילון — חיבור המנוע לכנף
    const pSec = (y) => ({
      le: new THREE.Vector3(ENG_X, y, ENG_Z + 0.9 + (y - ENG_Y) * 0.5), chord: 3.9, T: 0.09, cd: CD, nd: new THREE.Vector3(1, 0, 0), lower: 1,
    });
    for (const piece of loft(pSec, linspace(ENG_Y + 0.7, wY(ENG_X) + 0.1, 3), 14)) {
      const g = prep(piece, white, { uv: UVW });
      P.push('paint', g); P.push('paint', mirrorX(g));
    }
  }

  // ---------- APU בקצה הזנב + אנטנות ----------
  P.add('metal', new THREE.CylinderGeometry(0.13, 0.16, 0.15, 14, 1, true), '#3A3E43', { p: [0, YC + fusDY(ZTIP), ZTIP - 0.02], r: [Math.PI / 2, 0, 0] });
  P.add('metal', new THREE.BoxGeometry(0.04, 0.35, 0.22), '#9AA1A8', { p: [0, YC + R + 0.15, -6.0], r: [0.35, 0, 0] });
  P.add('metal', new THREE.BoxGeometry(0.04, 0.28, 0.2), '#9AA1A8', { p: [0, YC - R - 0.05, -10.5], r: [-0.35, 0, 0] });

  // ---------- אורות: ליבות (Basic) + הילות אדיטיביות ----------
  const tipY = wY(XTIP), tipZ = wLE(XTIP);
  const RED = new THREE.Color(3.2, 0.25, 0.18), GREEN = new THREE.Color(0.2, 3.0, 0.6), WHITE = new THREE.Color(4, 4, 3.8), WARM = new THREE.Color(4, 3.7, 3.2);
  const lamp = (key, p, r, c) => P.add(key, new THREE.SphereGeometry(r, 10, 6), c, { p });
  lamp('lamp', [-XTIP - 0.05, tipY + 0.05, tipZ + 0.25], 0.11, RED);
  lamp('lamp', [XTIP + 0.05, tipY + 0.05, tipZ + 0.25], 0.11, GREEN);
  addGlow(P, 'glow', [-XTIP - 0.05, tipY + 0.05, tipZ + 0.25], 1.1, new THREE.Color(0.9, 0.06, 0.04));
  addGlow(P, 'glow', [XTIP + 0.05, tipY + 0.05, tipZ + 0.25], 1.1, new THREE.Color(0.06, 0.8, 0.2));
  // פנסי נחיתה — בשורש הכנף ובבסיס הגלגל הקדמי
  for (const sx of [1, -1]) {
    const p = [sx * 3.3, wY(3.3) - 0.12, wLE(3.3) + 0.25];
    lamp('lamp', p, 0.16, WARM);
    addGlow(P, 'glow', [p[0], p[1], p[2] - 0.25], 4.0, new THREE.Color(0.9, 0.82, 0.7), true);
    addGlow(P, 'glow', [p[0], p[1], p[2] - 0.15], 1.4, new THREE.Color(0.7, 0.66, 0.6), true);
  }
  // מהבהבים: לבן בזנב ובקצות הכנפיים, אדום (beacon) על הגב ובבטן
  const strobeParts = new Parts();
  const tailP = [0, YC + fusDY(ZTIP) + 0.05, ZTIP + 0.1];
  for (const p of [tailP, [-XTIP - 0.05, tipY + 0.05, tipZ + 1.4], [XTIP + 0.05, tipY + 0.05, tipZ + 1.4]]) {
    strobeParts.add('core', new THREE.SphereGeometry(0.09, 8, 6), WHITE, { p, uv: [0.5, 0.5] });
    addGlow(strobeParts, 'glow', p, 2.4, new THREE.Color(0.75, 0.75, 0.75));
  }
  for (const p of [[0, YC + R + 0.08, -1.0], [0, 1.43, 1.5]]) {
    strobeParts.add('core', new THREE.SphereGeometry(0.1, 8, 6), RED, { p, uv: [0.5, 0.5] });
    addGlow(strobeParts, 'glow', p, 2.0, new THREE.Color(0.85, 0.08, 0.05));
  }

  // ---------- גלגלי נחיתה ----------
  const tireGeo = (r, w) => {
    const pts = [];
    const N = 10;
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI / 2 + (i / N) * Math.PI;
      pts.push(new THREE.Vector2(r - w * 0.28 + Math.cos(a) * w * 0.28 * 1.0, Math.sin(a) * w * 0.5));
    }
    pts.unshift(new THREE.Vector2(r * 0.55, -w * 0.45));
    pts.push(new THREE.Vector2(r * 0.55, w * 0.45));
    const g = new THREE.LatheGeometry(pts, 24);
    g.rotateZ(Math.PI / 2);
    return g;
  };
  const gearParts = new Parts();
  const TIRE = '#16181B', STRUT = '#C8CDD2', CHROME = '#E6E9EC', HUB = '#9AA0A6';
  const buildMain = (key) => {
    // מקומי: הציר בנקודת התלייה, הרגל יורדת אל ‎-Y
    const len = 2.33 - 0.57;
    gearParts.add(key, new THREE.CylinderGeometry(0.13, 0.13, len * 0.62, 12), STRUT, { p: [0, -len * 0.31, 0] });
    gearParts.add(key, new THREE.CylinderGeometry(0.085, 0.085, len * 0.45, 12), CHROME, { p: [0, -len * 0.75, 0] });
    gearParts.add(key, new THREE.BoxGeometry(0.95, 0.14, 0.18), STRUT, { p: [0, -len, 0] }); // סרן
    gearParts.add(key, new THREE.BoxGeometry(0.06, 0.5, 0.08), HUB, { p: [0, -len * 0.82, -0.14], r: [0.35, 0, 0] }); // מספריים
    gearParts.add(key, new THREE.BoxGeometry(0.08, len * 0.7, 0.08), STRUT, { p: [-0.32, -len * 0.32, 0.05], r: [0, 0, -0.45] }); // משענת צד
    for (const wx of [-0.42, 0.42]) {
      gearParts.add(key, tireGeo(0.57, 0.38), TIRE, { p: [wx, -len, 0] });
      gearParts.add(key, new THREE.CylinderGeometry(0.29, 0.29, 0.36, 16), HUB, { p: [wx, -len, 0], r: [0, 0, Math.PI / 2] });
    }
    // דלת הרגל (בצד החיצוני)
    gearParts.add(key, new THREE.BoxGeometry(0.04, len * 0.72, 0.85), '#D9DDE1', { p: [0.2, -len * 0.38, 0.02] });
  };
  buildMain('gearR');
  const buildNose = (key) => {
    const len = 2.05 - 0.38;
    gearParts.add(key, new THREE.CylinderGeometry(0.1, 0.1, len * 0.6, 12), STRUT, { p: [0, -len * 0.3, 0] });
    gearParts.add(key, new THREE.CylinderGeometry(0.07, 0.07, len * 0.48, 12), CHROME, { p: [0, -len * 0.74, 0] });
    gearParts.add(key, new THREE.BoxGeometry(0.5, 0.1, 0.12), STRUT, { p: [0, -len, 0] });
    gearParts.add(key, new THREE.BoxGeometry(0.05, 0.42, 0.06), HUB, { p: [0, -len * 0.8, 0.12], r: [-0.4, 0, 0] });
    for (const wx of [-0.24, 0.24]) {
      gearParts.add(key, tireGeo(0.38, 0.24), TIRE, { p: [wx, -len, 0] });
      gearParts.add(key, new THREE.CylinderGeometry(0.19, 0.19, 0.22, 14), HUB, { p: [wx, -len, 0], r: [0, 0, Math.PI / 2] });
    }
    // פנס הסעה על הרגל
    gearParts.add(key, new THREE.BoxGeometry(0.18, 0.1, 0.08), '#FFF6E0', { p: [0, -len * 0.45, -0.12] });
  };
  buildNose('gearN');

  // ---------- הרכבה ----------
  const group = new THREE.Group();
  group.name = 'airliner';
  const meshPaint = finishMesh(P.merge('paint'), paint, { name: 'paint' });
  const meshMetal = finishMesh(P.merge('metal'), metal, { name: 'metal' });
  const meshFlaps = finishMesh(flapGeo, paint, { name: 'flaps', cast: false }); meshFlaps.userData.shadow = false; // בלי צל משלהם: תוכנית צל נוספת (morph) שהתהדרה באמצע הנחיתה; הצל של הכנף נשאר
  const meshLamp = finishMesh(P.merge('lamp'), lampMat, { cast: false, receive: false, name: 'lamps' });
  const meshGlow = finishMesh(P.merge('glow'), glowMat, { cast: false, receive: false, name: 'glow' });
  meshGlow.renderOrder = 10;
  // מהבהבים: ליבות + הילות באותו מש (הילה אדיטיבית בלבד — הליבה נצבעת דרך המפה)
  // ליבות הכדור מקבלות uv במרכז ההילה (לבן מלא) — הכול במש אחד
  strobeParts.lists.get('core').forEach((g) => strobeParts.push('glow', g));
  strobeParts.lists.delete('core');
  const strobeGeo = strobeParts.merge('glow');
  const meshStrobe = finishMesh(strobeGeo, strobeMat, { cast: false, receive: false, name: 'strobes' });
  meshStrobe.renderOrder = 11;
  group.add(meshPaint, meshMetal, meshFlaps, meshLamp, meshGlow, meshStrobe);

  const pivR = new THREE.Group(), pivL = new THREE.Group(), pivN = new THREE.Group();
  pivR.position.set(3.9, 2.33, 1.0);
  pivL.position.set(-3.9, 2.33, 1.0);
  pivN.position.set(0, 2.05, -15.55);
  const gR = gearParts.merge('gearR');
  const gL = mirrorX(gR);
  pivR.add(finishMesh(gR, gearMat, { name: 'gearR' }));
  pivL.add(finishMesh(gL, gearMat, { name: 'gearL' }));
  pivN.add(finishMesh(gearParts.merge('gearN'), gearMat, { name: 'gearN' }));
  group.add(pivR, pivL, pivN);

  const stats = countStats(group);
  const mats = [paint, metal, gearMat, lampMat, glowMat, strobeMat];

  function update(t = 0, { gear = 1, flaps = 0, lights = 1 } = {}) {
    const gg = clamp01(gear), ff = clamp01(flaps);
    // סגירה: ראשיים פנימה (סביב Z), קדמי קדימה ולמעלה (סביב X). מעט "האטה" בקצוות.
    const k = 1 - smooth(0, 1, gg);
    pivR.rotation.z = -k * 1.6;
    pivL.rotation.z = k * 1.6;
    pivN.rotation.x = k * 1.75;
    const vis = gg > 0.01;
    pivR.visible = pivL.visible = pivN.visible = vis;
    meshFlaps.morphTargetInfluences[0] = smooth(0, 1, ff);
    // מהבהב כפול כל 1.2 שנ'
    const ph = ((t % 1.2) + 1.2) % 1.2;
    meshStrobe.visible = lights > 0 && (ph < 0.06 || (ph > 0.16 && ph < 0.22));
    meshGlow.visible = lights > 0;
    meshLamp.visible = lights > 0;
    glowMat.uniforms.opacity.value = clamp01(lights);
  }
  update(0, {});

  // תחתית הצמיגים (הראשיים והקדמי) וקצה הזנב מעל y0 — מהקודקודים האמיתיים (בדיקות)
  function wheelGaps(y0) {
    group.updateMatrixWorld(true);
    const low = (m) => { const a = m.geometry.attributes.position, v = new THREE.Vector3(); let y = 1e9; for (let i = 0; i < a.count; i++) y = Math.min(y, v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).y); return y - y0; };
    return { main: Math.min(low(pivR.children[0]), low(pivL.children[0])), nose: low(pivN.children[0]), body: Math.min(low(meshPaint), low(meshMetal)) };
  }

  return {
    group,
    update,
    wheelGaps,
    setEnvMap: envSetter(mats),
    stats,
    dispose() { disposeTree(group); },
  };
}

// =====================================================================================
// 2. זאב — המכונאי המבוגר והחביב (~1.72 מ')
// =====================================================================================
export function createOldMan() {
  const COL = {
    suit: C('#26344C'), suitDark: C('#1B2436'), suitFade: C('#3B4B66'), grease: C('#231F1C'),
    zip: C('#8E979F'), patch: C('#E7E2D6'), patchRed: C('#B9382F'),
    skin: C('#C99A78'), skinShade: C('#B5866A'), lip: C('#A9705E'),
    beard: C('#B0ACA5'), beardDark: C('#8A867F'), brow: C('#9C988F'),
    cap: C('#8E3B2E'), capDark: C('#6E2B21'), capLogo: C('#FFE08A'),
    boot: C('#3A2A1F'), sole: C('#17120E'), lace: C('#5B4636'),
    frame: C('#2B2420'), eye: C('#2A211C'), sclera: C('#D9D3C8'),
  };
  const rnd = makeRng(4242);
  // כתמים בסרבל — כתמי שמן כהים ואזורים דהויים (קבוע)
  const stains = [];
  for (let i = 0; i < 26; i++) {
    stains.push({
      x: (rnd() - 0.5) * 0.44, y: 0.15 + rnd() * 1.25, z: rnd() < 0.6 ? -0.12 : 0.12,
      r: 0.025 + rnd() * 0.06, k: 0.35 + rnd() * 0.45, type: rnd() < 0.72 ? 0 : 1,
    });
  }
  const suitColor = (x, y, z, o) => {
    o.copy(COL.suit);
    for (const s of stains) {
      if (Math.sign(z) !== Math.sign(s.z) && Math.abs(z) > 0.03) continue;
      const d = Math.hypot(x - s.x, y - s.y);
      const w = gauss(d, s.r) * s.k;
      if (w > 0.01) o.lerp(s.type ? COL.suitFade : COL.grease, Math.min(0.85, w));
    }
    // ברכיים ומרפקים שחוקים
    o.lerp(COL.suitFade, 0.4 * gauss(y - 0.5, 0.06) * (z < 0 ? 1 : 0.2));
  };

  const P = new Parts();
  // ---------- פלג גוף תחתון (מש סטטי) ----------
  for (const sx of [-1, 1]) {
    const x = sx * 0.098;
    // מכנס הסרבל (רחב), שוק וירך
    P.add('lower', new THREE.CylinderGeometry(0.084, 0.074, 0.42, 14, 7, true), suitColor, { p: [x, 0.33, 0.008], r: [0.03, 0, 0] });
    P.add('lower', new THREE.CylinderGeometry(0.108, 0.086, 0.46, 14, 7, true), suitColor, { p: [x * 1.02, 0.73, 0.0], r: [-0.02, 0, sx * 0.02] });
    P.add('lower', new THREE.SphereGeometry(0.085, 12, 6), suitColor, { p: [x, 0.52, 0.0] }); // ברך
    P.add('lower', new THREE.TorusGeometry(0.076, 0.012, 5, 14), COL.suitDark, { p: [x, 0.13, 0.008], r: [Math.PI / 2, 0, 0] });
    // מגפי עבודה: גוף, חרטום, סוליה ועקב
    P.add('lower', new THREE.CylinderGeometry(0.066, 0.07, 0.12, 12), COL.boot, { p: [x, 0.1, 0.012] });
    P.add('lower', new THREE.CapsuleGeometry(0.056, 0.13, 4, 12), COL.boot, { p: [x, 0.068, -0.04], r: [Math.PI / 2, 0, 0], s: [1.0, 1, 0.8] });
    P.add('lower', new THREE.BoxGeometry(0.12, 0.022, 0.27), COL.sole, { p: [x, 0.011, -0.035] });
    P.add('lower', new THREE.BoxGeometry(0.05, 0.008, 0.07), COL.lace, { p: [x, 0.112, -0.085], r: [-0.55, 0, 0] });
  }

  // ---------- פלג גוף עליון (נושם) ----------
  // פרופיל (y, רדיוס): מהמפשעה, דרך הכרס, החזה, ועד הכתפיים השמוטות והצוואר
  const torsoPts = [[0.74, 0.03], [0.77, 0.12], [0.82, 0.172], [0.9, 0.184], [0.98, 0.19], [1.06, 0.196], [1.14, 0.19], [1.22, 0.182], [1.3, 0.186],
    [1.36, 0.183], [1.41, 0.162], [1.445, 0.118], [1.47, 0.07]].map(([y, r]) => new THREE.Vector2(r, y));
  const torso = new THREE.LatheGeometry(new THREE.SplineCurve(torsoPts).getPoints(22), 24);
  {
    const p = torso.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i) * 0.64;
      if (z < 0) z -= 0.04 * gauss(y - 1.04, 0.11) * clamp01(1 - Math.abs(x) / 0.2); // כרס קטנה
      if (z > 0) z += 0.018 * gauss(y - 1.32, 0.08) + 0.012 * gauss(y - 0.86, 0.06); // גב מעוגל, ישבן
      x *= 0.92 * (1 + 0.2 * gauss(y - 1.37, 0.05)); // רוחב כתפיים
      const sh = smooth(0.08, 0.2, Math.abs(x));
      y -= 0.022 * sh * smooth(1.33, 1.43, y); // כתפיים שמוטות
      if (y < 0.9) { x *= 1 + 0.1 * smooth(0.88, 0.78, y); z *= 1 - 0.22 * smooth(0.92, 0.78, y); } // ירכיים, מפשעה מאחורי הירכיים
      p.setXYZ(i, x, y, z);
    }
    torso.computeVertexNormals();
  }
  const UP = 0.92; // ציר הנשימה
  const suitU = (x, y, z, o) => suitColor(x, y + UP, z, o);
  const suitArm = (x, y, z, o) => suitColor(x * 0.5 + 0.21, y + 1.25, z, o);
  P.add('upper', torso, suitU, { p: [0, -UP, 0] });
  // חגורת הסרבל, רוכסן, כיס, תג שם, צווארון
  P.add('upper', new THREE.CylinderGeometry(0.193, 0.191, 0.045, 24, 1, true), COL.suitDark, { p: [0, 0.975 - UP, 0.002], s: [0.93, 1, 0.68] });
  P.add('upper', new THREE.BoxGeometry(0.01, 0.52, 0.006), COL.zip, { p: [0, 1.18 - UP, -0.139], r: [0.06, 0, 0] });
  P.add('upper', new THREE.BoxGeometry(0.085, 0.095, 0.008), COL.suitDark, { p: [-0.083, 1.27 - UP, -0.124], r: [0.0, 0.25, 0] });
  P.add('upper', new THREE.BoxGeometry(0.09, 0.028, 0.012), COL.suitDark, { p: [-0.083, 1.315 - UP, -0.125], r: [0.05, 0.25, 0] });
  P.add('upper', new THREE.BoxGeometry(0.072, 0.03, 0.006), COL.patch, { p: [0.083, 1.29 - UP, -0.125], r: [0.0, -0.25, 0] });
  P.add('upper', new THREE.BoxGeometry(0.055, 0.006, 0.007), COL.patchRed, { p: [0.083, 1.292 - UP, -0.129], r: [0.0, -0.25, 0] });
  // צווארון מקופל
  for (const sx of [-1, 1]) {
    P.add('upper', new THREE.BoxGeometry(0.07, 0.01, 0.06), COL.suitFade, { p: [sx * 0.042, 1.455 - UP, -0.052], r: [0.45, sx * -0.55, sx * 0.3] });
  }
  P.add('upper', new THREE.TorusGeometry(0.062, 0.013, 5, 16, Math.PI * 1.35), COL.suit, { p: [0, 1.46 - UP, 0.004], r: [Math.PI / 2, 0, Math.PI * 1.825] });
  // צוואר
  P.add('upper', new THREE.CylinderGeometry(0.05, 0.057, 0.12, 12), COL.skin, { p: [0, 1.5 - UP, -0.008], r: [0.2, 0, 0] });
  // ראש (מעט קדימה — יציבה של גיל)
  const HX = 0, HY = 1.6, HZ = -0.03;
  const head = new THREE.SphereGeometry(1, 22, 16);
  {
    const p = head.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const jaw = smooth(0.1, -0.8, y);
      x *= 0.087 * (1 - 0.16 * jaw);
      z *= 0.1 * (1 - 0.06 * jaw);
      if (z < 0) z *= 1 - 0.1 * smooth(0.3, 0.9, y); // מצח
      y *= 0.114;
      p.setXYZ(i, x, y, z);
    }
    head.computeVertexNormals();
  }
  P.add('upper', head, (x, y, z, o) => o.copy(COL.skin).lerp(COL.skinShade, 0.3 * smooth(0.02, 0.09, z - HZ)), { p: [HX, HY - UP, HZ] });
  const hp = (x, y, z) => [HX + x, HY - UP + y, HZ + z];
  // אף, אוזניים, עיניים, גבות, שפתיים
  P.add('upper', new THREE.SphereGeometry(1, 8, 6), COL.skin, { p: hp(0, -0.008, -0.097), r: [0.3, 0, 0], s: [0.014, 0.027, 0.019] });
  P.add('upper', new THREE.SphereGeometry(1, 8, 6), COL.skinShade, { p: hp(0, -0.03, -0.103), s: [0.016, 0.01, 0.012] });
  for (const sx of [-1, 1]) {
    P.add('upper', new THREE.SphereGeometry(1, 8, 6), COL.skinShade, { p: hp(sx * 0.086, 0.0, 0.006), s: [0.013, 0.03, 0.02] });
    P.add('upper', new THREE.SphereGeometry(1, 8, 5), COL.sclera, { p: hp(sx * 0.033, 0.022, -0.087), s: [0.011, 0.006, 0.006] });
    P.add('upper', new THREE.SphereGeometry(0.0062, 6, 4), COL.eye, { p: hp(sx * 0.033, 0.022, -0.091) });
    P.add('upper', new THREE.CapsuleGeometry(0.0065, 0.028, 2, 5), COL.brow, { p: hp(sx * 0.035, 0.042, -0.091), r: [0, 0, Math.PI / 2 + sx * 0.15] });
  }
  P.add('upper', new THREE.CapsuleGeometry(0.005, 0.024, 2, 5), COL.lip, { p: hp(0, -0.06, -0.096), r: [0, 0, Math.PI / 2] });
  // זקן קצר ושפם (קליפות כדוריות חלקיות, צמודות לפנים)
  const shell = (r, phiS, phiL, thS, thL, color, s, off, seg = [18, 8]) => {
    P.add('upper', new THREE.SphereGeometry(r, seg[0], seg[1], phiS, phiL, thS, thL), color, { p: hp(...off), s });
  };
  const beardCol = (x, y, z, o) => o.copy(COL.beardDark).lerp(COL.beard, 0.55 * smooth(0.0, -0.06, z - HZ) + 0.2 * smooth(-0.07, -0.11, y - (HY - UP)));
  shell(1, Math.PI * 0.97, Math.PI * 1.06, Math.PI * 0.6, Math.PI * 0.3, beardCol, [0.091, 0.117, 0.103], [0, -0.002, 0.0]);
  P.add('upper', new THREE.TorusGeometry(0.03, 0.0075, 4, 12, Math.PI * 0.8), COL.beardDark, { p: hp(0, -0.071, -0.092), r: [0.12, 0, Math.PI * 0.1], s: [1.05, 1, 0.6] });
  // שיער אפור קצר בצדדים ומאחור (מתחת לכובע)
  shell(1, -Math.PI * 0.1, Math.PI * 1.2, Math.PI * 0.3, Math.PI * 0.3, COL.beardDark, [0.091, 0.117, 0.104], [0, 0.0, 0.003], [18, 6]);
  // משקפיים
  for (const sx of [-1, 1]) {
    P.add('upper', new THREE.TorusGeometry(0.019, 0.0026, 4, 14), COL.frame, { p: hp(sx * 0.034, 0.021, -0.101), s: [1.15, 0.85, 1] });
    P.add('upper', new THREE.BoxGeometry(0.004, 0.004, 0.09), COL.frame, { p: hp(sx * 0.081, 0.024, -0.055), r: [0, sx * -0.08, 0] });
  }
  P.add('upper', new THREE.BoxGeometry(0.022, 0.004, 0.004), COL.frame, { p: hp(0, 0.028, -0.103) });
  // כובע מצחייה: כיפה, כפתור עליון, מצחייה מעוקלת, סמל טורבו
  const capM = mat(hp(0, 0.071, 0.006), [-0.08, 0, 0]);
  P.add('upper', new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), (x, y, z, o) => o.copy(COL.cap).lerp(COL.capDark, 0.35 * smooth(0.0, 0.1, z - HZ)),
    { m: capM.clone().multiply(mat([0, -0.012, 0], [0, 0, 0], [0.092, 0.085, 0.104])) });
  P.add('upper', new THREE.SphereGeometry(0.008, 6, 4), COL.capDark, { m: capM.clone().multiply(mat([0, 0.073, 0])) });
  // מצחייה: גזרת גליל שטוחה וסגורה (החלק הפנימי נבלע בראש), נוטה מעט מטה
  P.add('upper', new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, Math.PI - 1.15, 2.3),
    (x, y, z, o) => o.copy(COL.cap).lerp(COL.capDark, 0.4),
    { m: capM.clone().multiply(mat([0, -0.006, -0.008], [-0.08, 0, 0], [0.098, 0.008, 0.16])) });
  P.add('upper', new THREE.CircleGeometry(0.017, 12), COL.capLogo, { m: capM.clone().multiply(mat([0, 0.022, -0.097], [-0.5, Math.PI, 0])) });

  // ---------- זרועות ----------
  const SH = { x: 0.178, y: 1.372 };
  const UA = 0.285, FA = 0.255;
  const sleeveU = (key, color) => {
    P.add(key, new THREE.SphereGeometry(0.06, 12, 8), color, { p: [0, -0.005, 0], s: [1, 1.1, 1] });
    P.add(key, new THREE.CylinderGeometry(0.058, 0.05, UA, 12, 5, true), color, { p: [0, -UA / 2, 0] });
    P.add(key, new THREE.SphereGeometry(0.05, 10, 6), color, { p: [0, -UA, 0] });
  };
  const forearm = (key, color, open) => {
    P.add(key, new THREE.CylinderGeometry(0.049, 0.043, FA, 12, 5, true), color, { p: [0, -FA / 2, 0] });
    P.add(key, new THREE.TorusGeometry(0.042, 0.009, 4, 12), COL.suitDark, { p: [0, -FA + 0.015, 0], r: [Math.PI / 2, 0, 0] });
    P.add(key, new THREE.CylinderGeometry(0.029, 0.032, 0.04, 10), COL.skin, { p: [0, -FA - 0.01, 0] });
    if (open) {
      // כף יד פתוחה (לנפנוף) — שטוחה ב-X (כף פונה פנימה כשהיד תלויה)
      P.add(key, new THREE.SphereGeometry(1, 10, 8), COL.skin, { p: [0, -FA - 0.068, 0], s: [0.021, 0.055, 0.043] });
      for (let f = 0; f < 4; f++) {
        P.add(key, new THREE.CapsuleGeometry(0.0085, 0.048, 2, 5), COL.skin, { p: [0, -FA - 0.13, -0.027 + f * 0.018], r: [(f - 1.5) * 0.05, 0, 0] });
      }
      P.add(key, new THREE.CapsuleGeometry(0.0095, 0.038, 2, 5), COL.skin, { p: [0.004, -FA - 0.07, -0.047], r: [0.65, 0, 0] });
    } else {
      // אגרוף סגור סביב ידית המפתח
      P.add(key, new THREE.SphereGeometry(1, 10, 8), COL.skin, { p: [0, -FA - 0.062, -0.004], s: [0.038, 0.05, 0.045] });
      P.add(key, new THREE.CapsuleGeometry(0.011, 0.028, 2, 5), COL.skin, { p: [-0.024, -FA - 0.058, -0.033], r: [0.4, 0, 0.3] });
    }
  };
  sleeveU('armLU', suitArm);
  forearm('armLF', suitArm, true);
  // יד ימין: מש אחד, האמה מכופפת מעט קדימה; המפתח השוודי — מש מתכת נפרד
  sleeveU('armR', suitArm);
  const elbowM = mat([0, -UA, 0], [0.28, 0, 0]);
  {
    forearm('x', suitArm, false);
    const lst = P.lists.get('x'); P.lists.delete('x');
    for (const g of lst) { g.applyMatrix4(elbowM); P.push('armR', g); }
  }
  // המפתח השוודי (ביד ימין, יורד מהאגרוף)
  {
    const W = new Parts();
    const steel = C('#9EA5AC'), steelDark = C('#5A6168');
    W.add('w', new THREE.BoxGeometry(0.03, 0.22, 0.011), steel, { p: [0, -0.1, 0] });
    W.add('w', new THREE.BoxGeometry(0.02, 0.15, 0.013), steelDark, { p: [0, -0.11, 0] });
    W.add('w', new THREE.CylinderGeometry(0.008, 0.008, 0.016, 8), steelDark, { p: [0, -0.215, 0], r: [Math.PI / 2, 0, 0] });
    W.add('w', new THREE.CylinderGeometry(0.036, 0.036, 0.016, 14), steel, { p: [0, -0.245, 0], r: [Math.PI / 2, 0, 0] });
    W.add('w', new THREE.BoxGeometry(0.02, 0.055, 0.016), steel, { p: [-0.025, -0.282, 0] });
    W.add('w', new THREE.BoxGeometry(0.018, 0.042, 0.014), steel, { p: [0.023, -0.276, 0] });
    W.add('w', new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8), steelDark, { p: [0, -0.262, 0], r: [0, 0, Math.PI / 2] });
    const g = W.merge('w');
    g.applyMatrix4(mat([0, -FA - 0.035, -0.01], [-0.22, 0.6, 0]));
    g.applyMatrix4(elbowM);
    P.push('wrench', g);
  }

  // ---------- הרכבה ----------
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  const steelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.9 });
  const group = new THREE.Group();
  group.name = 'oldman-zeev';
  const lower = finishMesh(P.merge('lower'), cloth, { name: 'lower' });
  const upperG = new THREE.Group();
  upperG.position.y = UP;
  const upper = finishMesh(P.merge('upper'), cloth, { name: 'upper' });
  upperG.add(upper);
  const shL = new THREE.Group(), shR = new THREE.Group(), elL = new THREE.Group();
  shL.position.set(-SH.x, SH.y - UP, -0.008);
  shR.position.set(SH.x, SH.y - UP, -0.008);
  shL.rotation.order = 'ZXY';
  elL.position.set(0, -UA, 0);
  elL.rotation.order = 'ZYX';
  shL.add(finishMesh(P.merge('armLU'), cloth, { name: 'armL-upper' }), elL);
  elL.add(finishMesh(P.merge('armLF'), cloth, { name: 'armL-fore' }));
  shR.add(finishMesh(P.merge('armR'), cloth, { name: 'armR' }), finishMesh(P.merge('wrench'), steelMat, { name: 'wrench' }));
  upperG.add(shL, shR);
  group.add(lower, upperG);
  const stats = countStats(group);

  function update(t = 0, { wave = 0 } = {}) {
    const w = smooth(0, 1, clamp01(wave));
    const br = Math.sin(t * 1.55); // נשימה ~15 בדקה
    upperG.scale.set(1 + 0.006 * br, 1 + 0.004 * br, 1 + 0.009 * br);
    upperG.rotation.z = 0.012 * Math.sin(t * 0.43);
    upperG.rotation.x = -0.045 + 0.006 * Math.sin(t * 0.31); // מעט שפוף קדימה
    shR.position.y = shL.position.y = SH.y - UP + 0.003 * br;
    // יד ימין תלויה, מעט קדימה, נדנוד קטן
    shR.rotation.set(0.08 + 0.015 * Math.sin(t * 0.9), 0, 0.1);
    // יד שמאל: מנוחה → מורמת לצד, אמה למעלה, כף קדימה ומנופפת
    const rest = { z: -0.1, x: 0.05 };
    shL.rotation.z = lerp(rest.z, -2.05, w);
    shL.rotation.x = lerp(rest.x, 0.3, w) + 0.01 * Math.sin(t * 0.8);
    const sw = Math.sin(t * 8.5);
    elL.rotation.z = lerp(0, -1.0 + 0.38 * sw, w);
    elL.rotation.y = lerp(0, -Math.PI / 2, w);
    elL.rotation.x = lerp(0.18, 0, w);
  }
  update(0, {});

  return { group, update, setEnvMap: envSetter([cloth, steelMat]), stats, dispose() { disposeTree(group); } };
}

// =====================================================================================
// 3. אולפן הרדיו של מרדכי (~3×3 מ', בלי דמות)
// =====================================================================================
// ראשית: מרכז הרצפה. השדרן יושב ב-anchors.seat ומסתכל אל ‎-Z (אל המצלמה). מאחוריו קיר עם חלון ונורת "בשידור".
export function createRadioBooth() {
  const P = new Parts();
  const rnd = makeRng(777);
  const WALL_Z = 1.5, WH = 2.6;
  // ---------- מעטפת: רצפה, קירות, ספוג אקוסטי ----------
  P.add('shell', new THREE.BoxGeometry(3.2, 0.06, 3.2), (x, y, z, o) => o.copy(C('#3A3F47')).lerp(C('#2E3239'), 0.5 + 0.5 * Math.sin(x * 9) * Math.sin(z * 7)), { p: [0, -0.03, 0] });
  P.add('shell', new THREE.BoxGeometry(2.2, 0.012, 1.6), C('#5C3A2E'), { p: [0, 0.006, 0.3] }); // שטיח
  // הקיר האחורי עם פתח חלון (x ‎-1.3..0.2, y 0.95..2.2)
  const wallC = C('#D9CFC0');
  const wb = (x0, x1, y0, y1) => P.add('shell', new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.14), wallC, { p: [(x0 + x1) / 2, (y0 + y1) / 2, WALL_Z + 0.07] });
  wb(-1.6, 1.6, 0, 0.95); wb(-1.6, 1.6, 2.2, WH); wb(-1.6, -1.3, 0.95, 2.2); wb(0.2, 1.6, 0.95, 2.2);
  // פס עץ/זהב לאורך הקיר
  P.add('shell', new THREE.BoxGeometry(3.2, 0.06, 0.02), C('#C9A55A'), { p: [0, 0.9, WALL_Z - 0.005] });
  // קיר שמאל עם ספוג אקוסטי (פירמידות)
  P.add('shell', new THREE.BoxGeometry(0.14, WH, 3.2), wallC, { p: [-1.67, WH / 2, 0] });
  for (let iy = 0; iy < 4; iy++) {
    for (let iz = 0; iz < 5; iz++) {
      const cz = -0.9 + iz * 0.5, cy = 0.55 + iy * 0.5;
      const tone = (iy + iz) % 2 ? C('#2C3440') : C('#343E4C');
      P.add('shell', new THREE.BoxGeometry(0.04, 0.48, 0.48), tone, { p: [-1.58, cy, cz] });
      for (let k = 0; k < 4; k++) {
        const vert = (iy + iz) % 2 === 0;
        const off = -0.18 + k * 0.12;
        P.add('shell', new THREE.CylinderGeometry(0.05, 0.05, 0.46, 3, 1), tone, {
          p: [-1.545, cy + (vert ? 0 : off), cz + (vert ? off : 0)],
          r: vert ? [0, Math.PI / 2, 0] : [Math.PI / 2, Math.PI / 2, 0],
        });
      }
    }
  }
  // מדף תקליטים בצד ימין
  for (let s = 0; s < 4; s++) {
    const y = 0.35 + s * 0.48;
    P.add('wood', new THREE.BoxGeometry(0.4, 0.03, 1.2), C('#7A5236'), { p: [1.38, y, 0.6] });
    let z = 0.04;
    while (z < 1.16) {
      const w = 0.012 + rnd() * 0.02, h = 0.28 + rnd() * 0.06;
      const hue = rnd();
      const c = new THREE.Color().setHSL(hue, 0.35 + rnd() * 0.3, 0.16 + rnd() * 0.2);
      P.add('shell', new THREE.BoxGeometry(0.3, h, w), c, { p: [1.38, y + 0.015 + h / 2, z + w / 2], r: [rnd() < 0.15 ? 0.2 : 0, 0, 0] });
      z += w + 0.004;
    }
  }
  P.add('wood', new THREE.BoxGeometry(0.4, 1.95, 0.03), C('#6A4630'), { p: [1.38, 1.05, 0.0] });
  P.add('wood', new THREE.BoxGeometry(0.4, 1.95, 0.03), C('#6A4630'), { p: [1.38, 1.05, 1.2] });
  // מסגרת החלון
  const fr = C('#2B3038');
  P.add('metal', new THREE.BoxGeometry(1.56, 0.06, 0.18), fr, { p: [-0.55, 0.95, WALL_Z + 0.06] });
  P.add('metal', new THREE.BoxGeometry(1.56, 0.06, 0.18), fr, { p: [-0.55, 2.2, WALL_Z + 0.06] });
  P.add('metal', new THREE.BoxGeometry(0.06, 1.31, 0.18), fr, { p: [-1.3, 1.575, WALL_Z + 0.06] });
  P.add('metal', new THREE.BoxGeometry(0.06, 1.31, 0.18), fr, { p: [0.2, 1.575, WALL_Z + 0.06] });
  P.add('metal', new THREE.BoxGeometry(0.035, 1.25, 0.06), fr, { p: [-0.55, 1.575, WALL_Z + 0.07] });

  // ---------- שולחן ----------
  const DY = 0.75;
  P.add('wood', new THREE.BoxGeometry(2.0, 0.05, 0.75), C('#8A5A3A'), { p: [0, DY - 0.025, 0] });
  P.add('wood', new THREE.BoxGeometry(2.0, 0.03, 0.03), C('#C9A55A'), { p: [0, DY - 0.03, -0.39] }); // פס זהב קדמי
  P.add('wood', new THREE.BoxGeometry(1.96, 0.66, 0.03), C('#5E3D29'), { p: [0, 0.37, -0.33] }); // חזית
  for (const sx of [-1, 1]) P.add('wood', new THREE.BoxGeometry(0.04, DY - 0.05, 0.7), C('#5E3D29'), { p: [sx * 0.97, (DY - 0.05) / 2, 0] });

  // ---------- מיקסר ----------
  const mix = { x: -0.25, z: 0.02, w: 0.82, d: 0.42 };
  const tilt = -0.12;
  const mixM = mat([mix.x, DY + 0.05, mix.z], [tilt, 0, 0]);
  const plast = (geo, c, p, r = [0, 0, 0]) => P.add('plastic', geo, c, { m: mixM.clone().multiply(mat(p, r)) });
  plast(new THREE.BoxGeometry(mix.w, 0.07, mix.d), C('#24272C'), [0, 0, 0]);
  const leds = [];
  for (let ch = 0; ch < 8; ch++) {
    const cx = -mix.w / 2 + 0.07 + ch * 0.07;
    plast(new THREE.BoxGeometry(0.008, 0.004, 0.17), C('#0D0E10'), [cx, 0.037, 0.08]); // מסילת פיידר
    plast(new THREE.BoxGeometry(0.03, 0.02, 0.018), ch === 0 ? C('#C8312B') : C('#D9DDE1'), [cx, 0.048, 0.08 + Math.sin(ch * 1.7) * 0.05]);
    for (let k = 0; k < 3; k++) {
      plast(new THREE.CylinderGeometry(0.011, 0.013, 0.02, 10), k === 0 ? C('#F2C230') : C('#3E4248'), [cx, 0.045, -0.04 - k * 0.045]);
    }
    for (let k = 0; k < 6; k++) leds.push({ m: mixM.clone().multiply(mat([cx + 0.025, 0.037, 0.0 - k * 0.0 + 0.03 - k * 0.012])), ch, k });
  }
  // נורות: מדי עוצמה לכל ערוץ + נורות מצב
  const ledColorOf = (k) => (k >= 5 ? new THREE.Color(3, 0.25, 0.15) : k >= 4 ? new THREE.Color(2.6, 1.6, 0.2) : new THREE.Color(0.35, 2.6, 0.6));
  const ledParts = [];
  for (const L of leds) {
    const g = prep(new THREE.BoxGeometry(0.009, 0.006, 0.008), ledColorOf(L.k), { m: L.m });
    ledParts.push({ g, ch: L.ch, k: L.k });
    P.push('led', g);
  }
  for (let i = 0; i < 4; i++) P.add('led', new THREE.SphereGeometry(0.006, 8, 6), i % 2 ? new THREE.Color(0.3, 2.5, 0.8) : new THREE.Color(2.8, 1.5, 0.2), { m: mixM.clone().multiply(mat([mix.w / 2 - 0.05 - i * 0.03, 0.038, -0.17])) });

  // ---------- מיקרופון על זרוע ----------
  const MIC = new THREE.Vector3(0.12, 1.2, 0.48); // מול הפה של השדרן
  {
    const base = new THREE.Vector3(0.55, DY, -0.2);
    const elbow = new THREE.Vector3(0.45, 1.38, 0.08);
    const steel = C('#3A3F45');
    P.add('metal', new THREE.CylinderGeometry(0.035, 0.04, 0.07, 14), steel, { p: [base.x, DY + 0.035, base.z] });
    const rod = (a, b, r) => {
      const d = b.clone().sub(a), len = d.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
      P.add('metal', new THREE.CylinderGeometry(r, r, len, 10), steel, { m });
    };
    const b2 = base.clone().add(new THREE.Vector3(0, 0.07, 0));
    rod(b2, elbow, 0.011); rod(b2.clone().add(new THREE.Vector3(0.03, 0, 0)), elbow.clone().add(new THREE.Vector3(0.03, 0, 0)), 0.008);
    rod(elbow, MIC.clone().add(new THREE.Vector3(0, 0.12, -0.03)), 0.011);
    P.add('metal', new THREE.SphereGeometry(0.022, 10, 8), steel, { p: elbow.toArray() });
    // מיקרופון שידור (כתובת צד): גוף אופקי לכיוון הפה, ראש ספוג כהה, עול ומסנן פופ
    const mm = mat([MIC.x, MIC.y, MIC.z], [Math.PI / 2 - 0.25, 0, 0]);
    P.add('plastic', new THREE.CylinderGeometry(0.031, 0.027, 0.17, 18), C('#1B1D21'), { m: mm.clone().multiply(mat([0, 0.0, 0])) });
    P.add('plastic', new THREE.CapsuleGeometry(0.036, 0.05, 6, 16), C('#26282C'), { m: mm.clone().multiply(mat([0, 0.1, 0])) });
    P.add('metal', new THREE.TorusGeometry(0.045, 0.006, 6, 20, Math.PI), C('#55595F'), { m: mm.clone().multiply(mat([0, 0.02, 0], [0, Math.PI / 2, Math.PI])) });
    P.add('metal', new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), C('#3A3F45'), { p: [MIC.x, MIC.y + 0.08, MIC.z - 0.03] });
    P.add('plastic', new THREE.CylinderGeometry(0.068, 0.068, 0.006, 24), C('#101114'), { p: [MIC.x, MIC.y + 0.04, MIC.z + 0.22], r: [Math.PI / 2 - 0.1, 0, 0] });
    P.add('metal', new THREE.TorusGeometry(0.068, 0.004, 5, 24), C('#55595F'), { p: [MIC.x, MIC.y + 0.04, MIC.z + 0.22], r: [-0.1, 0, 0] });
  }
  // ---------- אוזניות על השולחן ----------
  {
    const hx = 0.27, hz = 0.2;
    P.add('plastic', new THREE.TorusGeometry(0.09, 0.012, 8, 24, Math.PI), C('#1C1E22'), { p: [hx, DY + 0.05, hz], r: [-Math.PI / 2 + 0.25, 0, 0.3] });
    for (const sx of [-1, 1]) {
      P.add('plastic', new THREE.CylinderGeometry(0.05, 0.05, 0.035, 18), C('#24272C'), { p: [hx + sx * 0.085, DY + 0.035, hz + sx * 0.028], r: [0, 0, 0.3] });
      P.add('plastic', new THREE.TorusGeometry(0.042, 0.013, 6, 16), C('#3B3F46'), { p: [hx + sx * 0.085, DY + 0.06, hz + sx * 0.028], r: [Math.PI / 2, 0, 0] });
    }
    // כבל מתפתל
    const pts = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new THREE.Vector3(hx - 0.1 - t * 0.3, DY + 0.008, hz - 0.03 - Math.sin(t * Math.PI) * 0.08 - t * 0.12)); }
    P.add('plastic', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.005, 5), C('#111214'));
  }
  // ---------- מסך, רמקולים, ספל ----------
  const SCR = { x: 0.62, y: DY + 0.24, z: 0.05, w: 0.42, h: 0.26 };
  P.add('plastic', new THREE.BoxGeometry(SCR.w + 0.03, SCR.h + 0.03, 0.025), C('#1A1C20'), { p: [SCR.x, SCR.y, SCR.z], r: [0, -0.45, 0] });
  P.add('plastic', new THREE.BoxGeometry(0.04, 0.12, 0.04), C('#1A1C20'), { p: [SCR.x, DY + 0.06, SCR.z + 0.03] });
  for (const sx of [-1, 1]) {
    const x = sx * 0.85;
    P.add('plastic', new THREE.BoxGeometry(0.17, 0.26, 0.17), C('#202328'), { p: [x, DY + 0.13, -0.18], r: [0, -sx * 0.3, 0] });
    const sm = mat([x, DY + 0.13, -0.18], [0, -sx * 0.3, 0]);
    P.add('metal', new THREE.CylinderGeometry(0.055, 0.055, 0.01, 18), C('#55595F'), { m: sm.clone().multiply(mat([0, -0.03, 0.086], [Math.PI / 2, 0, 0])) });
    P.add('metal', new THREE.CylinderGeometry(0.025, 0.025, 0.01, 14), C('#55595F'), { m: sm.clone().multiply(mat([0, 0.085, 0.086], [Math.PI / 2, 0, 0])) });
  }
  P.add('plastic', new THREE.CylinderGeometry(0.04, 0.036, 0.1, 16, 1), C('#F1EEE6'), { p: [-0.74, DY + 0.05, 0.22] });
  P.add('plastic', new THREE.CylinderGeometry(0.035, 0.035, 0.005, 14, 1), C('#4A2A1A'), { p: [-0.74, DY + 0.096, 0.22] });
  P.add('plastic', new THREE.TorusGeometry(0.025, 0.007, 6, 12, Math.PI), C('#F1EEE6'), { p: [-0.785, DY + 0.05, 0.22], r: [0, 0, Math.PI / 2] });
  // ---------- כיסא משרדי ----------
  const SEAT = new THREE.Vector3(0, 0.5, 0.85);
  {
    const ch = C('#2A2D33');
    P.add('plastic', new THREE.BoxGeometry(0.5, 0.08, 0.48), ch, { p: [SEAT.x, SEAT.y, SEAT.z] });
    // משענת נמוכה ומעוגלת + עמוד
    for (let k = -1; k <= 1; k++) {
      const a = k * 0.32;
      P.add('plastic', new THREE.BoxGeometry(0.17, 0.4, 0.06), ch, { p: [SEAT.x + Math.sin(a) * 0.5, SEAT.y + 0.42, SEAT.z - 0.24 + Math.cos(a) * 0.5], r: [-0.08, a, 0] });
    }
    P.add('metal', new THREE.BoxGeometry(0.05, 0.25, 0.03), C('#8E959C'), { p: [SEAT.x, SEAT.y + 0.12, SEAT.z + 0.28] });
    P.add('metal', new THREE.CylinderGeometry(0.03, 0.03, 0.38, 12), C('#8E959C'), { p: [SEAT.x, 0.27, SEAT.z] });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      P.add('metal', new THREE.BoxGeometry(0.04, 0.03, 0.3), C('#2B2F35'), { p: [SEAT.x + Math.sin(a) * 0.15, 0.08, SEAT.z + Math.cos(a) * 0.15], r: [0, a, 0] });
      P.add('plastic', new THREE.SphereGeometry(0.03, 8, 6), C('#111214'), { p: [SEAT.x + Math.sin(a) * 0.29, 0.03, SEAT.z + Math.cos(a) * 0.29] });
    }
  }

  // ---------- שלטים ומסכים (Canvas אחד, Basic) ----------
  const SW = 512, SH2 = 512;
  const scv = document.createElement('canvas');
  scv.width = SW; scv.height = SH2;
  const sg = scv.getContext('2d');
  const signTex = new THREE.CanvasTexture(scv);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 4;
  // אזורים: [0..512 × 0..160] "בשידור" · [0..512 × 176..416] מסך · [0..256 × 416..512] פוסטר קטן
  const R_SIGN = [0, 0, 512, 160], R_SCR = [0, 176, 512, 240], R_POST = [0, 416, 512, 96];
  const rectUV = (r, flipX = false) => (u, v) => [(r[0] + (flipX ? 1 - u : u) * r[2]) / SW, 1 - (r[1] + (1 - v) * r[3]) / SH2];
  const planeIn = (key, w, h, r, opt) => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv, f = rectUV(r);
    for (let i = 0; i < uv.count; i++) { const q = f(uv.getX(i), uv.getY(i)); uv.setXY(i, q[0], q[1]); }
    const pg = prep(g, 0xffffff, opt);
    P.push(key, pg);
  };
  // השלט על הקיר האחורי, פונה אל ‎-Z
  const SIGN = { x: 0.9, y: 2.0, z: WALL_Z - 0.06, w: 0.86, h: 0.27 };
  P.add('plastic', new THREE.BoxGeometry(SIGN.w + 0.06, SIGN.h + 0.06, 0.08), C('#15171A'), { p: [SIGN.x, SIGN.y, SIGN.z + 0.02] });
  planeIn('screen', SIGN.w, SIGN.h, R_SIGN, { p: [SIGN.x, SIGN.y, SIGN.z - 0.021], r: [0, Math.PI, 0] });
  // המסך על השולחן (פונה אל השדרן, ‎+Z, מעט מסובב)
  planeIn('screen', SCR.w, SCR.h, R_SCR, { m: mat([SCR.x, SCR.y, SCR.z], [0, -0.45, 0]).multiply(mat([0, 0, 0.0135])) });
  // פוסטר "קול טורבו" על הקיר האחורי
  P.add('plastic', new THREE.BoxGeometry(0.74, 0.2, 0.02), C('#C9A55A'), { p: [0.9, 1.55, WALL_Z - 0.01] });
  planeIn('screen', 0.7, 0.16, R_POST, { p: [0.9, 1.55, WALL_Z - 0.021], r: [0, Math.PI, 0] });
  const drawSigns = (t) => {
    const pulse = 0.82 + 0.18 * Math.sin(t * 3.2);
    // "בשידור"
    sg.fillStyle = '#1a0606';
    sg.fillRect(...R_SIGN);
    const r = Math.round(255 * pulse), gch = Math.round(60 * pulse);
    sg.fillStyle = `rgb(${r},${gch},${Math.round(45 * pulse)})`;
    sg.beginPath(); sg.roundRect(12, 12, 488, 136, 18); sg.fill();
    sg.fillStyle = 'rgba(255,230,220,0.35)';
    sg.beginPath(); sg.roundRect(20, 18, 472, 50, 14); sg.fill();
    sg.direction = 'rtl';
    sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.font = '800 96px Rubik, Heebo, Assistant, "Noto Sans Hebrew", Arial, sans-serif';
    sg.fillStyle = '#FFF3EC';
    sg.fillText('בשידור', 256, 84);
    // מסך: מד עוצמה + צורת גל
    const [sx, sy, sw, sh] = R_SCR;
    sg.fillStyle = '#0B1424'; sg.fillRect(sx, sy, sw, sh);
    sg.strokeStyle = '#62C8F4'; sg.lineWidth = 3; sg.beginPath();
    for (let i = 0; i <= 120; i++) {
      const x = sx + 20 + (i / 120) * (sw - 140);
      const env = 0.4 + 0.6 * Math.abs(Math.sin(i * 0.11 + t * 2.1));
      const y = sy + sh * 0.45 + Math.sin(i * 0.9 + t * 14) * 38 * env * Math.sin(i * 0.23 + t * 3);
      if (i === 0) sg.moveTo(x, y); else sg.lineTo(x, y);
    }
    sg.stroke();
    for (let b = 0; b < 2; b++) {
      const lvl = 0.55 + 0.4 * Math.abs(Math.sin(t * (5.3 + b) + b));
      for (let k = 0; k < 12; k++) {
        const on = k / 12 < lvl;
        sg.fillStyle = on ? (k > 9 ? '#FF6D6D' : k > 7 ? '#FFD166' : '#63D99A') : '#1c2635';
        sg.fillRect(sx + sw - 100 + b * 44, sy + sh - 26 - k * 17, 34, 13);
      }
    }
    sg.fillStyle = '#FFE08A'; sg.font = '700 26px Rubik, Heebo, Arial, sans-serif'; sg.textAlign = 'right';
    sg.fillText('קול טורבו 101.7', sx + sw - 120, sy + sh - 22);
    sg.fillStyle = '#9FB0BD'; sg.font = '600 24px Rubik, Heebo, Arial, sans-serif'; sg.textAlign = 'left';
    sg.direction = 'ltr';
    const sec = Math.floor(t) % 60, min = 17 + Math.floor(t / 60) % 40;
    sg.fillText(`${min}:${String(sec).padStart(2, '0')}`, sx + 20, sy + 30);
    sg.direction = 'rtl';
  };
  // פוסטר — סטטי
  {
    const [px, py, pw, ph] = R_POST;
    sg.fillStyle = '#2F5873'; sg.fillRect(px, py, pw, ph);
    sg.fillStyle = '#FFE08A'; sg.direction = 'rtl'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.font = '800 62px Rubik, Heebo, Assistant, "Noto Sans Hebrew", Arial, sans-serif';
    sg.fillText('קול טורבו', px + pw / 2 + 40, py + ph / 2 + 2);
    sg.fillStyle = '#62C8F4'; sg.font = '700 40px Rubik, Heebo, Arial, sans-serif'; sg.direction = 'ltr';
    sg.fillText('101.7FM', px + 80, py + ph / 2 + 2);
  }
  drawSigns(0);

  // ---------- הנוף מבעד לחלון (Canvas) ----------
  const vcv = document.createElement('canvas');
  vcv.width = 512; vcv.height = 256;
  {
    const vg = vcv.getContext('2d');
    const gr = vg.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#6E8FC0'); gr.addColorStop(0.45, '#F2B07A'); gr.addColorStop(0.62, '#FFD9A0'); gr.addColorStop(0.63, '#1E8FA6'); gr.addColorStop(1, '#0E5470');
    vg.fillStyle = gr; vg.fillRect(0, 0, 512, 256);
    vg.fillStyle = 'rgba(255,244,214,0.9)'; vg.beginPath(); vg.arc(150, 150, 22, 0, Math.PI * 2); vg.fill();
    const vr = makeRng(99);
    let x = 0;
    while (x < 512) {
      const w = 14 + vr() * 34, h = 20 + vr() * 90 * (x > 260 ? 1.4 : 0.7);
      vg.fillStyle = vr() < 0.5 ? '#3E4E66' : '#4B5A70';
      vg.fillRect(x, 162 - h, w, h);
      vg.fillStyle = 'rgba(255,217,160,0.75)';
      for (let wy = 162 - h + 6; wy < 156; wy += 9) for (let wx = x + 3; wx < x + w - 4; wx += 7) if (vr() < 0.35) vg.fillRect(wx, wy, 3, 4);
      x += w + 2;
    }
    vg.fillStyle = 'rgba(255,224,160,0.5)';
    for (let i = 0; i < 40; i++) vg.fillRect(130 + vr() * 50 - (i % 5) * 4, 168 + i * 2, 20 + vr() * 20, 1);
  }
  const viewTex = new THREE.CanvasTexture(vcv);
  viewTex.colorSpace = THREE.SRGBColorSpace;
  P.add('view', new THREE.PlaneGeometry(5.2, 2.6), 0xffffff, { p: [-0.55, 1.55, WALL_Z + 1.6], r: [0, Math.PI, 0], uv: undefined });
  // (uv של PlaneGeometry נשמר — prep מחליף רק אם חסר)
  // זכוכית
  P.add('glass', new THREE.PlaneGeometry(1.5, 1.25), C('#9FC3D6'), { p: [-0.55, 1.575, WALL_Z + 0.07], r: [0, Math.PI, 0] });
  // הילה סביב השלט
  addGlow(P, 'glow', [SIGN.x, SIGN.y, SIGN.z - 0.04], 1.6, new THREE.Color(0.75, 0.08, 0.05), true);

  // ---------- חומרים והרכבה ----------
  const shellMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
  const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85 });
  const plasticMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  const ledMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const screenMat = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false });
  const viewMat = new THREE.MeshBasicMaterial({ map: viewTex, fog: false });
  const glassMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false });
  const glowMat = glowMaterial();

  const group = new THREE.Group();
  group.name = 'radio-booth';
  const meshes = {
    shell: finishMesh(P.merge('shell'), shellMat, { name: 'shell' }),
    wood: finishMesh(P.merge('wood'), woodMat, { name: 'wood' }),
    metal: finishMesh(P.merge('metal'), metalMat, { name: 'metal' }),
    plastic: finishMesh(P.merge('plastic'), plasticMat, { name: 'plastic' }),
    led: finishMesh(P.merge('led'), ledMat, { cast: false, receive: false, name: 'leds' }),
    screen: finishMesh(P.merge('screen'), screenMat, { cast: false, receive: false, name: 'screens' }),
    view: finishMesh(P.merge('view'), viewMat, { cast: false, receive: false, name: 'view' }),
    glass: finishMesh(P.merge('glass'), glassMat, { cast: false, receive: false, name: 'glass' }),
    glow: finishMesh(P.merge('glow'), glowMat, { cast: false, receive: false, name: 'glow' }),
  };
  meshes.glass.renderOrder = 5; meshes.glow.renderOrder = 6;
  Object.values(meshes).forEach((m) => group.add(m));
  const stats = countStats(group);

  // מיקום ה-LEDs במש הממוזג (לפי סדר ההוספה) — לעדכון צבעים
  const ledGeo = meshes.led.geometry, ledCol = ledGeo.attributes.color;
  const vPerLed = ledParts[0].g.attributes.position.count;
  const DIM = new THREE.Color(0.05, 0.06, 0.06);
  let lastDraw = -1;
  function update(t = 0) {
    // נורות המדים: רמה לכל ערוץ
    for (let i = 0; i < ledParts.length; i++) {
      const { ch, k } = ledParts[i];
      const lvl = 0.25 + 0.75 * Math.abs(Math.sin(t * (2.1 + ch * 0.37) + ch * 1.3) * Math.sin(t * 0.7 + ch));
      const on = k / 6 < lvl;
      const c = on ? ledColorOf(k) : DIM;
      for (let v = 0; v < vPerLed; v++) ledCol.setXYZ(i * vPerLed + v, c.r, c.g, c.b);
    }
    ledCol.needsUpdate = true;
    // השלט והמסך — ~15 פעמים בשנייה
    if (Math.abs(t - lastDraw) > 1 / 15) {
      lastDraw = t;
      drawSigns(t);
      signTex.needsUpdate = true;
    }
    glowMat.uniforms.opacity.value = 0.75 + 0.25 * Math.sin(t * 3.2);
  }
  update(0);

  return {
    group,
    update,
    setEnvMap: envSetter([shellMat, woodMat, metalMat, plasticMat, glassMat]),
    stats,
    anchors: { seat: SEAT.clone(), mouth: MIC.clone().add(new THREE.Vector3(0, 0.06, 0.3)), mic: MIC.clone(), camera: new THREE.Vector3(0.0, 1.25, -1.9) },
    dispose() { disposeTree(group); },
  };
}
