// שירותי הקרקע — הקול: עד שלושה כלים קרובים (מנוע ומשאבה), מסוע אחד, צפצוף רוורס, שחרור אוויר ומזוודות שנוחתות.
// הכול מקומי ועדין: נשמע רק עד ~70 מ', ולא נבנה כלום כשהשחקן רחוק.
const MAX = 3, FAR = 70;
export function createRampSound(ctx) {
  const on = new Map();   // מפתח → { h (ידית), id }
  let src = [], belts = [], ones = [], tick = 0;
  const api = () => { try { const a = ctx.api('audio'); return a && a.play && a.tune ? a : null; } catch { return null; } };
  const drop = (A, k) => { const q = on.get(k); if (q) { try { A.stop(q.h); } catch { /* מתעלמים */ } on.delete(k); } };
  return {
    begin() { src = []; belts = []; ones = []; },
    /** כלי שעובד או נוסע: key קבוע, d — המרחק, mo — כמה המשאבה עובדת */
    engine(key, x, y, z, d, mo, v = 1) { if (d < FAR) src.push({ key, x, y, z, d, mo, v }); },
    belt(key, x, y, z, d) { if (d < 45) belts.push({ key, x, y, z, d, mo: 1, v: 1 }); },
    one(id, x, y, z, volume, ref = 5) { if (ones.length < 4) ones.push({ id, x, y, z, volume, ref }); },
    end(dt) {
      if ((tick += dt) < 0.1 && !ones.length) return;
      const A = api(); if (!A) return;
      for (const q of ones) A.play(q.id, { x: q.x, y: q.y, z: q.z, volume: q.volume, ref: q.ref, max: 60, prio: 4 });
      if (tick < 0.1) return; tick = 0;
      src.sort((a, b) => a.d - b.d); belts.sort((a, b) => a.d - b.d);
      const want = new Map(); for (const q of src.slice(0, MAX)) want.set('e' + q.key, ['gse', q]); if (belts[0]) want.set('b' + belts[0].key, ['conveyor', belts[0]]);
      for (const k of [...on.keys()]) if (!want.has(k)) drop(A, k);
      for (const [k, [id, q]] of want) {
        const o = on.get(k);
        if (!o || !A.tune(o.h, q.x, q.y, q.z, q.mo)) { const h = A.play(id, { loop: true, x: q.x, y: q.y, z: q.z, volume: (id === 'gse' ? 0.22 : 0.4) * q.v, ref: 5, max: FAR + 10, prio: 4, mo: q.mo }); if (h) on.set(k, { h }); else on.delete(k); }
      }
    },
    silence() { if (!on.size) return; const A = api(); if (A) for (const k of [...on.keys()]) drop(A, k); },
    playing: () => on.size,
  };
}
