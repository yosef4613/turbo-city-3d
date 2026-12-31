// התפאורה של פרקים 5–6 בעיר, בין השלבים: סערה (m21–m24) ופסטיבל (m26 ואילך). נבנית רק ליד השחקן, ונמחקת כשמתרחקים.
// info: { active: {id, index} | null, done(id), flag(name) }
import * as THREE from 'three';
import { createCrowd, groundY, dist, wrap, fx, fz, rand, tickLingers, clearLingers } from './ch56_kit.js';
import { mat, sceneGroup, addFx, removeFx } from '../jobs/fx.js';
import { festStep, festDrop, fest } from './ch56_festival_set.js';
import { weeklyStep, weeklySave, weeklyLoad, weeklyReset, weeklyInfo, posterSpots, weeklyGuide } from './ch56_weekly.js';
import { createFlood, createSplash, waterDrag, fallenTree, fillTick, CREW } from './ch5_storm.js';

// ---------- סערה ----------
// מקומות קבועים לצד הדרכים של m21–m24: ענף או עץ שנפל על המדרכה, ושלוליות ליד אבן השפה (נצמדים לכביש הקרוב)
const DEBRIS = [[1420, 2100], [1500, 1900], [1560, 1640], [1480, 1800], [1400, 1845], [1310, 1960], [1300, 2640], [1450, 2425], [1700, 2310], [1960, 2255], [2060, 2022], [2113, 1890], [2160, 1752], [2235, 1660], [2405, 1475], [2462, 1390], [2570, 1172], [2650, 1192], [2643, 2413], [2540, 2288], [2350, 2310], [2160, 2288], [1100, 1300], [980, 1250], [560, 1860], [470, 1900], [340, 2000], [860, 2040]];
const STORM_IDS = new Set(['m21', 'm22', 'm23', 'm24']);
const NEAR = 170, FAR = 230, LEAVES = 64, BOX = 34;
let S = null;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

