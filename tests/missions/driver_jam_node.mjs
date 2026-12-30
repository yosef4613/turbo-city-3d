#!/usr/bin/env node
// נהג של משימה שנתקע כשהשחקן צמוד אליו (ולכן לא מוקפץ): המד שלו לא רץ לסוף המסלול, ואחרי שמשתחרר הוא מגיע ליעד. m24, גדעון (31.12).
import { createDriver } from '../../src/systems/missions/driver.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const path = []; for (let i = 0; i <= 60; i++) path.push([0, -i * 10]); const D = createDriver(path, { speed: 15 }), v = { x: 0, z: 0, heading: 0, speed: 0 }, dt = 1 / 60; let jam = 0;
for (let i = 0; i < 60 * 180; i++) { const o = D.control(v, dt, 15); if (o.teleport) jam = Math.max(jam, o.jam); } // 3 דקות: רוצה לנסוע, קיר מלפניו, ואף אחד לא מקפיץ
ok('שלוש דקות תקוע: המד נשאר במקום, והוא לא "סיים"', D.progress() < 2 && !D.state.done, D.progress().toFixed(1)); ok('מסמן שהוא תקוע זמן רב', jam > 1, jam);
for (let i = 0; i < 60 * 90 && !D.state.done; i++) { const o = D.control(v, dt, 15); v.speed += (o.controls.throttle * 4 - o.controls.brake * 8) * dt; v.speed = Math.max(0, v.speed); v.heading += o.controls.steer * v.speed * 0.1 * dt; v.x += Math.sin(v.heading) * v.speed * dt; v.z -= Math.cos(v.heading) * v.speed * dt; }
ok('כשמשתחרר — מגיע לסוף המסלול', D.state.done && v.z < -570, v.z.toFixed(0));
{ const E2 = createDriver(path, { speed: 15 }), w = { x: 0, z: 0, heading: 0, speed: 0 }; let hops = 0; for (let i = 0; i < 60 * 40; i++) { const o = E2.control(w, dt, 15); if (o.teleport) { w.x = o.teleport.x; w.z = o.teleport.z; hops++; } } ok('מוקפץ: מתקדם 14 מ\' בכל פעם', hops >= 10 && Math.abs(-w.z - hops * 14) < 3, `${hops} הקפצות, ${(-w.z).toFixed(0)} מ'`); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
