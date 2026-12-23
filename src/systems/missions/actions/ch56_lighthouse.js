// המגדלור מבפנים — חדר המכונה בקומת הקרקע, במקום האמיתי (מרכז 196,2050, רדיוס 5.6). lighthouseRoom בוחר לבד: אם city.rooms() מכיר
// 'lighthouse' (מכונה 64) — אותו ממשק מעל החדר האמיתי (buildReal, בסוף הקובץ); אחרת החדר שנבנה כאן (build).
// שימוש בבמה:   const L = lighthouseRoom(k);           // k — הערכה (ch56_kit.js). נכנסים ויוצאים בהליכה דרך הדלת, בלי מקש
//   L.A.<עוגן>      {x, y, z, h} — h הכיוון שאליו פונים בעמידה שם (mech / cell / lever / window / lamp — החפץ עצמו, h אל תוך החדר)
//   L.inside(p?)    השחקן (או נקודה) בפנים · L.way() — המטרה הבאה בדרך פנימה: הדלת מבחוץ, ואז null כשבפנים · L.wayOut() — אותו דבר החוצה
//   L.gear(on)      הגלגל הראשי במקום / חסר · L.spin(speed) — רדיאן לשנייה (0 — עוצר) · L.angle(a) — זווית ישירה (סיבוב ביד)
//   L.cell(k)       דלתית התא הסודי 0..1 · L.lever(k) — הידית האדומה 0..1 · L.lamp(on) — הפנס דולק / כבוי
//   L.headlights(k) אור פנסי מכונית שנכנס מהחלון 0..1 · L.prints(on) — עקבות רטובות מהדלת למנגנון
//   L.rel(r, f)     נקודה על הרצפה יחסית לגלגל הראשי (r ימינה, f אל תוך החדר) · L.show(o) — חפץ שלא בקבוצת הבמה, שייראה גם בחדר האמיתי
//   L.shot(name)    צילומים מוכנים ל-k.cam: 'wide' | 'mech' | 'cell' | 'lever' | 'window' | 'door' (בתוך החדר, מתחת לתקרה)
// החדר נשאר עומד בין שלבים (הבמה הבאה קוראת שוב ל-lighthouseRoom), ונמחק כשאין במה שמשתמשת בו והשחקן בחוץ.
// דמויות בפנים: רק מעמידים (k.npc עם A.standShabtai) — הדמויות לא הולכות בתוך בניין (npc/index.js: covered).
// איך עומדים בפנים: כל עוד החדר קיים, city.collidersNear / heightOnRoad (החזית של ctx.api) עטופים כאן: במקום קופסת המגדל — קירות
// החדר ופתח הדלת, ורצפה ישרה. מוחזר לקדמותו במחיקה. קבצים של city לא השתנו.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addFx, removeFx, sceneGroup, groundY, headingOf } from '../jobs/fx.js';

export const TOWER = { x: 196, z: 2050, r: 5.6, out: 7.25, poi: 'lighthouse' };
const TAU = Math.PI * 2;

// ---------- אפייה: כל התפאורה ברשת אחת, צבע לכל קודקוד כולל אור הפנסים ----------
const LIGHTS = [{ x: -2.7, y: 2.5, z: 1.5, k: 1.0 }, { x: 0.9, y: 1.35, z: 4.2, k: 0.75 }];
// mesh(חומר) — נאפה מיד · mesh(חומר, later) — רשת ריקה, והאפייה נכנסת לתור later (פונקציות, אחת לצעד), ~150 גופים בצעד, בלי עצירה
const FLAT = new WeakMap(); // גאומטריה → בלי אינדקס (המערכים לקריאה בלבד)
const flatOf = (geo) => { let f = FLAT.get(geo); if (!f) { const g = geo.index ? geo.toNonIndexed() : geo; f = { p: g.attributes.position.array, n: g.attributes.normal.array }; FLAT.set(geo, f); } return f; };
export function baker(lights = LIGHTS, amb = 0.1) {
  const jobs = [], c = new THREE.Color(), nm = new THREE.Matrix3(), ID = new THREE.Matrix4();
  let verts = 0;
  // לקודקודים של כל הגופים מ-i0 עד i1: מיקום, כיוון, וצבע כפול האור של המנורות
  function fill(P, N, C, i0, i1, at) {
    for (let j = i0; j < i1; j++) {
      const { f, r, g, b, m, flat, glow } = jobs[j], e = (m || ID).elements, q = nm.getNormalMatrix(m || ID).elements;
      for (let i = 0; i < f.p.length; i += 3, at += 3) {
        const a = f.p[i], d = f.p[i + 1], h = f.p[i + 2], u = f.n[i], v = f.n[i + 1], w = f.n[i + 2];
        const x = e[0] * a + e[4] * d + e[8] * h + e[12], y = e[1] * a + e[5] * d + e[9] * h + e[13], z = e[2] * a + e[6] * d + e[10] * h + e[14];
        let nx = q[0] * u + q[3] * v + q[6] * w, ny = q[1] * u + q[4] * v + q[7] * w, nz = q[2] * u + q[5] * v + q[8] * w;
        const L = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= L; ny /= L; nz /= L;
        P[at] = x; P[at + 1] = y; P[at + 2] = z; N[at] = nx; N[at + 1] = ny; N[at + 2] = nz;
        if (glow) { C[at] = r * glow; C[at + 1] = g * glow; C[at + 2] = b * glow; continue; }
        let l = 0.6;
        if (!flat) {
          l = amb + 0.04 * ny;
          for (const o of lights) { const dx = o.x - x, dy = o.y - y, dz = o.z - z, dd = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01; l += (o.k * (0.25 + 0.75 * Math.max(0, (nx * dx + ny * dy + nz * dz) / dd))) / (0.62 + dd * dd * 0.27); }
          l = Math.min(1.25, l);
        }
        C[at] = r * l * 1.06; C[at + 1] = g * l * 0.92; C[at + 2] = b * l * 0.72;
      }
    }
    return at;
  }
  return {
    add(geo, color, m, o = {}) { const f = flatOf(geo); c.set(color); jobs.push({ f, r: c.r, g: c.g, b: c.b, m: m || null, flat: !!o.flat, glow: o.glow || 0 }); verts += f.p.length; },
    mesh(material, later) {
      const geo = new THREE.BufferGeometry(), P = new Float32Array(verts), N = new Float32Array(verts), C = new Float32Array(verts), m = new THREE.Mesh(geo, material);
      m.userData.free = true; m.castShadow = false; m.receiveShadow = false;
      const end = () => { geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.computeBoundingSphere(); m.visible = true; jobs.length = 0; };
      if (!later) { fill(P, N, C, 0, jobs.length, 0); end(); return m; }
      let i = 0, at = 0; m.visible = false;
      later.push(() => { const j = Math.min(jobs.length, i + 150); at = fill(P, N, C, i, j, at); i = j; if (i < jobs.length) return true; end(); return false; });
      return m;
    },
  };
}
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
// פאה מ-4 נקודות (הסדר: נגד כיוון השעון כשמסתכלים עליה)
export function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
  g.computeVertexNormals();
  return g;
}

