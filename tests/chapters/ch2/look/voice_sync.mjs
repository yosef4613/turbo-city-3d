#!/usr/bin/env node
// [סוכן D] קול ↔ כתובית בזמן אמת: ?test&run&keys (לולאה רגילה, שמע אמיתי אחרי לחיצת מקש), חלון קטן כדי שהלולאה תרוץ קרוב ל-60.
// m06 משלב השיחה (m06.s2): שוקי פנים אל פנים. נרשם בזמן הקיר: npc:line, audio:voice-start (מוקלט? משך), audio:voice-end,
// והכתובית שעל המסך (MutationObserver על .sub). השאלה: האם ההקלטה של m06.03 (5.95 שנ') מתנגנת עד הסוף, או שהשורה הבאה קוטעת אותה.
// בנוסף — שורות לא מוקלטות: "קול משחק" (recorded:false) ולא שקט (audio.stats().game / silent).
// שימוש: npx vite build && node tests/chapters/ch2/look/voice_sync.mjs
import { open } from './lib.mjs';

const g = await open('?test&run&keys', { w: 480, h: 270 });
const { page, sleep } = g;
const E = (fn, a) => page.evaluate(fn, a);
try {
  // השמע נפתח רק אחרי מגע של המשתמש — מקש
  await page.keyboard.press('KeyH');
  await sleep(500);
  await E(() => {
    const T = window.__TC3D;
    window.__subs = [];
    const s = document.querySelector('.sub');
    new MutationObserver(() => { const on = s.classList.contains('on'); window.__subs.push({ wall: Math.round(performance.now()), on, text: on ? s.innerText.replace(/\s+/g, ' ').slice(0, 70) : '' }); }).observe(s, { attributes: true, childList: true, subtree: true, characterData: true });
    window.__poll = setInterval(() => window.__h.pull(), 50);
    window.__simT0 = T.state().t;
  });
  const prep = await E(() => window.__h.prepCh1());
  console.log('prep:', prep);
  const info = await E(() => {
    const T = window.__TC3D, M = T.api('missions');
    window.__h.car('pickup_old');
    M.start('m06', { force: true, from: 0 });
    return { a: M.active(), ac: (() => { try { return T.state().audio; } catch { return null; } })() };
  });
  console.log('start:', JSON.stringify(info).slice(0, 600));
  // לקצה הצפוני של הטיילת (המטרה של s1)
  await sleep(1500);
  const tg = await E(() => window.__TC3D.api('missions').active().target);
  await E((t) => window.__h.facing(t.x, t.z, 6, 0), tg);
  const t0 = Date.now();
  let simStart = await E(() => window.__TC3D.state().t);
  while (Date.now() - t0 < 120000) {
    await sleep(1000);
    const done = await E(() => window.__h.evlog.some((e) => e.type === 'npc:converse-end'));
    if (done) break;
  }
  const res = await E(() => ({ ev: window.__h.evlog.filter((e) => /^(npc:line|npc:converse|audio:voice)/.test(e.type)), subs: window.__subs, simT: window.__TC3D.state().t, audio: window.__TC3D.state().audio, fps: window.__TC3D.fps() }));
  const simDt = res.simT - simStart;
  console.log(`זמן קיר ${((Date.now() - t0) / 1000).toFixed(1)} שנ', זמן משחק ${simDt.toFixed(1)} שנ', fps ${res.fps}`);
  console.log('audio:', JSON.stringify(res.audio).slice(0, 500));
  const starts = new Map();
  for (const e of res.ev) {
    if (e.type === 'audio:voice-start') starts.set(e.p.id, e);
    let extra = '';
    if (e.type === 'audio:voice-end') { const s = starts.get(e.p.id); if (s) extra = ` · נשמע ${((e.wall - s.wall) / 1000).toFixed(2)} שנ' מתוך ${s.p.duration} (${s.p.recorded ? 'מוקלט' : 'קול משחק'}) ${s.p.lineId}`; }
    console.log(`${e.wall} t${e.tick} ${e.type} ${e.p.lineId || ''} ${e.p.char || e.p.who || ''} ${e.p.duration != null ? 'dur=' + e.p.duration : ''} ${e.p.recorded != null ? 'rec=' + e.p.recorded : ''}${extra}`);
  }
  console.log('\nכתוביות:');
  let last = '';
  for (const s of res.subs) { const k = s.on + s.text; if (k === last) continue; last = k; console.log(s.wall, s.on ? 'ON ' + s.text : 'OFF'); }
  g.report.push({ res });
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
console.log('לוג:', g.log.slice(0, 10));
g.save('voice_sync.json');
await g.close();
process.exit(0);
