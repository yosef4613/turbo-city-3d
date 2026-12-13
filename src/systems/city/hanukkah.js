// חנוכה בעיר (גרסה 2, דף הבחירות: "חנוכיות בחלונות בלילה, חנוכייה גדולה בכיכר"): פעיל רק בימי חנוכה —
// לפי src/shared/hanukkah.js (התאריך העברי האמיתי במחשב; ?hanukkah=N לכפייה). מחוץ לחנוכה — לא נבנה כלום (אפס עלות).
//  • חנוכיות בחלונות: במבני מגורים (בית, דירות, אבן, לבן, האי) — על אדן של חלון אמיתי בקיר הפונה לרחוב (אותה רשת
//    חלונות של השיידר: מפרץ = round(L / bay), קומה = flH, האדן ב-0.26 מהקומה — city/materials.js). דולקים רק בלילה,
//    מספר הנרות לפי הלילה + שמש. ציור זול: גוף החנוכייה — InstancedMesh אחד; הלהבות והאור החם סביבן — InstancedMesh
//    שני (שיידר אחד, חיבור אור). עד 360 חנוכיות הקרובות למצלמה (מתעדכן פעם בשנייה / כשזזים 25 מ').
//  • חנוכייה גדולה בכיכר העיר (city_square), מצפון למזרקה: קנים אלכסוניים ישרים, 8 נרות בשורה ושמש גבוה באמצע;
//    דולקת בלילה לפי הלילה. רשת אחת (צבע קודקוד) + להבות באותו שיידר.
// נקודת החיבור לבניינים (כדי שלא נצטרך לגעת בהם כשהם משתנים): אם buildings.js (או כל בונה) ממלא את env.windowSills —
//   [{ x, y, z, yaw, id? }] — אדן חלון של מגורים בקיר הפונה לרחוב: (x,z) מרכז האדן על פני הקיר, y גובה האדן, yaw = atan2(nx, nz)
//   של הנורמל החוצה — החנוכיות יושבות בדיוק שם (נבחר בערך חצי, לפי id). בלי זה — windowSpots() למטה, שמחשבת את אותה רשת
//   חלונות מ-world.buildings ומ-STYLE (מפרץ, קומה) כמו buildings.js היום.
// החיבור — שורה אחת ב-city/index.js (כמו המותגים): lm = (await import('./hanukkah.js')).withHanukkah(lm, { world, env, ctx });
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hanukkahNight } from '../../shared/hanukkah.js';
import * as BLD from './buildings.js';
// רשת החלונות של buildings.js (מפרץ / גובה קומה) — מהקובץ אם הוא מייצא STYLE, אחרת העותק כאן (לא תלויים בשינויים בבניינים)
const STYLE = BLD.STYLE || {
  stone: { bay: 2.6, flH: 3.2 }, white: { bay: 3.0, flH: 3.1 }, house: { bay: 2.8, flH: 3.0 }, apartment: { bay: 3.0, flH: 3.0 }, fisher: { bay: 2.6, flH: 2.9 },
};
const LANDMARK_STYLES = BLD.LANDMARK_STYLES || new Set();
const ringArea = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
const normRing = BLD.normRing || ((poly) => { const p = poly.map((q) => [q[0], q[1]]); return ringArea(p) < 0 ? p.reverse() : p; });
import { hash1 } from './geo.js';

const STYLES = new Set(['house', 'apartment', 'stone', 'white', 'fisher']);
const MAXM = 360;
const WS = 1.35;            // חנוכיית חלון קצת גדולה מהמציאות — שתיראה מהרחוב          // חנוכיות בחלונות שמוצגות בבת אחת
const RANGE = 380;         // מטרים מהמצלמה
const SLOT = [-0.25, -0.195, -0.14, -0.085, 0.085, 0.14, 0.195, 0.25]; // 8 הנרות (מקומי, X), השמש באמצע
const CUP_Y = 0.27, SHAMASH_Y = 0.335;
const BIG = { slot: [-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2], cupY: 4.6, shamashY: 5.25, ped: 0.9 };