function stormOpen(E) {
  const root = sceneGroup(E, 'storm-ambient'), r = rand(2024);
  S = { E, root, r, t: 0, slow: 0, spots: new Map(), crowd: null, lastX: 1e9, lastZ: 0 };
  // עלים וניירות ברוח: קריאת ציור אחת
  const geo = new THREE.PlaneGeometry(1, 0.7).rotateX(-0.6), o = new THREE.InstancedMesh(geo, mat('#ffffff', { r: 0.9, m: 0, ds: true }), LEAVES);
  o.userData.own = [geo, o]; o.frustumCulled = false;
  const col = [0x6d7f35, 0x8a6a2c, 0x55702f, 0x9c7a3a, 0xe6e2d6];
  S.leaves = Array.from({ length: LEAVES }, (_, i) => { const paper = i % 9 === 0; o.setColorAt(i, _c.set(paper ? col[4] : col[i % 4])); return { x: (r() - 0.5) * BOX * 2, y: 0.2 + r() * 5, z: (r() - 0.5) * BOX * 2, a: r() * 6, b: r() * 6, k: paper ? 0.34 : 0.15 + r() * 0.1, v: 6 + r() * 7, w: 1 + r() * 2 }; });
  S.leafMesh = o; root.add(o);
  S.splash = createSplash(root);
  S.floods = [];
  S.drag = waterDrag(E, () => S.floods, S.splash, { free: true });
  S.fx = addFx({ frame: (dt) => stormFrame(dt) });
  // "תישארו בבית" — והעיר באמת בבית: מעט רכבים בכביש כל זמן הסערה
  try { const T = E.api('traffic'), d = T.density(); if (Number.isFinite(d) && d > 0) { S.dens = d; T.setDensity(d * 0.4); } } catch { /* */ }
}
function stormClose() {
  if (!S) return;
  const s = S;
  S = null;
  if (s.dens) { try { s.E.api('traffic').setDensity(s.dens); } catch { /* */ } }
  removeFx(s.fx);
  s.splash.dispose();
  for (const f of s.floods) f.dispose();
  if (s.crowd) s.crowd.dispose();
  s.root.userData.dispose();
}
function stormFrame(dt) {
  if (!S) return;
  S.t += dt;
  const p = S.E.pos(), L = S.leaves, o = S.leafMesh, gy = p.y || 0;
  // הרוח מהמערב: הכול עף מזרחה, במשבים
  const gust = 0.65 + 0.35 * Math.sin(S.t * 0.7) + 0.2 * Math.sin(S.t * 1.9);
  for (let i = 0; i < L.length; i++) {
    const q = L[i];
    q.x += q.v * gust * dt; q.z += Math.sin(S.t * q.w + q.a) * 1.6 * dt; q.y += (Math.sin(S.t * q.w * 1.3 + q.b) * 1.1 - (q.y - 1.6) * 0.12) * dt;
    if (q.y < 0.05) q.y = 0.05;
    // הקופסה נעה עם השחקן: מי שיוצא מצד אחד נכנס מהשני
    let dx = q.x - p.x, dz = q.z - p.z;
    if (dx > BOX || dx < -BOX) { q.x = p.x + ((((dx + BOX) % (2 * BOX)) + 2 * BOX) % (2 * BOX)) - BOX; dx = q.x - p.x; }
    if (dz > BOX || dz < -BOX) { q.z = p.z + ((((dz + BOX) % (2 * BOX)) + 2 * BOX) % (2 * BOX)) - BOX; dz = q.z - p.z; }
    _m.compose(_p.set(q.x, gy + q.y, q.z), _q.setFromEuler(_e.set(S.t * q.w * 2 + q.a, S.t * q.w + q.b, q.a)), _s.setScalar(q.k));
    o.setMatrixAt(i, _m);
  }
  o.instanceMatrix.needsUpdate = true;
  for (const f of S.floods) f.tick(S.t);
  S.splash.dim = 0.7; S.splash.frame();
  if (S.crowd) S.crowd.frame();
}
function buildSpot(i) {
  const E = S.E, [x, z] = DEBRIS[i], q = E.env().net.nearest(x, z, { maxDist: 80, filter: (e) => !e.bridge && e.cls !== 'highway' });
  if (!q) return { none: true };
  const r = rand(100 + i * 7), w = ((E.env().net.classes || {})[q.cls] || {}).width || 11, h = q.heading, side = r() < 0.5 ? 1 : -1, out = { floods: [] };
  const at = (rr, f) => ({ x: q.x + Math.cos(h) * rr + fx(h) * f, z: q.z + Math.sin(h) * rr + fz(h) * f });
  const a = at(side * (w / 2 + 2.6), 0);
  if (!E.isWater(a.x, a.z)) {
    const near = (E.api('city').collidersNear(a.x, a.z, 3) || []).some((b) => b.type !== 'rail');
    if (!near) { out.mesh = fallenTree(E, { x: a.x, z: a.z, h: wrap(h + (r() - 0.5) * 0.7) }, { len: 3 + r() * 2.2, seed: 50 + i }); S.root.add(out.mesh); }
  }
  for (const [f, sd] of [[-9, 1], [13, -1]]) {
    const u = at(sd * (w / 2 - 1.6), f), v = at(sd * (w / 2 - 2), f + 9 + r() * 5);
    if (E.isWater(u.x, u.z)) continue;
    const fl = createFlood(E, { path: [[u.x, u.z], [v.x, v.z]], w: 4.2, level: 0.055, ramp: 2, rampW: 1.4, step: 1.1 });
    S.root.add(fl.mesh); S.floods.push(fl); out.floods.push(fl);
  }
  return out;
}
function dropSpot(i) {
  const s = S.spots.get(i);
  S.spots.delete(i);
  if (s.mesh) { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); }
  for (const f of s.floods || []) { f.dispose(); S.floods.splice(S.floods.indexOf(f), 1); }
}
// אנשים ממהרים הביתה על המדרכה, לכל היותר 12, רובם עם מטרייה
function hurry(p) {
  const E = S.E, C = S.crowd || (S.crowd = createCrowd(E, 14));
  for (const a of C.list.slice()) if (dist(a, p) > 95) C.remove(a);
  if (C.list.length >= 12 || p.kmh > 70) return;
  const r = S.r, an = r() * 6.28, d = 30 + r() * 35, q = E.env().net.nearest(p.x + fx(an) * d, p.z + fz(an) * d, { maxDist: 30, filter: (e) => !e.bridge && e.cls !== 'highway' && e.cls !== 'dirt' });
  if (!q || dist(q, p) < 18) return;
  const w = ((E.env().net.classes || {})[q.cls] || {}).width || 11, side = r() < 0.5 ? 1 : -1, off = side * (w / 2 + 1.5), dir = r() < 0.5 ? 1 : -1, h = q.heading;
  const at = (f) => ({ x: q.x + Math.cos(h) * off + fx(h) * f * dir, z: q.z + Math.sin(h) * off + fz(h) * f * dir });
  const a = at(0), b = at(38);
  if (E.isWater(a.x, a.z) || E.isWater(b.x, b.z)) return;
  const Ct = E.api('city');
  for (const f of [0, 9, 18, 28, 38]) { const c = at(f); if ((Ct.onRoad && Ct.onRoad(c.x, c.z)) || (Ct.collidersNear(c.x, c.z, 0.6) || []).length) return; }
  C.add({ ...a, h: dir > 0 ? h : wrap(h + Math.PI), umbrella: r() < 0.65, path: [b], speed: 2.3 + r() * 0.9, onEnd: 'remove' });
}
function crewCleanup(E, info) {
  // שמואל והמטופלים של m22: אחרי המשימה (או כשעזבו אותה) נעלמים כשמתרחקים
  if (!CREW.on || (info.active && info.active.id === 'm22')) return;
  const N = E.api('npc'), p = E.pos();
  if (!N || !N.get) { CREW.on = false; return; }
  let left = 0;
  for (const id of CREW.ids) {
    const g = N.get(id);
    if (!g) continue;
    const r = N.riding(id);
    if (!info.active && dist(g, p) < 70 && !(r && r.phase === 'in')) { left++; continue; }
    if (r) N.unride(id);
    CREW.forget(id);
    N.despawn(id);
  }
  if (!left) { CREW.on = false; for (const f of CREW.off.splice(0)) f(); } // וגם המטופלים שבתוך המיון
}
function stormAmbient(E, dt, info) {
  const on = (info.active && STORM_IDS.has(info.active.id)) || (info.flag('storm') === true && !info.done('m24'));
  if (!on) { if (S) stormClose(); return; }
  if (!S) stormOpen(E);
  fillTick(E);
  S.drag.tick(dt); S.splash.tick(dt);
  if (S.crowd) S.crowd.tick(dt);
  if ((S.slow += dt) < 0.35) return;
  S.slow = 0;
  const p = E.pos();
  crewCleanup(E, info);
  // לא יותר ממקום אחד נבנה בפעם
  let built = false;
  for (let i = 0; i < DEBRIS.length; i++) {
    const d = Math.hypot(DEBRIS[i][0] - p.x, DEBRIS[i][1] - p.z), has = S.spots.has(i);
    if (!has && !built && d < NEAR) { S.spots.set(i, buildSpot(i)); built = true; } else if (has && d > FAR) dropSpot(i);
  }
  if (!built) hurry(p);
}

