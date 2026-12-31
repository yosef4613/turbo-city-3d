// כלי רכב — 3 הסירות של השחקן (סבב 4 — המראה נבנה מחדש): סירת מנוע, יאכטה וסירת דייגים. המידות, גובה הסיפון, המושבים ומקומות
// הפנסים — כמו קודם (specs.js); כאן רק הצורה:
//  · גוף חלק מקו הסיפון של המחצבה (boatOutline): חרטום נוטה ונפתח, שדרת צד (chine), צבע תחתית, פס צבע ומגן צד.
//  · סירת מנוע — דופן פנימית, שמשה עוטפת במסגרת כרום, לוח מחוונים והגה, מושבים מרופדים, ספסל אחורי, מנוע חיצוני עם מדחף, מעקה.
//  · יאכטה — סלון עם חלונות משופעים לכל האורך, גשר עליון עם גג, קשת מכ"ם, מיטות שיזוף, סיפון טיק, פלטפורמת רחצה וסירת גומי.
//  · סירת דייגים — קיר סיפון, תא הגה עם משקופים וגג בולט, תורן עם כבלים, קשת, תוף רשת, ארגזים, מצופים וצמיגים.
// הצללה אפויה: בגוף — aAO, בפרטים — בצבע הקודקוד.
// ציר הסירה: x לאורך (+ לחרטום), y לרוחב (+ ימין), z למעלה מקו המים → three: (y, z, ‎-x). הראשית — על קו המים במרכז.
import * as THREE from 'three';
import { lin } from './geo.js';
import { mkInfo } from './specs.js';
import { B3, lerp, clamp, boatKit } from './mesh_boat_kit.js';
import { buildBoat5, hasShape5 } from './mesh_boats5.js';
import { boatParts, upOf } from './mesh_boats5_kit.js';
import { fishingFit } from './mesh_fishing.js';

export { boatOutline } from './mesh_boat_kit.js';

// r5-boats: כניסה אחת לכל הסירות. custom — מה שהשחקן בחר לסירה שלו: {stripe, up: {engine, tank, fishing, elec, design}} (boats/catalog.js).
// דגם עם צורה משלו — mesh_boats5.js; אחרת הצורה של b.as (סירת הסיפור הקרובה), מתוחה למידות של הדגם.
const AS = new Map();
export function buildBoat(info, custom = null) {
  if (!custom && info.fish0) custom = { stripe: null, up: { engine: 0, tank: 0, fishing: info.fish0, elec: 0, design: 0 } }; // ציוד הדיג מהמפעל
  if (hasShape5(info.id)) {
    const G = buildBoat5(info, custom), y = info.lift; // lift — סירה נמוכה: הים המצויר גבוה מקו המים של הפיזיקה, והגל היה מכסה אותה
    if (y) { for (const g of [G.shell, G.glass, G.detail, G.lights]) if (g) g.translate(0, y, 0); for (const q of G.glows) q.p = [q.p[0], q.p[1] + y, q.p[2]]; if (G.sail) G.sail.pivot = [G.sail.pivot[0], G.sail.pivot[1] + y, G.sail.pivot[2]]; }
    return G;
  }
  const lv = custom && (custom.stripe || custom.gel) ? { ...info.b.lv, stripe: custom.stripe || info.b.lv.stripe, gel: custom.gel } : info.b.lv;
  if (!info.b.as) return buildBase(info, lv);
  if (!AS.has(info.b.as)) AS.set(info.b.as, mkInfo(info.b.as));
  const base = AS.get(info.b.as), B0 = base.b, k = [info.b.B / B0.B, info.b.fb / B0.fb, info.b.L / B0.L];
  const G = buildBase({ ...base, b: { ...B0, lv } }, lv, upOf(info.id, custom));
  if (k.some((v) => Math.abs(v - 1) > 1e-3)) {
    for (const g of [G.shell, G.glass, G.detail, G.lights]) if (g) g.scale(k[0], k[1], k[2]);
    for (const q of G.glows) q.p = [q.p[0] * k[0], q.p[1] * k[1], q.p[2] * k[2]];
  }
  return G;
}

