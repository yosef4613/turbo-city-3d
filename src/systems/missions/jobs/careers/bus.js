// נהג אוטובוס (r5-careers). רישיון LIC-05. נוהגים באוטובוס האמיתי (vehicles 'bus') על הקווים והתחנות של world.bus.loops.
// מהמשחק הקודם: 039 M-BUS-01 (קו 1 מלא), 040 updateBusDriverMission + 026 exchangeBusPassengers (עולים ויורדים בכל תחנה, +18 לנוסע,
//   ‎−80 להתנגשות עד 400), 026 p560 (שתי דלתות נפתחות בצד המדרכה, היורדים יוצאים אחד־אחד ואז העולים נכנסים, ורק אז נוסעים),
//   055 M-G2-SHUTTLE (שאטל לטרמינל). חדש: לוח זמנים, נוחות לפי הנהיגה, ספירת ילדים, מזוודות, קו מהיר עם פעמון.
// המצבים: line — חמש תחנות בקו · school — הסעת תלמוד תורה: סופרים, ומחכים לילד שרץ · airport — שאטל עם מזוודות (F מעמיס) ·
//   express — עוצרים רק כשמישהו מחכה או כשצלצלו.
// השלב (bus_run): st.phase = drive → (F) open → board → [bags] → ready → (F) close → drive … → end.
// האנשים: crowd.js — אותה דמות של הולכי הרגל; כולם יחד 1–2 קריאות ציור. ליד התחנה מפנים את מי שעמד שם (peds.keepClear).
import * as THREE from 'three';
import { addFx, removeFx, groundY, angDiff, clamp, ease, textSign, sceneGroup } from '../fx.js';
import { expectedPay } from '../common.js';
import { loadPeople, createCrowd, paintedGeo, paintMat } from './crowd.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const W2 = 1.275;                           // חצי רוחב האוטובוס
const DOORS = [-5.15, -0.2, 3.8];           // מרכזי הדלתות (מקומי, z) — trim.js glassZones().busDoors
const FLOOR = 0.38, SEAT_Y = 0.85;          // רצפה ומושב (mesh_cabin.js busRows)
const HOLD_Z = -1.85;                       // תא המטען: בין הגלגל הקדמי לדלת האמצעית
const PASS = 12;                            // מ' אחרי התחנה — עברנו אותה
const DEF = { fare: 8, perPassenger: 18, hit: 80, hitMax: 400, lateMax: 60, missed: 40, kidLeft: 60, closeStop: 5, strikes: 3, speed: 8.2, dwell: 24, giveUp: 200, variants: {}, say: {} };

// ---------- התוכנית: אילו תחנות, וכמה עולים ויורדים ----------
const street = (n) => String(n || '').split('—').pop().trim();
function loopsOf(E) { const w = E.api('world').data(); return ((w && w.bus && w.bus.loops) || []).filter((l) => (l.stops || []).length > 6); }
/** תחנה עם כיוון נכון: תחנות הטרמינל שמורות בנתונים עם כיוון היציאה מהן, לא עם כיוון השדרה */
const fixStop = (s) => ({ id: s.id, name: street(s.name), x: s.x, z: s.z, heading: s.id === 'bus_2_term_in' ? Math.PI : s.id === 'bus_2_term_out' ? 0 : s.heading });
function planRoute(J, mode, n) {
  const loops = loopsOf(J.E), here = J.here;
  if (mode === 'airport') {
    const L = loops.find((l) => l.stops.some((s) => s.id === 'bus_2_term_in'));
    const by = (id) => L && L.stops.find((s) => s.id === id);
    const list = L ? ['bus_2_s3', 'bus_2_s4', 'bus_2_term_in', 'bus_2_term_out', 'bus_2_s11'].map(by).filter(Boolean).map(fixStop) : [];
    if (list.length >= 4) { for (const s of list) if (/term_in/.test(s.id)) s.name = 'הטרמינל — הורדה'; else if (/term_out/.test(s.id)) s.name = 'הטרמינל — איסוף'; return { line: 'שאטל', name: 'שאטל לשדה התעופה', stops: list }; }
  }
  // הקו שהתחנה שלו הכי קרובה לשחקן (עם מעט אקראיות — שלא תמיד אותו קו), ומשם ברצף
  // (לא תחנות על הטבעת: כביש מהיר עם מעקה בין האוטובוס למדרכה)
  let best = null;
  const net = J.E.env().net, city = (s) => { const q = net.count ? net.nearest(s.x, s.z, { maxDist: 25 }) : null; return !q || (q.cls !== 'highway' && !q.bridge); };
  for (const l of loops) {
    const st = l.stops.filter((s) => !/_term_/.test(s.id) && city(s));
    for (let i = 0; i < st.length; i++) {
      // רצף שבו כל תחנה במרחק נסיעה סביר מהקודמת
      let far = 0; for (let k = 1; k < n; k++) far = Math.max(far, D(st[(i + k - 1) % st.length], st[(i + k) % st.length]));
      const d = D(st[i], here) + J.E.rng().next() * 260 + Math.max(0, far - 700) * 3;
      if (!best || d < best.d) best = { d, l, st, i };
    }
  }
  if (!best) return null;
  const list = [];
  for (let k = 0; k < Math.min(n, best.st.length); k++) list.push(fixStop(best.st[(best.i + k) % best.st.length]));
  const no = (/(\d+)/.exec(best.l.name) || [0, '1'])[1];
  return { line: mode === 'express' ? no + 'מ' : no, name: String(best.l.name).split('—').pop().trim(), stops: list };
}
function makeRunners(J, mode, stops) {
  const r = () => J.E.rng().next(), n = stops.length;
  const people = []; // {from, to, kind, bag, elder, late}
  const ride = (from, to, o = {}) => people.push({ from, to, ...o });
  if (mode === 'school') {
    const late = Math.floor(r() * (n - 1));
    for (let i = 0; i < n - 1; i++) { const c = 3 + Math.floor(r() * 2); for (let k = 0; k < c; k++) ride(i, n - 1, { kind: 'kid', late: i === late && k === c - 1 }); }
  } else if (mode === 'airport') {
    for (const i of [0, 1]) for (let k = 0; k < 3; k++) ride(i, 2, { bag: true, late: false });
    for (let k = 0; k < 3; k++) ride(3, 4, { bag: true });
  } else if (mode === 'express') {
    // בערך חצי מהתחנות ריקות. לפחות שלוש תחנות שצריך לעצור בהן ושתיים שמדלגים עליהן
    const busy = []; for (let i = 1; i < n - 1; i++) busy.push(i);
    for (let i = busy.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [busy[i], busy[j]] = [busy[j], busy[i]]; }
    const on = [0, ...busy.slice(0, 2)].sort((a, b) => a - b), exits = [...on.slice(1), busy[2], n - 1];
    for (const i of on) for (let k = 0, c = 2 + Math.floor(r() * 2); k < c; k++) { const to = exits.filter((e) => e > i); ride(i, to[Math.floor(r() * to.length)]); }
  } else {
    for (let i = 0; i < n - 1; i++) { const c = 2 + Math.floor(r() * 3); for (let k = 0; k < c; k++) ride(i, i + 1 + Math.floor(r() * (n - 1 - i))); }
    const eld = people.find((p) => p.from === 1 + Math.floor(r() * 2)); if (eld) { eld.kind = 'old'; eld.elder = true; }
  }
  return people;
}

