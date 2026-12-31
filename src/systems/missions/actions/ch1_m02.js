// משימה 2 — המפתחות: תריס הברזל של המוסך הישן (נפתח במפתח, נתקע באמצע, בעיטה — ויוני מאחוריו עם הקומקום),
// הג'ריקן של זאב, והשלט הישן שיוני מנקה עליו את החלודה.
//   { type: 'shutter' } — ליד התריס: F (המפתח), החזקת F (מרימים), נתקע, F (בעיטה) — ונפתח.
//   { type: 'refuel', seconds } — מרימים את הג'ריקן ליד הדלת, הולכים אל פתח הדלק, החזקת F.
import * as THREE from 'three';
import { addFx, removeFx, box, cyl, mat, sceneGroup, groundY } from '../jobs/fx.js';
import { registerProps, makeProp, canvasTex, plane, text } from './props.js';
import { npcOf, player, D, clamp, smooth, headingOf, fwdX, fwdZ, standAt } from './ch1_kit.js';
import { keyDown } from './ch34_kit.js';
import { SCENE_WALLS } from '../scenes.js';

registerProps({
  // הקומקום של יוני: אמייל כחול, ידית ואדים קטנים בפייה
  kettle: () => {
    const g = new THREE.Group();
    const en = mat('#2f6fb0', { r: 0.35, m: 0.1 }), bk = mat('#22252a', { r: 0.6 }), w = mat('#e8e4d8', { r: 0.4 });
    const b = cyl(0.095, 0.14, en); b.position.y = 0.07; g.add(b);
    const t = cyl(0.07, 0.03, w); t.position.y = 0.155; g.add(t);
    const k = cyl(0.014, 0.025, bk); k.position.y = 0.18; g.add(k);
    const s = cyl(0.016, 0.13, en); s.position.set(0.12, 0.1, 0); s.rotation.z = -0.8; g.add(s);
    for (const x of [-0.05, 0.05]) { const p = cyl(0.007, 0.08, bk); p.position.set(x, 0.2, 0); g.add(p); }
    const h = cyl(0.01, 0.12, bk); h.rotation.z = Math.PI / 2; h.position.y = 0.24; g.add(h);
    return { group: g, size: [0.26, 0.25, 0.2], height: 0.25, dispose() {} };
  },
});

// ---------- הפתח של המוסך: משקוף, תריס שעולה, ובפנים המוסך הישן (מצויר) ----------
const W = 4.6, H = 3.7, DEEP = 1.05;
let G = null;

function facade(E) {
  const poi = E.api('world').poi('garage_turbo');
  const data = E.api('world').data();
  const b = ((data && data.buildings) || []).filter((x) => x.poi === 'garage_turbo').sort((a, c) => D({ x: a.poly[0][0], z: a.poly[0][1] }, poi) - D({ x: c.poly[0][0], z: c.poly[0][1] }, poi))[0];
  if (!b) return null;
  // הצלע הקרובה לכביש (ל-poi), והפתח המזרחי שלה — כמו הדלתות המצוירות של הבניין
  const p = b.poly;
  let best = null;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], c = p[(i + 1) % p.length], m = { x: (a[0] + c[0]) / 2, z: (a[1] + c[1]) / 2 }, L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const d = D(m, poi);
    if (L > 10 && (!best || d < best.d)) best = { a, c, m, L, d };
  }
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
  const ux = (best.c[0] - best.a[0]) / best.L, uz = (best.c[1] - best.a[1]) / best.L;
  let nx = uz, nz = -ux;
  if ((best.m.x - cx) * nx + (best.m.z - cz) * nz < 0) { nx = -nx; nz = -nz; }
  const t = 0.72;
  const x = best.a[0] + (best.c[0] - best.a[0]) * t, z = best.a[1] + (best.c[1] - best.a[1]) * t;
  return { x, z, nx, nz, h: headingOf(nx, nz) };
}
// נקודה ביחס לפתח: ימינה (כשעומדים בחוץ ומסתכלים על הדלת), והחוצה
export function doorPoint(right, out) { if (!G) return null; const f = G.f; return { x: f.x + f.nz * right + f.nx * out, z: f.z - f.nx * right + f.nz * out }; }