// מה שונה בגוף של כל אחת מ-3 הסירות (mesh_boat_kit.js). top של הדופן: היא נמשכת מעל הסיפון (קיר סיפון) — הרצפה נשארת ב-fb
// סירות הדיג להשכרה (מכונה 85): b.fit ‏'console' | 'cabin' — הציוד ב-mesh_fishing.js
const FIT = (hull) => (b) => ({
  hull, rimW: 0.2, xFore: b.fore, rub: ['#2b3238', 0.2, 0.45], flat: true, mastUp: 0.05,
  topZ: (x, sh) => b.fb + sh + 0.32 - 0.2 * clamp((x - b.L * 0.12) / (b.L * 0.38), 0, 1),
  lev: ({ keel, fOf, bootZ, boot, stripe, paint, gel }) => [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.35, boot], [() => bootZ, gel], [() => bootZ + 0.05, paint], [(x, T) => T * 0.62, stripe], [(x, T) => T * 0.62 + 0.11 - 0.05 * fOf(x), paint], [(x, T) => T - 0.1, gel], [(x, T) => T, null]],
});
const HULLS = {
  console: FIT({ rake: 0.95, flare: 0.52 }), cabin: FIT({ rake: 1.3, flare: 0.56 }),
  motorboat: (b) => ({
    hull: { rake: 0.95, flare: 0.5 }, rimW: 0.2, xFore: 0.95, rub: ['#2b3238', 0.2, 0.45], flat: true, mastUp: 0.05,
    topZ: (x, sh) => b.fb + sh + 0.32 - 0.2 * clamp((x - b.L * 0.12) / (b.L * 0.38), 0, 1),
    lev: ({ keel, fOf, bootZ, boot, stripe, paint, gel }) => [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.35, boot], [() => bootZ, gel], [() => bootZ + 0.05, paint], [(x, T) => T * 0.52, stripe], [(x, T) => T * 0.52 + 0.17 - 0.08 * fOf(x), gel], [(x, T) => T * 0.52 + 0.2 - 0.06 * fOf(x), paint], [(x, T) => T - 0.26, gel], [(x, T) => T, null]],
  }),
  yacht: (b) => ({
    hull: { rake: 2.9, flare: 0.5 }, rimW: 0.16, xFore: 99, mastUp: 0.25,
    topZ: (x, sh) => b.fb + sh + 0.12 + 0.34 * clamp((x - b.L * 0.08) / (b.L * 0.2), 0, 1),
    lev: ({ keel, bootZ, boot, stripe, paint, gel }) => [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.3, boot], [() => bootZ, gel], [() => bootZ + 0.08, paint], [(x, T) => T * 0.45, paint], [(x, T) => T - 0.72, stripe], [(x, T) => T - 0.56, paint], [(x, T) => T, null]],
  }),
  // wide — עיצוב 2 של חנות הסירות: פס רחב סביב הדופן
  fishboat: (b, wide) => ({
    hull: { rake: 1.0, flare: 0.5 }, rimW: 0.18, xFore: b.L * 0.3, rub: ['#8a5a34', 0, 0.7], inner: ['#e9e2d2', 0, 0.6], rim: ['#c08a55', 0, 0.65], mastUp: 0.25,
    topZ: (x, sh) => b.fb + sh * 1.5 + 0.42 + 0.12 * clamp((x - b.L * 0.1) / (b.L * 0.3), 0, 1),
    lev: ({ keel, bootZ, boot, stripe, paint, gel }) => [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.3, boot], [() => bootZ, gel], [() => bootZ + 0.05, paint], [(x, T) => T * 0.55 - (wide ? 0.12 : 0), paint], [(x, T) => T - (wide ? 0.68 : 0.46), stripe], [(x, T) => T - (wide ? 0.22 : 0.3), paint], [(x, T) => T, null]],
  }),
};

