// מוזיאון המדע מבפנים (מכונה 63) — על ערכת החדרים. התוכנית: museum_data.js · המודלים, הכרטיס והשמירה: museum_logic.js · הציורים: museum_art.js
// האולם העגול והריהוט: museum_hall.js · התצוגות: museum_exhibits.js · החלקים הנעים (קריאת ציור אחת): museum_rig.js · לוח ההפעלה: museum_panel.js.
// למשימות: rooms().onEnter('museum', (R) => { R.command('open', 'gears'); R.anchor('levers') … }). אירועים: rooms:action {building:'museum', id: 'found_gears' | 'all_stamps' | 'prize'}.
import * as D from './museum_data.js';
import * as L from './museum_logic.js';
import * as Art from './museum_art.js';
import { EXHIBITS, EXHIBIT_IDS, PEOPLE_LINES, CARD, SIGNS } from './museum_text.js';
import { furnisher, pt, at, art, sheet, sheetStep, effects } from './civic_build.js';
import { roles } from './kit_people.js';
import { OCC_UNIFORMS } from '../../../shared/interior_cam.js';
import { hall, FURN, LAMPS, paintLight, skyDome, X, P2, C, tintOf } from './museum_hall.js';
import { EX3, spots } from './museum_exhibits.js';
import { createRig, bx, m } from './museum_rig.js';
import { createPanel, cardPop } from './museum_panel.js';

const PI = Math.PI, LAYER = 8, NCF = 36, clamp = L.clamp;
roles.bachur = (r) => ({ outfit: { top: 'suit', shirt: '#ffffff', main: r() < 0.5 ? '#22252c' : '#2b3140', trousers: '#22252c', trim: '#2a2a2a', shoes: '#151515' }, accessories: [], age: 19 + r() * 3 });

// המסגרת של כל תצוגה: Z אל הצופה. yaw — של העט (RoomGeo.at)
const FRAME = Object.fromEntries(Object.values(D.EXHIBIT_PLAN).map((e) => { const p = pt(e.box.x, e.box.z, e.box.ry); return [e.id, { x: p.x, z: p.z, yaw: e.id === 'planets' ? 0 : p.yaw + PI }]; }));
const toKit = (id, x, z) => { const f = FRAME[id], c = Math.cos(f.yaw), s = Math.sin(f.yaw); return { x: f.x + x * c - z * s, z: f.z + x * s + z * c }; };
const aim = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
/** איפה יוסף עומד בזמן ההפעלה: ליד עמדת הכפתורים, בצד התמונה */
const standOf = (id) => { const b = D.EXHIBIT_PLAN[id].box, pl = id === 'planets', q = pl ? toKit(id, 0, 7.4) : toKit(id, -(b.w / 2 + 0.8), b.d / 2 + 0.75); return { ...q, yaw: aim(q, pl ? toKit(id, 0, 0) : toKit(id, -(b.w / 2) + 0.6, 0)) }; };

