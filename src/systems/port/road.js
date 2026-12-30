// הנמל — משאיות הכביש (conttruck): נכנסות מרחוב הרציף, מקבלות מכולת 20 ממנוף החצר, יוצאות מהשער, נוסעות בתנועה הרגילה
// ליעד בעיר, פורקות שם וחוזרות. ליד השחקן — רכב אמיתי: בכביש הוא סוכן תנועה רגיל (רמזורים, זכות קדימה, רווח), ובחצרות
// הוא נע במסלול קבוע (vehicles.carry). רחוק מהשחקן — חישוב בלבד: מקום לאורך המסלול לפי זמן.
import { makeRoute, at, nearS, truckRoute, GATE_IN, GATE_OUT, LANE_OUT } from './plan.js';
import { CONT_DECK } from './mesh.js';

const TYPE = 'conttruck', LEN = 8.4;
const N = 8, NEAR = 330, FAR = 390, V_ROAD = 12.5;

/** היעדים. door — נכנסים בדלת אחת של המחסן ויוצאים מהשנייה; yard — רחבה עם מלגזת מכולות */
export const DESTS = [
  { id: 'logi_w', name: 'המרכז הלוגיסטי מערב', kind: 'door', d1: 1738, d2: 1708, face: 3332, road: 3345 },
  // קודם מול הקניון — שם נבנתה רחבת הכניסה (שער, עמודים וערוגות). כאן מגרש מרוצף ופנוי ליד רחוב המדע; הנתיב עובר בין העץ לפנסים
  { id: 'mada', name: 'מגרש הפריקה ברחוב המדע', kind: 'yard', x: 1779.1, z: 1293, ux: 0.059, uz: 0.998, in: 25, out: 20, road: -12.2 },
  { id: 'logi_e', name: 'המרכז הלוגיסטי מזרח', kind: 'door', d1: 2008, d2: 1978, face: 3332, road: 3345 },
];
const INSIDE = 13; // כמה נכנסים לתוך המחסן

