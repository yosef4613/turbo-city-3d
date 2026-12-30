// פרק 3, משימה 12 — שלושה רובעים, שלוש חידות שונות (docs/v2/ch34_script.md):
//   ch3_quarter — מוצאים את המגדל לפי הפעמון והעשן (אזור במפה, לא נקודה)
//   ch3_ring    — לכוון: מסובבים את טבעת האבן (A/D) עד ש"צ" שלה מול "צ" של השבשבת (W — מבט למעלה)
//   ch3_rockfall — חסום: הסלע האחרון מתגלגל ונעצר על הדרך
//   ch3_ride    — נסיעה עם קיצור דרך (G)
//   ch3_meet    — נחום מחכה על שפת המים ובא לקראת יוסף
//   ch3_posts   — לשפשף: נחום מוליך למזח הישן, השחקן מוצא איזה עמוד הוא ברזל, ומחזיק F
// התפאורה הקבועה — ch3_places.js. לכל סוג שלב save/restore (שמירה באמצע).
import * as THREE from 'three';
import { D, clamp, lerp, smooth, headingOf, wrap, fwdX, fwdZ, rightX, rightZ, KEY, keyDown, lockPlayer, createCam, createSeq, linesOf, npcPath, showMeter, stage, sfx, hopRoad, REAL } from './ch34_kit.js';
import { TOWER, RING, VANE_Y, BAKERY, PIER, BOULDER, places, createDust, createFlock, createDrip, makeBoulder, litLike, glowLike, whiten } from './ch3_places.js';

const F = () => KEY() + ' — ';
const gy = (E, x, z) => REAL.groundY(E, x, z);
const pose = (E, k) => REAL.setPose(E, k, k ? {} : { prop: null });
const put = (E, x, z, h) => { try { E.api('player').teleport(x, z, h); } catch { /* */ } };
const camObj = (E) => E.api('render').camera();
const lineAt = (s, id) => linesOf(s, id);

// דילוג על רוב הנסיעה (רק ברכב, ורק כשעוד רחוק): to — נקודה על הכביש בדרך
function hop(E, to, tg) {
  const p = E.pos();
  if (!to || !p.vid || !tg || D(p, tg) < 900) return false;
  if (to.approx) { // נקודה על הכביש הקרוב, עם הפנים אל היעד
    const q = E.place({ x: to.x, z: to.z, approx: true }, 'road');
    if (!q) return false;
    const h = q.heading || 0, face = (tg.x - q.x) * fwdX(h) + (tg.z - q.z) * fwdZ(h) >= 0;
    E.travelTo({ x: q.x, z: q.z, heading: face ? h : h + Math.PI });
  } else E.travelTo({ x: to.x, z: to.z, heading: to.h });
  return true;
}
// יוני ("החבר לדרך") לא חלק מהסצנות האלה: הולך הביתה, וחוזר בסוף השלב
function alone(E, st, on) {
  const N = REAL.npcOf(E); if (!N || !N.companion) return;
  try { if (on) { const c = N.companion(); if (c && c.mode === 'with') { st.pal = true; N.companion({ with: false }); } } else if (st.pal) { st.pal = false; N.companion({ with: true }); } } catch { /* */ }
}

// ---------- א. למצוא את המגדל ----------
const AREA = { x: 1452, z: 1772, r: 150 };
const quarter = {
  enter(M, s, st) { st.phase = 'go'; st.hunt = 0; st.bell = 1; },
  tick(M, s, st, E, dt) {
    const p = E.pos(), d = D(p, TOWER);
    if (d <= (s.radius || 24)) return 'done';
    const inside = D(p, AREA) < AREA.r + 25;
    if (inside && st.phase === 'go') { st.phase = 'hunt'; M.dirty = true; }
    if (st.phase === 'hunt') {
      st.hunt += dt;
      if (!st.help && st.hunt > (s.helpAfter || 40)) { st.help = true; M.dirty = true; }
      const k = clamp(1 - d / 230);
      st.show = (st.show || 0) - dt;
      if (st.show <= 0) { st.show = 0.4; showMeter('ch3bell', { label: 'הפעמון', k, hint: k > 0.72 ? 'ממש כאן' : k > 0.45 ? 'מתקרב' : 'רחוק', color: '#e2b54a' }); }
    }
    st.bell -= dt;
    if (st.bell <= 0 && d < 320) { st.bell = d < 70 ? 2.6 : 4; sfx(E, 'place', 0.15 + 0.85 * clamp(1 - d / 300) ** 1.5); }
    return null;
  },
  target(M, s, st) {
    if (st.phase === 'go') return { x: AREA.x, z: AREA.z, radius: AREA.r, label: 'העיר העתיקה' };
    return st.help ? { x: TOWER.x + fwdX(TOWER.h) * 7, z: TOWER.z + fwdZ(TOWER.h) * 7, radius: 12, label: 'מגדל השעון' } : null;
  },
  objective(M, s, st) { return st.phase === 'go' ? 'סע לעיר העתיקה' : st.help ? 'סע למגדל השעון' : 'חפש את מגדל השעון: סע לאן שהפס מתמלא'; },
  help: (M, s, st) => (st.phase === 'go' ? 'העיר העתיקה מסומנת במפה (M), ליד השוק' : st.help ? '' : 'הפעמון של מגדל השעון נשמע חזק יותר כשמתקרבים. הפס "הפעמון" מתמלא בכיוון הנכון'),
  exit() { showMeter('ch3bell', null); },
  save: (st) => ({ phase: st.phase, hunt: Math.round(st.hunt) }),
  restore(M, s, st, E, d) { if (d) { st.phase = d.phase || 'go'; st.hunt = d.hunt || 0; } },
};

