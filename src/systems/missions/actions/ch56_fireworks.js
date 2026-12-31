// זיקוקים (m29, m30): כל הזיקוקים — עצם Points אחד, קריאת ציור אחת (כולל שובלים, הבזק, זוהר עשן והשתקפות במים).
// בלי אורות חיים. המיקום של כל ניצוץ מחושב מנוסחה (בלי מצב), כך שאין הקצאות בזמן המופע.
//   const fw = createFireworks(k);            // k — ערכת הבמה: מתעדכן ונמחק לבד. אפשר גם createFireworks(E) ואז לקרוא fw.tick(dt), ובסוף fw.dispose()
//   fw.warm()                                  // קומפילציה מראש (ברקע) — לקרוא בשלב שלפני המופע, או לפחות כמה שניות לפניו
//   fw.launch({ x, z, y: 110, color: '#ffd23f', color2, kind: 'ball'|'ring'|'willow'|'star'|'palm'|'crackle', size: 1, rise: 1.4, ground })
//   const s = fw.show(24, { sites: [{x,z}…], y: [90, 150], kinds, colors, rate: 1.1, finale: 5, size: 1, onBurst }) → { done, stop() }
//   fw.flash — 0..1, עוצמת האור של הרגע (להאיר קהל: crowd.autoGlow=false; crowd.glow(0.32 + fw.flash * 0.5)) · fw.busy — יש ניצוצות באוויר
// y — גובה הפיצוץ מעל פני הים. rise: 0 — מתפוצץ מיד. sites: דוברות / גגות.
import * as THREE from 'three';
import { addFx, removeFx, groundY, clamp } from '../jobs/fx.js';

