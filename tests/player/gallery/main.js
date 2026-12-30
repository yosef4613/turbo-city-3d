// גלריית הדמויות (כלי בדיקה בלבד, לא נכנס למשחק): מציירת את יוסף, דמויות הסיפור והולכי הרגל לבד, באור שדומה למשחק
// (ACES, שמש + כיפת שמיים + סביבה), בלי לטעון את העיר. הקוד של הדמויות מגיע מ-@src (אפשר להפנות לעץ אחר — "לפני").
// __G.sheet({cols, w, h, light, cells:[{who, view, pose, lod, t}]}) → מצייר גיליון; מוחזר מידע על משולשים.
import * as THREE from 'three';
import * as CH from '@src/systems/player/character.js';
import * as AN from '@src/systems/player/animator.js';
import { actionPose } from '@src/systems/player/action_pose.js';
import { buildNpc, setNpcFill } from '@src/systems/player/npc/build.js';
import { createNpcAnim } from '@src/systems/player/npc/anim.js';
import * as ACT from '@src/systems/player/action_pose.js';
import { createFoot, stepFoot } from '@src/systems/player/foot.js';
import { createBody } from '@body';
const GN = ['brace', 'watch', 'thanks', 'nod', 'shake', 'shrug', 'think', 'count', 'open', 'beckon', 'give', 'take', 'lift', 'work', 'connect'];
import * as PED from '@src/systems/peds/mesh.js';
import * as SIM from '@src/systems/peds/sim.js';
import LOOKS from '@src/../data/story/npc_looks.json';

const { buildCharacter } = CH;
if (CH.prepHumans) { const t0 = performance.now(); await CH.prepHumans(); window.__prep = [performance.now() - t0]; await CH.clothReady(); window.__prep.push(performance.now() - t0); }
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const LIGHTS = {
  day: { sun: 0xfff0d8, sunI: 3.6, dir: [0.55, 0.75, -0.55], sky: 0xbcd6f0, gnd: 0x8a7a62, hemi: 0.75, env: 0.55, bg: 0x9fb8cc, exp: 0.82, fill: 0.04 },
  // צהריים במשחק: שמש מלמעלה, הפנים בצל השמיים
  noon: { sun: 0xfff2dc, sunI: 3.4, dir: [0.25, 0.92, 0.12], sky: 0xb4cdf0, gnd: 0x8a7f70, hemi: 0.8, env: 0.42, bg: 0x9fb8cc, exp: 0.8, fill: 0.04 },
  back: { sun: 0xfff0d8, sunI: 3.6, dir: [-0.4, 0.7, 0.75], sky: 0xbcd6f0, gnd: 0x8a7a62, hemi: 0.75, env: 0.55, bg: 0x9fb8cc, exp: 0.82, fill: 0.04 },
  eve: { sun: 0xffb070, sunI: 2.2, dir: [0.8, 0.25, -0.45], sky: 0x8a90b8, gnd: 0x5a4a42, hemi: 0.6, env: 0.4, bg: 0x6d6a86, exp: 0.95, fill: 0.12 },
  night: { sun: 0x9fb4e0, sunI: 0.5, dir: [-0.5, 0.7, -0.5], sky: 0x3a4668, gnd: 0x2a2622, hemi: 0.9, env: 0.25, bg: 0x1a2030, exp: 1.1, fill: 0.14 },
};
function envTex() {
  const s = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 24, 12);
  const col = [];
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; const c = y > 0 ? [0.55 - 0.3 * y, 0.72 - 0.25 * y, 0.95] : [0.32, 0.29, 0.25]; col.push(...c); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(s, 0.02).texture;
}
const ENV = envTex();

// המבטים: [יעד y, מרחק, גובה מצלמה, זווית (0 = חזית, π = גב), fov]
const VIEWS = {
  face: [1.66, 0.62, 1.67, 0, 30], face34: [1.66, 0.62, 1.68, 0.62, 30], profile: [1.66, 0.62, 1.66, 1.5, 30], backhead: [1.62, 0.95, 1.7, Math.PI - 0.5, 30],
  half: [1.32, 1.7, 1.4, 0.35, 30], halfback: [1.32, 1.7, 1.5, Math.PI - 0.4, 30],
  full: [0.92, 4.1, 1.25, 0.45, 28], side: [0.92, 4.1, 1.2, 1.5, 28], fullback: [0.92, 4.1, 1.4, Math.PI - 0.35, 28],
  game: [1.35, 4.2, 2.1, Math.PI - 0.12, 60], hand: [0.86, 0.75, 0.95, 0.9, 30], handR: [0.86, 0.75, 0.95, -0.9, 30], far: [1.1, 9, 2.0, 0.6, 50],
  wheel: [1.0, 1.5, 1.5, 0.8, 34], drive: [0.8, 2.6, 1.3, 1.0, 34], driveback: [0.9, 2.4, 1.5, Math.PI - 0.5, 34], front: [0.92, 4.1, 1.25, 0.0, 28], back: [0.92, 4.1, 1.4, Math.PI, 28], halffront: [1.22, 2.3, 1.3, 0.0, 30], halfq: [1.22, 2.3, 1.3, -0.9, 30], wheelfront: [0.9, 1.5, 1.3, 0.0, 40], lap: [0.85, 1.0, 1.35, 0.5, 34],
};