function makeJob(J) {
  const mode = J.v.id, cfg = { ...DEF, ...(J.data || {}) }, V = (cfg.variants || {})[mode] || {};
  const plan = planRoute(J, mode, V.stops || 5);
  if (!plan || plan.stops.length < 3) return null;
  let dist = 0;
  for (let i = 1; i < plan.stops.length; i++) dist += D(plan.stops[i - 1], plan.stops[i]) * 1.25;
  const time = Math.round((dist / cfg.speed + plan.stops.length * cfg.dwell + 40) / 10) * 10;
  const intros = V.intro || [], intro = intros.length ? intros[Math.floor(J.E.rng().next() * intros.length)] : [];
  return {
    ...J.base, start: {}, intro: { kind: 'call', lines: intro },
    summary: `קו ${plan.line} · ${plan.stops.length} תחנות · מסיימים ב${plan.stops[plan.stops.length - 1].name}`,
    steps: [{ id: 'job.bus.s1', type: 'bus_run', vehicle: 'bus_city', mode, line: plan.line, route: plan.name, stops: plan.stops, people: makeRunners(J, mode, plan.stops), cfg, objective: `קו ${plan.line} — ${plan.name}` }],
    reward: { money: expectedPay(J.E, 'bus', { distance: Math.round(dist), timeLimit: time, smooth: 1 }, 700) },
    quote: { distance: Math.round(dist), timeLimit: time },
    done: [{ do: 'call', lines: V.done || [] }], fail: { kind: 'call', lines: V.fail || [] },
  };
}

// ---------- התחנה: שפת המדרכה, מקום העצירה, ומקומות ההמתנה ----------
function dockOf(E, s) {
  if (s.dock) return s.dock;
  const C = E.api('city'), f = { x: Math.sin(s.heading), z: -Math.cos(s.heading) }, r = { x: Math.cos(s.heading), z: Math.sin(s.heading) };
  const road = (o) => { try { return !!C.onRoad(s.x + r.x * o, s.z + r.z * o); } catch { return o < 0; } };
  let curb = 0, seen = false;
  for (let o = -5; o <= 7; o += 0.2) { if (road(o)) seen = true; else if (seen) { curb = o; break; } }
  const lat = curb - W2 - 0.4, at = { x: s.x + r.x * lat - f.x * 5.15, z: s.z + r.z * lat - f.z * 5.15 };
  s.dock = { f, r, curb, x: at.x, z: at.z, heading: s.heading, pt: (along, side) => ({ x: s.x + f.x * along + r.x * (curb + side), z: s.z + f.z * along + r.z * (curb + side) }) };
  return s.dock;
}
/** מצב האוטובוס מול התחנה: along — כמה מ' עוד קדימה (‎+ = צריך להתקדם), gap — הרווח מהמדרכה, turn — ההפרש בכיוון */
function relTo(dk, s, v, out) {
  const dx = v.x - s.x, dz = v.z - s.z;
  out.along = -5.15 - (dx * dk.f.x + dz * dk.f.z);
  out.gap = dk.curb - (dx * dk.r.x + dz * dk.r.z) - W2;
  out.turn = Math.abs(angDiff(v.heading, dk.heading));
  return out;
}

// ---------- מה שמצויר על האוטובוס: דלתות פתוחות, תא המטען, מזוודות ושלט הקו ----------
function busGear(E, st, s) {
  const g = sceneGroup(E, 'bus-gear');
  g.matrixAutoUpdate = false;
  const own = [];
  // הפתח: רקע חשוך עם מדרגה מוארת ומוטות אחיזה (הדלת עצמה מצוירת במרכב, ולכן הפתח מכסה אותה)
  const hole = (z, w, y0, y1, inner) => [[0.03, y1 - y0, w, W2 + 0.012, (y0 + y1) / 2, z, inner], [0.05, 0.05, w, W2 + 0.03, y0, z, '#f2c230'], [0.05, 0.05, w, W2 + 0.03, y1, z, '#2a2d31']];
  const doorParts = [];
  for (const z of DOORS) {
    doorParts.push(...hole(z, 1.2, 0.36, 2.5, '#20242a'));
    doorParts.push([0.02, 0.5, 1.1, W2 + 0.03, 0.66, z, '#5a6068'], [0.02, 1.15, 0.05, W2 + 0.045, 1.5, z - 0.3, '#e3b21c'], [0.02, 1.15, 0.05, W2 + 0.045, 1.5, z + 0.3, '#e3b21c'], [0.02, 0.16, 1.1, W2 + 0.03, 2.36, z, '#cfd8d4']);
  }
  const mk = (parts, name) => { const geo = paintedGeo(parts), m = new THREE.Mesh(geo, paintMat()); m.name = name; m.castShadow = false; m.visible = false; own.push(geo); g.add(m); return m; };
  const holes = mk(doorParts, 'bus-doorway');
  // שש כנפיים: מסגרת כהה עם חלון; הציר בקצה הפתח
  const leafGeo = paintedGeo([[0.05, 2.1, 0.06, 0, 1.43, 0.03, '#2b2f34'], [0.05, 2.1, 0.06, 0, 1.43, 0.55, '#2b2f34'], [0.05, 0.12, 0.58, 0, 0.44, 0.29, '#2b2f34'], [0.05, 0.12, 0.58, 0, 2.42, 0.29, '#2b2f34'], [0.03, 1.86, 0.48, 0, 1.43, 0.29, '#8fb2c4'], [0.06, 0.05, 0.4, 0, 1.2, 0.29, '#d8dcdf']]);
  own.push(leafGeo);
  const leaves = new THREE.InstancedMesh(leafGeo, paintMat(), 6);
  leaves.name = 'bus-leaves'; leaves.frustumCulled = false; leaves.visible = false; leaves.castShadow = false; g.add(leaves);
  const hold = s.mode === 'airport' ? mk([...hole(HOLD_Z, 1.7, 0.36, 0.98, '#15181c'), [0.9, 0.05, 1.7, W2 + 0.45, 1.06, HOLD_Z, '#e9ecec', 0, 0]], 'bus-hold') : null;
  let bags = null;
  if (s.mode === 'airport') {
    const bg = paintedGeo([[0.26, 0.6, 0.42, 0, 0.36, 0, '#ffffff'], [0.27, 0.03, 0.43, 0, 0.24, 0, '#c9c9c9'], [0.27, 0.03, 0.43, 0, 0.48, 0, '#c9c9c9'], [0.03, 0.34, 0.03, 0, 0.82, -0.12, '#555555'], [0.03, 0.34, 0.03, 0, 0.82, 0.12, '#555555'], [0.05, 0.04, 0.28, 0, 0.99, 0, '#222222'], [0.2, 0.07, 0.07, 0, 0.04, 0.15, '#1a1a1a'], [0.2, 0.07, 0.07, 0, 0.04, -0.15, '#1a1a1a']]);
    own.push(bg);
    bags = new THREE.InstancedMesh(bg, paintMat(), 12); bags.count = 0; bags.frustumCulled = false; bags.name = 'bus-bags'; bags.castShadow = false;
    E.api('render').add(bags);
  }
  const sign = textSign([`${s.line} · ${s.stops[s.stops.length - 1].name}`], { w: 1.75, h: 0.3, bg: '#101214', fg: '#ffb52e' });
  sign.position.set(0, 2.78, -6.04); sign.rotation.y = Math.PI; g.add(sign);
  const side = textSign([`קו ${s.line}`], { w: 0.9, h: 0.3, bg: '#101214', fg: '#ffb52e' });
  side.position.set(W2 + 0.02, 2.62, -3.95); side.rotation.y = Math.PI / 2; g.add(side);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3(), bc = new THREE.Color();
  let open = 0, holdA = 0;
  const BAG = [0x8a2b2b, 0x24466e, 0x2f6b4a, 0x3a3d44, 0xb0852c, 0x5b3d72];
  return {
    group: g,
    frame(dt, obj, want, holdWant, bagList) {
      if (obj) { g.matrix.compose(obj.position, obj.quaternion, one); g.matrixWorldNeedsUpdate = true; }
      open = clamp(open + (want ? dt : -dt) / 0.7, 0, 1);
      holes.visible = leaves.visible = open > 0.02;
      if (leaves.visible) {
        const a = ease(open) * 1.5;
        for (let i = 0; i < 6; i++) {
          const z = DOORS[i >> 1], s2 = i & 1 ? 1 : -1; // כנף קדמית / אחורית
          q.setFromAxisAngle(up, s2 < 0 ? a : Math.PI - a);
          leaves.setMatrixAt(i, m.compose(p.set(W2 + 0.05, 0, z + s2 * 0.6), q, one));
        }
        leaves.instanceMatrix.needsUpdate = true;
      }
      if (hold) { holdA = clamp(holdA + (holdWant ? dt : -dt) / 0.6, 0, 1); hold.visible = holdA > 0.05; }
      if (bags) {
        let k = 0;
        for (const b of bagList) {
          if (b.gone || k >= 12) continue;
          bags.setMatrixAt(k, m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.yaw || 0), sc.setScalar(b.s ?? 1)));
          bags.setColorAt(k++, bc.setHex(BAG[b.c % BAG.length]));
        }
        bags.count = k; bags.visible = k > 0;
        if (k) { bags.instanceMatrix.needsUpdate = true; bags.instanceColor.needsUpdate = true; }
      }
    },
    openness: () => open,
    dispose() { if (bags) { const R = E.api('render'); if (R.remove) R.remove(bags); bags.removeFromParent(); bags.dispose(); } leaves.dispose(); for (const x of own) x.dispose(); g.userData.dispose(); },
  };
}

