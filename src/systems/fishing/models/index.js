// דיג — הדגמים (מכונה 86). הכניסה היחידה: שאר הדיג מייבא רק מכאן, ובייבוא דינמי (חבילה נפרדת שנטענת כשמתקרבים).
//
//   const F = await import('./models/index.js');
//   await F.setup(ctx);                    — פעם אחת, כשמתקרבים: צובע את הדגים ברקע ומקמפל את שתי התוכניות מראש
//   F.frame(dt, t, camera);                — בכל פריים שבו דגים (מים, גודל פיקסל, אור)
//   F.teardown();                          — כשעוזבים את האזור: הכול משוחרר
//
// כל פונקציה מחזירה אובייקט עם group (THREE.Object3D) ו-dispose(). ‎-z קדימה, ‎+y למעלה, מטרים.
//   fishMesh(id, len) → { group, swim(t, speed, turn), flop(t, k), hold(t), mouth, gill, tailRoot, girth, dispose() } — len במטרים (מעל 5 — ס"מ)
//   rodMesh(id)       → { group, tip, bend(k, side), reel(angle), handle, len, grip:{right,left,butt,reel}, dispose() } — החכה לאורך ‎+Y, הטבעות והכיפוף אל ‎-Z
//   rig(kind)         → { group, bob(t, pull), spin(t), view(camera), dispose() } — float / waggler / sinker / spinner / spoon / plug / rapala / jig /
//                       bread / worm / corn / … וגם שמות הפיתיונות מהטבלאות ('bait-bread', 'sea-jig', …)
//   line()            → { mesh, set(a, b, slack, floor) או set(ax,ay,az, bx,by,bz, sag), path(rod, b, slack, floor) — דרך הטבעות, show(v), dispose() } — בעולם
//   splash(x, z, size) · ring(x, z, size) · wake(x, z, heading) · shadow(id, len) → { set(x, z, heading, near, t), hide(), dispose() }
//   createFx() → אפקטים נפרדים (סירה) · material() — חומר פשוט לחלקים מבחוץ
//   cooler() · landingNet(big) · gaff() · bucket() · rodStand() · measureBoard(len) · fishPile(list, {w, d}) · birds(x, z)
import * as THREE from 'three';
import { bakeStep, baked, disposeAtlas, ensureCell } from './paint.js';
import { SPECIES, IDS, FISH_HEX } from './species.js';
import { fishMesh, fishPile, metres, fishGeometry, cachedGeometries } from './fish.js';
import { RODS, ROD_IDS, rodMesh } from './rods.js';
import { rig, RIG_KINDS, cooler as cooler0, landingNet, gaff, bucket, rodStand, measureBoard } from './rigs.js';
import { line } from './line.js';
import { birds } from './birds.js';
import { createFx as fx0, fxMaterial, disposeFxMaterial } from './fx.js';
import { VIEW, disposeMaterial } from './mat.js';

export { SPECIES, IDS, RODS, ROD_IDS, RIG_KINDS, fishMesh, fishPile, fishGeometry, rodMesh, rig, line, birds, landingNet, gaff, bucket, rodStand, measureBoard, metres, cachedGeometries };
export const cooler = () => cooler0(fishPile);

const fxSet = (l, s) => { const u = fxMaterial().uniforms; u.uLight.value.copy(l); u.uSky.value.copy(s); };
export const SEA_Y = 0.25; // פני הים המצוירים (render/water.js)
let ctx = null, R = null, fx = null, ready = null, pond = null, lightT = 0, serial = 0;
const L = new THREE.Vector3(1, 1, 1), S = new THREE.Vector3(0.6, 0.75, 0.9), cT = new THREE.Color(), cH = new THREE.Color(), cS = new THREE.Color();

// בריכה (places/): מים בגובה משלהם. fn(x, z) → גובה פני המים, או null כשהנקודה לא בבריכה
export function setPond(fn) { pond = fn; }
export function waterY(x, z) { const p = pond ? pond(x, z) : null; return p != null ? p : SEA_Y + (R && R.surfaceAt ? R.surfaceAt(x, z) || 0 : 0); }

