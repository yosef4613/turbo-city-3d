// הפעולות האמיתיות במשימות הסיפור (docs/v2/MISSIONS_REAL.md): מה שמשימה אומרת — באמת קורה ונראה.
//   · סחיבה (deliver + prop): החפץ מצויר ומחכה; יוסף ניגש ברגל, מרים (F), מעמיס לרכב (רואים אותו ברכב), נוסע, פורק, מניח/מוסר/מתקין
//   · בדיקה (inspect): ניגשים ברגל, F — מצלמה קרובה, יוסף מתכופף/מסתכל, ומשהו מתגלה (חותמת, כרטיס, חריטה)
//   · התקנה (install): מחזיקים F — פס התקדמות, אנימציית עבודה, החלק נכנס למקום (דלק, מנוע, גלגל שיניים, ידית)
//   · מסירה (talk + handoff): חפץ עובר מיד ליד (מפתחות, ההוכחות, השטר)
// נוסעים ופצועים שעולים לרכב — מכונה 32 (jobs/riders_story.js, npc.board/alight), לא כאן.
// הקוד המשותף עם עבודת המשלוחים (jobs/delivery.js): ציור הקופסאות, המקום ברכב (carSlotFor), תא המטען (trunkPointOf), הסמן,
// המדרכה (curbSpot), גובה הקרקע. התנוחות של יוסף — player.setAction (player/action_pose.js).
// מצב אחד פעיל (משימה אחת בכל רגע): CUR — החפצים בעולם, מה ביד, מה ברכב. realEnd() — בסוף כל משימה (engine.clearMissionUi).
import * as THREE from 'three';
import { ACTIONS } from '../../../core/input.js';
import { doorGap } from '../../../core/walkdoor.js';
import { carSlotFor, trunkPointOf as rearPointOf, stow, unstow, shutTrunk, markerMesh, curbSpot, wallSpot, groundY } from '../jobs/delivery.js';
import { addFx, removeFx, LOOKS, beam, cyl, mat } from '../jobs/fx.js';
import { makeProp } from './props.js';
import { heb } from '../places.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h);
const headingOf = (dx, dz) => Math.atan2(dx, -dz);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';

// המקש של "פעולה" (אחרי החלפת המקשים של מכונה 30 — F; היום — E). הטקסט על המסך נגזר ממנו
export const KEY = () => { const c = (ACTIONS.action && ACTIONS.action[0]) || 'KeyE'; return c.replace(/^Key/, ''); };
const PICK_R = 2.2, TRUNK_R = 2.8, PLACE_R = 2.0; // TRUNK_R: יש חניות (הטרמינל) שבהן אי אפשר להתקרב לתא המטען יותר מ-2.42 מ'

// ---------- הדרך אל המקום (install, inspect וכל ערכת הפעולות) ----------
// רחוק מ-60 מ' — נוסעים: הדרישה היא רכב, והמטרה והסמן על המקום. ברגל — רק כשמגיעים (26 מ', או עצרו / יצאו בטווח 60).
// מחזיר את הדרישה (requirement) לרגע הזה, ומעדכן st.trip. ‏target נשאר גם ב"צא מהרכב", כדי שהסמן לא ייעלם
const FAR = 60;
function trip(E, st, pt) {
  const p = E.pos(), d = D(p, pt);
  const P = player(E), room = !!(P && P.puppetOn && P.puppetOn());
  if (st.trip === undefined) st.trip = d > FAR;
  if (st.trip) { if (p.vid ? d <= 26 || (d <= FAR && p.kmh <= 5) : d <= FAR) st.trip = false; } else if (p.vid ? d > FAR || (d > 26 && p.kmh > 9) : d > FAR * 1.5) st.trip = true;
  if (st.trip) return room ? null : { vehicle: true };
  return { foot: true, target: { x: pt.x, z: pt.z, radius: 15, label: pt.label || '' } };
}
// לאן נוסעים: הכביש ליד המקום (לא על החפץ עצמו), אם הוא קרוב אליו
function tripTarget(E, st, pt, label) {
  if (!st.tripAt || st.tripAt.px !== pt.x || st.tripAt.pz !== pt.z) {
    const r = roadNear(E, { x: pt.x, z: pt.z, approx: true }), ok = r && D(r, pt) < 26;
    st.tripAt = { x: ok ? r.x : pt.x, z: ok ? r.z : pt.z, px: pt.x, pz: pt.z };
  }
  return { x: st.tripAt.x, z: st.tripAt.z, radius: 15, label: label || '' };
}
// "סע ל…": שם המקום אם יש לו; אחרת הרמז של השלב
function tripText(E, s, spec, label) {
  let n = '';
  if (typeof spec === 'string') { const q = E.place(spec, 'road'); n = (q && q.label) || ''; } else if (spec && spec.label) n = spec.label;
  const h = s.hint || s.objective || '';
  if (/^סע/.test(h)) return h;
  return n && n !== spec ? 'סע ' + heb('ל', n) : h || `סע אל ${label || 'הסמן'}`;
}
// st.req של שלב קיים: {foot} הופך ל"סע לשם" כל עוד רחוק. המנוע קורא אותו גם כשהשער סוגר את ה-tick — לכן getter
function tripReq(st, E, point) {
  let v = st.req;
  Object.defineProperty(st, 'req', { configurable: true, enumerable: true, get() { const pt = v && v.foot ? point() : null; return pt ? trip(E, st, pt) : v; }, set(x) { v = x; } });
}

