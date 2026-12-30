#!/usr/bin/env node
// סריקת המצלמה בבית השחקן: בכל רמה, ליד כל נקודת פעולה (4 כיוונים) ובכל פינה של כל חדר (אל הפינה וממנה) — כמה מהמסך מקולקל.
// המצלמה מתייצבת בלי ציור (home.viewSettle), ואז קרניים מהמצלמה נבדקות מול המשולשים עצמם:
//   out — רואים את החוץ שלא דרך חלון · dots — רשת הנקודות של ההסתרה · near — משהו במרחק של פחות מ-0.6 מ' · hid — יוסף מוסתר (קרוב מדי)
//   seen — כמה מהגוף של יוסף נראה (0–1). מקום גרוע: out > 3% או dots > 4% או near > 25%, או שרואים פחות משליש ממנו.
// שימוש: TC3D_DIST=<בנייה> node tests/home/cam_scan.mjs --no-build [--levels=1,2] [--ext=N] [--json=קובץ] [--shots=תיקייה] [--worst=N]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const a = process.argv.find((q) => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const LV = arg('levels', '1,2,3,4,5,6,7,8').split(',').map(Number), EXT = Number(arg('ext', 0)), SHOTS = arg('shots', ''), WORST = Number(arg('worst', 6));
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.setDefaultTimeout(600000);
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
await page.evaluate(() => {
  const T = window.__TC3D, H = T.api('home'), R = T.api('render'); const S = window.SC = {}; let geo = null, V = null;
  const tris = (m, out) => { // משולשים בעולם
    const g = m.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, e = m.matrixWorld.elements, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const j = ix ? ix.getX(i) : i, x = p.getX(j), y = p.getY(j), z = p.getZ(j); a[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; a[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; a[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    out.push(a);
  };
  S.enter = (ext, int) => { if (H.inside && H.inside()) H.exit(); H.setLevels(ext, int); T.step(2); const i = H.info(); T.api('player').teleport(i.door.x, i.door.z, 0); T.step(2); H.enter(); T.step(2); geo = null; S.collect(); return { acts: H.interior().actions, rooms: H.rooms() }; };
  S.collect = () => { geo = { in: {}, gl: {}, leaf: [], ext: [] }; R.scene().updateMatrixWorld(true); R.scene().traverse((o) => { if (!o.isMesh) return; let q = /^house8-interior-f(\d)$/.exec(o.name); if (q) { geo.in[q[1]] = []; tris(o, geo.in[q[1]]); return; } q = /^house8-interior-glass-f(\d)$/.exec(o.name); if (q) { geo.gl[q[1]] = []; if (o.geometry.attributes.position.count) tris(o, geo.gl[q[1]]); } }); for (let p = null, k = 0; k < 1; k++) R.scene().traverse((o) => { if (o.isMesh && /doorleaf|leaf/.test((o.name || '') + (o.parent && o.parent.name))) tris(o, geo.leaf); void p; }); };
  const NX = 40, NY = 24;
  S.look = () => {
    const cam = R.camera(), e = cam.matrixWorld.elements; cam.updateMatrixWorld(true);
    const O = [e[12], e[13], e[14]], X = [e[0], e[1], e[2]], Y = [e[4], e[5], e[6]], F = [-e[8], -e[9], -e[10]], th = Math.tan(cam.fov * Math.PI / 360), tw = th * 16 / 9;
    const st = H.walker(), wx = st.x, wy = st.y, wz = st.z; // החזה (כמו ב-interior_cam)
    const near = new Float32Array(NX * NY).fill(1e9), U = S.occ ? S.occ() : null, Rr = U ? U.R : 0;
    // לכל קרן: רשימת פגיעות [t, סוג]; כל משולש מוקרן אל תיבה במסך
    const hits = Array.from({ length: NX * NY }, () => []);
    const put = (a, type, two) => { for (let i = 0; i < a.length; i += 9) {
      const P = []; let mz = -1e9, zn = 1e9; for (let k = 0; k < 9; k += 3) { const dx = a[i + k] - O[0], dy = a[i + k + 1] - O[1], dz = a[i + k + 2] - O[2], z = dx * F[0] + dy * F[1] + dz * F[2]; P.push([dx * X[0] + dy * X[1] + dz * X[2], dx * Y[0] + dy * Y[1] + dz * Y[2], z]); mz = Math.max(mz, z); zn = Math.min(zn, z); }
      if (mz < 0.08) continue; let x0 = 0, x1 = NX - 1, y0 = 0, y1 = NY - 1;
      if (zn > 0.05) { let a0 = 9, a1 = -9, b0 = 9, b1 = -9; for (const p of P) { const u = p[0] / p[2] / tw, v = p[1] / p[2] / th; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); } if (a0 > 1 || a1 < -1 || b0 > 1 || b1 < -1) continue; x0 = Math.max(0, Math.ceil((a0 + 1) / 2 * NX - 0.5)); x1 = Math.min(NX - 1, Math.floor((a1 + 1) / 2 * NX - 0.5)); y0 = Math.max(0, Math.ceil((b0 + 1) / 2 * NY - 0.5)); y1 = Math.min(NY - 1, Math.floor((b1 + 1) / 2 * NY - 0.5)); }
      if (x0 > x1 || y0 > y1) continue;
      const [A, B, C] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], dn = n[0] * A[0] + n[1] * A[1] + n[2] * A[2];
      for (let j = y0; j <= y1; j++) for (let ii = x0; ii <= x1; ii++) {
        const d = [((ii + 0.5) / NX * 2 - 1) * tw, ((j + 0.5) / NY * 2 - 1) * th, 1], q = n[0] * d[0] + n[1] * d[1] + n[2]; if (Math.abs(q) < 1e-12) continue; const t = dn / q; if (t < 0.08) continue; const front = q > 0; void front;
        // המרחב הזה הפוך ידנית (z קדימה), לכן פנים קדמיות = q > 0
        if (!two && !(q > 0)) continue;
        const p = [d[0] * t - A[0], d[1] * t - A[1], t - A[2]], c1 = e1[0] * e1[0] + e1[1] * e1[1] + e1[2] * e1[2], c2 = e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2], c3 = e2[0] * e2[0] + e2[1] * e2[1] + e2[2] * e2[2], p1 = p[0] * e1[0] + p[1] * e1[1] + p[2] * e1[2], p2 = p[0] * e2[0] + p[1] * e2[1] + p[2] * e2[2], D = c1 * c3 - c2 * c2; if (Math.abs(D) < 1e-14) continue; const u = (c3 * p1 - c2 * p2) / D, v = (c1 * p2 - c2 * p1) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        hits[j * NX + ii].push([t, type, d]);
      }
    } };
    const vis = Object.keys(geo.in).filter((f) => { let v = false; R.scene().traverse((o) => { if (o.name === 'house8-interior-f' + f) v = o.parent.visible; }); return v; });
    for (const f of vis) { for (const a of geo.in[f]) put(a, 0, false); for (const a of geo.gl[f] || []) put(a, 1, true); } for (const a of geo.leaf) put(a, 0, true);
    let out = 0, dots = 0, nr = 0, cut = 0; const map = [];
    const bxz = [wx - O[0], wy + 1.2 - O[1], wz - O[2]], Bv = [bxz[0] * X[0] + bxz[1] * X[1] + bxz[2] * X[2], bxz[0] * Y[0] + bxz[1] * Y[1] + bxz[2] * Y[2], bxz[0] * F[0] + bxz[1] * F[1] + bxz[2] * F[2]], ab = Bv[0] ** 2 + Bv[1] ** 2 + Bv[2] ** 2, ss = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
    const occ = (P) => { if (!(Rr > 0)) return 0; const tq = Math.max(0, Math.min(1, (P[0] * Bv[0] + P[1] * Bv[1] + P[2] * Bv[2]) / ab)), r = Rr * ss(0.06, 0.3, tq) * (1 - ss(0.86, 1, tq)), dd = Math.hypot(P[0] - Bv[0] * tq, P[1] - Bv[1] * tq, P[2] - Bv[2] * tq); return dd < r * 0.62 ? 2 : dd < r ? 1 : 0; };
    for (let j = NY - 1; j >= 0; j--) { let row = ''; for (let i = 0; i < NX; i++) {
      const L = hits[j * NX + i].sort((a, b) => a[0] - b[0]); let win = false, dot = false, was = false, c = null;
      for (const h of L) { if (h[1] === 1) { win = true; continue; } const o = occ([h[2][0] * h[0], h[2][1] * h[0], h[0]]); if (o) { was = true; if (o === 1) dot = true; continue; } c = h; break; }
      let ch = '.'; if (!c && !win) { out++; ch = 'X'; } else if (dot) ch = ':'; else if (c && c[0] < 0.6) { nr++; ch = '#'; } if (dot) dots++; if (was) cut++; near[j * NX + i] = c ? c[0] : 1e9; row += ch; } map.push(row); }
    // כמה מהגוף נראה: 12 נקודות על יוסף
    let seen = 0, nb = 0; for (const h of [0.35, 0.8, 1.2, 1.6]) for (const s of [-0.15, 0, 0.15]) { const v = [wx + X[0] * s - O[0], wy + h - O[1], wz + X[2] * s - O[2]], z = v[0] * F[0] + v[1] * F[1] + v[2] * F[2], u = (v[0] * X[0] + v[1] * X[1] + v[2] * X[2]) / z / tw, w = (v[0] * Y[0] + v[1] * Y[1] + v[2] * Y[2]) / z / th; nb++; if (z < 0.1 || Math.abs(u) > 1 || Math.abs(w) > 1) continue; const c = Math.floor((w + 1) / 2 * NY) * NX + Math.floor((u + 1) / 2 * NX); if (near[c] > z - 0.3) seen++; }
    const N = NX * NY; return { out: out / N, dots: dots / N, near: nr / N, cut: cut / N, seen: seen / nb, map };
  };
  S.at = (x, z, yaw, f) => { if (!H.walkTo(x, z, yaw, f)) return null; const d = H.viewSettle(1.6), o = H.viewOcc ? H.viewOcc() : { R: 0.5 }; S.occ = () => o; const cam = R.camera(), ov = d.cam, og = H.home8 ? 0 : 0; void og; void ov; T.stepOnly(0); return { ...S.look(), dist: d.dist, body: d.body, blocked: d.blocked, y: d.cam.y - d.floor, cam: [cam.position.x, cam.position.y, cam.position.z] }; };
});
const inP = (r, x, z) => { const X = r.poly.map((p) => p[0]), Z = r.poly.map((p) => p[1]); return x > Math.min(...X) && x < Math.max(...X) && z > Math.min(...Z) && z < Math.max(...Z); };
const r2 = (v) => Math.round(v * 1000) / 10, all = [];
const bad = (r) => (r.out > 0.03 ? 3 : 0) + (r.dots > 0.04 ? 2 : 0) + (r.near > 0.25 ? 2 : 0) + (r.body && r.seen < 0.34 ? 1 : 0);
for (const lv of LV) {
  const { acts, rooms } = await page.evaluate(([e, i]) => window.SC.enter(e, i), [EXT || lv, lv]);
  const poses = [];
  for (const a of acts) { if (a.act === 'exit') continue; for (let q = 0; q < 4; q++) poses.push({ n: a.k + ' ' + a.label, x: a.x, z: a.z, f: a.f, yaw: q * Math.PI / 2 }); }
  rooms.forEach((L, f) => L.forEach((r) => { const x0 = Math.min(...r.poly.map((p) => p[0])), x1 = Math.max(...r.poly.map((p) => p[0])), z0 = Math.min(...r.poly.map((p) => p[1])), z1 = Math.max(...r.poly.map((p) => p[1])); for (const [x, z, s, c] of [[x0 + 0.7, z0 + 0.7, 1, -1], [x1 - 0.7, z0 + 0.7, -1, -1], [x1 - 0.7, z1 - 0.7, -1, 1], [x0 + 0.7, z1 - 0.7, 1, 1]]) for (const k of [0, Math.PI]) poses.push({ n: 'פינה ' + r.t, x, z, f, yaw: Math.atan2(s, c) + k }); }));
  for (const p of poses) if (rooms[p.f].some((r) => r.out && inP(r, p.x, p.z))) p.open = 1; // מרפסת: שם החוץ הוא המראה עצמו
  const rs = []; const t0 = Date.now();
  for (let i = 0; i < poses.length; i += 12) rs.push(...await page.evaluate((P) => P.map((p) => { const r = window.SC.at(p.x, p.z, p.yaw, p.f); if (r) delete r.map; if (r && p.open) r.out = 0; return r && { ...p, ...r }; }), poses.slice(i, i + 12)));
  const R = rs.filter(Boolean).map((r) => ({ lv, ...r, bad: bad(r) })); all.push(...R);
  const m = (k) => r2(R.reduce((s, r) => s + r[k], 0) / R.length), mx = (k) => r2(Math.max(...R.map((r) => r[k])));
  console.log(`רמה ${lv}: ${R.length} מבטים, גרועים ${R.filter((r) => r.bad).length} · חוץ ${m('out')}% (עד ${mx('out')}%) · נקודות ${m('dots')}% (עד ${mx('dots')}%) · קרוב ${m('near')}% (עד ${mx('near')}%) · יוסף מוסתר ${R.filter((r) => !r.body).length} · נראה ${m('seen')}% · מרחק ${(R.reduce((s, r) => s + r.dist, 0) / R.length).toFixed(2)} מ' · ${Math.round((Date.now() - t0) / 1000)} שנ'`);
  R.sort((a, b) => b.bad - a.bad || b.out + b.dots + b.near - a.out - a.dots - a.near);
  for (const [i, r] of R.slice(0, WORST).entries()) if (r.bad) {
    console.log(`   ${r.n} (קומה ${r.f + 1}, ${Math.round(r.yaw * 57.3)}°): חוץ ${r2(r.out)} נקודות ${r2(r.dots)} קרוב ${r2(r.near)} נראה ${r2(r.seen)} מרחק ${r.dist} ${r.body ? '' : 'מוסתר'}`);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); const mp = await page.evaluate((p) => { const q = window.SC.at(p.x, p.z, p.yaw, p.f); window.__TC3D.render(); return q ? q.map : []; }, r); await page.screenshot({ path: path.join(SHOTS, `L${lv}_${i}.png`) }); fs.writeFileSync(path.join(SHOTS, `L${lv}_${i}.txt`), mp.join('\n')); }
  }
}
if (arg('json', '')) fs.writeFileSync(arg('json'), JSON.stringify(all.map((r) => ({ ...r, map: undefined }))));
console.log(`סך הכול: ${all.length} מבטים, גרועים ${all.filter((r) => r.bad).length}${errors.length ? ' · שגיאות: ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close(); server.close && server.close(); process.exit(errors.length || (process.argv.includes('--strict') && all.some((r) => r.bad)) ? 1 : 0);
