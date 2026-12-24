// סריקת כל העולם: משטחים אופקיים מצוירים מול הקרקע של ההליכה. מחזיר רשימת אזורים שנראים הליכים ונופלים דרכם.
// רץ בתוך הדף (page.evaluate). opts.skip — ביטוי רגולרי לשמות רשתות שאינן "רצפה".
export function scanInPage(opts) {
  const T = window.__TC3D, W = T.api('world'), C = T.api('city');
  const sc = T.api('render').scene();
  const N = 4000, CELL = 1;
  const G = new Float32Array(N * N).fill(NaN);
  const ground = (i, j) => { const k = j * N + i; let v = G[k]; if (v !== v) v = G[k] = W.raycastGround(i + 0.5, j + 0.5); return v; };
  const cells = new Map(); // k → [y, mesh, y, mesh …]
  const skip = new RegExp(opts.skip, 'i');
  const names = [];
  sc.updateMatrixWorld(true);
  let tris = 0;
  // סיפון הרכבת: לפי המקום (opts.rail — [x, z, גובה ראש המסילה] לאורך הציר), לא לפי שם הרשת — הוא נבנה לתוך רשת הקרקע של העיר
  const RC = 16, railAt = new Map(); for (const q of opts.rail || []) { const k = Math.floor(q[0] / RC) * 1000 + Math.floor(q[1] / RC); let l = railAt.get(k); if (!l) railAt.set(k, l = []); l.push(q); }
  const onRail = (x, z, y) => { const a = Math.floor(x / RC), b = Math.floor(z / RC); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of railAt.get(i * 1000 + j) || []) if (Math.abs(y - q[2]) < 1.6 && Math.hypot(x - q[0], z - q[1]) < opts.railHw) return true; return false; };
  // בתוך בניין שהריצוף שלו נמשך אל מתחת לקירות (opts.inside — מצולעים [x, z]): לא מקום שמגיעים אליו ברגל
  const inside = (x, z) => (opts.inside || []).some((P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; });
  sc.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    let path = []; for (let p = o; p && p !== sc; p = p.parent) path.unshift(p.name || p.type);
    const name = path.join('/') + '<' + (o.material && (o.material.name || o.material.type)) + '>';
    if (skip.test(name)) return;
    const ni = names.push(name) - 1;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, e = o.matrixWorld.elements;
    // רק מה שמצויר: רשת משותפת מקצה מקום מראש, ומה שמעבר ל-drawRange אינו על המסך
    const dr = o.geometry.drawRange, n0 = Math.max(0, dr.start || 0), n = Math.min(idx ? idx.count : pos.count, n0 + (Number.isFinite(dr.count) ? dr.count : Infinity));
    const v = new Float64Array(9);
    for (let t = n0; t + 2 < n; t += 3) {
      for (let c = 0; c < 3; c++) {
        const a = idx ? idx.getX(t + c) : t + c;
        const x = pos.getX(a), y = pos.getY(a), z = pos.getZ(a);
        v[c * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[c * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[c * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      const ux = v[3] - v[0], uy = v[4] - v[1], uz = v[5] - v[2], wx = v[6] - v[0], wy = v[7] - v[1], wz = v[8] - v[2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const L = Math.hypot(nx, ny, nz);
      if (!(L > 1e-6) || Math.abs(ny) / L < 0.85) continue;
      if (Math.min(v[1], v[4], v[7]) > 150 || Math.max(v[1], v[4], v[7]) < -0.2) continue;
      const i0 = Math.max(0, Math.ceil(Math.min(v[0], v[3], v[6]) - 0.5)), i1 = Math.min(N - 1, Math.floor(Math.max(v[0], v[3], v[6]) - 0.5));
      const j0 = Math.max(0, Math.ceil(Math.min(v[2], v[5], v[8]) - 0.5)), j1 = Math.min(N - 1, Math.floor(Math.max(v[2], v[5], v[8]) - 0.5));
      if (i1 < i0 || j1 < j0 || (i1 - i0) * (j1 - j0) > 40000) continue;
      const den = (v[5] - v[8]) * (v[0] - v[6]) + (v[6] - v[3]) * (v[2] - v[8]);
      if (Math.abs(den) < 1e-9) continue;
      tris++;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = i + 0.5, pz = j + 0.5;
        const l0 = ((v[5] - v[8]) * (px - v[6]) + (v[6] - v[3]) * (pz - v[8])) / den;
        const l1 = ((v[8] - v[2]) * (px - v[6]) + (v[0] - v[6]) * (pz - v[8])) / den;
        const l2 = 1 - l0 - l1;
        if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
        const y = l0 * v[1] + l1 * v[4] + l2 * v[7];
        if (y < -0.2) continue;
        const g = ground(i, j);
        if (!(y - g > 0.6) || onRail(px, pz, y) || inside(px, pz)) continue;
        const k = j * N + i; let l = cells.get(k);
        if (!l) cells.set(k, l = []);
        let dup = false; for (let q = 0; q < l.length; q += 2) if (Math.abs(l[q] - y) < 0.15) { dup = true; break; }
        if (!dup) l.push(y, ni);
      }
    }
  });
  // התנגשויות: כמו player/foot — קופסה שחוסמת מי שעומד בגובה y
  const blocked = (x, z, y) => {
    for (const b of C.collidersNear(x, z, 1.5) || []) {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      const bx = (b.minX + b.maxX) / 2, bz = (b.minZ + b.maxZ) / 2;
      if (!(y > W.raycastGround(bx, bz) + (b.h || 8) - 0.1)) return true;
    }
    return false;
  };
  const wetCell = (i, j) => { const x = i + 0.5, z = j + 0.5; return W.isWater(x, z) && !(W.deckAt && W.deckAt(x, z) != null) && W.heightAt(x, z) < -0.45 && !(ground(i, j) > 0.05); };
  // הצפה (BFS): מקרקע שאפשר לעמוד עליה אל המשטחים המצוירים, בצעדים של עד 0.55 מ'
  const seen = new Set(), queue = [];
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [k, l] of cells) {
    const i = k % N, j = (k / N) | 0;
    for (let q = 0; q < l.length; q += 2) {
      const y = l[q];
      for (const [di, dj] of D) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const g = ground(a, b);
        if (y - g <= 0.6 && y - g > -0.55 && !wetCell(a, b) && !blocked(i + 0.5, j + 0.5, y) && !blocked(a + 0.5, b + 0.5, g)) { const key = k + ':' + q; if (!seen.has(key)) { seen.add(key); queue.push([k, q, y]); } break; }
      }
    }
  }
  for (let h = 0; h < queue.length; h++) {
    const [k, , y] = queue[h];
    const i = k % N, j = (k / N) | 0;
    for (const [di, dj] of D) {
      const a = i + di, b = j + dj, k2 = b * N + a, l = cells.get(k2);
      if (!l) continue;
      for (let q = 0; q < l.length; q += 2) {
        const key = k2 + ':' + q;
        if (seen.has(key) || Math.abs(l[q] - y) > 0.55 || blocked(a + 0.5, b + 0.5, l[q])) continue;
        seen.add(key); queue.push([k2, q, l[q]]);
      }
    }
  }
  // משטחים מעל המים שלא הגענו אליהם (מזח/גשר שהקצה שלו "מדרגה" גבוהה מדי, או שאינו רשום כלל): גג לא עומד במים
  for (const [k, l] of cells) {
    const i = k % N, j = (k / N) | 0;
    if (!W.isWater(i + 0.5, j + 0.5) || W.heightAt(i + 0.5, j + 0.5) > -0.45) continue;
    for (let q = 0; q < l.length; q += 2) if (l[q] > 0.3 && l[q] < 5 && !seen.has(k + ':' + q) && !(ground(i, j) > 0.05) && !blocked(i + 0.5, j + 0.5, l[q])) { queue.push([k, q, l[q]]); break; }
  }
  // אזורים: רק תאים שהם חלק מריבוע 3×3 רצוף
  const reach = new Map(); for (const [k, q, y] of queue) { const c = reach.get(k); if (c == null || y > c[0]) reach.set(k, [y, cells.get(k)[q + 1]]); }
  const solid = new Set();
  for (const k of reach.keys()) {
    let full = true; const y = reach.get(k)[0];
    for (let dj = 0; dj < 3 && full; dj++) for (let di = 0; di < 3; di++) { const r = reach.get(k + dj * N + di); if (!r || Math.abs(r[0] - y) > 1.2) { full = false; break; } }
    if (full) for (let dj = 0; dj < 3; dj++) for (let di = 0; di < 3; di++) solid.add(k + dj * N + di);
  }
  const done = new Set(), out = [];
  for (const k of solid) {
    if (done.has(k)) continue;
    const comp = [k]; done.add(k);
    for (let h = 0; h < comp.length; h++) for (const d of [1, -1, N, -N]) { const n = comp[h] + d; if (solid.has(n) && !done.has(n) && Math.abs(reach.get(n)[0] - reach.get(comp[h])[0]) < 1.2) { done.add(n); comp.push(n); } }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9, wet = 0, gmin = 1e9, dmax = 0; const ms = {};
    for (const c of comp) {
      const i = c % N, j = (c / N) | 0, [y, m] = reach.get(c);
      x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); z0 = Math.min(z0, j); z1 = Math.max(z1, j + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      const g = ground(i, j); gmin = Math.min(gmin, g); dmax = Math.max(dmax, y - g); if (W.isWater(i + 0.5, j + 0.5)) wet++;
      ms[names[m]] = (ms[names[m]] || 0) + 1;
    }
    const mid = comp[comp.length >> 1];
    out.push({ n: comp.length, box: [x0, z0, x1, z1], y: [+y0.toFixed(2), +y1.toFixed(2)], gmin: +gmin.toFixed(2), drop: +dmax.toFixed(2), wet, at: [mid % N, (mid / N) | 0], mesh: Object.entries(ms).sort((a, b) => b[1] - a[1]).slice(0, 2).map((e) => e[0] + ' ' + e[1]) });
  }
  out.sort((a, b) => b.n - a.n);
  return { tris, meshes: names.length, cells: cells.size, findings: out };
}
export const SKIP = 'terrain|water|sea|ocean|river|tree|veg|leaf|leaves|foliage|grass|ped|people|vehicle|traffic|^cars?\\b|ship|plane|boat|ferry|yacht|wire|cable-rope|rain|snow|sky|cloud|halo|glow|shadow|marker|impostor|far|birds|fx|interior|player|yosef|npc|city-shadow|city-prez|landside-cars|police|missions';
