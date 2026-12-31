// m36 "כל האורות" (פרק 7, מכונה 125): אין חשמל על הגבעה, אז כל העיר מאירה דרך העדשה בפנסי הרכבים.
//   m36_cars — שישה רכבים עולים בזה אחר זה. חצים מכוונים את הפנסים אל העדשה, F נועל. עם כל רכב האלומה מתחזקת.
//   m36_line — על הגשר של "כוכב הים": שני אורות. שומרים שהעליון יעמוד מעל התחתון, והזרם מושך הצידה.
//   m36_end  — כולם על הגבעה, הלוח שעל הדלת, ואז אור שלישי מצפון: קצר, קצר, ארוך.
// בלי כישלון: פספסו — מנסים שוב; נסחפו אל הסלעים — חוזרים קצת אחורה, וכל פעם קצת יותר קל.
import * as THREE from 'three';
import { clamp, headingOf, wrap, fx, fz } from './ch56_kit.js';
import { mat, box } from '../jobs/fx.js';
import { rocksSteps, seaMaterial, foamMaterial } from './ch4_wreck.js';
import { overlay } from './ch8_kit.js';
import { SITE, TOP, siteY, mute } from './ch7_light2.js';
import { tools, glow, shaft, lerp, smooth, NIGHT, seen } from './st7_kit.js';

const LOW = { x: 196, z: 2050 }; // המגדלור שבאי
const D0 = Math.hypot(LOW.x - SITE.x, LOW.z - SITE.z), DX = (LOW.x - SITE.x) / D0, DZ = (LOW.z - SITE.z) / D0; // מהגבעה אל הים
const LENS_Y = TOP + 1.07, OUT = Math.atan2(-DZ, -DX); // הרכבים עומדים בקשת בצד השני של העדשה
// סוג, זווית בקשת, מרחק, ההיסט ההתחלתי (כיוון, גובה), וכמה המנוע מרעיד
const CARS = [
  { t: 'ambulance', c: '#ffffff', a: 0.314, r: 23, y: 0.3, p: -0.12, w: 0 },
  { t: 'shuki_coupe', alt: 'sport', c: '#e6402e', a: 0.475, r: 22.5, y: -0.36, p: 0.1, w: 0, say: 'c1' },
  { t: 'police', a: 0.635, r: 23, y: 0.42, p: -0.16, w: 0.006, say: 'c2' },
  { t: 'truck', c: '#3f8f4f', a: 0.956, r: 24, y: -0.4, p: 0.14, w: 0.018, say: 'c3' },
  { t: 'firetruck', a: 1.117, r: 24.5, y: 0.46, p: -0.18, w: 0.014 },
  { t: 'gideon_gt', alt: 'sport', c: '#111111', a: 1.29, r: 22, cam: [5, 8, 4.6], y: -0.5, p: 0.2, w: 0.01, say: 'c4' },
  { t: 'minivan', mine: true, c: '#2f6fd0', a: 0.796, r: 22.8, y: 0.42, p: -0.14, w: 0, say: 'mine' }, // הרכב של יוסף, אחרון: נשאר לו רווח באמצע השורה
];
const HAND = [0, 1, 6]; // את אלה מכוון השחקן. האחרים כבר ראו איך, ונדלקים אחד אחרי השני
const slot = (c, extra = 0) => { const a = OUT + c.a, r = c.r + extra, x = SITE.x + Math.cos(a) * r, z = SITE.z + Math.sin(a) * r; return { x, z, h: headingOf(SITE.x - x, SITE.z - z) }; };

