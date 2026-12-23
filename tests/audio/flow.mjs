#!/usr/bin/env node
// ציר הזמן של השמע (סבב 4, מכונה 43): ~20 דקות משחק עם הקשר שמע אמיתי, בזמן אמיתי — מי קטע את מי.
// שימוש: node tests/audio/flow.mjs [--no-build] [--dist DIR] [--out FILE.json] [--part turbo|live|yt|missions] [--strict]
//   ארבעה חלקים של ~5 דק׳, שני דפדפנים במקביל (~10 דק׳); ‏--strict — קוד יציאה 1 אם יש משפט שנחתך או שקט לא מוסבר מעל שנייה.
// המדידה מבחוץ, אותו קוד לפני ואחרי: מלבישים מעקב על AudioBufferSourceNode (רק הקלטות — מה שיצא מ-decodeAudioData), ולכל עצירה
//   בודקים את ההקלטה עצמה בנקודת העצירה: 'mid' — באמצע מילה, 'word' — בין מילים, 'sentence' — בהפסקה של 160 מ"ש ומעלה.
//   הסיבה — לפי שרשרת הקריאות (בנייה בלי כיווץ) והפעולה האחרונה של "השחקן".
// השקט: ברכב, במצב משחק, התחנה דולקת — ואין דיבור, אין מוזיקה (מעל ‎-58 dB), אין שידור חי ואין שיר יוטיוב.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(arg('--dist', path.join(os.tmpdir(), 'tc3d_flow_dist')));
const OUT = arg('--out', path.join(process.env.TC3D_SHOTS || os.tmpdir(), 'audio_flow.json'));
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--minify', 'false', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
/* בלי ‎--part‎: כל החלקים, שניים במקביל, וסיכום משותף */
if (!argv.includes('--part')) {
  const names = ['turbo', 'live', 'yt', 'missions'], files = {};
  const one = (n) => new Promise((res) => {
    files[n] = OUT.replace(/\.json$/, '') + '_' + n + '.json';
    spawn(process.execPath, [fileURLToPath(import.meta.url), '--no-build', '--dist', DIST, '--part', n, '--out', files[n]], { stdio: ['ignore', 'inherit', 'inherit'] }).on('exit', res);
  });
  const q = names.slice(), work = async () => { while (q.length) await one(q.shift()); };
  await Promise.all([work(), work()]);
  const tot = {}, add = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === 'number') a[k] = Math.round(((a[k] || 0) + v) * 10) / 10; else a[k] = add(a[k] || {}, v); return a; };
  for (const n of names) if (fs.existsSync(files[n])) add(tot, JSON.parse(fs.readFileSync(files[n], 'utf8')).summary);
  fs.writeFileSync(OUT, JSON.stringify(tot, null, 1));
  console.log('\nסך הכול: ' + JSON.stringify(tot, null, 1));
  process.exit(argv.includes('--strict') && (tot.midSentence || tot.silences || tot.errors) ? 1 : 0);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 256, height: 144 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(240000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.addInitScript(() => {
  let a = 20431; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const F = (window.__flow = { t0: performance.now(), rows: [], act: { k: 'start', t: 0 }, live: new Set(), now: () => Math.round(performance.now() - F.t0) / 1000 });
  F.row = (k, x) => { const r = { t: F.now(), k, ...x }; F.rows.push(r); return r; };
  const dec = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (...q) { const p = dec.apply(this, q); return p.then ? p.then((b) => { try { b.__rec = true; } catch (e) { /* */ } return b; }) : p; };
  /* איפה נעצרנו בהקלטה: השקט סביב הנקודה */
  F.where = (b, at) => {
    const d = b.getChannelData(0), sr = b.sampleRate, W = Math.round(sr * 0.01), n = Math.floor(d.length / W);
    if (!b.__env) { const e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < W; j += 2) { const x = d[i * W + j]; s += x * x; } e[i] = Math.sqrt(s / (W / 2)); } b.__env = e; const q = Array.from(e).sort((x, y) => x - y); b.__loud = q[Math.floor(n * 0.8)] || 0; }
    const e = b.__env, th = Math.max(0.004, b.__loud * 0.14), i0 = Math.max(0, Math.min(n - 1, Math.round(at / 0.01)));
    let rest = 0; for (let i = i0; i < n; i++) if (e[i] > th * 1.5) rest++;
    let best = 0;
    for (let i = i0 - 6; i <= i0 + 6; i++) { if (i < 0 || i >= n || e[i] > th) continue; let l = i, r = i; while (l > 0 && e[l - 1] <= th) l--; while (r < n - 1 && e[r + 1] <= th) r++; best = Math.max(best, r - l + 1); }
    return { gap: best * 10, rest: rest / 100, cls: rest < 15 ? 'end' : best >= 16 ? 'sentence' : best >= 4 ? 'word' : 'mid' };
  };
  const P = AudioBufferSourceNode.prototype, st = P.start, sp = AudioScheduledSourceNode.prototype.stop;
  /* כמה הקלטות דיבור נשמעות באמת עכשיו */
  F.speech = () => { let n = 0; for (const f of [...F.live]) { const t = f.ctx.currentTime; if (t > f.end) F.live.delete(f); else if (t >= f.at) n++; } return n; };
  P.start = function (when, off, ...r) {
    const b = this.buffer;
    if (b && b.__rec && !(this.context instanceof OfflineAudioContext)) { this.__f = { b, at: Math.max(when || 0, this.context.currentTime), off: off || 0, row: F.row('voice', { off: Math.round((off || 0) * 100) / 100, dur: Math.round(b.duration * 100) / 100 }) }; if (b.__who) [this.__f.row.line, this.__f.row.ch] = b.__who; Object.defineProperty(this.__f.row, 'buf', { value: () => b, enumerable: false }); this.__f.ctx = this.context; this.__f.end = this.__f.at + b.duration - (off || 0); F.live.add(this.__f); }
    return off == null ? st.call(this, when || 0) : st.call(this, when || 0, off, ...r);
  };
  const stop2 = function (when) {
    const f = this.__f;
    if (f && !f.done) {
      const w = Math.max(when || 0, this.context.currentTime); f.end = Math.min(f.end, w - 0.1);
      const at = f.off + Math.max(0, w - f.at) - 0.15;   // ‎0.15 — הדעיכה (לפני ואחרי — אותה מוסכמה: stop(T + 0.15))
      if (at < f.b.duration - 0.05) {
        const q = F.where(f.b, Math.max(0, at));
        const stack = String(new Error().stack || '').split('\n').slice(2, 11).map((s) => (/at (?:Object\.|async )?([\w$.<>]+)/.exec(s) || [])[1] || '').filter((s) => s && s !== 'http').join('<');
        if (q.cls !== 'end') { f.done = true; F.row('cut', { at: Math.round(at * 100) / 100, dur: Math.round(f.b.duration * 100) / 100, cls: q.cls, gap: q.gap, rest: Math.round(q.rest * 10) / 10, played: Math.round((at - f.off) * 10) / 10, who: f.row.line || '', ch: f.row.ch || '', stack, act: F.act.k, actAgo: Math.round((F.now() - F.act.t) * 10) / 10 }); }
      }
    }
    return sp.call(this, when || 0);
  };
  P.stop = stop2;
});

