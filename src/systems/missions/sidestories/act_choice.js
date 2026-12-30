// שלב "החלטה" (type: 'choice') — השחקן בוחר, והבחירה נשמרת כדגל של הסיפור ומשנה את ההמשך (if).
// שתי צורות:
//   · חלון: { q, options: [{ id, label, lines? }] } — אחרי say; ‏1/2/3 או לחיצה. אין זמן קצוב, אפשר ללכת ולחזור
//   · במקום: לכל אפשרות at — הולכים אל אחת מהן ולוחצים F ("לתת לברוך" / "להחזיר למדף"). רואים את שתיהן מסומנות
// options[].if — אפשרות שנפתחת רק למי שגילה משהו. flag — שם הדגל (ברירת מחדל 'choice'), הערך — id של האפשרות.
import { condOk } from './cond.js';
import { REAL as K, KEY } from '../actions/real.js';
import { here, spotOf } from '../actions/kit.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const REACH = 2.4;

function pick(M, s, st, E, o) {
  if (st.picked || !o) return false;
  st.picked = o;
  if (st.open) { st.open = false; const U = E.api('ui'); if (U.closeChoice) U.closeChoice('side:' + s.id); }
  E.setFlag(s.flag, o.id);
  E.emit('side:choice', { id: M.id, step: s.id, choice: o.id });
  if (K.cur()) K.setMark(K.cur(), null);
  if (o.face !== false && o.pt && K.faceTo) K.faceTo(E, o.pt);
  const g = { kind: o.kind || s.kind || 'scene', lines: o.lines || [], scene: o.scene, npc: o.npc };
  if (!g.lines.length) st.over = true;
  else if (!E.converse(M, g, () => { st.over = true; })) E.say(M, g, () => { st.over = true; });
  E.stepChanged(M);
  return true;
}
const near = (st, E) => {
  const p = here(E);
  let b = null, bd = 1e9;
  for (const o of st.opts) { if (!o.pt) continue; const d = D(p, o.pt); if (d < bd && Math.abs(p.y - o.pt.y) < 3) { bd = d; b = o; } }
  return b && bd <= (b.r || REACH) ? b : null;
};

export const HANDLERS = {
  choice: {
    events: () => ['ui:choice'],
    wantsInteract: () => true,
    enter(M, s, st, E) {
      st.opts = (s.options || []).filter((o) => condOk(o.if)).map((o) => ({ ...o }));
      st.spots = st.opts.length > 0 && st.opts.every((o) => o.at);
      if (st.spots) { for (const o of st.opts) o.pt = spotOf(E, o.at); st.req = undefined; }
      st.wait = 0.4;
    },
    tick(M, s, st, E, dt) {
      if (st.picked) return st.over ? 'done' : null;
      if (st.opts.length < 2) { pick(M, s, st, E, st.opts[0] || { id: 'none' }); return null; } // נשארה דרך אחת
      if (st.spots) {
        const o = here(E).vid ? null : near(st, E);
        if (o !== st.near) { st.near = o; E.stepChanged(M); }
        return null;
      }
      if (st.open || E.busy(M) || (st.wait -= dt) > 0) return null;
      const U = E.api('ui');
      if (U.isOpen && U.isOpen()) return null; // טלפון / מפה — אחר כך
      st.open = true;
      U.choice('side:' + s.id, s.q || s.objective, st.opts.map((o) => ({ id: o.id, label: o.label })), { keep: true });
      return null;
    },
    event(M, s, st, E, type, e) {
      if (type !== 'ui:choice' || !e || e.id !== 'side:' + s.id || st.picked) return;
      st.open = false;
      if (e.expired || e.choice == null) { st.wait = 1.5; return; } // נסגר בלי תשובה — שואלים שוב
      pick(M, s, st, E, st.opts.find((o) => o.id === e.choice));
    },
    interact(M, s, st, E) { return st.spots && !here(E).vid ? pick(M, s, st, E, near(st, E)) : false; },
    manual(M, s, st, E, name, payload) { return name === 'choose' ? pick(M, s, st, E, st.opts.find((o) => o.id === payload)) : false; },
    objective(M, s, st) { return st.picked ? s.objective : st.near ? `${KEY()} — ${st.near.label}` : s.objective || s.q; },
    target(M, s, st, E) {
      if (!st.spots || st.picked) return null;
      const p = here(E), o = st.near || st.opts.slice().sort((a, b) => D(p, a.pt) - D(p, b.pt))[0];
      return { x: o.pt.x, z: o.pt.z, radius: 2, label: o.label };
    },
    extra(M, s, st) { return st.spots && !st.picked ? st.opts.map((o) => ({ x: o.pt.x, z: o.pt.z, label: o.label })) : null; },
    exit(M, s, st, E) { if (st.open) { const U = E.api('ui'); if (U.closeChoice) U.closeChoice('side:' + s.id); } },
  },
};
