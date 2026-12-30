// משימה 4 — גרירה ביד: מושכים את הוו מהכננת, מחברים לניידת, מרימים בידית, ומרדכי משדר מתוך הניידת בזמן שהיא נגררת.
//   { type: 'tow_story', car: 'radio_van', who: 'mordechai', pickup, dropoff, maxDamage, onHook, onPickup, onDamage, horn }
// הזרוע, הכבל, ההרמה והפיזיקה של הנגרר — עבודת הגרר (jobs/tow.js). כאן: הפעולות ברגל, מרדכי, והשידור.
//   park (עוצרים לפני הניידת) → hook (לוקחים את הוו) → haul (גוררים את הכבל) → lever (החזקת F: מרימים) → tow → drop → lowering
import * as THREE from 'three';
import { tow } from '../jobs/tow.js';
import { sceneGroup, box, cyl, sphere, mat, beam, groundY, textSign } from '../jobs/fx.js';
import { registerProps, makeProp } from './props.js';
import { npcOf, player, carPoint, specOf, D, clamp, smooth, headingOf, wrap } from './ch1_kit.js';
import { addPerson } from './ch1_people.js';
import { addFx, removeFx } from '../jobs/fx.js';

registerProps({
  hook: () => {
    const g = new THREE.Group(), st = mat('#c9ccd0', { m: 0.85, r: 0.3 }), y = mat('#f2b01e', { r: 0.5 });
    const b = box(0.05, 0.09, 0.05, y); b.position.y = 0.15; g.add(b);
    const geo = new THREE.TorusGeometry(0.055, 0.015, 6, 14, Math.PI * 1.45), t = new THREE.Mesh(geo, st); t.rotation.z = -2.4; t.position.y = 0.06; g.add(t);
    return { group: g, size: [0.12, 0.2, 0.06], height: 0.2, dispose() { geo.dispose(); } };
  },
});

// הניידת של "קול טורבו": אנטנה, צלחת, שלטים בצדדים ונורת "בשידור"
function dressVan(E, vid) {
  const V = E.api('vehicles'), obj = V.object3d && V.object3d(vid);
  if (!obj) return null;
  const sp = specOf(E, vid), H = (sp.d && sp.d.H) || sp.h || 1.95, W = sp.w || 1.85;
  const g = new THREE.Group(); g.name = 'story-radio-van';
  const st = mat('#9aa1a6', { m: 0.7, r: 0.35 }), dk = mat('#202327', { r: 0.7 }), on = mat('#ff3b30', { e: 0xff2a1a, ei: 1.6, r: 0.4 }), off = mat('#5a1f1b', { r: 0.6 });
  const rack = box(W * 0.8, 0.05, 1.5, dk); rack.position.set(0, H + 0.04, 0.5); g.add(rack);
  const mast = cyl(0.025, 1.5, st); mast.position.set(W * 0.24, H + 0.78, 1.0); g.add(mast);
  for (const [y, l] of [[0.7, 0.6], [1.0, 0.45], [1.3, 0.3]]) { const r = cyl(0.012, l, st); r.rotation.z = Math.PI / 2; r.position.set(W * 0.24, H + y, 1.0); g.add(r); }
  const dish = sphere(0.24, mat('#eceae2', { r: 0.5 })); dish.scale.z *= 0.32; dish.position.set(-W * 0.2, H + 0.32, 0.4); dish.rotation.x = -0.6; g.add(dish);
  const lampB = box(0.62, 0.2, 0.12, dk); lampB.position.set(0, H + 0.14, -0.35); g.add(lampB);
  const lamp = box(0.54, 0.13, 0.125, off); lamp.position.set(0, H + 0.14, -0.352); g.add(lamp);
  const signs = [1, -1].map((s) => { const p = textSign(['קול טורבו', '101.7'], { w: 1.5, h: 0.62, bg: '#e8772e', fg: '#ffffff' }); p.position.set(s * (W / 2 + 0.03), 1.12, 0.75); p.rotation.y = s * Math.PI / 2; g.add(p); return p; });
  obj.add(g);
  return { onAir(v) { lamp.material = v ? on : off; }, dispose() { g.removeFromParent(); for (const p of signs) for (const o of p.userData.own || []) o.dispose(); } };
}

