// (r4-gfx-streets) מכוניות חונות. המקומות — world.spawns.parked (היו בנתונים מההתחלה ואף מערכת לא ציירה אותם).
// הציור: פריטים ברשת התפאורה המשותפת (pull.js) — אפס קריאות ציור. מכונית חונה היא תפאורה בלבד עד הרגע שצריך אותה: רגע לפני
// שרכב של השחקן או ניידת פוגעים בה, או כשיוסף עומד צמוד אליה ברגל — אז היא מוחלפת ברכב אמיתי של vehicles (נדחפת, נפגעת,
// ואפשר להיכנס אליה). לא נגעו בה והתרחקו — חוזרת להיות תפאורה. ברחוב חונים רק במקומות המסומנים, כולם על הכביש
// (roads.js: parkBays). התנועה לא רואה את התפאורה: ליד שורת חניה הנתיב שלה זז לאמצע (shared/parking.js). מתמלאות ומתרוקנות לפי השעה והרובע — רק הרחק מהשחקן (בלי "קפיצות" לעין).
import * as THREE from 'three';
import { col, hash1 } from '../geo.js';
import { ROAD_LIFT } from '../roads.js';
import { BAY_L, BAY_W } from '../../../shared/parking.js';
import { CARS } from './parked_data.js';
import { CAR_TYPES, carPart, showPart } from './parked_kinds.js';

