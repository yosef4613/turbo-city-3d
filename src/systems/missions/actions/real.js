// הפעולות האמיתיות במשימות הסיפור (docs/v2/MISSIONS_REAL.md): מה שמשימה אומרת — באמת קורה ונראה.
//   · סחיבה (deliver + prop): החפץ מצויר ומחכה; יוסף ניגש ברגל, מרים (F), מעמיס לרכב (רואים אותו ברכב), נוסע, פורק, מניח/מוסר/מתקין
//   · בדיקה (inspect): ניגשים ברגל, F — מצלמה קרובה, יוסף מתכופף/מסתכל, ומשהו מתגלה (חותמת, כרטיס, חריטה)
//   · התקנה (install): מחזיקים F — פס התקדמות, אנימציית עבודה, החלק נכנס למקום (דלק, מנוע, גלגל שיניים, ידית)
//   · מסירה (talk + handoff): חפץ עובר מיד ליד (מפתחות, ההוכחות, השטר)
// הקוד המשותף עם עבודת המשלוחים (jobs/delivery.js): ציור הקופסאות, המקום ברכב (carSlotFor), תא המטען (trunkPointOf), הסמן,
// המדרכה (curbSpot), גובה הקרקע. התנוחות של יוסף — player.setAction (player/action_pose.js).
// מצב אחד פעיל (משימה אחת בכל רגע): CUR — החפצים בעולם, מה ביד, מה ברכב. realEnd() — בסוף כל משימה (engine.clearMissionUi).
import * as THREE from 'three';
import { ACTIONS } from '../../../core/input.js';
import { carSlotFor, trunkPointOf, markerMesh, curbSpot, wallSpot, groundY } from '../jobs/delivery.js';
import { addFx, removeFx, LOOKS, beam, cyl, mat } from '../jobs/fx.js';
import { makeProp } from './props.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h);
const headingOf = (dx, dz) => Math.atan2(dx, -dz);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';

// המקש של "פעולה" (אחרי החלפת המקשים של מכונה 30 — F; היום — E). הטקסט על המסך נגזר ממנו
export const KEY = () => { const c = (ACTIONS.action && ACTIONS.action[0]) || 'KeyE'; return c.replace(/^Key/, ''); };
const PICK_R = 2.2, TRUNK_R = 2.4, PLACE_R = 2.0;

// ---------- המצב הפעיל ----------
let CUR = null;
function rt(E) {
  if (CUR) return CUR;
  const root = new THREE.Group();
  root.name = 'real-actions';
  const R = E.api('render');
  if (R && R.add) R.add(root);
  const marker = markerMesh();
  root.add(marker.group);
  CUR = { E, root, marker, props: new Set(), hand: null, cargo: [], placed: [], vid: null, held: new Map(), mark: null, t: 0, bar: null, fx: null, log: [] };
  CUR.fx = addFx({ frame: (dt) => frame(dt) });
  return CUR;
}
// מה שהונח/נתלה/הותקן נשאר בעולם גם אחרי סוף המשימה (השלט על הקיר, שקי החול) — עד שמתרחקים (300 מ') או 10 דקות
const LEFT = { root: null, list: [], fx: null, E: null, t: 0 };
function keepLeft(E, c, props) {
  if (!props.length) return;
  if (!LEFT.root) {
    LEFT.root = new THREE.Group();
    LEFT.root.name = 'real-actions-left';
    const R = E.api('render');
    if (R && R.add) R.add(LEFT.root);
    LEFT.E = E;
    LEFT.fx = addFx({ frame: (dt) => leftTick(dt) });
  }
  for (const p of props) { const w = new THREE.Vector3(); p.group.getWorldPosition(w); LEFT.root.add(p.group); p.group.position.copy(w); p.leftAt = 0; p.pulse = false; LEFT.list.push(p); }
}
function leftTick(dt) {
  LEFT.t += dt;
  if (LEFT.t < 1) return;
  const step = LEFT.t;
  LEFT.t = 0;
  let pp = null;
  try { pp = LEFT.E.pos(); } catch { pp = null; }
  LEFT.list = LEFT.list.filter((p) => {
    p.leftAt += step;
    const far = pp && Math.hypot(p.group.position.x - pp.x, p.group.position.z - pp.z) > 300;
    if (far || p.leftAt > 600) { p.dispose(); return false; }
    return true;
  });
  if (!LEFT.list.length) { removeFx(LEFT.fx); const R = LEFT.E.api('render'); if (R && R.remove) R.remove(LEFT.root); LEFT.root.removeFromParent(); LEFT.root = null; LEFT.fx = null; }
}
export function realEnd() {
  const c = CUR;
  if (!c) return;
  CUR = null;
  removeFx(c.fx);
  try { const P = c.E.api('player'); if (P.setAction) P.setAction(null, { prop: null }); } catch { /* */ }
  const keep = c.placed.filter((p) => p.group.parent && p.group.parent.name === 'real-actions' && !c.held.has(p));
  for (const p of keep) c.props.delete(p);
  keepLeft(c.E, c, keep);
  for (const p of c.props) p.dispose();
  c.marker.dispose();
  const R = c.E.api('render');
  if (R && R.remove) R.remove(c.root);
  c.root.removeFromParent();
  showBar(null);
}
// חפץ חדש בעולם (ילד של root)
function spawnProp(c, kind, opts, at) {
  const p = makeProp(kind, opts || {});
  c.props.add(p);
  c.root.add(p.group);
  if (at) placeAt(c, p, at);
  return p;
}
function placeAt(c, p, at) {
  p.group.removeFromParent();
  c.root.add(p.group);
  const y = Number.isFinite(at.y) ? at.y : groundY(c.E, at.x, at.z);
  p.group.position.set(at.x, y, at.z);
  p.group.rotation.set(0, -(at.h || 0), 0);
  p.where = 'world';
}
function dropProp(c, p) { c.props.delete(p); p.dispose(); }
// כל פעולה שקרתה — אירוע (לבדיקות, לצלילים, ליומן): {id, step, action, prop}
const HIST = []; // כל הפעולות (גם של משימות שנגמרו), עד 300 אחרונות — לבדיקות
let ACTN = 0;
function act(M, s, E, action, p) {
  const e = { id: M.id, step: s.id, action, prop: p ? p.kind : null, n: ++ACTN };
  if (CUR) CUR.log.push(e);
  HIST.push(e);
  if (HIST.length > 300) HIST.shift();
  E.emit('mission:action', e);
}
// מצב לבדיקות (missions.realState())
export function realState(E) {
  const c = CUR;
  let pose = null;
  try { const P = E && E.api('player'); pose = P && P.action ? P.action() : null; } catch { /* */ }
  if (!c) return { active: false, pose, hist: HIST.slice() };
  const where = (p) => { const o = p.group.parent; if (!o) return 'none'; if (o.name === 'yosef-root') return 'hand'; if (o.name === 'real-actions') return c.held.has(p) ? 'npc' : 'world'; return p.state === 'car' ? 'car' : 'other'; };
  return {
    active: true, pose, hand: c.hand ? c.hand.kind : null, cargo: c.cargo.map((p) => p.kind), placed: c.placed.map((p) => p.kind),
    held: [...c.held].map(([p, who]) => [p.kind, who]), props: [...c.props].map((p) => ({ kind: p.kind, where: where(p), y: Math.round(p.group.getWorldPosition(new THREE.Vector3()).y * 100) / 100 })),
    mark: !!c.mark, bar: !!(barEl && barEl.style.display !== 'none'), log: c.log.slice(-40), hist: HIST.slice(),
  };
}

// ---------- הסמן (חץ צהוב מעל המטרה) והדגשה ----------
function setMark(c, x, z, top, ring = true, y) { c.mark = x == null ? null : { x, z, y: Number.isFinite(y) ? y : groundY(c.E, x, z), top, ring }; }
function frame(dt) {
  const c = CUR;
  if (!c) return;
  c.t += dt;
  const mk = c.marker, tg = c.mark;
  if (tg) {
    mk.group.visible = true;
    mk.group.position.set(tg.x, tg.y, tg.z);
    mk.arrow.position.set(0, (tg.top || 1.2) + 0.45 + Math.sin(c.t * 3.2) * 0.12, 0);
    mk.arrow.rotation.y = c.t * 1.6;
    mk.ring.visible = tg.ring !== false;
    const s = 1 + Math.sin(c.t * 4) * 0.08;
    mk.ring.scale.set(s, s, s);
  } else mk.group.visible = false;
  // חפצים בידיים של דמות (npc): מול החזה שלה
  const N = npcOf(c.E);
  for (const [p, who] of c.held) {
    const g = N && N.get(who);
    if (!g) continue;
    const h = g.heading || 0;
    p.group.position.set(g.x + fwdX(h) * 0.34, (g.y || 0) + 1.0, g.z + fwdZ(h) * 0.34);
    p.group.rotation.set(0, -h, 0);
  }
  for (const p of c.props) if (p.pulse) p.glow(0.5 + 0.5 * Math.sin(c.t * 5));
}
function npcOf(E) { try { const N = E.api('npc'); return N && typeof N.get === 'function' ? N : null; } catch { return null; } }
function player(E) { return E.api('player'); }
function setPose(E, kind, opts) { const P = player(E); if (P && P.setAction) P.setAction(kind, opts || {}); }

