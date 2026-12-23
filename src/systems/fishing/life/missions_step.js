// שני סוגי שלבים לסיפורי הדיג (נטענים דרך missions/actions/index.js):
//   fish_catch — {water?: 'pond'|'shore'|'sea', count?, hours?: [מ, עד], kg?, keep?}: מחכה לתפיסות אמיתיות (fishing:landed).
//                עם kg — עד שבצידנית יש משקל כזה של דגים שנשמרים.
//   fish_give  — {at, kg, label}: F ליד המקום, והדגים עוברים מהצידנית אל הדלפק.
import { current } from './current.js';

const WATER = { pond: 'בבריכה', shore: 'בחוף', sea: 'בים' };

const fish_catch = {
  events: () => ['fishing:landed'],
  enter(M, s, st, E) {
    st.n = 0; st.done = false; st.kg = 0; st.t = 0;
    const L = current.life;
    st.tg = L ? L.spotFor(s.water, E.pos()) : null;
  },
  tick(M, s, st, E, dt) {
    const L = current.life;
    if (s.kg) {
      st.t += dt || 0;
      if (st.t > 0.5 && L) { st.t = 0; const kg = L.keepKg(); if (Math.abs(kg - st.kg) > 0.05) { st.kg = kg; E.stepChanged(M); } if (kg >= s.kg - 1e-6) return 'done'; }
      return null;
    }
    return st.done ? 'done' : null;
  },
  event(M, s, st, E, type, e) {
    if (type !== 'fishing:landed' || s.kg || !e) return;
    const L = current.life;
    if (!L) return;
    if (s.water && L.waterOf(e.spot, e.id) !== s.water) { E.notify(`צריך דג ${WATER[s.water]}`, { ms: 3000 }); return; }
    if (s.hours) { const h = L.tod(); if (h < s.hours[0] || h >= s.hours[1]) { E.notify(`צריך לתפוס בין ${s.hours[0]}:00 ל-${s.hours[1]}:00`, { ms: 3500 }); return; } }
    st.n += 1;
    if (st.n >= (s.count || 1)) st.done = true;
    E.stepChanged(M);
  },
  target(M, s, st) { return st.tg ? { x: st.tg.x, z: st.tg.z, radius: 8, label: 'עמדת דיג' } : null; },
  objective(M, s, st) {
    if (s.kg) return `${s.objective} (${(st.kg || 0).toFixed(1)}/${s.kg} ק״ג)`;
    return (s.count || 1) > 1 ? `${s.objective} (${st.n || 0}/${s.count})` : s.objective;
  },
};

const fish_give = {
  enter(M, s, st, E) { st.tg = E.place(s.at, 'foot'); st.given = false; st.wait = 0; },
  near(s, st, E) { const p = E.pos(); return !p.vid && st.tg && Math.hypot(p.x - st.tg.x, p.z - st.tg.z) < (s.radius || 8); },
  wantsInteract(M, s, st, E) { return !st.given && fish_give.near(s, st, E); },
  interact(M, s, st, E) {
    const L = current.life;
    if (!L || st.given) return false;
    if (L.keepKg() < s.kg - 1e-6) { E.notify(`צריך ${s.kg} ק״ג דגים בצידנית — יש ${L.keepKg().toFixed(1)}`, { ms: 3500 }); return true; }
    st.given = true;
    L.donate(st.tg);
    return true;
  },
  tick(M, s, st, E, dt) {
    if (!st.given) return null;
    st.wait += dt || 0;
    return st.wait > 3.2 ? 'done' : null;
  },
  target(M, s, st) { return st.tg ? { x: st.tg.x, z: st.tg.z, radius: s.radius || 8, label: s.label || '' } : null; },
  objective(M, s, st, E) { return fish_give.near(s, st, E) && !st.given ? `F — ${s.objective}` : s.objective; },
};

export const HANDLERS = { fish_catch, fish_give };
