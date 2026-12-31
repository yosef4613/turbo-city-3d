// m37 "איפה שהמפה נגמרת" (פרק 8, מכונה 136): דרך עפר בלי GPS. אבנים עם נשר, המקור מצביע על הדרך, ויוני מצייר מפה.
//   m37_edge  — קצה הכביש: יוני, לוח הציור והאבן הראשונה · m37_stones — אבן אחרי אבן: פיצולים, טחב, צבי, ושלטים במבוי סתום
//   m37_gate  — השער של כפר הנשר: ר׳ שמעון באשנב, ומטוס נייר מעל השער
// בלי כישלון: דרך לא נכונה נגמרת אחרי 40–60 מ' בשלט מצחיק. 22 שנ' בלי התקדמות — יוני מצביע, ויש יעד.
import * as THREE from 'three';
import { clamp, dist, headingOf } from './ch56_kit.js';
import { sceneGroup, groundY } from '../jobs/fx.js';
import { batch } from './ch6_deed.js';
import { makeProp, registerProp } from './props.js';
import { logAction } from './real.js';
import { farmHerd } from '../../animals/farm.js';
import { gazelle } from '../../animals/wild2.js';
import { tools, lerp, smooth, seen } from './st7_kit.js';
import { persist } from './ch56_lighthouse.js';
import { thickFog } from './ch8_kit.js';
import { STONES, DEER, GATE, EDGE } from '../../../shared/north8.js';
import { nroad } from '../../../shared/north.js';
import { N8, hold, sim, loc, headTo, clearCars } from './st8_world.js';

// ---------- מרחק לאורך קו ----------
const along = (P) => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return S; };
const WAYS = { nesher: ['n8a', 'n8b', 'n8c', 'n8d'], trucks: ['n8t'], dead2: ['n8x'], dead3: ['n8y'] }; // הדרכים עצמן (shared/north.js)
const LINES = Object.fromEntries(Object.entries(WAYS).map(([k, L]) => { const P = L.flatMap((id, i) => nroad(id).pts.slice(i ? 1 : 0)); return [k, { P, S: along(P) }]; }));
export function onLine(id, x, z) { const { P, S } = LINES[id]; let b = { d: 1e9, s: 0 }; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], t = clamp(((x - P[i - 1][0]) * dx + (z - P[i - 1][1]) * dz) / (dx * dx + dz * dz), 0, 1), px = P[i - 1][0] + dx * t, pz = P[i - 1][1] + dz * t, d = Math.hypot(x - px, z - pz); if (d < b.d) b = { d, s: S[i - 1] + (S[i] - S[i - 1]) * t, x: px, z: pz }; } return b; }
export function pointOn(id, s) { const { P, S } = LINES[id]; let i = 1; while (i < P.length - 1 && S[i] < s) i++; const t = clamp((s - S[i - 1]) / (S[i] - S[i - 1] || 1), 0, 1); return { x: lerp(P[i - 1][0], P[i][0], t), z: lerp(P[i - 1][1], P[i][1], t), h: headingOf(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) }; }
const STONE_S = STONES.map((q) => onLine('nesher', q.x, q.z).s);

