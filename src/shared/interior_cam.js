// מצלמת הפנים המשותפת (r3-interior-cam) — בקשת הבעלים: "פתאום בתוך הבית אני כאילו הולך באמת (גוף ראשון), כשבעיר אני
// רואה את השחקן שלי — תמיד צריך לראות אותו". בכל מבנה פנימי (הבית, הטרמינל, ובהמשך הקניון, המוסך, בית 8 הרמות):
// רואים את יוסף (אותו מודל ואותה אנימציה של player — דרך player.puppet) והמצלמה מאחור ומעט מעל, מסתובבת עם העכבר/המקשים.
//  • מאחור 2.6 מ' (בריצה 2.95), גובה ~1.9 מעל הרצפה; קיר מאחור — המצלמה מתקרבת מיד (ומתרחקת בהדרגה), לא עוברת קירות,
//    לא עולה לתקרה ולא יורדת לרצפה. קרוב מדי לגוף — הדמות מוסתרת (לא רואים "מבפנים").
//  • רהיט/מדף שנכנס בין המצלמה לשחקן — שקוף (חור מנוקד סביב הקו מהמצלמה לחזה): patchOccluder בחומר של המבנה.
//  • הגדרות: "מצלמה בפנים: מאחור / גוף ראשון" (interiorCam) · C מחליף גם בפנים.
//  • מעבר חלק: בכניסה — מהמצלמה של החוץ אל המצלמה שמאחור (0.7 ש'); בין מאחור לגוף ראשון — 0.4 ש'.
//
// החיבור במבנה (שורה-שתיים):
//   const view = createInteriorView(ctx, { toWorld, heading, block, ceiling, floor, layer });  // בכניסה
//   view.step();            // ב-update (המקש C)
//   view.frame(st, dt);     // ב-frame, במקום setCameraOverride — st: {x, z, y (רצפה), eyeY, yaw, pitch, speed, run, seated, seatH, seatBack}
//   view.release();         // ביציאה
// הכול במרחב המקומי של המבנה (x, y, z; y למעלה; קדימה = (sin yaw, ‎-cos yaw)) — toWorld ממיר לעולם.
import * as THREE from 'three';

export const INTERIOR_CAM = { dist: 2.6, run: 0.35, pivot: 1.5, shoulder: 0.22, elev: 0.15, fov: 66, fovFirst: 68, minDist: 0.3, hideDist: 0.66 };

// ---------- שקיפות של מה שבין המצלמה לשחקן (בחומר של המבנה) ----------
// uOccA — המצלמה, uOccB — החזה של השחקן (שניהם במרחב המקומי של הרשת = vLoc), uOccR — רדיוס (0 = כבוי)
export const OCC_UNIFORMS = {
  uOccA: { value: new THREE.Vector3() },
  uOccB: { value: new THREE.Vector3() },
  uOccR: { value: 0 },
};
// אותו דבר בקואורדינטות עולם (occludable — לחומרים רגילים שרשתות שלהם מוזזות/מסובבות: מכוניות, אנשים, מתקנים)
export const OCC_W_UNIFORMS = {
  uOccWA: { value: new THREE.Vector3() },
  uOccWB: { value: new THREE.Vector3() },
  uOccWR: { value: 0 },
};
const OCC_HEAD = /* glsl */`
uniform vec3 uOccA;
uniform vec3 uOccB;
uniform float uOccR;
`;
// הרדיוס קטן ליד המצלמה (לא חותכים את הקיר שהמצלמה צמודה אליו) וליד השחקן (לא חותכים את מה שמולו);
// בשוליים — דפוס שחמט (שקיפות חלקית), במרכז — חור מלא
export const occBody = (P, A, B, Rr) => /* glsl */`
if (${Rr} > 0.0) {
  vec3 oab = ${B} - ${A};
  float otq = clamp(dot(${P} - ${A}, oab) / max(dot(oab, oab), 1e-4), 0.0, 1.0);
  float orr = ${Rr} * smoothstep(0.06, 0.3, otq) * (1.0 - smoothstep(0.86, 1.0, otq));
  float odq = length(${P} - ${A} - oab * otq);
  if (odq < orr) {
    float ock = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
    if (odq < orr * 0.62 || ock < 0.5) discard;
  }
}
`;
const OCC_BODY = occBody('vLoc', 'uOccA', 'uOccB', 'uOccR');
// לקרוא מתוך onBeforeCompile של החומר — אחרי שה-FRAG_HEAD שלו (עם varying vec3 vLoc) כבר נוסף
export function patchOccluder(sh) {
  Object.assign(sh.uniforms, OCC_UNIFORMS);
  sh.fragmentShader = OCC_HEAD + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + OCC_BODY);
}
export const OCC_KEY = '-occ1';
// חומר רגיל (MeshStandard וכו'): מוסיף מיקום בעולם (vOccW) והשקיפות בקואורדינטות עולם — עובד גם לרשתות מוזזות/מסובבות.
// לא נוגע בחומר שכבר יש לו onBeforeCompile משלו (שם — patchOccluder מתוך ה-onBeforeCompile שלו).
// chain — גם לחומר עם onBeforeCompile משלו (הדמויות): קודם שלו, ואחריו ההסתרה.
export function occludable(mat, chain = false) {
  const was = mat && mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? mat.onBeforeCompile : null;
  if (!mat || mat.userData.tcOcc || (was && !chain)) return mat;
  mat.userData.tcOcc = true;
  mat.onBeforeCompile = (sh, r) => {
    if (was) was.call(mat, sh, r);
    Object.assign(sh.uniforms, OCC_W_UNIFORMS);
    sh.vertexShader = 'varying vec3 vOccW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvOccW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vOccW;\nuniform vec3 uOccWA;\nuniform vec3 uOccWB;\nuniform float uOccWR;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + occBody('vOccW', 'uOccWA', 'uOccWB', 'uOccWR'));
  };
  const prev = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => prev() + OCC_KEY + 'v';
  mat.needsUpdate = true;
  return mat;
}

