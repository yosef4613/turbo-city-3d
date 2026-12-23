#!/usr/bin/env node
// פרק 1 — מראה וחוויה (r7-ch1): צילומים בכל נקודת התחלה/סיום של m01–m05 ובכל שיחה, ובדיקות אוטומטיות של מה שעל המסך.
// שימוש:  TC3D_DIST=/home/user/ch1-dist node tests/chapters/ch1_look.mjs [--static] [--only=m01,m02,...] [--no-night]
//   --static — רק הבדיקות בלי דפדפן (טקסטים בנתונים, אורך ההקלטות מול חלון השיחה פנים אל פנים)
//   הצילומים: CH1_OUT (ברירת מחדל /tmp/ch1/d), ‏1280×720. קוד יציאה 1 אם יש ✗.
// מצב: ?test&rstill&keys — המשימות ב-start(force) רק כדי להגיע לנקודה (טלפורט), המקשים (W, F, G) — page.keyboard.
// הבדיקות לכל צילום:
//   T1 אין null/undefined/NaN/[object בטקסט שעל המסך        T2 אין "ב/ל/כ" + "ה" של שם מקום/רכב ("בהטרמינל")
//   T3 הכתובית = הטקסט של השורה שמתנגנת (voice-start האחרון בלי voice-end), ושם הדובר נכון
//   T4 אין כתובית + כרטיס שיחה בטלפון עם אותו משפט (R5-20)   T5 אין שני חלונות מרכזיים חופפים
//   T6 בשיחה פנים אל פנים: הדמות מול יוסף (1.2–2.2 מ', פונים זה לזה), שני הראשים בפריים בשוט הכפול, הדמות לא בתוך רכב,
//      מי שמדבר בשורה קיים בסצנה (לא "דמות אחרת מזיזה שפתיים"), ואין "זאב" נוסף (הדמות של הסרט) בסביבה
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const OUT = process.env.CH1_OUT || '/tmp/ch1/d';
const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = (id) => !ONLY.length || ONLY.includes(id);
fs.mkdirSync(OUT, { recursive: true });

const results = []; // {ok, id, msg}
const check = (ok, id, msg) => { results.push({ ok: !!ok, id, msg }); console.log(`${ok ? '✓' : '✗'} ${id} — ${msg}`); return ok; };
const note = (s) => console.log('   · ' + s);

// ===================== נתונים =====================
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(DIST, 'data', p), 'utf8'));
const ch1 = readJson('story/missions_ch1.json');
const chars = new Map(readJson('story/characters.json').characters.map((c) => [c.id, c]));
const looks = readJson('story/npc_looks.json').characters;
const film = readJson('opening/film.json');
const tips = readJson('opening/tips.json');
const nameOf = (id) => { const c = chars.get(id); return c ? c.short || c.name : id; };
// כל השורות של הפרק, עם סוג הקבוצה (call/msg/radio/scene) ומאיפה
const LINES = new Map();
(function walk(o, kind, where) {
  if (Array.isArray(o)) { o.forEach((x) => walk(x, kind, where)); return; }
  if (!o || typeof o !== 'object') return;
  if (o.id && o.char && typeof o.text === 'string') LINES.set(o.id, { ...o, kind, where });
  const k = o.kind || (o.do && ['call', 'msg', 'radio'].includes(o.do) ? o.do : null) || kind;
  for (const [key, v] of Object.entries(o)) walk(v, k, /^m0\d(\.s\d)?$/.test(o.id || '') ? o.id + '.' + key : where);
})(ch1.missions, null, '');

