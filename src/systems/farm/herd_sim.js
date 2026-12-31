// חיות החווה (r8-herd) — התנהגות וציור: רועות, הולכות, אוכלות באבוס, שותות, נחות, מרימות ראש כשיוסף מתקרב, זזות הצידה מרכב, ובלילה נכנסות.
// הדגמים והחומר — systems/animals (farm.js, farm_more.js): אותה תוכנית שיידר של כל בעלי החיים, קריאת ציור אחת לכל מין.
// הכול במסגרת המקומית של החווה (u, v); הפנים לכיוון (sin a, cos a). בלי הקצאות בפריים. רחוק — לא רץ, וכשחוזרים כולן כבר במקום הנכון.
import * as THREE from 'three';
import { FARM as F, PENS, farmW } from '../../shared/farm.js';
import { PED_CROWDS } from '../../shared/ped_crowds.js';
import * as A1 from '../animals/farm.js';
import * as A2 from '../animals/farm_more.js';
import { animalMesh, put4, ATTRS } from '../animals/material.js';
import { farShape } from '../animals/kit.js';
import { STALLS, pondLevel } from './site_pens.js';

const LOOKS = { ...A1.LOOKS, ...A2.MORE_LOOKS };
// v מהירות הליכה · st אורך צעד · hz קצב · dn ראש למטה בעשב · rk ראש באבוס · R חצי רוחב הגוף · far מ' · pen · max כמה לכל היותר · sh רדיוס הצל · y0/s — מרכז וגודל בתמונה
export const KINDS = {
  cow: { make: A2.cow, v: 0.7, st: 0.26, hz: 3.4, dn: 1.42, rk: 0.35, R: 0.75, far: 230, pen: 'cows', max: 6, sh: 0.8, rest: 1 },
  sheep: { make: A1.sheep, v: 0.55, st: 0.13, hz: 5, dn: 1.15, rk: -0.15, R: 0.4, far: 130, pen: 'sheep', max: 8, sh: 0.45, rest: 1 },
  goat: { make: A1.goat, v: 0.7, st: 0.13, hz: 6, dn: 1.1, rk: -0.2, R: 0.35, far: 120, pen: 'sheep', max: 6, sh: 0.4, rest: 1 },
  horse: { make: A1.horse, v: 0.95, st: 0.3, hz: 3.8, dn: 1.38, rk: 0.6, R: 0.65, far: 230, pen: 'horses', max: 4, sh: 0.7 },
  draft: { make: A1.draft, v: 0.8, st: 0.3, hz: 3.4, dn: 1.38, rk: 0.6, R: 0.78, far: 230, pen: 'horses', max: 2, sh: 0.82 }, // סוס עבודה (3.5)
  donkey: { make: A2.donkey, v: 0.75, st: 0.2, hz: 4.4, dn: 1.3, rk: 0.15, R: 0.5, far: 190, pen: 'horses', max: 4, sh: 0.55 },
  hen: { make: A1.hen, v: 0.4, st: 0.035, hz: 9, dn: 1.25, rk: 1.1, R: 0.16, far: 48, pen: 'hens', max: 14, sh: 0.17, peck: 1 },
  rooster: { make: A1.rooster, v: 0.35, st: 0.04, hz: 8, dn: 1.1, rk: 1, R: 0.18, far: 18, pen: 'hens', max: 1, sh: 0.2, peck: 1 },
  duck: { make: A2.duck, v: 0.35, st: 0.04, hz: 8, dn: 0.9, rk: 0.9, R: 0.2, far: 60, pen: 'ducks', max: 8, sh: 0.2, peck: 1 },
};
const K_PACK = { horse: 1, draft: 1, donkey: 1 }, BIG = { cow: 1, horse: 1, draft: 1 };
export const KIND_IDS = Object.keys(KINDS);
// מכאן (מ', כפול איכות) — הדגם הדליל, ומכאן — הרשת המשותפת של הרחוקים
const LOWD = 21, FARD = 34, SLOWD = 40, ONE = [1, 1, 1];
const TAU = Math.PI * 2, STAND = 0, WALK = 1, ASIDE = 2, REST = 3, RACK = 4, HELD = 5, INSIDE = 6, YOKED = 7;
export const MODE = { STAND, WALK, ASIDE, REST, RACK, HELD, INSIDE, YOKED };
const wrap = (q) => q - Math.round(q / TAU) * TAU, cl = (x, a, b) => (x < a ? a : x > b ? b : x);

