// הנמל — משאיות הכביש: כל סוג עם העבודה שלו (CLS). ראש תורן ומשאית מכולות נכנסים בשער הנמל, מקבלים מכולה ממנוף החצר, יוצאים
// ונוסעים בתנועה הרגילה ליעד בעיר, פורקים שם וחוזרים. מכלית ומוביל רכבים — מהחצר הדרומית; משאית חלוקה — מהמרכז הלוגיסטי.
// ליד השחקן — רכב אמיתי: בכביש הוא סוכן תנועה רגיל (רמזורים, זכות קדימה, רווח), ובחצרות וביעדים הוא נע במסלול קבוע
// (vehicles.carry). רחוק מהשחקן — חישוב בלבד: מקום לאורך המסלול לפי זמן. הנגררים והמטען — trailer.js, הפריקה — drop.js.
import { makeRoute, at, nearS, truckRoute, southRoute, GATE_IN, GATE_OUT, LANE_OUT, SOUTH } from './plan.js';
import { CONT_DECK } from './mesh.js';
import { TR, HITCH, tow, createRigs, isSemi } from './trailer.js';
import { createDrops, CAR_SLOTS } from './drop.js';
import { DEALER_STOP } from '../../shared/importlot.js';
import { PORT } from '../../shared/portstate.js';
import { GATE_GUESTS } from '../../shared/depots.js';
import { CARGO } from '../../shared/airfield_ext.js'; // אזור התובלה של שדה התעופה (r10-cargo)

const NEAR = 330, FAR = 390, V_ROAD = 12.5;
const CURB = 2.6; // כמה ימינה מאמצע הנתיב עומדים בצד הדרך (במפרץ החניה)

/** הסוגים: n — כמה, home — מאיפה יוצאים, len — המכולה, dests — היעדים. turbo — הדגם בצבעי טורבו (כשהמוסך גדל או כשהמסוף שלך) */
export const CLS = {
  semi: { type: 'semi', turbo: 'semi_turbo', n: 3, home: 'port', len: '40', dests: ['bay_w', 'air', 'bay_e'] },
  cont: { type: 'conttruck', turbo: 'conttruck_turbo', n: 4, home: 'port', len: '20', dests: ['logi_w', 'air', 'lot', 'logi_e'] },
  box: { type: 'truck', turbo: 'truck_turbo', n: 2, home: 'logi', dests: ['super', 'garage'], drop: 'pallet' },
  tank: { type: 'tanker', n: 1, home: 'fuel', dests: ['gas_w', 'gas_air'], drop: 'hose' },
  cars: { type: 'carrier_empty', n: 2, home: 'cars', dests: ['dealer', 'mega'], drop: 'car' }, // סוכנות הרכב ומגה־מוטורס (r9-import)
};
/** היעדים. door — נכנסים בדלת אחת של המחסן ויוצאים מהשנייה; yard — רחבה עם מלגזת מכולות; bay — עומדים לאורך המחסן ומלגזת מכולות
    יוצאת מדלת רחבה; air — חצר המכולות של שדה התעופה; curb — עומדים בצד הדרך, במפרץ החניה (h — כיוון הנתיב) */
export const DESTS = [
  { id: 'logi_w', name: 'המרכז הלוגיסטי מערב', kind: 'door', d1: 1738, d2: 1708, face: 3332, road: 3345 },
  // המגרש הריק מאחורי תחנת הרדיו, מול רחוב הבורסה (רחבת הקניון היא כיכר עם ערוגות). us — לאורך המשאית: הנתיב, ופינות הכניסה והיציאה
  { id: 'lot', name: 'רחבת הפריקה שליד תחנת הרדיו', kind: 'yard', x: 1711.3, z: 1296, ux: -0.0582, uz: -0.9983, us: [-29, -26, -17, 12.5, 21.5, 26], road: -11.4 },
  { id: 'logi_e', name: 'המרכז הלוגיסטי מזרח', kind: 'door', d1: 2008, d2: 1978, face: 3332, road: 3345 },
  { id: 'bay_w', name: 'המרכז הלוגיסטי מערב', kind: 'bay', x: 1723, z: 3343.2, h: -Math.PI / 2, face: 3332 },
  { id: 'bay_e', name: 'המרכז הלוגיסטי מזרח', kind: 'bay', x: 1993, z: 3343.2, h: -Math.PI / 2, face: 3332 },
  { id: 'air', name: CARGO.name, kind: 'air', x: CARGO.yard.slots[5], z: CARGO.yard.truckZ }, // מתחת למנוף החצר: מורידים שם מכולה למטוס, ולוקחים אחת שהגיעה במטוס
  { id: 'super', name: 'סופר שיבולת שבקניון', kind: 'curb', x: 2354.5, z: 1204, h: 3.083 },
  { id: 'garage', name: 'המוסך של טורבו', kind: 'curb', x: 1423, z: 2182, h: 1.479 },
  { id: 'mega', name: 'מגה־מוטורס', kind: 'curb', x: 2442, z: 1730.8, h: -1.63 }, // מזרחית לפתח (2430), שגם החזית לא תעמוד מול הדלת. מערבה אין מקום: הצומת
  { id: 'dealer', name: 'סוכנות הרכב', kind: 'curb', tight: true, x: DEALER_STOP.x, z: DEALER_STOP.z, h: DEALER_STOP.h },
  { id: 'gas_w', name: 'תחנת הדלק מערב', kind: 'curb', x: 1181, z: 1305, h: 2.798 },
  { id: 'gas_air', name: 'תחנת הדלק של שדה התעופה', kind: 'curb', x: 2499, z: 3188, h: 0.985 },
];
const FACE_Z = 6.4; // bay: מרכז המכולה מקיר המחסן
// מלגזת המכולות של ה-bay: [זמן, המרחק ממרכז המכולה אל המחסן, גובה התופסן מעל ראש המכולה]
const GRAB = 6.6, BK = [[0, 24, 0.9], [6, GRAB, 0.9], [8, GRAB, 0], [9.2, GRAB, 0], [11.2, GRAB, 1], [13.4, GRAB + 3.4, 1], [15.4, GRAB + 4, -1], [21.5, 27, -1]];
const smooth = (f) => { const t = Math.max(0, Math.min(1, f)); return t * t * (3 - 2 * t); };