// ===================== חלק א: בדיקות בלי דפדפן =====================
function staticChecks() {
  console.log('\n== חלק א: נתונים (בלי דפדפן) ==');
  // א1: ניסוח/פיסוק בטקסטים של הפרק
  const texts = [];
  for (const m of ch1.missions) {
    texts.push([m.id + '.name', m.name]);
    for (const s of m.steps) {
      texts.push([s.id + '.hint', s.hint]);
      if (typeof s.cargo === 'string' && !['tow', 'passenger', 'patient'].includes(s.cargo)) texts.push([s.id + '.cargo', s.cargo]);
      if (s.at && s.at.label) texts.push([s.id + '.label', s.at.label]);
    }
  }
  for (const [id, l] of LINES) texts.push([id, l.text]);
  for (const s of film.shots) for (const c of s.captions || []) texts.push(['film.' + s.id, c.title + ' · ' + (c.sub || '')]);
  for (const t of tips.tips) texts.push([t.id, t.text]);
  const RULES = [
    [/\s{2,}/, 'רווח כפול'], [/\s[,.!?:;]/, 'רווח לפני סימן פיסוק'], [/[,;](?=[^\s"״'”])/, 'אין רווח אחרי פסיק'],
    [/\.\.\./, 'שלוש נקודות במקום "…"'], [/ - /, 'מקף קצר במקום "—"'], [/\b(null|undefined|NaN)\b/, 'null/undefined'],
    [/(^|\s)[בלכ]ה(טרמינל|מוסך|שוק|קניון|כיכר|נמל|מרינה|טיילת|גרר|טנדר|ניידת)/, 'ב/ל/כ + ה הידיעה'],
  ];
  let bad = 0;
  for (const [id, t] of texts) for (const [re, why] of RULES) if (t && re.test(t)) { bad++; check(false, 'א1 ' + id, `${why}: "${t}"`); }
  check(bad === 0, 'א1', `ניסוח ופיסוק ב-${texts.length} מחרוזות של הפרק (שמות, hint, מטען, תוויות, שורות, כתוביות הסרט, טיפים)`);
  // א2: הקלטה ארוכה מהחלון של שיחה פנים אל פנים (npc/converse.js: lineDuration = max(1.8, 0.075·אורך + 0.4) — השורה הבאה עוצרת את הקול)
  let decode = null;
  try { decode = require0(path.join(ROOT, 'data/voices/decode.js')); } catch { decode = null; }
  return decode.then((dec) => {
    if (!dec) { note('אין data/voices/decode.js — דילוג על א2'); return; }
    const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/voices/index.json'), 'utf8'));
    const packs = {};
    const dur = (key) => {
      const p = idx[key]; if (!p) return null;
      if (!packs[p]) { const txt = fs.readFileSync(path.join(ROOT, 'data/voices', p), 'utf8'); packs[p] = {}; for (const mm of txt.matchAll(/"([^"]+)":"(\^[^"]+)"/g)) packs[p][mm[1]] = mm[2]; }
      const s = packs[p][key]; if (!s) return null;
      const b = Buffer.from(dec.decodeVoice(s));
      const pre = b.readUInt16LE(b.indexOf('OpusHead') + 10);
      return (Number(b.readBigInt64LE(b.lastIndexOf('OggS') + 6)) - pre) / 48000;
    };
    // שיחות פנים אל פנים בפרק: פתיח scene של משימה ושלבי talk מסוג scene, עם דמות שיש לה מראה (npc_looks)
    const NO_NPC = new Set(['yosef', 'rivi', 'mordechai', 'client']);
    const f2f = [];
    for (const m of ch1.missions) {
      const groups = [];
      if (m.intro && (m.intro.kind || 'scene') === 'scene') groups.push([m.id + '.intro', m.intro.lines]);
      for (const s of m.steps) if (s.type === 'talk' && (s.kind || 'scene') === 'scene') groups.push([s.id, s.lines]);
      for (const [g, lines] of groups) if (lines.some((l) => !NO_NPC.has(l.char) && looks[l.char])) f2f.push([g, lines]);
    }
    let cut = 0, tot = 0, lost = 0;
    for (const [g, lines] of f2f) for (const l of lines) {
      const d = dur(l.id); if (d == null) continue;
      const win = Math.max(1.8, 0.075 * l.text.length + 0.4);
      tot++;
      if (d > win + 0.25) { cut++; lost += d - win; check(false, 'א2 ' + l.id, `${g}: ההקלטה ${d.toFixed(1)} שנ', החלון ${win.toFixed(1)} שנ' → נקטעת ${(d - win).toFixed(1)} שנ' לפני הסוף (${nameOf(l.char)}: "${l.text.slice(0, 40)}…")`); }
    }
    check(cut === 0, 'א2', `שיחות פנים אל פנים: ${cut}/${tot} שורות מוקלטות ארוכות מהחלון של converse (סה"כ ${lost.toFixed(0)} שנ' קול נחתכות)`);
  });
}
// import דינמי של מודול ESM (decode.js) מתוך המאגר
function require0(p) { return import(p).catch(() => null); }

// ===================== חלק ב: דפדפן =====================
async function browserPart() {
  console.log('\n== חלק ב: המשחק (?test&rstill&keys, 1280×720) — ' + DIST + ' ==');
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(server.url + '?test&rstill&keys');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  await page.keyboard.press('KeyX'); // מחווה — נפתח הקשר השמע (ההקלטות מתנגנות באמת)
  await page.addScriptTag({ path: path.join(ROOT, 'tests/missions/solver.js') });
  const sleep = (ms) => page.waitForTimeout(ms);
  await page.evaluate(installHelpers, { names: Object.fromEntries([...chars].map(([k, c]) => [k, c.short || c.name])), kinds: Object.fromEntries([...LINES].map(([k, l]) => [k, l.kind])), looks: Object.keys(looks) });
  const L = (fn, ...a) => page.evaluate(([fn, a]) => window.__L[fn](...a), [fn, a]);
  const key = async (code, ms = 120) => { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); };

  // צילום + בדיקות
  async function frame(name, opt = {}) {
    const f = await L('frame', opt);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    const tag = name;
    const bad = f.texts.filter((t) => /\b(null|undefined|NaN)\b|\[object/.test(t.text));
    if (bad.length) check(false, 'T1 ' + tag, 'טקסט שבור: ' + bad.map((t) => `${t.k}: "${t.text.slice(0, 80)}"`).join(' | '));
    const heb = [];
    for (const t of f.texts) for (const n of f.placeNames) if (n.startsWith('ה') && new RegExp('(^|[\\s"(])[בלכ]' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![א-ת])').test(t.text)) heb.push(`${t.k}: "${t.text.slice(0, 80)}"`);
    if (heb.length) check(false, 'T2 ' + tag, 'ב/ל/כ + ה: ' + heb.join(' | '));
    // T3: כתובית מול השורה שמתנגנת
    const sub = f.texts.find((t) => t.k === 'sub');
    if (sub && f.voice) {
      const okText = sub.body === f.voice.text;
      const okWho = !f.voice.who || sub.who === (f.names[f.voice.who] || f.voice.who) || f.voice.who === 'client';
      if (!okText || !okWho) check(false, 'T3 ' + tag, `הכתובית "${sub.who}: ${sub.body.slice(0, 50)}" ≠ מתנגנת ${f.voice.lineId} "${nameOf(f.voice.who)}: ${f.voice.text.slice(0, 50)}"`);
      else results.push({ ok: true, id: 'T3 ' + tag, msg: f.voice.lineId });
    }
    // T4: כתובית + כרטיס שיחה עם אותו משפט
    const cap = f.texts.find((t) => t.k === 'callcap');
    if (sub && cap && cap.text.includes(sub.body.slice(0, 30))) check(false, 'T4 ' + tag, `אותו משפט פעמיים — כתובית וכרטיס השיחה: "${sub.body.slice(0, 50)}"`);
    // T5: חפיפה בין חלונות מרכזיים
    for (const o of f.overlaps) check(false, 'T5 ' + tag, `חפיפה ${o.a} ↔ ${o.b} (${Math.round(o.frac * 100)}% מהקטן): "${o.ta.slice(0, 40)}" / "${o.tb.slice(0, 40)}"`);
    const shown = f.texts.filter((t) => !['minimap', 'speedo', 'clock', 'radio', 'money'].includes(t.k)).map((t) => `${t.k}="${t.text.replace(/\s+/g, ' ').slice(0, 90)}"`);
    console.log(`📷 ${name}  [${f.mode}${f.active ? ' · ' + f.active.stepId : ''}${f.voice ? ' · 🔊' + f.voice.lineId : ''}]\n      ${shown.join('\n      ')}`);
    return f;
  }
  // שיחה פנים אל פנים: צילום בכל שורה חדשה + בדיקות T6
  async function converse(prefix, { maxChunks = 200 } = {}) {
    let last = -1, n = 0, seen = false;
    for (let k = 0; k < maxChunks; k++) {
      const c = await L('convo');
      if (!c) { if (seen || k > 40) break; await L('step', 15); continue; }
      seen = true;
      if (c.index !== last) {
        last = c.index;
        await L('step', 8); // השוט מתייצב
        const f = await frame(`${prefix}_l${String(c.index).padStart(2, '0')}_${c.lineId || ''}`, { converse: true });
        const v = f.conv;
        if (v) {
          const tag = `T6 ${prefix} ${c.lineId}`;
          check(v.dist > 1.1 && v.dist < 2.3, tag, `מרחק ${nameOf(c.id)}↔יוסף ${v.dist.toFixed(2)} מ'`);
          check(Math.abs(v.npcFace) < 0.45 && (v.yFace == null || Math.abs(v.yFace) < 0.6), tag, `פנים אל פנים: ${nameOf(c.id)} סוטה ${(v.npcFace * 57.3).toFixed(0)}°, יוסף ${v.yFace == null ? '?' : (v.yFace * 57.3).toFixed(0)}°`);
          if (c.shot === 'two') check(v.inFrame.npc && v.inFrame.yosef, tag, `שוט כפול: ראש ${nameOf(c.id)} ${v.inFrame.npc ? 'בפריים' : 'מחוץ לפריים'}, ראש יוסף ${v.inFrame.yosef ? 'בפריים' : 'מחוץ לפריים'}`);
          check(!v.inCar, tag, v.inCar ? `${nameOf(c.id)} בתוך רכב (${v.inCar})` : `${nameOf(c.id)} לא בתוך רכב`);
          if (c.char && c.char !== 'yosef' && c.char !== c.id) check(v.speakerHere, tag, `הדובר "${nameOf(c.char)}" ${v.speakerHere ? 'נמצא בסצנה' : `לא בסצנה — ${nameOf(c.id)} מזיז שפתיים במקומו, המצלמה עליו`}`);
          if (v.propZeev) check(false, tag, `"זאב" של הסרט (oldman-zeev) עומד ${v.propZeev.toFixed(0)} מ' מהשיחה — שני זאבים שונים בסצנה`);
        }
        n++;
      }
      await L('step', 15);
    }
    return n;
  }
  const st = () => L('st');
  // עד שלב מסוים (כולל כל הפעולות שבדרך); בלי untilStep — עד סוף המשימה
  const solve = async (id, o = {}) => { const r = await page.evaluate(([id, o]) => { const r = window.__solveMission(id, { noStart: true, ...o }); return { ok: r.ok, why: r.why, forced: r.forced }; }, [id, o]); check(r.ok && !r.forced.length, `${id} ${o.untilStep || 'עד הסוף'}`, r.ok && !r.forced.length ? 'הגיע בלי כפייה' : `${r.why} ${r.forced.join(',')}`); return r; };
  const until = (expr, max = 3000, chunk = 15) => L('until', expr, max, chunk);

  // ---------- m01 ----------
  if (want('m01')) {
    console.log('\n-- m01 "ברוך הבא" --');
    await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
    for (let i = 0; i < 40; i++) { await sleep(400); if (await page.evaluate(() => { const f = document.querySelector('.tco-film'); return !!(f && f.classList.contains('on')); })) break; }
    await sleep(2500); await L('render');
    await frame('m01_00_film');
    await page.evaluate(() => window.__TC3D.emit('opening:skip'));
    await sleep(700); await L('step', 4);
    const f0 = await frame('m01_01_after_skip_introshot');
    await sleep(2600); await L('step', 30);
    const f1 = await frame('m01_02_start_tip_walk');
    const s0 = await st();
    const film = await L('filmStage');
    if (film.van && s0.active && s0.active.target) {
      const d = Math.hypot(film.van.x - s0.active.target.x, film.van.z - s0.active.target.z);
      check(d < 15, 'm01.s1 יעד', `הטנדר ואת זאב שהסרט מציב (${film.van.x.toFixed(0)},${film.van.z.toFixed(0)}) ${d.toFixed(0)} מ' מהיעד של השלב "${s0.active.objective}" (${s0.active.target.x},${s0.active.target.z}) — ${d < 15 ? 'אותו מקום' : 'השחקן רואה טנדר וזאב אחד, והסמן מוביל לטנדר אחר'}`);
    }
    // הליכה: טלפורט 22 מ' לפני היעד (רק כדי להגיע), ואז W במקלדת עד שהשיחה מתחילה
    await page.evaluate(() => { const T = window.__TC3D; const a = T.api('missions').active(); T.api('player').teleport(a.target.x - 22, a.target.z + 4, 1.4); T.step(20); });
    await frame('m01_03_s1_marker_day');
    const tg1 = (await st()).active.target;
    await page.keyboard.down('KeyW'); await until('!!window.__TC3D.state().npc.convo', 900, 15); await page.keyboard.up('KeyW');
    const s2 = await st();
    const jump = Math.hypot(s2.p.x - tg1.x, s2.p.z - tg1.z);
    check(jump < 20, 'm01.s2 מקום', `השיחה מתחילה כשיוסף מגיע ליעד (${tg1.x},${tg1.z}), ויוסף מועבר אל זאב ב-(${s2.p.x},${s2.p.z}) — ${jump.toFixed(0)} מ' מהיעד`);
    await converse('m01_04_s2_talk');
    await L('step', 20);
    const fa = await frame('m01_05_after_talk');
    const s3 = await st();
    if (s3.active && s3.active.target) note(`אחרי השיחה: "${s3.active.objective}" — הטנדר ${Math.hypot(s3.active.target.x - s3.p.x, s3.active.target.z - s3.p.z).toFixed(0)} מ' מיוסף`);
    if (fa.voice && /^m01\.(08|09|1\d|2[1-3])$/.test(fa.voice.lineId)) check(false, 'm01.s3 say', `שורת נסיעה ${fa.voice.lineId} ("${fa.voice.text.slice(0, 40)}…") מתנגנת כשיוסף עוד ברגל, לפני שנכנס לטנדר`);
    // כניסה לטנדר: טלפורט ליד, F במקלדת
    await page.evaluate(() => { const T = window.__TC3D; const a = T.api('missions').active(); const t = a.target; T.api('player').teleport(t.x - 3.2, t.z + 1.5, 1.57); T.step(10); });
    await key('KeyE'); await L('step', 60);
    await frame('m01_06_in_van');
    await page.keyboard.down('KeyW'); await L('step', 240); await page.keyboard.up('KeyW'); await L('step', 30);
    const fd = await frame('m01_07_driving');
    const zv = await L('zeevNear');
    check(zv.inVan, 'm01.s3 זאב', zv.inVan ? 'זאב יושב בטנדר' : `זאב מדבר בטנדר (כתוביות "זאב: …") אבל לא נמצא בו — ${zv.desc}`);
    // התקלה על הגשר, המכסה, ההידוק והרדיו (m01.s4–s8)
    await solve('m01', { untilStep: 'm01.s9' });
    await frame('m01_07b_restarted');
    // הגעה למוסך (m01.s9, עוצרים): טלפורט 30 מ' לפני היעד, W ואז S
    await L('toTarget', 30);
    await page.keyboard.down('KeyW'); await until('(() => { const a = window.__TC3D.api("missions").active(); if (!a || a.id !== "m01") return true; const p = window.__TC3D.api("player").position(); return Math.hypot(a.target.x - p.x, a.target.z - p.z) < 14; })()', 1200, 10); await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS'); await until('!window.__TC3D.api("missions").active() || window.__TC3D.api("missions").active().id !== "m01" || window.__TC3D.api("player").position().kmh < 4', 300, 5); await page.keyboard.up('KeyS');
    await L('step', 60);
    await frame('m01_08_done_0s');
    await page.keyboard.down('KeyS'); await L('step', 40); await page.keyboard.up('KeyS');
    await L('step', 120); await frame('m01_09_done_2s');
    await L('step', 240); await frame('m01_10_done_6s');
    await L('step', 300); await frame('m01_11_done_11s');
  }

  // ---------- --moments: הנקודות החשובות של m02–m05 בקיצור (start(force, from) + טלפורט), למחשב עמוס ----------
  if (argv.includes('--moments')) {
    const active = async () => (await st()).active;
    const atGarage = () => page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), g = T.api('world').poi('garage_turbo'); const vid = P.vehicle(); if (vid) T.api('vehicles').teleport(vid, { x: g.x + 6, z: g.z + 14, heading: 0 }); else P.teleport(g.x + 6, g.z + 14, 0); T.step(20); });
    console.log('\n-- m02.s6 (ריבי בטלפון ליד המוסך) והסיום --');
    await L('force', 'm02', 5, {});
    await frame('k02_1_s3_rivi_a'); await L('step', 240); await frame('k02_1_s3_rivi_b');
    await until('!window.__TC3D.api("missions").active()', 2400, 30);
    await frame('k02_2_done_0s'); await L('step', 120); await frame('k02_3_done_2s'); await L('step', 300); await frame('k02_4_done_7s');
    console.log('\n-- m03: ההודעה מריבי (20 שנ\' אחרי m02) --');
    await until('window.__L.vseen("never")', 1500, 60); // 25 שנ' משחק
    await frame('k03_0_waiting');
    await key('KeyG'); await L('step', 60); await frame('k03_1_after_G');
    if (!(await active())) { note('G לא התחיל את m03 — start רגיל'); await L('startNormal', 'm03'); await L('step', 60); }
    await L('step', 300); await frame('k03_2_intro_msgs');
    await L('enterAny'); await L('toTarget', 3); await L('step', 60); await frame('k03_3_market_pickup');
    await L('step', 240); await frame('k03_4_pickup_msg');
    await L('toTarget', 20); await page.keyboard.down('KeyW'); await until('!window.__TC3D.api("missions").active()', 900, 20); await page.keyboard.up('KeyW');
    await frame('k03_5_done_0s'); await L('step', 300); await frame('k03_6_done_5s'); await L('step', 300); await frame('k03_7_done_10s');
    console.log('\n-- m04: השיחה של מרדכי, הגרירה, הסיום במוסך --');
    await until('window.__L.vseen("never")', 2100, 60);
    await frame('k04_0_waiting');
    await key('KeyG'); await L('step', 60);
    if (!(await active())) { note('G לא התחיל את m04 — start רגיל'); await L('startNormal', 'm04'); await L('step', 60); }
    await frame('k04_1_intro_call_a'); await L('step', 300); await frame('k04_1_intro_call_b');
    await L('force', 'm04', 2, {}); await L('toTarget', 60); await L('step', 30); await frame('k04_2_ring_marker');
    await L('toTarget', 8); await page.keyboard.down('KeyS'); await L('step', 60); await page.keyboard.up('KeyS');
    await until('/גרור|·/.test((window.__TC3D.api("missions").active()||{}).objective||"") && (window.__TC3D.api("missions").active()||{}).target', 300, 30);
    await L('step', 120); await frame('k04_3_onair_a'); await L('step', 400); await frame('k04_3_onair_b');
    await L('toTarget', 20); await page.keyboard.down('KeyW'); await until('!window.__TC3D.api("missions").active()', 900, 20); await page.keyboard.up('KeyW');
    await frame('k04_4_done_0s'); await L('step', 180); await frame('k04_5_done_3s'); await L('step', 360); await frame('k04_6_done_9s');
    console.log('\n-- m05: הרדיו, "הטלפון מתפוצץ", הנוסע בכיכר, הסיום --');
    await atGarage();
    await until('window.__L.vseen("m05.01") || (window.__TC3D.api("missions").active()||{}).id === "m05"', 4800, 60);
    await frame('k05_0_waiting_or_radio');
    if (!(await active())) { await key('KeyG'); await L('step', 60); }
    if (!(await active())) { note('G לא התחיל את m05 — start רגיל'); await L('startNormal', 'm05'); await L('step', 30); }
    for (let i = 0; i < 6; i++) { await frame('k05_1_radio_phone_' + i); await L('step', 360); }
    await L('force', 'm05', 6, {}); await L('toTarget', 40); await L('step', 30); await frame('k05_2_square_marker');
    await L('toTarget', 4); await page.keyboard.down('KeyS'); await L('step', 90); await page.keyboard.up('KeyS');
    await L('step', 60); await frame('k05_3_passenger_a'); await L('step', 300); await frame('k05_3_passenger_b');
    await L('toTarget', 20); await page.keyboard.down('KeyW'); await until('!window.__TC3D.api("missions").active()', 900, 20); await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS'); await L('step', 30); await page.keyboard.up('KeyS');
    await frame('k05_4_done_0s'); for (let i = 1; i <= 4; i++) { await L('step', 360); await frame('k05_5_done_' + i); }
    console.log('\n-- לילה --');
    for (const [id, from, name, d] of [['m01', 0, 'n_m01_s1_marker', 25], ['m03', 0, 'n_m03_market', 60]]) {
      await L('force', id, from, {}); await L('setTime', 21.5); await L('enterAny'); await L('toTarget', d); await L('step', 40); await frame(name);
    }
  }

  // ---------- m02 ----------
  if (want('m02') && !argv.includes('--moments')) {
    console.log('\n-- m02 "המפתחות" --');
    if (!want('m01')) await L('force', 'm02', 0, { at: 'garage', noStart: true });
    // יוצאים מהטנדר ליד המוסך ולוחצים G
    await L('exitVehicle');
    await L('nearStart', 'm02');
    await frame('m02_00_start_marker');
    await key('KeyG'); await L('step', 20);
    await converse('m02_01_intro');
    await L('step', 30);
    await frame('m02_02_after_intro');
    await solve('m02', { untilStep: 'm02.s2' });
    await frame('m02_03_s2_shutter');
    await solve('m02', { untilStep: 'm02.s3' });
    await L('step', 60); await frame('m02_04_s3_yoni');
    await solve('m02', { untilStep: 'm02.s4' });
    await L('step', 60); await frame('m02_05_s4_jerrycan');
    await solve('m02', { untilStep: 'm02.s6' });
    for (let i = 0; i < 6; i++) { await L('step', 150); await frame('m02_06_s6_rivi_' + i); if (!(await st()).active) break; }
    await until('!window.__TC3D.api("missions").active()', 1500, 15);
    await frame('m02_07_done_0s'); await L('step', 180); await frame('m02_08_done_3s'); await L('step', 300); await frame('m02_09_done_8s');
  }

  // ---------- m03 ----------
  if (want('m03')) {
    console.log('\n-- m03 "משימה ראשונה" --');
    if (!want('m02')) await L('force', 'm03', null, { at: 'garage', noStart: true });
    // הפתיח (msg) מגיע 20 שנ' אחרי m02
    const t3 = await until('(window.__TC3D.api("missions").active()||{}).id === "m03" || window.__L.vseen("m03.01")', 3600, 30);
    await L('step', 30); await frame('m03_00_intro_msg');
    let a3 = (await st()).active;
    if (!a3 || a3.id !== 'm03') { note('m03 לא התחילה לבד — G/טלפון; start רגיל'); await L('startNormal', 'm03'); await L('step', 30); a3 = (await st()).active; }
    await frame('m03_01_started');
    await L('toTarget', 40); await L('step', 30); await frame('m03_02_market_marker');
    await page.keyboard.down('KeyW'); await until('/נאסף|·/.test((window.__TC3D.api("missions").active()||{}).objective||"") && (window.__TC3D.api("missions").active()||{}).target && Math.hypot(1,1)', 300, 10); await page.keyboard.up('KeyW');
    await L('toPickupDone'); await L('step', 60); await frame('m03_03_pickup');
    await L('toTarget', 35); await page.keyboard.down('KeyW'); await until('!window.__TC3D.api("missions").active()', 900, 10); await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS'); await L('step', 40); await page.keyboard.up('KeyS');
    await frame('m03_04_done_0s'); for (let i = 1; i <= 4; i++) { await L('step', 200); await frame('m03_05_done_' + i); }
  }

  // ---------- m04 ----------
  if (want('m04')) {
    console.log('\n-- m04 "גרירה בכביש הטבעתי" --');
    if (!want('m03')) await L('force', 'm04', null, { at: 'garage', noStart: true });
    await until('(window.__TC3D.api("missions").active()||{}).id === "m04" || window.__L.vseen("m04.01")', 4000, 30);
    await L('step', 40); await frame('m04_00_intro_call');
    let a4 = (await st()).active;
    if (!a4 || a4.id !== 'm04') { note('m04 לא התחילה מהשיחה — start רגיל'); await L('startNormal', 'm04'); await L('step', 30); }
    for (let i = 0; i < 4; i++) { await L('step', 200); await frame('m04_01_intro_' + i); if (((await st()).active || {}).stepId === 'm04.s1' && i > 1) break; }
    await L('toTarget', 6); await L('step', 30); await frame('m04_02_s1_towtruck');
    await L('enterRole'); await L('step', 60); await frame('m04_03_s1_in_tow');
    await until('(window.__TC3D.api("missions").active()||{}).stepId !== "m04.s1"', 600, 10);
    await L('toTarget', 70); await L('step', 30); await frame('m04_04_s2_ring_marker');
    await L('toTarget', 25); await page.keyboard.down('KeyW'); await until('(window.__TC3D.api("missions").active()||{}).stepId === "m04.s3"', 600, 10); await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS'); await L('step', 60); await page.keyboard.up('KeyS');
    await L('toPickupDone'); await L('step', 60);
    for (let i = 0; i < 5; i++) { await frame('m04_05_s3_onair_' + i); await L('step', 300); }
    await L('toTarget', 35); await page.keyboard.down('KeyW'); await until('!window.__TC3D.api("missions").active()', 900, 10); await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS'); await L('step', 40); await page.keyboard.up('KeyS');
    await frame('m04_06_done_0s'); for (let i = 1; i <= 5; i++) { await L('step', 200); await frame('m04_07_done_' + i); }
  }

  // ---------- m05 ----------
  if (want('m05')) {
    console.log('\n-- m05 "קול טורבו" --');
    if (!want('m04')) await L('force', 'm05', null, { at: 'garage', noStart: true });
    await until('(window.__TC3D.api("missions").active()||{}).id === "m05" || window.__L.vseen("m05.01")', 6000, 30);
    await L('step', 40); await frame('m05_00_radio');
    let a5 = (await st()).active;
    if (!a5 || a5.id !== 'm05') { note('m05 לא התחילה מהרדיו — start רגיל'); await L('startNormal', 'm05'); await L('step', 30); }
    for (let i = 0; i < 6; i++) { await L('step', 240); await frame('m05_01_phone_' + i); }
    await solve('m05', { untilStep: 'm05.s5' }); // s1–s4: החזרת הניידת, מרדכי בשידור, ריבי
    for (const [k, st2] of [['s5', 'm05.s5'], ['s6', 'm05.s6'], ['s7', 'm05.s7']]) {
      await until(`(window.__TC3D.api("missions").active()||{}).stepId === "${st2}"`, 900, 15);
      await L('enterAny');
      await L('toTarget', 35); await L('step', 20); await frame(`m05_${k}_0_pickup_marker`);
      await page.keyboard.down('KeyW'); await L('step', 60); await page.keyboard.up('KeyW');
      await L('toPickupDone'); await L('step', 40); await frame(`m05_${k}_1_pickup`);
      await L('step', 300); await frame(`m05_${k}_2_pickup_5s`);
      await L('toTarget', 30); await page.keyboard.down('KeyW'); await until(`(window.__TC3D.api("missions").active()||{}).stepId !== "${st2}"`, 900, 10); await page.keyboard.up('KeyW');
      await page.keyboard.down('KeyS'); await L('step', 40); await page.keyboard.up('KeyS');
      await frame(`m05_${k}_3_drop`);
      await L('step', 240); await frame(`m05_${k}_4_drop_4s`);
    }
    await solve('m05', { untilStep: 'm05.s8' }); await L('step', 90); await frame('m05_8_forgot');
    await solve('m05', { untilStep: 'm05.s9' }); await L('step', 150); await frame('m05_8_evening');
    await solve('m05');
    for (let i = 1; i <= 5; i++) { await L('step', 240); await frame('m05_9_done_' + i); }
  }

  // ---------- לילה ----------
  if (!argv.includes('--no-night') && want('night')) {
    console.log('\n-- לילה: סמנים ונקודות התחלה --');
    for (const [id, from, name] of [['m01', 0, 'n_m01_s1_marker'], ['m03', 0, 'n_m03_market'], ['m04', 1, 'n_m04_ring']]) {
      await L('force', id, from, {}); await L('setTime', 21.5);
      await L('enterAny'); await L('toTarget', id === 'm01' ? 25 : 60); await L('step', 40); await frame(name);
    }
    await L('abort'); await L('setTime', 21.5); await L('nearStart', 'm02', 60); await L('step', 30); await frame('n_m02_start_G');
  }

  const e2 = await page.evaluate(() => window.__TC3D.errors());
  check(!errs.length, 'שגיאות', errs.length ? errs.slice(0, 3).join(' | ') : 'אין שגיאות בדף');
  note('שגיאות מערכות: ' + JSON.stringify(e2).slice(0, 300));
  await browser.close(); await server.close();
}

// ===================== העזרים בתוך הדף =====================
function installHelpers(cfg) {
  const T = window.__TC3D;
  const A = (id) => T.api(id);
  const vlog = []; let lastSeq = 0; const ended = new Set();
  const poll = () => {
    for (const e of T.events(300)) {
      if (e.seq <= lastSeq) continue; lastSeq = e.seq;
      const p = e.payload || {};
      if (e.type === 'audio:voice-start') vlog.push({ id: p.id, lineId: p.lineId, who: p.who, text: p.text, dur: p.duration, rec: p.recorded, ch: p.channel, t: T.state().t });
      if (e.type === 'audio:voice-end') ended.add(p.id);
    }
  };
  const step = (n) => { for (let i = 0; i < n; i += 10) { T.step(Math.min(10, n - i)); poll(); } };
  const vis = (el) => {
    if (!el) return null;
    let e = el; while (e && e !== document.body) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.08) return null; e = e.parentElement; }
    const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null;
  };
  const SEL = { objective: '.tcui .objective', banner: '.tcui .banner', sub: '.tcui .sub', choice: '.tcui .choice', phone: '.tcui .phone-wrap.on .phone', notif: '.tcui .notif', hands: '.tcui .handsfree', station: '.tcui .stationcard', district: '.tcui .district', tip: '.tco-tip', speedo: '.tcui .speedo', minimap: '.tcui .minimap', radio: '.tcui .radio', clock: '.tcui .clockbox', money: '.tcui .hud-tr', fullmap: '.tcui .fullmap', menu: '.tcui .menu.on', film: '.tco-film.on', caps: '.tco-caps' };
  const CENTRAL = ['banner', 'choice', 'phone', 'notif', 'hands', 'sub', 'tip', 'objective', 'toast', 'station', 'fullmap', 'district'];
  let placeNames = null;
  const L = {
    render() { T.render(); },
    step(n) { step(n); },
    until(expr, max, chunk) { const f = new Function('return (' + expr + ')'); for (let i = 0; i < max; i += chunk) { try { if (f()) return i; } catch { /* */ } step(chunk); } return -1; },
    vseen(lineId) { poll(); return vlog.some((v) => v.lineId === lineId); },
    setTime(h) { T.setTime(h); },
    abort() { const M = A('missions'); if (M.active()) M.abort(); step(10); },
    st() {
      const P = A('player'), p = P.position(), M = A('missions'), s = T.state();
      return { p: { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, h: p.heading, kmh: p.kmh }, vid: P.vehicle(), active: M.active(), convo: s.npc && s.npc.convo, mode: A('core').mode && A('core').mode() };
    },
    convo() {
      const c = T.state().npc && T.state().npc.convo; if (!c) return null;
      // השורה הנוכחית לפי npc:line האחרון
      let ln = null; for (const e of T.events(300)) if (e.type === 'npc:line' && e.payload && e.payload.id === c.id) ln = e.payload;
      return { ...c, lineId: ln ? ln.lineId : null, char: ln ? ln.char : null };
    },
    filmStage() {
      const sc = A('render').scene && A('render').scene(); const z = sc && sc.getObjectByName('oldman-zeev');
      const V = A('vehicles'), p = A('player').position();
      const vans = V.list().filter((v) => /pickup/.test(v.type) && Math.hypot(v.x - p.x, v.z - p.z) < 120);
      const near = z && z.visible ? vans.sort((a, b) => Math.hypot(a.x - z.position.x, a.z - z.position.z) - Math.hypot(b.x - z.position.x, b.z - z.position.z))[0] : null;
      return { zeev: z && z.visible ? { x: z.position.x, z: z.position.z } : null, van: near ? { x: near.x, z: near.z, id: near.id } : null, vans: vans.map((v) => v.id + '@' + Math.round(v.x) + ',' + Math.round(v.z)) };
    },
    zeevNear() {
      const P = A('player'), vid = P.vehicle(), V = A('vehicles'), v = vid && V.get(vid);
      const n = A('npc') && A('npc').get('zeev');
      const sc = A('render').scene(); const z = sc.getObjectByName('oldman-zeev');
      const desc = [];
      if (n) desc.push(`npc זאב ב-${Math.round(Math.hypot(n.x - v.x, n.z - v.z))} מ' (visible ${n.visible})`); else desc.push('אין npc זאב');
      if (z && z.visible) desc.push(`זאב של הסרט ב-${Math.round(Math.hypot(z.position.x - v.x, z.position.z - v.z))} מ'`);
      const inVan = !!(n && n.visible && v && Math.hypot(n.x - v.x, n.z - v.z) < 2);
      return { inVan, desc: desc.join(', ') };
    },
    exitVehicle() { const P = A('player'); if (P.vehicle()) { P.exit(); step(40); } },
    // טלפורט למרחק d מהיעד הנוכחי (עם הרכב אם בתוכו), בכיוון מהשחקן אל היעד
    toTarget(d) {
      const M = A('missions'), a = M.active(); if (!a || !a.target) return false;
      const P = A('player'), p = P.position(), t = a.target;
      let dx = t.x - p.x, dz = t.z - p.z; const L0 = Math.hypot(dx, dz) || 1; dx /= L0; dz /= L0;
      // נקודה על הכביש: לאורך מסלול ה-GPS אם יש
      let x = t.x - dx * d, z = t.z - dz * d, h = Math.atan2(dx, -dz);
      try { const r = A('city').route({ x: p.x, z: p.z }, { x: t.x, z: t.z }); if (Array.isArray(r) && r.length > 2) { let acc = 0; for (let i = r.length - 1; i > 0; i--) { const a0 = r[i], b0 = r[i - 1]; const ax = a0[0] ?? a0.x, az = a0[1] ?? a0.z, bx = b0[0] ?? b0.x, bz = b0[1] ?? b0.z; const sl = Math.hypot(ax - bx, az - bz); if (acc + sl >= d) { const k = (d - acc) / sl; x = ax + (bx - ax) * k; z = az + (bz - az) * k; h = Math.atan2(ax - bx, -(az - bz)); break; } acc += sl; } } } catch { /* */ }
      const vid = P.vehicle();
      if (vid) A('vehicles').teleport(vid, { x, z, heading: h }); else P.teleport(x, z, h);
      step(6);
      return true;
    },
    // במשלוח: עצירה ליד נקודת האיסוף (מחכים שהשלב יעבור ל-drop)
    toPickupDone() {
      const M = A('missions'); let a = M.active(); if (!a || !a.target) return false;
      const P = A('player'), vid = P.vehicle();
      const t = a.target;
      if (vid) A('vehicles').teleport(vid, { x: t.x + 1, z: t.z + 1, heading: A('player').position().heading }); else P.teleport(t.x + 1, t.z + 1, 0);
      step(60); return true;
    },
    enterRole() {
      const M = A('missions'), P = A('player'); let a = M.active();
      for (let g = 0; g < 4 && a && a.need; g++) {
        const V = A('vehicles');
        if (a.needVid) { const v = V.get(a.needVid); if (P.vehicle()) { P.exit(); step(30); } P.teleport(v.x + 2.5, v.z, 0); step(5); P.enter(a.needVid); }
        else if (a.need === 'vehicle') { const p = P.position(); const vid = V.spawn('sedan', { x: p.x + 4, z: p.z, heading: p.heading }); step(5); P.enter(vid); }
        else if (a.need === 'foot') { P.exit(); }
        step(60); a = M.active();
      }
      // שלב enterVehicle (הגרר): היעד הוא הרכב
      if (a && a.target && a.target.radius === 4 && !P.vehicle()) {
        const vs = A('vehicles').list().filter((v) => Math.hypot(v.x - a.target.x, v.z - a.target.z) < 3);
        if (vs[0]) { P.teleport(vs[0].x + 2.5, vs[0].z, 0); step(5); P.enter(vs[0].id); step(60); }
      }
    },
    enterAny() { this.enterRole(); },
    force(id, from, o) {
      const M = A('missions'), P = A('player');
      if (M.active()) M.abort(); step(10);
      if (o.at === 'garage') { const g = A('world').poi('garage_turbo'); if (P.vehicle()) P.exit(); step(20); P.teleport(g.x + 20, g.z + 20, 0); step(20); }
      if (!o.noStart) { M.start(id, { force: true, from: from ?? 0 }); step(30); this.enterRole(); }
    },
    startNormal(id) { const M = A('missions'); return M.start(id) || M.start(id, { force: true }); },
    nearStart(id, d = 8) {
      const M = A('missions'); const av = (M.available() || []).find((x) => x.id === id);
      const at = av && av.at ? av.at : A('world').poi('garage_turbo');
      const P = A('player'); if (P.vehicle()) { P.exit(); step(30); }
      P.teleport(at.x + d * 0.6, at.z + d * 0.8, Math.atan2(-0.6, 0.8)); step(30);
      return { at, av: !!av };
    },
    frame(opt) {
      poll(); T.render();
      if (!placeNames) { placeNames = []; try { for (const q of A('world').pois()) if (q.name) placeNames.push(q.name); } catch { /* */ } placeNames.push('הטנדר', 'הגרר', 'הניידת', 'המוסך', 'הטרמינל', 'השוק', 'הקניון', 'הכיכר'); placeNames = [...new Set(placeNames)]; }
      const texts = [], rects = [];
      for (const [k, sel] of Object.entries(SEL)) {
        const el = document.querySelector(sel); const r = vis(el); if (!r) continue;
        const text = (el.innerText || '').replace(/\s+/g, ' ').trim();
        const o = { k, text, r: { x: r.x, y: r.y, w: r.width, h: r.height } };
        if (k === 'sub') { const w = el.querySelector('.who'); o.who = w && w.offsetParent ? w.innerText.trim() : ''; const b = el.querySelector('.txt') || el.lastElementChild; o.body = (b ? b.innerText : text).replace(/\s+/g, ' ').trim(); }
        if (k === 'phone') { const cap = el.querySelector('.call .cap'); if (cap && cap.innerText.trim()) texts.push({ k: 'callcap', text: cap.innerText.replace(/\s+/g, ' ').trim(), r: o.r }); }
        if (text || CENTRAL.includes(k)) texts.push(o);
        if (CENTRAL.includes(k)) rects.push(o);
      }
      document.querySelectorAll('.tcui .toast').forEach((el, i) => { const r = vis(el); if (r) { const o = { k: 'toast', text: el.innerText.replace(/\s+/g, ' ').trim(), r: { x: r.x, y: r.y, w: r.width, h: r.height } }; texts.push(o); rects.push(o); } });
      // חפיפות
      const overlaps = [];
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i].r, b = rects[j].r;
        const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        const frac = (ix * iy) / Math.min(a.w * a.h, b.w * b.h);
        if (frac > 0.12) overlaps.push({ a: rects[i].k, b: rects[j].k, frac, ta: rects[i].text, tb: rects[j].text });
      }
      // הקול שמתנגן עכשיו: voice-start האחרון (ערוץ dialog) שעוד לא נגמר
      let voice = null;
      for (let i = vlog.length - 1; i >= 0; i--) { const v = vlog[i]; if (v.ch === 'radio' && !cfg.kinds[v.lineId]) continue; if (!ended.has(v.id)) { voice = v; } break; }
      if (voice && cfg.kinds[voice.lineId] === 'msg') voice = null;
      // שיחה פנים אל פנים
      let conv = null;
      const c = T.state().npc && T.state().npc.convo;
      if (opt && opt.converse && c) {
        const N = A('npc'), n = N.get(c.id), P = A('player'), p = P.position();
        const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
        const toY = Math.atan2(p.x - n.x, -(p.z - n.z)), toN = Math.atan2(n.x - p.x, -(n.z - p.z));
        const cam = A('render').camera();
        const inFrame = (x, y, z) => { const v = cam.position.clone().set(x, y, z).project(cam); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && v.z < 1; };
        const vs = A('vehicles').list();
        let inCar = null;
        for (const v of vs) { const dx = n.x - v.x, dz = n.z - v.z, ch = Math.cos(v.heading), sh = Math.sin(v.heading); const f = dx * sh - dz * ch, s = dx * ch + dz * sh; if (Math.abs(f) < 2.4 && Math.abs(s) < 1.0) inCar = v.type + ' ' + v.id; }
        let ln = null; for (const e of T.events(300)) if (e.type === 'npc:line' && e.payload && e.payload.id === c.id) ln = e.payload;
        const speaker = ln ? ln.char : null;
        const sc = A('render').scene(); const z = sc.getObjectByName('oldman-zeev');
        const propZeev = c.id === 'zeev' && z && z.visible && Math.hypot(z.position.x - n.x, z.position.z - n.z) < 60 ? Math.hypot(z.position.x - n.x, z.position.z - n.z) : null;
        conv = {
          dist: Math.hypot(p.x - n.x, p.z - n.z), npcFace: wrap(n.heading - toY), yFace: wrap(p.heading - toN),
          inFrame: { npc: inFrame(n.x, n.y + 1.6, n.z), yosef: inFrame(p.x, (p.y || n.y) + 1.65, p.z) }, inCar,
          speakerHere: !speaker || speaker === 'yosef' || speaker === c.id || !!(N.get(speaker) && N.get(speaker).visible && Math.hypot(N.get(speaker).x - p.x, N.get(speaker).z - p.z) < 12),
          propZeev,
        };
      }
      const M = A('missions');
      return { texts, overlaps, voice, conv, names: cfg.names, placeNames, active: M.active(), mode: A('core').mode ? A('core').mode() : '' };
    },
  };
  window.__L = L;
}

