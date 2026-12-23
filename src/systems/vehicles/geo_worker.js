// כלי רכב — בניית הגאומטריה של הדגמים ב-Worker (r6-cpu).
// buildCar לוקח 40–100 מ"ש לדגם (מלא) ו-4–25 (רחוק). קודם זה קרה בחוט הראשי בפעם הראשונה שכל דגם הופיע בתנועה —
// "תקיעה" של עשרות מ"ש באמצע נסיעה. כאן נבנים כל הדגמים ברקע מיד בעלייה; החוט הראשי רק עוטף את המערכים ב-BufferGeometry.
// אותו קוד בדיוק (mesh_car.js) — אותה גאומטריה. הודעה: {type, lod} → {type, lod, ok, G} (המערכים מועברים, לא מועתקים).
import { mkInfo } from './specs.js';
import { buildCar, buildGlow, buildWheel } from './mesh_car.js';
import { buildBoat } from './mesh_boat.js';
import { lookOf } from './geo.js';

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

self.onmessage = (e) => {
  const { type, lod, style, custom, key } = e.data || {};
  try {
    const info = mkInfo(type);
    if (!info) { self.postMessage({ type, lod, ok: false }); return; }
    // סירות (r2-perf1): בלי גלגלים ובלי רמה רחוקה (index.js משתמש באותה גאומטריה) — buildBoat ‏11–20 מ"ש בחוט הראשי
    if (info.kind === 'boat') {
      const G = buildBoat(info, custom || null);
      const tr = new Set();
      const out = {
        shell: ser(G.shell, tr), glass: ser(G.glass, tr), detail: ser(G.detail, tr), lights: ser(G.lights, tr),
        flame: null, glowGeo: ser(buildGlow(G.glows, info), tr), wheelGeo: null,
        glows: G.glows.slice(), glowsMore: G.glows.ex || null, wheels: G.wheels, door: null, doorHx: null,
        sail: G.sail ? { geo: ser(G.sail.geo, tr), pivot: G.sail.pivot } : null,
      };
      self.postMessage({ type, lod, key, ok: true, G: out }, [...tr]);
      return;
    }
    const G = buildCar(info, lod);
    const glow = buildGlow(G.glows, info);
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
    self.postMessage({ type, lod, ok: true, G: out }, [...tr]);
  } catch (err) {
    self.postMessage({ type, lod, key, ok: false, error: String(err && err.message) });
  }
};
