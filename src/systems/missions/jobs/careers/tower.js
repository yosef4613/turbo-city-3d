// מגדל הפיקוח (r5-careers) — מהמשחק הקודם: 051_F1_p190 "Tower View" (M-F1-TOWER, G77_TV) ו-039 M-F1-WATCH.
// נכנסים בהליכה בשער המגדל, עולים לתא הבקרה, ונותנים הוראות למטוסים האמיתיים של השדה (traffic/airport/ops.js → atc):
// הם באמת מחכים לאישור, מאטים, עושים סיבוב נוסף, נוסעים לשער שבחרת וממריאים. הכללים והניקוד — tower_logic.js.
// המסך: מכ״ם (קנבס), כרטיס לכל טיסה, תוויות על המטוסים, ומצלמה מתוך התא שמתקרבת אל המטוס שנבחר ("משקפת").
// מקשים: ↑↓ — טיסה · ←→ — הוראה · Enter / F — לתת את ההוראה. אפשר גם בעכבר.
// מצבים: landing — סדר נחיתות · taxi — הסעה ודחיפה, ציר אחד · special — ערפל, רכב על המסלול ומטוס עם נוסע שצריך רופא.
// טעות = "כמעט אירוע" וקנס; המטוסים עצמם תמיד עוצרים בזמן. שלוש — המשמרת נגמרת.
import * as THREE from 'three';
import { addFx, removeFx, groundY, clamp, textSign, sceneGroup } from '../fx.js';
import { expectedPay } from '../common.js';
import { paintedGeo, paintMat } from './crowd.js';
import { createShift } from './tower_logic.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const CAB = { x: 2250, z: 3415, y: 43.7, r: 3, out: 8.6 }; // תא הבקרה (city/landmarks.js 'tower': הזכוכית בגובה 40.7–44.9)
const DOOR = { x: 2250, z: 3398.6 };                    // שער העובדים בגדר, מצפון למגדל
const TRUCK = { x: 1640, z: 3600 };
const DEF = { ok: 15, wait: 10, near: 80, wrong: 25, miss: 20, idle: 18, maxNear: 3, gap: 45, gapFog: 60, dep: 50, depFog: 60, axis: 320, variants: {}, fail: [] };
const atcOf = (E) => { try { const t = E.api('traffic').transit(); return t && t.atc ? t.atc : null; } catch { return null; } };
let LIVE = null;

function makeJob(J) {
  const cfg = { ...DEF, ...(J.data || {}) }, V = (cfg.variants || {})[J.v.id];
  if (!V) return null;
  const intro = V.intro && V.intro.length ? V.intro[Math.floor(J.E.rng().next() * V.intro.length)] : [];
  return {
    ...J.base, start: {}, intro: { kind: 'call', lines: intro },
    steps: [{ id: 'job.tower.s1', type: 'tower_shift', mode: J.v.id, v: V, cfg, objective: 'מגדל הפיקוח' }],
    reward: { money: expectedPay(J.E, 'tower', { distance: 0, timeLimit: V.time, damage: 0 }, 900) },
    quote: { distance: 1, timeLimit: V.time },
    done: [{ do: 'call', lines: V.done || [] }], fail: { kind: 'call', lines: cfg.fail || [] },
  };
}