// ---------- פס ההתקדמות (התקנה) ----------
let barEl = null;
function showBar(info) {
  if (typeof document === 'undefined') return;
  if (!info) { if (barEl) barEl.style.display = 'none'; return; }
  if (!barEl) {
    if (!document.getElementById('tc-real-style')) {
      const s = document.createElement('style');
      s.id = 'tc-real-style';
      s.textContent = `.tc-real{position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:31;direction:rtl;font-family:${FONT};background:rgba(14,18,24,.8);color:#f3f1ea;border-radius:12px;padding:8px 14px 10px;min-width:230px;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:none;border:1px solid rgba(255,255,255,.14);text-align:center}
.tc-real b{display:block;font-size:14px;margin-bottom:6px}.tc-real-b{height:9px;border-radius:5px;background:rgba(255,255,255,.16);overflow:hidden}.tc-real-b span{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#ffd23f,#4cd17b)}
.tc-real small{display:block;margin-top:5px;font-size:11px;opacity:.75}`;
      document.head.appendChild(s);
    }
    barEl = document.createElement('div');
    barEl.className = 'tc-real';
    barEl.setAttribute('aria-live', 'polite');
    barEl.innerHTML = '<b></b><div class="tc-real-b"><span></span></div><small></small>';
    document.body.appendChild(barEl);
  }
  barEl.style.display = '';
  barEl.querySelector('b').textContent = info.label;
  barEl.querySelector('span').style.width = Math.round(clamp(info.k, 0, 1) * 100) + '%';
  barEl.querySelector('small').textContent = info.hint || '';
}

// ---------- מקומות ----------
// נקודת כביש קרובה למקום (לחנייה) ונקודת מדרכה לחפץ
function roadNear(E, spec) {
  const p = E.place(spec, 'road');
  if (!p) return null;
  const net = E.env().net;
  const q = net && net.count ? net.nearest(p.x, p.z, { maxDist: 60, filter: (e) => !e.bridge && e.cls !== 'highway' }) : null;
  return q ? { x: q.x, z: q.z, heading: q.heading, cls: q.cls } : { x: p.x, z: p.z, heading: p.heading || 0, cls: 'street' };
}
function sidewalkNear(E, spec, extra = 2.2) {
  const r = roadNear(E, spec);
  if (!r) return null;
  const s = curbSpot(E, r, extra);
  return { x: s.x, z: s.z, h: s.h, road: r };
}
// החפץ במקום שלו (חנות, תחנה, רציף): על המדרכה, הצד הקדמי אל הכביש
function propSpot(E, spec, i = 0, n = 1) {
  const s = sidewalkNear(E, spec, 2.4);
  if (!s) return null;
  const along = n > 1 ? (i - (n - 1) / 2) * 0.75 : 0;
  const rx = Math.cos(s.h), rz = Math.sin(s.h);
  const cand = { x: s.x + rx * along, z: s.z + rz * along, h: s.h, road: s.road };
  // לא על גג או בתוך בניין: אם הקרקע שם גבוהה מהמדרכה — שורה אל הכביש במקום לאורך המדרכה
  if (n > 1 && Math.abs(groundY(E, cand.x, cand.z) - groundY(E, s.x, s.z)) > 0.4) {
    const k = i * 0.7;
    return { x: s.x + fwdX(s.h) * k, z: s.z + fwdZ(s.h) * k, h: s.h, road: s.road };
  }
  return cand;
}

// ---------- הסחיבה: deliver עם prop ----------
// st.real: { phase, props:[...], placed:0 } · השלבים: go → pick → load (×n) → drop (הנסיעה — המנוע של deliver) → unload → place (×n) → [install]
function propOpts(P) { return { label: P.label, brand: P.brand, shape: P.shape, size: P.size, fragile: P.fragile, text: P.text, sub: P.sub, w: P.w, h: P.h, bg: P.bg, fg: P.fg, color: P.color, kind: P.paper }; }
function carryPose(P, p) { return P.pose || (p && p.heavy) || P.heavy ? 'carryHeavy' : (p && p.size && Math.max(...p.size) < 0.3) || P.small ? 'carrySmall' : 'carry'; }
function isBoat(E, vid) {
  try { const V = E.api('vehicles'); const v = V.get(vid); const sp = v && V.spec ? V.spec(v.type) : null; return !!(sp && sp.kind === 'boat'); } catch { return false; }
}
function cargoVid(E, st) {
  const c = CUR;
  const V = E.api('vehicles');
  if (st.vid && V.get(st.vid)) return st.vid;
  const p = E.pos();
  if (p.vid) return p.vid;
  if (c && c.vid && V.get(c.vid)) return c.vid;
  // הרכב הקרוב (אחרי שיחה ברגל — m18: ההוכחות מיעקב אל הרכב שחונה בשער)
  const near = V.nearest ? V.nearest(p.x, p.z, 45, (v) => !isBoat(E, v.id) && !(E.isTrafficAi && E.isTrafficAi(v.id))) : null;
  if (near) { st.vid = near; return near; }
  return null;
}

