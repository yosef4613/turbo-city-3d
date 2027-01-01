#!/usr/bin/env node
// כל רכב שמוכרים לו מדבקות — יש לו מקומות על הפח, והמדבקה באמת מצוירת עליו (r9-mygarage). שחקן לא משלם על מה שלא רואים.
//   npx vite build && node tests/vehicles/stickers_all.mjs · TC3D_DIST — בנייה אחרת
import { start } from '../qa/world/lib.mjs';
const g = await start({ view: [320, 180] });
const r = await g.ev(async () => { const T = window.__TC3D, V = T.api('vehicles'), E = T.api('economy'), p = T.api('player').position(), bad = [], none = []; let n = 0;
  for (const c of E.vehicleCatalog()) { const id = c.type || c.id, f = V.customFits(id); if (!f) { none.push(id + ':אין'); continue; } n++; if (!f.stk || !f.stk.length) { none.push(id); continue; } const v = V.spawn(id, { x: p.x + 12, z: p.z + 12, heading: 0 }, { driver: 'none', custom: { stk: [{ k: 'bolt1', p: 'doors', s: 2, c: '#f5b700' }] } }); if (!v) { bad.push(id + ':לא נוצר'); continue; } let P = null; for (let i = 0; i < 120 && !(P = V.stickerPlaces(id)); i++) { T.stepOnly(1); await new Promise((r) => setTimeout(r, 30)); } T.stepOnly(2);
    let on = 0; V.object3d(v).traverse((m) => { const U = m.isMesh && m.material.userData.U; if (U && U.uStkA) on += U.uStkA.value.filter((a) => a.w > 0.5).length; }); if (!P || !on) bad.push(id + ':' + (P ? P.join(',') : 'בלי מקומות') + ':' + on); V.despawn(v); } return { n, bad, none }; });
await g.end(); const ok = r.n > 40 && !r.bad.length; console.log(`${ok ? '✓' : '✗'} ${r.n} רכבים, בלי מדבקות: ${r.none.join(', ')}${r.bad.length ? ' · נופלים: ' + r.bad.join(' | ') : ''}`); process.exit(ok ? 0 : 1);