// ---------- ב. טבעת האבן ----------
const VIEW = TOWER.h + Math.PI; // הכיוון שאליו מסתכל מי שעומד מול הטבעת
const STAND = { x: RING.x + fwdX(TOWER.h) * 1.02, z: RING.z + fwdZ(TOWER.h) * 1.02 };
const START_ANG = 2.4, TURN = 0.95, SNAP = 0.1;
const BAKER = { height: 1.76, age: 51, build: { width: 1.14, belly: 0.55 }, skin: '#cf9a76', hair: { style: 'short', color: '#6a5a4c' }, beard: { style: 'full', color: '#7c6c5e' }, outfit: { top: 'overalls', shirt: '#ffffff', main: '#f3efe4', trousers: '#f3efe4', trim: '#d8cdb8' }, accessories: ['kippah'], anim: { posture: 0.1, energy: 0.6, gesture: 'storyteller' } };
function ringShot(E, k = 0, zoom = 0) { // k: 0 — מעל הטבעת, 1 — מעל השבשבת
  const g = gy(E, TOWER.x, TOWER.z), ry = gy(E, RING.x, RING.z) + RING.y, fx = fwdX(TOWER.h), fz = fwdZ(TOWER.h), q = smooth(k);
  const a = { x: RING.x + fx * (0.5 - zoom * 0.2), y: ry + 1.62 - zoom * 0.45, z: RING.z + fz * (0.5 - zoom * 0.2), lx: RING.x - fx * 0.02, ly: ry, lz: RING.z - fz * 0.02 };
  const b = { x: TOWER.x + fx * 4.3, y: g + VANE_Y + 3.6, z: TOWER.z + fz * 4.3, lx: TOWER.x + fx * 0.35, ly: g + VANE_Y - 0.5, lz: TOWER.z + fz * 0.35 };
  const o = { fov: lerp(50, 44, q) };
  for (const n of ['x', 'y', 'z', 'lx', 'ly', 'lz']) o[n] = lerp(a[n], b[n], q);
  // בדרך למעלה עוקפים את הכרכוב
  const out = Math.sin(q * Math.PI) * 1.4; o.x += fx * out; o.z += fz * out;
  return o;
}
let glowTex = null;
function glowMesh() { // החץ המאיר, מעל המרקם של הטבעת
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const q = c.getContext('2d'), a = -Math.PI * 0.75, r = 256 * 0.36;
    q.shadowColor = '#ffb52e'; q.shadowBlur = 16; q.fillStyle = '#ffe08a'; q.translate(128, 128); q.rotate(a);
    for (let i = 0; i < 2; i++) { q.beginPath(); q.moveTo(0, -r * 0.13); q.lineTo(r * 0.74, -r * 0.05); q.lineTo(r * 0.74, -r * 0.16); q.lineTo(r * 1.0, 0); q.lineTo(r * 0.74, r * 0.16); q.lineTo(r * 0.74, r * 0.05); q.lineTo(0, r * 0.13); q.closePath(); q.fill(); }
    glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(whiten(new THREE.PlaneGeometry(RING.r * 2, RING.r * 2).rotateX(-Math.PI / 2), 4), glowLike(glowTex));
  m.material.opacity = 0;
  m.userData.own = [m.material]; m.renderOrder = 4;
  return m;
}
function northMark() { // משולש זהב על שפת הטבעת, בצפון האמיתי
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -RING.r * 0.98, -0.07, 0, -RING.r * 1.2, 0.07, 0, -RING.r * 1.2, 0, 0, -RING.r * 0.98, 0.07, 0, -RING.r * 1.2, -0.07, 0, -RING.r * 1.2], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0.5, 0.45, 0.45, 0.55, 0.45, 0.5, 0.5, 0.55, 0.45, 0.45, 0.45], 2));
  if (!glowTex) glowMesh();
  const m = new THREE.Mesh(whiten(g, 4), glowLike(glowTex));
  m.material.color.set('#ffd24a');
  m.userData.own = [m.material]; m.renderOrder = 4;
  return m;
}
const setRing = (st) => { const o = places().town; if (o && o.ring) o.ring.rotation.y = -st.ang; if (st.glow) st.glow.rotation.y = -st.ang; };
const ring = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.phase = 'walk'; st.req = { foot: true }; st.ang = START_ANG; st.up = 0; st.t = 0;
    setRing(st);
    st.set = stage(E, 'ring');
    // יונים על הרחבה, סביב המגדל
    const sp = [[-2.6, -4.6], [-3.2, -3.9], [3.0, -4.9], [3.6, -4.1], [2.5, -5.6], [-3.9, -5.3], [4.3, -5.3], [-2.9, -5.9], [3.4, -6.2], [-4.5, -4.3]].map(([r, f], i) => { const x = TOWER.x + rightX(TOWER.h) * r - fwdX(TOWER.h) * f, z = TOWER.z + rightZ(TOWER.h) * r - fwdZ(TOWER.h) * f; return { x, y: gy(E, x, z) + 0.05, z, h: i * 1.7 }; });
    st.birds = createFlock(sp, { scale: 0.85 });
    st.set.root.add(st.birds.mesh);
    const N = REAL.npcOf(E);
    if (N) { try { N.spawn('ch3_baker', { x: BAKERY.x + 1.4, z: BAKERY.z + 0.95, y: (places().town || {}).bakeY || undefined, heading: BAKERY.h, look: BAKER }); } catch { /* בלי אופה */ } }
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    if (st.birds) st.birds.tick(dt);
    // האופה רואה את יוסף ומנופף
    const N = REAL.npcOf(E), p = E.pos();
    if (N && !st.hi && Math.hypot(p.x - BAKERY.x, p.z - BAKERY.z) < 26) { st.hi = st.t; try { N.lookAt('ch3_baker', p.x, gy(E, p.x, p.z) + 1.5, p.z); N.wave('ch3_baker', true); } catch { /* */ } }
    if (N && st.hi && st.t - st.hi > 3 && !st.hi2) { st.hi2 = true; try { N.wave('ch3_baker', false); } catch { /* */ } }
    // מי שעובר ליד היונים — מבריח חלק מהן? לא: הן עפות כולן, ברגע הנכון
    if (st.phase === 'walk') return null;
    if (st.phase === 'intro') { st.cam.tick(dt); st.pt += dt; if (st.pt > 2.2) { st.phase = 'mini_look'; st.pt = 0; st.cam.track(() => ringShot(E, st.up)); M.dirty = true; } return null; }
    if (st.phase === 'mini_look') { // קודם מקש אחד: W — למעלה, אל "צ" של השבשבת
      st.pt += dt;
      const w = keyDown(E, 'up') || st.pt > 14; // לא לחץ? המבט עולה לבד
      st.up = clamp(st.up + (w ? dt : -dt) / 0.9);
      st.seen = st.up >= 1 ? (st.seen || 0) + dt : st.seen || 0;
      if (st.seen > 0.9) { st.phase = 'mini_ring'; st.pt = 0; st.tries = 0; st.lvl = 0; M.dirty = true; }
      st.cam.tick(dt);
      return null;
    }
    if (st.phase === 'mini_ring') {
      st.pt += dt;
      const l = keyDown(E, 'left'), r = keyDown(E, 'right'), w = keyDown(E, 'up');
      st.up = clamp(st.up + (w ? dt : -dt) / 0.9);
      const v = (r ? 1 : 0) - (l ? 1 : 0);
      if (v) {
        const a0 = Math.floor(st.ang / 0.2618);
        st.ang = wrap(st.ang + v * TURN * dt); setRing(st); st.rest = 0; st.moved = true;
        if (Math.floor(st.ang / 0.2618) !== a0) sfx(E, 'step', 0.8);
      } else st.rest = (st.rest || 0) + dt;
      if (Math.abs(st.ang) < (st.lvl ? 0.34 : SNAP) && !v && st.rest > 0.45) { ring.solve(M, s, st, E); return null; }
      if (st.moved && !v && st.rest > 0.8) { st.moved = false; st.tries++; } // עצר במקום לא נכון — ניסיון
      if (!st.hint && st.pt > 8) { st.hint = 1; const L = lineAt(s, 'm12.15'); if (L.length) E.say(M, { kind: 'msg', lines: L }); }
      // עזרה לבד: אחרי שני ניסיונות או 40 שנ' — סימן זהב בצפון של הטבעת וסובלנות רחבה; ואם גם זה לא — הטבעת מסתובבת לבד
      if (!st.lvl && (st.tries >= 2 || st.pt > 40)) { st.lvl = 1; st.lt = st.pt; st.tries = 0; st.mark = northMark(); st.set.add(st.mark, RING.x, gy(E, RING.x, RING.z) + RING.y + 0.015, RING.z, 0); sfx(E, 'ding', 0.6); }
      if (st.mark) st.mark.material.opacity = 0.65 + 0.35 * Math.sin(st.t * 5);
      if (st.lvl === 1 && (st.tries >= 2 || st.pt - st.lt > 20)) st.lvl = 2;
      if (st.lvl === 2 && !v) { st.ang = wrap(st.ang - Math.sign(st.ang) * Math.min(Math.abs(st.ang), TURN * dt)); setRing(st); }
      st.cam.tick(dt);
      return null;
    }
    if (st.phase === 'end') {
      if (st.glow) st.glow.material.opacity = clamp((st.t - st.t1) / 1.1) * (0.85 + 0.15 * Math.sin(st.t * 4));
      return st.seq.tick(dt) ? 'done' : null;
    }
    return null;
  },
  interact(M, s, st, E) {
    if (st.phase !== 'walk' || Math.hypot(E.pos().x - RING.x, E.pos().z - RING.z) > 2.6) return false;
    st.phase = 'intro'; st.pt = 0;
    alone(E, st, true);
    put(E, STAND.x, STAND.z, VIEW);
    lockPlayer(E, true); pose(E, 'work');
    REAL.act(M, s, E, 'inspect', { kind: 'stone_rose' });
    // המגדל כולו, ואז יורדים אל הטבעת
    st.cam = createCam(E, { hud: true });
    const g = gy(E, TOWER.x, TOWER.z), rx = rightX(VIEW), rz = rightZ(VIEW);
    const a = { x: STAND.x + fwdX(TOWER.h) * 2.4 + rx * 1.7, y: g + 1.5, z: STAND.z + fwdZ(TOWER.h) * 2.4 + rz * 1.7, lx: TOWER.x, ly: g + 4.6, lz: TOWER.z, fov: 64 };
    st.cam.track((k) => { const b = ringShot(E, 0), q = smooth((k - 0.25) / 0.75), o = {}; for (const n of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) o[n] = lerp(a[n], b[n], q); return o; }, 2.2);
    M.dirty = true;
    return true;
  },
  solve(M, s, st, E) {
    if (st.mark) st.mark.visible = false;
    st.phase = 'end'; st.ang = 0; st.up = 0; st.t1 = st.t; setRing(st);
    st.glow = glowMesh(); st.set.add(st.glow, RING.x, gy(E, RING.x, RING.z) + RING.y + 0.012, RING.z, 0); setRing(st);
    sfx(E, 'clank', 0.9); sfx(E, 'place', 1);
    const g = gy(E, TOWER.x, TOWER.z), nw = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
    const N = REAL.npcOf(E); if (N) { try { N.gesture('ch3_baker', 'thanks', 4); } catch { /* */ } }
    st.cam.end(); st.cam = createCam(E); // מכאן — סצנה
    st.seq = createSeq(E, M, [
      { min: 1.5, cam: (c) => c.go(ringShot(E, 0), ringShot(E, 0, 1), 1.3), tick: (dt, t) => { if (t > 0.9 && !st.b2) { st.b2 = 1; sfx(E, 'place', 1); } } },
      { // יוסף מתיישר ומביט לכיוון החץ; הפעמון מצלצל והיונים עפות לשם
        lines: lineAt(s, 'm12.02'), kind: 'scene', min: 2.4,
        start: () => { pose(E, null); put(E, STAND.x, STAND.z, -Math.PI / 4); sfx(E, 'place', 1); st.birds.fly(nw.x, nw.z); sfx(E, 'chirp', 0.7); },
        cam: (c) => c.go({ x: STAND.x + 2.7, y: g + 1.0, z: STAND.z + 2.3, lx: STAND.x - 0.6, ly: g + 1.9, lz: STAND.z - 0.6, fov: 56 }, { x: STAND.x + 3.5, y: g + 1.5, z: STAND.z + 3.1, lx: STAND.x - 1.2, ly: g + 3.4, lz: STAND.z - 1.2, fov: 60 }, 4.5),
      },
      { // מעל הגגות, צפונה־מערבה, עד המרינה
        lines: lineAt(s, 'm12.03'), kind: 'call', min: 4.6,
        cam: (c) => c.track((k) => { // מתחיל בחץ (למטה בפריים), עולה ישר מעל המגדל, ואז קדימה — הים והמרינה מעל הגגות
          const up = smooth(k * 1.45), fw = smooth((k - 0.42) / 0.58), q = smooth((k - 0.15) / 0.75), d = lerp(-3.4, 70, fw);
          return { x: RING.x + nw.x * d, y: g + lerp(2.7, 30, up) + 34 * fw, z: RING.z + nw.z * d, lx: lerp(RING.x + nw.x * 4, PIER.posts[0], q), ly: lerp(g + 1.0, -6, q), lz: lerp(RING.z + nw.z * 4, PIER.postZ, q), fov: lerp(60, 40, smooth((k - 0.35) / 0.65)) };
        }, 5.6),
      },
    ], { cam: st.cam });
    M.dirty = true;
  },
  manual(M, s, st, E, name) {
    if (name !== 'solve' || !/^(intro|mini)/.test(st.phase)) return false;
    ring.solve(M, s, st, E); return true;
  },
  // אזור חיפוש סביב המגדל, לא נקודה על האבן; אחרי 30 שנ' — המקום עצמו
  target(M, s, st, E) {
    if (st.phase !== 'walk' || ring.close(E)) return null;
    if (st.t > 12) return { x: STAND.x, z: STAND.z, radius: 1.2, label: 'טבעת האבן' };
    return Math.hypot(E.pos().x - STAND.x, E.pos().z - STAND.z) > 9 ? { x: STAND.x, z: STAND.z, radius: 9, label: 'רחבת המגדל' } : null;
  },
  close: (E) => Math.hypot(E.pos().x - RING.x, E.pos().z - RING.z) <= 2.8,
  objective(M, s, st, E) {
    if (st.phase === 'walk') return ring.close(E) ? F() + 'סובב את טבעת האבן' : st.t > 12 ? 'גש אל טבעת האבן שברצפה, מול המגדל' : s.objective;
    return st.phase === 'mini_look' ? 'W — הבט למעלה, אל השבשבת' : st.phase === 'mini_ring' ? 'A/D — סובב את "צ" של האבן לאותו כיוון' : 'שושנת הרוח';
  },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop();
    if (st.cam) st.cam.end();
    if (st.phase !== 'walk') { lockPlayer(E, false); pose(E, null); }
    alone(E, st, false);
    const N = REAL.npcOf(E); if (N) { try { N.despawn('ch3_baker'); } catch { /* */ } }
    if (st.birds) st.birds.dispose();
    if (st.set) st.set.dispose();
  },
  save: (st) => ({ ang: Math.round(st.ang * 100) / 100 }),
  restore(M, s, st, E, d) { if (d && Number.isFinite(d.ang)) { st.ang = d.ang; setRing(st); } },
};