const VERT = `
attribute float aPh; attribute float aKind;
uniform float uTime;
varying vec2 vUv; varying float vKind; varying float vPh;
void main(){
  vUv = uv; vKind = aKind; vPh = aPh;
  vec3 p = position;
  if (aKind < 0.5) { float f = 1.0 + 0.16 * sin(uTime * 9.0 + aPh * 6.3) + 0.08 * sin(uTime * 23.0 + aPh * 17.0); p.y = (p.y + 0.5) * f - 0.5; p.x *= 1.0 + 0.1 * sin(uTime * 13.0 + aPh * 3.1); }
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
}`;
const FRAG = `
uniform float uTime; uniform float uOn;
varying vec2 vUv; varying float vKind; varying float vPh;
void main(){
  vec2 q = vUv * 2.0 - 1.0;
  vec3 c; float a;
  if (vKind < 0.5) {
    // להבה: טיפה (רחבה למטה, מחודדת למעלה), ליבה לבנה-צהובה, שוליים כתומים
    float y = vUv.y;
    float w = mix(0.95, 0.05, pow(y, 0.9)) * (0.55 + 0.45 * sin(min(1.0, y * 1.25) * 3.14159));
    float d = abs(q.x) / max(w, 0.02);
    float body = (1.0 - smoothstep(0.55, 1.0, d)) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.82, 1.0, y));
    float core = (1.0 - smoothstep(0.0, 0.55, d)) * smoothstep(0.05, 0.25, y) * (1.0 - smoothstep(0.45, 0.75, y));
    c = mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.93, 0.62), core) * (1.6 + 0.6 * core);
    a = body;
  } else {
    // אור חם סביב הנרות (הילה רכה, מהבהבת מעט)
    float r = length(q * vec2(1.0, 1.25));
    a = (pow(max(0.0, 1.0 - r), 2.2) * 0.75 + pow(max(0.0, 1.0 - r * 2.2), 2.0) * 0.6) * (0.9 + 0.1 * sin(uTime * 7.0 + vPh * 5.0));
    c = vec3(1.0, 0.58, 0.2) * 1.6;
  }
  a *= uOn;
  if (a < 0.003) discard;
  gl_FragColor = vec4(c * a, a);
  #include <colorspace_fragment>
}`;

function flameMaterial(time, on) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { uTime: time, uOn: on },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}

// גוף חנוכיית חלון (מקומי: הבסיס ב-y=0, הנרות לאורך X, החזית +Z)
function windowBody() {
  const parts = [];
  const box = (w, h, d, x, y, z) => parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  box(0.17, 0.025, 0.09, 0, 0.0125, 0);
  parts.push(new THREE.CylinderGeometry(0.012, 0.018, 0.2, 6).translate(0, 0.12, 0));
  box(0.56, 0.018, 0.028, 0, 0.225, 0);
  for (const x of SLOT) box(0.032, 0.035, 0.032, x, 0.25, 0);
  parts.push(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 5).translate(0, 0.27, 0));
  box(0.036, 0.035, 0.036, 0, SHAMASH_Y - 0.02, 0);
  for (const p of parts) { p.deleteAttribute('uv'); }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

