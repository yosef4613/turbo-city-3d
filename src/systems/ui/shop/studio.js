// הסטודיו: מצלם כל דבר שנמכר, על במה, מתוך המשחק עצמו (בקשת הבעלים, 30.12: "מסכי בחירה גדולים ומעוצבים מחדש עם תמונות",
// "כמו שזה באמת … ולא ציור פשוט"). אותה שיטה כמו צילום הרכבים (vehicles/photo.js): render.offscreen — עבודה אחת בפריים, לפני הציור הרגיל.
//
//   const S = studio(ctx);
//   S.warm()                                     — החומרים מתקמפלים ברקע (כשנכנסים למקום)
//   S.shot(subject, canvas, { set, yaw }) → Promise  — תמונה לכרטיס; מהמטמון — מיד. canvas.dataset.seen='1' — קודם מה שרואים
//   S.turn(subject, canvas, { set })             — התמונה הגדולה, מסתובבת לאט; turn(null) עוצר
//   S.drop()                                     — המסך נסגר: מה שלא צולם מתבטל, והזיכרון משתחרר (התמונות הקטנות נשארות)
// subject: { model: 'loaf', o: {…} } — מוצר (models/) · { wear: מראה מלא, focus: 'head'|'body'|'legs'|'feet'|'all' } — יוסף לובש
// set — הבמה: 'wood' | 'marble' | 'slate' | 'linen' | 'white' | 'steel' | 'velvet' | 'planks' | 'ice' | 'grass' | 'dark' (צבע הרקע: bg)
import * as THREE from 'three';
import { createKit } from './models/kit.js';
import { MODELS } from './models/index.js';

const FOV = 24, KEEP = 220, SPIN = 0.45, T2 = Math.tan((FOV * Math.PI) / 360);
export const SETS = {
  wood: ['#8a5a34', '#5d3a20', '#f3dfc0'], marble: ['#ece9e4', '#cfcac2', '#f7f3ec'], slate: ['#3a3f45', '#25292e', '#8d98a3'], linen: ['#e9dfcc', '#d9ccb4', '#f6efe2'], white: ['#f4f6f7', '#dfe6ea', '#ffffff'], steel: ['#9aa4ac', '#6e7880', '#d5dde3'],
  velvet: ['#4a1626', '#2c0c17', '#8a3a4c'], planks: ['#7d8d96', '#55656e', '#b9d6e4'], ice: ['#dcecf3', '#b5d3e0', '#eef8fc'], grass: ['#6f9a4d', '#4d7434', '#cfe6f2'], dark: ['#1c2026', '#101318', '#3b4654'], sand: ['#e2c99a', '#c9ab76', '#cfe8f2'], blue: ['#2c5f8a', '#1c4164', '#a9cbe4'],
};
let one = null;
export const studio = (ctx) => one || (one = create(() => { try { return ctx.api('render'); } catch { return null; } }, { warn: ctx.warn, on: (e, f) => ctx.on(e, f), sync: !!(ctx.sync ?? ctx.test), ctx }));

// החומר: צבע לקודקוד, ולכל קודקוד חספוס, מתכת וגרגר משלו — תוכנית שיידר אחת לכל המוצרים
function patch(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; attribute vec2 aA; varying vec4 vM; varying vec2 vA; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM; vA = aA; vO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vM; varying vec2 vA; varying vec3 vO;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat gr = vM.z > 0.001 ? n3(vO * vM.w) * 0.6 + n3(vO * vM.w * 2.7 + 3.0) * 0.4 - 0.5 : 0.0; diffuseColor.rgb *= 1.0 + gr * vM.z * 1.5; diffuseColor.a *= vA.x;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.x - gr * vM.z * 0.8, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vM.z > 0.001) { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(gr), hy = dFdy(gr); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 gd = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - gd * vM.z * 0.7); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vA.y;')
      // זכוכית: הברק נשאר אטום גם כשהגוף שקוף
      .replace('#include <opaque_fragment>', '#ifdef GLASSY\nfloat fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0); diffuseColor.a = clamp(diffuseColor.a + fr * 0.6 + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.45)), 0.0, 1.0);\n#endif\n#include <opaque_fragment>');
  };
  return m;
}