// מי שאין לו רכב מאיר מהים (r9): יאכטה, סירת דיג והגלגל הענק. מאותתים להם (F), והם עונים בזה אחר זה. off — מאיפה יוצא האור, מעל המקום
const WHEEL = { x: 880, z: 1452, y: 40, r: 33.4, ang: 0.08 }, SEACAM = { x: 772, y: 5.6, z: 1578, lx: 853, ly: 29, lz: 1473, fov: 56 };
const SEA = [{ t: 'boat_y46', x: 789, z: 1540, h: 0.9, up: 4.4, say: 's_yacht' }, { t: 'boat_f1100', x: 822, z: 1546, h: 2.2, up: 3.2, say: 's_fish' }, { wheel: true, x: WHEEL.x, z: WHEEL.z, up: WHEEL.y, say: 's_wheel' }];
function seaside(k) { // נבנה רק לזמן השוט: שתי סירות, שלוש אלומות, ונורות הגלגל בקריאת ציור אחת
  const { V } = k, G = k.add(new THREE.Group()), L = [], ids = [], H = { x: SITE.x - WHEEL.x, z: SITE.z - WHEEL.z }, D = Math.hypot(H.x, H.z);
  SEA.forEach((q, i) => {
    let v = null; if (q.t) { try { v = V.spawn(q.t, { x: q.x, z: q.z, heading: q.h }, { driver: 'none' }); if (v) { V.setLights(v, true); ids.push(v); } } catch { /* */ } }
    const s = shaft(i === 2 ? 0xffe2a0 : 0xf4f8ff, 0), m = s.material.map, g = glow(i === 2 ? 0xffd890 : 0xffffff, i === 2 ? 64 : 10, 0); s.userData.set({ x: q.x, y: q.up, z: q.z }, { x: q.x + H.x / D * 520, y: q.up + 105 + i * 12, z: q.z + H.z / D * 520 }, i === 2 ? 30 : 15); m.flipY = false; m.needsUpdate = true; /* כאן בהיר ליד המקור ונמוג למרחק */ g.position.set(q.x, q.up, q.z); G.add(s, g); L.push({ s, g, v, q, on: 0, want: 0 });
  });
  const n = 72, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a) * WHEEL.r; P[i * 3] = WHEEL.x - 2.6 - c * Math.sin(WHEEL.ang); P[i * 3 + 1] = WHEEL.y + Math.sin(a) * WHEEL.r; P[i * 3 + 2] = WHEEL.z + c * Math.cos(WHEEL.ang); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); const pm = new THREE.PointsMaterial({ map: L[0].g.material.map, color: 0xffd27a, size: 7, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), bulbs = new THREE.Points(pg, pm); bulbs.frustumCulled = false; bulbs.renderOrder = 6; G.add(bulbs);
  let t = 0; const S = {
    lit(i, now) { L[i].want = 1; if (now) L[i].on = 1; },
    tick(dt) { t += dt; L.forEach((o, i) => { o.on = Math.min(o.want, o.on + dt / 0.7); const e = o.on * (0.92 + 0.08 * Math.sin(t * 5 + i)); o.s.material.opacity = e * 0.42; o.g.material.opacity = e * (i === 2 ? 0.7 : 1); if (i === 2) pm.opacity = Math.max(e, 0); }); },
    dispose() { for (const o of L) for (const u of [...o.s.userData.own, ...o.g.userData.own]) u.dispose(); pg.dispose(); pm.dispose(); G.removeFromParent(); for (const v of ids.splice(0)) if (k.vehicle(v)) V.despawn(v); S.dead = true; },
  };
  k.onDispose(() => { if (!S.dead) S.dispose(); }); return S;
}
const ahead = (E, on) => { try { E.api('city').focus(on ? SEACAM.x + 90 : null, on ? SEACAM.z - 60 : null); } catch { /* */ } }; // הפרטים ליד החוף נבנים מראש, לפני שהמצלמה קופצת לשם

function fleet(k) { // הרכבים שכבר עומדים על הגבעה
  const { V } = k, vids = [];
  const F = {
    vids,
    put(i, extra = 0) { const c = CARS[i], q = slot(c, extra); const sp = (t) => { try { return V.spawn(t, { x: q.x, z: q.z, heading: q.h }, { driver: 'none', color: c.c }); } catch { return null; } }; const v = sp(c.t) || (c.alt && sp(c.alt)) || sp('sedan'); vids[i] = v; if (v) { V.setControls(v, { brake: 1, handbrake: 1 }); V.setLights(v, true); } return v; },
    drop() { const p = k.pos(); for (const v of vids) if (v && k.vehicle(v) && p.vid !== v) V.despawn(v); vids.length = 0; },
  };
  k.onDispose(F.drop);
  return F;
}
function crowd(k, all) { // מי שעומד על הגבעה
  const at = (a, r, look = 0) => { const x = SITE.x + Math.cos(OUT + a) * r, z = SITE.z + Math.sin(OUT + a) * r; return { x, z, h: headingOf(SITE.x - x, SITE.z - z) + look }; };
  k.npc('zeev', at(1.9, 8)); k.npc('shabtai', at(2.15, 8.6));
  if (all) { k.npc('alon', at(-1.35, 9)); k.npc('shuki', at(-1.6, 9.6)); }
  return at;
}