// ---------- מושבים ----------
const SEATS = (() => {
  const out = [], hw = 1.13, inDoor = (d) => DOORS.some((z) => d > z + 6 - 0.6 - 0.45 && d < z + 6 + 0.6 + 0.25);
  for (let d = 2.3; d < 11.1; d += 0.8) for (const s of [1, -1]) {
    if (s > 0 && inDoor(d)) continue;
    if (s < 0 && d > 5.1 && d < 6.5) continue;
    out.push({ x: s * (hw - 0.22), z: d - 6 + 0.04, u: null }, { x: s * (hw - 0.67), z: d - 6 + 0.04, u: null });
  }
  return out;
})();

// ---------- לוח הנהג (DOM) ----------
function createPanel(s) {
  if (typeof document === 'undefined' || !document.body) return null;
  if (!document.getElementById('tc-bus-css')) {
    const css = document.createElement('style');
    css.id = 'tc-bus-css';
    css.textContent = `
.tc-bus{position:fixed;left:14px;top:114px;z-index:20;direction:rtl;width:236px;padding:11px 14px 10px;border-radius:14px;
 background:linear-gradient(170deg,rgba(14,32,38,.94),rgba(8,14,18,.92));border:1px solid rgba(64,196,190,.5);box-shadow:0 6px 22px rgba(0,0,0,.45);
 color:#eef6f5;font:600 13px/1.4 var(--tc-font,system-ui,sans-serif);pointer-events:none}
.tc-bus .hd{display:flex;align-items:center;gap:9px}
.tc-bus .hd b{background:#ffb52e;color:#14161a;border-radius:7px;padding:1px 9px;font-size:17px}
.tc-bus .hd span{font-size:12.5px;color:#bfe3e0}
.tc-bus .ln{display:flex;align-items:center;margin:9px 2px 8px;direction:rtl}
.tc-bus .ln i{width:11px;height:11px;border-radius:50%;border:2px solid #4aa8a3;box-sizing:border-box;flex:none}
.tc-bus .ln i.ok{background:#4fd08c;border-color:#4fd08c}.tc-bus .ln i.bad{background:#ff7a5c;border-color:#ff7a5c}
.tc-bus .ln i.now{background:#ffb52e;border-color:#ffb52e;box-shadow:0 0 0 4px rgba(255,181,46,.25)}
.tc-bus .ln u{flex:1;height:2px;background:#33666a;text-decoration:none}
.tc-bus .nx{font-size:14.5px;color:#fff}.tc-bus .nx small{display:block;font-size:11.5px;color:#a9cfcd;font-weight:500}
.tc-bus .r{display:flex;justify-content:space-between;gap:8px;margin-top:5px;font-size:12.5px;color:#cfe2e0}
.tc-bus .r em{font-style:normal;color:#fff;font-variant-numeric:tabular-nums}
.tc-bus .tm em.late{color:#ff9d7d}.tc-bus .tm em.good{color:#7ee2a8}
.tc-bus .bar{height:7px;border-radius:4px;background:#21383c;overflow:hidden;margin-top:4px}.tc-bus .bar p{margin:0;height:100%;width:100%;background:#4fd08c;transform-origin:right}
.tc-bus .bell{display:none;margin-top:7px;background:#c8352b;color:#fff;border-radius:7px;text-align:center;padding:2px 0;font-size:13px}
.tc-bus.ring .bell{display:block}
.tc-bus .say{margin-top:7px;padding:6px 9px;border-radius:12px 12px 12px 4px;background:rgba(255,255,255,.1);font-weight:500;font-size:12.5px}.tc-bus .say:empty{display:none}
.tc-bus.hit{border-color:#ff6a4a;box-shadow:0 0 0 2px rgba(255,106,74,.45)}`;
    document.head.appendChild(css);
  }
  const el = document.createElement('div');
  el.className = 'tc-bus';
  el.innerHTML = `<div class="hd"><b></b><span></span></div><div class="ln">${s.stops.map((_, i) => (i ? '<u></u>' : '') + '<i></i>').join('')}</div><div class="nx"></div>`
    + '<div class="r tm"><span>לוח הזמנים</span><em></em></div><div class="r pp"><span>באוטובוס</span><em></em></div><div class="r mn"><span>קופה</span><em></em></div>'
    + '<div class="r"><span>נוחות הנוסעים</span></div><div class="bar"><p></p></div><div class="bell">עצור</div><div class="say"></div>';
  document.body.appendChild(el);
  const q = (x) => el.querySelector(x), dots = [...el.querySelectorAll('.ln i')];
  q('.hd b').textContent = s.line; q('.hd span').textContent = s.route;
  if (s.mode === 'school') q('.pp span').textContent = 'ילדים באוטובוס';
  const P = { nx: q('.nx'), tm: q('.tm em'), pp: q('.pp em'), mn: q('.mn em'), bar: q('.bar p'), say: q('.say') };
  const last = {};
  const put = (k, v, prop = 'textContent') => { const key = k + prop; if (last[key] !== v) { last[key] = v; P[k][prop] = v; } };
  let hitT = 0;
  return {
    el, put,
    set(o) {
      put('nx', o.next, 'innerHTML'); put('tm', o.time); put('tm', o.late ? 'late' : 'good', 'className'); put('pp', o.people); put('mn', o.money); put('say', o.say);
      const c = Math.round(o.comfort) / 100;
      if (last.c !== c) { last.c = c; P.bar.style.transform = `scaleX(${c})`; P.bar.style.background = c > 0.7 ? '#4fd08c' : c > 0.4 ? '#ffb52e' : '#ff6a4a'; }
      if (last.b !== o.bell) { last.b = o.bell; el.classList.toggle('ring', !!o.bell); }
      const key = o.i + '|' + o.marks.join();
      if (last.d !== key) { last.d = key; dots.forEach((d, i) => { d.className = o.marks[i] || (i === o.i ? 'now' : ''); }); }
      if (o.pulse) { hitT = 0.7; el.classList.add('hit'); } else if (hitT > 0 && (hitT -= o.dt) <= 0) el.classList.remove('hit');
    },
    remove() { el.remove(); },
  };
}

