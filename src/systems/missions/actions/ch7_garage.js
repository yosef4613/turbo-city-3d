// משימות המוסך g2–g5 (מכונה 60; התסריט: docs/v2/growth_home_script.md, הנתונים: data/story/missions_growth.json).
// סוגי השלבים: grow (סרטון בנייה — כללי לכל שלב של המוסך) · g_scene (סצנה מבוימת) · g_fix (עבודה בהחזקת F, ואז סצנה) ·
//   g_load / g_haul (מעמיסים / נוסעים ופורקים, מטען אמיתי שנשאר ברכב בין השלבים) · g_chase (המשאית עם הארגז) · g_tow (הגרר והאמבולנס) ·
//   g_convoy (השיירה והשלט שעף) · g_gate (הכניסה למתחם) · g_exit (כלי טורבו יוצאים) · g_parade (הצי יוצא לקריאות) · g_finale (התצפית).
// כל שלב בונה בעצמו את מה שהוא צריך (טעינה באמצע המשימה מתחילה ממנו), ומשחרר ב-exit מצלמה, שליטה ומסך.
import * as THREE from 'three';
import { oldFrame } from '../../growth/frames.js';
import { carSlotFor } from '../jobs/delivery.js';
import {
  REAL, D, clamp, lerp, smooth, fwdX, fwdZ, headingOf, wrap, KEY, rel, gy, P, V, N, quiet, sfx, lock, cine, dip,
  createCam, shotOf, Boxes, plate, txt, disposeTree, TURBO, world as world0, createSeq, walk, scene, lane, along, createConvoy, createCrowd, putLogo,
} from './ch7_kit.js';

// העולם של המשימה. ב-g2 התא של המתקן ריק מהרגע הראשון שהעולם נבנה, בכל שלב: גם אחרי שמירה וטעינה באמצע, וגם בשלב בלי set
const world = (M, E) => { const W = world0(M, E); if (M.id === 'g2') hideLift(W, E); return W; };

// ---------- המגרשים: נקודת אפס וכיוון (u ימינה, v אל הרחוב) מהנתונים של growth ----------
const BRANCH = { x: 2640, z: 1400, h: Math.PI / 2 };
export function site(E, n) {
  if (n <= 2) { const f = oldFrame(); return { x: f.cx, z: f.cz, h: f.h }; }
  if (n === 3) return { ...BRANCH };
  const L = quiet(() => E.api('growth').lot()) || { x: 1640, z: 3020, heading: 0 };
  return { x: L.x, z: L.z, h: L.heading || 0, w: L.w || 140, d: L.d || 90 };
}
// מקום בנתונים: {site, u, v, turn} · {x, z, h} · מזהה מקום
function spot(E, a) {
  if (!a) return null;
  if (a.site) { const f = site(E, a.site), q = rel(f, a.u, a.v); return { ...q, h: f.h + (a.turn || 0) }; }
  if (typeof a === 'object' && Number.isFinite(a.x)) return { x: a.x, z: a.z, h: a.h || 0 };
  const s = REAL.sidewalkNear(E, a, 2.4); return s ? { x: s.x, z: s.z, h: s.h } : null;
}
// הרצפה של בניין: הקרקע הגבוהה במלבן + הרמה (כמו world3d)
function floorY(E, f, u0, v0, u1, v1, up = 0.07) { let y = -1e9; for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [(u0 + u1) / 2, (v0 + v1) / 2]]) { const q = rel(f, u, v); y = Math.max(y, E.api('world').heightAt(q.x, q.z) || 0); } return y + up; }
const growthRoot = (E) => quiet(() => E.api('render').scene().getObjectByName('growth')) || null;
const flag = (E, k, v) => { const A = E.api('missions'); return v === undefined ? A.flag(k) : A.setFlag(k, v); };
const setTod = (E, h, day) => quiet(() => E.api('core').setTime(h, day));
// השעה שאליה הסרטון עובר כבר עברה היום — זה מחר (בלי זה: הסניף נבנה ביום שלישי בערב, ונגמר ביום שלישי בבוקר)
const dayFor = (E, h) => quiet(() => { const t = E.api('core').time(); return h < t.tod - 0.01 ? t.day + 1 : t.day; });
const tod = (E) => { const t = quiet(() => E.api('core').time()); return t && Number.isFinite(t.tod) ? t.tod : 12; };
const nis = (n) => '₪' + new Intl.NumberFormat('he-IL').format(n);
const route = (E, a, b) => { const net = E.env().net, p = net.count ? net.route(a, b) : null; return p && p.length > 1 ? p : [[a.x, a.z], [b.x, b.z]]; };
// מסלול יציאה: הנקודות במגרש, ואז הנתיב הימני עד היעד
function wayOut(E, f, uv, dest) { const pts = uv.map(([u, v]) => { const q = rel(f, u, v); return [q.x, q.z]; }), e = pts[pts.length - 1]; const r = lane(route(E, { x: e[0], z: e[1] }, dest), 2.5).filter((q) => Math.hypot(q[0] - e[0], q[1] - e[1]) > 7); return pts.concat(r); }
const atSite = (f, u, v, turn = 0) => { const q = rel(f, u, v); return { x: q.x, z: q.z, heading: f.h + turn }; };

