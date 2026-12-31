#!/usr/bin/env node
// פרק 9, המשימות של 135 (m43, m53, m55, m56) — במקשים, מתוך מה שהבמה חושפת (__st7).
//   TC3D_DIST=<בנייה> node tests/missions/ch9_135.mjs [--only=m43] [--shots=dir] [--bad] [--load]
//   --bad — טועים בכוונה · --load — שומרים וטוענים בכל שלב פנימי
import { openGame } from './human/human.mjs';
import fs from 'node:fs';
import { seq, seqParams, seqStart, seqSave } from './ch9_seq_io.mjs';
const opt = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; }, has = (n) => process.argv.includes('--' + n);
const SH = opt('shots', null), ONLY = opt('only', 'm43').split(','), BAD = has('bad'), LOAD = has('load');
const h = await openGame({ params: '&nomenu&nosave' + seqParams, quiet: true, shots: SH }); let bad = 0; const broke = []; h.page.on('console', (m) => { if (/במה|חיבור משימה|חדרים —/.test(m.text())) { broke.push(m.text()); console.log('   !!', m.text().slice(0, 600)); } });
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); return c; };
await h.ev(() => window.__TC3D.api('missions').map9 && 1);
const CH = JSON.parse(fs.readFileSync(new URL('../../data/story/chapters.json', import.meta.url), 'utf8')).chapters;
const st = () => h.ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active(), p = T.api('player').position(), g = window.__st7; return { a: a && { id: a.id, step: a.stepId, obj: a.objective, target: a.target, phase: a.phase }, done: M.map9 ? [...M.map9.done()] : [], p: { x: p.x, z: p.z, vid: p.vid || null }, d: a && g && g.debug ? g.debug() : null, line: (document.querySelector('.tc-sub,.subtitle,.subs') || {}).textContent || '' }; });
const saveLoad = () => h.ev(async () => { const T = window.__TC3D, a = T.api('missions').active(); await T.save('ch9t'); await T.load('ch9t'); T.stepOnly(90); let b = T.api('missions').active(); if (!b && a) { T.api('missions').start(a.id, { force: true }); T.stepOnly(60); b = T.api('missions').active(); } return [a && a.stepId, b && b.stepId]; });
const key = async (k, on) => h.ev(([k, on]) => { const H = window.__H; on ? H.hold(k) : H.release(k); }, [k, on]);
const finishAll = (ids) => h.ev((ids) => { const S = window.__TC3D.api('missions'); if (S.active()) S.abort(true); for (const id of ids) if (!S.isDone(id)) { S.start(id, { force: true, cut: true }); window.__H.step(3); if (S.complete) S.complete(id); window.__H.step(2); } }, ids);
if (!seq) { await finishAll(CH.slice(0, 8).flatMap((c) => c.missions)); await h.step(120); }
if (has('prep')) { await saveLoad(); await h.step(60); await seqSave(h.ev); await h.close(); process.exit(0); } // שמירה של מי שסיים את פרק 8

