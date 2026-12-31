// הקטר של רכבת הנמל, כשהשחקן נוהג (r9): התא, הידיות, המצלמות, הצופר והלוח שעל המסך. משותף למשימה m49 (actions/st9_loco.js) ולעבודה הקבועה (loco.js).
// התנועה עצמה — traffic/train.js · freight.drive (מסילה אמיתית, מכולות אמיתיות, בלימה אוטומטית לפני רכב שעומד על הפסים).
// מקשים: W גז · S בלם, ואחרי עצירה — אחורה · H צופר · A/D להציץ הצידה · C מבט.
import * as THREE from 'three';
import { addFx, removeFx, clamp } from '../fx.js';
import { paintedGeo, paintMat } from './crowd.js';

export const freightOf = (E) => { try { const r = E.api('traffic').rail(); return r && r.freight && r.freight.drive ? r.freight : null; } catch { return null; } };
export const SEAT = { me: [0.62, 2.2, -4.72], mate: [-0.56, 2.46, -5.0], step: [1.95, 0, -4.3] }; // מקומי: ימינה, למעלה, אחורה (החזית ב-‎−Z)
const VIEWS = ['cab', 'eye', 'out'];
const HUD_CSS = `.tc-loco{position:fixed;left:50%;top:104px;transform:translateX(-50%);z-index:29;display:flex;gap:16px;align-items:center;direction:rtl;font:700 14px/1.25 Rubik,Assistant,Heebo,Arial,sans-serif;color:#f6efdf;background:rgba(20,18,15,.84);border:1px solid rgba(232,177,58,.45);border-radius:14px;padding:9px 18px;pointer-events:none}
.tc-loco .v{min-width:84px;text-align:center}.tc-loco .v b{display:block;font-size:30px;line-height:1;font-variant-numeric:tabular-nums}.tc-loco .v.hot b{color:#ff8a5c}.tc-loco small{font-weight:500;opacity:.78;font-size:12px}
.tc-loco .t{min-width:190px;text-align:center}.tc-loco .t b{display:block;font-size:17px}.tc-loco .bar{position:relative;height:12px;margin-top:6px;border-radius:6px;background:rgba(255,255,255,.13);direction:ltr}.tc-loco .bar i{position:absolute;top:0;bottom:0;left:50%;border-radius:6px;transform:translateX(-50%);background:#5cc87a}.tc-loco .bar u{position:absolute;top:-4px;width:6px;height:20px;border-radius:3px;background:#ffd98a;transform:translateX(-50%)}
.tc-loco .s{width:20px;height:44px;border-radius:7px;background:#15181b;display:flex;flex-direction:column;justify-content:space-evenly;align-items:center}.tc-loco .s i{width:11px;height:11px;border-radius:50%;background:#33383c}.tc-loco .s i.on{box-shadow:0 0 9px currentColor;background:currentColor}`;

let GEO = null;
function gearGeo() {
  return GEO || (GEO = {
    lever: paintedGeo([[0.035, 0.34, 0.035, 0, 0.17, 0, '#c8ccce'], [0.075, 0.085, 0.075, 0, 0.36, 0, '#d23c28']]),
    brake: paintedGeo([[0.035, 0.3, 0.035, 0, 0.15, 0, '#c8ccce'], [0.2, 0.05, 0.06, 0.04, 0.31, 0, '#e8b13a']]),
    cord: paintedGeo([[0.012, 0.36, 0.012, 0, -0.18, 0, '#d8cfb4'], [0.15, 0.04, 0.04, 0, -0.37, 0, '#8a4a22']]),
    desk: paintedGeo([[0.26, 0.05, 0.2, 0.3, 3.0, -5.6, '#4a5258'], [0.26, 0.05, 0.2, 0.96, 3.0, -5.6, '#4a5258'], [0.3, 0.24, 0.06, 0.63, 3.08, -5.62, '#15181b'], [0.02, 0.05, 0.02, 0.63, 3.2, -5.585, '#ff5a45'], [2.72, 0.05, 2.1, 0, 1.98, -4.66, '#3a4249'], [2.3, 0.9, 0.05, 0, 2.42, -5.46, '#2b3238'], [0.5, 0.42, 0.42, -0.56, 2.22, -4.98, '#1f5f6b'], [0.5, 0.04, 0.34, -0.55, 2.995, -5.62, '#e9e2d0'], [0.1, 0.12, 0.1, -0.12, 3.03, -5.6, '#1597ad']]),
    needle: paintedGeo([[0.014, 0.1, 0.012, 0, 0.045, 0, '#ffd86b']]),
  });
}

