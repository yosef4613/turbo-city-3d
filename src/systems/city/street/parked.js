// (r4-gfx-streets) מכוניות חונות. המקומות — world.spawns.parked (היו בנתונים מההתחלה ואף מערכת לא ציירה אותם).
// הציור: פריטים ברשת התפאורה המשותפת (pull.js) — אפס קריאות ציור. מכונית חונה היא תפאורה בלבד עד הרגע שצריך אותה: רגע לפני
// שרכב של השחקן או ניידת פוגעים בה, או כשיוסף עומד צמוד אליה ברגל — אז היא מוחלפת ברכב אמיתי של vehicles (נדחפת, נפגעת,
// ואפשר להיכנס אליה). לא נגעו בה והתרחקו — חוזרת להיות תפאורה. ברחוב חונים רק במקומות המסומנים, כולם על הכביש
// (roads.js: parkBays). התנועה לא רואה את התפאורה: ליד שורת חניה הנתיב שלה זז לאמצע (shared/parking.js). מתמלאות ומתרוקנות לפי השעה והרובע — רק הרחק מהשחקן (בלי "קפיצות" לעין).
import { flightView as FV } from '../../../shared/flight_view.js';
import * as THREE from 'three';
import { col, hash1 } from '../geo.js';
import { ROAD_LIFT } from '../roads.js';
import { BAY_L, BAY_W } from '../../../shared/parking.js';
import { DRIVE } from '../../../shared/villa_cars.js';
import { CARS } from './parked_data.js';
import { LINEUPS } from '../../../shared/dealer.js';
import { HEAVY, HI, LOT_HI, carPart, showPart } from './parked_kinds.js';
import { BIG, FLEET, createYard } from './yard_cars.js';
import { NO_PLATE } from '../../../shared/importheavy.js';
import { hospitalCars } from '../../../shared/hospital_grounds.js';
import { trailerPart } from '../depots/trailers.js';
import { PARK_PLATES, parkPlate } from '../../vehicles/plates.js';

export const CLS_CAR = 7;
const CURB = 0.16;                      // המרחק בין צד הרכב לאבן השפה
const VARY = 70;                         // מ' — באי הדקל אותו דגם לא חוזר באותו צבע עד לכאן
const MIX = [['sedan', 10], ['hatch', 10], ['polo', 9], ['crossover', 9], ['suv', 8], ['minivan', 8], ['pickup', 5], ['ev', 7], ['luxury', 5], ['jeep', 6], ['micro', 6], ['workpickup', 4], ['oldpickup', 3], ['sport', 3], ['turbo_taxi', 3], ['turbo_van', 2], ['turbo_pickup', 2]];
// כמה מהמקומות תפוסים: [בוקר-צהריים, ערב, לילה]
const FILL = { downtown: [0.85, 0.65, 0.45], marina: [0.7, 0.85, 0.5], suburbs: [0.6, 0.8, 0.9], sports: [0.5, 0.3, 0.06], default: [0.65, 0.75, 0.65] };
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function fillAt(d, h) {
  const F = FILL[d] || FILL.default;
  // 7–9 מתמלא ליום, 16–19 עובר לערב, 21–24 ללילה
  if (h < 12) return F[2] + (F[0] - F[2]) * sm(6.5, 9, h);
  return h < 20 ? F[0] + (F[1] - F[0]) * sm(16, 19, h) : F[1] + (F[2] - F[1]) * sm(21, 24, h);
}

