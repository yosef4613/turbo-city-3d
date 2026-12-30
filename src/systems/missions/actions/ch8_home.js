// הבית של יוסף בסיפור: h1 "המפתח השני", h2 "הערב שלפני", h3 "הכיסא במרפסת" (docs/v2/growth_home_script.md, data/story/missions_home.json).
// סוגי השלבים כאן: home_scene (סצנה מבוימת — השדה scene לפי docs/v2/story_tools.md), home_put (לוקחים ומניחים, גם בתוך הבית),
// home_hold (מחזיקים F: נתיך, הרכבת הטלסקופ), home_sleep (לילה ושמירה), home_film (הבית גדל — סרטון), home_peek (עדשת הטלסקופ),
// home_knock (הדפיקה בדלת), home_leave (כולם הולכים), home_land (המסוק יורד). HOOKS — ההעברות (deliver) אל הדלת של הבית.
// placeMenashe / clearMenashe — מנשה בכיסא במרפסת, לצילום של ההדלקה ב-m30.15 (מכונה 67).
import * as THREE from 'three';
import { makeProp } from './props.js';
import { scaffold, crane } from './ch8_props.js';
import { mat, cyl, box, LOOKS } from '../jobs/fx.js';
import { createDriver } from '../driver.js';
import { HANDLERS as STEPS } from '../steps.js'; // (מעגלי — נקרא רק בזמן משחק)
import { helicopter } from '../../home/house8/parts.js';
import { createBuilder } from '../../home/geom.js';
import {
  clamp, lerp, smooth, D, headingOf, wrap, KEY, player, house, spot, me, inside, putYosef, lock, guide, hop, fit, stage, byTable, overlay,
  room, roomCam, setTod, eveSpan, slowClock, houseDark, thickFog, house8Mesh, lot, gY, tableOf, homeApi, REAL, CFG, toLight, balconyOf, balconySeg,
} from './ch8_kit.js';

const EYE = 1.62;
const HAM = ['h8w0', 'h8w1', 'h8w2'];

// ---------- הליכה אל מקום (דרך הדלת והמדרגות) — משותף ----------
function nav(st, E, tg, r = 1.5) {
  const m = me(E), g = guide(E, tg), c = REAL.rt(E);
  // "נסה שוב" כשיוסף בתוך הבית: המנוע מחזיר את הגוף לנקודת הביקורת בחוץ — יוצאים גם מהחדר, שלא יישאר תקוע בין לבין
  if (m.in && D(E.pos(), spot(E, 'door')) > 9) { homeApi(E).exit(); st.near = false; return false; }
  if (m.in && (hop(E, g.here ? tg : { ...g, f: m.f }))) { st.near = false; return false; }
  // רחוק מהבית (יצאו משם, או נטענה שמירה): קודם חוזרים, ורק אז "לך אל ארון החשמל"
  if (!m.in) { const q = spot(E, 'park') || spot(E, 'door'); if (q && D(m, q) > 90 && D(tg, q) < 90) { /* יעד שלא בבית (h1.s1: הטנדר ליד המוסך) — ישר אליו */ st.nav = { x: q.x, z: q.z, y: q.y, here: false, label: 'הבית', text: m.vid ? 'סע אל הבית שעל הגבעה' : 'חזור אל הבית שעל הגבעה' }; st.d = D(m, q); st.near = false; st.req = null; REAL.setMark(c, null); return false; } }
  st.nav = g; st.d = D(m, g); st.near = !!g.here && st.d <= r && !m.vid && !m.climbing;
  if (m.vid && st.d < 30) { st.req = { foot: true }; } else st.req = null;
  if (st.near) REAL.setMark(c, null); else REAL.setMark(c, g.mx ?? g.x, g.mz ?? g.z, g.here ? 1.0 : 1.7, true, g.y);
  return st.near;
}
const navText = (st, walk, act) => { const g = st.nav; if (!g) return walk; if (g.stairs) return g.near ? `${KEY()} — ${g.text}` : `לך אל המדרגות`; return !g.here ? g.text : st.near ? act : walk; };
const navTarget = (st) => { const g = st.nav; if (!g || st.near || (g.stairs && g.near)) return null; return { x: g.x, z: g.z, radius: 1.4, label: g.label || st.label || '' }; };

// ---------- הסצנה ----------
// SCENES[id של השלב]: { at?(E,S) → העוגן, start(ctx), line: {'h1.13': fn(ctx)}, gap: {'h1.16': {sec, start, tick(t)}}, tick(ctx, dt), end(ctx), shots: {id או 'open'/'close': שוט} }
const SCENES = {};
const local = (a, r, f, u = 0) => ({ x: a.x + Math.cos(a.h) * r + Math.sin(a.h) * f, z: a.z + Math.sin(a.h) * r - Math.cos(a.h) * f, y: a.y + u });
function headOf(X, id) {
  if (id !== 'yosef') { const a = X.S.actors.get(id); if (a) return { ...a.head(), h: a.q.heading }; }
  const m = me(X.E); return { x: m.x, z: m.z, y: m.y + EYE, h: m.h };
}
const has = (X, id) => id === 'yosef' || X.S.actors.has(id);
// שוט: 'two' | 'over' | 'close' | 'wide' | 'prop' | {from:[ימין, למעלה, קדימה], at:[…], fov, to:{from,at}, sec}
function shoot(X, sh, who, other) {
  const { E, S, A } = X, f = A.f;
  const F = (c) => { const q = fit(E, c, f); return q; };
  const pick = (list) => { let b = null; for (const c of list) { const q = F(c), v = q.k - (c.cost || 0); if (!b || v > b.v + 0.02) b = { q, v }; } return b.q; };
  if (typeof sh === 'function') { const r = sh(X); S.cam.go(r.a, r.b, r.sec || 8); return; } // שוט שמחושב מהמקום עצמו: {a, b, sec}
  if (sh && typeof sh === 'object') {
    const one = (o) => { const p = local(A, o.from[0], o.from[2], o.from[1]), l = local(A, o.at[0], o.at[2], o.at[1]); return { x: p.x, y: p.y, z: p.z, lx: l.x, ly: l.y, lz: l.z, fov: o.fov || sh.fov || 46 }; };
    const a = sh.raw ? one(sh) : F(one(sh));
    if (sh.to) S.cam.go(a, sh.raw ? one({ ...sh, ...sh.to }) : F(one({ ...sh, ...sh.to })), sh.sec || 6); else drift(S, a);
    return;
  }
  if (who === 'yosef' && !other && !X.last) other = [...S.actors.keys()].find((i) => !HAM.includes(i));
  const a = headOf(X, has(X, who) ? who : X.last || 'yosef'), b = headOf(X, other && has(X, other) ? other : who === 'yosef' ? X.last || 'yosef' : 'yosef');
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.max(0.6, Math.hypot(dx, dz)), ux = dx / L, uz = dz / L;
  let c;
  if (sh === 'wide') {
    const ids = ['yosef', ...S.actors.keys()].filter((i) => !HAM.includes(i)); let cx = 0, cz = 0, cy = 0;
    const P = ids.map((i) => headOf(X, i)); for (const p of P) { cx += p.x / P.length; cz += p.z / P.length; cy += p.y / P.length; }
    const sp = Math.max(...P.map((p) => Math.hypot(p.x - cx, p.z - cz))) + 2.6;
    c = pick([0.55, -0.55, 0.95, -0.95, 0.15, Math.PI - 0.6].map((q, i) => { const h = A.h + Math.PI + q; return { x: cx + Math.sin(h) * sp, y: cy + 0.55, z: cz - Math.cos(h) * sp, lx: cx, ly: cy - 0.35, lz: cz, fov: 50, cost: i * 0.03 }; }));
  } else if (sh === 'close') {
    c = pick([0.5, -0.5].map((q) => { const h = headingOf(ux, uz) + q; return { x: a.x + Math.sin(h) * 1.25, y: a.y + 0.03, z: a.z - Math.cos(h) * 1.25, lx: a.x, ly: a.y - 0.08, lz: a.z, fov: 38 }; }));
  } else if (sh === 'over') {
    c = pick([1, -1].map((s) => ({ x: b.x + ux * 0.95 - uz * 0.52 * s, y: b.y + 0.1, z: b.z + uz * 0.95 + ux * 0.52 * s, lx: a.x, ly: a.y - 0.12, lz: a.z, fov: L > 2.4 ? 30 : 38 })));
  } else {
    const d = Math.max(2.3, L * 0.75 + 1.7), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, my = Math.min(a.y, b.y);
    c = pick([1, -1].map((s) => ({ x: mx - uz * d * s, y: my + 0.08, z: mz + ux * d * s, lx: mx, ly: my - 0.22, lz: mz, fov: 44 })));
  }
  drift(S, c);
}
// תזוזה איטית של המצלמה — שהתמונה תנשום
function drift(S, c) { const dx = c.lx - c.x, dz = c.lz - c.z, L = Math.hypot(dx, dz) || 1, k = 0.1; S.cam.go(c, { ...c, x: c.x - (dz / L) * k + (dx / L) * k, z: c.z + (dx / L) * k + (dz / L) * k }, 8); }

const fished = (E) => { try { return E.api('fishing').log().total > 0; } catch { return false; } };
function sceneBegin(M, s, st, E) {
  const S = st.S, SC = SCENES[s.id] || {}, sc = s.scene || {};
  const A = SC.at ? SC.at(E, S) : spot(E, sc.at);
  const X = (st.X = { E, S, M, s, st, A, last: null, line: null });
  A.y = Number.isFinite(A.y) ? A.y : gY(E, A.x, A.z);
  if (SC.keep) S.clear([...S.actors.keys()].filter((i) => SC.keep.includes(i) || (sc.cast || []).some((c) => c.char === i))); else if (sc.fresh !== false) S.clear((sc.cast || []).map((c) => c.char));
  putYosef(E, { ...A, h: A.h });
  if (SC.start) SC.start(X);
  for (const c of sc.cast || []) {
    const to = c.at ? spot(E, c.at) : c.to ? local(A, c.to[0], c.to[1]) : null, from = c.from ? local(A, c.from[0], c.from[1]) : null;
    if (!to) { S.actor(c.char, {}); continue; }
    const y = A.f != null ? A.y : undefined, p0 = from || to;
    const h0 = headingOf(A.x - to.x, A.z - to.z);
    const a = S.actor(c.char, { x: p0.x, z: p0.z, y, h: h0, npc: c.npc, look: SC.looks && SC.looks[c.char] });
    if (!a) continue;
    if (from) a.walk([{ ...to, y }], { face: h0, speed: c.speed || 1.5 });
    a.lookAt({ x: A.x, y: A.y + 1.55, z: A.z });
  }
  st.phase = 'play';
  // הרצף: פתיחה, שורה־שורה, סגירה
  const q = (st.q = []), shots = SC.shots || {};
  if (sc.open) q.push({ sec: sc.open.sec || 2, start: () => shoot(X, shots.open || sc.open.shot || 'wide', 'yosef') });
  (s.lines || []).filter((l) => l.need !== 'fish' || fished(E)).forEach((l, i) => { // need: 'fish' — רק למי שכבר תפס דג
    const gap = SC.gap && SC.gap[l.id];
    if (gap) q.push({ sec: gap.sec, start: () => gap.start && gap.start(X), tick: (dt, t) => gap.tick && gap.tick(X, dt, t) });
    q.push({ line: l, start: () => {
      const act = l.act || {}, on = S.actors.has(l.char), prev = X.last;
      X.line = l;
      const other = act.look && has(X, act.look) ? act.look : l.char === 'yosef' ? prev : 'yosef';
      const sh = shots[l.id] !== undefined ? shots[l.id] : act.shot || (!on && l.char !== 'yosef' ? null : i === 0 ? 'two' : i % 3 === 2 ? 'close' : 'over');
      if (sh) shoot(X, sh, l.char, other);
      if (l.char !== 'yosef') X.last = l.char;
      for (const [id, a] of S.actors) { if (HAM.includes(id)) continue; const t = id === l.char ? headOf(X, other || 'yosef') : headOf(X, l.char === 'yosef' || on ? l.char : 'yosef'); a.lookAt(t); if (!a.walking() && !a.sit() && !SC.stiff) { const h = headingOf(t.x - a.q.x, t.z - a.q.z); if (Math.abs(wrap(h - a.q.heading)) > (a.pin ? 9 : 0.6)) a.face(h); } }
      if (act.gesture && on) S.actors.get(l.char).gesture(act.gesture, 2.2);
      if (act.walk && on) { const p = local(A, act.walk[0], act.walk[1]); S.actors.get(l.char).walk([{ ...p, y: A.f != null ? A.y : undefined }], { face: headingOf(A.x - p.x, A.z - p.z) }); }
      if (SC.line && SC.line[l.id]) SC.line[l.id](X);
      if (on) S.actors.get(l.char).talk(true);
      st.said = false;
      E.say(M, { kind: (on || l.char === 'yosef') && !/בטלפון|בקשר|בשידור/.test(l.note || '') ? 'scene' : /בקשר|בשידור/.test(l.note || '') ? 'radio' : s.kind === 'scene' && !/בטלפון/.test(l.note || '') ? 'scene' : 'call', lines: [l] }, () => { if (st.X === X && X.line === l) { st.said = true; if (S.actors.has(l.char)) S.actors.get(l.char).talk(false); } });
    } });
  });
  if (s.handoff) q.push({ sec: 1.9, start: () => giveStart(X, s.handoff), tick: (dt, t) => giveTick(X, dt, t), end: () => giveEnd(X) });
  if (sc.close) q.push({ sec: sc.close.sec || 1.5, start: () => { if (SC.close) SC.close(X); if (shots.close !== null) shoot(X, shots.close || sc.close.shot || 'wide', 'yosef'); } });
  st.qi = -1; st.qt = 0; st.skip = 0;
  lock(E, true);
}
function sceneNext(st, X) {
  const cur = st.q[st.qi];
  if (cur && cur.end) cur.end();
  st.qi++; st.qt = 0;
  const b = st.q[st.qi];
  if (!b) return false;
  b.start();
  return true;
}
function giveStart(X, ho) {
  const { S } = X, g = S.actors.get(ho.from);
  const p = S.prop('gift', ho.prop.kind, ho.prop);
  X.gift = { p, a: g, big: p.size && p.size[0] > 0.2 };
  if (g) { if (g.held()) g.held().group.visible = false; g.gesture('give', 1.6); g.hold(null); }
  REAL.setPose(X.E, 'give', { prop: null });
  REAL.act(X.M, X.s, X.E, 'receive', p);
  shoot(X, 'two', ho.from, 'yosef');
}
function giveTick(X, dt, t) {
  const { p, a } = X.gift, m = me(X.E); if (!a) return;
  const k = smooth((t - 0.5) / 0.7), h1 = a.q.heading, f = (x, z, h, r, y) => ({ x: x + Math.sin(h) * r + Math.cos(h) * 0.12, z: z - Math.cos(h) * r + Math.sin(h) * 0.12, y });
  const A = f(a.q.x, a.q.z, h1, 0.5, m.y + 1.22), B = f(m.x, m.z, m.h, 0.5, m.y + 1.08);
  p.group.position.set(lerp(A.x, B.x, k), lerp(A.y, B.y, k), lerp(A.z, B.z, k));
  p.group.rotation.set(0, -h1, 0);
}
function giveEnd(X) { const ho = X.s.handoff; X.S.unprop('gift'); REAL.setPose(X.E, null, { prop: null }); if (ho.label) X.E.notify(ho.label, { kind: 'ok' }); }

