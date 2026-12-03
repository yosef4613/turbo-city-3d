#!/usr/bin/env node
// [r7-ch3, סוכן 4 — המראה] סנכרון קול↔כתובית בפרק 3, בזמן אמת: ?test&run&keys (לולאה רגילה, "קול משחק" מסונתז —
// שורות פרק 3 עוד לא הוקלטו). לכל שורה: מתי audio:voice-start / voice-end, ומתי הכתובית (או כרטיס השיחה בטלפון,
// או הדיבורית) מופיעה ונעלמת עם הטקסט שלה; מי הדובר שמוצג; חפיפות; ו-E כדילוג (בשיחה, בסצנה בלי דמות, ובסצנה פנים אל פנים).
// הגעה למקום — קיצורי __TC3D (start force / teleport). המקשים (E) — page.keyboard.
// פלט: /tmp/ch3/look/sync.json + טבלה במסוף, וצילומים sync_*.png
// שימוש: node tests/chapters/ch3/look_sync.mjs [--only=m11,m12,m13,m14,m15]
import fs from 'node:fs';
import path from 'node:path';
import { openGame, shooter, OUT, ROOT } from './look_lib.mjs';

const argv = process.argv.slice(2);
const ONLY = ((argv.find((a) => a.startsWith('--only=')) || '').slice(7) || 'm11,m12,m13,m14,m15').split(',');
const chars = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/characters.json'), 'utf8')).characters;
const NAME = Object.fromEntries(chars.map((c) => [c.id, c.short || c.name]));
const ch3 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_ch3.json'), 'utf8'));
const LINE = {};
(function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.id && o.char && typeof o.text === 'string') LINE[o.id] = o; Object.values(o).forEach(walk); } })(ch3);

