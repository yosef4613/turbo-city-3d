// מרפסות גבוהות בעולם האמיתי (r4-inside-towers): גג התצפית של המלון, מרפסת המגדלור, גשר השמיים, מרפסת הבקרה בנמל.
// לא חדר סגור: יוסף עומד בגובה האמיתי, עם המצלמה הרגילה, והעיר עצמה היא הנוף. אין שכבה נפרדת ואין שני עולמות.
// קובץ לכל מרפסת: ‎<שם>.deck.js — export default ({ world, env, ctx }) => ({
//   id, name, ground(x, z) → גובה או null (מחוץ למרפסת; שם יוסף נעצר), boxes?: [{minX, maxX, minZ, maxZ, top}] (רהיטים),
//   spots: { main: {x, z, heading} }, actions: [{ id, x, z, r?, text, sub?, when?(D), run(D) → טקסט או כלום }],
//   build?(g, H) — גאומטריה שנוספת רק כשהמרפסת פעילה: g = Geo של העיר, H = {col, K, IN, PL, LAMP} (IN — אור אפוי, כמו פנים),
//   open?(D), close?(D), step?(D, dt) })
// D: { ctx, call(מערכת, פונקציה, …), toast, menu(כותרת, [{label, run}]), pay(₪), scope({x, y, z, yaw, pitch?}) — משקפת, leave(x, z, heading) — יורדים לעולם,
//   room(building, {room, at, yaw, storey}) — חוזרים אל חדר של הערכה, t }
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';

import { roofDeck } from './roofs.js';

const DEFS = import.meta.glob('./*.deck.js', { eager: true });

