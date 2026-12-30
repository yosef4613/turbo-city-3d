// החפצים של "האורח מחדר 7" (data/story/side/room7.json): סרט כחול עם מספר, הרשימה, השטנדר, ארגז הכלים והמברג
import * as THREE from 'three';
import { registerProps, canvasTex, text, plane } from '../actions/props.js';
import { mat, box, cyl } from '../jobs/fx.js';

const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

registerProps({
  // סרט הדבקה: o.num, o.sub — כתב יד בעיפרון; o.old — מצהיב וישן
  tape: (o) => {
    const g = new THREE.Group(), w = o.w || 0.34, h = o.h || 0.1;
    const tex = canvasTex(384, Math.round((384 * h) / w), (q, W, H) => {
      q.fillStyle = o.old ? '#d6c48a' : '#2f7fd1'; q.fillRect(0, 0, W, H);
      q.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < W; i += 9) q.fillRect(i, 0, 3, H);
      text(q, o.num || '', o.sub ? W * 0.84 : W / 2, H / 2, H * 0.78, o.old ? '#4a3a1c' : '#ffffff', 900, 'ltr');
      if (o.sub) text(q, o.sub, o.num ? W * 0.38 : W / 2, H / 2, Math.min(H * 0.55, (W * 1.7) / o.sub.length), o.old ? '#4a3a1c' : '#eaf3ff', 700);
    });
    g.add(at(plane(w, h, tex, { ds: true, r: 0.85, e: 0.25 }), 0, h / 2, 0.004));
    return { group: g, size: [w, h, 0.01], height: h, flat: true, dispose: own(g) };
  },
  // הרשימה על הקיר: 45 שורות, כמעט הכול מחוק
  worklist: () => {
    const g = new THREE.Group(), w = 0.72, h = 1.02;
    const tex = canvasTex(512, 725, (q, W, H) => {
      q.fillStyle = '#efe6cf'; q.fillRect(0, 0, W, H); text(q, 'לתקן', W / 2, 44, 46, '#2b2b2b', 900);
      for (let i = 0; i < 45; i++) {
        const c = Math.floor(i / 15), y = 98 + (i % 15) * 40, x = W - 30 - c * 160, n = i + 1, len = 60 + ((i * 37) % 48);
        text(q, String(n), x - 6, y, 20, '#4a4a4a', 700, 'ltr');
        q.fillStyle = '#55524a'; if (n < 45) q.fillRect(x - 30 - len, y - 2, len, 4);
        if (n < 44) { q.strokeStyle = '#1f5fa8'; q.lineWidth = 3; q.beginPath(); q.moveTo(x + 6, y + 4); q.lineTo(x - 36 - len, y - 5); q.stroke(); }
        if (n === 45) { q.strokeStyle = '#b3261e'; q.lineWidth = 4; for (const r of [22, 26, 31]) { q.beginPath(); q.ellipse(x - 8, y, r, r * 0.7, 0.2, 0, Math.PI * 2); q.stroke(); } }
      }
    });
    g.add(at(plane(w, h, tex, { ds: true, r: 0.95, e: 0.12 }), 0, h / 2, 0.006));
    return { group: g, size: [w, h, 0.02], height: h, flat: true, dispose: own(g) };
  },
  // שטנדר (עמוד לימוד) מעץ. open(k) — מפסיק לנטות
  shtender: () => {
    const g = new THREE.Group(), b = new THREE.Group(), wd = mat('#7a5230', { r: 0.6 }), dk = mat('#5b3a20', { r: 0.7 }); g.add(b);
    for (const x of [-0.24, 0.24]) { b.add(at(box(0.05, 1.02, 0.06, wd), x, 0.55, 0)); b.add(at(box(0.06, 0.05, 0.42, dk), x, 0.03, 0)); }
    b.add(at(box(0.44, 0.05, 0.05, dk), 0, 0.3, 0)); b.add(at(box(0.44, 0.03, 0.26, wd), 0, 0.68, 0));
    const top = box(0.6, 0.03, 0.44, wd); top.rotation.x = 0.42; b.add(at(top, 0, 1.12, 0)); const lip = box(0.6, 0.05, 0.03, dk); b.add(at(lip, 0, 1.05, 0.2));
    // החריטה של הנגר, על משטח הספר
    const cut = plane(0.42, 0.15, canvasTex(420, 150, (q, W, H) => { q.clearRect(0, 0, W, H); text(q, 'יונה ב׳ · נגר', W / 2 + 2, H / 2 + 3, 62, 'rgba(255,226,180,0.55)', 800); text(q, 'יונה ב׳ · נגר', W / 2, H / 2, 62, '#2a160a', 800); }), { r: 0.9, transparent: true, e: 0.1 });
    cut.rotation.x = -Math.PI / 2 + 0.42; b.add(at(cut, 0, 1.139, 0.005)); b.rotation.z = 0.07;
    return { group: g, size: [0.62, 1.25, 0.46], height: 1.25, open(k) { b.rotation.z = 0.07 * (1 - k); }, dispose: own(g) };
  },
  toolbox: () => {
    const g = new THREE.Group(), wd = mat('#a4703c', { r: 0.7 }), st = mat('#aeb4b9', { m: 0.7, r: 0.35 }), rd = mat('#b3261e', { r: 0.5 });
    g.add(at(box(0.56, 0.03, 0.26, wd), 0, 0.02, 0)); for (const z of [-0.125, 0.125]) g.add(at(box(0.56, 0.17, 0.02, wd), 0, 0.1, z));
    for (const x of [-0.27, 0.27]) { g.add(at(box(0.02, 0.3, 0.26, wd), x, 0.16, 0)); } const r = cyl(0.014, 0.54, wd); r.rotation.z = Math.PI / 2; g.add(at(r, 0, 0.29, 0));
    [[-0.15, st, 0.2], [-0.05, rd, 0.16], [0.06, st, 0.24], [0.16, rd, 0.18]].forEach(([x, m, L], i) => { const t = cyl(0.014, L, m); t.rotation.x = 0.35; g.add(at(t, x, 0.17, i % 2 ? 0.05 : -0.04)); });
    return { group: g, size: [0.56, 0.31, 0.26], height: 0.31, dispose: own(g) };
  },
  screwdriver: () => {
    const g = new THREE.Group(); g.add(at(cyl(0.018, 0.11, mat('#b3261e', { r: 0.4 })), 0, 0.16, 0)); g.add(at(cyl(0.005, 0.13, mat('#c5cacd', { m: 0.8, r: 0.3 })), 0, 0.05, 0));
    return { group: g, size: [0.04, 0.22, 0.04], height: 0.22, dispose: own(g) };
  },
  // מברג ארוך שעומד על הבורג; open(k) — מסתובב
  longdriver: (o) => { // o.lean: [x, z] — כמה הידית נוטה אל היד
    const g = new THREE.Group(), h = new THREE.Group(), n = new THREE.Group(), L = o.lean || [0, 0]; h.add(at(cyl(0.007, 0.3, mat('#c5cacd', { m: 0.8, r: 0.3 })), 0, 0.15, 0)); const b = cyl(0.024, 0.15, mat('#b3261e', { r: 0.4 })); h.add(at(b, 0, 0.375, 0)); for (const s of [0, 1, 2]) { const r = box(0.052, 0.12, 0.008, mat('#7d1a14', { r: 0.5 })); r.rotation.y = (s * Math.PI) / 3; h.add(at(r, 0, 0.375, 0)); }
    n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(L[0], 0.42, L[1]).normalize()); n.add(h); g.add(n); return { group: g, size: [0.05, 0.45, 0.05], height: 0.45, open(k) { h.rotation.y = -k * 9.4; }, dispose: own(g) };
  },
  // בורג המעקה: ראש גדול על בסיס; open(k) — מסתובב
  railbolt: (o) => {
    const g = new THREE.Group(), pl = mat('#c8a24a', { m: 0.6, r: 0.35 }), st = mat('#8d9499', { m: 0.7, r: 0.4 }), h = new THREE.Group();
    g.add(at(box(0.2, 0.012, 0.16, pl), 0, 0.006, 0)); const c = cyl(0.036, 0.03, st); h.add(at(c, 0, 0.026, 0)); h.add(at(box(0.05, 0.006, 0.008, mat('#2a2d30')), 0, 0.043, 0)); g.add(at(h, 0, 0, 0)); void o;
    return { group: g, size: [0.2, 0.05, 0.16], height: 0.05, open(k) { h.rotation.y = k * 3.1; h.position.y = 0.012 * k; }, dispose: own(g) };
  },
});
