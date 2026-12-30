// הסימנים שסיפור צד משאיר בעולם, ומי ומה שעומד במקום בזמן הסיפור (השדה world בקובץ הסיפור).
// רשומה אחת = דבר אחד שרואים: { npc } · { prop } · { car } · { code }  +  at  +  if (דגל / "done") ו/או steps (טווח שלבים).
// נבנית כשמתקרבים ונמחקת כשמתרחקים, גם אחרי טעינה: הכול נגזר מהדגלים, ואין מצב נפרד לשמור.
//   npc:  { npc: 'ss_x', at, hold?: {kind}, wear?: {kind} (על הראש), gesture?, say?: [שורות] — אומר שורה כשעוברים לידו ברגל, sayR?, face?: 'yosef' }
//   prop: { prop: { kind, label, … }, at, glow? } — props.js + sidestories/props.js. solid: [w, d] — אי אפשר לעבור דרכו
//   car:  { car: 'classic', color, at }
//   code: { code: 'שם' } — registerMark(שם, { on(E, w), off(E, w), tick(E, w, dt, me) }) בקובץ act_*.js
// ביצועים: נבדק 4 פעמים בשנייה, נבנה דבר אחד בכל בדיקה, ובלי שום ציור כשהשחקן רחוק.
import * as THREE from 'three';
import { condOk } from './cond.js';
import { makeProp } from '../actions/props.js';
import { here } from '../actions/kit.js';
import { REAL as K } from '../actions/real.js';
import { groundY } from '../jobs/fx.js';
import { roomLook } from './act_room.js';
import { bakeStatic } from './static_prop.js';

const CODE = new Map();
export const registerMark = (name, d) => CODE.set(name, d);
export const hasMark = (name) => CODE.has(name);
const R = { npc: [75, 95], prop: [130, 160], car: [170, 210], code: [260, 320] };
const kindOf = (w) => (w.npc ? 'npc' : w.prop ? 'prop' : w.car ? 'car' : 'code');

// {x,z,h} — מדויק · {x,y,z,h} — גם הגובה (חדר) · מזהה מקום — על המדרכה (off: [ימינה, קדימה] ביחס אליו)
export function fixedSpot(E, spec) {
  const o = typeof spec === 'string' ? { poi: spec } : spec || {};
  let q = null;
  if (Number.isFinite(o.x) && Number.isFinite(o.z)) q = { x: o.x, z: o.z, h: o.h || 0, y: o.y };
  else if (o.poi) { const s = K.sidewalkNear(E, o.poi, o.far || 2.6); if (s) q = { x: s.x, z: s.z, h: s.h || 0 }; }
  if (!q) return null;
  if (o.off) { const [r, f] = o.off, c = Math.cos(q.h), s = Math.sin(q.h); q.x += c * r + s * f; q.z += s * r - c * f; if (Number.isFinite(o.h)) q.h = o.h; }
  q.room = Number.isFinite(q.y);
  if (!q.room) q.y = groundY(E, q.x, q.z);
  return q;
}

