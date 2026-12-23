// התפאורה של הים העמוק: מצופי הנקודות ושערי המבחן (InstancedMesh אחד), להקות השחפים מעל הנקודות (אחד), לוחות השם על הסירות,
// ואור פנסי העבודה על הסיפון והמים. החומרים — באותם מאפיינים כמו "קבוצת החימום" של המשימות (missions/actions/ch4_wreck.js ch4-warm),
// כך שאין תוכנית שיידר חדשה באמצע המשחק. מצויר רק כשהמצלמה עד 650 מ' מנקודה.
import * as THREE from 'three';

const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// בונה גאומטריה קטנה עם צבע קודקוד
function geo() {
  const P = [], N = [], K = [], v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  const api = {
    add(g, m, c) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, w = q.attributes.normal; if (m) nm.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(w, i); if (m) { v.applyMatrix4(m); n.applyMatrix3(nm).normalize(); } const k = typeof c === 'function' ? c(v) : c; P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); K.push(...k); } q.dispose(); g.dispose(); return api; },
    tri(a, b, c, k) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c), q = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); for (const p of [A, B, C]) { P.push(p.x, p.y, p.z); N.push(q.x, q.y, q.z); K.push(...k); } return api; },
    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g; },
  };
  return api;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const seaMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });

// מצוף סימון של הדייגים: גוף כתום־לבן, תורן, דגלון, ומראה מחזירת אור. גובה 3.2 מ'
function buoyGeo() {
  const G = geo(), or = col('#ff6a1a'), wh = col('#f6f4ec'), dk = col('#262c32'), ye = col('#ffd23f');
  G.add(new THREE.SphereGeometry(0.62, 12, 8), at(0, 0.12, 0), (v) => (v.y > 0.34 ? wh : v.y > -0.05 ? or : dk)).add(new THREE.TorusGeometry(0.62, 0.07, 5, 14), at(0, 0.1, 0, Math.PI / 2), dk);
  G.add(new THREE.CylinderGeometry(0.035, 0.05, 2.7, 6), at(0, 1.9, 0), wh).add(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8), at(0, 2.1, 0), (v) => (v.y > 2.1 ? or : wh)).add(new THREE.SphereGeometry(0.1, 8, 6), at(0, 3.3, 0), ye);
  for (const s of [0, 0.004]) G.tri([0.03, 3.12, s], [0.03, 2.56, s], [0.86, 2.84, s], or);
  return G.build();
}
// שחף: גוף וזנב, כנפיים כפופות (קצוות שחורים). הכנף עולה ויורדת במתיחת Y של המופע
function gullGeo() {
  const G = geo(), wh = col('#f7f8f6'), gy = col('#b4bfc7'), bk = col('#2a2f35'), ye = col('#f0a62c');
  G.add(new THREE.ConeGeometry(0.085, 0.36, 6), at(0, 0, 0.2, Math.PI / 2), wh).add(new THREE.SphereGeometry(0.09, 7, 5), at(0, 0.01, -0.02), wh).add(new THREE.SphereGeometry(0.065, 7, 5), at(0, 0.03, -0.15), wh).add(new THREE.ConeGeometry(0.02, 0.09, 4), at(0, 0.02, -0.25, -Math.PI / 2), ye);
  for (const s of [-1, 1]) {
    const a = [s * 0.06, 0.03, -0.1], b = [s * 0.06, 0.03, 0.08], c = [s * 0.42, 0.2, -0.14], d = [s * 0.42, 0.2, 0.05], e = [s * 0.82, 0.12, 0.02], f = [s * 0.98, 0.07, 0.12];
    G.tri(a, b, d, gy).tri(a, d, c, gy).tri(c, d, e, gy).tri(e, d, f, bk);
  }
  return G.build();
}

