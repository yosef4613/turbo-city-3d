// שלוליות האור של הפנסים — בלי אורות דינמיים ובלי מישורים שקופים: טקסטורת נתונים (RGBA32F, ‏NEAREST) ברשת תאים
// של LAMP_CELL מ'; בכל תא עד LAMP_SLOTS פנסים (החזקים ביותר בתוך התא, ממוינים). טקסל לפנס: x, z, גובה הראש
// (עולם), וקוד = סוג×64 + רדיוס (שלילי = פנס כבוי/שבור). שיידר הקרקע קורא את התא שלו ב-texelFetch ומחבר
// albedo × צבע × עוצמה × uNight ל-emissive — נראה כמו אור על האספלט ולא כמו מדבקה.
// השימוש בשיידר אחר (חזיתות): להדביק את LAMPS_GLSL לפני הקוד, ולקרוא lampLight(מיקום עולם, נורמל עולם).
// המדים (ב-U של materials.js): uLampTex, uLampGrid (x0, z0, 1/תא, מרחק דעיכה מהמצלמה — 0 = בלי),
// uLampCol[4] (צבע לינארי × עוצמה לפי סוג), uLampSlots (כמה פנסים לכל היותר לחשב בתא; 0 = כבוי — ביום).
// 6 מקומות לתא (16 מ'): ב-5% מהתאים יש יותר מ-4 פנסים — חיתוך שם נראה כקצה ישר בשלולית; עם 6 כמעט אין.
// הלולאה נעצרת בתא הריק הראשון, כך שבממוצע מחושבים ~2 פנסים לפיקסל. ב-low — 4 מקומות ודעיכה מרחוק (מרחק, לא תאים:
// בלי קצוות).
import * as THREE from 'three';

export const LAMP_CELL = 16;
export const LAMP_SLOTS = 6;
// סוגים (מקודדים בטקסל): 1 נתרן, 2 LED, 3 תורן (חצרות הנמל, חניונים)
export const LAMP_SODIUM = 1, LAMP_LED = 2, LAMP_MAST = 3;

export const LAMPS_GLSL = /* glsl */`
uniform highp sampler2D uLampTex; uniform vec4 uLampGrid; uniform vec3 uLampCol[4]; uniform float uLampSlots;
float lampHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// האור של הפנסים בנקודה (צבע × עוצמה, בלי albedo ובלי uNight). nrm — נורמל עולם מנורמל.
// הדעיכה: ליבה (s²/(d²+s²))², ‏s ≈ 0.85·גובה הראש — שלולית בהירה מתחת לראש; ועוד 20% זנב רך h²/(d²+h²);
// × (0.35 + 0.65·cosθ) × חלון (1−(d/r)²)² שמגיע לאפס ברדיוס עם נגזרת אפס (בלי טבעת בקצה); dither קל נגד banding.
vec3 lampLight(vec3 wpos, vec3 nrm){
  if (uLampSlots < 0.5) return vec3(0.0);
  vec2 c = (wpos.xz - uLampGrid.xy) * uLampGrid.z;
  ivec2 ts = textureSize(uLampTex, 0);
  if (c.x < 0.0 || c.y < 0.0 || c.x >= float(ts.x / ${LAMP_SLOTS}) || c.y >= float(ts.y)) return vec3(0.0);
  float fade = 1.0;
  if (uLampGrid.w > 0.0) {
    fade = 1.0 - smoothstep(uLampGrid.w * 0.65, uLampGrid.w, distance(cameraPosition.xz, wpos.xz));
    if (fade <= 0.0) return vec3(0.0);
  }
  ivec2 ci = ivec2(c);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < ${LAMP_SLOTS}; i++) {
    if (float(i) >= uLampSlots) break;
    vec4 L = texelFetch(uLampTex, ivec2(ci.x * ${LAMP_SLOTS} + i, ci.y), 0);
    if (L.w == 0.0) break;   // תאים ממולאים מההתחלה — ריק = סוף הרשימה
    if (L.w < 0.0) continue; // פנס שבור
    float sel = floor(L.w / 64.0);
    float r = L.w - sel * 64.0;
    vec3 toL = vec3(L.x - wpos.x, L.z - wpos.y, L.y - wpos.z);
    float h = max(toL.y, 0.6);
    float d2 = dot(toL.xz, toL.xz);
    float q = clamp(1.0 - d2 / (r * r), 0.0, 1.0);
    float k2 = h * h / (d2 + h * h);
    float s2 = 0.72 * h * h;
    float kk = s2 / (d2 + s2);
    float cs = max(dot(nrm, vec3(toL.x, h, toL.z)) * inversesqrt(d2 + h * h), 0.0);
    acc += uLampCol[int(sel)] * ((0.8 * kk * kk + 0.2 * k2) * (0.35 + 0.65 * cs) * q * q);
  }
  return acc * fade * (1.0 + (lampHash(gl_FragCoord.xy) - 0.5) * 0.08);
}
`;

