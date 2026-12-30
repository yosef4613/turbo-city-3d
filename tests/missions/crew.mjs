#!/usr/bin/env node
// בדיקת "הצוות מדבר" (סבב 8, r8-crew): src/systems/missions/crew_chatter.js + data/story/crew_chatter.json.
//  א) נתונים (Node): 38/27/27 שורות (ריבי/שמואל/שוקי) ו-10/10/6 (חני/אסתי/מלכי, r8), מזהים crew.<char>.NN ייחודיים,
//     אירועים ותנאים מוכרים, כל שורה (וכל מעבר של מרדכי — handoff) בתור ההקלטות (אותו טקסט, todo, ‏prio 3, הקול והסגנון
//     של הדמות), "שבתאי" (לא "שבתי"), cast (משקל, every, delivery), ותוכניות הרדיו החדשות מול QUEUE_shows.json.
//  ג) סימולציה (Node, createCrew עם עולם מדומה): חני/אסתי/מלכי מצטרפות בזמן (m04/m05/m03), ריבי מדברת יותר משלושתן
//     יחד, אסתי — רק ברכב עם רדיו דולק, radio (מוקלטת, אחרי המעבר של מרדכי) או ticker (לא מוקלטת), ו-every נשמר.
//  ב) בדפדפן (?test=missions&crew&crewgap=20): תגובה לסוף משימה (m07 → ריבי), הקצב (שורה אחת בכל מרווח, העדיפות הגבוהה),
//     לא אותה שורה ברצף, שקט בזמן משימה / טלפון פתוח / הגדרה כבויה, עמידה במקום ("נרדמת?"), שמירה וטעינה, קול (?crewvoice),
//     אסתי ברדיו: ticker (לא מוקלטת) / radio עם כתובית "ברדיו" (?crewvoice), ושקט כשהרדיו כבוי.
// שימוש: node tests/missions/crew.mjs [--no-build] [--only=a|b|c]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, readJson } from './world_node.mjs';

