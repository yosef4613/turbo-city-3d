// הולכי הרגל — הסימולציה. נבנים רק סביב השחקן (רדיוס R), מופיעים ונעלמים מחוץ לטווח הראייה, צפיפות לפי רובע ושעה.
// מהמשחק הקודם (025 updateNPCPedestrians, 074i_city_live, 016 r76SignalWalk, 074e_world_weather):
//  · כמה אנשים בחוץ לפי השעה (clWant): ‎<5:30 2 · ‏5:30–7 18 · ‏7–9:30 44 · ‏9:30–17 40 · ‏17–20 48 · ‏20–22:30 24 · ‏‎>22:30 8 (מתוך 48)
//  · חוצים רק במעבר חצייה: ברמזור — רק כשלזרוע שלהם אדום והירוק המקביל עוד לא נגמר (≥ 2.5 שנ' במקור; כאן ~5 שנ' מרווח),
//    ומי שעלה למעבר לא עוצר וממהר (×1.6). בלי רמזור — רק כשאין רכב קרוב (6 מ' + 0.9 שנ' נסיעה). המתנה > 22 שנ' — מסלול אחר.
//  · חסימה של יותר מ-1.1 שנ' — עוקפים. בגשם 3 מכל 4 עם מטרייה, והשאר ממהרים (×1.45 במקור; כאן ×1.3).
//  · בתחנת אוטובוס: ספסל של 4, השאר עומדים מול הכביש.
// חדש ב-3D: מתחמקים מרכב (קפיצה הצידה), מסתכלים כשצופרים, ואם בכל זאת נפגעים — נופלים וקמים (בלי פגיעה גרפית).
import { VIEW } from '../../shared/view_focus.js';
import * as THREE from 'three';
import { flightView as FV } from '../../shared/flight_view.js';
import { buildPedGraph, sampleLane, hyp, COMMERCIAL } from './graph.js';
import { makePedMeshes, F, STYLE } from './mesh.js';
import { SKY, toLocal } from '../city/skytower/layout.js';
// r3-perf3: עזרים ברמת המודול — בלי סגירות חדשות בכל פריים / מופע
const byD = (a, b) => (a._d < b._d ? -1 : a._d > b._d ? 1 : 0); // (הפרש עשרוני נארז בכל השוואה של המיון)
function w4(at, i, a0, a1, a2, a3) { const arr = at.array, o = i * 4; arr[o] = a0; arr[o + 1] = a1; arr[o + 2] = a2; arr[o + 3] = a3; }
function c4(at, i, v) { const arr = at.array, o = i * 4; arr[o] = v[0]; arr[o + 1] = v[1]; arr[o + 2] = v[2]; arr[o + 3] = v[3]; }

const NONE = Object.freeze([]); // תא ריק ברשת, ו-zebras() כשהמערכת כבויה
const TAU = Math.PI * 2;
const DENS = { downtown: 4.8, oldtown: 4.6, marina: 4.0, island: 2.0, suburbs: 2.0, sports: 1.5, hills: 0.9, port_airport: 0.8, rural: 0.3 };
const CLS_W = { avenue: 1.25, street: 1.0, lane: 0.7 };
const Q = {
  low: { R: 150, max: 76, near: 12, nearD: 26, farD: 150 },
  medium: { R: 190, max: 110, near: 18, nearD: 34, farD: 190 },
  high: { R: 230, max: 150, near: 24, nearD: 42, farD: 230 },
};
const HOURS = [[5.5, 2], [7, 18], [9.5, 44], [17, 40], [20, 48], [22.5, 24], [24, 8]];
export function hourFactor(tod) {
  const h = ((tod % 24) + 24) % 24;
  for (const [end, n] of HOURS) if (h < end) return n / 48;
  return 8 / 48;
}

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v * v * 0.9 + v * 0.1); };

const SKIN = ['#ebc7aa', '#e8c0a0', '#e3b796', '#ddac8a', '#e8c0a0', '#ebc7aa', '#e8c0a0', '#e3b796', '#ddac8a', '#d5a07d', '#ca9270', '#b98060', '#a06a4b', '#855640'];
// חולצות: הלבנה והתכלת שכיחות; השאר — צבעים רגועים של בגדים אמיתיים
const WHITE = ['#f6f5f0', '#f1f0ea', '#e9edf2'];
const SHIRT_M = ['#a9c4de', '#c9d9e8', '#7f9fc0', '#8c9a86', '#5b6b7e', '#dfe3da', '#8c3b3b', '#3f5a4c', '#2f3b52', '#9aa0a6', '#6d5a72', '#c7b26a'];
const SHIRT_K = ['#d8a531', '#b5473c', '#2f66b0', '#3d8a63', '#cf7a35', '#5aa0c8', '#e9e6dc', '#6b4f8f', '#86b04a', '#27405f'];
const PANTS_D = ['#1c1d22', '#202228', '#282b33', '#202839'];                                   // כהים (עם חליפה / חולצה לבנה)
const PANTS_C = ['#2c3a54', '#3f5674', '#56708f', '#8a7a5c', '#a3936f', '#4c5148', '#5d5f64', '#4a3a30', '#2a2d33'];
const SUIT = ['#191a1f', '#1c1d23', '#1c2028', '#202940', '#2a2c31', '#3b3f46', '#3a3029'];
const KNIT = ['#26324a', '#5a2a30', '#3c4a3a', '#6a5a48', '#4a4d54', '#7c6a4e', '#1f3b44', '#2a2a30', '#8a5a3a'];
const SPORT = ['#1f2a3d', '#2b2d33', '#3c5a48', '#7a2f2c', '#2d5c8a', '#4b4f57'];
const HIVIS = ['#e8d21c', '#f07a1a'];
const ACC = ['#1f4e79', '#8f3a30', '#2e6b4a', '#34343e', '#b08a2c', '#5a3a70', '#23262b', '#7a5030'];
const KIPPAH = ['#101114', '#101114', '#101114', '#1c2740', '#ece9e0', '#3a2f28', '#27453a'];
const BLACK_K = ['#0f1013', '#121317'];

