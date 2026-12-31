// אולם התצוגה של טורבו סיטי 3D — כל הדגמים מקרוב, לאישור הבעלים: סיבוב בעכבר, זום, שעה (יום / שקיעה / לילה),
// צבע, רמת פירוט (LOD), פנסים, בלמים, איתות, צפירה, דלת, ניטרו.
// פרמטרים (גם לצילום אוטומטי — tests/vehicles/look/shots.mjs):
//   ?q=low|medium|high (איכות, ברירת מחדל high) · ‎&m=<דגם> · ‎&t=<שעה 0–24> · ‎&c=<צבע ‎#rrggbb> · ‎&lod=0|1|2 · ‎&v=<זווית 0–6> · ‎&ui=0 (בלי ממשק) · ‎&lamp=1 (פנס רחוב בלילה)
// window.__showroom — set({m,t,c,lod,v,lights,brake,door,…}) → Promise (אחרי ציור), state(), tris().
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import '../ui/theme.css';
import './showroom.css';
import { mkInfo, BOATS, PALETTE, TYPES, CATS, CAT_NAMES, catOf } from '../systems/vehicles/specs.js';
import { createStage } from './stage.js';
import { createCar } from './car.js';
import { setVehicleQuality } from '../systems/vehicles/materials.js';
import { lookOf } from '../systems/vehicles/geo.js';
import { createCockpit, cabinEye } from '../systems/vehicles/cockpit.js';

