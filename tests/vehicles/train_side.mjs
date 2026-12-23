// רכב השחקן נוסע אל הצד של רכבת: הרכבת היא קיר (קודם עברו דרכה). node tests/vehicles/train_side.mjs [--no-build] · TC3D_DIST
import { spawnSync } from 'node:child_process';
import { start, ROOT } from '../qa/world/lib.mjs';
if (!process.argv.includes('--no-build')) spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
let n = 0, bad = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name} — ${JSON.stringify(info)}`); };
const g = await start({ view: [480, 270] });
try {
  const r = await g.ev(async () => {
    const T = window.__TC3D, V = T.api('vehicles'), W = T.api('world'), Tr = T.api('traffic'), P = T.api('player');
    Tr.setDensity(0);
    // קרון על הקרקע, עם צד פתוח ושטוח
    let pick = null;
    for (let k = 0; k < 160 && !pick; k++) {
      T.stepOnly(30); const all = []; Tr.trainsNear(2000, 2000, 6000, all);
      for (const w of all) {
        if (Math.abs(w.y - W.heightAt(w.x, w.z)) > 1.4) continue;
        for (const sd of [1, -1]) {
          const rx = Math.cos(w.heading) * sd, rz = Math.sin(w.heading) * sd; let c = 0;
          for (let d = 3; d <= 16; d++) { const x = w.x + rx * d, z = w.z + rz * d; c = Math.max(c, Math.abs(W.heightAt(x, z) - W.heightAt(w.x, w.z)), W.isWater(x, z) || T.api('city').collidersNear(x, z, 1.5).length ? 9 : 0); }
          if (c < 1.2) { pick = { w, rx, rz, sd }; break; }
        }
        if (pick) break;
      }
    }
    if (!pick) return null;
    const { w, rx, rz } = pick, vid = P.vehicle(), h = Math.atan2(-rx, rz); // אל הרכבת
    // פוגעים באמצע הרכבת: מקדימים לפי מהירותה
    const lead = (w.v || 0) * 1.2, fx = Math.sin(w.heading), fz = -Math.cos(w.heading);
    V.teleport(vid, { x: w.x + rx * 12 + fx * lead, z: w.z + rz * 12 + fz * lead, heading: h }); T.stepOnly(2);
    return { vid, w, rx, rz, h, v: w.v };
  });
  ok('נמצא קרון על הקרקע עם צד פתוח', !!r, r && { x: Math.round(r.w.x), z: Math.round(r.w.z), v: r.v });
  if (r) {
    await g.page.keyboard.down('KeyW');
    let min = 99, hit = 0, nan = false;
    for (let i = 0; i < 50; i++) {
      await g.step(4);
      const q = await g.ev((r) => { const T = window.__TC3D, v = T.api('vehicles').get(r.vid), a = []; T.api('traffic').trainsNear(v.x, v.z, 30, a);
        let pen = 0; for (const w of a) { const dx = v.x - w.x, dz = v.z - w.z, c = Math.cos(w.heading), s = Math.sin(w.heading), lx = Math.abs(dx * c + dz * s), lz = Math.abs(-dx * s + dz * c); if (lx < w.w / 2 && lz < w.len / 2) pen = Math.max(pen, w.w / 2 - lx); }
        return { side: (v.x - r.w.x) * r.rx + (v.z - r.w.z) * r.rz, pen, kmh: v.kmh, hit: T.events(60).some((e) => e.type === 'vehicle:collision' && e.payload.vid === r.vid && e.payload.other === 'train'), y: v.y }; }, r);
      min = Math.min(min, q.side); hit = hit || q.hit; if (!Number.isFinite(q.y)) nan = true;
      if (q.pen > 0) { ok('מרכז הרכב לא נכנס לקרון', false, q); break; }
    }
    await g.page.keyboard.up('KeyW'); await g.shot('train_side');
    ok('הרכב נעצר בצד הרכבת ולא עבר דרכה', min > 0 && !nan, { min: +min.toFixed(2), hit });
    ok('נשלח אירוע פגיעה ברכבת', !!hit, hit);
  }
  ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 2));
} catch (e) { bad++; console.log('✗ נפל', e.stack); }
await g.end();
console.log(`${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