const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const run = (k) => !ONLY.length || ONLY.includes(k);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---------- א) נתונים ----------
if (run('a')) {
  console.log('— א) נתונים');
  const D = readJson('data/story/crew_chatter.json');
  const Q = new Map(readJson('data/voices/QUEUE.json').queue.map((q) => [q.key, q]));
  const C = new Map(readJson('data/story/characters.json').characters.map((c) => [c.id, c]));
  const ids = new Set();
  for (const ch of readJson('data/story/chapters.json').chapters) for (const m of readJson(ch.file).missions) ids.add(m.id);
  const L = D.lines;
  const H = D.handoff || [];
  const n = (c) => L.filter((l) => l.char === c).length;
  ok('38 שורות לריבי, 27 לשמואל, 27 לשוקי', n('rivi') === 38 && n('shmuel') === 27 && n('shuki') === 27, `${n('rivi')}/${n('shmuel')}/${n('shuki')}`);
  ok('r8: 10 שורות לחני, 10 לאסתי, 6 למלכי — וריבי יותר משלושתן יחד', n('chani') === 10 && n('esti') === 10 && n('malki') === 6 && n('rivi') > n('chani') + n('esti') + n('malki'), `${n('chani')}/${n('esti')}/${n('malki')} מול ${n('rivi')}`);
  const badId = L.concat(H).filter((l) => !new RegExp(`^crew\\.${l.char}\\.\\d\\d$`).test(l.id));
  ok('מזהים crew.<char>.NN, ייחודיים', !badId.length && new Set(L.concat(H).map((l) => l.id)).size === L.length + H.length, badId.map((l) => l.id).join(' '));
  ok('המעבר של מרדכי לאסתי (handoff): 4–6 שורות של מרדכי, קצרות', H.length >= 4 && H.length <= 6 && H.every((h) => h.char === 'mordechai' && h.text.length <= 80 && /אסתי/.test(h.text)), H.length + '');
  ok('הצטרפות: מלכי אחרי m03 (עם ריבי), חני אחרי m04 (העבודות), אסתי אחרי m05 ("קול טורבו")', D.join.malki === 'm03' && D.join.chani === 'm04' && D.join.esti === 'm05', JSON.stringify(D.join));
  const CA = D.cast || {};
  const castOk = Object.entries(CA).every(([ch, c]) => C.has(ch) && (c.delivery == null || c.delivery === 'radio') && (c.weight == null || c.weight >= 0) && (c.every == null || c.every >= 0));
  const w = (ch) => (CA[ch] && CA[ch].weight != null ? CA[ch].weight : 1);
  ok('cast: דמויות קיימות; אסתי ברדיו; ריבי — המשקל הגבוה ביותר, והחדשות מתחת ל-1', castOk && CA.esti && CA.esti.delivery === 'radio' && ['chani', 'esti', 'malki'].every((ch) => w(ch) < 1 && w('rivi') > w(ch)) && Object.keys(CA).every((ch) => w('rivi') >= w(ch)), JSON.stringify(CA));
  const KC = new Set(['after', 'mission', 'job', 'win', 'late', 'big', 'clean', 'near', 'raceOpen', 'jobsOpen']);
  const badEv = L.filter((l) => !D.events[l.event] || Object.keys(l.condition || {}).some((k) => !KC.has(k)));
  ok('כל אירוע ותנאי מוכרים', !badEv.length, badEv.map((l) => l.id).join(' '));
  const badRef = L.filter((l) => { const k = l.condition || {}; return (k.after && !ids.has(k.after)) || (k.mission && !ids.has(k.mission)) || (k.near && !(k.near in D.rules.places)); });
  ok('תנאים מפנים למשימות ולמקומות קיימים', !badRef.length && Object.values(D.join).every((m) => ids.has(m)), badRef.map((l) => l.id).join(' '));
  const badQ = L.concat(H).filter((l) => { const q = Q.get(l.id); const c = C.get(l.char); return !q || q.text !== l.text || q.char !== l.char || !['todo', 'done'].includes(q.status) || q.prio !== 3 || q.voice !== c.geminiVoice || q.style !== c.style || q.src !== 'data/story/crew_chatter.json'; });
  ok('כל שורה בתור ההקלטות (טקסט, todo או done, ‏prio 3, קול וסגנון)', !badQ.length, badQ.map((l) => l.id).join(' '));
  const QQ = readJson('data/voices/QUEUE.json');
  const sum = Object.values(QQ.byChar).reduce((a, b) => a + b, 0);
  ok('QUEUE: total ו-byChar מעודכנים', QQ.total === QQ.queue.length && sum === QQ.total, `${QQ.total} / ${QQ.queue.length} / ${sum}`);
  ok('"שבתאי" — לא "שבתי"', !L.some((l) => /שבתי/.test(l.text)));
  ok('שורות קצרות (≤ 120 תווים)', L.every((l) => l.text.length <= 120), Math.max(...L.map((l) => l.text.length)) + '');
  // אסתי ברדיו: מחזירה למרדכי בסוף רוב הדיווחים ("מרדכי, אליך" / "חזרה לאולפן")
  const back = L.filter((l) => l.char === 'esti' && /מרדכי|לאולפן/.test(l.text)).length;
  ok('אסתי מחזירה למרדכי ברוב הדיווחים', back >= 8, back + '/10');

  // ---------- תוכניות הרדיו של הבנות (r8): shows.json מול QUEUE_shows.json ----------
  const NEW = new Set(['chani', 'esti', 'malki']);
  const SH = readJson('data/radio/shows.json');
  const QSJ = readJson('data/voices/QUEUE_shows.json');
  const QS = new Map(QSJ.queue.map((q) => [q.key, q]));
  const mine = (x) => (x.speakers || (x.segments || []).flatMap((g) => g.speakers) || []).some((c) => NEW.has(c));
  const pods = SH.podcasts.filter(mine), segs = SH.segments.filter(mine), ads = SH.ads.filter(mine);
  ok('4 פודקאסטים, 4 פינות ו-8 פרסומות עם הבנות', pods.length === 4 && segs.length === 4 && ads.length === 8, `${pods.length}/${segs.length}/${ads.length}`);
  ok('פודקאסטים: שני דוברים; ריבי מגישה 3 (מלכי ×2, חני), מרדכי מגיש את אסתי', pods.every((p) => p.segments.every((g) => g.speakers.length === 2)) && pods.filter((p) => p.host === 'rivi').length === 3 && pods.some((p) => p.guest === 'esti' && !p.host && p.segments.every((g) => g.speakers[0] === 'mordechai')));
  ok('פינות "אסתי מהשטח": ב"קול טורבו", weight < 1 (פינות ריבי — 1), מרדכי פותח וסוגר', segs.every((g) => g.stations.join() === 'kol_turbo' && g.weight > 0 && g.weight < 1 && g.turns[0].char === 'mordechai' && g.turns[g.turns.length - 1].char === 'mordechai') && SH.segments.filter((g) => /^seg_rivi_/.test(g.id)).every((g) => (g.weight ?? 1) > Math.max(...segs.map((x) => x.weight))));
  ok('פרסומות: מלכי, חני ואסתי קריינות; ריבי בלפחות שתיים', ['malki', 'chani', 'esti'].every((c) => ads.some((a) => a.speakers.includes(c))) && ads.filter((a) => a.speakers.includes('rivi')).length >= 2);
  const STY = /^([a-z_]+) \(([^)]*)\): /;
  const sty = (q, c) => new RegExp(c + ' \\(([^)]*)\\): (.+?)(?=\\s[a-z_]+ \\([^)]*\\):|$)').exec(q.style || '');
  const badS = [];
  for (const it of [...pods.flatMap((p) => p.segments), ...segs, ...ads]) {
    const q = QS.get(it.key);
    const sp = it.speakers;
    if (!q) { badS.push(it.key + ' חסר'); continue; }
    if (!['todo', 'done'].includes(q.status) || q.src !== 'data/radio/shows.json' || q.chars.join() !== sp.join() || q.voices.join() !== sp.map((c) => C.get(c).geminiVoice).join()) badS.push(it.key + ' דוברים/קולות');
    if (it.turns) {
      if (q.kind !== 'talk' || JSON.stringify(q.turns) !== JSON.stringify(it.turns)) badS.push(it.key + ' turns');
      for (const c of sp) if (!sty(q, c)) badS.push(it.key + ' סגנון ' + c);
    } else if (q.kind !== (it.key.startsWith('shows.ad.') ? 'ad' : 'seg') || q.text !== it.text || !q.style) badS.push(it.key + ' text');
  }
  void STY;
  ok('כל תוכנית חדשה בתור ההקלטות (todo, דוברים, קולות, אותו טקסט; סגנון לכל דובר בפורמט <char> (<role>):)', !badS.length, badS.slice(0, 6).join(' | '));
  const bc = {};
  for (const q of QSJ.queue) for (const c of q.chars) bc[c] = (bc[c] || 0) + 1;
  ok('QUEUE_shows: total ו-byChar מעודכנים', QSJ.total === QSJ.queue.length && JSON.stringify(Object.entries(bc).sort()) === JSON.stringify(Object.entries(QSJ.byChar).sort()), `${QSJ.total} / ${QSJ.queue.length}`);
}

