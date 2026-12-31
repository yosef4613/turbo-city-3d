// במות: m21 אזהרת סערה, m22 הצלה בגשם. החתימה — stage.js; הערכה — ch56_kit.js.
// הכלים שכאן ומשמשים גם את התפאורה (ch56_ambient.js): createFlood (משטח מים ברחוב), createSplash (טבעות ונתזים),
// waterDrag (האטה במים), shapes (גאומטריה סטטית ממוזגת בצבע קודקוד), createER (כניסת המיון).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundY, headingOf, clamp, ease, dist, wrap, fx, fz, rand, LOOKS } from './ch56_kit.js';
import { mat, beam, cyl, sphere, textSign } from '../jobs/fx.js';

const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------- גאומטריה סטטית ממוזגת: קריאת ציור אחת לכל התפאורה של מקום ----------
// "אור מילוי" בלי אור חי (אותו רעיון ואותו מפתח תוכנית כמו player/npc/build.js): חלק מהצבע זוהר, לפי החושך — ארגזים, תפאורה ודמויות לא נבלעים בלילה
const FILL = { npc: { value: 0.12 }, crate: { value: 0.06 }, set: { value: 0.03 } };
function filled(m, u) {
  m.onBeforeCompile = (sh) => { sh.uniforms.uNpcFill = u; sh.fragmentShader = 'uniform float uNpcFill;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uNpcFill;'); };
  m.customProgramCacheKey = () => 'npc-fill';
  return m;
}
export function fillTick(E) { const n = darkness(E); FILL.npc.value = 0.12 + 0.45 * n; FILL.crate.value = 0.06 + 0.22 * n; FILL.set.value = 0.03 + 0.12 * n; if (POOL) POOL.color.setScalar(n); }
let VCM = null;
const vcMat = () => VCM || (VCM = filled(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }), FILL.set));
export function shapes() {
  const list = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  const put = (g, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    c.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.applyMatrix4(m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s));
    list.push(g);
    return S;
  };
  const S = {
    box: (w, h, d, color, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz),
    cyl: (r0, r1, h, color, x, y, z, rx, ry, rz, n = 7) => put(new THREE.CylinderGeometry(r0, r1, h, n), color, x, y, z, rx, ry, rz),
    ball: (r, color, x, y, z, sy = 1) => put(new THREE.SphereGeometry(r, 7, 5).scale(1, sy, 1), color, x, y, z),
    blob: (r, color, x, y, z, ry = 0) => put(new THREE.IcosahedronGeometry(r, 0), color, x, y, z, 0.4, ry, 0.2),
    mesh(shadow = true) { const g = mergeGeometries(list, false); for (const x of list) x.dispose(); list.length = 0; const o = new THREE.Mesh(g, vcMat()); o.castShadow = shadow; o.receiveShadow = true; o.userData.free = false; o.userData.own = [g]; return o; },
  };
  return S;
}

// ---------- המים ----------
// כמה "לילה" עכשיו: 1 בלילה, 0.35 ביום סערה, 0 ביום בהיר — לאורות המצוירים ולברק של המים
export function darkness(E) {
  const h = E.tod ? E.tod() : 12, n = h >= 19 || h < 5.5 ? 1 : h > 16.5 ? 0.35 + ((h - 16.5) / 2.5) * 0.65 : h < 7 ? 1 - (h - 5.5) / 1.5 : 0;
  let storm = false; try { storm = E.api('render').weather() === 'storm'; } catch { /* */ }
  return clamp(Math.max(n, storm ? 0.35 : 0), 0, 1);
}
// שתי טקסטורות מצוירות. הבסיס: v מהשפה (0) פנימה (1) — שקוף ← קו קצף ← מים ירקרקים־חומים, בהירים מהכביש.
// הברק (emissiveMap): קמטי אור דקים שזזים בכיוון אחר מהבסיס, כך שהמים "חיים" גם בלילה וגם ב-low
let WATER = null;
const tile = (S, f) => { f(0, 0); f(-S, 0); f(S, 0); f(0, -S); f(0, S); };
function waterMat() {
  if (WATER) return WATER;
  const S = 256, r = rand(77), mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const cv = mk(), g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, S, 0, 0);
  gr.addColorStop(0, 'rgba(150,146,118,0)'); gr.addColorStop(0.05, 'rgba(150,146,118,0.35)'); gr.addColorStop(0.12, 'rgba(128,128,98,0.86)'); gr.addColorStop(0.4, 'rgba(106,112,84,0.93)'); gr.addColorStop(1, 'rgba(92,101,78,0.96)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { // כתמים רכים (בוץ וגוונים)
    const x = r() * S, y = r() * S * 0.8, q = 10 + r() * 26, l = r() < 0.5;
    for (const o of [0, -S, S]) { const k = g.createRadialGradient(x + o, y, 0, x + o, y, q); k.addColorStop(0, l ? 'rgba(150,152,118,0.16)' : 'rgba(58,62,44,0.18)'); k.addColorStop(1, 'rgba(100,100,80,0)'); g.fillStyle = k; g.fillRect(x + o - q, y - q, q * 2, q * 2); }
  }
  // קו קצף: שרשרת בועות לבנה וצפופה בשפה, ואחריה קצף דליל
  for (let i = 0; i < 520; i++) {
    const near = i < 300, x = r() * S, y = S - S * (near ? 0.085 + (r() + r() - 1) * 0.028 + Math.sin((x / S) * 12.566) * 0.012 : 0.1 + Math.pow(r(), 2) * 0.22), q = near ? 1.4 + r() * 3 : 0.8 + r() * 2.2;
    for (const o of [0, -S, S]) { g.fillStyle = `rgba(240,242,232,${near ? 0.5 + r() * 0.4 : 0.16 + r() * 0.24})`; g.beginPath(); g.ellipse(x + o, y, q * 1.6, q * 0.75, 0, 0, 7); g.fill(); }
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.ClampToEdgeWrapping;
  // הברק
  const c2 = mk(), e = c2.getContext('2d');
  e.fillStyle = 'rgb(66,72,54)'; e.fillRect(0, 0, S, S); e.lineCap = 'round';
  for (let i = 0; i < 95; i++) {
    const x = r() * S, y = r() * S, w = 16 + r() * 46, b = (2 + r() * 5) * (r() < 0.5 ? 1 : -1), a0 = 0.12 + r() * 0.5, lw = 0.8 + r() * 1.8;
    tile(S, (ox, oy) => {
      e.strokeStyle = `rgba(196,206,190,${a0})`; e.lineWidth = lw; e.beginPath(); e.moveTo(x + ox - w / 2, y + oy); e.quadraticCurveTo(x + ox, y + oy - b, x + ox + w / 2, y + oy + b * 0.4); e.stroke();
      e.strokeStyle = 'rgba(28,32,24,0.4)'; e.beginPath(); e.moveTo(x + ox - w / 2, y + oy + 3); e.quadraticCurveTo(x + ox, y + oy - b + 3, x + ox + w / 2, y + oy + b * 0.4 + 3); e.stroke();
    });
  }
  const em = new THREE.CanvasTexture(c2);
  em.colorSpace = THREE.SRGBColorSpace; em.wrapS = em.wrapT = THREE.RepeatWrapping; em.repeat.set(1.6, 2.4);
  WATER = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.1, transparent: true, depthWrite: false, roughness: 0.13, metalness: 0, envMapIntensity: 1.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  WATER.name = 'ch5-flood';
  return WATER;
}
function waterTick(E, t) {
  const m = waterMat(), n = darkness(E);
  m.map.offset.x = (t * 0.03) % 1; m.emissiveMap.offset.set((-t * 0.021) % 1, (t * 0.034) % 1);
  m.emissiveIntensity = 0.1 + 0.5 * n;
  fillTick(E);
}
// o: { path: [[x,z],...], w: רוחב, level: מטרים, ramp: כמה מטרים מהקצה עד העומק המלא (לאורך), rampW: כנ"ל לרוחב,
//      flat: מפלס ישר (level מעל הגובה באמצע תחילת המסלול) במקום צמוד לקרקע, flush: הקצה הראשון חתוך (קיר), step }
// → { mesh, level, set(level), depthAt(x,z), tick(t), dispose() }
// פני המים נמדדים מעל פני הכביש (הקרקע + 0.10), לא מעל המדרכה (0.25) או הדשא (0): המים חלקים מעל אבן השפה, ועל המדרכה רדודים יותר
const roadLevel = (E, x, z) => { const C = E.api('city'), r = C && C.heightOnRoad ? C.heightOnRoad(x, z) : null, h = r != null && Number.isFinite(r) ? r : E.api('world').heightAt(x, z); return (Number.isFinite(h) ? h : 0) + 0.1; };
export function createFlood(E, o) {
  const P = o.path, step = o.step || 1.6, W = o.w, seg = [0];
  for (let i = 1; i < P.length; i++) seg.push(seg[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = seg[seg.length - 1], ramp = o.ramp || 5, rampW = o.rampW || Math.min(3, W / 3);
  const at = (s) => {
    let i = 1; while (i < P.length - 1 && seg[i] < s) i++;
    const a = P[i - 1], b = P[i], l = seg[i] - seg[i - 1] || 1, t = clamp((s - seg[i - 1]) / l, 0, 1);
    // הניצב — ממוצע חלק ליד הפינות
    const dir = (k) => { const u = P[Math.max(0, Math.min(P.length - 2, k))], v = P[Math.max(1, Math.min(P.length - 1, k + 1))]; return headingOf(v[0] - u[0], v[1] - u[1]); };
    const h0 = dir(i - 1), near = 7, hp = seg[i] - s < near && i < P.length - 1 ? h0 + wrap(dir(i) - h0) * 0.5 * (1 - (seg[i] - s) / near) : s - seg[i - 1] < near && i > 1 ? h0 + wrap(dir(i - 2) - h0) * 0.5 * (1 - (s - seg[i - 1]) / near) : h0;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: hp };
  };
  // רשת צפופה ליד השפה (קו הקצף), ורווחים של step באמצע
  const cuts = (len, a, b) => { const o = a ? [0, 0.45, 1, 1.7] : [0], e = b ? [1.7, 1, 0.45, 0] : [0], i0 = o[o.length - 1], i1 = len - e[0], n = Math.max(1, Math.round((i1 - i0) / step)); for (let i = 1; i < n; i++) o.push(i0 + ((i1 - i0) * i) / n); for (const q of e) o.push(len - q); return o; };
  const small = Math.min(L, W) < 7, SX = small ? Array.from({ length: Math.max(2, Math.round(L / step)) + 1 }, (_, i, ) => (L * i) / Math.max(2, Math.round(L / step))) : cuts(L, !o.flush, true), SZ = small ? [0, 0.7, 1.5, W / 2, W - 1.5, W - 0.7, W] : cuts(W, true, true);
  const nx = SX.length - 1, nz = SZ.length - 1;
  const N = (nx + 1) * (nz + 1), pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), nor = new Float32Array(N * 3), G = new Float32Array(N), G0 = new Float32Array(N), K = new Float32Array(N), D0 = new Float32Array(N), Y = new Float32Array(N), idx = [];
  const base = groundY(E, P[0][0], P[0][1]), span = Math.max(4, Math.min(W, o.flush ? L * 2 : L) / 2);
  const prof = (s, lat) => smooth((o.flush ? L - s : Math.min(s, L - s)) / ramp) * smooth((W / 2 - Math.abs(lat)) / rampW);
  for (let i = 0, k = 0; i <= nx; i++) {
    const s = SX[i], q = at(s);
    for (let j = 0; j <= nz; j++, k++) {
      const lat = SZ[j] - W / 2, x = q.x + Math.cos(q.h) * lat, z = q.z + Math.sin(q.h) * lat;
      const d = Math.min(o.flush ? L - s : Math.min(s, L - s), W / 2 - Math.abs(lat));
      pos[k * 3] = x; pos[k * 3 + 2] = z; nor[k * 3 + 1] = 1;
      G[k] = groundY(E, x, z); G0[k] = roadLevel(E, x, z); K[k] = prof(s, lat); D0[k] = d;
      uv[k * 2] = (s + lat * 0.8) / 9; uv[k * 2 + 1] = (d < 1.7 ? (d / 1.7) * 0.2 : 0.2 + 0.78 * clamp((d - 1.7) / span, 0, 1)) + 0.005;
      if (i < nx && j < nz) idx.push(k, k + 1, k + nz + 1, k + 1, k + nz + 2, k + nz + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, waterMat());
  mesh.name = 'flood'; mesh.receiveShadow = true; mesh.renderOrder = 3;
  const F = {
    mesh, level: -1, L, cx: at(L / 2).x, cz: at(L / 2).z,
    set(v) {
      if (Math.abs(v - F.level) < 0.004) return;
      F.level = v;
      mesh.visible = v > 0.012;
      for (let k = 0; k < N; k++) {
        const x = pos[k * 3], z = pos[k * 3 + 2], wob = 0.018 * (1 + Math.sin(x * 0.9 + z * 0.37) * Math.sin(z * 1.13 - x * 0.31));
        const wy = o.flat ? base + v : G0[k] + Math.max(0, v * K[k] - (small ? 0 : wob)), dp = Math.max(0, o.flat ? Math.min(wy - G[k], D0[k] * 0.12) : wy - G[k]);
        Y[k] = pos[k * 3 + 1] = wy + (o.flat ? 0 : 0.012);
        // v של הטקסטורה לפי העומק: רדוד — שקוף, ואז קו הקצף, ואז מים. כך הקצף יושב תמיד על קו החוף האמיתי
        const q = dp / (small ? 0.045 : 0.075);
        uv[k * 2 + 1] = q < 1 ? q * 0.2 + 0.005 : 0.205 + 0.77 * clamp((D0[k] - 1) / span, 0, 1);
      }
      geo.attributes.uv.needsUpdate = true;
      geo.attributes.position.needsUpdate = true;
      geo.computeBoundingSphere();
    },
    depthAt(x, z) {
      if (F.level <= 0.012) return 0;
      let best = 1e9, s = 0, lat = 0;
      for (let i = 1; i < P.length; i++) {
        const ax = P[i - 1][0], az = P[i - 1][1], dx = P[i][0] - ax, dz = P[i][1] - az, l = seg[i] - seg[i - 1] || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1);
        const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.hypot(ex, ez);
        if (d < best) { best = d; s = seg[i - 1] + l * t; lat = d; }
      }
      if (lat > W / 2) return 0;
      if (o.flat) { const u = headingOf(P[1][0] - P[0][0], P[1][1] - P[0][1]); if (o.flush && (x - P[0][0]) * fx(u) + (z - P[0][1]) * fz(u) < 0) return 0; return Math.max(0, base + F.level - groundY(E, x, z)); }
      return Math.max(0, roadLevel(E, x, z) + F.level * prof(s, lat) - groundY(E, x, z));
    },
    // גלים: שני גלים בכיוונים שונים, עם נורמל אמיתי (הברק זז). שלוליות — רק הטקסטורה
    tick(t, near) {
      waterTick(E, t);
      if (small || !mesh.visible || near === false) return;
      for (let k = 0; k < N; k++) {
        const x = pos[k * 3], z = pos[k * 3 + 2], a = K[k] * (o.flat ? 1 : Math.min(1, F.level * 5)), p1 = x * 1.1 + z * 0.5 + t * 1.9, p2 = z * 1.7 - x * 0.6 + t * 2.6;
        pos[k * 3 + 1] = Y[k] + (Math.sin(p1) * 0.02 + Math.sin(p2) * 0.013) * a;
        nor[k * 3] = -(Math.cos(p1) * 0.075 - Math.cos(p2) * 0.04) * a; nor[k * 3 + 2] = -(Math.cos(p1) * 0.034 + Math.cos(p2) * 0.075) * a;
      }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); },
  };
  F.set(o.level || 0);
  return F;
}

// הילת אור על הקרקע ועל המים סביב מנורה (בלי אור חי): עיגול מצויר, חיבור. intensity לפי השעה
let POOL = null, POOLG = null;
export function lightPool(E, x, z, r = 5, y) {
  if (!POOL) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), q = g.createRadialGradient(64, 64, 2, 64, 64, 63);
    q.addColorStop(0, 'rgb(150,124,82)'); q.addColorStop(0.35, 'rgb(98,80,52)'); q.addColorStop(0.7, 'rgb(40,32,20)'); q.addColorStop(1, 'rgb(0,0,0)');
    g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    POOL = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    POOLG = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  }
  const o = new THREE.Mesh(POOLG, POOL);
  o.position.set(x, (Number.isFinite(y) ? y : groundY(E, x, z)) + 0.05, z); o.scale.set(r, 1, r); o.renderOrder = 5;
  POOL.color.setScalar(darkness(E));
  return o;
}

