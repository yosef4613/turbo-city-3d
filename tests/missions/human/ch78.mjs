#!/usr/bin/env node
// פרקים 7–8 כמו שחקן: הטלפון מצלצל, G עונה, נוהגים והולכים במקשים (human.mjs), ואת המשחקונים של הבמות פותר הקוד של ch7_play / ch8_play.
// בסוף: רגעים מתים, מכות, הנחיות ודברים שנתקעו. בלי הקפצות.
// node tests/missions/human/ch78.mjs --from=m31 --upto=m36 [--dist=] [--shots=תיקייה] [--out=קובץ.json]
import fs from 'node:fs'; import path from 'node:path';
import { openGame } from './human.mjs';
import { ROOT, loadWorld } from '../world_node.mjs';
import { createRoadNet } from '../../../src/systems/missions/roadnet.js';
import { nroad } from '../../../src/shared/north.js';
import * as N8 from '../../../src/shared/north8.js';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d, from = arg('from', 'm31'), upto = arg('upto', from), t0 = Date.now();
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), params: '&flow&nosave', quality: 'low' }), ev = h.ev;
await ev(() => { const T = window.__TC3D, I = T.input, held = {}; window.__k = { set(o) { for (const a of ['left', 'right', 'up', 'down', 'action', 'boost', 'handbrake']) { const v = !!o[a]; if (!!held[a] !== v) { held[a] = v; v ? I.hold(a) : I.release(a); } } }, run(n) { for (let i = 0; i < n; i += 5) window.__H.step(5); }, tap(a) { I.tap(a); window.__H.step(2); } }; });
const K = { ev, run: (n) => ev((n) => window.__k.run(n), n), set: (o) => ev((o) => window.__k.set(o), o), tap: (a) => ev((a) => window.__k.tap(a), a), shot: async (n) => { if (h.shotsDir) await h.shot('z_' + n); }, has: () => false, net: createRoadNet(loadWorld().roads), nroad, ...N8,
  st: () => ev(() => { const T = window.__TC3D, M = T.api('missions'), a = M.active(), p = T.api('player').position(), g = window.__st7; return { a: a && { id: a.id, step: a.stepId, phase: a.phase || '', obj: a.objective, target: a.target, intro: !!a.intro }, p: { x: p.x, z: p.z }, vid: T.api('player').vehicle(), d: g && a && !a.intro && g.debug ? g.debug() : null, say: !!(M.speaking && M.speaking()) }; }) };