// ---------- נקודת הגישה לרכב ----------
// תא המטען (מאחורי הרכב, jobs/delivery.js) — אלא אם שם קיר, מים, מדרגה או רכב אחר (חנו עם הגב לקיר בטרמינל):
// אז הדלת האחורית מהצד הפנוי, ואם גם הם חסומים — מקדימה. שחקן אמיתי תמיד יכול להעמיס.
function spotBlocked(E, vid, x, z, gy) {
  if (doorGap(x, z) < 1.6) return true; // על סף של דלת שנכנסים בה בהליכה (m08 מול המוסך, m21 בתחנת הכיבוי): מי שמעמיס נבלע פנימה
  if (E.isWater && E.isWater(x, z)) return true;
  const C = E.api('city');
  const list = (C && C.collidersNear && C.collidersNear(x, z, 2)) || [];
  for (const b of list) if (b.type !== 'rail' && x > b.minX - 0.35 && x < b.maxX + 0.35 && z > b.minZ - 0.35 && z < b.maxZ + 0.35) return true;
  if (Math.abs(groundY(E, x, z) - gy) > 0.6) return true;
  const V = E.api('vehicles');
  const o = V.nearest && V.nearest(x, z, 4, (v) => v.id !== vid);
  const ov = o && V.get(o);
  if (ov) {
    const sp = (V.spec && V.spec(ov.type)) || { len: 4.5, w: 1.8 };
    const dx = x - ov.x, dz = z - ov.z;
    const along = dx * fwdX(ov.heading) + dz * fwdZ(ov.heading), side = dx * Math.cos(ov.heading) + dz * Math.sin(ov.heading);
    if (Math.abs(along) < sp.len / 2 + 0.3 && Math.abs(side) < sp.w / 2 + 0.3) return true;
  }
  return false;
}
const ACCESS = new Map();
const accessLabel = (tp) => (tp.side === 'door' ? 'הדלת האחורית' : tp.side === 'front' ? 'מקדימה' : tp.side === 'hood' ? 'תא המטען, מקדימה' : 'תא המטען');
function trunkPointOf(E, vid) {
  const tp = rearPointOf(E, vid);
  if (!tp) return null;
  const V = E.api('vehicles');
  const v = V.get(vid);
  // אותו מקום ואותו כיוון — אותה תשובה (הבדיקה רצה בכל פריים)
  const key = vid + ':' + Math.round(v.x * 4) + ':' + Math.round(v.z * 4) + ':' + Math.round(v.heading * 20);
  const hit = ACCESS.get(vid);
  if (hit && hit.key === key) return hit.p;
  const sp = (V.spec && V.spec(v.type)) || { len: 4.5, w: 1.8 };
  const gy = groundY(E, v.x, v.z);
  const h = v.heading, rx = Math.cos(h), rz = Math.sin(h);
  const sideD = sp.w / 2 + 0.85, backD = sp.len * 0.22;
  const cands = [tp, ...(tp.side === 'hood' ? [] : [rearPointOf(E, vid, true)]),
    { x: v.x + rx * sideD - fwdX(h) * backD, z: v.z + rz * sideD - fwdZ(h) * backD, heading: wrap(h - Math.PI / 2), side: 'door' },
    { x: v.x - rx * sideD - fwdX(h) * backD, z: v.z - rz * sideD - fwdZ(h) * backD, heading: wrap(h + Math.PI / 2), side: 'door' },
    { x: v.x + fwdX(h) * (sp.len / 2 + 0.75), z: v.z + fwdZ(h) * (sp.len / 2 + 0.75), heading: wrap(h + Math.PI), side: 'front' }];
  const p = cands.find((c) => !spotBlocked(E, vid, c.x, c.z, gy)) || tp;
  ACCESS.set(vid, { key, p });
  if (ACCESS.size > 24) ACCESS.delete(ACCESS.keys().next().value);
  return p;
}