// מראה: גבר / בחור / ילד / מבוגר — טיפוס לבוש, גוף (רוחב, כרס, ראש, כפיפות, רגליים), צבעים ואביזרים.
// kindIn — לבדיקות: סוג קבוע. הכול נשמר ב-L.at (מערכים מוכנים למופע) — הסימולציה והגלריה כותבות משם.
export function makeLook(seed, commercial, kindIn) {
  const r = rng(seed * 2654435761);
  for (let i = 0; i < 3; i++) r();
  const u = r();
  const kind = kindIn || (u < 0.58 ? 'man' : u < 0.75 ? 'teen' : u < 0.91 ? 'kid' : 'old');
  const L = { kind, flags: 0, style: 0, pat: 0, broad: 1, belly: 0, head: 1, stoop: 0, leg: 1 };
  // (הרוחב — broad, במורף בשיידר ולא בקנה המידה)
  if (kind === 'man') { L.h = 1.66 + r() * 0.22; L.v = 1.25 + r() * 0.3; }
  else if (kind === 'teen') { L.h = 1.54 + r() * 0.22; L.v = 1.35 + r() * 0.3; }
  else if (kind === 'kid') { L.h = 1.08 + r() * 0.34; L.v = 1.2 + r() * 0.3; }
  else { L.h = 1.60 + r() * 0.16; L.v = 0.85 + r() * 0.25; }
  const adult = kind === 'man' || kind === 'old';
  // גוף
  if (kind === 'man') { const b = r(); if (b < 0.28) L.broad = 0.88 + r() * 0.06; else if (b < 0.68) L.broad = 0.96 + r() * 0.08; else { L.broad = 1.05 + r() * 0.10; if (r() < 0.6) L.belly = 0.03 + r() * 0.055; } L.head = 0.97 + r() * 0.06; L.leg = 0.96 + r() * 0.07; }
  else if (kind === 'teen') { L.broad = 0.82 + r() * 0.14; L.head = 1.02 + r() * 0.05; L.leg = 0.97 + r() * 0.07; }
  else if (kind === 'kid') { const t = (L.h - 1.08) / 0.34; L.broad = 1.02 - t * 0.12 + r() * 0.06; L.head = 1.42 - t * 0.2; L.leg = 0.82 + t * 0.08; }
  else { L.broad = 0.92 + r() * 0.2; if (r() < 0.45) L.belly = 0.03 + r() * 0.05; L.head = 1.0; L.leg = 0.95; L.stoop = 0.06 + r() * 0.24; }
  // עור ושיער
  L.skin = hex(pick(r, SKIN)); L.skin[1] *= 0.93; L.skin[2] *= 0.80; // גוון חם (שלא ייראו חיוורים בשמש)
  { const q = r(); L.hair = kind === 'old' ? 0.55 + r() * 0.42 : kind === 'man' && q < 0.18 ? 0.22 + r() * 0.35 : q < 0.55 ? r() * 0.05 : q < 0.9 ? 1 + r() * 0.35 : 1.4 + r() * 0.25; }
  if ((kind === 'old' && r() < 0.4) || (kind === 'man' && r() < 0.12)) L.style |= 4; // קרחת
  L.shirt = hex(pick(r, WHITE)); L.pants = hex(pick(r, PANTS_D)); L.coat = hex(pick(r, SUIT)); L.acc = hex(pick(r, ACC));
  const casual = () => {
    L.pants = hex(pick(r, PANTS_C)); L.shirt = hex(pick(r, r() < 0.25 ? WHITE : SHIRT_M));
    const q = r(); L.pat = q < 0.5 ? 0 : q < 0.7 ? 1 : 2; L.coat = L.pat === 1 ? hex(pick(r, SHIRT_M)) : hex(pick(r, r() < 0.5 ? WHITE : KNIT));
    if (r() < 0.5) L.flags |= F.TUCK;
  };
  let hat = 0; // הסתברות למגבעת; השאר — כיפה/קסקט/מצחייה לפי הטיפוס
  let kip = 0.6, frum = false;
  const t = r();
  if (adult) {
    const old = kind === 'old';
    if (t < 0.22) { L.flags |= F.JACKET; hat = 0.72; frum = true; if (r() < 0.45) L.style |= STYLE.TIE; }                       // חליפה
    else if (t < (old ? 0.40 : 0.33)) { L.flags |= F.COAT; hat = 0.85; frum = true; L.coat = hex(pick(r, SUIT.slice(0, 4))); }  // פראק / מעיל ארוך
    else if (t < (old ? 0.48 : 0.50)) { L.flags |= F.TUCK; hat = 0.12; frum = true; kip = 1; }                                  // חולצה לבנה ומכנסיים שחורים
    else if (t < (old ? 0.78 : 0.62)) { const v = r() < 0.5; if (v) { frum = r() < 0.5; } else casual(); L.flags &= ~F.TUCK; L.pat = 0; L.flags |= v ? F.VEST : F.SWEATER; L.coat = hex(pick(r, KNIT)); }
    else if (t < (old ? 0.80 : 0.72)) { casual(); L.pat = 0; L.flags &= ~F.TUCK; L.flags |= F.SWEATER; L.style |= r() < 0.5 ? STYLE.SPORT : STYLE.TIE; L.coat = hex(pick(r, SPORT)); kip = 0.35; }
    else if (t < (old ? 0.80 : 0.78)) { casual(); L.pat = 0; L.flags &= ~F.TUCK; L.flags |= F.VEST; L.style |= STYLE.HIVIS; L.coat = hex(pick(r, HIVIS)); kip = 0.2; }
    else casual();
    if (L.flags & (F.JACKET | F.COAT) && r() < 0.14) { L.pants = hex(pick(r, PANTS_C)); L.coat = hex(pick(r, SUIT.slice(3))); hat = 0.05; L.style &= ~3; }
  } else if (kind === 'teen') {
    if (t < 0.36) { L.flags |= F.TUCK; frum = true; kip = 1; hat = 0.2; }
    else if (t < 0.5) { L.flags |= F.JACKET; frum = true; kip = 1; hat = 0.55; }
    else if (t < 0.74) { casual(); L.pat = 0; L.flags &= ~F.TUCK; L.flags |= F.SWEATER; L.style |= r() < 0.6 ? STYLE.SPORT : STYLE.TIE; L.coat = hex(pick(r, r() < 0.5 ? SPORT : SHIRT_K)); }
    else { casual(); L.flags &= ~F.TUCK; }
  } else {
    kip = 0.8;
    if (t < 0.25) { L.flags |= F.TUCK; frum = true; kip = 1; }
    else if (t < 0.42) { L.flags |= F.VEST; frum = true; kip = 1; L.coat = hex(pick(r, KNIT)); }
    else if (t < 0.6) { casual(); L.pat = 0; L.flags &= ~F.TUCK; L.flags |= F.SWEATER; L.style |= r() < 0.5 ? STYLE.SPORT : STYLE.TIE; L.coat = hex(pick(r, SHIRT_K)); }
    else { casual(); L.flags &= ~F.TUCK; L.shirt = hex(pick(r, SHIRT_K)); L.pat = 3 + (r() < 0.4 ? 1 : 0); L.coat = hex(pick(r, r() < 0.5 ? WHITE : SHIRT_K)); if (r() < 0.3) L.pat = 0; }
  }
  // כיסוי ראש
  const big = r() < (frum ? 0.75 : 0.25);
  const hiv = (L.style & 3) === STYLE.HIVIS && (L.flags & F.VEST);
  if (r() < hat) L.flags |= F.HAT;
  else if (hiv && r() < 0.6) { L.flags |= F.CAP; L.acc = hex(pick(r, ACC)); }
  else if (kind === 'old' && r() < 0.3) { L.flags |= F.FLATCAP; L.acc = hex(pick(r, KNIT)); }
  else if (r() < kip) { L.flags |= F.KIPPAH; L.acc = hex(pick(r, frum ? BLACK_K : KIPPAH)); if (big) L.flags |= F.LONG; }
  else { const q = r(); if (q < 0.45) { L.flags |= F.CAP; } else if (q < 0.62) L.flags |= F.BEANIE; else if (q < 0.7 && adult) { L.flags |= F.FLATCAP; L.acc = hex(pick(r, KNIT)); } }
  if (kind === 'kid') L.flags &= ~F.LONG;
  if (L.flags & HEADS) L.style &= 3; // קרחת — רק בלי כיסוי ראש
  // זקן, פאות, משקפיים, ציצית
  const covered = L.flags & (F.HAT | F.KIPPAH);
  if ((adult && r() < (kind === 'old' ? 0.7 : frum ? 0.72 : 0.36)) || (kind === 'teen' && r() < 0.1)) {
    L.flags |= F.BEARD;
    if (!(L.flags & F.KIPPAH)) { if (adult && r() < (frum || kind === 'old' ? 0.55 : 0.2)) L.flags |= F.LONG; }
  }
  if (frum && covered && r() < (kind === 'kid' ? 0.55 : 0.3)) L.flags |= F.PEOT;
  if (r() < (kind === 'old' ? 0.6 : kind === 'kid' ? 0.12 : 0.3)) L.flags |= F.GLASSES;
  if (covered && !(L.flags & F.COAT) && r() < (frum ? 0.5 : 0.18)) L.flags |= F.TZITZIT;
  // חפצים: ביד שמאל (מקל / טלפון / ספר), ביד ימין (תיק / שקית), על הגב (תרמיל)
  const hv = r();
  if (kind === 'old' && hv < 0.42) L.flags |= F.CANE;
  else if (kind !== 'kid' && hv < 0.15) L.flags |= F.PHONE;
  else if (frum && kind !== 'kid' && hv < 0.33) L.flags |= F.BOOK;
  if (!adult && r() < 0.4) L.flags |= F.PACK;
  else if (kind === 'man' && !(L.flags & (F.COAT | F.JACKET)) && r() < 0.14) L.flags |= F.PACK;
  if (adult && !hiv && r() < 0.26) L.flags |= r() < (commercial ? 0.7 : 0.4) ? F.SHOPBAG : F.BAG;
  if (adult && commercial && r() < 0.06) { L.flags |= F.CART; L.flags &= ~(F.BAG | F.SHOPBAG | F.PHONE | F.BOOK | F.CANE); L.v *= 0.85; }
  if (L.flags & F.CANE) L.v *= 0.85;
  L.umb = r() < 0.75; // בגשם — מטרייה (3 מכל 4)
  L.k = 0.25 + r() * 0.35; // ההיסט מהאמצע לכיוון "ימין" (שמירת ימין)
  // גובה האגן ביחידות הדמות (לישיבה על ספסל): אותו חישוב כמו comp בשיידר
  L.hip = (0.9 * 1.765) / (0.815 * L.leg + 0.085 + 0.6 + 0.265 * L.head);
  L.at = {
    iShirt: [...L.shirt, L.pat], iPants: [...L.pants, L.leg], iSkin: [...L.skin, L.hair], iAcc: [...L.acc, L.flags],
    iCoat: [...L.coat, L.style], iBody: [L.broad, L.belly, L.head, L.stoop],
  };
  return L;
}
const LOOK_ATTRS = ['iShirt', 'iPants', 'iSkin', 'iAcc', 'iCoat', 'iBody'];
// מקור אמת אחד לתכונות המופע (הגלריה כותבת דרכו; הסימולציה מעתיקה מאותם מערכים, בלי הקצאות)
export function pedAttrs(L, w) { L.at.iAcc[3] = L.flags; for (let i = 0; i < LOOK_ATTRS.length; i++) w(LOOK_ATTRS[i], L.at[LOOK_ATTRS[i]]); }
// כמה שני מראות דומים (0 = שונים לגמרי): כיסוי ראש, סוג הבגד, צבע הגו, הסוג
const HEADS = F.HAT | F.CAP | F.KIPPAH | F.BEANIE | F.FLATCAP, TOPS = F.JACKET | F.COAT | F.SWEATER | F.VEST | F.TUCK;
function alike(a, b) {
  let s = 0;
  if ((a.flags & HEADS) === (b.flags & HEADS)) s += 1;
  if ((a.flags & TOPS) === (b.flags & TOPS)) s += 1.5;
  if (a.kind === b.kind) s += 0.5;
  if ((a.flags & F.BEARD) === (b.flags & F.BEARD)) s += 0.5;
  const A = a.flags & TOPS & ~F.TUCK ? a.coat : a.shirt, B = b.flags & TOPS & ~F.TUCK ? b.coat : b.shirt;
  if (Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]) < 0.22) s += 1.5;
  return s;
}

const ST = { WALK: 0, LINK: 1, WAIT: 2, SIT: 3, STOP: 4, IDLE: 5, DODGE: 6, FALL: 7, LOOK: 8, INSIDE: 9, PLAZA: 10 };
const ST_NAME = ['walk', 'link', 'wait', 'sit', 'stop', 'idle', 'dodge', 'fall', 'look', 'inside', 'plaza'];

