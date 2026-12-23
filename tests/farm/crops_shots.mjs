#!/usr/bin/env node
// צילומי הגידולים: לכל גידול 4 חלקות של 8×8 מ' (שלבים 1–4, משמאל לימין), מגובה עיניים וממצלמת המשחק, בשני ה-lod.
// בלי בנייה: three מ-node_modules. הצילומים — מחוץ למאגר: TC3D_SHOTS או <tmp>/tc3d_shots/crops.
// שימוש: node tests/farm/crops_shots.mjs [--only wheat,corn] [--cam game,eye,close,far] [--lod 0,1] [--stage 4] [--w 1880 --h 400]
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { CROP_IDS } from '../../src/systems/farm/crops_geo.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'crops'));
if (OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const only = arg('--only', CROP_IDS.join(',')).split(','), cams = arg('--cam', 'eye,game').split(','), lods = arg('--lod', '0,1').split(',').map(Number);
const stages = arg('--stage', '1,2,3,4').split(',').map(Number);
const W = Number(arg('--w', 1880)), H = Number(arg('--h', 400));

const PAGE = `<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><script type="module">
import * as THREE from 'three';
import { cropGeo, CROP_ROWS } from '/src/systems/farm/crops_geo.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(${W}, ${H}); document.body.append(r.domElement);
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.85; r.shadowMap.enabled = true;
const soft = (m) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\\nnormal = normalize(vNormal);'); }; return m; };
const mat = soft(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
const PITCH = 40;
window.shot = (crop, cam, lod, only) => {
  const s = new THREE.Scene(); s.background = new THREE.Color('#A9CBE6'); s.fog = new THREE.Fog('#BFD6E4', 60, 260);
  s.add(new THREE.HemisphereLight('#CFE3F5', '#8A7A5A', 1.5)); const sun = new THREE.DirectionalLight('#FFF1D8', 3.2); sun.position.set(-14, 22, 13); sun.castShadow = true; sun.shadow.mapSize.set(8192, 1024);
  Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 12, bottom: -12, far: 90 }); sun.shadow.normalBias = 0.05; s.add(sun);
  const box = (w, d, x, z, y, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; s.add(m); };
  box(400, 400, 0, 0, -0.06, '#7E9A55');
  let tris = 0;
  for (let st = 1; st <= 4; st++) {
    const x0 = (st - 2.5) * PITCH; box(8.6, 8.6, x0, 0, -0.03, '#7A5B3C');
    const g = cropGeo(crop, st, lod), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.n, 3)); b.setAttribute('color', new THREE.BufferAttribute(g.c, 3));
    const gap = CROP_ROWS[crop], rows = Math.floor(8 / gap + 0.01), im = new THREE.InstancedMesh(b, mat, rows * 4), M = new THREE.Matrix4(); im.castShadow = im.receiveShadow = true;
    for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < 4; i++, k++) { M.makeRotationY((i * 7 + j * 5) % 3 === 1 && crop !== 'sunflower' ? Math.PI : 0); M.setPosition(x0 + i * 2 - 3, 0, (j - (rows - 1) / 2) * gap); im.setMatrixAt(k, M); }
    s.add(im); tris += g.count / 3 * rows * 4;
  }
  // ארבעה חלונות זה ליד זה: כל שלב מאותה מצלמה מול החלקה שלו
  const [p, t, fov] = { eye: [[-2.4, 1.7, 7.2], [0.2, 0.55, 0], 50], game: [[-2.6, 2.7, 8.4], [0, 0.35, 0.4], 48], far: [[-9, 2.7, 27], [0, 0.6, 0], 20], close: [[-0.9, 1.25, 6.0], [-0.1, 0.5, 3.4], 42] }[cam];
  const n = only || [1, 2, 3, 4], w = ${W} / n.length, c = new THREE.PerspectiveCamera(fov, w / ${H}, 0.1, 500); r.setScissorTest(true);
  n.forEach((st, i) => { const x0 = (st - 2.5) * PITCH; c.position.set(p[0] + x0, p[1], p[2]); c.lookAt(t[0] + x0, t[1], t[2]); r.setViewport(i * w, 0, w - 3, ${H}); r.setScissor(i * w, 0, w - 3, ${H}); r.render(s, c); });
  return { tris };
};
document.body.dataset.state = 'ready';
</script>`;
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript' };
const srv = http.createServer((q, a) => {
  if (q.url === '/') { a.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return a.end(PAGE); }
  const f = path.join(ROOT, q.url.split('?')[0]); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
});
await new Promise((k) => srv.listen(0, '127.0.0.1', k));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => { bad++; console.error('pageerror', e.message); }); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) { bad++; console.error(m.text()); } });
  await page.goto(`http://127.0.0.1:${srv.address().port}/`); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 60000 });
  for (const crop of only) for (const cam of cams) for (const lod of lods) {
    const { tris } = await page.evaluate((a) => window.shot(...a), [crop, cam, lod, stages]);
    const f = path.join(OUT, `${crop}_${cam}_l${lod}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 86 }); console.log(f, tris);
  }
} finally { await browser.close(); srv.close(); }
process.exit(bad ? 1 : 0);