// הגענו לרכב: נקודת הגישה; ואם הדרך אליה חסומה (הרכב חנה עם האף לקיר) — אחרי 8 שניות גם כל צד של הרכב שעומדים צמוד אליו
function atCar(E, st, p, vid, tp, r) {
  if (tp && D(p, tp) <= r) return true;
  if (!((st.reachT || 0) > 8)) return false;
  const V = E.api('vehicles'), v = vid && V.get(vid);
  if (!v) return false;
  const sp = (V.spec && V.spec(v.type)) || { len: 4.5, w: 1.8 }, dx = p.x - v.x, dz = p.z - v.z;
  const al = Math.abs(dx * fwdX(v.heading) + dz * fwdZ(v.heading)) - sp.len / 2, sd = Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading)) - sp.w / 2;
  return Math.hypot(Math.max(0, al), Math.max(0, sd)) < 1.1;
}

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
  CUR = { E, root, marker, props: new Set(), hand: null, cargo: [], placed: [], vid: null, held: new Map(), mark: null, t: 0, bar: null, fx: null, log: [], ticks: new Set(), ends: new Set() };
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
    // השלט שתלו והדליקו (m03) — נשאר בקניון לתמיד, ומצויר רק מקרוב
    if (p.litK > 0 && p.kind === 'sign') { p.group.visible = !pp || Math.hypot(p.group.position.x - pp.x, p.group.position.z - pp.z) < 160; return true; }
    p.leftAt += step;
    const far = pp && Math.hypot(p.group.position.x - pp.x, p.group.position.z - pp.z) > (p.leaveR || 300);
    if (far || p.leftAt > 600) { p.dispose(); return false; }
    return true;
  });
  if (!LEFT.list.length) leftClose();
}
function leftClose() { if (!LEFT.root) return; removeFx(LEFT.fx); const R = LEFT.E.api('render'); if (R && R.remove) R.remove(LEFT.root); LEFT.root.removeFromParent(); LEFT.root = null; LEFT.fx = null; }
// שמירה וטעינה של מה שהונח (engine.js): אחרי רענון השלט ושקי החול עדיין שם, ומה שהונח אחרי השמירה — לא
const LEFT_MAX = 24;
export function leftSave() {
  return LEFT.list.slice(-LEFT_MAX).filter((p) => p.made && !(p.leaveR < 100) /* כבלים ושקעים — רק לרגע */).map((p) => { const g = p.group; return { k: p.made.kind, o: p.made.opts, p: [g.position.x, g.position.y, g.position.z].map((v) => Math.round(v * 100) / 100), r: [g.rotation.x, g.rotation.y, g.rotation.z].map((v) => Math.round(v * 1000) / 1000), at: Math.round(p.leftAt || 0), lit: p.litK > 0 ? 1 : 0, open: p.openK || 0, far: p.leaveR }; });
}
export function leftLoad(E, list) {
  for (const p of LEFT.list) p.dispose();
  LEFT.list = []; leftClose();
  for (const q of Array.isArray(list) ? list.slice(0, LEFT_MAX) : []) {
    if (!q || typeof q.k !== 'string' || !Array.isArray(q.p) || !q.p.every(Number.isFinite)) continue;
    try {
      const p = makeProp(q.k, q.o || {});
      p.group.position.set(...q.p); p.group.rotation.set(...(Array.isArray(q.r) ? q.r : [0, 0, 0]));
      if (q.open && p.open) p.open(q.open);
      if (q.lit && p.light) p.light(1);
      if (q.far) p.leaveR = q.far;
      keepLeft(E, null, [p]); p.leftAt = q.at || 0;
    } catch (err) { console.warn('[missions] חפץ שהונח לא נבנה שוב:', q.k, err && err.message); }
  }
}
export function realEnd() {
  const c = CUR;
  if (!c) return;
  CUR = null;
  removeFx(c.fx);
  for (const f of c.ends) { try { f(c); } catch { /* */ } } // ערכת הפעולות (kit.js): אורחים, חפצים זמניים
  try { const P = c.E.api('player'); if (P.setAction) P.setAction(null, { prop: null }); } catch { /* */ }
  const keep = c.placed.filter((p) => p.group.parent && p.group.parent.name === 'real-actions' && !c.held.has(p));
  for (const p of keep) c.props.delete(p);
  keepLeft(c.E, c, keep);
  for (const p of c.props) { ungrip(c, p); p.dispose(); }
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
function dropProp(c, p) { ungrip(c, p); c.props.delete(p); p.dispose(); }
// ---- חפץ ביד של דמות (npc.hold). gripMe — חפץ של מסירה (handoff / act.give): נכנס ליד כשהוא נראה והדמות כאן ----
// ארגז (העוגה, הבלמים) — בשתי ידיים מול הבטן ('take'), לא תלוי על יד אחת
const bulky = (p) => !!p.size && p.size[0] > 0.3 && p.size[1] > 0.1 && p.size[2] > 0.2 && p.kind !== 'briefcase';
function grip(c, p, who) {
  const N = npcOf(c.E);
  if (p.inHand || p.arms || !N || !N.get(who)) return;
  if (bulky(p)) { p.arms = who; try { if (N.gesture) N.gesture(who, 'take', 90); } catch { /* */ } return; }
  if (typeof N.hold !== 'function') return;
  // נקודת האחיזה: ‎-Y אל קצות האצבעות, ‎-X אל כף היד. קופסה ומעטפה שוכבות על כף היד, תיק תלוי מהידית, מפתחות וכלי — תלויים
  const g = p.group, z = p.size || [0, 0, 0], lies = p.kind === 'parcel' || p.kind === 'paper';
  g.position.set(lies ? -0.012 : 0, p.kind === 'briefcase' ? -(p.height || z[1]) : lies ? -Math.min(0.13, z[0] * 0.38) : 0, 0);
  g.rotation.set(0, 0, lies ? Math.PI / 2 : 0);
  try { if (N.hold(who, g) !== false) p.inHand = who; } catch { /* */ }
}
function ungrip(c, p) {
  if (p.arms) { try { npcOf(c.E).gesture(p.arms, null); } catch { /* */ } p.arms = null; return; }
  if (!p.inHand) return;
  const N = npcOf(c.E), mine = !p.group.parent || p.group.parent.name === 'npc-grip';
  try { N.hold(p.inHand, null); } catch { /* */ }
  p.inHand = null;
  if (mine && c.root) { c.root.add(p.group); p.group.scale.setScalar(1); p.group.rotation.set(0, 0, 0); }
}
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
// פעולה שבמה (stage.js) עשתה בעצמה — נרשמת כמו כל פעולה אמיתית (m23: הרופא מקבל את הצידנית)
export function logAction(M, s, E, action, kind) { act(M, s, E, action, kind ? { kind } : null); }
// מצב לבדיקות (missions.realState())
export function realState(E) {
  const c = CUR;
  let pose = null;
  try { const P = E && E.api('player'); pose = P && P.action ? P.action() : null; } catch { /* */ }
  if (!c) return { active: false, pose, hist: HIST.slice() };
  const where = (p) => { if (p.inHand) return 'npc'; const o = p.group.parent; if (!o) return 'none'; if (o.name === 'yosef-root') return 'hand'; if (o.name === 'real-actions') return c.held.has(p) ? 'npc' : 'world'; return p.state === 'car' ? 'car' : 'other'; };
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
  if (c.held.size) c.holdT = (c.holdT || 0) - dt;
  const lift = c.held.size && c.holdT <= 0;
  if (lift) c.holdT = 1.1;
  for (const [p, who] of c.held) {
    const g = N && N.get(who);
    if (!g) continue;
    if (!p.group.visible) continue; // עוד בכיס (המסירה בהמשך השיחה)
    if ((p.inHand && p.inHand !== who) || (p.arms && p.arms !== who)) ungrip(c, p);
    if (p.inHand && !p.group.parent) { p.inHand = null; c.root.add(p.group); } // הדמות נעלמה עם החפץ
    if (!p.inHand && !p.arms && p.gripMe) grip(c, p, who);
    if (p.inHand) continue; // מחובר ליד עצמה (npc.hold)
    if (p.arms) { if (!g.gesture && N.gesture) N.gesture(who, 'take', 90); } // אחרי מחווה אחרת — הידיים חוזרות לארגז
    else if (lift && N.gesture && !g.rider && !p.reach) N.gesture(who, 'hold', 1.6); // היד מושטת ומחזיקה — החפץ לא מרחף ליד גוף עם ידיים שמוטות
    const h = g.heading || 0;
    const rc = p.reach || 0, fw = (p.arms ? 0.36 : 0.34) + 0.22 * rc, side = p.arms ? 0 : 0.12 * rc; // מושיט (scenes.js): החפץ יוצא קדימה עם היד
    p.group.position.set(g.x + fwdX(h) * fw + Math.cos(h) * side, (g.y || 0) + drawLift(c.E, g) + (p.arms ? 1.09 : 1.0 + 0.1 * rc), g.z + fwdZ(h) * fw + Math.sin(h) * side);
    p.group.rotation.set(0, -h, 0);
  }
  for (const p of c.props) if (p.pulse) p.glow(0.5 + 0.5 * Math.sin(c.t * 5));
  for (const f of c.ticks) f(dt);
}
// המדרכה והרחבה מצוירות מעל קרקע המשחק — גם הדמות, ולכן גם מה שהיא מחזיקה
function drawLift(E, g) {
  const C = E.api('city'), W = E.api('world');
  if (!C || !C.standLift || !W.raycastGround || Math.abs((g.y || 0) - W.raycastGround(g.x, g.z)) > 0.05) return 0;
  return C.standLift(g.x, g.z) || 0;
}
function npcOf(E) { try { const N = E.api('npc'); return N && typeof N.get === 'function' ? N : null; } catch { return null; } }
function player(E) { return E.api('player'); }
function setPose(E, kind, opts) { const P = player(E); if (P && P.setAction) P.setAction(kind, opts || {}); }

// בתוך מבנה (הבית, המוסך) ההולך של המבנה שולט: לא נוגעים בשליטה ובמקום של הגוף שנשאר ליד הדלת
const inRoom = (E) => { const P = player(E); return !!(P && P.puppetOn && P.puppetOn()); };
function lock(E, on) { const P = player(E); if (P && P.setControlEnabled && !inRoom(E)) P.setControlEnabled(!on); }
// יוסף פונה אל נקודה (ואם נתון stand — הולך אליה). פונה בסיבוב רך; בלי guide (מערכת גיבוי) — במכה אחת
function faceTo(E, f, stand) {
  const P = player(E);
  if (!P || inRoom(E)) return;
  const pp = E.pos(), at = stand || pp;
  const h = headingOf(f.x - at.x, f.z - at.z);
  if (P.guide && P.guide({ x: at.x, z: at.z, heading: h })) return;
  try { P.teleport(at.x, at.z, h); } catch { /* */ }
}
// רכבים קרובים — גם הם מסתירים (שחקן אמיתי חונה ממש ליד הדבר)
const CARS = [];
function carsNear(E, x, z, r) {
  const V = E.api('vehicles');
  CARS.length = 0;
  if (V.nearest) V.nearest(x, z, r, (v) => { if (Math.hypot(v.x - x, v.z - z) < r) CARS.push({ x: v.x, y: v.y, z: v.z, heading: v.heading, type: v.type }); return false; });
  return CARS;
}
function carHides(E, cars, l, q) {
  const V = E.api('vehicles');
  for (const v of cars) {
    const sp = (V.spec && V.spec(v.type)) || { len: 4.5, w: 1.8, h: 1.5 }, top = (Number.isFinite(v.y) ? v.y : groundY(E, v.x, v.z)) + (sp.h || 1.5) + 0.15;
    for (let t = 0.3; t <= 1.001; t += 0.14) {
      const y = l.y + (q.y - l.y) * t;
      if (y > top) continue;
      const dx = l.x + (q.x - l.x) * t - v.x, dz = l.z + (q.z - l.z) * t - v.z;
      if (Math.abs(dx * fwdX(v.heading) + dz * fwdZ(v.heading)) < sp.len / 2 + 0.3 && Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading)) < sp.w / 2 + 0.3) return true;
    }
  }
  return false;
}
// לא בתוך קיר: המדרכה צרה או שהבניין בולט — מתקרבים לכביש עד שיש need מ' מאחור
function offWall(E, s, need = 0.75) {
  const C = E.api('city');
  if (!C || !C.raycast) return s;
  const fx = fwdX(s.h), fz = fwdZ(s.h), b = 3, y = groundY(E, s.x + fx, s.z + fz) + 1.1;
  let hit = null;
  try { hit = C.raycast({ x: s.x + fx * b, y, z: s.z + fz * b }, { x: -fx, y: 0, z: -fz }, b + need); } catch { /* */ }
  if (!hit) return s;
  const k = b - hit.distance + need;
  return { ...s, x: s.x + fx * k, z: s.z + fz * k };
}
// הראש של יוסף (o) ממש מול העדשה, או בינה ובין החפץ
function headHides(o, l, q) {
  if (Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z) < 1) return true;
  const dx = q.x - l.x, dy = q.y - l.y, dz = q.z - l.z, L2 = dx * dx + dy * dy + dz * dz || 1;
  const t = clamp(((o.x - l.x) * dx + (o.y - l.y) * dy + (o.z - l.z) * dz) / L2, 0, 1);
  return Math.hypot(l.x + dx * t - o.x, l.y + dy * t - o.y, l.z + dz * t - o.z) < 0.38;
}
// הזווית הראשונה שלא מוסתרת בקיר, ברכב או בראש של יוסף (קרן מהחפץ אל המצלמה)
function clearCam(E, l, cands, head) {
  const C = E.api('city');
  if (!C || !C.raycast || inRoom(E)) return cands[0];
  const cars = carsNear(E, l.x, l.z, 11);
  // האחרון: מלמעלה, מעל גג של רכב
  const e = cands[0], high = { x: l.x + (e.x - l.x) * 0.8, y: Math.max(l.y + 2.2, e.y + 1.4), z: l.z + (e.z - l.z) * 0.8 };
  for (const q of cands.concat(high)) {
    if (carHides(E, cars, l, q) || (head && headHides(head, l, q))) continue;
    const dx = q.x - l.x, dy = q.y - l.y, dz = q.z - l.z, L = Math.hypot(dx, dy, dz) || 1;
    let hit = null;
    try { hit = C.raycast({ x: l.x, y: l.y, z: l.z }, { x: dx / L, y: dy / L, z: dz / L }, L + 0.3); } catch { /* */ }
    if (!hit && q.y > groundY(E, q.x, q.z) + 0.25) return q;
  }
  return cands[cands.length - 1];
}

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
// מהידיים אל העולם, באותו מקום — ומשם החפץ מחליק לתא המטען (stow)
export function letGo(E, c, p) {
  const g = p.group, at = g.parent && g.visible !== false ? g.getWorldPosition(new THREE.Vector3()) : null;
  setPose(E, null, { prop: null }); g.removeFromParent();
  if (at) { c.root.add(g); c.root.updateWorldMatrix(true, false); g.position.copy(c.root.worldToLocal(at)); }
}
function isBoat(E, vid) {
  try { const V = E.api('vehicles'); const v = V.get(vid); const sp = v && V.spec ? V.spec(v.type) : null; return !!(sp && sp.kind === 'boat'); } catch { return false; }
}
// אופניים, קטנוע, טרקטורון: אין תא מטען (ארגז ענק ישב בתוך הגב של יוסף)
export function noTrunk(E, vid) {
  try { const V = E.api('vehicles'), v = V.get(vid), sp = v && V.spec ? V.spec(v.type) : null; return !!(sp && sp.form); } catch { return false; }
}
function cargoVid(E, st) {
  const c = CUR;
  const V = E.api('vehicles');
  if (st.vid && V.get(st.vid) && V.get(st.vid).driver !== 'ai' && !noTrunk(E, st.vid)) return st.vid;
  const p = E.pos();
  if (p.vid) return p.vid;
  if (c && c.vid && V.get(c.vid) && V.get(c.vid).driver !== 'ai' && !noTrunk(E, c.vid)) return c.vid;
  // הרכב הקרוב (אחרי שיחה ברגל — m18: ההוכחות מיעקב אל הרכב שחונה בשער)
  // קודם הרכב שיוסף בא איתו; אחרת רכב עומד בלי נהג — לא מכונית של התנועה, שנוסעת עם הסמן
  const free = (v) => !isBoat(E, v.id) && !noTrunk(E, v.id) && v.driver !== 'ai' && Math.abs(v.speed || 0) < 1 && !(E.isTrafficAi && E.isTrafficAi(v.id));
  const P = E.api('player'), last = P.lastVehicle && P.lastVehicle(), my = last && V.get(last);
  const near = my && free(my) && D(p, my) < 200 ? last : V.nearest ? V.nearest(p.x, p.z, 45, free) : null;
  if (near) { st.vid = near; return near; }
  // חנו רחוק יותר (r5: m05, 60 מ' מהקניון): הרכב האחרון של השחקן. בלי זה "F — העמס לרכב" בלי חץ ובלי שום תגובה
  const l = E.lastCar ? E.lastCar() : null, lv = l && V.get(l);
  if (lv && !noTrunk(E, l) && D(lv, p) < 400) { st.vid = l; return l; }
  return null;
}

