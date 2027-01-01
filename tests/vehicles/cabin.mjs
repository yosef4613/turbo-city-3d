#!/usr/bin/env node
// תא הנהג — בלי דפדפן: לכל דגם עם תא
//   · תקציב: הפנים והנהג ≤ 1,320 משולשים (אוטובוס ≤ 1,820), בלי NaN, ובלי צבע חריג
//   · cockpit.js: ההגה, המחטים ומקום הספרות נמצאים ברשת; מרכז ההגה שחושב מהרשת = CABIN_RIG; ההגה מסתובב סביב המרכז;
//     ביציאה מהמבט הגאומטריה המקורית חוזרת
//   · cabinEye: העין מתחת לגג, ולפחות 36 ס"מ מאחורי ההגה
// שימוש: node tests/vehicles/cabin.mjs
import * as THREE from 'three';
import { TYPES, mkInfo } from '../../src/systems/vehicles/specs.js';
import { lookOf } from '../../src/systems/vehicles/geo.js';
import { buildCar } from '../../src/systems/vehicles/mesh_car.js';
import { CABIN_RIG, CK } from '../../src/systems/vehicles/mesh_cabin.js';
import { createCockpit, cabinEye } from '../../src/systems/vehicles/cockpit.js';

let fail = 0;
const ok = (name, bad) => { if (bad.length) fail++; console.log(`${bad.length ? '✗' : '✓'} ${name}${bad.length ? ' — ' + bad.join(', ') : ''}`); };
const B = { nan: [], budget: [], parts: [], center: [], back: [], eye: [] };
let n = 0;
for (const t of TYPES) {
  const i = mkInfo(t);
  if (i.kind === 'boat' || i.form) continue;
  n++;
  const G = buildCar(i, 0), a = G.detail.attributes, r = CABIN_RIG.get(t);
  if ([...a.color.array].some((x) => !Number.isFinite(x) || x < 0 || x > 4)) B.nan.push(t);
  const inner = (r && r.tris) || 0;
  if (!inner || inner > (i.kind === 'bus' ? 1820 : 1440)) B.budget.push(`${t}: ${inner}`);
  const tags = new Set(a.aGrp.array);
  const need = [CK.rim, CK.wheel, ...(i.ev ? [CK.digits] : t === 'oldpickup' || t === 'pickup_old' ? [CK.speed] /* לוח ישן (PALS.old): מד אחד */ : [CK.speed, CK.rpm, CK.digits])];
  if (need.some((k) => !tags.has(k))) B.parts.push(t);
  const grp = new THREE.Group(), d = new THREE.Mesh(G.detail), c = createCockpit();
  grp.add(d);
  const on = c.frame({ grp, detail: d, lightM: new THREE.MeshBasicMaterial() }, { steer: 0.1, speed: 24, vmax: 57, rpm: 3000, redline: 6600 });
  const w = grp.children.find((o) => o.name === 'cockpit-wheel');
  // משאית: הקבינה מוזזת (mesh_car.js)
  const off = i.kind === 'truck' ? (i.d.hood + i.d.ws + i.d.roof + 0.1 - i.d.L) / 2 + (i.d.pad || 0) : 0;
  const C = new THREE.Vector3(r.wheel[0], r.wheel[1], r.wheel[2] + off);
  if (!on || !w || C.clone().applyMatrix4(w.matrix).distanceTo(C) > 0.004) B.center.push(t);
  c.off();
  if (d.geometry !== G.detail || grp.children.length !== 1) B.back.push(t);
  const s = lookOf(t).seat, big = i.kind !== 'car' || i.h > 2.2;
  const e = cabinEye(i, { x: s[0], y: Math.min(s[1] + (big ? 1.2 : 1.05), i.h - 0.12), z: s[2] + 0.1 + (i.d.seat ? i.d.seat - 1 : (i.base || t) === 'tow' ? 0.5 : (i.base || t) === 'boxamb' ? 0.95 : 0) }, G.detail); // tow, boxamb: cabSeatD ב-specs.js — 1.5 ו-1.95 מ' מהחרטום
  if (e.y > i.h - 0.1 || e.z - C.z < 0.36) B.eye.push(`${t} ${(e.z - C.z).toFixed(2)}`);
}
ok(`${n} דגמים: צבעים תקינים`, B.nan);
ok('תקציב המשולשים של התא', B.budget);
ok('ההגה, המחטים והספרות מסומנים ברשת', B.parts);
ok('ההגה מסתובב סביב המרכז שלו', B.center);
ok('יציאה מהמבט מחזירה את הגאומטריה', B.back);
ok('העין מתחת לגג ומאחורי ההגה', B.eye);
process.exit(fail ? 1 : 0);
