// התפאורה: פנסי רחוב (ראש זוהר; שלולית האור — בשיידר הקרקע, lamps.js), רמזורים (מצבים מ-traffic), שלטי חוצות ושלטי חנויות
// (אטלס קנבס, מאירים בלילה), ספסלים, פחים, ברזי כיבוי ותמרורי עצור — וכולם נשברים (city:prop-broken).
// סבב 4 (מהירות 45): כל התפאורה הקרובה (פנסים, רמזורים, ספסלים, פחים, ברזים, תמרורים) — רשת "שליפה" אחת (pull.js):
// קריאת ציור אחת + אחת במעבר הצל (רק הפנסים והרמזורים הקרובים), במקום 13 + 5.
import { BLADES, FLIP } from './shops_blades.js';
import { flightView as FV } from '../../shared/flight_view.js';
import { registerOwnerSigns } from '../economy/owner_sign.js';
import * as THREE from 'three';
import { col, hash1, standY } from './geo.js';
import { K, U } from './materials.js';
import { buildLampField, setLampColors as setLampTint, LAMP_SODIUM, LAMP_LED, LAMP_MAST, LAMP_SLOTS } from './lamps.js';
import { CURB_H, placeClear } from './roads.js';
import { PullSet } from './pull.js';
import { ATLAS, ATLAS_H, CELL as TILE, drawAtlas } from './street/furniture_kinds.js';
import { DECAL_H, DECAL_Y, plateAtlas } from '../vehicles/plates.js';
import { buildPart } from './street/kinds_job.js';
import { buildParked } from './street/parked.js';
import { LAMP_CELL } from './street/parked_kinds.js';
import { lampModern, lampClassic, signalPole, lampModernFar, lampClassicFar, signalFar } from './street/poles.js';
import { buildFurniture } from './street/furniture.js';
import { clearDoors } from './street/door_clear.js';
import { createBikeRacks } from './street/bikeracks.js';
import { SignBoard } from './signs.js';
import { buildHalos } from './halos.js';
import { createViewSlack } from '../../shared/view_wedge.js';

const rot = (x, z) => [-z, x];
const CELL = 40;
// האטלס של רשת התפאורה: תא לבן (רוב החפצים — צבע הקודקוד), פני תמרור עצור, ותאי הפרטים של ריהוט הרחוב (furniture_kinds.js)
const STOP_UV = TILE.stop;
function propAtlas() {
  const c = document.createElement('canvas'); c.width = ATLAS; c.height = ATLAS_H;
  const g = c.getContext('2d');
  drawAtlas(g, drawStop);
  // (r8-bikes) הלוחיות והכיתובים של כלי הרכב האמיתיים, בחצי גודל — כלי חונה נושא אותם גם לפני שלוקחים אותו (parked_kinds.js: PLATE0, decal)
  const P = plateAtlas().image;
  g.drawImage(P, 0, 0, 1024, 512, 0, 512, 512, 256); g.drawImage(P, 0, DECAL_Y, 1024, DECAL_H, 0, 768, 512, DECAL_H / 2);
  lampCells(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// פנס קדמי ופנס אחורי של כלי חונה (parked_kinds.js · LAMP_CELL): u=1 — הקצה החיצוני של הרכב
function lampCells(g) {
  const { y, h, head, tail } = LAMP_CELL; { const [x, w] = head, b = g.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, '#15171b'); b.addColorStop(1, '#3a3e45'); g.fillStyle = b; g.fillRect(x, y, w, h);
    for (const u of [0.3, 0.64]) { const cx = x + w * u, cy = y + h * 0.6, r = h * 0.3; g.save(); g.translate(cx, cy); g.scale(1.45, 1); for (const [k, c] of [[1.12, '#eef1f4'], [0.94, '#8d949c'], [0.66, '#10141a'], [0.3, '#c3cfdd']]) { g.fillStyle = c; g.beginPath(); g.arc(k < 0.5 ? -r * 0.2 : 0, k < 0.5 ? -r * 0.22 : 0, r * k, 0, 7); g.fill(); } g.restore(); }
    g.fillStyle = '#f2f5f8'; g.fillRect(x + 3, y + 3, w - 6, 3.4); g.fillRect(x + w - 8, y + 3, 5, h * 0.62); }
  { const [x, w] = tail, b = g.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, '#6d0f0c'); b.addColorStop(1, '#3f0807'); g.fillStyle = b; g.fillRect(x, y, w, h); g.fillStyle = '#e0281d'; g.fillRect(x + 6, y + 6, w - 12, 5); g.fillRect(x + w - 14, y + 6, 7, h - 13); g.fillStyle = '#d9dde0'; g.fillRect(x + 12, y + h - 12, w * 0.24, 6); g.fillStyle = '#c96a12'; g.fillRect(x + w * 0.42, y + h - 12, w * 0.24, 6); }
}

// (r7-roads) פנס לא עומד בתוך רמזור, פנס אחר או גזע: זז לאורך המדרכה; אין לאן — לא נבנה (המספור נשאר, בגלל השמירה)
function unstack(lamps, signalHeads, trees, env) {
  // r8-fast: תאים של 2 מ' — אותה בדיקה רק מול מי שבסביבה (קודם כל פנס מול כל העצים, הפנסים והרמזורים: 1.8 שנ' בטעינה)
  const cell = (v) => Math.floor(v / 2), key = (i, j) => i * 100003 + j;
  const put = (m, i, j, o) => { const k = key(i, j), l = m.get(k); if (l) l.push(o); else m.set(k, [o]); };
  const H = new Map(), T = new Map(), L = new Map();
  for (const h of signalHeads) put(H, cell(h.x), cell(h.z), h);
  for (const t of trees) put(T, cell(t[0]), cell(t[1]), t);
  for (const l of lamps) put(L, cell(l[0]), cell(l[1]), l);
  const around = (m, x, z, hit) => {
    const i0 = cell(x), j0 = cell(z);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const l = m.get(key(i, j)); if (l && l.some(hit)) return true; }
    return false;
  };
  const near = (x, z, self) => around(H, x, z, (h) => Math.hypot(h.x - x, h.z - z) < 0.7)
    || around(L, x, z, (o) => o !== self && o[3] !== 'skip' && Math.hypot(o[0] - x, o[1] - z) < 0.7)
    || around(T, x, z, (t) => Math.hypot(t[0] - x, t[1] - z) < 0.55);
  for (const l of lamps) {
    if (!near(l[0], l[1], l)) continue;
    const tx = Math.cos(l[2] || 0), tz = Math.sin(l[2] || 0); // ניצב לזרוע — לאורך הרחוב
    const to = [1.4, -1.4, 2.2, -2.2].map((s) => [l[0] + tx * s, l[1] + tz * s]).find(([x, z]) => !near(x, z, l) && (!env.net || !env.net.FP || env.net.FP.yAt(x, z, null) == null));
    if (to) { const q = L.get(key(cell(l[0]), cell(l[1]))); q.splice(q.indexOf(l), 1); l[0] = to[0]; l[1] = to[1]; put(L, cell(l[0]), cell(l[1]), l); } else l[3] = 'skip';
  }
}