// ==================== grow: סרטון הבנייה ====================
// {type:'grow', stage:n, hours:[מ, עד], done, refundBy} — אתר עם מנוף ופועלים, השמש זזה, הבניין עולה מהקרקע. F מדלג.
// השלב נפתח כאן (growth.story). מי שכבר קנה אותו — בלי בנייה: מקבל בחזרה את המחיר, ורואה את הבניין לרגע.
const FILM = {
  2: { box: [2.6, -18.4, 17.6, -0.6], H: 5.2, crane: [20.5, -15.5, 17], A: [[-6, 5.4, 14, 10, 2.2, -8, 54], [2, 6.4, 14.6, 10, 2.4, -8, 50]], B: [[17.5, 1.3, 7.5, 9, 3.6, -8, 58], [14, 1.8, 8.6, 9, 3.4, -8, 54]], C: [[3, 6.4, 14, 10, 2.6, -6, 54], [9.5, 3.1, 12.6, 10, 3.1, -4, 50]] },
  3: { box: [-17, -25, 17, -1], H: 8.8, crane: [21, -20, 26], A: [[-30, 12, 30, 0, 3, -12, 55], [-16, 17, 33, 0, 3, -12, 52]], B: [[14, 2.4, 13, -4, 6, -10, 60], [6, 3, 15, -4, 6, -10, 56]], C: [[-20, 13, 24, -1, 4, -10, 56], [-3, 5.6, 25, -1, 4.6, -8, 54]] },
  4: { box: [-66, -42, 60, -14], H: 10, crane: [13, -46, 38], more: [[-62, -4, 30, 0.8], [-24, -47, 34, 2.4], [52, -4, 28, -1.2]], A: [[-66, 30, 64, -4, 2, -20, 55], [-30, 40, 74, -4, 2, -20, 52]], B: [[-50, 5, 14, -20, 7, -28, 58], [-34, 7, 16, -14, 7, -28, 56]], C: [[-40, 22, 52, 0, 4, -20, 58], [-3, 14, 60, -3, 5, -20, 56]] },
  5: { box: [18, -42, 58, -18], H: 32, crane: [66, -38, 46], more: [[10, -46, 40, 1.2]], tower: true, A: [[0, 5, 34, 38, 12, -30, 58], [-6, 12, 40, 38, 16, -30, 55]], B: [[84, 26, 10, 38, 18, -30, 55], [76, 40, 20, 38, 24, -30, 55]], C: [[-24, 9, 46, 30, 16, -28, 58], [-34, 20, 62, 24, 14, -28, 55]] },
};
function rig(E, f, o, y0) {
  const [u0, v0, u1, v1] = o.box, H = o.H, root = new THREE.Group(), G = new THREE.Group(); root.name = 'ch7-rig';
  root.position.set(f.x, y0, f.z); root.rotation.y = -f.h; root.userData.at = { x: f.x, z: f.z }; root.add(G);
  // המקומי: x = u, z = -v. פיגום סביב החזית והצדדים
  const S = new Boxes(), step = Math.max(2.4, (u1 - u0) / 14), lv = Math.max(2, Math.round(H / 2.2));
  const wallRow = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / step)); for (let i = 0; i <= n; i++) S.add(0.09, H + 1.2, 0.09, ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n, '#9aa4ab'); for (let k = 1; k <= lv; k++) { const y = (H * k) / lv; S.beam(ax, y, az, bx, y, bz, 0.08, '#c9a24a'); if (k % 2) S.add(Math.abs(bx - ax) > Math.abs(bz - az) ? L : 0.7, 0.07, Math.abs(bx - ax) > Math.abs(bz - az) ? 0.7 : L, (ax + bx) / 2, y - 0.1, (az + bz) / 2, '#a8814c'); } };
  const pad = 0.9; wallRow(u0 - pad, -v1 - pad, u1 + pad, -v1 - pad); wallRow(u0 - pad, -v1 - pad, u0 - pad, -v0); wallRow(u1 + pad, -v1 - pad, u1 + pad, -v0);
  // מה שמחזיקים בו עיניים של ילד: ערימות לבנים, שקי מלט, קורות
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3 - (i % 2); k++) S.add(1.3, 0.42, 0.9, u0 + 1.4 + i * 1.9, k * 0.44, -v1 - 3.4, k % 2 ? '#b5654a' : '#a4553d');
  for (let i = 0; i < 4; i++) S.add(4.2, 0.18, 0.18, u1 - 3.4, 0.1 + i * 0.2, -v1 - 3.2 + (i % 2) * 0.3, '#8f979c');
  G.add(S.mesh());
  // מנוף: תורן, זרוע מסתובבת, כבל ומשא
  const [cu, cv, CH] = o.crane, C = new Boxes(), J = new Boxes(), jib = new THREE.Group(), load = new THREE.Group(), reach = Math.min(30, Math.max(14, Math.hypot(cu - (u0 + u1) / 2, cv - (v0 + v1) / 2) * 1.05));
  for (let y = 0; y < CH; y += 2.4) { for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) C.add(0.14, 2.4, 0.14, cu + a, y, -cv + b, '#e8a51c'); C.beam(cu - 0.6, y, -cv - 0.6, cu + 0.6, y + 2.4, -cv - 0.6, 0.09, '#e8a51c'); C.beam(cu + 0.6, y, -cv + 0.6, cu - 0.6, y + 2.4, -cv + 0.6, 0.09, '#e8a51c'); C.add(1.4, 0.12, 1.4, cu, y, -cv, '#d08f10'); }
  C.add(3, 0.5, 3, cu, 0, -cv, '#8a8f94');
  J.add(0.9, 0.9, reach, 0, 0, -reach / 2, '#e8a51c'); J.add(0.9, 1, 7, 0, 0, 3.5, '#e8a51c'); J.add(2, 1.5, 2, 0, -0.4, 6, '#7d858d'); J.add(1.6, 1.9, 1.6, 0, -1.9, -0.4, '#f1f1ee'); J.add(1.64, 0.8, 1.64, 0, -1.2, -0.4, '#24384a'); J.add(0.3, 3.4, 0.3, 0, 0.9, 0, '#e8a51c'); J.beam(0, 4.2, 0, 0, 0.9, -reach * 0.8, 0.06, '#2b2b2b'); J.beam(0, 4.2, 0, 0, 0.9, 6, 0.06, '#2b2b2b');
  jib.position.set(cu, CH, -cv); jib.add(J.mesh()); G.add(C.mesh(), jib);
  const cab = new Boxes().add(0.05, 1, 0.05, 0, -1, 0, '#1d1d1f').mesh(), bm = new Boxes().add(4.6, 0.34, 0.34, 0, -0.34, 0, '#c8312b').beam(-1.8, 0, 0, 0, 1.3, 0, 0.04, '#222222').beam(1.8, 0, 0, 0, 1.3, 0, 0.04, '#222222').mesh();
  load.add(cab, bm); load.position.set(0, 0, -reach * 0.86); jib.add(load);
  // עוד מנופים במגרש גדול (אותה גאומטריה)
  const extra = []; for (const [a, b, H2, w] of o.more || []) { const g = new THREE.Group(), t2 = new THREE.Mesh(G.children[1].geometry, G.children[1].material); t2.scale.y = H2 / CH; t2.position.set(a - cu, 0, -(b - cv)); const j2 = new THREE.Group(); j2.add(new THREE.Mesh(jib.children[0].geometry, jib.children[0].material)); const l2 = new THREE.Mesh(bm.geometry, bm.material), c2 = new THREE.Mesh(cab.geometry, cab.material); c2.scale.y = 9; l2.position.set(0, -10.3, -reach * 0.7); c2.position.set(0, 0, -reach * 0.7); j2.add(l2, c2); j2.position.set(a, H2, -b); g.add(t2, j2); G.add(g); extra.push([j2, w]); }
  // פועלים (סרבל, קסדה) עם פטיש
  const men = [];
  for (let i = 0; i < 5; i++) {
    const b = new Boxes(), a = new Boxes(), g = new THREE.Group(), arm = new THREE.Group(), c = i % 2 ? '#e06a1a' : '#2d5f8a';
    for (const s of [-0.1, 0.1]) b.add(0.15, 0.85, 0.17, s, 0, 0, '#2a303a'); b.add(0.42, 0.62, 0.25, 0, 0.84, 0, c).add(0.43, 0.08, 0.26, 0, 1.1, 0, '#e8f06a').add(0.2, 0.25, 0.22, 0, 1.5, 0, '#c99673').add(0.29, 0.12, 0.32, 0, 1.7, 0, '#f5b700').add(0.11, 0.55, 0.12, -0.27, 0.88, 0, c);
    a.add(0.11, 0.55, 0.12, 0, -0.55, 0, c).add(0.05, 0.05, 0.4, 0, -0.6, -0.2, '#7a5a34').add(0.09, 0.09, 0.16, 0, -0.62, -0.4, '#5a6066');
    arm.position.set(0.27, 1.42, 0); arm.add(a.mesh()); g.add(b.mesh(), arm);
    const k = (i + 0.5) / 5, up = i % 2 ? Math.max(0, (H * (lv > 2 ? 1 : 1)) / lv - 0.03) : 0;
    g.position.set(lerp(u0 + 1, u1 - 1, k), up, -v1 - (up ? 0.95 : 2.1 + (i % 3) * 0.5)); g.rotation.y = i % 2 ? Math.PI : Math.PI + (i - 2) * 0.35; G.add(g); men.push([arm, i * 1.3, 5.5 + (i % 3)]);
  }
  let t = 0;
  return {
    root, sink: 0,
    frame(dt) { t += dt; jib.rotation.y = -0.3 + Math.sin(t * 0.45) * 0.95 + Math.atan2(cu - (u0 + u1) / 2, -(cv - (v0 + v1) / 2)) + Math.PI; const L = 4 + (Math.sin(t * 0.7) * 0.5 + 0.5) * (CH - H - 3); cab.scale.y = L; bm.position.y = -L - 1.3; bm.rotation.y = Math.sin(t * 0.6) * 0.5; for (const [j2, w] of extra) j2.rotation.y = w + Math.sin(t * 0.35 + w) * 1.1; for (const [a, o2, w] of men) a.rotation.x = -1.5 + Math.abs(Math.sin(t * w + o2)) * 1.1; G.children[0].position.y = -this.sink * (H + 2); for (const m of G.children) if (m !== G.children[0]) m.visible = this.sink < 0.6; },
    dispose() { disposeTree(root); },
  };
}
// המגדל של שלב 5 עולה קומה אחרי קומה (גוף זמני, מעט רחב מהמגדל של העולם)
function towerFilm(E, f, y0) {
  const g = new THREE.Group(), fl = []; g.position.set(f.x, y0, f.z); g.rotation.y = -f.h;
  for (let i = 0; i < 8; i++) { const b = new Boxes().add(40.4, 3.5, 24.4, 38, 0.3, 30, i % 2 ? '#8fb9d2' : '#9cc4da').add(40.8, 0.4, 24.8, 38, 0, 30, '#e8ecee').add(40.9, 0.16, 24.9, 38, 0.06, 30, '#f5b700'); for (let u = 20; u < 58; u += 4) b.add(0.3, 3.6, 0.3, u, 0.3, 17.6, '#1f4f7a'); const m = b.mesh(); m.position.y = i * 4; g.add(m); fl.push(m); }
  return { g, set(k) { const n = k * 8; fl.forEach((m, i) => { const q = clamp(n - i); m.visible = q > 0.01; m.scale.y = Math.max(0.02, smooth(q)); }); }, dispose() { disposeTree(g); } };
}
export const grow = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = world(M, E), G = E.api('growth'), n = s.stage, f = site(E, n), o = FILM[n];
    const S = (quiet(() => G.stages()) || []).find((x) => x.id === n) || {};
    st.had = (quiet(() => G.stage()) || 1) >= n; st.W = W;
    // כבר קנה לבד — הכסף חוזר (פעם אחת). בנייה ששולמה ועוד לא נגמרה — growth מחזיר בעצמו
    const paidNow = !st.had && S.building;
    if (st.had && S.price > 0 && !flag(E, 'growth_story_' + n)) { flag(E, 'growth_story_' + n, true); E.api('economy').add(S.price, 'mission:' + M.id + ':refund'); st.note = S.price; } else if (paidNow) st.note = S.price;
    const y0 = floorY(E, f, ...o.box), cam = (st.cam = createCam(E)), h0 = s.hours ? s.hours[0] : tod(E), h1 = s.hours ? s.hours[1] : h0;
    let T = 0; let film = null, root = null, fr = null;
    st.day = s.hours ? dayFor(E, h0) : undefined;
    const sun = (k) => { if (s.hours) setTod(E, lerp(h0, h1, clamp(k)), st.day); };
    const say = () => { if (st.note) E.notify(`${s.refundBy || 'זאב'} מחזיר לך את מה ששילמת: ${nis(st.note)}`, { kind: 'ok', urgent: true, ms: 5000 }); if (s.done) E.notify(s.done, { kind: 'ok', urgent: true, ms: 4000 }); };
    const setK = (k) => { root = growthRoot(E); if (!root || o.tower) return; root.scale.y = k; root.position.y = y0 * (1 - k); };
    const move = (c, sec) => cam.go(shotOf(E, { ...f, y: y0 }, c[0]), shotOf(E, { ...f, y: y0 }, c[1]), sec);
    st.open = () => { if (st.opened) return; st.opened = true; if (!st.had) { const was = quiet(() => G.stage()) || 1; quiet(() => G.story(n, 1)); for (let k = was + 1; k <= n; k++) flag(E, 'growth_story_' + k, true); } }; // הסיפור נתן — אין מה להחזיר
    st.finish = () => { setK(1); if (st.rig) { st.rig.dispose(); st.rig = null; } if (film) { film.dispose(); film = null; } if (fr) { fr(); fr = null; } };
    const ready = (b) => { const i = quiet(() => G.site()); return !!(i && (b ? i.build === n : i.stage >= n && !i.build)); };
    lock(E, true); cine(true); dip(E, true, 250);
    // הרכב החונה של יוסף לא מסתיר את המגרש (שלב 2 — ליד המדרכה של המוסך)
    if (n === 2) { const c = rel(f, 9, 7), id = V(E).nearest(c.x, c.z, 13, (v) => v.driver !== 'ai'); if (id) st.carAside = () => { const q = atSite(f, -13, 6.4, Math.PI / 2); V(E).teleport(id, q); }; }
    const beats = [{ min: 0.35, start() { if (E.pos().vid) quiet(() => V(E).setControls(E.pos().vid, { brake: 1, handbrake: 1 })); } }];
    const still = shotOf(E, { ...f, y: y0 }, o.C[1]); // אותה זווית לפני הבנייה ואחריה
    if (!st.had) beats.push(
      { min: 2.3, max: s.waitTalk ? 30 : 2.3, until: () => !s.waitTalk || !E.busy(M), /* waitTalk — המגרש הריק נשאר עד שהשיחה נגמרת (g3: "אין שם עדיין סניף") */ start() { if (st.carAside) st.carAside(); sun(0); cam.hold(still); dip(E, false, 350); } },
      { min: 0.25, start() { dip(E, true, 160); } },
      { min: 0.3, max: 6, until: () => ready(true), start() { sun(0); quiet(() => G.story(n, 0.12)); st.rig = rig(E, f, o, y0); W.root.add(st.rig.root); if (o.tower) { film = towerFilm(E, f, y0); film.set(0); W.root.add(film.g); } fr = W.frame((dt) => { if (st.rig) st.rig.frame(dt); }); move(o.A, 3.0); }, end() { dip(E, false, 220); } },
      { min: 2.7, start() { sfx(E, 'clank', 0.6); }, tick(dt, t) { sun(t / 2.7 * 0.34); if (film) film.set(t / 2.7 * 0.4); if ((T += dt) > 0.75) { T = 0; sfx(E, 'clank', 0.35); } } },
      { min: 0.25, start() { dip(E, true, 160); } },
      { min: 2.6, start() { quiet(() => G.story(n, 0.62)); move(o.B, 2.8); dip(E, false, 220); }, tick(dt, t) { sun(0.34 + t / 2.6 * 0.3); if (film) film.set(0.4 + t / 2.6 * 0.6); if ((T += dt) > 0.6) { T = 0; sfx(E, 'clank', 0.35); } } },
      { min: 0.25, start() { dip(E, true, 160); } });
    beats.push(
      { min: 0.2, max: 6, until: () => ready(false), start() { st.open(); move(o.C, 3); if (!st.had) setK(0.03); else sun(1); if (o.tower && film) film.set(1); }, end() { dip(E, false, 260); sfx(E, 'whoosh', 0.5); if (W.mem.siteSign) { disposeTree(W.mem.siteSign); W.mem.siteSign = null; } } },
      { min: st.had ? 3.4 : 5.6, start() { if (n === 2) st.neon = neon(E, f, y0); }, tick(dt, t) {
        if (!st.had) { const k = smooth(t / 2.3); setK(Math.max(0.03, k)); if (st.rig) st.rig.sink = smooth((t - 1.9) / 1.5); sun(0.64 + t / 4.6 * 0.36); if (film && t > 0.1) { film.dispose(); film = null; } }
        if (st.neon) st.neon.tick(t - (st.had ? 0.4 : 2.9)); if (st.heli) st.heli(t); }, end() { say(); } },
      { min: 0.3, start() { dip(E, true, 250); } });
    if (o.tower && !st.had) st.heli = heli(E, W, f, y0);
    st.seq = createSeq(beats);
  },
  tick(M, s, st, E, dt) { if (st.skip) return 'done'; st.cam.tick(dt); return st.seq.tick(dt) ? 'done' : null; },
  interact(M, s, st) { st.skip = true; return true; },
  target: () => null,
  objective: (M, s) => s.objective + ` · ${KEY()} — דלג`,
  exit(M, s, st, E) {
    // דילוג / סוף: השלב נפתח ונשאר פתוח. יציאה מהמשימה באמצע (הפסקה, טעינה) — מסתירים את אתר הבנייה
    if (st.skip || (st.seq && st.seq.done)) { st.open(); if (s.hours) setTod(E, s.hours[1], st.day); if (st.skip && st.note) E.notify(`${s.refundBy || 'זאב'} מחזיר לך את מה ששילמת: ${nis(st.note)}`, { kind: 'ok', urgent: true, ms: 5000 }); } else if (!st.opened) quiet(() => E.api('growth').story(s.stage, null));
    if (st.finish) st.finish(); if (st.W.mem.siteSign && st.opened) { disposeTree(st.W.mem.siteSign); st.W.mem.siteSign = null; } if (st.neon) st.neon.dispose(); if (st.heliOff) st.heliOff();
    if (st.cam) st.cam.end(); cine(false); lock(E, false); if (!s.cutTo) dip(E, false, 450);
  },
};
// שלט הניאון של האולם: מהבהב שלוש פעמים, ונדלק
function neon(E, f, y0) {
  const g = new THREE.Group(), b = new Boxes().add(9.1, 1.02, 0.05, 0, 0, 0, '#0c1016').mesh(true), q = rel(f, 10.1, 0.1); g.add(b); g.position.set(q.x, y0 + 4.5, q.z); g.rotation.y = -f.h;
  E.api('render').add(g); let was = true;
  const ON = [[0, 0.16], [0.42, 0.56], [0.86, 1.06], [1.42, 99]];
  return { tick(t) { const on = ON.some(([a, c]) => t >= a && t < c); b.visible = !on; if (on !== !was) { was = !on; if (on) sfx(E, t > 1.4 ? 'ding' : 'clank', 0.45); } }, dispose() { quiet(() => E.api('render').remove(g)); disposeTree(g); } };
}
// המסוק נוחת על הגג (שלב 5)
function heli(E, W, f, y0) {
  const g = new THREE.Group(), q = rel(f, 38, -30); const b = new Boxes().add(1.8, 1.7, 4.2, 0, 0.9, 0, '#f5b700').add(1.6, 1.1, 1.4, 0, 1.15, -1.7, '#2a3b4a').add(0.35, 0.4, 4.2, 0, 1.4, 3.6, '#f5b700').add(0.1, 1.2, 0.5, 0.25, 1.5, 5.6, '#0a141d').add(0.1, 0.1, 3.6, -0.75, 0, 0, '#30343a').add(0.1, 0.1, 3.6, 0.75, 0, 0, '#30343a').add(1.84, 0.25, 1.2, 0, 1.05, 0, '#0a141d'); const r = new Boxes().add(0.3, 0.06, 11, 0, 0, 0, '#25282c').add(11, 0.06, 0.3, 0, 0, 0, '#25282c').mesh(); r.position.y = 2.9; g.add(b.mesh(), r); g.scale.setScalar(1.5); W.root.add(g); g.visible = false;
  const off = W.frame((dt) => { r.rotation.y += dt * 22; });
  const top = y0 + 32.5;
  return (t) => { if (t < 0) return; g.visible = t < 5; const k = smooth(t / 4.4); g.position.set(lerp(q.x - 46, q.x + 1, k), top + (1 - k) * 26 + 0.6, lerp(q.z + 60, q.z + 1, k)); g.rotation.set(0.1 * (1 - k), lerp(-2.4, -0.7, k), 0.12 * (1 - k)); if (t >= 4.9) { off(); g.visible = false; } };
}