await page.goto(server.url + '?test=flow&kt&seed=3');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error');
await page.mouse.click(128, 72);
await page.waitForFunction(() => window.__TC3D.api('audio').ctxState() === 'running');
await page.evaluate(() => {
  const T = window.__TC3D, F = window.__flow;
  F.t0 = performance.now(); F.rows.length = 0;
  let last = (T.events(1)[0] || { seq: 0 }).seq;
  const KEEP = /^(audio:voice-|radio:flash|radio:station|radio:source|radio:nowplaying|player:(enter|exit)-vehicle|core:mode|ui:phone|ui:map|mission:(started|completed|failed)|npc:converse)/;
  const D = { sil: null, sum: { car: 0, silent: 0, over: 0, low: 0, samples: 0 }, prev: performance.now(), dlg: new Set(), rad: new Set(), ov: false, mus: null, music: '' };
  F.D = D;
  F.pull = () => {
    for (const e of T.events(300)) {
      if (e.seq <= last) continue; last = e.seq;
      if (!KEEP.test(e.type)) continue;
      const p = e.payload || {};
      if (e.type === 'audio:voice-start') {
        (p.channel === 'radio' ? D.rad : D.dlg).add(p.id);
        for (let i = F.rows.length - 1, n = 0; i >= 0 && n < 12; i--, n++) { const r = F.rows[i]; if (r.k === 'voice' && !r.line && r.t > F.now() - 1.5) { r.line = p.lineId || p.who; r.ch = p.channel; r.id = p.id; if (r.buf()) r.buf().__who = [r.line, r.ch]; break; } }
        F.row('start', { id: p.id, line: p.lineId, who: p.who, ch: p.channel, dur: p.duration, rec: p.recorded });
      } else if (e.type === 'audio:voice-end') { if (D.dlg.delete(p.id)) D.dlgEnd = F.now(); D.rad.delete(p.id); F.row('end', { id: p.id, cut: p.cut || null }); }
      else F.row(e.type, { x: p.on != null ? String(p.on) + ' ' + (p.kind || '') : p.id || p.title || p.mode || p.name || (p.open != null ? String(p.open) : '') });
    }
  };
  F.sample = () => {
    F.pull();
    const s = T.state(), A = s.audio || {}, lv = A.level || {}, now = performance.now(), dt = Math.min(1, (now - D.prev) / 1000); D.prev = now; D.sum.samples++;
    const inCar = T.api('player').mode() === 'drive', mode = T.api('core').mode();
    const str = A.stream || {}, ch = A.choir || null;
    const vNow = lv.voice > -52, rNow = lv.radio > -58;
    const sNow = str.phase === 'play' && str.vol > 0.004, yNow = !!(ch && ch.on && ch.playing);
    // עוצמת המוזיקה ביחס למלאה (שידור חי, יוטיוב): פחות מ-0.12 — "נעלמה"
    const rel = sNow || str.phase === 'play' ? (str.duck == null ? 1 : str.duck) * (str.fade == null ? 1 : str.fade) : yNow ? (ch.gain != null ? ch.gain : ch.duck ? 0.05 : 1) : null;
    const src = (A.source || {}).kind || '';
    if (inCar && mode === 'play') {
      D.sum.car += dt;
      if (rel != null && rel < 0.12) { D.sum.low += dt; if (!D.mus) D.mus = F.row('music-gone', { src, rel, act: F.act.k, voice: D.dlg.size ? 'dlg' : D.rad.size ? 'radio' : '' }); D.mus.sec = Math.round((F.now() - D.mus.t) * 10) / 10; } else D.mus = null;
      const silent = !vNow && !rNow && !sNow && !yNow && A.station !== 'off';
      if (silent) { D.sum.silent += dt; if (!D.sil) D.sil = { t: F.now(), src, st: A.station, act: F.act.k, actAgo: Math.round((F.now() - F.act.t) * 10) / 10, kt: A.kt ? A.kt.phase + (A.kt.held ? '/held' : '') + (A.kt.seq && A.kt.seq.loading ? '/load' : '') : '', ys: ch ? ch.phase : '', str: str.phase, dlg: T.api('audio').speaking() || F.now() - (D.dlgEnd ?? -99) < 1 }; }
      else if (D.sil) { const d = F.now() - D.sil.t; if (d > 0.5) F.rows.push({ ...D.sil, k: 'silence', sec: Math.round(d * 10) / 10 }); D.sil = null; }
    } else { D.sil = null; D.mus = null; }
    const ov = F.speech() >= 2;
    if (ov) { D.sum.over += dt; if (!D.ov) F.row('overlap', { dlg: D.dlg.size, rad: D.rad.size }); } D.ov = ov;
  };
  F.do = (k) => { F.act = { k, t: F.now() }; F.row('act', { x: k }); };
});
const log = (m) => console.log(`[${new Date().toISOString().slice(14, 19)}] ${m}`);
/* שניות אמיתיות של משחק */
async function run(sec, until) {
  const end = Date.now() + sec * 1000;
  while (Date.now() < end) {
    const t = Date.now();
    const r = await page.evaluate((u) => { window.__TC3D.step(6); window.__flow.sample(); return u ? !!(0, eval)(u) : false; }, until || null);
    if (r) return true;
    await sleep(Math.max(8, 100 - (Date.now() - t)));
  }
  return false;
}
const act = (k, f, a) => page.evaluate(([k, src, a]) => { window.__flow.do(k); return (0, eval)('(' + src + ')')(a); }, [k, f.toString(), a]);
const speaking = 'window.__TC3D.api("audio").speaking()', quiet = '!' + speaking;
const enter = () => act('כניסה לרכב', () => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (P.vehicle()) return; const p = P.position(); let v = V.nearest(p.x, p.z, 30); v = v && (v.id || v); if (!v) v = V.spawn('sedan', { x: p.x + 3, z: p.z, heading: 0 }); P.enter(v); T.step(20); });
const exit = () => act('יציאה מהרכב', () => { const P = window.__TC3D.api('player'); if (P.vehicle()) P.exit(); });
const station = (id) => act('מעבר תחנה', (id) => window.__TC3D.api('audio').setStation(id), id);
/* שיחת טלפון של כמה שורות — כמו comms: שורה אחרי שורה, 0.35 שנ׳ ביניהן */
async function call(keys) {
  await act('שיחה', () => 0);
  for (const k of keys) {
    const id = await page.evaluate((k) => window.__TC3D.api('audio').say(k, null, { kind: 'call' }), k);
    await run(30, `(${quiet})`);
    await run(0.35);
    void id;
  }
}
const emit = (k, t, p) => act(k, ([t, p]) => { window.__TC3D.emit(t, p); }, [t, p]);
const map = async (sec) => { await act('מפה', () => window.__TC3D.api('ui').openMap()); await run(sec); await act('סגירת מפה', () => window.__TC3D.api('ui').closeMap()); };
const menu = async (sec) => { await act('תפריט', () => window.__TC3D.api('core').pause()); await run(sec); await act('סגירת תפריט', () => window.__TC3D.api('core').resume()); };
const phone = async (sec) => { await act('טלפון', () => window.__TC3D.api('ui').openPhone()); await run(sec); await act('סגירת טלפון', () => window.__TC3D.api('ui').closePhone()); };
/* משימה בזמן אמיתי; fast — "שחקן מהיר": מקדם שלב תוך כדי דיבור; failAt — נכשלת באמצע הדיבור ומתחילה שוב */
async function mission(id, { maxSec = 150, fast = false, failAt = 0 } = {}) {
  await act('התחלת משימה', (id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__d = { idx: -1, q: 0, sp: 0 }; return M.start(id, { force: true }); }, id);
  const end = Date.now() + maxSec * 1000; let failed = false;
  while (Date.now() < end) {
    const t = Date.now();
    const r = await page.evaluate(([id, fast]) => {
      const T = window.__TC3D, F = window.__flow, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), A = T.api('audio'), N = T.api('npc'), d = window.__d;
      T.step(6); F.sample();
      const a = M.active(); if (!a || a.id !== id) return 'done';
      if (a.index !== d.idx) { d.idx = a.index; d.q = 0; }
      if (a.need && F.now() - (d.nt || -99) < 8) return '';
      if (a.need) { d.nt = F.now(); const vid = a.needVid || V.spawn('sedan', { x: P.position().x + 4, z: P.position().z, heading: 0 }), v = V.get(vid); if (v) { F.do('החלפת רכב במשימה'); if (P.vehicle()) { P.exit(); T.step(40); } P.teleport(v.x + 2, v.z, 0); T.step(3); P.enter(vid); T.step(30); } return ''; }
      const talking = A.speaking() || F.D.dlg.size > 0 || (N.conversing && N.conversing() !== null);
      d.q = talking ? 0 : d.q + 1; d.sp = talking ? d.sp + 1 : 0;
      if (a.intro || a.type === 'talk') { if (!talking && /^E —/.test(a.objective || '')) M.trigger('interact'); return talking ? 'talk' : ''; }
      if (d.q > 15 || (fast && d.sp > 12)) { d.q = 0; d.sp = 0; F.do(fast ? 'התקדמות מהירה במשימה' : 'שלב הבא'); M.advance(); }
      return talking ? 'talk' : '';
    }, [id, fast]);
    if (r === 'done') break;
    if (failAt && !failed && r === 'talk' && Date.now() > end - (maxSec - failAt) * 1000) { failed = true; await act('כישלון משימה', () => window.__TC3D.api('missions').fail('test')); await run(4); await act('ניסיון חוזר', (id) => { const M = window.__TC3D.api('missions'); window.__d = { idx: -1, q: 0, sp: 0 }; return M.start(id, { force: true }); }, id); }
    await sleep(Math.max(8, 100 - (Date.now() - t)));
  }
  await act('סוף משימה', () => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
  await enter();
}
/* שגרה בכל תחנה: שיחה, יציאה קצרה, מפה, תפריט, טלפון, מבזק */
async function routine(keys) {
  await run(18);
  await call(keys); await run(12);
  await exit(); await run(9); await enter(); await run(12);
  await map(5); await run(9);
  await menu(7); await run(9);
  await phone(6); await run(4);
}

