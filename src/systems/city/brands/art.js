// לוגואים עשירים לחנויות (quarry/brands/data/art_<מזהה>.js, נוצרים ב-tools/logo_encode.mjs) — נטענים לפי הסביבה, קובץ ללוגו (r9-shops).
// עד שלוגו נטען השלט מראה את הסימן הפשוט (marks.js). במסך הטעינה: כל מה שליד השחקן. אחר כך: הקרוב ביותר קודם, אחד אחד, ורק ברגל או
// כשהרכב עומד — בזמן נהיגה אין הורדה, אין ציור ואין העלאה לכרטיס. הציור ב-Worker (pre.js), ולכרטיס עולים רק התאים של המותג.
const NEAR = 380, EVERY = 0.7, STILL = 0.6; // מ' · שניות בין לוגו ללוגו · מ' לשנייה שנחשבים עמידה
export function createArt({ brands, board, atlas, cell, ctx }) {
  const left = new Map(); // מזהה → הדלתות שלו
  for (const r of brands.shopMap().values()) if (brands.hasArtFile(r.brand) && atlas && atlas.cells.has(r.brand)) { if (!left.has(r.brand)) left.set(r.brand, []); left.get(r.brand).push({ x: r.x, z: r.z }); }
  let busy = null, wait = 1, still = 0; const st = { total: left.size, done: 0, ms: 0 };
  const near = (p, R) => { const out = []; for (const [id, L] of left) { let d = Infinity; for (const s of L) d = Math.min(d, (s.x - p.x) ** 2 + (s.z - p.z) ** 2); if (d < R * R) out.push([d, id]); } return out.sort((a, b) => a[0] - b[0]).map((q) => q[1]); };
  const gl = () => { try { return ctx.api('render').renderer(); } catch { return null; } };
  const pose = () => { try { return ctx.api('player').position(); } catch { return null; } };
  const moving = () => { const P = ctx.api('player'), q = pose(); return P.mode() !== 'foot' && q && Math.abs(q.speed || 0) > STILL; };
  const ready = async (id) => { if (!(await brands.loadArt(id))) return false; for (const _ of brands.wantLogos(new Set([id]), [])) void _; await brands.logosSettled(); return true; };
  function show(id, last) { // שני התאים של המותג: השלט והמדבקה בחלון
    const t = performance.now(), a = atlas.cells.get(id), d = atlas.cells.get(id + '#d'), r = gl();
    board.patchRect(cell, a, (g) => brands.drawShopSign(g, id, a.x, a.y, a.w, a.h), r); board.patchRect(cell, d, (g) => brands.drawDecal(g, id, d.x, d.y, d.w, d.h), r, last);
    left.delete(id); st.done++; st.ms = Math.max(st.ms, performance.now() - t);
  }
  return {
    stats: () => ({ ...st, left: left.size, busy: !!busy }),
    /** במסך הטעינה: מה שליד השחקן, יחד */
    async prewarm() {
      const p = pose(); if (!left.size || !p || !Number.isFinite(p.x)) return 0; const L = near(p, NEAR), got = [];
      await Promise.all(L.map(async (id) => { if (await ready(id).catch(() => false)) got.push(id); else left.delete(id); }));
      got.forEach((id, i) => show(id, i === got.length - 1)); brands.releaseLogos(); return got.length;
    },
    step(dt) {
      if (busy || !left.size) return; if (moving()) { still = 0; return; }
      still += dt; wait -= dt; if (wait > 0 || still < 1) return; wait = EVERY;
      const p = pose(); if (!p || !Number.isFinite(p.x)) return; const id = near(p, NEAR)[0]; if (!id) return;
      busy = ready(id).then((ok) => { if (!ok) left.delete(id); else return new Promise((res) => { const go = () => { if (moving()) setTimeout(go, 400); else { show(id, true); brands.releaseLogos(); res(); } }; go(); }); }).catch(() => { left.delete(id); }).finally(() => { busy = null; });
    },
  };
}