const home_scene = {
  enter(M, s, st, E) { st.S = stage(E, M); st.req = null; st.phase = 'go'; st.label = (s.scene && s.scene.label) || ''; const SC = SCENES[s.id]; if (SC && SC.enter) SC.enter(E, st.S, M, s); },
  tick(M, s, st, E, dt) {
    const S = st.S, SC = SCENES[s.id] || {};
    S.tick(dt);
    if (st.phase === 'go') {
      const tg = SC.goal ? SC.goal(E, S) : spot(E, s.scene.at);
      if (!tg) return 'done';
      if (!nav(st, E, tg, s.radius || 6) || E.busy(M) && !SC.now) return null;
      st.phase = 'dark'; st.w = 0; REAL.setMark(REAL.rt(E), null); lock(E, true);
      E.api('ui').fade(true, 200); E.stepChanged(M);
      return null;
    }
    if (st.phase === 'dark') { st.w += dt; if (st.w > 0.25) { sceneBegin(M, s, st, E); sceneNext(st, st.X); E.api('ui').fade(false, 350); } return null; }
    const X = st.X, b = st.q[st.qi];
    if (inside(E) || !SC.free) putYosef(E, X.A);
    if (SC.tick) SC.tick(X, dt);
    st.qt += dt;
    // החזקת F — מדלגים על כל הסצנה (לחיצה — על שורה, במנוע)
    st.skip = E.actionDown && E.actionDown() ? st.skip + dt : 0;
    if (st.skip > 1.1) st.over = true;
    if (b && b.tick) b.tick(dt, st.qt);
    if (st.over || !b || (b.line ? st.said && st.qt > 0.4 : st.qt >= b.sec)) {
      if (st.over) { if (b && b.end) b.end(); if (SC.skip) SC.skip(X); if (s.handoff && !(b && b.end)) { giveEnd(X); } return 'done'; }
      if (!sceneNext(st, X)) return 'done';
    }
    return null;
  },
  target: (M, s, st) => (st.phase === 'go' ? navTarget(st) : null),
  objective: (M, s, st) => (st.phase === 'go' ? navText(st, s.go || s.objective, s.go || s.objective) : s.objective),
  exit(M, s, st, E) {
    const SC = SCENES[s.id];
    if (st.S) { st.S.cam.end(); for (const a of st.S.actors.values()) a.talk(false); }
    if (st.X && SC && SC.end) SC.end(st.X);
    REAL.setPose(E, null, { prop: null });
    lock(E, false);
  },
};

// ---------- לוקחים ומניחים ----------
// items: [{ prop:{kind,…}, from: 'drop0', to: 'bedTop', label, dest, pose, reach, act }] — אחד אחרי השני, גם דרך הדלת והמדרגות
const PUT = {}; // [step] → { enter(E,S), placed(E,S,i,prop,M,s), free, tick }
const home_put = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const S = (st.S = stage(E, M)), c = REAL.rt(E), P = PUT[s.id] || {};
    st.req = null; st.i = 0; st.phase = 'take';
    if (P.enter) P.enter(E, S, M, s);
    st.list = s.items.map((it) => {
      if (it.same) return null; // אותו חפץ, עוד מקום (שלושת המגשים)
      // החפץ כבר בעולם מהשלב הקודם (הונח ליד הדלת) או ביד — ממשיכים איתו; אחרת — מופיע במקום שלו
      const have = [...c.props].find((p) => p.kind === it.prop.kind && !p.ch8 && (p.state === 'placed' || p === c.hand));
      const at = it.from && spot(E, it.from);
      const p = have || REAL.spawnProp(c, it.prop.kind, it.prop, at || me(E));
      p.ch8 = true;
      if (have) c.placed = c.placed.filter((q) => q !== have);
      if (at && p !== c.hand && !have) REAL.placeAt(c, p, at);
      if (p === c.hand) st.phase = 'put';
      return p;
    });
    st.list.forEach((p, i) => { if (!p) st.list[i] = st.list[i - 1]; });
  },
  cur(s, st) { const it = s.items[st.i]; return { it, p: st.list[st.i] }; },
  tick(M, s, st, E, dt) {
    const S = st.S, c = REAL.rt(E), P = PUT[s.id] || {};
    S.tick(dt);
    if (P.tick) P.tick(E, S, dt, st);
    if (st.wait > 0) { st.wait -= dt; return null; }
    const { it, p } = home_put.cur(s, st);
    if (!it) return 'done';
    const w = p.group.position, fs = it.from && spot(E, it.from);
    const tg = st.phase !== 'take' ? home_put.dest(E, S, s, it, st.i) : { x: w.x, z: w.z, y: w.y, ...(fs && fs.f != null ? { f: fs.f } : {}) };
    if (!tg) return 'done';
    st.label = st.phase === 'take' ? it.label : it.dest || '';
    p.pulse = st.phase === 'take' && !!(st.nav && st.nav.here);
    nav(st, E, tg, it.reach || 1.7);
    return null;
  },
  dest(E, S, s, it, i) { const P = PUT[s.id]; return (P && P.dest && P.dest(E, S, i)) || spot(E, it.to); },
  interact(M, s, st, E) {
    if (!st.near || st.wait > 0) return false;
    const c = REAL.rt(E), S = st.S, { it, p } = home_put.cur(s, st), P = PUT[s.id] || {};
    if (st.phase === 'take') {
      p.pulse = false; p.glow(0);
      c.hand = p; REAL.setPose(E, it.pose || REAL.carryPose(it.prop, p), { prop: p.group });
      REAL.act(M, s, E, 'take', p); E.play('pickup');
      st.phase = 'put';
    } else {
      const at = home_put.dest(E, S, s, it, st.i), last = !s.items[st.i + 1] || !s.items[st.i + 1].same;
      if (last) { REAL.setPose(E, null, { prop: null }); c.hand = null; }
      if (P.place) P.place(E, S, st.i, p, at, M, s); else { REAL.placeAt(c, p, at); p.state = 'placed'; c.placed.push(p); }
      REAL.act(M, s, E, 'put', p); E.play('place');
      if (P.placed) P.placed(E, S, st.i, p, M, s);
      if (it.done) E.notify(it.done, { kind: 'ok' });
      st.i++; st.phase = s.items[st.i] && s.items[st.i].same ? 'put' : 'take';
      st.wait = (s.pause || 0.5);
    }
    E.stepChanged(M);
    return true;
  },
  target: (M, s, st) => (s.items[st.i] ? navTarget(st) : null),
  objective(M, s, st) {
    const it = s.items[st.i];
    if (!it) return s.objective;
    const n = s.items.length, cnt = n > 1 ? ` · ${st.i}/${n}` : '';
    return (st.phase === 'take' ? navText(st, it.go || `לך אל ${it.label}`, `${KEY()} — קח את ${it.label}`) : navText(st, `סחוב את ${it.label} ${it.dest}`, `${KEY()} — ${it.act || 'הנח את ' + it.label}`)) + cnt;
  },
  exit(M, s, st, E) { const c = REAL.rt(E); if (st.phase === 'put' && c.hand) { /* נשאר ביד לשלב הבא */ } if (st.list) for (const p of st.list) if (p) { p.pulse = false; } REAL.setMark(c, null); },
};

// ---------- מחזיקים F ----------
const HOLD = {}; // [step] → { spot, stand, begin(E,S), k(E,S,k), cam(E,S) , end(E,S), after: {sec, start, tick} }
const home_hold = {
  wantsInteract: () => true,
  enter(M, s, st, E) { st.S = stage(E, M); st.req = null; st.prog = 0; st.phase = 'walk'; const H = HOLD[s.id] || {}; if (H.enter) H.enter(E, st.S, M, s); },
  tick(M, s, st, E, dt) {
    const S = st.S, H = HOLD[s.id] || {}, sec = s.seconds || 3;
    S.tick(dt);
    if (H.tick) H.tick(E, S, dt);
    if (st.phase === 'after') {
      st.t += dt; if (H.after.tick) H.after.tick(E, S, st.t, dt);
      return st.t >= H.after.sec && !E.busy(M) ? 'done' : null;
    }
    const stand = spot(E, s.stand || s.at);
    if (!stand) return 'done';
    st.label = s.where || '';
    if (st.holding) {
      if (!st.auto && !E.actionDown()) home_hold.stop(st, E);
      else {
        st.prog += dt;
        const k = clamp(st.prog / sec);
        REAL.showBar({ label: s.label || 'עובדים…', k, hint: st.auto ? '' : `החזק ${KEY()}` });
        if (H.k) H.k(E, S, k);
        putYosef(E, stand);
        if ((st.snd = (st.snd || 0) - dt) <= 0) { st.snd = 0.8; E.play(s.sound || 'clank'); }
        if (k >= 1) {
          home_hold.stop(st, E, true);
          REAL.act(M, s, E, 'install', st.prop || null);
          if (H.end) H.end(E, S);
          if (s.done) E.notify(s.done, { kind: 'ok' });
          if (H.after) { st.phase = 'after'; st.t = 0; lock(E, true); if (H.after.start) H.after.start(E, S, M, s); if (s.lines && s.lines.length) E.say(M, { kind: s.kind || 'scene', lines: s.lines }); return null; }
          return 'done';
        }
      }
      return null;
    }
    nav(st, E, stand, 1.5);
    return null;
  },
  stop(st, E, fin) { if (st.posed) { st.posed = false; REAL.setPose(E, null, { prop: null }); st.S.cam.end(); lock(E, false); } st.holding = false; REAL.showBar(fin || !st.prog ? null : { label: 'המשך', k: st.prog / 3, hint: `החזק ${KEY()} כדי להמשיך` }); },
  interact(M, s, st, E) {
    if (!st.near || st.phase !== 'walk' || st.holding) return false;
    const H = HOLD[s.id] || {}, stand = spot(E, s.stand || s.at);
    st.holding = true; st.posed = true; st.auto = !E.actionDown(); st.near = false;
    putYosef(E, stand); lock(E, true);
    REAL.setMark(REAL.rt(E), null); REAL.setPose(E, s.pose || 'work', { prop: null });
    if (H.cam) st.S.cam.hold(H.cam(E, st.S));
    if (H.begin) H.begin(E, st.S);
    E.stepChanged(M);
    return true;
  },
  target: (M, s, st) => (st.phase === 'walk' && !st.holding ? navTarget(st) : null),
  objective: (M, s, st) => (st.phase === 'after' ? s.objective : st.holding ? `${s.label}… ${Math.round(clamp(st.prog / (s.seconds || 3)) * 100)}%` : navText(st, `לך אל ${s.where}`, `${KEY()} — החזק: ${s.label}`)),
  exit(M, s, st, E) { home_hold.stop(st, E, true); st.S && st.S.cam.end(); lock(E, false); REAL.setMark(REAL.rt(E), null); },
};