// ערפל על הגבעה: כמה ענני אד רכים שזזים לאט בין הרכבים למגדל. מזג האוויר לבדו נראה רק ממרחק
function fogBank(k, y) {
  const P = [[1.5, 17, 1.6, 17], [0.55, 14, 3.2, 20], [0.95, 9, 6.5, 18], [0.1, 13, 5, 19], [-0.9, 16, 4, 22], [2.3, 15, 3, 20]], L = P.map(([a, r, h, s]) => { const g = k.add(glow(0x8f9cb8, s, 0)); g.material.blending = THREE.NormalBlending; g.scale.set(s * 1.7, s * 0.6, 1); return { g, a: OUT + a, r, h }; });
  let t = 0; return (dt) => { t += dt; L.forEach((m, i) => { const a = m.a + Math.sin(t * 0.05 + i * 1.7) * 0.22; m.g.position.set(SITE.x + Math.cos(a) * m.r, y + m.h + Math.sin(t * 0.13 + i) * 0.5, SITE.z + Math.sin(a) * m.r); m.g.material.opacity = Math.min(1, t / 3) * (0.3 + 0.07 * Math.sin(t * 0.21 + i * 2)); }); };
}

// ================= הפנסים =================
function carsStage(k) {
  const { E, st } = k, T = tools(k);
  let booted = false, mode = 'intro', n = 0, F = null, yB = 0, yaw = 0, pit = 0, t = 0, idle = 0, power = 0, arr = 0, out = null, core = null, hot = 0, last = 9, pocket = null, mist = null;
  let sea = null, sn = 0, west = []; const rays = [];
  const lens = () => ({ x: SITE.x, y: yB + LENS_Y, z: SITE.z });
  function boot() {
    booted = true; NIGHT(E); mute(true); yB = siteY(); F = fleet(k); crowd(k); E.weather('fog'); clear(); k.lock(true); k.cinema(true); T.fade(true, 1);
    const me = { x: SITE.x + Math.cos(OUT + 1.65) * 9, z: SITE.z + Math.sin(OUT + 1.65) * 9 }; T.stand({ ...me, h: headingOf(SITE.x - me.x, SITE.z - me.z) });
    core = k.add(glow(0xfff0c8, 5, 0)); core.position.set(SITE.x, yB + LENS_Y, SITE.z); core.material.depthTest = false; mist = fogBank(k, yB); out = k.add(shaft(0xffe9b8, 0));
    out.userData.set(lens(), { x: SITE.x + DX * 700, y: yB + LENS_Y - 34, z: SITE.z + DZ * 700 }, 34);
    const d = st.stgData; n = d ? clamp(d.n | 0, 0, CARS.length - 1) : 0; for (let i = 0; i < n; i++) { F.put(i); beam(i); lock(i); } power = n / CARS.length;
    st.phase = 'car' + n; k.after(0.5, () => T.fade(false, 500));
    if (d) { T.mark('take'); if (d.sea != null) resumeSea(d); else arrive(); } else { mode = 'intro'; T.say('take', () => arrive()); }
  }
  // הרכב שבא איתו יוסף עומד עכשיו בשורה; מה שחנה על הגבעה עובר לכביש
  function clear() { try { const l = k.V.get(k.P.lastVehicle && k.P.lastVehicle()); if (l && l.kind === 'car') { CARS[6].t = l.type; CARS[6].c = l.color || CARS[6].c; } for (const v of k.V.list().filter((o) => o.kind !== 'boat' && o.kind !== 'air' && Math.hypot(o.x - SITE.x, o.z - SITE.z) < 34)) k.V.respawnNear(v.id, { x: v.x, z: v.z }); } catch { /* */ } }
  function beam(i) { const s1 = k.add(shaft(0xfff2d4, 0)), g = k.add(glow(0xfff6e0, 1.6, 0)); g.position.set(0, -50, 0); rays[i] = { s: s1, g, yaw: 0, pit: 0, end: null }; }
  function lock(i) { const r = rays[i]; r.yaw = r.pit = 0; r.ok = true; place(i, 0, 0, 0.3); }
  // האלומה יוצאת מהחזית של הרכב ופוגעת בעדשה (או עוברת לידה)
  function place(i, y, p, op) {
    const q = slot(CARS[i]), r = rays[i], g = k.ground(q.x, q.z), a = { x: q.x + fx(q.h) * 2.4, y: g + 0.85, z: q.z + fz(q.h) * 2.4 }, L = lens(), D = Math.hypot(L.x - a.x, L.z - a.z), el = Math.atan2(L.y - a.y, D) + p, h = q.h + y, far = Math.abs(y) < 0.05 && Math.abs(p) < 0.05 ? 1 : 1.9;
    const b = { x: a.x + fx(h) * D * far, y: a.y + Math.tan(el) * D * far, z: a.z + fz(h) * D * far }; r.s.userData.set(a, b, 0.42 * far); r.s.material.opacity = op; r.g.position.set(a.x, a.y, a.z); r.g.material.opacity = 0.9;
  }
  function arrive() { // הרכב עולה בשביל ונעמד
    if (n >= CARS.length) { all(); return; }
    mode = 'in'; arr = 0; yaw = CARS[n].y; pit = CARS[n].p; idle = 0; last = 9; F.put(n, 12); beam(n); k.sound('engine'); if (CARS[n].say) k.after(0.5, () => T.say(CARS[n] ? CARS[n].say : '')); k.dirty();
  }
  function shut() {
    k.sound('ding'); lock(n); n++; st.phase = 'car' + n; hot = 1; mode = 'ok'; T.topLine(null); k.dirty(); k.after(HAND.includes(n) && HAND.includes(n - 1) ? 1.5 : 0.9, arrive);
  }
  function all() {
    mode = 'all'; T.topLine(null); k.dirty(); st.phase = 'all';
    ahead(E, true); T.say('all', () => { mode = 'turn'; sn = 0; st.phase = 'sea0'; T.say('sea', toSea); });
    k.after(4.2, () => { const z = k.get('zeev'); if (z) { pocket = k.add(shaft(0xfff2d4, 0.5)); pocket.userData.set({ x: z.x, y: z.y + 1.2, z: z.z }, lens(), 0.25); if (k.N) k.N.point('zeev', true); } k.sound('click'); });
  }
  // ---------- האורות מהים ----------
  function resumeSea(d) { for (; n < CARS.length; n++) { F.put(n); beam(n); lock(n); } sn = clamp(d.sea | 0, 0, SEA.length); ahead(E, true); st.phase = 'sea' + sn; mode = 'turn'; k.after(1.2, toSea); }
  function toSea() { T.mark('sea'); T.blink(() => { sea = seaside(k); for (let i = 0; i < sn; i++) sea.lit(i, true); mode = 'sea'; t = 0; T.hold(SEACAM); k.dirty(); if (sn >= SEA.length) t = 9; }, 420); }
  function answer() { if (mode !== 'sea' || sn >= SEA.length || t < 0.5) return; const i = sn++; t = 0; st.phase = 'sea' + sn; sea.lit(i); k.sound(i === 2 ? 'ding' : 'click'); T.say(SEA[i].say); if (sn >= SEA.length) T.topLine(null); k.dirty(); }
  function home() { // חזרה אל הגבעה: שלוש אלומות נכנסות לעדשה מהמערב
    mode = 'back'; T.blink(() => { sea.dispose(); sea = null; ahead(E, false); const L = lens(), a0 = Math.atan2(WHEEL.z - SITE.z, WHEEL.x - SITE.x); west = [-0.05, 0.045, 0].map((e, i) => { const w = k.add(shaft(i === 2 ? 0xffe2a0 : 0xf4f8ff, 0)); w.userData.set({ x: SITE.x, y: L.y, z: SITE.z }, { x: SITE.x + Math.cos(a0 + e) * 420, y: L.y - 20 + i * 6, z: SITE.z + Math.sin(a0 + e) * 420 }, i === 2 ? 9 : 5); return w; }); mode = 'done1'; t = 0; T.say('sea_end'); }, 420);
  }
  return {
    tick(dt) {
      if (!booted) boot();
      t += dt; mist(dt); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      power = lerp(power, clamp(n / CARS.length + (pocket ? 0.12 : 0), 0, 1.1), dt * 2.5); hot = Math.max(0, hot - dt);
      core.material.opacity = clamp(power * 1.3 + hot * 0.5); core.scale.setScalar(2.5 + power * 7 + hot * 3); out.material.opacity = power * 0.42;
      const L = lens(), wide = () => { const a = OUT + 0.75, r = 37; return { x: SITE.x + Math.cos(a) * r, y: yB + 7.5, z: SITE.z + Math.sin(a) * r, lx: SITE.x, ly: yB + 6.6, lz: SITE.z, fov: 54 }; };
      if (mode === 'sea') { sea.tick(dt); T.hold({ ...SEACAM, y: SEACAM.y + 0.12 * Math.sin(k.t * 0.8) }); if (sn < SEA.length) { T.topLine(`F — אותת אל הים · ${sn} מתוך ${SEA.length}`); if (t > 9) answer(); } else if (t > 2.4 && !k.busy()) home(); return 'hold'; }
      if (mode === 'back') { if (sea) sea.tick(dt); return 'hold'; }
      if (mode === 'intro' || mode === 'all' || mode === 'turn' || mode === 'done1') { for (const [i, w] of west.entries()) w.material.opacity = Math.min(1, t / 1.2) * (i === 2 ? 0.3 : 0.24); if (west.length) core.scale.multiplyScalar(1.35); T.hold(mode === 'intro' ? { ...wide(), fov: 50 } : wide()); if (mode === 'done1' && t > 2.6 && !k.busy()) return 'done'; return 'hold'; }
      const i = Math.min(n, CARS.length - 1), j = mode === 'ok' ? n - 1 : i, c = CARS[j], q = slot(c), g = k.ground(q.x, q.z);
      const [bk, side, up] = c.cam || [11.5, 2.6, 4.4], B = { x: q.x - fx(q.h) * bk + Math.cos(q.h) * side, y: g + up, z: q.z - fz(q.h) * bk + Math.sin(q.h) * side }; T.hold({ ...B, lx: lerp(q.x, L.x, 0.75), ly: lerp(g + 1, L.y, 0.52), lz: lerp(q.z, L.z, 0.75), fov: 58 });
      if (mode === 'in') {
        arr = Math.min(1, arr + dt / 1.5); const e = smooth(arr), p = slot(c, 12 * (1 - e)); if (F.vids[n]) k.V.teleport(F.vids[n], { x: p.x, z: p.z, heading: p.h + yaw * e }); if (arr >= 1) { mode = HAND.includes(n) ? 'aim' : 'auto'; t = 0; if (F.vids[n]) k.V.setControls(F.vids[n], { brake: 1, handbrake: 1 }); k.dirty(); }
      } else if (mode === 'auto') { // מכוון לבד, אחרי שמי שנוהג בו אמר מה שיש לו
        const u = smooth(clamp((t - 0.25) / 0.9)); yaw = c.y * (1 - u); pit = c.p * (1 - u); place(n, yaw, pit, u > 0.95 ? 0.42 : 0.26); if (F.vids[n]) k.V.teleport(F.vids[n], { x: q.x, z: q.z, heading: q.h + yaw });
        core.material.opacity = Math.max(core.material.opacity, 0.3 + u * 0.5); if (u >= 1 && (!k.busy() || t > 5)) { yaw = pit = 0; shut(); }
      } else if (mode === 'aim') {
        const ax = T.axis('x'), ay = T.axis('y'); idle = ax || ay ? Math.min(idle, 20) : idle + dt;
        yaw = clamp(yaw + ax * 0.3 * dt, -0.7, 0.7); pit = clamp(pit + ay * 0.2 * dt, -0.3, 0.34);
        if (idle > 25) { yaw = lerp(yaw, 0, dt * 0.35); pit = lerp(pit, 0, dt * 0.35); }
        const y = yaw + c.w * Math.sin(k.t * 7), p = pit + c.w * 0.7 * Math.sin(k.t * 5.3), ok = hit(y, p); place(n, y, p, ok ? 0.42 : 0.26); rays[n].on = ok;
        if (Math.abs(yaw - last) > 0.012 && F.vids[n]) { last = yaw; const v = k.vehicle(F.vids[n]); if (v) { k.V.teleport(F.vids[n], { x: q.x, z: q.z, heading: q.h + yaw }); k.V.setControls(F.vids[n], { brake: 1, handbrake: 1 }); } }
        core.material.opacity = Math.max(core.material.opacity, ok ? 0.75 + 0.25 * Math.sin(k.t * 9) : 0.3 + 0.12 * Math.sin(k.t * 4)); if (ok) core.scale.setScalar(Math.max(core.scale.x, 4.5));
        T.topLine(ok ? 'האור בתוך העדשה · F נועל' : `חצים: כוון את הפנסים אל העדשה · רכב ${n + 1} מתוך ${CARS.length}`);
        if (idle > 45 && ok) shut();
      }
      return 'hold';
    },
    interact() { if (mode === 'sea') { answer(); return true; } if (mode !== 'aim') return mode === 'in' || mode === 'ok' || mode === 'auto'; if (rays[n].on) shut(); else if (!k.busy()) T.say('miss', null, 12); return true; },
    target: () => null,
    objective: () => (mode === 'sea' && sn < SEA.length ? 'F — אותת אל הים' : /^(turn|sea|back)$/.test(mode) ? `גם הים מאיר · ${sn} מתוך ${SEA.length}` : mode === 'aim' ? 'כוון את הפנסים אל העדשה, ונעל עם F' : mode === 'intro' ? 'הרכבים בדרך אל הגבעה' : mode === 'auto' ? 'כולם מאירים אל העדשה' : `האלומה מתחזקת · ${n} מתוך ${CARS.length}`),
    save: () => (mode === 'intro' ? null : /^(turn|sea|back|done1)$/.test(mode) ? { n: CARS.length - 1, sea: sn } : { n: Math.min(n, CARS.length - 1) }),
    load(d) { if (!booted) return; if (d.sea != null && /^(turn|sea|back|done1)$/.test(mode)) return; n = clamp(d.n | 0, 0, CARS.length - 1); F.drop(); for (const r of rays.splice(0)) { r.s.removeFromParent(); r.g.removeFromParent(); } for (let i = 0; i < n; i++) { F.put(i); beam(i); lock(i); } T.mark('take'); if (d.sea != null) resumeSea(d); else arrive(); },
    exit() { mute(false); ahead(E, false); if (k.N) k.N.point('zeev', false); },
    debug: () => ({ mode, n, sn, yaw, pit, on: !!(rays[n] && rays[n].on) }),
  };
  function hit(y, p) { return Math.abs(y) < 0.05 && Math.abs(p) < 0.05; }
}

