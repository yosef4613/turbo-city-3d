// "החזרה הגנרלית" (rehearsal): המיקרופונים על המעמדים, והחזרה המצולמת באולפן — הבנים שרים את הפזמון, ומרדכי מנצח מהכיסא.
// הקול: אותה מקהלה מסונתזת של ההופעה (ch56_choir_sound.js), מהפזמון הראשון. F — מדלג לסוף.
import * as THREE from 'three';
import { registerProps } from '../actions/props.js';
import { mat, cyl, sphere } from '../jobs/fx.js';
import { registerFilm } from './act_room.js';
import { cut, onStep } from '../actions/ch1_rooms.js';
import { CONDUCT } from '../../player/gestures.js';

// הקול מתרנדר כמה שניות: מתחילים כשהמיקרופונים מוצבים באולפן, הרבה לפני החזרה
let voice = null;
const warm = () => (voice = voice || import('../actions/ch56_choir_sound.js').then((C) => C.prepareChoir()).catch(() => null));
const put = (o, x, y, z) => { o.position.set(x, y, z); return o; };
registerProps({
  // מעמד מיקרופון. h — גובה המיקרופון; הזרוע פונה ל-‎+Z
  mic_stand: (o) => {
    warm();
    const h = o.h || 1.4, g = new THREE.Group(), k = mat('#23272e', { r: 0.45, m: 0.6 }), arm = cyl(0.009, 0.26, k);
    g.add(put(cyl(0.15, 0.025, k), 0, 0.013, 0), put(cyl(0.013, h - 0.06, k), 0, h / 2 - 0.03, 0));
    arm.rotation.x = 1.25; g.add(put(arm, 0, h - 0.03, 0.12), put(sphere(0.036, mat('#8b929b', { r: 0.4, m: 0.5 })), 0, h + 0.01, 0.25));
    return { group: g, size: [0.3, h, 0.3], height: h, dispose() {} };
  },
});

const FROM = 17.2, LEN = 20, SPB = 60 / 96; // הפזמון הראשון: 32 פעימות
const SHOTS = [
  [0, [0.9, 1.75, -16.6], [1, 1.05, -11.4], 58], [5, [1.55, 1.3, -13.35], [1, 1.12, -11.6], 38],
  [10, [-3.6, 1.5, -11.9], [1.6, 1.05, -11.5], 44], [15, [0.1, 1.5, -12.0], [0.8, 1.2, -15.2], 42], [18.4, [0.9, 1.7, -16.4], [1, 1.05, -11.4], 54],
];
registerFilm('pir_rehearsal', ({ E, R, people, live, done }) => {
  const A = () => E.api('audio'), boys = ['ss_pir_a', 'ss_pir_b', 'ss_pir_solo', 'ss_pir_c', 'ss_pir_d'].map((id) => people.get(id)).filter(Boolean), H = R.people.get('mordechai');
  if (!boys.length) { done(); return; }
  let t = -1.6, over = false, shot = -1, held = true, buf = null, play = false, sung = false, bar = -1;
  // אם הקול לא מוכן תוך 6 שנ' — מתחילים, והוא נכנס במקום הנכון כשהוא מוכן
  warm().then((b) => { buf = (A().placeBuffer && b) || false; });
  let wait = 6;
  cut(E, R, [0.4, 1.7, -12.4], [0.8, 1.25, -15.2], 44);
  const end = () => { over = true; voice = null; try { A().stopMusic('pir-reh'); } catch { /* */ } for (const P of boys) { P.anim.gesture(null); P.anim.talk(false); } if (H) H.anim.gesture(null); import('../actions/ch56_choir_sound.js').then((C) => C.dropChoir()).catch(() => {}); if (live()) done(); };
  onStep(R, (dt) => {
    if (over) return; if (!live()) { end(); return; }
    const f = !!(E.actionDown && E.actionDown()); if (held && !f) held = false; else if (!held && f) { end(); return; }
    if (t < 0 && buf === null && (wait -= dt) > 0) { t = Math.min(-0.8, t + dt); } else t += dt;
    if (H) { CONDUCT.b = Math.max(-1, t / SPB); CONDUCT.big = t < 0 ? 0.2 : 0.55; CONDUCT.n = 4; H.anim.gesture('conduct', 0.6); }
    if (t < 0) return;
    if (buf && !sung) { sung = true; try { A().placeBuffer('pir-reh', buf, { volume: 0.85, offset: FROM + t }); } catch { /* */ } }
    if (!play) { play = true; for (const P of boys) P.anim.talk(true); }
    let k = 0; SHOTS.forEach((q, i) => { if (t >= q[0]) k = i; }); if (k !== shot) { shot = k; cut(E, R, ...SHOTS[k].slice(1)); }
    // תנועות היד של הקבוצה, כל שמונה פעימות
    const b = Math.floor(t / SPB / 8); if (b !== bar) { bar = b; const g = ['open', 'thanks', 'open', 'thanks'][b % 4]; for (const P of boys) P.anim.gesture(g, 3.6); }
    if (t > LEN) end();
  });
});
