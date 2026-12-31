// צילום של החיות עצמן לכרטיסי הקנייה (r8-herd; הבעלים: "צריך תמונות כמו שזה באמת ... ולא ציור פשוט") — אותו דגם ואותו צבע כמו במכלאה, על אחו.
// כמו צילום הרכבים (vehicles/photo.js): render.offscreen מצייר לפינת הקנבס לפני הציור הרגיל, ומשם מעתיקים לכרטיס ושומרים.
//   P.draw(kind, look, canvas) — kind: מין של חיה, או 'cart' · התמונה מהמטמון מיד, אחרת מגיעה תוך פריים או שניים
import * as THREE from 'three';
import { animalMaterial, put4, ATTRS } from '../animals/material.js';
import * as A1 from '../animals/farm.js';
import * as A2 from '../animals/farm_more.js';
import { DOG_LOOKS, BREED, breedOf } from '../animals/pet.js';

const LOOKS = { ...A1.LOOKS, ...A2.MORE_LOOKS, dog: DOG_LOOKS };
// [מרחק, גובה המבט, הזווית, ראש] לכל דגם
const VIEW = { dog: [3.1, 0.42, 0.8, 0], cow: [6.6, 0.86, 0.85, 0.12], sheep: [3.2, 0.5, 0.8, 0], goat: [3.0, 0.56, 0.8, 0], horse: [7.0, 1.12, 0.95, 0.1], draft: [7.4, 1.18, 0.95, 0.1], donkey: [5.4, 0.86, 0.85, 0.05], hen: [1.45, 0.25, 0.75, 0], rooster: [1.7, 0.31, 0.8, 0], duck: [1.75, 0.28, 0.8, 0], cart: [8.4, 0.95, 0.7, 0] };

/** o: { call, geoOf(kind, look) — הגאומטריה הקיימת, cart() → { geo, mat }, warn } */
export function createHerdPhoto({ call, geoOf, cart, warn }) {
  let S = null; const pics = new Map(), wait = new Map();
  function stage() {
    if (S) return S; const scene = new THREE.Scene(), mat = animalMaterial(); mat.name = 'animals-photo';
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256); for (const [t, q] of [[0, '#8fc4ea'], [0.42, '#d8ecf5'], [0.47, '#a9c08a'], [0.52, '#93b05a'], [1, '#7d9c48']]) l.addColorStop(t, q); g.fillStyle = l; g.fillRect(0, 0, 64, 256);
    const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace; scene.background = sky;
    const d = document.createElement('canvas'); d.width = d.height = 128; const q = d.getContext('2d'), r = q.createRadialGradient(64, 64, 8, 64, 64, 62); r.addColorStop(0, 'rgba(20,30,10,.55)'); r.addColorStop(0.6, 'rgba(20,30,10,.3)'); r.addColorStop(1, 'rgba(20,30,10,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(d), transparent: true, depthWrite: false, toneMapped: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.004;
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.7); sun.position.set(3, 6, 5); scene.add(new THREE.HemisphereLight(0xd6e9ff, 0x7d7a4a, 1.7), sun, shade);
    return (S = { scene, mat, shade, cam: new THREE.PerspectiveCamera(24, 4 / 3, 0.1, 60) });
  }
  function model(kind, look) { // גאומטריה קלה: אותם מאגרי קודקודים, ומופע אחד משלה
    if (kind === 'cart') { const c = cart(), m = new THREE.Mesh(c.geo, c.mat); return { m, done() {} }; }
    const g0 = geoOf(kind, look), g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g0.attributes)) if (!ATTRS.includes(n)) g.setAttribute(n, a); g.setIndex(g0.index);
    for (const a of ATTRS) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
    A1.setLook(g.attributes, 0, LOOKS[kind][look % LOOKS[kind].length], 0.5); put4(g.attributes.iA, 0, 0.6, 0.02, 0, 0.5); put4(g.attributes.iB, 0, VIEW[kind][3], 0.25, 0, 0);
    const m = new THREE.InstancedMesh(g, stage().mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); return { m, done() { for (const n of Object.keys(g.attributes)) if (!ATTRS.includes(n)) g.deleteAttribute(n); g.setIndex(null); g.dispose(); m.dispose(); } };
  }
  function shoot(r, kind, look) {
    const s = stage(), V = VIEW[kind], M = model(kind, look), dogK = kind === 'dog' && breedOf(look) ? BREED[breedOf(look)][0] : 1, out = document.createElement('canvas'), gl = r.domElement, pr = r.getPixelRatio(), vp = new THREE.Vector4(), sc = new THREE.Vector4(); out.width = 480; out.height = 360; r.getViewport(vp); r.getScissor(sc);
    const o = { tm: r.toneMapping, ex: r.toneMappingExposure, ac: r.autoClear, rt: r.getRenderTarget(), st: r.getScissorTest(), sm: r.shadowMap.autoUpdate, sn: r.shadowMap.needsUpdate };
    M.m.frustumCulled = false; M.m.rotation.y = kind === 'cart' ? 2.3 : V[2]; s.scene.add(M.m); const k = V[0] * Math.max(0.72, dogK); s.shade.scale.set(k * 0.55, k * 0.4, 1); s.cam.position.set(0, V[1] + k * 0.16, k); s.cam.lookAt(0, V[1] * dogK, 0); s.cam.updateMatrixWorld();
    let w = Math.min(gl.width, 480), h = Math.round(w * 0.75); if (h > gl.height) { h = gl.height; w = Math.floor(h / 0.75); }
    try {
      r.toneMapping = THREE.NoToneMapping; r.toneMappingExposure = 1; r.autoClear = true; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(null); r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true); r.render(s.scene, s.cam);
      const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(gl, 0, gl.height - h, w, h, 0, 0, 480, 360);
    } finally { r.setViewport(vp); r.setScissor(sc); r.setScissorTest(o.st); r.toneMapping = o.tm; r.toneMappingExposure = o.ex; r.autoClear = o.ac; r.shadowMap.autoUpdate = o.sm; r.shadowMap.needsUpdate = o.sn; r.setRenderTarget(o.rt); s.scene.remove(M.m); M.done(); }
    return out;
  }
  const paste = (cv, pic) => { const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, cv.width, cv.height); };
  return {
    draw(kind, look, cv) {
      const key = kind + ':' + look, hit = pics.get(key); if (hit) { paste(cv, hit); return; }
      const g = cv.getContext('2d'); g.fillStyle = '#93b05a'; g.fillRect(0, 0, cv.width, cv.height);
      if (wait.has(key)) { wait.get(key).push(cv); return; } wait.set(key, [cv]);
      call('render', 'offscreen', (r) => { const L = wait.get(key) || []; wait.delete(key); try { const p = shoot(r, kind, look); pics.set(key, p); for (const c of L) paste(c, p); } catch (e) { warn('צילום חיה: ' + (e && e.message)); } });
    },
    count: () => pics.size, blob: (kind, look) => pics.get(kind + ':' + look) || null,
    dispose() { if (S) { S.mat.dispose(); S.scene.background.dispose(); S = null; } pics.clear(); },
  };
}
