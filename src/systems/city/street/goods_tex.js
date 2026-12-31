// (r4-gfx-streets) טקסטורת הסחורה לחלונות הראווה: 16 סוגים × 2 שכבות (קיר אחורי, תצוגת חלון), מצוירת ב-goods.js
import * as THREE from 'three';
import { GW, GH, drawGoods } from './goods.js';
import { TYPE_COUNT } from './types.js';
import { drain } from '../../../shared/slice.js';
import { keepCached } from '../../../core/boot_cache.js';

export const buildGoodsTex = () => drain(goodsTexSteps());
// שכבה בכל פעם: city מקדים את זה בזמן ההמתנה לכבישים (core/early.js)
export function* goodsTexSteps(old = null) {
  const n = TYPE_COUNT * 2, size = GW * GH * 4 * n;
  if (old && old.length === size) return texOf(old, n); // הפיקסלים מהפתיחה הקודמת (core/boot_cache.js)
  const D = new Uint8Array(size);
  const c = document.createElement('canvas'); c.width = GW; c.height = GH;
  const g = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < n; i++) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, GW, GH);
    g.save(); try { drawGoods(g, i >> 1, i & 1); } catch { /* שכבה ריקה */ } g.restore();
    const d = g.getImageData(0, 0, GW, GH).data;
    // מתחת לפיקסלים השקופים — הצבע הממוצע של השכבה (בלי הילה שחורה בסינון)
    let r = 0, gg = 0, b = 0, k = 0;
    for (let p = 0; p < d.length; p += 16) if (d[p + 3] > 200) { r += d[p]; gg += d[p + 1]; b += d[p + 2]; k++; }
    if (k) { r /= k; gg /= k; b /= k; }
    for (let p = 0; p < d.length; p += 4) if (d[p + 3] < 8) { d[p] = r; d[p + 1] = gg; d[p + 2] = b; }
    D.set(d, i * GW * GH * 4);
    yield;
  }
  keepCached('city.goods', D);
  return texOf(D, n);
}
function texOf(D, n) {
  const t = new THREE.DataArrayTexture(D, GW, GH, n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
