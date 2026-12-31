// ההופעה של פרחי שמיים בכיכר (m29, וההופעה החוזרת בימי חמישי): מסכי לד עם שם המקהלה, אלומות אור בקצב, סולן, תנועות ידיים, קהל, ומקור המוזיקה.
//   const sh = createShow(E, f, SQ, B) // B — אופה התפאורה (baker): הגוף של המסכים והפנסים · f — הכיכר (ch56_festival_set.js). נבנה יחד עם הקהל, ומת איתו
//   sh.prepare(songs)                 // כמה שניות לפני: בודק קובץ של המקהלה, ואז את יוטיוב (מושתק, בחלון גלוי)
//   sh.play({ title }) → 'file'|'yt'|'synth'   · sh.t — שניות מתחילת השיר · sh.src
//   sh.volume(v) · sh.stop(fade) · sh.level — 0..1
// סדר המקורות: 1. קובץ שמע של המקהלה (audio.showFile) · 2. יוטיוב בנגן הרשמי והגלוי (audio.showPlayer) · 3. המנגינה המקורית והקול המסונתז (ch56_choir_sound.js).
// ציור: שתי קריאות (לד אחד לכל המסכים והפסים, ואלומות+כתמי אור+מקלות אור בעצם אחד). בלי אור אמיתי אחד: הכול חומר זוהר וצבע בקודקודים.
import * as THREE from 'three';
import { clamp } from '../jobs/fx.js';
import { POSE, poseK } from '../../peds/mesh.js';
import { headingOf, isLow } from './ch56_kit.js';
import { PARTS, partAt, beatAt, choirBuffer, prepareChoir, up, FIRE_AT } from './ch56_choir_sound.js';

export { FIRE_AT };
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
const S01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TOP = 6.3, WALL = { w: 15, h: 5, y0: 1.24, f: -4.2 }, SIDE = { w: 5.4, h: 3.3, r: 12.2, f: 1.2, y: 4.75 };

// ---------- הליווי של המנגינה המקורית: אותם תווים ואקורדים של ch56_choir_sound.js ----------
const M1 = 'A4:1 D5:1 E5:1 F#5:2 E5:1 D5:1 F#5:1 A5:1 G5:3 F#5:1 E5:1 D5:1 B4:2 D5:1 C#5:1 E5:1 A4:1 D5:3';
const M2 = 'D5:1 F#5:1 A5:2 B5:1 A5:1 G5:2 E5:1 G5:1 C#5:1 E5:1 D5:3 r:1 B4:1 D5:1 F#5:2 G5:1 F#5:1 E5:2 A5:1.5 G5:.5 E5:1 C#5:1 D5:4';
const E2 = 'D5:1 F#5:1 A5:2 B5:1 A5:1 G5:2 E5:1 G5:1 C#5:1 E5:1 D5:4', CH3 = 'D A/C# Bm G D G A D', HI = 'D# G# A# D# Cm Fm A# D#';
const CUES = [
  { t0: 0, t1: 17.2, bpm: 84, ch: CH3, cb: 3, pad: 'str', padV: 0.6, bass: 'cello', arp: 'harp', arpR: 0.5, arpV: 0.35, v: 0.85, fadeIn: 0.4, mel: { i: 'flute', s: M1, v: 0.34, loop: 1, dbl: 'str', dblV: 0.55 } },
  { t0: 17.2, t1: 37.2, bpm: 96, ch: 'D G A D Bm Em A D', cb: 4, pad: 'str', padV: 0.6, bass: 'bass', pulse: 'pizz', pulseR: 0.5, pulseV: 0.35, timp: 1, timpEvery: 2, startCym: 1, v: 0.95, mel: { i: 'brass', s: M2, v: 0.28, loop: 1, dbl: 'str', dblV: 0.6 } },
  { t0: 37.2, t1: 52.2, bpm: 96, ch: CH3, cb: 3, pad: 'str', padV: 0.32, bass: 'cello', arp: 'harp', arpR: 0.5, arpV: 0.42, v: 0.6 },
  { t0: 52.2, t1: 72.2, bpm: 96, ch: HI, cb: 4, pad: 'str', padV: 0.65, bass: 'bass', pulse: 'pizz', pulseR: 0.5, pulseV: 0.4, timp: 1, timpEvery: 1, startCym: 1, roll: 1.2, v: 1, mel: { i: 'brass', s: up(M2, 1), v: 0.32, loop: 1, dbl: 'str', dblV: 0.65 } },
  { t0: 72.2, t1: 82.2, bpm: 96, ch: 'D# G# A# D#', cb: 4, pad: 'str', padV: 0.7, bass: 'bass', pulse: 'pizz', pulseR: 0.5, pulseV: 0.4, timp: 1, timpEvery: 1, startCym: 1, roll: 1.4, end: 'hit', v: 1, mel: { i: 'brass', s: up(E2, 1), v: 0.36, loop: 1, dbl: 'str', dblV: 0.7 } },
  { t0: 84.2, t1: 114.2, bpm: 96, ch: HI, cb: 4, pad: 'str', padV: 0.55, bass: 'bass', pulse: 'pizz', pulseR: 0.5, pulseV: 0.32, timp: 1, timpEvery: 2, startCym: 1, roll: 1.2, end: 'hit', v: 0.85, mel: { i: 'brass', s: up(M2, 1), v: 0.26, loop: 1, dbl: 'flute', dblV: 0.4 } },
];
export const SONG_LEN = 114.2;
const spec = (from = 0) => ({ len: SONG_LEN + 2.5 - from, sfx: [], amb: [], cues: CUES.filter((c) => c.t0 >= from - 0.01).map((c) => ({ ...c, t0: c.t0 - from, t1: c.t1 - from })) });

