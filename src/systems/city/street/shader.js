// (r4-gfx-streets) השיידר של הרחוב: הקרקע (כביש, מדרכה, אבן שפה, סימונים) וחזיתות החנויות. מתחבר ל-materials.js:
//   GROUND_FRAG / GROUND_LAMP / GROUND_OUT — בחומר הקרקע · STORE_FRAG / STORE_END — בחומר הבניינים (K.STORE, K.AWNING).
// הקרקע: שתי דגימות מטקסטורת המרקמים (ground_paint.js) במקום 5–9 חישובי רעש; נראה אותו דבר בכל רמת איכות.
// מאפייני הקודקוד בקרקע (roads.js):
//   כביש (20/28): aFac = (אורך, רוחב מהשפה השמאלית), aPar.y = מספר הנתיבים, aPar.w = הרוחב (שלילי — כביש עם שוליים); 0 — צומת/מגרש
//   מדרכה (21/24): aFac = (אורך, מרחק מאבן השפה), aPar.y = 1 + צבע השפה (0 — לא מדרכה), aPar.z = רוחב, aPar.w = דוגמת הריצוף (שכבה)
//   אבן שפה (22): aFac = (אורך, גובה), aPar.w = צבע (1 אדום-לבן, 2 כחול-לבן)
export const STREET_UNIFORMS = /* glsl */`
uniform highp sampler2DArray uGndTex; uniform vec4 uHead; uniform vec4 uHeadDir;
`;
export const GROUND_FRAG = /* glsl */`
float fKind = floor(vPar.x + 0.5);
float ex = vPar.w;
vec3 base = diffuseColor.rgb;
float rough = 0.92;
vec2 wp = vWPos.xz;
float camLeaf = distance(cameraPosition, vWPos);
bool isRoad = fKind == 20.0 || fKind == 28.0;
float roadW = isRoad ? abs(ex) : 0.0;
float walk = (fKind == 21.0 || fKind == 24.0) && vPar.y > 0.5 ? 1.0 : 0.0;
float gLay = 6.0, gM = 3.0;
vec2 guv = wp;
if (isRoad || fKind == 29.0) { gLay = 0.0; gM = 1.6; }
else if (fKind == 21.0) { gLay = ex > 1.5 ? floor(ex + 0.5) : 2.0; gM = gLay == 3.0 ? 1.6 : gLay == 5.0 ? 3.2 : 2.4; }
else if (fKind == 24.0) { gLay = ex > 8.5 ? 9.0 : 4.0; gM = gLay == 9.0 ? 4.8 : 3.2; }
else if (fKind == 23.0) { gLay = 7.0; gM = 4.2; }
else if (fKind == 26.0) { gLay = 8.0; gM = 4.0; }
else if (fKind == 22.0) { guv = vec2(vFac.x, vFac.y * 1.5 + 0.4); }
else if (fKind == 25.0) { guv = wp + vWPos.y * vec2(0.37, 0.61); }
vec4 g0 = texture(uGndTex, vec3(guv / gM, gLay));
// הבלאי: בכביש — לפי הכביש עצמו (הטלאים ישרים לכיוון הנסיעה), בשאר — לפי העולם
vec4 g1 = texture(uGndTex, vec3((roadW > 0.5 ? vFac + vec2(vPar.y * 37.0, vPar.y * 3.0) : wp) / 19.0, 1.0));
float puddle = 0.0, gloss = 0.0;
if (isRoad) {
  float fw = fwidth(vFac.y) + 1e-4;
  float mac = g1.r * 2.0;
  base *= g0.rgb * 2.0 * mix(1.0, mac, 0.9);
  base *= 1.0 - 0.52 * g1.g;                 // סדקים אטומים בזפת ושפות הטלאים
  float oil = g1.b;
  puddle = smoothstep(0.55, 0.85, g1.a);
  if (roadW > 0.5) {
    float lw = roadW / max(vPar.y, 1.0);
    float x = abs(mod(vFac.y, lw) - lw * 0.5);           // מרחק ממרכז הנתיב
    float trk = 1.0 - smoothstep(0.10, 0.46, abs(x - 0.80));
    float mid = 1.0 - smoothstep(0.05, 0.55, x);
    float vis = 1.0 - smoothstep(0.6, 2.4, fw);
    base *= 1.0 - (0.20 * trk + 0.13 * mid * (0.5 + g1.a)) * vis;
    gloss = trk * 0.35;
    oil = max(oil, mid * smoothstep(0.80, 0.95, g0.a) * 0.4);
    if (fw < 0.11) {                                      // מקרוב בלבד (~25 מ') — רחוק יותר הם קטנים מפיקסל
    // סימני בלימה: שני פסים כהים, בתא של 46 מ' לאורך הנתיב
    vec2 cid = vec2(floor(vFac.x / 46.0), floor(vFac.y / lw) + vPar.y * 7.0);
    float hs = h21(cid + 3.7), sl = fract(vFac.x / 46.0) * 46.0 - 6.0 - hs * 22.0, sL = 5.0 + 11.0 * fract(hs * 7.3);
    float sk = step(0.52, fract(hs * 13.1)) * smoothstep(0.0, 2.5, sl) * (1.0 - smoothstep(sL * 0.75, sL, sl));
    if (sk > 0.0) base *= 1.0 - 0.45 * sk * (1.0 - smoothstep(0.07, 0.13, abs(abs(mod(vFac.y, lw) - lw * 0.5 + (hs - 0.5) * 0.7 + sl * 0.02) - 0.78))) * (0.75 + 0.4 * g1.a) * vis;
    // מכסי ביוב (מרכז נתיב, אחד לכ-31 מ') — יצוק, טבעת ודוגמת פסים
    float mc = floor(vFac.x / 31.0), mh = h21(vec2(mc, vPar.y * 5.0 + roadW));
    vec2 mp = vec2(vFac.x - (mc + 0.2 + 0.6 * mh) * 31.0, vFac.y - lw * (floor(mh * 7.7 * vPar.y / 7.7) + 0.5) - 0.12);
    float md = length(mp), maa = max(fw, 0.012);
    if (md < 0.62) {
      float disc = 1.0 - smoothstep(0.35 - maa, 0.35 + maa, md);
      float ring = (1.0 - smoothstep(0.05, 0.05 + maa, abs(md - 0.46) - 0.02));
      vec2 gq = fract(mp * 9.0) - 0.5;
      float rib = smoothstep(0.12, 0.3, max(abs(gq.x), abs(gq.y))) * (1.0 - smoothstep(0.2, 0.6, fw * 9.0));
      vec3 iron = vec3(0.105, 0.098, 0.092) * (0.75 + 0.55 * rib) * (0.7 + 0.6 * g0.r);
      base = mix(base, vec3(0.13, 0.13, 0.125) * g0.rgb * 2.0, ring * 0.8);
      base = mix(base, iron, disc);
      base *= 1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.02 + maa, abs(md - 0.365)));
      gloss = max(gloss, disc * 0.6);
    }
    }
    float ed = min(vFac.y, roadW - vFac.y);              // מרחק מהשפה
    if (ex > 0.0) {
      // תעלת בטון לאורך אבן השפה, חול ועלים שמצטברים, וצל רך של האבן
      float gut = 1.0 - smoothstep(0.34 - fw, 0.34 + fw, ed);
      vec3 gcol = vec3(0.30, 0.29, 0.27) * (0.55 + 0.9 * g0.g) * mix(1.0, mac, 0.5);
      gcol *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.03 + fw, abs(fract(vFac.x / 3.0) * 3.0 - 1.5)));
      base = mix(base, gcol, gut);
      base = mix(base, base * vec3(0.78, 0.74, 0.68), (1.0 - smoothstep(0.3, 1.3, ed)) * (0.35 + 0.65 * g1.a) * (1.0 - gut));
      base *= 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.16 + fw, ed));
      // קולטן מי גשם בתעלה, אחד לכ-27 מ' לכל צד
      float dc = floor(vFac.x / 27.0), dx = vFac.x - (dc + 0.5) * 27.0;
      if (abs(dx) < 0.55 && ed < 0.42 && fw < 0.2) {
        float bar = step(0.42, fract(dx * 9.0));
        float inR = step(abs(dx), 0.44) * step(ed, 0.37) * step(0.06, ed);
        base = mix(vec3(0.10, 0.095, 0.09), mix(vec3(0.008), vec3(0.085, 0.08, 0.075), bar), inR);
      }
      puddle = max(puddle, (1.0 - smoothstep(0.1, 0.9, ed)) * smoothstep(0.35, 0.6, g1.a + (g0.a - 0.5) * 0.3));
    } else base = mix(base, base * vec3(1.32, 1.27, 1.18), 1.0 - smoothstep(0.3, 1.6, ed)); // שול מהיר: אבק בהיר
  }
  base = mix(base, base * vec3(0.50, 0.49, 0.50), oil);
  gloss = max(gloss, oil * 0.8);
  rough = 0.92 - 0.30 * gloss;
}
else if (fKind == 21.0 || fKind == 24.0) {
  base *= g0.rgb * 2.0 * (0.80 + 0.42 * g1.r);
  rough = gLay == 2.0 || gLay == 9.0 ? 0.68 : 0.84;
  base = mix(base, base * vec3(0.66, 0.62, 0.57), g1.b * 0.7 + g1.g * 0.18);
  if (walk > 0.5) {
    float fw = fwidth(vFac.y) + 1e-4, v = vFac.y;
    // ראש אבן השפה: אבן בהירה באורך מטר, לפעמים צבועה; אחריה פס עזר כהה, ולכלוך לאורך קו הבניינים
    float cu = 1.0 - smoothstep(0.17 - fw, 0.17 + fw, v);
    vec3 cs = vec3(0.60, 0.575, 0.53) * (0.55 + 0.9 * g0.g);
    float jx = abs(fract(vFac.x) - 0.5) * 2.0;
    float pt = floor(vPar.y + 0.5) - 1.0;
    if (pt > 0.5) cs = mix(vec3(0.74, 0.74, 0.71), pt > 1.5 ? vec3(0.05, 0.17, 0.50) : vec3(0.52, 0.05, 0.04), step(0.5, fract(vFac.x * 0.5))) * mix(0.72, 1.12, g1.a) * (0.6 + 0.8 * g0.g);
    cs *= 1.0 - 0.45 * smoothstep(1.0 - 0.03 - fw * 2.0, 1.0, jx) * (1.0 - smoothstep(0.1, 0.5, fw));
    float band = (1.0 - smoothstep(0.52 - fw, 0.52 + fw, v)) * (1.0 - cu);
    if (vPar.z > 2.3) base = mix(base, base * vec3(0.70, 0.70, 0.72), band);
    base *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.018 + fw, abs(v - 0.18)));
    base *= 1.0 - 0.15 * smoothstep(vPar.z - 0.45, vPar.z, v);
    base = mix(base, cs, cu);
  }
  if (fKind == 24.0 && ex < -0.5) {
    // סמטה מרוצפת (‎-ex = הרוחב): תעלת ניקוז באמצע מאבנים קטנות כהות, ופס אבן צר לאורך הקירות — שהרחוב ייקרא כרחוב ולא כמשטח ריק
    float fa = fwidth(vFac.y) + 1e-4, cc = abs(vFac.y + ex * 0.5), ea = min(vFac.y, -ex - vFac.y);
    float ch = 1.0 - smoothstep(0.34 - fa, 0.34 + fa, cc), eb = smoothstep(0.35 - fa, 0.35 + fa, ea) * (1.0 - smoothstep(0.62 - fa, 0.62 + fa, ea));
    float jn = smoothstep(0.86, 1.0, abs(fract(vFac.x / 0.36) - 0.5) * 2.0) * (1.0 - smoothstep(0.1, 0.4, fwidth(vFac.x)));
    base = mix(base, vec3(0.33, 0.29, 0.24) * (0.55 + 0.9 * g0.g) * (1.0 - 0.4 * jn), max(ch * 0.8, eb * 0.5));
    base *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.05 + fa, cc));
  }
  puddle = smoothstep(0.72, 0.95, g1.a) * 0.7;
}
else if (fKind == 22.0) {
  // אבן שפה (הדופן): צבועה לפי ex, מישקים כל מטר, כהה למטה
  if (ex > 0.5 && ex < 2.5) {
    vec3 pc = ex > 1.5 ? vec3(0.05, 0.17, 0.50) : vec3(0.52, 0.05, 0.04);
    base = mix(vec3(0.74, 0.74, 0.71), pc, step(0.5, fract(vFac.x * 0.5))) * mix(0.72, 1.1, g1.a);
  }
  float fx = fwidth(vFac.x) + 1e-4;
  base *= (0.45 + 1.05 * g0.g) * mix(ex > 2.5 ? 0.8 : 0.55, 1.0, smoothstep(0.0, 0.13, vFac.y));
  base *= 1.0 - 0.45 * smoothstep(1.0 - 0.03 - fx * 2.0, 1.0, abs(fract(vFac.x) - 0.5) * 2.0) * (1.0 - smoothstep(0.1, 0.5, fx));
  rough = 0.8;
}
else if (fKind == 23.0) { base *= g0.rgb * 2.0 * (0.74 + 0.52 * g1.r); rough = 0.95; }
else if (fKind == 25.0) { base *= g0.rgb * 2.0 * (0.84 + 0.32 * g1.r); base *= 1.0 - 0.3 * g1.g; rough = 0.85; }
else if (fKind == 26.0) { base *= g0.rgb * 2.0 * (0.8 + 0.4 * g1.r); rough = 1.0; }
else if (fKind == 27.0) {
  float s = step(0.5, fract(vFac.x / 3.0));
  base = mix(vec3(0.85, 0.85, 0.83), vec3(0.75, 0.1, 0.08), s);
  rough = 0.6;
}
else if (fKind == 29.0 && ex < 0.5) {
  // סימונים: צבע שחוק — האגרגט מבצבץ דרכו (יותר בכתמים שנוסעים עליהם), ומעט לכלוך
  float lum = max(base.r, base.g);
  float wear = smoothstep(0.56, 0.78, g0.a * 0.55 + g1.a * 0.5 + g1.g * 0.4) * step(0.45, lum);
  base = mix(base * (0.86 + 0.16 * g1.r) * mix(1.0, g0.g * 2.0, 0.22), vec3(0.085, 0.084, 0.082) * g0.rgb * 2.0, wear * 0.72);
  rough = 0.62;
}
else if (fKind == 29.0) {
  float fw = max(fwidth(vFac.x), fwidth(vFac.y)) + 1e-4;
  if (ex < 1.5) {
    // גומת עץ: מסגרת אבן, אדמה עם עלים, ובחלק — סבכת ברזל עגולה
    float e = max(abs(vFac.x), abs(vFac.y)), r = length(vFac);
    base *= (0.45 + 1.1 * g0.r) * (0.55 + 0.6 * smoothstep(0.15, 0.7, r));
    base = mix(base, vec3(0.16, 0.20, 0.06), step(0.80, g0.a) * 0.5);
    if (mod(vPar.y, 2.0) > 0.5) {
      float bars = step(0.42, fract(r * 7.0)) * (1.0 - smoothstep(0.15, 0.5, fw * 7.0)) + 0.55 * smoothstep(0.15, 0.5, fw * 7.0);
      base = mix(base * 0.5, vec3(0.075, 0.07, 0.065), bars * step(0.32, r));
    }
    float fr = smoothstep(0.80 - fw, 0.80 + fw, e);
    base = mix(base * (1.0 - 0.4 * smoothstep(0.6, 0.8, e)), vec3(0.50, 0.47, 0.42) * (0.6 + 0.8 * g0.g), fr);
    rough = 0.95;
  } else if (ex < 2.5) {
    // אריחי אזהרה: כפתורים עגולים (20 ס"מ לאריח)
    vec2 q = fract(vFac / 0.075) - 0.5; float dA = 1.0 - smoothstep(0.2, 0.7, fw / 0.075);
    base *= mix(0.86, mix(0.72, 1.12, 1.0 - smoothstep(0.24, 0.34, length(q))), dA) * (0.72 + 0.5 * g0.g) * (0.75 + 0.5 * g1.r);
    rough = 0.8;
  } else { base *= (0.55 + 0.9 * g0.g) * (0.80 + 0.4 * g1.r) * mix(0.72, 1.0, smoothstep(0.0, 0.45, vFac.y)); rough = 0.85; }
}
// רטוב: כהה יותר, חלק יותר; שלוליות — כמעט מראה
float gWet = uWet;
puddle *= gWet;
if (gWet > 0.004) { base *= 1.0 - 0.28 * gWet; rough = mix(rough, mix(0.42, 0.08, puddle), gWet); }
// ---- העונות (r8-seasons) ----
if (tcSea.z > 0.02 && camLeaf < 70.0 && fKind != 22.0 && fKind != 27.0) {
  // סתיו: עלים על המדרכה ולאורך אבן השפה. בכביש — רק בשוליים; הרכבים מפזרים את השאר
  float ed2 = roadW > 0.5 ? min(vFac.y, roadW - vFac.y) : 9.0;
  float dens = tcSea.z * (roadW > 0.5 ? 0.75 * (1.0 - smoothstep(0.2, 1.7, ed2)) : isRoad ? 0.05 : walk > 0.5 ? 0.17 + 0.35 * (1.0 - smoothstep(0.3, 1.4, vFac.y)) : 0.18) * smoothstep(0.30, 0.62, g1.a + 0.12);
  if (dens > 0.01) {
    float fwL = fwidth(wp.x) + fwidth(wp.y), acc = 0.0; vec3 lc = vec3(0.0);
    for (int k = 0; k < 2; k++) {
      vec2 lp = wp * (k == 0 ? 3.1 : 4.3) + float(k) * 7.7, id = floor(lp), q = fract(lp) - 0.5;
      float h = h21(id), an = h * 40.0; q -= (vec2(fract(h * 17.3), fract(h * 31.7)) - 0.5) * 0.4;
      q = mat2(cos(an), sin(an), -sin(an), cos(an)) * q;
      float on = step(fract(h * 71.3), dens), m = on * (1.0 - smoothstep(0.75, 1.0 + fwL * 3.0, length(q * vec2(3.4, 6.2) + vec2(0.0, q.x * q.x * 9.0))));
      vec3 c1 = h < 0.34 ? vec3(0.62, 0.33, 0.04) : h < 0.67 ? vec3(0.50, 0.17, 0.03) : vec3(0.34, 0.13, 0.05);
      lc = mix(lc, c1 * (0.8 + 0.5 * q.x + 0.25), m); acc = max(acc, m);
    }
    base = mix(mix(base, lc, acc * 0.95), mix(base, vec3(0.42, 0.20, 0.05), dens * 0.22), smoothstep(0.12, 0.5, fwL));
    rough = mix(rough, 0.85, acc); puddle *= 1.0 - acc;
  }
}
if (fKind == 23.0) base *= tcVegG;
if (tcSnow.z > 0.004) {
  float sk = tcSnowK(vWPos);
  if (sk > 0.01) {
    float n = g1.a * 0.55 + g0.a * 0.45, w = 1.0;
    if (roadW > 0.5) { float ed3 = min(vFac.y, roadW - vFac.y); w = max(1.0 - smoothstep(0.25, 1.9, ed3 + (g1.r - 0.5) * 1.4), 0.30 * (1.0 - smoothstep(0.1, 0.7, abs(vFac.y - roadW * 0.5)))); } // הכביש מפונה: שלג בשוליים ופס דק באמצע
    else if (isRoad) w = 0.22;
    else if (fKind == 29.0) w = ex < 0.5 ? 0.12 : 0.8;
    else if (fKind == 22.0) w = 0.55;
    else if (walk > 0.5) w = 0.78;
    float sn = smoothstep(0.26, 0.52, sk * w + (n - 0.5) * 0.45);
    base = mix(base, TC_SNOW * (0.86 + 0.22 * g0.g), sn * 0.96);
    base *= 1.0 - 0.22 * (1.0 - sn) * sk * (isRoad ? 1.0 : 0.4);   // סביב השלג — אספלט רטוב
    rough = mix(rough, 0.9, sn); gWet *= 1.0 - sn; puddle *= 1.0 - sn;
  }
}
diffuseColor.rgb = base;
`;