// לאן מדלגים עכשיו, או null. בדרך אל היעד — תמיד; בדרך אל האיסוף — רק כש-hop.go (השם שמוצע שם) כתוב. הבחירה של השחקן: G, אחרי 12 שנ' נסיעה
const hopTo = (M, s, st, E) => {
  if (!s.hop || !E.pos().vid) return null;
  const go = st.phase === 'go' && !!s.hop.go, to = go ? st.pick : st.phase === 'drop' ? st.drop : null;
  return to && (go ? M.stepT : M.t - (st.t0 || 0)) > 12 && D(E.pos(), to) > 900 ? to : null;
};
const hopText = (M, s, st, E, o) => (typeof o === 'string' && hopTo(M, s, st, E) ? `${o} · G — ${(st.phase === 'go' ? s.hop.go : s.hop.label) || 'דלג לשם'}` : o);
export function withRealDeliver(base) {
  const R = {
    wantsInteract: (M, s) => !!s.prop,
    enter(M, s, st, E) {
      base.enter(M, s, st, E);
      if (!s.prop) return;
      const c = rt(E);
      const P = s.prop;
      const n = Math.max(1, Math.min(6, P.count || 1));
      st.rp = { list: [], placed: 0, P };
      st.vid = E.pos().vid || c.vid || null;
      if (P.from === 'hand' && c.hand) {
        st.rp.list.push(c.hand);
        c.hand.kit = false; // מכאן הסחיבה הרגילה מטפלת בו (kit.js לא מכניס אותו לרכב)
        c.hand.state = 'carry';
        st.phase = 'load';
      } else {
        // כמה חפצים שונים (items: ארגז, שלט, קומקום) או כמה מאותו סוג (count)
        const items = Array.isArray(P.items) && P.items.length ? P.items : null;
        const m = items ? items.length : n;
        for (let i = 0; i < m; i++) {
          const at = (P.src && m === 1 ? { x: P.src.x, z: P.src.z, h: P.src.h || 0 } : null) || propSpot(E, s.pickup, i, m) || st.pick; // src — המקום המדויק (הכניסה לקניון)
          const Pi = items ? { ...P, ...items[i] } : P;
          const p = spawnProp(c, Pi.kind || 'parcel', propOpts(Pi), at);
          p.state = 'shop';
          p.label = Pi.label;
          p.P = Pi;
          st.rp.list.push(p);
        }
        st.rp.n = m;
        // כבר ברגל ליד החפץ (לקחו משהו באותו מקום) — ישר אליו, בלי לחזור לרכב
        const q0 = E.pos(), f0 = st.rp.list[0];
        st.phase = !q0.vid && f0 && D(q0, f0.group.position) <= 26 ? 'pick' : 'go';
      }
      st.req = st.phase === 'go' ? { vehicle: true } : st.phase === 'pick' ? { foot: true } : null;
    },
    tick(M, s, st, E, dt) {
      if (!s.prop) return base.tick(M, s, st, E, dt);
      const c = rt(E);
      const p = E.pos();
      if (p.vid && !isBoat(E, p.vid)) c.vid = p.vid;
      const ph = st.phase;
      const list = st.rp.list;
      // כמה זמן מנסים להגיע לרכב (atCar): רק ברגל, צמוד לרכב, ובהעמסה — עם החפץ ביד
      { const cv = (ph === 'load' || ph === 'unload') && !p.vid && E.vehicle(st.vid || c.vid); if (!cv) st.reachT = 0; else if (D(p, cv) < 6.2 && (ph === 'unload' || c.hand)) st.reachT = (st.reachT || 0) + dt; }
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
          // הגיעו ברגל ואין רכב בסביבה (m21 אחרי הסירה של m20): המנוע מסמן רכב שמחכה, והחפץ עולה איתו. קודם נשאר על המסך "העמס לרכב" בלי שום רכב
          if (!vid && !st.req) { st.req = { vehicle: true }; E.stepChanged(M); } else if (vid && st.req) { st.req = null; E.stepChanged(M); }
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
          const sp = s.prop.at ? { x: s.prop.at.x, z: s.prop.at.z, h: s.prop.at.h || 0 } : sidewalkNear(E, s.dropoff, 3.6);
          if (N && sp && !(s.people || []).some((q) => q.id === s.prop.handTo)) N.spawn(s.prop.handTo, { x: sp.x, z: sp.z, heading: s.prop.at ? sp.h : wrap(sp.h + Math.PI) });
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
          setMark(c, null); // הכול הונח — החץ לא נשאר תלוי (במה שממשיכה אחרי ה-handler)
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
      letGo(E, c, p);
      if (obj) stow(p.group, obj, sl, k % 2 ? 0.12 : -0.08);
      else { c.root.add(p.group); p.group.visible = false; }
      p.state = 'car'; p.vid = vid; p.where = 'car';
      if (c.hand === p) c.hand = null;
      if (!c.cargo.includes(p)) c.cargo.push(p);
      E.play && E.play('pickup');
    },
    afterLoad(M, s, st, E) {
      const left = st.rp.list.filter((q) => q.state === 'shop').length;
      if (left) { R.go(M, st, E, 'pick'); return null; }
      shutTrunk(E, st.vid);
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
      if (!st.spotBase && P.at) { const a = P.at, n = a.h || 0; st.spotBase = { x: a.x + fwdX(n) * 0.9, z: a.z + fwdZ(n) * 0.9, h: n, wall: P.wall ? { x: a.x + fwdX(n) * 0.06, z: a.z + fwdZ(n) * 0.06, h: n } : null }; } // קיר מדויק (הקניון, m03)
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
        if (!h || !tp || !atCar(E, st, p, vid, tp, TRUNK_R + 0.4)) return false;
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
        if (!inCar || !tp || !atCar(E, st, p, inCar.vid, tp, TRUNK_R + 0.4)) return false;
        const from = inCar.group.getWorldPosition(new THREE.Vector3());
        inCar.state = 'carry';
        c.cargo = c.cargo.filter((q) => q !== inCar);
        c.hand = inCar;
        setPose(E, carryPose(inCar.P || s.prop, inCar), { prop: inCar.group });
        unstow(inCar.group, from);
        if (!list.some((q) => q.state === 'car')) shutTrunk(E, inCar.vid);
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
      if (st.phase === 'load') { const vid = cargoVid(E, st); const tp = vid && trunkPointOf(E, vid); return !tp || atCar(E, st, p, vid, tp, TRUNK_R) ? null : { x: tp.x, z: tp.z, radius: 1.4, label: accessLabel(tp) }; }
      if (st.phase === 'drop') return base.target(M, s, st, E);
      if (st.phase === 'unload') { const q = list.find((x) => x.state === 'car'); const tp = q && trunkPointOf(E, q.vid); return !tp || atCar(E, st, p, q.vid, tp, TRUNK_R) ? null : { x: tp.x, z: tp.z, radius: 1.4, label: accessLabel(tp) }; }
      if (st.phase === 'place' || st.phase === 'install') { const sp = R.dropSpot(M, s, st, E, st.phase === 'place' ? st.rp.placed : 0); return D(p, sp) <= PLACE_R ? null : { x: sp.x, z: sp.z, radius: 1.4, label: s.prop.dropLabel || '' }; }
      return null;
    },
    objective(M, s, st, E) {
      if (!s.prop) return hopText(M, s, st, E, base.objective(M, s, st, E));
      const P = s.prop, k = KEY(), p = E.pos();
      const name = P.label || s.cargo || 'החפץ';
      const list = st.rp.list;
      const n = list.length;
      const cnt = (f) => (n > 1 ? ` (${list.filter(f).length}/${n})` : '');
      switch (st.phase) {
        // קודם לאן ומה לקחת, ורק אחרי ההעמסה — לאן מביאים (r8-clear: "הבא X מ-א' ל-ב'" לא אמר מה עושים עכשיו)
        case 'go': return hopText(M, s, st, E, D(p, st.pick || p) < 70 ? `עצור ליד ${name}` : st.pick && st.pick.label ? `סע אל ${st.pick.label} וקח את ${name}` : s.objective);
        case 'pick': {
          const t = R.target(M, s, st, E);
          const nx = list.filter((q) => q.state === 'shop').sort((a, b) => D(p, a.group.position) - D(p, b.group.position))[0];
          const nm = (nx && nx.label) || name;
          return t ? `לך אל ${nm}` : `${k} — הרם את ${nm}${cnt((q) => q.state !== 'shop')}`;
        }
        case 'load': return R.target(M, s, st, E) ? `סחוב אל הרכב · ${name}` : `${k} — העמס לרכב`;
        case 'drop': { const o = base.objective(M, st.drop && st.drop.label ? { ...s, objective: `הבא את ${name} אל ${st.drop.label}${s.fragile ? ', בלי טלטלות' : ''}` } : s, st, E); return hopText(M, s, st, E, o); }
        case 'unload': return R.target(M, s, st, E) ? 'לך אל תא המטען' : `${k} — הוצא את ${name}`;
        case 'place': { const t = R.target(M, s, st, E); return t ? `סחוב אל ${P.dropLabel || 'היעד'}` : `${k} — ${P.handTo ? 'מסור' : 'הנח'} את ${name}${cnt((q) => q.state === 'placed' || q.state === 'carry')}`; }
        case 'install': return holdObjective(st, R.target(M, s, st, E) ? `לך אל ${P.dropLabel || 'המקום'}` : null, P.install.label || 'התקן');
        default: return s.objective;
      }
    },
    event(M, s, st, E, type, e) { if (base.event) base.event(M, s, st, E, type, e); },
    // hop: דרך ארוכה שכבר מכירים (הביתה, h2 ו-h3). G — אל אותו כביש, s.hop.left מטרים לפני היעד, ונוסעים את הסוף
    travel(M, s, st, E) {
      const to = hopTo(M, s, st, E); if (!to) return false;
      const p = E.pos(), r = E.env().net.route({ x: p.x, z: p.z }, to); if (!r || r.length < 2) return false;
      const pts = r.map((q) => (Array.isArray(q) ? q : [q.x, q.z])); let L = 0, i = pts.length - 1;
      while (i > 1 && L < (s.hop.left || 600)) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); i--; }
      const h = headingOf(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      E.travelTo({ x: pts[i][0] + Math.cos(h) * 2.4, z: pts[i][1] + Math.sin(h) * 2.4, heading: h }); E.stepChanged(M);
      return true;
    },
    timeLeft(M, s, st) { return st.phase === 'drop' && s.time ? Math.max(0, s.time - (M.t - st.t0)) : null; },
    exit(M, s, st, E) {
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
    setPose(E, o.pose || 'work', o.prop ? { prop: o.prop.group } : o.prop === null ? { prop: null } : {});
    const P = player(E);
    lock(E, true);
    // יוסף פונה אל העבודה, והמצלמה מראה מהצד את הידיים ואת מה שמתקינים
    if (o.focus && P) {
      const pp = o.stand || E.pos(), f = o.focus;
      const h = headingOf(f.x - pp.x, f.z - pp.z);
      faceTo(E, f, o.stand);
      const gy = Number.isFinite(o.floor) ? o.floor : groundY(E, pp.x, pp.z);
      const mx = (pp.x + f.x) / 2, mz = (pp.z + f.z) / 2, my = Number.isFinite(f.y) ? (gy + 1.1 + f.y) / 2 : gy + 1.2;
      const sx = Math.cos(h), sz = Math.sin(h), d = o.camDist || 3.4;
      const cam = (k, b) => ({ x: mx + sx * d * k - fwdX(h) * b, y: my + 0.9, z: mz + sz * d * k - fwdZ(h) * b });
      // בתוך חדר — מעל הכתף (משם באנו, אז אין שם קיר)
      const q = inRoom(E) ? { x: pp.x - fwdX(h) * 0.95 + sx * 0.6, y: gy + 1.85, z: pp.z - fwdZ(h) * 0.95 + sz * 0.6 } : clearCam(E, { x: mx, y: my, z: mz }, [cam(1, 1.2), cam(-1, 1.2), cam(0.55, 2.4), cam(-0.55, 2.4)]);
      if (P.cameraCut) P.cameraCut({ x: q.x, y: q.y, z: q.z, lx: mx, ly: my, lz: mz, duration: o.seconds + 0.8, then: 'back', fov: 50, blend: 0 }); // חיתוך ישר: במעבר חלק המצלמה עוברת דרך העורף (m03)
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
    lock(E, false);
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
// כיוון הפנים של החפץ בעולם (יחידה): ‎+Z המקומי, או ‎+X ל-focus2 שבדופן
function faceDir(st) {
  const a = (st.onTable ? st.table.group : st.prop.group).rotation.y;
  return st.useFocus2 && st.prop.focus2 && st.prop.focus2.side ? { x: Math.cos(a), z: -Math.sin(a) } : { x: Math.sin(a), z: Math.cos(a) };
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
      // שולחן — לא בתוך הקיר של הבניין (m15: המצלמה נדחקה אל הראש של יוסף)
      const sp = (s2 && P.table ? { ...s2, ...offWall(E, s2, 1.1) } : s2) || { x: at.x, z: at.z, h: 0 };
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
    tripReq(st, E, () => (st.phase === 'walk' && st.prop && st.prop.group.parent ? inspect.stand(st, E) : null));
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
    // הצד שהחפץ פונה אליו: ‎+Z המקומי (focus), או ‎+X כשיש focus2.side. תמיד משם — לא מאחור (m12 האבן, m16 המכולה)
    const o = faceDir(st);
    if (st.onTable) return { x: f.x + o.x * 0.95, z: f.z + o.z * 0.95, at: f };
    const dist = (st.prop.focus && st.prop.focus.z ? 0 : 0.2 + (st.prop.size ? Math.min(1.6, st.prop.size[2] / 2) : 0.3)) + 0.95;
    return { x: f.x + o.x * dist, z: f.z + o.z * dist, at: f };
  },
  // אפשר לפעול מכאן? חפץ גדול או גבוה — רק מהצד של הפנים; קטן — מכל צד (ויוסף מסתובב אל הפנים)
  near(s, st, E, sd) {
    const p = E.pos(), r = s.reach || 2.4;
    if (!st.car && st.prop.size && !st.onTable) {
      const o = faceDir(st), big = st.prop.size[0] > 1.2 || (st.prop.height || 0) > 0.6;
      if (st.blk === undefined) st.blk = spotBlocked(E, null, sd.x, sd.z, groundY(E, sd.x, sd.z)); // הצד הקדמי חסום — מותר מכל צד
      if (big && !st.blk && (st._act || 0) < 90) return D(p, sd) <= r && (p.x - sd.at.x) * o.x + (p.z - sd.at.z) * o.z > 0.2;
    }
    return D(p, sd.at) <= r;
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
    if (!inspect.near(s, st, E, sd)) return false;
    st.phase = 'look';
    st.lt = 0;
    act(M, s, E, 'inspect', st.prop);
    // רגע של גילוי: בלי מד מהירות, מפה וכרטיס הוראות על התמונה (כמו בסצנות)
    st.cine = true;
    E.emit('scene:cine', { on: true });
    st.prop.pulse = false;
    st.prop.glow(0);
    setMark(rt(E), null);
    const P = player(E);
    if (P && P.setControlEnabled) P.setControlEnabled(false);
    const f = sd.at;
    // יוסף הולך לצד של הפנים, פונה אל החפץ ומתכופף / מסתכל
    faceTo(E, f, D(p, sd) < 4.5 ? sd : undefined);
    const low = (f.y - groundY(E, f.x, f.z)) < 0.9;
    setPose(E, s.pose || (low ? 'inspect' : 'look'));
    // המצלמה: קרוב ומהצד (רואים את יוסף ואת מה שמתגלה), ונשארת על החפץ כל זמן השורות
    // תמיד בצד שהחפץ פונה אליו, לא משנה מאיפה ניגשו; מוסתר — הצד השני, ואז גבוה יותר
    const fd = st.car ? (() => { const x = sd.x - f.x, z = sd.z - f.z, L = Math.hypot(x, z) || 1; return { x: x / L, z: z / L }; })() : faceDir(st);
    const cam = s.cam || {};
    const dist = cam.dist || 1.9, up = cam.up ?? 0.6;
    const nl = (s.lines || []).length;
    const dur = cam.time || Math.min(16, 3 + nl * 3.4);
    const at = (a, b, u) => ({ x: f.x + fd.x * dist * a - fd.z * dist * b, y: f.y + u, z: f.z + fd.z * dist * a + fd.x * dist * b });
    const q = clearCam(E, { x: f.x + fd.x * 0.1, y: f.y + 0.05, z: f.z + fd.z * 0.1 }, [at(0.85, 0.8, up), at(0.85, -0.8, up), at(1.15, 0.35, up + 0.5), at(1, 0.3, 0.12), at(1, -0.3, 0.12), at(0.6, 0.5, up + 1.1)], { x: sd.x, y: groundY(E, sd.x, sd.z) + (low ? 1.25 : 1.6), z: sd.z });
    P.cameraCut({ x: q.x, y: q.y, z: q.z, lx: f.x, ly: f.y, lz: f.z, duration: dur, then: 'back', fov: cam.fov || 44 });
    st.camDur = dur;
    M.dirty = true;
    return true;
  },
  target(M, s, st, E) {
    if (st.phase !== 'walk') return null;
    const sd = inspect.stand(st, E);
    if (st.trip) return tripTarget(E, st, sd, s.prop && s.prop.label);
    return inspect.near(s, st, E, sd) ? null : { x: sd.x, z: sd.z, radius: st.trip ? 15 : 1.2, label: s.prop && s.prop.label ? s.prop.label : '' };
  },
  objective(M, s, st, E) {
    if (st.trip && st.phase === 'walk') return tripText(E, s, s.at, s.prop && s.prop.label);
    if (st.phase === 'walk') return inspect.target(M, s, st, E) ? s.objective : `${KEY()} — ${s.act || (s.verb || 'בדוק') + (s.prop && s.prop.label ? ' את ' + s.prop.label : '')}`;
    return s.objective;
  },
  exit(M, s, st, E) {
    if (st.prop) st.prop.pulse = false;
    if (st.cine) { st.cine = false; E.emit('scene:cine', { on: false }); }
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
      const sp = s.curb === false ? { ...E.place(s.at, 'foot'), h: s.at && Number.isFinite(s.at.h) ? s.at.h : 0 } : sidewalkNear(E, s.at || p, far) || { x: p.x, z: p.z, h: 0 };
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
    if (!st.vid || !st.go) tripReq(st, E, () => (st.go && !st.arrived ? null : install.spot(st, E)));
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
        const g = { kind: s.kind || 'scene', lines: s.lines, scene: s.scene };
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
    if (sp && st.trip) return tripTarget(E, st, sp, s.where);
    return !sp || D(E.pos(), sp) <= PLACE_R + 0.6 ? null : { x: sp.x, z: sp.z, radius: st.trip ? 15 : 1.4, label: s.where || '' };
  },
  objective(M, s, st, E) {
    if (st.go && !st.arrived) return s.objective + ' · סע לשם ועצור';
    if (st.trip) return tripText(E, s, s.at, s.where);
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
      c.held.set(st.ho.prop, ho.from); st.ho.prop.gripMe = true;
      // בכיס עד השורה שבה באמת מושיטים אותו (act.give או תנועת 'give')
      st.ho.line = (s.lines || []).findIndex((l) => l.act && (l.act.give || l.act.gesture === 'give'));
      if (st.ho.line >= 0) st.ho.prop.group.visible = false;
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
    if (st.ho.line >= 0 && (r === 'done' || (E.npcLine && E.npcLine() >= st.ho.line))) { st.ho.line = -1; st.ho.prop.group.visible = true; }
    if (st.ho.phase === 'talk' && r === 'done') { st.ho.phase = 'pass'; st.ho.t = 0; }
    if (st.ho.phase === 'pass') {
      st.ho.t += dt;
      if (st.ho.t > 0.4 && !st.ho.moved) {
        st.ho.moved = true;
        const pr = st.ho.prop;
        // הבמאי כבר העביר אותו מיד ליד באמצע השיחה (act.give)
        if (ho.to === 'yosef' && c.hand === pr) { act(M, s, E, 'receive', pr); E.notify(`${ho.label || ho.prop.label || 'קיבלת'}`, { kind: 'ok' }); st.ho.t = 1.2; }
        else if (ho.to === ho.from) { st.ho.moved = true; st.ho.t = 9; act(M, s, E, 'show', pr); return 'done'; }
        else {
        c.held.delete(pr); ungrip(c, pr);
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
          pr.gripMe = true;
          const N = npcOf(E);
          if (N) { N.talk(ho.to, true); setTimeout(() => { try { N.talk(ho.to, false); } catch { /* */ } }, 1200); }
        }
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

// ---------- הידיים של הסצנות (scenes.js, act.give): אותם חפצים ואותן ידיים כמו במסירה שבסוף שיחה ----------
export function sceneHands(getE) {
  const list = new Set(); // מה שהסצנה יצרה
  const hold = (E, p, who) => { p.gripMe = true; grip(rt(E), p, who); };
  const unhold = (E, c, p) => ungrip(c, p);
  return {
    // חפץ ביד של holder. כבר יש לו כזה (המסירה של השלב) — משתמשים בו, לא יוצרים שני
    show(P, holder) {
      const E = getE(), c = rt(E), kind = P.kind || 'parcel';
      for (const [q, who] of c.held) if (who === holder && q.kind === kind) { q.group.visible = true; hold(E, q, holder); return q; }
      if (holder === 'yosef' && c.hand && c.hand.kind === kind) { setPose(E, 'give', { prop: c.hand.group }); return c.hand; }
      const p = spawnProp(c, kind, P);
      list.add(p);
      if (holder === 'yosef') { c.hand = p; setPose(E, 'give', { prop: p.group }); } else { c.held.set(p, holder); hold(E, p, holder); }
      return p;
    },
    reach(p, k) { p.reach = k; },
    pass(p, to) {
      const E = getE(), c = rt(E);
      unhold(E, c, p);
      if (to === 'yosef') { c.held.delete(p); c.hand = p; setPose(E, carryPose({}, p), { prop: p.group }); } else {
        if (c.hand === p) { c.hand = null; setPose(E, null, { prop: null }); }
        c.root.add(p.group);
        c.held.set(p, to);
        hold(E, p, to);
      }
    },
    // לכיס: נעלם. חפץ של השלב עצמו (handoff) — לא נוגעים, השלב מסיים אותו
    drop(p) {
      const E = getE(), c = rt(E);
      p.reach = 0;
      if (!list.has(p)) return;
      list.delete(p);
      unhold(E, c, p);
      if (c.hand === p) { c.hand = null; setPose(E, null, { prop: null }); }
      c.held.delete(p);
      dropProp(c, p);
    },
  };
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
      letGo(E, c, it.prop);
      if (obj) stow(it.prop.group, obj, sl); else { c.root.add(it.prop.group); it.prop.group.visible = false; }
      it.prop.state = 'car'; it.prop.vid = vid;
      c.hand = null;
      c.cargo.push(it.prop);
      it.got = true;
      if (!st.items.some((x) => x.prop.state === 'shop')) shutTrunk(E, vid);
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
      if (!it || !tp || D(p, tp) > TRUNK_R) return false;
      st.vid = vid;
      R2.load(M, s, st, E, it, vid);
      return true;
    }
    return false;
  };
  H.target = (M, s, st, E) => {
    if (!s.prop) return base.target(M, s, st, E);
    const p = E.pos();
    if (st.phase === 'load') { const vid = cargoVid(E, st); const tp = vid && trunkPointOf(E, vid); return !tp || D(p, tp) <= TRUNK_R ? null : { x: tp.x, z: tp.z, radius: 1.4, label: accessLabel(tp) }; }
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

// ---------- העזרים הפנימיים, לערכת הפעולות (kit.js) ולקובצי הפרקים ----------
// השם REAL והשדות הם חוזה (מכונות 65–67): מוסיפים, לא משנים ולא מוחקים
export const REAL = {
  offWall,
  trip, tripTarget, tripText, tripReq, KEY, makeProp, roadNear, propSpot, cargoVid, trunkPointOf, groundY,
  stow, unstow, shutTrunk, letGo,
  rt, cur: () => CUR, spawnProp, placeAt, dropProp, act, setMark, npcOf, player, setPose, showBar, holdStart, holdTick, holdEnd, holdObjective,
  isBoat, focusOf, // ch3/ch4
  sidewalkNear, spotBlocked, carryPose, propOpts, inRoom, lock, faceTo, clearCam, D, clamp, wrap, fwdX, fwdZ, headingOf,
};