// ---------- צבעים לכל חלק: A הרקע, B האור · lev עוצמה · sway/clap/hop הקהל ----------
const C = (h) => new THREE.Color(h);
const LOOK = {
  idle: { A: C('#123a8c'), B: C('#ffc65a'), lev: 0.25, sway: 0, clap: 0, hop: 0 },
  open: { A: C('#1450c8'), B: C('#ffd27a'), lev: 0.45, sway: 0.28, clap: 0, hop: 0 },
  chorus: { A: C('#0b74e0'), B: C('#ffb52e'), lev: 0.8, sway: 0.2, clap: 0.55, hop: 0 },
  solo: { A: C('#2a2a9c'), B: C('#8fc4ff'), lev: 0.3, sway: 0.75, clap: 0, hop: 0 },
  high: { A: C('#0a86d8'), B: C('#ff9d2e'), lev: 1, sway: 0.42, clap: 0.5, hop: 0.6 },
  end: { A: C('#c47a10'), B: C('#fff0c0'), lev: 1, sway: 0.8, clap: 0.1, hop: 1 },
  after: { A: C('#0b74e0'), B: C('#ffd27a'), lev: 0.7, sway: 0.4, clap: 0.35, hop: 0.3 },
};

// ---------- הלד ----------
function ledTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const row = (t, y, h, px, w = 1000) => { g.fillStyle = '#000'; g.fillRect(0, y, 1024, h); g.fillStyle = '#fff'; g.font = `800 ${px}px ${FONT}`; while (g.measureText(t).width > w && px > 20) { px -= 4; g.font = `800 ${px}px ${FONT}`; } g.fillText(t, 512, y + h / 2 + px * 0.05); };
  return {
    tex,
    set(title) {
      g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      row('פרחי שמיים', 0, 256, 216, 960); row('בניצוח מרדכי', 256, 128, 92, 900); row(title || 'כיכר העיר', 384, 128, 92, 940); tex.needsUpdate = true;
    },
  };
}
const LED = /* glsl */ `
  #ifdef USE_MAP
  {
    float kd = vLed.x, wd = vLed.w; vec2 uv = vLed.yz; vec3 c;
    float hd = kd > 1.5 ? ${SIDE.h.toFixed(2)} : ${WALL.h.toFixed(2)};
    vec2 M = uv * vec2(wd, hd), cell = floor(M / 0.085), q = (cell + 0.5) * 0.085;
    vec2 nW = kd > 1.5 ? vec2(M.x - wd * 0.5, M.y - 2.42) / vec2(5.0, 1.25) : vec2(M.x - wd * 0.5, M.y - 3.76) / vec2(9.6, 2.4);
    vec2 n2 = vec2(M.x - wd * 0.5, M.y - 1.42) / vec2(4.4, 0.55), n3 = vec2(M.x - wd * 0.5, M.y - 0.62) / vec2(4.9, 0.61);
    vec2 t1 = vec2(nW.x + 0.5, 0.75 + clamp(nW.y, -0.49, 0.49) * 0.5), t2 = vec2(n2.x + 0.5, 0.375 + clamp(n2.y, -0.48, 0.48) * 0.25), t3 = vec2(n3.x + 0.5, 0.125 + clamp(n3.y, -0.48, 0.48) * 0.25);
    float a1 = texture2D(map, t1).r, g1 = texture2D(map, t1, 4.5).r, a2 = texture2D(map, t2).r, a3 = texture2D(map, t3).r;
    float in1 = step(abs(nW.x), 0.5) * step(abs(nW.y), 0.5), sd = step(1.5, kd), in2 = sd * step(abs(n2.x), 0.5) * step(abs(n2.y), 0.5), in3 = sd * step(abs(n3.x), 0.5) * step(abs(n3.y), 0.5);
    if (kd < 0.5) {
      float s = uv.x * wd - uBeat * 1.6, p = smoothstep(0.35, 1.0, 0.5 + 0.5 * sin(s * 1.9));
      c = mix(uA, uB, 0.5 + 0.5 * sin(s * 0.55)) * (0.35 + (0.5 + 0.9 * uLev) * p) + uB * uHit * 0.5;
    } else {
      vec2 d = q - vec2(wd * 0.5, hd * 0.22); float r = length(d), an = atan(d.y, d.x);
      float hs = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
      float ray = smoothstep(0.1, 0.95, sin(an * 11.0 + uBeat * 0.26)) * exp(-r * 0.2);
      float rp = fract(uBeat * 0.25), ring = exp(-pow((r - rp * 10.0) * 1.8, 2.0)) * (1.0 - rp);
      c = mix(uA * 0.06, uA * 0.26, q.y / hd) + uB * ray * (0.10 + 0.24 * uLev) + uB * ring * 0.45 * uLev;
      c += vec3(0.7, 0.85, 1.0) * step(0.988, hs) * (0.35 + 0.65 * sin(uTime * 2.4 + hs * 900.0)) * 0.5 * step(0.0, sin(uTime * 2.4 + hs * 900.0));
      float k = floor(q.x / 0.6), e = 0.2 + 0.8 * abs(sin(k * 1.7 + uBeat * 1.5708) * cos(k * 0.63 - uBeat * 0.9)), top = e * uLev * hd * 0.42;
      c += mix(uB, uA, clamp(q.y / (hd * 0.42), 0.0, 1.0)) * step(q.y, top) * step(0.16, fract(q.x / 0.6)) * 0.42 * (1.0 - sd * 0.55);
      c *= 1.0 - 0.75 * in1 * smoothstep(0.02, 0.5, g1);
      float sh = exp(-pow((nW.x - 1.6 * (fract(uTime * 0.16) * 2.0 - 1.0)) * 7.0 + nW.y * 1.5, 2.0));
      vec3 gold = mix(vec3(1.0, 0.52, 0.09), vec3(1.0, 0.86, 0.42), smoothstep(-0.35, 0.35, nW.y));
      c += in1 * (gold * a1 * (1.05 + 0.35 * uHit) + vec3(1.0, 0.95, 0.8) * a1 * sh * 0.8 + uB * g1 * 0.32);
      c = mix(c, vec3(0.86, 0.93, 1.0), a2 * in2); c = mix(c, vec3(1.0, 0.8, 0.36), a3 * in3);
      vec2 px = fract(M / 0.085) - 0.5; float w_ = fwidth(M.x) / 0.085;
      c *= mix(1.0 - 0.5 * smoothstep(0.30, 0.48, max(abs(px.x), abs(px.y))), 1.0, clamp(w_ * 2.5 + a1 * in1 * 0.7 + (a2 * in2 + a3 * in3) * 0.7, 0.0, 1.0));
    }
    diffuseColor.rgb = c * uOn;
  }
  #endif`;