// החנוכייה הגדולה (מקומי: +Z = החזית, אל המזרקה); צבע קודקוד: בסיס אבן, הגוף זהב
function bigBody() {
  const parts = [];
  const tint = (g, hex) => { const c = new THREE.Color(hex); const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const STONE = '#d9c7a3', GOLD = '#d6a93a';
  parts.push(tint(new THREE.BoxGeometry(1.6, BIG.ped, 1.6).translate(0, BIG.ped / 2, 0), STONE));
  parts.push(tint(new THREE.BoxGeometry(1.8, 0.12, 1.8).translate(0, BIG.ped + 0.06, 0), STONE));
  parts.push(tint(new THREE.CylinderGeometry(0.11, 0.16, BIG.shamashY - BIG.ped - 0.1, 10).translate(0, (BIG.shamashY + BIG.ped - 0.1) / 2, 0), GOLD));
  parts.push(tint(new THREE.CylinderGeometry(0.42, 0.55, 0.3, 12).translate(0, BIG.ped + 0.27, 0), GOLD));
  // הקנים: ישרים ואלכסוניים מהגזע אל שורת הנרות
  for (const x of BIG.slot) {
    const y0 = BIG.cupY - Math.abs(x) - 0.15, L = Math.hypot(x, BIG.cupY - y0);
    const arm = new THREE.BoxGeometry(L, 0.11, 0.11);
    arm.rotateZ(Math.atan2(BIG.cupY - y0, x));
    arm.translate(x / 2, (y0 + BIG.cupY) / 2, 0);
    parts.push(tint(arm, GOLD));
    parts.push(tint(new THREE.CylinderGeometry(0.15, 0.09, 0.22, 10).translate(x, BIG.cupY + 0.08, 0), GOLD));
  }
  parts.push(tint(new THREE.BoxGeometry(4.3, 0.08, 0.09).translate(0, BIG.cupY - 0.06, 0), GOLD));
  parts.push(tint(new THREE.CylinderGeometry(0.16, 0.1, 0.24, 10).translate(0, BIG.shamashY + 0.08, 0), GOLD));
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  g.computeVertexNormals();
  return g;
}

// נקודות החנוכיות בחלונות (לפי world.buildings ואותה רשת חלונות של buildings.js)
function windowSpots(world, env) {
  const out = [];
  for (const b of world.buildings || []) {
    if (!b.poly || b.poly.length < 3 || !STYLES.has(b.style) || LANDMARK_STYLES.has(b.style)) continue;
    if (b.use !== 'residential' && b.use !== 'mixed') continue;
    if (hash1(b.id * 7 + 3) > 0.5) continue;
    const st = STYLE[b.style];
    const ring = normRing(b.poly);
    const n = ring.length;
    let gMax = -Infinity;
    for (const p of ring) { const h = env.H(p[0], p[1]); if (h > gMax) gMax = h; }
    const y0 = gMax + 0.05;
    let sw = -1, bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 4) continue;
      const rd = env.roadDist((a[0] + c[0]) / 2 + ((c[1] - a[1]) / L) * 3, (a[1] + c[1]) / 2 - ((c[0] - a[0]) / L) * 3);
      if (rd && rd.dist < bestD) { bestD = rd.dist; sw = i; }
    }
    if (sw < 0 || bestD > 40) continue;
    const shop = b.use === 'mixed';
    const store = shop || ((b.style === 'apartment' || b.style === 'white' || b.style === 'stone') && (b.floors || 0) >= 3 && bestD < 9 && hash1(b.id * 53 + 1) < 0.4);
    const groundH = store ? 4.4 : 0;
    const roofCut = b.style === 'house' ? 3 : 0.9;
    const floorsN = Math.max(1, Math.floor((Math.max(3, b.h) - roofCut - groundH) / st.flH));
    const a = ring[sw], c = ring[(sw + 1) % n];
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    const nx = uz, nz = -ux; // החוצה (כמו wall() ב-buildings.js)
    const bays = Math.max(1, Math.round(L / st.bay));
    const cnt = b.style === 'house' || b.style === 'fisher' ? 1 : Math.min(4, 1 + Math.floor(floorsN / 2));
    const used = new Set();
    for (let j = 0; j < cnt; j++) {
      const f0 = groundH || floorsN < 2 ? 0 : 1;
      const f = f0 + Math.floor(hash1(b.id * 31 + j * 7) * Math.max(1, floorsN - f0));
      const k = bays >= 3 ? 1 + Math.floor(hash1(b.id * 17 + j * 13) * (bays - 2)) : Math.floor(bays / 2);
      if (used.has(f * 1000 + k) || f >= floorsN) continue;
      used.add(f * 1000 + k);
      const t = (k + 0.5) / bays;
      out.push({
        x: a[0] + (c[0] - a[0]) * t + nx * 0.1, z: a[1] + (c[1] - a[1]) * t + nz * 0.1,
        y: y0 + groundH + f * st.flH + 0.26 * st.flH, yaw: Math.atan2(nx, nz), ph: hash1(b.id * 3 + j),
      });
    }
  }
  return out;
}

