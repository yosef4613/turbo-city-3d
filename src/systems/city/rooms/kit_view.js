// ערכת החדרים — נוף אמיתי מהחלון (r5-biz-inside): מאחורי ההחשכה של הכניסה מצלמת המשחק עומדת רגע בחלון של הדירה (בגובה ובכיוון האמיתיים),
// והציור הרגיל של העיר — אותן תוכניות, אותה שעה, אותו מזג אוויר, אותן מכוניות — נשמר בטקסטורה אחת. החלונות דוגמים אותה לפי הכיוון שמביטים בו.
// העלות: 4–8 פריימים של העיר בכניסה (מאחורי ההחשכה), ובפנים — דגימה אחת בפיקסלים של חלון בלבד. אין ציור של העיר בזמן שבפנים.
// ב-place: ‎views: [{ storey: 1, x, y, z, yaw, side: 'n' }]‎ — עין בעולם, הכיוון החוצה, והצד של החלון בחדר (החדרים לא מסובבים, הבניין כן).
import * as THREE from 'three';

const SIDE_YAW = { n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 };
const TW = { low: 768, high: 1152 }, FOV = 60;
/** נקודת מבט מתוך צלע של בניין: d — מה ש-edgeDoor מחזיר, y — גובה מהקרקע, u — הזזה לאורך הקיר */
export const viewFrom = (d, y, o = {}) => ({ storey: o.storey ?? 1, side: o.side || 'n', x: d.wx + d.nx * 1.4 - d.nz * (o.u || 0), z: d.wz + d.nz * 1.4 + d.nx * (o.u || 0), y, yaw: Math.atan2(d.nx, -d.nz) + (o.turn || 0) });