// ---------- שער הכניסה (בחוץ) ותא הבקרה (למעלה) ----------
function gateMesh(E) {
  const g = sceneGroup(E, 'tower-gate'), y = groundY(E, DOOR.x, DOOR.z);
  const geo = paintedGeo([[0.22, 2.7, 0.35, -1.1, 1.35, 0, '#2c5f86'], [0.22, 2.7, 0.35, 1.1, 1.35, 0, '#2c5f86'], [2.42, 0.22, 0.4, 0, 2.75, 0, '#2c5f86'], [1.98, 2.6, 0.05, 0, 1.3, 0.4, '#15202a'], [1.98, 0.04, 0.9, 0, 0.03, 0, '#c9a227'], [0.5, 0.7, 0.25, 1.75, 1.15, 0, '#d9dde0'], [0.36, 0.2, 0.05, 1.75, 1.3, -0.14, '#39c07a']]);
  const m = new THREE.Mesh(geo, paintMat()); m.userData.own = [geo]; g.add(m);
  const s = textSign(['מגדל הפיקוח', 'כניסת בקרים'], { w: 2.8, h: 0.9, bg: '#12324a', fg: '#ffffff' });
  s.position.set(0, 3.35, -0.2); s.rotation.y = Math.PI; g.add(s);
  g.position.set(DOOR.x, y, DOOR.z);
  return g;
}
function cabMesh(E) {
  const g = sceneGroup(E, 'tower-cab'), parts = [], N = 12, R = 6.2;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 0.5) / N) * Math.PI * 2, // העמודים בין הכיוונים הראשיים — לא מול קו הגישה
      sx = Math.sin(a), cz = Math.cos(a);
    parts.push([0.13, 3.6, 0.13, Math.sin(b) * R, 0.2, Math.cos(b) * R, '#e4e6e4', b]);
    parts.push([3.3, 0.5, 0.16, sx * (R - 0.05), -2.35, cz * (R - 0.05), '#d5d8d6', a], [3.3, 0.35, 0.3, sx * R, 1.75, cz * R, '#3a4046', a]);
    parts.push([2.9, 0.09, 1.0, sx * (R - 0.85), -1.62, cz * (R - 0.85), '#7d5a3c', a], [2.7, 0.75, 0.7, sx * (R - 0.75), -2.05, cz * (R - 0.75), '#3f464d', a]);
    // מסכים ומנורות על הדלפק
    parts.push([0.78, 0.44, 0.05, sx * (R - 0.62) + Math.cos(a) * 0.62, -1.33, cz * (R - 0.62) - Math.sin(a) * 0.62, '#1d2a30', a, -0.35], [0.68, 0.35, 0.05, sx * (R - 0.645) + Math.cos(a) * 0.62, -1.325, cz * (R - 0.645) - Math.sin(a) * 0.62, i % 3 ? '#2f8f7d' : '#3d7fb8', a, -0.35]);
    parts.push([0.5, 0.05, 0.22, sx * (R - 1.1) - Math.cos(a) * 0.45, -1.55, cz * (R - 1.1) + Math.sin(a) * 0.45, '#c8ccce', a], [0.1, 0.16, 0.1, sx * (R - 1.0) + Math.cos(a) * 1.2, -1.5, cz * (R - 1.0) - Math.sin(a) * 1.2, i % 2 ? '#e8b13a' : '#d2493a', a]);
  }
  const geo = paintedGeo(parts), m = new THREE.Mesh(geo, paintMat());
  m.userData.own = [geo]; m.castShadow = false; g.add(m);
  g.position.set(CAB.x, CAB.y, CAB.z);
  return g;
}

// ---------- המסך ----------
const CSS = `
.tc-tw{position:fixed;inset:0;z-index:30;pointer-events:none;direction:rtl;font:600 13px/1.35 var(--tc-font,system-ui,sans-serif);color:#eaf4f6}
.tc-tw .rad{position:absolute;left:50%;bottom:14px;margin-left:-330px;width:660px;border-radius:16px;overflow:hidden;background:rgba(5,16,20,.93);border:1px solid rgba(92,214,190,.45);box-shadow:0 8px 28px rgba(0,0,0,.5)}
.tc-tw .rad canvas{display:block;width:660px;height:196px}
.tc-tw .bar{display:flex;justify-content:space-between;align-items:center;padding:5px 14px;font-size:12.5px;background:rgba(30,70,74,.45)}
.tc-tw .bar b{font-variant-numeric:tabular-nums;color:#fff}.tc-tw .bar .nm b{letter-spacing:3px;color:#ff8a6a}
.tc-tw .msg{position:absolute;left:50%;bottom:262px;transform:translateX(-50%);max-width:620px;padding:7px 16px;border-radius:12px;background:rgba(10,60,44,.93);border:1px solid #3fc58c;font-size:14.5px;text-align:center;opacity:0;transition:opacity .25s}
.tc-tw .msg.bad{background:rgba(92,24,14,.95);border-color:#ff7a5c}.tc-tw .msg.on{opacity:1}
.tc-tw .cards{position:absolute;left:14px;top:112px;width:284px;display:flex;flex-direction:column;gap:6px}
.tc-tw .c{pointer-events:auto;cursor:pointer;border-radius:12px;padding:7px 11px;background:rgba(9,20,28,.96);border:1px solid rgba(255,255,255,.13);border-right:5px solid #57c8e8}
.tc-tw .c.dep{border-right-color:#ffb84d}.tc-tw .c.truck,.tc-tw .c.doctor{border-right-color:#ff5d4a}
.tc-tw .c.sel{background:rgba(16,44,58,.99);border-color:#8fe3ff;border-right-width:5px;box-shadow:0 4px 18px rgba(0,0,0,.45)}
.tc-tw .c .t{display:flex;align-items:center;gap:8px}.tc-tw .c .t b,.tc-tw .c .t em{white-space:nowrap;flex:none}.tc-tw .c .t b{direction:ltr;font-size:15.5px;color:#fff;letter-spacing:.03em}
.tc-tw .c .t span{font-size:11.5px;color:#a7c3cb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tc-tw .c .t em{margin-right:auto;font-style:normal;font-variant-numeric:tabular-nums;font-size:13px;color:#cfe9f2}
.tc-tw .c .s{font-size:12.5px;color:#dcebef;margin-top:1px}.tc-tw .c .w{font-size:12px;margin-top:2px;color:#79e2ab}.tc-tw .c .w.no{color:#ff9d7d}
.tc-tw .c .s.ask{color:#ffe08a}
.tc-tw .c.mini{padding:5px 11px}.tc-tw .c.mini .s{display:none}.tc-tw .c.mini .w{display:none}
.tc-tw .o{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.tc-tw .o button{pointer-events:auto;cursor:pointer;font:600 12.5px/1 var(--tc-font,system-ui,sans-serif);color:#eaf4f6;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.22);border-radius:8px;padding:7px 9px}
.tc-tw .o button.on{background:#8fe3ff;color:#06222c;border-color:#8fe3ff}.tc-tw .o button.off{opacity:.4;text-decoration:line-through}
.tc-tw .lb{position:absolute;left:0;top:0;direction:ltr;font-size:12px;padding:1px 7px;border-radius:6px;background:rgba(8,24,32,.72);color:#bfeaf8;white-space:nowrap;will-change:transform}
.tc-tw .lb.dep{color:#ffd79a}.tc-tw .lb.sel{background:#8fe3ff;color:#06222c}
.tc-tw .rt{position:absolute;left:0;top:0;width:74px;height:50px;margin:-25px 0 0 -37px;will-change:transform;background:linear-gradient(#8fe3ff,#8fe3ff) 0 0/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 0 0/2px 12px,linear-gradient(#8fe3ff,#8fe3ff) 100% 0/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 100% 0/2px 12px,linear-gradient(#8fe3ff,#8fe3ff) 0 100%/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 0 100%/2px 12px,linear-gradient(#8fe3ff,#8fe3ff) 100% 100%/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 100% 100%/2px 12px;background-repeat:no-repeat}
@media (max-height:640px){.tc-tw .cards{top:108px;transform:scale(.8);transform-origin:top left}.tc-tw .rad{transform:scale(.8);transform-origin:bottom center}.tc-tw .msg{bottom:212px}}`;

