// משימה 7 — הצלה בזמן: האמבולנס של שמואל מת ליד השוק. מסיעים את מנשה בכיסא גלגלים אל הרכב, נוסעים מהר ובעדינות
// (רס"ר אלון פותח את הדרך), ומכניסים אותו למיון.
//   { type: 'wheelchair', who, mode: 'in' | 'out', at:{x,z,h} } — in: מהמקום אל הרכב · out: מהרכב אל at (הכניסה למיון)
//   { type: 'rescue', poi|at, radius, time, maxDamage, onHalfTime, onDamage, escort } — נסיעה עם דופק: מכות ובלימות מעלות אותו.
import * as THREE from 'three';
import { addFx, removeFx, box, cyl, mat, sceneGroup, groundY } from '../jobs/fx.js';
import { registerProps, makeProp } from './props.js';
import { npcOf, player, carPoint, specOf, D, clamp, fwdX, fwdZ, openHood, headingOf } from './ch1_kit.js';
import { addPerson, dropPerson } from './ch1_people.js';
import { createDriver } from '../driver.js';
import { trunkPointOf, shutTrunk } from '../jobs/delivery.js';
import { runLengths, progressOn } from '../roadnet.js';

const RIM = new THREE.TorusGeometry(0.27, 0.022, 6, 18), RIM2 = new THREE.TorusGeometry(0.08, 0.018, 5, 10);
registerProps({
  // קדימה = ‎-Z. גובה המושב 0.5
  wheelchair: () => {
    const g = new THREE.Group(), bk = mat('#22262b', { r: 0.7 }), st = mat('#c4c9ce', { m: 0.8, r: 0.3 }), bl = mat('#2b5d95', { r: 0.8 });
    const big = [-0.31, 0.31].map((x) => { const w = new THREE.Group(); const r = new THREE.Mesh(RIM, bk); r.rotation.y = Math.PI / 2; w.add(r); for (let i = 0; i < 4; i++) { const s = box(0.008, 0.52, 0.008, st); s.rotation.x = (i * Math.PI) / 4; w.add(s); } w.position.set(x, 0.29, 0.12); g.add(w); return w; });
    for (const x of [-0.24, 0.24]) { const r = new THREE.Mesh(RIM2, bk); r.rotation.y = Math.PI / 2; r.position.set(x, 0.1, -0.34); g.add(r); const l = box(0.025, 0.34, 0.025, st); l.position.set(x, 0.28, -0.3); g.add(l); const h = box(0.03, 0.03, 0.2, bk); h.position.set(x, 0.96, 0.33); g.add(h); const p = box(0.025, 0.55, 0.025, st); p.position.set(x, 0.72, 0.23); g.add(p); const a = box(0.05, 0.03, 0.34, bk); a.position.set(x, 0.72, 0.03); g.add(a); }
    const seat = box(0.46, 0.04, 0.44, bl); seat.position.set(0, 0.47, 0); g.add(seat);
    const back = box(0.46, 0.44, 0.03, bl); back.position.set(0, 0.74, 0.21); g.add(back);
    const foot = box(0.4, 0.02, 0.16, bk); foot.position.set(0, 0.12, -0.48); g.add(foot);
    return { group: g, size: [0.66, 0.98, 0.9], height: 0.98, roll(d) { for (const w of big) w.rotation.x -= d / 0.27; }, fold(k) { g.scale.x = 1 - 0.72 * k; }, dispose() {} };
  },
});

