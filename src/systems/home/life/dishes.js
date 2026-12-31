// הבית החי (r8-homelife) — כל מה שרואים ביד, על קרש החיתוך, על האש ועל השולחן: מצרכים, סירים, תשעת המתכונים (ועוד דג), וכלים.
// בונים עם הבונה והחומר של הפנים (home/inside.js), ולכן אין כאן תוכנית שיידר נוספת. המקור של כל חפץ — מרכז התחתית שלו, מטרים.
// צלחות: פס כחול לחלבי ולפרווה, פס אדום לבשרי. אותם צבעים כמו הכיריים, הכיורים והמגבות שבמטבח.
import * as THREE from 'three';
import { K } from '../geom.js';
import { createInside, INSIDE, S, mul, mix } from '../inside.js';
import * as Pr from '../props.js';

const SB = { bottom: true };
const b0 = (B, w, h, d, x, y0, z, c, k, ry = 0) => B.box(w, h, d, x, y0 + h / 2, z, c, k, ry, SB);
export const BLUE = 0x3f6fb0, RED = 0xb5342a;
const WHITE = 0xfbfaf6, CRUST = 0xb5742e, CRUMB = 0xf0dcae, TOMATO = 0xc8301f, GREEN = 0x5f9a35, CUKE = 0x8fc05a, GOLDEN = 0xc8812c, CARROT = 0xe8802a;

