// מלון המפרש — כל החוץ והלובי שרואים מבעד לזכוכית (בקשת הבעלים 23.12: "אין לו כניסה אמיתית, והליכה על הגשר שלו
// נופלים למים, ואין לו חלונות ופנים"). קודם: משולש עם בד לבן אטום, גשר ואי מצוירים בלבד.
//   · 38 קומות מכל צד: זכוכית, מרפסת, מעקה וקורה לבנה לכל קומה; המפרש הלבן — רצועה באמצע החזית, חלונות משני צדיו.
//   · האי והגשר — סיפונים (env.addDeck) עם מעקות שעוצרים רכב; ברגל — שפת המים עוצרת (player/index.js).
//   · לובי זכוכית אמיתי במקום: אותה רצפה, אותו גובה. נכנסים בהליכה רגילה, הדלתות נפתחות לבד. אין מעבר מסך ואין טעינה.
// ציור: רשת קרובה אחת (מבנה + לובי) או רשת רחוקה אחת, הדלתות (רק ליד), והבד. הכול בחומר החזיתות של העיר — בלי תוכנית חדשה.
import * as THREE from 'three';
import { Geo, col, mixCol } from '../geo.js';
import { K, U } from '../materials.js';
import { offsetRing } from '../buildings.js';
import { FONT } from '../brands.js';
import { HOTEL, LOBBY, FLOORS, floorY, outline, front, isFront, bridgeAt, section } from './hotel_plan.js';
import { addDry } from '../../../shared/dry.js';

const PL = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], DOORG = [K.GLASS, 7510, 3.4, 1];
const FAR = 420, DOOR_FAR = 150;
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const C = {
  white: col('#F6F4EE'), edge: col('#FFFFFF'), under: col('#DDE3E4'), rail: col('#D3E9EA'), glass: col('#8FC9D6'), fin: col('#EDEBE4'),
  sand: col('#CBB88E'), stone: col('#D8CBAE'), warm: col('#FFD9A0'), brass: col('#C9A45A'), dark: col('#2C3A42'), teal: col('#1E8C96'),
  leaf: col('#3E7D45'), leafL: col('#5C9C4E'), trunk: col('#8A6A48'), water: col('#4FC3CF'), wood: col('#9A6B42'), woodD: col('#6B482C'),
};