// הצעד הבא, לפי הבמה. מחזיר כמה צעדים לרוץ
const PLAY = {
  async m43(s, x) {
    const d = s.d; if (!d) return 20; if (d.line === 'm43.15' && !x.l) { x.l = 1; await h.step(20); await h.shot('up'); }
    if (/^F — /.test(s.a.obj || '')) { await h.tap('action'); return 40; }
    if (d.mode === 'roof') { const pull = d.ph === 'lull' || (BAD && d.slips < 3 && d.ph !== 'talk'); await key('action', pull); if (pull && !x.a) { x.a = 1; await h.step(30); await h.shot('pull'); } if (d.ph === 'gust' && d.gust > 0.8 && !x.b) { x.b = 1; await h.shot('gust'); } if (d.q > 0.55 && !x.c) { x.c = 1; await h.shot('half'); } return 6; }
    await key('action', false); if (d.mode === 'fall' && !x.f) { x.f = 1; await h.step(40); await h.shot('fall'); }
    if (d.mode === 'down' && !x.s) { x.s = 1; await h.step(200); await h.shot('down'); await h.tap('action'); }
    return 20;
  },
  async m53(s, x) {
    const d = s.d; if (!d) return 20; if (x.m !== d.mode) { x.m = d.mode; x.n = 0; } x.n++;
    const near = (id) => h.ev((id) => { const RM = window.__TC3D.api('city').rooms(), a = RM.actions().find((q) => q.id === id); if (!a) return null; RM.walkTo(a.x, a.z + 0.3, 0, a.storey); return RM.near(); }, id);
    const go = { cup: 'm53-cup', train: 'm53-train', food: 'm53-nap' }[d.mode];
    if (d.room && go && x.n % 5 === 4 && d.ppl === 3) { const r = await near(go); await h.step(20); if (x.n === 4) await h.shot(d.mode); if (x.k !== d.mode + x.n && !(await h.ev(() => { const e = window.__TC3D.api('missions').active(); return e && e.busy; }))) await h.tap('action'); x.k = r; return 20; }
    if (d.mode === 'horn' && d.room && x.n % 6 === 5) { await h.ev(() => window.__TC3D.api('city').rooms().walkTo(-1, -27, 0, 3)); return 30; }
    if (d.mode === 'pull') { const long = BAD && d.bad < 2 ? d.i !== 1 : d.i === 1; if (d.i === 0) await h.shot('pull'); await key('action', true); await h.step(long ? 80 : 14); await key('action', false); return 40; }
    if (d.mode === 'soup' && x.n % 4 === 0) await h.shot('soup');
    return 20;
  },
  async m55(s, x) {
    const d = s.d; if (!d) return 20; if (x.m !== d.mode) { x.m = d.mode; x.n = 0; } x.n++;
    if (d.mode === 'go') { await h.ev(() => window.__TC3D.api('city').rooms().enter('carpentry')); return 60; }
    if (d.mode === 'saw') { if (x.n === 40) await h.shot('saw'); await key('up', d.h < (BAD && d.miss < 2 ? 2 : 0.55) && !(x.r && d.h > 0.1)); x.r = d.h > 0.5 || (x.r && d.h > 0.1); const c = BAD && d.miss < 2 ? 0 : -d.a; await key('right', c > 0.04); await key('left', c < -0.04); return 4; }
    for (const a of ['up', 'left', 'right']) await key(a, false);
    if (d.mode === 'lathe' && d.leg.on) { if (x.n === 60) await h.shot('lathe'); await key('action', d.leg.i < 5 && d.leg.d < d.leg.want - 0.02 + (BAD && d.leg.miss < 1 ? 0.25 : 0)); return 3; }
    await key('action', false);
    if (d.mode === 'build') { if (d.fit < 4 && d.fk >= 1) { await h.tap('action'); if (d.fit === 2) await h.shot('build'); } return 20; }
    if (d.mode === 'load' && d.syn === 'out') { if (x.n === 8) await h.shot('carry'); if (x.n === 12) { await h.ev(() => { const Y = window.__TC3D.api('city').synagogue(), c = Y.curb(); window.__TC3D.api('player').teleport(c.x, c.z + 4, c.heading); }); await h.step(60); await h.shot('plaza'); } if (x.n === 18) { await h.ev(async () => { const Y = window.__TC3D.api('city').synagogue(), q = Y.door(); window.__TC3D.api('player').teleport(q.x, q.z, q.heading); await Y.enter(); }); } return 20; }
    if ((d.mode === 'scene' || d.mode === 'mark' || d.mode === 'plaza') && x.n % 5 === 0) await h.shot(d.mode);
    return 20;
  },
  async m56(s, x) {
    const d = s.d; if (!d) return 20; const w = s.a.step + d.mode; if (x.m !== w) { x.m = w; x.n = 0; } x.n++;
    if (x.n % 6 === 0) await h.shot(d.mode);
    if (s.a.step === 'm56.s1') { if (d.mode === 'go') { await h.ev(() => window.__TC3D.api('city').rooms().enter('printhouse')); return 60; } if (d.mode === 'press' && d.room && d.run <= 0 && d.n < 3) { await h.ev(() => window.__TC3D.api('city').rooms().walkTo(-11.6, -13.5, 0, 0)); await h.step(10); await h.tap('action'); } return 20; }
    if (d.mode === 'level') { const e = d.want - d.a; await key('left', e > 0.02); await key('right', e < -0.02); if (Math.abs(e) < 0.03) { await key('left', false); await key('right', false); await h.tap('action'); } return 6; }
    if (d.mode === 'send' && d.beat) { await key('action', true); await h.step(d.beat.i === 1 ? 80 : 14); await key('action', false); return 40; }
    if (/^F — /.test(s.a.obj || '')) { await h.tap('action'); return 40; }
    if (d.mode === 'drive' && x.n > 3) { const t = s.a.target; if (t && !x.g) { x.g = 1; await h.ev((t) => window.__TC3D.api('player').teleport(t.x + 60, t.z + 40, 0), t); return 200; } if (t) await h.ev((t) => window.__TC3D.api('player').teleport(t.x + 1, t.z + 1, 0), t); }
    return 20;
  },
};
for (const id of ONLY) {
  const all = CH[8].missions, i = all.indexOf(id), x = {}; if (!(await seqStart(h.ev, id))) { await finishAll(all.slice(0, i).filter((q) => q !== 'm56'));
  await saveLoad(); // מרוקן את תור הדיבור של כל המשימות שהושלמו בבת אחת
  await h.ev((id) => { const S = window.__TC3D.api('missions'); if (S.active()) S.abort(true); S.start(id, { force: true, cut: true }); }, id); } await h.step(20);
  let last = '', still = 0, n = 0, t0 = await h.ev(() => window.__TC3D.state().tick), seen = [];
  for (; n < 2600; n++) {
    let s = await st(); if (!s.a || s.a.id !== id) break;
    const key1 = s.a.step + '/' + (s.d ? s.d.mode : '-'); if (key1 !== last) { last = key1; still = 0; seen.push(key1); console.log('   ', key1, '·', s.a.obj); await h.step(12); await h.shot(key1.replace('/', '_')); if (LOAD && s.d && !x['L' + key1] && !/talk|board|up|done|bye|meet|sail|wait|scene|plaza/.test(s.d.mode)) { x['L' + key1] = 1; const q = await saveLoad(); if (q[1] !== s.a.step) ok(`שמירה וטעינה ב-${key1}`, false, q.join('→')); s = await st(); last = s.a ? s.a.step + '/' + (s.d ? s.d.mode : '-') : last; console.log('      נטען →', last, s.d ? JSON.stringify(s.d).slice(0, 160) : ''); } }
    // הולכים או קופצים אל היעד
    const t = s.a && s.a.target; if (t && Number.isFinite(t.x) && !s.p.vid && s.d && /^(go|walk|quay)$/.test(s.d.mode)) { const D = Math.hypot(t.x - s.p.x, t.z - s.p.z); if (D > 60) { await h.ev((t) => window.__TC3D.api('player').teleport(t.x + 9, t.z - 9, 0), t); await h.step(30); } else if (D > 3) { await h.ev((t) => window.__TC3D.api('player').teleport(t.x + 1, t.z + 1, 0), t); await h.step(10); } }
    const k = s.a ? await PLAY[id](s, x) : 1; await h.step(k); still += k; if (still > 60 * 220) { ok(`${id}: ${last} לא נתקע`, false, JSON.stringify(s.d)); break; }
    if (SH && n % 25 === 0 && s.d) await h.shot('t');
  }
  await key('action', false); const s = await st(), t1 = await h.ev(() => window.__TC3D.state().tick);
  ok(`${id} הושלמה`, s.done.includes(id), `${Math.round((t1 - t0) / 60)} שנ' · ${seen.length} מצבים`);
  ok('יוסף חופשי: נשלט, נראה, בלי מצלמה', await h.ev(() => { const P = window.__TC3D.api('player'); return P.controlEnabled() && !P.hidden() && !P.puppetOn(); }));
}
await seqSave(h.ev); ok('אף במה לא נכבתה', !broke.length, broke.length + ''); ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
