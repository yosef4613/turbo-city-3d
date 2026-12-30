// פנים — "מפת החדר": מבט־על של כל המבנה בטקסטורה אחת, שממנה השיידר (material.js) לוקח את כל האור.
// 2×2 אריחים: ימין/שמאל — [אור המנורות RGB + צל מגע A] | [מנורות להשתקפות R, אור יום G, כתמי שמש B]; למעלה/למטה — שני מפלסים.
// כאן רק אוספים את המנורות, אזורי היום והרהיטים; החישוב עצמו — roommap_calc.js (ב-Worker, או בצעדים בחוט הראשי).
import * as THREE from 'three';
import { plugTexture } from '../../../shared/plug_texture.js';

export function createRoomMap({ x0, x1, z0, z1, px = 0.145, levels = 1, y2 = 100 }) {
  const W = Math.max(8, Math.round((x1 - x0) / px)), H = Math.max(8, Math.round((z1 - z0) / px));
  const lamps = [], areas = [], suns = [], boxes = [];
  const sx = W / (x1 - x0), sz = H / (z1 - z0);
  return {
    size: [W * 2, H * levels],
    // מנורה: r — רדיוס הכתם, i — עוצמה, c — צבע [r,g,b] 0..1, w/d — הגוף הנראה (להשתקפות), clip — גבולות החדר (האור לא עובר קירות)
    lamp(o) { lamps.push(o); },
    // אזור מתחת לחלון גג: אור יום (i) עם שוליים רכים f
    day(ax, az, bx, bz, i = 1, f = 2, lv = 0) { areas.push({ ax, az, bx, bz, i, f, lv }); },
    // כתם שמש: מקבילית [[x,z]×4]
    sun(poly, i = 1, lv = 0) { suns.push({ poly, i, lv }); },
    // רהיט/קיר: צל מגע. h — גובה (נמוך = צל חלש)
    box(ax, az, bx, bz, h = 1, lv = 0) { boxes.push({ ax: Math.min(ax, bx), az: Math.min(az, bz), bx: Math.max(ax, bx), bz: Math.max(az, bz), h, lv }); },
    data: () => ({ W, H, levels, x0, z0, sx, sz, lamps, areas, suns, boxes }),
    texture(T) {
      const tex = new THREE.DataTexture(T, W * 2, H * levels, THREE.RGBAFormat);
      tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
      return tex;
    },
    apply(U, tex) {
      plugTexture(U.uMap, tex); U.uMapT.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); U.uMapS.value.set(0.5 / W, 0.5 / H, levels, y2);
    },
  };
}