// ---------- חסימה גנרית: קטעי קיר [ax,az,bx,bz,t] ומלבנים מסובבים {x,z,hw,hd,c,s,top?} ----------
// מלבן בלי top (או נמוך מהמצלמה) לא חוסם את המצלמה; קטע דק מ-minT (מעקה) — לא חוסם
export function segBoxBlock(segs, boxes, r = 0.2, minT = 0.031) {
  return (x, z, y) => {
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s[4] < minT) continue;
      const dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz || 1e-9;
      let u = ((x - s[0]) * dx + (z - s[1]) * dz) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u;
      const px = s[0] + dx * u - x, pz = s[1] + dz * u - z;
      const rr = r + s[4];
      if (px * px + pz * pz < rr * rr) return true;
    }
    if (boxes) for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!(b.top > y - 0.12)) continue;
      const dx = x - b.x, dz = z - b.z;
      const c = b.c ?? 1, s = b.s ?? 0;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const qx = Math.max(Math.abs(lx) - b.hw, 0), qz = Math.max(Math.abs(lz) - b.hd, 0);
      if (qx * qx + qz * qz < r * r) return true;
    }
    return false;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; else if (a < -Math.PI) a += Math.PI * 2; return a; };
const angDamp = (a, b, lambda, dt) => a + wrap(b - a) * (1 - Math.exp(-lambda * dt));
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function interiorCamMode(ctx) {
  if (ctx && ctx.engine && ctx.engine.phoneCam) return 'first'; // מצלמת הטלפון (ui/camera.js): רואים דרך המסך שביד
  const v = ctx && ctx.settings ? ctx.settings.get('interiorCam') : null;
  return v === 'first' ? 'first' : 'behind';
}