// השתקפות של אורות על המים: לכל פנס פס אור ארוך, אנכי ומרצד, בין המצלמה לפנס (הנקודה שבה המים מחזירים את האור לעין).
// כל הפסים — קריאת ציור אחת. lights: [{x, y, z, c, k}] (פנסי הרחוב נקראים לבד מ-city, סביב center)
let STREAK = null, STREAKG = null;
function streetLamps(E, c, rad) {
  const out = [];
  try {
    const U = E.api('city').lampUniforms(), im = U.uLampTex.value.image, G = U.uLampGrid.value, C = 1 / G.z, seen = new Set();
    for (let i = Math.floor((c.x - rad - G.x) / C); i <= (c.x + rad - G.x) / C; i++) for (let j = Math.floor((c.z - rad - G.y) / C); j <= (c.z + rad - G.y) / C; j++) for (let q = 0; q < 6; q++) {
      const o = (j * im.width + i * 6 + q) * 4, w = im.data[o + 3];
      if (i < 0 || j < 0 || !(w > 0)) continue;
      const x = im.data[o], z = im.data[o + 1], key = Math.round(x * 2) + ',' + Math.round(z * 2);
      if (seen.has(key) || Math.hypot(x - c.x, z - c.z) > rad) continue;
      seen.add(key); out.push({ x, z, y: im.data[o + 2], c: w >= 128 ? 0xdfe8ff : 0xffb45e, k: 1 });
    }
  } catch { /* אין פנסים — רק האורות של הבמה */ }
  return out;
}
function reflections(k, w, center, lights = []) {
  if (!STREAK) {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 256;
    const g = cv.getContext('2d'), r = rand(41);
    g.fillStyle = '#000'; g.fillRect(0, 0, 32, 256);
    for (let i = 0; i < 74; i++) { const y = r() * 256, e = Math.sin((y / 256) * Math.PI), wd = (3 + r() * 11) * (0.5 + e * 0.6), v = Math.round(255 * e * (0.35 + r() * 0.65)); g.fillStyle = `rgba(${v},${v},${v},0.8)`; g.beginPath(); g.ellipse(16 + (r() - 0.5) * 7, y, wd, 1 + r() * 2.2, 0, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    STREAK = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    STREAK.name = 'ch5-streak'; STREAKG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }
  const L = [...lights, ...streetLamps(k.E, center, 75)].slice(0, 22), o = new THREE.InstancedMesh(STREAKG, STREAK, Math.max(1, L.length));
  o.userData.own = [o]; o.frustumCulled = false; o.renderOrder = 5; o.count = L.length;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), cols = L.map((l) => new THREE.Color(l.c));
  k.add(o);
  k.onFrame((dt, t) => {
    const cam = k.E.api('render').camera().position, n = darkness(k.E);
    L.forEach((l, i) => {
      const lx = typeof l.x === 'function' ? l.x() : l.x, lz = typeof l.z === 'function' ? l.z() : l.z, dx = lx - cam.x, dz = lz - cam.z, D = Math.hypot(dx, dz) || 1, gy = k.ground(center.x, center.z) + 0.2, hc = Math.max(0.4, cam.y - gy), hl = Math.max(0.4, l.y - gy), f = hc / (hc + hl);
      const x = cam.x + dx * f, z = cam.z + dz * f, d = w.depthAt(x, z);
      const len = clamp(D * 0.34, 2.5, 15), wd = 0.7 + D * 0.018;
      if (d < 0.03 || D > 110 || n < 0.2) s.setScalar(0); else s.set(wd, 1, len);
      p.set(x, k.ground(x, z) + d + 0.03, z); q.setFromAxisAngle(up, -headingOf(dx, dz));
      o.setMatrixAt(i, m.compose(p, q, s));
      o.setColorAt(i, c.copy(cols[i]).multiplyScalar(n * (l.k || 1) * (0.62 + 0.2 * Math.sin(t * 5.3 + i * 2.1) + 0.12 * Math.sin(t * 9.7 + i))));
    });
    o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true;
  });
}
// חפצים שצפים ומתנדנדים: 'crate' ארגז · 'chair' כיסא פלסטיק · 'bin' פח · 'plank' קרש
function floaters(k, w, list) {
  const MK = {
    crate: (S) => { for (const y of [0.06, 0.2]) { S.box(0.62, 0.1, 0.03, 0xb98a54, 0, y, 0.21); S.box(0.62, 0.1, 0.03, 0xb98a54, 0, y, -0.21); S.box(0.03, 0.1, 0.42, 0xa67a48, 0.31, y, 0); S.box(0.03, 0.1, 0.42, 0xa67a48, -0.31, y, 0); } S.box(0.6, 0.03, 0.4, 0x8d6539, 0, 0.02, 0); S.blob(0.1, 0xd8472f, 0.1, 0.12, 0.05); S.blob(0.1, 0xe08a2a, -0.12, 0.12, -0.04); },
    chair: (S) => { S.box(0.46, 0.05, 0.46, 0xf2f3ee, 0, 0.05, 0, 0.25); S.box(0.46, 0.5, 0.05, 0xf2f3ee, 0, 0.2, 0.32, 1.1); for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) S.box(0.04, 0.42, 0.04, 0xe4e6df, a, 0.26, b, 0.25); },
    bin: (S) => { S.cyl(0.3, 0.25, 0.85, 0x2f7d4f, 0, 0.12, 0, Math.PI / 2, 0, 0, 10); S.cyl(0.32, 0.32, 0.06, 0x24603d, 0, 0.12, 0.44, Math.PI / 2, 0, 0, 10); },
    plank: (S) => { S.box(1.7, 0.05, 0.2, 0xa9824f, 0, 0.03, 0); },
  };
  const F = list.map(([kind, x, z], i) => { const S = shapes(); MK[kind](S); const o = S.mesh(); o.position.set(x, 0, z); k.add(o); return { o, x, z, a: i * 1.7 }; });
  k.onFrame((dt, t) => { for (const f of F) { const x = f.x + Math.sin(t * 0.23 + f.a) * 0.55, z = f.z + Math.cos(t * 0.19 + f.a) * 0.45, d = w.depthAt(x, z); f.o.position.set(x, k.ground(x, z) + Math.max(0, d - 0.06) + Math.sin(t * 1.9 + f.a) * 0.025, z); f.o.rotation.set(Math.sin(t * 1.5 + f.a) * 0.09, f.a + t * 0.05, Math.sin(t * 1.2 + f.a * 2) * 0.1); } });
}
// אור על דמות בלי אור חי: אותם חומרים של הדמויות (player/npc/build.js, "אור מילוי"), עם מילוי חזק יותר — רק לדמות הזאת.
// אותו מפתח תוכנית ('npc-fill'), כך שאין קומפילציה חדשה
let LIT = null;
function litNpc(k, id) {
  if (!LIT) {
    const mk = (name, roughness, metalness, envMapIntensity) => { const m = filled(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, envMapIntensity }), FILL.npc); m.name = name; return m; };
    LIT = { 'npc-cloth': mk('npc-cloth', 0.86, 0, 0.45), 'npc-skin': mk('npc-skin', 0.62, 0, 0.4), 'npc-gloss': mk('npc-gloss', 0.32, 0.08, 0.9) };
  }
  try {
    const g = k.E.api('render').scene().getObjectByName('npc-' + id);
    if (g) g.traverse((o) => { if (!o.material) return; const f = (m) => LIT[m.name] || m; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); });
  } catch { /* */ }
}

// דמות מוארת של הבמה
const person = (k, id, at, o) => { const n = k.npc(id, at, o); litNpc(k, id); return n; };

// זרקור עבודה על חצובה, פונה אל to: עמוד, ראש זוהר, והילה על מה שהוא מאיר
function workLight(k, S, at, to, r = 9, y) {
  const g = k.ground(at.x, at.z), h = headingOf(to.x - at.x, to.z - at.z);
  for (const a of [0, 2.1, 4.2]) S.cyl(0.025, 0.03, 1.5, 0xe0b020, at.x + fx(a) * 0.32, g + 0.68, at.z + fz(a) * 0.32, -fz(a) * 0.42, 0, -fx(a) * -0.42, 5);
  S.cyl(0.03, 0.03, 1.5, 0x3a3d40, at.x, g + 1.9, at.z);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.14), mat('#fff6da', { r: 0.4, m: 0, e: 0xfff0c8, ei: 1.6 }));
  m.userData.own = [m.geometry]; m.position.set(at.x, g + 2.75, at.z); m.rotation.set(0, -h, 0); k.add(m);
  k.add(lightPool(k.E, to.x, to.z, r, y));
}

// טבעות ונתזים — שתי קריאות ציור לכל המים שבסביבה (חיבור: הצבע נמוג לשחור במקום שקיפות לכל מופע)
let FOAM = null, DROPM = null, RING = null, DROP = null;
export function createSplash(parent) {
  if (!FOAM) { FOAM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); FOAM.name = 'ch5-splash'; RING = new THREE.RingGeometry(0.8, 1, 18).rotateX(-Math.PI / 2); DROP = new THREE.OctahedronGeometry(0.03, 0); DROPM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }); DROPM.name = 'ch5-drops'; }
  const NR = 36, ND = 110;
  const rings = new THREE.InstancedMesh(RING, FOAM, NR), drops = new THREE.InstancedMesh(DROP, DROPM, ND);
  const R = Array.from({ length: NR }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, r: 1, a: 0.3 })), D = Array.from({ length: ND }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, k: 1 }));
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (const o of [rings, drops]) { o.frustumCulled = false; o.renderOrder = 4; o.count = 0; o.setColorAt(0, c.set(0)); parent.add(o); }
  let ri = 0, di = 0, seed = rand(5);
  const S = {
    dim: 1, // בלילה הטיפות כהות יותר (הבמה מעדכנת)
    ring(x, y, z, r = 0.6, a = 0.28, life = 0.9) { const q = R[ri = (ri + 1) % NR]; q.t = 0; q.life = life; q.x = x; q.y = y + 0.015; q.z = z; q.r = r; q.a = a; },
    burst(x, y, z, n, up = 2.2, out = 1.4, k = 1, h) {
      for (let i = 0; i < n; i++) { const q = D[di = (di + 1) % ND], a = h == null ? seed() * 6.28 : h + (seed() - 0.5) * 1.1, v = out * (0.4 + seed()); q.t = 0; q.life = 0.35 + seed() * 0.4; q.x = x; q.y = y; q.z = z; q.vx = fx(a) * v; q.vz = fz(a) * v; q.vy = up * (0.5 + seed() * 0.7); q.k = k * (0.6 + seed()); }
    },
    tick(dt) { for (const q of R) q.t += dt; for (const q of D) if (q.t < q.life) { q.t += dt; q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } },
    frame() {
      let n = 0;
      for (const q of R) { const u = q.t / q.life; if (u >= 1) continue; const k = q.r * (0.2 + 0.8 * Math.sqrt(u)); m.makeScale(k, 1, k).setPosition(q.x, q.y, q.z); rings.setMatrixAt(n, m); rings.setColorAt(n++, c.setScalar(q.a * (1 - u))); }
      rings.count = n; rings.visible = n > 0; if (n) { rings.instanceMatrix.needsUpdate = true; rings.instanceColor.needsUpdate = true; }
      n = 0;
      for (const q of D) { const u = q.t / q.life; if (u >= 1) continue; m.makeScale(q.k, q.k * 1.5, q.k).setPosition(q.x, q.y, q.z); drops.setMatrixAt(n, m); drops.setColorAt(n++, c.setRGB(0.34, 0.41, 0.43).multiplyScalar(S.dim)); }
      drops.count = n; drops.visible = n > 0; if (n) { drops.instanceMatrix.needsUpdate = true; drops.instanceColor.needsUpdate = true; }
    },
    dispose() { rings.dispose(); drops.dispose(); rings.removeFromParent(); drops.removeFromParent(); },
  };
  return S;
}

// השחקן במים: הרכב מאט ומתיז, הולך הרגל מאט ומשאיר טבעות. floods() → רשימה; o.free — רק נתזים, בלי האטה (שלוליות); o.onDeep(d) — נכנסו לעומק שהמנוע לא אוהב
const DEEP = 0.45;
export function waterDrag(E, floods, S, o = {}) {
  let acc = 0, was = 0, deepT = 0;
  const P = E.api('player'), V = E.api('vehicles');
  return {
    depth: 0,
    tick(dt) {
      const p = E.pos();
      let d = 0;
      for (const f of floods()) d = Math.max(d, f.depthAt(p.x, p.z));
      this.depth = d;
      if (P.setPace && !o.free) { const k = !p.vid && d > 0.06 ? 0.55 : 1; if (k !== was) { was = k; P.setPace(k); } } // (player: עוד לא קיים — ראו הדוח)
      deepT = Math.max(0, deepT - dt);
      if (d < 0.05) return;
      const y = groundY(E, p.x, p.z) + d;
      acc += dt;
      if (p.vid) {
        const v = V.get(p.vid);
        if (!v) return;
        const sp = v.speed || 0, a = Math.abs(sp), lim = d > DEEP ? 1.7 : 15 - 8 * clamp((d - 0.08) / 0.24, 0, 1);
        if (a > lim && !o.free) { const k = clamp((a - lim) / 4, 0.12, 0.8); V.setControls(p.vid, { throttle: sp < 0 ? k : 0, brake: sp < 0 ? 0 : k, steer: E.axis ? E.axis('x') : 0, keys: 1 }); }
        if (d > DEEP && !deepT && o.onDeep) { deepT = 6; o.onDeep(d); }
        if (a > 1.2 && acc > 0.05) {
          acc = 0;
          const sd = (V.spec(v.type) || { w: 1.9, len: 4.6 }), h = v.heading, k = clamp(a / 9, 0.3, 1);
          for (const q of [-1, 1]) {
            const x = v.x + Math.cos(h) * q * sd.w * 0.5 + fx(h) * sd.len * 0.3 * Math.sign(sp), z = v.z + Math.sin(h) * q * sd.w * 0.5 + fz(h) * sd.len * 0.3 * Math.sign(sp);
            S.burst(x, y, z, 4, 1.2 + 2.2 * k, 1 + 2.4 * k, 0.9 + k, h + q * 1.35);
          }
          S.ring(v.x - fx(h) * sd.len * 0.45, y, v.z - fz(h) * sd.len * 0.45, 1.3 + k, 0.2 * k + 0.08, 1.1);
        }
      } else if (p.speed > 0.3 ? acc > 0.28 : acc > 0.9) { acc = 0; S.ring(p.x, y, p.z, 0.55 + p.speed * 0.12, 0.3); if (p.speed > 0.8) S.burst(p.x, y, p.z, 3, 1.1, 0.7, 0.6); }
    },
    dispose() { if (P.setPace && !o.free) P.setPace(1); },
  };
}

// הבזק ברק עכשיו (render.strike, מכונה 50). far — רק הארה בעננים
const strike = (E, far) => { try { const R = E.api('render'); if (R.strike) R.strike(!far); } catch { /* */ } };
// בנייה בחלקים: פעולה אחת כל שני צעדים, כדי שההתקרבות לא תתקע פריים. done — כשהכול עומד
function spread(k, steps, done) {
  let i = 0, n = 0;
  k.onTick(() => { if (i >= steps.length || n++ % 2) return; steps[i++](); if (i === steps.length && done) done(); });
}

// המים של במה אחת: k.water(...) — משטחים + נתזים + האטה, והכול נמחק בסוף
function water(k, o = {}) {
  const list = [], S = createSplash(k.group()), drag = waterDrag(k.E, () => list, S, o);
  const rnd = rand(9), goal = new Map();
  k.onTick((dt) => {
    for (const [f, g] of goal) { const d = g.to - f.level; if (Math.abs(d) < 0.005) { f.set(g.to); goal.delete(f); } else f.set(f.level + Math.sign(d) * Math.min(Math.abs(d), g.v * dt)); }
    drag.tick(dt); S.tick(dt);
    // טיפות גשם על המים, רק ליד השחקן
    const p = k.pos();
    for (let i = 0; i < 1; i++) { if (rnd() > 0.35) break; const x = p.x + (rnd() - 0.5) * 26, z = p.z + (rnd() - 0.5) * 26; for (const f of list) { const d = f.depthAt(x, z); if (d > 0.04) { S.ring(x, k.ground(x, z) + d, z, 0.16 + rnd() * 0.16, 0.22, 0.5); break; } } }
  });
  let dry = 0;
  const guest = new Set(); // מים של במה קודמת שעוד עומדים כאן: היא מציירת ומוחקת אותם, אנחנו רק נוסעים בהם
  k.onFrame((dt, t) => { const p = k.pos(); for (const f of list) if (!guest.has(f)) f.tick(t, Math.hypot(f.cx - p.x, f.cz - p.z) < 110); S.dim = 1 - 0.55 * darkness(k.E); S.frame(); });
  k.onDispose(() => drag.dispose());
  k.onGone(() => { S.dispose(); for (const f of list) if (!guest.has(f)) f.dispose(); });
  return {
    S, list, get depth() { return drag.depth; },
    adopt(f) { list.push(f); guest.add(f); return f; },
    // אחרי שהבמה נגמרה: המים עומדים עוד רגע, ואז יורדים לאט אל הניקוז (0.9 ס"מ בשנייה). מי שנשאר לראות — רואה
    drain(dt, t1) { S.tick(dt); if (t1 < 20 || (dry += dt * 0.009) < 0.005) return; for (const f of list) if (!guest.has(f) && f.level > 0) f.set(Math.max(0, f.level - dry)); dry = 0; },
    flood(q) { const f = createFlood(k.E, q); list.push(f); k.add(f.mesh); return f; },
    // המפלס עולה/יורד אל to תוך sec שניות
    rise(f, to, sec = 4) { goal.set(f, { to, v: Math.max(0.01, Math.abs(to - f.level) / sec) }); },
    depthAt(x, z) { let d = 0; for (const f of list) d = Math.max(d, f.depthAt(x, z)); return d; },
  };
}

// ---------- מראות (גברים בלבד) ----------
const FIREMAN = { ...LOOKS.worker, outfit: { top: 'vest', shirt: '#c9a227', main: '#1f2a44', trousers: '#1f2a44', trim: '#f4f4d0' }, accessories: ['kippah', 'radio'] };
const TRADER1 = { ...LOOKS.driver, outfit: { top: 'shirt', shirt: '#e7e2d2', main: '#5b4630', trousers: '#3a3733' } };
const DOCTOR = { ...LOOKS.man, age: 48, glasses: { style: 'round', color: '#2a2622' }, outfit: { top: 'suit', shirt: '#dfe9f2', main: '#f3f4f2', trousers: '#39424f' }, accessories: ['kippah', 'watch'] };
const DRIVER2 = { ...LOOKS.youth, age: 27, beard: { style: 'short', color: '#3a2a1c' }, outfit: { top: 'shirt', shirt: '#b8c6d6', main: '#2c3446', trousers: '#2c3446' } };
const TRADER2 = { ...LOOKS.man, build: { width: 1.12, belly: 0.5 }, outfit: { top: 'overalls', shirt: '#d9d4c6', main: '#3f6b4a', trousers: '#3f6b4a' } };

