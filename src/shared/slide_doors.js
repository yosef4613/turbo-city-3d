// דלתות הזזה מזכוכית לכניסות שעוברים בהן בהליכה (core/walkdoor.js נותן כמה הדלת פתוחה): שורה של דלתות זהות על קו אחד.
// createSlideDoors({ xs, w, h, mat, frame, glow }) → { group, set(i, amount), dispose() } — מקומי: הקיר לאורך x, החוצה = ‎-z, הרצפה y = 0.
//   xs — מרכז כל דלת · w, h — מידות הפתח · mat — חומר הזכוכית (רשות) · frame — משקוף ושטיח · glow — לוח מואר מאחורי הדלת, שרואים
//   רק מבחוץ (לבניין שהחזית שלו אטומה): לובי חם — רצפה, קיר אחורי, פסי תאורה ודלפק
//   signs — טקסט מואר מעל כל דלת ("כניסה") + גגון זכוכית על זרועות ופס אור מתחתיו; accent — צבע הקו שסביב הפתח
//   קריאות ציור: כנפיים אחת לכל השורה, משקוף (וגגון) אחת, לוח אחת, שלטים אחת. שום דבר לא מטיל צל.
import * as THREE from 'three';

const put = (geo, x, y, z) => geo.translate(x, y, z);
function merge(list) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [g0, color] of list) {
    const g = g0.toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
    c.set(color);
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); }
    g.dispose(); g0.dispose();
  }
  const out = new THREE.BufferGeometry();
  for (const [k, a] of [['position', P], ['normal', N], ['color', C]]) out.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  out.computeBoundingSphere();
  return out;
}