const proxy = (E, car, at) => { const P = Object.create(E); P.spawnNpc = (M, role, pose, o) => { if (at && E.api('traffic').clearArea) E.api('traffic').clearArea(at.x, at.z, 14); return E.spawnNpc(M, car || 'radio_van', at || pose, o); }; return P; }; // vanAt — על שולי הטבעת עצמה (המנוע מסנן כבישים מהירים)
const near = (E, p, r = 1.9) => !!p && D(E.pos(), p) < r;

function rearOf(E, vid, out = 0.8) { return carPoint(E, vid, 0, -(specOf(E, vid).len || 6.8) / 2 - out); }
function noseOf(E, vid, out = 0.8) { return carPoint(E, vid, 0, (specOf(E, vid).len || 4.6) / 2 + out); }
function leverOf(E, vid) { const sp = specOf(E, vid); return carPoint(E, vid, (sp.w || 2.2) / 2 + 0.7, -(sp.len || 6.8) / 2 + 0.9); }
const HOLD_S = 4, LEVER_SIDE = 1;
const MUTE = { tick: () => null, left: () => 0 };
const FLOOR = 50; // הניידת נשרטת ומרדכי מתלונן, אבל המשימה הראשונה עם גרר לא נכשלת אחרי ארבע דקות נסיעה

