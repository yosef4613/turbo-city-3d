// בודק הבימוי מולבש על בדיקה שמשחקת בעצמה (ch7_play, ch8_play), בלי לגעת בה: אחרי כל page.evaluate בודקים אם מתחילה שורת דיבור
// או סצנה, ומצלמים. הסיכום מודפס בסוף.
//   TC3D_DIST=<בנייה> TC3D_SHOTS=<תיקייה> node --import ./tests/missions/staged_hook.mjs tests/missions/ch7_play.mjs --no-build --only=m31
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { lookPage } from './staged_look.mjs';
import { STUCK } from './slow_player.mjs';
// שורות "בטלפון / בקשר / ברדיו" — אין את מי לראות
const REMOTE = []; { const dir = new URL('../../data/story/', import.meta.url), walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.id && o.text && /בטלפון|בקשר|בשידור|מרחוק|ברדיו|ברמקול|במכשיר/.test(o.note || '')) REMOTE.push(o.id); Object.values(o).forEach(walk); } }; for (const f of fs.readdirSync(dir)) if (/^missions_.*\.json$/.test(f)) walk(JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))); }
const SHOTS = path.resolve(process.env.TC3D_SHOTS || '/tmp/tc3d_shots/hook'), SIZE = { width: 960, height: 540 }, log = [], stuck = []; fs.mkdirSync(SHOTS, { recursive: true });
const observe = async () => { // בתוך הדף
  const T = window.__TC3D; if (!T || document.body.dataset.state !== 'ready' || !window.__stage) return null;
  const M = T.api('missions'), P = T.api('player'), U = T.api('ui'), R = (window.__obsR ||= { id: null, t: 0, k: 0, was: false, last: '' }), a = M.active(), l = M.speaking && M.speaking(), tick = T.state().tick, out = {}; if (a) R.last = a.stepId;
  const on = document.querySelector('.tcui').dataset.hud === 'cine';
  if (on && !R.was) { const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await raf(); await new Promise((r) => setTimeout(r, 350)); await raf(); const j = window.__stage.junk(); if (j.length) out.junk = { step: R.last, line: l && l.id, bad: j }; }
  R.was = on;
  // שחקן שמתעכב: השליטה אצלו והקולנוע עוד פתוח — נותנים לשומר (player/rescue.js) את 4 השניות שלו
  const idle = () => U.sceneOn && U.sceneOn() && P.controlEnabled() && P.cameraMode() !== 'cut' && !(P.puppetOn && P.puppetOn()) && !(M.speaking && M.speaking()) && !(M.inScene && M.inScene()); for (let i = 0; i < 46 && idle(); i++) T.stepOnly(6);
  if (!l || !a) { R.id = null; return out; }
  if (R.id !== l.id) { R.id = l.id; R.t = tick; R.k = 0; }
  const age = tick - R.t; if (age < 50 + R.k * 150 || R.k > 3) return out;
  T.step(1); out.line = { ...window.__stage.look(l), at: +(age / 60).toFixed(1), n: R.k++ }; return out;
};
const launch = chromium.launch.bind(chromium);
chromium.launch = async (o) => { const b = await launch(o), np = b.newPage.bind(b);
  b.newPage = async (q) => { const page = await np({ ...q, viewport: SIZE, deviceScaleFactor: 1 }), ev = page.evaluate.bind(page); let ready = false, busy = false;
    page.setViewportSize = async () => {}; page.on('console', (m) => { if (STUCK.test(m.text())) { stuck.push(m.text().split(': ').pop()); } });
    page.evaluate = async (f, x) => { const r = await ev(f, x); if (busy) return r; busy = true;
      try { if (!ready) { ready = await ev(() => document.body.dataset.state === 'ready' && !!window.__TC3D); if (ready) { await ev(lookPage); await ev((r) => { window.__remote = r; }, REMOTE); } }
        const q = ready ? await ev(observe) : null; if (q && q.junk) { log.push({ id: q.junk.line || '-', step: q.junk.step, char: '', bad: q.junk.bad.map((x) => 'בתחילת הסצנה: ' + x) }); await page.screenshot({ path: path.join(SHOTS, `clean_${q.junk.step}_${log.length}.png`) }).catch(() => {}); }
        if (q && q.line) { if (!q.line.cine) q.line.bad = q.line.bad.filter((b) => !/מחוץ לתמונה|רחוק|קיר בין/.test(b)); /* משחקון או נסיעה: המצלמה על הפעולה, לא על הדובר */ log.push(q.line); await page.screenshot({ path: path.join(SHOTS, `${q.line.step}_${q.line.id}_${q.line.n}_${q.line.char}.png`) }).catch(() => {}); }
      } catch (e) { if (!/closed|destroyed|navigat/i.test(e.message)) console.log('  [בימוי] ' + e.message.split('\n')[0]); } finally { busy = false; } return r; };
    return page; };
  return b; };
process.on('exit', () => { let bad = 0; console.log('— בימוי:'); for (const o of log) { if (o.bad.length) bad++; console.log(`${o.bad.length ? '✗' : '✓'} ${o.step} ${o.id} ${o.char}${o.at ? ` (${o.at} שנ')` : ''} — ${o.bad.join(' · ') || (o.voice ? 'קול בלבד' : 'תקין')}${o.dist ? ' · ' + o.dist + " מ'" : ''}${o.at && !o.cine ? ' · בלי מצב סצנה' : ''}`); if (o.bad.length && o.cam) console.log('    ' + JSON.stringify({ cam: o.cam, fov: o.fov, sub: o.sub, near: o.near }).slice(0, 700)); }
  for (const s of new Set(stuck)) { bad++; console.log(`✗ הקולנוע נשאר פתוח: ${s}`); } console.log(`בימוי: ${log.length - bad}/${log.length} · צילומים: ${SHOTS}`); });
