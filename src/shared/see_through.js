// רואים את הפנים מבחוץ, ואת החוץ מבפנים (בקשת הבעלים 23.12). צילום אמיתי אחד, שנאפה פעם אחת, מוקרן על "תיבה" בעומק של המקום —
// ולכן הזווית משתנה כשזזים. מודול אחד לכל המקומות; שני כיוונים, אותו שיידר, אותה טקסטורה:
//   · מבחוץ פנימה — החדר עצמו. כל מקום ממילא נבנה ברקע כשמתקרבים אליו ברגל; כשהוא מוכן מציירים אותו פעם אחת מהדלת (render.bake —
//     באותו פריים, לפני הציור הרגיל, כך שלא רואים), והתמונה נשמרת. עד אז רואים את הציור הקבוע של הדלת.
//   · מבפנים החוצה — הרחוב שמול הדלת שנכנסו בה, בשעה ובמזג האוויר של הרגע (street — כמה פריימים מאחורי מסך הכניסה האטום).
// העלות: קריאת ציור אחת בחוץ (רק ליד דלת שכבר צולמה) ואחת בפנים. בלי אורות, בלי קבצים, בלי שיידר חדש באמצע המשחק (החומר בסצנה
// מהטעינה). בבדיקות סינכרוניות (ctx.sync) אין צילום — הכול נראה ומתנהג כמו קודם.
//
// const V = seeThrough(ctx);
//   V.door(id, { key?, x, y, z, nx, nz, w, h })            — פתח בחוץ: אמצע הסף (עולם), הכיוון החוצה, רוחב וגובה; key — הצילום (כמה דלתות לאותו מקום)
//   V.inside(key, { objs, layer, x, y, z, nx, nz, w, h, box: [שמאל, ימין, גובה, עומק], pose?, clean?, alive? }) — הפנים מוכנים: לצלם את key.
//        x..nz — אותו פתח בקואורדינטות העולם של הפנים (nx, nz החוצה); box — מידות החדר סביב הפתח; key — מחרוזת או רשימה
//   await V.street({ x, y, z, nx, nz, dist? })             — צילום הרחוב. לקרוא כשמסך המעבר אטום, לפני setInterior
//   V.panes([{ x, y, z, nx, nz, w, h, up? }], layer)       — בפנים: להראות את הרחוב בפתחים האלה (y — גובה הרחוב, up — מאיזה גובה מעליו) · V.panes(null) — ביציאה
//   V.frame(px, pz)                                        — בכל פריים בחוץ (city)
import * as THREE from 'three';

const AW = 2048, AH = 1440, SW = 512, SH = 288, STREET = { x: 0, y: 864, w: 1024, h: 576 };
const CELLS = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) CELLS.push({ x: c * SW, y: r * SH }); for (let r = 0; r < 2; r++) for (let c = 2; c < 4; c++) CELLS.push({ x: c * SW, y: 864 + r * SH });
const FAR = 130, MAXI = 16, FOV = 70, TAN = Math.tan((FOV * Math.PI) / 360), SFOV = 72, NEAR_R = 6; // NEAR_R — אנשים קרובים מזה למצלמה (שעומדת 1.7 מ' בתוך הבניין) לא מצטלמים ברחוב

const VERT = /* glsl */`
attribute vec4 iO;   // אמצע הסף (עולם), והזווית של הכיוון פנימה
attribute vec4 iS;   // רוחב, גובה, שקיפות, בהירות
attribute vec4 iR;   // התיבה: שמאל, ימין, גובה, עומק
attribute vec4 iC;   // מצלמת הצילום: גובה, מרחק מהסף (שלילי — מחוץ לתיבה), טנגנס אנכי, טנגנס אופקי
attribute vec4 iT;   // התא בטקסטורה: x, y, רוחב, גובה
attribute vec4 iE;   // x — מאיזה גובה מעל הרצפה מתחיל הפתח
varying vec3 vP; varying vec3 vC; varying vec4 vR; varying vec4 vB; varying vec4 vT; varying vec2 vS;
void main() {
  vec2 f = vec2(cos(iO.w), sin(iO.w)), r = vec2(-f.y, f.x);
  vP = vec3(position.x * iS.x, iE.x + position.y * iS.y, 0.0);
  vec3 w = vec3(iO.x + r.x * vP.x, iO.y + vP.y, iO.z + r.y * vP.x), c = cameraPosition - iO.xyz;
  vC = vec3(dot(c.xz, r), c.y, dot(c.xz, f)); vR = iR; vB = iC; vT = iT; vS = iS.zw;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FRAG = /* glsl */`