// ---------- לילה טוב: F במיטה, השיחה האחרונה של היום, חושך, ובוקר. המשחק נשמר ----------
const home_sleep = {
  wantsInteract: () => true,
  enter(M, s, st, E) { st.S = stage(E, M); st.req = null; st.phase = 'walk'; st.label = 'המיטה'; const H = PUT[s.id]; if (H && H.enter) H.enter(E, st.S, M, s); },
  tick(M, s, st, E, dt) {
    const S = st.S; S.tick(dt);
    const b = spot(E, 'bed');
    if (!b) return 'done';
    if (st.phase === 'walk') { nav(st, E, b, 1.9); return null; }
    st.t += dt;
    putYosef(E, st.sitAt);
    const H = homeApi(E);
    if (st.phase === 'sit') {
      // יושב על קצה המיטה, והטלפון
      if (!st.talk && st.t > 1.0) { st.talk = true; if (s.lines && s.lines.length) E.say(M, { kind: s.kind || 'call', lines: s.lines }, () => { st.said = true; }); else st.said = true; }
      if (st.said && st.t > 2.6) { st.phase = 'dark'; st.t = 0; E.api('ui').fade(true, 900); }
      return null;
    }
    if (st.phase === 'dark') {
      if (st.t > 1.3 && !st.slept) {
        st.slept = true;
        const to = s.until ?? 7; setTod(E, to, to < E.api('core').time().tod ? true : false);
        S.off('sit');
        // מתעוררים עם הפנים אל הדרך החוצה, ולא אל החלון שמעל המיטה
        try { const c = guide(E, spot(E, 'yard')), x = c.mx ?? c.x, z = c.mz ?? c.z; if (Math.hypot(x - b.x, z - b.z) > 0.3) st.sitAt = { ...st.sitAt, h: headingOf(x - b.x, z - b.z) }; } catch { /* בית בלי דרך */ }
        let saved = false; try { saved = !!E.api('core').save('auto'); } catch { /* */ }
        E.emit('home:slept', { to, saved, house: 'player', mission: M.id });
        E.notify(saved ? 'המשחק נשמר' : 'בוקר טוב', { kind: 'ok' });
        void H;
      }
      if (st.t > 2.2) { E.api('ui').fade(false, 1100); return 'done'; }
    }
    return null;
  },
  interact(M, s, st, E) {
    if (st.phase !== 'walk' || !st.near) return false;
    const S = st.S, b = spot(E, 'bed'), c = me(E), bt = spot(E, 'bedTop');
    st.phase = 'sit'; st.t = 0; st.sitAt = { ...b, h: headingOf(b.x - bt.x, b.z - bt.z) };
    if (Math.abs(bt.x - b.x) > Math.abs(bt.z - b.z)) st.sitAt.h = b.x > bt.x ? Math.PI / 2 : -Math.PI / 2;
    putYosef(E, st.sitAt); lock(E, true);
    REAL.setMark(REAL.rt(E), null); void c;
    // המצלמה: יוסף והמיטה, מהצד
    const h = st.sitAt.h, cand = [0.55, -0.55, 0.95, -0.95, 0.2].map((q) => fit(E, { x: b.x + Math.sin(h + q) * 2.5, y: b.y + 1.55, z: b.z - Math.cos(h + q) * 2.5, lx: b.x, ly: b.y + 0.95, lz: b.z, fov: 52 }, b.f)).sort((p, q) => q.k - p.k);
    drift(S, roomCam(E, st.sitAt) || cand[0]);
    REAL.setPose(E, 'give', { prop: null });
    if (s.lamp !== false) S.on('sit', () => {});
    REAL.act(M, s, E, 'sleep', null);
    E.stepChanged(M);
    return true;
  },
  target: (M, s, st) => (st.phase === 'walk' ? navTarget(st) : null),
  objective: (M, s, st) => (st.phase === 'walk' ? navText(st, 'לך למיטה', `${KEY()} — לישון`) : s.objective),
  exit(M, s, st, E) { st.S && st.S.cam.end(); REAL.setPose(E, null, { prop: null }); if (st.phase === 'dark') E.api('ui').fade(false, 900); lock(E, false); },
};

// ---------- אתר הבנייה ----------
function site(E, S, full) {
  if (S.data.site) return S.data.site;
  const h = house(E), m = h.m, g = new THREE.Group(); S.root.add(g);
  const c = lot((m.x0 + m.x1) / 2, 0), z1 = CFG.origin[1] + m.z1, x0 = CFG.origin[0] + m.x0, x1 = CFG.origin[0] + m.x1;
  const base = h.base, sc = [];
  const door = h.info.doorIn.x;
  // פיגום בחזית (עד הדלת) ובצד המזרחי
  const w = Math.max(4, door - 1.6 - x0), a = scaffold(w, full ? 6 : 2, 2);
  a.position.set(x0 + w / 2 - 0.2, gY(E, x0 + w / 2, z1 + 1) - 0.05, z1 + 0.95); g.add(a); sc.push(a);
  const b = scaffold(Math.min(8, m.D), full ? 6 : 2, 2); b.rotation.y = Math.PI / 2; b.position.set(x1 + 1.05, gY(E, x1 + 1, c.z - 2) - 0.05, CFG.origin[1] + m.z0 + Math.min(8, m.D) / 2 + 0.4); g.add(b); sc.push(b);
  const cr = crane(16); const cp = { x: x1 + 6.5, z: CFG.origin[1] - 3.5 }; cr.group.position.set(cp.x, gY(E, cp.x, cp.z), cp.z); g.add(cr.group);
  // חומרים על הדשא
  const pl = spot(E, 'pile');
  for (let i = 0; i < 3; i++) { const q = box(1.1, 0.55, 0.8, mat('#d9cdb4', { r: 0.95, m: 0 })); q.position.set(pl.x + 3.2 + i * 1.3, gY(E, pl.x + 3.2 + i * 1.3, pl.z) + 0.27, pl.z + 0.2); g.add(q); }
  const plat = gY(E, x0 + w / 2, z1 + 1) - 0.05;
  const ham = []; const spots = [[0.25, 0], [0.7, 0]];
  spots.forEach(([k], i) => { const ac = S.actor(HAM[i], { x: x0 + w * k, z: z1 + 0.95, y: plat + 2.03, h: 0, look: LOOKS[i ? 'youth' : 'worker'] }); if (ac) { const hm = S.prop('ham' + i, 'hammer', {}); ac.hold(hm, { z: 0.5, y: 1.28 }); ham.push(ac); } });
  const o = (S.data.site = { g, sc, cr, ham, t: 0, plat, w, x0, z1,
    tick(dt, fast = 1) {
      o.t += dt;
      cr.set(1.9 + Math.sin(o.t * 0.22 * fast) * 0.9, 8 + Math.sin(o.t * 0.31 * fast) * 2.5, 6 + Math.sin(o.t * 0.4 * fast) * 2.4);
      ham.forEach((q, i) => { const on = Math.sin(o.t * 6.5 + i * 2) > 0; if (on !== q.on) { q.on = on; E.api('npc').point(q.npc, on); if (!on && !o.mute && i === 0) E.play('clank'); } });
    } });
  S.on('site', () => { for (const q of sc) { q.userData.dispose(); } cr.dispose(); g.removeFromParent(); for (const id of HAM) S.drop(id); for (let i = 0; i < 2; i++) S.unprop('ham' + i); S.data.site = null; });
  return o;
}