// מושיבים דמות על הכיסא ומזיזים אותם יחד
function seatOn(st, E, who) {
  const N = npcOf(E);
  if (!N) return;
  N.follow(who, () => { const c = st.pose; return { x: c.x + fwdX(c.h) * 0.02, z: c.z + fwdZ(c.h) * 0.02, y: groundY(E, c.x, c.z) + 0.02, heading: c.h, state: 'sit' }; });
}
const wheelchair = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const N = npcOf(E), p = E.pos(), V = E.api('vehicles');
    st.who = s.who || 'menashe'; st.req = { foot: true }; st.t = 0;
    // in: הרכב שבא בו, אם יש בו מקום לשניהם (לא אופניים) — אחרת מכונית שמחכה. out: הרכב שבו הם יושבים
    const on = s.mode === 'out' && N && N.riding(st.who);
    st.vid = (on && on.vid) || (s.mode === 'out' ? p.vid || E.lastCar() : E.carFor(2)) || (V.nearest && V.nearest(p.x, p.z, 60, (v) => v.driver !== 'ai' && v.type !== 'ambulance')) || E.ensureRole(M, 'old_coupe', { x: p.x, z: p.z }) || null;
    if (p.vid) player(E).exit();
    st.ch = makeProp('wheelchair', {}); st.g = sceneGroup(E, 'story-wheelchair'); st.g.add(st.ch.group);
    if (s.mode === 'out') { st.ph = 'trunk'; st.pose = null; st.g.visible = false; }
    else {
      st.ph = 'grab'; const a = AMB ? AMB.chair : { x: p.x + 2, z: p.z, h: 0 };
      st.pose = { ...a };
      if (N && !N.get(st.who)) N.spawn(st.who, { x: a.x, z: a.z, heading: a.h });
      seatOn(st, E, st.who);
    }
    st.phase = st.ph;
    st.fx = addFx({ frame: () => wheelchair.draw(st, E) });
  },
  draw(st, E) {
    if (!st.pose) return;
    if (st.ph === 'push') {
      const p = E.pos(), h = p.heading, d = 0.72, n = { x: p.x + fwdX(h) * d, z: p.z + fwdZ(h) * d, h };
      st.ch.roll((n.x - st.pose.x) * fwdX(h) + (n.z - st.pose.z) * fwdZ(h));
      Object.assign(st.pose, n);
    }
    st.g.position.set(st.pose.x, groundY(E, st.pose.x, st.pose.z), st.pose.z); st.g.rotation.y = -st.pose.h;
  },
  goal(s, st, E) {
    if (st.ph === 'grab') return { x: st.pose.x - fwdX(st.pose.h) * 0.75, z: st.pose.z - fwdZ(st.pose.h) * 0.75 };
    if (st.ph === 'trunk') return carPoint(E, st.vid, 0, -(specOf(E, st.vid).len || 4.8) / 2 - 0.8);
    if (st.ph === 'push') return s.mode === 'out' ? { x: s.at.x, z: s.at.z } : carPoint(E, st.vid, (specOf(E, st.vid).w || 1.9) / 2 + 1.3, 0.2);
    return null;
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    if (st.ph === 'trunk' || (st.ph === 'board' && !st.fold)) trunkPointOf(E, st.vid); // תא המטען נפתח כשמתקרבים
    const N = npcOf(E), g = wheelchair.goal(s, st, E);
    if (g) { // הכיסא מסתובב אל יוסף, אז מגיעים אליו מלפנים: נמדד מהכיסא עצמו. לתא המטען — גם מהצד, כשהרכב חונה צמוד לקיר
      const p = E.pos(), v = st.ph === 'trunk' && E.vehicle(st.vid);
      const n = D(p, g) < (st.ph === 'grab' ? 1.7 : 2.3) || (st.ph === 'grab' && D(p, st.pose) < 2.2) || !!(v && st.t > 8 && !p.vid && D(p, v) < (specOf(E, st.vid).len || 4.8) / 2 + 1.6); if (n !== st.near) { st.near = n; M.dirty = true; } }
    // בחוץ: הגענו עם הכיסא לדלת — נכנסים לבד
    if (st.ph === 'push' && s.mode === 'out' && st.near) { wheelchair.set(M, st, 'inside'); player(E).setAction(null); E.play('notify'); }
    if (st.ph === 'inside') { return st.t > 0.6 ? 'done' : null; }
    if (st.ph === 'board') {
      const r = N && N.riding(st.who);
      // שמואל ניגש אל הכיסא, מקפל אותו, ורק אז הכיסא בתא המטען ושמואל ברכב. קודם הכיסא נעלם אחרי חצי שנייה, כששמואל עוד ליד האמבולנס
      if (!st.fold) { const g2 = N && N.get('shmuel'), here = !g2 || !st.pose || D(g2, st.pose) < 1.9; /* אחרי טעינה הכיסא כבר מקופל ואין לו מקום */ if (((here && st.t > 1.2) || st.t > 4.2)) { st.ft = (st.ft || 0) + dt; if (g2 && !st.fg) { st.fg = true; try { N.lookAt('shmuel', st.pose.x, 0.6, st.pose.z); N.gesture('shmuel', 'work', 1.4); } catch { /* */ } } st.ch.fold(clamp(st.ft / 0.9, 0, 1)); } }
      if (!st.fold && st.ft > 1.1) { st.fold = true; if (N && N.get('shmuel')) N.board('shmuel', { vid: st.vid, seat: ['rearR', 'rearL', 'rearM'], priority: 2, speed: 1.9 }); st.ch.fold(1); shutTrunk(E, st.vid, 1); st.pose = { ...carPoint(E, st.vid, 0.1, -(specOf(E, st.vid).len || 4.8) / 2 + 0.1) }; st.pose.h = (E.vehicle(st.vid) || { heading: 0 }).heading + Math.PI / 2; }
      if (!N || (r && r.phase === 'in' && st.fold) || st.t > 9) { if (r && r.phase !== 'in') N.board(st.who, { vid: st.vid, seat: ['front', 'rearR'], priority: 2, instant: true }); return 'done'; }
    }
    if (st.ph === 'unfold') {
      if (!st.sat && st.t > 0.7) { st.sat = true; if (N) { if (N.riding(st.who)) N.unride(st.who); if (!N.get(st.who)) N.spawn(st.who, { x: st.pose.x, z: st.pose.z, heading: st.pose.h }); } seatOn(st, E, st.who); }
      if (st.t > 1.2) { wheelchair.set(M, st, 'push'); player(E).setAction('carryHeavy', { prop: null }); }
    }
    return null;
  },
  set(M, st, ph) { st.ph = st.phase = ph; st.t = 0; st.near = false; M.dirty = true; },
  interact(M, s, st, E) {
    if (!st.near) return false;
    const P = player(E), N = npcOf(E);
    if (st.ph === 'grab') { P.teleport(st.pose.x - fwdX(st.pose.h) * 0.72, st.pose.z - fwdZ(st.pose.h) * 0.72, st.pose.h); P.setAction('carryHeavy', { prop: null }); E.play('pickup'); wheelchair.set(M, st, 'push'); return true; }
    if (st.ph === 'push' && s.mode !== 'out') {
      P.setAction(null); wheelchair.set(M, st, 'board');
      if (N) { N.follow(st.who, null); N.board(st.who, { vid: st.vid, seat: ['front', 'rearR', 'rearL'], priority: 2, hurt: true, speed: 0.8 }); if (N.get('shmuel')) { const q = carPoint(E, st.vid, (specOf(E, st.vid).w || 1.9) / 2 + 2.1, -0.5); if (!N.walkTo('shmuel', q.x, q.z, 2.4)) N.board('shmuel', { vid: st.vid, seat: ['rearR', 'rearL', 'rearM'], priority: 2, speed: 1.9 }); } }
      return true;
    }
    if (st.ph === 'trunk') {
      const at = carPoint(E, st.vid, (specOf(E, st.vid).w || 1.9) / 2 + 1.2, 0.2), p = E.pos();
      st.pose = { x: at.x, z: at.z, h: (E.vehicle(st.vid) || { heading: 0 }).heading }; st.g.visible = true;
      P.teleport(st.pose.x - fwdX(st.pose.h) * 0.72, st.pose.z - fwdZ(st.pose.h) * 0.72, st.pose.h);
      if (N && N.get('shmuel') && N.riding('shmuel')) N.alight('shmuel', { stay: true, despawn: false });
      shutTrunk(E, st.vid, 1); wheelchair.set(M, st, 'unfold'); return true;
    }
    return false;
  },
  // נקודת ביניים (guard.js): דוחפים את הכיסא — ממשיכים לדחוף; מנשה כבר עולה — הוא בפנים
  save: (st) => ({ ph: st.ph }),
  restore(M, s, st, E, q) {
    if (!q || q.ph === 'grab' || q.ph === 'trunk') return true;
    const N = npcOf(E), p = E.pos();
    if (q.ph === 'board') {
      if (N) { N.follow(st.who, null); for (const [c, seat] of [[st.who, ['front', 'rearR', 'rearL']], ['shmuel', ['rearR', 'rearL', 'rearM']]]) { if (!N.get(c)) N.spawn(c, { x: p.x + 1, z: p.z, heading: p.heading }); N.board(c, { vid: st.vid, seat, priority: 2, instant: true }); } }
      st.pose = null; st.g.visible = false; st.fold = true; wheelchair.set(M, st, 'board'); return true;
    }
    st.pose = { x: p.x, z: p.z, h: p.heading }; st.g.visible = true;
    if (N && !N.get(st.who)) N.spawn(st.who, { x: p.x, z: p.z, heading: p.heading });
    seatOn(st, E, st.who); wheelchair.set(M, st, 'push'); player(E).setAction('carryHeavy', { prop: null });
    return true;
  },
  target(M, s, st, E) { const g = wheelchair.goal(s, st, E); return g && !st.near ? { x: g.x, z: g.z, radius: 1.5, label: { grab: 'מנשה', trunk: 'הכיסא בתא המטען', push: s.mode === 'out' ? 'המיון' : 'דלת הרכב' }[st.ph] } : null; },
  objective(M, s, st) {
    switch (st.ph) {
      case 'grab': return st.near ? 'F — אחוז בכיסא הגלגלים' : 'גש אל הכיסא של מנשה';
      case 'push': return st.near ? 'F — עזור למנשה להיכנס לרכב' : s.mode === 'out' ? 'מהר! דחוף אותו פנימה, אל המיון' : 'דחוף את הכיסא אל דלת הרכב';
      case 'board': return 'מנשה נכנס… שמואל מקפל את הכיסא';
      case 'trunk': return st.near ? 'F — הוצא את הכיסא' : 'גש אל תא המטען והוצא את הכיסא';
      case 'unfold': return 'מושיבים את מנשה…';
      default: return s.objective;
    }
  },
  exit(M, s, st, E) {
    player(E).setAction(null); removeFx(st.fx);
    const N = npcOf(E), g = st.g, ch = st.ch;
    if (s.mode === 'out' && st.ph === 'inside') { st.fx = null; setTimeout(() => { ch.dispose(); g.userData.dispose(); if (N) dropPerson(E, st.who); }, 25000); } // נשאר ליד הדלת בזמן השיחה
    else { if (N && N.get(st.who)) N.follow(st.who, null); ch.dispose(); g.userData.dispose(); }
  },
};

