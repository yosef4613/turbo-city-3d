// העגלה של החווה (r8-herd): עגלת עץ אדומה עם שני גלגלים, רתומה לסוס אחד או לחמור אחד — אף פעם לא שני מינים יחד. נוסעים בה רק בתוך החווה.
// F ליד העגלה: בוחרים את מי לרתום; החיה יוצאת מהחצר והולכת לבד אל בין היצולים. F שוב: עולים. חצים / WASD — נוהגים, E — יורדים.
// העגלה, היצולים והחיה הם גוף אחד (עגלה דו־גלגלית): הראשית — הציר על הקרקע, החיה HORSE מ' לפניו. במסגרת המקומית (u, v), כיוון (sin h, cos h).
import * as THREE from 'three';
import { GeoBuilder, lin } from '../vehicles/geo.js';
import { KL, KR, putHand, aimHand, fingers } from '../player/animator.js';
import { FARM as F, BOUNDS, PENS, farmW, farmL } from '../../shared/farm.js';
import { MODE } from './herd_sim.js';

const HORSE = 2.5, PARK = { u: 31.2, v: 172.6, h: Math.PI }, SEAT = { z: -0.12 }, RIDER = { y: 0.89, z: 0.2, h: 0.44 }, WR = 0.62;
export const CART_PRICE = 650;
const fx = (c, metal = 0, rough = 0.6) => ({ c: lin(c), mr: [metal, rough] });
const RED = fx('#a3282a'), RED2 = fx('#7d1d17'), YEL = fx('#e8b02a'), WOOD = fx('#a9794a'), DK = fx('#6b4a2c'), IR = fx('#3a3d42', 0.4), LEA = fx('#3b2416'), CUSH = fx('#2f5d34'), HAY = fx('#d9b95c');

