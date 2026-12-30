#!/usr/bin/env node
// הספארי והאלבום יחד (איחוד 3.3): r8-safari נותן photoList / photoShape, ו-r8-goals את השורות. לכל עמוד של הספארי: העמוד מופיע, יש לו צללית, ויש מאיפה לצלם את החיה.
//   TC3D_DIST=<בנייה> node tests/safari/album.mjs
import { launch, open } from '../ui/lib/menus_kit.mjs';
let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { q: '&goals', size: { width: 400, height: 240 } }), errs = []; G.page.on('pageerror', (e) => errs.push(e.message));
  const before = await G.ev(() => window.__TC3D.api('goals').album().pages().filter((p) => p.find && p.find.api === 'safari').map((p) => p.id));
  ok('עמודי הספארי מופיעים באלבום גם מרחוק', before.length >= 5, `${before.length}: ${before.join(', ')}`);
  const R = await G.ev(async () => {
    const T = window.__TC3D, W = T.api('world'), S = T.api('safari'), P = T.api('player'), Al = T.api('goals').album(), tan = Math.tan((25 * Math.PI) / 180), out = [];
    for (const p of Al.pages().filter((q) => q.find && q.find.api === 'safari')) {
      const kinds = [].concat(p.find.kind || []); let best = 0, at = null, why = 'אין חיה כזאת', n = 0;
      const all = () => (S.animals() || []).filter((a) => kinds.includes(a.kind)); const first = all()[0]; if (!first) { out.push({ id: p.id, kinds, best, n, why }); continue; }
      P.teleport(first.x + 12, first.z + 12, 0); for (let i = 0; i < 6; i++) { T.stepOnly(10); if (T.renderOnce) T.renderOnce(); await new Promise((r) => setTimeout(r, 60)); }
      const list = (S.photoList(first.x, first.z, 150) || []).filter((a) => kinds.includes(a.kind)); n = list.length;
      for (const a of list.slice(0, 5)) for (const d of [5, 8, 13, 20]) for (let i = 0; i < 8; i++) {
        const b = (i / 8) * 6.2832, x = a.x + Math.sin(b) * d, z = a.z + Math.cos(b) * d, y = (W.heightAt(x, z) || 0) + 1.62, v = { x, y, z, yaw: Math.atan2(a.x - x, -(a.z - z)), pitch: Math.atan2(a.y + (a.h || 1) * 0.5 - y, d), tan, asp: 1.86, inside: false };
        const r = Al.look(v).find((e) => e.page.id === p.id); if (r && r.g > best) { best = r.g; at = [Math.round(x), Math.round(z)]; } else if (r && !best) why = r.why;
      }
      let shape = false; if (p.shape && p.shape.api === 'safari') { const g = S.photoShape(p.shape.kind); shape = typeof g === 'string' || !!(g && g.attributes && g.attributes.position.count > 20); if (g && g.dispose) g.dispose(); } else shape = !!p.shape;
      out.push({ id: p.id, kinds, best, n, at, why, shape });
    } return out;
  });
  for (const r of R) ok(`"${r.id}": אפשר לצלם, ויש צללית`, r.best >= 2 && r.shape, `ציון ${r.best}, ${r.n} קרובות${r.at ? ', למשל ' + r.at : ''}${r.best < 2 ? ' · ' + r.why : ''}${r.shape ? '' : ' · אין צללית'}`);
  ok('בלי שגיאות', !errs.length, errs.join(' | ').slice(0, 200));
} catch (e) { ok('הבדיקה רצה', false, String(e.message || e).slice(0, 300)); }
console.log(`${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