// ---------- ג) סימולציה (Node): createCrew עם עולם מדומה ----------
if (run('c')) {
  console.log('— ג) סימולציה');
  const { createCrew } = await import('../../src/systems/missions/crew_chatter.js');
  const D = readJson('data/story/crew_chatter.json');
  const ALL = Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));
  // עולם מדומה: אירוע כל 25 שנ' (עבודות, מכות, קפיצות, כסף, מרדף), מזג אוויר כל 20 דק', שעה ביום כל 15 דק',
  // וכל חצי שעה — ברגל או ברכב; script(t, w) — שינויים במהלך הסימולציה (משימות שהסתיימו, רדיו כבוי…)
  function sim({ seed, hours, done = ALL, recorded = () => true, script = null }) {
    let s = seed >>> 0, s2 = (seed * 7 + 3) >>> 0;
    const rng = { next: () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) };
    const R = () => ((s2 = (Math.imul(s2, 22695477) + 1) >>> 0) / 4294967296);
    const w = { done: new Set(done), station: 'kol_turbo', foot: false };
    const pos = { x: 1000, z: 1000, vid: 'v1', kmh: 60 };
    let phase = 'day', tod = 9, group = null;
    const fired = [];
    const E = {
      api: (id) => (id === 'audio' ? { station: () => w.station } : id === 'vehicles' ? { telemetry: () => ({ drift: 0 }) } : { poi: () => null }),
      isDone: (id) => w.done.has(id), rng: () => rng, pos: () => pos, quiet: () => '', play: (g) => { group = g; }, cancel() {}, commsBusy: () => false,
      emit: (type, e) => { if (type === 'crew:line') fired.push({ ...e, car: !!pos.vid, station: w.station, group: group.lines.map((l) => l.id), gkind: group.kind }); },
      setting: () => true, enabled: true, recorded, open: () => ({ raceOpen: true, jobsOpen: true }), phase: () => phase, tod: () => tod, gap: 0,
    };
    const C = createCrew(E, D);
    let money = 0;
    C.event('money:changed', { money, delta: 0 });
    const evs = [[5, () => C.event('job:completed', { job: ['delivery', 'taxi', 'tow', 'ambulance', 'races'][Math.floor(R() * 5)] })],
      [1, () => C.event('mission:failed', { id: 'job:tow', code: R() < 0.5 ? 'time' : 'x' })], [2, () => C.event('vehicle:collision', { vid: pos.vid, impulse: 10 + R() * 20 })],
      [1, () => C.event('activity:stunt', {})], [1, () => C.event('vehicle:landed', { vid: pos.vid, airtime: 1.5 })], [0.3, () => C.event('garage:upgraded', {})],
      [0.2, () => C.event('garage:vehicle', {})], [0.4, () => C.event('police:escaped', {})], [0.2, () => C.event('vehicle:destroyed', { vid: pos.vid })],
      [1, () => { money += 4000; C.event('money:changed', { money, delta: 4000 }); }]];
    const tw = evs.reduce((a, e) => a + e[0], 0);
    const WX = ['clear', 'rain', 'clear', 'fog', 'cloudy', 'storm', 'clear'], PH = ['day', 'dusk', 'night', 'dawn'];
    let wi = 0, pi = 0;
    for (let t = 0; t < hours * 3600; t += 0.5) {
      if (script) script(t, w);
      pos.x += 5;
      if (t % 25 === 0) { let r = R() * tw; for (const e of evs) { r -= e[0]; if (r < 0) { e[1](); break; } } }
      if (t % 1200 === 0 && t) { const prev = WX[wi]; wi = (wi + 1) % WX.length; C.event('weather:changed', { kind: WX[wi], prev }); }
      if (t % 900 === 0 && t) { pi = (pi + 1) % PH.length; phase = PH[pi]; tod = phase === 'day' ? 7 : 19; C.event('clock:phase', { phase }); }
      if (t % 1800 === 0) pos.vid = w.foot || R() < 0.25 ? null : 'v1';
      C.tick(0.5, pos);
    }
    return fired;
  }
  const count = (f) => f.reduce((a, x) => ((a[x.char] = (a[x.char] || 0) + 1), a), {});

  // 1) הצטרפות בזמן: שעתיים בלי אף משימה; m01–m03 (ריבי ומלכי), אחרי 4 שע' m04 (חני), אחרי 6 שע' m05 (אסתי)
  const J = sim({ seed: 11, hours: 10, done: [], script: (t, w) => {
    if (t === 7200) ['m01', 'm02', 'm03'].forEach((m) => w.done.add(m));
    if (t === 14400) w.done.add('m04');
    if (t === 21600) w.done.add('m05');
  } });
  const first = (ch) => { const x = J.find((l) => l.char === ch); return x ? x.t : null; };
  ok('לפני m03 — אף שורה (אף אחד עוד לא הצטרף)', !J.some((l) => l.t < 7200), J.filter((l) => l.t < 7200).map((l) => l.id).join(' '));
  ok('מלכי מצטרפת אחרי m03, חני אחרי m04, אסתי אחרי m05 — ושלושתן מדברות', first('malki') >= 7200 && first('chani') >= 14400 && first('esti') >= 21600, `מלכי ${first('malki')} · חני ${first('chani')} · אסתי ${first('esti')}`);

  // 2) ריבי — יותר מחני, אסתי ומלכי יחד (5 סימולציות של 6 שעות, כל המשימות נגמרו)
  const shares = [];
  let allOk = true;
  for (const seed of [1, 2, 3, 4, 5]) {
    const c = count(sim({ seed, hours: 6 }));
    const neu = (c.chani || 0) + (c.esti || 0) + (c.malki || 0);
    if (!(c.rivi > neu) || !neu) allOk = false;
    shares.push(`${c.rivi}:${neu}`);
  }
  ok('ריבי מדברת יותר מחני, אסתי ומלכי יחד (בכל סימולציה)', allOk, shares.join(' · '));

  // 3) אסתי — רק ברכב עם רדיו דולק; radio אחרי המעבר של מרדכי (מוקלט) / ticker (לא מוקלט); every נשמר
  const off = (t, w) => { w.station = Math.floor(t / 2700) % 3 === 2 ? 'off' : 'kol_turbo'; };
  const RA = sim({ seed: 7, hours: 12, script: off });
  const TI = sim({ seed: 8, hours: 12, recorded: () => false, script: off });
  const es = RA.filter((l) => l.char === 'esti'), et = TI.filter((l) => l.char === 'esti');
  ok('אסתי — רק ברכב, ולא כשהרדיו כבוי', es.length >= 5 && et.length >= 5 && es.concat(et).every((l) => l.car && l.station !== 'off'), `${es.length}/${et.length}`);
  ok('אסתי מוקלטת → radio, ומרדכי מעביר אליה קודם (crew.mordechai.* ואז crew.esti.*)', es.every((l) => l.kind === 'radio' && l.gkind === 'radio' && l.group.length === 2 && /^crew\.mordechai\.\d\d$/.test(l.group[0]) && l.group[1] === l.id), JSON.stringify(es[0]));
  ok('אסתי לא מוקלטת → ticker (פס הרדיו, בלי קול), עם המעבר של מרדכי', et.every((l) => l.kind === 'ticker' && l.group.length === 2 && /^crew\.mordechai\./.test(l.group[0])), JSON.stringify(et[0]));
  ok('שאר הדמויות — לא ברדיו (msg / call / scene)', RA.concat(TI).every((l) => l.char === 'esti' || ['msg', 'call', 'scene'].includes(l.kind)));
  const gapOk = (f) => Object.entries(D.cast || {}).every(([ch, c]) => { const ts = f.filter((l) => l.char === ch).map((l) => l.t); return ts.every((x, i) => !i || x - ts[i - 1] >= (c.every || 0) - 1); });
  ok('every: מרווח מינימלי בין שתי שורות של אותה דמות (חני 420, אסתי 600, מלכי 720 שנ\')', gapOk(RA) && gapOk(TI) && gapOk(J));
  const mor = RA.filter((l) => l.char === 'esti').map((l) => l.group[0]);
  ok('המעברים של מרדכי מתחלפים (לא אותו משפט ברצף)', mor.every((m, i) => !i || m !== mor[i - 1]), mor.slice(0, 8).join(' '));
}