function createScreen(st, s) {
  if (typeof document === 'undefined' || !document.body) return null;
  if (!document.getElementById('tc-tw-css')) { const c = document.createElement('style'); c.id = 'tc-tw-css'; c.textContent = CSS; document.head.appendChild(c); }
  const el = document.createElement('div');
  el.className = 'tc-tw';
  el.innerHTML = '<div class="rt" style="display:none"></div><div class="lbs"></div><div class="msg"></div><div class="cards"></div><div class="rad"><div class="bar"><span class="ti"></span><span>אישורים <b class="gd"></b></span><span class="nm">כמעט אירוע <b></b></span><span>קנסות ובונוסים <b class="mo"></b></span></div><canvas width="1320" height="392"></canvas></div>';
  document.body.appendChild(el);
  const q = (x) => el.querySelector(x), cards = q('.cards'), lbs = q('.lbs'), cv = q('canvas'), g = cv.getContext('2d'), msg = q('.msg'), rt = q('.rt');
  q('.ti').textContent = s.v.fog ? 'מכ״ם · ערפל' : 'מכ״ם · ראות טובה';
  const nodes = new Map(), last = {};
  const text = (n, k, v) => { if (last[k] !== v) { last[k] = v; n.textContent = v; } };
  cards.addEventListener('click', (e) => {
    const c = e.target.closest('.c'); if (!c) return;
    const it = st.shift.S.items.find((x) => String(x.id) === c.dataset.id); if (!it) return;
    st.sel = it;
    const b = e.target.closest('button'); if (b) { it.sel = Number(b.dataset.k); st.fire = true; }
  });
  function card(it) {
    let n = nodes.get(it.id);
    if (!n) {
      const c = document.createElement('div'), l = document.createElement('div');
      c.dataset.id = it.id;
      c.innerHTML = '<div class="t"><b></b><span></span><em></em></div><div class="s"></div><div class="w"></div><div class="o"></div>';
      l.className = 'lb ' + it.kind; l.textContent = it.name;
      cards.appendChild(c); lbs.appendChild(l);
      n = { c, l, b: c.querySelector('b'), sub: c.querySelector('span'), em: c.querySelector('em'), s: c.querySelector('.s'), w: c.querySelector('.w'), o: c.querySelector('.o'), key: '' };
      n.b.textContent = it.name; nodes.set(it.id, n);
      n.about = it.kind === 'truck' ? '' : `${it.air}${it.city ? ' · ' + (it.kind === 'arr' ? 'מ' : 'ל') + it.city : ''} · ${it.color === 'wide' ? 'רחב' : 'רגיל'}`;
    }
    return n;
  }
  function sync() {
    const S = st.shift.S, list = st.shift.active();
    for (const it of list) {
      const n = card(it), sel = st.sel === it, e = it.kind === 'arr' && it.p.phase === 'approach' && !it.p.around ? 'נגיעה ' + mmss(st.shift.eta(it.p)) : '';
      const key = [sel, it.sel, it.req, it.safe, it.why, e, st.shift.status(it), it.hold > 0, it.opts.map((o) => (o.off ? 1 : 0)).join('')].join('|');
      if (n.key === key) continue;
      n.key = key;
      n.c.className = 'c ' + it.kind + (it.tag ? ' ' + it.tag : '') + (sel ? ' sel' : '') + (sel || it.req ? '' : ' mini');
      n.sub.textContent = sel || it.req ? n.about : st.shift.status(it); // מי שלא מבקש כלום — שורה אחת
      n.em.textContent = e; n.s.textContent = (it.tag === 'doctor' ? 'עדיפות — נוסע צריך רופא. ' : '') + st.shift.status(it); n.s.className = 's' + (it.req ? ' ask' : '');
      n.w.textContent = it.req ? it.why : ''; n.w.className = 'w' + (it.safe ? '' : ' no');
      n.o.innerHTML = sel && it.req ? it.opts.map((o, k) => `<button data-k="${k}" class="${k === it.sel ? 'on' : ''}${o.off ? ' off' : ''}">${o.label}</button>`).join('') : '';
    }
    for (const [id, n] of nodes) if (!list.some((it) => it.id === id)) { n.c.remove(); n.l.remove(); nodes.delete(id); }
    text(q('.gd'), 'gd', String(S.good)); text(q('.nm b'), 'nm', '●'.repeat(S.near) + '○'.repeat(Math.max(0, st.cfg.maxNear - S.near))); text(q('.mo'), 'mo', `₪${S.money}`);
    const f = S.flash, on = !!f && S.t - f.t < 4;
    if (last.fl !== (f && f.t) && f) { last.fl = f.t; msg.textContent = f.text + (f.money ? ` · ${f.money > 0 ? '‎+' : '‎−'}₪${Math.abs(f.money)}` : ''); msg.classList.toggle('bad', !f.ok); }
    if (last.on !== on) { last.on = on; msg.classList.toggle('on', on); }
  }
  // התוויות על המטוסים: מיקום על המסך (בלי הקצאות)
  const v = new THREE.Vector3();
  function labels(cam) {
    const W = window.innerWidth, H = window.innerHeight;
    let rtOn = false;
    for (const it of st.shift.S.items) {
      const n = nodes.get(it.id); if (!n) continue;
      const p = it.p, tr = it.kind === 'truck';
      v.set(tr ? st.tx : p.x, tr ? 5 : p.y + 4, tr ? st.tz : p.z).project(cam);
      const vis = v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 && !(p.phase === 'gone');
      if (n.vis !== vis) { n.vis = vis; n.l.style.display = vis ? '' : 'none'; }
      if (!vis) continue;
      const x = Math.round((v.x * 0.5 + 0.5) * W), y = Math.round((0.5 - v.y * 0.5) * H), sel = st.sel === it;
      n.l.style.transform = `translate(${x + 14}px,${y - 34}px)`;
      if (n.ls !== sel) { n.ls = sel; n.l.classList.toggle('sel', sel); }
      if (sel) { rtOn = true; rt.style.transform = `translate(${x}px,${y}px)`; }
    }
    if (last.rt !== rtOn) { last.rt = rtOn; rt.style.display = rtOn ? '' : 'none'; }
  }
  // ---- המכ״ם ----
  const L = st.atc.layout, X = (x) => 40 + ((x - 930) / 1790) * 1240, Z = (z) => 176 + ((z - 3425) / 200) * 186, KM = (m) => 1250 - (m / 7500) * 1190;
  const bg = document.createElement('canvas'); bg.width = 1320; bg.height = 392;
  {
    const b = bg.getContext('2d');
    b.fillStyle = '#06181d'; b.fillRect(0, 0, 1320, 392);
    b.strokeStyle = 'rgba(90,200,180,.10)'; b.lineWidth = 1;
    for (let x = 0; x < 1320; x += 60) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x, 392); b.stroke(); }
    for (let y = 0; y < 392; y += 49) { b.beginPath(); b.moveTo(0, y); b.lineTo(1320, y); b.stroke(); }
    // קו הגישה
    b.fillStyle = 'rgba(40,110,120,.22)'; b.beginPath(); b.moveTo(1250, 74); b.lineTo(50, 34); b.lineTo(50, 114); b.fill();
    b.strokeStyle = 'rgba(120,230,210,.6)'; b.setLineDash([12, 9]); b.beginPath(); b.moveTo(50, 74); b.lineTo(1250, 74); b.stroke(); b.setLineDash([]);
    b.font = '600 20px system-ui,sans-serif'; b.fillStyle = 'rgba(150,220,215,.75)'; b.textAlign = 'center';
    for (let k = 1; k <= 7; k++) { b.fillRect(KM(k * 1000) - 1, 64, 2, 20); b.fillText(k + ' ק״מ', KM(k * 1000), 134); }
    b.textAlign = 'right'; b.fillText('קו הגישה', 1300, 28); b.fillText('סף המסלול', 1306, 134);
    b.strokeStyle = 'rgba(92,214,190,.25)'; b.beginPath(); b.moveTo(0, 148); b.lineTo(1320, 148); b.stroke();
    // השדה: מסלול, ציר, קישורים, רחבה, עמדות
    const T = L.taxi, R = L.runway;
    b.fillStyle = '#143038'; b.fillRect(X(L.apron.x0), Z(3432), X(L.apron.x1) - X(L.apron.x0), Z(T.z) - Z(3432));
    b.strokeStyle = '#2c6a72'; b.lineWidth = 12; b.beginPath(); b.moveTo(X(T.x0), Z(R.z)); b.lineTo(X(T.x0), Z(T.z)); b.lineTo(X(T.x1), Z(T.z)); b.lineTo(X(T.x1), Z(R.z)); b.stroke();
    b.fillStyle = '#4b5c62'; b.fillRect(X(R.x0), Z(R.z) - 14, X(R.x1) - X(R.x0), 28);
    b.strokeStyle = '#d8e4e4'; b.lineWidth = 2; b.setLineDash([20, 16]); b.beginPath(); b.moveTo(X(R.x0) + 30, Z(R.z)); b.lineTo(X(R.x1) - 10, Z(R.z)); b.stroke(); b.setLineDash([]);
    b.fillStyle = '#d9b13a'; b.fillRect(X(T.x0) - 9, Z(R.z) - 30, 18, 4);
    b.fillStyle = 'rgba(150,220,215,.75)'; b.textAlign = 'left'; b.fillText('09', X(R.x0) + 6, Z(R.z) + 7); b.textAlign = 'right';
  }
  function plane(x, y, h, c, big) {
    g.save(); g.translate(x, y); g.rotate(h); const k = big ? 1.35 : 1;
    g.fillStyle = c; g.beginPath(); g.moveTo(0, -13 * k); g.lineTo(3 * k, -3 * k); g.lineTo(13 * k, 4 * k); g.lineTo(3 * k, 4 * k); g.lineTo(2 * k, 10 * k); g.lineTo(6 * k, 13 * k); g.lineTo(-6 * k, 13 * k); g.lineTo(-2 * k, 10 * k); g.lineTo(-3 * k, 4 * k); g.lineTo(-13 * k, 4 * k); g.lineTo(-3 * k, -3 * k); g.fill(); g.restore();
  }
  function radar(t) {
    g.drawImage(bg, 0, 0);
    const sw = ((t * 0.22) % 1) * 1320;
    g.fillStyle = 'rgba(90,240,200,.07)'; g.fillRect(sw - 90, 0, 90, 392); g.fillStyle = 'rgba(120,255,215,.5)'; g.fillRect(sw, 0, 2, 392);
    g.font = '600 19px system-ui,sans-serif'; g.textAlign = 'center';
    for (const s2 of L.stands) {
      const free = st.atc.standFree(s2), w = s2.cls === 'E' ? 38 : 25;
      g.strokeStyle = free ? '#4fd08c' : '#8a6a3a'; g.lineWidth = 2; g.strokeRect(X(s2.x) - w / 2, Z(3437), w, 38);
      g.fillStyle = free ? '#7ee2a8' : '#c99a58'; g.fillText(s2.gate ? String(s2.gate) : (/\d+/.exec(s2.name) || [''])[0] + (s2.cargo ? 'מ' : ''), X(s2.x), Z(3437) - 6);
    }
    if (st.shift.S.truck && st.shift.S.truck.on) { g.fillStyle = Math.floor(t * 3) % 2 ? '#ff5d4a' : '#ffd27a'; g.fillRect(X(st.tx) - 7, Z(st.tz) - 7, 14, 14); }
    const mine = st.shift.S.items;
    for (const p of st.atc.live()) {
      if (p.phase === 'gone') continue;
      const it = mine.find((q2) => q2.p === p), c = !it || it.done ? '#5f8088' : it.kind === 'arr' ? '#6fd8f5' : '#ffb84d', big = p.info.cls === 'E';
      const air = p.phase === 'approach' || p.phase === 'flare';
      let x, y;
      if (air) { x = KM(L.runway.tdz - p.x); y = 74; if (x < 30) x = 30; } else if (p.phase === 'climb') { if (p.nx > 2790) continue; x = X(p.nx); y = Z(p.nz); } else { x = X(p.nx); y = Z(p.nz); }
      plane(x, y, air ? Math.PI / 2 : p.heading, c, big);
      if (it && !it.done) {
        g.fillStyle = c; g.font = '700 20px system-ui,sans-serif'; g.fillText(it.name, x, air ? (it.id % 2 ? 52 : 108) : p.nz < 3480 ? y + 44 : y - 18);
        if (it.req) { g.fillStyle = it.safe ? '#4fd08c' : '#ff7a5c'; g.beginPath(); g.arc(x + 24, y - (air ? 0 : 2), 5, 0, 7); g.fill(); }
        if (st.sel === it) { g.strokeStyle = '#eafcff'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 23, 0, 7); g.stroke(); }
      }
    }
  }
  return { el, sync, labels, radar, remove() { el.remove(); } };
}

