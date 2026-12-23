// (r4-gfx-streets) טקסטורת המרקמים של הקרקע (ground_paint.js): נצבעת ב-Worker במקביל לבנייה; בלי Worker (או בתקלה) — כאן.
// groundTex() → הטקסטורה מיד (נתונים ריקים עד שמוכן); groundReady() → Promise כשהנתונים בפנים (city.init מחכה לו בסוף).
import * as THREE from 'three';
import { SIZE, LAYER_COUNT, paintGround } from './ground_paint.js';

let tex = null, ready = null;
export function groundTex() {
  if (tex) return tex;
  tex = new THREE.DataArrayTexture(null, SIZE, SIZE, LAYER_COUNT);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4;
  const put = (D) => { tex.image.data = D; tex.needsUpdate = true; };
  ready = new Promise((ok) => {
    let done = false;
    const local = () => { if (done) return; done = true; put(paintGround()); ok(); };
    let w = null;
    try { w = new Worker(new URL('./ground_worker.js', import.meta.url), { type: 'module' }); } catch { local(); return; }
    const timer = setTimeout(() => { w.terminate(); local(); }, 15000);
    w.onmessage = (e) => { clearTimeout(timer); w.terminate(); if (done) return; done = true; put(e.data); ok(); };
    w.onerror = () => { clearTimeout(timer); w.terminate(); local(); };
  });
  return tex;
}
export const groundReady = () => { groundTex(); return ready; };