function insideTex() {
  return canvasTex(512, 416, (g, w, h) => {
    // חדר בפרספקטיבה: קיר אחורי, רצפת בטון, מנורה חמה, לוח כלים, רכב מכוסה ומדפים
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2119'); gr.addColorStop(1, '#4a3a28'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const X0 = 96, X1 = w - 96, Y0 = 70, Y1 = h - 120;
    g.fillStyle = '#6b563c'; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    g.fillStyle = '#57462f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(X0, Y0); g.lineTo(X0, Y1); g.lineTo(0, h); g.fill();
    g.fillStyle = '#4e3f2b'; g.beginPath(); g.moveTo(w, 0); g.lineTo(X1, Y0); g.lineTo(X1, Y1); g.lineTo(w, h); g.fill();
    g.fillStyle = '#7d7362'; g.beginPath(); g.moveTo(0, h); g.lineTo(X0, Y1); g.lineTo(X1, Y1); g.lineTo(w, h); g.fill();
    const L = g.createRadialGradient(w / 2, 90, 6, w / 2, 130, 240); L.addColorStop(0, 'rgba(255,222,150,.95)'); L.addColorStop(0.35, 'rgba(255,196,104,.42)'); L.addColorStop(1, 'rgba(255,180,80,0)'); g.fillStyle = L; g.fillRect(0, 0, w, h);
    // לוח הכלים
    g.fillStyle = '#3d2f20'; g.fillRect(118, 98, 128, 92);
    g.strokeStyle = '#cfd4d8'; g.lineWidth = 5; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const x = 132 + i * 20, l = 34 + ((i * 13) % 26); g.beginPath(); g.moveTo(x, 110); g.lineTo(x, 110 + l); g.stroke(); g.beginPath(); g.arc(x, 110 + l + 4, 5, 0, 7); g.stroke(); }
    // מדפים עם פחיות
    g.fillStyle = '#33271a'; for (const y of [128, 164, 200]) g.fillRect(270, y, 128, 6);
    const cs = ['#b8352b', '#d8a22c', '#3f7a4a', '#2f6fb0', '#c9c3b2'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { g.fillStyle = cs[(i * 2 + r) % 5]; const hh = 14 + ((i * 7 + r * 5) % 10); g.fillRect(274 + i * 17, 128 + r * 36 - hh, 12, hh); }
    // רכב מתחת לכיסוי
    g.fillStyle = '#9aa3a6'; g.beginPath(); g.moveTo(150, 296); g.quadraticCurveTo(160, 246, 208, 240); g.quadraticCurveTo(230, 206, 286, 208); g.quadraticCurveTo(330, 210, 344, 244); g.quadraticCurveTo(384, 250, 388, 296); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(270, 300, 128, 12, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(70,80,84,.7)'; g.lineWidth = 2; for (const x of [200, 250, 300, 346]) { g.beginPath(); g.moveTo(x, 214 + Math.abs(272 - x) * 0.3); g.quadraticCurveTo(x + 8, 260, x - 4, 294); g.stroke(); }
    // מנורה
    g.strokeStyle = '#1b1510'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, 62); g.stroke();
    g.fillStyle = '#24402f'; g.beginPath(); g.moveTo(w / 2 - 26, 82); g.lineTo(w / 2 + 26, 82); g.lineTo(w / 2 + 8, 60); g.lineTo(w / 2 - 8, 60); g.fill();
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(w / 2, 86, 9, 0, 7); g.fill();
  });
}

