// שריפה — סיפור קטן שלם, מההתחלה ועד הסוף (בקשת הבעלים 30.12: "בית שכל הזמן בוער, ואין כבאית שבאה לכבות").
//   start    — נדלקת אש בבניין שיש אליו דרך (fire_spot.js), והכבאית וניידת כבר יוצאות אליו מכיוון תחנת הכיבוי
//   fighting — הכבאית עצרה, הכבאים מתחו צינור, והמים מכבים מוקד אחר מוקד. האש נחלשת רק מהמים, אף פעם לא לפי שעון
//   out      — עשן לבן, הכבאים אוספים וחוזרים לכבאית, והיא נוסעת. הפיח נשאר על החזית לזמן מה, ואז הכול נעלם
// האירוע: scene:event { kind: 'fire', state, x, z, street, area, cause, helped } — החדשות (ui/news.js) והרדיו (audio) מאזינים.
// לכל היותר פעם ב-20 דקות, לא בזמן משימה, לא ליד הבית והמוסך, ולא אותו בניין פעמיים ברצף. נשמר בשמירה וממשיך אחרי טעינה.
// האנשים — fire_crew.js · הציור — fire_fx.js. אף אחד לא נפגע, והסיבה תמיד קלילה.
import * as THREE from 'three';
import { hash1, pointAt } from './lanes.js';
import { createSpots } from './fire_spot.js';
import { createFireFx, Q } from './fire_fx.js';
import { createPeople } from './fire_crew.js';

const EVERY = [1200, 1800], FIRST = [420, 780]; // שניות משחק בין שריפה לשריפה; הראשונה אחרי פתיחת המשחק
const SEE = [120, 300];                         // מ' מהשחקן
const WAY = [210, 340], WAY_WIDE = [180, 640];  // אורך הדרך של הכבאית
const SOOT_T = 240, TRUCK_L = 9.5;
const HEAT_S = { base: 0.105, helped: 0.2 };    // כמה חום המים מורידים בשנייה ממוקד אחד
const PAY = 300;
export const CAUSES = [
  'סיר מרק שנשכח על הגז. המרק לא שרד', 'טוסטר עם שאיפות גדולות מדי', 'עוגה שהייתה בתנור מאתמול', 'מחבת שניסתה להיות מדורה',
  'פופקורן במיקרוגל, 40 דקות במקום 4', 'מנגל במרפסת, קרוב מדי לווילון', 'מגהץ שיצא להפסקה בלי שכיבו אותו', 'תנור חימום שהתאהב במגבת',
  'סיר חמין שהתחיל מוקדם מדי', 'שניצלים שאף אחד לא הפך',
];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const yawOf = (dx, dz) => Math.atan2(dx, dz);