function buildLed(SQ) {
  const P = [], U = [], L = [], I = [];
  // מלבן פונה אל הקהל: r מרכז, y מרכז, f, רוחב, גובה; ro — סיבוב סביב Y (מסכי הצד פונים מעט פנימה)
  const quad = (r, y, f, w, h, kind, ro = 0) => { const n = P.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const a = (0.5 - u) * w, p = SQ.p(r + a * Math.cos(ro), f + a * Math.sin(ro), y + (v - 0.5) * h); P.push(p.x, p.y, p.z); U.push(u, v); L.push(kind, u, v, w); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  // פס אנכי: אותו דבר, אבל האור רץ לגובה
  const post = (r, y0, y1, f, w) => { const n = P.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = SQ.p(r + (0.5 - u) * w, f, y0 + (y1 - y0) * v); P.push(p.x, p.y, p.z); U.push(u, v); L.push(0, v, u, y1 - y0); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  quad(0, WALL.y0 + WALL.h / 2, WALL.f, WALL.w, WALL.h, 1);
  for (const s of [-1, 1]) {
    quad(s * SIDE.r, SIDE.y, SIDE.f, SIDE.w, SIDE.h, 2, s * 0.22);
    post(s * 7.7, 1.15, TOP + 0.5, 4.42, 0.14); post(s * (SIDE.r + SIDE.w / 2 + 0.16), 0.3, SIDE.y + SIDE.h / 2, SIDE.f + 0.75, 0.1);
  }
  quad(0, SQ.H - 0.2, 4.62, 16, 0.1, 0); quad(0, TOP + 0.02, 4.32, 15.4, 0.12, 0);
  for (let i = 0; i < 3; i++) quad(0, SQ.H + 0.45 * (3 - i) - 0.04, -3.65 + i * 0.95 + 0.49, 11.3, 0.06, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aLed', new THREE.Float32BufferAttribute(L, 4)); g.setIndex(I);
  const T = ledTexture(), un = { uTime: { value: 0 }, uBeat: { value: 0 }, uLev: { value: 0.25 }, uHit: { value: 0 }, uOn: { value: 0 }, uA: { value: C('#123a8c') }, uB: { value: C('#ffc65a') } };
  const m = new THREE.MeshBasicMaterial({ map: T.tex, fog: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, un);
    sh.vertexShader = 'attribute vec4 aLed;\nvarying vec4 vLed;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vLed = aLed;');
    sh.fragmentShader = 'varying vec4 vLed;\nuniform float uTime, uBeat, uLev, uHit, uOn;\nuniform vec3 uA, uB;\n' + sh.fragmentShader.replace('#include <map_fragment>', LED);
  };
  m.customProgramCacheKey = () => 'fest-led';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'fest-led';
  return { mesh, un, set: T.set, dispose() { g.dispose(); m.dispose(); T.tex.dispose(); } };
}

// ---------- אלומות, כתמי אור ומקלות אור: עצם אחד, נכתב בכל פריים ----------
const COL = 5, ROW = 6, GAUSS = [0, 0.42, 1, 0.42, 0];
function buildRays(nB, nD, nS) {
  const N = nB * COL * ROW + nD * 13 + nS * 5, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), I = [];
  for (let b = 0; b < nB; b++) for (let r = 0; r < ROW - 1; r++) for (let c = 0; c < COL - 1; c++) { const a = b * COL * ROW + r * COL + c; I.push(a, a + 1, a + COL, a + 1, a + COL + 1, a + COL); }
  const d0 = nB * COL * ROW, s0 = d0 + nD * 13;
  for (let d = 0; d < nD; d++) for (let i = 0; i < 12; i++) I.push(d0 + d * 13, d0 + d * 13 + 1 + ((i + 1) % 12), d0 + d * 13 + 1 + i);
  for (let s = 0; s < nS; s++) for (let i = 0; i < 4; i++) I.push(s0 + s * 5, s0 + s * 5 + 1 + i, s0 + s * 5 + 1 + ((i + 1) % 4));
  const g = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aC = new THREE.BufferAttribute(col, 3);
  aP.setUsage(THREE.DynamicDrawUsage); aC.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', aP); g.setAttribute('color', aC); g.setIndex(I);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'fest-rays'; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false;
  let k = 0;
  const v = (x, y, z, r, gg, b) => { const i = k++ * 3; pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; col[i] = r; col[i + 1] = gg; col[i + 2] = b; };
  return {
    mesh, d0, s0,
    begin(at = 0) { k = at; },
    // o — מוצא, d — כיוון (יחידה), L — אורך, w0/w1 — רוחב, c — צבע, e — עוצמה
    beam(o, dx, dy, dz, L, w0, w1, c, e, cam) {
      const mx = o.x + dx * L * 0.4 - cam.x, my = o.y + dy * L * 0.4 - cam.y, mz = o.z + dz * L * 0.4 - cam.z;
      let sx = dy * mz - dz * my, sy = dz * mx - dx * mz, sz = dx * my - dy * mx; const n = Math.hypot(sx, sy, sz) || 1, side = Math.min(1, n / Math.hypot(mx, my, mz) * 2.2); sx /= n; sy /= n; sz /= n;
      for (let r = 0; r < ROW; r++) { const u = (r / (ROW - 1)) ** 1.4, w = w0 + (w1 - w0) * u, q = e * side * (1 - u) ** 1.3 * (r ? 1 : 1.5), x = o.x + dx * L * u, y = o.y + dy * L * u, z = o.z + dz * L * u; for (let i = 0; i < COL; i++) { const s = (i / (COL - 1) - 0.5) * w, f = GAUSS[i] * q; v(x + sx * s, y + sy * s, z + sz * s, c.r * f, c.g * f, c.b * f); } }
    },
    disc(x, y, z, R, c, e) { v(x, y, z, c.r * e, c.g * e, c.b * e); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; v(x + Math.cos(a) * R, y, z + Math.sin(a) * R, 0, 0, 0); } },
    glow(x, y, z, R, rx, rz, c, e) { v(x, y, z, c.r * e, c.g * e, c.b * e); v(x + rx * R, y, z + rz * R, 0, 0, 0); v(x, y + R * 1.5, z, 0, 0, 0); v(x - rx * R, y, z - rz * R, 0, 0, 0); v(x, y - R * 1.5, z, 0, 0, 0); },
    end() { const n = pos.length / 3; while (k < n) v(0, -50, 0, 0, 0, 0); aP.needsUpdate = aC.needsUpdate = true; },
    dispose() { g.dispose(); m.dispose(); },
  };
}