const tow_story = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const s2 = (st.s2 = { ...s, story: true, time: 3600, maxDamage: 999 }); // הנזק מוגבל כאן (FLOOR), לא כישלון
    st.E2 = proxy(E, s.car, s.vanAt);
    tow.enter(M, s2, st, st.E2);
    st.ph = 'park';
    st._sayAt = MUTE; st._rem = () => null; // השידור (sayAt) נמדד רק מתחילת הגרירה עצמה
    st.req = { role: 'tow_truck' };
    st.van = st.car ? dressVan(E, st.car) : null;
    st.g = sceneGroup(E, 'story-tow-cable');
    st.line = cyl(0.015, 1, mat('#22262b', { m: 0.6, r: 0.5 })); st.line.visible = false; st.g.add(st.line);
    st.hookP = makeProp('hook', {});
    st.who = s.who || null;
    if (st.who) { const p = carPoint(E, st.car, 1.75, 1.7); if (p) addPerson(E, { id: st.who, look: st.who, char: st.who, wave: true }, { x: p.x, z: p.z, heading: p.h + Math.PI / 2 }); }
    st.cfx = addFx({ frame: () => tow_story.cable(st, E) });
  },
  // הכבל: מהכננת ליד של יוסף, ואחרי החיבור — לחזית הניידת
  cable(st, E) {
    const tv = st.tvid && E.vehicle(st.tvid);
    if (!tv || !(st.ph === 'haul' || st.ph === 'clip' || st.ph === 'lever')) { st.line.visible = false; return; }
    const a = carPoint(E, st.tvid, 0, -(specOf(E, st.tvid).len || 6.8) / 2 + 0.3);
    const A = { x: a.x, y: groundY(E, a.x, a.z) + 1.5, z: a.z };
    let B;
    if (st.ph === 'lever') { const n = noseOf(E, st.car, -0.05); B = { x: n.x, y: groundY(E, n.x, n.z) + 0.45, z: n.z }; }
    else { const v = st.hookP.group.getWorldPosition(new THREE.Vector3()); B = { x: v.x, y: v.y + 0.16, z: v.z }; }
    beam(st.line, A, B, 0.015);
  },
  spot(st, E) {
    if (st.ph === 'hook') return rearOf(E, st.tvid);
    if (st.ph === 'haul' || st.ph === 'clip') return noseOf(E, st.car);
    if (st.ph === 'lever') return leverOf(E, st.tvid);
    return null;
  },
  set(M, st, ph) { st.ph = ph; st.near = false; st.req = ph === 'park' || ph === 'tow' || ph === 'drop' || ph === 'lowering' ? { role: 'tow_truck' } : { foot: true }; M.dirty = true; },
  // הניידת חייבת להיות מאחורי הגרר: אם חנו בזווית אחרת — מיישרים את הגרר לפניה, בהחשכה קצרה
  align(st, E, vid) {
    const V = E.api('vehicles'), c = V.get(st.car), t = V.get(vid), L = specOf(E, vid).len || 6.8;
    const d = D(c, t), dir = headingOf(t.x - c.x, t.z - c.z);
    const good = Math.abs(wrap(dir - c.heading)) < 0.5 && Math.abs(wrap(t.heading - c.heading)) < 0.5 && d > (L + st.cl) / 2 + 3.5 && d < (L + st.cl) / 2 + 10;
    if (good) return;
    const gap = (L + st.cl) / 2 + 5.5, x = c.x + Math.sin(c.heading) * gap, z = c.z - Math.cos(c.heading) * gap;
    E.api('ui').fade(true, 160);
    if (E.api('traffic').clearArea) E.api('traffic').clearArea(x, z, 9);
    V.teleport(vid, { x, z, heading: c.heading });
    E.api('ui').fade(false, 420);
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), V = E.api('vehicles'), N = npcOf(E);
    const c = st.car && V.get(st.car);
    if (!c) return tow.tick(M, st.s2, st, st.E2, dt);
    if (st.ph === 'park') {
      const tv = p.vid && E.vehicle(p.vid);
      if (tv && D(tv, c) < 22 && p.kmh < 3) {
        st.tvid = p.vid; st.truck = p.vid;
        tow_story.align(st, E, p.vid);
        const h = tow.hookCheck(E, st, E.vehicle(p.vid), c); st.end = 1; st.hu = c.heading; void h;
        tow_story.set(M, st, 'hook');
        if (s.onHook) E.say(M, s.onHook);
      }
      return null;
    }
    if (st.ph === 'tow' || st.ph === 'drop' || st.ph === 'lowering') {
      const c0 = st.cond, r = tow.tick(M, st.s2, st, st.E2, dt);
      // בסיפור הנגרר סלחן: שליש מהנזק, ובנסיעה לאחור ובסיבוב פרסה איטי — בלי נזק
      if (st.cond < c0) { const tv = E.vehicle(st.tvid), slow = tv && (tv.speed < 0.5 || Math.abs(tv.speed) < 5); st.cond = Math.max(FLOOR, c0 - (slow ? 0 : (c0 - st.cond) * 0.33)); }
      if (st.phase !== st.ph && ['tow', 'drop', 'lowering'].includes(st.phase)) { st.ph = st.phase; M.dirty = true; }
      if (!st.dmgSaid && st.cond < 93 && s.onDamage) { st.dmgSaid = true; E.say(M, s.onDamage); }
      tow_story.live(M, s, st, E, dt);
      if (st.onAirSay && p.vid === st.tvid && p.kmh > 22) { st.onAirSay = false; E.say(M, s.onPickup); }
      if (r && r.fail) return null;
      if (r === 'done') { st.ph = 'out'; st.outT = 0; st.req = null; M.dirty = true; }
      return null;
    }
    // הניידת על הכביש: יוסף, יוני ומרדכי יורדים, ורק אז מדברים. קודם מרדכי דיבר לגלגל של הגרר, ויוני מתוך תא חשוך
    if (st.ph === 'out') {
      if (!st.outT) { if (p.vid) { try { player(E).exit(); } catch { /* */ } } if (N && st.who && N.get(st.who)) { const r = N.riding(st.who); if (r && r.phase === 'in') N.alight(st.who, { stay: true, despawn: false }); } }
      st.outT += dt;
      const w = N && st.who && N.get(st.who) ? N.riding(st.who) : null;
      return (st.outT > 1.6 && !E.pos().vid && !(w && w.phase !== 'stood')) || st.outT > 6 ? 'done' : null;
    }
    if (!V.get(st.tvid)) { tow_story.set(M, st, 'park'); return null; }
    const sp = tow_story.spot(st, E), n = near(E, sp, st.ph === 'lever' ? 2.3 : 2.1);
    if (n !== st.near) { st.near = n; M.dirty = true; }
    if (st.ph === 'clip') {
      st.ct += dt;
      if (st.ct > 1.1) { player(E).setAction(null, { prop: null }); E.play('clank'); tow_story.set(M, st, 'lever'); if (N && st.who && N.get(st.who)) N.board(st.who, { vid: st.car, seat: ['front', 'rearR'], priority: 2 }); }
      return null;
    }
    if (st.ph === 'lever') {
      if (st.pull && st.near && (st.auto || E.actionDown())) {
        st.hold = Math.min(HOLD_S, (st.hold || 0) + dt);
        const k = st.hold / HOLD_S;
        if (st.phase !== 'hooking') { st.phase = 'hooking'; st.from = { x: c.x, z: c.z, heading: c.heading }; st.H = null; }
        st.hookT = k * 2.4;
        if (!st.realTow) st.realTow = st.bed = !!V.attachTow(st.tvid, st.car, { slide: true });
        V.towSlide(st.tvid, tow.climb(k)); // הניידת עולה ברמפות על המשטח, ונשארת עליו כל הדרך
        { // מהצד: יוסף ליד הידית, והניידת עולה על הגרר
          const u = smooth(k), L = specOf(E, st.tvid).len || 6.8, a = carPoint(E, st.tvid, LEVER_SIDE * (8.6 - 1.2 * u), -L / 2 - 4.6 + 2.4 * u), b = carPoint(E, st.tvid, 0, -L / 2 - 1.2 + 1.4 * u), y = groundY(E, a.x, a.z);
          player(E).cameraCut({ x: a.x, y: y + 2.1, z: a.z, lx: b.x, ly: y + 1.25, lz: b.z, fov: 48, duration: 5, then: 'hold' }); st.cam = true;
        }
        if ((st.rt = (st.rt || 0) - dt) <= 0) { st.rt = 0.28; E.play('gearShift'); }
        if (Math.round(k * 20) !== st.pk) { st.pk = Math.round(k * 20); M.dirty = true; }
        if (k >= 1) {
          st.phase = 'tow'; V.towSlide(st.tvid, 1);
          player(E).setAction(null); st.pull = false; E.play('clank');
          if (N && st.who && N.get(st.who)) { const r = N.riding(st.who); if (!r || r.phase !== 'in') N.board(st.who, { vid: st.car, seat: ['front', 'rearR'], priority: 2, instant: true }); }
          tow_story.set(M, st, 'tow');
          st._sayAt = null;
          if (st.van) st.van.onAir(true);
          st.onAirSay = !!s.onPickup; // "הגרר טס בכביש הטבעתי" — רק כשנוסעים
        }
      } else if (st.pull) { st.pull = false; player(E).setAction(null); M.dirty = true; }
      if (st.cam && (!st.pull || st.ph !== 'lever')) { st.cam = false; player(E).cameraCut(null); }
      return null;
    }
    return null;
  },
  // נקודת ביניים (guard.js): הניידת כבר על הגרר — ממשיכים משם. קודם כל טעינה החזירה את השחקן 2 ק"מ, להעמיס הכול מחדש
  save: (st) => ({ ph: st.ph, cond: Math.round(st.cond), aired: !!st.aired, horned: !!st.horned, dmgSaid: !!st.dmgSaid }),
  restore(M, s, st, E, q) {
    const V = E.api('vehicles'), N = npcOf(E), vid = M.vehicles.tow_truck, tv = vid && V.get(vid), c = st.car && V.get(st.car);
    if (!q || !['tow', 'drop', 'lowering'].includes(q.ph) || !tv || !c) return true;
    const L = specOf(E, vid).len || 6.8, back = L / 2 + st.cl / 2;
    V.teleport(st.car, { x: tv.x - Math.sin(tv.heading) * back, z: tv.z + Math.cos(tv.heading) * back, heading: tv.heading });
    st.tvid = st.truck = vid; st.end = 1; st.hu = tv.heading;
    tow.hookCheck(E, st, E.vehicle(vid), V.get(st.car));
    st.realTow = st.bed = !!V.attachTow(vid, st.car, { slide: true });
    if (!st.realTow) return true;
    V.towSlide(vid, 1);
    st.phase = 'tow'; st.cond = Number.isFinite(q.cond) ? q.cond : 100; st.dmgSaid = !!q.dmgSaid; st.horned = !!q.horned; st.aired = !!q.aired;
    if (N && st.who) N.board(st.who, { vid: st.car, seat: ['front', 'rearR'], priority: 2, instant: true });
    if (st.van) st.van.onAir(true);
    st._sayAt = null;
    tow_story.set(M, st, 'tow');
    return true;
  },
  // השידור החי: אחרי "תגיד שלום למאזינים" — צופרים, וכל הכביש עונה
  live(M, s, st, E, dt) {
    // הצופר — אחרי "נהג של מעשים" (m04.11), שנאמרת בהמשך הדרך
    if (!st.aired && s.horn) { const c = E.speaking(); if (c && c.id === 'm04.11') st.heard11 = true; else if (st.heard11) st.aired = true; }
    if (!s.horn || !st.aired || st.horned || st.ph !== 'tow') return;
    if (st.hornAsk == null) { st.hornAsk = 0; M.dirty = true; }
    st.hornAsk += dt;
    if (E.input && E.input.down('horn')) {
      st.horned = true; st.answers = [0.7, 1.2, 1.5, 2.1]; st.hornT = 0;
      E.notify('כל הכביש צופר בחזרה!', { kind: 'ok' }); M.dirty = true;
    } else if (st.hornAsk > 25) { st.horned = true; M.dirty = true; }
  },
  interact(M, s, st, E) {
    if (st.ph === 'drop') return tow.interact(M, st.s2, st, st.E2);
    if (!st.near) return false;
    if (st.ph === 'hook') { player(E).setAction('carrySmall', { prop: st.hookP.group }); E.play('clank'); tow_story.set(M, st, 'haul'); return true; }
    if (st.ph === 'haul') {
      const p = E.pos(), c = E.vehicle(st.car);
      player(E).teleport(p.x, p.z, headingOf(c.x - p.x, c.z - p.z));
      st.ct = 0; tow_story.set(M, st, 'clip'); player(E).setAction('inspect', { prop: st.hookP.group });
      return true;
    }
    if (st.ph === 'lever') {
      const p = E.pos(), t = E.vehicle(st.tvid);
      st.pull = true; st.auto = !E.actionDown();
      player(E).teleport(p.x, p.z, headingOf(t.x - p.x, t.z - p.z));
      player(E).setAction('pull'); M.dirty = true;
      return true;
    }
    return false;
  },
  event(M, s, st, E, type, e) { const c0 = st.cond; tow.event(M, st.s2, st, st.E2, type, e); if (st.cond < c0) st.cond = Math.max(FLOOR, c0 - (c0 - st.cond) * 0.33); },
  target(M, s, st, E) {
    if (st.ph === 'park') { const n = st.car && noseOf(E, st.car, 9); return n ? { x: n.x, z: n.z, radius: 14, label: 'לפני הניידת' } : null; }
    if (st.ph === 'tow' || st.ph === 'drop' || st.ph === 'lowering') return tow.target(M, st.s2, st, st.E2);
    const sp = tow_story.spot(st, E);
    return sp && !st.near ? { x: sp.x, z: sp.z, radius: 1.3, label: { hook: 'הכננת', haul: 'חזית הניידת', lever: 'ידית ההרמה' }[st.ph] || '' } : null;
  },
  objective(M, s, st, E) {
    const n = st.near;
    switch (st.ph) {
      case 'park': return D(E.pos(), E.vehicle(st.car) || E.pos()) < 60 ? 'עצור עם הגרר לפני הניידת' : 'סע עם הגרר אל הניידת של מרדכי';
      case 'hook': return n ? 'F — קח את הוו של הכננת' : 'לך אל הכננת, מאחורי הגרר';
      case 'haul': return n ? 'F — חבר את הוו לניידת' : 'משוך את הכבל אל הניידת';
      case 'clip': return 'מחבר את הוו…';
      case 'lever': return !n ? 'לך אל ידית ההרמה, בצד הגרר' : st.pull ? `הכננת מושכת את הניידת… ${Math.round(((st.hold || 0) / HOLD_S) * 100)}%` : 'F — החזק: העלה את הניידת על הגרר';
      case 'tow': return s.horn && st.aired && !st.horned ? 'H — צפור שלום למאזינים!' : `הבא את הניידת למוסך · מצב ${Math.round(st.cond)}%`;
      case 'drop': return 'F — הורד את הניידת';
      case 'lowering': return 'מוריד את הניידת…';
      case 'out': return 'הגעתם! יורדים אל מרדכי';
      default: return s.objective;
    }
  },
  exit(M, s, st, E) {
    removeFx(st.cfx);
    if (st.cam) player(E).cameraCut(null);
    player(E).setAction(null, { prop: null });
    st.hookP.dispose(); st.g.userData.dispose();
    const N = npcOf(E);
    if (N && st.who && N.get(st.who)) { const r = N.riding(st.who); if (r && r.phase === 'in') N.alight(st.who, { stay: true, despawn: false }); }
    if (st.van) st.van.onAir(false);
    const van = st.van; // הניידת נעלמת עם רכבי המשימה — גם הציוד שלה
    st.van = null;
    tow.exit(M, st.s2, st, st.E2);
    if (van) setTimeout(() => { const V = E.api('vehicles'); if (!V.get(st.car)) van.dispose(); }, 8000);
  },
};
export const HANDLERS = { tow_story };

