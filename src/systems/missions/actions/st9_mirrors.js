// m51 "המקום שהמים ישנים בו" (פרק 9, מכונה 134): מבצר הצוק עם שחר, ושלוש מראות נחושת.
//   m51_climb — עולים בשביל הנחש לפני הזריחה; אליקים ויוני רצים קדימה.
//   m51_light — ד"ר אלקנה ליד הפתח של הבור. מראה ראשונה למעלה תופסת את השמש ושולחת אותה במורד המדרגות, השנייה למטה, והשלישית
//               שולחת את הקרן אל המים. המים מחזירים אותה אל הקיר, ועליו השם והציור של המייסד.
// בלי כישלון: הקרן פוגעת בקיר — מכוונים עוד. במראה השלישית השמש זזה, והכיוון בורח לאט. מי שלא מצליח — המראה מתיישרת לבד לאט.
// הבור אפוי באור (city/fortress/build.js); החושך הוא מסך כהה סביב המצלמה, והקרניים מצוירות מעליו.
import * as THREE from 'three';
import { FORT, PATH, legH, CISTERN, fortW, fortHeading } from '../../../shared/fortress.js';
import { sketch } from '../../../shared/map9.js';
import { batch, board } from './ch6_deed.js';
import { tools, seen, pic, dist, smooth, lerp, glow, shaft, LOOKS } from './st9_kit.js';
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v); // זה של fx.js בלי ברירות מחדל

const Y = FORT.top, F = CISTERN.y, ST = CISTERN.stair, WY = F + 0.42, KIDS = ['yoni', 'elyakim'], ELK = 'fort_elkana';
const at = (a, b, y = Y) => { const p = fortW(a, b); return { x: p[0], y, z: p[1] }; };
const v3 = (a, b, y) => { const p = fortW(a, b); return new THREE.Vector3(p[0], y, p[1]); };
const LOOK = { name: 'ד"ר אלקנה', ...LOOKS.man, height: 1.74, age: 58, build: { width: 1.03, belly: 0.3, shoulders: 1 }, hair: { style: 'receding', color: '#b9b6b0' }, beard: { style: 'full', color: '#c4c1bb' }, glasses: { style: 'round', color: '#3a3226' }, outfit: { top: 'vest', shirt: '#e9dfc6', main: '#8a6f45', trousers: '#5b5140', trim: '#c9a64a', shoes: '#4a3320' }, accessories: ['kippah'] };

// ---------- מסלול ----------
function route(pts) { // [{x,y,z}] → מקום לפי מרחק, והמרחק הקרוב לנקודה
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); const len = S[S.length - 1];
  return { len,
    pos(s) { s = clamp(s, 0, len); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = pts[i - 1], b = pts[i], u = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), heading: Math.atan2(b.x - a.x, -(b.z - a.z)) }; },
    near(p, from, span = 40) { let best = from, bd = 1e9; for (let s = Math.max(0, from - 12); s <= Math.min(len, from + span); s += 1) { const q = this.pos(s), d = Math.hypot(q.x - p.x, (q.y - p.y) * 2.2, q.z - p.z); if (d < bd) { bd = d; best = s; } } return bd < 9 ? best : from; } };
}
const TOP = [[12, -26], [2, -12], [-22, -9], [-38, -9.6], [-46.2, -11]].map(([a, b]) => at(a, b));
const UPWAY = (() => { const o = []; PATH.legs.forEach((l, i) => { const s = Math.sign(l.a1 - l.a0); for (let j = 0; j <= 6; j++) { const a = l.a0 + ((l.a1 - l.a0) * j) / 6; o.push(at(a, l.b - 0.2, legH(i, a))); } if (i + 1 < PATH.legs.length) { o.push(at(l.a1 + s * 2.1, l.b - 0.2, l.h1)); o.push(at(l.a1 + s * 2.1, PATH.legs[i + 1].b, l.h1)); } }); return o.concat([at(13.6, -42)], TOP); })();
const step = (a) => Y - (a - ST.a0) * ((Y - F) / (ST.a1 - ST.a0));
const DOWN = [at(-46.2, -14.2), at(-44, ST.b - 0.3), at(-30, ST.b - 0.3, step(-30)), at(-14, ST.b - 0.3, F), at(-11, -15.6, F), at(-4, -16.2, F), at(1.4, -16.4, F), at(3, -18.2, F), at(3, -22.6, F)];
/** הולכים לאורך מסלול, לפני יוסף או אחריו: off — מטרים ממנו. נעצרים כשהוא נעצר, ובסוף עומדים ב-end */
function escort(k, R, L) {
  let me = 0; const W = L.map((q) => ({ ...q, s: 0, v: 0, h: 0 }));
  for (const w of W) { const p = R.pos(0); w.s = clamp(w.off, 0, R.len); w.h = p.heading; k.npc(w.id, { ...p, h: p.heading }, { keep: true, look: w.look }); if (k.N) k.N.follow(w.id, () => { const q = R.pos(w.s), done = w.end && w.s >= R.len - 0.3, x = done ? w.end : q; return { x: x.x, y: x.y, z: x.z, heading: done ? w.end.h : w.v > 0.2 ? q.heading : w.h, state: w.v > 0.2 ? 'walk' : 'stand', speed: w.v }; }); }
  return {
    set(s) { me = s; for (const w of W) w.s = clamp(s + w.off, 0, R.len); }, me: () => me,
    tick(dt, p) { me = R.near(p, me); for (const w of W) { const want = clamp(me + w.off, 0, R.len), d = want - w.s, v = Math.abs(d) < 0.7 && w.v < 0.2 ? 0 : clamp(d * 1.3, -2.5, d > 14 ? 9 : 5.6); w.v = Math.abs(v) < 0.25 ? 0 : Math.max(0, v); w.s = clamp(w.s + w.v * dt, 0, R.len); if (d > 45) w.s = want; if (w.v < 0.2) w.h = Math.atan2(p.x - R.pos(w.s).x, -(p.z - R.pos(w.s).z)); } },
    stop() { if (k.N) for (const w of W) k.N.follow(w.id, null); },
  };
}
const tod = (E, h) => { const q = E.tod(); if (q < h - 0.04 || q > h + 0.7) /* השעון לא חוזר אחורה מול העיניים */ { try { E.api('core').setTime(h); } catch { /* */ } } };