export function withHanukkah(lm, { world, env, ctx }) {
  if (!lm) return lm;
  let night = 0;
  try { night = hanukkahNight(ctx.params); } catch { night = 0; }
  if (!night) { lm.hanukkah = { snapshot: () => ({ active: false, night: 0 }) }; return lm; }
  try {
    const group = new THREE.Group();
    group.name = 'hanukkah';
    const time = { value: 0 }, onW = { value: 0 }, onB = { value: 0 };
    const t0 = performance.now();
    const sills = Array.isArray(env.windowSills) ? env.windowSills : null;
    const spots = sills && sills.length
      ? sills.filter((p, i) => hash1((p.id ?? i) * 7 + 3) < 0.5 && Number.isFinite(p.x) && Number.isFinite(p.y)).map((p, i) => ({ x: p.x + Math.sin(p.yaw) * 0.1, y: p.y, z: p.z + Math.cos(p.yaw) * 0.1, yaw: p.yaw, ph: hash1((p.id ?? i) * 3) }))
      : windowSpots(world, env);
    const source = sills && sills.length ? 'windowSills' : 'grid';
    const flameGeo = new THREE.PlaneGeometry(1, 1);
    // --- חנוכיות בחלונות ---
    const bodyGeo = windowBody();
    const bodyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8a6a2c').multiplyScalar(0.7) });
    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, MAXM);
    const FMAX = MAXM * 10;
    const flames = new THREE.InstancedMesh(flameGeo, flameMaterial(time, onW), FMAX);
    const aPh = new THREE.InstancedBufferAttribute(new Float32Array(FMAX), 1), aKind = new THREE.InstancedBufferAttribute(new Float32Array(FMAX), 1);
    flames.geometry = flameGeo.clone();
    flames.geometry.setAttribute('aPh', aPh); flames.geometry.setAttribute('aKind', aKind);
    for (const m of [bodies, flames]) {
      m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.tcShadowSet = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.visible = false;
      group.add(m);
    }
    flames.renderOrder = 6;
    // --- החנוכייה הגדולה בכיכר ---
    const sq = (world.poi || []).find((p) => p.id === 'city_square');
    let big = null;
    if (sq) {
      const bx = sq.x, bz = sq.z - 23; // מצפון למזרקה (רדיוס 7.5), בתוך הרחבה
      const by = env.H(bx, bz);
      const mesh = new THREE.Mesh(bigBody(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.38 }));
      mesh.position.set(bx, by, bz);
      mesh.name = 'hanukkah-big';
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.tcShadowSet = true;
      mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      group.add(mesh);
      env.addCollider({ minX: bx - 0.9, maxX: bx + 0.9, minZ: bz - 0.9, maxZ: bz + 0.9, h: BIG.shamashY + 0.5, id: 'hanukkah', y0: by, y1: by + BIG.shamashY + 0.5 }, null);
      // הלהבות: לכל נר — שתי להבות מוצלבות והילה; השמש — אותו דבר
      const fl = new THREE.InstancedMesh(flameGeo.clone(), flameMaterial(time, onB), 9 * 3);
      const bPh = new THREE.InstancedBufferAttribute(new Float32Array(27), 1), bKind = new THREE.InstancedBufferAttribute(new Float32Array(27), 1);
      fl.geometry.setAttribute('aPh', bPh); fl.geometry.setAttribute('aKind', bKind);
      fl.frustumCulled = false; fl.castShadow = fl.receiveShadow = false; fl.userData.tcShadowSet = true; fl.renderOrder = 6; fl.count = 0;
      group.add(fl);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
      let k = 0;
      const put = (x, y, z, yaw, sx, sy, kind, ph) => { q.setFromAxisAngle(Y, yaw); m4.compose(p.set(x, y, z), q, s.set(sx, sy, 1)); fl.setMatrixAt(k, m4); bPh.array[k] = ph; bKind.array[k] = kind; k++; };
      // הסדר: לילה n — n הנרות הראשונים מימין (למי שעומד מול החנוכייה) + השמש. הקודם: השמש (3 מופעים), אחריו נר אחר נר
      const lights = [{ x: 0, y: BIG.shamashY }, ...BIG.slot.slice().reverse().map((x) => ({ x, y: BIG.cupY }))];
      lights.forEach((L, i) => {
        const yy = by + L.y + 0.2 + 0.27;
        put(bx + L.x, yy + 0.06, bz, 0, 0.34, 0.74, 0, i * 0.37);
        put(bx + L.x, yy + 0.06, bz, Math.PI / 2, 0.34, 0.74, 0, i * 0.37 + 0.2);
        put(bx + L.x, yy, bz + 0.05, 0, 1.5, 1.3, 1, i * 0.53);
      });
      fl.instanceMatrix.needsUpdate = true; bPh.needsUpdate = true; bKind.needsUpdate = true;
      big = { mesh, fl, x: bx, z: bz, y: by, lit: 0 };
    }
    env.extra.push(group);
    const buildMs = performance.now() - t0;

    // --- העדכון ---
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), sv = new THREE.Vector3(), pv = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const d2 = new Float32Array(spots.length), idx = new Int32Array(spots.length);
    let lastT = -1e9, lastX = 1e9, lastZ = 1e9, nightOn = false, shown = 0, flameN = 0, upd = 0, updMs = 0;
    const lit = night; // נרות לפי הלילה (בלי השמש)
    function rebuild(cx, cz) {
      const ta = performance.now();
      const R2 = RANGE * RANGE;
      let n = 0;
      for (let i = 0; i < spots.length; i++) {
        const dx = spots[i].x - cx, dz = spots[i].z - cz, d = dx * dx + dz * dz;
        if (d < R2) { d2[i] = d; idx[n++] = i; }
      }
      const list = Array.from(idx.subarray(0, n));
      if (n > MAXM) { list.sort((a, b) => d2[a] - d2[b]); list.length = MAXM; }
      let f = 0;
      for (let j = 0; j < list.length; j++) {
        const sp = spots[list[j]];
        q.setFromAxisAngle(Y, sp.yaw);
        m4.compose(pv.set(sp.x, sp.y, sp.z), q, s1.set(WS, WS, WS));
        bodies.setMatrixAt(j, m4);
        const cs = Math.cos(sp.yaw), sn = Math.sin(sp.yaw); // מקומי X → עולם (cos, -sin)
        const at = (lx, y, lz, sx, sy, kind, ph) => {
          lx *= WS; y *= WS; lz *= WS;
          m4.compose(pv.set(sp.x + lx * cs + lz * sn, sp.y + y, sp.z - lx * sn + lz * cs), q, sv.set(sx * WS, sy * WS, 1));
          flames.setMatrixAt(f, m4); aPh.array[f] = ph; aKind.array[f] = kind; f++;
        };
        at(0, SHAMASH_Y + 0.045, 0.01, 0.045, 0.095, 0, sp.ph * 7);
        for (let c = 0; c < lit; c++) at(SLOT[SLOT.length - 1 - c], CUP_Y + 0.045, 0.01, 0.042, 0.09, 0, sp.ph * 7 + c);
        at(0, 0.28, 0.04, 1.25, 0.8, 1, sp.ph * 5);
      }
      shown = list.length; flameN = f;
      bodies.count = shown; flames.count = f;
      bodies.instanceMatrix.needsUpdate = true; flames.instanceMatrix.needsUpdate = true;
      if (f) { aPh.needsUpdate = true; aKind.needsUpdate = true; }
      upd++; updMs = Math.max(updMs, performance.now() - ta);
    }

    const prevFrame = lm.frame;
    lm.frame = function (nt, t, cam) {
      if (prevFrame) prevFrame.call(lm, nt, t, cam);
      time.value = t;
      const on = (nt || 0) > 0.35;
      // החנוכייה הגדולה: הנרות לפי הלילה, רק בלילה
      if (big) {
        onB.value = on ? 1 : 0;
        big.fl.visible = on;
        big.fl.count = on ? 3 * (1 + lit) : 0;
        big.lit = on ? lit : 0;
      }
      if (on !== nightOn) { nightOn = on; bodies.visible = flames.visible = on; lastT = -1e9; if (!on) { bodies.count = flames.count = 0; shown = flameN = 0; } }
      onW.value = on ? 1 : 0;
      if (!on) return;
      const cx = cam ? cam.x : 2000, cz = cam ? cam.z : 2000;
      if (t - lastT > 1 || Math.abs(cx - lastX) + Math.abs(cz - lastZ) > 25 || t < lastT) { lastT = t; lastX = cx; lastZ = cz; rebuild(cx, cz); }
    };
    lm.hanukkah = {
      snapshot: () => ({
        active: true, night, spots: spots.length, source, on: nightOn, shown, flames: flameN,
        perMenorah: shown ? (flameN / shown) - 1 : 0, // נרות + שמש בכל חנוכייה (בלי ההילה)
        big: big ? { x: Math.round(big.x * 10) / 10, z: Math.round(big.z * 10) / 10, lit: big.lit, flames: big.fl.count } : null,
        buildMs: Math.round(buildMs * 10) / 10, updates: upd, updMaxMs: Math.round(updMs * 100) / 100,
      }),
      spotsNear: (x, z, r = 60) => spots.filter((p) => Math.hypot(p.x - x, p.z - z) < r).map((p) => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw })),
    };
    if (lm.done) lm.done.add('hanukkah');
  } catch (e) { ctx.warn('חנוכה בעיר: ' + (e && e.message)); lm.hanukkah = { snapshot: () => ({ active: false, night, error: String(e && e.message) }) }; }
  return lm;
}