export const CLS_CAR = 7;
const CURB = 0.16;                      // המרחק בין צד הרכב לאבן השפה
export const MIX = [['sedan', 10], ['hatch', 10], ['polo', 9], ['crossover', 9], ['suv', 8], ['minivan', 8], ['pickup', 5], ['ev', 7], ['luxury', 5], ['jeep', 6], ['micro', 6], ['workpickup', 4], ['oldpickup', 3], ['sport', 3], ['turbo_taxi', 3], ['turbo_van', 2], ['turbo_pickup', 2]];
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
  // ברחוב — המקומות המסומנים על הכביש; בחניונים ובחצרות — המקומות מהנתונים (world.spawns.parked)
  const list = (net.bays || []).map((b) => ({ x: b.x, z: b.z, heading: 0, bay: b })).concat((world.spawns && world.spawns.parked) || [], SERVICE);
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
  // נקודה מהרשימה במרחק קטן מ-r (עד 16 מ') — לפי תאים של 16 מ', נבנים פעם אחת לכל רשימה (r5-cpu: היה מעבר על הכול לכל מקום חניה)
  const G2 = new Map(), key2 = (i, j) => i * 100003 + j;
  const near2 = (L, x, z, r) => {
    let g = G2.get(L);
    if (!g) { G2.set(L, (g = new Map())); for (const p of L) { const k = key2(Math.floor(p.x / 16), Math.floor(p.z / 16)), l = g.get(k); if (l) l.push(p); else g.set(k, [p]); } }
    const i0 = Math.floor(x / 16), j0 = Math.floor(z / 16);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const l = g.get(key2(i, j)); if (l) for (const p of l) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) return true; }
    return false;
  };
  const near8 = new Map(); // המקומות שכבר נתפסו, לפי תאים של 8 מ'
  const tight = (x, z, h) => {
    const i0 = Math.floor(x / 8), j0 = Math.floor(z / 8);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const l = near8.get(key2(i, j)); if (l) for (const o of l) if (Math.abs(o.x - x) < 8 && Math.abs(o.z - z) < 8 && Math.hypot(o.x - x, o.z - z) < 2.55 + (Math.abs(Math.sin(o.h - h)) < 0.3 && Math.abs((o.x - x) * Math.sin(h) - (o.z - z) * Math.cos(h)) > 2 ? 2.9 : 0)) return true; }
    return false;
  };
  const pre = env.parkedParts || null; // הדגמים שנבנו ב-Worker (parked_job.js); סוג שאין שם — נבנה כאן
  const tot = MIX.reduce((s, m) => s + m[1], 0);
  const taken = [];
  list.forEach((p, id) => {
    const d = env.district(p.x, p.z);
    if (d === 'port_airport') return no('שדה התעופה (מצייר בעצמו)');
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
    let x = p.x, z = p.z, h = p.heading, M;
    if (p.bay) {
      const { q, side, fx, fz } = p.bay, rx = -fz, rz = fx;            // ימינה מהרכב — אל המדרכה (נוסעים בימין: חונים עם כיוון הנסיעה)
      // קרוב לשפה, ולא כולן בדיוק באותו קו: עד 8 ס"מ הצידה ועד הרווח שנשאר במקום לאורך
      const wob = hash1(id * 41 + 5), o = q.hw - BAY_W / 2, out = q.hw - CURB - c.W / 2 - wob * 0.08 - o, along = (hash1(id * 43 + 9) - 0.5) * Math.max(0, Math.min(0.7, BAY_L - c.L - 0.5));
      x += rx * out + fx * along; z += rz * out + fz * along;
      h = Math.atan2(fx, -fz);
      if (c.L > BAY_L - 0.3) return no('ארוכה מהמקום');
      if (net.crossings && near2(net.crossings, x, z, 9)) return no('מעבר חצייה');
      if (near2(signalHeads, x, z, 5)) return no('רמזור');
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
    if (near2(world.poi || [], x, z, p.bay ? 9 : 11)) return no('מקום במפה');
    if (!p.bay && tight(x, z, h)) return no('צפוף');
    const hex = c.col[Math.floor(hash1(id * 17 + 3) * c.col.length)];
    const k = kindOf('parked:' + t, () => (pre && pre[t] ? [pre[t].near] : carPart(t, true, P)));
    if (set.lod[k] == null) set.setLod(k, kindOf('parked-far:' + t, () => (pre && pre[t] ? [pre[t].far] : carPart(t, false, P))), 42);
    const s = { id, x, z, h, type: t, hex, L: c.L / 2, W: c.W / 2, d: p.bay && d === 'sports' ? 'default' : d, r: p.type ? -1 : hash1(id * 53 + 11), item: set.add(k, M, col(hex), CLS_CAR, true), on: true, vid: null, gone: false };
    slots.push(s); taken.push(s);
    { const k8 = key2(Math.floor(x / 8), Math.floor(z / 8)), l = near8.get(k8); if (l) l.push(s); else near8.set(k8, [s]); }
    if (p.bay) st.street++; else st.lot++;
  });
  st.slots = slots.length;
  // רכבי התצוגה שמאחורי חלונות הראווה (landmarks.js: vitrine) — תפאורה בלבד: לא נפגעים ולא נכנסים אליהם
  for (const s of env.showCars || []) {
    const id = s.type + s.hex, k = kindOf('show:' + id, () => showPart(s.type, s.hex, true, P));
    if (set.lod[k] == null) set.setLod(k, kindOf('show-far:' + id, () => showPart(s.type, s.hex, false, P)), 30);
    set.add(k, basis(s.x, s.y, s.z, Math.sin(s.h), 0, -Math.cos(s.h), 0), null, CLS_CAR, false);
  }
  return { slots, st, ...runtime(slots, set, env) };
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
function runtime(slots, set) {
  const G = 48, grid = new Map(), live = [];
  slots.forEach((s) => { const k = Math.floor(s.x / G) * 4096 + Math.floor(s.z / G), l = grid.get(k); if (l) l.push(s); else grid.set(k, [s]); });
  let cur = 0, tick = 0, inited = false;
  const show = (s, on) => { if (s.on !== on) { s.on = on; set.setOff(s.item, !on); } };
  // המרחק ממלבן הרכב
  const rectD = (s, x, z) => { const dx = x - s.x, dz = z - s.z, S = Math.sin(s.h), Co = Math.cos(s.h); return Math.hypot(Math.max(0, Math.abs(dx * S - dz * Co) - s.L), Math.max(0, Math.abs(dx * Co + dz * S) - s.W)); };
  const around = (x, z, r, fn) => { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const l = grid.get(i * 4096 + j); if (l) for (let k = 0; k < l.length; k++) fn(l[k]); } };
  function activate(V, s) {
    if (s.vid || !s.on) return;
    if (live.length >= MAX_LIVE) { const o = live.find((q) => !q.moved && q.idle > 2); if (o) back(V, o); }
    const vid = V.spawn(s.type, { x: s.x, z: s.z, heading: s.h }, { driver: 'none', color: s.hex });
    if (!vid) return;
    s.vid = vid; s.moved = false; s.idle = 0; s.p0 = null; show(s, false); live.push(s);
  }
  const drop = (s) => { const i = live.indexOf(s); if (i >= 0) live.splice(i, 1); s.vid = null; };
  // לא נגעו בה — חוזרת לתפאורה
  function back(V, s) { V.despawn(s.vid); drop(s); show(s, true); }
  let want = null;
  // נקרא כל 2 צעדי סימולציה (city update)
  function step({ V, vlist, pos, foot, hour }) {
    tick++;
    if (!slots.length || !pos) return;
    if (!inited) { inited = true; for (const s of slots) show(s, s.r < fillAt(s.d, hour)); }
    // שעות: כמה מקומות בכל צעד, רק רחוק מהשחקן
    for (let n = 0; n < 8; n++) {
      const s = slots[cur = (cur + 1) % slots.length];
      if (s.vid || (s.x - pos.x) ** 2 + (s.z - pos.z) ** 2 < REFILL * REFILL) continue;
      show(s, s.r < fillAt(s.d, hour)); s.gone = false;
    }
    for (let n = 0; n < vlist.length; n++) {
      const v = vlist[n];
      const mine = v.driver === 'player', pol = v.type === 'police' && v.driver === 'ai';
      if (!mine && !pol) continue;
      if (Math.abs(v.speed) < 0.6 || (v.x - pos.x) ** 2 + (v.z - pos.z) ** 2 > 14400) continue;
      // ארבע נקודות לאורך הדרך של ~0.4 שניות הקרובות, עם חצי רוחב הרכב ומרווח להחלקה
      const S = Math.sin(v.heading) * Math.sign(v.speed), Co = -Math.cos(v.heading) * Math.sign(v.speed), far = 2.4 + Math.abs(v.speed) * 0.4;
      around(v.x + S * far * 0.5, v.z + Co * far * 0.5, far * 0.5 + 4, (s) => {
        if (!s.on || s.vid) return;
        for (let k = 0; k <= 4; k++) { const e = -1.6 + ((far + 1.6) * k) / 4; if (rectD(s, v.x + S * e, v.z + Co * e) < 1.3) { activate(V, s); return; } }
      });
    }
    if (foot) {
      want = null; let bd = FOOT;
      around(pos.x, pos.z, 5, (s) => { if (s.on && !s.vid) { const d = rectD(s, pos.x, pos.z); if (d < bd) { bd = d; want = s; } } });
      if (want) activate(V, want);
    }
    if (tick % 10 === 0) {
      // רכב אחר (של משימה, של השחקן) עומד על המקום — התפאורה מפנה לו אותו
      for (let n = 0; n < vlist.length; n++) {
        const v = vlist[n];
        if ((v.x - pos.x) ** 2 + (v.z - pos.z) ** 2 > 40000 || Math.abs(v.speed) > 1) continue;
        around(v.x, v.z, 6, (s) => { if (s.on && !s.vid && rectD(s, v.x, v.z) < 0.7) { show(s, false); s.gone = true; } });
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const s = live[i], g = V.get(s.vid);
        if (!g) { drop(s); s.gone = true; continue; }
        if (g.driver !== 'none') { drop(s); s.gone = true; continue; } // נכנסו אליה — מעכשיו רכב רגיל
        s.idle++;
        if (!s.p0 && s.idle > 1) s.p0 = [g.x, g.z, g.heading];
        if (!s.moved && s.p0 && (Math.hypot(g.x - s.p0[0], g.z - s.p0[1]) > 0.2 || Math.hypot(g.x - s.x, g.z - s.z) > 0.6 || Math.abs(Math.sin(g.heading - s.p0[2])) > 0.03 || g.damage > 0.01)) s.moved = true;
        const d = Math.hypot(g.x - pos.x, g.z - pos.z);
        if (!s.moved && d > 10 && s.idle > 3) back(V, s);
        else if (s.moved && d > REFILL) { V.despawn(s.vid); drop(s); s.gone = true; }
      }
    }
  }
  return {
    step,
    // (r4-gfx-inside1) מול דלת שנכנסים בה בהליכה לא חונים: P — נקודות {x, z} על המעבר, r — המרחק מצד הרכב. מחזיר כמה מקומות בוטלו
    keepClear(P, r = 1.1) {
      let n = 0;
      for (const p of P) around(p.x, p.z, r + 4, (s) => { if (s.r < 2 && !s.vid && rectD(s, p.x, p.z) < r) { s.r = 2; show(s, false); n++; } });
      return n;
    },
    count: () => { let on = 0; for (const s of slots) if (s.on) on++; return { slots: slots.length, on, live: live.length }; },
  };
}