function create(R, env0) {
  const pics = new Map(), jobs = [], stats = { shots: 0, cached: 0, turns: 0, ms: 0, build: 0 };
  let S = null, warmP = null, busy = false, gen = 0, big = null, raf = 0;
  const people = env0.ctx ? import('./people.js').then((m) => m.createPeople(env0.ctx), () => null) : Promise.resolve(null);

  // ---------- הבמה ----------
  function softbox(r) { // סביבת האור של סטודיו: חדר בהיר, שני פנסי בד גדולים וחלון
    const sc = new THREE.Scene(), g = new THREE.BoxGeometry(1, 1, 1), dis = [g], add = (c, k, x, y, z, w, h, d, side) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: side || THREE.FrontSide }); dis.push(m); const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.scale.set(w, h, d); sc.add(q); };
    add('#c9c4bc', 0.95, 0, 3, 0, 24, 14, 24, THREE.BackSide); add('#fff4e2', 7, -8, 6, 5, 0.3, 6, 6); add('#e8f2ff', 4.2, 9, 5, 2, 0.3, 7, 5); add('#ffffff', 5, 0, 9.4, 1, 9, 0.3, 5); add('#b0a596', 0.8, 0, -3.8, 0, 24, 0.4, 24); add('#ffffff', 2.4, 3, 4, 11, 5, 3, 0.3);
    const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(sc, 0.03).texture; pm.dispose(); for (const d of dis) d.dispose(); return t;
  }
  function floorTex(kind) {
    const [a, b] = SETS[kind], c = document.createElement('canvas'), W = c.width = c.height = 512, g = c.getContext('2d'), rn = ((q) => () => { q = (q * 1103515245 + 12345) & 0x7fffffff; return q / 0x7fffffff; })(kind.length * 977 + 3); g.fillStyle = a; g.fillRect(0, 0, W, W);
    if (kind === 'wood' || kind === 'planks') { const n = kind === 'wood' ? 6 : 8, h = W / n; for (let i = 0; i < n; i++) { g.globalAlpha = 0.1 + rn() * 0.25; g.fillStyle = rn() < 0.5 ? b : '#ffffff'; g.fillRect(0, i * h, W, h); for (let k = 0; k < 26; k++) { g.globalAlpha = 0.05 + rn() * 0.16; g.strokeStyle = b; g.lineWidth = 0.6 + rn() * 1.8; const y = i * h + rn() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + rn() * 10 - 5, W * 0.6, y + rn() * 10 - 5, W, y + rn() * 6 - 3); g.stroke(); } g.globalAlpha = 0.6; g.fillStyle = '#1a0f08'; g.fillRect(0, i * h, W, 2); } }
    else if (kind === 'marble' || kind === 'slate') { for (let k = 0; k < 26; k++) { g.filter = 'blur(2.5px)'; g.globalAlpha = 0.04 + rn() * 0.1; g.strokeStyle = kind === 'marble' ? '#8d867c' : '#aab4bd'; g.lineWidth = 0.6 + rn() * 2.4; let x = rn() * W, y = rn() * W; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 7; i++) { x += (rn() - 0.3) * 90; y += (rn() - 0.5) * 80; g.lineTo(x, y); } g.stroke(); } }
    else if (kind === 'linen' || kind === 'velvet') { for (let i = 0; i < W; i += 3) { g.globalAlpha = 0.06 + rn() * 0.08; g.fillStyle = i % 2 ? b : '#ffffff'; g.fillRect(i, 0, 1.5, W); g.fillRect(0, i, W, 1.5); } }
    else if (kind === 'steel') { for (let i = 0; i < W; i += 1.5) { g.globalAlpha = 0.05 + rn() * 0.1; g.fillStyle = rn() < 0.5 ? b : '#ffffff'; g.fillRect(0, i, W, 1.2); } }
    else { const n = kind === 'grass' ? 9000 : 2600; for (let i = 0; i < n; i++) { g.globalAlpha = 0.05 + rn() * 0.2; g.fillStyle = rn() < 0.5 ? b : '#ffffff'; const x = rn() * W, y = rn() * W; g.fillRect(x, y, kind === 'grass' ? 1.4 : 2, kind === 'grass' ? 7 : 2); } }
    g.filter = 'none'; g.globalAlpha = 1; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
  function stage() {
    if (S) return S;
    const r = R().renderer(), scene = new THREE.Scene(), env = softbox(r); scene.environment = env; scene.environmentIntensity = 0.7;
    const key = new THREE.DirectionalLight(0xfff0dc, 2.3), rim = new THREE.DirectionalLight(0xdfeaff, 1.1); key.position.set(-4, 7, 5); rim.position.set(5, 5, -6);
    // הרצפה: אור במרכז ודעיכה אל צבע הרקע (הקצה נעלם) — בלי קו אופק
    const FM = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, ba: { value: new THREE.Color() }, bb: { value: new THREE.Color() }, sh: { value: null }, sb: { value: new THREE.Vector4(0, 0, 1, 1) }, rep: { value: 0.12 }, far: { value: new THREE.Vector2(3, 9) } }, vertexShader: 'varying vec3 w; varying vec4 s4; void main(){ vec4 p = modelMatrix * vec4(position,1.0); w = p.xyz; s4 = gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D t, sh; uniform vec3 ba, bb; varying vec4 s4; uniform vec4 sb; uniform float rep; uniform vec2 far; varying vec3 w;