// ===================== חלק ג: הרושם הראשון — משחק רגיל (?nosave), עכבר ומקלדת אמיתיים =====================
// מודדים גם את הקול מול הכתובית: וו על AudioBufferSourceNode (מתי ההקלטה התחילה, האורך שלה, ומתי נעצרה) ו-MutationObserver
// על הכתובית (.tcui .sub). קול שנעצר לפני סופו (>0.3 שנ') — ✗; כתובית שמתחלפת לפני שהקול נגמר — ✗.
const AUDIO_HOOK = () => {
  const log = (window.__alog = []);
  const subs = (window.__slog = []);
  const S = AudioBufferSourceNode.prototype, st0 = S.start, sp0 = S.stop;
  const subNow = () => { const s = document.querySelector('.tcui .sub'); return s && s.classList.contains('on') ? s.innerText.replace(/\s+/g, ' ').trim() : ''; };
  S.start = function (...a) {
    const d = this.buffer ? this.buffer.duration : 0;
    if (!this.loop && d > 0.6 && d < 20) {
      const rec = { t0: performance.now(), dur: d, end: null, stop: null, sub0: null };
      this.__rec = rec; log.push(rec);
      setTimeout(() => { rec.sub0 = subNow(); }, 120);
      this.addEventListener('ended', () => { rec.end = performance.now(); rec.subEnd = subNow(); });
    }
    return st0.apply(this, a);
  };
  S.stop = function (when, ...a) {
    if (this.__rec && this.__rec.stop == null) { const ac = this.context; this.__rec.stop = performance.now() + Math.max(0, ((when || 0) - ac.currentTime) * 1000); }
    return sp0.call(this, when, ...a);
  };
  const obs = () => {
    const el = document.querySelector('.tcui .sub');
    if (!el) { setTimeout(obs, 500); return; }
    let last = '';
    new MutationObserver(() => { const t = subNow(); if (t !== last) { subs.push({ t: performance.now(), text: t }); last = t; } }).observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
  };
  document.addEventListener('DOMContentLoaded', obs);
};
function voiceReport(alog, tag) {
  // רק הקלטות של שורות (יש להן כתובית בתחילתן); זמן שנוגן מול האורך
  let cut = 0, n = 0;
  for (const r of alog) {
    if (!r.sub0) continue;
    n++;
    const stopAt = r.stop != null && (r.end == null || r.stop < r.end) ? r.stop : r.end;
    if (stopAt == null) continue;
    const played = (stopAt - r.t0) / 1000;
    if (played < r.dur - 0.3) { cut++; check(false, `קול ${tag}`, `נקטע אחרי ${played.toFixed(1)} מתוך ${r.dur.toFixed(1)} שנ': "${r.sub0.slice(0, 60)}"`); }
  }
  check(cut === 0, `קול ${tag}`, `${n - cut}/${n} הקלטות של שורות נוגנו עד הסוף`);
}