export function garageFront(E) {
  if (G) { G.seen = 0; return G; }
  const f = facade(E);
  if (!f) return null;
  const root = sceneGroup(E, 'story-garage-front');
  root.position.set(f.x, groundY(E, f.x + f.nx * 1.2, f.z + f.nz * 1.2), f.z);
  root.rotation.y = -f.h + Math.PI; // ‎+Z המקומי פונה אל הרחוב
  const wall = mat('#e9e4d8', { r: 0.9 }), steel = mat('#8f969c', { m: 0.55, r: 0.45 }), dark = mat('#2a2d31', { r: 0.8 }), wood = mat('#6a4a2e', { r: 0.85 });
  const add = (o, x, y, z) => { o.position.set(x, y, z); root.add(o); return o; };
  for (const s of [-1, 1]) add(box(0.5, H + 1.35, DEEP, wall), s * (W / 2 + 0.25), (H + 1.35) / 2, DEEP / 2);
  add(box(W, 1.35, DEEP, wall), 0, H + 0.675, DEEP / 2);
  add(box(W + 1.0, 0.1, DEEP + 0.16, dark), 0, H + 1.4, DEEP / 2);
  const inside = plane(W, H, insideTex(), { e: 0.55, r: 1 }); add(inside, 0, H / 2, 0.16);
  // התריס: פסי מתכת. עולה — מתקצר מלמעלה (נגלל לתוך התיבה)
  const slat = canvasTex(64, 512, (g, w, h) => { for (let y = 0; y < h; y += 32) { const q = g.createLinearGradient(0, y, 0, y + 32); q.addColorStop(0, '#c2c8cc'); q.addColorStop(0.55, '#8d949a'); q.addColorStop(1, '#5e656b'); g.fillStyle = q; g.fillRect(0, y, w, 32); } g.fillStyle = 'rgba(130,72,30,.35)'; for (let i = 0; i < 26; i++) g.fillRect((i * 37) % 64, (i * 97) % 512, 5 + (i % 6), 3 + (i % 4)); });
  slat.wrapS = slat.wrapT = THREE.RepeatWrapping;
  const shut = plane(W, H, slat, { m: 0.25, r: 0.55 });
  add(shut, 0, H / 2, DEEP - 0.12);
  const lip = add(box(W, 0.1, 0.09, steel), 0, 0.05, DEEP - 0.1);
  const lock = add(box(0.16, 0.2, 0.07, mat('#c8a24a', { m: 0.8, r: 0.35 })), 0.5, 0.42, DEEP - 0.04);
  // השלט הישן: עץ ואותיות, ומעליו חלודה שנמחקת מימין לשמאל
  const letters = canvasTex(768, 176, (g, w, h) => { g.fillStyle = '#23405c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e9c46a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); text(g, 'טורבו', w / 2, h / 2 + 6, 128, '#f4d98a', 900); });
  const rustT = canvasTex(768, 176, (g, w, h) => { g.fillStyle = '#7a4a2a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const c = 60 + ((i * 47) % 90); g.fillStyle = `rgba(${c + 70},${c},${c * 0.45 | 0},.55)`; g.beginPath(); g.arc((i * 131) % w, (i * 71) % h, 4 + (i % 15), 0, 7); g.fill(); } g.globalAlpha = 0.16; text(g, 'טורבו', w / 2, h / 2 + 6, 128, '#f4d98a', 900); });
  const sg = new THREE.Group(); add(sg, 0, H + 0.68, DEEP + 0.05);
  const fr = box(4.05, 0.98, 0.07, wood); sg.add(fr);
  const clean = plane(3.85, 0.88, letters, { r: 0.6, e: 0.12 }); clean.position.z = 0.04; sg.add(clean);
  const rust = plane(3.85, 0.88, rustT, { r: 1 }); rust.position.z = 0.046; sg.add(rust);
  G = { f, root, shut, lip, lock, slat, rust, sg, k: 0, want: 0, wipe: 0, E, fx: null, seen: 0, shake: 0, ladder: null, t: 0 };
  G.fx = addFx({ frame: (dt) => frame(dt) });
  // המצלמה של הסצנות מכירה את שני העמודים
  G.walls = [-1, 1].map((k) => { const p = doorPoint(k * (W / 2 + 0.25), DEEP / 2); return { x: p.x, z: p.z, h: f.h, hw: 0.25, hl: DEEP / 2, top: root.position.y + H + 1.35 }; });
  for (const w of G.walls) SCENE_WALLS.add(w);
  setShut(0);
  return G;
}
function setShut(k) {
  const h = Math.max(0.02, H * (1 - k));
  G.shut.scale.y = h / H; G.shut.position.y = H - h / 2;
  G.slat.repeat.y = h / H; G.slat.offset.y = 0;
  G.lip.position.y = H - h + 0.05; G.lip.visible = k < 0.97;
}
export function setWipe(k) { if (!G) return; G.wipe = clamp(k, 0, 1); const w = 1 - G.wipe; G.rust.visible = w > 0.01; G.rust.scale.x = Math.max(0.01, w); G.rust.position.x = -3.85 / 2 * G.wipe; }
function frame(dt) {
  if (!G) return;
  G.t += dt;
  if (G.k !== G.want) { const v = G.want > 0.9 ? 1.9 : 0.75; G.k += clamp(G.want - G.k, -dt * v, dt * v); setShut(G.k); }
  if (G.shake > 0) { G.shake -= dt; G.shut.position.x = Math.sin(G.t * 90) * 0.025 * Math.max(0, G.shake); G.lip.position.x = G.shut.position.x; }
  // רחוק מהמוסך ואין בזה צורך — מפנים
  if ((G.seen += dt) > 5) { G.seen = 0; const p = G.E.pos(); if (D(p, G.f) > 260 && !busy(G.E)) dispose(); }
}
// משימה 2 קורית כאן: החזית נשארת גם כשהשחקן נסע משם וחוזר (קודם השלב של התריס נגמר לבד, והשיחה התחילה ברחוב)
const busy = (E) => { const a = E.api('missions').active(); return !!a && a.id === 'm02'; };
function dispose() { if (!G) return; for (const w of G.walls) SCENE_WALLS.delete(w); removeFx(G.fx); G.root.userData.dispose(); G = null; }

// ---------- התריס ----------
const shutter = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    garageFront(E);
    st.req = { foot: true };
    st.phase = 'walk'; st.hold = 0; st.t = 0;
    if (!G) return;
    G.want = 0; G.k = 0; setShut(0); G.lock.visible = true;
    st.key = makeProp('keys', {});
    player(E).setAction('carrySmall', { prop: st.key.group });
  },
  spot: () => doorPoint(0.3, DEEP + 0.75),
  tick(M, s, st, E, dt) {
    if (!G) { // החזית עוד לא נבנתה — מחכים לה; בלי בניין בכלל (גיבוי) — ממשיכים
      if (garageFront(E)) { shutter.exit(M, s, st, E); shutter.enter(M, s, st, E); return null; }
      return 'done';
    }
    const p = E.pos(), sp = shutter.spot(), near = D(p, sp) < 2.4;
    st.t += dt;
    { const far = !near && /lift|stuck/.test(st.phase); if (far !== !!st.far) { st.far = far; M.dirty = true; } } // הלכו משם באמצע — הסמן והמשפט מחזירים
    if (st.phase === 'walk') { if (near) { st.phase = 'lock'; M.dirty = true; } return null; }
    if (!near && st.phase !== 'open') { if (st.phase === 'lock') { st.phase = 'walk'; M.dirty = true; } if (st.lifting) shutter.drop(st, E); return null; }
    if (st.phase === 'unlock') { if (st.t > 1.1) { G.lock.visible = false; E.play('clank'); player(E).setAction(null, { prop: null }); st.phase = 'lift'; M.dirty = true; } return null; }
    if (st.phase === 'lift') {
      if (st.lifting && (st.auto || E.actionDown())) {
        st.hold += dt; G.want = clamp(st.hold / 2.2, 0, 1) * 0.46; G.k = G.want; setShut(G.k);
        st.rt = (st.rt || 0) - dt; if (st.rt <= 0) { st.rt = 0.32; E.play('gearShift'); }
        if (st.hold >= 2.2) { st.phase = 'stuck'; st.t = 0; G.shake = 0.8; E.play('clank'); st.lifting = false; if (s.stuckSay) E.say(M, s.stuckSay); M.dirty = true; }
      } else if (st.lifting) shutter.drop(st, E);
      return null;
    }
    if (st.phase === 'open') { if (st.t > 1.5) return 'done'; }
    return null;
  },
  drop(st, E) { st.lifting = false; st.hold = 0; G.want = 0; player(E).setAction(null); },
  interact(M, s, st, E) {
    if (!G) return false;
    if (st.phase === 'lock') { const sp = shutter.spot(), p = E.pos(); st.phase = 'unlock'; st.t = 0; player(E).teleport(p.x, p.z, headingOf(G.f.x - sp.x, G.f.z - sp.z)); player(E).setAction('inspect', { prop: st.key.group }); E.play('click'); return true; }
    if (st.phase === 'lift') { st.lifting = true; st.auto = !E.actionDown(); player(E).setAction('pull'); return true; }
    if (st.phase === 'stuck') { st.phase = 'open'; st.t = 0; G.want = 1; G.shake = 1.1; E.play('crash'); player(E).setAction(null); yoniIn(E); M.dirty = true; return true; }
    return false;
  },
  // נקודת ביניים (guard.js): המנעול שכבר נפתח נשאר פתוח, ותריס שעלה — למעלה
  save: (st) => ({ ph: st.phase }),
  restore(M, s, st, E, q) {
    if (!G || !q || !/^(lift|stuck|open)$/.test(q.ph)) return true;
    G.lock.visible = false; player(E).setAction(null, { prop: null }); st.phase = q.ph; st.t = 0;
    if (q.ph === 'stuck') { G.want = G.k = 0.46; setShut(G.k); }
    if (q.ph === 'open') { G.want = G.k = 1; setShut(1); yoniIn(E); }
    M.dirty = true; return true;
  },
  target: (M, s, st) => { const p = shutter.spot(); return (st.phase === 'walk' || st.far) && p ? { ...p, radius: 1.4, label: 'התריס של המוסך' } : null; },
  objective(M, s, st) {
    if (st.far) return 'חזור אל התריס של המוסך';
    return { walk: 'לך אל התריס של המוסך', lock: 'F — פתח את המנעול', unlock: 'המנעול הישן…', lift: 'F — החזק: הרם את התריס', stuck: 'F — נתקע! תן לו בעיטה', open: 'הופה!' }[st.phase] || s.objective;
  },
  exit(M, s, st, E) { player(E).setAction(null, { prop: null }); if (st.key) st.key.dispose(); if (G) { G.want = 1; G.lock.visible = false; } },
};
// יוני עומד בפתח, מאחורי התריס, עם הקומקום
let kettle = null;
function yoniIn(E) {
  const N = npcOf(E), p = doorPoint(0, 0.62);
  if (!N || !p) return;
  if (!N.get('yoni')) N.spawn('yoni', { x: p.x, z: p.z, heading: G.f.h });
  holdKettle(E, true);
}
function holdKettle(E, on) {
  if (!on) { if (kettle) { removeFx(kettle.fx); kettle.p.dispose(); kettle = null; } return; }
  if (kettle) return;
  const p = makeProp('kettle', {}), g = sceneGroup(E, 'story-kettle');
  g.add(p.group);
  kettle = { p, fx: null };
  kettle.fx = addFx({ frame() { const N = npcOf(E), y = N && N.get('yoni'); if (!y || y.rider) { holdKettle(E, false); g.userData.dispose(); return; } const h = y.heading; p.group.position.set(y.x + fwdX(h) * 0.3 + Math.cos(h) * 0.14, y.y + 0.86, y.z + fwdZ(h) * 0.3 + Math.sin(h) * 0.14); p.group.rotation.y = -h; } });
}

// ---------- הג'ריקן ----------
// r5: הג'ריקן עמד 0.75 מ' מסף הכניסה למוסך (core/walkdoor.js) — מי שהלך ישר אליו נבלע פנימה. עכשיו 3 מ' ויותר משני הפתחים,
// ליד הקיר, ולא מתחת לרכב שחונה שם. [ימינה מהפתח, החוצה מהקיר]
const CAN_AT = [[-5.4, 3.3], [-6.8, 3.2], [4.8, 3.3]]; // רחוק מהעמודים של הפתח: בצמוד לקיר המצלמה נכנסה אל העמוד ותמונה שלמה הייתה אפורה
function canSpot(E) {
  const cars = E.api('vehicles').list() || [];
  const free = CAN_AT.map(([r, o]) => doorPoint(r, o)).filter(Boolean);
  return free.find((p) => !cars.some((v) => D(v, p) < 3.4)) || free[0] || null;
}
// הטנדר מחכה על הכביש שליד המוסך, במקום פנוי. קודם, כשחזרו לשלב ממקום אחר בעיר, הוא הופיע ליד השחקן: הג'ריקן ליד המוסך, ופתח הדלק במרחק 1.5 ק"מ
function truckHere(M, E, at) {
  const V = E.api('vehicles'), q = E.shoulder(E.place({ x: at.x, z: at.z, approx: true }, 'road')), h = q.heading || 0, cars = V.list() || [];
  const spot = (d) => ({ x: q.x + fwdX(h) * d, z: q.z + fwdZ(h) * d, heading: h }), had = M.vehicles.pickup_old, vid = E.ensureRole(M, 'pickup_old', q), v = vid && V.get(vid), p = E.pos();
  // הטנדר עצמו נשאר איפה שהשחקן רואה אותו או נוהג בו; רחוק מהמוסך ומהשחקן, או חדש — בא למוסך
  if (!v || p.vid === vid || D(v, at) < 60 || (had === vid && D(v, p) < 70)) return vid;
  const d = [0, 8, -8, 16, -16, 24].find((k) => { const c = spot(k); return D(c, p) > 4 && !cars.some((o) => o.id !== vid && D(o, c) < 6); });
  V.teleport(vid, spot(d ?? 0)); return vid;
}
const refuel = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    garageFront(E);
    st.req = { foot: true };
    st.phase = 'pick'; st.pour = 0;
    st.can = makeProp('jerrycan', {});
    st.g = sceneGroup(E, 'story-can');
    st.at = canSpot(E) || E.pos();
    st.vid = truckHere(M, E, st.at);
    st.g.position.set(st.at.x, groundY(E, st.at.x, st.at.z), st.at.z);
    st.g.add(st.can.group);
  },
  cap(st, E) {
    const v = E.api('vehicles').get(st.vid);
    if (!v) return null;
    const sp = E.api('vehicles').spec(v.type), h = v.heading, back = (sp.len || 4.8) * 0.24, side = -((sp.w || 1.85) / 2 + 0.7);
    return { x: v.x - fwdX(h) * back + Math.cos(h) * side, z: v.z - fwdZ(h) * back + Math.sin(h) * side, vx: v.x - fwdX(h) * back, vz: v.z - fwdZ(h) * back };
  },
  spot(st, E) { return st.phase === 'pick' ? st.at : refuel.cap(st, E); },
  tick(M, s, st, E, dt) {
    const sp = refuel.spot(st, E);
    if (!sp) return 'done';
    const near = D(E.pos(), sp) < 1.9;
    if (near !== st.near) { st.near = near; M.dirty = true; }
    if (st.full) { // הטנק מלא: מניחים את הג'ריקן, ונותנים למשפט שבאוויר להיגמר (עד 7 שנ׳)
      if (!st.down) { st.down = true; player(E).setAction(null, { prop: null }); const p = E.pos(); st.can.group.removeFromParent(); st.g.position.set(p.x + 0.5, groundY(E, p.x + 0.5, p.z), p.z); st.g.add(st.can.group); st.can.group.position.set(0, 0, 0); st.can.group.rotation.set(0, 0, 0); M.dirty = true; }
      st.full += dt;
      return st.full > 0.6 && (!E.speaking() || st.full > 7) ? 'done' : null;
    }
    // בזמן שיוסף מתדלק — יוני מנקה את השלט
    if (st.phase === 'carry') {
      if (st.on && near && (st.auto || E.actionDown())) {
        st.pour += dt; if (Math.floor(st.pour * 2) !== st.gl) { st.gl = Math.floor(st.pour * 2); E.play('plop'); }
        if (st.pour >= (s.seconds || 4)) { const V = E.api('vehicles'); if (V.refuel) V.refuel(st.vid); E.play('clank'); st.full = 0.001; }
        if (Math.round(st.pour * 5) !== st.pc) { st.pc = Math.round(st.pour * 5); M.dirty = true; }
      } else if (st.on) { st.on = false; player(E).setAction('carrySmall', { prop: st.can.group }); M.dirty = true; }
    }
    return null;
  },
  interact(M, s, st, E) {
    if (!st.near || st.full) return false;
    if (st.phase === 'pick') { st.phase = 'carry'; st.near = false; player(E).setAction('carrySmall', { prop: st.can.group }); E.play('pickup'); M.dirty = true; return true; }
    const c = refuel.cap(st, E), p = E.pos();
    st.on = true; st.auto = !E.actionDown();
    player(E).teleport(p.x, p.z, headingOf(c.vx - p.x, c.vz - p.z));
    player(E).setAction('fuel', { prop: st.can.group });
    return true;
  },
  target(M, s, st, E) { const p = refuel.spot(st, E); return p && !st.near && !st.full ? { x: p.x, z: p.z, radius: 1.3, label: st.phase === 'pick' ? "הג'ריקן" : 'פתח הדלק' } : null; },
  objective(M, s, st) {
    if (st.full) return 'הטנק מלא!';
    if (st.phase === 'pick') return st.near ? "F — הרם את הג'ריקן" : "קח את הג'ריקן שליד הדלת";
    return !st.near ? "סחוב את הג'ריקן אל פתח הדלק" : st.on ? `ממלא דלק… ${Math.round((st.pour / (s.seconds || 4)) * 100)}%` : 'F — החזק: מלא דלק';
  },
  exit(M, s, st, E) { player(E).setAction(null, { prop: null }); st.can.dispose(); st.g.userData.dispose(); },
  // נקודת ביניים (guard.js): הג'ריקן ביד, וכמה דלק כבר נמזג
  save: (st) => ({ phase: st.phase, pour: Math.round(st.pour * 10) / 10, full: st.full ? 1 : 0 }),
  restore(M, s, st, E, q) {
    if (!q || q.phase !== 'carry') return true;
    st.phase = 'carry'; st.near = false; st.pour = q.pour || 0;
    if (q.full) st.full = 0.001;
    player(E).setAction('carrySmall', { prop: st.can.group });
    return true;
  },
};

