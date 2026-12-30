#!/usr/bin/env node
// המקום של מדף הגביעים בבית, לכל 8 הרמות (data/home/goal_shelf.json). מודד את הפנים שבאמת נבנה: קטע קיר בלי חלון, דלת, תמונה או רהיט, מחוץ
// לקיר של שיאי הדיג, עם מקום לעמוד מולו.   בלי ארגומנט — בודק את הקובץ · --write — מחפש מקום לכל רמה וכותב. מי שמזיז רהיטים בבית מריץ --write
import fs from 'node:fs';
import { launch, open } from '../ui/lib/menus_kit.mjs';
const WRITE = process.argv.includes('--write'), FILE = new URL('../../data/home/goal_shelf.json', import.meta.url);
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const cur = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null, L = await launch(), out = {};
try {
  const G = await open(L, {});
  for (let n = 1; n <= 8; n++) {
    const r = await G.ev(({ n, spot }) => {
      const T = window.__TC3D, H = T.api('home'); if (H.inside()) H.exit(); T.stepOnly(10); H.setLevels(n, n); T.stepOnly(10); H.enter(); T.stepOnly(20); if (!H.inside()) return { err: 'לא נכנסנו' };
      const O = T.api('home').info(), W = H.walker(), rooms = H.rooms(), fish = H.fishWall(), scene = T.api('render').scene();
      // כל המשולשים של הפנים, בעולם
      const tri = [], bb = []; scene.updateMatrixWorld(true);
      scene.traverse((o) => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.aPar || o.name === 'goal-shelf') return; const p = o.geometry.attributes.position.array, ix = o.geometry.index && o.geometry.index.array, e = o.matrixWorld.elements, c = ix ? ix.length : p.length / 3; for (let i = 0; i < c; i += 3) { const t = new Float64Array(9); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < 3; k++) { const j = (ix ? ix[i + k] : i + k) * 3, x = p[j], y = p[j + 1], z = p[j + 2], X = (t[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]), Z = (t[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]); t[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; } if (Math.abs(t[0] - W.x) < 40 && Math.abs(t[2] - W.z) < 40) { tri.push(t); bb.push(x0, x1, z0, z1); } } });
      const Y0 = 0.86, Y1 = 2.12;
      // קיר אחד: הציר לאורכו u, המישור, והכיוון פנימה
      function wallInfo(f, a, b, inn) {
        const horiz = Math.abs(a[1] - b[1]) < 1e-3, plane0 = horiz ? a[1] : a[0], s = horiz ? inn[1] : inn[0], fy = W.floorY[f], lo = Math.min(horiz ? a[0] : a[1], horiz ? b[0] : b[1]), hi = Math.max(horiz ? a[0] : a[1], horiz ? b[0] : b[1]);
        const U = (t, k) => t[k * 3 + (horiz ? 0 : 2)], D = (t, k) => (t[k * 3 + (horiz ? 2 : 0)] - plane0) * s, V = (t, k) => t[k * 3 + 1] - fy;
        const lo4 = horiz ? 0 : 2, no4 = horiz ? 2 : 0, pick = []; for (let i = 0, k = 0; i < tri.length; i++, k += 4) if (bb[k + lo4 + 1] > lo && bb[k + lo4] < hi && bb[k + no4 + 1] > plane0 - 0.4 && bb[k + no4] < plane0 + 0.4) pick.push(tri[i]);
        const near = pick.filter((t) => { let u0 = 1e9, u1 = -1e9, d0 = 1e9, d1 = -1e9, v0 = 1e9, v1 = -1e9; for (let k = 0; k < 3; k++) { const u = U(t, k), d = D(t, k), v = V(t, k); u0 = Math.min(u0, u); u1 = Math.max(u1, u); d0 = Math.min(d0, d); d1 = Math.max(d1, d); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } return u1 > lo && u0 < hi && v1 > Y0 && v0 < Y1 && d1 > -0.02 && d0 < 0.36; });
        // פני הקיר: המישור שמכסה הכי הרבה, עד 15 ס"מ מהקו של החדר
        const planes = new Map(); for (const t of near) { const d = D(t, 0); if (Math.abs(D(t, 1) - d) < 1e-3 && Math.abs(D(t, 2) - d) < 1e-3 && d > -0.02 && d < 0.16) { const ar = Math.abs((U(t, 1) - U(t, 0)) * (V(t, 2) - V(t, 0)) - (U(t, 2) - U(t, 0)) * (V(t, 1) - V(t, 0))) / 2, k = Math.round(d * 200) / 200; planes.set(k, (planes.get(k) || 0) + ar); } }
        const best = [...planes].sort((p, q) => q[1] - p[1])[0]; if (!best) return null; const d0 = best[0], face = near.filter((t) => [0, 1, 2].every((k) => Math.abs(D(t, k) - d0) < 0.006)), stick = near.filter((t) => [0, 1, 2].some((k) => D(t, k) > d0 + 0.008));
        const inside = (t, u, v) => { let p = 0, m = 0; for (let k = 0; k < 3; k++) { const q = (k + 1) % 3, c = (U(t, q) - U(t, k)) * (v - V(t, k)) - (V(t, q) - V(t, k)) * (u - U(t, k)); if (c > 1e-9) p++; if (c < -1e-9) m++; } return !(p && m); };
        const col = (u) => { for (const v of [0.92, 1.3, 1.7, 2.06]) if (!face.some((t) => inside(t, u, v))) return false; for (const t of stick) { let u0 = 1e9, u1 = -1e9; for (let k = 0; k < 3; k++) { u0 = Math.min(u0, U(t, k)); u1 = Math.max(u1, U(t, k)); } if (u > u0 - 0.05 && u < u1 + 0.05) return false; } const q = horiz ? [u, plane0 + s * (d0 + 0.62)] : [plane0 + s * (d0 + 0.62), u]; if (!W.free(q[0], q[1], f)) return false; return !(fish && fish.f === f && Math.hypot((horiz ? u : plane0) - fish.x, (horiz ? plane0 : u) - fish.z) < fish.w / 2 + 0.12); };
        return { horiz, plane: plane0 + s * d0, s, lo, hi, col };
      }
      const list = [];
      rooms.forEach((L, f) => L.forEach((R) => { if (R.out) return; const P = R.poly, cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.75) return; const hz = Math.abs(a[1] - b[1]) < 1e-3; if (!hz && Math.abs(a[0] - b[0]) > 1e-3) return; list.push({ f, t: R.t, a, b, inn: hz ? [0, Math.sign(cz - a[1])] : [Math.sign(cx - a[0]), 0] }); }); }));
      const PREF = { trophy: 9, living: 6, entry: 4, hall: 4, lounge: 4, office: 3, library: 3, dining: 2.5, game: 2, hobby: 2, display: 5, master: 1 };
      if (spot) { // בודקים את מה שכתוב בקובץ
        const X = O.y0 != null ? spot : spot, w = list.find((q) => q.f === X.f && q.t === X.room && (Math.abs(q.a[1] - q.b[1]) < 1e-3) === (X.nz !== 0) && (X.nz !== 0 ? q.inn[1] === X.nz && Math.abs(q.a[1] - X.z) < 0.25 : q.inn[0] === X.nx && Math.abs(q.a[0] - X.x) < 0.25)); if (!w) return { bad: 'אין קיר כזה' };
        const I = wallInfo(w.f, w.a, w.b, w.inn); if (!I) return { bad: 'אין קיר' }; const c = I.horiz ? X.x : X.z, no = []; for (let u = c - X.w / 2 + 0.02; u <= c + X.w / 2 - 0.02; u += 0.08) if (!I.col(u)) no.push(+(u - c).toFixed(2)); return { bad: no.length ? 'חסום ב-' + no.slice(0, 6).join(', ') : Math.abs(I.plane - (I.horiz ? X.z : X.x)) > 0.012 ? 'הקיר זז' : null };
      }
      let best = null;
      for (const q of list) { const p = PREF[q.t]; if (!p) continue; const I = wallInfo(q.f, q.a, q.b, q.inn); if (!I) continue; let from = null; const end = (u) => { if (from != null) { const w = Math.min(1.7, u - from - 0.06); if (w >= 0.62) { const sc = p + Math.min(w, 1.3) * 4 - q.f * (q.t === 'trophy' ? 0 : 1.5); if (!best || sc > best.sc) { const c = (from + u) / 2; best = { sc, f: q.f, room: q.t, x: I.horiz ? c : I.plane, z: I.horiz ? I.plane : c, nx: I.horiz ? 0 : I.s, nz: I.horiz ? I.s : 0, w }; } } } from = null; }; for (let u = I.lo + 0.03; u < I.hi; u += 0.05) { if (I.col(u)) { if (from == null) from = u; } else end(u - 0.05); } end(I.hi - 0.03); }
      return { best };
    }, { n, spot: !WRITE && cur ? cur.levels[n] : null });
    if (WRITE) { ok(`רמה ${n}: נמצא קיר`, !!r.best, r.err || (r.best && `${r.best.room}, קומה ${r.best.f}, רוחב ${r.best.w.toFixed(2)}`)); if (r.best) { const b = r.best, q = (v) => Math.round(v * 1000) / 1000; out[n] = { f: b.f, room: b.room, x: q(b.x), z: q(b.z), nx: b.nx, nz: b.nz, w: Math.round(b.w * 100) / 100 }; } }
    else ok(`רמה ${n}: הקיר של המדף פנוי, ויש איפה לעמוד`, r.bad === null, r.err || r.bad || '');
  }
  if (WRITE && !bad) { fs.writeFileSync(FILE, `{\n  "note": "איפה עומד מדף הגביעים (systems/goals/shelf.js) בכל רמת פנים של בית השחקן: קומה, חדר, נקודה על הקיר בעולם (המרכז), הכיוון פנימה ורוחב. מי שמזיז רהיטים או תמונות: node tests/goals/shelf_spots.mjs --write, או לשנות כאן ביד ולבדוק בלי הארגומנט.",\n  "levels": {\n${Object.entries(out).map(([k, v]) => `    "${k}": ${JSON.stringify(v)}`).join(',\n')}\n  }\n}\n`); }
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 600)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
