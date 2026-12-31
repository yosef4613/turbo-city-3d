// הסירות העוגנות, כשלא נוגעים בהן (r5-boats): כל הסירות למכירה והסירות של השחקן — רשת אחת, קריאת ציור אחת במקום 5 לכל סירה.
// מערך האינדקסים נבנה מחדש רק כשמשהו משתנה: איזו סירה קרובה, איזו מחוץ לתמונה, ואיזו הוחלפה ברכב האמיתי.
// הגאומטריה היא של הסירה האמיתית (vehicles.boatGeo), בצבעי קודקוד; ההתנודה — אותה נוסחה של הסירה הקשורה (vehicles.bobAt), מהמעבד, ב-uniform
// לכל סירה — כך שכשהסירה האמיתית מחליפה את התמונה (עולים, F, עבודה) אין קפיצה. בלי המשולשים הזעירים (ידיות, ברגים): רואים אותם כשהסירה האמיתית מגיעה. רחוק מ-NEAR — גם בלי הפרטים הקטנים.
import * as THREE from 'three';
import { berthPose } from './berths.js';

const MAX = 24, SHOWN = 800; // מ' מהמזח: מעבר לזה הסירות לא מצוירות (מכיכר העיר הבניינים מסתירים אותן, והמשולשים נספרו)
// ארבע רמות פירוט לכל סירה: [עד כמה מ' מהמצלמה, מ"ר — משולש קטן מזה לא נכנס]. הסירה האמיתית, על כל פרטיה, מגיעה כשנוגעים בה (F / E)
// עמוד דק של גג (צלע אנכית ארוכה מהמספר השלישי) נשאר תמיד — אחרת הגג מרחף
const LEVELS = [[10, 0.0025, 0.5], [36, 0.013, 0.8], [260, 0.032, 1.1], [Infinity, 0.11, 1.6]];
const lin = (hex, c = new THREE.Color()) => { c.set(hex); return [c.r, c.g, c.b]; };

// הסירה → מערכים מקומיים: מקום, נורמל, צבע, מבריק. במערכים בגודל קבוע: ברשימות שגדלות סירה אחת הקצתה עד 20 מ"ב
function flat(G, hull) {
  const H = lin(hull), GL = lin('#31444f'), size = (g) => (g ? (g.index ? g.index.count : g.attributes.position.count) * 3 : 0), total = size(G.shell) + size(G.detail) + size(G.glass) + (G.sail ? size(G.sail.geo) : 0);
  const out = { p: new Float64Array(total), n: new Float64Array(total), c: new Float64Array(total), keep: Infinity }, tmp = [0, 0, 0]; let o = 0;
  const add = (g, colOf) => {
    if (!g) return;
    const P = g.attributes.position, N = g.attributes.normal, I = g.index, cnt = I ? I.count : P.count;
    for (let k = 0; k < cnt; k++, o += 3) { const i = I ? I.getX(k) : k; out.p[o] = P.getX(i); out.p[o + 1] = P.getY(i); out.p[o + 2] = P.getZ(i); out.n[o] = N.getX(i); out.n[o + 1] = N.getY(i); out.n[o + 2] = N.getZ(i); const c = colOf(i); out.c[o] = c[0]; out.c[o + 1] = c[1]; out.c[o + 2] = c[2]; }
  };
  const S = G.shell, ap = S && S.attributes.aPaint, ao = S && S.attributes.aAO;
  add(S, (i) => { const m = ap ? ap.getW(i) : 1, q = ao ? ao.getX(i) : 1; for (let k = 0; k < 3; k++) { const b = ap ? ap.getComponent(i, k) : 1; tmp[k] = b * (1 + (H[k] - 1) * m) * q; } return tmp; });
  add(G.detail, (i) => { const c = G.detail.attributes.color; tmp[0] = c.getX(i); tmp[1] = c.getY(i); tmp[2] = c.getZ(i); return tmp; });
  add(G.glass, () => GL);
  if (G.sail) { const n0 = out.keep = o, // המפרש — תמיד שלם
      c = G.sail.geo.attributes.color, q = G.sail.pivot; add(G.sail.geo, (i) => { tmp[0] = c.getX(i); tmp[1] = c.getY(i); tmp[2] = c.getZ(i); return tmp; }); for (let k = n0; k < o; k++) out.p[k] += q[(k - n0) % 3]; }
  return out;
}
function thin(f, min, post) {
  const P = f.p, on = new Uint8Array(P.length / 9); let n = 0;
  for (let k = 0, t = 0; k < P.length; k += 9, t++) {
    const ux = P[k + 3] - P[k], uy = P[k + 4] - P[k + 1], uz = P[k + 5] - P[k + 2], wx = P[k + 6] - P[k], wy = P[k + 7] - P[k + 1], wz = P[k + 8] - P[k + 2];
    if (k < f.keep && Math.max(Math.abs(uy), Math.abs(wy), Math.abs(uy - wy)) < post && Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2 < min) continue;
    on[t] = 1; n += 9;
  }
  const o = { p: new Float32Array(n), n: new Float32Array(n), c: new Float32Array(n) };
  for (let t = 0, d = 0; t < on.length; t++) if (on[t]) for (let k = t * 9, e = k + 9; k < e; k++, d++) { o.p[d] = P[k]; o.n[d] = f.n[k]; o.c[d] = f.c[k]; }
  return o;
}

