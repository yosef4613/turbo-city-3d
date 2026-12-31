// צילום של החיות עצמן, לכרטיסי הקיוסק ולאפליקציית "ספארי" (הבעלים: "תמונות כמו שזה באמת במשחק, ולא ציור פשוט").
// אותו דגם, אותו חומר ואותם צבעים כמו בפארק, על רקע סוואנה. כל 12 התמונות מצולמות פעם אחת אחרי שהפארק נבנה (render.offscreen, כמו
// vehicles/photo.js): קודם הידור ברקע, ואז מין אחד בפריים, אל קנבס אחד קטן. במצב סינכרוני (בדיקות) — כולן יחד.
import * as THREE from 'three';
import { ATTRS, animalMaterial, put4 } from '../animals/material.js';
import { setLook } from '../animals/farm.js';
import { WILD } from '../animals/wild_table.js';

const CW = 240, CH = 160, COLS = 4, TAU = Math.PI * 2;
// לכל מין: [מרחק, גובה המבט, זווית, תנוחה B, הטיית ראש, רעמה]
const VIEW = { giraffe: [15.6, 2.65, 0.95, 0, 0, 0], zebra: [6.4, 0.98, 0.95, 0, 0, 0], ostrich: [7, 1.2, 0.95, 0, 0, 0], gazelle: [4.1, 0.66, 0.95, 0, 0, 0], elephant: [12.6, 1.55, 0.85, 0, 0, 0], hippo: [9.4, 0.85, 0.8, 0, 0, 0], rhino: [9.8, 0.95, 0.9, 0, 0, 0], camel: [9.4, 1.25, 1, 0, 0, 0], lion: [6.6, 0.82, 0.8, 0, 0, 1], monkey: [2.5, 0.36, 0.85, 0, 0, 0], ibex: [4.2, 0.7, 0.95, 0, 0, 0], pavo: [5, 0.72, 0.35, 1, 0, 0] };

