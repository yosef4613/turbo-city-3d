#!/usr/bin/env node
// גלריית הדמויות: צילומים של יוסף, דמויות הסיפור והולכי הרגל בלי לטעון את העיר (מהיר).
// שימוש: node tests/player/gallery.mjs --out <dir> [--src <עץ אחר, למשל worktree של "לפני">] [--sheets a,b] [--spec file.json] [--time]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SRC = path.resolve(arg('src', ROOT));
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'tc3d_gallery')));
fs.mkdirSync(OUT, { recursive: true });
const NPCS = Object.keys(JSON.parse(fs.readFileSync(path.join(SRC, 'data/story/npc_looks.json'), 'utf8')).characters);
const Y = (view, pose = 'idle', o = {}) => ({ who: 'yosef', view, pose, ...o });
const SHEETS = {
  yosef_close: { cols: 4, w: 420, h: 420, cells: [Y('face'), Y('face34'), Y('profile'), Y('backhead', 'idle', { light: 'back' }), Y('half'), Y('halfback'), Y('hand'), Y('wheel', 'drive')] },
  yosef_body: { cols: 6, w: 280, h: 480, cells: [Y('full'), Y('fullback'), Y('side', 'walk'), Y('full', 'walk', { phase: 0.3 }), Y('side', 'run'), Y('fullback', 'run', { phase: 0.4 }), Y('full', 'carry'), Y('drive', 'drive'), Y('driveback', 'drive', { steer: 0.6 }), Y('game'), Y('game', 'walk'), Y('game', 'run')] },
  yoni: { cols: 4, w: 420, h: 420, cells: ['face', 'face34', 'profile', 'half', 'halfback', 'full', 'hand'].map((view) => ({ who: 'yoni', view, scale: 0.955 })).concat([{ who: 'yoni', view: 'face34', pose: 'talk', mouth: 0.8, scale: 0.955 }]) },
  npc_faces: { cols: 4, w: 380, h: 380, cells: NPCS.map((who) => ({ who, view: 'face34', scale: 0.98 })) },
  npc_half: { cols: 6, w: 300, h: 380, cells: NPCS.map((who) => ({ who, view: 'half', pose: 'talk', t: 2.4 })) },
  npc_full: { cols: 6, w: 260, h: 460, cells: NPCS.map((who) => ({ who, view: 'full' })) },
  npc_lod1: { cols: 6, w: 200, h: 300, cells: NPCS.map((who) => ({ who, view: 'full', lod: 1 })) },
  peds: { cols: 1, w: 1500, h: 420, cells: [{ who: 'peds', view: [0.95, 6, 1.5, 0.0, 26], n: 14, seed: 1, gap: 0.8 }, { who: 'peds', view: [0.95, 6, 1.5, 3.1, 26], n: 14, seed: 40, gap: 0.8 }, { who: 'peds', view: [0.95, 6, 1.5, 0.3, 26], n: 14, seed: 80, gap: 0.8, stand: true }] },
  peds_close: { cols: 1, w: 1500, h: 640, cells: [{ who: 'peds', view: [1.0, 3.2, 1.45, 0.25, 34], n: 7, seed: 11, gap: 0.8 }] },
};
// r8-life: התנוחות של אנשי הרחוב (POSE ב-peds/mesh.js), מלפנים ומהצד; והדמות הרחוקה מול הקרובה
{ const PO = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 4]; const row = (yaw, turn, lod = 0) => ({ who: 'peds', view: [0.9, 6.2, 1.5, 0.0, 26], n: 11, seed: 60, gap: 1.05, poses: PO, turn, lod, time: 3.1 });
  SHEETS.peds_poses = { cols: 1, w: 1700, h: 420, cells: [row(0, 0.3), row(0, 1.45), row(0, 0.8, 1)] };
  SHEETS.peds_stand = { cols: 1, w: 1700, h: 480, cells: [{ who: 'peds', view: [0.95, 5.2, 1.45, 0.2, 30], n: 13, seed: 230, gap: 0.8, stand: true }] };
  SHEETS.peds_far = { cols: 1, w: 1500, h: 520, cells: [{ who: 'peds', view: [1.0, 4.2, 1.45, 0.2, 34], n: 9, seed: 11, gap: 0.8, lod: 1 }, { who: 'peds', view: [1.0, 4.2, 1.45, 0.2, 34], n: 9, seed: 11, gap: 0.8 }] }; }