// ---------- יוני על הסולם, מנקה את השלט ----------
const UP = 1.75;
function ladder(E) {
  if (!G || G.ladder) return;
  const g = new THREE.Group(), w = mat('#a9854f', { r: 0.85 });
  for (const x of [-0.24, 0.24]) { const r = box(0.06, 4.1, 0.05, w); r.position.set(x, 2.02, 0); g.add(r); }
  for (let i = 0; i < 11; i++) { const r = box(0.46, 0.04, 0.05, w); r.position.set(0, 0.3 + i * 0.35, 0); g.add(r); }
  g.rotation.x = -0.16; g.position.set(-0.9, 0, DEEP + 0.8);
  G.root.add(g); G.ladder = g;
}
function yoniUp(E, on) {
  const N = npcOf(E);
  if (!N || !G) return;
  if (!on) { const p = doorPoint(-1.6, DEEP + 1.3); N.follow('yoni', null); N.spawn('yoni', { x: p.x, z: p.z, heading: G.f.h }); if (G.ladder) { G.ladder.removeFromParent(); G.ladder = null; } return; }
  holdKettle(E, false);
  ladder(E); G.down = false;
  const p = doorPoint(-0.9, DEEP + 0.55);
  if (!N.get('yoni')) N.spawn('yoni', { x: p.x, z: p.z, heading: G.f.h + Math.PI });
  const y = groundY(E, p.x, p.z) + UP;
  N.follow('yoni', () => ({ x: p.x, y, z: p.z, heading: G ? G.f.h + Math.PI : 0, state: 'stand' }));
  if (N.wave) N.wave('yoni', true); // היד משפשפת מול השלט
}