export function withHighDecks(lm, { world, env, ctx }) {
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const defs = new Map();
  for (const f in DEFS) { try { for (const d of [].concat(DEFS[f].default({ world, env, ctx }) || [])) if (d && d.id) defs.set(d.id, d); } catch (e) { ctx.warn('מרפסת ' + f + ': ' + (e && e.message)); } }
  let quiet = false, cur = null, mesh = null, hintKey = '', menu = null, menuN = 0, sc = null, fresh = 0;
  const _p = {};
  const hint = (h) => { const k = h ? h.keys.join('|') + h.text + (h.sub || '') : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h || null); };
  const D = {
    ctx, call, t: 0,
    toast: (t, icon = 'info', ms = 3800) => call('ui', 'toast', t, { icon, ms }),
    menu(title, options) { menu = { id: 'deck:' + ++menuN, options }; call('ui', 'choice', menu.id, title, options.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'auto' }); },
    pay(n) { if (call('economy', 'spend', n, 'deck:' + (cur && cur.id)) === false) { D.toast(`אין מספיק כסף — ₪${n}`, 'coin'); return false; } return true; },
    scope(o) { sc = { x: o.x, y: o.y, z: o.z, yaw0: o.yaw, yaw: o.yaw, pitch: o.pitch ?? -0.12, fov: o.fov || 16 }; call('player', 'setControlEnabled', false); hint({ keys: ['←', '→', '↑', '↓'], text: o.fov ? 'להסתכל סביב' : 'משקפת — לכוון', sub: 'F — לסיים' }); },
    leave(x, z, heading = 0) { close(); call('player', 'teleport', x, z, heading); },
    room(id, o) { close(); return lm.rooms ? lm.rooms.enter(id, { force: true, keep: true, ...o }) : false; },
  };
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const q = menu; menu = null; const o = q.options[e.choice]; if (o && o.run) { try { const r = o.run(D); if (typeof r === 'string') D.toast(r); } catch (err) { ctx.warn('מרפסת: ' + (err && err.message)); } } });

  ctx.on('player:enter-vehicle', () => { if (cur) close(); }); // r5-fly: עולים למסוק שעל המנחת
  function open(id, o = {}) {
    const d = defs.get(id) || (/^roof_\d+$/.test(id) ? roofDeck(+id.slice(5), { world, env, ctx }) : null); if (!d || cur) return false; // roof_<בניין> — גג של בניין רגיל, נוצר כשעולים אליו
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    cur = d; fresh = 2; D.t = 0;
    const vr = d.variant ? d.variant() : 0; if (d._geo && d._vr !== vr) { d._geo.dispose(); d._geo = null; } d._vr = vr; // variant() — מה שמשתנה בין ביקורים (המסוק של המלון)
    if (d.build && !d._geo) { const g = new Geo(4096); d.build(g, { col, K, IN: [K.INDOOR, 0, 3, 0], PL: [K.PLAIN, 0, 3, 0], LAMP: [K.LAMP, 0, 3, 0] }); d._geo = g.build(); d._geo.computeBoundingSphere(); }
    if (d._geo) { mesh = new THREE.Mesh(d._geo, env.mats.facade); mesh.name = 'deck-' + id; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true; mesh.userData.shadow = false; call('render', 'add', mesh); }
    call('player', 'setPlatform', { ground: d.ground, boxes: d.boxes || null });
    const s = o.at || (d.spots && (d.spots[o.spot] || d.spots.main)) || { x: 0, z: 0, heading: 0 };
    call('player', 'setControlEnabled', true); call('player', 'teleport', s.x, s.z, s.heading || 0);
    if (d.open) d.open(D);
    ctx.emit('decks:open', { id }); return true;
  }
  function close() {
    if (!cur) return false; const d = cur; endScope(); hint(null); if (menu) { call('ui', 'closeChoice', menu.id); menu = null; }
    if (d.close) { try { d.close(D); } catch { /* */ } }
    if (mesh) { call('render', 'remove', mesh); mesh = null; if (d.once && d._geo) { d._geo.dispose(); d._geo = null; } }
    cur = null; quiet = false; call('player', 'setPlatform', null); ctx.emit('decks:close', { id: d.id }); return true;
  }
  function endScope() { if (!sc) return; sc = null; call('render', 'setCameraOverride', null); call('player', 'setControlEnabled', true); hint(null); }
  const near = () => { const P = A('player'), p = P && (P.positionInto ? P.positionInto(_p) : P.position()); if (!p || !cur) return null; let b = null, bd = 1e9; for (const a of cur.actions || []) { const q = Math.hypot(a.x - p.x, a.z - p.z); if (q < (a.r || 1.6) && q < bd && (!a.when || a.when(D))) { b = a; bd = q; } } return b; };
  const run = (a) => { const r = a.run(D); if (typeof r === 'string') D.toast(r); ctx.emit('decks:action', { id: cur && cur.id, action: a.id }); };
  const ps = lm.step, pf = lm.frame;
  lm.step = function (dt) {
    if (ps) ps.call(lm, dt);
    if (!cur) return;
    D.t += dt; const I = ctx.input;
    try {
      if (cur.step) cur.step(D, dt);
      if (!cur) return;
      if (sc) {
        sc.yaw = sc.yaw0 + Math.max(-1.1, Math.min(1.1, sc.yaw - sc.yaw0 + ((I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0)) * 0.6 * dt));
        sc.pitch = Math.max(-0.7, Math.min(0.2, sc.pitch + ((I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0)) * 0.4 * dt));
        if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); endScope(); } return;
      }
      if (menu || quiet || fresh > 0 || (cur.busy && cur.busy())) { fresh--; hint(null); return; }
      const a = near(); if (!a) { hint(null); return; }
      hint({ keys: ['F'], text: typeof a.text === 'function' ? a.text(D) : a.text, sub: typeof a.sub === 'function' ? a.sub(D) : a.sub || '' });
      if (I.pressed('action')) { I.consume('action'); run(a); }
    } catch (e) { ctx.warn('מרפסת: ' + (e && e.message)); }
  };
  lm.frame = function (...a) {
    if (pf) pf.apply(lm, a);
    if (cur && cur.frame && !sc) { try { cur.frame(D); } catch (e) { if (!cur.err) { cur.err = 1; ctx.warn('מרפסת: ' + (e && e.message)); } } }
    if (sc) { const c = Math.cos(sc.pitch); call('render', 'setCameraOverride', { x: sc.x, y: sc.y, z: sc.z, lx: sc.x + Math.sin(sc.yaw) * c * 10, ly: sc.y + Math.sin(sc.pitch) * 10, lz: sc.z - Math.cos(sc.yaw) * c * 10, fov: sc.fov }); }
  };
  lm.decks = { open, close, /** משימה על המרפסת (m47): ה-F שלה, בלי הפעולות הרגילות */ quiet: (on) => { quiet = !!on; }, active: () => (cur ? cur.id : null), name: () => (cur ? cur.name : ''), list: () => [...defs.keys()], def: (id) => defs.get(id) || null, actions: () => (cur ? (cur.actions || []).map((a) => ({ id: a.id, x: a.x, z: a.z })) : []), run: (id) => { const a = cur && (cur.actions || []).find((q) => q.id === id); if (!a) return false; run(a); return true; }, scoping: () => !!sc, locks: () => !!sc || !!(cur && cur.busy && cur.busy()) };
  return lm.decks;
}
