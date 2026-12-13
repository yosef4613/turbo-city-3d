// בנייני הציון: המגדלור (אלומה מסתובבת בלילה), "קול טורבו" עם האנטנה, האצטדיון עם סמלי הקבוצות, מסלול המירוצים,
// הטרמינל ומגדל הפיקוח, הנמל (עגורנים ומכולות), בית החולים, העירייה ומזרקת הכיכר, המוסך של טורבו, מגה־מוטורס,
// ובנייני ציבור אחרים (משטרה, כיבוי, קניון, ארכיון, מועדון המרינה, תחנות דלק).
// סבב 4 (מהירות 45): כל השלטים, המגרש ומנחת המסוקים — באטלס ורשת אחת (signs.js, env.signBoard); המכולות — בגאומטריית האריחים;
// החלקים הנעים של העגורנים — ברשת התפאורה המשותפת (pull.js, env.pull); המזרקה — רשת אחת שמוצגת רק מקרוב.
import * as THREE from 'three';
import { Geo, col, mixCol, hash1, rngOf } from './geo.js';
import { SignBoard } from './signs.js';
import { PullSet, partOf } from './pull.js';
import { K } from './materials.js';
import { normRing, wall, flatPoly, offsetRing, parapet } from './buildings.js';
import { isWater as terrainWater } from '../../shared/terrain.js';
import { FONT } from './brands.js';
import { PORT } from '../../shared/portstate.js';

const edgeLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function centroid(r) { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; }