// ---------- הבית גדל: 11 שניות. F — דילוג ----------
const GIFT = { h1: [2], h2: [3, 4], h3: [5, 6, 7] }; // הרמות שהסיפור נותן במתנה בכל משימה
function refund(E, M) {
  // מי שכבר קנה לבד — מקבל את הכסף בחזרה (פעם אחת)
  const H = homeApi(E), lv = H.levels(), list = H.levelsList(), Ms = E.api('missions');
  let sum = 0;
  for (const n of GIFT[M.id] || []) { if (lv.ext >= n) sum += list[n - 1].price; if (lv.int >= n) sum += list[n - 1].price; }
  if (!sum || Ms.flag('home_gift_' + M.id)) return 0;
  Ms.setFlag('home_gift_' + M.id, true);
  E.api('economy').add(sum, 'home:refund');
  return sum;
}
const home_film = {
  wantsInteract: (M, s, st) => st.phase === 'film',
  enter(M, s, st, E) {
    st.S = stage(E, M); st.req = null; st.phase = 'go'; st.t = 0;
    const h = house(E);
    if (!h) { st.none = true; return; }
    if (h.ext >= s.level) {
      const back = refund(E, M);
      if (h.int < s.level) h.H.grant('int', s.level);
      if (back) E.notify(`הבית כבר גדול — מה ששילמת חוזר אליך: ₪${E.nf(back)}`, { kind: 'ok', ms: 5000 });
      st.none = true;
    } else { refund(E, M); E.api('missions').setFlag('home_gift_' + M.id, true); }
  },
  tick(M, s, st, E, dt) {
    const S = st.S;
    if (st.none) { S.tick(dt); return 'done'; }
    if (st.phase === 'go') {
      S.tick(dt);
      const h = house(E), m = me(E), tg = m.in ? spot(E, 'mat') : { ...lot((h.m.x0 + h.m.x1) / 2, 3) };
      if (m.in || D(m, tg) > 45) { nav(st, E, m.in ? spot(E, 'yard') : { ...spot(E, 'park') }, 40); return null; }
      if (E.busy(M)) return null;
      st.phase = 'film'; st.t = 0; st.stage = 0; REAL.setMark(REAL.rt(E), null);
      lock(E, true); E.api('ui').fade(true, 220); E.stepChanged(M);
      return null;
    }
    st.t += dt; S.t += dt;
    for (const a of S.actors.values()) a.step(dt);
    S.cam.tick(dt);
    const sec = s.sec || 11, k = clamp((st.t - 0.4) / sec), C = E.api('core');
    if (st.stage === 0 && st.t > 0.3) {
      st.stage = 1;
      const h = house(E); st.old = h.m.nf * h.m.fh; st.nf0 = h.m.nf;
      try { player(E).setHidden(true); } catch { /* */ }
      S.on('hidden', () => { try { player(E).setHidden(false); } catch { /* */ } });
      for (const p of REAL.rt(E).placed) p.group.visible = p.kind === 'fuse_box' ? false : p.group.visible;
      st.site = site(E, S, true); st.site.mute = false;
      { const q = !s.tod ? [C.time().tod, C.time().tod + 0.4] : s.sameDay ? eveSpan(C.time(), s.tod) : s.tod; st.tod0 = q[0]; st.tod1 = q[1]; }
      if (s.tod) setTod(E, st.tod0);
      if (s.night) nightLamps(E, S);
      st.shot = 0; E.api('ui').fade(false, 420);
      S.loop('crane', 'crane', 0.35);
    }
    if (st.stage === 0) return null;
    const h = house(E), sc = st.site, L = h.L, cx = (L.cx0 + L.cx1) / 2, W = L.cx1 - L.cx0;
    sc.tick(dt, 2.2);
    if ((st.ck = (st.ck || 0) + dt) > 0.1 && !st.fin) { st.ck = 0; if (s.tod) setTod(E, lerp(st.tod0, st.tod1, smooth(k))); }
    // המצלמה: סיבוב איטי מול החזית; אחרי ההחלפה — מהצד השני, ובסוף מלפנים
    const big = W > 20, R = big ? 23 : 14 + W * 0.62, cam = (ang, r, up0, ly) => { const up = big ? up0 + 5.5 : up0, a = big ? ang * 0.45 : ang, c = lot(cx + Math.sin(a) * r, L.main.z1 + Math.cos(a) * r - 2), l = lot(cx, L.main.z1 - 3); return { x: c.x, y: h.base + up, z: c.z, lx: l.x, ly: h.base + ly, lz: l.z, fov: big ? 62 : 50 }; };
    const top = L.main.nf * L.main.fh;
    if (st.stage === 1) {
      S.cam.hold(cam(lerp(-0.62, -0.42, k / 0.25), R, 5.5, top * 0.55 + 1));
      for (const q of sc.sc) q.scale.y = smooth(k / 0.14);
      if (k > 0.22) { st.stage = 2; st.bt = 0; E.api('ui').fade(true, 160); }
    } else if (st.stage === 2) {
      st.bt += dt;
      if (st.bt > 0.2) {
        const H = h.H; H.grant('ext', s.level); if (h.int < s.level) H.grant('int', s.level);
        const h2 = house(E), R0 = REAL.rt(E); for (const p of [...R0.props]) if (p.kind === 'beam') REAL.dropProp(R0, p);
        S.off('rope0'); S.off('rope1'); S.data.up = [];
        // הבמה עוברת לבית החדש
        S.off('site'); st.site = site(E, S, true);
        if (s.night) nightLamps(E, S);
        st.rise = riser(E, h2); st.y0 = h2.m.nf > st.nf0 ? st.old : 0.5; st.y1 = h2.m.nf * h2.m.fh + 5.2;
        st.rise.set(st.y0);
        if (s.level >= 7) padHeli(E, S, false);
        st.stage = 3; E.api('ui').fade(false, 300);
        E.play('level');
      }
    } else if (st.stage === 3) {
      const q = smooth((k - 0.26) / 0.5);
      if ((st.rk = (st.rk || 0) + dt) > 0.06 || q >= 1) { st.rk = 0; st.rise.set(lerp(st.y0, st.y1, q)); }
      S.cam.hold(cam(lerp(0.62, 0.12, smooth((k - 0.24) / 0.6)), R * lerp(0.92, 1, q), 6 + q * 1.5, top * 0.5 + 0.8));
      if (k > 0.75 && sc.ham.length) { for (const id of HAM) S.drop(id); sc.ham.length = 0; }
      if (k > 0.78) for (const x of sc.sc) x.scale.y = Math.max(0.001, 1 - smooth((k - 0.78) / 0.08));
      if (k > 0.86) { st.stage = 4; st.rise.done(); S.unloop('crane'); S.off('site'); S.off('lamps'); if (s.tod) setTod(E, st.tod1); st.fin = true; E.play('level'); }
    } else if (st.stage === 4) {
      S.cam.hold(cam(lerp(0.12, -0.05, smooth((k - 0.86) / 0.14)), R * lerp(1, 0.86, smooth((k - 0.86) / 0.14)), 7 - (k - 0.86) * 12, top * 0.5 + 0.6));
      if (k >= 1 && !st.say) {
        st.say = true;
        if (s.lines && s.lines.length) E.say(M, { kind: s.kind || 'scene', lines: s.lines }, () => { st.said = true; }); else st.said = true;
      }
      if (st.said) return 'done';
    }
    return null;
  },
  // F: ישר לבית הגמור
  interact(M, s, st, E) {
    if (st.phase !== 'film' || st.stage < 1 || st.stage === 2 || E.busy(M)) return false;
    const S = st.S, h = house(E);
    if (h.ext < s.level) { h.H.grant('ext', s.level); if (h.int < s.level) h.H.grant('int', s.level); if (s.level >= 7) padHeli(E, S, false); }
    if (st.rise) st.rise.done();
    S.off('site'); S.off('lamps'); S.unloop('crane'); if (s.tod) setTod(E, st.tod1);
    st.stage = 4; st.t = 0.4 + (s.sec || 11); st.fin = true;
    return true;
  },
  target: (M, s, st) => (st.phase === 'go' ? navTarget(st) : null),
  objective: (M, s, st) => (st.phase === 'film' ? `${s.objective} · ${KEY()} — דילוג` : navText(st, 'חזור אל הבית', 'חזור אל הבית')),
  exit(M, s, st, E) {
    const S = st.S;
    if (st.rise) st.rise.done();
    if (S) { S.cam.end(); S.off('site'); S.off('lamps'); S.off('hidden'); S.unloop('crane'); }
    // הבית החדש גדול יותר, ועומד גם במקום שבו יוסף והחפצים חיכו: עוברים אל מול הדלת החדשה (אחרת יוסף נשאר בתוך הקיר)
    if (st.stage >= 3 && !me(E).in) {
      const y = spot(E, 'yard'), R0 = REAL.rt(E); let i = 0;
      if (y && !E.pos().vid) player(E).teleport(y.x, y.z, y.h);
      for (const p of R0.placed) if (p.state === 'placed' && p.kind !== 'fuse_box' && i < 3) { const q = spot(E, 'drop' + i++); if (q) REAL.placeAt(R0, p, { ...q, h: Math.PI }); }
    }
    lock(E, false);
  },
};
// הבית "צומח": כל מה שמעל קו הבנייה נלחץ אליו, והקו עולה (על עותק של המיקומים; בסוף — המקור)
function riser(E, h) {
  const parts = ['house8-near', 'house8-near-glass'].map((n) => house8Mesh(E, n)).filter(Boolean).map((m) => ({ a: m.geometry.attributes.position, m }));
  const y0 = h.base - h.info.y0, list = [];
  for (const p of parts) {
    const P = p.a.array, idx = [];
    for (let i = 0; i < P.length; i += 3) { if (P[i + 1] <= y0 + 0.3) continue; for (const s of h.L.sites) if (P[i] > s.x0 - 1.4 && P[i] < s.x1 + 1.4 && P[i + 2] > s.z0 - 1.4 && P[i + 2] < s.z1 + 2.6) { idx.push(i + 1); break; } }
    const I = Uint32Array.from(idx), Y = new Float32Array(I.length); for (let i = 0; i < I.length; i++) Y[i] = P[I[i]];
    list.push({ a: p.a, P, I, Y });
  }
  let fin = false;
  return {
    // הגג לא נראה עד שהקירות עומדים (אחרת הוא "שטיח" על הקומה שנבנית)
    set(top) { if (fin) return; const c = y0 + top, wall = y0 + h.m.nf * h.m.fh, hid = c < wall - 0.02, low = y0 - 1.5; for (const q of list) { for (let i = 0; i < q.I.length; i++) { const v = q.Y[i]; q.P[q.I[i]] = v < c ? v : hid && v > wall + 0.06 ? low : c; } q.a.needsUpdate = true; } },
    done() { if (fin) return; fin = true; for (const q of list) { for (let i = 0; i < q.I.length; i++) q.P[q.I[i]] = q.Y[i]; q.a.needsUpdate = true; } },
  };
}
// עבודת לילה: שני בלוני תאורה על עמודים (חומר זוהר, בלי אור חי) ואלומות רכות
let BEAM = null;
function beamMat() {
  if (BEAM) return BEAM;
  const c = document.createElement('canvas'); c.width = 8; c.height = 128; const q = c.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); q.fillStyle = g; q.fillRect(0, 0, 8, 128);
  const t = new THREE.CanvasTexture(c);
  BEAM = new THREE.MeshBasicMaterial({ map: t, color: 0xffe9b8, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  return BEAM;
}
function cone(r0, r1, len) { const g = new THREE.CylinderGeometry(r1, r0, len, 18, 1, true).translate(0, len / 2, 0); const m = new THREE.Mesh(g, beamMat()); m.userData.shadow = false; m.renderOrder = 3; return m; }
let GLOW = null;
function glow(color, size, op = 0.9) {
  if (!GLOW) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64); GLOW = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size); s.userData.shadow = false; return s;
}
function nightLamps(E, S) {
  S.off('lamps');
  const h = house(E), g = new THREE.Group(); S.root.add(g);
  for (const [x, z, s] of [[h.L.cx0 - 2, h.m.z1 + 4.5, 1], [Math.min(h.L.cx1 + 2, 19), h.m.z1 + 5, -1]]) {
    const p = lot(x, z), y = gY(E, p.x, p.z), pole = cyl(0.05, 6, mat('#3a3f45')); pole.position.set(p.x, y + 3, p.z); g.add(pole);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), mat('#fff6df', { e: 0xfff0c8, ei: 2.2 })); ball.position.set(p.x, y + 6.3, p.z); g.add(ball);
    const gl = glow(0xffe6b0, 9, 0.5); gl.position.copy(ball.position); g.add(gl);
    const c = cone(0.4, 5, 13); c.position.copy(ball.position); c.rotation.z = s * 1.9; c.rotation.y = s * 0.35; g.add(c);
  }
  S.on('lamps', () => { g.traverse((o) => { if (o.geometry && o.isMesh && o.geometry.type !== 'CylinderGeometry') o.geometry.dispose(); if (o.isSprite) o.material.dispose(); }); g.removeFromParent(); });
}

// ---------- המסוק ----------
// המסוק החונה של המנחת הוא חלק מהרשת של הבית — מסתירים אותו (המשולשים שלו נלחצים לנקודה) עד שהמסוק שלנו נוחת
function padHeli(E, S, show) {
  S.off('padheli');
  if (show) return;
  const h = house(E), P = h && h.L.pad; if (!P) return;
  const top = spot(E, 'pad').y - h.info.y0, ry = 0.35, c = Math.cos(ry), s = Math.sin(ry), saved = [];
  for (const n of ['house8-near', 'house8-near-glass']) {
    const m = house8Mesh(E, n); if (!m) continue;
    const at = m.geometry.attributes.position, A = at.array, is = (i) => {
      const dx = A[i] - P.x - 0.3, dy = A[i + 1] - top, dz = A[i + 2] - P.z + 0.2, x = dx * c - dz * s, z = dx * s + dz * c, r = Math.hypot(x, z);
      return dy > 0.012 && ((r < 2.7 && dy < 2.5) || (Math.abs(x) < 0.65 && z > 1.3 && z < 5.75 && dy > 1.2) || (r < 5.45 && dy > 2.2 && dy < 2.32));
    };
    const old = []; for (let i = 0; i < A.length; i += 9) if (is(i) && is(i + 3) && is(i + 6)) { old.push([i, A.slice(i, i + 9)]); for (let k = 0; k < 9; k += 3) { A[i + k] = P.x; A[i + k + 1] = top - 0.2; A[i + k + 2] = P.z; } }
    at.needsUpdate = true; saved.push({ at, A, old });
  }
  S.on('padheli', () => { for (const q of saved) { for (const [i, v] of q.old) q.A.set(v, i); q.at.needsUpdate = true; } });
}
// המסוק שלנו: אותו מודל בדיוק (house8/parts.js), עם רוטור מסתובב
function flyer(E, S) {
  if (S.data.heli) return S.data.heli;
  const B = createBuilder(), G = createBuilder(); helicopter(B, G, 0, 0, 0, 0);
  const near = house8Mesh(E, 'house8-near'), g = new THREE.Group(), rotor = new THREE.Group();
  const whole = B.build(), P = whole.attributes.position, blade = [], body = [];
  for (let i = 0; i < P.count; i += 3) (P.getY(i) > 2.249 && P.getY(i + 1) > 2.249 && P.getY(i + 2) > 2.249 ? blade : body).push(i, i + 1, i + 2);
  const sub = (list, dz) => { const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(whole.attributes)) { const o = new a.array.constructor(list.length * a.itemSize); list.forEach((v, j) => { for (let e = 0; e < a.itemSize; e++) o[j * a.itemSize + e] = a.array[v * a.itemSize + e]; }); q.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); } if (dz) q.translate(0, 0, dz); return q; };
  const mb = new THREE.Mesh(sub(body), near.material), mr = new THREE.Mesh(sub(blade, -0.1), near.material), mg = new THREE.Mesh(G.build(), near.material);
  whole.dispose();
  rotor.position.z = 0.1; rotor.add(mr); g.add(mb, mg, rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fb0c0, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })); disc.position.y = 2.3; rotor.add(disc);
  const lampR = glow(0xff4030, 1.6), lampG = glow(0x40ff80, 1.3), nose = glow(0xfff2cc, 3.4, 0.8), beam = cone(0.15, 3.2, 26);
  lampR.position.set(-0.9, 1.0, 0); lampG.position.set(0.9, 1.0, 0); nose.position.set(0, 0.7, -2.2); beam.position.set(0, 0.5, -1.6); beam.rotation.x = Math.PI;
  g.add(lampR, lampG, nose, beam);
  S.root.add(g);
  const o = (S.data.heli = { g, y: 60, v: 24, t: 0, rotor, disc, beam, nose,
    tick(dt) { o.t += dt; rotor.rotation.y += o.v * dt; disc.material.opacity = clamp(o.v / 24) * 0.16; lampR.visible = Math.sin(o.t * 5) > 0; lampG.visible = !lampR.visible; },
    place(p, y, h2, tilt = 0) { g.position.set(p.x, y, p.z); g.rotation.set(tilt, -h2, 0, 'YXZ'); } });
  S.on('heli', () => { g.traverse((q) => { if (q.isMesh) q.geometry.dispose(); if (q.isSprite) q.material.dispose(); }); disc.material.dispose(); g.removeFromParent(); S.data.heli = null; S.unloop('heli'); });
  return o;
}