// תנועה: רצף של 8 שלבים מהצד ומהגב (walk/run); 'sim' — מכונת המצבים האמיתית (body.js + foot.js) לפי תסריט, צילום בזמן t
const PH = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i / 8);
const strip = (pose, speed) => ({ cols: 8, w: 210, h: 400, cells: ['side', 'back'].flatMap((view) => PH.map((phase) => Y(view, pose, { phase, speed }))) });
SHEETS.gait_walk = strip('walk', 2.2); SHEETS.gait_run = strip('run', 6.4); SHEETS.gait_slow = strip('walk', 1.3); SHEETS.gait_jog = { ...strip('run', 3.4) }; for (const c of SHEETS.gait_jog.cells) c.run = 0.7;
const sim = (view, script, ts, o = {}) => ts.map((t) => Y(view, 'sim', { script, t, ...o }));
const MOVE = [[1, {}], [1.2, { fwd: 1 }], [1.4, { fwd: 1, run: true }], [0.8, { fwd: 1, run: true, side: 1 }], [2, {}]];
const range = (a, b, n) => Array.from({ length: n }, (_, i) => +(a + ((b - a) * i) / (n - 1)).toFixed(3));
SHEETS.sim_start = { cols: 10, w: 170, h: 360, cells: [...sim('side', MOVE, range(1.0, 1.9, 10)), ...sim('back', MOVE, range(1.0, 1.9, 10))] };
SHEETS.sim_run = { cols: 10, w: 170, h: 360, cells: [...sim('side', MOVE, range(2.2, 3.1, 10)), ...sim('back', MOVE, range(3.55, 4.1, 10))] };
SHEETS.sim_stop = { cols: 10, w: 170, h: 360, cells: [...sim('side', MOVE, range(4.35, 5.25, 10)), ...sim('back', [[1, {}], [1.5, { fwd: 1 }], [2, {}]], range(2.45, 3.35, 10))] };
SHEETS.sim_jump = { cols: 10, w: 170, h: 360, cells: [...sim('side', [[0.5, {}], [0.05, { jump: true }], [2, {}]], range(0.5, 1.7, 10)), ...sim('side', [[0.5, {}], [1.2, { fwd: 1, run: true }], [0.05, { fwd: 1, run: true, jump: true }], [2, { fwd: 1, run: true }]], range(1.68, 2.9, 10))] };
SHEETS.idle = { cols: 7, w: 240, h: 420, cells: [Y('front', 'sim', { script: [[60, {}]], t: 2 }), Y('back', 'sim', { script: [[60, {}]], t: 9.5 }), Y('front', 'sim', { script: [[60, {}]], t: 14 }), ...['cuff', 'watch', 'hip', 'fold'].map((fid) => Y('front', 'sim', { script: [[60, {}]], t: 2.6, fid })), ...['cuff', 'watch', 'hip', 'fold'].map((fid) => Y('full', 'sim', { script: [[60, {}]], t: 2.6, fid, turn: 1 })), ...['hip', 'fold'].map((fid) => Y('back', 'sim', { script: [[60, {}]], t: 2.6, fid })), Y('side', 'sim', { script: [[60, {}]], t: 2.6, fid: 'fold' })] };
const GEST = ['open', 'beat', 'pinch', 'point', 'heart', 'spread', 'frame', 'count'];
SHEETS.talk = { cols: 8, w: 210, h: 330, cells: [...GEST.map((g) => Y('halffront', 'sim', { script: [[60, { talk: 'יאללה, אני מביא את המשאית ומחר בבוקר נמשיך' }]], t: 1.6, gest: g })), ...GEST.map((g) => Y('halfq', 'sim', { script: [[60, { talk: 'יאללה, אני מביא את המשאית ומחר בבוקר נמשיך' }]], t: 1.6, gest: g }))] };
SHEETS.drive = { cols: 6, w: 270, h: 330, cells: [0, 0.35, 0.8, 1.2, 1.7, 2.1].map((wheelA) => Y([0.82, 1.7, 1.6, 0.55, 40], 'drive', { wheelA, steer: wheelA / 2.1 })).concat([-0.35, -0.8, -1.2, -1.7, -2.1].map((wheelA) => Y([0.82, 1.7, 1.6, -0.55, 40], 'drive', { wheelA, steer: wheelA / 2.1 })), [Y('wheelfront', 'drive', { wheelA: 0.3, steer: 0.2 })]) };
SHEETS.actions = { cols: 7, w: 240, h: 400, cells: [...['carry', 'carryHeavy', 'carrySmall', 'give', 'fuel', 'work', 'inspect'].flatMap((k) => [Y('full', k)]), ...['carry', 'carryHeavy', 'carrySmall', 'give', 'fuel', 'work', 'inspect'].map((k) => Y('side', k)), Y('full', 'phone'), Y('side', 'phone'), Y('back', 'phone'), Y('full', 'look'), Y('full', 'pull'), Y('side', 'carry', { k: 0.3 }), Y('side', 'carry', { k: 0.6 })] };
const want = arg('sheets', Object.keys(SHEETS).filter((k) => !/^(gait_|sim_|idle$|talk$|drive$|actions$)/.test(k)).join(',')).split(',');
const spec = arg('spec', null);
const server = await createServer({ root: path.join(ROOT, 'tests/player/gallery'), configFile: false, logLevel: 'error',
  cacheDir: path.join(os.tmpdir(), 'tc3d_gallery_cache_' + process.pid),
  resolve: { alias: { '@body': fs.existsSync(path.join(SRC, 'src/systems/player/body.js')) ? path.join(SRC, 'src/systems/player/body.js') : path.join(ROOT, 'tests/player/gallery/nobody.js'), '@src': path.join(SRC, 'src'), three: path.join(ROOT, 'node_modules/three/build/three.module.js') } },
  server: { port: 0, host: '127.0.0.1', fs: { strict: false }, hmr: false } });
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 1700, height: 1200 } });
pg.on('pageerror', (e) => console.error('שגיאה:', e.message));
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error(m.text().slice(0, 400)); });
await pg.goto(url);
await pg.waitForFunction('window.__READY', null, { timeout: 60000 });
if (process.argv.includes('--time')) console.log('הכנה', await pg.evaluate(() => window.__prep || null), 'בחלקים', JSON.stringify(await pg.evaluate(async () => [await __G.steps('yoni'), await __G.steps('zeev'), await __G.steps('mayor')])));
if (process.argv.includes('--time')) for (const w of ['yosef', 'yoni', 'zeev', 'nahum']) console.log('בנייה', w, JSON.stringify(await pg.evaluate((x) => __G.buildTime(x), w)));
if (arg('parts')) for (const w of arg('parts').split(',')) console.log(w, JSON.stringify(await pg.evaluate((x) => __G.parts(x), w)));
const jobs = spec ? Object.entries(JSON.parse(fs.readFileSync(spec, 'utf8'))) : want.filter((k) => SHEETS[k]).map((k) => [k, SHEETS[k]]);
for (const [k, s] of jobs) {
  const info = await pg.evaluate((x) => __G.sheet(x), s);
  const data = await pg.evaluate(() => document.getElementById('c').toDataURL('image/jpeg', 0.9));
  fs.writeFileSync(path.join(OUT, k + '.jpg'), Buffer.from(data.split(',')[1], 'base64'));
  console.log(k, JSON.stringify(info.slice(0, 14)));
}
await br.close();
await server.close();
process.exit(0);