// ---------- הדף של יוני: במקום המפה הקטנה ----------
function sheet() {
  const css = document.createElement('style'); css.textContent = '.minimap{opacity:0!important}'; document.head.appendChild(css);
  const c = document.createElement('canvas'); c.width = 460; c.height = 420; c.style.cssText = 'position:fixed;left:14px;bottom:16px;width:230px;height:210px;z-index:24;transform:rotate(-2.2deg);filter:drop-shadow(0 6px 14px rgba(0,0,0,.45));pointer-events:none;transition:opacity .4s'; document.body.appendChild(c);
  const g = c.getContext('2d'), X0 = 1312, Z0 = -996, K = 1.24, at = (x, z) => [18 + (x - X0) * K, 52 + (z - Z0) * K], tr = [], marks = []; let n = 0, last = null;
  const rn = (i) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s) - 0.5; }, F = 'Rubik,Assistant,Heebo,Arial,sans-serif';
  const pen = (w, col = '#3b4149') => { g.lineWidth = w; g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; };
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#f3ecd9'; g.fillRect(0, 0, 460, 420); g.strokeStyle = 'rgba(120,150,180,.22)'; g.lineWidth = 1.5; for (let y = 52; y < 420; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(460, y); g.stroke(); } g.fillStyle = 'rgba(214,190,120,.75)'; g.save(); g.translate(230, 6); g.rotate(0.03); g.fillRect(-46, -14, 92, 28); g.restore();
    g.font = `800 25px ${F}`; g.fillStyle = '#3b4149'; g.direction = 'rtl'; g.textAlign = 'center'; g.fillText('המפה של יוני', 230, 40);
    pen(2.4, '#7f8a7a'); for (let i = 0; i < 26; i++) { const x = 30 + ((i * 83) % 400), y = 80 + ((i * 131) % 310); if (tr.some((p) => Math.hypot(p[0] - x, p[1] - y) < 26)) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 15); g.lineTo(x + 8, y + 15); g.closePath(); g.moveTo(x, y + 15); g.lineTo(x, y + 21); g.stroke(); } // עצים
    for (const [w, a] of [[5, 1], [2.2, 0.55]]) { pen(w); g.globalAlpha = a; g.beginPath(); tr.forEach((p, i) => { const x = p[0] + rn(i + w) * 3.4, y = p[1] + rn(i * 3 + w) * 3.4; if (!i || p[2]) g.moveTo(x, y); else g.lineTo(x, y); }); g.stroke(); } g.globalAlpha = 1;
    for (const m of marks) { const [x, y] = at(m.x, m.z); if (m.t === 'x') { pen(6, '#c8402e'); g.beginPath(); g.moveTo(x - 11, y - 11); g.lineTo(x + 11, y + 11); g.moveTo(x + 11, y - 11); g.lineTo(x - 11, y + 11); g.stroke(); } else if (m.t === 'stone') { pen(3.4, '#8a5a1c'); g.beginPath(); g.arc(x, y, 7, 0, 7); g.moveTo(x - 15, y + 6); g.quadraticCurveTo(x - 7, y - 14, x, y - 3); g.quadraticCurveTo(x + 7, y - 14, x + 15, y + 6); g.stroke(); } else if (m.t === 'deer') { pen(3.4, '#a0703c'); g.beginPath(); g.ellipse(x, y, 13, 7, 0, 0, 7); g.moveTo(x - 9, y + 5); g.lineTo(x - 9, y + 17); g.moveTo(x + 8, y + 5); g.lineTo(x + 8, y + 17); g.moveTo(x + 12, y - 3); g.lineTo(x + 19, y - 13); g.moveTo(x + 19, y - 13); g.lineTo(x + 15, y - 24); g.moveTo(x + 19, y - 13); g.lineTo(x + 26, y - 23); g.moveTo(x - 12, y - 2); g.quadraticCurveTo(x - 24, y - 6, x - 21, y - 17); g.stroke(); g.fillStyle = '#a0703c'; g.beginPath(); g.arc(x + 19, y - 11, 5, 0, 7); g.fill(); } else if (m.t === 'gate') { pen(5, '#23405f'); g.strokeRect(x - 12, y - 14, 24, 24); g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x, y + 10); g.stroke(); } }
    if (last) { const p = tr[tr.length - 1]; if (p) { g.fillStyle = '#2f7fe0'; g.beginPath(); g.arc(p[0], p[1], 8, 0, 7); g.fill(); pen(3, '#ffffff'); g.stroke(); } } g.strokeStyle = 'rgba(90,70,30,.35)'; g.lineWidth = 3; g.strokeRect(2, 2, 456, 416);
  }
  const S = {
    at(x, z, jump) { if (last && !jump && Math.hypot(x - last[0], z - last[1]) < 4) return; const far = !last || jump || Math.hypot(x - last[0], z - last[1]) > 30; last = [x, z]; const p = at(x, z); if (p[0] < 6 || p[0] > 454 || p[1] < 50 || p[1] > 414) return; tr.push([p[0], p[1], far]); draw(); },
    mark(t, x, z) { if (marks.some((m) => m.t === t && Math.hypot(m.x - x, m.z - z) < 12)) return; marks.push({ t, x, z }); n++; draw(); },
    big(on) { c.style.transition = 'transform .8s'; c.style.transform = on ? 'translate(calc(50vw - 130px),calc(-50vh + 90px)) scale(1.62) rotate(1deg)' : 'rotate(-2.2deg)'; }, el: c,
    show(on) { c.style.opacity = on ? 1 : 0; },
    off() { css.remove(); c.remove(); },
  };
  draw(); return S;
}

