// חיות החווה (r8-herd) — המערכת: מי יש, מה מחכה לטיפול, ומה עושים ב-F: להאכיל, להשקות, לאסוף ביצים, לחלוב, לגזוז ולהבריש; לקנות חיות ועגלה (cards), ומה מחכה לטיפול (todo).
// הכללים — herd_rules.js; ההתנהגות והציור — herd_sim.js; התנועות והכלים — herd_props.js; המכלאות — site_pens.js.
// מהמשחק הקודם (074zz_animals34.js): ההרכב — 5 תרנגולות ותרנגול, סוס, 3 כבשים ו-2 עזים; כאן קצת יותר, ובתלת־ממד.
import * as THREE from 'three';
import { FARM as F, PENS, farmL, farmW, inFarm } from '../../shared/farm.js';
import { createHerdSim, KIND_IDS, KINDS } from './herd_sim.js';
import { createHerdRules, ANIMALS, GIVES, PEN_OF, PEN_IDS, PULLS } from './herd_rules.js';
import { createHerdPhoto } from './herd_photo.js';
import { createCart, CART_PRICE } from './herd_cart.js';
import { createSteeds } from './horse_ride.js';
import { createParrot } from './parrot.js';
import { propGeo, POSES, LIVE, HAND } from './herd_props.js';
import { NESTS } from './site_pens.js';
import { dog } from '../animals/beasts.js';
import { PET_LOOKS, PET_NAMES, breedOf } from '../animals/pet.js';
import { BREEDS } from '../animals/dogs.js';

export const NAMES = {
  cow: ['כתומה', 'שוקולד', 'כתמים', 'דובשנית', 'חומה', 'ענבר'], sheep: ['צמרית', 'ענן', 'פתית', 'כרובית', 'לבנה', 'שמיכה', 'קצפת', 'בונבון'], goat: ['קופצנית', 'זקנקן', 'שובבה', 'כוכבית', 'גבינה', 'קרנית'],
  horse: ['ברק', 'סופה', 'רעם', 'דבש'], draft: ['ענק', 'אלון'], donkey: ['פלפל', 'קינמון', 'אגוז', 'אפור'], hen: ['נקודה', 'זהבה', 'פזיזה', 'חומית', 'גרגיר', 'מנומרת', 'ציפי', 'נוצה', 'שקדיה', 'כרבולת', 'פעמונית', 'ביצית', 'קמח', 'תירסית'], rooster: ['השכם'], duck: ['טבולה', 'לבן', 'שלולית', 'אדווה', 'טיפה', 'אגם', 'קשקש', 'נוצץ'],
};
const VOICE = { cow: 'moo', sheep: 'baa', goat: 'baa', horse: 'neigh', draft: 'neigh', donkey: 'bray', hen: 'cluck', rooster: 'crow', duck: 'quack' };
const DOG_PRICE = 350, WAKE = 160, CAP = { low: 6, medium: 8, high: 9 };
// מה עושים: משך (שנ'), תנוחה, כלי, חלקיקים, צליל
const DO = {
  food: { sec: 2.6, pose: 'fork', prop: 'fork', fx: 'harvest', text: 'ממלאים את האבוס' }, grain: { sec: 2.4, pose: 'scatter', prop: 'grain', fx: 'sow', text: 'מפזרים גרגירים' }, water: { sec: 2.2, pose: 'pour', prop: 'water', fx: 'water', text: 'ממלאים מים' },
  eggs: { sec: 2.8, pose: 'gather', prop: 'basket', text: 'אוספים ביצים' }, milk: { sec: 4.2, pose: 'milk', prop: 'pail', fx: 'milk', text: 'חולבים' }, shear: { sec: 4.4, pose: 'shear', prop: 'shears', fx: 'wool', text: 'גוזזים' }, brush: { sec: 3.4, pose: 'brush', prop: 'brush', fx: 'plow', text: 'מברישים' },
};
// איפה עומדים ליד החיה: לאורך הגוף (קדימה +), וכמה מהמרכז הצידה
const SIDE = { cow: [-0.42, 0.66], goat: [-0.22, 0.56], sheep: [0, 0.6], horse: [0.05, 0.82], draft: [0.05, 0.92], donkey: [0.02, 0.74] }, BACK = { horse: 1.32, draft: 1.42, donkey: 1.0 };
const PEN_NAME = { cows: 'הפרות', sheep: 'הכבשים והעיזים', horses: 'הסוסים והחמורים', hens: 'התרנגולות', ducks: 'הברווזים' };
const seg = (u, v, cu, cv, w) => Math.hypot(Math.max(0, Math.abs(u - cu) - w), v - cv);

