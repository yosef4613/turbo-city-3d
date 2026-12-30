// נמל — ראש תורן ונגרר (r7-port). הנגרר איננו רכב: הוא נגרר אחרי פין הגרירה (עקומת גרירה — הסרנים שלו הולכים אחרי הפין וחותכים
// פנימה בפנייה, וברוורס הוא מתקפל הפוך, כמו במציאות), ומצויר בשכבה המשותפת. כך גם במשאית של הנמל וגם כשהשחקן נוהג.
//   tow(r, x, z, h, hz) — מקדם את הנגרר · createRigs — כל הרכבים שמושכים או נושאים מטען, לפי vid
export const TR = { y: 1.25, z: 5.3, front: -1.05, back: 11.75, axle: 7.6 }; // ביחס לפין: ראש המשטח, מרכז המכולה, הקצוות; axle — אורך הגרירה
export const HITCH = { y: 1.2, z: 1.65 }; // גיבוי אם ל-spec אין hitch
export const isSemi = (type) => /^semi/.test(type);
const FOLD = 1.32; // הזווית המרבית בין התורן לנגרר

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function tow(r, x, z, h, hz) {
  const hx = x - Math.sin(h) * hz, hzz = z + Math.cos(h) * hz, mx = hx - r.hx, mz = hzz - r.hz, d = Math.hypot(mx, mz);
  if (!(d < 9)) r.th = h; // התחלה או קפיצה: ישר מאחור
  else if (d > 1e-5) {
    r.th += Math.sin(Math.atan2(mx, -mz) - r.th) * Math.min(1, d / TR.axle);
    const f = wrap(r.th - h); if (f > FOLD) r.th = h + FOLD; else if (f < -FOLD) r.th = h - FOLD;
  }
  r.hx = hx; r.hz = hzz;
}

/** E: { V, sim, on(ev, fn), groundAt, player() → vid } */
export function createRigs({ ctx, sim, groundAt }) {
  const V = () => ctx.api('vehicles');
  const all = new Map(); // vid → { vid, type, semi, hy, hz, hx, hz.., th, gy, cargo (יחידה מהפנקס), cars, own (המשאית של road.js) }
  const list = [];
  const _g = {};
  function add(vid, type) {
    if (all.has(vid)) return all.get(vid);
    let sp = null; try { sp = V().spec(type); } catch { /* */ }
    const q = (sp && sp.hitch) || HITCH, semi = isSemi(type);
    const r = { vid, towed: vid, cache: { n: -1, ents: [], x: 0, z: 0 }, type, semi, py: q.y, pz: q.z, hx: 1e9, hz: 1e9, th: 0, x: 0, z: 0, h: 0, v: 0, y0: 0, y1: 0, cargo: null, cars: null, own: null };
    all.set(vid, r); list.push(r);
    return r;
  }
  function drop(vid) {
    const r = all.get(vid); if (!r) return;
    all.delete(vid); list.splice(list.indexOf(r), 1);
    if (r.cargo && !r.own) { r.cargo.truck = null; sim.kill(r.cargo); r.cargo = null; }
  }
  // כל ראש תורן שנולד — עם נגרר (גם של השחקן). משאית מכולות נרשמת כשיש עליה מכולה (road.js)
  ctx.on('vehicle:spawned', (e) => { if (e && isSemi(e.type)) add(e.vid, e.type); });
  ctx.on('vehicle:despawned', (e) => { if (e) drop(e.vid); });
  return {
    list, add, drop, get: (vid) => all.get(vid) || null,
    step() {
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i], g = V().getInto(r.vid, _g);
        if (!g) { drop(r.vid); continue; }
        r.v = g.speed || 0; r.h = g.heading;
        if (r.semi) {
          if (Math.abs(g.x - r.x) + Math.abs(g.z - r.z) > 1e-3 || r.hx > 1e8) {
            tow(r, g.x, g.z, g.heading, r.pz);
            r.y0 = groundAt(r.hx, r.hz); r.y1 = groundAt(r.hx - Math.sin(r.th) * 9.6, r.hz + Math.cos(r.th) * 9.6);
          }
          if (r.cargo && !r.own) { const u = r.cargo; u.x = r.hx - Math.sin(r.th) * TR.z; u.z = r.hz + Math.cos(r.th) * TR.z; u.y = r.y0 + TR.y; u.h = r.th; }
        } else if (r.cargo && !r.own) { r.cargo.x = g.x; r.cargo.z = g.z; }
        r.x = g.x; r.z = g.z;
      }
    },
    /** הנגררים כמכשול לתנועה (traffic/index.js) */
    obstacles(add2) { for (const r of list) if (r.semi && r.hx < 1e8) { const s = Math.sin(r.th), c = Math.cos(r.th), m = 6.2; add2(r, r.hx - s * m, r.hz + c * m, r.th, r.v, 11.6, 2.5, r.cache); } },
    /** קיר לשחקן: ברגל וברכב. לא הנגרר שהוא עצמו גורר */
    near(x, z, rad, out, mine) {
      for (const r of list) if (r.semi && r.vid !== mine && r.hx < 1e8) {
        const s = Math.sin(r.th), c = Math.cos(r.th), mx = r.hx - s * 5.35, mz = r.hz + c * 5.35;
        if ((mx - x) ** 2 + (mz - z) ** 2 < (rad + 8) ** 2) out.push({ x: mx, y: r.y0, z: mz, heading: r.th, len: 12.8, w: 2.5, h: r.cargo ? 3.9 : 1.35, side: Math.abs(r.v) > 0.5, v: r.v });
      }
    },
  };
}