// o: { toWorld(x, y, z, out) → out (עולם), heading(yaw) → כיוון בעולם, block(x, z, y) → true אם המצלמה לא יכולה להיות שם,
//      ceiling(x, z, y) → גובה התקרה המקומי, floor?(x, z, y) → גובה הרצפה מתחת (או null), layer — שכבת הפנים (0 = הסצנה הרגילה),
//      steer? — בחדר קטן או בפינה המצלמה פונה מעט לצד הפנוי (steerPick), cut? — רדיוס השקיפות (ברירת מחדל 0.5; ‏0 — לא חותכים כלום,
//      למבנה שבו block מכיר גם כל רהיט ודבר תלוי: אז אין מה שיסתיר) }
export function createInteriorView(ctx, o) {
  const C = INTERIOR_CAM;
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const layer = o.layer | 0;
  const v = {
    started: false, mode: interiorCamMode(ctx), camYaw: 0, bodyYaw: 0, dist: C.dist, coll: 99, blend: null,
    pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: C.fov, visible: true, hiddenBody: false,
    pivot: new THREE.Vector3(), lastY: 0, vy: 0, lift: 0, liftT: 0, mir: 0, mirClose: false, mirOff: null, mirSide: 0, side: 0,
    off: 0, offT: 0, sh: 1, shT: 1, pickT: 0, // steer: הזווית הצדה והכתף
  };
  const cutR = Number.isFinite(o.cut) ? o.cut : 0.5;
  const P = { x: 0, y: 0, z: 0, heading: 0, speed: 0, run: 0, seat: 0, seatH: 0.46, climb: 0, layer, visible: true, noShade: !!o.noShade };
  const wA = new THREE.Vector3(), wB = new THREE.Vector3(), tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const out = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: C.fov };
  const cutPos = new THREE.Vector3(), cutLook = new THREE.Vector3();
  let cutK = 0, cutFov = 55, cutHard = false;
  const toW = (x, y, z, dst) => { const r = o.toWorld(x, y, z, dst); if (r && r !== dst) dst.set(r.x, r.y, r.z); return dst; };

  // הזווית של "מבט במראה": מלפנים, ואם יש שם רהיט או קיר — הזווית הקרובה ביותר לחזית שבה רואים את יוסף ממרחק סביר
  function mirrorAngle(st, floorY) {
    const want = v.mirClose ? 1.35 : 2.6; let best = Math.PI * 0.94, bd = -1;
    for (const k of [0.94, 1.12, 0.8, 1.26, 0.66, 1.4]) {
      const yaw = st.yaw + Math.PI * k, bx = -Math.sin(yaw), bz = Math.cos(yaw), sx = st.x + Math.cos(yaw) * C.shoulder, sz = st.z + Math.sin(yaw) * C.shoulder, y = floorY + C.pivot - (st.seated ? 0.42 : 0);
      const ox = o.block(sx, sz, y) ? st.x : sx, oz = ox === st.x ? st.z : sz; let d = 0.12;
      while (d < want && !o.block(ox + bx * d, oz + bz * d, y + d * 0.15)) d += 0.08;
      if (d > bd + 0.2) { bd = d; best = Math.PI * k; } if (d >= 1.3) break;
    }
    return best;
  }

  // steer: כמה המצלמה פונה הצדה מאחורי יוסף (offT, רדיאנים) ומאיזו כתף (sideT) — כדי שתהיה במרחק טוב ושקיר או ארון לא ימלא חצי מסך.
  // לכל אפשרות: המרחק הפנוי מאחור, פחות מה שקרוב למצלמה בשדה הראייה. נשארים בבחירה הקודמת עד שיש טובה ממנה בהרבה.
  const LIFT2 = [0.3, 0.6], LIFTS = [0.3, 0.6, 0.9]; // steer: בפינה צפופה גם מבט גבוה, כדי שיוסף ייראה
  const OFFS = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9], SIDE = [1.3, -1.3, 1.75, -1.75, 2.2, -2.2], FAN = [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75];
  // כמה הציר יכול לזוז הצדה (עד want) ועדיין להישאר עם רווח קטן מהקיר — ציר שנוגע בקיר היה מפיל את המצלמה אל תוך הדמות
  function shoulderFree(st, cx, cz, py, want) { let q = want; while (q > 0.02 && o.block(st.x + cx * (q + 0.07), st.z + cz * (q + 0.07), py)) q -= 0.05; return Math.max(0, q); }
  function steerPick(st, base, py, want, elev) {
    const ce = Math.cos(elev), se = Math.sin(elev), moving = (st.speed || 0) > 0.4, cost = moving ? 0.9 : 0.5;
    let bs = -1e9, bo = 0, bd = 1, bestD = 0;
    const scan = (list) => { for (const off of list) for (const sd of [1, -1]) {
      const yaw = base + off, sn = Math.sin(yaw), cs = Math.cos(yaw);
      const sh = shoulderFree(st, cs * sd, sn * sd, py, C.shoulder), x = st.x + cs * sd * sh, z = st.z + sn * sd * sh; let d = 0.12, s = (sh - C.shoulder) * 0.7;
      for (; d <= want; d += 0.12) { const X = x - sn * ce * d, Y = py + se * d, Z = z + cs * ce * d, c = o.ceiling ? o.ceiling(X, Z, Y) : 99, f = o.floor ? o.floor(X, Z, Y) : null; if (Y > c - 0.18 || (f != null && Y < f + 0.35) || o.block(X, Z, Y)) break; }
      d = Math.max(0, d - 0.12);
      const X = x - sn * ce * d, Y = py + se * d, Z = z + cs * ce * d;
      for (const a of FAN) { const fx = Math.sin(yaw + a), fz = -Math.cos(yaw + a); let q = 0.15; while (q < 1.05 && !o.block(X + fx * q, Z + fz * q, Y - q * 0.25)) q += 0.15; s -= (1.05 - Math.min(q, 1.05)) * 0.32; }
      s += Math.min(d, 2.3) - (d < C.hideDist ? 2.2 : d < 0.95 ? 0.4 : 0) - Math.abs(off) * cost - (sd < 0 ? 0.08 : 0) + (off === v.offT && sd === v.shT ? 0.3 : 0);
      if (s > bs) { bs = s; bo = off; bd = sd; bestD = d; }
    } };
    scan(OFFS);
    // עומד צמוד לפינה או בין ארון לקיר, ומאחוריו אין מקום: מבט מהצד, כדי שיוסף ייראה
    if (!moving && bestD < 0.95) scan(SIDE);
    v.offT = bo; v.shT = bd;
  }

  // לאן יוסף פונה כשהוא מתלבש: אל הצד הפתוח ביותר בחדר (שם תעמוד המצלמה), ואם שווה — הכי קרוב לגב אל הארון
  function openSide(st) {
    const y0 = st.y || 0, R = 2.8; let best = st.yaw, bs = -1;
    for (let k = 0; k < 24; k++) {
      const yaw = st.yaw + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, fx = Math.sin(yaw), fz = -Math.cos(yaw); let free = R;
      for (const s of [0, -0.35, 0.35]) for (const h of [0.9, 1.6]) for (let d = 0.35; d < free; d += 0.1) if (o.block(st.x + fx * d - fz * s, st.z + fz * d + fx * s, y0 + h)) { free = d; break; }
      if (free > bs + 0.25) { bs = free; best = yaw; }
    }
    return best;
  }

  // המצב הרצוי (מקומי) → v.pos / v.look / v.fov
  function desired(st, dt, mode) {
    const floorY = st.y || 0;
    if (mode === 'first') {
      const ey = Number.isFinite(st.eyeY) ? st.eyeY : floorY + 1.62;
      const cp = Math.cos(st.pitch || 0);
      v.pos.set(st.x, ey, st.z);
      v.look.set(st.x + Math.sin(st.yaw) * cp, ey + Math.sin(st.pitch || 0), st.z - Math.cos(st.yaw) * cp);
      v.fov = C.fovFirst;
      v.hiddenBody = true;
      v.camYaw = st.yaw; v.coll = 99;
      return;
    }
    // "מבט במראה" (view.mirror): המצלמה מקיפה את יוסף ומראה אותו מלפנים, עד שהזמן עובר או שהוא זז
    if (v.mir > 0) { v.mir -= dt; if ((st.speed || 0) > 0.4) v.mir = 0; }
    if (v.mir > 0 && v.mirOff == null) v.mirOff = mirrorAngle(st, floorY);
    v.camYaw = angDamp(v.camYaw, st.yaw + (v.mir > 0 ? v.mirOff : 0), v.mir > 0 || v.mirBack > 0 ? 4 : 10, dt); v.mirBack = v.mir > 0 ? 1.2 : Math.max(0, (v.mirBack || 0) - dt);
    const near = v.mir > 0 && v.mirClose;
    let elev = clamp(C.elev - (st.pitch || 0) * 0.55 + (st.tilt || 0), -0.12, 0.85); // tilt — על מדרגות נעות: המצלמה מקבילה לשיפוע
    const seatDrop = st.seated ? 0.42 : 0;
    if (o.steer) {
      if (v.mir > 0 || st.climb) { v.offT = 0; v.shT = 1; v.pickT = 0; }
      else if ((v.pickT -= dt) <= 0) { v.pickT = 0.12; steerPick(st, st.yaw, floorY + C.pivot - seatDrop, C.dist + C.run * (st.run || 0), elev); }
      v.off = damp(v.off, v.offT, 3.5, dt); v.sh = damp(v.sh, v.shT, 4, dt);
    }
    const yaw = v.camYaw + v.off;
    // הציר: מעט ימינה מהכתף (כמו בחוץ); אם הציר עצמו בתוך קיר — מרכז הגוף
    let px = st.x + Math.cos(yaw) * C.shoulder, pz = st.z + Math.sin(yaw) * C.shoulder;
    const py = floorY + C.pivot - seatDrop;
    if (o.steer) { const q = shoulderFree(st, Math.cos(yaw) * Math.sign(v.sh || 1), Math.sin(yaw) * Math.sign(v.sh || 1), py, C.shoulder * Math.abs(v.sh)) * Math.sign(v.sh || 1); px = st.x + Math.cos(yaw) * q; pz = st.z + Math.sin(yaw) * q; }
    else if (o.block(px, pz, py)) { px = st.x; pz = st.z; }
    v.pivot.set(px, py, pz);
    const want = near ? 1.25 : C.dist + C.run * (st.run || 0) + (st.far || 0); // far, up — מקום שמסתכלים בו על משהו גדול (קיר מפה): רחוק יותר, והמבט גבוה יותר
    // הקרן מהציר אחורה (בזווית e): עד הקיר/הרהיט הגבוה הראשון, או עד התקרה/הרצפה
    const ray = (e) => {
      const ce = Math.cos(e), se = Math.sin(e);
      const bx = -Math.sin(yaw) * ce, by = se, bz = Math.cos(yaw) * ce;
      for (let d = 0.12; d <= want + 1e-6; d += 0.08) {
        const x = px + bx * d, y = py + by * d, z = pz + bz * d;
        const ceil = o.ceiling ? o.ceiling(x, z, y) : 99;
        const fl = o.floor ? o.floor(x, z, y) : null;
        if (o.block(x, z, y) || y > ceil - 0.18 || (fl != null && y < fl + 0.35)) return Math.max(0, d - 0.1);
      }
      return want;
    };
    // קיר קרוב מאחור: מנסים גם זוויות גבוהות יותר (מבט מעל הכתף, מלמעלה) — ובוחרים את זו שמשאירה הכי הרבה מרחק
    let allow;
    // רק כשממש צפוף (פחות מ-1.2 מ'): הזווית הנמוכה ביותר שנותנת לפחות 1.4 מ' (מבט מאחור עדיף על מבט מלמעלה)
    const base = ray(elev);
    if (base < 1.2) {
      let bestE = 0, bestA = base;
      for (const ex of o.steer ? LIFTS : LIFT2) { const a = ray(elev + ex); if (a > bestA + 0.25) { bestA = a; bestE = ex; } if (a >= 1.4) break; }
      v.liftT = bestE;
    } else v.liftT = 0;
    v.lift = damp(v.lift, v.liftT, 3, dt);
    elev = Math.min(1.2, elev + v.lift);
    allow = ray(elev);
    const ce = Math.cos(elev), se = Math.sin(elev);
    const bx = -Math.sin(yaw) * ce, by = se, bz = Math.cos(yaw) * ce;
    v.coll = allow < v.coll ? allow : damp(v.coll, allow, 4, dt);
    // לא נכנסים לקיר גם במרחק המינימלי: צמוד מאוד לקיר — המצלמה בציר (והדמות מוסתרת, כמו גוף ראשון)
    v.dist = Math.max(Math.min(C.minDist, allow), Math.min(want, v.coll));
    v.pos.set(px + bx * v.dist, py + by * v.dist, pz + bz * v.dist);
    // מבט: מעט לפני השחקן ומתחת לראש — כל הגוף בפריים (הראש בשליש העליון, הרגליים מעל תחתית המסך)
    const ahead = 2.0;
    v.look.set(st.x + Math.sin(yaw) * ahead, floorY + (near ? 1.52 : 0.95) - seatDrop * 0.6 - Math.min(0.9, (elev - C.elev) * 1.6) + (st.up || 0), st.z - Math.cos(yaw) * ahead);
    // לצד מסך הארון (side): המצלמה מסתובבת מעט, ויוסף עומד בצד המסך ולא מאחורי הלוח
    v.side = damp(v.side, v.mir > 0 ? v.mirSide : 0, 5, dt);
    if (Math.abs(v.side) > 0.002) { const c = Math.cos(v.side), s = Math.sin(v.side), x = v.look.x - v.pos.x, z = v.look.z - v.pos.z; v.look.x = v.pos.x + x * c - z * s; v.look.z = v.pos.z + x * s + z * c; }
    v.fov = C.fov + 3 * (st.run || 0);
    v.hiddenBody = v.dist < C.hideDist + (v.hiddenBody ? 0.08 : 0); // הגוף ברוחב חצי מטר: קרוב מזה המצלמה כבר בתוך החולצה
  }

  function startBlend(dur) {
    const cam = call('render', 'camera');
    if (!cam) { v.blend = null; return; }
    // נקודת המוצא: המצלמה כפי שהיא עכשיו (בעולם) + נקודת מבט 5 מ' לפניה
    tA.copy(cam.position);
    tB.set(0, 0, -5).applyQuaternion(cam.quaternion).add(cam.position);
    v.blend = { t: 0, dur, pos: tA.clone(), look: tB.clone(), fov: cam.fov };
  }

  return {
    // ב-update: C מחליף מאחור ↔ גוף ראשון (ונשמר בהגדרות)
    step() {
      if (ctx.input && ctx.input.pressed && ctx.input.pressed('camera')) this.toggle();
    },
    toggle() {
      const next = interiorCamMode(ctx) === 'first' ? 'behind' : 'first';
      try { ctx.settings.set('interiorCam', next); } catch { /* */ }
      ctx.emit && ctx.emit('player:interior-cam', { mode: next });
      return next;
    },
    /** להראות את יוסף מלפנים (בגד חדש, תספורת): sec שניות; close — רק הפנים; side — רדיאנים: המצלמה פונה ימינה ויוסף נשאר בצד שמאל של המסך (ליד לוח פתוח) */
    openSide,
    mirror(sec = 3, close = false, side = 0) { if (!(v.mir > 0 && v.mirClose === !!close)) v.mirOff = null; v.mir = sec; v.mirClose = !!close; v.mirSide = side; },
    mode: () => v.mode,
    /** מיקום המצלמה (מקומי, קריאה בלבד) — מאחור; בגוף ראשון null */
    camera: () => (v.mode === 'behind' && v.started ? v.pos : null),
    // st — מצב ההולך (מקומי); dt — שניות אמיתיות
    frame(st, dt = 1 / 60) {
      dt = clamp(dt || 1 / 60, 0.0005, 0.1);
      const mode = v.mir > 0 ? 'behind' : interiorCamMode(ctx);
      if (!v.started) {
        v.started = true; v.mode = mode; v.camYaw = st.yaw; v.bodyYaw = st.yaw; v.coll = 99; v.lastY = st.y || 0; v.off = v.offT = 0; v.sh = v.shT = 1; v.pickT = 0;
        startBlend(0.7);
      } else if (mode !== v.mode) { v.mode = mode; startBlend(0.4); }
      desired(st, dt, mode);
      // המצלמה בעולם
      toW(v.pos.x, v.pos.y, v.pos.z, wA);
      toW(v.look.x, v.look.y, v.look.z, wB);
      let fov = v.fov;
      if (v.blend) {
        const b = v.blend;
        b.t += dt;
        const e = easeIO(clamp(b.t / b.dur, 0, 1));
        wA.lerpVectors(b.pos, wA, e); wB.lerpVectors(b.look, wB, e);
        fov = b.fov + (fov - b.fov) * e;
        if (b.t >= b.dur) v.blend = null;
      }
      // קטע מצולם של משימה בתוך חדר (player.cameraCut): מעבר רך אליו ובחזרה
      {
        const ct = call('player', 'cutNow') || null;
        // hard — חיתוך ישר (סצנות הבית: השוט הראשון עומד במקום מהפריים הראשון, בלי מעוף דרך הקיר)
        if (ct) { cutHard = !!ct.hard; cutPos.set(ct.x, ct.y, ct.z); cutLook.set(ct.lx, ct.ly, ct.lz); cutFov = ct.fov || 55; }
        cutK = cutHard ? (ct ? 1 : 0) : clamp(cutK + (ct ? 1 : -1) * dt / 0.5, 0, 1);
        if (cutK > 0) { const e = easeIO(cutK); wA.lerp(cutPos, e); wB.lerp(cutLook, e); fov += (cutFov - fov) * e; }
      }
      out.x = wA.x; out.y = wA.y; out.z = wA.z; out.lx = wB.x; out.ly = wB.y; out.lz = wB.z; out.fov = fov;
      call('render', 'setCameraOverride', out);
      // שקיפות של מה שבין המצלמה לחזה (רק מאחור)
      if (mode === 'behind' && !v.blend && cutK <= 0) {
        OCC_UNIFORMS.uOccA.value.copy(v.pos);
        OCC_UNIFORMS.uOccB.value.set(st.x, (st.y || 0) + (st.seated ? 0.85 : 1.2), st.z);
        OCC_UNIFORMS.uOccR.value = o.occ ?? cutR; // occ — רדיוס אחר: באונייה מעבר לקיר רואים את העולם, ולכן החור קטן ולא חותך קיר שליד המצלמה
        OCC_W_UNIFORMS.uOccWA.value.copy(wA);
        toW(st.x, (st.y || 0) + (st.seated ? 0.85 : 1.2), st.z, OCC_W_UNIFORMS.uOccWB.value);
        OCC_W_UNIFORMS.uOccWR.value = cutR;
      } else { OCC_UNIFORMS.uOccR.value = 0; OCC_W_UNIFORMS.uOccWR.value = 0; }
      // הדמות: אותו יוסף של player, במקום ההולך
      const fy = st.y || 0;
      v.vy = damp(v.vy, (fy - v.lastY) / dt, 8, dt); v.lastY = fy;
      v.bodyYaw = angDamp(v.bodyYaw, st.yaw, 16, dt);
      // ישיבה על קצה (מיטה): הגוף מעט אחורה מנקודת ההולך — האגן על המזרן
      const sb = st.seated ? (st.seatBack || 0) : 0;
      toW(st.x - Math.sin(st.yaw) * sb, fy, st.z + Math.cos(st.yaw) * sb, tA);
      P.x = tA.x; P.y = tA.y; P.z = tA.z;
      P.heading = o.heading ? o.heading(v.bodyYaw) : v.bodyYaw;
      P.speed = st.seated ? 0 : (st.speed || 0);
      P.run = st.run || 0;
      P.seat = st.seated ? 1 : 0;
      P.seatH = st.seatH || 0.46;
      P.climb = v.vy;
      P.visible = (!v.hiddenBody || cutK > 0.4 || !!v.blend && mode === 'behind') && !v.testHide;
      call('player', 'puppet', P);
      return out;
    },
    release() {
      OCC_UNIFORMS.uOccR.value = 0; OCC_W_UNIFORMS.uOccWR.value = 0;
      call('player', 'puppet', null);
      v.started = false; v.blend = null;
    },
    // לבדיקות: המצב, המרחק מהציר, האם הדמות מוצגת, המצלמה המקומית
    // לבדיקות: הסתרת הדמות (השוואת פיקסלים עם/בלי)
    testHide(on) { v.testHide = !!on; },
    debug: () => ({ blocked: v.mode === 'behind' && !!o.block(v.pos.x, v.pos.z, v.pos.y), mode: v.mode, floor: +v.lastY.toFixed(2), dist: +v.dist.toFixed(2), coll: +Math.min(99, v.coll).toFixed(2), body: !v.hiddenBody, cut: cutR, off: +v.off.toFixed(2), offT: v.offT, side: +v.sh.toFixed(2), blend: !!v.blend, cam: { x: +v.pos.x.toFixed(2), y: +v.pos.y.toFixed(2), z: +v.pos.z.toFixed(2) }, pivot: { x: +v.pivot.x.toFixed(2), y: +v.pivot.y.toFixed(2), z: +v.pivot.z.toFixed(2) } }),
  };
}