const TAU = Math.PI * 2;
export const FW_COLORS = ['#ffcf4a', '#ff5a4e', '#4fb4ff', '#58e08a', '#c58bff', '#ff9a3c', '#f4f6ff'];
const GOLD = '#ffc765';
function rand(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// R — רדיוס סופי (מ'), k — חיכוך, g — נפילה, life — שניות, trail — כמה נקודות שובל ומה המרווח ביניהן, s — גודל ניצוץ, tw — נצנוץ
const KINDS = {
  ball: { R: 34, k: 1.7, g: 3.2, life: 2.5, trail: 2, td: 0.07, s: 1, tw: 0.25 },
  ring: { R: 36, k: 1.8, g: 2.6, life: 2.4, trail: 2, td: 0.06, s: 1.15, tw: 0.1 },
  willow: { R: 34, k: 1.15, g: 6.5, life: 4.4, trail: 6, td: 0.13, s: 0.8, tw: 0.35, gold: true },
  star: { R: 32, k: 2.1, g: 1.4, life: 2.6, trail: 2, td: 0.05, s: 1.2, tw: 0.1 },
  palm: { R: 40, k: 1.3, g: 7, life: 3.2, trail: 9, td: 0.09, s: 1.1, tw: 0.1 },
  jet: { R: 7.5, k: 1.5, g: 5, life: 1.5, trail: 2, td: 0.05, s: 0.42, tw: 0.4, gold: true }, // מזרקת ניצוצות קרה בקדמת הבמה
  crackle: { R: 30, k: 1.9, g: 3, life: 3, trail: 1, td: 0.07, s: 0.9, tw: 1 },
};
export const FW_KINDS = Object.keys(KINDS);
// הכיוונים של כל צורה — מחושבים פעם אחת. ארבעה מספרים לניצוץ: x, y, z, ו-1 אם הוא בצבע השני
const DIRS = {};
function dirsOf(kind) {
  if (DIRS[kind]) return DIRS[kind];
  const r = rand(kind.length * 977 + kind.charCodeAt(0)), a = [];
  const sph = (n, j, m0 = 1, c = 0) => { for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), t = i * 2.399963, m = m0 * (1 - r() * j); a.push(Math.cos(t) * q * m, y * m, Math.sin(t) * q * m, c); } };
  if (kind === 'ball') { sph(84, 0.1); sph(22, 0.05, 0.45, 1); }
  if (kind === 'jet') for (let i = 0; i < 60; i++) { const t = i * 2.4, q = 0.05 + 0.16 * r(), m = 0.35 + 0.65 * r(); a.push(Math.cos(t) * q * m, m, Math.sin(t) * q * m, 0); }
  if (kind === 'crackle') sph(80, 0.45);
  if (kind === 'ring') { for (let i = 0; i < 46; i++) { const t = (i / 46) * TAU; a.push(Math.cos(t), 0, Math.sin(t), 0); } sph(20, 0.1, 0.4, 1); }
  if (kind === 'willow') for (let i = 0; i < 44; i++) { const y = -0.15 + 1.1 * r(), q = Math.sqrt(Math.max(0, 1 - y * y)), t = i * 2.399963, m = 0.65 + r() * 0.35; a.push(Math.cos(t) * q * m, y * m, Math.sin(t) * q * m, 0); }
  if (kind === 'palm') for (let i = 0; i < 13; i++) { const t = (i / 13) * TAU + r() * 0.3, y = 0.35 + r() * 0.5, q = Math.sqrt(1 - y * y); a.push(Math.cos(t) * q, y, Math.sin(t) * q, 0); }
  if (kind === 'star') { const P = []; for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU, m = i % 2 ? 0.42 : 1; P.push([Math.sin(t) * m, Math.cos(t) * m]); } for (let i = 0; i < 10; i++) { const p = P[i], q = P[(i + 1) % 10]; for (let j = 0; j < 7; j++) { const u = j / 7; a.push(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, 0, 0); } } }
  return (DIRS[kind] = new Float32Array(a));
}
function sprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, '#fff'); q.addColorStop(0.14, '#fff'); q.addColorStop(0.32, 'rgba(255,255,255,.42)'); q.addColorStop(0.65, 'rgba(255,255,255,.1)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createFireworks(kOrE, o = {}) {
  const k = kOrE.onFrame && kOrE.E ? kOrE : null, E = k ? k.E : kOrE;
  const low = E.quality && E.quality() === 'low';
  const MAX = o.max || (low ? 5200 : 8000);
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), siz = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  const attr = (a, n) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; };
  const aP = attr(pos, 3), aC = attr(col, 3), aS = attr(siz, 1), ATT = [aP, aC, aS];
  geo.setAttribute('position', aP); geo.setAttribute('color', aC); geo.setAttribute('aSize', aS);
  geo.setDrawRange(0, 0);
  const tex = sprite();
  const mat = new THREE.PointsMaterial({ size: 1, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
  mat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aSize;\n' + sh.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;').replace('#include <logdepthbuf_vertex>', 'gl_PointSize = clamp( gl_PointSize, 1.6, 420.0 );\n#include <logdepthbuf_vertex>'); };
  mat.customProgramCacheKey = () => 'ch56-fireworks';
  const mesh = new THREE.Points(geo, mat);
  mesh.name = 'ch56-fireworks'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 8; mesh.matrixAutoUpdate = false;
  const R = E.api('render');
  if (R && R.add) R.add(mesh);
  const shells = [], shows = [], pend = [], rnd = rand(o.seed || 5610);
  const tmp = new THREE.Color(), cur = { x: 0, y: 0, z: 0 };
  let dense = 1, t = 0, n = 0, drawT = -1, dead = false, lastBoom = -9, booms = 0;

  const put = (x, y, z, r, g, b, s) => { if (n >= MAX) return; const i = n * 3; pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; col[i] = r; col[i + 1] = g; col[i + 2] = b; siz[n++] = s; };
  const rgb = (c) => { tmp.set(c); return [tmp.r, tmp.g, tmp.b]; };
  const camPos = () => { const c = R && R.camera ? R.camera() : null; return c ? c.position : E.pos(); };

  function sound(sh, what) {
    const c = camPos(), d = Math.hypot(sh.x - c.x, sh.y - (c.y || 0), sh.z - c.z), v = clamp(130 / Math.max(60, d), 0.12, 1) * (o.vol ?? 1);
    const go = () => {
      if (what === 'boom') { booms++; if (t - lastBoom < 0.16) return; lastBoom = t; }
      try { const A = E.api('audio'); if (what === 'boom') A.play('boom', { volume: 0.34 * v, rate: 1.15 }); else if (what === 'crackle') A.play('pop', { volume: 0.3 * v }); else A.play('whoosh', { volume: 0.22 * v }); } catch { /* */ }
    };
    // הקול מגיע אחרי האור (מוגבל, שלא יתנתק מהתמונה)
    pend.push({ at: t + Math.min(0.9, what === 'rise' ? 0 : d / 420), f: go });
  }

  function at(s, i, a) { // המיקום של ניצוץ i בגיל a → cur
    const K = s.K, d = s.d, e = 1 - Math.exp(-K.k * a), r = K.R * s.s * e, x = d[i];
    let y = d[i + 1], z = d[i + 2];
    if (s.kind === 'ring') { const yy = y * s.ct - z * s.st; z = y * s.st + z * s.ct; y = yy; }
    cur.x = s.x + s.lean + (x * s.ca + z * s.sa) * r;
    cur.y = s.y + y * r - (K.g / K.k) * (a - e / K.k);
    cur.z = s.z + (-x * s.sa + z * s.ca) * r;
  }
  function draw(s, age, cam) {
    const K = s.K, a = age - s.rise;
    if (a < 0) { // הרקטה עולה, עם שובל ניצוצות
      for (let j = 0; j < 9; j++) {
        const u = (age - j * 0.045) / s.rise;
        if (u <= 0) break;
        const w = 1 - (1 - u) * (1 - u), f = (1 - j / 9) * 0.9;
        put(s.x + s.lean * w + Math.sin(j * 2.1 + age * 30) * 0.12 * j, s.y0 + (s.y - s.y0) * w - j * 0.25, s.z, 1.4 * f, 0.95 * f, 0.5 * f, j ? 2.2 : 3.8);
      }
      return;
    }
    const far = clamp(Math.hypot(s.x - cam.x, s.z - cam.z) / 230, 1, 3.2); // רחוק — ניצוצות גדולים יותר, אחרת הם נקודות של פיקסל
    const u = a / K.life, d = s.d, white = Math.max(0, 1 - a / 0.22), base = u < 0.55 ? 1 : Math.max(0, 1 - (u - 0.55) / 0.45), br = (1.7 * base * base + white * 1.3) * dense * (s.kind === 'jet' ? 0.4 : 1);
    const c1 = s.c1, c2 = s.c2, r1 = c1[0], g1 = c1[1], b1 = c1[2];
    // הרבה זיקוקים יחד — כל אחד מעט פחות בהיר, אחרת הכול נשרף ללבן
    // הבזק, וזוהר העשן שנשאר אחריו
    if (a < 0.45 && s.kind !== 'jet') { const f = (1 - a / 0.45) * dense; put(s.x + s.lean, s.y, s.z, (0.5 + r1 * 0.5) * f, (0.5 + g1 * 0.5) * f, (0.5 + b1 * 0.5) * f, 46 * s.s * (0.7 + a)); }
    const sm = s.kind === 'jet' ? 0 : 0.05 * base * dense; if (sm) put(s.x + s.lean, s.y - a * 2, s.z, (r1 + 0.2) * sm, (g1 + 0.2) * sm, (b1 + 0.24) * sm, 95 * s.s);
    for (let i = 0, m = 0; i < d.length; i += 4, m++) {
      const C = d[i + 3] === 1 ? c2 : c1, h = ((m * 7919 + s.seed) % 97) / 97;
      let f = br;
      if (K.tw >= 1) { if (u > 0.3) f *= Math.sin(a * 40 + h * 60) > 0.35 ? 2 : 0.12; } else if (u > 0.4) f *= 1 - K.tw * (0.5 + 0.5 * Math.sin(a * 22 + h * 40));
      for (let j = 0; j <= K.trail; j++) {
        const aj = a - j * K.td;
        if (aj < 0) break;
        at(s, i, aj);
        if (cur.y < s.y0 + (s.kind === 'jet' ? 0 : 0.5)) continue;
        const q = f * (j ? 0.55 * (1 - j / (K.trail + 1)) : 1), wq = j ? 0 : white * 0.6 * dense;
        put(cur.x, cur.y, cur.z, C[0] * q + wq, C[1] * q + wq, C[2] * q + wq, (j ? 2.5 : 3.8) * K.s * far * Math.sqrt(Math.min(1.6, s.s)));
      }
    }
    // השתקפות: שביל אור על המים בין המצלמה לזיקוק
    if (s.water && cam.y > 0.5) {
      const dx = s.x - cam.x, dz = s.z - cam.z, D = Math.hypot(dx, dz) || 1, k0 = cam.y / (cam.y + s.y), f = 0.8 * base * dense * Math.min(1, a * 6);
      for (let j = 0; j < 30; j++) {
        const v = k0 * (0.4 + (j / 29) * 2.1);
        if (v > 0.97) break;
        const wob = Math.sin(j * 12.9 + t * (2 + (j % 3))) * (0.6 + v * D * 0.022), x = cam.x + dx * v - (dz / D) * wob, z = cam.z + dz * v + (dx / D) * wob;
        if (E.isWater && !E.isWater(x, z)) continue;
        const e = f * Math.max(0, 1 - Math.abs(j - 12) / 19) * (0.55 + 0.45 * Math.sin(t * 5 + j * 4.1));
        put(x, 0.9, z, r1 * e, g1 * e, b1 * e, 2.4 + v * D * 0.05);
      }
    }
  }

  const fw = {
    mesh, flash: 0,
    get busy() { return shells.length > 0 || shows.some((s) => !s.done); }, get count() { return n; }, get booms() { return booms; }, get live() { let c = 0; for (const s of shells) if (s.burst) c++; return c; },
    warm() { try { const r = R.renderer(); if (r && r.compileAsync) r.compileAsync(mesh, R.camera(), R.scene()).catch(() => {}); } catch { /* */ } return fw; },
    launch(q) {
      if (dead) return null;
      const kind = KINDS[q.kind] ? q.kind : 'ball', K = KINDS[kind], water = !!(E.isWater && E.isWater(q.x, q.z)), c = camPos();
      // כוכב — פונה אל המצלמה (אחרת לא רואים שזה כוכב); טבעת — נטויה
      const face = kind === 'star' ? Math.atan2(c.x - q.x, c.z - q.z) : rnd() * TAU, tilt = 0.35 + rnd() * 0.5;
      const sh = {
        x: q.x, z: q.z, y: q.y || 110, y0: Number.isFinite(q.ground) ? q.ground : water ? 0.5 : groundY(E, q.x, q.z), kind, K, d: dirsOf(kind),
        c1: rgb(q.color || (K.gold ? GOLD : FW_COLORS[Math.floor(rnd() * FW_COLORS.length)])), c2: q.color2 ? rgb(q.color2) : [1, 0.95, 0.82],
        s: q.size || 1, rise: q.rise ?? 1.3, t0: t, ca: Math.cos(face), sa: Math.sin(face), ct: Math.cos(tilt), st: Math.sin(tilt), lean: q.rise === 0 ? 0 : (rnd() - 0.5) * 10,
        burst: false, water, on: q.onBurst || null, seed: Math.floor(rnd() * 1000),
      };
      shells.push(sh);
      if (sh.rise > 0.2) sound(sh, 'rise');
      return sh;
    },
    show(sec, q = {}) {
      const sites = q.sites && q.sites.length ? q.sites : [{ x: E.pos().x, z: E.pos().z - 160 }];
      const [ya, yb] = q.y || [90, 150], cols = q.colors || FW_COLORS, kinds = q.kinds || ['ball', 'ring', 'willow', 'ball', 'palm', 'star', 'crackle'];
      let next = 0, i = 0;
      const s = { t: 0, sec, done: false, stop() { s.done = true; }, tick(dt) {
        s.t += dt;
        if (s.t >= sec) { s.done = true; return; }
        const fin = s.t > sec - (q.finale ?? 4);
        while (!s.done && s.t >= next) {
          const st = sites[(i * 2 + (rnd() < 0.4 ? 1 : 0)) % sites.length], kind = fin && i % 3 === 0 ? 'willow' : kinds[i % kinds.length];
          fw.launch({ x: st.x + (rnd() - 0.5) * 24, z: st.z + (rnd() - 0.5) * 24, y: ya + rnd() * (yb - ya), kind, color: kind === 'willow' ? undefined : cols[(i * 3 + 1) % cols.length], color2: cols[(i * 3 + 3) % cols.length], size: (q.size || 1) * (0.85 + rnd() * 0.35), rise: 1.1 + rnd() * 0.4, onBurst: q.onBurst });
          i++;
          next += ((fin ? 0.3 : 0.95) / (q.rate || 1)) * (0.7 + rnd() * 0.6);
        }
      } };
      shows.push(s);
      return s;
    },
    tick(dt) {
      if (dead) return;
      t += dt;
      for (let i = shows.length - 1; i >= 0; i--) { if (!shows[i].done) shows[i].tick(dt); if (shows[i].done) shows.splice(i, 1); }
      for (let i = pend.length - 1; i >= 0; i--) if (t >= pend[i].at) pend.splice(i, 1)[0].f();
      let fl = 0;
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i], a = t - s.t0 - s.rise;
        if (a >= 0 && !s.burst) { s.burst = true; sound(s, s.kind === 'jet' ? 'rise' : 'boom'); if (s.kind !== 'jet') { try { E.emit('sky:firework', { x: s.x, y: s.y, z: s.z }); } catch { /* בלי אלבום */ } } if (s.on) s.on(s); }
        if (a > 0 && a < 1.6 && s.kind !== 'jet') fl += Math.exp(-a * 3.2) * s.s;
        if (s.kind === 'crackle' && a > 1 && !s.cr) { s.cr = true; sound(s, 'crackle'); }
        if (a > s.K.life) shells.splice(i, 1);
      }
      fw.flash = Math.min(1, fl);
    },
    // כתיבת הנקודות — פעם בפריים
    frame() {
      if (dead || (!shells.length && !mesh.visible)) return;
      if (t === drawT) return;
      drawT = t; n = 0;
      { let live = 0; for (const s of shells) if (s.burst && s.kind !== 'jet') live++; dense = 1 / Math.sqrt(Math.max(1, live / 2.5)); }
      const c = camPos();
      for (const s of shells) draw(s, t - s.t0, c);
      geo.setDrawRange(0, n);
      mesh.visible = n > 0;
      if (n) for (const a of ATT) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    },
    dispose() { if (dead) return; dead = true; shells.length = shows.length = pend.length = 0; if (R && R.remove) R.remove(mesh); mesh.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); if (!k) removeFx(own); },
  };
  const own = { frame: () => fw.frame() };
  if (k) { k.onTick((dt) => fw.tick(dt)); k.onFrame(() => fw.frame()); k.onDispose(() => fw.dispose()); } else addFx(own);
  return fw;
}