/** רשת אחת מהבונה של הפנים. fn(B) מצייר */
export function mesh(fn, name = 'home-life', cap = 1500) {
  const B = createInside(cap); fn(B);
  const m = new THREE.Mesh(B.build(), INSIDE().mat); alive++;
  m.name = name; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true;
  return m;
}
/** כתם רך (אדים, הילה של נר): מניפה שקופה בקצוות, בחומר הזכוכית של הפנים. rgb — צבע הקודקודים */
export function puff(r, a, rgb = [1.25, 1.12, 1.08], seg = 12) {
  const p = [], c = [], g = new THREE.BufferGeometry();
  for (let i = 0; i < seg; i++) { const q = [[0, 0, a], [Math.cos((i / seg) * 6.28319) * r, Math.sin((i / seg) * 6.28319) * r, 0], [Math.cos(((i + 1) / seg) * 6.28319) * r, Math.sin(((i + 1) / seg) * 6.28319) * r, 0]]; for (const [x, y, al] of q) { p.push(x, y, 0); c.push(...rgb, al); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, INSIDE().glass); alive++; m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; m.name = 'home-life-puff';
  return m;
}
/** רשת שקופה מוכנה (סימון על הרצפה, מים): position + color rgba, בחומר הזכוכית של הפנים */
export function over(g, name = 'home-over') { const m = new THREE.Mesh(g, INSIDE().glass); alive++; m.renderOrder = 4; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; m.name = name; return m; }
let alive = 0; // כמה רשתות קיימות עכשיו (בדיקת דליפות: אחרי יציאה — 0)
export const aliveNow = () => alive;
export const drop = (o) => { if (!o) return; if (o.parent) o.parent.remove(o); o.traverse((q) => { if (q.geometry && !q.userData.gone) { q.userData.gone = true; q.geometry.dispose(); alive--; } }); };

// ---- חלקים קטנים ----
const slice = (B, x, y, z, ry = 0, s = 1) => { B.at(x, y, z, ry); B.soft(0.105 * s, 0.018, 0.085 * s, 0, 0, 0, CRUST, S.leather, 0.02); B.soft(0.088 * s, 0.006, 0.07 * s, 0, 0.0145, 0, CRUMB, K.fabric, 0.002); B.pop(); };
const round = (B, x, y, z, r, c, rim, h = 0.007) => { B.lathe(x, y, z, [[r, 0], [r, h]], 10, rim, S.carpaint); B.lathe(x, y + h, z, [[r, 0], [0, 0.0005]], 10, c, S.carpaint); };
const tomatoS = (B, x, y, z, r = 0.022) => round(B, x, y, z, r, 0xe0553a, TOMATO), cukeS = (B, x, y, z, r = 0.018) => round(B, x, y, z, r, 0xd6e8ae, GREEN);
const loaf = (B, x, y, z, ry = 0, l = 0.26) => { B.at(x, y, z, ry); B.soft(l, 0.095, 0.12, 0, 0, 0, CRUST, S.leather, 0.045, 0.012); for (let i = -1; i < 2; i++) B.box(0.012, 0.003, 0.07, i * l * 0.24, 0.107, 0, 0xe2b06a, S.leather, 0.5); B.pop(); };
const tomato = (B, x, y, z, r = 0.034) => { B.ball(r, x, y + r * 0.92, z, TOMATO, S.carpaint, 9, 5); B.lathe(x, y + r * 1.82, z, [[0.014, 0], [0.003, 0.004], [0.002, 0.014]], 5, GREEN, K.leaf); };
const cuke = (B, x, y, z, ry = 0) => { B.at(x, y + 0.018, z, ry); B.rod([-0.07, 0, 0], [0.07, 0, 0], 0.018, 0x4f8a30, S.carpaint, 8); B.ball(0.018, -0.07, 0, 0, 0x4f8a30, S.carpaint, 8, 4); B.ball(0.018, 0.07, 0, 0, 0x4f8a30, S.carpaint, 8, 4); B.pop(); };
const lettuce = (B, x, y, z, r = 0.05) => { for (let i = 0; i < 6; i++) { const a = i * 1.05; B.at(x + Math.cos(a) * r * 0.45, y, z + Math.sin(a) * r * 0.45, -a); B.soft(r * 1.1, 0.02 + (i % 3) * 0.012, r * 0.9, 0, (i % 2) * 0.01, 0, i % 2 ? 0x7fb04a : 0x9cc766, K.leaf, 0.012, 0.01); B.pop(); } };
const pasta = (B, x, y, z, r, seed = 3) => { let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 26; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * r, h = 0.006 + (1 - q / r) * 0.035 * R(), b = R() * 3.14, l = 0.021; B.rod([x + Math.cos(a) * q - Math.cos(b) * l, y + h, z + Math.sin(a) * q - Math.sin(b) * l], [x + Math.cos(a) * q + Math.cos(b) * l, y + h + 0.006 * R(), z + Math.sin(a) * q + Math.sin(b) * l], 0.0065, i % 3 ? 0xf0cf7a : 0xe6bb5c, S.carpaint, 6); } };
const mound = (B, x, y, z, r, h, c, k = K.fabric, seg = 14) => B.lathe(x, y, z, [[r, 0], [r * 0.93, h * 0.45], [r * 0.62, h * 0.85], [r * 0.25, h], [0, h]], seg, c, k);
const drum = (B, x, y, z, ry = 0, s = 1) => { B.at(x, y, z, ry); B.lathe(0, 0, 0, [[0, 0], [0.026 * s, 0.006 * s], [0.032 * s, 0.022 * s], [0.02 * s, 0.042 * s], [0, 0.048 * s]], 10, GOLDEN, S.leather); B.rod([0.012 * s, 0.022 * s, 0], [0.066 * s, 0.018 * s, 0], 0.011 * s, 0xb06a22, S.leather, 7); B.rod([0.062 * s, 0.018 * s, 0], [0.092 * s, 0.016 * s, 0], 0.005 * s, WHITE, S.carpaint, 6); B.pop(); };
const friedEgg = (B, x, y, z, s = 1) => { B.lathe(x, y, z, [[0.045 * s, 0], [0.04 * s, 0.005], [0, 0.007]], 11, WHITE, S.carpaint); B.lathe(x + 0.004, y + 0.006, z, [[0.016 * s, 0], [0.012 * s, 0.009 * s], [0, 0.012 * s]], 9, 0xf2a41e, S.carpaint); };
const peas = (B, x, y, z) => { for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.008 + 0.0058 * Math.sqrt(i) * 1.6; B.ball(0.0075, x + Math.cos(a) * r, y + 0.007 + (i < 5 ? 0.01 : 0), z + Math.sin(a) * r, i % 4 === 3 ? CARROT : 0x6aa53a, S.carpaint, 6, 4); } };
const fishBody = (B, l, c = 0xb98a4e) => { const n = 9, P = []; for (let i = 0; i <= n; i++) { const u = i / n; P.push([-l / 2 + u * l * 0.82, Math.max(0.004, Math.sin(Math.min(1, u * 1.08) * 3.1) ** 0.8 * l * 0.15)]); } for (let i = 0; i < n; i++) { const [xa, ra] = P[i], [xb, rb] = P[i + 1]; B.rod([xa, 0.022, 0], [xb, 0.022, 0], (ra + rb) / 2, i % 2 ? c : mul(c, 1.1), S.leather, 9); } const xt = l * 0.31; for (const s of [-1, 1]) B.tri([xt - 0.02, 0.026, 0], ...(s > 0 ? [[xt + l * 0.17, 0.026, l * 0.14], [xt + l * 0.12, 0.026, 0]] : [[xt + l * 0.12, 0.026, 0], [xt + l * 0.17, 0.026, -l * 0.14]]), [0, 1, 0], mul(c, 0.85), S.leather); B.ball(0.006, -l * 0.42, 0.036, l * 0.045, 0x16181a, S.carpaint, 6, 4); };
const lemon = (B, x, y, z) => round(B, x, y, z, 0.02, 0xf6e58a, 0xf0cc2e, 0.008);
const fruitBits = (B, y, r) => { const C = [0xc8312b, 0xf0962a, 0xe9d44a, 0x86b63c, 0x7a3a7a, 0xf6e6c0, 0xe2588a]; for (let i = 0; i < 24; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.4) / 24), h = y + (1 - q / r) * 0.028; if (i % 3 === 1) B.box(0.024, 0.02, 0.022, Math.cos(a) * q, h + 0.01, Math.sin(a) * q, C[i % 7], S.carpaint, a); else B.ball(0.0135, Math.cos(a) * q, h + 0.008, Math.sin(a) * q, C[i % 7], S.carpaint, 7, 4); } };
const saladBits = (B, y, r) => { lettuce(B, 0, y - 0.004, 0, r * 0.8); for (let i = 0; i < 18; i++) { const a = i * 2.4 + 0.5, q = r * 0.92 * Math.sqrt((i + 0.4) / 18), h = y + (1 - q / r) * 0.026 + 0.012; if (i % 3 === 0) tomatoS(B, Math.cos(a) * q, h, Math.sin(a) * q, 0.017); else if (i % 3 === 1) cukeS(B, Math.cos(a) * q, h, Math.sin(a) * q, 0.016); else B.box(0.022, 0.01, 0.01, Math.cos(a) * q, h + 0.004, Math.sin(a) * q, i % 2 ? CARROT : 0xd8452f, S.carpaint, a); } };

