// מפה מלמעלה של אזור התובלה וחניון המטוסים (189), מהנתונים עצמם. node tools/airfield_map.mjs <out.jpg>
import { createRequire } from 'node:module';
import { worldAt } from './bake_world.mjs';
import { airportLayout, PLANE_INFO } from '../src/systems/traffic/airport/layout.js';
import { CARGO, GA, GSE, MAINT, PARK_STANDS, ROADS, RING } from '../src/shared/airfield_ext.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const w = worldAt('data'), L = airportLayout(w), out = process.argv[2] || 'map.jpg';
const X0 = 800, X1 = 2870, Z0 = 3030, Z1 = 3965, S = 1.1;
const P = (a) => a.map((p) => p.join(',')).join(' ');
const poly = (a, c, x = '') => `<polygon points="${P(a)}" fill="${c}" ${x}/>`, line = (a, c, wd, x = '') => `<polyline points="${P(a)}" fill="none" stroke="${c}" stroke-width="${wd}" stroke-linejoin="round" ${x}/>`;
const text = (x, z, t, s = 16, c = '#14202b') => `<text x="${x}" y="${z}" font-size="${s}" fill="${c}" text-anchor="middle" font-weight="700" stroke="#fff" stroke-width="${s / 5}" paint-order="stroke" direction="rtl">${t}</text>`;
const plane = (x, z, h, I, c) => { const a = h * 180 / Math.PI, H = I.span / 2, n = I.noseZ, t = n + I.L, m = I.mainZ, q = I.fw / 2 + 0.3; return `<g transform="translate(${x},${z}) rotate(${a})"><path d="M0 ${n} L${q} ${n + 5} L${q} ${m - 7} L${H} ${m + 7} L${H} ${m + 10} L${q} ${m + 4} L${q} ${t - 8} L${H * 0.36} ${t - 1} L0 ${t - 3} L${-H * 0.36} ${t - 1} L${-q} ${t - 8} L${-q} ${m + 4} L${-H} ${m + 10} L${-H} ${m + 7} L${-q} ${m - 7} L${-q} ${n + 5}Z" fill="${c}" stroke="#35506b" stroke-width=".8"/></g>`; };
let g = '';
for (const a of w.areas) if (['airfield', 'runway', 'apron', 'yard'].includes(a.kind)) g += poly(a.poly, { airfield: '#d8e6cb', runway: '#80868a', apron: '#cfd5da', yard: '#dfe2ea' }[a.kind]);
g += poly([[L.fence[0][0], 3400], ...L.fence.slice(1)], '#d8e6cb'); for (const a of w.areas) if (a.kind === 'runway') g += poly(a.poly, '#80868a');
for (const p of L.paved) g += poly(p, '#c3cad0');
g += poly([[1078, 3357], [1196, 3357], [1196, 3415], [1078, 3415]], '#e7c78f');
for (const e of w.roads.edges) if (e.pts.some((p) => p[0] > X0 - 100 && p[0] < X1 + 100 && p[1] > Z0 - 100)) g += line(e.pts, '#4b5157', e.cls === 'highway' ? 20 : 11);
for (const r of [ROADS.cargo.a, ROADS.cargo.b, ROADS.cargo.c, ROADS.park.a, ROADS.park.b]) g += line(r, '#c05a00', 11);
g += line(CARGO.drive, '#e08a2e', 8) + line(w.rail.loop.concat([w.rail.loop[0]]), '#c33', 3, 'opacity=".5"') + line(w.rail.freight.pts, '#b00', 4);
for (const b of w.buildings) { if (b.id === 18 || b.id === 19) continue; g += poly(b.poly, '#c99aa9'); }
const H = CARGO.hall, rc = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; g += poly(rc(H.x0, H.z0, H.x1, H.z1), '#d2691e') + poly(CARGO.office.poly, '#d2691e');
for (const d of H.docks) g += poly(rc(d - 1.5, 3409, d + 1.5, 3420.5), '#fff', 'stroke="#555" stroke-width=".5"');
for (const z of CARGO.yard.rows) for (const x of CARGO.yard.slots) g += poly(rc(x - 6, z - 1.2, x + 6, z + 1.2), ['#2f6fb5', '#c8472d', '#1f8a70', '#f0a22a'][(x + z * 3) % 4 | 0]);
for (const l of L.lines) g += line(l, '#e2b100', 1.1);
g += line(L.fence, '#333', 1.6, 'stroke-dasharray="5 3"');
const zo = (s, I) => s.zNose - Math.cos(s.h || 0) * I.noseZ;
for (const s of L.stands) { const I = PLANE_INFO[s.types[0]]; g += plane(s.x, zo(s, I), 0, I, s.cargo ? '#ffe2b0' : '#fff') + text(s.x, s.zNose + (s.cargo ? 30 : 22), s.id, 11); }
for (const q of MAINT.hangars) g += poly(rc(q.x0, q.z0, q.x1, q.z1), '#7f8fa3', 'stroke="#333" stroke-width="1.5"') + text((q.x0 + q.x1) / 2, q.z0 + 30, q.id, 15);
g += poly(rc(MAINT.store.x0, MAINT.store.z0, MAINT.store.x1, MAINT.store.z1), '#a9835c') + line([[MAINT.runup.wall.x0, MAINT.runup.wall.z], [MAINT.runup.wall.x1, MAINT.runup.wall.z]], '#a00', 3) + text(1900, 3925, 'תחזוקה ותיקונים: 4 האנגרים, מחסן חלקים והרצת מנועים', 14);
for (const q of GSE) { g += poly(rc(q.x0, q.z0, q.x1, q.z1), '#b7a7d6', 'stroke="#503a80" stroke-width="1"'); for (const r of q.rows) for (const a of r.slots) g += poly(rc(a.x - 1.1, a.z - 2.5, a.x + 1.1, a.z + 2.5), '#503a80'); }
for (const [x, z, t] of [[1500, 3529, '◀'], [2400, 3529, '◀'], [905, 3680, '▼'], [1400, 3790, '▶'], [2450, 3790, '▶'], [2745, 3680, '▲']]) g += text(x, z + 7, t, 22, '#0a7d33');
for (const h of [RING.holdW, RING.holdE]) g += line([[h.x - 14, h.z], [h.x + 14, h.z]], '#e00', 4);
for (const s of GA.stands) g += text(s.x, s.zNose + (s.back ? 12 : 14), s.id, 9) + poly(rc(s.x - (s.back ? 5.5 : 10), s.zNose, s.x + (s.back ? 5.5 : 10), s.zNose + (s.back ? 8 : 21)), 'none', 'stroke="#35506b" stroke-width="1"');
PARK_STANDS.forEach((s, i) => { const I = PLANE_INFO[s.types[i % s.types.length]]; g += plane(s.x, zo(s, I), s.h, I, '#cfe4f7') + text(s.x, s.h ? 3858 : 3732, String(s.n), 12); });
g += text(1310, 3552, 'ציר ההסעה', 13) + text(1850, 3606, 'המסלול', 22) + text(1900, 3795, 'חניון המטוסים: 46 עמדות', 20, '#0d3a66') + text(1440, 3449, 'מסוף המטען', 13) + text(1137, 3398, 'חצר המכולות', 13) + text(1900, 3408, 'הטרמינל', 18)
  + text(1111, 3428, 'מרוחקות', 12) + text(2575, 3392, 'פרטיים ומנהלים', 13) + text(1120, 3180, 'דרך המטענים', 16, '#8a3d00') + text(2800, 3260, 'דרך החניון', 15, '#8a3d00') + text(2250, 3957, 'מצפה', 14, '#8a3d00') + text(1285, 3262, 'מחסום רכבת', 13, '#a00') + text(1460, 3385, 'רכבת המשא', 12, '#a00') + text(1300, 3045, 'הנמל', 18);
g += `<circle cx="${ROADS.cross.x}" cy="${ROADS.cross.z}" r="9" fill="none" stroke="#a00" stroke-width="3"/><circle cx="2250" cy="3942" r="5" fill="#8a3d00"/>`;
const W = (X1 - X0) * S, Hh = (Z1 - Z0) * S, b = await chromium.launch(), pg = await b.newPage({ viewport: { width: Math.round(W), height: Math.round(Hh) } });
await pg.setContent(`<body style="margin:0"><svg width="${W}" height="${Hh}" viewBox="${X0} ${Z0} ${X1 - X0} ${Z1 - Z0}" style="background:#eef3e4;font-family:sans-serif">${g}</svg>`);
await pg.screenshot({ path: out, type: 'jpeg', quality: 78 }); await b.close();
