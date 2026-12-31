// מופע המזרקות של אגם מגדל הרקיע: 64 סילונים (שורה מרכזית של 20, שתי קשתות של 16, טבעת של 12) ברשת אחת.
// הצורה של כל סילון (גובה, הטיה, קשת, שקיפות) — מערך uniform שמתעדכן בכל פריים מהכוריאוגרפיה (CPU, 64 ערכים);
// הקודקודים זזים בשיידר (בלי עדכון חוצצים). התוכנית: 64 שניות בקטעים — גל, קשתות, מרדף, עמודים, נדנוד, בנייה ושיא —
// לפי הקצב של המוזיקה (makeSong 'classic' — תזמורת כלית, בלי שירה; אותו מלחין של תחנת "קלאסי" ברדיו).
// מתי: כל SHOW_EVERY שניות (שעון המשחק), ומיד (אחרי כמה שניות) כשהשחקן מגיע לאגם ואין מופע קרוב. בלילה — תאורה צבעונית.
import * as THREE from 'three';
import { U } from '../materials.js';
import { SKY, toWorld, jets as jetList } from './layout.js';
import { makeSong } from '../../audio/lib/songs.js';

export const SHOW_LEN = 64;
export const SHOW_EVERY = 240;
const RING = 6, SEG = 10;
const PAL = [[0.35, 0.75, 1.0], [1.0, 0.82, 0.35], [0.95, 0.4, 0.75], [0.4, 1.0, 0.7], [0.75, 0.55, 1.0], [1.0, 0.78, 0.4]];