// הפנסים על הקרקע: albedo דחוס × אור; ובנוסף — האלומות של הרכב של השחקן (שני פנסים, בלי אור אמיתי), ובגשם מריחות
// ארוכות של פנסי הרחוב אל הצופה (מראה אנכי של ראש הפנס על כביש רטוב).
export const GROUND_LAMP = /* glsl */`
vec3 wetGlow = vec3(0.0);
if (uNight > 0.004) {
  vec3 lNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 lamp = lampLight(vWPos, lNw) * uNight * (fKind == 22.0 && ex > 2.5 ? 0.4 : 1.0); // גב המדרכה: אבן בהירה ביום, ובלילה לא זוהרת
  // albedo דחוס (שורש): מדרכה בהירה לא "נשרפת" ללבן, והאספלט הכהה עדיין מקבל שלולית ברורה
  vec3 lAlb = sqrt(max(diffuseColor.rgb, vec3(0.0))) * 0.21;
  totalEmissiveRadiance += lamp * (lAlb * (1.0 + 0.5 * uWet) + 0.012 * uWet);
  if (uHead.w > 0.002) {
    vec2 hd = vWPos.xz - uHead.xy;
    float hf = dot(hd, uHeadDir.xy), hs = dot(hd, vec2(-uHeadDir.y, uHeadDir.x));
    if (hf > 0.4 && hf < 46.0 && abs(vWPos.y - uHead.z) < 5.0) {
      float w = 0.55 + 0.17 * hf;
      vec2 q = (vec2(hs) + vec2(-0.62, 0.62)) / w;
      float lobe = exp(-q.x * q.x) + exp(-q.y * q.y);
      float I = lobe * smoothstep(0.4, 4.5, hf) * (1.0 - smoothstep(20.0, 46.0, hf)) * 17.0 / (17.0 + 0.10 * hf * hf);
      // הסף העליון של האלומה: בהיר לפני הקצה, ואז חיתוך רך
      totalEmissiveRadiance += vec3(1.0, 0.93, 0.80) * lAlb * I * uHead.w * uNight * 1.5;
    }
  }
  if (uWet > 0.02) wetGlow = lampStreak(vWPos) * uNight * uWet;
}
`;
export const STREAK_GLSL = /* glsl */`
vec3 lampStreak(vec3 wpos){
  if (uLampSlots < 0.5) return vec3(0.0);
  vec2 c = (wpos.xz - uLampGrid.xy) * uLampGrid.z;
  ivec2 ts = textureSize(uLampTex, 0);
  if (c.x < 0.0 || c.y < 0.0 || c.x >= float(ts.x / 6) || c.y >= float(ts.y)) return vec3(0.0);
  vec2 toP = wpos.xz - cameraPosition.xz;
  vec3 acc = vec3(0.0);
  ivec2 ci = ivec2(c);
  for (int i = 0; i < 6; i++) {
    if (float(i) >= uLampSlots) break;
    vec4 L = texelFetch(uLampTex, ivec2(ci.x * 6 + i, ci.y), 0);
    if (L.w == 0.0) break;
    if (L.w < 0.0) continue;
    float sel = floor(L.w / 64.0), r = L.w - sel * 64.0;
    vec2 tl = L.xy - cameraPosition.xz; float dl = max(length(tl), 0.5); tl /= dl;
    float along = dot(toP, tl);
    if (along < 0.3 || along > dl) continue;                      // רק בין הצופה לפנס
    float lat = abs(toP.x * tl.y - toP.y * tl.x);
    vec2 dp = L.xy - wpos.xz; float q = clamp(1.0 - dot(dp, dp) / (r * r), 0.0, 1.0);
    float w = 0.22 + 0.012 * along;
    acc += uLampCol[int(sel)] * exp(-lat * lat / (w * w)) * q;
  }
  return acc;
}
`;
export const GROUND_OUT = /* glsl */`
if (gWet > 0.004) {
  vec3 Vg = normalize(vWPos - cameraPosition);
  vec2 rip = (g0.rg - 0.5) * (1.0 - puddle) * 0.35;
  vec3 Ng = normalize(vec3(rip.x, 1.0, rip.y));
  float fc = 1.0 - max(dot(-Vg, Ng), 0.0); fc *= fc * fc * fc;
  float mirror = (0.03 + 0.97 * fc) * mix(0.34, 0.95, puddle) * gWet;
  outgoingLight = outgoingLight * (1.0 - mirror * 0.75) + skyRefl(reflect(Vg, Ng)) * mirror * (1.0 - 0.35 * uNight);
  outgoingLight += wetGlow * (0.10 + 0.30 * puddle) * (0.45 + 1.1 * g0.a);
}
#include <opaque_fragment>`;