export function createRig(E, o = {}) {
  const F = freightOf(E); if (!F) return null;
  const D = F.drive, P = E.api('player'), R = E.api('render'), g = new THREE.Group(), G = gearGeo(), M = paintMat();
  const mk = (geo, x, y, z) => { const m = new THREE.Mesh(geo, M); m.position.set(x, y, z); m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; g.add(m); return m; };
  mk(G.desk, 0, 0, 0); const lever = mk(G.lever, 0.3, 3.02, -5.6), brake = mk(G.brake, 0.96, 3.02, -5.6), cord = mk(G.cord, 0.12, 3.99, -5.15), needle = mk(G.needle, 0.63, 3.06, -5.585);
  const loco = D.loco(), pose = { x: 0, y: 0, z: 0, h: 0 }, pup = { x: 0, y: 0, z: 0, heading: 0, speed: 0, seat: 1, seatH: 0.5, visible: true, sync: null, noShade: true };
  let on = false, view = o.view || 'cab', thr = 0, brk = 0, hornT = 0, hornN = 0, rev = 0, stopT = 0, look = 0, hud = null, hudKey = '', cut = null, lastX = 0, lastZ = 0, sway = 0, mates = [], free = true, still = 0;
  const cam = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 68 };
  /** מקומי → עולם, לפי הקטר המצויר */
  const V = new THREE.Vector3(), W = (x, y, z) => V.set(x, y, z).applyMatrix4(loco.matrixWorld);
  function readPose() { loco.updateMatrixWorld(true); pose.x = loco.position.x; pose.y = loco.position.y; pose.z = loco.position.z; pose.h = -loco.rotation.y; }
  pup.sync = (q) => { readPose(); const p = W(...SEAT.me); q.x = p.x; q.y = p.y; q.z = p.z; q.heading = pose.h; };
  const down = (a) => { const I = typeof E.input === 'function' ? E.input() : E.input; return !!(I && I.down && I.down(a)); };
  const tap = (a) => { const I = typeof E.input === 'function' ? E.input() : E.input; return !!(I && I.pressed && I.pressed(a)); };

  function ride(yes) {
    if (yes === on) return; on = yes;
    if (on) { loco.add(g); readPose(); lastX = pose.x; lastZ = pose.z; P.setControlEnabled(false); const p = W(...SEAT.me); pup.x = p.x; pup.y = p.y; pup.z = p.z; pup.heading = pose.h; P.teleport(p.x, p.z, pose.h); P.puppet(pup); }
    else { g.removeFromParent(); P.puppet(null); P.setControlEnabled(true); R.setCameraOverride(null); readPose(); const q = W(SEAT.step[0] * (o.side || 1), 0, SEAT.step[2]), at = P.position(); if (Math.hypot(at.x - q.x, at.z - q.z) < 25) P.teleport(q.x, q.z, pose.h); /* טעינה באמצע הנסיעה כבר העבירה את יוסף — לא מחזירים אותו לקטר */ mates = []; }
    hudShow();
  }
  function horn(sec = 0.9) { if (hornT > 0) return false; hornT = Math.max(0.7, sec); hornN++; readPose(); try { E.api('audio').play('dieselHorn', { x: pose.x, y: pose.y + 3.5, z: pose.z, volume: 1, d: sec }); } catch { /* */ } if (o.onHorn) o.onHorn(); return true; }

  // ---------- הלוח ----------
  function hudShow() {
    if (typeof document === 'undefined') return;
    if (!on || !free) { if (hud) { hud.remove(); hud = null; hudKey = ''; } return; }
    if (hud) return;
    if (!document.getElementById('tc-loco-css')) { const s = document.createElement('style'); s.id = 'tc-loco-css'; s.textContent = HUD_CSS; document.head.appendChild(s); }
    hud = document.createElement('div'); hud.className = 'tc-loco'; hud.innerHTML = '<div class="s"><i></i><i></i><i></i></div><div class="v"><b>0</b><small></small></div><div class="t"><b></b><small></small><div class="bar"><i></i><u></u></div></div>'; document.body.appendChild(hud);
  }
  /** info: { limit, sig: 'red'|'yellow'|'green'|null, title, sub, off (מ' עד העצירה), tol } */
  function board(info) {
    hudShow(); if (!hud) return; const S = D.state(), kmh = Math.round(S.kmh), off = info.off, near = Number.isFinite(off) && Math.abs(off) < 14;
    const key = [kmh, info.limit, info.sig, info.title, info.sub, near ? off.toFixed(1) : ''].join('|'); if (key === hudKey) return; hudKey = key;
    const q = (c) => hud.querySelector(c); q('.v b').textContent = kmh; q('.v small').textContent = info.limit ? `עד ${info.limit} קמ״ש` : 'קמ״ש'; q('.v').classList.toggle('hot', !!info.limit && kmh > info.limit + 1);
    hud.querySelectorAll('.s i').forEach((e, i) => { const c = ['#ff4a36', '#ffc23a', '#4fe08a'][i], v = info.sig === ['red', 'yellow', 'green'][i]; e.classList.toggle('on', v); e.style.color = v ? c : ''; }); q('.s').style.display = info.sig === undefined ? 'none' : '';
    q('.t b').textContent = info.title || ''; q('.t small').textContent = info.sub || ''; q('.bar').style.display = near ? '' : 'none';
    if (near) { q('.bar i').style.width = `${(info.tol / 14) * 100}%`; q('.bar u').style.left = `${50 - clamp(off / 14, -1, 1) * 48}%`; q('.bar u').style.background = Math.abs(off) < info.tol ? '#8dffb0' : '#ffd98a'; }
  }

  // ---------- צעד ----------
  // ctl: { thr, brk } — הבמה נוהגת (סרטון); בלי — השחקן
  function step(dt, ctl) {
    if (!on) return; const S = D.state(), v = S.v;
    if (hornT > 0) hornT -= dt;
    if (ctl) { thr = ctl.thr || 0; brk = ctl.brk || 0; } else if (!free) { thr = 0; brk = 1; } else {
      const up = down('up'), dn = down('down');
      if (Math.abs(v) < 0.08) stopT += dt; else stopT = 0;
      // S בנסיעה — בלם. אחרי עצירה מלאה צריך לשחרר וללחוץ שוב כדי לנסוע אחורה: בלי זה כל עצירה מדויקת הייתה בורחת
      if (!dn) rev = stopT > 0.25 ? 1 : 0; const back = dn && (rev || v < -0.08) && v < 0.08 && !up;
      const T = up ? (v < -0.1 ? 0 : 1) : back ? -1 : 0, B = up ? (v < -0.1 ? 1 : 0) : back ? 0 : dn ? 1 : Math.abs(v) < 0.35 ? 0.5 : 0;
      thr += clamp(T - thr, -dt * 3, dt * 1.6); if (!T) thr = Math.abs(thr) < 0.05 ? 0 : thr; brk += clamp(B - brk, -dt * 4, dt * 3.2);
      if (brk > 0.3 && thr > 0) thr = 0;
      if (tap('horn')) horn();
      if (tap('camera')) { view = VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]; }
      look += clamp((down('right') ? 1 : 0) - (down('left') ? 1 : 0) - look, -dt * 3, dt * 3);
    }
    if (S.bump > 0.4) { try { E.play('clank'); } catch { /* */ } }
    D.set(thr, brk);
    // הגוף האמיתי של יוסף נוסע עם הקטר: הקול, הרחובות והתנועה מסביב נטענים לפיו
    const dx = loco.position.x - lastX, dz = loco.position.z - lastZ; if (dx || dz) { if (Math.hypot(dx, dz) > 30) { const p = W(...SEAT.me); P.teleport(p.x, p.z, pose.h); } else P.drift(dx, dz); lastX = loco.position.x; lastZ = loco.position.z; }
    still = Math.abs(v) < 0.05 ? still + dt : 0;
  }
  const fx = addFx({ frame(dt) {
    if (!on) return; readPose(); const S = D.state();
    lever.rotation.x = 0.5 - 1.0 * Math.max(0, thr) + 0.35 * Math.max(0, -thr); brake.rotation.y = -1.1 * brk; needle.rotation.z = 1.9 - (S.kmh / 50) * 3.8; cord.scale.y = hornT > 0 ? 1.22 : 1;
    sway += dt * Math.min(14, Math.abs(S.v)); const a = Math.min(1, Math.abs(S.v) / 8), jy = Math.sin(sway * 1.45) * 0.008 * a + Math.sin(sway * 3.7) * 0.004 * a, jx = Math.sin(sway * 0.8) * 0.012 * a;
    for (const m of mates) if (E.api('npc').get(m.id)) { const p = W(...m.at); E.api('npc').spawn(m.id, { x: p.x, z: p.z, y: p.y, heading: pose.h + (m.turn || 0), state: 'sit' }); }
    if (cut) { const p = cut(dt); if (p) { cam.x = p.x; cam.y = p.y; cam.z = p.z; cam.lx = p.lx; cam.ly = p.ly; cam.lz = p.lz; cam.fov = p.fov || 50; pup.visible = p.me !== false; R.setCameraOverride(cam); } return; }
    let c, l, fov = 68; const y = look * 1.15;
    if (view === 'eye') { c = [0.62 + jx, 3.52 + jy, -5.0]; l = [0.5 + Math.sin(y) * 10, 3.2, -5 - Math.cos(y) * 10]; } else if (view === 'cab') { c = [0.02 + jx, 3.72 + jy, -4.36]; l = [-0.02 + Math.sin(y) * 7, 2.92, -4.36 - Math.cos(y) * 7]; /* לפני הראש של יוסף: מאחוריו הוא הסתיר פינה */ fov = 72; } else { const h = pose.h + look * 1.5; c = null; const x = pose.x - Math.sin(h) * 4 + Math.cos(h) * 11, z = pose.z + Math.cos(h) * 4 + Math.sin(h) * 11; cam.x = x; cam.y = pose.y + 5.4; cam.z = z; cam.lx = pose.x + Math.sin(pose.h) * 9; cam.ly = pose.y + 2; cam.lz = pose.z - Math.cos(pose.h) * 9; }
    if (c) { let p = W(...c); cam.x = p.x; cam.y = p.y; cam.z = p.z; p = W(...l); cam.lx = p.x; cam.ly = p.y; cam.lz = p.z; }
    pup.visible = view !== 'eye'; cam.fov = fov; R.setCameraOverride(cam);
  } });
  D.take(o.at, o.i);
  return {
    D, F, ride, step, board, horn, W, pose: () => { readPose(); return pose; }, get on() { return on; }, get view() { return view; }, set view(v) { view = v; }, horns: () => hornN, still: () => still, get honking() { return hornT > 0; },
    /** דמות שיושבת בתא: rig.mate('elyakim') */
    mate(id, at = SEAT.mate, turn = 0) { mates = mates.filter((m) => m.id !== id); mates.push({ id, at, turn }); if (on && !E.api('npc').get(id)) { const p = W(...at); E.api('npc').spawn(id, { x: p.x, z: p.z, y: p.y, heading: pose.h, state: 'sit' }); } },
    unmate(id) { mates = mates.filter((m) => m.id !== id); },
    /** נועל את הידיות (סרטון). cut: (dt) → מצלמה */
    lock(yes) { free = !yes; if (yes) { thr = 0; brk = 1; } hudShow(); }, film(f) { cut = f || null; if (!f) pup.visible = true; },
    /** איפה לעלות: ליד המדרגות של התא, על הקרקע */
    ladder(side = 1) { readPose(); const p = W(SEAT.step[0] * side + side * 0.5, 0, SEAT.step[2]); return { x: p.x, z: p.z, h: pose.h - side * Math.PI / 2 }; },
    dispose() { if (on) ride(false); removeFx(fx); g.removeFromParent(); R.setCameraOverride(null); if (hud) { hud.remove(); hud = null; } D.free(); },
  };
}