// ================= הקו =================
const HB = headingOf(-DX, -DZ), RX = Math.cos(HB), RZ = Math.sin(HB); // הכיוון אל האורות, וימינה
const at = (s, u) => ({ x: LOW.x + DX * s + RX * u, z: LOW.z + DZ * s + RZ * u });
const S0 = 860, S1 = 330, EDGE = 50;
const RK = [[770, 86, 13, 9], [742, -92, 12, 8], [700, 74, 10, 7], [668, -78, 13, 10], [640, 98, 14, 9], [604, -70, 10, 6], [580, 76, 12, 8], [548, -96, 14, 9], [520, 70, 10, 7], [488, -74, 12, 9], [452, 84, 13, 9], [430, -88, 11, 7]].map(([s, u, r, h]) => ({ ...at(s, u), r, h }));
function lineStage(k) {
  const { E, st } = k, T = tools(k);
  let booted = false, mode = 'see', s = S0, u = -14, v = 0, tries = 0, moved = 0, G = null, hi = null, lo = null, hb = null, tt = 0, end = 0, bank = 0, off = 0;
  function boot() {
    booted = true; NIGHT(E); mute(true); k.lock(true); k.cinema(true); T.fade(true, 1);
    G = new THREE.Group(); const TR = E.api('traffic'), away = () => { try { return TR.shipAway ? TR.shipAway('cruise') : null; } catch { return null; } }, sh = away(), src = sh && sh.obj && sh.obj.children[0];
    if (src) { const b = new THREE.Mesh(src.geometry, src.material); b.scale.setScalar(0.62); G.add(b); } else { const w = mat('#f2f2ee', { r: 0.6 }), q = box(15, 8, 88, w); q.position.y = 3; G.add(q); }
    k.every(60, away); k.add(G);
    const it = rocksSteps(RK); k.onTick(() => { if (it.done) return; const t0 = performance.now(); let q = it.next(); while (!q.done && performance.now() - t0 < 4) q = it.next(); if (!q.done) return; it.done = true; const m = new THREE.Mesh(q.value.rocks, seaMaterial()), f = new THREE.Mesh(q.value.foam, foamMaterial()); f.renderOrder = 2; m.userData.own = [q.value.rocks]; f.userData.own = [q.value.foam]; k.add(m); k.add(f); });
    // האור העליון (הגבעה) והתחתון (האי). הגבעה רחוקה יותר ממה שהמצלמה מציירת, אז האור שלה מצויר קרוב, באותו כיוון
    hi = k.add(glow(0xffb040, 60, 1)); hb = k.add(glow(0xff9c30, 200, 0.45)); lo = k.add(glow(0xf4fbff, 14, 1)); lo.position.set(LOW.x, 31, LOW.z);
    const d = st.stgData; if (d) { s = clamp(+d.s || S0, S1 + 40, S0); tries = d.t | 0; T.mark('see'); mode = 'steer'; u = 0; }
    st.phase = 'line'; k.after(0.5, () => T.fade(false, 700)); if (!d) T.say('see', () => { if (mode === 'see') { mode = 'steer'; k.dirty(); } });
  }
  function hit() {
    mode = 'back'; tries++; k.sound('shipHorn'); T.topLine(null); k.dirty();
    k.after(0.5, () => T.blink(() => { s = Math.min(S0, s + 110); u = 0; v = 0; mode = 'steer'; T.say('again', null, 25); k.dirty(); }));
  }
  const push = () => { const q = tt * 0.42; return (Math.sin(q) + 0.55 * Math.sin(q * 1.9 + 1)) * 6.4 * (1 - Math.min(0.45, tries * 0.15)); };
  return {
    tick(dt) {
      if (!booted) boot();
      if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      let ax = 0; const spd = mode === 'see' ? 3 : mode === 'steer' ? 13.5 : mode === 'out' ? 15 : 0;
      if (mode === 'steer') {
        tt += dt; ax = T.axis('x'); if (ax) moved += dt; else if (tries > 1) ax = clamp(-u / 16, -1, 1) * Math.min(1, tries * 0.35); // נסחפו כבר: הקברניט מתחיל להבין לבד
        v = lerp(v, ax * 10.5 + push(), dt * 1.1); u += v * dt;
        if (s < 640) T.say('mid'); if (Math.abs(u) > 24 && !k.busy()) T.say('off', null, 15); if (Math.abs(u) > 36 && !k.busy()) T.say('rock', null, 15);
        const a = Math.abs(u); if (Math.floor(s / 90) !== off) { off = Math.floor(s / 90); st.phase = 'line' + off; }
        T.topLine(a < 11 ? 'אור מעל אור. ככה בדיוק' : `האור התחתון ${u > 0 ? 'משמאל' : 'מימין'}: פנה ${u > 0 ? 'שמאלה ←' : 'ימינה →'}`);
        if (a > EDGE + Math.min(12, tries * 4)) hit(); else if (s <= S1) { mode = 'out'; end = 0; T.topLine(null); k.sound('shipHorn'); k.after(1.8, () => k.sound('horn')); k.after(2.3, () => k.sound('horn')); T.say('out', () => { end = Math.max(end, 5); }); k.dirty(); }
      } else if (mode === 'out') { end += dt; v = lerp(v, 0, dt); u = lerp(u, 0, dt * 0.4); if ((end > 6.4 && !k.busy()) || end > 14) return 'done'; }
      s -= spd * dt * (mode === 'out' ? 0.4 : 1); bank = lerp(bank, clamp(v * 0.006, -0.06, 0.06), dt * 2);
      const p = at(s, u), h = HB + clamp(v * 0.012, -0.12, 0.12) + 0.0, y = 0.4 * Math.sin(k.t * 0.8); G.position.set(p.x, y, p.z); G.rotation.set(0.006 * Math.sin(k.t * 0.8), -h, -bank, 'YXZ');
      // המצלמה: על הגשר, מעל החרטום, מסתכלת תמיד אל האורות
      const c = { x: p.x - fx(h) * 24, y: 27.5 + y, z: p.z - fz(h) * 24 }, dl = Math.hypot(LOW.x - c.x, LOW.z - c.z), dh = dl + D0, a0 = headingOf(LOW.x - c.x, LOW.z - c.z);
      const hd = a0 + u * (1 / dl - 1 / dh) * 1.7, Q = 900, el = Math.atan2(31 - c.y, dl) + 0.046; hi.position.set(c.x + fx(hd) * Q, c.y + Math.tan(el) * Q, c.z + fz(hd) * Q); hb.position.copy(hi.position);
      T.hold({ x: c.x, y: c.y, z: c.z, lx: c.x + fx(HB) * 100, ly: c.y - 7.4, lz: c.z + fz(HB) * 100, fov: 36 });
      const pulse = 0.85 + 0.15 * Math.sin(k.t * 2.2); hi.material.opacity = pulse; lo.scale.setScalar(dl * 0.034); hi.scale.setScalar(Q * 0.034); hb.scale.setScalar(Q * 0.11);
      return 'hold';
    },
    interact: () => true, target: () => null,
    objective: () => (mode === 'out' ? '"כוכב הים" עברה את הסלעים' : 'שמור את האור העליון בדיוק מעל התחתון'),
    save: () => (mode === 'see' ? null : { s: Math.round(Math.max(S1 + 40, s)), t: tries }),
    load(d) { if (!booted) return; s = clamp(+d.s || S0, S1 + 40, S0); tries = d.t | 0; u = v = 0; T.mark('see'); mode = 'steer'; k.dirty(); },
    exit() { mute(false); },
    debug: () => ({ mode, s, u, v, tries }),
  };
}

