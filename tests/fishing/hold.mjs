#!/usr/bin/env node
// יוסף מחזיק דגים בכל הגדלים: צילום מלפנים ומהצד, ובדיקה שהדג לא נכנס לגוף ושהכפות נוגעות בו. TC3D_DIST=<בניית vite.demo> node tests/fishing/hold.mjs <פלט> [--ids FS-SE-01:18,...] [--tod 12]
import fs from 'node:fs'; import path from 'node:path'; import { launch, open } from './kit.mjs';
const OUT = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }; fs.mkdirSync(OUT, { recursive: true });
const LIST = arg('--ids', 'FS-SE-01:18,FS-SE-09:28,FS-LK-02:40,FS-SE-13:42,FS-SE-04:65,FS-LK-01:81,FS-LK-06:95,FS-SE-14:36,FS-SE-05:115,FS-LK-09:160,FS-SE-06:190,FS-SE-08:290').split(',').map((s) => s.split(':'));
const L = await launch(), g = await open(L, { quality: arg('--q', 'low'), tod: +arg('--tod', 12), w: 640, h: 480 }); let bad = 0;
await g.at(1245.9, 1017, -Math.PI / 2); await g.page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' });
await g.page.evaluate(async () => { const T = window.__TC3D, [F, , P] = await window.__fish(), R = T.api('render'), S = R.scene(); await F.setup({ api: (i) => T.api(i), test: true, warn: console.warn }); Object.assign(window, { F, P, rig: P.createRig(), out: {}, t: 0, fish: null }); rig.show = 1; T.api('player').setAction('custom', { pose: (p, e, t) => P.fishingPose(rig, p, e, t) }); });
for (let i = 0; i < 3; i++) await g.step(1, true); // התנוחה מתייצבת
for (const [id, len] of LIST) for (const view of ['front', 'side']) {
  const r = await g.page.evaluate(([id, len, view]) => {
    const T = window.__TC3D, R = T.api('render'), root = R.scene().getObjectByName('yosef-root'), pos = T.api('player').position(); if (window.fish) fish.dispose(); fish = F.fishMesh(id, +len); R.add(fish.group);
    const L = fish.len, d = 1.9 + Math.max(0, L - 0.6) * 0.75, h = pos.heading != null ? pos.heading : -Math.PI / 2, s = Math.sin(h), c = -Math.cos(h), rx = -c, rz = s, y = pos.y, k = view === 'front' ? [0.35, 1] : [1, 0.12];
    const n = view === 'front' ? 50 : 20; for (let i = 0; i < n; i++) { t += 1 / 60; fish.hold(t, 0.35); P.fishPlace(rig, fish, out); T.engine.loop.step(1, false); }
    R.setCameraOverride({ x: pos.x + s * d * k[1] + rx * d * k[0], y: y + 1.45, z: pos.z + c * d * k[1] + rz * d * k[0], lx: pos.x + s * 0.2, ly: y + 1.08, lz: pos.z + c * 0.2, fov: view === 'front' ? 48 : 40 });
    T.engine.loop.step(1, true); root.updateMatrixWorld(true); const v = fish.group.position.set(out.x, out.y, out.z).applyMatrix4(root.matrixWorld); void v; fish.group.rotation.set(out.pitch, out.yaw - h, out.roll, 'YXZ'); T.engine.loop.step(0, true);
    // הידיים מול הבטן: המקום של עצם כף היד בעולם
    const inv = root.matrixWorld.clone().invert(), H = {}; root.traverse((o) => { if (o.isBone && /^hand[LR]$/i.test(o.name)) { const q = o.getWorldPosition(new o.position.constructor()).applyMatrix4(inv); H[o.name] = [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)]; } });
    return { k: rig.fishK, fz: +rig.fz.toFixed(2), back: +(rig.fz + fish.girth.side).toFixed(2), want: [rig.h0x, rig.h0y, rig.h1x, rig.h1y].map((q) => +q.toFixed(2)), H };
  }, [id, len, view]);
  if (view === 'front') { const miss = Math.max(...Object.entries(r.H).filter(([k]) => r.k || /R$/i.test(k)).map(([k, q]) => Math.abs(q[1] + (r.k === 3 ? -0.035 : 0.03) - (/R$/i.test(k) ? r.want[3] : r.want[1])))); const okB = r.back < -0.15; if (!okB || miss > 0.07) bad++; console.log(okB && miss <= 0.07 ? '✓' : '✗', id, len, JSON.stringify(r), 'סטיית כף', miss.toFixed(3)); }
  await g.page.screenshot({ path: path.join(OUT, `${id}_${len}_${view}.jpg`), type: 'jpeg', quality: 85 });
}
if (g.errors.length) console.log('שגיאות', g.errors.slice(0, 3)); await L.close(); process.exit(bad || g.errors.length ? 1 : 0);