// רכב שירות שחונה תמיד באותו מקום: הכבאית ברחבה שליד תחנת הכיבוי
const SERVICE = [{ x: 1517.6, z: 1567.4, heading: -0.083, type: 'firetruck' }];
export function buildParked({ world, net, env, set, kindOf, P, signalHeads = [] }) {
  // (r8-bikes) שלוש רמות: עד 10 מ' (רכבי היוקרה 24) — הדגם האמיתי ברמה 1, עם הלוחית והכיתובים; עד 36 — הבינוני; משם — הצללית
  const kindFor = (t, lot) => {
    const mid = kindOf('parked:' + t, () => carPart(t, true, P)), hi = HI.has(t);
    if (set.lod[mid] == null) set.setLod(mid, kindOf('parked-far:' + t, () => carPart(t, false, P)), hi ? 24 : BIG.has(t) ? 90 : 36, hi);
    if (hi || (HEAVY.has(t) && !(lot && LOT_HI.has(t)))) return mid;
    const top = kindOf('parked-hi:' + t, () => carPart(t, 'hi', P));
    if (set.lod[top] == null) set.setLod(top, mid, 10, true);
    if (!lot || lot === 'row') return top;
    const full = kindOf('parked-full:' + t, () => carPart(t, 'full', P)); if (set.lod[full] == null) set.setLod(full, top, 5, true);
    return full;
  };
  // ברחוב — המקומות המסומנים על הכביש; בחניונים ובחצרות — המקומות מהנתונים (world.spawns.parked)
  const list = (net.bays || []).map((b) => ({ x: b.x, z: b.z, heading: 0, bay: b })).concat((world.spawns && world.spawns.parked) || [], SERVICE, hospitalCars(world)); // בסוף, כדי שהמספרים (והצבעים) של כל השאר לא יזוזו
  const slots = [], st = { slots: 0, street: 0, lot: 0, skip: {} };
  const no = (why) => { st.skip[why] = (st.skip[why] || 0) + 1; };
  const FP = net.FP;
  // הכביש הקרוב לכל מקום
  const C = 40, grid = new Map();
  for (const q of net.E) {
    const S = q.draw;
    if (!S || S.length < 2) continue;
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1], r = q.hw + 4;
      for (let x = Math.floor((Math.min(a.x, b.x) - r) / C); x <= Math.floor((Math.max(a.x, b.x) + r) / C); x++) for (let z = Math.floor((Math.min(a.z, b.z) - r) / C); z <= Math.floor((Math.max(a.z, b.z) + r) / C); z++) {
        const k = x * 100003 + z, l = grid.get(k); if (l) l.push([q, i]); else grid.set(k, [[q, i]]);
      }
    }
  }
  // "יש נקודה ברדיוס r" (עד 16 מ') — רשת תאים במקום מעבר על כל הרשימה לכל מכונית
  const index = (L) => { const m = new Map(); for (const p of L) { const k = Math.floor(p.x / 16) * 100003 + Math.floor(p.z / 16), l = m.get(k); if (l) l.push(p); else m.set(k, [p]); } return m; };
  const near2 = (m, x, z, r) => {
    const x1 = Math.floor((x + r) / 16), z1 = Math.floor((z + r) / 16);
    for (let i = Math.floor((x - r) / 16); i <= x1; i++) for (let j = Math.floor((z - r) / 16); j <= z1; j++) { const l = m.get(i * 100003 + j); if (l) for (let n = 0; n < l.length; n++) if ((l[n].x - x) ** 2 + (l[n].z - z) ** 2 < r * r) return true; }
    return false;
  };
  const crossG = net.crossings && index(net.crossings), headG = index(signalHeads), poiG = index(world.poi || []);
  const lotG = new Map(); // המכוניות שכבר הוצבו, בתאים של 8 מ' — לבדיקת הצפיפות בחניונים
  const crowded = (x, z, h) => {
    const X = Math.floor(x / 8), Z = Math.floor(z / 8);
    for (let i = X - 1; i <= X + 1; i++) for (let j = Z - 1; j <= Z + 1; j++) { const l = lotG.get(i * 100003 + j); if (l && l.some((o) => Math.abs(o.x - x) < 8 && Math.abs(o.z - z) < 8 && Math.hypot(o.x - x, o.z - z) < 2.55 + (Math.abs(Math.sin(o.h - h)) < 0.3 && Math.abs((o.x - x) * Math.sin(h) - (o.z - z) * Math.cos(h)) > 2 ? 2.9 : 0))) return true; }
    return false;
  };
  const tot = MIX.reduce((s, m) => s + m[1], 0);
  const taken = [];
  list.forEach((p, id) => {
    const d = env.district(p.x, p.z);
    if (d === 'port_airport' && !p.place) return no('שדה התעופה (מצייר בעצמו)');
    let best = null, bd = 1e9;
    for (const [q, i] of grid.get(Math.floor(p.x / C) * 100003 + Math.floor(p.z / C)) || []) {
      const a = q.draw[i], b = q.draw[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)), e = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) - q.hw;
      if (e < bd) { bd = e; best = { q, i, t, a, b }; }
    }
    // לא אותו דגם פעמיים ברצף: מגרילים שוב אם אחת משלוש האחרונות שהוצבו קרוב היא מאותו דגם
    const by = taken.slice(-3).filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < 24);
    const pick = (n) => { let r = hash1(id * 31 + 7 + n * 1013) * tot; for (const m of MIX) { r -= m[1]; if (r <= 0) return m[0]; } return 'sedan'; };
    let t = p.type || pick(0);
    for (let n = 1; !p.type && n < 6 && by.some((o) => o.type === t); n++) t = pick(n);
    const c = CARS[t];
    const fixed = p.villa != null || !!p.place;
    let x = p.x, z = p.z, h = p.heading, M;
    if (fixed) { // השביל של בית באי הדקל, ורחבת המלון שם: המקום, הדגם והדרך החוצה כבר נבדקו (shared/villa_cars.js), והשביל בגובה שלו
      const fx = Math.sin(h), fz = -Math.cos(h), Y = (u, w) => env.H(x + fx * u - fz * w, z + fz * u + fx * w);
      M = basis(x, env.H(x, z) + DRIVE.lift, z, fx, (Y(1.4, 0) - Y(-1.4, 0)) / 2.8, fz, (Y(0, 0.8) - Y(0, -0.8)) / 1.6);
    } else if (p.bay) {
      const { q, side, fx, fz } = p.bay, rx = -fz, rz = fx;            // ימינה מהרכב — אל המדרכה (נוסעים בימין: חונים עם כיוון הנסיעה)
      // קרוב לשפה, ולא כולן בדיוק באותו קו: עד 8 ס"מ הצידה ועד הרווח שנשאר במקום לאורך
      const wob = hash1(id * 41 + 5), o = q.hw - BAY_W / 2, out = q.hw - CURB - c.W / 2 - wob * 0.08 - o, along = (hash1(id * 43 + 9) - 0.5) * Math.max(0, Math.min(0.7, BAY_L - c.L - 0.5));
      x += rx * out + fx * along; z += rz * out + fz * along;
      h = Math.atan2(fx, -fz);
      if (c.L > BAY_L - 0.3) return no('ארוכה מהמקום');
      if (crossG && near2(crossG, x, z, 9)) return no('מעבר חצייה');
      if (near2(headG, x, z, 5)) return no('רמזור');
      const Y = (u, w) => { const px = x + fx * u + rx * w, pz = z + fz * u + rz * w; return (FP && FP.yAt(px, pz)) ?? env.H(px, pz) + ROAD_LIFT; };
      const yi = (Y(1.4, -0.75) + Y(-1.4, -0.75)) / 2, yo = (Y(1.4, 0.75) + Y(-1.4, 0.75)) / 2, dy = (Y(1.4, 0) - Y(-1.4, 0)) / 2.8;
      M = basis(x, (yi + yo) / 2, z, fx, dy, fz, Math.max(-0.12, Math.min(0.12, (yo - yi) / 1.5)));
    } else if (best && bd < 0) {
      return no('כביש בלי מקום מסומן');
    } else {
      const rd = env.roadDist ? env.roadDist(x, z) : null; // (הכביש המלא — גם בתוך צמתים, שם הרצועה עצמה חתוכה)
      if ((best && bd < 1.2) || (rd && rd.dist < 1.2)) return no('שפת כביש');
      const fx = Math.sin(h), fz = -Math.cos(h), Y = (u, w) => env.H(x + fx * u - fz * w, z + fz * u + fx * w);
      M = basis(x, env.H(x, z) + (d === 'sports' ? 0.09 : 0.1), z, fx, (Y(1.4, 0) - Y(-1.4, 0)) / 2.8, fz, (Y(0, 0.8) - Y(0, -0.8)) / 1.6);
    }
    if (!fixed && near2(poiG, x, z, p.bay ? 9 : 11)) return no('מקום במפה');
    if (!p.bay && !fixed && crowded(x, z, h)) return no('צפוף');
    let ci = Math.floor(hash1(id * 17 + 3) * c.col.length);
    if (fixed) { // באי: שכנים לא באותו צבע, ואותו דגם לא חוזר באותו צבע ברדיוס VARY (r7-villas; קודם נבדקו רק 3 האחרונות)
      const same = slots.filter((o) => o.type === t && Math.abs(o.x - x) < VARY && Math.abs(o.z - z) < VARY);
      let best = ci, bs = Infinity;
      for (let n = 0; n < c.col.length && bs > 0; n++) {
        const k = (ci + n) % c.col.length, hx = c.col[k];
        const bad = same.reduce((q, o) => (o.hex === hx ? Math.max(q, VARY - Math.hypot(o.x - x, o.z - z)) : q), 0) + (by.some((o) => o.hex === hx) ? 0.5 : 0);
        if (bad < bs) { bs = bad; best = k; }
      }
      ci = best;
    }
    const hex = p.color || c.col[ci];
    const k = kindFor(t), pn = Math.floor(hash1(id * 61 + 29) * PARK_PLATES), tint = col(hex);
    tint[2] += pn * 2; // מספר הלוחית, ארוז בצבע המופע (pull.js)
    const s = { id, x, z, h, type: t, hex, L: c.L / 2, W: c.W / 2, d: p.bay && d === 'sports' ? 'default' : d, r: p.type ? -1 : hash1(id * 53 + 11), plate: parkPlate(pn), item: set.add(k, M, tint, CLS_CAR, true), on: true, vid: null, gone: false, held: false, bay: p.bay ? p.bay.q.e.id : null, villa: p.villa ?? null, place: p.place || null, k: p.k || 0 };
    slots.push(s); taken.push(s);
    { const k = Math.floor(x / 8) * 100003 + Math.floor(z / 8), l = lotG.get(k); if (l) l.push(s); else lotG.set(k, [s]); }
    if (p.bay) st.street++; else st.lot++;
  });
  st.slots = slots.length;
  for (const t of [...FLEET, 'pickup_old']) kindFor(t); // הצי של טורבו והטנדר של זאב — הסוגים חייבים להירשם לפני finish; הרכבים עצמם מגיעים עם שלבי המוסך
  set.spare = 1500;
  // (r9-depots) הנגררים שמאחורי ראשי התורן בחניון המשאיות: תפאורה עם אותן רמות פירוט, צבע הארגז מהמופע
  for (const q of (world.spawns && world.spawns.trailers) || []) {
    const mid = kindOf('trailer:' + q.body, () => trailerPart(q.body, true, P)); if (set.lod[mid] == null) set.setLod(mid, kindOf('trailer-far:' + q.body, () => trailerPart(q.body, false, P)), 45);
    const fx = Math.sin(q.heading), fz = -Math.cos(q.heading), Y = (u) => env.H(q.x + fx * u, q.z + fz * u);
    set.add(mid, basis(q.x, Y(-5) + 0.1, q.z, fx, (Y(0) - Y(-10)) / 10, fz, 0), col(q.color), CLS_CAR, true);
  }
  // רכבי התצוגה שמאחורי חלונות הראווה (landmarks.js: vitrine) — תפאורה בלבד: לא נפגעים ולא נכנסים אליהם
  // day — תצוגה שמתחלפת כל יום (סוכנות הרכב): רק של היום מוצגת. lot — עומד בחוץ למכירה: הדגם של הרחוב, באור היום ועם צל
  const daily = [];
  for (const s of env.showCars || []) {
    if (s.lot) {
      const c = CARS[s.type], k = c && kindFor(s.type, s.near > 1 || s.mover ? true : 'row'), Y = (u, w) => env.H(s.x + Math.sin(s.h) * u + Math.cos(s.h) * w, s.z - Math.cos(s.h) * u + Math.sin(s.h) * w);
      if (!c) continue;
      const tint = col(s.hex); tint[2] += NO_PLATE * 2;
      const it = set.add(k, basis(s.x, s.y, s.z, Math.sin(s.h), (Y(1.4, 0) - Y(-1.4, 0)) / 2.8, -Math.cos(s.h), (Y(0, 0.8) - Y(0, -0.8)) / 1.6), tint, s.mover ? 2 : CLS_CAR, s.near ? 'near' : true); // במגרש צפוף: צל אמיתי רק ממש ליד, והכתם שמתחת לרכב — בקרקע
      if (s.near) { set.near[it] = s.near; set.anyNear = true; } if (s.cut) set.cut[it] = s.cut; if (s.off) set.setOff(it, true); if (s.got) s.got(it, set); // מגרש היבוא: מקום ריק, ורכב שנוסע (mover)
      continue;
    }
    const id = s.type + s.hex, k = kindOf('show:' + id, () => showPart(s.type, s.hex, true, P));
    if (set.lod[k] == null) set.setLod(k, kindOf('show-far:' + id, () => showPart(s.type, s.hex, false, P)), 30);
    const it = set.add(k, basis(s.x, s.y, s.z, Math.sin(s.h), 0, -Math.cos(s.h), 0), null, CLS_CAR, false);
    if (s.day != null) daily.push([s.day, it]);
  }
  const run = runtime(slots, set, env, daily);
  const yard = createYard({ set, env, kindFor, basis, park: run.park });
  yard('city', env.realCars || []); // רכבים של חלקי העיר עצמם (הנמל, הצפון, היכל התערוכות, הצד של העיר בשדה): {x, z, heading, type, color, y?, drive?, flat?}
  return { slots, st, ...run, yard };
}

