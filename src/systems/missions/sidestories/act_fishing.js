// שני סוגי שלבים לסיפורי הדיג (מכונה 87; נטענים לבד כמו כל sidestories/act_*.js):
//   fish_catch — {water?: 'pond'|'shore'|'sea', count?, hours?: [מ, עד], kg?, keep?}: מחכה לתפיסות אמיתיות (fishing:landed).
//                עם kg — עד שבצידנית יש משקל כזה של דגים שנשמרים.
//   fish_give  — {at, kg, label}: F ליד המקום, והדגים עוברים מהצידנית אל הדלפק.
import * as THREE from 'three';
import { current } from '../../fishing/life/current.js';
import { registerMark } from './world.js';
import { REAL } from '../actions/real.js';
import { box, signBoard, disposeTree } from '../../fishing/life/show.js';

const WATER = { pond: 'בבריכה', shore: 'בחוף', sea: 'בים' };

// (r8-clear) הים העמוק: אין שם עמדה, ולכן לא היה סימון, והשורה לא אמרה שצריך רישיון וסירה. הסדר: תפיסות לרישיון → הסירה להשכרה → הסקיפר
const RENT = { x: 842, z: 1140, label: 'הסירה "שחף"' }; // sea.json · berth.deck
function seaNow(E) {
  const F = E.api('fishing'); if (!F || !F.licence) return null;
  if (F.licence('FISH-OFF') === 'none') {
    const q = F.licenceLeft('FISH-OFF'), a = q.pond, b = q.shore;
    if (q.sum < a + b) return { need: 'shore', text: `כדי לצאת לים: עוד ${q.sum > 1 ? q.sum + ' דגים' : 'דג אחד'}, מהחוף או מהבריכה`, help: 'הסקיפר מוציא לים העמוק רק מי שיש לו רישיון דיג עמוק. דגים שכבר תפסת נספרים' };
    return { need: a ? 'pond' : 'shore', text: `כדי לצאת לים: עוד ${a ? a + ' דגים מהבריכה' : ''}${a && b ? ' ו-' : ''}${b ? b + ' מהחוף' : ''}`, help: 'הסקיפר מוציא לים העמוק רק מי שיש לו רישיון דיג עמוק: 15 דגים מהבריכה ו-10 מהחוף' };
  }
  let s = null; try { const q = F.sea && F.sea(); s = q && q.snapshot ? q.snapshot() : null; } catch { /* הים עוד לא נטען */ }
  if (s && s.at) return { at: s.at, text: s.at === 'spot' ? 'הורד את הפיתיון ותפוס דג' : 'הפלג לנקודת דיג ותפוס דג', help: 'F — הסקיפר שואל לאן. בנקודת הדיג F מוריד את הפיתיון, ושוב F כשהחכה מתכופפת' };
  if (s && s.rental) return { board: true, text: 'עלה על הסירה ששכרת, ליד הסקיפר', help: 'הסירה קשורה בקצה המזח. פשוט הולכים אליה, ויוסף עולה' };
  return { rent: true, text: 'שכור סירה עם סקיפר, במזח המרינה (F)', help: 'בקצה המזח קשורה "שחף". F לידה, בוחרים שעות, ואז הולכים אל הסירה' };
}
const spotFor = (st, E, water) => { const L = current.life, p = E.pos(); if (!st.sp || st.spW !== water) { st.spW = water; st.sp = L ? L.spotFor(water, p) : null; } return st.sp && { x: st.sp.x, z: st.sp.z, radius: 8, label: 'עמדת דיג' }; };
const fish_catch = {
  events: () => ['fishing:landed'],
  enter(M, s, st, E) {
    st.n = 0; st.done = false; st.kg = 0; st.t = 0;
    if (s.water === 'sea' && s.ease) E.api('fishing').easeLicence('FISH-OFF', s.ease); // לכל היותר עוד ease דגים עד הרישיון
    const L = current.life;
    st.tg = L ? L.spotFor(s.water, E.pos()) : null;
    if (s.spots) { const F = E.api('fishing'), q = F && F.spots().find((x) => x.id.startsWith(s.spots)); if (q) st.tg = q; } // רק במקום מסוים (אגם הצפון: 'north_')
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
    if (s.water && (e.water || L.waterOf(e.spot, e.id)) !== s.water) { E.notify(`צריך דג ${WATER[s.water]}`, { ms: 3000 }); return; }
    if (s.hours) { const h = L.tod(); if (h < s.hours[0] || h >= s.hours[1]) { E.notify(`צריך לתפוס בין ${s.hours[0]}:00 ל-${s.hours[1]}:00`, { ms: 3500 }); return; } }
    if (s.spots && !String((e.spot && e.spot.id) || e.spot || '').startsWith(s.spots)) { E.notify(s.spotsText || 'צריך לדוג במקום המסומן', { ms: 3000 }); return; }
    st.n += 1;
    if (st.n >= (s.count || 1)) st.done = true;
    E.stepChanged(M);
  },
  target(M, s, st, E) {
    if (s.water === 'sea') { const q = seaNow(E); if (!q || q.at) return null; return q.need ? spotFor(st, E, q.need) : { ...RENT, radius: 5 }; }
    return st.tg ? { x: st.tg.x, z: st.tg.z, radius: 8, label: 'עמדת דיג' } : null;
  },
  help(M, s, st, E) {
    if (s.water === 'sea') { const q = seaNow(E); return q ? q.help : ''; }
    return 'בעמדה: F מתחיל לדוג. מחזיקים F ועוזבים כדי להטיל, וכשהמצוף שוקע לוחצים F';
  },
  objective(M, s, st, E) {
    if (s.water === 'sea') { const q = seaNow(E); if (q) return q.text; }
    if (s.hours && current.life) { const h = current.life.tod(); if (h < s.hours[0] || h >= s.hours[1]) return `הדג הזה עולה רק ב-${s.hours[0]}:00–${s.hours[1]}:00 — חזור אז לבריכה`; }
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
  objective(M, s, st, E) {
    // מכרו את הדגים בדרך — השלב לא יכול להיגמר בלי לדוג עוד
    if (!st.given && current.life && current.life.keepKg() < s.kg - 1e-6) return `תפוס עוד דגים לצידנית (${current.life.keepKg().toFixed(1)}/${s.kg} ק״ג)`;
    return fish_give.near(s, st, E) && !st.given ? `F — ${s.objective}` : s.objective;
  },
  help: (M, s) => (current.life && current.life.keepKg() < s.kg - 1e-6 ? 'דגים מכל עמדת דיג: הבריכה בפארק, הטיילת או המזחים. שומרים בצידנית ולא מוכרים' : ''),
};

// (r8-clear) אחרי הדג עוד עומדים על הסירה בלב ים: קודם חוזרים למעגן. בלי זה נכתב "סע אל נסים", בלי איך
const atSea = (E) => { try { const q = E.api('fishing').sea(); return (q && q.snapshot().at) || null; } catch { return null; } };
const HOME = { ride: 'הסירה בדרך — F מדלג אל הנקודה', home: 'הסקיפר מחזיר אותך למרינה — F לדלג', done: 'רד מהסירה אל המזח, בהליכה', berth: 'F, ואז "לרדת מהסירה"', land: 'F, ואז "חזרה למרינה"', ashore: 'יורדים אל המזח' };
const seaWatch = (M, st, E) => { const at = atSea(E); if (at !== (st.sea || null)) { st.sea = at; if (at) st.req = null; else delete st.req; M.dirty = true; } return at; };
const back = {
  enter: (M, s, st, E) => { seaWatch(M, st, E); },
  tick: (M, s, st, E) => (seaWatch(M, st, E) ? 'wait' : null),
  objective: (M, s, st, E) => { const at = st.sea && atSea(E); return at ? HOME[at] || 'E — חזור למרינה עם הסקיפר' : null; },
  target: (M, s, st) => (st.sea ? false : null),
  help: (M, s, st) => (!st.sea ? '' : st.sea === 'done' ? 'הולכים אל דופן הסירה שליד המזח, ויורדים בלי מקש' : 'E פותח את השאלה "לאן עכשיו?". בוחרים "חזרה למרינה", ו-F מדלג על ההפלגה'),
};
export const HOOKS = { 'ss_fish_nissim.s5': back };
export const HANDLERS = { fish_catch, fish_give };

// הסימן של 'הדג של הבוקר': ספסל עם לוחית ודלי מים ליד הבריכה (world: { code: 'fish_bench' })
registerMark('fish_bench', {
  on(E, w, at) {
    const g = new THREE.Group(); g.name = 'fish-bench';
    const world = E.api('world');
    g.position.set(at.x, (world && world.heightAt(at.x, at.z)) || 0, at.z);
    const wood = '#8a5f38', iron = '#2a2f35';
    for (let i = 0; i < 3; i++) box(g, 1.7, 0.05, 0.12, wood, 0, 0.46, -0.13 + i * 0.14);
    for (let i = 0; i < 2; i++) box(g, 1.7, 0.12, 0.04, wood, 0, 0.68 + i * 0.16, -0.24);
    for (const s of [-1, 1]) { box(g, 0.07, 0.46, 0.46, iron, s * 0.76, 0.23, -0.02); box(g, 0.07, 0.55, 0.05, iron, s * 0.76, 0.72, -0.24); }
    const plate = signBoard(['הדג של הבוקר', 'כאן מחזירים אותו למים'], 0.7, 0.2, { bg: '#b98f37', frame: '#6f5320', ink: '#2b1d08', ink2: '#2b1d08' });
    plate.position.set(0, 0.76, -0.215); g.add(plate);
    const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.3, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#8d9aa4', side: THREE.DoubleSide }));
    pail.userData.ownMat = true; pail.position.set(1.1, 0.15, 0.1); g.add(pail);
    box(g, 0.27, 0.02, 0.27, '#4fa8cc', 1.1, 0.24, 0.1);
    const R = E.api('render'); if (R && R.add) R.add(g);
    return { g };
  },
  off(E, w, h) { if (h && h.g) disposeTree(h.g); },
});

// "חזור עם סבא אל הבריכה": סבא פנחס באמת הולך עם יוסף (world: { code: 'fish_saba_walk', steps }). נעצר לידו, ולא נכנס בו.
// follow (npc) נקרא בכל צעד של 1/60; בזמן שיחה הדמויות שייכות לשיחה, והמעקב מתחדש אחריה
const SABA = 'ss_fish_saba';
registerMark('fish_saba_walk', {
  on: () => ({ fn: null }),
  tick(E, w, h, dt, me) {
    const N = REAL.npcOf(E); let g = N && N.get(SABA);
    if (!N || (N.conversing && N.conversing())) { h.fn = null; return; }
    if (!g || Math.hypot(g.x - me.x, g.z - me.z) > 45) { // אחרי טעינה, או כשיוסף התרחק מהר
      const a = me.heading || 0, q = { x: me.x - Math.sin(a) * 3, z: me.z + Math.cos(a) * 3, heading: a, look: N.lookOf(SABA) };
      if (g) N.despawn(SABA);
      if (!q.look || !N.spawn(SABA, q)) return;
      g = N.get(SABA); h.fn = null;
    }
    if (h.fn) return;
    let x = g.x, z = g.z, a = g.heading || 0, go = false;
    h.fn = () => {
      const p = E.pos(), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      go = d > (go ? 1.9 : 2.8);
      if (!go) return { x, z, heading: d > 0.3 ? Math.atan2(dx, -dz) : a, state: 'stand' };
      const v = d > 9 ? 3.6 : d > 4 ? 2.2 : 1.35;
      x += (dx / d) * v / 60; z += (dz / d) * v / 60; a = Math.atan2(dx, -dz);
      return { x, z, heading: a, state: 'walk', speed: v };
    };
    N.follow(SABA, h.fn);
  },
  off(E) { const N = REAL.npcOf(E); if (N && N.get(SABA)) N.follow(SABA, null); },
});
