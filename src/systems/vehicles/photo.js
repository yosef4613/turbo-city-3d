// צילום של הרכבים עצמם לתפריטים (בקשת הבעלים, 30.12: "צריך תמונות כמו שזה באמת על הכביש ובמשחק ולא ציור פשוט").
// אותו מודל בדיוק (ברמה המלאה), אותם חומרים — צבע, זכוכית, פנסים, גלגלים — ואותו מצייר; רק הבמה אחרת: רחוב ביום, והרכב באמצע.
// איך: הגאומטריה נבנית ב-Worker (geo_worker.js — בלי תקיעות); render.offscreen מצייר רכב אחד בפריים אל פינת הקנבס, לפני הציור
// הרגיל, ומשם הוא מועתק לקנבס של הכרטיס ונשמר. הגאומטריה והחומרים משתחררים מיד אחרי הצילום; נשאר רק מה שמסתובב עכשיו.
//
// const P = ctx.api('vehicles').photo();
//   P.warm()                                              — מקמפל את החומרים ברקע (לקרוא כשמתקרבים; גם פתיחת המסך קוראת)
//   P.shot({ type, color, custom? }, canvas) → Promise    — תמונה לכרטיס; מהמטמון — מיד
//   P.turn({ type, color, custom? }, canvas)              — מסתובב לאט, עד turn(null). color משתנה → אותו רכב נצבע
//   P.drop()                                              — המסך נסגר: מה שעוד לא צולם מתבטל, והזיכרון משתחרר (התמונות נשארות)
import * as THREE from 'three';
import { mkInfo, resolveType, baseOf } from './specs.js';
import { LOOK } from './geo.js';
import { deser } from './geo_unpack.js';
import { packGeo } from './geo_pack.js';
import { paintMaterial, glassMaterial, detailMaterial, lightMaterial, glowMaterial, fallbackEnv, swapNightK, tuneLook, LG } from './materials.js';
import { tuneOf } from './tune.js';
import { lightingAt } from '../render/sun.js';

const TOD = 15.2, FOV = 20, KEEP = 90, YAW = Math.PI + 0.62, SPIN = 0.42; // שעת הצילום · שדה הראייה · תמונות במטמון · הזווית של הכרטיס · רדיאנים בשנייה
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _v = new THREE.Vector3(), _vp = new THREE.Vector4(), _sc = new THREE.Vector4();

let one = null;
export function carPhoto(ctx) { return one || (one = create(ctx)); }