export function createSideWorld(E, defs, info) {
  const items = [];
  const indoor = []; // בתוך מבנה (room): נבנה בכניסה
  for (const d of defs) for (const w of d.world || []) if (w.room) indoor.push(w); else items.push({ w, kind: kindOf(w), pt: null, on: null, said: -1e9, k: 0 });
  let t = 0, acc = 0, off = null;
  // סימן בתוך מבנה: { room: 'museum', in: 'hall', at: [x,z,yaw], y } — דמות (F — לדבר, עם השורות והקול) או חפץ
  function enterRoom(R) {
    const id = R.B && R.B.id;
    for (const w of indoor) {
      if (w.room !== id || !wanted({ w })) continue;
      try {
        if (w.prop) { roomLook(R, typeof w.prop === 'string' ? { kind: w.prop } : w.prop, { ...w, room: w.in }); w._on = R; continue; }
        const at = w.sit ? { x: w.at[0], z: w.at[1], yaw: w.at[2] || 0, sit: true } : w.at;
        R.addPerson({ id: 'mark_' + w.npc, char: w.npc, room: w.in, storey: w.storey, at }).then((P) => {
          w._on = R;
          if (!(w.say || []).length) return;
          let k = 0;
          const fx = (w.at[2] || 0), sx = w.at[0] + Math.sin(fx) * 1.1, sz = w.at[1] - Math.cos(fx) * 1.1;
          R.addAction({ id: 'mark_' + w.key, room: w.in, storey: w.storey, at: [sx, sz], r: 1.6, text: 'לדבר עם ' + E.charName(w.npc), run: () => {
            const L = w.say.filter((l) => condOk(l.if));
            if (!L.length || info.talking()) return;
            P.talk(true); P.look({ x: R.st.x, z: R.st.z }); R.after(5, () => P.talk(false));
            E.sayRaw('ss-mark', { kind: 'scene', lines: [L[k++ % L.length]] });
          } });
        }).catch((e) => E.warn('סימן בחדר: ' + w.key + ' ' + (e && e.message)));
      } catch (e) { E.warn('סימן בחדר: ' + w.key + ' ' + (e && e.message)); }
    }
  }

  const wanted = (it) => {
    const w = it.w;
    if (w.steps) { const a = info.active(); if (!a || a.id !== w.story || !w.range || w.range[0] < 0 || a.index < w.range[0] || a.index > w.range[1]) return false; }
    return condOk(w.if);
  };
  const npcApi = () => K.npcOf(E);
  function build(it) {
    const { w, pt } = it;
    if (it.kind === 'npc') {
      const N = npcApi();
      if (!N) return null;
      const g = N.get(w.npc);
      if (g && ((N.conversing && N.conversing()) || info.talking())) return null;
      const near = g && Math.hypot(g.x - pt.x, g.z - pt.z) < 3;
      if (near) { it.walk = 0; if (!(w.pose || w.hold) || g.ride) return { npc: w.npc, mine: !info.active() }; } // כבר כאן (מהשלב); אחרי הסיפור — של הסימן. סימן עם ישיבה או חפץ ביד — מציבים מחדש למטה (לא באמצע שיחה: נבדק למעלה)
      const off = g ? Math.hypot(g.x - here(E).x, g.z - here(E).z) : 0; // באמצע סיפור: מי שנשאר הרחק מאחור (עובדיה בצד הדרך) בא לסימן; מי שליד השחקן — של השלב
      if (g && !near) { if (off < 25 || (info.active() && (off < 60 || (N.riding && N.riding(w.npc))))) { if (!info.active() && N.walkTo && !(N.riding && N.riding(w.npc)) && !((it.walk = (it.walk || 0) - 0.25) > 0)) { it.walk = 6; N.walkTo(w.npc, pt.x, pt.z, 1.5); } return null; } N.despawn(w.npc); } // נשאר במקום אחר מהסיפור — עובר לכאן כשלא רואים
      const look = N.lookOf(w.npc);
      if (!look || !N.spawn(w.npc, { x: pt.x, y: pt.room ? pt.y : undefined, z: pt.z, heading: pt.h, look, state: w.pose || 'stand' })) return null;
      if (w.wear) { const p = makeProp(w.wear.kind, w.wear), k = w.wear.fit || 1; p.group.scale.setScalar(k); p.group.position.set(0, w.wear.lift ?? 0.09, 0.01); p.group.rotation.set(0, Math.PI, 0); if (N.wear) N.wear(w.npc, p.group); return { npc: w.npc, mine: true, worn: p }; }
      if (w.hold) { const p = makeProp(w.hold.kind || w.hold, w.hold); N.hold(w.npc, p.group); return { npc: w.npc, mine: true, held: p }; }
      return { npc: w.npc, mine: true };
    }
    if (it.kind === 'prop') {
      const P = typeof w.prop === 'string' ? { kind: w.prop } : w.prop;
      const p = makeProp(P.kind || 'parcel', { ...P, ...K.propOpts(P) });
      p.group.position.set(pt.x, pt.y + (w.up || 0), pt.z); p.group.rotation.set(0, -pt.h + Math.PI, 0);
      const Rr = E.api('render'); if (Rr && Rr.add) Rr.add(p.group);
      if (p.open && w.open != null) p.open(w.open);
      if (p.reveal && w.reveal != null) p.reveal(w.reveal);
      let col = null;
      if (w.solid && !pt.room) { const C = E.api('city'), a = w.solid[0] / 2 + 0.05, b = w.solid[1] / 2 + 0.05, c = Math.abs(Math.cos(pt.h)), s = Math.abs(Math.sin(pt.h)), hx = a * c + b * s, hz = a * s + b * c; if (C && C.addSolid) col = C.addSolid({ minX: pt.x - hx, maxX: pt.x + hx, minZ: pt.z - hz, maxZ: pt.z + hz, y0: pt.y, y1: pt.y + (p.height || 1) }); }
      let undo = null; try { undo = bakeStatic(p.group); } catch (e) { E.warn('סימן בלי מיזוג: ' + w.key + ' ' + (e && e.message)); } // אחרי open/reveal — מכאן הוא לא זז
      return { prop: p, col, undo };
    }
    if (it.kind === 'car') {
      const vid = E.api('vehicles').spawn(w.car, { x: pt.x, z: pt.z, heading: pt.h }, { driver: 'none', color: w.color });
      return vid ? { vid } : null;
    }
    const c = CODE.get(w.code);
    if (!c) { it.dead = true; return null; }
    return { code: c, h: c.on ? c.on(E, w, pt) || {} : {} };
  }
  function drop(it) {
    const o = it.on;
    it.on = null;
    if (!o) return;
    if (o.npc && o.mine) { const N = npcApi(); if (N) { if (o.held) { try { N.hold(o.npc, null); } catch { /* */ } o.held.dispose(); } if (o.worn) { try { N.wear(o.npc, null); } catch { /* */ } o.worn.dispose(); } if (!(N.conversing && N.conversing() === o.npc) && !(N.riding && N.riding(o.npc))) N.despawn(o.npc); } } // נוסע ברכב — לא נעלם
    if (o.prop) { const C = E.api('city'); if (o.col && C && C.removeSolid) C.removeSolid(o.col); const Rr = E.api('render'); if (Rr && Rr.remove) Rr.remove(o.prop.group); if (o.undo) o.undo(); o.prop.dispose(); }
    if (o.vid) { const V = E.api('vehicles'); if (E.api('player').vehicle() !== o.vid) V.despawn(o.vid); }
    if (o.code && o.code.off) o.code.off(E, it.w, o.h);
  }
  function live(it, me, dt) {
    const o = it.on, w = it.w;
    if (o.code && o.code.tick) { o.code.tick(E, w, o.h, dt, me); return; }
    if (o.vid && !E.vehicle(o.vid)) { it.on = null; return; }
    if (!o.npc) return;
    const N = npcApi(), g = N && N.get(o.npc);
    if (!g) { it.on = null; return; }
    if (N.conversing && N.conversing()) return;
    const d = Math.hypot(me.x - g.x, me.z - g.z);
    if (w.gesture && (it.gt = (it.gt || 0) - dt) <= 0) { it.gt = 5 + (it.k % 3); N.gesture(o.npc, w.gesture, 2.6); }
    if (w.say && w.say.length && !me.vid && d < (w.sayR || 4.5) && Math.abs(me.y - g.y) < 2.5 && t - it.said > 45 && !info.talking()) {
      const lines = w.say.filter((l) => condOk(l.if));
      if (!lines.length) return;
      it.said = t;
      E.sayRaw('ss-mark', { kind: 'scene', lines: [lines[it.k++ % lines.length]] });
    }
  }

  // חפץ קטן לא מצויר מרחוק: עמוד של 2.6 מ' — עד כ-65 מ', מכולה — עד כ-125
  const SPH = new THREE.Sphere(), BOX = new THREE.Box3();
  function far(it, d) {
    const o = it.on, p = o && (o.prop || (o.h && o.h.p)), g = p && p.group; if (!g || it.w.steps) return; // סימן של שלב פעיל — תמיד
    if (it.g !== g) { it.g = g; it.rad = BOX.setFromObject(g).isEmpty() ? 9 : BOX.getBoundingSphere(SPH).radius; if (it.rad < 3.4) g.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; } }); }
    const lim = 28 + it.rad * 26, v = d < (g.visible ? lim + 6 : lim); if (g.visible !== v) g.visible = v;
  }

  let pass = 0;
  const api = {
    tick(dt) {
      t += dt;
      if ((acc += dt) < 0.25) return;
      const step = acc;
      acc = 0;
      if (!off && indoor.length) { const C = E.api('city'), RM = C && C.rooms ? C.rooms() : null; if (RM && RM.onEnter) off = RM.onEnter('*', enterRoom); }
      if (!items.length) return;
      const me = here(E);
      let built = false;
      pass++;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        // סימן שעומד בעולם — בכל סיבוב (4 בשנייה); סימן כבוי שהמקום שלו רחוק מ-300 מ' — פעם בשנייה
        if (it.dead || (!it.on && it.away && ((pass + i) & 3))) continue;
        try {
          if (!it.pt) { it.pt = it.w.at ? fixedSpot(E, it.w.at) : { x: me.x, z: me.z, y: 0, h: 0 }; if (!it.pt) { it.dead = true; E.warn(`סימן בעולם בלי מקום: ${it.w.key}`); continue; } }
          const d = it.w.at ? Math.hypot(me.x - it.pt.x, me.z - it.pt.z) : 0, r = R[it.kind];
          it.away = d > Math.max(300, r[0] + 60);
          if (it.on) { if (d > r[1] || !wanted(it)) drop(it); else { live(it, me, step); far(it, d); } } else if (!built && d < r[0] && wanted(it)) { it.on = build(it); built = !!it.on; }
        } catch (e) { it.dead = true; E.warn('סימן בעולם נכבה: ' + it.w.key + ' ' + (e && e.message)); try { drop(it); } catch { /* */ } }
      }
    },
    reset() { for (const it of items) { drop(it); it.pt = null; it.dead = false; it.away = false; } },
    spot: (k) => { const it = items.find((x) => x.w.key === k); return it ? it.pt || (it.w.at ? fixedSpot(E, it.w.at) : null) : null; },
    // לבדיקות: מה עומד עכשיו בעולם
    list: () => items.map((it) => ({ key: it.w.key, kind: it.kind, story: it.w.story, on: !!it.on, want: wanted(it), dead: !!it.dead, at: it.pt && { x: it.pt.x, y: it.pt.y, z: it.pt.z } }))
      .concat(indoor.map((w) => ({ key: w.key, kind: w.npc ? 'npc' : 'prop', story: w.story, room: w.room, at: w.at, storey: w.storey, want: wanted({ w }), on: !!w._on && (() => { try { return E.api('city').rooms().R() === w._on; } catch { return false; } })() }))),
  };
  return api;
}