// ---- הכלים ----
export const plate = (B, r, c) => { B.lathe(0, 0, 0, [[r * 0.6, 0.001], [r * 0.95, 0.014], [r, 0.016], [r * 0.97, 0.018]], 24, WHITE, S.carpaint); B.lathe(0, 0.0165, 0, [[r * 0.975, 0], [r * 0.87, -0.001]], 24, c, S.carpaint); B.lathe(0, 0.0155, 0, [[r * 0.87, 0], [r * 0.62, -0.007], [0, -0.007]], 24, WHITE, S.carpaint); };
const bowl = (B, r, h, c) => B.lathe(0, 0, 0, [[r * 0.42, 0], [r * 0.8, h * 0.45], [r, h * 0.95], [r * 1.02, h], [r * 0.96, h, c], [r * 0.72, h * 0.45, WHITE], [0, h * 0.2]], 18, WHITE, S.carpaint);
const platter = (B, w, d, c) => { B.soft(w, 0.018, d, 0, 0, 0, WHITE, S.carpaint, 0.012); for (const s of [-1, 1]) { b0(B, w - 0.04, 0.003, 0.008, 0, 0.018, s * (d / 2 - 0.018), c, S.carpaint); b0(B, 0.008, 0.003, d - 0.04, s * (w / 2 - 0.018), 0.018, 0, c, S.carpaint); } };