// ---------- עזרים לשלב ----------
const snd = (E, id, v = 0.7) => { try { E.api('audio').play(id, { volume: v }); } catch { /* */ } };
function pickSay(st, arr) { return arr && arr.length ? arr[Math.floor(st.r() * arr.length) % arr.length] : ''; }
function bubble(st, text, sec = 3.4) { if (text) { st.say = text; st.sayT = sec; } }
function mulberry(a) { return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const stopNow = (s, st) => s.stops[st.i];
const waitingAt = (st, i) => st.pax.filter((p) => p.from === i && p.state === 'wait');
const leavingAt = (st, i) => st.pax.filter((p) => p.to === i && p.state === 'ride');
const aboard = (st) => { let n = 0; for (const p of st.pax) if (p.state === 'ride' || p.state === 'in') n++; return n; };
const needStop = (s, st) => st.i === s.stops.length - 1 || waitingAt(st, st.i).length > 0 || leavingAt(st, st.i).length > 0;
function fineP(E, st, n, text) { st.fines += n; E.notify(`${text} · ‎−₪${n}`, { kind: 'warn', ms: 3600, urgent: true }); st.pulse = true; }
function strike(E, st, text, n) { st.strikes++; fineP(E, st, n, text + (st.strikes < st.cfg.strikes ? ` (תלונה ${st.strikes} מתוך ${st.cfg.strikes})` : '')); }

function lookFor(st, P) {
  const M = st.M, kind = P.kind || (st.r() < 0.68 ? 'man' : 'teen');
  const L = M.makeLook(1 + Math.floor(st.r() * 1e6), false, kind);
  L.flags &= ~(M.F.CART | M.F.UMB);
  if (kind === 'kid') { L.flags |= M.F.PACK; L.flags &= ~(M.F.BAG | M.F.SHOPBAG); }
  if (P.bag) L.flags &= ~(M.F.BAG | M.F.SHOPBAG | M.F.PACK);
  return L;
}
// הממתינים בתחנה הנוכחית והבאה — מוצבים כשעוד רחוקים
function placeWaiters(E, s, st, i) {
  const stop = s.stops[i];
  if (!stop || st.placed.has(i) || !st.crowd) return;
  st.placed.add(i);
  const dk = dockOf(E, stop);
  let k = 0;
  for (const P of st.pax) {
    if (P.from !== i) continue;
    const row = k % 2, along = P.late ? -34 : -0.9 - (k >> 1) * 0.95 - row * 0.4, q = dk.pt(along, P.late ? 1.6 : 1.15 + row * 0.8);
    P.p = st.crowd.add(lookFor(st, P), q.x, groundY(E, q.x, q.z), q.z, Math.atan2(-dk.r.x, -dk.r.z) + (st.r() - 0.5) * 0.5);
    if (P.elder) P.p.v = 0.8; else if (P.kind === 'kid') P.p.v = 1.5;
    if (P.late) { P.p.hide = true; P.p.v = 3.3; }
    if (P.bag) { const b = dk.pt(along - 0.1, 0.62 + row * 0.8); P.b = { x: b.x, y: groundY(E, b.x, b.z), z: b.z, yaw: Math.atan2(-dk.r.x, -dk.r.z), c: st.bags.length, state: 'curb', owner: P }; st.bags.push(P.b); }
    k++;
  }
}
const toLocal = (v, x, z) => { const s = Math.sin(v.heading), c = Math.cos(v.heading), dx = x - v.x, dz = z - v.z; return { x: dx * c + dz * s, z: -dx * s + dz * c }; };
const toWorld = (v, lx, lz) => { const s = Math.sin(v.heading), c = Math.cos(v.heading); return { x: v.x + lx * c - lz * s, z: v.z + lx * s + lz * c }; };
function getOn(p, v) { const q = toLocal(v, p.x, p.z); p.x = q.x; p.z = q.z; p.y = 0.05; p.yaw = p.yaw + v.heading; p.want = p.yaw; p.on = true; }
function getOff(E, p, v) { const q = toWorld(v, p.x, p.z); p.x = q.x; p.z = q.z; p.y = groundY(E, q.x, q.z); p.yaw -= v.heading; p.want = p.yaw; p.on = false; }
function takeSeat(st, P) {
  const free = SEATS.map((q, i) => i).filter((i) => !st.seats[i]);
  if (!free.length) return { x: 0, z: 0 };
  const i = P.elder ? free[0] : free[Math.floor(st.r() * free.length)];
  st.seats[i] = P; P.seat = i;
  return SEATS[i];
}

// ---------- עולים ויורדים (צעד אחד לכל נוסע) ----------
function stepPeople(E, s, st, v, dt) {
  const C = st.crowd, stop = stopNow(s, st), dk = stop && dockOf(E, stop);
  const open = st.doorsOpen && st.doorT > 0.6;
  let doorBusy = false;
  for (const P of st.pax) {
    const p = P.p;
    if (!p) continue;
    if (P.state === 'wait') {
      if (P.late && p.hide) { if (P.from === st.i && st.doorsOpen && st.boardT > 2.2) { p.hide = false; st.runner = P; bubble(st, st.cfg.say.runner, 4); E.flash(st.cfg.say.runner, 2200); } else continue; }
      if (P.from !== st.i || !open) { C.rest(p, dt); p.pose = P.from === st.i && !P.late && st.wave && P.waver ? 4 : 0; if (P.late && !p.hide && !p.path) p.path = [dk.pt(-1, 1.1)], p.pi = 0; if (P.late && p.path) C.walk(p, dt); continue; }
      // הדלתות פתוחות: אחד־אחד אל הדלת הקדמית, אחרי שהיורדים יצאו
      if (st.outN > 0 || (st.gateT > 0 && !P.late)) { C.rest(p, dt); if (P.late && p.path) C.walk(p, dt); continue; }
      st.gateT = P.elder ? 2.4 : 1.05;
      p.pose = 0;
      const d0 = toWorld(v, W2 + 0.75, DOORS[0]), d1 = toWorld(v, W2 - 0.1, DOORS[0]);
      p.path = [{ x: d0.x, z: d0.z }, { x: d1.x, z: d1.z }]; p.pi = 0;
      P.state = 'go';
    } else if (P.state === 'go') {
      if (!st.doorsOpen && !p.on) { P.state = 'wait'; const q = dk.pt(-1.5 - st.r() * 2, 1.4); p.path = null; p.x = q.x; p.z = q.z; continue; } // סגרו לו את הדלת
      doorBusy = true;
      if (C.walk(p, dt)) {
        getOn(p, v);
        const seat = takeSeat(st, P);
        p.path = [{ x: 0.75, y: 0.22, z: DOORS[0] }, { x: 0.05, y: FLOOR, z: DOORS[0] + 0.25 }, { x: 0.05, y: FLOOR, z: seat.z }, { x: seat.x, y: FLOOR, z: seat.z }]; p.pi = 0;
        P.state = 'in';
      } else { const gy = groundY(E, p.x, p.z); p.y += (gy - p.y) * Math.min(1, dt * 10); }
    } else if (P.state === 'in') {
      const was = p.pi;
      const there = C.walk(p, dt);
      if (!P.paid && (was < 2 && p.pi >= 2 || there)) {
        P.paid = true; st.served++;
        if (P.kind !== 'kid') { st.cash += st.cfg.fare; snd(E, 'coin', 0.5); } else { st.kids++; snd(E, 'ding', 0.35); }
        if (st.r() < 0.4) bubble(st, pickSay(st, P.kind === 'kid' ? st.cfg.say.kids : P.bag ? st.cfg.say.air : st.cfg.say.board));
        E.stepChanged(st.m);
      }
      if (P.elder && !P.fell && Math.abs(v.speed || 0) > 1.7) { P.fell = true; st.comfort = Math.max(0, st.comfort - 14); fineP(E, st, 30, st.cfg.say.elderFell); }
      if (there) { P.state = 'ride'; p.pose = 1; p.amp = 0; p.yaw = Math.PI; p.y = SEAT_Y - p.L.hip * (p.L.h / 1.75); }
    } else if (P.state === 'ride') {
      if (P.to !== st.i || !open || st.i === P.from) { p.head = Math.sin(M_T.t * 0.4 + p.ph) * 0.3; continue; }
      if (st.offT > 0) continue;
      st.offT = 0.8;
      const dz = p.z > 1.8 ? DOORS[2] : DOORS[1];
      if (P.seat != null) { st.seats[P.seat] = null; P.seat = null; }
      p.pose = 0; p.y = FLOOR;
      p.path = [{ x: 0.05, y: FLOOR, z: p.z }, { x: 0.05, y: FLOOR, z: dz }, { x: W2 + 0.1, y: 0.2, z: dz }]; p.pi = 0; p.v = P.elder ? 0.9 : 1.6;
      P.state = 'out';
    } else if (P.state === 'out') {
      if (C.walk(p, dt)) {
        getOff(E, p, v);
        P.state = 'left'; P.t = 0; st.off++;
        const side = st.off % 2 ? 1 : -1, a = toLocalAlong(dk, stop, p), w = s.mode === 'school' ? dk.pt(a - 1 - (st.off % 6) * 0.7, 2.6 + (st.off % 3) * 0.6) : null;
        const lane = 1.9 + (st.off % 3) * 0.35;
        p.path = w ? [dk.pt(a, 1.2), w] : [dk.pt(a, 1.1), dk.pt(a + side * 3, lane), dk.pt(a + side * 32, lane)]; p.pi = 0; p.v = P.elder ? 0.85 : 1.35;
        if (P.b) { P.b.state = 'wait-out'; }
      }
    } else if (P.state === 'left') {
      P.t += dt;
      if (C.walk(p, dt)) C.rest(p, dt);
      p.y += (groundY2(E, P, p) - p.y) * Math.min(1, dt * 8);
      if (P.t > 24) { C.remove(p); P.p = null; }
    }
  }
  st.gateT -= dt; st.offT -= dt;
  st.outN = 0;
  for (const P of st.pax) if (P.state === 'out' || (P.state === 'ride' && P.to === st.i && P.from !== st.i && st.doorsOpen)) st.outN++;
  st.doorBusy = doorBusy;
}
const M_T = { t: 0 };
const toLocalAlong = (dk, s, p) => (p.x - s.x) * dk.f.x + (p.z - s.z) * dk.f.z;
// הקרקע לכל הולך — לא בכל צעד
function groundY2(E, P, p) { if (P.gx == null || Math.abs(P.gx - p.x) + Math.abs(P.gz - p.z) > 0.35) { P.gx = p.x; P.gz = p.z; P.gy = groundY(E, p.x, p.z); } return P.gy; }

// ---------- מזוודות ----------
const bagsIn = (st, i) => st.bags.filter((b) => b.owner.from === i && b.state === 'curb');
const bagsOut = (st, i) => st.bags.filter((b) => b.owner.to === i && (b.state === 'hold' || b.state === 'wait-out'));
function stepBags(E, s, st, v, dt) {
  for (const b of st.bags) {
    if (b.state !== 'move') { b.gone = b.state === 'hold' || b.state === 'wait-out' || b.state === 'lost2'; continue; }
    b.gone = false; b.t += dt / 0.75;
    const k = ease(Math.min(1, b.t));
    b.x = b.a.x + (b.to.x - b.a.x) * k; b.z = b.a.z + (b.to.z - b.a.z) * k; b.y = b.a.y + (b.to.y - b.a.y) * k + Math.sin(k * Math.PI) * 0.35;
    if (b.t >= 1) {
      b.state = b.next; snd(E, 'clank', 0.25);
      if (b.next === 'done') { b.goneT = 5; }
      E.stepChanged(st.m);
    }
  }
}
function moveBag(E, s, st, v) {
  const i = st.i, dk = dockOf(E, stopNow(s, st)), at = toWorld(v, W2 - 0.25, HOLD_Z + (st.bagN % 3 - 1) * 0.45), y = (v.y || 0) + 0.42;
  let b = bagsOut(st, i)[0];
  if (b) { const a = -3.2 - (st.bagN % 4) * 0.8, q = dk.pt(a, 1.0); b.a = { x: at.x, y, z: at.z }; b.to = { x: q.x, y: groundY(E, q.x, q.z), z: q.z }; b.next = 'done'; }
  else { b = bagsIn(st, i)[0]; if (!b) return false; b.a = { x: b.x, y: b.y, z: b.z }; b.to = { x: at.x, y, z: at.z }; b.next = 'hold'; }
  b.state = 'move'; b.t = 0; st.bagN++;
  snd(E, 'click', 0.5);
  return true;
}
const bagsLeft = (st) => st.bags.filter((b) => (b.owner.from === st.i && b.state === 'curb') || (b.owner.to === st.i && (b.state === 'hold' || b.state === 'wait-out'))).length;
const bagsMoving = (st) => st.bags.some((b) => b.state === 'move');

// ---------- הנהיגה: בלימה, סיבוב, אור אדום ----------
function watchDrive(E, st, v, dt) {
  const sp = Math.abs(v.speed || 0), n = aboard(st);
  const dec = (st.sp - sp) / dt, yaw = Math.abs(angDiff(v.heading, st.hd)) / dt;
  st.sp = sp; st.hd = v.heading;
  st.decS += (clamp(dec, -20, 20) - st.decS) * Math.min(1, dt * 7);
  st.latS += (Math.min(20, yaw * sp) - st.latS) * Math.min(1, dt * 5);
  st.cool -= dt;
  if (n && st.cool <= 0) {
    if (st.decS > 7.2 && sp > 1) { st.cool = 3; st.comfort = Math.max(0, st.comfort - 7); st.brakes++; bubble(st, pickSay(st, st.cfg.say.brake)); st.pulse = true; E.flash('בלימה חזקה', 900, 'warn'); }
    else if (st.latS > 6.4) { st.cool = 3; st.comfort = Math.max(0, st.comfort - 5); bubble(st, pickSay(st, st.cfg.say.turn)); st.pulse = true; }
  }
  if (sp > 6 && (st.redT -= dt) <= 0) {
    st.redT = 0.2;
    for (const nd of st.signals) {
      if (Math.abs(nd.x - v.x) > 11 || Math.abs(nd.z - v.z) > 11 || st.redOf === nd.id) continue;
      let lt = 'green';
      try { lt = E.api('traffic').signal(nd.id, v.heading + Math.PI); } catch { lt = 'green'; }
      st.redOf = nd.id;
      if (lt === 'red') { st.comfort = Math.max(0, st.comfort - 6); fineP(E, st, 40, 'עברת באור אדום'); if (n) bubble(st, pickSay(st, st.cfg.say.red)); }
    }
    if (st.redOf) { const q = st.signals.find((x) => x.id === st.redOf); if (!q || D(q, v) > 40) st.redOf = null; }
  }
}

// ---------- השלב ----------
const REL = {};
function setDoors(E, st, on) {
  if (st.doorsOpen === on) return;
  st.doorsOpen = on; st.doorT = 0;
  snd(E, 'busDoor', 0.8); if (on) snd(E, 'airBrake', 0.45);
}
function legTime(E, st, a, b) {
  const net = E.env().net, p = net.count ? net.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }) : null;
  let L = 0;
  if (p) for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return Math.max(D(a, b), L) / st.cfg.speed + 14;
}
// מאיפה מתקרבים: אם הדרך הקצרה מגיעה בכיוון ההפוך — קודם נקודה 60 מ' לפני התחנה, בנתיב הנכון
function planVia(E, s, st, v) {
  st.via = null;
  const stop = stopNow(s, st), net = E.env().net;
  if (!net.count || D(v, stop) < 40) return;
  const p = net.route({ x: v.x, z: v.z }, { x: stop.x, z: stop.z });
  if (!p || p.length < 2) return;
  const a = p[p.length - 2], b = p[p.length - 1], h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  if (Math.abs(angDiff(h, stop.heading)) < 1.3) return;
  const f = dockOf(E, stop).f, q = net.nearest(stop.x - f.x * 70, stop.z - f.z * 70, { maxDist: 30 });
  if (q) st.via = { x: q.x, z: q.z, radius: 22, label: 'נקודת כניסה לתחנה' };
}
// מצלמה על הדלתות בזמן שעולים ויורדים: מהמדרכה, קצת מלמעלה. אין מקום (קיר קרוב) — נשארים במצלמה הרגילה
function curbCam(E, st, v, on) {
  const P = E.api('player');
  if (!on) { if (st.cam) { st.cam = false; if (P.cameraMode() === 'cut') P.cameraCut(null); } return; }
  const C = E.api('city'), y = v.y || 0, a = toWorld(v, W2 + 0.6, -3.4);
  for (const [lx, up, lz] of [[7.2, 3.1, -11.5], [6.2, 3.6, 2.5], [5, 4.6, -10.5]]) {
    const c = toWorld(v, lx, lz), dx = c.x - a.x, dy = up - 1.3, dz = c.z - a.z, L = Math.hypot(dx, dy, dz);
    let hit = null;
    try { hit = C.raycast({ x: a.x, y: y + 1.3, z: a.z }, { x: dx / L, y: dy / L, z: dz / L }, L + 0.8); } catch { hit = null; }
    if (hit) continue;
    st.cam = P.cameraCut({ x: c.x, y: y + up, z: c.z, lx: a.x, ly: y + 1.2, lz: a.z, fov: 52, duration: 999, then: 'hold', blend: 0.8 });
    return;
  }
}
function nextStop(E, s, st, v, mark) {
  st.marks[st.i] = mark;
  st.i++; st.phase = st.i >= s.stops.length ? 'end' : 'drive';
  st.rang = false; st.wave = false; st.boardT = 0; st.runner = null; st.hint = '';
  if (st.phase === 'drive') { st.due = st.M_t + st.dueLeg[st.i]; planVia(E, s, st, v); }
  E.stepChanged(st.m);
}