export function buildSailHotel({ env: env0, ctx }) {
  // רכבים בודקים רק מכשולים עם rail:true, ולפי מזהה ייחודי (vehicles/index.js queryExtra — מטמון לפי id)
  let nBox = 0;
  const env = { ...env0, addCollider: (b, ring) => env0.addCollider({ ...b, id: b.id + ':' + nBox++, rail: true }, ring) };
  const { Y, H, G, FL, Z, I, R, bridge: B, door: D } = HOTEL;
  const near = new Geo(65536), far = new Geo(8192);
  const tile = env.geo(I[0], I[1], 'walls'), ground = env.geo(I[0], I[1], 'ground');

  // ---------- עזרי ציור ----------
  // מרובע אנכי על הקטע a→b (טבעת חיובית): פונה החוצה; inv — פנימה
  const vq = (g, a, b, y0, y1, c, par, u = [0, 1], v = [0, 1], inv = false, a2 = a, b2 = b) => {
    const L = len(a, b) || 1, s = inv ? -1 : 1, n = [(s * (b[1] - a[1])) / L, 0, (-s * (b[0] - a[0])) / L];
    const p = [[b[0], y0, b[1]], [a[0], y0, a[1]], [a2[0], y1, a2[1]], [b2[0], y1, b2[1]]];
    const f = [[u[1], v[0]], [u[0], v[0]], [u[0], v[1]], [u[1], v[1]]];
    if (!inv) g.quad(p[0], p[1], p[2], p[3], n, c, f[0], f[1], f[2], f[3], par);
    else g.quad(p[1], p[0], p[3], p[2], n, c, f[1], f[0], f[3], f[2], par);
  };
  // רצועה אופקית בין שתי טבעות (o — חיצונית, i — פנימית), פונה למעלה או למטה
  const hq = (g, i0, i1, o1, o0, y, c, up, par = PL) => {
    const p = [[i0[0], y, i0[1]], [i1[0], y, i1[1]], [o1[0], y, o1[1]], [o0[0], y, o0[1]]], z = [0, 0];
    // הכיוון לפי הסימן של המכפלה — לא תלוי בסדר הנקודות שהתקבל
    const ny = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]);
    const q = ny > 0 === up ? p : [p[3], p[2], p[1], p[0]];
    g.quad(q[0], q[1], q[2], q[3], [0, up ? 1 : -1, 0], c, z, z, z, z, par);
  };

  // ---------- 1. הקומות ----------
  const inSail = (j) => isFront(j) && j - HOTEL.NS >= 5 && j - HOTEL.NS < 9; // המפרש מכסה את ארבעת המקטעים האמצעיים
  const N = outline(0).length;
  const bays = Array.from({ length: N }, (_, j) => { const a = outline(G); return Math.max(1, Math.round(len(a[j], a[(j + 1) % N]) / 1.9)); });
  let ring = outline(G), ringO = offsetRing(ring, 1.2);
  for (let k = 0; k < FLOORS; k++) {
    const y = floorY(k), h = y - Y, up = outline(h + FL), upO = offsetRing(up, 1.2);
    const lampFloor = k % 5 === 0;
    for (let j = 0; j < N; j++) {
      const j2 = (j + 1) % N, a = ring[j], b = ring[j2], ao = ringO[j], bo = ringO[j2];
      vq(near, a, b, y, y + FL, C.glass, [K.CURTAIN, 7501, FL, 1], [j * 8, j * 8 + bays[j]], [k * FL, k * FL + FL], false, up[j], up[j2]);
      if (inSail(j) && k > 1) continue;
      vq(near, ao, bo, y - 0.32, y + 0.12, C.edge, PL);
      vq(near, ao, bo, y + 0.12, y + 1.02, C.rail, PL);
      hq(near, a, b, bo, ao, y - 0.32, C.under, false);
      hq(near, a, b, bo, ao, y + 0.02, C.sand, true);
      if (lampFloor) vq(near, offsetRing(ring, 1.24)[j], offsetRing(ring, 1.24)[j2], y - 0.24, y - 0.04, C.warm, LAMP);
      // מחיצה בין מרפסות (כל מקטע שני) — נותנת עומק וצל
      if (j % 2 === 0) {
        const p = [a[0], a[1]], q = ao, r = upO[j], s = up[j];
        vq(near, p, q, y, y + FL - 0.32, C.fin, PL, [0, 1], [0, 1], false, s, r); vq(near, p, q, y, y + FL - 0.32, mul(C.fin, 0.82), PL, [0, 1], [0, 1], true, s, r);
      }
    }
    ring = up; ringO = upO;
  }
  // הגרסה הרחוקה: אותה צורה, הקומות מצוירות בשיידר (פסים אטומים לסירוגין)
  const nF = 13;
  for (let k = 0; k < nF; k++) {
    const h0 = k ? G + ((H - G) * (k - 1)) / (nF - 1) : 0, h1 = G + ((H - G) * k) / (nF - 1), a = offsetRing(outline(h0), 0.6), b = offsetRing(outline(h1), 0.6);
    for (let j = 0; j < N; j++) { const j2 = (j + 1) % N; vq(far, a[j], a[j2], Y + h0, Y + h1, k ? mixCol(C.glass, C.white, 0.3) : C.glass, [K.CURTAIN, 7501, FL, k ? 3 : 1], [j * 8, j * 8 + bays[j]], [h0 - G + 40, h1 - G + 40], false, b[j], b[j2]); }
  }
  // הגג: טרסה, כותרת לבנה
  const roof = outline(H), roofO = offsetRing(roof, 1.4), cx = section(H).ax + 2;
  for (const g of [near, far]) for (let j = 0; j < N; j++) {
    const j2 = (j + 1) % N;
    g.tri([cx, Y + H, Z], [roofO[j2][0], Y + H, roofO[j2][1]], [roofO[j][0], Y + H, roofO[j][1]], [0, 1, 0], C.white, [0, 0], [0, 0], [0, 0], PL);
    vq(g, roofO[j], roofO[j2], Y + H - 1.6, Y + H + 0.01, C.edge, PL);
  }
  // ליבה אטומה בתוך המבנה (באריח): מטילה את הצל הגדול, לא נראית מבחוץ
  for (let k = 0; k < 6; k++) {
    const h0 = 24 + (k * (H - 26)) / 6, h1 = 24 + ((k + 1) * (H - 26)) / 6, a = offsetRing(outline(h1), -1.2);
    for (let j = 0; j < N; j += 1) vq(tile, a[j], a[(j + 1) % N], Y + h0, Y + h1, C.dark, PL);
  }

  // ---------- 2. השלד הלבן: תורן, שתי קורות פינה, מחרוזת ----------
  const nb = 18;
  for (const g of [near, far]) {
    for (let k = 0; k < nb; k++) {
      const h0 = (k / nb) * H, h1 = ((k + 1) / nb) * H, s0 = section(h0), s1 = section(h1);
      g.beam(s0.ax - 1.6, Y + h0, Z, s1.ax - 1.6, Y + h1, Z, 2.4, C.white, PL);
      for (const s of [-1, 1]) g.beam(s0.bx + 0.6, Y + h0, Z + s * (s0.hz + 0.9), s1.bx + 0.6, Y + h1, Z + s * (s1.hz + 0.9), 1.7, C.white, PL);
    }
    const t = section(H);
    g.beam(t.ax - 1.6, Y + H, Z, t.ax + 3, Y + H + 27, Z, 1.3, C.white, PL);
    g.box(t.ax + 3, Y + H + 27, Z, 0.7, 0.7, 0.7, 0, col('#ff3020'), LAMP);
    // המנחת (גג התצפית): צלחת שבולטת אל הים בגובה 0.82
    const hp = Y + helipad.h, hx = section(helipad.h).ax - 12;
    g.cyl(hx, hp - 1.0, Z, 9.4, 11, 1.0, 24, C.white, PL, { topCol: col('#2F6B4F') });
    g.cyl(hx, hp + 0.01, Z, 8.0, 8.0, 0.05, 24, C.white, PL, { topCol: C.white }); g.cyl(hx, hp + 0.02, Z, 7.5, 7.5, 0.06, 24, C.white, PL, { topCol: col('#2F6B4F') });
    g.box(hx, hp + 0.09, Z - 1.6, 0.7, 4.6, 0.02, Math.PI / 2, C.white, PL); g.box(hx, hp + 0.09, Z + 1.6, 0.7, 4.6, 0.02, Math.PI / 2, C.white, PL); g.box(hx, hp + 0.09, Z, 0.7, 3.2, 0.02, 0, C.white, PL);
    for (const s of [-5, 0, 5]) g.beam(hx + 5, hp - 0.9, Z + s, section(helipad.h - 22).ax, hp - 22, Z + s * 0.4, 0.7, C.white, PL);
  }

  // ---------- 3. הלובי: זכוכית מסביב (רואים פנימה), רצפה, תקרה גבוהה, ריהוט ----------
  buildLobby({ near, vq, hq, env });

  // ---------- 4. האי: חוף אבן, רחבה, שדרה, דקלים; הגשר ----------
  tile.cyl(I[0], -8, Z, R + 3, R, Y + 8, 48, C.stone, [K.STONE, 0, 3, 0], { topCol: C.sand, topPar: [K.PLAIN, 0, 3, 0] });
  tile.cyl(I[0], Y - 0.9, Z, R + 0.4, R + 0.4, 0.9, 48, C.white, PL, { noTop: true });
  // הרחבה מול הכניסה והשביל סביב המבנה — ריצוף בשני גוונים
  for (let k = 0; k < 48; k++) {
    const a0 = (k / 48) * Math.PI * 2, a1 = ((k + 1) / 48) * Math.PI * 2, P = (r, a) => [I[0] + Math.cos(a) * r, Z + Math.sin(a) * r];
    hq(ground, P(38.5, a0), P(38.5, a1), P(42.6, a1), P(42.6, a0), Y + 0.03, k % 2 ? C.sand : col('#B9A57C'), true, [K.PAVERS, 0, 3, 0]);
  }
  hq(ground, [D.x - 1, Z + 9], [D.x - 1, Z - 9], [831, Z - 9], [831, Z + 9], Y + 0.04, col('#B3A68C'), true, [K.PAVERS, 0, 3, 0]);
  hq(ground, [D.x - 1, Z + 2.2], [D.x - 1, Z - 2.2], [818, Z - 2.2], [818, Z + 2.2], Y + 0.05, col('#B4453C'), true, PL); // שטיח אדום מתחת לגגון
  // קיר נמוך בשפת האי, עם פתח לגשר, ותאורה
  const seg = 72;
  for (let k = 0; k < seg; k++) {
    const a = ((k + 0.5) / seg) * Math.PI * 2, x = I[0] + Math.cos(a) * 43, z = Z + Math.sin(a) * 43;
    if (x > I[0] && Math.abs(z - Z) < B.w + 0.6) continue;
    tile.box(x, Y, z, (2 * Math.PI * 43) / seg + 0.06, 0.45, 0.85, a + Math.PI / 2, C.white, PL);
    if (k % 4 === 0) tile.box(x, Y + 0.85, z, 0.4, 0.4, 0.28, a, C.warm, LAMP);
    env.addCollider({ minX: x - 1.1, maxX: x + 1.1, minZ: z - 1.1, maxZ: z + 1.1, h: 0.85, id: 'sail-rim', y0: Y - 0.3, y1: Y + 0.85 });
  }
  const palm = (x, z, h = 7.5, s = 1) => {
    const y = Y; tile.beam(x, y, z, x + 0.35, y + h * 0.55, z + 0.1, 0.42 * s, C.trunk, PL); tile.beam(x + 0.35, y + h * 0.55, z + 0.1, x + 0.2, y + h, z, 0.3 * s, C.trunk, PL);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + x, L = 2.9 * s, ca = Math.cos(a), sa = Math.sin(a), wx = -sa * 0.42, wz = ca * 0.42, y1 = y + h;
      const c = k % 2 ? C.leaf : C.leafL, p0 = [x + 0.2, y1, z], m = [x + 0.2 + ca * L * 0.55, y1 + 0.75, z + sa * L * 0.55], e = [x + 0.2 + ca * L, y1 - 0.75, z + sa * L];
      const mA = [m[0] + wx, m[1] - 0.2, m[2] + wz], mB = [m[0] - wx, m[1] - 0.2, m[2] - wz];
      for (const [p, q, r2] of [[p0, mA, m], [p0, m, mB], [mA, e, m], [m, e, mB]]) { tile.triAuto(p, q, r2, c, PL); tile.triAuto(p, r2, q, mul(c, 0.7), PL); }
    }
    tile.cyl(x, y, z, 1.15, 1.0, 0.55, 8, C.white, PL, { topCol: C.leaf });
    env.addCollider({ minX: x - 0.9, maxX: x + 0.9, minZ: z - 0.9, maxZ: z + 0.9, h: 1.2, id: 'sail-planter', y0: Y - 0.2, y1: Y + 1.2 });
  };
  for (const s of [-1, 1]) { palm(816.5, Z + s * 8.6, 8); palm(823.5, Z + s * 11.5, 7.2); palm(812.5, Z + s * 14.5, 6.6); palm(799, Z + s * 27, 7); palm(782, Z + s * 24, 6.4); palm(768, Z + s * 21, 7); }
  palm(753, Z - 10, 6.8); palm(753, Z + 10, 6.8);
  if (env.spots) for (const [x, z] of [[816, Z - 7], [816, Z + 7], [826, Z - 6], [826, Z + 6], [806, Z - 27], [806, Z + 27], [780, Z - 26], [780, Z + 26], [752, Z]]) env.spots.push([x, z, 20, 0xffe2b4, 0.8]);
  // כדורי אבן מול הדלת: רכב לא נכנס ללובי, אנשים עוברים ביניהם
  for (const dz of [-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4]) {
    tile.cyl(819.2, Y, Z + dz, 0.3, 0.24, 0.8, 8, C.white, PL, { topCol: C.brass });
    env.addCollider({ minX: 819.0, maxX: 819.4, minZ: Z + dz - 0.2, maxZ: Z + dz + 0.2, h: 0.8, id: 'sail-bollard', y0: Y - 0.2, y1: Y + 0.8 });
  }
  // הסיפון של האי: רצועות לאורך x (קצה מעוגל לכל רצועה) שמכסות את כל העיגול
  for (let z = -42; z <= 42; z += 4) {
    const hl = Math.sqrt(44.2 * 44.2 - z * z) - 1.6;
    env.addDeck({ ei: -1, ax: I[0] - Math.max(0.5, hl), az: Z + z, bx: I[0] + Math.max(0.5, hl), bz: Z + z, ya: Y, yb: Y, w: 2.3, ext: false });
  }
  buildBridge({ env, tile, ground, vq, hq });

  // ---------- 5. הרשתות ----------
  const mesh = (g, name) => {
    const m = new THREE.Mesh(g.build(), env.mats.facade);
    m.name = name; m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = false; m.userData.tcShadowSet = true; m.userData.shadow = false; m.geometry.computeBoundingSphere();
    return m;
  };
  const M = { near: mesh(near, 'sail-hotel'), far: mesh(far, 'sail-hotel-far'), sail: sailMesh(), door: null };
  M.near.visible = false;
  const door = buildDoor(env);
  M.door = door.mesh;
  addSigns(env);

  // הגשם נשאר בחוץ: הלובי (הקודקוד במערב והחזית המתעגלת) והגגון שלפני הדלת
  addDry('sail-lobby', [[HOTEL.A[0], Z], ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((s) => front(0, s))], Y - 1, Y + G);
  addDry('sail-canopy', [[D.x - 1, Z - 7.4], [D.x + 4, Z - 6.6], [D.x + 8.4, Z - 3.7], [D.x + 8.4, Z + 3.7], [D.x + 4, Z + 6.6], [D.x - 1, Z + 7.4]], Y - 1, Y + 5.3);

  const st = { near: false, open: 0, want: 0, last: 0, inside: false, crossings: 0 };
  let lastT = null;
  const lobby = createLobbyLife({ ctx, env: env0 });
  return {
    meshes: [M.near, M.far, M.sail, M.door],
    frame(night, t, cam) {
      const d = cam ? Math.hypot(cam.x - I[0], cam.z - Z) : 1e9;
      st.near = d < (st.near ? FAR + 30 : FAR);
      M.near.visible = st.near; M.far.visible = !st.near && d < 2600; M.sail.visible = d < 2600;
      const dt = lastT == null ? 0 : Math.max(0, Math.min(0.1, t - lastT)); lastT = t;
      lobby.frame(d, dt, night);
      const close = d < DOOR_FAR;
      M.door.visible = close;
      if (!close) { st.open = 0; return; }
      let p = null;
      try { p = ctx.api('player').position(); } catch { p = null; }
      if (p && p.x > 745 && p.x < 850) {
        // הדלת נפתחת לבד ממרחק 3.5 מ' משני הצדדים (גם כשיוסף רק עובר קרוב)
        const foot = ctx.api('player').mode() !== 'drive', dx = Math.abs(p.x - D.x), dz = Math.max(0, Math.abs(p.z - Z) - D.w / 2);
        st.want = foot && Math.hypot(dx, dz) < 3.5 ? 1 : 0;
        const inside = foot && p.x < D.x - 0.4 && p.x > LOBBY.core && Math.abs(p.z - Z) < 18 && p.y < Y + 3;
        if (inside !== st.inside) { st.inside = inside; st.crossings++; ctx.emit(inside ? 'hotel:entered' : 'hotel:left', { x: p.x, z: p.z }); }
      } else { st.want = 0; if (st.inside) { st.inside = false; ctx.emit('hotel:left', {}); } }
      const k = st.open + Math.sign(st.want - st.open) * Math.min(Math.abs(st.want - st.open), dt * 2.4);
      if (k !== st.open) { st.open = k; door.set(k * k * (3 - 2 * k)); }
    },
    state: () => ({ near: st.near, door: +st.open.toFixed(2), inside: st.inside, crossings: st.crossings, trisNear: M.near.geometry.attributes.position.count / 3, trisFar: M.far.geometry.attributes.position.count / 3, people: lobby.count() }),
  };
}
const helipad = { h: 0.82 * HOTEL.H };
export { helipad };

