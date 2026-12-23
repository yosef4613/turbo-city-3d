// (r4-gfx-streets) מכוניות חונות. המקומות — world.spawns.parked (היו בנתונים מההתחלה ואף מערכת לא ציירה אותם).
// הציור: פריטים ברשת התפאורה המשותפת (pull.js) — אפס קריאות ציור. מכונית חונה היא תפאורה בלבד עד הרגע שצריך אותה: רגע לפני
// שרכב של השחקן או ניידת פוגעים בה, או כשיוסף עומד צמוד אליה ברגל — אז היא מוחלפת ברכב אמיתי של vehicles (נדחפת, נפגעת,
// ואפשר להיכנס אליה). לא נגעו בה והתרחקו — חוזרת להיות תפאורה. התנועה לא רואה את התפאורה: החניה עם שני גלגלים על המדרכה,
// מחוץ לנתיב. מתמלאות ומתרוקנות לפי השעה והרובע — רק הרחק מהשחקן (בלי "קפיצות" לעין).
import * as THREE from 'three';
import { col, hash1 } from '../geo.js';
import { CURB_H, ROAD_LIFT, blueCurb } from '../roads.js';
import { CARS } from './parked_data.js';
import { CAR_TYPES, carPart } from './parked_kinds.js';

export const CLS_CAR = 7;
const IN = 0.45;                        // כמה מרכז הרכב בתוך הכביש מאבן השפה (חצי רוחב ~0.92 — הגלגל הימני על המדרכה)
const MIX = [['sedan', 18], ['hatch', 18], ['polo', 14], ['crossover', 15], ['suv', 11], ['minivan', 12], ['pickup', 5], ['turbo_taxi', 3], ['turbo_van', 2], ['turbo_pickup', 2]];
// כמה מהמקומות תפוסים: [בוקר-צהריים, ערב, לילה]
const FILL = { downtown: [0.78, 0.5, 0.25], marina: [0.5, 0.75, 0.35], suburbs: [0.38, 0.7, 0.85], sports: [0.5, 0.3, 0.06], default: [0.45, 0.6, 0.5] };
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function fillAt(d, h) {
  const F = FILL[d] || FILL.default;
  // 7–9 מתמלא ליום, 16–19 עובר לערב, 21–24 ללילה
  if (h < 12) return F[2] + (F[0] - F[2]) * sm(6.5, 9, h);
  return h < 20 ? F[0] + (F[1] - F[0]) * sm(16, 19, h) : F[1] + (F[2] - F[1]) * sm(21, 24, h);
}

