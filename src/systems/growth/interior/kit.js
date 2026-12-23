// מוסך טורבו גדל — ערכת הכלים לבניית פנים (K). הכול בצבע לקודקוד (בלי טקסטורות חוץ מאטלס השלטים בקנבס), 4 רשתות:
// main (MeshStandard), glow (פסי אור, מסכים, ניאון — לא מושפע מאור), glass (שקוף), signs (אטלס אחד, SignBoard של העיר),
// ועוד חלקים נעים (מתקנים, מכונאים, במה מסתובבת) כקבוצות. הצירים המקומיים: x לאורך החזית — באותו כיוון כמו u של מסגרת החוץ (frames.js; כשהחזית צפונה: מזרחה). שימו לב: כשעומדים בפנים ומסתכלים פנימה, x חיובי בצד שמאל, z פנימה (מהדלת), y למעלה מהרצפה.
// כיוון שלטים ופנים: FACE.door — פונה אל הכניסה (‎-z), FACE.back — אל העומק (+z), FACE.left — פונה אל ‎-x, ‏FACE.right — אל +x.
import * as THREE from 'three';
import { Geo, col } from '../../city/geo.js';
import { K as KK } from '../../city/materials.js';
import { SignBoard } from '../../city/signs.js';
import { carGeo, liftGeo, mechanic } from '../../city/growth/props3d.js';
import { occludable } from '../../../shared/interior_cam.js';

export const FACE = { door: Math.PI, back: 0, left: -Math.PI / 2, right: Math.PI / 2 };
const P0 = [KK.PLAIN, 0, 3, 0];
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const main = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfeaf6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.65 });
  main.fog = glow.fog = glass.fog = metal.fog = false;
  occludable(main); occludable(metal); // r3-interior-cam: מה שבין מצלמת הפנים ליוסף — שקוף
  MATS = { main, glow, glass, metal };
  return MATS;
}