/** גאומטריה: הראשית — הציר על הקרקע, קדימה ‎-Z. back — גובה הגב של החיה (0 — בלי רתמה), w — חצי הרוחב שלה */
function cartGeo(back = 0, w = 0.3) {
  const B = new GeoBuilder(6000), tube = (p, q, r, a) => B.sweep([p, q], [r, r], a, { seg: 6, ref: Math.abs(q[1] - p[1]) > 0.7 * Math.hypot(q[0] - p[0], q[2] - p[2]) ? [1, 0, 0] : [0, 1, 0] });
  // גלגלים: נבנים ראשונים (wheelN קודקודים), כדי שאפשר יהיה לסובב אותם
  for (const s of [-1, 1]) { const x = s * 0.84, n = 18, P = (i, r, dx) => [x + dx, WR + Math.cos((i / n) * 6.28319) * r, Math.sin((i / n) * 6.28319) * r];
    for (let i = 0; i < n; i++) { const o = [P(i, WR, -0.03), P(i + 1, WR, -0.03), P(i + 1, WR, 0.03), P(i, WR, 0.03)], q = [P(i, WR - 0.07, -0.03), P(i + 1, WR - 0.07, -0.03), P(i + 1, WR - 0.07, 0.03), P(i, WR - 0.07, 0.03)]; B.quad(o[0], o[3], o[2], o[1], IR); B.quad(q[0], q[1], q[2], q[3], YEL); B.quad(o[0], o[1], q[1], q[0], YEL); B.quad(o[3], q[3], q[2], o[2], YEL); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28319; tube([x, WR, 0], [x, WR + Math.cos(a) * (WR - 0.05), Math.sin(a) * (WR - 0.05)], 0.02, YEL); } B.cyl(x, WR, 0, 0.09, 0.09, 0.14, 'x', RED2, 12); }
  const wheelN = B.n;
  tube([-0.84, WR, 0], [0.84, WR, 0], 0.035, IR); for (const s of [-1, 1]) { B.box(s * 0.42, 0.68, 0, 0.08, 0.1, 0.9, DK); B.box(s * 0.66, 0.98, 0.05, 0.05, 0.34, 1.9, RED); B.box(s * 0.66, 1.17, 0.05, 0.09, 0.05, 1.96, YEL); B.box(s * 0.7, 0.98, 0.05, 0.01, 0.05, 1.7, YEL); }
  B.box(0, 0.78, 0.05, 1.34, 0.06, 1.9, WOOD); for (const z of [-0.9, 1.0]) { B.box(0, 0.98, z, 1.34, 0.34, 0.05, RED); B.box(0, 1.17, z, 1.4, 0.05, 0.09, YEL); }
  B.box(0, 1.16, SEAT.z + 0.12, 1.22, 0.05, 0.4, WOOD); B.rbox(0, 1.215, SEAT.z + 0.12, 1.1, 0.07, 0.36, 0.03, CUSH, 2); B.box(0, 1.4, SEAT.z + 0.4, 1.22, 0.2, 0.04, RED); B.box(0, 1.51, SEAT.z + 0.4, 1.28, 0.05, 0.07, YEL); for (const s of [-1, 1]) B.box(s * 0.56, 1.3, SEAT.z + 0.4, 0.05, 0.4, 0.05, DK);
  for (const [x, z, a] of [[-0.3, 0.62, 0.1], [0.32, 0.66, -0.15]]) { B.box(x, 0.98, z, 0.5, 0.34, 0.42, HAY, a); for (const e of [-0.12, 0.12]) B.box(x + e, 0.985, z, 0.02, 0.35, 0.43, LEA, a); }
  // היצולים: מהמרכב אל צידי החיה
  const hy = back ? back * 0.66 : 0.62, sw = Math.max(0.36, w + 0.09); for (const s of [-1, 1]) { B.sweep([[s * 0.5, 0.72, -0.7], [s * 0.5, hy * 0.95 + 0.04, -1.2], [s * sw, hy, -1.75], [s * sw, hy, -HORSE - 0.55]], [0.035, 0.034, 0.03, 0.022], RED, { seg: 6, ref: [0, 1, 0] }); }
  if (back) { const n = 14, hoop = (z, r, h0, c, t) => { const P = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (i / n); return [Math.cos(a) * (w + r), h0 + Math.sin(a) * (back + r - h0), z]; }); B.sweep(P, P.map(() => t), c, { seg: 5, ref: [0, 0, 1] }); };
    hoop(-HORSE + 0.12, 0.02, hy, LEA, 0.024); hoop(-HORSE - 0.35, 0.03, hy, RED2, 0.034); hoop(-HORSE + 0.55, 0.02, hy, LEA, 0.016); // חגורת הגב, הקולר והרצועה האחורית
    B.box(0, back + 0.03, -HORSE + 0.12, 0.3, 0.07, 0.34, RED2); for (const s of [-1, 1]) { tube([s * (w + 0.03), hy + 0.02, -HORSE - 0.35], [s * (w + 0.03), hy + 0.02, -HORSE + 0.55], 0.014, LEA); B.sweep([[s * 0.1, 1.52, SEAT.z - 0.52], [s * 0.16, back + 0.14, -HORSE + 0.4], [s * 0.14, back + 0.2, -HORSE - 0.7]], [0.008, 0.008, 0.008], LEA, { seg: 4, ref: [0, 1, 0] }); } }
  const g = B.build('detail'); g.name = 'farm-cart'; B.release(); g.userData.wheelN = wheelN; return g;
}

// יושב ומחזיק את המושכות
const reins = (p, k, t) => { const a = Math.sin(t * 2.2) * 0.02, hy = p.hy; for (const K of [KL, KR]) { putHand(p, K, k, K.sx * 0.1, hy + 0.27 + a * K.sx, -0.42, 0.35 * K.sx); aimHand(p, K, k, -K.sx * 0.2, 0, -0.98, -K.sx, -0.1, 0); fingers(p, K, k, 0.92, 0.8, 0); } p.hdp += 0.04 * k; };

