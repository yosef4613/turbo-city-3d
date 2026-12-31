#!/usr/bin/env node
// טבלת הנהיגה של יוסף (src/systems/player/drive_rigs.js): מרכז ההגה, הרדיוס, הנטייה, הירך והמשענת לכל דגם — נגזרת מהגאומטריה
// האמיתית של כלי הרכב (CABIN_RIG ב-mesh_cabin.js; הכידון והאוכף ב-mesh_moto.js). הגאומטריה נבנית במשחק ב-Worker, ולכן
// הנתונים לא מגיעים לחוט הראשי — מכאן הטבלה. בלי דגל — בודק שהטבלה עדכנית ושהידיים של יוסף מגיעות להגה; ‎--write — כותב מחדש.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'src/systems/player/drive_rigs.js');
// עותק זמני של קוד הרכבים, עם יומן לכידון של הדו־גלגלי (משתנה פנימי)
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tc3d_rigs_'));
for (const d of ['src/systems/vehicles', 'src/core', 'src/shared']) if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(D, d), { recursive: true });
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(D, 'node_modules'));
fs.writeFileSync(path.join(D, 'package.json'), '{"type":"module"}');
const mf = path.join(D, 'src/systems/vehicles/mesh_moto.js');
fs.writeFileSync(mf, fs.readFileSync(mf, 'utf8').replace(/rider\((B\.shell|P), \{/g, "rider($1, globalThis.__R = {"));
const tf = path.join(D, 'src/systems/vehicles/looks_a_tuk.js'); // הטוק־טוק — בקובץ משלו
fs.writeFileSync(tf, fs.readFileSync(tf, 'utf8').replace('const who = {', 'const who = globalThis.__R = {'));
// גובה הגג מעל כל נקודה בתא (sp.roof, פנימי) — לבדיקת הראש
const cf = path.join(D, 'src/systems/vehicles/mesh_cabin.js');
fs.writeFileSync(cf, fs.readFileSync(cf, 'utf8').replace('CABIN_RIG.set(info.id, {', 'CABIN_RIG.set(info.id, { roof: sp.roof, open, Lc: L, driverTop: rig.sh[1] + CROWN, driverD: rig.sh[2] + L / 2 - 0.02,'));
const imp = (f) => import(pathToFileURL(path.join(D, 'src/systems/vehicles', f)).href);
const { TYPES, mkInfo, cabSeatD } = await imp('specs.js');
const { buildCar } = await imp('mesh_car.js');
const { CABIN_RIG } = await imp('mesh_cabin.js');
const r3 = (v) => Math.round(v * 1000) / 1000;
const rows = {}, cab = {};
for (const t of TYPES) {
  const info = mkInfo(t);
  if (!info || info.kind === 'boat') continue;
  globalThis.__R = null;
  const G = buildCar(info, false);
  if (G.rig) { rows[t] = { car: G.rig }; continue; } // טרקטור (mesh_tractor.js)
  if (info.form) {
    const R = globalThis.__R; if (!R) continue;
    // השורש של יוסף: 0.42 מ' מתחת לאוכף (vehicles.seat)
    const sy = G.seat ? G.seat[0] - 0.42 : R.hip[0] - 0.42, sz = R.hip[1];
    rows[t] = { bar: [r3(R.hand[0]), r3(R.hand[1] - sy), r3(R.hand[2] - sz), r3(R.foot[0]), r3(R.foot[1] - sy), r3(R.foot[2] - sz), R.lean] };
    continue;
  }
  const c = CABIN_RIG.get(t);
  if (!c) continue;
  // כמו vehicles.seat(): השורש
  const d = G.door ? (G.door[0] + G.door[1]) / 2 + 0.1 : info.kind === 'car' ? info.d.hood + info.d.ws * 0.6 + 0.5 : cabSeatD(info);
  const big = info.kind !== 'car' || info.h > 2.2, y = big ? Math.max(0.6, info.d.gc + 0.75) : info.d.gc + 0.1, z = d - info.len / 2, x = -info.w * 0.22;
  // משאית / גרר: הקבינה נבנית לבד ומוזזת לחזית הרכב (mesh_car.js, offZ)
  const oz = info.kind === 'truck' ? (info.d.hood + info.d.ws + info.d.roof + 0.1 - info.d.L) / 2 + (info.d.pad || 0) : 0;
  cab[t] = { roof: c.roof, open: c.open, x, y, z, oz, L: c.Lc, dTop: c.driverTop, dD: c.driverD };
  rows[t] = { car: [r3(c.hip[1] - y), r3(c.hip[2] + oz - z), r3(c.rec), r3(c.wheel[0] - x), r3(c.wheel[1] - y), r3(c.wheel[2] + oz - z), r3(c.wheelR), r3(c.wheelTilt)] };
}
fs.rmSync(D, { recursive: true, force: true });
rows.horse = { bar: [0.085, 0.72, -0.4, 0.37, -0.28, -0.14, 0.05] }; // הסוס אינו רכב ואינו נמדד: מושכות, וכפות הרגליים בארכופים (animator.js · horsePose)
const text = `// נוצר על ידי tests/player/drive_rigs.mjs --write (לא לערוך ביד). לכל דגם, יחסית למושב (vehicles.seat):
// car — [ירך y, ירך z, הטיית המשענת, הגה x, y, z, רדיוס, נטייה] · bar (דו־גלגלי) — [חצי רוחב הכידון, y, z, כף רגל x, y, z, הטיית הגוף]
export const DRIVE_RIGS = {
${Object.entries(rows).map(([k, v]) => `  ${/^[a-z_$][\w$]*$/i.test(k) ? k : `'${k}'`}: { ${v.car ? 'car: [' + v.car.join(', ') + ']' : 'bar: [' + v.bar.join(', ') + ']'} },`).join('\n')}
};
`;
if (process.argv.includes('--write')) { fs.writeFileSync(OUT, text); console.log('נכתב', OUT, Object.keys(rows).length, 'דגמים'); process.exit(0); }
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
ok('הטבלה תואמת לגאומטריה של כלי הרכב', fs.readFileSync(OUT, 'utf8') === text, 'אחרת: node tests/player/drive_rigs.mjs --write');
// הידיים על ההגה: מרחק שורש כף היד מהמטרה, בכל דגם ובכל זווית הגה
const THREE = await import('three');
const { BONES, JOINT, PARENT } = await import('../../src/systems/player/character.js');
const AN = await import('../../src/systems/player/animator.js');
const { driveRig } = await import('../../src/systems/player/seat.js');
const bones = {}; for (const n of BONES) bones[n] = new THREE.Object3D();
for (const n of BONES) { const p = PARENT[n], j = JOINT[n], q = p ? JOINT[p] : [0, 0, 0]; bones[n].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p) bones[p].add(bones[n]); }
const S = AN.createSolver({ bones }), p = AN.newPose(), v = new THREE.Vector3();
const bad = []; let worst = 0;
for (const t of Object.keys(rows)) for (let a = -2.1; a <= 2.11; a += 0.15) {
  AN.sitPose(p, a / 2.1, 0, driveRig(t), a, 0, 0); S.solve(p); bones.root.updateMatrixWorld(true);
  for (const s of ['L', 'R']) { bones['hand' + s].getWorldPosition(v); const e = Math.hypot(v.x - p[`ik${s}x`], v.y - p[`ik${s}y`], v.z - p[`ik${s}z`]); worst = Math.max(worst, e); if (e > 0.02) { const i = bad.findIndex((b) => b[0] === t); if (i < 0) bad.push([t, e, a]); else if (e > bad[i][1]) bad[i] = [t, e, a]; } }
}
ok('כפות הידיים על ההגה / הכידון בכל הדגמים ובכל הזוויות (עד 2 ס"מ)', !bad.length, `הגרוע ${(worst * 100).toFixed(1)} ס"מ ${bad.slice(0, 12).map((b) => `${b[0]} ${b[1].toFixed(3)}@${b[2].toFixed(2)}`).join(' · ')}`);
// הראש מתחת לגג: נהג התנועה (mesh_cabin.js), ויוסף בתנוחת הנהיגה — קצה הקרקפת, החלק הקדמי והאחורי, מול עור הגג
const top = JOINT.head, H0 = 1.78, over = [], overD = [];
for (const t of Object.keys(cab)) {
  const c = cab[t]; if (c.open) continue;
  const e0 = c.dTop - c.roof(c.dD, c.x) - 0.05; if (e0 > -0.02) overD.push(`${t} ${(e0 * 100).toFixed(1)}`);
  AN.sitPose(p, 0, 0, driveRig(t), 0, 0, 0); S.solve(p); bones.root.updateMatrixWorld(true);
  let e = -9; for (const dz of [-0.07, 0, 0.07]) { v.set(0, H0 - top[1] - (dz ? 0.03 : 0), dz).applyMatrix4(bones.head.matrixWorld); e = Math.max(e, v.y + c.y - c.roof(v.z + c.z - c.oz + c.L / 2, c.x + v.x) - 0.05); }
  if (e > -0.02) over.push(`${t} ${(e * 100).toFixed(1)}`);
}
ok('הראש של נהג התנועה מתחת לגג בכל הדגמים', !overD.length, overD.join(', '));
ok('הראש של יוסף מתחת לגג בכל הדגמים', !over.length, over.join(', '));
process.exit(fails ? 1 : 0);
