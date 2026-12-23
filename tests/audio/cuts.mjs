#!/usr/bin/env node
// מדד הקטיעות של השמע (סבב 4, מכונה 42): המשחק האמיתי — רדיו + דיבור + מנוע + אפקטים — ומה שבאמת יוצא לרמקול.
//   node tests/audio/cuts.mjs [--sec 180] [--load none|mid|heavy] [--kt] [--quiet] [--runs 1] [--json out.json]
//   ‏TC3D_DIST=<dir> — הבנייה (ברירת מחדל dist).
// איך מודדים (שלוש דרכים בלתי תלויות):
//   1. playbackStats של AudioContext — כמה פעמים המאגר התרוקן (underrunEvents) וכמה זמן חסר, לפי הדפדפן עצמו.
//   2. הקלטה: כרטיס קול מדומה (PulseAudio, null-sink) מקליט את מה שיצא מהדפדפן. בתוך המוצא רץ צליל־נַוָּט חלש (19,037.3 הרץ), ולכן
//      רצף של אפסים מדויקים (≥ 1 מ"ש) = חור, וקפיצה בפאזה של הנווט = דילוג. בלי PulseAudio — רק 1 ו-3.
//   3. קטעי הרדיו שהגיעו באיחור (המאגר תקין, אבל המוזיקה נקטעת): כמה, וכמה מוזיקה נחתכה.
//   (בלי AudioWorklet במדידה: הוא מעביר את כל הגרף לתהליכון אחר, ומשנה את מה שנמדד.)
// המחשב של הבעלים בקירוב: הדפדפן על 2 ליבות (taskset); תהליך הציור (SwiftShader, במקום כרטיס המסך) — על הליבות האחרות;
// ותהליכוני השמע בעדיפות זמן אמת, כמו ב-Windows (‏--nort — בלי; כאן ב-Linux הדפדפן לא מקבל אותה לבד).
// העומס:
//   ‏--slow N — מעבד איטי פי N, לכל התהליכונים כולל השמע (תהליך בעדיפות גבוהה יותר "גונב" (N-1)/N מהזמן בפרוסות של 2 מ"ש) — כי
//   ל-CDP אין השפעה על תהליכון השמע. ליבה של נייד חלש ≈ פי 2–3 מליבה בענן.
//   none — רק המשחק · mid — ‎+CDP CPU ‏4x, ותקיעה של 500 מ"ש ב-thread הראשי כל 3 שנ׳ · heavy — ‎+ שני תהליכים שתופסים את שתי הליבות, ותקיעה של 2 שנ׳ כל 20 שנ׳
// התקנה פעם אחת: apt-get install -y pulseaudio pulseaudio-utils
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const SEC = +arg('--sec', 180), LOAD = arg('--load', 'mid'), KT = argv.includes('--kt'), SLOW = +arg('--slow', 1), CORES = arg('--cores', '0,1');
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
const PILOT = 19037.3, SR = 48000;
const has = (c) => spawnSync('sh', ['-c', 'command -v ' + c]).status === 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tc3d-cuts-'));
const kids = [];

/* ---------- כרטיס הקול המדומה ---------- */
const env = { ...process.env };
const pulse = has('pulseaudio') && has('parec');
if (pulse) {
  fs.chmodSync(tmp, 0o700); env.XDG_RUNTIME_DIR = tmp; env.PULSE_SERVER = 'unix:' + tmp + '/p.sock';
  fs.writeFileSync(tmp + '/daemon.conf', `default-sample-rate = ${SR}\ndefault-sample-format = float32le\n`); env.PULSE_CONFIG = tmp + '/daemon.conf';
  kids.push(spawn('pulseaudio', ['-n', '--daemonize=no', '--exit-idle-time=-1', '--log-level=error', '-L', `module-null-sink sink_name=tc rate=${SR} channels=2 format=float32le`,
    '-L', `module-native-protocol-unix auth-anonymous=1 socket=${tmp}/p.sock`], { env, stdio: 'ignore' }));
  await wait(1200);
  if (spawnSync('pactl', ['info'], { env }).status !== 0) throw new Error('PulseAudio לא עלה');
} else console.log('אין PulseAudio — בלי הקלטה (רק playbackStats והבדיקה על ערוץ הרדיו)');

