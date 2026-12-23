// הסירות העוגנות, כשלא נוגעים בהן (r5-boats): כל הסירות למכירה והסירות של השחקן — רשת אחת, קריאת ציור אחת במקום 5 לכל סירה.
// הגאומטריה היא של הסירה האמיתית (vehicles.boatGeo), בצבעי קודקוד; ההתנודה — אותה נוסחה של הסירה הקשורה (vehicles.bobAt), מהמעבד, ב-uniform
// לכל סירה — כך שכשהסירה האמיתית מחליפה את התמונה (עולים, F, עבודה) אין קפיצה. בלי המשולשים הזעירים (ידיות, ברגים): רואים אותם כשהסירה האמיתית מגיעה. רחוק מ-NEAR — גם בלי הפרטים הקטנים.
import * as THREE from 'three';
import { berthPose } from './berths.js';

const MAX = 24, NEAR = 38, SHOWN = 1500, TINY = 0.002, SMALL = 0.014; // מ"ר: משולש קטן מזה לא נראה מהמזח / מ-40 מ'
const lin = (hex, c = new THREE.Color()) => { c.set(hex); return [c.r, c.g, c.b]; };

// הסירה → מערכים מקומיים: מקום, נורמל, צבע, מבריק
function flat(G, hull) {
  const out = { p: [], n: [], c: [] }, H = lin(hull), GL = lin('#31444f');
  const add = (g, colOf) => {
    if (!g) return;
    const P = g.attributes.position, N = g.attributes.normal, I = g.index, cnt = I ? I.count : P.count;
    for (let k = 0; k < cnt; k++) { const i = I ? I.getX(k) : k; out.p.push(P.getX(i), P.getY(i), P.getZ(i)); out.n.push(N.getX(i), N.getY(i), N.getZ(i)); const c = colOf(i); out.c.push(c[0], c[1], c[2]); }
  };
  const S = G.shell, ap = S && S.attributes.aPaint, ao = S && S.attributes.aAO, tmp = [0, 0, 0];
  add(S, (i) => { const m = ap ? ap.getW(i) : 1, o = ao ? ao.getX(i) : 1; for (let k = 0; k < 3; k++) { const b = ap ? ap.getComponent(i, k) : 1; tmp[k] = b * (1 + (H[k] - 1) * m) * o; } return tmp; });
  add(G.detail, (i) => { const c = G.detail.attributes.color; tmp[0] = c.getX(i); tmp[1] = c.getY(i); tmp[2] = c.getZ(i); return tmp; });
  add(G.glass, () => GL);
  if (G.sail) { const n0 = out.p.length, c = G.sail.geo.attributes.color, q = G.sail.pivot; add(G.sail.geo, (i) => { tmp[0] = c.getX(i); tmp[1] = c.getY(i); tmp[2] = c.getZ(i); return tmp; }); for (let k = n0; k < out.p.length; k++) out.p[k] += q[(k - n0) % 3]; }
  return out;
}
function thin(f, min) {
  const o = { p: [], n: [], c: [] }, P = f.p;
  for (let k = 0; k < P.length; k += 9) {
    const ux = P[k + 3] - P[k], uy = P[k + 4] - P[k + 1], uz = P[k + 5] - P[k + 2], wx = P[k + 6] - P[k], wy = P[k + 7] - P[k + 1], wz = P[k + 8] - P[k + 2];
    if (Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2 < min) continue;
    for (let q = 0; q < 9; q++) { o.p.push(P[k + q]); o.n.push(f.n[k + q]); o.c.push(f.c[k + q]); }
  }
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
  // גאומטריה ריקה עם כל התכונות: התוכניות נבנות במסך הטעינה (precompile) ולא כשהסירות הראשונות מגיעות
  const blank = () => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['slot', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9 * n / 3), n)); g.addGroup(0, 3, 0); g.boundingSphere = sphere; return g; };
  const sphere = new THREE.Sphere(new THREE.Vector3(885, 1, 1050), 56);
  const mk = (name) => { const m = new THREE.Mesh(blank(), [mat]); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; return m; };
  const near = mk('boats-fleet'), far = mk('boats-fleet-far');
  far.castShadow = false; far.userData.shadow = false;
  const root = new THREE.Group(); root.name = 'boats-fleet-root'; root.add(near, far);
  const slots = []; // {key, sig, f, t, hidden, a: [תחילה, כמה] קרוב, b: רחוק}
  let dirty = false, shape = true;
  // הצל: חומר עומק רגיל לא מכיר את הסיבוב — מכינים אחד עם אותו שינוי
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (sh) => { mat.onBeforeCompile(sh); }; depth.customProgramCacheKey = () => 'boats-fleet-depth';
  near.customDepthMaterial = depth;

  function groups() { // סירה שהרכב האמיתי שלה בעולם — מדולגת
    for (const [m, k] of [[near, 'a'], [far, 'b']]) {
      m.geometry.clearGroups();
      let s = -1, e = -1;
      for (const q of slots) { if (!q || !q[k] || q.hidden) continue; if (q[k][0] === e) e += q[k][1]; else { if (e > s) m.geometry.addGroup(s, e - s, 0); s = q[k][0]; e = s + q[k][1]; } }
      if (e > s && s >= 0) m.geometry.addGroup(s, e - s, 0);
    }
    shape = false;
  }
  function rebuild() {
    dirty = false;
    for (const [m, k, src] of [[near, 'a', 'f'], [far, 'b', 't']]) {
      let n = 0; for (const q of slots) if (q) n += q[src].p.length / 3;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n);
      let o = 0;
      slots.forEach((q, i) => { if (!q) return; const f = q[src], c = f.p.length / 3; P.set(f.p, o * 3); N.set(f.n, o * 3); C.set(f.c, o * 3); S.fill(i, o, o + c); q[k] = [o, c]; o += c; });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('slot', new THREE.BufferAttribute(S, 1));
      g.boundingSphere = sphere; m.geometry.dispose(); m.geometry = g;
    }
    shape = true;
  }
  const pose = { y: 0, pitch: 0, roll: 0 };
  return {
    root,
    // units — הסירות שצריכות תמונה: [{key, model, berth, color, custom, hidden}]. בונה סירה אחת בכל קריאה (בלי תקיעה)
    sync(units, all) {
      const keep = new Set(units.map((u) => u.key));
      slots.forEach((q, i) => { if (q && !keep.has(q.key)) { slots[i] = null; uP.value[i].y = -50; dirty = true; } });
      let made = 0;
      for (const u of units) {
        let i = slots.findIndex((q) => q && q.key === u.key);
        const sig = u.color + JSON.stringify(u.custom);
        if (i >= 0 && slots[i].sig === sig) { if (slots[i].hidden !== !!u.hidden) { slots[i].hidden = !!u.hidden; shape = true; } continue; }
        if (made && !all) continue;
        const G = call('vehicles', 'boatGeo', u.model.vtype, u.custom);
        if (!G) continue;
        made++;
        if (i < 0) { i = slots.findIndex((q) => !q); if (i < 0) i = slots.length; if (i >= MAX) continue; }
        const f = thin(flat(G, u.color), TINY), p = berthPose(u.berth, u.model.len);
        slots[i] = { key: u.key, sig, f, t: thin(f, SMALL), hidden: !!u.hidden, x: p.x, z: p.z, h: p.heading, L: u.model.len, B: u.model.beam, ph: u.berth.n * 1.7 + (u.berth.side > 0 ? 3 : 0), a: null, b: null };
        dirty = true;
      }
      return { ready: units.every((u) => slots.some((q) => q && q.key === u.key)), made };
    },
    has: (key) => slots.some((q) => q && q.key === key && q.a),
    ph: (b) => b.n * 1.7 + (b.side > 0 ? 3 : 0),
    frame(cam, made) {
      const d = cam ? Math.hypot(cam.x - 888, cam.z - 1050) : 0;
      if (d > SHOWN || !slots.length) { near.visible = far.visible = false; return; }
      if (dirty && !made) rebuild();
      if (shape) groups();
      // המרחק מהקצה הקרוב של המזח, לא מהאמצע
      const dx = cam ? Math.max(858 - cam.x, 0, cam.x - 914) : 0, dz = cam ? Math.max(1030 - cam.z, 0, cam.z - 1070) : 0, isNear = Math.hypot(dx, dz) < NEAR;
      near.visible = isNear && near.geometry.groups.length > 0; far.visible = !isNear && far.geometry.groups.length > 0;
      if (d > 420) return; // רחוק: בלי עדכון ההתנודה
      slots.forEach((q, i) => { if (!q) return; call('vehicles', 'bobAt', q.x, q.z, q.h, q.L, q.B, q.ph, pose); uP.value[i].set(q.x, pose.y, q.z, q.h); uR.value[i].set(pose.pitch, pose.roll, 0, 0); });
    },
    info: () => ({ boats: slots.filter(Boolean).length, near: near.visible, tris: near.geometry.attributes.position ? near.geometry.attributes.position.count / 3 : 0, farTris: far.geometry.attributes.position ? far.geometry.attributes.position.count / 3 : 0 }),
    dispose() { near.geometry.dispose(); far.geometry.dispose(); mat.dispose(); depth.dispose(); },
  };
}
