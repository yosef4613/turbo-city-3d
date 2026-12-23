// דף תצוגה של דגמי הדיג, בלי המשחק. ‏?view=fish|one|rods|rigs|gear|water|birds & id= & night=1 & pose=swim|flop|hold & lod=1 & yaw= & t=
import * as THREE from 'three';
import * as F from '../../src/systems/fishing/models/index.js';

const q = new URLSearchParams(location.search), view = q.get('view') || 'fish', night = q.get('night') === '1', W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.setPixelRatio(+(q.get('pr') || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(+(q.get('fov') || 30), W / H, 0.01, 500);
const top = new THREE.Color(night ? '#070d1c' : '#3f7fc4'), hor = new THREE.Color(night ? '#1c2438' : '#cfe2ec'), gnd = new THREE.Color(night ? '#0b0c0e' : '#7c776a');
{ const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: top }, b: { value: hor }, c: { value: gnd } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 a,b,c;void main(){float y=normalize(d).y;gl_FragColor=vec4(y>0.?mix(b,a,pow(y,.5)):mix(b*.7,c,smoothstep(0.,-.3,y)),1.);}' }); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), m)); const p = new THREE.PMREMGenerator(r); scene.environment = p.fromScene(s, 0.01).texture; scene.background = new THREE.Color(night ? '#141a26' : '#8fa9b5'); }
const sun = new THREE.DirectionalLight(night ? '#9fb4e0' : '#fff2dc', night ? 0.5 : 3); sun.position.set(0.4, 0.9, 0.7); scene.add(sun, new THREE.HemisphereLight(hor, gnd, night ? 0.5 : 0.6));
F.setView(H * r.getPixelRatio(), new THREE.Vector3(1, 1, 1).multiplyScalar(night ? 0.12 : 0.95), new THREE.Vector3(hor.r, hor.g, hor.b).multiplyScalar(night ? 0.5 : 0.8));
scene.add(F.effectsMesh());
const labels = [], tick = [], label = (x, y, z, t) => labels.push([new THREE.Vector3(x, y, z), t]);
const pose = q.get('pose') || 'swim', yaw = +(q.get('yaw') || 0), lod = +(q.get('lod') || 0), T0 = +(q.get('t') || 1.3);
const NAMES = { 'FS-LK-01': 'קרפיון', 'FS-LK-02': 'אמנון', 'FS-LK-03': 'שפמנון', 'FS-LK-04': 'פורל', 'FS-LK-05': 'פייק', 'FS-LK-06': 'צלופח', 'FS-LK-07': 'בינית', 'FS-LK-08': 'קרפיון עשב', 'FS-LK-09': 'חדקן', 'FS-SE-01': 'סרדין', 'FS-SE-02': 'מקרל', 'FS-SE-03': 'דניס', 'FS-SE-04': 'לברק', 'FS-SE-05': 'לוקוס', 'FS-SE-06': 'טונה', 'FS-SE-07': 'ברקודה', 'FS-SE-08': 'דג חרב', 'FS-SE-09': 'ברבוניה', 'FS-SE-10': 'בורי', 'FS-SE-11': 'סיגן', 'FS-SE-12': 'מורנה', 'FS-SE-13': 'דג משה רבנו', 'FS-SE-14': 'דג נפוח', 'FS-SE-15': 'אנשובי' };
const act = (f, t) => (pose === 'flop' ? f.flop(t) : pose === 'hold' ? f.hold(t) : f.swim(t, 0.6));
const side = (f) => { const g = new THREE.Group(); g.rotation.y = Math.PI / 2 + yaw; if (f.id === 'FS-SE-13') g.rotation.set(0.9, Math.PI / 2 + yaw, 0, 'XYZ'); g.add(f.group); return g; };
if (view === 'fish') {
  F.IDS.forEach((id, i) => { const c = i % 4, w = Math.floor(i / 4), f = F.fishMesh(id, 1, { lod }), g = side(f); g.position.set((c - 1.5) * 1.12, (2.5 - w) * 0.56, 0); scene.add(g); tick.push((t) => act(f, t + i)); label(g.position.x, g.position.y - 0.2, 0, NAMES[id] + ' · ' + f.tris); });
  cam.position.set(0, 0, 6.6);
} else if (view === 'one') {
  const ids = (q.get('id') || 'FS-SE-02').split(','); ids.forEach((id, i) => { const f = F.fishMesh(id, 1, { lod }), g = side(f); g.position.y = (ids.length / 2 - 0.5 - i) * +(q.get('gap') || 0.42); scene.add(g); tick.push((t) => act(f, t + i)); });
  const d = +(q.get('d') || 2.1); cam.position.set(+(q.get('cx') || 0), +(q.get('cy') || 0.1), d); cam.lookAt(+(q.get('cx') || 0), 0, 0);
} else if (view === 'rods') {
  F.ROD_IDS.forEach((id, i) => { const f = F.rodMesh(id), g = new THREE.Group(); g.rotation.set(0, 0, Math.PI / 2); g.children.length; f.group.rotation.y = Math.PI / 2; g.position.set(1.6, 1.75 - i * 0.5, 0); g.add(f.group); scene.add(g); const k = +(q.get('bend') || 0); f.bend(k); f.reel(1.1); label(1.7, g.position.y - 0.2, 0, f.name + ' · ' + f.tris); const l = F.line(); scene.add(l.group); g.updateWorldMatrix(true, true); const e = new THREE.Vector3(); f.tip.getWorldPosition(e); l.path(f, e.clone().add(new THREE.Vector3(-0.5, -0.35, 0)), 0.05); }); cam.position.set(0, 0, 7.6);
} else if (view === 'reel') {
  const id = q.get('id') || 'rod-l3', f = F.rodMesh(id), g = new THREE.Group(); g.rotation.set(0, yaw, Math.PI / 2, 'YXZ'); f.group.rotation.y = Math.PI / 2; g.add(f.group); scene.add(g); f.bend(0); f.reel(+(q.get('a') || 0.8)); cam.position.set(-0.12, 0.05, 1.0); cam.lookAt(-0.12, -0.02, 0);
} else if (view === 'rigs') {
  F.RIG_KINDS.forEach((k, i) => { const f = F.rig(k), g = new THREE.Group(), c = i % 7, w = Math.floor(i / 7); g.position.set((c - 3) * 0.17, (1.5 - w) * 0.19 + 0.03, 0); g.rotation.y = 1.2 + yaw; g.add(f.group); scene.add(g); f.spin(1); label(g.position.x, g.position.y - 0.105, 0, k + ' · ' + f.tris); }); cam.position.set(0, 0, 1.55);
} else if (view === 'gear') {
  const put = (o, x, y, z, ry = 0, n = '') => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.add(o.group); scene.add(g); label(x, y - 0.08, z, n + ' · ' + o.tris); return o; };
  const c = put(F.cooler(), -0.95, 0, 0, 0.5, 'צידנית'); c.open(1); c.setFish([{ id: 'FS-SE-04', len: 45 }, { id: 'FS-SE-03', len: 34 }, { id: 'FS-SE-02', len: 33 }, { id: 'FS-SE-09', len: 25 }, { id: 'FS-SE-04', len: 40 }, { id: 'FS-SE-02', len: 35 }]);
  put(F.cooler(), -1.75, 0, 0, 0.5, 'צידנית סגורה'); put(F.bucket(), -0.2, 0, 0, 0, 'דלי'); put(F.rodStand(), 0.2, 0.2, 0, 0, 'מעמד'); put(F.measureBoard(0.9), 0.95, 0, 0.1, -0.3, 'סרגל'); put(F.landingNet(), 1.5, 1.05, 0.2, 1.5, 'רשת'); put(F.gaff(), 0.6, 1.25, 0, 1.4, 'גאף');
  cam.position.set(0, 1.5, 4.4); cam.lookAt(0, 0.5, 0);
} else if (view === 'birds') {
  const b = F.birds(0, 0, { n: 7, r: 5, h: 3 }); scene.add(b.group); tick.push((t) => b.frame(t + 3)); cam.position.set(0, 1.6, 13); cam.lookAt(0, 3, 0); label(0, 0, 0, String(b.tris));
} else if (view === 'water') {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: night ? '#0b2028' : '#1d5562', roughness: 0.25 })); p.rotation.x = -Math.PI / 2; p.position.y = F.SEA_Y; scene.add(p);
  const near = [0.15, 0.4, 0.7, 1]; ['FS-LK-01', 'FS-SE-02', 'FS-SE-06', 'FS-LK-05'].forEach((id, i) => { const s = F.shadow(id, 0.8); tick.push((t) => s.set(-1.8 + i * 1.2, 1.2, 0.5, near[i], t)); });
  const f = F.rig('float'); f.group.position.set(1.4, F.SEA_Y, -0.6); scene.add(f.group); tick.push((t) => f.bob(t)); cam.position.set(0, 2.2, 5.5); cam.lookAt(0, 0.3, 0);
}
if (view === 'scene') { // כל מה שיש על המסך בזמן דיג — לספירת קריאות ומשולשים
  const rod = F.rodMesh('rod-l4'), l = F.line(), fl = F.rig('float'), f = F.fishMesh('FS-LK-03', 0.7), c = F.cooler(), n = F.landingNet(), b = F.birds(0, -4, { n: 6 }), s = F.shadow('FS-LK-01', 0.7); c.open(1); c.setFish(['FS-LK-01', 'FS-LK-02', 'FS-LK-04', 'FS-LK-05', 'FS-LK-07', 'FS-LK-08', 'FS-LK-01', 'FS-LK-02'].map((id) => ({ id, len: 45 })));
  for (const o of [rod, l, fl, f, c, n, b]) scene.add(o.group); rod.bend(0.6); l.path(rod, new THREE.Vector3(0, 0.2, -4), 0.05); s.set(0, -4, 0, 1, 1); F.splash(0, -4, 1); F.frame(0.1, 1); cam.position.set(2, 2, 4); cam.lookAt(0, 0.8, -1); tick.push((t) => { f.flop(t); b.frame(t); });
}
let t = T0, done = false; const st = +(q.get('at') || 0.3);
if (view === 'water') { F.splash(-1.2, -1.2, 1); F.splash(0.8, -1.6, 0.4); F.ring(1.4, -0.6, 0.5); F.wake(2.6, 0.2, 0.4, 0.8); for (let i = 0; i < st * 60; i++) F.frame(1 / 60, t); }
const el = labels.map(([, s]) => { const d = document.createElement('div'); d.className = 'l'; d.textContent = s; document.body.append(d); return d; });
function draw() { for (const f of tick) { f(t - 0.05); f(t); } F.frame(0, t); r.render(scene, cam); const v = new THREE.Vector3(); labels.forEach(([p], i) => { v.copy(p).project(cam); el[i].style.left = (v.x * 0.5 + 0.5) * W + 'px'; el[i].style.top = (0.5 - v.y * 0.5) * H + 'px'; }); window.__calls = r.info.render.calls; window.__tris = r.info.render.triangles; window.__programs = r.info.programs.length; }
draw(); draw(); window.__ready = true; window.__F = F; window.__T = THREE; window.__scene = scene; window.__r = r; window.__cam = cam; window.__step = (dt) => { t += dt; draw(); };
if (q.get('live')) (function loop() { t += 1 / 60; F.frame(1 / 60, t); draw(); requestAnimationFrame(loop); })();