/* ---------- החלקים: כל אחד משחק נפרד (~4–5 דק׳ בזמן אמיתי). יחד — כ-20 דקות ---------- */
const PARTS = {
  // "קול טורבו" (פודקאסטים): שיחות, יציאות, מפה, תפריט, טלפון, מבזק, משימה m02
  async turbo() {
    await station('kol_turbo'); await routine(['m04.01', 'm04.02', 'm04.03']);
    await emit('מבזק דחוף (מירוץ)', 'race:finished', { place: 1 }); await run(30);
    await call(['m05.01', 'm05.02']); await run(8);
    await mission('m02', { maxSec: 90 }); await run(8);
  },
  // שידור חי: אותה שגרה, מבזק משטרה, ופרסומת (מריצים את הסימולציה מהר עד שהיא קרובה, ואז בזמן אמיתי)
  async live() {
    await station('kids'); await routine(['m06.01', 'm06.02', 'm06.03']);
    await emit('מבזק דחוף (משטרה)', 'police:wanted', { level: 2, prev: 0 }); await run(12); await emit('סוף מרדף', 'police:escaped', {}); await run(14);
    for (let i = 0; i < 90; i++) { const n = await page.evaluate(() => { const T = window.__TC3D; T.step(300); window.__flow.D.prev = performance.now(); const f = T.state().audio.flash; return f.active ? -1 : f.ads.nextIn; }); if (n < 12) break; await sleep(4); }
    await act('פרסומת מתקרבת', () => 0); await run(45);
    await station('electronic'); await run(12); await exit(); await run(70); await enter(); await run(12);
  },
  // יוטיוב (נגן שקט): שירים עם שדרן, והקלטה ארוכה
  async yt() {
    await station('lollie'); await routine(['m07.01', 'm07.02']);
    await emit('מבזק דחוף (מירוץ)', 'race:finished', { place: 2 }); await run(25);
    await station('classic'); await run(15); await call(['m08.03', 'm08.04']); await run(6); await exit(); await run(8); await enter(); await run(8);
    await station('choir'); await run(25); await station('english'); await run(8); await station('kol_turbo'); await run(20);
  },
  // משימות: m05 — שחקן מהיר, עם כישלון באמצע דיבור וניסיון חוזר; m01; m03
  async missions() {
    await station('kol_turbo'); await run(10);
    await mission('m05', { maxSec: 80, fast: true, failAt: 12 }); await run(6);
    await mission('m01', { maxSec: 90 }); await run(6);
    await mission('m03', { maxSec: 60 }); await run(12);
  },
};
const PART = arg('--part', 'turbo');
const T0 = Date.now();
try {
  await page.evaluate(() => window.__TC3D.step(20));
  await enter();
  log('חלק: ' + PART); await PARTS[PART]();
} catch (e) { errors.push('התסריט: ' + e.message); log('שגיאה: ' + e.message); }
const R = await page.evaluate(() => ({ rows: window.__flow.rows, sum: window.__flow.D.sum, sec: window.__flow.now(), stats: (window.__TC3D.state().audio || {}).voice, flow: (window.__TC3D.state().audio || {}).flow || null }));
await browser.close(); await server.close();

