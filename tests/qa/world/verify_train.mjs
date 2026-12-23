// רכבת נוסעת פוגעת ברכב השחקן: מלפנים (רכב עומד על הפסים), מהצד (נוסעים אל דופן של רכבת בתנועה), ושפשוף בקצה.
import { start } from './lib.mjs';
const g = await start({ view: [640, 360], query: 'nosave&nomenu&tod=12' });
await g.ev(() => {
  const T = window.__TC3D, W = T.api('world'), Tr = T.api('traffic');
  Tr.setDensity(0);
  window.__front = (minV) => {
    for (let k = 0; k < 400; k++) {
      T.stepOnly(30); const all = []; Tr.trainsNear(2000, 2000, 9000, all);
      for (const w of all) {
        if ((w.v || 0) < minV || Math.abs(w.y - W.heightAt(w.x, w.z)) > 1.2) continue;
        const fx = Math.sin(w.heading), fz = -Math.cos(w.heading);
        if (all.some((o) => o !== w && Math.hypot(o.x - w.x, o.z - w.z) < 40 && (o.x - w.x) * fx + (o.z - w.z) * fz > 2)) continue; // לא הקרון הראשון
        // המסילה קדימה ובצדדים שטוחה ופנויה
        let good = true;
        for (const d of [10, 20, 30, 40]) for (const s of [-12, -6, 0, 6, 12]) {
          const x = w.x + fx * d - fz * s, z = w.z + fz * d + fx * s;
          if (W.isWater(x, z) || Math.abs(W.heightAt(x, z) - W.heightAt(w.x, w.z)) > 1.5 || T.api('city').collidersNear(x, z, 1.5).length) good = false;
        }
        if (good) return { x: w.x, z: w.z, h: w.heading, v: w.v, len: w.len, w: w.w };
      }
    }
    return null;
  };
});
const run = async (kind) => {
  const r = await g.ev((kind) => {
    const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player');
    const w = window.__front(8); if (!w) return null;
    const vid = P.vehicle(), fx = Math.sin(w.h), fz = -Math.cos(w.h), rx = Math.cos(w.h), rz = Math.sin(w.h);
    V.repair && V.repair(vid);
    let x, z, h;
    if (kind === 'front') { x = w.x + fx * (w.len / 2 + 9); z = w.z + fz * (w.len / 2 + 9); h = w.h + Math.PI / 2; }
    else if (kind === 'along') { x = w.x + fx * (w.len / 2 + 9) + rx * (w.w / 2 + 0.3); z = w.z + fz * (w.len / 2 + 9) + rz * (w.w / 2 + 0.3); h = w.h + Math.PI; }
    else { const lead = w.v * 0.9 - w.len / 2; x = w.x + rx * 9 + fx * lead; z = w.z + rz * 9 + fz * lead; h = Math.atan2(-rx, rz); }
    V.teleport(vid, { x, z, heading: (h + 6.2831853) % 6.2831853 }); T.stepOnly(2);
    window.__r = { vid, x0: x, z0: z };
    return { vid, ...w };
  }, kind);
  if (!r) { console.log(kind, 'לא נמצאה רכבת'); return; }
  if (kind === 'side') await g.page.keyboard.down('KeyW');
  const m = { kind, v: +r.v.toFixed(1), maxSpd: 0, maxUp: 0, maxPen: 0, penSteps: 0, nan: false, moved: 0, hits: 0, y0: null };
  for (let i = 0; i < 90; i++) {
    await g.step(3);
    const q = await g.ev(() => {
      const T = window.__TC3D, v = T.api('vehicles').get(window.__r.vid), a = []; T.api('traffic').trainsNear(v.x, v.z, 30, a);
      let pen = 0; for (const w of a) { const dx = v.x - w.x, dz = v.z - w.z, c = Math.cos(w.heading), s = Math.sin(w.heading), lx = Math.abs(dx * c + dz * s), lz = Math.abs(-dx * s + dz * c); if (lx < w.w / 2 && lz < w.len / 2) pen = Math.max(pen, Math.min(w.w / 2 - lx, w.len / 2 - lz)); }
      return { x: v.x, y: v.y, z: v.z, kmh: v.kmh, hp: v.health ?? v.hp, pen, gy: T.api('world').heightAt(v.x, v.z), moved: Math.hypot(v.x - window.__r.x0, v.z - window.__r.z0), hit: T.events(80).filter((e) => e.type === 'vehicle:collision' && e.payload.other === 'train').length };
    });
    if (![q.x, q.y, q.z, q.kmh].every(Number.isFinite)) m.nan = true;
    m.maxSpd = Math.max(m.maxSpd, Math.abs(q.kmh)); m.maxUp = Math.max(m.maxUp, q.y - q.gy); m.maxPen = Math.max(m.maxPen, q.pen); if (q.pen > 0.3) m.penSteps++; m.moved = q.moved; m.hits = Math.max(m.hits, q.hit); m.hp = q.hp;
    if (i === 14 || i === 28) await g.shot(`train_${kind}_${i}`);
  }
  if (kind === 'side') await g.page.keyboard.up('KeyW');
  // אחרי: אפשר לנהוג?
  const a = await g.ev(() => { const v = window.__TC3D.api('vehicles').get(window.__r.vid); return { x: v.x, z: v.z }; });
  await g.hold('KeyS', 150);
  const b = await g.ev(() => { const v = window.__TC3D.api('vehicles').get(window.__r.vid); return { x: v.x, z: v.z, kmh: v.kmh }; });
  m.driveAfter = +Math.hypot(b.x - a.x, b.z - a.z).toFixed(1);
  for (const k of ['maxSpd', 'maxUp', 'maxPen', 'moved']) m[k] = +m[k].toFixed(2);
  console.log(JSON.stringify(m));
};
for (const k of ['front', 'front', 'side', 'side', 'along']) await run(k);
console.log('errors', g.errors.slice(0, 3));
await g.end();