/** מנה מוכנה: { base(B), food(B), top — גובה, wide — רוחב, bites } לפי מזהה של מתכון */
export const DISH = {
  omelet: { base: (B) => plate(B, 0.135, BLUE), food(B) { B.at(-0.03, 0.013, 0.015, 0.35); B.soft(0.13, 0.024, 0.085, 0, 0, 0, 0xf0c23a, S.leather, 0.02, 0.006); B.soft(0.1, 0.006, 0.05, 0.004, 0.026, 0, 0xe2a024, S.leather, 0.003); B.pop(); slice(B, 0.068, 0.013, -0.03, 0.5); slice(B, 0.06, 0.028, 0.006, 0.2); for (let i = 0; i < 3; i++) tomatoS(B, -0.06 + i * 0.034, 0.014, -0.068 + i * 0.006); cukeS(B, 0.05, 0.014, 0.07); cukeS(B, 0.024, 0.014, 0.084); } },
  salad: { base: (B) => bowl(B, 0.125, 0.07, BLUE), food: (B) => saladBits(B, 0.052, 0.1), top: 0.1 },
  pasta: { base: (B) => plate(B, 0.145, BLUE), food(B) { mound(B, 0, 0.01, 0, 0.092, 0.022, 0xecc970, S.carpaint); pasta(B, 0, 0.024, 0, 0.082); mound(B, 0.004, 0.044, -0.004, 0.045, 0.02, 0xc23a1c, S.carpaint, 10); for (let i = 0; i < 3; i++) B.tri([0.01 * i, 0.066, 0], [0.018 + 0.01 * i, 0.069, 0.016 - i * 0.012], [-0.012 + 0.01 * i, 0.069, 0.016], [0, 1, 0], GREEN, K.leaf); } },
  sandwich: { base: (B) => plate(B, 0.135, BLUE), food(B) { for (const s of [-1, 1]) { B.at(s * 0.038, 0.013, s * 0.018, 0.5 * s); B.soft(0.07, 0.016, 0.1, 0, 0, 0, CRUST, S.leather, 0.012); b0(B, 0.076, 0.005, 0.106, 0, 0.016, 0, 0x7fb04a, K.leaf); b0(B, 0.074, 0.006, 0.104, 0, 0.021, 0, 0xf4c838, S.carpaint); b0(B, 0.068, 0.006, 0.098, 0, 0.027, 0, 0xd8452f, S.carpaint); B.soft(0.07, 0.018, 0.1, 0, 0.033, 0, 0xc98a42, S.leather, 0.012, 0.004); B.pop(); } cukeS(B, 0.0, 0.014, 0.09); cukeS(B, 0.03, 0.014, 0.082); cukeS(B, -0.03, 0.014, 0.084); } },
  chicken: { base: (B) => plate(B, 0.145, RED), food(B) { mound(B, -0.038, 0.012, 0, 0.07, 0.04, 0xf6efdc, S.terrazzo); drum(B, 0.045, 0.014, -0.028, 0.5, 1.15); drum(B, 0.045, 0.014, 0.034, -0.35, 1.15); for (let i = 0; i < 4; i++) b0(B, 0.012, 0.008, 0.05, -0.03 + i * 0.016, 0.014, 0.084 - i * 0.004, i % 2 ? GREEN : CARROT, S.carpaint, 0.4); } },
  fruit: { base: (B) => bowl(B, 0.115, 0.075, 0xe0a03a), food: (B) => fruitBits(B, 0.055, 0.09), top: 0.1 },
  family: { base(B) { platter(B, 0.46, 0.3, RED); }, wide: 0.46, food(B) { mound(B, 0, 0.014, 0, 0.085, 0.02, 0x7fb04a, K.leaf); B.at(0, 0.026, 0, 0); B.soft(0.17, 0.095, 0.125, 0, 0, 0, GOLDEN, S.leather, 0.045, 0.014); B.pop(); drum(B, 0.075, 0.04, 0.052, -0.35, 1.25); drum(B, 0.075, 0.04, -0.052, 0.35, 1.25); for (let i = 0; i < 9; i++) { const a = i * 0.7; B.ball(0.021, Math.cos(a) * 0.145, 0.034, Math.sin(a) * 0.095, i % 3 === 2 ? CARROT : 0xe2b45a, S.leather, 7, 4); } for (const s of [-1, 1]) { slice(B, s * 0.19, 0.02, -0.05, 0.4 * s); slice(B, s * 0.19, 0.032, 0.012, 0.1); tomatoS(B, s * 0.185, 0.02, 0.09, 0.02); cukeS(B, s * 0.15, 0.02, 0.105); } } },
  breakfast: { base(B) { plate(B, 0.145, BLUE); }, food(B) { friedEgg(B, -0.045, 0.013, -0.02); friedEgg(B, 0.02, 0.013, -0.058, 0.95); slice(B, 0.072, 0.014, 0.02, 0.7); slice(B, 0.055, 0.03, 0.044, 0.4); for (let i = 0; i < 3; i++) { tomatoS(B, -0.075 + i * 0.03, 0.014, 0.05 + i * 0.012); cukeS(B, -0.05 + i * 0.03, 0.014, 0.084 - i * 0.002); } B.lathe(0.12, 0, -0.115, [[0.024, 0], [0.03, 0.095], [0.027, 0.095], [0.026, 0.078], [0, 0.078]], 11, 0xf8f6ee, S.carpaint); } },
  meal: { base(B) { platter(B, 0.3, 0.22, RED); }, wide: 0.3, food(B) { for (const s of [-1, 1]) B.soft(0.085, 0.016, 0.115, -0.07 + s * 0.022, 0.018 + (s > 0 ? 0.013 : 0), s * 0.012, GOLDEN, S.leather, 0.014, 0.005); for (let i = 0; i < 12; i++) b0(B, 0.052, 0.009, 0.009, 0.055 + ((i * 7) % 5) * 0.009, 0.018 + (i > 6 ? 0.01 : 0), -0.075 + (i % 7) * 0.013, i % 2 ? 0xf0c860 : 0xe6b448, S.carpaint, (i * 1.7) % 1.2 - 0.6); peas(B, 0.075, 0.018, 0.062); lemon(B, -0.02, 0.018, -0.085); } },
  fish: { base(B) { platter(B, 0.34, 0.2, BLUE); }, wide: 0.34, food(B) { B.at(-0.01, 0.018, -0.012, 0.08); fishBody(B, 0.25); B.pop(); for (let i = 0; i < 3; i++) lemon(B, -0.075 + i * 0.05, 0.02, 0.056 + (i % 2) * 0.008); for (let i = 0; i < 6; i++) { if (i % 2) tomatoS(B, -0.12 + i * 0.045, 0.019, -0.074, 0.016); else B.ball(0.017, -0.12 + i * 0.045, 0.032, -0.074, 0xe2b45a, S.leather, 7, 4); } } },
};
// מה שנקנה מוכן: צלחת עם מאפה, גלידה וכדומה. לפי השם
export function readyLook(name) {
  const cake = /עוגת|קינוח/.test(name), ice = /גלידה|סורבה|קופסה משפחתית/.test(name), sand = /כריך/.test(name), sal = /סלט/.test(name), pz = /פיצה/.test(name), fsh = /דגים/.test(name), jam = /ריבת/.test(name);
  if (sand) return DISH.sandwich; if (sal) return DISH.salad;
  if (ice) return { base: (B) => bowl(B, 0.075, 0.055, 0x7fb7d8), top: 0.1, food(B) { for (const [x, z, c] of [[-0.024, 0.012, 0xf6e7c6], [0.026, 0.01, 0xf0a8b8], [0, -0.026, 0x6a3c22]]) B.ball(0.03, x, 0.06, z, c, S.terrazzo, 10, 6); } };
  return { base: (B) => plate(B, 0.125, BLUE), food(B) {
    if (cake) { B.at(0, 0.013, 0, 0.4); for (let i = 0; i < 4; i++) b0(B, 0.075, 0.015, 0.11, 0, i * 0.015, 0, i % 2 ? 0x4a2a18 : 0xd9a05a, S.leather); B.soft(0.078, 0.01, 0.113, 0, 0.06, 0, 0x3a2014, S.leather, 0.004); B.pop(); } else if (pz) for (const s of [-0.4, 0.45]) { B.at(s * 0.07, 0.013, 0, s); B.tri([0, 0.012, -0.075], [-0.05, 0.012, 0.055], [0.05, 0.012, 0.055], [0, 1, 0], 0xf0c04a, S.leather); B.rod([-0.052, 0.01, 0.06], [0.052, 0.01, 0.06], 0.01, CRUST, S.leather, 7); tomatoS(B, 0, 0.012, 0.022, 0.013); tomatoS(B, -0.018, 0.012, 0.038, 0.011); B.pop(); }
    else if (fsh) for (let i = 0; i < 6; i++) { B.at(-0.05 + (i % 3) * 0.05, 0.013, -0.028 + (i > 2 ? 0.056 : 0), 0.3); B.soft(0.036, 0.014, 0.046, 0, 0, 0, i % 2 ? 0x8f9fa8 : 0xc7d0d4, S.carpaint, 0.006); B.pop(); }
    else if (jam) { for (let i = 0; i < 3; i++) { slice(B, -0.045 + i * 0.045, 0.013 + (i % 2) * 0.012, (i - 1) * 0.02, i * 0.6); B.soft(0.07, 0.005, 0.055, -0.045 + i * 0.045, 0.031 + (i % 2) * 0.012, (i - 1) * 0.02, 0xc05a1c, S.carpaint, 0.002); } }
    else for (let i = 0; i < 5; i++) { const a = i * 1.256, r = i < 5 ? 0.058 : 0; B.at(Math.cos(a) * r, 0.013, Math.sin(a) * r, -a); B.soft(0.055, 0.03, 0.036, 0, 0, 0, i % 2 ? 0xc98a42 : 0xb5742e, S.leather, 0.014, 0.006); b0(B, 0.012, 0.004, 0.03, 0.004, 0.032, 0, 0x4a2a18, S.leather); B.pop(); }
  } };
}
export const lookOf = (what) => DISH[what] || readyLook(what);
/** מנה ביד או על השולחן: קבוצה { base, food }, ו-left(k) — כמה נשאר (1..0) */
export function dish(what) {
  const D = lookOf(what), g = new THREE.Group(); g.name = 'home-dish';
  const base = mesh(D.base, 'home-dish-base', 900), food = mesh(D.food, 'home-dish-food', 3500);
  g.add(base, food);
  return { group: g, wide: D.wide || 0.28, top: D.top || 0.06, left(k) { food.visible = k > 0.02; const s = 0.25 + 0.75 * Math.sqrt(Math.max(0, k)); food.scale.set(s, 0.45 + 0.55 * k, s); }, dispose: () => drop(g) };
}

