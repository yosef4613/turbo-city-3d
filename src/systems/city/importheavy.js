// מגרש היבוא, החלק הכבד (r9-import-heavy) — מה שעומד במגרשי האוטובוסים, המסחריות והמשאיות: אספלט, קווים ומספרים, גדרות, שערים ושלטים,
// ביתנים, תאורה, והכלים. נקרא מ-importyard.js ומשתמש בכלים שלו, כדי שהכול ייראה אתר אחד. 0 קריאות ציור: אריחי העיר, גיליון השלטים, ורשת
// הרכבים החונים (env.showCars). הפריסה — shared/importheavy.js. דגם חדש: שורה ב-LOTS ואורך ב-M שם.
import * as THREE from 'three';
import { col } from './geo.js';
import { LAMP_LED } from './lamps.js';
import { CARS } from './street/parked_data.js';
import { SITE, SPINE, LOTS, HLANES, HBLOCKS, GATE_BUS, GATE_VAN, GATE_TRUCK, ROAD_BUS } from '../../shared/importheavy.js';

const WHITE = col('#eceeed'), STRIPE = col('#1f5fb0'), GREY = col('#a9afb3'), FRAME = col('#26292c'), WOOD = col('#a98452'), YEL = col('#f5b700');
const VAN = { cargovan: 1, longvan: 1, citivan: 1, turbo_bus: 1 };
/** הכלי במקום q: הפריט ברשת החונים, ומרחוק (מעבר לטווח הציור שלו) צורה פשוטה באריח, שמוסתרת בתוך הדגם מקרוב */
export function heavyCar(q, list, { env, slab, shade, C, PM, quadOut }) {
  const van = !!VAN[q.type] || q.type === 'workpickup', c = CARS[q.type]; if (!c) return; q.half = c.L / 2;
  list.push({ lot: true, near: q.fr ? 2.2 : q.bk || !q.full ? 5 : 9, cut: !q.full ? 12 : q.fr ? (van ? 29 : 8) : q.bk ? 65 : 117, /* מעבר לדגם הבינוני — הצורה שבאריח, בלי עוד רמה באמצע */ off: !q.full, type: q.type, hex: q.hex, x: q.x, y: q.y, z: q.z, h: q.h, got: (it, set) => { q.item = it; q.set = set; } });
  if (!q.full) return;
  const f = Math.round(Math.sin(q.h)), g = env.geo(q.x, q.z, 'marks'), y = SITE.y, hex = col(q.hex), L = c.L / 2, W = c.W, H = c.H;
  const bx = (u0, u1, w, y0, y1, k, top = true, fr = q.fr, bk = q.bk) => slab(g, P, u0, u1, w, y0, y1, k, top, fr, bk), P = (u, w, h) => [q.x + f * u, y + h, q.z + f * w];
  // בכל הרמות: תחתית כהה עד קרוב לאספלט, וצמיגים קדמיים בצדדים — שהכלי לא ירחף מעל הצל. ומרחוק גם גריל ושני פנסים
  const zf = Math.abs(c.wh[0][2]), rear = -Math.max(...c.wh.map((k) => k[2])), two = (fn) => { fn(-1); fn(1); }, O = [q.x, y + 0.9, q.z];
  // הדופן: מרובע כהה על שני הצדדים (גלגלים, חלון הנהג)
  const pane = (u0, u1, y0, y1, w, k, u2 = u0, u3 = u1) => two((s) => quadOut(g, P(u0, s * w, y0), P(u1, s * w, y0), P(u3, s * w, y1), P(u2, s * w, y1), k, O));
  // קו המתאר של הדגם (parked_data.js): מכסה, שמשה אלכסונית, גג וגב — קטן מהדגם מכל צד, ולכן מוסתר בתוכו כשהוא מוצג
  const outline = (end = -L + 0.22, truck = false) => {
    const T = c.sec.map((k) => [-k[0], k[4]]).filter((k) => k[0] > end - 0.05), keep = new Set([0, T.length - 1]), dp = (a, b) => { let m = -1, d = 0.1; for (let i = a + 1; i < b; i++) { const e = Math.abs(T[i][1] - T[a][1] - ((T[b][1] - T[a][1]) * (T[i][0] - T[a][0])) / (T[b][0] - T[a][0])); if (e > d) { d = e; m = i; } } if (m > 0) { keep.add(m); dp(a, m); dp(m, b); } }; let hood = 0; if (!truck) for (let i = 1; i < T.length && T[i][0] > 0; i++) if (T[i][1] < H * 0.64) hood = i; if (hood) { keep.add(hood); dp(0, hood); dp(hood, T.length - 1); } else dp(0, T.length - 1); // סוף מכסה המנוע נשמר תמיד: משם מתחילה השמשה
    const K = [...keep].sort((a, b) => a - b).map((i) => T[i]), y0 = 0.34, yt = Math.max(...T.map((k) => k[1])), I = (u, h) => Math.max(end, Math.min(L - 0.2, h > yt * 0.6 ? u - 0.16 : u)), wAt = (h) => W * 0.5 - 0.16 - Math.max(0, (h / yt - 0.5) / 0.5) * (truck ? 0.12 : W * 0.12), dn = (h) => h - (h > yt * 0.6 ? 0.16 : 0.06), belt = yt * 0.56; let ws = null;
    for (let i = 0; i + 1 < K.length; i++) { const a = K[i], b = K[i + 1], ua = I(a[0], a[1]), ub = I(b[0], b[1]), ya = dn(a[1]), yb = dn(b[1]), wa = wAt(ya), wb = wAt(yb); if (ua - ub < 0.02) continue; const steep = (hood ? K[i][0] <= T[hood][0] : true) && (!ws || (truck && ws[1] === ua && ws[3] - ws[2] < 0.7)) && yb - ya > 0.22 && yb > yt * 0.6 && ya > yt * 0.34; if (steep) ws = ws ? [ws[0], ub, ws[2], yb] : [ua, ub, ya, yb];
      quadOut(g, P(ua, -wa, ya), P(ua, wa, ya), P(ub, wb, yb), P(ub, -wb, yb), steep ? C.black : hex, O); two((s) => quadOut(g, P(ua, s * (W / 2 - 0.16), y0), P(ub, s * (W / 2 - 0.16), y0), P(ub, s * wb, yb), P(ua, s * wa, ya), hex, O)); }
    const yf = K[0][1] - 0.06, yr = dn(K[K.length - 1][1]), uf = L - 0.2, ur = end, w = W / 2 - 0.16; face(uf, -w, w, y0, yf, hex); quadOut(g, P(ur, -w, y0), P(ur, w, y0), P(ur, wAt(yr), yr), P(ur, -wAt(yr), yr), hex, O);
    if (ws) pane(ws[0] - (truck ? 0.25 : 0.1), Math.max(end + 0.15, ws[1] - 0.75), belt, yt * 0.8, W / 2 - 0.145, C.black, Math.min(ws[0] - 0.25, ws[1] - 0.05)); // חלון הנהג
    face(uf + 0.01, -w, w, 0.3, 0.52, C.under); face(uf + 0.012, -0.42, 0.42, 0.56, Math.min(0.86, yf - 0.03), C.black); two((s) => face(uf + 0.012, s * 0.5, s * (w - 0.04), Math.min(0.66, yf - 0.2), Math.min(0.86, yf - 0.02), C.lens));
    for (const u of [zf, rear]) pane(u - c.r, u + c.r, 0.02, c.r * 1.9, W / 2 - 0.12, C.tyre); // ובמשאית — גם הגלגלים האחוריים, שמעבר לקבינה
  };
  if (q.fr) { bx(-L + 0.5, L - 0.42, W * 0.6, 0.1, 0.52, C.under, false); for (const s of [-1, 1]) g.box(q.x + f * zf, y + 0.01, q.z + s * (W / 2 - 0.2), c.r * 1.5, 0.22, c.r * 1.7, 0, C.tyre, PM, { noTop: true }); }
  const face = (u, w0, w1, y0, y1, k) => quadOut(g, P(u, w0, y0), P(u, w1, y0), P(u, w1, y1), P(u, w0, y1), k, [q.x, y, q.z]), front = (u, y0, y1, gw) => { face(u, -gw, gw, y0, y1, C.black); for (const s of [-1, 1]) face(u, s * (gw + 0.08), s * (W / 2 - 0.26), y0 + 0.02, Math.min(y1, y0 + 0.24), C.lens); };
  // תא משופע: a0/a1 — הקצוות למטה, b0/b1 — למעלה
  const cab = (a0, a1, b0, b1, y0, y1, w0, w1, side) => { const lo = [P(a0, -w0, y0), P(a0, w0, y0), P(a1, w0, y0), P(a1, -w0, y0)], up = [P(b0, -w1, y1), P(b0, w1, y1), P(b1, w1, y1), P(b1, -w1, y1)], mid = P((a0 + a1) / 2, 0, y0); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quadOut(g, lo[k], lo[n], up[n], up[k], k === 0 ? C.black : side, mid); } quadOut(g, up[0], up[1], up[2], up[3], hex, mid); };
  // מהחתכים של הדגם (parked_data.js): מדבקת ברקוד על השמשה, או ניילון על המכסה
  { const T = c.sec, n = q.lane * 5 + q.ord * 3, zAt = (h) => { for (let i = 0; i + 1 < T.length && T[i][0] < 0; i++) if (T[i][4] <= h && T[i + 1][4] > h) return T[i][0] + ((T[i + 1][0] - T[i][0]) * (h - T[i][4])) / (T[i + 1][4] - T[i][4]); return null; };
    if (n % 4 === 1) { const h0 = H * 0.7, h1 = h0 + 0.24, za = zAt(h0), zb = zAt(h1); if (za != null && zb != null) { const s0 = q.ord % 2 ? 1 : -1, Q = (w0, w1, a, b, o, k) => { const u = (t) => -(za + (zb - za) * t) + o, y2 = (t) => h0 + (h1 - h0) * t + o * 0.6; quadOut(g, P(u(a), s0 * w0, y2(a)), P(u(a), s0 * w1, y2(a)), P(u(b), s0 * w1, y2(b)), P(u(b), s0 * w0, y2(b)), k, [q.x, y, q.z]); }; Q(0.32, 0.66, 0, 1, 0.045, C.white); for (const w of [0.38, 0.46, 0.51, 0.58]) Q(w, w + 0.03, 0.35, 0.9, 0.055, C.black); } }
    else if (van && n % 7 < 2) shade(g, P, c, q); }
  if (/bus$/.test(q.type) && c.L > 9) { bx(-L + 0.25, L - 0.25, W - 0.3, 0.4, 1.08, hex, false); bx(-L + 0.3, L - 0.3, W - 0.28, 1.08, H - 0.3, C.black, false); bx(-L + 0.25, L - 0.4, W - 0.34, H - 0.3, H - 0.17, q.type === 'bus' ? WHITE : YEL); front(L - 0.238, 0.5, 0.86, 0.5); face(L - 0.236, -W / 2 + 0.2, W / 2 - 0.2, 0.36, 0.46, C.under); two((s) => quadOut(g, P(-L + 0.3, s * (W / 2 - 0.135), 0.9), P(L - 0.3, s * (W / 2 - 0.135), 0.9), P(L - 0.3, s * (W / 2 - 0.135), 1.06), P(-L + 0.3, s * (W / 2 - 0.135), 1.06), q.hex === '#F1F1EE' ? STRIPE : WHITE, O)); for (const u of [zf, rear]) pane(u - c.r, u + c.r, 0.02, c.r * 1.9, W / 2 - 0.125, C.tyre); return; }
  if (van) { outline(); return; }
  const semi = q.type === 'semi', win = c.sec.filter((k) => k[3] - k[2] > 0.14 && k[4] > H * 0.6), back = win.length ? -win[win.length - 1][0] : L - 1.75, lc = Math.max(1.4, Math.min(3, L - back + (semi ? 1 : 0.1))), hc = Math.min(H * 0.84, 2.6), zc = L - lc - 0.1; // הקבינה: גוף, פס שמשות וגג
  outline(zc, true);
  if (q.type === 'truck') bx(-L + 0.1, zc - 0.35, W - 0.12, 1.02, H - 0.08, WHITE, true, true);
  else if (q.type === 'tanker') { bx(-L + 0.4, zc - 0.5, 1.5, 0.9, 2.78, WHITE, true, true, true); bx(-L + 0.4, zc - 0.5, 2.1, 1.25, 2.4, WHITE, true, true, true); }
  else { bx(-L + 0.12, zc, 0.85, 0.62, 0.94, FRAME); if (q.type === 'lighttruck') bx(-L + 0.1, zc - 0.3, W - 0.1, 1.0, 1.1, WOOD); else if (q.type === 'tow') bx(-L + 0.2, zc - 0.3, W - 0.2, 0.9, 1.06, GREY); else for (const u of semi ? [-L + 1.2] : [-L + 0.4, -L * 0.4, zc - 0.6]) bx(u - 0.12, u + 0.12, 2.3, 0.86, 1.0, FRAME); }
}

