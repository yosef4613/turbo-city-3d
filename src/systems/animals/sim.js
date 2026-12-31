// בעלי החיים — ההתנהגות והציור. רק ליד השחקן: להקות נולדות כשמתקרבים ונעלמות כשמתרחקים (מחוץ לתמונה).
// הכלל החשוב: אף חיה לא נדרסת. כל חיה בודקת כל 2 צעדים את נקודת הקרבה הגדולה ביותר לכל רכב ב-1.6 השניות הקרובות, ובורחת לפני;
// ואם בכל זאת רכב כבר עליה (קפיצה במפה, סיבוב פתאומי) — ציפור עולה בבת אחת, וחתול או כלב קופצים מעל.
import * as THREE from 'three';
import { pigeon, gull, songbird, beeEater, farBird } from './birds.js';
import { cat, dog } from './beasts.js';
import { dolphin, butterfly } from './sea.js';
import { hoopoe, tortoise } from './park_more.js';
import { sharedMaterial } from './farm.js';
import { animalMesh, put4, putCol, ATTRS } from './material.js';
import { createSites } from './sites.js';
import { createPet, DOG_LOOKS, BREED, breedOf } from './pet.js';
import { BREEDS } from './dogs.js';
import { hash } from './kit.js';
import { makeLook } from '../peds/sim.js';
import { PED_CROWDS } from '../../shared/ped_crowds.js';

const TAU = Math.PI * 2, hyp = (a, b) => Math.sqrt(a * a + b * b), cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export const MAX_DRAWS = 6;
// כמה מכל מין בעולם, ועד איזה מרחק מציירים
const Q = {
  low: { pigeon: 26, gull: 14, songbird: 8, cat: 4, dog: 3, flock: 14, butterfly: 6, hoopoe: 4, tortoise: 2, far: 0.8 },
  medium: { pigeon: 34, gull: 18, songbird: 12, cat: 5, dog: 4, flock: 20, butterfly: 9, hoopoe: 4, tortoise: 3, far: 1 },
  high: { pigeon: 44, gull: 22, songbird: 14, cat: 6, dog: 4, flock: 26, butterfly: 12, hoopoe: 6, tortoise: 4, far: 1.2 },
};
const FAR = { pigeon: 95, gull: 210, songbird: 60, cat: 75, dog: 85, dolphin: 420, butterfly: 34, hoopoe: 60, tortoise: 48, bird: 260, terrier: 85, shepherd: 85, corgi: 85, beeeater: 60 };
const MAXN = { pigeon: 44, gull: 22, songbird: 14, cat: 6, dog: 5, dolphin: 9, butterfly: 12, hoopoe: 8, tortoise: 5, bird: 92, terrier: 3, shepherd: 3, corgi: 3, beeeater: 14 };
const BEE = 3, BREED_D = 36; // מראה 3 של ציפור קטנה — שרקרק; ומכאן (מ') כל גזע מצויר ברשת של הכלב הרגיל — קריאת ציור אחת לכולם
const KINDS = Object.keys(FAR);
const WAKE = 120, SLEEP = 165; // להקה מתעוררת / נרדמת
// ציפורים: מהירות תעופה, קצב נפנוף, משרעת, רדיוס החוג, גובה, צעד, קצב הליכה, מרחק הבריחה ברגל, גודל
const BIRD = {
  pigeon: { v: 9.5, flap: 34, amp: 0.95, orbit: 13, h: 11, step: 0.02, walk: 0.32, foot: 4.2, size: 1.12, dihedral: 0.05 },
  gull: { v: 8, flap: 17, amp: 0.55, orbit: 22, h: 15, step: 0.035, walk: 0.35, foot: 5, size: 1.1, dihedral: 0.1 },
  songbird: { v: 7, flap: 60, amp: 1.1, orbit: 6, h: 6, step: 0, walk: 0.5, foot: 4, size: 1.15, dihedral: 0 },
  hoopoe: { v: 6.5, flap: 19, amp: 1, orbit: 9, h: 5, step: 0.016, walk: 0.38, foot: 4.4, size: 1.2, dihedral: 0.04 }, // מעוף גלי (r8-herd)
};
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const LOOK = {
  pigeon: [[0.5, 0.5, 0.52, 0], [0.5, 0.5, 0.52, 0], [0.5, 0.5, 0.52, 0], [0.28, 0.3, 0.34, 0.6], [0.95, 0.95, 0.95, 0.93], [0.42, 0.24, 0.15, 0.7]],
  hoopoe: [[1, 1, 1, 0]], tortoise: [[[1, 1, 1, 0], [1, 1, 1, 0]]],
  gull: [[1, 1, 1, 0]], songbird: [[1, 1, 1, 0], [0.3, 0.33, 0.38, 0.6], [0.65, 0.42, 0.2, 0.5], [1, 1, 1, 0]],
  // [פרווה, פסים, צבע שני, כמה לבן]
  cat: [['#c07a35', 0.5, '#f4efe6', 0.5], ['#7d766a', 0.72, '#f1eee8', 0.42], ['#1d1c1e', 0, '#f5f3ef', 0.6], ['#8e8b86', 0.12, '#f5f3ef', 0.92], ['#d9c3a0', 0.4, '#fbf7ef', 0.75], ['#242225', 0, '#242225', 0.2], ['#e4ded2', 0, '#efeae0', 0.6]].map((l) => [[...lin(l[0]), l[1]], [...lin(l[2]), l[3]]]),
  dog: DOG_LOOKS.map((l) => [[...lin(l[0]), l[1]], [...lin(l[2]), l[3]]]),
  butterfly: [[1.0, 0.27, 0.01, 1], [1.0, 0.98, 0.86, 1], [0.02, 0.16, 0.95, 1], [1.0, 0.62, 0.02, 1]],
};
const GROUND = 0, FLY = 1, LAND = 2, SIT = 3, WALK = 4, RUN = 5, LEAP = 6, PERCH = 7;
// מכאן ציפור מצוירת בדגם הרחוק (אותה רשת לכל המינים וללהקה): [מרחק, גודל, מתיחת הכנפיים, צבע]
const LOD = { pigeon: [20, 1, 1, null], gull: [42, 1.32, 1.45, [0.95, 0.97, 1]], songbird: [16, 0.46, 1, [0.3, 0.22, 0.14]], hoopoe: [24, 0.8, 1, [0.6, 0.42, 0.28]] };
const BEE_FAR = [18, 0.55, 1.1, [0.1, 0.34, 0.3]];
const NAMES = ['ground', 'fly', 'land', 'sit', 'walk', 'run', 'leap', 'perch'];