const bus_run = {
  enter(M, s, st, E) {
    LIVE = { M, s, st, E }; // לבדיקות (missions.careers() → debug)
    st.m = M; st.cfg = s.cfg; st.phase = 'drive'; st.i = 0;
    st.r = mulberry(Math.floor(E.rng().next() * 1e9));
    Object.assign(st, { marks: [], comfort: 100, fines: 0, strikes: 0, hits: 0, hitFine: 0, brakes: 0, served: 0, kids: 0, cash: 0, bonus: 0, missedN: 0, lateSum: 0, off: 0, bagN: 0, sp: 0, hd: 0, decS: 0, latS: 0, cool: 0, redT: 0, redOf: null, say: '', sayT: 0, gateT: 0, offT: 0, outN: 0, boardT: 0, doorT: 9, doorsOpen: false, kc: 0, hint: '', endT: 0, M_t: M.t });
    st.pax = s.people.map((p, i) => ({ ...p, id: i, state: 'wait', p: null, waver: i % 3 === 0 }));
    st.total = st.pax.length;
    st.bags = []; st.seats = []; st.placed = new Set();
    st.signals = [];
    try { for (const n of (E.api('city').roadGraph() || {}).nodes || []) if (n.signal) st.signals.push({ id: n.id, x: n.x, z: n.z }); } catch { /* */ }
    st.dueLeg = s.stops.map((q, i) => (i ? legTime(E, st, s.stops[i - 1], q) : legTime(E, st, E.pos(), q) + 25));
    st.due = M.t + st.dueLeg[0];
    // האוטובוס מחכה על הכביש הקרוב. רכבים חונים מפנים לו מקום
    const vid = E.ensureRole(M, 'bus_city', null), v = E.vehicle(vid);
    if (v) { try { E.api('city').parkedClear([{ x: v.x, z: v.z }], 9); } catch { /* */ } }
    st.vid = vid;
    st.gear = null; st.live = true;
    loadPeople().then((Mo) => {
      if (!st.live) return;
      st.M = Mo;
      if (Mo) { st.crowd = createCrowd(Mo, E, 'bus-people', 8, 34); if (s.mode === 'school') st.wantMel = true; }
    });
    st.fx = addFx({ frame: (dt) => drawBus(E, s, st, dt) });
  },
  tick(M, s, st, E, dt) {
    st.M_t = M.t; M_T.t += dt;
    const V = E.api('vehicles'), p = E.pos();
    const v = V.getInto(p.vid, st.car || (st.car = {}));
    if (!v) return null;
    st.vid = p.vid;
    st.sayT -= dt; if (st.sayT <= 0) st.say = '';
    st.doorT += dt;
    if (!st.panel) { st.panel = createPanel(s); st.due = M.t + st.dueLeg[0]; planVia(E, s, st, v); }
    watchDrive(E, st, v, dt);
    if (st.strikes >= st.cfg.strikes) return { fail: 'complaints' };
    const stop = stopNow(s, st), kmh = Math.abs(v.speed || 0) * 3.6;
    if (st.i < s.stops.length && M.t - st.due > st.cfg.giveUp) return { fail: 'time' };
    if (stop) {
      const dk = dockOf(E, stop), d = D(v, stop);
      if (d < 220) placeWaiters(E, s, st, st.i);
      if (d < 130 && (st.kc -= dt) <= 0) { st.kc = 0.5; const c = dk.pt(-2, 2); try { E.api('peds').keepClear(c.x, c.z, 7.5, 0.8); } catch { /* */ } }
      if (st.i === s.stops.length - 1 && s.mode === 'school' && d < 240 && !st.mel) schoolGate(E, s, st, dk);
      relTo(dk, stop, v, REL);
      st.wave = d < 45 && !st.doorsOpen;
      if (st.via && (D(v, st.via) < 24 || (d < 45 && REL.turn < 0.6))) { st.via = null; E.stepChanged(M); }
      if (st.phase === 'drive') driveTick(M, s, st, E, v, kmh, d);
      else serviceTick(M, s, st, E, v, kmh, dt);
    }
    if (st.crowd) { stepPeople(E, s, st, v, dt); if (st.mel) st.mel.pose = st.phase !== 'drive' ? 4 : 0; }
    if (st.bags.length) stepBags(E, s, st, v, dt);
    panelTick(s, st, dt);
    if (st.phase === 'end' && (st.endT += dt) > (s.mode === 'school' ? 3.4 : 2.2)) return finish(M, s, st, E);
    return null;
  },
  wantsInteract: () => true,
  interact(M, s, st, E) {
    const v = st.car;
    if (!v || E.pos().vid !== st.vid) return false;
    if (st.phase === 'drive' && st.docked) {
      setDoors(E, st, true); st.phase = 'board'; st.boardT = 0;
      curbCam(E, st, v, true);
      const late = M.t - st.due;
      if (late > 15 && !st.lateAt) { st.lateAt = 1; const n = Math.min(st.cfg.lateMax, Math.round((late - 15) / 5) * 5); st.lateSum += late; if (n > 0) fineP(E, st, n, `איחור של ${mmss(late)} בתחנה`); }
      if (REL.gap < 0.95 && REL.gap > -0.3 && Math.abs(REL.along) < 3) { st.bonus += st.cfg.closeStop; E.notify(`עצירה צמודה למדרכה · ‎+₪${st.cfg.closeStop}`, { kind: 'ok', ms: 2200 }); }
      E.stepChanged(M);
      return true;
    }
    if (st.phase === 'board' && bagsLeft(st) && !waitingBoard(st) && !st.outN) { if (!bagsMoving(st)) moveBag(E, s, st, v); E.stepChanged(M); return true; }
    if (st.phase === 'board' && st.boardT > 1) {
      const left = waitingBoard(st), out = st.outN;
      if (out) { E.flash('עוד יורדים — רגע', 900); return true; }
      if (left && !st.sure) { st.sure = 2.5; E.notify(s.mode === 'school' ? `עוד ${left} ילדים לא עלו! F שוב — לסגור בכל זאת` : 'עוד עולים לאוטובוס. F שוב — לסגור בכל זאת', { kind: 'warn', ms: 2500 }); return true; }
      closeUp(M, s, st, E, v, left);
      return true;
    }
    return false;
  },
  event(M, s, st, E, type, e) {
    if (type !== 'vehicle:collision' || !e || e.vid !== st.vid) return;
    const imp = Number(e.impulse) || 4;
    if (imp <= 3 || (e.other === 'terrain' && imp < 6) || (st.hitT && M.t - st.hitT < 2.5)) return;
    st.hitT = M.t; st.hits++;
    st.comfort = Math.max(0, st.comfort - 16);
    const n = Math.min(st.cfg.hit, st.cfg.hitMax - st.hitFine); st.hitFine += n;
    if (aboard(st)) bubble(st, pickSay(st, st.cfg.say.hit));
    if (imp > 9 && aboard(st)) strike(E, st, 'פגיעה חזקה עם נוסעים', n); else fineP(E, st, n, 'פגיעה באוטובוס');
  },
  target(M, s, st, E) {
    if (st.phase !== 'drive') return null; // בתחנה — בלי סמן על האנשים שעולים
    const stop = stopNow(s, st);
    if (!stop) return null;
    if (st.via) return st.via;
    const dk = dockOf(E, stop);
    return { x: dk.x + dk.f.x * 5.15, z: dk.z + dk.f.z * 5.15, radius: 5, label: 'תחנה · ' + stop.name };
  },
  objective(M, s, st, E) {
    const stop = stopNow(s, st), n = s.stops.length;
    if (st.phase === 'end' || !stop) return 'סוף הקו — כל הכבוד';
    if (st.phase === 'drive') {
      if (st.docked) return `F — פתח דלתות · ${stop.name}`;
      if (st.hint) return st.hint;
      if (st.via) return `התחנה בצד השני של הכביש — סע לנקודת הכניסה וחזור אליה מימין · ${stop.name}`;
      if (s.mode === 'express') return st.known ? (needStop(s, st) ? `עצור בתחנה: ${st.rang ? 'צלצלו בפעמון' : 'מחכים בתחנה'} · ${stop.name}` : `אין מי שעולה או יורד ב${stop.name} — המשך בלי לעצור`) : `קו מהיר · ${stop.name} — בודקים אם צריך לעצור`;
      return `סע לתחנה ${st.i + 1} מתוך ${n} · ${stop.name} — עצור צמוד למדרכה`;
    }
    if (st.outN) return 'נוסעים יורדים… חכה בעמידה';
    const w = waitingBoard(st);
    if (s.mode === 'school') { if (w) return st.runner && (st.runner.state === 'wait' || st.runner.state === 'go') ? 'עוד ילד רץ לתחנה — חכה לו!' : `הילדים עולים — ספור אותם: ${st.kids} מתוך ${st.total}`; }
    else if (w) return `נוסעים עולים… עוד ${w}`;
    const b = bagsLeft(st);
    if (b) return `F — ${bagsOut(st, st.i).length ? 'הורד' : 'העמס'} מזוודה · נשארו ${b}`;
    if (bagsMoving(st)) return 'מזוודה בדרך…';
    const eld = st.pax.find((q) => q.elder && q.state === 'in');
    if (eld) return 'הזקן עוד לא התיישב — חכה רגע, ואז F לסגור דלתות';
    return st.i === n - 1 ? 'כולם ירדו · F — סגור דלתות' : 'כולם בפנים · F — סגור דלתות וסע';
  },
  timeLeft: () => null,
  exit(M, s, st, E) {
    st.live = false; LIVE = null;
    if (st.panel) { st.panel.remove(); st.panel = null; }
    curbCam(E, st, null, false);
    if (st.fx) removeFx(st.fx);
    const kill = () => { if (st.crowd) { st.crowd.dispose(); st.crowd = null; } if (st.sign) { st.sign.userData.dispose(); st.sign = null; } };
    if (st.gear) { st.gear.dispose(); st.gear = null; }
    LINGER.stop && LINGER.stop();
    if (st.finished && st.crowd) {
      // מי שכבר על המדרכה ממשיך ללכת עוד כמה שניות (ולא נעלם באמצע צעד)
      for (const P of st.pax) if (P.p && P.p.on) st.crowd.remove(P.p);
      const t0 = E.time(); let was = t0; // לפי שעון המשחק — בהפסקה הם עומדים
      const fx = addFx({ frame: () => { const dt = Math.min(0.5, E.time() - was); was = E.time(); for (const P of st.pax) if (P.p && !P.p.on) { if (st.crowd.walk(P.p, dt)) st.crowd.rest(P.p, dt); P.p.y = groundY2(E, P, P.p); } st.crowd.frame(dt, null); if (was - t0 > 14) LINGER.stop(); } });
      LINGER.stop = () => { LINGER.stop = null; removeFx(fx); kill(); };
    } else kill();
  },
  debug: (st) => ({ phase: st.phase, i: st.i, docked: !!st.docked, doors: !!st.doorsOpen, waiting: st.pax ? st.pax.filter((p) => p.from === st.i && (p.state === 'wait' || p.state === 'go')).length : 0, aboard: st.pax ? aboard(st) : 0, comfort: Math.round(st.comfort), fines: st.fines, strikes: st.strikes, cash: st.cash, kids: st.kids, total: st.total, bags: st.bags ? st.bags.map((b) => b.state) : [], rel: { ...REL }, late: st.M_t - st.due }),
};
const LINGER = { stop: null };
let LIVE = null;
const waitingBoard = (st) => { let n = 0; for (const p of st.pax) if (p.from === st.i && (p.state === 'wait' || p.state === 'go')) n++; return n; };

