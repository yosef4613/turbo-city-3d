// m35 "לאט, למעלה" (פרק 7, מכונה 125): מטיסים את העדשה אל הגבעה, תלויה בחבל מתחת למסוק.
//   m35_sling — עולים למסוק (E), מרחפים מעל העדשה, מתחבר חבל, טסים לאט, ומניחים אותה על הטבעת שבראש המגדל.
//   m35_top   — הכיפה, הדלת והמדרגות במקום; חסר רק חשמל.
// המטען הוא מטוטלת אמיתית: מי שממהר או בולם חזק מנדנד אותו. בלי כישלון: התרסקו — ממשיכים מנקודת הביניים האחרונה.
import * as THREE from 'three';
import { clamp, dist, headingOf, fx, fz } from './ch56_kit.js';
import { mat, box, cyl } from '../jobs/fx.js';
import { showMeter as meter0 } from './ch34_kit.js';
import { SITE, TOP, siteY, makeLens } from './ch7_light2.js';
import { tools, glow, pool, lerp, smooth, seen } from './st7_kit.js';

export const PAD = { x: 1036, z: 1122, h: Math.PI }, CRADLE = { x: 1036, z: 1148 }; // הרחבה שליד המרינה
const ROPE = 7.5, SCALE = 1.45, LH = 1.36 * SCALE; // אורך החבל, גודל העדשה כמו במגדל
const TYPE = 'heli_light';
function showMeter(id, o) { meter0(id, o); if (o) { const L = document.querySelectorAll('.tc-m34'), e = L[L.length - 1]; if (e && e.style.top !== '134px') e.style.top = '134px'; } } // מתחת להנחיות של הטיסה