void main(){ vec3 c = texture2D(t, w.xz * rep).rgb; float d = length(w.xz * vec2(0.8, 1.0)); vec2 q = (w.xz - sb.xy) / sb.zw + 0.5; float s = q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 ? texture2D(sh, vec2(q.x, 1.0 - q.y)).r : 0.0;
 c = c * (1.12 - 0.3 * smoothstep(0.0, far.y, d)); c = mix(c, c * vec3(0.16, 0.15, 0.17), s); vec2 u = s4.xy / s4.w * 0.5 + 0.5; vec3 bg = mix(ba, bb, smoothstep(0.05, 0.85, length((u - vec2(0.5, 0.62)) * vec2(1.25, 1.0)))); c = mix(c, bg, smoothstep(far.x, far.y, d)); gl_FragColor = vec4(c, 1.0); 
 #include <colorspace_fragment>
}` });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), FM); floor.rotation.x = -Math.PI / 2; floor.frustumCulled = false;
    const BM = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); }', fragmentShader: `uniform vec3 a, b; varying vec2 u; void main(){ float d = length((u - vec2(0.5, 0.62)) * vec2(1.25, 1.0)); gl_FragColor = vec4(mix(a, b, smoothstep(0.05, 0.85, d)), 1.0);
 #include <colorspace_fragment>
}` });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), BM); back.frustumCulled = false; FM.transparent = true; FM.depthWrite = false; FM.depthTest = false; const set = new THREE.Scene(); set.add(back, floor); // הרקע (אטום) ואז הרצפה ("שקופה") — סצנה משלהם, לפני המוצר: המיון של המשחק לא מתחשב ב-renderOrder
    const spot = new THREE.Group(); scene.add(key, rim, key.target, rim.target, spot);
    const cam = new THREE.PerspectiveCamera(FOV, 4 / 3, 0.05, 600), blank = document.createElement('canvas'); blank.width = blank.height = 8; blank.getContext('2d').fillRect(0, 0, 8, 8);
    const solid = patch(new THREE.MeshStandardMaterial({ vertexColors: true })), glass = patch(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); glass.defines = { ...glass.defines, GLASSY: 1 }; solid.side = THREE.FrontSide;
    const label = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(blank), alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // הצל: הדבר עצמו, מושטח לפי כיוון האור, מצויר שחור מלמעלה ומיטשטש בקנבס
    const ink = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide, fog: false }), inkCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 500), sc2 = new THREE.Scene(); sc2.background = new THREE.Color(0); const sg = new THREE.Group(); sg.matrixAutoUpdate = false; sc2.add(sg);
    const mkC = () => { const c = document.createElement('canvas'); c.width = c.height = 128; return c; }, shC = mkC(), shR = mkC(), shT = new THREE.CanvasTexture(shC); FM.uniforms.sh.value = shT;
    return (S = { scene, set, env, key, rim, floor, FM, BM, spot, cam, solid, glass, label, ink, inkCam, sc2, sg, shC, shR, shT, tex: new Map(), exposure: 0.6 });
  }
  function dress(s, set, bg, size) {
    const Q = SETS[set] ? set : 'marble'; if (!s.tex.has(Q)) s.tex.set(Q, floorTex(Q)); const B = SETS[Q], U = s.FM.uniforms; U.t.value = s.tex.get(Q); U.rep.value = 0.42 / size; U.far.value.set(size * 0.9, size * 2.5);
    s.BM.uniforms.a.value.set(bg ? bg[0] : B[2]); s.BM.uniforms.b.value.set(bg ? bg[1] : B[1]); U.ba.value.copy(s.BM.uniforms.a.value); U.bb.value.copy(s.BM.uniforms.b.value); s.floor.scale.setScalar(size * 40);
  }

  // ---------- מה מצלמים ----------
  const keyOf = (q) => (q.model ? 'm:' + q.model + (q.o ? JSON.stringify(q.o) : '') : 'w:' + q.key + ':' + (q.focus || 'all'));
  async function build(q) {
    const t0 = performance.now(), s = stage();
    if (q.wear) { const P = await people, h = P && (await P.make(q, s)); if (h) stats.build = Math.round(performance.now() - t0); return h; }
    const f = MODELS[q.model]; if (!f) return null; const K = createKit(); f(K, q.o || {}); const d = K.done(), g = new THREE.Group(), kill = []; if (d.solid) { g.add(new THREE.Mesh(d.solid, s.solid)); kill.push(d.solid); }
    for (const l of d.labels) { const c = document.createElement('canvas'); c.width = l.w; c.height = l.h; const x = c.getContext('2d'); l.draw(x, l.w, l.h); const t = new THREE.CanvasTexture(c), m = s.label.clone(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = t; m.roughness = l.m[0]; m.metalness = l.m[1]; g.add(new THREE.Mesh(l.g, m)); kill.push(t, m, l.g); }
    if (d.glass) { const o = new THREE.Mesh(d.glass, s.glass); o.renderOrder = 3; g.add(o); kill.push(d.glass); }
    const c = d.box.getCenter(new THREE.Vector3()); g.position.set(-c.x, -d.box.min.y, -c.z); const w = new THREE.Group(); w.add(g); w.updateMatrixWorld(true); stats.build = Math.round((performance.now() - t0) * 10) / 10;
    return { obj: w, size: d.box.getSize(new THREE.Vector3()), yaw: f.yaw ?? -0.42, pitch: f.pitch ?? 0.36, tris: d.tris, dispose() { w.removeFromParent(); for (const k of kill) k.dispose(); } };
  }
  function enter(r, s) {
    const o = { tm: r.toneMapping, ex: r.toneMappingExposure, ac: r.autoClear, rt: r.getRenderTarget(), st: r.getScissorTest(), sm: r.shadowMap.autoUpdate, sn: r.shadowMap.needsUpdate }, vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4());
    r.toneMapping = R().toneMapping(); r.toneMappingExposure = s.exposure; r.autoClear = true; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(null);
    return () => { r.setViewport(vp); r.setScissor(sc); r.setScissorTest(o.st); r.toneMapping = o.tm; r.toneMappingExposure = o.ex; r.autoClear = o.ac; r.shadowMap.autoUpdate = o.sm; r.shadowMap.needsUpdate = o.sn; r.setRenderTarget(o.rt); };
  }
  function view(r, x, y, w, h) { const p = r.getPixelRatio(); r.setViewport(x / p, y / p, w / p, h / p); r.setScissor(x / p, y / p, w / p, h / p); r.setScissorTest(true); }
  function shadow(r, s, it) {
    const { size } = it, k = 0.42, half = Math.max(size.x, size.z) * 0.72 + size.y * k * 0.9; it.obj.updateMatrixWorld(true); s.sg.add(it.obj);
    s.inkCam.left = -half; s.inkCam.right = half; s.inkCam.top = half; s.inkCam.bottom = -half; s.inkCam.position.set(size.y * k * 0.35, 400, -size.y * k * 0.35); s.inkCam.up.set(0, 0, -1); s.inkCam.lookAt(size.y * k * 0.35, 0, -size.y * k * 0.35); s.inkCam.updateProjectionMatrix();
    s.sc2.overrideMaterial = s.ink; const g = s.shC.getContext('2d'), gl = r.domElement; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
    for (const [sx, blur, a] of [[k, 5, 0.42], [k * 0.12, 2.2, 0.72]]) { s.sg.matrix.set(1, sx, 0, 0, 0, 0.001, 0, 0.01, 0, -sx, 1, 0, 0, 0, 0, 1); s.sg.updateMatrixWorld(true); view(r, 0, 0, 128, 128); r.render(s.sc2, s.inkCam); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.filter = `blur(${blur}px)`; g.drawImage(gl, 0, gl.height - 128, 128, 128, 0, 0, 128, 128); g.filter = 'none'; g.globalAlpha = 1; }
    s.shT.needsUpdate = true; s.FM.uniforms.sb.value.set(s.inkCam.position.x, s.inkCam.position.z, half * 2, half * 2); s.sg.remove(it.obj);
  }
  const _v = new THREE.Vector3(), _cs = []; for (let i = 0; i < 24; i++) _cs.push([Math.cos((i / 24) * Math.PI * 2), Math.sin((i / 24) * Math.PI * 2)]);
  function aim(s, it, yaw, asp, wide) {
    const { cam } = s, { size } = it, F = it.frame; cam.aspect = asp; cam.updateProjectionMatrix(); if (F) { cam.position.set(F.x || 0, F.y + (F.up || 0), F.d * Math.max(1, F.asp ? F.asp / asp : 1)); cam.lookAt(F.x || 0, F.y, 0); cam.updateMatrixWorld(); return; }
    const p = it.pitch, hx = size.x / 2, hz = size.z / 2, ty = size.y * 0.47, pts = [], ell = Math.abs(hx - hz) < 0.12 * Math.max(hx, hz); let d = Math.max(size.x, size.y, size.z) * 1.1;
    if (wide || ell) { const q = wide ? Math.max(hx, hz) * (ell ? 1 : 1.04) : Math.max(hx, hz); for (const [a, b] of _cs) pts.push([a * q, 0, b * q], [a * q, size.y, b * q]); } else for (const a of [-hx, hx]) for (const b of [-hz, hz]) for (const y of [0, size.y]) pts.push([(a * Math.cos(yaw) + b * Math.sin(yaw)) * 0.95, y, (-a * Math.sin(yaw) + b * Math.cos(yaw)) * 0.95]);
    for (let i = 0; i < 120; i++) { cam.position.set(0, ty + Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(0, ty, 0); cam.updateMatrixWorld(); let ok = true; for (const q of pts) { _v.set(q[0], q[1], q[2]).applyMatrix4(cam.matrixWorldInverse); const f = -_v.z * T2; if (Math.abs(_v.x) > f * asp * 0.9 || Math.abs(_v.y) > f * 0.88) { ok = false; break; } } if (ok) break; d *= 1.03; }
  }
  function draw(r, it, cv, o, yaw, wide) {
    const s = stage(), gl = r.domElement, asp = cv.width / cv.height, t0 = performance.now(); let w = Math.min(gl.width, cv.width * 2), h = Math.round(w / asp); if (h > gl.height) { h = gl.height; w = Math.floor(h * asp); }
    const back = enter(r, s); try {
      it.obj.rotation.y = yaw; const ref = it.frame ? 1.1 : Math.max(it.size.x, it.size.z, it.size.y * 0.75); dress(s, it.set || o.set, o.bg, ref); shadow(r, s, it); s.spot.add(it.obj); aim(s, it, yaw, asp, wide);
      view(r, 0, 0, w, h); r.render(s.set, s.cam); r.autoClear = false; r.clearDepth(); r.render(s.scene, s.cam); r.autoClear = true; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(gl, 0, gl.height - h, w, h, 0, 0, cv.width, cv.height); s.spot.remove(it.obj);
    } finally { back(); } stats.ms = Math.round((performance.now() - t0) * 10) / 10;
  }
  const frame = (fn) => new Promise((res) => R().offscreen((r) => { try { fn(r); res(true); } catch (e) { env0.warn('הסטודיו: ' + (e && e.message)); res(false); } }));

  // ---------- חימום ----------
  function warm() {
    return warmP || (warmP = (async () => {
      const r = R() && R().hasWebGL() && R().renderer(); if (!r) return false; await frame(() => stage());
      const it = await build({ model: 'warm' }); let ready = null;
      await frame((q) => { const s = stage(), back = enter(q, s); s.spot.add(it.obj); aim(s, it, 0, 1.3, false); dress(s, 'marble', null, 10); try { q.compile(s.set, s.cam); ready = q.compileAsync(s.scene, s.cam); } finally { back(); } }); if (ready && !env0.sync) await Promise.race([ready, new Promise((f) => setTimeout(f, 8000))]);
      S.keeper = it; it.obj.removeFromParent(); return true; // חי — כדי שהתוכניות לא יימחקו
    })().catch((e) => { env0.warn('הסטודיו לא זמין: ' + (e && e.message)); return false; }));
  }

  // ---------- כרטיסים ----------
  const setKey = (o) => (o.set || '') + (o.bg ? o.bg.join() : '');
  function shot(q, cv, o = {}) {
    const k = keyOf(q) + '|' + cv.width + 'x' + cv.height + '|' + setKey(o), hit = pics.get(k); if (hit) { cv.getContext('2d').drawImage(hit, 0, 0); stats.cached++; return Promise.resolve(true); }
    return new Promise((res) => { jobs.push({ q, k, cv, o, res, gen }); run(); });
  }
  async function run() {
    if (busy) return; busy = true;
    if (await warm()) while (jobs.length) {
      const j = jobs.splice(Math.max(0, jobs.findIndex((x) => x.cv.dataset.seen === '1')), 1)[0], hit = pics.get(j.k); if (hit) { j.cv.getContext('2d').drawImage(hit, 0, 0); j.res(true); continue; }
      if (j.gen !== gen) { j.res(false); continue; }
      const it = await build(j.q).catch((e) => { env0.warn('הסטודיו: ' + keyOf(j.q) + ' — ' + (e && e.message)); return null; }); if (!it || j.gen !== gen) { if (it) it.dispose(); j.res(false); continue; }
      const ok = await frame((r) => { const c = document.createElement('canvas'); c.width = j.cv.width; c.height = j.cv.height; draw(r, it, c, j.o, it.yaw, false); pics.set(j.k, c); j.cv.getContext('2d').drawImage(c, 0, 0); });
      it.dispose(); stats.shots++; if (pics.size > KEEP) pics.delete(pics.keys().next().value); j.res(ok);
    } else for (const j of jobs.splice(0)) j.res(false);
    busy = false;
  }

  // ---------- התמונה הגדולה ----------
  async function turn(q, cv, o = {}) {
    if (!q) { stopBig(); return false; } const k = keyOf(q) + setKey(o); if (big && big.k === k) { big.cv = cv; if (big.it) spin(); return true; }
    const me = { k, cv, o, it: null, t: 0, yaw: 0 }, old = big; big = me; if (old && old.it) old.it.dispose(); if (!(await warm()) || big !== me) return false;
    const it = await build(q).catch(() => null); if (!it) return false; if (big !== me) { it.dispose(); return false; } me.it = it; me.yaw = it.yaw; spin(); return true;
  }
  function stopBig() { cancelAnimationFrame(raf); raf = 0; if (big && big.it) big.it.dispose(); big = null; }
  let last = 0, queued = false;
  function spin() {
    if (raf) return; last = 0;
    const tick = (t) => {
      raf = 0; const me = big; if (!me || !me.it) return; const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; me.t += dt; if (me.t > 0.9) me.yaw += dt * SPIN * Math.min(1, me.t - 0.9);
      if (!queued) { queued = true; R().offscreen((r) => { queued = false; if (big === me && me.it && me.cv.isConnected) { try { draw(r, me.it, me.cv, me.o, me.yaw, true); me.cv.dataset.on = '1'; stats.turns++; } catch (e) { env0.warn('הסטודיו: ' + (e && e.message)); stopBig(); } } }); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function drop() { gen++; for (const j of jobs.splice(0)) j.res(false); stopBig(); }
  env0.on('render:context-lost', () => { S = null; warmP = null; stopBig(); });
  return { warm, shot, turn, drop, has: (n) => !!MODELS[n], names: () => Object.keys(MODELS), stats: () => ({ ...stats, left: jobs.length, pics: pics.size, big: big ? big.k : null, ready: !!(S && S.keeper) }), _frame: frame, _create: create };
}
export { create as createStudio };