function buildBase(info, lv, up = null) {
  const b = info.b, L = b.L, fb = b.fb, id = info.id;
  const K = boatKit(info, lv, HULLS[b.fit || id](b, !!(up && up.design === 2)));
  const { D, Sh, Gl, C, paint, chrome, white, cream, dark, black, gel, f4, box, pad, tube, cylB, ring, flag, topZ, at, hp, floor, foredeck, rails, wrap, roof, pane, wheel, cleat, headAt } = K;

  if (id === 'motorboat') {
    const vin = C(lv.stripe, 0, 0.5), vinW = C('#f3efe6', 0, 0.5);
    floor(-2.88, 0.95, C('#c9995f', 0, 0.6), C('#b98750', 0, 0.6), 9);
    const fz = foredeck(0.95, 0.12, gel);
    // פס צבע ופתח על סיפון החרטום
    for (const sd of [1, -1]) f4(D, [B3(1.15, sd * 0.36, fz(1.15, sd * 0.34) + 0.008), B3(1.15, sd * 0.52, fz(1.15, sd * 0.5) + 0.008), B3(2.62, sd * 0.13, fz(2.62, sd * 0.3) + 0.012), B3(2.62, sd * 0.07, fz(2.62, sd * 0.15) + 0.012)], [0, 1, 0], vin);
    box(D, 1.45, 1.95, -0.24, 0.24, fz(1.7) - 0.02, fz(1.7) + 0.03, C('#dfe6ea', 0, 0.3), { tf: 0.03, tb: 0.03, ty: 0.03, top: C('#31424f', 0.1, 0.12), s: 1 });
    // לוח מחוונים, מד, והגה (הנהג משמאל)
    box(D, 0.62, 0.98, -0.98, 0.98, fb + 0.02, fb + 0.46, vinW, { tb: 0.06, s: 0.5 });
    box(D, 0.66, 1.0, -0.84, -0.1, fb + 0.46, fb + 0.62, dark, { tb: 0.1, ty: 0.04, s: 0.9 });
    for (const [y, r] of [[-0.64, 0.055], [-0.45, 0.07], [-0.26, 0.055]]) cylB(0.665, y, fb + 0.55, r, r, 0.03, 'z', C('#e8edf0', 0.2, 0.2), 10);
    box(D, 0.655, 0.67, 0.2, 0.72, fb + 0.12, fb + 0.38, C('#b98750', 0, 0.45)); // תא כפפות מעץ
    wheel(0.5, -0.45, fb + 0.56, 0.19, 0.55);
    // שמשה עוטפת: חמש לוחות על קשת, מסגרת כרום
    { const base = [[0.42, -1.08], [0.86, -0.92], [1.08, -0.42], [1.08, 0.42], [0.86, 0.92], [0.42, 1.08]], zb = (x, y) => topZ(x, at(x)[1]) + (Math.abs(y) < 0.6 ? 0.1 : 0.03), h = 0.46;
      const up = base.map(([x, y], i) => [x - 0.32 + (i === 0 || i === 5 ? 0.1 : 0), y * 0.93, zb(x, y) + (i === 0 || i === 5 ? h * 0.55 : h)]);
      for (let i = 0; i < 5; i++) { const a = [...base[i], zb(...base[i])], c = [...base[i + 1], zb(...base[i + 1])]; pane([B3(...a), B3(...c), B3(...up[i + 1]), B3(...up[i])], [i === 0 ? -1 : i === 4 ? 1 : 0, 0.3, -1]); tube(up[i], up[i + 1], 0.018, chrome); tube(a, up[i], 0.015, chrome, 4); if (i === 4) tube(c, up[5], 0.015, chrome, 4); tube(a, c, 0.014, chrome, 4); } }
    // שני מושבים מרופדים (הישבן בגובה הסיפון + 0.42), ספסל אחורי עם משטח שיזוף
    for (const y of [-0.45, 0.45]) { cylB(0.24, y, fb + 0.15, 0.06, 0.06, 0.3, 'y', chrome, 8); pad(-0.02, 0.5, y - 0.28, y + 0.28, fb + 0.28, fb + 0.42, vinW); pad(0.02, 0.44, y - 0.17, y + 0.17, fb + 0.4, fb + 0.45, vin, 0.03); box(D, -0.14, 0.02, y - 0.28, y + 0.28, fb + 0.36, fb + 1.0, vinW, { tf: 0.06, ty: 0.05, s: 0.8 }); box(D, 0.0, 0.035, y - 0.17, y + 0.17, fb + 0.5, fb + 0.9, vin, { tf: 0.055, s: 1 }); }
    box(D, -2.05, -1.35, -0.98, 0.98, fb, fb + 0.28, vinW, { s: 0.45 }); for (const [a, c] of [[-0.96, -0.33], [-0.31, 0.31], [0.33, 0.96]]) { pad(-1.95, -1.32, a, c, fb + 0.28, fb + 0.42, a === -0.31 ? vin : vinW); box(D, -2.1, -1.95, a, c, fb + 0.34, fb + 0.8, a === -0.31 ? vin : vinW, { tf: 0.05, ty: 0.03, s: 0.8 }); }
    pad(-2.82, -2.1, -0.95, 0.95, fb + 0.02, fb + 0.36, vinW, 0.08); for (const y of [-0.5, 0.5]) box(D, -2.72, -2.2, y - 0.3, y + 0.3, fb + 0.36, fb + 0.4, vin, { tf: 0.04, tb: 0.04, ty: 0.04 });
    // קשת סקי מכרום מעל המושבים האחוריים (עליה פנס התורן)
    for (const sd of [1, -1]) { tube([-2.1, sd * 1.12, topZ(-2.1, 0)], [-2.45, sd * 0.85, 2.36], 0.028, chrome, 6); } tube([-2.45, -0.85, 2.36], [-2.45, 0.85, 2.36], 0.028, chrome, 6); tube([-2.45, 0, 2.36], [-2.52, 0, 2.6], 0.02, chrome, 4);
    // מנוע חיצוני: כיפה מעוגלת עם פס, רגל, לוח קוויטציה ומדחף
    { const cw = C('#f1f2f0', 0.05, 0.28), z = topZ(-3, 0) + 0.02, c = B3(-3.24, 0, z + 0.3);
      D.rbox(c[0], c[1], c[2], 0.46, 0.5, 0.62, 0.15, cw, 1); box(D, -3.5, -2.96, -0.235, 0.235, z + 0.13, z + 0.21, vin, { s: 1 }); D.rbox(c[0], c[1] - 0.26, c[2], 0.4, 0.14, 0.52, 0.05, dark, 1);
      box(D, -3.36, -3.1, -0.075, 0.075, -0.42, z + 0.08, dark, { s: 0.8 }); box(D, -3.52, -3.0, -0.14, 0.14, -0.05, -0.02, dark); cylB(-3.28, 0, -0.32, 0.075, 0.05, 0.42, 'z', dark, 8);
      box(D, -3.04, -2.94, -0.16, 0.16, fb - 0.35, z + 0.1, dark); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2, y = Math.cos(a) * 0.11, zz = -0.32 + Math.sin(a) * 0.11; box(D, -3.54, -3.51, y - 0.05, y + 0.05, zz - 0.07, zz + 0.07, C('#b9c0c6', 0.9, 0.3)); } }
    box(D, -3.5, -3.02, 0.42, 1.02, 0.2, 0.25, C('#c9995f', 0, 0.6), { bot: true }); box(D, -3.5, -3.02, -1.02, -0.42, 0.2, 0.25, C('#c9995f', 0, 0.6), { bot: true }); // מדרגות רחצה
    rails(1.25, 2.86, 0.34, 4, false, 0.1, true); for (const sd of [1, -1]) { cleat(2.2, sd * (at(2.2)[0] - 0.1), topZ(2.2, at(2.2)[1]) + 0.02); cleat(-2.6, sd * (at(-2.6)[0] - 0.1), topZ(-2.6, 0) + 0.02); }
    for (const sd of [1, -1]) for (const x of [-1.6, 0.3]) { const p = hp(x, 0.62, sd); D.cyl(p[0] + sd * 0.1, p[1], p[2], 0.09, 0.09, 0.46, 'y', white, 8); tube([x, sd * (at(x)[0] - 0.05), topZ(x, 0)], [x, p[0] + sd * 0.1, 0.85], 0.012, dark, 3); } // מגני צד
    flag(-2.9, topZ(-3, 0) - 0.02, 0.72);
    headAt[0] = 2.35; headAt[1] = fz(2.35) + 0.07;
  } else if (b.fit) {
    fishingFit({ ...K, sf: b.fit, info, b, B3, THREE });
  } else if (id === 'yacht') {
    const teak = C('#c99a63', 0, 0.62), teak2 = C('#b98750', 0, 0.62), sofa = C('#f1ebdd', 0, 0.65), navy = C(lv.stripe, 0, 0.5);
    floor(-9.85, 9.93, teak, teak2, 12);
    // חלונות בגוף: פסי זכוכית כהה בצד
    for (const sd of [1, -1]) for (const [x0, x1] of [[-4.6, -1.4], [-0.9, 1.7], [2.2, 4.4]]) { const q = (x, z, e) => { const p = hp(x, z, sd); return [p[0] + sd * (0.07 + e), p[1], p[2]]; }; const n = 4; for (let k = 0; k < n; k++) { const a = lerp(x0, x1, k / n), c = lerp(x0, x1, (k + 1) / n), sl = 0.18; f4(Gl, [q(a + (k ? 0 : sl), 1.0, 0), q(c, 1.0, 0), q(c + (k === n - 1 ? sl : 0), 1.42, 0), q(a, 1.42, 0)], [sd, 0, 0], { t: 2 }); } }
    // סלון: קיר נמוך, פס חלונות משופע, עמודים וגג בולט שממשיך מעל הסיפון האחורי
    const P1 = [[-5.6, 1.92], [-2, 1.98], [1.4, 1.92], [3.2, 1.62], [4.3, 1.02], [4.75, 0.45], [4.85, 0.01]], zb = 2.1;
    wrap(Sh, P1, zb, 2.82, zb, 1.15, 0.05, gel, [0.6, 0.9]);
    wrap(Gl, P1, 2.82, 3.86, zb, 1.15, 0.05, { t: 1 });
    const post = (prof, i, t, z0, z1, lean, tum, w) => { for (const sd of [1, -1]) { const x = lerp(prof[i][0], prof[i + 1][0], t), y = lerp(prof[i][1], prof[i + 1][1], t), xa = prof[0][0], xm = prof[prof.length - 1][0], f = Math.pow(clamp((x - xa) / (xm - xa), 0, 1), 3); const p = (z, d) => B3(x - lean * (z - zb) * f + d - (z - z0) * 0.25, sd * (y - tum * (z - zb) + 0.02), z); f4(Sh, [p(z0, 0), p(z0, w), p(z1, w), p(z1, 0)], [sd, 0, 0], gel); } };
    for (const [i, t] of [[0, 0.03], [0, 0.55], [1, 0.25], [1, 0.95], [3, 0.1]]) post(P1, i, t, 2.8, 3.88, 1.15, 0.05, i ? 0.13 : 0.22);
    f4(Gl, [B3(-5.6, -1.7, zb + 0.05), B3(-5.6, 1.7, zb + 0.05), B3(-5.6, 1.7, 3.8), B3(-5.6, -1.7, 3.8)], [0, 0, 1], { t: 1 }); for (const y of [-1.75, -0.58, 0.58, 1.75]) box(D, -5.64, -5.58, y - 0.05, y + 0.05, zb, 3.9, chrome); // דלתות זכוכית לסיפון האחורי
    const R1 = [[-8.9, 1.95], [-5.6, 2.12], [-1, 2.14], [1.4, 2.0], [2.7, 1.55], [3.2, 0.9], [3.35, 0.01]];
    roof(R1, 3.88, 0.2, gel, gel, 1.0);
    for (const sd of [1, -1]) box(Sh, -8.75, -8.45, sd * 1.8 - 0.07, sd * 1.8 + 0.07, zb, 3.9, gel, { tb: 0, s: 0.75 }); // עמודי הגג האחורי
    // פנים הסלון: עמדת הגה ומושבים, ספה, מדרגות
    box(D, 1.7, 2.9, -1.35, 1.35, zb, 2.95, C('#6d4a30', 0, 0.45), { tb: 0.1, s: 0.5, top: dark }); wheel(1.55, -0.95, 3.02, 0.25, 0.4);
    for (const y of [-0.95, 0.95]) { pad(0.72, 1.28, y - 0.3, y + 0.3, zb + 0.24, zb + 0.42, sofa); box(D, 0.6, 0.76, y - 0.3, y + 0.3, zb + 0.3, zb + 1.15, sofa, { tf: 0.05, ty: 0.05, s: 0.8 }); box(D, 0.85, 1.15, y - 0.16, y + 0.16, zb, zb + 0.26, dark); }
    for (const sd of [1, -1]) { pad(-4.8, -1.6, sd * 1.4 - 0.32, sd * 1.4 + 0.32, zb, zb + 0.44, sofa); box(D, -4.8, -1.6, sd * 1.72 - 0.08, sd * 1.72 + 0.08, zb + 0.3, zb + 0.8, sofa); }
    // הגשר העליון: רצפת טיק, דופן נמוכה, שמשה, מושבים, גג קשיח על קשת, מכ"ם ותורן
    floor(-8.7, 0.6, teak, teak2, 8, 4.085, 1.86);
    const P2 = [[-5.0, 1.72], [-2.4, 1.76], [0.2, 1.62], [1.6, 1.15], [2.15, 0.5], [2.25, 0.01]];
    wrap(Sh, P2, 4.08, 4.62, 4.08, 0.5, 0.1, gel, [0.7, 1]); wrap(D, P2.map(([x, w]) => [x - 0.08, Math.max(0.01, w - 0.09)]), 4.1, 4.62, 4.08, 0.5, 0.1, cream, [0.5, 0.9]);
    wrap(Gl, P2.slice(1), 4.62, 5.12, 4.08, 0.9, 0.1, { t: 1 });
    box(D, 0.5, 1.15, -1.15, 0.15, 4.1, 4.72, white, { tb: 0.12, s: 0.6, top: dark }); wheel(0.4, -0.5, 4.86, 0.2, 0.5); pad(-0.5, 0, -1.1, 0.1, 4.1, 4.62, sofa); box(D, -0.62, -0.48, -1.1, 0.1, 4.4, 5.05, sofa, { ty: 0.05 });
    pad(-4.7, -4.1, -1.5, 1.5, 4.1, 4.5, sofa); box(D, -4.86, -4.68, -1.5, 1.5, 4.3, 4.85, sofa); for (const sd of [1, -1]) pad(-4.1, -2.4, sd * 1.25 - 0.3, sd * 1.25 + 0.3, 4.1, 4.5, sofa); box(D, -3.7, -2.7, -0.4, 0.4, 4.72, 4.78, teak, { bot: true }); box(D, -3.28, -3.12, -0.06, 0.06, 4.1, 4.72, chrome);
    for (const sd of [1, -1]) { f4(Sh, [B3(-3.9, sd * 1.66, 4.6), B3(-2.7, sd * 1.66, 4.6), B3(-1.9, sd * 1.46, 5.95), B3(-2.7, sd * 1.46, 5.95)], [sd, 0, 0], gel); f4(Sh, [B3(-3.9, sd * 1.58, 4.6), B3(-2.7, sd * 1.58, 4.6), B3(-1.9, sd * 1.38, 5.95), B3(-2.7, sd * 1.38, 5.95)], [-sd, 0, 0], gel, { s: [0.7, 0.7, 0.8, 0.8] }); tube([0.7, sd * 1.32, 5.05], [0.35, sd * 1.25, 5.95], 0.035, chrome, 5); }
    roof([[-3.9, 1.5], [-2, 1.62], [-0.2, 1.52], [0.85, 1.05], [1.15, 0.01]], 5.95, 0.16, gel, gel);
    box(D, -3.4, -2.3, -0.5, 0.5, 6.11, 6.5, white, { tf: 0.25, tb: 0.1, ty: 0.12, s: 0.85 }); cylB(-2.8, 0, 7.4, 0.05, 0.08, 1.9, 'y', white, 8);
    { const c = B3(-2.75, 0, 8.32); D.rbox(c[0], c[1], c[2], 1.5, 0.1, 0.2, 0.04, white, 1); } for (const y of [-0.95, 0.95]) { cylB(-3.2, y, 6.3, 0.26, 0.26, 0.28, 'y', white, 12); cylB(-3.2, y, 6.52, 0.18, 0.26, 0.18, 'y', white, 12); } box(D, -2.84, -2.76, -0.7, 0.7, 7.5, 7.55, white); for (const y of [-0.65, 0.65]) tube([-2.8, y, 7.55], [-2.95, y, 8.9], 0.012, dark, 3);
    // חרטום: מיטות שיזוף, פתח, כננת עוגן; ירכתיים: ספה ושולחן, סירת גומי, מדרגות ופלטפורמת רחצה
    pad(5.5, 7.4, -0.95, 0.95, zb + 0.18, zb + 0.5, sofa, 0.08); for (const y of [-0.5, 0.5]) box(D, 5.55, 5.95, y - 0.35, y + 0.35, zb + 0.5, zb + 0.66, navy, { tf: 0.1, ty: 0.05 }); box(D, 8.2, 8.7, -0.18, 0.18, zb + 0.3, zb + 0.62, C('#c9d0d5', 0.8, 0.3)); cylB(8.45, 0, zb + 0.66, 0.12, 0.12, 0.12, 'y', chrome, 10);
    pad(-9.5, -8.95, -1.5, 1.5, zb, zb + 0.44, sofa); box(D, -9.72, -9.5, -1.5, 1.5, zb + 0.2, zb + 0.85, navy, { ty: 0.05 }); box(D, -8.6, -7.6, -0.6, 0.6, zb + 0.68, zb + 0.74, teak, { bot: true }); box(D, -8.2, -8, -0.08, 0.08, zb, zb + 0.68, chrome); for (const y of [-0.95, 0.95]) pad(-8.5, -7.7, y - 0.22, y + 0.22, zb, zb + 0.44, sofa);
    box(D, -11.2, -9.95, -2.05, 2.05, 0.36, 0.45, teak, { bot: true }); for (let k = 0; k < 9; k++) box(D, -11.18, -9.97, -1.95 + k * 0.47, -1.92 + k * 0.47, 0.45, 0.456, C('#6d4a30', 0, 0.7)); box(Sh, -11.22, -9.95, -2.08, 2.08, 0.26, 0.36, gel, { s: 0.7 });
    for (const sd of [1, -1]) for (let k = 0; k < 4; k++) box(D, -10.02 - k * 0.24, -9.7 - k * 0.24, sd * 1.75 - 0.32, sd * 1.75 + 0.32, 0.45, fb - 0.2 - k * 0.4, white, { top: teak, s: 0.6 });
    { const gr = C('#8b949c', 0, 0.7), z = 0.75, x0 = -10.95, x1 = -10.2; for (const x of [x0, x1]) { const c = B3(x, 0, z); const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(c[0], c[1], c[2]); D.addGeom(new THREE.CapsuleGeometry(0.17, 2.0, 3, 8), m, gr); } box(D, x0, x1, -1.0, 1.05, z - 0.1, z - 0.02, dark); box(D, x0 + 0.12, x1 - 0.12, 0.1, 0.32, z, z + 0.25, white); box(D, x0 + 0.22, x1 - 0.22, -1.3, -1.02, z - 0.1, z + 0.45, dark, { ty: 0.05 }); } // סירת גומי על הפלטפורמה
    rails(-4.6, 9.55, 0.78, 13, true, 0.1, true); ring(-9.0, 2.15, zb + 0.8, 0.27, 0.065, C('#f05a1a', 0, 0.5));
    flag(-9.85, fb + 0.2, 1.1);
    for (const sd of [1, -1]) { tube([4, sd * 2.12, fb + 0.1], [4, sd * 2.12, 3.82], 0.028, chrome); box(D, 3.72, 4.0, sd * 2.12 - 0.02, sd * 2.12 + 0.02, 3.8, 3.98, dark); } // עמודים לפנסי הצד
    headAt[0] = 3.2; headAt[1] = 4.2;
  } else {
    // סירת דייגים
    const wood = C('#c08a55', 0, 0.7), wood2 = C('#ad7a48', 0, 0.7), sup = { c: lin('#f5eedd'), m: 0 }, supD = C('#f5eedd', 0, 0.55), org = C('#ee7a1c', 0.1, 0.5), rope = C('#d9c79a', 0, 0.85);
    floor(-5.35, 3.35, wood, wood2, 9);
    const fz = foredeck(3.3, 0.06, C('#c08a55', 0, 0.65), D);
    // תא ההגה: קיר תחתון, חלונות סביב עם עמודים, גג בולט בצבע הגוף, דלת אחורית פתוחה
    const x0 = -0.35, x1 = 2.0, w = 1.08, zb = fb, z1 = 1.95, z2 = 2.75, tf = 0.24;
    for (const sd of [1, -1]) { f4(Sh, [B3(x0, sd * w, zb), B3(x1, sd * w, zb), B3(x1, sd * w, z1), B3(x0, sd * w, z1)], [sd, 0, 0], sup, { s: [0.55, 0.55, 0.95, 0.95] }); f4(D, [B3(x0, sd * (w - 0.05), zb), B3(x1, sd * (w - 0.05), zb), B3(x1, sd * (w - 0.05), z1), B3(x0, sd * (w - 0.05), z1)], [-sd, 0, 0], supD, { s: [0.4, 0.4, 0.7, 0.7] }); pane([B3(x0 + 0.1, sd * (w - 0.02), z1), B3(x1 - 0.02, sd * (w - 0.02), z1), B3(x1 - tf, sd * (w - 0.05), z2), B3(x0 + 0.1, sd * (w - 0.05), z2)], [sd, 0, 0]);
      for (const [xa, xb, k] of [[x0, x0 + 0.12, 0], [0.78, 0.88, 0], [x1 - 0.13, x1, 1]]) f4(Sh, [B3(xa, sd * w, z1), B3(xb, sd * w, z1), B3(xb - k * tf, sd * (w - 0.02), z2), B3(xa - k * tf, sd * (w - 0.02), z2)], [sd, 0, 0], sup); }
    f4(Sh, [B3(x1, -w, zb), B3(x1, w, zb), B3(x1, w, z1), B3(x1, -w, z1)], [0, 0, -1], sup, { s: [0.55, 0.55, 0.95, 0.95] }); pane([B3(x1, -w + 0.05, z1), B3(x1, w - 0.05, z1), B3(x1 - tf, w - 0.08, z2), B3(x1 - tf, -w + 0.08, z2)], [0, 0.2, -1]);
    for (const y of [-w + 0.05, -0.36, 0.36, w - 0.05]) f4(Sh, [B3(x1 + 0.012, y - 0.05, z1), B3(x1 + 0.012, y + 0.05, z1), B3(x1 - tf + 0.012, y + 0.05, z2), B3(x1 - tf + 0.012, y - 0.05, z2)], [0, 0, -1], sup);
    for (const [ya, yb] of [[-w, -0.35], [0.35, w]]) { f4(Sh, [B3(x0, ya, zb), B3(x0, yb, zb), B3(x0, yb, z2), B3(x0, ya, z2)], [0, 0, 1], sup, { s: [0.6, 0.6, 1, 1] }); f4(D, [B3(x0 + 0.04, ya, zb), B3(x0 + 0.04, yb, zb), B3(x0 + 0.04, yb, z2), B3(x0 + 0.04, ya, z2)], [0, 0, -1], supD, { s: [0.4, 0.4, 0.7, 0.7] }); }
    f4(Sh, [B3(x0, -0.35, z2 - 0.12), B3(x0, 0.35, z2 - 0.12), B3(x0, 0.35, z2), B3(x0, -0.35, z2)], [0, 0, 1], sup);
    roof([[x0 - 0.55, w + 0.02], [0.6, w + 0.14], [x1 - 0.1, w + 0.12], [x1 + 0.12, w - 0.1]], z2, 0.12, paint, up && up.design === 2 ? K.stripe : gel); f4(Sh, [B3(x1 + 0.12, -(w - 0.1), z2), B3(x1 + 0.12, w - 0.1, z2), B3(x1 + 0.12, w - 0.1, z2 + 0.12), B3(x1 + 0.12, -(w - 0.1), z2 + 0.12)], [0, 0, -1], paint);
    f4(Sh, [B3(x0, -w - 0.006, z1 - 0.2), B3(x1, -w - 0.006, z1 - 0.2), B3(x1, -w - 0.006, z1 - 0.1), B3(x0, -w - 0.006, z1 - 0.1)], [-1, 0, 0], paint); f4(Sh, [B3(x0, w + 0.006, z1 - 0.2), B3(x1, w + 0.006, z1 - 0.2), B3(x1, w + 0.006, z1 - 0.1), B3(x0, w + 0.006, z1 - 0.1)], [1, 0, 0], paint); // פס בצבע הגוף
    box(D, 1.25, 1.92, -1.0, 1.0, zb, zb + 0.92, C('#7a5434', 0, 0.55), { tb: 0.08, s: 0.45, top: dark }); wheel(1.12, -0.6, zb + 0.98, 0.21, 0.4); // לוח ההגה מעץ
    for (const y of [-0.63, 0.63]) { box(D, 0.45, 0.65, y - 0.1, y + 0.1, zb, zb + 0.3, dark); pad(0.3, 0.82, y - 0.24, y + 0.24, zb + 0.28, zb + 0.42, C('#2f5f8f', 0, 0.6)); box(D, 0.2, 0.32, y - 0.24, y + 0.24, zb + 0.36, zb + 0.95, C('#2f5f8f', 0, 0.6), { ty: 0.04 }); }
    // הגג: תורן עם זרוע, כבלים, מכ"ם, זרקורים, צופר, ארובת פליטה
    cylB(1.1, 0, 4.45, 0.045, 0.075, 3.2, 'y', white, 8); for (const sd of [1, -1]) tube([1.1, 0, 4.35], [1.1, sd * 1.0, 4.95], 0.035, white, 6); { const c = B3(1.65, 0, 3.12); D.rbox(c[0], c[1], c[2], 0.95, 0.09, 0.16, 0.035, white, 1); }
    for (const sd of [1, -1]) { tube([1.1, 0, 5.75], [-0.6, sd * 1.05, 2.9], 0.011, dark, 3); tube([1.1, sd * 1.0, 4.95], [1.1, sd * 1.0, 5.9], 0.011, dark, 3); cylB(1.95, sd * 0.62, 2.96, 0.09, 0.09, 0.12, 'z', C('#e8edf0', 0.6, 0.2), 10); } tube([1.1, 0, 5.75], [5.0, 0, topZ(5, at(5)[1]) + 0.1], 0.011, dark, 3);
    cylB(-0.12, 0.78, 3.35, 0.07, 0.07, 1.0, 'y', C('#6b747b', 0.6, 0.4), 8); cylB(-0.18, 0.78, 3.9, 0.08, 0.07, 0.14, 'y', black, 8);
    for (const sd of [1, -1]) { tube([x0 - 0.3, sd * (w - 0.1), 3.05], [x1 - 0.2, sd * (w - 0.1), 3.05], 0.016, chrome, 4); for (const x of [x0 - 0.3, 0.75, x1 - 0.2]) tube([x, sd * (w - 0.1), z2 + 0.1], [x, sd * (w - 0.1), 3.05], 0.013, chrome, 3); }
    // קשת הדיג: צינורות כתומים, גלגלות, כבלים אל תוף הרשת
    for (const sd of [1, -1]) { tube([-4.18, sd * 1.26, fb], [-4.18, sd * 1.12, 3.9], 0.06, org, 7); tube([-4.18, sd * 1.12, 3.9], [-0.7, sd * 0.85, 2.85], 0.022, org, 4); cylB(-4.18, sd * 0.62, 3.62, 0.17, 0.17, 0.08, 'x', dark, 12); tube([-4.18, sd * 0.62, 3.46], [-3.0, sd * 0.5, 2.05], 0.012, rope, 3); } tube([-4.18, -1.14, 3.9], [-4.18, 1.14, 3.9], 0.065, org, 7);
    // תוף רשת: רשת ירוקה מלופפת בגבשושיות, צלחות אדומות, תמוכות
    { const nets = [C('#3f7d58', 0, 0.9), C('#2f6646', 0, 0.9)], z = 1.62; for (let k = 0; k < 5; k++) cylB(-2.75, -0.72 + k * 0.36, z, 0.5 + (k % 2) * 0.07, 0.5 + ((k + 1) % 2) * 0.07, 0.36, 'x', nets[k % 2], 12); for (const sd of [1, -1]) { cylB(-2.75, sd * 0.95, z, 0.66, 0.66, 0.05, 'x', C('#c43b2f', 0.1, 0.5), 16); cylB(-2.75, sd * 1.0, z, 0.12, 0.12, 0.08, 'x', chrome, 8); box(D, -3.0, -2.5, sd * 1.12 - 0.07, sd * 1.12 + 0.07, fb, 1.7, C('#5a6268', 0.3, 0.5), { tf: 0.14, tb: 0.14 }); } }
    // רשת ערומה עם מצופים, ארגזי דגים מוערמים, חביות, חבלים מגולגלים, עוגן
    box(D, -5.1, -4.4, -0.95, 0.95, fb, fb + 0.32, C('#3a7a58', 0, 0.95), { tf: 0.18, tb: 0.15, ty: 0.25, s: 0.5 }); for (let k = 0; k < 9; k++) { const c = B3(-4.75 + Math.sin(k * 2.4) * 0.22, -0.72 + k * 0.18, fb + 0.33); D.rbox(c[0], c[1], c[2], 0.15, 0.13, 0.13, 0.05, org, 1); }
    const crate = (x, y, z, hex) => { const m = C(hex, 0, 0.6); box(D, x - 0.21, x + 0.21, y - 0.31, y + 0.31, z, z + 0.25, m, { tf: -0.02, tb: -0.02, s: 0.6, top: C('#dfe9ee', 0, 0.35) }); }; // (קרח בפנים)
    [[-1.35, 0.72, 0, '#2f7fd1'], [-0.85, 0.72, 0, '#ee7a1c'], [-1.35, 0.72, 0.27, '#f2f0e8'], [-1.35, -0.72, 0, '#e2b32c'], [-0.87, -0.72, 0, '#2f7fd1'], [-1.12, -0.72, 0.27, '#ee7a1c']].forEach(([x, y, z, c]) => crate(x, y, fb + z, c));
    cylB(2.75, 0.62, fb + 0.36, 0.23, 0.23, 0.62, 'y', C('#2f5f8f', 0, 0.5), 12); for (const [x, y] of [[2.7, -0.55], [-3.7, 0]]) for (let k = 0; k < 3; k++) { const c = B3(x, y, fb + 0.06 + k * 0.08); D.addGeom(new THREE.TorusGeometry(0.24 - k * 0.02, 0.05, 5, 12), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(c[0], c[1], c[2]), rope); }
    { const z = topZ(3.8, at(3.8)[1]); box(D, 3.7, 4.1, -0.22, 0.22, z, z + 0.3, C('#5a6268', 0.4, 0.5)); cylB(3.9, 0, z + 0.34, 0.13, 0.13, 0.7, 'x', C('#8b949c', 0.6, 0.4), 10); tube([4.1, 0, z + 0.25], [5.2, 0, topZ(5.2, at(5.2)[1]) + 0.08], 0.03, dark, 4); }
    ring(0.2, w + 0.07, 1.42, 0.25, 0.065, C('#f05a1a', 0, 0.5)); ring(0.2, -w - 0.07, 1.42, 0.25, 0.065, C('#f05a1a', 0, 0.5));
    for (const sd of [1, -1]) for (const x of [-3.4, -1.1, 1.2]) { const p = hp(x, 0.72, sd); ring(-p[2], p[0] + sd * 0.1, 0.62, 0.23, 0.095, black, 'x', 12); tube([x, sd * at(x)[0], topZ(x, 0)], [x, p[0] + sd * 0.1, 0.85], 0.014, rope, 3); }
    rails(3.4, 5.2, 0.42, 3, false, 0.12, true); flag(-5.2, topZ(-5.4, 0), 0.85);
    if (up) { // F-1100 של חנות הסירות: אותה ספינה, ועליה מה שהשדרוגים מוסיפים (up — הדרגות; ציוד הדיג 2 — מהמפעל)
      const Q = boatParts(K), yr = at(-4.9)[0] - 0.09, zr = topZ(-4.9, 0);
      for (let i = 0; i < up.engine; i++) { const y = i ? 0.78 : -0.78; Q.sw(D, [[-0.2, y, 2.84], [-0.2, y, 4.0], [-0.24, y, 4.2], [-0.4, y, 4.36]], [0.115, 0.115, 0.11, 0.1], black, { seg: 12, cap1: 'flat' }); cylB(-0.2, y, 3.72, 0.122, 0.122, 0.2, 'y', Q.red, 12); cylB(-0.2, y, 2.93, 0.16, 0.14, 0.12, 'y', K.C('#5a6268', 0.3, 0.5), 12); } // ארובות פליטה
      if (up.design === 1) Q.racing(fz, (x) => at(x)[0] - 0.16, 3.36, 5.2, 0.32, 0.62, K.stripe, 7, Sh, 0.3);
      if (up.design === 2) Q.pennant(5.1, topZ(5.1, at(5.1)[1]), 1.1, C(lv.stripe, 0, 0.5));
      Q.gear(up, {
        k: 1.1, tank: [[-3.65, 0.98, fb], [-3.65, -0.98, fb]], bait: [-4.16, 0, fb], chair: [-1.25, 0, fb], table: [-3.7, 0, fb], gaff: [-3.2, -1.5, 1.2, 1.8],
        rods: [[-4.9, yr, zr, 0.12], [-4.9, -yr, zr, -0.12]], rig: { x: -0.3, y: 1.02, z: 2.88, len: 4.4 }, roofRods: { x: -0.86, z: 2.84, ys: [-0.75, -0.3, 0.3, 0.75] },
        screen: [1.42, -0.12, 2.04, 0.5, 0.3, 0.3], ant: [-0.5, 0.42, 2.87], whips: [[0.2, -0.85, 2.87, 2.2], [0.2, 0.85, 2.87, 1.8]], dome: [0.4, 0, 2.87, 0.42],
      });
    }
    headAt[0] = 2.05; headAt[1] = 3.0;
  }

  return K.finish(headAt);
}