export function createShow(E, f, SQ, B) {
  const R = E.api('render'), A = () => E.api('audio'), low = isLow(E), root = new THREE.Group(); root.name = 'fest-show';
  // ---- גוף: מסכי הצד על עמודים, מוניטורים, ומיקרופון נמוך לסולן ----
  const bx = (r, fw, y, w, h, l, c, o) => { const p = SQ.p(r, fw, y); B.box(p.x, p.y, p.z, l, h, w, c, o); };
  for (const s of [-1, 1]) {
    const c = Math.cos(s * 0.22), q = SQ.p(s * SIDE.r, SIDE.f - 0.14, SIDE.y); B.box(q.x, q.y, q.z, 0.2, SIDE.h + 0.24, SIDE.w + 0.24, '#141820', { ry: s * 0.22 });
    for (const e of [-1, 1]) { const r = s * SIDE.r + e * (SIDE.w / 2 - 0.5) * c, fw = SIDE.f + e * (SIDE.w / 2 - 0.5) * Math.sin(s * 0.22) - 0.35; bx(r, fw, SIDE.y / 2 + 0.8, 0.14, SIDE.y + 1.6, 0.14, '#39414c'); bx(r, fw, 0.06, 0.9, 0.12, 0.9, '#2c323b'); }
    bx(s * 4.6, 3.95, SQ.H + 0.16, 0.8, 0.32, 0.42, '#15181d', { rz: 0.35 });
    for (const y of [4.9, 5.7]) bx(s * 8.15, 4.1, y, 0.66, 0.74, 0.6, '#191d24'); // רמקולים תלויים
  }
  const MIC = SQ.p(0, 3.55, SQ.H); B.cyl(MIC.x + 0.33, MIC.y + 0.51, MIC.z, 0.014, 1.02, '#20242a'); B.cyl(MIC.x + 0.33, MIC.y + 0.02, MIC.z, 0.15, 0.03, '#20242a'); B.ball(MIC.x + 0.29, MIC.y + 1.04, MIC.z, 0.045, '#7b838d');
  // פנסים נעים: גוף קטן לכל אלומה
  const FX = [];
  const head = (r, fw, y, kind) => { bx(r, fw, y, 0.34, 0.34, 0.34, '#0f1217'); FX.push({ o: SQ.p(r, fw, y), kind, i: FX.length, r }); };
  for (const r of low ? [-6.3, -2.1, 2.1, 6.3] : [-6.6, -4, -1.4, 1.4, 4, 6.6]) head(r, -3.9, 6.0, 'crowd');
  for (const r of low ? [-7.6, 7.6] : [-7.6, -2.6, 2.6, 7.6]) head(r, -3, 7.05, 'sky');
  for (const s of [-1, 1]) { head(s * 14.2, 2.4, 0.5, 'sky'); if (!low) head(s * 15.4, -3, 0.5, 'sky'); }
  for (const r of [-3.6, 3.6]) head(r, 4.05, 6.0, 'wash');
  head(0.9, 4.2, 6.1, 'spot');
  const led = buildLed(SQ), nS = low ? 70 : 120, rays = buildRays(FX.length, FX.length, nS);
  led.set(); root.add(led.mesh, rays.mesh);

  const sh = { root, t: -1, on: false, src: null, level: 0.25, sung: null, title: '', out: 0, conduct: false };
  const look = { ...LOOK.idle, A: LOOK.idle.A.clone(), B: LOOK.idle.B.clone() }, party = { b: 0, sway: 0, clap: 0, hop: 0 };
  let bpm = 96, player = null, file = null, vol = 0.9, time = 0, solo = null, hit = 0, lastB = -1, sticks = [], card = null, fading = 0, prepped = false, cfg = {}, gen = 0, sing = 0;
  const synth = () => sh.src === 'synth';
  // הפעימה: המנגינה שלנו — לפי התווים; שיר מוקלט — קצב קבוע (הקצב האמיתי לא ידוע, ולכן התנועות רחבות)
  const beat = () => (sh.t < 0 ? time * 0.8 : synth() ? beatAt(sh.t) : (sh.t * bpm) / 60);

  // ---- המוזיקה ----
  function startSynth(from = 0) {
    sh.src = 'synth';
    try {
      A().placeMusic('fest-song', { spec: spec(from), volume: vol * 0.75 });
      if (!A().placeBuffer) return;
      const v = choirBuffer(), g = gen; if (v) { A().placeBuffer('fest-choir', v, { volume: vol, offset: from }); return; }
      // הבנים עוד מתרנדרים (מחשב איטי, או שדילגו על הנאומים): הליווי כבר מנגן, והם נכנסים במקום הנכון כשהם מוכנים
      prepareChoir().then((b) => { if (b && gen === g && sh.on && synth() && !fading && sh.t < b.duration - 3) A().placeBuffer('fest-choir', b, { volume: vol, offset: sh.t }); });
    } catch { /* */ }
  }
  Object.assign(sh, {
    // pick(data) → [{id, start}…] לפי הסדר; ברירת המחדל — השירים של ערב הפתיחה (choir.json, ‏show.opening)
    prepare(pick) {
      if (prepped) return; prepped = true; const g = ++gen;
      try { if (A().concert) A().concert(true); } catch { /* */ }
      try { if (A().showFile) A().showFile().then((b) => { file = b; if (b && player && !sh.on) { player.stop(); player = null; } }); } catch { /* */ }
      Promise.resolve(A().showData ? A().showData() : null).then((d) => {
        if (g !== gen || sh.on || file || !d || !A().showPlayer) return;
        cfg = d.show || {}; const by = new Map((d.songs || []).map((q) => [q.id, q]));
        const L = (pick ? pick(d) : cfg.opening || []).map((id) => by.get(id)).filter(Boolean).map((q) => ({ id: q.id, title: q.title, credit: q.credit, start: +(cfg.start || {})[q.id] || 0 }));
        player = A().showPlayer(); player.stop(); player.prepare(L);
      }).catch(() => { player = null; });
    },
    ready: () => !!file || !player || player.state === 'ready' || (player.state === 'failed' && !!choirBuffer()),
    play() {
      sh.on = true; sh.t = 0; fading = 0; bpm = +cfg.bpm || 96; vol = 0.9;
      try { if (A().concert) A().concert(true); } catch { /* */ }
      if (file) { sh.src = 'file'; if (player) { player.stop(); player = null; } try { A().placeBuffer('fest-choir', file, { volume: vol }); } catch { /* */ } }
      else if (player && player.state === 'ready' && player.start()) {
        sh.src = 'yt'; sh.sung = player.song;
        // נעצר באמצע (רשת, חסימה): ממשיכים מתחילת החלק הבא עם המנגינה שלנו
        player.onFail = () => { if (!sh.on || sh.src !== 'yt') return; const n = PARTS.find((p) => p.t0 >= sh.t - 0.5); sh.t = n ? n.t0 : sh.t; if (n) startSynth(n.t0); };
      } else { if (player) { player.stop(); player = null; } startSynth(0); }
      sh.title = sh.src === 'yt' ? sh.sung.title : sh.src === 'file' ? cfg.fileTitle || '' : '';
      led.set(sh.title ? '♪ ' + sh.title : '');
      return sh.src;
    },
    volume(v) { vol = v; try { if (player) player.level(v); A().musicVolume('fest-song', v * 0.75); A().musicVolume('fest-choir', v); } catch { /* */ } },
    // סוף: דעיכה (שניות) ואז הכול משתחרר והרדיו חוזר
    stop(fade = 0) {
      if (fade > 0 && sh.on) { fading = fade; if (player) player.level(0, fade); try { A().musicVolume('fest-song', 0); A().musicVolume('fest-choir', 0); } catch { /* */ } return; }
      const was = sh.on || prepped; sh.on = false; sh.t = -1; fading = 0; prepped = false; gen++; file = null; sh.src = null;
      sh.caption(null);
      if (player) { player.onFail = null; player.stop(); player = null; }
      if (!was) return;
      try { A().stopMusic('fest-song'); A().stopMusic('fest-choir'); if (A().concert) A().concert(false); if (A().dropShowFile) A().dropShowFile(); } catch { /* */ }
      home();
    },
    // כיתוב תחתון בתחילת ההופעה: השם והמנצח
    caption(big, small, line) {
      if (card) { card.remove(); card = null; }
      if (!big) return;
      card = document.createElement('div'); card.className = 'tc-show-card' + (line ? ' line' : ''); card.dir = 'rtl';
      const b = document.createElement('b'), s = document.createElement('span'); b.textContent = big; s.textContent = small || ''; card.append(b, s);
      (document.getElementById('hud') || document.body).appendChild(card);
    },
    soloist: () => solo, mic: MIC,
    beat, step, frame, info: () => ({ on: sh.on, t: Math.round(sh.t * 10) / 10, src: sh.src, part: sh.on ? partAt(sh.t).id : null, title: sh.title, player: player ? player.state : null, why: player ? player.why : null, solo: solo ? Math.round(solo.u * 100) / 100 : null }),
    dispose() { sh.stop(); for (const n of f.npcs) { try { const N = E.api('npc'); if (n === 'mordechai' && N.conduct) N.conduct(n, null); } catch { /* */ } } led.dispose(); rays.dispose(); root.removeFromParent(); },
  });
  function home() { if (solo) solo.want = 0; if (f.crowd) f.crowd.party = null; }

  // ---- צעד ----
  function step(dt) {
    time += dt;
    if (sh.on) {
      sh.t += dt;
      // השעון נצמד לקול, קדימה בלבד (מחשב איטי: המשחק מפגר, והזיקוקים חייבים ליפול על השיא)
      let at = NaN; try { at = sh.src === 'yt' ? player.time() : A().bufferTime ? A().bufferTime('fest-choir') : NaN; } catch { /* */ }
      if (at > sh.t + 0.12 && at < sh.t + 30) sh.t += Math.min(at - sh.t, dt * 3 + (at - sh.t) * 0.08);
      if (fading > 0 && (fading -= dt) <= 0) { sh.stop(); return; }
    }
    const P = sh.on ? partAt(sh.t) : null, L = LOOK[P ? P.id : 'idle'], k = Math.min(1, dt * 2.2), b = beat();
    look.A.lerp(L.A, k); look.B.lerp(L.B, k); look.lev += (L.lev - look.lev) * k; sh.level = look.lev;
    sh.out = clamp(sh.out + dt * 1.2, 0, 1);
    if (Math.floor(b) !== lastB) { lastB = Math.floor(b); if (sh.on) hit = lastB % (P.n || 4) === 0 ? 1 : 0.55; }
    hit = Math.max(0, hit - dt * 2.6);
    const Cw = f.crowd;
    if (Cw) {
      sing += ((P && P.id !== 'after' ? 1 : 0) - sing) * Math.min(1, dt * 4); Cw.sing(sing);
      if (sh.on) { party.b = b; party.sway += (L.sway - party.sway) * k; party.clap += (L.clap - party.clap) * k; party.hop = L.hop; Cw.party = party; } else Cw.party = null;
    }
    choir(dt, b, P);
    if (P && f.npcs.has('mordechai')) { const N = E.api('npc'); if (sh.conduct && N && N.conduct) N.conduct('mordechai', b - P.b0 * (synth() ? 1 : 0), look.lev, synth() ? P.n : 4); }
  }
  // תנועות היד של הקבוצה: לכל חלק רשימה של [מפעימה, תנוחה] בתוך החלק; מעבר רך של פעימה, וגל קטן מהמרכז לצדדים
  const MOVES = {
    open: [[0, 0], [12, POSE.OFFER], [18, POSE.HEART], [22, 0]],
    chorus: [[0, POSE.OFFER], [7, 0], [8, POSE.HEART], [15, 0], [16, POSE.RAISE], [23, 0], [24, POSE.OFFER], [31, 0]],
    solo: [[0, 0], [12, POSE.HEART], [21, 0]],
    high: [[0, POSE.SWAY], [8, POSE.CLAP], [16, POSE.SWAY], [24, POSE.OFFER], [30, 0]],
    end: [[0, POSE.CLAP], [7, 0], [8, POSE.OFFER], [11, 0], [12, POSE.RAISE], [22, 0]],
    after: [[0, 0], [4, POSE.CLAP], [16, POSE.SWAY], [32, POSE.OFFER], [40, 0]],
  };
  function choir(dt, b, P) {
    const Q = f.choir; if (!Q.length) return;
    if (!solo) { const c = Q.reduce((m, q) => (q.row === 2 && Math.abs(q.r + 0.6) < Math.abs(m.r + 0.6) ? q : m), Q.find((q) => q.row === 2)); solo = { c, u: 0, want: 0 }; }
    solo.want = P && P.id === 'solo' ? 1 : P && P.id === 'chorus' && sh.t > P.t0 + 15 ? 1 : 0;
    const len = 5.6, v = (dt * 1.25) / len; solo.u = clamp(solo.u + clamp(solo.want - solo.u, -v, v), 0, 1);
    const lb = P ? (synth() ? b - P.b0 : ((sh.t - P.t0) * bpm) / 60) : 0, M = P ? MOVES[P.id] : null, live = P ? 1 : 0.18;
    for (const q of Q) {
      const a = q.a, sw = Math.sin(b * Math.PI * 0.5 + q.r * 0.05);
      if (q === solo.c && solo.u > 0) { soloStep(q, lb, P, sw); continue; }
      a.x = q.x; a.z = q.z + sw * 0.075 * live; a.y = q.y; a.h = SQ.h - q.r * 0.035; a.yaw = -sw * 0.14 * live; a.amp = 0; a.hop = P ? 0.016 * Math.max(0, Math.cos(b * Math.PI * 2)) : 0;
      a.pose = 0; a.ph = b * 1.5708;
      if (M) {
        const x = lb - Math.abs(q.r) * 0.07 - q.row * 0.05; let i = 0; while (i + 1 < M.length && x >= M[i + 1][0]) i++;
        const cur = M[i], nx = M[i + 1], e = S01(0, 1.1, x - cur[0]), o = nx ? 1 - S01(nx[0] - 0.9, nx[0], x) : 1;
        if (cur[1]) a.pose = poseK(cur[1], Math.min(e, o));
      }
    }
  }
  // הסולן: יורד מהמדרגה, עובר ליד המנצח אל המיקרופון, שר, וחוזר
  function soloStep(q, lb, P, sw) {
    const a = q.a, W = [{ x: q.x, y: q.y, z: q.z }, SQ.p(-1.25, -0.75, SQ.H), SQ.p(-1.35, 2.3, SQ.H), MIC], D = [0.14, 0.7, 1];
    const u = solo.u, i = u < D[0] ? 0 : u < D[1] ? 1 : 2, s = (u - (i ? D[i - 1] : 0)) / (D[i] - (i ? D[i - 1] : 0)), A0 = W[i], B0 = W[i + 1];
    a.x = A0.x + (B0.x - A0.x) * s; a.z = A0.z + (B0.z - A0.z) * s; a.y = i === 0 ? A0.y + (B0.y - A0.y) * S01(0.35, 0.8, s) : SQ.y + SQ.H; a.hop = 0; a.pose = 0;
    if (u < 1) { const d = solo.want > 0.5 ? 1 : -1; a.h = headingOf((B0.x - A0.x) * d, (B0.z - A0.z) * d); a.ph += 0.115; a.amp = 0.85; a.yaw = 0; return; }
    a.amp = 0; a.h = SQ.h; a.yaw = sw * 0.12; a.z += sw * 0.03;
    const M = [[0, 0], [3, POSE.OFFER], [8, 0], [9, POSE.HEART], [15, 0], [15.5, POSE.OFFER], [20, 0], [20.5, POSE.HEART], [24, 0]];
    let j = 0; while (j + 1 < M.length && lb >= M[j + 1][0]) j++;
    if (P && P.id === 'solo' && M[j][1]) { const n = M[j + 1]; a.pose = poseK(M[j][1], Math.min(S01(0, 1.2, lb - M[j][0]), n ? 1 - S01(n[0] - 0.9, n[0], lb) : 1)); }
  }

  // ---- ציור ----
  const _c = new THREE.Color(), WARM = C('#ffe2b0');
  function frame(dark) {
    const u = led.un, cam = R.camera().position, b = beat(), lev = look.lev, on = sh.out;
    u.uTime.value = time % 600; u.uBeat.value = b % 960; u.uLev.value = lev; u.uHit.value = hit; u.uOn.value = on * (0.72 + 0.28 * dark); u.uA.value.copy(look.A); u.uB.value.copy(look.B);
    const e0 = dark * on, far = Math.hypot(cam.x - SQ.x, cam.z - SQ.z);
    rays.mesh.visible = e0 > 0.04 && far < 220;
    if (!rays.mesh.visible) return;
    rays.begin(0);
    const D = [];
    for (const q of FX) {
      const s = q.r < 0 ? -1 : 1, i = q.i, t = b * 0.39; let ya, pi, L, w1, e, c = i % 2 ? look.A : look.B;
      if (q.kind === 'crowd') { ya = Math.sin(t + i * 0.9) * (0.35 + 0.3 * lev) - q.r * 0.04; pi = -0.2 - 0.09 * Math.sin(t * 0.7 + i * 1.7); L = 34; w1 = 5; e = 0.07 + 0.12 * lev + 0.08 * hit * lev; } else if (q.kind === 'sky') { ya = s * (Math.abs(q.r) > 10 ? -0.15 - 0.4 * Math.abs(Math.sin(t * 0.5 + i)) : 0.5 + 0.5 * Math.sin(t * 0.5 + i)); pi = 0.95 + 0.3 * Math.sin(t * 0.62 + i * 1.3); L = 62; w1 = 6.5; e = 0.08 + 0.22 * lev + 0.08 * hit * lev; } else if (q.kind === 'wash') { ya = Math.PI - s * 0.12 + 0.12 * Math.sin(t * 0.8 + i); pi = -0.42; L = 9; w1 = 3.6; e = 0.12 + 0.1 * lev; } else {
        // זרקור: עוקב אחרי הסולן; בלי סולן — על המנצח
        const g = solo && solo.u > 0.05 ? solo.c.a : SQ.p(0, 0.9, SQ.H), dx = g.x - q.o.x, dy = g.y + 0.6 - q.o.y, dz = g.z - q.o.z, n = Math.hypot(dx, dy, dz); e = (solo && solo.u > 0.05 ? 0.34 : 0.16) * e0;
        rays.beam(q.o, dx / n, dy / n, dz / n, n * 1.1, 0.25, 1.7, WARM, e, cam); D.push([g.x, SQ.y + SQ.H + 0.03, g.z, 1.25, WARM, e * 1.7]); continue;
      }
      const h = Math.PI / 2 - ya, dx = Math.sin(h) * Math.cos(pi), dz = Math.cos(h) * Math.cos(pi), dy = Math.sin(pi);
      rays.beam(q.o, dx, dy, dz, L, 0.22, w1, c, e * e0, cam);
      if (q.kind === 'crowd') { const n = (q.o.y - SQ.y - 0.05) / -dy; D.push([q.o.x + dx * n, SQ.y + 0.05, q.o.z + dz * n, 3.4, c, (0.04 + 0.05 * lev) * e0]); } else if (q.kind === 'wash') D.push([SQ.x - 2.6 + 1.6 * Math.sin(t), SQ.y + SQ.H + 0.03, SQ.z + q.r, 2.6, c, 0.16 * e0]);
    }
    rays.begin(rays.d0); for (const d of D) rays.disc(...d);
    rays.begin(rays.s0);
    // מקלות אור בידיים של מי שמניף — רק בחלקים השקטים והגבוהים
    const list = f.crowd ? f.crowd.list : [];
    if (sh.on && dark > 0.3) {
      if (!sticks.length) sticks = list.filter((a) => a.base !== 1 && a.kind !== 'choir' && a.sty < 0.6).slice(0, nS).map((a, i) => ({ a, c: [C('#59b7ff'), C('#ffd35a'), C('#ffffff')][i % 3] }));
      const rx0 = cam.z - SQ.cz, rz0 = SQ.cx - cam.x, n0 = Math.hypot(rx0, rz0) || 1, rx = rx0 / n0, rz = rz0 / n0;
      for (const q of sticks) {
        const a = q.a; if (!(a.jk > 0.3) || a.jp !== POSE.SWAY) continue;
        const H = a.k * 1.765, l = 0.34 * Math.sin(a.ph), sx = Math.cos(a.h) * l * 0.8, sz = Math.sin(a.h) * l * 0.8, R0 = Math.max(0.08, 0.0045 * Math.hypot(a.x - cam.x, a.z - cam.z));
        rays.glow(a.x + Math.cos(a.h) * 0.24 + sx, a.y + (a.hop || 0) + H * 1.24, a.z + Math.sin(a.h) * 0.24 + sz, R0, rx, rz, _c.copy(q.c), 1.5 * a.jk);
      }
    }
    rays.end();
  }
  return sh;
}