// סיים לנקות: יורד מהסולם אל המדרכה (הסולם נשאר מתחת לשלט). now — כבר למטה (הסצנה מתחילה עכשיו)
function yoniDown(E, now) {
  const N = npcOf(E);
  if (!N || !G || (G.down && !now)) return;
  G.down = true;
  if (N.wave) N.wave('yoni', false);
  const a = doorPoint(-0.9, DEEP + 0.55), b = doorPoint(-1.5, DEEP + 1.25), y = groundY(E, a.x, a.z);
  if (now) { N.follow('yoni', null); const g = N.get('yoni'); if (!g || D(g, b) > 0.8) N.spawn('yoni', { x: b.x, z: b.z, heading: G.f.h }); return; }
  let t = 0;
  N.follow('yoni', (id, dt) => {
    t += Number.isFinite(dt) ? dt : 1 / 60;
    const k = clamp(t / 1.7, 0, 1), w = clamp((t - 1.7) / 0.7, 0, 1);
    return { x: a.x + (b.x - a.x) * w, z: a.z + (b.z - a.z) * w, y: k < 1 ? y + UP * (1 - k) : groundY(E, a.x, a.z), heading: G ? G.f.h + (k < 1 ? Math.PI : Math.PI * (1 - w)) : 0, state: w > 0 && w < 1 ? 'walk' : 'stand', speed: 1.2 };
  });
}

