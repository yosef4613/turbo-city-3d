// תנועה — השובל של האוניות והסירות (סבב 2 של גרסה 2): גל קלווין בצורת V שנפתח מאחורי החרטום — שתי "זרועות" לבנות
// בשוליים וקצף באמצע שדועך מהר יותר — לכל אונייה וסירה שזזה, וגם לסירה של השחקן. רשת אחת (קריאת ציור אחת) שנבנית
// מחדש בכל פריים מהיסטוריית המיקומים; מוסתרת כשאין שובל ליד המצלמה.
import * as THREE from 'three';

const NS = 22;          // דגימות בהיסטוריה לכל מקור
const MAXSRC = 18;
const ACROSS = [-1, -0.8, -0.35, 0, 0.35, 0.8, 1];
const ALPHA = [0, 1, 0.25, 0.55, 0.25, 1, 0];
const Y = 0.42;         // מעל פני הים (SEA_Y 0.25) — עם polygonOffset

const ptAt = (hd, H, j) => (j === 0 ? hd : H[j - 1]);

export function createWakes(root) {
  const maxV = MAXSRC * NS * ACROSS.length;
  const pos = new Float32Array(maxV * 3), colr = new Float32Array(maxV * 4);
  const idx = [];
  for (let s = 0; s < MAXSRC; s++) for (let i = 0; i + 1 < NS; i++) for (let k = 0; k + 1 < ACROSS.length; k++) {
    const a = (s * NS + i) * ACROSS.length + k, b = a + ACROSS.length;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  geo.setDrawRange(0, 0);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  // r3-perf3: רצועות שטוחות על פני המים — מעבר אחד (שקוף דו־צדדי מצויר אחרת בשני מעברים: 2 קריאות ו-2 תוכניות)
  mat.forceSinglePass = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'wakes';
  mesh.frustumCulled = false;
  mesh.userData.shadow = false;
  mesh.renderOrder = 2;
  root.add(mesh);
  const src = new Map(); // key → { pts: [{x,z,t,w}], head }
  let T = 0;
  return {
    mesh,
    // מקור: מיקום החרטום, כיוון (h — קדימה = (sin h, ‎−cos h)), מהירות, חצי רוחב ואורך
    feed(key, x, z, h, v, halfB, L) {
      let s = src.get(key);
      if (!s) { s = { pts: [], seen: 0 }; src.set(key, s); }
      s.seen = T;
      const bx = x + Math.sin(h) * L * 0.48, bz = z - Math.cos(h) * L * 0.48;
      s.v = v; s.b = halfB; s.bx = bx; s.bz = bz;
      const last = s.pts[0];
      const gap = Math.max(1.2, L * 0.12, v * 0.7);
      if (v > 0.6 && (!last || Math.hypot(bx - last.x, bz - last.z) > gap)) { s.pts.unshift({ x: bx, z: bz, t: T, w: halfB, v }); if (s.pts.length > NS - 1) s.pts.length = NS - 1; }
    },
    frame(dt, cam) {
      T += dt;
      let n = 0;
      for (const [key, s] of src) {
        if (T - s.seen > 3 && (!s.pts.length || T - s.pts[0].t > 25)) { src.delete(key); continue; }
        if (n >= MAXSRC || !s.pts.length) continue;
        if (cam && Math.abs(s.bx - cam.x) + Math.abs(s.bz - cam.z) > 1800) continue;
        const life = 14 + s.b * 0.6;
        // r3-perf3: החרטום + ההיסטוריה בלי מערך חדש בכל פריים (היה [{...}, ...s.pts] לכל מקור, 45 פעמים בשנייה)
        const hd = s.hd || (s.hd = { x: 0, z: 0, t: 0, w: 0, v: 0 });
        hd.x = s.bx; hd.z = s.bz; hd.t = T; hd.w = s.b; hd.v = s.v;
        const H = s.pts, PN = H.length + 1;
        let o = n * NS * ACROSS.length;
        for (let i = 0; i < NS; i++) {
          const p = ptAt(hd, H, Math.min(i, PN - 1));
          const q = ptAt(hd, H, Math.min(i + 1, PN - 1)), r = ptAt(hd, H, Math.min(Math.max(0, i - 1), PN - 1));
          let dx = r.x - q.x, dz = r.z - q.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
          const age = T - p.t, f = i >= PN ? 0 : Math.max(0, 1 - age / life);
          const half = p.w * (i === 0 ? 0.25 : 0.95) + age * (0.35 + p.v * 0.09);
          const strength = Math.min(1, p.v / 5) * f * f * 0.85;
          const cf = Math.exp(-age / 5);
          for (let k = 0; k < ACROSS.length; k++, o++) {
            const a = ACROSS[k];
            pos[o * 3] = p.x - dz * half * a; pos[o * 3 + 1] = Y; pos[o * 3 + 2] = p.z + dx * half * a;
            const al = ALPHA[k] * strength * (k === 3 || k === 2 || k === 4 ? cf : 1);
            colr[o * 4] = 0.94; colr[o * 4 + 1] = 0.98; colr[o * 4 + 2] = 1; colr[o * 4 + 3] = al;
          }
        }
        n++;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      geo.setDrawRange(0, n * (NS - 1) * (ACROSS.length - 1) * 6);
      mesh.visible = n > 0;
      return n;
    },
    count: () => src.size,
    dispose() { root.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
