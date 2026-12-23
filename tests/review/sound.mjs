#!/usr/bin/env node
// ביקורת השמע (סבב 4, מכונה 72): משחק רציף בזמן אמיתי, הקלטה של מה שבאמת יוצא לכרטיס הקול (PulseAudio מדומה) + יומן אירועים.
//   node tests/review/sound.mjs [--min 20] [--cpu 4] [--dist DIR] [--no-build] [--out DIR]
//   --min — אורך המשחק בדקות (התסריט חוזר על עצמו) · --cpu 4 — האטת מעבד (CDP; על ה-thread הראשי, לא על תהליכון השמע)
//   פלט: <out>/report.json, <out>/rec.s16 (48kHz mono), תקציר למסך. התקנה: apt-get install -y pulseaudio pulseaudio-utils
// מה נמדד: (א) בהקלטה — שקט מעל 1 שנ׳, חורים של אפסים בתוך צליל, נקישות, קטימה, קפיצות עוצמה.
//   (ב) בהקלטות הדיבור עצמן (AudioBufferSourceNode) — עצירה באמצע משפט / מילה, שני דוברים יחד.
//   (ג) דיבור מול מנוע ואפקטים (מדי הערוצים), ריקון מאגר, קול הדפדפן (speechSynthesis), שגיאות.
// אין כאן רמקולים ומחשב אמיתי: התוצאה היא על מוצא המשחק בלבד.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const MIN = +arg('--min', 20), CPU = +arg('--cpu', 1), SR = 48000;
const OUT = path.resolve(arg('--out', path.join(os.tmpdir(), 'tc3d_sound' + (CPU > 1 ? '_x' + CPU : ''))));
const DIST = path.resolve(arg('--dist', path.join(os.tmpdir(), 'tc3d_sound_dist')));
fs.mkdirSync(OUT, { recursive: true });
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--minify', 'false', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (m) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}] ${m}`);
let T0 = Date.now();