// בסיס מקומי: קדימה (−z מקומי) בכיוון fx,fz עם שיפוע dy, ימינה (+x) עם הטיה rl
const _m = new THREE.Matrix4(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
function basis(x, y, z, fx, dy, fz, rl) {
  _f.set(fx, dy, fz).normalize(); _r.set(-fz, rl, fx).normalize();
  _u.crossVectors(_r, _f).normalize(); _r.crossVectors(_f, _u).normalize(); _f.negate();
  return _m.makeBasis(_r, _u, _f).setPosition(x, y, z).clone();
}

const REFILL = 215;     // מעבר לטווח הציור (high ‏200, ‏low ‏130) — רק שם מכונית מופיעה או נעלמת
const FOOT = 1.15, MAX_LIVE = 6;
// (r8-bikes) ברגל: הכלי הקרוב ביותר מתחלף בדגם המלא כבר מ-5.5 מ' (פנים, פנסים, ברק) — לא רק כשנוגעים בו (רכב אמיתי = ~6 קריאות ציור, ולכן רק אחד). עד FOOT הוא
// נעול ל-E: אחרת E היה נכנס לכלי חונה במקום לרכב של המשימה שעומד לידו
const LOOK = 5.5, LOOK_N = 1;
function runtime(slots, set, env, daily = []) {
  const G = 48, grid = new Map(), live = [];
  slots.forEach((s) => { const k = Math.floor(s.x / G) * 4096 + Math.floor(s.z / G), l = grid.get(k); if (l) l.push(s); else grid.set(k, [s]); });
  let cur = 0, tick = 0, inited = false, hourNow = 12;
  // (r9-realcars) מקומות שנוספים ויורדים באמצע המשחק (yard_cars.js)
  const cell = (s) => Math.floor(s.x / G) * 4096 + Math.floor(s.z / G);
  const park = {
    add(s) { slots.push(s); const k = cell(s), l = grid.get(k); if (l) l.push(s); else grid.set(k, [s]); if (left) for (const e of left.list()) if (e.from && e.from[0] === 'car' && Math.abs(e.from[1] - s.x) < 0.5 && Math.abs(e.from[2] - s.z) < 0.5) { s.tv = e.vid; s.gone = true; show(s, false); } },
    remove(s, V) { const l = grid.get(cell(s)), i = l ? l.indexOf(s) : -1, j = slots.indexOf(s); if (i >= 0) l.splice(i, 1); if (j >= 0) slots.splice(j, 1); if (s.vid) { if (V) V.despawn(s.vid); drop(s); } },
    hold(s, on) { if (on) { if (s.vid || s.tv || !s.on) return false; s.held = true; show(s, false); } else if (s.held) { s.held = false; show(s, true); } return true; },
  };
  const show = (s, on) => { if (s.on !== on) { s.on = on; set.setOff(s.item, !on); } };
  // המרחק ממלבן הרכב
  const rectD = (s, x, z) => { const dx = x - s.x, dz = z - s.z, S = Math.sin(s.h), Co = Math.cos(s.h); return Math.hypot(Math.max(0, Math.abs(dx * S - dz * Co) - s.L), Math.max(0, Math.abs(dx * Co + dz * S) - s.W)); };
  const around = (x, z, r, fn) => { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const l = grid.get(i * 4096 + j); if (l) for (let k = 0; k < l.length; k++) fn(l[k]); } };
  function activate(V, s, look = false) {
    if (s.vid) { if (!look) { s.look = false; lock(V, s, false); } return; }
    if (!s.on) return;
    if (live.length >= MAX_LIVE) { const o = live.find((q) => !q.moved && q.idle > 2); if (o) back(V, o); }
    const vid = V.spawn(s.type, { x: s.x, z: s.z, heading: s.h }, { driver: 'none', color: s.hex, plate: s.plate });
    if (!vid) return;
    if (s.place) { const o = V.object3d && V.object3d(vid); if (o) o.userData.noWrap = true; } // (r9-depots) בצבע של התפאורה, בלי פרסומת שמופיעה פתאום
    s.vid = vid; s.look = look; s.locked = false; if (look) lock(V, s, true);
    s.moved = false; s.idle = 0; s.p0 = null; s.still = 0; show(s, false); live.push(s);
  }
  function lock(V, s, on) { if (s.locked !== on && V.setLocked) { s.locked = on; V.setLocked(s.vid, on); } }
  const drop = (s) => { const i = live.indexOf(s); if (i >= 0) live.splice(i, 1); s.vid = null; s.glide = null; };
  // לא נגעו בה — חוזרת לתפאורה
  function back(V, s) { V.despawn(s.vid); drop(s); show(s, true); }
  // נדחפה מהמקום (ניידת או רכב פגעו בה) ועומדת — הנתיב היה נשאר חסום כל עוד השחקן בסביבה. אחרי ~6 שנ' שקט היא נכנסת בחזרה למקום שלה
  const off = (s, g) => Math.hypot(g.x - s.x, g.z - s.z) > 0.6 || Math.abs(Math.sin(g.heading - s.h)) > 0.12;
  function free(s, g, vlist, pos) {
    if (Math.hypot(g.x - s.x, g.z - s.z) > 8 || rectD(s, pos.x, pos.z) < 1.5) return false; // נדחפה רחוק — נשארת שם; והשחקן לא עומד במקום עצמו
    for (let n = 0; n < vlist.length; n++) {
      const v = vlist[n];
      if (v.id === s.vid || Math.abs(v.x - s.x) > 12 || Math.abs(v.z - s.z) > 12) continue;
      if (rectD(s, v.x, v.z) < 1.4 || Math.hypot(v.x - g.x, v.z - g.z) < (Math.abs(v.speed) > 0.6 ? 8 : 2.6)) return false;
    }
    return true;
  }
  function glide(V, s) {
    const G = s.glide, k = Math.min(1, (G.t += 1 / 45)), e = k * k * (3 - 2 * k);
    V.teleport(s.vid, { x: G.x + (s.x - G.x) * e, z: G.z + (s.z - G.z) * e, heading: G.h + G.dh * e });
    if (k >= 1) { s.glide = null; s.moved = false; s.p0 = null; s.idle = 0; s.still = 0; }
  }
  let left = null;
  const near = [], nearer = (a, b) => a.fd - (a.vid ? 0.8 : 0) - b.fd + (b.vid ? 0.8 : 0);
  // נקרא כל 2 צעדי סימולציה (city update)
  function step({ V, vlist, pos, foot, hour, day }) {
    tick++; hourNow = hour;
    if (day != null) setDay(day);
    if (!slots.length || !pos) return;
    if (!inited) { inited = true; for (const s of slots) show(s, s.r < fillAt(s.d, hour)); }
    // שעות: כמה מקומות בכל צעד, רק רחוק מהשחקן
    for (let n = 0; n < 8; n++) {
      const s = slots[cur = (cur + 1) % slots.length];
      if (s.tv) { if (V.get(s.tv)) continue; s.tv = null; } // הכלי שנלקח מכאן עוד קיים — המקום נשאר ריק (left.js)
      if (s.vid || s.held || (s.x - pos.x) ** 2 + (s.z - pos.z) ** 2 < REFILL * REFILL) continue;
      show(s, s.r < fillAt(s.d, hour)); s.gone = false;
    }
    for (let n = 0; n < vlist.length; n++) {
      const v = vlist[n];
      const mine = v.driver === 'player', pol = v.type === 'police' && v.driver === 'ai';
      if ((!mine && !pol) || (mine && FV.alt > 4)) continue; // r5-fly: טסים מעל — החונות שבדרך לא הופכות לרכבים אמיתיים
      if (Math.abs(v.speed) < 0.6 || (v.x - pos.x) ** 2 + (v.z - pos.z) ** 2 > 14400) continue;
      // ארבע נקודות לאורך הדרך של ~0.4 שניות הקרובות, עם חצי רוחב הרכב ומרווח להחלקה
      const S = Math.sin(v.heading) * Math.sign(v.speed), Co = -Math.cos(v.heading) * Math.sign(v.speed), far = 2.4 + Math.abs(v.speed) * 0.4;
      around(v.x + S * far * 0.5, v.z + Co * far * 0.5, far * 0.5 + 7, (s) => {
        if (!s.on && !s.vid) return;
        for (let k = 0; k <= 4; k++) { const e = -1.6 + ((far + 1.6) * k) / 4; if (rectD(s, v.x + S * e, v.z + Co * e) < 1.3) { s.hot = tick; activate(V, s); return; } }
      });
    }
    if (foot) {
      // LOOK_N הקרובים (מי שכבר מוחלף — קודם, עם מרווח, בלי הלוך ושוב). הדגם המלא עוד נבנה ב-Worker — מחכים לו, בלי להראות בינתיים את הרחוק
      near.length = 0;
      around(pos.x, pos.z, LOOK + 7, (s) => { if ((s.on && !s.vid) || (s.vid && s.look && !s.moved)) { s.fd = rectD(s, pos.x, pos.z); if (s.fd < (s.vid ? LOOK + 2 : LOOK)) near.push(s); } });
      near.sort(nearer);
      for (let i = 0; i < near.length; i++) {
        const s = near[i];
        if (s.vid) { if (i >= LOOK_N && !(tick - s.hot < 90) && s.fd > FOOT) back(V, s); else lock(V, s, s.fd >= FOOT); }
        else if (i < LOOK_N && (!V.ready || V.ready(s.type))) activate(V, s, s.fd >= FOOT);
      }
    }
    for (let i = live.length - 1; i >= 0; i--) if (live[i].glide) glide(V, live[i]);
    if (tick % 10 === 0) {
      // רכב אחר (של משימה, של השחקן) עומד על המקום — התפאורה מפנה לו אותו
      for (let n = 0; n < vlist.length; n++) {
        const v = vlist[n];
        if ((v.x - pos.x) ** 2 + (v.z - pos.z) ** 2 > 40000 || Math.abs(v.speed) > 1 || (v.driver === 'player' && FV.alt > 4)) continue;
        around(v.x, v.z, 7, (s) => { if (s.on && !s.vid && rectD(s, v.x, v.z) < 0.7) { show(s, false); s.gone = true; } });
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const s = live[i], g = V.get(s.vid);
        if (!g) { drop(s); s.gone = true; continue; }
        if (g.driver !== 'none') { lock(V, s, false); if (g.driver === 'player') { s.tv = s.vid; if (left) left.add(s.vid, ['car', s.x, s.z]); } drop(s); s.gone = true; continue; } // נכנסו אליה — מעכשיו רכב רגיל
        if (s.glide) continue;
        s.idle++;
        if (!s.p0 && s.idle > 1) s.p0 = [g.x, g.z, g.heading];
        if (!s.moved && s.p0 && (Math.hypot(g.x - s.p0[0], g.z - s.p0[1]) > 0.2 || Math.hypot(g.x - s.x, g.z - s.z) > 0.6 || Math.abs(Math.sin(g.heading - s.p0[2])) > 0.03 || g.damage > 0.01)) { s.moved = true; lock(V, s, false); }
        const d = Math.hypot(g.x - pos.x, g.z - pos.z);
        if (s.lx != null && Math.hypot(g.x - s.lx, g.z - s.lz) < 0.05) s.still++; else s.still = 0;
        s.lx = g.x; s.lz = g.z;
        if (s.moved && s.still > 18 && d > 5 && off(s, g) && free(s, g, vlist, pos)) s.glide = { t: 0, x: g.x, z: g.z, h: g.heading, dh: Math.atan2(Math.sin(s.h - g.heading), Math.cos(s.h - g.heading)) };
        else if (!s.moved && d > 10 && s.idle > 3 && !(tick - s.hot < 90)) back(V, s);
        else if (s.moved && d > REFILL) { V.despawn(s.vid); drop(s); s.gone = true; }
      }
    }
  }
  let shown = -1;
  const setDay = (day) => { const n = ((Math.floor(day) || 0) % LINEUPS + LINEUPS) % LINEUPS; if (n === shown) return; shown = n; for (const [d, it] of daily) set.setOff(it, d !== n); };
  setDay(1);
  return {
    step, park,
    setLeft(l) { left = l; },
    /** המקום ב-(x, z), ל-left.js: free — חוזר לשגרה, hold(vid) — ריק כל עוד vid קיים */
    spot(x, z) { let s = null; around(x, z, 2, (q) => { if (Math.abs(q.x - x) < 0.5 && Math.abs(q.z - z) < 0.5) s = q; }); return s && { free() { s.tv = null; s.gone = false; if (!s.vid && !s.held) show(s, s.r < fillAt(s.d, hourNow)); }, hold(vid) { s.tv = vid; s.gone = true; if (!s.vid) show(s, false); } }; },
    /** E ממרחק: כלי חונה שכבר מוצג בדגם המלא, עד r מ' מהדופן שלו (player — רק כשאין רכב אחר ואין משימה שמחכה) → vid | null */
    look(x, z, r = 3.2) { let id = null, b = r; for (const s of live) { const d = rectD(s, x, z); if (s.locked && d < b) { b = d; id = s.vid; } } return id; },
    /** התצוגה באולם של סוכנות הרכב לפי היום במשחק */
    setDay,
    // (r4-gfx-inside1) מול דלת שנכנסים בה בהליכה לא חונים: P — נקודות {x, z} על המעבר, r — המרחק מצד הרכב. מחזיר כמה מקומות בוטלו
    keepClear(P, r = 1.1) {
      let n = 0;
      for (const p of P) around(p.x, p.z, r + 4, (s) => { if (s.r < 2 && !s.vid && rectD(s, p.x, p.z) < r) { s.r = 2; show(s, false); n++; } });
      return n;
    },
    // (r8-life) אירוע ברחוב: המקום מתפנה עד שמחזירים אותו (hold false). מקום שכבר יש בו רכב אמיתי — false
    hold(s, on, now) { // now — חוזר מיד, גם ליד השחקן (אוטובוס שחנה כאן לעיניו: systems/depots)
      if (!on) { if (s.held) { s.held = false; s.gone = true; if (now) { s.gone = false; show(s, true); } } return true; }
      if (s.vid || s.tv || s.r >= 2) return false; // tv = רכב שהשחקן השאיר כאן (left.js)
      s.held = true; show(s, false); return true;
    },
    count: () => { let on = 0; for (const s of slots) if (s.on) on++; return { slots: slots.length, on, live: live.length }; },
  };
}