/** o: { ctx, call, herd, mat, P, site(), prompt, toast, sound, photo } */
export function createCart({ ctx, call, herd, mat, P, site, prompt, toast, sound, photo }) {
  const { sim, rules } = herd, geos = { '': cartGeo(), horse: cartGeo(1.46, 0.3), donkey: cartGeo(1.08, 0.235) };
  const base = Object.fromEntries(Object.entries(geos).map(([k, g]) => [k, g.attributes.position.array.slice(0, g.userData.wheelN * 3)])), norm = Object.fromEntries(Object.entries(geos).map(([k, g]) => [k, g.attributes.normal.array.slice(0, g.userData.wheelN * 3)]));
  const mesh = new THREE.Mesh(geos[''], mat); mesh.name = 'farm-cart'; mesh.castShadow = false; mesh.receiveShadow = true; mesh.userData.shadow = false; mesh.userData.tcShadowSet = true; mesh.visible = false; for (const g of Object.values(geos)) { g.computeBoundingSphere(); g.boundingSphere.radius += 0.5; }
  const C = { ...PARK, owned: false, s: 0, steer: 0, spin: 0, y: 0, pitch: 0 };
  let yoke = null, come = null, ride = null, rects = null, menu = null, n = 0, shown = '', hoof = 0, last = 0; const view = { yaw: 0, pitch: 0, idle: 99 }, camAt = { yaw: 0, on: false };
  const ground = (u, v) => { const [x, z] = farmW(u, v), y = call('world', 'heightAt', x, z); return Number.isFinite(y) ? y : 0; };
  const front = (d, o = {}) => { o.u = C.u + Math.sin(C.h) * d; o.v = C.v + Math.cos(C.h) * d; return o; };
  const agent = () => (yoke ? sim.byId.get(yoke) : null);
  // ---------- מכשולים: כל מה שעוצר רכב באתר, במסגרת המקומית ----------
  function walls() { if (rects) return rects; const S = site(); if (!S || !S.ready) return []; rects = S.statics.map((s) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of s.pts) { const [u, v] = farmL(p[0], p[1]); a = Math.min(a, u); b = Math.min(b, v); c = Math.max(c, u); d = Math.max(d, v); } return [a, b, c, d]; }); return rects; }
  const PROBE = [[0, 0.95], [1.2, 0.55], [HORSE, 0.5], [HORSE + 1.1, 0.4]];
  function hit(u, v, h) { const L = walls(), s = Math.sin(h), c = Math.cos(h); for (const [d, r] of PROBE) { const x = u + s * d, y = v + c * d; if (x < BOUNDS.u0 + r + 0.2 || x > BOUNDS.u1 - r - 0.2 || y < BOUNDS.v0 + r + 0.3 || y > BOUNDS.v1 - r - 0.2) return true; for (let i = 0; i < L.length; i++) { const b = L[i], ex = Math.max(b[0] - x, 0, x - b[2]), ey = Math.max(b[1] - y, 0, y - b[3]); if (ex * ex + ey * ey < r * r) return true; } } return false; }

  // ---------- רותמים ומתירים ----------
  function harness(id) { // מין אחד וחיה אחת בלבד: מי שרתום משתחרר קודם
    const a = sim.byId.get(id); if (!a || (a.k !== 'horse' && a.k !== 'donkey') || come) return false; if (yoke) release();
    yoke = id; const p = front(HORSE), path = []; const Q = PENS.horses;
    if (sim.inShed(a)) path.push([a.u, Q.shed[1] - 1.6]); if (a.v > Q.v0) path.push([Q.gate[1], Q.v0 + 1.6], [Q.gate[1], Q.v0 - 2.2]); const q = front(HORSE + 3); path.push([q.u, q.v], [p.u, p.v]);
    a.st = MODE.YOKED; a.slot = -1; come = { a, path, i: 0, t: 0 }; sound(a.k === 'horse' ? 'neigh' : 'bray', { volume: 0.4 }); toast(`${a.name} בדרך אל העגלה`, 'info'); ctx.emit('farm:cart', { what: 'harness', id }); return true;
  }
  function arrived() { const a = come.a; come = null; C.s = 0; mesh.geometry = geos[a.k]; shown = a.k; hold(); toast(`${a.name} רתום. F — עולים לעגלה`, 'ok'); }
  function release(msg) { const a = agent(); come = null; yoke = null; mesh.geometry = geos['']; shown = ''; if (a) { a.st = MODE.STAND; sim.home(a.k); sim.place(a); a.sp = 0; if (msg) toast(`${a.name} חזר לחצר`, 'info'); } }
  function hold() { const a = agent(); if (!a || come) return; const p = front(HORSE); a.u = p.u; a.v = p.v; a.h = C.h; a.sp = Math.abs(C.s); a.y = ground(a.u, a.v); }
  function stepCome(dt) {
    const c = come, a = c.a; c.t += dt; const [tu, tv] = c.path[c.i], eu = tu - a.u, ev = tv - a.v, e = Math.hypot(eu, ev), last1 = c.i === c.path.length - 1;
    if (c.t > 25) { a.u = c.path[c.path.length - 1][0]; a.v = c.path[c.path.length - 1][1]; a.h = C.h; arrived(); return; }
    if (e < (last1 ? 0.1 : 0.5)) { if (last1) { a.sp = 0; const w = C.h - a.h, q = w - Math.round(w / 6.28318) * 6.28318; a.h += Math.max(-3 * dt, Math.min(3 * dt, q)); if (Math.abs(q) < 0.06) arrived(); } else c.i++; return; }
    let w = Math.atan2(eu, ev) - a.h; w -= Math.round(w / 6.28318) * 6.28318; const back = last1 && Math.abs(w) > 1.6; // נכנס לאחור אל בין היצולים
    if (back) { w -= Math.sign(w) * Math.PI; a.h += Math.max(-2 * dt, Math.min(2 * dt, w)); a.sp = 0.9; } else { a.h += Math.max(-3.4 * dt, Math.min(3.4 * dt, w)); a.sp = (last1 ? 1.4 : 3.6) * Math.max(0.12, Math.cos(w)); }
    const d = Math.min(e, a.sp * dt); a.u += (eu / e) * d; a.v += (ev / e) * d; a.y = ground(a.u, a.v);
  }

  // ---------- הנסיעה ----------
  const PU = { x: 0, y: 0, z: 0, heading: 0, speed: 0, run: 0, seat: 1, seatH: RIDER.h, visible: true };
  function mount() {
    if (ride || !yoke || come) return false; const a = agent(); ride = { t: 0, from: { x: P.x, y: P.y, z: P.z }, d: 0, a }; C.s = 0; C.steer = 0; camAt.on = false; rects = null;
    call('player', 'setControlEnabled', false); call('player', 'viewInto', view); ride.yaw0 = view.yaw; call('player', 'setAction', 'custom', { prop: null, pose: reins }); rules.S.n.rides++; ctx.emit('farm:cart', { what: 'ride', id: yoke }); return true;
  }
  function off(quiet = false) {
    if (!ride) return; ride = null; C.s = 0; call('player', 'setAction', null, { prop: null }); call('player', 'puppet', null); call('player', 'setControlEnabled', true); call('render', 'setCameraOverride', null); prompt(null);
    const L = walls(), side = [1, -1].map((s) => [C.u + Math.cos(C.h) * s * 1.5, C.v - Math.sin(C.h) * s * 1.5]), ok = side.find(([u, v]) => u > BOUNDS.u0 + 1 && u < BOUNDS.u1 - 1 && v > BOUNDS.v0 + 1 && v < BOUNDS.v1 - 1 && !L.some((b) => u > b[0] - 0.4 && u < b[2] + 0.4 && v > b[1] - 0.4 && v < b[3] + 0.4)) || side[0], [x, z] = farmW(ok[0], ok[1]);
    call('player', 'teleport', x, z, -C.h - F.a + Math.PI); if (!quiet) sound('land', { volume: 0.4 });
  }
  function step(dt) {
    if (!C.owned) return; if (ride && call('player', 'mode') !== 'foot') off(true);
    if (come) stepCome(dt);
    if (!ride) { if (yoke && !come && Math.hypot(P.u - C.u, P.v - C.v) > 45) { release(); Object.assign(C, PARK); } hold(); return; }
    const inp = ctx.input, R = ride; R.t += dt; const a = R.a, fast = rules.brushed(rules.S.list.find((q) => q.id === yoke) || {}), top = (a.k === 'horse' ? 5.2 : 3.8) * (fast ? 1.25 : 1);
    const up = inp.down('up') ? 1 : 0, dn = inp.down('down') ? 1 : 0, lr = (inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0), want = R.t < 0.8 ? 0 : up ? top : dn ? (C.s > 0.3 ? 0 : -1) : 0;
    C.s += Math.max(-(dn ? 6 : 2.4) * dt, Math.min(2.2 * dt, want - C.s)); if (Math.abs(C.s) < 0.02 && !want) C.s = 0; C.steer += (lr * 0.62 - C.steer) * Math.min(1, dt * 4);
    if (C.s) { // סיבוב: בכיוון השעון על המסך = h קטֵן (u מזרחה, v דרומה)
      const h = C.h - (C.s / HORSE) * Math.tan(C.steer) * dt, u = C.u + Math.sin(h) * C.s * dt, v = C.v + Math.cos(h) * C.s * dt;
      if (!hit(u, v, h) || hit(C.u, C.v, C.h)) { C.h = h; C.u = u; C.v = v; C.spin -= (C.s * dt) / WR; R.d += Math.abs(C.s * dt); } else { if (Math.abs(C.s) > 1.5) sound('land', { volume: 0.35 }); C.s = 0; if (ctx.clock && R.t - last > 4) { last = R.t; toast(C.v < BOUNDS.v0 + 6 ? 'העגלה נשארת בתוך החווה' : 'אי אפשר לעבור כאן. חץ למטה — אחורה', 'info'); } }
      if ((hoof += Math.abs(C.s) * dt) > 1.15) { hoof = 0; sound('land', { volume: 0.16 }); }
    }
    hold(); seat(R);
    if (R.t > 0.8) { prompt({ keys: ['E'], text: 'לרדת מהעגלה', sub: `${a.name} · ${Math.round(Math.abs(C.s) * 3.6)} קמ״ש${fast ? ' · מוברש ומהיר' : ''}`, small: true }); if (inp.pressed('use')) { inp.consume('use'); off(); } }
  }
  function seat(R) {
    const [x, z] = farmW(C.u - Math.sin(C.h) * RIDER.z, C.v - Math.cos(C.h) * RIDER.z), y = ground(C.u, C.v) + RIDER.y, k = Math.min(1, R.t / 0.75), e = k * k * (3 - 2 * k), f = R.from; PU.x = f.x + (x - f.x) * e; PU.z = f.z + (z - f.z) * e; PU.y = f.y + (y - f.y) * e + 0.35 * Math.sin(e * Math.PI); PU.heading = Math.PI - (C.h + F.a); PU.seat = k > 0.7 ? 1 : 0; PU.speed = k < 0.7 ? 1.4 : 0; call('player', 'puppet', PU);
  }
  // ---------- פריים ----------
  function frame(dt, near, maxD) {
    const cam = call('render', 'camera'), on = C.owned && near; if (!on || !cam) { mesh.visible = false; return; }
    const [x, z] = farmW(C.u, C.v), y = ground(C.u, C.v), p = front(1.6), y1 = ground(p.u, p.v); C.y = y; C.pitch = Math.atan2(y1 - y, 1.6); mesh.position.set(x, y, z); mesh.rotation.set(C.pitch, C.h + F.a + Math.PI, 0, 'YXZ'); mesh.visible = Math.hypot(cam.position.x - x, cam.position.z - z) < maxD;
    const g = mesh.geometry; if (Math.abs(C.spin - (g.userData.spin || 0)) > 0.01) { g.userData.spin = C.spin; const b = base[shown], m = norm[shown], A = g.attributes.position.array, M = g.attributes.normal.array, c = Math.cos(C.spin), s = Math.sin(C.spin); for (let i = 0; i < b.length; i += 3) { const py = b[i + 1] - WR, pz = b[i + 2]; A[i + 1] = WR + py * c - pz * s; A[i + 2] = py * s + pz * c; M[i + 1] = m[i + 1] * c - m[i + 2] * s; M[i + 2] = m[i + 1] * s + m[i + 2] * c; } g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; }
    if (yoke) { const a = agent(), [ax, az] = farmW(a.u, a.v); sim.follow(a.k, ax, az); }
    if (ride && ride.t > 0.35) { // מאחור ומעל, והעכבר מסובב
      call('player', 'viewInto', view); const turn = view.idle < 2.2 ? view.yaw - (ride.vy ?? view.yaw) : 0; ride.vy = view.yaw; ride.off = view.idle < 2.2 ? (ride.off || 0) + turn : (ride.off || 0) * (1 - Math.min(1, dt * 1.6)); const want = Math.PI - (C.h + F.a) + (ride.off || 0); if (!camAt.on) { camAt.on = true; camAt.yaw = want; } let w = want - camAt.yaw; w -= Math.round(w / 6.28318) * 6.28318; camAt.yaw += w * Math.min(1, dt * 3.2);
      const D = 6.6, cx = x - Math.sin(camAt.yaw) * D, cz = z + Math.cos(camAt.yaw) * D, cy = Math.max(y, call('world', 'heightAt', cx, cz) || y) + 3.5; call('render', 'setCameraOverride', { x: cx, y: cy, z: cz, lx: x + Math.sin(PU.heading) * 1.8, ly: y + 1.45, lz: z - Math.cos(PU.heading) * 1.8, fov: 60 });
    }
  }

  // ---------- F ליד העגלה ----------
  const nearCart = () => C.owned && P.foot && !ride && Math.min(Math.hypot(P.u - C.u, P.v - C.v), Math.hypot(P.u - C.u - Math.sin(C.h) * 1.4, P.v - C.v - Math.cos(C.h) * 1.4)) < 2.3;
  function describe() {
    if (come) return { keys: [], text: `${come.a.name} בדרך לעגלה`, sub: 'עוד רגע אפשר לעלות' };
    if (yoke) return { keys: ['F'], text: 'לעלות לעגלה', sub: `${agent().name} רתום`, act: () => pick() };
    return { keys: ['F'], text: 'לרתום את העגלה', sub: 'סוס אחד או חמור אחד', act: () => pick() };
  }
  function pick() {
    const cards = []; if (yoke) cards.push({ label: 'לעלות לעגלה', item: { name: 'לעלות לעגלה', verb: 'לעלות', note: `${agent().name} מושך`, art: { draw: (cv) => photo.draw('cart', 0, cv) } }, run: mount }, { label: 'להתיר', item: { name: 'להתיר את ' + agent().name, verb: 'להתיר', note: 'חוזר לחצר הסוסים', art: { draw: (cv) => photo.draw(agent() ? agent().k : 'horse', agent() ? agent().look : 0, cv) } }, run: () => release(true) });
    for (const a of rules.S.list) if ((a.kind === 'horse' || a.kind === 'donkey') && a.id !== yoke && !a.out) cards.push({ label: herd.nameOf(a), item: { name: herd.nameOf(a), verb: 'לרתום', note: (a.kind === 'horse' ? 'סוס' : 'חמור') + (rules.brushed(a) ? ' · מוברש ומהיר' : ''), art: { draw: (cv) => photo.draw(a.kind, herd.lookOf(a), cv) } }, run: () => harness(a.id) });
    menu = { id: 'farm-cart:' + ++n, cards }; call('ui', 'choice', menu.id, yoke ? 'העגלה' : 'את מי רותמים לעגלה?', cards.map((c, i) => ({ id: i, label: c.label, item: c.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'side' });
  }
  ctx.on('mission:started', () => { if (ride) off(true); });
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const c = menu.cards[e.choice]; menu = null; if (c) c.run(); });
  return {
    mesh, C, geo: () => geos[''], nearCart, describe, step, frame, mount, off, harness, release, riding: () => !!ride, yoked: () => yoke, coming: () => !!come,
    sense: (me) => { me.u = C.u + Math.sin(C.h) * 1.2; me.v = C.v + Math.cos(C.h) * 1.2; me.h = C.h; me.speed = Math.abs(C.s); me.foot = false; me.hl = 2.6; },
    own(on) { C.owned = !!on; }, reset() { if (ride) off(true); if (yoke) release(); Object.assign(C, PARK, { s: 0, steer: 0 }); },
    state: () => ({ owned: C.owned, yoke, coming: !!come, riding: !!ride, u: Math.round(C.u * 10) / 10, v: Math.round(C.v * 10) / 10, h: Math.round(C.h * 100) / 100, s: Math.round(C.s * 100) / 100, d: ride ? Math.round(ride.d) : 0 }),
    dispose() { if (ride) off(true); mesh.removeFromParent(); for (const g of Object.values(geos)) g.dispose(); },
  };
}
