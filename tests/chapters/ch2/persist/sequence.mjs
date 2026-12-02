#!/usr/bin/env node
// [סבב 7, פרק 2, סוכן C] הפרק ברצף אחד: m06→m10 בבוט במקלדת אמיתית (?test&rstill&keys), בלי force ובלי complete באמצע
// (מותר "נסה שוב" — G — כשהבוט נכשל). ההגעה לפרק 2: m01–m05 בכוח (קיצור "כדי להגיע למקום"), והשחקן בטנדר הישן ליד המוסך.
// מודד: ההמתנה עד שכל משימה נפתחת (delay), זמן משחק לכל משימה ולפרק, זמן אמת, מה רואים על המסך בזמן ההמתנה,
// וביצועים לכל פריים (CPU של המשחק / ציור / זמן קיר) עם האירועים שקרו בו → /tmp/ch2/C/seq_perf.json.
// שימוש: node tests/chapters/ch2/persist/sequence.mjs [--N=3] [--upto=m10] [--car=oldpickup] [--shots]
import fs from 'node:fs';
import path from 'node:path';
import { launch, openTest, toChapter2, playMission, ok, log, arg, OUT, summary, pct } from './lib.mjs';

const N = Number(arg('--N', 3));
const ADAPT = !arg('--fixed', false); // ברירת מחדל: 3–8 צעדים לפריים לפי הדרך (--fixed — תמיד N)
const UPTO = arg('--upto', 'm10');
const CAR = arg('--car', 'oldpickup');
const SHOTS = !!arg('--shots', false);
const IDS = ['m06', 'm07', 'm08', 'm09', 'm10'];
const RETRY = { m06: 4, m07: 4, m08: 4, m09: 2, m10: 2 };

const browser = await launch();
const G = await openTest(browser);
console.log(`העמוד עלה ב-${G.loadSec.toFixed(1)} שנ'`);
const realT0 = Date.now();
await toChapter2(G, { car: CAR });
await G.step(30);
await G.ev((N) => { window.__perf.S.cpuThr = 25; window.__perf.start('seq'); window.__botN = N; }, N);
const rows = [];
const waits = [];
let prevDone = (await G.st()).tick;
try {
  for (const id of IDS) {
    const r0 = Date.now();
    await G.ev((id) => window.__perf.label(id), id);
    // ההמתנה: מה רואים על המסך באמצע ההמתנה ורגע לפני שהמשימה נפתחת
    const waitInfo = { id, hudMid: null, objective: null, phone: null };
    let s = await G.st();
    let w = 0;
    while (!s.avail.some((a) => a.id === id) && w < 60 * 240) {
      await G.step(60); w += 60;
      s = await G.st();
      if (w === 60 * 20) { waitInfo.hudMid = await G.hud(); waitInfo.objMid = s.ui && s.ui.objective; }
    }
    waitInfo.waitSec = Math.round((s.tick - prevDone) / 60);
    await G.step(20);
    waitInfo.hudAvail = await G.hud();
    waitInfo.objAvail = (await G.st()).ui.objective;
    if (SHOTS) waitInfo.shot = await G.shot(`seq_${id}_available`);
    waits.push(waitInfo);
    log(`המתנה ל-${id}: ${waitInfo.waitSec} שנ' משחק · באמצע: מטרה="${waitInfo.objMid || ''}" · כשנפתחה: מטרה="${waitInfo.objAvail || ''}" · על המסך: ${(waitInfo.hudAvail || '').slice(0, 220)}`);
    const r = await playMission(G, id, { retry: RETRY[id], noSkip: true, N: ADAPT ? undefined : N, adaptive: ADAPT, boost: true, raceSpeed: 34, verbose: true });
    r.realSec = Math.round((Date.now() - r0) / 1000);
    r.waitSec = waitInfo.waitSec;
    rows.push(r);
    const s2 = await G.st();
    prevDone = s2.tick;
    const unl = await G.ev(() => window.__TC3D.state().economy.unlocked);
    ok(`${id}: הושלמה ברצף (משחק ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')}, המתנה ${r.waitSec} שנ', אמת ${Math.round(r.realSec / 60)} דק'${r.failed && r.failed.length ? ', כישלונות: ' + r.failed.join(',') : ''})`, r.completed, `כסף ${s2.money} · unlock: ${unl.join(',')}`);
    if (SHOTS) await G.shot(`seq_${id}_done`);
    if (!r.completed) break;
    if (id === UPTO) break;
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה', false, e.message);
}
const perf = await G.ev(() => { window.__perf.stop(); return window.__perf.take(); });
const se = await G.sysErrors();
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
ok('אין שגיאות בקונסול', !G.errors.length, G.errors.slice(0, 3).join(' | '));
const fin = await G.st();
const flags = await G.ev(() => window.__TC3D.api('missions').progress());
console.log('\nסוף:', JSON.stringify({ money: fin.money, done: flags.done, flags: flags.flags, tod: fin.tod }));
console.log('\nזמנים:');
let tot = 0, totW = 0;
for (const r of rows) { tot += r.secs || 0; totW += r.waitSec || 0; console.log(`  ${r.id}: המתנה ${r.waitSec} שנ' · משחק ${Math.floor((r.secs || 0) / 60)}:${String((r.secs || 0) % 60).padStart(2, '0')} · "נסה שוב" ${r.retries || 0}${r.failed && r.failed.length ? ' (' + r.failed.join(',') + ')' : ''} · אמת ${Math.round((r.realSec || 0) / 60)} דק' · שלבים: ${(r.steps || []).map((x) => x.k.split('|')[0] + '@' + x.t).join(' ')}`); }
console.log(`  פרק 2: משחק ${Math.round(tot / 60)} דק' + המתנות ${Math.round(totW / 60)} דק' = ${Math.round((tot + totW) / 60)} דק' · זמן אמת ${Math.round((Date.now() - realT0) / 60000)} דק'`);
console.log('\nביצועים (כל הפריימים, ' + perf.frames + ' פריימים, ' + perf.steps + ' צעדים, ~' + N + ' צעדים לפריים בנהיגה):');
console.log(`  CPU של המשחק: p50 ${pct(perf.cpu, 0.5)} · p95 ${pct(perf.cpu, 0.95)} · p99 ${pct(perf.cpu, 0.99)} · מרבי ${Math.max(...perf.cpu)} מ"ש`);
console.log(`  זמן קיר (כולל ציור SwiftShader): p50 ${pct(perf.wall, 0.5)} · p95 ${pct(perf.wall, 0.95)} · מרבי ${Math.max(...perf.wall)} מ"ש`);
const heavy = perf.rec.filter((r) => r.cpu > 25).sort((a, b) => b.cpu - a.cpu).slice(0, 25);
console.log('  הפריימים הכבדים (CPU):');
for (const r of heavy) console.log(`   #${r.f} ${r.label} n=${r.n} CPU ${r.cpu} · ציור ${r.render} · קיר ${r.wall} · ${r.top.map((x) => x.join(' ')).join(', ')} · ${r.k} · ${r.evs.join(' ')}${r.after ? ` · אחרי "${r.after[0]}" (+${r.after[1]})` : ''}`);
fs.writeFileSync(path.join(OUT, 'seq_perf.json'), JSON.stringify({ rows, waits, perf, N, car: CAR, notes: G.notes }, null, 1));
if (G.notes.length) console.log('הערות:\n  ' + G.notes.join('\n  '));
await G.close(); await browser.close();
process.exit(summary() ? 1 : 0);
