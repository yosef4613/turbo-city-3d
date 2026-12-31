// מגה־מוטורס — המתחרה של טורבו: אולם תצוגה לבן ומבריק עם שלוש במות מסתובבות, המוסך הענק מאחוריו, והמשרד של גדעון
// בקומה שנייה, מאחורי זכוכית, מעל קצה האולם (לבן, אפור קר ואדום; שקט מדי). docs/v2/inside_towers.md, סעיף 1.
// הרכבים: הגאומטריה האמיתית של רכבי המשחק (vehicles/mesh_car.js), צבועה לחומר של ערכת החדרים עם "אור סטודיו" אפוי — carInto.
// משימה 9: העוגנים ב-anchors. אחרי משימה 25 גדעון לא כאן והשולחן מפונה. במוסך: מכולה עם נשר ועוגן מתחת לצבע (רמז למשימה 16).
import { m } from './kit_mat.js';
import { buildCar, buildWheel, surf } from '../../vehicles/mesh_car.js';
import { mkInfo } from '../../vehicles/specs.js';
import { lookOf } from '../../vehicles/geo.js';

const PI = Math.PI, H2 = PI / 2, UP = 5.6; // UP — רצפת הקומה השנייה
const RED = '#C8312B', WHITE = '#f3f5f6', FONT = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
const lin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const M = {
  white: m('flat', WHITE, { gloss: 0.6 }), red: m('flat', RED, { gloss: 0.6 }), dark: m('flat', '#23282e', { gloss: 0.4 }), steel: m('metal', '#c9d0d6', { gloss: 0.8 }), chrome: m('metal', '#eef2f5', { gloss: 1 }),
  grey: m('flat', '#aab3bb', { gloss: 0.3 }), led: m('flat', '#ffffff', { glow: 1 }), redLed: m('flat', '#f01a1a', { glow: 1 }), glass: m('flat', '#b9d4de', { gloss: 1 }),
  ledger: m('veneer', '#2b2523', { gloss: 0.5 }), hazard: m('hazard', '#ffffff'), rubber: m('flat', '#1b1d20', { gloss: 0.15 }),
};

// ---------- רכב אמיתי ----------
// אור סטודיו אפוי: הצבע מתבהר כלפי מעלה, ועל הכתפיים, מכסה המנוע והגג יש פס החזרה לבן — כמו רכב תחת פנסי תצוגה.
const spec = (ny) => 0.012 + 0.2 * sm(0.3, 0.56, ny) * (1 - 0.9 * sm(0.62, 0.86, ny)) + 0.02 * sm(0.9, 1, ny);
const diff = (ny) => 0.66 + 0.5 * Math.max(0, ny) - 0.3 * Math.max(0, -ny);
const S8 = (v) => Math.min(255, Math.max(0, Math.sqrt(v) * 255));
/** בונה רכב לתוך g (RoomGeo) במקום הנוכחי של העט; החרטום אל ‎-z. o: {color, y, lod (0 מלא, 1 קל, 2 גוף קל עם פנסים ופרטים מלאים), cabin, wheels (רמת הגלגל), dust}. מחזיר את רשומת הצבע ל-repaint */
function carInto(g, type, o = {}) {
  const info = mkInfo(type), lod = o.lod || 0, G = lod === 2 ? { ...buildCar(info, 0), shell: buildCar(info, 1).shell, glass: buildCar(info, 1).glass } : buildCar(info, lod), y0 = o.y || 0, sc = o.scale || 1, paint = lin(o.color || RED), rec = { i: [], d: [], s: [], a: [] };
  const mt = { layer: 0, tile: 1, r: 0, g: 0, b: 0, gloss: 0, glow: 0, kind: 0 };
  const set = (r, gg, b, gloss, glow) => { mt.r = S8(r); mt.g = S8(gg); mt.b = S8(b); mt.gloss = Math.round(gloss * 255); mt.glow = Math.round(glow * 255); };
  const each = (geo, skip, col, tf) => {
    if (!geo) return; const P = geo.attributes.position, N = geo.attributes.normal, ix = geo.index, n = ix ? ix.count : P.count;
    for (let t = 0; t < n; t += 3) {
      const a = ix ? ix.getX(t) : t; if (skip && skip(a)) continue; const q = [];
      for (let k = 0; k < 3; k++) { const i = ix ? ix.getX(t + k) : t + k; let x = P.getX(i), z = P.getZ(i), nx = N.getX(i), nz = N.getZ(i); const ny = N.getY(i); let y = P.getY(i); if (tf) { if (tf.left) { x = -x; z = -z; nx = -nx; nz = -nz; } x += tf.x; y += tf.y; z += tf.z; } const ao = col(i, ny); q.push(g.v(x * sc, y * sc + y0, z * sc, nx, ny, nz, 0, 0, mt, ao, 1)); if (mt.rec) { rec.i.push(q[k]); rec.d.push(mt.rec[0]); rec.s.push(mt.rec[1]); mt.rec = null; } }
      g.tri(q[0], q[1], q[2]);
    }
  };
  const sh = G.shell.attributes, pa = sh.aPaint, ao = sh.aAO, dr = sh.aDoor;
  each(G.shell, (i) => dr.getX(i) === 3, (i, ny) => {
    const s = spec(ny), d = diff(ny) * (0.7 + 0.3 * sm(0.22, 0.95, sh.position.getY(i))), on = pa.getW(i) > 0.5, c = on ? paint : [pa.getX(i), pa.getY(i), pa.getZ(i)];
    set(c[0] * d + s, c[1] * d + s, c[2] * d + s * 1.03, 0.75, 0); if (on) mt.rec = [d, s]; return Math.min(1, 0.25 + 0.75 * ao.getX(i));
  });
  each(G.glass, (i) => G.glass.attributes.aTint.getX(i) < 0.5, (i, ny) => { const s = 0.03 + 0.34 * sm(0.1, 0.62, ny) * (1 - 0.45 * sm(0.75, 1, ny)); set(0.012 + s * 0.62, 0.018 + s * 0.78, 0.024 + s * 0.9, 1, 0); return 1; });
  if (G.detail.attributes.position.count) { const c = G.detail.attributes.color, r = G.detail.attributes.aMR, gr = G.detail.attributes.aGrp, q = G.detail.attributes.position, zb = (info.ds.feat || []).includes('diffuser') ? info.len / 2 - 0.55 : 99; each(G.detail, (i) => (!o.cabin && gr.getX(i) % 100 > 0.5) || (q.getZ(i) > zb && q.getY(i) < 0.32 && q.getY(i + 1) < 0.32 && q.getY(i + 2) < 0.32), /* בלי לוח המפזר האחורי: על במה לבנה הוא נראה כמו צל שבור */ (i, ny) => { const me = r.getX(i), k = me > 0.5 ? 0.3 + 0.75 * sm(-0.3, 0.8, ny) : diff(ny), s = me > 0.5 ? 0.1 * sm(0.2, 0.7, ny) : 0; set(c.getX(i) * k + s, c.getY(i) * k + s, c.getZ(i) * k + s, 1 - r.getY(i), 0); return 1; }); }
  { const c = G.lights.attributes.color, gr = G.lights.attributes.aGrp; each(G.lights, null, (i, ny) => { const k = gr.getX(i) % 100; if (k > 7.5) { set(0.78, 0.8, 0.82, 0.3, 0.05); } else if (k < 0.5) set(0.72, 0.8, 0.86, 1, 0.35); else { const d = 0.8 + 0.3 * ny; set(c.getX(i) * d + 0.02, c.getY(i) * d + 0.02, c.getZ(i) * d + 0.02, 0.9, k < 1.5 ? 0.3 : 0.05); } return 1; }); }
  const W = buildWheel(info.r, info.tw, info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy'), o.wheels ?? 1, info), wc = W.attributes.color, wr = W.attributes.aMR;
  for (const w of G.wheels) each(W, null, (i, ny) => { const me = wr.getX(i), k = me > 0.4 ? 0.62 + 0.4 * ny : 0.8 + 0.2 * ny; set(wc.getX(i) * k + (me > 0.4 ? 0.05 : 0.004), wc.getY(i) * k + (me > 0.4 ? 0.05 : 0.004), wc.getZ(i) * k + (me > 0.4 ? 0.055 : 0.005), me > 0.4 ? 0.9 : 0.05, 0); return 1; }, w);
  // קווי הדלתות, מכסה המנוע ותא המטען (במשחק הם בשיידר; כאן — פסים דקים על פני הגוף)
  const lk = lookOf(info.id), sf = surf(G.S), L = info.len / 2, ln = m('flat', '#0b0c0e'), w = 0.0045;
  if (lk && sc === 1) {
    for (const [z0, ya, z1, yb] of lk.gapsSide) for (const sx of [-1, 1]) { const dz = z1 - z0, dy = yb - ya, l = Math.hypot(dz, dy) || 1, uz = (-dy / l) * w, uy = (dz / l) * w, n = Math.max(1, Math.round(l / 0.12)); const pt = (t, s) => { const z = z0 + dz * t + uz * s, y = ya + dy * t + uy * s; return [sx * (sf.sideX(z + L, y) + 0.009), y + y0, z]; }; for (let k = 0; k < n; k++) { const a = pt(k / n, -1), b = pt((k + 1) / n, -1), c = pt((k + 1) / n, 1), d = pt(k / n, 1); if (Math.min(a[0] * sx, b[0] * sx, c[0] * sx, d[0] * sx) < 0.3) continue; both(g, a, b, c, d, [sx, 0, 0], ln); } }
    for (const [x0, z0, x1, z1] of lk.gapsTop) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, ux = (-dz / l) * w, uz = (dx / l) * w, n = Math.max(1, Math.round(l / 0.14)); const pt = (t, s) => { const x = x0 + dx * t + ux * s, z = z0 + dz * t + uz * s; return [x, sf.topY(z + L, Math.abs(x)) + 0.01 + y0, z]; }; for (let k = 0; k < n; k++) both(g, pt(k / n, -1), pt((k + 1) / n, -1), pt((k + 1) / n, 1), pt(k / n, 1), [0, 1, 0], ln); }
  }
  return { rec, info, seat: lk && lk.seat, L: info.len, W: info.w };
}
const UV0 = [[0, 0], [1, 0], [1, 1], [0, 1]];
function both(g, a, b, c, d, n, mt) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], q = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]; if (q > 0) g.quad(a, b, c, d, n, mt, UV0); else g.quad(d, c, b, a, n, mt, UV0); }
/** צביעה מחדש של רכב נייד: rgb ליניארי */
function repaint(me, rec, c) { const A = me.geometry.attributes.aTint, t = A.array; for (let k = 0; k < rec.i.length; k++) { const i = rec.i[k] * 4, d = rec.d[k], s = rec.s[k]; t[i] = S8(c[0] * d + s); t[i + 1] = S8(c[1] * d + s); t[i + 2] = S8(c[2] * d + s * 1.03); } A.needsUpdate = true; }

// טבעת שטוחה / דיסקה עם גוון לפי רדיוס
function ringFlat(g, x, y, z, r0, r1, mt, seg = 48, ao0 = 1, ao1 = 1, f = null) { let p = null; for (let i = 0; i <= seg; i++) { const a = (i / seg) * PI * 2, c = Math.cos(a), s = Math.sin(a), mm = f ? f(i) : mt; const u = g.v(x + c * r0, y, z + s * r0, 0, 1, 0, c * r0, s * r0, mm, ao0, 1), v = g.v(x + c * r1, y, z + s * r1, 0, 1, 0, c * r1, s * r1, mm, ao1, 1); if (p) { g.tri(p[0], u, p[1]); g.tri(p[1], u, v); } p = [u, v]; } }
function hoop(g, x, y, z, r, th, mt, seg = 36) { for (let i = 0; i < seg; i++) { const a = (i / seg) * PI * 2, b = ((i + 1) / seg) * PI * 2; g.rod([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], th, mt, 4); } }

// ---------- התוכן ----------
const STAGES = [
  { id: 'stage0', x: -2, z: -8.3, type: 'midengine', color: '#c21a17', name: 'מגה אש', price: '₪1,450,000', note: 'מהיר יותר מהמחשבה', yaw: 0.72, v: 0.16 },
  { id: 'stage1', x: -12.6, z: -8, type: 'luxsuv', color: '#14171b', name: 'מגה סלע', price: '₪489,000', note: 'מטפס על הכול, חוץ מהמדרכה', yaw: -0.75, v: -0.13 },
  { id: 'stage2', x: 11.4, z: -7.6, type: 'gt', color: '#a9b2ba', name: 'מגה ברק', price: '₪735,000', note: 'כסוף, כמו החשבון שלך לפני', yaw: 0.8, v: 0.13 },
];
const FIXED = [
  { type: 'ev', color: '#eef1f2', x: -22.6, z: -4.4, yaw: 2.25, name: 'מגה שקט', price: '₪219,000', note: 'חשמלי. לא שומעים אותו. גם לא את המוכר', sx: -19.4, sz: -3.6 },
  { type: 'hothatch', color: '#7f8b96', x: -22.6, z: -11.4, yaw: 2.05, name: 'מגה מיני', price: '₪128,000', note: 'הזול ביותר. בבקשה לא לספר לאף אחד', sx: -19.6, sz: -12.2 },
];
const ROAD = { x: 21.4, z: -2.9, yaw: -1.9 };
const PAINTS = [['אדום מגה', '#c21a17'], ['שחור לילה', '#14171b'], ['לבן מעבדה', '#eceff0'], ['כחול קר', '#23568f'], ['אפור מסמך', '#747d86']];
const stageCol = {}; // רשומות הצביעה — מתמלאות בבנייה

