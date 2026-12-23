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
const want = arg('sheets', Object.keys(SHEETS).join(',')).split(',');
const spec = arg('spec', null);
const server = await createServer({ root: path.join(ROOT, 'tests/player/gallery'), configFile: false, logLevel: 'error',
  cacheDir: path.join(os.tmpdir(), 'tc3d_gallery_cache_' + process.pid),
  resolve: { alias: { '@src': path.join(SRC, 'src'), three: path.join(ROOT, 'node_modules/three/build/three.module.js') } },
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