// ---------- הנסיעה: דופק, זמן, ואלון שפותח את הדרך ----------
let hud = null;
function pulse(v) {
  if (typeof document === 'undefined') return;
  if (!v) { if (hud) hud.style.display = 'none'; return; }
  if (!hud) {
    const s = document.createElement('style');
    s.textContent = '.tc-pulse{position:fixed;right:50%;transform:translateX(50%);top:92px;z-index:30;direction:rtl;font-family:"Rubik","Assistant","Heebo","Arial",sans-serif;background:rgba(14,18,24,.8);color:#f3f1ea;border-radius:12px;padding:6px 14px;display:flex;gap:10px;align-items:center;border:1px solid rgba(255,255,255,.14);pointer-events:none}.tc-pulse b{font-size:20px;min-width:44px;text-align:left;direction:ltr}.tc-pulse small{font-size:12px;opacity:.8}.tc-pulse i{width:16px;height:16px;background:#ff4d4d;border-radius:50% 50% 50% 0;transform:rotate(-45deg) scale(var(--b,1));display:block}.tc-pulse[data-s="hot"] b{color:#ff7a6b}';
    document.head.appendChild(s);
    hud = document.createElement('div'); hud.className = 'tc-pulse'; hud.innerHTML = '<i></i><b></b><small>הדופק של מנשה</small>'; document.body.appendChild(hud);
  }
  hud.style.display = ''; hud.dataset.s = v.bpm > 125 ? 'hot' : ''; hud.style.setProperty('--b', v.beat); hud.querySelector('b').textContent = String(Math.round(v.bpm));
}
const rescue = {
  enter(M, s, st, E) {
    st.tg = E.place(s.poi || s.at, 'road'); st.req = { vehicle: true };
    st.time = s.time || 200; st.left = st.time; st.bpm = 96; st.stress = 0; st.dist0 = null; st.ph0 = 0;
    st.fx = addFx({ frame: (dt) => { st.ph0 += (dt * st.bpm) / 60; const b = st.ph0 % 1; pulse({ bpm: st.bpm, beat: (1 + 0.35 * Math.max(0, 1 - b * 5)).toFixed(2) }); } });
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), v = p.vid && E.vehicle(p.vid);
    st.left -= dt;
    const d = D(p, st.tg);
    if (st.dist0 == null) st.dist0 = Math.max(80, d);
    // תחושת הנסיעה: בלימה חדה, פנייה חדה ומכות
    if (v) {
      const sp = v.speed || 0, a = st.lsp == null ? 0 : (sp - st.lsp) / dt, yaw = st.lh == null ? 0 : Math.atan2(Math.sin(v.heading - st.lh), Math.cos(v.heading - st.lh)) / dt;
      st.lsp = sp; st.lh = v.heading;
      const rough = (a < -9 && a > -60 ? 0.6 : 0) + (Math.abs(yaw * sp) > 9 && Math.abs(yaw) < 4 ? 0.45 : 0);
      st.stress = clamp(st.stress + rough * 12 * dt - 2.2 * dt, 0, 100);
    }
    st.bpm += (92 + st.stress * 0.75 + (st.left < 40 ? 12 : 0) - st.bpm) * Math.min(1, dt * 1.6);
    if (st.stress > (s.maxDamage || 80)) return { fail: 'damage' };
    if (st.left <= 0) return { fail: 'time' };
    if (!st.half && d < st.dist0 * 0.5) { st.half = true; if (s.onHalfTime) E.say(M, s.onHalfTime); }
    if (s.escort && !st.esc && d < st.dist0 * (s.escort.at || 0.78)) rescue.escort(M, s, st, E, p);
    if (st.esc) rescue.lead(st, E, p, dt);
    return d <= (s.radius || 16) && p.kmh < 6 ? 'done' : null;
  },
  // ניידת עם סירנה יוצאת לפניך ומובילה עד בית החולים
  escort(M, s, st, E, p) {
    const path = E.routePath([p, s.poi || s.at]);
    st.esc = { none: true };
    if (!path || path.length < 6) return;
    const drv = createDriver(path, { speed: 20, startS: 42 }), pose = drv.poseAt(42);
    const vid = E.spawnNpc(M, 'police_block', pose, { driver: 'ai' });
    if (!vid) return;
    const V = E.api('vehicles'); if (V.setSiren) V.setSiren(vid, true);
    st.esc = { vid, drv, path, lens: runLengths(path), i: 1 };
    if (s.escort.say) E.say(M, s.escort.say);
  },
  lead(st, E, p, dt) {
    const o = st.esc, V = E.api('vehicles'), v = o.vid && E.vehicle(o.vid);
    if (!v) return;
    const me = progressOn(o.path, o.lens, p.x, p.z, o.i, 60); o.i = me.i;
    const gap = o.drv.progress() - me.s, sp = p.kmh / 3.6;
    const want = gap > 70 ? Math.max(5, sp * 0.6) : gap < 28 ? sp + 7 : Math.max(8, sp + (45 - gap) * 0.12);
    const out = o.drv.control(v, dt, o.drv.state.done ? 0 : want);
    V.setControls(o.vid, out.controls);
    if (out.teleport && D(v, p) > 60) V.teleport(o.vid, out.teleport);
    if ((o.ct = (o.ct || 0) + dt) > 1.2) { o.ct = 0; const T = E.api('traffic'), q = o.drv.poseAt(o.drv.progress() + 26); if (T.clearArea && q && D(q, p) > 30) T.clearArea(q.x, q.z, 9); }
  },
  event(M, s, st, E, type, e) {
    if (type !== 'vehicle:collision' || e.vid !== E.pos().vid || (e.impulse || 4) <= 4 || (e.other === 'terrain' && (e.impulse || 0) < 6)) return;
    st.stress += Math.min(34, ((e.impulse || 4) - 2) * 2.6);
    if (!st.hit) { st.hit = true; if (s.onDamage) E.say(M, s.onDamage); }
  },
  target: (M, s, st) => (st.tg ? { ...st.tg, radius: s.radius || 16 } : null),
  objective: (M, s, st, E) => (st.tg && D(E.pos(), st.tg) < 45 ? 'עצור ליד הכניסה של המיון' : s.objective),
  timeLeft: (M, s, st) => Math.max(0, st.left),
  exit(M, s, st, E) { removeFx(st.fx); pulse(null); if (st.esc && st.esc.vid) { const V = E.api('vehicles'); if (V.setSiren) V.setSiren(st.esc.vid, false); V.setControls(st.esc.vid, { brake: 1 }); } },
};