// ---- מצרכים שלמים (על המשטח, במקרר) ----
export const RAW = {
  egg(B, x, y, z) { b0(B, 0.15, 0.03, 0.1, x, y, z, 0x9aa4ab, S.card); for (let i = 0; i < 6; i++) { const px = x - 0.048 + (i % 3) * 0.048, pz = z + (i > 2 ? 0.024 : -0.024); B.lathe(px, y + 0.022, pz, [[0.012, 0], [0.02, 0.013], [0.015, 0.034], [0, 0.044]], 8, i % 2 ? 0xf6ecdc : 0xe2bf98, S.carpaint); } },
  bread: (B, x, y, z) => loaf(B, x, y, z, 0.15, 0.22),
  milk(B, x, y, z) { b0(B, 0.075, 0.17, 0.075, x, y, z, 0xf6f8fa, S.carpaint); b0(B, 0.077, 0.06, 0.077, x, y + 0.045, z, BLUE, S.carpaint); for (const s of [-1, 1]) B.quad([x - 0.0375, y + 0.17, z + s * 0.0375], [x + 0.0375, y + 0.17, z + s * 0.0375], [x + 0.0375, y + 0.21, z], [x - 0.0375, y + 0.21, z], [0, 0.6, s * 0.8], 0xe6eef4, S.carpaint); b0(B, 0.075, 0.02, 0.006, x, y + 0.205, z, 0xe6eef4, S.carpaint); },
  cheese(B, x, y, z) { B.soft(0.14, 0.055, 0.09, x, y, z, 0xf2c23c, S.carpaint, 0.008); for (const [a, b] of [[-0.03, 0.02], [0.03, 0.035], [0.012, 0.012]]) B.ball(0.009, x + a, y + b, z + 0.042, 0xd9a025, S.carpaint, 6, 4); },
  veg(B, x, y, z) { tomato(B, x - 0.06, y, z + 0.02); tomato(B, x + 0.01, y, z + 0.045, 0.031); cuke(B, x + 0.03, y, z - 0.035, 0.3); cuke(B, x - 0.03, y, z - 0.06, -0.15); lettuce(B, x + 0.09, y, z + 0.02, 0.045); },
  fruit(B, x, y, z) { B.ball(0.037, x - 0.05, y + 0.035, z + 0.02, 0xc8312b, S.carpaint, 9, 5); B.ball(0.039, x + 0.03, y + 0.037, z + 0.03, 0xf0962a, S.terrazzo, 9, 5); B.ball(0.035, x - 0.005, y + 0.033, z - 0.045, 0x86b63c, S.carpaint, 9, 5); for (let i = 0; i < 5; i++) { const a = i * 0.32 - 0.5; B.rod([x + 0.09 + Math.sin(a) * 0.05, y + 0.02 + Math.cos(a) * 0.035, z - 0.03], [x + 0.09 + Math.sin(a + 0.32) * 0.05, y + 0.02 + Math.cos(a + 0.32) * 0.035, z - 0.03], 0.015, 0xf0d040, S.carpaint, 7); } },
  pasta(B, x, y, z) { b0(B, 0.1, 0.2, 0.05, x, y, z, 0x2f5fa8, S.card); b0(B, 0.07, 0.09, 0.052, x, y + 0.05, z, 0xf0cf7a, S.card); },
  rice(B, x, y, z) { B.soft(0.12, 0.17, 0.07, x, y, z, 0xf6f2e6, K.fabric, 0.025); b0(B, 0.085, 0.06, 0.074, x, y + 0.055, z, 0x3f8a4a, S.card); },
  chicken(B, x, y, z) { b0(B, 0.2, 0.025, 0.14, x, y, z, 0x2b3640, S.carpaint); for (const s of [-1, 1]) B.soft(0.085, 0.035, 0.11, x + s * 0.045, y + 0.018, z, s < 0 ? 0xf0bda4 : 0xecb094, S.carpaint, 0.016, 0.006); },
  fish(B, x, y, z) { B.at(x, y, z, 0.12); fishBody(B, 0.27, 0x8fa8b4); B.pop(); },
  meal(B, x, y, z) { b0(B, 0.19, 0.055, 0.14, x, y, z, 0xc3c9cc, K.metal); b0(B, 0.195, 0.008, 0.145, x, y + 0.055, z, 0xf4f1ea, S.card); },
};
/** חתוך: ערימה על הקרש, k 0..1 */
export function chopped(B, id) {
  const veg = () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.014 + i * 0.0068; (i % 2 ? cukeS : tomatoS)(B, 0.05 + Math.cos(a) * r * 0.8, 0.024 + (i < 3 ? 0.006 : 0), Math.sin(a) * r, 0.018); } };
  if (id === 'fruit') { B.at(0.05, -0.034, 0, 0); fruitBits(B, 0.055, 0.075); B.pop(); } else if (id === 'sandwich' || id === 'omelet' || id === 'breakfast') { for (let i = 0; i < 4; i++) slice(B, 0.0 + i * 0.036, 0.024 + i * 0.007, 0.01 * (i % 2), 0.15 + 1.45, 0.95); if (id === 'sandwich') for (let i = 0; i < 3; i++) b0(B, 0.06, 0.005, 0.075, -0.09, 0.024 + i * 0.006, 0.02 + i * 0.006, 0xf4c838, S.carpaint, 0.1 * i); } else veg();
}
export function knife(B) { b0(B, 0.012, 0.024, 0.1, 0, 0, 0.06, 0x1c1f21, S.rubber); B.box(0.003, 0.034, 0.16, 0, 0.007, -0.07, 0xdfe4e7, K.metal); }
export function ladle(B) { B.rod([0, 0.02, 0], [0.02, 0.27, 0.03], 0.0065, 0x9a6a3c, K.wood, 7); B.soft(0.05, 0.014, 0.035, 0, 0.012, 0, 0x9a6a3c, K.wood, 0.006); }
export const board = (B) => { b0(B, 0.38, 0.022, 0.25, 0, 0, 0, 0xc79a62, K.wood); b0(B, 0.03, 0.024, 0.09, 0.17, 0, 0, 0x9a6a3c, K.wood); };
/** הכלי שעל האש: pot — סיר גבוה, pan — מחבת. c — אמייל */
export function vessel(B, how, red) {
  const c = red ? 0xb5342a : 0x3f6fb0;
  if (how === 'pan') { B.lathe(0, 0, 0, [[0.095, 0], [0.12, 0.038], [0.115, 0.038], [0.092, 0.008], [0, 0.008]], 18, 0x2b2f32, K.metal); B.lathe(0, 0.036, 0, [[0.121, 0], [0.121, 0.004]], 18, c, S.carpaint); B.at(0, 0.03, 0.115, 0); B.rod([0, 0, 0], [0.02, 0.022, 0.15], 0.0105, 0x1c1f21, S.rubber, 7); B.pop(); return; }
  B.lathe(0, 0, 0, [[0.105, 0], [0.112, 0.014], [0.112, 0.13], [0.117, 0.134], [0.106, 0.134], [0.104, 0.02], [0, 0.02]], 18, c, S.carpaint); for (const s of [-1, 1]) b0(B, 0.04, 0.014, 0.06, s * 0.128, 0.098, 0, 0x23282b, S.rubber);
}
/** מה שמתבשל בפנים. k — 0 התחלה, 1 מוכן (הצבע משתנה) */
export function brew(B, id, k) {
  const h = 0.092, disc = (r, y, c, kk = S.carpaint) => B.lathe(0, y, 0, [[r, 0], [0, 0.004]], 18, c, kk);
  if (id === 'omelet') { B.lathe(0, 0.01, 0, [[0.092, 0], [0.09, 0.008 + 0.006 * k], [0, 0.012 + 0.008 * k]], 16, mix(0xf6da62, 0xe2a024, k * 0.55), S.leather); return; }
  if (id === 'breakfast') { friedEgg(B, -0.036, 0.012, 0.01, 1 + 0.08 * k); friedEgg(B, 0.044, 0.012, -0.022, 1 + 0.08 * k); return; }
  if (id === 'fish') { B.at(0, 0.008, 0, 0.6); fishBody(B, 0.2, mix(0x9fb2bc, 0xb98a4e, k)); B.pop(); lemon(B, 0.05, 0.012, 0.05); tomatoS(B, -0.05, 0.012, 0.045); tomatoS(B, 0.055, 0.012, -0.045); return; }
  if (id === 'pasta') { disc(0.105, h, mix(0xe9dfb8, 0xc23a1c, k)); pasta(B, 0, h + 0.002, 0, 0.078, 11); return; }
  if (id === 'meal') { disc(0.105, h - 0.02, 0xb06a22); for (const s of [-1, 1]) B.soft(0.075, 0.018, 0.1, s * 0.03, h - 0.018 + (s > 0 ? 0.01 : 0), 0, GOLDEN, S.leather, 0.014, 0.004); return; }
  disc(0.105, h, id === 'chicken' ? mix(0xf2ead2, 0xe6bd62, k) : mix(0xe8d8a8, 0xc8812c, k)); // עוף עם אורז, ארוחה משפחתית
  drum(B, 0.02, h - 0.012, -0.03, 0.6, 1.1); drum(B, -0.05, h - 0.012, 0.03, 2.6, 1.1); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; B.ball(0.012, Math.cos(a) * 0.078, h + 0.002, Math.sin(a) * 0.078, i % 2 ? CARROT : 0x86b63c, S.carpaint, 6, 4); }
}
