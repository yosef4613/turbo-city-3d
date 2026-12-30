// האריזה של דגם אחד (הופרד מ-geo_worker.js כמו שהוא): משמשת את ה-Worker של הדגמים, ואת 'vehicle.near' של תחילת הטעינה
// (core/interior_jobs.js) — הרכב שהשחקן מתחיל בו, שהיה נבנה בחוט הראשי (100–250 מ"ש) כי העין של מצלמת הנהג צריכה אותו מיד.
import { mkInfo } from './specs.js';
import { buildCar, buildGlow, buildWheel } from './mesh_car.js';
import { buildBoat } from './mesh_boat.js';
import { lookOf } from './geo.js';
import { styled } from './tune.js';

// copy — גאומטריה משותפת שנשמרת במטמון של ה-Worker (הגלגל: PAIRS ב-mesh_wheel.js, לפי רדיוס/רוחב/סגנון — אותו גלגל
// לכמה דגמים): נשלח עותק. העברה (transfer) מנתקת את המערך המקורי, והדגם הבא עם אותו גלגל נכשל ב-postMessage
// ("ArrayBuffer is detached") — ואז נבנה בחוט הראשי באמצע נסיעה (הניידת: ‏40–70 מ"ש בהופעה הראשונה; גם כבאית, גרר).
function ser(g, tr, copy = false) {
  if (!g) return null;
  const attrs = {};
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k];
    const arr = copy ? a.array.slice() : a.array;
    attrs[k] = [arr, a.itemSize, !!a.normalized];
    tr.add(arr.buffer);
  }
  const idx = g.index ? (copy ? g.index.array.slice() : g.index.array) : null;
  if (idx) tr.add(idx.buffer);
  const s = g.boundingSphere;
  return { attrs, idx, groups: g.groups.map((x) => ({ start: x.start, count: x.count, materialIndex: x.materialIndex })), bs: s ? [s.center.x, s.center.y, s.center.z, s.radius] : null };
}

/** דגם שלם → { G, tr } (tr — המערכים להעברה), או null כשאין דגם כזה */
export function packGeo(type, lod, style, custom = null) { // custom — סירה בצבע ובציוד שהשחקן בחר (r5-boats)
  const info = mkInfo(type);
  if (!info) return null;
  // סירות (r2-perf1): בלי גלגלים ובלי רמה רחוקה (index.js משתמש באותה גאומטריה) — buildBoat ‏11–20 מ"ש בחוט הראשי
  if (info.kind === 'boat') {
    const G = buildBoat(info, custom);
    const tr = new Set();
    const out = {
      shell: ser(G.shell, tr), glass: ser(G.glass, tr), detail: ser(G.detail, tr), lights: ser(G.lights, tr),
      flame: null, glowGeo: ser(buildGlow(G.glows, info), tr), wheelGeo: null,
      glows: G.glows.slice(), glowsMore: G.glows.ex || null, wheels: G.wheels, door: null, doorHx: null,
      sail: G.sail ? { geo: ser(G.sail.geo, tr), pivot: G.sail.pivot } : null,
    };
    return { G: out, tr: [...tr] };
  }
  const tuned = custom && !lod ? styled(info, custom) : info; // r8-tuning: רכב עם שדרוגים
  if (tuned !== info) style = tuned.ds.rim || style;
  const G = buildCar(tuned, lod);
  const glow = buildGlow(G.glows, tuned);
  const wheel = buildWheel(info.r, info.tw, style, lod);
  let doorHx = null;
  if (G.door) { const sec = G.S.section(G.door[0]); doorHx = sec.pts[9][0]; }
  const tr = new Set();
  const out = {
    shell: ser(G.shell, tr), glass: ser(G.glass, tr), detail: ser(G.detail, tr), lights: ser(G.lights, tr),
    flame: ser(G.flame, tr), glowGeo: ser(glow, tr), wheelGeo: ser(wheel, tr, true),
    // glows — מערך עם שדה ex (נקודות הפליטה): שדה כזה לא עובר בהעתקה, אז בנפרד
    glows: G.glows.slice(), glowsMore: G.glows.ex || null, wheels: G.wheels, door: G.door, doorHx,
    look: lookOf(type), // r4-stall-drive: נתוני המראה לחומר הצבע — לאופנוע החישוב שלהם בונה דגם שלם (16 מ"ש בחוט הראשי)
  };
  return { G: out, tr: [...tr] };
}
/** הרמה הקרובה של דגם כביש, לעבודה של core/interior_jobs.js (האריזה שם מעבירה את המערכים). type — אחרי הכינוי.
 *  עותק של המערכים: buildCar שומר אותם במטמון של אותו Worker, ו-vehicle.l1 וחדרים עלולים לבקש את אותו דגם */
export function packNear(type) {
  const info = mkInfo(type), r = info && info.kind !== 'boat' && packGeo(info.id, false, info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy'));
  if (!r) return null;
  for (const k of ['shell', 'glass', 'detail', 'lights', 'flame']) { const g = r.G[k]; if (!g) continue; for (const a of Object.values(g.attrs)) a[0] = a[0].slice(); if (g.idx) g.idx = g.idx.slice(); }
  return { type: info.id, G: r.G };
}