const cut = (f) => { const s = fs.readFileSync(path.join(ROOT, 'tests/missions', f), 'utf8'), a = s.indexOf('const wrap ='), b = s.indexOf('async function drive(s)'); return new Function(...Object.keys(K), s.slice(a, b) + '\nreturn play;')(...Object.values(K)); };
const SOLVE = { 7: cut('ch7_play.mjs'), 8: cut('ch8_play.mjs') }, act0 = h.act, staged = new Set(), sailed = new Set(), seen = new Set();
h.act = async (s, a, same) => {
  const q = await K.st(); if (q.a && !q.a.intro) (q.d ? staged : seen).add(q.a.step); const ch = +a.id.slice(1) < 37 ? 7 : 8;
  // m34: שיט אמיתי, ישר לפי החץ, ושמירה וטעינה פעם אחת בכל קטע (הסירה חוזרת אל הסימון הקודם וחייבת להיות במים)
  if (q.a && q.a.step === 'm34.s2' && q.d && q.d.mode === 'sail' && q.vid && q.a.target) {
    await K.set({}); const n = q.d.n; if (n && !sailed.has(n)) { sailed.add(n); await ev(async () => { const T = window.__TC3D; await T.save('ch78'); await T.load('ch78'); window.__H.step(90); const M = T.api('missions'); if (!M.active()) { M.start('m34', { force: true }); window.__H.step(120); } }); await h.pull(); return; }
    const last = n === 3, r = await h.driveTo(q.a.target, { pts: [[q.p.x, q.p.z], [q.a.target.x, q.a.target.z]], stopShort: last ? 9 : 40, speed: last ? 9 : undefined, max: 60 * 90 }); if (r.hits) h.note(`m34 קטע ${n}: ${r.hits} מכות בשיט`); if (last) await h.hold('down', 60); return;
  }
  if (q.a && q.d && !q.a.intro && (await SOLVE[ch](q, false))) { await h.pull(); return; }
  if (/^צא מהרכב \(E\), ולך/.test(a.objective || '')) { await h.exitCar(); return; }
  if (/^עלה ל.*\(E\)$/.test(a.objective || '') && a.target && !s.vid) { const d = Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z); if (d > 4) await h.walkTo(a.target, { near: 3.4 }); await h.tap('use'); await h.step(100); return; }
  await K.set({}); if (/^F — החזק/.test(a.objective || '')) { await h.hold('action', 40); return; }
  if (!a.target && !a.need && !a.intro && !/^F — /.test(a.objective || '')) { await h.step(30); return; }
  return act0(s, a, same);
};
const out = []; await h.skipTo(from); if (arg('car')) await ev((t) => { const T = window.__TC3D, P = T.api('player'), p = P.position(); if (P.vehicle()) P.exit(true); const v = T.api('vehicles').spawn(t, { x: p.x + 4, z: p.z, heading: 0 }, { driver: 'none' }); P.enter(v); window.__H.step(60); }, arg('car')); // --car: באיזה רכב מתחילים
// מחכים לצלצול כמו שחקן שעומד במקום, רושמים מה כתוב על המסך עד אז, ועונים ב-G. התשובה פותחת מעבר, ורק אחריו המשימה פעילה
async function answer(id) {
  const t0 = (await h.status()).tick, seen = []; let rang = 0;
  for (let k = 0; k < 400; k++) {
    const q = await ev(() => { const T = window.__TC3D, M = T.api('missions'), f = T.state().missions.flow; return { a: (M.active() || {}).id, f: f && f.phase, id: f && f.id, line: T.state().ui.storyNext || '' }; });
    if (q.line && q.line !== seen.at(-1)) seen.push(q.line);
    if (q.a === id) break; if (q.f === 'ring' && q.id === id && !rang) { rang = (await h.status()).tick; await h.shot(id + '_ring'); await h.tap('mission'); } await h.step(rang ? 10 : 60);
  }
  h.log(`\n── עד ${id}: צלצול אחרי ${rang ? Math.round((rang - t0) / 60) : '?'} שנ׳ · על המסך: ${seen.join(' → ')}`); return (await h.status()).a?.id === id;
}
for (let i = +from.slice(1); i <= +upto.slice(1); i++) { const id = 'm' + i, ok = await answer(id); if (!ok) h.note(id + ': לא התחילה אחרי G'); out.push(await h.play(id, { patience: 1500, guard: 9000, maxFails: 3, running: ok, force: !ok })); }
{ const D = [7, 8].flatMap((c) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/missions_ch${c}.json`), 'utf8')).missions).filter((m) => m.id >= from && m.id <= upto), miss = D.flatMap((m) => m.steps).filter((q) => q.stage && !staged.has(q.id)).map((q) => q.id); if (miss.length) h.note('שלבים שלא שוחקו בבמה שלהם: ' + miss.join(' ')); }
const sys = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; '))).catch(() => []);
console.log('\n===== סיכום ====='); for (const r of out) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · המתנה לפני ${r.waited} שנ׳ · כישלונות ${r.fails.join(',') || 0} · מתים: ${(r.dead || []).join(' ; ') || 'אין'}${r.why ? ' · ' + r.why : ''}`);
for (const n of h.notes) console.log('  ! ' + n); console.log('שגיאות:', sys.join(' | ') || 'אין', '· קונסול:', h.errors.slice(0, 5).join(' | ') || 'אין', '·', Math.round((Date.now() - t0) / 1000), 'שנ׳');
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify({ out, notes: h.notes, timeline: h.timeline }, null, 1)); await h.close(); process.exit(out.every((r) => r.ok) && !sys.length ? 0 : 1);