// הרחוב שמאחור: חנויות עם סוככים, חלונות ועצים, מטושטשים כמו בצילום. מצויר בקוד, פעם אחת (44×9 מטר)
function backTex() {
  const c = document.createElement('canvas'), W = c.width = 1408, H = c.height = 288, g = c.getContext('2d'), M = 32;
  g.fillStyle = '#c8dbe8'; g.fillRect(0, 0, W, H);
  g.filter = 'blur(3.5px)';
  const wall = ['#d9c7a8', '#c7b08c', '#e4d8c2', '#b9a789', '#d6bf9b', '#cbbda6'], cloth = ['#b8432f', '#2f6f8f', '#3f7f55', '#c98a2c', '#7a4f7f'];
  for (let x = -30, i = 0; x < W + 30; i++) {
    const w = 5 * M + ((i * 41) % 60);
    g.fillStyle = wall[i % wall.length]; g.fillRect(x, 0, w, H - 14);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + w - 5, 0, 5, H);
    for (let k = 0; k < 3; k++) { const wx = x + 16 + k * ((w - 24) / 3); g.fillStyle = '#6f8796'; g.fillRect(wx, 26, 30, 56); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(wx, 26, 30, 5); } // קומה ראשונה
    g.fillStyle = '#33424f'; g.fillRect(x + 14, 158, w - 64, 104); g.fillStyle = 'rgba(255,226,164,.55)'; g.fillRect(x + 22, 170, w - 82, 46); g.fillStyle = '#7d6a55'; g.fillRect(x + w - 42, 158, 28, 112); // חלון ראווה ודלת
    const a = cloth[i % cloth.length]; g.fillStyle = a; g.beginPath(); g.moveTo(x + 8, 128); g.lineTo(x + w - 10, 128); g.lineTo(x + w - 2, 162); g.lineTo(x, 162); g.fill(); // סוכך
    g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < w - 20; k += 26) g.fillRect(x + 8 + k, 128, 11, 33);
    x += w;
  }
  for (let k = 0; k < 9; k++) { const tx = 70 + k * 164, r = 38 + ((k * 7) % 12); g.fillStyle = '#6a563e'; g.fillRect(tx - 4, 150, 8, 126); for (const [a, b, q, f] of [[0, 104, 1, '#5d8650'], [24, 124, 0.7, '#729a5b'], [-25, 126, 0.72, '#4f7746'], [6, 80, 0.65, '#7fa665']]) { g.fillStyle = f; g.beginPath(); g.arc(tx + a, b, r * q, 0, 7); g.fill(); } }
  g.fillStyle = '#b7b1a3'; g.fillRect(-10, H - 16, W + 20, 30);
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// הכביש: אספלט, קו לבן בצד הרחוק, ובהירות שיורדת לשוליים
function roadTex() {
  const c = document.createElement('canvas'), S = c.width = c.height = 512, g = c.getContext('2d');
  g.fillStyle = '#6b6e72'; g.fillRect(0, 0, S, S);
  const D = g.getImageData(0, 0, S, S), d = D.data; let q = 7; for (let i = 0; i < d.length; i += 4) { q = (q * 1103515245 + 12345) & 0x7fffffff; const n = ((q >> 12) % 23) - 11; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(D, 0, 0);
  g.fillStyle = 'rgba(238,238,230,.85)'; g.fillRect(0, 128, S, 6);
  g.fillStyle = '#a9a498'; g.fillRect(0, 0, S, 84); g.fillStyle = '#c9c5b8'; g.fillRect(0, 84, S, 7); g.fillStyle = 'rgba(30,32,36,.35)'; g.fillRect(0, 91, S, 5);
  const v = g.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, 330); v.addColorStop(0, 'rgba(255,255,255,.10)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(12,16,22,.32)'); g.fillStyle = v; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function shadeTex() {
  const c = document.createElement('canvas'), S = c.width = c.height = 128, g = c.getContext('2d');
  g.filter = 'blur(9px)'; g.fillStyle = 'rgba(8,10,14,.78)'; g.fillRect(22, 22, S - 44, S - 44);
  return new THREE.CanvasTexture(c);
}

function create(ctx) {
  const R = () => { try { return ctx.api('render'); } catch { return null; } };
  const pics = new Map(), jobs = [];               // תמונות מוכנות: key → canvas · תור הכרטיסים
  let S = null, warmP = null, keeper = null, busy = false, big = null, raf = 0, lastT = 0, gen = 0;
  const stats = { shots: 0, turns: 0, cached: 0, ms: 0 };
  const keyOf = (q) => `${q.type}|${q.color}|${q.custom ? JSON.stringify(q.custom) : ''}${q.view ? '|' + q.view : ''}`;

  // ---------- הבמה ----------
  function stage() {
    if (S) return S;
    const r = R().renderer(), scene = new THREE.Scene(), L = lightingAt(TOD), lin = (c, v) => c.setRGB(v[0], v[1], v[2], THREE.SRGBColorSpace);
    const sun = new THREE.DirectionalLight(0xffffff, L.sunInt); lin(sun.color, L.sunColor); sun.position.set(6, 9, 8);
    const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, L.hemiInt * 1.15); lin(hemi.color, L.hemiSky); lin(hemi.groundColor, L.hemiGround);
    const env = fallbackEnv(r); scene.environment = env; scene.background = new THREE.Color('#cfe0ea');
    const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false, ...o });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(44, 9), flat(backTex())); back.position.set(0, 4.4, -13);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(44, 34), flat(roadTex())); road.material.map.wrapS = THREE.RepeatWrapping; road.rotation.x = -Math.PI / 2; road.position.z = 0;
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat(shadeTex(), { transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.012; shade.renderOrder = 1;
    const spot = new THREE.Group(); spot.add(shade); scene.add(sun, hemi, back, road, spot);
    const cam = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.3, 90);
    return (S = { scene, spot, shade, cam, env, exposure: L.exposure * 1.14, k: L.envInt, sky: L });
  }

  // ---------- הגאומטריה (Worker) ----------
  let wk = null, wkDead = false; const waiting = [];
  const style = (info) => (info.kind === 'boat' ? null : info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy'));
  function pump() { const q = waiting.find((w) => !w.sent); if (!q || waiting.some((w) => w.sent)) return; q.sent = true; wk.postMessage(q.msg); }
  function geo(info, custom) {
    const msg = { type: baseOf(info.id), lod: false, custom: custom || null, key: null, style: style(info), again: true };
    const here = () => { const r = packGeo(msg.type, false, msg.style, msg.custom); return r && r.G; };
    if (typeof Worker === 'undefined' || wkDead) return Promise.resolve(copyOf(here()));
    if (!wk) {
      try { wk = new Worker(new URL('./geo_worker.js', import.meta.url), { type: 'module' }); } catch { wkDead = true; return Promise.resolve(copyOf(here())); }
      wk.onmessage = (e) => { const w = waiting.shift(); if (w) w.res(e.data && e.data.ok ? e.data.G : null); if (waiting.length) pump(); };
      wk.onerror = () => { wkDead = true; try { wk.terminate(); } catch { /* */ } wk = null; for (const w of waiting.splice(0)) w.res(null); };
    }
    return new Promise((res) => { waiting.push({ msg, res, sent: false }); pump(); });
  }
  // בלי Worker: המערכים שייכים למטמון של buildCar — עובדים על עותק, כדי שהשחרור שלנו לא ייגע במשחק
  function copyOf(G) { if (G) for (const k of ['shell', 'glass', 'detail', 'lights', 'flame', 'glowGeo', 'wheelGeo']) { const g = G[k]; if (g) { for (const a of Object.values(g.attrs)) a[0] = a[0].slice(); if (g.idx) g.idx = g.idx.slice(); } } return G; }

  // ---------- הרכב ----------
  async function build(q) {
    const info = mkInfo(resolveType ? resolveType(q.type) : q.type); if (!info) return null;
    const tune = info.kind !== 'boat' ? tuneOf(info, q.custom) : null, D = await geo(info, info.kind === 'boat' ? q.custom : tune && tune.gkey ? tune.st : null); if (!D) return null;
    if (D.look && !LOOK.has(info.id)) LOOK.set(info.id, D.look);
    const s = stage(), env = R().envMap() || s.env, boat = info.kind === 'boat', mats = [], geos = [], grp = new THREE.Group();
    const G = (d) => { const g = deser(d); if (g) geos.push(g); return g; }, M = (m) => { mats.push(m); return m; };
    // הבנייה עם המפה של המשחק (setEnv משותף לכולם); המפה של הבמה מוחלפת רק לרגע הציור
    const paint = M(paintMaterial(new THREE.Color(q.color || '#8a8f96'), env, baseOf(info.id))), glassM = M(glassMaterial(env)), lightM = M(lightMaterial(env, 'photo')), glowM = M(glowMaterial(lightM.userData.U));
    const detailM = M(detailMaterial(env, { value: new THREE.Vector4(0, info.r ? info.r - 0.05 : 0, info.zR ? info.zR - 0.43 : 0, info.id === 'bicycle' ? 1 : 0) }));
    if (tune) tuneLook(tune.st, baseOf(info.id), { paint, glass: glassM, lights: lightM });
    paint.userData.type = null; // look.js לא מחליף כאן לרמת הביניים
    const add = (g, m) => { if (!g) return null; const o = new THREE.Mesh(g, m); o.frustumCulled = false; grp.add(o); return o; };
    add(G(D.shell), paint); add(G(D.glass), glassM); add(G(D.detail), detailM); add(G(D.lights), lightM); const glow = add(G(D.glowGeo), glowM); if (glow) glow.renderOrder = 4;
    if (D.sail) { const o = add(G(D.sail.geo), detailM); o.position.set(...D.sail.pivot); }
    let wheels = null;
    if (D.wheelGeo && D.wheels && D.wheels.length) {
      wheels = new THREE.InstancedMesh(G(D.wheelGeo), detailM, D.wheels.length); wheels.frustumCulled = false;
      D.wheels.forEach((w, i) => { _m.makeRotationY((w.front ? 0.3 : 0) * (info.form ? 0 : 1) + (w.left ? Math.PI : 0)); _r.makeRotationX(0); _m.multiply(_r); _m.setPosition(w.x, w.y, w.z); wheels.setMatrixAt(i, _m); });
      grp.add(wheels);
    }
    if (D.door) { const hz = D.door[0] - info.len / 2, hx = D.doorHx || 0; paint.userData.U.uDoor.value.set(hz, hx, 0, 0); glassM.userData.U.uDoor.value.set(hz, hx, 0, 0); }
    const U = lightM.userData.U.uL.value; U.fill(0); U[LG.aux] = 0.2; // פנסים כבויים = רכב ריק (look.js: בלי נהג)
    if (info.sc) grp.scale.set(info.sc[0], info.sc[1], info.sc[2]);
    if (boat) grp.position.y = (info.b && info.b.draft) || 0; // סירה — על המבדוק, השוקע מעל הקרקע
    const bb = new THREE.Box3(); for (const g of geos) { g.computeBoundingBox(); } bb.setFromObject(grp.children[0]); const det = new THREE.Box3().setFromObject(grp.children[2] || grp.children[0]); bb.union(det); if (bb.min.y > 0 || !boat) bb.min.y = 0;
    return { info, grp, paint, mats, look: (st) => tuneLook(st, baseOf(info.id), { paint, glass: glassM, lights: lightM }), gkey: tune ? tune.gkey : '', std: [paint, glassM, detailM, lightM], bb, dispose() { grp.removeFromParent(); for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); if (wheels) wheels.dispose(); } };
  }

  // r8-tuning — view: הזווית שבה רואים חלק מסוים של הרכב. [סיבוב, החלק מהאורך (מהחרטום) 0–1 … 0–1, החלק מהגובה 0–1 … 0–1, גובה המצלמה]
  // wheel — הגלגל הקדמי; side — כל הצד; front / rear / back (נמוך) / top
  const VIEW = { wheel: [Math.PI / 2 + 0.24, 0.02, 0.36, 0, 0.62, 0.55], side: [Math.PI / 2 + 0.3, 0, 1, 0, 1, 0.95], front: [Math.PI + 0.55, 0, 0.42, 0, 0.9, 0.9], rear: [0.62, 0.52, 1, 0.3, 1.04, 1.5], back: [0.34, 0.72, 1, 0, 0.72, 0.62], top: [Math.PI + 0.75, 0.12, 0.95, 0.35, 1.18, 2.1] };
  function aimView(car, name, asp) {
    const V = VIEW[name] || VIEW.side, { cam, spot, shade } = stage(), b = car.bb, h = b.max.y, l = b.max.z - b.min.z, w = b.max.x - b.min.x, yaw = V[0];
    const small = car.info.form === 'bike'; // אופנוע קטן ממילא: תמיד כולו
    const z0 = b.min.z + l * (small ? 0 : V[1]), z1 = b.min.z + l * (small ? 1 : V[2]), y0 = h * (small ? 0 : V[3]), y1 = h * (small ? 1 : V[4]), cz = (z0 + z1) / 2, cx = name === 'wheel' && !small ? -w * 0.5 : 0; // הצד שפונה למצלמה (yaw ≈ 90°) הוא ‎-x
    spot.rotation.y = yaw; car.grp.position.x = -cx; car.grp.position.z = -cz; if (car.grp.parent !== spot) { for (const o of [...spot.children]) if (o !== shade) spot.remove(o); spot.add(car.grp); }
    shade.scale.set(w * 1.5, l * 1.3, 1); shade.position.x = -cx; shade.position.z = (b.min.z + b.max.z) / 2 - cz;
    cam.aspect = asp; cam.updateProjectionMatrix();
    const T = Math.tan((FOV * Math.PI) / 360), hx = name === 'wheel' && !small ? 0.05 : w / 2, hz = (z1 - z0) / 2, ty = (y0 + y1) / 2, wide = Math.abs(Math.cos(yaw)) * hx + Math.abs(Math.sin(yaw)) * hz, tall = (y1 - y0) / 2, d = Math.max(wide / (T * asp), tall / T) * 1.08 + Math.abs(Math.sin(yaw)) * hx + Math.abs(Math.cos(yaw)) * hz;
    cam.position.set(0, ty + V[5] * 0.5 + d * 0.06 * V[5], d); cam.lookAt(0, ty, 0); cam.updateMatrixWorld();
  }
  // המצלמה: הכי קרוב שכל הרכב נכנס, בכל גודל — מאופניים ועד לימוזינה
  function aim(car, yaw, asp, wide) {
    const { cam, spot, shade } = stage(), b = car.bb, h = b.max.y, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, w = b.max.x - b.min.x, l = b.max.z - b.min.z;
    spot.rotation.y = yaw; car.grp.position.x = -cx; car.grp.position.z = -cz; if (car.grp.parent !== spot) { for (const o of [...spot.children]) if (o !== shade) spot.remove(o); spot.add(car.grp); }
    shade.scale.set(w * 1.5, l * 1.3, 1); shade.position.x = shade.position.z = 0;
    cam.aspect = asp; cam.updateProjectionMatrix();
    const T = Math.tan((FOV * Math.PI) / 360), ty = h * 0.47, cy = Math.max(1.0, h * 0.95), fit = wide ? 0.93 : 1.0; let d = 2;
    const rad = wide ? Math.hypot(w, l) / 2 : 0; // כשהוא מסתובב — מרחק אחד לכל הזוויות
    for (let i = 0; i < 90; i++) {
      cam.position.set(0, cy + d * 0.06, d); cam.lookAt(0, ty, 0); cam.updateMatrixWorld(); let ok = true;
      const P = wide ? [[-rad * 0.93, 0, 0], [rad * 0.93, 0, 0], [-rad * 0.6, h, 0], [rad * 0.6, h, 0], [0, 0, rad * 0.95], [0, h, 0]] : [];
      if (!wide) for (const x of [-w / 2, w / 2]) for (const z of [-l / 2, l / 2]) for (const y of [0, h * 0.9]) P.push([x * Math.cos(yaw) + z * Math.sin(yaw), y, -x * Math.sin(yaw) + z * Math.cos(yaw)]);
      for (const p of P) { _v.set(p[0], p[1], p[2]).applyMatrix4(cam.matrixWorldInverse); const f = -_v.z * T; if (-_v.z < 0.6 || Math.abs(_v.x) > f * asp * fit || Math.abs(_v.y) > f * fit) { ok = false; break; } }
      if (ok) break; d *= 1.035;
    }
  }
  // מצב המצייר כמו בציור הרגיל של low: ישר לקנבס, עם הטון של המשחק. מחזיר פונקציה שמחזירה הכול
  function enter(r, s, car) {
    const o = { tm: r.toneMapping, ex: r.toneMappingExposure, ac: r.autoClear, rt: r.getRenderTarget(), st: r.getScissorTest(), k: swapNightK(1), sm: r.shadowMap.autoUpdate, sn: r.shadowMap.needsUpdate };
    r.getViewport(_vp); r.getScissor(_sc); const vp = _vp.clone(), sc = _sc.clone();
    r.toneMapping = R().toneMapping(); r.toneMappingExposure = s.exposure; r.autoClear = true; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(null);
    if (car) for (const m of car.std) { m.envMap = s.env; m.envMapIntensity = s.k; }
    return () => { r.setViewport(vp); r.setScissor(sc); r.setScissorTest(o.st); r.toneMapping = o.tm; r.toneMappingExposure = o.ex; r.autoClear = o.ac; r.shadowMap.autoUpdate = o.sm; r.shadowMap.needsUpdate = o.sn; swapNightK(o.k); r.setRenderTarget(o.rt); };
  }
  function draw(r, car, yaw, cv, wide, view) {
    const s = stage(), gl = r.domElement, pr = r.getPixelRatio(), asp = cv.width / cv.height, t0 = performance.now();
    let w = Math.min(gl.width, cv.width * 2), h = Math.round(w / asp); if (h > gl.height) { h = gl.height; w = Math.round(h * asp); } w = Math.floor(w);
    if (view) aimView(car, view, asp); else aim(car, yaw, asp, wide);
    const back = enter(r, s, car);
    try {
      r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true);
      r.render(s.scene, s.cam);
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(gl, 0, gl.height - h, w, h, 0, 0, cv.width, cv.height);
    } finally { back(); }
    stats.ms = Math.round((performance.now() - t0) * 10) / 10;
  }
  const frame = (fn) => new Promise((res) => R().offscreen((r) => { try { fn(r); res(true); } catch (e) { ctx.warn('צילום רכב: ' + (e && e.message)); res(false); } }));

  // ---------- חימום ----------
  // רכב אחד ("השומר") נשאר בזיכרון: כל עוד הוא חי, התוכניות שלו לא נמחקות וכל שאר הרכבים משתמשים בהן
  function warm() {
    return warmP || (warmP = (async () => {
      const r = R() && R().hasWebGL() && R().renderer(); if (!r) return false;
      await frame(() => stage());
      keeper = await build({ type: 'bicycle', color: '#c8312b' }); if (!keeper) return false;
      await frame((q) => { const s = stage(); aim(keeper, YAW, 1.6, false); const back = enter(q, s, keeper); try { s.ready = q.compileAsync(s.scene, s.cam); } finally { back(); } });
      if (S.ready && !(ctx.sync ?? ctx.test)) await Promise.race([S.ready, new Promise((f) => setTimeout(f, 8000))]);
      return true;
    })().catch((e) => { ctx.warn('צילום הרכבים לא זמין: ' + (e && e.message)); return false; }));
  }

  // ---------- כרטיסים ----------
  function shot(q, cv) {
    const k = keyOf(q) + '|' + cv.width, hit = pics.get(k);
    if (hit) { cv.getContext('2d').drawImage(hit, 0, 0, cv.width, cv.height); stats.cached++; return Promise.resolve(true); }
    return new Promise((res) => { jobs.push({ q, k, cv, res, gen }); run(); });
  }
  async function run() {
    if (busy) return; busy = true;
    if (await warm()) while (jobs.length) {
      const i = Math.max(0, jobs.findIndex((j) => j.cv.dataset.seen === '1')), j = jobs.splice(i, 1)[0]; // קודם מה שעל המסך
      const hit = pics.get(j.k); if (hit) { j.cv.getContext('2d').drawImage(hit, 0, 0); j.res(true); continue; }
      const car = await build(j.q).catch(() => null); if (!car || j.gen !== gen) { if (car) car.dispose(); j.res(false); continue; }
      const ok = await frame((r) => { const c = document.createElement('canvas'); c.width = j.cv.width; c.height = j.cv.height; draw(r, car, YAW, c, false, j.q.view); pics.set(j.k, c); j.cv.getContext('2d').drawImage(c, 0, 0); });
      car.dispose(); stats.shots++; if (pics.size > KEEP) pics.delete(pics.keys().next().value); j.res(ok);
    } else for (const j of jobs.splice(0)) j.res(false);
    busy = false;
  }

  // ---------- הרכב הגדול, שמסתובב ----------
  async function turn(q, cv) {
    if (!q) { stopBig(); return false; }
    const k = q.type + '|' + (q.custom ? JSON.stringify(q.custom) : '');
    if (big && big.k === k && big.car) { big.cv = cv; if (big.q.color !== q.color) { big.q = q; big.car.paint.color.set(q.color); } spin(); return true; }
    if (q.look) return turnTuned(q, cv, k);
    const me = { k, q, cv, car: null, yaw: YAW, t: 0 }; const old = big; big = me; if (old && old.car) old.car.dispose(); dropKept();
    if (!(await warm()) || big !== me) return false;
    const car = await build(q).catch(() => null); if (!car) return false; if (big !== me) { car.dispose(); return false; }
    me.car = car; car.paint.color.set(me.q.color); spin(); return true;
  }
  // r8-tuning — מסך השדרוגים: אותו רכב מחליף חלקים. q.look — הזווית שבה רואים את החלק (VIEW): הרכב מסתובב אליה ומתנדנד סביבה.
  // הרכב הקודם נשאר על המסך עד שהחדש בנוי; שלושה אחרונים נשמרים, כך שלפני / אחרי מתחלפים מיד. עטיפה, חלונות ולוחית — באותו רכב, מיד
  const kept = new Map(); let want = 0;
  function dropKept(but) { for (const [k, c] of kept) if (c !== but) { c.dispose(); kept.delete(k); } }
  async function turnTuned(q, cv, k) {
    const my = ++want, info = mkInfo(resolveType(q.type)), t = tuneOf(info, q.custom), gk = q.type + '|' + (t ? t.gkey : '');
    if (!big || !big.tuned) { stopBig(); big = { tuned: true, car: null, yaw: YAW, t: 0, cv, k, q }; } const me = big; me.cv = cv; me.q = q; me.goal = (VIEW[q.look] || VIEW.side)[0];
    if (!(await warm()) || big !== me || my !== want) return false;
    let car = kept.get(gk);
    if (!car) {
      car = await build({ type: q.type, color: q.color, custom: q.custom }).catch(() => null); if (!car) return false;
      if (big !== me) { car.dispose(); return false; } if (kept.has(gk)) { car.dispose(); car = kept.get(gk); }
      kept.set(gk, car); if (kept.size > 3) for (const [k0, c0] of kept) if (c0 !== car && c0 !== me.car) { c0.dispose(); kept.delete(k0); break; }
    }
    if (big !== me || my !== want) return false;
    car.paint.color.set(q.color); car.look(t ? t.st : null); me.car = car; me.k = k; me.cv.dataset.car = k; spin(); return true;
  }
  /** גרירה בעכבר על הרכב הגדול */
  function nudge(d) { if (big && big.tuned) { big.yaw += d; big.drag = 2.5; } }
  function stopBig() { cancelAnimationFrame(raf); raf = 0; if (big && big.car && !big.tuned) big.car.dispose(); dropKept(); big = null; }
  let queued = false;
  function spin() {
    if (raf) return; lastT = 0;
    const tick = (t) => {
      raf = 0; if (!big || !big.car) return; const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0; lastT = t; big.t += dt;
      if (big.tuned) { if (big.drag > 0) big.drag -= dt; else { let e = big.goal + Math.sin(big.t * 0.55) * 0.22 - big.yaw; e -= Math.round(e / (Math.PI * 2)) * Math.PI * 2; big.yaw += e * Math.min(1, dt * 3.2); } } else if (big.t > 0.8) big.yaw += dt * SPIN;
      if (!queued) { queued = true; const me = big; R().offscreen((r) => { queued = false; if (big === me && me.car && me.cv.isConnected) { draw(r, me.car, me.yaw, me.cv, true); stats.turns++; me.cv.dataset.on = '1'; } }); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function drop() { gen++; for (const j of jobs.splice(0)) j.res(false); stopBig(); if (wk && !waiting.length) { wk.terminate(); wk = null; } }
  ctx.on('render:context-lost', () => { S = null; warmP = null; keeper = null; stopBig(); });
  return { warm, shot, turn, nudge, drop, has: (q, w) => pics.has(keyOf(q) + '|' + w), stats: () => ({ ...stats, left: jobs.length, pics: pics.size, big: big ? big.k : null, ready: !!keeper }) };
}