// ---------- m21.s2: שקי החול והקיר בשוק ----------
// הקיר נבנה לרוחב סמטת הנחושת, בין שני הבתים (A—B); דרומה ממנו הסמטה יורדת אל הנהר, ומשם המים עולים
const WALL = { a: [1322.4, 1885.6], b: [1341.7, 1881.8] }, LANE = { x: 1332, z: 1880 };
const VEG = [0xc8402e, 0xe08a2a, 0x5f9a3c, 0xd9b53a, 0x7c3f6e, 0x86a84a];
const merged = (g) => { const m = mergeGeometries(g, false); for (const x of g) x.dispose(); return m; };
function crateGeo() {
  const g = [], w = 0.6, h = 0.3, d = 0.42, t = 0.03;
  const b = (x, y, z, X, Y, Z) => g.push(new THREE.BoxGeometry(x, y, z).translate(X, Y, Z));
  for (const s of [-1, 1]) for (const y of [0.07, 0.2]) { b(w, 0.09, t, 0, y, (s * d) / 2); b(t, 0.09, d, (s * w) / 2, y, 0); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b(0.05, h, 0.05, (x * (w - 0.06)) / 2, h / 2, (z * (d - 0.06)) / 2);
  b(w - 0.04, 0.14, d - 0.04, 0, 0.09, 0);
  return merged(g);
}
function vegGeo() {
  const g = [], r = rand(3);
  for (let i = 0; i < 8; i++) g.push(new THREE.IcosahedronGeometry(0.085, 0).translate(((i % 4) - 1.5) * 0.13 + (r() - 0.5) * 0.03, 0.2 + r() * 0.04, i < 4 ? -0.09 : 0.09));
  return merged(g);
}
let CRATEM = null;
function buildWall(k) {
  if (!CRATEM) CRATEM = [filled(new THREE.MeshStandardMaterial({ color: '#9a7347', roughness: 0.9, metalness: 0 }), FILL.crate), filled(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, metalness: 0 }), FILL.crate)];
  const A = WALL.a, B = WALL.b, len = Math.hypot(B[0] - A[0], B[1] - A[1]), along = headingOf(B[0] - A[0], B[1] - A[1]);
  const cols = Math.floor(len / 0.63), rows = 4, extra = 4, max = cols * rows + extra;
  const g1 = crateGeo(), g2 = vegGeo();
  const wood = new THREE.InstancedMesh(g1, CRATEM[0], max), veg = new THREE.InstancedMesh(g2, CRATEM[1], max);
  wood.userData.own = [g1, wood]; veg.userData.own = [g2, veg];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), c = new THREE.Color(), r = rand(21);
  const bump = [];
  for (let i = 0; i < max; i++) { veg.setColorAt(i, c.set(VEG[Math.floor(r() * VEG.length)])); wood.setColorAt(i, c.setScalar(0.8 + r() * 0.35)); bump.push([(r() - 0.5) * 0.05, (r() - 0.5) * 0.09]); }
  const setAt = (i, x, y, z, ry, rx, on) => { m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx || 0, ry, 0)), on ? one : zero); wood.setMatrixAt(i, m); veg.setMatrixAt(i, m); wood.instanceMatrix.needsUpdate = veg.instanceMatrix.needsUpdate = true; };
  for (let i = 0; i < max; i++) setAt(i, A[0], -50, A[1], 0, 0, false);
  for (const o of [wood, veg]) { o.frustumCulled = false; o.castShadow = o === wood; k.add(o); }
  const dry = { x: Math.sin(along - Math.PI / 2), z: -Math.cos(along - Math.PI / 2) }; // הצד היבש — צפונה (שמאלה מ-A אל B)
  const W = {
    cols, rows, dry, shown: 0, want: 0, extra0: cols * rows, t: 0, drops: [],
    // מקום לאורך הקיר: u ב-0..1, off — כמה מטרים אל הצד היבש; h — פונה אל הקיר
    at(u, off = 0) { return { x: A[0] + (B[0] - A[0]) * u + dry.x * off, z: A[1] + (B[1] - A[1]) * u + dry.z * off, h: headingOf(-dry.x, -dry.z) }; },
    crate(i, dy = 0, off = 0, spin = 0) {
      const row = Math.floor(i / cols), a = W.at(clamp(((i % cols) + 0.5 + (row % 2) * 0.35) / (cols + 0.4), 0, 1), off + bump[i][0]);
      setAt(i, a.x, groundY(k.E, a.x, a.z) + row * 0.3 + dy, a.z, Math.PI / 2 - along + bump[i][1], spin, true);
    },
    hide(i) { setAt(i, 0, -50, 0, 0, 0, false); },
    free: setAt,
    setRows(n, now) { W.want = Math.min(cols * rows, Math.round(n * cols)); if (now) while (W.shown < W.want) W.crate(W.shown++); },
    // הארגזים מונחים אחד אחרי השני, כל אחד נופל קצת למקום
    tick(dt) {
      W.t -= dt;
      if (W.shown < W.want && W.t <= 0) { W.t = 0.09; W.drops.push({ i: W.shown++, y: 0.5 }); }
      for (let j = W.drops.length - 1; j >= 0; j--) { const d = W.drops[j]; d.y = Math.max(0, d.y - dt * 2.6); W.crate(d.i, d.y); if (d.y <= 0) W.drops.splice(j, 1); }
    },
  };
  return W;
}
// יריעה קשתית (מקומי: קדימה = ‎-z), בחומר של המים: מהרווח בין הארגזים אל הרצפה, ומתרחבת
function jetMesh() {
  const n = 9, pos = [], uv = [], nor = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, z = -u * 2.7, y = 0.72 - 0.68 * u * u, w = 0.42 + u * 0.75;
    for (const q of [-1, -0.4, 0.4, 1]) { pos.push(q * w, y + (Math.abs(q) < 1 ? 0.1 * (1 - u) + 0.05 : -0.03), z); uv.push(q * 0.12 + 0.5, Math.abs(q) === 1 || i === n ? 0.1 : 0.45); nor.push(q * 0.4, 0.8, -0.45); }
    if (i < n) for (let j = 0; j < 3; j++) { const a = i * 4 + j; idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const o = new THREE.Mesh(g, waterMat());
  o.userData.own = [g]; o.renderOrder = 4;
  return o;
}
function buildStalls(k) {
  const S = shapes(), spots = [{ x: 1339.6, z: 1873.2, h: -1.42 }, { x: 1338.9, z: 1877.6, h: -1.42 }, { x: 1316.2, z: 1878.6, h: 0.42 }, { x: 1311.6, z: 1876.4, h: 0.42 }];
  const r = rand(12), cl = [0xb8352c, 0x2f6f9f, 0x3f7f45, 0xc98a1f];
  spots.forEach((s, i) => {
    const y = k.ground(s.x, s.z), c = Math.cos(s.h), n = Math.sin(s.h);
    const at = (lx, ly, lz) => [s.x + c * lx - n * lz, y + ly, s.z + n * lx + c * lz];
    const bx = (w, h, d, col, lx, ly, lz, rx = 0) => S.box(w, h, d, col, ...at(lx, ly, lz), rx, -s.h, 0);
    bx(2.6, 0.08, 1.1, 0x7a5a38, 0, 0.78, 0); bx(2.5, 0.7, 0.05, 0x5f4429, 0, 0.4, -0.5);
    for (const px of [-1.25, 1.25]) for (const pz of [-0.55, 0.55]) bx(0.07, 2.25, 0.07, 0x4c3824, px, 1.12, pz);
    for (let j = 0; j < 6; j++) bx(0.46, 0.05, 1.7, j % 2 ? 0xf0ead8 : cl[i % 4], -1.15 + j * 0.46, 2.27, -0.1);
    for (let j = 0; j < 12; j++) S.blob(0.11, VEG[(j + i) % VEG.length], ...at(-1.05 + (j % 6) * 0.42 + r() * 0.06, 0.92, j < 6 ? -0.25 : 0.2), r() * 6);
    bx(0.12, 0.16, 0.12, 0xffe7a8, 0.6, 2.02, -0.3);
  });
  // עגלת ארגזים — משם הסוחרים לוקחים
  const g = { x: 1326.5, z: 1866.5 }, y = k.ground(g.x, g.z);
  S.box(2.0, 0.12, 1.1, 0x6b5034, g.x, y + 0.52, g.z);
  for (const q of [-0.65, 0.65]) S.cyl(0.26, 0.26, 0.08, 0x2a2624, g.x + q, y + 0.26, g.z + 0.6, Math.PI / 2, 0, 0, 10);
  for (let i = 0; i < 7; i++) S.box(0.58, 0.28, 0.4, i % 2 ? 0x9a7347 : 0x8a6338, g.x - 0.6 + (i % 3) * 0.6, y + 0.72 + Math.floor(i / 3) * 0.29, g.z, 0, r() * 0.2);
  k.add(S.mesh());
  return { cart: g };
}

function stageSacks(k) {
  const { st, s, E, N } = k, P = st.rp, U = 0.52; // U — איפה הפרצה לאורך הקיר
  const LEVELS = [0.14, 0.32, 0.5, 0.68];
  // הכבאי, הסוחרים ויוני מדברים בזמן שסוחבים (s.talk) — לא רק הודעות על המסך
  const talk = s.talk || {}, once = new Set(), line = (id) => { if (once.has(id) || !talk[id]) return; if (k.busy()) return; once.add(id); k.say(talk[id], 'scene'); };
  let sta = null, mk = null, building = false, placed = 0, ph = '', t = 0, hold = null, waved = false, let1 = false, say1 = '';
  // --- התחנה: ערימת שקים וכבאי ---
  function station() {
    const f = P.list[0].group.position, l = P.list[P.list.length - 1].group.position, S = shapes(), r = rand(4);
    const rd = E.place(s.pickup, 'road'), h = headingOf(f.x - rd.x, f.z - rd.z), c = { x: (f.x + l.x) / 2 + fx(h) * 1.25, z: (f.z + l.z) / 2 + fz(h) * 1.25 }, y = k.ground(c.x, c.z);
    S.box(2.6, 0.12, 1.2, 0x7d6243, c.x, y + 0.06, c.z, 0, -h);
    [[6, 0], [6, 0], [5, 1], [4, 1], [3, 2], [2, 2]].forEach(([n, row], q) => {
      for (let j = 0; j < n; j++) { const lx = (j - (n - 1) / 2) * 0.42, lz = q % 2 ? 0.24 : -0.24; S.ball(0.24, r() < 0.5 ? 0xb39b6b : 0xa58e60, c.x + Math.cos(h) * lx + fx(h) * lz, y + 0.22 + row * 0.19, c.z + Math.sin(h) * lx + fz(h) * lz, 0.46); }
    });
    k.add(S.mesh());
    const at = { x: c.x + Math.cos(h) * 1.9 - fx(h) * 0.7, z: c.z + Math.sin(h) * 1.9 - fz(h) * 0.7, h: wrap(h + Math.PI) };
    person(k, 'm21_fire', at, { look: FIREMAN });
    return {};
  }
  function fireman(p) {
    const g = k.get('m21_fire');
    if (!g || dist(p, g) > 40) return;
    k.look('m21_fire', p);
    const left = P.list.some((q) => q.state === 'shop');
    if (left && dist(p, g) < 9 && !p.vid) line('take');
    if (left && P.list.filter((q) => q.state === 'shop').length === 1 && once.has('take')) line('last');
    if (left && !sta.pt) { sta.pt = true; N.point('m21_fire', true); k.after(2.6, () => N.point('m21_fire', false)); }
    if (!left && !sta.bye) { sta.bye = true; N.wave('m21_fire', true); k.after(4, () => N.wave('m21_fire', false)); }
  }
  // --- השוק ---
  function market() {
    const len = Math.hypot(WALL.b[0] - WALL.a[0], WALL.b[1] - WALL.a[1]), o = {};
    building = true; k.unlinger('m21.market');
    spread(k, [
      () => { o.w = water(k); },
      () => { o.wall = buildWall(k); o.wall.setRows(1.4, true); },
      () => { o.cart = buildStalls(k).cart; },
      () => { o.C = k.crowd(24); },
      () => { const S = shapes(); workLight(k, S, o.wall.at(U - 0.15, 4.6), o.wall.at(U - 0.04, 2.6), 4.6); workLight(k, S, o.wall.at(U + 0.24, 4.4), o.wall.at(U + 0.18, 2.5), 4.4); k.add(S.mesh()); },
      () => { const D = o.wall.dry, mid = o.wall.at(0.5, -0.12); o.main = o.w.flood({ path: [[mid.x, mid.z], [mid.x - D.x * 9 + 1.5, mid.z - D.z * 9], [1347, 1909], [1350, 1926]], w: len + 5, flat: true, flush: true, ramp: 6, rampW: 2, level: LEVELS[0] }); },
      () => { const mid = o.wall.at(0.5, 0.18); o.spill = o.w.flood({ path: [[mid.x, mid.z], [1328.5, 1874], [1320, 1862.5]], w: 15, flush: true, ramp: 9, rampW: 4, level: 0 }); },
      // יוני ושני סוחרים (דמויות)
      () => reflections(k, o.w, LANE),
      () => floaters(k, o.w, [['crate', 1336, 1890], ['crate', 1332.5, 1887.6], ['chair', 1341, 1893]]),
      () => person(k, 'yoni', o.wall.at(U + 0.13, 1.25)),
      () => person(k, 'm21_t1', o.wall.at(U - 0.16, 1.1), { look: TRADER1 }),
      () => person(k, 'm21_t2', o.wall.at(0.86, 1.1), { look: TRADER2 }),
    ], () => {
      const { wall, C, cart } = o;
      // ועוד שלושה שמביאים ארגזים מהעגלה (קהל)
      o.haul = [0.2, 0.42, 0.72].map((u, i) => {
        const at = { x: cart.x - 1 + i, z: cart.z + 1.15 }, q = { a: C.add({ ...at, kind: i === 1 ? 'bochur' : 'man' }), u, full: true, stop: false };
        const go = () => C.walk(q.a, [q.full ? wall.at(q.u, 0.95) : at], { speed: 1.5 + i * 0.12, onEnd: () => { if (q.stop) return; q.full = !q.full; q.u = 0.1 + ((q.u * 7.3 + 0.21) % 0.8); go(); } });
        k.after(i * 1.4, () => { if (!q.stop) go(); });
        return q;
      });
      k.onTick((dt) => {
        wall.tick(dt);
        o.haul.forEach((q, i) => { const a = q.a; if (q.full && a.path && !q.stop) wall.free(wall.extra0 + i, a.x + fx(a.h) * 0.38, a.y + 0.86, a.z + fz(a.h) * 0.38, -a.h, 0, true); else wall.hide(wall.extra0 + i); });
      });
      k.every(1.5, () => { try { E.api('traffic').clearArea(LANE.x, LANE.z, 22); } catch { /* */ } }); // אין תנועה בסמטה בזמן הזה
      k.every(3.4, () => { if (!ph) for (const id of ['m21_t1', 'm21_t2']) N.gesture(id, 'brace', 1.6); });
      st.spots = [0, 1, 2].map((i) => { const q = wall.at(U + (i - 1) * 0.055, 0.62); return { x: q.x, z: q.z, h: wrap(q.h + Math.PI) }; });
      mk = o;
      // אחרי שהקיר ניצח הכול נשאר: הקיר, הסוחרים והמים (שיורדים לאט). נעלם רק כשיוסף כבר רחוק
      let ct = 0, calm = false;
      k.linger('m21.market', LANE, 200, { tick: (dt, t1) => {
        o.w.drain(dt, t1);
        if ((ct += dt) > 1.5) { ct = 0; try { E.api('traffic').clearArea(LANE.x, LANE.z, 22); } catch { /* */ } }
        if (t1 > 7 && !calm) { calm = true; C.cheer = 0; for (const id of ['yoni', 'm21_t1', 'm21_t2']) if (N.get(id)) N.wave(id, false); }
      } });
    });
  }
  function breach() {
    // שלושה ארגזים ליד הפרצה עפים אל הצד היבש, והמים פורצים
    const W = mk.wall, col = Math.round(U * W.cols), at = W.at(U, 0), S = mk.w.S, y0 = k.ground(at.x, at.z), hd = headingOf(W.dry.x, W.dry.z);
    const br = [2 * W.cols + col, 2 * W.cols + col - 1, 3 * W.cols + col].map((i, j) => ({ i, off: 0, y: 0, v: 3.1 - j * 0.5, vy: 1.6 + j * 0.3, sp: 0 }));
    let open = true, shut = 0;
    const jet = jetMesh(); jet.position.set(at.x, y0, at.z); jet.rotation.y = -hd; k.add(jet);
    k.onTick((dt) => {
      if (!open) return;
      const p = 1 - shut;
      jet.scale.set(0.35 + 0.65 * p, 0.6 + 0.4 * p + Math.sin(t * 23) * 0.03, 0.25 + 0.75 * p + Math.sin(t * 17) * 0.05); jet.visible = p > 0.06;
      for (const b of br) {
        if (!shut) {
          const floor = -0.3 * Math.floor(b.i / W.cols);
          if (b.y > floor || b.off === 0) { b.off += b.v * dt; b.vy -= 7 * dt; b.y = Math.max(floor, b.y + b.vy * dt); b.sp += dt * 5; } else b.sp = Math.round(b.sp / (Math.PI / 2)) * (Math.PI / 2);
          W.crate(b.i, b.y, b.off, b.sp);
        } else { const e = smooth(shut * 1.15); W.crate(b.i, b.y * (1 - e) + Math.sin(e * Math.PI) * 0.35, b.off * (1 - e), b.sp * (1 - e)); }
      }
      if (p > 0.04) for (let i = 0; i < 2; i++) S.burst(at.x + W.dry.x * 1.6, y0 + 0.15, at.z + W.dry.z * 1.6, 1, 0.9 * p, 4 * p, 1 + 0.4 * p, hd);
      if (Math.random() < 0.12 * p) S.ring(at.x + W.dry.x * (1.2 + Math.random()), y0 + 0.12, at.z + W.dry.z * (1.2 + Math.random()), 0.9, 0.3);
    });
    mk.w.rise(mk.main, 0.8, 3); mk.w.rise(mk.spill, 0.16, 7);
    strike(E); k.sound('crash'); k.cinema(true); k.after(2.4, () => { if (!hold || !hold.on) k.cinema(false); });
    E.flash('הקיר נפרץ!', 1800, 'warn');
    N.gesture('yoni', 'brace', 2);
    mk.stand = W.at(U, 1.05);
    hold = k.holdF({ at: mk.stand, r: 2.6, sec: 4, pose: 'pull', label: 'החזק את הקיר', onProgress: (q) => { if (!shut) { if (k.P.guide) k.P.guide({ x: mk.stand.x, z: mk.stand.z, heading: mk.stand.h }); k.cinema(true); face(0.12, -2.7, 1.95, 6, true); } shut = q; }, onDone: () => { open = false; jet.visible = false; for (const b of br) W.crate(b.i); saved(); } });
    // מהצד של המים אל הפנים: המים פורצים בין הארגזים
    face(0.2, -3.6, 2.5, 2.4);
    // כולם רצים אל הפרצה
    k.after(0.8, () => { k.walk('yoni', [W.at(U + 0.07, 0.75)], { h: mk.stand.h }); k.walk('m21_t1', [W.at(U - 0.07, 0.75)], { h: mk.stand.h }); });
    mk.haul.forEach((q, i) => { q.stop = true; mk.C.walk(q.a, [W.at(U + [-0.13, 0.19, 0.25][i], 1.3)], { speed: 3.4, onEnd: (a) => { a.face = at; } }); });
    ph = st.phase = 'breach'; st.req = { foot: true };
    k.dirty();
  }
  // מצלמה מעל המים, פונה צפונה אל הפנים שמאחורי הקיר
  function face(du, off, up, sec, hold1) { const W = mk.wall, c = W.at(U + du, off), l = W.at(U, 0.7), y = k.ground(l.x, l.z); k.cam({ x: c.x, y: y + up, z: c.z, lx: l.x, ly: y + 0.95, lz: l.z, fov: 50, sec, hold: hold1 }); }
  function saved() {
    ph = st.phase = 'cheer'; t = 0; st.req = null;
    mk.w.rise(mk.spill, 0.03, 5); mk.w.rise(mk.main, 0.7, 4);
    mk.C.cheer = 1; k.sound('cheer'); k.cinema(true);
    k.after(1.2, () => { if (talk.won) k.say(talk.won, 'scene'); });
    for (const id of ['yoni', 'm21_t1', 'm21_t2']) N.wave(id, true);
    const a = mk.wall.at(U + 0.12, -2.9), b = mk.wall.at(U - 0.1, -4.6), l = mk.wall.at(U, 1), y = k.ground(l.x, l.z);
    k.dolly({ x: a.x, y: y + 2, z: a.z, lx: l.x, ly: y + 1.05, lz: l.z, fov: 50 }, { x: b.x, y: y + 2.7, z: b.z, lx: l.x, ly: y + 1.1, lz: l.z, fov: 54 }, 4);
    k.dirty();
  }
  return {
    // הרכב עוצר בפתח הסמטה, ליד הקיר
    enter() {
      k.needCar(E.place(s.pickup, 'road'), 'הכבאי: "קח את הטנדר של התחנה. לא סוחבים שקים ברגל."', () => (st.phase === 'pick' || st.phase === 'load'));
      k.makeWay('הנהג ראה את השקים, ופינה לך דרך', () => st.phase === 'drop' && dist(k.pos(), LANE) > 45);
      st.drop = { ...(st.drop || {}), x: 1327.5, z: 1872.5, poi: undefined };
      // תחנת כיבוי אמיתית (מכונה 62): השקים ליד הדלת שלה
      const D = roomDoor(E, 'fire', 'main') || roomDoor(E, 'fire', 'bay');
      if (D && st.phase === 'go' && st.pick && dist(D, st.pick) < 40) P.list.forEach((q, i) => { if (q.state !== 'shop') return; const a = rel2(D, 3.2 + i * 0.75, 2.4); q.group.position.set(a.x, k.ground(a.x, a.z), a.z); });
    },
    tick(dt) {
      t += dt;
      const p = k.pos();
      if (!sta && P.list.some((q) => q.state === 'shop') && dist(p, P.list[0].group.position) < 170) sta = station();
      if (sta) fireman(p);
      if (!building && dist(p, LANE) < 170) market();
      if (!mk) return undefined;
      if (!waved && dist(p, LANE) < 45) { waved = true; N.wave('yoni', true); k.after(3, () => N.wave('yoni', false)); }
      if (P.placed !== placed) { placed = P.placed; mk.wall.setRows(1.4 + placed * 0.87); mk.w.rise(mk.main, LEVELS[Math.min(3, placed)], 5); if (placed < 3) { k.note(placed === 1 ? 'השק תופס — הסוחרים מוסיפים שורה' : 'עוד שורה! נשאר שק אחד'); say1 = 'sack' + placed; } }
      if (say1 && !ph) { line(say1); if (once.has(say1)) say1 = ''; }
      if (!say1 && !ph && !p.vid && dist(p, LANE) < 40) line('here');
      if (ph === 'breach' && hold && !hold.on && !hold.done && hold.k > 0 && !let1) { let1 = true; k.cam(null); k.cinema(false); } else if (hold && hold.on) let1 = false;
      if (ph === 'wait' && t > 1.6) breach();
      return undefined;
    },
    finish() {
      if (!mk) return !building;
      if (!ph) { ph = st.phase = 'wait'; t = 0; st.req = null; return false; }
      if (ph === 'cheer' && t > 4.6 && (!k.busy() || t > 11)) { k.cam(null); k.cinema(false); return true; }
      return false;
    },
    interact: () => (ph === 'breach' && hold ? hold.press() : false),
    // בנסיעה לתחנה הסמן על הכביש ולא על השקים שליד הקיר: כך לא חונים צמוד לקיר וחוסמים את הדרך אליהם
    target: () => (st.phase === 'go' && st.pick ? { x: st.pick.x, z: st.pick.z, radius: 11, label: 'תחנת הכיבוי' } : ph === 'breach' ? (hold.near() ? null : { x: mk.stand.x, z: mk.stand.z, radius: 1.6, label: 'הפרצה בקיר' }) : ph ? null : undefined),
    objective: (b) => (ph === 'breach' ? hold.objective() || 'רוץ אל הפרצה בקיר!' : ph === 'cheer' ? 'הקיר מחזיק!' : ph === 'wait' ? 'הקיר רועד…' : b),
    timeLeft: () => (ph ? null : undefined),
  };
}


// ---------- בית החולים: כניסת המיון, החלונות, והמסירה ----------
// הקיר הצפוני: z=1275, מ-x=2585 עד 2695, 8 קומות. הדלת מול סוף רחוב המנגו (שם עוצר האמבולנס)
const HOSP = { x: 2672, z: 1275, stop: { x: 2672.5, z: 1251 } };

// החדרים האמיתיים (מכונה 62, docs/v2/rooms_kit.md — city.rooms()): כשהמבנה יתחבר, הדלת שלו מחליפה את הכניסה שכאן. אין — הכול כמו עכשיו
function rooms(E) { try { const C = E.api('city'), R = C && typeof C.rooms === 'function' ? C.rooms() : null; return R && typeof R.door === 'function' ? R : null; } catch { return null; } }
// הדלת: נקודה על הקיר, h — החוצה מהבניין
function roomDoor(E, id, door) {
  try {
    const R = rooms(E), d = R && R.door(id, door);
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return null;
    let h = Number.isFinite(d.nx) && Number.isFinite(d.nz) ? headingOf(d.nx, d.nz) : d.heading || 0;
    // "לפני הדלת": הבניין בצד שבו יש קיר
    const C = E.api('city'), wall = (a) => [2, 3, 4].some((q) => (C.collidersNear(d.x + fx(a) * q, d.z + fz(a) * q, 0.3) || []).length > 0);
    if (wall(h) && !wall(h + Math.PI)) h += Math.PI;
    h = wrap(h);
    return { x: d.x - fx(h) * 2, z: d.z - fz(h) * 2, h, real: true };
  } catch { return null; }
}
// כשנכנסים למבנה בהליכה: fn(R). מחזיר פונקציית ביטול (תמיד)
function onRoom(E, id, fn) {
  try { const R = rooms(E), off = R && R.onEnter ? R.onEnter(id, (q) => { try { fn(q); } catch { /* */ } }) : null; return typeof off === 'function' ? off : () => {}; } catch { return () => {}; }
}
const erDoor = (E) => roomDoor(E, 'hospital', 'er') || { x: HOSP.x, z: HOSP.z, h: 0, real: false };

// הכניסה למיון. במערכת מקומית: x ימינה, z שלילי = החוצה. דלת אמיתית — בלי ציור משלנו
export function createER(E) {
  const D = erDoor(E), f0 = rel2(D, 0, 1.5), y = groundY(E, f0.x, f0.z), g = new THREE.Group(), doors = [];
  g.name = 'er-entrance'; g.position.set(D.x, y, D.z); g.rotation.y = -D.h;
  if (!D.real) {
    const S = shapes();
    S.box(8.4, 0.28, 4.4, 0xf2f1ec, 0, 3.35, -2.2); S.box(8.5, 0.3, 0.1, 0xc8312b, 0, 3.35, -4.42);
    for (const q of [-3.9, 3.9]) S.cyl(0.11, 0.11, 3.3, 0xd6d8da, q, 1.65, -4.1);
    S.box(4.4, 2.9, 0.12, 0x39424c, 0, 1.45, -0.06); S.box(7.6, 0.06, 0.12, 0xfff3cf, 0, 3.19, -1.4); S.box(7.6, 0.06, 0.12, 0xfff3cf, 0, 3.19, -3);
    S.box(4.6, 0.05, 3.6, 0x8b9094, 0, 0.03, -1.9);
    for (const q of [-2.9, 2.9]) { S.box(0.9, 0.45, 0.45, 0x6f7f6a, q, 0.22, -0.5); S.blob(0.36, 0x3f6b3c, q, 0.62, -0.5, q); }
    g.add(S.mesh());
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5).rotateY(Math.PI), mat('#cfe6ee', { r: 0.3, m: 0, e: 0xbfe0ea, ei: 0.75 })); back.position.set(0, 1.27, -0.13); back.userData.own = [back.geometry]; g.add(back);
    for (const q of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.24, 2.5, 0.05), mat('#7f98a6', { r: 0.2, m: 0.4 })); d.userData.own = [d.geometry]; d.position.set(q * 0.63, 1.27, -0.2); g.add(d); doors.push(d); }
    const sign = textSign(['מיון', 'כניסת אמבולנסים'], { w: 3.6, h: 1.1, magen: true }); sign.rotation.y = Math.PI; sign.position.set(0, 4.15, -4.3); g.add(sign);
  }
  let k = 0, want = 0;
  return {
    group: g, y, D,
    open(on) { want = on ? 1 : 0; },
    tick(dt) { if (k === want || !doors.length) return; k = clamp(k + Math.sign(want - k) * dt * 1.6, 0, 1); const e = ease(k); doors[0].position.x = -0.63 - e * 1.16; doors[1].position.x = 0.63 + e * 1.16; },
  };
}
function erOn(k) { const er = createER(k.E), p = rel2(er.D, 0, 3.2); k.add(er.group); k.add(lightPool(k.E, p.x, p.z, 8)); k.onTick((dt) => er.tick(dt)); return er; }

