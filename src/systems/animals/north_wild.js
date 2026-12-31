// הטבע של הצפון (r8-north): יעלים על המדרון שמתחת למצפה, צבאים באחו, עיט מעל הרכס, דוכיפות בקרחת היער, חסידות נודדות באביב ובסתיו
// (חוצות את שמי העיר ונחות באגם), ובלילה — ינשוף, שועל, קיפוד וגחליליות. כל מין — קריאת ציור אחת, ולכל היותר MAX_DRAWS מינים יחד.
// החומר — sharedMaterial (בלי תוכנית שיידר נוספת). בעיר לא מצויר כלום, חוץ מהלהקה הנודדת בדקות שהיא עוברת.
// אף חיה לא נפגעת: מי שעל הקרקע בורח מרכב לפני שהוא מגיע, ואם הוא כבר ליד — קופץ הצדה ממסלולו.
import { inScene } from '../../core/far_region.js';
import * as THREE from 'three';
import { sharedMaterial, setLook } from './farm.js';
import { gazelle } from './wild2.js';
import { ibex, fox as foxShape, eagle, stork, hoopoe, owl, hedgehog, firefly } from './north_models.js';
import { animalMesh, put4, pack, ATTRS } from './material.js';
import { hash } from './kit.js';
import { PED_CROWDS } from '../../shared/ped_crowds.js';
import { LAKE, LOOK as VIEW, HOUSES, lakeEdge, northKind, inNorth, houseAt, yardOf } from '../../shared/north.js';

const TAU = Math.PI * 2, MAX_DRAWS = 3, hyp = (a, b) => Math.sqrt(a * a + b * b), wrap = (a) => a - Math.round(a / TAU) * TAU, cl = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// make, כמה, עד איזה מרחק (מ'), גוונים [ראשי, 0, שני, כמה מהשני]
const KIND = {
  ibex: { make: ibex, n: 4, far: 260, looks: [['#a48764', 0, '#e8dcc6', 0.5], ['#93764f', 0, '#e0d2b8', 0.5]] },
  gazelle: { make: gazelle, n: 5, far: 260, looks: [['#b98352', 0, '#f3ece0', 0.55], ['#c08e5e', 0, '#f3ece0', 0.55]] },
  eagle: { make: eagle, n: 1, far: 900 }, hoopoe: { make: hoopoe, n: 2, far: 70 }, stork: { make: stork, n: 34, far: 900 },
  owl: { make: owl, n: 1, far: 90 }, fox: { make: foxShape, n: 1, far: 130, looks: [['#b8602a', 0, '#f3e8da', 0.55]] }, hedgehog: { make: hedgehog, n: 2, far: 32 }, firefly: { make: firefly, n: 36, far: 90 },
};
const KINDS = Object.keys(KIND);
export const WILD_NAMES = { ibex: 'יעל', gazelle: 'צבי', eagle: 'עיט', hoopoe: 'דוכיפת', stork: 'חסידה', owl: 'ינשוף', fox: 'שועל', hedgehog: 'קיפוד', firefly: 'גחלילית' };
// עדרים: המרכז, רדיוס השיטוט, מהירות הליכה וריצה, צעד, מרחק הבריחה מרכב ומהולך רגל, גדלים
export const HERDS = [
  { kind: 'gazelle', x: 2012, z: -240, r: 13, walk: 0.7, run: 11.5, step: 0.17, car: 34, foot: 15, size: [1.12, 1, 1, 1.02, 0.66] },
  { kind: 'ibex', x: 2086, z: -733, r: 10, walk: 0.5, run: 7.5, step: 0.14, car: 26, foot: 12, size: [1.18, 0.96, 0.94, 0.58] },
];
const HOOPOES = { x: 2134, z: -286, r: 9 }, REST = { x: 0, z: 0, n: 14 };
{ let a = 3.5; let d = 60; while (lakeEdge(LAKE.x + Math.cos(a) * d, LAKE.z + Math.sin(a) * d) < -1.6) d += 0.5; REST.x = LAKE.x + Math.cos(a) * d; REST.z = LAKE.z + Math.sin(a) * d; void a; }