// ---------- החיים בלובי: המעלית, הקבלה, פעמון, אנשים ----------
const NIGHT = 120; // ₪ — כמו במשחק הקודם (PLC_PRICE.night)
function createLobbyLife({ ctx }) {
  const { Y, Z } = HOTEL, L = LOBBY, call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const toast = (t, icon = 'info') => call('ui', 'toast', t, { icon, ms: 4200 });
  const rooms = () => call('city', 'rooms'), decks = () => call('city', 'decks');
  let placed = false, menu = null, n = 0, bell = 0, people = null, making = false, group = null, q = 'low';
  const open = (title, options) => { menu = { id: 'hotel-lobby:' + ++n, options }; call('ui', 'choice', menu.id, title, options.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'auto' }); return true; };
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const m = menu; menu = null; const o = m.options[e.choice]; if (o) { const r = o.run(); if (typeof r === 'string') toast(r); } });
  const foot = () => call('player', 'mode') === 'foot' && call('player', 'position') && call('player', 'position').y < Y + 3;
  const fromFloor = (y) => ({ x: HOTEL.I[0] + 34, y, z: Z + 8, lx: HOTEL.I[0] + 420, ly: y * 0.42, lz: Z + 40, fov: 60 }); // הנוף מהקומה אל העיר, לתפריט המעלית
  function lift() {
    const R = rooms(), go = (o) => () => { if (R) R.enter('hotel', { keep: true, force: true, sub: 'המעלית עולה…', ...o }); };
    return open('המעלית — לאן?', [{ label: 'קומה 24 · החדרים', item: { art: { city: fromFloor(104) } }, run: go({ room: 'lifts', at: [-1.4, -1.6], yaw: 0 }) }, { label: 'קומה 33 · מסעדת המפרש', item: { art: { city: fromFloor(140) } }, run: go({ room: 'rlift', at: [-1.4, -1.6], yaw: 0, storey: 1 }) }, { label: 'גג התצפית · 134 מטר', item: { art: { city: fromFloor(168) } }, run: () => { const D = decks(); if (D) D.open('hotel_roof'); } }]);
  }
  function desk() {
    const R = rooms(), mem = R && R.mem ? R.mem('hotel') : null;
    return open('הקבלה — במה אפשר לעזור?', [
      { label: mem && mem.booked ? 'יש לך חדר: 2407, קומה 24' : `חדר ללילה · ₪${NIGHT}`, item: { art: { kind: 'bed' } }, run: () => {
        if (mem && mem.booked) return 'המפתח כבר אצלך. המעלית מאחורי הבריכה';
        if (call('economy', 'spend', NIGHT, 'hotel:night') === false) return `אין מספיק כסף — ₪${NIGHT}`;
        if (mem) mem.booked = 1; ctx.emit('hotel:booked', { price: NIGHT }); return 'חדר 2407, קומה 24, עם נוף לים. לילה טוב!'; } },
      { label: 'איפה המסעדה?', item: { verb: 'לשאול', art: { kind: 'fish' } }, run: () => 'קומה 33. כשרה למהדרין, והדג של היום באמת של היום' },
      { label: 'אפשר לעלות לגג?', item: { verb: 'לשאול', art: { city: fromFloor(168) } }, run: () => 'בטח, בחינם. המעלית, הכפתור העליון. להחזיק את הכובע' },
      { label: 'לצלצל בפעמון', item: { verb: 'לצלצל', art: { kind: 'bell' } }, run: () => { bell++; call('audio', 'play', 'ding', { volume: 0.7 }); return bell < 3 ? 'דינג!' : bell < 6 ? 'שמענו, שמענו' : 'הפעמון ביקש הפסקה'; } },
    ]);
  }
  function setup() {
    const D = L.desk, a = call('ui', 'addPlace', { id: 'hotel_lift', name: 'המעלית', sub: 'חדרים · מסעדה · גג התצפית', x: L.lift.x + L.lift.r + 1.4, z: Z, r: 2.4, when: foot, open: lift });
    call('ui', 'addPlace', { id: 'hotel_desk', name: 'הקבלה', sub: 'חדר ללילה, מידע', x: (D.x0 + D.x1) / 2, z: D.z - 1.4, r: 3.4, when: foot, open: desk });
    placed = !!a;
  }
  // האנשים: נבנים אחד־אחד בזמן פנוי כשמתקרבים, ומוצגים רק ליד
  const S = (kind, x, z, yaw, o = {}) => ({ kind, x, z, y: Y, yaw, ...o }), PI = Math.PI;
  const spots = [S('worker', 787.6, L.desk.z + 1.1, 0, { role: 'staff' }), S('worker', 791.2, L.desk.z + 1.1, 0, { role: 'staff' }), S('worker', 794.8, L.desk.z + 1.1, 0.2, { role: 'staff' }), S('worker', 804.6, 1703.4, PI / 2, { role: 'staff' }),
    S('stand', 790.6, L.desk.z - 1.5, PI, { role: 'pax' }), S('stand', 799.4, 1694.6, 0.6, { role: 'pax' }), S('stand', 800.6, 1693.4, -2.4, { role: 'pax' }), S('stand', 784.9, 1698.3, -PI / 2, { role: 'pax' }), S('walk', 794, 1692, PI / 2, { role: 'pax', span: 6, sp: 0.9 }), S('kid', 800.9, 1697.4, -1.1, { role: 'kid' })];
  const FULL = { low: { staff: 4, pax: 4, kid: 1 }, high: { staff: 4, pax: 5, kid: 1 } };
  async function make() {
    making = true; q = call('render', 'quality') === 'low' ? 'low' : 'high';
    try {
      const { createPeople } = await import('../airport/terminal/people.js'), T = await import('three'), want = FULL[q], g0 = new T.Group(), acc = { staff: 0, pax: 0, kid: 0 };
      const idle = () => new Promise((r) => (ctx.defer && !ctx.test ? ctx.defer(r, { key: 'hotel-people', maxWaitMs: 1500 }) : setTimeout(r, 0)));
      for (const role of Object.keys(want)) while (acc[role] < want[role]) { acc[role]++; await idle(); const P = await createPeople(g0, [], { quality: q, pool: { low: { ...acc }, high: { ...acc } } }); P.detach(); }
      await idle();
      group = new T.Group(); group.name = 'hotel-lobby-people'; people = await createPeople(group, spots, { quality: q, layer: 0, pool: { low: want, high: want } });
      call('render', 'add', group);
    } catch (e) { ctx.warn && ctx.warn('הלובי של מלון המפרש — אנשים: ' + (e && e.message)); }
    making = false;
  }
  function drop() { try { people.detach(); } catch { /* */ } if (group) call('render', 'remove', group); people = null; group = null; }
  return {
    count: () => (people ? people.count().shown : 0),
    frame(d, dt) {
      if (d < 260 && !placed) setup();
      const R = rooms(), away = (R && R.inside && R.inside());
      if (away) { if (people) drop(); return; }   // הפנים של הערכה והטרמינל משתמשים באותו מאגר דמויות
      if (d < 75 && !people && !making) make(); else if (d > 130 && people) drop();
      if (!people) return;
      const p = call('player', 'position'); if (!p) return;
      group.visible = d < 90; if (!group.visible) return;
      people.update(Math.max(dt, 1 / 120), p.x, p.z, 0, -1); people.frame();
    },
  };
}