// ---------- דמויות הסיפור עולות לרכב ויורדות (deliver + board:['shmuel','menashe']) ----------
// go → board (הולכים אל הדלת הימנית, הדלת נפתחת, נכנסים) → drop (הנסיעה — deliver) → alight (יוצאים והולכים אל הכניסה)
function doorOf(E, vid, k) {
  const V = E.api('vehicles');
  const v = V.get(vid);
  if (!v) return null;
  const sp = V.spec ? V.spec(v.type) : null;
  const W = sp ? sp.w : 1.8;
  const h = v.heading;
  const back = k * 1.05;
  return { x: v.x + Math.cos(h) * (W / 2 + 0.75) - fwdX(h) * back, z: v.z + Math.sin(h) * (W / 2 + 0.75) - fwdZ(h) * back, h };
}
const BOARD = {
  enter(M, s, st, E) {
    // דמות של הסיפור (מחרוזת) או דמות כללית: {id, look:'elder'|'man'|'child'…} (רק גברים, בחורים וילדים)
    st.bd = { list: s.board.map((b) => (typeof b === 'string' ? { id: b, st: 'wait', t: 0 } : { id: b.id, look: LOOKS[b.look] || LOOKS.man, st: 'wait', t: 0 })) };
    st.phase = 'go';
    st.req = { vehicle: true };
    const N = npcOf(E);
    const sp = sidewalkNear(E, s.pickup, 2.2);
    if (N && sp) st.bd.list.forEach((b, i) => { if (!N.get(b.id)) N.spawn(b.id, { x: sp.x + Math.cos(sp.h) * (i * 0.9), z: sp.z + Math.sin(sp.h) * (i * 0.9), heading: wrap(sp.h + Math.PI), look: b.look }); });
    st.bdSpot = sp;
  },
  tick(M, s, st, E, dt, base, R) {
    const p = E.pos();
    const N = npcOf(E);
    const V = E.api('vehicles');
    if (st.phase === 'go') {
      const tg = st.bdSpot || st.pick;
      if (p.vid && tg && D(p, tg) <= 22 && p.kmh <= 6) {
        st.vid = p.vid;
        st.phase = 'board';
        st.req = null;
        st.bd.list.forEach((b, i) => { b.st = 'walk'; b.t = 0; b.k = i; const d = doorOf(E, st.vid, i); if (N && d) { N.walkTo(b.id, d.x, d.z); N.talk(b.id, false); } });
        E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'board') {
      let all = true;
      for (const b of st.bd.list) {
        b.t += dt;
        if (b.st === 'in') continue;
        all = false;
        const d = doorOf(E, st.vid, b.k);
        const g = N && N.get(b.id);
        if (b.st === 'walk') {
          if (!g || !d || D(g, d) < 0.9 || b.t > 9) { b.st = 'door'; b.t = 0; try { V.setDoor(st.vid, 'right', 1); } catch { /* */ } }
          else if (b.t > 1 && g.state !== 'walk') N.walkTo(b.id, d.x, d.z);
        } else if (b.st === 'door' && b.t > 0.7) {
          if (N) N.despawn(b.id);
          b.st = 'in';
          act(M, s, E, 'board', { kind: b.id });
          try { V.setDoor(st.vid, 'right', 0); } catch { /* */ }
        }
      }
      if (all) {
        st.t0 = M.t;
        st.d0 = Math.max(50, D(p, st.drop || p));
        if (s.onPickup) E.say(M, s.onPickup);
        else E.notify('עלו לרכב — סע בעדינות', { kind: 'ok' });
        st.phase = 'drop';
        st.req = { vehicle: true, vid: st.vid };
        E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'drop') {
      const r = base.tick(M, s, st, E, dt);
      if (r !== 'done') return r;
      st.timeLeft = s.time ? s.time - (M.t - st.t0) : null;
      st.phase = 'alight';
      st.req = null;
      st.at = 0;
      const sp = sidewalkNear(E, s.dropoff, 4);
      st.bd.list.forEach((b, i) => {
        const d = doorOf(E, p.vid || st.vid, i);
        if (N && d) { N.spawn(b.id, { x: d.x, z: d.z, heading: d.h, look: b.look }); if (sp) setTimeout(() => { try { N.walkTo(b.id, sp.x + i * 0.8, sp.z); } catch { /* */ } }, 300); }
        act(M, s, E, 'alight', { kind: b.id });
      });
      try { V.setDoor(p.vid || st.vid, 'right', 1); } catch { /* */ }
      E.stepChanged(M);
      return null;
    }
    if (st.phase === 'alight') {
      st.at += dt;
      if (st.at > 1) { try { V.setDoor(st.vid, 'right', 0); } catch { /* */ } }
      if (st.at > 3.2) { if (N) for (const b of st.bd.list) N.despawn(b.id); return 'done'; }
      return null;
    }
    return null;
  },
  target(M, s, st, E, base) {
    if (st.phase === 'go') { const tg = st.bdSpot || st.pick; return tg && { x: tg.x, z: tg.z, radius: 15, label: s.boardLabel || '' }; }
    if (st.phase === 'drop') return base.target(M, s, st, E);
    return null;
  },
  objective(M, s, st, E, base) {
    if (st.phase === 'go') return s.objective + (st.bdSpot && D(E.pos(), st.bdSpot) < 60 ? ' · עצור לידם' : '');
    if (st.phase === 'board') return 'עולים לרכב… חכה רגע';
    if (st.phase === 'alight') return 'יורדים ונכנסים פנימה…';
    return base.objective(M, s, st, E);
  },
};

export function withRealDeliver(base) {
  const R = {
    wantsInteract: (M, s) => !!s.prop,
    enter(M, s, st, E) {
      base.enter(M, s, st, E);
      if (s.board && !s.prop) { BOARD.enter(M, s, st, E); return; }
      if (!s.prop) return;
      const c = rt(E);
      const P = s.prop;
      const n = Math.max(1, Math.min(6, P.count || 1));
      st.rp = { list: [], placed: 0, P };
      st.vid = E.pos().vid || c.vid || null;
      if (P.from === 'hand' && c.hand) {
        st.rp.list.push(c.hand);
        c.hand.state = 'carry';
        st.phase = 'load';
      } else {
        // כמה חפצים שונים (items: ארגז, שלט, קומקום) או כמה מאותו סוג (count)
        const items = Array.isArray(P.items) && P.items.length ? P.items : null;
        const m = items ? items.length : n;
        for (let i = 0; i < m; i++) {
          const at = propSpot(E, s.pickup, i, m) || st.pick;
          const Pi = items ? { ...P, ...items[i] } : P;
          const p = spawnProp(c, Pi.kind || 'parcel', propOpts(Pi), at);
          p.state = 'shop';
          p.label = Pi.label;
          p.P = Pi;
          st.rp.list.push(p);
        }
        st.rp.n = m;
        st.phase = 'go';
      }
      st.req = st.phase === 'go' ? { vehicle: true } : null;
    },
    tick(M, s, st, E, dt) {
      if (s.board && !s.prop) return BOARD.tick(M, s, st, E, dt, base, R);
      if (!s.prop) return base.tick(M, s, st, E, dt);
      const c = rt(E);
      const p = E.pos();
      if (p.vid && !isBoat(E, p.vid)) c.vid = p.vid;
      const ph = st.phase;
      const list = st.rp.list;
      if (ph === 'go') {
        const first = list.find((q) => q.state === 'shop');
        if (first) setMark(c, first.group.position.x, first.group.position.z, (first.height || 0.4) + 0.2, false);
        const tg = first ? first.group.position : st.pick;
        if (D(p, tg) <= 26 && (!p.vid || p.kmh <= 6)) { if (p.vid) st.vid = p.vid; R.go(M, st, E, 'pick'); }
        return null;
      }
      if (ph === 'pick' || ph === 'load') {
        const holding = list.find((q) => q.state === 'carry');
        if (holding) {
          // נכנס לרכב עם החפץ ביד — החפץ נכנס איתו
          if (p.vid) { st.vid = p.vid; R.loadInto(st, E, holding, p.vid); act(M, s, E, 'load', holding); return R.afterLoad(M, s, st, E); }
          const vid = cargoVid(E, st);
          const tp = vid && trunkPointOf(E, vid);
          if (tp) setMark(c, tp.x, tp.z, 1.3); else setMark(c, null);
          if (st.phase !== 'load') R.go(M, st, E, 'load');
          return null;
        }
        const next = list.find((q) => q.state === 'shop');
        if (!next) return R.afterLoad(M, s, st, E);
        setMark(c, next.group.position.x, next.group.position.z, (next.height || 0.4) + 0.2, false);
        if (st.phase !== 'pick') R.go(M, st, E, 'pick');
        return null;
      }
      if (ph === 'drop') {
        const vid = st.vid;
        // מי שמקבל את החפץ מחכה ביעד (דמות של הסיפור — מערכת הדמויות)
        if (s.prop.handTo && !st.npcUp && st.drop && D(p, st.drop) < 160) {
          st.npcUp = true;
          const N = npcOf(E);
          const sp = sidewalkNear(E, s.dropoff, 3.6);
          if (N && sp) N.spawn(s.prop.handTo, { x: sp.x, z: sp.z, heading: wrap(sp.h + Math.PI) });
        }
        st.req = { vehicle: true, vid: vid && E.api('vehicles').get(vid) ? vid : null };
        setMark(c, null);
        const r = base.tick(M, s, st, E, dt);
        if (r === 'done') { st.timeLeft = s.time ? s.time - (M.t - st.t0) : null; R.go(M, st, E, 'unload'); return null; }
        return r;
      }
      if (ph === 'unload' || ph === 'place') {
        const holding = list.find((q) => q.state === 'carry');
        if (holding) {
          const spot = R.dropSpot(M, s, st, E, st.rp.placed);
          setMark(c, spot.x, spot.z, 1.6);
          if (st.phase !== 'place') R.go(M, st, E, 'place');
          return null;
        }
        const inCar = list.find((q) => q.state === 'car');
        if (!inCar) {
          if (s.prop.install && !st.installed) { R.go(M, st, E, 'install'); return null; }
          return 'done';
        }
        const tp = trunkPointOf(E, inCar.vid);
        if (tp) setMark(c, tp.x, tp.z, 1.3);
        if (st.phase !== 'unload') R.go(M, st, E, 'unload');
        return null;
      }
      if (ph === 'install') {
        st.holdSec = s.prop.install.seconds || 4;
        const spot = R.dropSpot(M, s, st, E, 0);
        const near = D(p, spot) <= PLACE_R + 0.6;
        const last = list[list.length - 1];
        if (st.holding) setMark(c, null); else setMark(c, spot.x, spot.z, 1.8);
        const lp = last ? last.group.getWorldPosition(new THREE.Vector3()) : null;
        const done = holdTick(M, s, st, E, dt, near, { seconds: st.holdSec, label: s.prop.install.label || 'מתקין…', pose: s.prop.install.pose || 'work', focus: lp ? { x: lp.x, z: lp.z, y: lp.y + 1.4 } : null, onProgress: (k) => { if (last && last.open) last.open(k); } });
        if (done) {
          st.installed = true;
          if (last && last.open) last.open(1);
          act(M, s, E, 'install', last);
          if (s.prop.install.done) E.notify(s.prop.install.done, { kind: 'ok' });
          return 'done';
        }
        return null;
      }
      return base.tick(M, s, st, E, dt);
    },
    go(M, st, E, ph) {
      st.phase = ph;
      st.req = ph === 'go' ? { vehicle: true } : ph === 'drop' ? { vehicle: true, vid: st.vid } : ph === 'load' ? null : { foot: true };
      E.stepChanged(M);
    },
    loadInto(st, E, p, vid) {
      const c = rt(E);
      const V = E.api('vehicles');
      const obj = V.object3d ? V.object3d(vid) : null;
      const k = c.cargo.filter((q) => q.vid === vid).length;
      const sl = carSlotFor(E, vid, k, Math.max(2, st.rp.list.length), { size: p.size });
      setPose(E, null, { prop: null });
      p.group.removeFromParent();
      if (obj) { obj.add(p.group); p.group.position.set(sl.x, sl.y, sl.z); p.group.rotation.set(0, k % 2 ? 0.12 : -0.08, 0); }
      else { c.root.add(p.group); p.group.visible = false; }
      p.state = 'car'; p.vid = vid; p.where = 'car';
      if (c.hand === p) c.hand = null;
      if (!c.cargo.includes(p)) c.cargo.push(p);
      E.play && E.play('pickup');
    },
    afterLoad(M, s, st, E) {
      const left = st.rp.list.filter((q) => q.state === 'shop').length;
      if (left) { R.go(M, st, E, 'pick'); return null; }
      // הכול ברכב — יוצאים לדרך: השעון והמרחק מתחילים עכשיו (כמו האיסוף של deliver)
      st.t0 = M.t;
      st.d0 = Math.max(50, D(E.pos(), st.drop || E.pos()));
      if (s.onPickup) E.say(M, s.onPickup);
      else E.notify(st.rp.list.length > 1 ? `הכול ברכב (${st.rp.list.length}) — לדרך` : `${s.prop.label || s.cargo || 'המטען'} ברכב — לדרך`, { kind: 'ok' });
      if (s.blockers && base.blockers) base.blockers(M, s, st, E);
      R.go(M, st, E, 'drop');
      return null;
    },
    // המקום להניח בו: ליד הדלת של היעד (מדרכה), או מול הדמות שמקבלת
    dropSpot(M, s, st, E, i) {
      if (st.spots && st.spots[i]) return st.spots[i];
      st.spots = st.spots || [];
      const P = s.prop;
      const N = npcOf(E);
      if (P.handTo && N) {
        const g = N.get(P.handTo);
        if (g) return { x: g.x + fwdX(g.heading) * 0.8, z: g.z + fwdZ(g.heading) * 0.8, h: g.heading + Math.PI, npc: P.handTo };
      }
      if (!st.spotBase && P.wall) {
        // תולים על קיר: הקיר של הבניין שמול המדרכה (כמו הדלת של עבודת המשלוחים)
        const r = roadNear(E, s.dropoff);
        const curb = r && curbSpot(E, r, 2.4);
        const w = curb && wallSpot(E, curb, r);
        if (w) st.spotBase = { x: w.x + fwdX(w.h) * 0.9, z: w.z + fwdZ(w.h) * 0.9, h: w.h, wall: { x: w.x + fwdX(w.h) * 0.05, z: w.z + fwdZ(w.h) * 0.05, h: w.h } };
      }
      const base0 = st.spotBase || (st.spotBase = sidewalkNear(E, s.dropoff, P.dropFar || 3.4) || { x: E.pos().x, z: E.pos().z, h: 0 });
      const rx = Math.cos(base0.h), rz = Math.sin(base0.h);
      const k = i - ((st.rp.n || P.count || 1) - 1) / 2;
      const sp = { x: base0.x + rx * k * (P.gap || 0.62), z: base0.z + rz * k * (P.gap || 0.62), h: base0.h };
      st.spots[i] = sp;
      return sp;
    },
    interact(M, s, st, E) {
      if (!s.prop) return base.interact ? base.interact(M, s, st, E) : false;
      const c = rt(E);
      const p = E.pos();
      const list = st.rp.list;
      if (st.phase === 'pick') {
        const next = list.filter((q) => q.state === 'shop').sort((a, b) => D(p, a.group.position) - D(p, b.group.position))[0];
        if (!next || D(p, next.group.position) > PICK_R + 0.4) return false;
        next.state = 'carry';
        c.hand = next;
        setPose(E, carryPose(next.P || s.prop, next), { prop: next.group });
        E.play && E.play('pickup');
        act(M, s, E, 'pick', next);
        M.dirty = true;
        return true;
      }
      if (st.phase === 'load') {
        const h = list.find((q) => q.state === 'carry');
        const vid = cargoVid(E, st);
        const tp = vid && trunkPointOf(E, vid);
        if (!h || !tp || D(p, tp) > TRUNK_R + 0.4) return false;
        st.vid = vid;
        R.loadInto(st, E, h, vid);
        act(M, s, E, 'load', h);
        const left = list.filter((q) => q.state === 'shop').length;
        E.notify(left ? `הועמס — עוד ${left}` : 'הועמס', { kind: 'ok' });
        M.dirty = true;
        return true;
      }
      if (st.phase === 'unload') {
        const inCar = list.find((q) => q.state === 'car');
        const tp = inCar && trunkPointOf(E, inCar.vid);
        if (!inCar || !tp || D(p, tp) > TRUNK_R + 0.4) return false;
        inCar.state = 'carry';
        c.cargo = c.cargo.filter((q) => q !== inCar);
        c.hand = inCar;
        setPose(E, carryPose(inCar.P || s.prop, inCar), { prop: inCar.group });
        act(M, s, E, 'unload', inCar);
        M.dirty = true;
        return true;
      }
      if (st.phase === 'place') {
        const h = list.find((q) => q.state === 'carry');
        const spot = R.dropSpot(M, s, st, E, st.rp.placed);
        if (!h || D(p, spot) > PLACE_R + 0.5) return false;
        setPose(E, null, { prop: null });
        c.hand = null;
        if (spot.npc) {
          // הדמות מקבלת: החפץ בידיים שלה
          c.root.add(h.group);
          c.held.set(h, spot.npc);
          const N = npcOf(E);
          if (N) { N.lookAt(spot.npc, p.x, null, p.z); N.talk(spot.npc, true); setTimeout(() => { try { N.talk(spot.npc, false); } catch { /* */ } }, 1500); }
        } else if (st.spotBase && st.spotBase.wall && s.prop.install) placeAt(c, h, { ...st.spotBase.wall, h: st.spotBase.wall.h + Math.PI });
        else placeAt(c, h, { ...spot, h: spot.h + Math.PI });
        h.state = 'placed';
        c.placed.push(h);
        st.rp.placed++;
        act(M, s, E, spot.npc ? 'give' : 'place', h);
        if (s.prop.placedSay && st.rp.placed === 1) E.say(M, s.prop.placedSay);
        M.dirty = true;
        return true;
      }
      if (st.phase === 'install') return holdStart(M, s, st, E);
      return false;
    },
    target(M, s, st, E) {
      if (s.board && !s.prop) return BOARD.target(M, s, st, E, base);
      if (!s.prop) return base.target(M, s, st, E);
      const p = E.pos();
      const list = st.rp.list;
      if (st.phase === 'go') { const f = list.find((q) => q.state === 'shop'); return f ? { x: f.group.position.x, z: f.group.position.z, radius: 15, label: s.prop.label || '' } : st.pick && { ...st.pick, radius: 15 }; }
      if (st.phase === 'pick') {
        const n = list.filter((q) => q.state === 'shop').sort((a, b) => D(p, a.group.position) - D(p, b.group.position))[0];
        if (!n) return null;
        // הסמן על החפץ עצמו (הרכב החונה יכול לעמוד בצד אחד שלו)
        const at = n.group.position;
        return D(p, at) <= PICK_R ? null : { x: at.x, z: at.z, radius: 1.2, label: n.label || s.prop.label || '' };
      }
      if (st.phase === 'load') { const vid = cargoVid(E, st); const tp = vid && trunkPointOf(E, vid); return !tp || D(p, tp) <= TRUNK_R ? null : { x: tp.x, z: tp.z, radius: 1.4, label: 'תא המטען' }; }
      if (st.phase === 'drop') return base.target(M, s, st, E);
      if (st.phase === 'unload') { const q = list.find((x) => x.state === 'car'); const tp = q && trunkPointOf(E, q.vid); return !tp || D(p, tp) <= TRUNK_R ? null : { x: tp.x, z: tp.z, radius: 1.4, label: 'תא המטען' }; }
      if (st.phase === 'place' || st.phase === 'install') { const sp = R.dropSpot(M, s, st, E, st.phase === 'place' ? st.rp.placed : 0); return D(p, sp) <= PLACE_R ? null : { x: sp.x, z: sp.z, radius: 1.4, label: s.prop.dropLabel || '' }; }
      return null;
    },
    objective(M, s, st, E) {
      if (s.board && !s.prop) return BOARD.objective(M, s, st, E, base);
      if (!s.prop) return base.objective(M, s, st, E);
      const P = s.prop, k = KEY(), p = E.pos();
      const name = P.label || s.cargo || 'החפץ';
      const list = st.rp.list;
      const n = list.length;
      const cnt = (f) => (n > 1 ? ` (${list.filter(f).length}/${n})` : '');
      switch (st.phase) {
        case 'go': return s.objective + (D(p, st.pick || p) < 70 ? ' · עצור ליד ' + name : '');
        case 'pick': {
          const t = R.target(M, s, st, E);
          const nx = list.filter((q) => q.state === 'shop').sort((a, b) => D(p, a.group.position) - D(p, b.group.position))[0];
          const nm = (nx && nx.label) || name;
          return t ? `לך אל ${nm}` : `${k} — הרם את ${nm}${cnt((q) => q.state !== 'shop')}`;
        }
        case 'load': return R.target(M, s, st, E) ? `סחוב אל הרכב · ${name}` : `${k} — העמס לרכב`;
        case 'drop': return base.objective(M, s, st, E);
        case 'unload': return R.target(M, s, st, E) ? 'לך אל תא המטען' : `${k} — הוצא את ${name}`;
        case 'place': { const t = R.target(M, s, st, E); return t ? `סחוב אל ${P.dropLabel || 'היעד'}` : `${k} — ${P.handTo ? 'מסור' : 'הנח'} את ${name}${cnt((q) => q.state === 'placed' || q.state === 'carry')}`; }
        case 'install': return holdObjective(st, R.target(M, s, st, E) ? `לך אל ${P.dropLabel || 'המקום'}` : null, P.install.label || 'התקן');
        default: return s.objective;
      }
    },
    event(M, s, st, E, type, e) { if (base.event) base.event(M, s, st, E, type, e); },
    timeLeft(M, s, st) { return st.phase === 'drop' && s.time ? Math.max(0, s.time - (M.t - st.t0)) : null; },
    exit(M, s, st, E) {
      if (st.bd && st.phase !== 'alight') { const N = npcOf(E); if (N) for (const b of st.bd.list) if (b.st === 'walk' || b.st === 'door') N.despawn(b.id); }
      if (base.exit) base.exit(M, s, st, E);
      holdEnd(st, E);
    },
  };
  for (const k of Object.keys(base)) if (!(k in R)) R[k] = base[k];
  return R;
}

// ---------- החזקת F (התקנה) — משותף לסחיבה ולשלב install ----------
function holdStart(M, s, st, E) {
  if (st.holdReady === false) return false;
  st.holding = true;
  // לחיצה של בדיקה (trigger) — בלי מקש לחוץ: ממשיכים לבד עד הסוף
  st.auto = !(E.actionDown && E.actionDown());
  M.dirty = true;
  return true;
}
function holdTick(M, s, st, E, dt, near, o) {
  st.holdReady = near;
  if (!near) { if (st.holding) holdEnd(st, E); return false; }
  if (st.holding && !st.auto && !(E.actionDown && E.actionDown())) holdEnd(st, E);
  if (!st.holding) { showBar(st.prog > 0 ? { label: o.label, k: st.prog / o.seconds, hint: `החזק ${KEY()} כדי להמשיך` } : null); return false; }
  if (!st.posed) {
    st.posed = true;
    setPose(E, o.pose || 'work', o.prop ? { prop: o.prop.group } : {});
    const P = player(E);
    if (P && P.setControlEnabled) P.setControlEnabled(false);
    // יוסף פונה אל העבודה, והמצלמה מראה מהצד את הידיים ואת מה שמתקינים
    if (o.focus && P) {
      const pp = E.pos(), f = o.focus;
      const h = headingOf(f.x - pp.x, f.z - pp.z);
      try { P.teleport(pp.x, pp.z, h); } catch { /* */ }
      const gy = groundY(E, pp.x, pp.z);
      const mx = (pp.x + f.x) / 2, mz = (pp.z + f.z) / 2, my = Number.isFinite(f.y) ? (gy + 1.1 + f.y) / 2 : gy + 1.2;
      const sx = Math.cos(h), sz = Math.sin(h), d = o.camDist || 3.4;
      if (P.cameraCut) P.cameraCut({ x: mx + sx * d - fwdX(h) * 1.2, y: my + 0.9, z: mz + sz * d - fwdZ(h) * 1.2, lx: mx, ly: my, lz: mz, duration: o.seconds + 0.8, then: 'back', fov: 50 });
    }
    if (o.onStart) o.onStart();
  }
  st.prog = (st.prog || 0) + dt;
  const k = clamp(st.prog / o.seconds, 0, 1);
  showBar({ label: o.label, k, hint: st.auto ? '' : `החזק ${KEY()}` });
  if (o.onProgress) o.onProgress(k);
  if (k >= 1) { holdEnd(st, E, true); return true; }
  return false;
}
function holdEnd(st, E, finished) {
  if (st.posed) {
    st.posed = false;
    setPose(E, null, { prop: null });
    const P = player(E);
    if (P && P.setControlEnabled) P.setControlEnabled(true);
  }
  st.holding = false;
  if (finished || !st.prog) showBar(null);
}
function holdObjective(st, walk, label) {
  if (walk) return walk;
  if (st.holding) return `${label}… ${Math.round(clamp((st.prog || 0) / (st.holdSec || 1), 0, 1) * 100)}%`;
  return `${KEY()} — החזק: ${label}`;
}

// ---------- בדיקה (type: 'inspect') ----------
// { at | on:'nearestCar', prop:{kind,...}, pose:'inspect'|'look', reveal:true, open:true, take:true, kind, lines, cam }
// walk → (F) look: מצלמה קרובה, תנוחה, החשיפה, השורות → done
function focusOf(st) {
  const p = st.prop;
  const g = p.group;
  g.updateMatrixWorld(true);
  const f = (st.useFocus2 && p.focus2) || p.focus || { y: (p.height || 0.5) * 0.6, z: 0 };
  const v = new THREE.Vector3(f.x || 0, f.y || 0, f.z || 0).applyMatrix4(g.matrixWorld);
  return v;
}
export const inspect = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const c = rt(E);
    st.phase = 'walk';
    st.req = { foot: true };
    const P = s.prop || {};
    if (s.on === 'nearestCar' || s.on === 'missionCar') {
      // הרכב הנטוש (m13): הרכב של השלב הקודם (המרדף) או הקרוב; החפץ על המושב, הדלת פתוחה
      const V = E.api('vehicles');
      const p = E.pos();
      const mine = s.on === 'missionCar' && M.npcs && M.npcs.length ? M.npcs[M.npcs.length - 1] : null;
      const vid = (mine && V.get(mine) ? mine : null) || V.nearest(p.x, p.z, 60, (v) => v.id !== p.vid && v.id !== c.vid);
      if (vid) { try { V.setControls(vid, { brake: 1, handbrake: 1 }); V.setDriver && V.setDriver(vid, 'none'); } catch { /* */ } }
      st.car = vid || null;
      st.prop = spawnProp(c, P.kind || 'card_note', P);
      const obj = vid && V.object3d ? V.object3d(vid) : null;
      if (obj) {
        const seat = V.seat ? V.seat(vid, 'driver') : null;
        obj.add(st.prop.group);
        st.prop.group.position.set(seat ? seat.x : -0.4, (seat ? seat.y : 0.5) + 0.03, seat ? seat.z : 0);
        try { V.setDoor(vid, 'left', 1); } catch { /* */ }
      } else placeAt(c, st.prop, E.pos());
    } else {
      const at = s.at ? E.place(s.at, 'foot') : E.pos();
      const s2 = s.curb !== false ? sidewalkNear(E, s.at || E.pos(), P.far || 2.6) : null;
      const sp = s2 || { x: at.x, z: at.z, h: 0 };
      const h = (s2 ? s2.h : 0) + Math.PI + (P.turn || 0);
      if (P.table) {
        // על שולחן (הארכיון, המוסך): השולחן, והחפץ על המשטח
        st.table = spawnProp(c, 'table', { wood: P.table === 'wood' }, { x: sp.x, z: sp.z, h });
        st.prop = spawnProp(c, P.kind || 'paper', P, null);
        st.table.group.add(st.prop.group);
        st.prop.group.position.set(0, st.table.top + 0.002, 0);
        st.prop.focus = st.prop.focus || { y: 0, z: 0 };
        st.onTable = true;
      } else st.prop = spawnProp(c, P.kind || 'parcel', P, { x: sp.x, z: sp.z, h });
    }
    st.prop.pulse = true;
  },
  // נקודת העמידה: מול החפץ (בצד הפנים שלו)
  stand(st, E) {
    const g = st.prop.group;
    const f = focusOf(st);
    if (st.car && E) {
      // ליד הדלת הפתוחה של הנהג (שמאל)
      const V = E.api('vehicles');
      const v = V.get(st.car);
      if (v) { const sp = V.spec ? V.spec(v.type) : null; const W = sp ? sp.w : 1.8; return { x: v.x - Math.cos(v.heading) * (W / 2 + 0.7), z: v.z - Math.sin(v.heading) * (W / 2 + 0.7), at: f }; }
    }
    if (g.parent && g.parent.name !== 'real-actions' && !st.onTable) return { x: f.x, z: f.z, h: 0, at: f }; // על רכב — ליד הדלת
    const h = -(st.onTable ? st.table.group.rotation.y : g.rotation.y);
    if (st.onTable) return { x: f.x + fwdX(h) * 0.95, z: f.z + fwdZ(h) * 0.95, at: f };
    const off = st.useFocus2 && st.prop.focus2 && st.prop.focus2.side ? { x: Math.cos(h), z: Math.sin(h) } : { x: fwdX(h), z: fwdZ(h) };
    const dist = (st.prop.focus && st.prop.focus.z ? 0 : 0.2) + (st.prop.size ? Math.min(1.6, st.prop.size[2] / 2) : 0.3) + 0.75;
    return { x: f.x + off.x * dist, z: f.z + off.z * dist, at: f };
  },
  tick(M, s, st, E, dt) {
    const c = rt(E);
    const p = E.pos();
    if (st.phase === 'walk') {
      const sd = inspect.stand(st, E);
      setMark(c, sd.at.x, sd.at.z, 0.6, false, sd.at.y);
      return null;
    }
    if (st.phase === 'look') {
      st.lt += dt;
      const k = clamp((st.lt - 0.6) / 1.6, 0, 1);
      if (st.prop.reveal) st.prop.reveal(k);
      if (s.open && st.prop.open) st.prop.open(clamp((st.lt - 0.8) / 1.2, 0, 1));
      if (st.lt > 2.4 && !st.talked) {
        st.talked = true;
        const g = { kind: s.kind || 'scene', lines: s.lines || [] };
        // קול וכתוביות (המצלמה נשארת על מה שמתגלה — לא עוברת לפנים של הדובר)
        const fin = () => { st.finished = true; };
        if (!g.lines.length) st.finished = true;
        else E.say(M, g, fin);
      }
      if (st.finished && st.lt > 3) {
        if (st.camDur && st.lt < st.camDur) { try { player(E).cameraCut(null); } catch { /* */ } }
        if (s.take && !st.took) {
          // לוקחים חלק (הלוח מהעמוד, היומן) — ביד, לשלב הבא (deliver עם prop.from:'hand')
          st.took = true;
          const t = makeProp(s.take.kind || 'paper', s.take);
          c.props.add(t);
          if (st.prop.part) st.prop.part.visible = false;
          c.hand = t;
          setPose(E, 'carrySmall', { prop: t.group });
          act(M, s, E, 'take', t);
        }
        return 'done';
      }
      return null;
    }
    return null;
  },
  interact(M, s, st, E) {
    if (st.phase !== 'walk') return false;
    const p = E.pos();
    const sd = inspect.stand(st, E);
    if (D(p, sd.at) > (s.reach || 2.4) + (st.prop.size ? Math.max(st.prop.size[0], st.prop.size[2]) / 2 : 0)) return false;
    st.phase = 'look';
    st.lt = 0;
    act(M, s, E, 'inspect', st.prop);
    st.prop.pulse = false;
    st.prop.glow(0);
    setMark(rt(E), null);
    const P = player(E);
    if (P && P.setControlEnabled) P.setControlEnabled(false);
    const f = sd.at;
    // יוסף פונה אל החפץ ומתכופף / מסתכל
    try { const h = headingOf(f.x - p.x, f.z - p.z); P.teleport(p.x, p.z, h); } catch { /* */ }
    const low = (f.y - groundY(E, f.x, f.z)) < 0.9;
    setPose(E, s.pose || (low ? 'inspect' : 'look'));
    // המצלמה: קרוב ומהצד (רואים את יוסף ואת מה שמתגלה), ונשארת על החפץ כל זמן השורות
    const dx = p.x - f.x, dz = p.z - f.z, L = Math.hypot(dx, dz) || 1;
    const side = { x: -dz / L, z: dx / L };
    const cam = s.cam || {};
    const dist = cam.dist || 1.9;
    const nl = (s.lines || []).length;
    const dur = cam.time || Math.min(16, 3 + nl * 3.4);
    P.cameraCut({ x: f.x + (dx / L) * dist * 0.6 + side.x * dist, y: f.y + (cam.up ?? 0.6), z: f.z + (dz / L) * dist * 0.6 + side.z * dist, lx: f.x, ly: f.y, lz: f.z, duration: dur, then: 'back', fov: cam.fov || 44 });
    st.camDur = dur;
    M.dirty = true;
    return true;
  },
  target(M, s, st, E) {
    if (st.phase !== 'walk') return null;
    const sd = inspect.stand(st, E);
    return D(E.pos(), sd.at) <= (s.reach || 2.4) ? null : { x: sd.x, z: sd.z, radius: 1.2, label: s.prop && s.prop.label ? s.prop.label : '' };
  },
  objective(M, s, st, E) {
    if (st.phase === 'walk') return inspect.target(M, s, st, E) ? s.objective : `${KEY()} — ${s.act || (s.verb || 'בדוק') + (s.prop && s.prop.label ? ' את ' + s.prop.label : '')}`;
    return s.objective;
  },
  exit(M, s, st, E) {
    if (st.prop) st.prop.pulse = false;
    if (st.phase === 'look') {
      const P = player(E);
      if (P && P.setControlEnabled) P.setControlEnabled(true);
      if (!s.take) setPose(E, null, { prop: null });
    }
    if (st.car) { try { E.api('vehicles').setDoor(st.car, 'left', 0); } catch { /* */ } }
  },
};