// ---------- h1: עדשת הטלסקופ ----------
const LH = { x: 196, z: 2050, H: 34, r: 6 };
const lhR = (y) => LH.r * (1 - 0.32 * clamp((y - 3) / (LH.H - 9)));
const home_peek = {
  wantsInteract: (M, s, st) => st.phase === 'walk',
  enter(M, s, st, E) { st.S = stage(E, M); st.req = null; st.phase = 'walk'; st.label = 'הטלסקופ'; scopeSet(E, st.S, 1); HOLD['h1.s10'].cast(E, st.S); },
  tick(M, s, st, E, dt) {
    const S = st.S; S.tick(dt);
    const p = spot(E, 'scope');
    if (!p) return 'done';
    if (st.phase === 'walk') { nav(st, E, { ...p, x: p.x - Math.sin(p.h) * 0.75, z: p.z + Math.cos(p.h) * 0.75 }, 2); return null; }
    st.t += dt;
    putYosef(E, { ...p, x: p.x - Math.sin(p.h) * 0.75, z: p.z + Math.cos(p.h) * 0.75, h: p.h });
    const L = s.lines, say = (i, then) => { if (st.sent !== i) { st.sent = i; st.ok = false; E.say(M, { kind: 'scene', lines: [L[i]] }, () => { st.ok = true; }); } if (st.ok) then(); };
    const g0 = gY(E, LH.x, LH.z) - 0.5, dir = { x: 0.931, z: -0.365 };
    const view = (d, y, ly, fov, sx = 0) => ({ x: LH.x + dir.x * d - dir.z * sx, y: g0 + y, z: LH.z + dir.z * d + dir.x * sx, lx: LH.x, ly: g0 + ly, lz: LH.z, fov });
    if (st.phase === 'aim') {
      // מסתכלים מעל הגגות, עוד בלי פוקוס, מחפשים
      const k = smooth(st.t / 2.6), a = p.h + lerp(0.42, 0.0, k), y = p.y + 1.45;
      overlay('scope', clamp(st.t / 0.5, 0.05, 1));
      S.cam.hold({ x: p.x + Math.sin(p.h) * 0.9, y, z: p.z - Math.cos(p.h) * 0.9, lx: p.x + Math.sin(a) * 100, ly: y + lerp(4, -2.5, k) + Math.sin(st.t * 3) * 0.25, lz: p.z - Math.cos(a) * 100, fov: lerp(34, 13, k) });
      if (st.t > 2.8) { st.phase = 'fly'; st.t = 0; overlay('scope', 0.06); }
    } else if (st.phase === 'fly') {
      // מעל הטיילת והמפרץ, אל המגדלור הכבוי
      const k = smooth(st.t / 4.4), d = lerp(1150, 128, k);
      overlay('scope', clamp(st.t / 0.35, 0.06, 1));
      S.cam.hold(view(d, lerp(120, 26, k), lerp(20, 17, k), lerp(26, 21, k), Math.sin(st.t * 1.7) * 2 * (1 - k)));
      if (st.t > 4.6) { st.phase = 'see'; st.t = 0; }
    } else {
      const w = Math.sin(st.t * 1.1) * 0.35;
      if (st.phase !== 'last' && st.phase !== 'end') S.cam.hold(view(128, 26 + w * 0.5, 17 + w * 0.25, st.phase === 'light' || st.phase === 'gone' ? 17 : 21, w));
      if (st.phase === 'see') say(0, () => { st.phase = 'hush'; st.t = 0; });
      else if (st.phase === 'hush') { if (st.t > 2.0) { st.phase = 'light'; st.t = 0; st.g = glow(0xffd890, 2.6, 1); st.dot = glow(0xffffff, 0.9, 1); S.root.add(st.g, st.dot); REAL.act(M, s, E, 'show', null); } }
      else if (st.phase === 'light') {
        // נקודת אור עולה בלולאה סביב המגדל — כמו מישהו במדרגות — עוצרת, ונכבית
        const T = 6.4, k = clamp(st.t / T), y = lerp(5, 20, k < 0.75 ? k / 0.75 : 1), a0 = Math.atan2(dir.z, dir.x), a = a0 - 1.15 + 2.1 * (k < 0.75 ? k / 0.75 : 1), r = lhR(y) + 0.25;
        const v = k < 0.94 ? 0.75 + 0.25 * Math.sin(st.t * 9) : 0;
        for (const q of [st.g, st.dot]) { q.position.set(LH.x + Math.cos(a) * r, g0 + y + Math.abs(Math.sin(st.t * 4)) * 0.12, LH.z + Math.sin(a) * r); q.material.opacity = v; }
        if (st.t > T) { for (const q of [st.g, st.dot]) { q.removeFromParent(); q.material.dispose(); } st.phase = 'gone'; st.t = 0; }
      } else if (st.phase === 'gone') { if (st.t > 0.7) say(1, () => { st.phase = 'last'; st.t = 0; }); }
      else if (st.phase === 'last') {
        // מרימים את הראש מהעדשה: יוסף ויוני, והמפרץ החשוך
        overlay(null);
        const y = S.actors.get('yoni'), m = me(E), f = p.h + Math.PI;
        if (!st.cut) { st.cut = true; if (y) y.lookAt({ x: m.x, y: m.y + 1.5, z: m.z }); drift(S, fit(E, { x: p.x - Math.sin(f) * 1.7 + Math.cos(f) * 0.9, y: p.y + 1.75, z: p.z + Math.cos(f) * 1.7 + Math.sin(f) * 0.9, lx: m.x, ly: m.y + 1.45, lz: m.z, fov: 50 }, null)); }
        say(2, () => { if (st.t > 1.2) { st.phase = 'end'; st.t = 0; E.api('ui').fade(true, 500); } });
      } else if (st.t > 0.7) { E.api('ui').fade(false, 900); return 'done'; }
    }
    return null;
  },
  interact(M, s, st, E) {
    if (!st.near || st.phase !== 'walk') return false;
    const C = E.api('core').time(); if (C.tod < 20.2 && C.tod > 6) setTod(E, 20.3);
    st.phase = 'aim'; st.t = 0; REAL.setPose(E, 'look', { prop: null }); lock(E, true); REAL.setMark(REAL.rt(E), null); REAL.act(M, s, E, 'peek', null);
    E.stepChanged(M);
    return true;
  },
  target: (M, s, st) => (st.phase === 'walk' ? navTarget(st) : null),
  objective: (M, s, st) => (st.phase === 'walk' ? navText(st, 'לך אל הטלסקופ', `${KEY()} — הסתכל בעדשה`) : st.phase === 'light' || st.phase === 'gone' ? 'מישהו שם' : s.objective),
  exit(M, s, st, E) { overlay(null); if (st.g) for (const q of [st.g, st.dot]) q.removeFromParent(); if (st.S) st.S.cam.end(); REAL.setPose(E, null, { prop: null }); lock(E, false); },
};
function scopeSet(E, S, k) { const p = spot(E, 'scope'); if (!p) return null; const q = S.prop('scope', 'telescope', {}, p); q.open(k); return q; }

// ---------- h2: הדפיקה ----------
function blueWindows(E, S) {
  if (S.data.blue) return S.data.blue;
  const h = house(E), g = new THREE.Group(); S.root.add(g);
  const m = new THREE.MeshBasicMaterial({ color: 0x2a62ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  for (const o of h.m.openings) if (o.f === 0 && (o.side === 'S' || o.side === 'E' || o.side === 'W') && o.kind !== 'door') {
    const w = o.b - o.a, hh = o.hi - o.lo, q = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), m), y = h.base + (o.lo + o.hi) / 2;
    if (o.side === 'S') { const p = lot(h.m.x0 + (o.a + o.b) / 2, h.m.z1 - 0.1); q.position.set(p.x, y, p.z); } else { const p = lot(o.side === 'E' ? h.m.x1 - 0.1 : h.m.x0 + 0.1, h.m.z0 + (o.a + o.b) / 2); q.position.set(p.x, y, p.z); q.rotation.y = Math.PI / 2; }
    g.add(q);
  }
  S.data.blue = { k: 1, t: 0, tick(dt) { this.t += dt; const a = Math.max(0, Math.sin(this.t * 7)) * this.k; m.opacity = 0.55 * a; overlay(this.k > 0.02 ? 'blue' : null, Math.round(a * 8) / 8 || 0.02); } };
  S.on('blue', () => { overlay(null); m.dispose(); g.traverse((o) => o.isMesh && o.geometry.dispose()); g.removeFromParent(); S.data.blue = null; });
  return S.data.blue;
}
const home_knock = {
  enter(M, s, st, E) { st.S = stage(E, M); st.req = null; st.phase = 'need'; st.t = 0; st.label = 'הדלת'; },
  tick(M, s, st, E, dt) {
    const S = st.S; S.tick(dt);
    if (S.data.blue) S.data.blue.tick(dt);
    const d = spot(E, 'mat');
    if (st.phase === 'need') { if (!inside(E)) { nav(st, E, d, 9); return null; } guests(E, S); st.phase = 'start'; st.t = 0; return null; }
    if (st.phase === 'start') {
      blueWindows(E, S); copCar(E, S);
      lock(E, true);
      for (const a of S.actors.values()) { a.talk(false); a.lookAt({ x: d.x, y: d.y + 1.4, z: d.z }); }
      E.play('clank'); st.kn = 0; st.phase = 'hush'; st.t = 0; E.stepChanged(M);
      const t = spot(E, 'table'), h = house(E), tb = tableOf(h);
      // כל השולחן, ראש אחרי ראש מסתובב אל הדלת, והחלון כחול
      S.cam.go(...[0, 0.5].map((q) => fit(E, { x: t.x - tb.w / 2 - 1.9 + q, y: t.y + 1.75, z: t.z - 1.2, lx: t.x + 0.5, ly: t.y + 1.05, lz: t.z + 0.35, fov: 62 }, 0)), 5);
      return null;
    }
    st.t += dt;
    if (st.phase === 'hush') {
      const beats = [0, 0.35, 0.7, 2.6, 2.95]; if (st.kn < beats.length && st.t > beats[st.kn]) { st.kn++; try { E.api('audio').play('clank', { volume: 0.9, x: d.x, z: d.z }); } catch { /* */ } }
      if (st.t > 4.2) { st.phase = 'walk'; S.cam.end(); lock(E, false); E.stepChanged(M); }
      return null;
    }
    // הדלת נפתחת כשמגיעים אליה, בלי כפתור: מי שהמשיך ללכת כדי ללחוץ F יצא בטעות החוצה (הסף רגיש להליכה)
    nav(st, E, d, 1.8);
    if (!st.near || !inside(E)) return null;
    REAL.act(M, s, E, 'open', null); E.play('doorOpen');
    return 'done';
  },
  target: (M, s, st) => (st.phase === 'walk' || st.phase === 'need' ? navTarget(st) : null),
  objective: (M, s, st) => (st.phase === 'hush' || st.phase === 'start' ? 'דפיקה בדלת' : navText(st, 'לך לפתוח את הדלת', 'לך לפתוח את הדלת')),
  exit(M, s, st, E) { st.S && st.S.cam.end(); lock(E, false); REAL.setMark(REAL.rt(E), null); },
};
function copCar(E, S) {
  if (S.cars.has('cop')) return S.cars.get('cop');
  const p = lot(-13.5, 0.3), v = E.api('vehicles').spawn('police', { x: p.x, z: p.z, heading: Math.PI / 2 }, { driver: 'none' });
  if (v) S.cars.set('cop', v);
  return v;
}
// האורחים סביב השולחן: נחום ליד המפה, שוקי, שמואל, יוני ושבתאי — והמפה והמגשים שכבר על השולחן
const SEATS = { nahum: [0, 0.72], shuki: [3, 0.5], shabtai: [1, 1.04], shmuel: [0, 0.18], yoni: [2, 0.5] };
// מי שיושב: על הכיסא הקרוב למקום שלו (נחום עומד ליד המפה, ויוני עומד — הוא תמיד בדרך לקום)
const SITS = ['shuki', 'shabtai', 'shmuel'];
function chairFor(E, id, taken) {
  const h = house(E), t = tableOf(h), p = byTable(E, ...SEATS[id]); if (!t || !p) return null;
  let best = null, bd = 1.5;
  for (const c of h.g[0].items) {
    if (c.seat !== t.it || taken.has(c)) continue;
    const u = (c.x0 + c.x1) / 2, v = (c.y0 + c.y1) / 2;
    const q = room(h, 0, u, v), d = D(q, p); if (d < bd && D(q, me(E)) > 0.7) { bd = d; const k = room(h, 0, clamp(u, t.it.x0 + 0.1, t.it.x1 - 0.1), clamp(v, t.it.y0 + 0.1, t.it.y1 - 0.1)); best = { c, ...q, h: headingOf(k.x - q.x, k.z - q.z) }; }
  }
  return best;
}
function guests(E, S, trays = 3) {
  if (!inside(E)) return;
  const taken = (S.data.chairs ||= new Set());
  for (const id of SITS) if (!S.actors.has(id)) {
    const c = chairFor(E, id, taken); if (!c) continue; taken.add(c.c);
    const a = S.actor(id, { x: c.x, z: c.z, y: c.y, h: c.h, state: 'sit' }), t = spot(E, 'table');
    if (a) a.lookAt({ x: t.x, y: t.y + 0.95, z: t.z });
    S.prop('plate_' + id, 'plate', { hot: id === 'shuki' }, { x: c.x + Math.sin(c.h) * 0.56, z: c.z - Math.cos(c.h) * 0.56, y: t.y + 0.775, h: c.h });
  }
  for (const [id, [side, k]] of Object.entries(SEATS)) if (!S.actors.has(id)) { const p = byTable(E, side, k); if (p) { const a = S.actor(id, { x: p.x, z: p.z, y: p.y, h: p.h }); if (a) a.lookAt({ x: spot(E, 'table').x, y: p.y + 0.8, z: spot(E, 'table').z }); } }
  const h = house(E), t = tableOf(h), c = spot(E, 'table'), top = c.y + 0.775;
  S.prop('map', 'bay_map', {}, { x: c.x + t.w * 0.22, z: c.z, y: top, h: 0 });
  for (let i = 0; i < trays; i++) S.prop('tray' + i, 'tray', { n: i }, trayAt(E, i));
  if (fished(E)) S.prop('fish', 'fish_dish', {}, { x: c.x - t.w * 0.04, z: c.z + 0.17, y: top, h: 0.12 });
}
function trayAt(E, i) { const h = house(E), t = tableOf(h), c = spot(E, 'table'); return { x: c.x - t.w * 0.33 + (i === 1 ? -0.02 : 0), z: c.z + [-0.3, 0.04, 0.38][i] * (t.d / 1.05), y: c.y + 0.775, h: i === 1 ? 0.1 : -0.06, f: 0 }; }

