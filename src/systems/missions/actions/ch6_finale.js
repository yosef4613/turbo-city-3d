// הסיום של m30: המגדלור נדלק, והאור עובר על העיר — כל דמות אומרת את השורה שלה במקום שלה, כשהאור מגיע אליה. "שלנו.", ואז העיר המוארת.
// העיר והדמויות מצוירות סביב השחקן, לכן יוסף (מוסתר) עובר יחד עם המצלמה, והאלומה שחוצה את המסך מכסה כל חיתוך.
//   const f = finale(k, { L, crowd, cliff, lines, credits, fw });  f.tick(dt) → true כשהרצף נגמר (ואז הצילום האחרון ממשיך מאחורי הכתוביות)
//   f.skip() — קפיצה לסוף · f.end() — הכול חוזר: יוסף ליד המגדלור, המצלמה, הממשק. מותר לקרוא כמה פעמים
import * as THREE from 'three';
import { rel, headingOf, clamp, ease } from './ch56_kit.js';
import { TOWER } from './ch56_lighthouse.js';
import { makeSong } from '../../audio/lib/songs.js';

// מנשה (30.15) — הראשון שהאלומה נוגעת בו. נקודת החיבור היחידה: placeMenashe(E) של ch8_home.js מחזירה
// { chair:{x,y,z,h}, cam:{x,y,z,lx,ly,lz,fov} } — מחזירים כאן את התשובה שלה, ו-clearMenashe() נקראת ב-menasheOff. null — הצילום החלופי, על הצוק
export function menasheSpot(E) { void E; return null; }
export function menasheOff() {}