/** o: { ctx, call, P (המקום של השחקן, מתעדכן), site(), quality(), fx, propMat, bag(id, n), goods, toast, sound, prompt } */
export function createHerd({ ctx, call, P, site, quality, fx, propMat, bag, good, toast, sound, prompt }) {
  const rules = createHerdRules(), ground = (x, z) => { const y = call('world', 'heightAt', x, z); return Number.isFinite(y) ? y : 0; };
  const at = (u, v) => ({ x: F.x + u * F.ca + v * F.sa, z: F.z - u * F.sa + v * F.ca });
  const say = (k, a, volume = 0.45) => { if (VOICE[k]) sound(VOICE[k], { ...at(a.u, a.v), y: a.y + 1, volume }); };
  const sim = createHerdSim({ ground, sound: (k, a) => say(k, a, k === 'hen' || k === 'duck' ? 0.3 : 0.4) });
  for (const k of KIND_IDS) sim.buildKind(k); // במסך הטעינה
  const me = { u: 0, v: 0, h: 0, foot: true, speed: 0, hl: 2 };
  let t = 0, near = false, ready = false, W = null, dirty = true, fxT = 0;
  // הציור — מתוך renderer.render (כמו הצמחים): לפי המצלמה שמצוירת באמת, גם כשסרטון או מצב צילום מזיזים אותה אחרינו
  const base = sim.group.updateMatrixWorld.bind(sim.group);
  sim.group.updateMatrixWorld = (force) => { const cam = near && ready && call('render', 'camera'); if (cam) { const q = quality(); sim.draw(t, cam, q === 'low' ? 0.8 : 1, (CAP[q] || 6) - (W && W.prop ? 1 : 0) - (cart.mesh.visible ? 1 : 0) - (bird.mesh.visible ? 1 : 0)); } base(force); };
  const isNight = () => { const h = ctx.clock.tod; return h < 6.2 || h >= 19.6; };
  const nameOf = (a) => a.nm || NAMES[a.kind][a.i] || ANIMALS[a.kind].name, lookOf = (a) => (Number.isInteger(a.look) ? a.look : a.i);
  const enlist = (a) => sim.add(a.kind, { id: a.id, name: nameOf(a), look: lookOf(a), seed: (a.i * 0.377 + a.kind.length * 0.131) % 1, shorn: rules.shorn(a) });
  const sync = () => { stop(); sim.clear(); for (const a of rules.S.list) if (!a.out) enlist(a); dirty = true; }; // סוס שיצא לרכיבה — horse_ride.js

  // ---------- קנייה: חיות ועגלה, עם צילום של הדגם עצמו ----------
  const ABOUT = { cow: 'רועה באחו ונותנת חלב', sheep: 'צמר לגיזה, והוא גדל שוב', goat: 'חלב עיזים, וקפיצות', horse: 'מושך את העגלה מהר, ואוהב הברשה', draft: 'גדול וחזק, עם רגליים לבנות ושעירות. מושך את העגלה', donkey: 'שקט וחזק, מושך את העגלה', hen: 'מטילה ביצים בקן', duck: 'שוחה בבריכה ובא לגרגירים' };
  function cards(buy) {
    const L = []; for (const k of KIND_IDS) { if (k === 'rooster') continue; const A = ANIMALS[k], n = rules.of(k).length, free = rules.room(k);
      L.push({ item: { name: A.name, group: 'חיות לחווה', price: A.price, count: n, say: ABOUT[k], note: free ? `יש מקום לעוד ${free}` : '', state: free ? undefined : 'המכלאה מלאה', verb: free ? 'לקנות' : 'אין מקום לעוד', art: { draw: (cv) => photo.draw(k, Math.min(n, A.max - 1), cv) } },
        run: () => { if (!rules.room(k)) { toast('המכלאה מלאה', 'warn'); return; } if (!buy(A.price, 'farm:animal')) return; const a = rules.add(k); enlist(a); dirty = true; toast(`${A.name} בשם ${nameOf(a)} כבר ב${PENS[PEN_OF[k]].name === 'הלול' ? 'לול' : 'מכלאה'}`, 'ok'); ctx.emit('farm:animal', { kind: k, id: a.id }); if (k === 'horse' || k === 'draft') { dress(a); return 'stay'; } } }); }
    const D = call('animals', 'pet'); // הכלב של יוסף (animals/pet.js): הולך איתו, יושב ברכב ומחכה בבית
    if (D) L.push({ item: { name: 'כלב', group: 'כלב לבית', price: DOG_PRICE, say: 'הולך עם יוסף, יושב איתו ברכב, ומחכה במלונה ליד הבית', note: 'כולל מלונה, קערות וקולר', state: D.own ? D.name + ' כבר שלך' : undefined, verb: D.own ? 'כבר אומץ' : 'לאמץ', art: { draw: (cv) => photo.draw('dog', D.own ? D.look : 0, cv) } },
      run: () => { if (call('animals', 'pet').own || !buy(DOG_PRICE, 'farm:dog')) return; call('animals', 'pet', 'adopt'); dressDog(); return 'stay'; } });
    L.push({ item: { name: 'עגלה', group: 'חיות לחווה', price: CART_PRICE, say: 'רותמים חיה אחת — סוס, סוס עבודה או חמור — ויוצאים לסיבוב בחווה', note: 'עומדת ליד חצר הסוסים', state: cart.C.owned ? 'כבר שלך' : undefined, verb: cart.C.owned ? 'עומדת ליד האורווה' : 'לקנות', art: { draw: (cv) => photo.draw('cart', 0, cv) } },
      run: () => { if (cart.C.owned) return; if (!buy(CART_PRICE, 'farm:cart')) return; cart.own(true); rules.S.cart = true; toast('העגלה מחכה ליד חצר הסוסים. F לידה — לרתום', 'ok'); ctx.emit('farm:cart', { what: 'bought' }); } });
    return L;
  }
  // סוס חדש: בוחרים צבע ואז שם, במסך עם תמונות. מי שיוצא בלי לבחור מקבל את מה שמסומן ראשון
  const COLORS = { horse: ['חום', 'זהוב', 'שחור', 'לבן', 'אפור', 'ערמוני'], draft: ['חום כהה', 'שחור', 'ערמוני', 'אפור'] }, CALL = ['ברק', 'סופה', 'רעם', 'דבש', 'רוח', 'כוכב', 'שקד', 'נחשול', 'אביב', 'שמש']; let menu = null, mn = 0;
  function dress(a) {
    menu = { id: 'farm-horse:' + ++mn, run: (i) => { a.look = i; const s = sim.byId.get(a.id); if (s) { s.look = i; sim.relook(a.kind); } naming(a); } };
    call('ui', 'choice', menu.id, 'איזה צבע?', COLORS[a.kind].map((c, i) => ({ id: i, label: c, item: { name: c, verb: 'לבחור', art: { draw: (cv) => photo.draw(a.kind, i, cv) } } })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'side' });
  }
  const dogGeo = {}; // הדגמים לכרטיסים בחנות, גזע אחד בכל פעם שמצלמים
  function dressDog() {
    menu = { id: 'farm-horse:' + ++mn, run: (i) => { call('animals', 'pet', 'dress', i); menu = { id: 'farm-horse:' + ++mn, run: (j) => { call('animals', 'pet', 'dress', null, PET_NAMES[j]); toast(`${PET_NAMES[j]} בא איתך. F לידו — ללטף`, 'ok'); } }; call('ui', 'choice', menu.id, 'איך קוראים לו?', PET_NAMES.map((c, q) => ({ id: q, label: c, item: { name: c, verb: 'לבחור', art: { draw: (cv) => photo.draw('dog', i, cv) } } })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'side' }); } };
    call('ui', 'choice', menu.id, 'איזה כלב?', PET_LOOKS.map((c, i) => ({ id: i, label: c, item: { name: c, verb: 'לבחור', art: { draw: (cv) => photo.draw('dog', i, cv) } } })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'side' });
  }
  function naming(a) {
    const used = new Set(rules.of('horse').concat(rules.of('draft')).filter((q) => q !== a).map(nameOf)), L = CALL.filter((q) => !used.has(q)).slice(0, 8);
    menu = { id: 'farm-horse:' + ++mn, run: (i) => { a.nm = L[i]; const s = sim.byId.get(a.id); if (s) s.name = a.nm; toast(`${a.nm} מחכה לך באורווה. E לידו — לעלות לרכיבה`, 'ok'); } };
    call('ui', 'choice', menu.id, 'איך קוראים לו?', L.map((c, i) => ({ id: i, label: c, item: { name: c, verb: 'לבחור', art: { draw: (cv) => photo.draw(a.kind, lookOf(a), cv) } } })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'side' });
  }
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const m = menu; menu = null; if (e.choice >= 0) m.run(e.choice); });
  const PLACE = { hens: [12, 149.5], sheep: [31.4, 164], cows: [-34, 149], horses: [18, 169.4], ducks: [33.4, 189] }, WHAT = { eggs: 'ביצים לאסוף', milk: 'מחכות לחליבה', shear: 'מחכות לגז', food: 'האבוס כמעט ריק', water: 'המים כמעט נגמרו', brush: 'מחכים להברשה' };
  /** לאפליקציה: [{ id, title, sub, what, x, z }] */
  const todo = () => rules.todo().map((q) => { const [x, z] = farmW(...PLACE[q.pen]), ring = q.pen === 'hens' || q.pen === 'ducks', milk = q.what === 'milk' && [...new Set(rules.S.list.filter((a) => GIVES[a.kind] && GIVES[a.kind].act === 'milk' && rules.ready(a)).map((a) => a.kind))];  return { id: q.pen + ':' + q.what, what: q.what, pen: q.pen, title: !milk ? PEN_NAME[q.pen] : milk.length > 1 ? 'הפרות והעיזים' : milk[0] === 'goat' ? 'העיזים' : 'הפרות', sub: q.what === 'food' && ring ? 'מחכים לגרגירים' : (q.what === 'food' || q.what === 'water' ? '' : q.n + ' ') + WHAT[q.what], x, z }; });

  // ---------- מה יש ליד השחקן ----------
  let held = null; // החיה שההודעה מדברת עליה: לא מתחלפת כשחברה שלה מתקרבת בכמה סנטימטרים
  function target() {
    if (!P.foot) return null; const u = P.u, v = P.v, S = rules.S.pens;
    const N = PENS.hens.nests, ne = seg(u, v, N[0] + (NESTS - 1) * 0.31, N[1], NESTS * 0.31);
    if (ne < 1.7 && rules.eggs()) return { what: 'eggs', pen: 'hens' };
    if (cart.nearCart()) return { cart: true };
    let feed = null;
    for (const pen of PEN_IDS) {
      const Q = PENS[pen];
      if (pen === 'ducks') { const d = (Math.hypot((u - Q.u) / Q.ru, (v - Q.v) / Q.rv) - 1) * 7.4; if (d < 4) feed = { what: 'food', pen }; continue; }
      const ring = pen === 'hens', f = ring ? Math.hypot(u - Q.feeder[0], v - Q.feeder[1]) - 0.4 : seg(u, v, Q.rack[0], Q.rack[1], 1.5) - 0.5, w = ring ? Math.hypot(u - Q.trough[0], v - Q.trough[1]) - 0.3 : seg(u, v, Q.trough[0], Q.trough[1], 1.6) - 0.4;
      if (f < 1.8) feed = { what: 'food', pen }; else if (w < 1.8) feed = { what: 'water', pen };
    }
    if (feed && S[feed.pen][feed.what] < 0.85) return feed;
    // החיה הקרובה: קודם מי שיש לה מה לתת
    const act = (s) => { const a = byId(s.id); return a && (GIVES[a.kind] && a.kind !== 'hen' ? rules.ready(a) : PULLS[a.kind] && !rules.brushed(a)); };
    const h = held && sim.nearest((q) => q.id === held && q.k !== 'hen' && q.k !== 'rooster' && q.k !== 'duck' && act(q), u, v, 2.5); if (h) return { animal: byId(h.id), s: h };
    const s = sim.nearest((q) => q.k !== 'hen' && q.k !== 'rooster' && q.k !== 'duck' && act(q), u, v, 2.3) || sim.nearest(() => true, u, v, 1.9);
    held = s ? s.id : null; if (s) return { animal: byId(s.id), s };
    return feed || (ne < 1.7 ? { what: 'eggs', pen: 'hens' } : null);
  }
  const byId = (id) => rules.S.list.find((a) => a.id === id) || null;
  const pct = (x) => Math.round(x * 100) + '%';
  function describe(q) {
    if (q.cart) return cart.describe();
    if (q.what === 'eggs') { const n = rules.eggs(); return n ? { keys: ['F'], text: 'לאסוף ביצים', sub: `${n} ביצים בקנים`, act: () => start('eggs', q) } : { keys: [], text: 'הקנים ריקים', sub: 'התרנגולות עוד מטילות' }; }
    if (q.what) { const v = rules.S.pens[q.pen][q.what], food = q.what === 'food'; return v < 0.85 ? { keys: ['F'], text: (food ? 'להאכיל את ' : 'להשקות את ') + PEN_NAME[q.pen], sub: `${food ? 'אוכל' : 'מים'}: ${pct(v)} · מי שאכל ושתה נותן יותר`, act: () => start(food ? (q.pen === 'hens' || q.pen === 'ducks' ? 'grain' : 'food') : 'water', q) } : { keys: [], text: food ? 'יש להם מספיק אוכל' : 'יש להם מספיק מים', sub: `${PEN_NAME[q.pen]} · ${pct(v)}` }; }
    const a = q.animal, g = GIVES[a.kind], who = `${ANIMALS[a.kind].name}: ${nameOf(a)}`;
    if (PULLS[a.kind]) return rules.brushed(a) ? (a.kind === 'horse' ? { keys: ['E'], text: 'לעלות על ' + nameOf(a), sub: 'מוברש ומבריק' } : { keys: [], text: who, sub: 'מוברש ומרוצה' }) : { keys: ['F'], text: 'להבריש את ' + nameOf(a), sub: a.kind === 'horse' ? 'או E — לעלות לרכיבה' : a.kind === 'draft' ? 'סוס מוברש מושך את העגלה מהר יותר' : 'חמור מוברש מושך את העגלה מהר יותר', act: () => start('brush', q) };
    if (!g || a.kind === 'hen') return { keys: [], text: who, sub: a.kind === 'hen' ? 'את הביצים אוספים מהקנים' : a.kind === 'duck' ? 'אוהב גרגירים ליד המים' : 'מעיר את כל החווה בבוקר' };
    if (rules.ready(a)) { const n = rules.units(a); return { keys: ['F'], text: (g.act === 'shear' ? 'לגזוז את ' : 'לחלוב את ') + nameOf(a), sub: `${n} × ${good(g.good).unit}`, act: () => start(g.act, q) }; }
    const p = rules.S.pens[PEN_OF[a.kind]]; return { keys: [], text: who, sub: `${good(g.good).name} בעוד ${rules.left(a)} שנ׳${p.food < 0.05 ? ' · רעבה: תיתן פחות' : p.water < 0.05 ? ' · צמאה: תיתן פחות' : ''}` };
  }

  // ---------- העבודה ----------
  const props = new Map();
  function propOf(kind) { let g = props.get(kind); if (!g) { g = new THREE.Group(); const m = new THREE.Mesh(propGeo(kind), propMat); m.castShadow = false; m.receiveShadow = true; m.userData.shadow = false; m.userData.tcShadowSet = true; g.add(m); g.name = 'farm-prop-' + kind; props.set(kind, g); } return g; }
  function start(kind, q) {
    if (W) return false; const D = DO[kind]; let u = P.u, v = P.v, tu, tv; W = { kind, D, q, t: 0, go: 0, dur: D.sec, prop: propOf(D.prop), v0: q.what && q.what !== 'eggs' ? rules.S.pens[q.pen][q.what] : 0, n: kind === 'eggs' ? readyHens() : 0 };
    if (q.animal) {
      const s = q.s, [al, off] = SIDE[s.k], fu = Math.sin(s.h), fv = Math.cos(s.h), ru = fv, rv = -fu, sd = (P.u - s.u) * ru + (P.v - s.v) * rv >= 0 ? 1 : -1; sim.hold(s, kind === 'brush' ? 'look' : 'still'); s.m = Math.min(s.m, 0.6);
      tu = s.u + fu * al * s.size; tv = s.v + fv * al * s.size; u = tu + ru * sd * off * s.size; v = tv + rv * sd * off * s.size; LIVE.hi = (BACK[s.k] || 1) * s.size; if (kind !== 'milk') say(s.k, s, 0.3);
    } else if (kind === 'eggs') { const N = PENS.hens.nests; u = Math.max(N[0] + 0.3, Math.min(N[0] + NESTS * 0.62 - 0.9, u)); v = N[1] - 0.92; tu = u; tv = N[1]; }
    else { const Q = PENS[q.pen], c = q.pen === 'ducks' ? [Q.u, Q.v] : q.what === 'water' ? Q.trough : Q.rack || Q.feeder, w = q.pen === 'hens' || q.pen === 'ducks' ? 0 : 1.2; tu = Math.max(c[0] - w, Math.min(c[0] + w, u)); tv = c[1]; }
    const [x, z] = farmW(u, v), [ax, az] = farmW(tu, tv); W.x = x; W.z = z; W.ax = ax; W.az = az; W.u = tu; W.v = tv; W.h = Math.atan2(ax - x, -(az - z));
    call('player', 'guide', { x, z, heading: W.h }); prompt({ keys: [], text: D.text + '…', sub: '', small: true }); return true;
  }
  const readyHens = () => rules.S.list.filter((a) => a.kind === 'hen' && rules.ready(a)).length;
  function stop(msg) { if (!W) return; const w = W; W = null; if (w.q.s) sim.free(w.q.s); call('player', 'guide', null); call('player', 'setAction', null, { prop: null }); dirty = true; if (msg) toast(msg, 'info'); }
  function step(dt) {
    const w = W, D = w.D, inp = ctx.input; if (!w) return;
    if (!w.on) { // הולכים למקום ופונים
      w.go += dt; if (!P.foot) { stop(); return; } if (call('player', 'guiding') && w.go < 1.9) return;
      w.on = true; const pose = POSES[D.pose]; call('player', 'setAction', 'custom', { prop: w.prop, pose: (p, e, T) => { pose(p, e, T); const g = w.prop, m = g.children[0]; m.position.set(HAND.x - g.position.x, HAND.y - g.position.y, HAND.z - g.position.z); m.rotation.set(D.pose === 'pour' ? -0.85 * Math.min(1, LIVE.u * 4) : 0, 0, 0); } });
      ctx.emit('farm:care', { what: w.kind, start: true }); if (w.kind === 'water') sound('pour', { volume: 0.4 }); return;
    }
    if (!P.foot || Math.hypot(P.x - w.x, P.z - w.z) > 1.8 || (w.t > 0.25 && (inp.pressed('up') || inp.pressed('down') || inp.pressed('left') || inp.pressed('right')))) { stop('הפסקת באמצע — אפשר להתחיל שוב'); return; }
    w.t += dt; const u = Math.min(1, w.t / w.dur), S = site(), st = S && S.stock; LIVE.u = u;
    if (D.fx && (fxT += dt) > 0.07) { fxT = 0; const s = w.q.s, y = s ? s.y : ground(w.ax, w.az), h = { food: 1.3, grain: 0.7, water: 0.75, milk: 0.5, shear: 0.75, brush: LIVE.hi }[w.kind], spread = { food: 0.5, grain: 0.7, water: 0.12, milk: 0.04, shear: 0.3, brush: 0.25 }[w.kind]; const k = w.kind === 'grain' ? 0.35 : 1; fx.emit(D.fx, P.x + (w.ax - P.x) * k, y + h, P.z + (w.az - P.z) * k, spread, spread, w.kind === 'milk' ? 2 : 3, y); }
    if (st) { if (w.kind === 'food') st.set('hay:' + w.q.pen, w.v0 + (1 - w.v0) * u); else if (w.kind === 'water' && w.q.pen !== 'hens') st.set('water:' + w.q.pen, w.v0 + (1 - w.v0) * u); else if (w.kind === 'eggs') for (let i = 0; i < NESTS; i++) st.set('egg:' + i, i < Math.round(Math.min(NESTS, w.n) * (1 - u)) ? 1 : 0); }
    if (w.kind === 'shear' && u > 0.55 && !w.q.s.shorn) sim.setShorn(w.q.s.id, true);
    prompt({ keys: [], text: D.text + '…', sub: pct(u), small: true });
    if (u >= 1) finish();
  }
  function finish() {
    const w = W, q = w.q, a = q.animal; let msg = '', got = null;
    if (w.kind === 'eggs') { const n = rules.takeEggs(); got = ['egg', n]; msg = `אספת ${n} ביצים`; sound('pop'); }
    else if (w.kind === 'milk') { const n = rules.take(a), g = GIVES[a.kind].good; rules.S.n.milk += n; got = [g, n]; msg = `${nameOf(a)} נתנה ${n} × ${good(g).unit}`; }
    else if (w.kind === 'shear') { const n = rules.take(a); a.cut = true; rules.S.n.wool += n; got = ['wool', n]; msg = `${n} × ${good('wool').unit} מ${nameOf(a)}. הצמר יגדל בחזרה`; }
    else if (w.kind === 'brush') { a.brush = rules.S.clock; rules.S.n.brushed++; msg = a.kind === 'horse' ? `${nameOf(a)} מבריק, וימשוך מהר יותר` : `${nameOf(a)} מרוצה, וימשוך מהר יותר`; say(a.kind, q.s, 0.4); }
    else { rules.fill(q.pen, q.what); sim.feast(q.pen, q.what, w.u, w.v); msg = q.what === 'food' ? (q.pen === 'hens' || q.pen === 'ducks' ? 'פיזרת גרגירים, וכולם באים לאכול' : 'האבוס מלא, וכולם באים לאכול') : 'המים מלאים, וכולם באים לשתות'; }
    if (got && got[1]) bag(got[0], got[1]); const n = got && got[1]; stop(); toast(msg, 'ok'); ctx.emit('farm:care', { what: w.kind, pen: q.pen || (a && PEN_OF[a.kind]), id: a ? a.id : null, good: got && got[0], n: n || 0, done: true });
  }

  // ---------- פריים ----------
  // השער נפתח אל הצד השני של מי שבא (‎+1 פנימה, ‎-1 החוצה), עד שהוא נשען על הגדר — כך לא עוברים דרכו; לעגלה ולסוס — מרחוק יותר
  const gate = (g, S, dt) => { const near = Math.hypot(me.u - g.u, me.v - g.w) < g.r + (me.foot ? 0 : 1 + (me.hl || 0) + Math.min(3, me.speed * 0.6)), v = S.stock.value(g.id), k = Math.abs(v) < 0.02 ? 0 : Math.sign(v), to = near ? k || ((g.n ? me.v - g.w : me.u - g.u) < 0 ? 1 : -1) : 0; if (v !== to) S.stock.set(g.id, v < to ? Math.min(to, v + dt * (near ? 2.4 : 1.4)) : Math.max(to, v - dt * (near ? 2.4 : 1.4))); };
  function levels(S) { const st = S.stock, w = W && W.on ? W : null; for (const p of ['cows', 'sheep', 'horses']) { if (!(w && w.kind === 'food' && w.q.pen === p)) st.set('hay:' + p, rules.S.pens[p].food); if (!(w && w.kind === 'water' && w.q.pen === p)) st.set('water:' + p, rules.S.pens[p].water); } if (!(w && w.kind === 'eggs')) { const n = readyHens(); for (let i = 0; i < NESTS; i++) st.set('egg:' + i, i < n ? 1 : 0); } }
  function sense() { me.u = P.u; me.v = P.v; me.foot = P.foot; me.speed = Math.abs(P.speed || 0); me.h = Math.PI - (P.heading + F.a); me.hl = 2.2; } // heading 0 = צפון (‎-v), עם השעון
  // השעון של החיות מתקדם פעמיים בשנייה (גם רחוק מהחווה)
  let gopen = true, late = 0; const flush = () => { if (late > 0) rules.tick(late); late = 0; };
  let lvT = 1;
  sync();
  const self = { sim, rules, nameOf, lookOf, back(a) { if (!sim.byId.get(a.id)) enlist(a); dirty = true; } }, photo = createHerdPhoto({ call, geoOf: (k, look) => { if (k !== 'dog') return sim.geo(k); const b = breedOf(look) || 'dog'; return dogGeo[b] || (dogGeo[b] = (BREEDS[b] || dog)()); }, cart: () => ({ geo: cart.geo(), mat: propMat }), warn: (m) => ctx.warn(m) });
  const cart = createCart({ ctx, call, herd: self, mat: propMat, P, site, prompt, toast, sound, photo });
  const bird = createParrot({ call, P, ground, todo: () => rules.todo(), sound });
  const steeds = createSteeds({ ctx, call, herd: self, P, toast, sound });
  return {
    sim, rules, cart, steeds, bird, photo, cards, todo, target, describe, start, step, stop, sync, nameOf, busy: () => !!W, work: () => (W ? { kind: W.kind, u: W.t / W.dur, on: !!W.on } : null),
    tick(sec) { if ((late += sec) >= 0.5) flush(); },
    frame(dt, cam) {
      cart.frame(dt, near && ready, quality() === 'low' ? 130 : 200);
      near = inFarm(P.x, P.z, WAKE) || inFarm(cam.position.x, cam.position.z, WAKE); sim.wake(near, isNight()); bird.frame(dt, near && ready); if (!near) return;
      t += dt; if (cart.riding()) cart.sense(me); else sense(); { const q = farmL(cam.position.x, cam.position.z); sim.focus(q[0], q[1], me.u, me.v); } sim.step(dt, me); const S = site(); ready = !!(S && S.ready);
      if (S && S.stock) { if (!sim.idle || gopen) { gopen = false; for (const g of S.stock.gates) { gate(g, S, dt); if (S.stock.value(g.id) !== 0) gopen = true; } } if ((lvT += dt) > 0.5 || dirty) { lvT = 0; dirty = false; levels(S); for (const a of rules.S.list) if (a.kind === 'sheep' && !W) sim.setShorn(a.id, rules.shorn(a)); } }
      if (!ready) sim.group.visible = false; // בלי מכלאות אין חיות
    },
    save: () => { flush(); steeds.mark(); return rules.save(); }, load(d) { stop(); late = 0; cart.reset(); steeds.reset(); rules.load(d); cart.own(rules.S.cart); sync(); },
    snapshot: () => ({ n: Object.fromEntries(KIND_IDS.map((k) => [k, sim.list.filter((a) => a.k === k).length])), night: sim.night, calls: sim.calls, near, work: W ? W.kind : null, cart: cart.state(), pens: Object.fromEntries(PEN_IDS.map((p) => [p, [+rules.S.pens[p].food.toFixed(2), +rules.S.pens[p].water.toFixed(2)]])) }),
    dispose() { stop(); bird.dispose(); steeds.dispose(); cart.dispose(); photo.dispose(); sim.dispose(); for (const g of props.values()) g.children[0].geometry.dispose(); },
  };
}
export { KINDS };