function slingStage(k) {
  const { E, st } = k, T = tools(k), air = k.V.air;
  let pin = null, cm = null, mode = 'go', booted = false, vid = null, lens = null, line = null, cradle = null, spot = null, ringG = null, top = 0, yB = 0, hov = 0, okT = 0, lost = 0, placeT = 0, swingT = 0, t0 = 0, dgl = '';
  const L = { x: CRADLE.x, y: 0, z: CRADLE.z, vx: 0, vz: 0, a: 0 };
  const S = () => (vid ? air.state(vid) : null);
  function boot() {
    booted = true; yB = k.ground(CRADLE.x, CRADLE.z); top = siteY() + TOP + 0.08;
    try { air.prepare([TYPE]); } catch { /* */ } air.setMode && k.onDispose(() => { try { air.removePad('ch7_beach'); } catch { /* */ } });
    air.registerPad({ id: 'ch7_beach', name: 'רחבת המרינה', kind: 'heli', x: PAD.x, z: PAD.z, y: k.ground(PAD.x, PAD.z), r: 9, heading: PAD.h });
    lens = makeLens(); lens.scale.setScalar(SCALE); k.add(lens); k.onDispose(() => { for (const q of lens.userData.own) q.dispose(); });
    line = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5), new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.8 })); line.userData.free = true; line.visible = false; k.add(line);
    // העריסה על הרחבה, עיגול נחיתה, והטבעת הזוהרת שבראש המגדל
    cradle = new THREE.Group(); const w = mat('#a97d4c', { r: 0.9, m: 0 }); for (const [x, z, r] of [[0, 0.7, 0], [0, -0.7, 0], [0.7, 0, 1.571], [-0.7, 0, 1.571]]) { const b = box(1.9, 0.22, 0.2, w); b.position.set(x, 0.11, z); b.rotation.y = r; cradle.add(b); } cradle.position.set(CRADLE.x, yB, CRADLE.z); k.add(cradle);
    const pm = new THREE.Mesh(new THREE.RingGeometry(6.2, 6.8, 40), new THREE.MeshBasicMaterial({ color: 0xf2f2ea, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); pm.rotation.x = -Math.PI / 2; pm.position.set(PAD.x, k.ground(PAD.x, PAD.z) + 0.07, PAD.z); pm.userData.free = true; k.add(pm);
    ringG = k.add(glow(0xffd98a, 7, 0)); ringG.position.set(SITE.x, top + 0.4, SITE.z); spot = k.add(pool(0xffe2a0, 2.4, 0));
    k.npc('shabtai', { x: CRADLE.x + 3.2, z: CRADLE.z + 1.4, h: headingOf(-3.2, -1.4) }); k.npc('ch7_w1', { x: CRADLE.x - 3.1, z: CRADLE.z + 1.7, h: headingOf(3.1, -1.7) }, { look: 'worker' });
    const d = st.stgData; if (d && d.m) resume(d.m); else { spawn(); st.phase = 'go'; }
  }
  function spawn(at) { // at — באוויר, במקום הזה
    { const q = E.pos().vid; if (q && q !== vid && (k.vehicle(q) || {}).type === TYPE) { k.P.exit(true); k.V.despawn(q); } } // טעינה: המסוק מהשמירה — מתחילים אחד חדש
    if (vid && k.vehicle(vid)) { if (E.pos().vid === vid) k.P.exit(true); k.V.despawn(vid); }
    const occ = air.occupant('ch7_beach'); if (!at && occ) k.V.despawn(occ);
    vid = air.spawn(TYPE, at ? { x: at.x, z: at.z, heading: at.h, alt: at.alt, y: at.y } : { x: PAD.x, z: PAD.z, heading: PAD.h }, { color: '#e06a1a' });
    if (vid) k.onDispose(() => { if (k.vehicle(vid) && E.pos().vid !== vid) k.V.despawn(vid); });
  }
  const PH = { hook: 'hook', fly: 'fly', place: 'place' };
  function resume(m) { // טעינה או אחרי התרסקות: באוויר, במקום הנכון, עם המטען
    mode = PH[m] || 'hook'; st.phase = mode; cm = null; k.cam(null); T.mark('hook'); lost = 0; t0 = k.t;
    const to = { x: SITE.x - CRADLE.x, z: SITE.z - CRADLE.z }, h = headingOf(to.x, to.z), D = Math.hypot(to.x, to.z);
    let at = null;
    if (mode === 'fly') at = { x: CRADLE.x + fx(h) * 20, z: CRADLE.z + fz(h) * 20, h, y: yB + 30 };
    if (mode === 'place') at = { x: SITE.x - fx(h) * 75, z: SITE.z - fz(h) * 75, h, y: top + LH + ROPE + 16 };
    void D; if (at) at.alt = Math.max(8, at.y - k.ground(at.x, at.z)); const w = at || PAD; if (E.pos().vid) k.P.exit(true); spawn(at); k.P.teleport(w.x + 2.6, w.z, w.h); pin = { at, t: 0 }; T.fade(true, 1); if (vid) air.enter(vid);
    if (mode !== 'hook') { hang(at); T.mark('on'); }
    k.dirty();
  }
  function hang(at) { const q = at || S(); L.x = q.x; L.z = q.z; L.y = q.y - ROPE - LH; L.vx = L.vz = 0; line.visible = true; }
  const hookAt = () => { const o = k.V.object3d ? k.V.object3d(vid) : null, s = S(); return { x: s.x, y: s.y + 0.35, z: s.z, o }; };
  // המטוטלת: כוח חוזר לפי הזווית, ושיכוך; הקרקע והקיר לא נכנסים לעדשה
  function pend(dt, assist) {
    const h = hookAt(), n = Math.max(1, Math.ceil(dt / 0.02)), e = dt / n;
    for (let i = 0; i < n; i++) {
      const w2 = 9.8 / ROPE, c = 0.42 + assist * 1.6; let ax = -(L.x - h.x) * w2, az = -(L.z - h.z) * w2;
      L.vx += (ax - (L.vx - L.hx) * c) * e; L.vz += (az - (L.vz - L.hz) * c) * e; L.x += L.vx * e; L.z += L.vz * e;
    }
    let dx = L.x - h.x, dz = L.z - h.z, r = Math.hypot(dx, dz); const M = ROPE * 0.86; if (r > M) { L.x = h.x + dx / r * M; L.z = h.z + dz / r * M; L.vx = L.vx * 0.6 + L.hx * 0.4; L.vz = L.vz * 0.6 + L.hz * 0.4; r = M; }
    const y = h.y - Math.sqrt(ROPE * ROPE - r * r) - LH - 0.05, g = floor(L.x, L.z); L.y = Math.max(y, g); if (y < g) { L.vx *= 0.9; L.vz *= 0.9; }
    L.a = Math.atan2(r, ROPE); L.r = r; return h;
  }
  const floor = (x, z) => { const d = Math.hypot(x - SITE.x, z - SITE.z); return d < 3.7 ? top - 0.08 : k.ground(x, z); };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0);
  function draw(h) {
    lens.position.set(L.x, L.y, L.z);
    A.set(h.x, h.y, h.z); B.set(L.x, L.y + LH, L.z); const len = A.distanceTo(B) || 1; line.position.copy(A).add(B).multiplyScalar(0.5); line.scale.set(1, len, 1); A.sub(B).multiplyScalar(1 / len); line.quaternion.setFromUnitVectors(U, A); lens.quaternion.setFromUnitVectors(U, A); lens.rotateY(k.t * 0.3);
    const g = floor(L.x, L.z); spot.position.set(L.x, g + 0.12, L.z); spot.material.opacity = clamp(1 - (L.y - g) / 40) * 0.8;
  }
  // המצלמה: מאחורי המסוק וגבוה מהמטען, כך שרואים את שניהם. בהנחה — קרובה יותר, ומסתכלת על הטבעת
  function chase(s, dt, near) {
    const a = near ? 17 : 21, l = { x: L.x, y: L.y + 1, z: L.z }, f = near ? 0 : 7;
    if (!cm) cm = { h: s.heading, y: s.y + 3 };
    cm.h += Math.atan2(Math.sin(s.heading - cm.h), Math.cos(s.heading - cm.h)) * Math.min(1, dt * 2.6);
    const c = { x: s.x - fx(cm.h) * a, z: s.z - fz(cm.h) * a }; cm.y = lerp(cm.y, Math.max(s.y + (near ? 4.5 : 3), k.ground(c.x, c.z) + 3), Math.min(1, dt * 4));
    T.hold({ x: c.x, y: cm.y, z: c.z, lx: lerp(s.x, l.x, 0.6) + fx(cm.h) * f, ly: lerp(s.y, l.y, near ? 0.6 : 0.5), lz: lerp(s.z, l.z, 0.6) + fz(cm.h) * f, fov: near ? 60 : 64 });
  }
  const say = (id, sec) => { if (!k.busy()) T.say(id, null, sec); };
  function done() {
    mode = 'set'; st.phase = 'set'; T.hint([], null); showMeter('load', null); k.sound('clank'); T.say('stop'); line.visible = false; lens.position.set(SITE.x, top, SITE.z); lens.rotation.set(0, 0, 0); ringG.material.opacity = 0; spot.material.opacity = 0; k.dirty();
    k.lock(true); const y = top + 1; T.hold({ x: SITE.x - 13, y: y + 3.4, z: SITE.z + 12, lx: SITE.x, ly: y + 1.4, lz: SITE.z, fov: 50 });
    k.after(3.6, () => { T.fade(true, 450); }); k.after(4.3, () => { mode = 'done'; });
  }
  return {
    tick(dt) {
      if (!booted) boot();
      if (mode === 'done') return 'done';
      const p = E.pos(), s = S();
      if (mode === 'set') { if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } if (vid && s) { try { k.V.setControls(vid, {}); } catch { /* */ } } return 'hold'; }
      if (!s || s.destroyed || s.water) { // התרסק, נעלם או נפל למים
        if ((lost += dt) > (s ? 1.6 : 0.4) && mode !== 'go') { const m = mode; lost = -4; T.blink(() => { k.note('המסוק תוקן. ממשיכים מאותו מקום'); resume(m); }); } else if (mode === 'go' && lost > 1) { lost = 0; spawn(); }
        return 'hold';
      } lost = Math.max(0, lost);
      const inn = p.vid === vid;
      if (pin) { // נכנסים למסוק באוויר: הוא עומד במקום עד שיוסף ליד ההגה
        pin.t += dt; const q = pin.at, inside = inn && (k.vehicle(vid) || {}).driver === 'player';
        // עולים על הקרקע (מתחת למסך שחור), ורק אז המסוק קופץ לגובה: מי שנכנס באוויר נחשב "נפל"
        if (q) { if (inside) { pin.up = (pin.up || 0) + 1; q.alt = clamp(q.alt + (pin.up > 1 ? clamp(q.y - s.y, -20, 20) * 0.5 : 0), 4, 400); } k.V.teleport(vid, { x: q.x, z: q.z, heading: q.h, alt: inside ? q.alt : 0 }); L.x = q.x; L.z = q.z; L.vx = L.vz = 0; L.px = undefined; }
        if (!inn && pin.t > 1.5) { k.P.teleport(s.x + 2.6, s.z, 0); air.enter(vid); pin.t = 0.2; }
        if (inside && (!q || pin.up > 20)) { pin = null; T.fade(false, 500); if (mode !== 'hook') draw(hookAt()); }
        return 'hold';
      }
      if (mode === 'go') {
        st.req = null; if (inn) { mode = 'hook'; st.phase = 'hook'; k.dirty(); T.say('hook'); t0 = k.t; try { E.api('ui').closeBrief(); } catch { /* */ } } lens.position.set(CRADLE.x, yB + 0.2, CRADLE.z); return 'hold';
      }
      L.hx = L.px === undefined ? 0 : clamp((s.x - L.px) / Math.max(dt, 1e-3), -70, 70); L.hz = L.pz === undefined ? 0 : clamp((s.z - L.pz) / Math.max(dt, 1e-3), -70, 70); if (Math.abs(L.hx) > 65 || Math.abs(L.hz) > 65) L.hx = L.hz = 0; L.px = s.x; L.pz = s.z;
      if (mode === 'hook') {
        lens.position.set(CRADLE.x, yB + 0.2, CRADLE.z); spot.position.set(CRADLE.x, yB + 0.14, CRADLE.z); spot.material.opacity = 0.7 + 0.25 * Math.sin(k.t * 4);
        const d = Math.hypot(s.x - CRADLE.x, s.z - CRADLE.z), up = s.y - (yB + 0.2 + LH), wide = 3.6 + Math.min(4, Math.max(0, k.t - t0 - 40) * 0.1), ok = inn && d < wide && up > 2.5 && up < 15 && s.kmh < 14 && !s.ground;
        hov = clamp(hov + (ok ? dt / 1.6 : -dt), 0, 1); showMeter('load', inn ? { label: 'מחבר את החבל', k: hov, color: '#5cc87a', hint: s.ground ? 'Shift — עולים' : d >= wide ? `העדשה במרחק ${Math.round(d)} מ׳` : up <= 2.5 ? 'קצת יותר גבוה' : up >= 15 ? 'רווח — קצת יותר נמוך' : s.kmh >= 14 ? 'S — תאט' : 'ככה. תחזיק' } : null);
        if (hov >= 1) { hov = 0; mode = 'fly'; st.phase = 'fly'; hang(); L.x = CRADLE.x; L.z = CRADLE.z; L.y = yB + 0.2; k.sound('clank'); showMeter('load', null); T.say('on'); k.dirty(); }
        return 'hold';
      }
      // --- טסים עם המטען ---
      const near = mode === 'place', D = Math.hypot(s.x - SITE.x, s.z - SITE.z);
      const h = pend(dt, near ? clamp(0.35 + placeT / 60) : 0); draw(h); chase(s, dt, near);
      const deg = L.a * 57.3;
      if (mode === 'fly') {
        if (deg > 26) { if ((swingT += dt) > 0.4) say('swing', 20); } else swingT = 0;
        const q = dist(s, CRADLE); if (q > 420) say('shuki'); if (q > 1250) say('malki');
        const col = deg > 30 ? '#e5533d' : deg > 16 ? '#f2b33a' : '#5cc87a'; showMeter('load', { label: 'העדשה מתנדנדת', k: clamp(deg / 45), color: col, hint: deg > 26 ? 'S — תאט, ותן לה להירגע' : s.agl < 22 ? 'Shift — תעלה, שלא תיגע בכלום' : '' });
        ringG.material.opacity = D < 700 ? 0.6 + 0.3 * Math.sin(k.t * 4) : 0;
        if (D < 110) { mode = 'place'; st.phase = 'place'; placeT = 0; T.say('near'); k.npc('zeev', { x: SITE.x - 7.5, z: SITE.z + 6.5, h: headingOf(7.5, -6.5) }); if (k.N) k.N.wave('zeev', true); k.dirty(); }
        return 'hold';
      }
      placeT += dt; const lx = L.x - SITE.x, lz = L.z - SITE.z, dd = Math.hypot(lx, lz), hh = L.y - top, slow = Math.hypot(L.vx, L.vz), tol = 1.5 + Math.min(2.2, placeT / 40), ok = dd < tol && hh < 1.5 && slow < 1.6 + placeT / 50;
      ringG.material.opacity = 0.65 + 0.3 * Math.sin(k.t * 5); ringG.material.color.set(dd < tol ? 0x8dffb0 : 0xffd98a);
      // לאן לזוז, ביחס לכיוון של המסוק
      const f = -(lx * fx(s.heading) + lz * fz(s.heading)), r = -(lx * Math.cos(s.heading) + lz * Math.sin(s.heading));
      dgl = dd >= tol ? (Math.abs(f) > Math.abs(r) ? `${f > 0 ? 'קדימה' : 'אחורה'} ${Math.abs(f).toFixed(0)} מ׳` : `${r > 0 ? 'ימינה' : 'שמאלה'} ${Math.abs(r).toFixed(0)} מ׳`) : hh > 1.5 ? `רווח — להוריד ${hh.toFixed(0)} מ׳` : 'תחזיק ככה';
      okT = clamp(okT + (ok ? dt / 0.7 : -dt), 0, 1); showMeter('load', { label: 'מניחים על הטבעת', k: dd < tol ? clamp(1 - hh / 14) : clamp(1 - dd / 60) * 0.5, color: dd < tol ? '#5cc87a' : '#f2b33a', hint: dgl });
      if (D > 260) { mode = 'fly'; k.dirty(); }
      if (okT >= 1) done();
      return 'hold';
    },
    interact() { if (mode !== 'go' || E.pos().vid || !vid || dist(E.pos(), PAD) > 6) return false; return air.enter(vid) === true; },
    target() { if (!booted) return undefined; if (mode === 'go') return { x: PAD.x, z: PAD.z, radius: 3, label: 'המסוק' }; if (mode === 'hook') return { x: CRADLE.x, z: CRADLE.z, radius: 4, label: 'העדשה' }; if (mode === 'fly' || mode === 'place') return { x: SITE.x, z: SITE.z, y: top, radius: 12, label: 'האור השני' }; return null; },
    objective: () => (mode === 'go' ? (E.pos().vid ? 'צא מהרכב (E), ולך אל המסוק' : 'עלה למסוק (E)') : mode === 'hook' ? 'רחף מעל העדשה עד שהחבל מתחבר' : mode === 'fly' ? 'הטס את העדשה אל הגבעה, לאט' : mode === 'place' ? 'הנח את העדשה על הטבעת שבראש המגדל' : 'העדשה במקום'),
    save: () => (PH[mode] ? { m: mode } : mode === 'set' ? { m: 'place' } : null),
    load(d) { if (booted && d.m) resume(d.m); },
    exit() { showMeter('load', null); st.req = undefined; T.hint([], null); if (vid && E.pos().vid === vid) { k.P.exit(true); k.P.teleport(SITE.x + 9.5, SITE.z + 7, headingOf(-9.5, -7)); if (mode === 'done') k.V.despawn(vid); } },
    debug: () => ({ mode, L: { x: L.x, y: L.y, z: L.z, a: L.a }, s: S(), top, site: SITE, cradle: { ...CRADLE, y: yB }, ROPE, LH, hint: dgl }),
  };
}