function backdrop() { // שמיים, קו עצים רחוק, ועשב זהוב
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'), fill = (a, b, L) => { const q = g.createLinearGradient(0, a, 0, b); for (const [t, k] of L) q.addColorStop(t, k); g.fillStyle = q; g.fillRect(0, a, CW, b - a); }, y = CH * 0.5;
  fill(0, y, [[0, '#6fb0e2'], [1, '#dcebf0']]); g.fillStyle = '#93a56b'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(i * 10 - 4, y, 9, 3 + ((i * 7) % 5), 0, 0, TAU); g.fill(); }
  g.fillStyle = '#6d7b45'; for (const [x, s] of [[34, 1], [206, 0.8]]) { g.fillRect(x - 1, y - 15 * s, 2, 16 * s); g.beginPath(); g.ellipse(x, y - 17 * s, 19 * s, 4.5 * s, 0, 0, TAU); g.fill(); }
  fill(y, CH, [[0, '#d3bd7c'], [0.35, '#c6ad66'], [1, '#a98f4e']]); return c;
}
/** o: { call, geoOf(kind), warn, sync } */
export function createPhotos({ call, geoOf, warn, sync = true }) {
  const kinds = Object.keys(VIEW), sheet = document.createElement('canvas'), wait = []; let ready = false; sheet.width = CW * COLS; sheet.height = CH * Math.ceil(kinds.length / COLS);
  // הרקע הוא מישור עם אותו חומר כמו כתם הצל, ולכן שתי תוכניות מספיקות לכל התמונה
  function studio() {
    const scene = new THREE.Scene(), mat = animalMaterial(), bg = new THREE.CanvasTexture(backdrop()), made = [bg, mat], cam = new THREE.PerspectiveCamera(24, CW / CH, 0.1, 80); bg.colorSpace = THREE.SRGBColorSpace;
    const d = document.createElement('canvas'); d.width = d.height = 64; const q = d.getContext('2d'), e = q.createRadialGradient(32, 32, 3, 32, 32, 31); e.addColorStop(0, 'rgba(40,30,8,.55)'); e.addColorStop(0.55, 'rgba(40,30,8,.3)'); e.addColorStop(1, 'rgba(40,30,8,0)'); q.fillStyle = e; q.fillRect(0, 0, 64, 64);
    const dm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(d), transparent: true, depthWrite: false, toneMapped: false }), dg = new THREE.PlaneGeometry(1, 1), shade = new THREE.Mesh(dg, dm); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.004; made.push(dm.map, dm, dg);
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.7); sun.position.set(3, 6, 5); scene.add(new THREE.HemisphereLight(0xd6e9ff, 0x8d7a48, 1.7), sun, shade);
    const bm = new THREE.MeshBasicMaterial({ map: bg, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }), bh = 2 * 70 * Math.tan((12 * Math.PI) / 180), back = new THREE.Mesh(dg, bm); back.position.z = -70; back.scale.set((bh * CW) / CH, bh, 1); back.renderOrder = -1; back.frustumCulled = false; cam.add(back); scene.add(cam); made.push(bm);
    return { scene, mat, cam, shade, made };
  }
  const model = (kind, S) => {
    const [k, y, yaw, B, pitch, mane] = VIEW[kind], g0 = geoOf(kind), g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g0.attributes)) if (!ATTRS.includes(n)) g.setAttribute(n, a); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere; for (const a of ATTRS) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
    setLook(g.attributes, 0, WILD[kind].looks[0], 0.5); put4(g.attributes.iA, 0, 0.6, 0.02, B, 0.5); put4(g.attributes.iB, 0, pitch, 0.22, 0, mane);
    const m = new THREE.InstancedMesh(g, S.mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; m.rotation.y = yaw; S.scene.add(m); S.shade.scale.set(k * 0.42, k * 0.3, 1); S.cam.position.set(0, y + k * 0.1, k); S.cam.lookAt(0, y, 0); S.cam.updateMatrixWorld();
    return () => { S.scene.remove(m); for (const n of Object.keys(g.attributes)) if (!ATTRS.includes(n)) g.deleteAttribute(n); g.setIndex(null); g.dispose(); m.dispose(); }; // המאגרים המשותפים נשארים אצל הפארק
  };
  function shoot(r, S, list) {
    const gl = r.domElement, pr = r.getPixelRatio(), vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4()), o = { tm: r.toneMapping, ex: r.toneMappingExposure, ac: r.autoClear, rt: r.getRenderTarget(), st: r.getScissorTest(), sm: r.shadowMap.autoUpdate, sn: r.shadowMap.needsUpdate };
    let w = Math.min(gl.width, CW * 2), h = Math.round((w * CH) / CW); if (h > gl.height) { h = gl.height; w = Math.floor((h * CW) / CH); } const out = sheet.getContext('2d'); out.imageSmoothingQuality = 'high';
    try {
      r.toneMapping = THREE.NoToneMapping; r.toneMappingExposure = 1; r.autoClear = true; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(null); r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true);
      for (const kind of list) { const i = kinds.indexOf(kind), off = model(kind, S); r.render(S.scene, S.cam);
        out.drawImage(gl, 0, gl.height - h, w, h, (i % COLS) * CW, Math.floor(i / COLS) * CH, CW, CH);
        off();
      }
    } finally { r.setViewport(vp); r.setScissor(sc); r.setScissorTest(o.st); r.toneMapping = o.tm; r.toneMappingExposure = o.ex; r.autoClear = o.ac; r.shadowMap.autoUpdate = o.sm; r.shadowMap.needsUpdate = o.sn; r.setRenderTarget(o.rt); }
  }
  const drop = (S) => { for (const x of S.made) x.dispose(); };
  const paste = (kind, cv) => { const i = kinds.indexOf(kind), g = cv.getContext('2d'), a = cv.width / cv.height, w = Math.min(CW, CH * a), h = Math.min(CH, CW / a); g.imageSmoothingQuality = 'high'; g.drawImage(sheet, (i % COLS) * CW + (CW - w) / 2, Math.floor(i / COLS) * CH + (CH - h) / 2, w, h, 0, 0, cv.width, cv.height); };
  const done = () => { ready = true; for (const [k, cv] of wait) paste(k, cv); wait.length = 0; }, bad = (e) => warn('צילום החיות: ' + (e && e.message));
  // compile רץ עם אותו מיפוי טונים כמו הצילום, אחרת התוכנית אחרת
  const compile = (r, S) => { const off = model(kinds[0], S), tm = r.toneMapping, rt = r.getRenderTarget(); r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(null); try { return r.compileAsync(S.scene, S.cam).catch(() => {}).then(off); } finally { r.toneMapping = tm; r.setRenderTarget(rt); } };
  if (sync) call('render', 'offscreen', (r) => { try { const S = studio(); shoot(r, S, kinds); drop(S); done(); } catch (e) { bad(e); } });
  else call('render', 'offscreen', (r) => { let S; try { S = studio(); compile(r, S).then(() => { let n = 0; const next = () => call('render', 'offscreen', (q) => { try { shoot(q, S, [kinds[n]]); if (++n < kinds.length) next(); else { drop(S); done(); } } catch (e) { bad(e); drop(S); } }); next(); }); } catch (e) { bad(e); } });
  return { ready: () => ready, /** מצייר על cv את התמונה של המין; false — אין תמונה */ draw(kind, cv) { if (!VIEW[kind]) return false; if (ready) paste(kind, cv); else wait.push([kind, cv]); return ready; } };
}
