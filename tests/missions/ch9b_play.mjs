#!/usr/bin/env node
// פרק 9, המשימות של 134 (m51, m52) — במקשים, מתוך מה שהבמה חושפת (__st7). אותו מבנה כמו ch9_135.mjs.
//   TC3D_DIST=<בנייה> node tests/missions/ch9b_play.mjs [--only=m51] [--shots=dir] [--bad] [--load]
//   --step=2 — מהשלב השלישי · --bad — טועים בכוונה · --load — שומרים וטוענים בכל שלב פנימי
import { openGame } from './human/human.mjs';
import fs from 'node:fs';
import { seq, seqParams, seqStart, seqSave } from './ch9_seq_io.mjs'; // ברצף של כל הפרק: ch9_seq.mjs
const opt = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; }, has = (n) => process.argv.includes('--' + n);
const SH = opt('shots', null), ONLY = opt('only', 'm51,m52').split(','), BAD = has('bad'), LOAD = has('load');
const h = await openGame({ params: '&nomenu&nosave' + seqParams, quiet: true, shots: SH }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); return c; };
await h.ev(() => window.__TC3D.api('missions').map9 && 1);
const CH = JSON.parse(fs.readFileSync(new URL('../../data/story/chapters.json', import.meta.url), 'utf8')).chapters;
const st = () => h.ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active(), p = T.api('player').position(), g = window.__st7; return { a: a && { id: a.id, step: a.stepId, obj: a.objective, target: a.target, phase: a.phase }, done: M.map9 ? [...M.map9.done()] : [], p: { x: p.x, y: p.y, z: p.z, vid: p.vid || null }, d: a && g && g.debug ? g.debug() : null, line: (document.querySelector('.tc-sub,.subtitle,.subs') || {}).textContent || '' }; });
const saveLoad = () => h.ev(async () => { const T = window.__TC3D, a = T.api('missions').active(); await T.save('ch9t'); await T.load('ch9t'); T.stepOnly(90); let b = T.api('missions').active(); if (!b && a) { T.api('missions').start(a.id, { force: true }); T.stepOnly(60); b = T.api('missions').active(); } return [a && a.stepId, b && b.stepId]; });
const key = async (k, on) => h.ev(([k, on]) => { const H = window.__H; on ? H.hold(k) : H.release(k); }, [k, on]);
const finishAll = (ids) => h.ev((ids) => { const S = window.__TC3D.api('missions'); if (S.active()) S.abort(true); for (const id of ids) if (!S.isDone(id)) { S.start(id, { force: true, cut: true }); window.__H.step(3); if (S.complete) S.complete(id); window.__H.step(2); } }, ids);
if (!seq) { await finishAll(CH.slice(0, 8).flatMap((c) => c.missions)); await h.step(120); }

// הליכה במקשים אל נקודה (ריצה כשרחוק)
const walk = (t, r = 1) => h.ev(([t, r]) => { const T = window.__TC3D, H = window.__H, P = T.api('player'), cam = T.api('render').camera(), K = ['up', 'down', 'left', 'right', 'boost']; let still = 0, last = null, d = 0;
  for (let i = 0; i < 260; i++) { const p = P.position(), dx = t.x - p.x, dz = t.z - p.z; d = Math.hypot(dx, dz); if (d < r) break; const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), a = Math.atan2(dx, -dz) - yaw + (still > 16 ? 1.1 : 0), on = [Math.cos(a) > 0.38, Math.cos(a) < -0.38, Math.sin(a) < -0.38, Math.sin(a) > 0.38, d > 6]; K.forEach((q, n) => (on[n] ? H.hold(q) : H.release(q))); H.step(4); const q = P.position(); if (last && Math.hypot(q.x - last.x, q.z - last.z) < 0.02) still += 4; else still = Math.max(0, still - 1); last = q; }
  K.forEach((q) => H.release(q)); return d; }, [t, r]);
const aim = (o) => h.ev((o) => { const H = window.__H; for (const k of ['up', 'down', 'left', 'right', 'handbrake']) (o[k] ? H.hold(k) : H.release(k)); }, o);