// ---------- התקנה (type: 'install') ----------
// { at | on:'vehicle', seconds, pose:'work'|'fuel'|'pull', prop (מה שמתקינים, מופיע במקום), tool (ביד), helper, label, effect, done }
export const install = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const c = rt(E);
    st.phase = 'walk';
    st.req = { foot: true };
    st.holdSec = s.seconds || 4;
    st.prog = 0;
    const p = E.pos();
    if (s.on === 'vehicle') {
      st.vid = p.vid || c.vid;
    } else {
      const far = (s.prop && s.prop.far) || s.far || 2.6;
      const sp = s.curb === false ? { ...E.place(s.at, 'foot'), h: 0 } : sidewalkNear(E, s.at || p, far) || { x: p.x, z: p.z, h: 0 };
      st.spot = { x: sp.x, z: sp.z, h: sp.h };
      st.propAt = { x: sp.x, z: sp.z, h: sp.h };
      if (s.prop) {
        st.prop = spawnProp(c, s.prop.kind, s.prop, { x: sp.x, z: sp.z, h: sp.h + Math.PI });
        st.prop.pulse = true;
        if (st.prop.showGear) st.prop.showGear(!s.prop.noGear);
        // נקודת העבודה: מול החפץ, בצד שפונה אל הכביש
        const dep = (st.prop.size ? st.prop.size[2] : 0.5) / 2 + 0.85;
        st.spot = { x: sp.x + fwdX(sp.h) * dep, z: sp.z + fwdZ(sp.h) * dep, h: sp.h };
      }
    }
    if (s.station) st.pump = spawnProp(c, 'pump', {}, null);
    // צריך להביא את הרכב למקום (המוסך) לפני שמתקינים
    if (s.on === 'vehicle' && s.at) { st.go = E.place(s.at, 'road'); st.req = { vehicle: true }; st.phase = 'drive'; }
    st.helpers = s.helper ? (Array.isArray(s.helper) ? s.helper : [s.helper]) : [];
  },
  // העוזרים (שבתאי, יוני) עומדים ליד העבודה ומדברים
  helpersUp(st, E) {
    if (st.helpUp || !st.helpers.length) return;
    const N = npcOf(E);
    const sp = install.spot(st, E);
    if (!N || !sp) return;
    st.helpUp = true;
    const h = sp.h || 0;
    st.helpers.forEach((id, i) => { const side = i % 2 ? -1 : 1; N.spawn(id, { x: sp.x + Math.cos(h) * side * (1.4 + i * 0.3) - fwdX(h) * 0.6, z: sp.z + Math.sin(h) * side * (1.4 + i * 0.3) - fwdZ(h) * 0.6, heading: h }); });
  },
  spot(st, E) {
    if (st.vid) {
      // ליד הרכב: פתח הדלק בצד שמאל מאחור / מכסה המנוע מקדימה
      const v = E.api('vehicles').get(st.vid);
      if (!v) return null;
      const sp = E.api('vehicles').spec ? E.api('vehicles').spec(v.type) : null;
      const L = sp ? sp.len : 4.4, W = sp ? sp.w : 1.8;
      const h = v.heading;
      const back = st.front ? -L / 2 - 0.9 : L * 0.22;
      const side = st.front ? 0 : -(W / 2 + 0.75);
      return { x: v.x - fwdX(h) * back + Math.cos(h) * side, z: v.z - fwdZ(h) * back + Math.sin(h) * side, h };
    }
    return st.spot;
  },
  tick(M, s, st, E, dt) {
    const c = rt(E);
    const p = E.pos();
    st.front = s.side === 'front';
    if (st.phase === 'talk') return st.talked ? 'done' : null;
    if (st.go && !st.arrived) {
      setMark(c, null);
      if (p.vid && D(p, st.go) <= 30 && p.kmh <= 5) { st.arrived = true; st.vid = p.vid; st.req = { foot: true }; st.phase = 'walk'; E.stepChanged(M); }
      return null;
    }
    const sp = install.spot(st, E);
    if (!sp) return 'done';
    install.helpersUp(st, E);
    if (st.pump && !st.pumpPlaced) {
      // משאבה ליד הרכב (פיית הדלק מחוברת אליה)
      st.pumpPlaced = true;
      const h = sp.h || 0;
      placeAt(c, st.pump, { x: sp.x + Math.cos(h) * -1.4, z: sp.z + Math.sin(h) * -1.4, h: h + Math.PI / 2 });
    }
    const near = D(p, sp) <= PLACE_R + 0.6;
    st.phase = near ? 'work' : 'walk';
    if (!st.holding) setMark(c, sp.x, sp.z, 1.4);
    else setMark(c, null);
    if (st.helpers.length && near && !st.helperLook) { const N = npcOf(E); if (N) { st.helperLook = true; for (const id of st.helpers) N.lookAt(id, sp.x, null, sp.z); } }
    const tool = s.tool && !st.toolProp ? (st.toolProp = makeProp(s.tool.kind, s.tool)) : st.toolProp;
    if (tool && !c.props.has(tool)) c.props.add(tool);
    const fp = st.prop ? st.prop.group.getWorldPosition(new THREE.Vector3()) : null;
    const vv = st.vid ? E.api('vehicles').get(st.vid) : null;
    const focus = fp ? { x: fp.x, z: fp.z, y: fp.y + (st.prop.height || 0.6) * 0.6 } : vv ? { x: vv.x, z: vv.z, y: (Number.isFinite(vv.y) ? vv.y : groundY(E, vv.x, vv.z)) + 0.9 } : null;
    const done = holdTick(M, s, st, E, dt, near, {
      seconds: st.holdSec, label: s.label || 'מתקין…', pose: s.pose || 'work', prop: tool, focus, camDist: s.camDist,
      onProgress: (k) => {
        if (!st.prop) return;
        // גלגל השיניים נכנס למנגנון (m28) ואז מסתובב; אחרים — נפתחים/נבנים לפי ההתקדמות
        if (st.prop.showGear && s.prop.noGear) { st.prop.showGear(k > 0.25); if (st.prop.spin) st.prop.spin(Math.max(0, k - 0.5) * Math.PI * 2); }
        else { if (st.prop.open && !st.prop.showGear) st.prop.open(k); if (st.prop.spin) st.prop.spin(k * Math.PI * 2); }
      },
    });
    if (done) {
      act(M, s, E, 'install', st.prop || st.toolProp || null);
      install.effect(M, s, st, E);
      if (s.done) E.notify(s.done, { kind: 'ok' });
      if (s.lines && s.lines.length) {
        // השורות אחרי העבודה (שבתאי: "סיבוב אחד ביד…") — פנים אל פנים, ואז הלאה
        st.phase = 'talk';
        st.req = null;
        if (s.cinematic) E.cinematic(s.cinematic); // m28: הבהוב הבדיקה של המגדלור אחרי שהגלגל נכנס
        const g = { kind: s.kind || 'scene', lines: s.lines };
        const fin = () => { st.talked = true; };
        if (!(g.kind === 'scene' && E.converse(M, g, fin))) E.say(M, g, fin);
        return null;
      }
      return 'done';
    }
    return null;
  },
  effect(M, s, st, E) {
    const fx = s.effect;
    if (fx === 'upgrade') {
      // installTo (m27): מה שנבנה הופך לרכב אמיתי של התפקיד, במקום שבו נבנה
      let vid0 = null;
      if (s.installTo) {
        const at = st.spot || E.pos();
        vid0 = E.ensureRole(M, s.installTo, { x: at.x, z: at.z, heading: at.h || 0 });
        if (st.prop && CUR) { dropProp(CUR, st.prop); st.prop = null; }
      }
      const vid = vid0 || st.vid || E.pos().vid || (CUR && CUR.vid), V = E.api('vehicles');
      if (vid && V.setUpgrades) {
        const cur = (E.api('economy').upgrades && E.api('economy').upgrades()) || {};
        V.setUpgrades(vid, { engine: Math.max(1, cur.engine || 0), brakes: Math.max(1, cur.brakes || 0) });
      }
      // הארגזים שהובאו נפתחים ונעלמים (החלקים בפנים — ברכב)
      if (CUR) for (const q of CUR.placed.splice(0)) dropProp(CUR, q);
    }
    if (fx === 'fuel') { const vid = st.vid, V = E.api('vehicles'); if (vid && V.refuel) V.refuel(vid); }
    if (fx === 'consumePlaced' && CUR) for (const q of CUR.placed.splice(0)) dropProp(CUR, q);
    // החלקים שבאו ברכב נכנסו לעבודה (מכונית המירוץ)
    if (s.consume === 'cargo' && CUR) for (const q of CUR.cargo.splice(0)) dropProp(CUR, q);
    if (s.consume === 'placed' && CUR) for (const q of CUR.placed.splice(0)) dropProp(CUR, q);
    if (st.prop) st.prop.pulse = false;
  },
  interact(M, s, st, E) {
    const sp = install.spot(st, E);
    if (!sp || D(E.pos(), sp) > PLACE_R + 0.6) return false;
    return holdStart(M, s, st, E);
  },
  target(M, s, st, E) {
    if (st.go && !st.arrived) return { x: st.go.x, z: st.go.z, radius: 20, label: '' };
    const sp = install.spot(st, E);
    return !sp || D(E.pos(), sp) <= PLACE_R + 0.6 ? null : { x: sp.x, z: sp.z, radius: 1.4, label: s.where || '' };
  },
  objective(M, s, st, E) {
    if (st.go && !st.arrived) return s.objective + ' · סע לשם ועצור';
    return holdObjective(st, install.target(M, s, st, E) ? `לך אל ${s.where || 'המקום'}` : null, s.label || 'התקן');
  },
  timeLeft: () => null,
  exit(M, s, st, E) {
    holdEnd(st, E, true);
    if (st.helpUp) { const N = npcOf(E); if (N) for (const id of st.helpers) N.despawn(id); }
    if (st.pump && CUR && !s.keepPump) dropProp(CUR, st.pump);
    if (st.toolProp && CUR) { CUR.props.delete(st.toolProp); st.toolProp.dispose(); }
  },
};

