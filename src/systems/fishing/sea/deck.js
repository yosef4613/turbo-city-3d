// מי שעל הסירה: הסקיפר (גבר, דמות מלאה — npc) ויוסף. יוסף עולה בהליכה מקצה המזח, עומד או יושב על הסיפון, הולך עליו (W A S D),
// ונוטה עם הסירה (player.puppet עם vid). המצלמה: סביב יוסף עם העכבר (player.cameraCut 'hold' + cameraMove).
// מערכת הסירה: x ימינה, y למעלה מקו המים, z אחורה.
import { wrap } from './model.js';

const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// הסיפון של כל סירה: y — גובה הרצפה, aft — המלבן שהולכים עליו [x0, x1, z0, z1], fish — איפה עומד הדייג, seat — המושב שליד הסקיפר, step — איפה עולים (מצד המזח)
export const DECKS = {
  seagull: { y: 0.9, aft: [-0.82, 0.82, 1.02, 2.5], fish: [0.5, 1.75], seat: [0.43, -0.3], helm: [-0.43, -0.3], lift: 1.05 },
  schoolboat: { y: 0.88, aft: [-0.78, 0.78, 1.0, 2.4], fish: [0.48, 1.7], seat: [0.43, -0.3], helm: [-0.43, -0.3], lift: 1.03 },
  albatross: { y: 1.05, aft: [-0.98, 0.98, 1.25, 2.95], fish: [0.66, 2.1], seat: [0.5, -0.38], helm: [-0.5, -0.38], lift: 1.2 },
  // הסירות של חנות הסירות (מכונה 76): הרצפה הפנויה נמדדה מהדגם עצמו עם ציוד הדיג המלא. troll — איפה עומדים בטרולינג; cam — מרחק
  // המצלמה; back — כמה המצלמה זזה לירכתיים בזמן הדיג (2.5; ביאכטה הגדולה הדגל מסתיר); show — לאן זזה המצלמה כשמציגים את הדג (‎+ לירכתיים)
  boat_f600: { y: 0.5, aft: [-0.75, 0.75, 2.3, 2.45], fish: [0.62, 2.1] },
  boat_f740: { y: 0.6, aft: [-1, 1, 2.75, 3], fish: [0.95, 2.5] },
  boat_f1100: { y: 0.9, aft: [-1.3, 1.3, 3.35, 3.5], fish: [1.3, 3.6], troll: [1.3, 5.1], cam: 9 },
  boat_m600: { y: 0.52, aft: [-0.75, 0.75, 1.15, 1.3], fish: [0.72, 1.1] },
  boat_m650: { y: 0.44, aft: [-0.8, 0.8, 1.32, 1.45], fish: [0.74, 0.9], show: -1.15 },
  boat_m800: { y: 0.62, aft: [-1, 1, 3.2, 3.7], fish: [0.95, 3.45], cam: 7.5 },
  boat_s720: { y: 0.52, aft: [-0.4, 0.4, 1.4, 1.9], fish: [0.72, 2.3], troll: [0.5, 2.35], cam: 7.5 },
  boat_y46: { y: 1.15, aft: [-1.5, 1, 5.7, 6], fish: [1.1, 5.9], troll: [1, 6.05], cam: 9 },
  boat_y60: { y: 1.6, aft: [-1.6, 1.6, 7.9, 8.05], fish: [1.65, 8.2], troll: [1.65, 8.7], cam: 10, back: 0.7 },
};

