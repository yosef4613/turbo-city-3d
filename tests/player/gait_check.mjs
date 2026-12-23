#!/usr/bin/env node
// בדיקה מספרית מהירה של התנועה (בלי דפדפן): זוויות ברך, גובה האגן, החלקת כף הרגל, ורציפות (שום מפרק לא קופץ) —
// ליוסף דרך body.js + foot.js, במסלול: עמידה → הליכה → ריצה → פנייה → עצירה → קפיצה → עמידה. שימוש: node tests/player/gait_check.mjs [-v]
import * as THREE from 'three';
import { BONES, JOINT, PARENT, LEN, DIM } from '../../src/systems/player/character.js';
import * as AN from '../../src/systems/player/animator.js';
import { createBody } from '../../src/systems/player/body.js';
import { createFoot, stepFoot } from '../../src/systems/player/foot.js';

const V = process.argv.includes('-v');
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
export function fakeChar() {
  const bones = {};
  for (const n of BONES) { bones[n] = new THREE.Object3D(); bones[n].name = n; }
  for (const n of BONES) { const p = PARENT[n], j = JOINT[n], q = p ? JOINT[p] : [0, 0, 0]; bones[n].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p) bones[p].add(bones[n]); }
  const root = new THREE.Group(); root.add(bones.root);
  return { bones, root };
}
const deg = (r) => (r * 180) / Math.PI;
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const knee = (c, s) => { const h = wp(c.bones['thigh' + s]), k = wp(c.bones['shin' + s]), a = wp(c.bones['foot' + s]); return 180 - deg(h.sub(k).angleTo(a.sub(k))); };

// pose_ops: כל הפעולות מכסות את כל השדות
{
  const O = await import('../../src/systems/player/pose_ops.js');
  const a = O.newPose(), b = O.newPose(), c = O.newPose(), n = O.POSE_KEYS; n.forEach((k, i) => { a[k] = i + 1; b[k] = 3 * i - 2; c[k] = i * i; });
  const all = (f, g) => { const o = O.newPose(); for (const k of n) o[k] = 7; f(o); return n.every((k) => Math.abs(o[k] - g(k)) < 1e-9); };
  ok('pose_ops: כל שדה בכל פעולה', n.length > 60 && all((o) => O.copyPose(o, a), (k) => a[k]) && all((o) => O.lerpPose(o, a, b, 0.3), (k) => a[k] + (b[k] - a[k]) * 0.3) && all((o) => O.diffPose(o, a, b), (k) => a[k] - b[k])
    && all((o) => O.addPose(o, a, 2), (k) => 7 + a[k] * 2) && all((o) => O.mixPose(o, a, 0.2, b, 0.3, c, 0.5), (k) => a[k] * 0.2 + b[k] * 0.3 + c[k] * 0.5), n.length + ' שדות');
}

// מחזור צעד: זוויות
for (const [name, v, run] of [['הליכה 1.3', 1.3, 0], ['הליכה 2.2', 2.2, 0], ['ריצה קלה 3.4', 3.4, 0.7], ['ריצה 6.4', 6.4, 1]]) {
  const c = fakeChar(), S = AN.createSolver(c), p = AN.newPose();
  const N = 64, kn = [], hy = [], reach = [];
  for (let i = 0; i < N; i++) {
    AN.gaitPose(p, i / N, v, run, 0, 0); S.solve(p); c.root.updateMatrixWorld(true);
    kn.push(knee(c, 'L')); hy.push(p.hy);
    const a = wp(c.bones.footL); reach.push(Math.hypot(a.x - p.lx, a.y - p.ly, a.z - p.lz));
    if (V && i % 4 === 0) console.log(`  ${(i / N).toFixed(2)} ברך ${kn[i].toFixed(0)}° אגן ${p.hy.toFixed(3)} כף z=${p.lz.toFixed(2)} y=${p.ly.toFixed(2)} זווית ${deg(p.lp).toFixed(0)}° ${AN.CONTACT.L ? 'קרקע' : 'אוויר'}`);
  }
  const s = AN.GAIT.stance(run, v), st = kn.slice(0, Math.floor(s * N)), sw = kn.slice(Math.floor(s * N));
  const stMid = st[Math.floor(st.length / 2)];
  ok(`${name}: ברך בדריכה ${stMid.toFixed(0)}°, בתנופה עד ${Math.max(...sw).toFixed(0)}°, אגן ${Math.min(...hy).toFixed(3)}–${Math.max(...hy).toFixed(3)}`,
    stMid < (run ? 52 : 30) && Math.max(...sw) > (run > 0.9 ? 85 : 45) && Math.max(...sw) < (run ? 130 : 80) && Math.min(...hy) > 0.82, `הגעה: ${Math.max(...reach).toFixed(3)} מ' · נחיתה ${kn[0].toFixed(0)}°`);
}