// ==================== g_scene: סצנה ====================
function sceneSpec(E, s) { const c = s.scene || {}; return { ...c, at: spot(E, c.at) || (() => { const p = E.pos(); return { x: p.x, z: p.z, h: p.heading || 0 }; })() }; }
const g_scene = {
  wantsInteract: () => false,
  enter(M, s, st, E) {
    st.W = world(M, E); st.at = sceneSpec(E, s).at; st.phase = 'go'; st.req = null;
    if (s.time) E.setTimeOfDay(s.time);
    if (SETS[s.set]) SETS[s.set](M, s, st, E);
    st.near = s.near || 14;
    if (D(E.pos(), st.at) <= st.near) st.fast = !!s.after; // ממשיכים ישר מהשלב הקודם
  },
  tick(M, s, st, E, dt) {
    if (st.setTick) st.setTick(dt);
    if (st.phase === 'go') {
      const p = E.pos(); if (s.rider) { st.rider = s.rider; rideAlong(st, E); } rideSay(M, s, st, E, dt, st.at); if (D(p, st.at) < 45) keepOut(E);
      if (D(p, st.at) > st.near) { st.req = !p.vid && D(p, st.at) > 160 ? { vehicle: true } : null; return null; }
      if (p.vid && !s.inCar) { if (s.after || st.fast) { quiet(() => P(E).exit()); } st.req = { foot: true }; return null; }
      if (E.busy(M) && (st.wait = (st.wait || 0) + dt) < 9) return null; // שורות קודמות נגמרות קודם
      st.phase = 'play'; st.req = null;
      if (s.give) { const c = REAL.rt(E); st.prop = REAL.spawnProp(c, s.give.prop.kind, s.give.prop); c.held.set(st.prop, s.give.from); }
      const lines = s.lines || [];
      st.sc = scene(M, E, st.W, { ...sceneSpec(E, s), kind: s.kind }, lines, { onLine: (l, k) => { const a = l.act || {}; if (st.passAt != null && k > st.passAt) grab(st, E); if (a.give) st.passAt = k; if (a.sfx) sfx(E, a.sfx, 0.8); if (st.onLine) st.onLine(l, k); } });
      dip(E, true, 160); st.t = 0; return null;
    }
    if (st.t != null) { st.t += dt; if (st.t < 0.25) return null; if (!st.on) { st.on = true; st.sc.start(); dip(E, false, 260); } }
    if (st.sc.tick(dt)) { if (st.passAt != null) grab(st, E); return 'done'; }
    return null;
  },
  target: (M, s, st, E) => (st.phase === 'go' && D(E.pos(), st.at) > st.near ? { x: st.at.x, z: st.at.z, radius: st.near, label: s.where || '' } : null),
  objective: (M, s, st, E) => (st.phase === 'go' ? (D(E.pos(), st.at) > 90 && s.where ? `חזור אל ${s.where}` : s.objective) : listen(s) + ` · ${KEY()} — הלאה`),
  exit(M, s, st, E) { if (st.sc && st.on) st.sc.stop(); if (st.setEnd) st.setEnd(); if (st.prop) { const c = REAL.rt(E); c.held.delete(st.prop); if (c.hand === st.prop) c.hand = null; REAL.setPose(E, null, { prop: null }); REAL.dropProp(c, st.prop); st.prop = null; } if (st.phase === 'play') { cine(false); lock(E, false); dip(E, false, 300); } },
};
// בזמן השיחה עצמה כבר לא "גש אל זאב"
function listen(s) { return /^(גש|סע|דבר|העמס|חזור)/.test(s.objective || '') ? 'הקשב לשיחה' : s.objective; }
// החפץ עובר ליד של יוסף
function grab(st, E) { st.passAt = null; if (!st.prop) return; const c = REAL.rt(E); c.held.delete(st.prop); c.hand = st.prop; REAL.setPose(E, 'carrySmall', { prop: st.prop.group }); }