function driveTick(M, s, st, E, v, kmh, d) {
  const stop = stopNow(s, st), express = s.mode === 'express', need = needStop(s, st);
  // הפעמון: מישהו רוצה לרדת בתחנה הבאה
  if (!st.rang && st.i > 0 && d < 170 && leavingAt(st, st.i).length && s.mode !== 'school') { st.rang = true; snd(E, 'ding', 0.7); if (express) E.flash(st.cfg.say.bell, 1800); }
  const known = !express || d < 115;
  if (known !== st.known) { st.known = known; E.stepChanged(M); }
  const ok = REL.along > -4.5 && REL.along < 6.5 && REL.gap > -0.9 && REL.gap < 2.7 && REL.turn < 0.4 && kmh < 3;
  if (ok !== st.docked) { st.docked = ok; E.stepChanged(M); }
  let hint = '';
  if (!ok && kmh < 6 && d < 32) hint = REL.turn > 1.6 ? 'אתה בכיוון ההפוך — הסתובב, והתחנה תהיה מימינך' : REL.along >= 6.5 ? `התקדם עוד ${Math.round(REL.along)} מ׳ עד התחנה` : REL.along <= -4.5 ? `עברת את התחנה — חזור לאחור ${Math.round(-REL.along)} מ׳` : REL.gap >= 2.7 ? `רחוק מהמדרכה — התקרב עוד ${(REL.gap - 0.5).toFixed(1)} מ׳` : REL.turn >= 0.4 ? 'יישר את האוטובוס לאורך המדרכה' : REL.gap <= -0.9 ? 'האוטובוס על המדרכה — רד לכביש' : '';
  if (hint !== st.hint) { st.hint = hint; E.stepChanged(M); }
  // עברנו את התחנה בנסיעה
  if (st.near == null && d < 30 && REL.turn < 0.9) st.near = true;
  if (st.near && REL.along < -PASS && kmh > 8 && (express || REL.along < -45)) {
    st.near = null;
    if (!need) { E.notify(`דילגת על ${stop.name} — אין מי שעולה או יורד. כך עושים בקו מהיר`, { kind: 'ok', ms: 2600 }); nextStop(E, s, st, v, 'ok'); return; }
    if (st.i === s.stops.length - 1) return;                    // את התחנה האחרונה לא מדלגים — חוזרים אליה
    if (st.i === 0 && !aboard(st) && !express) return;
    const n = waitingAt(st, st.i).length + leavingAt(st, st.i).length;
    for (const P of st.pax) { if (P.from === st.i && P.state === 'wait') P.state = 'gone'; if (P.to === st.i && P.state === 'ride') P.to = st.i + 1; }
    for (const b of st.bags) if (b.owner.from === st.i && b.state === 'curb') b.state = 'lost';
    st.missedN += n;
    strike(E, st, `לא עצרת ב${stop.name} — ${n} נוסעים מחכים`, s.mode === 'school' ? st.cfg.kidLeft : st.cfg.missed);
    nextStop(E, s, st, v, 'bad');
  }
}