// ---------- השלב ----------
const snd = (E, id, v = 0.6) => { try { E.api('audio').play(id, { volume: v }); } catch { /* */ } };
function goUp(M, s, st, E) {
  const P = E.api('player'), U = E.api('ui'), atc = st.atc;
  try { U.fade(true, 250); } catch { /* */ }
  try { if (P.mode() === 'drive') P.exit(true); P.teleport(DOOR.x, DOOR.z - 1.6, 0); } catch { /* */ }
  P.setControlEnabled(false);
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
  st.locked = true;
  atc.start(); st.on = true;
  if (s.v.fog) { try { st.wx = E.api('render').weather(); } catch { st.wx = null; } E.weather('fog', 6); }
  st.shift = createShift({
    atc, cfg: s.cfg, v: s.v, rng: () => E.rng().next(),
    say: (ok) => snd(E, ok ? 'click' : 'notify', ok ? 0.5 : 0.8),
    onTruck: () => { st.go = 0; },
  });
  st.cab = cabMesh(E);
  if (st.gate) { st.gate.userData.dispose(); st.gate = null; }
  st.view = { x: 1750, y: 3, z: 3545, fov: 46 };
  camera(st, E, 0, true);
  try { U.closeBrief(); } catch { /* */ } // כרטיס ההוראות יושב במקום של כרטיסי הטיסות (J מחזיר אותו)
  st.screen = createScreen(st, s);
  st.phase = 'work';
  st.fx = addFx({ frame: () => { const c = E.api('render').camera(); if (st.screen && c) st.screen.labels(c); } });
  try { U.fade(false, 700); } catch { /* */ }
  E.stepChanged(M);
}
// המצלמה בתוך התא: מסתובבת אל המטוס שנבחר, ומתקרבת כמו משקפת כשהוא רחוק
function camera(st, E, dt, first) {
  const P = E.api('player'), it = st.sel, v = st.view;
  let tx = 1750, ty = 3, tz = 3545, fov = 46;
  if (it) {
    if (it.kind === 'truck') { tx = st.tx; ty = 4; tz = st.tz; } else { tx = it.p.x; ty = it.p.y + 3; tz = it.p.z; }
    const d = Math.hypot(tx - CAB.x, tz - CAB.z);
    fov = clamp((Math.atan(62 / d) * 360) / Math.PI, 6.5, 48);
    // רחוק באוויר: מכוונים אל אותו כיוון, 900 מ' מכאן — שהמעבר יהיה חלק
    if (d > 900) { const k = 900 / d; ty = CAB.y + (ty - CAB.y) * k; tx = CAB.x + (tx - CAB.x) * k; tz = CAB.z + (tz - CAB.z) * k; }
  }
  const k = first ? 1 : 1 - Math.exp(-3.2 * dt);
  v.x += (tx - v.x) * k; v.y += (ty - v.y) * k; v.z += (tz - v.z) * k; v.fov += (fov - v.fov) * k;
  // במשקפת, וכל פעם שמביטים אל קו הגישה (מערבה, מעל השדה) — בלי עמודי החלון: שום דבר לא חוצה את התמונה
  const inCab = v.fov > 24 && !(it && it.kind === 'arr' && (it.p.phase === 'approach' || it.p.phase === 'flare' || it.p.phase === 'climb'));
  if (st.cab) st.cab.visible = inCab;
  // ומחוץ לזכוכית: גם מבנה המגדל עצמו (landmarks.js) לא חוצה את התמונה
  const wantR = inCab ? CAB.r : CAB.out;
  st.r = first ? wantR : st.r + (wantR - st.r) * Math.min(1, dt * 6);
  const dx = v.x - CAB.x, dz = v.z - CAB.z, L = Math.hypot(dx, dz) || 1, cx = CAB.x + (dx / L) * st.r, cz = CAB.z + (dz / L) * st.r;
  if (first) P.cameraCut({ x: cx, y: CAB.y, z: cz, lx: v.x, ly: v.y, lz: v.z, fov: v.fov, duration: 9999, then: 'hold', hard: true });
  else if (!P.cameraMove(cx, CAB.y, cz, v.x, v.y, v.z, v.fov)) P.cameraCut({ x: cx, y: CAB.y, z: cz, lx: v.x, ly: v.y, lz: v.z, fov: v.fov, duration: 9999, then: 'hold', hard: true });
}
function truckTick(M, st, E, dt) {
  const T = st.shift.S.truck, V = E.api('vehicles');
  if (!T || !T.on) return;
  if (!st.truck) { st.truck = E.spawnNpc(M, 'apron', { x: TRUCK.x, z: TRUCK.z, heading: 0 }, { driver: 'none' }) || 'none'; st.tx = TRUCK.x; st.tz = TRUCK.z; }
  const v = st.truck !== 'none' ? V.get(st.truck) : null;
  if (T.told) {
    st.go += dt;
    if (v && st.go < 14) V.setControls(st.truck, { throttle: 0.75, brake: 0, steer: 0, handbrake: 0, boost: 0 });
    const off = v ? v.z < TRUCK.z - 46 : st.go > 6;
    if (off || st.go > 14) {
      if (v) { V.setControls(st.truck, { throttle: 0, brake: 1, steer: 0, handbrake: 1, boost: 0 }); if (!off) V.teleport(st.truck, { x: TRUCK.x, z: TRUCK.z - 48, heading: 0 }); }
      st.shift.truckClear();
    }
  }
  if (v) { st.tx = v.x; st.tz = v.z; } else if (T.told) st.tz = TRUCK.z - st.go * 7;
}
function selectTick(M, s, st, E) {
  const I = E.input, list = st.shift.active();
  if (!st.sel || st.sel.done) st.sel = null;
  // הבחירה עוברת לבד רק כשאין מה לעשות בטיסה הנוכחית
  const ask = (it) => it.req && it.hold <= 0;
  if (!st.sel || (!st.sel.req && list.some(ask))) st.sel = list.find((it) => it.req === 'truck') || list.find((it) => ask(it) && it.tag) || list.find(ask) || st.sel || list[0] || null;
  if (!st.sel) return;
  let i = list.indexOf(st.sel);
  if (I.pressed('up') || I.pressed('down')) { i = (i + (I.pressed('down') ? 1 : -1) + list.length) % list.length; st.sel = list[i]; snd(E, 'click', 0.3); }
  const it = st.sel;
  if (it.req && it.opts.length > 1 && (I.pressed('left') || I.pressed('right'))) { it.sel = (it.sel + (I.pressed('left') ? 1 : -1) + it.opts.length) % it.opts.length; snd(E, 'click', 0.3); }
  if (I.pressed('use') || st.fire) { if (I.pressed('use')) I.consume('use'); st.fire = false; fire(M, st, E); }
}
function fire(M, st, E) {
  const it = st.sel;
  if (!it || !it.req) return false;
  st.shift.command(it, it.opts[it.sel]);
  E.stepChanged(M);
  return true;
}

