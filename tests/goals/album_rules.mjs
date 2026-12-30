#!/usr/bin/env node
// האלבום בלי משחק: הדירוג (judge.js), מה נשמר (state.js), איזו תמונה נמחקת כשאין מקום, ושהרשימה data/album/album.json תקינה.
import fs from 'node:fs';
import { judge, project, prune, inHours, better } from '../../src/systems/goals/album/judge.js';
import { freshAlbum, restoreAlbum } from '../../src/systems/goals/album/state.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const V = { x: 0, y: 1.6, z: 0, yaw: 0, pitch: 0, tan: Math.tan((25 * Math.PI) / 180), asp: 1.8 }, cat = (d, x = 0) => ({ x, y: 1.4, z: -d, h: 0.4, w: 0.5 });
const p = project(V, cat(4, 1)); ok('מי שמימין — בימין הפריים', p.x > 0.2 && Math.abs(p.y) < 0.01 && Math.abs(p.z - 4) < 1e-9, p.x.toFixed(2)); ok('מבט לצפון: ‎-z לפנינו, ומזרח (yaw 90°) — ‎+x', project({ ...V, yaw: Math.PI / 2 }, { x: 5, y: 1.4, z: 0, h: 0.4 }).z > 4.9); ok('מבט למעלה מוריד את הנושא', project({ ...V, pitch: 0.3 }, cat(4)).y < -0.3);
const g = (d, x, o) => { const r = judge(V, cat(d, x), o); return r && r.g; }; ok('קרוב ובמרכז: מושלם', g(1.6) === 3); ok('רחוק יותר: טוב', g(3) === 2); ok('רחוק: "רחוק"', g(8) === 1); ok('נקודה: לא נחשב', !g(16)); ok('מחוץ לפריים: כלום', judge(V, cat(3, 4)) === null); ok('מאחור: כלום', judge(V, { ...cat(-3) }) === null);
ok('בצד: לא מושלם', g(1.6, 0.8) < 3); ok('מוסתר: לא נחשב, עם סיבה', judge(V, cat(1.6), { hidden: () => true }).why === 'hidden' && g(1.6, 0, { hidden: () => true }) === 0); ok('חשוך: לכל היותר טוב', g(1.6, 0, { dark: true }) === 2); let asked = 0; judge(V, cat(40), { hidden: () => { asked++; return false; } }); ok('לא בודקים הסתרה למי שממילא לא נכנס', asked === 0);
ok('בניין: מושלם ממרחק נכון', judge(V, { x: 0, y: 0, z: -60, h: 30, w: 30 }, { big: true }).g === 3); ok('בניין רחוק מאוד', !(judge(V, { x: 0, y: 0, z: -900, h: 30, w: 30 }, { big: true }) || {}).g); ok('הטוב קודם', better({ g: 3, p: { s: 0.1, x: 0 } }, { g: 2, p: { s: 0.9, x: 0 } }));
ok('שעות, גם מעבר לחצות', inHours(23, [20, 5]) && inHours(3, [20, 5]) && !inHours(12, [20, 5]) && inHours(17, [16, 20]));
const R = Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, gid: i < 7 ? 'a' : 'b', t: i, bytes: 10, fav: i === 0, pin: i === 1, hung: i === 2 }));
ok('מעבר למכסה: הישנות ביותר, בלי מועדפת, אלבום ובית', prune(R, 'a', { perGame: 5, bytes: 1e9 }).map((r) => r.id).join() === 'p3,p4'); ok('מכסת הנפח: מכל המשחקים', prune(R, 'b', { perGame: 99, bytes: 65 }).map((r) => r.id).join() === 'p3,p4,p5,p6'); ok('אין מה למחוק: כלום', !prune(R.map((r) => ({ ...r, fav: true })), 'a', { perGame: 1, bytes: 1 }).length);
ok('שמירה ישנה או שבורה', JSON.stringify(restoreAlbum(null)) === JSON.stringify(freshAlbum()) && JSON.stringify(restoreAlbum({ pg: { a: [9], b: 'x', c: [2, 'p1', 4] }, prz: 5, gid: 7, hung: [3, 'p1'] })) === JSON.stringify({ pg: { c: [2, 'p1', 4] }, prz: [], gid: '', hung: ['', 'p1'] }));
// הרשימה
const D = JSON.parse(fs.readFileSync(new URL('../../data/album/album.json', import.meta.url), 'utf8')), life = JSON.parse(fs.readFileSync(new URL('../../data/fishing/life.json', import.meta.url), 'utf8')), side = JSON.parse(fs.readFileSync(new URL('../../data/story/side.json', import.meta.url), 'utf8')), goals = JSON.parse(fs.readFileSync(new URL('../../data/goals/goals.json', import.meta.url), 'utf8'));
const ids = new Set(), err = []; for (const q of D.pages) {
  if (ids.has(q.id)) err.push(q.id + ': פעמיים'); ids.add(q.id); const al = D.albums.find((a) => a.id === q.album); if (!al) err.push(q.id + ': אין אלבום ' + q.album); else if (!al.areas.some((a) => a.id === q.area)) err.push(q.id + ': אין אזור ' + q.area);
  if (!q.name || !q.hint || q.hint.length < 8) err.push(q.id + ': בלי שם או רמז'); const f = q.find || {}; if (!f.api && !f.place && !f.sky) err.push(q.id + ': בלי find'); if (f.api && !['npc'].includes(f.api) && !f.kind && !f.cat && f.api !== 'trains') err.push(q.id + ': בלי kind'); if (f.place && ![f.place.x, f.place.z, f.place.h, f.place.w].every(Number.isFinite)) err.push(q.id + ': בלי מקום'); const s = q.shape || {}; if (!s.geo && !s.path && !s.who && !s.api) err.push(q.id + ': בלי צללית');
}
ok('כל שורה באלבום תקינה', !err.length, err.slice(0, 8).join(' | ') || `${D.pages.length} עמודים ועוד ${life.species.length} דגים`); const spots = side.jobs.photo.spots.map((s) => s.id).filter((s) => !D.pages.some((q) => q.find.spot === s)); ok('כל צילומי מרדכי מחוברים לאלבום (חוץ מהמטוס, שיש לו עמוד משלו)', spots.join() === 'photo_planes', spots.join());
ok('אלבום לכל הישג של אלבום', goals.goals.filter((q) => /^album_/.test(q.stat)).every((q) => D.albums.some((a) => 'album_' + a.id === q.stat)));
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
