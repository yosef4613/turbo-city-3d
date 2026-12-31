// m42 "שולחן אחד", החצי הראשון (פרק 8, מכונה 136): מפלסת בשלג אמיתי, ושיירה של שמונה פנסים.
//   m42_truck — "הכפית": הכף של הטרקטור על הגרר · m42_plow — השלג על הדרך זז הצידה ונשאר ערום; שלוש ערמות גבוהות
//   m42_lamps — שמונה רכבים אחרי הפנס האחורי שלנו, עד העיקול שממנו רואים את העיר
// בלי כישלון: ערמה עוצרת, ונכנסים בה שוב; מי שנוסע מהר מדי מאבד את הפנסים, מחכה להם, או מהבהב.
import * as THREE from 'three';
import { clamp, dist, headingOf } from './ch56_kit.js';
import { groundY } from '../jobs/fx.js';
import { batch } from './ch6_deed.js';
import { persist } from './ch56_lighthouse.js';
import { logAction } from './real.js';
import { tools, glow, lerp, NIGHT, seen } from './st7_kit.js';
import { BRIDGE } from '../../../shared/north8.js';
import { nroad } from '../../../shared/north.js';
import { N8, hold, sim, bridge, noCard, clearCars } from './st8_world.js';
import { snow } from './st8_drop.js';
import { RL, S_BR, at } from './st8_convoy.js';

const world = (k) => { let W = N8.get(); if (W && !W.held) W = hold(k); if (W && !N8.ready()) sim(0); return N8.ready() ? W : null; };
const ROLE = 'north_plow', S0 = 14, BLADE = 6.0, MOUNDS = [{ s: 74, r: 0.2 }, { s: 150, r: -0.4, car: true }, { s: S_BR[1] + 19, r: 0.1 }];
// לילה מיד, בלי לחכות שהשעון יתגלגל
export const night8 = (E) => { const h = E.tod(); if (h < 20.6 && h > 3.4) { try { E.api('core').setTime(21.6); } catch { NIGHT(E); } } };
export function winter(k, id = 'm42') { night8(k.E); if (!k.snowOn) { k.snowOn = true; snow(k, 1, 1); k.onDispose(() => { const a = k.E.api('missions').active(); if (!a || a.id !== id) { snow(k, null); if (k.E.api('render').holdSnow) try { k.E.api('render').setWeather('clear'); } catch { /* */ } } }); } }
const side = (q, r) => ({ x: q.x + Math.cos(q.heading) * r, z: q.z + Math.sin(q.heading) * r });