/* ---------- כרטיס קול מדומה ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tc3d-snd-')); fs.chmodSync(tmp, 0o700);
const env = { ...process.env, XDG_RUNTIME_DIR: tmp, PULSE_SERVER: 'unix:' + tmp + '/p.sock', PULSE_CONFIG: tmp + '/daemon.conf' };
fs.writeFileSync(tmp + '/daemon.conf', `default-sample-rate = ${SR}\n`);
const kids = [spawn('pulseaudio', ['-n', '--daemonize=no', '--exit-idle-time=-1', '--log-level=error', '-L', `module-null-sink sink_name=tc rate=${SR} channels=2`,
  '-L', `module-native-protocol-unix auth-anonymous=1 socket=${tmp}/p.sock`], { env, stdio: 'ignore' })];
await wait(1500);
if (spawnSync('pactl', ['info'], { env }).status !== 0) { console.error('PulseAudio לא עלה'); process.exit(1); }

const server = await serve(DIST, 0);
const browser = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--mute-audio'], env,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 384, height: 216 } });
page.setDefaultTimeout(240000);
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });

await page.addInitScript(() => {
  const F = (window.__flow = { rows: [], act: 'start', live: new Set(), tts: 0, acs: [] });
  F.now = () => Math.round(performance.timeOrigin + performance.now()) / 1000;          // שעון קיר (שנ׳) — משותף עם ההקלטה
  F.row = (k, x) => { const r = { t: F.now(), k, act: F.act, ...x }; F.rows.push(r); return r; };
  const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(o) { super(o); F.acs.push(this); } };
  if (window.speechSynthesis) { const sp = window.speechSynthesis.speak.bind(window.speechSynthesis); window.speechSynthesis.speak = (u) => { F.tts++; F.row('tts', { text: String(u.text).slice(0, 60) }); return sp(u); }; }
  const dec = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (...q) { const p = dec.apply(this, q); return p.then ? p.then((b) => { b.__rec = true; return b; }) : p; };
  F.where = (b, at) => {
    const d = b.getChannelData(0), W = Math.round(b.sampleRate * 0.01), n = Math.floor(d.length / W);
    if (!b.__env) { const e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < W; j += 2) { const x = d[i * W + j]; s += x * x; } e[i] = Math.sqrt(s / (W / 2)); } b.__env = e; b.__loud = Array.from(e).sort((x, y) => x - y)[Math.floor(n * 0.8)] || 0; }
    const e = b.__env, th = Math.max(0.004, b.__loud * 0.14), i0 = Math.max(0, Math.min(n - 1, Math.round(at / 0.01)));
    let rest = 0; for (let i = i0; i < n; i++) if (e[i] > th * 1.5) rest++;
    let best = 0;
    for (let i = i0 - 6; i <= i0 + 6; i++) { if (i < 0 || i >= n || e[i] > th) continue; let l = i, r = i; while (l > 0 && e[l - 1] <= th) l--; while (r < n - 1 && e[r + 1] <= th) r++; best = Math.max(best, r - l + 1); }
    return { gap: best * 10, rest: rest / 100, cls: rest < 15 ? 'end' : best >= 16 ? 'sentence' : best >= 4 ? 'word' : 'mid' };
  };
  F.speech = () => { const L = []; for (const f of [...F.live]) { const t = f.ctx.currentTime; if (t > f.end) F.live.delete(f); else if (t >= f.at) L.push(f); } return L; };
  const st = AudioBufferSourceNode.prototype.start, sp = AudioScheduledSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start = function (when, off, ...r) {
    const b = this.buffer;
    if (b && b.__rec && !(this.context instanceof OfflineAudioContext)) {
      const at = Math.max(when || 0, this.context.currentTime);
      this.__f = { b, at, off: off || 0, ctx: this.context, end: at + b.duration - (off || 0), row: F.row('voice', { off: +(off || 0).toFixed(2), dur: +b.duration.toFixed(2) }) }; F.live.add(this.__f);
    }
    return off == null ? st.call(this, when || 0) : st.call(this, when || 0, off, ...r);
  };
  AudioBufferSourceNode.prototype.stop = function (when) {
    const f = this.__f;
    if (f && !f.done) {
      const w = Math.max(when || 0, this.context.currentTime); f.end = Math.min(f.end, w - 0.1);
      const at = f.off + Math.max(0, w - f.at) - 0.15;
      if (at < f.b.duration - 0.05) {
        const q = F.where(f.b, Math.max(0, at));
        if (q.cls !== 'end') { f.done = true; F.row('cut', { cls: q.cls, gap: q.gap, rest: +q.rest.toFixed(1), at: +at.toFixed(2), dur: +f.b.duration.toFixed(2), line: f.row.line || '', ch: f.row.ch || '' }); }
      }
    }
    return sp.call(this, when || 0);
  };
});
const cdp = await page.context().newCDPSession(page);
await page.goto(server.url + '?test&run&nosave&nomenu&kt&seed=3&rq=low&tod=12');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
await page.mouse.click(192, 108);
await page.waitForFunction(() => window.__TC3D.api('audio').ctxState() === 'running', null, { timeout: 30000 });
await wait(2000);
const recFile = path.join(OUT, 'rec.s16');
const rec = spawn('parec', ['-d', 'tc.monitor', '--format=s16le', `--rate=${SR}`, '--channels=1', '--latency-msec=100', '--raw'], { env, stdio: ['ignore', fs.openSync(recFile, 'w'), 'ignore'] });
kids.push(rec);
while (!fs.statSync(recFile).size) await wait(20);
const recT0 = Date.now() / 1000 - fs.statSync(recFile).size / 2 / SR;
T0 = Date.now();
if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });

await page.evaluate(() => {
  const T = window.__TC3D, F = window.__flow;
  let last = (T.events(1)[0] || { seq: 0 }).seq, sil = null;
  const KEEP = /^(audio:|radio:(flash|station|source|nowplaying)|player:(enter|exit)-vehicle|core:mode|ui:phone|ui:map|mission:(started|completed|failed)|police:(wanted|escaped|busted))/;
  F.lv = []; F.ov = 0;
  setInterval(() => {
    for (const e of T.events(300)) {
      if (e.seq <= last) continue; last = e.seq;
      if (!KEEP.test(e.type)) continue;
      const p = e.payload || {};
      if (e.type === 'audio:voice-start') {
        for (let i = F.rows.length - 1, n = 0; i >= 0 && n < 20; i--, n++) { const r = F.rows[i]; if (r.k === 'voice' && !r.line && r.t > F.now() - 2) { r.line = p.lineId || p.who; r.ch = p.channel; break; } }
        F.row('start', { id: p.id, line: p.lineId, who: p.who, ch: p.channel, dur: p.duration, rec: p.recorded, text: p.text });
      } else if (e.type === 'audio:voice-end') F.row('end', { id: p.id, cut: p.cut || null, why: p.why });
      else F.row(e.type, { x: JSON.stringify(p).slice(0, 80) });
    }
    const A = T.state().audio || {}, lv = A.level || {};
    const sp = F.speech();
    if (sp.length >= 2) { if (!F.ov) F.row('overlap', { lines: sp.map((f) => f.row.line + '/' + f.row.ch) }); F.ov = 1; } else F.ov = 0;
    F.lv.push([F.now(), lv.master, lv.voice, lv.sfx, lv.radio, T.api('audio').speaking() ? 1 : 0, T.api('core').mode(), T.api('player').mode()]);
  }, 200);
});

/* ---------- פעולות "שחקן" ---------- */
const act = async (name, fn, a) => { log(name); return page.evaluate(([name, src, a]) => { window.__flow.act = name; window.__flow.row('act', { x: name }); return (0, eval)('(' + src + ')')(a); }, [name, (fn || (() => 0)).toString(), a]).catch((e) => { errors.push(name + ': ' + e.message.split('\n')[0]); return null; }); };
let steer = 0;
async function drive(sec) {                                   // גז, ופנייה קצרה כל כמה שניות; אם נתקעים — אחורה
  const end = Date.now() + sec * 1000;
  while (Date.now() < end) {
    const d = steer++ % 2 ? 'left' : 'right';
    await page.evaluate((d) => { const T = window.__TC3D, P = T.api('player'); if (P.mode() !== 'drive') return; const p = P.position(), F = window.__flow; const stuck = F.lp && Math.hypot(p.x - F.lp.x, p.z - F.lp.z) < 2; F.lp = { x: p.x, z: p.z };
      if (stuck) { T.input.release('up'); T.input.hold('down'); setTimeout(() => { T.input.release('down'); T.input.hold('up'); }, 1800); } else T.input.hold('up');
      setTimeout(() => { T.input.hold(d); setTimeout(() => T.input.release(d), 350); }, 1500); }, d);
    await wait(Math.min(4000, Math.max(200, end - Date.now())));
  }
}
const release = () => page.evaluate(() => { for (const k of ['up', 'down', 'left', 'right']) window.__TC3D.input.release(k); });
const enter = () => act('כניסה לרכב', () => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (P.vehicle()) return; const p = P.position(); let v = V.nearest(p.x, p.z, 30); v = v && (v.id || v); if (!v) v = V.spawn('sedan', { x: p.x + 3, z: p.z, heading: 0 }); P.enter(v); });
const exit = async () => { await release(); await act('יציאה מהרכב', () => { const P = window.__TC3D.api('player'); if (P.vehicle()) P.exit(); }); };
const station = (id) => act('תחנה ' + id, (id) => window.__TC3D.api('audio').setStation(id), id);
const call = async (keys) => {                                // שיחה נכנסת, כמו comms: שורה אחרי שורה
  await act('שיחה נכנסת');
  for (const k of keys) {
    await page.evaluate((k) => window.__TC3D.api('audio').say(k, null, { kind: 'call' }), k);
    for (let i = 0; i < 150; i++) { await wait(200); if (!(await page.evaluate(() => window.__TC3D.api('audio').speaking()))) break; }
    await wait(350);
  }
};
async function mission(id, maxSec) {
  await release();
  await act('משימה ' + id, (id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__d = { idx: -1, q: 0 }; return M.start(id, { force: true }); }, id);
  const end = Date.now() + maxSec * 1000;
  while (Date.now() < end) {
    const r = await page.evaluate((id) => {
      const T = window.__TC3D, F = window.__flow, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), A = T.api('audio'), N = T.api('npc'), d = window.__d;
      const a = M.active(); if (!a || a.id !== id) return 'done';
      if (a.index !== d.idx) { d.idx = a.index; d.q = 0; }
      const talking = A.speaking() || (N.conversing && N.conversing() !== null);
      if (a.need) { if (talking || F.now() - (d.nt || 0) < 8) return ''; d.nt = F.now(); const vid = a.needVid || V.spawn('sedan', { x: P.position().x + 4, z: P.position().z, heading: 0 }), v = V.get(vid); if (v) { if (P.vehicle()) P.exit(); setTimeout(() => { P.teleport(v.x + 2, v.z, 0); setTimeout(() => P.enter(vid), 100); }, 600); } return ''; }
      d.q = talking ? 0 : d.q + 1;
      if (a.intro || a.type === 'talk') { if (!talking && /^E —/.test(a.objective || '')) M.trigger('interact'); return ''; }
      if (d.q > 12) { d.q = 0; F.row('act', { x: 'שלב הבא' }); M.advance(); }
      return '';
    }, id).catch((e) => { errors.push('משימה ' + id + ': ' + e.message.split('\n')[0]); return 'done'; });
    if (r === 'done') break;
    await wait(250);
  }
  await act('סוף משימה', () => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
}
async function mall() {
  await exit(); await wait(1500);
  const ok = await act('הליכה אל הקניון', () => { const T = window.__TC3D, P = T.api('player'), m = T.api('city').mall(); if (!m) return false; const d = m.door(), pl = m.plan(); const ux = d.x - pl.OX, uz = d.z - pl.OZ, L = Math.hypot(ux, uz) || 1; const x = d.x + ux / L * 7, z = d.z + uz / L * 7; let h = Math.atan2(d.x - x, -(d.z - z)); if (h < 0) h += 2 * Math.PI; window.__md = d; P.teleport(x, z, h); setTimeout(() => T.input.hold('up'), 500); return true; });
  if (!ok) return;
  let inside = false;
  for (let i = 0; i < 80 && !inside; i++) { await wait(250); inside = await page.evaluate(() => window.__TC3D.api('city').mall().inside()); }
  await release();
  if (!inside) {                                              // בגרסאות בלי דלת בהליכה — F
    await page.evaluate(() => window.__TC3D.input.tap('action'));
    for (let i = 0; i < 80 && !inside; i++) { await wait(250); inside = await page.evaluate(() => window.__TC3D.api('city').mall().inside()); }
  }
  await act(inside ? 'בתוך הקניון' : 'הכניסה לקניון נכשלה');
  if (inside) {
    await page.evaluate(() => { const m = window.__TC3D.api('city').mall(); m.walkTo(6.5, 8, 0, -0.05); }); await wait(8000);
    await page.evaluate(() => { const T = window.__TC3D; T.input.hold('up'); }); await wait(2500); await release(); await wait(8000);
    await act('יציאה מהקניון (קפיצה)', () => { const T = window.__TC3D, m = T.api('city').mall(); m.exit(); });
    await wait(5000);
  }
}
const ui = async (name, open, close, sec) => { await release(); await act(name, open); await wait(sec * 1000); await act('סגירת ' + name, close); };