const G = await openGame('?test&run&keys&nosave&tod=10', { w: 480, h: 270 });
const { page } = G;
const S = shooter(page, { test: false, w: 480, h: 270 });
console.log(`עלה ב-${G.loadS.toFixed(1)} שנ'`);
// מקליטים: אירועי קול/משימה (סקר כל 8 מ"ש) + שינויי הכתובית/הכרטיס/הדיבורית (MutationObserver)
await page.evaluate(() => {
  const T = window.__TC3D;
  const R = { ev: [], ui: [], last: {} };
  window.__sync = R;
  let last = (T.events(1)[0] || { seq: 0 }).seq;
  setInterval(() => {
    for (const e of T.events(80)) if (e.seq > last) {
      last = e.seq;
      if (/^(audio:voice-(start|end)|mission:(started|step|completed|failed)|npc:converse-(start|end)|story:chapter)$/.test(e.type)) {
        const p = e.payload || {};
        R.ev.push({ t: Math.round(performance.now()), type: e.type, id: p.id, lineId: p.lineId, who: p.who, dur: p.duration, rec: p.recorded, ch: p.channel, step: p.stepId });
      }
    }
  }, 8);
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const read = () => {
    const sb = document.querySelector('.tcui .sub');
    const sub = sb && sb.classList.contains('on') ? [...sb.children].filter((c) => c.style.display !== 'none').map((c) => norm(c.textContent)) : null;
    const pw = document.querySelector('.phone-wrap');
    const call = pw && pw.classList.contains('on') ? pw.querySelector('.call') : null;
    const hf = document.querySelector('.tcui .handsfree');
    return {
      sub: sub ? sub.join(' ¦ ') : '',
      cap: call ? norm((call.querySelector('.cap') || {}).textContent) : '',
      callnm: call ? norm((call.querySelector('.nm') || {}).textContent) + ' / ' + norm((call.querySelector('.lbl') || {}).textContent) : '',
      hands: hf && hf.classList.contains('on') ? norm(hf.innerText) : '',
      notif: (() => { const n = document.querySelector('.tcui .notif'); return n && n.classList.contains('on') ? norm(n.innerText) : ''; })(),
      banner: (() => { const b = document.querySelector('.tcui .banner'); return b && b.classList.contains('on') && +getComputedStyle(b).opacity > 0.05 ? norm(b.innerText) : ''; })(),
    };
  };
  const rec = () => { const o = read(); for (const k in o) if (o[k] !== (R.last[k] || '')) { R.ui.push({ t: Math.round(performance.now()), k, v: o[k] }); R.last[k] = o[k]; } };
  const mo = new MutationObserver(rec);
  const attach = () => { const root = document.querySelector('.tcui'); if (!root) return setTimeout(attach, 50); mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'], characterData: true }); };
  attach();
  setInterval(rec, 30); // הבאנר נעלם באנימציה (opacity) — גם דגימה
});
// מחווה של משתמש — פותחת את השמע ("קול משחק" לפי שעון השמע, כמו אצל שחקן)
await page.mouse.click(240, 135);
await page.keyboard.press('KeyX');
await page.waitForTimeout(500);
const ac = await page.evaluate(() => window.__TC3D.api('audio').ctxState());
console.log('הקשר שמע:', ac);
const ev = (fn, a) => page.evaluate(fn, a);
const wait = (ms) => page.waitForTimeout(ms);
const idle = () => ev(() => { const T = window.__TC3D, M = T.api('missions'); const a = M.active(); return { a: a && { id: a.id, stepId: a.stepId, type: a.type, intro: a.intro, obj: a.objective, target: a.target && { x: a.target.x, z: a.target.z } }, speaking: T.api('audio').speaking ? T.api('audio').speaking() : null, comms: T.state().missions.comms, tod: T.state().tod }; });
async function waitFor(fn, arg, ms = 90000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(fn, arg)) return true; await wait(150); } return false; }
const until = (pred, ms) => waitFor(pred, null, ms);
// השחקן ברכב, עומד, ליד מקום
const carAt = (x, z, h = 0) => ev(([x, z, h]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); let vid = P.vehicle(); if (!vid) { vid = V.spawn('oldpickup', { x, z, heading: h }); P.enter(vid); } V.teleport(vid, { x, z, heading: h }); }, [x, z, h]);
const footAt = (x, z, h = 0) => ev(([x, z, h]) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) P.exit(true); P.teleport(x, z, h); }, [x, z, h]);
const poi = (id) => ev((id) => { const p = window.__TC3D.api('world').poi(id); return p && { x: p.x, z: p.z }; }, id);
const notes = [];
const skips = [];
async function pressE(label) {
  const before = await ev(() => { const v = window.__sync.ev.filter((e) => e.type === 'audio:voice-start').pop(); return v ? v.lineId : null; });
  const t0 = await ev(() => performance.now());
  await page.keyboard.down('KeyE'); await wait(120); await page.keyboard.up('KeyE');
  await wait(1500);
  const r = await ev(([t0, lid]) => {
    const R = window.__sync;
    const end = R.ev.find((e) => e.type === 'audio:voice-end' && e.t >= t0);
    const nxt = R.ev.find((e) => e.type === 'audio:voice-start' && e.t >= t0);
    const subOff = R.ui.find((u) => u.k === 'sub' && u.t >= t0);
    return { endMs: end ? end.t - t0 : null, nextLine: nxt ? nxt.lineId : null, nextMs: nxt ? nxt.t - t0 : null, subChange: subOff ? subOff.t - t0 : null, line: lid };
  }, [t0, before]);
  skips.push({ label, ...r });
  console.log(`   E (${label}) על ${before}: סוף קול אחרי ${r.endMs} מ"ש, השורה הבאה ${r.nextLine} אחרי ${r.nextMs} מ"ש`);
}