// ---------- ג. המפולת ----------
// המסלול: מהמדרון שמצפון, קפיצה אחת בשולי הכביש, ואל הערימה (מצפון לרמפה — לא עליה)
const FALL = [[3430.5, 641.5, 0], [3427.5, 648, 0], [3424.2, 655.5, 0.2], [3421.5, 659, 1.3], [3419, 661, 0.05], [3417.6, 662, 0.35], [BOULDER.x, BOULDER.z, 0]];
const rockfall = {
  enter(M, s, st, E) { st.phase = 'drive'; st.tg = E.place(s.at, 'road'); BOULDER.fell = false; if (BOULDER.mesh) BOULDER.mesh.visible = false; },
  tick(M, s, st, E, dt) {
    if (st.phase === 'drive') {
      st.dt = (st.dt || 0) + dt; hopRoad(E, st, st.tg);
      if (D(E.pos(), st.tg) > (s.radius || 14)) return null;
      rockfall.begin(M, s, st, E);
      return null;
    }
    st.t += dt;
    rockfall.roll(st, E, dt);
    st.dust.tick(dt, camObj(E));
    return st.seq.tick(dt) ? 'done' : null;
  },
  begin(M, s, st, E) {
    st.phase = 'fall'; st.t = 0; st.s = 0; st.v = 5.5; st.hit = 0;
    lockPlayer(E, true);
    BOULDER.fell = true;
    st.m = makeBoulder(); st.m.visible = true;
    if (!st.m.parent) E.api('render').add(st.m);
    st.set = stage(E, 'rockfall'); st.dust = createDust(30); st.set.root.add(st.dust.mesh);
    const B = BOULDER, g = gy(E, B.x, B.z), p = E.pos(), h = p.heading;
    // הרכב (או יוסף) בחזית, והסלע יורד לתוך התמונה
    const c2 = { x: p.x - fwdX(h) * 5.6 + rightX(h) * 3.0, y: gy(E, p.x, p.z) + 2.6, z: p.z - fwdZ(h) * 5.6 + rightZ(h) * 3.0, lx: B.x + 4, ly: g + 1.2, lz: 666, fov: 42 };
    // "סלעים נפלו על הכביש": גבוה מעל הרכב, כדי שיראו את הסלעים שמאחורי הרמפה (מגובה הרכב היא הסתירה אותם)
    const up = { x: p.x + fwdX(h) * 3 + rightX(h) * 5, y: g + 12, z: p.z + fwdZ(h) * 3 + rightZ(h) * 5, lx: B.x - 1, ly: g - 0.5, lz: 665, fov: 40 };
    st.seq = createSeq(E, M, [
      { min: 2.35, start: () => sfx(E, 'boom', 0.8), cam: (c) => c.track(() => { const q = st.m.position, k = smooth(st.t / 2.2), x = lerp(3433, 3429.5, k), z = lerp(661.5, 665, k); return { x, y: gy(E, x, z) + 0.75, z, lx: q.x, ly: q.y + 0.35, lz: q.z, fov: lerp(34, 60, k) }; }) },
      { lines: lineAt(s, 'm12.04'), kind: 'scene', min: 1.6, cam: (c) => c.go(c2, up, 2.4) },
      { // ממעל: הדרך נגמרת בסלעים, והרמפה של אתר הבנייה לידם
        lines: lineAt(s, 'm12.05'), kind: 'call', min: 3, cam: (c) => c.go({ x: 3441, y: g + 9, z: 683, lx: 3411, ly: g, lz: 667, fov: 48 }, { x: 3434, y: g + 15, z: 687, lx: 3409, ly: g, lz: 667, fov: 48 }, 9),
      },
      { lines: lineAt(s, 'm12.06'), kind: 'call', min: 2, start: () => lockPlayer(E, false) , cam: (c) => c.end() },
    ]);
    M.dirty = true;
  },
  // הגלגול: התקדמות במסלול, גובה לפי הקרקע והקפיצה, סיבוב לפי הדרך; אבק בכל פגיעה
  roll(st, E, dt) {
    if (st.rest) return;
    const P = FALL, n = P.length - 1;
    st.v = st.s > n - 1.6 ? Math.max(2.2, st.v - 9 * dt) : Math.min(12, st.v + 5 * dt);
    let left = st.v * dt;
    while (left > 0 && st.s < n) { const i = Math.floor(st.s), L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), r = (i + 1 - st.s) * L; if (left < r) { st.s += left / L; left = 0; } else { left -= r; st.s = i + 1; } }
    const i = Math.min(n - 1, Math.floor(st.s)), k = st.s - i, a = P[i], b = P[i + 1], x = lerp(a[0], b[0], k), z = lerp(a[1], b[1], k);
    const y = gy(E, x, z) + BOULDER.r * 0.72 + lerp(a[2], b[2], smooth(k)), m = st.m;
    const dx = x - m.position.x, dz = z - m.position.z, L = Math.hypot(dx, dz);
    if (L > 0.0001 && L < 2) { AX.set(dz / L, 0, -dx / L); m.rotateOnWorldAxis(AX, L / BOULDER.r); }
    m.position.set(x, y, z);
    if (i > st.hit) { st.hit = i; if (i === 2 || i === 4 || i === 5) { st.dust.burst(x, y - 0.6, z, { n: i === 4 ? 12 : 6, r: i === 4 ? 0.8 : 0.5, spread: 2.4, up: 1.2 }); sfx(E, i === 4 ? 'crash' : 'crashLight', i === 4 ? 0.8 : 0.5); } }
    if (st.s >= n) { st.rest = true; st.dust.burst(x, y - 0.6, z, { n: 12, r: 0.9, spread: 2.2, up: 1.4, life: 2 }); sfx(E, 'boom', 0.7); }
  },
  target(M, s, st) { return st.phase === 'drive' && st.tg ? { ...st.tg, radius: s.radius || 14 } : null; },
  // הנסיעה ארוכה (2.4 ק"מ): אחרי 12 שנ' אפשר לדלג אל תחתית הדרך המפותלת — את העלייה עצמה נוהגים
  travel(M, s, st, E) { return st.phase === 'drive' && (st.dt || 0) > 12 && hop(E, s.hop, st.tg) && !!(st.hopped = 3); },
  objective(M, s, st, E) { return st.phase !== 'drive' ? 'הדרך חסומה' : s.objective + ((st.dt || 0) > 12 && s.hop && E.pos().vid && D(E.pos(), st.tg) > 900 ? ' · G — דלג לשם' : ''); },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop();
    if (st.phase === 'fall') {
      lockPlayer(E, false);
      if (st.m && BOULDER.mesh === st.m) st.m.position.set(BOULDER.x, gy(E, BOULDER.x, BOULDER.z) + BOULDER.r * 0.72, BOULDER.z);
    }
    if (st.dust) st.dust.dispose();
    if (st.set) st.set.dispose();
  },
  save: () => ({}),
  restore() { /* הנסיעה ממשיכה מהמקום; הסלע נופל כשמגיעים */ },
};
const AX = new THREE.Vector3();

