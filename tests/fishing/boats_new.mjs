#!/usr/bin/env node
// סירת הגומי והמפרשית (src/systems/vehicles/mesh_boats6.js) בלי דפדפן: בלי NaN, אותם attributes, תקציב משולשים, מידות, כל שדרוג נראה,
// פנסים ומושב במקום, והמפרש הנפרד. SPEC — השדות ל-specs.js.
import { pathToFileURL } from 'node:url'; import { mkInfo } from '../../src/systems/vehicles/specs.js'; import { buildBoat } from '../../src/systems/vehicles/mesh_boat.js'; import { buildDinghy, buildSail, SEAT6, NAV6 } from '../../src/systems/vehicles/mesh_boats6.js';
const lv = (hull, stripe, deck) => ({ hull, stripe, deck, boot: '#2a2f35' }), sh = { bow: 0.36, stern: 0.05, tr: 0.88, sheer: 0.3 };
export const SPEC = { boat_r380: { build: buildDinghy, name: 'גומי 380', b: { L: 3.8, B: 1.8, fb: 0.35, draft: 0.2, shape: sh, lv: lv('#e0731d', '#2a2f35', '#b98750') }, tri: 3000, ups: { engine: 2, tank: 2, design: 2 } }, boat_s720: { build: buildSail, name: 'רוח 720', b: { L: 7.2, B: 2.5, fb: 0.75, draft: 0.7, shape: sh, lv: lv('#f6f8fa', '#1f3f66', '#c39a63') }, tri: 8000, ups: { engine: 2, tank: 2, fishing: 2, elec: 2, design: 2 } } };
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const PARTS = ['shell', 'glass', 'detail', 'lights'], M = buildBoat(mkInfo('motorboat')), geos = (G) => [...PARTS.map((p) => G[p]), ...(G.sail ? [G.sail.geo] : [])], tris = (G) => geos(G).reduce((s, g) => s + g.attributes.position.count / 3, 0);
const sig = (G) => { let h = 0; for (const g of geos(G)) for (const k of ['position', 'aPaint', 'color']) { const a = g.attributes[k]; if (a) for (const v of a.array) h = (h * 31 + Math.round(v * 1e4)) | 0; } return h; };
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [id, S] of Object.entries(SPEC)) {
    const info = { ...mkInfo('boat_m600'), id, seatAt: SEAT6[id], nav: NAV6[id], b: { ...S.b, t34: 'motor', as: null } }, mk = (up, stripe) => S.build(info, { stripe: stripe || null, up: { engine: 0, tank: 0, fishing: 0, elec: 0, design: 0, ...up } }), t0 = performance.now(), G = S.build(info), ms = performance.now() - t0, s0 = sig(G), F = mk(S.ups), n = S.name;
    ok(`${n}: משולשים`, tris(G) <= S.tri, `${tris(G)} מהמפעל, ${tris(F)} עם הכול · ${ms.toFixed(0)} מ"ש`);
    const nan = [], keys = []; for (const Q of [G, F]) geos(Q).forEach((g, i) => { const want = M[PARTS[i] || 'detail']; if (Object.keys(g.attributes).join() !== Object.keys(want.attributes).join()) keys.push(i); for (const k of Object.keys(g.attributes)) if (g.attributes[k].array.some((v) => !Number.isFinite(v))) nan.push(i + k); }); ok(`${n}: בלי NaN, אותם attributes`, !nan.length && !keys.length, [...nan, ...keys].join());
    const same = []; for (const [c, m] of Object.entries(S.ups)) { let l = s0; for (let k = 1; k <= m; k++) { const s = sig(mk({ [c]: k })); if (s === l || s === s0) same.push(c + k); l = s; } } if (sig(mk({}, '#16857a')) === s0) same.push('פס'); if (sig(mk({})) !== s0) same.push('ריק'); ok(`${n}: כל שדרוג ופס נראים`, !same.length, same.join());
    const V = []; let x0 = 9, x1 = -9, y1 = 0, z1 = 0; for (const g of [G.shell, G.detail]) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { V.push([a[i], a[i + 1], a[i + 2]]); x0 = Math.min(x0, a[i + 2]); x1 = Math.max(x1, a[i + 2]); y1 = Math.max(y1, Math.abs(a[i])); z1 = Math.max(z1, a[i + 1]); } }
    const near = (x, y, z, r, a, b) => V.some((v) => v[1] > y + a && v[1] < y + b && Math.hypot(v[0] - x, v[2] - z) < r), N = info.nav, off = [['תורן', N.mast], ['ימין', N.side], ['שמאל', [N.side[0], -N.side[1], N.side[2]]], ['ירכתיים', N.stern]].filter(([, [x, y, z]]) => !near(y, z, -x, 0.2, -0.24, -0.105)).map((q) => q[0]);
    ok(`${n}: הפנסים יושבים על הסירה`, !off.length, off.join()); const [sx, sy, sz] = info.seatAt; ok(`${n}: מושב`, near(sy, sz + 0.42, -sx, 0.35, -0.06, 0.06));
    ok(`${n}: מידות`, Math.abs(-x0 - S.b.L / 2) < 0.12 && y1 * 2 < S.b.B + 0.35 && z1 < 9.8, `חזית ${(-x0).toFixed(2)}, אחור ${(-x1).toFixed(2)}, רוחב ${(2 * y1).toFixed(2)}, גובה ${z1.toFixed(2)}`);
    if (G.sail) { const a = G.sail.geo.attributes.position.array; let fwd = 0, side = 0; for (let i = 0; i < a.length; i += 3) { fwd = Math.min(fwd, a[i + 2]); side = Math.max(side, Math.abs(a[i])); } ok(`${n}: המפרש יחסית לציר, ישר לירכתיים`, fwd > -0.1 && side < 0.45, `ציר ${G.sail.pivot.map((v) => v.toFixed(2))} · ${a.length / 9} משולשים`); }
  }
  console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
}