// ---------- מסירה בשיחה (talk + handoff) ----------
// handoff: { from: 'zeev'|'yosef', to: 'yosef'|'alon'|..., prop:{kind,...}, keep:true } — החפץ ביד של הנותן כל השיחה, ובסוף עובר
export function withHandoff(base) {
  const H = { ...base };
  H.enter = (M, s, st, E) => {
    base.enter(M, s, st, E);
    if (!s.handoff) return;
    const c = rt(E);
    const ho = s.handoff;
    st.ho = { phase: 'talk', t: 0 };
    if (ho.from === 'yosef') {
      st.ho.prop = c.hand || spawnProp(c, ho.prop.kind, ho.prop);
      c.hand = st.ho.prop;
      setPose(E, 'give', { prop: st.ho.prop.group });
    } else {
      st.ho.prop = spawnProp(c, ho.prop.kind, ho.prop);
      c.held.set(st.ho.prop, ho.from);
    }
    // מי שמקבל לא דמות של הסיפור (הרופא במרפאה): דמות כללית מול יוסף
    if (ho.spawn) {
      const N = npcOf(E), p = E.pos();
      if (N) N.spawn(ho.to, { x: p.x + fwdX(p.heading) * 1.6, z: p.z + fwdZ(p.heading) * 1.6, heading: wrap(p.heading + Math.PI), look: LOOKS[ho.spawn] || LOOKS.man });
      st.ho.spawned = ho.to;
    }
    // ידית / פעולה בתחילת השיחה (m30: מושכים את הידית)
  };
  H.interact = (M, s, st, E) => {
    const r = base.interact ? base.interact(M, s, st, E) : false;
    if (r && s.pose) { setPose(E, s.pose); st.poseT = s.poseTime || 2.6; act(M, s, E, s.pose, null); }
    return r;
  };
  H.tick = (M, s, st, E, dt) => {
    if (st.poseT > 0) { st.poseT -= dt; if (st.poseT <= 0) setPose(E, null); }
    if (!s.handoff || !st.ho) return base.tick(M, s, st, E, dt);
    const r = base.tick(M, s, st, E, dt);
    const ho = s.handoff, c = rt(E);
    if (st.ho.phase === 'talk' && r === 'done') { st.ho.phase = 'pass'; st.ho.t = 0; }
    if (st.ho.phase === 'pass') {
      st.ho.t += dt;
      if (st.ho.t > 0.4 && !st.ho.moved) {
        st.ho.moved = true;
        const pr = st.ho.prop;
        if (ho.to === ho.from) { st.ho.moved = true; st.ho.t = 9; act(M, s, E, 'show', pr); return 'done'; }
        c.held.delete(pr);
        act(M, s, E, ho.to === 'yosef' ? 'receive' : 'give', pr);
        if (ho.to === 'yosef') {
          c.hand = pr;
          setPose(E, carryPose(ho.prop, pr), { prop: pr.group });
          E.notify(`${ho.label || ho.prop.label || 'קיבלת'}`, { kind: 'ok' });
        } else {
          setPose(E, null, { prop: null });
          if (c.hand === pr) c.hand = null;
          c.root.add(pr.group);
          c.held.set(pr, ho.to);
          const N = npcOf(E);
          if (N) { N.talk(ho.to, true); setTimeout(() => { try { N.talk(ho.to, false); } catch { /* */ } }, 1200); }
        }
      }
      if (st.ho.t > 1.1) {
        // לא שומרים ביד (מפתחות לכיס) — נעלם
        if (ho.to === 'yosef' && !ho.keep) { setPose(E, null, { prop: null }); c.hand = null; dropProp(c, st.ho.prop); }
        return 'done';
      }
      return null;
    }
    return r === 'done' ? null : r;
  };
  H.exit = (M, s, st, E) => {
    if (base.exit) base.exit(M, s, st, E);
    if (st.poseT > 0) setPose(E, null);
    if (st.ho && st.ho.spawned) { const N = npcOf(E); if (N) setTimeout(() => { try { N.despawn(st.ho.spawned); } catch { /* */ } }, 4000); }
  };
  return H;
}