export const HOOKS = {
  'm04.s1': {
    // זאב הביא את הגרר עד אליך: הגרר חונה קדימה על אותו רחוב, והוא מחכה לידו
    enter(M, s, st, E) {
      const V = E.api('vehicles'), vid = M.vehicles.tow_truck, p = E.pos();
      const v = vid && V.get(vid);
      if (!v || p.vid === vid) return;
      if (D(p, v) > 320 || (st.tg && D(p, st.tg) > 500)) {
        const q = E.shoulder(E.place({ x: p.x + Math.sin(p.heading) * 40, z: p.z - Math.cos(p.heading) * 40, approx: true }, 'road'), 0.4);
        if (q) V.teleport(vid, q);
      }
      const z = carPoint(E, vid, 2.3, 1.6), n = V.get(vid);
      const N = npcOf(E); if (N && N.get('zeev')) N.despawn('zeev');
      if (z) addPerson(E, { id: 'zeev', look: 'zeev', char: 'zeev', wave: true }, { x: z.x, z: z.z, heading: n.heading + Math.PI / 2 });
    },
  },
  'm04.s3': {
    tick(M, s, st, E, dt) {
      if (st.answers && st.answers.length) { st.hornT += dt; if (st.hornT >= st.answers[0]) { st.answers.shift(); E.play('horn'); } }
      return null;
    },
  },
};