// החלונות: רצועה לכל קומה, צבע לכל קומה — חשוך או דלוק. קריאת ציור אחת
function hospitalLights(k) {
  const cv = document.createElement('canvas'), n = 34;
  cv.width = 1024; cv.height = 64;
  const g = cv.getContext('2d'), r = rand(31);
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 64);
  for (let i = 0; i < n; i++) { const x = (i * 1024) / n, w = 1024 / n; const v = 150 + r() * 105; g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.7})`; g.fillRect(x + 1.5, 3, w - 3, 58); if (r() < 0.35) { g.fillStyle = 'rgba(60,52,40,.55)'; g.fillRect(x + 1.5, 3, (w - 3) * (0.3 + r() * 0.4), 58); } }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  // הרצועות יושבות על החלונות של האגפים האמיתיים (city/hospital/building.js): [x מערבי, x מזרחי, כמה הקיר בולט, מאיזו קומה, עד איזו, מגדל?] — x מקומי מ-2585
  const yT = k.E.api('world').heightAt(2627, 1275) + 0.05, F = 8, geo = new THREE.BufferGeometry(), pos = [], uv = [], idx = [], at = [];
  const BANDS = [[9.4, 24, 0, 0, 8, 1], [24, 38, 1.8, 1, 8, 1], [24, 38, 0, 0, 1, 1], [38, 41.6, 0, 0, 8, 1], [57.4, 66, 0, 0, 3, 0], [67.2, 86.8, 1.1, 1, 3, 0], [88.2, 90, 0, 0, 3, 0], [90, 107, 0.7, 1, 3, 0], [90, 107, 0, 0, 1, 0], [107, 109.6, 0, 0, 3, 0]];
  for (const [x0, x1, d, f0, f1, tw] of BANDS) for (let f = f0; f < f1; f++) {
    const h = !f ? 4.4 : tw ? 3.8 : 4.4, base = tw ? yT + (f ? 4.4 + (f - 1) * 3.8 : 0) : 7.35 + f * 4.4, a = base + 0.27 * h, b = base + 0.86 * h, z = HOSP.z - d - 0.08, o = at.length * 4, u0 = x0 / 108 + f * 0.137, u1 = x1 / 108 + f * 0.137;
    pos.push(2585 + x1, a, z, 2585 + x0, a, z, 2585 + x0, b, z, 2585 + x1, b, z); uv.push(u1, 0, u0, 0, u0, 1, u1, 1); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); at.push(f);
  }
  const col = new Float32Array(at.length * 12);
  tex.wrapS = THREE.RepeatWrapping;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }), o = new THREE.Mesh(geo, m);
  o.userData.own = [geo, m, tex]; k.add(o);
  const set = (f, v) => { for (let q = 0; q < at.length; q++) if (at[q] === f) for (let i = 0; i < 4; i++) { const j = (q * 4 + i) * 3; col[j] = 0.006 + v * 1.7; col[j + 1] = 0.008 + v * 1.5; col[j + 2] = 0.012 + v * 1.12; } geo.attributes.color.needsUpdate = true; };
  for (let f = 0; f < F; f++) set(f, 0);
  return { set, F };
}

// ---------- m21.s3: עץ שנפל בדרך, והחלונות החשוכים ----------
const TREE = { x: 2330, z: 1573 };
export function fallenTree(E, at, o = {}) {
  // גזע לרוחב הנתיב, צמרת אל מרכז הכביש, שורשים על המדרכה. at.h — כיוון הגזע (מהשורש אל הצמרת)
  const S = shapes(), r = rand(o.seed || 8), L = o.len || 6.5, c = fx(at.h), n = fz(at.h), y = groundY(E, at.x, at.z);
  const p = (d, side = 0) => [at.x + c * d - n * side, at.z + n * d + c * side];
  S.cyl(0.2, 0.32, L, 0x5a4532, p(L / 2)[0], y + 0.34, p(L / 2)[1], 0, Math.PI / 2 - at.h, -Math.PI / 2, 8);
  for (let i = 0; i < 7; i++) { const q = p(-0.2 + r() * 0.3, (r() - 0.5) * 1.2); S.cyl(0.02, 0.09, 0.9, 0x4a3828, q[0], y + 0.3 + r() * 0.7, q[1], r() * 3, r() * 3, r() * 3, 5); }
  for (let i = 0; i < 5; i++) { const d = L * (0.55 + i * 0.09), q = p(d, (i % 2 ? 1 : -1) * 0.8); S.cyl(0.05, 0.1, 1.9, 0x5a4532, q[0], y + 0.6, q[1], (i % 2 ? 1 : -1) * 0.9, -at.h, 0.4, 5); }
  for (let i = 0; i < 15; i++) { const q = p(L * (0.62 + r() * 0.5), (r() - 0.5) * 3); S.blob(0.55 + r() * 0.65, [0x2f5a2c, 0x3b6a33, 0x28502a][i % 3], q[0], y + 0.5 + r() * 0.9, q[1], r() * 6); }
  for (let i = 0; i < 16; i++) { const q = p(L * (0.3 + r() * 1.1), (r() - 0.5) * 6); S.box(0.22, 0.02, 0.14, 0x4b7a3a, q[0], y + 0.05, q[1], 0, r() * 6); }
  return S.mesh();
}
// הדרך: path — מסלול ה-GPS (הקצר ביותר); items — [{ at: 0..1 לאורך המסלול, lines, kind } | { at, run(J) }]. השיחות שבדרך — ב-road.json
function journey(k, path, items) {
  const S = [0];
  for (let i = 1; i < path.length; i++) S.push(S[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = S[S.length - 1] || 1, todo = items.slice().sort((a, b) => a.at - b.at);
  const J = {
    L, f: 0,
    at(f) { const d = clamp(f, 0, 1) * L; let i = 1; while (i < path.length - 1 && S[i] < d) i++; const a = path[i - 1], b = path[i], l = S[i] - S[i - 1] || 1, t = (d - S[i - 1]) / l; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: headingOf(b[0] - a[0], b[1] - a[1]) }; },
  };
  let n = 0;
  k.onTick(() => {
    if (++n % 8 || !todo.length) return;
    const p = k.pos();
    let bd = 60 * 60, bs = null;
    for (let i = 1; i < path.length; i++) { const a = path[i - 1], dx = path[i][0] - a[0], dz = path[i][1] - a[1], t = clamp(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = (p.x - a[0] - dx * t) ** 2 + (p.z - a[1] - dz * t) ** 2; if (d < bd) { bd = d; bs = S[i - 1] + (S[i] - S[i - 1]) * t; } }
    // רחוק מהמסלול (בחר דרך אחרת) — ההתקדמות לפי המרחק שנשאר, כדי שהדיבור לא ייעצר
    if (bs == null) { const e = path[path.length - 1]; bs = L * clamp(1 - (Math.hypot(e[0] - p.x, e[1] - p.z) * 1.35) / L, 0, 1); }
    J.f = Math.max(J.f, bs / L);
    for (let i = 0; i < todo.length; i++) {
      const q = todo[i];
      if (q.at > J.f) break;
      if (q.lines && k.busy()) { if (J.f > q.at + 0.2) todo.splice(i--, 1); continue; }
      todo.splice(i--, 1);
      if (q.lines) k.say(q.lines, q.kind || 'call'); else q.run(J);
    }
  });
  return J;
}
const gpsPath = (k, a, b) => { const r = k.E.env().net.route(a, b, { cost: (e, L) => L }); return r && r.length > 1 ? r.map((q) => (Array.isArray(q) ? q : [q.x, q.z])) : [[a.x, a.z], [b.x, b.z]]; };
// ברק מכבה את הפנסים לכמה שניות (הצבע המשותף של שדה הפנסים, city/lamps.js), והם מהבהבים וחוזרים
function blackout(k, sec = 7) {
  let U = null, keep = null;
  try { U = k.E.api('city').lampUniforms(); keep = U.uLampCol.value.map((v) => v.clone()); } catch { U = null; }
  strike(k.E); k.sound('pop');
  const set = (q) => { if (U) U.uLampCol.value.forEach((v, i) => v.copy(keep[i]).multiplyScalar(q)); };
  k.onDispose(() => set(1));
  for (const [t, q] of [[0.12, 0.3], [0.2, 1], [0.34, 0], [sec, 0.5], [sec + 0.12, 0], [sec + 0.5, 0.7], [sec + 0.62, 0.15], [sec + 0.9, 1]]) k.after(t, () => set(q));
  return !!U && !!U.uNight && U.uNight.value > 0.2; // הפנסים כבר דולקים?
}
// סוחר רודף אחרי השמשייה שלו: היא מתגלגלת ברוח לרוחב הרחוב, 70 מ' לפני השחקן, והוא אחריה
function parasol(k, at) {
  const S = shapes(), g = new THREE.Group();
  S.cyl(0.04, 1.35, 0.55, 0xc8352c, 0, 0, 0, 0, 0, 0, 8); S.cyl(0.03, 0.93, 0.4, 0xf4efe0, 0, 0.1, 0, 0, 0.39, 0, 8); S.cyl(0.02, 0.5, 0.24, 0xc8352c, 0, 0.21, 0, 0, 0, 0, 8); S.cyl(0.03, 0.03, 1.9, 0xd9dcdf, 0, -0.7, 0);
  g.add(S.mesh()); k.add(g);
  const C = k.crowd(24), side = 9, m = C.add({ ...rel2(at, -side - 5, 1.5), kind: 'man', h: at.h + Math.PI / 2 });
  let t = 0;
  k.after(0.7, () => C.walk(m, [rel2(at, side - 0.6, 0.4)], { speed: 5, onEnd: () => { m.pose = m.base = 2; } }));
  k.onFrame((dt) => {
    t += dt;
    const u = Math.min(1, t / 4.3), r = -side + (2 * side + 0.4) * u, q = rel2(at, r, Math.sin(t * 1.3) * 0.8), y = k.ground(q.x, q.z), hop = u < 1 ? Math.abs(Math.sin(t * 5.2)) * 0.55 : 0;
    g.position.set(q.x, y + 0.95 + hop, q.z); g.rotation.set(0, -at.h, 0); g.rotateZ(u < 1 ? -t * 5 : -21.9); g.rotateX(1.15);
    g.visible = t < 40;
  });
}
const reacted = new Set();
let metYaakov = false, heardMarket = false; // "נסה שוב": יעקב והדיווח מהשוק נשמעים פעם אחת
function stagePower(k) {
  const { st, s, E, N } = k;
  let er = null, lit = null, tree = false, ph = '', t = 0, dark = false, room = false;
  let way = null, port1 = null, again = false, retry = false;
  const talk = s.talk || {}, react = (id) => { if (talk[id] && !k.busy() && !(retry && reacted.has(id))) { reacted.add(id); k.say(talk[id], 'call'); } }; // תגובה למה שקרה עכשיו בכביש
  // הנמל: יעקב עומד ליד הגנרטור עם פנס, מצביע, ומדבר פנים אל פנים כשיוסף ניגש
  function port(p) {
    const q = st.rp && st.rp.list[0];
    // עזב באמצע השיחה (נכנס לרכב, התרחק) — המצלמה והשליטה חוזרות מיד
    if (port1 && port1.talk && !port1.talk.done && (p.vid || dist(p, port1.c) > 14)) { port1.talk.done = true; k.cam(null); k.cinema(false); k.lock(false); port1.talk = null; }
    if (!q || q.state === 'car') return;
    const g = q.group.position;
    if (!port1) {
      if (dist(p, g) > 170 || !st.pick) return;
      const h = headingOf(st.pick.x - g.x, st.pick.z - g.z), c = { x: g.x, z: g.z, h }, a = rel2(c, 1.35, -0.1);
      port1 = { c, a, said: again };
      spread(k, [
        () => person(k, 'yaakov', { ...a, h }),
        () => {
          // הפנס שביד (תלוי למטה, זז איתו), וארגז עם פנס רוח מאחורי הגנרטור
          const S = shapes(), y = k.ground(a.x, a.z), b = rel2(c, -1.25, -0.35), yb = k.ground(b.x, b.z);
          S.box(0.7, 0.5, 0.5, 0x8a6338, b.x, yb + 0.25, b.z, 0, -h + 0.2); S.box(0.16, 0.05, 0.16, 0x2b2f33, b.x, yb + 0.53, b.z); S.box(0.16, 0.04, 0.16, 0x2b2f33, b.x, yb + 0.8, b.z);
          k.add(S.mesh());
          const lamp = mat('#fff0c4', { r: 0.4, m: 0, e: 0xffe2a0, ei: 1.7 }), o1 = new THREE.Group(), o2 = cyl(0.06, 0.2, lamp);
          { const G = shapes(); G.cyl(0.05, 0.06, 0.04, 0x2b2f33, 0, -0.27, 0, 0, 0, 0, 10); G.cyl(0.055, 0.05, 0.035, 0x2b2f33, 0, -0.09, 0, 0, 0, 0, 10); G.box(0.012, 0.09, 0.012, 0x2b2f33, 0, -0.04, 0); const gl = cyl(0.045, 0.15, lamp); gl.position.y = -0.18; o1.name = 'm21-lamp'; o1.add(G.mesh(), gl); }
          k.onFrame(() => { const m = k.get('yaakov'); o1.visible = !!m && m.visible !== false; if (!m) return; const q = rel2({ x: m.x, z: m.z, h: m.heading }, -0.29, 0.05); o1.position.set(q.x, (Number.isFinite(m.y) ? m.y : y) + 0.79, q.z); o1.rotation.y = -m.heading; });
          o2.position.set(b.x, yb + 0.67, b.z); k.add(o1); k.add(o2);
          const l = rel2(c, 0, 0.7); k.add(lightPool(E, l.x, l.z, 5)); k.add(lightPool(E, b.x, b.z, 2.6));
        },
      ]);
      return;
    }
    const n = k.get('yaakov');
    if (!n) return;
    const d = dist(p, n);
    if (d < 60 && !port1.said) k.look('yaakov', p);
    if (d < 55 && !port1.pt) { port1.pt = true; N.wave('yaakov', true); k.after(3.5, () => { N.wave('yaakov', false); N.point('yaakov', true); }); }
    if (!port1.said && !p.vid && d < 6.5 && !k.busy()) {
      port1.said = metYaakov = true; N.point('yaakov', false);
      const w = rel2(port1.c, -2.6, 3.6), y = k.ground(port1.c.x, port1.c.z);
      port1.talk = k.dialogue(s.meet.lines, { wide: { x: w.x, y: y + 1.9, z: w.z, lx: port1.c.x + 0.4 * Math.cos(port1.c.h), ly: y + 0.95, lz: port1.c.z + 0.4 * Math.sin(port1.c.h), fov: 48 }, shots: { [s.meet.lines[0].id]: 'wide' } });
    }
  }
  const indoors = () => { const R = st.phase === 'place' && rooms(E); try { return !!R && R.building && R.building() === 'hospital'; } catch { return false; } }; // נכנס עם הגנרטור למיון: גם שם מחברים
  // מבפנים (מכונה 62, אם קיים): חשוך; נכנסים בהליכה בדלת המיון, ומחברים את הגנרטור במפרץ. בחוץ — אפשר תמיד, ליד הדלת
  function inside(R) {
    if (R.power) R.power(!!ph);
    if (ph || !R.addAction) return;
    k.roomAction(R, {
      id: 'm21_gen', room: 'bay', at: [24.5, -10.6], r: 1.8, text: 'לחבר את הגנרטור', when: () => !ph && st.rp && st.rp.list.some((q) => q.state === 'carry'),
      run: () => R.work(4, 'מחבר את הגנרטור…', () => {
        if (k.dead || ph) return;
        for (const q of st.rp.list) { q.state = 'placed'; q.group.visible = false; }
        k.P.setAction(null, { prop: null });
        st.installed = true; room = true;
        if (R.power) R.power(true);
        if (R.toast) R.toast('האור חזר. מלמעלה, ממחלקת הילדים, שומעים מחיאות כפיים');
      }),
    });
  }
  return {
    enter() {
      if (k.M.retryPose) { retry = true; again = metYaakov; if (heardMarket) st.noSay = true; }
      heardMarket = true;
      k.needCar(E.place(s.pickup, 'road'), 'יעקב: "קח את הטנדר של הנמל. לא סוחבים גנרטור ברגל."', () => (st.phase === 'pick' || st.phase === 'load'));
      k.makeWay('הנהג ראה את הגנרטור, ופינה לך דרך', () => st.phase === 'drop' && dist(k.pos(), HOSP) > 40);
      const D = erDoor(E), y = { ...rel2(D, 5.4, 3.6), h: D.h };
      st.spotBase = y; st.spots = [y];
      st.drop = { ...(st.drop || {}), ...HOSP.stop, poi: undefined };
    },
    tick(dt) {
      t += dt;
      const p = k.pos(), dh = dist(p, HOSP);
      if (!way && st.phase === 'drop') way = journey(k, gpsPath(k, p, HOSP.stop), [...(again || (port1 && port1.said) ? [] : [{ at: 0, kind: 'call', lines: s.meet.lines }]),
        { at: 0.49, run: (J) => { if (J.f > 0.56) return; k.warn(blackout(k) ? 'הברק כיבה את כל הרחוב — אורות גבוהים!' : 'ברק פגע ממש קרוב!'); k.after(1.6, () => react('dark')); } },
        { at: 0.62, run: (J) => { if (J.f > 0.69) return; parasol(k, J.at(J.f + 70 / J.L)); k.after(5.2, () => react('parasol')); } }]);
      port(p);
      if (!tree && st.phase === 'drop' && dist(p, TREE) < 200) {
        tree = true;
        const q = E.env().net.nearest(TREE.x, TREE.z, { maxDist: 40 });
        if (q) {
          let h = q.heading; if (fx(h) < 0) h = wrap(h + Math.PI);
          const c = { x: q.x, z: q.z, h }, root = rel2(c, 7.2, 0);
          spread(k, [
            () => k.add(fallenTree(E, { x: root.x, z: root.z, h: wrap(h - Math.PI / 2) })),
            // הניידת לפני העץ — חוסמת את הנתיב באמת
            () => { const v = k.car('police_block', { ...rel2(c, 3, -9), h }); if (v) { try { k.V.setSiren(v, true); k.V.setLights(v, true); } catch { /* */ } } },
            () => { const S = shapes(); for (const [r, f] of [[1, -13], [2.6, -14], [4.2, -15]]) { const w = rel2(c, r, f), y = k.ground(w.x, w.z); S.cyl(0.03, 0.2, 0.62, 0xe8651d, w.x, y + 0.33, w.z, 0, 0, 0, 8); S.box(0.42, 0.04, 0.42, 0x222222, w.x, y + 0.03, w.z); S.cyl(0.09, 0.13, 0.14, 0xf4f4f0, w.x, y + 0.4, w.z, 0, 0, 0, 8); } k.add(S.mesh()); },
          ]);
        }
      }
      if (tree && !tree.warn && dist(p, TREE) < 130) { tree = { warn: true }; k.warn('עץ נפל בכביש — עוקפים משמאל, לאט'); if (talk.tree) k.say(talk.tree, 'radio'); }
      if (!lit && dh < 280) lit = hospitalLights(k);
      else if (lit && !er && dh < 260) { er = erOn(k); k.onDispose(onRoom(E, 'hospital', inside)); }
      if (er && !dark && dh < 130 && st.phase === 'drop') { dark = true; strike(E); k.warn('בית החולים חשוך לגמרי'); CREW.on = true; person(k, 'shmuel', { ...rel2(er.D, 0.9, 2.3), h: er.D.h }, { keep: true }); N.wave('shmuel', true); }
      if (dark && !dark.done && dh < 26) { dark = { done: true }; N.wave('shmuel', false); }
      return undefined;
    },
    finish() {
      if (!lit || !er) return true;
      if (room) { ph = 'lights'; for (let f = 0; f < lit.F; f++) lit.set(f, 1); return true; } // חיברו מבפנים — בלי צילום מבחוץ
      if (!ph) {
        ph = st.phase = 'lights'; t = 0; st.req = null; k.lock(true); k.cinema(true);
        const y = er.y;
        k.dolly({ x: 2680, y: y + 2.2, z: 1252, lx: 2668, ly: y + 6, lz: 1275, fov: 58 }, { x: 2673, y: y + 10, z: 1226, lx: 2654, ly: y + 13.5, lz: 1275, fov: 60 }, 5.2);
        for (let f = 0; f < lit.F; f++) { k.after(0.7 + f * 0.42, () => { lit.set(f, 0.45); k.sound('click'); }); k.after(0.78 + f * 0.42, () => lit.set(f, 0.1)); k.after(0.88 + f * 0.42, () => lit.set(f, 1)); }
        k.after(2, () => { er.open(true); N.wave('shmuel', true); });
        k.after(0.9 + lit.F * 0.42, () => k.sound('cheer')); // המחלקה מוחאת כפיים
        k.dirty();
        return false;
      }
      if (ph === 'lights' && t > 6) {
        // הצילום האחרון: שמואל בפתח המואר, מנופף. יוסף כבר מול הדלת (לא מאחורי העמוד)
        ph = st.phase = 'bye'; t = 0;
        const D = er.D, m = rel2(D, 0.9, 2.3), c = rel2(D, -0.3, 6), y = rel2(D, 1.4, 9.5);
        k.P.teleport(y.x, y.z, wrap(D.h + Math.PI));
        if (!k.get('shmuel')) person(k, 'shmuel', { ...m, h: D.h }, { keep: true });
        k.look('shmuel', { x: c.x, z: c.z }); N.wave('shmuel', true);
        k.cam({ x: c.x, y: er.y + 1.65, z: c.z, lx: m.x, ly: er.y + 1.3, lz: m.z, fov: 40, sec: 5, hold: true });
      }
      if (ph === 'bye' && t > 3.2) { k.cam(null); k.cinema(false); k.lock(false); k.note('שמואל קורא לך אליו'); k.after(2, () => N.wave('shmuel', false)); return true; }
      return false;
    },
    objective: (b) => (ph === 'bye' ? 'האור חזר' : ph === 'lights' ? 'האור חוזר, קומה אחרי קומה' : indoors() ? 'חבר את הגנרטור כאן, במיון — F ליד הסימון' : b),
    // בנסיעה לנמל הסמן על הכביש, לא על הגנרטור שליד הקיר
    target: () => (ph ? null : st.phase === 'go' && st.pick ? { x: st.pick.x, z: st.pick.z, radius: 11, label: 'יעקב והגנרטור' } : undefined),
    timeLeft: () => (ph ? null : undefined),
  };
}
function rel2(at, r, f) { return { x: at.x + Math.cos(at.h) * r + fx(at.h) * f, z: at.z + Math.sin(at.h) * r + fz(at.h) * f }; }

// ---------- m22: משמרת האמבולנס ----------
const WHO = { m22_elder: LOOKS.elder, m22_driver: DRIVER2, m22_father: { ...LOOKS.man, age: 34 } };
const NIGHT = (k) => { if (!k.E.isPhase('night')) k.E.setTimeOfDay('night'); };
const amb = (k) => k.E.roleVehicle(k.M, 'ambulance');
export const CREW = { on: false, forget: (id) => BACK.delete(id), off: [], ids: ['shmuel', 'm22_elder', 'm22_driver', 'm22_father'] };
// הצוות והמטופלים שכבר באמבולנס (גם אחרי טעינה / "נסה שוב"): מי שלא יושב — מושב מיד. מחזיר true כשכולם בפנים
function aboard(k, ids) {
  let ok = false;
  return () => {
    if (ok) return true;
    const v = amb(k);
    if (!v || !k.N) return !k.N;
    CREW.on = true;
    for (const id of ['shmuel', ...ids]) {
      const r = riding(k, id);
      if (r && r.vid === v.id && r.phase === 'in') continue;
      if (r) unride(k, id);
      person(k, id, { x: v.x + 2.6, z: v.z, h: v.heading }, { look: WHO[id], keep: true });
      seatIn(k, id, v.id, true);
    }
    ok = true;
    return true;
  };
}
// לאמבולנס יש במערכת הנוסעים רק מושב קדמי (לשמואל). המטופלים יושבים בתא האחורי: הולכים אל הדלתות מאחור, עולים, ויושבים על הספסל.
const BACK = new Map(); // id → { phase: 'walk'|'step'|'in'|'out', slot, t }
function backIn(k, id, vid, instant) {
  const V = k.V, v0 = V.get(vid), n = k.N.get(id);
  if (!v0 || !n) return;
  const used = new Set([...BACK.values()].filter((q) => q.id !== id && k.N.get(q.id)).map((q) => q.slot));
  const o = { id, vid, slot: used.has(0) ? 1 : 0, phase: instant ? 'in' : 'walk', t: 0, x: n.x, z: n.z, y: n.y, h: n.heading };
  BACK.set(id, o);
  const sp = V.spec(v0.type) || { len: 6, w: 2.1 }, L = sp.len / 2, T = V.trunkOf && V.trunkOf(vid), seat = V.seat(vid, 'passenger'), fl = T ? T.floor : clamp(seat ? seat.y - 0.05 : 0.7, 0.35, 1) + 0.03;
  // שניהם על ספסל הצד (mesh_ambulance.js), זה ליד זה, והפנים לאמצע
  const lx = -0.66, lz = L - (o.slot ? 1.95 : 1.2), sitting = { vid, lx, ly: fl, lz, lh: Math.PI / 2, state: 'sit', belt: false }, spd = id === 'm22_elder' ? 1.1 : id === 'm22_driver' ? 2.4 : 1.6;
  let way = null;
  k.N.follow(id, () => {
    const v = V.get(vid);
    if (!v) return null;
    if (o.phase === 'in') return sitting;
    const at = { x: v.x, z: v.z, h: v.heading }, rear = rel2(at, 0, -L - 0.75);
    o.t += 1 / 60;
    if (o.phase === 'walk') {
      if (!way) { const dx = o.x - v.x, dz = o.z - v.z, f = dx * fx(v.heading) + dz * fz(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); way = f > -L ? [rel2(at, Math.sign(r || 1) * (sp.w / 2 + 0.8), -L - 0.3)] : []; }
      const q = way[0] || rear, d = Math.hypot(q.x - o.x, q.z - o.z);
      if (d < 0.25) { if (way.length) way.shift(); else { o.phase = 'step'; o.t = 0; } } else { const h = headingOf(q.x - o.x, q.z - o.z), s = Math.min(d, spd / 60); o.h += wrap(h - o.h) * 0.16; o.x += fx(h) * s; o.z += fz(h) * s; }
      if (Math.abs(v.speed || 0) > 1.5) { way = null; }
      return { x: o.x, z: o.z, heading: o.h, state: 'walk', speed: spd };
    }
    // עולים / יורדים מאחור
    const out = o.phase === 'out', e = smooth(o.t / 1.1), m = out ? 1 - e : e, c = rel2(at, lx * m, -L - 0.75 + (0.75 + L - lz) * m), gy = k.ground(c.x, c.z);
    o.x = c.x; o.z = c.z; o.h = out ? wrap(v.heading + Math.PI) : v.heading;
    if (e >= 1) { if (out) { o.phase = 'stood'; return { x: c.x, z: c.z, heading: o.h, state: 'stand' }; } if (o.phase === 'step') { o.phase = 'in'; return sitting; } }
    return { x: c.x, y: gy + smooth(m * 1.6) * fl, z: c.z, heading: o.h, state: 'walk', speed: 1 };
  });
}
function backOut(k, id) { const o = BACK.get(id); if (o && o.phase === 'in') { o.phase = 'out'; o.t = 0; } }
const seatIn = (k, id, vid, instant) => (id === 'shmuel' ? k.N.board(id, { vid, instant, seat: ['front'] }) : backIn(k, id, vid, instant));
// איפה הדמות: null — לא ברכב · {vid, phase}
const riding = (k, id) => { if (id === 'shmuel') return k.N.riding(id); const o = BACK.get(id); return o && k.N.get(id) ? o : null; };
const unride = (k, id) => { if (id === 'shmuel') k.N.unride(id); else { BACK.delete(id); k.N.follow(id, null); } };
// העלאה לאמבולנס עם גיבוי: זזו באמצע / נתקע — מנסים שוב, ואחרי 14 שניות יושבים
function boarding(k, ids) {
  let t = 0;
  return (dt) => {
    const v = amb(k);
    if (!v || !k.N) return !k.N;
    t += dt;
    let all = true;
    for (const id of ids) {
      let r = riding(k, id);
      if (r && r.phase === 'in') continue;
      if (r && r.phase === 'stood') { unride(k, id); r = null; } // עמד ליד הרכב אחרי ירידה — עולה מחדש
      all = false;
      if (!k.N.get(id)) person(k, id, { x: v.x + 3, z: v.z, h: v.heading }, { look: WHO[id], keep: true });
      k.keep(id);
      if (t > 14) { if (r) unride(k, id); seatIn(k, id, v.id, true); } else if (!r && Math.abs(v.speed || 0) < 0.6) seatIn(k, id, v.id, false);
    }
    return all;
  };
}
// הדלתות האחוריות של האמבולנס נפתחות: שתי כנפיים ותא מואר, צמודים לרכב. on(false) — נסגרות ונעלמות
function rearDoors(k) {
  let g = null, L = null, R = null, want = 0, q = 0, vid = null, real = null;
  const swing = (a) => { try { k.V.setDoor(real, 'trunk', a); } catch { /* */ } };
  k.onDispose(() => { if (real && q > 0) swing(0); });
  k.onDispose(() => { if (g) { g.removeFromParent(); g.traverse((o) => { if (o.userData.own) for (const x of o.userData.own) x.dispose(); }); } });
  k.onFrame((dt) => { if (!g && !real) return; const q0 = q; q = want > q ? Math.min(1, q + dt * 1.9) : Math.max(0, q - dt * 1.9); const e = ease(q); if (real) { if (q !== q0) swing(e); return; } g.visible = q > 0.01; L.rotation.y = -e * 1.95; R.rotation.y = e * 1.95; });
  return (on) => {
    want = on ? 1 : 0;
    const v = amb(k), o = v && k.V.object3d(v.id);
    if (!on || !o || vid === v.id) return;
    vid = v.id;
    if (k.V.trunkOf && k.V.trunkOf(v.id)) { real = v.id; return; } // הדלתות של הרכב עצמו (r8-trunk)
    const sp = k.V.spec(v.type) || { len: 6, w: 2.1, h: 2.6 }, z = sp.len / 2 + 0.03, w = sp.w * 0.4, y0 = 0.62, h = Math.min(1.75, (sp.h || 2.5) - y0 - 0.25);
    g = new THREE.Group();
    const wing = (sx) => { const S = shapes(); S.box(w, h, 0.05, 0xf4f4f1, -sx * w / 2, h / 2, 0); S.box(w * 0.7, h * 0.36, 0.06, 0x26323b, -sx * w / 2, h * 0.7, 0); S.box(w, 0.1, 0.06, 0xc8312b, -sx * w / 2, h * 0.36, 0); const n = new THREE.Group(); n.add(S.mesh()); n.position.set(sx * w, y0, z + 0.03); g.add(n); return n; };
    L = wing(-1); R = wing(1);
    // פנים התא: קיר מואר, מדף ותיק עזרה ראשונה
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h), mat('#f3ead2', { r: 0.8, m: 0, e: 0xf6e3b4, ei: 0.7 })); lit.userData.own = [lit.geometry]; lit.position.set(0, y0 + h / 2, z); g.add(lit);
    const S = shapes(); S.box(w * 1.7, 0.05, 0.04, 0xb9c0c4, 0, y0 + h * 0.62, z + 0.02); S.box(0.36, 0.24, 0.04, 0xe0562a, -0.3, y0 + h * 0.62 + 0.15, z + 0.02); S.box(0.24, 0.3, 0.04, 0x5f9fb8, 0.32, y0 + h * 0.62 + 0.18, z + 0.02); S.box(w * 1.9, 0.08, 0.3, 0x3a4045, 0, y0 - 0.04, z + 0.15); g.add(S.mesh());
    o.add(g);
  };
}
// דמות שהולכת צמוד ליוסף (במים — לאט, עם טבעות)
function escort(k, id, w, speed = 2.3) {
  const g = k.get(id), o = { x: g.x, z: g.z, h: g.heading, y: g.y, on: true };
  let ring = 0;
  k.N.follow(id, () => {
    const p = k.pos(), h = p.heading, tx = p.x - fx(h) * 0.75 + Math.cos(h) * 0.7, tz = p.z - fz(h) * 0.75 + Math.sin(h) * 0.7, d = Math.hypot(tx - o.x, tz - o.z);
    const v = d > 0.45 ? Math.min(speed * (d > 3 ? 1.6 : 1), d * 2.4) : 0, gy = k.ground(o.x, o.z);
    if (v > 0.15) { const a = headingOf(tx - o.x, tz - o.z); o.h += wrap(a - o.h) * 0.14; o.x += fx(a) * v / 60; o.z += fz(a) * v / 60; }
    o.y += (gy - o.y) * 0.12;
    if (w && v > 0.4 && (ring += 1 / 60) > 0.32) { ring = 0; const dd = w.depthAt(o.x, o.z); if (dd > 0.04) w.S.ring(o.x, gy + dd, o.z, 0.7, 0.26); }
    return { x: o.x, y: o.y, z: o.z, heading: o.h, state: v > 0.15 ? 'walk' : 'stand', speed: Math.max(0.7, v) };
  });
  return o;
}
// הדיבור וההודעות בדרך של m21–m22: data/story/road.json (מקור אחד). כאן רק מה שקורה במקום עצמו
const stopped = (k, at, r) => { const p = k.pos(), v = amb(k); return !!v && p.vid === v.id && dist(p, at) <= r && p.kmh < 7; };
// רחוב מוצף: אין בו תנועה, מהרגע שמתקרבים ועד שנוסעים (רכב שעצר מאחורי האמבולנס חסם את הדלתות)
// גם בלי רכבים חונים: הם מתחלפים כשלא מסתכלים, ואחד נעמד צמוד לחזית האמבולנס — ואז E הכניס את יוסף אליו ולא לאמבולנס
function noTraffic(k, at, r = 26) {
  let first = true;
  k.every(1.5, () => {
    if (dist(k.pos(), at) > 230) return;
    try {
      if (first) { first = false; const L = []; for (let x = -r; x <= r; x += 4) for (let z = -r; z <= r; z += 4) if (Math.hypot(x, z) <= r + 2) L.push({ x: at.x + x, z: at.z + z }); const C = k.E.api('city'); if (C.parkedClear) C.parkedClear(L, 3); }
      k.E.api('traffic').clearArea(at.x, at.z, r);
    } catch { /* */ }
  });
}
const F_KEY = 'F — ';

// שמואל מחכה ליד האמבולנס, ועולה אחרי שיוסף נכנס
function stageMeet(k) {
  let up = null, here = false;
  return {
    enter() { NIGHT(k); },
    tick() {
      const v = amb(k);
      if (!here && v && k.N && dist(k.pos(), v) < 160) { here = true; CREW.on = true; const q = rel2({ x: v.x, z: v.z, h: v.heading }, 2.2, 1); { const g = k.get('shmuel'); if (g && dist(g, v) < 45) { litNpc(k, 'shmuel'); k.keep('shmuel'); k.walk('shmuel', [q], { h: wrap(v.heading + Math.PI / 2) }); } else person(k, 'shmuel', { ...q, h: wrap(v.heading + Math.PI / 2) }, { keep: true }); } k.N.wave('shmuel', true); try { k.V.setLights(v.id, true); } catch { /* */ } }
      if (here && !up) k.look('shmuel', k.pos());
    },
    finish() { if (!here) return true; if (!up) { k.N.wave('shmuel', false); up = boarding(k, ['shmuel']); k.st.phase = 'board'; } return up(1 / 60); },
    objective: (b) => (up ? 'שמואל עולה — רגע אחד' : b),
  };
}

// קריאה 1: רחוב מוצף בפרברים, והזקן על השולחן בחצר
const C1 = { flood: [[2441, 1009.3], [2421.3, 1007.1], [2388, 992.7], [2367, 981.8]], stop: { x: 2416.5, z: 1005 }, table: { x: 2401.4, z: 1010.9, h: 0.407 } }; // רחוב התות, 431 מ' בכביש מבית החולים
function stageCall1(k) {
  const { st, s, E, N } = k, L = (id) => s.lines.filter((l) => id.includes(l.id));
  const inside = aboard(k, []), doors = rearDoors(k);
  let ph = 'drive', w = null, building = false, t = 0, nose = null, up = null, said = false;
  const go = (p) => { ph = st.phase = p; t = 0; if (p === 'wade' || p === 'escort') st.req = { foot: true }; else if (p === 'board' || p === 'hand') st.req = null; else delete st.req; k.dirty(); };
  const T = C1.table;
  function build() {
    let q0 = null;
    building = true; k.unlinger('m22.c1');
    spread(k, [() => { q0 = water(k); k.linger('m22.c1', C1.stop, 200, { tick: q0.drain }); }, () => q0.flood({ path: C1.flood, w: 34, level: 0.27, ramp: 8, rampW: 5, step: 2 }), props1, elder1, () => reflections(k, q0, C1.stop, [{ ...rel2(T, -3.4, 0.6), y: k.ground(T.x, T.z) + 2.8, c: 0xfff0c8, k: 1.4 }, { ...rel2(T, 0.55, 0.25), y: k.ground(T.x, T.z) + 1, c: 0xffc46a, k: 1 }]), () => floaters(k, q0, [['chair', 2405.5, 1006], ['crate', 2410, 1001.5], ['bin', 2396, 1003.5], ['plank', 2403, 998]])], () => { w = q0; });
  }
  function props1() {
    const S = shapes(), y = k.ground(T.x, T.z), r = rand(6);
    S.box(1.5, 0.07, 0.95, 0x8a6a45, T.x, y + 0.72, T.z, 0, -T.h); for (const a of [-0.62, 0.62]) for (const b of [-0.36, 0.36]) { const q = rel2(T, a, b); S.box(0.07, 0.7, 0.07, 0x6b5034, q.x, y + 0.35, q.z, 0, -T.h); }
    workLight(k, S, rel2(T, -3.4, 0.6), rel2(T, 0, 2.5), 8, y + 0.3);
    // פנס רוח על השולחן — הזקן נראה גם בלילה
    S.cyl(0.07, 0.08, 0.2, 0xffd98a, rel2(T, 0.55, 0.25).x, y + 0.86, rel2(T, 0.55, 0.25).z);
    k.add(S.mesh());
  }
  function elder1() {
    const y = k.ground(T.x, T.z);
    k.add(lightPool(E, T.x, T.z, 6.5, y + 0.4)); k.add(lightPool(E, T.x, T.z, 0.7, y + 0.72));
    person(k, 'm22_elder', { x: T.x, z: T.z, y: y + 0.755, h: T.h }, { look: WHO.m22_elder, keep: true });
    N.wave('m22_elder', true);
  }
  function float() {
    if (nose) return;
    const a = rel2(C1.table, 0.6, 7), y = k.ground(a.x, a.z) + w.depthAt(a.x, a.z);
    nose = sphere(0.09, mat('#ff2a2a', { r: 0.35, m: 0, e: 0xff1010, ei: 0.5 }));
    k.add(nose);
    k.onFrame((dt, tt) => { nose.position.set(a.x + Math.sin(tt * 0.4) * 0.7, y + Math.sin(tt * 2.2) * 0.03, a.z + Math.cos(tt * 0.33) * 0.5); });
  }
  return {
    enter() { NIGHT(k); k.makeWay('שמואל הדליק סירנה — מפנים לכם דרך', () => ph === 'drive' && dist(k.pos(), C1.stop) > 40); noTraffic(k, C1.stop, 34); st.phase = 'drive'; },
    tick(dt) {
      t += dt;
      inside();
      const p = k.pos();
      if (!building && dist(p, C1.stop) < 180) build();
      if (!w) return 'hold';
      if (ph === 'drive') { if (stopped(k, C1.stop, 21)) { go('wade'); N.alight('shmuel', { stay: true }); } }
      else if (ph === 'wade') {
        if (dist(p, C1.stop) > 90) { go('drive'); return 'hold'; } // נסע משם — חוזרים להתחלה של הקריאה
        if (!said && !p.vid && dist(p, C1.table) < 9) { said = true; N.wave('m22_elder', false); }
        k.look('m22_elder', p);
      } else if (ph === 'hand') { if (t > 4.4) { k.pose(null); k.cam(null); k.cinema(false); k.lock(false); escort(k, 'm22_elder', w, 2); go('escort'); k.say(L(['m22.05']), 'scene'); k.after(2.2, float); } }
      else if (ph === 'escort') {
        const v = amb(k), g = k.get('m22_elder');
        if (v && g && dist(g, v) < 5.2 && dist(p, v) < 6) { N.follow('m22_elder', null); up = boarding(k, ['m22_elder', 'shmuel']); go('board'); doors(true); }
      } else if (ph === 'board' && up(dt)) { doors(false); return 'done'; }
      return 'hold';
    },
    interact() {
      if (ph !== 'wade' || k.pos().vid || dist(k.pos(), C1.table) > 2.7) return false;
      go('hand'); k.lock(true); k.cinema(true); k.pose('give'); N.gesture('m22_elder', 'thanks', 1.2);
      // מקרוב ומהצד: יוסף מושיט יד, הזקן על השולחן והמים מסביב
      { const p = k.pos(), T0 = C1.table, h = headingOf(T0.x - p.x, T0.z - p.z), c = rel2({ x: (p.x + T0.x) / 2, z: (p.z + T0.z) / 2, h }, 3.3, -0.9), y = k.ground(T0.x, T0.z); k.cam({ x: c.x, y: y + 1.75, z: c.z, lx: T0.x - fx(h) * 0.5, ly: y + 1.55, lz: T0.z - fz(h) * 0.5, fov: 46, sec: 5, hold: true }); }
      k.say(L(['m22.04']), 'scene');
      return true;
    },
    target() {
      if (ph === 'drive') return { ...C1.stop, radius: 18, label: 'הרחוב המוצף' };
      if (ph === 'wade') return dist(k.pos(), C1.table) <= 2.4 ? null : { x: C1.table.x, z: C1.table.z, radius: 2, label: 'הזקן על השולחן' };
      if (ph === 'escort') { const v = amb(k); if (!v) return null; const q = rel2({ x: v.x, z: v.z, h: v.heading }, 1.9, -0.6); return { x: q.x, z: q.z, radius: 2.4, label: 'האמבולנס' }; }
      return null;
    },
    objective() {
      if (ph === 'drive') return s.objective + (dist(k.pos(), C1.stop) < 60 ? ' · עצור בקצה המים' : '');
      if (ph === 'wade') return dist(k.pos(), C1.table) <= 2.7 ? F_KEY + 'תן לו יד' : 'לך במים אל הזקן שעל השולחן';
      if (ph === 'hand') return 'יורדים לאט…';
      if (ph === 'escort') return 'לאט לאט — ללוות אותו לאמבולנס';
      return k.pos().vid ? 'עולים לאמבולנס — רגע אחד' : 'הם עולים — היכנס לאמבולנס (E)';
    },
  };
}

// קריאה 2: המעבר התחתון מתחת למסילה (רחוב הדליה). עוצרים למעלה, קושרים כבל, ומושכים בנסיעה לאחור
const C2 = { flood: [[2482, 1309.7], [2508, 1289.6], [2523, 1264.4]], stop: { x: 2477, z: 1313.6 }, car: { x: 2499.5, z: 1296.2 }, back: { x: 2459.5, z: 1326.5 } };
const underWater = (w, k) => w.flood({ path: C2.flood, w: 19, level: 0.86, ramp: 15, rampW: 4, step: 1.8 });
const slow = (k, vid, lim) => { const v = k.V.get(vid), sp = v ? v.speed || 0 : 0, a = Math.abs(sp); if (a > lim) { const q = clamp((a - lim) / 3, 0.1, 0.9); k.V.setControls(vid, { throttle: sp < 0 ? q : 0, brake: sp < 0 ? 0 : q, steer: k.E.axis ? k.E.axis('x') : 0, keys: 1 }); } };
const OUT = 0.33; // עומק שבו המכונית כבר "בחוץ"
function stageCall2(k) {
  const { st, s, E, N } = k, L = (id) => s.lines.filter((l) => id.includes(l.id));
  const inside = aboard(k, ['m22_elder']);
  const hd = headingOf(C2.car.x - C2.stop.x, C2.car.z - C2.stop.z);
  let ph = 'drive', w = null, building = false, t = 0, car = null, C = null, hold = null, rope = null, Lc = 0, fly = 0, up = null, d0 = 0, end = 1;
  const go = (p) => { ph = st.phase = p; t = 0; if (p === 'cable') st.req = { foot: true }; else if (p === 'throw' || p === 'board') st.req = null; else delete st.req; k.dirty(); };
  const half = (v) => ((k.V.spec(v.type) || {}).len || 5) / 2;
  const bumper = () => { const v = amb(k); return { ...rel2({ x: v.x, z: v.z, h: v.heading }, 0, end * (half(v) + 0.05)), y: (v.y || k.ground(v.x, v.z)) + 0.55 }; };
  const hook = () => ({ ...rel2({ ...C, h: C.h }, 0, -2.15), y: k.ground(C.x, C.z) + 0.6 });
  function build() {
    let q0 = null;
    building = true;
    C = { x: C2.car.x, z: C2.car.z, h: hd };
    spread(k, [
      () => { k.unlinger('m22.c2'); q0 = water(k, { onDeep: () => k.warn('עמוק מדי — המנוע בולע מים. לאחור!') }); },
      () => { const f = underWater(q0, k); k.linger('m22.c2', C2.stop, 200, { tick: q0.drain, data: { flood: f } }); },
      () => { car = k.car('broken_car', { ...C }, { color: 0x9a3b2b }); if (car) { try { k.V.setLights(car, true); } catch { /* */ } } },
      () => {
        person(k, 'm22_driver', { x: C.x, z: C.z, h: wrap(hd + Math.PI) }, { look: DRIVER2, keep: true });
        const roof = ((car && k.V.spec(k.V.get(car).type)) || {}).h || 1.45;
        N.follow('m22_driver', () => { const b = rel2(C, 0, -0.35); const m = car && k.V.object3d(car); return { x: b.x, y: (m ? m.position.y : k.ground(C.x, C.z)) + roof - 0.02, z: b.z, heading: wrap(C.h + Math.PI), state: 'stand' }; });
        N.wave('m22_driver', true);
      },
      signs2,
      () => reflections(k, q0, C2.stop, [{ ...rel2({ ...C2.stop, h: hd }, -5, 5), y: k.ground(C2.stop.x, C2.stop.z) + 2.8, c: 0xfff0c8, k: 1.5 }, { ...rel2({ ...C2.stop, h: hd }, 5.4, -1), y: k.ground(C2.stop.x, C2.stop.z) + 2.8, c: 0xfff0c8, k: 1.4 }]),
      () => floaters(k, q0, [['crate', 2492.5, 1304.5], ['bin', 2495, 1296.5], ['plank', 2497.5, 1302]]),
    ], () => { w = q0; });
  }
  // מעל הכתף של יוסף: הפגוש והכבל מקרוב, והנהג על הגג ברקע
  let shot = false;
  function shoot() {
    shot = true;
    // מהצד החיצוני של האמבולנס, מאחורי יוסף: האמבולנס עומד צמוד אליו, ומאחוריו ישר — תוך התא
    const a = hold.at, h = headingOf(C.x - a.x, C.z - a.z), v = amb(k), y = k.ground(a.x, a.z), p = k.pos();
    const side = v && (p.x - v.x) * Math.cos(v.heading) + (p.z - v.z) * Math.sin(v.heading) > 0 ? 1 : -1, c = v ? rel2({ x: v.x, z: v.z, h: v.heading }, side * 3.1, -0.6) : rel2({ x: a.x, z: a.z, h }, 1.5, -2.5);
    k.cinema(true); k.cam({ x: c.x, y: y + 2, z: c.z, lx: p.x + fx(h) * 3.4, ly: y + 1.25, lz: p.z + fz(h) * 3.4, fov: 52, sec: 8, hold: true });
  }
  function signs2() {
    const S = shapes(), cw = { x: C2.car.x, z: C2.car.z, h: hd }, wy = k.ground(cw.x, cw.z) + 0.88;
    workLight(k, S, rel2({ ...C2.stop, h: hd }, -5, 5), cw, 11, wy);
    workLight(k, S, rel2({ ...C2.stop, h: hd }, 5.4, -1), rel2({ ...C2.stop, h: hd }, 0, 4), 8);
    // שני חרוטים לפני המים
    for (const [r, f] of [[4.6, 3], [-4.6, 3]]) { const q = rel2({ ...C2.stop, h: hd }, r, f), y = k.ground(q.x, q.z); S.cyl(0.03, 0.2, 0.62, 0xe8651d, q.x, y + 0.33, q.z, 0, 0, 0, 8); S.cyl(0.09, 0.13, 0.14, 0xf4f4f0, q.x, y + 0.4, q.z, 0, 0, 0, 8); }
    k.add(S.mesh());
    rope = cyl(0.03, 1, mat('#d9c89a', { r: 0.9, m: 0 })); rope.visible = false; k.add(rope);
    k.onFrame(() => {
      if (!rope.visible || !amb(k)) return;
      const a = bumper(), b = hook();
      if (fly < 1) { const e = clamp(fly, 0.02, 1); b.x = a.x + (b.x - a.x) * e; b.z = a.z + (b.z - a.z) * e; b.y = a.y + (b.y - a.y) * e + Math.sin(e * Math.PI) * 3; }
      beam(rope, a, b, 0.05);
    });
  }
  return {
    enter() { NIGHT(k); k.makeWay('שמואל הדליק סירנה — מפנים לכם דרך', () => ph === 'drive' && dist(k.pos(), C2.stop) > 40); noTraffic(k, C2.stop); st.phase = 'drive'; },
    tick(dt) {
      t += dt;
      inside();
      const p = k.pos(), v = amb(k);
      if (!building && dist(p, C2.stop) < 190) build();
      if (!w || !v) return 'hold';
      if (car && ph !== 'pull') { const c = k.V.get(car); if (c && dist(c, C) > 0.6) k.V.teleport(car, { x: C.x, z: C.z, heading: C.h }); }
      if (ph === 'drive') {
        if (stopped(k, C2.stop, 11)) {
          end = Math.abs(wrap(headingOf(C.x - v.x, C.z - v.z) - v.heading)) < Math.PI / 2 ? 1 : -1; // הפגוש שקרוב למכונית
          go('cable');
          const b = bumper(), at = rel2({ x: b.x, z: b.z, h: headingOf(C.x - v.x, C.z - v.z) }, 0, 0.7);
          hold = k.holdF({ at, r: 2.6, sec: 2.5, pose: 'work', label: 'לקשור את הכבל לאמבולנס', onProgress: () => { if (!shot) shoot(); }, onDone: () => { go('throw'); rope.visible = true; fly = 0; k.pose('pull'); k.lock(true); N.wave('m22_driver', false); } });
          hold.at = at;
        }
      } else if (ph === 'cable') { if (shot && !hold.on) { shot = false; k.cam(null); k.cinema(false); } if (dist(p, C2.stop) > 60) { go('drive'); hold = null; } }
      else if (ph === 'throw') { fly = clamp(t / 1.1, 0, 1); if (t > 1.2 && !st.caught) { st.caught = true; N.gesture('m22_driver', 'brace', 2); k.note('הנהג תפס וקשר. עכשיו לאחור — לאט!'); } if (t > 2.6) { shot = false; k.cam(null); k.cinema(false); k.pose(null); k.lock(false); const a = bumper(), b = hook(); Lc = Math.hypot(a.x - b.x, a.z - b.z) + 0.4; d0 = w.depthAt(C.x, C.z); go('pull'); } }
      else if (ph === 'pull') {
        const a = bumper(), b = hook(), d = Math.hypot(a.x - b.x, a.z - b.z);
        if (p.vid === v.id) slow(k, v.id, d > Lc - 0.3 ? 3 : 6);
        if (d > Lc) {
          const m = Math.min(d - Lc, 0.12), ux = (a.x - b.x) / d, uz = (a.z - b.z) / d, x0 = C.x, z0 = C.z;
          C.x += ux * m; C.z += uz * m; C.h += wrap(headingOf(-ux, -uz) - C.h) * 0.02;
          k.V.teleport(car, { x: C.x, z: C.z, heading: C.h });
          if ((st.wk = (st.wk || 0) + dt) > 0.07 && dist(C, { x: x0, z: z0 }) > 0.005) { st.wk = 0; const y = k.ground(C.x, C.z) + w.depthAt(C.x, C.z); w.S.burst(C.x + ux * 1.9, y, C.z + uz * 1.9, 3, 1.8, 2, 1.6, headingOf(ux, uz)); w.S.ring(C.x, y, C.z, 2.2, 0.25, 1.2); }
        }
        st.pct = Math.round(clamp(1 - (w.depthAt(C.x, C.z) - OUT) / Math.max(0.1, d0 - OUT), 0, 1) * 100);
        if (w.depthAt(C.x, C.z) < OUT + 0.01) {
          rope.visible = false; k.sound('cheer');
          const q = rel2(C, 1.7, -0.4);
          N.follow('m22_driver', null); person(k, 'm22_driver', { x: q.x, z: q.z, h: wrap(C.h + Math.PI) }, { look: DRIVER2, keep: true });
          k.say(L(['m22.08', 'm22.09']), 'scene');
          up = boarding(k, ['m22_driver']); go('board');
        }
      } else if (ph === 'board' && up(dt)) return 'done';
      return 'hold';
    },
    interact: () => (ph === 'cable' && hold ? hold.press() : false),
    target() {
      if (ph === 'drive') return { ...C2.stop, radius: 11, label: 'לפני המעבר התחתון' };
      if (ph === 'cable') return hold && !hold.near() ? { x: hold.at.x, z: hold.at.z, radius: 1.6, label: 'וו הגרירה של האמבולנס' } : null;
      if (ph === 'pull') return { ...C2.back, radius: 5, label: 'לאחור, החוצה מהמים' };
      return null;
    },
    objective() {
      if (ph === 'drive') return s.objective + (dist(k.pos(), C2.stop) < 70 ? ' · עצור לפני המים, לא להיכנס' : '');
      if (ph === 'cable') return hold.objective() || 'לך אל וו הגרירה של האמבולנס';
      if (ph === 'throw') return 'זורקים את הכבל לנהג…';
      if (ph === 'pull') return `סע לאחור (חץ למטה) ומשוך את המכונית החוצה · ${st.pct || 0}%`;
      return 'הנהג עולה — רגע אחד';
    },
  };
}

// קריאה 3: אבא וילדה עטופה בשמיכה בפתח הסמטה, ליד הנהר. כשהם עולים המים סוגרים את הדרך
// רחוב הלבנה, 60 מ' מהנהר (955 מ' בכביש מבית החולים). a — רדוד ליד האבא, b — הקשת הקצרה אל שדרות הנביאים, שמתמלאת: ממשיכים ישר לצומת הבא (אותו אורך)
const C3 = { a: [[2856, 1833.6], [2884, 1842], [2912, 1847.8]], b: [[2881.5, 1472], [2860, 1459.2], [2838, 1446]], stop: { x: 2885, z: 1842 }, dad: { x: 2888.2, z: 1834.4, h: 3.3 }, mid: { x: 2884, z: 1842 } };
function bundle(k) {
  const g = new THREE.Group(), S = shapes();
  S.ball(0.24, 0x8fb7d9, 0, 0, 0, 0.72); S.ball(0.17, 0x9cc3e2, -0.27, 0.05, 0, 0.8); S.ball(0.18, 0x86add0, 0.27, -0.03, 0, 0.75); S.box(0.5, 0.03, 0.34, 0xf0f3f5, 0.02, 0.13, 0.02, 0.1, 0.2);
  g.add(S.mesh()); k.add(g);
  k.onFrame(() => { const n = k.get('m22_father'); g.visible = !!n && n.visible !== false; if (!n) return; const h = n.heading, sit = n.state === 'sit'; g.position.set(n.x + fx(h) * 0.3, n.y + (sit ? 0.86 : 1.12), n.z + fz(h) * 0.3); g.rotation.set(0, -h, 0); });
  return g;
}
const closedWater = (w) => w.flood({ path: C3.b, w: 18, level: 0.72, ramp: 9, rampW: 4 });
function stageCall3(k) {
  const { st, s, E, N } = k, DAD = 'm22_father';
  const inside = aboard(k, []), doors = rearDoors(k);
  let ph = 'drive', w = null, building = false, f = null, t = 0, ready = false;
  const go = (p) => { ph = st.phase = p; t = 0; if (p === 'wade') st.req = { foot: true }; else if (p === 'reach') st.req = null; else delete st.req; k.dirty(); };
  const pose = () => { const v = amb(k); return { x: v.x, z: v.z, h: v.heading, L: ((k.V.spec(v.type) || {}).len || 6) / 2 }; };
  const rear = (r, fw) => { const a = pose(); return rel2(a, r, -a.L - fw); };
  return {
    enter() { NIGHT(k); k.makeWay('שמואל הדליק סירנה — מפנים לכם דרך', () => ph === 'drive' && dist(k.pos(), C3.stop) > 40); noTraffic(k, C3.stop); st.phase = 'drive'; },
    tick(dt) {
      t += dt;
      inside();
      const p = k.pos();
      if (!building && dist(p, C3.stop) < 180) {
        let q0 = null;
        building = true;
        spread(k, [
          () => { k.unlinger('m22.c3'); q0 = water(k, { onDeep: () => k.warn('עמוק מדי — חזור!') }); k.linger('m22.c3', C3.stop, 200, { tick: q0.drain }); },
          () => { f = q0.flood({ path: C3.a, w: 20, level: 0.2, ramp: 6, rampW: 4 }); },
          () => reflections(k, q0, C3.mid),
          () => floaters(k, q0, [['chair', 2894, 1846], ['crate', 2876, 1841.5], ['bin', 2901, 1844]]),
          () => person(k, DAD, C3.dad, { look: WHO[DAD], keep: true }),
          () => { const b = bundle(k); k.onDispose(() => b.removeFromParent()); k.add(lightPool(E, C3.dad.x, C3.dad.z, 6)); N.wave(DAD, true); },
        ], () => { w = q0; });
      }
      if (!w || !amb(k)) return 'hold';
      if (ph === 'drive') {
        k.look(DAD, p);
        if (stopped(k, C3.stop, 13)) {
          go('wade'); doors(true); N.wave(DAD, false); N.alight('shmuel', { stay: true });
          N.gesture(DAD, 'hold', 120); // מחזיק את הילדה בשתי ידיים. קודם הידיים היו תלויות והשמיכה ריחפה לפניו
          // האבא יוצא מהסמטה אל המים, עד הדלתות האחוריות
          k.walk(DAD, [rear(-2.6, 1.2), rear(-0.35, 1.5)], { then: () => { ready = true; } }); k.after(11, () => { ready = true; });
          const a = pose(), c = rel2(a, 0, -a.L - 1.6); k.add(lightPool(E, c.x, c.z, 4.5, k.ground(c.x, c.z) + 0.24));
        }
      } else if (ph === 'wade') { if (dist(p, C3.stop) > 90) { go('drive'); ready = false; const v = amb(k); if (v) { if (riding(k, 'shmuel')) unride(k, 'shmuel'); seatIn(k, 'shmuel', v.id, true); } } else k.look(DAD, p); }
      else if (ph === 'reach') {
        const o = riding(k, DAD);
        if (t > 3.4 && !o) { k.pose(null); seatIn(k, DAD, amb(k).id, false); }
        if ((o && o.phase === 'in' && t > 4.6) || t > 13) {
          if (!o || o.phase !== 'in') { if (o) unride(k, DAD); seatIn(k, DAD, amb(k).id, true); }
          doors(false); k.pose(null); k.cam(null); k.cinema(false); k.lock(false);
          return 'done';
        }
      }
      return 'hold';
    },
    interact() {
      const c = ph === 'wade' && rear(0.5, 1.5);
      if (!c || !ready || k.pos().vid || dist(k.pos(), c) > 2.8) return false;
      go('reach'); k.lock(true); k.cinema(true);
      // המצלמה מאחורי האמבולנס: האבא והילדה בפרופיל, יוסף מולם, ושמואל ביניהם ליד התא המואר, עם הפנים אליה
      const m = rear(0.95, 1.7), n = rear(-0.75, 1.75), y = k.ground(n.x, n.z), cam = rear(-0.35, 5.3), l = rear(0.05, 1.2), sm = rear(0.3, 0.75), hs = headingOf(n.x - sm.x, n.z - sm.z);
      if (riding(k, 'shmuel')) unride(k, 'shmuel');
      person(k, 'shmuel', { x: sm.x, z: sm.z, h: hs }, { keep: true }); k.look('shmuel', { x: n.x, z: n.z });
      if (k.P.guide) k.P.guide({ x: m.x, z: m.z, heading: headingOf(n.x - m.x, n.z - m.z) });
      person(k, DAD, { x: n.x, z: n.z, h: wrap(pose().h + Math.PI / 2 - 0.25) }, { look: WHO[DAD], keep: true }); // בפרופיל למצלמה, השמיכה נראית
      k.pose('give'); k.look(DAD, { x: m.x, z: m.z }); N.gesture(DAD, 'hold', 30);
      k.cam({ x: cam.x, y: y + 1.75, z: cam.z, lx: l.x, ly: y + 1.2, lz: l.z, fov: 40, sec: 14, hold: true });
      w.rise(f, 0.4, 5); k.sound('splashBig');
      k.say(s.lines, 'scene');
      return true;
    },
    target() {
      if (ph === 'drive') return { ...C3.stop, radius: 13, label: 'האבא והילדה' };
      if (ph === 'wade') { const c = rear(0.5, 1.5); return dist(k.pos(), c) <= 2.2 ? null : { x: c.x, z: c.z, radius: 1.8, label: 'הדלתות האחוריות' }; }
      return null;
    },
    objective: () => (ph === 'drive' ? s.objective + (dist(k.pos(), C3.stop) < 60 ? ' · עצור לידם' : '') : ph === 'reach' ? 'לאט… עוד צעד' : dist(k.pos(), rear(0.5, 1.5)) > 2.8 ? 'לך אל הדלתות האחוריות' : ready ? F_KEY + 'תן יד לאבא' : 'הוא מגיע דרך המים…'),
  };
}

// למיון. s.riders — מי באמבולנס, s.via — נקודה בדרך היבשה (הדרך הקצרה מוצפת), s.time — שניות
// enterER — הנקודה היחידה שבה מטופל נכנס למיון: הולכים פנימה דרך הדלת. כשיש חדרים אמיתיים (מכונה 62), זו הדלת שלהם,
// ומי שנכנס אחריהם בהליכה מוצא את המטופלים בפנים
// מיטה 6 במיון (מערכת הצירים של rooms/hospital.js): הזקן שוכב, האחרים לידו
const BED6 = { m22_elder: { x: 29.85, z: -27.47, y: 0.56, yaw: Math.PI, lie: true }, m22_driver: { x: 27.6, z: -25.4, yaw: 0 }, m22_father: { x: 28.8, z: -25.9, yaw: Math.PI } };
export function enterER(k, er, ids, o = {}) {
  const { N } = k, D = er.D, doc = 'm22_doc', bed = ids.includes('m22_elder') ? 'm22_elder' : null, inward = wrap(D.h + Math.PI), doors = rearDoors(k);
  let G = { ...rel2(D, -1.6, 5), h: D.h }, go = 0, ph = 'wait', t = 0, hat = null, waver = null;
  // האלונקה
  const S = shapes(), g = new THREE.Group();
  S.box(0.64, 0.06, 1.95, 0xc3c7cb, 0, 0.62, 0); S.box(0.6, 0.1, 1.86, 0xe8742a, 0, 0.7, 0); S.box(0.52, 0.1, 0.36, 0xf4f4f0, 0, 0.79, 0.72);
  for (const a of [-0.27, 0.27]) for (const b of [-0.8, 0.8]) { S.box(0.04, 0.55, 0.04, 0xa9aeb3, a, 0.34, b); S.cyl(0.07, 0.07, 0.05, 0x1b1b1b, a, 0.07, b, 0, 0, Math.PI / 2, 8); }
  g.add(S.mesh()); k.add(g);
  person(k, doc, rel2(G, 0, -1.3), { look: DOCTOR });
  const place = () => { g.position.set(G.x, k.ground(G.x, G.z), G.z); g.rotation.y = -G.h; };
  place();
  // הרופא דוחף מאחור; בהמתנה — עומד ליד הראש. בלי אלונקה (הפעם השנייה) — הולך ליד האבא
  N.follow(doc, () => { const b = rel2(G, bed ? 0 : -0.75, -1.35); return { x: b.x, z: b.z, heading: G.h, state: go ? 'walk' : 'stand', speed: 1.4 }; });
  k.every(4, () => { if (ph !== 'wait' && ph !== 'done') k.alive(); });
  const T = {
    get done() { return ph === 'done'; },
    // צילום 1: הדלתות האחוריות נפתחות, המטופלים יורדים, הרופא מחכה להם
    start() {
      const v = amb(k), a = { x: v.x, z: v.z, h: v.heading }, L = ((k.V.spec(v.type) || {}).len || 6) / 2;
      ph = 'out'; t = 0; k.lock(true); k.cinema(true); doors(true);
      G = { ...rel2(a, -1.9, -L - 2.4), h: wrap(a.h + 0.5) }; place();
      const c = rel2(a, 3.6, -L - 4.6), l = rel2(a, -0.3, -L - 0.9), y = k.ground(l.x, l.z);
      k.add(lightPool(k.E, l.x, l.z, 5));
      k.cam({ x: c.x, y: y + 2, z: c.z, lx: l.x, ly: y + 1.1, lz: l.z, fov: 46, sec: 9, hold: true });
      ids.forEach((id, j) => k.after(0.7 + j * 0.8, () => { backOut(k, id); k.keep(id); }));
    },
    tick(dt) {
      t += dt;
      if (ph === 'out') {
        const down = ids.every((id) => { const q = riding(k, id); return !q || q.phase === 'stood'; });
        if ((t > 3 && down) || t > 6.5) this.walkIn();
      } else if (ph === 'roll') {
        const q = rel2(D, 0, 0.4), d = dist(G, q);
        if (d > 0.15) { const h = headingOf(q.x - G.x, q.z - G.z), m = Math.min(d, 1.45 * dt); G.h += wrap(h - G.h) * Math.min(1, dt * 4); G.x += fx(h) * m; G.z += fz(h) * m; place(); }
        if (d <= 0.15 || t > 9) this.inside();
      } else if (ph === 'hat' && t > 4.2 && (!k.busy() || t > 26)) this.end();
      else if (ph === 'wave' && t > 2.4 && (!k.busy() || t > 8)) { N.wave(waver, false); k.gone(waver); er.open(false); this.end(); }
    },
    // צילום 2: האלונקה, הרופא והדלת המוארת
    walkIn() {
      ph = 'roll'; t = 0; go = 1; doors(false); er.open(true);
      G = { ...rel2(D, -0.5, 7.4), h: inward }; g.visible = !!bed; place();
      let j = 0;
      for (const id of ids) {
        unride(k, id);
        if (id === bed) N.follow(id, () => ({ x: G.x, y: k.ground(G.x, G.z) + 0.34, z: G.z, heading: G.h, state: 'sit' }));
        else { const a = rel2(D, bed ? 0.75 + j : 0.35, bed ? 7 : 7.2); person(k, id, { ...a, h: inward }, { look: WHO[id], keep: true }); k.walk(id, [rel2(D, bed ? 0.7 : 0.3, 3), rel2(D, 0.2, 0.7)]); j++; }
      }
      const a = rel2(D, 5.2, 9.4), b = rel2(D, 3.3, 7.4), l = rel2(D, -0.3, 4.6), m = rel2(D, 0, 1.6), y = er.y;
      k.dolly({ x: a.x, y: y + 1.9, z: a.z, lx: l.x, ly: y + 1.15, lz: l.z, fov: 46 }, { x: b.x, y: y + 1.7, z: b.z, lx: m.x, ly: y + 1.25, lz: m.z, fov: 42 }, 5);
    },
    inside() {
      CREW.off.push(onRoom(k.E, 'hospital', (R) => ids.forEach((id) => R.addPerson({ id, role: id === 'm22_elder' ? 'elder' : 'visitor', look: WHO[id], room: 'er', at: BED6[id], lines: ['תודה, צוות טורבו.'] }))));
      // האלונקה כבר בפנים. מי שהלך על הרגליים נעצר בפתח, מסתובב ומנופף — לא נשארים עם דלת ריקה
      const w = o.last ? null : ids.find((id) => id !== bed);
      for (const id of [...ids, doc]) { BACK.delete(id); N.follow(id, null); if (id !== w) k.gone(id); }
      g.visible = false;
      if (o.then) o.then();
      if (w) {
        ph = 'wave'; t = 0; waver = w;
        const a = { ...rel2(D, 0.2, 3), h: D.h }, c = rel2(D, 1.3, 6.4), y = er.y;
        person(k, w, a, { look: WHO[w], keep: true }); N.wave(w, true); k.look(w, c);
        k.cam({ x: c.x, y: y + 1.6, z: c.z, lx: a.x, ly: y + 1.35, lz: a.z, fov: 40, sec: 9, hold: true });
        if (o.lines) k.say(o.lines, 'scene');
        return;
      }
      er.open(false);
      if (o.last) this.hatOff(); else this.end();
    },
    // צילום 3, רק בסוף המשמרת: שמואל מול הדלת, מוריד את הכובע אל הלב ומחייך
    hatOff() {
      ph = 'hat'; t = 0;
      const a = { ...rel2(D, 1.5, 3), h: wrap(D.h + 0.12) }, c = rel2(D, 1, 5.3), y = k.ground(a.x, a.z);
      if (k.N.riding('shmuel')) k.N.unride('shmuel');
      person(k, 'shmuel', a, { keep: true }); k.look('shmuel', { x: c.x, z: c.z });
      const S = shapes(); S.cyl(0.115, 0.13, 0.14, 0xf0b81e, 0, 0.07, 0, 0, 0, 0, 12); S.cyl(0.21, 0.23, 0.025, 0xe3a812, 0, 0.012, 0, 0, 0, 0, 14); S.cyl(0.133, 0.135, 0.035, 0xc8352c, 0, 0.03, 0, 0, 0, 0, 12);
      hat = new THREE.Group(); hat.add(S.mesh()); k.add(hat);
      const top = rel2(a, 0, -0.01), chest = rel2(a, 0.13, 0.25);
      k.onFrame(() => { const e = smooth((t - 1.1) / 0.9), n = k.get('shmuel'); hat.visible = !!n; hat.position.set(top.x + (chest.x - top.x) * e, y + 1.735 + (1.17 - 1.735) * e + Math.sin(e * Math.PI) * 0.12, top.z + (chest.z - top.z) * e); hat.rotation.set(0, -a.h, 0); hat.rotateX(-e * 1.35); });
      k.after(1, () => k.N.gesture('shmuel', 'thanks', 6));
      k.cam({ x: c.x, y: y + 1.62, z: c.z, lx: a.x, ly: y + 1.46, lz: a.z, fov: 32, sec: 10, hold: true });
      k.after(0.8, () => { k.say(o.lines, 'scene'); k.N.talk('shmuel', true); });
    },
    end() { if (o.last) k.N.talk('shmuel', false); ph = 'done'; k.cam(null); k.cinema(false); k.lock(false); },
  };
  return T;
}
function stageER(k) {
  const { st, s, N } = k, ids = s.riders || [];
  const inside = aboard(k, ids);
  let ph = 'drive', w = null, er = null, T = null, via = s.via || null, t = 0, left = s.time || 0, bun = null;
  const go = (p) => { ph = st.phase = p; t = 0; if (p !== 'drive') st.req = null; k.dirty(); };
  return {
    enter() { NIGHT(k); k.makeWay('שמואל הדליק סירנה — מפנים לכם דרך', () => ph === 'drive' && dist(k.pos(), HOSP) > 40); noTraffic(k, HOSP.stop, 14); st.phase = 'drive'; if (ids.includes('m22_father')) bun = bundle(k); },
    tick(dt) {
      t += dt;
      const p = k.pos();
      inside();
      if (!w && s.flood && dist(p, s.flood === 'under' ? C2.car : { x: C3.b[1][0], z: C3.b[1][1] }) < 200) {
        w = water(k, { onDeep: () => { left -= 12; k.warn('עמוק מדי — המנוע נחנק! 12 שניות אבדו. חזור לדרך היבשה'); } });
        // המעבר התחתון: המים של הקריאה הקודמת עוד שם — נוסעים ליד אותם מים, לא בונים שוב
        const was = s.flood === 'under' && k.lingering('m22.c2');
        if (was) w.adopt(was.data.flood); else { if (s.flood === 'under') underWater(w, k); else closedWater(w); reflections(k, w, s.flood === 'under' ? C2.stop : { x: C3.b[1][0], z: C3.b[1][1] }); }
        if (s.flood !== 'under') { const S = shapes(), c = { x: C3.b[0][0], z: C3.b[0][1] }, l = { x: C3.b[1][0], z: C3.b[1][1] }; workLight(k, S, rel2({ ...c, h: headingOf(l.x - c.x, l.z - c.z) }, 7, 4), l, 10, k.ground(l.x, l.z) + 0.75); k.add(S.mesh()); floaters(k, w, [['crate', 2866, 1463], ['bin', 2856, 1455]]); }
      }
      if (ph === 'drive') {
        left -= dt;
        if (s.time && left <= 0) return { fail: 'time' };
        if (via && (dist(p, via) < (via.r || 25) || dist(p, HOSP) < 160)) { via = null; k.dirty(); }
        if (!er && dist(p, HOSP) < 190) { er = erOn(k); k.after(0.1, () => { T = enterER(k, er, ids, { last: !!s.last, lines: s.lines, then: () => { if (bun) bun.visible = false; } }); }); }
        if (T && stopped(k, HOSP.stop, 11)) { T.start(); go('enter'); }
        return 'hold';
      }
      T.tick(dt);
      if (T.done && ph === 'enter') { go('bye'); if (s.done) k.note(s.done); if (s.last) N.wave('shmuel', true); }
      if (ph === 'bye' && t > 0.8) return 'done';
      return 'hold';
    },
    target() {
      if (ph !== 'drive') return null;
      return via ? { x: via.x, z: via.z, radius: via.r || 25, label: 'הדרך היבשה' } : { ...HOSP.stop, radius: 11, label: 'כניסת המיון' };
    },
    objective() {
      if (ph === 'drive') return `${via && s.viaText ? s.viaText : s.objective}${s.time ? ' · ' + fmtTime(left) : ''}${dist(k.pos(), HOSP) < 60 ? ' · עצור מול הכניסה' : ''}`;
      return ph === 'enter' ? 'הרופא לוקח אותם פנימה' : 'נמסרו למיון';
    },
    timeLeft: () => (ph === 'drive' && s.time ? Math.max(0, left) : null),
  };
}

export const STAGES = {
  'm21.sacks': stageSacks,
  'm21.power': stagePower,
  'm22.meet': stageMeet,
  'm22.call1': stageCall1,
  'm22.call2': stageCall2,
  'm22.call3': stageCall3,
  'm22.er': stageER,
};