export function createPedSim(ctx) {
  // (מכונה 61) הסימולציה בזרם אקראי עם זרע (כמו כל המערכות — core/rng.js), כי התנועה מגיבה להולכי הרגל
  const rnd = ctx.rng('peds').next;
  let graph = null, pn = null;
  let meshes = null;
  let walkers0 = NONE; // setWalkers: מי שמישהו אחר מזיז — הבעלים של הכלבים (systems/animals), אנשי הרחוב (systems/life). אותם אובייקטים, מתעדכנים שם
  const walkSets = new Map(); // לפי מפתח
  let blocks = NONE; // setBlocks: מקום תפוס על המדרכה (אירוע ברחוב) — עוקפים אותו
  const crowds = new Map(); // setCrowd: קבוצות של מערכות אחרות (הכבאים והצופים של traffic/fire.js) — אותם אובייקטים, מתעדכנים שם
  let guests = []; // setGuests: [{x, y, z, yaw, look (makeLook), ph, amp}]
  let group = null;
  const agents = [];
  let nextId = 1;
  let tick = 0, simT = 0;
  let qual = 'low', qCfg = Q.low;
  let density = 1;
  let enabled = true, hole = null; // hole — עיגול שבו לא מציירים הולכי רגל (צילום הרחוב מהדלת, shared/see_through.js)
  let viewAt = null;
  let noCull = false; // בדיקות עם מצלמה מוחלפת (render.setCameraOverride חל אחרי הפריים שלנו): בלי סינון לפי חרוט הראייה
  const poiPts = []; // נקודות משימה ודלתות — לא עומדים לידן
  const stops = [];  // תחנות אוטובוס
  const plazas = []; // רחבות
  const stat = { spawned: 0, despawned: 0, dodges: 0, falls: 0, looks: 0, crossed: 0, crossStarts: 0, redCross: 0, sat: 0, shops: 0, uturns: 0, maxMs: 0, ms: 0, frameMs: 0 };
  const candidates = []; // נתיבים בטווח
  let candW = 0, candN = 0; // candN — לספירה, candW — לבחירת המקום (הקרובים שוקלים יותר)
  const vlist = [];
  const vis = [];
  const vnear = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _pp = { x: 0, y: 0, z: 0 };
  const _ci = { x: 0.5, y: 0.5, z: 0.5, dx: 0.5, dz: 0.5, dy: 0.5, fov: 60.5, asp: 1.6, h: 0.5, lim: 0.5 };
  const _tn = { want: 0.5, k: 0.5 }; // הסיבוב המבוקש (turn)
  const _ls = { x: 0.5, y: 0.5, z: 0.5, tx: 0.5, tz: 0.5, nx: 0.5, nz: 0.5, k: 0.5, i: 0 };
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };

  function init() {
    const C = api('city');
    pn = C && C.pedNet ? C.pedNet() : null;
    if (!pn) return false;
    const t0 = performance.now();
    graph = buildPedGraph(pn);
    // תחנות אוטובוס: הצמדה לנתיב הקרוב
    const world = api('world') && api('world').data();
    for (const loop of (world && world.bus && world.bus.loops) || []) {
      for (const s of loop.stops || []) {
        const hit = graph.nearestLane(s.x, s.z, 9);
        if (!hit) continue;
        stops.push({ id: s.id, x: s.x, z: s.z, lane: hit.l, s: hit.s, n: 0 });
      }
    }
    for (const p of (world && world.poi) || []) if (Number.isFinite(p.x) && Number.isFinite(p.z)) poiPts.push([p.x, p.z]);
    // רחבות (כיכר העיר, השוק, התצפית): מטיילים בהן — בין נקודות אקראיות בתוך הרחבה, לא על כביש ולא בתוך בניין
    for (const ar of (world && world.areas) || []) {
      if (ar.kind !== 'plaza' || !ar.poly || ar.poly.length < 3) continue;
      let A = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < ar.poly.length; i++) { const a = ar.poly[i], b = ar.poly[(i + 1) % ar.poly.length]; A += a[0] * b[1] - b[0] * a[1]; minX = Math.min(minX, a[0]); maxX = Math.max(maxX, a[0]); minZ = Math.min(minZ, a[1]); maxZ = Math.max(maxZ, a[1]); }
      plazas.push({ id: ar.id, poly: ar.poly, area: Math.abs(A) / 2, minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, n: 0 });
    }
    graph.stats.plazas = plazas.length;
    graph.stats.ms = Math.round(performance.now() - t0);
    graph.stats.stops = stops.length;
    meshes = makePedMeshes(Q.high.near, Q.high.max + 64);
    group = new THREE.Group();
    group.name = 'peds';
    group.add(meshes.near, meshes.far);
    api('render').add(group);
    return true;
  }

  // ---------- עזר ----------
  let missionPts = [];
  let slide = null; // מפולת הסלעים (פרק 3): הולכי רגל לא נולדים בה ולא חוצים אותה — מסתובבים לפניה
  const inSlide = (x, z, m = 0) => !!slide && (slide.x - x) ** 2 + (slide.z - z) ** 2 < (slide.r + m) ** 2;
  function refreshAvoid() {
    const out = [];
    try { const ui = api('ui'); const ms = ui && ui.markers ? ui.markers() : null; if (Array.isArray(ms)) for (const m of ms) if (m && Number.isFinite(m.x) && Number.isFinite(m.z)) out.push([m.x, m.z]); } catch { /* מתעלמים */ }
    try { const n = api('npc'); const l = n && n.list ? n.list() : null; if (Array.isArray(l)) for (const m of l) { const p = m && (m.pos || m); if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) out.push([p.x, p.z]); } } catch { /* מתעלמים */ }
    missionPts = out;
    try { const c = api('city'), k = c && c.rockslide ? c.rockslide() : null; slide = k && k.on && k.at ? k.at : null; } catch { slide = null; }
  }
  function nearAvoid(x, z, r = 8) {
    if (inSlide(x, z, 2)) return true;
    const r2 = r * r;
    for (const p of missionPts) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r2) return true;
    for (const p of poiPts) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r2) return true;
    return false;
  }
  function playerPos() {
    if (VIEW.on) { _pp.x = VIEW.x; _pp.z = VIEW.z; _pp.y = 0; _pp.heading = VIEW.h; _pp.speed = 0; return _pp; } // סרט הפתיחה
    const P = api('player');
    if (P && P.positionInto && P.positionInto(_pp)) return _pp;
    const p = P && P.position ? P.position() : null;
    return p || { x: 0, z: 0 };
  }
  function camInfo() {
    const cam = api('render').camera();
    if (!cam) return null;
    cam.updateMatrixWorld();
    cam.getWorldDirection(_p);
    // אותו אובייקט בכל פריים (לא נשמר אצל הקורא)
    const at = viewAt || cam.position, c = _ci;
    c.x = at.x; c.y = cam.position.y; c.z = at.z; c.dx = _p.x; c.dz = _p.z; c.dy = _p.y; c.fov = cam.fov || 60; c.asp = cam.aspect || 1.6;
    return c;
  }
  // "בתמונה": בתוך חרוט הראייה (עם שוליים) ולא רחוק מדי
  function inView(ci, x, z, margin = 0.25) {
    viewLim(ci, margin);
    const dx = x - ci.x, dz = z - ci.z, d = hyp(dx, dz);
    if (d < 4) return true;
    return (dx * ci.dx + dz * ci.dz) / (d * ci.h) > ci.lim;
  }
  // מה שתלוי רק במצלמה (ולא בהולך הרגל): אורך הכיוון האופקי וקוסינוס חצי הזווית — פעם אחת לפריים
  function viewLim(ci, margin) {
    ci.h = hyp(ci.dx, ci.dz) || 1;
    ci.lim = Math.cos(Math.min(Math.PI, Math.atan(Math.tan((ci.fov * Math.PI) / 360) * ci.asp) + margin));
  }

  // ---------- הופעה ----------
  let laneWt = null; // משקל הנתיב (רובע × סוג רחוב) — פעם אחת לכל נתיב
  function laneWeights() {
    laneWt = new Float64Array(graph.lanes.length);
    for (const l of graph.lanes) laneWt[l.id] = (DENS[l.dist] ?? 0.5) * (CLS_W[l.cls] ?? 1);
  }
  // (כל שנייה: הרשומות, הרשימה והסימון "כבר נבדק" נשמרים בין הקריאות)
  const candPool = [];
  let seenAt = null, seenNo = 0;
  function refreshCandidates(px, pz, R) {
    if (!seenAt) { seenAt = new Int32Array(graph.lanes.length); laneWeights(); }
    seenNo++;
    let cw = 0, cn = 0, n = 0;
    const C = graph.CELL, R2 = R * R;
    for (let gx = Math.floor((px - R) / C); gx <= Math.floor((px + R) / C); gx++)
      for (let gz = Math.floor((pz - R) / C); gz <= Math.floor((pz + R) / C); gz++) {
        const cell = graph.grid.get(gx * 100003 + gz) || NONE;
        for (let ci = 0; ci < cell.length; ci++) {
          const l = cell[ci];
          if (seenAt[l.id] === seenNo) continue;
          seenAt[l.id] = seenNo;
          // החלק של הנתיב בתוך המעגל (בערך): לפי הנקודות
          const X = l.x, Z = l.z, S = l.s;
          let inside = 0, close = 0;
          for (let i = 0; i + 1 < X.length; i++) {
            const mx = (X[i] + X[i + 1]) / 2, mz = (Z[i] + Z[i + 1]) / 2;
            const d2 = (mx - px) ** 2 + (mz - pz) ** 2;
            if (d2 < R2) { const sl = S[i + 1] - S[i]; inside += sl; if (d2 < 9000) close += sl; }
          }
          if (inside < 3) continue;
          const w0 = inside * laneWt[l.id], w = w0 * (1 + 2.2 * (close / inside)); // מי שמופיע — בעיקר ברחובות הקרובים (עד ~95 מ'), שם רואים אותו
          const c = candPool[n] || (candPool[n] = { l: null, w: 0.5, inside: 0.5 });
          c.l = l; c.w = w; c.inside = inside;
          candidates[n++] = c;
          cw += w; cn += w0;
        }
      }
    candidates.length = n;
    candW = cw; candN = cn;
  }
  function targetCount() {
    const q = qCfg;
    const tod = ctx.clock ? ctx.clock.tod : 12;
    return Math.min(q.max, Math.round((candN / 100) * hourFactor(tod) * density));
  }

  // מראה חדש שלא דומה לשכנים (עד 16 מ'): עד 5 ניסיונות, רק ברגע היצירה
  function pickLook(seed, commercial, x, z) {
    let best = null, bestS = Infinity;
    for (let k = 0; k < 5; k++) {
      const L = makeLook(seed + k * 15485863, commercial);
      let s = 0;
      for (const a of agents) { const d2 = (a.x - x) ** 2 + (a.z - z) ** 2; if (d2 < 256) s = Math.max(s, alike(L, a.look) * (d2 < 64 ? 1 : 0.8)); }
      if (s < bestS) { best = L; bestS = s; }
      if (s < 2.6) break;
    }
    return best;
  }
  let pedNo = 0;
  function newAgent(look, x, y, z) {
    // סבב 4 (הקצאות): כל השדות מראש ובאותו סדר — צורה אחת לכולם ב-V8 (שדות שנוספו בדרך, בסדר שונה לכל אחד, הפילו את הקוד
    // הממוטב של stepAgent כ-18 פעמים בדקה), והשדות המספריים מתחילים כעשרוניים (0.5) ורק אז מקבלים את הערך
    const a = { id: nextId++, look, x: 0.5, y: 0.5, z: 0.5, yaw: 0.5, st: ST.WALK, lane: null, s: 0.5, dir: 1, off: 0.5, v: 0.5, vCur: 0.5, ph: 0.5, amp: 0.5,
      pose: 0, pitch: 0.5, headYaw: 0.5, path: null, pathL: null, pi: 0, pt: 0.5, link: null, t: 0.5, tEnd: 0.5, bench: null, lookAt: null, wait: 0.5, hop: 0.5, cooldown: 0.5,
      lookYaw: NaN, offT: NaN, _d: 0.5, _sy: 0.5, _st: 0.5, _sT: NaN, gone: false, stop: null, onRoad: false, crossing: false, crossGo: false, door: null, seat: null, plaza: null, tgt: null, resume: null, snap: false, snapT: 0.5,
      d0: null, d1: null, fv: null, threat: null, _k: 0, _kst: 0, _n: pedNo++ % 6, _p: new Float64Array(10) };
    a.snapT = 0; a.x = x; a.y = y; a.z = z; a.yaw = 0; a.s = 0; a.off = 0; a.v = look.v; a.vCur = look.v; a.ph = rnd() * TAU; a.amp = 0;
    a.pitch = 0; a.headYaw = 0; a.pt = 0; a.t = 0; a.tEnd = 0; a.wait = 0; a.hop = 0; a.cooldown = 0; a._d = 0; a._sy = 0; a._st = 0;
    agents.push(a);
    stat.spawned++;
    return a;
  }
  function placeOnLane(a, l, s, dir) {
    a.lane = l; a.s = s; a.dir = dir; a.st = ST.WALK;
    a.off = dir * Math.min(a.look.k, l.w * 0.5 - 0.35);
    const p = sampleLane(l, s, _ls);
    a.x = p.x + p.nx * a.off; a.z = p.z + p.nz * a.off; a.y = p.y + p.k * a.off;
    a.yaw = Math.atan2(p.tx * dir, p.tz * dir);
  }
  function spawnOne(px, pz, R, ci, initial) {
    if (!candidates.length || candW <= 0) return false;
    for (let tries = 0; tries < 6; tries++) {
      let u = rnd() * candW, c = candidates[0];
      for (const k of candidates) { u -= k.w; if (u <= 0) { c = k; break; } }
      const l = c.l;
      const s = 1 + rnd() * (l.len - 2);
      const p = sampleLane(l, s, _ls);
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d > R) continue;
      // לא מול העיניים (חוץ מהמילוי הראשון): רחוק מ-60 מ' מהמצלמה או מחוץ לתמונה
      if (!initial && ci && Math.hypot(p.x - ci.x, p.z - ci.z) < 70 && inView(ci, p.x, p.z, 0.15)) continue;
      if (nearAvoid(p.x, p.z, 6)) continue;
      const look = pickLook(nextId * 7919 + Math.floor(simT * 13), !!COMMERCIAL[l.dist], p.x, p.z);
      const a = newAgent(look, p.x, p.y, p.z);
      placeOnLane(a, l, s, rnd() < 0.5 ? 1 : -1);
      // יוצא מחנות (באזור מסחרי, ליד דלת)
      if (!initial && l.doors.length && rnd() < 0.3) {
        const dr = l.doors[Math.floor(rnd() * l.doors.length)];
        if (!nearAvoid(dr.x, dr.z, 8) && !(ci && Math.hypot(dr.x - ci.x, dr.z - ci.z) < 12)) {
          a.s = dr.s;
          const q2 = sampleLane(l, dr.s, _ls);
          const ex = q2.x + q2.nx * a.off, ez = q2.z + q2.nz * a.off;
          setPath(a, [[dr.x + dr.ox * 1.1, dr.z + dr.oz * 1.1, dr.y], [dr.x, dr.z, dr.y], [ex, ez, q2.y]], ST.LINK, { kind: 'door-out', to: l, s: dr.s });
        }
      }
      return true;
    }
    return false;
  }
  function spawnStopWaiters(px, pz, R, ci, initial) {
    const tod = ctx.clock ? ctx.clock.tod : 12;
    const hf = hourFactor(tod);
    for (const st of stops) {
      const d = Math.hypot(st.x - px, st.z - pz);
      if (d > R * 0.9) continue;
      const want = Math.round((1 + (st.id.length * 7 + Math.round(st.x)) % 4) * Math.min(1, hf * 1.4) * density);
      if (st.n >= want) continue;
      if (!initial && ci && Math.hypot(st.x - ci.x, st.z - ci.z) < 70 && inView(ci, st.x, st.z, 0.15)) continue;
      if (nearAvoid(st.x, st.z, 6)) continue;
      const l = st.lane;
      const k = st.n;
      const s = Math.max(1, Math.min(l.len - 1, st.s + (k % 2 ? 1 : -1) * (0.8 + k * 0.7)));
      const p = sampleLane(l, s, _ls);
      const look = pickLook(nextId * 104729 + 17, false, p.x, p.z);
      if (look.flags & F.CART) look.flags &= ~F.CART;
      const a = newAgent(look, p.x, p.y, p.z);
      a.lane = l; a.s = s; a.dir = 1; a.st = ST.STOP; a.stop = st; st.n++;
      // עומדים בחלק החיצוני של המדרכה ופונים אל הכביש
      const o = l.side * (l.w * 0.5 - 0.45);
      a.x = p.x + p.nx * o; a.z = p.z + p.nz * o;
      a.yaw = Math.atan2(-p.nx * l.side, -p.nz * l.side) + (rnd() - 0.5) * 0.6;
      a.t = 0; a.tEnd = 4 + rnd() * 8;
      return true;
    }
    return false;
  }
  function inPoly(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
    }
    return inside;
  }
  const plazaY = (x, z) => pn.H(x, z) + 0.13; // גובה המשטח של הרחבה (areas.js: plaza lift 0.13)
  const inLake = (x, z) => { if (Math.abs(x - SKY.C[0]) > 90 || Math.abs(z - SKY.C[1]) > 90) return false; const [v, q] = toLocal(x, z), L = SKY.lake; return Math.abs(v) < L.v + 1.2 && q > L.s0 - 1.2 && q < L.s1 + 1.2; }; // אגם המזרקות: הרחבה מקיפה אותו, ובלי זה הלכו על המים
  function plazaFree(x, z) { return !inLake(x, z) && !onRoadAt(x, z, pn.H(x, z) + 0.1) && !(pn.buildingAt && pn.buildingAt(x, z)) && !(pn.furnitureAt && pn.furnitureAt(x, z)) && !nearAvoid(x, z, 3); }
  function plazaPoint(P) {
    for (let k = 0; k < 12; k++) {
      const x = P.minX + rnd() * (P.maxX - P.minX), z = P.minZ + rnd() * (P.maxZ - P.minZ);
      if (inPoly(x, z, P.poly) && plazaFree(x, z)) return [x, z];
    }
    return null;
  }
  function plazaSegClear(P, ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), k = Math.max(2, Math.ceil(L / 1.5));
    for (let i = 1; i < k; i++) { const t = i / k, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (!inPoly(x, z, P.poly) || !plazaFree(x, z)) return false; }
    return true;
  }
  function plazaNext(a) {
    const P = a.plaza;
    for (let k = 0; k < 6; k++) {
      const q = plazaPoint(P);
      if (q && Math.hypot(q[0] - a.x, q[1] - a.z) > 4 && plazaSegClear(P, a.x, a.z, q[0], q[1])) { a.tgt = q; return; }
    }
    a.tgt = null; a.t = 0; a.tEnd = 3 + rnd() * 4; // אין לאן — עומד ומסתכל
  }
  function spawnPlaza(px, pz, R, ci, initial) {
    const tod = ctx.clock ? ctx.clock.tod : 12;
    for (const P of plazas) {
      if (Math.hypot(P.cx - px, P.cz - pz) > R) continue;
      const want = Math.min(14, Math.round((P.area / 200) * hourFactor(tod) * density));
      if (P.n >= want) continue;
      const q = plazaPoint(P);
      if (!q) continue;
      if (!initial && ci && Math.hypot(q[0] - ci.x, q[1] - ci.z) < 70 && inView(ci, q[0], q[1], 0.15)) continue;
      const look = pickLook(nextId * 6151 + 3, true, q[0], q[1]);
      const a = newAgent(look, q[0], plazaY(q[0], q[1]), q[1]);
      a.st = ST.PLAZA; a.plaza = P; P.n++;
      a.yaw = rnd() * TAU;
      plazaNext(a);
      return true;
    }
    return false;
  }
  function removeAgent(i) {
    const a = agents[i];
    if (a.stop) a.stop.n = Math.max(0, a.stop.n - 1);
    if (a.plaza) a.plaza.n = Math.max(0, a.plaza.n - 1);
    if (a.bench) a.bench.busy = Math.max(0, a.bench.busy - 1);
    if (a.link && a.link.X) a.link.X.users = Math.max(0, a.link.X.users - 1);
    agents[i] = agents[agents.length - 1];
    agents.pop();
    stat.despawned++;
  }

  // ---------- נתיבים ----------
  function setPath(a, pts, st, link) {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    a.path = pts; a.pathL = L; a.pi = 0; a.pt = 0; a.st = st; a.link = link || null;
  }
  // סוף נתיב: בוחרים להמשיך — פינה / מעבר חצייה / פרסה
  function chooseAtEnd(a) {
    const l = a.lane;
    const end = a.dir > 0 ? 1 : 0;
    const opts = l.links[end];
    let ch = null;
    if (opts.length) {
      let tot = 0;
      const w = opts.map((o) => { const v = o.kind === 'cross' ? 0.9 : 1; tot += v; return v; });
      tot += 0.04;
      let u = rnd() * tot;
      for (let i = 0; i < opts.length; i++) { u -= w[i]; if (u <= 0) { ch = opts[i]; break; } }
    }
    if (!ch) { // פרסה
      a.dir = -a.dir; a.off = a.dir * Math.min(a.look.k, l.w * 0.5 - 0.35); stat.uturns++;
      return;
    }
    const pts = ch.path.map((p) => [p[0], p[1], p[2]]);
    // ההיסט לצד ימין גם בפינה (רק בקצוות)
    setPath(a, pts, ST.LINK, ch);
    if (ch.X) ch.X.users++;
  }
  function enterLane(a, l, end) {
    const dir = end === 0 ? 1 : -1;
    placeOnLane(a, l, end === 0 ? 0.01 : l.len - 0.01, dir);
  }

  // ---------- מעבר חצייה: מותר לרדת לכביש? ----------
  function pollCrossings(px, pz, R) {
    const T = api('traffic');
    for (const X of graph.crossings) {
      if (!X.sig) continue;
      if (Math.abs(X.x - px) > R + 20 || Math.abs(X.z - pz) > R + 20) continue;
      const s = T && T.signal ? T.signal(X.nid, X.heading) : 'red';
      if (s !== X.last) {
        if (s === 'red') X.redSince = simT;
        else if (X.last === 'red' && X.redSince >= 0) X.redLen = Math.max(6, simT - X.redSince);
        X.last = s;
      }
    }
  }
  function crossOk(X, a) {
    if (X.sig) {
      if (X.last !== 'red') return false;
      // לא ראינו מתי התחיל האדום — מחכים לסבב הבא (בטוח)
      if (X.redSince == null || X.redSince < 0) return false;
      const e = simT - X.redSince;
      // משך האדום: נלמד מהסבב הקודם; עד אז — הערכה זהירה (12 שנ')
      const len = X.redLen || 12;
      const need = (hyp(X.cA[0] - X.cB[0], X.cA[1] - X.cB[1]) + 1) / (Math.max(0.8, a ? a.vCur : 1.2) * 1.6) + 2.5;
      return e > 1.5 && e < len - need; // אחרי האדום־לכולם, ועוד נשאר מספיק זמן לעבור (במקור: ≥ 2.5 שנ' של ירוק)
    }
    // בלי רמזור: אין רכב על המעבר, ואין רכב שיגיע אליו לפני שנעבור. רכב שעצר / זוחל לפני המעבר — נותן לנו זכות קדימה
    // (התנועה עוצרת למי שמחכה על השפה — zebras() למטה), אז לא מחכים שהוא ייעלם
    for (let i = 0; i < vnear.length; i++) {
      const v = vnear[i];
      const dx = v.x - X.x, dz = v.z - X.z;
      const d = hyp(dx, dz);
      if (d > 45) continue;
      const half = isBig(v.type || '') ? 5 : 2.4, sp = Math.abs(v.speed || 0);
      if (d < half + 1.8 && Math.abs(dx * -X.tz + dz * X.tx) < X.hw) return false; // עומד על המעבר
      if (sp < 0.8) continue;
      const sg = Math.sign(v.speed || 1), fx = Math.sin(v.heading) * sg, fz = -Math.cos(v.heading) * sg;
      const toward = -(dx * fx + dz * fz) / (d || 1), gap = d - half - 1.8;
      if (toward > 0.3 && gap < 3 + sp * 3 && !(sp < 3 && gap > 2)) return false;
    }
    return true;
  }

  // ---------- מי על המעבר ומי מחכה לו — בשביל התנועה (traffic קוראת zebras() ועוצרת) ----------
  // לכל מעבר פעיל: zn/zu/zv — מי שעכשיו על הכביש (מיקום ומהירות לרוחב, u = ימינה מהכיוון של המעבר), zc — מישהו מחכה על
  // השפה בלי רמזור. גם השחקן ברגל: עומד על השפה ופונה לכביש, או כבר על המעבר. בלי הקצאות אחרי הפעם הראשונה.
  const zact = [], zgrid = new Map();
  const ZMAX = 10;
  let zT = 0, plX = null, plXT = 0;
  function zAdd(X) {
    if (X.zt !== zT) { X.zt = zT; X.zn = 0; X.zc = false; if (!X.zu) { X.zu = new Float32Array(ZMAX); X.zv = new Float32Array(ZMAX); } zact.push(X); }
    return X;
  }
  function zPut(X, u, v) { zAdd(X); if (X.zn < ZMAX) { X.zu[X.zn] = u; X.zv[X.zn] = v; X.zn++; } }
  function scanZebras(dt) {
    zT++; zact.length = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const lk = a.link;
      if (a.st === ST.LINK && lk && lk.X) {
        const X = lk.X;
        if (a.crossing) {
          const u = (a.x - X.x) * -X.tz + (a.z - X.z) * X.tx, B = a.path[Math.min(a.path.length - 1, a.pi + 1)];
          zPut(X, u, Math.sign((B[0] - a.x) * -X.tz + (B[1] - a.z) * X.tx) * a.vCur * 1.6);
        } else if (!X.sig && !a.crossGo && a.pi === lk.wait && a.wait > 0.5) zAdd(X).zc = true;
      } else if (a.resume && a.resume.lk.X && (a.st === ST.DODGE || a.st === ST.FALL || a.st === ST.LOOK)) { // קפץ / נפל באמצע המעבר
        const X = a.resume.lk.X;
        zPut(X, (a.x - X.x) * -X.tz + (a.z - X.z) * X.tx, 0);
      }
    }
    // השחקן
    const P = api('player');
    if (VIEW.on || !P || !P.mode || P.mode() !== 'foot') { plX = null; return; }
    const pp = playerPos();
    if (!zgrid.size) for (const X of graph.crossings) { const k = Math.floor(X.x / 40) * 100003 + Math.floor(X.z / 40); let l = zgrid.get(k); if (!l) zgrid.set(k, (l = [])); l.push(X); }
    let best = null, bu = 0;
    const gx = Math.floor(pp.x / 40), gz = Math.floor(pp.z / 40);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = zgrid.get((gx + i) * 100003 + gz + j);
      if (l) for (const X of l) {
        const dx = pp.x - X.x, dz = pp.z - X.z;
        if (Math.abs(dx * X.tx + dz * X.tz) > 2.6) continue;
        const u = dx * -X.tz + dz * X.tx;
        if (Math.abs(u) < X.hw + 2.4) { best = X; bu = u; }
      }
    }
    if (best !== plX) { plX = best; plXT = 0; }
    if (!best) return;
    const vu = (Math.sin(pp.heading || 0) * -best.tz - Math.cos(pp.heading || 0) * best.tx);
    if (Math.abs(bu) < best.hw - 0.2) { plXT = 0; zPut(best, bu, vu * (pp.speed || 0)); }
    else if (!best.sig && vu * -Math.sign(bu) > 0.35) { plXT += dt; if (plXT < 14) zAdd(best).zc = true; } // עומד סתם על השפה — אחרי 14 שנ' כבר לא מחכים לו
    else plXT = 0;
  }

  // ---------- הצעד ----------
  // מקום פנוי לסצנה: מי שבפנים יורד, ומי שבא מבחוץ מסתובב בשפה. בלי קריאה חוזרת הוא נגמר לבד
  let clearX = 0, clearZ = 0, clearR = 0, clearT = 0;
  function keepOut(dt) {
    clearT -= dt;
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i], d = Math.hypot(a.x - clearX, a.z - clearZ);
      if (d >= clearR) continue;
      if (a.st === ST.WALK && a.lane && d > clearR - 1.2) {
        const p = sampleLane(a.lane, a.s, _ls);
        if ((p.tx * (clearX - a.x) + p.tz * (clearZ - a.z)) * a.dir > 0) { a.dir = -a.dir; a.off = a.dir * Math.min(a.look.k, a.lane.w * 0.5 - 0.35); stat.uturns++; }
      } else removeAgent(i);
    }
  }
  // סבב 4 (הקצאות): פונקציה לכל מצב, במקום switch אחד גדול — מצב נדיר שרץ לראשונה (קפיצה, נפילה, רחבה) מפיל ב-V8 רק את
  // הפונקציה הקטנה שלו, וההליכה — מה שכמעט כולם עושים כמעט תמיד — נשארת ממוטבת
  function stepAgent(a, dt) {
    a.cooldown = Math.max(0, a.cooldown - dt);
    const st = a.st;
    if (st === ST.WALK) { if (stepWalk(a, dt)) return; }
    else if (st === ST.LINK) stepLink(a, dt);
    else if (st === ST.PLAZA) stepPlaza(a, dt);
    else if (st === ST.SIT || st === ST.STOP || st === ST.IDLE) stepStand(a, dt);
    else if (st === ST.DODGE) stepDodge(a, dt);
    else if (st === ST.FALL) stepFall(a, dt);
    else if (st === ST.LOOK) stepLook(a, dt);
    if (a.amp > 0.02) a.ph = (a.ph + dt * (a.vCur * (a.crossing ? 1.6 : 1)) / (1.45 * (a.look.h / 1.75)) * TAU) % (TAU * 1000);
  }
  // סיבוב הדרגתי של a.yaw אל want (turnTo, והמספרים דרך _tn ולא כארגומנטים של פונקציה שלא נכנסת ב-inline)
  function turn(a, want, k) { _tn.want = want; _tn.k = k; turnYaw(a, _tn); }
  // true — עבר למצב אחר (ספסל, חנות, חלון ראווה) וגמר את הצעד
  function stepWalk(a, dt) {
    const l = a.lane;
    let v = a.vCur;
    a.s += a.dir * v * dt;
    // ספסל / חנות / חלון ראווה — בדרך
    if (a.cooldown <= 0) { a.cooldown = 1.5; if (strollStop(a, l)) return true; }
    if (a.offT === a.offT) sideStep(a, dt);
    if (a.s >= l.len || a.s <= 0) { a.s = Math.max(0, Math.min(l.len, a.s)); chooseAtEnd(a); }
    const p = sampleLane(l, a.s, _ls);
    a.x = p.x + p.nx * a.off; a.z = p.z + p.nz * a.off; a.y = p.y + p.k * a.off;
    if (slide && inSlide(a.x, a.z) && ((slide.x - a.x) * p.tx + (slide.z - a.z) * p.tz) * a.dir > 0) { a.dir = -a.dir; a.off = a.dir * Math.abs(a.off); stat.uturns++; }
    turn(a, Math.atan2(p.tx * a.dir, p.tz * a.dir), dt * 6);
    a.amp = Math.min(1, v / 1.25);
    return false;
  }
  // עקיפת מכשול (avoidStanding): מתקרבים בהדרגה להיסט a.offT
  function sideStep(a, dt) { const st = 1.1 * dt, d = a.offT - a.off; a.off = Math.abs(d) <= st ? a.offT : a.off + Math.sign(d) * st; }
  function strollStop(a, l) {
    const sTo = a.s + a.dir * 1.2;
    for (const b of l.benches) {
      if (Math.abs(b.s - sTo) < 0.9 && b.busy < 2 && !(a.look.flags & F.CART) && rnd() < 0.18 && !nearAvoid(b.x, b.z)) { sitDown(a, b); return true; }
    }
    for (const dr of l.doors) {
      if (Math.abs(dr.s - sTo) < 0.9 && !nearAvoid(dr.x, dr.z)) {
        const u = rnd();
        if (u < 0.08) { goShop(a, dr); return true; }
        if (u < 0.16) { // מסתכל בחלון הראווה
          a.st = ST.IDLE; a.t = 0; a.tEnd = 2.5 + rnd() * 3.5; a.lookYaw = Math.atan2(dr.ox, dr.oz); stat.looks++;
          return true;
        }
      }
    }
    return false;
  }
  function stepLink(a, dt) {
    const lk = a.link;
    const crossing = lk && ((lk.kind === 'cross' && a.pi >= lk.wait && a.pi < lk.wait + 3) || (lk.kind === 'cross-on' && a.pi < a.path.length - 2) || lk.kind === 'off-road');
    if (lk && lk.kind === 'cross' && a.pi === lk.wait && a.pt === 0 && !a.crossGo) {
      // ממתינים על השפה
      if (!crossOk(lk.X, a)) {
        a.wait += dt; a.amp = Math.max(0, a.amp - dt * 3);
        const c2 = a.path[a.pi + 3];
        turn(a, Math.atan2(c2[0] - a.x, c2[1] - a.z), dt * 4);
        if (a.wait > 22) { // מסלול אחר
          lk.X.users = Math.max(0, lk.X.users - 1);
          const back = a.path.slice(0, a.pi + 1).reverse();
          a.wait = 0;
          setPath(a, back, ST.LINK, { kind: 'back', to: a.lane, toEnd: a.dir > 0 ? 1 : 0 });
        }
        return;
      }
      a.crossGo = true; a.wait = 0; stat.crossStarts++;
      if (lk.X.sig && lk.X.last !== 'red') stat.redCross++;
    }
    const v = a.vCur * (crossing ? 1.6 : 1);
    a.pt += v * dt;
    let seg = a.pathL[a.pi + 1] - a.pathL[a.pi];
    while (a.pt >= seg && a.pi < a.path.length - 1) {
      a.pt -= seg; a.pi++;
      if (lk && lk.kind === 'cross' && a.pi === lk.wait && !a.crossGo) { a.pt = 0; break; }
      if (a.pi >= a.path.length - 1) break;
      seg = a.pathL[a.pi + 1] - a.pathL[a.pi];
    }
    if (a.pi >= a.path.length - 1) { a._sy = 0; a._st = 0; finishLink(a); return; }
    const A = a.path[a.pi], B = a.path[a.pi + 1];
    const t = seg > 1e-6 ? Math.min(1, a.pt / seg) : 1;
    a.x = A[0] + (B[0] - A[0]) * t; a.z = A[1] + (B[1] - A[1]) * t; a.y = A[2] + (B[2] - A[2]) * t;
    // פינה שחוצים דרך הרחבה או הדשא (נמוכים מהמדרכה): הנעליים על המשטח שרואים, לא באוויר. כל ~0.3 שנ׳, ומעבר רך
    if (crossing) a._sy = 0;
    else if (pn.lift) {
      a._st -= dt;
      const g = pn.H(a.x, a.z);
      if (a._st <= 0) { a._st = 0.3; a._sT = Math.abs(a.y - g) < 0.6 ? pn.lift(a.x, a.z) : NaN; }
      if (a._sT === a._sT) { const d = g + a._sT - a.y - a._sy, k = 0.9 * dt; a._sy += Math.abs(d) <= k ? d : Math.sign(d) * k; }
      a.y += a._sy;
    }
    if (seg > 0.05) turn(a, Math.atan2(B[0] - A[0], B[1] - A[1]), dt * 7);
    a.amp = Math.min(1, v / 1.25);
    a.crossing = !!crossing;
  }
  function stepPlaza(a, dt) {
    if (!a.tgt) { a.t += dt; a.amp = Math.max(0, a.amp - dt * 3); if (a.t > a.tEnd) plazaNext(a); return; }
    const dx = a.tgt[0] - a.x, dz = a.tgt[1] - a.z, d = hyp(dx, dz);
    if (d < 0.3) { a.tgt = null; a.t = 0; a.tEnd = rnd() < 0.5 ? 0.5 : 2 + rnd() * 6; return; }
    const st = Math.min(d, a.vCur * 0.9 * dt);
    a.x += (dx / d) * st; a.z += (dz / d) * st; a.y = plazaY(a.x, a.z);
    turn(a, Math.atan2(dx, dz), dt * 5);
    a.amp = Math.min(1, (a.vCur * 0.9) / 1.25);
  }
  function stepStand(a, dt) {
    a.t += dt;
    a.amp = Math.max(0, a.amp - dt * 3);
    if (a.st === ST.IDLE && a.lookYaw === a.lookYaw) turn(a, a.lookYaw, dt * 4);
    if (a.st === ST.STOP && a.t > a.tEnd) { a.t = 0; a.tEnd = 5 + rnd() * 10; a.yaw += (rnd() - 0.5) * 0.7; }
    if (a.st === ST.SIT && a.t > a.tEnd) standUp(a);
    else if (a.st === ST.IDLE && a.t > a.tEnd) { a.st = ST.WALK; a.lookYaw = NaN; }
  }
  function stepDodge(a, dt) {
    a.t += dt;
    const k = Math.min(1, a.t / 0.45);
    const e = k * (2 - k);
    a.x = a.d0[0] + (a.d1[0] - a.d0[0]) * e; a.z = a.d0[1] + (a.d1[1] - a.d0[1]) * e;
    a.hop = Math.sin(k * Math.PI) * 0.35;
    a.amp = 0;
    if (k >= 1) { a.hop = 0; startLook(a, a.threat, 1.4); }
  }
  function stepFall(a, dt) {
    a.t += dt;
    // נופל (0.4 שנ'), שוכב (2.2 שנ'), קם (0.9 שנ')
    if (a.t < 0.4) { a.pitch = -(a.t / 0.4) * (Math.PI / 2); a.x += a.fv[0] * dt; a.z += a.fv[1] * dt; }
    else if (a.t < 2.6) a.pitch = -Math.PI / 2;
    else if (a.t < 3.5) a.pitch = -(1 - (a.t - 2.6) / 0.9) * (Math.PI / 2);
    else { a.pitch = 0; startLook(a, a.threat, 1.2); }
    a.amp = 0;
  }
  function stepLook(a, dt) {
    a.t += dt;
    a.amp = Math.max(0, a.amp - dt * 4);
    if (a.lookAt) {
      const want = Math.atan2(a.lookAt.x - a.x, a.lookAt.z - a.z);
      let d = angDiff(want, a.yaw);
      if (Math.abs(d) > 1.0) { turn(a, want, dt * 3); d = angDiff(want, a.yaw); }
      a.headYaw = Math.max(-1, Math.min(1, d));
    }
    if (a.t > a.tEnd) { a.headYaw = 0; a.pose = 0; a.snap = false; backToLane(a); }
  }
  function finishLink(a) {
    const lk = a.link;
    a.crossGo = false; a.crossing = false;
    if (lk && lk.X) { lk.X.users = Math.max(0, lk.X.users - 1); stat.crossed++; }
    if (!lk) { a.st = ST.WALK; return; }
    if (lk.kind === 'sit') { a.st = ST.SIT; a.t = 0; a.tEnd = 15 + rnd() * 35; a.amp = 0; return; }
    if (lk.kind === 'shop-in') { a.st = ST.INSIDE; a.gone = true; stat.shops++; return; }
    if (lk.kind === 'cross-on') { enterLane(a, lk.to, lk.toEnd); return; }
    if (lk.kind === 'door-out' || lk.kind === 'return' || lk.kind === 'off-road') { placeOnLane(a, lk.to, Math.max(0.01, Math.min(lk.to.len - 0.01, lk.s)), lk.dir || a.dir); return; }
    if (lk.kind === 'back') { // חזרה לקצה הנתיב — פרסה
      a.lane = lk.to; a.dir = -a.dir; placeOnLane(a, lk.to, a.dir > 0 ? 0.01 : lk.to.len - 0.01, a.dir); return;
    }
    enterLane(a, lk.to, lk.toEnd);
  }
  function sitDown(a, b) {
    b.busy++;
    a.bench = b;
    const l = a.lane;
    const p = sampleLane(l, b.s, _ls);
    // לאן הספסל פונה (‎−z המקומי): אל הכביש, ובטיילת — אל הים
    const fx = -Math.sin(b.ang), fz = -Math.cos(b.ang);
    const seat = b.busy === 1 ? -0.45 : 0.45;
    const sx = b.x + p.tx * seat + fx * 0.12, sz = b.z + p.tz * seat + fz * 0.12;
    a.seat = [sx, sz, b.y, Math.atan2(fx, fz)];
    setPath(a, [[a.x, a.z, a.y], [sx - fx * 0.0, sz - fz * 0.0, b.y]], ST.LINK, { kind: 'sit' });
    stat.sat++;
  }
  function standUp(a) {
    const b = a.bench;
    if (b) b.busy = Math.max(0, b.busy - 1);
    a.bench = null; a.pose = 0; a.seat = null;
    backToLane(a);
  }
  function goShop(a, dr) {
    const l = a.lane;
    a.door = dr;
    setPath(a, [[a.x, a.z, a.y], [dr.x, dr.z, dr.y], [dr.x + dr.ox * 1.2, dr.z + dr.oz * 1.2, dr.y]], ST.LINK, { kind: 'shop-in', to: l });
  }
  function backToLane(a) {
    if (a.resume) {
      const r = a.resume; a.resume = null;
      setPath(a, [[a.x, a.z, a.y], ...r.pts], ST.LINK, { kind: 'cross-on', to: r.lk.to, toEnd: r.lk.toEnd, n: r.pts.length });
      return;
    }
    if (a.plaza) { a.st = ST.PLAZA; if (a.tgt && !plazaSegClear(a.plaza, a.x, a.z, a.tgt[0], a.tgt[1])) a.tgt = null; if (!a.tgt) { a.t = 0; a.tEnd = 1; } return; }
    const l = a.lane;
    if (!l) { a.st = ST.WALK; return; }
    const hit = graph.nearestLane(a.x, a.z, 12);
    const L2 = hit ? hit.l : l, s = hit ? hit.s : a.s;
    const dir = L2 === l ? a.dir : rnd() < 0.5 ? 1 : -1;
    const off = dir * Math.min(a.look.k, L2.w * 0.5 - 0.35);
    const p = sampleLane(L2, s, _ls);
    const fromRoad = onRoadAt(a.x, a.z, a.y - 0.15);
    setPath(a, [[a.x, a.z, a.y], [p.x + p.nx * off, p.z + p.nz * off, p.y]], ST.LINK, { kind: fromRoad ? 'off-road' : 'return', to: L2, s, dir });
    if (a.path && a.pathL[1] < 0.05) finishLink(a);
  }
  function startLook(a, at, dur) {
    a.st = ST.LOOK; a.t = 0; a.tEnd = dur; a.lookAt = at ? { x: at.x, z: at.z } : null;
  }

  // r9-mygarage: רכב מעוצב לידם — עד max אנשים נעצרים ומסתכלים עליו; חלק מנופפים או מצלמים בטלפון (snap — הסיכוי). מחזיר מי נעצר
  function admire(x, z, r, o = {}) {
    const out = []; if (!graph) return out; const max = o.max || 1, k0 = Math.floor(rnd() * Math.max(1, agents.length));
    for (let i = 0; i < agents.length && out.length < max; i++) {
      const a = agents[(i + k0) % agents.length]; if (a.crossing || a.resume || a.cooldown > 0 || a.snapT > simT || (a.st !== ST.WALK && a.st !== ST.IDLE && a.st !== ST.STOP && a.st !== ST.PLAZA)) continue;
      const d = hyp(a.x - x, a.z - z); if (d > r || d < 1.6) continue; const kid = (a.look.h || 1.75) < 1.45, snap = !kid && !(a.look.flags & (F.CART | F.BAG | F.SHOPBAG | F.CANE | F.BOOK)) && rnd() < (o.snap || 0);
      startLook(a, { x, z }, snap ? 4.5 + rnd() * 2 : 2.6 + rnd() * 2); a.snap = snap; a.snapT = simT + 40; if (!snap && rnd() < (kid ? 0.6 : 0.25)) a.pose = 4; stat.looks++; out.push({ x: a.x, y: a.y, z: a.z, kid, snap });
    }
    return out;
  }
  // ---------- תגובה לרכבים ----------
  const RC_MAX = 256;
  const rcSp = new Float32Array(RC_MAX), rcHw = new Float32Array(RC_MAX), rcHl = new Float32Array(RC_MAX), rcFx = new Float32Array(RC_MAX), rcFz = new Float32Array(RC_MAX);
  const bigType = new Map();
  function isBig(ty) {
    let big = bigType.get(ty);
    if (big === undefined) { big = /bus|truck|semi|tanker|fire|tow|garbage|van/.test(ty); bigType.set(ty, big); }
    return big;
  }
  function reactCars(dt) {
    const P = api('player');
    const vid = P && P.vehicle ? P.vehicle() : null;
    const horn = vid && ctx.input && ctx.input.down && ctx.input.down('horn');
    let pv = null;
    // r3-perf-cpu: מה שתלוי רק ברכב — פעם אחת לרכב (לא לכל זוג הולך-רגל×רכב): מהירות, "גדול" (במטמון לפי הדגם), כיוון
    const nv = Math.min(vnear.length, RC_MAX);
    let nMoving = 0;
    for (let j = 0; j < nv; j++) {
      const v = vnear[j];
      if (v.id === vid) pv = v;
      const sp = Math.abs(v.speed || 0);
      rcSp[j] = sp;
      if (sp < 1.5) continue;
      nMoving++;
      const big = isBig(v.type || '');
      const sg = Math.sign(v.speed || 1);
      rcHw[j] = big ? 1.35 : 1.0; rcHl[j] = big ? 5 : 2.4;
      rcFx[j] = Math.sin(v.heading) * sg; rcFz[j] = -Math.cos(v.heading) * sg;
    }
    for (let j = nv; j < vnear.length; j++) if (vnear[j].id === vid) pv = vnear[j];
    if (!nMoving && !(horn && pv)) return;
    for (let ai = 0; ai < agents.length; ai++) {
      const a = agents[ai];
      if (a.st === ST.FALL || a.st === ST.DODGE || a.st === ST.INSIDE || a.st === ST.SIT) continue;
      for (let j = 0; j < nv; j++) {
        const sp = rcSp[j];
        if (sp < 1.5) continue;
        const v = vnear[j];
        const hw = rcHw[j], hl = rcHl[j];
        const fx = rcFx[j], fz = rcFz[j];
        const dx = a.x - v.x, dz = a.z - v.z;
        if (dx * dx + dz * dz > 400) continue;
        const along = dx * fx + dz * fz, lat = dx * -fz + dz * fx;
        // פגיעה: בתוך גוף הרכב
        if (Math.abs(lat) < hw + 0.15 && along > -hl && along < hl + 0.4 && sp > 3.5) { fall(a, v, fx, fz, sp); break; }
        // על מעבר חצייה, ורכב מחשב שעוד יכול לעצור — הוא עוצר (traffic רואה את המעבר); לא קופצים מכל רכב שמאט לפנינו
        if (a.crossing && v.driver === 'ai' && (sp * sp) / 7 + 0.4 < along - hl) continue;
        // סכנה: הרכב יגיע אליו בתוך ~1.3 שנ'
        if (Math.abs(lat) < hw + 0.9 && along > hl - 0.5 && along < hl + sp * 1.3 + 2.5) { dodge(a, v, fx, fz, lat, hw); break; }
      }
      if (horn && pv && a.st !== ST.LOOK && a.st !== ST.FALL && a.st !== ST.DODGE && !a.crossing) hearHorn(a, pv, dt);
    }
  }
  function hearHorn(a, pv, dt) {
    const d = hyp(a.x - pv.x, a.z - pv.z);
    if (d < 35 && rnd() < dt * 6) { startLook(a, pv, 1.6 + rnd()); if (rnd() < 0.25) a.pose = 4; stat.looks++; }
  }
  function onRoadAt(x, z, y) { return !!(pn.FP && pn.FP.yAt(x, z, y) != null); }
  // באמצע מעבר חצייה: אחרי ההתחמקות ממשיכים את החצייה אל הצד השני (לא חוזרים באלכסון על הכביש)
  function rememberCross(a) {
    a.resume = null;
    const lk = a.link;
    if (a.st === ST.LINK && lk && lk.X) {
      lk.X.users = Math.max(0, lk.X.users - 1);
      if (a.crossing) a.resume = { pts: a.path.slice(a.pi + 1), lk };
    }
    a.crossGo = false; a.crossing = false;
  }
  function dodge(a, v, fx, fz, lat, hw) {
    const rx = -fz, rz = fx;
    let sd = lat >= 0 ? 1 : -1;
    const need = hw + 1.1 - Math.abs(lat);
    const dist = Math.max(1.4, Math.min(2.8, need + 0.6));
    let tx = a.x + rx * sd * dist, tz = a.z + rz * sd * dist;
    const roadNow = onRoadAt(a.x, a.z, a.y - 0.15);
    if (!roadNow && onRoadAt(tx, tz, a.y - 0.15)) { // לא קופצים לכביש — לצד השני
      const ux = a.x - rx * sd * dist, uz = a.z - rz * sd * dist;
      if (!onRoadAt(ux, uz, a.y - 0.15)) { sd = -sd; tx = ux; tz = uz; } else { tx = a.x + rx * sd * 0.6; tz = a.z + rz * sd * 0.6; }
    }
    rememberCross(a);
    a.st = ST.DODGE; a.t = 0; a.d0 = [a.x, a.z]; a.d1 = [tx, tz]; a.threat = { x: v.x, z: v.z }; a.pose = 2;
    a.yaw = Math.atan2(v.x - a.x, v.z - a.z);
    stat.dodges++;
  }
  function fall(a, v, fx, fz, sp) {
    rememberCross(a);
    a.st = ST.FALL; a.t = 0; a.pose = 0; a.threat = { x: v.x, z: v.z };
    a.yaw = Math.atan2(v.x - a.x, v.z - a.z); // פונה אל הרכב ונופל אחורה
    const k = Math.min(3, sp * 0.25);
    a.fv = [fx * k, fz * k];
    stat.falls++;
  }

  // ---------- הפרדה: לא נכנסים זה בזה (אותו נתיב, אותו כיוון) ----------
  // r3-perf-cpu: המפה והרשימות נשמרות בין הקריאות (בלי Map ומערכים חדשים כל 4 צעדים); מתאפסת כשהיא גדלה מדי
  const byLane = new Map(), laneLists = [];
  function separate() {
    if (byLane.size > 400) { byLane.clear(); laneLists.length = 0; }
    for (let i = 0; i < laneLists.length; i++) laneLists[i].length = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      a.vCur = a.v * (rainHurry && !(a.look.umb) ? 1.3 : 1);
      if (a.st !== ST.WALK) continue;
      let l = byLane.get(a.lane);
      if (!l) { l = []; byLane.set(a.lane, l); laneLists.push(l); }
      l.push(a);
    }
    for (let i = 0; i < laneLists.length; i++) if (laneLists[i].length > 1) separateLane(laneLists[i]);
  }
  function separateLane(list) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const b = list[j];
        const ahead = (b.s - a.s) * a.dir;
        if (ahead <= 0 || ahead > 1.4) continue;
        if (b.dir === a.dir) { if (Math.abs(a.off - b.off) < 0.45) a.vCur = Math.min(a.vCur, b.vCur * 0.95); }
        else if (Math.abs(a.off - b.off) < 0.45) { a.off = a.dir * Math.min(a.lane.w * 0.5 - 0.3, Math.abs(a.off) + 0.35); }
      }
    }
  }

  // ---------- מכשול על המדרכה: רכב שעומד עליה, או השחקן ברגל — עוקפים; אין מקום — חוזרים (קודם עברו דרכם) ----------
  // a.offT — ההיסט לרוחב המדרכה שאליו הולכים בהדרגה (sideStep); NaN — בלי עקיפה (השדה נשאר מספר עשרוני: בלי הקצאות)
  const lp = { x: 0.5, y: 0.5, z: 0.5, tx: 0.5, tz: 0.5, nx: 0.5, nz: 0.5, i: 0 };
  function around(a, x, z, h, hl, hw) {
    const l = a.lane, dx = x - a.x, dz = z - a.z;
    sampleLane(l, a.s, lp);
    const fx = Math.sin(h), fz = -Math.cos(h), c = Math.abs(fx * lp.tx + fz * lp.tz), s = Math.sqrt(Math.max(0, 1 - c * c));
    const al = (dx * lp.tx + dz * lp.tz) * a.dir, la = dx * lp.nx + dz * lp.nz, ea = hl * c + hw * s, el = hl * s + hw * c + 0.42;
    if (al < -ea - 0.2 || al > ea + 2.6) return false; // מאחור / עוד רחוק
    const co = a.off + la; // מרכז המכשול לרוחב המדרכה
    const want = a.dir * Math.min(a.look.k, l.w * 0.5 - 0.35);
    if (Math.abs(want - co) >= el && Math.abs(a.off - co) >= el - 0.05) return false; // המסלול הרגיל עובר לידו
    const lim = l.w * 0.5 - 0.2, o1 = co - el, o2 = co + el;
    const ok1 = Math.abs(o1) <= lim, ok2 = Math.abs(o2) <= lim;
    if (ok1 || ok2) { a.offT = ok1 && (!ok2 || Math.abs(o1 - a.off) <= Math.abs(o2 - a.off)) ? o1 : o2; if (Math.abs(a.off - co) < el - 0.1 && al - ea < 0.7) a.vCur = 0.15; return true; }
    if (al - ea < 0.9 && al > 0) { a.dir = -a.dir; a.offT = NaN; stat.uturns++; } // המדרכה חסומה כולה
    return true;
  }
  function avoidStanding() {
    const P = api('player'), foot = P && !VIEW.on && P.mode && P.mode() === 'foot' ? playerPos() : null;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (a.st !== ST.WALK || !a.lane) { a.offT = NaN; continue; }
      let hit = false;
      if (foot && (foot.x - a.x) ** 2 + (foot.z - a.z) ** 2 < 9) hit = around(a, foot.x, foot.z, 0, 0.3, 0.3);
      for (let j = 0; j < vnear.length && !hit; j++) {
        const v = vnear[j];
        if ((v.x - a.x) ** 2 + (v.z - a.z) ** 2 > 90 || Math.abs(v.speed || 0) > 1.5) continue;
        const big = isBig(v.type || '');
        hit = around(a, v.x, v.z, v.heading, big ? 4.5 : 2.35, big ? 1.25 : 0.95);
      }
      for (let j = 0; j < blocks.length && !hit; j++) { const b = blocks[j]; if ((b.x - a.x) ** 2 + (b.z - a.z) ** 2 < 60) hit = around(a, b.x, b.z, 0, b.r, b.r); }
      if (!hit && a.offT === a.offT) { a.offT = a.dir * Math.min(a.look.k, a.lane.w * 0.5 - 0.35); if (Math.abs(a.offT - a.off) < 0.02) a.offT = NaN; }
    }
  }

  let rainHurry = false;
  // השחקן בפנים (הבית, הטרמינל): העולם בחוץ לא נראה — בלי הולכי רגל (לא מציירים ולא מזיזים) עד שיוצאים
  let inside = false;
  function checkInside() {
    let v = false;
    try { const H = api('home'); if (H && H.inside && H.inside()) v = true; } catch { /* מתעלמים */ }
    try { const C = api('city'); const t = C && C.terminal ? C.terminal() : null; if (t && t.inside && t.inside()) v = true; } catch { /* מתעלמים */ }
    inside = v;
  }
  let candT = -10, avoidT = -10;
  let lastPX = null, lastPZ = null;

  function update(dt) {
    if (!graph || !enabled) return;
    const t0 = performance.now();
    tick++; simT += dt;
    if (tick % 30 === 1) checkInside();
    if (inside) { zact.length = 0; return; }
    const q = qCfg;
    const pp = playerPos();
    const px = pp.x, pz = pp.z;
    const jump = lastPX == null || hyp(px - lastPX, pz - lastPZ) > 120;
    lastPX = px; lastPZ = pz;
    if (jump) { while (agents.length) removeAgent(agents.length - 1); for (const s of stops) s.n = 0; candT = -10; }
    // r5-fly: גבוה מעל הרחוב — בלי הולכי רגל: יוצאים אחד־אחד (לא כולם יחד), ולא נוצרים חדשים. חוזרים בירידה, מתחת ל-60 מ'
    if (FV.on && !FV.street) {
      if (tick % 3 === 0 && agents.length) removeAgent(agents.length - 1);
      candT = -10; zact.length = 0; vnear.length = 0;
      for (let i = 0; i < agents.length; i++) stepAgent(agents[i], dt);
      return;
    }
    if (simT - avoidT > 2) { avoidT = simT; refreshAvoid(); const R = api('render'); const w = R && R.wetness ? R.wetness() : 0; const k = R && R.weather ? R.weather() : ''; rainHurry = Number.isFinite(w) && (w > 0.35 && k !== 'clear' && k !== 'cloudy' || k === 'snow'); } // מטריות נסגרות כשהגשם נגמר, ולא כשהכביש מתייבש
    const air = FV.on && FV.alt > 40; // r5-fly: מגובה כזה מי שמופיע הוא נקודה — מותר גם בתוך התמונה, והרחוב מתמלא לפני הנחיתה
    if ((simT - candT > 1 && !FV.fast) || jump) { candT = simT; refreshCandidates(px, pz, q.R); }
    if (tick % 15 === 0 || jump) pollCrossings(px, pz, q.R);
    // הופעה / היעלמות
    if (tick % 20 === 0 || jump) {
      const ci = camInfo();
      const want = targetCount();
      let walkers = 0;
      for (const a of agents) if (!a.stop && !a.plaza) walkers++;
      const n = FV.fast ? 0 : jump ? want : Math.min(3, want - walkers); // r5-fly: חולפים מהר בגובה — לא מולידים כאן
      for (let i = 0; i < n; i++) spawnOne(px, pz, q.R, ci, jump || air);
      for (let i = 0; i < (FV.fast ? 0 : jump ? 12 : 1); i++) spawnStopWaiters(px, pz, q.R, ci, jump || air);
      for (let i = 0; i < (FV.fast ? 0 : jump ? 30 : 1); i++) spawnPlaza(px, pz, q.R, ci, jump || air);
      for (let i = agents.length - 1; i >= 0; i--) {
        const a = agents[i];
        const d = hyp(a.x - px, a.z - pz);
        const seen = ci && inView(ci, a.x, a.z, 0.1) && hyp(a.x - ci.x, a.z - ci.z) < 90;
        if (a.gone || inSlide(a.x, a.z, -3) || d > q.R + 60 || (d > q.R + 15 && !seen) || (walkers > want + 4 && d > q.R * 0.7 && !seen && !a.stop && !a.plaza)) { if (!a.stop || d > q.R) { const w = !a.stop && !a.plaza; removeAgent(i); if (w) walkers--; } }
      }
    }
    if (tick % 2 === 0) {
      const V = api('vehicles');
      const list = V && V.listInto ? V.listInto(vlist) : V && V.list ? V.list() : [];
      vnear.length = 0; // r3-perf-cpu: אותו מערך (בלי הקצאה כל שני צעדים)
      if (list) for (let j = 0; j < list.length; j++) { const v = list[j]; if (v.driver === 'player' && FV.alt > 4) continue; if (Math.abs(v.x - px) < q.R + 30 && Math.abs(v.z - pz) < q.R + 30) vnear.push(v); }
      reactCars(dt * 2);
    }
    if (tick % 4 === 0) { separate(); avoidStanding(); scanZebras(dt * 4); }
    if (clearT > 0) keepOut(dt);
    stepAll(dt, px, pz);
    const ms = performance.now() - t0;
    stat.ms = stat.ms * 0.95 + ms * 0.05;
    if (ms > stat.maxMs) stat.maxMs = ms;
  }

  // ---------- קצב נמוך (r8-bikes) ----------
  // מי שמעל 90 מ' מהשחקן, או מחוץ לתמונה ומעל 45 — מחושב 10 פעמים בשנייה: צעד של SL_N צעדים מראש, ובצעדים הבאים זז בקו ישר אל המקום שחושב.
  // מצב שהוחלף מבחוץ (קפץ מרכב, נפל) — חוזר מיד לקצב הרגיל, מהמקום שבו רואים אותו
  const SL_N = 6;
  function stepAll(dt, px, pz) {
    let cx = 0, cz = 0, cl = 0; const c = api('render').camera();
    if (c && c.matrixWorld) { const e = c.matrixWorld.elements; cx = -e[8]; cz = -e[10]; cl = Math.sqrt(cx * cx + cz * cz); if (cl > 0.3) { cx /= cl; cz /= cl; } else cl = 0; }
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (a._k > 0) {
        if (a.st === a._kst) { showPed(a, ++a._k); if (a._k >= SL_N) a._k = 0; continue; }
        a._k = 0;
      }
      if ((tick + a._n) % SL_N !== 0 || FV.on || a.st === ST.DODGE || a.st === ST.FALL || a.st === ST.LOOK || a.st === ST.INSIDE) { stepAgent(a, dt); continue; }
      const dx = a.x - px, dz = a.z - pz, d2 = dx * dx + dz * dz;
      if (d2 < 8100 && !(d2 > 2025 && cl > 0 && dx * cx + dz * cz < 0.34 * Math.sqrt(d2))) { stepAgent(a, dt); continue; }
      const p = a._p; p[0] = a.x; p[1] = a.y; p[2] = a.z; p[3] = a.yaw; p[4] = a.ph;
      stepAgent(a, dt * SL_N);
      const mx = a.x - p[0], mz = a.z - p[2];
      if (a.gone || mx * mx + mz * mz > 1) continue; // עבר למקום אחר (נכנס לחנות): בלי החלקה
      p[5] = a.x; p[6] = a.y; p[7] = a.z; p[8] = a.yaw; p[9] = a.ph; a._kst = a.st; a._k = 1; showPed(a, 1);
    }
  }
  function showPed(a, n) {
    const p = a._p, k = n >= SL_N ? 1 : n / SL_N;
    if (k === 1) { a.x = p[5]; a.y = p[6]; a.z = p[7]; a.yaw = p[8]; a.ph = p[9]; return; }
    a.x = p[0] + (p[5] - p[0]) * k; a.y = p[1] + (p[6] - p[1]) * k; a.z = p[2] + (p[7] - p[2]) * k;
    let d = p[8] - p[3]; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw = p[3] + d * k; if (p[9] > p[4]) a.ph = p[4] + (p[9] - p[4]) * k;
  }

  // ---------- ציור ----------
  function frame() {
    if (!graph || !meshes) return;
    const t0 = performance.now();
    const ci = camInfo();
    const q = qCfg;
    const N = meshes.near, Fm = meshes.far;
    let nn = 0, nf = 0;
    if (ci && enabled && !inside) {
      const R = api('render');
      const night = R && R.isNight && R.isNight() ? 1 : 0;
      meshes.material.userData.glow.value = night ? 0.16 : 0.07; // ביום — מעט מילוי, שהפנים לא ייבלעו בצל הבניינים
      meshes.material.userData.time.value = simT % 1000;
      // הקרובים ביותר — ברמת הפירוט הגבוהה (עד q.near), השאר ברחוקה
      vis.length = 0;
      viewLim(ci, 0.12);
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        if (a.st === ST.INSIDE) continue;
        // (כמו inView — אותו חישוב, כאן במקום: רץ לכל הולך רגל בכל פריים)
        const dx = a.x - ci.x, dz = a.z - ci.z, d = hyp(dx, dz);
        if (hole && hyp(a.x - hole.x, a.z - hole.z) < hole.r) continue;
        if (d > q.farD || (!noCull && d >= 4 && !((dx * ci.dx + dz * ci.dz) / (d * ci.h) > ci.lim))) continue;
        a._d = d; vis.push(a);
      }
      for (let i = 0; i < guests.length; i++) { // עומדים במקום קבוע (העובדים והלקוח של העסקים) — באותן רשתות
        const a = guests[i], dx = a.x - ci.x, dz = a.z - ci.z, d = hyp(dx, dz);
        if (d > q.farD || (!noCull && d >= 4 && !((dx * ci.dx + dz * ci.dz) / (d * ci.h) > ci.lim))) continue;
        a._d = d; a.headYaw = Math.sin(simT * 0.35 + i * 2.1) * 0.4; vis.push(a);
      }
      for (let i = 0; i < walkers0.length; i++) {
        const a = walkers0[i], dx = a.x - ci.x, dz = a.z - ci.z, d = hyp(dx, dz);
        if (!a.on || d > q.farD || (!noCull && d >= 4 && !((dx * ci.dx + dz * ci.dz) / (d * ci.h) > ci.lim))) continue;
        a._d = d; vis.push(a);
      }
      for (const L of crowds.values()) for (let i = 0; i < L.length; i++) {
        const a = L[i], dx = a.x - ci.x, dz = a.z - ci.z, d = hyp(dx, dz);
        if (!a.on || d > q.farD || (!noCull && d >= 4 && !((dx * ci.dx + dz * ci.dz) / (d * ci.h) > ci.lim))) continue;
        a._d = d; vis.push(a);
      }
      vis.sort(byD);
      for (let i = 0; i < vis.length; i++) {
        const a = vis[i];
        let M, k;
        if (a._d < q.nearD && nn < q.near) { M = N; k = nn++; } else if (nf < Fm.instanceMatrix.count) { M = Fm; k = nf++; } else continue;
        writeInstance(M, k, a, rainHurry);
      }
    }
    N.count = nn; Fm.count = nf;
    // r3-perf3: בלי מערך חדש בכל פריים ([N, Fm], רשימת השמות)
    markInst(N); markInst(Fm);
    stat.frameMs = stat.frameMs * 0.95 + (performance.now() - t0) * 0.05;
  }
  function markInst(M) {
    if (!M.count) return;
    markRange(M.instanceMatrix, M.count * 16);
    M.geometry.attributes.iAnim.needsUpdate = true; // כל תכונות המופע במאגר אחד (shared/planar.js)
  }
  // כמו clearUpdateRanges + addUpdateRange(0, count), עם אותו אובייקט טווח בכל פריים
  function markRange(at, count) {
    const r = at._tcR || (at._tcR = { start: 0, count: 0 });
    r.start = 0; r.count = count;
    at.needsUpdate = true;
    at.updateRanges.length = 0; at.updateRanges.push(r);
  }
  function writeInstance(M, k, a, rain) {
    const L = a.look;
    const sc = L.h / 1.75;
    let x = a.x, y = a.y + (a.hop || 0), z = a.z, yaw = a.yaw, pitch = a.pitch || 0;
    if (a.st === ST.SIT && a.seat) { x = a.seat[0]; z = a.seat[1]; yaw = a.seat[3]; y = a.seat[2] + 0.47 - L.hip * sc; }
    if (a.st === ST.FALL) y += 0.12 * Math.min(1, -pitch / 1.2);
    _e.set(pitch, yaw, 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x, y, z); _s.set(sc, sc, sc);
    _m.compose(_p, _q, _s);
    _m.toArray(M.instanceMatrix.array, k * 16);
    const g = M.geometry.attributes;
    const at = L.at;
    c4(g.iShirt, k, at.iShirt); c4(g.iPants, k, at.iPants); c4(g.iSkin, k, at.iSkin); c4(g.iCoat, k, at.iCoat); c4(g.iBody, k, at.iBody);
    let fl = L.flags;
    if (rain && L.umb && !(fl & F.CART) && !(a.pose > 4) && a.pose !== 1) fl |= F.UMB;
    if (a.snap && a.st === ST.LOOK) fl |= F.PHONE; // מצלם את הרכב (admire)
    w4(g.iAcc, k, L.acc[0], L.acc[1], L.acc[2], fl);
    const pose = a.st === ST.SIT ? 1 : a.pose || 0;
    w4(g.iAnim, k, a.ph % (TAU * 64), a.amp, pose, a.headYaw || 0);
  }

  // ---------- api ----------
  function stateName(a) { return a.crossing ? 'cross' : ST_NAME[a.st]; }
  function pub(a) {
    return { id: a.id, x: +a.x.toFixed(2), y: +a.y.toFixed(2), z: +a.z.toFixed(2), yaw: +a.yaw.toFixed(3), state: stateName(a), kind: a.look.kind, h: +a.look.h.toFixed(2), flags: a.look.flags,
      lane: a.lane ? a.lane.id : -1, dist: a.lane ? a.lane.dist : null, waiting: a.st === ST.LINK && a.link && a.link.kind === 'cross' && !a.crossGo && a.pi === a.link.wait,
      link: a.st === ST.LINK && a.link ? a.link.kind : null, crossSig: a.link && a.link.X ? a.link.X.sig : null, crossLight: a.link && a.link.X ? a.link.X.last : null };
  }
  const apiObj = {
    admire: (x, z, r, o) => admire(x, z, r, o),
    count: () => agents.filter((a) => a.st !== ST.INSIDE).length,
    near(x, z, r = 30) { const out = []; for (const a of agents) if (a.st !== ST.INSIDE && (a.x - x) ** 2 + (a.z - z) ** 2 <= r * r) out.push(pub(a)); return out; },
    list: () => agents.filter((a) => a.st !== ST.INSIDE).map(pub),
    get: (id) => { const a = agents.find((b) => b.id === id); return a ? pub(a) : null; },
    setDensity(d) { if (Number.isFinite(d)) density = Math.max(0, Math.min(3, d)); return density; },
    density: () => density,
    /** אנשים שעומדים במקום קבוע, מצוירים עם הולכי הרגל בלי קריאת ציור נוספת: [{x, y, z, yaw, look — makeLook}] */
    setGuests(l) { guests = (l || []).map((a, i) => ({ ...a, st: ST.WALK, ph: i * 1.7, amp: 0, headYaw: 0, _d: 0 })); return true; },
    /** מטיילים שמישהו אחר מזיז (הבעלים של הכלבים): [{ on, x, y, z, yaw, look, ph, amp, headYaw }] — נשמר אותו מערך */
    setWalkers(l, key = 'animals') {
      if (l && l.length) walkSets.set(key, l); else walkSets.delete(key);
      const all = []; for (const s of walkSets.values()) for (const a of s) { a.st = ST.WALK; a._d = 0; all.push(a); }
      walkers0 = all; return true;
    },
    /** מקום תפוס על המדרכה: [{x, z, r}] — הולכי הרגל עוקפים (או חוזרים, אם אין מקום). [] — פנוי */
    setBlocks(l) { blocks = l && l.length ? l : NONE; return true; },
    /** המדרכה הקרובה ל-(x, z): {x, y, z (האמצע), tx, tz (לאורך), ox, oz (מהכביש החוצה), w, side, s, len, lane, ei, dist} או null */
    sidewalk(x, z, r = 12) {
      const hit = graph && graph.nearestLane(x, z, r); if (!hit) return null;
      const l = hit.l, p = sampleLane(l, hit.s, _ls);
      return { x: p.x, y: p.y, z: p.z, tx: p.tx, tz: p.tz, ox: p.nx * l.side, oz: p.nz * l.side, w: l.w, side: l.side, s: hit.s, len: l.len, lane: l.id, ei: l.ei, dist: l.dist, k: p.k };
    },
    /** נקודה על אותה מדרכה: s — לאורך, off — מהאמצע החוצה (אל הבניינים) */
    along(lane, s, off = 0) {
      const l = graph && graph.lanes[lane]; if (!l) return null;
      const p = sampleLane(l, Math.max(0.05, Math.min(l.len - 0.05, s)), _ls), o = off * l.side;
      return { x: p.x + p.nx * o, z: p.z + p.nz * o, y: p.y + p.k * o };
    },
    raining: () => rainHurry,
    /** המקום שסצנה ביקשה לפנות עכשיו (keepClear): {x, z, r} או null — גם אנשי הרחוב (systems/life) מפנים אותו */
    clearZone: () => (clearT > 0 ? { x: clearX, z: clearZ, r: clearR } : null),
    /** קבוצת אנשים של מערכת אחרת: [{ on, x, y, z, yaw, look, ph, amp, pose, headYaw }] — נשמר אותו מערך; null — מסירים */
    setCrowd(id, l) { if (l) crowds.set(id, l); else crowds.delete(id); return true; },
    setEnabled(v) { enabled = !!v; if (!enabled) { while (agents.length) removeAgent(agents.length - 1); if (meshes) { meshes.near.count = 0; meshes.far.count = 0; } } return enabled; },
    // בדיקות: האם הולך הרגל על משטח כביש (לא על מדרכה)
    audit() {
      const out = { total: 0, onRoad: 0, onRoadCross: 0, onRoadOther: [] };
      for (const a of agents) {
        if (a.st === ST.INSIDE) continue;
        out.total++;
        const road = onRoadAt(a.x, a.z, a.y - 0.15) && Math.abs((pn.FP.yAt(a.x, a.z, a.y - 0.15) ?? 0) - a.y) < 0.12;
        if (!road) continue;
        out.onRoad++;
        if (a.crossing || a.st === ST.DODGE || a.st === ST.FALL || a.st === ST.LOOK) out.onRoadCross++;
        else out.onRoadOther.push(pub(a));
      }
      return out;
    },
    hideIn(at) { hole = at || null; },
    // סצנה: בלי עוברי אורח בעיגול הזה בשניות הקרובות (הסצנה קוראת שוב ושוב)
    keepClear(x, z, r = 7, sec = 1) { clearX = x; clearZ = z; clearR = r; clearT = sec; },
    // בדיקות: הולך רגל שעומד במקום (x, z) — הקרוב לשם עובר לשם (הולך על הנתיב הקרוב)
    place(x, z) {
      const hit = graph && graph.nearestLane(x, z, 30);
      if (!hit) return null;
      const look = makeLook(nextId * 31 + 5, false);
      look.flags &= ~F.CART;
      const a = newAgent(look, x, 0, z);
      placeOnLane(a, hit.l, hit.s, 1);
      a.st = ST.IDLE; a.t = 0; a.tEnd = 30; a.lookYaw = a.yaw;
      return pub(a);
    },
    // on=false: בלי סינון לפי חרוט הראייה; at={x,z} — נקודת הייחוס לרמות הפירוט (המצלמה המוחלפת של הבדיקה)
    setCull(on, at) { noCull = !on; viewAt = at && Number.isFinite(at.x) ? { x: at.x, z: at.z } : null; return !noCull; },
    // גובה פני המדרכה בנקודה (null — לא על מדרכה): לציור של יוסף ודמויות הסיפור (player/surface.js)
    walkY(x, z) { const h = graph && graph.nearestLane(x, z, 4); if (!h || h.d > h.l.w * 0.5 + 0.1) return null; const p = sampleLane(h.l, h.s); return p.y + p.k * ((x - p.x) * p.nx + (z - p.z) * p.nz); },
    // מעברי חצייה פעילים עכשיו (מערך פנימי — לקריאה בלבד): מי על הכביש ומי מחכה על השפה. ריק כשהמערכת כבויה
    zebras: () => (enabled ? zact : NONE),
    graphStats: () => (graph ? { ...graph.stats } : null),
    crossings: (x, z, r = 200) => (graph ? graph.crossings.filter((X) => (X.x - x) ** 2 + (X.z - z) ** 2 < r * r).map((X) => ({ id: X.id, x: X.x, z: X.z, sig: X.sig, light: X.last, cA: X.cA, cB: X.cB, nid: X.nid, heading: X.heading })) : []),
  };
  function snapshot() {
    const states = {};
    for (const a of agents) { const s = stateName(a); states[s] = (states[s] || 0) + 1; }
    return { ready: !!graph, inside, count: apiObj.count(), near: meshes ? meshes.near.count : 0, far: meshes ? meshes.far.count : 0, want: graph ? targetCount() : 0, quality: qual,
      graph: graph ? graph.stats : null, states, stats: { ...stat, ms: +stat.ms.toFixed(3), maxMs: +stat.maxMs.toFixed(2), frameMs: +stat.frameMs.toFixed(3) } };
  }
  function setQuality(qq) { if (Q[qq]) { qual = qq; qCfg = Q[qq]; } }
  function dispose() { if (group) { try { api('render').remove(group); } catch { /* מתעלמים */ } } }
  return { init, update, frame, api: apiObj, snapshot, setQuality, dispose };
}

function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
function turnYaw(a, T) {
  let d = T.want - a.yaw;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  a.yaw = a.yaw + d * Math.min(1, T.k);
}
