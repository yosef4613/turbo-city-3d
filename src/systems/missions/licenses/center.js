// מרכז הרישוי — מה שמחבר הכול: המגרש נבנה כשמתקרבים (center_world.js) ומשתחרר כשמתרחקים, אבנר הבוחן עומד ליד הדוכן,
// F פותח את אפליקציית הרישיונות, ומבחן = משימה רגילה במנוע (kind 'license') עם handler משלה (center_exam.js).
//   missions.license.center: { at, near(), canStart(licId) → true|'סיבה', fee(licId), start(licId), ready(), snapshot() }
// האגרה מהטבלה (index.js); מי שנכשל (או הפסיק באמצע) — הניסיון הבא בחצי מחיר.
import * as THREE from 'three';
import { HANDLERS } from '../steps.js';
import { LICENSES } from './index.js';
import { LOT, X, Z, EXAMINER, EXAMS, IDLE_CONES, BACK, examOf } from './center_plan.js';
import { createExam } from './center_exam.js';
import { celebrate, closeCard } from './center_hud.js';
import { box, mat } from '../jobs/fx.js';

const NEAR = 215, DROP = 290, NPC_IN = 95, NPC_OUT = 130, BUILD_MS = 4;
const C0 = { x: X(LOT.w / 2), z: Z(LOT.d / 2) }, AT = { x: X(EXAMINER.u), z: Z(EXAMINER.v) };
export const EXAMINER_ID = 'license_examiner', EXAMINER_NAME = 'אבנר הבוחן';
const LOOK = { name: EXAMINER_NAME, height: 1.77, age: 54, build: { width: 1.05, belly: 0.35, shoulders: 1.02 }, skin: '#c99673', hair: { style: 'receding', color: '#8d8a84' }, beard: { style: 'short', color: '#a5a29b' }, glasses: { style: 'square', color: '#23282d' },
  outfit: { top: 'vest', shirt: '#eaf1f8', main: '#1f5fa8', trousers: '#26303c', trim: '#f5b700', shoes: '#15110e' }, accessories: ['kippah', 'tie', 'watch'], anim: { posture: 0.05, energy: 0.5, gesture: 'firm' } };

