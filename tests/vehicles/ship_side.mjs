// הסירה של השחקן מול המעבורת: הדופן היא קיר (קודם שטו דרך הסיפון, נראה ב-m19 בדרך חזרה למרינה).
// node tests/vehicles/ship_side.mjs [--no-build] · TC3D_DIST
import { spawnSync } from 'node:child_process';
import { start, ROOT } from '../qa/world/lib.mjs';
if (!process.argv.includes('--no-build')) spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
let n = 0, bad = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name} — ${JSON.stringify(info)}`); };
const g = await start({ view: [480, 270] });
try {
  for (const from of ['side', 'bow', 'still']) {
    const r = await g.ev(async (from) => {
      const T = window.__TC3D, V = T.api('vehicles'), W = T.api('world'), Tr = T.api('traffic'), P = T.api('player');
      const f = Tr.fleet().find((s) => s.name === 'מעבורת האי'); let pick = null;
      for (let k = 0; k < 400 && !pick; k++) { // המעבורת בדרך, עם מים פתוחים מסביב
        T.stepOnly(20); if (f.phases[f.ph].kind !== 'move' || !(f.vs > 4)) continue;
        const s = Math.sin(f.h), c = Math.cos(f.h);
        for (const sd of [1, -1]) { let w = true; for (let d = 0; d <= 60; d += 4) for (const l of [-40, 0, 40, 80]) if (!W.isWater(f.x + c * sd * d + s * l, f.z + s * sd * d - c * l)) w = false; if (w) { pick = sd; break; } }
      }
      if (!pick) return null;
      const s = Math.sin(f.h), c = Math.cos(f.h), sd = pick, B = f.obj.userData.info.B; let x, z, h;
      if (from === 'bow') { x = f.x + s * (f.L / 2 + 45); z = f.z - c * (f.L / 2 + 45); h = f.h + Math.PI; } // ראש בראש
      else if (from === 'still') { x = f.x + s * (f.L / 2 + 20) + c * 2; z = f.z - c * (f.L / 2 + 20) + s * 2; h = f.h + Math.PI / 2; } // עומדים בדרכה
      else { x = f.x + c * sd * (B / 2 + 25) + s * 12; z = f.z + s * sd * (B / 2 + 25) - c * 12; h = Math.atan2(-c * sd, s * sd); }
      // אותה סירה בכל המקרים: בפעם הראשונה נכנסים אליה, ואחר כך רק מעבירים אותה
      let vid = window.__boat;
      if (!vid) { P.exit(true); P.teleport(x, z, h); vid = window.__boat = V.spawn('motorboat', { x, z, heading: h }, { driver: 'none' }); P.enter(vid, true); }
      else V.teleport(vid, { x, z, heading: h });
      T.stepOnly(4);
      return { vid, in: P.vehicle() === vid, driver: V.get(vid).driver, mode: P.mode(), type: V.get(vid).type, L: f.L, B };
    }, from);
    if (!r || !r.in) { ok(from + ': הסירה מול המעבורת', false, r); continue; }
    if (from !== 'still') await g.page.keyboard.down('KeyW');
    let inside = 0, near = 1e9, nan = false, hit = false, last = null;
    for (let i = 0; i < 70; i++) {
      await g.step(5);
      const q = await g.ev((r) => { const T = window.__TC3D, v = T.api('vehicles').get(r.vid), f = T.api('traffic').fleet().find((s) => s.name === 'מעבורת האי'), dx = v.x - f.x, dz = v.z - f.z, c = Math.cos(f.h), s = Math.sin(f.h);
        return { a: Math.abs(dx * c + dz * s), b: dx * s - dz * c, y: v.y, kmh: v.kmh, vs: +f.vs.toFixed(2), hit: T.events(60).some((e) => e.type === 'vehicle:collision' && e.payload.vid === r.vid) }; }, r);
      last = q; hit = hit || q.hit; if (!Number.isFinite(q.a + q.y)) nan = true;
      const hb = q.b < r.L * 0.32 ? 0.5 : 0.5 - 0.22 * (q.b / r.L - 0.32) / 0.18; // חצי הרוחב, צר לכיוון החרטום
      if (q.a < r.B * hb - 0.3 && Math.abs(q.b) < r.L / 2 - 0.3) inside++;
      near = Math.min(near, Math.max(q.a - r.B / 2, Math.abs(q.b) - r.L / 2));
    }
    await g.page.keyboard.up('KeyW'); await g.shot('ship_' + from);
    ok(from + ': מרכז הסירה לא נכנס אל תוך המעבורת', !inside && !nan, { inside, near: +near.toFixed(1), type: r.type, last });
    ok(from + (from === 'still' ? ': האונייה נעצרה לפני הסירה, או הגיעה למגע' : ': הגיעו למגע (הבדיקה באמת בדקה)'), near < 4 || (from === 'still' && last.vs < 1), { vs: last.vs, near: +near.toFixed(1), hit });
  }
  // ראש בראש מול מעבורת בנסיעה: החרטום זורק הצידה (קודם היא דחפה את הסירה לפניה, וגם רוורס לא שחרר ב-15 שנ')
  for (const key of ['KeyW', 'KeyS']) {
    const L = await g.ev(() => { const T = window.__TC3D, F = T.api('traffic').fleet().find((s) => s.name === 'מעבורת האי'); F.ph = F.phases.findIndex((p) => p.kind === 'move'); F.s = 150; T.stepOnly(2); const s = Math.sin(F.h), c = Math.cos(F.h);
      T.api('vehicles').teleport(window.__boat, { x: F.x + s * (F.L / 2 + 4) + c, z: F.z - c * (F.L / 2 + 4) + s, heading: F.h + Math.PI }); return F.L; });
    let free = 0; await g.page.keyboard.down(key);
    for (let i = 1; i <= 10 && !free; i++) { await g.step(60); const q = await g.ev(() => { const T = window.__TC3D, v = T.api('vehicles').get(window.__boat), F = T.api('traffic').fleet().find((s) => s.name === 'מעבורת האי'), dx = v.x - F.x, dz = v.z - F.z, c = Math.cos(F.h), s = Math.sin(F.h); return { a: dx * c + dz * s, b: dx * s - dz * c }; }); if (Math.abs(q.a) > 7.5 || q.b < 0 || q.b > L / 2 + 8) free = i; }
    await g.page.keyboard.up(key); ok('ראש בראש, ' + key + ': הסירה משתחררת מהחרטום', free > 0, { sec: free });
  }
  ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 2));
} catch (e) { bad++; console.log('✗ נפל', e.stack); }
await g.end();
console.log(`${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