// ==================== מה שמרכיבים / תולים (g_fix) ====================
const BUILD = {
  // שלט "בבנייה" על שני עמודים: ננעץ באדמה
  site_sign() { const g = new THREE.Group(), b = new Boxes().add(0.1, 1.9, 0.1, -0.85, -0.45, 0, '#6d4f2e').add(0.1, 1.9, 0.1, 0.85, -0.45, 0, '#6d4f2e').add(2.0, 0.95, 0.05, 0, 0.72, -0.04, '#5a3a22').mesh(), q = plate(1.9, 0.85, (c, W, H) => { c.fillStyle = '#f5b700'; c.fillRect(0, 0, W, H); c.fillStyle = '#0d2238'; for (let i = -1; i < 14; i++) { c.beginPath(); c.moveTo(i * 60, H); c.lineTo(i * 60 + 30, H); c.lineTo(i * 60 + 60, H * 0.86); c.lineTo(i * 60 + 30, H * 0.86); c.fill(); } txt(c, 'בבנייה', W / 2, H * 0.33, H * 0.4, '#0d2238'); txt(c, 'המוסך של טורבו גדל', W / 2, H * 0.68, H * 0.15, '#0d2238', 700); }); q.position.set(0, 1.2, 0.0); g.add(b, q); return { group: g, h: 1.3, set(k) { g.position.y = g.userData.y + 0.55 * (1 - Math.floor(k * 5) / 5) - 0.02; g.rotation.x = Math.sin(k * 40) * 0.012 * (k < 1 ? 1 : 0); } }; },
  // מתקן ההרמה: שני העמודים (שוכבים לאחור) מזדקפים, הזרועות נכנסות אליהם, ובסוף הקורה והלוח
  lift() { const g = new THREE.Group(), arms = new THREE.Group(), b = new Boxes(), c = new Boxes(), posts = []; for (const s of [-1, 1]) { const po = new THREE.Group(); po.add(new Boxes().add(0.32, 3.6, 0.5, 0, 0, 0, '#d9b52c').add(0.42, 0.12, 0.6, 0, 3.6, 0, '#3a3f44').mesh()); po.position.set(s * 1.45, 0, 0); g.add(po); posts.push(po); b.add(0.3, 0.3, 0.5, s * 1.05, 0.08, 0, '#3a3f44'); b.beam(s * 1.05, 0.2, -0.1, s * 0.62, 0.2, -1.3, 0.13, '#d9b52c').beam(s * 1.05, 0.2, 0.1, s * 0.62, 0.2, 1.3, 0.13, '#d9b52c'); for (const z of [-1.3, 1.3]) b.add(0.26, 0.1, 0.26, s * 0.62, 0.24, z, '#1d1f22'); c.add(0.36, 0.7, 0.2, s * 1.45, 1.1, 0.36, '#c8312b').add(0.1, 0.1, 0.05, s * 1.45, 1.6, 0.48, '#4cd17b'); } c.add(2.9, 0.1, 0.24, 0, 3.72, 0, '#3a3f44'); arms.add(b.mesh()); const top = c.mesh(); g.add(arms, top); return { group: g, h: 1.4, arms, set(k) { posts.forEach((p, i) => { const q = smooth(clamp((k - i * 0.22) / 0.24)); p.rotation.x = -(1 - q) * 1.48; p.position.y = (1 - q) * 0.25; }); const a = clamp((k - 0.46) / 0.34); arms.visible = k > 0.46; arms.position.set(0, (1 - a) * 0.9, 0); arms.rotation.y = 0; top.visible = k > 0.84; } }; },
  // שלט על הקיר: עולה מהרצפה אל מקומו
  wall_sign(o) { const g = new THREE.Group(), w = o.w || 3, h = o.hh || 0.9, up = o.up || 2.5, old = !!o.old, b = new Boxes().add(w + 0.14, h + 0.14, 0.06, 0, -0.07, -0.05, old ? '#4a2f1a' : '#0a141d').mesh(), q = plate(w, h, (c, W, H) => { c.fillStyle = old ? '#5a3a22' : '#0d2238'; c.fillRect(0, 0, W, H); if (old) for (let i = 0; i < 22; i++) { c.fillStyle = `rgba(30,16,6,${0.08 + (i % 4) * 0.03})`; c.fillRect(0, (i * H) / 22, W, 2); } c.strokeStyle = old ? '#d9a55a' : '#62c8f4'; c.lineWidth = H * 0.05; c.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H * 0.86); txt(c, o.text, W / 2, H * (o.sub ? 0.4 : 0.52), H * 0.42, old ? '#f3dca6' : '#f5b700', 900, W - H * 0.32); if (o.sub) txt(c, o.sub, W / 2, H * 0.76, H * 0.16, '#ffffff', 700, W - H * 0.32); }, { glow: old ? 0.12 : 0.35 }); q.position.y = h / 2; g.add(b, q); return { group: g, h: up, set(k) { const e = smooth(k / 0.85); g.position.y = g.userData.y + lerp(0.05, up, e); g.rotation.z = (1 - clamp(k / 0.92)) * 0.1 * Math.sin(k * 22); } }; },
  // הסרט
  ribbon() { const p = REAL.spawnProp; void p; const g = new THREE.Group(), po = new Boxes(), hs = []; for (const x of [-2.2, 2.2]) po.add(0.12, 1.15, 0.12, x, 0, 0, '#c9a227').add(0.5, 0.08, 0.5, x, 0, 0, '#8a6a1a').add(0.2, 0.16, 0.2, x, 1.15, 0, '#f5d060'); g.add(po.mesh()); for (const s of [-1, 1]) { const v = new THREE.Group(), r = new Boxes().add(2.2, 0.2, 0.02, -s * 1.1, -0.1, 0, '#d0202a').mesh(); v.position.set(s * 2.2, 1.02, 0); v.add(r); g.add(v); hs.push([v, s]); } const bow = new Boxes().add(0.34, 0.34, 0.06, 0, -0.17, 0, '#e8303a').add(0.5, 0.16, 0.05, 0, -0.08, 0.02, '#f0505a').mesh(); bow.position.set(0, 1.02, 0.02); g.add(bow); return { group: g, h: 1.0, set(k) { const a = clamp((k - 0.8) / 0.2); for (const [v, s] of hs) v.rotation.z = s * smooth(a) * 1.35; bow.position.y = 1.02 - smooth(a) * 0.95; } }; },
};
// עובדים בחוץ ליד המוסך (מגרש, העמסה, פריקה) — הדלת לא מכניסה בטעות (g2: מי שהלך לאורך הקיר נכנס, והסצנה התנגנה בלעדיו)
function keepOut(E) { quiet(() => { const I = E.api('growth').interior(); if (I && !I.inside() && I.holdDoor) I.holdDoor('קודם מסיימים כאן'); }); }
const g_fix = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.W = world(M, E); st.phase = 'walk'; st.req = null; st.holdSec = s.seconds || 4; st.prog = 0;
    if (SETS[s.set]) SETS[s.set](M, s, st, E);
    const at = (st.at = spot(E, s.at)), b = (st.b = BUILD[s.build](s.prop || {})), y = (Number.isFinite(at.y) ? at.y : st.y != null ? st.y : gy(E, at.x, at.z));
    st.W.root.add(b.group); b.group.position.set(at.x, y, at.z); b.group.userData.y = y; b.group.rotation.y = Math.PI - at.h; b.set(0);
    const w = s.stand || [0, 0.95]; st.stand = rel(at, w[0], w[1]);
    if (s.prop && s.prop.keep) st.keep = true;
    st.helpers = s.helpers || []; st.up = false;
  },
  tick(M, s, st, E, dt) {
    if (st.setTick) st.setTick(dt);
    const c = REAL.rt(E), p = E.pos(); if (p.vid) st.car = p.vid;
    if (st.phase === 'after') { if (st.sc) { if (st.sc.tick(dt)) return 'done'; return null; } return (st.t += dt) > (s.hold || 0.6) ? 'done' : null; }
    // העוזרים עומדים ליד
    if (!st.up && D(p, st.at) < 45) { st.up = true; st.helpers.forEach((q) => { const w = rel(st.at, q.at[0], q.at[1]); st.W.npc(q.char, { ...w, h: headingOf(st.at.x - w.x, st.at.z - w.z) }); quiet(() => N(E).lookAt(q.char, st.at.x, gy(E, st.at.x, st.at.z) + 1, st.at.z)); }); }
    const near = D(p, st.stand) <= 2;
    if (D(p, st.stand) < 45) keepOut(E);
    st.phase = near ? 'work' : 'walk'; if (!near) rideSay(M, s, st, E, dt, st.at);
    st.req = p.vid && D(p, st.stand) < 42 ? { foot: true } : !p.vid && D(p, st.stand) > 160 ? { vehicle: true } : null;
    if (st.holding) REAL.setMark(c, null); else REAL.setMark(c, st.stand.x, st.stand.z, 1.5);
    const f = { x: st.at.x, z: st.at.z, y: st.b.group.userData.y + st.b.h };
    const fin = REAL.holdTick(M, s, st, E, dt, near, { seconds: st.holdSec, label: s.label || 'מרכיב…', pose: s.pose || 'work', focus: f, camDist: s.camDist, onProgress(k) { st.b.set(k); if (s.beat && Math.floor(k * s.beat) !== st.bk) { st.bk = Math.floor(k * s.beat); sfx(E, s.sfx || 'clank', 0.45); } if (st.onK) st.onK(k); } });
    if (!fin) return null;
    st.b.set(1); st.fixed = true; if (s.build === 'site_sign') st.W.mem.siteSign = st.b.group; REAL.act(M, s, E, 'install', { kind: s.build }); REAL.setMark(c, null);
    if (s.done) E.notify(s.done, { kind: 'ok', urgent: true });
    st.phase = 'after'; st.t = 0; st.req = null; if (st.onFixed) st.onFixed();
    // הרכב שבו הגיע יוסף זז הצידה מהבמה
    if (s.parkCar && st.car && V(E).get(st.car)) { const q = spot(E, s.parkCar); E.makeRoom(q, st.car); V(E).teleport(st.car, { x: q.x, z: q.z, heading: q.h }); }
    if (s.lines && s.lines.length) { st.sc = scene(M, E, st.W, { ...sceneSpec(E, s), kind: s.kind }, s.lines, { onLine: (l, k) => { if (l.act && l.act.sfx) sfx(E, l.act.sfx, 0.8); if (st.onLine) st.onLine(l, k); } }); st.sc.start(); }
    return null;
  },
  interact(M, s, st, E) { return st.phase === 'work' || st.phase === 'walk' ? (D(E.pos(), st.stand) <= 2 ? REAL.holdStart(M, s, st, E) : false) : false; },
  target: (M, s, st, E) => (st.phase === 'after' || D(E.pos(), st.stand) <= 2 ? null : { x: st.stand.x, z: st.stand.z, radius: D(E.pos(), st.stand) > 42 ? 20 : 1.5, label: s.where || '' }),
  objective(M, s, st, E) { if (st.phase === 'after') return s.lines ? s.objective + ` · ${KEY()} — הלאה` : s.objective; return REAL.holdObjective(st, D(E.pos(), st.stand) > 2 ? (D(E.pos(), st.stand) > 40 ? s.objective : `לך אל ${s.where || 'המקום'}`) : null, s.label || 'הרכב'); },
  exit(M, s, st, E) { REAL.holdEnd(st, E, true); if (st.sc) st.sc.stop(); if (st.setEnd) st.setEnd(); const n = N(E); for (const q of st.helpers || []) { if (n) quiet(() => n.talk(q.char, false)); if (!s.helpersStay) st.W.gone(q.char); } if (!st.fixed && st.b) disposeTree(st.b.group); REAL.setMark(REAL.rt(E), null); },
};