export function createCenter(ctx, eng, lic) {
  const api = (n) => { try { return ctx.api(n); } catch { return null; } };
  const BY = Object.fromEntries(LICENSES.map((l) => [l.id, l]));
  const S = { state: 'none', yard: null, it: null, t: 0, d: 1e9, npc: false, board: null, placed: false, exam: null, back: null, solids: [], decks: [], fails: 0 };

  // ---------- המגרש ----------
  function load() {
    if (S.state !== 'none') return;
    S.state = 'loading';
    import('./center_world.js').then((m) => { if (S.state !== 'loading') return; S.it = m.buildYard(ctx); if (ctx.test) while (S.state === 'loading') build(1e9); }).catch(broken);
  }
  function broken(e) { S.it = null; S.state = 'none'; S.t = 20; if (++S.fails > 3) S.state = 'failed'; ctx.warn('מגרש הרישוי: ' + ((e && (e.stack || e.message)) || e)); }
  function build(budget) {
    if (!S.it) return;
    try {
      const t0 = performance.now();
      for (;;) { const r = S.it.next(); if (r.done) { S.it = null; mount(r.value); return; } if (performance.now() - t0 > budget) return; }
    } catch (e) { broken(e); }
  }
  function mount(y) {
    const C = api('city');
    S.yard = y; y.mount(); y.cones.set(IDLE_CONES);
    S.solids = C && C.addSolid ? y.solids.map((b) => C.addSolid(b)).filter(Boolean) : [];
    S.decks = C && C.addDeck ? y.decks.filter((d) => C.addDeck(d)) : [];
    const R = api('render'); if (R && R.add) R.add(y.group);
    S.state = 'ready';
  }
  function drop() {
    if (S.state === 'loading') { S.state = 'none'; S.it = null; return; }
    if (S.state !== 'ready') return;
    const C = api('city'), R = api('render');
    if (C && C.removeSolid) for (const b of S.solids) C.removeSolid(b);
    if (C && C.removeDeck) for (const d of S.decks) C.removeDeck(d);
    if (R && R.remove) R.remove(S.yard.group);
    S.yard.dispose(); S.yard = null; S.solids = []; S.decks = []; S.state = 'none';
  }

  // ---------- הבוחן ----------
  const N = () => { const n = api('npc'); return n && typeof n.board === 'function' ? n : null; };
  function clipboard() {
    if (S.board) return S.board;
    const g = new THREE.Group(), a = box(0.24, 0.34, 0.012, mat(0x7a4e2a, { r: 0.7, m: 0 })), b = box(0.2, 0.28, 0.006, mat(0xfafaf4, { r: 0.8, m: 0 })), c = box(0.09, 0.03, 0.02, mat(0xb9c0c5, { m: 0.7, r: 0.3 }));
    b.position.set(0, -0.01, 0.009); c.position.set(0, 0.155, 0.01); g.add(a, b, c); g.position.set(-0.03, -0.1, 0.07); g.rotation.set(0.25, 1.2, 0.1); g.name = 'license-clipboard';
    return (S.board = g);
  }
  function showExaminer() {
    const n = N(); if (!n) return false;
    if (n.get(EXAMINER_ID)) { S.npc = true; return true; }
    if (!n.spawn(EXAMINER_ID, { x: AT.x, z: AT.z, heading: EXAMINER.h, look: LOOK })) return false;
    try { n.hold(EXAMINER_ID, clipboard()); } catch { /* בלי לוח */ }
    return (S.npc = true);
  }
  function hideExaminer() { const n = N(); if (n && S.npc) n.despawn(EXAMINER_ID); S.npc = false; }
  // חוזר לעמוד ליד הדוכן
  function resetExaminer() { const n = N(); if (!n) return; if (n.riding && n.riding(EXAMINER_ID)) n.unride(EXAMINER_ID); if (n.get(EXAMINER_ID)) n.despawn(EXAMINER_ID); S.npc = false; if (S.d < NPC_OUT) showExaminer(); }
  function say(text, ms) {
    const t = ms || Math.max(2200, 900 + text.length * 62), U = api('ui'), n = N();
    if (U && U.subtitle) U.subtitle(EXAMINER_NAME, text, t);
    try { if (n && n.get(EXAMINER_ID)) n.talk(EXAMINER_ID, true, text, t / 1000); S.quiet = t / 1000; } catch { /* */ }
    S.said = text;
  }

  // ---------- המבחן ----------
  const toast = (text, kind) => { const U = api('ui'); if (U) U.toast(text, { kind: kind || 'warn', ms: 4200, icon: 'card' }); };
  const triesOf = (id) => (lic.list().find((l) => l.id === id) || {}).tries || 0;
  const fee = (id) => { const l = BY[id]; return !l || !l.fee ? 0 : triesOf(id) > 0 && !lic.owned(id) ? Math.round(l.fee / 2) : l.fee; };
  const near = () => S.d < 75;
  function canStart(id) {
    const l = BY[id], k = examOf(id);
    if (!l || !k) return l && l.at ? l.desc : 'אין מבחן לרישיון הזה כאן';
    if (lic.owned(id)) return 'הרישיון כבר בכיס שלך';
    const miss = l.need.filter((n) => !lic.owned(n)).map(lic.nameOf);
    if (miss.length) return `קודם צריך רישיון ${miss.join(' ו')}`;
    if (eng() && eng().api.active()) return 'קודם לסיים את המשימה הפעילה';
    const P = api('police'); if (P && P.wanted && P.wanted() > 0) return 'אבנר לא בוחן נהג שהמשטרה מחפשת';
    const E = api('economy'); if (E && E.money() < fee(id)) return `חסר כסף לאגרה — ₪${fee(id)}`;
    if (S.d > 75) return 'המבחן במרכז הרישוי — קודם נוסעים לשם';
    const p = api('player'), v = p && p.vehicle() && api('vehicles').get(p.vehicle());
    if (v && Math.abs(v.kmh) > 12) return 'עצור את הרכב לפני המבחן';
    if (S.state !== 'ready') return 'רגע, המגרש נפתח';
    return true;
  }
  function defFor(id) {
    const k = examOf(id), X0 = EXAMS[k];
    return { id: 'license:' + k, kind: 'license', title: 'בחינת הרישוי: ' + X0.name, what: 'הבחינה', giver: null, chapter: 0, start: {}, police: false, quiet: true, card: false, summary: X0.list.map((e) => e.name).join(' · '),
      steps: [{ id: `license.${k}.s1`, type: 'license_exam', exam: k, lic: id, objective: 'בחינת רישוי — ' + X0.name }], reward: { money: 0 }, done: [] };
  }
  function start(id) {
    const why = canStart(id);
    if (why !== true) { toast(why); return false; }
    closeCard();
    return !!eng().api.start('license:' + examOf(id), { def: defFor(id), force: true });
  }
  // האגרה נגבית בתחילת הניסיון. "נסה שוב" בלי מספיק כסף — גובים מה שיש, ולא תוקעים את השחקן
  function charge(id) {
    const E = api('economy'), f = Math.min(fee(id), Math.max(0, Math.floor(E.money())));
    if (f > 0) E.spend(f, 'license:' + id);
    return f;
  }
  const exam = createExam({ ctx, api, S, lic, BY, say, charge, fee, load, npc: N, showExaminer, resetExaminer, toast });
  HANDLERS.license_exam = exam.handler;

  ctx.on('license:granted', (e) => {
    const l = BY[e && e.id]; if (!l || e.how === 'history' || e.how === 'air') return; // air — בית הספר לטיסה (מכונה 75) מציג תעודה משלו
    const opens = l.opens ? 'נפתחה עבודה חדשה!' : l.job ? 'מעכשיו 10% יותר בכל עבודה במקצוע' : l.desc;
    celebrate({ code: l.code, name: 'רישיון ' + l.name, text: opens }, e.how === 'exam' ? 2600 : 300);
    const A = api('audio'); try { A.play('missionPass', { volume: 0.7 }); } catch { /* */ }
    const U = api('ui'); if (U && U.toast) U.toast(`רישיון ${l.name} בכיס שלך`, { kind: 'ok', icon: 'card', ms: 4500 });
  });

  // ---------- טעינת שמירה מאמצע מבחן: הרכב של השחקן חוזר אליו, והאגרה מוחזרת ----------
  function restore(dt) {
    const B = S.back; if (!B) return;
    if ((B.t += dt) < 0.3) return;
    S.back = null;
    const P = api('player'), V = api('vehicles'), E = api('economy');
    try {
      const vid = P.vehicle(), v = vid && V.get(vid);
      if (vid) P.exit(true);
      if (v && v.type === B.type) V.despawn(vid); else { const q = P.position(), o = V.nearest(q.x, q.z, 30, (w) => w.type === B.type && w.driver === 'none'); if (o) V.despawn(o); }
      P.teleport(X(BACK.u - 3), Z(BACK.v), BACK.h);
      if (B.own && B.own.type) {
        // הרכב החנוי נשמר ונטען גם לבד (רכב של השחקן נשאר איפה שעצר) — אז מביאים אותו, ולא יוצרים עותק שני
        const kept = V.list().find((w) => w.type === B.own.type && w.driver === 'none' && Math.hypot(w.x - C0.x, w.z - C0.z) < 90 && (!B.own.plate || !V.saveState || (V.saveState(w.id) || {}).plate === B.own.plate));
        if (kept) V.teleport(kept.id, { x: X(BACK.u), z: Z(BACK.v), heading: BACK.h });
        const id = kept ? kept.id : V.spawn(B.own.type, { x: X(BACK.u), z: Z(BACK.v), heading: BACK.h }, { driver: 'none', color: B.own.color, livery: B.own.livery, plate: B.own.plate });
        if (id) { if (B.own.damage > 0) V.setDamage(id, B.own.damage); P.enter(id); }
      }
      if (B.fee > 0) E.add(B.fee, 'license:refund');
      toast(`הבחינה באמצע לא נשמרת — ${B.fee > 0 ? `האגרה (₪${B.fee}) הוחזרה` : 'אפשר להתחיל אותה שוב'}`, 'info');
    } catch (e) { ctx.warn('חזרה ממבחן שנשמר: ' + (e && e.message)); }
  }

  const pos = {};
  function update(dt) {
    if (S.quiet > 0 && (S.quiet -= dt) <= 0) { const n = N(); try { if (n && n.get(EXAMINER_ID)) n.talk(EXAMINER_ID, false); } catch { /* */ } }
    if (S.back) restore(dt);
    if (S.it) build(BUILD_MS);
    if (S.yard && !S.exam) { idleHits(dt); }
    if ((S.t -= dt) > 0) return;
    S.t = 0.3;
    const P = api('player'), p = P && (P.positionInto ? P.positionInto(pos) : P.position());
    if (!p) return;
    S.d = Math.hypot(p.x - C0.x, p.z - C0.z);
    if (S.d < NEAR) load(); else if (S.d > DROP && !S.exam) drop();
    const da = Math.hypot(p.x - AT.x, p.z - AT.z);
    if (!S.exam) { if (!S.npc && da < NPC_IN && S.state === 'ready') showExaminer(); else if (S.npc && da > NPC_OUT) hideExaminer(); const n = S.npc && N(); if (n && n.lookAt) n.lookAt(EXAMINER_ID, ...(da < 9 ? [p.x, undefined, p.z] : [null])); }
    if (!S.placed) {
      const U = api('ui');
      if (U && U.addPlace) { S.placed = true; U.addPlace({ id: 'license:center', name: 'מרכז הרישוי', sub: 'להיבחן לרישיון', x: AT.x, z: AT.z, r: 13, when: () => !(eng() && eng().api.active()), open: () => U.openPhone('licenses') }); }
    }
  }
  // גם בלי מבחן: הרכב של השחקן מפיל קונוסים
  const one = [{ x: 0, z: 0, heading: 0, v: 0, hl: 2.3, hw: 0.95 }], tmp = {};
  let tidy = 0;
  function idleHits(dt) {
    const P = api('player'), V = api('vehicles'), vid = P.vehicle(), v = vid && V.getInto(vid, tmp);
    if (v) { const c = one[0], sp = V.spec(v.type) || {}; c.x = v.x; c.z = v.z; c.heading = v.heading; c.v = v.speed; c.hl = (sp.len || 4.6) / 2; c.hw = (sp.w || 1.9) / 2; }
    S.yard.cones.step(dt, v ? one : [], null); S.yard.cones.frame();
    if (S.d > 110 && S.yard.cones.standing() < S.yard.cones.list.length && (tidy += dt) > 2) { tidy = 0; S.yard.cones.set(IDLE_CONES); } // כשהתרחקו — סידרו אותם
  }

  return {
    at: { x: X(BACK.u), z: Z(6), name: 'מרכז הרישוי' }, near, canStart, fee, start, update,
    ready: () => S.state === 'ready',
    has: (id) => !!examOf(id), exercises: (id) => { const k = examOf(id); return k ? EXAMS[k].list.map((e) => e.name) : []; },
    save: () => exam.saving(),
    load(s) { S.back = s && s.type ? { ...s, t: 0 } : null; },
    snapshot: () => ({ state: S.state, d: Math.round(S.d), npc: S.npc, exam: exam.debug(), tris: S.yard ? S.yard.tris : 0, solids: S.solids.length, decks: S.decks.length, said: S.said || '', cones: S.yard ? S.yard.cones.standing() : 0 }),
    dispose() { drop(); hideExaminer(); },
    _S: S,
  };
}