// ---------- שתי האותיות האחרונות: יוסף על הסולם, A/D משפשפים את החלודה (r8-drives) ----------
// יוני ירד עייף; הסמרטוט זז עם המקשים, והחלודה יורדת רק מתחתיו. מי שלא נוגע — אחרי 12 שנ' הסמרטוט זז לבד
const RUB = { from: 0.62, sec: 3.4, auto: 12 };
const signwipe = {
  wantsInteract: () => true,
  spot: () => doorPoint(-0.9, DEEP + 1.55),
  enter(M, s, st, E) { garageFront(E); st.req = { foot: true }; st.phase = 'walk'; st.t = 0; if (!G) return; G.want = 1; G.lock.visible = false; ladder(E); setWipe(RUB.from); yoniDown(E, true); },
  tick(M, s, st, E, dt) {
    if (!G) return 'done';
    st.t += dt;
    if (st.phase === 'walk') { const p = signwipe.spot(), n = D(E.pos(), p) < 1.8; if (n !== st.near) { st.near = n; M.dirty = true; } return null; }
    const l = keyDown(E, 'left'), r = keyDown(E, 'right'), auto = st.t > RUB.auto, want = l === r ? (auto ? Math.sign(Math.sin(st.t * 5)) : 0) : r ? 1 : -1;
    if (st.phase === 'rub') {
      st.v = (st.v || 0) + (want * 2.7 - (st.v || 0)) * Math.min(1, dt * 9);
      const edge = 1.925 - 3.85 * G.wipe, lo = Math.max(-1.72, edge - 0.95), hi = Math.min(1.72, edge + 0.5), x0 = st.x; st.x = clamp(st.x + st.v * dt, lo, hi); if (st.x === lo || st.x === hi) st.v *= 0.2;
      const moved = Math.abs(st.x - x0); if (moved > 0) { st.rub = (st.rub || 0) + moved; setWipe(G.wipe + (moved / 2.7) * ((1 - RUB.from) / RUB.sec)); if (Math.floor(st.rub * 1.6) !== st.rk) { st.rk = Math.floor(st.rub * 1.6); E.play('whoosh'); } }
      if (G.wipe >= 0.995) { setWipe(1); st.phase = 'done'; st.t = 0; E.play('ding'); M.dirty = true; }
    }
    const g = st.rag; if (g) { g.position.set(st.x, Math.sin(st.x * 5) * 0.16 - (st.phase === 'done' ? Math.min(1.6, st.t * 2.2) : 0), 0.1); g.rotation.z = -(st.v || 0) * 0.05; }
    const f = G.f, y = groundY(E, f.x + f.nx * 1.2, f.z + f.nz * 1.2) + H + 0.68, u = st.phase === 'done' ? smooth(clamp(st.t / 1.4, 0, 1)) : 0, out = DEEP + 3.3 + u * 1.5, a = doorPoint(-0.5 + u * 0.5, out), b = doorPoint(-0.35 + u * 0.35, DEEP);
    player(E).cameraCut({ x: a.x, y: y - 0.35 - u * 0.4, z: a.z, lx: b.x, ly: y - 0.02, lz: b.z, fov: 46, duration: 9, then: 'hold' });
    return st.phase === 'done' && st.t > 2.1 ? 'done' : null;
  },
  interact(M, s, st, E) {
    if (st.phase !== 'walk' || !st.near || !G) return false;
    const p = signwipe.spot(), P = player(E); P.teleport(p.x, p.z, G.f.h + Math.PI); P.setControlEnabled(false); E.lockMark(true);
    st.phase = 'rub'; st.t = 0; st.x = 1.925 - 3.85 * G.wipe; st.v = 0; E.play('pickup');
    // הסמרטוט, היד והשרוול של יוסף
    const g = new THREE.Group(), add = (o, x, y, z, rz = 0) => { o.position.set(x, y, z); o.rotation.z = rz; g.add(o); };
    add(box(0.34, 0.26, 0.05, mat('#d9d4c6', { r: 0.95 })), 0, 0, 0, 0.12); add(box(0.24, 0.2, 0.06, mat('#c4bda9', { r: 0.95 })), 0.05, -0.05, 0.02, -0.3);
    add(box(0.13, 0.17, 0.08, mat('#e0ad88', { r: 0.7 })), 0.02, -0.06, 0.07, 0.1); add(cyl(0.07, 2.4, mat('#f3f3ef', { r: 0.85 })), 0.4, -1.28, 0.34, 0.3); g.children[3].rotation.x = -0.2; // השרוול — עד מחוץ לתמונה
    G.sg.add(g); st.rag = g; M.dirty = true; return true;
  },
  target: (M, s, st) => { const p = signwipe.spot(); return st.phase === 'walk' && !st.near && p ? { ...p, radius: 1.4, label: 'הסולם' } : null; },
  objective: (M, s, st) => (st.phase === 'walk' ? (st.near ? 'F — עלה בסולם ונקה את השלט' : 'לך אל הסולם שמתחת לשלט') : st.phase === 'rub' ? 'A/D — שפשף ימינה ושמאלה, עד שהחלודה יורדת' : 'טורבו!'),
  exit(M, s, st, E) { const P = player(E); if (st.phase !== 'walk') { P.cameraCut(null); P.setControlEnabled(true); E.lockMark(false); } if (st.rag) { const g = st.rag; g.removeFromParent(); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } setWipe(1); },
};