// ---------- הגשר: סיפון, מדרכות, מעקות, עמודי תאורה, קשתות תמיכה ----------
function buildBridge({ env, tile, ground, vq, hq }) {
  const B = HOTEL.bridge, n = 26, w = B.w;
  const P = (x, o) => { const q = bridgeAt(x); return [x, q.z + o]; };
  for (let k = 0; k < n; k++) {
    const xa = B.x0 + ((B.x1 - B.x0) * k) / n, xb = B.x0 + ((B.x1 - B.x0) * (k + 1)) / n, a = bridgeAt(xa), b = bridgeAt(xb);
    env.addDeck({ ei: -1, ax: xa, az: a.z, bx: xb, bz: b.z, ya: a.y, yb: b.y, w: w + 0.25, ext: false });
    // הכביש ושתי מדרכות (שיפוע — ארבע פינות עם גובה)
    for (const [o0, o1, dy, c, par] of [[-w, -w + 1.5, 0.05, '#E9E2D2', [K.PAVERS, 0, 3, 0]], [-w + 1.5, w - 1.5, 0.02, '#6E7479', [K.ASPHALT, 0, 3, 0]], [w - 1.5, w, 0.05, '#E9E2D2', [K.PAVERS, 0, 3, 0]]]) {
      const p = [P(xa, o0), P(xa, o1), P(xb, o1), P(xb, o0)];
      ground.quad([p[0][0], a.y + dy, p[0][1]], [p[1][0], a.y + dy, p[1][1]], [p[2][0], b.y + dy, p[2][1]], [p[3][0], b.y + dy, p[3][1]], [0, 1, 0], col(c), [0, 0], [0, 0], [0, 0], [0, 0], par);
    }
    if (k % 2 === 0) ground.box((xa + xb) / 2, (a.y + b.y) / 2 + 0.025, (a.z + b.z) / 2, 1.6, 0.14, 0.012, 0, C.white, [K.MARK, 0, 3, 0]);
    for (const s of [-1, 1]) {
      const p = P(xa, s * w), q = P(xb, s * w);
      // צד הסיפון, מעקה זכוכית, ומאחז לבן
      const e0 = s < 0 ? p : q, e1 = s < 0 ? q : p, y0 = s < 0 ? a.y : b.y, y1 = s < 0 ? b.y : a.y;
      const L = len(e0, e1), nz = [(e1[1] - e0[1]) / L, 0, -(e1[0] - e0[0]) / L];
      tile.quad([e1[0], y1 - 1.0, e1[1]], [e0[0], y0 - 1.0, e0[1]], [e0[0], y0 + 0.3, e0[1]], [e1[0], y1 + 0.3, e1[1]], nz, C.white, [1, 0], [0, 0], [0, 1], [1, 1], PL);
      tile.quad([e0[0], y0, e0[1]], [e1[0], y1, e1[1]], [e1[0], y1 + 0.3, e1[1]], [e0[0], y0 + 0.3, e0[1]], [-nz[0], 0, -nz[2]], C.white, [0, 0], [1, 0], [1, 1], [0, 1], PL);
      tile.beam(p[0], a.y + 1.08, p[1], q[0], b.y + 1.08, q[1], 0.11, C.white, PL); tile.beam(p[0], a.y + 0.68, p[1], q[0], b.y + 0.68, q[1], 0.05, C.fin, PL);
      tile.beam(p[0], a.y, p[1], p[0], a.y + 1.1, p[1], 0.1, C.white, PL);
      if (k % 4 === 2) { tile.box(p[0], a.y, p[1], 0.16, 0.16, 4.6, 0, C.white, PL); tile.beam(p[0], a.y + 4.6, p[1], p[0], a.y + 4.9, p[1] - s * 1.3, 0.12, C.white, PL); tile.box(p[0], a.y + 4.72, p[1] - s * 1.3, 0.35, 0.8, 0.14, 0, C.warm, LAMP, { bottom: true }); if (env.spots) env.spots.push([p[0], p[1] - s * 1.6, 17, 0xffe2b4, 0.75]); }
      // המעקה עוצר: קופסה דקה לכל מקטע (המקטע כמעט מקביל לציר x)
      if (xb < B.x1 - 2) env.addCollider({ minX: xa, maxX: xb, minZ: Math.min(p[1], q[1]) + (s < 0 ? -0.35 : 0), maxZ: Math.max(p[1], q[1]) + (s < 0 ? 0 : 0.35), h: 1.1, id: 'sail-bridge', rail: true, y0: Math.min(a.y, b.y) - 0.4, y1: Math.max(a.y, b.y) + 1.1 });
    }
    hq(tile, P(xa, w), P(xa, -w), P(xb, -w), P(xb, w), Math.min(a.y, b.y) - 1.0, C.under, false);
    if (k % 5 === 2 && k < 22) { const c = P((xa + xb) / 2, 0); tile.box(c[0], -14, c[1], 1.6, 7.5, a.y - 1.0 + 14, 0, C.stone, [K.CONCRETE, 0, 3, 0]); }
  }
  // כניסה לגשר מהטיילת: שני עמודים לבנים
  for (const s of [-1, 1]) { const p = P(B.x1 - 1.2, s * (w + 0.7)); tile.box(p[0], 1.2, p[1], 1.0, 1.0, 4.4, 0, C.white, PL); tile.box(p[0], 5.6, p[1], 0.7, 0.7, 0.5, 0, C.warm, LAMP); env.addCollider({ minX: p[0] - 0.5, maxX: p[0] + 0.5, minZ: p[1] - 0.5, maxZ: p[1] + 0.5, h: 4, id: 'sail-gate', y0: 1, y1: 5 }); }
  void vq;
}