// ---------- להגיע לפרק 3 ----------
await ev(() => { const M = window.__TC3D.api('missions'); for (const id of ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10']) { M.start(id, { force: true }); window.__TC3D.step(3); M.complete(); window.__TC3D.step(3); } });
await wait(3000);
await ev(() => { window.__sync.ev.length = 0; window.__sync.ui.length = 0; });

try {
  if (ONLY.includes('m11')) {
    console.log('— m11: פתיח (שיחה, רכב עומד ליד הארכיון) → סצנה עם ריבי (בלי דמות) → הודעה');
    const ar = await poi('archive');
    await carAt(ar.x + 8, ar.z + 4);
    await wait(1500);
    await ev(() => window.__TC3D.api('missions').start('m11', { force: true }));
    await wait(2500); await S.shot('sync_m11_intro_call');
    await until(() => (window.__TC3D.api('missions').active() || {}).stepId === 'm11.s2', 60000);
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm11.06' && e.type === 'audio:voice-start'), 60000);
    await wait(1500); await S.shot('sync_m11_06_long');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm11.11' && e.type === 'audio:voice-start'), 60000);
    await wait(600);
    await pressE('m11 סצנה בלי דמות');
    await until(() => !window.__TC3D.api('missions').active(), 60000);
    await wait(9000); await S.shot('sync_m11_done');
  }
  if (ONLY.includes('m12')) {
    console.log('— m12: מהשלב s4 (מרינה) → סצנה פנים אל פנים עם נחום → רמז ברגל → שיחה (שבתאי, m12.12 ארוכה)');
    const ma = await poi('marina');
    await carAt(ma.x + 10, ma.z + 6);
    await wait(1000);
    await ev(() => window.__TC3D.api('missions').start('m12', { force: true, from: 3 }));
    await until(() => (window.__TC3D.api('missions').active() || {}).stepId === 'm12.s5', 30000);
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm12.07' && e.type === 'audio:voice-start'), 30000);
    await wait(1200); await S.shot('sync_m12_nahum');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm12.09' && e.type === 'audio:voice-start'), 60000);
    await wait(800);
    await pressE('m12 סצנה פנים אל פנים (נחום)');
    await until(() => (window.__TC3D.api('missions').active() || {}).stepId === 'm12.s6', 60000);
    const a = await idle();
    if (a.a && a.a.target) { await footAt(a.a.target.x + 1, a.a.target.z + 1); }
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm12.12' && e.type === 'audio:voice-start'), 60000);
    await wait(1500); await S.shot('sync_m12_12_long_call');
    await until(() => !window.__TC3D.api('missions').active(), 60000);
    await wait(6000);
  }
  if (ONLY.includes('m13')) {
    console.log('— m13: מהשלב s2 (סצנה של יוסף לבד) → שיחה עם אלון; לפני כן — שיחת שוקי בזמן נהיגה (דיבורית)');
    const ot = await poi('old_town_market');
    await carAt(ot.x + 10, ot.z);
    await wait(800);
    await ev(() => window.__TC3D.api('missions').start('m13', { force: true, from: 1 }));
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm13.07' && e.type === 'audio:voice-start'), 30000);
    await wait(1200); await S.shot('sync_m13_yosef_scene');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm13.10' && e.type === 'audio:voice-start'), 60000);
    await wait(1200); await S.shot('sync_m13_alon_call');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm13.11' && e.type === 'audio:voice-start'), 60000);
    await wait(500);
    await pressE('m13 שיחה (יוסף לאלון)');
    await until(() => !window.__TC3D.api('missions').active(), 60000);
    await wait(5000);
  }
  if (ONLY.includes('m14')) {
    console.log('— m14: פתיח (שיחה עם שבתאי, 4 שורות) ברכב שעומד → s2 הושלם (רדיו של מרדכי) → רמז → שיחה → הודעה של שוקי');
    const hp = await ev(() => { const p = window.__TC3D.api('world').poi('hills_road_top'); return { x: p.x, z: p.z }; });
    await carAt(3300, 668, Math.PI / 2);
    await wait(800);
    await ev(() => window.__TC3D.api('missions').start('m14', { force: true }));
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm14.01' && e.type === 'audio:voice-start'), 30000);
    await wait(1500); await S.shot('sync_m14_intro');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm14.04' && e.type === 'audio:voice-end'), 60000);
    await wait(1500);
    // s1 (נסיעה לרמפה) ו-s2 (קפיצה) — מדלגים (advance): כאן רק הדיבור
    await ev(() => { const M = window.__TC3D.api('missions'); M.advance(); });
    await wait(1500);
    await ev(() => { const M = window.__TC3D.api('missions'); M.advance(); });
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm14.07' && e.type === 'audio:voice-start'), 30000);
    await wait(1500); await S.shot('sync_m14_07_radio');
    await until(() => (window.__TC3D.api('missions').active() || {}).stepId === 'm14.s3', 30000);
    const a = await idle();
    if (a.a && a.a.target) await footAt(a.a.target.x + 1, a.a.target.z + 1);
    await until(() => !window.__TC3D.api('missions').active(), 90000);
    await wait(8000); await S.shot('sync_m14_done');
    void hp;
  }
  if (ONLY.includes('m15')) {
    console.log('— m15: פתיח (שיחה) → במוסך: סצנה עם שבתאי ויוני → שיחה עם ריבי → הצלחה + הרדיו של מרדכי');
    const gr = await poi('garage_turbo');
    await carAt(gr.x + 30, gr.z + 10);
    await wait(800);
    await ev(() => window.__TC3D.api('missions').start('m15', { force: true }));
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm15.01' && e.type === 'audio:voice-end'), 30000);
    await carAt(gr.x + 6, gr.z + 4);
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm15.02' && e.type === 'audio:voice-start'), 30000);
    await wait(1500); await S.shot('sync_m15_scene');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm15.04' && e.type === 'audio:voice-start'), 60000);
    await wait(1200); await S.shot('sync_m15_04_yoni');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm15.08' && e.type === 'audio:voice-start'), 90000);
    await wait(1200); await S.shot('sync_m15_08_call');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm15.11' && e.type === 'audio:voice-start'), 60000);
    await wait(800); await S.shot('sync_m15_11_radio');
    await until(() => window.__sync.ev.some((e) => e.lineId === 'm15.12' && e.type === 'audio:voice-end'), 60000);
    await wait(3000);
  }
} catch (e) { console.error(e); notes.push('חריגה: ' + e.message); }

// ---------- ניתוח ----------
const R = await ev(() => window.__sync);
const fps = await ev(() => window.__TC3D.fps());
const out = [];
const vs = R.ev.filter((e) => e.type === 'audio:voice-start');
for (const v of vs) {
  const end = R.ev.find((e) => e.type === 'audio:voice-end' && e.id === v.id);
  const ln = LINE[v.lineId] || {};
  const text = ln.text || '';
  const key = text.slice(0, 18);
  // הופעה: הכתובית או כרטיס השיחה עם הטקסט הזה
  const on = R.ui.find((u) => (u.k === 'sub' || u.k === 'cap') && u.v.includes(key) && u.t >= v.t - 300);
  let off = null, where = on ? on.k : '-', shownWho = '';
  if (on) {
    off = R.ui.find((u) => u.k === on.k && u.t > on.t && !u.v.includes(key));
    shownWho = on.k === 'sub' ? on.v.split(' ¦ ').slice(0, -1).join(' ¦ ') : (on.v.split(':')[0] || '');
  }
  const hands = R.ui.filter((u) => u.k === 'hands' && u.t <= v.t + 400).pop();
  const nm = R.ui.filter((u) => u.k === 'callnm' && u.t <= v.t + 400).pop();
  out.push({
    line: v.lineId, char: ln.char, who: v.who, len: text.length, dur: v.dur, rec: v.rec,
    where, shownWho, expect: NAME[ln.char] || ln.char,
    startGap: on ? on.t - v.t : null,
    endGap: end && off ? off.t - end.t : null,
    shownMs: on && off ? off.t - on.t : null,
    voiceMs: end ? end.t - v.t : null,
    hands: hands && hands.v ? hands.v : '', callCard: nm && nm.v ? nm.v : '',
  });
}
// חפיפות: קול שמתחיל לפני שהקודם נגמר
const overlaps = [];
for (let i = 1; i < vs.length; i++) {
  const prevEnd = R.ev.find((e) => e.type === 'audio:voice-end' && e.id === vs[i - 1].id);
  if (prevEnd && vs[i].t < prevEnd.t - 30) overlaps.push(`${vs[i - 1].lineId} ↔ ${vs[i].lineId} (${prevEnd.t - vs[i].t} מ"ש)`);
}
fs.writeFileSync(path.join(OUT, 'sync.json'), JSON.stringify({ ac, fps, rows: out, skips, overlaps, ev: R.ev, ui: R.ui }, null, 1));
console.log('\nשורה     דמות      קול(מ"ש) איפה  הופעה  סוף    מוצג(מ"ש)  דובר מוצג / צפוי');
for (const r of out) console.log(`${String(r.line).padEnd(8)} ${String(r.char).padEnd(9)} ${String(r.voiceMs).padStart(6)} ${r.where.padEnd(4)} ${String(r.startGap).padStart(6)} ${String(r.endGap).padStart(6)} ${String(r.shownMs).padStart(8)}   ${r.shownWho} / ${r.expect}${r.hands ? ' [דיבורית: ' + r.hands + ']' : ''}${r.callCard ? ' [כרטיס: ' + r.callCard + ']' : ''}`);
console.log('\nחפיפות:', overlaps.length ? overlaps.join(' · ') : 'אין');
console.log('דילוגים ב-E:', JSON.stringify(skips));
console.log('fps:', fps, '· קונסול:', G.errors.length ? G.errors.slice(0, 4).join(' | ') : 'אין שגיאות');
if (notes.length) console.log('הערות:', notes.join(' | '));
await G.close();