// השדה: entries = [{x, z, y (ראש, עולם), sel, r}] → טקסטורה + הדלקה/כיבוי לפי אינדקס
export function buildLampField(entries, U, C = LAMP_CELL, S = LAMP_SLOTS) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const e of entries) {
    minX = Math.min(minX, e.x - e.r); maxX = Math.max(maxX, e.x + e.r);
    minZ = Math.min(minZ, e.z - e.r); maxZ = Math.max(maxZ, e.z + e.r);
  }
  if (!entries.length) { minX = minZ = 0; maxX = maxZ = C; }
  const x0 = Math.floor(minX / C) * C, z0 = Math.floor(minZ / C) * C;
  const NX = Math.max(1, Math.ceil((maxX - x0) / C)), NZ = Math.max(1, Math.ceil((maxZ - z0) / C));
  // לכל תא: המועמדים עם התרומה המרבית שלהם בתוך התא (בנקודה הקרובה ביותר לפנס)
  // במערכים שטוחים (r4-load): [תא, ציון, פנס] לפי סדר הפנסים, ואז מיון יציב בתוך כל תא — במקום מערך לכל תא ולכל מועמד
  let nc = 0, cell = new Int32Array(65536), sco = new Float64Array(65536), who = new Int32Array(65536);
  const cnt = new Int32Array(NX * NZ + 1);
  entries.forEach((e, idx) => {
    const i0 = Math.floor((e.x - e.r - x0) / C), i1 = Math.floor((e.x + e.r - x0) / C);
    const j0 = Math.floor((e.z - e.r - z0) / C), j1 = Math.floor((e.z + e.r - z0) / C);
    const h = Math.max(1, e.h || 6);
    for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) {
      for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) {
        const cx = Math.max(x0 + i * C, Math.min(e.x, x0 + (i + 1) * C)), cz = Math.max(z0 + j * C, Math.min(e.z, z0 + (j + 1) * C));
        const d2 = (cx - e.x) ** 2 + (cz - e.z) ** 2;
        if (d2 >= e.r * e.r) continue;
        const q = 1 - d2 / (e.r * e.r);
        const k2 = (h * h) / (d2 + h * h);
        const score = k2 * q * q * (e.w || 1);
        if (nc >= cell.length) { const big = (a) => { const b = new a.constructor(nc * 2); b.set(a); return b; }; cell = big(cell); sco = big(sco); who = big(who); }
        cell[nc] = j * NX + i; sco[nc] = score; who[nc] = idx; cnt[cell[nc++] + 1]++;
      }
    }
  });
  const data = new Float32Array(NX * S * NZ * 4);
  const where = entries.map(() => []); // אינדקס → מיקומי הטקסלים שלו (לכיבוי)
  let overflow = 0, cells = 0;
  for (let k = 0; k < NX * NZ; k++) cnt[k + 1] += cnt[k]; // cnt[k]..cnt[k + 1] — המועמדים של תא k
  const fill = cnt.slice(), ord = new Int32Array(nc);
  for (let n = 0; n < nc; n++) { // הכנסה למקום: ציון יורד, ובשוויון — לפי סדר הפנסים
    const k = cell[n], v = sco[n]; let p = fill[k]++;
    while (p > cnt[k] && sco[ord[p - 1]] < v) { ord[p] = ord[p - 1]; p--; }
    ord[p] = n;
  }
  for (let k = 0; k < NX * NZ; k++) {
    const len = cnt[k + 1] - cnt[k];
    if (!len) continue;
    cells++;
    if (len > S) overflow++;
    for (let s = 0; s < Math.min(S, len); s++) {
      const id = who[ord[cnt[k] + s]], e = entries[id];
      const o = (k * S + s) * 4;
      data[o] = e.x; data[o + 1] = e.z; data[o + 2] = e.y; data[o + 3] = e.sel * 64 + Math.min(63.9, e.r);
      where[id].push(o + 3);
    }
  }
  cell = sco = who = null; // set() למטה חולק הקשר עם הבנייה — לא מחזיקים את המועמדים לכל המשחק
  const tex = new THREE.DataTexture(data, NX * S, NZ, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  if (U) {
    U.uLampTex.value = tex;
    U.uLampGrid.value.set(x0, z0, 1 / C, U.uLampGrid.value.w);
  }
  const on = entries.map(() => true);
  return {
    tex, overflow, cells, NX, NZ, x0, z0,
    // מדליק/מכבה פנס בטקסטורה; מחזיר true אם השתנה (ההעלאה — פעם אחת, אחרי כל השינויים)
    set(idx, v) {
      if (!where[idx] || on[idx] === v) return false;
      on[idx] = v;
      for (const o of where[idx]) data[o] = (v ? 1 : -1) * Math.abs(data[o]);
      return true;
    },
    // idx, r (renderer): רק השורות של הפנס הזה עולות לכרטיס — כל המפה היא 5 מ"ב, ועמוד שנופל בנסיעה עצר את הפריים. עוד לא
    // בכרטיס, או שההקשר אבד — העלאה מלאה
    commit(idx = -1, r = null) {
      const q = r && r.properties && r.properties.has(tex) ? r.properties.get(tex) : null;
      const live = q && q.__webglTexture && !r.getContext().isContextLost() && (q.__version === tex.version || tex.updateRanges.length > 0);
      if (!live || !where[idx]) tex.clearUpdateRanges();
      else {
        const W = NX * S * 4, rows = new Map();
        for (const o of where[idx]) { const y = Math.floor(o / W), e = rows.get(y); if (!e) rows.set(y, [o, o]); else { if (o < e[0]) e[0] = o; if (o > e[1]) e[1] = o; } }
        for (const [a, b] of rows.values()) tex.addUpdateRange(a - 3, b - a + 4);
      }
      tex.needsUpdate = true;
    },
  };
}

// הצבעים (לינאריים) × העוצמה לפי סוג — לתוך uLampCol
export function setLampColors(U, k = 1) {
  const c = new THREE.Color();
  const put = (i, hex, s) => { c.set(hex); U.uLampCol.value[i].set(c.r * s * k, c.g * s * k, c.b * s * k); };
  put(0, 0xffc27a, 0.8); // (r4-gfx-streets) חלונות ראווה — אור חם ורך על המדרכה (עוצמה מותאמת לעקומת הטון של r4-gfx-light)
  // r4-gfx-light: פנסים חמים (LED ‏~3,500K ולא לבן־קר), ובעוצמה שלא שורפת מדרכה בהירה עם עקומת הטון החדשה
  put(LAMP_SODIUM, 0xffa94e, 3.1);
  put(LAMP_LED, 0xffdcae, 1.9);
  put(LAMP_MAST, 0xe8f0ff, 0.85);
}