export function buildProps(world, net, signalHeads, env, mats) {
  const group = new THREE.Group();
  group.name = 'city-props';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const breakables = []; // {id, kind, x, z, y, r, mesh(s), idx, broken, ang}
  const grid = new Map();
  const addB = (b) => {
    breakables.push(b);
    const k = Math.floor(b.x / CELL) * 1000 + Math.floor(b.z / CELL);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(b);
  };
  const pose = (x, y, z, ang, sx = 1, sy = 1, sz = 1) => {
    q.setFromAxisAngle(up, ang);
    return m4.compose(p3.set(x, y, z), q, s3.set(sx, sy, sz)).clone();
  };

  const doorMoves = clearDoors(world, net, env, signalHeads); // פנסים ורמזורים שעמדו מול דלת של חנות — הצידה, לפני שמשהו נבנה
  // ---------- פנסים ----------
  const lamps = (world.props && world.props.lamps) || [];
  unstack(lamps, signalHeads, (world.props && world.props.trees) || [], env);
  const classicD = new Set(['oldtown', 'island']);
  const L = { modern: [], classic: [] };
  lamps.forEach((l, i) => {
    if (l[3] === 'skip') return;
    const [x, z, h] = l;
    const d = env.district(x, z);
    const kind = classicD.has(d) ? 'classic' : 'modern';
    const sodium = d !== 'downtown' && d !== 'port_airport' && d !== 'sports';
    L[kind].push({ i, x, z, h: h || 0, d, sodium });
  });
  // כיכרות ורחבות (world.areas מסוג plaza) — פנסים קלאסיים לאורך השוליים (2.5 מ' פנימה), כל ~22 מ', רק איפה שאין
  // פנס קרוב; אותם InstancedMesh ואותה שבירה כמו כל פנס
  for (const a of world.areas || []) {
    if (a.kind !== 'plaza' || !Array.isArray(a.poly) || a.poly.length < 3) continue;
    let cx = 0, cz = 0;
    for (const p of a.poly) { cx += p[0]; cz += p[1]; }
    cx /= a.poly.length; cz /= a.poly.length;
    let n = 0;
    for (let e = 0; e < a.poly.length; e++) {
      const A = a.poly[e], B = a.poly[(e + 1) % a.poly.length];
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const cnt = Math.max(1, Math.round(len / 22));
      for (let s = 0; s < cnt; s++) {
        const t = (s + 0.5) / cnt;
        let x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t;
        const dx = cx - x, dz = cz - z, dl = Math.hypot(dx, dz) || 1;
        x += (dx / dl) * 2.5; z += (dz / dl) * 2.5;
        if (lamps.some((l) => Math.abs(l[0] - x) < 14 && Math.abs(l[1] - z) < 14)) continue;
        const d = env.district(x, z);
        L.classic.push({ i: 'plaza:' + a.id + ':' + n++, x, z, h: 0, d, sodium: d !== 'downtown' && d !== 'port_airport' && d !== 'sports' });
      }
    }
  }
  // ---------- הסוגים (גאומטריה מקומית) — כולם ברשת "שליפה" אחת (pull.js): קריאת ציור אחת לכל התפאורה הקרובה ----------
  // (סבב 4 · מהירות 45: קודם 13 רשתות — עמוד וראש לכל סוג פנס, עמוד/זרוע/ראש/עדשות לרמזור, ספסל, פח, ברז, תמרור ופניו)
  // הרישום המשותף (env.pull): גם העגורנים בנמל והשרוולים בשדה התעופה נרשמים בו (נבנו לפני התפאורה); כאן — finish
  const set = env.pull || (env.pull = new PullSet());
  // דגם שכבר נבנה ב-Worker (env.kinds) — נלקח מוכן; אחרת נבנה כאן
  const kindOf = (key, mk) => set.kindOf(key, env.kinds && env.kinds[key] ? () => env.kinds[key] : mk);
  const P = buildPart;
  // הדגמים של הפנסים והרמזורים — street/poles.js
  const K_MODERN = kindOf('lamp-modern', () => [P(lampModern)]);
  const K_CLASSIC = kindOf('lamp-classic', () => [P(lampClassic)]);
  set.setLod(K_MODERN, kindOf('lamp-modern-far', () => [P(lampModernFar)])); set.setLod(K_CLASSIC, kindOf('lamp-classic-far', () => [P(lampClassicFar)]));
  const lampTint = { sodium: new THREE.Color(0xffb35c), led: new THREE.Color(0xe8f0ff) };
  const OFF_K = 0.05; // ראש פנס שבור
  // שלוליות האור (סבב 4): במקום מישורים additive עם טקסטורה רדיאלית (טבעות, "מדבקה" בזווית שטוחה, overdraw) —
  // טקסטורת נתונים של הפנסים שהקרקע קוראת (lamps.js). כאן רק אוספים את הרשומות.
  const lampEntries = [];
  const lampEntryOf = new Map(); // id של שביר → אינדקס ברשומות
  let nearK = 1; // רדיוס התפאורה הקרובה לפי האיכות (סבב 3)
  // פריט: [סוג, מטריצה, צבע, מחלקת מרחק (0 — פנסים/רמזורים, 1 — תפאורת רחוב), מטיל צל]
  const item = (kind, M, tint, cls, sh) => set.add(kind, M, tint, cls, sh);
  for (const kind of ['modern', 'classic']) {
    const list = L[kind];
    list.forEach((l) => {
      const y = standY(env, l.x, l.z) + 0.1 + CURB_H;
      // הכיוון: heading → וקטור קדימה (sin h, -cos h); הזרוע (+x מקומי) לכיוון הזה
      const fx = Math.sin(l.h), fz = -Math.cos(l.h);
      const ang = Math.atan2(-fz, fx);
      const M = pose(l.x, y, l.z, ang);
      const reach = kind === 'modern' ? 1.75 : 0;
      const hx = l.x + fx * reach, hz = l.z + fz * reach;
      const hh = kind === 'modern' ? 8.44 : 4.35;
      lampEntryOf.set('lamp:' + l.i, lampEntries.length);
      lampEntries.push({ x: hx, z: hz, y: y + hh, h: hh, sel: l.sodium ? LAMP_SODIUM : LAMP_LED, r: kind === 'modern' ? 19 : 12.5 });
      const t = l.sodium ? lampTint.sodium : lampTint.led;
      const it = item(kind === 'modern' ? K_MODERN : K_CLASSIC, M, [t.r, t.g, t.b], 0, true);
      addB({ id: 'lamp:' + l.i, kind: 'lamp', x: l.x, z: l.z, y, r: 0.35, item: it, tint: [t.r, t.g, t.b], ang, M, broken: false, fall: 0, vx: 0, vz: 0 });
    });
  }
  // כתמי אור נוספים (תרנים בנמל ובחניונים)
  // (env.spots: [x, z, r, צבע, k]; r = גובה התורן × 1.7)
  // (r3-buildings-gfx: אופציונלי — [5] סוג האור (LAMP_SODIUM לפנסי קיר חמים בעיר העתיקה), [6] גובה הראש מעל הקרקע)
  for (const [x, z, r, , , sel, hh] of env.spots || []) {
    const hM = hh || r / 1.7;
    lampEntries.push({ x, z, y: env.H(x, z) + hM, h: hM, sel: sel || LAMP_MAST, r: Math.min(60, r * 1.15), w: sel ? 1 : 0.6, noHalo: r >= 55 }); // r ≥ 55 — הצפת הרציף מהעגורנים: אין ראש פנס בנקודה עצמה
  }
  for (const l of env.flood || []) lampEntries.push(l); // (r4-bridges) תאורת הצפה של גשר המגדלים — גובה מוחלט
  // (r4-gfx-streets) אור שנשפך מחלונות הראווה אל המדרכה (סוג 0 — רך וחם)
  for (const s of env.signs || []) {
    const dx = s.c[0] - s.a[0], dz = s.c[1] - s.a[1], l = Math.hypot(dx, dz) || 1;
    const x = (s.a[0] + s.c[0]) / 2 + (dz / l) * 1.3, z = (s.a[1] + s.c[1]) / 2 - (dx / l) * 1.3, h = 2.9;
    lampEntries.push({ x, z, y: (s.y0 != null ? s.y0 : env.H(x, z)) + h, h, sel: 0, r: Math.min(11, 6 + l * 0.2), w: 0.45 });
  }
  if (Array.isArray(env.lampLights)) for (const l of env.lampLights) lampEntries.push(l); // פנסים שנבנו כחלק ממבנה (הגשר האדום, r4-island): {x, z, y, h, sel, r}
  const lampField = buildLampField(lampEntries, U);
  setLampTint(U);
  U.uLampSlots.value = LAMP_SLOTS;
  let lampSlots = LAMP_SLOTS;
  let lastNight = -1;

  // ---------- רמזורים ----------
  // קבוצת שלב לכל ראש: 0 — הציר של הקשת הראשונה בצומת, 1 — הציר הניצב (המצב ההפוך)
  const refDir = new Map();
  for (const h of signalHeads) {
    if (!refDir.has(h.node)) refDir.set(h.node, [h.tx, h.tz]);
    const r = refDir.get(h.node);
    h.phase = Math.abs(h.tx * r[0] + h.tz * r[1]) > 0.7 ? 0 : 1;
    h.armHeading = Math.round(((Math.atan2(h.tx, -h.tz) + Math.PI * 2) % (Math.PI * 2)) * 1000) / 1000;
  }
  // רמזור = סוג אחד לכל אורך זרוע (מעוגל ל-25 ס"מ): עמוד עם ראש קטן (בגובה 3 מ'), זרוע, ראש עליון ו-6 עדשות (poles.js).
  // העדשות (K_LENS) דולקות לפי צבע המופע: r — אדום, g — צהוב, b — ירוק (pull.js)
  const signalKind = (arm) => { const k = kindOf('signal:' + arm, () => [P(signalPole(arm))]); if (set.lod[k] == null) set.setLod(k, kindOf('signal-far:' + arm, () => [P(signalFar(arm))])); return k; };
  const nH = signalHeads.length;
  const haloSig = [];
  const sigItem = new Int32Array(nH);
  signalHeads.forEach((h, k) => {
    const deck = env.deckAt ? env.deckAt(h.x, h.z) : null; // (r7-roads) רמזור בקצה גשר — על הסיפון
    if (deck != null && Math.abs(deck - env.H(h.x, h.z)) < 5 && Math.abs(deck + 0.1 + (h.side || 0) - h.y) > 0.3) h.y = deck + 0.1 + (h.side || 0);
    const ax = -h.rx, az = -h.rz; // הזרוע: מהמדרכה אל הכביש
    const ang = Math.atan2(-az, ax);
    const arm = Math.max(0.5, Math.round(h.arm * 4) / 4);
    sigItem[k] = item(signalKind(arm), pose(h.x, h.y, h.z, ang), [0, 0, 0], 0, true);
    // העדשות פונות ל-−z מקומי (0.4 מ' לפני קצה הזרוע)
    const nx = -Math.sin(ang), nz = -Math.cos(ang);
    haloSig.push({ x: h.x + ax * arm + nx * 0.42, y: h.y + 6.0 - 0.575, z: h.z + az * arm + nz * 0.42, dx: nx, dz: nz });
    addB({ id: 'signal:' + k, kind: 'signal', x: h.x, z: h.z, y: h.y, r: 0.3, item: -1, idx: k, solid: true });
  });
  const halos = buildHalos(lampEntries, haloSig);
  group.add(halos.mesh);
  const sigState = new Array(nH).fill('');
  const sigTint = [0, 0, 0];
  function paintSignal(k, st) {
    if (sigState[k] === st) return false;
    sigState[k] = st;
    sigTint[0] = st === 'red' ? 1 : 0; sigTint[1] = st === 'yellow' ? 1 : 0; sigTint[2] = st === 'green' ? 1 : 0;
    set.setTint(sigItem[k], sigTint[0], sigTint[1], sigTint[2]);
    halos.setSignal(k, st);
    return true;
  }
  signalHeads.forEach((h, k) => paintSignal(k, h.phase === 0 ? 'green' : 'red'));

  // ---------- תמרורי עצור (הספסלים, הפחים, הברזים וכל שאר ריהוט הרחוב — street/furniture.js) ----------
  const stops = [];
  for (const j of net.J) {
    if (j.type !== 'junction' || j.n.signal || j.list.length < 3) continue;
    // תמרור עצור בקשתות הצדדיות (הצרות)
    const maxHw = Math.max(...j.list.map((it) => net.E[it.ei].hw));
    for (const it of j.list) {
      const qd = net.E[it.ei];
      if (!it.ok || qd.hw >= maxHw - 0.1 || qd.e.cls === 'highway') continue;
      const [rx, rz] = rot(it.tx, it.tz);
      // (r2-roads-clean) בלי מדרכה — מעבר לשוליים, לא עליהם
      const off = qd.sw > 0 ? qd.hw + Math.max(0.5, Math.min(1.0, qd.sw * 0.4)) : qd.hw + (qd.shoulder ? 1.6 : 0.6) + 0.4;
      let x = it.px - rx * off, z = it.pz - rz * off;
      // (r2-roads-clean) לא על משטח של כביש אחר / על השוליים (צמתים צמודים); אין מקום — בלי תמרור
      if (net.clearAt) { const to = placeClear(net.clearAt, x, z, -rx, -rz, it.tx, it.tz); if (!to) continue; [x, z] = to; }
      const ang = Math.atan2(it.tz, it.tx) + Math.PI / 2;
      stops.push({ x, z, y: standY(env, x, z) + 0.1 + (qd.sw > 0 ? CURB_H : 0), ang: -ang, id: j.ni * 10 + it.ei % 10, fx: it.tx, fz: it.tz });
    }
  }
  // תמרור עצור: העמוד + פני התמרור (מתומן, הטקסטורה מהאטלס של הרשת) וגב אפור — המופע מסובב לכיוון הפנים
  // (העמוד עגול — הסיבוב לא משנה אותו)
  const stopFace = (g, back) => {
    const n = 8, r = 0.38, y = 2.0;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + Math.PI / 8, a1 = ((i + 1) / n) * Math.PI * 2 + Math.PI / 8;
      const A = [0, y, 0], B = [Math.cos(a0) * r, y + Math.sin(a0) * r, 0], C = [Math.cos(a1) * r, y + Math.sin(a1) * r, 0];
      if (back) { A[2] = B[2] = C[2] = -0.012; g.tri(A, C, B, [0, 0, -1], col('#AEB4BA'), [0, 0], [0, 0], [0, 0], [K.PLAIN, 0, 3, 0]); }
      else g.tri(A, B, C, [0, 0, 1], [1, 1, 1], [0, 0], [0, 0], [0, 0], [K.PLAIN, 0, 3, 0]);
    }
  };
  const stopUv = (x, y) => [STOP_UV[0] + ((x / 0.38 + 1) / 2) * (STOP_UV[2] - STOP_UV[0]), STOP_UV[1] + (((y - 2.0) / 0.38 + 1) / 2) * (STOP_UV[3] - STOP_UV[1])];
  const K_STOP = kindOf('stop', () => [
    P((g) => g.cyl(0, -0.2, 0, 0.04, 0.04, 2.5, 6, col('#AEB4BA'), [K.PLAIN, 0, 3, 0], { noTop: true })),
    P((g) => stopFace(g, false), stopUv),
    P((g) => stopFace(g, true)),
  ]);
  for (const o of stops) {
    // הפנים פונות אל הנהגים שמגיעים (כיוון החוצה מהצומת)
    const M = pose(o.x, o.y, o.z, Math.atan2(o.fx, o.fz));
    addB({ id: 'stop:' + o.id, kind: 'stop', x: o.x, z: o.z, y: o.y, r: 0.15, item: item(K_STOP, M, null, 1, 0), ang: o.ang, M, broken: false, fall: 0 });
  }
  // ריהוט הרחוב: תחנות אוטובוס, ספסלים, פחים, דוכנים, מה שלפני החנויות … (אותה רשת, אפס קריאות ציור). ממלא גם את net.benches
  const furniture = buildFurniture({ world, net, env, set, kindOf, P, addB, item, pose, signalHeads, stops });
  // מכוניות חונות (street/parked.js) — אחרי הריהוט, כדי לא לחנות עליו
  const parked = buildParked({ world, net, env, set, kindOf, P, signalHeads });
  // (r6-bikes) מתקני האופניים שאפשר לקחת מהם — נקשרים לחפצים השבירים אחרי שהמפה שלהם נבנתה (למטה)
  // הרשת: כל הפריטים הרשומים (גם של landmarks והשדה) — InstancedMesh אחד
  const pullMeshObj = set.finish(mats.facade, propAtlas(), 'props-near');
  const propMat = set.material;
  pullMeshObj.castShadow = true; pullMeshObj.receiveShadow = true;
  pullMeshObj.userData.shadowMaxDist = 50; // צל — רק בשכבת הצל הקרובה ביותר (סבב 3), ורק מהפריטים הקרובים שמטילים צל
  group.add(pullMeshObj);
  const breakablesById = new Map(breakables.map((b) => [b.id, b]));
  const bikeRacks = createBikeRacks(furniture.racks || [], set, breakablesById);

  // ---------- שלטי חוצות ----------
  const bbs = (world.props && world.props.billboards) || [];
  // שלטי החוצות ושלטי החנויות — באטלס השלטים הסטטיים של העיר (signs.js; יחד עם שלטי בנייני הציון — רשת אחת)
  const board = env.signBoard || (env.signBoard = new SignBoard());
  // (r4-load) התאים שלהם נשארים ריקים בבנייה; paintSigns מצייר אותם פעם אחת, אחרי שהלוגואים מוכנים (index.js)
  const paints = []; // [תא, ציור]
  const atlasCell = (a) => { const c = board.cell(a.width, a.height, null, 2048, 'atlas'); for (const fn of a.paints()) paints.push([c, fn]); return c; };
  const ren = () => { try { return env.renderer ? env.renderer() : null; } catch { return null; } };
  const bbBrands = bbs.map((bb, i) => env.brandForBillboard(bb, i));
  let bbAtlas = null;
  if (bbs.length) {
    bbAtlas = env.makeBillboardAtlas(bbBrands);
    const pos = [], uv = [], nrm = [];
    bbs.forEach((bb, i) => {
      const large = bb.size !== 'medium';
      const W = large ? 12 : 6.4, Hh = large ? 4.7 : 2.5;
      const fx = Math.sin(bb.heading), fz = -Math.cos(bb.heading);
      const [rx, rz] = [fz, -fx]; // ימין כשמסתכלים מהכביש על השלט: ניצב לכיוון
      const gy = standY(env, bb.x, bb.z);
      const y0 = gy + (large ? 7.2 : 3.2);
      const g = env.geo(bb.x, bb.z, 'walls');
      const steel = col('#4A4F55');
      // עמוד/רגליים
      if (large) {
        g.cyl(bb.x - fx * 0.6, gy - 0.4, bb.z - fz * 0.6, 0.55, 0.45, y0 - gy + 0.4, 10, steel, [K.PLAIN, 0, 3, 0]);
        g.box(bb.x - fx * 0.6, y0 - 0.5, bb.z - fz * 0.6, W * 0.7, 0.6, 0.5, Math.atan2(rz, rx), steel, [K.PLAIN, 0, 3, 0]);
      } else {
        for (const sd of [-1, 1]) g.cyl(bb.x + rx * W * 0.33 * sd - fx * 0.3, gy - 0.3, bb.z + rz * W * 0.33 * sd - fz * 0.3, 0.12, 0.12, y0 - gy + 0.3, 6, steel, [K.PLAIN, 0, 3, 0]);
      }
      // מסגרת ותיבה
      const ang = Math.atan2(rz, rx);
      g.box(bb.x - fx * 0.35, y0 - 0.15, bb.z - fz * 0.35, W + 0.4, 0.5, Hh + 0.3, ang, col('#2A2D30'), [K.PLAIN, 0, 3, 0]);
      // פנסים מעל השלט
      for (let k = -1; k <= 1; k++) {
        const lx = bb.x + rx * W * 0.33 * k + fx * 0.7, lz = bb.z + rz * W * 0.33 * k + fz * 0.7;
        g.beam(bb.x + rx * W * 0.33 * k, y0 + Hh + 0.15, bb.z + rz * W * 0.33 * k, lx, y0 + Hh + 0.45, lz, 0.06, steel, [K.PLAIN, 0, 3, 0]);
        g.box(lx, y0 + Hh + 0.32, lz, 0.5, 0.25, 0.14, ang, col('#E8F0FF'), [K.LAMP, 0, 3, 0]);
      }
      // הפנים (אטלס)
      const cx = bb.x - fx * 0.08, cz = bb.z - fz * 0.08;
      const A = [cx - rx * W / 2, y0, cz - rz * W / 2], B = [cx + rx * W / 2, y0, cz + rz * W / 2];
      const C2 = [B[0], y0 + Hh, B[2]], D = [A[0], y0 + Hh, A[2]];
      const [u0, v0, u1, v1] = bbAtlas.uv(i);
      // הסדר: A (שמאל־תחתון כשמסתכלים מהכביש) … — נורמל = (fx,0,fz)
      // מבט מהכביש (מכיוון f): ימין של הצופה = −r? בודקים: הצופה מסתכל בכיוון −f; ימינו = rot(−f) = (fz, −fx) = r.
      pos.push(...A, ...B, ...C2, ...A, ...C2, ...D);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
      for (let k = 0; k < 6; k++) nrm.push(fx, 0, fz);
      addB({ id: 'billboard:' + (bb.id || i), kind: 'billboard', x: bb.x, z: bb.z, y: gy, r: large ? 0.7 : 0.3, sets: [], idx: i, solid: true,
        poles: large ? [[bb.x - fx * 0.6, bb.z - fz * 0.6, 0.45]] : [-1, 1].map((sd) => [bb.x + rx * W * 0.33 * sd - fx * 0.3, bb.z + rz * W * 0.33 * sd - fz * 0.3, 0.12]) });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // ודא כיוון הפנים (CCW מול הנורמל)
    fixWinding(geo);
    board.add(atlasCell(bbAtlas), geo, 0, 0, 0, 0, [0.04, 0.85]);
  }

  // ---------- "בבעלות טורבו" ליד הדלתות (economy/owner_sign.js) — מוסתרים עד שקונים; באותה רשת, בלי קריאת ציור ----------
  const ownerSigns = registerOwnerSigns(board, env.H);

  // ---------- שלטי החנויות ----------
  let signAtlas = null, artCell = null; // artCell — התא של שלטי החנויות בגיליון (brands/art.js)
  const signs = env.signs, bladeSpots = [], flip = new Set(FLIP); // bladeSpots — איפה שלט ניצב היה עומד בכל חנות (tools/shop_blades.mjs בוחר מהם)
  if (signs.length) {
    const ids = [...new Set(signs.map((s) => s.brand))];
    signAtlas = env.makeSignAtlas(ids);
    const pos = [], uv = [], nrm = [];
    for (const s of signs) {
      const dx = s.c[0] - s.a[0], dz = s.c[1] - s.a[1];
      const Lw = Math.hypot(dx, dz) || 1;
      const ux = dx / Lw, uz = dz / Lw;
      const nx = uz, nz = -ux; // החוצה (טבעת חיובית)
      const mx = (s.a[0] + s.c[0]) / 2 + nx * 0.16, mz = (s.a[1] + s.c[1]) / 2 + nz * 0.16;
      // מבט מבחוץ: הצופה מסתכל בכיוון −n; ימינו = rot(−n) = (nz, −nx) = (−ux, −uz)·(−1)… = −u. לכן שמאל־לימין = מ-+u ל-−u
      const h = s.h, rot = Math.atan2(uz, ux), rich = signAtlas.rich(s.brand), stone = s.style === 'stone';
      // לוח הלוגו 3:2: בקצה הימני של השלט, בולט ממנו מעט. בחזית צרה הוא לוקח חלק מאורך השלט (והשלט מתארך עד קצה הקיר)
      let w = s.w, ph = 0, pw = 0; if (rich) { w = Math.min(Lw - 0.35, s.w + 1.1); pw = Math.min(stone ? 2.25 : 2.4, w * 0.44); ph = pw / 1.5; }
      const quad = (id, o, off, y, qw, qh) => { // off — לאורך הקיר (חיובי = שמאלה בעיני הצופה), o — כמה לפני פני השלט
        const qx = mx + nx * o + ux * off, qz = mz + nz * o + uz * off, A = [qx + ux * qw / 2, y, qz + uz * qw / 2], B = [qx - ux * qw / 2, y, qz - uz * qw / 2], [u0, v0, u1, v1] = signAtlas.uv(id);
        pos.push(...A, ...B, B[0], y + qh, B[2], ...A, B[0], y + qh, B[2], A[0], y + qh, A[2]); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); for (let k = 0; k < 6; k++) nrm.push(nx, 0, nz);
      };
      const fl = flip.has(s.bid) ? -1 : 1; // עמוד מול הלוח — הלוח בקצה השני
      if (rich) { quad(s.brand, 0, fl * pw / 2, s.y, w - pw, h); } else quad(s.brand, 0, 0, s.y, w, h);
      const g = env.geo(mx, mz, 'walls'), side = -fl * (w - pw) / 2, py = stone ? s.y + h + 0.06 - ph : s.y - 0.34 + Math.max(0, (1.6 - ph) / 2);
      if (rich) { quad(s.brand + '#p', 0.12, side, py, pw, ph); g.box(mx - nx * 0.02 + ux * side, py - 0.05, mz - nz * 0.02 + uz * side, pw + 0.1, 0.22, ph + 0.1, rot, col('#1c1f22'), [K.PLAIN, 0, 3, 0]); }
      // שלט דו־צדדי שניצב לקיר, כדי שרואים את הלוגו מהרכב: רק ברחוב ראשי ובמקום פנוי (shops_blades.js). תחתיתו 3 מ' ויותר מעל המדרכה;
      // מחוץ לרוחב הסוכך (buildings.js: 85% מהקיר, עד 12 מ'), וראשו מתחת למרפסות (4.4 מ')
      { const wr = Math.min(Lw - 0.35, s.w + 1.1), e = Math.min(Lw / 2 - 0.08, Math.max(wr / 2, Math.min(Lw * 0.85, 12) / 2) + 0.16), bw = stone ? 1.7 : 1.56, bh = stone ? 1.13 : 1.04, by = (s.y0 != null ? s.y0 : s.y - 3.4) + (stone ? 3.05 : 3.14), at = (sd) => [mx + ux * e * sd + nx * (0.1 + bw / 2), mz + uz * e * sd + nz * (0.1 + bw / 2)], sd = rich && BLADES[s.bid];
        bladeSpots.push({ bid: s.bid, y: by, n: [nx, nz], l: at(1), r: at(-1), p: [mx - ux * wr * 0.28, mz - uz * wr * 0.28], q: [mx + ux * wr * 0.28, mz + uz * wr * 0.28] });
        if (sd) { const [bx, bz] = at(sd), [u0, v0, u1, v1] = signAtlas.uv(s.brand + '#p'), G = env.geo(bx, bz, 'walls');
          for (const f of [1, -1]) { const ox = bx + ux * f * 0.065, oz = bz + uz * f * 0.065, hx = nx * f * bw / 2, hz = nz * f * bw / 2, A = [ox - hx, by, oz - hz], B = [ox + hx, by, oz + hz]; // f=1 — הפנים שפונות ל-u; משמאל לימין בעיני מי שמביט בהן
            pos.push(...A, ...B, B[0], by + bh, B[2], ...A, B[0], by + bh, B[2], A[0], by + bh, A[2]); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); for (let k = 0; k < 6; k++) nrm.push(ux * f, 0, uz * f); }
          G.box(bx, by - 0.04, bz, 0.1, bw + 0.08, bh + 0.08, rot, col('#1c1f22'), [K.PLAIN, 0, 3, 0]); G.box(bx - nx * 0.08, by + bh + 0.06, bz - nz * 0.08, 0.05, bw + 0.16, 0.04, rot, col('#1c1f22'), [K.PLAIN, 0, 3, 0]); } }
      // גרסה 2: מדבקת הלוגו על חלון הראווה (אותו אטלס — בלי קריאת ציור נוספת), בצד של הדלת; 0.16 של השלט פחות 0.12 — 4 ס"מ מהזכוכית
      if (s.y0 != null) { const off = Math.min(s.w * 0.3, 2.2); if (rich) quad(s.brand + '#p', -0.12, off, s.y0 + (stone ? 1.5 : 1.25), stone ? 1.0 : 1.14, stone ? 0.667 : 0.76); else { const ds = stone ? 0.62 : 0.72; quad(s.brand + '#d', -0.12, off, s.y0 + (stone ? 1.55 : 1.3), ds, ds); } }
      // ארגז השלט (עובי). (r4-gfx-streets: הארגז היה 2 ס"מ לפני פני השלט — כל שלטי החנויות נראו קופסה שחורה)
      g.box(mx - nx * 0.13, s.y - 0.06, mz - nz * 0.13, w + 0.12, 0.2, h + 0.12, rot, col('#26292C'), [K.PLAIN, 0, 3, 0]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    fixWinding(geo);
    const cell = artCell = atlasCell(signAtlas);
    board.cells[cell].keep = true;
    board.add(cell, geo, 0, 0, 0, 0, [0.4, 0.55]); // ביום — הארה קלה: החזיתות בצל, והאותיות נראו אפורות
  }

  // כל השלטים הסטטיים (בנייני ציון, חוצות, חנויות) — רשת אחת
  // הרזולוציה של הגיליון לפי מה שרואים (r4-stall-gc): ב-low המסך עצמו ~690 שורות, והגיליון עד 2048×4096; אחרת 1080 ועד 2048×6144
  {
    const low = env.quality === 'low', r = ren(), cap = (r && r.capabilities && r.capabilities.maxTextureSize) || 8192;
    board.fit = { rows: low ? 700 : 1080, atlas: low ? 0.8 : 1, maxH: Math.min(cap, low ? 4096 : 6144), ground: (x, z) => env.H(x, z) };
  }
  const boardMesh = board.finish('city-signs');
  if (boardMesh) group.add(boardMesh);
  function* paintSigns() {
    for (const [cell, fn] of paints.splice(0)) { board.paint(cell, fn); yield; }
    if (board.tex) board.tex.needsUpdate = true;
  }

  // ---------- שבירה ----------
  const falling = [];
  let simT = 0, lightT = -9, lightBy = null;
  const moved = new Set(); // חפצים שהמטריצה שלהם השתנתה (נפילה / שחזור) — מעדכנים ב-frame
  function setLampOff(b, off) {
    const t = b.tint, k = off ? OFF_K : 1;
    set.setTint(b.item, t[0] * k, t[1] * k, t[2] * k);
    const idx = lampEntryOf.get(b.id);
    if (idx != null && lampField.set(idx, !off)) { lampField.commit(idx, ren()); halos.setLamp(idx, !off); }
  }
  function breakProp(id, by) {
    const b = breakablesById.get(id);
    if (!b || b.broken || b.solid || b.tucked) return false;
    b.broken = true;
    b.by = by || null;
    // כיוון הנפילה: הרחק מהרכב (אם ידוע), אחרת אקראי דטרמיניסטי
    let dx = Math.cos(b.ang || 0), dz = Math.sin(b.ang || 0);
    if (by && env.vehiclePos) {
      const v = env.vehiclePos(by);
      if (v) { dx = b.x - v.x; dz = b.z - v.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    }
    b.dx = dx; b.dz = dz; b.fall = 0;
    falling.push(b);
    // ריהוט קטן (שולחן, עציץ, ארגז…) עומד במקבצים: מכונית אחת שעוברת במקבץ = אירוע אחד בחצי שנייה — כמו פגיעה בחפץ אחד
    // היום (המשטרה סופרת כל אירוע כעבירה, והצליל מתנגן פעם אחת)
    if (b.light && lightBy === (by || null) && simT - lightT < 0.5) return true;
    if (b.light) { lightBy = by || null; lightT = simT; }
    env.emit('city:prop-broken', { id, kind: b.kind, x: Math.round(b.x * 10) / 10, z: Math.round(b.z * 10) / 10, by: by || null });
    if (b.kind === 'lamp') setLampOff(b, true); // לכבות את הפנס
    return true;
  }
  // (r8-life) בעל החנות מכניס את הסחורה בסגירה ומוציא בפתיחה: הפריט לא מצויר ולא נפגע, ולא נחשב שבור. מחזיר true אם השתנה
  function tuckProp(id, on) {
    const b = breakablesById.get(id);
    if (!b || b.broken || b.item < 0 || !!b.tucked === !!on) return false;
    b.tucked = !!on; set.setOff(b.item, !!on);
    return true;
  }
  const near = (x, z, r) => {
    const out = [];
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const l = grid.get(i * 1000 + j); if (l) for (const b of l) out.push(b); }
    return out;
  };
  // צעד סימולציה: נפילת חפצים שנשברו (דטרמיניסטי)
  function step(dt) {
    simT += dt;
    for (let i = falling.length - 1; i >= 0; i--) {
      const b = falling[i];
      b.fall = Math.min(1, b.fall + dt * (b.kind === 'lamp' ? 0.9 : 2.2));
      if (b.fall >= 1) { b.done = true; falling.splice(i, 1); }
      moved.add(b);
    }
  }
  const tmpM = new THREE.Matrix4(), tq = new THREE.Quaternion(), axis = new THREE.Vector3();
  const _P = new THREE.Vector3(), _Q = new THREE.Quaternion(), _S = new THREE.Vector3();
  function applyFallen() {
    if (!moved.size) return;
    for (const b of moved) {
      if (b.item < 0 || !b.M) continue;
      const t = b.fall;
      const e = 1 - (1 - t) * (1 - t);
      b.M.decompose(_P, _Q, _S);
      // סיבוב סביב ציר אופקי ניצב לכיוון הנפילה
      axis.set(b.dz, 0, -b.dx).normalize();
      tq.setFromAxisAngle(axis, -e * (b.kind === 'lamp' ? 1.48 : 1.4));
      _Q.premultiply(tq);
      const slide = b.kind === 'lamp' ? 0 : e * 1.5;
      if (b.kind !== 'lamp' && t >= 1) _S.set(0, 0, 0); // חפצים קטנים נעלמים בסוף
      _P.x += b.dx * slide; _P.z += b.dz * slide;
      set.setMatrix(b.item, tmpM.compose(_P, _Q, _S).elements);
    }
    moved.clear();
  }
  // בדיקת פגיעה של רכבים בחפצים (כל 2 צעדים) — ישר על תאי הרשת, בלי מערך חדש לכל רכב.
  // r4 (ביקורת הנהיגה): לפי המלבן של הרכב. קודם — עיגול של 1.85 מ' סביב המרכז: העמוד עבר דרך מכסה המנוע לפני שנשבר, ובאוטובוס —
  // דרך 4 מטרים של אוטובוס; ומהצד — עמוד נשבר במרחק חצי מטר מהרכב
  const sizes = new Map();
  function sizeOf(type) {
    let s = sizes.get(type);
    if (!s) { const q = env.vehicleSize && env.vehicleSize(type); s = { l: ((q && q.len) || 4.6) / 2, w: ((q && q.w) || 1.85) / 2 }; sizes.set(type, s); }
    return s;
  }
  // עמודים שלא נשברים (רמזור, שלט חוצות) — לרכב של השחקן הם מוצקים (vehicles/queryExtra); קודם נסעו דרכם
  function solidsNear(x, z, r, out) {
    const R = r + 5; // העמודים של שלט חוצות — עד 5 מ' ממרכז השלט
    const x0 = Math.floor((x - R) / CELL), x1 = Math.floor((x + R) / CELL), z0 = Math.floor((z - R) / CELL), z1 = Math.floor((z + R) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const l = grid.get(i * 1000 + j);
      if (l) for (let k = 0; k < l.length; k++) {
        const b = l[k];
        if (!b.solid || Math.abs(b.x - x) > r + 5 || Math.abs(b.z - z) > r + 5) continue;
        if (b.poles) b.poles.forEach((q, n) => out.push({ x: q[0], y: b.y, z: q[1], r: q[2], id: b.id + ':' + n }));
        else out.push({ x: b.x, y: b.y, z: b.z, r: 0.14, id: b.id });
      }
    }
    return out;
  }
  function flat(l) { l.xz = new Float64Array(l.length * 2); l.rMax = 0; for (let k = 0; k < l.length; k++) { l.xz[k * 2] = l[k].x; l.xz[k * 2 + 1] = l[k].z; if (!l[k].solid) l.rMax = Math.max(l.rMax, l[k].r || 0); } return l.xz; }
  function hits(vlist) {
    for (let n = 0; n < vlist.length; n++) {
      const v = vlist[n];
      if (!v || !(Math.abs(v.speed) > 3.5)) continue;
      const S = v._szT === v.type ? v._sz : (v._szT = v.type, v._sz = sizeOf(v.type)), R = S.l + 1, /* v — רשומה קבועה ברשימה של העיר: הגודל נשמר עליה */ c = Math.cos(v.heading || 0), s = Math.sin(v.heading || 0);
      const ahead = Math.abs(v.speed) / 30; // הדרך עד הבדיקה הבאה
      const vx = v.x, vz = v.z;
      const x0 = Math.floor((v.x - R) / CELL), x1 = Math.floor((v.x + R) / CELL), z0 = Math.floor((v.z - R) / CELL), z1 = Math.floor((v.z + R) / CELL);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const l = grid.get(i * 1000 + j);
        if (!l) continue;
        // המקומות של התא ברצף אחד (x, z): רק מי שבתוך העיגול שמכיל את המלבן נבדק באמת
        const F = l.xz && l.xz.length === l.length * 2 ? l.xz : flat(l);
        const rw = S.w + l.rMax * 0.5, rl = S.l + l.rMax * 0.5 + ahead, r2 = rw * rw + rl * rl;
        for (let k = 0; k < l.length; k++) {
          const ex = F[k * 2] - vx, ez = F[k * 2 + 1] - vz;
          if (ex * ex + ez * ez > r2) continue;
          const b = l[k];
          if (b.broken || b.solid || b.tucked) continue;
          if (FV.on && b.kind && FV.alt > (b.kind === 'lamp' ? 9 : 2.5) && v.driver === 'player') continue; // r5-fly: טסים מעל — לא שוברים פנסים ופחים
          if (b.kind === 'bikes' && v.type === 'bicycle') continue; // (r6-bikes) יוצאים מהמתקן — לא מפילים אותו
          const dx = b.x - v.x, dz = b.z - v.z;
          if (Math.abs(dx * c + dz * s) < S.w + b.r * 0.5 && Math.abs(-dx * s + dz * c) < S.l + b.r * 0.5 + ahead) breakProp(b.id, v.id);
        }
      }
    }
  }

  // ---------- עדכון בכל פריים ----------
  // ראשי הפנסים נדלקים לבד (סוג LAMP בחומר הבניינים — uNight); כאן רק השלטים, שלוליות האור והרמזורים
  let sigTick = 0, flyH = 0;
  function frame(night, cam, signalOf) {
    halos.frame(night, cam);
    if (Math.abs(night - lastNight) > 0.02) {
      // הטקסטורה מחושבת רק בלילה (ביום — 0 פנסים, אפס עלות)
      U.uLampSlots.value = night > 0.004 ? lampSlots : 0;
      lastNight = night;
    }
    // רמזורים: רק עד 450 מ' (מנהטן) מהמצלמה, 6 פעמים בשנייה
    if (++sigTick % 10 === 0 && nH) {
      for (let k = 0; k < nH; k++) {
        const h = signalHeads[k];
        if (cam && Math.abs(h.x - cam.x) + Math.abs(h.z - cam.z) > 450) continue;
        // traffic.signal(nodeId, heading): מצב לזרוע (heading = כיוון הזרוע החוצה מהצומת); בלי — לפי השלב
        const st = signalOf(h.node, h.armHeading) || 'green';
        paintSignal(k, h.armState ? st : h.phase === 0 ? st : st === 'green' || st === 'yellow' ? 'red' : 'green');
      }
    }
    applyFallen();
    // מחלקות המרחק: 0 — פנסים ורמזורים, 1 — תמרורים, 2 — החלקים הנעים של העגורנים, 3 — השרוולים בשדה התעופה,
    // 5 — תחנות אוטובוס, 6 — ריהוט רחוב קטן (furniture.js)
    if (cam) {
      const R = set.radii;
      // ב-low הפנסים והרמזורים עד 200 מ' (היה 260 — ראש פנס שם 1–2 פיקסלים; שלוליות האור על הכביש — בשיידר, לא מכאן)
      // ותפאורת הרחוב עד 130 מ' (היה 160); צל — רק עד 80 מ' (היה 120)
      const lo = nearK <= 0.5;
      R[0] = (lo ? 400 : 520) * nearK; R[1] = (lo ? 260 : 320) * nearK; R[2] = R[3] = nearK < 0.75 ? 1100 : 1600;
      R[5] = lo ? 130 : 260 * nearK; R[6] = lo ? 60 : 90 * nearK; R[7] = lo ? 130 : 200 * nearK; R[8] = lo ? 300 : 430;
      // r5-fly: מכלי טיס הטווח נמדד באלכסון (עם הגובה) — מגובה 200 מ' אין תפאורת רחוב. במדרגות של 10 מ', כדי לא לבנות את הרשימה בכל פריים
      if (FV.on || flyH) {
        const h = Math.floor(FV.alt / 10) * 10;
        if (h !== flyH) { flyH = h; set.dirty = true; }
        for (let q = 0; q < 9; q++) if (q < 2 || q > 4) R[q] = h < R[q] ? Math.sqrt(R[q] * R[q] - h * h) : 0;
        R[2] = R[3] = R[2] * (1 - 0.35 * FV.k);
      }
      const sr = (lo ? 80 : 120) * (FV.on && FV.alt > 60 ? 0 : 1);
      if (set.shadowR !== sr) { set.shadowR = sr; set.dirty = true; }
      if (!viewMode) { set.tiers(cam.x, cam.z); set.refresh(cam.x, cam.z); }
    }
  }
  // r4-low: ב-low הרשימה לפי טריז הראייה — נקרא מ-city לפני הציור, כשהמצלמה כבר במקומה (view), ולא מכאן
  const slack = createViewSlack({ move: 14 });
  let viewMode = false;
  function view(camera, on) {
    { const e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; set.fx = -e[8] / l; set.fz = -e[10] / l; } // לאן מביטים (pull.js: הדגם המלא במגרש היבוא)
    if (on !== viewMode) { viewMode = on; set.dirty = true; if (!on) set.refresh(camera.position.x, camera.position.z); }
    if (on) { set.tiers(camera.position.x, camera.position.z); set.refresh(camera.position.x, camera.position.z, slack, camera); }
  }

  let armMode = false;
  function setArmMode(v) { if (v !== armMode) { armMode = v; for (const h of signalHeads) h.armState = v; sigState.fill(''); } }
  return {
    armMode: setArmMode,
    ownerSigns,
    setNearK(k) { if (k !== nearK) { nearK = k; set.dirty = true; } },
    // שלוליות האור לפי האיכות: כמה פנסים לכל היותר בתא, ומרחק הדעיכה מהמצלמה (0 = בלי)
    setLampQuality(slots, far) { lampSlots = Math.max(0, Math.min(LAMP_SLOTS, slots | 0)); U.uLampGrid.value.w = far || 0; lastNight = -1; },
    lampField: () => ({ cells: lampField.cells, overflow: lampField.overflow, entries: lampEntries.length }),
    group, breakProp, step, hits, solidsNear, frame, near, view, parked, bikeRacks,
    breakables, signalHeads, bbAtlas, signAtlas, artCell, bladeSpots, signBoard: board, material: propMat, paintSigns, signTex: () => board.tex,
    furniture, doorMoves, tuckProp, propStands: (id) => { const b = breakablesById.get(id); return !b || !b.broken; },
    count: () => ({ lamps: lamps.length, signals: nH, billboards: bbs.length, signs: signs.length, breakables: breakables.length, broken: breakables.filter((b) => b.broken).length }),
    pull: () => ({ PC: set.PC, kinds: set.kinds.length, rows: set.rows, items: set.n, cap: set.cap, count: set.count, shadow: set.shadowCount }),
    lensState: (k) => sigState[k],
    // (r5-careers, careers/cityworks.js) פנסים שלמים סביב נקודה, והדלקה/כיבוי של פנס אחד (הראש, שלולית האור וההילה)
    lampsNear: (x, z, r) => near(x, z, r).filter((b) => b.kind === 'lamp' && !b.broken && Math.hypot(b.x - x, b.z - z) <= r).map((b) => { const modern = lampEntries[lampEntryOf.get(b.id)], e = modern || b; return { id: b.id, x: b.x, z: b.z, y: b.y, hx: e.x, hz: e.z, hy: modern ? e.y : b.y + 4.3, h: modern ? e.h : 4.3 }; }),
    lampOn(id, on) { const b = breakablesById.get(id); if (!b || b.kind !== 'lamp' || b.broken) return false; setLampOff(b, !on); return true; },
    save: () => breakables.filter((b) => b.broken).map((b) => b.id),
    restore(ids) {
      for (const id of ids || []) {
        const b = breakablesById.get(id);
        if (b && !b.broken && !b.solid) { b.broken = true; b.fall = 1; b.dx = 1; b.dz = 0; moved.add(b); if (b.kind === 'lamp') setLampOff(b, true); }
      }
    },
  };
}