export function createViews(ctx, frameHook) {
  const call = (fn, ...a) => { const R = ctx.api('render'); return R && R[fn] ? R[fn](...a) : undefined; };
  const cache = new Map(); // מזהה → {key, tiles, tex}
  let onFrame = null;
  frameHook(() => { if (onFrame) { const f = onFrame; onFrame = null; Promise.resolve().then(f); } }); // אחרי שהפריים צויר ולפני שהקנבס מתפנה
  const sync = () => ctx.sync ?? ctx.test;
  const drawn = () => new Promise((r) => { if (sync() && ctx.engine && ctx.engine.loop) { ctx.engine.loop.step(0); r(); return; } const t = setTimeout(r, 900); onFrame = () => { clearTimeout(t); r(); }; });
  const key = () => { const t = ctx.clock ? ctx.clock.tod : 12; return Math.round(t * 2) + ':' + call('weather') + ':' + call('quality'); };
  /** מצלם את הנופים של המקום; stop() → true אם הכניסה בוטלה */
  async function shoot(pl) {
    const V = pl.views; if (!V || !V.length || typeof document === 'undefined') return null;
    const cam = call('camera'), gl = call('canvas'); if (!cam || !gl) return null;
    const k = key(), old = cache.get(pl.id); if (old && old.key === k) return old;
    const w = TW[call('quality') === 'low' ? 'low' : 'high'], asp = Math.max(1.2, Math.min(2.2, gl.width / Math.max(1, gl.height))), h = Math.round(w / asp / 4) * 4;
    const hf = Math.atan(Math.tan(FOV * Math.PI / 360) * (gl.width / Math.max(1, gl.height))), cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * V.length;
    const g = cv.getContext('2d'), out = { key: k, V: [], tex: null, lim: hf * 1.84 }, fov0 = cam.fov, near0 = cam.near;
    try {
      for (let i = 0; i < V.length; i++) {
        const v = V[i], mats = [];
        for (let j = 0; j < 2; j++) {
          const a = v.yaw + (j ? 1 : -1) * hf * 0.86, p = v.pitch ?? -0.1;
          call('setCameraOverride', { x: v.x, y: v.y, z: v.z, lx: v.x + Math.sin(a) * 20, ly: v.y + p * 20, lz: v.z - Math.cos(a) * 20, fov: FOV });
          for (let n = j ? 2 : 4; n > 0; n--) await drawn(); // הפריימים הראשונים: רמות הפירוט של העיר מתעדכנות למצלמה החדשה
          g.drawImage(gl, w * j, h * i, w, h);
          cam.updateMatrixWorld(); const M = new THREE.Matrix4().extractRotation(cam.matrixWorld).transpose();
          // כיוון בחדר → כיוון בעולם: סיבוב סביב y כך שהקיר של החלון פונה לאן שהחזית האמיתית פונה
          mats.push(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, M).multiply(new THREE.Matrix4().makeRotationY(-v.yaw)));
        }
        out.V.push({ storey: v.storey ?? 1, side: SIDE_YAW[v.side || 'n'], mats, rect: new THREE.Vector4(0, 1 - (i + 1) / V.length, 0.5, 1 / V.length) });
      }
    } finally { call('setCameraOverride', null); cam.fov = fov0; cam.near = near0; cam.updateProjectionMatrix(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.name = 'rooms-view'; out.tex = tex; out.cv = cv;
    if (old) old.tex.dispose(); cache.delete(pl.id); cache.set(pl.id, out);
    while (cache.size > 2) { const [id, q] = cache.entries().next().value; q.tex.dispose(); cache.delete(id); }
    return out;
  }
  /** מחבר את הנוף לקומות של מבנה שנבנה (W — prepareBuilding) */
  function apply(W, shot) {
    for (const Q of W.ST) { const v = shot && shot.V.find((q) => q.storey === Q.S.i), U = Q.US; if (!U.uViewN) continue; U.uViewN.value = v ? shot.lim : 0; if (!v) continue; U.uViewA.value = v.side; U.uView.value = shot.tex; U.uVM.value[0].copy(v.mats[0]); U.uVM.value[1].copy(v.mats[1]); U.uVRect.value.copy(v.rect); }
  }
  return { shoot, apply, shots: () => [...cache.entries()].map(([id, q]) => ({ id, key: q.key, w: q.cv.width, h: q.cv.height })), canvas: (id) => (cache.get(id) || {}).cv || null };
}
/** ברירת מחדל לאחידים של קומה */
export const viewUniforms = () => ({ uViewN: { value: 0 }, uViewA: { value: 0 }, uView: { value: null }, uVM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uVRect: { value: new THREE.Vector4() } });
export const VIEW_GLSL = /* glsl */`
uniform float uViewN, uViewA; uniform sampler2D uView; uniform mat4 uVM[2]; uniform vec4 uVRect;
// הצילום כבר עבר את מיפוי הטונים של החוץ (render/tone.js); כאן הופכים אותו, כדי שהמעבר של הפנים יחזיר בדיוק את אותו צבע
vec3 viewUntone(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c /= mix(vec3(0.95, 0.99, 1.07), vec3(1.02, 1.0, 0.965), smoothstep(0.0, 0.5, l));
  l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = clamp(vec3(l) + (c - l) / 1.10, 0.0, 0.93);
  vec3 a = 2.51 - 2.43 * c, b = 0.075 - 0.72 * c; return (-b + sqrt(b * b + 0.56 * a * c)) / (2.0 * a) * 1.58;
}
bool cityView(vec3 d, out vec3 c) {
  c = vec3(0.0); if (uViewN < 0.1) return false;
  { float ca = cos(uViewA), sa = sin(uViewA); d = vec3(d.x * ca + d.z * sa, d.y, d.z * ca - d.x * sa); } // הצד שצולם (side) הוא הקדימה של הצילום
  // חלון צד מביט אל מעבר למה שצולם (uViewN — חצי הזווית): במקום למרוח את הפיקסל האחרון, הנוף מתקפל בחזרה
  float az = atan(d.x, -d.z), hr = length(d.xz); if (abs(az) > uViewN) { az = sign(az) * max(2.0 * uViewN - abs(az), 0.0); d = vec3(sin(az) * hr, d.y, -cos(az) * hr); }
  vec4 p = uVM[0] * vec4(d, 0.0), q = uVM[1] * vec4(d, 0.0); vec2 a = p.xy / max(p.w, 1e-3), b = q.xy / max(q.w, 1e-3);
  float s = (p.w > 0.0 && abs(a.x) <= 1.0) ? 0.0 : 1.0; if (s > 0.5) { if (q.w <= 0.0) { if (p.w <= 0.0) return false; s = 0.0; } else a = b; }
  a = clamp(a, vec2(-0.998), vec2(0.998)) * 0.5 + 0.5;
  c = viewUntone(texture2D(uView, uVRect.xy + vec2(a.x + s, a.y) * uVRect.zw).rgb); return true;
}
`;