/* ---------- הדפדפן: על שתי ליבות (הילדים יורשים את השיוך של התהליך הזה) ---------- */
const all = '0-' + (os.cpus().length - 1), pin = (c) => { if (has('taskset')) spawnSync('taskset', ['-acp', c, String(process.pid)]); };
const server = await serve(DIST, 0);
pin(CORES);
const browser = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--mute-audio'], env,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
pin(all);
const RT = !argv.includes('--nort') && spawnSync('chrt', ['-r', '5', 'true']).status === 0; let rtN = 0; const rtDone = new Set();
/* תהליך הציור — לליבות האחרות; תהליכוני השמע — עדיפות זמן אמת */
const mine = (p) => { for (let i = 0; i < 12 && +p > 1; i++) { if (+p === process.pid) return true; p = (/^PPid:\s*(\d+)/m.exec(fs.readFileSync(`/proc/${p}/status`, 'utf8')) || [])[1]; } return false; };
function tune() {
  for (const pid of fs.readdirSync('/proc').filter((x) => /^\d+$/.test(x))) try {
    const cl = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8'); if (!/chrome/.test(cl) || !mine(pid)) continue;
    if (cl.includes('--type=gpu-process') && !rtDone.has(pid)) { rtDone.add(pid); spawnSync('taskset', ['-acp', '2-' + (os.cpus().length - 1), pid]); }
    if (RT) for (const t of fs.readdirSync(`/proc/${pid}/task`)) if (!rtDone.has('t' + t) && /^(AudioOutputDevi|Realtime Audio|threaded-ml|AudioThread)/.test(fs.readFileSync(`/proc/${pid}/task/${t}/comm`, 'utf8'))) { rtDone.add('t' + t); if (spawnSync('chrt', ['-r', '-p', '5', t]).status === 0) rtN++; }
  } catch (e) { /* התהליך נגמר */ }
}
tune();
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => {
  const AC = window.AudioContext; const Q = window.__Q = { acs: [], ana: [], mus: [], off: 0, offMs: 0 };
  window.AudioContext = class extends AC {
    constructor(o) { super(o); Q.acs.push(this); Q.hint = o && o.latencyHint; }
    createAnalyser() { const a = super.createAnalyser(); Q.ana.push(a); return a; }
  };
  // כל קטע מוזיקה (קול ארוך שמתוזמן לזמן מדויק) — מתי הוא מתחיל ומתי נגמר, כדי למצוא חורים בין קטעים
  const st = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (w = 0, off = 0, d) { const b = this.buffer; if (b && !this.loop && b.numberOfChannels === 4) Q.mus.push([+Math.max(w, this.context.currentTime).toFixed(3), +(b.duration - off).toFixed(3), +off.toFixed(3)]); return st.call(this, ...[w, off, d].slice(0, d == null ? 2 : 3)); };
  const OA = window.OfflineAudioContext, sr = OA.prototype.startRendering;
  OA.prototype.startRendering = async function () { const t = performance.now(), b = await sr.call(this); Q.off += this.length / this.sampleRate; Q.offMs += performance.now() - t; return b; };
});
const cdp = await page.context().newCDPSession(page);
let ctxId = null; const cap = [];
cdp.on('WebAudio.contextCreated', (e) => { if (e.context.contextType === 'realtime' && !ctxId) ctxId = e.context.contextId; });
await cdp.send('WebAudio.enable');

