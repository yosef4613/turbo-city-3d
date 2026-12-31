// המצביע (r8-clear): חץ זהוב על הדבר הבא של המשימה, מצויר ב-DOM מעל התמונה — ולכן רואים אותו דרך קירות, בתוך מבנה ובקומה אחרת,
// בלי אף קריאת ציור. מחוץ למסך — בשוליים, מסובב אל המקום. loud — גדול ופועם (אחרי דקה בלי התקדמות).
// set({x, y, z, top?, label, loud} | null) · frame() פעם בפריים.
import { h } from './dom.js';

const EDGE = 0.8; // כמה מחצי המסך (אליפסה) מותר לחץ שבשוליים
const metres = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' ק"מ' : d < 20 ? Math.max(1, Math.round(d)) + " מ'" : Math.round(d / 10) * 10 + " מ'");

export function createPointer(root, api) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 48 48'); path.setAttribute('d', 'M24 45 L5 20 H16 V4 H32 V20 H43 Z'); svg.append(path);
  const text = h('span', { class: 'pt-t' }), el = h('div', { class: 'missionptr hide-cine', 'aria-hidden': 'true' }, svg, text);
  root.append(el);
  let q = null, shown = false, txt = '', cls = '', rot = null, under = false;
  const show = (on) => { if (on !== shown) { shown = on; el.classList.toggle('on', on); } };
  return {
    set(p) { q = p && Number.isFinite(p.x) && Number.isFinite(p.z) ? p : null; if (!q) show(false); },
    state: () => (q ? { ...q, shown, text: txt, edge: /edge/.test(cls) } : null),
    /** me — איפה השחקן (בתוך מבנה: הבובה) */
    frame(me) {
      if (!q) return;
      const cam = api('render', 'camera');
      if (!cam || !cam.matrixWorldInverse) { show(false); return; }
      const d = me ? Math.hypot(q.x - me.x, q.z - me.z) : 0;
      if (me && d < 1.3 && Math.abs(q.y - (me.y || 0)) < 2) { show(false); return; } // עומדים עליו
      const y = q.y + (q.top || 1.5) + 0.35, v = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements;
      const cx = v[0] * q.x + v[4] * y + v[8] * q.z + v[12], cy = v[1] * q.x + v[5] * y + v[9] * q.z + v[13], cz = v[2] * q.x + v[6] * y + v[10] * q.z + v[14];
      const w = Math.max(0.05, Math.abs(cz)), behind = cz > -0.05;
      let sx = (cx * P[0]) / w, sy = (cy * P[5]) / w; // −1..1, למעלה חיובי
      if (behind && Math.abs(sx) < 0.3) sx = sx < 0 ? -0.3 : 0.3;
      if (behind) sy = -Math.abs(sy) - 0.4;
      const r = Math.hypot(sx, sy), edge = behind || r > EDGE;
      if (edge) { sx *= EDGE / r; sy *= EDGE / r; sy = Math.max(-0.52, sy); } // למטה יש הנחיה וכתוביות
      const W = root.clientWidth || innerWidth, Hh = root.clientHeight || innerHeight;
      el.style.transform = `translate(${((sx + 1) * W * 0.5).toFixed(1)}px, ${((1 - sy) * Hh * 0.5).toFixed(1)}px)`;
      // בראש המסך עומד כרטיס המשימה: שם הכיתוב יורד אל מתחת לחץ, ולא מכסה את ההוראה
      const low = Math.abs(sx) < 0.34 && ((1 - sy) * Hh) / 2 < Hh * 0.13 + (q.loud ? 150 : 90);
      if (low !== under) { under = low; el.classList.toggle('under', low); }
      const a = edge ? Math.round((Math.atan2(sx, -sy) * 180) / Math.PI) : 0; // החץ מצביע למטה; 0 — אל המקום שמתחתיו
      if (a !== rot) { rot = a; svg.style.transform = `rotate(${-a}deg)`; }
      const t = (q.label ? q.label + ' · ' : '') + metres(d), c = (q.loud ? 'loud ' : '') + (edge ? 'edge' : '');
      if (t !== txt) { txt = t; text.textContent = t; }
      if (c !== cls) { cls = c; el.classList.toggle('loud', !!q.loud); el.classList.toggle('edge', edge); }
      show(true);
    },
  };
}