function effects() {
  if (!fx) { fx = fx0({ waterY }); if (R && R.add) R.add(fx.mesh); }
  return fx;
}
export function setup(c) {
  if (ready) return ready;
  ctx = c; R = c.api('render');
  const mine = ++serial;
  ready = (async () => {
    effects();
    // צביעת הדגים ברקע, בתקציב של הפריים (idle)
    if (c.sync ?? c.test) bakeStep(Infinity);
    else await new Promise((ok) => { const go = (dl) => { if (mine !== serial) { ok(); return false; } const more = bakeStep(dl); if (!more) ok(); return more; }; if (c.defer) c.defer(go, { key: 'fishing-atlas', maxWaitMs: 120 }); else { bakeStep(Infinity); ok(); } });
    if (mine !== serial) return false;
    // שתי התוכניות (דגמים, מים) מתקמפלות עכשיו ולא באמצע הטלה
    const f = rig('hook'), root = new THREE.Group(); root.add(f.group); root.position.y = -500;
    try {
      if (R && R.prepare) { const vis = fx.mesh.visible; fx.mesh.visible = true; R.add(root); await R.prepare(root); await R.prepare(fx.mesh); fx.mesh.visible = vis; }
    } catch (e) { if (c.warn) c.warn('דיג: הכנת השיידרים — ' + (e && e.message)); }
    if (R && R.remove) R.remove(root); f.dispose();
    return mine === serial;
  })();
  return ready;
}
export const isReady = () => baked();

export function frame(dt, t, camera = null) {
  if (!fx) return;
  look(dt);
  fx.update(dt, t);
}
// גודל הפיקסל והאור של הרגע
function look(dt) {
  if (R && R.sceneHeight) VIEW.value.x = 1 / Math.max(120, R.sceneHeight() || 720);
  lightT -= dt;
  if (lightT <= 0 && R && R.skyTint) { // האור של הרגע — 4 פעמים בשנייה
    lightT = 0.25;
    if (R.skyTint(cT, cH, cS)) {
      const nt = R.isNight && R.isNight() ? 1 : 0, d = R.sunDirection ? Math.max(0, R.sunDirection().y) : 0.7;
      S.set(cT.r * 0.45 + cH.r * 0.55, cT.g * 0.45 + cH.g * 0.55, cT.b * 0.45 + cH.b * 0.55);
      if (nt) S.addScalar(0.035);
      const k = nt ? 0.02 : 0.5 * Math.sqrt(d); L.set(S.x * 0.8 + cS.r * k * 0.8, S.y * 0.8 + cS.g * k * 0.8, S.z * 0.8 + cS.b * k * 0.8).addScalar(0.04);
      fxSet(L, S);
    }
  }
}
export function setView(sceneHeight, light = null, sky = null) { VIEW.value.x = 1 / sceneHeight; if (light) fxSet(light, sky); }

// אפקטים נפרדים לסירה (sea/tackle.js): { group, splash(x, y, z, size), ripple(x, y, z, size), update(dt), dispose() } — y הוא פני המים.
// אותו חומר ואותה תוכנית; בלי setup() האור נשאר של צהריים
export function createFx() {
  const f = fx0({ waterY }); let t = 0;
  return { group: f.mesh, splash: (x, y, z, size = 1) => f.splash(x, z, size, y), ripple: (x, y, z, size = 1) => f.ring(x, z, size, y), wake: (x, z, h, s) => f.wake(x, z, h, s), shadow: (id, len) => shadowOf(f, id, len), update(dt) { t += dt; look(dt); f.update(dt, t); }, dispose: () => f.dispose() };
}
// חומר פשוט לחלקים שנבנים מחוץ לכאן (צבע לקודקוד, רשת רגילה)
let plain = null;
export function material() { if (!plain) { plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide }); plain.name = 'fishing-plain'; } return plain; }

export const splash = (x, z, size) => effects().splash(x, z, size);
export const ring = (x, z, size) => effects().ring(x, z, size);
export const wake = (x, z, heading, size) => effects().wake(x, z, heading, size);
// הצללית של מין מסוים: הרוחב לפי הגוף, והצבע לפי הגב
export const shadow = (id, len) => shadowOf(effects(), id, len);
function shadowOf(f, id, len) {
  const s = SPECIES[id] || SPECIES[IDS[0]], w = s.wid.reduce((a, b) => Math.max(a, b[1]), 0), c = FISH_HEX(s.pal[2]), g = FISH_HEX(s.pal[1]);
  const lin = (v) => Math.pow(v, 2.2), col = [0, 1, 2].map((i) => lin(c[i] * 0.65 + g[i] * 0.35) * 1.3);
  return f.shadow(col, metres(len) * 1.05, { width: Math.max(0.035, w) });
}
export const effectsMesh = () => effects().mesh;
export const stats = () => ({ geometries: cachedGeometries(), fx: fx ? fx.count() : 0, baked: baked() });

export function teardown() {
  serial++; ready = null;
  if (fx) { if (R && R.remove) R.remove(fx.mesh); fx.dispose(); fx = null; }
  disposeFxMaterial(); disposeMaterial(); if (plain) { plain.dispose(); plain = null; } disposeAtlas(); ctx = null; R = null;
}
export const warmSpecies = (id) => { if (SPECIES[id]) ensureCell(SPECIES[id].k); };