// ---------- הלובי ----------
function buildLobby({ near: g, vq, hq, env }) {
  const { Y, G, Z, door: D } = HOTEL, L = LOBBY, N = outline(0).length;
  const base = outline(0), up = outline(G), inn = offsetRing(up, -0.15), gal = offsetRing(up, -3.4), top = Y + L.top;
  const wood = C.wood, light = col('#FFF6E6');
  const s3 = (c, k) => mul(c, k);
  const boxI = (x, y, z, w, d, h, c, o = {}) => {
    // תיבה עם הצללה אפויה: למעלה בהיר, מזרח/דרום בינוני, מערב/צפון כהה, ותחתית כהה יותר
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h, q = [0, 0];
    const f = (a, b, k) => g.quad([b[0], y, b[1]], [a[0], y, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [0, 0, 1], s3(c, k), q, q, q, q, IN);
    f([x0, z0], [x1, z0], 0.66); f([x1, z0], [x1, z1], 0.84); f([x1, z1], [x0, z1], 0.76); f([x0, z1], [x0, z0], 0.58);
    g.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], s3(o.top || c, 0.95), q, q, q, q, IN);
  };
  const cylI = (x, y, z, r, h, seg, c, o = {}) => {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2, r1 = o.r1 != null ? o.r1 : r, q = [0, 0];
      const sh = 0.68 + 0.24 * Math.cos(am) + 0.06 * Math.sin(am);
      g.quad([x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a0) * r1, y + h, z + Math.sin(a0) * r1], [x + Math.cos(a1) * r1, y + h, z + Math.sin(a1) * r1], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [Math.cos(am), 0, Math.sin(am)], s3(c, sh), q, q, q, q, IN);
      if (!o.noTop) g.tri([x, y + h, z], [x + Math.cos(a1) * r1, y + h, z + Math.sin(a1) * r1], [x + Math.cos(a0) * r1, y + h, z + Math.sin(a0) * r1], [0, 1, 0], s3(o.top || c, 0.95), q, q, q, IN);
    }
  };
  // רצפה: אריחי שיש 1.5 מ' עם שדרה בהירה, רוזטה סביב הבריכה, אור שנכנס מהחלונות והצללה ליד הרהיטים
  const st = 1.5, dark = (x, z) => {
    let k = 0.86;
    const e = Math.min(...base.map((p) => Math.hypot(p[0] - x, p[1] - z))); k += 0.12 * Math.max(0, 1 - e / 7);
    for (const [sx, sz, w, d] of [...L.sofas, [(L.desk.x0 + L.desk.x1) / 2, L.desk.z, L.desk.x1 - L.desk.x0, 1.4]]) { const q = Math.hypot(Math.max(0, Math.abs(x - sx) - w / 2), Math.max(0, Math.abs(z - sz) - d / 2)); if (q < 1.4) k -= 0.2 * (1 - q / 1.4); }
    for (const [cx, cz] of L.columns) { const q = Math.hypot(x - cx, z - cz); if (q < 2) k -= 0.16 * (1 - q / 2); }
    if (x < 780) k -= 0.1;
    return k;
  };
  const cream = col('#EFE4CF'), beige = col('#D9C6A4'), aqua = col('#7FBFC4'), sea = col('#2F8E99');
  const clip = (poly, r) => { // חיתוך תא הריצוף בטבעת הקמורה
    let out = poly;
    for (let j = 0; j < r.length && out.length; j++) {
      const a = r[j], b = r[(j + 1) % r.length], side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), res = [];
      for (let i = 0; i < out.length; i++) { const p = out[i], q = out[(i + 1) % out.length], sp = side(p), sq = side(q); if (sp >= 0) res.push(p); if (sp >= 0 !== sq >= 0) { const t = sp / (sp - sq); res.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
      out = res;
    }
    return out;
  };
  for (let x = 762; x < 812; x += st) for (let z = Z - 18; z < Z + 18; z += st) {
    const p = clip([[x, z], [x + st, z], [x + st, z + st], [x, z + st]], base);
    if (p.length < 3) continue;
    const mx = x + st / 2, mz = z + st / 2, i = Math.round(x / st) + Math.round(z / st), rb = Math.hypot(mx - L.basin.x, mz - Z);
    let c = i % 2 ? cream : mixCol(cream, beige, 0.45);
    if (Math.abs(mz - Z) < 2.3) c = i % 2 ? light : cream;
    if (rb > 3 && rb < 4.6) c = i % 2 ? aqua : sea;
    c = s3(c, dark(mx, mz));
    for (let k = 1; k + 1 < p.length; k++) g.tri([p[0][0], Y + 0.03, p[0][1]], [p[k + 1][0], Y + 0.03, p[k + 1][1]], [p[k][0], Y + 0.03, p[k][1]], [0, 1, 0], c, [0, 0], [0, 0], [0, 0], IN);
  }
  // הקירות: זכוכית מסביב — רק המסגרות (רואים את הים, הגשר והעיר); קיר שירות סגור במערב
  const steps = [];
  for (let j = 0; j < N; j++) {
    const a = base[j], b = base[(j + 1) % N], au = up[j], bu = up[(j + 1) % N], n = Math.max(1, Math.round(len(a, b) / 2.3)), back = Math.max(a[0], b[0]) <= L.core + 0.5;
    if (back) {
      vq(g, a, b, Y - 0.2, Y + G, C.white, [K.CURTAIN, 7503, 5, 1], [j * 4, j * 4 + n], [0, G], false, au, bu);
    } else for (let k = 0; k < n; k++) {
      const t0 = k / n, x = a[0] + (b[0] - a[0]) * t0, z = a[1] + (b[1] - a[1]) * t0, xu = au[0] + (bu[0] - au[0]) * t0, zu = au[1] + (bu[1] - au[1]) * t0;
      if (!(isFront(j) && Math.abs(z - Z) < 2.9)) g.beam(x, Y, z, xu, Y + G, zu, 0.16, C.white, PL);
    }
    // אדן, משקוף ביניים וקורה עליונה
    const doorway = (p) => p[0] > 806 && Math.abs(p[1] - Z) < 3.2;
    if (!back) {
      if (!(doorway(a) || doorway(b))) g.beam(a[0], Y + 0.16, a[1], b[0], Y + 0.16, b[1], 0.34, C.white, PL);
      g.beam(a[0], Y + 4.7, a[1], b[0], Y + 4.7, b[1], 0.2, C.white, PL);
    }
    g.beam(au[0], Y + G - 0.25, au[1], bu[0], Y + G - 0.25, bu[1], 0.6, C.edge, PL);
    // המחיצה הפנימית של קיר השירות
    // היציע: תקרה מעל הלובי ליד הזכוכית, ומעליה שלוש קומות מרפסת שמסתכלות פנימה
    const i0 = inn[j], i1 = inn[(j + 1) % N], g0 = gal[j], g1 = gal[(j + 1) % N];
    hq(g, g0, g1, i1, i0, Y + G - 0.3, s3(light, 0.74), false, IN);
    for (let f = 0; f < 3; f++) {
      const y = Y + G - 0.3 + f * 3.95;
      vq(g, g0, g1, y, y + 1.25, s3(f % 2 ? cream : light, 0.9 - 0.05 * (j % 2)), IN, [0, 1], [0, 1], true);
      vq(g, g0, g1, y + 1.25, y + 1.33, s3(C.brass, 0.9), IN, [0, 1], [0, 1], true);
      vq(g, offsetRing(up, -1.2)[j], offsetRing(up, -1.2)[(j + 1) % N], y + 1.0, y + 3.95, s3(j % 2 ? wood : mixCol(wood, light, 0.25), 0.62), IN, [0, 1], [0, 1], true);
      vq(g, offsetRing(up, -1.1)[j], offsetRing(up, -1.1)[(j + 1) % N], y + 3.3, y + 3.55, s3(C.warm, 0.98), IN, [0, 1], [0, 1], true);
    }
    steps.push(0);
  }
  // התקרה העליונה: כחול ערב עם נקודות אור ופסים שמתכנסים כמו מיתרי מפרש
  const ctr = [792, Z], galT = gal;
  for (let j = 0; j < N; j++) {
    const a = galT[j], b = galT[(j + 1) % N];
    g.tri([ctr[0], top, ctr[1]], [a[0], top, a[1]], [b[0], top, b[1]], [0, -1, 0], s3(j % 2 ? col('#24566B') : col('#2B6379'), 0.9), [0, 0], [0, 0], [0, 0], IN);
    g.beam(ctr[0], top - 0.1, ctr[1], a[0], top - 0.1, a[1], 0.12, s3(C.warm, 0.95), IN);
  }
  // בד מפרש תלוי (שלוש יריעות) מעל הבריכה
  for (const [dx, dz, c] of [[-2.5, -3.2, light], [0.5, 0, cream], [-2.5, 3.2, light]]) {
    const p = [L.basin.x + dx, top - 0.4, Z + dz], q = [p[0] - 1.0, Y + 8.2, p[2] - 1.9], r = [p[0] + 1.6, Y + 9.4, p[2] + 1.9], m = [(q[0] + r[0]) / 2 + 1.1, Y + 12, p[2]];
    for (const [a, b, d, k] of [[p, q, m, 0.9], [p, m, r, 0.82], [m, q, r, 0.95]]) { g.triAuto(a, b, d, s3(c, k), IN); g.triAuto(a, d, b, s3(c, k * 0.85), IN); }
  }
  // קיר השירות: עץ, פס אור ושלט; לפניו פיר המעלית מזכוכית
  { const w = section(6).hz * ((L.core - 762) / (section(0).bx - 762)) + 0.2;
    vq(g, [L.core, Z + w], [L.core, Z - w], Y, Y + G + 0.5, s3(wood, 0.72), IN, [0, 1], [0, 1], true); vq(g, [L.core, Z - w], [L.core, Z + w], Y, Y + G, s3(wood, 0.72), IN);
    for (let z = -w + 0.8; z < w; z += 1.5) boxI(L.core + 0.1, Y, Z + z, 0.14, 0.18, G - 0.4, C.woodD);
    boxI(L.core + 0.2, Y + 7.2, Z, 0.12, 2 * w - 1, 0.14, C.warm); }
  { const E = L.lift, r = E.r;
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.31; g.beam(E.x + Math.cos(a) * r, Y, Z + Math.sin(a) * r, E.x + Math.cos(a) * r, top, Z + Math.sin(a) * r, 0.1, s3(C.brass, 0.85), IN); }
    for (let y = Y + 3.1; y < top; y += 3.95) for (let k = 0; k < 16; k++) { const a0 = (k / 16) * Math.PI * 2, a1 = ((k + 1) / 16) * Math.PI * 2; g.beam(E.x + Math.cos(a0) * r, y, Z + Math.sin(a0) * r, E.x + Math.cos(a1) * r, y, Z + Math.sin(a1) * r, 0.14, s3(C.brass, 0.95), IN); }
    cylI(E.x, Y + 0.03, Z, r + 0.25, 0.05, 16, C.brass);
    // התא עצמו (עומד בקומת הכניסה)
    cylI(E.x, Y + 0.08, Z, r - 0.25, 0.1, 14, C.white); cylI(E.x, Y + 2.75, Z, r - 0.25, 0.22, 14, C.white, { top: C.warm }); boxI(E.x - r + 0.55, Y + 0.1, Z, 0.1, 1.9, 2.6, C.teal);
    boxI(E.x + r + 0.12, Y + 1.05, Z + 1.75, 0.12, 0.3, 0.5, C.brass); }
  // הבריכה: שולי שיש, מים בטבעות, ובמרכז פסל מפרש מפליז
  { const b = L.basin; cylI(b.x, Y + 0.03, Z, b.r, 0.5, 24, light); cylI(b.x, Y + 0.54, Z, b.r - 0.35, 0.02, 24, C.water, { top: C.water });
    for (const [r, c] of [[1.8, mixCol(C.water, light, 0.35)], [1.2, C.water], [0.7, mixCol(C.water, light, 0.55)]]) cylI(b.x, Y + 0.555 + (2 - r) * 0.01, Z, r, 0.01, 20, c);
    const p = [b.x, Y + 4.6, Z]; for (const s of [-1, 1]) { g.triAuto(p, [b.x - 0.9, Y + 0.9, Z + s * 0.1], [b.x + 1.1, Y + 1.2, Z + s * 0.9], s3(C.brass, s > 0 ? 1 : 0.75), IN); g.triAuto(p, [b.x + 1.1, Y + 1.2, Z + s * 0.9], [b.x - 0.9, Y + 0.9, Z + s * 0.1], s3(C.brass, s > 0 ? 0.7 : 0.9), IN); }
    g.beam(b.x, Y + 0.5, Z, b.x, Y + 4.7, Z, 0.09, s3(C.brass, 0.8), IN); }
  // עמודים לבנים שנפתחים למעלה
  for (const [x, z] of L.columns) { cylI(x, Y, z, 0.42, 0.5, 12, C.brass); cylI(x, Y + 0.5, z, 0.34, 7.6, 12, light, { noTop: true }); cylI(x, Y + 8.1, z, 0.34, 1.75, 12, light, { r1: 1.5, noTop: true }); }
  // הקבלה: דלפק ארוך, חזית גלים, שלושה מסכים, פעמון, וקיר מפתחות מאחור
  { const d = L.desk, m = (d.x0 + d.x1) / 2, w = d.x1 - d.x0;
    boxI(m, Y, d.z, w, 1.0, 1.08, C.teal); boxI(m, Y + 1.08, d.z, w + 0.3, 1.25, 0.07, light); boxI(m, Y + 0.12, d.z - 0.52, w - 0.4, 0.04, 0.07, C.warm);
    for (let x = d.x0 + 0.3; x < d.x1; x += 0.6) boxI(x, Y + 0.25, d.z - 0.54, 0.16, 0.06, 0.75, mixCol(C.teal, light, 0.3));
    for (const k of [0.2, 0.5, 0.8]) { boxI(d.x0 + w * k, Y + 1.22, d.z + 0.15, 0.62, 0.05, 0.4, C.dark); boxI(d.x0 + w * k, Y + 1.15, d.z + 0.2, 0.1, 0.1, 0.12, C.dark); }
    cylI(d.x0 + w * 0.35, Y + 1.15, d.z - 0.25, 0.09, 0.07, 10, C.brass);
    const bw = 8.6; boxI(m - 0.6, Y, d.z + 2.6, bw, 0.3, 3.6, wood); boxI(m - 0.6, Y + 3.6, d.z + 2.5, bw, 0.5, 0.12, C.warm);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) boxI(m - 0.6 - bw / 2 + 0.6 + k * 0.57, Y + 1.5 + r * 0.42, d.z + 2.42, 0.44, 0.06, 0.3, (r * 14 + k) % 5 === 0 ? C.brass : C.woodD); }
  // פינת הישיבה: שטיח, ספות, שולחן, מנורות
  { boxI(797, Y + 0.03, 1687.8, 9.2, 6.4, 0.015, col('#2F8E99')); boxI(797, Y + 0.045, 1687.8, 8.6, 5.8, 0.012, col('#E8DDC6'));
    for (const [x, z, w, d] of L.sofas) { boxI(x, Y + 0.05, z, w, d, 0.42, col('#F1EBDD')); const wide = w > d, sg = z < 1687 ? -1 : 1;
      if (wide) boxI(x, Y + 0.47, z + sg * (d / 2 - 0.12), w, 0.24, 0.45, col('#E2D8C4')); else boxI(x - w / 2 + 0.12, Y + 0.47, z, 0.24, d, 0.45, col('#E2D8C4'));
      const n = Math.max(1, Math.round(Math.max(w, d) / 1.3)); for (let k = 0; k < n; k++) { const t = ((k + 0.5) / n - 0.5) * (Math.max(w, d) - 0.3); boxI(x + (wide ? t : 0), Y + 0.47, z + (wide ? sg * 0.1 : t), 0.42, 0.42, 0.14, k % 2 ? C.teal : C.brass); } }
    for (const [x, z, w, d] of L.tables) { boxI(x, Y + 0.38, z, w, d, 0.06, wood); boxI(x, Y, z, w * 0.6, d * 0.5, 0.38, C.woodD); boxI(x - 0.4, Y + 0.44, z, 0.34, 0.26, 0.04, C.teal); cylI(x + 0.4, Y + 0.44, z, 0.1, 0.22, 8, light); cylI(x + 0.4, Y + 0.66, z, 0.2, 0.2, 7, C.leafL, { r1: 0.05 }); } }
  // דגם סירה על כן, עגלת מזוודות, אדניות
  { const x = 787.5, z = 1696.2; boxI(x, Y, z, 2.2, 0.8, 0.9, wood); boxI(x, Y + 0.95, z, 1.6, 0.34, 0.2, C.white); boxI(x + 0.1, Y + 1.15, z, 0.5, 0.24, 0.16, C.teal); g.beam(x, Y + 1.1, z, x, Y + 2.3, z, 0.04, s3(C.brass, 0.9), IN); for (const f of [1, -1]) g.quad([x, Y + 1.3, z], f > 0 ? [x + 0.75, Y + 1.3, z] : [x, Y + 2.25, z], f > 0 ? [x, Y + 2.25, z] : [x + 0.75, Y + 1.3, z], [x, Y + 1.3, z], [0, 0, f], s3(light, 0.95), [0, 0], [0, 0], [0, 0], [0, 0], IN); }
  { const x = 802, z = 1709.2; boxI(x, Y + 0.18, z, 1.4, 0.75, 0.08, C.brass); for (const [a, b] of [[-0.65, -0.33], [0.65, -0.33], [-0.65, 0.33], [0.65, 0.33]]) g.beam(x + a, Y + 0.2, z + b, x + a, Y + 1.75, z + b, 0.05, s3(C.brass, 0.9), IN); boxI(x, Y + 1.72, z, 1.36, 0.72, 0.05, C.brass); boxI(x - 0.25, Y + 0.26, z, 0.6, 0.45, 0.55, col('#B4453C')); boxI(x + 0.38, Y + 0.26, z, 0.45, 0.42, 0.8, C.teal); boxI(x - 0.25, Y + 0.81, z, 0.5, 0.36, 0.3, C.woodD); }
  for (const [x, z] of [[806.2, 1694.2], [806.2, 1705.8], [786, 1690.6], [779.5, 1706.0]]) { cylI(x, Y, z, 0.42, 0.75, 10, light, { r1: 0.52 }); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, c = k % 2 ? C.leaf : C.leafL, e = [x + Math.cos(a) * 0.95, Y + 1.7 + (k % 3) * 0.25, z + Math.sin(a) * 0.95], m0 = [x - Math.sin(a) * 0.16, Y + 0.75, z + Math.cos(a) * 0.16], m1 = [x + Math.sin(a) * 0.16, Y + 0.75, z - Math.cos(a) * 0.16]; g.triAuto(m0, m1, e, s3(c, 0.9), IN); g.triAuto(m1, m0, e, s3(c, 0.65), IN); } }

  // הגגון והשער של הכניסה (חוץ)
  const yC = Y + 5.0;
  for (let k = 0; k < 8; k++) { // צלחת לבנה מתעגלת
    const t0 = k / 8, t1 = (k + 1) / 8, w0 = 7.4 * Math.sqrt(1 - 0.75 * t0 * t0), w1 = 7.4 * Math.sqrt(1 - 0.75 * t1 * t1), x0 = D.x - 1 + 9.4 * t0, x1 = D.x - 1 + 9.4 * t1;
    hq(g, [x0, Z + w0], [x0, Z - w0], [x1, Z - w1], [x1, Z + w1], yC + 0.55, C.edge, true); hq(g, [x0, Z + w0], [x0, Z - w0], [x1, Z - w1], [x1, Z + w1], yC, col('#FFE9C4'), false, IN);
    vq(g, [x0, Z - w0], [x1, Z - w1], yC, yC + 0.55, C.edge, PL); vq(g, [x1, Z + w1], [x0, Z + w0], yC, yC + 0.55, C.edge, PL);
    if (k === 7) vq(g, [x1, Z - w1], [x1, Z + w1], yC, yC + 0.55, C.edge, PL);
  }
  for (const s of [-1, 1]) { g.cyl(D.x + 6.6, Y, Z + s * 4.2, 0.26, 0.2, 5, 10, C.white, PL, { noTop: true }); env.addCollider({ minX: D.x + 6.35, maxX: D.x + 6.85, minZ: Z + s * 4.2 - 0.25, maxZ: Z + s * 4.2 + 0.25, h: 5, id: 'sail-canopy', y0: Y - 0.2, y1: Y + 5 }); }
  for (const s of [-1, 1]) g.box(D.x, Y, Z + s * (D.w / 2 + 0.28), 0.5, 0.5, D.h + 0.5, 0, C.brass, PL);
  g.box(D.x, Y + D.h, Z, 0.5, D.w + 1.1, 0.5, 0, C.brass, PL);

  // ---------- התנגשויות: קירות הזכוכית (עם פתח לדלת), קיר השירות, ריהוט ----------
  const T = [], wallH = 9;
  const addBox = (x0, z0, x1, z1, h, id) => env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h, id, y0: Y - 0.3, y1: Y + h });
  const triWall = (a, b, h) => T.push(a[0], Y, a[1], b[0], Y, b[1], b[0], Y + h, b[1], a[0], Y, a[1], b[0], Y + h, b[1], a[0], Y + h, a[1]);
  for (let j = 0; j < N; j++) {
    const a = base[j], b = base[(j + 1) % N], n = Math.ceil(len(a, b) / 0.55);
    for (let k = 0; k < n; k++) {
      const x0 = a[0] + ((b[0] - a[0]) * k) / n, z0 = a[1] + ((b[1] - a[1]) * k) / n, x1 = a[0] + ((b[0] - a[0]) * (k + 1)) / n, z1 = a[1] + ((b[1] - a[1]) * (k + 1)) / n;
      if (isFront(j) && Math.abs((z0 + z1) / 2 - Z) < D.w / 2 + 0.12) continue;
      addBox(Math.min(x0, x1) - 0.12, Math.min(z0, z1) - 0.12, Math.max(x0, x1) + 0.12, Math.max(z0, z1) + 0.12, wallH, 'sail-hotel');
      triWall([x0, z0], [x1, z1], 21);
    }
  }
  addBox(762, Z - 7, L.core + 0.25, Z + 7, wallH, 'sail-hotel'); triWall([L.core + 0.2, Z - 7], [L.core + 0.2, Z + 7], 21);
  const disc = (x, z, r, h, id) => { const n = 5; for (let k = 0; k < n; k++) { const z0 = z - r + (2 * r * k) / n, z1 = z0 + (2 * r) / n, zm = Math.max(Math.abs(z0 - z), Math.abs(z1 - z)) * 0.8, w = Math.sqrt(Math.max(0.05, r * r - zm * zm)); addBox(x - w, z0, x + w, z1, h, id); } };
  disc(L.basin.x, Z, L.basin.r, 0.6, 'sail-basin'); disc(L.lift.x, Z, L.lift.r + 0.1, wallH, 'sail-lift');
  addBox(L.desk.x0 - 0.1, L.desk.z - 0.6, L.desk.x1 + 0.1, L.desk.z + 0.6, 1.15, 'sail-desk'); addBox((L.desk.x0 + L.desk.x1) / 2 - 4.9, L.desk.z + 2.4, (L.desk.x0 + L.desk.x1) / 2 + 3.7, L.desk.z + 2.8, 3.6, 'sail-desk');
  for (const [x, z] of L.columns) addBox(x - 0.4, z - 0.4, x + 0.4, z + 0.4, wallH, 'sail-column');
  for (const [x, z, w, d] of [...L.sofas, ...L.tables, [787.5, 1696.2, 2.2, 0.8], [802, 1709.2, 1.4, 0.75]]) addBox(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.9, 'sail-furniture');
  for (const [x, z] of [[806.2, 1694.2], [806.2, 1705.8], [786, 1690.6], [779.5, 1706.0]]) addBox(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 1.2, 'sail-furniture');
  env.addColliderTris(T, 'sail-hotel');
}

