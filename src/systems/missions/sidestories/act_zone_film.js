// רגע מצולם לסיפורי האזורים: מה שהטקסט מספר — קורה על המסך. נתונים בלבד, בלי קוד לכל סיפור.
//   { type: 'z_film', at: {x,z,h}, r?, face?: {x,z}, pose?: 'crouch', where?,
//     props: [{ id, prop: {kind…}, at: {x,z,h}, up?, from?: רגע, till?: רגע }],
//     beats: [{ sec, cam: [x, up, z, lx, lup, lz, fov], cam2?, lines?, do?: [{do:'set_flag',…}], at?: באיזו שנייה, sfx?, flash?, photo?: {text, sub},
//               go?: [{ char, path: [[x, z, up?], …], delay?, speed?, sec?, h?, state?, gesture?, hold?: {kind…} | null, gone? }] }] }
// up — מטרים מעל הקרקע ב-at. דמות שלא זזה בקטע נשארת במקום שבו עצרה; אחרי השלב היא עומדת שם (או נעלמת: gone).
import { REAL, D, fwdX, fwdZ, createCam, createSeq, lockPlayer } from '../actions/ch34_kit.js';
import { makeProp, text } from '../actions/props.js';
import { condOk } from './cond.js';

const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const npcs = (E) => REAL.npcOf(E);

// ---------- שכבות על המסך: הבזק, תמונה, שעון עצר ----------
let layer = null;
function overlay(css, html = '') { drop(); layer = document.createElement('div'); layer.style.cssText = 'position:fixed;inset:0;z-index:28;pointer-events:none;direction:rtl;' + css; layer.innerHTML = html; document.body.appendChild(layer); return layer; }
function drop() { if (layer) { layer.remove(); layer = null; } }
function flash() { const l = overlay('background:#fff;opacity:1;transition:opacity .7s ease-out'); requestAnimationFrame(() => { l.style.opacity = '0'; }); }
// התמונה הארבעים ואחת: מצוירת בקוד — שמש, רכס (או תחנת דלק) ושני חברים
function photo(o) {
  const l = overlay('background:rgba(8,10,16,.6);display:flex;align-items:center;justify-content:center;inset:0 0 21% 0;z-index:6'), c = document.createElement('canvas'); c.width = 1200; c.height = 860; c.style.cssText = 'width:min(58vw,84vh);height:auto;transform:rotate(-2deg);box-shadow:0 18px 60px rgba(0,0,0,.6)'; l.appendChild(c);
  const g = c.getContext('2d'), w = 1200, h = 860, P = 40, H = 640; g.fillStyle = '#fbf7ec'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(P, P, w - 2 * P, H); g.clip();
  const s = g.createLinearGradient(0, P, 0, P + H); for (const [k, q] of [[0, '#5a4a8c'], [0.35, '#d8647a'], [0.62, '#ff9b52'], [0.8, '#ffd67a']]) s.addColorStop(k, q); g.fillStyle = s; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(430, 470, 10, 430, 470, 260); r.addColorStop(0, 'rgba(255,250,215,1)'); r.addColorStop(0.24, 'rgba(255,236,170,.95)'); r.addColorStop(0.27, 'rgba(255,214,130,.5)'); r.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,190,150,.55)'; for (const [x, y, a] of [[800, 170, 190], [910, 215, 240], [240, 230, 150]]) { g.beginPath(); g.ellipse(x, y, a, 16, -0.06, 0, 7); g.fill(); }
  g.fillStyle = '#5d3f63'; g.beginPath(); g.moveTo(0, 560); g.bezierCurveTo(250, 500, 420, 575, 640, 530); g.bezierCurveTo(850, 490, 1000, 560, 1200, 520); g.lineTo(1200, 800); g.lineTo(0, 800); g.fill(); g.fillStyle = '#2a1d33'; g.beginPath(); g.moveTo(0, 640); g.quadraticCurveTo(600, 585, 1200, 640); g.lineTo(1200, 800); g.lineTo(0, 800); g.fill();
  if (o.pump) { g.fillStyle = '#1b1424'; g.fillRect(900, 330, 110, 300); g.fillRect(800, 250, 420, 50); g.fillStyle = '#c4452a'; g.fillRect(900, 330, 110, 34); g.fillStyle = '#ffe28a'; g.fillRect(918, 385, 74, 52); }
  // שניים: אחד עם מגבעת קטנה, אחד עם בטן, זרוע על הכתף
  g.fillStyle = '#150f1c'; const man = (x, k, cap) => { g.beginPath(); g.arc(x, 415, 30, 0, 7); g.fill(); if (cap) { g.beginPath(); g.ellipse(x, 398, 31, 19, 0, Math.PI, 0); g.fill(); g.fillRect(x - 4, 394, 48, 7); } else { g.beginPath(); g.ellipse(x, 392, 22, 9, 0, 0, 7); g.fill(); } g.beginPath(); g.moveTo(x - 46 * k, 460); g.quadraticCurveTo(x, 438, x + 46 * k, 460); g.lineTo(x + 40 * k, 565); g.lineTo(x + 32, 655); g.lineTo(x + 6, 655); g.lineTo(x, 575); g.lineTo(x - 6, 655); g.lineTo(x - 32, 655); g.lineTo(x - 40 * k, 565); g.fill(); };
  man(620, 1, true); man(722, 1.18, false); g.lineWidth = 20; g.strokeStyle = '#150f1c'; g.lineCap = 'round'; g.beginPath(); g.moveTo(650, 470); g.quadraticCurveTo(690, 446, 745, 462); g.stroke(); g.restore();
  text(g, o.text || 'התמונה הארבעים ואחת', w / 2, 748, 60, '#3b2a18', 900); if (o.sub) text(g, o.sub, w / 2, 812, 34, '#7a5a3a', 700);
}
// שעון העצר של התחנה
export function clockShow(t, hint) {
  if (!layer || !layer.dataset.clock) { overlay('display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-start;padding:17vh 0 0 6vw', '<div style="background:rgba(10,13,18,.88);border:3px solid #ffcf4a;border-radius:18px;padding:6px 26px 8px;font:900 54px/1.1 ui-monospace,Menlo,monospace;color:#ffe9a8;direction:ltr"></div><div style="margin-top:12px;font:800 22px Rubik,Arial,sans-serif;color:#fff;text-shadow:0 2px 8px #000"></div>'); layer.dataset.clock = '1'; }
  layer.children[0].textContent = t.toFixed(1).padStart(4, '0'); layer.children[1].textContent = hint || '';
}
export const overlayDrop = drop;