// ---------- h2: כולם הולכים ----------
const home_leave = {
  wantsInteract: () => true,
  enter(M, s, st, E) { st.S = stage(E, M); st.req = null; st.t = 0; st.phase = 'dark'; lock(E, true); E.api('ui').fade(true, 250); },
  tick(M, s, st, E, dt) {
    const S = st.S; S.tick(dt); st.t += dt;
    if (S.data.blue) { S.data.blue.k = Math.max(0, S.data.blue.k - dt); S.data.blue.tick(dt); if (S.data.blue.k <= 0) S.off('blue'); }
    if (st.phase === 'dark') {
      if (st.t < 0.3) return null;
      st.phase = 'go'; st.t = 0;
      const d = spot(E, 'door'), y = lot(-13, 0.4), V = E.api('vehicles');
      S.clear();
      const names = ['nahum', 'shuki', 'shabtai', 'shmuel', 'alon'];
      names.forEach((id, i) => { const k = [0, 1, 2, 3, 4][i], p0 = { x: d.x - 0.3 - k * 1.25, z: d.z + 0.5 + (k % 2) * 0.9 }; const a = S.actor(id, { x: p0.x, z: p0.z, h: -Math.PI / 2, npc: id === 'alon' ? 'alon_home' : undefined, look: id === 'alon' ? alonLook(E) : undefined }); if (a) { a.walk([{ x: p0.x - 7.5 - k * 0.3, z: p0.z - 1.2 + (k % 2) * 0.5 }, { x: y.x - 2, z: y.z + 1.6 }], { speed: 1.15 + k * 0.06 }); if (id === 'shmuel' || id === 'shuki') a.wv = 1.2 + i; } });
      // הרכבים על השביל, האף אל הרחוב
      const cars = [['police', -17, null], ['van', -25, null], ['sport', -33, 0xe6402e], ['ambulance', -42, 0xffffff]];
      S.cars.forEach((v) => V.despawn(v)); S.cars.clear();
      st.cars = cars.map(([type, x, color], i) => { const p = lot(x, 0.3), v = V.spawn(type, { x: p.x, z: p.z, heading: -Math.PI / 2 }, { driver: 'ai', color: color || undefined }); if (v) { S.cars.set('c' + i, v); V.setLights(v, true); } return v; }).filter(Boolean);
      const r = E.env().net.nearest(CFG.origin[0] - 50, CFG.origin[1], { maxDist: 60 }), road = [];
      if (r) { for (let q = 0; q < 6; q++) { const n = E.env().net.nearest(r.x + Math.sin(r.heading) * q * 16, r.z - Math.cos(r.heading) * q * 16, { maxDist: 30 }); if (n) road.push([n.x, n.z]); } }
      st.drv = st.cars.map((v, i) => createDriver([[lot(cars[i][1], 0).x, CFG.origin[1] + 0.3], [CFG.origin[0] - 46, CFG.origin[1] + 0.3], ...(road.length > 1 ? road.slice(1) : [[CFG.origin[0] - 60, CFG.origin[1] + 60]])], { speed: 9 }));
      E.api('ui').fade(false, 400);
      // קודם — מהשביל, הם באים אל המצלמה ומנופפים; אחר כך — מהשער, הרכבים יורדים אחד־אחד
      const h = house(E), a = lot(-13.2, 9.2), gy = gY(E, a.x, a.z);
      S.cam.go({ x: a.x, y: gy + 1.7, z: a.z, lx: d.x - 1, ly: h.base + 1.3, lz: d.z - 0.5, fov: 48 }, { x: a.x - 1.6, y: gy + 1.9, z: a.z + 0.3, lx: d.x - 5, ly: h.base + 0.9, lz: d.z - 1, fov: 50 }, 5);
      return null;
    }
    for (const a of S.actors.values()) if (a.wv && st.t > a.wv) { a.wv = 0; a.gesture('wave', 2); }
    const V = E.api('vehicles');
    st.cars.forEach((v, i) => { const q = V.get(v); if (!q) return; const go = st.t > 5.2 + (st.cars.length - 1 - i) * 1.15; const o = st.drv[i].control(q, dt, go ? 9 : 0); V.setControls(v, go ? o.controls : { throttle: 0, brake: 0, handbrake: 1, steer: 0 }); });
    if (st.t > 5 && !st.gone) { st.gone = true; S.clear(); const a = lot(-44.5, 8.5), l = lot(-30, 0.3), y = gY(E, a.x, a.z); S.cam.go({ x: a.x, y: y + 1.5, z: a.z, lx: l.x, ly: y + 0.7, lz: l.z, fov: 54 }, { x: a.x + 1.5, y: y + 2.6, z: a.z + 1.5, lx: l.x - 8, ly: y + 0.6, lz: l.z + 1.5, fov: 56 }, 7); }
    if (st.t > (s.sec || 11)) { if (!st.f2) { st.f2 = true; st.t2 = st.t; E.api('ui').fade(true, 250); } if (st.t > st.t2 + 0.3) return 'done'; }
    return null;
  },
  interact(M, s, st) { if (st.phase !== 'go' || st.f2) return false; st.t = Math.max(st.t, s.sec || 11); return true; },
  target: () => null,
  objective: (M, s) => `${s.objective} · ${KEY()} — דילוג`,
  exit(M, s, st, E) { const S = st.S, V = E.api('vehicles'); if (S) { S.off('blue'); S.cam.end(); S.clear(); for (const v of S.cars.values()) V.despawn(v); S.cars.clear(); } E.api('ui').fade(false, 400); lock(E, false); },
};
const alonLook = (E) => { const l = E.api('npc').lookOf('alon') || LOOKS.man; return { ...l, accessories: ['watch'], outfit: { top: 'shirt', shirt: '#dfe6ee', main: '#2e3a52', trousers: '#2b3346', trim: '#2b3346', shoes: '#1b1512' } }; };

// ---------- h3: המסוק נוחת ----------
const HP = (E) => { const p = spot(E, 'pad'); return { x: p.x + 0.3, z: p.z - 0.2, y: p.y }; }; // בדיוק המקום של המסוק החונה (shell.js)
const HH = -0.35;
function heliHover(E, S, alt, dt) {
  const f = flyer(E, S), p = HP(E); f.y += (alt - f.y) * Math.min(1, dt * 0.7);
  const sw = clamp((f.y - 3) / 30);
  f.tick(dt); f.place({ x: p.x + Math.sin(S.t * 0.5) * 5 * sw, z: p.z + Math.cos(S.t * 0.37) * 4 * sw }, p.y + f.y, HH + Math.sin(S.t * 0.3) * 0.5 * sw, Math.sin(S.t * 0.6) * 0.04);
  return f;
}
const home_land = {
  wantsInteract: (M, s, st) => st.t > 7,
  enter(M, s, st, E) { const S = (st.S = stage(E, M)); st.req = null; st.t = 0; padHeli(E, S, false); lampsAll(E, S); thickFog(S, 0.02); slowClock(S, 0.12); const f = flyer(E, S); f.y = Math.min(f.y, 17); S.loop('heli', 'heli', 0.8); st.phase = 'wait'; },
  tick(M, s, st, E, dt) {
    const S = st.S; S.tick(dt); st.t += dt;
    const f = S.data.heli, p = HP(E);
    if (st.phase === 'wait') { heliHover(E, S, 16, dt); if (E.busy(M) && st.t < 5) return null; st.phase = 'down'; st.t = 0; lock(E, true); E.say(M, { kind: 'radio', lines: s.lines });
      const a = lot(house(E).L.pad.x - 12.5, 9.5), gy = gY(E, a.x, a.z); S.cam.go({ x: a.x, y: gy + 1.5, z: a.z, lx: p.x, ly: p.y + 9, lz: p.z, fov: 58 }, { x: a.x + 1.5, y: gy + 1.9, z: a.z - 0.5, lx: p.x, ly: p.y + 1.8, lz: p.z, fov: 50 }, 7.5); return null; }
    if (st.phase === 'down') {
      const k = clamp(st.t / 7.2), y = (1 - k) * (1 - k) * 15 * (1 - 0.15 * k); f.y = y;
      f.tick(dt); f.place({ x: p.x + Math.sin(st.t * 1.1) * (1 - k) * 1.4, z: p.z + Math.cos(st.t * 0.9) * (1 - k) * 1.1 }, p.y + y, HH + Math.sin(st.t * 0.7) * 0.25 * (1 - k), Math.sin(st.t * 1.3) * 0.05 * (1 - k));
      if (k >= 1) { f.place(p, p.y, HH); st.phase = 'out'; st.t = 0; E.play('land');
        // שמואל יורד ראשון ומושיט יד למנשה
        const c = (r, fw) => ({ x: p.x + Math.cos(HH) * r + Math.sin(HH) * fw, z: p.z + Math.sin(HH) * r - Math.cos(HH) * fw, y: p.y + 0.02 }), a = c(-1.5, 0.4), b = c(-1.5, -0.5);
        const sm = S.actor('shmuel', { ...a, h: HH - Math.PI / 2 }), mn = S.actor('menashe', { ...b, h: HH - Math.PI / 2 }), out = (q) => { const e = c(-4.4, q); return [{ ...e }]; };
        if (sm) sm.walk(out(0.9), { speed: 0.9 }); if (mn) mn.walk(out(-0.2), { speed: 0.62 });
        const v = c(-7.2, 2.4), lk = c(-1.6, 0); S.cam.go({ x: v.x, y: p.y + 1.7, z: v.z, lx: lk.x, ly: p.y + 1.1, lz: lk.z, fov: 46 }, { x: v.x + 0.5, y: p.y + 1.6, z: v.z, lx: lk.x - 0.6, ly: p.y + 1.15, lz: lk.z, fov: 40 }, 6);
      }
      return null;
    }
    f.v = Math.max(0, f.v - dt * 3.6); f.tick(dt); f.beam.visible = false;
    if (f.v < 6) S.unloop('heli');
    if (st.t > 5.4 && !E.busy(M)) { if (!st.f) { st.f = true; st.t2 = st.t; E.api('ui').fade(true, 300); } if (st.t > st.t2 + 0.35) return 'done'; }
    return null;
  },
  interact(M, s, st) { if (st.phase !== 'out' || st.f) return false; st.t = 9; return true; },
  target: () => null,
  objective: (M, s) => s.objective,
  exit(M, s, st, E) { const S = st.S; if (S) { S.cam.end(); S.off('heli'); S.off('padheli'); S.clear(); } E.api('ui').fade(false, 450); lock(E, false); },
};
function lampLight(E, S, i) {
  const n = 'beam' + i; if (S.data[n]) return;
  const p = spot(E, 'lamp' + i), g = new THREE.Group(), c = cone(0.12, 1.5, 22), gl = glow(0xffe2a0, 3, 0.85);
  gl.position.y = 0.35; c.position.y = 0.3; g.add(c, gl); g.position.set(p.x, p.y, p.z); S.root.add(g);
  S.data[n] = g; S.on(n, () => { c.geometry.dispose(); gl.material.dispose(); g.removeFromParent(); S.data[n] = null; });
}
function lampsAll(E, S) { for (let i = 0; i < 4; i++) { lampLight(E, S, i); const c = REAL.rt(E); if (![...c.props].some((p) => p.lampI === i)) { const q = S.prop('lan' + i, 'lantern', {}, spot(E, 'lamp' + i)); q.on(1); } } }