function serviceTick(M, s, st, E, v, kmh, dt) {
  st.boardT += dt; if (st.sure) st.sure = Math.max(0, st.sure - dt);
  if (kmh > 5) {
    // נסעת עם דלתות פתוחות
    st.comfort = Math.max(0, st.comfort - 12);
    const left = waitingBoard(st);
    fineP(E, st, 50, 'נסעת עם דלתות פתוחות');
    closeUp(M, s, st, E, v, left);
    return;
  }
  const key = waitingBoard(st) + '|' + st.outN + '|' + bagsLeft(st) + '|' + st.pax.some((p) => p.elder && p.state === 'in');
  if (key !== st.sKey) { st.sKey = key; E.stepChanged(M); }
  if (st.boardT > 45 && !st.outN && !waitingBoard(st) && !bagsLeft(st) && !st.nag) { st.nag = true; E.flash('F — סגור דלתות', 1500); }
}
function closeUp(M, s, st, E, v, left) {
  setDoors(E, st, false);
  curbCam(E, st, v, false);
  st.docked = false; st.sure = 0; st.near = null; st.nag = false; st.lateAt = 0;
  let mark = 'ok';
  const lostBags = bagsLeft(st);
  if (lostBags) { mark = 'bad'; fineP(E, st, 25 * lostBags, 'מזוודות נשארו בתחנה'); for (const b of st.bags) if (b.owner.from === st.i && b.state === 'curb') b.state = 'lost'; else if (b.owner.to === st.i) b.state = 'lost2'; }
  if (left) {
    mark = 'bad'; st.missedN += left;
    for (const P of st.pax) if (P.from === st.i && (P.state === 'wait' || P.state === 'go')) { if (P.p && !P.p.on) P.state = 'gone'; }
    strike(E, st, s.mode === 'school' ? (left === 1 ? 'ילד אחד נשאר בתחנה' : `${left} ילדים נשארו בתחנה`) : `${left} נוסעים נשארו בחוץ`, s.mode === 'school' ? st.cfg.kidLeft : st.cfg.missed);
  } else if (s.mode === 'school' && st.i < s.stops.length - 1) { st.bonus += 10; E.notify(`נספרו: ${st.kids} ילדים. אף אחד לא נשאר בתחנה · ‎+₪10`, { kind: 'ok', ms: 2600 }); }
  if (st.i === s.stops.length - 1 && s.mode === 'school') {
    const all = !st.missedN;
    if (all) st.bonus += 60;
    bubble(st, all ? st.cfg.say.melamed : st.cfg.say.melamedMiss, 5);
    E.notify(all ? 'המלמד ספר: כולם הגיעו · ‎+₪60' : `המלמד ספר: חסרים ${st.missedN}`, { kind: all ? 'ok' : 'warn', ms: 4000, urgent: true });
  }
  nextStop(E, s, st, v, mark);
}
function finish(M, s, st, E) {
  st.finished = true;
  const extra = st.served * (st.pax[0] && s.mode === 'school' ? 0 : st.cfg.perPassenger) + st.bonus - st.fines;
  const dmg = clamp((100 - st.comfort) * 0.6 + st.missedN * 6 + st.hits * 5, 0, 100);
  st.result = { timeLeft: 0, time: 1, dmg: Math.round(dmg) };
  E.notify(`נוסעים ${st.served} · נוחות ${Math.round(st.comfort)}% · בונוס ₪${st.served * (s.mode === 'school' ? 0 : st.cfg.perPassenger) + st.bonus}${st.fines ? ' · קנסות ₪' + st.fines : ' · בלי קנסות'}`, { kind: extra >= 0 ? 'ok' : 'warn', ms: 5500, urgent: true });
  if (extra > 0) E.api('economy').add(extra, 'job:bus:riders');
  E.emit('bus:done', { mode: s.mode, served: st.served, comfort: Math.round(st.comfort), fines: st.fines, extra, missed: st.missedN });
  return 'done';
}
// ליד תחנת ההורדה של תלמוד התורה: שלט, והמלמד מחכה
function schoolGate(E, s, st, dk) {
  if (!st.crowd) return;
  const q = dk.pt(3.4, 2.1), y = groundY(E, q.x, q.z);
  const g = st.sign = sceneGroup(E, 'bus-school');
  const pole = new THREE.Mesh(paintedGeo([[0.09, 2.7, 0.09, 0, 1.35, 0, '#6d757c'], [1.9, 0.72, 0.05, 0, 2.35, 0, '#f4f6f6'], [1.98, 0.07, 0.07, 0, 2.73, 0, '#1f7f7a'], [1.98, 0.07, 0.07, 0, 1.97, 0, '#1f7f7a']]), paintMat());
  pole.userData.own = [pole.geometry]; g.add(pole);
  for (const sg of [1, -1]) { const t = textSign(['תלמוד תורה', 'הסעת תלמידים'], { w: 1.84, h: 0.68, bg: '#f4f6f6', fg: '#14595a' }); t.position.set(0, 2.35, sg * 0.03); t.rotation.y = sg > 0 ? 0 : Math.PI; g.add(t); }
  g.position.set(q.x, y, q.z); g.rotation.y = -dk.heading;
  const m = dk.pt(1.6, 1.7), L = st.M.makeLook(77, false, 'man');
  L.flags = st.M.F.COAT | st.M.F.HAT | st.M.F.BEARD | st.M.F.LONG | st.M.F.GLASSES | st.M.F.BOOK;
  st.mel = st.crowd.add(L, m.x, groundY(E, m.x, m.z), m.z, Math.atan2(-dk.r.x, -dk.r.z));
}
function panelTick(s, st, dt) {
  if (!st.panel) return;
  const o = st.po || (st.po = {}), stop = stopNow(s, st);
  st.pT = (st.pT || 0) - dt;
  if (st.pT > 0 && !st.pulse) return;
  const late = st.M_t - st.due, n = aboard(st), i = st.i;
  o.dt = 0.2; o.i = i; o.marks = st.marks; o.say = st.say; o.comfort = st.comfort; o.bell = st.rang && st.phase === 'drive'; o.pulse = st.pulse;
  o.next = stop ? `${stop.name}<small>${i === s.stops.length - 1 ? 'התחנה האחרונה' : `תחנה ${i + 1} מתוך ${s.stops.length}`}</small>` : 'סוף הקו';
  o.late = late > 0; o.time = !stop ? 'סיימת' : late > 0 ? `מאחר ${mmss(late)}` : `בזמן · נשארו ${mmss(-late)}`;
  o.people = s.mode === 'school' ? `${st.kids} מתוך ${st.total}` : String(n);
  o.money = `₪${st.cash}`;
  st.panel.set(o); st.pulse = false; st.pT = 0.2;
}
const BM = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
function drawBus(E, s, st, dt) {
  const obj = st.vid ? E.api('vehicles').object3d(st.vid) : null;
  if (!st.gear && obj && E.pos().vid === st.vid) st.gear = busGear(E, st, s);
  if (obj) BM.compose(obj.position, obj.quaternion, ONE);
  if (st.gear) st.gear.frame(dt, obj, st.doorsOpen, st.phase === 'board' && (bagsLeft(st) > 0 || bagsMoving(st)) && !waitingBoard(st) && !st.outN, st.bags);
  if (st.crowd) st.crowd.frame(dt, obj ? BM : null);
}

