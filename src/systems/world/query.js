// שאילתות על העולם (בלי three): רובע, שטחים (areas), הכביש הקרוב, מקומות ועצים באזור.
// כל המבנים נבנים פעם אחת מ-world.json ומואצים ברשת תאים, כך שכל שאילתה לוקחת מיקרו־שניות.
import { pointInPoly } from '../../shared/terrain.js';

const TAU = Math.PI * 2;

function bbox(poly) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of poly) {
    if (p[0] < x0) x0 = p[0];
    if (p[0] > x1) x1 = p[0];
    if (p[1] < z0) z0 = p[1];
    if (p[1] > z1) z1 = p[1];
  }
  return [x0, z0, x1, z1];
}

// רשימת מצולעים עם מלבן חוסם — "המצולע הראשון שמכיל את הנקודה" (הסדר נשמר)
export function polyIndex(items) {
  const list = (items || []).filter((d) => Array.isArray(d.poly) && d.poly.length >= 3).map((d) => ({ d, bb: bbox(d.poly) }));
  return {
    first(x, z) {
      for (const it of list) {
        const b = it.bb;
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
        if (pointInPoly(x, z, it.d.poly)) return it.d;
      }
      return null;
    },
    all(x, z) {
      const out = [];
      for (const it of list) {
        const b = it.bb;
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
        if (pointInPoly(x, z, it.d.poly)) out.push(it.d);
      }
      return out;
    },
  };
}

// הכביש הקרוב — רשת של 50 מ' עם רשימת הקטעים שעוברים בכל תא
export function roadIndex(roads) {
  const CELL = 50;
  const edges = (roads && Array.isArray(roads.edges)) ? roads.edges : [];
  const classes = (roads && roads.classes) || {};
  const segs = []; // [ax, az, bx, bz, edgeIndex]
  const grid = new Map();
  const key = (i, j) => i * 4096 + j + 8_388_608;
  edges.forEach((e, ei) => {
    const p = e.pts || [];
    for (let k = 0; k + 1 < p.length; k++) {
      const s = segs.length;
      segs.push([p[k][0], p[k][1], p[k + 1][0], p[k + 1][1], ei]);
      const i0 = Math.floor(Math.min(p[k][0], p[k + 1][0]) / CELL), i1 = Math.floor(Math.max(p[k][0], p[k + 1][0]) / CELL);
      const j0 = Math.floor(Math.min(p[k][1], p[k + 1][1]) / CELL), j1 = Math.floor(Math.max(p[k][1], p[k + 1][1]) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const kk = key(i, j);
        let l = grid.get(kk);
        if (!l) grid.set(kk, (l = []));
        l.push(s);
      }
    }
  });
  function nearest(x, z, maxDist = 200) {
    let best = null, bd = maxDist;
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    const R = Math.ceil(maxDist / CELL);
    const seen = new Set();
    for (let ring = 0; ring <= R; ring++) {
      // אחרי שנמצא קטע — מספיקה עוד טבעת אחת שיכולה להכיל קטע קרוב יותר
      if (best && (ring - 1) * CELL > bd) break;
      for (let i = ci - ring; i <= ci + ring; i++) for (let j = cj - ring; j <= cj + ring; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring) continue;
        const l = grid.get(key(i, j));
        if (!l) continue;
        for (const s of l) {
          if (seen.has(s)) continue;
          seen.add(s);
          const g = segs[s];
          const dx = g[2] - g[0], dz = g[3] - g[1], L = dx * dx + dz * dz || 1e-9;
          let t = ((x - g[0]) * dx + (z - g[1]) * dz) / L;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = g[0] + dx * t, qz = g[1] + dz * t;
          const ex = x - qx, ez = z - qz, d = Math.sqrt(ex * ex + ez * ez);
          if (d <= bd) {
            bd = d;
            let h = Math.atan2(dx, -dz);
            if (h < 0) h += TAU;
            const e = edges[g[4]];
            best = { edgeId: e.id, x: Math.round(qx * 100) / 100, z: Math.round(qz * 100) / 100, dist: Math.round(d * 100) / 100, heading: h, cls: e.cls, name: e.name || '', width: (classes[e.cls] && classes[e.cls].width) || 10, bridge: !!e.bridge };
          }
        }
      }
    }
    return best;
  }
  return { nearest, segs, edges, classes };
}

// רשת נקודות כללית (עצים, מקומות) — ספירה ורשימה ברדיוס
export function pointGrid(points, getXZ, CELL = 64) {
  const grid = new Map();
  const key = (i, j) => i * 4096 + j + 8_388_608;
  points.forEach((p, idx) => {
    const [x, z] = getXZ(p);
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    let l = grid.get(k);
    if (!l) grid.set(k, (l = []));
    l.push(idx);
  });
  return {
    within(x, z, r) {
      const out = [];
      const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
      const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const l = grid.get(key(i, j));
        if (!l) continue;
        for (const idx of l) {
          const [px, pz] = getXZ(points[idx]);
          if ((px - x) * (px - x) + (pz - z) * (pz - z) <= r * r) out.push(idx);
        }
      }
      return out;
    },
  };
}