// המכלאות: איפה הולכים ביום, מכשולים, מקומות באבוס ובשוקת, ומקומות ללילה
const C = PENS.cows, S = PENS.sheep, O = PENS.horses, H = PENS.hens, D = PENS.ducks, sq = (u, v, r, q = r) => [u - r, v - q, u + r, v + q];
const wallsN = ([a, b, c, d]) => [[a, b, a + 0.14, d], [c - 0.14, b, c, d], [a, d - 0.14, c, d]];
const slots = (u, v, n, w) => Array.from({ length: n }, (_, i) => [u + (i - (n - 1) / 2) * w, v]);
const AREA = {
  cows: { day: [-142, 157.5, -13, 190], box: [C.u0, C.v0, C.u1, C.v1], block: [sq(...C.rack, 1.6, 0.6), sq(...C.trough, 1.7, 0.5), ...wallsN(C.shed), ...[[-132, 158], [-125, 184], [-101, 190], [-72, 184], [-30, 188], [-22, 164], [-64, 157], [-138, 172]].map(([u, v]) => sq(u, v, 0.8))] },
  sheep: { day: [34.5, 156, 48.5, 174.5], box: [S.u0, S.v0, S.u1, S.v1], block: [sq(...S.rack, 1.6, 0.6), sq(...S.trough, 1.7, 0.5), sq(37.7, 171.6, 1.2, 0.8), [S.shed[0], S.shed[1], S.shed[2], S.shed[1] + 0.14], [S.shed[0], S.shed[3] - 0.14, S.shed[2], S.shed[3]]] },
  horses: { day: [7.5, 176, 28.5, 192.5], box: [O.u0, O.v0, O.u1, O.v1], block: [sq(...O.rack, 1.6, 0.6), sq(...O.trough, 1.7, 0.5), ...wallsN(O.shed)] },
  hens: { day: [6.8, 152, 17, 163.2], box: [H.u0, H.v0, H.u1, H.v1], block: [[H.coop[0] - 1.6, H.coop[1] - 1.2, H.coop[0] + 1.6, H.coop[1] + 1.2], [H.nests[0] - 0.35, H.nests[1] - 0.35, H.nests[0] + 4.7, H.nests[1] + 0.4], sq(...H.feeder, 0.36), sq(...H.trough, 0.3)] },
  ducks: { day: [D.u - D.ru - 2.2, D.v - D.rv - 2, D.u + D.ru + 2.2, D.v + D.rv + 2], box: [D.u - D.ru - 3, 178, 57.6, 200], block: [sq(...D.hut, 0.95, 0.85)] },
};
const RX = [H.coop[0] - 3.1, H.coop[0] - 1.6, H.coop[1]]; // הרמפה של הלול