const tower_shift = {
  enter(M, s, st, E) {
    LIVE = { M, s, st, E };
    st.phase = 'go'; st.req = null; st.cfg = s.cfg; st.atc = atcOf(E); st.tx = TRUCK.x; st.tz = TRUCK.z; st.go = 0; st.ui = 0; st.rt = 0; st.endT = 0;
    if (st.atc) st.gate = gateMesh(E);
  },
  tick(M, s, st, E, dt) {
    if (!st.atc) { E.notify('המגדל סגור כרגע — נסו שוב בעוד רגע', { kind: 'warn' }); return { fail: 'none' }; }
    const p = E.pos();
    if (st.phase === 'go') {
      const near = D(p, DOOR) < 40;
      if (near !== st.near) { st.near = near; E.stepChanged(M); }
      if (p.mode === 'foot' && Math.abs(p.x - DOOR.x) < 1.3 && Math.abs(p.z - DOOR.z) < 1.1) goUp(M, s, st, E);
      return null;
    }
    const sh = st.shift;
    sh.step(dt);
    E.lockMark(true); // נעול בכוונה, ומתקדם
    { const P = E.api('player'); if (P.controlEnabled()) P.setControlEnabled(false); }
    truckTick(M, st, E, dt);
    selectTick(M, s, st, E);
    camera(st, E, dt, false);
    const n = sh.active().filter((it) => it.req).length;
    if (n > (st.nReq || 0)) snd(E, 'ding', 0.45);
    if (n !== st.nReq) { st.nReq = n; E.stepChanged(M); }
    if ((st.ui -= dt) <= 0 && st.screen) { st.ui = 0.1; st.screen.sync(); }
    if ((st.rt -= dt) <= 0 && st.screen) { st.rt = 0.125; st.screen.radar(sh.S.t); }
    if (sh.S.near >= s.cfg.maxNear) return { fail: 'incidents' };
    if (sh.S.miss >= 8) return { fail: 'asleep' };
    if (sh.S.done || sh.S.t > s.v.time + 240) {
      if (!st.endT) E.flash('סוף המשמרת', 1800);
      if ((st.endT += dt) > 3) return finish(s, st, E);
    }
    return null;
  },
  wantsInteract: (M, s, st) => st.phase === 'work',
  interact(M, s, st, E) { return st.phase === 'work' ? fire(M, st, E) : false; },
  target(M, s, st) { return st.phase === 'go' ? { ...DOOR, radius: st.near ? 1.5 : 18, label: 'מגדל הפיקוח' } : null; },
  objective(M, s, st) {
    if (st.phase === 'go') return st.near ? 'היכנס ברגל בשער הכחול — מגדל הפיקוח' : 'סע למגדל הפיקוח, ליד החניון של הטרמינל';
    if (st.shift.S.done) return 'סוף המשמרת';
    const n = st.nReq || 0;
    return n ? `${n === 1 ? 'טיסה אחת מחכה' : n + ' טיסות מחכות'} להוראה · ↑↓ טיסה · ←→ הוראה · F — אשר` : 'עקוב אחרי המטוסים — הבקשה הבאה בדרך';
  },
  timeLeft: () => null,
  exit(M, s, st, E) {
    LIVE = null;
    if (st.fx) { removeFx(st.fx); st.fx = null; }
    if (st.screen) { st.screen.remove(); st.screen = null; }
    if (st.gate) { st.gate.userData.dispose(); st.gate = null; }
    if (st.cab) { st.cab.userData.dispose(); st.cab = null; }
    if (!st.on) return;
    st.on = false; st.locked = false; E.lockMark(false);
    try { st.atc.stop(); } catch { /* */ }
    if (s.v.fog) E.weather(st.wx || 'clear', 8);
    const P = E.api('player'), U = E.api('ui');
    try { U.fade(true, 200); } catch { /* */ }
    try { P.cameraCut(null, { jump: true }); } catch { /* */ }
    P.setControlEnabled(true);
    try { U.fade(false, 600); } catch { /* */ }
  },
};
function finish(s, st, E) {
  const S = st.shift.S;
  const dmg = clamp(S.near * 12 + S.wrong * 5 + S.miss * 5, 0, 100);
  st.result = { timeLeft: 0, time: 1, dmg };
  if (S.money > 0) E.api('economy').add(S.money, 'job:tower:bonus');
  E.notify(`${S.good} אישורים · ${S.near ? S.near + ' כמעט אירוע' : 'בלי אף אירוע'}${S.miss ? ` · ${S.miss} חיכו יותר מדי` : ''} · ${S.money >= 0 ? 'בונוס' : 'קנסות'} ₪${Math.abs(S.money)}`, { kind: S.near ? 'warn' : 'ok', ms: 5500, urgent: true });
  E.emit('tower:done', { mode: s.mode, good: S.good, near: S.near, wrong: S.wrong, miss: S.miss, money: S.money, flights: st.shift.flightsDone() });
  return 'done';
}

export default {
  id: 'tower', name: 'מגדל הפיקוח', after: 'm12', lic: null, giver: 'rivi', icon: 'pin', color: '#5cd6be',
  desc: 'מסלול אחד, הרבה מטוסים, ואתה אומר מי קודם.',
  depot: { x: 2250, z: 3392.5, r: 13, name: 'מגדל הפיקוח', sub: 'להתחיל משמרת' },
  data: 'jobs/tower.json',
  quote: [{ distance: 1, timeLimit: 330 }, { distance: 1, timeLimit: 330 }],
  variants: [{ id: 'landing', name: 'סדר נחיתות' }, { id: 'taxi', name: 'הסעה ודחיפה' }, { id: 'special', name: 'ערפל' }],
  makeJob,
  handlers: { tower_shift },
  // לבדיקות (missions.careers())
  debug: () => (LIVE ? { phase: LIVE.st.phase, mode: LIVE.s.mode, shift: LIVE.st.shift || null, sel: LIVE.st.sel || null, st: LIVE.st, door: DOOR } : null),
};