function sampleAt(S, s) {
  for (let i = 0; i + 1 < S.length; i++) {
    if (S[i + 1].s >= s) {
      const a = S[i], b = S[i + 1], t = (s - a.s) / (b.s - a.s || 1);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx, tz: a.tz };
    }
  }
  return S[S.length - 1];
}

// מוודא שכל משולש פונה לכיוון הנורמל שנשמר (CCW)
function fixWinding(geo) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, uv = geo.attributes.uv && geo.attributes.uv.array;
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2];
    const wx = p[i + 6] - p[i], wy = p[i + 7] - p[i + 1], wz = p[i + 8] - p[i + 2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
    if (cx * n[i] + cy * n[i + 1] + cz * n[i + 2] < 0) {
      for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
      if (uv) { const j = (i / 3) * 2; for (let k = 0; k < 2; k++) { const t = uv[j + 2 + k]; uv[j + 2 + k] = uv[j + 4 + k]; uv[j + 4 + k] = t; } }
    }
  }
}

function drawStop(g) {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#C8312B';
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const x = 64 + Math.cos(a) * 58, y = 64 + Math.sin(a) * 58; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.fill();
  g.fillStyle = '#fff'; g.font = '800 34px "Rubik","Arial","Liberation Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText('עצור', 64, 66);
}