// ---------- ב) בדפדפן ----------
if (run('b')) {
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
  const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  async function open(query) {
    const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + query);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
    // עזרים בדף: צעדים בשניות, השורות שנאמרו, הצוות "מצטרף" (m01–m07 מסתיימות בכוח)
    await page.evaluate(() => {
      const T = window.__TC3D;
      // השורות שנאמרו (crew:line) — נאספות אחרי כל צעד, כי היסטוריית האירועים מוגבלת ל-300
      const log = [];
      let seq = 0;
      window.__collect = () => { for (const e of T.events(300)) if (e.seq > seq) { seq = e.seq; if (e.type === 'crew:line') log.push({ seq: e.seq, ...e.payload }); } };
      window.__sec = (s) => { for (let i = 0; i < Math.round(s * 2); i++) { T.step(30); window.__collect(); } return T.state().missions.crew; };
      window.__fired = () => { window.__collect(); return log.slice(); };
      window.__join = (upto) => { const M = T.api('missions'); for (let i = 1; i <= upto; i++) { const id = 'm' + String(i).padStart(2, '0'); if (M.isDone(id)) continue; M.start(id, { force: true }); M.complete(); for (let k = 0; k < 40 && T.state().missions.comms; k++) { T.step(30); window.__collect(); } } };
      // עד שהמרווח כמעט נגמר (nextIn ≤ 1) ואין "שקט" אחרי הודעה על משימה חדשה (hush), בצעדים של חצי שנייה
      const busy = (c) => c.nextIn > 1 || c.block === 'hush';
      window.__ready = () => { for (let k = 0; k < 200 && busy(T.state().missions.crew); k++) { T.step(30); window.__collect(); } return T.state().missions.crew; };
      // ברכב (רדיו): אם השחקן ברגל — טנדר ליד, ונכנסים
      window.__inCar = () => {
        const P = T.api('player'), V = T.api('vehicles');
        if (P.vehicle()) return P.vehicle();
        const p = P.position();
        const vid = V.spawn('oldpickup', { x: p.x + 5, z: p.z, heading: 0 });
        T.step(2);
        const v = V.get(vid);
        P.teleport(v.x + 1.5, v.z, 0);
        T.step(1);
        P.enter(vid);
        for (let k = 0; k < 40 && P.mode() !== 'drive'; k++) T.step(30);
        for (let k = 0; k < 10; k++) T.step(30);
        return P.vehicle();
      };
      window.__seq = () => Math.max(0, ...T.events(300).map((e) => e.seq));
    });
    return { page, errors };
  }
  // השיחה בטלפון (משימות הסיפור) נסגרת בטיימר של זמן אמיתי — מחכים לה, עם צעדים קטנים
  async function settle(page) {
    for (let k = 0; k < 40; k++) {
      const open = await page.evaluate(() => { const s = window.__TC3D.state(); return s.ui.open || s.ui.call || (s.missions.comms ? 'comms' : null); });
      if (!open) return true;
      await page.waitForTimeout(700);
      await page.evaluate(() => { window.__TC3D.step(20); if (window.__collect) window.__collect(); });
    }
    return false;
  }
  const sysErrors = (page) => page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
  try {
    const { page, errors } = await open('?test=missions&crew&crewgap=20');
    const r0 = await page.evaluate(() => {
      const T = window.__TC3D;
      const out = { status: T.statuses().missions, snap: T.state().missions.crew, setting: T.settings.get('crewChatter') };
      // לפני שמישהו הצטרף — אין שורות
      T.emit('activity:stunt', { id: 'x', score: 1 });
      window.__sec(30);
      out.before = window.__fired().length;
      return out;
    });
    const NL = readJson('data/story/crew_chatter.json').lines.length;
    ok(`המערכת עלתה, "הצוות מדבר" פעיל (${NL} שורות), ההגדרה דולקת`, r0.status === 'ok' && r0.snap && r0.snap.on && r0.snap.lines === NL && NL === 118 && r0.setting === true, JSON.stringify(r0.snap));
    ok('לפני שהדמויות הצטרפו (m06/m07) — שוקי לא מדבר', r0.before === 0, r0.before + '');

    // תגובה לסוף משימה: m01–m07 → ריבי על שמואל (crew.rivi.29)
    const msg0 = await page.evaluate(() => { window.__join(7); return window.__TC3D.state().ui.messages; });
    await settle(page);
    const r1 = await page.evaluate((msg0) => {
      const T = window.__TC3D;
      const s = window.__sec(15);
      const f = window.__fired();
      return { f, s, msgs: T.state().ui.messages - msg0, last: f[f.length - 1] || null };
    }, msg0);
    ok('סוף m07 → ריבי מגיבה (crew.rivi.29), כהודעה בטלפון (לא מוקלטת)', r1.last && r1.last.id === 'crew.rivi.29' && r1.last.kind === 'msg' && r1.msgs >= 1, JSON.stringify(r1.last) + ' · ' + JSON.stringify(r1.s));

    // הקצב: בתוך המרווח — כלום; אחריו — שורה אחת, העדיפות הגבוהה (קפיצה של שוקי לפני רכב חדש)
    await page.evaluate(() => window.__join(8));
    await settle(page);
    const r2 = await page.evaluate(() => {
      const T = window.__TC3D;
      // שורה אחת כדי לפתוח מרווח חדש
      window.__ready();
      T.emit('activity:stunt', { id: 'x', score: 1 });
      window.__sec(3);
      // באמצע המרווח (‎~5 שנ' לסופו): שני אירועים — לא נאמר כלום עד שהמרווח נגמר, ואז רק אחד
      for (let k = 0; k < 60 && T.state().missions.crew.nextIn > 5; k++) { T.step(30); window.__collect(); }
      const n0 = window.__fired().length;
      const s0 = T.state().missions.crew;
      T.emit('garage:vehicle', { id: 'x' });
      T.emit('activity:stunt', { id: 'x', score: 9 });
      window.__sec(2);
      const mid = window.__fired().length - n0;
      const s1 = window.__ready();
      window.__sec(4);
      const f = window.__fired().slice(n0);
      return { s0, s1, mid, f, s2: T.state().missions.crew };
    });
    ok('בתוך המרווח — אין שורה; אחריו — אחת בלבד', r2.s0.nextIn >= 3 && r2.mid === 0 && r2.f.length === 1 && !r2.s2.pending.length, JSON.stringify(r2.f.map((x) => x.id)) + ' · ' + JSON.stringify(r2.s0) + ' · ' + JSON.stringify(r2.s2));
    ok('נבחרה העדיפות הגבוהה: קפיצה → שוקי', r2.f[0] && r2.f[0].event === 'stunt' && r2.f[0].char === 'shuki', JSON.stringify(r2.f[0]));

    // לא אותה שורה ברצף: 6 קפיצות, כל אחת אחרי המרווח
    const r3 = await page.evaluate(() => {
      const T = window.__TC3D;
      const n0 = window.__fired().length;
      const dbg = [];
      for (let k = 0; k < 6; k++) { const a = window.__ready(); T.emit('activity:stunt', { id: 'x', score: k }); const b = window.__sec(4); dbg.push(a.block + '/' + a.nextIn + '>' + b.block + '/' + b.pending.join('+')); }
      window.__dbg = dbg;
      return window.__fired().slice(n0).map((x) => x.id);
    });
    ok('6 קפיצות → 6 שורות, אף שורה לא חוזרת ברצף', r3.length === 6 && r3.every((id, i) => i === 0 || id !== r3[i - 1]), r3.join(' ') + ' · ' + (await page.evaluate(() => window.__dbg.join(' | '))));

    // שקט בזמן משימה פעילה
    const r4 = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions');
      window.__ready();
      const n0 = window.__fired().length;
      M.start('m09', { force: true });
      T.emit('activity:stunt', { id: 'x', score: 1 });
      T.emit('garage:vehicle', { id: 'x' });
      const s = window.__sec(25);
      const during = window.__fired().length - n0;
      M.abort();
      return { during, block: s.block, pending: s.pending };
    });
    ok('משימה פעילה — שקט (block: mission), ומה שקרה בתוכה לא נשמר', r4.during === 0 && r4.block === 'mission' && !r4.pending.length, JSON.stringify(r4));

    // טלפון פתוח — שקט; נסגר — השורה מגיעה
    const r5 = await page.evaluate(() => {
      const T = window.__TC3D, U = T.api('ui');
      window.__ready();
      window.__sec(2);
      const n0 = window.__fired().length;
      U.openPhone();
      T.emit('activity:stunt', { id: 'x', score: 1 });
      const s = window.__sec(5);
      const during = window.__fired().length - n0;
      const open = T.state().ui.open;
      U.closePhone();
      window.__sec(6);
      return { during, block: s.block, open, after: window.__fired().length - n0 };
    });
    ok('טלפון פתוח — שקט (block: ui); אחרי שנסגר — השורה מגיעה', r5.open === 'phone' && r5.during === 0 && r5.block === 'ui' && r5.after === 1, JSON.stringify(r5));

    // ההגדרה כבויה — שקט
    const r6 = await page.evaluate(() => {
      const T = window.__TC3D;
      window.__ready();
      T.settings.set('crewChatter', false);
      const n0 = window.__fired().length;
      T.emit('activity:stunt', { id: 'x', score: 1 });
      const s = window.__sec(25);
      const n = window.__fired().length - n0;
      T.settings.set('crewChatter', true);
      return { n, on: s.on, block: s.block };
    });
    ok('הגדרה "הצוות מדבר" כבויה — שקט', r6.n === 0 && !r6.on && r6.block === 'off', JSON.stringify(r6));

    // עמידה במקום → "נרדמת?" (ריבי), ואחר כך שקט "סתם" (השחקן לא ליד המחשב)
    const r7 = await page.evaluate(() => {
      const T = window.__TC3D;
      const n0 = window.__fired().length;
      const P = T.api('player');
      const p = P.position();
      P.teleport(p.x + 6, p.z, p.heading || 0);
      window.__sec(115);
      const f = window.__fired().slice(n0);
      return { f: f.map((x) => x.event + ':' + x.id) };
    });
    ok('עמידה במקום → "נרדמת?" (idle, ריבי)', r7.f.some((x) => /^idle:crew\.rivi\./.test(x)), r7.f.join(' '));

    // שמירה וטעינה: המונה נשמר, ואין שורה מיד אחרי הטעינה
    const r8 = await page.evaluate(() => {
      const T = window.__TC3D;
      const n = T.state().missions.crew.n;
      T.save('crewt');
      T.load('crewt');
      const s = T.state().missions.crew;
      return { n, n2: s.n, nextIn: s.nextIn };
    });
    ok('שמירה וטעינה: המונה נשמר, ומרווח מלא אחרי הטעינה', r8.n > 0 && r8.n2 === r8.n && r8.nextIn >= 15, JSON.stringify(r8));

    // אסתי מהשטח (לא מוקלטת): ערפל → ברכב, עם רדיו — מרדכי מעביר ("ועכשיו — אסתי…") ואסתי בפס הרדיו (ticker)
    const r10 = await page.evaluate(() => {
      const T = window.__TC3D;
      const car = window.__inCar();
      window.__ready();
      const n0 = window.__fired().length, seq0 = window.__seq();
      T.emit('weather:changed', { kind: 'fog', prev: 'clear' });
      window.__sec(14);
      const f = window.__fired().slice(n0);
      const tick = T.events(300).filter((e) => e.seq > seq0 && e.type === 'radio:ticker').map((e) => e.payload.text);
      return { car: !!car, f: f.map((x) => x.id + ':' + x.kind), tick, station: T.api('audio').station() };
    });
    ok('אסתי (לא מוקלטת): ערפל → ticker ברדיו — קודם מרדכי ואז אסתי', r10.car && r10.f.includes('crew.esti.03:ticker') && r10.tick.findIndex((x) => /^מרדכי: .*אסתי/.test(x)) >= 0 && r10.tick.findIndex((x) => /^מרדכי: /.test(x)) < r10.tick.findIndex((x) => /^אסתי: ערפל/.test(x)), JSON.stringify(r10));

    // רדיו כבוי — אסתי שותקת
    const r11 = await page.evaluate(() => {
      const T = window.__TC3D, A = T.api('audio');
      window.__inCar();
      A.setStation('off');
      window.__ready();
      const n0 = window.__fired().length;
      T.emit('weather:changed', { kind: 'fog', prev: 'clear' });
      window.__sec(14);
      const f = window.__fired().slice(n0);
      A.setStation('kol_turbo');
      return { f: f.map((x) => x.id) };
    });
    ok('רדיו כבוי — אין דיווח של אסתי', !r11.f.some((id) => /^crew\.esti\./.test(id)), r11.f.join(' '));

    const se = await sysErrors(page);
    ok('אין שגיאות מערכת', !se.length, se.join(' | '));
    ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
    await page.close();

    // קול (?crewvoice — כל שורה כאילו הוקלטה): ברגל — הודעה קולית (scene) עם כתובית, דרך audio.say
    {
      const { page: pg, errors: er } = await open('?test=missions&crew&crewgap=20&crewvoice');
      await pg.evaluate(() => window.__join(8));
      await settle(pg);
      const r9 = await pg.evaluate(() => {
        const T = window.__TC3D;
        const P = T.api('player');
        if (P.vehicle()) P.exit();
        window.__sec(3);
        T.emit('vehicle:collision', { vid: 'none', impulse: 30 });
        T.emit('activity:stunt', { id: 'x', score: 1 });
        window.__sec(25);
        const f = window.__fired();
        const vs = T.events(300).filter((e) => e.type === 'audio:voice-start' && /^crew\./.test(e.payload.lineId || '')).map((e) => e.payload.lineId);
        return { f: f.map((x) => x.id + ':' + x.kind), vs };
      });
      ok('?crewvoice: השורה בקול (audio:voice-start עם המפתח), ברגל — scene', r9.f.length >= 1 && r9.f.every((x) => /:scene$/.test(x)) && r9.vs.length >= 1, JSON.stringify(r9));
      // אסתי מוקלטת: ברכב — radio: מרדכי מעביר, אסתי בקול, ticker וכתובית "ברדיו"
      const r12 = await pg.evaluate(() => {
        const T = window.__TC3D;
        const car = window.__inCar();
        window.__ready();
        const n0 = window.__fired().length, seq0 = window.__seq();
        T.emit('weather:changed', { kind: 'fog', prev: 'clear' });
        let src = '', txt = '';
        for (let k = 0; k < 40; k++) {
          T.step(30);
          window.__collect();
          const sub = document.querySelector('.subs .sub');
          if (sub && /ערפל/.test(sub.textContent)) { src = (sub.querySelector('.src') || {}).textContent || ''; txt = sub.textContent; }
        }
        const f = window.__fired().slice(n0).map((x) => x.id + ':' + x.kind);
        const ev = T.events(300).filter((e) => e.seq > seq0);
        const vs = ev.filter((e) => e.type === 'audio:voice-start').map((e) => e.payload.lineId);
        const tick = ev.filter((e) => e.type === 'radio:ticker').map((e) => e.payload.text);
        return { car: !!car, f, vs, tick, src, txt };
      });
      const iM = r12.vs.findIndex((id) => /^crew\.mordechai\./.test(id || '')), iE = r12.vs.indexOf('crew.esti.03');
      ok('?crewvoice: אסתי ברכב — radio; מרדכי מעביר אליה בקול, ואז היא; ticker וכתובית "ברדיו"', r12.car && r12.f.includes('crew.esti.03:radio') && iM >= 0 && iE > iM && r12.tick.some((x) => /^אסתי: ערפל/.test(x)) && r12.src === 'ברדיו', JSON.stringify(r12));
      ok('?crewvoice: אין שגיאות', !er.length && !(await sysErrors(pg)).length, er.slice(0, 2).join(' | '));
      await pg.close();
    }

    // בלי ?crew (כמו כל שאר הבדיקות) — כבוי
    {
      const { page: pg } = await open('?test=missions');
      const s = await pg.evaluate(() => window.__TC3D.state().missions.crew);
      ok('בבדיקות בלי ?crew — כבוי', s && !s.on, JSON.stringify(s));
      await pg.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

const bad = results.filter((r) => !r.pass);
console.log(`\n${results.length - bad.length}/${results.length} עברו`);
process.exit(bad.length ? 1 : 0);