const Q = new URLSearchParams(location.search);
const host = document.getElementById('sr-view');
const QL = ['low', 'medium', 'high'].includes(Q.get('q')) ? Q.get('q') : 'high';
setVehicleQuality(QL);
const stage = createStage(host, QL);
const { camera, scene } = stage;
const controls = new OrbitControls(camera, stage.renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 1.2;
controls.maxDistance = 220;

const TIMES = [['יום', 12], ['שקיעה', 18.35], ['לילה', 22]];
const LODS = [['מלא', 0, 'הרכב של השחקן'], ['קרוב', 1, 'תנועה עד ~40 מ׳'], ['פשוט', 2, 'תנועה עד ~150 מ׳']];
// זוויות: [אזימוט מהחרטום במעלות (חיובי — צד שמאל של הרכב), גובה במעלות, מרחק ביחס לאורך, יעד: חלק מהגובה]
const VIEWS = [
  ['¾ קדמי', 38, 9, 1.08], ['¾ אחורי', 145, 10, 1.08], ['צד', 90, 3, 1.1], ['חזית', 0, 6, 1.45],
  ['אחור', 180, 7, 1.45], ['מלמעלה', 55, 42, 1.12], ['גלגל ופנס', 28, 6, 0.62],
];

const S = {
  m: Q.get('m') || 'sedan', t: Q.has('t') ? +Q.get('t') : 12, c: Q.get('c') || null, lod: +(Q.get('lod') || 0), v: Q.has('v') ? +Q.get('v') : 0,
  lights: null, brake: false, hazard: false, siren: true, nitro: false, door: 0, auto: Q.get('auto') === '1', lamp: Q.get('lamp') === '1', wear: 0,
  ui: Q.get('ui') !== '0', water: Q.get('water') === '1', custom: null, // custom — צבע פס ושדרוגים של סירה (set({custom}))
};
// משטח ים (‎?water=1) — לראות סירה בקו המים שלה
const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1d5a78', roughness: 0.25, metalness: 0 }));
water.visible = false;
scene.add(water);
if (!mkInfo(S.m)) S.m = 'sedan';
let car = null;
let pov = null; // מבט מכיסא הנהג (aimPov)
const cockpit = createCockpit();
const gallery = [];

function defaultColor(type) {
  const info = mkInfo(type);
  return (info.colors && info.colors[0]) || PALETTE.pearl;
}

function rebuild() {
  cockpit.off();
  if (car) { scene.remove(car.grp); car.dispose(); car = null; }
  if (!S.c) S.c = defaultColor(S.m);
  car = createCar(S.m, S.c, S.lod, stage.env(), S.custom);
  water.visible = S.water && car.info.kind === 'boat';
  if (water.visible) water.position.y = car.info.b.draft;
  car.setDoor(S.door);
  scene.add(car.grp);
  ui.sync();
}

function aimView(i, instant = true) {
  const info = car ? car.info : mkInfo(S.m);
  const [, az, el, k] = VIEWS[Math.max(0, Math.min(VIEWS.length - 1, i))];
  const L = info.len, H = info.h;
  const fov = (camera.fov * Math.PI) / 180;
  // מרחק שמכניס את הרכב לתמונה: הרוחב הנראה מהזווית (אורך × sin + רוחב × cos) מול שדה הראייה האופקי, והגובה מול האנכי
  const ar = (az * Math.PI) / 180;
  const span = L * Math.abs(Math.sin(ar)) + info.w * Math.abs(Math.cos(ar));
  const th = Math.tan(fov / 2);
  // + חצי העומק לאורך קו המבט (החלק הקרוב של הרכב קרוב יותר למצלמה מהמרכז)
  const depth = (L / 2) * Math.abs(Math.cos(ar)) + (info.w / 2) * Math.abs(Math.sin(ar));
  let dist = Math.max(span / 2 / (th * camera.aspect), (H * 1.3) / 2 / th) * k + depth;
  const tgt = new THREE.Vector3(0, H * 0.42, 0);
  if (i === 6 && car && car.info.zF != null) {
    // תקריב: הגלגל הקדמי השמאלי והפנס
    tgt.set(-info.w * 0.3, info.r * 1.1, info.zF - 0.2);
    dist = Math.max(2.2, L * 0.62);
  }
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  // החרטום ל-‎-Z; אזימוט חיובי — לצד השמאלי (‎-X)
  const pos = new THREE.Vector3(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(dist).add(tgt);
  camera.position.copy(pos);
  controls.target.copy(tgt);
  controls.update();
  void instant;
}

function lightState() {
  const night = stage.state.night;
  const eI = 0.12 + 0.95 * stage.state.day;
  return { lights: S.lights == null ? night || stage.state.tod > 18.6 || stage.state.tod < 6.4 : S.lights, brake: S.brake, hazard: S.hazard, siren: S.siren, nitro: S.nitro, night, eI, wear: S.wear };
}

// ---------- הממשק ----------
const ui = (() => {
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const panel = el('aside', 'sr-panel');
  const title = el('div', 'sr-title');
  title.innerHTML = 'טורבו <b>סיטי</b> · אולם התצוגה';
  panel.appendChild(title);
  const info = el('div', 'sr-info');
  panel.appendChild(info);
  const sec = (name) => { const s = el('section', 'sr-sec'); s.appendChild(el('h3', null, name)); const b = el('div', 'sr-row'); s.appendChild(b); panel.appendChild(s); return b; };
  const btn = (row, label, on, title2) => { const b = el('button', 'sr-btn', label); if (title2) b.title = title2; b.onclick = on; row.appendChild(b); return b; };

  const models = [];
  // r3-car-types: כל הדגמים לפי קבוצות (עירוניות, משפחתיות, שטח, …, שירות), ואחריהן הסירות
  const groups = CATS.map((c) => [CAT_NAMES[c], TYPES.filter((t) => catOf(t) === c)]).filter((g) => g[1].length);
  for (const [name, list] of [...groups, ['סירות', BOATS]]) {
    const r = sec(name);
    for (const t of list) { const b = btn(r, mkInfo(t).name, () => { S.m = t; S.c = null; rebuild(); aimView(S.v); }); b.dataset.k = t; models.push(b); }
  }
  const rt = sec('שעה');
  const times = TIMES.map(([n, t]) => { const b = btn(rt, n, () => { S.t = t; stage.setTime(t); sync(); }); b.dataset.t = t; return b; });
  const sl = el('input', 'sr-slider');
  sl.type = 'range'; sl.min = 0; sl.max = 24; sl.step = 0.05;
  sl.oninput = () => { S.t = +sl.value; stage.setTime(S.t); sync(); };
  rt.appendChild(sl);
  const clock = el('span', 'sr-clock');
  rt.appendChild(clock);

  const rc = sec('צבע');
  const swRow = el('div', 'sr-swatches');
  rc.appendChild(swRow);

  const rl = sec('רמת פירוט');
  const lods = LODS.map(([n, k, t]) => { const b = btn(rl, n, () => { S.lod = k; rebuild(); }, t); b.dataset.l = k; return b; });
  const tri = el('span', 'sr-tri');
  rl.appendChild(tri);

  const rv = sec('זווית');
  VIEWS.forEach(([n], i) => btn(rv, n, () => { S.v = i; aimView(i); }));
  const rauto = btn(rv, 'סיבוב', () => { S.auto = !S.auto; sync(); });

  const ra = sec('אורות ומצבים');
  const tog = (label, key) => { const b = btn(ra, label, () => { S[key] = !S[key]; sync(); }); b.dataset.key = key; return b; };
  const bLights = btn(ra, 'פנסים', () => { S.lights = !(lightState().lights); sync(); });
  const togs = [tog('בלימה', 'brake'), tog('מהבהבים', 'hazard'), tog('צפירה', 'siren'), tog('ניטרו', 'nitro'), tog('פנס רחוב', 'lamp')];
  const bDoor = btn(ra, 'דלת', () => { S.door = S.door ? 0 : 1; car && car.setDoor(S.door); sync(); });
  const bWear = btn(ra, 'נזק', () => { S.wear = S.wear ? 0 : 0.8; sync(); });

  const help = el('div', 'sr-help', 'גרירה — סיבוב · גלגלת — זום · ימני — הזזה');
  panel.appendChild(help);
  if (S.ui) document.body.appendChild(panel);

  function sync() {
    for (const b of models) b.classList.toggle('on', b.dataset.k === S.m);
    for (const b of times) b.classList.toggle('on', Math.abs(+b.dataset.t - S.t) < 0.01);
    for (const b of lods) b.classList.toggle('on', +b.dataset.l === S.lod);
    sl.value = S.t;
    const h = Math.floor(S.t), mi = Math.round((S.t - h) * 60);
    clock.textContent = `${String(h).padStart(2, '0')}:${String(mi % 60).padStart(2, '0')}`;
    rauto.classList.toggle('on', S.auto);
    for (const b of togs) b.classList.toggle('on', !!S[b.dataset.key]);
    bLights.classList.toggle('on', lightState().lights);
    bDoor.classList.toggle('on', !!S.door);
    bWear.classList.toggle('on', !!S.wear);
    stage.setLamp(S.lamp);
    // צבעים: של הדגם ואחר כך הפלטה
    const inf = mkInfo(S.m);
    const cols = [...new Set([...(inf.colors || []), ...Object.values(PALETTE)])];
    swRow.textContent = '';
    for (const c of cols) {
      const s = el('button', 'sr-sw');
      s.style.background = c;
      s.title = c;
      s.classList.toggle('on', S.c && S.c.toLowerCase() === c.toLowerCase());
      s.onclick = () => { S.c = c; car && car.setColor(c); sync(); };
      swRow.appendChild(s);
    }
    if (car) {
      info.textContent = `${inf.name} · ${inf.len.toFixed(2)}×${inf.w.toFixed(2)}×${inf.h.toFixed(2)} מ׳`;
      tri.textContent = `${car.tris().toLocaleString('he-IL')} משולשים`;
    }
  }
  return { sync };
})();

// ---------- הלולאה ----------
function resize() { stage.resize(window.innerWidth, window.innerHeight); }
window.addEventListener('resize', resize);
resize();
stage.setTime(S.t);
rebuild();
aimView(S.v);

// מבט מכיסא הנהג (set({pov}) — tests/vehicles/look/seat.mjs): אותה עין כמו cabinEye() ב-vehicles/index.js, ואותם FOV/near של המשחק.
// "יוסף" ריק (yosef-root) ליד המושב — כמו במשחק: look.js מסתיר את צללית הנהג
const yosefStub = new THREE.Object3D();
yosefStub.name = 'yosef-root';
yosefStub.position.set(0, -999, 0);
scene.add(yosefStub);
function aimPov(p) {
  const was = pov;
  cockpit.off();
  pov = p || null;
  if (!pov) {
    if (was) { yosefStub.position.set(0, -999, 0); camera.fov = 38; camera.near = 0.1; camera.updateProjectionMatrix(); }
    return;
  }
  const info = car.info, s = (lookOf(S.m) || {}).seat || [0, 0.5, 0];
  const big = info.kind !== 'car' || info.h > 2.2;
  yosefStub.position.set(s[0], s[1], s[2]);
  const e = cabinEye(info, { x: s[0], y: Math.min(s[1] + (big ? 1.2 : 1.05), info.h - 0.12), z: s[2] + 0.1 }, S.lod ? null : car.detail.geometry);
  camera.position.set(e.x + (p.dx || 0), e.y + (p.dy || 0), e.z + (p.back || 0));
  camera.rotation.set(p.pitch != null ? p.pitch : -0.05, p.yaw || 0, 0, 'YXZ');
  camera.fov = p.fov || 72; camera.near = p.near || 0.12;
  camera.updateProjectionMatrix();
}

const clock = new THREE.Clock();
let t = 0;
function tick() {
  const dt = Math.min(0.1, clock.getDelta());
  t += dt;
  if (S.auto) { const a = dt * 0.25, p = camera.position.clone().sub(controls.target); p.applyAxisAngle(new THREE.Vector3(0, 1, 0), a); camera.position.copy(controls.target).add(p); }
  if (!pov) controls.update();
  if (car) car.update(t, lightState());
  if (pov && car && !S.lod) cockpit.frame(car, { steer: pov.steer || 0, speed: (pov.kmh || 0) / 3.6, vmax: car.info.vmax, rpm: pov.rpm || 900, redline: 6600 });
  for (const g of gallery) g.update(t, lightState());
  stage.render(dt);
}
let raf = 0;
const loop = () => { tick(); raf = requestAnimationFrame(loop); };
if (Q.get('still') !== '1') loop();

// ---------- לבדיקות ולצילום ----------
const frames = (n) => new Promise((res) => { let k = 0; const f = () => { tick(); if (++k >= n) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
window.__showroom = {
  async set(o = {}) {
    let need = false;
    if (o.m && o.m !== S.m && mkInfo(o.m)) { S.m = o.m; S.c = o.c || null; need = true; }
    if (o.c && o.c !== S.c) { S.c = o.c; if (car && !need) car.setColor(o.c); }
    if ('custom' in o) { S.custom = o.custom; need = true; }
    if (o.lod != null && +o.lod !== S.lod) { S.lod = +o.lod; need = true; }
    for (const k of ['lights', 'brake', 'hazard', 'siren', 'nitro', 'lamp', 'wear']) if (k in o) S[k] = o[k];
    if (need) rebuild();
    if (o.door != null) { S.door = o.door; car.setDoor(o.door); }
    if (o.t != null) { S.t = +o.t; stage.setTime(S.t); }
    if ('pov' in o) aimPov(o.pov);
    if (o.v != null) { S.v = +o.v; aimView(S.v); }
    if (o.cam) { camera.position.set(o.cam[0], o.cam[1], o.cam[2]); controls.target.set(o.cam[3], o.cam[4], o.cam[5]); controls.update(); }
    ui.sync();
    await frames(o.frames || 3);
    return true;
  },
  // גלריה: כמה דגמים יחד על הרצפה (צילום "אולם עם 12 דגמים") — שורות של cols, הרכב הנוכחי מוסתר
  async grid(list, o = {}) {
    for (const g of gallery) { scene.remove(g.grp); g.dispose(); }
    gallery.length = 0;
    if (!list || !list.length) { if (car) car.grp.visible = true; await frames(2); return 0; }
    if (car) car.grp.visible = false;
    const cols = o.cols || 4, dx = o.dx || 6.2, dz = o.dz || 7.5;
    list.forEach((m, i) => {
      const inf = mkInfo(m);
      if (!inf) return;
      const c = createCar(m, (o.colors && o.colors[i]) || defaultColor(m), 0, stage.env());
      const r = Math.floor(i / cols), k = i % cols;
      c.grp.position.set((k - (cols - 1) / 2) * dx, 0, (r - (Math.ceil(list.length / cols) - 1) / 2) * dz);
      c.grp.rotation.y = o.yaw != null ? o.yaw : -0.6;
      scene.add(c.grp);
      gallery.push(c);
    });
    const rows = Math.ceil(list.length / cols);
    const W = cols * dx, D = rows * dz;
    camera.position.set(W * 0.04, Math.max(W, D) * 0.36, -D * 1.02 - 3);
    controls.target.set(0, 0.3, D * 0.08);
    controls.update();
    await frames(o.frames || 4);
    return gallery.length;
  },
  state: () => ({ ...S, tris: car ? car.tris() : 0, views: VIEWS.length }),
  tris: () => (car ? car.tris() : 0),
  dim: () => (car ? { len: car.info.len, h: car.info.h } : null),
  stop() { cancelAnimationFrame(raf); },
};
window.__showroomReady = true;