// ---------- הליכה עם דמות (drive_to + companion: 'yaakov') — הדמות הולכת לצד יוסף ----------
export function withCompanion(base) {
  const H = { ...base };
  H.enter = (M, s, st, E) => {
    base.enter(M, s, st, E);
    if (!s.companion) return;
    const N = npcOf(E);
    if (!N) return;
    const p = E.pos();
    if (!N.get(s.companion)) N.spawn(s.companion, { x: p.x + Math.cos(p.heading) * 1.3, z: p.z + Math.sin(p.heading) * 1.3, heading: p.heading });
    let last = { x: p.x, z: p.z };
    N.follow(s.companion, () => {
      const q = E.pos();
      const moving = Math.hypot(q.x - last.x, q.z - last.z) > 0.005;
      last = { x: q.x, z: q.z };
      const h = q.heading || 0;
      return { x: q.x + Math.cos(h) * 1.2 - fwdX(h) * 0.3, z: q.z + Math.sin(h) * 1.2 - fwdZ(h) * 0.3, heading: h, state: moving ? 'walk' : 'stand', speed: 1.3 };
    });
    st.comp = s.companion;
  };
  H.exit = (M, s, st, E) => {
    if (base.exit) base.exit(M, s, st, E);
    if (st.comp) { const N = npcOf(E); if (N) N.follow(st.comp, null); }
  };
  return H;
}