export function createProps(ctx, D) {
  const R = () => ctx.api('render'), root = new THREE.Group(); root.name = 'sea-props'; R().add(root);
  const S = D.spots, X = D.exam.gates, W2 = D.exam.width / 2, o = new THREE.Object3D(), mat = seaMat();
  const NB = S.length + X.length * 2, PER = 7;
  const buoys = new THREE.InstancedMesh(buoyGeo(), mat, NB), birds = new THREE.InstancedMesh(gullGeo(), mat, S.length * PER);
  buoys.name = 'sea-buoys'; birds.name = 'sea-gulls'; buoys.castShadow = false; buoys.frustumCulled = birds.frustumCulled = false; root.add(buoys, birds);
  const spots = S.map((s) => [s.x + 15, s.z - 9]), gates = X.flatMap((g) => [[g.x - Math.cos(g.h) * W2, g.z - Math.sin(g.h) * W2], [g.x + Math.cos(g.h) * W2, g.z + Math.sin(g.h) * W2]]);
  let exam = false, t = 0, hidden = null;
  const B = Array.from({ length: S.length * PER }, (_, i) => ({ r: 6 + ((i * 37) % 11), h: 7 + ((i * 53) % 9), w: 0.32 + ((i * 29) % 10) / 34, p: i * 2.4, f: 6 + ((i * 17) % 5), d: i % 3 ? 1 : -1 }));

  // ---------- לוח השם ----------
  function plate(name, dark) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const q = c.getContext('2d'); q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '800 112px "Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
    q.lineWidth = 12; q.lineJoin = 'round'; q.strokeStyle = dark ? '#10243c' : '#ffffff'; q.strokeText(name, 256, 66); q.fillStyle = dark ? '#ffffff' : '#17507f'; q.fillText(name, 256, 66);
    const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x;
  }
  const plates = new Map(); let pool = null;
  const api = {
    root, buoyAt: (id) => spots[S.findIndex((s) => s.id === id)],
    exam(v) { exam = !!v; }, hide(id) { hidden = id; }, // הלהקה הקרובה מצוירת בדגם המפורט (tackle.birds)
    add(b) { // לוח על שני צדי הדופן, ליד הירכתיים (ילד של הסירה)
      const g0 = ctx.api('vehicles').object3d(b.vid); if (!g0 || b.def.school) return;
      let m = plates.get(b.id);
      if (!m) {
        const big = b.def.type === 'albatross', half = big ? 1.4 : 1.2, z0 = big ? -0.5 : -0.36, z1 = z0 + (big ? 2.05 : 1.6), y0 = big ? 0.86 : 0.7, h = (z1 - z0) / 4, P = [], U = [], N = [];
        for (const s of [-1, 1]) { const T = big ? 1.37 : 1.22, X = (y) => s * (half * (1 - 0.07 * (1 - y / T)) + 0.012), L = s > 0 ? [z1, z0] : [z0, z1], q = [[X(y0 - h), y0 - h, L[0], 0, 0], [X(y0 - h), y0 - h, L[1], 1, 0], [X(y0), y0, L[1], 1, 1], [X(y0), y0, L[0], 0, 1]]; /* הדופן צרה כלפי מטה — mesh_boat.js hp */ for (const i of [0, 1, 2, 0, 2, 3]) { P.push(q[i][0], q[i][1], q[i][2]); U.push(q[i][3], q[i][4]); N.push(s, 0, 0); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: plate(b.def.name, big), transparent: true, roughness: 0.5, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.name = 'sea-name-' + b.id; plates.set(b.id, m);
      }
      g0.add(m);
    },
    drop(b) { const m = plates.get(b.id); if (m) m.removeFromParent(); if (pool && pool.userData.b === b.id) pool.removeFromParent(); },
    // רחוק (מעל 110 מ'): בלי הפנסים, ההילה ולוח השם — 3 קריאות ציור לסירה במקום 6
    lod(b, d) { const g = ctx.api('vehicles').object3d(b.vid); if (!g) return; const near = d < 110; if (g.userData.seaNear === near) return; g.userData.seaNear = near; for (const c of g.children) if (c !== g.children[0] && c !== g.children[1] && c !== g.children[2]) c.visible = near; },
    // האור של פנסי העבודה: כתם חם על הסיפון האחורי ועל המים שמאחוריו (מישור מוסיף אחד, בלי אור חי)
    // dy, dz — בסירה אחרת מ"אלבטרוס": גובה הרצפה ומקום הדייג
    deckLight(b, on, dy = 0, dz = 0) {
      if (!on) { if (pool && pool.userData.b === b.id) pool.removeFromParent(); return; }
      const g0 = ctx.api('vehicles').object3d(b.vid); if (!g0) return;
      if (!pool) {
        const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 4, 64, 64, 63); r.addColorStop(0, 'rgba(255,240,205,1)'); r.addColorStop(0.45, 'rgba(255,226,170,.42)'); r.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128);
        const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const P = [], U = [], N = [], K = [];
        for (const [y, z, hw, hl, k] of [[1.075, 2.2, 1.25, 1.45, 0.34], [0.42, 6.2, 4.6, 3.6, 0.2]]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push((u * 2 - 1) * hw, y, z + (1 - v * 2) * hl); U.push(u, v); N.push(0, 1, 0); K.push(k, k, k); }
        const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['uv', U, 2], ['normal', N, 3], ['color', K, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
        pool = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: x, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, forceSinglePass: true })); pool.name = 'sea-worklight'; pool.renderOrder = 3;
      }
      pool.userData.b = b.id; pool.position.set(0, dy, dz); if (pool.parent !== g0) g0.add(pool);
    },
    frame(dt, cam) {
      t += dt; let near = false, x = 0, z = 0; if (cam) { x = cam.position.x; z = cam.position.z; for (const s of S) if (Math.abs(x - s.x) + Math.abs(z - s.z) < 900) near = true; }
      const show = near || exam; root.visible = show; if (!show) return;
      const wave = (px, pz, i) => (R().surfaceAt ? R().surfaceAt(px, pz, 12) : 0) + 0.2 + 0.04 * Math.sin(t * 1.2 + i * 1.7);
      buoys.count = exam ? NB : S.length; let nb = 0;
      for (let i = 0; i < buoys.count; i++) {
        const g = i >= S.length, q = g ? gates[i - S.length] : spots[i];
        o.position.set(q[0], wave(q[0], q[1], i), q[1]); o.rotation.set(0.07 * Math.sin(t * 1.5 + i), g ? -X[(i - S.length) >> 1].h + (i % 2 === S.length % 2 ? Math.PI : 0) : 0.2 * Math.sin(t * 0.3 + i), 0.07 * Math.cos(t * 1.3 + i * 2)); o.scale.setScalar(g ? 1.5 : 1.15); o.updateMatrix(); buoys.setMatrixAt(i, o.matrix);
      }
      buoys.instanceMatrix.needsUpdate = true; birds.visible = near; if (!near) return;
      for (let i = 0; i < B.length; i++) {
        const s = S[Math.floor(i / PER)], b = B[i]; if (s.id === hidden || Math.abs(x - s.x) + Math.abs(z - s.z) > 700) continue;
        const a = t * b.w * b.d + b.p, dive = Math.max(0, Math.sin(t * 0.21 + b.p * 3) - 0.93) * 13, y = Math.max(0.6, b.h + Math.sin(t * 0.7 + b.p) * 1.2 - dive * b.h);
        const glide = Math.sin(t * 0.5 + b.p) > 0.35 ? 0.35 : 1;
        o.position.set(s.x + Math.cos(a) * b.r, y, s.z + Math.sin(a) * b.r); o.rotation.set(dive * 0.6, -a - (b.d > 0 ? Math.PI : 0), 0.35 * b.d, 'YXZ'); o.scale.set(1, 0.5 + glide * Math.sin(t * b.f + b.p) * 1.3, 1); o.updateMatrix(); birds.setMatrixAt(nb++, o.matrix); o.rotation.order = 'XYZ';
      }
      birds.count = nb; birds.visible = nb > 0; birds.instanceMatrix.needsUpdate = true;
    },
    dispose() { if (pool) { pool.removeFromParent(); pool.geometry.dispose(); pool.material.map.dispose(); pool.material.dispose(); } for (const m of plates.values()) { m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } plates.clear(); R().remove(root); root.removeFromParent(); buoys.geometry.dispose(); birds.geometry.dispose(); buoys.dispose(); birds.dispose(); mat.dispose(); },
  };
  return api;
}
