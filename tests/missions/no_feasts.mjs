// אין חגים במשחק (החלטת הבעלים, 31.12): לא בקוד, לא בנתונים ולא על המסך; ושמירה ישנה, גם מאמצע משימת חג, נפתחת נקייה.
//   node tests/missions/no_feasts.mjs --dist=<בנייה>      no_feasts_save.json — שמירה אמיתית מהבנייה שהיו בה חגים, באמצע משימת פורים
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { open } from './probe_lib.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), A = process.argv.find((a) => a.startsWith('--dist=')), DIST = path.resolve(A ? A.slice(7) : process.env.TC3D_DIST || path.join(ROOT, 'dist'));
let bad = 0, n = 0; const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${x ? ' — ' + x : ''}`); };
const RX = /ss_feast_(?!'|\*|\.\.\.)|@feast|@shmita|withFeasts|jumpToFeast|feast:changed|shared\/calendar|quietDate|hebcal|dateLabel|\.feasts\b/, hits = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|json|css|html)$/.test(e.name) && RX.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(ROOT, p)); } };
walk(path.join(ROOT, 'src')); walk(path.join(ROOT, 'data')); ok('אין קריאה לחגים בקוד ובנתונים', !hits.length, hits.join(' '));
const built = fs.readdirSync(path.join(DIST, 'assets')).filter((f) => /^(feasts|luach|calendar)-/.test(f)); ok('ואין קובץ כזה בבנייה', !built.length, built.join(' '));
const h = await open(DIST, '&persist&quality=low&tod=11'), raw = fs.readFileSync(path.join(HERE, 'no_feasts_save.json'), 'utf8');
const DATE = /ב(ניסן|אייר|סיוון|תמוז|אב|אלול|תשרי|חשוון|כסלו|טבת|שבט|אדר)(?![א-ת])|פורים|פסח|חנוכה|סוכות/;
const r = await h.ev((raw) => { const T = window.__TC3D, M = T.api('missions'); localStorage['tc3d.save.old'] = raw; const o = { r: T.load('old') }; T.step(240); T.api('ui').openPhone && T.api('ui').openPhone(); T.step(30); o.text = document.body.textContent; o.active = M.active(); T.api('ui').closePhone(); T.step(300); o.st = Object.entries(T.statuses()).filter(([, v]) => v === 'fallback' || v === 'failed'); T.save('new'); const s = JSON.parse(localStorage['tc3d.save.new']); o.left = (JSON.stringify(s.systems.missions).match(/ss_feast_\w+/g) || []); o.done = s.systems.missions.done; o.next = M.storyNext() && M.storyNext().id; return o; }, raw);
ok('השמירה נפתחת, ואף מערכת לא נפלה', r.r && !r.st.length, JSON.stringify(r.st)); ok('משימת החג לא חוזרת, ולא נשאר ממנה כלום', !r.active && !r.left.length, r.left.join(' '));
ok('ההתקדמות בסיפור נשמרה', r.done.includes('m01') && r.done.includes('m02') && r.next === 'm03', `${r.done} ← ${r.next}`);
const m = DATE.exec(r.text); ok('אין תאריך עברי ואין חג על המסך ובטלפון', !m, m ? r.text.slice(Math.max(0, m.index - 30), m.index + 30) : '');
// 40 ימים: בכל יום חול נוסעים כרגיל, ורק בשבת השעון מדלג
const d = await h.ev(() => { const T = window.__TC3D, C = T.api('core'), off = []; for (let k = 1; k <= 40; k++) { C.setTime(12, k); const s = T.state().day, sat = k % 7 === 0; if (sat ? s !== k + 1 : s !== k) off.push([k, s]); } return off; });
ok('השעון מדלג רק על שבת', !d.length, JSON.stringify(d)); ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
await h.close(); console.log(`${n - bad}/${n}`); process.exit(bad ? 1 : 0);