const txt = (g, t, x, y, fs, c, w = 700, al = 'center', mw = 0) => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `${w} ${fs}px ${FONT}`; const q = g.measureText(t).width; if (mw && q > mw) g.font = `${w} ${(fs * mw) / q}px ${FONT}`; g.fillText(t, x, y); };
// הסמל של מגה־מוטורס (מומצא): משושה כמו ראש בורג, ובתוכו האות מ׳
const logo = (g, x, y, s, c) => {
  g.save(); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = s * 0.24; g.lineJoin = 'miter'; g.beginPath();
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, px = x + Math.cos(a) * s, py = y + Math.sin(a) * s; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
  g.closePath(); g.stroke(); g.font = `900 ${s * 1.35}px Heebo, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('מ', x, y + s * 0.06); g.restore();
};

/** עמדת מחיר: עמוד לבן דק עם לוח */
function priceStand(K, x, z, yaw, c) {
  const p = K.put([x, z, yaw], 0.56, 0.34, 1.35, (g) => { g.box(0, 0, 0, 0.56, 0.03, 0.34, M.steel); g.box(0, 0.03, 0.03, 0.5, 1.36, 0.07, M.white, { bev: 0.02 }); g.box(0, 0.03, -0.012, 0.5, 0.05, 0.02, M.red); }, { a: 0.3 });
  const f = K.pt(p, 0, -0.012); K.sign({ x: f.x, z: f.z, y: 0.5, w: 0.46, h: 0.84, yaw, px: 220, draw: (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = RED; g.fillRect(0, 0, w, h * 0.2); logo(g, w / 2, h * 0.09, h * 0.07, '#fff'); txt(g, c.name, w / 2, h * 0.31, h * 0.11, '#1c2126', 800, 'center', w * 0.9); txt(g, c.price, w / 2, h * 0.47, h * 0.115, RED, 900, 'center', w * 0.9); g.fillStyle = '#d5dade'; g.fillRect(w * 0.1, h * 0.56, w * 0.8, 2); const ws = c.note.split(' '), L = ['']; for (const q of ws) { if ((L[L.length - 1] + q).length > 15) L.push(''); L[L.length - 1] += q + ' '; } L.forEach((l, i) => txt(g, l.trim(), w / 2, h * (0.65 + i * 0.095), h * 0.07, '#56616b', 600, 'center', w * 0.92)); } });
}

const uniform = (id, o) => ({ id: 'mega-' + id, height: 1.76, age: 32, skin: '#cf9f80', build: { width: 1, belly: 0.1, shoulders: 1 }, hair: { style: 'short', color: '#2e241d' }, beard: { style: 'short', color: '#2e241d' }, glasses: null, face: { jaw: 1, nose: 'straight', cheeks: 0.4, wrinkles: 0.1 }, accessories: ['kippah'], anim: { posture: 0.02, energy: 0.3, gesture: 'calm' }, ...o });
const SALE = { top: 'suit', shirt: '#ffffff', main: '#8d98a2', trousers: '#3a424a', trim: RED, shoes: '#141414' }, MECH = { top: 'overalls', shirt: '#dfe4e8', main: '#87929c', trousers: '#87929c', trim: RED, shoes: '#22262a' };
const LOOKS = {
  sale1: uniform('sale1', { outfit: SALE, accessories: ['tie', 'badge', 'kippah'], hair: { style: 'side', color: '#1e1713' }, beard: { style: 'none', color: '#1e1713' } }),
  sale2: uniform('sale2', { outfit: SALE, accessories: ['tie', 'badge', 'kippah'], height: 1.82, skin: '#b98462', glasses: { style: 'rect', color: '#2a2a2a' } }),
  mech1: uniform('mech1', { outfit: MECH, accessories: ['badge', 'kippah'] }), mech2: uniform('mech2', { outfit: MECH, accessories: ['badge', 'kippah'], height: 1.7, skin: '#a8714f', beard: { style: 'full', color: '#1e1713' } }),
  // המראה מ-data/story/npc_looks.json (gideon)
  gideon: { id: 'gideon', name: 'גדעון', height: 1.83, age: 50, build: { width: 1, belly: 0.1, shoulders: 1.04 }, skin: '#cd9c7b', hair: { style: 'slick', color: '#151313' }, brows: { thick: 0.45, color: '#121010' }, beard: { style: 'none', color: '#151313' }, glasses: null, face: { jaw: 1.08, nose: 'straight', cheeks: 0.1, wrinkles: 0.3 }, outfit: { top: 'suit', shirt: '#f4f4f2', main: '#23272e', trousers: '#23272e', trim: '#6e1f2b', shoes: '#0f0d0c' }, accessories: ['tie', 'pocket_square', 'watch', 'kippah'], anim: { posture: 0, energy: 0.45, gesture: 'smooth' } },
};
const gone = (R) => { try { return !!R.api('missions').isDone('m25'); } catch { return false; } };
const S0 = { spin: [1, 1, 1], paint: null, wash: 0, lamps: false, model: 0 }; let S = { ...S0 };

// ---------- מנורות האולם ----------
const hallLamps = [];
for (const z of [-2.6, -8.3, -14]) for (let x = -24.75; x < 27; x += 4.5) { if (x > 16 && z < -5) continue; if (z === -8.3 && STAGES.some((s) => Math.abs(s.x - x) < 2.4)) continue; hallLamps.push({ x, z, y: 9.4, w: 3.1, d: 0.2, power: 0.85, range: 3.8, color: '#f6faff' }); }
for (let x = -25; x < 17; x += 4.2) hallLamps.push({ x, z: -16.3, w: 1, d: 0.2, hide: true, power: 0.9, range: 2.9 });
for (const s of STAGES) hallLamps.push({ x: s.x, z: s.z, w: 3.6, d: 3.6, round: true, hide: true, power: 1.5, range: 4.6 });
for (const x of [19.6, 22.2, 24.8]) for (const z of [-8, -11.2, -14.4]) hallLamps.push({ x, z, w: 0.3, d: 0.3, round: true, hide: true, power: 0.95, range: 2.6 });
const garLamps = []; for (const z of [-20, -28.4, -36.6]) for (let x = -23.6; x < 27; x += 6.74) garLamps.push({ x, z, y: 7.6, w: 3.4, d: 0.24, power: 0.95, range: 4.2, color: '#f4f9ff' });

const STAIR = [6.6, -16.75, 15.8, -14.85], BAY = (i) => -23.6 + i * 6.743;

export default {
  id: 'mega', style: 'lobby',
  anchors: {
    mega_door: { room: 'office', at: [18.5, -15.8], yaw: H2 }, gideon_desk: { room: 'office', at: [24.5, -10.5], yaw: -H2 }, gideon_visitor: { room: 'office', at: [21, -11.3], yaw: H2, sit: true, seatH: 0.32, out: [21, -12.3] },
    lighthouse_model: { room: 'office', at: [20.1, -8], yaw: Math.atan2(-1.1, -1.1) }, mega_hall: { room: 'hall', at: [2.4, -2.2], yaw: 0 }, mega_container: { room: 'garage', at: [19, -22.4], yaw: PI },
  },
  storeys: [
    { id: 'g', name: 'קומת הכניסה', y: 0, h: 9.4, rooms: [
      { id: 'hall', name: 'אולם התצוגה', r: [-27, -17, 27, 0], h: 11, link: 'office', floor: m('marble', '#f4f6f7', { gloss: 0.95 }), wall: m('plaster', '#eef1f3'), dado: null, base: m('flat', '#b9242a'), ceil: m('panel', '#dfe4e8'), lamps: hallLamps, frameDark: true,
        walls: { n: m('panel', '#f6f8f9', { scale: 3 }), w: m('slats', '#e2e7ea', { scale: 2 }) },
        windows: [{ side: 's', a: 1.4, b: 11, y0: 0.25, y1: 6.6 }, { side: 's', a: 12.2, b: 21.4, y0: 0.25, y1: 6.6 }, { side: 's', a: 28, b: 39.6, y0: 0.25, y1: 6.6 }, { side: 's', a: 40.8, b: 52.6, y0: 0.25, y1: 6.6 }] },
      { id: 'garage', name: 'המוסך הענק', r: [-27, -41, 27, -17], h: 9, floor: m('epoxy', '#ccd3d8', { gloss: 0.9 }), wall: m('panel', '#e3e8eb', { scale: 2 }), dado: m('flat', '#7d8892', { gloss: 0.3 }), dadoH: 1.3, rail: m('flat', RED), base: m('flat', '#454d55'), ceil: m('metal', '#b9c2c9'), lamps: garLamps },
    ], doors: [
      { at: [2.4, 0], w: 4.4, h: 3.1, kind: 'slide' },
      { at: [-16, -17], w: 4.6, h: 3.3, kind: 'slide', sign: 'המוסך', signBg: RED },
    ], stairs: [{ r: STAIR, dir: 'e', rise: UP, room: 'hall' }] },
    { id: 'up', name: 'ההנהלה', y: UP, h: 3.3, rooms: [
      { id: 'landing', name: 'היציע של ההנהלה', r: [6.6, -17, 17.5, -11.9], link: 'hall', floor: m('marble', '#e4e8ea'), ceil: null, dado: null, base: null, noWall: ['n', 's', 'w', 'e'], floorHole: STAIR, lamps: [8.5, 11.5, 14.5, 16.8].map((x) => ({ x, z: -14, power: 0.9, range: 4 })) },
      { id: 'office', name: 'המשרד של גדעון', r: [17.5, -16.8, 26.8, -5.5], link: 'hall', floor: m('herring', '#5b5350', { gloss: 0.5 }), wall: m('plaster', '#e9ebec'), dado: null, base: m('flat', '#1c1f23'), ceil: m('plaster', '#f7f8f8'), frameDark: true,
        walls: { e: m('slats', '#6b2320', { scale: 1.4 }), n: m('plaster', '#d8dcdf') },
        glass: [{ side: 'w', a: 0.35, b: 9.6, y0: 0.12, y1: 3.05 }, { side: 's', a: 0.35, b: 8.95, y0: 0.12, y1: 3.05 }], windows: [{ side: 'e', a: 8.6, b: 10.6, y0: 0.9, y1: 2.7 }],
        lamps: [{ x: 22.6, z: -10.5, w: 2.6, d: 0.16, y: 2.6, power: 1.1, range: 4.2 }, { x: 19, z: -6.9, w: 0.3, d: 0.3, round: true, power: 1.3, range: 2.2 }, { x: 20, z: -15, w: 0.3, d: 0.3, round: true, power: 0.9, range: 3 }, { x: 24.6, z: -15, w: 0.3, d: 0.3, round: true, power: 0.9, range: 3 }, { x: 25.4, z: -7, w: 0.3, d: 0.3, round: true, power: 0.8, range: 3 }] },
    ], doors: [{ at: [17.5, -15.8], w: 1.15, h: 2.3, color: '#4a1a18', frameColor: '#23272c', sign: 'גדעון ברק · מנכ״ל', signBg: '#1c1f23' }] },
  ],
  furnish: { hall, garage, landing, office },
  people, actions, start, step, frame, stop,
};

// ---------- האולם ----------
function hall(K, R) {
  const g0 = K.G;
  // השביל האדום: מהכניסה, ליד הבמה, ועד המדרגות של ההנהלה
  g0.at(0, 0, 0, 0); { const c = m('carpet', '#a81f1f'); g0.flat(1.6, -14.7, 3.4, -0.9, 0.011, c, true); g0.flat(3.4, -14.7, 6.4, -13.1, 0.011, c, true); g0.flat(4.7, -16.7, 6.4, -14.7, 0.011, c, true); for (const [a, b, d, e] of [[1.55, -14.75, 1.6, -0.9], [3.4, -13.1, 3.45, -0.9], [3.4, -13.1, 6.4, -13.05], [1.6, -14.75, 4.7, -14.7]]) g0.flat(a, b, d, e, 0.013, M.steel, true); }
  for (const z of [-3.2, -13.6]) g0.flat(-26.6, z - 0.04, 26.6, z + 0.04, 0.007, m('flat', '#aeb7be', { gloss: 0.8 }), true);
  // הבמות
  for (const s of STAGES) {
    for (const a of [0, PI / 4]) K.solid(s.x, s.z, 5.2, 5.2, a, 0.5, { noShadow: a > 0, a: 0.55 });
    g0.at(s.x, s.z, 0, 0); ringFlat(g0, 0, 0.012, 0, 3.12, 3.24, M.redLed, 56); ringFlat(g0, 0, 0.009, 0, 3.24, 3.55, m('marble', '#c3cad0', { gloss: 0.9 }), 56, 0.7, 1); g0.cyl(0, 0, 0, 3.08, 3.02, 0.2, M.dark, 56);
    // טבעת האור התלויה
    hoop(g0, 0, 6.3, 0, 2.5, 0.075, M.led); hoop(g0, 0, 6.41, 0, 2.5, 0.1, M.steel); for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4; g0.rod([Math.cos(a) * 2.5, 6.4, Math.sin(a) * 2.5], [Math.cos(a) * 1.2, 11, Math.sin(a) * 1.2], 0.012, M.dark, 4); }
    g0.at(0, 0, 0, 0);
    K.prop(s.id, [s.x, s.z, s.yaw], (g) => {
      const disc = m('flat', '#e9edf0', { gloss: 0.9 }), disc2 = m('flat', '#cdd4da', { gloss: 0.9 });
      g.cyl(0, 0.2, 0, 3.0, 3.0, 0.14, M.white, 56, { noTop: true }); ringFlat(g, 0, 0.34, 0, 0.01, 1.2, disc, 56, 0.3, 0.46); ringFlat(g, 0, 0.34, 0, 1.2, 2.45, disc, 56, 0.46, 1); ringFlat(g, 0, 0.34, 0, 2.45, 2.86, null, 56, 1, 1, (i) => (i % 7 ? disc : disc2)); ringFlat(g, 0, 0.34, 0, 2.86, 3.0, M.red, 56);
      stageCol[s.id] = carInto(g, s.type, { color: s.color, y: 0.343, lod: 0, wheels: 0 });
    });
  }
  const P0 = STAGES; priceStand(K, 4.5, -5.6, PI - 0.25, P0[0]); priceStand(K, -9.2, -4.9, PI - 0.5, P0[1]); priceStand(K, 15, -4.7, PI + 0.5, P0[2]);
  // הרכבים הקבועים
  for (const c of FIXED) { K.put([c.x, c.z, c.yaw], 1.8, 4.3, 1.4, (g) => { carInto(g, c.type, { color: c.color, lod: 2 }); }, { a: 0.72 }); priceStand(K, c.sx, c.sz, H2, c); g0.at(c.x, c.z, c.yaw, 0); for (const sx of [-1, 1]) g0.flat(sx * 1.35 - 0.03, -2.6, sx * 1.35 + 0.03, 2.6, 0.01, M.redLed, true); g0.at(0, 0, 0, 0); }
  { // הרודסטר הפתוח — יושבים בו
    const p = K.put([ROAD.x, ROAD.z, ROAD.yaw], 1.75, 4.1, 0.9, (g) => { const c = carInto(g, 'roadster', { color: '#d8dde0', lod: 0, cabin: true }); ROAD.seat = c.seat; }, { a: 0.72 });
    const s = ROAD.seat || [-0.38, 0.25, 0.3], q = K.pt(p, s[0], s[2]), o = K.pt(p, -1.35, s[2]); ROAD.sit = { x: q.x, z: q.z, yaw: ROAD.yaw, seatH: s[1] + 0.06, outX: o.x, outZ: o.z }; ROAD.out = o;
    K.prop('roadlamps', [ROAD.x, ROAD.z, ROAD.yaw], (g) => { const G = buildCar(mkInfo('roadster'), 0).lights.attributes; for (let t = 0; t < G.position.count; t += 3) { const k = G.aGrp.getX(t); if (k > 1.5) continue; const mt = m('flat', k < 0.5 ? '#ffffff' : '#ff2a1c', { glow: 1 }), q3 = []; for (let i = t; i < t + 3; i++) q3.push(g.v(G.position.getX(i) + G.normal.getX(i) * 0.006, G.position.getY(i) + G.normal.getY(i) * 0.006, G.position.getZ(i) + G.normal.getZ(i) * 0.006, G.normal.getX(i), G.normal.getY(i), G.normal.getZ(i), 0, 0, mt, 1, 1)); g.tri(...q3); } });
    priceStand(K, 18.2, -2.2, -H2 - 0.2, { name: 'מגה רוח', price: '₪312,000', note: 'בלי גג. ביום גשם יש הנחה' });
  }
  // הקיר המרכזי: מסך הסיסמה והשם
  K.put([-1.6, -16.3, PI], 11.2, 0.9, 7, (g) => { g.box(0, 0, 0.1, 11.2, 6.1, 0.7, m('flat', '#8f1d1c', { gloss: 0.35 }), { bev: 0.04 }); g.box(0, 6.1, 0.1, 11.2, 0.06, 0.74, M.led); for (const s of [-1, 1]) g.box(s * 5.64, 0, 0.1, 0.08, 6.16, 0.8, M.steel); g.box(0, 0, -0.27, 11.2, 0.12, 0.06, M.steel); });
  K.tv([-1.6, -16.0, PI], { id: 'slogan', w: 8.4, h: 3.5, y: 1.25, px: 1024, fps: 4, draw: (g, w, h, t) => {
    const k = Math.floor(t / 5) % 3, f = t < 5 ? 1 : Math.min(1, (t % 5) / 0.7), gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d9dee2'); gr.addColorStop(1, '#8f9aa4'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 5; i++) { g.save(); g.translate(((i * 260 + t * 26) % (w + 300)) - 150, 0); g.transform(1, 0, -0.5, 1, 0, 0); g.fillRect(0, 0, 60, h); g.restore(); }
    g.fillStyle = RED; g.fillRect(0, h * 0.86, w, h * 0.14); logo(g, w / 2, h * 0.92, h * 0.05, '#fff');
    if (k === 0) { txt(g, 'מגה. כי גדול זה נכון.', w / 2 + (1 - f) * 70, h * 0.44, h * 0.24, '#1b2026', 900, 'center', w * 0.9); } else if (k === 1) { txt(g, 'שלושים מכונאים.', w / 2, h * 0.3, h * 0.2, '#1b2026', 900); txt(g, 'אפס כתמי שמן.', w / 2 + (1 - f) * 70, h * 0.58, h * 0.2, RED, 900); } else { txt(g, 'לא מוצאים את המחיר?', w / 2, h * 0.3, h * 0.17, '#1b2026', 800); txt(g, 'סימן שהוא גבוה.', w / 2 + (1 - f) * 70, h * 0.57, h * 0.2, RED, 900); }
  } });
  K.sign({ text: 'מגה־מוטורס', x: -1.6, z: -16.55, y: 6.5, w: 9.6, h: 1.7, yaw: PI, bg: '#eef1f3', fg: RED, k: 0.95, px: 760 }); // על הקיר, מעל הבמה
  // קיר החישוקים (ליד הכניסה למוסך)
  const rims = ['multi', 'sport', 'twin5', 'aero', 'alloy', 'offroad'];
  { const p = K.wall('n', 4.0, 0.06); K.put(p, 6.4, 0.16, 4, (g) => { g.box(0, 0.7, 0, 6.4, 3.3, 0.1, m('flat', '#3a4149', { gloss: 0.3 }), { bottom: true }); g.box(0, 4.0, -0.06, 6.4, 0.05, 0.12, M.led, { bottom: true });
    rims.forEach((r, i) => { const x = -2.1 + (i % 3) * 2.1, y = 1.6 + Math.floor(i / 3) * 1.5, W = buildWheel(0.52, 0.2, r, 1), A = W.attributes, ix = W.index, n = ix ? ix.count : A.position.count, mt = { layer: 0, tile: 1, r: 0, g: 0, b: 0, gloss: 200, glow: 0, kind: 0 }; for (let t = 0; t < n; t += 3) { const q = []; for (let k = 0; k < 3; k++) { const j = ix ? ix.getX(t + k) : t + k, ny = A.normal.getY(j), e = 0.7 + 0.35 * ny; mt.r = S8(A.color.getX(j) * e + 0.03); mt.g = S8(A.color.getY(j) * e + 0.03); mt.b = S8(A.color.getZ(j) * e + 0.03); q.push(g.v(A.position.getZ(j) + x, A.position.getY(j) + y, -A.position.getX(j) - 0.17, A.normal.getZ(j), ny, -A.normal.getX(j), 0, 0, mt, 1, 1)); } g.tri(q[0], q[1], q[2]); } }); }, { noShadow: true });
    K.sign({ text: 'חישוקים. לא נוגעים.', x: p.x, z: p.z + 0.08, y: 4.25, w: 3.2, h: 0.42, yaw: PI, bg: RED }); }
  // דלפק הקבלה המעוגל
  { const cx = 8.6, cz = -0.9, r = 2.5, a0 = -2.75, a1 = -0.95, n = 9; g0.at(0, 0, 0, 0); for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, yw = Math.atan2(Math.cos(a), -Math.sin(a)); K.put([x, z, yw], 0.56, 0.6, 1.1, (g) => { g.box(0, 0.1, 0, 0.56, 0.92, 0.5, M.white); g.box(0, 0, 0.04, 0.54, 0.1, 0.42, M.dark); g.box(0, 0.52, -0.255, 0.56, 0.05, 0.02, M.redLed, { bottom: true }); g.box(0, 1.02, -0.04, 0.6, 0.06, 0.64, m('marble', '#2d3338', { gloss: 0.9 }), { bottom: true }); }, { a: 0.4 }); }
    K.pc(K.put([8.4, -2.95, 0], 0, 0, 0, () => {}), 1.08); K.prop('bell', [7.3, -3.05, 0], (g) => { g.cyl(0, 0, 0, 0.075, 0.075, 0.015, M.dark, 14); g.ball(0, 0.02, 0, 0.065, 0.055, 0.065, M.chrome, 14, 8); g.cyl(0, 0.07, 0, 0.012, 0.012, 0.025, M.red, 8); }, { y: 1.08 });
    K.sign({ text: 'קבלה', x: 8.6, z: -0.14, y: 7.1, w: 1.8, h: 0.5, yaw: 0, bg: RED }); }
  // מתחת למשרד: עמודים, פינת ההמתנה ועמדת הצבעים
  g0.at(0, 0, 0, 0);
  const sl = m('flat', '#eef1f3', { gloss: 0.4 }); g0.box(22.25, 5.2, -11.2, 9.5, 0.36, 11.5, sl, { bottom: true, ao: 0.95 }); g0.box(22.2, 8.95, -11.2, 9.6, 0.16, 11.6, sl, { ao: 1 }); g0.box(17.42, 5.3, -11.2, 0.08, 0.12, 11.5, M.redLed); g0.box(22.25, 5.3, -5.42, 9.6, 0.12, 0.08, M.redLed);
  g0.box(17.46, UP, -16.68, 0.06, 3.35, 0.55, sl); g0.box(17.46, UP, -14.95, 0.06, 3.35, 0.7, sl); g0.box(17.46, UP + 2.36, -15.8, 0.06, 1, 1.4, sl); g0.box(16.62, 5.42, -15.8, 1.6, 0.16, 2.3, sl, { bottom: true }); g0.box(12.05, 5.42, -13.35, 10.9, 0.16, 2.9, sl, { bottom: true }); g0.box(12.05, 5.36, -11.9, 10.94, 0.2, 0.08, M.redLed); g0.box(6.6, 5.36, -13.35, 0.08, 0.2, 2.9, M.redLed);
  for (const [x, z] of [[17.85, -5.85], [26.5, -5.85], [17.85, -13.6], [7.3, -12.4], [12.4, -12.4]]) { K.put([x, z, 0], 0.42, 0.42, 5.2, (g) => { g.cyl(0, 0, 0, 0.2, 0.2, 5.2, M.white, 18); g.cyl(0, 0, 0, 0.26, 0.24, 0.08, M.steel, 18); }); }
  for (const l of R.lampList) if (l.hide && l.w < 1) g0.cyl(l.x, 5.16, l.z, 0.15, 0.15, 0.045, M.led, 12, { bottom: true, noTop: true });
  gallery(K); g0.at(0, 0, 0, 0);
  // כורסאות לבנות ושולחן זכוכית
  K.rug(22.4, -8.6, 5.6, 3.6, { tex: 'carpet', color: '#8d979f' }); K.sofa([22.4, -10.0, PI], { w: 2.6, color: '#f1f2f1' }); K.sofa([19.9, -8.5, H2], { w: 1.05, color: '#f1f2f1' }); K.sofa([24.9, -8.5, -H2], { w: 1.05, color: '#b52a26' });
  K.put([22.4, -8.3, 0], 1.3, 0.7, 0.4, (g) => { g.box(0, 0.36, 0, 1.3, 0.04, 0.7, M.glass, { bottom: true, bev: 0.01 }); for (const s of [-1, 1]) g.box(s * 0.5, 0, 0, 0.05, 0.36, 0.6, M.chrome); for (let i = 0; i < 3; i++) g.box(-0.3 + i * 0.3, 0.4, 0.05, 0.21, 0.012, 0.29, m('flat', ['#c8312b', '#e9ecee', '#3a4149'][i])); });
  K.plant([26.2, -10.9, 0], { s: 1.5, pot: '#ffffff' });
  { const p = K.wall('e', 11.4, 0.02); K.put(p, 0, 0, 0, (g) => { g.box(0, 0.1, 0.03, 7.6, 4.9, 0.05, m('slats', '#7a4a34', { scale: 1.6 })); for (const y of [1.3, 3.62]) g.box(0, y, -0.03, 7.6, 0.04, 0.06, M.led, { bottom: true }); }); K.tv(p, { w: 2.6, h: 1.46, y: 1.75, px: 512, fps: 1, id: 'queue', draw: (g, w, h, t) => { g.fillStyle = '#1b2127'; g.fillRect(0, 0, w, h); g.fillStyle = RED; g.fillRect(0, 0, w, h * 0.2); txt(g, 'התור שלך', w / 2, h * 0.11, h * 0.13, '#fff', 800); txt(g, String(214), w * 0.7, h * 0.52, h * 0.36, '#ffffff', 900); txt(g, 'עכשיו: ' + (11 + (Math.floor(t / 20) % 3)), w * 0.27, h * 0.52, h * 0.14, '#ffd27a', 700); txt(g, 'תודה על הסבלנות. לא באמת בדקנו', w / 2, h * 0.86, h * 0.085, '#a9b6c0', 600); } });
    for (const s of [-1, 1]) K.picture({ x: p.x, z: p.z + s * 2.55, yaw: p.yaw }, { kind: s < 0 ? 'city' : 'hills', w: 1.5, h: 1.05, y: 1.85, frame: '#23282e' }); }
  // עמדת הצבעים: פנלים עם מכסי מנוע צבועים
  { const p = K.wall('n', -3.6, 0.3); K.put(p, 5.2, 0.6, 2.4, (g) => { g.box(0, 0, 0.1, 5.2, 0.86, 0.4, M.white, { bev: 0.02 }); g.box(0, 0.86, 0.22, 5.2, 1.7, 0.06, m('flat', '#39414a', { gloss: 0.3 })); PAINTS.forEach((q, i) => { const x = -2.0 + i * 1.0, c = m('flat', q[1], { gloss: 1 }); g.box(x, 1.15, 0.14, 0.84, 1.15, 0.1, c, { bev: 0.05, bottom: true }); g.ball(x, 0.95, -0.02, 0.17, 0.12, 0.17, c, 14, 8); }); g.box(0, 2.56, 0.16, 5.2, 0.05, 0.14, M.led, { bottom: true }); });
    PAINTS.forEach((q, i) => { const f = K.pt(p, -2.0 + i * 1.0, 0.082); K.sign({ text: q[0], x: f.x, z: f.z, y: 1.2, w: 0.7, h: 0.17, yaw: PI, bg: '#ffffff', fg: '#20262c' }); }); K.sign({ text: 'עמדת הצבעים', x: p.x, z: p.z - 0.1, y: 2.75, w: 2.6, h: 0.42, yaw: PI, bg: RED }); }
  // קירות הצד: דגלי בד, צמחים, ושומר סף ליד המוסך
  for (const z of [-4.6, -8.4, -12.2]) K.sign({ x: -26.86, z, y: 5.6, w: 1.9, h: 4.4, yaw: H2, px: 170, key: 'megaflag', draw: (g, w, h) => { g.fillStyle = RED; g.fillRect(0, 0, w, h); logo(g, w / 2, h * 0.3, w * 0.32, '#fff'); g.save(); g.translate(w / 2, h * 0.68); g.rotate(-H2); txt(g, 'מגה', 0, 0, w * 0.5, '#fff', 900); g.restore(); } });
  K.plant([-19.2, -16.2, 0], { s: 1.4, pot: '#ffffff' }); K.plant([-12.7, -16.2, 0], { s: 1.4, pot: '#ffffff' }); K.plant([-3.1, -0.9, 0], { s: 1.3, pot: '#ffffff' }); K.plant([26.2, -5, 0], { s: 1.2, pot: '#ffffff' });
  K.put(K.wall('n', 16.9, 0.45), 0.7, 0.66, 1.7, (g) => { g.box(0, 0, 0, 0.62, 1.55, 0.56, M.dark, { bev: 0.03 }); g.box(0, 1.0, -0.29, 0.42, 0.32, 0.02, M.redLed); g.box(0, 0.62, -0.31, 0.3, 0.04, 0.12, M.steel); g.cyl(0, 0.66, -0.31, 0.05, 0.04, 0.1, M.white, 10); }); K.sign({ text: 'קפה\nלבעלי כרטיס זהב', x: -10.1, z: -16.42, y: 1.85, w: 1.1, h: 0.42, yaw: PI, bg: '#23282e' });
  K.solid(13.85, -15.8, 3.9, 1.9, 0, 2, { a: 0.35 }); K.shadow(9.2, -15.8, 5, 1.9, 0, 0.35); // מתחת לגרם המדרגות לא עוברים
  // פסי אור אנכיים על הקיר הפנימי
  for (const x of [-26, -19.2, -12.9, -8.2, 8.5]) { g0.box(x, 0.12, -16.9, 0.16, 8.6, 0.05, M.led); g0.box(x, 0.12, -16.91, 0.34, 8.7, 0.03, M.grey); }
  // קורות תקרה
  for (const x of [-18, -6, 6, 18]) g0.box(x, 10.2, -8.5, 0.22, 0.8, 17, m('flat', '#c9d0d6'), { bottom: true, ao: 1 });
}

// ---------- המוסך הענק ----------
const CARS = [ // תא → רכב
  { i: 0, type: 'sedan', color: '#8f1d1c' }, { i: 2, type: 'crossover', color: '#e4e8ea', up: 1.95 }, { i: 5, type: 'exec', color: '#2c333a' }, { i: 7, type: 'citivan', color: '#eef1f2' },
];
function liftPosts(g) { for (const s of [-1, 1]) { g.box(s * 1.62, 0, 0, 0.3, 3.6, 0.42, M.red, { bev: 0.02 }); g.box(s * 1.62, 0, 0, 0.55, 0.05, 0.9, M.dark); g.box(s * 1.45, 0.1, 0, 0.05, 3.3, 0.2, M.steel); } g.box(0, 3.6, 0, 3.54, 0.18, 0.36, M.red, { bottom: true }); }
function liftArms(g, y) { for (const s of [-1, 1]) { g.box(s * 1.45, y - 0.12, 0, 0.16, 0.5, 0.34, M.dark, { bottom: true }); for (const z of [-1, 1]) { g.rod([s * 1.4, y - 0.05, z * 0.1], [s * 0.72, y - 0.05, z * 1.15], 0.055, M.dark, 6); g.cyl(s * 0.72, y - 0.05, z * 1.15, 0.09, 0.09, 0.12, M.rubber, 10); } } }
function garage(K) {
  const g0 = K.G, line = m('flat', '#f6f8f9', { gloss: 0.5 });
  g0.at(0, 0, 0, 0);
  for (let i = 0; i <= 8; i++) { const x = -26.95 + i * 6.743; if (i && i < 8) g0.flat(x - 0.06, -40.6, x + 0.06, -32.2, 0.008, line, true); }
  g0.flat(-26.8, -32.26, 26.8, -32.14, 0.008, m('flat', RED), true); for (const z of [-31, -25.4]) g0.flat(-26.8, z - 0.05, 26.8, z + 0.05, 0.008, m('flat', '#e7b92f'), true); for (let x = -24; x < 26; x += 6) g0.flat(x, -28.27, x + 1.6, -28.13, 0.008, line, true);
  for (let i = 0; i < 8; i++) { K.sign({ text: String(i + 1), x: BAY(i), z: -40.86, y: 4.1, w: 1.3, h: 1.3, yaw: PI, bg: i === 6 ? '#2f6f9c' : RED, k: 0.95 }); K.sign({ text: String(i + 1), x: BAY(i) + 2.6, z: -33, y: 0, w: 0.9, h: 0.9, yaw: 0, flat: true, bg: '#b7bfc6', fg: '#ffffff', key: 'fl' + i, px: 96, draw: (g, w, h) => { g.fillStyle = '#929ca5'; g.fillRect(0, 0, w, h); txt(g, String(i + 1), w / 2, h / 2, h * 0.9, '#ffffff', 900); } }); }
  // המתקנים
  for (const i of [0, 1, 2, 3, 4, 5]) { const x = BAY(i), z = -36.8; K.put([x, z, PI], 0, 0, 0, (g) => { liftPosts(g); if (i === 3) liftArms(g, 0.3); }); for (const s of [-1, 1]) K.solid(x + s * 1.62, z, 0.5, 0.6, 0, 3.6, { a: 0.5 }); }
  for (const c of CARS) { const x = BAY(c.i), z = c.i === 7 ? -36.4 : -36.8; K.put([x, z, PI], c.up ? 0 : 1.9, c.up ? 0 : 4.6, 1.5, (g) => { carInto(g, c.type, { color: c.color, y: c.up || (c.i < 6 ? 0.02 : 0), lod: 1 }); if (c.i < 6) liftArms(g, (c.up || 0) + 0.28); }, { a: 0.7 }); if (c.up) K.shadow(x, z, 1.9, 4.4, 0, 0.35); }
  for (const [id, i, type, color, y] of [['lift1', 1, 'suv', '#5f6b75', 0], ['lift2', 4, 'sportsedan', '#d9dde0', 1.75]]) { const x = BAY(i), z = -36.8; K.prop(id, [x, z, PI], (g) => { carInto(g, type, { color, lod: 1, y: 0.02 }); liftArms(g, 0.28); }, { y }); K.solid(x, z, 1.9, 4.6, 0, 1.2, { a: 0.5 }); }
  // תא 7: רובוט השטיפה והרכב המאובק
  { const x = BAY(6), z = -36.6; g0.at(0, 0, 0, 0); g0.flat(x - 2.7, z - 3.5, x + 2.7, z + 3.4, 0.009, m('vinyl', '#5d93b8', { gloss: 0.9 }), true); for (const s of [-1, 1]) g0.box(x + s * 1.75, 0, z, 0.12, 0.06, 6.6, M.steel);
    K.prop('washcar', [x, z, PI], (g) => { stageCol.washcar = carInto(g, 'wagon', { color: '#8a7a62', lod: 1 }); }); K.solid(x, z, 1.9, 4.7, 0, 1.4, { a: 0.7 });
    K.prop('washbot', [x, z - 3, 0], (g) => { const b = m('flat', '#2f6f9c', { gloss: 0.6 }), br = m('fabric', '#3c8fd0'), br2 = m('fabric', '#e8edf0'); for (const s of [-1, 1]) { g.box(s * 1.75, 0.06, 0, 0.4, 2.2, 0.6, b, { bev: 0.04 }); for (let k = 0; k < 7; k++) g.cyl(s * 1.33, 0.25 + k * 0.25, 0, 0.2, 0.2, 0.24, k % 2 ? br : br2, 12); g.box(s * 1.75, 2.0, -0.31, 0.2, 0.08, 0.02, M.redLed); } g.box(0, 2.2, 0, 3.9, 0.4, 0.7, b, { bev: 0.05, bottom: true }); for (let k = 0; k < 9; k++) g.rod([-1.0 + k * 0.25, 1.86, 0], [-0.78 + k * 0.25, 1.86, 0], 0.2, k % 2 ? br : br2, 10); g.ball(-0.35, 2.42, -0.36, 0.09, 0.09, 0.04, M.led, 10, 6); g.ball(0.35, 2.42, -0.36, 0.09, 0.09, 0.04, M.led, 10, 6); }); K.sign({ text: 'רובוט שטיפה', x, z: -40.86, y: 3.3, w: 2.6, h: 0.5, yaw: PI, bg: '#2f6f9c' }); }
  // איי העבודה במרכז: מנוע על מתקן, עגלת צמיגים, שולחן בקרה, וסמל על הרצפה
  g0.at(0, 0, 0, 0); for (const k of [-1.1, 0.9]) for (const s of [-1, 1]) { const f = (x, z) => [x, 0.009, -28.2 + z]; both(g0, f(0, k - 1), f(s * 2.4, k + 1), f(s * 2.4, k + 1.9), f(0, k - 0.1), [0, 1, 0], m('flat', '#d8332c', { gloss: 0.6 })); }
  K.put([-9, -28.4, 0.4], 1.1, 1.5, 1.4, (g) => { const al = m('metal', '#b4bcc3', { gloss: 0.5 }), bk = M.dark; for (const s of [-1, 1]) { g.box(s * 0.42, 0.08, 0, 0.07, 0.07, 1.4, M.red, { bottom: true }); for (const z of [-0.62, 0.62]) g.cyl(s * 0.42, 0, z, 0.06, 0.06, 0.08, bk, 8); } g.box(0, 0.12, 0.55, 0.9, 0.07, 0.08, M.red); g.box(0, 0.12, 0.55, 0.1, 0.8, 0.1, M.red); g.box(0, 0.62, 0, 0.42, 0.44, 0.76, al, { bev: 0.04, bottom: true }); g.box(0, 0.48, 0, 0.34, 0.15, 0.7, bk, { bottom: true }); for (const s of [-1, 1]) { g.box(s * 0.26, 0.94, 0, 0.2, 0.2, 0.72, M.red, { bev: 0.05, bottom: true }); for (let i = 0; i < 4; i++) g.rod([s * 0.34, 0.92, -0.27 + i * 0.18], [s * 0.42, 0.55, -0.3 + i * 0.2], 0.03, m('metal', '#8a7a6a', { gloss: 0.6 }), 6); } g.box(0, 1.08, 0, 0.26, 0.12, 0.6, al, { bev: 0.04, bottom: true }); g.cyl(0, 1.2, 0, 0.13, 0.15, 0.08, bk, 14); for (const [x, y, q] of [[0, 0.62, 0.12], [-0.13, 0.86, 0.07], [0.13, 0.9, 0.06]]) g.rod([x, y, -0.38], [x, y, -0.45], q, bk, 14); });
  K.put([7.4, -28.4, 0], 2.2, 0.8, 1.7, (g) => { for (const s of [-1, 1]) { g.box(s * 1.05, 0.1, 0, 0.06, 1.6, 0.7, M.red); for (const z of [-0.3, 0.3]) g.cyl(s * 1.05, 0, z, 0.06, 0.06, 0.1, M.dark, 8); } for (const y of [0.28, 1.05]) { for (const z of [-0.2, 0.2]) g.rod([-1.05, y, z], [1.05, y, z], 0.02, M.steel, 5); for (let i = 0; i < 7; i++) { g.rod([-0.9 + i * 0.29, y + 0.3, 0], [-0.68 + i * 0.29, y + 0.3, 0], 0.32, M.rubber, 16); } } });
  { const d = K.desk([15.4, -28.4, 0], { w: 2.2, color: '#dfe4e8', body: '#8f1d1c', chair: null }); void d; K.sign({ text: 'בקרת איכות', x: 15.4, z: -28.8, y: 0.3, w: 1.2, h: 0.26, yaw: 0, bg: RED }); }
  // עגלות כלים זהות, צמיגים בערמות שוות, חביות
  for (let i = 0; i < 7; i++) if (i !== 5) K.cart([-20.2 + i * 6.743, -40.2, PI], { color: RED, a: '#dfe4e8' });
  const tyre = (g, x, y, z) => { g.cyl(x, y, z, 0.34, 0.34, 0.2, M.rubber, 18); g.cyl(x, y + 0.195, z, 0.2, 0.2, 0.012, M.steel, 14); };
  for (let i = 0; i < 4; i++) K.put([-26.1, -21.4 - i * 0.95, 0], 0.7, 0.7, 1.05, (g) => { for (let k = 0; k < 5; k++) tyre(g, 0, k * 0.21, 0); });
  // קיר הכלים, לפי גודל
  { const p = K.wall('s', 27.5, 0.05); K.put(p, 11, 0.12, 3, (g) => { g.box(0, 0.9, 0, 11, 2.4, 0.06, m('perf', '#aeb7bf'), { bottom: true }); g.box(0, 3.3, -0.05, 11, 0.05, 0.14, M.led, { bottom: true }); for (let i = 0; i < 16; i++) { const L = 0.28 + i * 0.075, x = -5.05 + i * 0.44, th = 0.028 + i * 0.0022; if (i === 12) { g.box(x, 3.05 - L, -0.035, 0.012, L, 0.006, M.red, { bottom: true }); continue; } g.box(x, 3.05 - L, -0.055, th, L, 0.03, M.chrome, { bottom: true }); g.box(x, 3.03, -0.055, th * 2.3, 0.07 + i * 0.002, 0.035, M.chrome, { bottom: true }); g.box(x, 2.98 - L, -0.055, th * 2.1, 0.07 + i * 0.002, 0.035, M.chrome, { bottom: true }); } for (let i = 0; i < 8; i++) { const x = 2.3 + i * 0.42, L = 0.24 + i * 0.05; g.box(x, 2.9 - L, -0.06, 0.04, L * 0.55, 0.04, M.red, { bottom: true }); g.rod([x, 2.9 - L * 0.45, -0.06], [x, 2.95, -0.06], 0.009, M.chrome, 5); } for (let i = 0; i < 7; i++) { const x = 2.4 + i * 0.47, s = 0.1 + i * 0.016; g.cyl(x, 1.55, -0.12, s * 0.5, s * 0.5, s, M.chrome, 12, { bottom: true }); } }, { noShadow: true });
    const f = K.pt(p, -5.05 + 12 * 0.44, -0.055); K.prop('wrench13', [f.x, f.z, PI], (g) => { const L = 1.18; g.box(0, 0.05, 0, 0.055, L, 0.03, M.chrome, { bottom: true }); g.box(0, L + 0.02, 0, 0.13, 0.1, 0.035, M.chrome, { bottom: true }); g.box(0, 0, 0, 0.12, 0.1, 0.035, M.chrome, { bottom: true }); }, { y: 1.87 }); TOOL.x = f.x; TOOL.z = f.z;
    K.sign({ text: 'כלים לפי גודל · להחזיר למקום · תודה', x: p.x, z: p.z - 0.05, y: 3.45, w: 5.4, h: 0.5, yaw: 0, bg: '#3a4149' }); K.put([p.x, p.z - 0.45, 0], 7, 0.7, 0.9, (g) => { g.box(0, 0.84, 0, 7, 0.06, 0.7, M.steel, { bev: 0.01, bottom: true }); for (let i = 0; i < 7; i++) g.box(-3 + i, 0.06, 0.02, 0.94, 0.78, 0.6, M.red, { front: m('drawers', RED, { scale: 0.5 }) }); }); }
  // לוח הזמנים
  K.tv(K.wall('s', 15.8, 0.05), { id: 'times', w: 5, h: 2.8, y: 1.7, px: 640, fps: 1, draw: (g, w, h, t, R) => {
    const slow = R && R.mem.slow; g.fillStyle = '#12181d'; g.fillRect(0, 0, w, h); g.fillStyle = RED; g.fillRect(0, 0, w, h * 0.17); txt(g, 'זמן ממוצע לרכב', w / 2, h * 0.09, h * 0.11, '#fff', 800); const s = 702 - (Math.floor(t / 7) % 5) + (slow ? 211 : 0); txt(g, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, w * 0.74, h * 0.4, h * 0.3, slow ? '#ff6a5a' : '#7df0a4', 900); txt(g, slow ? 'מישהו עצר לדבר עם לקוח' : 'יעד: 11:00', w * 0.74, h * 0.62, h * 0.075, '#a9b6c0', 600, 'center', w * 0.44); txt(g, 'חיוכים היום: 0', w * 0.74, h * 0.76, h * 0.085, '#ffd27a', 700); for (let i = 0; i < 8; i++) { const v = 0.35 + 0.5 * Math.abs(Math.sin(i * 2.1 + Math.floor(t) * 0.13)); g.fillStyle = '#26323b'; g.fillRect(w * 0.05, h * (0.24 + i * 0.09), w * 0.4, h * 0.06); g.fillStyle = v > 0.75 ? '#ff6a5a' : '#4db6e2'; g.fillRect(w * 0.05, h * (0.24 + i * 0.09), w * 0.4 * v, h * 0.06); txt(g, String(i + 1), w * 0.485, h * (0.27 + i * 0.09), h * 0.07, '#dfe6ea', 700); } g.fillStyle = '#26323b'; g.fillRect(0, h * 0.97, w, 3);
  } });
  // המכולה: צבע חדש, ומתחתיו סמל ישן
  { const x = 19, z = -20.2, L = 7.2, h = 2.7, side = m('flat', '#cfd5d9'); K.put([x, z, 0], L, 2.5, h, (g) => { g.box(0, 0.12, 0, L, h - 0.12, 2.5, side); g.box(0, 0, 0, L - 0.1, 0.12, 2.4, M.dark); for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(s * (L / 2 - 0.08), 0, q * 1.2, 0.2, h + 0.05, 0.2, m('flat', '#a81f1f')); for (const y of [0.05, h - 0.1]) g.box(0, y, -1.24, L, 0.16, 0.1, m('flat', '#a81f1f')); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.box(s * (L / 2 + 0.02), 0.25, -1.05 + i * 0.26, 0.05, h - 0.45, 0.13, side); });
    K.screen({ id: 'eagle', x, z: z - 1.262, y: 0.24, w: L - 0.34, h: h - 0.36, yaw: 0, px: 1024, fps: 0.2, draw: containerSide }); K.sign({ text: 'לא לגעת — הנהלה בלבד', x: x + 1.9, z: z - 1.29, y: 0.42, w: 1.9, h: 0.34, yaw: 0, bg: '#e7b92f', fg: '#20262c' });
    K.put([x + 4.4, z - 0.6, 0], 0.7, 0.7, 0.9, (g) => { for (let i = 0; i < 3; i++) g.cyl(-0.18 + (i % 2) * 0.36, i > 1 ? 0.3 : 0, i > 1 ? 0 : 0.05, 0.15, 0.15, 0.3, m('metal', '#dfe4e8', { gloss: 0.6 }), 14, { top: m('flat', i > 1 ? '#cfd5d9' : RED) }); }); K.prop('scraper', [x - 1.4, z - 1.36, 0], (g) => { g.box(0, 0.12, 0, 0.04, 0.16, 0.03, m('veneer', '#8a5a33'), { bottom: true }); g.box(0, 0, 0, 0.12, 0.13, 0.008, M.steel, { bottom: true }); }, { y: 1.0 }); }
  K.sign({ text: 'מהר · נקי · בשקט', x: -3.4, z: -40.88, y: 5.9, w: 11, h: 1.15, yaw: PI, bg: RED, k: 0.95, px: 500 }); K.sign({ text: 'מגה־מוטורס', x: 0.4, z: -17.12, y: 5, w: 8.6, h: 1.5, yaw: 0, bg: '#eef1f3', fg: RED, k: 0.95, px: 500 });
  // שער הגלילה אל החצר
  { const p = K.wall('w', 7.6, 0.02); K.put(p, 0, 0, 0, (g) => { g.plane(0, 0, -0.0, 5, 4.2, m('flat', '#ffffff', { kind: 1 })); for (const s of [-1, 1]) g.box(s * 2.62, 0, -0.08, 0.24, 4.5, 0.3, M.hazard); g.box(0, 4.2, -0.12, 5.5, 0.55, 0.4, M.dark, { bottom: true }); }); K.prop('gate', [p.x + 0.08, p.z, p.yaw], (g) => { g.plane(0, 0, 0, 5, 4.25, m('roller', '#c4ccd2')); g.box(0, 0, -0.02, 5, 0.12, 0.06, M.red, { bottom: true }); }); K.sign({ text: 'יציאה לחצר', x: p.x + 0.4, z: p.z, y: 4.3, w: 2.2, h: 0.4, yaw: H2, bg: RED }); GATE.z = p.z; }
  // מדפי החלקים והלוקרים
  for (let i = 0; i < 3; i++) K.rackShelf([26.4, -24.6 - i * 2.3, -H2], { w: 2.2, h: 2.9, n: 5, color: '#8f1d1c', fill: ['#e7ebed', '#c8312b', '#9aa4ac'] }); K.shelf(K.wall('s', 37.4, 0.24), { kind: 'lockers', w: 3.2, color: '#8b97a1' });
  // צינורות וקורות
  g0.at(0, 0, 0, 0); for (const z of [-24, -33.4]) { g0.box(0, 8.2, z, 53.8, 0.5, 0.2, M.red, { bottom: true, ao: 1 }); } g0.rod([-26.8, 7.7, -39.6], [26.8, 7.7, -39.6], 0.28, M.steel, 10); for (let i = 0; i < 8; i++) { g0.rod([BAY(i) + 2.2, 7.6, -39.4], [BAY(i) + 2.2, 2.6, -39.4], 0.03, i % 2 ? m('flat', '#e7b92f') : M.dark, 6); g0.cyl(BAY(i) + 2.2, 5.4, -39.4, 0.24, 0.24, 0.3, M.red, 12, { bottom: true }); }
}
const TOOL = {}, GATE = {};
/** דופן המכולה: צבע לבן טרי עם "מגה", ומתחתיו — נשר ועוגן ישנים. R.mem.scratch 0..3 — כמה התגלה */
function containerSide(g, w, h, t, R) {
  const k = (R && R.mem.scratch) || 0, rib = (x0, x1, a, b) => { for (let x = 0, i = 0; x < w; x += w / 34, i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(x, 0, w / 34 + 1, h); } void x0; void x1; };
  // השכבה הישנה: כחול ים דהוי, נשר מעל עוגן, ושם מחוק
  rib(0, w, '#294a5e', '#23404f'); const cx = w * 0.64, cy = h * 0.5, s = h * 0.38; g.strokeStyle = g.fillStyle = '#c9a552'; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = s * 0.13; g.beginPath(); g.moveTo(cx, cy - s * 0.2); g.lineTo(cx, cy + s * 0.95); g.stroke(); g.beginPath(); g.arc(cx, cy + s * 0.32, s * 0.62, 0.25, PI - 0.25); g.stroke(); for (const q of [-1, 1]) { g.beginPath(); g.moveTo(cx + q * s * 0.78, cy + s * 0.28); g.lineTo(cx + q * s * 0.62, cy + s * 0.62); g.lineTo(cx + q * s * 0.4, cy + s * 0.42); g.closePath(); g.fill(); } g.beginPath(); g.moveTo(cx - s * 0.34, cy + s * 0.12); g.lineTo(cx + s * 0.34, cy + s * 0.12); g.stroke();
  for (const q of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy - s * 0.62); g.bezierCurveTo(cx + q * s * 0.5, cy - s * 1.15, cx + q * s * 1.1, cy - s * 1.1, cx + q * s * 1.65, cy - s * 0.72); for (let i = 0; i < 5; i++) { g.lineTo(cx + q * s * (1.45 - i * 0.25), cy - s * (0.42 - i * 0.02)); g.lineTo(cx + q * s * (1.32 - i * 0.25), cy - s * (0.58 - i * 0.03)); } g.lineTo(cx, cy - s * 0.1); g.closePath(); g.fill(); }
  g.beginPath(); g.ellipse(cx, cy - s * 0.42, s * 0.2, s * 0.42, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(cx + s * 0.05, cy - s * 0.92, s * 0.17, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(cx + s * 0.18, cy - s * 0.98); g.lineTo(cx + s * 0.42, cy - s * 0.86); g.lineTo(cx + s * 0.17, cy - s * 0.82); g.fill(); g.fillStyle = '#23404f'; g.beginPath(); g.arc(cx + s * 0.09, cy - s * 0.95, s * 0.035, 0, 6.3); g.fill();
  // הצבע החדש: שכבה נפרדת עם "חורים" במקומות שהתקלפו
  const c = containerSide.cv || (containerSide.cv = document.createElement('canvas')); c.width = w; c.height = h; const q = c.getContext('2d'); { const o = g; g = q; rib(0, w, '#c3cacf', '#aeb6bc'); g = o; } logo(q, w * 0.2, h * 0.42, h * 0.2, '#b3231f'); txt(q, 'מגה־מוטורס', w * 0.2, h * 0.76, h * 0.13, '#b3231f', 900);
  q.globalCompositeOperation = 'destination-out'; let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const hole = (x, y, r) => { q.beginPath(); for (let i = 0; i <= 11; i++) { const a = (i / 11) * 6.283, d = r * (0.6 + rnd() * 0.55); q.lineTo(x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d); } q.closePath(); q.fill(); };
  hole(cx - s * 1.1, cy - s * 0.72, s * 0.34); hole(cx + s * 0.1, cy - s * 0.9, s * 0.3); hole(cx + s * 0.45, cy + s * 0.62, s * 0.33); hole(cx - s * 0.62, cy + s * 0.42, s * 0.2); for (let i = 0; i < 16; i++) hole(cx + (rnd() - 0.5) * s * 4, cy + (rnd() - 0.5) * s * 2.2, s * (0.03 + rnd() * 0.06));
  if (k > 0) { hole(cx + s * 0.75, cy - s * 0.7, s * 0.5); hole(cx - s * 0.1, cy - s * 0.35, s * 0.42); } if (k > 1) { hole(cx, cy + s * 0.45, s * 0.6); hole(cx - s * 0.75, cy - s * 0.55, s * 0.5); hole(cx + s * 1.3, cy - s * 0.6, s * 0.4); } if (k > 2) { hole(cx, cy, s * 1.05); hole(cx - s * 1.35, cy - s * 0.7, s * 0.4); hole(cx - s * 0.5, cy + s * 0.6, s * 0.5); hole(cx + s * 0.55, cy + s * 0.5, s * 0.5); }
  g.drawImage(c, 0, 0); g.fillStyle = 'rgba(20,28,34,.16)'; g.fillRect(0, 0, w, h);
}

// ---------- המדרגות וההנהלה ----------
const RAILS = [[6.68, -11.98, 17.4, -11.98], [6.68, -14.72, 6.68, -11.98], [6.68, -14.72, 15.75, -14.72]], MINIS = [['oldpickup', '#6d7f5a', 'הדגם הראשון', 8.4], ['muscle', '#d8a21c', 'הדגם שלא נמכר', 10.8], ['bus', '#c8312b', 'האוטובוס של ההנהלה', 13.2]];
/** מעקות היציע וארונות הדגמים — מצוירים עם האולם (כדי שיראו אותם גם מלמטה); ההתנגשויות שלהם — ב-landing */
function gallery(K) {
  const g = K.G;
  for (const [x0, z0, x1, z1] of RAILS) { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = Math.round(L / 1.5); g.at(0, 0, 0, UP); g.rod([x0, 1.04, z0], [x1, 1.04, z1], 0.032, M.steel, 8); for (let i = 0; i <= n; i++) { const t = i / n; g.box(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, 0.045, 1.02, 0.045, M.steel); } K.glass((x0 + x1) / 2, UP + 0.08, (z0 + z1) / 2, L - 0.04, 0.88, a); }
  for (const [, , name, x] of MINIS) { K.put([x, -14.4, PI], 0, 0, 0, (q) => { q.box(0, 0, 0, 0.95, 0.88, 0.5, M.white, { bev: 0.015 }); q.box(0, 0.88, 0, 0.87, 0.02, 0.44, M.dark); q.box(0, 0.02, -0.255, 0.95, 0.04, 0.01, M.red); for (const s of [-1, 1]) for (const z of [-1, 1]) q.box(s * 0.455, 0.88, z * 0.235, 0.018, 0.5, 0.018, M.chrome); q.box(0, 1.38, 0, 0.93, 0.02, 0.49, M.chrome, { bottom: true }); }, { y: UP }); for (const s of [-1, 1]) K.glass(x, UP + 0.9, -14.4 + s * 0.235, 0.9, 0.47, 0); K.sign({ text: name, x, z: -14.142, y: UP + 0.6, w: 0.7, h: 0.16, yaw: PI, bg: '#23282e' }); }
  g.at(0, 0, 0, 0);
}
function landing(K) {
  K.solid(12, -16.95, 11, 0.1, 0, 3, { noShadow: true }); for (const [x0, z0, x1, z1] of RAILS) K.solid((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0), 0.06, Math.atan2(z1 - z0, x1 - x0), 1.1, { noShadow: true });
  MINIS.forEach(([type, color, , x], i) => { K.solid(x, -14.4, 0.95, 0.5, 0, 1.45); K.prop('mini' + i, [x, -14.4, PI + 0.9], (q) => { carInto(q, type, { color, lod: 1, scale: type === 'bus' ? 0.062 : 0.12 }); }, { y: 0.905 }); });
  K.bench([10, -12.45, PI], { n: 3, color: '#e9ecee' }); K.plant([7.2, -14.1, 0], { s: 1.1, pot: '#ffffff' });
}
function office(K) {
  const g0 = K.G;
  // השולחן הענק והריק
  K.put([23.2, -10.5, -H2], 3.4, 1.15, 0.78, (g) => { const t = m('veneer', '#2a2220', { gloss: 0.9 }); g.box(0, 0.7, 0, 3.4, 0.08, 1.15, t, { bev: 0.015, bottom: true }); for (const s of [-1, 1]) g.box(s * 1.35, 0, 0, 0.12, 0.7, 0.95, M.chrome); g.box(0, 0.18, -0.2, 2.6, 0.5, 0.04, t); g.box(0, 0.66, -0.56, 3.3, 0.03, 0.02, M.redLed, { bottom: true }); });
  // הכיסא הגבוה, מאחור
  K.put([25.75, -10.5, -H2], 0.72, 0.7, 1.5, (g) => { const c = m('leather', '#8f1d1c', { gloss: 0.5 }); for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.rod([0, 0.1, 0], [Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32], 0.025, M.chrome, 6); } g.cyl(0, 0.1, 0, 0.035, 0.035, 0.4, M.chrome, 8); g.box(0, 0.48, 0, 0.64, 0.13, 0.6, c, { bev: 0.05, bottom: true }); g.box(0, 0.6, 0.28, 0.64, 1.15, 0.12, c, { bev: 0.06 }); g.box(0, 1.3, 0.2, 0.44, 0.2, 0.08, c, { bev: 0.04 }); for (const s of [-1, 1]) g.box(s * 0.34, 0.68, 0.02, 0.07, 0.05, 0.42, M.chrome, { bottom: true }); });
  // כיסאות המבקרים: נמוכים מדי
  for (const z of [-11.3, -9.7]) K.put([21, z, H2], 0.52, 0.52, 0.32, (g) => { const c = m('leather', '#d3d8db'); g.box(0, 0.22, 0, 0.5, 0.09, 0.5, c, { bev: 0.03, bottom: true }); g.box(0, 0.3, 0.23, 0.5, 0.3, 0.06, c, { bev: 0.03 }); for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(s * 0.21, 0, q * 0.21, 0.03, 0.22, 0.03, M.chrome); });
  K.rug(22.4, -10.5, 5.2, 4.6, { tex: 'carpet', color: '#9aa2a8' });
  // דגם המגדלור בארון זכוכית
  K.put([19, -6.9, 0], 1.1, 1.1, 2.2, (g) => { g.box(0, 0, 0, 1.1, 0.72, 1.1, m('veneer', '#3a2c27', { gloss: 0.6 }), { bev: 0.02 }); g.box(0, 0.3, -0.56, 0.5, 0.14, 0.01, m('metal', '#c9a552', { gloss: 0.9 })); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.52, 0.72, b * 0.52, 0.03, 1.5, 0.03, M.chrome); g.box(0, 2.2, 0, 1.08, 0.04, 1.08, M.chrome, { bottom: true });
    const rock = m('stone', '#77706a'), sea = m('flat', '#2b6c8a', { gloss: 0.9 }); g.box(0, 0.72, 0, 1.0, 0.03, 1.0, sea); g.ball(0, 0.73, 0, 0.36, 0.13, 0.33, rock, 9, 6); g.ball(0.2, 0.73, 0.14, 0.18, 0.09, 0.18, rock, 8, 5); g.ball(-0.24, 0.73, -0.1, 0.15, 0.08, 0.16, rock, 8, 5);
    for (let k = 0; k < 6; k++) { const a = 0.165 - k * 0.012; g.cyl(0, 0.84 + k * 0.135, 0, a, a - 0.012, 0.136, m('plaster', k % 2 ? '#c23a30' : '#f3f1ea'), 18); } g.cyl(0, 1.65, 0, 0.15, 0.15, 0.025, M.dark, 18, { bottom: true }); hoop(g, 0, 1.74, 0, 0.145, 0.004, M.dark, 16); for (let k = 0; k < 10; k++) { const a = k * 0.628; g.rod([Math.cos(a) * 0.145, 1.67, Math.sin(a) * 0.145], [Math.cos(a) * 0.145, 1.74, Math.sin(a) * 0.145], 0.003, M.dark, 3); } g.cyl(0, 1.675, 0, 0.03, 0.03, 0.12, m('flat', '#6d6a5c'), 10); for (let k = 0; k < 6; k++) { const a = k * 1.047; g.rod([Math.cos(a) * 0.09, 1.675, Math.sin(a) * 0.09], [Math.cos(a) * 0.09, 1.82, Math.sin(a) * 0.09], 0.005, M.dark, 4); } g.cyl(0, 1.82, 0, 0.12, 0.02, 0.1, m('flat', '#a81f1f'), 16, { bottom: true }); g.ball(0, 1.94, 0, 0.018, 0.018, 0.018, M.chrome, 8, 6); g.box(0.24, 0.84, 0.12, 0.12, 0.09, 0.1, m('plaster', '#efe6d2')); g.box(0.24, 0.93, 0.12, 0.14, 0.04, 0.12, m('flat', '#a5572b'), { bev: 0.03 }); });
  for (const [x, z, y] of [[19, -7.42, 0], [19, -6.38, 0], [18.48, -6.9, H2], [19.52, -6.9, H2]]) K.glass(x, 0.76, z, 1.02, 1.42, y);
  K.prop('modellamp', [19, -6.9, 0], (g) => { g.cyl(0, 1.7, 0, 0.055, 0.055, 0.1, m('flat', '#fff0b0', { glow: 1 }), 12, { bottom: true }); for (const s of [-1, 1]) { const a = [0, 1.75, s * 0.05], e = [[-0.05, 1.8, s * 0.48], [0.05, 1.8, s * 0.48], [0.05, 1.7, s * 0.48], [-0.05, 1.7, s * 0.48]], q = m('flat', '#ffe9a0', { glow: 1 }); for (let k = 0; k < 4; k++) { const b = e[k], c = e[(k + 1) % 4]; both(g, a, b, c, a, [0, 1, 0], q); both(g, a, b, c, a, [0, -1, 0], q); } } });
  K.sign({ text: 'המגדלור · לפני שכבה', x: 19, z: -7.47, y: 0.31, w: 0.48, h: 0.12, yaw: 0, bg: '#c9a552', fg: '#2a2220' });
  // הכספת, המפה, מזנון האספרסו
  K.put([26.2, -16.2, -H2 - 0.0], 0.9, 0.85, 1.5, (g) => { const c = m('metal', '#4a525a', { gloss: 0.6 }); g.box(0, 0, 0, 0.9, 1.5, 0.8, c, { bev: 0.03 }); g.box(0, 0.12, -0.41, 0.74, 1.26, 0.04, m('metal', '#5f6973', { gloss: 0.7 })); g.ball(-0.08, 0.86, -0.45, 0.09, 0.09, 0.04, M.chrome, 14, 6); for (let k = 0; k < 3; k++) { const a = k * 2.094; g.rod([0.2, 0.6, -0.48], [0.2 + Math.cos(a) * 0.13, 0.6 + Math.sin(a) * 0.13, -0.48], 0.014, M.chrome, 6); } });
  { const p = K.wall('n', 4.6, 0.02); K.put(p, 0, 0, 0, (g) => { g.box(0, 1.1, 0, 4.0, 1.95, 0.05, m('veneer', '#2a2220', { gloss: 0.5 }), { bottom: true, ao: 1 }); }); const f = K.pt(p, 0, -0.03); K.sign({ x: f.x, z: f.z, y: 1.17, w: 3.86, h: 1.82, yaw: PI, px: 760, draw: cityMap }); K.put(p, 0, 0, 0, (g) => { for (const [u, v] of PINS) { const x = -((u - 0.5) * 3.86), y = 1.17 + (1 - v) * 1.82; g.rod([x, y, -0.03], [x, y + 0.03, -0.1], 0.005, M.chrome, 4); g.ball(x, y + 0.035, -0.115, 0.028, 0.028, 0.028, m('flat', '#ff3a2c', { glow: 0.5 }), 10, 7); } }); }
  { const p = K.wall('n', 4.6, 0.24); K.put(p, 3.4, 0.46, 0.8, (g) => { g.box(0, 0.08, 0, 3.4, 0.7, 0.44, m('veneer', '#3a2c27', { gloss: 0.6 }), { bev: 0.01 }); g.box(0, 0.78, 0, 3.44, 0.03, 0.48, m('marble', '#ece9e4')); for (let i = 1; i < 5; i++) g.box(-1.7 + i * 0.68, 0.12, -0.222, 0.01, 0.62, 0.006, M.chrome); g.box(1.2, 0.81, 0.02, 0.36, 0.4, 0.34, M.red, { bev: 0.04 }); g.box(1.2, 1.0, -0.16, 0.22, 0.05, 0.08, M.chrome, { bottom: true }); g.box(1.2, 0.815, -0.17, 0.26, 0.02, 0.12, M.chrome); for (let i = 0; i < 4; i++) { g.cyl(0.8 - i * 0.12, 0.81, 0, 0.03, 0.04, 0.07, M.white, 10); } g.box(-1.0, 0.81, 0.05, 0.34, 0.24, 0.2, m('books', '#ffffff')); g.ball(-0.35, 0.95, 0.02, 0.13, 0.13, 0.13, m('flat', '#c9a552', { gloss: 0.9 }), 14, 9); g.cyl(-0.35, 0.81, 0.02, 0.08, 0.04, 0.05, M.dark, 12); }); K.prop('cup', [p.x - 1.2, p.z + 0.2, 0], (g) => { g.cyl(0, 0, 0, 0.07, 0.075, 0.012, M.white, 14, { bottom: true }); g.cyl(0, 0.012, 0, 0.028, 0.042, 0.065, M.white, 12, { top: m('flat', '#3b2214') }); }, { y: 0.835 }); CUP.x = p.x - 1.2; CUP.z = p.z + 0.2; }
  // קיר הלוח מאחורי השולחן: סמל, תמונת אונייה ישנה
  { const p = K.wall('e', 6.3, 0.02), f = K.pt(p, 0, -0.03); K.put(p, 0, 0, 0, (g) => { g.box(0, 1.25, 0, 1.7, 1.25, 0.05, m('metal', '#c9a552', { gloss: 0.7 }), { bottom: true, ao: 1, bev: 0.02 }); }); K.sign({ x: f.x, z: f.z, y: 1.32, w: 1.56, h: 1.1, yaw: -H2, px: 380, draw: oldShip }); const q = K.wall('e', 2.6, 0.03); K.sign({ x: q.x, z: q.z, y: 1.35, w: 1.7, h: 1.0, yaw: -H2, px: 330, bg: '#e9ebec', draw: (g, w, h) => { g.fillStyle = '#1c1f23'; g.fillRect(0, 0, w, h); logo(g, w / 2, h * 0.36, h * 0.24, RED); txt(g, 'תמיד צעד אחד לפני', w / 2, h * 0.78, h * 0.14, '#e9ebec', 700, 'center', w * 0.9); } }); }
  K.plant([26, -5.2 - 1.0, 0], { s: 1.3, pot: '#1c1f23' }); K.plant([18.2, -13.9, 0], { s: 1.1, pot: '#1c1f23' });
  // מה שעל השולחן, והקרטונים של אחרי משימה 25
  K.prop('deskset', [23.2, -10.5, -H2], (g) => { g.box(0.95, 0, -0.2, 0.42, 0.09, 0.07, m('metal', '#c9a552', { gloss: 0.9 }), { bev: 0.02 }); g.box(-0.9, 0, 0.1, 0.24, 0.06, 0.2, M.dark, { bev: 0.02 }); g.rod([-1.02, 0.08, 0.02], [-0.78, 0.08, 0.02], 0.022, M.dark, 6); g.box(0, 0, 0.2, 0.62, 0.012, 0.42, m('leather', '#8f1d1c')); g.box(0, 0.012, 0.2, 0.21, 0.004, 0.3, m('flat', '#ffffff')); g.rod([0.2, 0.02, 0.08], [0.25, 0.02, 0.24], 0.007, m('metal', '#c9a552'), 5); }, { y: 0.78 });
  K.prop('boxes', [23.2, -10.5, -H2], (g) => { const c = m('flat', '#b98a58'), t = m('flat', '#d8b98a'); for (const [x, z, w, h, d, y] of [[-0.9, 0.05, 0.55, 0.36, 0.42, 0.78], [-0.85, 0.08, 0.42, 0.28, 0.36, 1.14], [0.95, -0.05, 0.6, 0.32, 0.44, 0.78], [2.35, 0.1, 0.6, 0.42, 0.5, 0]]) { g.box(x, y, z, w, h, d, c, { bottom: true }); g.box(x, y + h, z, 0.07, 0.004, d + 0.004, t); g.box(x, y + h * 0.35, z - d / 2 - 0.003, 0.2, 0.1, 0.004, M.white); } });
  g0.at(0, 0, 0, 0); hoop(g0, 22.6, 2.75, -10.5, 1.5, 0.035, M.led, 30);
}
const CUP = {};
const PINS = [[0.3, 0.44], [0.45, 0.62], [0.56, 0.3], [0.68, 0.55], [0.38, 0.75], [0.085, 0.3]]; // האחרונה — המגדלור על האי
function cityMap(g, w, h) {
  g.fillStyle = '#9fc4d4'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9e4d6'; g.beginPath(); g.moveTo(w * 0.2, 0); g.bezierCurveTo(w * 0.16, h * 0.3, w * 0.28, h * 0.4, w * 0.22, h * 0.65); g.bezierCurveTo(w * 0.2, h * 0.85, w * 0.36, h * 0.9, w * 0.4, h); g.lineTo(w, h); g.lineTo(w, 0); g.fill(); g.beginPath(); g.ellipse(w * 0.085, h * 0.36, w * 0.035, h * 0.09, 0.3, 0, 6.3); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 5; for (const [a, b, c, d] of [[0.25, 0.2, 1, 0.24], [0.24, 0.5, 1, 0.46], [0.3, 0.78, 1, 0.72], [0.42, 0, 0.46, 1], [0.62, 0, 0.6, 1], [0.8, 0, 0.84, 1]]) { g.beginPath(); g.moveTo(w * a, h * b); g.lineTo(w * c, h * d); g.stroke(); } g.fillStyle = '#cfc8b4'; for (let i = 0; i < 70; i++) { const x = 0.3 + ((i * 37) % 67) / 97, y = 0.05 + ((i * 53) % 89) / 98; g.fillRect(w * x, h * y, 9 + (i % 4) * 4, 8 + (i % 3) * 5); } g.fillStyle = '#a9c79a'; g.fillRect(w * 0.7, h * 0.05, w * 0.08, h * 0.14); g.fillRect(w * 0.5, h * 0.8, w * 0.07, h * 0.13);
  g.strokeStyle = RED; g.lineWidth = 3; g.setLineDash([9, 6]); g.beginPath(); g.arc(w * 0.085, h * 0.34, h * 0.17, 0, 6.3); g.stroke(); g.setLineDash([]); txt(g, 'טורבו סיטי', w * 0.86, h * 0.92, h * 0.085, '#56616b', 800); txt(g, 'למה הוא כבה?', w * 0.095, h * 0.62, h * 0.06, '#a51f1b', 700); g.strokeStyle = '#56616b'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
}
function oldShip(g, w, h) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d8c79c'); gr.addColorStop(1, '#a98f60'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#6b5a3c'; g.fillRect(0, h * 0.72, w, h * 0.28); g.strokeStyle = '#8d7a52'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo((i * 61) % w, h * (0.76 + i * 0.024)); g.lineTo(((i * 61) % w) + w * 0.16, h * (0.76 + i * 0.024)); g.stroke(); } g.fillStyle = '#3d3020'; g.beginPath(); g.moveTo(w * 0.2, h * 0.62); g.lineTo(w * 0.82, h * 0.62); g.lineTo(w * 0.73, h * 0.78); g.lineTo(w * 0.29, h * 0.78); g.fill(); g.fillRect(w * 0.36, h * 0.14, 4, h * 0.5); g.fillRect(w * 0.6, h * 0.1, 4, h * 0.54); g.fillStyle = '#efe4c4'; for (const [x, y, s] of [[0.37, 0.2, 1], [0.61, 0.16, 1.12]]) for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(w * x, h * (y + k * 0.2)); g.quadraticCurveTo(w * (x + 0.2 * s), h * (y + 0.09 + k * 0.2), w * x, h * (y + 0.18 + k * 0.2)); g.fill(); } txt(g, '״הנשר״', w * 0.5, h * 0.91, h * 0.1, '#efe4c4', 700);
}

// ---------- האנשים ----------
function people(R) {
  const L = [
    { id: 'sale1', look: LOOKS.sale1, room: 'hall', at: [5.7, -6.1, -2.5], name: 'איש המכירות', lines: ['ברוך הבא למגה. בבקשה לנשום בעדינות, הרצפה חדשה.', 'הדגם האדום? מאפס למאה לפני שאתה מוצא את הארנק.', 'אצלנו לא שואלים כמה זה עולה. אצלנו שואלים כמה תשלומים.'] },
    { id: 'sale2', look: LOOKS.sale2, room: 'hall', roam: [[-16.6, -4.2, -0.4], [-17.6, -9.6, -H2], [-8.2, -12.6, 0.6]], wait: [6, 11], name: 'איש המכירות', lines: ['ברכב הזה כל כפתור מחובר לעוד כפתור.', 'טורבו? אה, המוסך ההוא עם השלט. חמודים.'] },
    { id: 'clerk', role: 'clerk', v: 1, room: 'hall', at: [8.8, -2.2, 0], do: 'stand', name: 'פקיד הקבלה', lines: ['יש לך תור? לא? יש לך תור לקבוע תור?', 'המשרד של מר ברק למעלה, במדרגות. לנגב רגליים.'] },
    { id: 'guard', role: 'guard', v: 2, room: 'hall', at: [-12.5, -15.4, PI], name: 'המאבטח', lines: ['אסור לגעת, אסור לצלם, מותר להתפעל.', 'במוסך יש מכולה. אני לא יודע מה זאת. גם אתה לא.'] },
    { id: 'cust1', role: 'elder', v: 1, room: 'hall', at: [-6.4, -5.8, 2.1], name: 'לקוח', lines: ['אני רק בא להסתכל. כבר שנתיים.'] },
    { id: 'cust2', role: 'visitor', v: 2, room: 'hall', at: { x: 22.0, z: -9.95, yaw: PI, sit: true }, name: 'לקוח שמחכה', lines: ['אמרו לי "עוד רגע". זה היה לפני הצהריים.'] },
    { id: 'boy1', role: 'boy', v: 1, room: 'hall', roam: [[-5.6, -4.6, 1.2], [-8.6, -12.4, -1.2], [4.6, -12.2, -0.9]], wait: [4, 8], name: 'ילד', lines: ['אבא, אפשר את האדום? אז אולי את החישוק של האדום?'] },
    { id: 'mechA', look: LOOKS.mech1, room: 'garage', at: [BAY(2) + 0.2, -36.4, PI], do: 'point', name: 'מכונאי 14', lines: ['אצלנו לא אומרים "רעש מוזר". אומרים "קוד 7".'] },
    { id: 'mechB', look: LOOKS.mech2, room: 'garage', roam: [[BAY(0) + 2.6, -34, -H2], [BAY(3), -33.4, 0], [BAY(5) + 2.7, -34, -H2]], wait: [5, 9], name: 'מכונאי 22', lines: ['אסור לנו לשיר בעבודה. ניסיתי בלחש, הלוח שמע.'] },
    { id: 'mechC', look: LOOKS.mech1, room: 'garage', at: [2.8, -19.2, PI], name: 'מכונאי 9', lines: ['מפתח 13 ליד 14 ואחרי 12. ככה אני נרדם בלילה.'] },
    { id: 'mechD', look: LOOKS.mech2, room: 'garage', at: [BAY(7) - 1.9, -36, H2], extra: true, name: 'מכונאי 30', lines: ['שלושים מכונאים, ואף אחד לא זוכר איך קוראים לי.'] },
    { id: 'boss', role: 'clerk', v: 3, room: 'garage', at: [9.6, -20.4, PI], name: 'מנהל המשמרת', lines: ['אחת־עשרה דקות לרכב. שיחה עם הלקוח? זה בתוספת תשלום.'] },
  ];
  if (!gone(R)) L.push({ id: 'gideon', look: LOOKS.gideon, room: 'office', at: [24.5, -10.5, -H2], name: 'גדעון', title: 'מנכ"ל מגה־מוטורס', lines: ['יוסף יהודה. שב, שב. הכיסא נמוך? לא שמתי לב.', 'מהחלון הזה רואים הכול. כמעט הכול.', 'המגדלור? תחביב. אני אוסף דברים שאחרים שכחו.'] });
  return L;
}

// ---------- הפעולות ----------
const stageAct = (i, at) => ({ id: 'spin' + i, room: 'hall', at, r: 1.7, text: () => (S.spin[i] ? 'לעצור את הבמה' : 'לסובב את הבמה'), sub: STAGES[i].name, run: (R) => { S.spin[i] = S.spin[i] ? 0 : 1; R.sfx('click'); if (!S.spin[i] && i === 0) R.say('sale1', 'עצרת אותה בדיוק בצד היפה. טוב, כל הצדדים יפים.'); } });
function actions() {
  return [
    stageAct(0, [-3.4, -4.5]), stageAct(1, [-14.9, -4.4]), stageAct(2, [13, -3.9]),
    { id: 'price', room: 'hall', at: [4.4, -4.6], r: 1.3, text: 'לשאול על המחיר', run: (R) => { const a = R.st; R.people.go('sale1', [a.x + 0.9, a.z + 0.7], () => R.menu('מגה אש · ₪1,450,000', [
      { label: 'לקנות', run: () => { if (R.pay(1450000, 'supercar')) { R.earn(1450000, 'supercar-back'); R.say('sale1', 'רגע, באמת? לא קרה לי אף פעם. קח את הכסף בחזרה, אני צריך לשבת.'); } } },
      { label: 'יש הנחה?', run: () => R.say('sale1', 'יש. אפשר לא לקנות, וזה חוסך מאה אחוז.') },
      { label: 'כמה הוא צורך?', run: () => R.say('sale1', 'דלק? מעט. תשומת לב? המון.') }])); } },
    { id: 'paint', room: 'hall', at: [23.4, -15.5], r: 2, text: 'עמדת הצבעים', sub: 'לצבוע את הרכב שעל הבמה', run: (R) => R.menu('איזה צבע למגה אש?', PAINTS.map((q) => ({ label: q[0], item: { verb: 'לצבוע', art: { car: { type: 'midengine', color: q[1] } } }, run: () => { const a = S.paintNow || lin(STAGES[0].color), b = lin(q[1]); R.mem.paint = q[1]; S.spin[0] = 1; R.sfx('whoosh'); S.paint = { a, b, t: -0.7 }; const c = STAGES[0]; R.shot({ x: c.x + 5.6, y: 2.5, z: c.z + 6.4, fov: 46 }, { x: c.x, y: 0.9, z: c.z }, 4.2, () => R.say('sale1', q[0] === 'אדום מגה' ? 'חזרת לאדום. תמיד חוזרים לאדום.' : `${q[0]}. הרובוט צובע, אנחנו מחייבים.`)); } }))) },
    { id: 'roadster', room: 'hall', at: () => ROAD.out, r: 1.6, text: 'לשבת במגה רוח', when: (R) => !R.st.seated, run: (R) => { R.sfx('doorOpen'); R.sit(ROAD.sit); R.after(0.7, () => R.sfx('doorClose')); return 'ריח של רכב חדש, ושל מחיר חדש'; } },
    { id: 'roadlights', room: 'hall', at: () => ROAD.out, r: 1.6, text: () => (S.lamps ? 'לכבות את האורות' : 'להדליק את האורות'), sub: 'W — לצאת מהרכב', when: (R) => R.st.seated, run: (R) => { lamps(R, !S.lamps); R.sfx('click'); } },
    { id: 'bell', room: 'hall', at: [7.3, -4.2], r: 1.3, text: 'לצלצל בפעמון', run: (R) => { R.sfx('ding'); const b = R.props.bell; R.slide(b, { x: b.position.x, y: 1.05, z: b.position.z }, 0.08, () => R.slide(b, { x: b.position.x, y: 1.08, z: b.position.z }, 0.12)); R.menu('קבלה', [{ label: gone(R) ? 'מה קרה למר ברק?' : 'איפה גדעון ברק?', run: () => { R.people.talk('clerk', true, { x: 17, z: -15 }); R.after(3, () => R.people.talk('clerk', false)); return gone(R) ? 'פקיד הקבלה: "יצא. עם קרטונים. לא ביקש קבלה."' : 'פקיד הקבלה: "למעלה, במדרגות שמימין. הוא כבר יודע שאתה כאן."'; } }, { label: 'איפה המוסך?', run: () => 'פקיד הקבלה: "משמאל, מאחורי דלת הזכוכית. לא לגעת בכלום, גם לא באוויר."' }, { label: 'יש כוס מים?', run: () => 'פקיד הקבלה: "יש. בטופס 6."' }]); } },
    { id: 'coffee', room: 'hall', at: [-10.1, -15.5], r: 1.2, text: 'מכונת הקפה', sub: 'לבעלי כרטיס זהב', run: (R) => { R.sfx('click'); R.alarm(true); R.after(1.6, () => R.alarm(false)); R.say('guard', 'אדוני! רק עם כרטיס זהב.'); } },
    // המוסך
    lift('lift1', 1, 'רכב השטח'), lift('lift2', 4, 'הספורטיבי'),
    { id: 'wash', room: 'garage', at: [BAY(6) + 0.2, -32.4], r: 2, text: 'להפעיל את רובוט השטיפה', when: () => !S.washing, run: (R) => { S.washing = true; const b = R.props.washbot, x = b.position.x, dirty = lin('#8a7a62'), clean = lin('#dfe6ea'); R.sfx('whoosh'); if (S.clean) { S.clean = false; repaint(R.props.washcar, stageCol.washcar.rec, dirty); } S.wash = { t: 0, dirty, clean }; R.slide(b, { x, y: 0, z: -33.7 }, 4, () => R.slide(b, { x, y: 0, z: -39.6 }, 3, () => { S.washing = false; S.clean = true; R.sfx('ding'); R.toast('הרכב נקי. הרובוט מחכה למחמאה', 'info'); })); } },
    { id: 'tool', room: 'garage', at: () => ({ x: TOOL.x, z: TOOL.z - 1.35 }), r: 1.4, text: 'להזיז את מפתח 13', sub: 'רק קצת', when: () => !S.tool, run: (R) => { S.tool = true; const w = R.props.wrench13; R.sfx('clank'); R.slide(w, { x: w.position.x, y: 0.93, z: w.position.z - 0.25 }, 0.5, () => { R.alarm(true); R.mem.slow = true; R.redraw('times'); R.say('mechC', 'מישהו הזיז את 13! אף אחד לא זז!'); R.people.go('mechC', [TOOL.x + 0.7, TOOL.z - 1.3, PI], () => { R.after(0.8, () => { R.sfx('clank'); R.slide(w, { x: TOOL.x, y: 1.87, z: TOOL.z }, 0.7, () => { R.alarm(false); R.say('mechC', 'שלוש־עשרה חזר הביתה. אפשר לנשום.'); R.people.go('mechC', [2.8, -19.2, PI]); R.after(12, () => { S.tool = false; R.mem.slow = false; R.redraw('times'); }); }); }); }, 2.4); }); } },
    { id: 'board', room: 'garage', at: [11.2, -19.4], r: 1.6, text: 'לוח הזמנים', run: (R) => { R.shot({ x: 11.2, y: 2.6, z: -21.6, fov: 50 }, { x: 11.2, y: 3.0, z: -17 }, 2.6, () => R.say('boss', 'היעד אחת־עשרה דקות. מי שמחייך מאבד שלוש שניות.')); } },
    { id: 'container', room: 'garage', at: [17.6, -22.4], r: 1.8, text: () => 'לבדוק את המכולה', sub: 'הצבע מתקלף', run: (R) => { const k = R.mem.scratch || 0; if (k >= 3) { R.shot({ x: 20, y: 1.9, z: -25.4, fov: 46 }, { x: 19.8, y: 1.5, z: -21.4 }, 3); return 'נשר מעל עוגן. סמל ישן מאוד, של אונייה. ומישהו טרח לצבוע מעליו'; } const s = R.props.scraper, x = s.position.x, y = 1.0; R.sfx('click'); R.work(1.6, 'מגרדים בעדינות…', () => { R.mem.scratch = k + 1; R.redraw('eagle'); if (k + 1 >= 3) { R.emit('mega:eagle', {}); R.shot({ x: 20, y: 1.9, z: -25.4, fov: 46 }, { x: 19.8, y: 1.5, z: -21.4 }, 3.4); } R.toast(['מתחת ללבן יש כחול ישן. וכנף', 'כנפיים פרושות, ומשהו שנראה כמו וו', 'נשר מעל עוגן. המכולה הזאת לא הייתה תמיד של מגה־מוטורס'][k], 'info', 4600); }); for (let i = 0; i < 6; i++) R.after(0.1 + i * 0.24, () => R.slide(s, { x: x + (i % 2 ? 0.25 : -0.25) * (i < 5 ? 1 : 0), y: y + (i % 3) * 0.1, z: s.position.z }, 0.22)); } },
    { id: 'gate', room: 'garage', at: () => ({ x: -25.4, z: GATE.z }), r: 1.8, text: () => (S.gate ? 'לסגור את השער' : 'לפתוח את השער'), run: (R) => { S.gate = !S.gate; const g = R.props.gate; R.sfx('clank'); R.slide(g, { x: g.position.x, y: S.gate ? 3.9 : 0, z: g.position.z }, 2.4); } },
    // המשרד
    { id: 'minis', room: 'landing', at: [10.8, -13.5], r: 1.5, text: 'להביט בדגמים', run: (R) => { S.mini = 6; R.sfx('ding', { volume: 0.3 }); R.shot({ x: 10.8, y: UP + 1.55, z: -12.5, fov: 50 }, { x: 10.8, y: UP + 1.05, z: -14.4 }, 3.6, () => R.toast('שלושה דגמים מסתובבים. בגודל הזה הם אפילו זולים')); } },
    { id: 'rail', room: 'landing', at: [15.4, -12.6], r: 1.2, text: 'להביט על האולם', run: view }, { id: 'nameplate', room: 'landing', at: [16.8, -15.8], r: 0.9, text: 'לדפוק בדלת', run: (R) => { R.sfx('click'); R.after(0.35, () => R.sfx('click')); if (gone(R)) return 'אין תשובה. רק הד'; R.after(0.8, () => R.say('gideon', 'פתוח. תמיד פתוח, למי שבא לחתום.')); } },
    { id: 'visitor', room: 'office', at: [21, -11.9], r: 1, text: 'לשבת', sub: 'הכיסא נמוך', when: (R) => !R.st.seated, run: (R) => { R.sit({ x: 21, z: -11.3, yaw: H2, seatH: 0.32, outX: 21, outZ: -12.2 }); if (gone(R)) return 'השולחן ריק. גם מכאן למטה'; R.after(0.8, () => R.say('gideon', 'נוח? יופי. מכאן רואים אותי טוב.')); } },
    { id: 'model', room: 'office', at: [20.1, -8], r: 1.3, text: 'להביט בדגם המגדלור', run: (R) => { S.model = 6; R.sfx('ding', { volume: 0.25 }); R.shot({ x: 19.12, y: UP + 1.75, z: -9.2, fov: 42 }, { x: 19, y: UP + 1.42, z: -6.9 }, 4.6, () => { if (gone(R)) R.toast('הדגם נשאר. הוא מחכה לאור האמיתי'); else R.say('gideon', 'יפה, נכון? נדלק כשמסתכלים עליו. המקורי פחות ממושמע.'); }); } },
    { id: 'map', room: 'office', at: [22.1, -15.2], r: 1.3, text: 'להביט במפה', run: (R) => { R.shot({ x: 22.2, y: UP + 1.95, z: -13.2, fov: 52 }, { x: 22.2, y: UP + 2.0, z: -16.8 }, 4.2, () => R.toast('סיכות אדומות על כל העיר. אחת מהן, מוקפת בעיגול, על האי של המגדלור', 'info', 4800)); } },
    { id: 'espresso', room: 'office', at: [20.4, -15.4], r: 1.1, text: 'קפה', sub: 'הקפה של גדעון', when: () => !S.cup, run: (R) => { S.cup = true; const c = R.props.cup; c.scale.setScalar(1); c.position.set(CUP.x, 0.835, CUP.z); R.work(2, 'המכונה עובדת…', () => { R.slide(c, { x: CUP.x, y: 1.25, z: CUP.z + 0.3 }, 0.6, () => R.carry('cup')); R.after(6, () => { R.carry(null, { at: { x: CUP.x, y: 0.835, z: CUP.z } }); S.cup = false; R.toast('קפה מצוין. חבל', 'info'); }); }, { sfx: 'whoosh' }); } },
    { id: 'desk', room: 'office', at: [22.1, -10.5], r: 0.9, text: () => 'להביט בשולחן', when: (R) => !R.st.seated, run: (R) => (gone(R) ? 'קרטונים. על אחד מהם כתוב "תחביבים"' : 'שולחן ענק, ועליו דף אחד. ריק') },
    { id: 'overlook', room: 'office', at: [18.4, -10.4], r: 1.2, text: 'להביט על האולם', run: view },
  ].map((a) => (typeof a.at === 'function' ? { ...a, at: a.at() } : a));
}
function view(R) { R.shot({ x: 17.1, y: UP + 2.2, z: -10.2, fov: 64 }, { x: 2, y: 0.8, z: -7.8 }, 3.6, () => R.toast('מלמעלה כולם נראים קטנים. אולי בשביל זה הוא בנה כאן משרד')); }
function lift(id, i, name) { return { id, room: 'garage', at: [BAY(i) + 2.3, -33.6], r: 1.8, text: () => (S[id] ? 'להוריד את ' : 'להרים את ') + name, sub: 'תא ' + (i + 1), when: () => !S[id + 'b'], run: (R) => { const p = R.props[id]; S[id] = !S[id]; S[id + 'b'] = true; R.sfx('whoosh'); R.slide(p, { x: p.position.x, y: S[id] ? 1.9 : 0, z: p.position.z }, 3.2, () => { S[id + 'b'] = false; R.sfx('clank'); }); } }; }
function lamps(R, on) { S.lamps = on; R.props.roadlamps.scale.setScalar(on ? 1 : 0.0001); if (S.beam) S.beam.visible = on; }

// ---------- מצב ----------
function start(R) {
  S = { ...S0, spin: [1, 1, 1], lift2: true, extra: 0 };
  R.mem.slow = false; const g = gone(R); R.props.deskset.scale.setScalar(g ? 0.0001 : 1); R.props.boxes.scale.setScalar(g ? 1 : 0.0001); R.props.modellamp.scale.setScalar(0.0001);
  if (R.mem.paint) { S.paintNow = lin(R.mem.paint); repaint(R.props.stage0, stageCol.stage0.rec, S.paintNow); }
  // אלומת הפנסים של הרודסטר: מניפה על הרצפה, תוספתית
  const T = R.THREE, P = [], C = [], I = [], c = Math.cos(ROAD.yaw), s = Math.sin(ROAD.yaw), L = 9, put = (x, z, k) => { P.push(ROAD.x + x * c - z * s, 0.03, ROAD.z + x * s + z * c); C.push(k, k * 0.93, k * 0.78); };
  for (const sx of [-1, 1]) { const n = 12, m0 = 8, b = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m0; j++) { const t = i / n, u = (j / m0) * 2 - 1; put(sx * 0.62 + u * (0.25 + t * 2.1) + sx * t * 0.35, -2.1 - t * L, 0.55 * (1 - t) ** 1.6 * (1 - u * u) * Math.min(1, t * 8)); } for (let i = 0; i < n; i++) for (let j = 0; j < m0; j++) { const a = b + i * (m0 + 1) + j; I.push(a, a + 1, a + m0 + 1, a + 1, a + m0 + 2, a + m0 + 1); } }
  const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(C, 3)); ge.setIndex(I);
  const me = new T.Mesh(ge, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide })); me.name = 'mega-beam'; me.frustumCulled = false; me.layers.mask = R.props.roadlamps.layers.mask; me.userData.shadow = false; me.userData.tcShadowSet = true; R.props.roadlamps.parent.add(me); S.beam = me; lamps(R, false);
}
function step(R, dt) {
  STAGES.forEach((s, i) => { const o = R.props[s.id]; S.v = S.v || [0, 0, 0]; const want = S.spin[i] * s.v * (i === 0 && S.paint ? 3 : 1); S.v[i] += (want - S.v[i]) * Math.min(1, dt * 1.6); o.rotation.y += S.v[i] * dt; });
  if (S.paint) { const p = S.paint; p.t += dt; const k = sm(0, 2, p.t); if (p.t > 0 && (S.extra = (S.extra + 1) % 4) === 0 || k >= 1) { S.paintNow = p.a.map((v, i) => v + (p.b[i] - v) * k); repaint(R.props.stage0, stageCol.stage0.rec, S.paintNow); } if (k >= 1) S.paint = null; }
  if (S.wash) { const w = S.wash; w.t += dt; const k = sm(0.6, 3.6, w.t); if ((S.extra = (S.extra + 1) % 5) === 0 || k >= 1) repaint(R.props.washcar, stageCol.washcar.rec, w.dirty.map((v, i) => v + (w.clean[i] - v) * k)); if (k >= 1) S.wash = 0; }
  if (S.mini > 0) S.mini -= dt; for (let i = 0; i < 3; i++) R.props['mini' + i].rotation.y += dt * (S.mini > 0 ? 1.4 : 0.12);
  if (S.model > 0) { S.model -= dt; const o = R.props.modellamp; o.scale.setScalar(S.model > 0 ? 1 : 0.0001); o.rotation.y += dt * 1.5; }
}
// דמויות בקומה השנייה דרך הזכוכית: גדעון נראה מהאולם, והאולם נראה מהמשרד (הערכה מציירת רק את הקומה של יוסף)
function frame(R, dt) {
  const si = R.st.si, rm = R.room(); if (si === 0 && rm !== 'hall') return;
  for (const P of R.people.list) { if (P.si === si || P.hidden || (P.si === 0 && P.room !== 'hall')) continue; P.holder.visible = true; P.holder.position.set(P.x, P.y, P.z); P.holder.rotation.set(0, -P.yaw, 0); if (P.lod !== 1) { P.lod = 1; P.b.setLod(1); } P.fAcc = (P.fAcc || 0) + dt; if (P.fAcc > 0.09) { P.anim.update(Math.min(0.1, P.fAcc)); P.anim.apply(); P.fAcc = 0; } }
}
function stop() { if (S.beam) { S.beam.removeFromParent(); S.beam.geometry.dispose(); S.beam.material.dispose(); S.beam = null; } }