async function firstImpression() {
  console.log('\n== חלק ג: הרושם הראשון (?nosave, 1280×720, עכבר ומקלדת) ==');
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const run = async (label, fn) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addInitScript(AUDIO_HOOK);
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const t0 = Date.now();
    await page.goto(server.url + '?nosave');
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
    console.log(`(${label}) עלה ב-${((Date.now() - t0) / 1000).toFixed(0)} שנ'`);
    const sleep = (ms) => page.waitForTimeout(ms);
    const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name + '.png') }); const t = await page.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean); return { obj: q('.tcui .objective.on'), sub: q('.tcui .sub.on'), tip: q('.tco-tip'), toast: q('.tcui .toast'), banner: q('.tcui .banner.on'), caps: q('.tco-caps'), hands: q('.tcui .handsfree.on'), menu: q('.tcui .menu.on').map((s) => s.slice(0, 160)) }; }); console.log(`📷 ${name} ${JSON.stringify(t)}`); };
    await fn({ page, sleep, shot });
    const alog = await page.evaluate(() => window.__alog);
    voiceReport(alog, label);
    check(!errs.length, 'שגיאות ' + label, errs.length ? errs.slice(0, 3).join(' | ') : 'אין שגיאות בדף');
    await page.close();
  };
  const filmOn = (page) => page.evaluate(() => { const f = document.querySelector('.tco-film'); return !!(f && f.classList.contains('on')); });

  // ריצה א: מסך פתיחה → משחק חדש (עכבר) → משבצת → כמה שוטים מהסרט (בלי לדלג) → Enter (דילוג) → המעבר → הדרכה,
  // ואז הליכה כמו שחקן חדש: W אל הטנדר ואל זאב שרואים מולך. (הסרט המלא — CH1_FULLFILM=1; במחשב עמוס הוא רץ ב-0.1 ממהירות אמת)
  await run('א-פתיחה', async ({ page, sleep, shot }) => {
    await sleep(4000); await shot('f_01_title');
    await page.getByText('משחק חדש').first().click(); await sleep(1500); await shot('f_02_slots');
    await page.getByText('משבצת ריקה').first().click();
    for (let i = 0; i < 60 && !(await filmOn(page)); i++) await sleep(500);
    const tf = Date.now();
    const maxShots = process.env.CH1_FULLFILM ? 70 : 3;
    for (let i = 0; i < maxShots && (await filmOn(page)); i++) { await sleep(i < 12 ? 6000 : 9000); if (await filmOn(page)) await shot(`f_03_film_${String(Math.round((Date.now() - tf) / 1000)).padStart(3, '0')}s`); }
    if (await filmOn(page)) await page.keyboard.press('Enter');
    const te = Date.now();
    for (const ms of [600, 1600, 3200, 6000, 10000]) { await sleep(Math.max(0, ms - (Date.now() - te))); await shot(`f_04_after_film_${ms}ms`); }
    await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await sleep(6000); await shot('f_05_walk_6s'); await sleep(6000); await shot('f_05_walk_12s'); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
    await sleep(6000); await shot('f_06_idle');
  });
  await browser.close(); await server.close();
}