// קופסה לדוגמה בידיים (גלריית הפעולות)
function sampleProp(k) {
  const sz = { carry: [0.42, 0.3, 0.3], carryHeavy: [0.5, 0.36, 0.34], carrySmall: [0.2, 0.05, 0.14], give: [0.2, 0.05, 0.14], fuel: [0.03, 0.12, 0.2], phone: null, work: null }[k];
  if (!sz) return null;
  const m = new THREE.Mesh(new THREE.BoxGeometry(...sz), new THREE.MeshStandardMaterial({ color: 0xb08a55, roughness: 0.8 }));
  m.castShadow = true; m.userData.sz = sz;
  return m;
}
// תסריט: [[שניות, {fwd, side, run, jump, talk, phone, look:[yaw,pitch]}]…] — הסימולציה האמיתית של foot.js ו-body.js עד הזמן t
function makeYosefSim(c) {
  const ch = buildCharacter(c.opts || {});
  for (const m of ch.materials || [ch.material]) m.envMap = ENV;
  const g = new THREE.Group(); g.add(ch.mesh);
  if (!createBody) { const s = AN.createSolver(ch), P = AN.newPose(); AN.idlePose(P, c.t || 1); s.solve(P); return { g, tris: ch.triangles, dispose: () => ch.dispose() }; }
  const b = createBody(ch), f = createFoot(), S = b.S, dt = 1 / 60;
  f.x = f.z = f.prev.x = f.prev.z = 2000; f.y = f.prev.y = 0;
  const env = { ground: () => 0, boxes: () => [], vehicles: () => [], water: () => false };
  let t = 0, said = null, forced = false;
  outer: for (const [sec, ctl] of c.script) for (let i = 0; i < Math.round(sec / dt); i++) {
    if (t >= c.t - 1e-6) break outer;
    t += dt; stepFoot(f, dt, ctl, env, 0);
    S.t = t; S.x = f.x; S.z = f.z; S.h = f.heading; S.speed = f.speed; S.run = f.runW; S.turn = f.turn; S.moving = f.moving; S.phase = f.phase; S.grounded = f.grounded; S.vy = f.vy; S.airT = f.airT; S.landK = f.landK;
    S.talk = !!ctl.talk; S.phone = !!ctl.phone; if (ctl.talk && said !== ctl.talk) { said = ctl.talk; b.say(said, 4); }
    S.lookOn = !!ctl.look; if (ctl.look) { S.lookY = ctl.look[0]; S.lookP = ctl.look[1]; }
    if (c.fid && t > 0.5 && !forced) { forced = true; b.fidget.force(c.fid); }
    if (c.ges && t < 0.03) b.gesture(c.ges, 99);
    if (c.gest) b.talker.force && t < 0.1 && b.talker.force(c.gest);
    if (c.act) { S.act = c.act; S.actK = Math.min(1, S.actK + dt * 2.2); }
    b.run(dt);
  }
  g.position.y = f.y; g.rotation.y = -f.heading + (c.keepH ? 0 : f.heading);
  return { g, tris: ch.triangles, gx: f.x, gz: f.z, gh: f.heading, dispose: () => ch.dispose() };
}
function makeYosef(c) {
  if (c.pose === 'sim') return makeYosefSim(c);
  const ch = buildCharacter(c.opts || {});
  for (const m of ch.materials || [ch.material]) { m.envMap = ENV; }
  const s = AN.createSolver(ch);
  const A = AN.newPose(), Bp = AN.newPose(), P = AN.newPose();
  const t = c.t || 1.3;
  AN.idlePose(A, t);
  const k = c.pose || 'idle', prop = sampleProp(k);
  if (k === 'walk') { AN.gaitPose(Bp, c.phase ?? 0.12, c.speed || 1.6, 0, 0, t); AN.copyPose(P, Bp); }
  else if (k === 'run') { AN.gaitPose(Bp, c.phase ?? 0.12, c.speed || 5, c.run ?? 1, 0, t); AN.copyPose(P, Bp); }
  else if (k === 'drive') AN.sitPose(P, c.steer || 0, t, null, c.wheelA);
  else { AN.copyPose(P, A); if (k !== 'idle') actionPose(P, k, c.k ?? 1, t, prop ? { hw: prop.userData.sz[0] / 2, h: prop.userData.sz[1], hd: prop.userData.sz[2] / 2 } : null); }
  s.solve(P);
  const g = new THREE.Group(); g.add(ch.mesh);
  if (prop && ACT.holdAt) { const o = ACT.holdAt(k, c.k ?? 1, { hw: prop.userData.sz[0] / 2, h: prop.userData.sz[1], hd: prop.userData.sz[2] / 2 }, {}); prop.position.set(o.x, o.y + prop.userData.sz[1] / 2, o.z); g.add(prop); }
  if (k === 'drive') {
    const w = new THREE.Mesh(new THREE.TorusGeometry(AN.SEAT.wheelR, 0.014, 10, 40), new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.6 }));
    w.position.set(0, AN.SEAT.wheelY, AN.SEAT.wheelZ); w.rotation.x = AN.SEAT.tilt ? -AN.SEAT.tilt : 0.42; g.add(w);
  }
  return { g, tris: ch.triangles, dispose: () => ch.dispose() };
}
function makeNpc(c) {
  const look = c.look || { ...LOOKS.characters[c.who], id: c.who };
  const n = buildNpc(look, { lods: [c.lod || 0] });
  const a = createNpcAnim(n, { seed: 7, ...(look.anim || {}) });
  const k = c.pose || 'idle';
  if (k === 'walk') { a.set('walk'); a.setWalk(c.speed || 1.4); }
  if (k === 'wave') a.wave(true); if (k === 'point') a.point(true);
  if (c.sit) { a.setSeat(c.sit === 'car' ? 'car' : 'chair'); a.set('sit'); }
  if (k === 'sit' || k === 'car') { a.setSeat(k === 'car' ? 'car' : 'chair'); a.set('sit'); }
  if (k === 'talk') a.talk(true);
  const steps = Math.round((c.t || 1.6) * 60);
  if (GN.includes(k)) a.gesture(k, 99);
  for (let i = 0; i < steps; i++) { if (c.gest && a.talker && i === Math.max(0, steps - 80)) a.talker.force(c.gest); a.update(1 / 60); }
  a.apply();
  if (n.setBlink) n.setBlink(c.blink || 0);
  if (c.mouth != null) n.setMouth(c.mouth);
  n.lods[0].visible = true;
  const g = new THREE.Group(); g.add(n.root);
  return { g, tris: n.triangles[0], dispose: () => n.dispose() };
}
// שורת הולכי רגל: n דמויות מ-makeLook של הסימולציה (אם מיוצא), אחרת מגרילה דומה
function makePeds(c) {
  const M = PED.makePedMeshes(64, 64);
  const mesh = c.lod ? M.far : M.near;
  const n = c.n || 8, g = new THREE.Group();
  const at = mesh.geometry.attributes;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const L = SIM.makeLook((c.seed || 1) + i, !!c.shop);
    const k = L.h / 1.75;
    p.set((i - (n - 1) / 2) * (c.gap || 0.75), 0, 0); q.setFromAxisAngle(up, Math.PI + (c.turn || 0)); s.set(L.w ? k * L.w : k, k, L.w ? k * L.w : k);
    m.compose(p, q, s); mesh.setMatrixAt(i, m);
    const w = (name, a) => at[name] && at[name].array.set(a, i * 4);
    if (SIM.pedAttrs) SIM.pedAttrs(L, w); else { w('iShirt', [...L.shirt, 0]); w('iPants', [...L.pants, 0]); w('iSkin', [...L.skin, L.hair]); w('iAcc', [...L.acc, L.flags | (c.rain && L.umb ? PED.F.UMB : 0)]); }
    const po = c.poses ? c.poses[i % c.poses.length] : c.sit ? 1 : 0;
    w('iAnim', [c.poses ? 0.9 : i * 1.7, c.poses ? (po === 10 ? 0.7 : 0) : c.stand ? 0 : 0.8, po, 0]);
  }
  mesh.count = n; if (c.time != null) M.material.userData.time.value = c.time;
  g.add(mesh);
  return { g, tris: mesh.geometry.index.count / 3, dispose: () => { mesh.geometry.dispose(); M.material.dispose(); } };
}