export function buildImportHeavy({ env, board, rect, arrow, top, flat, lift, M, mark, digits, fence, solid, cell, plate, rtl, C, PM, LAMP, CONC, ASPH, GLS, asph }) {
  const S = SITE, Y = S.y, my = Y + M, line = (a, b, c, d, k) => mark(a, b, c, d, k || C.white, my);

  // ---------- הקרקע: אותן משבצות אספלט, ושפת בטון ----------
  for (let x = S.x0; x < S.x1 - 0.1; x += 12) for (let z = S.z0, i = 0; z < S.z1 - 0.1; z += 14, i++) { const b = Math.min(S.x1, x + 12), e = Math.min(S.z1, z + 14); rect(env.geo((x + b) / 2, (z + e) / 2, 'ground'), x, b, z, e, Y, asph[(i * 2 + Math.round(x / 12)) % 3], ASPH); }
  lift([[S.x0, S.z0], [S.x1, S.z0], [S.x1, S.z1], [S.x0, S.z1]], 0.07 + M);
  for (const [a, b, c, d] of [[S.x0 - 0.3, S.x1, S.z0 - 0.3, S.z0], [S.x0 - 0.3, S.x0, S.z0, S.z1 + 0.3], [S.x0, GATE_TRUCK.x - GATE_TRUCK.hw, S.z1, S.z1 + 0.3], [GATE_TRUCK.x + GATE_TRUCK.hw, S.x1, S.z1, S.z1 + 0.3], [S.x1, S.x1 + 0.3, S.z0 - 0.3, GATE_BUS.z - GATE_BUS.hw], [S.x1, S.x1 + 0.3, GATE_BUS.z + GATE_BUS.hw, 2855.7]]) env.geo((a + b) / 2, (c + d) / 2, 'walls').box((a + b) / 2, Y - 0.6, (c + d) / 2, b - a, d - c, 0.62, 0, C.conc, CONC);
  // הדרך משער האוטובוסים אל כביש הגישה
  { const R = ROAD_BUS, xs = []; for (let x = R.x0; x < R.x1; x += 2.9) xs.push(x); xs.push(R.x1); const zm = (R.z0 + R.z1) / 2, yy = xs.map((x, i) => (i === 0 ? Y : Math.max(...[R.z0, zm, R.z1].map((z) => top(x, z))) + (i === xs.length - 1 ? 0.004 : M)));
    for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1], f = (x) => (Math.abs(x - a) < 1e-6 ? yy[i] : yy[i + 1]); flat(env.geo((a + b) / 2, zm, 'ground'), [[a, R.z0], [b, R.z0], [b, R.z1], [a, R.z1]], f, asph[i % 3], ASPH);
      for (const [p, q] of [[R.z0 + 0.12, R.z0 + 0.26], [R.z1 - 0.26, R.z1 - 0.12]].concat(i % 2 ? [[zm - 0.07, zm + 0.07]] : [])) flat(env.geo((a + b) / 2, zm, 'marks'), [[a, p], [b, p], [b, q], [a, q]], (x) => f(x) + M, C.white); }
    lift([[R.x0, R.z0], [R.x1, R.z0], [R.x1, R.z1], [R.x0, R.z1]], 0.07 + M); }

  // ---------- הקווים: שורה לשורה, מספרים, אות הגוש, והשדרה ----------
  for (const q of HLANES) { line(q.x0, q.x1, q.z - q.step / 2 - 0.045, q.z - q.step / 2 + 0.045); if (q.lane === 0 || q.lane % 5 === 4) digits(q.lane + 1, q.x0 < SPINE.x ? q.x1 + 0.75 : q.x0 - 0.75, q.z, 1.1, my); }
  for (const b of HBLOCKS) { line(b.x0, b.x1, b.z1 - 0.045, b.z1 + 0.045); const e = b.west ? b.x1 + 0.35 : b.x0 - 0.35, z = b.z0 - 0.9, g = env.geo(e, z, 'walls');
    const t = cell(192, 192, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(10, 10, W - 20, H - 20); rtl(c, b.id, W / 2, H / 2 + 8, 150, '#ffffff', 900, W - 40); }, 192);
    g.cyl(e, Y - 0.05, z, 0.07, 0.07, 3.1, 6, C.steel, PM, { noTop: true }); g.box(e, Y + 3.0, z, 1.2, 0.08, 1.2, 0, C.navy, PM, { bottom: true }); plate(t, 1.1, 1.1, e, Y + 3.6, z - 0.05, Math.PI); plate(t, 1.1, 1.1, e, Y + 3.6, z + 0.05, 0); solid(e - 0.1, e + 0.1, z - 0.1, z + 0.1, 3, 'sign-' + b.id); }
  for (const x of [SPINE.x0 + 1.65, SPINE.x1 - 1.65]) line(x - 0.07, x + 0.07, S.z0 + 6, S.z1 - 1);
  for (let z = S.z0 + 8; z < S.z1 - 4; z += 8) line(SPINE.x - 0.08, SPINE.x + 0.08, z, z + 3.6, C.yellow);
  for (const z of [2836, 2888, 2908, 2960, 2990]) { arrow(SPINE.x - 2.7, z, 1, 'z', my); arrow(SPINE.x + 2.7, z + 12, -1, 'z', my); }

  // ---------- הגדרות: מסביב, ובין מגרש למגרש ----------
  const xw = S.x0 + 0.15, xe = S.x1 + 0.15, zn = S.z0 + 0.15, zs = S.z1 - 0.15;
  fence(xw, zn, xe, zn, 'hfence-n'); fence(xw, zn, xw, zs, 'hfence-w'); fence(xw, zs, GATE_TRUCK.x - GATE_TRUCK.hw, zs, 'hfence-s1'); fence(GATE_TRUCK.x + GATE_TRUCK.hw, zs, xe, zs, 'hfence-s2');
  fence(xe, zn, xe, GATE_BUS.z - GATE_BUS.hw, 'hfence-e1'); fence(xe, GATE_BUS.z + GATE_BUS.hw, xe, 2856, 'hfence-e2');
  for (const L of LOTS.slice(0, 2)) { fence(xw, L.z1, SPINE.x0 - 0.1, L.z1, 'hfence-' + L.id + 'w'); fence(SPINE.x1 + 0.1, L.z1, xe, L.z1, 'hfence-' + L.id + 'e'); }

  // ---------- השערים: קורה מעל הדרך, והשם של המגרש שנכנסים אליו ----------
  const names = new Map(LOTS.map((L) => [L.id, cell(1024, 176, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); c.fillStyle = L.hue; c.fillRect(W - 40, 0, 40, H); c.fillStyle = '#f0b818'; c.fillRect(0, H - 14, W, 14); rtl(c, L.name, W / 2 - 16, H / 2 - 2, 122, '#ffffff', 900, W - 110); }, 1024)]));
  // along — הקורה לאורך x (שער צפון–דרום) או z. a — מה שרואה מי שנוסע דרומה/מערבה, b — מי שנוסע צפונה/מזרחה
  const gantry = (x, z, hw, alongX, a, b, w = 8.6) => { const g = env.geo(x, z, 'walls'), h = w * 0.172, y0 = 5.1;
    for (const e of [-1, 1]) { const px = alongX ? x + e * hw : x, pz = alongX ? z : z + e * hw; g.box(px, Y - 0.2, pz, 0.42, 0.42, y0 + 0.5, 0, C.navy, PM); g.box(px, Y, pz, 0.6, 0.6, 0.9, 0, C.yellow, PM); solid(px - 0.3, px + 0.3, pz - 0.3, pz + 0.3, 6, 'hpost' + Math.round(px + pz)); }
    g.box(x, Y + y0, z, alongX ? hw * 2 : 0.3, alongX ? 0.3 : hw * 2, 0.3, 0, C.navy, PM, { bottom: true }); g.box(x, Y + y0 + 0.3, z, alongX ? w + 0.2 : 0.26, alongX ? 0.26 : w + 0.2, h + 0.1, 0, C.navy, PM);
    for (const e of [-0.3, 0.3]) g.box(x + (alongX ? e * w : 0), Y + y0 - 0.08, z + (alongX ? 0 : e * w), 1.3, 0.24, 0.08, 0, C.cool, LAMP, { bottom: true });
    const yy = Y + y0 + 0.35 + h / 2; if (alongX) { plate(names.get(a), w, h, x, yy, z - 0.16, Math.PI); plate(names.get(b), w, h, x, yy, z + 0.16, 0); } else { plate(names.get(a), w, h, x + 0.16, yy, z, Math.PI / 2); plate(names.get(b), w, h, x - 0.16, yy, z, -Math.PI / 2); } };
  const main = cell(1024, 176, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); c.fillStyle = '#f0b818'; c.fillRect(0, H - 14, W, 14); rtl(c, 'מגרש היבוא', W / 2, H / 2 - 2, 122, '#ffffff', 900, W - 60); }, 1024); names.set('main', main);
  gantry(SPINE.x, LOTS[0].z1, 7, true, 'vans', 'buses'); gantry(SPINE.x, LOTS[1].z1, 7, true, 'trucks', 'vans'); gantry(GATE_TRUCK.x, zs, GATE_TRUCK.hw + 0.4, true, 'main', 'trucks');
  gantry(xe, GATE_BUS.z, GATE_BUS.hw + 0.3, false, 'buses', 'main', 7.6); gantry(xe, GATE_VAN.z, GATE_VAN.hw + 0.25, false, 'vans', 'main', 5);
  // שם המגרש צבוע על האספלט, למי שנכנס מצפון
  for (const [L, z] of [[LOTS[0], S.z0 + 5.2], [LOTS[1], LOTS[0].z1 + 5], [LOTS[2], LOTS[1].z1 + 5]]) { const t = cell(640, 160, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); c.strokeStyle = '#e9ecea'; c.lineWidth = 6; c.strokeRect(7, 7, W - 14, H - 14); rtl(c, L.name.replace('יבוא ', ''), W / 2, H / 2 + 6, 124, '#e9ecea', 900, W - 30); }, 512); if (board && t) { const p = new THREE.PlaneGeometry(7.4, 1.85); p.rotateX(-Math.PI / 2); p.rotateY(Math.PI); board.add(t, p, SPINE.x, my + 0.004, z, 0, [0.02, 0.2]); } }
  // השלט הגדול אל רחוב הרציף
  { const x = S.x0 - 0.35, z = 2905, g = env.geo(x, z, 'walls'), t = cell(1024, 256, (c, W, H) => { c.fillStyle = '#173f6b'; c.fillRect(0, 0, W, H); c.fillStyle = '#f0b818'; c.fillRect(0, H - 14, W, 14); rtl(c, 'מגרש היבוא', W / 2, 78, 118, '#ffffff', 900, W - 50); rtl(c, 'מסחריות · משאיות · אוטובוסים', W / 2, 182, 70, '#ffd24a', 700, W - 50); }, 1024);
    for (const e of [-3.8, 3.8]) { g.box(x, Y - 0.3, z + e, 0.24, 0.24, 4.95, 0, C.navy, PM); solid(x - 0.15, x + 0.15, z + e - 0.15, z + e + 0.15, 4, 'hboard' + e); } g.box(x, Y + 4.6, z, 0.16, 10.2, 2.7, 0, C.navy, PM, { bottom: true }); plate(t, 10, 2.5, x - 0.1, Y + 5.95, z, -Math.PI / 2); plate(t, 10, 2.5, x + 0.1, Y + 5.95, z, Math.PI / 2);
    for (const e of [-3, 0, 3]) g.box(x - 0.5, Y + 7.36, z + e, 0.5, 0.9, 0.09, 0, C.cool, LAMP, { bottom: true, topCol: C.dark, topPar: PM }); }

  // ---------- ביתן קטן לכל מגרש ----------
  for (const [x, z, id] of [[1355, 2865.9, 'buses'], [1355, 2939.4, 'vans'], [1355.6, 2981.1, 'trucks']]) { const g = env.geo(x, z, 'walls'), w = 3, d = 2.2;
    g.box(x, Y - 0.1, z, w + 0.4, d + 0.4, 0.24, 0, C.concD, CONC); g.box(x, Y + 0.14, z, w, d, 1.0, 0, C.white, PM, { noTop: true }); g.box(x, Y + 0.95, z, w + 0.05, d + 0.05, 0.16, 0, C.blue, PM); g.box(x, Y + 1.14, z, w - 0.1, d - 0.1, 1.1, 0, C.glass, GLS, { noTop: true });
    for (const e of [-1, 1]) for (const f of [-1, 1]) g.box(x + e * (w / 2 - 0.08), Y + 1.1, z + f * (d / 2 - 0.08), 0.16, 0.16, 1.2, 0, C.white, PM); g.box(x, Y + 2.24, z, w + 0.8, d + 0.7, 0.2, 0, C.navy, PM, { bottom: true, topCol: C.off }); g.box(x + 0.6, Y + 2.44, z, 0.8, 0.6, 0.44, 0, C.off, PM);
    solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 2.5, 'hbooth-' + id); plate(names.get(id), 2.6, 0.45, x - w / 2 - 0.42, Y + 2.7, z, -Math.PI / 2); g.box(x - w / 2 - 0.36, Y + 2.44, z, 0.08, 2.7, 0.52, 0, C.navy, PM); if (env.spots) env.spots.push([x - 2, z, 9, 0xfff2d6, 0.8, LAMP_LED, 2.6]); }

  // ---------- עמודי תאורה: אותו עמוד כמו במגרש הרכבים, על קווי הגדר ----------
  for (const [x, z] of [[1325, 2817.2], [1361, 2817.2], [1325, 2868.6], [1361.5, 2868.6], [1325, 2941.4], [1361.5, 2941.4], [1366, 2981], [1325, 3019.6], [1361.5, 3019.4]]) {
    const g = env.geo(x, z, 'walls'), h = 18; g.cyl(x, Y - 0.1, z, 0.42, 0.36, 0.8, 8, C.yellow, PM); g.cyl(x, Y + 0.6, z, 0.2, 0.1, h - 0.6, 6, C.off, PM, { noTop: true }); g.box(x, Y + h - 0.1, z, 2.6, 0.16, 0.16, 0, C.steel, PM, { bottom: true });
    for (const e of [-1.1, -0.4, 0.4, 1.1]) g.box(x + e, Y + h - 0.42, z, 0.5, 0.34, 0.3, 0, C.cool, LAMP, { bottom: true, topCol: C.dark, topPar: PM }); solid(x - 0.42, x + 0.42, z - 0.42, z + 0.42, 3, 'hmast' + Math.round(x + z)); if (env.spots) env.spots.push([x, z, 34, 0xf4f8ff, 0.8, 0, h]);
  }

  // ---------- קירות: אחד לכל רצף של שורות מלאות; בשורות שמתמלאות — קיר לכל כלי ----------
  for (const b of HBLOCKS) { const Q = HLANES.filter((q) => q.lot === b.lot && q.block === b.id); for (let i = 0, j; i < Q.length; i = j) { j = i + 1; const A = Q[i]; if (!A.full) continue; const len = (q) => q.types.map((t) => CARS[t].L).join(), w = (q) => Math.max(...q.types.map((t) => CARS[t].W)); while (j < Q.length && Q[j].full && len(Q[j]) === len(A) && Q[j].z - Q[j - 1].z < 3.3) j++;
    const n = A.types.length > 1 ? 1 : Math.floor((b.x1 - b.x0) / CARS[A.types[0]].L + 0.001), d = A.types.length > 1 ? A.types.reduce((s, t) => s + CARS[t].L, 0.5) : n * CARS[A.types[0]].L + (n - 1) * 0.42, D = Math.min(d, b.x1 - b.x0), H = Math.max(...A.types.map((t) => CARS[t].H)); solid(b.west ? b.x1 - D : b.x0, b.west ? b.x1 : b.x0 + D, A.z - w(A) / 2, Q[j - 1].z + w(A) / 2, H, 'hcars' + b.id + i); } }
  // השלטים שמכוונים ממגרש הרכבים: בשער הצפוני, ליד המעבר, ובשער שאל הרציף
  const dir = cell(640, 300, (c, W, H) => { c.fillStyle = '#1f6fb0'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(9, 9, W - 18, H - 18); LOTS.map((L) => L.name).forEach((s, i) => { rtl(c, s, W / 2 - 40, 58 + i * 92, 74, '#ffffff', 900, W - 190); c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(W - 34, 58 + i * 92); c.lineTo(W - 92, 28 + i * 92); c.lineTo(W - 92, 88 + i * 92); c.fill(); }); }, 512); // למי שבא מצפון: המגרשים מימין (מערב)
  for (const [x, z, y] of [[1387.4, 2839.6, 0], [1398.2, 2858.4, 0]]) { const g = env.geo(x, z, 'walls'), yy = top(x, z) + y; for (const e of [-1.2, 1.2]) g.box(x + e, yy - 0.2, z, 0.1, 0.1, 2.9, 0, C.steel, PM); g.box(x, yy + 1.35, z, 2.9, 0.08, 1.4, 0, C.navy, PM, { bottom: true }); plate(dir, 2.8, 1.31, x, yy + 2.05, z - 0.06, Math.PI); solid(x - 1.3, x + 1.3, z - 0.1, z + 0.1, 2.8, 'hdir' + Math.round(z)); }
}