uniform sampler2D uT; uniform float uLin; uniform float uExpo; uniform vec3 uSky;
varying vec3 vP; varying vec3 vC; varying vec4 vR; varying vec4 vB; varying vec4 vT; varying vec2 vS;
void main() {
  vec3 d = vP - vC, a = max(abs(d), vec3(1e-4)); d = vec3(d.x < 0.0 ? -a.x : a.x, d.y < 0.0 ? -a.y : a.y, a.z);
  float tx = ((d.x > 0.0 ? vR.y : vR.x) - vP.x) / d.x, ty = ((d.y > 0.0 ? vR.z : 0.0) - vP.y) / d.y, tz = vR.w / d.z;
  vec3 h = vP + d * max(0.0, min(tx, min(ty, tz)));
  float z = max(h.z - vB.y, max(0.25, (vB.x - h.y) / vB.z * 1.01)); // הרצפה שקרובה מדי למצלמת הצילום — השורה התחתונה נמשכת
  vec2 q = 0.5 + 0.5 * vec2(h.x / (z * vB.w), (h.y - vB.x) / (z * vB.z));
  q = 1.0 - abs(1.0 - abs(q)); q = clamp(q, 0.004, 0.996);        // מחוץ לתמונה — ראי, בלי קו חיתוך
  vec3 c = texture2D(uT, vT.xy + q * vT.zw).rgb * vS.y;
  float g = a.z / length(d), fr = pow(1.0 - g, 3.0), s = fract((vP.x + vP.y * 0.7 + vC.x * 0.12) * 0.42);
  c = mix(c, uSky, fr * 0.45 + 0.05 * smoothstep(0.42, 0.47, s) * (1.0 - smoothstep(0.62, 0.67, s)));  // ברק הזכוכית
  if (uLin > 0.5) { // medium/high: הסצנה ליניארית והטון בא אחר כך — הופכים את העקומה (render/tone.js) כדי שייצא אותו צבע
    vec3 y = min(pow(c, vec3(2.2)), 0.96), A = 2.51 - 2.43 * y, B = 0.72 * y - 0.075;
    c = (B + sqrt(B * B + 0.56 * A * y)) / (2.0 * A) * 0.6 / uExpo;
  }
  gl_FragColor = vec4(c, vS.x);
}`;

let one = null;
export function seeThrough(ctx) { return one || (one = create(ctx)); }

function create(ctx) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const R = () => api('render');
  const off = !!(ctx.sync ?? ctx.test) || (ctx.params && ctx.params.get('see') === '0');
  const doors = new Map(), shots = new Map(); // פתחים בחוץ · צילומי פנים: key → {cell, box, cam, at}
  let rt = null, U = null, mat = null, outM = null, inM = null, street = null, clock = 0, bakes = 0, dead = false;

  const names = ['iO', 'iS', 'iR', 'iC', 'iT', 'iE'];
  function mesh(name, layer) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const n of names) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const m = new THREE.Mesh(g, mat); m.name = name; m.visible = false; m.frustumCulled = false; m.renderOrder = 2.5; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; m.matrixAutoUpdate = false; m.layers.set(layer);
    return m;
  }
  function init() {
    if (outM || off) return !!outM;
    const r = R(); if (!r || !r.hasWebGL || !r.hasWebGL() || !r.bake) return false;
    rt = new THREE.WebGLRenderTarget(AW, AH, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    U = { uT: { value: rt.texture }, uLin: { value: 0 }, uExpo: { value: 1 }, uSky: { value: new THREE.Color(0.75, 0.85, 0.92) } };
    mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }); mat.name = 'see-through'; mat.fog = false; mat.toneMapped = false;
    outM = mesh('see-inside', 0); r.add(outM);
    ctx.on('render:context-lost', () => { shots.clear(); street = null; dead = true; outM.visible = false; if (inM) inM.visible = false; });
    return true;
  }
  // הקנבס (אחרי הציור) → התא. הקטנה בכרטיס עצמו (blit), בלי תוכנית ובלי קריאה חזרה
  function grab(dst) {
    const r = R().renderer(), gl = r.getContext(), st = r.state, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    if (!rt.__ready || dead) { r.initRenderTarget(rt); rt.__ready = true; dead = false; }
    const fb = r.properties.get(rt).__webglFramebuffer; if (!fb) return false;
    const sc = r.getScissorTest(); st.setScissorTest(false);
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
    gl.blitFramebuffer(0, 0, W, H, dst.x, dst.y, dst.x + dst.w, dst.y + dst.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    st.bindFramebuffer(gl.FRAMEBUFFER, null); st.setScissorTest(sc);
    return true;
  }
  const uv = (d) => [d.x / AW, d.y / AH, d.w / AW, d.h / AH];
  const dirOf = (nx, nz, s) => Math.atan2(nz * s, nx * s); // הזווית של הכיוון אל תוך התיבה
  function write(m, list) {
    const A = names.map((n) => m.geometry.attributes[n]), n = Math.min(MAXI, list.length);
    for (let i = 0; i < n; i++) list[i].forEach((v, k) => A[k].array.set(v, i * 4));
    for (const a of A) a.needsUpdate = true;
    m.geometry.instanceCount = n; m.visible = n > 0;
  }
  function tone() {
    const r = R(), p = r.pipe ? r.pipe() : null, nt = r.isNight && r.isNight();
    U.uLin.value = p && p.name !== 'direct' ? 1 : 0; U.uExpo.value = r.renderer().toneMappingExposure; U.uSky.value.setRGB(...(nt ? [0.1, 0.13, 0.2] : [0.72, 0.83, 0.92]));
  }

  // ---------- מבחוץ פנימה ----------
  function door(id, d) { if (off) return; if (d) doors.set(id, { ...d, key: d.key || id }); else doors.delete(id); listT = 0; }
  const camAt = (w, h, asp) => ({ y: h / 2 + 0.05, back: Math.max(2, (h / 2 + 0.1) / TAN, (w / 2 + 0.25) / (TAN * asp)) });
  function inside(keys, o) {
    if (off || !init()) return false;
    const ks = [].concat(keys), k0 = ks[0]; clock++;
    if (ks.every((k) => shots.has(k))) { for (const k of ks) shots.get(k).at = clock; return false; }
    const cell = freeCell(), cv = R().canvas(), asp = cv.width / cv.height, C = camAt(o.w, o.h, asp);
    const rec = { cell, w: o.w, h: o.h, box: o.box, cam: [C.y, -C.back, TAN, TAN * asp], at: clock, fade: 0, on: false };
    for (const k of ks) shots.set(k, rec);
    const cx = o.x + o.nx * C.back, cz = o.z + o.nz * C.back;
    const fail = () => { for (const k of ks) if (shots.get(k) === rec) shots.delete(k); };
    const job = { objs: o.objs, layer: o.layer, pose: { x: cx, y: o.y + C.y, z: cz, lx: o.x, ly: o.y + C.y, lz: o.z, fov: FOV, near: C.back + (o.skip ?? 0.25) }, before: o.pose, after: o.clean, alive: o.alive, grab: () => grab({ ...cell, w: SW, h: SH }) };
    Promise.resolve(R().bake(job))
      .then((ok) => { if (ok) { rec.on = true; rec.ms = job.ms; bakes++; listT = 0; } else fail(); }, (e) => { fail(); ctx.warn('הפנים מבחוץ ' + k0 + ': ' + (e && e.message)); });
    return true;
  }
  function freeCell() {
    const used = new Set([...shots.values()].map((s) => s.cell)); for (const s of CELLS) if (!used.has(s)) return s;
    let old = null; for (const s of shots.values()) if (!old || s.at < old.at) old = s; for (const [k, s] of [...shots]) if (s === old) shots.delete(k);
    return old.cell;
  }
  let listT = 0, last = 0;
  function frame(px, pz) {
    if (off || !shots.size || !outM) return;
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    let fading = false; for (const s of shots.values()) if (s.on && s.fade < 1) { s.fade = Math.min(1, s.fade + dt * 3); fading = true; }
    if (!fading && listT-- > 0) return; listT = 20;
    const L = [];
    for (const d of doors.values()) {
      const s = shots.get(d.key); if (!s || !s.on) continue;
      const dx = px - d.x, dz = pz - d.z; if (Math.abs(dx) > FAR || Math.abs(dz) > FAR || dx * d.nx + dz * d.nz < 0) continue;
      const kx = d.w / s.w, ky = d.h / s.h; // הפתח בחוץ לא באותה מידה כמו בפנים: התיבה נמתחת איתו
      L.push([dx * dx + dz * dz, [[d.x, d.y, d.z, dirOf(d.nx, d.nz, -1)], [d.w, d.h, s.fade, 1], [s.box[0] * kx, s.box[1] * kx, s.box[2] * ky, s.box[3]], [s.cam[0] * ky, s.cam[1], s.cam[2] * ky, s.cam[3] * kx], uv({ ...s.cell, w: SW, h: SH }), [0, 0, 0, 0]]]);
    }
    if (L.length > 1) L.sort((a, b) => a[0] - b[0]);
    if (L.length) { tone(); write(outM, L.map((q) => q[1])); } else outM.visible = false;
  }

  // ---------- מבפנים החוצה ----------
  async function takeStreet(d) {
    street = null; if (off || !init()) return false;
    const eng = ctx.engine, r = R(), cov = eng ? eng.covered : false, out = d.photoAt || 0, back = out ? -0.3 : -1.7, y = d.y + 1.75; // photoAt — מ' לפני הדלת, מעבר לעמודים ולמשאבות שקרובים אליה (בהיטל על הרחוב הם נמרחים). בלי זה: המצלמה בתוך הבניין, בערך איפה שהשחקן יעמוד; הקיר והדלת נחתכים במישור הקרוב
    const cx = d.x + d.nx * (out + back), cz = d.z + d.nz * (out + back);
    const P = api('player'), hide = (v) => { if (P && P.setHidden) P.setHidden(v); }; hide(true); // יוסף עומד עכשיו בפתח — לא בתמונה
    // גם אנשים אחרים שקרובים למצלמה: התמונה מוקרנת על מישור הרחוב שממול, ומי שעמד ליד הדלת נראה בה כמו ענק
    const near = [], W = api('peds'), wp = new THREE.Vector3(); if (W && W.hideIn) W.hideIn({ x: cx, z: cz, r: NEAR_R });
    r.scene().traverseVisible((o) => { if (o.isSkinnedMesh && Math.hypot(wp.setFromMatrixPosition(o.matrixWorld).x - cx, wp.z - cz) < NEAR_R) near.push(o); }); for (const o of near) o.visible = false;
    try {
      const t = r.photo({ x: cx, y, z: cz, lx: cx + d.nx * 10, ly: y, lz: cz + d.nz * 10, fov: SFOV, near: 0.35 - back }, () => grab(STREET));
      if (eng) eng.covered = false;
      const ok = await Promise.race([t, new Promise((q) => setTimeout(() => q(false), 2000))]);
      if (!ok) { r.photo(null); return false; }
    } catch (e) { ctx.warn('הרחוב מבפנים: ' + (e && e.message)); return false; } finally { hide(false); if (W && W.hideIn) W.hideIn(null); for (const o of near) o.visible = true; if (eng) eng.covered = cov; }
    const cv = r.canvas(), tv = Math.tan((SFOV * Math.PI) / 360), c = api('city');
    let dist = d.dist || 0; if (!dist) { dist = 28; try { const h = c && c.raycast && c.raycast({ x: d.x + d.nx, y: y + 0.6, z: d.z + d.nz }, { x: d.nx, y: 0, z: d.nz }, 60); const q = h && (h.dist ?? h.distance ?? h.t); if (Number.isFinite(q)) dist = q; } catch { /* */ } dist -= out; }
    street = { y0: d.y, back, dist: Math.max(6, Math.min(45, dist + 1)), cam: [1.75, back, tv, tv * (cv.width / cv.height)], tod: ctx.clock ? ctx.clock.tod : 12, night: !!(r.isNight && r.isNight()) };
    return true;
  }
  let paneList = null, dim = 1;
  function panes(list, layer = 8) {
    if (!list || !street || !init()) { paneList = null; if (inM) { inM.visible = false; inM.removeFromParent(); } return false; }
    if (!inM) inM = mesh('see-street', layer); inM.layers.set(layer);
    paneList = list; paint(); if (!inM.parent) R().add(inM); return true;
  }
  function paint() {
    const S = street; tone();
    // הלילה ירד בזמן שהיינו בפנים: התמונה מחשיכה איתו
    write(inM, paneList.map((p) => [[p.x, p.y, p.z, dirOf(p.nx, p.nz, 1)], [p.w, p.h, 1, dim], [-90, 90, 90, S.dist], [S.cam[0], S.cam[1], S.cam[2], S.cam[3]], uv(STREET), [p.up || 0, 0, 0, 0]]));
  }
  function frameIn() {
    if (!paneList || !street) return;
    const r = R(), nt = !!(r.isNight && r.isNight()), k = nt && !street.night ? 0.2 : 1; if (Math.abs(dim - k) > 0.01) { dim += Math.sign(k - dim) * Math.min(0.02, Math.abs(k - dim)); paint(); }
  }
  if (!off) ctx.on('core:loaded', () => panes(null));
  return { door, inside, street: takeStreet, panes, frame, frameIn, init, has: (k) => !!(shots.get(k) && shots.get(k).on), off, info: () => ({ doors: doors.size, shots: [...shots].map(([k, s]) => [k, s.on, s.ms]), bakes, street: street && { ...street }, panes: paneList ? paneList.length : 0 }) };
}
