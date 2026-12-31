// לוגואים עשירים לחנויות (quarry/brands/data/art_<מזהה>.js, נוצרים ב-tools/logo_encode.mjs): קובץ ללוגו (r9-shops).
// במסך הטעינה — אלה שליד השחקן; אחר כך כל השאר ברקע, הקרוב קודם, לאט ובהפסקות — גם בנסיעה: תוך כמה דקות כולם על השלטים, ומי שמתקרבים אליו קודם לכולם.
// הציור כולו ב-Worker: הוא מחזיר רק את המלבן של הלוגו בתא, בכל רמות ההקטנה (mipmap), כפיקסלים מוכנים. בחוט הראשי — העלאה של מלבן קטן אחד,
// פעם בכמה פריימים, בלי קנבס ובלי לבנות מחדש את ההקטנות של כל הגיליון. עד אז השלט מראה את הסימן הפשוט (marks.js), באותו מקום ובאותו רוחב.
import { exact } from './decode.js';
const NEAR = 380, GAP = 0.15, PASTE = 24, LEVELS = 6; // מ' · שניות בין לוגו ללוגו · מ"ש בין הדבקה להדבקה · רמות
// לוגו שרחוק מהשחקן יותר מ-SOON מ' מחכה: אחרי כל לוגו נחים פי REST מזמן העבודה (עד MAXREST מ"ש, פחות מהזמן שה-Worker נסגר בו).
// ברצף הוא תפס ליבה שלמה, ובדקה הראשונה אחרי הטעינה כל המשחק היה איטי. מתקרבים אליו — מיד, בלי מנוחה
const SOON = 260, REST = 5, MAXREST = 3500;
export function createArt({ brands, board, atlas, cell, ctx }) {
  const left = new Map(), ready = []; // מזהה → הדלתות שלו · מלבנים שמחכים להדבקה
  if (atlas) for (const r of brands.shopMap().values()) if (brands.hasArtFile(r.brand) && atlas.cells.has(r.brand)) { if (!left.has(r.brand)) left.set(r.brand, []); left.get(r.brand).push(r.x, r.z); }
  let busy = false, wait = 1, last = 0, calm = 0, rush = false; const st = { total: left.size, done: 0, paste: 0, pasteAvg: 0, n: 0, over: 0, start: 0 };
  const order = (p) => [...left].map(([id, L]) => { let d = Infinity; for (let i = 0; i < L.length; i += 2) d = Math.min(d, (L[i] - p.x) ** 2 + (L[i + 1] - p.z) ** 2); return [d, id]; }).sort((a, b) => a[0] - b[0]);
  const gl = () => { try { return ctx.api('render').renderer(); } catch { return null; } };
  const pose = () => { try { const p = ctx.api('player').position(); return p && Number.isFinite(p.x) ? p : { x: 2000, z: 2000 }; } catch { return { x: 2000, z: 2000 }; } };
  // טעינה וציור (Worker) → המלבנים המוכנים של הלוגו
  async function make(id) {
    left.delete(id); if (!(await brands.loadArt(id).catch(() => false))) return [];
    const part = brands.artPart(id), out = []; for (const R of brands.artRects(id, atlas)) { const r = await exact({ kind: 'cell', part, levels: LEVELS, ...board.texRect(cell, R) }).catch(() => null); if (r && r.levels) for (const l of r.levels) out.push({ id, levels: [l] }); } // כל רמת הקטנה — הדבקה לעצמה
    if (out.length) out[out.length - 1].end = true; return out;
  }
  function paste(q) { const t = performance.now(); board.pasteLevels(q.levels, gl()); if (q.end) st.done++; const ms = performance.now() - t; st.n++; if (ms > 2) st.over++; st.paste = Math.max(st.paste, ms); st.pasteAvg += (ms - st.pasteAvg) / st.n; }
  return {
    stats: () => ({ ...st, left: left.size, busy }),
    rush() { rush = true; }, // בלי מנוחות (בדיקות וצילומים)
    async prewarm() { const L = order(pose()).filter((q, i) => i < 12 || q[0] < NEAR * NEAR); const R = await Promise.all(L.map((q) => make(q[1]))); for (const a of R) a.forEach(paste); st.paste = st.pasteAvg = st.n = st.over = 0; return L.length; },
    step(dt) {
      if (ready.length) { const now = performance.now(); if (now - last >= PASTE) { last = now; paste(ready.shift()); } return; }
      if (busy || !left.size || (wait -= dt) > 0) return;
      const t = performance.now(), [d2, id] = order(pose())[0]; st.start = Math.max(st.start, performance.now() - t);
      if (t < calm && !rush && d2 > SOON * SOON) { wait = 0.4; return; }
      busy = true;
      make(id).then((a) => { ready.push(...a); }).catch(() => {}).finally(() => { busy = false; wait = GAP; const now = performance.now(); calm = now + Math.min(MAXREST, (now - t) * REST); });
    },
  };
}