export function buildLandmarks(world, env) {
  const group = new THREE.Group();
  group.name = 'city-landmarks';
  const anim = { beams: null, blink: [], t: 0, night: 0, cranes: [] };
  const board = env.signBoard || (env.signBoard = new SignBoard());
  const pull = env.pull || (env.pull = new PullSet());
  // תא באטלס לכל טקסטורת קנבס (tt / CanvasTexture) — מצייר את התמונה הנוכחית שלה (גם אחרי החלפה: המותגים, הסמלים)
  const cells = new Map();
  const cellOf = (tex, maxW) => {
    if (!cells.has(tex)) cells.set(tex, board.cell(tex.image.width, tex.image.height, (g, w, h) => g.drawImage(tex.image, 0, 0, w, h), maxW));
    return cells.get(tex);
  };
  const SIGN_EM = [0.08, 0.9]; // הזוהר של שלטי בנייני הציון (יום, תוספת בלילה)
  const pois = new Map((world.poi || []).map((p) => [p.id, p]));
  const byPoi = new Map();
  for (const b of world.buildings || []) if (b.poi) byPoi.set(b.poi, b);

  // בניין ציבורי כללי: קירות לפי kind, גג שטוח עם מעקה
  function block(b, o) {
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    const g = env.geo(cx, cz, 'walls');
    let gMin = Infinity, gMax = -Infinity;
    for (const p of ring) { const h = env.H(p[0], p[1]); gMin = Math.min(gMin, h); gMax = Math.max(gMax, h); }
    const y0 = gMax + 0.05, yb = gMin - 0.6;
    const top = y0 + (o.h || b.h) - (o.parapet === 0 ? 0 : 0.9);
    const base = col(o.color);
    let streetWall = -1, best = Infinity;
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length];
      const L = edgeLen(a, c);
      if (L < 6) return;
      const mx = (a[0] + c[0]) / 2 + ((c[1] - a[1]) / L) * 3, mz = (a[1] + c[1]) / 2 - ((c[0] - a[0]) / L) * 3;
      const rd = env.roadDist(mx, mz);
      const score = (rd ? rd.dist : 999) - L * 0.05;
      if (score < best) { best = score; streetWall = i; }
    });
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length];
      const L = edgeLen(a, c);
      const bays = Math.max(1, Math.round(L / (o.bay || 3)));
      wall(g, a, c, yb, y0, -(y0 - yb), 0, bays, mixCol(base, [0.3, 0.3, 0.3], 0.3), [K.PLAIN, 0, 3, 0]);
      if (o.ground && i === streetWall) {
        wall(g, a, c, y0, y0 + 4.4, 0, 4.4, Math.max(1, Math.round(L / 4.5)), mixCol(base, [0.2, 0.2, 0.2], 0.25), [K.STORE, b.id + i, 4.4, 0]);
        wall(g, a, c, y0 + 4.4, top, 0, top - y0 - 4.4, bays, base, [o.kind, b.id + i, o.flH || 3.6, o.ex || 0]);
      } else wall(g, a, c, y0, top, 0, top - y0, bays, base, [o.kind, b.id + i, o.flH || 3.6, o.ex || 0]);
    });
    flatPoly(g, offsetRing(ring, -0.27), top, col(o.roof || '#C9C3B8'), [K.ROOF, b.id, 3, 0]);
    if (o.parapet !== 0) parapet(g, ring, top, 0.9, base, mixCol(base, [1, 1, 1], 0.2));
    const roofTop = top + (o.parapet === 0 ? 0 : 0.9);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX, maxX, minZ, maxZ, h: roofTop - gMin, id: b.id, y0: yb, y1: roofTop }, ring);
    return { ring, cx, cz, y0, top, roofTop, g, streetWall, base };
  }
  // שלט על קיר (טקסטורת קנבס) — מוסיף Mesh לקבוצה
  function wallSign(info, wallIdx, w, h, y, tex, out = 0.2) {
    const r = info.ring;
    const a = r[wallIdx], c = r[(wallIdx + 1) % r.length];
    const L = edgeLen(a, c);
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    const nx = uz, nz = -ux;
    const mx = (a[0] + c[0]) / 2 + nx * out, mz = (a[1] + c[1]) / 2 + nz * out;
    return board.add(cellOf(tex), new THREE.PlaneGeometry(w, h), mx, y + h / 2, mz, Math.atan2(nx, nz), SIGN_EM);
  }
  // שלט עומד על הגג (אותיות על מסגרת)
  function roofSign(info, w, h, tex, wallIdx = info.streetWall) {
    const r = info.ring;
    const a = r[wallIdx], c = r[(wallIdx + 1) % r.length];
    const L = edgeLen(a, c);
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    const nx = uz, nz = -ux;
    const mx = (a[0] + c[0]) / 2 - nx * 2.2, mz = (a[1] + c[1]) / 2 - nz * 2.2;
    const y = info.roofTop + 0.6;
    const m = board.add(cellOf(tex), new THREE.PlaneGeometry(w, h), mx, y + h / 2, mz, Math.atan2(nx, nz), SIGN_EM);
    const steel = col('#3a3f44');
    for (const k of [-0.4, 0, 0.4]) info.g.beam(mx + ux * w * k - nx * 0.2, info.roofTop, mz + uz * w * k - nz * 0.2, mx + ux * w * k - nx * 0.2, y + h * 0.9, mz + uz * w * k - nz * 0.2, 0.15, steel, [K.PLAIN, 0, 3, 0]);
    return m;
  }
  const tt = env.textTexture;
  const done = new Set();
  const safe = (name, fn) => { try { fn(); } catch (e) { done.add('!' + name); } };

  // ---------- המוסך של טורבו ----------
  safe('garage', () => {
    const b = byPoi.get('garage_turbo'); if (!b) return;
    const info = block(b, { color: '#F4F1EA', kind: K.RIBBON, flH: 6.2, bay: 3.2, h: 7.5 });
    // שתי דלתות גלילה גדולות בקיר לרחוב
    const r = info.ring, i = info.streetWall;
    const a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (const t of [0.28, 0.72]) {
      const x = a[0] + (c[0] - a[0]) * t + uz * 0.05, z = a[1] + (c[1] - a[1]) * t - ux * 0.05;
      info.g.box(x, info.y0, z, 5.2, 0.12, 4.6, Math.atan2(uz, ux), col('#AEB4BA'), [K.LOUVER, 0, 3, 0]);
      info.g.box(x, info.y0 + 4.6, z, 5.6, 0.3, 0.35, Math.atan2(uz, ux), col('#F5B700'), [K.PLAIN, 0, 3, 0]);
    }
    // פס כחול טורבו לאורך החזית
    info.g.box((a[0] + c[0]) / 2 + uz * 0.08, info.y0 + 5.2, (a[1] + c[1]) / 2 - ux * 0.08, L, 0.12, 0.5, Math.atan2(uz, ux), col('#62C8F4'), [K.GLOW, 0, 3, 0]);
    const tex = tt('טורבו', { w: 1024, h: 256, draw: (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#0a141d'; roundRect(g, 6, 6, w - 12, h - 12, 28); g.fill();
      g.strokeStyle = '#62C8F4'; g.lineWidth = 10; roundRect(g, 14, 14, w - 28, h - 28, 22); g.stroke();
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 170px ${FONT}`;
      const grd = g.createLinearGradient(0, 40, 0, 220); grd.addColorStop(0, '#FFF2B8'); grd.addColorStop(1, '#F5B700');
      g.fillStyle = grd; g.shadowColor = '#F5B700'; g.shadowBlur = 18;
      g.fillText('טורבו', w / 2, h / 2 + 8);
    } });
    roofSign(info, 9, 2.25, tex);
    done.add('garage');
  });

  // ---------- מגה־מוטורס ----------
  safe('mega', () => {
    const b = byPoi.get('mega_motors'); if (!b) return;
    const info = block(b, { color: '#C9D3DA', kind: K.CURTAIN, flH: 6, bay: 4, ex: 1, h: 12 });
    const tex = tt('', { w: 1024, h: 200, draw: (g, w, h) => {
      g.fillStyle = '#C8312B'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.fillRect(0, h - 26, w, 8);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 120px ${FONT}`; g.fillStyle = '#ffffff';
      g.fillText('מגה־מוטורס', w / 2, h / 2 - 6);
    } });
    roofSign(info, 18, 3.5, tex);
    // דגלים מול האולם
    const r = info.ring, i = info.streetWall, a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (let k = 0; k < 5; k++) {
      const t = 0.1 + k * 0.2;
      const x = a[0] + (c[0] - a[0]) * t + uz * 7, z = a[1] + (c[1] - a[1]) * t - ux * 7;
      const y = env.H(x, z);
      info.g.cyl(x, y, z, 0.07, 0.05, 9, 6, col('#D8DCDF'), [K.PLAIN, 0, 3, 0]);
      info.g.box(x + ux * 0.6, y + 7.2, z + uz * 0.6, 1.2, 0.05, 1.8, Math.atan2(uz, ux), col(k % 2 ? '#C8312B' : '#F1F1EE'), [K.PLAIN, 0, 3, 0]);
    }
    done.add('mega');
  });

  // ---------- "קול טורבו" — תחנת הרדיו והאנטנה ----------
  safe('radio', () => {
    const b = byPoi.get('radio_station'); if (!b) return;
    const info = block(b, { color: '#EFE6D2', kind: K.RIBBON, flH: 3.6, bay: 3, h: 22 });
    const tex = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#62C8F4'; g.fillRect(0, h - 22, w, 10);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 132px ${FONT}`; g.fillStyle = '#FFE08A';
      g.fillText('קול טורבו', w / 2 + 60, h / 2 - 4);
      // גלי שידור
      g.strokeStyle = '#62C8F4'; g.lineWidth = 12; g.lineCap = 'round';
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(150, h / 2, 22 * k, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(150, h / 2, 22 * k, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); }
      g.fillStyle = '#FFE08A'; g.beginPath(); g.arc(150, h / 2, 12, 0, 7); g.fill();
    } });
    wallSign(info, info.streetWall, 14, 3.5, info.top - 5, tex);
    // האנטנה: מגדל סריג משולש 44 מ', לבן־אדום
    const [cx, cz] = centroid(info.ring);
    const g = info.g, y0 = info.roofTop, H = 44, n = 18;
    const legR = (y) => 2.2 * (1 - (y - y0) / H) + 0.35;
    const leg = (k, y) => { const a = (k / 3) * Math.PI * 2 + 0.3, r = legR(y); return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
    for (let s = 0; s < n; s++) {
      const ya = y0 + (s / n) * H, yb = y0 + ((s + 1) / n) * H;
      const c2 = col(Math.floor(s / 3) % 2 ? '#C8312B' : '#F1F1EE');
      for (let k = 0; k < 3; k++) {
        const A = leg(k, ya), B = leg(k, yb), C2 = leg((k + 1) % 3, yb), D = leg((k + 1) % 3, ya);
        g.beam(A[0], A[1], A[2], B[0], B[1], B[2], 0.14, c2, [K.PLAIN, 0, 3, 0]);
        g.beam(A[0], A[1], A[2], C2[0], C2[1], C2[2], 0.06, c2, [K.PLAIN, 0, 3, 0]);
        g.beam(D[0], D[1], D[2], B[0], B[1], B[2], 0.06, c2, [K.PLAIN, 0, 3, 0]);
      }
    }
    g.cyl(cx, y0 + H, cz, 0.12, 0.05, 6, 6, col('#F1F1EE'), [K.PLAIN, 0, 3, 0]);
    // צלחות
    for (const [hh, a] of [[18, 0.4], [26, 2.5]]) {
      const x = cx + Math.cos(a) * 1.6, z = cz + Math.sin(a) * 1.6;
      g.cyl(x, y0 + hh, z, 0.9, 0.9, 0.4, 12, col('#ECECEA'), [K.PLAIN, 0, 3, 0]);
    }
    // אורות אדומים מהבהבים
    const blinkGeo = new Geo();
    for (const hh of [H * 0.33, H * 0.66, H + 6]) blinkGeo.box(cx, y0 + hh, cz, 0.7, 0.7, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    const bm = new THREE.Mesh(blinkGeo.build(), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
    bm.userData.shadow = false;
    group.add(bm);
    anim.blink.push({ m: bm, rate: 1.1, ph: 0, x: cx, z: cz });
    done.add('radio');
  });

  // ---------- המגדלור ----------
  safe('lighthouse', () => {
    const b = byPoi.get('lighthouse'); if (!b) return;
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    let r0 = 0;
    for (const p of ring) r0 = Math.max(r0, Math.hypot(p[0] - cx, p[1] - cz));
    r0 = Math.max(3.5, r0);
    const g = env.geo(cx, cz, 'walls');
    const y0 = env.H(cx, cz) - 0.5;
    const H = b.h || 34;
    // בסיס אבן, מגדל מתחדד בפסים לבן־אדום
    g.cyl(cx, y0, cz, r0 + 1.2, r0 + 1.0, 3.2, 16, col('#D9C7A3'), [K.PLAIN, 0, 3, 0]);
    const bands = 6;
    for (let k = 0; k < bands; k++) {
      const ya = y0 + 3 + ((H - 9) * k) / bands, yb = y0 + 3 + ((H - 9) * (k + 1)) / bands;
      const ra = r0 * (1 - 0.32 * (k / bands)), rb = r0 * (1 - 0.32 * ((k + 1) / bands));
      g.cyl(cx, ya, cz, ra, rb, yb - ya, 20, col(k % 2 ? '#C8312B' : '#F4F1EA'), [K.PLAIN, 0, 3, 0], { noTop: true });
    }
    const yt = y0 + H - 6;
    const rt = r0 * 0.68;
    // מרפסת וגדר
    g.cyl(cx, yt, cz, rt + 1.3, rt + 1.3, 0.35, 20, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      g.beam(cx + Math.cos(a) * (rt + 1.2), yt + 0.35, cz + Math.sin(a) * (rt + 1.2), cx + Math.cos(a) * (rt + 1.2), yt + 1.4, cz + Math.sin(a) * (rt + 1.2), 0.05, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]);
    }
    // חדר הפנס: זכוכית + מנורה זוהרת + כיפה אדומה
    g.cyl(cx, yt + 0.35, cz, rt * 0.82, rt * 0.82, 3.0, 12, col('#9FC8D8'), [K.GLASS, 3, 1.0, 0], { noTop: true });
    g.cyl(cx, yt + 1.0, cz, rt * 0.4, rt * 0.4, 1.4, 10, col('#FFF4C2'), [K.LAMP, 0, 3, 0]);
    g.cyl(cx, yt + 3.35, cz, rt * 0.95, 0.15, 2.0, 12, col('#9E4430'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, yt + 5.3, cz, 0.08, 0.02, 1.4, 4, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]);
    env.addCollider({ minX: cx - r0 - 1, maxX: cx + r0 + 1, minZ: cz - r0 - 1, maxZ: cz + r0 + 1, h: H, id: b.id, y0, y1: y0 + H }, ring);
    // האלומה המסתובבת (שני חרוטים שקופים)
    const coneGeo = new THREE.CylinderGeometry(9, 0.4, 260, 20, 1, true).translate(0, 130, 0).rotateZ(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, map: beamTexture() });
    const pivot = new THREE.Group();
    pivot.position.set(cx, yt + 1.7, cz);
    // שני החרוטים (גב אל גב) — גאומטריה אחת (קריאת ציור אחת)
    const c1 = new THREE.Mesh(mergeNonIndexed([coneGeo, coneGeo.clone().rotateY(Math.PI)]), beamMat);
    pivot.add(c1);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff4c2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.scale.set(34, 34, 1);
    pivot.add(glow);
    group.add(pivot);
    pivot.traverse((o) => { o.userData.shadow = false; });
    anim.beams = { pivot, mat: beamMat, glow };
    done.add('lighthouse');
  });

  // ---------- האצטדיון ----------
  safe('stadium', () => stadium(byPoi.get('stadium')));
  function stadium(b) {
    if (!b) return;
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    const g = env.geo(cx, cz, 'walls');
    const y0 = env.H(cx, cz) + 0.05;
    const H = b.h || 32;
    const n = ring.length;
    const at = (k, s) => { const p = ring[k % n]; return [cx + (p[0] - cx) * s, cz + (p[1] - cz) * s]; };
    // החזית: טבעת בטון עם צלעות (LOUVER) ופס אור
    const facade = col('#E9E4DA');
    for (let k = 0; k < n; k++) {
      const a = ring[k], c = ring[(k + 1) % n];
      wall(g, a, c, y0 - 0.5, y0 + H - 4, 0, H - 4, Math.max(1, Math.round(edgeLen(a, c) / 4)), facade, [K.LOUVER, k, 3, 0]);
      wall(g, a, c, y0 + 3.0, y0 + 3.6, 0, 0.6, 1, col('#62C8F4'), [K.GLOW, 0, 3, 0]);
    }
    // הטריבונות: מדרגות מהחזית פנימה (20 שורות), כיסאות בצבעי הקבוצות
    const rows = 14;
    const sIn = 0.62, sOut = 0.97;
    for (let rI = 0; rI < rows; rI++) {
      const s0 = sOut - ((sOut - sIn) * rI) / rows, s1 = sOut - ((sOut - sIn) * (rI + 1)) / rows;
      const ya = y0 + H - 5 - ((H - 7) * rI) / rows, yb = y0 + H - 5 - ((H - 7) * (rI + 1)) / rows;
      for (let k = 0; k < n; k++) {
        const A = at(k, s0), B = at(k + 1, s0), C2 = at(k + 1, s1), D = at(k, s1);
        const team = (k < n / 2) ? '#1f5fd1' : '#c0392b';
        const seat = col(rI % 5 === 4 ? '#E9E4DA' : team);
        // משטח (שורה) ואז דופן אנכית
        upQ(g, [A[0], ya, A[1]], [D[0], ya, D[1]], [C2[0], ya, C2[1]], [B[0], ya, B[1]], seat, [K.PLAIN, 0, 3, 0], 1);
        faceTo(g, [D[0], ya, D[1]], [D[0], yb, D[1]], [C2[0], yb, C2[1]], [C2[0], ya, C2[1]], mixCol(seat, [0, 0, 0], 0.35), [K.PLAIN, 0, 3, 0], cx, cz);
      }
    }
    // הגג: טבעת חופה לבנה מעל הטריבונות, עם קורות
    const rIn = 0.7;
    for (let k = 0; k < n; k++) {
      const A = at(k, 1.0), B = at(k + 1, 1.0), C2 = at(k + 1, rIn), D = at(k, rIn);
      upQ(g, [A[0], y0 + H, A[1]], [B[0], y0 + H, B[1]], [C2[0], y0 + H - 1.5, C2[1]], [D[0], y0 + H - 1.5, D[1]], col('#F4F4F0'), [K.PLAIN, 0, 3, 0], 1);
      upQ(g, [A[0], y0 + H - 0.4, A[1]], [D[0], y0 + H - 1.9, D[1]], [C2[0], y0 + H - 1.9, C2[1]], [B[0], y0 + H - 0.4, B[1]], col('#C9CDD0'), [K.PLAIN, 0, 3, 0], -1);
      wall(g, A, B, y0 + H - 4, y0 + H, 0, 4, 1, col('#F4F4F0'), [K.PLAIN, 0, 3, 0]);
      // נורות לאורך שפת הגג הפנימית
      if (k % 2 === 0) g.box(D[0], y0 + H - 2.1, D[1], 1.4, 0.6, 0.3, 0, col('#E8F0FF'), [K.LAMP, 0, 3, 0]);
    }
    // המגרש
    // כיוון המגרש: לאורך הציר הארוך של האליפסה
    let far = 0, ang = 0;
    for (const p of ring) { const d = Math.hypot(p[0] - cx, p[1] - cz); if (d > far) { far = d; ang = Math.atan2(p[1] - cz, p[0] - cx); } }
    const pitchTex = pitchTexture();
    board.add(cellOf(pitchTex, 512), new THREE.PlaneGeometry(110, 72).rotateX(-Math.PI / 2), cx, y0 + 0.08, cz, -ang, [0, 0]);
    // מסלול ריצה סביב
    const trackG = env.geo(cx, cz, 'ground');
    for (let k = 0; k < n; k++) {
      const A = at(k, sIn + 0.005), B = at(k + 1, sIn + 0.005), C2 = at(k + 1, 0.45), D = at(k, 0.45);
      upQ(trackG, [A[0], y0 + 0.06, A[1]], [D[0], y0 + 0.06, D[1]], [C2[0], y0 + 0.06, C2[1]], [B[0], y0 + 0.06, B[1]], col('#B5523B'), [K.DIRT, 0, 3, 0], 1);
    }
    // ארבעה תרני תאורה
    for (let k = 0; k < 4; k++) {
      const a = ang + Math.PI / 4 + (k * Math.PI) / 2;
      let rr = 0; for (const p of ring) rr = Math.max(rr, Math.abs((p[0] - cx) * Math.cos(a) + (p[1] - cz) * Math.sin(a)));
      const x = cx + Math.cos(a) * rr * 0.92, z = cz + Math.sin(a) * rr * 0.92;
      g.cyl(x, y0, z, 0.9, 0.5, H + 16, 8, col('#C9CDD0'), [K.PLAIN, 0, 3, 0]);
      const fa = Math.atan2(cz - z, cx - x);
      g.box(x, y0 + H + 14, z, 1.2, 9, 4, fa + Math.PI / 2, col('#3A3F44'), [K.PLAIN, 0, 3, 0]);
      g.box(x + Math.cos(fa) * 0.65, y0 + H + 14.4, z + Math.sin(fa) * 0.65, 0.12, 8.4, 3.2, fa + Math.PI / 2, col('#F4F8FF'), [K.LAMP, 0, 3, 0]);
    }
    // מסכי ענק עם הסמלים (טורבו מול הנמל) + שם האצטדיון
    const crestTex = new THREE.CanvasTexture(document.createElement('canvas'));
    const drawBoard = () => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
      const x = c.getContext('2d');
      x.fillStyle = '#0a141d'; x.fillRect(0, 0, 1024, 512);
      const grd = x.createLinearGradient(0, 0, 1024, 0); grd.addColorStop(0, '#1f5fd1'); grd.addColorStop(0.5, '#0a141d'); grd.addColorStop(1, '#c0392b');
      x.fillStyle = grd; x.globalAlpha = 0.55; x.fillRect(0, 0, 1024, 512); x.globalAlpha = 1;
      env.brands.drawCrest(x, 'TRB', 640, 70, 320);
      env.brands.drawCrest(x, 'NML', 64, 70, 320);
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `900 92px ${FONT}`; x.fillStyle = '#FFE08A'; x.fillText('2 : 1', 512, 230);
      x.font = `700 40px ${FONT}`; x.fillStyle = '#F3F7FA'; x.fillText('טורבו סיטי · ספינות הנמל', 512, 440);
      crestTex.image = c; crestTex.needsUpdate = true;
    };
    drawBoard();
    crestTex.colorSpace = THREE.SRGBColorSpace;
    const boardCell = cellOf(crestTex);
    anim.boards = [];
    for (const sd of [-1, 1]) {
      const x = cx + Math.cos(ang) * far * 0.66 * sd, z = cz + Math.sin(ang) * far * 0.66 * sd;
      anim.boards.push(board.add(boardCell, new THREE.PlaneGeometry(26, 13), x, y0 + H - 6, z, Math.atan2(-Math.cos(ang) * sd, -Math.sin(ang) * sd), SIGN_EM));
      g.box(x, y0 + H - 13.5, z, 27, 1.4, 14.2, ang + Math.PI / 2, col('#2A2D30'), [K.PLAIN, 0, 3, 0]);
    }
    anim.onCrests = () => { if (anim.boards.some((b) => !b.hidden)) { drawBoard(); board.redraw(boardCell); } };
    // שם על החזית
    const nameTex = tt('אצטדיון טורבו סיטי', { w: 1024, h: 160, bg: '#0a141d', fg: '#FFE08A' });
    for (const sd of [-1, 1]) {
      const a = ang + Math.PI / 2;
      let rr = 0; for (const p of ring) rr = Math.max(rr, Math.abs((p[0] - cx) * Math.cos(a) + (p[1] - cz) * Math.sin(a)));
      const x = cx + Math.cos(a) * (rr + 0.3) * sd, z = cz + Math.sin(a) * (rr + 0.3) * sd;
      board.add(cellOf(nameTex), new THREE.PlaneGeometry(40, 6.2), x, y0 + H - 11, z, Math.atan2(Math.cos(a) * sd, Math.sin(a) * sd), SIGN_EM);
    }
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX, maxX, minZ, maxZ, h: H, id: b.id, y0: y0 - 0.5, y1: y0 + H }, ring);
    done.add('stadium');
  }

  // ---------- מסלול המירוצים: אבני שפה אדום־לבן, יציע, שער הזינוק ----------

  // ---------- הטרמינל ומגדל הפיקוח ----------
  safe('terminal', () => {
    const b = byPoi.get('airport_terminal'); if (!b) return;
    const info = block(b, { color: '#7FA3BC', kind: K.CURTAIN, flH: 4.5, bay: 3.2, ex: 1, h: 16, parapet: 0 });
    // גג גלי בולט
    const ring = info.ring;
    const over = offsetRing(ring, 4.5);
    const yR = info.top + 0.4;
    const roofC = col('#E4E6E8');
    for (let i = 1; i + 1 < over.length; i++) {
      const a = over[0], bq = over[i], c = over[i + 1];
      info.g.tri([a[0], yR + 1.2, a[1]], [c[0], yR + 1.2, c[1]], [bq[0], yR + 1.2, bq[1]], [0, 1, 0], roofC, [0, 0], [0, 0], [0, 0], [K.METAL, 1, 3, 0]);
      info.g.tri([a[0], yR, a[1]], [bq[0], yR, bq[1]], [c[0], yR, c[1]], [0, -1, 0], col('#AEB4BA'), [0, 0], [0, 0], [0, 0], [K.PLAIN, 0, 3, 0]);
    }
    for (let i = 0; i < over.length; i++) wall(info.g, over[i], over[(i + 1) % over.length], yR, yR + 1.2, 0, 1.2, 1, roofC, [K.PLAIN, 0, 3, 0]);
    // עמודים לאורך החזית
    const i0 = info.streetWall, a = ring[i0], c = ring[(i0 + 1) % ring.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (let s = 6; s < L - 4; s += 12) {
      const x = a[0] + ux * s + uz * 3.6, z = a[1] + uz * s - ux * 3.6;
      info.g.cyl(x, info.y0, z, 0.45, 0.45, yR - info.y0, 10, col('#F1F1EE'), [K.PLAIN, 0, 3, 0]);
    }
    const tex = tt('נמל התעופה טורבו סיטי', { w: 2048, h: 192, bg: '#0a141d', fg: '#F3F7FA', size: 120 });
    wallSign(info, i0, Math.min(L * 0.5, 120), 6.5, info.top - 7.5, tex, 0.3);
    done.add('terminal');
  });
  safe('tower', () => {
    const b = (world.buildings || []).find((x) => x.style === 'control_tower'); if (!b) return;
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    const g = env.geo(cx, cz, 'walls');
    const y0 = env.H(cx, cz) - 0.3, H = b.h || 44;
    g.cyl(cx, y0, cz, 4.2, 4.6, 4, 12, col('#D8D3CA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + 4, cz, 2.6, 2.2, H - 12, 12, col('#F1F1EE'), [K.PUNCHED, 4, 6, 0.2], { bays: 3 });
    g.cyl(cx, y0 + H - 8, cz, 2.4, 6.2, 2.0, 12, col('#D8D3CA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + H - 6, cz, 6.6, 7.4, 4.2, 12, col('#4A7A8F'), [K.GLASS, 5, 4.2, 0], { noTop: true });
    g.cyl(cx, y0 + H - 1.8, cz, 7.6, 5.0, 1.2, 12, col('#E9E4DA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + H - 0.6, cz, 1.2, 1.2, 1.6, 8, col('#D8D3CA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + H + 1, cz, 0.08, 0.04, 6, 4, col('#C9CDD0'), [K.PLAIN, 0, 3, 0]);
    g.box(cx, y0 + H + 7, cz, 0.5, 0.5, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    env.addCollider({ minX: cx - 7, maxX: cx + 7, minZ: cz - 7, maxZ: cz + 7, h: H, id: b.id, y0, y1: y0 + H }, offsetRing(ring, 3));
    done.add('tower');
  });

  // ---------- הנמל: מכולות ועגורנים ----------
  safe('port', () => port());
  function port() {
    const C = ['#C8312B', '#2F7FD1', '#1F8A70', '#E06A1A', '#AEB4BA', '#F5B700', '#6E1F2B', '#2AA6B8', '#4A4F55', '#E9DFC8', '#3E6E8E'];
    const list = [];
    for (const b of world.buildings || []) {
      if (b.style !== 'containers') continue;
      const ring = normRing(b.poly);
      // הציר הארוך
      let A = ring[0], B = ring[1], D = ring[3] || ring[2];
      if (edgeLen(ring[0], ring[1]) < edgeLen(ring[1], ring[2])) { A = ring[1]; B = ring[2]; D = ring[0]; }
      const Lx = edgeLen(A, B), Lz = edgeLen(A, D);
      const ux = (B[0] - A[0]) / Lx, uz = (B[1] - A[1]) / Lx, vx = (D[0] - A[0]) / Lz, vz = (D[1] - A[1]) / Lz;
      const nL = Math.max(1, Math.floor(Lx / 12.5)), nW = Math.max(1, Math.floor(Lz / 2.6));
      const tiers = Math.max(1, Math.min(4, Math.round((b.h || 5.2) / 2.6)));
      const r = rngOf(b.id * 17);
      for (let i = 0; i < nL; i++) for (let j = 0; j < nW; j++) {
        const hgt = Math.max(1, tiers - (r() < 0.3 ? 1 : 0) - (r() < 0.12 ? 1 : 0));
        for (let k = 0; k < hgt; k++) {
          const px = A[0] + ux * (6.25 + i * 12.5) * (Lx / (nL * 12.5)) + vx * (1.3 + j * 2.6), pz = A[1] + uz * (6.25 + i * 12.5) * (Lx / (nL * 12.5)) + vz * (1.3 + j * 2.6);
          list.push({ x: px, z: pz, y: env.H(px, pz) + k * 2.6, ang: Math.atan2(uz, ux), c: C[Math.floor(r() * C.length)] });
        }
      }
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
      env.addCollider({ minX, maxX, minZ, maxZ, h: tiers * 2.6, id: b.id, y0: env.H(minX, minZ) - 0.3, y1: env.H(minX, minZ) + tiers * 2.6 }, ring);
    }
    // המכולות — בגאומטריית האריחים (סטטיות): בלי קריאת ציור משלהן (קודם InstancedMesh: קריאה + קריאה בצל, מכל העיר)
    for (const o of list) {
      const c = col(o.c);
      env.geo(o.x, o.z, 'walls').box(o.x, o.y, o.z, 12.2, 2.44, 2.59, o.ang, c, [K.CONTAINER, 0, 3, 0], { bays: 0.3, topCol: mixCol(c, [0, 0, 0], 0.08) });
    }
    // עגורני חוף (STS) על הרציפים הקרובים לנמל
    const pc = pois.get('port_containers') || pois.get('port_gate');
    if (!pc) return;
    const piers = (world.areas || []).filter((a) => a.kind === 'pier' && a.poly && a.poly.length >= 3).map((a) => ({ a, c: centroid(a.poly) }))
      .filter((p) => Math.hypot(p.c[0] - pc.x, p.c[1] - pc.z) < 900);
    let cranes = 0;
    // הרציף לפי נקודת העגינה של אוניית המטען (paths.ships cargo_in): הכיוון הקצר ביותר מהמים ליבשה
    const ship = ((world.paths && world.paths.ships) || []).find((x) => x.kind === 'cargo' && /in/.test(x.id)) || null;
    if (ship && ship.pts && ship.pts.length) {
      const B = ship.pts[ship.pts.length - 1];
      let best = null;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
        for (let d = 2; d < 160; d += 2) if (!terrainWater(B[0] + dx * d, B[1] + dz * d)) { if (!best || d < best.d) best = { d, dx, dz }; break; }
      }
      if (best) {
        const nx = -best.dx, nz = -best.dz; // מהיבשה אל המים
        const ux = -nz, uz = nx;
        for (const o of [-75, -25, 25, 75]) {
          const x = B[0] + best.dx * (best.d + 13) + ux * o, z = B[1] + best.dz * (best.d + 13) + uz * o;
          if (terrainWater(x, z) || !terrainWater(x + nx * 30, z + nz * 30)) continue;
          crane(env.geo(x, z, 'walls'), x, z, ux, uz, nx, nz, cranes % 2 ? '#E06A1A' : '#2F7FD1', env.H(x, z) + 0.3);
          cranes++;
        }
      }
    }
    for (const p of cranes ? [] : piers) {
      const ring = normRing(p.a.poly);
      // הצלע הארוכה שפונה למים
      let best = -1, bestL = 0;
      ring.forEach((a, i) => {
        const c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
        const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
        const mx = (a[0] + c[0]) / 2 + nx * 12, mz = (a[1] + c[1]) / 2 + nz * 12;
        if (L > bestL && terrainWater(mx, mz)) { bestL = L; best = i; }
      });
      if (best < 0 || bestL < 40) continue;
      const a = ring[best], c = ring[(best + 1) % ring.length];
      const ux = (c[0] - a[0]) / bestL, uz = (c[1] - a[1]) / bestL, nx = uz, nz = -ux;
      const count = Math.min(4, Math.floor(bestL / 55));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const x = a[0] + (c[0] - a[0]) * t - nx * 14, z = a[1] + (c[1] - a[1]) * t - nz * 14;
        crane(env.geo(x, z, 'walls'), x, z, ux, uz, nx, nz, k % 2 ? '#E06A1A' : '#2F7FD1', env.H(x, z) + 0.3);
        cranes++;
      }
    }
    done.add('port:' + cranes);
  }
  function crane(g, x, z, ux, uz, nx, nz, colr, y0) {
    const c = col(colr), w = col('#F1F1EE'), par = [K.PLAIN, 0, 3, 0];
    const gauge = 15, span = 9, H = 42;
    const P = (a, b, y) => [x + ux * a + nx * b, y, z + uz * a + nz * b];
    const legs = [P(-span, -gauge / 2, 0), P(span, -gauge / 2, 0), P(span, gauge / 2, 0), P(-span, gauge / 2, 0)];
    for (const L of legs) { const t = P(0, 0, 0); void t; g.beam(L[0], y0, L[2], L[0], y0 + H, L[2], 1.2, c, par); }
    // קורות חיבור
    for (const y of [y0 + 12, y0 + H]) {
      g.beam(legs[0][0], y, legs[0][2], legs[1][0], y, legs[1][2], 1.0, c, par);
      g.beam(legs[3][0], y, legs[3][2], legs[2][0], y, legs[2][2], 1.0, c, par);
      g.beam(legs[0][0], y, legs[0][2], legs[3][0], y, legs[3][2], 1.0, c, par);
      g.beam(legs[1][0], y, legs[1][2], legs[2][0], y, legs[2][2], 1.0, c, par);
    }
    // הזרוע מעל המים (נ+) ואחורה
    for (const sd of [-1, 1]) {
      const A = P(sd * 2.5, -gauge / 2 - 22, y0 + H + 1.5), B = P(sd * 2.5, gauge / 2 + 48, y0 + H + 1.5);
      g.beam(A[0], A[1], A[2], B[0], B[1], B[2], 1.3, c, par);
    }
    // מגדל עליון ומתיחים
    const top = P(0, 0, y0 + H + 16);
    g.beam(legs[0][0], y0 + H, legs[0][2], top[0], top[1], top[2], 0.8, c, par);
    g.beam(legs[1][0], y0 + H, legs[1][2], top[0], top[1], top[2], 0.8, c, par);
    const tip = P(0, gauge / 2 + 46, y0 + H + 2.5), back = P(0, -gauge / 2 - 20, y0 + H + 2.5);
    g.beam(top[0], top[1], top[2], tip[0], tip[1], tip[2], 0.2, w, par);
    g.beam(top[0], top[1], top[2], back[0], back[1], back[2], 0.2, w, par);
    // תא המפעיל ומשקל נגד
    const cab = P(3.5, gauge / 2 + 2, 0);
    g.box(cab[0], y0 + H - 2.2, cab[2], 3, 3, 2.6, Math.atan2(uz, ux), w, [K.CURTAIN, 1, 1.2, 1]);
    const cw = P(0, -gauge / 2 - 17, 0);
    g.box(cw[0], y0 + H - 1, cw[2], 7, 5, 3.4, Math.atan2(uz, ux), col('#4A4F55'), par);
    // אורות על הזרוע
    g.box(tip[0], tip[1] + 0.6, tip[2], 0.5, 0.5, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    // r3-buildings-gfx: אורות אזהרה אדומים בראש המגדל ובקצה האחורי, ופנסי הצפה לבנים מתחת לזרוע שמאירים את הרציף
    g.box(top[0], top[1] + 0.5, top[2], 0.7, 0.7, 0.6, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    g.box(back[0], back[1] + 0.5, back[2], 0.5, 0.5, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    for (const sd of [-1, 1]) { const F = P(sd * 6, 0, y0 + H - 0.6); g.box(F[0], F[1], F[2], 1.6, 0.9, 0.35, Math.atan2(uz, ux), col('#F4F8FF'), [K.LAMP, 0, 3, 0], { bottom: true }); }
    if (env.spots) { env.spots.push([x, z, 70, 0xe8f0ff, 0.6]); const S2 = P(0, gauge / 2 + 14, 0); env.spots.push([S2[0], S2[2], 60, 0xe8f0ff, 0.6]); }
    for (let s = -10; s < 46; s += 8) { const L = P(0, gauge / 2 + s, y0 + H + 0.2); g.box(L[0], L[1], L[2], 0.9, 0.5, 0.25, Math.atan2(uz, ux), col('#E8F0FF'), [K.LAMP, 0, 3, 0]); }
    // החלקים הזזים: עגלה על הזרוע, כבלים ותופסן (מונפשים ב-frame) — פריטים ברשת התפאורה המשותפת (env.pull, מחלקה 2)
    const PP = (fn) => { const g2 = new Geo(); fn(g2); const geo = g2.build(); const a = partOf(geo); geo.dispose(); return [a]; };
    const ci = anim.cranes.length % 4;
    const kT = pull.kindOf('crane-trolley', () => PP((g2) => g2.box(0, -1.2, 0, 4.5, 6, 2.4, 0, col('#3A3F44'), [K.PLAIN, 0, 3, 0])));
    // התופסן לבד, והמכולה בנפרד — כדי שהמכולה תופיע רק מהרגע שהתופסן הרים אותה מהאונייה ועד שהניח אותה ברציף (סבב 2 של גרסה 2)
    const kS = pull.kindOf('crane-spreader', () => PP((g2) => g2.box(0, 0, 0, 2.6, 12.4, 0.6, 0, col('#F5B700'), [K.PLAIN, 0, 3, 0])));
    const kB = pull.kindOf('crane-box-' + ci, () => PP((g2) => g2.box(0, -2.6, 0, 2.44, 12.2, 2.59, 0, col(['#C8312B', '#2F7FD1', '#1F8A70', '#E06A1A'][ci]), [K.CONTAINER, 0, 3, 0], { bays: 0.3 })));
    const kC = pull.kindOf('crane-cables', () => PP((g2) => { for (const o of [-1.6, 1.6]) g2.beam(0, 0, o, 0, -1, o, 0.06, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]); }));
    const rotY = Math.atan2(-nz, nx); // ציר x מקומי → כיוון הזרוע (n)
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const I = new THREE.Matrix4().compose(new THREE.Vector3(x, y0 + H, z), q, new THREE.Vector3(1, 1, 1));
    const Z0 = new THREE.Matrix4().compose(new THREE.Vector3(x, y0, z), q, new THREE.Vector3(0.001, 0.001, 0.001)); // מוסתר
    const cr = { x, z, nx, nz, y0, H, gauge, q, ph: anim.cranes.length * 17.3, items: [pull.add(kT, I, null, 2, true), pull.add(kS, I, null, 2, true), pull.add(kC, I, null, 2, true), pull.add(kB, Z0, null, 2, true), pull.add(kB, Z0, null, 2, true)], k: anim.cranes.length, placed: false };
    anim.cranes.push(cr);
    env.addCollider({ minX: Math.min(...legs.map((l) => l[0])) - 1, maxX: Math.max(...legs.map((l) => l[0])) + 1, minZ: Math.min(...legs.map((l) => l[2])) - 1, maxZ: Math.max(...legs.map((l) => l[2])) + 1, h: 4, id: 'crane', y0, y1: y0 + 4 }, null);
  }

  // ---------- בית החולים ----------
  safe('hospital', () => {
    const b = byPoi.get('hospital'); if (!b) return;
    const info = block(b, { color: '#F4F1EA', kind: K.RIBBON, flH: 3.6, bay: 3.2, h: b.h });
    const tex = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      // סמל: קו דופק אדום
      g.strokeStyle = '#C8312B'; g.lineWidth = 14; g.lineJoin = 'round'; g.beginPath();
      g.moveTo(w - 225, 130); g.lineTo(w - 170, 130); g.lineTo(w - 145, 70); g.lineTo(w - 115, 190); g.lineTo(w - 90, 110); g.lineTo(w - 25, 110); g.stroke();
      g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.font = `800 96px ${FONT}`; g.fillStyle = '#1F3F8A'; g.fillText('בית החולים העירוני', w - 260, h / 2 + 4);
    } });
    wallSign(info, info.streetWall, 30, 7.5, info.top - 9, tex);
    // מנחת מסוקים על הגג
    const [cx, cz] = centroid(info.ring);
    board.add(cellOf(helipadTexture()), new THREE.CircleGeometry(9, 32).rotateX(-Math.PI / 2), cx, info.top + 0.05, cz, 0, [0, 0]);
    done.add('hospital');
  });

  // ---------- העירייה, המשטרה, הארכיון, הכיבוי, הקניון, המרינה ----------
  safe('civic', () => {
    for (const b of world.buildings || []) {
      if (b.style === 'civic') civic(b);
      else if (b.style === 'firehouse') fire(b);
      else if (b.style === 'mall') mall(b);
      else if (b.style === 'marina') marinaClub(b);
      else if (b.style === 'gas') gas(b);
    }
  });
  function civic(b) {
    const isHall = b.poi === 'city_hall', isPolice = b.poi === 'police_hq';
    const info = block(b, { color: isPolice ? '#EFE6D2' : '#D9C7A3', kind: K.PUNCHED, flH: 4.2, bay: 3.4, ex: 0.32, h: b.h });
    const r = info.ring, i = info.streetWall, a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
    if (isHall) {
      // עמודים, כרכוב ומדרגות
      const colH = Math.min(info.top - info.y0 - 2, 12);
      for (let s = 3; s < L - 2; s += 4) {
        const x = a[0] + ux * s + nx * 3, z = a[1] + uz * s + nz * 3;
        info.g.cyl(x, info.y0, z, 0.55, 0.5, colH, 12, col('#F4F1EA'), [K.PLAIN, 0, 3, 0]);
      }
      info.g.box((a[0] + c[0]) / 2 + nx * 2.2, info.y0 + colH, (a[1] + c[1]) / 2 + nz * 2.2, L, 4.6, 1.4, Math.atan2(uz, ux), col('#F4F1EA'), [K.PLAIN, 0, 3, 0]);
      for (let k = 0; k < 4; k++) info.g.box((a[0] + c[0]) / 2 + nx * (5.6 + k * 0.6), info.y0 - 0.6 + 0.0, (a[1] + c[1]) / 2 + nz * (5.6 + k * 0.6), L * 0.6, 0.6, 0.6 - k * 0.15, Math.atan2(uz, ux), col('#E6D3B3'), [K.STONE, 0, 3, 0]);
      // שעון ודגלים
      board.add(cellOf(clockTexture()), new THREE.CircleGeometry(2.2, 32), (a[0] + c[0]) / 2 + nx * 0.25, info.top - 3.2, (a[1] + c[1]) / 2 + nz * 0.25, Math.atan2(nx, nz), SIGN_EM);
      for (const t of [0.2, 0.8]) {
        const x = a[0] + (c[0] - a[0]) * t + nx * 9, z = a[1] + (c[1] - a[1]) * t + nz * 9;
        const y = env.H(x, z);
        info.g.cyl(x, y, z, 0.08, 0.05, 11, 6, col('#D8DCDF'), [K.PLAIN, 0, 3, 0]);
        info.g.box(x + ux * 0.9, y + 9.2, z + uz * 0.9, 1.8, 0.04, 1.2, Math.atan2(uz, ux), col('#F1F1EE'), [K.PLAIN, 0, 3, 0]);
        info.g.box(x + ux * 0.9, y + 9.55, z + uz * 0.9, 1.8, 0.05, 0.16, Math.atan2(uz, ux), col('#2F7FD1'), [K.PLAIN, 0, 3, 0]);
        info.g.box(x + ux * 0.9, y + 10.05, z + uz * 0.9, 1.8, 0.05, 0.16, Math.atan2(uz, ux), col('#2F7FD1'), [K.PLAIN, 0, 3, 0]);
      }
      wallSign(info, i, Math.min(L * 0.7, 26), 2.6, info.top - 0.2 - 2.6 - 4.8, tt('עיריית טורבו סיטי', { w: 1024, h: 110, bg: '#F4F1EA', fg: '#7a5a2a', size: 80 }), 0.25);
    } else if (isPolice) {
      wallSign(info, i, Math.min(L * 0.6, 18), 2.6, info.top - 4, tt('משטרה', { w: 1024, h: 150, bg: '#1F3F8A', fg: '#ffffff', size: 110 }));
      info.g.box((a[0] + c[0]) / 2 + nx * 0.1, info.y0 + 3.6, (a[1] + c[1]) / 2 + nz * 0.1, L, 0.2, 0.6, Math.atan2(uz, ux), col('#2F7FD1'), [K.GLOW, 0, 3, 0]);
    } else {
      wallSign(info, i, Math.min(L * 0.6, 16), 2.2, info.top - 3.6, tt(b.poi === 'archive' ? 'ארכיון העיר' : 'בניין ציבורי', { w: 1024, h: 140, bg: '#EFE6D2', fg: '#5a4a2a', size: 96 }));
    }
  }
  function fire(b) {
    const info = block(b, { color: '#E6D3B3', kind: K.PUNCHED, flH: 4.5, bay: 3.6, ex: 0.4, h: b.h });
    const r = info.ring, i = info.streetWall, a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (const t of [0.2, 0.5, 0.8]) {
      const x = a[0] + (c[0] - a[0]) * t + uz * 0.06, z = a[1] + (c[1] - a[1]) * t - ux * 0.06;
      info.g.box(x, info.y0, z, Math.min(5, L * 0.26), 0.12, 4.4, Math.atan2(uz, ux), col('#C8312B'), [K.LOUVER, 0, 3, 0]);
    }
    wallSign(info, i, Math.min(L * 0.6, 16), 1.8, info.y0 + 5.2, tt('תחנת כיבוי והצלה', { w: 1024, h: 120, bg: '#C8312B', fg: '#ffffff', size: 80 }));
  }
  function mall(b) {
    const info = block(b, { color: '#EFE6D2', kind: K.RIBBON, flH: 5, bay: 6, h: b.h, ground: true });
    const tex = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#0f2a3a'; g.fillRect(0, 0, w, h);
      if (!env.brands.drawBrand(g, 'mall', 'logo', w - 330, 14, 310, h - 28, 'contain')) { g.fillStyle = '#FFE08A'; g.fillRect(w - 300, 40, 260, h - 80); }
      g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.font = `900 120px ${FONT}`; g.fillStyle = '#FFE08A'; g.fillText('קניון טורבו', w - 360, h / 2 + 4);
    } });
    roofSign(info, 26, 6.5, tex);
    anim.mallSign = { tex, redraw: () => { tex.image = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#0f2a3a'; g.fillRect(0, 0, w, h);
      env.brands.drawBrand(g, 'mall', 'logo', w - 330, 14, 310, h - 28, 'contain');
      g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.font = `900 120px ${FONT}`; g.fillStyle = '#FFE08A'; g.fillText('קניון טורבו', w - 360, h / 2 + 4);
    } }).image; board.redraw(cellOf(tex)); } };
  }
  function marinaClub(b) {
    const info = block(b, { color: '#F4F1EA', kind: K.VILLA, flH: 3.0, bay: 3.6, h: b.h });
    wallSign(info, info.streetWall, 10, 1.6, info.top - 2.0, tt('מועדון השייט', { w: 1024, h: 160, bg: '#1E8FA6', fg: '#ffffff', size: 100 }));
  }
  function gas(b) {
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    const g = env.geo(cx, cz, 'walls');
    const y0 = env.H(cx, cz);
    // חנות קטנה בצד אחד, חופה גדולה מעל המשאבות
    let A = ring[0], B = ring[1], D = ring[3];
    if (edgeLen(ring[0], ring[1]) < edgeLen(ring[1], ring[2])) { A = ring[1]; B = ring[2]; D = ring[0]; }
    const Lx = edgeLen(A, B), Lz = edgeLen(A, D);
    const ux = (B[0] - A[0]) / Lx, uz = (B[1] - A[1]) / Lx, vx = (D[0] - A[0]) / Lz, vz = (D[1] - A[1]) / Lz;
    const ang = Math.atan2(uz, ux);
    const shopX = A[0] + ux * Lx * 0.82 + vx * Lz * 0.5, shopZ = A[1] + uz * Lx * 0.82 + vz * Lz * 0.5;
    g.box(shopX, y0, shopZ, Lx * 0.3, Lz * 0.8, 4.2, ang, col('#F4F1EA'), [K.STORE, b.id, 4.4, 0], { bays: 3, topCol: col('#C9C3B8'), topPar: [K.ROOF, 0, 3, 0] });
    const canX = A[0] + ux * Lx * 0.36 + vx * Lz * 0.5, canZ = A[1] + uz * Lx * 0.36 + vz * Lz * 0.5;
    g.box(canX, y0 + 5.2, canZ, Lx * 0.62, Lz * 0.9, 1.0, ang, col('#F5B700'), [K.PLAIN, 0, 3, 0], { topCol: col('#E9E4DA') });
    g.box(canX, y0 + 5.05, canZ, Lx * 0.6, Lz * 0.86, 0.15, ang, col('#F4F8FF'), [K.LAMP, 0, 3, 0], { noTop: true, bottom: true });
    for (const s of [-0.22, 0.22]) for (const t of [-0.25, 0.25]) {
      const x = canX + ux * Lx * s + vx * Lz * t, z = canZ + uz * Lx * s + vz * Lz * t;
      g.cyl(x, y0, z, 0.25, 0.25, 5.2, 8, col('#D8DCDF'), [K.PLAIN, 0, 3, 0]);
    }
    for (const t of [-0.25, 0.25]) {
      const x = canX + vx * Lz * t, z = canZ + vz * Lz * t;
      g.box(x, y0 + 0.15, z, 1.0, 0.6, 1.8, ang, col('#F1F1EE'), [K.PLAIN, 0, 3, 0]);
      g.box(x, y0 + 1.5, z, 1.02, 0.62, 0.3, ang, col('#C8312B'), [K.GLOW, 0, 3, 0]);
    }
    // עמוד מחירים עם המותג
    const px = A[0] + vx * 1.5, pz = A[1] + vz * 1.5;
    g.box(px, y0, pz, 0.5, 0.5, 7, ang, col('#4A4F55'), [K.PLAIN, 0, 3, 0]);
    const tex = tt('', { w: 256, h: 512, draw: (x2, w, h) => {
      x2.fillStyle = '#0f3a5a'; x2.fillRect(0, 0, w, h);
      if (!env.brands.drawBrand(x2, 'fuel', 'logo', 12, 12, w - 24, 200, 'contain')) { x2.fillStyle = '#F5B700'; x2.fillRect(12, 12, w - 24, 200); }
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.font = `800 44px ${FONT}`; x2.fillStyle = '#FFE08A'; x2.fillText('דלק טורבו', w / 2, 270);
      x2.font = `700 40px ${FONT}`; x2.fillStyle = '#F3F7FA'; x2.direction = 'ltr';
      x2.fillText('95   7.29', w / 2, 350); x2.fillText('98   8.11', w / 2, 410); x2.fillText('D    7.64', w / 2, 470);
    } });
    board.add(cellOf(tex), new THREE.PlaneGeometry(2.0, 4.0), px - vx * 0.3, y0 + 5.0, pz - vz * 0.3, Math.atan2(-vx, -vz), SIGN_EM);
    board.add(cellOf(tex), new THREE.PlaneGeometry(2.0, 4.0), px + vx * 0.3, y0 + 5.0, pz + vz * 0.3, Math.atan2(vx, vz), SIGN_EM);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX: shopX - 4, maxX: shopX + 4, minZ: shopZ - 4, maxZ: shopZ + 4, h: 4.2, id: b.id, y0, y1: y0 + 4.2 }, null);
    void minX; void maxX; void minZ; void maxZ;
  }

  // ---------- מזרקת כיכר העיר ----------
  safe('fountain', () => {
    const p = pois.get('city_square'); if (!p) return;
    const g = env.geo(p.x, p.z, 'walls');
    const y = env.H(p.x, p.z) + 0.25;
    g.cyl(p.x, y - 0.3, p.z, 7.5, 7.5, 0.85, 32, col('#E6D3B3'), [K.STONE, 0, 3, 0], { topCol: col('#EFE6D2') });
    g.cyl(p.x, y + 0.4, p.z, 1.4, 1.0, 1.6, 16, col('#EFE6D2'), [K.STONE, 0, 3, 0]);
    g.cyl(p.x, y + 2.0, p.z, 2.6, 2.4, 0.3, 20, col('#EFE6D2'), [K.STONE, 0, 3, 0]);
    // המים והסילונים — רשת אחת (קריאת ציור אחת), מוצגת רק מקרוב; הסילונים "נושמים" (גובה) רק כשהמצלמה ממש קרובה
    anim.jets = fountain(p.x, y, p.z);
    group.add(anim.jets.mesh);
    done.add('fountain');
  });

  // ---------- עדכון ----------
  return {
    group, done,
    onCrests() { if (anim.onCrests) anim.onCrests(); },
    onBrands() { if (anim.mallSign) anim.mallSign.redraw(); },
    // לבדיקות ולמותגים (sports.js): הסתרת המסכים הישנים של האצטדיון — הלוח החדש באותו מקום
    hideBoards() { let n = 0; for (const b of anim.boards || []) if (!b.hidden) { board.hide(b); n++; } return n; },
    frame(night, t, cam, lit = true) {
      const cx = cam ? cam.x : 2000, cz = cam ? cam.z : 2000;
      if (anim.beams) {
        anim.beams.pivot.rotation.y = -t * 0.8;
        anim.beams.mat.opacity = night * 0.22;
        anim.beams.pivot.visible = lit && night > 0.02;
        anim.beams.glow.material.opacity = lit ? night * 0.9 : 0;
      }
      // אורות האנטנה: בלילה — מכל מקום; ביום — רק מקרוב (קריאת ציור)
      for (const b of anim.blink) b.m.visible = Math.sin(t * Math.PI * 2 * b.rate * 0.5) > 0.2 && (night > 0.3 || Math.hypot(b.x - cx, b.z - cz) < 800);
      // עגורנים (סבב 2 של גרסה 2): עובדים רק כשאוניית המכולות עוגנת ברציף (PORT מ-transit.js). מחזור של 48 שנ' —
      // העגלה נוסעת מעל האונייה, התופסן יורד, מרים מכולה, חוזר מעל הרציף ומוריד אותה; המכולה האחרונה נשארת על הרציף.
      // בלי אונייה: העגלה חונה מעל הרציף והתופסן למעלה, ריק.
      for (const c of anim.cranes) {
        if (Math.abs(c.x - cx) + Math.abs(c.z - cz) > 2200) continue;
        const work = PORT.docked && PORT.dockT > 8 + c.k * 5;
        const u = work ? ((PORT.dockT - 8 - c.k * 5) % 48) / 48 : 0;
        const out = smooth(0.04, 0.26, u) - smooth(0.52, 0.76, u); // 0 — מעל הרציף, 1 — מעל האונייה
        const pos = -1 + out * (c.gauge + 25.5); // ‎-1 — מעל נתיב המשאיות בין רגלי העגורן
        const drop = (smooth(0.27, 0.36, u) - smooth(0.41, 0.5, u)) * 0.5 + (smooth(0.77, 0.85, u) - smooth(0.9, 0.98, u)) * 1.1;
        const ty = c.y0 + c.H + 1.0;
        const sy = ty - 6 - drop * (c.H - 12);
        const px = c.x + c.nx * pos, pz = c.z + c.nz * pos;
        const carry = work && u > 0.4 && u < 0.88;
        pull.setMatrix(c.items[0], _m4.compose(_v3.set(px, ty, pz), c.q, _s3.set(1, 1, 1)).elements);
        pull.setMatrix(c.items[1], _m4.compose(_v3.set(px, sy, pz), c.q, _s3.set(1, 1, 1)).elements);
        pull.setMatrix(c.items[2], _m4.compose(_v3.set(px, ty - 1.2, pz), c.q, _s3.set(1, Math.max(0.1, ty - 1.2 - sy), 1)).elements);
        pull.setMatrix(c.items[3], _m4.compose(_v3.set(px, sy, pz), c.q, carry ? _s3.set(1, 1, 1) : _s3.set(0.001, 0.001, 0.001)).elements);
        // הנקודה על הרציף שבה המכולה מונחת — למשאיות של transit (PORT.cranes): pending — מכולה מחכה לאיסוף
        const pc = PORT.cranes[c.k] || (PORT.cranes[c.k] = { x: 0, z: 0, y: 0, ci: c.k % 4, pending: false, u: 0, ang: 0 });
        const dpos = -1;
        pc.x = c.x + c.nx * dpos; pc.z = c.z + c.nz * dpos; pc.y = sy - 2.6 - 1.3; pc.u = u; pc.work = work; pc.ang = Math.atan2(c.nx, c.nz);
        if (work && u >= 0.88 && !c.dropped) { c.dropped = true; c.placed = true; pc.pending = true; PORT.lifts++; pull.setMatrix(c.items[4], _m4.compose(_v3.set(px, sy, pz), c.q, _s3.set(1, 1, 1)).elements); }
        // משאית אספה את המכולה — היא נעלמת מהרציף (ממשיכה על המשאית)
        if (c.placed && !pc.pending && PORT.trucks) { c.placed = false; pull.setMatrix(c.items[4], _m4.compose(_v3.set(c.x, c.y0, c.z), c.q, _s3.set(0.001, 0.001, 0.001)).elements); }
        if (u < 0.88) c.dropped = false;
        if (work) c.moving = (c.moving || 0) + 1;
        PORT.craneMoves = Math.max(PORT.craneMoves, c.moving || 0);
      }
      if (anim.jets) anim.jets.frame(night, t, cx, cz);
    },
  };
}