// ================= העלייה =================
// אחרי טעינה המשחק מעמיד את יוסף בחניה שלמטה: מחזירים אותו למקום שבו הפסיק
function back(k, T, q, h) { const p = k.E.pos(); if (Math.hypot(p.x - q.x, p.z - q.z) < 45) return; T.fade(true, 1); if (p.vid) k.P.exit(true); k.P.teleport(q.x, q.z, h || 0, q.y); k.after(0.5, () => T.fade(false, 500)); }

function climbStage(k) {
  const { E, st } = k, R = route(UPWAY), foot = UPWAY[0], end = at(-46.2, -11); let G = null, best = 0, mode = 'go', t = 0; const afar = () => best < 5 && dist(E.pos(), foot) > 45;
  return {
    reopen: true,
    enter() {
      best = st.stgData ? clamp(+st.stgData.s || 0, 0, R.len - 6) : 0; k.npc(ELK, { ...at(-47.6, -11.6), h: fortHeading(1, 0.2) }, { keep: true, look: LOOK });
      G = escort(k, R, [{ id: 'yoni', off: 8 }, { id: 'elyakim', off: 5.5 }]); G.set(best); tod(E, 5.2 + 0.75 * best / R.len);
    },
    tick(dt) {
      if (!t && best > 5) back(k, tools(k), R.pos(best), R.pos(best).heading); t += dt; const p = E.pos(), y = p.y ?? 0; st.req = p.vid && dist(p, foot) < 26 ? { foot: true } : null; const far = afar(); if (far !== k._far) { k._far = far; k.dirty(); } if (p.vid || far) return 'hold';
      G.tick(dt, p); const m = G.me(); if (m > best) best = m; if (mode === 'go' && best > 12) { mode = 'up'; k.dirty(); } if ((k._t = (k._t || 0) + dt) > 3) { k._t = 0; tod(E, 5.2 + 0.75 * best / R.len); } const ph = 'up' + Math.floor(best / 90); if (st.phase !== ph) st.phase = ph;
      return dist(p, end) < 6 && Math.abs(y - Y) < 2.5 ? 'done' : 'hold';
    },
    target() { const p = E.pos(); if (p.vid || afar()) return { x: foot.x, z: foot.z, radius: 10, label: 'שביל הנחש' }; const q = R.pos(Math.max(G ? G.me() : 0, 0) + 24); return best > R.len - 70 ? { x: end.x, z: end.z, radius: 4, label: 'ד"ר אלקנה' } : { x: q.x, z: q.z, radius: 5, label: 'למעלה' }; },
    objective: () => (E.pos().vid || afar() ? 'סע אל שביל הנחש, למרגלות המבצר' : 'עלה בשביל לפני שהשמש עולה'),
    save: () => ({ s: Math.round(best) }), exit() { st.req = undefined; if (G) G.stop(); }, debug: () => ({ mode: afar() ? 'go' : 'climb', s: G && G.me(), len: R.len, next: R.pos((G ? G.me() : 0) + 4), end }),
  };
}