let rec = null, recFile = path.join(tmp, 'rec.f32');
const out = { load: LOAD, slow: SLOW, sec: SEC, kt: KT };
try {
  await page.goto(server.url + `?test&run&nosave&nomenu&seed=3&rq=low&tod=12${KT ? '&kt' : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  await page.mouse.click(240, 135);
  await page.waitForFunction(() => window.__Q.acs[0] && window.__Q.acs[0].state === 'running', null, { timeout: 15000 });
  await page.evaluate(async ({ PILOT }) => {
    const Q = window.__Q, ac = Q.acs[0], T = window.__TC3D;
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = PILOT; g.gain.value = 0.02; o.connect(g); g.connect(ac.destination); o.start();
    T.input.hold('up');
  }, { PILOT });
  tune(); await wait(3000); tune();                                          // ההתייצבות של הקשר השמע אחרי הפתיחה
  if (pulse) { rec = spawn('parec', ['-d', 'tc.monitor', '--format=float32le', `--rate=${SR}`, '--channels=2', '--latency-msec=200', '--raw'], { env, stdio: ['ignore', fs.openSync(recFile, 'w'), 'ignore'] }); kids.push(rec); await wait(500); }
  if (LOAD !== 'none') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  if (LOAD === 'heavy') for (let i = 0; i < 2; i++) { const c = CORES.split(',')[i]; kids.push(spawn('taskset', ['-c', c, process.execPath, '-e', 'for(;;){}'], { stdio: 'ignore' })); }
  if (SLOW > 1) for (const c of CORES.split(',')) kids.push(spawn('taskset', ['-c', c, 'chrt', '-f', '10', 'python3', '-c',
    `import time\nP=0.002\nB=P*(1-1/${SLOW})\npc=time.perf_counter\nn=pc()\nwhile True:\n  e=n+B\n  while pc()<e: pass\n  n+=P\n  d=n-pc()\n  if d>0: time.sleep(d)\n  else: n=pc()`], { stdio: 'ignore' }));
  await wait(500);
  const s0 = await page.evaluate(({ LOAD }) => {
    const Q = window.__Q, T = window.__TC3D, A = T.api('audio'), ac = Q.acs[0];
    Q.fr = 0; const f = () => { Q.fr++; requestAnimationFrame(f); }; f();
    Q.st = []; ac.addEventListener('statechange', () => Q.st.push(ac.state));
    const busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };
    if (LOAD !== 'none') setInterval(() => busy(500), 3000);
    if (LOAD === 'heavy') setInterval(() => busy(2000), 20000);
    // נהיגה: גז, פניות קצרות; דיבור כל 12 שנ׳ (כל פעם שורה אחרת — חבילה ופענוח אמיתיים); אפקט במרחב כל 700 מ"ש
    let k = 0; setInterval(() => { const d = k++ % 2 ? 'left' : 'right'; T.input.hold(d); setTimeout(() => T.input.release(d), 350); }, 2600);
    let li = 0; setInterval(() => { const m = 1 + (li % 12), n = 1 + (li % 3); li++; A.say(`m${String(m).padStart(2, '0')}.0${n}`); }, 12000);
    const fx = ['horn', 'crashLight', 'chirp', 'clank', 'airBrake', 'ding', 'step', 'gull', 'pop', 'thunder']; let i = 0;
    setInterval(() => { const p = T.api('player').position(), a = i * 1.7; A.play(fx[i++ % fx.length], { x: p.x + Math.cos(a) * 15, z: p.z + Math.sin(a) * 15, y: 2 }); }, 700);
    const ps = ac.playbackStats || {}; return { u: ps.underrunEvents, d: ps.underrunDuration, t: performance.now(), ct: ac.currentTime, off: Q.off, offMs: Q.offMs };
  }, { LOAD });
  const T0 = Date.now(); let voicesPeak = 0;
  while (Date.now() - T0 < SEC * 1000) {
    await wait(1000); if (!((Date.now() / 1000 | 0) % 5)) tune();
    if (ctxId) try { const { realtimeData: r } = await cdp.send('WebAudio.getRealtimeData', { contextId: ctxId }); cap.push(r.renderCapacity); } catch (e) { /* */ }
  }
  const s1 = await page.evaluate(async () => {
    const Q = window.__Q, ac = Q.acs[0], a = window.__TC3D.state().audio;
    const ps = ac.playbackStats || {};
    return { u: ps.underrunEvents, d: ps.underrunDuration, lat: ps.averageLatency, t: performance.now(), ct: ac.currentTime, base: ac.baseLatency, outLat: ac.outputLatency, hint: Q.hint, sr: ac.sampleRate, fr: Q.fr, st: Q.st, mus: Q.mus, off: Q.off, offMs: Q.offMs, a };
  });
  const min = (s1.t - s0.t) / 60000;
  if (rec) { rec.kill('SIGTERM'); await wait(400); }
  const c = cap.slice().sort((x, y) => x - y), H = musicHoles(s1.mus, s0.ct);
  Object.assign(out, { min: +min.toFixed(2), hint: s1.hint, sr: s1.sr, base: +(s1.base * 1000).toFixed(1), outLat: +(s1.outLat * 1000).toFixed(0), avgLat: s1.lat && +(s1.lat * 1000).toFixed(0), fps: +(s1.fr / (min * 60)).toFixed(1),
    underruns: s1.u - s0.u, underrunMs: Math.round((s1.d - s0.d) * 1000), perMin: +((s1.u - s0.u) / min).toFixed(1),
    capP50: +(c[c.length >> 1] || 0).toFixed(3), capP95: +(c[Math.floor(c.length * 0.95)] || 0).toFixed(3), capMax: +(c[c.length - 1] || 0).toFixed(3),
    radioHoles: H.length, radioHoleMs: H.reduce((s, h) => s + h[1], 0), radioHolesList: H.slice(0, 12), radio: s1.a.radio, mixer: s1.a.mixer && { peak: s1.a.mixer.peak, voices: s1.a.mixer.voices, dropped: s1.a.mixer.dropped }, voices: s1.a.voice, title: s1.a.title,
    offline: `${(s1.off - s0.off).toFixed(0)} שנ׳ קול ב-${((s1.offMs - s0.offMs) / 1000).toFixed(1)} שנ׳`, state: s1.st, cpu: s1.a.cpu, health: s1.a.health, rt: rtN, errors: errors.slice(0, 5) });
  if (rec) out.rec = analyse(new Float32Array(new Uint8Array(fs.readFileSync(recFile)).buffer.slice(0, (fs.statSync(recFile).size >> 3) << 3)));
} finally {
  for (const k of kids) try { k.kill('SIGKILL'); } catch (e) { /* */ }
  await browser.close().catch(() => {}); await server.close();
  if (!argv.includes('--keep')) fs.rmSync(tmp, { recursive: true, force: true }); else console.log(tmp);
}

/* חורים במוזיקה: כל קטע כולל 3 שנ׳ זנב מעבר למוזיקה עצמה. קטע שנכנס מאמצע (off > 0) — איחר, והתחלתו נחתכה: החור = off פחות ההקדמה (LEAD) */
function musicHoles(m, t0) { return m.filter(([w, , off]) => w >= t0 && off > 0.055).map(([w, , off]) => [w, Math.round((off - 0.05) * 1000)]); }

/* ההקלטה: חורים (אפסים מדויקים בזמן שהנווט אמור להישמע) ודילוגים (קפיצת פאזה של הנווט בלי חור) */
function analyse(x) {
  const n = x.length >> 1, holes = []; let z = 0, first = -1;
  for (let i = 0; i < n; i++) { if (x[2 * i] === 0 && x[2 * i + 1] === 0) z++; else { if (first < 0) first = i; else if (z >= SR * 0.001) holes.push([i - z, z]); z = 0; } }
  const B = 480, w = 2 * Math.PI * PILOT / SR, ph = [], am = [];
  for (let b = 0; b + B <= n; b += B) { let re = 0, im = 0; for (let i = b; i < b + B; i++) { const v = x[2 * i] + x[2 * i + 1], a = (w * i) % (2 * Math.PI); re += v * Math.cos(a); im -= v * Math.sin(a); } ph.push(Math.atan2(im, re)); am.push(Math.hypot(re, im) / B); }
  const wrap = (d) => Math.atan2(Math.sin(d), Math.cos(d)), med = am.slice().sort((a, b) => a - b)[am.length >> 1]; let jumps = 0, last = -99; const jl = [];
  for (let k = 4; k < ph.length - 4; k++) {
    if (k - last < 8 || (k * B) < first + SR * 0.1) continue;
    const st = (i) => Math.abs(wrap(ph[i] - ph[i + 1])) < 0.35 && am[i] > med * 0.4;
    if (st(k - 3) && st(k + 2) && Math.abs(wrap(ph[k + 2] - ph[k - 2])) > 0.8) { last = k; if (!holes.some(([s, l]) => Math.abs(s - k * B) < SR * 0.06 + l)) { jumps++; if (jl.length < 8) jl.push(+(k * B / SR).toFixed(2)); } }
  }
  const dur = n / SR, big = holes.filter((h) => h[1] >= SR * 0.005);
  return { sec: +dur.toFixed(1), holes: holes.length, holes5ms: big.length, holeMs: Math.round(holes.reduce((s, h) => s + h[1], 0) / SR * 1000), maxHoleMs: Math.round(Math.max(0, ...holes.map((h) => h[1])) / SR * 1000), jumps, cutsPerMin: +((holes.length + jumps) / (dur / 60)).toFixed(1), at: holes.slice(0, 12).map(([s, l]) => [+(s / SR).toFixed(2), Math.round(l / SR * 1000)]), jumpAt: jl };
}
if (arg('--json', null)) fs.writeFileSync(arg('--json'), JSON.stringify(out, null, 1));
const R = out.rec || {};
if (!argv.includes('--quiet')) console.log(JSON.stringify(out));
console.log(`עומס ${LOAD}${SLOW > 1 ? ' ×' + SLOW : ''}${KT ? '+kt' : ''} · ${out.min} דק׳ · ריקון מאגר ${out.underruns} (${out.perMin} לדקה, ${out.underrunMs} מ"ש) · בהקלטה: ${R.holes ?? '-'} חורים (${R.holeMs ?? '-'} מ"ש, הגדול ${R.maxHoleMs ?? '-'}) + ${R.jumps ?? '-'} דילוגים = ${R.cutsPerMin ?? '-'} לדקה · חורים ברדיו ${out.radioHoles} (${out.radioHoleMs} מ"ש) · עומס השמע ${out.capP50}/${out.capP95}/${out.capMax} · השהיה ${out.avgLat} מ"ש · ${out.fps} fps`);
process.exit(0);
