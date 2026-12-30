// הסירות של מועדון השייט: עומדות באמת במעגן (קצה המזח), יוצאות, חוזרות ונקשרות. "מוות וחיים" רק לפי מרחק מהמרינה (עד 320 מ' — שם הסירה בגודל של כמה פיקסלים).
// הנהיגה של הסקיפר: פקודות רגילות לסירה (vehicles.setControls) לאורך נתיב; ההצמדה למזח, הקשירה והעוגן — vehicles.setHold (קפיץ מרוסן).
// b.mode: 'moored' קשורה · 'route' הסקיפר משיט (b.path) · 'dock' תמרון אל/מהמזח · 'helm' השחקן נוהג · 'anchor' עוגן · 'idle' נסחפת
import { wrap, headingOf, KNOT } from './model.js';

const SPAWN_R = 320, DROP_R = 390;
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };

export function createFleet(ctx, D, model) {
  const V = () => ctx.api('vehicles');
  const M = D.marina;
  const boats = D.boats.map((def) => ({
    def, id: def.id, vid: null, land: null, mode: 'moored', path: null, i: 0, vmax: 0, seq: null, onArrive: null,
    hold: { x: def.berth.x, z: def.berth.z, heading: def.berth.heading, k: 1.4, ky: 1.6, slack: 0.04 }, pose: { x: def.berth.x, y: 0, z: def.berth.z, heading: def.berth.heading, speed: 0 }, trollA: 0, wait: 0,
  }));
  const byId = (id) => boats.find((b) => b.id === id) || null;
  const byVid = (vid) => (vid ? boats.find((b) => b.vid === vid) || null : null);

  // ---------- גרף הדרכים בים ----------
  const nodes = [], edges = [];
  const node = (x, z) => { let k = nodes.findIndex((n) => Math.hypot(n[0] - x, n[1] - z) < 2); if (k < 0) { k = nodes.length; nodes.push([x, z]); edges.push([]); } return k; };
  const link = (a, b) => { if (a === b || edges[a].some((e) => e[0] === b)) return; const d = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]); edges[a].push([b, d]); edges[b].push([a, d]); };
  const mouth = [M.mouth, M.out, M.sea].map(([x, z]) => node(x, z));
  link(mouth[0], mouth[1]); link(mouth[1], mouth[2]);
  for (const s of D.spots) { let k = mouth[2]; for (const [x, z] of [...s.way, [s.x, s.z]]) { const j = node(x, z); link(k, j); k = j; } }
  // קו ישר בים: מים עמוקים לכל אורכו, ולא דרך הרציפים ושובר הגלים (הם לא חלק מהקרקעית)
  function clear(x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(L / 12)), H = ctx.api('world').heightAt;
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n;
      if (!(H(x, z) < -1.0)) return false;
      if (x > 778 && z > 1026 && z < 1212) return false; // שובר הגלים והרציפים
      if (x > 786 && z > 1216 && z < 1250) return false; // המעבורת של האי, כשהיא קשורה בפתח (shared/ferry.js)
    }
    return true;
  }
  // מ-(x, z) אל נקודה בים (דיקסטרה קטן); מהאגן ואליו — תמיד דרך הפתח
  function route(x, z, tx, tz) {
    const n = nodes.length, dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
    const inside = model.inBasin(x, z), toIn = model.inBasin(tx, tz);
    if (!inside && !toIn && clear(x, z, tx, tz)) return [[tx, tz]];
    for (let k = 0; k < n; k++) if (inside ? k === mouth[0] : clear(x, z, nodes[k][0], nodes[k][1])) dist[k] = Math.hypot(nodes[k][0] - x, nodes[k][1] - z);
    if (dist.every((d) => d === Infinity)) { let b = 0, bd = Infinity; for (let k = 0; k < n; k++) { const d = Math.hypot(nodes[k][0] - x, nodes[k][1] - z); if (d < bd) { bd = d; b = k; } } dist[b] = bd; }
    for (;;) { let u = -1; for (let k = 0; k < n; k++) if (!done[k] && dist[k] < Infinity && (u < 0 || dist[k] < dist[u])) u = k; if (u < 0) break; done[u] = true; for (const [w, d] of edges[u]) if (dist[u] + d < dist[w]) { dist[w] = dist[u] + d; prev[w] = u; } }
    let end = -1, bd = Infinity;
    for (let k = 0; k < n; k++) if (toIn ? k === mouth[0] : clear(nodes[k][0], nodes[k][1], tx, tz)) { const d = dist[k] + Math.hypot(nodes[k][0] - tx, nodes[k][1] - tz); if (d < bd) { bd = d; end = k; } }
    const out = [];
    for (let k = end; k >= 0; k = prev[k]) out.unshift(nodes[k].slice());
    out.push([tx, tz]);
    return out;
  }

  // ---------- לוח השם על הדופן (כמו "הדולפין" של קפטן נחום) ----------
  let plates = null;
  function readPose(b) { const v = b.vid && V().getInto ? V().getInto(b.vid, b.pose) : b.vid ? V().get(b.vid) : null; if (v && v !== b.pose) Object.assign(b.pose, v); return !!v; }

  function spawn(b, at) {
    const q = at || b.def.berth;
    b.vid = V().spawn(b.def.type, { x: q.x, z: q.z, heading: q.heading }, { driver: 'none' });
    V().setLocked(b.vid, true); V().setDamageMul(b.vid, 0);
    readPose(b);
    if (!at) moor(b);
    if (plates) plates.add(b);
  }
  function moor(b) { const q = b.def.berth; b.land = null; b.mode = 'moored'; b.path = null; b.seq = null; b.hold.x = q.x; b.hold.z = q.z; b.hold.heading = q.heading; b.hold.k = 1.4; b.hold.ky = 1.6; b.hold.slack = 0.04; if (b.vid) V().setHold(b.vid, b.hold); }
  function drop(b) { if (plates) plates.drop(b); if (b.vid && V().get(b.vid)) V().despawn(b.vid); b.vid = null; }

  // ---------- פקודות ----------
  const ZERO = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, reverse: 0, keys: 0 }, K = { ...ZERO };
  function free(b) { if (b.vid) V().setHold(b.vid, null); }
  function go(b, pts, vmax, onArrive, o = {}) { free(b); b.mode = 'route'; b.path = pts; b.i = 0; b.vmax = vmax; b.onArrive = onArrive || null; b.stopEnd = o.stop !== false; b.stuck = 0; }
  // רצף הצמדה: כל קטע — מהמקום הנוכחי אל {x, z, heading, T}; turn — כיוון הסיבוב (‎+1 עם השעון)
  function glide(b, segs, done) { b.mode = 'dock'; b.seq = { segs, k: 0, t: 0, from: null, done }; b.hold.k = 1.6; b.hold.ky = 1.8; b.hold.slack = 0; b.hold.x = b.pose.x; b.hold.z = b.pose.z; b.hold.heading = b.pose.heading; V().setHold(b.vid, b.hold); V().setControls(b.vid, ZERO); }
  // יציאה מהמעגן: הסקיפר הודף מהמזח ויוצא לנתיב
  function leaveBerth(b, then) { const q = b.def.berth; glide(b, [{ x: q.x - 3.2, z: q.z + 0.6, heading: q.heading, T: 3 }], then); }
  // כניסה: עולים צפונה בנתיב, מסתובבים במקום מול המעגן, ונצמדים
  function dock(b, then) {
    const q = b.def.berth, near = Math.hypot(b.pose.x - q.x, b.pose.z - q.z) < 9;
    const end = [{ x: q.x - 4, z: q.z, heading: q.heading, T: near ? 3 : 7.5 }, { x: q.x, z: q.z, heading: q.heading, T: 3.6 }];
    // קשורים רק כשהסירה באמת במעגן. נתקעה בדרך — עוד ניסיון, ואחרי שלושה מניחים אותה במקום
    let n = 0; const check = () => {
      const d = Math.hypot(b.pose.x - q.x, b.pose.z - q.z);
      const turned = Math.abs(wrap(b.pose.heading - q.heading)) < 0.3; if ((d > 1.6 || !turned) && ++n < 3) { glide(b, [{ x: q.x, z: q.z, heading: q.heading, T: 3 + d * 0.5 }], check); return; }
      if (d > 1.6) V().teleport(b.vid, { x: q.x, z: q.z, heading: q.heading });
      moor(b); if (then) then();
    };
    glide(b, end, check);
  }
  function goHome(b, vmax, then) {
    const q = b.def.berth, last = [M.lane - 1, q.z + 13];
    // בתוך המרינה ולא בנתיב (ליד שובר הגלים, בין הרציפים): קודם נהדפים אל אמצע הנתיב ומיישרים צפונה, ואז ממשיכים
    if (model.inBasin(b.pose.x, b.pose.z) && b.pose.z > last[1] - 8 && (Math.abs(b.pose.x - M.lane) > 5 || Math.abs(wrap(b.pose.heading)) > 0.9) && !b.lined) {
      b.lined = true; const z = Math.max(b.pose.z, last[1]); glide(b, [{ x: M.lane, z, heading: 0, T: 4 + Math.abs(b.pose.x - M.lane) * 0.35 }], () => goHome(b, vmax, then)); return;
    }
    b.lined = false;
    const pts = model.inBasin(b.pose.x, b.pose.z) ? [last] : [...route(b.pose.x, b.pose.z, M.mouth[0], M.mouth[1]).slice(0, -1), last];
    if (Math.hypot(b.pose.x - q.x, b.pose.z - q.z) < 16) { dock(b, then); return; }
    go(b, pts, vmax, () => dock(b, then), { stop: true });
  }
  function anchor(b, x, z, heading) { b.mode = 'anchor'; b.path = null; b.hold.x = x; b.hold.z = z; b.hold.heading = heading; b.hold.k = 0.35; b.hold.ky = 0.22; b.hold.slack = 0.9; V().setHold(b.vid, b.hold); V().setControls(b.vid, ZERO); }
  // קשורים לשובר הגלים (D.landing): יוסף יורד לדוג, והסירה מחכה. tie — גם אחרי טעינה
  function tie(b, L) { b.land = L; b.mode = 'anchor'; b.path = null; b.seq = null; b.hold.x = L.x; b.hold.z = L.z; b.hold.heading = L.heading; b.hold.k = 1.4; b.hold.ky = 1.6; b.hold.slack = 0.04; V().setHold(b.vid, b.hold); V().setControls(b.vid, ZERO); }
  function land(b, L, vmax, then) {
    const end = () => { const far = Math.hypot(b.pose.x - M.lane, b.pose.z - L.z); glide(b, [{ x: M.lane, z: L.z + 3, heading: 0, T: 5 + far * 0.35 }, { x: L.x + 3.4, z: L.z, heading: L.heading, T: 9 }, { x: L.x, z: L.z, heading: L.heading, T: 3.6 }], check); };
    // כמו במעגן: "קשורים" רק כשהסירה באמת שם
    let n = 0; const check = () => {
      const d = Math.hypot(b.pose.x - L.x, b.pose.z - L.z), turned = Math.abs(wrap(b.pose.heading - L.heading)) < 0.3;
      if ((d > 1.2 || !turned) && ++n < 4) { glide(b, [{ x: L.x, z: L.z, heading: L.heading, T: 1.5 + d * 0.5 }], check); return; }
      if (d > 1.2) V().teleport(b.vid, { x: L.x, z: L.z, heading: L.heading });
      tie(b, L); if (then) then();
    };
    if (model.inBasin(b.pose.x, b.pose.z)) { end(); return; }
    go(b, [...route(b.pose.x, b.pose.z, M.mouth[0], M.mouth[1]).slice(0, -1), [M.lane, L.z + 16]], vmax, end, { stop: true });
  }
  function leaveLand(b, then) { const L = b.land; glide(b, [{ x: L.x + 3.4, z: L.z, heading: L.heading, T: 3 }, { x: M.lane, z: L.z, heading: Math.PI, T: 9 }], () => { b.land = null; if (then) then(); }); }
  function troll(b, spot, kn) { free(b); b.mode = 'troll'; b.spot = spot; b.vmax = kn * KNOT; b.trollA = Math.atan2(b.pose.z - spot.z, b.pose.x - spot.x); }

  function steerTo(b, x, z, v) {
    const p = b.pose, dh = wrap(headingOf(x - p.x, z - p.z) - p.heading), sp = p.speed;
    const want = Math.abs(dh) > 1.1 ? Math.min(v, 2.6) : v * (1 - 0.55 * Math.min(1, Math.abs(dh)));
    K.steer = cl(dh * 1.7, -1, 1); K.throttle = sp < want ? cl((want - sp) * 0.55 + (want / Math.max(4, vmaxOf(b))) ** 2, 0.06, 1) : 0; K.brake = sp > want + 1.2 && sp > 1.6 ? 0.45 : 0; K.reverse = 0;
    V().setControls(b.vid, K);
  }
  const vmaxOf = (b) => (V().spec(b.def.type) || { vmax: 11 }).vmax;

  // המעבורת והאוניות: הסקיפר מחכה כשמישהו גדול חוצה את הדרך שלפניו (traffic.fleet). מי שקשור לרציף לא חוצה: המעבורת לנה במרינה
  // כל הלילה, ופתח המרינה (sea.json: mouth, out) עובר בין הירכתיים שלה לשובר הגלים
  let shipT = 0, ships = [];
  function blocked(b) {
    if (!ships.length) return false;
    const p = b.pose, fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    for (const s of ships) { const ph = s.phases && s.phases[s.ph]; if (ph && ph.kind === 'dock') continue; const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz); if (d < 24 + (s.L || 40) / 2 && dx * fx + dz * fz > 0) return true; }
    return false;
  }

  function step(b, dt) {
    if (!b.vid) return;
    if (!readPose(b)) { b.vid = null; return; }
    const p = b.pose;
    if (b.mode === 'route') {
      const n = b.path.length, last = b.i >= n - 1, [x, z] = b.path[b.i], d = Math.hypot(x - p.x, z - p.z), basin = model.inBasin(p.x, p.z);
      let v = basin ? Math.min(b.vmax, M.knots * KNOT * 1.25) : b.vmax;
      if (!basin && p.x > M.sea[0] && Math.hypot(M.mouth[0] - p.x, M.mouth[1] - p.z) < 60) v = Math.min(v, b.path[n - 1][0] > 812 && b.path[n - 1][1] < 1230 ? 4 : M.knots * KNOT * 1.25); // בפתח לאט, פנימה והחוצה: סירה שמאיצה באמצע הפנייה מתרחבת עד דופן המעבורת
      if (last && b.stopEnd) v = Math.min(v, Math.max(1.3, d * 0.28));
      if (blocked(b)) { K.steer = 0; K.throttle = 0; K.brake = p.speed > 1.2 ? 0.6 : 0; V().setControls(b.vid, K); b.stuck = 0; return; }
      steerTo(b, x, z, v);
      // פספסנו את הנקודה (עברנו אותה בסיבוב רחב) — גם זה "הגענו"
      const passed = !last && d < 30 && (x - p.x) * Math.sin(p.heading) - (z - p.z) * Math.cos(p.heading) < 0;
      b.stuck = Math.abs(p.speed) < 0.4 ? b.stuck + dt : 0;
      if (d < (last ? 5 : 11) || passed || b.stuck > 14) { b.stuck = 0; if (last) { const f = b.onArrive; b.onArrive = null; b.mode = 'idle'; V().setControls(b.vid, ZERO); if (f) f(); } else b.i++; }
    } else if (b.mode === 'dock') {
      const Q = b.seq, s = Q.segs[Q.k];
      if (!Q.from) Q.from = { x: b.hold.x, z: b.hold.z, h: b.hold.heading, dh: wrap(s.heading - b.hold.heading) };
      Q.t += dt; const e = ease(Q.t / s.T), f = Q.from;
      b.hold.x = f.x + (s.x - f.x) * e; b.hold.z = f.z + (s.z - f.z) * e; b.hold.heading = f.h + f.dh * e;
      if (Q.t >= s.T + (Q.k === Q.segs.length - 1 ? 0.6 : 0)) { Q.k++; Q.t = 0; Q.from = null; if (Q.k >= Q.segs.length) { const g = Q.done; b.seq = null; b.mode = 'idle'; if (g) g(); } }
    } else if (b.mode === 'troll') {
      // מעגל רחב סביב הנקודה, בשיט איטי
      const s = b.spot, a = Math.atan2(p.z - s.z, p.x - s.x) + 0.55; steerTo(b, s.x + Math.cos(a) * 17, s.z + Math.sin(a) * 17, b.vmax);
    } else if (b.mode === 'idle') V().setControls(b.vid, ZERO);
  }

  // סחף של הרוח על סירה חופשית (מקור: ‎.32 × הרוח בקשרים, בפיקסלים לשנייה) — מ-setHold הוא מוחזק
  function drift(b, S, dt) { if ((b.mode === 'helm' || b.mode === 'idle') && b.vid && !model.inBasin(b.pose.x, b.pose.z)) { const a = S.wind * 0.012 * dt * (1 - cl(Math.abs(b.pose.speed) / 6, 0, 0.85)); V().push(b.vid, Math.sin(S.dir) * a, -Math.cos(S.dir) * a); } }

  // במרינה הסירה לא עוברת 5 קשר גם בגז מלא (מקור: BASIN_V) — מי שנכנס מהר מואט ברכות
  function basinCap(b) { V().setSpeedCap(b.vid, b.mode === 'helm' && model.inBasin(b.pose.x, b.pose.z) ? M.knots * KNOT : 0); }

  // פעם בשנייה: מי קרוב מספיק כדי להיות בעולם
  function presence(px, pz) {
    const d = Math.hypot(px - 838, pz - 1140);
    for (const b of boats) {
      if (b.vid && !V().get(b.vid)) b.vid = null;
      if (b.mode === 'moored') { if (!b.vid && d < SPAWN_R) spawn(b); else if (b.vid && d > DROP_R) drop(b); }
      else if (b.mode === 'route' && b.away && Math.hypot(px - b.pose.x, pz - b.pose.z) > DROP_R && b.vid) { drop(b); moor(b); b.away = false; } // חוזרת לבד, ואף אחד לא רואה: כבר במעגן
    }
    return d;
  }
  function seeShips(dt) { shipT -= dt; if (shipT > 0) return; shipT = 0.5; try { const T = ctx.api('traffic'); ships = T.fleet ? T.fleet() : []; } catch { ships = []; } }

  return {
    boats, byId, byVid, presence, step, drift, basinCap, seeShips, go, route, goHome, land, tie, leaveLand, leaveBerth, dock, anchor, troll, free, moor, spawn, drop, clear, readPose,
    helm(b) { free(b); b.mode = 'helm'; b.path = null; b.seq = null; V().setControls(b.vid, ZERO); },
    idle(b) { free(b); b.mode = 'idle'; b.path = null; b.seq = null; },
    setPlates(p) { plates = p; },
    dispose() { for (const b of boats) drop(b); },
  };
}
