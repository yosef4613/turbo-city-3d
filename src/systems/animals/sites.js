// בעלי החיים — איפה. רק נתונים וגאומטריה פשוטה: רחבות, פארקים, חוף ומזחים (קבועים, פעם אחת בטעינה),
// ומקומות ליד השחקן (קיר של בניין לחתול, קטע מדרכה ליונים) — בדיקות זולות, מקום אחד בכל קריאה.
import { planParks } from '../../shared/parks.js';
import { hash } from './kit.js';
import { hypot2 as hyp } from '../../shared/hypot.js';

const TAU = Math.PI * 2;
export const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const zi = p[i][1], zj = p[j][1]; if (zi > z !== zj > z && x < ((p[j][0] - p[i][0]) * (z - zi)) / (zj - zi || 1e-9) + p[i][0]) c = !c; } return c; };

export function createSites(ctx) {
  const C = () => ctx.api('city'), W = () => ctx.api('world'), world = W().data() || {};
  const doors = new Map(), DC = 16, dk = (x, z) => Math.floor(x / DC) * 4096 + Math.floor(z / DC);
  const pois = (world.poi || []).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
  function readDoors() {
    if (doors.size) return;
    const add = (x, z) => { if (!Number.isFinite(x) || !Number.isFinite(z)) return; const k = dk(x, z), l = doors.get(k); if (l) l.push(x, z); else doors.set(k, [x, z]); };
    for (const s of C().shops() || []) { if (s.sign) add(s.sign.x, s.sign.z); add(s.x, s.z); }
    doors.set('done', []);
  }
  function nearDoor(x, z, r) {
    readDoors();
    const a = Math.floor(x / DC), b = Math.floor(z / DC);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = doors.get(i * 4096 + j); if (l) for (let k = 0; k < l.length; k += 2) if ((l[k] - x) ** 2 + (l[k + 1] - z) ** 2 < r * r) return true; }
    return false;
  }
  const marks = []; // סמני משימה (מתעדכן כל שנייה)
  function readMarks() { marks.length = 0; const u = ctx.api('ui'), m = u && u.markers ? u.markers() : null; if (Array.isArray(m)) for (const q of m) if (q && Number.isFinite(q.x) && Number.isFinite(q.z)) marks.push(q); }
  const nearMark = (x, z, r) => { for (let i = 0; i < marks.length; i++) if ((marks[i].x - x) ** 2 + (marks[i].z - z) ** 2 < r * r) return true; for (let i = 0; i < pois.length; i++) if ((pois[i].x - x) ** 2 + (pois[i].z - z) ** 2 < 36) return true; return false; };

  // כביש, צומת, או קרוב מדי אליו (r מ' מהשפה)
  function onRoad(x, z, r = 0) {
    const c = C(); if (c.onRoad(x, z)) return true;
    if (r > 0) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; if (c.onRoad(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true; }
    return false;
  }
  function inBuilding(x, z, m = 0) {
    const l = C().polysNear(x, z, m + 0.1) || [];
    for (let i = 0; i < l.length; i++) if (inPoly(x, z, l[i].ring) || (m > 0 && ringDist(x, z, l[i].ring) < m)) return true;
    return false;
  }
  // קופסה (ספסל, פח, קיר, עמוד, אדנית) שהנקודה בתוכה
  function inBox(x, z, y, m = 0.15) {
    const l = C().collidersNear(x, z, m + 0.1) || [];
    for (let i = 0; i < l.length; i++) { const b = l[i]; if (x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m && (b.y1 ?? 99) > y + 0.15 && (b.y0 ?? -99) < y + 0.6) return true; }
    return false;
  }
  function ground(x, z) {
    const w = W(); let y = w.raycastGround(x, z); if (!Number.isFinite(y)) y = w.heightAt(x, z) || 0;
    return y + (C().standLift(x, z) || 0);
  }
  /** מקום פנוי לעמוד בו: לא כביש, לא מים, לא בתוך משהו, לא מול דלת ולא בנקודת משימה */
  function free(x, z, road = 0.6, door = 3, wall = 0.3) {
    if (onRoad(x, z, road) || nearDoor(x, z, door) || nearMark(x, z, 7) || inBuilding(x, z, wall)) return false;
    const w = W(); if (w.isWater(x, z) && w.deckAt(x, z) == null) return false;
    return !inBox(x, z, ground(x, z));
  }

  // ---------- מקומות קבועים ----------
  const flocks = [], coast = [], beds = [], walks = [], piers = [], lawns = [];
  const plan = (() => { try { return planParks(world); } catch { return { parks: [] }; } })();
  function flock(id, x, z, r, n, kind = 'pigeon') { flocks.push({ id, kind, x, z, r, n, top: 0 }); }
  for (const a of world.areas || []) {
    if (a.kind === 'plaza') {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of a.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      const nx = Math.max(1, Math.round((x1 - x0) / 32)), nz = Math.max(1, Math.round((z1 - z0) / 32));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const h = hash(i * 7 + j * 31 + x0), x = x0 + ((i + 0.3 + 0.4 * h) / nx) * (x1 - x0), z = z0 + ((j + 0.7 - 0.4 * h) / nz) * (z1 - z0); if (inPoly(x, z, a.poly)) flock(a.id + ':' + i + j, x, z, 5, 7 + Math.floor(h * 6)); }
    } else if (a.kind === 'pier') {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of a.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      piers.push(a); coast.push({ id: 'gull:' + a.id, kind: 'gull', x: (x0 * 2 + x1) / 3, z: (z0 + z1) / 2, r: 9, n: 5, poly: a.poly });
    } else if (a.kind === 'breakwater') coast.push({ id: 'gull:' + a.id, kind: 'gull', x: 800, z: 1120, r: 14, n: 6, poly: a.poly });
    else if (a.kind === 'sand') {
      const n = a.poly.length / 2; // הצד המערבי של החוף (המים), חתך כל 25 מ'
      for (let i = 3; i < n - 1; i += 4) { const p = a.poly[i]; coast.push({ id: 'gull:sand' + i, kind: 'gull', x: p[0] + 9, z: p[1], r: 7, n: 5 + (i % 3) }); }
    }
  }
  for (const id of ['port_gate', 'port_containers', 'island_harbor', 'lighthouse', 'sail_hotel']) { // הנמל והאי: היבשה הקרובה לשפת המים
    const p = pois.find((q) => q.id === id); if (!p) continue; let b = null;
    for (let r = 10; r < 330 && !b; r += 10) for (let k = 0; k < 16 && !b; k++) { const x = p.x + Math.cos((k / 16) * TAU) * r, z = p.z + Math.sin((k / 16) * TAU) * r; if (W().isWater(x, z)) b = [p.x + Math.cos((k / 16) * TAU) * (r - 12), p.z + Math.sin((k / 16) * TAU) * (r - 12)]; }
    if (b) coast.push({ id: 'gull:' + id, kind: 'gull', x: b[0], z: b[1], r: 8, n: 5 });
  }
  for (const pk of plan.parks || []) {
    const a = 0.8, R = pk.plaza.r * (pk.plaza.fountain ? 0.68 : 0.45); flock('park:' + pk.id, pk.plaza.x + Math.cos(a) * R, pk.plaza.z + Math.sin(a) * R, 3.5, 7);
    for (const b of pk.beds || []) beds.push({ x: b.x, z: b.z, r: b.r });
    // (r8-herd) מקומות פנויים על הדשא, רחוק משבילים, מהרחבה, מהאגם ומהערוגות: צבי יבשה, וזוג דוכיפות
    { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (const p of pk.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      const open = (x, z) => inPoly(x, z, pk.poly) && hyp(x - pk.plaza.x, z - pk.plaza.z) > pk.plaza.r + 5 && !(pk.beds || []).some((b) => hyp(b.x - x, b.z - z) < b.r + 2) && !(pk.paths || []).some((p) => { for (let i = 1; i < p.pts.length; i++) if (segD(x, z, p.pts[i - 1], p.pts[i]) < (p.w || 3) / 2 + 3) return true; return false; });
      for (let i = 0; i < 60 && n < 3; i++) { const x = x0 + hash(i * 3 + x0) * (x1 - x0), z = z0 + hash(i * 5 + z0 + 9) * (z1 - z0); if (!open(x, z) || !open(x + 4, z) || !open(x, z + 4) || lawns.some((q) => hyp(q.x - x, q.z - z) < 25) || W().isWater(x, z)) continue; if (n++ === 1) flock('hoopoe:' + pk.id, x, z, 4, 2, 'hoopoe'); else lawns.push({ x, z }); } }
    let best = null; for (const p of pk.paths || []) if (p.pts && p.pts.length > (best ? best.pts.length : 6)) best = p;
    if (best) walks.push({ id: 'walk:' + pk.id, pts: best.pts, x: pk.plaza.x, z: pk.plaza.z });
  }

  // ---------- לפי המקום של השחקן ----------
  function segD(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1]; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t; return hyp(a[0] + dx * t - x, a[1] + dz * t - z); }
  function ringDist(x, z, r) { let d = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const q = segD(x, z, r[j], r[i]); if (q < d) d = q; } return d; }
  /** ליד קיר של בניין, off מ' ממנו → { x, z, yaw } (הגב לקיר) או null */
  function byWall(px, pz, off, rnd) {
    const l = C().polysNear(px, pz, 14) || []; if (!l.length) return null;
    const R = l[Math.floor(rnd() * l.length)].ring, i = Math.floor(rnd() * R.length), a = R[i], b = R[(i + 1) % R.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 3) return null;
    const t = (1 + rnd() * (L - 2)) / L, mx = a[0] + (b[0] - a[0]) * t, mz = a[1] + (b[1] - a[1]) * t; let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
    if (inPoly(mx + nx * 0.3, mz + nz * 0.3, R)) { nx = -nx; nz = -nz; }
    const x = mx + nx * off, z = mz + nz * off;
    return free(x, z, 1, 3.2, off * 0.7) ? { x, z, yaw: Math.atan2(nx, nz) } : null;
  }
  /** על מדרכה ליד הכביש → { x, z, dx, dz } (כיוון הכביש) או null */
  function sidewalk(px, pz, side) {
    const r = W().nearestRoad(px, pz, 60), P = ctx.api('peds'); if (!r || r.bridge || !P || !P.walkY) return null;
    const dx = Math.sin(r.heading), dz = -Math.cos(r.heading), o = (r.width || 10) / 2 + 2, x = r.x - dz * o * side, z = r.z + dx * o * side;
    return P.walkY(x, z) != null && free(x, z, 0.8, 3.5, 0.4) ? { x, z, dx, dz } : null;
  }
  /** קיר או אדנית נמוכים שחתול קופץ עליהם → { x, z, y } או null */
  function ledge(x, z, y, r = 7) {
    const l = C().collidersNear(x, z, r) || []; let best = null, bd = 1e9;
    for (let i = 0; i < l.length; i++) {
      const b = l[i], h = (b.y1 ?? 99) - y, w = b.maxX - b.minX, d = b.maxZ - b.minZ; if (h < 0.4 || h > 1.9 || Math.min(w, d) < 0.18 || Math.max(w, d) < 0.7 || w * d > 60 || b.vehOnly) continue;
      const qx = Math.max(b.minX + Math.min(0.3, w / 2), Math.min(b.maxX - Math.min(0.3, w / 2), x)), qz = Math.max(b.minZ + Math.min(0.3, d / 2), Math.min(b.maxZ - Math.min(0.3, d / 2), z)), q = hyp(qx - x, qz - z);
      if (q < bd && q > 0.6 && !onRoad(qx, qz, 0.5)) { bd = q; best = { x: qx, z: qz, y: b.y1 }; }
    }
    return best;
  }
  function roofTop(x, z, r) { let t = 0; const l = C().polysNear(x, z, r) || []; for (let i = 0; i < l.length; i++) if ((l[i].y1 || 0) > t) t = l[i].y1; return t; }
  const lampGrid = new Map();
  for (const l of (world.props && world.props.lamps) || []) { const k = dk(l[0], l[1]), g = lampGrid.get(k); if (g) g.push(l); else lampGrid.set(k, [l]); }
  /** פנס רחוב בטווח → הקרוב לנקודה */
  function lamp(x, z, r) {
    let best = null, bd = r * r; const n = Math.ceil(r / DC), a = Math.floor(x / DC), b = Math.floor(z / DC);
    for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) { const l = lampGrid.get(i * 4096 + j); if (l) for (const q of l) { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < bd) { bd = d; best = q; } } }
    return best;
  }
  return { flocks, coast, beds, walks, lawns, free, onRoad, inBuilding, inBox, ground, byWall, sidewalk, ledge, roofTop, lamp, readMarks, nearMark, nearDoor };
}