// ==================== מטען אמיתי: מרימים, מעמיסים, פורקים ומניחים ====================
// W.mem.cargo = [{spec, p, state:'shop'|'carry'|'car'|'placed', vid}] — נשאר בין השלבים; בטעינה נבנה מחדש ברכב
function mkItem(E, spec, at) { const c = REAL.rt(E), p = REAL.spawnProp(c, spec.kind || 'parcel', spec, at || undefined); return { spec, p, state: at ? 'shop' : 'new', vid: null }; }
const cargoOf = (W) => W.mem.cargo || (W.mem.cargo = []);
function intoCar(W, E, it, vid) {
  const c = REAL.rt(E), obj = quiet(() => V(E).object3d(vid)), k = cargoOf(W).filter((q) => q.vid === vid && q !== it).length, sl = carSlotFor(E, vid, k, 3, { size: it.p.size });
  REAL.letGo(E, c, it.p); it.p.pulse = false; quiet(() => it.p.glow(0));
  const roof = it.spec.roof && obj ? (V(E).spec(V(E).get(vid).type) || {}).h || 1.6 : null;
  if (obj) { if (roof) { obj.add(it.p.group); it.p.group.position.set(0, roof + 0.06, it.spec.roof === true ? 0.4 : it.spec.roof); it.p.group.rotation.set(-Math.PI / 2, 0, 0); } else REAL.stow(it.p.group, obj, sl, k % 2 ? 0.12 : -0.08); } else { c.root.add(it.p.group); it.p.group.visible = false; }
  it.p.state = 'car'; it.state = 'car'; it.vid = vid; if (c.hand === it.p) c.hand = null;
  if (!cargoOf(W).includes(it)) cargoOf(W).push(it);
}
// הארגזים צריכים להיות ברכב (המשך משימה שנשמרה, או הרכב נהרס): מופיעים ברכב שיוסף נכנס אליו
function ensureCargo(W, E, specs, vid) {
  const have = cargoOf(W); W.mem.cargo = have.filter((q) => q.p.group.parent && (q.state !== 'car' || V(E).get(q.vid)));
  for (const sp of specs) if (!W.mem.cargo.some((q) => q.spec.id === sp.id)) { const it = mkItem(E, sp, null); intoCar(W, E, it, vid); }
}
// מרימים את items (state 'shop') ומעמיסים לרכב vid() (או לרכב הקרוב של יוסף)
function loader(M, s, st, E, W, items, o = {}) {
  // אין שום רכב בסביבה (אחרי טעינה, או שהרכב נהרס) — טנדר של טורבו מחכה ליד המדרכה
  const spare = () => { const p = E.pos(), v = W.mem.spare && V(E).get(W.mem.spare); if (v && (v.damage || 0) < 0.95 && D(v, p) < 60) return v.id || W.mem.spare; if (p.vid) return p.vid; const r = REAL.roadNear(E, p) || p, h = r.heading || 0, q = rel({ x: r.x, z: r.z, h }, 3.2, 3); W.mem.spare = W.car('pickup', { x: q.x, z: q.z, heading: h }); if (W.mem.spare) E.notify('הטנדר של טורבו מחכה לך ליד המדרכה', { kind: 'ok' }); return W.mem.spare; };
  const live = (id) => { const v = id && V(E).get(id); return v && (v.damage || 0) < 0.97 && D(v, E.pos()) < 120 ? id : null; };
  const carId = () => live(o.vid && o.vid()) || live(REAL.cargoVid(E, st)) || spare(), hand = () => items.find((q) => q.state === 'carry');
  const next = () => { const p = E.pos(); return items.filter((q) => q.state === 'shop').sort((a, b) => D(p, a.p.group.position) - D(p, b.p.group.position))[0]; };
  return {
    done: () => items.every((q) => q.state === 'car'),
    tick() {
      const c = REAL.rt(E), p = E.pos(), h = hand();
      if (h) { if (p.vid) { intoCar(W, E, h, p.vid); REAL.act(M, s, E, 'load', h.p); return; } const v = carId(), tp = v && REAL.trunkPointOf(E, v); if (tp) REAL.setMark(c, tp.x, tp.z, 1.4); else REAL.setMark(c, null); st.req = null; return; }
      const n = next(); if (!n) { REAL.setMark(c, null); return; } const g = n.p.group.position; n.p.pulse = true; REAL.setMark(c, g.x, g.z, (n.p.height || 0.4) + 0.2, false); st.req = p.vid ? { foot: true } : null;
    },
    interact() {
      const c = REAL.rt(E), p = E.pos(), h = hand(); if (p.vid) return false;
      if (h) { const v = carId(), tp = v && REAL.trunkPointOf(E, v); if (!tp || D(p, tp) > 2.8) return false; intoCar(W, E, h, v); sfx(E, 'place', 0.6); REAL.act(M, s, E, 'load', h.p); const l = items.filter((q) => q.state === 'shop').length; if (!l) REAL.shutTrunk(E, v); E.notify(l ? `הועמס — עוד ${l}` : 'הועמס', { kind: 'ok' }); M.dirty = true; return true; }
      const n = next(); if (!n || D(p, n.p.group.position) > 2.6) return false;
      n.state = 'carry'; n.p.pulse = false; quiet(() => n.p.glow(0)); c.hand = n.p; n.p.group.rotation.set(0, 0, 0); REAL.setPose(E, REAL.carryPose(n.spec, n.p), { prop: n.p.group }); sfx(E, 'pickup', 0.7); REAL.act(M, s, E, 'pick', n.p); M.dirty = true; return true;
    },
    target() { const p = E.pos(), h = hand(); if (h) { const v = carId(), tp = v && REAL.trunkPointOf(E, v); return !tp || D(p, tp) <= 2.4 ? null : { x: tp.x, z: tp.z, radius: 1.4, label: 'הרכב' }; } const n = next(); if (!n) return null; const g = n.p.group.position; return D(p, g) <= 2.2 ? null : { x: g.x, z: g.z, radius: 1.2, label: n.spec.label }; },
    text() { const h = hand(), n = next(), t = this.target(), c = items.length > 1 ? ` (${items.filter((q) => q.state === 'car').length + 1}/${items.length})` : ''; if (h) return t ? `סחוב אל הרכב · ${h.spec.label}` : `${KEY()} — העמס לרכב`; if (!n) return s.objective; return t ? `לך אל ${n.spec.label}` : `${KEY()} — הרם את ${n.spec.label}${c}`; },
    drop() { const h = hand(); if (h) { const p = E.pos(); h.state = 'shop'; REAL.setPose(E, null, { prop: null }); const c = REAL.rt(E); if (c.hand === h.p) c.hand = null; REAL.placeAt(c, h.p, { x: p.x + 0.6, z: p.z, h: 0 }); } },
  };
}
// g_load: { at, items:[{id, …, at:[r,f]}], keeper, truck, onPickup } — הדברים מחכים במקום; מעמיסים; דמות (keeper) לידם; ואז השיחה שלו
const g_load = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)), at = (st.at = spot(E, s.at));
    if (s.time) E.setTimeOfDay(s.time);
    st.phase = 'go'; st.req = null; W.mem.cargo = cargoOf(W).filter((q) => q.state !== 'shop');
    if (SETS[s.set]) SETS[s.set](M, s, st, E);
    st.items = s.items.map((sp, i) => { const q = rel(at, ...(sp.at || [(i - (s.items.length - 1) / 2) * 1.1, 0])); return mkItem(E, sp, { x: q.x, z: q.z, h: at.h + Math.PI }); });
    if (s.keeper) { const k = s.keeper, q = rel(at, ...k.at); W.npc(k.id, { x: q.x, z: q.z, h: at.h }, { look: k.as }); st.keep = k; }
    st.L = loader(M, s, st, E, W, st.items, { vid: s.truck ? () => leadTruck(W, E, at) : null });
    if (s.truck) leadTruck(W, E, at);
    if (s.rider) st.rider = s.rider;
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(); if (st.setTick) st.setTick(dt); rideAlong(st, E); rideSay(M, s, st, E, dt, st.at);
    if (st.phase === 'talk') return st.sc.tick(dt) ? 'done' : null;
    if (st.phase === 'go') { st.req = D(p, st.at) > 60 && !p.vid ? { vehicle: true } : null; if (st.keep && D(p, st.at) < 30) quiet(() => N(E).lookAt(st.keep.id, p.x, null, p.z)); if (D(p, st.at) <= 24 && (!p.vid || p.kmh < 6)) { st.phase = 'load'; E.stepChanged(M); } else REAL.setMark(REAL.rt(E), st.at.x, st.at.z, 1.4, false); return null; }
    keepOut(E); st.L.tick(dt);
    if (!st.L.done()) return null;
    if (s.onPickup) E.say(M, s.onPickup);
    if (!s.lines) return 'done';
    st.phase = 'talk'; st.req = null; st.sc = scene(M, E, st.W, { ...sceneSpec(E, s), kind: s.kind }, s.lines, { onLine: st.onLine }); st.sc.start(); return null;
  },
  interact(M, s, st) { return st.phase === 'load' ? st.L.interact() : false; },
  target: (M, s, st, E) => (st.phase === 'go' ? { x: st.at.x, z: st.at.z, radius: 15, label: s.where || '' } : st.phase === 'load' ? st.L.target() : null),
  objective: (M, s, st, E) => (st.phase === 'go' ? (D(E.pos(), st.at) < 70 ? s.objective + (E.pos().vid ? ' · עצור ליד' : '') : s.where && !/^סע/.test(s.objective) ? `סע אל ${s.where}` : s.objective) : st.phase === 'load' ? st.L.text() : listen(s) + ` · ${KEY()} — הלאה`),
  exit(M, s, st, E) { if (st.L) st.L.drop(); if (st.sc) st.sc.stop(); if (st.setEnd) st.setEnd(); for (const it of st.items || []) if (it.state === 'shop') REAL.dropProp(REAL.rt(E), it.p); REAL.setMark(REAL.rt(E), null); if (st.keep && !st.sc) st.W.gone(st.keep.id); },
};
// שיחה בנסיעה: אחרי כמה שניות ברכב, פעם אחת
function rideSay(M, s, st, E, dt, to) {
  if (!s.rideSay || !E.pos().vid || E.pos().kmh < 12) return; st.rs = (st.rs || 0) + dt;
  if (!st.rsaid) { if (st.rs > (s.rideAfter || 5) && !E.busy(M)) { st.rsaid = true; E.say(M, s.rideSay); st.rd0 = to ? D(E.pos(), to) : 0; } return; }
  if (s.rideMid && !st.rmid && to && D(E.pos(), to) < st.rd0 * 0.55 && !E.busy(M)) { st.rmid = true; E.say(M, s.rideMid); }
}
// דמות שנוסעת עם יוסף (יוני): נכנסת כשהוא נכנס לרכב
function rideAlong(st, E) { const n = st.rider && N(E), p = E.pos(); if (!n || !p.vid || st.riding === p.vid) return; if (!n.get(st.rider)) st.W.npc(st.rider, { x: p.x + 2, z: p.z, h: p.heading }); st.riding = p.vid; quiet(() => n.board(st.rider, { vid: p.vid, seat: 'front', instant: true, priority: 3 })); }
// g_haul: { items, at (לאן), put: כמה לפרוק (ברירת מחדל — הכול), spots:[[r,f]…], onMid, rider } — נוסעים עם המטען, פורקים ומניחים
const g_haul = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)); st.at = spot(E, s.at); st.go = s.stop ? spot(E, s.stop) : st.at; st.phase = 'drive'; st.req = { vehicle: true }; st.rider = s.rider; st.put = 0; st.d0 = null;
    if (SETS[s.set]) SETS[s.set](M, s, st, E);
    st.ids = (s.put ? s.items.slice(0, s.put) : s.items).map((q) => q.id); void W;
  },
  mine: (st) => cargoOf(st.W).filter((q) => st.ids.includes(q.spec.id)),
  tick(M, s, st, E, dt) {
    const p = E.pos(), W = st.W, c = REAL.rt(E); if (st.setTick) st.setTick(dt); rideAlong(st, E); rideSay(M, s, st, E, dt, st.go);
    if (st.phase === 'drive') {
      REAL.setMark(c, null);
      if (p.vid) { if (!cargoOf(W).some((q) => q.state === 'car' && q.vid === p.vid)) { const had = cargoOf(W).find((q) => q.state === 'car' && V(E).get(q.vid)); const hv = had && V(E).get(had.vid); if (hv && (hv.damage || 0) < 0.95 && D(hv, p) < 250) { st.req = { vehicle: true, vid: had.vid }; return null; } if (had) for (const q of cargoOf(W)) if (q.vid === had.vid) intoCar(W, E, q, p.vid); } ensureCargo(W, E, s.items, p.vid); st.vid = p.vid; }
      st.req = { vehicle: true, vid: st.vid && V(E).get(st.vid) && (V(E).get(st.vid).damage || 0) < 0.95 ? st.vid : null };
      const d = D(p, st.go); if (st.d0 == null) st.d0 = d;
      if (s.onMid && !st.mid && d < st.d0 * (s.midAt || 0.5)) { st.mid = true; E.say(M, s.onMid); }
      if (d <= (s.radius || 16) && p.vid && p.kmh < 6) { st.phase = 'unload'; st.req = { foot: true }; E.stepChanged(M); }
      return null;
    }
    keepOut(E); // סוחבים ליד הפתח — לא נכנסים פנימה בטעות
    const L = g_haul.mine(st), h = L.find((q) => q.state === 'carry');
    if (h) { const w = g_haul.spotOf(s, st); REAL.setMark(c, w.x, w.z, 1.5); return null; }
    const q = L.find((x) => x.state === 'car'); if (!q) { REAL.setMark(c, null); return 'done'; }
    if (!V(E).get(q.vid) || D(V(E).get(q.vid), st.go) > 45) { st.phase = 'drive'; st.req = { vehicle: true }; E.stepChanged(M); return null; } // נסעו משם באמצע הפריקה — שוב אל היעד
    const tp = REAL.trunkPointOf(E, q.vid); if (tp) REAL.setMark(c, tp.x, tp.z, 1.4); st.req = p.vid ? { foot: true } : null; return null;
  },
  spotOf(s, st) { const q = (s.spots || [[0, 0]])[Math.min(st.put, (s.spots || [0]).length - 1)]; return rel(st.at, q[0], q[1]); },
  interact(M, s, st, E) {
    if (st.phase !== 'unload') return false; const p = E.pos(), c = REAL.rt(E); if (p.vid) return false;
    const L = g_haul.mine(st), h = L.find((q) => q.state === 'carry');
    if (h) { const w = g_haul.spotOf(s, st); if (D(p, w) > 2.5) return false; REAL.setPose(E, null, { prop: null }); c.hand = null; REAL.placeAt(c, h.p, { x: w.x, z: w.z, h: st.at.h + Math.PI }); h.state = 'placed'; c.placed.push(h.p); st.put++; sfx(E, 'place', 0.8); REAL.act(M, s, E, 'place', h.p); if (s.onPlace && !st.said) { st.said = true; E.say(M, s.onPlace); } M.dirty = true; return true; }
    const q = L.find((x) => x.state === 'car'), tp = q && REAL.trunkPointOf(E, q.vid); if (!tp || D(p, tp) > 2.8) return false;
    const from = q.p.group.getWorldPosition(new THREE.Vector3()), car = q.vid; q.state = 'carry'; q.vid = null; c.hand = q.p; q.p.group.visible = true; REAL.setPose(E, REAL.carryPose(q.spec, q.p), { prop: q.p.group }); REAL.unstow(q.p.group, from); if (!L.some((x) => x.state === 'car')) REAL.shutTrunk(E, car); REAL.act(M, s, E, 'unload', q.p); M.dirty = true; return true;
  },
  target(M, s, st, E) { const p = E.pos(); if (st.phase === 'drive') return { x: st.go.x, z: st.go.z, radius: s.radius || 16, label: s.where || '' }; const L = g_haul.mine(st), h = L.find((q) => q.state === 'carry'); if (h) { const w = g_haul.spotOf(s, st); return D(p, w) <= 2 ? null : { x: w.x, z: w.z, radius: 1.4, label: s.dropLabel || '' }; } const q = L.find((x) => x.state === 'car'), tp = q && REAL.trunkPointOf(E, q.vid); return !tp || D(p, tp) <= 2.4 ? null : { x: tp.x, z: tp.z, radius: 1.4, label: 'הרכב' }; },
  objective(M, s, st, E) { if (st.phase === 'drive') return D(E.pos(), st.go) < 45 && E.pos().vid ? `עצור ליד ${s.where || 'הסימון'}` : s.objective; const L = g_haul.mine(st), h = L.find((q) => q.state === 'carry'), t = this.target(M, s, st, E), n = st.ids.length; if (h) return t ? `סחוב אל ${s.dropLabel || 'היעד'}` : `${KEY()} — הנח את ${h.spec.label}`; const q = L.find((x) => x.state === 'car'); return t ? 'לך אל תא המטען' : `${KEY()} — הוצא את ${q ? q.spec.label : 'המטען'}${n > 1 ? ` (${st.put + 1}/${n})` : ''}`; },
  exit(M, s, st, E) { const h = g_haul.mine(st).find((q) => q.state === 'carry'); if (h) { REAL.setPose(E, null, { prop: null }); const c = REAL.rt(E); if (c.hand === h.p) c.hand = null; REAL.dropProp(c, h.p); W_drop(st.W, h); } REAL.setMark(REAL.rt(E), null); if (st.setEnd) st.setEnd(); if (st.rider && N(E)) quiet(() => N(E).alight(st.rider, { stay: true, despawn: false })); },
};
const W_drop = (W, it) => { W.mem.cargo = cargoOf(W).filter((q) => q !== it); };
// המשאית הראשונה של השיירה (g4): משאית משלוחים בצבעי טורבו, ליד המדרכה של המוסך
// אחרי טעינה הרכב של המשימה שיוסף נהג בו חוזר עם השמירה — ממשיכים איתו. קודם הופיע עוד אחד, בתוכו או לידו, ואי אפשר היה להיכנס לנכון (g3.s5)
function ownCar(W, E, type) {
  const p = E.pos(), vid = p.vid || quiet(() => P(E).lastVehicle()), v = vid && V(E).get(vid);
  if (!v || v.type !== type || (v.damage || 0) > 0.9 || D(v, p) > 80) return null;
  if (!type.startsWith('turbo_') && String((quiet(() => V(E).saveState(vid)) || {}).color).toLowerCase() !== '#' + TURBO.toString(16)) return null; // משאית פרטית של השחקן — לא נוגעים בה
  W.cars.set(vid, { type, plain: false, x: v.x, z: v.z }); if (!type.startsWith('turbo_')) putLogo(E, vid); return vid;
}
function leadTruck(W, E, at) {
  const v = W.mem.truck && V(E).get(W.mem.truck); if (v && (v.damage || 0) < 0.97) return W.mem.truck;
  if ((W.mem.truck = ownCar(W, E, 'truck'))) return W.mem.truck;
  const r = REAL.roadNear(E, at) || at, h = r.heading, q = rel({ x: r.x, z: r.z, h }, 3.2, 2); W.mem.truck = W.car('truck', { x: q.x, z: q.z, heading: h }); return W.mem.truck;
}

