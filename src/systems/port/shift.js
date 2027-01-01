// הנמל — משמרות השחקן: החיבור בין העבודה (missions/jobs/port.js) לפנקס המכולות (sim.js), לציור (view.js) וליעדים (road.js).
// כל דבר קורה בעולם: המנוף שהשחקן מפעיל הוא אחד ממנופי הנמל, ומבצע את אותן עבודות שהתור שלו היה עושה לבד; המכולה שעל
// המשאית היא רשומה מהפנקס. ביטול בכל רגע: המנוף חוזר לאוטומט באמצע אותה עבודה (c.job / c.ph),
// ומכולה שעוד לא הגיעה לשחקן חוזרת לערימה. בלי מצב שנשמר בקובץ השמירה — המשמרת עצמה לא נשמרת.
//   PORT.shift = { haul(), crane(kind, k), marks(shape, list), scan(n), bestSts(n) }
import * as THREE from 'three';
import * as M from './mesh.js';
import { TR } from './trailer.js';
import { PORT } from '../../shared/portstate.js';
import { ROWS, BAYS, BAY_Z, BAY_D, TIERS, RTG, RTG_ZONE, LANE_OUT, BOX_H, bayZ, at } from './plan.js';
import { TRAILER_Y } from './sim.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DECK = M.CONT_DECK;
export const PAD_COL = { go: new THREE.Color('#ffc814'), ok: new THREE.Color('#38d26a'), bad: new THREE.Color('#ff5a3c') };

// ---------- צורות קטנות (קופסאות עם הצללה לפי הפאה) לשכבה המשותפת — בלי קריאת ציור משלהן ----------
function boxesGeo(list) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [w, h, l, x, y, z, hex, ry = 0] of list) {
    const g = new THREE.BoxGeometry(w, h, l).toNonIndexed();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const p = g.attributes.position, n = g.attributes.normal;
    c.set(hex);
    for (let i = 0; i < p.count; i++) {
      const ny = n.getY(i), k = ny > 0.5 ? 1 : ny < -0.5 ? 0.45 : Math.abs(n.getX(i)) > 0.5 ? 0.84 : 0.72;
      P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), ny, n.getZ(i)); C.push(c.r * k, c.g * k, c.b * k);
    }
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const rim = (w, l, t = 0.16, h = 0.04) => [[t, h, l, -w / 2, 0, 0, '#fff'], [t, h, l, w / 2, 0, 0, '#fff'], [w + t, h, t, 0, 0, -l / 2, '#fff'], [w + t, h, t, 0, 0, l / 2, '#fff']];
const arrow = (z, s = 1) => [[0.22 * s, 0.04, 2 * s, 0, 0, z + 0.4 * s, '#fff'], [0.22 * s, 0.04, 1.2 * s, -0.36 * s, 0, z - 0.62 * s, '#fff', -0.72], [0.22 * s, 0.04, 1.2 * s, 0.36 * s, 0, z - 0.62 * s, '#fff', 0.72]];
const SHAPES = {
  padTruck: { g: () => boxesGeo([...rim(3.3, 9.4), ...arrow(0, 1.2)]) },
  padCar: { g: () => boxesGeo([...rim(2.3, 5.1, 0.14), ...arrow(0, 0.8)]) }, // מגרש היבוא (r9-import)
  padPallet: { g: () => boxesGeo([...rim(1.5, 1.7, 0.12), ...arrow(-0.05, 0.42)]) },
  frame12: { g: () => boxesGeo(rim(2.52, 12.27, 0.14, 0.1)) },
  frame6: { g: () => boxesGeo(rim(2.52, 6.14, 0.14, 0.1)) },
};