// ---------- הירידה למרינה: נסיעה רגילה (מאחור — האפור של פרק 13), או דרך קצרה ----------
const ride = {
  enter(M, s, st, E) { st.tg = E.place(s.poi || s.at, 'road'); st.drip = createDrip(s.msgs, 8); },
  tick(M, s, st, E, dt) {
    st.drip.tick(M, E, dt);
    const p = E.pos(), d = D(p, st.tg);
    hopRoad(E, st, st.tg);
    if (d > (s.radius || 20)) { st.near = false; return null; }
    st.near = !!s.stop && !!p.vid && p.kmh > 9; // stop: עוצרים לפני שממשיכים ברגל
    return st.near ? null : 'done';
  },
  travel(M, s, st, E) { return hop(E, s.hop, st.tg) && !!(st.hopped = 3); },
  target: (M, s, st) => ({ ...st.tg, radius: s.radius || 20 }),
  objective(M, s, st, E) { return s.objective + (s.hop && E.pos().vid && D(E.pos(), st.tg) > 900 ? ' · G — ' + (s.hop.label || 'ירידה מהירה למרינה') : st.near ? ' · עצור כאן' : ''); },
  save: () => ({}),
  restore() { /* היעד קבוע */ },
};

// ---------- הפגישה עם נחום ----------
// הוא עומד על שפת המים ליד השלט של המזח, רואים אותו מהכביש; יוצאים מהרכב, הוא בא לקראת יוסף, והשיחה — שניהם בתמונה
export const MEET = { x: 946.5, z: 1191.6 };
const fished = (E) => { try { return E.api('fishing').log().total > 0; } catch { return false; } }; // כבר דג לפני זה
const meet = {
  enter(M, s, st) { st.phase = 'go'; st.t = 0; },
  tick(M, s, st, E, dt) {
    st.t += dt;
    const N = REAL.npcOf(E), p = E.pos(), d = D(p, MEET);
    if (N && st.phase === 'go') {
      let g = N.get('nahum');
      if (g && D(g, MEET) > 12) { N.despawn('nahum'); g = null; }
      if (!g && d < 160) N.spawn('nahum', { x: MEET.x, z: MEET.z, heading: headingOf(p.x - MEET.x, p.z - MEET.z) });
      if (d < 45 && !st.hi) { st.hi = st.t; N.lookAt('nahum', p.x, gy(E, p.x, p.z) + 1.5, p.z); N.wave('nahum', true); }
      if (st.hi && st.t - st.hi > 4 && !st.hi2) { st.hi2 = 1; N.wave('nahum', false); }
    }
    if (st.phase === 'go') {
      if (d < 34 && !st.req) { st.req = { foot: true }; M.dirty = true; }
      if (d < 9 && !p.vid) meet.begin(M, s, st, E);
      return null;
    }
    return st.seq.tick(dt) ? 'done' : null;
  },
  begin(M, s, st, E) {
    st.phase = 'talk'; M.dirty = true;
    alone(E, st, true);
    const N = REAL.npcOf(E), p = E.pos(), dx = p.x - MEET.x, dz = p.z - MEET.z, L = Math.hypot(dx, dz), ux = L > 1 ? dx / L : 1, uz = L > 1 ? dz / L : 0, h = headingOf(-ux, -uz);
    // יוסף עוצר, ונחום הולך אליו עד מטר וחצי
    const you = { x: MEET.x + ux * Math.max(3.6, L), z: MEET.z + uz * Math.max(3.6, L) }, him = { x: you.x - ux * 1.55, z: you.z - uz * 1.55 };
    put(E, you.x, you.z, h); lockPlayer(E, true);
    if (N) { if (!N.get('nahum')) N.spawn('nahum', { x: MEET.x, z: MEET.z, heading: h + Math.PI }); N.wave('nahum', false); st.path = npcPath(E, 'nahum', [him], { speed: 1.5, face: h + Math.PI }); }
    const y = gy(E, you.x, you.z), rx = rightX(h), rz = rightZ(h), fx = fwdX(h), fz = fwdZ(h), mx = (you.x + him.x) / 2, mz = (you.z + him.z) / 2;
    // על הכתף של יוסף אל נחום; על הכתף של נחום אל יוסף; ורחב — שניהם והמזח מאחור
    const onHim = { x: you.x - fx * 0.95 + rx * 0.62, y: y + 1.68, z: you.z - fz * 0.95 + rz * 0.62, lx: him.x, ly: y + 1.5, lz: him.z, fov: 40 };
    const onYou = { x: him.x + fx * 0.95 + rx * 0.62, y: y + 1.66, z: him.z + fz * 0.95 + rz * 0.62, lx: you.x, ly: y + 1.52, lz: you.z, fov: 40 };
    const wide = { x: mx + rx * 3.6 - fx * 1.6, y: y + 1.6, z: mz + rz * 3.6 - fz * 1.6, lx: mx, ly: y + 1.15, lz: mz, fov: 46 };
    const say = (id, cam, o = {}) => ({ lines: lineAt(s, id), kind: 'scene', min: 1.2, cam: (c) => c.go(cam, { ...cam, fov: cam.fov - 3 }, 7), start: () => { if (!N) return; const hisLine = id !== 'm12.08'; try { N.talk('nahum', hisLine); N.lookAt('nahum', you.x, y + 1.55, you.z); if (o.act) o.act(N); } catch { /* */ } }, end: () => { try { N && N.talk('nahum', false); } catch { /* */ } } });
    st.seq = createSeq(E, M, [
      { min: 1.1, max: 6, until: () => !st.path || st.path.done(), cam: (c) => c.go({ ...wide, x: mx + rx * 5.4 - fx * 3, y: y + 2.1, z: mz + rz * 5.4 - fz * 3, fov: 50 }, wide, 2.6) },
      say('m12.07', onHim, { act: (n) => n.gesture('nahum', 'thanks', 2) }), say('m12.08', onYou),
      // הדיג (ch3_fishing.js): נחום לא מדבר עם מי שממהר — החכה עכשיו, והרמז על המזח הישן (m12.09) כשהדג עולה
      say(fished(E) ? 'm12.27' : 'm12.24', onHim, { act: (n) => { n.lookAt('nahum', 925, 1, 1196); n.point('nahum', true); } }),
      { min: 0.3, start: () => { try { N && N.point('nahum', false); } catch { /* */ } } },
    ]);
  },
  target(M, s, st, E) { return st.phase === 'go' ? { x: MEET.x, z: MEET.z, radius: D(E.pos(), MEET) > 34 ? 25 : 3.5, label: 'קפטן נחום' } : null; },
  objective(M, s) { return s.objective; },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop();
    if (st.path) st.path.stop();
    if (st.phase === 'talk') lockPlayer(E, false);
    const N = REAL.npcOf(E); if (N && N.get('nahum')) { N.talk('nahum', false); N.point('nahum', false); N.wave('nahum', false); }
    alone(E, st, false);
  },
  save: () => ({}),
  restore() { /* נחום עומד שם; השיחה מתחילה כשניגשים */ },
};