// טיסה: אל נקודה, ואז סיבוב צפונה והורדה (place)
const heli = (o) => h.ev((o) => { const T = window.__TC3D, H = window.__H, V = T.api('vehicles'), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); for (let i = 0; i < 24; i++) { const d = window.__st7.debug(), q = d.s; if (!q || !/fly|place/.test(d.mode) || (d.mode === 'place') !== !!o.place) break; const dx = o.x - q.x, dz = o.z - q.z, D = Math.hypot(dx, dz), v = (V.get(q.vid) || {}).speed || 0, k = {}; let hd = Math.atan2(dx, -dz), wantY = o.y;
    if (o.place) { const L = d.L; wantY = D < 2.6 && L.a < 0.3 && Math.abs(wrap(q.heading)) < 0.12 ? o.low + 0.4 : o.low + 5; if (D < 2.6) hd = 0; }
    const e = wrap(hd - q.heading), f = Math.sin(q.heading) * dx - Math.cos(q.heading) * dz, want = Math.max(-3, Math.min(o.place ? 9 : 30 * o.v, f * (o.place ? 0.2 : 0.16))); k.right = e > 0.05; k.left = e < -0.05; if (Math.abs(e) < 0.7 || D < 3) { k.up = v < want - 0.3; k.down = v > want + 0.5; } k.boost = q.y < wantY - 0.6 && q.vs < 3.5; k.handbrake = q.y > wantY + 0.7 && q.vs > -(q.y - wantY > 8 ? 4 : 1.2);
    for (const a of ['up', 'down', 'left', 'right', 'boost', 'handbrake']) (k[a] ? H.hold(a) : H.release(a)); H.step(4); } }, o);