// ---------- בנייה ----------
let rig = null;
function plate(g, w, h, text, bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.7}px ${Art.FONT}`; g.fillText(text, w / 2, h * 0.54); }
function exhibitDraw(id) {
  return (K, p) => {
    const f = FRAME[id], b = D.EXHIBIT_PLAN[id].box; K.put({ x: f.x, z: f.z, yaw: f.yaw }, b.w, b.d, b.h, (g) => EX3[id].fixed(g, K, id === 'water' ? K.pt(p, 0.85, -0.53) : null), { a: 0.45 }); rig.frame(id, f.x, f.z, -f.yaw); EX3[id].parts(rig);
    if (id === 'bridges') for (const [k, x] of [['beam', -3.2], ['arch', 0], ['suspension', 3.2]]) art(K, p, 0.26, 1, 0.3, (g, w, h) => plate(g, w, h, SIGNS.bridgeNames[k], '#4f5d2a'), { dx: -x, out: 0.915, key: 'br_' + k, px: 160 });
  };
}
const DRAW = {
  ...FURN, ...Object.fromEntries(EXHIBIT_IDS.filter((id) => id !== 'planets').map((id) => ['exhibit_' + id, exhibitDraw(id)])),
  exhibit_stand(K, p, q) { // עמדת הפעלה: שלט גדול, ומתחתיו הכפתורים
    const c = m('plaster', tintOf(q.exhibit)); K.put(p, p.w, p.d, p.h, (g) => { g.box(0, 0, 0.02, 0.92, 0.07, 0.42, X.dark); g.box(0, 0.07, 0.04, 0.84, 0.66, 0.3, X.white, { bev: 0.02 }); g.box(0, 0.3, 0.04, 0.86, 0.22, 0.32, c, { bottom: true, noTop: true }); g.box(0, 0.73, -0.02, 1.0, 0.07, 0.42, c, { bev: 0.02, bottom: true }); g.box(0, 0.8, 0.13, 1.16, 1.02, 0.07, c, { bev: 0.02 }); const n = q.buttons; for (let i = 0; i < n; i++) g.cyl((i - (n - 1) / 2) * 0.2, 0.8, -0.13, 0.065, 0.058, 0.04, m('flat', ['#e8543f', '#ffc71f', '#4cbf7a', '#4f93e6'][i % 4], { glow: 0.45 }), 14); });
    art(K, p, 0.87, 1.04, 0.895, (g, w, h) => Art.sign(g, w, h, q.art[1]), { out: -0.088, key: 'sign_' + q.exhibit, px: 420 });
  },
  screen_post(K, p, q) {
    const [w, h, y] = q.screen, S = Art.SIZES[q.art[0]], ex = q.exhibit; K.put(p, 0.5, 0.3, p.h, (g) => { g.cyl(0, 0, 0.05, 0.28, 0.25, 0.05, X.dark, 18); g.box(0, 0.05, 0.05, 0.12, y, 0.1, X.steel); g.box(0, y - 0.07, 0, w + 0.14, h + 0.14, 0.1, m('plaster', tintOf(ex)), { bottom: true, bev: 0.025 }); });
    const f = K.pt(p, 0, -0.056); K.screen({ x: f.x, z: f.z, y, w, h, yaw: p.yaw, px: Math.min(320, S.w), fps: 4, id: q.id, draw: (g, W, H, t, R) => S.fn(g, W, H, R && R.museum ? screenState(R, q.art[0], ex) : {}) });
  },
  orrery(K) { K.put({ x: C.x, z: C.z, yaw: 0 }, 0, 0, 0, (g) => EX3.planets.fixed(g, K, null, 17)); rig.frame('planets', C.x, C.z, 0); EX3.planets.parts(rig); },
};
const pose = (R, id) => L.pose(R.museum, id);
function screenState(R, name, ex) { const s = R.museum.x[ex], p = pose(R, ex); return name === 'ammeter' ? { I: p.I, mode: s.mode, fuse: s.fuse, main: s.main } : name === 'loadBoard' ? { load: s.load, broke: s.broke, off: s.off } : { stroke: p.stroke }; }

const storeys = [{ id: 'g', y: 0, h: D.DRUM_H, rooms: [{ id: 'hall', name: D.ROOMS[0].name, r: [-29.2, -59.2, 29.2, 0], h: D.DRUM_H, ceil: null, dado: null, rail: null, base: null, noWall: ['n', 's', 'e', 'w'], floor: X.floor, wall: X.cream, light: 0.78, lamps: LAMPS }], doors: [{ at: [0, 0], w: 3.5, h: 3, kind: 'slide' }] }];
const exhibitR = (e) => Math.hypot(e.box.x - D.CENTER.x, e.box.z - D.CENTER.z);
const before = { hall(K) { rig = createRig(460); rig.frame('world', 0, 0, 0); hall(K); } };
const after = { hall(K) {
  rig.frame('world', 0, 0, 0); spots(rig, Object.values(D.EXHIBIT_PLAN).filter((e) => e.deg != null && e.id !== 'light').map((e) => ({ ...P2(e.deg, exhibitR(e) - 0.9), y: 5.05, r: Math.min(2.3, e.box.w * 0.3), c: '#ffe9bd' })));
  for (let i = 0; i < NCF; i++) rig.part('cf' + i, (g) => bx(g, 0, 0, 0, 0.09, 0.055, 0.008, m('flat', ['#e8543f', '#ffc71f', '#4cbf7a', '#4f93e6', '#a878d8', '#ffffff'][i % 6], { glow: 0.4 }))); K.prop('museumRoot', [0, -1, 0], (g) => g.box(0, -1, 0, 0.01, 0.01, 0.01, X.dark));
} };

// ---------- אנשים ----------
const LOOK = { cashier: ['seller', 1], guide: ['doctor', 0], father_a: ['visitor', 2], child_a: ['boy', 0], father_b: ['visitor', 4], child_b: ['boy', 2], bachur_a: ['bachur', 0], bachur_b: ['bachur', 3] }, DO = { point: 'point', explain: 'talk', count: 'talk' };
const PEOPLE = D.PEOPLE.map((q) => { const [role, v] = LOOK[q.id], dd = DO[q.pose]; return { id: q.id, role, v, name: q.name, room: 'hall', lines: PEOPLE_LINES[q.id], first: q.id !== 'cashier', ...(q.spots ? { at: at(q.spots[0].x, q.spots[0].z, q.spots[0].ry), roam: q.spots.map((s) => [...at(s.x, s.z, s.ry), dd]), wait: q.id === 'guide' ? [16, 26] : [24, 34], speed: q.id === 'child_b' ? 1.7 : 1.15 } : { at: at(q.x, q.z, q.ry), do: dd }) }; });

// ---------- המבקרים מפעילים את התצוגות (בלי חותמות, ובלי לגלות את התשובה) ----------
const rep = (a, n, w) => Array.from({ length: n }, () => [a, w]);
const DEMO = {
  levers: [...rep('add', 5, 0.7), [null, 3.5], ...rep('remove', 5, 0.7), [null, 5]], gears: [['motor', 7], ['motor', 4], ['back', 1.4], ['back', 3.5]], electric: [['main', 4], ['mode', 4], ['bulb', 3], ['bulb', 2], ['buzzer', 1.4], ['buzzer', 3], ['mode', 4], ['main', 3]], water: [['valve', 6], ['faster', 6], ['valve', 5], ['slower', 5], ['valve', 5], ['valve', 4]],
  bridges: [['add', 1.4], ['add', 1.4], ['add', 3], ...rep('drive', 5, 1.8), ['remove', 1], ['remove', 1], ['remove', 4]], engine: [['start', 9], ['slow', 9], ['slow', 6], ['start', 5]], light: [['blue', 3], ['red', 4], ['blue', 3], ['prism', 5], ['red', 2], ['green', 4], ['green', 2], ['prism', 3]], workshop: [['place', 2], ['right', 0.5], ['right', 0.7], ['place', 2.2], ['left', 0.5], ['left', 0.6], ['left', 0.7], ['place', 2], ['right', 0.6], ['place', 4], ['clear', 3]],
};
function demo(R, dt) {
  for (const id in DEMO) {
    if (R.own === id) continue; const q = R.demo[id] || (R.demo[id] = { i: 0, t: 1 + EXHIBIT_IDS.indexOf(id) * 0.7 }); if ((q.t -= dt) > 0) continue;
    const [op, w] = DEMO[id][q.i]; if (op) R.museum = L.demoAct(R.museum, id, op); q.t = w; q.i = (q.i + 1) % DEMO[id].length;
  }
}

// ---------- תוצאות ----------
const SFX = { slide: ['clank', 0.3], thud: ['clank', 0.5], click: ['click', 0.8], motor: ['clank', 0.35], switch: ['click', 1], fuse: ['pop', 0.8], splash: ['splashSmall', 0.7], plop: ['plop', 0.9], water: ['splashSmall', 0.5], crack: ['crashLight', 0.5], weight: ['clank', 0.4], engine: ['clank', 0.5], crash: ['crashLight', 0.6], block: ['clank', 0.25], blocks: ['clank', 0.4], chime: ['ding', 0.6] };
const save = (R) => { R.mem.state = JSON.parse(JSON.stringify(L.save(R.museum))); };
function out(R, list) {
  const P = R.panel, found = list.some((e) => e.type === 'stamp'), rest = [];
  for (const e of list) {
    if (e.type === 'sound') { const s = SFX[e.id]; if (s) R.sfx(s[0], { volume: s[1] }); }
    else if (e.type === 'stamp') { R.sfx('level', { volume: 0.7 }); R.after(1.7, () => cardPop((g, w, h) => Art.researcherCard(g, w, h, { stamps: R.museum.stamps }))); burst(R, e.id); R.redraw('card'); R.redraw('cert'); if (P) P.msg('גילית! ' + EXHIBITS[e.id].found, false, 14); }
    else if (e.type === 'view') R.after(1.6, () => sheet(R, { title: CARD.certificate, w: 960, h: 720, draw: (g, w, h) => Art.certificate(g, w, h, { prize: true }) }));
    else if (e.type === 'say' && P) { if (!found) P.msg(e.text, true, 6); else if (e.text === CARD.ready) rest.push(e); }
    else rest.push(e);
  }
  effects(R, 'museum', rest, {}); if (list.some((e) => e.type === 'action' || e.type === 'money')) save(R);
}
// קונפטי: בתגלית (מעל התצוגה) ובפרס
function burst(R, id, p) { const f = FRAME[id], b = id && D.EXHIBIT_PLAN[id].box; R.conf = p ? { t: 0, x: p.x, z: p.z, y: 2, yaw: 0, w: 1.6 } : id === 'planets' ? { t: 0, x: f.x, z: f.z + 7, y: 2.6, yaw: 0, w: 3 } : { t: 0, x: f.x, z: f.z, y: Math.min(2.9, b.h), yaw: f.yaw, w: b.w * 0.45 }; }
function confetti(R, dt) {
  const q = R.conf; if (!q) return; q.t += dt; const end = q.t > 3.2, c = Math.cos(q.yaw), s = Math.sin(q.yaw);
  for (let i = 0; i < NCF; i++) { if (end) { rig.set('cf' + i, { off: 1 }); continue; } const a = i * 2.4, r = Math.sqrt((i + 0.5) / NCF), k = Math.min(1, q.t * 2.2), lx = Math.cos(a) * r * q.w * (0.35 + 0.65 * k), lz = 0.75 + Math.sin(a) * r * 0.8 * k, up = 1.6 * q.t * (1 + (i % 5) * 0.12) - 1.15 * q.t * q.t; rig.set('cf' + i, { x: q.x + lx * c - lz * s, z: q.z + lx * s + lz * c, y: Math.max(0.05, q.y + up), rx: q.t * (4 + (i % 7)), rz: q.t * 3 + i, ry: i, s: 1.25 }); }
  if (end) R.conf = null;
}

// ---------- הפעלת תצוגה: יוסף ניגש לעמדה, המצלמה עוברת אל התצוגה, ולוח ההפעלה נשאר פתוח ----------
const behind = (st) => ({ cam: { x: st.x - Math.sin(st.yaw) * 2.6, y: 1.9, z: st.z + Math.cos(st.yaw) * 2.6 }, look: { x: st.x + Math.sin(st.yaw) * 5, y: 0.6, z: st.z - Math.cos(st.yaw) * 5 } });
const viewOf = (id) => { const v = EX3[id].view; return { cam: { ...toKit(id, v.cam[0], v.cam[2]), y: v.cam[1] }, look: { ...toKit(id, v.look[0], v.look[2]), y: v.look[1] }, fov: v.fov }; };
function camTo(R, to, sec, done) { const c0 = R.U.uCamL.value, V = R.mview, from = V ? { cam: { ...V.cam }, look: { ...V.look } } : { cam: { x: c0.x, y: c0.y, z: c0.z }, look: behind(R.st).look }, cam = { ...from.cam, fov: to.fov || 60 }, look = { ...from.look }; R.mview = { cam, look, from, to, t: 0, sec, done }; OCC_UNIFORMS.uOccR.value = 0; R.shot(cam, look, 1e9); }
function camStep(R, dt) { const V = R.mview; if (!V || V.t >= V.sec) return; V.t = Math.min(V.sec, V.t + dt); const k = V.t / V.sec, e = k * k * (3 - 2 * k); for (const q of ['cam', 'look']) for (const a of ['x', 'y', 'z']) V[q][a] = V.from[q][a] + (V.to[q][a] - V.from[q][a]) * e; if (V.t >= V.sec && V.done) { const d = V.done; V.done = null; d(); } }
function camEnd(R, sec = 0.4) { if (!R.mview) return; const fin = () => { const V = R.mview; R.mview = null; if (V) R.shot(V.cam, V.look, 1e-4); }; if (sec) camTo(R, behind(R.st), sec, fin); else fin(); }
function clearView(R, id) { // מי שעומד בין המצלמה לתצוגה זז הצידה, וחוזר אחר כך
  const b = D.EXHIBIT_PLAN[id].box, f = FRAME[id], c = Math.cos(f.yaw), s = Math.sin(f.yaw); if (id === 'planets') return; let n = 0;
  for (const P of R.people.list) { const dx = P.x - f.x, dz = P.z - f.z, x = dx * c + dz * s, z = -dx * s + dz * c; if (Math.abs(x) > b.w / 2 + 0.6 || z < 0 || z > 8) continue; const q = toKit(id, b.w / 2 + 1.7 + ({ electric: 1.2, engine: 1.4, bridges: 1.8 }[id] || 0), b.d / 2 + 0.7 + n * 0.95); n++; (R.moved = R.moved || []).push({ P, home: { x: P.x, z: P.z, yaw: P.yaw, do: P.act } }); P.hold = true; R.people.go(P, { ...q, yaw: aim(q, f), do: P.act }, null, 2.2); }
}
function openEx(R, id) {
  if (R.panel) shut(R, true); if (R._sheet) R._sheet.close(true); if (R.gz) { R.gz = null; R.stand(); } const s = standOf(id), st = R.st; R.locked = true; if (R.own !== id) { R.museum = L.begin(R.museum, id); R.own = id; } delete R.demo[id];
  R.opening = { id, t: 0, sec: clamp(Math.hypot(s.x - st.x, s.z - st.z) / 3.4, 0.05, 0.9), from: { x: st.x, z: st.z, yaw: st.yaw }, to: s }; clearView(R, id);
  R.panel = createPanel({ id, color: tintOf(id), press: (op) => press(R, id, op), leave: () => shut(R) }); R.panel.at = { x: st.x, z: st.z }; R.panel.update(R.museum.x[id], pose(R, id));
}
function openStep(R, dt) {
  const o = R.opening, st = R.st; if (!o) return; o.t += dt; const k = Math.min(1, o.t / o.sec), w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); st.x = o.from.x + (o.to.x - o.from.x) * k; st.z = o.from.z + (o.to.z - o.from.z) * k; st.yaw = o.from.yaw + w(o.to.yaw - o.from.yaw) * Math.min(1, k * 1.5); R.panel.at = { x: st.x, z: st.z };
  if (o.t >= o.sec + 0.12) { R.opening = null; camTo(R, viewOf(o.id), o.id === 'planets' ? 1.1 : 0.7); }
}
function press(R, id, op, arg) { const r = L.act(R.museum, id, op, arg); R.museum = r.st; out(R, r.out); }
function shut(R, quick) { const P = R.panel; if (!P) return; P.close(); R.panel = null; R.opening = null; R.locked = false; for (const q of R.moved || []) { q.P.hold = false; if (!q.P.d.roam) R.people.go(q.P, q.home); } R.moved = null; camEnd(R, quick ? 0 : 0.4); save(R); }
// לשבת מתחת לשמש ולהסתכל למעלה
function gaze(R) { const s = P2(180, 4.5); R.sit({ x: s.x, z: s.z, yaw: PI, outX: C.x, outZ: C.z - 2.9, seatH: 0.48 }); R.gz = { t: 0 }; camTo(R, { cam: { x: C.x + 0.9, y: 1.1, z: C.z - 6.4 }, look: { x: C.x, y: 5.4, z: C.z }, fov: 74 }, 1.2); return 'F — לקום'; }
function gazeStep(R, dt) { const q = R.gz; if (!q) return; q.t += dt; const I = R.ctx.input, V = R.mview; if (V && V.t >= V.sec) { const a = q.t * 0.05; V.look.x = C.x + Math.sin(a) * 2.2; V.cam.x = C.x + 0.9 + Math.sin(a * 1.3) * 0.6; } if (q.t > 0.4 && (q.t > 40 || I.pressed('action') || I.pressed('use') || I.pressed('up') || I.pressed('down'))) { I.consume('action'); I.consume('use'); R.gz = null; R.stand(); camEnd(R, 0.5); } }

// ---------- פעולות ----------
const A = (id) => D.ACTIONS.find((q) => q.id === id), spot = (id) => { const n = D.ANCHORS[A(id).anchor], p = pt(n.x, n.z); return [p.x, p.z]; };
const count = (R) => (R.museum ? CARD.count.replace('{n}', L.stampCount(R.museum)).replace('{of}', EXHIBIT_IDS.length) : '');
const ACTIONS = [
  ...EXHIBIT_IDS.map((id) => ({ id, room: 'hall', at: spot(id), r: id === 'planets' ? 1.7 : Math.min(3, D.EXHIBIT_PLAN[id].box.w / 2 + 0.3), text: 'להפעיל: ' + EXHIBITS[id].name, sub: (R) => (R.museum && R.museum.stamps[id] ? '✓ ' : '') + EXHIBITS[id].title, run: (R) => openEx(R, id) })),
  { id: 'ticket', room: 'hall', at: spot('ticket'), r: 1.4, text: A('ticket').label, run: (R) => { const l = PEOPLE_LINES.cashier; R.tk = ((R.tk ?? -1) + 1) % l.length; R.say('cashier', l[R.tk]); } },
  { id: 'map', room: 'hall', at: spot('map'), r: 1.3, text: A('map').label, run: (R) => { sheet(R, { title: A('map').label, w: 720, h: 788, draw: Art.museumMap }); } },
  { id: 'card', room: 'hall', at: spot('card'), r: 1.3, text: CARD.title, sub: count, run: (R) => { sheet(R, { title: CARD.title, w: 600, h: 760, draw: (g, w, h) => Art.researcherCard(g, w, h, { stamps: R.museum.stamps }) }); } },
  { id: 'prize', room: 'hall', at: spot('prize'), r: 1.6, text: A('prize').label, sub: count, run: (R) => { const r = L.claimPrize(R.museum), won = r.st.prize && !R.museum.prize; R.museum = r.st; out(R, r.out); if (won) { burst(R, null, P2(180, 21)); R.sfx('cheer', { volume: 0.5 }); R.redraw('cert'); } } },
  { id: 'sit', room: 'hall', at: spot('sit'), r: 2.2, text: A('sit').label, run: gaze },
];

export default (place) => ({
  style: 'museum', storeys, world: place.world, furnish: furnisher(D.ITEMS, DRAW, D.ROOMS, { before, after }), actions: ACTIONS, people: PEOPLE,
  start(R) {
    R.museum = L.load(R.mem.state); R.demo = {}; R.own = null; const S = R.plan.storeys[0], root = R.props.museumRoot.parent; paintLight(S);
    R.rig = rig; for (const me of rig.build(R.U, { uLight: { value: S.light.tex }, uLRect: { value: S.light.rect }, uStorey: { value: new R.THREE.Vector2(0, S.h) }, uHor: { value: S.horizon } }, LAYER)) root.add(me); R.props.museumRoot.removeFromParent();
    R.sky = skyDome(R.THREE, R.U); R.sky.layers.set(LAYER); Object.assign(R.sky.userData, { shadow: false, tcShadowSet: true }); root.add(R.sky);
    for (let i = 0; i < NCF; i++) rig.set('cf' + i, { off: 1 });
    for (let i = 0; i < 60; i++) R.museum = L.step(R.museum, 0.1, null).st; for (const id of EXHIBIT_IDS) EX3[id].pose(rig, pose(R, id), R.museum.x[id], 0); rig.flush();
    R.toWorld = (p) => ({ x: place.x + p.x, y: place.y + (p.y || 0), z: place.z + p.z });
    R.anchor = (id) => { const a = D.ANCHORS[id]; if (!a) return null; const p = pt(a.x, a.z, a.ry); return { ...p, y: 0, storey: 0, room: a.room, world: { ...R.toWorld({ x: p.x, y: 0, z: p.z }), heading: p.yaw } }; };
    /** open: מזהה תצוגה · act: [תצוגה, פעולה, ערך] · close */
    R.command = (id, v) => { if (id === 'open' && EX3[v]) openEx(R, v); else if (id === 'act' && Array.isArray(v)) press(R, ...v); else if (id === 'close') shut(R); else return false; return true; };
    if (R.st.z > -6) R.st.pitch = 0.3; // בכניסה המבט קצת למעלה: המודל והכיפה
  },
  step(R, dt) {
    if (!R.museum) return; const t = R.t(), P = R.panel;
    if (P && Math.hypot(R.st.x - P.at.x, R.st.z - P.at.z) > 0.6) shut(R, true); // מישהו העביר את יוסף (משימה, סצנה): משחררים
    if (R.gz && !R.st.seated) { R.gz = null; camEnd(R, 0); }
    if (R.own && !R.panel) { const s = standOf(R.own); if (Math.hypot(R.st.x - s.x, R.st.z - s.z) > 9) { R.museum = L.begin(R.museum, R.own); R.own = null; } }
    demo(R, dt); const r = L.step(R.museum, dt, R.own); R.museum = r.st; if (r.out.length) out(R, r.out);
    if (R.panel) { openStep(R, dt); if (!R.opening) R.panel.keys(R.ctx.input, dt); if (R.panel) R.panel.update(R.museum.x[R.panel.id], pose(R, R.panel.id), dt); } else sheetStep(R, false);
    gazeStep(R, dt); camStep(R, dt);
    // מה שקרוב או בהפעלה — בכל צעד; הרחוקות — פעם בשלושה צעדים, לסירוגין. מודל הכוכבים תמיד
    R.fr = (R.fr || 0) + 1; EXHIBIT_IDS.forEach((id, i) => { const f = FRAME[id]; if (id !== 'planets' && R.own !== id && Math.hypot(R.st.x - f.x, R.st.z - f.z) > 13 && (R.fr + i) % 3) return; EX3[id].pose(rig, pose(R, id), R.museum.x[id], t); });
    confetti(R, dt); if (R.own === 'engine' && R.museum.x.engine.run) { const s = pose(R, 'engine').spark; if (s && !R.spk) R.sfx('pop', { volume: 0.22 }); R.spk = s; }
    rig.flush(); if ((R.sv = (R.sv || 0) + dt) > 2) { R.sv = 0; save(R); }
  },
  frame(R) { if (!R.panel) { R.pOn = undefined; return; } const on = (R.call('core', 'mode') || 'play') === 'play'; if (on !== R.pOn) { R.pOn = on; R.panel.show(on); } },
  stop(R) { if (!R.museum) return; if (R.panel) { R.panel.close(); R.panel = null; } if (R._sheet) R._sheet.close(true); R.museum = L.leave(R.museum); save(R); if (R.sky) { R.sky.removeFromParent(); R.sky.userData.free(); R.sky = null; } if (R.rig) { R.rig.dispose(); R.rig = null; } },
});
