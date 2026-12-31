// לוח המקשים של מזרקות מגדל הרקיע (r9): ארבעה מקשים, והמים עונים בזמן אמת על מנגינה של המשחק (audio/lib/songs.js · 'classic').
//   ← גל · ↑ קשתות · ↓ עמודים · → שיא (גם A W S D). הסימנים זזים אל הקו; מי שלוחץ על הפעמה — המים גבוהים. טעות לא פוסלת: המים עונים אחרת.
// מי משתמש: המשימה m50 (missions/actions/st9_fountain.js), ואחריה — נגינה חופשית: הלוח נשאר ליד האגם (הדגל fountain_keys).
import * as THREE from 'three';
import { SKY, toWorld, headingOf } from './layout.js';
import { makeSong } from '../../audio/lib/songs.js';
import { isShabbat } from '../../../shared/shabbat.js';

export const NAMES = ['גל', 'קשתות', 'עמודים', 'שיא'], ACT = ['left', 'up', 'down', 'right'], ARROW = ['←', '↑', '↓', '→'], COL = ['#59c8ff', '#ffd25e', '#c08bff', '#ff8a5c'];
export const DESK = (() => { const [x, z] = toWorld(0, SKY.view[1] - 1.6), [sx, sz] = toWorld(0, SKY.view[1] - 0.55); return { x, z, h: headingOf(0, -1), sx, sz }; })();
const SEEDS = [7, 21, 34, 58, 90];
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** הסימנים מתוך המנגינה עצמה: התחלות של תווים שנופלות על פעמה. גובה התו קובע את המקש, וסוף כל חלק — שיא */
export function chartOf(spec, dense = 1, lastOnly = false) {
  const out = []; let last = -9;
  spec.cues.forEach((c, ci) => {
    const beat = 60 / c.bpm, notes = []; let b = 0; for (const w of c.mel.s.split(/\s+/)) { const [n, d] = w.split(':'); if (n !== 'r') notes.push({ b, d: +d, p: (PITCH[n[0]] || 0) + (n[1] === '#' ? 1 : 0) + 12 * +n.replace(/\D/g, '') }); b += +d; }
    if (!notes.length || !b) return; const P = notes.map((q) => q.p).sort((x, y) => x - y), lo = P[Math.floor(P.length * 0.34)], hi = P[Math.floor(P.length * 0.7)], lvl = Math.min(3, ci + dense - 1), end = c.t1 - 1.2;
    for (let loop = 0; c.t0 + loop * b * beat < end; loop++) for (const q of notes) {
      const B = loop * b + q.b, t = c.t0 + B * beat; if (t < 3 || t > end || Math.abs(B - Math.round(B)) > 0.01) continue; const on = Math.round(B) % 4;
      if (lvl === 0 ? on !== 0 : lvl === 1 ? on % 2 !== 0 : false) continue; if (t - last < (lvl > 2 ? 0.66 : 0.95)) continue;
      out.push({ t, i: q.p <= lo ? 0 : q.p >= hi ? 2 : 1, hold: q.d >= 2 }); last = t;
    }
    if (out.length && !lastOnly) { const e = out[out.length - 1]; if (e.t > c.t0) e.i = 3; }
  });
  for (let k = 2; k < out.length; k++) if (out[k].i === out[k - 1].i && out[k].i === out[k - 2].i) out[k].i = (out[k].i + 1) % 3; // לא שלוש פעמים אותו מקש
  if (lastOnly) for (const e of out.slice(-3)) e.i = 3; // במשימה: המקש האחרון רק בסוף, כשאומרים
  return out;
}