export function createShow({ ctx, WY }) {
  const J = jetList();
  const n = J.length;
  const ca = Math.cos(SKY.ang), sa = Math.sin(SKY.ang);
  // גאומטריה: לכל סילון צינור (RING × SEG); הבסיס בעולם, t/זווית/מספר — במאפיינים
  const nv = n * (SEG + 1) * RING, pos = new Float32Array(nv * 3), aP = new Float32Array(nv * 3), aD = new Float32Array(nv * 3);
  const idx = [];
  let v = 0;
  J.forEach((j, ji) => {
    const [x, z] = toWorld(j.v, j.s);
    const dl = Math.hypot(j.dir[0], j.dir[1]) || 1, dv = j.dir[0] / dl, ds = j.dir[1] / dl;
    const dx = dv * ca + ds * sa, dz = -dv * sa + ds * ca; // כיוון מקומי → עולם
    const v0 = v;
    for (let k = 0; k <= SEG; k++) for (let r = 0; r < RING; r++) {
      pos.set([x, WY, z], v * 3); aP.set([k / SEG, (r / RING) * Math.PI * 2, ji], v * 3); aD.set([dx, dz, j.g], v * 3); v++;
    }
    for (let k = 0; k < SEG; k++) for (let r = 0; r < RING; r++) {
      const a = v0 + k * RING + r, b = v0 + k * RING + ((r + 1) % RING), c = a + RING, d = b + RING;
      idx.push(a, c, b, b, c, d);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aP', new THREE.BufferAttribute(aP, 3));
  geo.setAttribute('aD', new THREE.BufferAttribute(aD, 3));
  geo.setIndex(idx);
  const [lx, lz] = toWorld(0, (SKY.lake.s0 + SKY.lake.s1) / 2);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(lx, WY + 25, lz), 60);
  const uJ = { value: Array.from({ length: n }, () => new THREE.Vector4()) };
  const uC = { value: [new THREE.Vector3(...PAL[0]), new THREE.Vector3(...PAL[1]), new THREE.Vector3(...PAL[2])] };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uJ, uC, uNight: U.uNight, uTime: U.uTime, uSunCol: U.uSunCol },
    vertexShader: JET_VERT.replace('__N__', String(n)), fragmentShader: JET_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true, // שקוף ודו־צדדי: בלי זה three מצייר פעמיים (אחורי ואז קדמי) — קריאת ציור כפולה
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'skytower-fountains';
  mesh.matrixAutoUpdate = false; mesh.frustumCulled = true; mesh.renderOrder = 2;
  mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.visible = false;

  // ---------- התזמון ----------
  const st = { next: 30, t0: -1e9, tau: -1, seg: '', seed: 1, spec: null, beat: 0.7, music: null, toast: false, shows: 0, glow: { x: 0, y: lx, z: lz, w: 40, col: new THREE.Color(0x66ccff) } };
  let audio = null;
  const storm = () => { try { const R = ctx.api('render'); return !!R.weather && R.weather() === 'storm'; } catch (e) { return false; } };
  const A = () => { if (!audio) { try { audio = ctx.api('audio'); } catch (e) { audio = null; } } return audio; };
  function begin(t) {
    st.t0 = t; st.shows++; st.seed = (st.seed * 1103515245 + 12345 + st.shows) >>> 0;
    st.spec = makeSong('classic', st.seed, SHOW_LEN + 2);
    const bpm = (st.spec.cues[0] && st.spec.cues[0].bpm) || 86;
    st.beat = 60 / bpm; st.toast = false;
    st.music = null;
    try { const a = A(); if (a && a.placeMusic) st.music = a.placeMusic('skytower-show', { spec: st.spec, volume: 0 }); } catch (e) { st.music = null; }
    try { ctx.emit('skytower:show', { on: true }); } catch (e) { /* */ }
  }
  function end() {
    try { const a = A(); if (st.music && a && a.stopMusic) a.stopMusic(st.music); } catch (e) { /* */ }
    st.music = null;
    try { ctx.emit('skytower:show', { on: false }); } catch (e) { /* */ }
  }

  // ---------- הכוריאוגרפיה: (סילון, זמן במופע) → גובה, הטיה, קשת, שקיפות ----------
  const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const pulse = (x) => Math.pow(Math.max(0, Math.sin(x)), 2);
  function shape(j, ji, tau, beat, out) {
    const B = tau / beat, ph = B * Math.PI * 2; // ph — מחזור לכל פעמה
    let h = 0, reach = 0, arc = 0, a = 0.85;
    const g = j.g, i = j.i, side = j.side || 1;
    if (tau < 4) { if (g === 0) h = 7 * smooth(0, 4, tau) * (0.8 + 0.2 * Math.sin(ph / 2 + i * 6)); }
    else if (tau < 14) { // גל לאורך השורה המרכזית
      if (g === 0) h = 4 + 18 * pulse(ph / 4 - i * Math.PI * 1.5);
      else if (g === 1) h = 2.5 + 1.5 * Math.sin(ph / 2 + i * 4);
    } else if (tau < 24) { // קשתות פנימה מעל השורה
      if (g === 1) { h = 9 + 3 * pulse(ph / 2 + i * 2); reach = -12.5; arc = 1; }
      else if (g === 0) h = 3 + 2 * pulse(ph);
    } else if (tau < 32) { // מרדף לאורך הקשתות, הצדדים לסירוגין
      if (g === 1) { const c = ((B / 2) % 1) * 1.4 - 0.2, k = side > 0 ? i : 1 - i; h = 24 * Math.exp(-((c - k) * (c - k)) / 0.012) + 2; }
      else if (g === 2) h = 4 + 4 * pulse(ph / 2 + i * 6.28);
    } else if (tau < 40) { // עמודים בטבעת על כל פעמה, השורה המרכזית מתנדנדת
      if (g === 2) h = 6 + 30 * Math.exp(-((B % 1) * 4)) * (0.85 + 0.15 * Math.sin(i * 12));
      else if (g === 0) { h = 10 + 3 * Math.sin(ph / 2); reach = 5 * Math.sin(ph / 4 + i * 2); arc = 0.25; }
    } else if (tau < 50) { // נדנוד: כל הקשתות נוטות יחד לצד אחד ולשני
      if (g === 1) { h = 14; reach = 9 * side * Math.sin(ph / 4); arc = 0.35; }
      else if (g === 0) h = 6 + 10 * pulse(ph / 2 - i * 9);
      else h = 12;
    } else if (tau < 58) { // בנייה
      const k = smooth(50, 58, tau);
      if (g === 0) h = 8 + 12 * k + 3 * Math.sin(ph + i * 3);
      else if (g === 1) { h = 8 + 8 * k; reach = -13 * k; arc = 1; }
      else h = 15 + 22 * k;
    } else { // שיא ודעיכה
      const k = 1 - smooth(61.5, 63.8, tau);
      if (g === 0) h = 28 * k * (0.9 + 0.1 * Math.sin(ph * 2 + i * 7));
      else if (g === 1) h = 24 * k;
      else h = 45 * k;
      a = 1;
    }
    out.set(Math.max(0, h), reach, arc, h > 0.05 ? a : 0);
    return h;
  }
  // ---------- נגינה חיה (r9, m50 "מים שעומדים"; keys.js): ארבעה מקשים, והמים עונים מיד ----------
  // K[i] = { t: מתי נלחץ, p: כמה חזק (1 — בדיוק על הפעמה, פחות — "לא מדויק"), on: מוחזק, tilt } · 0 גל · 1 קשת · 2 עמודים · 3 שיא
  let live = null;
  const PK = [0, 1, 4, 5], FALL = [1.5, 1.25, 1.1, 1.9];
  const env = (k, t) => { if (!k || t < k.t) return 0; const a = Math.min(1, (t - k.t) / 0.13), d = k.on && t - k.t < 2.4 ? 0.82 + 0.18 * Math.exp(-(t - k.t) * 3) : Math.exp(-Math.max(0, t - (k.off || k.t) - 0.12) / FALL[k.i] * 1.7); return a * d * k.p; };
  function shapeLive(j, ji, t, out) {
    const K = live.K, i = j.i, side = j.side || 1, sw = Math.sin(t * 1.3 + i * 5); let h = 0, reach = 0, arc = 0, a = 0.8;
    const e0 = env(K[0], t), e1 = env(K[1], t), e2 = env(K[2], t), e3 = env(K[3], t);
    if (j.g === 0) {
      h = 1.4 + 0.5 * sw; const k = K[0]; // הגל רץ מהאמצע לשני הקצוות
      if (e0 > 0.01) { const f = (t - k.t) * 0.9, d = Math.abs(i - 0.5) * 2; h += 23 * k.p * Math.exp(-((d - f) * (d - f)) / 0.05) + 7 * e0; reach += k.tilt * 7 * e0; }
      h += 27 * e3 * (0.9 + 0.1 * Math.sin(t * 9 + i * 7)); if (e1 > 0.3) h += 2.5 * e1;
    } else if (j.g === 1) {
      h = 0.7 + 0.3 * sw; if (e1 > 0.01) { h += 13.5 * e1; reach = -12.8 * Math.min(1, e1 * 1.3) + K[1].tilt * side * 8; arc = 1; }
      if (e3 > 0.05) { h += 21 * e3; arc *= 1 - e3; reach *= 1 - e3; }
    } else { h = 0.5; h += 36 * e2 * (0.88 + 0.12 * Math.sin(i * 12)) + 45 * e3; reach = K[2] ? K[2].tilt * 6 * e2 : 0; }
    h *= live.gain; a += 0.2 * Math.min(1, e3 + e2); out.set(Math.max(0, h), reach, arc, h > 0.05 ? Math.min(1, a) : 0); return h;
  }
  const SEGS = [[4, 'פתיחה', 0], [14, 'גל', 0], [24, 'קשתות', 1], [32, 'מרדף', 2], [40, 'עמודים', 3], [50, 'נדנוד', 4], [58, 'בנייה', 1], [65, 'שיא', 5]];

  return {
    mesh,
    frame(night, t, cam, d) {
      if (!Number.isFinite(t)) return;
      if (live) { // מנגנים עכשיו: בלי מופע אוטומטי
        const u = t - live.t0; live.gain += Math.max(-0.02, Math.min(0.02, (live.end ? 0 : 1) - live.gain)); mesh.visible = d < 1300; let sum = 0;
        for (let ji = 0; ji < n; ji++) sum += shapeLive(J[ji], ji, t, uJ.value[ji]);
        const c = live.col, m = Math.min(1, 0.09); for (let q = 0; q < 3; q++) for (let z = 0; z < 3; z++) c[q][z] += (PAL[(PK[live.last] + q) % PAL.length][z] - c[q][z]) * m; uC.value.forEach((v, q) => v.set(...c[q]));
        st.glow.x = Math.min(1, sum / (n * 11)) * live.gain; { const q = c[live.last === 1 ? 1 : 0], G = st.glow.col; G.r += (q[0] - G.r) * 0.08; G.g += (q[1] - G.g) * 0.08; G.b += (q[2] - G.b) * 0.08; } /* בקשתות — הצבע של הקשתות עצמן */ st.sum = sum;
        if (st.music) { try { const a = A(); if (a && a.musicVolume) a.musicVolume(st.music, 0.95 * (1 - smooth(70, 330, d)) * live.gain); } catch (e) { /* */ } } void u; return;
      }
      // השחקן הגיע לאגם (עד 110 מ' מנקודת התצפית / מהאגם) — המופע מתחיל בעוד ~6 שניות
      const tau = t - st.t0;
      const running = tau >= 0 && tau < SHOW_LEN;
      // בסערה אין מופע (m21, m22, m23): מרדכי מבקש להישאר בבית, וההודעה "עמדו בטיילת וצפו" סותרת אותו
      if (!running && storm()) { if (st.next - t < 20) st.next = t + 20; }
      else if (!running && !(st.hush > t) && d < 110 && st.next - t > 14 && t - (st.t0 + SHOW_LEN) > 40) {
        st.next = t + 6;
        if (!st.toast) { st.toast = true; try { const ui = ctx.api('ui'); if (ui && ui.toast) ui.toast('מופע המזרקות של מגדל הרקיע מתחיל — עמדו בטיילת וצפו'); } catch (e) { /* */ } }
      }
      if (!running && t >= st.next) { begin(t); st.next = t + SHOW_EVERY; }
      const tau2 = t - st.t0;
      const on = tau2 >= 0 && tau2 < SHOW_LEN;
      if (!on && st.tau >= 0) end();
      st.tau = on ? tau2 : -1;
      mesh.visible = on && d < 1300;
      // מוזיקה: העוצמה לפי המרחק מהאגם (מלאה עד 60 מ', שקט מ-320)
      if (st.music) { try { const a = A(); if (a && a.musicVolume) a.musicVolume(st.music, on ? 0.95 * (1 - smooth(60, 320, d)) : 0); } catch (e) { /* */ } }
      if (!on) { st.glow.x = 0; return; }
      let sum = 0;
      for (let ji = 0; ji < n; ji++) sum += shape(J[ji], ji, tau2, st.beat, uJ.value[ji]);
      let si = 0; while (si < SEGS.length - 1 && tau2 >= SEGS[si][0]) si++;
      st.seg = SEGS[si][1];
      const p0 = PAL[SEGS[si][2]], p1 = PAL[(SEGS[si][2] + 1) % PAL.length], p2 = PAL[(SEGS[si][2] + 2) % PAL.length];
      uC.value[0].set(...p0); uC.value[1].set(...p1); uC.value[2].set(...p2);
      st.glow.x = Math.min(1, sum / (n * 12)); st.glow.col.setRGB(p0[0], p0[1], p0[2]);
    },
    glow: () => st.glow,
    /** נגינה חיה. spec — של makeSong (המוזיקה מתחילה עכשיו); null — מסיימים ברכות וחוזרים למופע הרגיל. מחזיר { t0 } */
    live(spec, t = ctx.clock.t) {
      if (st.tau >= 0) { end(); st.tau = -1; }
      if (!spec) { if (live) { live = null; end(); st.t0 = -1e9; st.next = t + SHOW_EVERY; mesh.visible = false; st.glow.x = 0; } return null; }
      live = { t0: t, K: [], last: 0, gain: 0, end: false, col: PAL.slice(0, 3).map((q) => q.slice()) }; st.music = null;
      try { const a = A(); if (a && a.placeMusic) st.music = a.placeMusic('skytower-show', { spec, volume: 0 }); } catch (e) { st.music = null; }
      return live;
    },
    /** מקש i (0–3) נלחץ בעוצמה p; tilt ‎-1..1 — "המים עונים אחרת" */
    key(i, p = 1, tilt = 0, t = ctx.clock.t) { if (!live) return; live.K[i] = { i, t, p, tilt, on: true, off: 0 }; if (p > 0.6) live.last = i; },
    keyUp(i, t = ctx.clock.t) { const k = live && live.K[i]; if (k && k.on) { k.on = false; k.off = Math.max(t, k.t + 0.35); } },
    fade() { if (live) live.end = true; }, isLive: () => !!live, power: () => (live ? st.sum || 0 : 0),
    /** מופע רגיל נקטע באמצע (המחשב של m50 מת) */
    kill() { if (st.tau >= 0) end(); st.t0 = -1e9; st.tau = -1; st.next = (ctx.clock ? ctx.clock.t : 0) + SHOW_EVERY; mesh.visible = false; st.glow.x = 0; }, hush(sec) { st.next = Math.max(st.next, (ctx.clock ? ctx.clock.t : 0) + sec); st.hush = (ctx.clock ? ctx.clock.t : 0) + sec; },
    start(delay = 0) { const c = ctx.clock; const t = c && Number.isFinite(c.t) ? c.t : 0; if (t - st.t0 < SHOW_LEN) return false; st.next = t + Math.max(0, delay); return true; },
    state: () => ({ running: st.tau >= 0, tau: st.tau, seg: st.seg, next: st.next, shows: st.shows, beat: st.beat, music: !!st.music, visible: mesh.visible, jets: n,
      active: st.tau >= 0 ? uJ.value.filter((q) => q.x > 0.5).length : 0, maxH: st.tau >= 0 ? Math.max(...uJ.value.map((q) => q.x)) : 0 }),
  };
}

const JET_VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec4 uJ[__N__]; uniform vec3 uC[3]; uniform float uTime;
attribute vec3 aP; attribute vec3 aD;
varying float vT; varying float vA; varying vec3 vCol; varying float vRim; varying float vH;
void main(){
  vec4 J = uJ[int(aP.z + 0.5)];
  float t = aP.x, h = J.x;
  float y = h * mix(t * (2.0 - t), 4.0 * t * (1.0 - t), J.z);
  vec2 off = aD.xy * J.y * t;
  float wob = sin(uTime * 7.0 + aP.z * 1.7 + t * 5.0) * 0.05 * t * h * 0.1;
  float r = (mix(0.24, 0.1, t) + 0.7 * t * t * (0.35 + h / 40.0)) * step(0.05, h);
  vec3 nrm = vec3(cos(aP.y), 0.0, sin(aP.y));
  vec3 p = position + vec3(off.x + nrm.x * r + wob, y, off.y + nrm.z * r);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  vT = t; vA = J.w; vH = h;
  vRim = abs(dot(normalize(mat3(viewMatrix) * nrm), normalize(-mv.xyz)));
  vCol = uC[int(aD.z + 0.5)];
}`;
const JET_FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uNight; uniform float uTime; uniform vec3 uSunCol;
varying float vT; varying float vA; varying vec3 vCol; varying float vRim; varying float vH;
void main(){
  #include <logdepthbuf_fragment>
  if (vA < 0.01) discard;
  float spray = 0.75 + 0.25 * sin(vT * 40.0 - uTime * 18.0 + vH);
  float a = vA * (1.0 - smoothstep(0.62, 1.0, vT)) * (0.35 + 0.45 * (1.0 - vRim)) * spray;
  a *= mix(1.0, 0.75, smoothstep(0.4, 1.0, vT));
  vec3 day = vec3(0.90, 0.95, 1.0) * (0.75 + 0.35 * uSunCol);
  vec3 night = vCol * (0.85 + 0.65 * (1.0 - vT)) + vec3(0.04);
  vec3 c = mix(day, night, uNight);
  gl_FragColor = vec4(c, clamp(a * mix(1.0, 1.25, uNight), 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