/* ---------- התסריט (כ-10 דקות; חוזר על עצמו עד --min) ---------- */
const ONLY = arg('--only', '');
const STEPS = ONLY === 'mall' ? [() => station('kol_turbo'), enter, () => drive(8), mall, enter, () => drive(8)] : [
  () => station('kol_turbo'), enter, () => drive(70),
  () => call(['m04.01', 'm04.02', 'm04.03']), () => drive(30),
  () => mission('m02', 80), enter, () => drive(20),
  async () => { await act('מרדף (2 כוכבים)', () => window.__TC3D.api('police').setWanted(2, 'mission')); await drive(35); await act('סוף מרדף', () => window.__TC3D.api('police').setWanted(0, 'mission')); await drive(15); },
  async () => { await act('מבזק (מירוץ)', () => window.__TC3D.emit('race:finished', { place: 1 })); await drive(30); },
  exit, () => wait(10000), enter, () => drive(15),
  () => ui('טלפון', () => window.__TC3D.api('ui').openPhone(), () => window.__TC3D.api('ui').closePhone(), 8),
  () => ui('תפריט', () => window.__TC3D.api('core').pause(), () => window.__TC3D.api('core').resume(), 8),
  () => ui('מפה', () => window.__TC3D.api('ui').openMap(), () => window.__TC3D.api('ui').closeMap(), 6),
  () => drive(10),
  mall, enter, () => drive(15),
  () => station('kids'), () => drive(30), () => call(['m06.01', 'm06.02']), () => drive(15),
  () => station('classic'), () => drive(20), () => station('lollie'), () => drive(20), () => station('choir'), () => drive(15),
  () => station('english'), () => drive(12), () => station('electronic'), () => drive(12), () => station('calm'), () => drive(12),
  () => station('kol_turbo'), () => drive(20), () => mission('m05', 80), enter, () => drive(20),
];
try {
  for (let i = 0; ONLY ? i < STEPS.length : Date.now() - T0 < MIN * 60000; i++) await STEPS[i % STEPS.length]();
} catch (e) { errors.push('התסריט: ' + e.message.split('\n')[0]); }
await release();
const R = await page.evaluate(() => { const F = window.__flow, A = window.__TC3D.state().audio || {}, ps = F.acs[0] && F.acs[0].playbackStats; return { rows: F.rows, lv: F.lv, tts: F.tts, health: A.health, mixer: A.mixer && { dropped: A.mixer.dropped, peak: A.mixer.peak }, flow: A.flow, under: ps && { n: ps.underrunEvents, ms: Math.round(ps.underrunDuration * 1000) } }; });
rec.kill('SIGTERM'); await wait(500);
for (const k of kids) try { k.kill('SIGKILL'); } catch (e) { /* */ }
await browser.close(); await server.close();
fs.rmSync(tmp, { recursive: true, force: true });

