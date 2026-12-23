// הטרמינל מבפנים — מה שרואים בחוץ, מעבר לבניין: כיפת שמיים לפי השעה (יום, שקיעה, לילה עם כוכבים) ושמונת השרוולים
// (העתק פשוט של השרוולים של שדה התעופה: אותה רוטונדה, והתא — במקום שבו השרוול האמיתי נמצא עכשיו, ‎lm.airport.bridges()).
// המטוסים עצמם — הצי האמיתי של traffic (index.js מוסיף להם את שכבת הטרמינל).
import * as THREE from 'three';

const K = (h) => new THREE.Color(h);
const DAY = { zenith: K('#3f7fcf'), horizon: K('#cfe3f2') };
const DUSK = { zenith: K('#34507e'), horizon: K('#f0a35e') };
const NIGHT = { zenith: K('#040916'), horizon: K('#17233a') };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** צבעי השמיים לפי השעה → { zenith, horizon, stars, sun (0..1 — גובה השמש בערך) } */
export function skyColors(tod) {
  const night = Math.max(1 - sm(5.0, 6.6, tod), sm(18.6, 20.0, tod));
  const dusk = Math.max(sm(5.2, 6.2, tod) * (1 - sm(6.4, 7.6, tod)), sm(16.8, 18.3, tod) * (1 - sm(18.8, 19.9, tod)));
  const z = DAY.zenith.clone().lerp(DUSK.zenith, dusk).lerp(NIGHT.zenith, night);
  const h = DAY.horizon.clone().lerp(DUSK.horizon, dusk).lerp(NIGHT.horizon, night);
  return { zenith: z, horizon: h, stars: night, dusk, sunSide: tod < 12 ? 1 : -1 };
}

export function createSky() {
  // כיפה בצבע לקודקוד (MeshBasicMaterial — עובד עם כל סוגי העומק של render: הפוך / לוגריתמי), וכוכבים (Points) בלילה
  const geo = new THREE.SphereGeometry(360, 40, 20);
  const pos = geo.attributes.position, n = pos.count;
  const col = new Float32Array(n * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terminal-sky';
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  const sp = [];
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 700; i++) {
    const u = rnd() * Math.PI * 2, v = 0.08 + rnd() * 0.9;
    const y = v, r = Math.sqrt(1 - y * y);
    sp.push(Math.cos(u) * r * 340, y * 340, Math.sin(u) * r * 340);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const smat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(sg, smat);
  stars.frustumCulled = false;
  mesh.add(stars);
  const c = new THREE.Color(), glow = new THREE.Color(1, 0.55, 0.25);
  let key = '';
  return {
    mesh,
    set(k) {
      const kk = k.zenith.getHexString() + k.horizon.getHexString() + Math.round(k.dusk * 50);
      smat.opacity = k.stars * 0.9;
      stars.visible = k.stars > 0.02;
      if (kk === key) return; key = kk;
      for (let i = 0; i < n; i++) {
        const x = pos.getX(i) / 360, y = pos.getY(i) / 360;
        const t = Math.pow(Math.max(0, Math.min(1, y)), 0.55);
        c.copy(k.horizon).lerp(k.zenith, t);
        const side = Math.max(0, x * k.sunSide);
        c.lerp(glow, k.dusk * Math.pow(side, 3) * (1 - Math.min(1, Math.max(0, y) / 0.35)) * 0.55);
        if (y < 0) c.copy(k.horizon).multiplyScalar(0.8);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.attributes.color.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); sg.dispose(); smat.dispose(); },
  };
}

/** השרוולים: רוטונדה + מנהרה + תא, לכל שער עם שרוול. update(list) — מ-lm.airport.bridges() (מיקום התא בעולם) */
export function createBridges(P) {
  const group = new THREE.Group();
  group.name = 'terminal-bridges';
  // כל התיבות (מנהרה, תא, רגל) — רשת אחת עם צבע לכל מופע; הרוטונדות — רשת שנייה. שתי קריאות ציור במקום ארבע
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.25 });
  mat.fog = false;
  const gates = P.gates.filter((g) => g.rot);
  const n = gates.length;
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n * 6);
  const rot = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.0, 2.0, 3.6, 16), mat, n);
  boxes.name = 'terminal-bridge-boxes'; rot.name = 'terminal-bridge-rotundas';
  { const body = K('#c9ced3'), dk = K('#3a3f45'), gl = K('#26323c'), or = K('#c98a2a'); for (let i = 0; i < n; i++) { rot.setColorAt(i, body); [body, body, dk, gl, dk, or].forEach((c, k) => boxes.setColorAt(i * 6 + k, c)); } }
  for (const m of [boxes, rot]) { m.frustumCulled = false; group.add(m); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // ברירת מחדל: מצב המנוחה (11 מ', מעט מזרחה)
  const state = gates.map((g) => ({ g, cab: { x: g.rot.x + 2, y: g.rot.y, z: g.rot.z + 11 } }));
  function apply() {
    state.forEach((s, i) => {
      const r = s.g.rot, c = s.cab;
      M.compose(V.set(r.x, r.y, r.z), Q.identity(), S.set(1, 1, 1)); rot.setMatrixAt(i, M);
      const dx = c.x - r.x, dz = c.z - r.z, L = Math.max(1, Math.hypot(dx, dz) - 1.6), yaw = Math.atan2(dx, dz);
      Q.setFromAxisAngle(Y, yaw);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), put = (k, x, y, z, w, h, d) => { M.compose(V.set(x, y, z), Q, S.set(w, h, d)); boxes.setMatrixAt(i * 6 + k, M); };
      put(0, r.x + dx / 2, (r.y + c.y) / 2 + 0.2, r.z + dz / 2, 2.6, 3.0, L);
      put(1, c.x, c.y + 0.2, c.z, 3.2, 3.6, 3.4);
      put(2, c.x - sy * 2.2, (c.y - 1.6) / 2, c.z - cy * 2.2, 0.5, Math.max(0.5, c.y - 1.6), 0.5);
      put(3, r.x + dx / 2, (r.y + c.y) / 2 + 0.45, r.z + dz / 2, 2.66, 0.9, L * 0.92);   // פס חלונות לאורך המנהרה
      put(4, c.x + sy * 1.75, c.y + 0.1, c.z + cy * 1.75, 2.9, 3.2, 0.3);                  // שפת הגומי של התא
      put(5, c.x - sy * 2.2, 0.45, c.z - cy * 2.2, 2.6, 0.7, 1.0);                         // בסיס הגלגלים
    });
    for (const m of [boxes, rot]) m.instanceMatrix.needsUpdate = true;
  }
  apply();
  return {
    group,
    // list: [{stand, state, cab:{x,y,z}}] בעולם → מקומי
    update(list) {
      let ch = false;
      for (const b of list || []) {
        const s = state.find((q) => q.g.stand === b.stand);
        if (!s || !b.cab) continue;
        const x = b.cab.x - P.OX, y = b.cab.y - P.G, z = b.cab.z - P.OZ;
        if (Math.abs(x - s.cab.x) + Math.abs(z - s.cab.z) + Math.abs(y - s.cab.y) > 0.02) { s.cab = { x, y, z }; ch = true; }
      }
      if (ch) apply();
    },
    dispose() { for (const m of [boxes, rot]) { m.geometry.dispose(); m.dispose(); } mat.dispose(); },
  };
}