// ==================== g_chase: המשאית של מגה־מוטורס עם הארגז השני ====================
const g_chase = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)), p = E.pos(), a = spot(E, s.from), b = spot(E, s.to);
    st.path = lane(route(E, a, b), 2.6); st.L = [0]; for (let i = 1; i < st.path.length; i++) st.L.push(st.L[i - 1] + Math.hypot(st.path[i][0] - st.path[i - 1][0], st.path[i][1] - st.path[i - 1][1]));
    // 170 מ' לפני השחקן על הדרך (בהמשך משימה — מהמקום הקרוב אליו)
    let bs = 0, bd = 1e9; for (let q = 0; q < st.L[st.L.length - 1]; q += 8) { const w = along(st.path, st.L, q), d = D(w, p); if (d < bd) { bd = d; bs = q; } }
    st.s0 = clamp((bd < 400 ? bs : 0) + 170, 0, st.L[st.L.length - 1] - 260); st.phase = 'run'; st.req = null; st.close = 0; st.rider = s.rider; void W; g_chase.truck(M, st, E);
  },
  truck(M, st, E) { const q = along(st.path, st.L, st.s0); st.vid = E.spawnNpc(M, 'mm_truck', q, { driver: 'ai' }); st.C = createConvoy(E); st.C.add(st.vid, 0); st.C.leave(st.vid, st.path); st.C.cars[0].s = st.s0; quiet(() => E.api('traffic').clearArea(q.x, q.z, 40)); },
  tick(M, s, st, E, dt) {
    const p = E.pos(), W = st.W, v = V(E).get(st.vid); rideAlong(st, E);
    if (p.vid && (st.phase === 'run' || st.phase === 'pick')) ensureCargo(W, E, s.items.slice(0, 1), (cargoOf(W).find((q) => q.state === 'car' && V(E).get(q.vid)) || {}).vid || p.vid);
    if (!v) { if (st.phase === 'run') g_chase.truck(M, st, E); return null; }
    putLogo(E, st.vid, true);
    const d = D(p, v), car = st.C.cars[0];
    if (st.phase === 'run') {
      // ברגל ואין רכב עם הארגז בסביבה (אחרי טעינה, או שנהרס) — המנוע מביא רכב ומסמן אותו
      const mine = V(E).get((cargoOf(W).find((q) => q.state === 'car' && V(E).get(q.vid)) || {}).vid);
      st.req = !p.vid && !(mine && (mine.damage || 0) < 0.95 && D(mine, p) < 250) ? { vehicle: true } : null; if (st.req) { V(E).setControls(st.vid, { brake: 1 }); return null; }
      // מרדף קל: מאט כשיוסף רחוק, ולא בורח
      car.speed = d > 260 ? 3 : d > 140 ? 7 : d < 45 ? 11.5 : 10; if (car.s > st.L[st.L.length - 1] - 70) car.speed = 0.2;
      st.C.tick(dt); st.s0 = car.s;
      if ((st.clr = (st.clr || 0) - dt) < 0) { st.clr = 5; quiet(() => E.api('traffic').clearArea(v.x + fwdX(v.heading) * 30, v.z + fwdZ(v.heading) * 30, 22)); }
      const I = E.input, horn = !!(I && I.down && I.down('horn'));
      st.close = d < 14 ? st.close + dt : Math.max(0, st.close - dt * 0.4);
      if (p.vid && ((horn && d < 38) || st.close > 2.6)) { st.phase = 'stop'; st.t = 0; E.notify('הוא עוצר בצד', { kind: 'ok', urgent: true }); E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'stop') {
      // נצמד לימין ועוצר עם אורות
      st.t += dt; const e = wrap(along(st.path, st.L, car.s + 14).heading - v.heading) + (st.t < 1.4 ? 0.2 : 0); V(E).setControls(st.vid, st.t < 1.4 && v.speed > 3 ? { throttle: 0.15, steer: clamp(e * 2, -1, 1) } : { brake: 1, handbrake: v.speed < 1 ? 1 : 0, steer: clamp(e, -0.5, 0.5) });
      if (Math.abs(v.speed) < 0.4 && st.t > 1.5) {
        st.req = p.vid && d < 26 ? { foot: true } : p.vid ? null : null;
        if (!st.driver) {
          // הנהג יורד, הולך לאחור ומוציא את הארגז אל השוליים
          st.driver = true; const T = (st.dropAt = { x: v.x, z: v.z, h: v.heading }); W.npc('client', { ...rel(T, 1.8, 2.6), h: T.h }, { look: 'driver' }); st.walk = walk(E, 'client', [rel(T, 2.0, 0), rel(T, 2.7, -3.2)], { h: T.h + Math.PI }); const q = rel(T, 3.5, -4.6);
          st.it = [mkItem(E, s.items[1], { x: q.x, z: q.z, h: T.h })]; st.loader = loader(M, s, st, E, W, st.it, { vid: () => (cargoOf(W).find((x) => x.state === 'car' && V(E).get(x.vid)) || {}).vid });
        }
        if (!p.vid && D(p, st.it[0].p.group.position) < 9) { st.phase = 'talk'; st.req = null; st.sc = scene(M, E, W, { at: { ...rel(st.dropAt, 2.7, -3.6), h: st.dropAt.h }, cast: [{ char: 'yosef', to: [0, -1.0], look: 'client' }, { char: 'client', to: [0, 0.55], keep: true, stay: true }] }, s.lines || []); st.sc.start(); E.stepChanged(M); }
      }
      return null;
    }
    if (st.phase === 'talk') { V(E).setControls(st.vid, { brake: 1, handbrake: 1 }); if (st.sc.tick(dt)) { st.sc.stop(); st.sc = null; st.phase = 'pick'; E.stepChanged(M); } return null; }
    if (st.phase === 'pick') { V(E).setControls(st.vid, { brake: 1, handbrake: 1 }); st.loader.tick(); if (st.loader.done()) { if (s.onPickup) E.say(M, s.onPickup); quiet(() => N(E).wave('client', true)); st.phase = 'bye'; st.t = 0; } return null; }
    // הארגז השני אצלנו; הנהג חוזר לדרך
    st.t += dt; if (st.t > 1.2) { st.C.tick(dt); car.speed = 11; } if (st.t > 1.4 && !st.byeN) { st.byeN = true; W.gone('client'); }
    return st.t > 2.2 ? 'done' : null;
  },
  interact(M, s, st) { return st.phase === 'pick' ? st.loader.interact() : false; },
  target(M, s, st, E) { if (st.phase === 'pick') return st.loader.target(); if (st.phase === 'talk' || st.phase === 'bye') return null; const v = V(E).get(st.vid); if (!v) return null; if (st.phase === 'stop' && !E.pos().vid && st.it) { const g = st.it[0].p.group.position; return { x: g.x, z: g.z, radius: 6, label: 'הארגז השני' }; } const c = V(E).get((cargoOf(st.W).find((q) => q.state === 'car' && V(E).get(q.vid)) || {}).vid); if (st.phase === 'run' && !E.pos().vid && c) return { x: c.x, z: c.z, radius: 4, label: 'הרכב שלך' }; return { x: v.x, z: v.z, radius: 13, label: 'המשאית הכחולה' }; },
  objective(M, s, st, E) { const v = V(E).get(st.vid), d = v ? Math.round(D(E.pos(), v)) : 0; if (st.phase === 'run' && !E.pos().vid) return `היכנס לרכב (${KEY('use')})`; if (st.phase === 'run') return `${s.objective} · ${d} מ' · ${d < 38 ? KEY('horn') + ' — צפור לו' : 'התקרב אליו'}`; if (st.phase === 'stop') return E.pos().vid ? (d < 26 ? `עצור מאחוריו וצא (${KEY('use')})` : 'סע אל המשאית הכחולה') : 'לך אל המשאית'; if (st.phase === 'pick') return st.loader.text(); return s.objective; },
  exit(M, s, st, E) { if (st.sc) st.sc.stop(); if (st.loader && st.phase === 'pick') st.loader.drop(); if (st.it && st.it[0].state === 'shop') REAL.dropProp(REAL.rt(E), st.it[0].p); REAL.setMark(REAL.rt(E), null); st.W.gone('client'); if (st.rider && N(E)) quiet(() => N(E).alight(st.rider, { stay: true, despawn: false })); },
};