export default {
  also: [{ x: 1998, z: 1100, r: 9, name: 'סדרן העבודה', sub: 'להתחיל משמרת בקו' }], // חניון האוטובוסים (shared/depots.js)
  id: 'bus', name: 'נהג אוטובוס', after: 'm07', lic: 'LIC-05', giver: 'rivi', icon: 'car', color: '#2aa6b8',
  desc: 'קווים אמיתיים, תחנות, דלתות ולוח זמנים. צמוד למדרכה ובלי בלימות.',
  depot: { x: 1998.6, z: 1834, r: 14, name: 'מסוף האוטובוסים', sub: 'להתחיל קו' },
  data: 'jobs/bus.json',
  roles: { bus_city: { types: ['bus'], name: 'האוטובוס', color: 0x2aa6b8 } },
  quote: [{ distance: 1700, timeLimit: 330 }, { distance: 3000, timeLimit: 560 }],
  variants: [{ id: 'line', name: 'קו עירוני' }, { id: 'school', name: 'הסעת תלמוד התורה' }, { id: 'airport', name: 'שאטל לשדה התעופה' }, { id: 'express', name: 'קו מהיר' }],
  makeJob,
  handlers: { bus_run },
  debug: () => (LIVE ? { ...bus_run.debug(LIVE.st), stop: LIVE.s.stops[LIVE.st.i] || null, dock: LIVE.s.stops[LIVE.st.i] ? dockOf(LIVE.E, LIVE.s.stops[LIVE.st.i]) : null, need: LIVE.st.pax ? needStop(LIVE.s, LIVE.st) : null, people: LIVE.st.crowd ? LIVE.st.crowd.list.length : 0, mode: LIVE.s.mode } : null),
};
