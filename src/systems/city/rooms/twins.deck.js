// גשר השמיים של מגדלי התאומים — בתוך התיבה של הגשר בעולם, בגובה 118 מ' (r4-inside-towers).
// התיבה שבחוץ חד־צדדית, ולכן מבפנים רואים את העיר. כאן רק רצפה (עם פס זכוכית אמיתי באמצע), מסגרות, תקרה, מעקים ושלטים.
import * as THREE from 'three';
import { twinCenters, EXTRA } from '../skytower/layout.js';

export default ({ env, ctx }) => {
  const [A, B] = twinCenters(), L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
  const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, Y = env.H(A[0], A[1]) + 0.05 + EXTRA.twins.bridgeY + 0.08;
  const E = 8.7, HW = 1.8, GW = 0.6; // חצי אורך, חצי רוחב, חצי רוחב פס הזכוכית
  // (s לאורך הגשר ממערב למזרח, t לרוחבו — חיובי דרומה)
  const W = (s, t) => [mx + ux * s - uz * t, mz + uz * s + ux * t];
  const local = (x, z) => [(x - mx) * ux + (z - mz) * uz, -(x - mx) * uz + (z - mz) * ux];
  const EAST = Math.atan2(ux, -uz), WEST = EAST - Math.PI, NORTH = EAST - Math.PI / 2;
  const sp = (s, heading) => { const [x, z] = W(s, 0); return { x, z, heading }; };
  const act = (id, s, t, o) => { const [x, z] = W(s, t); return { id, x, z, ...o }; };
  // "קירות" להליכה: שורות תיבות קטנות לאורך הצדדים ובקצוות (התיבות ישרות לצירים, והגשר מוטה מעט).
  // הרצפה מוגדרת מעט מעבר להן, כך שיוסף אף פעם לא דורך על "אין רצפה"
  const walls = [];
  for (let i = 0; i < 14; i++) { const s = -E + (2 * E * (i + 0.5)) / 14; walls.push([s, -2.0, E / 14, 0.5], [s, 2.0, E / 14, 0.5]); }
  for (let i = -1; i <= 1; i++) walls.push([-E - 0.2, i, 0.5, 0.52], [E + 0.2, i, 0.5, 0.52]);
  let signs = [];
  const makeSign = (text, sub, w, h) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round((512 * h) / w); const g = cv.getContext('2d'), H = cv.height;
    g.fillStyle = '#122c4a'; g.fillRect(0, 0, 512, H); g.strokeStyle = '#8fc4f0'; g.lineWidth = 6; g.strokeRect(5, 5, 502, H - 10);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = `800 ${H * 0.36}px Rubik,Assistant,Arial,sans-serif`; g.fillText(text, 256, H * 0.34, 480);
    g.fillStyle = '#9fd4ff'; g.font = `600 ${H * 0.25}px Rubik,Assistant,Arial,sans-serif`; g.fillText(sub, 256, H * 0.72, 480);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex }); mat.fog = false;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  };
  // שלט שפונה אל מי שמגיע מכיוון heading
  const hang = (s, t, y, heading, text, sub, w = 1.7, h = 0.5) => { const me = makeSign(text, sub, w, h), [x, z] = W(s, t); me.position.set(x, Y + y, z); me.rotation.y = -heading; ctx.api('render').add(me); signs.push(me); };

  return {
    id: 'twins_bridge', name: 'גשר השמיים',
    ground: (x, z) => { const [s, t] = local(x, z); return Math.abs(s) < E + 0.3 && Math.abs(t) < HW + 0.3 ? Y : null; },
    boxes: [[-E + 0.2, -1.6, 0.5, 0.5], [-E + 0.2, 1.6, 0.5, 0.5], [E - 0.2, -1.6, 0.5, 0.5], [E - 0.2, 1.6, 0.5, 0.5], [-3.4, 1.75, 0.75, 0.45], [4.6, 1.75, 0.75, 0.45], [2.6, -1.7, 0.25, 0.45], ...walls]
      .map(([s, t, a, b]) => { const [x, z] = W(s, t); return { minX: x - a, maxX: x + a, minZ: z - b, maxZ: z + b, top: Y + 1.2 }; }),
    spots: { main: sp(-E + 1.3, EAST), west: sp(-E + 1.3, EAST), east: sp(E - 1.3, WEST) },
    actions: [
      act('to_office', -E + 0.8, 0, { r: 1.2, text: 'בחזרה אל המשרדים', sub: 'מגדל מערבי, קומה 29', run: (D) => { D.room('twins', { room: 'foyer', at: [10.2, -7], yaw: -Math.PI / 2 }); } }),
      act('to_lounge', E - 0.8, 0, { r: 1.2, text: 'להיכנס אל הטרקלין', sub: 'מגדל מזרחי', run: (D) => { D.room('twins', { room: 'lounge', at: [-8.4, -7.4], yaw: Math.PI / 2 }); } }),
      act('scope', 2.6, -1.25, { r: 1.0, text: 'משקפת', sub: 'אל כל העיר, צפונה', run: (D) => { const [x, z] = W(2.6, -2.1); D.scope({ x, y: Y + 1.6, z, yaw: NORTH, pitch: -0.14 }); } }),
      act('glass', -1.5, 0, { r: 1.2, text: 'לעמוד על הזכוכית ולהביט למטה', run: (D) => { const [x, z] = W(-1.5, 0); D.scope({ x, y: Y - 0.2, z, yaw: NORTH, pitch: -0.7 }); D.toast('118 מטר. הברכיים מוסרות ד״ש.'); } }),
    ],
    build(g, { col, IN }) {
      const floor = col('#8fa2b4'), floor2 = col('#7d90a3'), steel = col('#d5dde4'), dark = col('#3a4a5a'), blue = col('#2f6fae'), shine = col('#eaf6ff'), lamp = col('#eef6ff'), mat = col('#24476b');
      const P = (s, y, t) => { const [x, z] = W(s, t); return [x, Y + y, z]; };
      // מרובע שפונה אל הכיוון n (במערכת s, y, t)
      const face = (a, b, c, d, n, color, par = IN) => {
        const q = [a, b, c, d].map((p) => P(...p)), N = [ux * n[0] - uz * n[2], n[1], uz * n[0] + ux * n[2]];
        const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], e2 = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
        const dot = (e1[1] * e2[2] - e1[2] * e2[1]) * N[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * N[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * N[2];
        const r = dot < 0 ? [q[0], q[3], q[2], q[1]] : q;
        g.quad(r[0], r[1], r[2], r[3], N, color, [0, 0], [1, 0], [1, 1], [0, 1], par);
      };
      const slab = (s0, s1, t0, t1, y, color, par) => face([s0, y, t0], [s1, y, t0], [s1, y, t1], [s0, y, t1], [0, 1, 0], color, par);
      const bar = (a, b, th, color, par = IN) => { const p = P(...a), q = P(...b); g.beam(p[0], p[1], p[2], q[0], q[1], q[2], th, color, par); };
      // רצפה משני צדי הזכוכית, באריחים בשני גוונים
      const n = 12, dl = (2 * E) / n;
      for (let i = 0; i < n; i++) for (const k of [-1, 1]) slab(-E + i * dl, -E + (i + 1) * dl, k * GW, k * HW, 0, (i + (k > 0 ? 1 : 0)) % 2 ? floor : floor2);
      // הקצוות אטומים; באמצע — זכוכית: מסגרת, קורות דקות ושני פסי ברק
      const G0 = -E + 2.4, G1 = E - 2.4;
      slab(-E, G0, -GW, GW, 0, mat); slab(G1, E, -GW, GW, 0, mat);
      for (const t of [-GW, GW]) { bar([G0, -0.01, t], [G1, -0.01, t], 0.09, steel); bar([-E, 0.005, t * 1.14], [E, 0.005, t * 1.14], 0.035, lamp, IN); }
      const k = 8; for (let i = 0; i <= k; i++) { const s = G0 + ((G1 - G0) * i) / k; bar([s, -0.02, -GW], [s, -0.02, GW], 0.055, steel); }
      for (let i = 0; i < k; i++) { const s = G0 + ((G1 - G0) * i) / k; bar([s + 0.25, -0.015, -0.42], [s + 0.6, -0.015, -0.02], 0.018, shine); bar([s + 0.4, -0.015, -0.48], [s + 0.62, -0.015, -0.23], 0.01, shine); }
      // צדדים: אדן, מעקה, עמודים ומסגרות חלון; ומעליהם קורות תקרה ושני פסי אור
      for (const k2 of [-1, 1]) {
        const t = k2 * HW;
        face([-E, 0, t], [E, 0, t], [E, 0.22, t], [-E, 0.22, t], [0, 0, -k2], dark);
        bar([-E, 0.23, t], [E, 0.23, t], 0.07, steel); bar([-E, 1.08, t - k2 * 0.12], [E, 1.08, t - k2 * 0.12], 0.08, steel); bar([-E, 0.65, t], [E, 0.65, t], 0.025, blue);
        for (let i = 0; i <= 8; i++) { const s = -E + (2 * E * i) / 8; bar([s, 0, t], [s, 3.15, t], 0.1, steel); bar([s, 1.08, t - k2 * 0.12], [s, 1.08, t], 0.04, dark); }
        bar([-E, 3.15, t], [E, 3.15, t], 0.14, steel);
        bar([-E, 3.12, k2 * 1.15], [E, 3.12, k2 * 1.15], 0.09, lamp, IN);
      }
      for (let i = 0; i <= 8; i++) { const s = -E + (2 * E * i) / 8; bar([s, 3.2, -HW], [s, 3.2, HW], 0.1, steel); }
      // קצוות: קיר המגדל עם דלת זכוכית מוארת (פונה רק פנימה, כדי לא להסתיר את המצלמה)
      for (const k2 of [-1, 1]) {
        const s = k2 * E, nrm = [-k2, 0, 0], panel = (t0, t1, y0, y1, color, par = IN, o = 0) => face([s - k2 * o, y0, t0], [s - k2 * o, y0, t1], [s - k2 * o, y1, t1], [s - k2 * o, y1, t0], nrm, color, par);
        panel(-HW, -0.95, 0, 3.2, dark); panel(0.95, HW, 0, 3.2, dark); panel(-0.95, 0.95, 2.45, 3.2, dark);
        panel(-0.95, 0.95, 0, 2.45, col('#bfe3fb'), IN);
        for (const t of [-0.95, 0, 0.95]) panel(t - 0.04, t + 0.04, 0, 2.45, steel, IN, 0.02);
        panel(-0.95, 0.95, 2.45, 2.54, steel, IN, 0.02); for (const t of [-0.2, 0.2]) panel(t - 0.025, t + 0.025, 0.85, 1.35, blue, IN, 0.04);
        for (const t of [-1.4, 1.4]) panel(t - 0.06, t + 0.06, 0.4, 2.6, lamp, IN, 0.02);
      }
      // המשקפת: עמוד וגוף
      { const [x, z] = W(2.6, -1.45); g.cyl(x, Y, z, 0.16, 0.08, 1.2, 8, steel, IN); bar([2.6, 1.34, -1.2], [2.6, 1.34, -1.72], 0.22, blue); }
      // ספסל קטן ועציצים
      for (const s of [-3.4, 4.6]) { bar([s - 0.7, 0.45, 1.45], [s + 0.7, 0.45, 1.45], 0.12, col('#8a5f3c')); bar([s - 0.7, 0.45, 1.58], [s + 0.7, 0.45, 1.58], 0.12, col('#8a5f3c')); for (const o of [-0.55, 0.55]) bar([s + o, 0, 1.5], [s + o, 0.42, 1.5], 0.08, dark); }
      for (const [s, t] of [[-E + 0.5, -1.35], [-E + 0.5, 1.35], [E - 0.5, -1.35], [E - 0.5, 1.35]]) { const [x, z] = W(s, t); g.cyl(x, Y, z, 0.2, 0.26, 0.5, 8, col('#56636f'), IN); g.cyl(x, Y + 0.5, z, 0.34, 0.05, 0.75, 7, col('#3f7a3c'), IN); g.cyl(x, Y + 0.85, z, 0.26, 0.02, 0.6, 7, col('#558f45'), IN); }
    },
    open() {
      // שלטי כיוון: תלויים מהתקרה, אחד לכל כיוון הליכה, ומעל כל דלת
      hang(-2.6, 0, 2.62, EAST, 'טרקלין ←  המגדל המזרחי', 'ספרייה · קפה · דגם העיר — 11 מ׳');
      hang(2.6, 0, 2.62, WEST, 'המשרדים ←  המגדל המערבי', 'קומה 29 — 11 מ׳');
      hang(E - 0.06, 0, 2.82, EAST, 'הטרקלין', 'מגדל מזרחי', 1.7, 0.5);
      hang(-E + 0.06, 0, 2.82, WEST, 'המשרדים', 'מגדל מערבי · קומה 29', 1.7, 0.5);
      hang(0.4, -1.72, 1.55, NORTH, 'צפונה: השכונות והגבעות', 'גובה: 118 מ׳ מעל הרחוב', 1.2, 0.36);
      hang(0.4, 1.72, 1.55, NORTH + Math.PI, 'דרומה: מרכז העסקים', 'מגדל הרקיע — כ־700 מ׳ דרום־מזרחה', 1.2, 0.36);
    },
    close() { for (const me of signs) { ctx.api('render').remove(me); me.geometry.dispose(); me.material.map.dispose(); me.material.dispose(); } signs = []; },
  };
};
