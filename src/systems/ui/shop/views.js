// צילומים של המקום עצמו לתפריטים: מה שרואים עכשיו (הרקע של המסך), חדר או קומה באותו מבנה, ונקודה בעיר.
//   const V = createViews(ctx);  V.here(canvas) · V.room(canvas, view) · V.city(canvas, { x, y, z, lx, ly, lz, fov }) → Promise(true — צולם)
//   לעיר אפשר גם { at: [x, z], d?, h? } — מבט אל המקום ממרחק d ומגובה h
// הכול דרך render.bake: אותה סצנה, אותם חומרים, אותו אור. עבודה אחת בפריים, ורק כשהמסך האטום פתוח.
import * as THREE from 'three';
import { heightAt } from '../../../shared/terrain.js';

export function createViews(ctx) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } }, cache = new Map(), KEEP = 24; let gen = 0;
  // המסגרת האמצעית של התמונה, ביחס של הקנבס של הכרטיס
  function grab(cv, key) {
    const gl = api('render').renderer().domElement, a = cv.width / cv.height, W = gl.width, H = gl.height, w = Math.min(W, H * a), h = w / a, g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(gl, (W - w) / 2, (H - h) / 2, w, h, 0, 0, cv.width, cv.height);
    if (key && cv.width < 500) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); cache.set(key, c); if (cache.size > KEEP) cache.delete(cache.keys().next().value); } return true;
  }
  const old = (cv, key) => { const c = key && cache.get(key); if (c) cv.getContext('2d').drawImage(c, 0, 0); return !!c; };
  function bake(j, cv, key) { const R = api('render'), me = gen; if (!R || !R.bake || !R.hasWebGL || !R.hasWebGL()) return Promise.resolve(false); const live = j.alive; return R.bake({ ...j, inside: true, alive: () => me === gen && (!live || live()), grab: () => grab(cv, key) }).then((ok) => !!ok, () => false); }
  return {
    /** מה שהמצלמה רואה ברגע הפתיחה */
    here(cv) { const C = api('city'), RR = C && C.rooms().inside() && C.rooms().R(), jn = RR && RR.photo && RR.photo({ now: true }); if (jn) return bake(jn, cv, null); const R = api('render'), cam = R && R.camera && R.camera(); if (!cam) return Promise.resolve(false); const d = cam.getWorldDirection(new THREE.Vector3()), p = cam.position, layer = cam.layers.mask === 1 ? 0 : Math.round(Math.log2(cam.layers.mask)); return bake({ objs: [], layer, world: !layer, now: true, pose: { x: p.x, y: p.y, z: p.z, lx: p.x + d.x * 5, ly: p.y + d.y * 5, lz: p.z + d.z * 5, fov: cam.fov, near: cam.near } }, cv, null); },
    /** חדר או קומה במבנה שנמצאים בו */
    room(cv, v) { const C = api('city'), R = C && C.rooms().inside() && C.rooms().R(); if (!R || !R.photo) return Promise.resolve(false); const key = 'r:' + R.B.id + JSON.stringify(v) + cv.width + (R.tod() > 6.5 && R.tod() < 18.7 ? 'd' : 'n'); if (old(cv, key)) return Promise.resolve(true); const j = R.photo(v); return j ? bake(j, cv, key) : Promise.resolve(false); },
    city(cv, p) { const extra = p.extra; /* () → Promise<{objs, before, after}>: מה שלא טעון עכשיו (island/still.js) */ if (p.at) { const [x, z] = p.at, d = p.d || 78, h = p.h || 40, y = Math.max(0, heightAt(x, z) || 0); p = { x: p.from ? p.from[0] : x + d * 0.74, y: y + h, z: p.from ? p.from[1] : z + d * 0.67, lx: x, ly: y + (p.ly ?? 5), lz: z, fov: p.fov || 50 }; } const key = 'c:' + JSON.stringify(p) + cv.width; if (old(cv, key)) return Promise.resolve(true); const go = (x) => bake({ objs: [], layer: 0, world: true, ...x, pose: { near: 0.5, fov: 45, ...p } }, cv, key); return extra ? extra().then(go, () => go(null)) : go(null); },
    drop() { gen++; },
  };
}