/* ---------- סיכום ---------- */
const cuts = R.rows.filter((r) => r.k === 'cut');
function why(c) {
  const s = c.stack, near = R.rows.filter((r) => Math.abs(r.t - c.t) < 0.7);
  if (c.act === 'כישלון משימה' && c.actAgo < 1.5) return 'כישלון משימה';
  if (/cancel|skip/.test(s) && /[Cc]omms|cancel/.test(s)) return 'משימה עצרה שורה';
  if (c.act === 'יציאה מהרכב' && c.actAgo < 2) return 'יציאה מהרכב';
  if (/^(מפה|תפריט|טלפון)$/.test(c.act) && c.actAgo < 2) return c.act;
  if (c.act === 'מעבר תחנה' && c.actAgo < 2) return 'מעבר תחנה';
  if (near.some((r) => r.k === 'radio:flash')) return 'מבזק';
  if (c.act === 'החלפת רכב במשימה' && c.actAgo < 3) return 'החלפת רכב במשימה';
  if (c.ch === 'radio' && (/pump/.test(s) || near.some((r) => r.k === 'start' && r.ch === 'dialog'))) return 'שיחה / משימה עצרה את הרדיו';
  return 'אחר: ' + s.split('<').slice(0, 4).join('<');
}
const group = (L, f) => { const o = {}; for (const x of L) { const k = f(x); o[k] = (o[k] || 0) + 1; } return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1])); };
for (const c of cuts) c.why = why(c);
const starts = R.rows.filter((r) => r.k === 'start'), silAll = R.rows.filter((r) => r.k === 'silence' && r.sec > 1),
  ring = (r) => R.rows.some((x) => x.k === 'ui:phone' && x.x === 'true' && x.t > r.t && x.t < r.t + r.sec),   // צלצול של שיחה נכנסת — לא שקט
  sil = silAll.filter((r) => !r.dlg || (r.sec > 3 && !ring(r)));              // הפסקה טבעית בין שורות של שיחה (עד 3 שנ׳, כולל צלצול) — נספרת בנפרד