// ================= המראות =================
// ההיסט ההתחלתי, מאיפה מסתכלים, ואיפה עומדים. to — לאן הקרן צריכה להגיע
const M = [
  { p: v3(-44.95, -12.95, Y + 1.85), stand: at(-46.0, -13.9), yaw: 0.34, pit: 0.2, cam: v3(-47.6, -14.3, Y + 3.0), look: v3(-37, -13.5, Y - 1.4), fov: 56 },
  { p: v3(-11.6, -13.4, F + 1.3), stand: at(-12.6, -14.7, F), yaw: -0.42, pit: 0.12, cam: v3(-14.6, -14.6, F + 2.5), look: v3(-4, -19, F + 1.1), fov: 60 },
  { p: v3(3.1, -25, F + 2.0), stand: at(2.9, -23.3, F), yaw: 0.36, pit: -0.13, cam: v3(3.2, -23.2, F + 3.1), look: v3(-12, -25.4, F + 0.7), fov: 62 },
];
const HIT = v3(-14, -25, WY), WALL = v3(-29.25, -25, F + 1.9); M[0].to = M[1].p; M[1].to = M[2].p; M[2].to = HIT;
const SUN = v3(-44.95, -12.95, Y + 1.85).add(new THREE.Vector3(60, 9, 14)); // השחר, ממזרח
const TOL = 0.05;