export const HANDLERS = { shutter, refuel, signwipe };
// אחרי משימה 2 המוסך נשאר פתוח, מואר, עם השלט הנקי: בכל משימה של פרקים 1–2 שעוברת לידו
function keepOpen(E) { const q = E.api('world').poi('garage_turbo'); if (!q || D(E.pos(), q) > 230) return; if (garageFront(E)) { G.want = 1; G.lock.visible = false; if (G.wipe < 1) setWipe(1); } }
// הגרר ממשימה 4 נשאר אצל יוסף — אבל לא מול פתח המוסך, שם קורות הסצנות: חונה בהמשך המדרכה
function parkAside(E) {
  const V = E.api('vehicles'), q = E.api('world').poi('garage_turbo'), mine = E.pos().vid;
  if (!q || !V.list) return;
  let n = 0;
  for (const v of V.list() || []) if (v && /tow/.test(v.type) && v.id !== mine && v.driver !== 'ai' && D(v, q) < 17) V.teleport(v.id, { x: 1392 - 12 * n++, z: 2179.4, heading: 1.6 });
}
export const HOOKS = {
  '*': { enter(M, s, st, E) { if (/^m(0[5-9]|10)$/.test(M.id) && !(M.index > 0)) parkAside(E); }, tick(M, s, st, E, dt) { if ((st.gft = (st.gft ?? 1) + dt) > 1 && /^m(0[3-9]|10)$/.test(M.id)) { st.gft = 0; keepOpen(E); } return null; } },
  'm05.s9': { enter(M, s, st, E) { if (garageFront(E)) { G.want = G.k = 1; setShut(1); G.lock.visible = false; setWipe(1); } } },
  // הפתח הישן מוכן כבר כשנוסעים אל המוסך (לא צץ מול העיניים)
  'm01.s8': { enter(M, s, st, E) { garageFront(E); } },
  // הטנדר נתקע 345 מ' מהמוסך, ו-frame() מפנה את החזית מעל 260: מגיעים — והפתח פתוח, ובתחילת m02 התריס צץ. כאן היא נבנית שוב כשמתקרבים
  'm01.s9': { tick(M, s, st, E, dt) { if ((st.gfT = (st.gfT || 0) + dt) > 0.7) { st.gfT = 0; const q = E.api('world').poi('garage_turbo'); if (q && D(E.pos(), q) < 235) garageFront(E); } return null; } },
  'm02.s1': { enter(M, s, st, E) { garageFront(E); if (G) { G.want = 0; } } },
  'm02.s3': { enter(M, s, st, E) { garageFront(E); if (G) { G.want = 1; G.lock.visible = false; } yoniIn(E); } },
  'm02.s4': {
    enter(M, s, st, E) { garageFront(E); if (G) { G.want = 1; G.lock.visible = false; } setWipe(0); yoniUp(E, true); st.wt = 0; },
    tick(M, s, st, E, dt) { st.wt += dt; setWipe(smooth(clamp((st.wt - 1.5) / 16, 0, 1)) * RUB.from); if (st.full || st.wt > 18) yoniDown(E); return null; },
  },
  'm02.s5': {
    enter(M, s, st, E) { garageFront(E); if (G) G.want = 1; st.w0 = 1; st.wt = 0; setWipe(1); ladder(E); yoniDown(E, true); }, // המצלמה על השלט — act.shot שבשורה m02.13
    tick(M, s, st, E, dt) {
      st.wt += dt; setWipe(st.w0 + (1 - st.w0) * clamp(st.wt / 1.6, 0, 1));
      return null;
    },
    // זאב נפרד כשיוסף כבר חופשי לזוז ולהיכנס לטנדר — לא עוד שמונה שניות של שליטה נעולה. ריבי מתקשרת אחריו (talk מחכה ל-E.busy)
    exit(M, s, st, E) { setWipe(1); yoniUp(E, false); if (s.bye) E.sayRaw(M.id, s.bye); },
  },
  // ריבי בטלפון: כבר אפשר לצאת לדרך — הקו במפה מוביל אל השוק, שם מתחילה משימה 3
  'm02.s6': { enter(M, s, st, E) { garageFront(E); setWipe(1); if (G) G.want = 1; st.mk = E.place('old_town_market', 'road'); },
    tick(M, s, st, E) { const N = npcOf(E), c = E.speaking(), on = !!(c && c.char === 'zeev'); if (N && N.get('zeev') && on !== !!st.zt) { st.zt = on; N.talk('zeev', on); if (N.wave) N.wave('zeev', on); } return null; }, target: (M, s, st) => (st.mk ? { x: st.mk.x, z: st.mk.z, radius: 15, label: 'השוק' } : null) },
};