export function createShift({ ctx, sim, road, groundAt }) {
  const V = () => ctx.api('vehicles');
  const S = sim.S;
  const ids = {};
  let built = false;               // לכל היותר צורה חדשה אחת בפריים
  const draws = new Set();         // מי שמצייר עכשיו (haul / crane / marks / unload) — רק בזמן משמרת
  const shape = (K, name) => {
    if (ids[name] !== undefined) return ids[name];
    if (built) return -1;
    built = true;
    const d = SHAPES[name], g = d.g();
    ids[name] = K.F.shape([{ g, tint: 1, glow: 4 }]); // הצבע מהמופע, מואר תמיד
    g.dispose();
    return ids[name];
  };
  const sfx = (id, x, y, z, volume = 0.8) => { try { ctx.api('audio').play(id, { volume, x, y, z }); } catch { /* */ } };

  // ---------- מכולות על הדרך: פריקה במחסן (דלת) — מלגזת מכולות יוצאת מהדלת, לוקחת, ונסוגה פנימה ----------
  // n — המרחק של המלגזה ממרכז המכולה, up — ראש התופסן ביחס לראש המכולה שעל המשאית
  const EXT = 4.2, GRAB = EXT + 2.4;
  const UK = [[0, 21, 0.9], [5.5, GRAB, 0.9], [7.4, GRAB, 0], [8.6, GRAB, 0], [10.6, GRAB, 1], [12.6, GRAB + 3.2, 1], [14.4, GRAB + 3.6, -1.0], [19.5, 23, -1.0]];
  let un = null;
  function unloadStart(D, t) {
    const zc = D.face + DOOR_Z, u = { D, t: 0, truck: t, box: null, x: D.d1, z: 0, h: Math.PI, ext: EXT, gy: 0, top: 0, bx: D.d1, bz: 0, zc };
    un = u; draws.add(drawUnload);
    return u;
  }
  function unloadStep(dt) {
    const u = un;
    if (!u) return;
    u.t += dt;
    let i = 0; while (i < UK.length - 2 && UK[i + 1][0] <= u.t) i++;
    const a = UK[i], b = UK[i + 1], f = clamp((u.t - a[0]) / (b[0] - a[0]), 0, 1), e = f * f * (3 - 2 * f);
    const n = a[1] + (b[1] - a[1]) * e, up = a[2] + (b[2] - a[2]) * e;
    u.z = u.zc - n; u.bz = u.z + GRAB; u.gy = groundAt(u.x, Math.max(u.z, u.D.face + 1)); u.top = DECK.y + 2.59 + up;
    if (!u.box && u.t > 8 && u.t < 9 && u.truck && u.truck.cargo) {
      u.box = u.truck.cargo; u.truck.cargo = null; u.box.truck = null; u.truck = null;
      sim.stage(u.box, 'stacker'); sfx('clank', u.x, 3, u.zc);
    }
    if (u.box) { const q = u.box; q.x = u.bx; q.z = u.bz; q.h = u.h + Math.PI / 2; q.y = u.gy + u.top - 2.59; }
    if (u.t >= 19.5) { if (u.box) sim.kill(u.box); un = null; draws.delete(drawUnload); }
  }
  function drawUnload(K) {
    if (!un) return;
    K.stacker(un);
    K.put(K.sh.door, un.D.d1, groundAt(un.D.d1, un.D.face + 1), un.D.face + 0.14, 0, undefined, 1.5, 1.12, 1); // הדלת הרחבה פתוחה
  }
  const DOOR_Z = 6.4; // מרכז המשאית מקיר המחסן

  // ---------- הובלה: המשאית של השחקן ----------
  // heavy — ראש תורן עם נגרר ומכולת 40: עוצרים כך שהנגרר (ולא הקבינה) מתחת למנוף, ופורקים לאורך המרכז הלוגיסטי מול הדלת הרחבה
  function haul(heavy = false) {
    const cls = heavy ? 'semi' : 'cont', list = () => (!road.ready() ? null : road.legs ? road.legs.get(cls) : road.dests) || [], cz = () => (heavy ? (list()[0] ? list()[0].leg.cz : 7) : DECK.z), cy = heavy ? TR.y : DECK.y;
    const rig = () => (t.vid ? road.rigs.get(t.vid) : null);
    const bx = (k) => { const r = heavy && rig(); return r && r.hx < 1e8 ? (k ? r.hz + Math.cos(r.th) * TR.z : r.hx - Math.sin(r.th) * TR.z) : k ? t.z + Math.cos(t.h) * cz() : t.x - Math.sin(t.h) * cz(); };
    const t = { id: 'player', vid: null, x: 0, z: 0, h: 0, v: 0, cargo: null };
    let req = null, dest = null, box = null, L = null, pad = null, leg = null, held = null;
    const _v = {};
    const okAt = (q, lat = 0.95, lon = 1.1, ang = 0.17) => {
      const dx = t.x - q.x, dz = t.z - q.z, fx = Math.sin(q.h), fz = -Math.cos(q.h);
      const al = dx * fx + dz * fz, la = -dx * fz + dz * fx, da = wrap(t.h - q.h);
      const r = heavy && rig(), fold = r ? wrap(r.th - t.h) : 0; // הנגרר עוד לא התיישר
      return { al, la, da: Math.abs(fold) > 0.2 && Math.abs(da) < ang ? 1 : da, fold, d: Math.hypot(dx, dz), ok: Math.abs(fold) < 0.2 && Math.abs(la) < lat && Math.abs(al) < lon && Math.abs(da) < ang, v: Math.abs(t.v) };
    };
    const stopAt = () => ({ x: LANE_OUT, z: req.z - cz(), h: 0 });
    const destStop = () => {
      const D = dest.D; if (D.kind === 'air') return { x: D.x - cz(), z: D.z, h: 1.5 * Math.PI }; // מתחת למנוף החצר של שדה התעופה, פונים מערבה
      if (D.kind === 'yard') return { x: D.x, z: D.z, h: Math.atan2(D.ux, -D.uz) };
      // לאורך המחסן עומדים לשני הכיוונים: ה-GPS מגיע לפעמים מהצד השני, ופנייה לאחור עם משאית ברחוב הזה כמעט בלתי אפשרית
      const s = Math.sin(t.h) > 0 ? 1 : -1;
      return { x: D.kind === 'bay' ? D.x + s * cz() : D.d1 + s * DECK.z, z: D.face + DOOR_Z, h: s * Math.PI / 2 };
    };
    const api = {
      t, get box() { return box; }, get dest() { return dest ? dest.D : null; }, get req() { return !!req; }, get loading() { return !!L; },
      dests: () => (road.ready() ? list().map((d) => ({ id: d.D.id, name: d.D.name, go: d.go.s1 - d.go.s0, back: d.back.s1 - d.back.s0 })) : []),
      /** הזמנה: מכולה אמיתית מהערימה (ננעלת עד שנטענת או מבוטלת) → { num, ci } | null */
      order(id) {
        if (req) return box;
        dest = list().find((d) => d.D.id === id) || list()[0];
        if (!dest) return null;
        req = heavy ? sim.requestRoad('40', 2738) : sim.requestRoad(); if (req) road.setRoom(11);
        const f = req && sim.find(req.num);
        box = f ? f.b : null;
        return box;
      },
      bind(vid) { t.vid = vid; },
      stopAt, destStop, at: okAt,
      pad(q) { pad = q; },
      /** המנוף מתחיל להביא את המכולה; מניח רק כשהמשאית עומדת על הסימון */
      load() {
        if (L || !req) return;
        const q = stopAt();
        L = { cell: null };
        const me = L, y0 = groundAt(LANE_OUT, q.z) + cy;
        req.load({
          get x() { return me.cell ? me.cell.x : bx(0); },
          get z() { return me.cell ? me.cell.z : bx(1); },
          get y() { return me.cell ? sim.cellY(me.cell, me.cell.us.length) : y0; },
          ready: () => !!me.cell || (okAt(q).ok && Math.abs(t.v) < 0.12),
          got(u) {
            if (me.cell) { me.cell.rsv--; sim.place(u, me.cell); return; } // בוטל בדרך — המכולה חזרה לערימה
            t.cargo = u; u.truck = t; req = null; L = null; road.setRoom(0); sfx('clank', t.x, 2, t.z);
          },
        });
      },
      /** פריקה ביעד: המשאית נעצרת בדיוק על המקום, ומלגזת המכולות לוקחת. מחזיר false כשהמקום עוד תפוס */
      unload() {
        if (leg) return true;
        const D = dest.D;
        if (D.kind === 'air') { const q = PORT.airCargo && PORT.airCargo.truckIn(D.x); if (!q) return false; leg = { air: 1, t: 0 }; const y = groundAt(D.x, D.z) + cy; q.run(t.cargo, { get x() { return bx(0); }, get z() { return bx(1); }, y, ready: () => true, gone() { t.cargo.truck = null; t.cargo = null; sfx('clank', D.x, 3, D.z); } }); } else if (D.kind === 'yard' || D.kind === 'bay') { const st = dest.leg.st || dest.leg.bay; if (!st || st.t >= 0) return false; st.t = 0; st.truck = t; leg = { st }; } else { if (un) return false; leg = { un: unloadStart(D, t) }; }
        held = { t: 0, x: t.x, z: t.z, h: t.h, q: destStop() };
        return true;
      },
      /** 'work' | 'done' */
      unloading() {
        if (!leg) return null;
        if (t.cargo) return 'work';
        if (leg.air) { leg.t += 1 / 60; if (leg.t < 2.5) return 'work'; if (held) { held = null; V().carry(t.vid, null); } return 'done'; }
        const T = leg.st ? leg.st.t : leg.un.t;
        if (T < (heavy ? 14 : 12.4) && T >= 0) return 'work'; // עד שהמלגזה התרחקה עם המכולה
        if (held) { held = null; V().carry(t.vid, null); }
        return 'done';
      },
      step(dt) {
        const v = t.vid ? V().getInto(t.vid, _v) : null;
        if (v) { t.x = v.x; t.z = v.z; t.h = v.heading; t.v = v.speed || 0; }
        if (held && v) { // עומדים בזמן הפריקה: מתיישרים בעדינות על המקום המדויק
          held.t = Math.min(1.6, held.t + dt);
          const k = held.t / 1.6, e = k * k * (3 - 2 * k), q = held.q;
          V().carry(t.vid, { x: held.x + (q.x - held.x) * e, z: held.z + (q.z - held.z) * e, heading: held.h + wrap(q.h - held.h) * e, speed: 0 }, dt);
        }
        const u = t.cargo;
        if (u) { const r = heavy && rig(); u.x = bx(0); u.z = bx(1); u.h = r ? r.th : t.h; u.y = groundAt(t.x, t.z) + cy; if (r) { r.cargo = u; r.own = t; } }
        else if (heavy) { const r = rig(); if (r && r.own === t) { r.cargo = null; r.own = null; } } // הנגרר והמכולה מצוירים ב-view.js, לפי rigs
      },
      /** סוף / ביטול בכל מצב: הכול חוזר לפנקס */
      end() {
        draws.delete(draw); road.setRoom(0);
        if (held) { held = null; try { V().carry(t.vid, null); } catch { /* */ } }
        if (req && !L) req.cancel();
        if (L && !t.cargo) { // המנוף כבר בדרך עם המכולה (או אל המכולה): מניח אותה במקום פנוי בערימה
          const z = box && box.u ? box.u.z : bayZ(2), b = clamp(Math.round((z - BAY_Z) / BAY_D), 0, BAYS - 1);
          L.cell = freeCell(RTG_ZONE.find((q) => b >= q[0] && b <= q[1]));
          L.cell.rsv++;
          for (const c of sim.rtg) if (c.cargo && c.cargo.boxes.includes(box) && c.ph > 4) { c.ph = 4; c.w = 0; } // קודם מעלים, ואז נוסעים
        }
        if (leg && leg.st && leg.st.truck === t) leg.st.truck = null;
        if (leg && leg.un && leg.un.truck === t) leg.un.truck = null;
        if (heavy) { const r = rig(); if (r && r.own === t) { r.cargo = null; r.own = null; } }
        if (t.cargo) { t.cargo.truck = null; sim.kill(t.cargo); t.cargo = null; }
        req = null; L = null; leg = null;
      },
      snapshot: () => ({ num: box ? box.num : null, cargo: t.cargo ? t.cargo.boxes[0].num : null, req: !!req, loading: !!L, dest: dest ? dest.D.id : null }),
    };
    const _o = new THREE.Matrix4(), _u = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1);
    function draw(K) {
      if (pad) K.put(shape(K, 'padTruck'), pad.x, groundAt(pad.x, pad.z) + 0.1, pad.z, pad.h, pad.ok ? PAD_COL.ok : PAD_COL.go);
      if (!t.vid || !t.cargo || heavy) return;
      const o = V().object3d(t.vid);
      if (!o) return;
      _o.compose(o.position, o.quaternion, _s); _u.makeTranslation(0, DECK.y, DECK.z).premultiply(_o);
      for (const b of t.cargo.boxes) K.drawBox(b, _u);
    }
    draw.at = () => t;
    draws.add(draw);
    return api;
  }
  function freeCell(zone) { // כמו sim.freeCell, ותמיד מוצא (הנמוך ביותר) — לא משאירים מכולה באוויר
    const c = sim.freeCell(zone);
    if (c) return c;
    let best = null;
    for (let b = zone[0]; b <= zone[1]; b++) for (const q of S.cells[b]) if (!q.lock && (!best || q.us.length + q.rsv < best.us.length + best.rsv)) best = q;
    return best || S.cells[zone[0]][0];
  }

  // ---------- מנוף ביד השחקן ----------
  const lenOf = (u) => (u && u.boxes.length === 1 && u.boxes[0].len < 9 ? 6.06 : 12.19);
  // הגובה הגבוה ביותר מתחת למלבן (x ± hx, z ± hz): מכולות, נגררים, משאיות, סיפון. skip — היחידה שעל התופסן
  function floorAt(x, z, hx, hz, skip) {
    let y = groundAt(x, z) + 0.02;
    const hit = (bx, bz, wx, wz, top) => { if (top > y && Math.abs(bx - x) < hx + wx && Math.abs(bz - z) < hz + wz) y = top; };
    if (x > ROWS[0] - 5 && x < ROWS[3] + 5) for (let b = 0; b < BAYS; b++) {
      if (Math.abs(BAY_Z + b * BAY_D - z) > 13) continue;
      for (const c of S.cells[b]) for (const u of c.us) if (u !== skip) for (const q of u.boxes) hit(u.x, u.z + q.oz, 1.22, q.len / 2, u.y + BOX_H);
    }
    for (const t of S.tractors) {
      if (Math.abs(t.x - x) > 14 || Math.abs(t.z - z) > 22) continue;
      const c = Math.abs(Math.cos(t.th)), s = Math.abs(Math.sin(t.th)), g = t.gy || 0;
      hit(t.x - Math.sin(t.th) * 5.55, t.z + Math.cos(t.th) * 5.55, 1.2 * c + 6.2 * s, 6.2 * c + 1.2 * s, g + TRAILER_Y + (t.cargo && t.cargo !== skip ? BOX_H : 0));
      hit(t.x + Math.sin(t.h) * 2.6, t.z - Math.cos(t.h) * 2.6, 1.2 * c + 1.5 * s, 1.5 * c + 1.2 * s, g + 3.1);
    }
    if (road.ready()) for (const t of road.trucks) {
      if (t.hid || Math.abs(t.x - x) > 9 || Math.abs(t.z - z) > 14) continue;
      const c = Math.abs(Math.cos(t.h)), s = Math.abs(Math.sin(t.h)), g = groundAt(t.x, t.z);
      hit(t.x - Math.sin(t.h) * DECK.z, t.z + Math.cos(t.h) * DECK.z, 1.2 * c + 3 * s, 3 * c + 1.2 * s, g + DECK.y + (t.cargo && t.cargo !== skip ? BOX_H : 0));
      hit(t.x + Math.sin(t.h) * 3.2, t.z - Math.cos(t.h) * 3.2, 1.2 * c + s, c + 1.2 * s, g + 3);
    }
    const sh = S.ship && S.ship.sh, load = sh && S.loads.get(sh);
    if (load && load.length) {
      const B = (sh.obj && sh.obj.userData.info && sh.obj.userData.info.B) || 24;
      if (Math.abs(x - sh.x) < B / 2 + hx) {
        let on = false, top = 0;
        for (let i = 0; i < load.length; i++) {
          const sl = sh.obj.userData.liveSlots[i], p = sim.shipPoint(sl);
          top = Math.max(top, p.y + BOX_H);
          if (Math.abs(p.x - x) < 0.75 && Math.abs(p.z - z) < 1.5) { on = true; const q = load[i] && load[i] !== skip ? p.y + BOX_H : p.y; if (q > y) y = q; }
        }
        if (!on && top > y) y = top; // מסביב למקומות החיים עומדות מכולות קבועות
      }
    }
    return y;
  }
  // ציר ביד: המהירות נשלטת, התאוצה מוגבלת כמו באוטומט
  function drive(c, k, want, acc, dt) { const vk = 'v' + k; c[vk] += clamp(want - c[vk], -acc * dt, acc * dt); return c[vk] * dt; }

  /** kind: 'rtg' | 'sts'. כל העבודות — של הפנקס: מה שהתור של המנוף היה עושה לבד, וכשאין — סידור הערימה */
  function crane(kind, k) {
    const c = kind === 'sts' ? sim.sts[k] : sim.rtg[k];
    if (!c) return null;
    let idle = 0, bump = 0, bumpT = 0, snap = null, on = false, ended = false;
    const lim = kind === 'rtg' ? { a0: bayZ(c.zone[0]) - 3.4, a1: bayZ(c.zone[1]) + 3.4, b0: 1221.6, b1: 1242.4 } : { a0: c.z0 - 6, a1: c.z0 + 6, b0: 1166, b1: 1217 };
    const railY = kind === 'rtg' ? sim.gy + RTG.h : c.y0 + 30;
    // לכביש לוקחים מכולת 20 אחת מהזוג (j.can — sim.requestRoad): התופסן קצר, אחרת הוא נתקע בערימה של המפרץ השכן
    const span = () => (c.cargo ? lenOf(c.cargo) : c.job && c.job.can ? 6.06 : lenOf(c.job && c.job.u));
    const half = () => span() / 2;
    const bayOf = (z) => Math.round((z - BAY_Z) / BAY_D) + 1;
    function label(j) { // j.out — מהערימה לגורר; j.tr בלי out — מהגורר לערימה; בלי גורר — למשאית כביש; own — סידור
      const held = c.cargo && j.can ? true : c.cargo === j.u, z = held ? 0 : j.from().a - j.u.z;
      const b = (c.cargo || j.u).boxes.slice().sort((p, q) => (j.can ? Math.abs(p.oz - z) - Math.abs(q.oz - z) : q.oz - p.oz))[0], bay = (P) => `מפרץ ${bayOf(P.a)}`;
      j.txt = {
        num: b.num, ci: b.ci, twin: !j.can && j.u.boxes.length > 1,
        from: kind === 'sts' ? 'מהאונייה' : j.tr && !j.out ? 'מהגורר' : held ? 'מהערימה' : `מהערימה, ${bay(j.from())}`,
        to: j.own ? `לערימה, ${bay(j.to())}` : kind === 'sts' ? 'לגורר שמתחת' : j.tr ? (j.out ? 'לגורר' : `לערימה, ${bay(j.to())}`) : 'למשאית',
      };
    }
    function restack() { // סידור הערימה: מכולה עליונה למפרץ נמוך יותר — כדי לפנות את מי שמתחתיה
      let best = null, bs = -1e9;
      const Z = c.zone;
      for (let b = Z[0]; b <= Z[1]; b++) for (const q of S.cells[b]) {
        if (q.us.length < 2 || q.lock || q.rsv || q.us[q.us.length - 1].busy) continue;
        const sc = q.us.length * 3 - Math.abs(q.z - c.a) * 0.08;
        if (sc > bs) { bs = sc; best = q; }
      }
      if (!best) return null;
      let dst = null; bs = 1e9;
      for (let b = Z[0]; b <= Z[1]; b++) for (const q of S.cells[b]) {
        if (q === best || q.lock || q.us.length + q.rsv >= TIERS - 1) continue;
        const d = Math.abs(q.b - best.b), sc = (q.us.length + q.rsv) * 2 + Math.abs(d - 1) + (q.k === best.k ? 1.5 : 0);
        if (sc < bs) { bs = sc; dst = q; }
      }
      if (!dst) return null;
      const u = best.us[best.us.length - 1];
      best.lock = true; u.busy = true; dst.rsv++;
      return {
        u, own: true, from: () => ({ a: best.z, b: best.x, y: u.y }), ready: () => true,
        take: () => { best.us.pop(); best.lock = false; u.cell = null; return u; },
        to: () => ({ a: dst.z, b: dst.x, y: sim.cellY(dst, dst.us.length), x: dst.x, z: dst.z }), dropReady: () => true,
        put: (q) => { dst.rsv--; q.busy = false; sim.place(q, dst); },
      };
    }
    const api = {
      c, kind, k, get on() { return on; }, railY,
      /** הסולם: של מנוף החצר — זה שמצויר עליו, מתחת לתא (mesh.js rtgFrame), בצד הרציף; של העגורן — ברגל היבשה. h — הפנים אל הסולם */
      ladder: () => (kind === 'rtg' ? { x: RTG.cx - RTG.span / 2 - 1.7, z: c.a + 3.2, h: Math.PI / 2 } : { x: 1217.5, z: c.z0 + 9, h: -Math.PI / 2 }),
      hold(v) { if (on || !!v === c.manual) return; if (v) { c.manual = true; ended = false; } else release(); }, // השחקן ליד הסולם — המנוף עוצר במקום
      take() { on = true; ended = false; c.manual = true; c.open = true; idle = 0; snap = null; c.va = c.vb = c.vy = 0; if (c.job) label(c.job); draws.add(draw); },
      leave() { if (!on && !c.manual) return; on = false; draws.delete(draw); release(); },
      /** צעד: inp.f / inp.r — קדימה וימינה כמו שרואים מהתא, inp.y — הרמה (1) והורדה (‎-1) */
      step(inp, dt) {
        if (!on) return;
        bumpT -= dt;
        // העבודה הבאה: מהתור של המנוף (גורר שעומד במקום / משאית), ואם אין — סידור הערימה
        if (!c.job) {
          idle += dt;
          const i = c.queue.findIndex((q) => (q.tr ? !!(q.tr.stop && q.tr.stop.here) : !q.can || q.can()));
          if (i >= 0) c.job = c.queue.splice(i, 1)[0]; else if (kind === 'rtg' && idle > 2.2) c.job = restack();
          if (c.job) { c.ph = 0; c.w = 0; idle = 0; label(c.job); sfx('ding', c.x, railY, c.z, 0.5); }
        } else if (!c.job.txt) label(c.job);
        const P = target(), low = c.y - (c.cargo ? BOX_H : 0);
        const near = P ? Math.max(0, c.y - (P.y + BOX_H)) : 9;
        // כמו שרואים מהתא: מנוף חצר פונה צפונה (‎-Z), עגורן רציף פונה לים (‎-X)
        const wa = kind === 'rtg' ? -inp.f : -inp.r, wb = kind === 'rtg' ? inp.r : -inp.f;
        const aid = (w, d, vmax) => (w ? w * vmax * (Math.abs(d) < 1.6 && Math.sign(d) === Math.sign(w) ? 0.35 : 1) : P && Math.abs(d) < 0.8 ? clamp(d * 1.6, -0.45, 0.45) : 0); // קרוב ליעד — לאט, ויישור עדין לבד
        let da = 0, db = 0;
        if (snap) { snap.t += dt; const e = Math.min(1, dt * 7); c.a += (snap.a - c.a) * e; c.b += (snap.b - c.b) * e; c.va = c.vb = 0; if (snap.t > 0.5) snap = null; } else {
          da = drive(c, 'a', aid(wa, P ? P.a - c.a : 0, Math.min(3.4, c.sa)), Math.min(1.3, c.aa * 1.4), dt); db = drive(c, 'b', aid(wb, P ? P.b - c.b : 0, Math.min(4, c.sb)), c.ab * 1.4, dt);
        }
        const hz = half(), f0 = floorAt(c.b, c.a, 1.22, hz, c.cargo);
        const block = (a, b, vk) => { const f = floorAt(b, a, 1.22, hz, c.cargo); if (f > low + 0.04 && f > f0 + 0.04) { if (Math.abs(c[vk]) > 0.5 && bumpT <= 0) { bump++; bumpT = 1.2; sfx('clank', c.x, c.y, c.z); } c[vk] = 0; return true; } return false; };
        if (da) { const a = clamp(c.a + da, lim.a0, lim.a1); if (!block(a, c.b, 'va')) c.a = a; }
        if (db) { const b = clamp(c.b + db, lim.b0, lim.b1); if (!block(c.a, b, 'vb')) c.b = b; }
        const floor = floorAt(c.b, c.a, 1.22, hz, c.cargo) + (c.cargo ? BOX_H : 0), gap = c.y - floor;
        const sy = Math.min(4, c.sy), vy = inp.y > 0 ? sy : inp.y < 0 ? -Math.min(sy, 0.5 + Math.max(0, gap) * 1.1) : 0; // קרוב למטה — מאט
        const dy = drive(c, 'y', vy, c.ay * 1.6, dt);
        if (dy) { let y = c.y + dy; if (y > c.travel) { y = c.travel; c.vy = 0; } if (y < floor) { if (c.vy < -1.5) sfx('land', c.x, c.y, c.z, 0.5); y = floor; c.vy = 0; } c.y = y; }
        api.near = near;
      },
      /** המצב מול היעד — למד שעל המסך */
      state() {
        const P = target(), j = c.job;
        if (!P) return { job: null, cargo: !!c.cargo, wait: true };
        const da = P.a - c.a, db = P.b - c.b, dy = c.y - (P.y + BOX_H);
        const seat = Math.abs(dy) < 0.14, al = Math.abs(da) < 0.32 && Math.abs(db) < 0.3;
        const ready = c.cargo ? j.dropReady() : j.ready();
        // f / r — כמה צריך לזוז קדימה וימינה, כמו שרואים מהתא
        return { job: j.txt, cargo: !!c.cargo, f: kind === 'rtg' ? -da : -db, r: kind === 'rtg' ? db : -da, dy, al, seat, ready, ok: al && seat && ready, wait: !ready };
      },
      /** F: נעילה / שחרור, רק כשהתופסן באמת יושב על המכולה (או המכולה על המקום). → 'lock' | 'release' | סיבה */
      act() {
        const q = api.state();
        if (!q.job) return 'none';
        if (!q.al) return 'align';
        if (!q.ready) return 'wait';
        if (!q.seat) return 'low';
        const j = c.job, P = target();
        if (!c.cargo) {
          const u = j.take(); c.cargo = u; u.held = c; sim.face(u, c.h); sim.stage(u, c.kind); c.ph = 4; c.w = 0; snap = { a: P.a, b: P.b, t: 0 };
          sfx('clank', c.x, c.y, c.z); return 'lock';
        }
        const u = c.cargo;
        c.cargo = null; u.held = null; u.x = P.x ?? P.b; u.z = P.z ?? P.a; u.y = P.y;
        j.put(u); c.moves++; S.jobsDone++; c.job = null; c.ph = 0; c.w = 0;
        sfx('clank', c.x, c.y, c.z); return 'release';
      },
      bumps: () => bump,
      left: () => (kind !== 'sts' ? 99 : shipLeft(c)),
      /** מבט מהתא: 0 — אלכסון, 1 — ישר למטה, 2 — מבחוץ */
      cam(mode) {
        const fx = kind === 'rtg' ? 0 : -1, fz = kind === 'rtg' ? -1 : 0, y = c.y - 1;
        const at = (back, h, side = 0) => ({ x: c.x - fx * back - fz * side, y: h, z: c.z - fz * back + fx * side });
        if (mode === 1) { // למטה, ליד המטען: רואים את מה שמתחת לתופסן ולא את הגג של המכולה
          const p = kind === 'rtg' ? at(7, railY - 0.8, 3.6) : at(4.8, Math.min(railY - 1, c.y + 9)), P = target(), ly = P ? Math.min(c.y - 2, P.y + 1) : sim.gy + 2;
          return { ...p, lx: c.x, ly, lz: c.z, fov: kind === 'rtg' ? 62 : 58 };
        }
        if (mode === 2) { const p = at(kind === 'rtg' ? 21 : 22, kind === 'rtg' ? sim.gy + 11 : c.y0 + 22, kind === 'rtg' ? 11 : -11); return { ...p, lx: c.x, ly: (c.y + sim.gy + 2) / 2, lz: c.z, fov: 55 }; }
        const h = kind === 'rtg' ? railY - 2.6 : Math.max(railY - 3, 0) - Math.max(0, railY - 3 - c.y - 13) * 0.55; // בעגורן הגבוה המבט מתקרב כשהתופסן יורד (כמו מצלמת התופסן בתא אמיתי)
        const p = at(kind === 'rtg' ? 8.2 : 9.5, h), d = Math.hypot(p.y - y, 8);
        return { ...p, lx: c.x + fx * 0.8, ly: y, lz: c.z + fz * 0.8, fov: clamp((2 * Math.atan(9.2 / d) * 180) / Math.PI, 40, 66) };
      },
      snapshot: () => ({ kind, k, on, manual: c.manual, ph: c.ph, a: +c.a.toFixed(2), b: +c.b.toFixed(2), y: +c.y.toFixed(2), cargo: c.cargo ? c.cargo.boxes[0].num : null, job: c.job ? c.job.txt || true : null, moves: c.moves, queue: c.queue.length }),
    };
    const target = () => (c.job ? (c.cargo ? c.job.to() : c.job.from()) : null);
    function release() { // חזרה לאוטומט מכל מצב: עם מכולה — מעלים וממשיכים להנחה; בלי — מתחילים את אותה עבודה מההתחלה
      if (ended) return;
      ended = true;
      c.manual = false; c.open = false; c.w = 0;
      if (c.job) c.ph = c.cargo ? 4 : 0;
    }
    function draw(K) {
      const P = target();
      if (!P) return;
      const q = api.state(), id = shape(K, span() > 9 ? 'frame12' : 'frame6');
      K.put(id, P.b, P.y + (c.cargo ? 0.06 : BOX_H + 0.06), P.a, 0, q.ok || (q.al && q.ready) ? PAD_COL.ok : PAD_COL.go);
    }
    draw.at = () => c;
    return api;
  }
  // כמה מכולות נשארו לעגורן הזה על הסיפון, וכמה זמן האונייה עוד כאן
  function shipLeft(c) {
    const sh = S.ship && S.ship.docked && S.ship.sh, load = sh && S.loads.get(sh);
    let n = c.cargo ? 1 : 0;
    if (load) for (const u of load) if (u && u !== c.cargo) { const p = sim.shipPoint(u.stow); if (Math.abs(p.z - c.z0) < 4) n++; }
    return n;
  }
  function bestSts(need) {
    const sh = S.ship && S.ship.docked && S.ship.sh, ph = sh && sh.phases && sh.phases[sh.ph];
    if (!ph || ph.t - sh.t < 110 + need * 55) return -1; // 50 שנ' לפני היציאה העגורנים עוצרים
    let best = -1, bn = need - 1;
    for (let k = 0; k < sim.sts.length; k++) { const n = shipLeft(sim.sts[k]); if (n > bn) { bn = n; best = k; } }
    return best;
  }

  // ---------- סימונים על הקרקע (המלגזה — missions/jobs/careers/forklift.js) ----------
  /** list() → [{ x, z, h, ok, s? }] — נקרא בכל פריים; מחזיר פונקציה שמסירה */
  function marks(shapeName, list) {
    function draw(K) { for (const q of list()) K.put(shape(K, shapeName), q.x, groundAt(q.x, q.z) + 0.1, q.z, q.h, q.ok ? PAD_COL.ok : PAD_COL.go, q.s || 1, 1, q.s || 1); }
    draw.at = () => list()[0];
    draws.add(draw);
    return () => draws.delete(draw);
  }

  // ---------- ספירה ----------
  // רק הקומה התחתונה של השורות החיצוניות (רואים את המספר מהנתיב, והמנופים לא מזיזים אותה באמצע)
  function countable() {
    const out = [];
    for (const r of S.cells) for (const c of r) if (c.us.length && (c.k === 0 || c.k === ROWS.length - 1)) for (const b of c.us[0].boxes) out.push({ b, c, x: c.x, z: c.z + b.oz, side: c.k === 0 ? -1 : 1 });
    return out;
  }
  function scan(n, rnd) {
    const pool = countable(), pick = [];
    while (pick.length < n && pool.length) { // מפוזרות: לא שתיים באותו מפרץ באותו צד
      const q = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      if (pick.some((p) => p.side === q.side && Math.abs(p.z - q.z) < 9) && pool.length > 6) continue;
      pick.push(q);
    }
    let hot = null;
    const api = {
      list: pick.sort((a, b) => a.side - b.side || a.z - b.z).map((q) => ({ num: q.b.num, ci: q.b.ci, len: q.b.len, x: q.x, z: q.z, side: q.side, box: q.b, got: false })),
      /** על מה מסתכלים: קרן אופקית מהעיניים. → { b, x, z, side, d } | null */
      aim(x, z, dx, dz) {
        let best = null, bd = 7.5;
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        for (const q of countable()) {
          if (Math.abs(q.z - z) > 14) continue;
          const face = q.x + q.side * 1.22;
          if ((x - face) * q.side < 0) continue; // בצד הלא נכון של הערימה
          if (dx * q.side > -0.25) continue;
          const t = (face - x) / dx, hz = z + dz * t;
          if (t > 0 && t < bd && Math.abs(hz - q.z) < q.b.len / 2) { bd = t; best = { ...q, d: t }; }
        }
        hot = best;
        return best;
      },
      end() { draws.delete(draw); },
    };
    function draw(K) {
      for (const q of api.list) if (q.got) K.put(shape(K, q.len > 9 ? 'frame12' : 'frame6'), q.x, sim.gy + BOX_H, q.z, 0, PAD_COL.ok);
      if (hot && !api.list.some((q) => q.got && q.box === hot.b)) { const id = shape(K, hot.b.len > 9 ? 'frame12' : 'frame6'); K.put(id, hot.x, sim.gy + 0.09, hot.z, 0, PAD_COL.go); K.put(id, hot.x, sim.gy + BOX_H, hot.z, 0, PAD_COL.go); }
    }
    draw.at = () => ({ x: RTG.cx, z: bayZ(5) });
    draws.add(draw);
    return api;
  }

  return {
    /** איפה מוביל הרכבים עומד ליד יעד (road.js DESTS) — למשמרת "משלוח לסוכנות" */
    curb(id) { const l = ((road.legs && road.legs.get('cars')) || []).find((d) => d.D.id === id), o = { x: 0, z: 0, h: 0 }; return l ? at(l.leg.R, l.leg.sStop, o) : null; },
    sim, haul, crane, marks, scan, countable, bestSts,
    nearRtg: (z) => sim.rtg.reduce((b, c, i) => (Math.abs(c.a - z) < Math.abs(sim.rtg[b].a - z) ? i : b), 0), // מנוף החצר הקרוב
    ready: () => road.ready(),
    step(dt) { unloadStep(dt); },
    // view.js: מצייר בזמן משמרת בלבד; far — צריך לצייר גם כשהנמל רחוק (המכולה על המשאית של השחקן)
    active: (d2) => { if (!draws.size) return false; for (const d of draws) { const p = d === drawUnload ? un && { x: un.x, z: un.zc } : d.at && d.at(); if (p && d2(p.x, p.z) < 500 * 500) return true; } return false; },
    draw(K) { built = false; for (const d of draws) d(K); },
    drawing: () => draws.size,
  };
}