export function createSlideDoors({ xs = [0], w = 3.6, h = 3, mat = null, frame = true, glow = true, color = '#2b3036', signs = null, accent = '#e8b84a' }) {
  const group = new THREE.Group(), own = [];
  group.name = 'slide-doors';
  const add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; group.add(o); own.push(geo); return o; };
  if (frame) {
    const parts = [];
    for (const x of xs) {
      for (const s of [-1, 1]) parts.push([put(new THREE.BoxGeometry(0.22, h + 0.1, 0.4), x + s * (w / 2 + 0.11), h / 2 + 0.05, 0), color]);
      parts.push([put(new THREE.BoxGeometry(w + 0.44, 0.32, 0.4), x, h + 0.16, 0), color]);
      parts.push([put(new THREE.BoxGeometry(w, 0.02, 1.7), x, 0.02, -1.0), '#3b3f44']);
    }
    if (signs) for (const x of xs) {
      const W = w + 1.9, D = 2.1, y = h + 1.18, bx = (a, b, c, px, py, pz, cl) => parts.push([put(new THREE.BoxGeometry(a, b, c), px, py, pz), cl]);
      // גגון: לוח דק, שפה בצבע ההדגשה, ושתי זרועות אל הקיר
      bx(W, 0.1, D, x, y, -D / 2 + 0.1, '#dfe5e8'); bx(W + 0.08, 0.2, 0.08, x, y, -D + 0.1, accent); for (const q of [-1, 1]) bx(0.08, 0.2, D, x + q * W / 2, y, -D / 2 + 0.1, color);
      for (const q of [-1, 1]) { const g = new THREE.BoxGeometry(0.07, 0.07, 2.05); g.rotateX(-0.42); parts.push([put(g, x + q * (W / 2 - 0.35), y + 0.45, -0.85), color]); }
      // קו ההדגשה סביב הפתח
      for (const q of [-1, 1]) bx(0.07, h + 0.1, 0.05, x + q * (w / 2 + 0.03), h / 2 + 0.05, -0.215, accent); bx(w + 0.13, 0.07, 0.05, x, h + 0.02, -0.215, accent);
    }
    const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }); own.push(fm);
    add(merge(parts), fm, 'slide-doors-frame');
  }
  if (glow) {
    const gm = new THREE.MeshBasicMaterial({ vertexColors: true }); own.push(gm);
    const list = [], pl = (a, b, x, y, z, c) => list.push([put(new THREE.PlaneGeometry(a, b).rotateY(Math.PI), x, y, z), c]);
    for (const x of xs) {
      pl(w, h, x, h / 2, 0.17, '#d8c39b'); pl(w, h * 0.27, x, h * 0.135, 0.165, '#a8977a'); pl(w, h * 0.1, x, h * 0.95, 0.165, '#f3e6c8');          // קיר, רצפה, תקרה
      for (const q of [-1, 0, 1]) pl(w * 0.2, 0.05, x + q * w * 0.3, h * 0.93, 0.16, '#fffbe9');                                                     // פסי תאורה
      pl(w * 0.4, h * 0.2, x, h * 0.36, 0.16, '#7a5636'); pl(w * 0.42, 0.05, x, h * 0.465, 0.158, '#efe6d2');                                           // דלפק
      for (const q of [-1, 1]) { pl(w * 0.07, h * 0.32, x + q * w * 0.37, h * 0.44, 0.16, '#4f7a46'); pl(w * 0.06, h * 0.08, x + q * w * 0.37, h * 0.26, 0.158, '#cfc5b2'); } // עציצים
      if (signs) pl(w + 1.3, 0.09, x, h + 1.1, -0.3, '#fff3d0');                                                                                        // פס אור מתחת לגגון
    }
    add(merge(list), gm, 'slide-doors-glow');
  }
  if (signs && typeof document !== 'undefined') {
    const N = xs.length, cv = document.createElement('canvas'); cv.width = 512; cv.height = 96 * N;
    const g = cv.getContext('2d'), geos = [];
    xs.forEach((x, i) => {
      const y = i * 96, t = signs[i] || signs[0];
      g.fillStyle = '#10222e'; g.fillRect(0, y, 512, 96); g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(5, y + 5, 502, 86);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6dc';
      let fs = 60; do { g.font = `900 ${fs}px "Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif`; fs -= 3; } while (g.measureText(t).width > 470 && fs > 20);
      g.fillText(t, 256, y + 50);
      const q = new THREE.PlaneGeometry(Math.min(w + 0.4, 4.0), Math.min(w + 0.4, 4.0) * 96 / 512).rotateY(Math.PI), uv = q.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / N);
      geos.push(put(q, x, h + 0.72, -0.24));
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sm = new THREE.MeshBasicMaterial({ map: tex }), P = [], U = [];
    for (const q of geos) { const n = q.toNonIndexed(); P.push(...n.attributes.position.array); U.push(...n.attributes.uv.array); n.dispose(); q.dispose(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); sg.computeBoundingSphere();
    own.push(tex, sm); add(sg, sm, 'slide-doors-signs');
  }
  if (!mat) { mat = new THREE.MeshStandardMaterial({ color: 0xbfd6e0, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.38, depthWrite: false }); own.push(mat); }
  const lg = new THREE.BoxGeometry(w / 2, h - 0.05, 0.06); own.push(lg);
  const leaves = new THREE.InstancedMesh(lg, mat, xs.length * 2);
  leaves.name = 'slide-doors-leaves'; leaves.renderOrder = 3; leaves.frustumCulled = false; group.add(leaves);
  const M = new THREE.Matrix4(), now = xs.map(() => -1);
  function set(i, a) {
    if (Math.abs(now[i] - a) < 1e-4) return;
    now[i] = a;
    for (const s of [-1, 1]) leaves.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M.makeTranslation(xs[i] + s * (w / 4 + a * (w / 2 - 0.25)), h / 2, 0));
    leaves.instanceMatrix.needsUpdate = true;
  }
  xs.forEach((_, i) => set(i, 0));
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } });
  return { group, set, dispose() { leaves.dispose(); for (const d of own) d.dispose(); } };
}