// ---------- האמבולנס התקוע ליד השוק ----------
let AMB = null; // { chair }
function stage(M, E) {
  const V = E.api('vehicles'), N = npcOf(E);
  if (!M.ambVid || !V.get(M.ambVid)) {
    const q = E.shoulder(E.place('old_town_market', 'road'), 0.2);
    M.ambVid = E.spawnNpc(M, 'ambulance', q, { driver: 'none' });
    if (M.ambVid) { const h = openHood(E, M.ambVid, '#f2f2ee'); if (h) { h.set(1); M.ambHood = h; } }
  }
  const vid = M.ambVid;
  if (!vid) return;
  if (V.setSteam) V.setSteam(vid, true);
  const sp = specOf(E, vid), c = carPoint(E, vid, (sp.w || 2) / 2 + 1.5, -0.6);
  unprop(); // כניסה חוזרת לשלב — הכיסא הקודם לא נשאר בסצנה
  AMB = { chair: { x: c.x, z: c.z, h: c.h + Math.PI / 2 } };
  if (N && !N.get('shmuel')) { const a = carPoint(E, vid, (sp.w || 2) / 2 + 1.7, 0.9); addPerson(E, { id: 'shmuel', look: 'shmuel', char: 'shmuel', wave: true }, { x: a.x, z: a.z, heading: a.h + Math.PI / 2 }); }
}
function sitMenashe(E) {
  const N = npcOf(E), g = N && N.get('menashe');
  if (!N || !AMB) return;
  if (!g) N.spawn('menashe', { x: AMB.chair.x, z: AMB.chair.z, heading: AMB.chair.h });
  if (!AMB.prop) { const p = makeProp('wheelchair', {}), G = sceneGroup(E, 'story-wheelchair0'); G.add(p.group); G.position.set(AMB.chair.x, groundY(E, AMB.chair.x, AMB.chair.z), AMB.chair.z); G.rotation.y = -AMB.chair.h; AMB.prop = { p, G }; }
  seatOn({ pose: AMB.chair }, E, 'menashe');
}
function unprop() { if (AMB && AMB.prop) { AMB.prop.p.dispose(); AMB.prop.G.userData.dispose(); AMB.prop = null; } }