// ---------- איסוף אמיתי (collect + prop: חלקים בעיר שמעמיסים לרכב · winch: הכבל יורד והתיבה עולה) ----------
export function withRealCollect(base) {
  const H = { ...base };
  H.wantsInteract = (M, s) => !!s.prop;
  H.enter = (M, s, st, E) => {
    base.enter(M, s, st, E);
    const c = rt(E);
    if (s.winch) {
      // הכבל: מהירכתיים של הסירה אל המים
      st.rope = cyl(0.02, 1, mat('#2b2b2b', { r: 0.8 }));
      c.root.add(st.rope);
      st.rope.visible = false;
    }
    if (!s.prop) return;
    st.req = { vehicle: true };
    st.items.forEach((it, i) => {
      const P = { ...s.prop, ...(s.items[i].prop || {}) };
      const sp = propSpot(E, s.items[i].poi || s.items[i], 0, 1) || it;
      it.prop = spawnProp(c, P.kind || 'parcel', propOpts(P), sp);
      it.prop.state = 'shop';
      it.P = P;
    });
    st.phase = 'go';
  };
  H.tick = (M, s, st, E, dt) => {
    const c = rt(E);
    const p = E.pos();
    if (s.winch) {
      const r = base.tick(M, s, st, E, dt);
      const v = p.vid && E.vehicle(p.vid);
      if (st.winching && v) {
        // הכבל יורד: מהירכתיים אל הקרקעית, ככל שמחזיקים
        const k = clamp(st.winching.hold / 4, 0, 1);
        const bx = v.x - fwdX(v.heading) * 2.4, bz = v.z - fwdZ(v.heading) * 2.4, by = (Number.isFinite(v.y) ? v.y : 0) + 1.2;
        beam(st.rope, { x: bx, y: by, z: bz }, { x: bx, y: by - 1.5 - 4 * Math.sin(k * Math.PI), z: bz }, 0.02);
        if (!st.chest && k > 0.5) {
          st.chest = spawnProp(c, 'chest', {}, null);
          const obj = E.api('vehicles').object3d ? E.api('vehicles').object3d(p.vid) : null;
          if (obj) { obj.add(st.chest.group); st.chest.group.position.set(0, 0.6, (E.api('vehicles').spec(v.type) || { len: 6 }).len * 0.3); }
          st.chest.state = 'car'; st.chest.vid = p.vid;
          c.cargo.push(st.chest);
        }
      } else if (st.rope) st.rope.visible = false;
      if (r === 'done' && st.chest) act(M, s, E, 'winch', st.chest);
      return r;
    }
    if (!s.prop) return base.tick(M, s, st, E, dt);
    if (p.vid && !isBoat(E, p.vid)) c.vid = p.vid;
    const carry = st.items.find((it) => it.prop.state === 'carry');
    if (carry) {
      if (p.vid) { R2.load(M, s, st, E, carry, p.vid); return null; }
      const vid = cargoVid(E, st);
      const tp = vid && trunkPointOf(E, vid);
      if (tp) setMark(c, tp.x, tp.z, 1.3);
      st.phase = 'load'; st.req = null;
      return null;
    }
    const left = st.items.filter((it) => it.prop.state === 'shop');
    if (!left.length) { setMark(c, null); return 'done'; }
    // הקרוב ביותר
    const next = left.slice().sort((a, b) => D(p, a.prop.group.position) - D(p, b.prop.group.position))[0];
    st.next = next;
    const pos = next.prop.group.position;
    setMark(c, pos.x, pos.z, (next.prop.height || 0.4) + 0.2, false);
    const near = D(p, pos) <= 26;
    if (!near) { st.phase = 'go'; st.req = { vehicle: true }; }
    else if (p.vid && p.kmh > 6) { st.phase = 'go'; st.req = { vehicle: true }; }
    else { if (p.vid) st.vid = p.vid; st.phase = 'pick'; st.req = { foot: true }; }
    if (s.time && (st._act || 0) > s.time) return { fail: 'time' };
    return null;
  };
  const R2 = {
    load(M, s, st, E, it, vid) {
      const c = rt(E);
      const V = E.api('vehicles');
      const obj = V.object3d ? V.object3d(vid) : null;
      const k = c.cargo.filter((q) => q.vid === vid).length;
      const sl = carSlotFor(E, vid, k, 4, { size: it.prop.size });
      setPose(E, null, { prop: null });
      it.prop.group.removeFromParent();
      if (obj) { obj.add(it.prop.group); it.prop.group.position.set(sl.x, sl.y, sl.z); } else { c.root.add(it.prop.group); it.prop.group.visible = false; }
      it.prop.state = 'car'; it.prop.vid = vid;
      c.hand = null;
      c.cargo.push(it.prop);
      it.got = true;
      act(M, s, E, 'load', it.prop);
      if (it.say) E.say(M, it.say);
      const n = st.items.length, got = st.items.filter((x) => x.got).length;
      E.notify(`הועמס: ${it.label}${n > 1 ? ` (${got}/${n})` : ''}`, { kind: 'ok' });
      M.dirty = true;
    },
  };
  H.interact = (M, s, st, E) => {
    if (!s.prop) return base.interact ? base.interact(M, s, st, E) : false;
    const c = rt(E);
    const p = E.pos();
    if (st.phase === 'pick' && st.next && D(p, st.next.prop.group.position) <= PICK_R + 0.4) {
      const it = st.next;
      it.prop.state = 'carry';
      c.hand = it.prop;
      setPose(E, carryPose(it.P, it.prop), { prop: it.prop.group });
      act(M, s, E, 'pick', it.prop);
      M.dirty = true;
      return true;
    }
    if (st.phase === 'load') {
      const it = st.items.find((x) => x.prop.state === 'carry');
      const vid = cargoVid(E, st);
      const tp = vid && trunkPointOf(E, vid);
      if (!it || !tp || D(p, tp) > TRUNK_R + 0.4) return false;
      st.vid = vid;
      R2.load(M, s, st, E, it, vid);
      return true;
    }
    return false;
  };
  H.target = (M, s, st, E) => {
    if (!s.prop) return base.target(M, s, st, E);
    const p = E.pos();
    if (st.phase === 'load') { const vid = cargoVid(E, st); const tp = vid && trunkPointOf(E, vid); return !tp || D(p, tp) <= TRUNK_R ? null : { x: tp.x, z: tp.z, radius: 1.4, label: 'תא המטען' }; }
    if (!st.next) return null;
    const at = st.next.prop.group.position;
    if (st.phase === 'pick') return D(p, at) <= PICK_R ? null : { x: at.x, z: at.z, radius: 1.2, label: st.next.label };
    return { x: at.x, z: at.z, radius: 15, label: st.next.label };
  };
  H.objective = (M, s, st, E) => {
    if (!s.prop) return base.objective(M, s, st, E);
    const n = st.items.length, got = st.items.filter((x) => x.got).length;
    const cnt = n > 1 ? ` · ${got}/${n}` : '';
    if (st.phase === 'load') return (H.target(M, s, st, E) ? 'סחוב אל הרכב' : `${KEY()} — העמס לרכב`) + cnt;
    if (st.phase === 'pick' && st.next) return (H.target(M, s, st, E) ? `לך אל ${st.next.label}` : `${KEY()} — הרם את ${st.next.label}`) + cnt;
    return (st.next ? `סע אל ${st.next.label}` : s.objective) + cnt;
  };
  H.extra = (M, s, st) => (s.prop ? st.items.filter((x) => !x.got).map((x) => ({ x: x.prop.group.position.x, z: x.prop.group.position.z, label: x.label })) : base.extra ? base.extra(M, s, st) : []);
  H.exit = (M, s, st, E) => { if (base.exit) base.exit(M, s, st, E); if (st.rope) st.rope.visible = false; };
  return H;
}

export const REAL_TYPES = ['inspect', 'install'];