// הצעד הארוך ביותר בבנייה בחלקים (מ"ש)
async function steps(who) { const B = await import('@src/systems/player/npc/build.js'); if (!B.buildNpcSteps) return null; const g = B.buildNpcSteps({ ...LOOKS.characters[who], id: 's' + who, skin: '#c0906' + (who.length % 10) }); const ts = []; let r; do { const t = performance.now(); r = g.next(); ts.push(performance.now() - t); } while (!r.done); r.value.dispose(); return { n: ts.length, sum: Math.round(ts.reduce((a, b) => a + b, 0)), max: Math.round(Math.max(...ts) * 10) / 10 }; }
window.__G = {
  steps,
  chars: Object.keys(LOOKS.characters),
  views: Object.keys(VIEWS),
  sheet({ cols = 4, w = 360, h = 360, cells, light = 'day' }) {
    const rows = Math.ceil(cells.length / cols);
    renderer.setPixelRatio(1); renderer.setSize(cols * w, rows * h);
    renderer.setScissorTest(true);
    const info = [];
    cells.forEach((c, i) => {
      const L = LIGHTS[c.light || light];
      const sc = new THREE.Scene();
      sc.background = new THREE.Color(L.bg); sc.environment = ENV; sc.environmentIntensity = L.env;
      renderer.toneMappingExposure = L.exp;
      setNpcFill(L.fill);
      sc.add(new THREE.HemisphereLight(L.sky, L.gnd, L.hemi));
      const o = c.who === 'yosef' ? makeYosef(c) : c.who === 'peds' ? makePeds(c) : makeNpc(c);
      sc.add(o.g);
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x8f8d88, roughness: 0.95 }));
      gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; sc.add(gr);
      if (o.gx !== undefined) { // פסים בעולם (כל חצי מטר) — רואים אם הכף מחליקה
        const gg = new THREE.Group(), lm = new THREE.MeshBasicMaterial({ color: 0x77756f }); gg.rotation.y = o.gh; sc.add(gg);
        for (let q = -6; q <= 6; q++) { const a = new THREE.Mesh(new THREE.BoxGeometry(6, 0.004, 0.012), lm); a.position.set(0, 0, q * 0.5 - (o.gz % 0.5)); const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 6), lm); b2.position.set(q * 0.5 - (o.gx % 0.5), 0, 0); gg.add(a, b2); }
      }
      const V = Array.isArray(c.view) ? c.view : VIEWS[c.view || 'full'];
      const k = c.scale || 1;
      const cam = new THREE.PerspectiveCamera(V[4], w / h, 0.05, 100);
      const ty = V[0] * k;
      // החזית של הדמות ב-‎-Z
      const an = V[3];
      cam.position.set(Math.sin(an) * V[1], V[2] * k, -Math.cos(an) * V[1]);
      cam.lookAt(0, ty, c.lz || 0);
      const d = new THREE.DirectionalLight(L.sun, L.sunI);
      // האור ביחס למצלמה (שהפנים יהיו מוארות תמיד באותה צורה): c.fixedSun מבטל
      const a0 = c.fixedSun ? 0 : an;
      const dx = L.dir[0], dz = L.dir[2];
      d.position.set((dx * Math.cos(a0) - dz * Math.sin(a0)) * 6, L.dir[1] * 6, (dx * Math.sin(a0) + dz * Math.cos(a0)) * 6);
      if (c.shadow !== false) { d.castShadow = true; d.shadow.mapSize.set(1024, 1024); const S = d.shadow.camera; S.left = S.bottom = -2.4; S.right = S.top = 2.4; S.near = 0.5; S.far = 14; d.shadow.normalBias = 0.02; d.shadow.bias = -0.0005; }
      d.target.position.set(0, 0.9, 0);
      sc.add(d, d.target);
      const cx = (i % cols) * w, cy = (rows - 1 - Math.floor(i / cols)) * h;
      renderer.setViewport(cx, cy, w, h); renderer.setScissor(cx, cy, w, h);
      renderer.render(sc, cam);
      info.push([c.who, c.lod || 0, o.tris]);
      o.dispose();
    });
    return info;
  },
  parts(who, lod = 0) { const o = buildNpc({ ...LOOKS.characters[who], id: who }, { lods: [lod] }); const r = o.parts && o.parts[0]; o.dispose(); return r; },
  // זמן בנייה (ms) לדמות — חציון של n
  buildTime(who, n = 5) {
    const ts = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      const o = who === 'yosef' ? buildCharacter() : buildNpc({ ...LOOKS.characters[who], id: who });
      ts.push(performance.now() - t0);
      o.dispose();
    }
    ts.sort((a, b) => a - b);
    return { first: ts, med: ts[n >> 1] };
  },
};
window.__READY = true;
