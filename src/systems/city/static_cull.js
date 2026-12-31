// העיר — חיסכון ברשתות סטטיות גדולות שאינן אריחים (r4-low; מ-r8-light בכל הרמות): ציוני דרך, שלטים, גדרות, חניות — כל אחת רשת אחת גדולה
// שנשלחת לכרטיס במלואה כשהכדור שלה נוגע בחרוט הראייה.
//  · רשתות (static): מוסתרות כשכל התאים שלהן מאחורי הבניינים (occlusion.js) — אותה בדיקה מדויקת כמו לאריחים, בכל פריים.
//    ההסתרה בביט 0 של layers (לא visible — את זה מנהלים הבעלים של הרשת; ומעבר הצל — ביטים משלו).
//  · שלטים שפזורים על כל העיר ברשת אחת (indexed): אינדקס לפי תאים של 100 מ' — רק התאים שבטריז הראייה ועד camera.far.
//  · עצמים נעים כבדים (dynamic): מטוסים, אוניות, רכבי שדה — לפי הכדור החוסם שלהם (לכל מופע), באותה בדיקה.
// אף אחד מהבעלים של הרשתות לא צריך לדעת על זה: הן נאספות מהקבוצה של העיר, לפי הגאומטריה.
import { flightView as FV } from '../../shared/flight_view.js';
import * as THREE from 'three';
import { cellsOf, cellSet } from './occlusion.js';
import { createViewSlack } from '../../shared/view_wedge.js';
import { REFL_LAYER } from '../../shared/layers.js';

const MIN_TRI = 40, SCAN = 90; // רק רשתות ששוות את הבדיקה; כל כמה פריימים מחפשים חדשות (שנבנו מאוחר)
const SKIP = /^city-(walls|ground|prez|detail|shadow)/;
const SPREAD = /^(brands-signs|city-signs)$/;
// r5-fly: מכלי טיס — דברים קטנים (חניות, גדרות, שלטים) רק עד המרחק הזה: מעבר לו הם 2–4 פיקסלים. מתקצר בהדרגה עם הגובה
const SMALL = /^(landside-(cars|signs|people|barriers)|airport-(fence|signs)|marina)/, SMALL_D = 550, SPREAD_D = [1100, 550];
// r4-crit-look: פרטים שמכלי טיס הם פחות מכמה פיקסלים — מהמרחק הזה ומעלה לא מצוירים (רק בטיסה; ברחוב הכול כרגיל)
const FAR_D = [[SMALL, SMALL_D], [/^(slide-doors|rooms-entrance|home-door|home-near-glass|landside-board)/, 240], [/^(clocktower-hands|growth-signs)/, 380], [/^(fountain$|ch3-survey|ch3-old-town)/, 520], [/^(skytower-(lake|fountains)|beach-wheel-cabins)/, 850]];
const farD = (n) => { for (const [re, d] of FAR_D) if (re.test(n)) return d; return 0; };
const PAD = 1.5; // מ' סביב הרשת
const MOVERS = /^(traffic|transit|airport)/, MOVER_TRI = 700, MAX_INST = 24;
// r8-fast: קבוצות קטנות של מופעים שהבעלים שלהן לא חותכים לפי התמונה (גלגלי המטוסים, כלי הרחבה, אנשי הנמל והטרמינל, כנפי דלתות): כשכל
// המופעים מחוץ לתמונה או מאחורי בניינים — אין קריאה. עד 60 מופעים, ולא מה שהשיידר שלו מזיז קודקודים ממקומם
const GROUPS = /^(airport-(fleet|ground)|landside-people|port-men|terminal-front-doors|slide-doors)/, GROUP_TRI = 12, GROUP_INST = 60;
const grouped = (o) => { for (let p = o, i = 0; p && i < 4; p = p.parent, i++) if (GROUPS.test(p.name)) return true; return false; };
// r8-fast: עומדים במקום, אבל בקבוצות של מערכות אחרות: המוסך הישן, דוכני הדיג, מקומות של הסיפור, המזחים, והסירות של המרינה
const STILL = /^(growth|fish-stand-|spot-|world)/, STILL_MESH = /^(growth-(walls|signs)-|piers-breakwater$|marina-(far|boats)$)/;

const hide = (o) => { o.layers.disable(0); o.layers.enable(REFL_LAYER); }; // מצלמת ההשתקפות במים רואה אחרת

