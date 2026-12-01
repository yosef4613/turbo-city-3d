/* ===== src/systems/audio/planes.js — רעש מנועי סילון מרחבי למטוסים (סבב 3) =====
   המיקומים: env.planes — [{id, x, y, z}] (index.js קורא אותם 10 פעמים בשנייה: traffic.transit().planes אם הוא מערך של מיקומים,
   אחרת — קריאה בלבד מהקבוצה 'transit' בסצנה). כאן: המהירות והטיפוס מחושבים מההפרש בין עדכונים, ומהם הדחף:
   המראה (מאיץ / מטפס) — 1, שיוט — 0.55, נחיתה (יורד) — 0.35, הסעה — 0.18, חנייה — 0.06.
   הצליל: LOOP 'jetSp' (sfx_more.js) עם PannerNode במקום המטוס ודופלר לפי המהירות הרדיאלית. עד 2 מטוסים — הקרובים. ===== */
const C = 343, MAX = 2, RANGE = 2600;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function createPlanes(S) {
  const prev = new Map();
  const out = { planes: 0, list: [] };
  function tick(env) {
    const list = env.planes, L = env.lis, now = env.now;
    out.planes = 0; out.list.length = 0;
    if (!list || !list.length || !L) return;
    const cand = [];
    for (const pl of list) {
      const p = prev.get(pl.id), dt = p ? now - p.t : 0;
      let st = p;
      if (!p || dt > 1.5) st = { x: pl.x, y: pl.y, z: pl.z, t: now, v: 0, vy: 0, vr: 0, a: 0, th: 0.1, d: Infinity };
      else if (dt >= 0.04) {
        const v = Math.hypot(pl.x - p.x, pl.z - p.z) / dt, vy = (pl.y - p.y) / dt;
        const d0 = Math.hypot(p.x - L.x, p.y - L.y, p.z - L.z), d1 = Math.hypot(pl.x - L.x, pl.y - L.y, pl.z - L.z);
        st = { ...p, a: p.a * 0.7 + ((v - p.v) / dt) * 0.3, v: p.v * 0.5 + v * 0.5, vy: p.vy * 0.5 + vy * 0.5, vr: p.vr * 0.5 + ((d1 - d0) / dt) * 0.5, x: pl.x, y: pl.y, z: pl.z, t: now };
      }
      st.d = Math.hypot(pl.x - L.x, pl.y - L.y, pl.z - L.z);
      const tgt = st.v < 0.6 ? 0.06 : st.v < 22 ? 0.18 + cl(st.a / 2) * 0.8 : st.vy > 0.8 || st.a > 0.6 ? 1 : st.vy < -0.8 ? 0.35 : 0.55;
      st.th += (tgt - st.th) * 0.25;
      prev.set(pl.id, st);
      if (st.d < RANGE) cand.push([st.d, pl, st]);
    }
    for (const [id, p] of prev) if (now - p.t > 3) prev.delete(id);
    cand.sort((a, b) => a[0] - b[0]);
    for (const [d, pl, st] of cand.slice(0, MAX)) {
      const dop = cl(C / (C + cl(st.vr, -120, 120)), 0.72, 1.38);
      S.loop('jet:' + pl.id, 'jetSp', { th: Math.round(st.th * 50) / 50, dop: Math.round(dop * 100) / 100, v: 1 },
        { pos: { x: pl.x, y: pl.y, z: pl.z }, ref: 70 + st.th * 90, max: RANGE, prio: 2, echo: st.th > 0.7 ? 0.25 : 0 });
      out.planes++;
      out.list.push([pl.id, Math.round(d), +st.th.toFixed(2), +dop.toFixed(2)]);
    }
  }
  return { tick, stats: () => ({ planes: out.planes, list: out.list.slice() }) };
}