// ---------- הפסטיבל: הכיכר והרחובות סביבה, מ-m26 ועד שעה אחרי הסיום. הקהל — בערב הפתיחה (m29) ועוד קצת אחריו ----------
const FS = { E: null, endAt: null, openAt: null };
function festivalAmbient(E, dt, info) {
  FS.E = E;
  const a = info.active, id = a ? a.id : '', t = E.clock();
  if (id === 'm30') FS.endAt = t + 3600;
  if (id === 'm29') FS.openAt = t + 240;
  const week = weeklyStep(E, dt, info);
  const story = id.length === 3 && id >= 'm26' && id <= 'm30';
  const on = week || story || (!info.done('m30') ? info.done('m25') : FS.endAt != null && t < FS.endAt);
  const crowd = week || id === 'm29' || (!a && FS.openAt != null && t < FS.openAt);
  festStep(E, dt, on, crowd, addFx, removeFx, !!a && id !== 'm29');
}
// שמירה: כמה שניות עוד נשארו לפסטיבל ולקהל (אחרי m30 הכיכר התרוקנה והחשיכה ברגע הטעינה)
export function ambientSave() { const t = FS.E ? FS.E.clock() : 0, left = (x) => (x != null && x > t ? Math.round(x - t) : 0), o = { end: left(FS.endAt), open: left(FS.openAt) }; const w = weeklySave(); if (w) o.week = w; return o.end || o.open || w ? o : null; }
export function ambientLoad(E, o) { const t = E.clock(); FS.E = E; weeklyLoad(o && o.week); if (o && o.end > 0) FS.endAt = t + Math.min(3600, o.end); if (o && o.open > 0) FS.openAt = t + Math.min(240, o.open); }
function festivalReset() { if (FS.E) festDrop(FS.E, removeFx); FS.endAt = FS.openAt = null; weeklyReset(); }

export function ambient(E, dt, info) { stormAmbient(E, dt, info); festivalAmbient(E, dt, info); tickLingers(dt); }
export function ambientReset() { clearLingers(); stormClose(); festivalReset(); }

// מצב ההופעה — לבדיקות ולאבחון: { stage, clock, on, src, part, … } או null
export function festInfo() { const f = fest(), S = f && f.show; const w = { week: weeklyInfo(), posters: posterSpots(), guide: weeklyGuide(FS.E) }; return f ? { ...w, stage: f.stage || null, ready: !!(f.people && f.cast), crowd: f.crowd ? f.crowd.list.length : 0, booms: f.fw ? f.fw.booms : 0, ...(S ? { ...S.info(), clock: S.on ? S.t : -1 } : {}) } : { ...w, stage: null, on: false }; }
export const festGuide = () => (FS.E ? weeklyGuide(FS.E) : null);