const ends = new Map(R.rows.filter((r) => r.k === 'end').map((r) => [r.id, r]));
const S = {
  minutes: Math.round(R.sec / 6) / 10, voices: starts.length,
  cuts: cuts.length, midSentence: cuts.filter((c) => c.cls !== 'sentence').length, midWord: cuts.filter((c) => c.cls === 'mid').length,
  cutsBy: group(cuts, (c) => c.why), midSentenceBy: group(cuts.filter((c) => c.cls !== 'sentence'), (c) => c.why),
  gameVoice: starts.filter((s) => !s.rec).length,
  jumpBack: R.rows.filter((r) => r.k === 'voice' && r.off > 0.05).length,
  talkPauses: silAll.length - sil.length, silences: sil.length, silenceSec: Math.round(sil.reduce((s, x) => s + x.sec, 0) * 10) / 10, silencesBy: group(sil, (x) => `${x.src || '-'} · ${x.act}`),
  musicGone: R.rows.filter((r) => r.k === 'music-gone').length, musicGoneSec: Math.round(R.sum.low), carSec: Math.round(R.sum.car),
  overlaps: R.rows.filter((r) => r.k === 'overlap').length, overlapSec: Math.round(R.sum.over * 10) / 10,
  neverEnded: starts.filter((s) => !ends.has(s.id)).length, errors: errors.length,
};
fs.writeFileSync(OUT, JSON.stringify({ summary: S, errors, rows: R.rows, stats: R.stats, flow: R.flow }, null, 1));
console.log(JSON.stringify(S, null, 1));
for (const c of cuts) console.log(`  ${c.t.toFixed(1)}ש׳ ${c.cls} (${c.gap}ms) ${c.ch} ${c.who} ${c.at}/${c.dur} — ${c.why}`);
for (const x of sil) console.log(`  שקט ${x.t.toFixed(1)}ש׳ ${x.sec}ש׳ ${JSON.stringify({ src: x.src, st: x.st, act: x.act, ago: x.actAgo, kt: x.kt, ys: x.ys, str: x.str, dlg: x.dlg })}`);
if (errors.length) console.log('שגיאות: ' + errors.slice(0, 5).join(' | '));
console.log(`${Math.round((Date.now() - T0) / 1000)} שנ׳ · ${OUT}`);
if (argv.includes('--strict')) process.exit(S.midSentence || S.silences || errors.length ? 1 : 0);