// ---------- הדלת: שתי כנפי זכוכית במסגרת פליז, רשת אחת, רק המיקומים זזים ----------
function buildDoor(env) {
  const { Y, Z, door: D } = HOTEL, g = new Geo(512), w = D.w / 2;
  for (const s of [-1, 1]) {
    const z = Z + (s * w) / 2, n0 = g.count;
    for (const e of [-1, 1]) g.box(D.x, Y + 0.04, z + e * (w / 2 - 0.05), 0.08, 0.1, D.h - 0.06, 0, C.brass, PL);
    g.box(D.x, Y + 0.04, z, 0.08, w, 0.22, 0, C.brass, PL); g.box(D.x, Y + D.h - 0.14, z, 0.08, w, 0.12, 0, C.brass, PL);
    g.box(D.x, Y + 1.0, z - s * (w / 2 - 0.22), 0.16, 0.06, 0.5, 0, C.brass, PL);
    g.box(D.x, Y + 0.26, z, 0.02, w - 0.2, 0.36, 0, C.rail, DOORG, { noTop: true }); // פס זכוכית חלבית תחתון — רואים שהכנף סגורה
    g.box(D.x, Y + 1.5, z, 0.02, w - 0.2, 0.12, 0, C.white, PL, { noTop: true, bottom: true });
    if (s < 0) g._half = g.count; void n0;
  }
  const half = g._half, geo = g.build(), P = geo.attributes.position, base = P.array.slice();
  P.setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(D.x, Y + 1.7, Z), 6);
  const mesh = new THREE.Mesh(geo, env.mats.facade);
  mesh.name = 'sail-hotel-door'; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true; mesh.userData.shadow = false; mesh.visible = false;
  return {
    mesh,
    set(k) { const A = P.array, o = k * (w - 0.12); for (let i = 0; i < P.count; i++) A[i * 3 + 2] = base[i * 3 + 2] + (i < half ? -o : o); P.needsUpdate = true; },
  };
}

