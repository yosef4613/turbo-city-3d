#!/usr/bin/env node
// הלוח של המשחק (shared/shabbat.js): ראשון עד חמישי ואז שוב ראשון. השעון רץ ברצף, ואין יום או שעה שסוגרים משהו.   node tests/core/calendar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClock } from '../../src/core/clock.js';
import { dayLabel, weekday, isShabbat } from '../../src/shared/shabbat.js';
import { SHULS, openNow, prayers } from '../../src/shared/shuls.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const L = Array.from({ length: 11 }, (_, i) => dayLabel(i + 1));
ok('אחרי חמישי בא ראשון', L.slice(0, 6).join() === 'יום ראשון,יום שני,יום שלישי,יום רביעי,יום חמישי,יום ראשון' && L[10] === 'יום ראשון' && weekday(10) === 4, L.join(' · '));
{ const c = createClock({ emit() {} }, { tod: 0, day: 1, scale: 1 }); let prev = 0, jump = 0, off = 0; // שלושים ימים בצעדים של שנייה
  for (let i = 0; i <= 30 * 1440; i++) { c.advance(1); const t = (c.day - 1) * 24 + c.tod; if (Math.abs(t - prev - 1 / 60) > 1e-6) jump++; prev = t; if (isShabbat(c.day, c.tod)) off++; }
  ok('השעון רץ 30 ימים בלי עצירה ובלי דילוג', !jump && !off && c.day === 31, `יום ${c.day}, ${jump} דילוגים`); }
{ const c = createClock({ emit() {} }, {}), w = []; for (let d = 1; d <= 14; d++) for (let h = 0; h < 24; h++) { c.set(h, d); if (c.day !== d || c.tod !== h) w.push([d, h]); } ok('השעה שמבקשים היא השעה שמקבלים, בכל יום', !w.length, JSON.stringify(w.slice(0, 3))); }
ok('בתי הכנסת: אותו לוח בכל יום', SHULS.every((s) => { for (let d = 1; d <= 14; d++) if (JSON.stringify(prayers(s.key, d)) !== JSON.stringify(prayers(s.key, 1)) || openNow(s.key, d, 12) !== true || openNow(s.key, d, 18.5) !== true) return false; return true; }));
{ const hit = []; const walk = (p) => { for (const f of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, f.name); if (f.isDirectory()) walk(q); else if (/\.js$/.test(f.name) && /(day \|\| 1\)|\.day) - 1\) % 7/.test(fs.readFileSync(q, 'utf8'))) hit.push(path.relative(ROOT, q)); } }; walk(path.join(ROOT, 'src'));
  ok('אין קוד שמחשב לבד שבוע של שבעה ימים (מלבד העונות)', hit.every((f) => /season\.js$/.test(f)), hit.join(' ')); }
process.exit(bad ? 1 : 0);
