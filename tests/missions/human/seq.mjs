#!/usr/bin/env node
// רצף אמיתי: המשחק מוביל לבד ממשימה למשימה (?test&flow), והשחקן רק עונה לטלפון או נוסע אל מי שמחכה. מודד את המעברים.
// node tests/missions/human/seq.mjs --from=m10 --n=3 [--dist=] [--shots=dir] [--fails=3] [--quiet] [--late] (--late: לא עונה לצלצול הראשון)
import { openGame } from './human.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || d, has = (k) => process.argv.includes('--' + k);
const from = arg('from', 'm01'), n = +arg('n', 3), t0 = Date.now();
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), quiet: has('quiet'), params: '&flow&nosave' });
const st = () => h.ev(() => { const T = window.__TC3D, m = T.state().missions; return { f: m.flow, line: T.state().ui.storyNext || '', id: m.active ? m.active.id : null, comms: !!m.comms, tick: T.state().tick }; });
// דילוג לפי סדר הסיפור עד המשימה שבודקים
const sk = await h.ev((to) => {
  const T = window.__TC3D, M = T.api('missions'), H = window.__H, seq = [];
  for (let k = 0; k < 60; k++) {
    let id = null;
    for (let w = 0; w < 60 && !id; w++) { const a = M.active(); id = a ? a.id : (T.state().missions.flow || {}).id || null; if (!id) H.step(60); }
    if (!id || id === to) return { seq, at: id };
    const a = M.active(); if (!a) M.start(id, { force: true, cut: true }); H.step(5); M.complete(); H.step(5); seq.push(id);
  }
  return { seq, at: null };
}, from);
// הדילוג משאיר כמה מכוניות של משימות באותה נקודה, זו בתוך זו, והנהג נתקע ביניהן: משאירים רק אחת
const extra = await h.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), me = T.api('player').vehicle(), L = V.list().filter((v) => v.driver !== 'ai' && v.id !== me), keep = []; let n = 0; for (const v of L) { if (keep.some((k) => Math.hypot(k.x - v.x, k.z - v.z) < 4)) { V.despawn(v.id); n++; } else keep.push({ x: v.x, z: v.z }); } window.__H.step(30); return n; });
if (extra) console.log('מכוניות כפולות שהוסרו:', extra);
console.log('דילגתי:', sk.seq.join(' '), '→', sk.at);
for (let k = 0; k < 300 && (await st()).comms; k++) await h.ev(() => { for (let i = 0; i < 6; i++) { window.__H.tap('action', 2); window.__H.step(20); } });
await h.ev(() => { const E = window.__TC3D.api('police'); if (E.clear) E.clear('test'); }); await h.pull(); h.timeline.length = 0;
const out = [];
for (let i = 0; i <= n; i++) { // בסיבוב האחרון — רק המעבר אל המשימה הבאה
  const a0 = (await h.status(true)).tick, tr = { rings: 0, missed: 0, lines: [], g: 0, how: '' };
  let s = await st(), last = '', guard = 0;
  while (!s.id && guard++ < 260) {
    const f = s.f || {}, key = [f.id, f.kind, f.phase, s.line].join('|');
    if (key !== last) { console.log(`   ⋯ ${Math.round((s.tick - a0) / 60)} שנ׳ ${key}`); tr.lines.push(key); last = key; await h.shot(`tr_${f.id || 'x'}_${f.kind || ''}_${f.phase || ''}`); }
    tr.how = f.kind || tr.how;
    if (f.phase === 'ring') { if (has('late') && !tr.missed) { await h.step(60 * 16); tr.missed++; } else { tr.g++; await h.tap('mission'); await h.step(30); } }
    else if (f.kind === 'wait' || f.kind === 'event') {
      const av = (await h.status(true)).avail.find((a) => a.id === f.id), q = await h.status();
      if (av && av.x != null) { const d = Math.hypot(av.x - q.p.x, av.z - q.p.z); if (d > 12) { if (!q.vid && d > 90) await h.nearestCar(400); if ((await h.status()).vid) await h.driveTo(av, { stopShort: 7 }); else await h.walkTo(av, { near: 3, max: 3600 }); } else await h.step(60); } else await h.step(60);
    } else await h.step(60);
    s = await st();
  }
  if (!s.id) { console.log('✗ המשחק לא המשיך לבד:', JSON.stringify(s)); await h.shot('tr_STUCK'); break; }
  const wait = Math.round((s.tick - a0) / 60);
  console.log(`→ ${s.id} התחילה אחרי ${wait} שנ׳ (${tr.how}, G ${tr.g})`);
  { const c = await h.ev(() => { const T = window.__TC3D, p = T.api('player').position(), k = T.api('render').camera().position; T.render(); return { in: !!T.api('home').inside(), cam: Math.round(Math.hypot(k.x - p.x, k.z - p.z)) }; });
    if (c.in || c.cam > 60) { h.note(`${s.id} התחילה כשהשחקן ${c.in ? 'עוד בתוך הבית' : 'רחוק מהמצלמה (' + c.cam + " מ')"}`); } else console.log(`   ✓ במעבר ל-${s.id}: לא בתוך מבנה, המצלמה ${c.cam} מ' מהשחקן`); }
  if (i === n) { await h.shot('tr_next_' + s.id); out.push({ id: s.id, ok: true, secs: 0, lines: 0, fails: [], dead: [], wait, how: tr.how, why: '(רק המעבר)' }); break; }
  const r = await h.play(s.id, { running: true, maxFails: +arg('fails', 3), noForce: true });
  out.push({ ...r, wait, how: tr.how, tr });
  if (!r.ok) break;
}
const sys = await h.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; '))).catch(() => []);
console.log('\n===== רצף =====');
for (const r of out) console.log(`${r.ok ? '✓' : '✗'} ${r.id} · מעבר ${r.wait} שנ׳ (${r.how}) · ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · שורות ${r.lines} · כישלונות ${r.fails.join(',') || 0} · מתים ${r.dead.join(' ; ') || 'אין'} ${r.why || ''}`);
for (const x of h.notes) console.log('  ! ' + x);
console.log('מערכת:', sys.join(' | ') || 'אין', '· קונסול:', h.errors.slice(0, 5).join(' | ') || 'אין', '· זמן אמת', Math.round((Date.now() - t0) / 1000), 'שנ׳');
await h.close(); process.exit(0);