// הצעד הבא, לפי הבמה. מחזיר כמה צעדים לרוץ
const PLAY = {
  async m51(s, x) {
    const d = s.d; if (!d) return 20;
    if (d.mode === 'climb') { await walk(Math.hypot(d.end.x - s.p.x, d.end.z - s.p.z) < 14 ? d.end : d.next, 0.9); return 4; }
    if (d.mode === 'walk') { const W = d.way.concat([d.stand]), D = (q) => Math.hypot(q.x - s.p.x, q.z - s.p.z, ((q.y ?? s.p.y) - s.p.y) * 2); if (D(d.stand) < 2) { await h.tap('action'); return 20; } let b = 0; W.slice(0, -1).forEach((q, i) => { if (D(q) < D(W[b])) b = i; }); let e = 0; W.slice(0, -1).forEach((q, i) => { if (Math.hypot(q.x - d.stand.x, q.z - d.stand.z, (q.y - d.stand.y) * 2) < Math.hypot(W[e].x - d.stand.x, W[e].z - d.stand.z, (W[e].y - d.stand.y) * 2)) e = i; }); await walk(b >= e ? d.stand : W[Math.min(e, b + 1)], 1.1); return 4; }
    if (d.mode === 'aim') { if (BAD && (x.miss = (x.miss || 0) + 1) < 3) { await aim({}); await h.tap('action'); return 30; } if (d.on) { await aim({}); await h.tap('action'); return 20; } await aim({ right: d.yaw < -0.02, left: d.yaw > 0.02, up: d.pit < -0.02, down: d.pit > 0.02 }); return 4; }
    await aim({}); return 20;
  },
  async m52(s, x) {
    const d = s.d; if (!d) return 20; const W = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    if (d.mode === 'go') { await walk(s.a.target || { x: 943, z: 1197 }, 2.5); return 4; }
    if (d.mode === 'sail') { await h.ev((S) => { const T = window.__TC3D, H = window.__H, V = T.api('vehicles'); for (let i = 0; i < 60; i++) { const v = V.get(T.api('player').vehicle()); if (!v) break; const D = Math.hypot(S.x - v.x, S.z - v.z), a = Math.atan2(S.x - v.x, -(S.z - v.z)) - v.heading, e = Math.atan2(Math.sin(a), Math.cos(a)); for (const [k, on] of [['up', v.speed < (D < 45 ? 4 : 12)], ['down', D < 30 && v.speed > 3], ['right', e > 0.08], ['left', e < -0.08]]) (on ? H.hold(k) : H.release(k)); H.step(6); } for (const k of ['up', 'down', 'left', 'right']) H.release(k); }, d.stop); return 4; }
    if (d.mode === 'ready') { await h.tap('action'); return 20; }
    if (d.mode === 'swim') { const near = d.near >= 0; if (near) { await aim({}); await key('action', true); return 12; } await key('action', false); const g = d.goal, dx = g.x - d.p.x, dz = g.z - d.p.z, D = Math.hypot(dx, dz), e = W(Math.atan2(dx, -dz) - d.yaw), ax = d.p.x - d.eagle.x, az = d.p.z - d.eagle.z; /* מקיפים את הנשר */ let ee = e; if (Math.hypot(ax, az) < 2.6 && D > 1.6) ee = W(Math.atan2(dx, -dz) + (x.side || (x.side = e > 0 ? 1 : -1)) * 0.9 - d.yaw); else x.side = 0; await aim({ up: Math.abs(ee) < 0.7 && D > 0.4, right: ee > 0.08, left: ee < -0.08, handbrake: g.y > d.p.y + 0.3 }); return 5; }
    if (d.mode === 'air') { await aim({}); const bad = BAD && (x.bad = (x.bad || 0) + 1) < 14; const sum = d.A.reduce((a, b) => a + b, 0), wx = (d.A[1] - d.A[0]), wz = (d.A[3] - d.A[2]); if (bad) { await aim({ right: true }); await h.step(8); await aim({}); return 10; } if (Math.abs(wx) > 0.12 || Math.abs(wz) > 0.12 || sum < 2.9) { const k = Math.abs(wx) >= Math.abs(wz) && Math.abs(wx) > 0.12 ? (wx > 0 ? 'up' : 'down') : Math.abs(wz) > 0.12 ? (wz > 0 ? 'left' : 'right') : ['up', 'down', 'left', 'right'][d.A.indexOf(Math.min(...d.A))]; await aim({ [k]: true }); await h.step(6); await aim({}); return 14; } return 14; }
    if (d.mode === 'fly' && d.s) { const G = d.gate || { ...d.square, y: 92 }; await heli({ x: G.x, z: G.z, y: G.y, v: BAD && !x.fast ? 1 : 0.62, near: 85 }); x.fast = 1; return 2; }
    if (d.mode === 'place' && d.s) { await heli({ x: d.square.x, z: d.square.z, L: d.L, top: d.top, tw: d.tw, low: d.top + d.EH + d.ROPE, place: 1 }); return 2; }
    if (d.mode === 'up' && !x.up) { x.up = 1; await aim({}); await h.step(100); await h.shot('up2'); }
    await aim({}); return 20;
  },
};
for (const id of ONLY) {
  const all = CH[8].missions, i = all.indexOf(id), x = {}; if (!(await seqStart(h.ev, id))) { await finishAll(all.slice(0, i).filter((q) => q !== 'm56'));
  await saveLoad(); // מרוקן את תור הדיבור של כל המשימות שהושלמו בבת אחת
  await h.ev(([id, from]) => { const S = window.__TC3D.api('missions'); if (S.active()) S.abort(true); S.start(id, { force: true, cut: true, ...(from ? { from } : {}) }); }, [id, +opt('step', 0)]); }
  await h.step(20);
  let last = '', still = 0, n = 0, t0 = await h.ev(() => window.__TC3D.state().tick), seen = [];
  for (; n < 2600; n++) {
    let s = await st(); if (!s.a || s.a.id !== id) break;
    const key1 = s.a.step + '/' + (s.d ? s.d.mode : '-') + (s.d && s.d.mode === 'climb' && s.d.s > 200 ? '2' : ''); if (key1 !== last) { last = key1; still = 0; const again = seen.includes(key1); seen.push(key1); console.log('   ', key1, '·', s.a.obj); await h.step(12); await h.shot(key1.replace('/', '_')); if (LOAD && !again && s.d && !/talk|board|up|done|bye/.test(s.d.mode)) { const q = await saveLoad(); if (q[1] !== s.a.step) ok(`שמירה וטעינה ב-${key1}`, false, q.join('→')); s = await st(); last = s.a ? s.a.step + '/' + (s.d ? s.d.mode : '-') : last; console.log('      נטען →', last, s.d ? JSON.stringify([s.p, s.d]).slice(0, 220) : ''); } }
    // הולכים או קופצים אל היעד
    const t = s.a && s.a.target; if (t && Number.isFinite(t.x) && !s.p.vid && s.d && /^(go)$/.test(s.d.mode)) { const D = Math.hypot(t.x - s.p.x, t.z - s.p.z); if (D > 60) { await h.ev((t) => window.__TC3D.api('player').teleport(t.x, t.z, 0), t); await h.step(30); } else if (D > 3) { await h.ev((t) => window.__TC3D.api('player').teleport(t.x + 1, t.z + 1, 0), t); await h.step(10); } }
    const k = s.a ? await PLAY[id](s, x) : 1; await h.step(k); still += k; if (still > 60 * 220) { ok(`${id}: ${last} לא נתקע`, false, JSON.stringify([s.p, s.a && s.a.obj, s.d])); break; }
    if (SH && n % (+opt('every', 25)) === 0 && s.d) await h.shot('t');
  }
  await key('action', false); const s = await st(), t1 = await h.ev(() => window.__TC3D.state().tick);
  ok(`${id} הושלמה`, s.done.includes(id), `${Math.round((t1 - t0) / 60)} שנ' · ${seen.length} מצבים`);
  ok('יוסף חופשי: נשלט, נראה, בלי מצלמה', await h.ev(() => { const P = window.__TC3D.api('player'); return P.controlEnabled() && !P.hidden() && !P.puppetOn(); }));
}
await seqSave(h.ev); ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
