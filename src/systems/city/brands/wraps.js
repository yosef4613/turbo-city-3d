// עטיפות הרכבים (סבב 4): אוטובוסי העיר עם פרסומות המותגים, משאיות המשלוחים עם המותג על ארגז המטען (הציור — ads.js, בקוד),
// והלוגו של תחנת המוניות על דלתות המוניות. ל-vehicles אין api של טקסטורה — לכן המודול הזה "מלביש" את הרשת:
// מוסיף לקבוצה של הרכב ('vehicle-<id>' בסצנה) רשת דקה אחת (2–3 מלבנים, 2 ס"מ מחוץ לגוף) על אטלס עטיפות משלו.
// בלי לגעת בקובצי vehicles. רק הרכבים הקרובים (עד 8; אוטובוס/משאית ≤ 160 מ', מונית ≤ 90 מ'), קריאת ציור אחת לכל רכב.
// הלוחות יושבים מעל קשתות הגלגלים ובין הדלתות — לא מכסים גלגל, דלת, פנס או לוחית רישוי.
import * as THREE from 'three';
import { BRANDS } from '../../../../quarry/brands/meta.js';
import { builder } from './geom.js';
import { decode } from './decode.js';
import { loadHQ } from './local.js';
import { createAtlas } from './atlas.js';

const MAX = 8, R_BIG = 160, R_TAXI = 90;
const WRAP = Object.keys(BRANDS).filter((id) => BRANDS[id].parts && BRANDS[id].parts.wrap && BRANDS[id].type !== 'cinema' && id !== 'sportscenter'); // בלי פרסומת ספורט ברחובות. TRUCK נבנית מכאן, ולכן גם לא על משאיות
const TRUCK_PREF = ['depot', 'shibolet', 'market', 'post', 'tools', 'cellar', 'flowers', 'icecream', 'dept', 'mall', 'fuel', 'books', 'fishing', 'antenna'];
const TRUCK = TRUCK_PREF.filter((id) => BRANDS[id] && BRANDS[id].parts && BRANDS[id].parts.side).concat(WRAP.filter((id) => !TRUCK_PREF.includes(id) && BRANDS[id].parts.side));
// תאים: 14 גדולים 1024×256 (2×7), 10 קטנים 204×256 בשורה התחתונה
const BIG = (i) => [(i % 2) * 1024, Math.floor(i / 2) * 256, 1024, 256];
const SMALL = (i) => [i * 204, 1792, 204, 256];
const NB = 14, NS = 10;
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; }