const flags = (b, E) => { for (const a of b.do) if (a.do === 'set_flag') E.setFlag(a.flag, a.value === undefined ? true : a.value); };
const passes = (l) => condOk(l.if);
const z_film = {
  enter(M, s, st, E) { st.req = { foot: true }; st.phase = 'go'; st.pr = new Map(); st.who = new Map(); st.t = 0; if (D(E.pos(), s.at) < (s.r || 2.2) && !E.pos().vid) z_film.start(M, s, st, E); },
  start(M, s, st, E) {
    st.phase = 'play'; st.y = REAL.groundY(E, s.at.x, s.at.z); lockPlayer(E, true); const f = s.face || { x: s.at.x + fwdX(s.at.h || 0) * 3, z: s.at.z + fwdZ(s.at.h || 0) * 3 }; REAL.faceTo(E, f, s.at); if (s.pose) REAL.setPose(E, s.pose, { prop: null });
    const V = (c) => ({ x: c[0], y: st.y + c[1], z: c[2], lx: c[3], ly: st.y + c[4], lz: c[5], fov: c[6] || 46 }), cam = createCam(E), beats = (s.beats || []).filter(passes);
    st.seq = createSeq(E, M, beats.map((b, i) => {
      let set = false;
      return {
        lines: (b.lines || []).filter(passes), min: b.sec || 1,
        start() { st.beat = i; for (const q of s.props || []) { const on = (q.from ?? 0) <= i && i < (q.till ?? 99) && condOk(q.if); const o = st.pr.get(q.id); if (on && !o) { const p = makeProp(q.prop.kind, q.prop); p.group.position.set(q.at.x, REAL.groundY(E, q.at.x, q.at.z) + (q.up || 0), q.at.z); p.group.rotation.y = -(q.at.h || 0) + Math.PI; E.api('render').add(p.group); st.pr.set(q.id, p); } else if (!on && o) { E.api('render').remove(o.group); o.dispose(); st.pr.delete(q.id); } }
          for (const g of b.go || []) z_film.go(st, E, g); if (b.sfx) E.play(b.sfx); if (b.flash) { flash(); E.play('click'); } else if (b.photo) photo(b.photo); else if (i) drop(); if (b.do && b.at == null) { set = true; flags(b, E); } },
        cam(c) { const a = b.cam && V(b.cam); if (a) { const z = b.cam2 ? V(b.cam2) : a, T = b.move || b.sec || 4; c.track((k, t) => { const u = clamp(t / T, 0, 1), e = u * u * (3 - 2 * u), r = {}; for (const q in a) r[q] = lerp(a[q], z[q], e); return r; }); /* המקומות נבחרו ביד — בלי תיקון אוטומטי */ } },
        tick(dt, t) { if (b.do && !set && t >= b.at) { set = true; flags(b, E); if (b.sfxAt) E.play(b.sfxAt); } },
      };
    }), { cam });
    M.dirty = true;
  },
  go(st, E, g) {
    const N = npcs(E); if (!N) return; let w = st.who.get(g.char); const cur = N.get(g.char), P = g.path.map((q) => ({ x: q[0], z: q[1], up: q[2] || 0 }));
    if (!cur) N.spawn(g.char, { x: P[0].x, z: P[0].z, heading: g.h || 0 });
    else if (g.from !== true && w) P.unshift({ x: w.x, z: w.z, up: w.up }); // ממשיך מהמקום שבו עצר
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z, (P[i].up - P[i - 1].up) * 1.4));
    const total = L[L.length - 1], v = g.sec ? total / g.sec : g.speed || 1.25, t0 = st.t + (g.delay || 0);
    if ('hold' in g) { if (w && w.held) { w.held.dispose(); } N.hold(g.char, null); }
    w = { x: P[0].x, z: P[0].z, up: P[0].up, h: g.h ?? (w && w.h) ?? 0, gone: g.gone, held: null, end: P[P.length - 1] }; if (g.hold) { w.held = makeProp(g.hold.kind, g.hold); N.hold(g.char, w.held.group); }
    st.who.set(g.char, w); let shown = false;
    N.follow(g.char, () => {
      const d = clamp((st.t - t0) * v, 0, total); let k = 0; while (k < L.length - 2 && d > L[k + 1]) k++; const a = P[k], b = P[k + 1] || a, u = L[k + 1] > L[k] ? (d - L[k]) / (L[k + 1] - L[k]) : 0, mv = d > 0 && d < total;
      w.x = lerp(a.x, b.x, u); w.z = lerp(a.z, b.z, u); w.up = lerp(a.up, b.up, u); const flat = Math.hypot(b.x - a.x, b.z - a.z) > 0.05;
      if (mv && flat) w.h = Math.atan2(b.x - a.x, -(b.z - a.z)); else if (!mv && d >= total && g.h != null) w.h = g.h;
      if (!mv && d >= total && !shown) { shown = true; if (g.gesture) N.gesture(g.char, g.gesture, g.gsec || 3); }
      return { x: w.x, y: (w.y0 = REAL.groundY(E, w.x, w.z)) + w.up, z: w.z, heading: w.h, state: mv ? 'walk' : g.state || 'stand', speed: v };
    });
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    if (st.phase === 'go') { const p = E.pos(); if (!p.vid && D(p, s.at) < (s.r || 2.2)) z_film.start(M, s, st, E); return null; }
    return st.seq.tick(dt) ? 'done' : null;
  },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop(); if (st.phase === 'play') { lockPlayer(E, false); if (s.pose) REAL.setPose(E, null, { prop: null }); } drop();
    for (const p of st.pr.values()) { E.api('render').remove(p.group); p.dispose(); } st.pr.clear(); const N = npcs(E);
    for (const [id, w] of st.who) { if (!N || !N.get(id)) continue; N.follow(id, null); if (w.held) { N.hold(id, null); w.held.dispose(); } if (w.gone || w.up > 0.3) N.despawn(id); else N.spawn(id, { x: w.end.x, z: w.end.z, heading: w.h }); }
  },
  target: (M, s, st) => (st.phase === 'go' ? { x: s.at.x, z: s.at.z, radius: 2, label: s.where || s.at.label || '' } : null),
  objective: (M, s) => s.objective,
};
export const HANDLERS = { z_film };