/* ---------- ניתוח ההקלטה ---------- */
const buf = fs.readFileSync(recFile), x = new Int16Array(buf.buffer, buf.byteOffset, buf.length >> 1);
const n = x.length, W = SR / 100, nW = Math.floor(n / W), rms = new Float32Array(nW);
let clip = 0;
for (let i = 0; i < nW; i++) { let s = 0; for (let j = i * W, z = j + W; j < z; j++) { const v = x[j]; s += v * v; if (v > 32700 || v < -32700) clip++; } rms[i] = Math.sqrt(s / W) / 32768; }
const db = (v) => 20 * Math.log10(v + 1e-9);
const rel = (t) => +(t - recT0).toFixed(1);
const near = (s, a = 2, b = 1) => R.rows.filter((r) => r.k !== 'voice' && rel(r.t) > s - a && rel(r.t) < s + b).map((r) => r.k === 'act' ? r.x : r.k + (r.line ? ' ' + r.line : '')).slice(-6);
const actAt = (s) => { let a = 'start'; for (const r of R.rows) { if (rel(r.t) > s) break; if (r.k === 'act' && r.x !== 'שלב הבא') a = r.x; } return a; };
const silences = [];
for (let i = 0, a = -1; i <= nW; i++) { const q = i < nW && db(rms[i]) < -55; if (q) { if (a < 0) a = i; } else if (a >= 0) { if (i - a >= 100) silences.push({ t: a / 100, sec: (i - a) / 100, act: actAt(a / 100), near: near(a / 100) }); a = -1; } }
// חורים: אפסים מדויקים של 5 מ"ש ומעלה, כשלפניהם ואחריהם יש צליל
const holes = [];
const loudAround = (s, e) => { const r = (a, b) => { let q = 0; for (let j = Math.max(0, a); j < Math.min(n, b); j++) q = Math.max(q, Math.abs(x[j])); return q; }; return r(s - 480, s) > 200 && r(e, e + 480) > 200; };
for (let i = 0, z = 0; i < n; i++) { if (x[i] === 0) z++; else { if (z >= SR * 0.005 && z < SR * 2 && loudAround(i - z, i)) holes.push({ t: +((i - z) / SR).toFixed(2), ms: Math.round(z / SR * 1000), act: actAt((i - z) / SR) }); z = 0; } }
// נקישות: קפיצה בין דגימות סמוכות הגדולה בהרבה מהשינוי הטיפוסי בסביבה
const clicks = [];
for (let i = 2400, last = -SR; i < n - 2400; i++) {
  const d = Math.abs(x[i] - x[i - 1]); if (d < 9000 || i - last < SR / 10) continue;
  let s = 0; for (let j = i - 960; j < i + 960; j++) if (Math.abs(j - i) > 24) s += Math.abs(x[j] - x[j - 1]);
  if (d > 12 * (s / 1871) ) { clicks.push({ t: +(i / SR).toFixed(2), jump: d, act: actAt(i / SR) }); last = i; }
}
// קפיצות עוצמה: ממוצע של 400 מ"ש, שינוי של 15 dB ומעלה בין חלונות צמודים (שני הצדדים נשמעים)
const jumps = [];
const avg = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += rms[i] * rms[i]; return db(Math.sqrt(s / (b - a))); };
for (let i = 40, last = -999; i < nW - 40; i += 5) { const a = avg(i - 40, i), b = avg(i, i + 40); if (Math.abs(a - b) >= 15 && Math.max(a, b) > -30 && Math.min(a, b) > -55 && i - last > 100) { jumps.push({ t: i / 100, from: +a.toFixed(0), to: +b.toFixed(0), act: actAt(i / 100), near: near(i / 100, 1, 0.5) }); last = i; } }
const all = Array.from(rms).filter((v) => db(v) > -55).map(db).sort((a, b) => a - b);
const pct = (L, p) => (L.length ? +L[Math.floor((L.length - 1) * p)].toFixed(1) : null);
// דיבור מול מנוע ואפקטים
const sp = R.lv.filter((r) => r[5] && r[2] > -50);
const margin = sp.map((r) => r[2] - r[3]).sort((a, b) => a - b);
const starts = R.rows.filter((r) => r.k === 'start'), cuts = R.rows.filter((r) => r.k === 'cut').map((c) => ({ ...c, t: rel(c.t), near: near(rel(c.t)) }));
const ends = new Set(R.rows.filter((r) => r.k === 'end').map((r) => r.id));
const S = {
  minutes: +(n / SR / 60).toFixed(1), cpu: CPU, voices: starts.length, notRecorded: starts.filter((s) => !s.rec).map((s) => s.line || s.who),
  cuts: cuts.length, cutMidSentence: cuts.filter((c) => c.cls !== 'sentence').length, cutMidWord: cuts.filter((c) => c.cls === 'mid').length,
  overlaps: R.rows.filter((r) => r.k === 'overlap').length, neverEnded: starts.filter((s) => !ends.has(s.id)).length,
  silences1s: silences.length, silences3s: silences.filter((s) => s.sec > 3).length, holes5ms: holes.length, clicks: clicks.length, clipSamples: clip, loudJumps: jumps.length,
  levelDb: { p10: pct(all, 0.1), p50: pct(all, 0.5), p90: pct(all, 0.9), max: pct(all, 1) },
  speechVsSfxDb: { n: margin.length, p10: pct(margin, 0.1), p50: pct(margin, 0.5), under0: margin.filter((m) => m < 0).length },
  underruns: R.under, health: R.health, mixer: R.mixer, speechSynthesis: R.tts, errors: errors.length,
};
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ S, cuts, silences, holes, clicks, jumps, errors, recT0, rows: R.rows, lv: R.lv, flow: R.flow }, null, 1));
console.log(JSON.stringify(S, null, 1));
for (const c of cuts) console.log(`  קטיעה ${c.t}ש׳ ${c.cls} (${c.gap}ms) ${c.ch} ${c.line} ${c.at}/${c.dur} · ${c.act} · ${c.near.join(', ')}`);
for (const r of R.rows.filter((r) => r.k === 'overlap')) console.log(`  שני דוברים ${rel(r.t)}ש׳ ${r.lines.join(' + ')} · ${r.act}`);
for (const s of silences) console.log(`  שקט ${s.t}ש׳ ${s.sec}ש׳ · ${s.act} · ${s.near.join(', ')}`);
for (const h of holes.slice(0, 20)) console.log(`  חור ${h.t}ש׳ ${h.ms}ms · ${h.act}`);
for (const h of clicks.slice(0, 10)) console.log(`  נקישה ${h.t}ש׳ ${h.jump} · ${h.act}`);
for (const h of jumps.slice(0, 25)) console.log(`  עוצמה ${h.t}ש׳ ${h.from}→${h.to}dB · ${h.act} · ${h.near.join(', ')}`);
if (errors.length) console.log('שגיאות: ' + [...new Set(errors)].slice(0, 8).join(' | '));
process.exit(0);