// מסלול מלא
const c = fakeChar(), body = createBody(c), f = createFoot();
f.x = f.z = 2000; f.prev.x = f.prev.z = 2000; // foot.js מגביל ל-1..3999
const env = { ground: () => 0, boxes: () => [], vehicles: () => [], water: () => false };
const seg = [[1.5, {}], [2, { fwd: 1 }], [2, { fwd: 1, run: true }], [1, { fwd: 1, run: true, side: 1 }], [1.2, {}], [0.1, { jump: true }], [1.5, {}], [1, { side: 1 }], [1, {}], [1, { fwd: 1, run: true }], [0.1, { fwd: 1, run: true, jump: true }], [1.5, { fwd: 1, run: true }], [2, {}]];
let t = 0, slip = 0, slipAt = 0, maxW = 0, maxWAt = '', nPl = 0, slipSum = 0;
const prevQ = {}, prevF = {};
const dt = 1 / 60;
for (const [sec, ctl] of seg) for (let i = 0; i < Math.round(sec / dt); i++) {
  t += dt; stepFoot(f, dt, ctl, env, 0);
  const S = body.S; S.t = t; S.x = f.x; S.z = f.z; S.h = f.heading; S.speed = f.speed; S.run = f.runW; S.turn = f.turn; S.moving = f.moving; S.phase = f.phase; S.grounded = f.grounded; S.vy = f.vy; S.airT = f.airT; S.landK = f.landK;
  body.run(dt);
  c.root.position.set(f.x, f.y, f.z); c.root.rotation.set(0, -f.heading, 0); c.root.updateMatrixWorld(true);
  for (const n of BONES) {
    const q = c.bones[n].quaternion;
    if (prevQ[n]) { const a = 2 * Math.acos(Math.min(1, Math.abs(q.dot(prevQ[n])))) / dt; if (a > maxW) { maxW = a; maxWAt = `${n} ב-${t.toFixed(2)} שנ'`; } prevQ[n].copy(q); } else prevQ[n] = q.clone();
  }
  // החלקה: כף שטוחה על הקרקע (הקרסול בגובה המנוחה ונטייה אפסית) — כמה זזה בעולם בפריים
  for (const s of ['L', 'R']) {
    const p = wp(c.bones['foot' + s]), flat = f.grounded && Math.abs(body.pose[s === 'L' ? 'lp' : 'rp']) < 0.02 && p.y - f.y < DIM.ankleY + 0.004;
    if (flat && prevF[s]) { const d = Math.hypot(p.x - prevF[s].x, p.z - prevF[s].z) / dt; nPl++; slipSum += d; if (d > slip) { slip = d; slipAt = t; } if (V && d > 0.3) console.log('  החלקה', s, t.toFixed(2), d.toFixed(2)); }
    prevF[s] = flat ? p : null;
  }
}
ok('כף שטוחה על הקרקע לא מחליקה (ממוצע < 0.05 מ"ש)', slipSum / nPl < 0.05, `ממוצע ${(slipSum / nPl).toFixed(3)}, שיא ${slip.toFixed(2)} מ"ש ב-${slipAt.toFixed(2)} שנ'`);
ok('שום מפרק לא קופץ (< 32 רד\'/ש)', maxW < 32, `${maxW.toFixed(1)} — ${maxWAt}`);
// דמות סיפור: עמידה → סיבוב במקום (2.4 רד'/ש) → הליכה → עצירה → דיבור → ישיבה: צעדים במקום החלקה, ושום מפרק לא קופץ
{
  const { createNpcAnim } = await import('../../src/systems/player/npc/anim.js');
  for (const posture of [0, 0.6]) {
    const c2 = fakeChar(), a = createNpcAnim(c2, { seed: 9, posture, energy: 0.6, gesture: 'storyteller' });
    let x = 0, z = 0, h = 0, tt = 0, mx = 0, mxAt = '', sl = 0, ns = 0, pk = 0, pq = {}, pf = {};
    const run = (sec, f) => { for (let i = 0; i < sec * 60; i++) {
      tt += dt; f(dt); a.place(x, z, h, dt); a.update(dt); a.apply(x, z, h);
      c2.root.position.set(x, 0, z); c2.root.rotation.set(0, -h, 0); c2.root.updateMatrixWorld(true);
      for (const n of BONES) { const q = c2.bones[n].quaternion; if (pq[n]) { const w = 2 * Math.acos(Math.min(1, Math.abs(q.dot(pq[n])))) / dt; if (w > mx) { mx = w; mxAt = `${n} ב-${tt.toFixed(2)}`; } pq[n].copy(q); } else pq[n] = q.clone(); }
      for (const s of ['L', 'R']) { const p = wp(c2.bones['foot' + s]), on = p.y < DIM.ankleY + 0.004 && a.state() !== 'sit' && Math.abs(a.pose[s === 'L' ? 'lp' : 'rp']) < 0.02; if (on && pf[s]) { const d = Math.hypot(p.x - pf[s].x, p.z - pf[s].z) / dt; sl += d; ns++; pk = Math.max(pk, d); } pf[s] = on ? p : null; }
    } };
    run(2, () => {}); run(1.3, (d) => { h += 2.4 * d; }); run(1, () => {});
    a.set('walk'); run(2.5, (d) => { x += Math.sin(h) * 1.2 * d; z -= Math.cos(h) * 1.2 * d; }); a.set('stand'); run(1.5, () => {});
    a.talk(true); a.say('שלום יוסף, מה שלומך היום? בוא נדבר על המשאית.', 4); run(4, () => {}); a.talk(false);
    for (const g of ['lift', 'count', 'shrug', 'connect']) { a.gesture(g, 1.6); run(2.4, () => {}); }
    a.set('sit'); run(2, () => {}); a.set('stand'); run(2, () => {});
    ok(`דמות (יציבה ${posture}): סיבוב, הליכה, דיבור, מחוות, ישיבה — בלי החלקה ובלי קפיצות`, sl / ns < 0.05 && mx < 26, `החלקה ${(sl / ns).toFixed(3)} (שיא ${pk.toFixed(2)}) מ"ש · מפרק ${mx.toFixed(1)} רד'/ש ${mxAt}`);
  }
}
process.exitCode = fails ? 1 : 0;