export function createRoad(E, sim, opts) {
  const { ctx, net, drv } = E;
  const rigs = createRigs({ ctx, sim, groundAt: opts.roadAt }), drops = createDrops({ groundAt: opts.roadAt });
  const V = () => ctx.api('vehicles');
  const _p = { x: 0, z: 0, h: 0 };
  const trucks = [], dests = [], flat = [], bays = [], all = new Map(); // dests — היעדים של משאית המכולות (גם למשמרת השחקן); all — סוג → היעדים שלו
  let ready = false, port = null, gen = null, turbo = 0;
  const homes = {};
  const pileOf = new Map(), yc = [];

  // ---------- רגל כביש: מנתיב לנתיב, לפי גרף התנועה ----------
  function roadLeg(a, b) {
    const groups = E.dijkstra(a.lane.group, b.lane.group);
    if (!groups) return null;
    const segs = [], pts = [];
    let acc = 0, last = null;
    for (let k = 0; k < groups.length; k++) {
      const ids = net.groups.get(groups[k]);
      let ln = net.lanes[ids[0]];
      for (const id of ids) if (net.lanes[id].right < 0) ln = net.lanes[id];
      const p0 = ln.xs[0], q0 = ln.zs[0];
      if (last) acc += Math.hypot(p0 - last[0], q0 - last[1]);
      segs.push({ g: groups[k], ln, s0: acc });
      for (let i = 0; i < ln.xs.length; i++) pts.push([ln.xs[i], ln.zs[i]]);
      acc += ln.L;
      last = pts[pts.length - 1];
    }
    const cs = [0];
    for (let i = 1; i < pts.length; i++) cs.push(cs[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { kind: 'road', R: { p: pts, cs, L: cs[cs.length - 1] }, segs, groups, s0: a.s, s1: segs[segs.length - 1].s0 + b.s, end: b, last: groups[groups.length - 1] };
  }
  const laneAt = (x, z, h) => E.nearestLane(x, z, h, 14, ['road']);
  const poseOn = (hit) => { const ln = hit.lane; let i = 1; while (i < ln.cs.length - 1 && ln.cs[i] < hit.s) i++; const t = (hit.s - ln.cs[i - 1]) / (ln.cs[i] - ln.cs[i - 1] || 1); return { x: ln.xs[i - 1] + (ln.xs[i] - ln.xs[i - 1]) * t, z: ln.zs[i - 1] + (ln.zs[i] - ln.zs[i - 1]) * t }; };

  // המידות של כל סוג: front / back — מהמרכז אל החרטום ואל הזנב (עם הנגרר); cz — מרכז המכולה מאחורי המרכז
  const dims = {};
  function dimOf(c) {
    if (dims[c]) return dims[c];
    const C = CLS[c], sp = V().spec(C.type) || {}, len = sp.len || 8.4, semi = isSemi(C.type), q = sp.hitch || HITCH;
    return (dims[c] = { type: C.type, turbo: C.turbo && V().spec(C.turbo) ? C.turbo : null, semi, len, wid: sp.w || 2.5, hgt: sp.h || 3.6, wb: sp.wb || 4.6, front: len / 2, back: semi ? q.z + TR.back : len / 2, hz: q.z, cz: semi ? q.z + TR.z : CONT_DECK.z, cy: semi ? TR.y : CONT_DECK.y });
  }
  const crossNear = (x, z) => E.nearestLane(x, z, Math.PI, 14, ['road']);
  function homeLeg(kind, key, R, inn, out, q) { // חצר שנכנסים אליה מרחוב הרציף: חוצים את הנתיב הנגדי, וממתינים לפני היציאה
    return { kind, key, R, inn, out, opp: crossNear(GATE_IN.x - 1.8, q.zin) || out, ...q.s, sMerge: nearS(R, poseOn(out).x - 9, q.zout, R.L * 0.6, R.L) };
  }
  function doorLeg(D, dm, home = false) {
    const W = Math.PI / 2, a = laneAt(D.d1 + 20, D.road - 1.8, -W), b = laneAt(D.d2 - 18, D.road - 1.8, -W);
    if (!a || !b) return null;
    const pa = poseOn(a), pb = poseOn(b), zi = D.face - Math.max(13, dm.back + 3), R = makeRoute([[pa.x, pa.z], [D.d1, pa.z, 9], [D.d1, zi], [D.d2, zi], [D.d2, pb.z, 9], [pb.x, pb.z]], 0.2);
    return { kind: home ? 'depot' : 'dest', key: D.id, D, R, inn: a, out: b, sStop: nearS(R, D.d1, zi, 0, R.L * 0.55), hide0: nearS(R, D.d1, D.face - dm.back - 0.6, 0, R.L * 0.55), hide1: nearS(R, D.d2, D.face - dm.front - 0.6, R.L * 0.5, R.L), sMerge: nearS(R, D.d2, D.face + 3.2 - dm.front, R.L * 0.5, R.L), wait: 32 };
  }
  // עמידה לצד הדרך: מהנתיב ימינה (curb — למפרץ החניה, bay — עד קיר המחסן), ובחזרה. cz — bay: מרכז המכולה בדיוק מול הדלת
  function sideLeg(D, dm) {
    const hit = laneAt(D.x, D.z, D.h); if (!hit) return null;
    const ln = hit.lane, bay = D.kind === 'bay', off = bay ? Math.abs(poseOn(hit).z - (D.face + FACE_Z)) : CURB, tp = bay ? 24 : D.tight ? 5.2 : 12, pad = D.tight ? 1 : 5; // tight — קטע קצר בין שני צמתים (סוכנות הרכב): נכנסים ויוצאים בסטייה קצרה
    const s1 = Math.min(ln.L - (D.tight ? 1.4 : 11) - tp, hit.s + (bay ? dm.cz : 0)), a0 = s1 - tp - pad, b1 = s1 + tp + pad;
    if (a0 < (D.tight ? 0.3 : 5)) { ctx.warn('נמל: אין מקום לעמוד ליד ' + D.name + ' ' + [Math.round(a0), Math.round(b1), Math.round(ln.L)]); return null; }
    const pts = [], q = { lane: ln, s: 0 };
    for (let s = a0; s <= b1 + 0.01; s += 1.5) { q.s = s; const p = poseOn(q); q.s = s + 0.5; const n = poseOn(q), h = Math.atan2(n.x - p.x, -(n.z - p.z)), o = off * smooth((s - a0) / tp) * (1 - smooth((s - s1 - 4) / tp)); pts.push([p.x + Math.cos(h) * o, p.z + Math.sin(h) * o]); }
    const R = makeRoute(pts, 0.4), mid = pts[Math.round((s1 - a0) / 1.5)], st = nearS(R, mid[0], mid[1]);
    return { kind: 'dest', key: D.id, D, R, inn: { lane: ln, s: a0 }, out: { lane: ln, s: b1 }, sStop: st, hide0: 1e9, hide1: -1, wait: 0, sMerge: st + 3.5, side: true, cz: dm.cz, off, tp, a0, s1, clear: bay ? null : pts.filter((p, i) => i > 6 && i * 1.5 < s1 - a0 + 14).map((p) => ({ x: p[0], z: p[1] })), bay: bay ? { t: -1, box: null, truck: null, D, x: D.x, z: 0, h: Math.PI, gy: 0, top: 0, bx: D.x, bz: 0 } : null };
  }
  function yardLeg(D) {
    const h = Math.atan2(D.ux, -D.uz), nx = -D.uz, nz = D.ux; // ימינה מכיוון הנסיעה
    const L = (u, n) => [D.x + D.ux * u + nx * n, D.z + D.uz * u + nz * n], [u0, u1, u2, u3, u4, u5] = D.us, q0 = L(u0, D.road), q1 = L(u5, D.road), a = laneAt(q0[0], q0[1], h), b = laneAt(q1[0], q1[1], h);
    if (!a || !b) return null;
    const pa = poseOn(a), pb = poseOn(b);
    const R = makeRoute([[pa.x, pa.z], [...L(u1, D.road), 7], [...L(u2, 0), 7], L(0, 0), [...L(u3, 0), 7], [...L(u4, D.road), 7], [pb.x, pb.z]], 7);
    const clear = []; for (const [v0, v1] of [[u0, u2], [u3, u5]]) for (let u = v0; u <= v1; u += 3) { const [x, z] = L(u, D.road + 3.4); clear.push({ x, z }); } // בלי מכוניות חונות בכניסה וביציאה
    return { kind: 'dest', key: D.id, D, R, inn: a, out: b, h, clear, sStop: nearS(R, D.x, D.z), hide0: 1e9, hide1: -1, wait: 0, st: { t: -1, box: null, pile: [] }, sMerge: nearS(R, ...L((u3 + u4) / 2 - 2, D.road * 0.35), R.L * 0.5, R.L) };
  }
  function airLeg(D, dm) { // בשער התובלה פנימה, מערבה מתחת למנוף, ובשער היציאה בחזרה אל דרך החניון
    const Y = CARGO.yard, G = CARGO.gate, a = laneAt(1180.9, 3308, Math.PI), b = laneAt(1078, 3345, Math.PI / 2); if (!a || !b) return null;
    const gate = (u) => [G.x + Math.sin(G.h) * u + Math.cos(G.h) * 3.2, G.z - Math.cos(G.h) * u + Math.sin(G.h) * 3.2]; // הנתיב הימני, ליד ביתן השומר
    const pa = poseOn(a), pb = poseOn(b), r = dm.semi ? 10.5 : 9, R = makeRoute([[pa.x, pa.z], [pa.x, 3318, 8], [...gate(-14), 12], [gate((D.z - G.z - 1.6) / 0.8669)[0], D.z, r], [Y.out.x, D.z, r], [Y.out.x, pb.z, 9], [pb.x, pb.z]], 8);
    return { kind: 'dest', key: D.id, D, R, inn: a, out: b, opp: laneAt(1184.5, 3322, 0), air: true, sStop: nearS(R, D.x, D.z), hide0: 1e9, hide1: -1, wait: 0, sMerge: nearS(R, Y.out.x, pb.z + 9, R.L * 0.6, R.L) };
  }
  function* build() {
    const inn = laneAt(GATE_IN.x + 1.8, GATE_IN.z + 9, 0), out = laneAt(GATE_OUT.x - 1.8, GATE_OUT.z + 14, Math.PI);
    if (!inn || !out) { ctx.warn('נמל: אין נתיב ליד רחוב הרציף ' + !!inn + !!out); return; }
    const pi = poseOn(inn), po = poseOn(out);
    for (const c of ['cont', 'semi']) { const R = truckRoute(pi, po, c === 'semi' ? 10.5 : 9); homes[c] = homeLeg('port', 'port', R, inn, out, { zin: GATE_IN.z, zout: GATE_OUT.z, s: { sLane: nearS(R, LANE_OUT, GATE_IN.z - 10), sOut: nearS(R, LANE_OUT, GATE_OUT.z + 10) } }); }
    port = homes.cont;
    yield;
    const sin = laneAt(GATE_IN.x + 1.8, SOUTH.zin + 9, 0), sout = laneAt(GATE_OUT.x - 1.8, SOUTH.zout + 14, Math.PI);
    if (sin && sout) for (const c of ['tank', 'cars']) { const R = southRoute(poseOn(sin), poseOn(sout)), q = c === 'tank' ? SOUTH.fuel : SOUTH.cars; homes[c] = homeLeg('south', 'south', R, sin, sout, { zin: SOUTH.zin, zout: SOUTH.zout, s: { sLane: 30, sStop: c === 'tank' ? nearS(R, q.x, q.z, 0, R.L * 0.5) : nearS(R, q.x, q.z, R.L * 0.5, R.L) } }); }
    homes.box = doorLeg(DESTS[0], dimOf('box'), true);
    yield;
    for (const c of Object.keys(CLS)) {
      const home = homes[c], dm = dimOf(c), list = [];
      if (!home) { ctx.warn('נמל: אין בית לסוג ' + c); continue; }
      for (const id of CLS[c].dests) {
        const D = DESTS.find((q) => q.id === id), leg = D.kind === 'door' ? doorLeg(D, dm) : D.kind === 'yard' ? yardLeg(D) : D.kind === 'air' ? airLeg(D, dm) : sideLeg(D, dm);
        yield;
        if (!leg) { ctx.warn('נמל: אין נתיב ליד ' + D.name); continue; }
        const go = roadLeg(home.out, leg.inn); yield;
        const back = roadLeg(leg.out, home.inn); yield;
        if (!go || !back) { ctx.warn('נמל: אין דרך אל ' + D.name); continue; }
        list.push({ D, leg, go, back });
      }
      if (list.length) all.set(c, list);
    }
    if (!all.has('cont')) return;
    for (const l of all.values()) for (const d of l) { flat.push(d); if (d.leg.bay) bays.push(d); }
    for (const d of all.get('cont')) dests.push(d);
    // הפיזור ההתחלתי: [סוג, רגל, חלק מהדרך]. אחת בנמל, אחת בדרך לשם, והשאר בעיר — בערך משאית כל חצי דקה
    const P0 = [['cont', 'port', 0], ['semi', 'back', 0.86], ['cont', 'go', 0.35], ['cars', 'port', 0.1], ['box', 'go', 0.55], ['cont', 'back', 0.6], ['semi', 'go', 0.8], ['tank', 'go', 0.2], ['cars', 'go', 0.45], ['semi', 'back', 0.3], ['box', 'back', 0.4], ['cont', 'back', 0.25]];
    const nth = {};
    P0.forEach(([c, mode, f], i) => {
      const L0 = all.get(c); if (!L0) return;
      const k = nth[c] = (nth[c] ?? -1) + 1, dm = dimOf(c);
      const t = { i, id: 'haul' + (i + 1), cls: c, dm, d: L0[k % L0.length], leg: null, mode: '', s: 0, v: 0, x: 0, z: 0, h: 0, vid: null, agent: null, cargo: null, cars: 0, full: false, req: null, w: 0, cool: 0, hold: 0, hid: false, trips: 0, rig: null, drop: null,
        type: dm.type, len: dm.len, wid: dm.wid, hgt: dm.hgt, wb: dm.wb, front: dm.front, back: dm.back, kind: 'truck', far: false, partMask: 0, // לשכבה הרחוקה (farcars.cars) — גם כשהמשאית בחצר ולא סוכן תנועה
        th: 0, hx: 1e9, hz: 1e9, color: [0x1f5fa8, 0xe8ecef, 0xc3271f, 0xe0b02a, 0x2f7d5b][i % 5] };
      if (mode === 'port') set(t, 'port', homes[c], c === 'cont' ? port.sLane - 14 : homes[c].R.L * f);
      else { const L = t.d[mode]; set(t, mode, L, L.s0 + (L.s1 - L.s0) * f); if (mode === 'go') give(t); }
      trucks.push(t);
    });
    ready = true;
  }
  function give(t) { // יוצאת לדרך עם מטען (בתחילת המשחק, או רחוק מהשחקן)
    t.full = true; if (t.cls === 'cars') t.cars = CAR_SLOTS.length;
    const len = CLS[t.cls].len; if (!len) return;
    const u = sim.makeUnit(len); u.boxes.length = 1; u.boxes[0].oz = 0; u.busy = true; t.cargo = u; sim.stage(u, 'truck');
  }
  function set(t, mode, leg, s) { t.mode = mode; t.leg = leg; t.s = s; t.w = 0; t.hid = false; t.drop = null; if (leg.clear && mode === 'dest') clearCurb(leg); }
  // מכונית חונה במפרץ שבו עומדים לפרוק — מתפנה מראש (city/street/parked.js)
  function clearCurb(leg) { try { const C = ctx.api('city'); if (C.parkedClear) C.parkedClear(leg.clear, 1.6); } catch { /* */ } }
  const isRoad = (t) => t.mode === 'go' || t.mode === 'back';

  // ---------- צעד ----------
  let room = 0; // רווח נוסף מאחורי השחקן בזמן שהוא מתיישר מתחת למנוף: עברו את הסימון — ויש לאן לחזור (קודם המשאית שמאחור נעצרה על הסימון עצמו, והמשמרת אבדה)
  let pushed = 0; // כמה פעמים שוחררה נעילה בכניסה
  function gapAhead(t) { // בחצר: משאיות אחרות, השחקן, ורכבים אמיתיים על הדרך
    const fx = Math.sin(t.h), fz = -Math.cos(t.h);
    let g = 1e9;
    // חוצים את הרחוב והמשאית שממול עומדת ומחכה לנו: אחרי 20 שנ' ממשיכים (אחרת שתיהן נעולות, והרחוב מאחוריהן)
    const cross = t.leg.opp && t.s > 3.2 && t.s < t.leg.sLane;
    if (!cross) t.push = false; else if (!t.push && (t.wt || 0) > 20 && (t.wt > 60 || !E.visible(t.x, t.z))) { t.push = true; pushed++; } // כשרואים — רק אחרי דקה (שתיהן נוגעות זו בזו לרגע). נשאר עד סוף החצייה: wt מתאפס ברגע שזזים
    const free = t.push;
    for (const o of trucks) { if (o === t || o.hid || (isRoad(o) && !o.agent) || (o.leg.side && o !== t && isRoad(t)) || (free && o.agent && o.v < 0.3)) continue; /* משאית מחושבת בכביש — לא באמת שם */ const dx = o.x - t.x, dz = o.z - t.z, al = dx * fx + dz * fz, la = Math.abs(-dx * fz + dz * fx); if (al > 0.5 && al < 34 && la < 2.6) g = Math.min(g, al - t.front - (o.dm.semi ? 3 : o.back)); if (o.dm.semi && o.hx < 1e8) for (let q = 1; q < 12; q += 3.4) { const ex = o.hx - Math.sin(o.th) * q - t.x, ez = o.hz + Math.cos(o.th) * q - t.z, el = ex * fx + ez * fz; if (el > 0.5 && el < 30 && Math.abs(-ex * fz + ez * fx) < 2.7) g = Math.min(g, el - t.front - 1.9); } }
    if (t.leg.side) { // נוסעים בתוך הנתיב לפני שסוטים הצידה ואחרי שחוזרים: מי שעומד לפניי בנתיב
      const L = t.leg, me = L.a0 + t.s, o = L.off * smooth(t.s / L.tp) * (1 - smooth((me - L.s1 - 4) / L.tp)), cs = L.inn.lane.cars;
      if (o < 2.2 && cs) for (let i = 0; i < cs.length; i++) { const c = cs[i], d = c.s - (c.len || 4.8) / 2 - me - t.front; if (d > -2 && d < g && !mine(c, t)) g = d; }
    }
    const pl = opts.playerAt();
    if (pl) { const dx = pl.x - t.x, dz = pl.z - t.z, al = dx * fx + dz * fz, la = Math.abs(-dx * fz + dz * fx); if (al > 0 && al < 26 && la < 2.6) g = Math.min(g, al - t.front - 1.8 - (pl.half || 0) - (t.leg.kind === 'port' ? room : 0)); }
    return g;
  }
  // הכביש שאליו משתלבים (או שחוצים) פנוי?
  function crossClear(hit, wait) { // חוצים את הנתיב הנגדי: רק מי שבנקודה עצמה או מגיע אליה. אחרי 12 שנ' — גם מול רכב שעומד רחוק יותר
    const cs = hit.lane.cars;
    if (cs) for (let i = 0; i < cs.length; i++) { const c = cs[i], d = hit.s - c.s, v = Math.max(0, c.v || 0), more = Math.max(0, (c.len || 4.8) / 2 - 2.4); /* המרחקים נמדדו ממכונית: רכב ארוך — החרטום והזנב שלו רחוקים יותר מהמרכז */ if (d > -6.5 - more - (v < 0.5 ? 0 : 1) && d < (wait > 12 ? 6.5 : 8) + more + v * 2.6) return false; }
    return true;
  }
  const mine = (c, t) => c.pseudo && (c.ref === t.vid || c.ref === t.rig); // המכשול הוא המשאית עצמה (או הנגרר שלה)
  function laneClear(hit, back, t) {
    const cs = hit.lane.cars;
    if (cs) for (let i = 0; i < cs.length; i++) { const c = cs[i], d = hit.s - c.s; if (mine(c, t)) continue; if (d > -16 && d < back + Math.max(0, c.v || 0) * 2.2) return false; }
    return !(hit.lane.inbound && hit.lane.inbound.length && hit.s < 26);
  }
  function boxAt(t, k) { return t.dm.semi ? (k ? t.hz + Math.cos(t.th) * TR.z : t.hx - Math.sin(t.th) * TR.z) : k ? t.z + Math.cos(t.h) * CONT_DECK.z : t.x - Math.sin(t.h) * CONT_DECK.z; }
  function yard(t, dt) {
    const L = t.leg, R = L.R, len = CLS[t.cls].len;
    if (t.ghost && !t.vid) { t.v = 0; const d2 = (t.x - foc.x) ** 2 + (t.z - foc.z) ** 2; if (d2 < 3600) return; }
    let stop = 1e9;
    if (L.air) stop = airYard(t, dt, R);
    else if (L.kind === 'port' && t.cargo && t.backBox) { // חזרה משדה התעופה עם מכולה: קודם מורידים אותה
      if (!near && !t.vid) { sim.returnNow(t.cargo); t.cargo = null; t.backBox = false; } else {
        if (!t.ret) t.ret = sim.returnRoad(); if (t.ret) { const s = nearS(R, LANE_OUT, t.ret.z - t.dm.cz, L.sLane, L.sOut); stop = s; if (!t.retGo && s - t.s < 22) { t.retGo = true; t.ret.run(t.cargo, truckPort(t, () => t.s > s - 0.06 && t.v < 0.08, { gone() { t.cargo = null; t.backBox = false; t.ret = null; t.retGo = false; t.go = 1.6; } })); } } else stop = Math.max(L.sLane + 4, t.s + 0.2);
      }
    } else if (L.kind === 'port') {
      if (!near && !t.cargo && !t.vid && t.s > L.sLane + 20) { if (t.req && !t.asked) { t.req.cancel(); t.req = null; } if (!t.req) t.cargo = sim.takeNow(len); }
      if (!t.cargo && !t.req) { // בוחרים מראש מכולה, רק מפרץ שעוד לפנינו (ראש תורן — רק כשהנגרר כבר התיישר)
        t.w -= dt;
        if (t.w <= 0) {
          t.w = 1;
          t.none = (t.none || 0) + 1; // כמה שניות אין מה לקחת: אחרי דקה יוצאת ריקה, ולא חוסמת את הנתיב
          const r = sim.requestRoad(len, t.dm.semi ? 2738 : 1e9);
          if (r) { const s = nearS(R, LANE_OUT, r.z - t.dm.cz, L.sLane, L.sOut); if (s > t.s + 3) { t.req = r; t.reqS = s; t.asked = false; } else r.cancel(); }
        }
        if (t.req) t.none = 0;
        if (!t.req && !(t.none > 60 && t.s > L.sLane)) stop = Math.max(L.sLane + 4, Math.min(L.sOut - 6, t.s + 0.2));
      }
      if (t.req) {
        stop = t.reqS;
        if (!t.asked && stop - t.s < 22) {
          t.asked = true;
          const y = opts.groundAt(LANE_OUT, t.req.z) + t.dm.cy;
          t.req.load({ get x() { return boxAt(t, 0); }, get z() { return boxAt(t, 1); }, y, ready: () => t.s > t.reqS - 0.06 && t.v < 0.08, got: (u) => { t.cargo = u; t.req = null; t.go = 1.6; } });
        }
      }
    } else if (L.kind === 'south') { // מילוי דלק / העמסת מכוניות חדשות
      if (!t.full) {
        stop = L.sStop;
        if (t.s > stop - 0.06 && t.v < 0.08) { if (!t.drop) t.drop = drops.start(t.cls === 'tank' ? 'hose' : 'load', t); else if (t.drop.done) { t.drop = null; t.full = true; t.go = 2; } }
      }
    } else if (L.kind === 'depot') { // בתוך המחסן: מעמיסים
      if (!t.full) { stop = L.sStop; if (t.s > stop - 0.06 && t.v < 0.08) { t.w += dt; if (t.w > L.wait) { t.full = true; t.w = 0; } } }
      t.hid = t.s > L.hide0 && t.s < L.hide1;
    } else {
      if (t.full || t.cargo || t.drop || (L.st && L.st.t >= 0 && L.st.truck === t) || (L.hide0 < 1e8 && t.w > 0)) stop = L.sStop;
      const here = t.s > L.sStop - 0.06 && t.v < 0.08;
      if (L.D.kind === 'door') {
        if (here && t.cargo) { t.w = L.wait; opts.log && opts.log(t, 'delivered'); drop(t); }
        else if (t.w > 0 && !t.cargo) t.w -= dt;
        t.hid = t.s > L.hide0 && t.s < L.hide1;
      } else if (L.st) { if (here && t.cargo && L.st.t < 0) { L.st.t = 0; L.st.truck = t; } } else if (L.bay) {
        if (here && t.cargo && L.bay.t < 0) { L.bay.t = 0; L.bay.truck = t; }
        if (L.bay.truck === t && (t.cargo || L.bay.t < 13)) stop = L.sStop;
      } else if (here && t.full) { // בצד הדרך: מורידים (drop.js), ואז ממשיכים ריקים
        if (!t.drop) t.drop = drops.start(CLS[t.cls].drop, t); else if (t.drop.done) { t.drop = null; t.full = false; t.cars = 0; t.go = 1.5; opts.log && opts.log(t, 'delivered'); }
      }
      if (!t.cargo && len) t.full = false;
    }
    if (t.go > 0) { t.go -= dt; stop = t.s; }
    if (t.s < L.sMerge + 0.5 && !laneClear(L.out, t.dm.semi ? 26 : 16, t)) stop = Math.min(stop, L.sMerge);
    // מהירות: פניות, עצירות, ומי שלפניי
    at(R, Math.min(R.L, t.s + 5), _p);
    const dh = Math.abs(Math.atan2(Math.sin(_p.h - t.h), Math.cos(_p.h - t.h)));
    let vm = dh > 0.1 ? (t.dm.semi ? 2.8 : 3.4) : 6.5; if (L.side) vm = Math.min(7, vm * 1.6);
    const d = stop - t.s;
    if (d < 40) vm = Math.min(vm, d <= 0 ? 0 : d * 0.5 + 0.1);
    const g = gapAhead(t);
    if (g < 22) vm = Math.min(vm, Math.max(0, (g - 2.6) * 0.7));
    t.v += Math.max(-3.4 * dt, Math.min(1.2 * dt, vm - t.v));
    if (t.v < 0) t.v = 0;
    t.s = Math.min(t.s + t.v * dt, Math.max(t.s, stop));
    at(R, t.s, _p);
    // הכיוון: אמצע הרכב על המסלול — מיתר בין הסרנים
    const x = _p.x, z = _p.z; at(R, Math.max(0, t.s - 2.2), _p); const bx = _p.x, bz = _p.z; at(R, Math.min(R.L, t.s + 2.2), _p);
    t.x = x; t.z = z; if (Math.hypot(_p.x - bx, _p.z - bz) > 0.5) t.h = Math.atan2(_p.x - bx, -(_p.z - bz));
    t.wt = t.v < 0.1 ? (t.wt || 0) + dt : 0;
    if (t.dm.semi && !t.rig) tow(t, t.x, t.z, t.h, t.dm.hz);
    if (t.s >= R.L - 0.05) nextLeg(t);
  }
  // מה שמנוף רואה: המכולה שעל המשאית, ומתי היא עומדת
  function truckPort(t, ready, o) { const y = opts.groundAt(t.x, t.z) + t.dm.cy; return Object.defineProperties({ y, ready, ...o }, { x: { get: () => boxAt(t, 0) }, z: { get: () => boxAt(t, 1) } }); }
  /** אזור התובלה (airport/cargo/sim.js): מורידים, ואם יש מכולה שהגיעה במטוס — לוקחים אותה חזרה לנמל. → איפה לעצור */
  function airYard(t, dt, R) {
    const C = PORT.airCargo; if (!C) { if (t.cargo && t.s > t.leg.sStop) drop(t); return 1e9; } // בלי שדה: ממשיכים
    const sOfX = (x) => nearS(R, x - t.dm.cz, t.leg.D.z, 20, R.L), at = () => t.s > t.airS - 0.06 && t.v < 0.08;
    if (t.cargo && !t.backBox) {
      if (!t.airQ) { t.airQ = C.truckIn(); if (t.airQ) { t.airS = sOfX(t.airQ.x); t.airGo = false; } }
      if (!t.airQ) return Math.max(t.s, sOfX(t.leg.D.x) - 40);
      if (!t.airGo && t.airS - t.s < 20) { t.airGo = true; t.airQ.run(t.cargo, truckPort(t, at, { gone() { t.cargo.truck = null; t.cargo = null; t.airQ = null; t.airGo = false; t.airW = 0; t.go = 1.4; opts.log && opts.log(t, 'delivered'); } })); }
      return t.airS;
    }
    if (!t.cargo && t.airW >= 0) { // אחרי הפריקה: 25 שנ' מחכים למכולה לדרך חזרה, ואז יוצאים ריקים
      if (!t.airQ) { const q = C.truckOut(CLS[t.cls].len), s = q ? sOfX(q.x) : 0; if (q && s > t.s + 2) { t.airQ = q; t.airS = s; t.airGo = false; } else { if (q) q.cancel(); t.airW += dt; if (t.airW > 25) { t.airW = -1; return 1e9; } return Math.max(t.s, sOfX(CARGO.yard.slots[3])); } }
      if (!t.airGo && t.airS - t.s < 20) { t.airGo = true; t.airQ.run(truckPort(t, at, { got(u) { t.cargo = u; t.backBox = true; t.airQ = null; t.airGo = false; t.airW = -1; t.go = 1.6; } })); }
      return t.airS;
    }
    return 1e9;
  }
  function drop(t) { const u = t.cargo; t.cargo = null; t.full = false; if (u) sim.kill(u); }
  function nextLeg(t) {
    if (t.mode === 'port') set(t, 'go', t.d.go, t.d.go.s0);
    else if (t.mode === 'go') { set(t, 'dest', t.d.leg, 0); t.airW = 0; t.airQ = null; t.airGo = false; }
    else if (t.mode === 'dest') { t.trips++; set(t, 'back', t.d.back, t.d.back.s0); } else { const l = all.get(t.cls); t.d = l[(l.indexOf(t.d) + 1) % l.length]; t.full = false; t.ret = null; t.retGo = false; t.none = 0; set(t, 'port', homes[t.cls], 0); livery(t); }
    if (isRoad(t) && t.vid) { // הרכב האמיתי נכנס לתנועה
      V().carry(t.vid, null);
      const hit = t.mode === 'go' ? homes[t.cls].out : t.d.leg.out;
      const a = E.adopt(t.vid, t.type, hit.lane, hit.s, { owner: 'port', route: { groups: t.leg.groups }, haul: t });
      a.x = t.x; a.z = t.z; a.h = t.h; a.v = t.v; a.vT = Math.max(2, t.v); a.routeK = 0;
      t.agent = a;
      drv.rebuildPath(a);
    }
  }
  const segAt = (L, s) => { let k = 0; while (k < L.segs.length - 1 && L.segs[k + 1].s0 <= s) k++; return k; };
  function road(t, dt, focus) {
    const L = t.leg, a = t.agent;
    if (a) {
      if (a.dead) { t.agent = null; t.vid = null; t.cool = 2; return; }
      const k = a.routeK >= 0 ? Math.min(a.routeK, L.segs.length - 1) : 0, sg = L.segs[k];
      if (sg && a.lane.kind === 'road' && a.lane.group === sg.g) t.s = sg.s0 + a.s;
      t.x = a.x; t.z = a.z; t.h = a.h; t.v = a.v; t.wt = a.v < 0.15 ? (t.wt || 0) + dt : 0;
      const d2 = (a.x - focus.x) ** 2 + (a.z - focus.z) ** 2;
      if (d2 > FAR * FAR || (a.offRoute && !E.visible(a.x, a.z))) { t.agent = null; t.vid = null; a.haul = null; E.dropAgent(a, true); t.cool = 2; return; }
      // סוף הדרך: יורדים מהתנועה אל החצר, עם אותו רכב
      if (a.lane.group === L.last && k === L.segs.length - 1 && a.s >= L.end.s - 0.4) {
        t.agent = null; a.haul = null; E.dropAgent(a, false);
        const v = t.v; nextLeg(t); t.v = v;
        t.s = Math.max(0, nearS(t.leg.R, t.x, t.z, 0, 12));
      }
      return;
    }
    t.v = V_ROAD;
    t.s += V_ROAD * dt;
    at(L.R, t.s, _p); t.x = _p.x; t.z = _p.z; t.h = _p.h;
    if (t.s > L.s1 - 34 && t.s < L.s1 - 26 && entryBusy(t)) t.s = L.s1 - 30; // הכניסה תפוסה: מחכים בכביש, לפניה
    else if (t.s >= L.s1) { nextLeg(t); return; }
    if (t.cool > 0) { t.cool -= dt; return; }
    const d = Math.hypot(t.x - focus.x, t.z - focus.z);
    if (d > NEAR || (E.visible(t.x, t.z) && d < 230 && E.now() > 1)) return;
    const k = segAt(L, t.s), sg = L.segs[k], ls = t.s - sg.s0;
    if (ls < 8 || ls > sg.ln.L - 14 || (k === L.segs.length - 1 && ls > L.end.s - 12) || !sg.ln.main || !E.clearAt(sg.ln, ls, 12)) { t.cool = 0.5; return; }
    const ag = E.spawnAt(sg.ln, ls, { type: t.type, owner: 'port', route: { groups: L.groups }, haul: t, ...(t.turbo ? { own: true } : { color: t.color }) });
    if (!ag) { t.cool = 3; return; }
    ag.routeK = k; t.agent = ag; t.vid = ag.vid;
    drv.rebuildPath(ag);
  }
  const entryBusy = (t) => { const L = t.mode === 'go' ? t.d.leg : homes[t.cls]; for (const o of trucks) if (o !== t && !isRoad(o) && o.leg.key === L.key && o.s < (L.side ? L.sMerge + o.back + 2 : o.front + o.back + 5)) return true; return false; };
  // לקראת סוף הדרך — מאטים לפנייה אל החצר (IDM מול "קיר" רחוק, המהירות לא יורדת מתחת ל-4 מ"ש)
  function acc(a, v, v0, p) {
    const t = a.haul;
    if (!t || !isRoad(t) || a.lane.group !== t.leg.last) return 1e9;
    const d = t.leg.end.s - a.s;
    if (d > 60 || d < -8) return 1e9;
    const opp = t.mode === 'back' ? homes[t.cls].opp : t.d.leg.air ? t.d.leg.opp : null;
    if (opp && d > -0.5 && d < 30 && !crossClear(opp, t.wt || 0)) return E.idm(v, v0, Math.max(0.05, d - 0.6 + p.s0), v, p); // פונים שמאלה אל הנמל: נותנים לבאים ממול לעבור
    if (entryBusy(t)) return E.idm(v, v0, Math.max(0.05, d - 9 + p.s0), v, p); // מישהו עומד בכניסה לחצר — מחכים מאחוריו
    return E.idm(v, Math.min(v0, Math.max(4, Math.sqrt(16 + 2 * 1.4 * Math.max(0, d)))), 1e3, 0, p);
  }
  // משאיות טורבו: המסוף שלך (co_port) — כולן; המוסך גדל (growth שלב 3) — אחת מכל שלוש, שלב 5 — שתיים. מתחלפות רק כשלא רואים
  function livery(t) {
    const on = !!t.dm.turbo && t.i % 3 < turbo; if (on === !!t.turbo || t.vid) return;
    t.turbo = on; t.type = on ? t.dm.turbo : t.dm.type; t.far = false;
  }
  let turboT = 0;
  function readTurbo() {
    let k = 0; try { const g = ctx.api('growth').stage(); k = g >= 5 ? 2 : g >= 3 ? 1 : 0; } catch { /* */ }
    try { if (ctx.api('economy').own('co_port') === true) k = 3; } catch { /* */ }
    if (k !== turbo) { turbo = k; for (const t of trucks) livery(t); }
  }
  // הרכב האמיתי של המשאית: הרשומה ב-rigs מציירת עליו את הנגרר ואת המטען. נגנב (השחקן עלה) — המטען נשאר עליו, והמשאית שלנו ממשיכה ריקה מרחוק
  function link(t) {
    if (t.rig && t.rig.vid === t.vid) { t.rig.cargo = t.cargo; t.rig.cars = t.cls === 'cars' ? t.cars : null; t.rig.seed = t.trips; if (t.dm.semi) { t.th = t.rig.th; t.hx = t.rig.hx; t.hz = t.rig.hz; } return; }
    if (t.rig) t.rig = null;
    if (!t.vid) return;
    const r = t.rig = rigs.add(t.vid, t.type); r.own = t; r.cargo = t.cargo;
    if (t.dm.semi && t.hx < 1e8) { r.th = t.th; r.hx = t.hx; r.hz = t.hz; }
  }
  function lost(t) { // הרכב כבר לא שלנו
    const r = t.rig; t.rig = null; t.vid = null; t.agent = null; t.cool = 4;
    if (r) { r.own = null; if (t.cargo) t.cargo.truck = r; t.cargo = null; t.cars = 0; }
    if (t.airQ && !t.airGo) t.airQ.cancel(); if (t.ret && !t.retGo) t.ret.cancel(); t.airQ = t.ret = null; t.airGo = t.retGo = t.backBox = false;
    if (t.req && !t.asked) t.req.cancel();
    t.ghost = true; // לא נולדת שוב כאן עד שהשחקן מתרחק
    if (t.req && t.asked) return; // המנוף כבר בדרך אליה: המשאית הבאה תעמוד באותו מקום
    t.req = null; t.full = false; const L = t.d.back; set(t, 'back', L, L.s0 + (L.s1 - L.s0) * 0.35);
  }
  ctx.on('vehicle:driver', (e) => { if (!e || e.driver !== 'player') return; for (const t of trucks) if (t.vid === e.vid) { if (!t.agent) { try { V().carry(t.vid, null); } catch { /* */ } } else { t.agent.haul = null; } lost(t); return; } });
  let near = true, foc = { x: 0, z: 0 };
  let turn = 0;
  let idle = false, idleT = 0, idleN = 0, idleK = 4;
  function step(dt1, focus, nearPort = true) {
    near = nearPort; foc = focus;
    if (!ready) { if (gen === false) return; gen = gen || build(); if (gen.next().done) gen = false; return; }
    // אף משאית לא ליד השחקן: כל המשאיות יחד, צעד אחד מכל 8 (מעל 450 מ' מכולן — מכל 16), עם הזמן שהצטבר
    if (idle) { idleT += dt1; if (++idleN < idleK) { rigs.step(); return; } /* הנגררים צמודים לראש התורן בכל צעד */ dt1 = idleT; idleN = 0; idleT = 0; }
    const was = idle; idle = true; let close = false;
    turn++; if ((turboT -= dt1) <= 0) { turboT = 2; readTurbo(); }
    drops.step(dt1);
    for (const t of trucks) {
      // כל צעד — רק כשיש משאית עד 280 מ' מהשחקן, או משאית אמיתית בחצר (V.carry) עד 450; אחרת הכול יחד ובקצב נמוך (idleK).
      // בכביש המשאית האמיתית נוסעת בתנועה, וכאן רק עוקבים אחריה. מחושבת בלבד מעל 450 מ' — עוד פי 2
      const far2 = (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2;
      if (far2 <= 202500) close = true;
      if (far2 <= 78400 || (t.vid && !t.agent && far2 <= 202500)) idle = false;
      let dt = dt1 + t.hold; t.hold = 0;
      if (far2 > 78400) { const k = !t.agent && !t.vid && far2 > 202500; if (!was && (turn + t.i) & (k ? 7 : 3)) { t.hold = dt; continue; } }
      if (isRoad(t)) { road(t, dt, focus); if (isRoad(t)) { link(t); if (t.dm.semi && !t.rig) t.hx = 1e9; continue; } }
      yard(t, dt);
      if (isRoad(t)) { link(t); continue; }
      // רכב אמיתי בחצר — רק ליד השחקן, ולא כשהוא בתוך המחסן
      const d2 = (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2;
      if (t.vid && !V().get(t.vid)) t.vid = null;
      if (t.vid && (t.hid || d2 > FAR * FAR)) { V().despawn(t.vid); t.vid = null; }
      if (t.ghost && d2 > 60 * 60) t.ghost = false;
      if (!t.vid && !t.hid && !t.ghost && d2 < NEAR * NEAR) { t.vid = V().spawn(t.type, { x: t.x, z: t.z, heading: t.h }, { driver: 'ai', color: t.turbo ? null : t.color }) || null; }
      if (t.vid) V().carry(t.vid, { x: t.x, z: t.z, heading: t.h, speed: t.v }, dt);
      link(t);
    }
    if (idle) for (const d of drops.live) if ((d.x - focus.x) ** 2 + (d.z - focus.z) ** 2 < 160000) { idle = false; break; }
    idleK = close ? 8 : 16;
    rigs.step();
    for (const d of flat) { if (d.leg.bay && d.leg.bay.t >= 0) bay(d.leg.bay, dt1); const q = d.leg.st; if (q && (q.t >= 0 || q.x == null || q.pile.length > 1)) stacker(d.leg, dt1, focus); } // עומדת בלי עבודה — כבר במקומה
    // המכולה על המשאית (לחישובים; הציור לוקח את התנוחה של הרכב עצמו)
    for (const t of trucks) if (t.cargo && !t.hold) { const u = t.cargo; u.x = boxAt(t, 0); u.z = boxAt(t, 1); u.h = t.dm.semi ? t.th : t.h; u.y = (t.gy || 0) + t.dm.cy; u.truck = t; }
  }

  // ---------- bay: מלגזת המכולות יוצאת מהדלת הרחבה, מרימה מהמשאית שעומדת לאורך הקיר, ונסוגה פנימה ----------
  function bay(S, dt) {
    S.t += dt;
    let i = 0; while (i < BK.length - 2 && BK[i + 1][0] <= S.t) i++;
    const a = BK[i], b = BK[i + 1], e = smooth((S.t - a[0]) / (b[0] - a[0])), n = a[1] + (b[1] - a[1]) * e, up = a[2] + (b[2] - a[2]) * e, zc = S.D.face + FACE_Z;
    S.z = zc - n; S.bz = S.z + GRAB; S.gy = opts.groundAt(S.x, Math.max(S.z, S.D.face + 1)); S.top = TR.y + 2.59 + up; S.len = 12;
    if (!S.box && S.t > 8.6 && S.t < 10 && S.truck && S.truck.cargo) { S.box = S.truck.cargo; S.truck.cargo = null; S.box.truck = null; sim.stage(S.box, 'stacker'); opts.log && opts.log(S.truck, 'delivered'); }
    if (S.box) { const q = S.box; q.x = S.bx; q.z = S.bz; q.h = Math.PI / 2; q.y = S.gy + S.top - 2.59; }
    if (S.t >= 21.5) { if (S.box) sim.kill(S.box); S.box = null; S.truck = null; S.t = -1; }
  }

  // ---------- מלגזת המכולות ברחבת היעד: מרימה מהמשאית, נסוגה בקשת, ומניחה בערימה ----------
  // u — לאורך המשאית (קדימה), n — ימינה ממנה. המלגזה מגיעה מימין, פונה אל המשאית.
  const K = [ // [t, u, n, כיוון יחסית למשאית, שלוחה, גובה ראש המכולה]
    [0, -1, 15, -Math.PI / 2, 4.2, 5], [4, -1, 8.2, -Math.PI / 2, 5.8, 5], [6.5, -1, 8.2, -Math.PI / 2, 5.8, 0], [8, -1, 8.2, -Math.PI / 2, 5.8, 0], [10.5, -1, 8.2, -Math.PI / 2, 5.4, 2],
    [13.5, -1, 12.5, -Math.PI / 2, 3.6, 2], [19, -7, 17, 0, 3.6, 2], [23, 5.5, 17, 0, 3.6, 2], [26, 5.5, 17, 0, 4.0, 9], [27.5, 5.5, 17, 0, 4.0, 9], [30, 5.5, 17, 0, 3.6, 5], [34, -7, 17, 0, 3.6, 5], [39, -1, 15, -Math.PI / 2, 4.2, 5],
  ];
  function stacker(L, dt, focus) {
    const S = L.st, D = L.D;
    if (S.t >= 0) S.t += dt;
    const tt = S.t < 0 ? 0 : Math.min(S.t, 39);
    let i = 0; while (i < K.length - 2 && K[i + 1][0] <= tt) i++;
    const a = K[i], b = K[i + 1], f = Math.max(0, Math.min(1, (tt - a[0]) / (b[0] - a[0]))), e = f * f * (3 - 2 * f);
    const mix = (k) => a[k] + (b[k] - a[k]) * e;
    let u = mix(1), n = mix(2); const hr = mix(3);
    if (a[3] !== b[3]) { // קשת: המרכז נע כך שהגלגלים לא מחליקים הצידה
      const q0 = [a[1], a[2]], q2 = [b[1], b[2]], fw = a[3] === 0 ? [q2[0], q0[1]] : [q0[0], q2[1]], w = 1 - e;
      u = w * w * q0[0] + 2 * w * e * fw[0] + e * e * q2[0]; n = w * w * q0[1] + 2 * w * e * fw[1] + e * e * q2[1];
    }
    const nx = -D.uz, nz = D.ux;
    S.x = D.x + D.ux * u + nx * n; S.z = D.z + D.uz * u + nz * n; S.h = L.h + hr; S.gy = opts.groundAt(S.x, S.z);
    const truckTop = CONT_DECK.y + 2.59, tier = S.pile.length, pileTop = Math.min(tier, 2) * 2.62 + 2.59;
    const lift = (q) => (q === 0 ? truckTop : q === 9 ? pileTop : truckTop + q);
    S.top = lift(a[5]) + (lift(b[5]) - lift(a[5])) * e; S.ext = mix(4);
    const bx = S.x + Math.sin(S.h) * (S.ext + 2.4), bz = S.z - Math.cos(S.h) * (S.ext + 2.4);
    S.bx = bx; S.bz = bz;
    if (S.t < 0) return;
    if (!S.box && S.t > 7.2 && S.t < 9 && S.truck && S.truck.cargo) { S.box = S.truck.cargo; S.truck.cargo = null; S.box.truck = null; sim.stage(S.box, 'stacker'); opts.log && opts.log(S.truck, 'delivered'); S.truck = null; }
    if (S.box) { const q = S.box; q.x = bx; q.z = bz; q.h = S.h + Math.PI / 2; q.y = S.gy + S.top - 2.59; }
    if (S.box && S.t > 27) { sim.stage(S.box, 'city'); S.box.y = S.gy + Math.min(S.pile.length, 2) * 2.62; S.pile.push(S.box); S.box = null; }
    if (S.t >= 39) {
      S.t = -1;
    }
    // הערימה מתרוקנת כשאף אחד לא רואה (המשלוח נכנס לקניון)
    if (S.t < 0 && S.pile.length > 1) { const d = Math.hypot(D.x - focus.x, D.z - focus.z); if (d > 260 || !E.visible(D.x, D.z)) { while (S.pile.length > 1) sim.kill(S.pile.shift()); S.pile[0].y = S.gy; } }
  }

  const gs = [], guests = () => { gs.length = 0; for (const t of trucks) if (t.mode === 'dest' && t.leg && t.leg.air) gs.push({ x: t.x, z: t.z, speed: t.v, heading: t.h }); return gs; }; GATE_GUESTS.add(guests); // המחסומים של אזור התובלה נפתחים גם למשאית שעוד לא רכב אמיתי
  return {
    step, setRoom: (m) => { room = m; }, acc, trucks, dests, rigs, drops, legs: all, bays, homes, opp: () => (port ? port.opp.lane : null), pushed: () => pushed,
    yardCars() { yc.length = 0; for (const t of trucks) if (t.vid && !t.agent) yc.push(t); return yc; }, port: () => port,
    ready: () => ready, laneAt,
    onDrop(a) { const t = a.haul; if (t && t.agent === a) { let g = null; try { g = V().get(t.vid); } catch { /* */ } if (g && g.driver === 'player') { a.haul = null; lost(t); return; } t.agent = null; t.vid = null; t.cool = 3; } a.haul = null; },
    snapshot: () => trucks.map((t) => ({ id: t.id, cls: t.cls, type: t.type, mode: t.mode, dest: t.d.D.id, s: Math.round(t.s), L: Math.round(t.leg.R.L), x: Math.round(t.x), z: Math.round(t.z), v: Math.round(t.v * 10) / 10, real: !!t.vid, agent: !!t.agent, cargo: t.cargo ? t.cargo.boxes[0].num : t.full ? CLS[t.cls].drop : null, trips: t.trips })),
    dispose() { GATE_GUESTS.delete(guests); for (const t of trucks) if (t.vid && !t.agent) { try { V().despawn(t.vid); } catch { /* */ } } },
  };
}
