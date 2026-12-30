#!/usr/bin/env node
// מצב צילום (ui/photo.js) בלולאה אמיתית ובמקשים אמיתיים: העולם קופא, המצלמה זזה, שעה ומסגרת, הקובץ שיורד נקי מממשק, והכול חוזר.
//   node tests/goals/photo.mjs [--shots=<תיקייה>] · TC3D_DIST
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { launch, open } from '../ui/lib/menus_kit.mjs';
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch(), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tcphoto-'));
try {
  const G = await open(L, { q: '&goals&run' }), K = G.page.keyboard, st = () => G.ev(() => window.__TC3D.api('ui').photo().state()), hold = async (k, ms) => { await K.down(k); await G.wait(ms); await K.up(k); }, shot = async (n) => { if (SHOTS) await G.page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 78 }); };
  await G.ev(() => { const T = window.__TC3D, P = T.api('player'); if (P.mode() === 'drive') P.exit(); T.api('traffic').setDensity(1); }); await G.wait(5000);
  // מה זז בעולם: הולכי רגל, רכבים וחיות
  const world = () => G.ev(() => { const T = window.__TC3D, out = []; for (const v of T.api('vehicles').list()) out.push(v.x, v.z); const p = T.api('player').position(); out.push(p.x, p.z, T.state().t); return out.map((q) => Math.round(q * 1000)).join(); });
  await K.press('KeyO'); await G.wait(1200); let s = await st(); ok('O פותח', s.on && (await G.ev(() => window.__TC3D.engine.still && window.__TC3D.engine.paused))); const w0 = await world(), c0 = s; await G.wait(1500); ok('הזמן עומד', w0 === (await world()));
  ok('הממשק הרגיל מוסתר', await G.ev(() => { const v = (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).opacity !== '0' && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; }; return !v('.tcui > .hud') && !v('.kline') && v('.pm-panel'); }));
  await hold('KeyW', 1400); await hold('Space', 1200); s = await st(); ok('המצלמה זזה וגבוהה יותר', Math.hypot(s.x - c0.x, s.z - c0.z) > 1 && s.y > c0.y + 0.6, `${Math.hypot(s.x - c0.x, s.z - c0.z).toFixed(1)} מ', +${(s.y - c0.y).toFixed(1)}`);
  await G.page.mouse.move(600, 250); await G.page.mouse.down(); await G.page.mouse.move(760, 280, { steps: 5 }); await G.page.mouse.up(); await G.page.mouse.wheel(0, -300); await G.wait(300); const s2 = await st(); ok('עכבר: מבט וזום', Math.abs(s2.yaw - s.yaw) > 0.2 && s2.fov < s.fov);
  await hold('KeyC', 5000); s = await st(); ok('לא יורדים מתחת לקרקע', s.y > (await G.ev((q) => window.__TC3D.api('world').heightAt(q.x, q.z), s)) + 0.1, s.y.toFixed(2)); await hold('Space', 1300);
  const tod0 = await G.ev(() => window.__TC3D.engine.save && window.__TC3D.state().tod); for (let i = 0; i < 26; i++) await K.press('ArrowRight'); await G.wait(1800); s = await st(); ok('בוחרים שעה', Math.abs(s.tod - 18.5) < 0.3, s.tod); await shot('photo_ui');
  const files = []; for (const f of ['card', 'print', 'none']) {
    for (let i = 0; i < 7 && (await st()).frame !== f; i++) await K.press('ArrowDown'); await G.wait(300);
    const [d] = await Promise.all([G.page.waitForEvent('download', { timeout: 30000 }), K.press('KeyF')]), file = path.join(TMP, f + '.png'); await d.saveAs(file); files.push(file); await G.wait(900);
    const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20); ok(`מסגרת "${f}": ירד קובץ PNG`, b.toString('latin1', 1, 4) === 'PNG' && w >= 900 && h >= 600 && /^turbo-city-day\d+-\d{4}\.png$/.test(d.suggestedFilename()), `${d.suggestedFilename()} ${w}×${h}`);
    if (SHOTS) fs.copyFileSync(file, `${SHOTS}/out_${f}.png`);
  }
  // נקי: אותו צילום עם הלוח ובלי הלוח (H) — אותה תמונה
  const diff = await G.ev(async () => { const P = window.__TC3D.api('ui').photo(), px = async () => { const c = await P.make(), q = document.createElement('canvas'); q.width = 160; q.height = 90; const g = q.getContext('2d'); g.drawImage(c, 0, 0, 160, 90); return g.getImageData(0, 0, 160, 90).data; }; P.set({ frameId: 'none' }); const a = await px(); P.key('KeyH'); await new Promise((r) => setTimeout(r, 400)); const b = await px(); P.key('KeyH'); let m = 0; for (let i = 0; i < a.length; i++) m += Math.abs(a[i] - b[i]); return m / a.length; }); ok('הממשק לא נכנס לתמונה', diff < 2.5, diff.toFixed(2));
  await K.press('KeyE'); await G.wait(900); ok('E חוזר: המשחק ממשיך, והשעה חזרה', await G.ev((t) => { const T = window.__TC3D; return !T.engine.paused && !T.engine.still && Math.abs(T.state().tod - t) < 0.4 && !document.querySelector('.pm') && T.api('core').mode() === 'play'; }, 12.1), `${tod0} → ${await G.ev(() => window.__TC3D.state().tod)}`);
  const w1 = await world(); await G.wait(1500); ok('העולם זז שוב', w1 !== (await world())); ok('ההישג המפתיע נספר', (await G.ev(() => window.__TC3D.api('goals').stat('shots'))) === 3);
  // ממסך ההפסקה, ושמירה באמצע לא שומרת את השעה של הצילום
  await K.press('Escape'); await G.wait(700); await G.page.locator('.pz-list .btn', { hasText: 'מצב צילום' }).click(); await G.wait(800); ok('נפתח גם ממסך ההפסקה', (await st()).on); const sv = await G.ev(() => { const T = window.__TC3D; T.api('ui').photo().set({ tod: 2 }); T.save('ph'); const seen = T.state().tod; return { seen }; }); await K.press('Escape'); await G.wait(500); await G.ev(() => window.__TC3D.load('ph')); ok('השעה של הצילום לא נשמרת במשחק', sv.seen === 2 && (await G.ev(() => window.__TC3D.state().tod)) > 11);
  ok('אין שגיאות', !G.errors.length && !(await G.ev(() => Object.keys(window.__TC3D.errors()).length)), G.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
fs.rmSync(TMP, { recursive: true, force: true }); await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
