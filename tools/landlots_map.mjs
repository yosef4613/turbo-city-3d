// מפה מלמעלה של חניוני צד העיר (190), מהנתונים עצמם. node tools/landlots_map.mjs <out.jpg> [x0,z0,x1,z1,קנה מידה]
import { createRequire } from 'node:module';
import { worldAt } from './bake_world.mjs';
import { CAR_LOTS, LOT_CARS, LOT_BUSES, BUS_PARK, PLATFORMS, RENT, AVE, SPINE, mastIsle, COUNT } from '../src/shared/landlots.js';
import { airportLayout } from '../src/systems/city/airport/layout.js';
import { landsideLayout } from '../src/systems/city/airport/landside/layout.js';
import { CARS } from '../src/systems/city/street/parked_data.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const w = worldAt('data'), L = airportLayout(w), S0 = landsideLayout(w, L), out = process.argv[2] || 'map.jpg';
const [X0, Z0, X1, Z1, S] = (process.argv[3] || '1170,3180,2800,3440,1.6').split(',').map(Number);
const P = (a) => a.map((p) => p.join(',')).join(' '), poly = (a, c, x = '') => `<polygon points="${P(a)}" fill="${c}" ${x}/>`, line = (a, c, wd, x = '') => `<polyline points="${P(a)}" fill="none" stroke="${c}" stroke-width="${wd}" stroke-linejoin="round" ${x}/>`;
const text = (x, z, t, s = 9, c = '#14202b') => `<text x="${x}" y="${z}" font-size="${s}" fill="${c}" text-anchor="middle" font-weight="700" stroke="#fff" stroke-width="${s / 4}" paint-order="stroke" direction="rtl">${t}</text>`;
const car = (x, z, h, t, c) => { const q = CARS[t] || { L: 4.5, W: 1.8 }; return `<rect x="${-q.W / 2}" y="${-q.L / 2}" width="${q.W}" height="${q.L}" rx=".4" transform="translate(${x},${z}) rotate(${(h * 180) / Math.PI})" fill="${c || '#e9b21c'}" stroke="#333" stroke-width=".12"/>`; };
const rc = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
let g = '';
for (const a of w.areas) if (['airfield', 'dealer', 'parking'].includes(a.kind)) g += poly(a.poly, a.kind === 'airfield' ? '#d8e6cb' : '#8b9096');
for (const e of w.roads.edges) if (e.pts.some((p) => p[0] > X0 - 100 && p[0] < X1 + 100 && p[1] > Z0 - 100)) { const hw = { highway: 26, avenue: 16, street: 11 }[e.cls] || 7; g += (e.cls === 'highway' ? '' : line(e.pts, '#cfc8ba', hw + 5)) + line(e.pts, '#4b5157', hw); }
g += line(w.rail.freight.pts, '#b00', 3) + line(w.rail.loop.concat([w.rail.loop[0]]), '#c33', 3, 'opacity=".5"') + line(L.fence, '#333', 1, 'stroke-dasharray="4 2"');
for (const b of w.buildings) g += poly(b.poly, '#c99aa9');
for (const R of [S0.eastLot, S0.rentLot]) g += poly(rc(R.x0, R.z0, R.x1, R.z1), '#767c83'); g += poly(rc(S0.hotel.x0, S0.hotel.z0, S0.hotel.x1, S0.hotel.z1), '#d2b48c');
for (const s of S0.eastLot.stalls) g += `<rect x="${s.x - 2.6}" y="${s.z - 1.3}" width="5.2" height="2.6" fill="none" stroke="#fff" stroke-width=".15"/>`; for (const s of S0.rentLot.stalls) g += `<rect x="${s.x - 1.4}" y="${s.z - 2.5}" width="2.8" height="5" fill="none" stroke="#ffd25a" stroke-width=".15"/>`;
for (const l of CAR_LOTS) { for (const s of l.stalls) g += `<rect x="${s.x - 1.25}" y="${s.z - 2.5}" width="2.5" height="5" fill="none" stroke="#fff" stroke-width=".15"/>`; g += poly(rc(l.cx - AVE.median / 2, l.z0, l.cx + AVE.median / 2, l.z1), '#cfc4ad'); for (const q of l.isles) g += `<circle cx="${q.x}" cy="${q.z}" r="1.5" fill="${mastIsle(l, q) ? '#ffe45e' : '#3f8a3a'}"/>`; g += `<circle cx="${l.gate.in}" cy="${l.gate.z}" r="1.3" fill="#0c0"/><circle cx="${l.gate.out}" cy="${l.gate.z}" r="1.3" fill="#d00"/>`; }
for (const s of BUS_PARK.stalls) g += `<rect x="${s.x - 2}" y="${s.z - 6.5}" width="4" height="13" fill="none" stroke="#fff" stroke-width=".2"/>`; for (const i of PLATFORMS.isles) g += poly(rc(i.x0, i.z0, i.x1, i.z1), '#e8dcc0') + text((i.x0 + i.x1) / 2, i.z1 - 0.6, String(i.n), 4);
for (const c of [...LOT_CARS, ...LOT_BUSES]) g += car(c.x, c.z, c.h, c.type, c.hex); for (const c of S0.cars) g += car(c.x, c.z, c.h, c.type, c.color);
for (const t of w.props.trees) if (t[0] > X0 && t[0] < X1 && t[1] > Z0 && t[1] < Z1) g += `<circle cx="${t[0]}" cy="${t[1]}" r="2" fill="#3f8a3a" opacity=".6"/>`; for (const t of w.props.lamps) if (t[0] > X0 && t[0] < X1 && t[1] > Z0 && t[1] < Z1) g += `<circle cx="${t[0]}" cy="${t[1]}" r="1" fill="#ffd400" stroke="#333" stroke-width=".2"/>`;
const c = COUNT(); for (const l of CAR_LOTS) g += text(l.cx, (l.z0 + l.z1) / 2, `${l.staff ? 'עובדים' : l.code}: ${c[l.code]}`, l.x1 - l.x0 < 90 ? 9 : 12);
g += text(2222, 3342, `P1: ${S0.eastLot.stalls.length}`, 12) + text(1471, 3313, 'אוטובוסים: 24', 7) + text(1502, 3377, 'רציפי ההסעות', 7) + text((RENT.x0 + RENT.x1) / 2, 3291, `השכרת רכב: ${S0.rentLot.stalls.length}`, 9) + text(2330, SPINE - 8, 'דרך החניונים', 8, '#8a3d00') + text(1900, 3405, 'הטרמינל', 14);
const W = (X1 - X0) * S, H = (Z1 - Z0) * S, b = await chromium.launch(), pg = await b.newPage({ viewport: { width: Math.round(W), height: Math.round(H) } });
await pg.setContent(`<body style="margin:0"><svg width="${W}" height="${H}" viewBox="${X0} ${Z0} ${X1 - X0} ${Z1 - Z0}" style="background:#eef3e4;font-family:sans-serif">${g}</svg>`);
await pg.screenshot({ path: out, type: 'jpeg', quality: 78 }); await b.close(); console.log(c, 'P1', S0.eastLot.stalls.length, 'השכרה', S0.rentLot.stalls.length, 'רכבים', LOT_CARS.length);