// ================= על הגבעה: המגדל גמור =================
function topStage(k) {
  const { E, s, st } = k, T = tools(k);
  let on = false, done = false;
  return {
    tick() {
      if (!on) {
        on = true; st.phase = 'top'; k.lock(true); k.cinema(true); T.fade(true, 1);
        const a = 0.6, c = { x: SITE.x + Math.cos(a) * 9.4, z: SITE.z + Math.sin(a) * 9.4 }, at = (r, b) => { const p = { x: SITE.x + Math.cos(a + b) * r, z: SITE.z + Math.sin(a + b) * r }; return { ...p, h: headingOf(c.x - p.x + 0.01, c.z - p.z) }; };
        const me = at(9.2, 0.16); T.stand(me); k.npc('zeev', at(7.9, 0.02)); k.npc('shabtai', at(8.3, -0.18)); k.npc('yoni', at(10.6, -0.02));
        // צילום רחב: המגדל כולו מעליהם
        const g = k.ground(c.x, c.z), wide = { x: SITE.x + Math.cos(a - 0.15) * 22, y: g + 1.5, z: SITE.z + Math.sin(a - 0.15) * 22, lx: SITE.x, ly: g + 5.6, lz: SITE.z, fov: 52 };
        T.hold(wide); k.after(1.0, () => T.fade(false, 700));
        k.after(2.6, () => k.dialogue(s.lines, { wide, shots: { 'm35.17': 'wide', 'm35.20': 'yosef', 'm35.22': 'wide' }, holdCam: true, then() { done = true; } }));
      }
      return done ? 'done' : 'hold';
    },
    target: () => null, objective: () => 'האור השני עומד',
    debug: () => ({ mode: 'top' }),
  };
}
export const STAGES = { m35_sling: seen(slingStage), m35_top: seen(topStage) };
void cyl; void smooth; void lerp;