export function createKeys({ ctx, show, G0 }) {
  const api = (id) => { try { return ctx.api(id); } catch (e) { return null; } };
  let S = null, prop = null, hint = false, count = 0, camOn = false; const p0 = {};
  const now = () => ctx.clock.t;

  // ---------- הלוח עצמו ----------
  function build() {
    const g = new THREE.Group(); g.name = 'fountain-keys'; const B = (w, h, d, x, y, z, c, e = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.55 })); m.position.set(x, y, z); m.castShadow = false; m.userData.shadow = false; g.add(m); return m; };
    B(1.5, 0.9, 0.5, 0, 0.45, 0, '#6b4a2c'); B(1.62, 0.08, 0.62, 0, 0.94, 0, '#c9a24a'); const back = B(1.5, 0.34, 0.06, 0, 1.16, -0.25, '#23292e'); back.rotation.x = -0.25; g.keys = COL.map((c, i) => B(0.28, 0.07, 0.3, -0.51 + i * 0.34, 1.0, 0.04, c, 0.35)); g.lamps = COL.map((c, i) => { const q = B(0.1, 0.1, 0.03, -0.51 + i * 0.34, 1.18, -0.2, c, 0.2); q.rotation.x = -0.25; return q; });
    g.position.set(DESK.x, G0(DESK.x, DESK.z), DESK.z); g.rotation.y = -DESK.h; return g;
  }
  function desk(on) { if (!on && !prop) return; if (!prop) { prop = build(); api('render').add(prop); } prop.visible = on; }

  // ---------- פס הסימנים ----------
  function hud(on) {
    if (typeof document === 'undefined') return; if (!on) { if (S && S.cv) { S.cv.remove(); S.cv = null; } return; }
    const c = (S.cv = document.createElement('canvas')); c.width = 1240; c.height = 224; c.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);width:min(620px,92vw);z-index:29;pointer-events:none'; document.body.appendChild(c); S.g = c.getContext('2d');
  }
  function draw(t) {
    const g = S.g; if (!g) return; const W = 1240, H = 224, X = 170, V = 250; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(8,16,28,.62)'; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) {
      const y = 31 + i * 54, dn = S.down[i] ? 1 : 0, hot = Math.max(0, 1 - (t - (S.hitT[i] || -9)) * 3); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X, y); g.lineTo(W - 20, y); g.stroke();
      g.globalAlpha = 0.3 + 0.7 * Math.max(dn, hot); g.fillStyle = COL[i]; g.beginPath(); g.arc(X, y, 21 + 6 * hot, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = COL[i]; g.lineWidth = 5; g.beginPath(); g.arc(X, y, 23 + 6 * hot, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.font = '800 27px Arial'; g.fillText(ARROW[i], X, y + 2); g.font = '700 26px Rubik,Assistant,Arial'; g.direction = 'rtl'; g.fillText(NAMES[i], 74, y + 2);
    }
    for (const q of S.chart) { const dt = q.t - t; if (dt < -0.5 || dt > 4.4 || q.done) continue; const x = X + dt * V, y = 31 + q.i * 54; g.globalAlpha = dt < 0 ? Math.max(0, 1 + dt * 2.4) : Math.min(1, (4.4 - dt) * 1.6); g.fillStyle = COL[q.i]; if (q.hold) { g.globalAlpha *= 0.45; g.fillRect(x, y - 9, 70, 18); g.globalAlpha /= 0.45; } g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill(); g.fillStyle = 'rgba(8,16,28,.85)'; g.font = '800 24px Arial'; g.fillText(ARROW[q.i], x, y + 2); g.globalAlpha = 1; }
  }

  // ---------- הנגינה ----------
  /** o: { seed, len, dense, chart (false — בלי סימנים), onHit(i, מצב), onEnd(סיכום), camera, chain } */
  function start(o = {}) {
    if (S) stop(true); const len = o.len || 64, spec = makeSong('classic', o.seed || SEEDS[count++ % SEEDS.length], len + 1), t0 = now() + 0.05; desk(true); show.live(spec, t0);
    S = { o, t0, len, chart: o.chart === false ? [] : chartOf(spec, o.dense || 1, o.last), down: [], hitT: [], hit: 0, close: 0, off: 0, miss: 0, row: 0, best: 0, dry: 0, heat: 0.3 }; hud(true); if (o.camera !== false) { api('player').setControlEnabled(false); camOn = true; } return S;
  }
  function stop(quiet) { if (!S) return; const R = { hit: S.hit, close: S.close, miss: S.miss, total: S.chart.length, best: S.best }, o = S.o; hud(false); S = null; show.live(null); if (camOn) { camOn = false; const P = api('player'); P.cameraCut(null); if (!o.keepLock) P.setControlEnabled(true); } if (!quiet && o.onEnd) o.onEnd(R); }
  function press(i) {
    const t = now() - S.t0; S.down[i] = true; let b = null, bd = 0.42; for (const q of S.chart) { if (q.done) continue; const d = Math.abs(q.t - t); if (d < bd) { bd = d; b = q; } if (q.t - t > 1) break; }
    let how = 'free'; if (b) { if (b.i === i) { b.done = true; how = bd < 0.19 ? 'hit' : 'close'; } else how = 'other'; }
    if (how === 'hit') { S.hit++; S.row++; S.best = Math.max(S.best, S.row); S.dry = 0; S.heat = Math.min(1, S.heat + 0.06); S.hitT[i] = t; } else if (how === 'close') { S.close++; S.dry = 0; S.heat = Math.min(1, S.heat + 0.02); S.hitT[i] = t - 0.12; } else if (how === 'other') { S.off++; S.row = 0; S.heat = Math.max(0.15, S.heat - 0.03); }
    const p = how === 'hit' ? 1 : how === 'close' ? 0.8 : how === 'free' ? 0.72 : 0.5; show.key(i, p, how === 'other' ? (S.off % 2 ? 1 : -1) : 0); const a = api('audio'); if (a) a.play(p > 0.7 ? 'whoosh' : 'plop', { volume: p > 0.9 ? 0.34 : 0.22, x: DESK.x, z: DESK.z - 24 });
    if (S.o.onHit) S.o.onHit(i, how, S);
  }
  // המצלמה: רגע מאחורי יוסף, ואז עולה מעל הדקלים ורואה באלכסון את כל האגם — שורת המים, הקשתות, הטבעת והקהל
  const mix = (a, b, k) => a + (b - a) * k, sm = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); }, VW = [[1.8, SKY.view[1] + 4.6, 2.9, 0, 40, 5, 54], [4.5, SKY.view[1] + 20, 9.5, 0, 30, 11.5, 54], [0, SKY.view[1] + 11, 17, 0, 30, 8.5, 58]];
  function view(t, len) { const k = sm((t - 2.2) / 3.6), q = sm((t - 6) / (len - 10)), c = VW[0].map((v, i) => mix(v, mix(VW[1][i], VW[2][i], q), k)), a = toWorld(c[0], c[1]), l = toWorld(c[3], c[4]), y = G0(a[0], a[1]), e = show.power() / 900; return { x: a[0], y: y + c[2], z: a[1], lx: l[0], ly: y + c[5] + Math.min(1, e) * 5, lz: l[1], fov: c[6] }; }
  function step() {
    const I = ctx.input, M = api('missions');
    if (S) {
      const t = now() - S.t0; for (let i = 0; i < 4; i++) { const d = I.down(ACT[i]); if (d && !S.down[i]) press(i); else if (!d && S.down[i]) { S.down[i] = false; show.keyUp(i); } }
      for (const q of S.chart) { if (q.done || q.t > t - 0.42) { if (q.t > t) break; continue; } q.done = true; S.miss++; S.row = 0; S.dry++; S.heat = Math.max(0.15, S.heat - 0.035); if (S.dry >= 4) { S.dry = 0; let k = 0; for (const w of S.chart) if (!w.done && w.t > t + 1.5 && k++ % 2) w.done = true; S.eased = (S.eased || 0) + 1; } } // מי שמפספס ארבעה ברצף מקבל חצי מהסימנים
      if (prop) prop.keys.forEach((k, i) => { k.position.y = S.down[i] ? 0.97 : 1.0; k.material.emissiveIntensity = S.down[i] ? 1.6 : 0.35; });
      if (t > S.len - 3.2) show.fade(); if (t > S.len) { stop(false); return; }
      if (S.o.exit !== false && (I.pressed('use') || I.pressed('action')) && t > 0.6) { I.consume('use'); I.consume('action'); stop(false); } return;
    }
    if (!M || !M.flag || !M.flag('fountain_keys')) { if (prop && !holdDesk) desk(false); return; }
    const P = api('player'), p = P.positionInto ? P.positionInto(p0) : P.position(), d = Math.hypot(p.x - DESK.sx, p.z - DESK.sz); desk(d < 220);
    const can = d < 2.2 && P.mode() === 'foot' && P.controlEnabled() && !(M.active && M.active()); if (can !== hint) { hint = can; api('ui').prompt(can ? { keys: ['F'], text: 'לנגן במזרקות' } : null); }
    if (can && I.pressed('action')) { I.consume('action'); if (isShabbat(ctx.clock.day, ctx.clock.tod)) { api('ui').toast('הלוח נח בשבת. מוצאי שבת — מנגנים', { icon: 'info' }); return; } api('ui').prompt(null); hint = false; P.teleport(DESK.sx, DESK.sz, DESK.h); start({ len: 78, dense: 2 }); api('ui').toast('חצים — מים. E — לסיים', { icon: 'info' }); }
  }
  let holdDesk = false;
  return {
    DESK, start, stop, step, playing: () => !!S, desk(on) { holdDesk = on; desk(on); }, state: () => (S ? { t: now() - S.t0, len: S.len, hit: S.hit, close: S.close, off: S.off, miss: S.miss, heat: S.heat, eased: S.eased || 0, chart: S.chart } : null),
    frame() { if (!S) return; draw(now() - S.t0); if (camOn) api('player').cameraCut({ ...view(now() - S.t0, S.len), duration: 1, then: 'hold', blend: 0.6 }); },
  };
}