// ==================== g_exit: כלי טורבו יוצאים (סוף g2 ו-g3) ====================
// { site, cars:[{type, from:[u,v], turn, rider, siren}], way:[[u,v]…], to, cams:[[…]], sec, wave:[{char, at}] }
const g_exit = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)), f = (st.f = site(E, s.site)); st.cam = createCam(E); st.C = createConvoy(E); st.t = 0; lock(E, true); cine(true);
    if (SETS[s.set]) SETS[s.set](M, s, st, E); if (s.time) E.setTimeOfDay(s.time); else if (s.tod) setTod(E, s.tod, dayFor(E, s.tod));
    const dest = spot(E, s.to); st.cars = s.cars.map((c) => { const vid = W.car(c.type, atSite(f, c.from[0], c.from[1], c.turn || 0)); if (!vid) return null; quiet(() => V(E).setLights(vid, true)); if (c.siren) quiet(() => V(E).setSiren(vid, true)); return { vid, way: wayOut(E, f, [c.from, ...(c.way || []), ...s.way], dest) }; }).filter(Boolean);
    for (const c of st.cars) st.C.add(c.vid, 0);
    for (const w of s.wave || []) { const q = rel(f, ...w.at), l = rel(f, ...s.way[0]); W.npc(w.char, { x: q.x, z: q.z, h: headingOf(l.x - q.x, l.z - q.z) }); }
    quiet(() => { const q = rel(f, ...s.way[s.way.length - 1]); E.api('traffic').clearArea(q.x, q.z, 55); });
    const y = gy(E, rel(f, ...s.way[0]).x, rel(f, ...s.way[0]).z); st.at = { ...f, y }; st.ci = -1; dip(E, false, 300);
    // יוסף עומד ומסתכל, מחוץ למסלול
    const p = E.pos(); if (s.stand) { if (p.vid) { const h = rel(f, ...(s.park || [s.stand[0] - 6, s.stand[1]])); quiet(() => V(E).teleport(p.vid, { x: h.x, z: h.z, heading: f.h })); quiet(() => P(E).exit()); } const q = rel(f, ...s.stand), l = rel(f, ...s.way[0]); quiet(() => P(E).teleport(q.x, q.z, headingOf(l.x - q.x, l.z - q.z))); }
  },
  tick(M, s, st, E, dt) {
    st.t += dt; if (st.setTick) st.setTick(dt); st.cam.tick(dt);
    const k = Math.min(s.cams.length - 1, Math.floor(st.t / (s.sec / s.cams.length))); if (k !== st.ci) { st.ci = k; const c = s.cams[k]; st.cam.go(shotOf(E, st.at, c[0]), shotOf(E, st.at, c[1] || c[0]), s.sec / s.cams.length); }
    st.cars.forEach((c, i) => { if (!c.on && st.t > 0.6 + i * (s.every || 1.6)) { c.on = true; st.C.leave(c.vid, c.way); st.C.cars.find((q) => q.vid === c.vid).speed = s.speed || 6.5; sfx(E, 'horn', 0.35); } });
    st.C.tick(dt);
    if (st.t > 1.2 && !st.waved) { st.waved = true; for (const w of s.wave || []) quiet(() => N(E).wave(w.char, true)); if (s.lines) E.say(M, { kind: s.kind || 'scene', lines: s.lines }); }
    return st.skip || (st.t > s.sec && !E.busy(M)) || st.t > s.sec + 12 ? 'done' : null;
  },
  interact(M, s, st, E) { if (E.busy(M) && !st.once) { st.once = true; return false; } st.skip = true; return true; },
  target: () => null, objective: (M, s) => s.objective + ` · ${KEY()} — דלג`,
  exit(M, s, st, E) { st.cam.end(); cine(false); lock(E, false); for (const w of s.wave || []) quiet(() => N(E).wave(w.char, false)); const off = st.W.frame((dt) => st.C.tick(dt)); st.W.onEnd(() => off()); if (st.setEnd) st.setEnd(); },
};

// ==================== g_film: שוט אחד בלי שורות ====================
// מישהו במגה־מוטורס מזיז את הווילון: חלון מואר על החזית, צללית, וכנף וילון שזזה וחוזרת
function curtain(E) {
  const at = { x: 2437, z: 1728.6, h: 3.083 }, y = gy(E, at.x, at.z) + 5.2, g = new THREE.Group(), dark = new Boxes().add(3.5, 2.5, 0.1, 0, -0.15, -0.02, '#1b2430').mesh(), lit = new Boxes().add(3.1, 2.1, 0.02, 0, 0.05, 0.05, '#ffd98a').mesh(true), man = new Boxes().add(0.62, 0.95, 0.02, 0, 0, 0, '#2a1d14').add(0.17, 0.12, 0.02, 0, 0.92, 0, '#2a1d14').add(0.3, 0.36, 0.02, 0, 1.0, 0, '#2a1d14').add(0.52, 0.05, 0.02, 0, 1.3, 0, '#2a1d14').add(0.32, 0.16, 0.02, 0, 1.33, 0, '#2a1d14').mesh(true);
  man.position.set(0.25, 0.05, 0.08); const cl = []; for (const s of [-1, 1]) { const b = new Boxes(); for (let i = 0; i < 8; i++) b.add(0.2, 2.1, 0.05 + (i % 2) * 0.04, s * (0.1 + i * 0.19), 0.05, 0, i % 2 ? '#7a1f2b' : '#91283a'); const m = b.mesh(); m.position.z = 0.13; g.add(m); cl.push(m); }
  g.add(dark, lit, man); g.position.set(at.x, y, at.z); g.rotation.y = Math.PI - at.h; E.api('render').add(g);
  return { a: [[-5.5, -2.2, 11, 0, 0.9, 0, 46], [-1.2, 0.2, 5.4, 0.2, 1.0, 0, 40]], at: { ...at, y }, tick(t) { const k = smooth((t - 1.2) / 0.7) * (1 - smooth((t - 3.4) / 0.35)); cl[1].position.x = k * 0.85; cl[1].scale.x = 1 - k * 0.35; man.position.x = 0.35 + Math.sin(t * 1.3) * 0.05; }, dispose() { quiet(() => E.api('render').remove(g)); disposeTree(g); } };
}
const g_film = {
  wantsInteract: () => true,
  enter(M, s, st, E) { world(M, E); st.f = curtain(E); st.t = 0; st.cam = createCam(E); lock(E, true); cine(true); dip(E, true, 60); },
  tick(M, s, st, E, dt) { st.t += dt; if (!st.on && st.t > 0.5) { st.on = true; st.t = 0; st.cam.go(shotOf(E, st.f.at, st.f.a[0]), shotOf(E, st.f.at, st.f.a[1]), s.sec * 0.6); dip(E, false, 300); } if (st.on) { st.cam.tick(dt); st.f.tick(st.t); } return st.skip || (st.on && st.t > s.sec) ? 'done' : null; },
  interact(M, s, st) { st.skip = true; return true; }, target: () => null, objective: (M, s) => s.objective,
  exit(M, s, st, E) { st.f.dispose(); st.cam.end(); cine(false); lock(E, false); dip(E, false, 450); },
};