export function createAnimals(ctx) {
  const api = (id) => ctx.api(id);
  let S = null, mat = null, group = null, qual = 'low', cfg = Q.low, on = true, noCull = false, viewAt = null, inside = false, day = 1, wet = false, tick = 0, simT = 0, seed = 7, nextId = 1;
  const mesh = {}, tris = {}, agents = [], groups = [], cars = [], vlist = [], walkers = [], pods = [];
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const me = { x: 0, y: 0, z: 0, v: 0, foot: false, vid: null }, last = { x: 0, z: 0, ok: false };
  const stat = { spawned: 0, fled: 0, leaps: 0, minCar: 99, ms: 0, frameMs: 0, draws: 0, tris: 0, drawn: {}, jumps: 0 };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _f = new THREE.Vector3();
  const cone = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, lim: 0 };

  // עיר, עולם או ציור בגרסת הגיבוי: אין להם את מה שהחיות צריכות (גובה מדרכה, דלתות) — בלי חיות, ובלי שגיאה
  const alive = () => ctx.status('city') === 'ok' && ctx.status('world') === 'ok' && ctx.status('render') === 'ok';
  let ownKey = 'dog';
  const spots = { n: 0, a: new Float32Array(24 * 4) }, SPOT = { pigeon: 0.19, gull: 0.24, songbird: 0.1, cat: 0.34, dog: 0.55, hoopoe: 0.13, tortoise: 0.22 };
  function init() {
    if (!alive()) return false; const w = api('world').data(); if (!w || !w.areas) return false;
    S = createSites(ctx); mat = sharedMaterial(); group = new THREE.Group(); group.name = 'animals';
    const make = { hoopoe, tortoise, pigeon, gull, songbird, cat, dog, dolphin, butterfly, bird: farBird, ...BREEDS, beeeater: beeEater };
    for (const k of KINDS) { const g = make[k](); tris[k] = g.userData.tris; mesh[k] = animalMesh(g, mat, MAXN[k], 'animals-' + k); mesh[k].userData.at = ATTRS.map((a) => g.attributes[a]); group.add(mesh[k]); }
    api('render').add(group); group.userData.contacts = spots; PED_CROWDS.add(group); // כתם צל מתחת לחיה — באותה קריאת ציור של צל המגע (render/contact.js)
    const quality = () => { const q = api('render').quality(); qual = Q[q] ? q : 'low'; cfg = Q[qual]; };
    quality(); ctx.on('render:quality', quality);
    for (const s of [...S.flocks, ...S.coast]) groups.push({ ...s, on: false, fixed: true, cool: 0, calm: 0, panic: 0 });
    for (const p of S.walks) walkers.push(newWalker(p));
    pet = createPet({ ctx, S, me, mat, group, looks: LOOK.dog, make: (k, x, y, z) => fresh(k, x, y, z, null, SIT), guard, leap, stepLeap, turn, sound, seen, time: () => simT });
    { const base = group.updateMatrixWorld.bind(group); group.updateMatrixWorld = (f) => { pet.pin(mesh[ownKey]); base(f); }; }
    api('peds').setWalkers(walkers.map((k) => k.man));
    return true;
  }

  // ---------- סכנה ----------
  function readCars() {
    const V = api('vehicles'), l = V.listInto ? V.listInto(vlist) || vlist : V.list() || []; let n = 0;
    for (let i = 0; i < l.length; i++) {
      const v = l[i]; if (Math.abs(v.x - me.x) > 190 || Math.abs(v.z - me.z) > 190) continue;
      const c = cars[n] || (cars[n] = { id: '', x: 0.5, y: 0.5, z: 0.5, vx: 0.5, vz: 0.5, mine: false, r: 2 });
      const same = c.id === v.id, dx = v.x - c.x, dz = v.z - c.z, sp = Number.isFinite(v.speed) ? v.speed : 0;
      // המהירות: מההתקדמות עצמה (גם בהחלקה ובנסיעה לאחור); רכב חדש ברשימה — לפי הכיוון
      if (same && c.t !== undefined && simT > c.t && hyp(dx, dz) < 12) { const k = 1 / (simT - c.t); c.vx = dx * k; c.vz = dz * k; } else { c.vx = Math.sin(v.heading || 0) * sp; c.vz = -Math.cos(v.heading || 0) * sp; }
      c.id = v.id; c.x = v.x; c.y = v.y; c.z = v.z; c.t = simT; c.mine = v.id === me.vid; c.r = c.mine ? 3.4 : 2.1; n++;
    }
    cars.length = n;
  }
  const T = { x: 0, z: 0, d: 0, car: false, near: 99 };
  /** מה מאיים על הנקודה: true — צריך לברוח; T — מאיפה, וכמה קרוב הרכב הקרוב */
  function threat(x, y, z, foot) {
    let best = 1e9; T.near = 99;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i], dx = x - c.x, dz = z - c.z; if (dx > 75 || dx < -75 || dz > 75 || dz < -75 || Math.abs(c.y - y) > 5) continue;
      const d = Math.sqrt(dx * dx + dz * dz), v2 = c.vx * c.vx + c.vz * c.vz; if (d < T.near) T.near = d;
      if (v2 < 0.5) { if (c.mine && d < 2.6) { best = d; T.x = c.x; T.z = c.z; T.d = d; T.car = true; } continue; }
      const t = cl((dx * c.vx + dz * c.vz) / v2, 0, 1.7), ex = dx - c.vx * t, ez = dz - c.vz * t, m = Math.sqrt(ex * ex + ez * ez);
      if (m < c.r && d < best) { best = d; T.x = c.x; T.z = c.z; T.d = d; T.car = true; }
    }
    if (me.foot) { const d = hyp(x - me.x, z - me.z); if (Math.abs(me.y - y) < 4 && d < foot * (0.7 + Math.min(1, me.v / 5)) && d < best) { best = d; T.x = me.x; T.z = me.z; T.d = d; T.car = false; } }
    return best < 1e8;
  }

  // ---------- יצירה והסרה ----------
  const count = (k) => { let n = 0; for (let i = 0; i < agents.length; i++) if (agents[i].kind === k) n++; return n; };
  let pet = null; // הכלב של יוסף (pet.js)
  function fresh(kind, x, y, z, g, st) {
    // השדות העשרוניים מתחילים ב-0.5 ומתאפסים מיד: כך הדפדפן שומר אותם כמספרים עשרוניים במקום, בלי הקצאה בכל כתיבה
    const f = rnd(), h = 0.5, a = { id: nextId++, kind, st, g, look: 0, act: 0, act2: false, run: 0, next: 0, dir: rnd() < 0.5 ? 1 : -1, gone: false, ledge: false, perch: false, vis: false, said: false, home: false, owner: null, goal: null,
      f: h, x: h, y: h, z: h, px: h, py: h, pz: h, yaw: h, pyaw: h, vx: h, vy: h, vz: h, pitch: h, roll: h, t: h, ph: h, amp: h, mix: h, hp: h, hy: h, ex: h, tail: h, tx: h, ty: h, tz: h, wing: h, size: h, hop: h, look2: h, lt: h, sx: h, sy: h, sz: h, up: h, hx: h, hz: h };
    for (const k in a) if (a[k] === h) a[k] = 0;
    a.f = f; a.x = a.px = a.tx = x; a.y = a.py = a.ty = y; a.z = a.pz = a.tz = z; a.yaw = rnd() * TAU; a.t = rnd() * 3; a.ph = f * 60; a.size = 0.94 + 0.14 * f;
    const L = LOOK[kind]; if (L) a.look = Math.floor(rnd() * L.length); if (kind === 'songbird') { const bee = g && hash(Math.round(g.x) * 3 + Math.round(g.z) * 7) < 0.34; a.look = bee ? BEE : a.look % BEE; /* להקה שלמה מאותו מין */ } a.pyaw = a.yaw;
    return a;
  }
  function add(kind, x, y, z, g, st) { const a = fresh(kind, x, y, z, g, st); agents.push(a); stat.spawned++; return a; }
  function drop(i) { const a = agents[i]; if (a.g && a.g.n0) a.g.n0--; agents[i] = agents[agents.length - 1]; agents.pop(); }
  function wake(g, force = false) {
    const n = force ? g.n : Math.min(g.n, cfg[g.kind] - count(g.kind)); if (n < 2) return false;
    if (!g.top) g.top = Math.max(S.roofTop(g.x, g.z, 26), S.ground(g.x, g.z)) || 0.1;
    g.on = true; g.calm = 9; g.panic = 0; g.n0 = 0;
    for (let i = 0; i < n; i++) {
      let ok = false, x = 0, z = 0;
      for (let k = 0; k < 7 && !ok; k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * g.r; x = g.x + Math.cos(a) * r; z = g.z + Math.sin(a) * r; ok = spotOk(g, x, z); }
      const fly = g.kind === 'gull' && (!ok || i % 5 > 1); if (!ok && !fly) continue; // רוב השחפים באוויר
      const y = ok ? S.ground(x, z) : g.top + 12, a = add(g.kind, x, y, z, g, fly ? FLY : GROUND); g.n0++;
      if (fly) { const q = rnd() * TAU; a.y = a.py = g.top + 10 + rnd() * 9; a.x = a.px = g.x + Math.cos(q) * 20; a.z = a.pz = g.z + Math.sin(q) * 20; a.mix = 1; a.vx = -Math.sin(q) * 7; a.vz = Math.cos(q) * 7; a.t = 8 + rnd() * 40; }
    }
    if (!g.n0) { g.on = false; g.cool = 20; return false; }
    return true;
  }
  const spotOk = (g, x, z) => (g.poly ? inBox(g.poly, x, z) && !S.inBox(x, z, S.ground(x, z)) : S.free(x, z, 0.8, 3, 0.3));
  const inBox = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const zi = p[i][1], zj = p[j][1]; if (zi > z !== zj > z && x < ((p[j][0] - p[i][0]) * (z - zi)) / (zj - zi) + p[i][0]) c = !c; } return c; };

  // ---------- פיזור ----------
  function seen(x, z, d) { const dx = x - cone.x, dz = z - cone.z, q = hyp(dx, dz); return q < d && (dx * cone.fx + dz * cone.fz) > q * (cone.lim - 0.12) * (hyp(cone.fx, cone.fz) || 1); }
  function manage(jump) {
    const R = api('render'); day = R.isNight() ? 0 : 1; wet = (R.wetness() || 0) > 0.3 || /rain|storm/.test(R.weather() || ''); S.readMarks();
    const birds = day && !wet;
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i], d = hyp(a.x - me.x, a.z - me.z), lim = a.kind === 'gull' ? SLEEP + 70 : a.g && a.g.fixed ? SLEEP : a.kind === 'dog' ? 150 : 110;
      if (a.kind === 'dog' && a.owner) { if (!a.owner.man.on) drop(i); continue; }
      if (a.gone || d > lim || (BIRD[a.kind] && !birds && (!seen(a.x, a.z, 70) || a.y > me.y + 20)) || (d > 45 && a.kind === 'cat' && !seen(a.x, a.z, 90))) drop(i);
    }
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i]; if (g.cool > 0) g.cool--;
      if (g.on) { if (!g.n0) { g.on = false; g.cool = 6; } } else if (!g.fixed) { groups[i] = groups[groups.length - 1]; groups.pop(); continue; }
    }
    for (let r = 0; r < (jump ? 12 : 1) && birds; r++) { // הקרובות קודם — המכסה הולכת למה שהשחקן רואה
      let b = null, bd = 1e9; for (let i = 0; i < groups.length; i++) { const g = groups[i], d = hyp(g.x - me.x, g.z - me.z); if (g.fixed && !g.on && !g.cool && d < bd && d < WAKE + (g.kind === 'gull' ? 70 : 0) && (jump || !seen(g.x, g.z, 45)) && count(g.kind) < cfg[g.kind] - 1) { bd = d; b = g; } }
      if (!b) break; if (!wake(b)) b.cool = 5;
    }
    // ליד השחקן: חתולים, יונים על המדרכה, ציפורים קטנות
    const tries = jump ? 14 : 3, ahead = me.v > 6 ? Math.min(70, me.v * 3) : 0;
    const ax = me.x + (last.ok ? last.dx * ahead : 0), az = me.z + (last.ok ? last.dz * ahead : 0);
    for (let i = 0; i < tries; i++) {
      const q = rnd() * TAU, r = 16 + rnd() * 48, x = ax + Math.cos(q) * r, z = az + Math.sin(q) * r, far = hyp(x - me.x, z - me.z); if (far < 13) continue;
      const hid = jump || !seen(x, z, 60);
      const dist = api('world').district(x, z), did = dist && dist.id;
      if (hid && count('cat') < (day && !wet ? cfg.cat : 2) && did !== 'port_airport') {
        const w = S.byWall(x, z, 0.75, rnd);
        if (w && clear(w.x, w.z, 14, 'cat')) { const y = S.ground(w.x, w.z), a = add('cat', w.x, y, w.z, null, SIT), l = rnd() < 0.35 ? S.ledge(w.x, w.z, y, 5) : null; a.yaw = a.pyaw = w.yaw + (rnd() - 0.5); a.mix = 1; if (l) { a.x = a.px = l.x; a.y = a.py = l.y; a.z = a.pz = l.z; a.ledge = true; } continue; }
      }
      if (hid && birds && count('pigeon') < cfg.pigeon - 5 && did !== 'rural' && did !== 'hills') {
        const s = S.sidewalk(x, z, rnd() < 0.5 ? 1 : -1);
        if (s && clear(s.x, s.z, 24, 'pigeon')) { const g = { id: 'street', kind: 'pigeon', x: s.x, z: s.z, r: 1.7, n: 3 + Math.floor(rnd() * 3), on: false, fixed: false, top: 0, cool: 0 }; if (wake(g)) groups.push(g); continue; }
      }
      if (hid && birds && count('songbird') < cfg.songbird) {
        const l = S.lamp(x, z, 20), k = rnd();
        if (l && k < 0.5 && clear(l[0], l[1], 12, 'songbird')) { perchRow(l, did); continue; }
        if (k > 0.5 && S.free(x, z, 1.5, 3, 0.4) && clear(x, z, 16, 'songbird')) { const g = { id: 'bush', kind: 'songbird', x, z, r: 2.2, n: 3, on: false, fixed: false, top: 0, cool: 0 }; if (wake(g)) groups.push(g); }
      }
    }
    // צב יבשה על הדשא בפארקים (r8-herd)
    if (count('tortoise') < cfg.tortoise) for (const q of S.lawns) { const d = hyp(q.x - me.x, q.z - me.z); if (d > 95 || (!jump && seen(q.x, q.z, 45)) || !clear(q.x, q.z, 12, 'tortoise') || !S.free(q.x, q.z, 2, 3, 0.8)) continue; const a = add('tortoise', q.x, S.ground(q.x, q.z), q.z, null, SIT); a.home = true; a.hx = q.x; a.hz = q.z; a.t = rnd() * 5; if (count('tortoise') >= cfg.tortoise) break; }
    // כלב בחצר: בשכונות, ליד בית
    if (day && !wet && count('dog') < Math.min(2, cfg.dog)) for (let i = 0; i < (jump ? 8 : 1); i++) {
      const q = rnd() * TAU, r = 25 + rnd() * 40, x = me.x + Math.cos(q) * r, z = me.z + Math.sin(q) * r, dd = api('world').district(x, z); if (!dd || (dd.id !== 'suburbs' && dd.id !== 'hills') || (!jump && seen(x, z, 60))) continue;
      const w = S.byWall(x, z, 1.5, rnd); if (w && clear(w.x, w.z, 60, 'dog')) { const a = add('dog', w.x, S.ground(w.x, w.z), w.z, null, SIT); a.yaw = a.pyaw = w.yaw; a.mix = 1; break; }
    }
  }
  function clear(x, z, r, kind) { for (let i = 0; i < agents.length; i++) if (agents[i].kind === kind && (agents[i].x - x) ** 2 + (agents[i].z - z) ** 2 < r * r) return false; return true; }
  // ציפורים על זרוע של פנס: הזרוע פונה ל-(sin h, ‎-cos h), והגובה לפי הדגם (street/poles.js)
  function perchRow(l, did) {
    if (did === 'oldtown' || did === 'island') return;
    const n = 2 + Math.floor(rnd() * 2), h = l[2] || 0, y = (S.ground(l[0], l[1]) || 0) + ARM_Y, g = { id: 'lamp', kind: 'songbird', x: l[0], z: l[1], r: 1.5, n, on: true, fixed: false, top: y, cool: 0, n0: 0 };
    for (let i = 0; i < n; i++) { const o = 0.85 + i * 0.22, d = armDir(h), a = add('songbird', l[0] + d[0] * o, y, l[1] + d[1] * o, g, PERCH); g.n0++; a.yaw = a.pyaw = Math.atan2(-d[1], d[0]) + (rnd() - 0.5) * 0.5; a.ty = y; }
    groups.push(g);
  }
  const ARM_Y = 8.64, armDir = (h) => [Math.sin(h), -Math.cos(h)];

  // ---------- ציפור ----------
  function takeOff(a, sudden) {
    if (a.st === FLY) return; const B = BIRD[a.kind], dx = a.x - T.x, dz = a.z - T.z, q = 1 / (hyp(dx, dz) || 1), j = (rnd() - 0.5) * 1.1;
    let ux = dx * q, uz = dz * q; if (T.car) { const s = a.dir * 0.7; const vx = ux; ux += -uz * s; uz += vx * s; }
    a.vx = (ux + j) * B.v * 0.45; a.vz = (uz - j) * B.v * 0.45; a.vy = sudden ? 9 : 4.6 + rnd() * 1.6; a.st = FLY; a.t = 9 + rnd() * 9; a.perch = false; stat.fled++;
    const g = a.g; if (g) { g.calm = 0; if (!g.panic) { g.panic = 1; sound(a.kind === 'songbird' ? null : 'wings', a, 0.5); } }
  }
  function stepBird(a, dt) {
    const B = BIRD[a.kind], g = a.g;
    a.t -= dt;
    if (a.st === GROUND || a.st === PERCH) {
      if ((tick + a.id) % 2 === 0 && a.st === GROUND && threat(a.x, a.y, a.z, B.foot)) { takeOff(a, T.near < 5); return; }
      if (a.st === PERCH && (tick + a.id) % 6 === 0 && me.foot && a.kind === 'gull' && threat(a.x, a.y, a.z, 3)) { takeOff(a, false); return; }
      if (g.panic === 1 && a.st === GROUND && rnd() < 0.12) { takeOff(a, false); return; } // כשאחת עפה — כולן עפות
      a.mix += (0 - a.mix) * Math.min(1, dt * 9); a.pitch *= 0.85; a.roll *= 0.85; a.amp *= 0.85;
      if (a.st === PERCH) { if (a.t <= 0) { a.t = 1 + rnd() * 3; a.act = rnd() * 2 - 1; } a.hy += (a.act - a.hy) * Math.min(1, dt * 12); a.hp = 0; return; }
      if (a.t <= 0) {
        const k = rnd();
        if (k < 0.45) { a.act = 1; a.t = 1 + rnd() * 2.5; } else if (k < 0.65) { a.act = 2; a.t = 0.8 + rnd() * 1.6; a.look2 = rnd() * 1.6 - 0.8; }
        else { a.act = 3; a.t = 2 + rnd() * 3; const q = rnd() * TAU, r = Math.sqrt(rnd()) * g.r; a.tx = g.x + Math.cos(q) * r; a.tz = g.z + Math.sin(q) * r; if (!spotOk(g, a.tx, a.tz) || !spotOk(g, (a.x + a.tx) / 2, (a.z + a.tz) / 2)) a.act = 1; }
      }
      if (a.act === 3) {
        const dx = a.tx - a.x, dz = a.tz - a.z, d = hyp(dx, dz);
        if (d < 0.08) { a.act = 1; a.t = 1 + rnd() * 2; } else {
          const sp = B.walk; turn(a, Math.atan2(dx, dz), dt * 5); a.x += Math.sin(a.yaw) * sp * dt; a.z += Math.cos(a.yaw) * sp * dt; if ((tick + a.id) % 6 === 0) a.ty = S.ground(a.x, a.z); a.y += (a.ty - a.y) * 0.3;
          a.ph += dt * 13; a.amp = B.step; a.hp += (0 - a.hp) * 0.2; a.hy *= 0.8; a.tail = 0.014 * Math.sin(a.ph * 2); // הראש קופץ קדימה בכל צעד
          if (!B.step) a.hop = Math.abs(Math.sin(a.ph * 0.7)) * 0.02;
        }
      } else { a.tail = 0; a.hop = 0; const pk = a.act === 1 ? Math.max(0, Math.sin(simT * 7 + a.f * 40)) ** 0.6 * (Math.sin(simT * 1.3 + a.f * 9) > -0.3 ? 1 : 0) : 0; a.hp += (pk * 1.15 - a.hp) * 0.45; a.pitch += (pk * 0.5 - a.pitch) * 0.45; a.hy += ((a.act === 2 ? a.look2 || 0 : 0) - a.hy) * 0.25; }
      return;
    }
    // ---------- באוויר ----------
    a.mix += (1 - a.mix) * Math.min(1, dt * 14); a.hop = 0; a.hp *= 0.9; a.hy *= 0.9; a.tail = 0;
    if ((tick + a.id) % 3 === 0) for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (Math.abs(c.x - a.x) < 5 && Math.abs(c.z - a.z) < 5 && a.y - c.y < 5 && a.y - c.y > -2) { a.vy = Math.max(a.vy, 8); if (a.st === LAND) { a.st = FLY; a.t = 6; } } }
    const alt = Math.max(g.top, me.y - 20) + B.h * (0.75 + 0.5 * a.f); let tx, ty, tz, sp = B.v;
    if (a.st === LAND) {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = hyp(dx, dz); tx = a.tx; tz = a.tz; ty = a.ty + Math.min(d * 0.55, alt); sp = cl(d * 1.1, 1.2, B.v * 0.9);
      if (d < 0.35 && a.y - a.ty < 0.35) { a.st = a.perch ? PERCH : GROUND; a.y = a.ty; a.vx = a.vy = a.vz = 0; a.t = 0.5 + rnd(); a.act = 2; return; }
      if ((tick + a.id) % 10 === 0 && !a.perch && threat(a.tx, a.ty, a.tz, B.foot * 2.4)) { a.st = FLY; a.t = 5 + rnd() * 6; }
    } else {
      const q = Math.atan2(a.z - g.z, a.x - g.x) + 0.55 * a.dir, r = B.orbit * (0.7 + 0.6 * hash(a.id));
      tx = g.x + Math.cos(q) * r; tz = g.z + Math.sin(q) * r; ty = alt + 1.4 * Math.sin(simT * 0.5 + a.f * 20);
      if (a.t <= 0) {
        if (!g.fixed && a.kind !== 'songbird' && hyp(g.x - me.x, g.z - me.z) > 60) { a.gone = true; return; }
        a.t = a.kind === 'gull' ? 7 + rnd() * 16 : 1.5 + rnd() * 3; let ok = false; a.perch = false;
        const l = a.kind === 'gull' && rnd() < 0.5 ? S.lamp(g.x, g.z, 45) : null, did = l && api('world').district(l[0], l[1]);
        if (l && did && did.id !== 'island' && did.id !== 'oldtown' && !perched(l)) { const d = armDir(l[2] || 0), y = S.ground(l[0], l[1]); a.tx = l[0] + d[0] * 1.1; a.tz = l[1] + d[1] * 1.1; a.ty = y + ARM_Y; a.perch = ok = true; }
        for (let k = 0; k < 4 && !ok; k++) { const h = rnd() * TAU, e = Math.sqrt(rnd()) * g.r; a.tx = g.x + Math.cos(h) * e; a.tz = g.z + Math.sin(h) * e; ok = spotOk(g, a.tx, a.tz); if (ok) a.ty = S.ground(a.tx, a.tz); }
        if (ok && !wet && day && !(a.perch ? false : threat(a.tx, a.ty, a.tz, B.foot * 2.4) || (!me.foot && hyp(me.x - a.tx, me.z - a.tz) < 7))) { a.st = LAND; g.panic = 0; }
      }
    }
    const dx = tx - a.x, dy = ty - a.y, dz = tz - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, k = Math.min(1, dt * (a.st === LAND ? 3.2 : 1.5));
    const ovx = a.vx, ovz = a.vz;
    a.vx += ((dx / d) * sp - a.vx) * k; a.vy += (cl(dy, -4, 5) - a.vy) * Math.min(1, dt * 1.8); a.vz += ((dz / d) * sp - a.vz) * k;
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    const hv = hyp(a.vx, a.vz), yaw = Math.atan2(a.vx, a.vz), bank = (ovx * a.vz - ovz * a.vx) / (hv * dt * 9 + 1e-6);
    if (hv > 0.4) turn(a, yaw, dt * 9); a.roll += (cl(bank, -0.75, 0.75) - a.roll) * 0.08;
    const slow = a.st === LAND && sp < 4 ? 1 : 0; a.pitch += (cl(-a.vy / (hv + 3), -0.7, 0.45) - slow * 0.55 - a.pitch) * 0.12;
    // נפנוף: חזק בעלייה ובנחיתה, גלישה בין לבין (שחף גולש רוב הזמן)
    const glide = a.vy < 0.6 && !slow && Math.sin(simT * (a.kind === 'gull' ? 0.55 : 1.7) + a.f * 30) > (a.kind === 'gull' ? -0.35 : 0.45) ? 1 : 0;
    a.amp += ((glide ? 0.05 : B.amp * (a.vy > 1.5 || slow ? 1 : 0.75)) - a.amp) * 0.12; a.ph += dt * B.flap * (0.8 + 0.2 * Math.min(1, Math.abs(a.vy) / 3)); a.wing = B.dihedral + glide * 0.12;
  }
  const perched = (l) => { for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.perch && hyp(a.tx - l[0], a.tz - l[1]) < 2.5) return true; } return false; };
  function turn(a, yaw, k) { let d = yaw - a.yaw; d -= Math.round(d / TAU) * TAU; a.yaw += d * Math.min(1, k); }

  // ---------- חתול וכלב ----------
  const okStep = (x, z) => !S.onRoad(x, z, 0.5) && !S.inBuilding(x, z, 0.35) && !api('world').isWater(x, z);
  // לאן לברוח: הכיוון הרחוק מהסכנה שאפשר לרוץ בו; מרכב — הצידה מהמסלול שלו
  function escape(a, dist) {
    const base = Math.atan2(a.x - T.x, a.z - T.z); let best = null, bs = -1e9;
    for (let i = 0; i < 9; i++) { const q = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42 * a.dir, x = a.x + Math.sin(q) * dist, z = a.z + Math.cos(q) * dist; if (!okStep(x, z) || !okStep(a.x + Math.sin(q) * 1.2, a.z + Math.cos(q) * 1.2)) continue; const s = -Math.abs(q - base) * (T.car ? 0.2 : 1) + (T.car ? Math.abs(Math.sin(q - base)) * 1.5 : 0); if (s > bs) { bs = s; best = [x, z]; } }
    return best;
  }
  function leap(a, x, y, z, up, time) { a.st = LEAP; a.act = 0; a.t = time; a.lt = time; a.sx = a.x; a.sy = a.y; a.sz = a.z; a.tx = x; a.ty = y; a.tz = z; a.up = up; a.mix *= 0.5; }
  // הגנה אחרונה: רכב כבר כאן — קפיצה גבוהה הצידה, מעל המסלול שלו
  function guard(a) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i], dx = a.x - c.x, dz = a.z - c.z; if (dx > 26 || dx < -26 || dz > 26 || dz < -26) continue; const v = hyp(c.vx, c.vz), d = hyp(dx, dz); if (v < 0.8 || d > 4 + v * 0.42 || Math.abs(c.y - a.y) > 3) continue;
      const along = (dx * c.vx + dz * c.vz) / v, side = (dx * -c.vz + dz * c.vx) / v; if (along < -2.5 || Math.abs(side) > 1.9) continue;
      const s = side < 0 ? -1 : 1, nx = (-c.vz / v) * s, nz = (c.vx / v) * s, o = 4.6 - Math.abs(side); let x = a.x + nx * o, z = a.z + nz * o; if (S.inBuilding(x, z, 0.3)) { x = a.x + nx * 0.6 - (c.vx / v) * 3; z = a.z + nz * 0.6 - (c.vz / v) * 3; }
      T.x = c.x; T.z = c.z; T.car = true; leap(a, x, S.ground(x, z), z, 3.6, 1.15); a.next = RUN; stat.leaps++; return true;
    }
    return false;
  }
  function stepLeap(a, dt) {
    a.t -= dt; const k = 1 - Math.max(0, a.t) / a.lt; a.x = a.sx + (a.tx - a.sx) * k; a.z = a.sz + (a.tz - a.sz) * k; a.y = a.sy + (a.ty - a.sy) * k + a.up * 4 * k * (1 - k) * (a.up > 2 ? 1.05 : 1);
    if (hyp(a.tx - a.sx, a.tz - a.sz) > 0.1) turn(a, Math.atan2(a.tx - a.sx, a.tz - a.sz), dt * 14);
    a.pitch = -(1 - 2 * k) * 0.6; a.mix *= 0.8; a.amp = 0.1 * Math.sin(k * Math.PI); a.ph = 1.4 + k * 1.6;
    if (a.t <= 0) { a.y = a.ty; a.pitch = 0; a.st = a.next || SIT; a.next = 0; a.ledge = a.st === SIT; a.t = a.st === RUN ? 0 : 6 + rnd() * 8; a.tx = a.x; a.tz = a.z; stat.jumps++; }
  }
  function stepCat(a, dt) {
    if (a.st === LEAP) { stepLeap(a, dt); return; }
    a.t -= dt;
    if (!a.ledge && guard(a)) return;
    if ((tick + a.id) % 2 === 0 && a.st !== RUN && !(a.ledge && !me.foot) && threat(a.x, a.y, a.z, a.ledge ? 1.6 : 3.4)) {
      stat.fled++; const l = !T.car || T.d > 14 ? S.ledge(a.x, a.z, a.y, 7) : null, away = l && (l.x - a.x) * (a.x - T.x) + (l.z - a.z) * (a.z - T.z) > -0.5;
      if (l && away && hyp(l.x - a.x, l.z - a.z) < 2.4) { leap(a, l.x, l.y, l.z, 0.45, 0.5); a.next = SIT; sound('meow', a, 0.35); return; }
      const e = l && away ? [l.x, l.z] : escape(a, 9) || escape(a, 5); a.run = 0;
      if (e) { a.st = RUN; a.tx = e[0]; a.tz = e[1]; a.goal = l && away ? l : null; a.t = 5; a.ledge = false; a.y = Math.min(a.y, S.ground(a.x, a.z)); } else { a.st = RUN; a.tx = a.x; a.tz = a.z; a.t = 0; }
    }
    if (a.st === SIT) {
      a.mix += (1 - a.mix) * Math.min(1, dt * 5); a.amp *= 0.8;
      if (a.t <= 0) { const k = rnd(); a.t = 3 + rnd() * 6; a.act = k < 0.4 ? 1 : 0; a.look2 = rnd() * 1.6 - 0.8; if (k > 0.78) { a.st = WALK; a.t = 9; const e = stroll(a); if (!e) { a.st = SIT; } } }
      const lick = a.act === 1 ? 1 : 0; a.ex += (lick - a.ex) * Math.min(1, dt * 4); a.hp += (lick * (0.42 + 0.14 * Math.sin(simT * 8)) - a.hp) * 0.2;
      let hy = a.look2 || 0; const d = hyp(me.x - a.x, me.z - a.z); if (!lick && d < 14) { let q = Math.atan2(me.x - a.x, me.z - a.z) - a.yaw; q -= Math.round(q / TAU) * TAU; hy = cl(q, -1.1, 1.1); } // עוקב במבט אחרי השחקן
      a.hy += ((lick ? 0.1 : hy) - a.hy) * Math.min(1, dt * 4); a.tail = 0.02;
      if (d < 9 && !a.said && rnd() < dt * 0.09) { a.said = true; sound('meow', a, 0.4); }
      return;
    }
    const run = a.st === RUN, dx = a.tx - a.x, dz = a.tz - a.z, d = hyp(dx, dz), sp = run ? 6.8 : 0.75; a.ex *= 0.7; a.mix *= run ? 0.7 : 0.88;
    if (a.goal && d < 2.2) { const l = a.goal; a.goal = null; leap(a, l.x, l.y, l.z, 0.5, 0.45); a.next = SIT; return; }
    if (d < sp * dt * 2 || a.t <= 0) {
      if (run && (a.run = (a.run || 0) + 1) < 4 && (threat(a.x, a.y, a.z, 8) || a.run < 2)) { const e = escape(a, 8) || escape(a, 4); if (e) { a.tx = e[0]; a.tz = e[1]; a.t = 4; return; } }
      a.st = SIT; a.t = 3 + rnd() * 5; a.act = 0; return;
    }
    turn(a, Math.atan2(dx, dz), dt * (run ? 16 : 5)); const nx = a.x + (dx / d) * sp * dt, nz = a.z + (dz / d) * sp * dt;
    if ((tick + a.id) % 4 === 0) { a.ty = S.ground(nx, nz); if (!okStep(nx + (dx / d) * 0.4, nz + (dz / d) * 0.4)) { if (run) { const e = escape(a, 5); if (e) { a.tx = e[0]; a.tz = e[1]; return; } } a.t = 0; return; } }
    a.x = nx; a.z = nz; a.y += (a.ty - a.y) * 0.35; a.ph += dt * (run ? 21 : 9); a.amp += ((run ? 0.13 : 0.05) - a.amp) * 0.2; a.pitch = run ? 0.09 * Math.sin(a.ph) : 0; a.hop = run ? 0.05 * Math.max(0, Math.sin(a.ph)) : 0;
    a.hp += ((run ? 0.1 : 0.05) - a.hp) * 0.2; a.hy *= 0.85; a.tail = run ? 0.03 : 0.05;
  }
  function stroll(a) { for (let k = 0; k < 5; k++) { const q = rnd() * TAU, r = 2 + rnd() * 5, x = a.x + Math.sin(q) * r, z = a.z + Math.cos(q) * r; if (S.free(x, z, 1, 3, 0.4) && okStep((x + a.x) / 2, (z + a.z) / 2)) { a.tx = x; a.tz = z; if (a.ledge) { leap(a, a.x + Math.sin(q) * 1.4, S.ground(a.x + Math.sin(q) * 1.4, a.z + Math.cos(q) * 1.4), a.z + Math.cos(q) * 1.4, 0.3, 0.45); a.next = SIT; return true; } a.ty = a.y; return true; } } return false; }
  // צב יבשה: הולך לאט, נעצר ואוכל דשא. מתקרבים אליו — הראש והרגליים נכנסים לשריון, וכשמתרחקים (או עומדים בשקט) הוא יוצא
  function stepTortoise(a, dt) {
    if (a.st === LEAP) { stepLeap(a, dt); a.pitch = 0; return; }
    a.t -= dt; if (guard(a)) return;
    const d = hyp(me.x - a.x, me.z - a.z), hide = !day || (me.foot && d < 2.6 && (me.v > 0.4 || a.look2 > 0)) || T2(a); a.look2 = me.foot && d < 2.6 ? Math.max(0, (me.v > 0.4 ? 3 : a.look2) - dt) : 0;
    a.mix += ((hide ? 1 : 0) - a.mix) * Math.min(1, dt * (hide ? 7 : 1.1)); if (hide || a.mix > 0.3) { a.amp *= 0.8; a.hp *= 0.9; return; }
    if (a.st === SIT) {
      a.amp *= 0.85; const eat = a.act === 1 ? 0.35 + 0.18 * Math.sin(simT * 3.2) : 0; a.hp += (eat - a.hp) * 0.08; a.hy += ((a.act === 2 ? 0.5 * Math.sin(simT * 0.7) : 0) - a.hy) * 0.06;
      if (a.t <= 0) { a.t = 4 + rnd() * 6; a.act = Math.floor(rnd() * 3); if (rnd() < 0.55) for (let k = 0; k < 4; k++) { const q = rnd() * TAU, r = 1 + rnd() * 2.6, x = a.hx + Math.sin(q) * r, z = a.hz + Math.cos(q) * r; if (S.free(x, z, 1.5, 3, 0.6)) { a.st = WALK; a.tx = x; a.tz = z; a.t = 40; break; } } }
      return;
    }
    const dx = a.tx - a.x, dz = a.tz - a.z, q = hyp(dx, dz); if (q < 0.06 || a.t <= 0) { a.st = SIT; a.t = 5 + rnd() * 6; a.act = 1; return; }
    turn(a, Math.atan2(dx, dz), dt * 1.2); const sp = 0.13; a.x += Math.sin(a.yaw) * sp * dt; a.z += Math.cos(a.yaw) * sp * dt; if ((tick + a.id) % 12 === 0) a.ty = S.ground(a.x, a.z); a.y += (a.ty - a.y) * 0.2; a.ph += dt * 5; a.amp += (0.022 - a.amp) * 0.1; a.hp *= 0.95; a.hy = 0.12 * Math.sin(a.ph * 0.5);
  }
  const T2 = (a) => (tick + a.id) % 4 === 0 ? (a.act2 = threat(a.x, a.y, a.z, 0) && T.car) : a.act2;
  function stepDog(a, dt) {
    if (a.st === LEAP) { stepLeap(a, dt); return; }
    if (a.owner) return;
    a.t -= dt; if (guard(a)) return;
    const d = hyp(me.x - a.x, me.z - a.z), near = me.foot && d < 7;
    if ((tick + a.id) % 2 === 0 && a.st !== RUN && threat(a.x, a.y, a.z, 0) && T.car) { const e = escape(a, 7) || escape(a, 4); stat.fled++; if (e) { if (!a.home) { a.home = true; a.hx = a.x; a.hz = a.z; } a.st = RUN; a.tx = e[0]; a.tz = e[1]; a.t = 4; } }
    if (a.st === RUN || a.st === WALK) {
      const run = a.st === RUN, dx = a.tx - a.x, dz = a.tz - a.z, q = hyp(dx, dz), sp = run ? 6.5 : 1.2; a.mix *= 0.85;
      if (q < 0.2 || a.t <= 0) { if (run && a.home) { a.st = WALK; a.tx = a.hx; a.tz = a.hz; a.t = 14; if (threat(a.hx, a.y, a.hz, 0)) { a.tx = a.x; a.tz = a.z; a.t = 2; a.st = RUN; } } else { a.st = SIT; a.t = 5; } return; }
      turn(a, Math.atan2(dx, dz), dt * 9); a.x += (dx / q) * sp * dt; a.z += (dz / q) * sp * dt; if (tick % 4 === 0) a.ty = S.ground(a.x, a.z); a.y += (a.ty - a.y) * 0.3; a.ph += dt * (run ? 17 : 9); a.amp += ((run ? 0.24 : 0.11) - a.amp) * 0.2; a.tail = 0.05; a.hy *= 0.9; return;
    }
    a.amp *= 0.8; a.mix += ((near ? 0 : 1) - a.mix) * Math.min(1, dt * 3.5); a.tail = near ? 0.2 : 0.05; // שמח כשמתקרבים אליו: קם ומכשכש
    if (d < 16) { let q = Math.atan2(me.x - a.x, me.z - a.z) - a.yaw; q -= Math.round(q / TAU) * TAU; a.hy += (cl(q, -1, 1) - a.hy) * 0.08; if (near && Math.abs(q) > 0.5) a.yaw += q * dt * 1.6; if (near && !a.said) { a.said = true; sound('bark', a, 0.4); } } else a.hy += (0.6 * Math.sin(simT * 0.4 + a.f * 9) - a.hy) * 0.05;
    if (d > 30) a.said = false;
  }
  // ---------- מטייל עם כלב (פארקים) ----------
  function newWalker(p) {
    const s = [0]; for (let i = 1; i < p.pts.length; i++) s.push(s[i - 1] + hyp(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]));
    let sd = 40 + S.walks.indexOf(p) * 13, look = makeLook(sd, false, 'man'); look.flags &= ~(64 | 16); // בלי עגלה ובלי תיק — היד מחזיקה ברצועה
   
    return { p, s, L: s[s.length - 1], at: hash(p.pts.length) * s[s.length - 1], dir: 1, t: 8, rest: 0, dog: null, man: { on: false, x: 0, y: 0, z: 0, yaw: 0, look, ph: 0, amp: 0, headYaw: 0, pose: 0, hop: 0, pitch: 0 } };
  }
  const _w = { x: 0, z: 0, dx: 0, dz: 1 };
  function along(k, at) { const s = k.s; let i = 1; while (i < s.length - 1 && s[i] < at) i++; const a = k.p.pts[i - 1], b = k.p.pts[i], L = s[i] - s[i - 1] || 1, t = cl((at - s[i - 1]) / L, 0, 1); _w.x = a[0] + (b[0] - a[0]) * t; _w.z = a[1] + (b[1] - a[1]) * t; _w.dx = (b[0] - a[0]) / L; _w.dz = (b[1] - a[1]) / L; return _w; }
  function stepWalker(k, dt) {
    const m = k.man, w = along(k, k.at), d = hyp(w.x - me.x, w.z - me.z), want = day && !wet && d < 140;
    if (!m.on) { if (!want || (d < 60 && seen(w.x, w.z, 70)) || count('dog') >= MAXN.dog) return; m.on = true; m.x = w.x; m.z = w.z; m.y = S.ground(w.x, w.z); m.yaw = Math.atan2(w.dx * k.dir, w.dz * k.dir); k.off = 0; const a = add('dog', w.x, m.y, w.z, null, WALK); a.owner = k; k.dog = a; a.ex = 1; }
    else if (d > 160 || (!want && !seen(w.x, w.z, 80))) { m.on = false; k.dog = null; return; }
    const a = k.dog; if (!a) return;
    k.t -= dt; if (k.t <= 0) { k.rest = k.rest ? 0 : 1; k.t = k.rest ? 5 + rnd() * 8 : 14 + rnd() * 22; k.sit = rnd() < 0.6; }
    // רכב מתקרב — שניהם זזים מהר הצידה מהמסלול שלו; אחר כך חוזרים לשביל
    const dan = (tick & 1) === 0 ? threat(m.x, m.y, m.z, 0) && T.car : k.dan; if (dan && !k.dan) { stat.fled++; k.side = (m.x - T.x) * w.dz - (m.z - T.z) * w.dx >= 0 ? 1 : -1; } k.dan = dan;
    k.off += dan ? k.side * 5.5 * dt : -Math.sign(k.off) * Math.min(Math.abs(k.off), 1.2 * dt); k.off = cl(k.off, -7, 7);
    const block = me.foot && hyp(me.x - m.x, me.z - m.z) < 1.9 && (me.x - m.x) * Math.sin(m.yaw) + (me.z - m.z) * Math.cos(m.yaw) > 0, go = !k.rest && !block && !dan;
    if (go) { k.at += 1.1 * k.dir * dt; if (k.at > k.L || k.at < 0) { k.dir = -k.dir; k.at = cl(k.at, 0, k.L); } }
    const q = along(k, k.at), nx = q.x + q.dz * k.off, nz = q.z - q.dx * k.off, mv = hyp(nx - m.x, nz - m.z) / dt; m.x = nx; m.z = nz;
    if ((tick + a.id) % 5 === 0) k.gy = S.ground(m.x, m.z); if (k.gy !== undefined) m.y += (k.gy - m.y) * 0.25;
    { let y = Math.atan2(q.dx * k.dir, q.dz * k.dir) - m.yaw; y -= Math.round(y / TAU) * TAU; m.yaw += y * Math.min(1, dt * 4); }
    const v = Math.min(5, mv); m.ph += dt * v * 4.2; m.amp += (Math.min(1, v / 1.4) - m.amp) * 0.15; m.headYaw = 0.35 * Math.sin(simT * 0.4);
    if (a.st === LEAP) { stepLeap(a, dt); a.next = 0; if (a.st !== LEAP) a.st = WALK; return; }
    a.x = m.x - Math.cos(m.yaw) * 0.66; a.z = m.z + Math.sin(m.yaw) * 0.66; if ((tick + a.id) % 5 === 1) a.ty = S.ground(a.x, a.z); a.y += (a.ty - a.y) * 0.25; a.yaw = m.yaw; a.pitch = 0;
    a.ph += dt * v * 8; a.amp += (Math.min(0.2, v * 0.1) - a.amp) * 0.2; a.mix *= 0.9; a.hp += ((v < 0.2 && !k.sit ? 0.75 + 0.1 * Math.sin(simT * 5) : 0) - a.hp) * 0.07; a.hy = 0.35 * Math.sin(simT * 0.7 + a.f * 8); a.tail = me.foot && hyp(me.x - a.x, me.z - a.z) < 6 ? 0.2 : 0.09;
  }

  // ---------- דולפינים ----------
  let podT = 6;
  function stepPods(dt) {
    podT -= dt;
    if (podT <= 0) {
      podT = 4; if (!day || pods.length) { if (!pods.length) podT = 12; return; }
      const W = api('world'); // מקום פתוח בים, מול המצלמה אם אפשר
      for (let k = 0; k < 6; k++) {
        const fa = Math.atan2(cone.fx, cone.fz) + (rnd() - 0.5) * (k < 4 ? 1 : 6), r = 70 + rnd() * 190, x = cone.x + Math.sin(fa) * r, z = cone.z + Math.cos(fa) * r; let ok = true;
        for (let i = 0; i < 8 && ok; i++) { const q = (i / 8) * TAU; ok = W.isWater(x + Math.cos(q) * 38, z + Math.sin(q) * 38) && W.heightAt(x + Math.cos(q) * 20, z + Math.sin(q) * 20) < -1; }
        for (let i = 0; i < cars.length && ok; i++) if (hyp(cars[i].x - x, cars[i].z - z) < 30) ok = false; if (!ok) continue;
        makePod(x, z); podT = 24 + rnd() * 26; break;
      }
    }
    for (let i = pods.length - 1; i >= 0; i--) { pods[i].t += dt; if (pods[i].t > pods[i].end) pods.splice(i, 1); }
  }
  function makePod(x, z) { const h = rnd() * TAU, n = 2 + Math.floor(rnd() * 2), P = { x, z, h, t: 0, end: 13, list: [] }; for (let i = 0; i < n; i++) P.list.push({ ox: (i - (n - 1) / 2) * 2.7, oz: -i * 1.9, d: i * 0.45 + rnd() * 0.25, up: 1.5 + rnd() * 0.7, k: 0.9 + rnd() * 0.2 }); pods.push(P); return P; }

  // ---------- צעד ----------
  function sound(id, a, v) { if (!id || hyp(a.x - me.x, a.z - me.z) > 45) return; api('audio').play(id, { x: a.x, y: a.y + 0.3, z: a.z, volume: v }); }
  let cooT = 5;
  const _pp = { x: 0, y: 0, z: 0 };
  function update(dt) {
    if (!on || !S) return; const t0 = performance.now(); tick++; simT += dt;
    if (!alive()) { apiObj.setEnabled(false); return; }
    if (tick % 30 === 1) { const H = api('home'), C = api('city'), t = C.terminal && C.terminal(); inside = !!((H.inside && H.inside()) || (t && t.inside && t.inside())); }
    if (inside) return;
    const P = api('player'), p = P.positionInto(_pp) || P.position(); if (!p) return;
    const dx = p.x - me.x, dz = p.z - me.z, d = hyp(dx, dz), jump = !last.ok || d > 60; me.x = p.x; me.y = p.y; me.z = p.z; me.foot = P.mode() === 'foot'; me.vid = me.foot ? null : P.vehicle();
    if (jump) { while (agents.length) agents.pop(); for (const g of groups) { g.on = false; g.n0 = 0; g.cool = 0; } for (let i = groups.length - 1; i >= 0; i--) if (!groups[i].fixed) groups.splice(i, 1); for (const k of walkers) { k.man.on = false; k.dog = null; } pods.length = 0; last.ok = true; me.v = 0; last.dx = last.dz = 0; } else { me.v = me.v * 0.8 + (d / dt) * 0.2; if (d > 0.02) { last.dx = dx / d; last.dz = dz / d; } }
    if (tick % 2 === 0 || jump) readCars(); if (jump) pet.jump(); pet.step(dt);
    if (jump) { cone.x = me.x; cone.z = me.z; }
    if (tick % 45 === 7 || jump) manage(jump);
    for (let i = 0; i < agents.length; i++) { const a = agents[i]; a.px = a.x; a.py = a.y; a.pz = a.z; a.pyaw = a.yaw; if (BIRD[a.kind]) { if (a.st !== GROUND && a.st !== PERCH) stepBird(a, dt); else if ((tick + a.id) % 2 === 0) stepBird(a, dt * 2); /* ציפור שעומדת או מנקרת: כל צעד שני, בדיוק הצעדים שבהם היא בודקת סכנה */ } else if (a.kind === 'cat') { if (a.st !== SIT) stepCat(a, dt); else if ((tick + a.id) % 2 === 0) stepCat(a, dt * 2); } else if (a.kind === 'tortoise') stepTortoise(a, dt); else stepDog(a, dt); }
    for (let i = 0; i < walkers.length; i++) if (walkers[i].man.on || jump || (tick + i * 4) % 15 === 0) stepWalker(walkers[i], dt); // מי שלא בסביבה נבדק 4 פעמים בשנייה
    stepPods(dt);
    if ((cooT -= dt) < 0) { cooT = 3 + rnd() * 5; const a = agents.length ? agents[Math.floor(rnd() * agents.length)] : null; if (a && a.kind === 'pigeon' && a.st === GROUND && hyp(a.x - me.x, a.z - me.z) < 18) sound('coo', a, 0.35); if (a && a.kind === 'hoopoe' && a.st === GROUND) sound('hoopoe', a, 0.4); }
    if (tick % 45 === 0) for (const a of agents) if (!BIRD[a.kind] || a.st === GROUND) for (const c of cars) { const q = hyp(c.x - a.x, c.z - a.z); if (q < stat.minCar && Math.abs(c.y - a.y) < 2) stat.minCar = q; }
    stat.ms = stat.ms * 0.95 + (performance.now() - t0) * 0.05;
  }

  // ---------- ציור ----------
  const n = {}, near = {}, vis = (x, y, z, far) => {
    const dx = x - cone.x, dy = y - cone.y, dz = z - cone.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > far) return -1;
    return noCull || d < 3 || dx * cone.fx + dy * cone.fy + dz * cone.fz > d * cone.lim ? d : -1;
  };
  function write(k, x, y, z, yaw, pitch, roll, s, wide = 1) {
    const M = mesh[k], i = n[k]; if (i >= MAXN[k]) return null; n[k]++;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), _s.set(s * wide, s, s)); _m.toArray(M.instanceMatrix.array, i * 16); return M.userData.at;
  }
  const mark = (at, c) => { const r = at._tcR || (at._tcR = { start: 0, count: 0 }); r.count = c; at.updateRanges.length = 0; at.updateRanges.push(r); at.needsUpdate = true; };
  function frame(alpha) {
    drawnN = 0; if (!S) return; const t0 = performance.now(), cam = api('render').camera(); let show = on && !inside && !!cam && (cam.layers.mask & 1) === 1;
    for (let i = 0; i < KINDS.length; i++) { n[KINDS[i]] = 0; near[KINDS[i]] = 1e9; } spots.n = 0;
    if (show) {
      cam.updateMatrixWorld(); cam.getWorldDirection(_f); const e = cam.matrixWorld.elements; cone.x = e[12]; cone.y = e[13]; cone.z = e[14]; if (viewAt) { cone.x = viewAt.x; cone.y = viewAt.y; cone.z = viewAt.z; } cone.fx = _f.x; cone.fy = _f.y; cone.fz = _f.z;
      const th = Math.tan(((cam.fov || 60) * Math.PI) / 360); cone.lim = Math.cos(Math.atan(th * Math.sqrt(1 + (cam.aspect || 1.6) ** 2)) + 0.06);
      const night = day ? 0 : 1; mat.userData.time.value = simT % 1000; mat.userData.glow.value = night ? 0.06 : 0.05;
      const own = pet.agent(); pet.drawnAt(-1);
      for (let i = own ? -1 : 0; i < agents.length; i++) {
        const a = i < 0 ? own : agents[i], k = a.kind, x = a.px + (a.x - a.px) * alpha, y = a.py + (a.y - a.py) * alpha + (a.hop || 0), z = a.pz + (a.z - a.pz) * alpha, d = vis(x, y, z, FAR[k] * cfg.far); a.vis = d >= 0; if (d < 0 && !(i < 0 && pet.riding())) continue;
        if (d < 38 && spots.n < 24 && !(i < 0 && pet.riding()) && a.st !== FLY && a.st !== LEAP && a.st !== PERCH && a.st !== LAND) { const o = spots.n++ * 4; spots.a[o] = x; spots.a[o + 1] = y - (a.hop || 0); spots.a[o + 2] = z; spots.a[o + 3] = k === 'dog' && breedOf(a.look) ? BREED[breedOf(a.look)][2] : SPOT[k]; }
        let dy = a.yaw - a.pyaw; dy -= Math.round(dy / TAU) * TAU; const B = BIRD[k], L = LOOK[k][a.look], yaw = a.pyaw + dy * alpha;
        if (B && d > LOD[k][0] * cfg.far) { const F = a.look === BEE && k === 'songbird' ? BEE_FAR : LOD[k], at = write('bird', x, y, z, yaw, a.pitch, a.roll, a.size * B.size * F[1], 1 + (F[2] - 1) * a.mix); if (!at) continue; const j = n.bird - 1, c = F[3] || L; if (d < near.bird) near.bird = d; put4(at[0], j, a.ph % 628.3185, a.amp, a.mix, a.f); put4(at[1], j, 0, 0, 0, a.wing); putCol(at[2], j, c[0], c[1], c[2], F[3] ? 0.85 : 0.8); continue; }
        const br = k === 'dog' ? breedOf(a.look) : null, close = br && (i < 0 || d < BREED_D * cfg.far), q = br ? (close ? br : 'dog') : k === 'songbird' && a.look === BEE ? 'beeeater' : k, at = write(q, x, y, z, yaw, a.pitch, a.roll, a.size * (B ? B.size : k === 'cat' ? 1.1 : k === 'tortoise' ? 1.3 : br && !close ? BREED[br][0] : 1)); if (!at) continue; const j = n[q] - 1; if (d < near[q]) near[q] = Math.max(0, d); if (i < 0) { pet.drawnAt(j); ownKey = q; }
        put4(at[0], j, a.ph % 628.3185, close ? a.amp * BREED[br][1] : a.amp, a.mix, a.f); put4(at[1], j, a.hp, a.hy, a.tail, B ? a.wing : a.ex);
        if (B) putCol(at[2], j, L[0], L[1], L[2], L[3]); else { const c = L[0], e2 = L[1]; putCol(at[2], j, c[0], c[1], c[2], c[3], e2[0], e2[1], e2[2], e2[3] + (a.f - 0.5) * 0.08); }
      }
      if (day && !wet) { drawFlock(); drawButterflies(); }
      drawPods();
    }
    // תקרה: לכל היותר MAX_DRAWS מינים — הרחוק ביותר מוותר
    let c = 0; for (let i = 0; i < KINDS.length; i++) if (n[KINDS[i]]) c++;
    while (c > MAX_DRAWS) { let w = null; for (const k of KINDS) if (n[k] && (!w || near[k] > near[w])) w = k; n[w] = 0; c--; }
    stat.draws = c; stat.tris = 0;
    for (let i = 0; i < KINDS.length; i++) { const k = KINDS[i], M = mesh[k], q = n[k]; stat.drawn[k] = q; stat.tris += q * tris[k]; M.count = q; M.visible = q > 0 || k === 'bird'; /* אחת תמיד בסצנה: התוכנית המשותפת מתקמפלת במסך הטעינה */ if (!q) continue; mark(M.instanceMatrix, q * 16); M.userData.at[0].needsUpdate = true; /* שלוש התכונות במאגר אחד (shared/planar.js) */ }
    stat.frameMs = stat.frameMs * 0.95 + (performance.now() - t0) * 0.05;
  }
  // להקה בשמיים: ענן ציפורים כהות סביב מרכז שנע לאט, גבוה מעל הגגות; בלי חישוב בצעד
  const drawnNow = []; let drawnN = 0; // מה שמצויר בלי סוכן (להקה, פרפרים, דולפינים) — בשביל מצלמת הטלפון; אותם אובייקטים בכל פריים
  function rec(kind, x, y, z) { const o = drawnNow[drawnN] || (drawnNow[drawnN] = { kind: '', x: 0, y: 0, z: 0 }); drawnN++; o.kind = kind; o.x = x; o.y = y; o.z = z; }
  function drawFlock() {
    const cell = 420, gx = Math.round(cone.x / cell), gz = Math.round(cone.z / cell), t = simT, N = cfg.flock, q = t * 0.075 + gx + gz * 2;
    const cx = gx * cell + Math.cos(q) * 95 + 30 * Math.sin(t * 0.21), cz = gz * cell + Math.sin(q) * 95 + 24 * Math.cos(t * 0.17), cy = 62 + Math.max(0, api('world').heightAt(cx, cz)) + 7 * Math.sin(t * 0.19), far = 260;
    if (vis(cx, cy, cz, far) < 0 && !noCull) return;
    for (let i = 0; i < N; i++) {
      const f = hash(i + 1), g = hash(i + 51), p = i * 2.4, lag = f * 1.1, w = q - lag * 0.09, x = cx + (Math.cos(w) - Math.cos(q)) * 95 + 9 * Math.sin(t * 0.5 + p) * (0.4 + g), z = cz + (Math.sin(w) - Math.sin(q)) * 95 + 9 * Math.cos(t * 0.43 + p * 1.3) * (0.4 + f), y = cy + 4.5 * Math.sin(t * 0.6 + p * 0.7);
      const at = write('bird', x, y, z, Math.atan2(-Math.sin(w), Math.cos(w)) + 0.3 * Math.sin(t * 0.7 + p), 0, -0.25, 1.35); if (!at) return; const j = n.bird - 1; near.bird = Math.min(near.bird, 120);
      put4(at[0], j, (t * (17 + 4 * f) + p) % 628.3185, Math.sin(t * 0.9 + p) > 0.55 ? 0.1 : 0.85, 1, f); put4(at[1], j, 0, 0, 0, 0.05); putCol(at[2], j, 0.05, 0.055, 0.07, 0.96);
    }
  }
  let bed = null, bedT = -9;
  function drawButterflies() {
    if (simT - bedT > 1 || bedT > simT) { bedT = simT; bed = null; let b = 60; for (const q of S.beds) { const d = hyp(q.x - cone.x, q.z - cone.z); if (d < b) { b = d; bed = q; q.y ??= S.ground(q.x, q.z); } } }
    if (!bed) return; const t = simT, far = FAR.butterfly * cfg.far;
    for (let i = 0; i < cfg.butterfly; i++) {
      const f = hash(i + 7), g = hash(i + 91), r = bed.r * 0.5 + 0.9, X = (s) => bed.x + r * (Math.sin(s * (0.31 + 0.2 * f) + i * 2.1) + 0.4 * Math.sin(s * 1.7 + i)), Z = (s) => bed.z + r * (Math.cos(s * (0.27 + 0.2 * g) + i * 1.3) + 0.4 * Math.cos(s * 1.45 + i * 3)), x = X(t), z = Z(t), y = bed.y + 0.75 + 0.35 * Math.sin(t * 1.1 + i) + 0.07 * Math.sin(t * 9 + i * 4), d = vis(x, y, z, far); if (d < 0) continue;
      const at = write('butterfly', x, y, z, Math.atan2(X(t + 0.1) - x, Z(t + 0.1) - z), -0.35, 0, 1.25); if (!at) return; rec('butterfly', x, y - 0.05, z); const j = n.butterfly - 1; if (d < near.butterfly) near.butterfly = d;
      const L = LOOK.butterfly[i % 4]; put4(at[0], j, (t * (26 + 8 * f) + i) % 628.3185, 0.85, 1, f); put4(at[1], j, 0, 0, 0, 0.45); putCol(at[2], j, L[0], L[1], L[2], L[3]);
    }
  }
  function drawPods() {
    const R = api('render');
    for (let q = 0; q < pods.length; q++) {
      const P = pods[q], fx = Math.sin(P.h), fz = Math.cos(P.h);
      for (let i = 0; i < P.list.length; i++) {
        const D = P.list[i], T1 = 1.35, C1 = 3.1, tt = P.t - D.d; if (tt < 0) continue; const k = Math.floor(tt / C1), u = (tt - k * C1) / T1; if (k > 2) continue; // שלוש קפיצות
        const L = 5.4, bx = P.x + fz * D.ox + fx * (D.oz + k * 13), bz = P.z - fx * D.ox + fz * (D.oz + k * 13);
        if (u < 1.05) {
          const s = L * (u - 0.5), x = bx + fx * s, z = bz + fz * s, y = -0.55 + (D.up + 0.55) * 4 * u * (1 - u), d = vis(x, y, z, FAR.dolphin * cfg.far); if (d < 0) continue;
          if (y > -0.2) rec('dolphin', x, y - 0.45, z); const at = write('dolphin', x, y, z, P.h, -Math.atan(((D.up + 0.55) * 4 * (1 - 2 * u)) / L), 0, D.k); if (!at) return; const j = n.dolphin - 1; near.dolphin = Math.min(near.dolphin, d);
          put4(at[0], j, u * 7, 0.22, 0, D.d); put4(at[1], j, 0, 0, 0, 0); putCol(at[2], j, 1, 1, 1, 0);
        }
        for (let e = 0; e < 2; e++) { // נתז ביציאה ובכניסה
          const v = (tt - k * C1 - (e ? T1 * 0.93 : -0.02)) / 0.75; if (v < 0 || v > 1) continue; const s = L * (e ? 0.44 : -0.44), x = bx + fx * s, z = bz + fz * s; const d = vis(x, 0, z, FAR.dolphin * cfg.far); if (d < 0) continue;
          const at = write('dolphin', x, R.surfaceAt(x, z) + 0.1 - 0.5 * v * v, z, D.d * 9 + e, 0, 0, (e ? 1.25 : 0.8) * Math.sin(Math.PI * Math.min(1, 0.18 + v * 0.8))); if (!at) return; const j = n.dolphin - 1;
          put4(at[0], j, 0, 0, 1, D.d); put4(at[1], j, 0, 0, 0, 0); putCol(at[2], j, 1.5, 1.6, 1.65, 1);
        }
      }
    }
  }

  // ---------- api ----------
  const pub = (a) => ({ id: a.id, kind: a.kind, x: a.x, y: a.y, z: a.z, yaw: a.yaw, state: NAMES[a.st], act: a.act, ledge: a.ledge, vis: a.vis, hidden: a.kind === 'tortoise' ? a.mix : 0, owner: !!a.owner });
  const apiObj = {
    count: (k) => (k ? count(k) : agents.length), list: (k) => agents.filter((a) => !k || a.kind === k).map(pub),
    near: (x, z, r = 20) => agents.filter((a) => hyp(a.x - x, a.z - z) < r).map(pub),
    /** הכלב של יוסף: pet() — מצבו · pet('adopt' | 'dress' | 'call' | 'home' | 'save' | 'load', …) */
    pet: (cmd, ...q) => (pet ? pet[cmd && typeof pet[cmd] === 'function' ? cmd : 'state'](...q) : null),
    setEnabled(v) { on = !!v; if (!on) { agents.length = 0; pods.length = 0; for (const k of walkers) { k.man.on = false; k.dog = null; } last.ok = false; } return on; },
    /** בדיקות וצילומים: חיה (או להקה) במקום מסוים, עכשיו */
    place(kind, x, z, o = {}) {
      const y = S.ground(x, z); if (BIRD[kind]) { const g = { id: 'place', kind, x, z, r: o.r ?? 2, n: o.n ?? 6, on: false, fixed: false, top: 0, cool: 0 }; if (!wake(g, true)) return null; groups.push(g); return agents.filter((a) => a.g === g).map((a) => a.id); }
      if (kind === 'dolphin') { pods.length = 0; makePod(x, z); return [0]; }
      const a = add(kind, x, y, z, null, SIT); a.mix = 1; if (Number.isFinite(o.yaw)) a.yaw = a.pyaw = o.yaw; if (Number.isFinite(o.look)) a.look = o.look; if (o.act) { a.act = o.act; a.t = 60; } if (o.stand) { a.st = WALK; } return [a.id];
    },
    sites: () => ({ lawns: S.lawns, flocks: S.flocks, coast: S.coast, beds: S.beds.length, bed: S.beds[0], walks: walkers.map((k) => ({ id: k.p.id, on: k.man.on, x: along(k, k.at).x, z: along(k, k.at).z })) }),
    /** מי על הכביש, מול דלת, במים או בתוך בניין — רק מי שעומד */
    audit() { const o = { total: 0, road: [], door: [], water: [], wall: [] }, W = api('world'); for (const a of agents) { if (a.st === FLY || a.st === LEAP || a.st === LAND || a.st === PERCH) continue; o.total++; if (S.onRoad(a.x, a.z)) o.road.push(pub(a)); if (a.st !== RUN && !a.owner && S.nearDoor(a.x, a.z, 1.8)) o.door.push(pub(a)); if (W.isWater(a.x, a.z) && W.deckAt(a.x, a.z) == null) o.water.push(pub(a)); if (S.inBuilding(a.x, a.z)) o.wall.push(pub(a)); } return o; },
    /** צילום ממצלמה מוחלפת (היא חלה אחרי הפריים שלנו): בלי סינון, והמרחקים — מ-at */
    setCull(v, at) { noCull = !v; viewAt = !v && at ? at : null; return v; }, drawn: () => drawnNow.slice(0, drawnN), /** צללית לאלבום: דגם חדש, הקורא מוחק */ photoShape: (k) => { const f = { pigeon, gull, songbird, cat, dog, dolphin, butterfly }[k]; return f ? f() : null; }, dolphins: () => pods.map((p) => ({ x: p.x, z: p.z, t: p.t })),
  };
  return { init, update, frame, api: apiObj,
    snapshot: () => { const c = {}; for (const a of agents) c[a.kind] = (c[a.kind] || 0) + 1; return { ready: true, quality: qual, inside, day, wet, counts: c, stats: { ...stat, drawn: { ...stat.drawn }, ms: +stat.ms.toFixed(3), frameMs: +stat.frameMs.toFixed(3) } }; },
    dispose() { PED_CROWDS.delete(group); try { pet.dispose(); api('peds').setWalkers([]); api('render').remove(group); } catch { /* */ } for (const k of KINDS) { mesh[k].geometry.dispose(); mesh[k].dispose(); } } };
}