// ---------- ד. המזח הישן ----------
const NUMS = [7, 3, 11];
const postX = (i) => PIER.posts[i];
// לוחית הברזל: המספרים מתחת לחלודה; ככל שמשפשפים (k) החלודה יורדת מלמעלה למטה, במשיכות
function plateMesh() {
  const c = document.createElement('canvas'), W = 192, H = 320; c.width = W; c.height = H;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = litLike(tex); mat.roughness = 0.62; mat.metalness = 0.25; mat.emissive.set('#ffd98c');
  const mesh = new THREE.Mesh(whiten(new THREE.BoxGeometry(0.27, 0.45, 0.025), 3), mat);
  mesh.userData.own = [tex, mat];
  const dots = []; let s = 77; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 420; i++) dots.push([R() * W, R() * H, 3 + R() * 13, R()]);
  let last = -1;
  const draw = (k) => {
    const n = Math.round(k * 60);
    if (n === last) return; last = n;
    const q = c.getContext('2d'), edge = k * (H + 40) - 20;
    q.fillStyle = '#7e8488'; q.fillRect(0, 0, W, H);
    q.strokeStyle = '#3a3f43'; q.lineWidth = 6; q.strokeRect(10, 10, W - 20, H - 20);
    for (const [x, y] of [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22]]) { q.fillStyle = '#4b4238'; q.beginPath(); q.arc(x, y, 6, 0, 7); q.fill(); }
    q.textAlign = 'center'; q.textBaseline = 'middle'; q.direction = 'ltr'; q.font = '900 92px "Rubik","Arial","DejaVu Sans",sans-serif';
    NUMS.forEach((t, i) => { const y = 66 + i * 95; q.fillStyle = '#c9ced1'; q.fillText(t, W / 2 + 2.5, y + 2.5); q.fillStyle = '#1b1510'; q.fillText(t, W / 2, y); });
    for (const [x, y, r, v] of dots) { if (y < edge + Math.sin(x * 0.09) * 16 && v > 0.07) continue; q.fillStyle = v > 0.6 ? 'rgba(168,84,36,0.95)' : v > 0.3 ? 'rgba(112,62,36,0.95)' : 'rgba(74,48,36,0.95)'; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); }
    tex.needsUpdate = true;
  };
  draw(0);
  return { mesh, mat, draw };
}
const SCRUB = 5; // שניות של שפשוף
const posts = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.phase = 'walk'; st.req = { foot: true }; st.t = 0; st.prog = 0; st.tried = {};
    alone(E, st, true);
    st.set = stage(E, 'posts');
    st.plate = plateMesh();
    const ix = postX(PIER.ironIndex);
    st.set.add(st.plate.mesh, ix, PIER.deck + 0.68, PIER.postZ + 0.185, 0);
    st.birds = createFlock([{ x: ix, y: PIER.deck + 1.24, z: PIER.postZ, h: 0.8 }], { scale: 1.35, body: [0.92, 0.92, 0.92], wing: [0.62, 0.66, 0.7] });
    st.set.root.add(st.birds.mesh);
    st.dust = createDust(18); st.set.root.add(st.dust.mesh);
    const N = REAL.npcOf(E), p = E.pos();
    if (!N) return;
    if (!N.get('nahum')) N.spawn('nahum', { x: p.x + fwdX(p.heading) * 2.4, z: p.z + fwdZ(p.heading) * 2.4, heading: p.heading + Math.PI });
    posts.lead(st, E);
  },
  lead(st, E) {
    const g = REAL.npcOf(E).get('nahum');
    if (!g) return;
    const way = [[978.5, 1192.5], [951, 1192.2], [940, 1187.2], [933, 1185.4], [913.5, 1185.9]].map(([x, z]) => ({ x, z }));
    // מתחילים מהנקודה הקרובה בדרך (ולא חוזרים אחורה)
    let k = 0; while (k < way.length - 1 && way[k].x > g.x + 1) k++;
    st.path = npcPath(E, 'nahum', way.slice(k), { speed: 1.5, face: 0.35 });
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    const N = REAL.npcOf(E), p = E.pos();
    st.birds.tick(dt); st.dust.tick(dt, camObj(E));
    if (!st.birds.flying() && Math.hypot(p.x - postX(PIER.ironIndex), p.z - PIER.postZ) < 5) { st.birds.fly(-0.4, -1); sfx(E, 'gull', 0.9); }
    if (N) {
      if (!N.get('nahum')) { N.spawn('nahum', { x: 913.5, z: 1185.9, heading: 0.35 }); st.path = null; }
      if (st.path && !st.path.done()) {
        // מחכה ליוסף, ולא נותן לו לחכות
        const q = st.path.pos(), ahead = q.x < p.x, d = Math.hypot(q.x - p.x, q.z - p.z);
        st.path.speed(ahead && d > 13 ? 0 : !ahead && d > 4 ? 3.0 : 1.75);
        if (ahead && d > 13) { if (!st.call) { st.call = st.t; N.lookAt('nahum', p.x, PIER.deck + 1.5, p.z); N.wave('nahum', true); } } else if (st.call) { st.call = 0; N.wave('nahum', false); N.lookAt('nahum'); }
      } else if (st.path && !st.pointed && st.phase !== 'end') { st.pointed = st.t; N.wave('nahum', false); N.lookAt('nahum', 907, PIER.deck + 0.8, PIER.postZ); N.point('nahum', true); }
      if (st.pointed && st.t - st.pointed > 4 && !st.unpoint) { st.unpoint = true; N.point('nahum', false); N.lookAt('nahum', p.x, PIER.deck + 1.5, p.z); }
    }
    if (st.phase === 'walk') { if (p.x < 931 && Math.abs(p.z - 1185) < 4 && p.y > PIER.deck - 0.9) { st.phase = 'mini_posts'; M.dirty = true; } return null; }
    if (st.phase === 'mini_posts') {
      const near = posts.near(st, E) * 100 + posts.near(st, E, true);
      if (near !== st.nearI) { st.nearI = near; M.dirty = true; }
      // שני עמודים לא נכונים או 40 שנ' — סמן על עמוד הברזל, ונחום מצביע עליו
      st.ct = (st.ct || 0) + dt;
      if (!st.lvl && (Object.keys(st.tried).length >= 2 || st.ct > 40)) { st.lvl = 1; posts.showIron(st, E, true); if (N && N.get('nahum')) { N.lookAt('nahum', postX(PIER.ironIndex), PIER.deck + 0.8, PIER.postZ); N.point('nahum', true); st.pointed = st.t; st.unpoint = false; } }
      return null;
    }
    if (st.phase === 'mini_scrub') {
      const hold = st.auto || keyDown(E, 'action');
      if (!hold && (st.idle += dt) > 40) st.auto = true; // לא הבין שמחזיקים — יוסף גומר לבד
      if (hold) {
        const k0 = Math.floor((st.prog / SCRUB) * 3 + 0.12);
        st.prog += dt; st.quiet = 0; st.scr = (st.scr || 0) - dt;
        const f = clamp(st.prog / SCRUB);
        st.plate.draw(f);
        if (st.scr <= 0) { st.scr = 0.33; sfx(E, 'brake', 0.14); st.dust.burst(postX(PIER.ironIndex), PIER.deck + 1.05 - f * 0.4, PIER.postZ + 0.24, { n: 2, r: 0.07, spread: 0.35, up: 0.15, life: 0.7, c: [0.45, 0.2, 0.08] }); }
        const k1 = Math.floor((st.prog / SCRUB) * 3 + 0.12);
        if (k1 > k0) sfx(E, 'ding', 0.7);
        REAL.showBar({ label: 'מנקה את החלודה', k: f, hint: st.auto ? '' : `החזק ${KEY()}` });
        if (st.prog >= SCRUB) { posts.finish(M, s, st, E); return null; }
      } else { st.quiet = (st.quiet || 0) + dt; if (st.quiet > 0.25) REAL.showBar({ label: 'מנקה את החלודה', k: clamp(st.prog / SCRUB), hint: `החזק ${KEY()} כדי להמשיך` }); }
      pose(E, hold ? 'work' : 'look');
      st.cam.tick(dt);
      // מתרחקים מהעמוד בלי לסיים: שמאל/ימין/אחורה
      if (st.quiet > 0.4 && (keyDown(E, 'down') || keyDown(E, 'left') || keyDown(E, 'right'))) posts.leave(M, st, E);
      return null;
    }
    if (st.phase === 'end') return st.seq.tick(dt) ? 'done' : null;
    return null;
  },
  wet(st, E) { const p = E.pos(); return (st.phase === 'walk' || st.phase === 'mini_posts') && p.x < 938 && Math.abs(p.z - 1185) < 10 && p.y < PIER.deck - 0.9; },
  showIron(st, E, on) { const c = REAL.rt(E); if (on) REAL.setMark(c, postX(PIER.ironIndex), PIER.postZ, 1.2, true, PIER.deck); else REAL.setMark(c, null); },
  // עמוד שכבר נבדק לא מבקש "F" שוב (all — כולל כאלה)
  near(st, E, all) { const p = E.pos(); let b = -1, bd = 2.2; PIER.posts.forEach((x, i) => { const d = Math.hypot(p.x - x, p.z - PIER.postZ); if (d < bd && (all || !st.tried[i])) { bd = d; b = i; } }); return b; },
  leave(M, st, E) { st.phase = 'mini_posts'; st.cam.end(); REAL.showBar(null); pose(E, null); lockPlayer(E, false); M.dirty = true; },
  interact(M, s, st, E) {
    if (st.phase !== 'mini_posts') return st.phase === 'mini_scrub';
    const i = posts.near(st, E);
    if (i < 0) return false;
    const x = postX(i), N = REAL.npcOf(E);
    if (i !== PIER.ironIndex) {
      put(E, E.pos().x, E.pos().z, headingOf(x - E.pos().x, PIER.postZ - E.pos().z));
      sfx(E, 'step', 1); st.tried[i] = 1;
      const n = Object.keys(st.tried).length;
      E.notify(n > 1 ? 'גם זה עץ. נחום מצביע על העמוד הנכון' : 'עץ. נשמע חלול', { ms: 2600 });
      if (N && N.get('nahum') && n < 2) { const p = E.pos(); N.lookAt('nahum', p.x, PIER.deck + 1.5, p.z); N.gesture('nahum', 'thanks', 1.6); }
      M.dirty = true;
      return true;
    }
    st.phase = 'mini_scrub'; st.quiet = 0; st.idle = 0; posts.showIron(st, E, false);
    REAL.act(M, s, E, 'inspect', { kind: 'iron_plate' });
    put(E, x + 0.12, PIER.postZ + 0.86, -0.12);
    lockPlayer(E, true); pose(E, 'work');
    st.cam = createCam(E, { hud: true });
    st.cam.go({ x: x + 1.5, y: PIER.deck + 1.75, z: PIER.postZ + 1.55, lx: x, ly: PIER.deck + 0.8, lz: PIER.postZ + 0.3, fov: 50 }, { x: x + 1.0, y: PIER.deck + 1.3, z: PIER.postZ + 0.95, lx: x + 0.02, ly: PIER.deck + 0.68, lz: PIER.postZ + 0.2, fov: 46 }, 1.6);
    M.dirty = true;
    return true;
  },
  finish(M, s, st, E) {
    st.phase = 'end'; st.plate.draw(1); st.plate.mat.emissiveIntensity = E.api('render').isNight() ? 0.55 : 0.16;
    REAL.showBar(null); sfx(E, 'place', 0.8);
    st.cam.end(); st.cam = createCam(E);
    const x = postX(PIER.ironIndex), y = PIER.deck, N = REAL.npcOf(E);
    if (N && N.get('nahum')) { if (st.path) st.path.stop(); N.spawn('nahum', { x: x + 1.75, z: PIER.postZ + 1.5, heading: headingOf(-1.75, -1.4) }); N.lookAt('nahum', x, y + 0.7, PIER.postZ); N.point('nahum', false); }
    st.seq = createSeq(E, M, [
      { lines: lineAt(s, 'm12.10'), kind: 'scene', min: 2.6, start: () => pose(E, 'look'), cam: (c) => c.go({ x: x + 0.5, y: y + 0.98, z: PIER.postZ + 0.95, lx: x, ly: y + 0.7, lz: PIER.postZ + 0.18, fov: 42 }, { x: x + 0.16, y: y + 0.8, z: PIER.postZ + 0.92, lx: x, ly: y + 0.69, lz: PIER.postZ + 0.18, fov: 38 }, 2.4) },
      { lines: lineAt(s, 'm12.11'), kind: 'call', min: 2, start: () => { pose(E, null); if (N && N.get('nahum')) N.gesture('nahum', 'thanks', 3); }, cam: (c) => c.go({ x: x - 2.9, y: y + 1.75, z: PIER.postZ + 2.9, lx: x + 0.7, ly: y + 1.15, lz: PIER.postZ + 0.9, fov: 46 }, { x: x - 3.5, y: y + 1.9, z: PIER.postZ + 3.2, lx: x + 0.7, ly: y + 1.15, lz: PIER.postZ + 0.9, fov: 46 }, 5) },
      { lines: lineAt(s, 'm12.12'), kind: 'call', min: 2, start: () => { put(E, x + 0.12, PIER.postZ + 1.0, headingOf(3400 - x, 600 - PIER.postZ)); }, cam: (c) => c.go({ x: x - 7, y: y + 3.4, z: PIER.postZ + 7.5, lx: x + 5, ly: y + 1.6, lz: PIER.postZ, fov: 50 }, { x: x - 13, y: y + 7, z: PIER.postZ + 13, lx: x + 14, ly: y + 2, lz: PIER.postZ - 6, fov: 50 }, 10) },
    ], { cam: st.cam });
    M.dirty = true;
  },
  manual(M, s, st, E, name) {
    if (name !== 'solve' || !/^mini/.test(st.phase)) return false;
    if (st.phase === 'mini_posts') { put(E, postX(PIER.ironIndex), PIER.postZ + 1, 0); posts.interact(M, s, st, E); }
    st.auto = true;
    return true;
  },
  // גם מי שהתרחק באמצע החיפוש מקבל דרך חזרה — דרך הכניסה למזח, לא דרך המים
  // הסמן מתקדם לנקודה הבאה כבר כשנכנסים לעיגול שלו — לא עומדים על סמן שלא זז
  target(M, s, st, E) {
    const p = E.pos();
    // במים, מתחת לשפת המזח: המזח הוא היעד, וההוראה אומרת לעלות אליו
    if (posts.wet(st, E)) return { x: 927, z: 1185, radius: 2, label: 'לעלות למזח' };
    // אחרי הרמז (שני עמודים או 40 שניות) — סמן גם במפה, על עמוד הברזל
    if (st.phase === 'mini_posts' && st.lvl && p.x <= 940 && Math.abs(p.z - 1185) <= 8) return posts.near(st, E) === PIER.ironIndex ? null : { x: postX(PIER.ironIndex), z: PIER.postZ + 1, radius: 1, label: 'עמוד הברזל' };
    if (!(st.phase === 'walk' || (st.phase === 'mini_posts' && (p.x > 940 || Math.abs(p.z - 1185) > 8)))) return null;
    const way = [[941, 1188], [935, 1186], [927, 1185]];
    let i = p.x > 942 ? 0 : p.x > 936 ? 1 : 2;
    while (i < 2 && Math.hypot(p.x - way[i][0], p.z - way[i][1]) < 3.6) i++;
    return { x: way[i][0], z: way[i][1], radius: 3.5, label: 'המזח הישן' };
  },
  objective(M, s, st, E) {
    if (posts.wet(st, E)) return 'אתה במים — לך ישר אל המזח, ויוסף יעלה עליו';
    if (st.phase === 'walk') return 'לך אחרי נחום אל המזח הישן';
    if (st.phase === 'mini_posts') return posts.near(st, E) >= 0 ? F() + 'בדוק את העמוד' : posts.near(st, E, true) >= 0 ? 'זה עץ — נסה עמוד אחר' : st.lvl ? 'גש לעמוד שנחום מצביע עליו' : 'גש לכל עמוד במזח ובדוק אותו (F)';
    return st.phase === 'mini_scrub' ? F() + 'החזק ושפשף את החלודה' : 'שבע, שלוש, אחת־עשרה';
  },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop();
    if (st.cam) st.cam.end();
    REAL.showBar(null); posts.showIron(st, E, false);
    if (st.phase === 'mini_scrub' || st.phase === 'end') { lockPlayer(E, false); pose(E, null); }
    if (st.path) st.path.stop();
    alone(E, st, false);
    const N = REAL.npcOf(E); if (N && N.get('nahum')) { N.point('nahum', false); N.wave('nahum', false); N.lookAt('nahum'); }
    if (st.birds) st.birds.dispose();
    if (st.dust) st.dust.dispose();
    if (st.set) st.set.dispose();
  },
  save: (st) => ({ prog: Math.round(st.prog * 10) / 10, tried: Object.keys(st.tried).map(Number), at: st.phase === 'walk' ? 0 : 1 }),
  restore(M, s, st, E, d) {
    if (!d) return;
    st.prog = d.prog || 0; for (const i of d.tried || []) st.tried[i] = 1;
    if (st.prog) st.plate.draw(clamp(st.prog / SCRUB));
    if (d.at) st.phase = 'mini_posts';
  },
};

export const HANDLERS = { ch3_quarter: quarter, ch3_ring: ring, ch3_rockfall: rockfall, ch3_ride: ride, ch3_meet: meet, ch3_posts: posts };