// ---------- "חציבה": חדר בתוך בניין אטום, או רהיט שאי אפשר לעבור דרכו ----------
// c: { x, z, r (רדיוס ההשפעה), skip(box) → להתעלם מקופסה של city, boxes: [{minX,maxX,minZ,maxZ,h}], floor(x,z) → גובה או null }. מחזיר ביטול.
// העטיפה — על החזית של ctx.api('city') (collidersNear, heightOnRoad, standLift), פעם אחת לכל החציבות; כשאין אף אחת — מוחזר המקור.
const CARVES = [];
let HOOK = null;
const near2 = [];
export function carve(E, c) {
  CARVES.push(c);
  if (!HOOK) {
    const C = E.api('city');
    void C.collidersNear(c.x, c.z, 1); void C.heightOnRoad(c.x, c.z);
    if (C.standLift) void C.standLift(c.x, c.z);
    const oNear = C.collidersNear, oH = C.heightOnRoad, oLift = C.standLift;
    const floorAt = (x, z) => { for (const q of CARVES) if (q.floor && Math.abs(x - q.x) < q.r && Math.abs(z - q.z) < q.r) { const y = q.floor(x, z); if (y != null) return y; } return null; };
    const nNear = function (x, z, r = 10, only) {
      const l = oNear.call(C, x, z, r, only);
      if (only === 'rail') return l;
      let hit = false;
      for (const q of CARVES) if (Math.abs(x - q.x) < q.r + r && Math.abs(z - q.z) < q.r + r) { hit = true; break; }
      if (!hit) return l;
      near2.length = 0;
      for (const b of l) { let ok = true; for (const q of CARVES) if (q.skip && q.skip(b)) { ok = false; break; } if (ok) near2.push(b); }
      for (const q of CARVES) for (const b of q.boxes || []) if (b.maxX > x - r && b.minX < x + r && b.maxZ > z - r && b.minZ < z + r) near2.push(b);
      return near2;
    };
    const nH = function (x, z) {
      const y = floorAt(x, z);
      return y != null ? y : oH.call(C, x, z);
    };
    const nLift = function (x, z) { return floorAt(x, z) != null ? 0 : (oLift && oLift.call(C, x, z)) || 0; }; // הרצפה של החדר היא כבר הגובה שרואים
    C.collidersNear = nNear; C.heightOnRoad = nH; C.standLift = nLift;
    HOOK = () => { if (C.collidersNear === nNear) C.collidersNear = oNear; if (C.heightOnRoad === nH) C.heightOnRoad = oH; if (C.standLift === nLift) C.standLift = oLift; HOOK = null; };
  }
  return () => { const i = CARVES.indexOf(c); if (i >= 0) CARVES.splice(i, 1); if (!CARVES.length && HOOK) HOOK(); };
}

// ---------- תפאורה שנשארת בין שלבים ----------
// later: [פונקציות] — בנייה בפריסה: אחת בכל צעד; פונקציה שמחזירה true נקראת שוב. ready(k, o, f) — f כשהכול בנוי
// persist(key, k, make): make(k) → { at:{x,z}, far, destroy(), tick?(dt), later? }. הבמה הבאה עם אותו key מקבלת את אותו עצם; כשאין במה — נמחק כשהשחקן מתרחק
const KEPT = new Map();
export function persist(key, k, make) {
  let o = KEPT.get(key);
  if (!o) {
    o = make(k);
    KEPT.set(key, o);
    const E = k.E;
    const fxo = addFx({ frame(dt) {
      if (o.tick) o.tick(dt);
      o.idle = o.owner ? 0 : (o.idle || 0) + dt;
      const p = E.pos();
      if (o.idle > 1.2 && Math.hypot(p.x - o.at.x, p.z - o.at.z) > o.far) { removeFx(fxo); KEPT.delete(key); if (o.later) o.later.length = 0; o.destroy(); }
    } });
  }
  o.owner = k;
  if (o.later && o.later.length) k.onTick(() => { const f = o.owner === k && o.later[0]; if (f && f() !== true) o.later.shift(); });
  k.onDispose(() => { if (o.owner === k) { o.owner = null; if (o.release) o.release(); } });
  return o;
}

export const built = (o) => !o.later || !o.later.length;
export function ready(k, o, f) { if (built(o)) { f(); return; } let done = false; k.onTick(() => { if (!done && built(o)) { done = true; f(); } }); }

// דלת בקיר אטום: משקוף אבן, פתח חשוך עם אור חם, ודלת עץ. במרחב המקומי: מרכז הסף ב-(0,0,0), החוצה = +X. מחזיר את הכנף (rotation.y: 0 סגורה)
export function doorSet(parent, own, stone = '#8f8371') {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const q = cv.getContext('2d'); q.fillStyle = '#0c0907'; q.fillRect(0, 0, 64, 128);
  const g = q.createRadialGradient(30, 62, 4, 32, 66, 62); g.addColorStop(0, 'rgba(255,176,84,.85)'); g.addColorStop(0.45, 'rgba(150,84,34,.55)'); g.addColorStop(1, 'rgba(12,9,7,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.MeshBasicMaterial({ map: t }); own.push(t, pm);
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.3), pm); portal.userData.free = true; portal.position.set(0.03, 1.13, 0); portal.rotation.y = Math.PI / 2; parent.add(portal);
  const sm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0x6b4a2a, emissiveIntensity: 0.1 }); own.push(sm);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const std = (parts) => {
    const L = parts.map(([c, m]) => { const e = box.toNonIndexed().applyMatrix4(m); e.deleteAttribute('uv'); const col = new THREE.Color(c), n = e.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); e.setAttribute('color', new THREE.BufferAttribute(a, 3)); return e; });
    const m = new THREE.Mesh(mergeGeometries(L), sm); for (const e of L) e.dispose();
    m.userData.free = true; m.castShadow = true; return m;
  };
  parent.add(std([[stone, M4(-0.1, 1.2, -0.76, 0, 0, 0, 0.5, 2.5, 0.26)], [stone, M4(-0.1, 1.2, 0.76, 0, 0, 0, 0.5, 2.5, 0.26)], [stone, M4(-0.1, 2.5, 0, 0, 0, 0, 0.56, 0.3, 2.0)], [stone, M4(0.25, -0.05, 0, 0, 0, 0, 0.7, 0.16, 1.7)]]));
  const leaf = new THREE.Group(); leaf.position.set(0.16, 0.04, -0.64); parent.add(leaf);
  leaf.add(std([...[0, 1, 2, 3, 4].map((i) => [i % 2 ? '#6e4526' : '#7b4f2d', M4(0, 1.13, 0.125 + i * 0.25, 0, 0, 0, 0.06, 2.24, 0.243)]), ['#2f3135', M4(0.035, 0.5, 0.6, 0, 0, 0, 0.02, 0.09, 1.1)], ['#2f3135', M4(0.035, 1.8, 0.6, 0, 0, 0, 0.02, 0.09, 1.1)], ['#c4963c', M4(0.07, 1.08, 1.12, 0, 0, 0, 0.09, 0.05, 0.05)]]));
  return leaf;
}