/** o: { ground(x, z), quality() } — הרשתות נבנות במסך הטעינה (מוסתרות) */
export function createHerdSim({ ground, sound = () => {} }) {
  const group = new THREE.Group(); group.name = 'farm-herd'; group.visible = false;
  const G = {}, list = [], byId = new Map(), spots = { n: 0, a: new Float32Array(20 * 4) }; group.userData.contacts = spots;
  const HL = (u, v) => ground(F.x + u * F.ca + v * F.sa, F.z - u * F.sa + v * F.ca), pond = pondLevel(HL);
  let seed = 48271, awake = false, night = false, calls = 0, voice = 4;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // רשת אחת לכל מין, תמיד בסצנה. התחום שלה — המכלאה שלה, כדי שמה שלא בתמונה לא יצויר
  function buildKind(k) {
    const K = KINDS[k], geo = K.make(), m = animalMesh(geo, A1.sharedMaterial(), K.max, 'farm-' + k), [u0, v0, u1, v1] = AREA[K.pen].box, [x, z] = farmW((u0 + u1) / 2, (v0 + v1) / 2);
    m.frustumCulled = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 7, z), Math.hypot(u1 - u0, v1 - v0) / 2 + 2); m.visible = false; m.userData.tcShadowSet = true; m.matrixAutoUpdate = false;
    const lo = farShape(() => K.make()); for (const n of ATTRS) lo.setAttribute(n, geo.attributes[n]); // הדגם הדליל: אותם מופעים
    G[k] = { m, hi: geo, lo, at: geo.attributes, n: 0, home: m.boundingSphere.radius, near: 1e9, on: false, far: false, size: A2.FAR_SIZE[k] || null, look: true }; group.add(m);
  }
  const farMesh = animalMesh(A2.farBeast(), A1.sharedMaterial(), 28, 'farm-far'), fat = farMesh.geometry.attributes; farMesh.visible = false; farMesh.userData.tcShadowSet = true; farMesh.matrixAutoUpdate = false; group.add(farMesh); // כל מי שרחוק, מכל המינים: קריאה אחת
  const lookOf = (a) => { const L = LOOKS[a.k], l = L[a.look % L.length]; return a.shorn ? ['#f6f1e8', l[1], l[2], l[3]] : l; };
  let stale = true; // מישהו נוסף, הוסר או הוצב: הציור נבנה מחדש
  function relook(k) { stale = true; let i = 0; for (const a of list) if (a.k === k) A1.setLook(G[k].at, i++, lookOf(a), a.f); G[k].at.iC.needsUpdate = true; }
  function nightSpots() { // לכל אחת מקום קבוע
    const n = {}; for (const a of list) { const nk = a.k === 'draft' ? 'horse' : a.k, i = (n[nk] = (n[nk] || 0) + 1) - 1;
      if (a.k === 'cow') { const w = (C.shed[2] - C.shed[0]) / 6; a.nu = C.shed[0] + (i + 0.5) * w; a.nv = C.shed[1] + 3.4; a.nh = Math.PI + (a.f - 0.5) * 0.5; a.gu = a.nu; a.gv = C.shed[1] - 2; }
      else if (a.k === 'sheep' || a.k === 'goat') { const j = a.k === 'sheep' ? i : 8 + i; a.nu = S.shed[0] + 1.6 + (j % 2) * 2.3; a.nv = S.shed[1] + 1.6 + Math.floor(j / 2) * 2.2; a.nh = -Math.PI / 2 + (a.f - 0.5) * 1.4; a.gu = S.shed[0] - 1.4; a.gv = a.nv; }
      else if (K_PACK[a.k]) { const w = (O.shed[2] - O.shed[0]) / STALLS, j = a.k !== 'donkey' ? i : STALLS - 1 - i; a.nu = O.shed[0] + (j + 0.5) * w; a.nv = O.shed[1] + (a.k !== 'donkey' ? 4.7 : 4.9); a.nh = Math.PI; a.gu = a.nu; a.gv = O.shed[1] - 1.6; }
      else if (a.k === 'duck') { a.nu = D.hut[0] - 1.7 - (i % 4) * 0.55; a.nv = D.hut[1] - 0.6 + Math.floor(i / 4) * 0.7 + (i % 2) * 0.25; a.nh = a.f * 6; a.gu = a.nu; a.gv = a.nv; }
      else { a.nu = RX[1] + 0.3; a.nv = RX[2]; a.nh = Math.PI / 2; a.gu = RX[0] - 0.4; a.gv = RX[2]; } }
  }
  function add(k, o = {}) {
    const f = (o.seed != null ? o.seed : rnd()) % 1, a = { id: o.id, k, K: KINDS[k], name: o.name || '', look: o.look || 0, f, u: 0.5, v: 0.5, y: 0.5, h: 0.5, tu: 0.5, tv: 0.5, th: 9, st: STAND, next: STAND, t: 0.5, ph: f * 60, amp: 0.5, eat: 0.5, hx: 0.5, hy: 0.5, m: 0.5, see: 0.5, stuck: 0.5, size: 0.93 + 0.14 * f, nu: 0.5, nv: 0.5, nh: 0.5, gu: 0.5, gv: 0.5, lv: 0.5, via: false, shorn: !!o.shorn, wet: false, slot: -1, hide: false, sp: 0.5 };
    a.amp = a.eat = a.hx = a.hy = a.m = a.see = a.stuck = a.sp = a.lv = 0; list.push(a); byId.set(a.id, a); nightSpots(); relook(k); place(a); return a;
  }
  function remove(id) { const a = byId.get(id); if (!a) return; list.splice(list.indexOf(a), 1); byId.delete(id); nightSpots(); relook(a.k); }
  function clear() { stale = true; list.length = 0; byId.clear(); for (const k of KIND_IDS) G[k].n = 0; }
  function setShorn(id, on) { const a = byId.get(id); if (a && a.shorn !== on) { a.shorn = on; relook(a.k); } }

  // ---------- מקומות ----------
  const e01 = (u, v) => Math.sqrt(((u - D.u) / D.ru) ** 2 + ((v - D.v) / D.rv) ** 2);
  function spot(a) { // נקודה אקראית במכלאה
    const [u0, v0, u1, v1] = AREA[a.K.pen].day;
    if (a.k === 'duck') { const w = rnd() < 0.72, q = rnd() * TAU, r = w ? Math.sqrt(rnd()) * 0.8 : 1.14 + rnd() * 0.1; a.tu = D.u + Math.cos(q) * D.ru * r; a.tv = D.v + Math.sin(q) * D.rv * r; return; }
    const R = a.k === 'cow' ? 22 : 9; // לא חוצות את כל האחו בפעם אחת
    for (let i = 0; i < 6; i++) { a.tu = cl(a.u + (rnd() - 0.5) * 2 * R, u0, u1); a.tv = cl(a.v + (rnd() - 0.5) * 2 * R, v0, v1); if (!hit(a.K.pen, a.tu, a.tv, a.K.R + 0.5)) return; }
  }
  const hit = (pen, u, v, r) => { const B = AREA[pen].block; for (let i = 0; i < B.length; i++) { const b = B[i]; if (u > b[0] - r && u < b[2] + r && v > b[1] - r && v < b[3] + r) return b; } return null; };
  function place(a) { // כשחוזרים לחווה: ישר למקום, בלי לראות את הדרך
    a.st = STAND; a.t = rnd() * 6; a.slot = -1; a.via = false; a.hide = false; a.m = 0; a.wet = false;
    if (night) { a.u = a.nu; a.v = a.nv; a.h = a.nh; settle(a); } else { const [u0, v0, u1, v1] = AREA[a.K.pen].day; let i = 0; if (a.k === 'duck') spot(a); else do { a.tu = u0 + rnd() * (u1 - u0); a.tv = v0 + rnd() * (v1 - v0); } while (hit(a.K.pen, a.tu, a.tv, a.K.R + 0.6) && ++i < 9); a.u = a.tu; a.v = a.tv; a.h = rnd() * TAU; }
    level(a, 1); if (a.st === REST) a.m = 1; if (a.wet) a.m = 1;
  }
  const settle = (a) => { a.via = false; if (a.K.pen === 'hens') { a.st = INSIDE; a.hide = true; } else if (a.K.rest || a.k === 'duck') { a.st = REST; a.t = 1e9; } else { a.st = STAND; a.t = 20 + rnd() * 20; a.next = STAND; } };
  function level(a, k) { // גובה: קרקע, רמפה של הלול, סוללה ומים
    let y = HL(a.u, a.v);
    if (a.k === 'duck') { const d = (e01(a.u, a.v) - 1) * 7.4; a.wet = d < -0.35; if (d < 2.2) y = d < -0.35 ? pond : d < 0.6 ? pond - 0.1 + (d + 0.35) * 0.25 : y + (pond + 0.14 - y) * (1 - (d - 0.6) / 1.6); }
    else if (a.K.pen === 'hens' && a.u > RX[0] && Math.abs(a.v - RX[2]) < 0.7) y += cl((a.u - RX[0]) / 1.5, 0, 1) * 0.52;
    a.y += (y - a.y) * k;
  }
  const go = (a, u, v, next, th = 9) => { a.st = WALK; a.tu = u; a.tv = v; a.next = next; a.th = th; a.stuck = 0; a.t = 40; };
  const taken = (id) => list.some((q) => q.slot === id);
  function plan(a) {
    a.slot = -1; const h = a.want ? 0 : rnd(), pen = a.K.pen;
    if (night) { if (Math.abs(a.u - a.nu) + Math.abs(a.v - a.nv) < 0.6) { a.h = a.nh; settle(a); } else if (!a.via) { a.via = true; go(a, a.gu, a.gv, STAND); } else go(a, a.nu, a.nv, STAND, a.nh); return; }
    a.via = false;
    if (inShed(a)) { go(a, a.gu, a.gv, STAND); return; } // בבוקר יוצאים דרך הפתח
    if (a.want && pen === 'ducks') { const q = Math.atan2((a.want[1] - D.v) / D.rv, (a.want[0] - D.u) / D.ru) + (rnd() - 0.5) * 0.7, r = 0.66 + rnd() * 0.2; a.want = null; go(a, D.u + Math.cos(q) * D.ru * r, D.v + Math.sin(q) * D.rv * r, RACK, 9); return; }
    if (h < 0.24 && pen !== 'ducks') { // אל האבוס או השוקת
      const w = a.want ? a.want === 'water' : rnd() < 0.35; a.want = null; const P = PENS[pen], ring = pen === 'hens';
      if (ring) { const [cu, cv] = w ? P.trough : P.feeder, q = rnd() * TAU, r = 0.62; go(a, cu + Math.cos(q) * r, cv + Math.sin(q) * r, RACK, Math.atan2(-Math.cos(q), -Math.sin(q))); return; }
      const [cu, cv] = w ? P.trough : P.rack, reach = { cow: 1.75, horse: 1.6, draft: 1.72, donkey: 1.35, sheep: 0.95, goat: 0.95 }[a.k], L = slots(cu, cv + 0.5 + reach * a.size, BIG[a.k] ? 2 : 3, BIG[a.k] ? 1.7 : 1.15), i0 = Math.floor(rnd() * L.length);
      for (let i = 0; i < L.length; i++) { const j = (i + i0) % L.length, id = PENSNO[pen] * 20 + (w ? 10 : 0) + j; if (!taken(id)) { a.slot = id; go(a, L[j][0], L[j][1], RACK, Math.PI); return; } }
    }
    if (h < 0.36 && a.K.rest) { a.st = REST; a.t = 18 + rnd() * 30; return; }
    if (h < 0.68 || (a.k === 'duck' && h < 0.85)) { spot(a); go(a, a.tu, a.tv, STAND); return; }
    a.st = STAND; a.t = 5 + rnd() * 12; a.look2 = 0;
  }
  const PENSNO = { cows: 0, sheep: 1, horses: 2, hens: 3, ducks: 4 };
  const SHEDS = { cows: C.shed, sheep: S.shed, horses: O.shed, hens: [RX[0] + 0.2, RX[2] - 0.8, H.coop[0] + 1.6, RX[2] + 0.8] };
  const inShed = (a) => { const q = SHEDS[a.K.pen]; return !!q && a.u > q[0] - 0.3 && a.u < q[2] + 0.3 && a.v > q[1] - 0.3 && a.v < q[3] + 0.3; };

  // ---------- צעד. P: { u, v, foot, speed, heading (מקומי), hl — חצי אורך הרכב } ----------
  // (3.3) מכלאה רחוקה מ-40 מ' (מהמצלמה וגם מהשחקן) מתקדמת 8 פעמים בשנייה, או 2.5 כשהיא לא בתמונה — כולן באותו צעד; קרובה — בכל פריים.
  // גם מכלאה קרובה שהגב אליה (ויותר מ-14 מ' מהשחקן) מתקדמת לאט; ברגע שהיא נכנסת לתמונה — שוב בכל פריים.
  // ב-40 מ' צעד כזה הוא פחות משני פיקסלים, ולכן לא רואים קפיצה.
  const slow = { cows: false, sheep: false, horses: false, hens: false, ducks: false }, PENS_L = Object.keys(slow), seen = { cows: true, sheep: true, horses: true, hens: true, ducks: true }; let acc = 0, ticked = true;
  function focus(cu, cv, pu, pv) {
    for (let i = 0; i < PENS_L.length; i++) { const p = PENS_L[i], b = AREA[p].box, me = gap(b, pu, pv), d = Math.min(gap(b, cu, cv), me); slow[p] = d > (slow[p] ? SLOWD * 0.92 : SLOWD) || (me > 14 && !seen[p]); }
    for (let i = 0; i < list.length; i++) if (list[i].st === YOKED || list[i].st === HELD) slow[list[i].K.pen] = false;
  }
  const gap = (b, u, v) => { const x = Math.max(b[0] - u, 0, u - b[2]), y = Math.max(b[1] - v, 0, v - b[3]); return Math.sqrt(x * x + y * y); };
  const slowSeen = () => { for (let i = 0; i < KIND_IDS.length; i++) { const g = G[KIND_IDS[i]]; if (g.on && slow[KINDS[KIND_IDS[i]].pen]) return true; } return false; };
  function step(dt0, P) {
    let sdt = 0; acc += dt0; if (acc >= (slowSeen() ? 0.125 : 0.4)) { sdt = Math.min(0.5, acc); acc = 0; } if (sdt) ticked = true;
    api.idle = slow.cows && slow.sheep && slow.horses && slow.hens && slow.ducks; if (api.idle && !sdt) return; // כולן רחוקות: בין צעד לצעד אין מה לעשות
    if ((voice -= dt0) < 0) { voice = 5 + rnd() * 9; const a = list.length ? list[Math.floor(rnd() * list.length)] : null; if (a && !a.hide && P && !night && (a.u - P.u) ** 2 + (a.v - P.v) ** 2 < 900) sound(a.k, a); }
    const car = P && !P.foot && P.speed > 0.3, sn = P ? Math.sin(P.h) : 0, cs = P ? Math.cos(P.h) : 0;
    for (let i = 0; i < list.length; i++) {
      const a = list[i], K = a.K, dt = slow[K.pen] ? sdt : dt0; if (!dt) continue; a.t -= dt; let sp = 0, raise = false;
      if (a.st === YOKED) { a.ph += dt * K.hz * Math.min(2.4, 0.5 + a.sp * 0.45); a.amp += ((a.sp > 0.2 ? K.st * Math.min(1.5, 0.7 + a.sp * 0.16) : 0) - a.amp) * Math.min(1, dt * 5); a.eat *= 0.9; a.m = 0; a.hx += (-0.08 - a.hx) * Math.min(1, dt * 3); a.hy *= 0.94; continue; }
      if (a.st === INSIDE) { if (!night && a.t < -a.f * 9) { a.hide = false; a.u = RX[1]; a.v = RX[2]; a.h = -Math.PI / 2; a.st = STAND; go(a, a.gu - rnd(), a.gv + rnd() - 0.5, STAND); } continue; }
      const du = P ? a.u - P.u : 99, dv = P ? a.v - P.v : 99, d2 = du * du + dv * dv;
      // רכב: זזים הצידה מהמסלול שלו; ואף פעם לא בתוך הגוף שלו
      if (car && a.st !== HELD && d2 < 200) {
        const al = du * sn + dv * cs, la = du * cs - dv * sn, w = 1.7 + K.R; // al לאורך, la לרוחב
        if (al > -(P.hl + 1) && al < P.hl + 3 + P.speed * 1.6 && Math.abs(la) < w + 0.8) { const s = la >= 0 ? 1 : -1; if (a.st !== ASIDE || a.t < 0.3) { a.st = ASIDE; a.slot = -1; a.t = 1.1; a.tu = a.u + cs * s * 3.5; a.tv = a.v - sn * s * 3.5; } if (Math.abs(al) < P.hl + K.R && Math.abs(la) < w) { const q = Math.min(1, dt * 9) * (w - Math.abs(la)) * s; a.u += cs * q; a.v -= sn * q; } }
      } else if (P && P.foot && a.st !== HELD && d2 < 64) { // יוסף: מרימים ראש ומסתכלים; צמוד מדי — צעד הצידה
        a.see += dt; raise = a.see < 3.5 || Math.sin(a.see * 0.7 + a.f * 9) > 0.1; const r = K.R + 0.42;
        if (d2 < r * r) { const d = Math.sqrt(d2) || 0.01, q = Math.min(1, dt * 7) * (r - d); a.u += (du / d) * q; a.v += (dv / d) * q; if (a.st === REST) a.t = Math.min(a.t, 0.8); else if (a.st !== ASIDE) { a.st = ASIDE; a.slot = -1; a.t = 0.9; a.tu = a.u + (du / d) * 1.6; a.tv = a.v + (dv / d) * 1.6; } }
        else if (K.peck && P.speed > 3.6 && d2 < 7 && a.st !== ASIDE) { const d = Math.sqrt(d2); a.st = ASIDE; a.t = 1.3; a.tu = a.u + (du / d) * 3; a.tv = a.v + (dv / d) * 3; }
      } else a.see = 0;
      if (a.st === HELD) raise = a.held === 'look';
      if (a.t <= 0 && a.st !== HELD) plan(a);
      if (a.st === WALK || a.st === ASIDE) {
        const eu = a.tu - a.u, ev = a.tv - a.v, e = Math.sqrt(eu * eu + ev * ev), fast = a.st === ASIDE ? 2.6 : night ? 1.35 : 1;
        if (e < 0.12 + (a.next === STAND ? 0.14 : 0)) { if (a.st === ASIDE) { a.st = STAND; a.t = 1 + rnd() * 2; } else if (a.next === RACK) { a.st = RACK; a.t = 12 + rnd() * 16; } else { a.st = STAND; a.t = night || a.via || inShed(a) ? 0 : 3 + rnd() * 9; } }
        else { const w = wrap(Math.atan2(eu, ev) - a.h), mt = (a.st === ASIDE ? 5 : 1.9) * dt; a.h += cl(w, -mt, mt); sp = K.v * fast * (a.wet ? 0.8 : 1) * Math.max(0, Math.cos(w)) * Math.min(1, 0.35 + e); const pu = a.u, pv = a.v, mv = Math.min(sp * dt, e); a.u += Math.sin(a.h) * mv; a.v += Math.cos(a.h) * mv; block(a); if ((a.u - pu) ** 2 + (a.v - pv) ** 2 < (mv * 0.3) ** 2 && (a.stuck += dt) > 1.2) { a.stuck = 0; a.st = STAND; a.t = 0.2; a.via = false; } }
      } else if (a.st === RACK && a.th < 8) { const w = wrap(a.th - a.h); a.h += cl(w, -1.6 * dt, 1.6 * dt); }
      // מתרחקים זה מזה
      if (sp > 0) for (let j = 0; j < list.length; j++) { const b = list[j]; if (b === a || b.K.pen !== K.pen || b.hide) continue; const x = a.u - b.u, y = a.v - b.v, r = K.R + b.K.R, q = x * x + y * y; if (q < r * r && q > 1e-5) { const d = Math.sqrt(q), k = (r - d) * Math.min(1, dt * 3); a.u += (x / d) * k - (y / d) * k; a.v += (y / d) * k + (x / d) * k; } }
      if ((sp > 0 && (a.lv += dt) > 0.05) || a.st === ASIDE || a.y === 0) { level(a, Math.min(1, Math.max(dt, a.lv) * 8)); a.lv = 0; } // גובה הקרקע: רק למי שזז, 20 פעמים בשנייה
      if (a.K.pen === 'hens' && night && a.u > RX[1] - 0.05 && Math.abs(a.v - RX[2]) < 0.6) { a.st = INSIDE; a.hide = true; a.t = 0; continue; }
      const q = Math.min(1, dt * 4), dn = a.st === RACK ? K.rk : a.st === HELD ? 0.1 : K.dn, graze = !night && !raise && (a.k !== 'duck' || a.st === RACK) && (a.st === RACK || (a.st === STAND && Math.sin(a.f * 40 + a.t * 0.35) > -0.55)) ? 1 : 0;
      a.amp += ((sp > 0 && !a.wet ? K.st * (a.st === ASIDE ? 1.3 : 1) : 0) - a.amp) * q; a.ph = (a.ph + dt * K.hz * (a.st === ASIDE ? 2 : 1)) % 628.3185;
      a.m += ((a.st === REST || a.wet ? 1 : 0) - a.m) * Math.min(1, dt * (a.k === 'duck' ? 6 : 1.6));
      a.eat += (graze - a.eat) * q * 0.45; a.dn = a.dn == null ? dn : a.dn + (dn - a.dn) * q * 0.5;
      let hy = 0; if (raise) hy = cl(wrap(Math.atan2(-du, -dv) - a.h), -1.1, 1.1); else if (!graze) hy = 0.5 * Math.sin(a.t * 0.5 + a.f * 20);
      a.hy += (hy - a.hy) * q * 0.6; a.hx += ((raise ? -0.16 : night && !K.rest ? 0.35 : 0) - a.hx) * q * 0.6;
    }
  }
  function block(a) { // גדר ומכשולים
    const K = a.K, B = AREA[K.pen], [u0, v0, u1, v1] = B.box, r = K.R; a.u = cl(a.u, u0 + r + 0.15, u1 - r - 0.15); a.v = cl(a.v, v0 + r + 0.15, v1 - r - 0.15);
    if (K.pen === 'hens' && Math.abs(a.v - RX[2]) < 0.45 && a.u > RX[0] - 0.2) return; // הרמפה
    const q = r * 0.75; for (let i = 0; i < B.block.length; i++) { const b = B.block[i]; if (a.u <= b[0] - q || a.u >= b[2] + q || a.v <= b[1] - q || a.v >= b[3] + q) continue; const l = a.u - b[0] + q, R = b[2] + q - a.u, t = a.v - b[1] + q, d = b[3] + q - a.v, m = Math.min(l, R, t, d), s = 0.02, side = a.f > 0.5 ? 1 : -1, sv = Math.abs(a.tv - a.v) < 0.7 ? side : a.tv > a.v ? 1 : -1, su = Math.abs(a.tu - a.u) < 0.7 ? side : a.tu > a.u ? 1 : -1; if (m === l) { a.u -= l; a.v += s * sv; } else if (m === R) { a.u += R; a.v += s * sv; } else if (m === t) { a.v -= t; a.u += s * su; } else { a.v += d; a.u += s * su; } }
  }

  // ---------- ציור ----------
  let lastCap = 0, lastFar = 0; const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  /** cap — כמה קריאות ציור מותר (אחרי מה שהאתר עצמו משתמש); הקטן ביותר על המסך מוותר */
  function draw(t, cam, far, cap) {
    cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm, cam.coordinateSystem, cam.reversedDepth); const e = cam.matrixWorld.elements, cx = e[12], cz = e[14]; spots.n = 0; calls = 0;
    // קודם: מי צריך חישוב חדש (מכלאה קרובה — תמיד; רחוקה — רק כשהתקדמה), כמה קרוב כל מין, ומי בתמונה
    const all = stale || cap !== lastCap || far !== lastFar; stale = false; lastCap = cap; lastFar = far;
    for (let i = 0; i < KIND_IDS.length; i++) { const g = G[KIND_IDS[i]]; g.fresh = all || !slow[KINDS[KIND_IDS[i]].pen] || ticked; if (g.fresh) { g.c = 0; g.near = 1e9; } }
    ticked = false;
    for (let i = 0; i < list.length; i++) { const a = list[i], g = G[a.k]; if (!g.fresh || a.hide) continue; const x = a.wx = F.x + a.u * F.ca + a.v * F.sa, z = a.wz = F.z - a.u * F.sa + a.v * F.ca, dx = x - cx, dz = z - cz, d = a.wd = Math.sqrt(dx * dx + dz * dz); if (d < g.near) g.near = d; g.c++; }
    for (let i = 0; i < PENS_L.length; i++) seen[PENS_L[i]] = false;
    let dense = false, redo = false;
    for (let i = 0; i < KIND_IDS.length; i++) { const k = KIND_IDS[i], g = G[k], on = g.on, was = g.far, vis = fr.intersectsSphere(g.m.boundingSphere); if (vis) seen[KINDS[k].pen] = true; g.on = g.c > 0 && g.near < KINDS[k].far * far && vis; g.far = g.on && !!g.size && g.near > FARD * far * (was ? 0.94 : 1); if (g.on !== on || g.far !== was) { g.fresh = true; if (g.far || was) redo = true; } if (g.far) { dense = true; if (g.fresh) redo = true; } else if (g.on) calls++; }
    if (dense) calls++;
    while (calls > cap) { let w = null, b = 1e9; for (let i = 0; i < KIND_IDS.length; i++) { const g = G[KIND_IDS[i]], s = KINDS[KIND_IDS[i]].R / g.near; if (g.on && !g.far && s < b) { b = s; w = g; } } if (!w) break; w.on = false; calls--; }
    let nf = 0; for (let i = 0; i < KIND_IDS.length; i++) G[KIND_IDS[i]].n = 0;
    for (let i = 0; i < list.length; i++) {
      const a = list[i], g = G[a.k], K = a.K; if (a.hide) continue; const j = g.n++; if (!g.on || !(g.far ? redo : g.fresh)) continue;
      const x = a.wx, z = a.wz, d = a.wd, nib = K.peck ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 4.2 + a.f * 30)) : 0.94 + 0.06 * Math.sin(t * 3 + a.f * 30), at = g.far ? fat : g.at, q = g.far ? nf++ : j;
      if (q >= 28) continue;
      put4(at.iA, q, a.ph, a.amp, a.k === 'horse' || a.k === 'draft' ? 0 : a.m, a.f); put4(at.iB, q, a.eat * (a.dn || 0) * nib + (1 - a.eat) * a.hx, a.hy * (1 - a.eat * 0.8), K.peck ? 0.03 : 0.05, 0);
      // סיבוב סביב הציר האנכי בלבד: המטריצה ישר, בלי קווטרניון
      const w = a.shorn ? 0.83 : 1, bob = a.wet ? Math.sin(t * 1.7 + a.f * 20) * 0.012 : 0, S = g.far ? g.size : ONE, h = a.h + F.a, sn = Math.sin(h), cs = Math.cos(h), sx = a.size * w * S[0], sz = a.size * S[2], r = (g.far ? farMesh : g.m).instanceMatrix.array, o = q * 16;
      r[o] = cs * sx; r[o + 1] = 0; r[o + 2] = -sn * sx; r[o + 3] = 0; r[o + 4] = 0; r[o + 5] = a.size * (a.shorn ? 0.95 : 1) * S[1]; r[o + 6] = 0; r[o + 7] = 0; r[o + 8] = sn * sz; r[o + 9] = 0; r[o + 10] = cs * sz; r[o + 11] = 0; r[o + 12] = x; r[o + 13] = a.y + bob; r[o + 14] = z; r[o + 15] = 1;
      if (g.far) { const c = g.at.iC.array; put4(fat.iC, q, c[j * 4], c[j * 4 + 1], c[j * 4 + 2], c[j * 4 + 3]); }
      if (d < 38 && spots.n < 20 && !a.wet) { const p = spots.n++ * 4; spots.a[p] = x; spots.a[p + 1] = a.y; spots.a[p + 2] = z; spots.a[p + 3] = K.sh * (a.m > 0.5 ? 1.15 : 1); }
    }
    for (let i = 0; i < KIND_IDS.length; i++) { const g = G[KIND_IDS[i]]; g.m.visible = g.on && !g.far; if (!g.m.visible || !g.fresh) continue; const ld = (KINDS[KIND_IDS[i]].R < 0.25 ? 10 : LOWD) * far, lo = g.near > (g.m.geometry === g.lo ? ld * 0.92 : ld); g.m.geometry = lo ? g.lo : g.hi; g.m.count = g.n; g.m.instanceMatrix.needsUpdate = true; g.at.iA.needsUpdate = true; g.at.iB.needsUpdate = true; }
    farMesh.visible = dense; if (redo) { farMesh.count = Math.min(28, nf); if (nf) { farMesh.instanceMatrix.needsUpdate = true; fat.iA.needsUpdate = true; fat.iB.needsUpdate = true; fat.iC.needsUpdate = true; } }
    group.visible = calls > 0;
  }
  const api = {
    idle: false, // כל המכלאות רחוקות או מאחורי הגב
    group, list, byId, relook, add, remove, clear, setShorn, buildKind, step, focus, draw, spots, plan,
    get calls() { return calls; }, get night() { return night; },
    /** ער — קרוב לחווה. מתעורר: כולן ישר למקום של השעה */
    wake(on, isNight) { if (on !== awake || isNight !== night) stale = true; if (on && !awake) { night = isNight; for (const a of list) if (a.st !== YOKED) place(a); } else if (isNight !== night) { night = isNight; for (const a of list) if (a.st !== YOKED && a.st !== HELD) { a.t = a.f * 7; if (a.st === REST) a.st = STAND; if (a.st === RACK) a.slot = -1; } } awake = on; if (!on) { group.visible = false; calls = 0; spots.n = 0; } },
    place, nearest(f, u, v, r) { let b = null, m = r * r; for (const a of list) if (!a.hide && a.st !== YOKED && f(a)) { const q = (a.u - u) ** 2 + (a.v - v) ** 2; if (q < m) { m = q; b = a; } } return b; },
    hold(a, how) { a.st = HELD; a.held = how; a.slot = -1; a.t = 1e9; }, free(a) { if (a.st === HELD) { a.st = STAND; a.t = 1.5 + a.f * 3; } },
    /** מילאו אוכל או מים: כולן באות (לברווזים — אל המקום שליד השחקן) */
    feast(pen, what, u, v) { if (night) return; for (const a of list) if (a.K.pen === pen && a.st !== HELD && a.st !== YOKED && !a.hide) { a.want = pen === 'ducks' ? [u, v] : what; a.st = STAND; a.t = 0.2 + a.f * 2; } },
    /** חיה רתומה: התחום לסינון כולל גם אותה וגם את המכלאה */
    follow(k, x, z) { api.home(k); const s = G[k].m.boundingSphere, dx = x - s.center.x, dz = z - s.center.z, d = Math.hypot(dx, dz) + 4; if (d > s.radius) { const r = (d + s.radius) / 2, q = (r - s.radius) / (d - 4 || 1); s.center.x += dx * q; s.center.z += dz * q; s.radius = r; } },
    geo: (k) => G[k].hi,
    home(k) { const [u0, v0, u1, v1] = AREA[KINDS[k].pen].box, [x, z] = farmW((u0 + u1) / 2, (v0 + v1) / 2), s = G[k].m.boundingSphere; s.center.set(x, 7, z); s.radius = G[k].home; },
    AREA, inShed, pond,
    dispose() { PED_CROWDS.delete(group); for (const k of KIND_IDS) if (G[k]) { G[k].hi.dispose(); G[k].lo.dispose(); G[k].m.dispose(); } farMesh.geometry.dispose(); farMesh.dispose(); group.removeFromParent(); },
  };
  PED_CROWDS.add(group);
  return api;
}