export function createStaticCull({ root, occ, defer = null }) {
  const list = [], spread = [], movers = [], tiny = [], seen = new WeakSet(), queue = [];
  let tick = 1, on = false, scanning = false;

  function scan() {
    root.traverse((o) => {
      if (!o.isMesh || seen.has(o) || SKIP.test(o.name)) return;
      if (farD(o.name) && (o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position || (o.material && o.material.isShaderMaterial) || (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 < MIN_TRI)) { addTiny(o); seen.add(o); return; }
      const g = o.geometry, P = g && g.attributes.position;
      if (P && o.isInstancedMesh && (o.layers.mask & 1) && !o.material.isShaderMaterial && grouped(o)) { seen.add(o); movers.push({ o, off: false, at: 0, max: grouped(o) ? GROUP_INST : MAX_INST }); return; }
      if (!P || P.isInterleavedBufferAttribute || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || Array.isArray(o.material)) { seen.add(o); return; }
      if (!(o.layers.mask & 1) || (o.material && o.material.isShaderMaterial)) { seen.add(o); return; }
      seen.add(o);
      if ((g.index ? g.index.count : P.count) / 3 < MIN_TRI) return;
      queue.push(o);
    });
    const sc = root.parent;
    if (!sc) return;
    for (const top of sc.children) if (top !== root && (STILL.test(top.name) || MOVERS.test(top.name))) { const all = /^(fish|spot)/.test(top.name); top.traverse((o) => {
      if (!o.isMesh || seen.has(o) || !(all || STILL_MESH.test(o.name)) || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || !(o.layers.mask & 1)) return;
      const g = o.geometry, P = g && g.attributes.position;
      if (!P || !P.array.length || P.isInterleavedBufferAttribute || Array.isArray(o.material) || o.material.isShaderMaterial) return;
      seen.add(o); queue.push(o);
    }); }
    for (const top of sc.children) if (top !== root && MOVERS.test(top.name)) top.traverse((o) => {
      if (!o.isMesh || seen.has(o) || o.isBatchedMesh || o.isSkinnedMesh || !(o.layers.mask & 1)) return;
      const g = o.geometry, P = g && g.attributes.position;
      if (!P || Array.isArray(o.material) || (o.material && o.material.isShaderMaterial)) return;
      seen.add(o);
      if (!(o.isInstancedMesh && (g.index ? g.index.count : P.count) / 3 >= GROUP_TRI && grouped(o)) && ((g.index ? g.index.count : P.count) / 3 < MOVER_TRI || (o.isInstancedMesh && o.instanceMatrix.count > 200))) return;
      movers.push({ o, off: false, at: 0, max: grouped(o) ? GROUP_INST : MAX_INST });
    });
  }
  // פרט קטן שלא נכנס לרשימה הסטטית (מעט משולשים, מופעים, שיידר משלו): רק הכדור שלו בעולם
  function addTiny(o) {
    if (!(o.layers.mask & 1) || !o.geometry || !o.geometry.attributes.position) return;
    if (o.isInstancedMesh) { if (!o.count) return; o.computeBoundingSphere(); } else if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const q = (o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere).clone();
    o.updateWorldMatrix(true, false); q.applyMatrix4(o.matrixWorld);
    if (q.radius > 0 && q.radius < 400) tiny.push({ o, x: q.center.x, y: q.center.y, z: q.center.z, r: q.radius, d: farD(o.name), off: false });
  }
  // התיבה של הגאומטריה (חצאי רוחב ומרכז), מהקודקודים עצמם: יש מי שכותב כדור חוסם ענק כדי ש-three לא תחתוך. תיבה ולא כדור:
  // מטוס של 63 מ' גבוה 17 מ', ולא 33
  const _b1 = new Float64Array(5), boxes = new WeakMap(), _b3 = new THREE.Box3(), _m = new THREE.Matrix4();
  function boxOf(g) {
    const P = g.attributes.position; let b = boxes.get(g);
    if (!b || b[6] !== P.version) { _b3.setFromBufferAttribute(P); b = [(_b3.min.x + _b3.max.x) / 2, (_b3.min.y + _b3.max.y) / 2, (_b3.min.z + _b3.max.z) / 2, (_b3.max.x - _b3.min.x) / 2, (_b3.max.y - _b3.min.y) / 2, (_b3.max.z - _b3.min.z) / 2, P.version]; boxes.set(g, b); }
    return b;
  }
  function boxInto(b, e, S, j) {
    const x = e[0] * b[0] + e[4] * b[1] + e[8] * b[2] + e[12], y = e[1] * b[0] + e[5] * b[1] + e[9] * b[2] + e[13], z = e[2] * b[0] + e[6] * b[1] + e[10] * b[2] + e[14];
    const rx = Math.abs(e[0]) * b[3] + Math.abs(e[4]) * b[4] + Math.abs(e[8]) * b[5] + 1, ry = Math.abs(e[1]) * b[3] + Math.abs(e[5]) * b[4] + Math.abs(e[9]) * b[5] + 0.5, rz = Math.abs(e[2]) * b[3] + Math.abs(e[6]) * b[4] + Math.abs(e[10]) * b[5] + 1;
    S[j] = x - rx; S[j + 1] = x + rx; S[j + 2] = z - rz; S[j + 3] = z + rz; S[j + 4] = y + ry;
  }
  // התיבות בעולם של כל המופעים (5 מספרים לכל אחד: x0 x1 z0 z1 y) ותיבה אחת שמכילה את כולן. מחושבות שוב רק כשהמטריצות השתנו
  function instBoxes(e, b, n) {
    const o = e.o, W = o.matrixWorld.elements, v = o.instanceMatrix.version; let q = e.q;
    if (q && q.v === v && q.n === n && q.b === b && q.im === o.instanceMatrix) { let same = true; for (let i = 0; i < 16; i++) if (q.W[i] !== W[i]) { same = false; break; } if (same) return q; }
    if (!q) q = e.q = { v: 0, n: 0, b: null, im: null, W: new Float64Array(16), S: new Float64Array(0), A: new Float64Array(5) };
    q.v = v; q.n = n; q.b = b; q.im = o.instanceMatrix; q.W.set(W); if (q.S.length < n * 5) q.S = new Float64Array(n * 5);
    const S = q.S, A = q.A, flat = isIdentity(W); A[0] = A[2] = Infinity; A[1] = A[3] = A[4] = -Infinity;
    for (let i = 0, j = 0; i < n; i++, j += 5) {
      o.getMatrixAt(i, _m); if (!flat) _m.premultiply(o.matrixWorld); boxInto(b, _m.elements, S, j);
      if (S[j] < A[0]) A[0] = S[j]; if (S[j + 1] > A[1]) A[1] = S[j + 1]; if (S[j + 2] < A[2]) A[2] = S[j + 2]; if (S[j + 3] > A[3]) A[3] = S[j + 3]; if (S[j + 4] > A[4]) A[4] = S[j + 4];
    }
    return q;
  }
  // כל המופעים של עצם נע מוסתרים. at — המופע שנראה בפעם הקודמת, נבדק ראשון. התיבה הגדולה מוסתרת — כולם מוסתרים
  function moverHidden(e) {
    const o = e.o, n = o.isInstancedMesh ? o.count : 1;
    if (!n || n > (e.max || MAX_INST)) return false;
    const b = boxOf(o.geometry);
    if (!o.isInstancedMesh) { boxInto(b, o.matrixWorld.elements, _b1, 0); return !occ.seen(_b1[0], _b1[1], _b1[2], _b1[3], _b1[4]); }
    const q = instBoxes(e, b, n), S = q.S, A = q.A, at = e.at < n ? e.at : 0;
    if (n > 1 && !occ.seen(A[0], A[1], A[2], A[3], A[4])) return true;
    for (let k = 0; k < n; k++) { const i = (at + k) % n, j = i * 5; if (occ.seen(S[j], S[j + 1], S[j + 2], S[j + 3], S[j + 4])) { e.at = i; return false; } }
    return true;
  }
  // יצאה מהסצנה (far_region.js · inScene): גלויה כשתחזור, ונאספת שוב
  const drop = (o) => { o.layers.enable(0); seen.delete(o); };
  const isIdentity = (e) => e[0] === 1 && e[5] === 1 && e[10] === 1 && e[12] === 0 && e[13] === 0 && e[14] === 0 && e[1] === 0 && e[2] === 0 && e[4] === 0 && e[6] === 0 && e[8] === 0 && e[9] === 0;
  // רשת אחת בכל פעם (בזמן הפנוי); רשת גדולה — מעבר הקודקודים מתחלק לפי deadline. true — יש עוד
  let cur = null; // הרשת שבאמצע
  function build(deadline = Infinity) {
    if (cur) return step(deadline);
    const o = queue.shift();
    if (!o || !o.parent) return queue.length > 0;
    if (SPREAD.test(o.name) && !o.geometry.index) { addSpread(o); return queue.length > 0; }
    const g = o.geometry, src = g.attributes.position, idx = g.index, n = idx ? idx.count : src.count;
    o.updateWorldMatrix(true, false);
    cur = { o, g, src, idx, n, i: 0, ver: src.version, p: new Float32Array(n * 3) };
    return step(deadline);
  }
  function step(deadline) {
    const { o, g, src, idx, n, ver, p } = cur, v = new THREE.Vector3();
    for (let i = cur.i; i < n; i++) {
      v.fromBufferAttribute(src, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
      if ((i & 511) === 511 && performance.now() >= deadline) { cur.i = i + 1; return true; }
    }
    // חישוב התאים — במנה משלו כשנגמר הזמן
    if (cur.i < n && performance.now() >= deadline) { cur.i = n; return true; }
    cur = null;
    const cells = cellsOf({ p }, 0, n - (n % 3));
    for (let i = 0; i < cells.length; i += 5) { cells[i] -= PAD; cells[i + 1] += PAD; cells[i + 2] -= PAD; cells[i + 3] += PAD; cells[i + 4] += PAD; }
    list.push({ o, g, ver, m: Float64Array.from(o.matrixWorld.elements), cells: cellSet(cells), off: false, small: farD(o.name) });
    return queue.length > 0;
  }
  // רשת לא מאונדקסת שפזורה על העיר: המשולשים לפי תאים, ואינדקס דינמי של התאים שבתמונה
  function addSpread(o) {
    const P = o.geometry.attributes.position, nT = P.count / 3, map = new Map(), roam = o.userData.roam; // roam — קודקודים שעוברים ממקום למקום (שלטי "בבעלות טורבו"): תמיד באינדקס
    for (let t = 0; t < nT; t++) {
      const x = P.getX(t * 3), z = P.getZ(t * 3), k = roam && t * 3 >= roam[0] && t * 3 < roam[1] ? 'roam' : Math.floor(x / 100) * 4096 + Math.floor(z / 100);
      let c = map.get(k);
      if (!c) map.set(k, (c = { t: [], x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y: -Infinity }));
      c.t.push(t);
      for (let v = 0; v < 3; v++) { const a = P.getX(t * 3 + v), b = P.getZ(t * 3 + v); if (a < c.x0) c.x0 = a; if (a > c.x1) c.x1 = a; if (b < c.z0) c.z0 = b; if (b > c.z1) c.z1 = b; c.y = Math.max(c.y, P.getY(t * 3 + v)); }
    }
    const cells = [...map].map(([key, c]) => {
      const i = new Uint32Array(c.t.length * 3); c.t.forEach((t, k) => { i[k * 3] = t * 3; i[k * 3 + 1] = t * 3 + 1; i[k * 3 + 2] = t * 3 + 2; });
      return { i, b: [c.x0 - PAD, c.x1 + PAD, c.z0 - PAD, c.z1 + PAD, c.y + PAD], roam: key === 'roam', x: (c.x0 + c.x1) / 2, z: (c.z0 + c.z1) / 2, r: Math.hypot(c.x1 - c.x0, c.z1 - c.z0) / 2 + 1 };
    });
    const full = P.count > 65535 ? new Uint32Array(P.count) : new Uint16Array(P.count);
    for (let i = 0; i < full.length; i++) full[i] = i;
    const attr = new THREE.BufferAttribute(full, 1);
    attr.setUsage(THREE.DynamicDrawUsage);
    o.geometry.setIndex(attr);
    spread.push({ o, attr, cells, n: P.count, slack: createViewSlack(), all: true, near: [], drawn: 0, off: false });
  }
  function fillSpread(s, camera) {
    const a = s.attr.array;
    let n = 0;
    if (!camera) { if (s.all) return; for (; n < s.n; n++) a[n] = n; s.all = true; s.slack.s.x = 1e9; } else {
      if (!s.slack.stale(camera)) return;
      s.slack.take(camera); s.near.length = 0;
      const e = camera.matrixWorld.elements, D = FV.on ? SPREAD_D[0] + (SPREAD_D[1] - SPREAD_D[0]) * FV.k : Infinity;
      for (let k = 0; k < s.cells.length; k++) { const c = s.cells[k]; if (!c.roam && s.slack.out(c.x, c.z, c.r)) continue;
        if (FV.on && !c.roam && (c.x - e[12]) ** 2 + (c.z - e[14]) ** 2 + FV.alt * FV.alt > (D + c.r) ** 2) continue; a.set(c.i, n); n += c.i.length; s.near.push(c); }
      s.all = false;
    }
    s.o.geometry.setDrawRange(0, n);
    s.attr.clearUpdateRanges();
    if (n) { s.attr.addUpdateRange(0, n); s.attr.needsUpdate = true; }
    s.drawn = n; s.off = !n; if (n) s.o.layers.enable(0); else s.o.layers.disable(0);
  }
  function farOff(e, camera) {
    const b = e.cells.b, m = camera.matrixWorld.elements;
    const dx = Math.max(b[0] - m[12], m[12] - b[1], 0), dz = Math.max(b[2] - m[14], m[14] - b[3], 0);
    return dx * dx + dz * dz + FV.alt * FV.alt > e.small * e.small;
  }
  // (סטטיות — הבדיקה בתור, כל רשת פעם ב-8 פריימים)
  const moved = (e) => { const a = e.o.matrixWorld.elements, b = e.m; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-4) return true; return false; };

  return {
    // מאחורי מסך הטעינה (city.prewarm): מה שכבר בנוי — מיד, ולא בפריימים הראשונים של המשחק. מה שנטען אחר כך — ב-update
    prime() { scan(); while (build()); },
    // enabled — ההסתרה פועלת; active — האופק חושב לפריים הזה (occ.begin)
    update(camera, enabled, active, low = true) {
      if (!enabled) {
        if (!on) return;
        on = false;
        for (const e of list) if (e.off) { e.off = false; e.o.layers.enable(0); }
        for (const e of movers) if (e.off) { e.off = false; e.o.layers.enable(0); }
        for (const e of tiny) if (e.off) { e.off = false; e.o.layers.enable(0); }
        for (const s of spread) fillSpread(s, null);
        return;
      }
      on = true;
      if (tick++ % SCAN === 0 && !scanning) {
        scan();
        if (queue.length) {
          if (!defer) while (build()); else { scanning = true; defer((deadline) => { const more = build(deadline); scanning = more; return more; }); }
        }
      }
      for (let i = 0; i < spread.length; i++) {
        const s = spread[i]; fillSpread(s, camera);
        // r8-fast: כל השלטים שבטריז מאחורי בניינים — בלי קריאה. התא שנראה בפעם הקודמת עובר לראש, כך שלרוב מספיקה בדיקה אחת
        if (!s.drawn) continue;
        let off = active;
        for (let k = 0; off && k < s.near.length; k++) { const c = s.near[k], b = c.b; if (c.roam || occ.seen(b[0], b[1], b[2], b[3], b[4])) { off = false; s.near[k] = s.near[0]; s.near[0] = c; } }
        if (off !== s.off) { s.off = off; if (off) hide(s.o); else s.o.layers.enable(0); }
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i], o = e.o;
        // הוסרה, זזה או שהגאומטריה שלה השתנתה — כבר לא סטטית: יוצאת מהרשימה, גלויה
        if (!o.parent || o.geometry !== e.g || e.g.attributes.position.version !== e.ver || ((i + tick) % 8 === 0 && moved(e))) { if (o.parent) o.layers.enable(0); else drop(o); list.splice(i, 1); continue; }
        if (!o.visible) continue;
        const off = (active && occ.hidden(e.cells)) || (low && e.small && FV.k > 0.5 && farOff(e, camera));
        if (off !== e.off) { e.off = off; if (off) hide(o); else o.layers.enable(0); }
      }
      const cm = camera.matrixWorld.elements, air = low && FV.k > 0.5; // קטן מדי ממרחק הטיסה — רק ב-low
      for (let i = tiny.length - 1; i >= 0; i--) {
        const e = tiny[i];
        if (!e.o.parent) { drop(e.o); tiny.splice(i, 1); continue; }
        const D = e.d + e.r, off = air && (e.x - cm[12]) ** 2 + (e.y - cm[13]) ** 2 + (e.z - cm[14]) ** 2 > D * D;
        if (off !== e.off) { e.off = off; if (off) hide(e.o); else e.o.layers.enable(0); }
      }
      for (let i = movers.length - 1; i >= 0; i--) {
        const e = movers[i], o = e.o;
        if (!o.parent) { drop(o); movers.splice(i, 1); continue; }
        if (!o.visible || (!e.off && active && (i + tick) % 4 !== 0)) continue; // נראה — בודקים אם הוסתר פעם ב-4 פריימים; מוסתר — בכל פריים
        const off = active && moverHidden(e);
        if (off !== e.off) { e.off = off; if (off) hide(o); else o.layers.enable(0); }
      }
    },
    stats: () => ({ static: list.length, spread: spread.length, movers: movers.length, moversOff: movers.filter((e) => e.off).length, off: list.filter((e) => e.off).length }),
  };
}