/** T — מה שהתנועה נותנת: { net, world, V, nearestLane, spawnAt, clearAt, visible, deckLift, dropAgent, adopt, agent(vid), agents, blockGroup(group, on), focus } */
export function createFire({ ctx, root, rng, T, now }) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { try { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; } catch { return undefined; } };
  const ground = (x, z) => { const w = api('world'); let y = w && w.raycastGround ? w.raycastGround(x, z) : 0; if (!Number.isFinite(y)) y = w ? w.heightAt(x, z) : 0; return (y || 0) + (call('city', 'standLift', x, z) || 0); };
  const spots = createSpots({ net: T.net, world: T.world, deckLift: T.deckLift, homes: () => call('home', 'pois') || [] });
  const fx = createFireFx(root);
  const people = createPeople({ ground, peds: () => api('peds') });
  // האור — מחוץ לכל קבוצה ותמיד "גלוי" בעוצמה 0: מספר האורות בסצנה קבוע, אחרת כל החומרים המוארים בעיר מתקמפלים מחדש
  const light = new THREE.PointLight(0xff8a3a, 0, 60, 1.6); light.name = 'fire-light'; root.add(light);

  let ev = null, next = lerp(FIRST[0], FIRST[1], rng.next()), recent = [], pool = null, tick = 0, clock = 0, resume = null, siren = null;
  const zone = { on: false, lane: null, s: 0, lat: 0, len: 0, w: 2.6, vids: [] };
  const stat = { fires: 0, done: 0, moved: 0, redo: 0, rejects: 0, arriveT: 0, held: 0 };

  function emit(state) { ctx.emit('scene:event', { kind: 'fire', state, x: Math.round(ev.F.x * 10) / 10, z: Math.round(ev.F.z * 10) / 10, street: ev.street, area: ev.area, cause: ev.cause, helped: !!ev.helped }); }
  // לא רואים את המקום: מאחורי הגב, רחוק, או שבניין מסתיר
  const hiddenAt = (x, z, r = 300) => {
    const f = T.focus, d = Math.hypot(x - f.x, z - f.z); if (d < 70) return false; if (d > r || (d > 95 && !T.visible(x, z))) return true;
    const y0 = ground(f.x, f.z) + 2.4, y1 = ground(x, z) + 2.6, l = Math.hypot(d, y1 - y0), h = call('city', 'raycast', { x: f.x, y: y0, z: f.z }, { x: (x - f.x) / l, y: (y1 - y0) / l, z: (z - f.z) / l }, l - 7);
    return !!h;
  };
  const dist = () => Math.hypot(ev.F.x - T.focus.x, ev.F.z - T.focus.z);

  // ---------- הבניין שבוער ----------
  const hash = (n) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
  // רשת החלונות של הבניין — אותו חישוב כמו city/buildings.js (buildOne): רוחב מפתח, גובה קומה וקומת חנויות. כך האש יוצאת מהחלון עצמו
  const BAY = { house: 2.8, apartment: 3, stone: 2.6, white: 3, office: 3, fisher: 2.6, glass: 3, tower: 3.2 }, FLH = { house: 3, apartment: 3, stone: 3.2, white: 3.1, office: 3.6, fisher: 2.9, glass: 3.6, tower: 3.7 };
  function points(e, F) {
    const b = e.b, W = api('world'); let y0 = -1e9; for (const p of b.poly) y0 = Math.max(y0, (W && W.heightAt ? W.heightAt(p[0], p[1]) : 0) + 0.05);
    let fh = FLH[b.style] * (0.96 + 0.1 * hash1(b.id * 61 + 5)); const wr = hash1(b.id * 73 + 11); if (b.style === 'stone') fh = Math.max(3.08, fh); else if (b.style === 'fisher') fh = Math.min(2.97, fh); else if ((b.style === 'house' && wr < 0.38) || (b.style === 'apartment' && wr < 0.24)) fh = Math.min(3.04, Math.max(3.015, fh));
    const shop = b.use === 'mixed' || b.use === 'commercial' || b.use === 'hotel' || (/apartment|white|stone/.test(b.style) && (b.floors || 0) >= 3 && hash1(b.id * 53 + 1) < 0.4);
    // y של מרכז החלון בקומה k (0 — קומת הקרקע)
    const row = (k) => y0 + (shop ? 4.4 + (k - 1) * fh : k * fh) + fh * 0.54, floors = Math.max(2, Math.floor((b.h - (shop ? 4.4 : 0)) / fh + 0.3) + (shop ? 1 : 0));
    const ux = (F.c[0] - F.a[0]) / F.L, uz = (F.c[1] - F.a[1]) / F.L, bays = Math.max(1, Math.round(F.L / (BAY[b.style] * (0.88 + 0.28 * hash1(b.id * 67 + 9))))), bw = F.L / bays;
    // קיר אמיתי: קרן מבחוץ (מרפסת, גג בולט). בלי העיר (node) — קו הקיר
    const hit = (x, y, z, dx, dy, dz, far) => { const h = call('city', 'raycast', { x, y, z }, { x: dx, y: dy, z: dz }, far); return h && h.point ? h.point : null; };
    const P = [], mid = clamp(Math.round((F.L / 2) / bw - 0.5 + (hash(b.id) - 0.5) * 2), 0, bays - 1), top = Math.min(floors - 1, 4);
    const face = (x, y, z) => hit(x + F.nx * 6, y, z + F.nz * 6, -F.nx, 0, -F.nz, 9), solid = !!face(F.x, y0 + 1.6, F.z), used = new Set();
    const add = (col, fl, delay) => {
      if (col < 0 || col >= bays) return;
      const u = (col + 0.5) * bw, x = F.a[0] + ux * u, z = F.a[1] + uz * u; let y = 0, h = null;
      // הקיר המצויר לפעמים נמוך מהנתון (קומה אחרונה שהיא גג): יורדים עד שיש קיר גם בראש החלון
      for (; fl >= 1; fl--) { y = row(fl); if (!solid) break; h = face(x, y + fh * 0.4, z) && face(x, y, z); if (h) break; }
      if (fl < 1 || used.has(col * 20 + fl)) return; used.add(col * 20 + fl);
      // כמה קיר יש מעל החלון — הפיח לא עולה מעל קו הגג
      let up = fh * 1.6; if (solid) for (up = 0.6; up < fh * 1.6 && face(x, y + up + 0.3, z); up += 0.3);
      const out = h ? clamp((h.x - x) * F.nx + (h.z - z) * F.nz, 0, 2.2) : 0;
      P.push({ x: x + F.nx * out, y, z: z + F.nz * out, w: Math.min(1.5, bw * 0.5), h: Math.min(1.8, fh * 0.54), heat: 0, peak: 0, delay, up, roof: false, wet: 0, seed: hash(col * 7 + fl * 13 + b.id) });
    };
    const side = mid + 1 < bays ? mid + 1 : mid - 1;
    add(mid, top, 0); add(side, top, 9); if (floors > 2) add(mid, top - 1, 16);
    if (b.h > 21) add(side, top - 1, 21); else { // הגג: מעל אותו חלון, קצת פנימה
      const u = (mid + 0.5) * bw, x = F.a[0] + ux * u - F.nx * 1.6, z = F.a[1] + uz * u - F.nz * 1.6, h = hit(x, y0 + b.h + 14, z, 0, -1, 0, 16);
      P.push({ x, y: h ? h.y : y0 + b.h, z, w: Math.min(3, F.L * 0.24), h: 1, heat: 0, peak: 0, delay: 13, roof: true, wet: 0, seed: 0.37 });
    }
    return P;
  }
  function open(e, F, D, saved = null) {
    const edge = T.world.roads && T.world.roads.edges && T.world.roads.edges[F.lane.edge], ds = call('world', 'district', F.x, F.z);
    ev = { id: e.b.id, e, F, D, P: points(e, F), state: 'start', t: 0, ph: 'drive', phT: 0, street: (edge && edge.name) || '', area: (ds && ds.name) || '', cause: saved ? saved.cause : CAUSES[Math.floor(rng.next() * CAUSES.length)], truck: null, police: null, crew: [], watch: [], helped: false, jets: 0, soot: 0, white: 0, aim: null, cones: false, hyd: null, link: false, hose: 0, stuck: 0, left: 1e9, tries: 0, y0: ground(F.px, F.pz) };
    ev.ux = (F.c[0] - F.a[0]) / F.L; ev.uz = (F.c[1] - F.a[1]) / F.L;
    // נקודת העצירה: מרכז הכבאית מול החזית; הניידת מאחוריה
    ev.halt = { group: F.lane.group, s: F.s, D }; ev.tr = { x: F.px, z: F.pz, tx: F.tx, tz: F.tz }; ev.haltP = { group: F.lane.group, s: F.s - 14.5, D };
    layout();
    hold(true);
  }

  function hold(on) { if (on === !!ev.held) return; ev.held = on; stat.held += on ? 1 : -1; T.blockGroup(ev.F.lane.group, on); }

  // ---------- הכבאית והניידת ----------
  const carOpts = (type) => ({ type, owner: 'fire', own: type === 'police', color: 0xc41e1e, aggressive: false });
  function setCourse(a, halt) {
    a.route = null; a.goal = null; a.halt = halt; a.wantFor = -1; a.nextWantFor = -1; a.ringFor = -1;
    T.rebuild(a);
  }
  function launch(from, type, halt) {
    const a = T.spawnAt(from.lane, from.s, carOpts(type)); if (!a) return null;
    a.ignoreSig = true; a.p.vf = 1.35; a.p.T = 0.9; a.p.a = type === 'firetruck' ? 1.9 : 2; a.p.b = 2.8;
    setCourse(a, halt);
    T.V().setSiren(a.vid, true); T.V().setLocked(a.vid, true, type === 'firetruck' ? 'הכבאים צריכים אותה עכשיו' : 'השוטרים צריכים אותה עכשיו'); // הכבאית והניידת עובדות: לא לוקחים אותן באמצע הכיבוי
    return { vid: a.vid, halt, parked: false, t0: ev.t };
  }
  // wide — גם מרחוק (רק לכבאית שנייה ולטעינה). שריפה חדשה: אם אין מאיפה להגיע תוך כדקה, בוחרים בניין אחר
  const findStart = (F, D, wide = false) => { const clear = (ln, s) => s > 22 && T.clearAt(ln, s, 14); return spots.start(F, D, WAY[0], WAY[1], hiddenAt, clear) || spots.start(F, D, 180, 440, hiddenAt, clear) || (wide ? spots.start(F, D, WAY_WIDE[0], WAY_WIDE[1], hiddenAt, clear) : null); };
  function dispatch(from) {
    ev.truck = launch(from, 'firetruck', ev.halt); if (!ev.truck) return false;
    const s2 = from.s - 17.5;
    if (!ev.police && s2 > 4 && T.clearAt(from.lane, s2, 5, ev.truck.vid)) ev.police = launch({ lane: from.lane, s: s2 }, 'police', ev.haltP);
    ev.left = 1e9; ev.stuck = 0; return true;
  }
  // כמה דרך נשארה לרכב
  function remain(a, halt) { const ln = a.lane; if (ln.group === halt.group) return halt.s - a.s; const d = ln.kind === 'road' ? ev.D[ln.id] - a.s : ln.kind === 'conn' && ln.exitRing < 0 && ln.entryRing < 0 ? ln.L - a.s + ev.D[ln.to] : Infinity; return d < 1e6 ? (ev.lastLeft = d + halt.s) : ev.lastLeft || 900; }
  const hurry = []; // מי שהתבקש לפנות את הצומת — [רכב, מזהה, מתי]; אחרי 6 שנ' חוזר לנהוג רגיל (הסוכנים ממוחזרים, לכן המזהה)
  function calm(all) { for (let i = hurry.length - 1; i >= 0; i--) { const [b, id, t] = hurry[i]; if (!all && ev && ev.t - t < 6) continue; if (b.id === id) b.ignoreSig = false; hurry.splice(i, 1); } }
  function park(c) {
    const a = T.agent(c.vid); if (!a) return;
    c.lane = a.lane; c.s = a.s; c.len = a.len; c.lat = a.d; c.parked = true;
    T.dropAgent(a, false); T.V().setControls(c.vid, { throttle: 0, brake: 1, steer: 0, handbrake: 1 });
    call('vehicles', 'setSiren', c.vid, true, true); // האורות מהבהבים, הצפירה נגמרה
    const g = T.V().get(c.vid); if (g && c === ev.truck) ev.tr = { x: g.x, z: g.z, tx: Math.sin(g.heading), tz: -Math.cos(g.heading) };
    rezone();
  }
  // הכבאית, הניידת והכבאים שביניהן: מכשול אחד ארוך על הנתיב — מי שמגיע עובר לנתיב השני או עוקף, ולא נדחף ביניהן
  function rezone() {
    const L = [ev.truck, ev.police].filter((c) => c && c.parked); zone.vids = L.map((c) => c.vid); zone.on = L.length > 0; if (!zone.on) return;
    let a = 1e9, b = -1e9; for (const c of L) { a = Math.min(a, c.s - c.len / 2); b = Math.max(b, c.s + c.len / 2); }
    if (L.length === 1 && L[0] === ev.truck) a -= 4;
    zone.lane = L[0].lane; zone.s = (a + b) / 2; zone.len = b - a; zone.lat = L[0].lat || 0;
  }
  function leave(c) {
    if (!c || !c.parked) return; c.parked = false; rezone();
    call('vehicles', 'setSiren', c.vid, false); call('vehicles', 'setLocked', c.vid, false);
    const a = T.adopt(c.vid, c.lane, c.s); if (a) { a.goal = { x: spots.station.x, z: spots.station.z }; a.owner = 'traffic'; } c.gone = true;
  }
  function follow(c, dt) {
    const a = T.agent(c.vid), halt = c.halt;
    if (!a) return 'lost';
    if (a.owner !== 'fire') a.owner = 'fire';
    const left = remain(a, halt);
    if (a.lane.group === halt.group && a.v < 0.9 && left < 4.5) { park(c); return 'there'; }
    // יוסף עומד ממש בדרך, כמעט ליד הבניין: עוצרים כאן, והכבאים מושכים את הצינור עד לשם
    if (c === ev.truck && a.lane.group === halt.group && left < 48 && c.stuck > 9 && a.reason === 'player') { park(c); return 'there'; }
    if (a.lane.group === halt.group && a.lane.right >= 0 && left < 130) a.yieldT = Math.max(a.yieldT, 0.6); // לנתיב הימני, ליד הבניין
    // יוסף עומד ברחוב: עוברים לידו בזהירות אם יש מקום. חוסם ממש — צופרים, והוא מתבקש לזוז
    if (a.reason === 'player') { if (T.focus.mode === 'foot') a.sqzT = 1.5; if (c.stuck > 3 && !(ev.asked > ev.t - 20) && c === ev.truck) { ev.asked = ev.t; call('audio', 'play', 'horn', { x: a.x, z: a.z, volume: 0.9 }); call('ui', 'toast', 'הכבאית צריכה לעבור. נא לפנות לה את הדרך', { kind: 'warn', icon: 'fire', ms: 4500 }); } }
    // עומדים לפניה בצומת: הם לא נעצרים בצד אלא ממשיכים ומפנים את הצומת, גם באדום (רק עד שהיא עוברת)
    if (tick % 5 === 0 && (c.stuck > 1.5 || a.v < 1)) for (let b = a.blockAgent, i = 0; b && !b.pseudo && !b.dead && b.owner === 'traffic' && i < 4; b = b.blockAgent, i++) { b.yieldT = 0; b.lcCool = Math.max(b.lcCool, 1); if (!b.ignoreSig) { b.ignoreSig = true; hurry.push([b, b.id, ev.t]); } }
    if (a.lane.kind === 'road' && a.lcCool > 1) a.lcCool = 1; // מוכנה לעבור נתיב לקראת הפנייה הבאה
    if (tick % 30 === 0) {
      if (a.v > 2.5) c.stuck = 0; else c.stuck = (c.stuck || 0) + 0.5;
      c.left = left;
      // פקק שלא רואים: מי שחוסם יורד מהדרך. רואים: שאר הנהגים מפנים כרגיל
      if (c.stuck > 3) { const fx = Math.sin(a.h), fz = -Math.cos(a.h); for (let i = T.agents.length - 1; i >= 0; i--) { const b = T.agents[i], dx = b.x - a.x, dz = b.z - a.z; if (b.owner === 'traffic' && dx * dx + dz * dz < 32 * 32 && dx * fx + dz * fz > -2 && hiddenAt(b.x, b.z, 150)) T.dropAgent(b, true); } }
      // ירדה מהנתיב ונתקעה בקיר או בעמוד: חוזרת אל הנתיב (עדיף כשלא רואים)
      if (a.lostT > 3 && c.stuck > 1.5 && (hiddenAt(a.x, a.z, 200) || a.lostT > 9)) { const q = pointAt(a.lane, clamp(a.s, 6, Math.max(6, a.lane.L - 2)), { x: 0, z: 0, tx: 0, tz: 0, i: 0 }); if (T.deckLift(q.x, q.z) < 0.8) { T.V().teleport(a.vid, { x: q.x, z: q.z, heading: Math.atan2(q.tx, -q.tz) }); a.lostT = 0; a.vT = 0; a.lat = 0; c.stuck = 0; stat.moved++; } }
      const slow = ev.t - c.t0 > 26 && left > 125;
      if ((c.stuck > 7 || slow) && left > 60 && a.reason !== 'player' && hiddenAt(a.x, a.z, 220) && jump(c, a, left)) return 'moved';
    }
    return 'way';
  }
  // תקועה במקום שלא רואים: ממשיכה מנקודה קרובה יותר על אותה דרך (גם היא לא מול העיניים)
  function jump(c, a, left) {
    const want = slowTarget(left), clear = (ln, s) => s > 8 && T.clearAt(ln, s, 14, c.vid), q = spots.start(ev.F, ev.D, want * 0.55, Math.max(want * 1.25, 160, left - 50), (x, z) => hiddenAt(x, z, 220), clear) || (c.stuck > 14 && spots.start(ev.F, ev.D, 90, left * 1.6 + 200, hiddenAt, clear));
    if (!q) return false;
    const type = a.type; T.dropAgent(a, true); const n = launch(q, type, c.halt); if (!n) { c.vid = null; return true; }
    c.vid = n.vid; c.stuck = 0; c.t0 = ev.t - 14; stat.moved++; return true;
  }
  const slowTarget = (left) => clamp(left * 0.6, 140, 320);

  // ---------- איפה כל אחד עומד ----------
  function inside(x, z) { for (const b of call('city', 'polysNear', x, z, 0.5) || []) { const R = b.ring; let k = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[j][1] > z) !== (R[i][1] > z) && x < ((R[i][0] - R[j][0]) * (z - R[j][1])) / (R[i][1] - R[j][1]) + R[j][0]) k = !k; if (k) return true; } return false; }
  function blocked(x, z, r = 0.55) {
    if (inside(x, z)) return true;
    for (const q of call('city', 'parkedSlots') || []) { if (q.on === false || Math.abs(q.x - x) > 6 || Math.abs(q.z - z) > 6) continue; const h = q.heading || 0, dx = x - q.x, dz = z - q.z; if (Math.abs(dx * Math.sin(h) - dz * Math.cos(h)) < 2.4 + r && Math.abs(dx * Math.cos(h) + dz * Math.sin(h)) < 1 + r) return true; }
    for (const b of call('city', 'collidersNear', x, z, r) || []) if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r && (b.y0 == null || b.y0 < ev.y0 + 1.5)) return true;
    return false;
  }
  /** נקודה ליד הכבאית: along — לאורך הנתיב (קדימה חיובי), side — ימינה, אל הבניין */
  const by = (along, side) => { const F = ev.F; return [F.px + F.tx * along - F.tz * side, F.pz + F.tz * along + F.tx * side]; };
  /** אותו דבר, אבל ליד הכבאית במקום שבו היא באמת עצרה */
  const byT = (along, side) => { const t = ev.tr; return [t.x + t.tx * along - t.tz * side, t.z + t.tz * along + t.tx * side]; };
  const free = (tries) => { for (const [a, s] of tries) { const q = by(a, s); if (!blocked(q[0], q[1])) return q; } const [a, s] = tries[0]; return by(a, s); };
  function layout() {
    const F = ev.F, room = F.out, S = [];
    // המזנק: מול המוקד, רחוק מספיק מהקיר; ברחוב צר — מאחורי הכבאית, בנתיב הסגור
    const far = clamp(room - 4.2, 2.2, 7.5);
    for (const al of [-3.5, -5.5, 3.5, -7, 5.5]) for (const s of [far, far - 1, 2.4]) S.push([al, Math.max(2, s)]);
    S.push([-7.4, 0.4]); ev.spotN = free(S);
    const dx = F.px - ev.spotN[0], dz = F.pz - ev.spotN[1], dl = Math.hypot(dx, dz) || 1;
    ev.spot2 = [ev.spotN[0] + (dx / dl) * 1.25 - F.tx * 0.35, ev.spotN[1] + (dz / dl) * 1.25 - F.tz * 0.35];
    ev.spotC = free([[5.8, 2.9], [6.6, 2.4], [7.2, 1.6]]);
    { const q = free([[9.5, Math.min(3.4, room - 1.5)], [11.5, Math.min(3.2, room - 1.5)], [-12.5, Math.min(3.4, room - 1.5)], [13.5, 2.8], [8.5, 2.2]]); ev.hyd = { x: q[0], z: q[1], y: ground(q[0], q[1]) }; }
    // הצופים: על המדרכה, 17–25 מ' משני הצדדים, מסתכלים על האש
    const W = [];
    for (const [a, s] of [[18, 0], [19.2, 1.1], [-21, 0.3], [20.6, -0.2], [-22.4, 1.2], [22, 0.9], [-24, 0]]) {
      const q = by(a, Math.min(room - 1.4, 4.6) + s * 0.8); if (blocked(q[0], q[1], 0.35) || (call('city', 'onRoad', q[0], q[1]) && room > 5)) continue;
      const f = by(a + Math.sign(a) * 16, Math.min(room - 1.4, 4.6) + s * 0.8); W.push({ x: q[0], z: q[1], fx: f[0], fz: f[1], yaw: yawOf(F.x - q[0], F.z - q[1]) });
    }
    ev.watchAt = W;
  }

  // ---------- מתחילים ----------
  function busy() { const M = api('missions'); return !!((M && M.active && M.active()) || call('audio', 'speaking') || call('police', 'wanted') > 0); }
  /** משימה עם שעון או מירוץ */
  function timed() { const a = call('missions', 'active'); return !!a && (a.timeLeft != null || a.type === 'race'); }
  /** הפתעה בדרך (life/road.js) קורית עכשיו — לא מתחילים שריפה, ומחכים עוד קצת אחריה */
  const roadShow = () => { const q = call('life', 'road'); return !!(q && q.id); };
  function indoors() { return !!(call('home', 'inside') || (() => { const t = call('city', 'terminal'); return t && t.inside && t.inside(); })()); }
  // בניין אחד בכל ניסיון (10 פעמים בשנייה) — בלי קפיצה בפריים
  function search(focus, force = null) {
    if (!pool || !pool.length) { pool = force ? spots.around(force.x, force.z, force.r0 ?? 0, force.r1 ?? 160, rng.next, recent.slice(-1)) : spots.around(focus.x, focus.z, SEE[0], SEE[1], rng.next, recent); if (!pool.length) { pool = null; return false; } }
    const e = pool.pop(), F = spots.facade(e); if (!F || !T.clearAt(F.lane, F.s, 6)) { stat.rejects++; return false; }
    const l = force ? null : (call('life', 'info') || {}).at; if (l && Math.hypot(l.x - F.x, l.z - F.z) < 120) { stat.rejects++; return false; } // אירוע רחוב באותו מקום
    return begin(e, F);
  }
  function begin(e, F) {
    const D = spots.distances(F.lane.group), from = findStart(F, D); if (!from) { stat.rejects++; return false; } // אין לכבאית דרך — אין שריפה
    open(e, F, D);
    if (!dispatch(from)) { clear(); return false; }
    pool = null; recent.push(e.b.id); if (recent.length > 6) recent.shift(); stat.fires++;
    crowd(); mark(true); emit('start'); return true;
  }
  function crowd() { ev.watch = people.watchers(ev.watchAt, ev.id * 7 + 11); }
  function mark(on) { if (on) call('ui', 'setMarker', 'fire', { x: ev.F.x, z: ev.F.z, kind: 'poi', icon: 'fire', color: '#e8452c', label: 'שריפה' + (ev.street ? ': ' + ev.street : '') }); else call('ui', 'removeMarker', 'fire'); }

  // ---------- הכבאים ----------
  function deploy() {
    const door = byT(3.2, 1.7), F = ev.F; ev.crew = people.crew(door[0], door[1], ev.id * 3 + 5);
    const see = (p) => yawOf(F.x - p[0], F.z - p[1]), [c, n, s, p] = ev.crew; ev.spotP = byT(-1.2, 1.95);
    people.walk(n, [byT(1, 2.0), ev.spotN], see(ev.spotN), (m) => { m.pose = 3; ev.ready = ev.t; }, 0.5);
    people.walk(c, [ev.spotC], see(ev.spotC), (m) => { m.pose = 4; m.wave = 2.4; }, 1.1);
    people.walk(s, [byT(1, 2.0), ev.spot2], see(ev.spot2), (m) => { m.pose = 3; }, 1.6);
    people.walk(p, [ev.spotP], yawOf(-F.tz, F.tx) + Math.PI, (m) => { m.pose = 3; }, 2.1);
    ev.cones = true; ev.kitDirty = true; phase('deploy');
  }
  function phase(k) { ev.ph = k; ev.phT = 0; }
  function pack() {
    const door = byT(3.2, 1.7); let i = 0;
    for (const m of ev.crew) { m.pose = 0; people.walk(m, m.role === 'nozzle' || m.role === 'second' ? [byT(1, 2.0), door] : [door], null, (q) => { people.drop(q); }, 0.6 + i++ * 0.9); }
    place(false); phase('pack');
  }
  // המוקד שהמים מכוונים אליו: קודם הלוהט מבין החלונות, והגג אחרון
  function aimAt() { if (ev.target && ev.target.heat > 0) return ev.target; let b = null; for (const p of ev.P) if (p.heat > 0 && (!b || (b.roof && !p.roof))) b = p; return (ev.target = b); }
  function place(on) {
    if (on === !!ev.placed) return; ev.placed = on;
    if (!on) { call('ui', 'removePlace', 'fire-hydrant'); return; }
    call('ui', 'addPlace', { id: 'fire-hydrant', name: 'לחבר את הצינור לברז ולפתוח', sub: 'לעזור לכבאים', x: ev.hyd.x, z: ev.hyd.z, r: 3, when: () => !!ev && !ev.helped && call('player', 'mode') === 'foot' && !busy(), open: () => { help(); return false; } });
  }
  function help() {
    if (!ev || ev.helped || !ev.crew.length || !(ev.ph === 'deploy' || ev.ph === 'fight')) return false;
    ev.helped = true; ev.link = true; ev.kitDirty = true; place(false);
    call('audio', 'play', 'splash', { x: ev.hyd.x, z: ev.hyd.z, volume: 0.6 });
    call('ui', 'toast', 'הברז פתוח. הלחץ בצינור עלה!', { kind: 'good', icon: 'fire', ms: 4200 });
    return true;
  }
  function thanks() {
    const c = ev.crew[0]; if (c) { c.face = yawOf(T.focus.x - c.x, T.focus.z - c.z); c.pose = 4; c.wave = 3; }
    call('economy', 'add', PAY, 'fire:help'); call('ui', 'subtitle', 'מפקד הכבאים', 'תודה! בזכות הברז סיימנו בחצי מהזמן. זה בשבילך.', 5200);
  }

  function clear() {
    if (!ev) return;
    calm(true);
    place(false); mark(false); hold(false);
    for (const c of [ev.truck, ev.police]) if (c && c.vid) { if (c.parked) leave(c); else if (!c.gone) { const a = T.agent(c.vid); if (a) { a.halt = null; a.route = null; a.owner = 'traffic'; a.ignoreSig = false; a.p.vf = 1; a.wantFor = -1; T.rebuild(a); T.V().setSiren(c.vid, false); T.V().setLocked(c.vid, false); } } }
    zone.on = false; zone.vids = []; people.clear(); fx.hide(); fx.B.hide(); light.intensity = 0; hush(); ev = null;
  }
  function hush() { if (siren) { call('audio', 'stop', siren.h); siren = null; } }
  function sirenAt() { // הצפירה של הכבאית בדרך (audio משמיע לבד רק ניידות במרדף)
    const c = ev.truck, g = c && !c.parked && !c.gone && T.V().get(c.vid), near = g && Math.hypot(g.x - T.focus.x, g.z - T.focus.z) < 260;
    if (!near) { hush(); return; }
    if (siren && siren.vid === c.vid) { call('audio', 'move', siren.h, g.x, (g.y || 0) + 2, g.z); return; }
    hush(); const h = call('audio', 'play', 'siren', { x: g.x, y: (g.y || 0) + 2, z: g.z, loop: true, volume: 1, ref: 18, max: 260 }); if (h) siren = { h, vid: c.vid };
  }

  function update(dt, focus, enabled) {
    tick++; clock += dt; if (drops.length) dropStep(dt);
    if (resume) { if (focus.ok && tick % 6 === 0) restore(); return; }
    if (!ev) {
      if (!enabled || !focus.ok) return;
      if (next > 0) { next -= dt; return; }
      if (tick % 6 || focus.mode === 'view' || busy() || indoors()) return;
      if (roadShow()) { next = 40; return; }
      if (search(focus)) next = lerp(EVERY[0], EVERY[1], rng.next());
      return;
    }
    ev.t += dt; ev.phT += dt; next = Math.max(0, next - dt);
    if (tick % 30 === 0 && ev.ph !== 'cold' && dist() > 300 && timed()) { emit('out'); clear(); return; } // משימה עם שעון התחילה, והשריפה רחוקה: נגמרת בשקט, בלי כבאית ורחוב סגור בדרך
    people.step(dt); if (hurry.length && tick % 30 === 0) calm(false);
    for (const m of ev.crew) if (m.wave > 0 && (m.wave -= dt) <= 0) m.pose = 0;
    // האש גדלה עד שמגיעים המים; מוקד שכבה לא נדלק שוב
    let hot = 0, sum = 0;
    for (const p of ev.P) { if (!p.dead && ev.t > p.delay && ev.ph !== 'fight') p.heat = Math.min(1, p.heat + dt / 14); else if (!p.dead && ev.ph === 'fight' && !p.lit) { p.lit = true; p.heat = Math.max(p.heat, 0.55); } p.peak = Math.max(p.peak, p.heat); if (p.wet > 0) p.wet = Math.max(0, p.wet - dt * 0.4); if (p.heat > 0) hot++; sum += p.heat; }
    ev.heat = sum / ev.P.length; ev.soot = Math.max(ev.soot, 0.001);
    if (ev.ph !== 'cold') drive(dt);
    if (tick % 30 === 0) { if (ev.ph !== 'cold') call('peds', 'keepClear', ev.F.px + (ev.F.x - ev.F.px) * 0.5, ev.F.pz + (ev.F.z - ev.F.pz) * 0.5, 13, 0.7); }
    if (tick % 6 === 0) sirenAt();
    if (ev.ph === 'deploy' && ev.ready && ev.t - ev.ready > 1.2) { phase('fight'); ev.state = 'fighting'; emit('fighting'); place(true); }
    if (ev.ph === 'deploy' && ev.phT > 25) ev.ready = ev.ready || ev.t; // כבאי שנתקע בדרך — לא עוצר את הכיבוי
    if (ev.ph === 'fight') {
      const p = aimAt();
      if (!p) { ev.jet = 0; ev.state = 'out'; phase('steam'); mark(false); emit('out'); if (ev.helped) thanks(); } else {
        const A = ev.aim || (ev.aim = { x: p.x, y: p.y, z: p.z }), k = Math.min(1, dt * 1.9); A.x += (p.x - A.x) * k; A.y += (p.y - A.y) * k; A.z += (p.z - A.z) * k;
        ev.jet = Math.min(1, (ev.jet || 0) + dt * 0.9);
        const off = Math.hypot(A.x - p.x, A.y - p.y, A.z - p.z);
        // המים הגיעו למוקד — רק עכשיו הוא נחלש
        if (ev.jet >= 1 && off < 0.9) { p.heat = Math.max(0, p.heat - dt * (ev.helped ? HEAT_S.helped : HEAT_S.base) * (air.lead ? 0.15 : 1)); p.wet = 1; ev.water = (ev.water || 0) + dt; if (p.heat <= 0.02) { p.heat = 0; p.dead = true; } ev.white = Math.min(1, ev.white + dt * 0.035); }
        const n = ev.crew[1]; if (n) n.face = yawOf(A.x - n.x, A.z - n.z); const m = ev.crew[2]; if (m) m.face = yawOf(A.x - m.x, A.z - m.z);
      }
    } else if (ev.jet > 0) ev.jet = Math.max(0, ev.jet - dt * 1.5);
    if (ev.ph === 'steam' && ev.phT > (ev.helped ? 7 : 5)) { ev.kitDirty = true; pack(); }
    if (ev.ph === 'pack') {
      ev.hose = Math.max(0, ev.hose - dt / 5); ev.kitDirty = true;
      if (!ev.crew.some((m) => people.list.includes(m)) || ev.phT > 40) { for (const m of ev.crew) people.drop(m); ev.crew = []; ev.cones = false; ev.link = false; ev.hose = 0; ev.hydOff = true; leave(ev.truck); phase('go'); disperse(); }
    }
    if (ev.ph === 'go' && ev.phT > 4) { leave(ev.police); hold(false); zone.on = false; zone.vids = []; phase('cold'); }
    if (ev.white > 0 && ev.ph !== 'fight') ev.white = Math.max(0, ev.white - dt / 40);
    if (ev.ph === 'cold') {
      for (const m of ev.watch.slice()) if (m.done || Math.hypot(m.x - focus.x, m.z - focus.z) > 170) { if (hiddenAt(m.x, m.z, 170) || ev.phT > 40) { people.drop(m); ev.watch.splice(ev.watch.indexOf(m), 1); } }
      if (ev.phT > SOOT_T || dist() > 650) { stat.done++; clear(); }
    }
  }
  function disperse() { for (const m of ev.watch) people.walk(m, [m.home, [m.home[0] * 2 - m.go[0], m.home[1] * 2 - m.go[1]]], null, null, 1 + Math.random() * 6), (m.on = true); }

  function drive() {
    const c = ev.truck;
    if (ev.police && !ev.police.parked && !ev.police.gone) {
      const r = follow(ev.police); if (r === 'lost') ev.police = null;
      else if (c && c.parked && ev.t - c.at > 25) { const a = T.agent(ev.police.vid); if (a) { a.halt = null; a.route = null; a.owner = 'traffic'; a.ignoreSig = false; a.wantFor = -1; T.rebuild(a); T.V().setSiren(ev.police.vid, false); } ev.police = null; } // מאחרת — ממשיכה בדרכה
    }
    if (ev.ph !== 'drive') return;
    let r = c && c.vid ? follow(c) : 'lost';
    if (r === 'there') { c.at = ev.t; stat.arriveT = ev.t; deploy(); return; }
    // אבדה, או עומדת מול העיניים בלי דרך כבר הרבה זמן: כבאית אחרת יוצאת מכיוון אחר (והזאת חוזרת לתנועה)
    if ((r === 'lost' || (c && c.stuck > 18)) && tick % 30 === 0) {
      // בדרך אחרת: הנתיב שבו היא עומדת, ומה שלפניה, יקרים עכשיו מאוד
      const s0 = r !== 'lost' && T.agent(c.vid); if (s0) { ev.avoid = ev.avoid || new Set(); ev.avoid.add(s0.lane.id); if (s0.lane.group !== ev.F.lane.group) { ev.D = spots.distances(ev.F.lane.group, ev.avoid); ev.halt.D = ev.haltP.D = ev.D; } }
      const from = findStart(ev.F, ev.D, true); if (!from) return;
      if (r !== 'lost') { const a = T.agent(c.vid); if (a) { a.halt = null; a.route = null; a.owner = 'traffic'; a.ignoreSig = false; a.p.vf = 1; a.wantFor = -1; T.rebuild(a); T.V().setSiren(c.vid, false); T.V().setLocked(c.vid, false); } }
      ev.truck = null; stat.redo++; dispatch(from);
    }
  }

  // ---------- שמירה ----------
  function save() {
    const o = { next: Math.round(next), recent: recent.slice() };
    if (ev && ev.ph !== 'cold' && ev.ph !== 'go') o.ev = { id: ev.id, cause: ev.cause, state: ev.state, helped: ev.helped, there: ev.ph !== 'drive', heat: ev.P.map((p) => Math.round(p.heat * 100) / 100), dead: ev.P.map((p) => (p.dead ? 1 : 0)) };
    return o;
  }
  function load(o) {
    if (ev) { for (const c of [ev.truck, ev.police]) if (c && c.vid) { const a = T.agent(c.vid); if (a) T.dropAgent(a, true); else if (c.parked) T.V().despawn(c.vid); c.gone = true; c.parked = false; } clear(); }
    pool = null; resume = null;
    if (!o) return;
    if (Number.isFinite(o.next)) next = o.next; recent = Array.isArray(o.recent) ? o.recent.slice(-6) : [];
    if (o.ev && o.ev.id != null) resume = { ...o.ev, tries: 0 };
  }
  // אחרי טעינה: אותה שריפה ממשיכה. הכבאית כבר שם — היא מונחת במקומה (מסך הטעינה מכסה), אחרת יוצאת שוב לדרך
  function restore() {
    const r = resume, e = spots.byId(r.id), F = e && spots.facade(e);
    if (!F || ++r.tries > 20) { resume = null; next = Math.min(next, 120); return; }
    const D = spots.distances(F.lane.group), from = r.there ? { lane: F.lane, s: F.s } : findStart(F, D, true); if (!from) return;
    open(e, F, D, r); resume = null;
    ev.P.forEach((p, i) => { p.heat = r.heat[i] ?? 0.6; p.dead = !!(r.dead || [])[i]; p.peak = p.dead ? 1 : p.heat; p.lit = p.heat > 0; if (!p.dead && p.heat > 0) p.delay = 0; });
    ev.t = 20; ev.helped = !!r.helped; ev.link = ev.helped; ev.state = r.state;
    if (!r.there) { if (!dispatch(from)) { clear(); next = 60; return; } } else {
      T.clearNear(F.px, F.pz, 14); const a = T.spawnAt(F.lane, F.s, carOpts('firetruck')); if (!a) { clear(); next = 60; return; }
      a.halt = ev.halt; ev.truck = { vid: a.vid, halt: ev.halt, parked: false, t0: ev.t, at: ev.t };
      const b = T.spawnAt(F.lane, F.s - 14.5, carOpts('police')); if (b) { b.halt = ev.haltP; ev.police = { vid: b.vid, halt: ev.haltP, parked: false, t0: ev.t }; park(ev.police); }
      park(ev.truck); deploy();
    }
    crowd(); if (ev.state !== 'out') mark(true);
  }

  // ---------- ציור ----------
  const cam = { x: 0, z: 0 };
  let camObj = null, kitN = 0;
  // ---------- מהאוויר (r9-planes): מים שמסוק הכיבוי מטיל, ורסס כשהוא שואב מהים. אותה קריאת ציור של האש ----------
  const drops = []; let dropT = 0;
  const air = {
    /** מים יוצאים מ-(x, y, z) במהירות (vx, vz) — קריאה בכל צעד שבו הפתח פתוח. to — גובה הקרקע */
    drop(x, y, z, vx, vz, to, dt) { dropT += dt * 26; while (dropT > 1) { dropT -= 1; if (drops.length < 90) drops.push({ x: x + (Math.random() - 0.5) * 1.6, y, z: z + (Math.random() - 0.5) * 1.6, vx: vx * 0.7 + (Math.random() - 0.5) * 2.4, vy: -3, vz: vz * 0.7 + (Math.random() - 0.5) * 2.4, to, t: 0, sd: Math.random() }); } },
    /** טבעת רסס על המים מתחת לרוטור */
    spray(x, y, z, dt) { dropT += dt * 12; while (dropT > 1) { dropT -= 1; const a = Math.random() * 6.283; if (drops.length < 60) drops.push({ x: x + Math.sin(a) * 3, y: y + 0.3, z: z + Math.cos(a) * 3, vx: Math.sin(a) * 6, vy: 1.6, vz: Math.cos(a) * 6, to: y - 9, t: 0, sd: Math.random(), mist: true }); } },
    /** נעילת קצב הכבאית: בעבודת כיבוי מהאוויר היא רק עוזרת */
    lead: false,
  };
  function dropStep(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i]; p.t += dt; if (!p.mist) p.vy -= 9.8 * dt; else { p.vx *= 1 - 1.4 * dt; p.vz *= 1 - 1.4 * dt; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      let end = p.t > (p.mist ? 1.5 : 6) || p.y < p.to;
      if (!end && !p.mist && ev && ev.ph !== 'cold') for (const q of ev.P) if (Math.abs(p.y - q.y) < 3 && Math.hypot(p.x - q.x, p.z - q.z) < 7.5) { if (q.heat > 0) { q.heat = Math.max(0, q.heat - 0.045); if (q.heat <= 0.02) { q.heat = 0; q.dead = true; } } q.wet = 1; ev.white = Math.min(1, ev.white + 0.02); air.hits = (air.hits || 0) + 1; if (q.roof || p.y < q.y - 1) end = true; }
      if (end) drops.splice(i, 1);
    }
  }
  function dropDraw() {
    for (const p of drops) {
      if (p.mist) { const u = p.t / 1.5, s = 0.8 + u * 2.4; fx.put(Q.PUFF, p.x, p.y, p.z, s, 0, 0, 0, 0, 0, p.sd, 0, 0.86, 0.92, 0.96, 0.32 * (1 - u)); continue; }
      const l = Math.hypot(p.vx, p.vy, p.vz) || 1, k = 1.5 + p.sd; fx.put(Q.WATER, p.x, p.y, p.z, p.vx / l * k, p.vy / l * k, p.vz / l * k, 0.3 + Math.min(0.75, p.t * 0.45), 0, 0, p.sd, Math.min(0.6, p.t * 0.3), 0.8, 0.9, 1, 0.75);
    }
  }
  function frame() {
    if (!ev && drops.length) { const R = api('render'); if (R) { fx.begin(clock, R.isNight && R.isNight() ? 0 : 1); dropDraw(); fx.end(); } return; }
    if (!ev) { if (fx.mesh.visible) { fx.hide(); fx.B.hide(); light.intensity = 0; } return; }
    const R = api('render'); if (!camObj && R && R.camera) camObj = R.camera();
    if (!camObj) return;
    const E = camObj.matrixWorld.elements; cam.x = E[12]; cam.z = E[14];
    const d = Math.hypot(cam.x - ev.F.x, cam.z - ev.F.z); if (d > 900) { fx.hide(); fx.B.hide(); light.intensity = 0; return; }
    if (tick % 20 === 0 || ev.day == null) ev.day = R.isNight && R.isNight() ? 0 : 1;
    fx.begin(clock, ev.day); draw(d); dropDraw(); fx.end();
    if (d < 170) { if (ev.kitDirty || (ev.ph === 'deploy' && tick !== kitN)) { kitN = tick; ev.kitDirty = false; build(); } } else fx.B.hide();
  }
  const F2 = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return s - Math.floor(s); };
  function draw(d) {
    const F = ev.F, t = clock, ux = ev.ux, uz = ev.uz, nx = F.nx, nzz = F.nz;
    const fade = ev.ph === 'cold' ? clamp((SOOT_T - ev.phT) / 25) : 1; let H = 0, hx = 0, hy = 0, hz = 0;
    const flick = 0.78 + 0.22 * Math.sin(t * 11.3) * Math.sin(t * 7.1 + 1) + 0.1 * Math.sin(t * 23);
    // 1) הקיר: פיח, הבהוב, והחלון עצמו
    for (const p of ev.P) {
      const o = p.heat, pk = p.peak; H += o; hx += p.x * (o + 0.01); hy += p.y * (o + 0.01); hz += p.z * (o + 0.01);
      if (p.roof || pk <= 0.02) continue;
      const sh = Math.min(p.h * (0.55 + 0.6 * pk), (p.up + p.h * 0.45) / 2), a = clamp(pk * 1.3) * 0.86 * fade;
      fx.put(Q.SOOT, p.x + nx * 0.07, p.y - p.h * 0.45 + sh, p.z + nzz * 0.07, ux * p.w * 1.25, 0, uz * p.w * 1.25, 0, sh, 0, p.seed, 0, 0.012, 0.011, 0.010, a);
      if (o > 0.02) fx.put(Q.GLOW, p.x + nx * 0.09, p.y + 0.5, p.z + nzz * 0.09, ux * 3.4, 0, uz * 3.4, 0, 3.6, 0, p.seed, 0, 0.85 * flick, 0.27 * flick, 0.05 * flick, 0.75 * o);
      fx.put(Q.ROOM, p.x + nx * 0.11, p.y, p.z + nzz * 0.11, ux * p.w * 0.5, 0, uz * p.w * 0.5, 0, p.h * 0.5, 0, p.seed, o, 0, 0, 0, clamp(pk * 2) * fade);
    }
    // 2) העשן מאחורי הלהבות
    const L = clamp(H * 0.6), wh = ev.white, S = Math.max(L, wh * 0.75) * (ev.ph === 'cold' ? clamp(1 - ev.phT / 30) : 1), k = H + 0.01 * ev.P.length;
    if (k > 0) { hx /= k; hy /= k; hz /= k; }
    const wind = 0.75 + (R_wind() || 0), nS = d < 260 ? 30 : 20;
    if (S > 0.02) for (let i = 0; i < nS; i++) {
      const u = (t * 0.052 + i / nS) % 1, sd = F2(i, Math.floor(t * 0.052 + i / nS)), p = ev.P[Math.floor(sd * 97) % ev.P.length], src = Math.max(p.heat, wh * 0.6 * (p.peak > 0.1 ? 1 : 0)); if (src < 0.05) continue;
      const up = 30 * Math.pow(u, 1.12), dr = u * u * 34 * wind, sw = Math.sin(t * 0.5 + i * 2.1) * (0.4 + u * 2.4);
      const x = p.x + nx * (p.roof ? 0 : 0.6) + 0.907 * dr + sw * 0.42, z = p.z + nzz * (p.roof ? 0 : 0.6) + 0.42 * dr - sw * 0.9, y = p.y + 0.8 + up, s = 1.0 + 6.6 * Math.pow(u, 0.7), rot = sd * 6 + u * 1.6, c = Math.cos(rot) * s, q = Math.sin(rot) * s;
      const w = clamp(wh * 1.15 - p.heat * 0.5), g = lerp(0.075 + 0.12 * u, 0.78, w), a = Math.min(1, u * 14) * Math.pow(1 - u, 1.15) * 0.62 * clamp(S * 1.3) * clamp(src * 1.6);
      fx.put(Q.PUFF, x, y, z, c, q, 0, 0, 0, 0, sd, p.heat * Math.max(0, 0.22 - u) * 2.2, g, g * 0.985, g * 0.97, a);
    }
    // 3) הלהבות: מתיישרות אל המצלמה סביב ציר אנכי, ונוטות החוצה מהחלון
    ev.P.forEach((p, pi) => {
      if (p.heat <= 0.02) return; const n = p.roof ? 8 : 5, h = p.heat;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n - 0.5, sd = F2(i, pi + 3), b = 0.82 + 0.18 * Math.sin(t * (5 + sd * 4) + i * 1.9), hh = (p.roof ? 1.25 + sd * 1.5 : 0.85 + sd * 0.85) * (0.3 + 0.7 * h) * b, w = (p.roof ? 0.85 : 0.5) * (0.45 + 0.55 * h) * (0.85 + 0.3 * sd);
        const al = f * (p.roof ? p.w * 1.5 : p.w * 0.85) * (0.5 + 0.5 * h), out = p.roof ? (sd - 0.5) * 1.6 : 0.18 + 0.16 * sd, lean = p.roof ? 0.12 : 0.3, y = p.roof ? p.y - 0.15 : p.y - p.h * 0.34;
        fx.put(Q.FLAME, p.x + ux * al + nx * (out + lean * hh * 0.5), y + hh, p.z + uz * al + nzz * (out + lean * hh * 0.5), w, 0, 0, nx * lean * hh * 0.5 + 0.08 * hh, hh, nzz * lean * hh * 0.5 + 0.04 * hh, sd + pi * 1.3, 0, 1, 1, 1, clamp(h * 2.2));
      }
      if (d < 160) for (let i = 0; i < 3; i++) { const u = (t * (0.35 + 0.1 * i) + F2(i, pi)) % 1, s = 0.045; fx.put(Q.SPARK, p.x + nx * 0.5 + Math.sin(i * 9 + u * 6) * 0.7 + u * u * 3, p.y + 1 + u * 6.5, p.z + nzz * 0.5 + Math.cos(i * 5 + u * 7) * 0.7, s, 0, 0, 0, 0, 0, i, 0, 4, 1.5, 0.25, (1 - u) * h); }
    });
    // 4) המים
    const N = ev.crew[1];
    if (ev.jet > 0.02 && N && ev.aim) water(N, d);
    light.position.set(hx + nx * 2.2, hy + 1, hz + nzz * 2.2); light.intensity = clamp(H) * (ev.day ? 14 : 46) * flick;
  }
  const R_wind = () => { const w = call('render', 'weather'); return w && Number.isFinite(w.wind) ? w.wind : 0; };
  function nozzle(N) { const f = N.yaw; return [N.x + Math.sin(f) * 0.62, N.y + 1.16, N.z + Math.cos(f) * 0.62]; }
  function water(N, d) {
    const A = ev.aim, o = nozzle(N), dx = A.x - o[0], dy = A.y - o[1], dz = A.z - o[2], D = Math.hypot(dx, dz), Tm = Math.max(0.45, Math.hypot(D, dy) / 15), g = 9.8, vx = dx / Tm, vz = dz / Tm, vy = dy / Tm + 0.5 * g * Tm, n = d < 120 ? 34 : 16, j = ev.jet, big = ev.helped ? 1.35 : 1;
    for (let i = 0; i < n; i++) {
      const u = (i / n + clock * 1.9) % 1; if (u > j) continue; const s = u * Tm, x = o[0] + vx * s, y = o[1] + vy * s - 0.5 * g * s * s, z = o[2] + vz * s, wy = vy - g * s, vl = Math.hypot(vx, wy, vz) || 1, ax = vx / vl, ay = wy / vl, az = vz / vl;
      const w = (0.05 + 0.24 * u * u + 0.02) * big, l = (vl * Tm / n) * 1.25;
      fx.put(Q.WATER, x, y, z, ax * l, ay * l, az * l, w, 0, 0, i * 0.17, u, 0.80, 0.90, 1.0, 0.72 * (1 - 0.45 * u));
    }
    if (j >= 1) for (let i = 0; i < 9; i++) { const u = (clock * 1.5 + i / 9) % 1, sd = F2(i, Math.floor(clock * 1.5 + i / 9)), s = 0.35 + u * 1.5, a = sd * 6.28; fx.put(Q.PUFF, A.x + ev.F.nx * (0.3 + u * 1.1) + ev.ux * Math.cos(a) * u * 1.3, A.y + Math.sin(a) * u * 0.9 + u * 0.8, A.z + ev.F.nz * (0.3 + u * 1.1) + ev.uz * Math.cos(a) * u * 1.3, s, 0, 0, 0, 0, 0, sd, 0, 0.85, 0.9, 0.95, (1 - u) * 0.42); }
  }
  // הצינור, המזנק, הברז והקונוסים
  const HOSE = [0.42, 0.30, 0.12], HOSE2 = [0.10, 0.16, 0.30], BRASS = [0.50, 0.34, 0.10], REDC = [0.55, 0.02, 0.012], WHITEC = [0.75, 0.75, 0.72], ORANGE = [0.80, 0.16, 0.012], DARK = [0.03, 0.03, 0.035];
  function curve(P, n, r, col) { const out = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const q = (i / n) * m, a = Math.min(m - 1, Math.floor(q)), f = q - a, p0 = P[Math.max(0, a - 1)], p1 = P[a], p2 = P[a + 1], p3 = P[Math.min(m, a + 2)], v = []; for (let k = 0; k < 3; k++) v.push(0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f)); out.push([v[0], Math.max(v[1], ground(v[0], v[2]) + r + 0.015), v[2], r, col]); } return out; }
  function build() {
    const B = fx.B, F = ev.F; B.begin(F.px, ev.y0, F.pz);
    if (ev.cones) for (const [a, s] of [[-19, -0.9], [-19.4, 0.6], [-17.2, -1.7], [7.6, -1.6], [8.6, -0.2]]) { const q = byT(a, s), y = ground(q[0], q[1]); B.tube([[q[0], y, q[1], 0.19, ORANGE], [q[0], y + 0.035, q[1], 0.19, ORANGE], [q[0], y + 0.04, q[1], 0.13, ORANGE], [q[0], y + 0.24, q[1], 0.09, WHITEC], [q[0], y + 0.40, q[1], 0.062, ORANGE], [q[0], y + 0.58, q[1], 0.026, ORANGE], [q[0], y + 0.60, q[1], 0.001, ORANGE]], 8); }
    if (!ev.hydOff) { const h = ev.hyd; B.tube([[h.x, h.y, h.z, 0.17, REDC], [h.x, h.y + 0.06, h.z, 0.17, REDC], [h.x, h.y + 0.07, h.z, 0.115, REDC], [h.x, h.y + 0.56, h.z, 0.115, REDC], [h.x, h.y + 0.58, h.z, 0.145, WHITEC], [h.x, h.y + 0.63, h.z, 0.145, REDC], [h.x, h.y + 0.74, h.z, 0.075, REDC], [h.x, h.y + 0.80, h.z, 0.03, BRASS], [h.x, h.y + 0.84, h.z, 0.001, BRASS]], 9); for (const s of [-1, 1]) B.tube([[h.x, h.y + 0.42, h.z, 0.055, BRASS], [h.x + F.tx * 0.2 * s, h.y + 0.42, h.z + F.tz * 0.2 * s, 0.055, BRASS], [h.x + F.tx * 0.21 * s, h.y + 0.42, h.z + F.tz * 0.21 * s, 0.001, BRASS]], 7); }
    const N = ev.crew[1], P0 = byT(-1.6, 1.32), y0 = ev.y0;
    if (N && N.on) {
      const o = nozzle(N), fx0 = Math.sin(N.yaw), fz0 = Math.cos(N.yaw), g = (x, z) => ground(x, z) + 0.045, back = [N.x - fx0 * 1.1, N.z - fz0 * 1.1], m = [(P0[0] + back[0]) / 2 - F.tx * 1.3, (P0[1] + back[1]) / 2 - F.tz * 1.3], a = byT(-1.9, 1.85);
      B.tube(curve([[P0[0], y0 + 0.95, P0[1]], [a[0], g(a[0], a[1]) + 0.1, a[1]], [m[0], g(m[0], m[1]), m[1]], [back[0], g(back[0], back[1]) + 0.12, back[1]], [N.x - fx0 * 0.1 + fz0 * 0.12, N.y + 0.92, N.z - fz0 * 0.1 - fx0 * 0.12], [o[0] - fx0 * 0.3, o[1] - 0.09, o[2] - fz0 * 0.3]], 26, 0.038, HOSE), 6);
      const pt = 0.32; B.tube([[o[0] - fx0 * 0.32, o[1] - 0.1, o[2] - fz0 * 0.32, 0.05, BRASS], [o[0] - fx0 * 0.12, o[1] - 0.04, o[2] - fz0 * 0.12, 0.045, DARK], [o[0], o[1], o[2], 0.036, BRASS], [o[0] + fx0 * 0.1, o[1] + pt * 0.1, o[2] + fz0 * 0.1, 0.052, BRASS], [o[0] + fx0 * 0.101, o[1] + pt * 0.1, o[2] + fz0 * 0.101, 0.001, DARK]], 7);
    }
    if (ev.link) { const h = ev.hyd, q = byT(2.2, 1.32), e = byT(2.6, 1.9), s = Math.sign((q[0] - h.x) * F.tx + (q[1] - h.z) * F.tz) || 1, g = (p, up = 0) => [p[0], ground(p[0], p[1]) + 0.05 + up, p[1]], a = [h.x + F.tx * 0.6 * s, h.z + F.tz * 0.6 * s], m = [(a[0] + e[0]) / 2 - F.tz * 0.35, (a[1] + e[1]) / 2 + F.tx * 0.35]; B.tube(curve([[h.x + F.tx * 0.2 * s, h.y + 0.42, h.z + F.tz * 0.2 * s], g(a, 0.03), g(m), g(e, 0.05), [q[0], y0 + 0.85, q[1]]], 22, 0.052, HOSE2), 6); }
    B.end();
  }

  return {
    zone, update, frame, save, load, help, air,
    /** המוקדים החיים, למסוק הכיבוי: [{x, y, z, heat, roof}] */
    spots9: () => (ev && ev.ph !== 'cold' ? ev.P.filter((p) => !p.dead).map((p) => ({ x: p.x, y: p.y, z: p.z, heat: p.heat, roof: p.roof })) : []),
    /** בדיקות: שריפה עכשיו סביב (x, z). מחזיר true כשהתחילה */
    start(x, z, r0 = 0, r1 = 170) { if (ev) return false; pool = null; for (let i = 0; i < 60; i++) { if (search(T.focus, { x, z, r0, r1 })) return true; if (!pool) break; } pool = null; return false; },
    clear, spots, stat: () => ({ ...stat }), nextIn: () => next, setNext(s) { next = s; },
    state: () => (ev ? { state: ev.state, phase: ev.ph, id: ev.id, x: Math.round(ev.F.x), z: Math.round(ev.F.z), t: Math.round(ev.t), heat: ev.P.map((p) => Math.round(p.heat * 100) / 100), water: Math.round((ev.water || 0) * 10) / 10, street: ev.street, area: ev.area, truck: ev.truck ? ev.truck.vid : null, police: ev.police ? ev.police.vid : null, left: ev.truck ? Math.round(ev.truck.left || 0) : null, helped: ev.helped, crew: people.list.filter((m) => !m.watch).length, watch: ev.watch.length, hyd: ev.hyd, halt: { x: ev.F.px, z: ev.F.pz, tx: ev.F.tx, tz: ev.F.tz }, face: { nx: ev.F.nx, nz: ev.F.nz, out: ev.F.out, y0: ev.y0 }, draw: fx.count(), way: (() => { const a = ev.truck && ev.truck.vid && T.agent(ev.truck.vid); return a ? { x: Math.round(a.x), z: Math.round(a.z), v: Math.round(a.v * 10) / 10, why: a.reason, by: a.blockAgent ? a.blockAgent.type || 'pseudo' : null, stuck: ev.truck.stuck, lane: a.lane.kind + a.lane.id, d: Math.round(a.d * 10) / 10, lost: Math.round(a.lostT), un: a.unstuck || 0, thr: a.pushT } : null; })() } : null),
    dispose() { people.clear(); call('peds', 'setCrowd', 'fire', null); root.remove(light); fx.dispose(); },
  };
}