export function createRoad(E, sim, opts) {
  const { ctx, net, drv } = E;
  const V = () => ctx.api('vehicles');
  const _p = { x: 0, z: 0, h: 0 };
  const trucks = [], dests = [];
  let ready = false, port = null, gen = null;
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

  function* build() {
    const W = Math.PI / 2;
    const inn = laneAt(GATE_IN.x + 1.8, GATE_IN.z + 9, 0), out = laneAt(GATE_OUT.x - 1.8, GATE_OUT.z + 14, Math.PI);
    if (!inn || !out) { ctx.warn('נמל: אין נתיב ליד רחוב הרציף ' + !!inn + !!out + ' ' + net.lanes.filter((l) => l.xs && Math.abs(l.xs[0] - 1300) < 12 && l.zs.some((z) => z > 2560 && z < 2800)).map((l) => [l.kind, l.main, l.L | 0, l.xs[0].toFixed(1), l.zs[0] | 0, l.zs[l.zs.length - 1] | 0].join('/')).join(' ')); return; }
    const pi = poseOn(inn), po = poseOn(out);
    const R = truckRoute(pi, po);
    port = { kind: 'port', R, inn, out, sLane: nearS(R, LANE_OUT, GATE_IN.z - 10), sOut: nearS(R, LANE_OUT, GATE_OUT.z + 10), sMerge: nearS(R, po.x - 9, GATE_OUT.z, R.L * 0.6, R.L) };
    yield;
    for (const D of DESTS) {
      let a, b, leg;
      if (D.kind === 'door') {
        a = laneAt(D.d1 + 20, D.road - 1.8, -W); b = laneAt(D.d2 - 18, D.road - 1.8, -W);
        if (a && b) {
          const pa = poseOn(a), pb = poseOn(b), zi = D.face - INSIDE;
          const Rd = makeRoute([[pa.x, pa.z], [D.d1, pa.z, 9], [D.d1, zi], [D.d2, zi], [D.d2, pb.z, 9], [pb.x, pb.z]], 0.2);
          leg = { kind: 'dest', D, R: Rd, inn: a, out: b, sStop: nearS(Rd, D.d1, zi, 0, Rd.L * 0.55), hide0: nearS(Rd, D.d1, D.face - LEN / 2 - 0.6, 0, Rd.L * 0.55), hide1: nearS(Rd, D.d2, D.face - LEN / 2 - 0.6, Rd.L * 0.5, Rd.L), sMerge: nearS(Rd, D.d2, D.face + 3.2 - LEN / 2, Rd.L * 0.5, Rd.L), wait: 32 };
        }
      } else {
        const h = Math.atan2(D.ux, -D.uz), nx = -D.uz, nz = D.ux; // ימינה מכיוון הנסיעה
        const L = (u, n) => [D.x + D.ux * u + nx * n, D.z + D.uz * u + nz * n];
        const q0 = L(-D.in - 6, D.road), q1 = L(D.out + 8, D.road);
        a = laneAt(q0[0], q0[1], h); b = laneAt(q1[0], q1[1], h);
        if (a && b) {
          const pa = poseOn(a), pb = poseOn(b);
          const Rd = makeRoute([[pa.x, pa.z], [...L(-D.in + 8, D.road + 1.2), 8], [...L(-D.in + 19, 0), 8], L(0, 0), [...L(D.out - 14, 0), 8], [...L(D.out - 3, D.road + 1.2), 8], [pb.x, pb.z]], 8);
          leg = { kind: 'dest', D, R: Rd, inn: a, out: b, h, sStop: nearS(Rd, D.x, D.z), hide0: 1e9, hide1: -1, wait: 0, st: { t: -1, box: null, pile: [] }, sMerge: nearS(Rd, ...L(D.out - 9, D.road * 0.45), Rd.L * 0.5, Rd.L) };
          // בלי מכוניות חונות ליד השפה במקום שבו נכנסים ויוצאים
          const C = ctx.api('city'), pts = []; for (const [u0, u1] of [[-D.in + 3, -D.in + 19], [D.out - 16, D.out + 2]]) for (let u = u0; u <= u1; u += 3) { const [x, z] = L(u, D.road + 3.4); pts.push({ x, z }); }
          try { if (C.parkedClear) C.parkedClear(pts, 2.2); } catch { /* */ }
        }
      }
      yield;
      if (!leg) { ctx.warn('נמל: אין נתיב ליד ' + D.name); continue; }
      const go = roadLeg(port.out, leg.inn); yield;
      const back = roadLeg(leg.out, port.inn); yield;
      if (!go || !back) { ctx.warn('נמל: אין דרך אל ' + D.name); continue; }
      dests.push({ D, leg, go, back });
      pileOf.set(D.id, leg);
    }
    if (!dests.length) return;
    // הפיזור ההתחלתי: אחת בנמל, אחת בדרך לשם, והשאר בעיר
    for (let i = 0; i < N; i++) {
      const t = { i, id: 'haul' + (i + 1), d: dests[i % dests.length], leg: null, mode: '', s: 0, v: 0, x: 0, z: 0, h: 0, vid: null, agent: null, cargo: null, req: null, w: 0, cool: 0, hold: 0, hid: false, trips: 0,
        type: TYPE, len: LEN, wid: 2.5, hgt: 3.6, wb: 4.6, kind: 'truck', far: false, partMask: 0, // לשכבה הרחוקה (farcars.cars) — גם כשהמשאית בחצר ולא סוכן תנועה
        color: [0x1f5fa8, 0xe8ecef, 0xc3271f, 0xe0b02a, 0x2f7d5b][i % 5] };
      // [רגל, חלק מהדרך]: הראשונות קרובות לנמל, והשאר מפוזרות — בערך משאית כל חצי דקה
      const [mode, f] = [['port', 0], ['back', 0.86], ['go', 0.35], ['back', 0.6], ['go', 0.8], ['back', 0.3], ['go', 0.1], ['back', 0.05]][i];
      if (mode === 'port') set(t, 'port', port, port.sLane - 14);
      else { const L = t.d[mode]; set(t, mode, L, L.s0 + (L.s1 - L.s0) * f); if (mode === 'go') give(t); }
      trucks.push(t);
    }
    ready = true;
  }
  function give(t) { const u = sim.makeUnit('20'); const keep = u.boxes[0]; u.boxes.length = 0; u.boxes.push(keep); keep.oz = 0; u.busy = true; t.cargo = u; sim.stage(u, 'truck'); }
  function set(t, mode, leg, s) { t.mode = mode; t.leg = leg; t.s = s; t.w = 0; t.hid = false; }
  const isRoad = (t) => t.mode === 'go' || t.mode === 'back';

  // ---------- צעד ----------
  let pushed = 0; // כמה פעמים שוחררה נעילה בכניסה
  function gapAhead(t) { // בחצר: משאיות אחרות, השחקן, ורכבים אמיתיים על הדרך
    const fx = Math.sin(t.h), fz = -Math.cos(t.h);
    let g = 1e9;
    // חוצים את הרחוב והמשאית שממול עומדת ומחכה לנו: אחרי 20 שנ' ממשיכים (אחרת שתיהן נעולות, והרחוב מאחוריהן)
    const cross = t.mode === 'port' && t.s > 3.2 && t.s < t.leg.sLane;
    if (!cross) t.push = false; else if (!t.push && (t.wt || 0) > 20 && (t.wt > 60 || !E.visible(t.x, t.z))) { t.push = true; pushed++; } // כשרואים — רק אחרי דקה (שתיהן נוגעות זו בזו לרגע). נשאר עד סוף החצייה: wt מתאפס ברגע שזזים
    const free = t.push;
    for (const o of trucks) { if (o === t || o.hid || (isRoad(o) && !o.agent) || (free && o.agent && o.v < 0.3)) continue; /* משאית מחושבת בכביש — לא באמת שם */ const dx = o.x - t.x, dz = o.z - t.z, al = dx * fx + dz * fz, la = Math.abs(-dx * fz + dz * fx); if (al > 0.5 && al < 30 && la < 2.6) g = Math.min(g, al - LEN); }
    const pl = opts.playerAt();
    if (pl) { const dx = pl.x - t.x, dz = pl.z - t.z, al = dx * fx + dz * fz, la = Math.abs(-dx * fz + dz * fx); if (al > 0 && al < 26 && la < 2.6) g = Math.min(g, al - LEN / 2 - 1.8 - (pl.half || 0)); }
    return g;
  }
  // הכביש שאליו משתלבים (או שחוצים) פנוי?
  function crossClear(hit, wait) { // חוצים את הנתיב הנגדי: רק מי שבנקודה עצמה או מגיע אליה. אחרי 12 שנ' — גם מול רכב שעומד רחוק יותר
    const cs = hit.lane.cars;
    if (cs) for (let i = 0; i < cs.length; i++) { const c = cs[i], d = hit.s - c.s, v = Math.max(0, c.v || 0), more = Math.max(0, (c.len || 4.8) / 2 - 2.4); /* המרחקים נמדדו ממכונית: רכב ארוך — החרטום והזנב שלו רחוקים יותר מהמרכז */ if (d > -6.5 - more - (v < 0.5 ? 0 : 1) && d < (wait > 12 ? 6.5 : 8) + more + v * 2.6) return false; }
    return true;
  }
  function laneClear(hit, back) {
    const cs = hit.lane.cars;
    if (cs) for (let i = 0; i < cs.length; i++) { const c = cs[i], d = hit.s - c.s; if (d > -16 && d < back + Math.max(0, c.v || 0) * 2.2) return false; }
    return !(hit.lane.inbound && hit.lane.inbound.length && hit.s < 26);
  }
  function yard(t, dt) {
    const L = t.leg, R = L.R;
    let stop = 1e9;
    if (L.kind === 'port') {
      if (!near && !t.cargo && !t.vid && t.s > L.sLane + 20) { if (t.req && !t.asked) { t.req.cancel(); t.req = null; } if (!t.req) t.cargo = sim.takeNow(); }
      if (!t.cargo && !t.req) { // בוחרים מראש מכולה, רק מפרץ שעוד לפנינו
        t.w -= dt;
        if (t.w <= 0) {
          t.w = 1;
          const r = sim.requestRoad();
          if (r) { const s = nearS(R, LANE_OUT, r.z - CONT_DECK.z, L.sLane, L.sOut); if (s > t.s + 3) { t.req = r; t.reqS = s; t.asked = false; } else r.cancel(); }
        }
        if (!t.req) stop = Math.max(L.sLane + 4, Math.min(L.sOut - 6, t.s + 0.2));
      }
      if (t.req) {
        stop = t.reqS;
        if (!t.asked && stop - t.s < 22) {
          t.asked = true;
          const y = opts.groundAt(LANE_OUT, t.req.z) + CONT_DECK.y;
          t.req.load({ get x() { return t.x + Math.sin(-t.h) * CONT_DECK.z; }, get z() { return t.z + Math.cos(t.h) * CONT_DECK.z; }, y, ready: () => t.s > t.reqS - 0.06 && t.v < 0.08, got: (u) => { t.cargo = u; t.req = null; t.go = 1.6; } });
        }
      }
      if (t.go > 0) { t.go -= dt; stop = t.s; }
      if (t.s < L.sMerge + 0.5 && !laneClear(L.out, 16)) stop = Math.min(stop, L.sMerge);
      if (t.s < 6 && t.s < L.sLane && !crossClear(oppIn || (oppIn = E.nearestLane(GATE_IN.x - 1.8, GATE_IN.z, Math.PI, 14, ['road']) || L.out), t.wt || 0)) stop = Math.min(stop, 3);
    } else {
      if (t.cargo || (L.st && L.st.t >= 0 && L.st.truck === t) || (L.hide0 < 1e8 && t.w > 0)) stop = L.sStop;
      const here = t.s > L.sStop - 0.06 && t.v < 0.08;
      if (L.D.kind === 'door') {
        if (here && t.cargo) { t.w = L.wait; opts.log && opts.log(t, 'delivered'); drop(t); }
        else if (t.w > 0 && !t.cargo) t.w -= dt;
        t.hid = t.s > L.hide0 && t.s < L.hide1;
      } else if (here && t.cargo && L.st.t < 0) { L.st.t = 0; L.st.truck = t; }
      if (t.s < L.sMerge + 0.5 && !laneClear(L.out, 16)) stop = Math.min(stop, L.sMerge);
    }
    // מהירות: פניות, עצירות, ומי שלפניי
    at(R, Math.min(R.L, t.s + 5), _p);
    const dh = Math.abs(Math.atan2(Math.sin(_p.h - t.h), Math.cos(_p.h - t.h)));
    let vm = dh > 0.1 ? 3.4 : 6.5;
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
    if (t.s >= R.L - 0.05) nextLeg(t);
  }
  let oppIn = null;
  function drop(t) { const u = t.cargo; t.cargo = null; if (u) sim.kill(u); }
  function nextLeg(t) {
    if (t.mode === 'port') set(t, 'go', t.d.go, t.d.go.s0);
    else if (t.mode === 'go') set(t, 'dest', t.d.leg, 0);
    else if (t.mode === 'dest') { t.trips++; set(t, 'back', t.d.back, t.d.back.s0); } else { t.d = dests[(dests.indexOf(t.d) + 1) % dests.length]; set(t, 'port', port, 0); }
    if (isRoad(t) && t.vid) { // הרכב האמיתי נכנס לתנועה
      V().carry(t.vid, null);
      const hit = t.mode === 'go' ? port.out : t.d.leg.out;
      const a = E.adopt(t.vid, TYPE, hit.lane, hit.s, { owner: 'port', route: { groups: t.leg.groups }, haul: t });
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
      t.x = a.x; t.z = a.z; t.h = a.h; t.v = a.v;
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
    const ag = E.spawnAt(sg.ln, ls, { type: TYPE, owner: 'port', route: { groups: L.groups }, haul: t, color: t.color });
    if (!ag) { t.cool = 3; return; }
    ag.routeK = k; t.agent = ag; t.vid = ag.vid;
    drv.rebuildPath(ag);
  }
  const entryBusy = (t) => { const L = t.mode === 'go' ? t.d.leg : port; for (const o of trucks) if (o !== t && o.leg === L && o.s < LEN + 5) return true; return false; };
  // לקראת סוף הדרך — מאטים לפנייה אל החצר (IDM מול "קיר" רחוק, המהירות לא יורדת מתחת ל-4 מ"ש)
  function acc(a, v, v0, p) {
    const t = a.haul;
    if (!t || !isRoad(t) || a.lane.group !== t.leg.last) return 1e9;
    const d = t.leg.end.s - a.s;
    if (d > 60 || d < -8) return 1e9;
    if (entryBusy(t)) return E.idm(v, v0, Math.max(0.05, d - 9 + p.s0), v, p); // מישהו עומד בכניסה לחצר — מחכים מאחוריו
    return E.idm(v, Math.min(v0, Math.max(4, Math.sqrt(16 + 2 * 1.4 * Math.max(0, d)))), 1e3, 0, p);
  }
  let near = true;
  let turn = 0;
  let idle = false, idleT = 0, idleN = 0;
  function step(dt1, focus, nearPort = true) {
    near = nearPort;
    if (!ready) { if (gen === false) return; gen = gen || build(); if (gen.next().done) gen = false; return; }
    // אף משאית לא ליד השחקן ואין להן רכב אמיתי: כל המשאיות יחד, צעד אחד מכל 4 באורך של ארבעה
    if (idle) { idleT += dt1; if (++idleN < 4) return; dt1 = idleT; idleN = 0; idleT = 0; }
    const was = idle; idle = true;
    turn++;
    for (const t of trucks) {
      if (t.agent || t.vid || (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2 <= 230400) idle = false;
      // רחוק מהשחקן (450 מ' — רכב אמיתי נבנה רק מ-NEAR) ובלי רכב אמיתי: צעד אחד מכל 4, באורך של ארבעה
      let dt = dt1 + t.hold; t.hold = 0;
      if (!was && !t.agent && !t.vid && ((turn + t.i) & 3) && (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2 > 202500) { t.hold = dt; continue; }
      if (isRoad(t)) { road(t, dt, focus); if (isRoad(t)) continue; }
      yard(t, dt);
      if (isRoad(t)) continue;
      // רכב אמיתי בחצר — רק ליד השחקן, ולא כשהוא בתוך המחסן
      const d2 = (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2;
      if (t.vid && !V().get(t.vid)) t.vid = null;
      if (t.vid && (t.hid || d2 > FAR * FAR)) { V().despawn(t.vid); t.vid = null; }
      if (!t.vid && !t.hid && d2 < NEAR * NEAR) { t.vid = V().spawn(TYPE, { x: t.x, z: t.z, heading: t.h }, { driver: 'ai', color: t.color }) || null; }
      if (t.vid) V().carry(t.vid, { x: t.x, z: t.z, heading: t.h, speed: t.v }, dt);
    }
    for (const d of dests) { const q = d.leg.st; if (q && (q.t >= 0 || q.x == null || q.pile.length > 1)) stacker(d.leg, dt1, focus); } // עומדת בלי עבודה — כבר במקומה
    // המכולה על המשאית (לחישובים; הציור לוקח את התנוחה של הרכב עצמו)
    for (const t of trucks) if (t.cargo) { const u = t.cargo; u.x = t.x - Math.sin(t.h) * CONT_DECK.z; u.z = t.z + Math.cos(t.h) * CONT_DECK.z; u.h = t.h; u.y = (t.gy || 0) + CONT_DECK.y; u.truck = t; }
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

  return {
    step, acc, trucks, dests, opp: () => (oppIn ? oppIn.lane : null), pushed: () => pushed,
    yardCars() { yc.length = 0; for (const t of trucks) if (t.vid && !t.agent) yc.push(t); return yc; }, port: () => port,
    ready: () => ready,
    onDrop(a) { const t = a.haul; if (t && t.agent === a) { t.agent = null; t.vid = null; t.cool = 3; } a.haul = null; },
    snapshot: () => trucks.map((t) => ({ id: t.id, mode: t.mode, dest: t.d.D.id, s: Math.round(t.s), L: Math.round(t.leg.R.L), x: Math.round(t.x), z: Math.round(t.z), v: Math.round(t.v * 10) / 10, real: !!t.vid, agent: !!t.agent, cargo: t.cargo ? t.cargo.boxes[0].num : null, trips: t.trips })),
    dispose() { for (const t of trucks) if (t.vid && !t.agent) { try { V().despawn(t.vid); } catch { /* */ } } },
  };
}