// ---------- חזית החנות (קומת הקרקע, 0–4.4 מ') ----------
// aPar.w = 2·סוג + (1 — קשת אבן בעיר העתיקה); הסוגים — types.js. השבר של aPar.y ×16 = רוחב המפרץ במטרים. צבע הקודקוד: צבע המותג (בקשת — האבן).
// מאחורי הזכוכית שני מישורים אמיתיים בפרלקסה: תצוגת החלון (0.7 מ' פנימה) והקיר האחורי (4 מ'), ורצפה ותקרה ביניהם.
export const STORE_FRAG = /* glsl */`
float gS = 0.0; vec3 sEmis = vec3(0.0);
if (fKind == 14.0) {
  float stoneS = mod(floor(ex + 0.5), 2.0), ty = floor(ex * 0.5 + 0.01);
  float bw = fract(vPar.y) * 16.0; if (bw < 0.5) bw = 4.5;   // רוחב המפרץ (מ') — בשבר של הזרע
  float shopH = h21(vec2(seed, 21.0)), sh2 = h21(vec2(seed, 47.0));
  float xm = (fu - 0.5) * bw, hb = bw * 0.5, y = f.y;
  float ax = aa.x * bw, ay = aa.y * flH;
  float isDoor = step(abs(col - floor(sh2 * 2.0)), 0.5) * step(0.5, f.y + 1.0);
  vec3 brand = base;
  vec3 frameC = stoneS > 0.5 ? (shopH < 0.4 ? vec3(0.10, 0.19, 0.15) : shopH < 0.7 ? vec3(0.21, 0.10, 0.05) : vec3(0.06, 0.12, 0.20))
    : shopH < 0.45 ? vec3(0.035, 0.037, 0.04) : shopH < 0.7 ? vec3(0.62, 0.62, 0.60) : vec3(0.23, 0.12, 0.06);
  float open;                                     // הפתח של החלון
  float hw2 = hb - (stoneS > 0.5 ? 0.55 : 0.22);
  if (stoneS > 0.5) {
    float R = min(hw2, 1.6), yc = 3.72 - R;
    float d = y < yc ? abs(xm) - R : length(vec2(xm, y - yc)) - R;
    open = 1.0 - smoothstep(-ax, ax, d);
    // אבני הקשת: בלוקים מסותתים סביב הפתח
    float an = y < yc ? y / 0.42 : (atan(y - yc, abs(xm)) * R + yc) / 0.42;
    float vou = (1.0 - smoothstep(0.30 - ax, 0.30 + ax, d)) * (1.0 - open);
    vec2 st = vec2(f.x * bw / 0.56, y / 0.31); st.x += floor(st.y) * 0.37;   // (r4-gfx-buildings) אותה מידת אבן כמו בקומות שמעל
    float jn = 1.0 - bmask(fract(st), vec2(0.03), vec2(0.97), vec2(ax / 0.56, ay / 0.31));
    float sv = h21(floor(st) + seed), sy = fract(st.y);
    vec3 wallS = base * (0.84 + 0.26 * sv) * mix(vec3(1.03, 0.98, 0.90), vec3(0.95, 0.97, 1.02), fract(sv * 7.7)) * (1.0 - 0.25 * jn * (1.0 - far));
    wallS *= 1.0 + (0.10 * smoothstep(0.78, 0.95, sy) - 0.16 * (1.0 - smoothstep(0.05, 0.24, sy))) * (1.0 - smoothstep(0.25, 0.6, ay / 0.31));
    base = mix(wallS, base * (1.10 + 0.12 * h21(vec2(floor(an), col))) * (1.0 - 0.3 * step(0.93, fract(an)) * (1.0 - far)), vou);
    base *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.10, abs(d - 0.0))) * (1.0 - open);
    base *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 1.2, y));
    hw2 = R;
  } else {
    // עמודונים בצבע המותג, מסד אריחים, קרניז בהיר, ופס השלט
    open = bmask(vec2(xm, y), vec2(-hw2, 0.0), vec2(hw2, 3.02), vec2(ax, ay));
    float pil = (1.0 - open) * (1.0 - step(3.02, y));
    float pan = bmask(vec2(abs(abs(xm) - hb), y), vec2(-0.1, 0.55), vec2(0.13, 2.8), vec2(ax, ay));
    base = mix(brand, brand * 1.35 + 0.02, pil * pan * (1.0 - far));
    base = mix(base, brand * 0.55, step(3.02, y) * (1.0 - step(3.22, y)));
    float corn = smoothstep(4.20 - ay, 4.20 + ay, y);
    base = mix(base, vec3(0.70, 0.67, 0.61), corn);
    base *= 1.0 - 0.40 * bmask(vec2(0.5, y), vec2(0.0, 4.05), vec2(1.0, 4.20), vec2(1e-4, ay + 0.02));
  }
  // מסגרת הזכוכית, משקוף עליון, חלוקה אנכית ומסד
  float ed = stoneS > 0.5 ? (y < 3.72 - hw2 ? hw2 - abs(xm) : hw2 - length(vec2(xm, y - (3.72 - hw2)))) : min(hw2 - abs(xm), 3.02 - y);
  float doorW = 0.62;
  float inDoor = isDoor * bmask(vec2(xm, y), vec2(-doorW, 0.0), vec2(doorW, 2.36), vec2(ax, ay));
  float fr = 1.0 - smoothstep(0.07 - ax, 0.07 + ax, ed);
  fr = max(fr, 1.0 - smoothstep(0.035, 0.035 + ay, abs(y - 2.42)));
  float third = hw2 * 0.67;
  fr = max(fr, (1.0 - isDoor) * (1.0 - smoothstep(0.03, 0.03 + ax, abs(abs(xm) - third * 0.5))) * step(y, 2.42));
  fr = max(fr, isDoor * (1.0 - smoothstep(0.045, 0.045 + ax, abs(abs(xm) - doorW))) * step(y, 2.42));
  fr = max(fr, isDoor * (1.0 - smoothstep(0.02, 0.02 + ax, abs(xm))) * step(y, 2.42));
  float base0 = (1.0 - inDoor) * (1.0 - smoothstep(0.42 - ay, 0.42 + ay, y));
  float kick = inDoor * (1.0 - smoothstep(0.24 - ay, 0.24 + ay, y));
  float handle = isDoor * bmask(vec2(abs(xm), y), vec2(0.09, 0.95), vec2(0.13, 1.45), vec2(ax, ay));
  vec2 tl = vec2(f.x * bw / 0.15, y / 0.15);
  float tj = (1.0 - bmask(fract(tl), vec2(0.06), vec2(0.94), vec2(ax, ay) / 0.15)) * (1.0 - smoothstep(0.2, 0.7, ax / 0.15));
  vec3 riser = (stoneS > 0.5 ? frameC * 1.3 : mix(brand * 0.8, vec3(0.05), 0.25)) * (0.85 + 0.25 * h21(floor(tl))) * (1.0 - 0.35 * tj);
  float solid = max(max(fr, base0), max(kick, handle));
  // תריס גלילה: בלילה כחמישית מהחנויות סגורות (כל החנות יחד)
  float shut = step(0.80, shopH) * step(0.5, uNight);
  float slatS = mix(0.86, 0.70 + 0.32 * smoothstep(0.1, 0.55, fract(y * 8.0)), 1.0 - smoothstep(0.2, 0.7, ay * 8.0));
  vec3 inC = mix(mix(frameC, riser, base0), frameC * 0.7, kick);
  inC = mix(inC, vec3(0.72, 0.62, 0.38), handle);
  inC = mix(inC, mix(vec3(0.36, 0.37, 0.38), brand, stoneS > 0.5 ? 0.0 : 0.35) * slatS, shut);
  base = mix(base, inC, open * max(solid, shut));
  gS = open * (1.0 - max(solid, shut));
  // ---- הפנים ----
  if (gS > 0.003) {
    vec3 Ng = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz), Vs = normalize(vWPos - cameraPosition);
    vec3 Tg = vec3(-Ng.z, 0.0, Ng.x);
    vec3 d = vec3(dot(Vs, Tg), Vs.y, max(-dot(Vs, Ng), 0.06));
    float px = f.x * bw;
    vec2 qB = vec2(px, y) + d.xy * (3.6 / d.z), qF = vec2(px, y) + d.xy * (0.65 / d.z);
    vec3 room;
    if (qB.y > 3.3) {
      float t = (3.3 - y) / d.y; vec2 c2 = vec2(px + d.x * t, d.z * t);
      vec2 lq = vec2(fract(c2.x / 1.5) - 0.5, fract(c2.y / 1.2) - 0.5);
      room = vec3(0.62, 0.60, 0.56) * (0.55 + 0.12 * c2.y) + vec3(1.5, 1.4, 1.2) * (1.0 - smoothstep(0.10, 0.16, length(lq * vec2(1.5, 1.2))));
    } else if (qB.y < 0.0) {
      float t = -y / d.y; vec2 c2 = vec2(px + d.x * t, d.z * t);
      vec2 ck = floor(c2 / 0.6);
      vec3 fl = ty == 1.0 || ty == 2.0 || ty == 3.0 || ty == 7.0 ? vec3(0.32, 0.19, 0.10) : vec3(0.52, 0.50, 0.46);
      room = fl * (0.82 + 0.18 * mod(ck.x + ck.y, 2.0)) * (0.55 + 0.12 * c2.y);
    } else room = texture(uGoodsTex, vec3(-qB.x / 4.5, 1.0 - qB.y / 3.3, ty * 2.0)).rgb;
    if (qF.y > 0.0 && qF.y < 3.3) {
      vec4 fg = texture(uGoodsTex, vec3(-qF.x / 4.5, 1.0 - qF.y / 3.3, ty * 2.0 + 1.0));
      room = mix(room * (1.0 - 0.25 * fg.a), fg.rgb * 1.12, smoothstep(0.25, 0.6, fg.a));
    }
    // אור החנות: חם או ניטרלי לכל חנות, חזק יותר ליד החלון למעלה
    vec3 lc = ty == 4.0 || ty == 5.0 || ty == 12.0 ? vec3(0.93, 1.0, 1.06) : mix(vec3(1.10, 0.90, 0.66), vec3(1.04, 0.97, 0.86), sh2);
    sEmis = room * lc * gS * mix(0.44, 0.70, uNight);
    base = mix(base, vec3(0.012), gS);
  }
  // בלילה: אור החנות נשפך על המסגרת ופס השלט
  sEmis += (1.0 - gS) * base * uNight * (1.0 - shut) * vec3(1.0, 0.82, 0.58) * 0.07;
  if (f.y < 0.0) { gS = 0.0; sEmis = vec3(0.0); base = brand * 0.6; }
  rough = 0.72; lit = 0.0; glass = 0.0;
}
if (fKind == 15.0) {
  // סוכך בד: פסים בצבע המותג ובשמנת (ex = 1 — הצד התחתון / בלי פסים)
  float s = smoothstep(0.5 - aa.x, 0.5 + aa.x, abs(fract(f.x) - 0.5) * 2.0);
  vec3 cream = vec3(0.80, 0.75, 0.64);
  base = ex > 0.5 ? mix(base, cream, 0.25) * 0.42 : mix(base, cream, mix(s, 0.5, far));
  base *= 0.90 + 0.12 * sin(f.x * 12.566) * (1.0 - far);
  sEmis = base * uNight * vec3(1.0, 0.80, 0.55) * (ex > 0.5 ? 0.55 : 0.10);
  rough = 0.95;
}
`;
export const STORE_END = /* glsl */`
if (fKind == 33.0) { glass = 0.24; rough = 0.34; }          // צבע רכב: ברק השמיים מעל הצבע
if (fKind == 34.0) { glass = 0.42; rough = 0.10; }          // שמשה של רכב חונה
if (fKind == 14.0) { glass = gS; rough = mix(rough, 0.08, gS); }
emis += sEmis;
`;
