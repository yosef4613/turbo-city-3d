#!/usr/bin/env node
// הספארי / החווה והאלבום יחד (איחוד 3.3): r8-safari ו-r8-herd נותנים photoList / photoShape, ו-r8-goals את השורות.
// לכל עמוד: הוא מופיע, יש לו צללית, ויש מאיפה לצלם את החיה. המצלמה פונה אל החיה (העדר מצויר רק כשרואים אותו).
//   TC3D_DIST=<בנייה> node tests/safari/album.mjs [--api=safari|farm]
import { launch, open } from '../ui/lib/menus_kit.mjs';
import { farmW } from '../../src/shared/farm.js';
const API = (process.argv.find((a) => a.startsWith('--api=')) || '--api=safari').slice(6);
let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { q: '&goals', size: { width: 400, height: 240 } }), errs = []; G.page.on('pageerror', (e) => errs.push(e.message));
  const ids = await G.ev((api) => window.__TC3D.api('goals').album().pages().filter((p) => p.find && p.find.api === api).map((p) => p.id), API);
  ok(`עמודי ${API} מופיעים באלבום גם מרחוק`, ids.length >= 5, `${ids.length}: ${ids.join(', ')}`);
  const o = farmW(0, 0), u1 = farmW(1, 0), v1 = farmW(0, 1), FR = [o[0], o[1], u1[0] - o[0], u1[1] - o[1], v1[0] - o[0], v1[1] - o[1]];
  if (API === 'farm') await G.ev(([x, z]) => { window.__TC3D.api('player').teleport(x, z, 0); window.__TC3D.step(60); window.__TC3D.render(); }, farmW(30, 150));
  const R = await G.ev(async ({ api, F }) => {
    const T = window.__TC3D, W = T.api('world'), S = T.api(api), P = T.api('player'), Rn = T.api('render'), Al = T.api('goals').album(), tan = Math.tan((25 * Math.PI) / 180), out = [];
    const all = () => (api === 'farm' ? S.herd().sim.list.filter((a) => !a.hide).map((a) => ({ kind: a.k, x: F[0] + a.u * F[2] + a.v * F[4], z: F[1] + a.u * F[3] + a.v * F[5], y: a.y })) : S.animals() || []);
    for (const p of Al.pages().filter((q) => q.find && q.find.api === api)) {
      const kinds = [].concat(p.find.kind || []); let best = 0, at = null, why = 'אין חיה כזאת', n = 0;
      const first = all().find((a) => kinds.includes(a.kind)); if (!first) { out.push({ id: p.id, best, n, why }); continue; }
      P.teleport(first.x + 9, first.z + 9, 0); T.step(30); await new Promise((r) => setTimeout(r, 150));
      const aim = all().find((a) => kinds.includes(a.kind)) || first, g = W.heightAt(aim.x, aim.z) || 0;
      Rn.setCameraOverride({ x: aim.x + 7, y: g + 3, z: aim.z + 7, lx: aim.x, ly: g + 0.6, lz: aim.z, fov: 62 }); T.render(); T.render();
      const list = (S.photoList(aim.x, aim.z, 150) || []).filter((a) => kinds.includes(a.kind)); n = list.length; if (!n) why = 'photoList ריק';
      for (const a of list.slice(0, 5)) for (const d of [2.5, 5, 8, 13, 20]) for (let i = 0; i < 8; i++) {
        const b = (i / 8) * 6.2832, x = a.x + Math.sin(b) * d, z = a.z + Math.cos(b) * d, y = (W.heightAt(x, z) || 0) + 1.62, v = { x, y, z, yaw: Math.atan2(a.x - x, -(a.z - z)), pitch: Math.atan2(a.y + (a.h || 1) * 0.5 - y, d), tan, asp: 1.86, inside: false };
        const r = Al.look(v).find((e) => e.page.id === p.id); if (r && r.g > best) { best = r.g; at = [Math.round(x), Math.round(z)]; } else if (r && !best) why = r.why;
      }
      let shape = !!p.shape; if (p.shape && p.shape.api) { const q = T.api(p.shape.api).photoShape(p.shape.kind); shape = typeof q === 'string' || !!(q && q.attributes && q.attributes.position.count > 20); if (q && q.dispose) q.dispose(); }
      out.push({ id: p.id, best, n, at, why, shape });
    } Rn.setCameraOverride(null); return out;
  }, { api: API, F: FR });
  for (const r of R) ok(`"${r.id}": אפשר לצלם, ויש צללית`, r.best >= 2 && r.shape, `ציון ${r.best}, ${r.n} קרובות${r.at ? ', למשל ' + r.at : ''}${r.best < 2 ? ' · ' + r.why : ''}${r.shape ? '' : ' · אין צללית'}`);
  ok('בלי שגיאות', !errs.length, errs.join(' | ').slice(0, 200));
} catch (e) { ok('הבדיקה רצה', false, String(e.message || e).slice(0, 300)); }
console.log(`${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
