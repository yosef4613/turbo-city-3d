#!/usr/bin/env node
// הפתעות הדרך (r8-road, src/systems/life/road.js): כל הפתעה מופעלת בנהיגה במקשים. נמדד: הופיעה, נראתה בפריים, נעלמה, הכביש פתוח, עד 6 קריאות ציור.
// לאלה שאפשר לעזור בהן — גם עוצרים (הפרס ניתן) וגם ממשיכים (בלי פרס). ובלי --only: התדירות והשמירה.
// שימוש: TC3D_DIST=<בנייה> node tests/city/road.mjs --no-build [--only=house,duck] [--shots=תיקייה] [--q=low] [--var=night|rain|again] [--rules]
import fs from 'node:fs';
import path from 'node:path';
import { open } from '../missions/probe_lib.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3), has = (k) => process.argv.includes('--' + k);
const DIST = process.env.TC3D_DIST || 'dist', OUT = arg('shots', ''), only = arg('only', '').split(',').filter(Boolean), VAR = arg('var', ''), Q = arg('q', 'low');
if (OUT) fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); return !!c; };
const h = await open(DIST, `&q=${Q}`, { width: OUT ? 1100 : 192, height: OUT ? 620 : 108 }, (page) => page.on('console', (m) => { if (/הפתע/.test(m.text())) console.log('  ! ' + m.text().slice(0, 700)); }));
const list = await h.ev((q) => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), L = T.api('life'), G = T.api('render').renderer(), real = G.render, X = (window.X = { ev: [] });
  T.settings.set('quality', q); X.draw = (on) => { G.render = on ? real : () => {}; }; X.draw(false);
  const emit = T.emit; void emit; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // נקודות התחלה: שדרות ורחובות ארוכים וישרים
  const roads = T.api('world').data().roads, cand = []; for (const e of roads.edges) { if (e.bridge || !['avenue', 'street'].includes(e.cls)) continue; let len = 0; for (let i = 1; i < e.pts.length; i++) len += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); if (len > 90) for (const d of [1, -1]) { const p = d > 0 ? e.pts : e.pts.slice().reverse(); cand.push({ x: p[0][0] + (p[1][0] - p[0][0]) * 0.3, z: p[0][1] + (p[1][1] - p[0][1]) * 0.3, h: Math.atan2(p[1][0] - p[0][0], -(p[1][1] - p[0][1])) }); } } X.cand = cand;
  X.start = (k) => {
    T.input.clear(); L.roadEnd(); if (P.vehicle()) { const o = P.vehicle(); P.exit(true); T.stepOnly(2); V.despawn(o); }
    const c = cand[(k * 131 + 17) % cand.length], x = c.x + Math.cos(c.h) * 2.4, z = c.z + Math.sin(c.h) * 2.4; P.teleport(x, z, c.h); T.stepOnly(2); const vid = V.spawn('sedan', { x, z, heading: c.h }, { color: '#1f8f4a' }); P.enter(vid, true); T.stepOnly(20); T.api('traffic').ease(0.35); L.roadPrep(); X.vid = vid; X.path = null; X.stuck = 0; X.maxStuck = 0; X.off = 1.7; X.o = 1.7; return !!X.route();
  };
  X.route = () => { const p = L.roadRoute(); if (!p) return false; X.path = p; X.lens = [0]; for (let i = 1; i < p.length; i++) X.lens.push(X.lens[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); X.i = 1; return X.lens[X.lens.length - 1] > 420; };
  const at = (s) => { const p = X.path, l = X.lens; let i = 1; while (i < p.length - 1 && l[i] < s) i++; const t = Math.max(0, Math.min(1, (s - l[i - 1]) / (l[i] - l[i - 1] || 1))), a = p[i - 1], b = p[i]; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }; };
  X.drive = (want) => {
    const v = V.get(X.vid); let bs = 0, bd = 1e9; for (let i = Math.max(1, X.i - 3); i < Math.min(X.path.length, X.i + 8); i++) { const a = X.path[i - 1], b = X.path[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((v.x - a[0]) * dx + (v.z - a[1]) * dz) / l2)), d = Math.hypot(a[0] + dx * t - v.x, a[1] + dz * t - v.z); if (d < bd) { bd = d; bs = X.lens[i - 1] + Math.sqrt(l2) * t; X.i = i; } } X.s = bs;
    const q = at(bs + 7 + v.speed * 0.5), x = q.x + Math.cos(q.h) * X.o, z = q.z + Math.sin(q.h) * X.o, err = wrap(Math.atan2(x - v.x, -(z - v.z)) - v.heading), s = (k, on) => (on ? T.input.hold(k) : T.input.release(k)); if (Math.abs(err) > 0.4) want = Math.min(want, 6);
    X.block = null; let pass = false, onc = false; for (const o of V.list()) { if (o.id === X.vid) continue; const dx = o.x - v.x, dz = o.z - v.z, f = dx * Math.sin(v.heading) - dz * Math.cos(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); if (Math.cos(o.heading - v.heading) < -0.5 && f > 0 && f < 45 && r > -4.5 && r < 1) onc = true; if (Math.abs(o.speed) < 0.6 && f > -5 && f < 26 && r > -1.6 && r < 3.4) { pass = true; if (Math.abs(r) > 1.6) continue; } if (f > 1 && f < 8 + v.speed * 1.4 && Math.abs(r) < 1.6) { const w2 = Math.max(0, o.speed * Math.cos(o.heading - v.heading) + (f - 8) * 0.5); if (w2 < want) { want = w2; X.block = o.type; } } }
    X.o += Math.max(-0.12, Math.min(0.12, (pass && !onc ? -0.9 : X.off) - X.o)); if (pass && !onc && X.block && X.stuck < 6) want = Math.max(want, 3);
    s('up', v.speed < want); s('down', v.speed > want + 1 || (want < 0.1 && v.speed > 0.25)); s('left', err < -0.04); s('right', err > 0.04); X.stuck = v.speed < 0.4 && want > 1 ? X.stuck + 0.05 : 0; X.maxStuck = Math.max(X.maxStuck, X.stuck);
  };
  X.go = (sec, want, until) => { const U = new Function('r', 'f', 'X', 'return ' + (until || 'false')); for (let k = 0; k < sec * 20; k++) { X.drive(want); T.stepOnly(3); const r = L.road(), v = V.get(X.vid), f = r.at ? (r.at.x - v.x) * Math.sin(v.heading) - (r.at.z - v.z) * Math.cos(v.heading) : 1e9; X.track(r); if (U(r, f, X)) return 'hit'; if (X.lens[X.lens.length - 1] - X.s < 40 && !X.route()) return 'end'; } return 'time'; };
  X.track = (r) => { if (!r.id) return; const m = X.m; m.shown ||= r.shown; m.near = Math.min(m.near, r.near); if (r.near < 90 && r.at) { const c = T.api('render').camera(), e = c.position.clone().set(r.at.x, T.api('world').heightAt(r.at.x, r.at.z) + 1.2, r.at.z).project(c); if (Math.abs(e.x) < 0.95 && Math.abs(e.y) < 1.1 && e.z < 1) m.frame += 0.05; } if (!r.shown && r.near < 150) m.late++; if (r.shown && r.near > 165) m.far++; };
  X.reset = () => { X.m = { shown: false, near: 1e9, frame: 0, late: 0, far: 0 }; X.money = T.api('economy').money(); };
  X.reset(); { const st = document.createElement('style'); st.textContent = '.tcui{opacity:0!important}'; document.head.appendChild(st); X.ui = (on) => { st.disabled = on; }; }
  return L.roadList();
}, Q);
if (!list) { ok('המערכת עלתה', false); process.exit(1); }
ok('שתים־עשרה הפתעות', list.length === 12, `נבנו ב-${(await h.ev(() => window.__TC3D.api('life').road().builtMs))} מ"ש`); for (const s of list) if (s.draws > 6) ok(`${s.id}: עד 6 קריאות ציור`, false, String(s.draws)); console.log('  ' + list.map((s) => `${s.id} ${s.draws}/${s.verts}`).join(' · '));
const go = (a, b, c) => h.ev(([x, y, z]) => window.X.go(x, y, z), [a, b, c]), road = () => h.ev(() => window.__TC3D.api('life').road());
const shot = async (n) => { if (!OUT) return; await h.ev(() => { X.draw(true); window.__TC3D.stepOnly(1); window.__TC3D.render(); }); await h.page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 78 }); await h.ev(() => X.draw(false)); };
const setup = (id) => h.ev(([id, v]) => { const T = window.__TC3D, M = T.api('missions'); T.setTime(v === 'night' ? 21 : 11); T.api('render').setWeather(v === 'rain' ? 'rain' : 'clear', 0); const E = T.api('economy'); if (id === 'mascot' && !E.businesses('biz').some((a) => a.owned)) { E.add(200000, 'test'); for (const a of E.businesses('biz')) if (E.buyBusiness ? E.buyBusiness(a.id) : E.buyAsset && E.buyAsset(a.id)) break; } T.api('life').roadMem(id, v === 'again' ? { n: 1, help: 1, day: 0, wins: 1 } : { n: 0, help: 0, wins: 0 }); }, [id, VAR]);
let k = Number(arg('k', 0)); const whys = [];
async function begin(id) { await setup(id); for (let n = 0; n < 40; n++) { if (!(await h.ev((q) => X.start(q), k++))) continue; await go(3, 13); for (let a = 0; a < 7; a++) { await h.ev(() => X.reset()); const q = await h.ev((i) => { const L = window.__TC3D.api('life'); return L.roadStart(i) || L.road().why; }, id); if (q === true) return n + 1; whys.push(q); await go(1.5, 13); } } return 0; }
if (!has('rules')) for (const s of list.filter((q) => !only.length || only.includes(q.id))) for (const mode of s.help && !VAR && !has('pass') ? ['stop', 'pass'] : ['pass']) {
  const e0 = h.errors.length, n = await begin(s.id), tag = `${s.id}${s.help ? ' · ' + (mode === 'stop' ? 'עוצרים' : 'ממשיכים') : ''}`; if (!ok(`${tag}: נמצא מקום`, n > 0, n ? `ניסיון ${n}` : whys.slice(-60).join(' '))) { whys.length = 0; continue; } whys.length = 0;
  if (process.argv.includes('--why')) console.log('  ', whys.join(' ')); const nm = `${s.id}${VAR ? '_' + VAR : ''}${mode === 'stop' ? '_stop' : ''}`, moving = ['house', 'duck'].includes(s.id); await go(40, 13, 'r.near < 32'); await shot(nm + '_1'); await go(30, moving ? 9 : 11, moving ? 'r.near < 15' : s.id === 'balloon' || s.id === 'kites' || s.id === 'clouds' ? 'r.near < 26' : 'r.near < 15'); if (moving) await go(3, 7.5); await shot(nm + '_2');
  if (mode === 'stop') { await h.ev(() => { X.off = 2.2; }); if (s.id === 'washer') await go(30, 13, 'f < 1.5'); else await go(20, 5, 'f < 9'); await go(4, 0); await shot(nm + '_3'); await go(5, 0); await shot(nm + '_4'); await go(5, 0); }
  await go(75, moving ? 9 : 12, '!r.id'); const r = await h.ev(() => ({ m: X.m, stuck: X.maxStuck, block: X.block, id: window.__TC3D.api('life').road().id, st: window.__TC3D.api('life').road(), paid: window.__TC3D.api('economy').money() - X.money, vis: window.__TC3D.api('life').roadList().length }));
  const help = await h.ev((i) => window.__TC3D.api('life').roadMem(i).help, s.id), base = VAR === 'again' ? 1 : 0, err = h.errors.slice(e0);
  ok(tag, r.m.shown && r.m.frame > 2 && !r.m.far && !r.id && r.stuck < 9 && !err.length && (mode === 'stop' ? help === 1 && r.paid > 0 : help === base), `בפריים ${r.m.frame.toFixed(1)} שנ' · הכי קרוב ${r.m.near.toFixed(0)} מ' · ${r.id ? 'לא נעלמה!' : 'נעלמה'} · עמד ${r.stuck.toFixed(1)}${r.stuck > 3 ? ' (' + r.block + ')' : ''} · ₪${r.paid}${r.m.far ? ' · נראית מרחוק ' + r.m.far : ''} ${err.slice(0, 2).join(' | ').slice(0, 500)}`);
}
if (!only.length || has('rules')) { // התדירות: נסיעה רצופה של כ-13 דקות משחק, בלי להפעיל כלום
  await setup('house'); await h.ev(() => { const T = window.__TC3D, L = T.api('life'); L.roadReset(); X.log = []; X.last = null; X.start(3); X.km = 0; });
  const log = []; let kk = 40; const t0 = Date.now(); for (let i = 0; i < 90 && Date.now() - t0 < 150000; i++) { const r = await h.ev(() => { const L = window.__TC3D.api('life'); let e = 'ok'; for (let j = 0; j < 9 && e !== 'end'; j++) { e = X.go(1, 14); const q = L.road(); if (q.id && q.id !== X.last) X.log.push([q.id, q.played, q.driven]); X.last = q.id; } return { e, log: X.log, p: L.road().played }; }); if (r.e === 'end' || (await h.ev(() => X.maxStuck)) > 8) await h.ev((q) => { const L = window.__TC3D.api('life'), v = window.__TC3D.api('vehicles').get(X.vid), c = X.cand[(q * 131) % X.cand.length]; X.maxStuck = 0; if (!L.road().id) { window.__TC3D.api('vehicles').teleport(X.vid, { x: c.x + Math.cos(c.h) * 2.4, z: c.z + Math.sin(c.h) * 2.4, heading: c.h }); window.__TC3D.stepOnly(10); if (v) X.route(); } else X.route(); }, kk++); log.splice(0, 99, ...r.log); if (r.p > 1100) break; }
  ok('הופיעו לבד בנסיעה', log.length >= 2, JSON.stringify(log)); ok('רווח של 4 דקות', log.every((q, i) => !i || q[1] - log[i - 1][1] >= 240)); ok('לא אותה אחת פעמיים', new Set(log.map((q) => q[0])).size === log.length);
  const s = await h.ev(() => { const T = window.__TC3D, L = T.api('life'); L.roadEnd(); L.roadMem('turtle', { n: 2, help: 1, day: 3 }); const a = L.road().played; return { a, st: T.api('life').roadMem('turtle') }; }); ok('הזיכרון נשמר', s.st.help === 1 && s.a > 0);
}
if (h.errors.length) console.log('שגיאות:', [...new Set(h.errors)].slice(0, 5).join('\n').slice(0, 1500));
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); await h.close(); process.exit(bad ? 1 : 0);