// ---------- השלג על הדרך: רצועה של שורות (מטר לאורך), בכל שורה תשע נקודות גובה ----------
const COL = [-5.2, -4.0, -2.9, -1.5, 0, 1.5, 2.9, 4.0, 5.2], NC = COL.length;
function snowRoad(k) {
  const { E } = k, parts = [[S0 - 6, S_BR[0] - 2.5], [S_BR[1] + 2.5, RL + 3]].map(([a, b]) => ({ a, n: Math.max(2, Math.round(b - a)) })), G = new THREE.Group(); G.name = 'm42-snow';
  const M = new THREE.MeshStandardMaterial({ color: 0xe9eff7, roughness: 0.92, flatShading: true, emissive: 0x1a2230 }), own = [M], S = { parts, clear: 0, total: 0 };
  for (const p of parts) {
    const N = p.n + 1, P = new Float32Array(N * NC * 3), I = []; p.h = new Float32Array(N * NC); p.base = new Float32Array(N * NC); p.done = new Uint8Array(N); S.total += N;
    for (let i = 0; i < N; i++) { const q = at(p.a + i); for (let j = 0; j < NC; j++) { const w = side(q, COL[j]), n = i * NC + j, e = Math.abs(COL[j]) > 5 ? 0.1 : 0.42 + 0.13 * Math.sin(i * 0.9 + j * 1.7) * Math.sin(i * 0.31 + j); p.base[n] = groundY(E, w.x, w.z); p.h[n] = e; P[n * 3] = w.x; P[n * 3 + 1] = p.base[n] + e; P[n * 3 + 2] = w.z; if (i < N - 1 && j < NC - 1) I.push(n, n + 1, n + NC, n + 1, n + NC + 1, n + NC); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, M); m.receiveShadow = true; m.frustumCulled = false; G.add(m); own.push(g); p.pos = P; p.g = g;
  }
  // שורה i: הכף עוברת במרכז l (ימינה מהציר). מה שבדרכה — כמעט נעלם, ומה שבצד — נערם
  S.row = (p, i, l, quiet) => { if (i < 0 || i > p.n) return false; const first = !p.done[i]; if (first) { p.done[i] = 1; S.clear++; } for (let j = 0; j < NC; j++) { const n = i * NC + j, d = COL[j] - l; if (Math.abs(d) < 2.35) p.h[n] = -0.16; else if (first) p.h[n] = Math.max(p.h[n], (d > 0 ? 0.98 : 0.66) + 0.16 * Math.sin(i * 1.3 + j) - Math.max(0, Math.abs(d) - 3.4) * 0.22); p.pos[n * 3 + 1] = p.base[n] + p.h[n]; } if (!quiet) { p.lo = Math.min(p.lo ?? 1e9, i); p.hi = Math.max(p.hi ?? -1, i); } return first; };
  S.flush = () => { for (const p of parts) if (p.hi >= 0 && p.lo <= p.hi) { const A = p.g.attributes.position; A.clearUpdateRanges(); A.addUpdateRange(p.lo * NC * 3, (p.hi - p.lo + 1) * NC * 3); A.needsUpdate = true; p.lo = 1e9; p.hi = -1; } };
  S.upTo = (s) => { for (const p of parts) { for (let i = 0; i <= p.n; i++) if (p.a + i <= s) S.row(p, i, 0, true); p.lo = 0; p.hi = p.n; } S.flush(); };
  S.at = (s) => { for (const p of parts) if (s >= p.a - 0.5 && s <= p.a + p.n + 0.5) return { p, i: Math.round(s - p.a) }; return null; };
  E.api('render').add(G); return { S, at: { x: 1440, z: -780 }, far: 1, destroy() { G.removeFromParent(); for (const o of own) o.dispose(); } };
}
function mounds(k, S, from) { // שלוש ערמות: מה שהרוח ערמה. n — כמה דחיפות נשארו
  const { E } = k, L = MOUNDS.map((m, i) => {
    const q = at(m.s), g = new THREE.Group(), geo = new THREE.IcosahedronGeometry(1, 3), P = geo.attributes.position; for (let j = 0; j < P.count; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j), n = 1 + 0.09 * Math.sin(x * 5 + i) * Math.sin(z * 6) + 0.06 * Math.sin(y * 9 + x * 3); P.setXYZ(j, x * n, Math.max(-0.2, y * n), z * n); } geo.computeVertexNormals();
    const M = new THREE.MeshStandardMaterial({ color: 0xe6edf6, roughness: 0.92, flatShading: true, emissive: 0x1a2230 }), a = new THREE.Mesh(geo, M), b = new THREE.Mesh(geo, M); a.scale.set(4.6, 2.0, 2.7); b.scale.set(2.6, 1.5, 2.0); b.position.set(-2.2, 0, 1.2); g.add(a, b); const c = side(q, m.r); g.position.set(c.x, groundY(E, c.x, c.z), c.z); g.rotation.y = -q.heading; k.add(g); k.onDispose(() => { geo.dispose(); M.dispose(); }); return { ...m, q, g, n: 2, k: 1, want: 1 };
  });
  void S; for (const m of L) if (m.s < from) { m.n = 0; m.k = m.want = 0; m.g.visible = false; } return L;
}
function redCar(k) { // מתוך הערמה השנייה מציץ גג אדום
  const q = at(MOUNDS[1].s), p = side(q, 4.3); let v = null; for (const t of ['shuki_coupe', 'sport', 'sedan']) { try { v = k.V.spawn(t, { x: p.x, z: p.z, heading: q.heading + 0.22 }, { driver: 'none', color: '#e6402e' }); } catch { v = null; } if (v) break; } if (v) { k.V.setControls(v, { brake: 1, handbrake: 1 }); k.onDispose(() => { if (k.vehicle(v)) k.V.despawn(v); }); }
  const M = new THREE.MeshStandardMaterial({ color: 0xe9eff7, roughness: 0.92, flatShading: true, emissive: 0x1a2230 }), geo = new THREE.IcosahedronGeometry(1, 2), a = new THREE.Mesh(geo, M), y = groundY(k.E, p.x, p.z); a.scale.set(1.9, 0.92, 3.1); a.position.set(p.x, y, p.z); a.rotation.y = -q.heading - 0.22; k.add(a); k.onDispose(() => { geo.dispose(); M.dispose(); }); return { v, p };
}
// פתיתים שעפים מהכף
function spray(k) { const N = 70, geo = new THREE.IcosahedronGeometry(0.16, 0), M = new THREE.MeshStandardMaterial({ color: 0xf2f6fb, roughness: 1, emissive: 0x2a3444 }), I = new THREE.InstancedMesh(geo, M, N), L = [...Array(N)].map(() => ({ t: 9 })), o = new THREE.Object3D(); let c = 0; I.frustumCulled = false; I.castShadow = false; k.add(I); k.onDispose(() => { geo.dispose(); M.dispose(); I.dispose(); }); k.onFrame((dt) => { L.forEach((q, i) => { q.t += dt; if (q.t < 1) { q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; o.position.set(q.x, q.y, q.z); o.scale.setScalar(q.s * (1 - q.t * 0.6)); } else o.scale.setScalar(0); o.rotation.set(q.t * 5, i, 0); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.instanceMatrix.needsUpdate = true; }); return (x, y, z, h, n, f = 1) => { for (let i = 0; i < n; i++) { const q = L[c++ % N], s = Math.random() < 0.75 ? 1 : -1, a = h + s * (0.7 + Math.random() * 0.6), v = (2 + Math.random() * 3.4) * f; Object.assign(q, { t: 0, x: x + Math.cos(h) * (Math.random() * 2.6 - 1.3), y: y + 0.25, z: z + Math.sin(h) * (Math.random() * 2.6 - 1.3), vx: Math.sin(a) * v, vz: -Math.cos(a) * v, vy: 1.6 + Math.random() * 2.2 * f, s: 0.6 + Math.random() * 1.5 }); } }; }

// ---------- הגרר עם הכף ----------
const NAME = '"הכפית"'; // לפי הרכב עצמו ולא לפי הסוג: מי שעלה על המשאית מ-m41 נסע עד הסוף והמשימה לא זזה
function truck(k, pose) { const { M, E, V } = k; let vid = M.vehicles[ROLE]; if (vid && V.get(vid)) return vid; vid = E.spawnNpc(M, ROLE, { x: pose.x, z: pose.z, heading: pose.heading }, { driver: 'none' }); if (vid) M.vehicles[ROLE] = vid; return vid; }
function blade(k, vid) { // הכף של הטרקטור, מחוברת לפגוש. down 0..1
  const B = batch(), L = (k.V.spec((k.V.get(vid) || {}).type) || { len: 9.5 }).len / 2, own = [], g = new THREE.Group(), Q = { down: 0, k: 0 }; for (let i = 0; i < 6; i++) { const a = -0.75 + i * 0.3; B.box(i === 0 ? '#2b2f34' : i % 2 ? '#e8b21e' : '#dba512', 3.5, 0.22, 0.06, 0, 0.12 + i * 0.19, -Math.cos(a) * 0.42 + 0.42, 0, a * 0.8); } for (const s of [-1, 1]) { B.box('#c8402e', 0.07, 0.95, 0.3, s * 1.76, 0.5, 0.12); B.box('#3a3f45', 0.12, 0.14, 1.1, s * 0.8, 0.45, 0.75); B.cyl('#e8b21e', 0.05, 0.9, 0.05, s * 1.7, 1.5, 0.05); B.box('#ffb347', 0.12, 0.12, 0.12, s * 1.7, 1.98, 0.05); } B.box('#3a3f45', 2.0, 0.2, 0.2, 0, 0.6, 1.2);
  const m = B.mesh({ r: 0.55, m: 0.25 }); own.push(...m.userData.own); g.add(m); g.position.set(0, 0.5, -L - 0.85); k.onDispose(() => { for (const o of own) o.dispose(); g.removeFromParent(); });
  k.onFrame((dt) => { const o = k.V.object3d(vid); if (!o) return; if (g.parent !== o) o.add(g); Q.k = lerp(Q.k, Q.down, Math.min(1, dt * 5)); g.position.y = lerp(0.62, 0.03, Q.k); g.rotation.x = lerp(-0.22, 0, Q.k); }); return Q;
}

function truckStage(k) {
  const { E, s, st, V } = k, T = tools(k), P0 = at(S0), HERE = { ...side(P0, -4.4), h: 0 }; let mode = 'go', vid = null, W = null, t = 0;
  return {
    reopen: true, tick(dt) {
      W = world(k); t += dt; const p = E.pos(), d = dist(p, P0); winter(k); if (W) sim(dt);
      if (d < 150 && !k.up) { k.up = true; vid = truck(k, P0); if (vid) blade(k, vid); persist('m42-snow', k, snowRoad); k.npc('shabtai', { ...side(at(S0 - 3), -3.0), h: P0.heading - 1.4 }, { keep: true }); k.npc('yoni', { ...side(at(S0 - 1), -3.4), h: P0.heading - 1.9 }, { keep: true }); }
      if (mode === 'go') { st.req = p.vid && p.vid !== vid && d < 26 && p.kmh < 30 ? { foot: true } : null; if (!k.up || p.vid || dist(p, HERE) > 7 || k.busy()) return 'hold'; mode = 'talk'; st.req = undefined; clearCars(k, P0, 11, { ...side(at(S0 - 16), 3.4), h: P0.heading }, vid); /* E ליד המפלסת נכנס למפלסת, ולא לרכב שחנה לידה */ T.stand({ x: HERE.x - 0.6, z: HERE.z, h: headingOf(P0.x - HERE.x, P0.z - HERE.z) }); const y = groundY(E, HERE.x, HERE.z), a = side(at(S0 + 7.5), -6.1), b = side(at(S0 + 1), -1.5); k.dialogue(s.lines, { wide: { x: a.x, y: y + 2.2, z: a.z, lx: b.x, ly: y + 1.3, lz: b.z, fov: 50 }, then: () => { mode = 'in'; k.dirty(); } }); }
      if (mode === 'in') { st.req = { vid, name: NAME }; if (p.vid === vid) return 'done'; }
      return 'hold';
    },
    target: () => (mode === 'go' ? { x: HERE.x, z: HERE.z, radius: E.pos().vid ? 16 : 5, label: '"הכפית"' } : null), objective: () => (mode === 'go' ? 'סע אל שבתאי ויוני, בתחילת הדרך' : 'עלה על המפלסת (E)'), save: () => null, exit() { st.req = undefined; }, debug: () => ({ mode, vid, here: HERE }),
  };
}

function plowStage(k) {
  const { E, st, V } = k, T = tools(k), D = st.stgData; let W = null, vid = null, S = null, B = null, L = null, fly = null, mode = 'go', down = D ? !!D.down : false, best = D ? D.s : S0, last = null, block = 0, t = 0, dry = 0, red = null, hitT = 0;
  function begin() { bridge(true); S = persist('m42-snow', k, snowRoad).S; if (D) S.upTo(D.s); vid = truck(k, at(D ? D.s : S0)); B = blade(k, vid); B.down = down ? 1 : 0; L = mounds(k, S, D ? D.s + 2 : 0); red = redCar(k); fly = spray(k); mode = 'plow'; T.say('start'); st.phase = 'plow'; k.dirty(); }
  const front = (p) => ({ x: p.x + Math.sin(p.heading) * BLADE, z: p.z - Math.cos(p.heading) * BLADE });
  // איפה נקודה לאורך הדרך: s, וכמה ימינה מהציר
  function rail(x, z, near) { let bs = near, bd = 1e9; for (let s = Math.max(0, near - 16); s <= Math.min(RL, near + 16); s += 0.5) { const q = at(s), d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; bs = s; } } const q = at(bs); return { s: bs, l: (x - q.x) * Math.cos(q.heading) + (z - q.z) * Math.sin(q.heading), d: bd, h: q.heading }; }
  return {
    reopen: true, tick(dt) {
      W = world(k); winter(k); if (!W) return 'hold'; W.wantOpen = 1; if (mode === 'go') begin(); sim(dt); t += dt; hitT -= dt; noCard(k, dt); const p = E.pos(), v = V.get(vid); if (!v) { vid = truck(k, at(best)); return 'hold'; } st.req = p.vid === vid ? null : { vid, name: NAME };
      const f = front(v), sp = v.speed || 0, q = rail(f.x, f.z, last ? last.s : best), kmh = Math.abs(sp) * 3.6; B.down = down ? 1 : 0;
      const sits = p.vid === vid && (!k.P.seated || k.P.seated()); if (sits !== k.sits) { k.sits = sits; k.dirty(); }
      if (sits) {
        const on = down && q.d < 5.5;
        if (on && last && sp > 0.4) { const a = Math.min(last.s, q.s), b = Math.max(last.s, q.s); let n = 0; for (let s = Math.floor(a); s <= Math.ceil(b); s++) { const r = S.at(s); if (r && S.row(r.p, r.i, clamp(q.l, -2, 2))) n++; } if (n) { fly(f.x, groundY(E, f.x, f.z), f.z, v.heading, Math.min(9, 3 + (kmh / 8) | 0)); if ((k._sn = (k._sn || 0) - dt * 10) <= 0) { k._sn = 1.2; k.sound('step'); } } S.flush(); }
        const r = S.at(q.s), fresh = r && !r.p.done[Math.min(r.p.n, r.i + 2)]; dry = !down && fresh && q.d < 6 && kmh > 5 ? dry + dt : Math.max(0, dry - dt); if (dry > 1.2) { dry = -6; T.say('up', null, 20); }
        best = Math.max(best, down ? Math.min(q.s, best + 14) : best);
        // ערמה: עוצרת. בתנופה — חצי ממנה עף; בלי תנופה — נסוגים ונכנסים שוב
        for (const m of L) { m.k = lerp(m.k, m.want, Math.min(1, dt * 7)); m.g.scale.set(0.55 + 0.45 * m.k, Math.max(0.02, m.k), 0.6 + 0.4 * m.k); m.g.visible = m.k > 0.04; if (!m.n) continue; const g = m.s - q.s, reach = 1.9 * m.want + 0.3; if (g < reach && g > -4 && Math.abs(q.l - m.r) < 5.6) { if (sp > 0.5 || g < reach - 0.6) { const back = Math.max(0, reach - g) + 0.35; if (down && kmh > 13 && hitT <= 0) { m.n--; m.want = m.n ? 0.55 : 0; hitT = 0.7; k.sound('crash'); fly(f.x, groundY(E, f.x, f.z) + 0.4, f.z, v.heading, 46, 1.7); if (!m.n) { block = 0; k.sound('ding'); logAction(k.M, k.s, E, 'plow', 'mound'); if (m.car) T.say('red'); k.dirty(); } else T.say('again', null, 30); } if (m.n) { V.teleport(vid, { x: v.x - Math.sin(v.heading) * back, z: v.z + Math.cos(v.heading) * back, heading: v.heading }); block = m.n ? 5 : 0; k.dirty(); } } } }
        block = Math.max(0, block - dt); if (q.d > 7.5 && kmh > 4) { if ((k.offT = (k.offT || 0) + dt) > 1.6) { k.offT = 0; T.say('off', null, 25); const z = at(Math.max(S0, q.s - BLADE)); T.blink(() => V.teleport(vid, z)); } } else k.offT = 0; last = q;
        const br = q.s > S_BR[0] - 6 && q.s < S_BR[1] + 2; W.load = br ? [{ x: v.x, z: v.z, m: 0.2 }] : []; W.loadBy = true; if (br) T.say('bridge');
        const pct = Math.round(clamp((best - S0) / (RL - S0 - 6)) * 100); T.hint(!down ? ['F'] : block > 0 ? ['S', 'W'] : ['W'], !down ? 'הורד את הכף' : block > 0 ? 'ערמה! אחורה קצת, ואז בתנופה' : br ? 'על הגשר אין שלג. ישר' : 'סע ישר. הכף עובדת', `הדרך פתוחה: ${pct}%`);
        if (best > 60) T.say('half'); if (q.s > S_BR[1] + 8) T.say('near'); if (q.s > RL - 9 && !L.some((m) => m.n)) return 'done';
      } else T.hint([], null);
      return 'hold';
    },
    interact() { if (E.pos().vid !== vid || !k.sits) return false; down = !down; k.sound('clank'); if (down) T.say('down'); k.dirty(); return true; },
    target: () => { if (E.pos().vid !== vid) return null; const n = L && L.find((m) => m.n); return n ? { x: n.q.x, z: n.q.z, radius: 4, label: 'ערמת שלג' } : { x: at(RL).x, z: at(RL).z, radius: 8, label: 'הכפר' }; },
    objective: () => (!k.sits ? 'היכנס ל"הכפית"' : !down ? 'F — הורד את הכף' : 'פלס את הדרך אל הכפר'), save: () => (mode === 'go' ? D || null : { s: Math.max(S0, Math.min(best, L ? Math.min(...L.filter((m) => m.n).map((m) => m.s - 12), 1e9) : 1e9)), down }), exit() { T.hint([], null); st.req = undefined; if (W) { W.loadBy = false; W.load = []; } },
    debug: () => ({ mode, down, s: +(last ? last.s : 0).toFixed(1), best: +best.toFixed(1), block: +block.toFixed(1), mounds: L && L.map((m) => m.n), vid, clear: S && S.clear, total: S && S.total }),
  };
}

// ---------- שמונה פנסים ----------
// הדרך חזרה: s=0 ברחבה. לפני זה (s שלילי) — התור מחכה על הדרך שבאה מהשער
const TAIL = (() => { const e = at(RL), P = [[e.x, e.z], ...nroad('n8k').pts.slice(0, 5).reverse(), ...nroad('n8d').pts.slice().reverse()], o = [P[0]]; for (const p of P) { const l = o[o.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.8) o.push(p); } return o; })();
function tail(d) { let i = 1; for (; i < TAIL.length - 1; i++) { const l = Math.hypot(TAIL[i][0] - TAIL[i - 1][0], TAIL[i][1] - TAIL[i - 1][1]); if (d <= l) break; d -= l; } const a = TAIL[i - 1], b = TAIL[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = Math.min(1, d / l); return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), heading: headingOf(a[0] - b[0], a[1] - b[1]) }; }
const REV = (s) => { if (s < 0) return tail(-s); const q = at(RL - s); return { x: q.x, z: q.z, heading: q.heading + Math.PI }; }, REND = RL - 30, CARS = ['oldpickup', 'sedan', 'van', 'hatch', 'oldpickup', 'jeep', 'sedan', 'van'], PAINT = ['#7a8a5a', '#8a5a3a', '#d8d2c0', '#4a6a8a', '#a03a2a', '#3f5f4a', '#c8b06a', '#5a5a6a'];
function lampsStage(k) {
  const { E, s, st, V } = k, T = tools(k), D = st.stgData; let W = null, vid = null, mode = 'go', cars = [], t = 0, lost = 0, flash = 0, best = D ? D.s : 16, mine = null, view = 0;
  const own = (p) => RL - where2(p); function where2(p) { let b = 0, bd = 1e9; for (let q = 0; q <= RL; q += 1.5) { const a = at(q), d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; b = q; } } return b; }
  function begin() {
    bridge(true); const S = persist('m42-snow', k, snowRoad).S; S.upTo(RL + 5); const p0 = REV(best); vid = truck(k, p0); blade(k, vid); mode = 'in';
    T.blink(() => { V.teleport(vid, p0); if (E.pos().vid !== vid) { if (E.pos().vid) k.P.exit(true); k.P.enter(vid, true); } for (let i = 0; i < 8; i++) { const sv = best - 12 - i * 9.5, q = i ? REV(sv) : REV(sv); let v = null; for (const ty of [CARS[i], 'sedan']) { try { v = V.spawn(ty, { ...q }, { driver: 'none', color: PAINT[i] }); } catch { v = null; } if (v) break; } if (!v) continue; const g = k.add(glow(0xffc870, 2.4, 0.9)), d = k.add(glow(0xffffff, 0.5, 1)); cars.push({ v, s: sv, sp: 0, g, d }); } if (k.N) { k.npc('shimon', { x: p0.x + 2, z: p0.z, h: 0 }, { keep: true }); k.N.board('shimon', { vid, seat: 'front', instant: true, priority: 1 }); } mine = k.add(glow(0xff5a3a, 1.8, 0.8)); st.phase = 'drive'; if (D) mode = 'drive'; else { // רואים את כולם: שמונה פנסים בשורה
      mode = 'show'; k.lock(true); k.cinema(true); const a = REV(best + 9), b = REV(best - 34), c = side(a, 13), y = groundY(E, a.x, a.z); T.hold({ x: c.x, y: y + 7.5, z: c.z, lx: b.x, ly: y + 0.6, lz: b.z, fov: 56 }); k.after(2.6, () => T.say('sit', () => { k.lock(false); k.cinema(false); k.cam(null); mode = 'drive'; k.dirty(); })); } k.dirty(); }, 300);
    k.onDispose(() => { for (const c of cars) if (k.vehicle(c.v)) { V.carry(c.v, null); V.despawn(c.v); } });
  }
  return {
    reopen: true, tick(dt) {
      W = world(k); winter(k); if (!W) return 'hold'; if (mode === 'go') begin(); sim(dt); if (mode === 'in') return 'hold'; t += dt; const p = E.pos(), v = V.get(vid); if (!v) return 'hold'; noCard(k, dt);
      if (mode === 'show' && (k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      if (mode === 'drive' || mode === 'show') {
        st.req = p.vid === vid ? null : { vid, name: NAME }; const me = own(v); best = Math.max(best, Math.min(me, best + 12)); flash = Math.max(0, flash - dt); let lead = me;
        cars.forEach((c, i) => { const want = lead - (i ? 9.5 : 12.5), max = flash > 0 ? 13 : 8.2, room = want - c.s, sp = clamp(room * 0.9, 0, max); c.sp = lerp(c.sp, sp, Math.min(1, dt * 2)); c.s += c.sp * dt; const q = REV(Math.min(c.s, RL)); V.carry(c.v, { x: q.x, z: q.z, heading: q.heading, speed: c.sp }, dt); const o = V.get(c.v), y = o ? o.y : 13; c.g.position.set(q.x, y + 1.95, q.z); c.d.position.copy(c.g.position); lead = c.s; });
        const gap = cars[0] ? me - cars[0].s : 0; lost = lerp(lost, gap > 40 ? 1 : 0, Math.min(1, dt * 1.6)); for (const c of cars) { const w = 0.86 + 0.14 * Math.sin(t * 9 + c.s); c.g.material.opacity = 0.9 * w * (1 - lost * 0.85); c.d.material.opacity = 1 - lost * 0.8; } mine.position.set(v.x - Math.sin(v.heading) * 5, v.y + 1.4, v.z + Math.cos(v.heading) * 5); mine.material.opacity = flash > 0 && Math.sin(t * 16) > 0 ? 1 : 0.35; mine.scale.setScalar(flash > 0 ? 4 : 1.8);
        W.loadBy = true; W.load = [v, ...cars.map((c) => V.get(c.v))].filter((o) => o && Math.abs(o.x - BRIDGE.x) < 5).map((o) => ({ x: o.x, z: o.z, m: 0.12 }));
        if (gap > 40) T.say('lost', null, 30); if (mode === 'show') { const q = E.speaking && E.speaking(); if (q && /^m42\.2[1-5]$/.test(q.id)) cab(v, q.char === 'yosef' ? -1 : 1); return 'hold'; } T.hint(gap > 40 ? ['F'] : ['W'], gap > 40 ? 'עצור, והבהב להם באורות' : 'לאט. שמונה פנסים אחריך', gap > 40 ? 'הם לא רואים אותך בשלג' : `${Math.max(0, Math.round((REND - me)))} מ׳ עד העיקול`); if (me > 60) T.say('hundred'); if (me > REND - 4 && gap < 60) { mode = 'view'; view = 0; k.lock(true); k.cinema(true); T.hint([], null); st.phase = 'view'; try { V.setControls(vid, { throttle: 0, brake: 1, handbrake: 1 }); } catch { /* */ } show(v); k.dirty(); }
      } else if (mode === 'view') { view += dt; if (!k.stop8) k.stop8 = { x: v.x, z: v.z, heading: v.heading, speed: 0 }; V.carry(vid, k.stop8, dt); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } if (k.far) for (const [i, g] of k.far.entries()) g.material.opacity = 0.65 + 0.35 * Math.sin(view * 1.7 + i * 1.9); if (k.a === 1) { /* מי שמדבר — בתא; ב"באמת שניים" ובסוף — שני האורות */ const q = E.speaking && E.speaking(); if (q && q.id !== k.vl) { k.vl = q.id; k.vs = q.char === 'yosef' ? -1 : 1; k.vt = 0; } else k.vt = (k.vt || 0) + dt; if (k.vl && !(k.vl === 'm42.31' && k.vt > 1.3)) cab(v, k.vs); else show(v); } if (view > 1.2 && !k.a) { k.a = 1; T.say('view', () => { k.a = 2; show(v); k.after(1.8, () => T.fade(true, 600)); k.after(2.6, () => { mode = 'done'; }); }); } }
      return mode === 'done' ? 'done' : 'hold';
    },
    interact() { if (mode !== 'drive' || E.pos().vid !== vid) return false; flash = 4; k.sound('horn'); T.say('blink'); return true; },
    target: () => (mode === 'drive' ? { ...REV(REND), radius: 9, label: 'העיקול האחרון' } : null), objective: () => (mode === 'drive' ? 'הובל את השיירה, לאט' : 'עצור רגע'), save: () => (mode === 'go' ? D || null : { s: Math.min(best, REND - 30) }), exit() { T.hint([], null); st.req = undefined; if (W) { W.loadBy = false; W.load = []; } k.gone('shimon'); if (vid && V.get(vid)) V.carry(vid, null); if (E.pos().vid === vid) { k.P.exit(true); } }, debug: () => ({ mode, s: +best.toFixed(1), end: REND, gap: cars[0] && vid && V.get(vid) ? +(own(V.get(vid)) - cars[0].s).toFixed(1) : 0, vid, lost: +lost.toFixed(2) }),
  };
  // מי שמדבר בתא: מבחוץ, דרך השמשה, מהצד שלו (-1 הנהג, 1 הנוסע)
  function cab(v, side) { const sp = V.spec(v.type) || { len: 9.5, wid: 2.5 }, f = sp.len / 2, s0 = Math.sin(v.heading), c0 = Math.cos(v.heading), P = (r, u, d) => ({ x: v.x + c0 * r + s0 * d, y: v.y + u, z: v.z + s0 * r - c0 * d }), a = P(side * 1.7, 2.75, f + 2.6), b = P(side * 0.45, 2.15, f - 1.3); T.hold({ ...a, lx: b.x, ly: b.y, lz: b.z, fov: 40 }); }
  function show(v) { // מהעיקול רואים את העיר: המגדלור, והאור השני מעליו
    const h = headingOf(LH2.x - v.x, LH2.z - v.z), y = v.y, d = { x: Math.sin(h), z: -Math.cos(h) }, r = { x: Math.cos(h), z: Math.sin(h) }; T.hold({ x: v.x - d.x * 13 + r.x * 4.5, y: y + 4.6, z: v.z - d.z * 13 + r.z * 4.5, lx: v.x + d.x * 40, ly: y + 11, lz: v.z + d.z * 40, fov: 52 }); if (!k.far) k.far = [[0, 62, 8], [0, 88, 11]].map(([a, u, z]) => { const g = k.add(glow(0xffe2a0, z * 3, 1)); g.position.set(v.x + d.x * 300 + r.x * a, y + u, v.z + d.z * 300 + r.z * a); const c = k.add(glow(0xffffff, z * 0.6, 1)); c.position.copy(g.position); return g; });
  }
}
const LH2 = { x: 1800, z: 1400 }; // לכיוון העיר
export const STAGES = { m42_truck: seen(truckStage), m42_plow: seen(plowStage), m42_lamps: seen(lampsStage) };