function lightStage(k) {
  const { E, s, st } = k, T = tools(k), c = {}, G = new THREE.Group(), R = route(DOWN), rays = []; let n = 0, mode = 'talk', t = 0, yaw = 0, pit = 0, idle = 0, drift = 0, esc = null, P = null, veil = null, dark = 0, wall = null, pool = null, bounce = null, spark = null, halo = null, lit = 0, booted = false;
  const go = (m) => { mode = m; t = 0; st.phase = m + n; k.dirty(); };

  function build() {
    k.add(G); const cu = new THREE.MeshStandardMaterial({ color: 0xc9743a, roughness: 0.22, metalness: 0.85, emissive: 0x5a2408, emissiveIntensity: 0.5 }), disc = new THREE.CylinderGeometry(0.52, 0.52, 0.035, 28), B = batch(); disc.rotateX(Math.PI / 2);
    k.onDispose(() => { cu.dispose(); disc.dispose(); });
    M.forEach((m, i) => {
      const g = new THREE.Group(), d = new THREE.Mesh(disc, cu); g.add(d); g.position.copy(m.p); G.add(g); const y0 = i ? F : Y, h = m.p.y - y0; for (const [dx, dz] of [[0.42, 0.24], [-0.42, 0.24], [0, -0.48]]) B.pipe('#5a3f22', [m.p.x + dx, y0, m.p.z + dz], [m.p.x, y0 + h - 0.1, m.p.z], 0.028); B.cyl('#8a5a2c', 0.12, 0.14, 0.12, m.p.x, y0 + h - 0.12, m.p.z);
      const ray = shaft(0xffdf9c, 0), hot = glow(0xffe9b8, 1.7, 0), end = glow(0xffd890, 1.5, 0); hot.position.copy(m.p); for (const o of [ray, hot, end]) { o.renderOrder = 12; o.frustumCulled = false; G.add(o); k.onDispose(() => { for (const q of o.userData.own) q.dispose(); }); } rays.push({ g, ray, hot, end });
    });
    const legs = B.mesh({ r: 0.9 }); G.add(legs); k.onDispose(() => { for (const q of legs.userData.own) q.dispose(); });
    const add = (o, f) => { o.renderOrder = f || 12; o.frustumCulled = false; G.add(o); k.onDispose(() => { for (const q of o.userData.own || []) q.dispose(); }); return o; };
    c.sun = add(shaft(0xffd9a0, 0)); c.sun.userData.set(SUN, M[0].p, 0.5); bounce = add(shaft(0xcfeaff, 0)); bounce.userData.set(HIT, WALL, 1.5); spark = add(glow(0xe8f6ff, 4.2, 0)); spark.position.copy(HIT); halo = add(glow(0xfff0c8, 5.2, 0), 1); halo.position.copy(v3(-29.0, -25, F + 2.3));
    // האור שהמים מפזרים, והקיר עם השם
    pool = [[-24, 7], [-14, 11], [-4, 7]].map(([a, w]) => { const g = add(glow(0x4fb6e8, w * 1.9, 0)); g.position.copy(v3(a, -25, WY + 0.6)); g.scale.y *= 0.42; return g; });
    wall = board(3.1, 1.95, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * 0.3}px "Frank Ruhl Libre", "David Libre", serif`; g.fillStyle = 'rgba(255,240,205,.5)'; g.fillText('אליקים', w / 2 + 3, h * 0.2 + 3); g.fillStyle = '#4a2f18'; g.fillText('אליקים', w / 2, h * 0.2);
      sketch(g, 'm52', w / 2 - h * 0.31, h * 0.38, h * 0.6, { ink: '#4a2f18' });
    }, 512); wall.position.copy(v3(-29.2, -25, F + 2.35)); { const h = fortHeading(1, 0); wall.rotation.y = Math.PI - h; } wall.material.transparent = true; wall.material.opacity = 0.16; wall.renderOrder = 2; add(wall, 2);
    veil = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), new THREE.MeshBasicMaterial({ color: 0x03060b, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false })); veil.userData.own = [veil.geometry, veil.material]; add(veil, 10); veil.visible = false;
    k.onFrame(() => { const cam = E.api('render').camera(); if (!cam || !veil) return; veil.position.copy(cam.position); const deep = clamp((Y - 3 - cam.position.y) / 7), o = 0.38 * deep * (1 - lit) * dark; veil.material.opacity = o; veil.visible = o > 0.01; });
  }
  // הכיוון של הקרן ממראה i, עם היסט
  const D = new THREE.Vector3(), Q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();
  function dir(i, y, p) { D.copy(M[i].to).sub(M[i].p); const len = D.length(); D.multiplyScalar(1 / len); S.crossVectors(D, UP).normalize(); D.applyAxisAngle(UP, -y).applyAxisAngle(S, p); return len; }
  const hitNow = () => Math.abs(yaw + c.dy) < TOL * c.ease && Math.abs(pit + c.dp) < TOL * c.ease;
  function put(i, y, p, op) { const len = dir(i, y, p), r = rays[i]; Q.copy(M[i].p).addScaledVector(D, len); if (Q.y < (i ? F : Y - 22) + 0.1) { const u = (M[i].p.y - F - 0.1) / Math.max(1e-3, M[i].p.y - Q.y); Q.lerpVectors(M[i].p, Q, clamp(u)); } r.ray.userData.set(M[i].p, Q, 0.3); r.ray.material.opacity = op; r.end.position.copy(Q); r.end.material.opacity = op * 1.4; r.hot.material.opacity = Math.min(1, op * 1.6);
    const inn = (i ? M[i - 1].p : SUN), nrm = D.clone().add(S.copy(inn).sub(M[i].p).normalize()).normalize(); r.g.lookAt(M[i].p.clone().add(nrm)); }
  function show() { c.sun.material.opacity = 0.13; for (let i = 0; i < n; i++) put(i, 0, 0, 0.32); for (let i = n; i < 3; i++) { if (i === n && mode === 'aim') continue; const r = rays[i]; r.ray.material.opacity = r.end.material.opacity = 0; r.hot.material.opacity = i === n ? 0.55 + 0.3 * Math.sin(k.t * 4) : 0; dir(i, M[i].yaw, M[i].pit); r.g.lookAt(M[i].p.clone().add(D)); } }

  function boot() {
    booted = true; build(); P = pic(k, 'm51'); tod(E, 6); const d = st.stgData; n = d ? clamp(d.n | 0, 0, 3) : 0; dark = 1;
    esc = escort(k, R, [{ id: 'yoni', off: 5, end: { ...at(1.0, -18.1, F), h: fortHeading(0.3, -1) } }, { id: 'elyakim', off: 3.6, end: { ...at(-0.4, -17.4, F), h: fortHeading(0.6, -1) } }, { id: ELK, off: -3, look: LOOK }]);
    if (n >= 3) { lit = 1; go('lit'); esc.set(R.len); return; }
    if (d) { T.mark('mirrors'); back(k, T, M[Math.max(0, n - 1)].stand, fortHeading(1, 0)); esc.set(n ? R.near(E.pos(), n === 1 ? 6 : 40, 60) : 0); go('walk'); return; }
    esc.set(0); T.stand({ ...at(-46.6, -12.6), h: fortHeading(-1, 0.3) }); k.N.follow('yoni', null); k.npc('yoni', { ...at(-45.6, -11.2), h: fortHeading(-0.7, 0.2) }, { keep: true }); k.N.follow('elyakim', null); k.npc('elyakim', { ...at(-46.6, -10.8), h: fortHeading(-0.6, -0.4) }, { keep: true }); k.N.follow(ELK, null); k.npc(ELK, { ...at(-48.3, -11.7), h: fortHeading(1, 0) }, { keep: true, look: LOOK });
    const a = at(-42.6, -7.4), b = at(-47, -11.8); k.dialogue(s.lines, { alias: { elkana: ELK }, wide: { x: a.x, y: Y + 2.4, z: a.z, lx: b.x, ly: Y + 1.2, lz: b.z, fov: 50 }, then: () => { esc.stop(); esc = escort(k, R, [{ id: 'yoni', off: 5, end: { ...at(1.0, -18.1, F), h: fortHeading(0.3, -1) } }, { id: 'elyakim', off: 3.6, end: { ...at(-0.4, -17.4, F), h: fortHeading(0.6, -1) } }, { id: ELK, off: -3, look: LOOK }]); T.say('mirrors'); go('walk'); } });
  }
  function grab() { yaw = M[n].yaw; pit = M[n].pit; c.dy = c.dp = 0; c.ease = 1; idle = drift = 0; k.lock(true); go('aim'); if (n === 2) k.after(3, () => T.say('hurry')); }
  function lockIt() { k.sound('ding'); T.hint([], null); T.topLine(null); n++; idle = 0; const m = M[n - 1]; st.phase = 'n' + n;
    if (n < 3) { mode = 'jump'; t = 0; k.dirty(); T.hold({ x: m.cam.x, y: m.cam.y + 0.5, z: m.cam.z, lx: m.to.x, ly: m.to.y, lz: m.to.z, fov: 50 }); if (n === 1) T.say('first'); k.after(2.6, () => { k.lock(false); k.cam(null); go('walk'); }); } else go('lit'); }
  function reveal() { // הקרן קופצת מהמים אל הקיר, וכולם באים לראות
    T.blink(() => {
      esc.stop(); for (const [id, a, b] of [['elyakim', -28.75, -23.1], ['yoni', -28.6, -21.6], [ELK, -28.4, -28.6]]) { k.N.follow(id, null); k.npc(id, { ...at(a, b, F), h: fortHeading(-0.7, -25 - b) }, { keep: true, look: id === ELK ? LOOK : undefined }); }
      const y = at(-28.7, -20.2); E.pos().vid || k.P.teleport(y.x, y.z, fortHeading(-0.3, -1), F); P.color(); mode = 'show'; t = 0; const a = v3(-20.5, -23.2, F + 2.5), b = v3(-29.6, -25, F + 2.1), w = { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: 40 }, n1 = v3(-23.4, -25, F + 2.1), nr = { x: n1.x, y: n1.y, z: n1.z, lx: b.x, ly: b.y + 0.2, lz: b.z, fov: 40 };
      const g = (key) => (s.talk[key] || {}).lines || []; k.dialogue(g('reveal'), { alias: { elkana: ELK }, wide: w, shots: { 'm51.11': 'wide', 'm51.12': nr, 'm51.13': 'wide', 'm51.14': nr }, holdCam: true, then: () => k.dialogue(g('end'), { alias: { elkana: ELK }, wide: w, shots: { 'm51.15': nr }, then: () => T.blink(() => { deskAgain(); mode = 'done'; }) }) });
    });
  }
  return {
    reopen: true,
    tick(dt) {
      if (!booted) boot(); t += dt; const p = E.pos(); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); tod(E, 6 + Math.min(0.35, k.t * 0.0012)); }
      if (mode === 'done') return 'done'; if (mode === 'walk' || mode === 'jump') esc.tick(dt, p); show();
      if (mode === 'aim') {
        const m = M[n], ax = T.axis('x'), ay = T.axis('y'); idle = ax || ay ? Math.min(idle, 18) : idle + dt; c.ease = 1 + clamp((t - 20) / 30) * 0.8; if (n === 2) { drift += dt; c.dy = 0.15 * Math.sin(drift * 0.55) * (1 - clamp((t - 30) / 30) * 0.7); c.dp = 0.03 * Math.sin(drift * 0.8 + 1); }
        yaw = clamp(yaw + ax * 0.32 * dt, -0.75, 0.75); pit = clamp(pit + ay * 0.2 * dt, -0.36, 0.36); if (idle > 20) { const e = dt * 0.5; yaw = lerp(yaw, -c.dy, e); pit = lerp(pit, -c.dp, e); }
        const ok = hitNow(); put(n, yaw + c.dy, pit + c.dp, ok ? 0.42 : 0.28); if (ok) rays[n].end.material.opacity = 1; const nx = rays[n + 1]; if (nx) nx.hot.material.opacity = ok ? 1 : 0.15;
        T.hold({ x: m.cam.x, y: m.cam.y, z: m.cam.z, lx: m.look.x, ly: m.look.y, lz: m.look.z, fov: m.fov }); T.topLine(ok ? (n === 2 ? 'הקרן במים · F נועל' : 'הקרן על המראה הבאה · F נועל') : `חצים: סובב את המראה ${n === 2 ? 'אל המים' : 'אל המראה הבאה'} · ${n + 1} מתוך 3`); if (idle > 34 && ok) lockIt();
      }
      if (mode === 'lit') {
        lit = smooth(clamp(t / 2.6)); if (!c.lit) { c.lit = true; k.lock(true); T.topLine(null); T.say('lit'); } const e = 0.85 + 0.15 * Math.sin(k.t * 2.3); T.hold((() => { const a = v3(3.0, -20.6, F + 4.2), b = v3(-20, -25.4, F + 1.4); return { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: 58 }; })()); glowAll(e);
        if (t > 4.6 && !k.busy()) { go('turn'); reveal(); }
      } else if (lit) glowAll(0.85 + 0.15 * Math.sin(k.t * 2.3));
      return 'hold';
    },
    interact() { if (mode === 'aim') { if (hitNow()) lockIt(); else { k.sound('tick'); if (!k.busy()) T.say('miss', null, 14); } return true; } if (mode !== 'walk' || n > 2) return false; const p = E.pos(), q = M[n].stand; if (dist(p, q) > 2.3 || Math.abs((p.y ?? q.y) - q.y) > 1.8) return false; grab(); return true; },
    target: () => (mode === 'walk' ? { x: M[n].stand.x, z: M[n].stand.z, radius: 1.9, label: ['המראה הראשונה', 'המראה השנייה, למטה', 'המראה השלישית, מעבר לבריכה'][n] } : null),
    objective() { if (mode === 'walk') { const p = E.pos(), q = M[n].stand; return dist(p, q) < 2.3 && Math.abs((p.y ?? q.y) - q.y) < 1.8 ? 'F — סובב את המראה' : ['גש אל המראה שליד הפתח', 'רד אחרי הקרן אל המראה השנייה', 'לך אל המראה השלישית, מעבר לבריכה'][n]; } return mode === 'aim' ? (n === 2 ? 'כוון את הקרן אל המים' : 'כוון את הקרן אל המראה הבאה') : mode === 'talk' ? 'הקשב לד"ר אלקנה' : mode === 'jump' ? 'הקרן קפצה אל המראה הבאה' : 'הבור מואר'; },
    save: () => (mode === 'talk' ? null : { n }),
    exit() { T.hint([], null); T.topLine(null); if (esc) esc.stop(); if (k.N) for (const id of [...KIDS, ELK]) k.N.follow(id, null); const g = k.get(ELK); if (mode === 'done' || (g && dist(g, E.pos()) > 25)) deskAgain(); },
    debug: () => ({ mode, n, yaw: +(yaw + (c.dy || 0)).toFixed(3), pit: +(pit + (c.dp || 0)).toFixed(3), on: mode === 'aim' && hitNow(), stand: n < 3 ? M[n].stand : null, lit, way: DOWN, s: esc && esc.me() }),
  };
  function deskAgain() { k.npc(ELK, { ...at(26.4, 22.6), h: fortHeading(1, -0.9) }, { keep: true, look: LOOK }); } // חוזר אל שולחן החפירה (city/fortress/near.js)
  function glowAll(e) { if (!bounce) return; bounce.material.opacity = 0.13 * lit * e; halo.material.opacity = 0.5 * lit * e; spark.material.opacity = lit * e; pool.forEach((g, i) => { g.material.opacity = 0.4 * lit * (0.8 + 0.2 * Math.sin(k.t * 1.7 + i * 2)); }); wall.material.opacity = 0.16 + 0.84 * lit; }
}
export const STAGES = { m51_climb: seen(climbStage), m51_light: seen(lightStage) };
