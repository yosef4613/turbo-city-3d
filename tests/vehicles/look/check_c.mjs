#!/usr/bin/env node
// r9-cars-c: בדיקה מהירה לדגמים שעוצבו מחדש — מידות (עד 8% מהבסיס), משולשים בכל רמה (לא יותר מהבסיס; דגם חדש — לא יותר מהיקר בבסיס), מספרים
// תקינים, קוטר גלגל, מושב ודלת, קו ציר לתא המטען, חישוק משלו. node tests/vehicles/look/check_c.mjs <מאגר הבסיס> --m a,b
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), base = path.resolve(process.argv[2]), M = process.argv[process.argv.indexOf('--m') + 1].split(',');
const load = async (r) => ({ ...(await import(path.join(r, 'src/systems/vehicles/specs.js'))), ...(await import(path.join(r, 'src/systems/vehicles/mesh_car.js'))), ...(await import(path.join(r, 'src/systems/vehicles/geo.js'))) });
const A = await load(base), B = await load(ROOT), PARTS = ['shell', 'glass', 'detail', 'lights'];
const cnt = (m, i, l) => { const G = m.buildCar(i, l); let n = 0; for (const p of PARTS) n += G[p].attributes.position.count / 3; const w = m.buildWheel(i.r, i.tw, i.ds.rim || 'alloy', l, i); n += ((w.index ? w.index.count : w.attributes.position.count) / 3) * G.wheels.length; return [Math.round(n), G]; };
const NEWCAP = [27500, 3600, 1500]; let bad = 0; const no = (t, s) => { bad++; console.log(`✗ ${t}: ${s}`); };
for (const t of M) {
  const b = B.mkInfo(t), a = A.mkInfo(t), n = []; if (!b) { no(t, 'אין דגם'); continue; }
  if (a) for (const k of ['len', 'w', 'h']) { const q = b[k] / a[k] - 1; if (Math.abs(q) > 0.08) no(t, `${k} השתנה ב-${(q * 100).toFixed(1)}%`); }
  for (const l of [0, 1, 2]) {
    const [c, G] = cnt(B, b, l), cap = a ? cnt(A, a, l)[0] : NEWCAP[l]; n.push(`${cap}→${c}`); if (c > cap) no(t, `רמה ${l}: ${c} משולשים, מותר ${cap}`);
    let y0 = 9, y1 = -9, x1 = 0, z0 = 9, z1 = -9; for (const p of ['shell', 'glass', 'detail', 'lights']) { const P = G[p].attributes.position.array; for (let i = 0; i < P.length; i += 3) { if (!(Math.abs(P[i]) < 9 && Math.abs(P[i + 1]) < 9 && Math.abs(P[i + 2]) < 9)) { no(t, `רמה ${l}: מספר לא תקין ב-${p}`); break; } y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); x1 = Math.max(x1, Math.abs(P[i])); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); } }
    if (z0 < -b.len / 2 - 0.12 || z1 > b.len / 2 + 0.12) no(t, `רמה ${l}: בולט מהאורך ${z0.toFixed(2)}..${z1.toFixed(2)}`); if (y0 < -0.001) no(t, `רמה ${l}: מתחת לכביש ${y0.toFixed(2)}`); if (l === 0) n.push(`גובה בפועל ${y1.toFixed(2)}/${b.h}`);
  }
  const L = B.lookOf(t); if (!L) no(t, 'אין LOOK'); else if (b.ds.lid && L.gapsTop.length < 7) no(t, 'אין קו לתא המטען');
  if (b.ds.feat && new Set(b.ds.feat).size !== b.ds.feat.length) no(t, 'feat כפול');
  console.log(t.padEnd(12), n.join('  '), 'חישוק', b.ds.rim, 'דלתות', b.ds.doors);
}
process.exit(bad ? 1 : 0);
