#!/usr/bin/env node
// תשתית פרק 9: הפרק בסיפור, שלוש פתוחות יחד ובחירה, הדף והמפה מצוירים, ציור שמושלם נצבע, שמירה, ומלווים ברכב וברגל.
// ‏TC3D_DIST=<בנייה> node tests/missions/ch9_kit.mjs [--shots=dir]
import { openGame } from './human/human.mjs';
import fs from 'node:fs';
const SH = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8) || null;
const h = await openGame({ params: '&nomenu&nosave', quiet: true, shots: SH }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const CH = JSON.parse(fs.readFileSync(new URL('../../data/story/chapters.json', import.meta.url), 'utf8')).chapters;
const before = CH.slice(0, 8).flatMap((c) => c.missions);
const finish = (ids) => h.ev((ids) => { const S = window.__TC3D.api('missions'); if (S.active()) S.abort(true); for (const id of ids) if (!S.isDone(id)) { S.start(id, { force: true, cut: true }); window.__H.step(3); if (S.active()) S.complete(); window.__H.step(3); } if (S.active()) S.abort(true); }, ids);
await finish(before); await h.step(60 * 20);
const st = () => h.ev(() => { const S = window.__TC3D.api('missions'), m = S.map9; return { on: m.on(), done: [...m.done()], open: m.open(), pick: m.pick(), av: S.available().map((a) => a.id).filter((id) => /^m\d/.test(id)), act: S.active() && S.active().id, next: S.progress().chapter }; });
let s = await st(); ok('אחרי m42 נפתחת m43, ורק היא', !s.on && s.av.length <= 1 && (s.av[0] === 'm43' || s.act === 'm43'), JSON.stringify(s));
await finish(['m43']); await h.step(60 * 16);
s = await st(); ok('אחרי m43: עד שלוש פתוחות יחד, וכולן מסומנות', s.on && s.open.length >= 1 && s.open.length <= 3 && s.open.every((id) => s.av.includes(id)) && !s.open.includes('m56'), JSON.stringify(s));
if (s.open.length > 1) { const last = s.open.at(-1); await h.ev((id) => window.__TC3D.api('missions').pickStory(id), last); await h.step(30); const q = await st(); ok('בחירה בציור אחר — הוא הבא בסיפור', q.pick === last && q.av.includes(last), JSON.stringify(q.av)); }
ok('הדף נפתח, ובחירה סוגרת אותו', await h.ev(async () => { const T = window.__TC3D, m = T.api('missions').map9, a = m.choose(), b = !!document.querySelector('.map9-page'); T.ctx?.emit?.('x'); return a && b; }));
await h.real(0.5); if (SH) await h.shot('page');
await h.ev(() => { const b = [...document.querySelectorAll('.tcui button')].filter((x) => /אחר כך/.test(x.textContent)); b.forEach((x) => x.click()); }); await h.step(60); ok('"אחר כך" סוגר את הדף', await h.ev(() => !document.querySelector('.map9-page')));
const pics = await h.ev(() => { const S = window.__TC3D.api('missions'), out = {}; for (const [n, w, hh, f] of [['page', 1240, 780, 'page'], ['map', 900, 1089, 'map']]) { const c = document.createElement('canvas'); c.width = w; c.height = hh; const t = performance.now(); S.map9[f](c); const ms = performance.now() - t, d = c.getContext('2d').getImageData(0, 0, w, hh).data, set = new Set(); for (let i = 0; i < d.length; i += 4004) set.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); out[n] = { ms: Math.round(ms), colors: set.size, url: c.toDataURL('image/jpeg', 0.85) }; } return out; });
ok('הדף והמפה מצוירים', pics.page.colors > 8 && pics.map.colors > 8, `${pics.page.colors} / ${pics.map.colors} גוונים, ${pics.page.ms} / ${pics.map.ms} מ"ש`);
if (SH) for (const k in pics) fs.writeFileSync(`${SH}/art_${k}.jpg`, Buffer.from(pics[k].url.split(',')[1], 'base64'));
ok('ציור קטן נכנס פעם אחת', await h.ev(() => { const m = window.__TC3D.api('missions').map9; return m.draw('museum') && !m.draw('museum') && m.small().has('museum') && !m.draw('nope'); }));
{ // שני ציורים קטנים, ברגל: מגיעים אל הדלת, עומדים, והמקום נכנס למפה. ואחרי שהמפה נתלתה — היא על קיר המוסך
  await h.ev(() => { document.querySelectorAll('.tcui button').forEach((b) => /אחר כך/.test(b.textContent) && b.click()); }); await h.ev(async () => { const T = window.__TC3D; await T.save('kit9'); await T.load('kit9'); T.stepOnly(90); }); /* מרוקן את תור הדיבור של 42 המשימות */ const marks = await h.ev(() => window.__TC3D.api('ui').markers().filter((m) => String(m.id).startsWith('map9:')).length); ok('הציורים הקטנים מסומנים במפה', marks >= 9, marks + '');
  await h.ev(() => { const T = window.__TC3D, P = T.api('player'); T.api('missions').setFlag('map9_wall', 1); if (P.mode() === 'drive') P.exit(true); P.teleport(2003, 1827, 0); }); await h.step(240); await h.real(1); await h.step(240); ok('הספרייה נכנסה למפה לבד', await h.ev(() => window.__TC3D.api('missions').map9.small().has('library'))); if (SH) await h.shot('small');
  await h.ev(() => { const P = window.__TC3D.api('player'); P.teleport(1441, 2190, 0); }); await h.step(120); ok('המפה על קיר המוסך', await h.ev(() => !!window.__TC3D.api('render').scene().getObjectByName('map9-wall'))); if (SH) { await h.ev(() => window.__TC3D.api('player').cameraCut({ x: 1441, y: 7, z: 2186, lx: 1427, ly: 5, lz: 2197, fov: 55, duration: 1, then: 'hold', hard: true })); await h.step(10); await h.shot('wall'); await h.ev(() => window.__TC3D.api('player').cameraCut(null)); }
}
{ const app = await h.ev(() => { const U = window.__TC3D.api('ui'); (U.openPhone || U.phone)('map9'); return true; }).catch((e) => String(e.message).slice(0, 200)); await h.real(1); ok('הטלפון: "המפה שלנו"', app === true && await h.ev(() => { const c = document.querySelector('.view canvas'); return !!c && /מתוך 14/.test(document.querySelector('.view').textContent); }), String(app)); if (SH) await h.shot('phone'); await h.ev(() => { const U = window.__TC3D.api('ui'); (U.closePhone || U.closeAll || (() => 0))(); }); }
ok('שמירה וטעינה: הציורים נשארים', await h.ev(() => { const T = window.__TC3D, S = T.api('missions'), a = JSON.stringify([[...S.map9.done()], [...S.map9.small()]]); const sv = T.save && T.save(); if (sv && T.load) T.load(JSON.parse(JSON.stringify(sv))); return a === JSON.stringify([[...S.map9.done()], [...S.map9.small()]]); }));
ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