// ---------- השלטים (אטלס השלטים של העיר) ----------
function addSigns(env) {
  const { Y, Z, door: D } = HOTEL, b = env.signBoard;
  if (!b) return;
  const cell = (w, h, title, sub, bg, fg, acc, size = 0.5) => b.cell(w, h, (x, W, H) => {
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); } else x.clearRect(0, 0, W, H);
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${Math.round(H * size)}px ${FONT}`; x.fillStyle = fg; x.fillText(title, W / 2, sub ? H * 0.38 : H * 0.54);
    if (sub) { x.font = `700 ${Math.round(H * size * 0.42)}px ${FONT}`; x.fillStyle = acc; x.fillText(sub, W / 2, H * 0.78); }
  });
  const big = cell(1024, 200, 'מלון המפרש', '', '#F6F4EE', '#17606B', '', 0.8);
  b.add(big, new THREE.PlaneGeometry(13, 2.54), front(12.4, 0.5, 3.2)[0], Y + 13.2, Z, Math.PI / 2, [0.35, 1.5]);
  const can = cell(1024, 90, 'ברוכים הבאים · מלון המפרש', '', '#F6F4EE', '#1E6E78', '', 0.62);
  b.add(can, new THREE.PlaneGeometry(6.2, 0.54), D.x + 8.42, Y + 5.28, Z, Math.PI / 2, [0.3, 0.9]);
  const desk = cell(512, 110, 'קבלה', '', '#1E8C96', '#FFF3D6', '', 0.68), d = LOBBY.desk, mx = (d.x0 + d.x1) / 2 - 0.6;
  b.add(desk, new THREE.PlaneGeometry(2.6, 0.56), mx, Y + 3.2, d.z + 2.38, Math.PI, [0.75, 0.2]);
  const lift = cell(512, 170, 'מעלית', 'חדרים · מסעדה · תצפית', '#2C3A42', '#FFE6A6', '#FFFFFF', 0.46);
  b.add(lift, new THREE.PlaneGeometry(2.4, 0.8), LOBBY.lift.x + LOBBY.lift.r + 0.22, Y + 3.55, Z, Math.PI / 2, [0.75, 0.2]);
  const gate = cell(512, 150, 'מלון המפרש', 'הגשר פתוח להולכים ולרכב', '#1E8C96', '#FFFFFF', '#FFE6A6', 0.5), B = HOTEL.bridge;
  for (const s of [-1, 1]) b.add(gate, new THREE.PlaneGeometry(2.6, 0.76), B.x1 - 0.66, 4.4, bridgeAt(B.x1).z + s * (B.w + 0.7), Math.PI / 2, [0.2, 0.9]);
}

// ---------- המפרש: בד לבן באמצע החזית, מתנפח קדימה; בלילה מואר בלבן חם שעובר לתכלת ----------
function sailMesh() {
  const { Y, H } = HOTEL, n = 24, M = 8, P = [], T = [], idx = [], h0 = 17, h1 = H * 0.95;
  for (let k = 0; k <= n; k++) {
    const t = k / n, h = h0 + (h1 - h0) * t, hw = (0.145 + 0.02 * Math.sin(Math.PI * t)) * (1 - 0.35 * t * t * t);
    for (let j = 0; j <= M; j++) { const s = j / M, p = front(h, 0.5 - hw + 2 * hw * s, 1.35 + 2.6 * Math.sin(Math.PI * s) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) + 0.3); P.push(p[0], Y + h, p[1]); T.push(s, t); }
  }
  for (let k = 0; k < n; k++) for (let j = 0; j < M; j++) { const a = k * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(T), 2));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight, uTime: U.uTime, uSun: U.uSun, uSunCol: U.uSunCol, uSkyHor: U.uSkyHor }, vertexShader: SAIL_VERT, fragmentShader: SAIL_FRAG, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, mat);
  m.name = 'sail-hotel-membrane'; m.matrixAutoUpdate = false; m.castShadow = true; m.receiveShadow = false; m.userData.tcShadowSet = true;
  return m;
}
const SAIL_VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN; varying vec2 vUv; varying vec3 vW;
void main(){
  vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;
// המפרש: בד לבן עם תפרים אנכיים ואופקיים, מואר מהשמש; בלילה — מואר בעדינות מלמטה, בלי צבעים זועקים
const SAIL_FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uNight; uniform float uTime; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSkyHor;
varying vec3 vN; varying vec2 vUv; varying vec3 vW;
void main(){
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  float seamU = 1.0 - smoothstep(0.0, 0.02, abs(fract(vUv.x * 10.0) - 0.5) * 2.0 - 0.94);
  float seamV = 1.0 - smoothstep(0.0, 0.05, abs(fract(vUv.y * 16.0) - 0.5) * 2.0 - 0.9);
  float seam = max(seamU, seamV) * 0.12;
  vec3 base = vec3(0.93, 0.93, 0.91) * (1.0 - seam);
  float dif = max(dot(N, normalize(uSun)), 0.0);
  vec3 c = base * (uSkyHor * 0.95 + uSunCol * dif * 0.7 + 0.18) * (1.0 - uNight * 0.85);
  // זרקורים מלמטה על בד לבן: לבן חם בבסיס, תכלת עדין למעלה, ונשימה איטית
  float breath = 0.94 + 0.06 * sin(uTime * 0.35 - vUv.y * 3.0);
  float beam = 0.82 + 0.18 * pow(0.5 + 0.5 * cos((vUv.x - 0.5) * 18.85), 2.0) * (1.0 - vUv.y);
  vec3 glow = mix(vec3(0.95, 0.78, 0.55), vec3(0.40, 0.55, 0.72), smoothstep(0.05, 0.95, vUv.y)) * mix(0.78, 0.46, vUv.y);
  c += glow * beam * breath * (0.7 + 1.2 * vUv.x * (1.0 - vUv.x)) * uNight * (1.0 - seam * 2.0);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