// ====================================================================================================
//                                              h1 — המפתח השני
// ====================================================================================================
SCENES['h1.s1'] = {
  // ליד הטנדר של זאב, במוסך: הדלת פתוחה, יוסף מקפל שמיכה על המושב
  truck(E, S) {
    const M = S.M, near = E.place('garage_turbo', 'road');
    let v = M.vehicles.pickup_old && E.vehicle(M.vehicles.pickup_old);
    if (!v) { E.ensureRole(M, 'pickup_old', near); v = M.vehicles.pickup_old && E.vehicle(M.vehicles.pickup_old); }
    return v;
  },
  goal(E, S) { const v = SCENES['h1.s1'].truck(E, S); if (!v) return { ...E.place('garage_turbo', 'road') }; return { x: v.x + Math.cos(v.heading) * 2, z: v.z + Math.sin(v.heading) * 2 }; },
  at(E, S) {
    const v = SCENES['h1.s1'].truck(E, S), h = v ? v.heading : 0, vs = E.api('vehicles'), sp = v ? vs.spec(v.type) : { w: 1.9 };
    if (v) { try { vs.setControls(v.id, { handbrake: 1 }); vs.setDoor(v.id, 'right', 1); vs.setLights(v.id, false); } catch { /* */ } S.on('door', () => { try { vs.setDoor(v.id, 'right', 0); } catch { /* */ } }); }
    const q = v || E.pos(), off = sp.w / 2 + 1.15;
    return { x: q.x + Math.cos(h) * off - Math.sin(h) * 0.35, z: q.z + Math.sin(h) * off + Math.cos(h) * 0.35, h: h + Math.PI / 2, y: gY(E, q.x + Math.cos(h) * off, q.z + Math.sin(h) * off) };
  },
  start(X) {
    const { E, S, A } = X, b = S.prop('blanket', 'blanket', {});
    X.face = A.h + Math.PI; X.A = X.st.X.A = { ...A, h: A.h + Math.PI }; // עם הפנים לרכב
    X.base = A; X.b = b; REAL.setPose(E, 'work', { prop: b.group });
    b.group.position.set(0, 0.92, -0.42);
  },
  // השמיכה נשארה על המושב
  line: { 'h1.02': (X) => { REAL.setPose(X.E, null, { prop: null }); X.A.h = X.base.h; X.S.unprop('blanket'); },
    'h1.04': (X) => { const z = X.S.actors.get('zeev'); if (z) z.hold(null); X.S.unprop('keysZ'); },
    'h1.03': (X) => { const z = X.S.actors.get('zeev'); if (z) { const k = makeProp('keys', {}); X.S.props.set('keysZ', k); z.gesture('point', 9); z.hold(k, { z: 0.6, y: 1.24 }); } } },
  // העוגן בפתיחה פונה אל הרכב: המצלמה על המדרכה, לאורך הטנדר
  shots: { open: { from: [-3.1, 1.5, -0.9], at: [0.1, 1.05, 0.35], fov: 46, to: { from: [-2.4, 1.45, -1.0], at: [0.1, 1.1, 0.3] }, sec: 4 } },
  end(X) { X.S.unprop('keysZ'); X.S.off('door'); X.S.unprop('blanket'); },
  close(X) { X.S.unprop('keysZ'); },
};
// ההעברה: מהמוסך אל הדלת. יוני הוא "החבר לדרך" — נוסע לבד במושב ליד יוסף
// יוני עוזר: מה שיוסף לא הספיק לקחת — הוא מביא (רק כשיש כמה חפצים)
function mate(E, S, st) {
  const L = st.rp && st.rp.list, c = REAL.rt(E); if (!L || L.length < 2) return;
  for (const p of L) if (p.kind === 'floor_lamp' && p.state === 'car' && !p.laid) { p.laid = true; p.group.rotation.set(Math.PI / 2 - 0.12, 0, 0); p.group.position.y += 0.12; p.group.position.z -= 0.75; } else if (p.laid && p.state !== 'car') { p.laid = false; p.group.rotation.set(0, 0, 0); }
  const J = st.mate, up = st.phase === 'pick' || st.phase === 'load', down = st.phase === 'unload' || st.phase === 'place';
  const drop = (p) => { p.group.removeFromParent(); REAL.placeAt(c, p, { ...st.spots[J.i], h: Math.PI }); p.state = 'placed'; c.placed.push(p); };
  if (J && J.p.state === 'mate' && !(J.up ? up : down)) { // יוסף הקדים אותו — נגמר מיד
    if (J.a) J.a.hold(null);
    if (J.up) STEPS.deliver.loadInto(st, E, J.p, st.vid || c.vid); else drop(J.p);
    st.mate = null; return;
  }
  if (J) return;
  if (!(up || down)) { if (S.actors.has('yoni') && st.phase === 'drop') S.drop('yoni'); return; }
  const mine = L.find((p) => p.state === (up ? 'shop' : 'car')), busy = L.some((p) => p.state === 'carry');
  if (!busy || !mine) return;
  const N = REAL.npcOf(E), g = N && N.get('yoni'), v = st.vid || c.vid, tp = v && REAL.trunkPointOf(E, v), m = me(E);
  if (!tp || !g || D(g, m) > 25) return;
  const a = S.actor('yoni', {}); if (!a) return;
  const j = (st.mate = { p: mine, a, up, i: L.indexOf(mine) }), w = mine.group.position, item = up ? { x: w.x, z: w.z } : { x: tp.x + 0.5, z: tp.z + 0.5 }, dest = up ? { x: tp.x + 0.6, z: tp.z + 0.6 } : st.spots[j.i];
  mine.state = 'mate';
  a.walk([item], { speed: 2.1, then: () => { if (st.mate !== j) return; if (!up) c.cargo = c.cargo.filter((q) => q !== mine); mine.group.rotation.set(0, 0, 0); a.hold(mine, { z: 0.38, y: mine.kind === 'floor_lamp' ? 0.35 : 0.95 }); a.walk([dest], { speed: 1.9, then: () => { if (st.mate !== j) return; a.hold(null); if (up) STEPS.deliver.loadInto(st, E, mine, v); else drop(mine); st.mate = null; } }); } });
}
const toDoor = (first) => ({
  enter(M, s, st, E) {
    const S = (st.S8 = stage(E, M)), p = spot(E, 'park');
    if (first) first.enter && first.enter(E, S, M, s, st);
    if (p) { st.drop = { x: p.x, z: p.z, radius: 12, label: 'הבית על הגבעה' }; st.spots = [0, 1, 2].map((i) => ({ ...spot(E, 'drop' + i) })); }
    st.said8 = {};
  },
  tick(M, s, st, E, dt) {
    const S = st.S8; if (!S) return; S.tick(dt);
    if (st.phase === 'unload' || st.phase === 'place') { const H = homeApi(E); if (H && H.holdDoor) H.holdDoor('קודם פורקים את הרכב'); } // מניחים ליד הדלת — בלי להיכנס בטעות
    if (first && first.tick) first.tick(E, S, dt, M, s, st);
    mate(E, S, st);
    // דיבור בנסיעה: שורות לפי המרחק שנשאר (at: 1 — מתחילים, 0 — הגענו)
    if (st.phase === 'drop' && st.drop) { const k = D(E.pos(), st.drop) / Math.max(st.d0 || 1, 1); (s.rideTalk || []).forEach((r, i) => { if (!st.said8[i] && k <= r.at && !E.busy(M)) { st.said8[i] = true; E.say(M, { kind: r.kind || 'scene', lines: r.lines }); } }); }
  },
});
export const HOOKS = {
  'h1.s2': toDoor({ enter(E, S, M) { houseDark(S, 0.02); slowClock(S, 0.4); S.clear(); const v = M.vehicles.pickup_old; if (v && E.vehicle(v)) { M.vehicles._wait = v; if (!E.pos().vid) REAL.rt(E).vid = v; } } }),
  'h2.s1': toDoor({ enter(E, S) { const t = E.api('core').time().tod; if (t > 16.6 || t < 11) setTod(E, 16.2); slowClock(S, 0.55); } }),
  'h3.s1': toDoor({ enter(E, S) { slowClock(S, 0.12); } }),
};

HOLD['h1.s3'] = {
  enter(E, S) { houseDark(S, 0.02); const p = spot(E, 'panel'); S.data.fuse = S.prop('fuse', 'fuse_box', {}, p); S.data.fuse.open(0); },
  k(E, S, k) { S.data.fuse.open(k); },
  cam(E) { const p = spot(E, 'panel'), q = spot(E, 'panelStand'); return fit(E, { x: q.x - 1.75, y: p.y + 0.95, z: q.z + 1.15, lx: p.x + 0.1, ly: p.y + 0.25, lz: p.z, fov: 46 }, null); },
  after: { sec: 4.4,
    start(E, S) { E.play('ding'); S.on('lit', () => {}); const h = house(E), a = lot(h.m.x0 + h.m.W * 0.5 - 7.5, h.m.z1 + 9.5), b = lot((h.m.x0 + h.m.x1) / 2, h.m.z1); S.cam.go({ x: a.x, y: h.base + 2.4, z: a.z, lx: b.x, ly: h.base + 1.7, lz: b.z, fov: 50 }, { x: a.x + 1.6, y: h.base + 2.6, z: a.z + 1, lx: b.x, ly: h.base + 1.8, lz: b.z, fov: 47 }, 5); },
    tick(E, S, t) { const f = t < 0.25 ? 0.02 : t < 0.4 ? 0.8 : t < 0.6 ? 0.1 : t < 0.72 ? 1 : t < 0.9 ? 0.35 : 1; houseDark(S, f); } },
};
PUT['h1.s4'] = {
  enter(E, S) { houseDark(S, 1); S.on('lampIn', () => {}); },
  tick(E, S) {
    // ארגז הכלים והמנורה כבר בפנים — יוני הכניס אותם בזמן שהמזרן נכנס
    if (!S.data.in1 && inside(E)) {
      S.data.in1 = true; const c = REAL.rt(E), b = spot(E, 'bed'), e = spot(E, 'entry');
      for (const p of [...c.placed]) if (p.kind === 'floor_lamp' || p.kind === 'parcel') { const t = p.kind === 'floor_lamp' ? { x: b.x + 0.75, z: b.z + 0.1, y: b.y, h: 0 } : { x: e.x + 0.7, z: e.z - 0.3, y: e.y, h: 0.3 }; REAL.placeAt(c, p, t); }
    }
  },
  place(E, S, i, p, at) { const c = REAL.rt(E); REAL.placeAt(c, p, { ...at, y: at.y + 0.02 }); p.open(1); p.state = 'placed'; c.placed.push(p); },
};
SCENES['h1.s6'] = {
  enter(E, S) { site(E, S, false); },
  goal: (E) => spot(E, 'yard'),
  at: (E) => ({ ...spot(E, 'yard') }),
  keep: HAM,
  start(X) { site(X.E, X.S, false); },
  tick(X, dt) { site(X.E, X.S, false).tick(dt); },
  shots: { // עוגן: גב לבית (ימין = מערב). רואים את הבית, הפועלים על הפיגום, ואת זאב ויוני
    open: { from: [-3.2, 1.7, 6.2], at: [1.6, 2.0, -3.6], fov: 54, to: { from: [-2.4, 1.6, 5.4], at: [1.4, 1.8, -3.4] }, sec: 5 },
    'h1.14': { from: [-2.6, 1.35, 3.6], at: [1.2, 2.0, -2.6], fov: 52 } },
};
PUT['h1.s7'] = {
  enter(E, S) { site(E, S, false); if (!S.actors.has('zeev')) { const y = spot(E, 'yard'); S.actor('zeev', { x: y.x + 1.6, z: y.z + 1.9, h: 0 }); } S.drop('yoni'); S.data.up = []; },
  tick(E, S, dt) {
    const o = site(E, S, false); o.tick(dt);
    for (const u of S.data.up) { u.t += dt; const k = smooth(u.t / 2.4); u.p.group.position.y = u.y0 + (o.plat + 2.08 + u.i * 0.22 - u.y0) * k; u.p.group.position.z = lerp(u.z0, o.z1 + 0.95, smooth((u.t - 1.7) / 0.9)); u.rope.visible = k < 1; u.rope.position.set(u.p.group.position.x, (u.p.group.position.y + o.plat + 5) / 2, u.p.group.position.z); u.rope.scale.y = Math.max(0.01, o.plat + 5 - u.p.group.position.y); }
  },
  place(E, S, i, p, at) { const c = REAL.rt(E); REAL.placeAt(c, p, { ...at, z: at.z + 0.1 }); p.state = 'up'; const rope = cyl(0.015, 1, mat('#b59a6a', { r: 1, m: 0 })); S.root.add(rope); S.on('rope' + i, () => rope.removeFromParent()); S.data.up.push({ p, t: 0, i, y0: p.group.position.y, z0: p.group.position.z, rope }); E.play('crane'); },
  placed(E, S, i) { if (i === 1) S.data.wait = 2.2; },
};
HOLD['h1.s10'] = {
  // זאב נשען על המעקה מעבר לכיסאות, ויוני עומד צמוד ליוסף
  cast(E, S) {
    const h = house(E), p = spot(E, 'scope'), b = balconySeg(h); if (!p || !b || S.actors.has('zeev')) return;
    const w = (u, v) => ({ x: CFG.origin[0] + h.m.x0 + u, z: CFG.origin[1] + h.m.z0 + v, y: p.y }), ch = b.items.find((q) => q.k === 'chairs2');
    const y = w(b.hi, b.y0 + 0.42), yo = S.actor('yoni', { ...y, h: headingOf(p.x - y.x, p.z - y.z) }); if (yo) yo.lookAt({ x: p.x, y: p.y + 1.2, z: p.z });
    const far = ch && ch.x0 - b.x0 > 0.9 && ch.x1 < b.lo + 0.5 ? ch.x0 - 0.5 : ch && b.x1 - ch.x1 > 1.5 && ch.x0 > b.hi - 0.5 ? ch.x1 + 0.5 : lerp(b.lo, b.hi, 0.6), z = w(far, b.y1 - 0.5), ze = S.actor('zeev', { ...z, h: headingOf(p.x - z.x, p.z - z.z) }); if (ze) ze.lookAt({ x: p.x, y: p.y + 1.1, z: p.z });
  },
  enter(E, S) { for (const p of [...REAL.rt(E).props]) if (p.kind === 'scope_box') { S.data.box = p; } HOLD['h1.s10'].cast(E, S); },
  begin(E, S) { scopeSet(E, S, 0); },
  k(E, S, k) { scopeSet(E, S, smooth(k)); },
  cam(E) { const p = spot(E, 'scope'), h = p.h + 2.35; return fit(E, { x: p.x + Math.sin(h) * 2.3, y: p.y + 1.75, z: p.z - Math.cos(h) * 2.3, lx: p.x, ly: p.y + 0.85, lz: p.z, fov: 52 }, null); },
};
PUT['h1.s9'] = { enter(E, S) { S.off('site'); S.clear(['zeev']); }, tick(E, S) { if (inside(E) && me(E).f > 0) HOLD['h1.s10'].cast(E, S); else if (inside(E) && S.actors.has('zeev') && !S.data.zin) { S.data.zin = true; S.clear(); } }, dest: (E) => ({ ...spot(E, 'scope'), h: 0.1 }) };

