// הנעליים על הרצפה, בכל העיר: ליד כל נקודת עניין ועל רשת של 0.5 מ' משווים את המשטח האטום שמצויר באמת (כל המשולשים שפונים
// למעלה בסצנה) לגובה שבו יוסף מצויר (קרקע המשחק + city.standLift). משטח גבוה מהנעל ב-3 ס"מ עד 30 ס"מ, בשטח רצוף של 1 מ"ר ומעלה —
// הנעליים שקועות. משטח נמוך מהנעל ב-6 ס"מ — עומדים באוויר.
// שימוש: node tests/player/soles.mjs [--dist=<בנייה>] [--only=id,id] [--r=34] [--part=1/2] [--json=<קובץ>]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { addVolume, volumeFloor } from '../../src/shared/volumes.js';
import { towerVolume } from '../../src/shared/clocktower.js';
import { fortVolume } from '../../src/shared/fortress.js';
// מגדל השעון והמבצר: השחקן עומד שם על הרצפות של shared/volumes.js (player/index.js), לא על קרקע המשחק
addVolume(towerVolume()); addVolume(fortVolume());

const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const s = await serve(opt('dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.exposeFunction('volFloors', (pts) => pts.map(([x, z, g]) => volumeFloor(x, z, g, g)));
await p.goto(s.url + '?test&nomenu&nosave&keep=0');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
const only = opt('only', ''), part = opt('part', ''); // --part=1/3 — שליש מהמקומות, להרצה במקביל
const pois = await p.evaluate(async () => { const w = await (await fetch('./data/world/world.json')).json(); return (Array.isArray(w.poi) ? w.poi : Object.entries(w.poi).map(([id, v]) => ({ id, ...v }))).map((q) => ({ id: q.id, name: q.name, x: q.x, z: q.z })).filter((q) => Number.isFinite(q.x)); });
const list = only ? pois.filter((q) => only.split(',').includes(q.id)) : [...pois];
if (part) { const [i, n] = part.split('/').map(Number); for (let k = list.length - 1; k >= 0; k--) if (k % n !== i - 1) list.splice(k, 1); }
const R = +opt('r', 34), all = [];
for (const q of list) {
  const r = await p.evaluate(async ([q, R]) => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city'), W = T.api('world'), scene = T.api('render').scene();
    if (P.vehicle && P.vehicle()) P.exit(true);
    P.teleport(q.x, q.z, 0); T.step(40); for (let k = 0; k < 40; k++) { await new Promise((f) => setTimeout(f, 25)); T.step(6); if (!C.surfaceReady || (C.surfaceReady(q.x - R, q.z - R) && C.surfaceReady(q.x + R, q.z + R) && k > 6)) break; }
    const st = 0.5, n = Math.round((2 * R) / st), x0 = q.x - R, z0 = q.z - R;
    const foot = new Float32Array(n * n).fill(NaN), top = new Float32Array(n * n).fill(-1e9), who = new Int32Array(n * n).fill(-1), at = [], ix0 = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * st, z = z0 + (j + 0.5) * st;
      if (W.isWater(x, z) || (C.buildingAt && C.buildingAt(x, z))) continue;
      let g = W.raycastGround(x, z); if (!Number.isFinite(g)) g = W.heightAt(x, z);
      if (Number.isFinite(g)) { foot[j * n + i] = g + (C.standLift(x, z) || 0); at.push([x, z, g]); ix0.push(j * n + i); }
    }
    (await window.volFloors(at)).forEach((h, k) => { if (h - at[k][2] >= 0.05) foot[ix0[k]] = h; }); // כמו player/surface.js: על רצפה כזו בלי הרמה
    const names = [], A = [0, 0, 0], B = [0, 0, 0], D = [0, 0, 0];
    const skip = /player|npc|ped|veh|car|sky|water|fx|shadow|contact|decal|rain|cloud|bird|tree|veg|grass|leaf|bush|flower/i;
    const tri = (e, pos, a, c, d, id) => {
      const get = (o, i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); o[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; };
      get(A, a); get(B, c); get(D, d);
      const mnx = Math.min(A[0], B[0], D[0]), mxx = Math.max(A[0], B[0], D[0]), mnz = Math.min(A[2], B[2], D[2]), mxz = Math.max(A[2], B[2], D[2]);
      if (mxx < x0 || mnx > x0 + 2 * R || mxz < z0 || mnz > z0 + 2 * R) return;
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz);
      if (L < 1e-9 || Math.abs(ny) / L < 0.8) return;
      const den = ux * vz - uz * vx; if (Math.abs(den) < 1e-9) return;
      const i0 = Math.max(0, Math.ceil((mnx - x0) / st - 0.5)), i1 = Math.min(n - 1, Math.floor((mxx - x0) / st - 0.5)), j0 = Math.max(0, Math.ceil((mnz - z0) / st - 0.5)), j1 = Math.min(n - 1, Math.floor((mxz - z0) / st - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * n + i, f = foot[k]; if (f !== f) continue;
        const px = x0 + (i + 0.5) * st - A[0], pz = z0 + (j + 0.5) * st - A[2];
        const s1 = (px * vz - pz * vx) / den, t1 = (ux * pz - uz * px) / den;
        if (s1 < -1e-6 || t1 < -1e-6 || s1 + t1 > 1 + 1e-6) continue;
        const y = A[1] + s1 * uy + t1 * vy;
        if (y < f + 0.3 && y > top[k]) { top[k] = y; who[k] = id; }
      }
    };
    scene.updateMatrixWorld(true);
    const walk = (o) => {
      if (!o.visible) return;
      const g = o.geometry, m = Array.isArray(o.material) ? o.material[0] : o.material;
      let path = o.name || ''; for (let q = o.parent, c = 0; q && c < 4; q = q.parent, c++) path = (q.name || '') + '/' + path;
      if (g && g.attributes && g.attributes.position && m && !m.transparent && m.depthWrite !== false && !o.isSkinnedMesh && !o.isInstancedMesh && !o.isBatchedMesh && !o.isLine && !o.isPoints && !skip.test(path)) {
        const id = names.push(path + ' [' + (m.name || m.type) + ']') - 1, pos = g.attributes.position, ix = g.index, e = o.matrixWorld.elements;
        const dr = g.drawRange, a0 = dr.start, cnt = Math.min(ix ? ix.count : pos.count, dr.start + dr.count);
        if (pos.array && pos.array.length) for (let i = a0; i + 2 < cnt; i += 3) ix ? tri(e, pos, ix.getX(i), ix.getX(i + 1), ix.getX(i + 2), id) : tri(e, pos, i, i + 1, i + 2, id);
      }
      for (const c of o.children) walk(c);
    };
    walk(scene);
    // שטחים רצופים
    const seen = new Uint8Array(n * n), out = []; let walkN = 0;
    const cls = (k) => { const f = foot[k], t = top[k]; if (f !== f || t < -1e8) return 0; const d = t - f; return d > 0.03 ? 1 : d < -0.06 ? 2 : 0; };
    for (let k = 0; k < n * n; k++) { if (foot[k] === foot[k] && top[k] > -1e8) walkN++; }
    for (let k = 0; k < n * n; k++) {
      const c = cls(k); if (!c || seen[k]) continue;
      const stack = [k]; seen[k] = 1; let m = 0, sum = 0, sx = 0, sz = 0; const by = {};
      while (stack.length) {
        const q2 = stack.pop(), i = q2 % n, j = (q2 - i) / n; m++; sum += top[q2] - foot[q2]; sx += i; sz += j; by[who[q2]] = (by[who[q2]] || 0) + 1;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, d = j + dj; if (a < 0 || d < 0 || a >= n || d >= n) continue; const z = d * n + a; if (!seen[z] && cls(z) === c) { seen[z] = 1; stack.push(z); } }
      }
      if (m < 4) continue;
      const top1 = Object.entries(by).sort((a, d) => d[1] - a[1])[0];
      // דוגמה בתוך השטח (המרכז יכול ליפול מחוצה לו)
      let ex = k; { let bd = 1e9; const cx = sx / m, cz = sz / m; for (let z = 0; z < n * n; z++) if (seen[z] && cls(z) === c) { const d = Math.hypot((z % n) - cx, Math.floor(z / n) - cz); if (d < bd) { bd = d; ex = z; } } }
      out.push({ kind: c === 1 ? 'שקוע' : 'באוויר', m2: m * st * st, cm: Math.round((sum / m) * 100), x: +(x0 + ((ex % n) + 0.5) * st).toFixed(1), z: +(z0 + (Math.floor(ex / n) + 0.5) * st).toFixed(1), mesh: names[top1[0]] });
    }
    return { m2: walkN * st * st, out: out.sort((a, d) => d.m2 - a.m2) };
  }, [q, R]);
  const sunk = r.out.filter((o) => o.kind === 'שקוע').reduce((a, o) => a + o.m2, 0), air = r.out.filter((o) => o.kind === 'באוויר').reduce((a, o) => a + o.m2, 0);
  all.push({ ...q, m2: r.m2, sunk, air, out: r.out });
  console.log(`${sunk > 0.01 * r.m2 || sunk > 25 ? '✗' : '✓'} ${q.id}: שקוע ${Math.round(sunk)} מ"ר · באוויר ${Math.round(air)} מ"ר מתוך ${Math.round(r.m2)}`);
  for (const o of r.out.slice(0, 4)) console.log(`    ${o.kind} ${o.cm} ס"מ · ${o.m2} מ"ר · (${o.x}, ${o.z}) · ${o.mesh}`);
}
if (opt('json', '')) fs.writeFileSync(opt('json', ''), JSON.stringify(all));
await b.close(); await s.close();
if (errs.length) console.log('שגיאות: ' + errs.slice(0, 3).join(' | '));
const bad = all.filter((q) => q.sunk > 0.01 * q.m2 || q.sunk > 25);
console.log(bad.length ? `${bad.length}/${all.length} מקומות עם נעליים שקועות` : `${all.length}/${all.length} עברו`);
process.exit(bad.length ? 1 : 0);