export function finale(k, { L, crowd, cliff, lines, credits, fw }) {
  const { E, P, N } = k, R = E.api('render'), A = E.api('audio'), U = E.api('ui');
  const poi = (id) => E.api('world').poi(id), y = (x, z) => { const g = E.api('world').raycastGround(x, z); return Number.isFinite(g) ? g : k.ground(x, z); }; // כולל מזח ורציף
  const TOP = L.F + 29.3; // גובה הפנס
  const lineOf = (id) => lines.find((l) => l.id === id);
  let i = -1, t = 0, said = false, spoke = false, over = false, ended = false, cutT = -1, dolly = null, show = null, onGallery = false, music = null;

  // ---- אור האלומה: פס חם שעובר על המסך בחיתוך, וזוהר שנשאר רגע על הדמות ----
  const veil = document.createElement('div'), glow = document.createElement('div');
  veil.style.cssText = 'position:fixed;top:-10%;bottom:-10%;left:-60%;width:220%;pointer-events:none;opacity:0;z-index:5;will-change:transform,opacity;background:linear-gradient(100deg,rgba(255,236,180,0) 22%,rgba(255,236,180,.75) 38%,#fffaf0 46%,#fffaf0 54%,rgba(255,236,180,.75) 62%,rgba(255,236,180,0) 78%)';
  glow.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;z-index:4;background:radial-gradient(90% 90% at 50% 40%,rgba(255,226,150,.55),rgba(255,214,120,.16) 60%,rgba(255,214,120,0));mix-blend-mode:screen';
  document.body.append(glow, veil);
  const SWEEP = 0.9; // משך המעבר; החיתוך באמצע
  function sweep(dt) {
    if (cutT < 0) { glow.style.opacity = String(Math.max(0, (Number(glow.style.opacity) || 0) - dt * 0.42)); return; }
    cutT += dt;
    const u = clamp(cutT / SWEEP, 0, 1);
    veil.style.opacity = String(Math.min(1, Math.sin(u * Math.PI) * 1.9));
    veil.style.transform = `translateX(${((0.5 - u) * 62).toFixed(1)}%)`;
    if (u >= 1) { cutT = -1; veil.style.opacity = '0'; }
  }

  // ---- האלומה בשמיים: קורה ארוכה שעוברת מעל המקום (האלומה של העיר קצרה — 260 מ') ----
  const ray = (() => {
    const g = new THREE.CylinderGeometry(17, 2, 760, 18, 1, true).translate(0, 380, 0).rotateZ(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let j = 0; j < p.count; j++) { const q = 1 - clamp(p.getX(j) / 760, 0, 1); c[j * 3] = q; c[j * 3 + 1] = q * 0.93; c[j * 3 + 2] = q * 0.72; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.userData.free = true; m.userData.shadow = false; m.visible = false; m.frustumCulled = false;
    const star = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3cf, fog: false }));
    star.userData.free = true; star.userData.shadow = false; m.add(star);
    return k.add(m);
  })();
  let rayA = 0, rayB = 0;
  // מקור הקורה — בכיוון המגדלור, עד 420 מ' מהמקום ובגובה h; עוברת מ-side אחד לשני בזמן השורה
  function aimRay(at, h, spread = 0.5, far = 420) {
    const dx = TOWER.x - at.x, dz = TOWER.z - at.z, d = Math.hypot(dx, dz) || 1, r = Math.min(far, d);
    ray.position.set(at.x + (dx / d) * r, h, at.z + (dz / d) * r);
    const a = Math.atan2(dz, -dx); rayA = a - spread; rayB = a + spread * 0.55; ray.visible = d > 150;
  }

  // ---- הצילומים ----
  const go = (x, z, h = 0) => { P.setHidden(true); P.teleport(x, z, h); E.api('traffic').clearArea(x, z, 26); };
  const move = (a, b, sec) => { if (dolly) dolly.stop(); dolly = k.dolly(a, b, sec); };
  const at = (o, r, f, h, r2, f2, h2, fov) => { const a = rel(o, r, f), b = rel(o, r2, f2), g = y(o.x, o.z); return { x: a.x, y: g + h, z: a.z, lx: b.x, ly: g + h2, lz: b.z, fov }; };
  const person = (id, o, look) => { k.npc(id, o); if (look) k.look(id, look); };
  const lamp = { x: TOWER.x, y: TOP, z: TOWER.z };
  // דמות במקום שלה: נקודה o (h — לאן פונה), מצלמה מתקרבת לאט מולה
  const portrait = (id, o, side = 1, far = 3.6, up = 1.6) => {
    go(o.x - Math.sin(o.h) * 5, o.z + Math.cos(o.h) * 5);
    person(id, o, { x: o.x + Math.sin(o.h) * 30 - side * 8, y: y(o.x, o.z) + 7, z: o.z - Math.cos(o.h) * 30 });
    move(at(o, side * 0.4 * far, far, 1.55, -side * 0.6, 0, up, 50), at(o, side * 1.05, 2.5, 1.55, -side * 0.45, 0, 1.55, 44), 7);
    aimRay(o, y(o.x, o.z) + 46);
    k.after(1.6, () => { if (N && N.get(id)) N.gesture(id, 'open', 2); });
  };
  const SHOTS = [
    { // ההדלקה, מבחוץ: חושך, שנייה של שקט, ואז האור
      sec: 7.4, go() {
        go(cliff.x, cliff.z, -Math.PI / 2); P.setHidden(true);
        const g = y(236, 2058);
        move({ x: 243, y: g + 2.2, z: 2063, lx: 197, ly: L.F + 17, lz: 2050, fov: 60 }, { x: 236, y: g + 4.5, z: 2060, lx: 196, ly: L.F + 20.5, lz: 2050, fov: 58 }, 6.5);
        crowd.cheer = 0.05;
        k.after(1.7, () => { light(); glow.style.opacity = '1'; crowd.cheer = 1; A.play('cheer', { volume: 1 }); k.sound('shipHorn'); });
      },
    },
    { // מנשה: על המרפסת של יוסף, מול המגדלור — או על הצוק
      line: 'm30.15', sec: 3, go() {
        const m = menasheSpot(E);
        if (m && m.chair) { go(m.chair.x, m.chair.z); person('menashe', { ...m.chair, state: 'sit' }, null); const c = m.cam; move(c, { ...c, fov: (c.fov || 44) * 0.86 }, 8); aimRay(m.chair, m.chair.y + 40); return; }
        const o = { x: 210.6, z: 2048.7, h: -Math.PI / 2 }; // ברחבה הפנויה, הקהל מאחוריו
        go(cliff.x, cliff.z, -Math.PI / 2);
        person('menashe', o, lamp);
        move(at(o, 1.3, 2.4, 1.35, -0.3, 0, 1.5, 44), at(o, 0.8, 1.7, 1.45, -0.18, 0, 1.55, 40), 7);
      },
    },
    { // הגשר התלוי והמפרץ — הקול של ריבי
      line: 'm30.16', sec: 4, go() {
        const b = poi('river_bridge_suspension');
        go(b.x - 60, b.z + 75);
        move({ x: b.x + 118, y: 34, z: b.z + 62, lx: b.x - 40, ly: 12, lz: b.z - 14, fov: 54 }, { x: b.x + 86, y: 27, z: b.z + 84, lx: b.x - 60, ly: 13, lz: b.z - 10, fov: 52 }, 9);
        aimRay({ x: b.x - 60, z: b.z }, 44, 0.42, 780);
      },
    },
    { // הכיכר: שמואל בתוך הקהל
      line: 'm30.17', sec: 3, go() {
        const o = { x: 1952, z: 1737, h: headingOf(-0.95, 0.3) }, g = rel(o, 0, -4);
        crowd.clear(); crowd.face = null; crowd.cheer = 1;
        for (let n = 0; n < 54; n++) { const r = (((n * 37) % 54) / 54 - 0.5) * 17, f = -1.5 - ((n * 23) % 54) / 54 * 12, q = rel(o, r, f); if (Math.hypot(r, f) > 1.7) crowd.add({ x: q.x, z: q.z, h: o.h + (((n * 13) % 7) - 3) * 0.08 }); }
        void g; portrait('shmuel', o, 1);
      },
    },
    { line: 'm30.18', sec: 3, go() { const o = { x: 920, z: 1185.5, h: Math.PI / 2 + 0.35 }; crowd.clear(); portrait('nahum', o, -1); } }, // המרינה: נחום על המזח, והמגדלור באופק מאחוריו
    { line: 'm30.19', sec: 3, go() { crowd.clear(); portrait('yaakov', { x: 1300, z: 2801, h: Math.PI / 2 }, 1, 3.8, 2.1); } }, // הנמל: יעקב, המנופים והמכולות
    { line: 'm30.20', sec: 3, go() { portrait('zeev', { x: 1409, z: 2181, h: -0.25 }, 1, 5.6, 2.1); } }, // המוסך: זאב
    { // "שלנו." — יוסף במרפסת המגדלור, והעיר מולו
      line: 'm30.21', sec: 4.4, go() {
        ray.visible = false; crowd.clear();
        P.teleport(cliff.x, cliff.z, Math.PI / 2); P.setHidden(false); onGallery = true;
        // מתוך חדר הפנס, מאחורי הגב שלו: הכתפיים, המעקה, והעיר (מבחוץ ההילה של הפנס שורפת את התמונה)
        const Y = L.F + 27.9;
        move({ x: TOWER.x + 1.75, y: Y + 2.0, z: 2051.7, lx: TOWER.x + 9, ly: Y + 0.75, lz: 2049.2, fov: 58 }, { x: TOWER.x + 2.3, y: Y + 1.8, z: 2050.9, lx: TOWER.x + 9, ly: Y + 0.95, lz: 2049.4, fov: 52 }, 7);
      },
    },
    { // העיר כולה, מאחורי המגדלור, ורק עכשיו הזיקוקים. נמשך גם מאחורי הכתוביות
      sec: credits ? 3.4 : 9, go() {
        const a = { x: 70, y: 78, z: 2128, lx: 420, ly: 14, lz: 2010, fov: 52 }, b = { x: 40, y: 104, z: 2010, lx: 420, ly: 12, lz: 2030, fov: 50 };
        move(a, b, credits ? 62 : 14);
        if (show) show.stop();
        if (fw) show = fw.show(70, { sites: [{ x: 640, z: 1880 }, { x: 700, z: 2140 }, { x: 560, z: 1760 }, { x: 880, z: 2000 }], y: [90, 170], size: 2.2, rate: 0.9, finale: 5 });
      },
    },
  ];

  function light() { if (!E.flag('lighthouse_lit')) E.setFlag('lighthouse_lit', true); }
  function next() {
    cutT = 0; // החיתוך עצמו כשהאור מכסה את המסך
    k.after(SWEEP * 0.5, () => {
      if (ended) return;
      i = Math.min(i + 1, SHOTS.length - 1); t = 0; said = spoke = false;
      glow.style.opacity = i ? '0.85' : '0';
      if (i > 0) { for (const id of ['gideon', 'mayor', 'alon', 'shuki', 'yoni', 'shabtai']) k.gone(id); L.root.visible = false; } // עזבנו את הצוק: לא מציירים מה שלא רואים
      if (i > 1) k.gone('menashe');
      for (const [n, id] of [[3, 'shmuel'], [4, 'nahum'], [5, 'yaakov'], [6, 'zeev']]) if (n !== i) k.gone(id);
      if (i === 2) menasheOff();
      onGallery = false;
      SHOTS[i].go();
      k.alive();
    });
  }
  try { music = A.placeMusic ? A.placeMusic('m30-finale', { spec: makeSong('classic', 30, 140), volume: 0 }) : null; if (music) A.musicVolume('m30-finale', 0.55); } catch { music = null; }
  next();

  const F = {
    shot: () => i,
    jump(n) { i = n - 1; over = false; next(); }, // לבדיקות: ישר לצילום
    tick(dt) {
      if (ended) return true;
      sweep(dt);
      t += dt;
      if (ray.visible) ray.rotation.y = rayA + (rayB - rayA) * ease(clamp(t / 6.5, 0, 1));
      if (onGallery) P.puppet({ x: TOWER.x + 4.5, y: L.F + 27.9, z: 2050, heading: Math.PI / 2, speed: 0, run: 0, seat: 0, climb: 0, visible: true });
      if (i < 0 || cutT >= 0) return over;
      const s = SHOTS[i];
      if (s.line && !said && t > 0.35) {
        said = true;
        const l = lineOf(s.line), id = l.char, g = l.char;
        if (N && N.get(g)) N.talk(id, true);
        k.say([l], 'scene', () => { spoke = true; if (N && N.get(g)) N.talk(id, false); k.alive(); });
      }
      if (t > s.sec && (!s.line || spoke) && (!s.line || (s.tail = (s.tail || 0) + dt) > 0.7)) { if (i < SHOTS.length - 1) next(); else over = true; }
      return over;
    },
    skip() {
      if (ended || over) return;
      light();
      for (const id of ['menashe', 'shmuel', 'nahum', 'yaakov', 'zeev']) k.gone(id);
      onGallery = false; P.puppet(null); ray.visible = false; veil.style.opacity = glow.style.opacity = '0'; cutT = -1; crowd.clear();
      P.setHidden(true); P.teleport(cliff.x, cliff.z, Math.PI / 2);
      if (i !== SHOTS.length - 1) { i = SHOTS.length - 1; t = 0; SHOTS[i].go(); }
      over = true;
    },
    end() {
      if (ended) return;
      ended = true;
      if (i >= 0) light();
      if (dolly) dolly.stop();
      if (show) show.stop();
      veil.remove(); glow.remove();
      if (music) { try { A.stopMusic('m30-finale'); } catch { /* */ } }
      menasheOff(); L.root.visible = true;
      P.puppet(null); P.setHidden(false);
      U.fade(true, 0);
      P.teleport(246, 2051.3, -Math.PI / 2); // על הדרך, כשהמגדלור הדולק כולו מולו
      k.cam(null);
      setTimeout(() => U.fade(false, 900), 250);
    },
  };
  void R;
  return F;
}