export function createWraps({ ctx }) {
  let atlas = null, mat = null, vroot = null, acc = 0;
  const cells = new Map();   // "id/part" → { big, i, state: 0 טוען | 1 מוכן, users }
  const used = { big: new Array(NB).fill(null), small: new Array(NS).fill(null) };
  const on = new Map();      // vid → { grp, mesh, keys: [] }
  let force = null;          // לבדיקות וצילומים: מותג קבוע לכל האוטובוסים והמשאיות
  let stats = { buses: 0, trucks: 0, taxis: 0 };

  function init() {
    if (atlas) return true;
    atlas = createAtlas(ctx, { name: 'brands-wraps', budget: 1 });
    mat = new THREE.MeshStandardMaterial({ map: atlas.texture, roughness: 0.42, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    return true;
  }
  // תא לחלק של מותג: קיים / חדש (מפנה תא שאף רכב לא משתמש בו)
  function cellFor(id, part, big) {
    const key = id + '/' + part;
    let c = cells.get(key);
    if (c) return c;
    const arr = big ? used.big : used.small;
    let i = arr.indexOf(null);
    if (i < 0) { i = arr.findIndex((k) => k && cells.get(k) && cells.get(k).users === 0); if (i < 0) return null; cells.delete(arr[i]); }
    arr[i] = key;
    c = { key, big, i, state: 0, users: 0 };
    cells.set(key, c);
    const cell = big ? BIG(i) : SMALL(i);
    const done = () => { if (cells.get(key) === c) c.state = 1; };
    let src;
    if (id !== 'airport-taxi') {
      const { name, slogan, kind, type, colors } = BRANDS[id];
      src = decode({ kind: 'ad', form: part === 'rear' ? 'rear' : part === 'side' ? 'truck' : 'side', brand: { name, slogan, kind, type, colors }, w: cell[2], h: cell[3] }, 5);
    } else src = loadHQ(id).then((m) => m.default.logo).then((P) => {
      if (!P) throw new Error('אין נתונים');
      return decode(P.L ? { kind: 'tcb', part: P, w: cell[2], h: cell[3], bg: P.L[0][0], fit: 'contain' } : { kind: 'rects', part: P, w: cell[2], h: cell[3], bg: '#ffffff', pad: 0.04, fit: 'contain', trim: true }, 5);
    });
    src.then((bmp) => atlas.put(cell, bmp, 5, done)).catch(() => { cells.delete(key); arr[i] = null; });
    return c;
  }
  // חיתוך אמצע התא (4:1) ליחס צר יותר — הטקסט כולו באמצע, רק האיורים בקצוות יורדים
  const crop = (uv, r) => { const c = (uv[0] + uv[2]) / 2, k = Math.min(1, r / 4) * (uv[2] - uv[0]) / 2; return [c - k, uv[1], c + k, uv[3]]; };
  // הגאומטריה לסוג (בקואורדינטות של הרכב: x לרוחב, y למעלה, z לאורך — החזית ב-z שלילי)
  function dress(type, sh, big, small) {
    const B = builder();
    const ub = big ? atlas.uv(BIG(big.i), 1.5) : null, us = small ? atlas.uv(SMALL(small.i), 1.5) : null;
    // גוף הרכב נבנה גם ב-Worker: בין attach ל-dress הגאומטריה יכולה להתחלף באחת בלי boundingBox (pc2: ‏null בשורה הזאת)
    if (!sh.boundingBox) sh.computeBoundingBox();
    const bb = sh.boundingBox, xw = Math.max(Math.abs(bb.min.x), bb.max.x) + 0.02;
    if (type === 'bus') {
      // שלטים על הפח שמתחת לחלונות, צמודים לדופן ובין שתי קשתות הגלגלים; בצד הדלתות (x חיובי) — עד הדלת האמצעית. מאחור — בתוך מסגרת החלון
      const y0 = 0.44, h = 0.55, x = xw - 0.012;
      B.panel(x, y0 + h / 2 + 0.02, -1.77, 1.76, 0.44, 1, 0, ub);
      B.panel(-x, y0 + h / 2, -0.35, h * 4, h, -1, 0, ub);
      if (us) B.panel(0, 2.03, bb.max.z - 0.012, 0.75, 0.94, 0, 1, us);
    } else if (type === 'truck') {
      // ארגז המטען: בתוך מסגרת האלומיניום
      const z0 = -1.72, z1 = bb.max.z - 0.17, L = z1 - z0, h = 2.0, yc = 2.2;
      B.panel(xw, yc, (z0 + z1) / 2, L, h, 1, 0, ub);
      B.panel(-xw, yc, (z0 + z1) / 2, L, h, -1, 0, ub);
      if (us) B.panel(0, yc, bb.max.z + 0.03, h * 0.8, h, 0, 1, us);
    } else if (type === 'taxi') {
      // הלוגו של תחנת המוניות על הדלתות הקדמיות
      for (const s of [1, -1]) B.panel(s * (xw - 0.005), 0.68, -0.8, 0.58, 0.46, s, 0, us);
    }
    const g = B.finish('brands-wrap-' + type);
    return g;
  }
  function attach(v) {
    if (!vroot) { try { vroot = ctx.api('render').scene().getObjectByName('vehicles'); } catch { vroot = null; } }
    const grp = vroot ? vroot.getObjectByName('vehicle-' + v.id) : null;
    if (!grp) return false;
    const shell = grp.children.find((o) => o.isMesh && o.geometry && o.geometry.attributes.position);
    if (!shell) return false;
    if (grp.userData.noWrap) return false; // (r5-careers) רכב עם מראה משלו — משאית האשפה של העירייה (careers/cityworks.js)
    if (!shell.geometry.boundingBox) shell.geometry.computeBoundingBox();
    const h = hash(Number(String(v.id).replace(/\D/g, '')) || String(v.id).length * 977);
    let big = null, small = null, brand = null;
    if (v.type === 'bus') { brand = force || WRAP[h % WRAP.length]; big = cellFor(brand, 'wrap', true); small = cellFor(brand, 'rear', false); }
    else if (v.type === 'truck') { brand = force || TRUCK[h % TRUCK.length]; big = cellFor(brand, 'side', true); small = cellFor(brand, 'rear', false); }
    else if (v.type === 'taxi') { brand = 'airport-taxi'; small = cellFor(brand, 'logo', false); }
    if ((v.type !== 'taxi' && !big) || !small) return false;
    const keys = [big, small].filter(Boolean);
    for (const c of keys) c.users++;
    on.set(v.id, { grp, mesh: null, keys, type: v.type, brand, shell });
    return true;
  }
  function detach(vid) {
    const o = on.get(vid); if (!o) return;
    if (o.mesh) { o.mesh.parent && o.mesh.parent.remove(o.mesh); o.mesh.geometry.dispose(); }
    for (const c of o.keys) c.users = Math.max(0, c.users - 1);
    on.delete(vid);
  }
  return {
    stats: () => ({ ...stats, on: on.size, atlas: atlas ? atlas.stats() : null, cells: [...cells.values()].filter((c) => c.state === 1).length }),
    /** לצילומים: force('mall') — הפרסומת הזאת על כל האוטובוסים והמשאיות; force(null) — חזרה לרגיל */
    force(id) { force = BRANDS[id] ? id : null; for (const vid of [...on.keys()]) detach(vid); },
    list: () => [...on.entries()].map(([vid, o]) => ({ vid, type: o.type, brand: o.brand, shown: !!(o.mesh && o.mesh.visible) })),
    frame(dt, cam) {
      if (atlas) atlas.flush(1);
      // תריס המשאית נפתח: המודעה שעל הדופן האחורית (הלוח השלישי והאחרון) נעלמת איתו, וחוזרת כשהוא נסגר
      for (const [vid, o] of on) if (o.mesh && o.type === 'truck') {
        const V = ctx.api('vehicles'), up = !!(V && V.trunkAt && V.trunkAt(vid) > 0);
        if (up !== !!o.up) { o.up = up; const g = o.mesh.geometry, n = (g.index || g.attributes.position).count; g.setDrawRange(0, up ? (n * 2) / 3 : Infinity); }
      }
      acc += dt;
      if (acc < 0.4) return;
      acc = 0;
      let list = [];
      try { list = ctx.api('vehicles').list() || []; } catch { list = []; }
      const cand = [];
      for (const v of list) {
        if (v.type !== 'bus' && v.type !== 'truck' && v.type !== 'taxi') continue;
        const d = Math.hypot(v.x - cam.x, v.z - cam.z);
        if (d < (v.type === 'taxi' ? R_TAXI : R_BIG)) cand.push({ v, d });
      }
      cand.sort((a, b) => a.d - b.d);
      const want = new Set(cand.slice(0, MAX).map((c) => c.v.id));
      for (const vid of [...on.keys()]) { const o = on.get(vid); if (!want.has(vid) || !o.grp.parent || o.grp.userData.noWrap) detach(vid); }
      if (want.size && !init()) return;
      for (const c of cand.slice(0, MAX)) if (!on.has(c.v.id)) attach(c.v);
      stats = { buses: 0, trucks: 0, taxis: 0 };
      for (const o of on.values()) {
        const ready = o.keys.every((c) => c.state === 1);
        if (ready && !o.mesh) {
          const big = o.type === 'taxi' ? null : o.keys[0], small = o.type === 'taxi' ? o.keys[0] : o.keys[1];
          o.mesh = new THREE.Mesh(dress(o.type, o.shell.geometry, big, small), mat);
          o.mesh.name = 'brands-wrap';
          o.mesh.castShadow = false; o.mesh.receiveShadow = true;
          o.grp.add(o.mesh);
        }
        if (o.mesh) stats[o.type === 'bus' ? 'buses' : o.type === 'truck' ? 'trucks' : 'taxis']++;
      }
    },
  };
}