// ====================================================================================================
//                                              h2 — הערב שלפני
// ====================================================================================================
PUT['h2.s3'] = {
  tick(E, S) { if (inside(E)) guests(E, S, S.data.trays || 0); },
  enter(E, S) { S.data.trays = 0; },
  dest: (E, S, i) => (inside(E) ? { ...byTable(E, 2, 0.5), ...{ } } : { ...spot(E, 'table') }),
  place(E, S, i, p) { S.data.trays = i + 1; p.left(2 - i); guests(E, S, i + 1); if (i === 2) { p.group.visible = false; REAL.dropProp(REAL.rt(E), p); } },
};
const tableAnchor = (E) => { const q = byTable(E, 1, 0.22); return q; };
SCENES['h2.s4'] = {
  now: false, stiff: false,
  enter(E, S) { S.data.trays = 3; },
  goal: (E) => spot(E, 'table'), at: tableAnchor, keep: Object.keys(SEATS),
  start(X) { guests(X.E, X.S); for (const a of X.S.actors.values()) a.pin = true; },
  gap: { 'h2.09': { sec: 1.5, start(X) { const a = X.S.actors.get('shuki'); if (a) a.gesture('thanks', 1.4); shoot(X, 'close', 'shuki', 'shabtai'); X.E.play('bite'); } } },
  line: { 'h2.04': (X) => { const a = X.S.actors.get('nahum'); if (a) { a.gesture('point', 3.5); } } },
  shots: tableShots(),
};
// השולחן: עוגן = יוסף בצד הדרומי, פניו צפונה. המפה בצד ימין, המגשים בשמאל
function tableShots() {
  return {
    open: { from: [-2.4, 2.0, -0.9], at: [0.9, 0.95, 0.9], fov: 60, to: { from: [-1.9, 1.85, -0.7], at: [0.9, 0.95, 0.9] }, sec: 5 },
    'h2.20': { from: [-0.1, 1.85, 0.3], at: [0.22, 0.84, 1.0], fov: 54, to: { from: [0.1, 1.7, 0.3], at: [0.85, 1.25, 1.5] }, sec: 5 }, // הדג על הקרש, ומשם אל נחום
    'h2.06': 'close',
    close: { from: [-2.4, 2.0, -0.9], at: [0.9, 0.95, 0.9], fov: 60, to: { from: [-2.0, 1.9, -0.7], at: [0.9, 0.95, 0.9] }, sec: 4 },
    'h2.04': { from: [0.75, 2.05, -0.25], at: [1.0, 0.85, 1.35], fov: 54, to: { from: [0.8, 1.8, -0.1], at: [1.0, 1.1, 1.7] }, sec: 7 },
  };
}
SCENES['h2.s6'] = {
  goal: (E) => spot(E, 'mat'), now: true,
  at: (E) => { const m = spot(E, 'mat'); return { ...spot(E, 'entry'), z: m.z - 1.15, h: Math.PI }; },
  keep: [...Object.keys(SEATS), 'alon'],
  start(X) {
    const { E, S, A } = X, d = spot(E, 'mat');
    blueWindows(E, S); copCar(E, S); guests(E, S);
    S.drop('alon');
    const a = S.actor('alon', { x: d.x, z: d.z + 0.12, y: A.y, h: 0, npc: 'alon_home', look: alonLook(E) });
    if (a) { const c = S.prop('cake', 'cake', {}); a.hold(c, { z: 0.34, y: 1.02 }); a.pin = true; }
    X.pal = S.actors.get('yoni'); if (X.pal) { X.pal.place({ x: A.x - 1.15, z: A.z - 0.75, y: A.y, h: Math.PI }); }
    const n = S.actors.get('nahum'); if (n) n.place({ x: A.x + 1.1, z: A.z - 0.85, y: A.y, h: Math.PI });
    const sh = S.actors.get('shuki'); if (sh) sh.place({ x: A.x + 0.2, z: A.z - 1.75, y: A.y, h: Math.PI, state: 'stand' }); // קמו מהשולחן
  },
  tick(X, dt) { const b = X.S.data.blue; if (b) { if (X.line && X.line.id !== 'h2.10') b.k = Math.max(0.25, b.k - dt * 0.4); b.tick(dt); } },
  line: { 'h2.12': (X) => { const a = X.S.actors.get('alon'); if (a) { X.give = 0.01; } } },
  shots: { close: null, open: { from: [0.95, 1.5, -1.35], at: [-0.12, 1.3, 1.1], fov: 52, to: { from: [0.75, 1.5, -1.1], at: [-0.1, 1.32, 1.1] }, sec: 4 } },
  end(X) { X.S.unprop('cake'); },
};
SCENES['h2.s8'] = {
  goal: (E) => spot(E, 'entry'), now: true,
  at: (E) => { const e = spot(E, 'mat'); return { ...e, z: e.z - 1.2, h: Math.PI }; },
  start(X) { X.S.off('blue'); },
  end(X) { X.S.clear(); },
};
PUT['h2.s7'] = {};

// ====================================================================================================
//                                              h3 — הכיסא במרפסת
// ====================================================================================================
PUT['h3.s3'] = { enter(E, S) { padHeli(E, S, false); slowClock(S, 0.12); }, dest: (E) => spot(E, 'chair') };
PUT['h3.s4'] = {
  enter(E, S) {
    padHeli(E, S, false); keepChair(E, S); slowClock(S, 0.12); thickFog(S, 0.004); S.data.fogT = 0;
    S.prop('crate', 'lantern_crate', {}, spot(E, 'crate')); S.loop('heli', 'heli', 0.55); S.data.lit = 0; flyer(E, S).y = 55;
  },
  tick(E, S, dt) {
    S.data.fogT += dt; thickFog(S, lerp(0.004, 0.042, smooth(S.data.fogT / 8)));
    const n = S.data.lit; heliHover(E, S, [52, 40, 30, 22, 15][n], dt);
    for (let i = 0; i < 4; i++) if (S.data['beam' + i]) S.data['beam' + i].children[0].material.opacity = 0.32;
  },
  place(E, S, i, p, at) { const c = REAL.rt(E); REAL.placeAt(c, p, at); p.on(1); p.lampI = i; p.state = 'placed'; c.placed.push(p); lampLight(E, S, i); S.data.lit = i + 1; E.play('ding'); },
};
function keepChair(E, S) { const c = REAL.rt(E), p = spot(E, 'chair'); if (!p) return; let q = [...c.props].find((x) => x.kind === 'rocker') || S.props.get('rocker'); if (!q) q = S.prop('rocker', 'rocker', {}, p); else { q.group.position.set(p.x, p.y, p.z); q.group.rotation.set(0, -p.h, 0); } S.data.chair = q; return q; }
// השוט "מעבר לכתף": מהמרפסת עצמה הבית של השכן והמגדלים של מרכז העיר מסתירים את המפרץ. לכן לשוט הזה הכיסא, הדמות ומעקה זהה
// עומדים לרגע מעל המפרץ, על אותו קו מבט של הטלסקופ מ-h1 — והמגדלור ברור במרכז. רק המצלמה הזאת רואה אותם שם
function overSet(E) {
  const g0 = gY(E, LH.x, LH.z), p = { x: LH.x + 0.931 * 900, z: LH.z - 0.365 * 900, y: g0 + 84 }, h = headingOf(LH.x - p.x, LH.z - p.z);
  const cam = (r, b, u, ly, fov) => { const q = local({ ...p, h }, r, -b, u); return { x: q.x, y: q.y, z: q.z, lx: LH.x, ly: g0 + ly, lz: LH.z, fov }; };
  return { p: { ...p, h }, a: cam(0.55, 3.2, 1.72, 3, 25), b: cam(0.62, 3.9, 1.72, 8, 20) };
}
function setRail(p) { // קטע מעקה כמו במרפסת של הבית
  const g = new THREE.Group(), m = mat('#cfd3de', { r: 0.9, m: 0 }), one = (w, h, d, x, y) => { const b = box(w, h, d, m); b.position.set(x, y, -0.95); g.add(b); };
  one(7, 0.12, 0.26, 0, 0.98); one(7, 0.1, 0.24, 0, 0.1);
  for (let i = -14; i <= 14; i++) one(0.1, 0.8, 0.1, i * 0.24, 0.52);
  g.position.set(p.x, p.y, p.z); g.rotation.y = -p.h;
  return g;
}
function lapBlanket() { const lap = box(0.5, 0.07, 0.42, mat('#4f7aa6', { r: 0.95, m: 0 })), fall = box(0.5, 0.4, 0.05, mat('#a8402f', { r: 0.85, m: 0 })), g = new THREE.Group(); lap.position.set(0, 0.6, -0.26); fall.position.set(0, 0.4, -0.49); fall.rotation.x = -0.12; g.add(lap, fall); return g; }
function warmBalcony(E, S) { // האור מהדלת: הילה חמה על הקיר וכתם על הרצפה (בלי אור חי)
  const c = spot(E, 'chair'), g = new THREE.Group();
  const s1 = glow('#ffb765', 3.4, 0.34); s1.position.set(c.x + 0.5, c.y + 1.7, c.z - 0.42);
  const f = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff9d4a', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending })); f.scale.set(1, 1, 0.36); f.position.set(c.x + 0.2, c.y + 0.03, c.z - 0.1);
  g.add(s1, f); S.root.add(g); S.on('warm', () => { g.removeFromParent(); f.geometry.dispose(); f.material.dispose(); });
}
const moveChair = (X, p) => { const m = X.S.actors.get('menashe'); X.at = p; if (m) m.place({ ...p, x: p.x + Math.sin(p.h) * 0.02, z: p.z - Math.cos(p.h) * 0.02 }); for (const g of [X.S.data.chair && X.S.data.chair.group, X.lap]) if (g) { g.position.set(p.x, p.y, p.z); g.rotation.set(0, -p.h, 0); } };
SCENES['h3.s6'] = {
  // המרפסת — שלושה שוטים: מהצד · מעבר לכתף, אל המגדלור הכבוי · מבחוץ
  goal: (E) => { const m = me(E); return { x: m.x, z: m.z, y: m.y, ...(m.in ? { f: m.f } : {}) }; }, now: true, free: true, stiff: true,
  at(E) { const c = spot(E, 'chair'); return { x: c.x + 0.78, z: c.z - 0.12, y: c.y, f: c.f, h: 3.95 }; },
  start(X) {
    const { E, S, A } = X, c = spot(E, 'chair'), H = homeApi(E);
    if (!inside(E)) H.enter();
    putYosef(E, A);
    const q = keepChair(E, S); if (q && q.blanket) q.blanket.visible = false;
    const mn = S.actor('menashe', { x: c.x, z: c.z, y: c.y, h: c.h, state: 'sit' }); if (mn) mn.pin = true;
    X.lap = lapBlanket(); S.root.add(X.lap); S.on('lap', () => { X.lap.removeFromParent(); });
    X.seat = c; X.set = overSet(E); moveChair(X, c); warmBalcony(E, S); overlay('warm', 1);
    X.t = 0; X.clear = null;
  },
  tick(X, dt) {
    X.t += dt;
    if (X.clear == null) thickFog(X.S, 0.004); else { X.clear += dt; X.S.data.fogAbs = lerp(0.0011, 0.00009, smooth(X.clear / 4)); } // הערפל נפתח, והמגדלור יוצא ממנו
    const q = X.S.data.chair; if (q && q.rock) q.rock(Math.sin(X.t * 1.1) * 0.02);
    const mn = X.S.actors.get('menashe'), p = X.at;
    if (mn && (X.at !== X.seat || !X.line)) mn.lookAt({ x: p.x + Math.sin(p.h) * 60, y: p.y - 3, z: p.z - Math.cos(p.h) * 60 });
  },
  line: {
    'h3.08'(X) { if (!X.set) return; overlay(null); X.clear = 0; X.E.api('render').setWeather('clear', 3); moveChair(X, X.set.p); X.rail = setRail(X.set.p); X.S.root.add(X.rail); X.S.on('rail', () => X.rail.removeFromParent()); },
    'h3.14'(X) { overlay(null); X.S.off('rail'); moveChair(X, X.seat); },
  },
  shots: {
    open: (X) => { const c = X.seat, k = (dx, up, dz, fov) => ({ x: c.x + dx, y: c.y + up, z: c.z + dz, lx: c.x + 0.3, ly: c.y + 1.02, lz: c.z - 0.12, fov }); return { a: k(-2.15, 1.42, 0.42, 46), b: k(-1.95, 1.36, 0.36, 44), sec: 12 }; },
    'h3.07': null,
    'h3.08': (X) => (X.set ? { a: X.set.a, b: X.set.b, sec: 7 } : SCENES['h3.s6'].shots.open(X)),
    'h3.09': null,
    'h3.14': (X) => { const c = X.seat, k = (dx, up, dz) => ({ x: c.x + dx, y: c.y + up, z: c.z + dz, lx: c.x - 0.6, ly: c.y + 0.7, lz: c.z, fov: 40 }); return { a: k(-3.2, 2.0, 11), b: k(-4.4, 3.0, 14.5), sec: 13 }; },
    close: null,
  },
};

export const HANDLERS = { home_scene, home_put, home_hold, home_sleep, home_film, home_peek, home_knock, home_leave, home_land };

// ---------- מנשה במרפסת — לסצנת ההדלקה (m30.15, מכונה 67) ----------
let MEN = null;
export function placeMenashe(E) {
  clearMenashe();
  const o = overSet(E), N = REAL.npcOf(E); // אותה תמונה של h3: מעבר לכתף שלו, המגדלור במרכז
  if (!o || !N) return null;
  const g = new THREE.Group(), q = makeProp('rocker', {}), R = E.api('render'), c = o.p, lap = lapBlanket();
  for (const x of [q.group, lap]) { x.position.set(c.x, c.y, c.z); x.rotation.set(0, -c.h, 0); }
  q.blanket.visible = false; g.add(q.group, lap, setRail(c)); R.add(g);
  N.spawn('menashe', { x: c.x, z: c.z, y: c.y, heading: c.h, state: 'sit' });
  MEN = { E, q, g };
  return { chair: { x: c.x, y: c.y, z: c.z, h: c.h }, cam: o.b };
}
export function clearMenashe() { if (!MEN) return; const m = MEN; MEN = null; try { m.g.removeFromParent(); m.q.dispose(); const N = REAL.npcOf(m.E); if (N) N.despawn('menashe'); } catch { /* */ } }