export function createWild(ctx) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } }, W = api('world'), R = api('render'), H = (x, z) => W.heightAt(x, z);
  const mat = sharedMaterial(), group = new THREE.Group(), mesh = {}, shown = [], lin = new THREE.Color(); group.name = 'north-wild';
  for (const k of KINDS) { const K = KIND[k], m = mesh[k] = animalMesh(K.make(), mat, K.n, 'wild-' + k); m.visible = false; m.userData.at = ATTRS.map((a) => m.geometry.attributes[a]); group.add(m); for (let i = 0; i < K.n; i++) { if (K.looks) setLook(m.geometry.attributes, i, K.looks[i % K.looks.length], hash(i + 3)); else put4(m.geometry.attributes.iC, i, pack(1, 1, 1), 0, pack(1, 1, 1), 0); } }
  { const g = mesh.firefly.geometry.attributes; for (let i = 0; i < KIND.firefly.n; i++) put4(g.iC, i, pack(3.6, 4, 0.7), 0, pack(3.6, 4, 0.7), 0); }
  R.add(group); PED_CROWDS.add(group);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), n = {}, near = {}, cam = { x: 0, y: 0, z: 0 };
  let t = 0, tick = 0, on = true, seed = 7, minCar = 99; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- סכנה ----------
  const vlist = [], me = { x: 0, y: 0, z: 0, foot: true, v: 0, vid: null }, cars = [];
  function read(dt) {
    const pl = api('player'), p = pl.position(); me.v = me.v * 0.7 + 0.3 * Math.min(20, hyp(p.x - me.x, p.z - me.z) / Math.max(dt, 0.01)); me.x = p.x; me.y = p.y; me.z = p.z; me.foot = pl.mode() === 'foot'; me.vid = pl.vehicle ? pl.vehicle() : null;
    if (me.z > 60) { cars.length = 0; return; } // מחוץ לצפון אין מי שיברח
    const V = api('vehicles'), l = V.listInto ? V.listInto(vlist) || vlist : V.list() || []; let c = 0; for (let i = 0; i < l.length; i++) { const v = l[i]; if (v.z > 40 || Math.abs(v.x - me.x) > 260 || Math.abs(v.z - me.z) > 260) continue; const o = cars[c] || (cars[c] = {}); o.x = v.x; o.z = v.z; o.vx = Math.sin(v.heading || 0) * (v.speed || 0); o.vz = -Math.cos(v.heading || 0) * (v.speed || 0); c++; } cars.length = c;
  }
  const T = { x: 0, z: 0, d: 0, side: false, vx: 0, vz: 0 };
  function threat(x, z, car, foot) {
    let best = 1e9; T.side = false;
    for (const c of cars) {
      const dx = x - c.x, dz = z - c.z, d = hyp(dx, dz), sp = hyp(c.vx, c.vz); if (d > 110) continue; if (d < minCar) minCar = d;
      const k = sp > 0.5 ? cl((dx * c.vx + dz * c.vz) / (sp * sp), 0, 3) : 0, m = hyp(dx - c.vx * k, dz - c.vz * k); // הנקודה הקרובה ביותר ב-3 השניות הבאות
      if ((sp > 1.5 && (d < car || m < 11)) || d < 7) if (d < best) { best = d; T.x = c.x; T.z = c.z; T.d = d; T.side = m < 5 && d < 24 && sp > 2; T.vx = c.vx / (sp || 1); T.vz = c.vz / (sp || 1); }
    }
    if (me.foot) { const d = hyp(x - me.x, z - me.z); if (d < foot * (0.65 + Math.min(1, me.v / 5)) && d < best) { best = d; T.x = me.x; T.z = me.z; T.d = d; T.side = false; } }
    return best < 1e8;
  }
  const free = (x, z) => { if (!inNorth(x, z, -8) || lakeEdge(x, z) < 3) return false; const k = northKind(x, z); return k === 0 || k === 3; };

  // ---------- העדרים ----------
  const herds = HERDS.map((h) => ({ ...h, on: false, list: h.size.map((s, i) => { const a = i * 2.4 + 1, r = h.r * (0.35 + 0.5 * hash(i + 5)), x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; return { x, z, y: 0, bx: x, bz: z, tx: x, tz: z, yaw: a, st: 0, t: 2 + i * 1.7, ph: i, amp: 0, eat: 0, mix: 0, pit: 0, s, i, vx: 0, vz: 0, hop: 0 }; }) }));
  function stepHerd(h, dt, night) {
    for (const a of h.list) {
      a.t -= dt; const danger = (tick + a.i) % 2 === 0 ? threat(a.x, a.z, h.car, h.foot) : false;
      if (danger) {
        a.st = 2; a.t = 3.2; let dx = a.x - T.x, dz = a.z - T.z, l = hyp(dx, dz) || 1; dx /= l; dz /= l;
        if (T.side) { const s = dx * -T.vz + dz * T.vx > 0 ? 1 : -1; dx = -T.vz * s; dz = T.vx * s; } // הצדה מהמסלול
        const w = Math.atan2(dx, dz); let ok = false; for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { let good = true; for (const d of [5, 11, 18]) if (!free(a.x + Math.sin(w + o) * d, a.z + Math.cos(w + o) * d)) { good = false; break; } if (good) { a.tx = a.x + Math.sin(w + o) * 24; a.tz = a.z + Math.cos(w + o) * 24; ok = true; break; } }
        if (!ok) { a.tx = a.x + dx * 12; a.tz = a.z + dz * 12; } a.fast = T.d < 12 ? 1.5 : 1;
      } else if (a.t <= 0) {
        const far = hyp(a.x - h.x, a.z - h.z) > h.r + 4; if (night && !far) { a.st = 3; a.t = 8; } else if (far || a.st === 0 || a.st === 3) { const q = rnd() * TAU, r = h.r * Math.sqrt(rnd()) * 0.9; const x = far && night ? a.bx : h.x + Math.cos(q) * r, z = far && night ? a.bz : h.z + Math.sin(q) * r; if (free(x, z)) { a.tx = x; a.tz = z; a.st = 1; a.t = 40; } else a.t = 1; } else { a.st = 0; a.t = 5 + rnd() * 11; a.look = rnd(); }
      }
      let sp = 0; if (a.st === 1 || a.st === 2) {
        const dx = a.tx - a.x, dz = a.tz - a.z, d = hyp(dx, dz); if (d < 0.4) { if (a.st === 1) { a.st = 0; a.t = 4 + rnd() * 9; a.look = rnd(); } else { a.tx = a.x + Math.sin(a.yaw) * 6; a.tz = a.z + Math.cos(a.yaw) * 6; if (!free(a.tx, a.tz)) { a.st = 0; a.t = 1; } } }
        else { const far = a.st === 1 && hyp(a.x - h.x, a.z - h.z) > h.r + 8, want = a.st === 2 ? h.run * (a.fast || 1) : far ? h.walk * 3 : h.walk, w = wrap(Math.atan2(dx, dz) - a.yaw); a.yaw += w * Math.min(1, dt * (a.st === 2 ? 7 : 2.2)); sp = want * (0.35 + 0.65 * Math.max(0, Math.cos(w))); a.sp = (a.sp || 0) + (sp - (a.sp || 0)) * Math.min(1, dt * 5); sp = a.sp; a.x += Math.sin(a.yaw) * sp * dt; a.z += Math.cos(a.yaw) * sp * dt; }
      } else a.sp = 0;
      const run = a.st === 2, q = Math.min(1, dt * 4); a.amp += ((sp > 0.05 ? h.step * (run ? 2.1 : 1) : 0) - a.amp) * q; a.ph += dt * (run ? 13 : 2 + sp * 5.5); a.hop = run ? Math.max(0, Math.sin(a.ph * 0.5)) * 0.42 * (h.kind === 'gazelle' ? 1 : 0.55) : a.hop * (1 - q);
      a.mix += ((a.st === 3 ? 1 : 0) - a.mix) * Math.min(1, dt * 1.6); a.eat += ((a.st === 0 && (a.look ?? 1) > 0.25 && !night ? 1 : 0) - a.eat) * q * 0.45;
      a.y = H(a.x, a.z); const e = 0.45, up = H(a.x + Math.sin(a.yaw) * e, a.z + Math.cos(a.yaw) * e) - H(a.x - Math.sin(a.yaw) * e, a.z - Math.cos(a.yaw) * e); a.pit += (-Math.atan(up / (2 * e)) * 0.85 - a.pit) * Math.min(1, dt * 8);
    }
  }

  // ---------- דוכיפות: מנקרות, ועפות לנקודה אחרת כשמתקרבים ----------
  const hoops = [0, 1].map((i) => ({ x: HOOPOES.x + i * 2.4, z: HOOPOES.z + i * 1.3, y: 0, yaw: i * 2, t: 2 + i, st: 0, k: 0, fx: 0, fz: 0, tx: 0, tz: 0, ph: i * 3, amp: 0, hp: 0 }));
  function stepHoop(a, i, dt) {
    a.t -= dt; if (a.st !== 2 && threat(a.x, a.z, 24, 6.5)) { a.st = 2; a.k = 0; a.fx = a.x; a.fz = a.z; const w = Math.atan2(a.x - T.x, a.z - T.z); for (const o of [0, 0.7, -0.7, 1.4, -1.4, 3.1]) { a.tx = a.x + Math.sin(w + o) * 19; a.tz = a.z + Math.cos(w + o) * 19; if (free(a.tx, a.tz) && hyp(a.tx - HOOPOES.x, a.tz - HOOPOES.z) < 34) break; } }
    if (a.st === 2) { a.k += dt / 2.3; const k = sm(0, 1, a.k), px = a.x, pz = a.z; a.x = a.fx + (a.tx - a.fx) * k; a.z = a.fz + (a.tz - a.fz) * k; if (hyp(a.x - px, a.z - pz) > 1e-4) a.yaw = Math.atan2(a.x - px, a.z - pz); a.y = H(a.x, a.z) + Math.sin(Math.PI * Math.min(1, a.k)) * 3.6; a.ph += dt * 24; a.mix = sm(0, 0.06, a.k) * sm(1, 0.94, a.k); a.amp = 1.05; if (a.k >= 1) { a.st = 0; a.t = 3; a.mix = 0; } return; }
    a.mix = 0; if (a.t <= 0) { a.st = a.st ? 0 : 1; a.t = a.st ? 1.4 : 2 + rnd() * 4; const q = Math.atan2(HOOPOES.x - a.x, HOOPOES.z - a.z); a.w = hyp(a.x - HOOPOES.x, a.z - HOOPOES.z) > HOOPOES.r ? q : a.yaw + (rnd() - 0.5) * 2.4; }
    if (a.st === 1) { a.yaw += wrap((a.w ?? 0) - a.yaw) * Math.min(1, dt * 5); const x = a.x + Math.sin(a.yaw) * 0.35 * dt, z = a.z + Math.cos(a.yaw) * 0.35 * dt; if (free(x, z)) { a.x = x; a.z = z; } a.ph += dt * 11; a.amp = 0.02; a.hp = 0; } else { a.amp = 0; a.hp = Math.sin(t * 5 + i * 2) > 0.2 ? 1.0 : 0.15; } a.y = H(a.x, a.z);
  }

  // ---------- חסידות ----------
  const season = () => { const s = R.season && R.season(); return s ? s.id : ['spring', 'summer', 'autumn', 'winter'][Math.floor((Math.max(1, ctx.clock.day) - 1) / 7) % 4]; };
  const flock = { on: false, k: 0, x0: 0, wait: 25, dir: 1 }, rest = { fly: 0, up: false, t: 0, list: Array.from({ length: REST.n }, (_, i) => { const a = i * 2.4, r = 1.6 + 1.25 * Math.sqrt(i) * 1.3; let x = REST.x + Math.cos(a) * r, z = REST.z + Math.sin(a) * r; for (let k = 0; k < 30 && lakeEdge(x, z) < -2.6; k++) { x += (REST.x - LAKE.x) / 80; z += (REST.z - LAKE.z) / 80; } return { x, z, yaw: a * 1.7, f: hash(i + 2) }; }) };
  function stepStorks(dt, mig, day) {
    // המעבר: באביב מהעיר צפונה אל האגם, בסתיו מהאגם דרומה. הקו עובר ליד השחקן, כך שרואים אותן מכל מקום
    if (!flock.on) { flock.wait -= dt; if (flock.wait < 0 && mig && day) { flock.on = true; flock.k = 0; flock.dir = season() === 'autumn' ? -1 : 1; flock.x0 = cl(me.x + (rnd() - 0.5) * 260, 500, 3200); flock.z0 = Math.min(3400, Math.max(me.z, 200) + 900); } }
    else { const L = flock.z0 - LAKE.z; flock.k += (14.5 * dt) / L; if (flock.k > 1) { flock.on = false; flock.wait = 200 + rnd() * 160; } }
    if (mig && day && inNorth(me.x, me.z, 150)) { if (threat(REST.x, REST.z, 38, 17)) { rest.up = true; rest.t = 26; } else if ((rest.t -= dt) < 0) rest.up = false; rest.fly = cl(rest.fly + (rest.up ? dt / 3.5 : -dt / 6), 0, 1); }
  }

  // ---------- לילה: שועל שחוצה לרגע, קיפודים ליד הבתים ----------
  const fox = { on: false, wait: 14, x: 0, z: 0, yaw: 0, t: 0, ph: 0 };
  function stepFox(dt, night) {
    if (fox.on) { fox.t -= dt; const hot = threat(fox.x, fox.z, 26, 10), sp = hot ? 11 : 5.2; const x = fox.x + Math.sin(fox.yaw) * sp * dt, z = fox.z + Math.cos(fox.yaw) * sp * dt; if (fox.t < 0 || !free(x, z)) { fox.on = false; fox.wait = 45 + rnd() * 50; return; } fox.x = x; fox.z = z; fox.ph += dt * (hot ? 19 : 12); return; }
    if (!night || (fox.wait -= dt) > 0) return; fox.wait = 3; if (!inNorth(me.x, me.z, 0) || me.z > -210) return;
    const c = R.camera(), e = c.matrixWorld.elements, fx = -e[8], fz = -e[10], l = hyp(fx, fz) || 1, d = 30 + rnd() * 22, s = rnd() < 0.5 ? 1 : -1, x = me.x + (fx / l) * d - (fz / l) * 17 * s, z = me.z + (fz / l) * d + (fx / l) * 17 * s, yaw = Math.atan2((fz / l) * s, (-fx / l) * s);
    for (let q = 0; q <= 34; q += 3) if (!free(x + Math.sin(yaw) * q, z + Math.cos(yaw) * q) || HOUSES.some((h) => hyp(h.x - x - Math.sin(yaw) * q, h.z - z - Math.cos(yaw) * q) < 17)) return;
    fox.on = true; fox.x = x; fox.z = z; fox.yaw = yaw; fox.t = 6.6;
  }
  const hogs = [HOUSES[4], HOUSES[9]].map((h) => { const Y = yardOf(h); return { h, a: [-Y.u - 1.1, Y.v0 + 1], b: [-Y.u - 1.1, Y.v1 - 2], d: 0 }; });
  const GLOW = [{ x: 1812, z: -428, r: 13 }, { x: 2134, z: -286, r: 14 }, { x: 1772, z: -636, r: 11 }];

  // ---------- צעד ----------
  function update(dt) {
    if (!on) return; tick++; t += dt; if (tick % 3 === 0 || tick < 3) read(dt * 3); if (me.z > 340 && !flock.on && tick % 60 !== 1) { flock.wait -= dt; if (flock.wait > 0) return; } const tod = ctx.clock.tod, night = tod > 20.2 || tod < 5.7, day = tod > 7.5 && tod < 18.3, sn = tick % 60 === 1 ? season() : update.sn; update.sn = sn; const mig = sn === 'spring' || sn === 'autumn';
    stepStorks(dt, mig, day);
    if (!inNorth(me.x, me.z, 340)) { for (const h of herds) h.on = false; fox.on = false; return; }
    for (const h of herds) { h.on = hyp(h.x - me.x, h.z - me.z) < 340; if (h.on) stepHerd(h, dt, night); }
    if (!night && hyp(HOOPOES.x - me.x, HOOPOES.z - me.z) < 110) hoops.forEach((a, i) => stepHoop(a, i, dt)); stepFox(dt, night);
  }

  // ---------- ציור ----------
  const wr = (k, x, y, z, yaw, pit, roll, s, ph, amp, mix, f, hp, hy, tail, ex) => {
    const m = mesh[k], i = n[k]; if (i >= KIND[k].n) return; const d = Math.sqrt((x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2); if (d > KIND[k].far) return; n[k]++; if (d < near[k]) near[k] = d;
    M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(pit, yaw, roll, 'YXZ')), S.set(s, s, s)); M4.toArray(m.instanceMatrix.array, i * 16); const at = m.userData.at; put4(at[0], i, ph % 628.3185, amp, mix, f); put4(at[1], i, hp, hy, tail, ex);
    if (k !== 'firefly' && d < 220 && shown.length < 40) shown.push({ kind: k, x, y, z });
  };
  let quiet = false;
  function frame() {
    if (!flock.on) { const c = R.camera(), e = c && c.matrixWorld.elements; if (e && !(e[14] < 700 && inNorth(e[12], e[14], 700))) { if (quiet) { inScene(ctx, group, false); return; } quiet = true; } else quiet = false; } else quiet = false; inScene(ctx, group, true); // רחוק מהצפון ואין להקה בשמיים: פעם אחת מכבים, ומשם כלום
    for (const k of KINDS) { n[k] = 0; near[k] = 1e9; } shown.length = 0; const c = R.camera(); if (!on || !c || !(c.layers.mask & 1)) { for (const k of KINDS) mesh[k].visible = false; return; }
    const e = c.matrixWorld.elements; cam.x = e[12]; cam.y = e[13]; cam.z = e[14]; const tod = ctx.clock.tod, night = tod > 20.2 || tod < 5.7, day = tod > 7.5 && tod < 18.3, mig = update.sn === 'spring' || update.sn === 'autumn';
    if (flock.on) { // ראש חץ: החוט הראשי מתקדם, הזרועות מאחור; גלישה עם נפנופים איטיים
      const z = flock.z0 + (LAKE.z - flock.z0) * (flock.dir > 0 ? flock.k : 1 - flock.k), k = sm(0, 1, (flock.z0 - z) / (flock.z0 - LAKE.z)), x = flock.x0 + (LAKE.x - flock.x0) * k, y = 95 + 14 * Math.sin(t * 0.05) - 40 * sm(0.86, 1, k), yaw = Math.atan2((LAKE.x - flock.x0) * 0.7 * flock.dir, (LAKE.z - flock.z0) * flock.dir), fx = Math.sin(yaw), fz = Math.cos(yaw);
      if (hyp(x - cam.x, z - cam.z) < KIND.stork.far) for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, r = Math.ceil(i / 2), b = r * 3.4 + 0.8 * Math.sin(t * 0.4 + i), o = s * r * 2.7 + 0.7 * Math.sin(t * 0.33 + i * 2), g = Math.sin(t * 0.22 + i * 0.35); wr('stork', x - fx * b + fz * o, y + 1.3 * Math.sin(t * 0.5 + i), z - fz * b - fx * o, yaw, 0, 0.05 * Math.sin(t * 0.6 + i), 1.25, t * 6.5 + i * 0.5, g > 0.1 ? 0.5 : 0.05, 1, hash(i), 0, 0, 0, 0.08); }
    }
    const inN = cam.z < 260 && inNorth(cam.x, cam.z, 260);
    if (inN) {
      for (const h of herds) if (h.on) for (const a of h.list) wr(h.kind, a.x, a.y + a.hop, a.z, a.yaw, a.pit, 0, a.s, a.ph, a.amp, a.mix, hash(a.i), a.eat * (h.kind === 'gazelle' ? 1.2 : 1.05) * (0.94 + 0.06 * Math.sin(t * 3 + a.i)) * (1 - a.mix), (1 - a.eat) * 0.55 * Math.sin(t * 0.4 + a.i * 2), 0.04, 0);
      if (day) { const a = t * 0.1, r = 120 + 34 * Math.sin(t * 0.031), x = 2150 + Math.cos(a) * r * 0.9, z = -770 + Math.sin(a) * r * 0.62, g = Math.sin(t * 0.37); wr('eagle', x, 104 + 9 * Math.sin(t * 0.07), z, -a + Math.sin(a * 2) * 0.12, 0, -0.22, 1.9, t * 7, g > 0.86 ? 0.5 : 0.03, 1, 0.3, 0, 0, 0, 0.1 + 0.03 * Math.sin(t * 1.3)); }
      if (!night) for (let i = 0; i < 2; i++) { const a = hoops[i]; wr('hoopoe', a.x, a.y, a.z, a.yaw, 0, 0, 1.25, a.ph, a.amp, a.mix, i * 0.4, a.hp * (1 - a.mix), 0, 0, 0.1); }
      if (mig && day && !flock.on && hyp(REST.x - cam.x, REST.z - cam.z) < 420) for (let i = 0; i < REST.n; i++) { // נחות באגם; כשמבריחים אותן — חגות מעל המים וחוזרות
        const b = rest.list[i], k = sm(b.f * 0.3, 0.7 + b.f * 0.3, rest.fly), a = t * 0.16 + i * 0.42, cx = LAKE.x - 20 + Math.cos(a) * 62, cz = LAKE.z + Math.sin(a) * 48, gy = Math.max(H(b.x, b.z), LAKE.y - 0.24), pk = Math.sin(t * 0.5 + i * 1.9) > 0.55; let yaw = b.yaw + 0.5 * Math.sin(t * 0.13 + i); if (k > 0) { const w = -a; yaw += wrap(w - yaw) * Math.min(1, k * 3); }
        wr('stork', b.x + (cx - b.x) * k, gy + (LAKE.y + 20 + (i % 5) * 1.6 - gy) * k, b.z + (cz - b.z) * k, yaw, 0, -0.2 * k, 1.1, k > 0 ? t * 8 + i : 0, k > 0 ? (k < 1 ? 0.75 : Math.sin(t * 0.3 + i) > 0 ? 0.5 : 0.06) : 0, Math.min(1, k * 8), b.f, k > 0 ? 0 : pk ? 1.5 : 0.1, k > 0 ? 0 : 0.5 * Math.sin(t * 0.3 + i * 3), 0, 0.08);
      }
      if (night) {
        wr('owl', VIEW.x - 2.4, H(VIEW.x, VIEW.z) + 0.12 + 2.94, VIEW.z - 5.6, 0.5, 0, 0, 1.15, 0, 0, 0, 0.5, 0, 1.3 * Math.sin(t * 0.35) * sm(0.2, 0.7, Math.abs(Math.sin(t * 0.17))), 0, 0);
        if (fox.on) wr('fox', fox.x, H(fox.x, fox.z), fox.z, fox.yaw, 0, 0, 1.05, fox.ph, 0.085, 0, 0.5, 0.25, 0, 0.05, 0);
        for (let i = 0; i < 2; i++) { const g = hogs[i], q = (t * 0.16 + i * 9) % 26, k = q < 13 ? q / 13 : 2 - q / 13, p = houseAt(g.h, g.a[0], g.a[1] + (g.b[1] - g.a[1]) * k), o = houseAt(g.h, g.a[0], g.a[1] + (g.b[1] - g.a[1]) * k + (q < 13 ? 0.1 : -0.1)); wr('hedgehog', p[0], H(p[0], p[1]), p[1], Math.atan2(o[0] - p[0], o[1] - p[1]), 0, 0, 1.1, t * 9, 0.012, 0, 0.5, 0.15 * Math.sin(t * 2), 0.3 * Math.sin(t * 0.9), 0, 0); }
        let G = null, bd = 95; for (const g of GLOW) { const d = hyp(g.x - cam.x, g.z - cam.z); if (d < bd) { bd = d; G = g; } }
        if (G) for (let i = 0; i < KIND.firefly.n; i++) { const f = hash(i + 1), q = hash(i + 40), x = G.x + (f - 0.5) * 2 * G.r + 1.6 * Math.sin(t * 0.23 + i), z = G.z + (q - 0.5) * 2 * G.r + 1.6 * Math.cos(t * 0.19 + i * 2), b = Math.max(0, Math.sin(t * (0.9 + f) + i * 2.3)); if (b < 0.08) continue; wr('firefly', x, H(x, z) + 0.5 + 1.5 * hash(i + 9) + 0.3 * Math.sin(t * 0.6 + i), z, 0, 0, 0, 0.35 + 0.95 * b, 0, 0, 0, 0.5, 0, 0, 0, 0); }
      }
    }
    let d = 0; for (const k of KINDS) if (n[k]) d++; while (d > (R.quality() === 'low' ? 2 : MAX_DRAWS)) { let w = null; for (const k of KINDS) if (n[k] && (!w || near[k] > near[w])) w = k; n[w] = 0; d--; }
    for (const k of KINDS) { const m = mesh[k], q = n[k]; m.count = q; m.visible = q > 0; if (q) { m.instanceMatrix.needsUpdate = true; m.userData.at[0].needsUpdate = true; m.userData.at[1].needsUpdate = true; } }
    api_.draws = d;
  }
  const api_ = {
    draws: 0, info: () => ({ draws: api_.draws, counts: { ...n }, season: season(), flock: flock.on ? +flock.k.toFixed(3) : null, rest: { x: REST.x, z: REST.z, fly: rest.fly }, minCar, herds: herds.map((h) => ({ kind: h.kind, x: h.x, z: h.z, r: h.r, on: h.on, list: h.list.map((a) => ({ x: a.x, z: a.z, y: a.y, st: a.st, mix: a.mix })) })), hoops: hoops.map((a) => ({ x: a.x, z: a.z, y: a.y, st: a.st })), fox: { ...fox }, tris: Object.fromEntries(KINDS.map((k) => [k, mesh[k].geometry.userData.tris])) }),
    setOn(v) { on = !!v; }, reset() { minCar = 99; }, migrate() { flock.on = false; flock.wait = 0; }, callFox() { fox.on = false; fox.wait = 0; },
    // אלבום החיות של הטלפון (r8-goals): מי מצויר עכשיו, והצורה לצללית
    photoList: (x, z, r = 200) => shown.filter((a) => hyp(a.x - x, a.z - z) < r).map((a) => ({ ...a })), photoShape: (k) => (mesh[k] ? mesh[k].geometry.clone() : null),
  };
  return { update, frame, api: api_, dispose() { PED_CROWDS.delete(group); R.remove(group); for (const k of KINDS) { mesh[k].geometry.dispose(); mesh[k].dispose(); } } };
}