// ---------- לוח הציור של יוני, ומטוס הנייר ----------
registerProp('yoni_board', () => { const B = batch(); B.box('#8a6540', 0.62, 0.025, 0.46, 0, 0, 0); B.box('#f3ecd9', 0.55, 0.006, 0.4, 0, 0.016, 0); B.box('#c9ced3', 0.16, 0.02, 0.05, 0, 0.028, -0.2); B.pipe('#e0a81e', [0.1, 0.03, 0.05], [0.24, 0.035, 0.1], 0.008); const m = B.mesh(), g = new THREE.Group(); g.add(m); return { group: g, size: [0.62, 0.05, 0.46], height: 0.05, dispose() { for (const o of m.userData.own) o.dispose(); } }; });
function plane() {
  const g = new THREE.BufferGeometry(), v = [0, 0, -0.3, -0.17, 0.05, 0.2, -0.02, 0.03, 0.2, 0, 0, -0.3, 0.02, 0.03, 0.2, 0.17, 0.05, 0.2, 0, 0, -0.3, -0.02, 0.03, 0.2, 0, -0.07, 0.2, 0, 0, -0.3, 0, -0.07, 0.2, 0.02, 0.03, 0.2]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xf7f1e0, side: THREE.DoubleSide, roughness: 0.9, emissive: 0xf7f1e0, emissiveIntensity: 0.12 }), o = new THREE.Mesh(g, m); o.castShadow = true; o.userData.own = [g, m]; return o;
}
function note(text, who) { const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:50%;top:44%;transform:translate(-50%,-50%) rotate(-1.6deg);z-index:33;width:min(470px,80vw);padding:30px 34px 24px;background:linear-gradient(#fbf6e6,#f1e8cd);color:#23405f;box-shadow:0 16px 40px rgba(0,0,0,.5);direction:rtl;text-align:right;font:700 24px/1.55 "Segoe Print","Comic Sans MS",Rubik,Assistant,Arial,sans-serif;border-radius:3px;pointer-events:none'; e.textContent = text; const w = document.createElement('div'); w.style.cssText = 'margin-top:10px;text-align:left;color:#2f6fb0'; w.textContent = who; e.appendChild(w); document.body.appendChild(e); return () => e.remove(); }

// ---------- בסיס ----------
const morning = (E) => { const t = E.tod(); if (t < 6.5 || t > 15) { try { E.api('core').setTime(8.2); } catch { /* */ } } };
const world = (k) => { let W = N8.get(); if (W && !W.held) W = hold(k); if (W && !N8.ready()) sim(0); return N8.ready() ? W : null; };
// ערפל סמיך לכל המשימה: אותו מנגנון של הבית (ch8_kit.thickFog), ונמחק שנייה אחרי שאין שלב שמחזיק אותו
const fogOn = (k) => persist('m37-fog', k, () => { const s = { E: k.E, data: {}, on: (id, f) => { s.off = f; } }; let u = 0; return { at: { x: 0, z: 0 }, far: 0, tick(dt) { if (u < 1) { u = Math.min(1, u + dt / 6); try { thickFog(s, 0.0042 * u); } catch { /* */ } } }, destroy() { if (s.off) s.off(); } }; });
function ride(k, now) { // יוני במושב שליד יוסף
  const { E, N, V } = k, p = E.pos(); if (!p.vid || !V.get(p.vid)) return false; const y = N && N.get('yoni'); if (!y) { const q = { x: p.x + Math.cos(p.heading) * 2, z: p.z + Math.sin(p.heading) * 2, h: p.heading }; k.npc('yoni', q, { keep: true }); }
  if (N && N.board && k.yoniIn !== p.vid) { const id = N.board('yoni', { vid: p.vid, seat: 'front', instant: now, priority: 1 }); if (id) k.yoniIn = p.vid; } return k.yoniIn === p.vid;
}
const seated = (k) => { const r = k.N && k.N.riding && k.N.riding('yoni'); return !r || r.phase === 'in'; };

function edgeStage(k) {
  const { E, s, st } = k, T = tools(k), Q = STONES[0], hY = headingOf(Q.x - EDGE.x, Q.z - EDGE.z), Y = { x: Q.x + 3.4, z: Q.z + 1.2, h: 1.0 }, B = { x: Q.x + 1.6, z: Q.z + 2.6 }; let mode = 'go', t = 0, bd = null; void hY;
  function table() { if (bd) return; bd = makeProp('yoni_board', {}); const y = groundY(E, Y.x - 0.5, Y.z + 0.55); bd.group.position.set(Y.x - 0.42, y + 1.02, Y.z + 0.42); bd.group.rotation.set(0.5, -2.2, 0, 'YXZ'); k.add(bd.group); k.onDispose(() => bd.dispose()); }
  return {
    reopen: true, tick(dt) {
      t += dt; const W = world(k), p = E.pos(), d = dist(p, B); if (W) sim(dt);
      if (mode === 'go') { if (dist(p, EDGE) < 220 && !k.fog) { k.fog = true; morning(E); fogOn(k); } if (d < 90 && !k.get('yoni')) { k.npc('yoni', Y, { keep: true }); table(); } st.req = p.vid && d < 13 ? { foot: true } : null; st.autoExit = true; if (!W || p.vid || d > 4.2 || k.busy()) return 'hold'; clearCars(k, { x: Q.x + 2.5, z: Q.z + 1 }, 7, { x: 1577, z: -712.6, h: -1.6 }); if (!k.get('yoni')) { k.npc('yoni', Y, { keep: true }); table(); } mode = 'talk'; st.req = undefined; T.stand({ ...B, h: headingOf(Y.x - B.x, Y.z - B.z) });
        const o = (r, f, u, fov, lk) => { const a = loc({ x: Q.x, z: Q.z, h: headTo(Q, Q.to) }, r, f), y = W.stones.edge.y; return { x: a.x, y: y + u, z: a.z, lx: lk ? lk[0] : Q.x + 1.6, ly: lk ? lk[1] : y + 1.45, lz: lk ? lk[2] : Q.z + 1.3, fov }; }, h = W.stones.edge.head;
        k.dialogue(s.lines, { wide: o(7.5, 4.4, 2.5, 46), shots: { 'm37.09': o(2.6, 3.4, 2.5, 38, h), 'm37.10': o(-2.4, 3.0, 2.3, 34, h) }, onLine(id) { if (id === 'm37.09' && k.N) k.N.point('yoni', true); if (id === 'm37.10' && k.N) k.N.point('yoni', false); }, then: () => { mode = 'car'; st.phase = 'car'; st.req = { vehicle: true }; logAction(k.M, s, E, 'show', 'eagle_stone'); k.dirty(); } }); }
      if (mode === 'car') st.req = { vehicle: true };
      if (mode === 'car' && p.vid) { if (bd) bd.group.visible = false; if (ride(k, false)) { mode = 'wait'; t = 0; } }
      if (mode === 'wait') { if (!p.vid) { mode = 'car'; k.yoniIn = null; } else if (seated(k) || t > 9) return 'done'; }
      return 'hold';
    },
    target: () => (mode === 'go' ? { x: B.x, z: B.z, radius: E.pos().vid ? 12 : 3, label: 'יוני' } : null),
    objective: () => (mode === 'go' ? 'סע אל קצה הדרך, אל יוני' : mode === 'car' ? 'היכנסו לרכב' : mode === 'wait' ? 'יוני נכנס' : 'קצה המפה'),
    save: () => (mode === 'car' || mode === 'wait' ? { car: 1 } : null), load() { mode = 'car'; },
    enter() { if (st.stgData && st.stgData.car) { mode = 'car'; st.req = { vehicle: true }; } }, exit() { st.req = undefined; }, debug: () => ({ mode }),
  };
}

function stonesStage(k) {
  const { E, st, V } = k, T = tools(k), D = st.stgData || {}; let n = clamp(D.n | 0, 1, 4) || 1, clean = !!D.clean, wrong = D.wrong | 0, best = 1e9, idle = 0, help = 0, S = null, deer = null, dk = { m: D.deer || 0, u: 0, x: DEER.x, z: DEER.z }, moss = null, hf = null, seenDead = new Set(D.dead || []), hornT = 0, t = 0, lostT = 0, stuckT = 0;
  const next = () => STONES[n];
  function begin() {
    S = sheet(); k.onDispose(() => S.off()); morning(E); fogOn(k); for (let i = 0; i < n; i++) S.mark('stone', STONES[i].x, STONES[i].z); const p = E.pos(), s1 = Math.min(onLine('nesher', p.x, p.z).s, 1e9); if (n > 1 || s1 > 20) for (let q = 0; q < s1; q += 6) { const o = pointOn('nesher', q); S.at(o.x, o.z); } for (const id of seenDead) { const q = STONES.find((o) => o.id === id); if (q) S.mark('x', q.at[0], q.at[1]); }
    const y = groundY(E, DEER.x, DEER.z); deer = farmHerd('gazelle', [{ x: dk.m ? DEER.out[0] : DEER.x, z: dk.m ? DEER.out[1] : DEER.z, y, yaw: Math.PI - DEER.h, r: 0.01 }], { seed: 4, make: gazelle, ground: (x, z) => groundY(E, x, z) }); deer.mesh.name = 'm37-deer'; k.group().add(deer.mesh); k.onDispose(() => deer.dispose()); if (dk.m) { dk.x = DEER.out[0]; dk.z = DEER.out[1]; S.mark('deer', DEER.x, DEER.z); }
    if (!clean) { const W = N8.get(), q = STONES[2], w = W.stones[q.id], B = batch(), G = ['#5f8a3a', '#4d7530', '#77a04a']; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.12 + ((i * 37) % 10) * 0.045, u = 1.35 + ((i * 53) % 100) / 100 * 1.05; B.sph(G[i % 3], 0.5, 0.34, 0.5, Math.cos(a) * r, u, Math.sin(a) * r + 0.05, a); } const m = B.mesh({ r: 0.95 }); m.position.set(q.x, w.y, q.z); m.rotation.y = -w.h; k.add(m); k.onDispose(() => { for (const o of m.userData.own) o.dispose(); }); moss = m; hf = k.holdF({ at: { x: q.x + 0.9, z: q.z + 1.1 }, r: 3.1, sec: 2.6, label: 'נקה את הטחב', pose: 'work', onProgress: (u) => { moss.scale.setScalar(1 - 0.55 * u); moss.position.y = w.y - u * 0.9; moss.rotation.y = -w.h + u * 2; }, onDone() { clean = true; moss.visible = false; k.sound('place'); logAction(k.M, k.s, E, 'open', 'moss'); found(); } }); }
    T.say('start');
  }
  function found() { const q = STONES[n]; S.mark('stone', q.x, q.z); k.sound('ding'); if (k.N) { k.N.point('yoni', true); k.after(1.6, () => k.N.point('yoni', false)); } T.say('s' + n); if (n < 4) n++; else n = 5; best = 1e9; idle = 0; help = 0; st.phase = 's' + n; k.dirty(); }
  function deerTick(dt, p) {
    const d = dist(p, dk); deer.list[0].t = 9; deer.list[0].st = 0; deer.list[0].look = 0; const a = deer.list[0];
    if (!dk.m) { const want = headingOf(p.x - dk.x, p.z - dk.z); if (d < 34 && n >= 4) { if (T.say('deer')) S.mark('deer', DEER.x, DEER.z); } a.yaw = Math.PI - lerp(DEER.h, DEER.h + clamp(Math.atan2(Math.sin(want - DEER.h), Math.cos(want - DEER.h)), -0.5, 0.5), clamp((36 - d) / 14, 0, 1)); dk.near = d < 13 ? (dk.near || 0) + dt : 0; if (d < 8 && p.kmh > 14) go(2.6, 1.0); else if (d < 14 && p.kmh > 24) go(2.6, 1.0); else if (dk.near > 1.1) go(0.9, 0); }
    else if (dk.u < 1) { dk.u = Math.min(1, dk.u + dt / dk.dur); const u = dk.u, x = lerp(DEER.x, DEER.out[0], u), z = lerp(DEER.z, DEER.out[1], u); dk.x = x; dk.z = z; a.yaw = Math.PI - headingOf(DEER.out[0] - DEER.x, DEER.out[1] - DEER.z); a.y = groundY(E, x, z) + (dk.hop ? Math.abs(Math.sin(u * Math.PI * 3)) * 0.75 : 0); a.amp = 0.2; }
    a.x = dk.x; a.z = dk.z; deer.frame((k.t % 1000), dt, null, false);
  }
  function go(sp, hop) { dk.m = 1; dk.u = 0; dk.hop = hop; dk.dur = Math.hypot(DEER.out[0] - DEER.x, DEER.out[1] - DEER.z) / (sp * (hop ? 2.4 : 1.2)); st.phase = 's' + n + 'd'; T.say(hop ? 'deer_fast' : 'deer_slow'); }
  return {
    reopen: true, tick(dt) {
      const W = world(k); if (!W) return 'hold'; sim(dt); if (!S) begin(); t += dt; const p = E.pos(); if (p.vid) { if (k.yoniIn !== p.vid) { k.yoniIn = null; ride(k, t < 1.5 || !!D.n); } } S.at(p.x, p.z); deerTick(dt, p);
      const q = next(), M = onLine('nesher', p.x, p.z); let off = M.d; st.req = p.vid || (q && q.moss && !clean && dist(p, q) < 26) ? null : { vehicle: true };
      if (q && n <= 4) {
        const d = dist(p, q); if (q.moss && !clean) { if (d < 24) T.say('moss'); } else if (d < 15) { found(); return 'hold'; } if (M.d < 9 && M.s > STONE_S[n] + 34) { if (q.moss) { clean = true; if (moss) moss.visible = false; } found(); return 'hold'; }
        const left = d; if (left < best - 6) { best = left; idle = 0; if (help > 0) help = 0; } else idle += dt; if (idle > 22 && help <= 0) { help = 16; idle = 0; best = 1e9; T.say('hint', null, 45); if (k.N) k.N.point('yoni', true); k.after(2, () => k.N && k.N.point('yoni', false)); k.dirty(); } if (help > 0 && (help -= dt) <= 0) k.dirty();
      } else if (dist(p, GATE) < 34) { S.mark('gate', GATE.x, GATE.z); return 'done'; }
      for (const o of STONES) if (o.dead) { const l = onLine(o.dead, p.x, p.z); off = Math.min(off, l.d); if (!seenDead.has(o.id) && Math.hypot(p.x - o.at[0], p.z - o.at[1]) < 17 && M.d > 14) { seenDead.add(o.id); wrong++; S.mark('x', o.at[0], o.at[1]); k.sound('clank'); T.say(o.id === 's1' ? 'dead_bridge' : 'dead' + Math.min(3, wrong)); st.phase = 's' + n + 'x' + wrong; idle = 0; best = 1e9; } }
      const lost = off > 34; if (lost !== k.lost && (lostT += dt) > 1.2) { k.lost = lost; lostT = 0; k.dirty(); } else if (lost === k.lost) lostT = 0;
      if (E.input && E.input.pressed && E.input.pressed('horn') && !dk.m && dist(p, dk) < 45) T.say('horn'); void hornT; void stuckT; void V;
      return 'hold';
    },
    interact: () => !!hf && n === 2 && !clean && hf.press(),
    target() { if (!S) return null; const p = E.pos(), q = next(); if (k.lost) { const o = onLine('nesher', p.x, p.z); return { x: o.x, z: o.z, radius: 8, label: 'הדרך' }; } if (n > 4) return { x: GATE.x, z: GATE.z, radius: 30, label: 'השער' }; if (q && q.moss && !clean && dist(p, q) < 30) return { x: q.x, z: q.z, radius: 3, label: 'אבן' }; return help > 0 && q ? { x: q.x, z: q.z, radius: 12, label: 'הנשר' } : null; },
    objective() {
      const p = E.pos(), q = next(); if (k.lost) return 'חזור לדרך העפר'; if (n > 4) return 'סע אל השער'; if (q && q.moss && !clean && dist(p, q) < 16) return p.vid ? 'E — צא מהרכב, ונקה את האבן' : (hf && hf.objective()) || 'לך אל האבן'; 
      return dk.m === 0 && n === 4 && dist(p, dk) < 40 ? 'סע לאט אל הצבי. הוא יזוז' : 'חפש אבן עם נשר. המקור שלו מצביע על הדרך';
    },
    save: () => (S ? { n, clean, wrong, deer: dk.m, dead: [...seenDead] } : null),
    exit() { st.req = undefined; }, debug: () => ({ mode: 'road', n, clean, deer: dk.m, wrong, help: help > 0, lost: !!k.lost, next: next() ? { x: next().x, z: next().z } : null, s: onLine('nesher', E.pos().x, E.pos().z).s | 0 }),
  };
}

function gateStage(k) {
  const { E, s, st } = k, T = tools(k), D = st.stgData || {}, G = GATE, A = loc(G, 1.15, 3.0), YA = loc(G, -0.7, 3.5), HX = 1.08; let mode = D.m || 'go', t = 0, S = null, pl = null, W = null, rm = null, fu = 0; const land = loc(G, 0.2, 4.1);
  const cam = (r, f, u, lr, lf, lu, fov) => { const a = loc(G, r, f), b = loc(G, lr, lf), y = groundY(E, G.x, G.z); return { x: a.x, y: y + u, z: a.z, lx: b.x, ly: y + lu, lz: b.z, fov }; };
  function yoniOut() { const g = k.get('yoni'); if (!g || (k.N.riding && k.N.riding('yoni')) || dist(g, YA) > 3) k.npc('yoni', { ...YA, h: G.h + Math.PI }, { keep: true }); }
  function throwIt() { mode = 'fly'; st.phase = 'fly'; t = 0; fu = 0; pl = pl || k.add(plane()); T.hold(cam(3.4, 7.8, 1.9, 0.4, 0.5, 2.6, 52)); k.dirty(); }
  function read() {
    mode = 'read'; pl.visible = false; k.sound('paper'); rm = note('בערב, ליד הטחנה, איפה שהגדר שבורה. תביאו מישהו שמבין במים. אל תספרו לסבא.', 'אליקים, בן תשע'); k.onDispose(() => rm && rm()); if (S) S.show(true); if (S) S.mark('gate', G.x, G.z);
    k.dialogue(T.lines('read'), { wide: cam(3.2, 6.6, 1.8, 0.1, 3.2, 1.35, 42), onLine(id) { if (id !== 'm37.45' && rm) { rm(); rm = null; } if (id === 'm37.47') { S.big(true); k.sound('ding'); E.setFlag('north_road', true); } if (id === 'm37.50') S.big(false); }, then: () => { E.setFlag('north_road', true); E.notify('הדרך לכפר הנשר נוספה למפה', { kind: 'ok' }); mode = 'end'; t = 0; } });
  }
  return {
    reopen: true, tick(dt) {
      t += dt; W = world(k); if (!W) return 'hold'; sim(dt); if (!S) { S = sheet(); k.onDispose(() => S.off()); for (const q of STONES) S.mark('stone', q.x, q.z); for (let q = 0; q < 725; q += 6) { const o = pointOn('nesher', q); if (dist(o, G) > 10) S.at(o.x, o.z); } S.mark('deer', DEER.x, DEER.z); fogOn(k); }
      const p = E.pos();
      if (mode === 'go') { if (p.vid) ride(k, true); st.req = p.vid && dist(p, G) < 22 && p.kmh < 30 ? { foot: true } : null; if (p.vid || dist(p, A) > 5.5 || k.busy()) return 'hold'; st.req = undefined; clearCars(k, loc(G, 0.5, 5), 8.5, { ...loc(G, 1.4, 17), h: G.h + Math.PI }); yoniOut(); T.stand({ ...A, h: G.h + Math.PI }); mode = 'talk'; const sh = loc(G, HX, -0.62); k.npc('shimon', { ...sh, h: G.h }, { force: true });
        W.hatchWant = 1; const F = cam(1.42, 2.15, 1.6, HX, 0, 1.56, 25); S.show(false); k.sound('door'); k.after(0.5, () => k.dialogue(s.lines, { wide: cam(4.2, 7.2, 2.2, 0.2, 0, 1.7, 46), shots: { 'm37.36': F, 'm37.38': F, 'm37.40': F, 'm37.42': F, 'm37.44': F }, onLine(id) { if (id === 'm37.44') k.after(4.5, () => { W.hatchWant = 0; }); }, then: () => { W.hatchWant = 0; k.sound('door'); k.after(0.5, () => k.gone('shimon')); k.lock(true); k.after(1.6, throwIt); } })); }
      else if (mode === 'fly') { if (!pl) throwIt(); fu = Math.min(1, fu + dt / 2.8); const u = fu, a = loc(G, -1.4, -5), e = smooth(u), y0 = groundY(E, G.x, G.z), x = lerp(a.x, land.x, e), z = lerp(a.z, land.z, e), y = y0 + lerp(1.6, 0.08, e) + Math.sin(Math.min(1, e * 1.05) * Math.PI) * 3.6; const dx = x - pl.position.x, dy = y - pl.position.y, dz = z - pl.position.z; pl.position.set(x, y, z); if (Math.hypot(dx, dz) > 1e-4) pl.rotation.set(clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.8, 0.8), Math.atan2(-dx, -dz), Math.sin(u * 9) * 0.3 * (1 - u), 'YXZ'); if (u >= 1) { mode = 'pick'; st.phase = 'pick'; k.lock(false); k.P.cameraCut(null); k.dirty(); } }
      else if (mode === 'pick') { yoniOut(); if (!pl) { pl = k.add(plane()); } pl.position.set(land.x, groundY(E, land.x, land.z) + 0.08, land.z); }
      else if (mode === 'end' && t > 0.8 && !k.busy()) return 'done';
      return 'hold';
    },
    interact() { if (mode !== 'pick' || E.pos().vid || dist(E.pos(), land) > 2.4) return false; k.pose('give', { prop: null }); k.after(0.5, () => k.pose(null, { prop: null })); logAction(k.M, s, E, 'take', 'paper_plane'); read(); return true; },
    target: () => (mode === 'go' ? { x: A.x, z: A.z, radius: E.pos().vid ? 14 : 3.5, label: 'השער' } : mode === 'pick' && dist(E.pos(), land) > 1.8 ? { x: land.x, z: land.z, radius: 1.6, label: 'מטוס נייר' } : null),
    objective: () => (mode === 'go' ? 'לך אל השער' : mode === 'pick' ? (dist(E.pos(), land) < 2.4 ? 'F — הרם את מטוס הנייר' : 'לך אל מטוס הנייר') : 'סגור. כבר מאה שנה'),
    save: () => (mode === 'fly' || mode === 'pick' ? { m: 'pick' } : null), exit() { st.req = undefined; if (W) W.hatchWant = 0; }, debug: () => ({ mode, land }),
  };
}
export const STAGES = { m37_edge: seen(edgeStage), m37_stones: seen(stonesStage), m37_gate: seen(gateStage) };
