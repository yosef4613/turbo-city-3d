// קטעי השיידר של העונות בעיר (r8-seasons). קובץ נפרד: קובץ city קרוב לתקרת הגודל.
//   SEASON_GROUND — כביש ומדרכות (city/street/shader.js): עלים בסתיו, דשא לפי העונה, שלג בשוליים. משתמש ב-g0, g1, wp, roadW, isRoad, walk, ex, puddle, gWet
//   SEASON_ROOF — חזיתות וגגות (city/materials.js): שלג על מה שפונה למעלה
export const SEASON_GROUND = /* glsl */`// ---- העונות (r8-seasons) ----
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
if (fKind == 23.0) base *= tcVegG * (0.62 + 0.5 * g1.a + 0.26 * g0.a);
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
`;

export const SEASON_ROOF = /* glsl */`// שלג על גגות, מרפסות וכרכובים (r8-seasons): רק מה שפונה למעלה, ולא בתוך מבנים
if (tcSnow.z > 0.004 && fKind != 19.0 && fKind != 12.0 && vPar.z < 60.0) {
  float snK = tcSnowK(vWPos);
  if (snK > 0.01) {
    float snY = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz).y;
    if (fKind > 29.5 && fKind < 32.5 && vPar.z > 8.0) snY = 0.0;
    float sn = smoothstep(0.16, 0.34, snK * smoothstep(0.35, 0.75, snY) + 0.05 * sin(vWPos.x * 1.7 + sin(vWPos.z * 1.3) * 1.4) * sin(vWPos.z * 2.1));
    base = mix(base, TC_SNOW, sn * 0.96); glass *= 1.0 - sn; rough = mix(rough, 0.9, sn); metal *= 1.0 - sn;
  }
}
`;

// שלוליות: בין הבניינים רואים בהן את הרחוב ולא רק שמיים — צלליות של בניינים לפי הכיוון (כמו בזכוכית של materials.js), ובלילה חלונות דולקים;
// ובזמן גשם טבעות שמתרחבות ליד הצופה
export const PUDDLE_GLSL = /* glsl */`
uniform float tcRain;
vec3 tcStreetRefl(vec3 r, float pud) {
  vec3 c = skyRefl(r);
  if (pud < 0.05 || r.y < 0.02) return c;
  float az = r.x / (abs(r.x) + abs(r.z) + 1e-4); az = (r.z < 0.0 ? 2.0 - az : az) * 5.0;
  float hb = h21(vec2(floor(az), 5.0)), hb2 = h21(vec2(floor(az * 2.3), 8.0)), el = r.y / max(length(r.xz), 0.05);
  float top = max(0.08 + 0.55 * hb * hb, 0.05 + 0.30 * hb2), ind = 1.0 - smoothstep(top - 0.03, top + 0.03, el);
  vec2 w = vec2(fract(az * 5.0), fract(el * 16.0 + hb * 3.0));
  float win = step(0.35, w.x) * step(0.45, w.y);
  vec3 b = uSkyHor * (0.30 + 0.26 * hb2) * (1.0 - 0.35 * win);
  b += vec3(1.0, 0.70, 0.38) * win * step(0.62, h21(floor(vec2(az * 5.0, el * 16.0 + hb * 3.0)) + 3.0)) * uNight * 0.5;
  return mix(c, b, ind * min(1.0, pud * 1.6) * mix(0.42, 0.85, uNight));
}
vec2 tcRings(vec2 p, float d) {
  float k = 1.0 - smoothstep(10.0, 26.0, d);
  if (k <= 0.0) return vec2(0.0);
  vec2 n = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    vec2 q = p * (i == 0 ? 2.3 : 3.4) + float(i) * 5.3, id = floor(q);
    float h = h21(id), t = fract(uTime * (0.9 + 0.5 * h) + h * 7.0);
    vec2 o = fract(q) - 0.5 - (vec2(fract(h * 13.7), fract(h * 41.3)) - 0.5) * 0.45;
    float r = length(o), w = r - t * 0.48;
    n += o / max(r, 0.02) * sin(w * 42.0) * (1.0 - smoothstep(0.0, 0.10, abs(w))) * (1.0 - t) * step(h, 0.35 + 0.6 * tcRain);
  }
  return n * k * 0.17;
}
`;