// ================= על הגבעה, והאור השלישי =================
export const NORTH = { x: 2283, y: 92, z: -379 }; // מאחורי הרכס, בכיוון כפר הנשר (1330, -912) — לשם נוסעים בפרק 8
const LONELY = [0, 0, 1]; // קצר, קצר, ארוך: "לבד", אותה מילה מ-m32
function endStage(k) {
  const { E, s, st } = k, T = tools(k);
  let on = false, mode = 'hill', done = false, t = 0, b = null, bb = null, view = null, lit = 0, F = null;
  function boot() {
    on = true; NIGHT(E); E.weather('clear'); k.lock(true); k.cinema(true); T.fade(true, 1); st.phase = 'hill';
    F = fleet(k); for (let i = 0; i < CARS.length; i++) F.put(i, 6);
    const a = 0.6, P = (r, q) => { const x = SITE.x + Math.cos(a + q) * r, z = SITE.z + Math.sin(a + q) * r; return { x, z }; }, c = P(8.2, 0.1), who = (r, q) => { const p = P(r, q); return { ...p, h: headingOf(c.x - p.x + 0.01, c.z - p.z) }; };
    T.stand(who(6.4, 0.34)); k.npc('gideon', who(7.0, 0.1)); k.npc('zeev', who(6.7, -0.16)); k.npc('mayor', who(9.4, 0.36)); k.npc('ch7_ins', who(9.9, 0.18), { look: 'man' }); k.npc('yoni', who(10.1, -0.02)); k.npc('nahum', who(9.5, -0.2));
    const g = k.ground(c.x, c.z), w = P(17.5, -0.05); view = { x: w.x, y: g + 2.1, z: w.z, lx: SITE.x + Math.cos(a) * 3, ly: g + 3.2, lz: SITE.z + Math.sin(a) * 3, fov: 50 }; // הקבוצה מעל הכתובית, והמגדל מאחוריה
    const pa = 1.02, pl = { x: SITE.x + Math.cos(pa) * 5.7, y: siteY() + 2.0, z: SITE.z + Math.sin(pa) * 5.7, lx: SITE.x + Math.cos(pa) * 3.95, ly: siteY() + 1.93, lz: SITE.z + Math.sin(pa) * 3.95, fov: 44 };
    T.hold(view); k.after(0.9, () => T.fade(false, 700));
    k.after(1.4, () => { for (const q of [0, 0.35, 0.6, 1.1]) k.after(q, () => k.sound('horn')); });
    k.after(2.8, () => k.dialogue(s.lines, { alias: { client: 'ch7_ins' }, wide: view, holdCam: true, shots: { 'm36.28': pl, 'm36.29': pl }, then: north }));
  }
  function north() {
    mode = 'turn'; k.dirty(); st.phase = 'north'; k.dialogue(T.lines('call'), { holdCam: true, wide: view, shots: { 'm36.31': 'close' }, then() { T.blink(() => {
      mode = 'scope'; t = 0; b = k.add(glow(0xffe2a0, 26, 0)); bb = k.add(glow(0xffd080, 90, 0)); b.position.set(NORTH.x, NORTH.y, NORTH.z); bb.position.copy(b.position);
      // צללית הרכס: האור מציץ בדיוק מעליו
      const sh = new THREE.Shape(); sh.moveTo(-600, -900); for (let i = 0; i <= 48; i++) { const x = -600 + i * 25, d = Math.abs(x) / 600; sh.lineTo(x, -7 + 46 * Math.min(1, d * 1.7) + 7 * Math.sin(i * 1.7) * Math.min(1, d * 6) + 4 * Math.sin(i * 4.1) * Math.min(1, d * 6)); } sh.lineTo(600, -900);
      const rd = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0x060b1c, fog: false, side: THREE.DoubleSide })); rd.position.set(lerp(3600, NORTH.x, 0.7), lerp(192, NORTH.y, 0.7), lerp(360, NORTH.z, 0.7)); rd.rotation.y = Math.atan2(3600 - NORTH.x, 360 - NORTH.z); rd.userData.free = true; k.add(rd);
      k.after(7.4, () => k.dialogue(T.lines('third'), { cam: false, then() { T.fade(true, 600); k.after(0.8, () => { done = true; }); } }));
    }); } });
  }
  return {
    tick(dt) {
      if (!on) boot();
      t += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      if (mode === 'scope') {
        // ההבהוב חוזר שוב ושוב
        let q = (t - 1.2) % 4.4; lit = 0; if (t > 1.2) for (const x of LONELY) { const L = x ? 0.9 : 0.26; if (q >= 0 && q < L) lit = 1; q -= L + 0.38; }
        b.material.opacity = lerp(b.material.opacity, lit, dt * 22); bb.material.opacity = b.material.opacity * 0.5;
        const c = { x: 3600, y: 192, z: 360 }, e = smooth(clamp(t / 5)); T.hold({ ...c, lx: NORTH.x + Math.sin(k.t * 0.7) * 3, ly: NORTH.y + 12 + Math.cos(k.t * 0.5) * 2, lz: NORTH.z, fov: lerp(26, 13, e) }); overlay('scope', clamp(t / 0.5, 0.06, 1));
      }
      return done ? 'done' : 'hold';
    },
    target: () => null, objective: () => (mode === 'scope' ? 'מאחורי הרכס, איפה שהמפה ריקה' : 'על הגבעה, עם כולם'),
    exit() { overlay(null); },
    debug: () => ({ mode, t, lit }),
  };
}
export const STAGES = { m36_cars: seen(carsStage), m36_line: seen(lineStage), m36_end: seen(endStage) };
void wrap;
