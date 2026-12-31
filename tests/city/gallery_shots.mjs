#!/usr/bin/env node
// צילומי הפנים לגלריה: לכל מקום כמה מצלמות אפשריות, ובוחרים בעין (docs/v2/r9-inside.md).
//   TC3D_DIST=<בנייה> node tests/city/gallery_shots.mjs --out <תיקייה> [--part 1/3] [--list] [מזהה…]      מזהים כמו ברשימה "לאן נוסעים?": room_yeshiva · shop_cafe · up_clocks
//   ‎--cams <קובץ json> — { "מזהה": ["x,y,z,lx,ly,lz[,fov][@חדר]", …] }: כמה מצלמות מדויקות לכל מקום
//   ‎--pick <קובץ json> — { "מזהה": "l" או מצלמה מדויקת }: מצלם רק את הזווית שנבחרה, ישר לשם הסופי (<מזהה>.jpg)
//   ‎--cam "x,y,z,lx,ly,lz[,fov][@חדר]" — מצלמה מדויקת (מ' בתוך המבנה, y מהרצפה) למזהה אחד
import path from 'node:path'; import fs from 'node:fs'; import { chromium } from 'playwright'; import { fileURLToPath } from 'node:url'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const VAL = ['out', 'part', 'cam', 'cams', 'pick', 'tod'], PICK = av.includes('--pick') ? JSON.parse(fs.readFileSync(av[av.indexOf('--pick') + 1], 'utf8')) : null, CAMS = av.includes('--cams') ? JSON.parse(fs.readFileSync(av[av.indexOf('--cams') + 1], 'utf8')) : {}, only = av.filter((a, i) => !a.startsWith('--') && !VAL.includes((av[i - 1] || '').replace(/^--/, ''))), out = opt('out', '/tmp/gallery'), [pn, pk] = opt('part', '1/1').split('/').map(Number); fs.mkdirSync(out, { recursive: true });
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), t0 = Date.now();
const page = await browser.newPage({ viewport: { width: 1320, height: 840 }, deviceScaleFactor: 1 }); page.setDefaultTimeout(240000); let errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(server.url + `?test&nosave&nomenu&rstill&quality=low&rq=medium&tod=${opt('tod', 11)}`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const ids = await page.evaluate(() => {
  const T = window.__TC3D, C = T.api('city'), RM = C.rooms(), z = (t) => new Promise((r) => setTimeout(r, t)); T.api('traffic').setDensity(0); if (T.api('player').mode() === 'drive') { T.api('player').exit(); T.step(20); }
  const up = Object.fromEntries((RM.showcase() || []).map((q) => { const f = q.key !== 'roof' && RM.lobby(+q.lobby.slice(6)).floors().find((k) => k.kind === q.key); return ['up_' + q.key, { ...q, f: f && f.id }]; }));
  const G = (window.__GAL = { T, RM, up, want: null }), take = (n) => !G.want || G.want === n; T.api('player').setHidden(true); // בלי השחקן בתמונות
  const bake = async (j) => { let url = null; const p = T.api('render').bake({ ...j, inside: true, alive: () => true, grab: () => { const gl = T.api('render').renderer().domElement, c = document.createElement('canvas'); c.width = gl.width; c.height = gl.height; c.getContext('2d').drawImage(gl, 0, 0); url = c.toDataURL('image/jpeg', 0.88); return true; } }); T.render(); await Promise.race([p, z(4000)]); return url; };
  const parse = (s) => { const [a, room] = s.split('@'), n = a.split(',').map(Number); return { cam: { x: n[0], y: n[1], z: n[2], fov: n[6] || 64 }, look: { x: n[3], y: n[4], z: n[5] }, room }; };
  // פינות ואמצעי צלעות של חדר, מביטים אל הצד שממול
  const around = (r, h) => { const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, W = r.x1 - r.x0, D = r.z1 - r.z0, o = []; for (const [n, x, z] of [['sw', r.x0 + 0.55, r.z1 - 0.55], ['se', r.x1 - 0.55, r.z1 - 0.55], ['nw', r.x0 + 0.55, r.z0 + 0.55], ['ne', r.x1 - 0.55, r.z0 + 0.55], ['s', cx, r.z1 - 0.6], ['n', cx, r.z0 + 0.6], ['w', r.x0 + 0.6, cz], ['e', r.x1 - 0.6, cz]]) { const f = Math.min(1, 9 / Math.hypot(cx - x, cz - z)); o.push({ n, cam: { x, y: Math.min(2.5, h - 0.4), z, fov: 64 }, look: { x: x + (cx - x) * f + (cx - x) * 0.2, y: 1.0, z: z + (cz - z) * f + (cz - z) * 0.2 } }); } void W; void D; return o; };
  G.shoot = async (id, cam, want) => { G.want = want;
    const res = { id, pics: {}, info: null }, k = id.slice(id.indexOf('_') + 1), I = C.inside(); if (RM.state() !== 'out') { RM.exit(); T.step(20); } if (I.state() !== 'out') { I.exit(); T.step(20); }
    if (id.startsWith('shop_')) {
      const ok = await I.enter(k); if (!ok) return { ...res, err: 'לא נכנסים' }; T.stepOnly(40); await z(150); T.stepOnly(10); let g = null; T.api('render').scene().traverse((o) => { if (!g && o.isMesh && o.layers.mask === 1 << 8) g = o; }); while (g.parent && g.parent.type !== 'Scene' && g.parent.parent) g = g.parent;
      const st = I.dims(), V3 = g.position.constructor, W = st.W, D = st.D, H = st.H, w = (p) => g.localToWorld(new V3(p.x, p.y, p.z)); res.info = st; const h = Math.min(2.3, H - 0.4), dx = W / 2 - 0.55;
      const L = cam ? cam.map((c, i) => ({ n: 'x' + i, ...parse(c) })) : [['l', -dx, 0.75, W * 0.2, D * 0.62], ['r', dx, 0.75, -W * 0.2, D * 0.62], ['c', st.doorX || 0, 0.7, 0, D * 0.7], ['l2', -dx, D * 0.4, W * 0.25, D * 0.62], ['r2', dx, D * 0.4, -W * 0.25, D * 0.62], ['bl', -dx, D - 0.7, W * 0.2, D * 0.35], ['br', dx, D - 0.7, -W * 0.2, D * 0.35]].map(([n, x, zz, lx, lz]) => ({ n, cam: { x, y: h, z: zz, fov: 64 }, look: { x: lx, y: 1.0, z: lz } }));
      const me = T.api('player').puppetMesh && T.api('player').puppetMesh();
      for (const q of L) { if (!take(q.n)) continue; const a = w(q.cam), b = w(q.look); let mv; res.pics[q.n] = await bake({ objs: [], layer: 8, pose: { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: q.cam.fov, near: 0.08 }, before() { if (me) { mv = me.visible; me.visible = false; } }, after() { if (me) me.visible = mv; } }); }
      I.exit(); T.step(20); return res;
    }
    if (id === 'up_roof') { // גג: סצנת חוץ — מצלמות סביב יוסף, בלי יוסף
      const D = C.decks(), P = T.api('player'), q = up[id]; P.teleport(q.x, q.z, 0); if (!D.open('roof_' + q.lobby.slice(6))) return { ...res, err: 'הגג לא נפתח' }; T.stepOnly(60); const p = P.position(), rd = T.api('render'), cv = rd.renderer().domElement; rd.scene().traverse((o) => { if (/contact/i.test(o.name)) o.visible = false; }); res.info = { name: D.name(), p: { x: p.x, y: p.y, z: p.z }, acts: D.actions().map((a) => a.id) };
      for (let i = 0; i < 8; i++) for (const r of [2, 5]) { if (!take('a' + i + '_' + r)) continue; const a = (i / 8) * Math.PI * 2, c = { x: p.x + Math.sin(a) * r, y: p.y + 2.3, z: p.z - Math.cos(a) * r }; rd.setCameraOverride({ ...c, lx: c.x - Math.sin(a) * 9, ly: p.y + 0.6, lz: c.z + Math.cos(a) * 9, fov: 60 }); T.stepOnly(2); T.render(); const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; o.getContext('2d').drawImage(cv, 0, 0); res.pics['a' + i + '_' + r] = o.toDataURL('image/jpeg', 0.88); }
      rd.setCameraOverride(null); D.close(); T.step(20); return res; }
    const pl = id.startsWith('up_') ? up[id].f : k; if (!pl) return { ...res, err: 'אין קומה' }; if (id.startsWith('up_')) RM.ride(pl, {}); else RM.enter(k, { force: true }); for (let i = 0; i < 3000 && RM.state() !== 'in'; i++) { T.stepOnly(1); await z(10); } if (RM.state() !== 'in') return { ...res, err: RM.err() || 'לא נכנסים' };
    const R = RM.R(); for (let i = 0; i < 300 && RM.stats().waiting; i++) { T.step(1); await z(10); } T.stepOnly(60); if (id === 'up_family') { R.lamp = true; R.power(true); } await z(100); T.stepOnly(20);
    const plan = RM.plan(), here = RM.pos(), P = plan[here.storey]; res.info = { at: here, plan: plan.map((s) => s.id + ': ' + s.rooms.map((r) => `${r.id}(${r.name || ''} ${r.x0.toFixed(1)},${r.z0.toFixed(1)}..${r.x1.toFixed(1)},${r.z1.toFixed(1)})`).join(' ')) };
    if (cam) { let i = 0; for (const c of cam) { const q = parse(c), s = q.room ? plan.find((s) => s.rooms.some((r) => r.id === q.room)) : P; res.pics['x' + i++] = await bake(R.photo({ storey: s.i, room: q.room || undefined, cam: q.cam, look: q.look })); } RM.exit(); T.step(20); return res; }
    // החדר שנכנסים אליו, והסלון / האולם אם הוא חדר אחר
    const rooms = P.rooms.filter((r) => r.id === here.room), big = P.rooms.filter((r) => !rooms.includes(r)).sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0))[0], area = (r) => (r.x1 - r.x0) * (r.z1 - r.z0), liv = P.rooms.find((r) => /סלון|אולם|היכל/.test(r.name || '')); if (liv && !rooms.includes(liv)) rooms.push(liv); else if (big && (!rooms[0] || area(big) > area(rooms[0]) * 1.4)) rooms.push(big);
    let n = 0; for (const r of rooms) { const rr = R.plan.roomOf.get(r.id); for (const q of around(r, (rr && rr.h) || 3)) { if (!take((n ? r.id + '_' : '') + q.n)) continue; if (R.walker.blocked(q.cam.x, q.cam.z, P.i, 0.1) && R.walker.camBlocked && R.walker.camBlocked(q.cam.x, q.cam.z, 0.1, 2.3, P.i)) continue; res.pics[(n ? r.id + '_' : '') + q.n] = await bake(R.photo({ storey: P.i, room: r.id, cam: q.cam, look: q.look })); } n++; }
    RM.exit(); T.step(20); return res;
  };
  const rooms = RM.places().filter((p) => !p.secret && !p.live && !/^lobby_/.test(p.id)).map((p) => 'room_' + p.id), shops = [...new Set(C.inside().open().map((d) => d.brand))].map((b) => 'shop_' + b);
  return rooms.concat(Object.keys(up), shops);
});
if (av.includes('--list')) { console.log(ids.length, ids.join(' ')); } else {
  const L = (only.length ? only : ids).filter((_, i) => i % pk === pn - 1); let k = 0;
  for (const id of L) {
    const s = Date.now(), exact = PICK && /,/.test(PICK[id] || ''); let r; try { r = await page.evaluate(([id, cam, want]) => window.__GAL.shoot(id, cam, want), [id, exact ? [PICK[id]] : opt('cam') ? [opt('cam')] : CAMS[id] || null, PICK && !exact ? PICK[id] || null : null]); } catch (e) { console.log('✗ נפל:', id, e.message.slice(0, 200)); process.exit(1); }
    for (const [n, u] of Object.entries(r.pics)) if (u) fs.writeFileSync(path.join(out, PICK ? id + '.jpg' : `${id}__${n}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
    if (!PICK) fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(r.info ?? null)); console.log(`${++k}/${L.length} ${id}: ${Object.keys(r.pics).length} תמונות, ${((Date.now() - s) / 1000).toFixed(1)} שנ'${r.err ? ' · ✗ ' + r.err : ''}${errs.length ? ' · ' + errs.splice(0).join(' | ').slice(0, 300) : ''}`);
  }
}
console.log('סה"כ', ((Date.now() - t0) / 1000).toFixed(0), "שנ'"); await browser.close(); await server.close(); process.exit(0);