export function createFleet({ call }) {
  const uP = { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, -50, 0, 0)) }, uR = { value: Array.from({ length: MAX }, () => new THREE.Vector4()) };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 });
  mat.name = 'boats-fleet';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBoatP = uP; sh.uniforms.uBoatR = uR;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float slot;
uniform vec4 uBoatP[${MAX}]; uniform vec4 uBoatR[${MAX}];
vec3 boatTurn(vec3 v, float h, float pitch, float roll) {
  float c = cos(roll), s = sin(roll); v = vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
  c = cos(pitch); s = sin(pitch); v = vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
  c = cos(-h); s = sin(-h); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  vec4 bP = uBoatP[int(slot + 0.5)], bR = uBoatR[int(slot + 0.5)];
  objectNormal = boatTurn(objectNormal, bP.w, bR.x, bR.y);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 qP = uBoatP[int(slot + 0.5)], qR = uBoatR[int(slot + 0.5)]; transformed = boatTurn(transformed, qP.w, qR.x, qR.y) + qP.xyz; }`);
  };
  mat.customProgramCacheKey = () => 'boats-fleet';
  const sphere = new THREE.Sphere(new THREE.Vector3(885, 1, 1050), 56);
  // גאומטריה ריקה עם כל התכונות: התוכניות נבנות במסך הטעינה (precompile) ולא כשהסירות הראשונות מגיעות
  const blank = () => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('slot', new THREE.BufferAttribute(new Float32Array(3), 1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(3), 1)); g.boundingSphere = sphere; return g; };
  const near = new THREE.Mesh(blank(), mat); near.name = 'boats-fleet'; near.castShadow = near.receiveShadow = true; near.matrixAutoUpdate = false; near.visible = false;
  const root = new THREE.Group(); root.name = 'boats-fleet-root'; root.add(near);
  const slots = []; // {key, sig, lod: [מערכים לכל רמה], at: [[תחילה, כמה] לכל רמה], hidden, lv: הרמה עכשיו (‎-1 — לא מצוירת)}
  let dirty = false, shape = true, job = null; // job — הסירה שנבנית עכשיו
  // הצל: חומר עומק רגיל לא מכיר את הסיבוב — מכינים אחד עם אותו שינוי
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (sh) => { mat.onBeforeCompile(sh); }; depth.customProgramCacheKey = () => 'boats-fleet-depth';
  near.customDepthMaterial = depth;

  // אילו סירות ובאיזו רמה → מערך האינדקסים
  function select() {
    const I = near.geometry.index, A = I.array; let n = 0;
    for (const q of slots) { if (!q || !q.at || q.hidden || q.lv < 0) continue; const [o, c] = q.at[q.lv]; for (let k = 0; k < c; k++) A[n++] = o + k; }
    near.geometry.setDrawRange(0, n); count = n;
    I.clearUpdateRanges(); I.addUpdateRange(0, n); I.needsUpdate = true;
    shape = false;
  }
  let count = 0;
  function rebuild() {
    dirty = false;
    let n = 0; for (const q of slots) if (q) for (const f of q.lod) n += f.p.length / 3;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n);
    let o = 0;
    slots.forEach((q, i) => { if (!q) return; q.at = q.lod.map((f) => { const c = f.p.length / 3; P.set(f.p, o * 3); N.set(f.n, o * 3); C.set(f.c, o * 3); S.fill(i, o, o + c); o += c; return [o - c, c]; }); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('slot', new THREE.BufferAttribute(S, 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(n), 1).setUsage(THREE.DynamicDrawUsage)); g.boundingSphere = sphere; near.geometry.dispose(); near.geometry = g;
    shape = true;
  }
  const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _s = new THREE.Sphere();
  // הרמה של כל סירה: לפי המרחק (עם 2 מ' של היסטרזה), וסירה מחוץ לתמונה לא מצוירת (קרובה — כן, בשביל הצל שלה)
  function levels(cam) {
    cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    const c = cam.position;
    for (const q of slots) {
      if (!q) continue;
      const d = Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - q.L * 0.35), was = q.lv < 0 ? 0 : q.lv;
      let lv = LEVELS.findIndex(([m], i) => d < m + (i === was ? 2 : 0));
      _s.center.set(q.x, 1.5, q.z); _s.radius = q.L * 0.6 + 4;
      if (d > 14 && !_f.intersectsSphere(_s)) lv = -1;
      if (lv !== q.lv) { q.lv = lv; shape = true; }
    }
  }
  const pose = { y: 0, pitch: 0, roll: 0 };
  return {
    root,
    // units — הסירות שצריכות תמונה: [{key, mdl, berth, color, custom, hidden}]. בונה סירה אחת בכל קריאה (בלי תקיעה)
    sync(units, all) {
      const keep = new Set(units.map((u) => u.key));
      slots.forEach((q, i) => { if (q && !keep.has(q.key)) { slots[i] = null; uP.value[i].y = -50; dirty = true; } });
      let made = 0;
      for (const u of units) {
        let i = slots.findIndex((q) => q && q.key === u.key);
        const sig = u.color + JSON.stringify(u.custom);
        if (i >= 0 && slots[i].sig === sig) { if (slots[i].hidden !== !!u.hidden) { slots[i].hidden = !!u.hidden; shape = true; } continue; }
        if (made && !all) continue;
        // סירה חדשה — בשלוש קריאות: הדגם, הפירוק למשולשים, ורמות הפירוט (הכול יחד — 8–18 מ"ש בפריים אחד בנסיעה). צבע חדש לסירה שכבר כאן, והכנה מראש — מיד
        const whole = all || i >= 0;
        if (!job || job.key !== u.key || job.sig !== sig) { const G = call('vehicles', 'boatGeo', u.mdl.vtype, u.custom); if (!G) continue; job = { key: u.key, sig, G, f: null }; if (!whole) { made++; continue; } }
        if (!job.f) { job.f = flat(job.G, u.color); if (!whole) { made++; continue; } }
        made++;
        if (i < 0) { i = slots.findIndex((q) => !q); if (i < 0) i = slots.length; if (i >= MAX) { job = null; continue; } }
        const f = job.f, p = berthPose(u.berth, u.mdl.len);
        slots[i] = { key: u.key, sig, lod: LEVELS.map(([, m, e]) => thin(f, m, e)), at: null, lv: 0, hidden: !!u.hidden, x: p.x, z: p.z, h: p.heading, L: u.mdl.len, B: u.mdl.beam, ph: u.berth.n * 1.7 + (u.berth.side > 0 ? 3 : 0) };
        dirty = true; job = null;
      }
      return { ready: units.every((u) => slots.some((q) => q && q.key === u.key)), made };
    },
    has: (key) => slots.some((q) => q && q.key === key && q.at),
    ph: (b) => b.n * 1.7 + (b.side > 0 ? 3 : 0),
    frame(cam, made) {
      const p = cam && cam.position, d = p ? Math.hypot(p.x - 888, p.z - 1050) : 0;
      if (d > SHOWN || !slots.length) { near.visible = false; return; }
      if (dirty && !made) rebuild();
      if (cam) levels(cam);
      if (shape && near.geometry.index.array.length > 3) select();
      near.visible = count > 0;
      if (d > 420) return; // רחוק: בלי עדכון ההתנודה
      slots.forEach((q, i) => { if (!q) return; call('vehicles', 'bobAt', q.x, q.z, q.h, q.L, q.B, q.ph, pose); uP.value[i].set(q.x, pose.y, q.z, q.h); uR.value[i].set(pose.pitch, pose.roll, 0, 0); });
    },
    info: () => ({ boats: slots.filter(Boolean).length, near: near.visible, tris: count / 3, lv: slots.map((q) => (q ? q.lv : null)) }),
    dispose() { near.geometry.dispose(); mat.dispose(); depth.dispose(); },
  };
}