export function buildParked({ world, net, env, set, kindOf, P, signalHeads = [] }) {
  // המקומות מהנתונים, ובנוסף שורות רצופות לאורך כל שפה כחולה-לבנה (כל 6.4 מ')
  const list = ((world.spawns && world.spawns.parked) || []).slice();
  for (const q of net.E) {
    const S = q.draw;
    if (q.e.cls !== 'street' || !S || S.length < 6 || q.struct || q.e.bridge) continue;
    for (const side of [-1, 1]) {
      if (!blueCurb(q, side)) continue;
      let i = 0;
      for (let s = S[2].s + 4; s < S[S.length - 3].s - 4; s += 6.4) {
        while (i < S.length - 2 && S[i + 1].s < s) i++;
        const a = S[i], b = S[i + 1], f = (s - a.s) / (b.s - a.s || 1), o = (q.hw - 1.4) * side;
        list.push({ x: a.x + (b.x - a.x) * f - a.tz * o, z: a.z + (b.z - a.z) * f + a.tx * o, heading: 0 });
      }
    }
  }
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
  const stops = ((world.bus && world.bus.loops) || []).flatMap((l) => l.stops || []);
  const near2 = (L, x, z, r) => L.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);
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
    const t = (() => { let r = hash1(id * 31 + 7) * tot; for (const m of MIX) { r -= m[1]; if (r <= 0) return m[0]; } return 'sedan'; })(), c = CARS[t];
    let x = p.x, z = p.z, h = p.heading, M;
    if (best && bd < 0) {
      const { q, i, t: f, a, b } = best;
      if (q.e.cls !== 'street' || !(q.sw >= 2.4) || q.struct || q.e.bridge) return no('סוג כביש');
      const S = q.draw, s = a.s + (b.s - a.s) * f;
      if (s < S[Math.min(2, S.length - 1)].s + 4 || s > S[Math.max(0, S.length - 3)].s - 4) return no('ליד צומת (אדום-לבן)');
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / L, tz = (b.z - a.z) / L, rx = -tz, rz = tx;
      const cx = a.x + (b.x - a.x) * f, cz = a.z + (b.z - a.z) * f, side = (p.x - cx) * rx + (p.z - cz) * rz > 0 ? 1 : -1, o = (q.hw - IN) * side;
      x = cx + rx * o; z = cz + rz * o;
      const fx = tx * side, fz = tz * side;               // נוסעים בימין: הצד הימני — עם כיוון הקו
      h = Math.atan2(fx, -fz);
      if (net.crossings && near2(net.crossings, x, z, 9)) return no('מעבר חצייה');
      if (near2(stops, x, z, 19)) return no('תחנת אוטובוס');
      if (near2(signalHeads, x, z, 6)) return no('רמזור');
      if (net.furnitureAt) for (const u of [-1.8, -0.6, 0.6, 1.8]) if (net.furnitureAt(x + fx * u + rx * side * 0.45, z + fz * u + rz * side * 0.45, 0.42)) return no('ריהוט / עץ / פנס');
      // לא בולטת לכביש אחר (עיקול חד, כביש מקביל, צומת): הפינות והאמצע רחוקים מכל קו אמצע
      for (const u of [-c.L / 2, 0, c.L / 2]) {
        const px = x + fx * u, pz = z + fz * u;
        for (const [q2, i2] of grid.get(Math.floor(px / C) * 100003 + Math.floor(pz / C)) || []) {
          const a2 = q2.draw[i2], b2 = q2.draw[i2 + 1], dx = b2.x - a2.x, dz = b2.z - a2.z, t2 = Math.max(0, Math.min(1, ((px - a2.x) * dx + (pz - a2.z) * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(a2.x + dx * t2 - px, a2.z + dz * t2 - pz) < q2.hw - IN - 0.15) return no('בולטת לכביש');
        }
      }
      // הגבהים: הגלגל הפנימי על הכביש, החיצוני על אבן השפה
      const Y = (u, w) => { const px = x + fx * u + rx * side * w, pz = z + fz * u + rz * side * w; return (FP && FP.yAt(px, pz)) ?? env.H(px, pz) + ROAD_LIFT; };
      const yi = (Y(1.4, -0.8) + Y(-1.4, -0.8)) / 2, yo = (Y(1.4, 0.4) + Y(-1.4, 0.4)) / 2 + CURB_H, dy = (Y(1.4, -0.5) - Y(-1.4, -0.5)) / 2.8;
      M = basis(x, (yi + yo) / 2, z, fx, dy, fz, Math.max(-0.09, Math.min(0.09, (yo - yi) / 1.6)));
    } else {
      const rd = env.roadDist ? env.roadDist(x, z) : null; // (הכביש המלא — גם בתוך צמתים, שם הרצועה עצמה חתוכה)
      if ((best && bd < 1.2) || (rd && rd.dist < 1.2)) return no('שפת כביש');
      const fx = Math.sin(h), fz = -Math.cos(h), Y = (u, w) => env.H(x + fx * u - fz * w, z + fz * u + fx * w);
      M = basis(x, env.H(x, z) + (d === 'sports' ? 0.09 : 0.1), z, fx, (Y(1.4, 0) - Y(-1.4, 0)) / 2.8, fz, (Y(0, 0.8) - Y(0, -0.8)) / 1.6);
    }
    if (near2(world.poi || [], x, z, 11)) return no('מקום במפה');
    if (taken.some((o) => Math.abs(o.x - x) < 8 && Math.abs(o.z - z) < 8 && Math.hypot(o.x - x, o.z - z) < 2.55 + (Math.abs(Math.sin(o.h - h)) < 0.3 && Math.abs((o.x - x) * Math.sin(h) - (o.z - z) * Math.cos(h)) > 2 ? 2.9 : 0))) return no('צפוף');
    const hex = c.col[Math.floor(hash1(id * 17 + 3) * c.col.length)];
    const k = kindOf('parked:' + t, () => carPart(t, true, P));
    if (set.lod[k] == null) set.setLod(k, kindOf('parked-far:' + t, () => carPart(t, false, P)), 42);
    const s = { id, x, z, h, type: t, hex, L: c.L / 2, W: c.W / 2, d: best && bd >= 0 && d === 'sports' ? 'sports' : d, r: hash1(id * 53 + 11), item: set.add(k, M, col(hex), CLS_CAR, true), on: true, vid: null, gone: false };
    slots.push(s); taken.push(s);
    if (best && bd < 0) st.street++; else st.lot++;
  });
  st.slots = slots.length;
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
    for (let n = 0; n < 24; n++) {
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