export function createDeck(ctx, D) {
  const V = () => ctx.api('vehicles'), P = () => ctx.api('player'), N = () => ctx.api('npc');
  const S = { b: null, x: 0, z: 0, h: Math.PI / 2, sit: 0, speed: 0, hop: null, on: false, camOn: false, camMode: 'orbit', yawOff: 0, view: { yaw: 0, pitch: 0, idle: 9 }, lastYaw: null, shot: null, dist: 5.2, cy: 0, pose: null };
  const dk = (b) => DECKS[b.def.type];

  // נקודה מקומית → עולם, לפי הסימולציה (בלי הנטייה — למצלמה)
  function world(b, x, y, z, out = {}) { const p = b.pose, s = Math.sin(p.heading), c = Math.cos(p.heading); out.x = p.x + x * c - z * s; out.y = (p.y || 0) + y; out.z = p.z + x * s + z * c; return out; }

  // ---------- הסקיפר ----------
  const crew = new Map(); // boat.id → {id, at}
  const npcId = (b) => D.skipper.id + '_' + b.id;
  const LOOK = { shahaf: {}, albatros: { main: '#7a2e2a', cap: 1, beard: '#8a8378', hair: '#8f887c', age: 58 }, school: { main: '#c43b2f', beard: '#2a2019', hair: '#2a2019', age: 36 } };
  const NAME = { shahaf: 'אורי', albatros: 'גבריאל', school: 'רפאל המדריך' };
  function lookFor(b) { const L = JSON.parse(JSON.stringify(D.skipper.look)), o = LOOK[b.id] || {}; L.name = NAME[b.id]; if (o.main) L.outfit.main = o.main; if (o.beard) L.beard.color = o.beard; if (o.hair) { L.hair.color = o.hair; L.brows.color = o.hair; } if (o.age) L.age = o.age; return L; }
  // המקום על המזח: ליד הירכתיים של הסירה, פונה אל מי שבא
  const pierSpot = (b) => ({ x: b.def.berth.deck[0] + 1.5, z: b.def.berth.deck[1] - 1.55, heading: Math.PI / 2 });
  function skipperOn(b) {
    const n = N(); if (!n || !n.spawn) return;
    const id = npcId(b); if (crew.has(b.id) && n.get(id)) return;
    const q = pierSpot(b), y = ctx.api('world').deckAt ? ctx.api('world').deckAt(q.x, q.z) : 1.7;
    if (n.spawn(id, { ...q, y: y ?? 1.7, look: lookFor(b) }) !== false) crew.set(b.id, { id, at: 'pier' });
  }
  function skipperOff(b) { const c = crew.get(b.id); if (!c) return; crew.delete(b.id); const n = N(); if (n && n.get(c.id)) { n.follow(c.id, null); n.despawn(c.id); } }
  // at: 'pier' | 'helm' | 'mate' (המושב השני, כשיוסף נוהג) | 'aft' (עוזר ליד הדייג)
  // side — באיזה צד של הסירה הוא עומד (‎±1): ליד הדייג ולא בתוכו. 'help' — צעד אליו, עם הרשת
  function skipperAt(b, at, side = -1) {
    const c = crew.get(b.id), n = N(); if (!c || !n || (c.at === at && c.side === side)) return; c.side = side;
    const from = c.at; c.at = at;
    if (at === 'pier') { const q = pierSpot(b), y = 1.7; n.follow(c.id, () => ({ x: q.x, y, z: q.z, heading: q.heading, state: 'stand' })); return; }
    const d = dk(b), spot = at === 'helm' ? [d.helm[0], d.helm[1], 0, 'sit'] : at === 'mate' ? [d.seat[0], d.seat[1], 0, 'sit'] : at === 'help' ? [-side * d.fish[0] * 0.8, d.fish[1] - 0.95, -side * 1.9, 'stand'] : [side * d.fish[0] * 0.95, d.aft[2] + 0.15, -side * 2.2, 'stand'];
    const y = spot[3] === 'sit' ? d.y + 0.44 - 0.42 : d.y, o = { vid: b.vid, lx: spot[0], ly: y, lz: spot[1], lh: spot[2], state: spot[3], stand: spot[3] !== 'sit' };
    // מהמזח אל הסירה — צעד קצר מעל הדופן
    let t = from === 'pier' ? 0 : 1; const a = pierSpot(b), q = { x: 0, y: 0, z: 0, heading: 0, state: 'walk', speed: 1.5 };
    let last = ctx.clock.t;
    n.follow(c.id, () => {
      t += (ctx.clock.t - last) / 1.1; last = ctx.clock.t; o.vid = b.vid;
      if (t >= 1 || !b.vid) return o;
      const w = world(b, spot[0], y, spot[1]), k = t * t * (3 - 2 * t); q.x = a.x + (w.x - a.x) * k; q.z = a.z + (w.z - a.z) * k; q.y = 1.7 + (w.y - 1.7) * k + 0.4 * Math.sin(k * Math.PI); q.heading = Math.atan2(w.x - a.x, -(w.z - a.z)); return q;
    });
  }
  const say = (b, text, sec = 3.4) => { if (b.own) return; const c = crew.get(b.id), n = N(), u = ctx.api('ui'); u.subtitle(NAME[b.id], text, sec * 1000); if (c && n && n.talk) n.talk(c.id, true, text, sec); };

  // קצה האבן שהסירה קשורה אליו: המזח שלה, או שובר הגלים (b.land — D.landing)
  const quay = (b) => (b.land || b.def.berth).deck;

  // ---------- יוסף על הסיפון ----------
  function board(b, done) {
    const p = P().position(), d = dk(b), g = { x: p.x, y: p.y, z: p.z };
    S.b = b; S.on = true; S.sit = 0; S.speed = 0; S.x = cl(0.55, d.aft[0], d.aft[1]); S.z = d.aft[2] + 0.35; S.h = 0;
    // הצד של המזח: הסירה עם החרטום דרומה → המזח (מזרח) הוא בצד שמאל שלה
    const lx = (quay(b)[0] - b.pose.x) * Math.cos(b.pose.heading); S.x = lx > 0 ? d.aft[1] - 0.15 : d.aft[0] + 0.15;
    S.hop = { t: 0, T: 0.95, from: g, dir: 1, done };
    P().setCrewed(true); P().enter(b.vid);
    camera(true);
  }
  function ashore(b, done) {
    const d = dk(b), lx = (quay(b)[0] - b.pose.x) * Math.cos(b.pose.heading), edge = lx > 0 ? d.aft[1] : d.aft[0];
    S.x = edge; S.z = cl(b.def.type === 'albatross' ? 1.6 : 1.3, d.aft[2], d.aft[3]); S.sit = 0;
    const q = quay(b); S.hop = { t: 0, T: 0.95, to: { x: q[0] + (b.land ? -0.9 : 1.3), y: b.land ? b.land.y : 1.7, z: cl(world(b, 0, 0, S.z).z, q[1] - 1.6, q[1] + 1.6) }, dir: -1, done };
  }
  function off(at, heading) { // סוף: יוסף חוזר להיות הולך רגל רגיל
    camera(false); S.on = false; S.b = null; S.hop = null; S.lastYaw = null; S.shot = null;
    P().setAction(null, { prop: null }); P().puppet(null); P().setCrewed(false);
    if (at) { if (P().mode() === 'drive') P().exit(); if (P().mode() === 'foot') P().teleport(at.x, at.z, heading ?? Math.PI / 2); }
  }
  function seat(on) { S.sit = on ? 1 : 0; const d = dk(S.b); if (!d.seat) { S.sit = 0; S.x = 0; S.z = (d.aft[2] + d.aft[3]) / 2; S.h = Math.PI; S.speed = 0; return; } if (on) { S.x = d.seat[0]; S.z = d.seat[1]; S.h = 0; } else { S.x = d.seat[0] > 0 ? 0.45 : -0.45; S.z = d.aft[2] + 0.2; S.h = Math.PI; } S.speed = 0; }
  // מסירים את יוסף מהסיפון כשהוא עובר להגה: הנהיגה הרגילה (יושב, הידיים על ההגה)
  function helm(on) { if (on) { camera(false); P().setAction(null, { prop: null }); P().puppet(null); P().setCrewed(false); S.on = false; } else { P().setCrewed(true); S.on = true; seat(true); camera(true); } }

  const PU = { x: 0, y: 0, z: 0, heading: 0, speed: 0, run: 0, seat: 0, seatH: 0.44, visible: true, vid: null, lx: 0, ly: 0, lz: 0, lh: 0 };
  const W = {};
  // walk — מותר ללכת עכשיו (WASD) · fixed {x, z, h} — עומד במקום קבוע (דיג)
  function step(dt, o = {}) {
    const b = S.b; if (!S.on || !b || !b.vid) return;
    const d = dk(b), inp = ctx.input;
    P().viewInto(S.view);
    if (S.hop) {
      const h = S.hop; h.t += dt; const k = cl(h.t / h.T, 0, 1), e = k * k * (3 - 2 * k), at = world(b, S.x, d.y, S.z, W), f = h.dir > 0 ? h.from : at, to = h.dir > 0 ? at : h.to;
      PU.vid = null; PU.x = f.x + (to.x - f.x) * e; PU.z = f.z + (to.z - f.z) * e; PU.y = f.y + (to.y - f.y) * e + 0.42 * Math.sin(e * Math.PI); PU.heading = Math.atan2(to.x - f.x, -(to.z - f.z)); PU.speed = 1.7; PU.seat = 0; PU.run = 0;
      P().puppet(PU);
      if (k >= 1) { S.hop = null; S.h = wrap(PU.heading - b.pose.heading); if (h.done) h.done(); }
      camStep(dt); return;
    }
    const ax = o.walk ? inp.axis('x') : 0, ay = o.walk ? inp.axis('y') : 0;
    if (o.fixed) { const f = o.fixed; const dx = f.x - S.x, dz = f.z - S.z, q = Math.hypot(dx, dz); S.sit = 0; if (q > 0.04) { const v = Math.min(1.3, q * 5); S.x += (dx / q) * v * dt; S.z += (dz / q) * v * dt; S.speed = v; S.h += wrap(Math.atan2(dx, -dz) - S.h) * Math.min(1, dt * 7); } else { S.speed = 0; S.h += wrap(f.h - S.h) * Math.min(1, dt * 6); } }
    else if (ax || ay) {
      if (S.sit) seat(false);
      const a = Math.atan2(ax, ay) + S.view.yaw + (S.camMode === 'orbit' ? S.yawOff : 0) - b.pose.heading, v = 1.35;
      S.h += wrap(a - S.h) * Math.min(1, dt * 9); const x0 = S.x, z0 = S.z;
      S.x = cl(S.x + Math.sin(a) * v * dt, d.aft[0], d.aft[1]); S.z = cl(S.z - Math.cos(a) * v * dt, d.aft[2], d.aft[3]);
      S.speed = Math.hypot(S.x - x0, S.z - z0) / dt;
    } else S.speed = damp(S.speed, 0, 14, dt);
    world(b, S.x, d.y, S.z, W);
    PU.vid = b.vid; PU.lx = S.x; PU.ly = d.y; PU.lz = S.z; PU.lh = S.h; PU.x = W.x; PU.y = W.y; PU.z = W.z; PU.heading = b.pose.heading + S.h; PU.speed = S.speed < 0.08 ? 0 : S.speed; PU.seat = S.sit;
    P().puppet(PU);
    camStep(dt);
  }

  // ---------- המצלמה ----------
  const C = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 58 };
  function camera(on) { if (on === S.camOn) return; S.camOn = on; S.cy = 0; if (!on) P().cameraCut(null); else S.first = true; }
  // shot(fn) — שוט של הדיג: fn(C) ממלא את המצלמה; null — חזרה למצלמה שסביב יוסף
  function setShot(fn) { S.shot = fn || null; }
  function camStep(dt) {
    if (!S.camOn || !S.b) return;
    const b = S.b, t = { ...C };
    S.cy = S.cy ? damp(S.cy, b.pose.y || 0, 1.4, dt) : b.pose.y || 0; // הגלים מניעים את הסירה, לא את המצלמה
    const px = PU.x, pz = PU.z, py = S.hop ? PU.y : S.cy + dk(b).y;
    if (S.shot) S.shot(t, { x: px, y: py, z: pz, top: (b.pose.y || 0) + dk(b).y }); // top — הסיפון עצמו, עם הגל: בתמונה עם הדג הראש לא נחתך
    else {
      // הולכים עם הכיוון של הסירה: כשהעכבר נח — המצלמה חוזרת לאט אל מאחוריה
      if (S.lastYaw == null) { S.lastYaw = b.pose.heading; S.yawOff = wrap(b.pose.heading - S.view.yaw) + 0.5; }
      S.yawOff += wrap(b.pose.heading - S.lastYaw); S.lastYaw = b.pose.heading;
      if (S.view.idle > 2.5 && Math.abs(b.pose.speed) > 3) S.yawOff = S.yawOff + wrap(b.pose.heading + 0.42 - S.view.yaw - S.yawOff) * Math.min(1, dt * 0.7);
      const yaw = S.view.yaw + S.yawOff, pt = cl(S.view.pitch, -0.7, 0.12), dist = dk(b).cam || (b.def.type === 'albatross' ? 7.4 : 6.2), ch = Math.cos(pt);
      t.lx = px + Math.sin(yaw) * 0.6; t.lz = pz - Math.cos(yaw) * 0.6; t.ly = py + 1.25;
      t.x = px - Math.sin(yaw) * dist * ch; t.z = pz + Math.cos(yaw) * dist * ch; t.y = Math.max(0.9, py + 1.35 - Math.sin(pt) * dist); t.fov = 58;
    }
    if (S.first) { Object.assign(C, t); S.first = false; P().cameraCut({ ...C, duration: 1e9, then: 'hold', blend: 0.8 }); return; }
    const k = S.shot ? 5 : 11; for (const q of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) C[q] = damp(C[q], t[q], k, dt);
    // הסירה נוסעת מהר: ההחלקה לא נשארת מאחור
    { const v = b.pose.speed, h = b.pose.heading, vx = Math.sin(h) * v * dt, vz = -Math.cos(h) * v * dt, r = Math.exp(-k * dt); C.x += vx * r; C.z += vz * r; C.lx += vx * r; C.lz += vz * r; }
    if (!P().cameraMove(C.x, C.y, C.z, C.lx, C.ly, C.lz, C.fov)) P().cameraCut({ ...C, duration: 1e9, then: 'hold', blend: 0.001 });
  }

  return {
    S, world, board, ashore, off, seat, helm, step, camera, setShot, skipperOn, skipperOff, skipperAt, say, name: (b) => NAME[b.id], has: (type) => !!DECKS[type], npc: (b) => crew.get(b.id) || null, deckOf: dk, C,
    dispose() { for (const id of [...crew.keys()]) skipperOff({ id }); if (S.on) off(null); },
  };
}