const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const _m4 = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3();
// איחוד גאומטריות (position/normal/uv) לגאומטריה אחת בלי אינדקס
function mergeNonIndexed(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    if (!parts.every((g) => g.attributes[name])) continue;
    const n = parts[0].attributes[name].itemSize;
    const arr = new Float32Array(parts.reduce((s, g) => s + g.attributes[name].count * n, 0));
    let o = 0;
    for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, n));
  }
  out.computeBoundingSphere();
  return out;
}
// מזרקת הכיכר: המים (עיגול) ו-9 סילונים (מנסרות מתחדדות, נוטות החוצה) — רשת אחת בצבע קודקוד; מוצגת עד 350 מ',
// והסילונים "נושמים" (גובה, ±10%) רק עד 150 מ' — עדכון הקודקודים של הסילונים בלבד (~430 קודקודים)
function fountain(px, y, pz) {
  const P = [], N = [], C = [];
  const water = new THREE.Color(0x1e8fa6), jet = new THREE.Color(0xf2fbfa);
  const push = (x, yy, z, n, c) => { P.push(x, yy, z); N.push(n[0], n[1], n[2]); C.push(c.r, c.g, c.b); };
  const seg = 40;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    push(px, y + 0.5, pz, [0, 1, 0], water);
    push(px + Math.cos(a1) * 7, y + 0.5, pz + Math.sin(a1) * 7, [0, 1, 0], water);
    push(px + Math.cos(a0) * 7, y + 0.5, pz + Math.sin(a0) * 7, [0, 1, 0], water);
  }
  const jetStart = P.length / 3;
  // סילון מקומי: מנסרה של 8 צלעות, רדיוס 0.16 → 0.05, גובה 1 (מוגדל ב-scale)
  const JS = 8, local = [];
  for (let i = 0; i < JS; i++) {
    const a0 = (i / JS) * Math.PI * 2, a1 = ((i + 1) / JS) * Math.PI * 2;
    const q = (a, r, h) => [Math.cos(a) * r, h, Math.sin(a) * r];
    const A = q(a0, 0.16, 0), B = q(a1, 0.16, 0), Ct = q(a1, 0.05, 1), D = q(a0, 0.05, 1);
    const am = (a0 + a1) / 2, n = [Math.cos(am), 0.1, Math.sin(am)];
    for (const v of [A, Ct, B, A, D, Ct]) local.push([v, n]);
  }
  const jets = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * Math.PI * 2;
    const mid = k === 8;
    const pos = mid ? new THREE.Vector3(px, y + 2.3, pz) : new THREE.Vector3(px + Math.cos(a) * 4.6, y + 0.5, pz + Math.sin(a) * 4.6);
    const q = mid ? new THREE.Quaternion() : new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25));
    const sc = mid ? [1.4, 4.5, 1.4] : [1, 3.2, 1];
    jets.push({ pos, q, sc, at: P.length / 3 });
    for (let i = 0; i < local.length; i++) push(0, 0, 0, [0, 1, 0], jet); // ממולא ב-place
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  const pa = geo.attributes.position, na = geo.attributes.normal;
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const place = (t) => {
    jets.forEach((j, k) => {
      const f = 0.9 + 0.1 * Math.sin(t * 6 + k);
      m.compose(j.pos, j.q, s.set(j.sc[0], j.sc[1] * f, j.sc[2]));
      nm.getNormalMatrix(m);
      local.forEach(([lv, ln], i) => {
        v.set(lv[0], lv[1], lv[2]).applyMatrix4(m); pa.setXYZ(j.at + i, v.x, v.y, v.z);
        v.set(ln[0], ln[1], ln[2]).applyMatrix3(nm).normalize(); na.setXYZ(j.at + i, v.x, v.y, v.z);
      });
    });
    pa.addUpdateRange(jetStart * 3, (pa.count - jetStart) * 3); na.addUpdateRange(jetStart * 3, (na.count - jetStart) * 3);
    pa.needsUpdate = true; na.needsUpdate = true;
  };
  place(0);
  pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(px, y + 3, pz), 9);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, emissive: 0x9fd8ff, emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fountain';
  mesh.matrixAutoUpdate = false;
  mesh.userData.shadow = false;
  return {
    mesh,
    frame(night, t, cx, cz) {
      const d = Math.hypot(px - cx, pz - cz);
      mesh.visible = d < 350;
      if (!mesh.visible) return;
      mat.emissiveIntensity = night * 0.25;
      if (d < 150) place(t);
    },
  };
}