// ===================== חלק ד: הקול מול הכתובית בזמן אמת (?test&run&keys) — שיחות פנים אל פנים =====================
async function voiceRealtime() {
  console.log('\n== חלק ד: קול מול כתובית בזמן אמת (?test&run&keys) — m01.s2 ו-m02 פתיח ==');
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.addInitScript(AUDIO_HOOK);
  await page.goto(server.url + '?test&run&keys');
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  await page.keyboard.press('KeyX');
  const sleep = (ms) => page.waitForTimeout(ms);
  for (const [id, from, at] of [['m01', 1, 'van'], ['m02', 0, 'garage']].filter(([id]) => id === 'm01' || argv.includes('--voice-m02'))) {
    await page.evaluate(([id, from, at]) => {
      const T = window.__TC3D, P = T.api('player'), M = T.api('missions');
      if (M.active()) M.abort();
      if (P.vehicle()) P.exit();
      const q = at === 'garage' ? T.api('world').poi('garage_turbo') : { x: 1945, z: 3353 };
      P.teleport(q.x + 6, q.z + 6, 0);
      setTimeout(() => M.start(id, { force: true, from }), 1500);
    }, [id, from, at]);
    const t0 = Date.now();
    await sleep(3000);
    for (let i = 0; i < 120; i++) { await sleep(2000); const c = await page.evaluate(() => window.__TC3D.state().npc.convo); if (!c && Date.now() - t0 > 8000) break; }
    await page.screenshot({ path: path.join(OUT, `v_${id}_after.png`) });
  }
  const alog = await page.evaluate(() => window.__alog);
  const slog = await page.evaluate(() => window.__slog);
  voiceReport(alog, 'זמן-אמת');
  // כתובית מול קול: לכל הקלטה — מתי הכתובית שלה התחלפה/נעלמה ביחס לסוף הקול
  for (const r of alog) {
    if (!r.sub0) continue;
    const i = slog.findIndex((s) => s.t >= r.t0 - 50 && s.text === r.sub0);
    const nx = i >= 0 ? slog.slice(i + 1).find((s) => s.text !== r.sub0) : null;
    const endV = Math.min(r.end ?? 1e15, r.stop ?? 1e15);
    if (nx && endV < 1e14) note(`"${r.sub0.slice(0, 40)}" — קול ${((endV - r.t0) / 1000).toFixed(1)}/${r.dur.toFixed(1)} שנ', הכתובית התחלפה אחרי ${((nx.t - r.t0) / 1000).toFixed(1)} שנ' (${nx.text ? 'לשורה הבאה' : 'נעלמה'})`);
  }
  await browser.close(); await server.close();
}

// ===================== הרצה =====================
await staticChecks();
if (argv.includes('--first')) { await firstImpression(); }
else if (argv.includes('--voice')) { await voiceRealtime(); }
else if (!argv.includes('--static')) {
  try { await browserPart(); } catch (e) { check(false, 'הרצה', 'נעצר: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
}
const bad = results.filter((r) => !r.ok);
console.log(`\n== סיכום: ${results.length - bad.length} ✓ · ${bad.length} ✗ ==`);
for (const r of bad) console.log('✗ ' + r.id + ' — ' + r.msg);
console.log('הצילומים: ' + OUT);
process.exit(bad.length ? 1 : 0);