// מנשה מסובב את הכיסא אל יוסף כשהוא מתקרב ברגל (מדברים פנים אל פנים, לא אל הצד)
function chairToYosef(E, dt) {
  const c = AMB && AMB.chair, p = E.pos();
  if (!c || !AMB.prop || p.vid || D(p, c) > 9 || D(p, c) < 0.6) return;
  const e = Math.atan2(Math.sin(headingOf(p.x - c.x, p.z - c.z) - c.h), Math.cos(headingOf(p.x - c.x, p.z - c.z) - c.h));
  if (Math.abs(e) < 0.04) return;
  c.h += clamp(e, -dt * 1.8, dt * 1.8);
  AMB.prop.G.rotation.y = -c.h;
}
export const HANDLERS = { wheelchair, rescue };
export const HOOKS = {
  'm07.s1': { exit: unprop, enter(M, s, st, E) { stage(M, E); sitMenashe(E); }, tick(M, s, st, E, dt) { chairToYosef(E, dt); return null; } },
  'm07.s2': { exit: unprop, enter(M, s, st, E) { stage(M, E); sitMenashe(E); }, tick(M, s, st, E, dt) { chairToYosef(E, dt); return null; } },
  'm07.s3': { enter(M, s, st, E) { const a = AMB; if (!a) stage(M, E); unprop(); } },
  'm07.s4': { enter(M, s, st, E) { unprop(); if (M.ambHood && !E.api('vehicles').get(M.ambVid)) M.ambHood.dispose(); } },
};