// ---------- התפאורה של כל משימה (set) ----------
let FLEETROWS = null, GATE = null;
export const link = (o) => { FLEETROWS = o.rows; GATE = o.gate; }; // ch7_fleet.js
function cover(W, E) {
  if (W.mem.cover) return; const f = site(E, 3), y = floorY(E, f, -17, -25, 11, -1) + 6.72, q = rel(f, -3, -0.66), m = new Boxes().add(17.2, 1.95, 0.06, 0, 0, 0, '#dfe5e8').mesh(), g = new THREE.Group(); g.add(m); g.position.set(q.x, y, q.z); g.rotation.y = -f.h; g.userData.at = { x: q.x, z: q.z }; W.root.add(g); let t = -1;
  W.mem.cover = { on() { if (t < 0) t = 0; } }; const off = W.frame((dt) => { if (t < 0) return; t += dt; const on = [[0.2, 0.3], [0.55, 0.72], [1.0, 99]].some(([a, b]) => t >= a && t < b); if (m.visible === on) { m.visible = !on; if (on) sfx(E, t > 1 ? 'ding' : 'clank', 0.5); } if (t > 2) { off(); disposeTree(g); } });
}
function desk(W, E) {
  if (W.mem.desk) return; W.mem.desk = true; const f = site(E, 4), y = floorY(E, f, 16, -42, 60, -20), q = rel(f, 26, -18.7), g = new THREE.Group();
  g.add(new Boxes().add(3.6, 1.0, 0.7, 0, 0, 0, '#e8e2d4').add(3.8, 0.08, 0.86, 0, 1.0, 0, '#5a3a22').add(3.62, 0.2, 0.72, 0, 0.55, 0, '#f5b700').add(0.5, 0.34, 0.04, -1.1, 1.12, 0.1, '#20262c').add(0.14, 0.1, 0.14, -1.1, 1.05, 0.1, '#20262c').add(0.26, 0.04, 0.34, 0.2, 1.08, 0, '#f4f1ea').add(0.18, 0.2, 0.18, 1.35, 1.08, 0, '#b5523a').add(0.3, 0.3, 0.3, 1.35, 1.26, 0, '#4f8a4a').mesh()); g.position.set(q.x, y, q.z); g.rotation.y = -f.h; W.root.add(g);
}
// g2: עד שמרכיבים את המתקן התא ריק — העמודים, הזרועות והרכב של העולם מוסתרים (growth.holdLift), מרגע שהאולם נבנה.
// בסוף המשימה המתקן של העולם חוזר, עם אותו טנדר כחול למעלה
function hideLift(W, E) { if (W.mem.lift) return; W.mem.lift = true; const G = E.api('growth'); quiet(() => G.holdLift(true)); W.onDispose(() => quiet(() => G.holdLift(false))); }
// העמודים שהורכבו חוסמים את ההולך (עד שהמתקן של העולם חוזר, עם הקיר שלו)
function solidPosts(E, W, q, h, y) {
  if (W.mem.posts || !V(E).addStatic) return; const ids = (W.mem.posts = [-1, 1].map((s) => 'ch7:lift' + s));
  ids.forEach((id, i) => { const u = (i ? 1 : -1) * 1.45, at = { x: q.x, z: q.z, h }; V(E).addStatic([[-0.2, 0.28], [0.2, 0.28], [0.2, -0.28], [-0.2, -0.28]].map(([a, b]) => { const p = rel(at, u + a, b); return [p.x, p.z]; }), 3.6, id, y); });
  W.mem.postsOff = () => { ids.forEach((id) => quiet(() => V(E).removeStatic(id))); W.mem.postsOff = null; };
  W.onDispose(() => { if (W.mem.postsOff) W.mem.postsOff(); });
}
// המתקן שהורכב, עם הטנדר של זאב. כשהטנדר נעלם (יוסף התרחק) — המתקן של העולם חוזר מיד, ולא נשארות זרועות ריקות באוויר
let LIFT = null; // ההחלפה למתקן הקבוע: גם מיד כשהמשימה הושלמה (WORLD), כדי ששמירה, טעינה והליכה בתא יפגשו מתקן אחד
function standLift(W, E, b, q, h, y) {
  const vid = (W.mem.old = W.car('pickup_old', { x: q.x, z: q.z, heading: h }, { plain: true, color: 0x2f6fb0 })); solidPosts(E, W, q, h, y); raise(W, E, vid, b.arms);
  if (!vid) return; const swap = () => { if (LIFT !== swap) return; LIFT = null; off(); if (W.mem.postsOff) W.mem.postsOff(); disposeTree(b.group); quiet(() => E.api('growth').holdLift(false)); };
  LIFT = swap; swap.car = () => W.drop(vid); W.onDispose(() => { if (LIFT === swap) LIFT = null; }); const off = W.frame(() => { if (!V(E).get(vid)) swap(); });
}
// רכב שעומד על זרועות המתקן: עולה באמת (הציור בלבד — הגלגלים באוויר)
function raise(W, E, vid, arms, H = 1.55) {
  let base = null, k = 0; const y0 = arms.position.y;
  return W.frame((dt) => { const v = V(E).get(vid), o = v && V(E).object3d(vid); if (!o || v.driver === 'player') return; if (base == null) { if (Math.abs(v.speed) > 0.05) return; base = o.position.y; } k = Math.min(1, k + dt / 4.2); const y = smooth(k) * H; o.position.y = base + y; arms.position.y = y0 + y; });
}
export const SETS = {
  g2() {}, // התא הריק — ב-world, לכל שלב
  g2_lift(M, s, st, E) {
    const W = st.W, f = site(E, 2), y = floorY(E, f, 2.6, -18.4, 17.6, -0.6, 0.06); st.y = y;
    st.onFixed = () => {
      // הטנדר הישן של זאב כבר על הזרועות: עולה, ויוני נכנס מתחתיו
      dip(E, true, 60); const q = rel(f, 5.1, -5.9); standLift(W, E, st.b, q, f.h, y); W.mem.liftB = st.b; const c = REAL.rt(E); for (const p of c.placed.splice(0)) REAL.dropProp(c, p); W.mem.cargo = [];
      sfx(E, 'airBrake', 0.5); dip(E, false, 400);
    };
  },
  // g3: השלט הגדול של הבניין מכוסה עד שתולים את השלט; ואז הוא מהבהב ונדלק
  g3(M, s, st, E) { cover(st.W, E); },
  g3_sign(M, s, st, E) {
    cover(st.W, E); if (st.b) return; const f = site(E, 3); st.y = floorY(E, f, -17, -25, 11, -1); setTod(E, s.tod || tod(E)); dip(E, true, 60);
    const p = E.pos(), q = rel(f, s.travel.u, s.travel.v); if (p.vid) { const w = rel(f, 6, 20); quiet(() => V(E).teleport(p.vid, { x: w.x, z: w.z, heading: f.h })); quiet(() => P(E).exit()); } quiet(() => P(E).teleport(q.x, q.z, f.h + Math.PI)); dip(E, false, 700);
    st.onFixed = () => { const c = st.W.mem.cover; if (c) c.on(); };
  },
  g3_exit(M, s, st, E) { const c = st.W.mem.cover; if (c) c.on(); if (!s.time && tod(E) < 18) setTod(E, 18.4); const v = st.W.mem.tow; if (v) { st.W.drop(v); st.W.mem.tow = null; } if (st.W.mem.amb) { st.W.drop(st.W.mem.amb); st.W.mem.amb = null; } },
  g4() {},
  // הקבלה של המתחם: דלפק מתחת לגגון, והשלט הישן עוד על הרצפה
  g4_desk(M, s, st, E) { desk(st.W, E); },
  g4_hang(M, s, st, E) {
    const W = st.W; desk(W, E); const f = site(E, 4); st.y = floorY(E, f, 16, -42, 60, -20);
    const c = REAL.rt(E), i = c.placed.findIndex((q) => q.kind === 'sign'); if (i >= 0) REAL.dropProp(c, c.placed.splice(i, 1)[0]);
  },
  // g5: קהל, דגלים, הצי בשתי שורות, והשער פתוח
  g5(M, s, st, E) {
    const W = st.W, f = site(E, 5); W.mem.rows = () => FLEETROWS && FLEETROWS(W, E); if (!W.mem.fleet) W.mem.rows();
    if (W.mem.crowd) return; const C = (W.mem.crowd = createCrowd(E, W, 60)), a = rel(f, -3, 6); C.face = a; C.cheer = 0.25;
    // מאחורי הטקס: קבוצות של 2–4 בעומק של חמישה מטרים, לא שורה; ולאורך שני הצדדים — מחוץ לדרך של הצי
    let sd = 41; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, spots = [];
    const near = (u, v, r) => spots.some(([a0, b0]) => Math.hypot(a0 - u, b0 - v) < r);
    for (let g0 = 0, tr = 0; spots.length < 26 && tr < 400; tr++) { const cu = -11.2 + rn() * 17, cv = -8.6 - rn() * 4.4, n0 = 2 + Math.floor(rn() * 3); if (near(cu, cv, 1.7) && g0 < 9) continue; g0++; for (let k = 0; k < n0 && spots.length < 26; k++) { const w = rn() * 6.28, r0 = k ? 0.62 + rn() * 0.3 : 0, u = cu + Math.cos(w) * r0, v = Math.min(-8.2, cv + Math.sin(w) * r0); if (!near(u, v, 0.58)) spots.push([u, v]); } }
    const put = (u, v) => { const q = rel(f, u, v); C.add(q.x, q.z, headingOf(a.x - q.x, a.z - q.z)); };
    for (const [u, v] of spots) put(u, v);
    for (let i = 0; i < 18; i++) put(11.4 + (i % 2) * 0.9 + rn() * 1.3, -4 + (i >> 1) * 4.6 + rn() * 2.6); for (let i = 0; i < 14; i++) put(-17.4 - (i % 2) * 0.9 - rn() * 1.3, 4 + (i >> 1) * 5 + rn() * 2.8);
    // דגלי טורבו לאורך השביל, ושרשרת דגלונים
    const g = new THREE.Group(), po = new Boxes(), fl = []; g.position.set(f.x, 0, f.z); g.rotation.y = -f.h; g.userData.at = { x: f.x, z: f.z }; const cols = ['#f5b700', '#1f6fc0', '#f1f1ee'];
    for (let i = 0; i < 5; i++) for (const L of [-1, 1]) { const u = -3 + L * 12.2, v = -8 + i * 10, q = rel(f, u, v), y = gy(E, q.x, q.z); po.add(0.12, 6.2, 0.12, u, y, -v, '#c9ced2'); const m = new Boxes().add(1.7, 1.0, 0.03, 0.9, -0.5, 0, cols[(i + (L > 0 ? 1 : 0)) % 3]).add(1.7, 0.22, 0.04, 0.9, -0.1, 0, i % 2 ? '#0d2238' : '#f5b700').mesh(), h = new THREE.Group(); h.position.set(u, y + 5.9, -v); h.add(m); g.add(h); fl.push([h, i + L]); if (i < 4) for (let k = 1; k < 9; k++) { const t = k / 9; po.add(0.34, 0.4, 0.03, u, y + 5.9 - Math.sin(t * Math.PI) * 1.1 - 0.4, -v - t * 10, cols[k % 3], Math.PI / 2); } }
    g.add(po.mesh()); W.root.add(g); let t = 0; W.mem.flags = g; W.frame((dt) => { t += dt; for (const [h, o] of fl) h.rotation.y = 0.5 + Math.sin(t * 1.6 + o) * 0.35; });
    if (GATE) GATE(W, E).set(1);
  },
  g5_off(W) { if (W.mem.crowd) { W.mem.crowd.dispose(); W.mem.crowd = null; } if (W.mem.flags) { disposeTree(W.mem.flags); W.mem.flags = null; } },
  g2_keep(M, s, st, E) {
    // המשך משימה מכאן: המתקן והטנדר כבר למעלה
    const W = st.W, f = site(E, 2); if (W.mem.old) return;
    const q = rel(f, 5.1, -5.9), b = BUILD.lift(); W.root.add(b.group); b.group.position.set(q.x, floorY(E, f, 2.6, -18.4, 17.6, -0.6, 0.06), q.z); b.group.rotation.y = Math.PI - f.h; b.set(1); standLift(W, E, b, q, f.h, b.group.position.y);
  },
};
export { ownCar, spot, floorY, growthRoot, flag, setTod, tod, route, wayOut, atSite, mkItem, cargoOf, intoCar, ensureCargo, loader, leadTruck, sceneSpec, W_drop, rideAlong, BUILD };
// משימת מוסך שהושלמה — השלב שלה פתוח תמיד (גם אם שלב הסרטון דולג בקיצור או בתיקון אוטומטי)
export const WORLD = { init(ctx) { ctx.on('mission:completed', (e) => { const m = /^g([2-5])$/.exec((e && e.id) || ''); if (LIFT && m) { quiet(LIFT.car); LIFT(); } if (m) quiet(() => { const G = ctx.api('growth'); const was = G.stage(); if (was < +m[1]) { G.story(+m[1], 1); for (let k = was + 1; k <= +m[1]; k++) ctx.api('missions').setFlag('growth_story_' + k, true); } }); }); } };
export const HANDLERS = { grow, g_scene, g_fix, g_load, g_haul, g_chase, g_exit, g_film };