// מרובע שפונה למעלה (dir=1) או למטה (dir=−1)
function upQ(g, a, b, c, d, colr, par, dir) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const ny = uz * wx - ux * wz;
  if (ny * dir >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
  void uy; void wy;
}
// מרובע אנכי שפונה אל הנקודה (px,pz)
function faceTo(g, a, b, c, d, colr, par, px, pz) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const nx = uy * wz - uz * wy, nz = ux * wy - uy * wx;
  const mx = (a[0] + c[0]) / 2, mz = (a[2] + c[2]) / 2;
  if (nx * (px - mx) + nz * (pz - mz) >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function beamTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.15, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.2, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function pitchTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 672;
  const g = c.getContext('2d');
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#4f8f3a' : '#5c9c44'; g.fillRect((i * c.width) / 12, 0, c.width / 12 + 1, c.height); }
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 5;
  const m = 30;
  g.strokeRect(m, m, c.width - 2 * m, c.height - 2 * m);
  g.beginPath(); g.moveTo(c.width / 2, m); g.lineTo(c.width / 2, c.height - m); g.stroke();
  g.beginPath(); g.arc(c.width / 2, c.height / 2, 85, 0, Math.PI * 2); g.stroke();
  for (const sd of [0, 1]) {
    const x = sd ? c.width - m - 160 : m;
    g.strokeRect(x, c.height / 2 - 190, 160, 380);
    g.strokeRect(sd ? c.width - m - 55 : m, c.height / 2 - 90, 55, 180);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function helipadTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3a3d41'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#F2C230'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 150px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function clockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#F4F1EA'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.strokeStyle = '#2B2F2C'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); g.stroke(); }
  g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 50); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(190, 128); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
void hash1;