// ציור טקסט לשלט: שורות (הראשונה מודגשת), רקע, מסגרת
export function textDraw(text, o = {}) {
  return (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (o.bg !== null) { g.fillStyle = o.bg || '#0a141d'; g.fillRect(0, 0, w, h); }
    if (o.frame) { g.strokeStyle = o.frame; g.lineWidth = Math.max(4, h * 0.05); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(text).split('\n');
    const fs = o.size || Math.min(h * (lines.length > 1 ? 0.34 : 0.6), (w * 1.6) / Math.max(4, Math.max(...lines.map((l) => l.length))));
    lines.forEach((l, i) => {
      g.font = `${i === 0 ? 900 : 600} ${i === 0 ? fs : fs * 0.66}px ${FONT}`;
      g.fillStyle = i === 0 ? o.fg || '#F5B700' : o.fg2 || '#eaf2f8';
      g.fillText(l, w / 2, lines.length === 1 ? h / 2 : h * ((i + 0.75) / (lines.length + 0.5)));
    });
  };
}

export function createKit({ layer, stage, place }) {
  const M = mats();
  // רמות ציור (אופציונלי, שלב 5 — מגדל): K.level(n) מעביר את כל הציור הבא (רשתות, שלטים, אור, חלקים נעים) לקבוצה נפרדת של רמה n; K.showLevels(n => bool) מציג רק רמות נבחרות
  // (כך בקומה אחת מצוירת רק הקומה הנוכחית). בלי K.level — רמה אחת כמו תמיד. אם השלב מגדיר K.onWalk(st) — הליבה קוראת לו בכל פריים עם מצב ההולך.
  let geo = new Geo(8192), glow = new Geo(1024), metal = new Geo(2048), glassG = new Geo(256);
  let board = new SignBoard();
  const group = new THREE.Group();
  const L0 = { geo, glow, metal, glassG, board, group: new THREE.Group() }; L0.group.name = 'level-0'; group.add(L0.group);
  const LV = new Map([[0, L0]]);
  let gcur = L0.group, curLevel = 0;
  group.name = 'garage-interior-' + place + '-' + stage;
  const segs = [], boxes = [], anims = [], lights = [], parts = new Set();
  const rooms = []; // r3-interior-cam: [x0,z0,x1,z1,h] — גובה התקרה למצלמת הפנים (ceilingAt)
  const todo = []; // עבודה שנדחתה ל-finishSteps (הציור הראשון של המסכים)
  let lightN = 0;
  const C = (c) => (typeof c === 'string' || typeof c === 'number' ? col(c) : c);
  const pick = (o) => (o && o.glow ? glow : o && o.metal ? metal : geo);

  const K = {
    stage, place, FACE, text: textDraw,
    part(name) { parts.add(name); },
    // ---- צורות ----
    box(x, y, z, w, d, h, c, o = {}) { pick(o).box(x, y, z, w, d, h, o.yaw ? -o.yaw : 0, C(c), P0, o.noTop ? { noTop: true } : o.bottom ? { bottom: true } : undefined); if (o.solid) K.col.box(x, z, (o.yaw ? Math.max(w, d) : w) / 2, (o.yaw ? Math.max(w, d) : d) / 2); },
    cyl(x, y, z, r0, r1, h, seg, c, o = {}) { pick(o).cyl(x, y, z, r0, r1, h, seg || 12, C(c), P0); if (o.solid) K.col.box(x, z, r0, r0); },
    beam(ax, ay, az, bx, by, bz, t, c, o = {}) { pick(o).beam(ax, ay, az, bx, by, bz, t, C(c), P0); },
    // משטח אופקי (רצפה/תקרה): up=true פונה למעלה
    flat(x0, z0, x1, z1, y, c, up = true, o = {}) {
      const g = pick(o), cc = C(c);
      const a = [x0, y, z0], b = [x1, y, z0], cq = [x1, y, z1], d = [x0, y, z1];
      if (up) g.quad(a, d, cq, b, [0, 1, 0], cc, [0, 0], [0, 0], [0, 0], [0, 0], P0); else g.quad(a, b, cq, d, [0, -1, 0], cc, [0, 0], [0, 0], [0, 0], [0, 0], P0);
    },
    // קיר אנכי בין שתי נקודות (y0..y1). הנורמל — שמאלה מכיוון a→b כשמסתכלים מלמעלה (x ימינה, z פנימה). both — שני הצדדים
    wall(ax, az, bx, bz, y0, y1, c, o = {}) {
      const g = pick(o), cc = C(c);
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      g.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [nx, 0, nz], cc, [0, 0], [0, 0], [0, 0], [0, 0], P0);
      if (o.both) g.quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], [-nx, 0, -nz], C(o.back || c), [0, 0], [0, 0], [0, 0], [0, 0], P0);
      if (o.solid !== false && y0 < 1.5) K.col.seg(ax, az, bx, bz, o.t || 0.12);
    },
    glassPane(x, y, z, w, h, yaw = 0) { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.glass); g.position.set(x, y + h / 2, z); g.rotation.y = yaw; g.renderOrder = 3; gcur.add(g); },
    // חדר מלבני: קירות פנימיים (פונים פנימה) עם פתחים. doors: [{side:'front'|'back'|'left'|'right', a, b, h}] —
    // a..b בקואורדינטות מוחלטות: x בצלעות front (z0) / back (z1), ‏z בצלעות left (x0) / right (x1). both — גם הצד החיצוני (outer)
    room(x0, z0, x1, z1, h, o = {}) {
      rooms.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), h]);
      const wc = o.wall || '#e8e4dc', dd = o.doors || [];
      // כל צלע: [ציר, קבוע, מ, עד, כיוון (+1/‎-1 — כך שהנורמל פונה פנימה)]
      const sides = { front: ['x', z0, x0, x1, 1], back: ['x', z1, x0, x1, -1], left: ['z', x0, z0, z1, -1], right: ['z', x1, z0, z1, 1] };
      for (const [name, [ax, k, lo, hi, dir]] of Object.entries(sides)) {
        const ds = dd.filter((d) => d.side === name).map((d) => [Math.max(lo, Math.min(d.a, d.b)), Math.min(hi, Math.max(d.a, d.b)), d.h || 2.2]).sort((p, q) => p[0] - q[0]);
        const piece = (s0, s1, y0, y1, solid) => {
          if (s1 - s0 < 0.01) return;
          const A = dir > 0 ? s0 : s1, B = dir > 0 ? s1 : s0;
          if (ax === 'x') K.wall(A, k, B, k, y0, y1, wc, { both: o.both, back: o.outer, solid });
          else K.wall(k, A, k, B, y0, y1, wc, { both: o.both, back: o.outer, solid });
        };
        let cur = lo;
        for (const [s0, s1, dh] of ds) { piece(cur, s0, 0, h, true); piece(s0, s1, dh, h, false); cur = s1; }
        piece(cur, hi, 0, h, true);
      }
      if (o.floor !== false) K.flat(x0, z0, x1, z1, o.floorY || 0, o.floor || '#8f979c', true);
      if (o.ceil !== false) K.flat(x0, z0, x1, z1, h, o.ceil || '#d8d6d0', false);
    },
    // שלט אנכי (מרכז x,z; תחתית y) שפונה לכיוון face (FACE.*), em — [יום, לילה]
    sign(x, y, z, w, h, draw, face = FACE.door, em = [0.5, 0.6], px = 512) {
      const cell = board.cell(px, Math.max(16, Math.round((px * h) / w)), draw, 1024);
      board.add(cell, new THREE.PlaneGeometry(w, h), x, y + h / 2, z, face, em);
    },
    floorText(x, z, w, h, draw, rot = 0, y = 0.012) {
      const cell = board.cell(256, Math.max(16, Math.round((256 * h) / w)), draw, 512);
      const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2);
      board.add(cell, g, x, y, z, rot, [0.35, 0.35]);
    },
    // מנורה: גוף זוהר + PointLight (עד 8 בכל פנים)
    lamp(x, y, z, w = 1.2, d = 0.25, c = '#fff6df', intensity = 14, dist = 14) {
      K.box(x, y - 0.08, z, w, d, 0.08, c, { glow: true });
      K.box(x, y, z, w + 0.1, d + 0.1, 0.06, '#3a3f44');
      if (lightN < 8 && intensity > 0) { const L = new THREE.PointLight(0xfff1d8, intensity, dist, 1.6); L.position.set(x, y - 0.3, z); gcur.add(L); lights.push(L); L.userData.level = curLevel; lightN++; }
    },
    // ---- חפצים מוכנים ----
    car(x, z, yaw, color, o = {}) { const m = new THREE.Mesh(carGeo(color, o), M.main); m.position.set(x, o.y || 0, z); m.rotation.y = yaw; gcur.add(m); K.col.box(x, z, Math.abs(Math.sin(yaw)) > 0.7 ? 2.3 : 1.0, Math.abs(Math.sin(yaw)) > 0.7 ? 1.0 : 2.3); parts.add('car'); return m; },
    lift(x, z, yaw, color, H = 1.6, period = 28) {
      for (const s of [-1, 1]) { const px = x + Math.cos(yaw) * s * 1.45, pz = z - Math.sin(yaw) * s * 1.45; K.box(px, 0, pz, 0.32, 0.5, 3.6, '#d9b52c', { yaw, solid: true }); K.box(px, 3.6, pz, 0.42, 0.6, 0.12, '#3a3f44', { yaw }); }
      const g = new THREE.Group();
      g.add(new THREE.Mesh(liftGeo(), M.metal));
      if (color) { const car = new THREE.Mesh(carGeo(color, {}), M.main); car.position.y = 0.16; g.add(car); }
      g.position.set(x, 0, z); g.rotation.y = yaw; gcur.add(g);
      if (color) K.col.box(x, z, 1.0, 2.3);
      anims.push((t) => { const c = (t % period) / period; const up = c < 0.12 ? c / 0.12 : c < 0.8 ? 1 : c < 0.92 ? 1 - (c - 0.8) / 0.12 : 0; g.position.y = up * H; });
      parts.add('lift');
      return g;
    },
    mechanic(x, z, yaw, suit = '#2d5f8a') { const m = mechanic(M.main, suit); m.group.position.set(x, 0, z); m.group.rotation.y = yaw; gcur.add(m.group); anims.push((t) => m.update(t)); K.col.box(x, z, 0.3, 0.3); parts.add('crew'); return m; },
    // חלק נע כלשהו (קבוצה של three + פונקציה)
    moving(obj, fn) { gcur.add(obj); anims.push(fn); return obj; },
    // מדף פלדה עם קופסאות: רוחב w לאורך x (או מסובב), עומק d, גובה h, n מדפים
    shelf(x, z, w, d, h, n = 4, yaw = 0, fill = ['#c9a24a', '#2f6fb0', '#c8312b', '#6d7a84', '#e0a020']) {
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [px, pz] = P((sx * w) / 2, (sz * d) / 2); K.box(px, 0, pz, 0.05, 0.05, h, '#3b5e7d', { metal: true }); }
      for (let i = 0; i < n; i++) {
        const y = 0.15 + (i * (h - 0.3)) / (n - 1);
        K.box(x, y, z, Math.abs(cs) > 0.5 ? w : d, Math.abs(cs) > 0.5 ? d : w, 0.04, '#e0a020', { metal: true });
        if (i < n - 1) for (let k = 0; k < Math.floor(w / 0.45); k++) { if ((k * 7 + i * 3) % 5 === 0) continue; const [px, pz] = P(-w / 2 + 0.25 + k * 0.45, 0); const hh = 0.18 + ((k + i) % 3) * 0.08; K.box(px, y + 0.04, pz, 0.36, d * 0.7, hh, fill[(k + i) % fill.length], { yaw }); }
      }
      K.col.box(x, z, (Math.abs(cs) > 0.5 ? w : d) / 2, (Math.abs(cs) > 0.5 ? d : w) / 2);
      parts.add('shelf');
    },
    // לוח כלים מחורר על קיר (פונה לכיוון face) עם מפתחות, פטישים ומברגים
    toolWall(x, y, z, w, h, face = FACE.door) {
      const fx = Math.sin(face), fz = Math.cos(face), rx = Math.cos(face), rz = -Math.sin(face);
      K.box(x, y, z, Math.abs(rx) > 0.5 ? w : 0.05, Math.abs(rx) > 0.5 ? 0.05 : w, h, '#5d6a75');
      for (let i = 0; i < Math.floor(w / 0.18); i++) {
        const t = -w / 2 + 0.12 + i * 0.18, row = i % 3, len = 0.22 + ((i * 7) % 5) * 0.05;
        const px = x + rx * t + fx * 0.05, pz = z + rz * t + fz * 0.05, py = y + 0.25 + row * (h / 3.2);
        K.box(px, py, pz, 0.035, 0.035, len, ['#d0d4d8', '#c8312b', '#d0d4d8', '#e0a020', '#1f4f7a'][i % 5], { metal: i % 2 === 0 });
      }
      parts.add('toolwall');
    },
    // שולחן עבודה עם מלחציים ומגירות
    bench(x, z, w, yaw = 0) {
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
      K.box(x, 0.86, z, Math.abs(cs) > 0.5 ? w : 0.8, Math.abs(cs) > 0.5 ? 0.8 : w, 0.06, '#7a5a3a');
      for (const s of [-1, 1]) { const [px, pz] = P((s * (w - 0.1)) / 2, 0); K.box(px, 0, pz, 0.08, 0.7, 0.86, '#3b4046', { yaw }); }
      const [dx, dz] = P(w / 2 - 0.45, 0); K.box(dx, 0.1, dz, 0.8, 0.7, 0.7, '#c8312b', { yaw });
      for (let i = 0; i < 3; i++) { const [mx, mz] = P(w / 2 - 0.45, -0.36); K.box(mx, 0.18 + i * 0.22, mz, 0.6, 0.02, 0.04, '#d0d4d8', { yaw }); }
      const [vx, vz] = P(-w / 2 + 0.3, -0.2); K.box(vx, 0.92, vz, 0.2, 0.16, 0.16, '#2f6fb0', { yaw, metal: true });
      K.col.box(x, z, (Math.abs(cs) > 0.5 ? w : 0.8) / 2, (Math.abs(cs) > 0.5 ? 0.8 : w) / 2);
      parts.add('bench');
    },
    tires(x, z, n = 4, r = 0.34) { for (let i = 0; i < n; i++) K.cyl(x, i * 0.25, z, r, r, 0.23, 14, '#1b1d20'); K.cyl(x, n * 0.25 - 0.01, z, r * 0.55, r * 0.55, 0.02, 12, '#9aa4ab'); K.col.box(x, z, r, r); parts.add('tires'); },
    // אדם יושב/עומד (לקוח, עובד קבלה) — מכונאי בבגדים אחרים, בלי תנועת כלים
    person(x, z, yaw, shirt = '#5d7486', still = true) { const m = mechanic(M.main, shirt); m.group.position.set(x, 0, z); m.group.rotation.y = yaw; gcur.add(m.group); if (!still) anims.push((t) => m.update(t * 0.4)); K.col.box(x, z, 0.3, 0.3); parts.add('person'); return m; },
    // ---- מבחוץ: שמיים ורחוב מבעד לדלתות ----
    outside(cx, cz, r = 120) {
      const sky = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), new THREE.MeshBasicMaterial({ color: 0x9fd3f0, side: THREE.BackSide, fog: false, toneMapped: false }));
      sky.position.set(cx, 0, cz); group.add(sky);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: 0.95 }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -0.02, cz); group.add(ground);
      anims.push((t, dt, tod) => { const n = tod < 6 || tod > 19.5 ? 1 : tod < 7 ? 1 - (tod - 6) : tod > 18.5 ? tod - 18.5 : 0; sky.material.color.setRGB(0.62 * (1 - n) + 0.04 * n, 0.83 * (1 - n) + 0.07 * n, 0.94 * (1 - n) + 0.14 * n); });
    },
    // התנגשות; y0/y1 — רק לקומה מסוימת (רב־קומתיות: חוסם רק כשההולך בטווח הגובה)
    col: {
      seg(ax, az, bx, bz, t = 0.12, y0, y1) { segs.push(Number.isFinite(y0) ? [ax, az, bx, bz, t, y0, y1] : [ax, az, bx, bz, t]); },
      box(x, z, hw, hd, y0, y1) { boxes.push(Number.isFinite(y0) ? { x, z, hw, hd, y0, y1 } : { x, z, hw, hd }); },
    },
    // מסך / לוח חי: קנבס משלו (CanvasTexture) שמצויר מחדש כל 1/fps שניות — draw(g, w, h, t, tod). מחזיר את המישור
    screen(x, y, z, w, h, face, draw, fps = 2, px = 512) {
      const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.max(16, Math.round((px * h) / w));
      const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      m.position.set(x, y + h / 2, z); m.rotation.y = face; gcur.add(m);
      let next = 0;
      const paint = (t, tod) => { try { draw(g, cv.width, cv.height, t, tod); tex.needsUpdate = true; } catch (e) { /* */ } };
      todo.push((tod) => { paint(0, tod); next = 0.05 + (todo.length % 8) * 0.06; }); // הציור הראשון — ב-finishSteps, בצעד משלו; ואחר כך המסכים לא מצטיירים כולם באותו פריים
      anims.push((t, dt, tod) => { if (t >= next) { next = t + 1 / Math.max(0.1, fps); paint(t, tod); } });
      parts.add('screen');
      return m;
    },
    // ---- רמות ציור ----
    level(n) {
      let L = LV.get(n);
      if (!L) { L = { geo: new Geo(8192), glow: new Geo(1024), metal: new Geo(2048), glassG: new Geo(256), board: new SignBoard(), group: new THREE.Group() }; L.group.name = 'level-' + n; group.add(L.group); LV.set(n, L); }
      ({ geo, glow, metal, glassG, board } = L); gcur = L.group; curLevel = n;
      return K;
    },
    showLevels(pred) { for (const [n, L] of LV) L.group.visible = !!pred(n); },
    // צירופי הנורות שיכולים להיות דלוקים יחד כשמציגים רק חלק מהרמות (three מקמפל תוכנית לכל מספר נורות): כל רמה לבד, כולן, ובלי
    // נורות. עם רמה אחת — אין צירופים אחרים
    lightSets() {
      if (LV.size < 2) return [];
      const base = group.children.filter((o) => o.isLight), out = new Map();
      for (const L of [[], lights, ...[...LV.keys()].map((n) => lights.filter((l) => l.userData.level === n))]) out.set(L.length, base.concat(L));
      return [...out.values()];
    },
    colliders: () => ({ segs, boxes }),
    // r3-interior-cam: גובה התקרה מעל הרצפה בנקודה — החדר הנמוך שמכיל אותה (מחוץ לכל חדר — def). יחסי לקומה: גם בשלב רב־קומתי
    // (stage5 מזיז כל קומה ב-dy, ו-K.room נרשם בגובה של הקומה עצמה)
    ceilingAt(x, z, def = 6) { let c = null; for (const r of rooms) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3] && (c == null || r[4] < c)) c = r[4]; return c == null ? def : c; },
    parts: () => [...parts],
    stats: () => ({ tris: Math.round([...LV.values()].reduce((a, L) => a + L.geo.count + L.glow.count + L.metal.count, 0) / 3), signs: [...LV.values()].reduce((a, L) => a + L.board.items.length, 0), lights: lights.length, moving: anims.length, colliders: segs.length + boxes.length }),
    // ---- בסוף ----
    // בצעדים (r4-stall-doors, core/interior_loader.js): כל מסך חי, כל מאפיין של רשת וכל שלט — צעד
    *finishSteps(tod = 12) {
      while (todo.length) { todo.pop()(tod); yield; }
      const hemi = new THREE.HemisphereLight(0xeaf2ff, 0x8f8578, 0.95);
      const sun = new THREE.DirectionalLight(0xfff1dc, 0.8); sun.position.set(-20, 40, -30); sun.target.position.set(0, 0, 10);
      group.add(hemi, sun, sun.target);
      let sm = null;
      for (const [n, L] of LV) {
        for (const [src, m] of [[L.geo, M.main], [L.metal, M.metal], [L.glow, M.glow]]) if (src.count) { L.group.add(new THREE.Mesh(yield* src.buildSteps(), m)); yield; }
        const sg = L.board.items.length ? yield* L.board.finishSteps('garage-interior-signs' + (n ? '-' + n : ''), true) : null;
        if (sg) { L.group.add(sg); if (n === 0) sm = sg; }
      }
      K._signs = sm;
      return group;
    },
    update(t, dt, tod) { for (const f of anims) f(t, dt, tod); },
    dispose() {
      group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); if (o.isMesh && o.material && ![M.main, M.glow, M.glass, M.metal].includes(o.material)) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    },
  };
  return K;
}
