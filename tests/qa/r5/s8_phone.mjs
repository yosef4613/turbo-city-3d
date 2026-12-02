// תלונה 1: הטלפון — סגירה כשהוא בהגדרות ופתיחה מחדש (משחק רגיל, מקלדת בלבד)
import { open, newGame } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, key } = g;
await newGame(g);
await sleep(25000); // שיחת הפתיחה של זאב
const ph = () => page.evaluate(() => { const r = document.querySelector('.phone-wrap'); const f = r && r.querySelector('.focus'); const t = r && r.querySelector('.phone'); return { on: !!(r && r.classList.contains('on')), focus: f ? f.innerText.replace(/\s+/g, ' ').slice(0, 30) : null, text: t ? t.innerText.replace(/\s+/g, ' ').slice(0, 120) : '' }; });
const spd = () => page.evaluate(() => { const m = document.getElementById('hud').innerText.match(/(\d+)\s*קמ"ש/); return m ? +m[1] : -1; });
const out = [];
for (const [closer, round] of [['KeyP', 1], ['Escape', 2], ['Tab', 3], ['KeyP', 4]]) {
  await key('KeyP'); await sleep(1200);
  let s = await ph(); out.push(`[${round}] פתיחה: on=${s.on} focus=${s.focus} · ${s.text.slice(0, 60)}`);
  // ניווט להגדרות בחצים
  let found = false;
  for (let i = 0; i < 14 && !found; i++) { s = await ph(); if (s.focus && s.focus.includes('הגדרות')) { found = true; break; } await key(i < 7 ? 'ArrowDown' : 'ArrowLeft'); await sleep(300); }
  if (!found) { await page.locator('.phone-wrap [data-nav]').filter({ hasText: 'הגדרות' }).first().click({ timeout: 5000 }).catch(() => out.push('אין כפתור הגדרות')); out.push(`[${round}] הגעה להגדרות בחצים נכשלה — לחיצת עכבר`); } else await key('Enter');
  await sleep(1200); s = await ph(); out.push(`[${round}] בהגדרות: ${s.text.slice(0, 70)} · focus=${s.focus}`);
  await key('ArrowDown'); await key('ArrowDown'); await sleep(300);
  if (round === 2) await shot('s8_settings');
  await key(closer); await sleep(1200); s = await ph(); out.push(`[${round}] אחרי ${closer}: on=${s.on}`);
  if (round === 2) await shot('s8_after_esc');
  // תפריט ההפסקה נפתח? סוגרים אותו
  const menu = await page.evaluate(() => { const m = document.querySelector('.menu'); return m && m.className; });
  if (/\bon\b/.test(menu || '')) { out.push(`[${round}] נפתח תפריט: ${menu}`); await key('Escape'); await sleep(800); }
  await page.keyboard.down('KeyW'); await sleep(1500); out.push(`[${round}] W אחרי הסגירה: ${await spd()} קמ"ש`); await page.keyboard.up('KeyW');
  await key('KeyP'); await sleep(1200); s = await ph(); out.push(`[${round}] פתיחה מחדש: on=${s.on} focus=${s.focus} · ${s.text.slice(0, 70)}`);
  await key('ArrowDown'); await sleep(300); const s2 = await ph(); out.push(`[${round}] חץ אחרי פתיחה מחדש: focus=${s2.focus}`);
  if (round === 1) await shot('s8_reopen');
  await key('Enter'); await sleep(1000); const s3 = await ph(); out.push(`[${round}] Enter: ${s3.text.slice(0, 50)}`);
  await key('KeyP'); await sleep(1000);
  const s4 = await ph(); if (s4.on) { out.push(`[${round}] ✗ הטלפון לא נסגר ב-P`); await key('Escape'); await sleep(800); }
}
console.log(out.join('\n'));
console.log(g.log.join('\n'));
await g.close();