const WIN = { a: 0.84, half: 0.15, y0: 1.05, y1: 2.15 }; // החלון: זווית (x=cos, z=sin), חצי רוחב, גבהים
const DOOR = { half: 0.105, y1: 2.35 };
const H = 3.5;

function build(k) {
  const E = k.E;
  let F = -99;
  for (let i = 0; i < 24; i++) for (const r of [0, 3, 5.6, 7.2]) F = Math.max(F, groundY(E, TOWER.x + Math.cos((i / 24) * TAU) * r, TOWER.z + Math.sin((i / 24) * TAU) * r) - (r > 6 && i ? 0.25 : 0));
  F += 0.03;
  const root = sceneGroup(E, 'ch56-lighthouse');
  root.position.set(TOWER.x, F, TOWER.z);
  const own = [];
  const matl = new THREE.MeshBasicMaterial({ vertexColors: true });
  own.push(matl);
  const R = TOWER.r, B = baker(), rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(77);
  const P = (a, y, r = R) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const hole = (a0, a1, y0, y1) => {
    const mid = (a0 + a1) / 2, am = Math.atan2(Math.sin(mid), Math.cos(mid));
    if (Math.abs(am) < DOOR.half + 0.02 && y0 < DOOR.y1 - 0.05) return true;
    return Math.abs(am - WIN.a) < WIN.half && y0 > WIN.y0 - 0.1 && y1 < WIN.y1 + 0.1;
  };
  // קיר אבן: נדבכים, כל אבן בגוון קצת אחר, מישקים כהים מאחור
  const rows = 10, cols = 42, rh = H / rows, da = TAU / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a0 = c * da + (r % 2 ? da / 2 : 0) - da / 2, a1 = a0 + da, y0 = r * rh, y1 = y0 + rh;
    if (hole(a0, a1, y0, y1)) continue;
    const g = 0.006, gy = 0.022, v = 0.86 + rnd() * 0.24;
    const col = new THREE.Color(0.52 * v, 0.485 * v, 0.42 * v);
    B.add(quad(P(a0 + g / 2, y0 + gy / 2, R - 0.03), P(a1 - g / 2, y0 + gy / 2, R - 0.03), P(a1 - g / 2, y1 - gy / 2, R - 0.03), P(a0 + g / 2, y1 - gy / 2, R - 0.03)), col);
    B.add(quad(P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1)), '#4a4338');
  }
  // רצפת לוחות אבן
  const rings = [0, 1.1, 2.3, 3.5, 4.6, R];
  for (let i = 1; i < rings.length; i++) {
    const n = Math.max(6, i * 7), d = TAU / n;
    for (let j = 0; j < n; j++) {
      const a0 = j * d + i * 0.4, a1 = a0 + d, am = (a0 + a1) / 2, v = 0.8 + rnd() * 0.3, q = 0.02;
      const col = new THREE.Color(0.42 * v, 0.39 * v, 0.35 * v), r0 = rings[i - 1] + (i > 1 ? q : 0), r1 = rings[i] - q, s = q / 2 / Math.max(0.5, r1);
      B.add(quad(P(a0 + s, 0.004, r0), P(am, 0.004, r0), P(am, 0.004, r1), P(a0 + s, 0.004, r1)), col);
      B.add(quad(P(am, 0.004, r0), P(a1 - s, 0.004, r0), P(a1 - s, 0.004, r1), P(am, 0.004, r1)), col);
    }
  }
  B.add(new THREE.CircleGeometry(R + 0.05, 40), '#2b2722', M4(0, 0, 0, -Math.PI / 2));
  // תקרת קורות
  B.add(new THREE.CircleGeometry(R, 32), '#3a2d20', M4(0, H, 0, Math.PI / 2));
  const box = new THREE.BoxGeometry(1, 1, 1), cy = new THREE.CylinderGeometry(1, 1, 1, 14);
  const wood = '#7a5433', wood2 = '#5d3f26', iron = '#4a4d52', brass = '#c4963c';
  for (let i = -2; i <= 2; i++) B.add(box, wood2, M4(0, H - 0.12, i * 2.05, 0, 0, 0, 2 * Math.sqrt(Math.max(1, R * R - (i * 2.05) ** 2)), 0.24, 0.24));
  // המעבר של הדלת (בין הקיר הפנימי לקיר המגדל) ומשקוף
  for (const s of [-1, 1]) { B.add(box, '#8a8070', M4(6.4, DOOR.y1 / 2, s * 0.78, 0, 0, 0, 1.75, DOOR.y1, 0.3)); B.add(box, wood, M4(R - 0.02, DOOR.y1 / 2, s * 0.62, 0, 0, 0, 0.16, DOOR.y1, 0.14)); }
  B.add(box, '#8a8070', M4(6.4, DOOR.y1 + 0.1, 0, 0, 0, 0, 1.75, 0.2, 1.7));
  B.add(box, wood, M4(R - 0.02, DOOR.y1 + 0.02, 0, 0, 0, 0, 0.16, 0.16, 1.4));
  B.add(box, '#6a6256', M4(6.45, -0.045, 0, 0, 0, 0, 1.75, 0.1, 1.4));
  // החלון: מסגרת עץ ושבכה, אדן
  {
    const w = 2 * R * Math.sin(WIN.half) + 0.12, hh = WIN.y1 - WIN.y0, y = (WIN.y0 + WIN.y1) / 2, cx = Math.cos(WIN.a) * (R - 0.06), cz = Math.sin(WIN.a) * (R - 0.06), ry = Math.PI / 2 - WIN.a;
    const at = (lx, ly, sx, sy, sz, c = wood) => B.add(box, c, M4(cx, y + ly, cz, 0, ry, 0).multiply(M4(lx, 0, 0, 0, 0, 0, sx, sy, sz)));
    at(-w / 2, 0, 0.12, hh + 0.24, 0.18); at(w / 2, 0, 0.12, hh + 0.24, 0.18); at(0, hh / 2 + 0.06, w + 0.1, 0.12, 0.18); at(0, -hh / 2 - 0.06, w + 0.3, 0.1, 0.34); at(-w / 6, 0, 0.05, hh, 0.05); at(w / 6, 0, 0.05, hh, 0.05); // סורגים לאורך בלבד
  }
  // מדרגות אבן לאורך הקיר הצפוני, עולות אל פתח בתקרה, ומעקה ברזל
  for (let i = 0; i < 12; i++) {
    const a = -0.55 - i * 0.155, y = 0.28 * (i + 1), a1 = a - 0.155;
    const top = '#8d8475', side = '#6d6558';
    B.add(quad(P(a, y, 4.25), P(a, y, R), P(a1, y, R), P(a1, y, 4.25)), top);
    B.add(quad(P(a, y - 0.28, 4.25), P(a, y - 0.28, R), P(a, y, R), P(a, y, 4.25)), side);
    B.add(quad(P(a, y - 0.28, 4.25), P(a, y, 4.25), P(a1, y, 4.25), P(a1, y - 0.28, 4.25)), side);
    B.add(quad(P(a, y - 0.28, 4.25), P(a1, y - 0.28, 4.25), P(a1, y - 0.28, R), P(a, y - 0.28, R)), side);
    if (i % 2 === 0) B.add(cy, iron, M4(Math.cos(a1) * 4.3, y + 0.45, Math.sin(a1) * 4.3, 0, 0, 0, 0.018, 0.9, 0.018));
  }
  B.add(new THREE.PlaneGeometry(2.6, 1.5), '#090807', M4(Math.cos(-2.25) * 4.7, H - 0.015, Math.sin(-2.25) * 4.7, Math.PI / 2, 0, 2.25 + Math.PI / 2));
  // המנגנון על הקיר המערבי: מסגרת ברזל, ציר, גלגלים קטנים, פיר עולה לפנס, ומשקולת
  B.add(box, '#5c564c', M4(-5.15, 1.45, 0, 0, 0, 0, 0.5, 2.9, 3.1));
  B.add(box, '#2f3135', M4(-4.88, 1.45, 0, 0, 0, 0, 0.06, 2.6, 2.7));
  for (const z of [-1.4, 1.4]) B.add(box, iron, M4(-4.55, 1.35, z, 0, 0, 0, 0.16, 2.7, 0.14));
  B.add(box, iron, M4(-4.55, 2.74, 0, 0, 0, 0, 0.18, 0.16, 3.0)); B.add(box, iron, M4(-4.55, 0.1, 0, 0, 0, 0, 0.4, 0.2, 3.0));
  B.add(box, iron, M4(-4.72, 1.25, 0, 0, 0, 0, 0.1, 0.14, 2.8));
  B.add(cy, brass, M4(-4.55, 1.25, 0, 0, 0, Math.PI / 2, 0.07, 0.62, 0.07));
  B.add(cy, iron, M4(-4.6, 2.2, 1.02, 0, 0, 0, 0.045, 2.6, 0.045));
  B.add(cy, '#33353a', M4(-4.1, 1.05, -1.95, 0, 0, 0, 0.17, 0.5, 0.17)); B.add(cy, iron, M4(-4.1, 2.4, -1.95, 0, 0, 0, 0.012, 2.2, 0.012));
  // התא הסודי: גומחה מאחורי שפת הגלגל, בגובה העיניים, מצד ימין
  B.add(box, brass, M4(-4.83, 1.66, -0.98, 0, 0, 0, 0.1, 0.46, 0.5)); B.add(box, '#0d0b09', M4(-4.785, 1.66, -0.98, 0, 0, 0, 0.03, 0.36, 0.4), { glow: 1 });
  B.add(box, '#5a5145', M4(-4.765, 1.5, -0.98, 0, 0, 0, 0.012, 0.02, 0.34));
  // כן הידית האדומה
  B.add(box, '#3c3f44', M4(-3.95, 0.42, 2.35, 0, 0.55, 0, 0.42, 0.84, 0.42)); B.add(box, brass, M4(-3.95, 0.86, 2.35, 0, 0.55, 0, 0.46, 0.05, 0.46));
  // שולחן השומר: יומן פתוח, ספל, פנס נפט; כיסא; חביות, חבל, מעיל גשם ומצוף
  B.add(box, wood, M4(0.6, 0.78, 4.35, 0, 0.12, 0, 1.5, 0.07, 0.75));
  for (const [x, z] of [[-0.05, 4.1], [1.2, 3.95], [0.05, 4.7], [1.25, 4.6]]) B.add(box, wood2, M4(x, 0.38, z, 0, 0.12, 0, 0.07, 0.76, 0.07));
  B.add(box, '#4a2a1c', M4(0.3, 0.83, 4.25, 0, 0.3, 0, 0.44, 0.03, 0.32)); B.add(box, '#e6d9b6', M4(0.3, 0.852, 4.25, 0, 0.3, 0, 0.4, 0.02, 0.28));
  B.add(cy, '#cfd6d8', M4(1.15, 0.86, 4.15, 0, 0, 0, 0.045, 0.1, 0.045));
  B.add(box, wood, M4(0.35, 0.46, 3.5, 0, 0.2, 0, 0.44, 0.05, 0.44)); B.add(box, wood, M4(0.42, 0.75, 3.3, 0, 0.2, 0, 0.44, 0.5, 0.05));
  for (const [x, z] of [[0.18, 3.35], [0.55, 3.28], [0.2, 3.7], [0.56, 3.66]]) B.add(box, wood2, M4(x, 0.22, z, 0, 0, 0, 0.045, 0.45, 0.045));
  for (const [x, z, h] of [[-1.6, 4.65, 0.9], [-2.3, 4.25, 0.9]]) { B.add(cy, wood, M4(x, h / 2, z, 0, 0, 0, 0.32, h, 0.32)); for (const y of [0.18, 0.72]) B.add(cy, iron, M4(x, y, z, 0, 0, 0, 0.33, 0.05, 0.33)); }
  B.add(new THREE.TorusGeometry(0.3, 0.07, 6, 18), '#b59a68', M4(2.3, 0.08, 4.1, Math.PI / 2)); B.add(new THREE.TorusGeometry(0.27, 0.07, 6, 18), '#a88d5c', M4(2.3, 0.2, 4.12, Math.PI / 2));
  B.add(new THREE.TorusGeometry(0.3, 0.085, 8, 20), '#d9582a', M4(Math.cos(1.95) * 5.45, 1.9, Math.sin(1.95) * 5.45, 0, Math.PI / 2 - 1.95 + Math.PI));
  B.add(new THREE.CylinderGeometry(0.14, 0.3, 1.0, 8), '#d6a72a', M4(Math.cos(0.42) * 5.35, 1.45, Math.sin(0.42) * 5.35));
  // הפנסים: אחד תלוי ליד המנגנון, אחד על השולחן
  for (const [x, y, z, hang] of [[-2.7, 2.35, 1.5, 1], [1.05, 0.98, 4.45, 0]]) {
    B.add(cy, '#7a5a22', M4(x, y - 0.13, z, 0, 0, 0, 0.09, 0.08, 0.09)); B.add(cy, '#7a5a22', M4(x, y + 0.14, z, 0, 0, 0, 0.07, 0.05, 0.07));
    if (hang) B.add(cy, iron, M4(x, (y + 0.16 + H) / 2, z, 0, 0, 0, 0.008, H - y - 0.16, 0.008));
  }
  const later = [], room = B.mesh(matl, later);
  root.add(room);

  const add = (geo, color, m, o) => { const b = baker(); for (const x of Array.isArray(geo) ? geo : [[geo, color, m, o]]) b.add(...x); const q = b.mesh(matl); root.add(q); return q; };
  // גלגל השיניים הראשי (ציר X, פונה אל החדר) וגלגלי ההינע
  const gearGeo = (r, teeth, spokes, c1, c2, T = 0.12) => {
    const L = [[new THREE.TorusGeometry(r * 0.86, r * 0.13, 6, 36), c1, M4(0, 0, 0, 0, 0, 0, 1, 1, T / (r * 0.26))]];
    for (let i = 0; i < teeth; i++) { const a = (i / teeth) * TAU; L.push([box, c1, M4(Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, 0, 0, 0, a, r * 0.13, r * 0.11, T)]); }
    for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU + 0.3; L.push([box, c2, M4(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, 0, 0, 0, a, r * 0.78, r * 0.12, T * 0.6)]); }
    L.push([cy, c2, M4(0, 0, 0, Math.PI / 2, 0, 0, r * 0.2, T * 1.5, r * 0.2)]);
    return L;
  };
  const wheel = (x, y, z, list) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.PI / 2; const b = baker(); for (const e of list) b.add(e[0], e[1], e[2], { flat: true }); const m = b.mesh(matl); g.add(m); root.add(g); return m; };
  const main = wheel(-4.36, 1.25, 0, gearGeo(0.86, 26, 6, '#e0ad4a', '#9a6c28'));
  const g2 = wheel(-4.4, 2.1, 1.02, gearGeo(0.33, 11, 4, '#b8bcc2', '#777c84', 0.1));
  const g3 = wheel(-4.42, 2.32, -0.62, gearGeo(0.24, 9, 4, '#c98f3a', '#80602a', 0.1));
  // דלתית התא (ציר בצד הצפוני)
  const lid = new THREE.Group(); lid.position.set(-4.76, 1.66, -1.18); root.add(lid);
  { const b = baker(); b.add(box, '#b98d3c', M4(0, 0, 0.2, 0, 0, 0, 0.03, 0.37, 0.4), { flat: true }); b.add(box, '#e0b858', M4(0.02, 0, 0.33, 0, 0, 0, 0.03, 0.08, 0.03), { flat: true }); lid.add(b.mesh(matl)); }
  // הידית האדומה
  const lev = new THREE.Group(); lev.position.set(-3.95, 0.86, 2.35); lev.rotation.y = 0.55; root.add(lev);
  const levA = new THREE.Group(); lev.add(levA);
  { const b = baker(); b.add(cy, '#c9ccd1', M4(0, 0.38, 0, 0, 0, 0, 0.025, 0.76, 0.025), { flat: true }); b.add(new THREE.SphereGeometry(0.075, 12, 9), '#ff2a1c', M4(0, 0.8, 0), { glow: 0.85 }); levA.add(b.mesh(matl)); }
  // להבות הפנסים, כתם אור החלון, עקבות
  const flameM = new THREE.MeshBasicMaterial({ color: 0xffc46a }); own.push(flameM);
  const flames = new THREE.Mesh(mergeGeometries([new THREE.SphereGeometry(0.075, 10, 8).applyMatrix4(M4(-2.7, 2.35, 1.5, 0, 0, 0, 1, 1.35, 1)), new THREE.SphereGeometry(0.075, 10, 8).applyMatrix4(M4(1.05, 0.98, 4.45, 0, 0, 0, 1, 1.35, 1))]), flameM);
  flames.userData.free = true; root.add(flames);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); own.push(beamM);
  const wx = Math.cos(WIN.a) * R, wz = Math.sin(WIN.a) * R, tx = -Math.sin(WIN.a), tz = Math.cos(WIN.a), wd = R * Math.sin(WIN.half) * 0.96;
  const nearQ = [[wx + tx * wd, WIN.y0, wz + tz * wd], [wx - tx * wd, WIN.y0, wz - tz * wd], [wx - tx * wd, WIN.y1, wz - tz * wd], [wx + tx * wd, WIN.y1, wz + tz * wd]];
  const farQ = nearQ.map(([x, y, z]) => [x - Math.cos(WIN.a) * 8 + (x - wx) * 0.7, y * 1.15 - 0.2, z - Math.sin(WIN.a) * 8 + (z - wz) * 0.7]);
  const bq = [0, 1, 2, 3].map((i) => quad(nearQ[i], nearQ[(i + 1) % 4], farQ[(i + 1) % 4], farQ[i]));
  const beam = new THREE.Mesh(mergeGeometries(bq), beamM); for (const q of bq) q.dispose();
  beam.userData.free = true; beam.visible = false; root.add(beam);
  const printM = new THREE.MeshBasicMaterial({ color: 0x0b0d10, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); own.push(printM);
  const pg = [], foot = new THREE.CircleGeometry(0.5, 12);
  for (let i = 0; i < 17; i++) { const x = 6.6 - i * 0.58, z = (i % 2 ? 0.13 : -0.13) + Math.sin(i * 0.5) * 0.12 - Math.max(0, i - 10) * 0.07; pg.push(foot.clone().applyMatrix4(M4(x, 0.012, z, -Math.PI / 2, 0, 0, 0.21, 0.11, 1)), foot.clone().applyMatrix4(M4(x + 0.17, 0.012, z, -Math.PI / 2, 0, 0, 0.1, 0.09, 1))); }
  const prints = new THREE.Mesh(mergeGeometries(pg), printM); for (const q of pg) q.dispose(); foot.dispose();
  prints.userData.free = true; prints.visible = false; prints.renderOrder = 2; root.add(prints);

  // ---- מבחוץ: משקוף, פתח חשוך עם אור חם, ודלת עץ שמתנדנדת ברוח ----
  const dg = new THREE.Group(); dg.position.set(7.3, 0, 0); root.add(dg);
  const leaf = doorSet(dg, own);

  // ---- עוגנים (עולם) ----
  const W = (x, y, z, h) => ({ x: TOWER.x + x, y: F + y, z: TOWER.z + z, h });
  const west = -Math.PI / 2, east = Math.PI / 2;
  const A = {
    outside: W(9.4, 0, 0, west), door: W(4.6, 0, 0, west), mech: W(-4.36, 1.25, 0, east), cell: W(-4.76, 1.66, -0.98, east), lever: W(-3.95, 1.6, 2.35, east),
    lamp: W(-2.7, 2.35, 1.5, east), window: W(Math.cos(WIN.a) * (R - 0.3), 1.6, Math.sin(WIN.a) * (R - 0.3), Math.atan2(-Math.cos(WIN.a), Math.sin(WIN.a))),
    standYosef: W(-3.3, 0, -0.55, west), standShabtai: W(-2.75, 0, 1.0, west), standLever: W(-3.15, 0, 2.2, west), standWindow: W(Math.cos(WIN.a) * 3.5, 0, Math.sin(WIN.a) * 3.5, Math.atan2(Math.cos(WIN.a), -Math.sin(WIN.a))),
    standCell: W(-3.3, 0, -0.55, -1.25), waitLever: W(-1.5, 0, 3.1, headingOf(-1.65, -0.9)),
  };
  const sh = (a, b, fov) => ({ x: TOWER.x + a[0], y: F + a[1], z: TOWER.z + a[2], lx: TOWER.x + b[0], ly: F + b[1], lz: TOWER.z + b[2], fov });
  const SHOTS = {
    wide: sh([3.9, 1.95, 2.2], [-3.2, 1.05, -0.4], 62), mech: sh([-0.9, 1.75, 1.7], [-4.4, 1.3, -0.35], 52), cell: sh([-3.35, 1.9, -1.75], [-4.75, 1.6, -0.9], 48),
    lever: sh([-1.9, 1.7, 3.5], [-4.0, 1.25, 2.1], 48), window: sh([1.2, 1.75, 0.6], [4.2, 1.45, 3.9], 52), door: sh([-2.2, 1.8, -1.6], [5.2, 1.0, 0.2], 58),
  };

  // ---- התנגשות ורצפה ----
  const walls = [];
  const bx = (x, z, hx, hz) => walls.push({ minX: TOWER.x + x - hx, maxX: TOWER.x + x + hx, minZ: TOWER.z + z - hz, maxZ: TOWER.z + z + hz, h: 6, y0: F - 1, y1: F + 6, id: 'lighthouse-room' });
  for (const [r, n, s] of [[5.85, 34, 0.5], [6.75, 38, 0.5]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; if (x > 0 && Math.abs(z) < 1.25) continue; bx(x, z, s, s); }
  bx(6.4, -1.05, 0.95, 0.35); bx(6.4, 1.05, 0.95, 0.35);
  bx(-4.75, 0, 0.62, 1.6); bx(-3.95, 2.35, 0.25, 0.25); bx(0.6, 4.4, 0.8, 0.45); bx(-1.95, 4.5, 0.75, 0.4);
  for (let i = 0; i < 9; i++) { const a = -0.62 - i * 0.2; bx(Math.cos(a) * 4.85, Math.sin(a) * 4.85, 0.5, 0.5); }
  const bid = (E.api('world').poi('lighthouse') || {}).building ?? 13;
  const uncarve = carve(E, {
    x: TOWER.x, z: TOWER.z, r: 9, boxes: walls,
    skip: (b) => b.id === bid, // קיר המגדל מפורק לכמה קופסאות — לפי המזהה של הבניין
    floor: (x, z) => { const dx = x - TOWER.x, dz = z - TOWER.z; return dx * dx + dz * dz < 7.5 * 7.5 ? F : null; },
  });

  let speed = 0, ang = 0, t = 0, lampOn = true, wind = 1;
  const setAng = (a) => { ang = a; main.rotation.z = a; g2.rotation.z = -a * 2.6; g3.rotation.z = -a * 3.58; };
  const L = {
    A, F, root, real: false, show() {}, rel: relOf(A), // real — החדר של city.rooms
    // "בפנים" כולל את הסף (פתח הדלת)
    inside(p) { const q = p || E.pos(), x = q.x - TOWER.x, z = q.z - TOWER.z; return Math.hypot(x, z) < 6.0 || (x > 0 && x < 7.7 && Math.abs(z) < 1); },
    way(label = 'הדלת') { return L.inside() ? null : near1(E.pos()) ? { ...A.door, radius: 0.9, label } : { ...A.outside, radius: 1.4, label }; },
    wayOut(label = 'החוצה') { const p = E.pos(); if (p.x > TOWER.x + 8.3 || Math.hypot(p.x - TOWER.x, p.z - TOWER.z) > 9.5) return null; return p.x < A.door.x + 0.5 && (p.x < A.door.x - 0.4 || Math.abs(p.z - TOWER.z) > 0.6) ? (Math.hypot(p.x - A.door.x, p.z - A.door.z) > 0.9 ? { ...A.door, radius: 1, label } : { ...A.outside, radius: 1.4, label }) : { ...A.outside, radius: 1.4, label }; },
    gear(on) { main.visible = on !== false; }, spin(s) { speed = s || 0; }, angle(a) { speed = 0; setAng(a); }, angleNow: () => ang,
    cell(q) { lid.rotation.y = q * 1.95; }, lever(q) { levA.rotation.x = -0.6 + 1.2 * q; },
    lamp(on) { lampOn = on !== false; flames.visible = lampOn; matl.color.setScalar(lampOn ? 1 : 0.42); },
    headlights(q) { beam.visible = q > 0.01; beamM.opacity = 0.13 * q; }, prints(on) { prints.visible = on !== false; },
    wind(q) { wind = q; }, shot: (n) => ({ ...SHOTS[n] }),
  };
  // ליד הדלת (עד 1.9 מ' מנקודת הכניסה, או כבר בינה לבין הסף) — אפשר ללכת ישר פנימה
  const near1 = (p) => Math.hypot(p.x - A.outside.x, p.z - A.outside.z) < 1.9 || (p.x < A.outside.x && p.x > TOWER.x + 7 && Math.abs(p.z - TOWER.z) < 1.3);
  const rmin = E.api('render');
  let dry = null;
  Object.assign(L, {
    later, at: { x: TOWER.x, z: TOWER.z }, far: 8.5, release() { speed = 0; },
    tick(dt) {
      t += dt;
      if (speed) setAng(ang + speed * dt);
      const p = E.pos(), inn = L.inside(p);
      // בפנים לא יורד גשם: מחלישים אותו בזמן שהשחקן בחדר, ומחזירים ביציאה
      const wk = rmin.weather ? rmin.weather() : null;
      if (inn && !dry && (wk === 'rain' || wk === 'storm')) { dry = wk; rmin.setWeather('cloudy', 0.6); }
      else if (!inn && dry) { if (wk === 'cloudy') rmin.setWeather(dry, 3); dry = null; }
      // הדלת: מתנדנדת ברוח; כשעוברים בה — פתוחה לרווחה
      const d = Math.hypot(p.x - (TOWER.x + 7.4), p.z - TOWER.z), open = d < 3.4 || inn ? 1.75 : 0.75 + 0.45 * wind * Math.sin(t * 1.3) + 0.2 * wind * Math.sin(t * 3.1);
      leaf.rotation.y += (open - leaf.rotation.y) * Math.min(1, dt * 3.5);
      if (lampOn) flameM.color.setRGB(1, 0.72 + 0.05 * Math.sin(t * 9) + 0.03 * Math.sin(t * 23), 0.36);
    },
    destroy() {
    uncarve();
    if (dry) { try { if (rmin.weather() === 'cloudy') rmin.setWeather(dry, 3); } catch { /* */ } }
    root.traverse((o) => { if (o.userData.free && o.geometry) o.geometry.dispose(); });
    for (const o of own) o.dispose();
    root.userData.dispose();
    },
  });
  L.lever(0); L.cell(0); L.lamp(true); setAng(0);
  return L;
}
// נקודה יחסית לציר של הגלגל הראשי, על הרצפה: r ימינה כשעומדים מולו, f מהמנגנון אל תוך החדר. עובד בשני החדרים
function relOf(A) {
  return (r, f) => { const h = A.mech.h, x = A.mech.x - Math.cos(h) * r + Math.sin(h) * f, z = A.mech.z - Math.sin(h) * r - Math.cos(h) * f; return { x, y: A.door.y, z, h: headingOf(A.mech.x - x, A.mech.z - z) }; };
}

// ---------- אותו ממשק מעל החדר האמיתי (city/rooms/lighthouse.js), כשהוא קיים ----------
// בחדר אמיתי הגוף של יוסף נשאר ליד הדלת, ומה שזז הוא "הבובה". לכן, רק בזמן שהוא בפנים: E.pos מחזיר את המקום שבחדר, player.teleport
// מזיז בתוך החדר, נעילת השליטה נועלת את ההליכה שם, ומצלמה שמביטה מבחוץ מחזירה לרגע את ציור העיר. הכול מוחזר כשהעצם נמחק.
// דמויות וחפצים של הבמה שעומדים בתחום החדר עוברים לשכבת הפנים (8) — מבחוץ לא רואים אותם. x,z של החדר הם קואורדינטות עולם רגילות.
const INNER = 8, ROOM_ID = 'lighthouse';
const roomsApi = (E) => { try { const C = E.api('city'), RM = C && typeof C.rooms === 'function' ? C.rooms() : null; return RM && RM.door && RM.door(ROOM_ID) ? RM : null; } catch { return null; } };
function buildReal(k, RM) {
  const E = k.E, P = E.api('player'), RD = E.api('render'), pl = RM.places().find((q) => q.id === ROOM_ID), door = RM.door(ROOM_ID);
  const X = pl.x, Z = pl.z, root = new THREE.Group(), ids = new Set(), shown = new Set(), own = [];
  const want = { gear: null, cell: 0, lever: 0, spin: 0, ang: null, hl: 0, prints: false };
  let F = groundY(E, door.wx + 1.7, door.wz), R = null, beam = null, prints = null, ext = false, locked = false, wasIn = false, relock = false, back = 0, doorT = 0, asked = false;
  const W = (x, y, z, h) => ({ x: X + x, y: F + y, z: Z + z, h });
  const A = {
    outside: { x: door.x, y: F, z: door.z, h: door.heading }, door: W(0, 0, -1.5, 0), mech: W(1.15, 1.5, -8.28, Math.PI), cell: W(-1.02, 1.72, -8.7, Math.PI), lever: W(2.55, 1.6, -7, Math.PI),
    lamp: W(-0.2, 2.2, -7.9, Math.PI), window: W(4.35, 2.3, -4.5, -Math.PI / 2),
    standYosef: W(0.45, 0, -7.1, 0.45), standShabtai: W(1.75, 0, -7.2, -0.6), standLever: W(2.45, 0, -6.25, 0), standWindow: W(2.75, 0, -4.5, Math.PI / 2), standCell: W(-0.4, 0, -7.4, -0.5), waitLever: W(0.5, 0, -5.9, headingOf(2, -1.1)),
  };
  const sh = (a, b, fov) => ({ x: X + a[0], y: F + a[1], z: Z + a[2], lx: X + b[0], ly: F + b[1], lz: Z + b[2], fov });
  const SHOTS = {
    wide: [[2.9, 2.1, -1.7], [-0.1, 1.25, -8.2], 62], mech: [[-0.7, 1.8, -5.0], [0.75, 1.45, -8.3], 54], cell: [[0.75, 1.95, -7.0], [-0.95, 1.62, -8.65], 48],
    lever: [[0.9, 1.75, -4.9], [2.5, 1.2, -7.0], 48], window: [[0.6, 1.8, -5.6], [4.3, 1.7, -4.2], 54], door: [[1.2, 1.85, -6.4], [0, 1.0, 0], 58],
  };
  const inBox = (x, z) => x > X - 4.6 && x < X + 4.6 && z > Z - 9.1 && z < Z + 0.1;
  const inside = () => RM.building() === ROOM_ID;
  const apply = () => {
    if (!R || !R.mech) return;
    const M = R.mech; if (want.gear != null) M.gear(want.gear); M.cell(want.cell); M.lever(want.lever);
    if (want.ang != null) { M.spin(0); R.lh.v = 0; R.lh.A = want.ang; } else M.spin(want.spin);
    if (beam) { beam.visible = want.hl > 0.01; beam.material.opacity = 0.16 * want.hl; } if (prints) prints.visible = want.prints;
  };
  // אלומת פנסים מהחלון המזרחי, ועקבות רטובות מהדלת אל המנגנון
  function extras(r) {
    const bm = new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); own.push(bm);
    const a = [[4.4, 1.7, -4.8], [4.4, 1.7, -4.2], [4.4, 3.0, -4.2], [4.4, 3.0, -4.8]], b = [[-3.6, 0.3, -7.6], [-3.6, 0.3, -5.0], [-3.6, 2.9, -5.0], [-3.6, 2.9, -7.6]];
    const qs = [0, 1, 2, 3].map((i) => quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i])); const g = mergeGeometries(qs); for (const q of qs) q.dispose(); own.push(g);
    beam = r.add(new THREE.Mesh(g, bm), { x: 0, y: 0, z: 0, storey: 0 }); beam.renderOrder = 7;
    const pm = new THREE.MeshBasicMaterial({ color: 0x0b0d10, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); own.push(pm);
    const pg = [], c = new THREE.CircleGeometry(0.5, 12);
    for (let i = 0; i < 12; i++) { const z = -0.5 - i * 0.58, x = (i % 2 ? 0.13 : -0.13) - Math.max(0, i - 6) * 0.09; pg.push(c.clone().applyMatrix4(M4(x, 0.012, z, -Math.PI / 2, 0, 0, 0.11, 0.21, 1)), c.clone().applyMatrix4(M4(x, 0.012, z + 0.17, -Math.PI / 2, 0, 0, 0.09, 0.1, 1))); }
    const h = mergeGeometries(pg); for (const q of pg) q.dispose(); c.dispose(); own.push(h);
    prints = r.add(new THREE.Mesh(h, pm), { x: 0, y: 0, z: 0, storey: 0 });
  }
  function entered(r) {
    R = r; ext = false; relock = false; locked = false; beam = prints = null;
    const y = r.world3(0, 0, 0).y, d = y - F; F = L.F = y; for (const n in A) if (n !== 'outside') A[n].y += d;
    if (L.owner) settle(r); // בלי משימה — החדר כמו שהוא, עם השומר והפעולות
  }
  function settle(r) {
    // F שייך עכשיו למשימה, והשומר והילד לא עומדים באמצע הסצנה
    for (const a of ['crank', 'cell', 'lever', 'log', 'tea', 'engine', 'up']) r.removeAction(a);
    if (r.mech) r.mech.people(false);
    extras(r); apply(); L.owner.dirty();
  }
  // ---- עטיפות: רק בזמן שהוא בפנים ----
  const pos0 = E.pos, q0 = {};
  E.pos = () => { const w = inside() && RM.where(); return w ? Object.assign(q0, pos0(), { x: w.x, y: w.y, z: w.z, heading: w.heading, vid: null, kmh: 0 }) : pos0(); };
  const wrap = {}, keep = {};
  for (const n of ['teleport', 'setControlEnabled', 'cameraCut']) { void P[n]; keep[n] = P[n]; }
  wrap.teleport = (x, z, h, ...o) => {
    if (inside() && inBox(x, z)) { R.move({ x: x - X, z: z - Z, yaw: h ?? R.st.yaw }, 0); return true; }
    if (inside() && locked) relock = true; // החדר נסגר לבד ומחזיר שליטה; הבמה עוד נועלת
    return keep.teleport(x, z, h, ...o);
  };
  wrap.setControlEnabled = (on, ...o) => { if (R && inside()) { locked = !on; R.locked = locked; return true; } return keep.setControlEnabled(on, ...o); };
  const view = (out) => { if (ext === out) return; ext = out; if (inside()) RD.setInterior(out ? 0 : INNER); };
  wrap.cameraCut = (c, ...o) => {
    if (!inside()) { ext = false; return keep.cameraCut(c, ...o); }
    // חוזרים מצילום חוץ: קודם צילום בתוך החדר, ורק אז המצלמה הרגילה — אחרת היא עפה דרך הקיר
    if (!c) { if (ext) { view(false); keep.cameraCut({ ...L.shot('wide'), duration: 9, then: 'hold' }); back = 0.05; return true; } return keep.cameraCut(c, ...o); }
    back = 0; view(Math.hypot(c.x - X, c.z - (Z - 4.5)) > 9 || c.y > F + 5);
    return keep.cameraCut(c, ...o);
  };
  for (const n in wrap) P[n] = wrap[n];
  const layer = (o, on) => { if (!o || o.userData.lhIn === on) return; o.userData.lhIn = on; o.traverse((q) => { if (on) q.layers.set(INNER); else q.layers.set(0); }); };
  const wp = new THREE.Vector3();
  function sweep() {
    const N = k.N, own2 = L.owner;
    if (N) for (const id of ids) { const n = N.get(id); if (!n || !n.group) continue; const on = inBox(n.x, n.z); if (on || n.group.userData.lhIn) layer(n.group, on); if (on && Math.abs(n.y - F) > 0.02) n.y = n.py = F; }
    const g = own2 && !own2.dead ? own2.group().children : [];
    for (const l of [g, shown]) for (const o of l) { o.getWorldPosition(wp); const on = inBox(wp.x, wp.z); if (on || o.userData.lhIn) layer(o, on); }
  }
  const L = {
    A, F, root, real: true, rel: relOf(A), show(o) { if (o) shown.add(o); },
    inside, gear(on) { want.gear = on !== false; apply(); }, spin(s) { want.spin = s || 0; want.ang = null; apply(); }, angle(a) { want.ang = a; apply(); }, angleNow: () => (R && R.lh ? R.lh.A : want.ang || 0),
    cell(q) { want.cell = q; apply(); }, lever(q) { want.lever = q; apply(); }, lamp() {}, // הפנס של המגדל נדלק לבד לפי הדגל lighthouse_lit; פנסי היד תמיד דולקים
    headlights(q) { if (Math.abs(q - want.hl) > 0.004) { want.hl = q; apply(); } }, prints(on) { want.prints = on !== false; apply(); }, wind() {},
    shot: (n) => sh(...SHOTS[n]),
    way(label = 'הדלת') { return inside() || RM.state() !== 'out' ? null : { ...A.outside, radius: 1.3, label }; },
    wayOut(label = 'החוצה') { return inside() ? { ...W(0, 0, 0.1, Math.PI), radius: 0.9, label } : null; },
    at: { x: X, z: Z }, far: 14, later: [],
    bind(kk) { k = kk; asked = false; const f = kk.npc; if (!kk._lh) { kk._lh = true; kk.npc = (id, ...a) => { ids.add(id); const g = f(id, ...a); sweep(); return g; }; kk.onTick(step); } if (R && inside() && !beam) settle(R); return L; },
    release() { want.spin = 0; }, tick() { sweep(); },
    destroy() {
      off(); E.pos = pos0; for (const n in wrap) if (P[n] === wrap[n]) P[n] = keep[n];
      if (inside()) { view(false); R.locked = false; if (R.mech) R.mech.people(true); }
      const N = k.N; if (N) for (const id of ids) { const n = N.get(id); if (n && n.group && n.group.userData.lhIn) N.despawn(id); }
      for (const o of [beam, prints]) if (o) o.removeFromParent(); for (const o of own) o.dispose();
    },
  };
  function step(dt) {
    const inn = inside();
    if (wasIn && !inn) { R = beam = prints = null; ext = false; if (relock) { keep.setControlEnabled(false); relock = false; } locked = false; if (L.owner) L.owner.dirty(); }
    wasIn = inn;
    if (back > 0 && (back -= dt) <= 0 && !ext) keep.cameraCut(null);
    // עומדים על הסף והדלת לא נפתחה (10 שנ') — מכניסים, ולא נתקעים
    const p = pos0(), q = L.wantIn;
    if (!inn && q && !p.vid && RM.state() === 'out' && Math.hypot(p.x - A.outside.x, p.z - A.outside.z) < 2.2) { if ((doorT += dt) > 10 && !asked) { asked = true; RM.enter(ROOM_ID, { force: true }); } } else doorT = 0;
    L.wantIn = false;
  }
  const way0 = L.way; L.way = (...a) => { const w = way0(...a); if (w) L.wantIn = true; return w; };
  const off = RM.onEnter(ROOM_ID, entered); // אם כבר בפנים — רץ מיד
  return L;
}
export function lighthouseRoom(k) {
  const RM = roomsApi(k.E);
  return RM ? persist(ROOM_ID, k, (kk) => buildReal(kk, RM)).bind(k) : persist(ROOM_ID, k, build);
}
