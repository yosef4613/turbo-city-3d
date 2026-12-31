// "אקספרס חצות" — חדר הבריחה ברכבת הלילה (r9-express): שישה קרונות אמיתיים שהולכים בהם ברגל. המשחק עצמו (חידות, תיק, רמזים) — systems/escape/express;
// כאן: הקרונות, מה שרואים בחלון, איפה נוגעים בכל דבר, הדלתות, השמירה והסיום. התוכנית: express_plan.js · הריהוט: express_cars.js · הנוף: express_view.js.
import * as THREE from 'three';
import { m } from './kit_mat.js';
import { CARS, VEST, SPOTS, Z0, ZM, GAP, entry } from './express_plan.js';
import { furnish, WIN } from './express_cars.js';
import { createExpressView } from './express_view.js';
import { arriveAt, freeSpot, clockTo, clockNow } from './trip.js';
import { lineOf, exitSpot } from './rail_logic.js';
import { outOfShabbat } from '../../../shared/shabbat.js';
import { createPanel, esc } from '../../escape/express/panel.js';
import { createSound } from '../../escape/express/sound.js';
import { createGame, freshRun, DEFS, ICON } from '../../escape/express/game.js';

const P = Math.PI, END = 'st_park', LABEL = {
  torch: (G) => (G.st('cargo').torchTaken ? 'הווים הריקים' : 'הפנס שעל הוו'), smallcrate: 'הארגז הקטן', pinned: 'פתק על הקיר', crates: 'ערימת הארגזים', tagR: 'תווית אדומה', tagG: 'תווית ירוקה', tagB: 'תווית כחולה', barrel: 'החבית', suitcase: (G) => (G.done('cargo.suitcase') ? 'המזוודה הפתוחה' : 'המזוודה הנעולה'), fusebox: 'לוח הנתיכים', screw1: 'משהו נוצץ', screw2: 'משהו נוצץ', screw3: 'משהו נוצץ', screw4: 'משהו נוצץ', screw5: 'משהו נוצץ',
  holes: 'תאי המיון', drawer: 'המגירה', chart: 'לוח הסמלים', scale: 'המאזניים', telegraph: 'הטלגרף', code: 'לוח הקוד', letter: 'מכתב מוזר', cnote: 'פתק מהכרטיסן', album: 'אלבום הבולים',
  register: 'הקופה הרושמת', jugs: (G) => (G.st('dining').jugsOpen ? 'הכדים' : 'הארון שמתחת לדלפק'), kettle: 'הקומקום', spices: 'צנצנות התבלינים', window: 'החלון העגול', cloches: 'מכסי הכסף', slip: 'הפתק בשולחן 7',
  berth1: 'תא 1', berth2: 'תא 2', berth3: 'תא 3', berth4: 'תא 4', lamps: 'לוח המנורות', starchart: 'מפת הכוכבים', moonwall: 'הכתובת על הקיר', bagBrown: 'המזוודה החומה', hatbox: 'קופסת הכובע', trunk: 'תיבת הכרטיסן', postcards: 'שני הציורים', musicbox: 'תיבת הנגינה', sheet: 'הדף הצבעוני', clock: 'השעון',
  tender: 'ערימת הפחם', track: 'מפת המסילה', rulebook: 'ספר הכללים', levers: 'ידיות הקטר', gauges: 'מדי הלחץ', firebox: 'דלת האש', brake: 'הבלם', horn: 'חבל הצופר', chest: 'תיבת האוצר', cert: 'התעודה', scope: 'הטלסקופ',
};
const BY = { note: { dining: 'פתק מהכרטיסן', sleeper: 'פתק מהכרטיסן', loco: 'פתק מהכרטיסן' }, board: { dining: 'לוח התפריט', sleeper: 'רשימת הנוסעים' }, sacks: { cargo: 'שקי היוטה', mail: 'שקי הדואר' } };
// איזו חידה שייכת לכל נקודה: אחרי שהיא נפתרת, הנקודה יורדת מהסימון של הזכוכית המגדלת
const SOLVES = { suitcase: 'cargo.suitcase', fusebox: 'cargo.fuses', sacks: 'cargo.postcard', holes: 'mail.sort', scale: 'mail.scale', telegraph: 'mail.morse', letter: 'mail.cipher', album: 'mail.stamps', register: 'dining.register', jugs: 'dining.jugs', cloches: 'dining.memory', spices: 'dining.spices', window: 'dining.window', lamps: 'sleeper.lamps', starchart: 'sleeper.stars', postcards: 'sleeper.diff', musicbox: 'sleeper.musicbox', gauges: 'loco.gauges', track: 'loco.track', firebox: 'loco.coal', horn: 'loco.horn', brake: 'loco.brake' };

const win = (id, len, y0 = 1.02, y1 = 2.12) => WIN[id].map(([s, a, b]) => ({ side: s, a: s === 's' ? len - b : a, b: s === 's' ? len - a : b, y0, y1 }));
const lamp = (c, xs, o) => xs.map((u) => ({ x: c.x + u, z: ZM, w: 0.4, d: 0.4, y: c.h - 0.45, power: 1.25, range: 4.6, round: true, hide: true, ...o }));
const W = (c) => m('veneer', c, { gloss: 0.35 }), look = {
  obs: { floor: m('carpet', '#5a2446'), wall: W('#3a2c56'), dado: m('slats', '#4a2438'), dadoH: 0.92, base: m('flat', '#1c0e18'), ceil: m('flat', '#0b1030'), light: 0.72, lamps: (c) => lamp(c, [2.2, 5.3, 8.6], { color: '#ffd7a0', power: 1.0 }) },
  cargo: { floor: m('wood', '#7a4d2c'), wall: m('wood', '#9a6a40'), dado: null, base: m('flat', '#2a180c'), ceil: m('wood', '#6b4427'), light: 0.95, lamps: (c) => lamp(c, [1.6, 5.2, 9.2, 12], { color: '#ffc98a', power: 1.15 }) },
  mail: { floor: m('wood', '#7f5636'), wall: W('#2c6a50'), dado: m('slats', '#1f4a38'), dadoH: 0.92, base: m('flat', '#10281e'), ceil: m('panel', '#dfe0cc'), lamps: (c) => lamp(c, [1.6, 4.8, 8.2, 11.4], { color: '#ffe2ad' }) },
  dining: { floor: m('herring', '#8a5a34'), wall: W('#8a2f3c'), dado: m('slats', '#5a1826'), dadoH: 0.92, base: m('flat', '#2a0c14'), ceil: m('panel', '#f0e2c6'), lamps: (c) => lamp(c, [1.4, 4.8, 8.4, 12], { color: '#ffdca0' }) },
  sleeper: { floor: m('carpet', '#2c3a66'), wall: W('#4a69ae'), dado: m('slats', '#24386e'), dadoH: 0.92, base: m('flat', '#121c3a'), ceil: m('panel', '#a9b8de'), light: 0.95, lamps: (c) => lamp(c, [1.6, 5, 8.4, 11.8], { color: '#ffd9a0', power: 1.0 }) },
  loco: { floor: m('metal', '#4a4f55'), wall: m('metal', '#626b74'), dado: m('metal', '#3a4148'), dadoH: 0.92, base: m('flat', '#16181c'), ceil: m('metal', '#4a5158'), lamps: (c) => lamp(c, [1.6, 4.2, 6.2], { color: '#ffb878', power: 1.2 }) },
};
const plan = { id: 'g', y: 0, h: 3, horizon: 0.2, rooms: [], doors: [] };
for (const c of CARS) { const q = look[c.id], glass = win(c.id, c.len, ...(c.id === 'obs' ? [0.98, 2.5] : [])); if (c.id === 'loco') glass.push({ side: 'e', a: 0.22, b: 0.92, y0: 1.2, y1: 2.2 }, { side: 'e', a: 3.08, b: 3.78, y0: 1.2, y1: 2.2 }); if (c.id === 'obs') glass.push({ side: 'w', a: 0.5, b: 3.5, y0: 0.98, y1: 2.5 }); plan.rooms.push({ id: c.id, name: c.name, r: [c.x, Z0, c.x + c.len, 0], h: c.h, rail: null, ...q, lamps: q.lamps(c), glass }); }
for (const v of VEST) { plan.rooms.push({ id: v.id, name: 'המעבר', r: [v.x, -3.05, v.x + GAP, -0.95], h: 2.3, floor: m('metal', '#4a4f55'), wall: m('flat', '#2a2d33'), dado: null, base: m('flat', '#121317'), ceil: m('flat', '#33373d'), light: 0.7, lamps: [{ x: v.x + 0.7, z: ZM, w: 0.3, d: 0.3, y: 2.25, power: 0.9, range: 2.6, color: '#ffe0b0', hide: true }] }); plan.doors.push({ at: [v.x, ZM], w: 1.0, h: 2.08, color: ['#6a3a1c', '#7a4424', '#7a4424', '#8a2f3c', '#24386e'][v.n], id: 'a' + v.n }, { at: [v.x + GAP, ZM], w: 1.0, h: 2.08, kind: 'open' }); }

export default (place) => {
  const world = place.world; let X = null;
  return {
    id: 'express', storeys: [plan], furnish, calm: false, camRoom: true, ambience: null, people: [],
    actions: (R) => {
      const L = [], G = { st: (c) => (X && X.S.cs[c]) || {}, done: (p) => !!(X && X.S.solved[p]) };
      for (const c of CARS) for (const [k, u, z] of SPOTS[c.n]) L.push({ id: c.id + '.' + k, room: c.id, at: [c.x + u, z], r: /^screw/.test(k) ? 0.62 : 1.15, text: () => { const t = (BY[k] && BY[k][c.id]) || LABEL[k]; return typeof t === 'function' ? t(G) : t; }, sub: () => (SOLVES[k] && G.done(SOLVES[k]) ? 'נפתר' : ''), when: () => X && X.ready && !X.game.busy && !X.panel.on && X.shown(c.n, k), run: () => X.touch(c.n, k) });
      for (const v of VEST) { L.push({ id: 'off' + v.n, room: v.id, at: [v.x + 0.7, -1.4], r: 0.75, text: 'לרדת בתחנה', sub: 'ההתקדמות נשמרת, וממשיכים מכאן', when: () => X && X.ready && !X.panel.on, run: () => X.off() }); L.push({ id: 'lock' + v.n, room: CARS[v.n].id, at: [v.x - (v.n ? 0.75 : 0), ZM], r: 0.95, text: () => (v.n ? 'הדלת לקרון הבא' : 'הדלת האחורית'), sub: 'נעולה', when: () => X && X.ready && !X.panel.on && v.n > 0 && !X.open(v.n), run: () => X.knock(v.n) }); }
      L.push({ id: 'lock0', room: 'cargo', at: [0.6, ZM], r: 0.8, text: 'הדלת האחורית', sub: 'קרון התצפית', when: () => X && X.ready && !X.panel.on && !X.open(0), run: () => X.knock(0) });
      L.push({ id: 'combine', room: 'cargo', at: [6.5, ZM], r: 9, any: true, first: true, text: 'לשים את הסוללות בפנס', when: () => X && X.ready && !X.panel.on && X.game.canCombine(), run: () => { X.game.combine(); } });
      L.push({ id: 'pull', room: 'loco', at: [CARS[5].x + 4.55, -1.2], r: 1.3, first: true, text: 'למשוך בבלם', sub: 'הרכבת תיעצר, והמסע יסתיים', when: () => X && X.ready && !X.panel.on && X.S.brake && !X.S.done, run: () => { X.game.finalePrompt(); } });
      void R; return L;
    },
    /** לצילום במסך חדרי הבריחה: הנוף שבחלון */
    async photo(W) { const v = await createExpressView(W.U, ''); v.set('city'); v.s = 60; v.update(0); v.group.position.z = ZM; for (const Q of W.ST) for (const q of Q.props) q.me.visible = !/^(cloche?O|till|cupOpen|fog|steam|lamp\dr)$/.test(q.id); return { obj: v.group, dispose: () => v.dispose() }; },
    async start(R) {
      const mem = R.mem; if (!mem.run || mem.run.done || mem.run.v !== 1) mem.run = freshRun(mem.newMode || 'normal'); delete mem.newMode; const S = mem.run; S.inside = true;
      X = await create(R, world, S, () => { X = null; }); R.exp = X;
    },
    step(R, dt) { if (X) X.step(dt); }, frame(R, dt) { if (X) X.frame(dt); },
    stop(R) { if (X) { const q = X; X = null; q.stop(); } R.exp = null; },
  };
};

async function create(R, world, S, gone) {
  const ui = R.api('ui'), call = R.call, snd = createSound(call), panel = createPanel(ui, DEFS), line = lineOf(world), end = line.st[line.idx.get(END)] || line.st[0], hud = document.createElement('div'); hud.className = 'esx-hud';
  const view = await createExpressView(R.U, end.name.replace(/ —.*/, '')); R.add(view.group, { x: 0, y: 0, z: ZM, storey: 0 });
  let torch = 0, marks = null, mt = 0, loop = null, hudKey = '', carN = S.car, idle = 0, dirty = true, leaving = false, ending = null; const offs = [], blocks = [];
  const doorOf = (n) => R.plan.storeys[0].doors.find((d) => d.id === 'a' + n), sub = (t, ms) => call('ui', 'subtitle', null, t, ms);
  const X = {
    S, panel, view, ready: false, open: (n) => (n === 0 ? S.gold.length >= 10 || S.car === 0 : S.reach > n || game.carDone(n)),
    shown(n, k) { const c = S.cs.cargo || {}, lit = !!c.lamp; if (n === 1) { const i = /^screw(\d)/.exec(k); if (i) return lit && !(c.screws || []).includes(+i[1]); if (!lit && !['torch', 'smallcrate'].includes(k)) return false; } if (k === 'cert') return S.secret; return !(k === 'brake' && S.brake); },
    touch(n, k) { idle = 0; if (n === 0) return obs(k); game.hs(k); return null; },
    knock(n) { snd.sfx('locked'); if (n === 0) { sub(`על הדלת לוחית פליז: "קרון התצפית. לבעלי 10 כרטיסי זהב בלבד." יש כאן ${S.gold.length} מתוך 10.`, 5200); return; } const left = game.mains(game.CARS[n]).filter((p) => !S.solved[p.id]); sub(`הדלת נעולה. נשאר לפתור כאן: ${left.map((p) => p.title).join(', ')}.`, 5200); },
    off() { R.menu('לרדת מהרכבת?', [{ label: 'לרדת בתחנת המרכז', item: { note: 'ההתקדמות נשמרת. אפשר להמשיך מהרציף או מהטלפון.' }, run: () => leave() }, { label: 'להמשיך במסע', run: () => {} }], 'side'); },
    step, frame, stop, sync, leave, go, info: () => ({ car: S.car, kind: view.kind, tris: view.tris(), v: view.v }),
  };
  const game = (X.game = createGame({ S, panel, snd, on: {
    line: (t, long) => sub(t, Math.max(3600, t.length * 72) + (long ? 2500 : 0)), changed: () => { dirty = true; }, solved: () => { idle = 0; R.emit('escape:solved', { room: 'express', n: Object.keys(S.solved).length }); }, noted: () => R.toast('נרשם בפנקס (N)', 'book', 2200), hinted: () => { dirty = true; },
    item: () => { dirty = true; }, carDone: (c) => { dirty = true; sub(`הדלת אל ${CARS[c.n + 1].name} נפתחה.`, 4200); }, lens: () => mark(), go: (n) => go(n), leave: () => leave(), finale: () => finale() } }));
  const obsCtx = { id: 'obs' };
  function obs(k) {
    void obsCtx; if (k === 'scope') { snd.sfx('click'); R.shot({ x: CARS[0].x + 1.2, y: 1.5, z: -0.8, fov: 26 }, { x: CARS[0].x + 9, y: 2.6, z: 9 }, 4.5); sub(`דרך הטלסקופ רואים, הרחק באופק, את האורות של ${end.name.replace(/ —.*/, '')}.`, 5200); return null; }
    if (k === 'chest' && !S.secret) { S.secret = true; snd.sfx('unlock'); setTimeout(() => snd.sfx('gold'), 300); sync(); R.earn(500, 'express-chest'); call('goals', 'bump', 'expressChest', 1); sub('התיבה נפתחת, ובתוכה מטבעות וגם תעודה. ₪500 נכנסו לארנק.', 5200); return null; }
    if (k === 'chest') { sub('עשרה חריצים, עשרה כרטיסי זהב. הכול במקום.', 3600); return null; } game.view({ title: 'תעודת נוסע הזהב', html: CERT }); return null;
  }
  // ---------- מה שרואים לפי המצב ----------
  const show = (id, on) => { const o = R.props[id]; if (o) o.hidden = !on; };
  function sync() {
    dirty = false; const ok = (p) => !!S.solved[p], c = S.cs.cargo || {}, d = S.cs.dining || {}, sl = S.cs.sleeper || {}, lo = S.cs.loco || {};
    show('torch', !c.torchTaken); show('lidS', !c.crateOpen); show('lidSo', !!c.crateOpen); show('pcPeek', !c.pcFound); show('trunkShut', !ok('cargo.suitcase')); show('trunkOpen', ok('cargo.suitcase')); show('wires', ok('cargo.fuses')); show('fuseR', !ok('cargo.fuses')); for (let i = 1; i < 6; i++) show('screw' + i, !!c.lamp && !(c.screws || []).includes(i));
    if (R.props.drawer) R.props.drawer.position.z = -3.42 + (ok('mail.sort') ? 0.26 : 0); show('scaleT', !ok('mail.scale')); show('scaleB', ok('mail.scale')); show('telG', ok('mail.morse')); show('till', !!d.drawer); show('cupShut', !d.jugsOpen); show('cupOpen', !!d.jugsOpen); show('steam', ok('dining.jugs')); show('fog', !ok('dining.window')); show('clocheS', !ok('dining.memory')); show('clocheO', ok('dining.memory'));
    show('cur1', !ok('sleeper.cabins')); show('curOpen', ok('sleeper.cabins')); show('keyBed', ok('sleeper.cabins') && !sl.keyTaken); for (let i = 0; i < 3; i++) show('night' + i, !ok('sleeper.lamps')); show('starKey', ok('sleeper.stars')); show('mbShut', !ok('sleeper.musicbox')); show('mbOpen', ok('sleeper.musicbox'));
    const f = ok('loco.coal') ? 5 : Math.max(0, Math.min(5, lo.fire || 0)); for (let i = 0; i < 6; i++) show('fire' + i, i === f); show('brakeUp', !S.done); show('brakeDn', !!S.done); show('brakeLit', ok('loco.brake')); show('lidShut', !S.secret); show('lidOpen', !!S.secret); show('cert', !!S.secret);
    for (const v of VEST) { const op = X.open(v.n), D = doorOf(v.n), b = blocks[v.n]; if (D) D.lock = !op; if (b) b.off = op; show('lamp' + v.n + 'r', !op); show('lamp' + v.n + 'g', op); }
    drawHud(); R.st && (R.exp = X);
  }
  function drawHud() {
    const c = S.car ? game.CARS[S.car] : null, k = [S.car, Object.keys(S.solved).length, S.gold.length, S.brake, JSON.stringify(S.prog)].join('|'); if (k === hudKey) return; hudKey = k;
    const li = c ? game.plist(c).map((p) => { const on = S.solved[p.id], b = p.kind === 'bonus'; return `<li class="${on ? 'done' : ''}">${b ? (on ? ICON.star : ICON.starOff) : on ? ICON.main : ICON.mainOff}<span>${esc(p.title)}</span>${S.prog[p.id] && !on ? `<em>${esc(S.prog[p.id])}</em>` : ''}</li>`; }).join('') : '';
    hud.innerHTML = `<h4>${c ? `קרון ${c.n} · ${esc(c.name)}` : 'קרון התצפית'}</h4><ul>${li}</ul><p><span><kbd>H</kbd>רמז</span><span><kbd>N</kbd>פנקס</span><span>כרטיסי זהב ${S.gold.length}/10</span></p>`;
  }
  // ---------- סימון (זכוכית מגדלת) ----------
  function mark() {
    clearMark(); const c = CARS[S.car], G = new THREE.BufferGeometry(), p = [], u = [], col = [], ix = []; for (const [k, du, , y, zz] of SPOTS[c.n]) { if (!X.shown(c.n, k) || (SOLVES[k] && S.solved[SOLVES[k]])) continue; const x = c.x + du, z = zz - ZM + (zz < ZM ? 0.35 : -0.35), r = /^screw/.test(k) ? 0.06 : 0.11, n = p.length / 3; for (const [a, b, q] of [[0, r * 1.5, 0], [r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r], [0, -r * 1.5, 0]]) { p.push(x + a, y + b, z + q); u.push(0.02, 0.98); col.push(...(b > 0 ? [2.6, 2.2, 1] : b < 0 ? [1.5, 0.9, 0.2] : [2, 1.5, 0.5])); } for (const [i, j, l] of [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]]) ix.push(n + i, n + j, n + l); }
    G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(ix); marks = new THREE.Mesh(G, view.group.children[0].children[0].children[0].material); marks.frustumCulled = false; R.add(marks, { x: 0, y: 0, z: ZM, storey: 0 }); mt = 9; sub('הזכוכית המגדלת מאירה לרגע כל מה שאפשר לבדוק כאן.', 3600);
  }
  function clearMark() { if (marks) { R.remove(marks); marks.geometry.dispose(); marks = null; } }
  // ---------- מקשים ----------
  function keys(code, e) { if (!X.ready || panel.on || leaving || ending || e.repeat || e.ctrlKey || e.metaKey) return false; if (code === 'KeyN') { game.book(); return true; } if (code === 'KeyH') { idle = 0; game.hintNow(); return true; } return false; }
  // ---------- מעבר בין קרונות ----------
  function room(id) { const c = CARS.find((q) => q.id === id); if (!c || c.n === carN) return; carN = c.n; S.car = c.n; S.reach = Math.max(S.reach, c.n); view.set(c.view); clearMark(); dirty = true; idle = 0; if (!S.seen[c.n]) { S.seen[c.n] = 1; arriveCar(c); } }
  const ENTER = { obs: 'קרון התצפית הסודי! חלונות עד התקרה, כורסאות קטיפה, ובאמצע תיבת אוצר עם עשרה חריצים לכרטיסי זהב.' };
  function arriveCar(c) {
    const t = c.n ? game.CARS[c.n].enterText : ENTER.obs, L = c.len, side = c.n === 4 ? -0.5 : -0.6; snd.sfx('door');
    if (c.n) R.shot({ x: c.x + 0.6, y: c.h - 0.72, z: side, fov: 66, to: { x: c.x + 1.8, y: c.h - 0.85, z: side - 0.3 } }, { x: c.x + L * 0.62, y: 1.0, z: -2.9 }, 3.4); else R.shot({ x: c.x + L - 0.6, y: 2.3, z: -0.8, fov: 66 }, { x: c.x + L * 0.38, y: 1.0, z: -2.7 }, 3.4); R.move(entry(c.n), 0); sub(t, Math.max(5200, t.length * 70));
  }
  function go(n) { const e = entry(n); snd.sfx('door'); R.travel(e, 0, CARS[n].name); }
  function leave() {
    if (leaving) return; leaving = true; S.inside = false; const RM = R.api('city').rooms(); R.sfx('trainOpen', { volume: 0.5 }); R.exit('main');
    if (RM.state() === 'out' && RM.has('station_center')) RM.enter('station_center', { room: 'plat2', at: [-8.6, -23.4], yaw: P, force: true }).then(() => R.toast('ההתקדמות נשמרה. ממשיכים מכאן, או מ"חדרי בריחה" בטלפון.', 'check', 5200));
  }
  // ---------- הסיום ----------
  async function finale() {
    ending = { t: 0 }; R.locked = true; sync(); const c = CARS[5], sec = view.brake(c.x + 2, 7.6); R.sfx('trainBrake', { volume: 0.55, d: 5.2 }); sub('הבלם נמשך. גלגלי הברזל חורקים, והרציף מתקרב.', 5200);
    R.move({ x: c.x + 4.1, z: -1.5, yaw: P / 2 }); R.shot({ x: c.x + 7.1, y: 1.85, z: -3.43, fov: 66, to: { x: c.x + 8.2, y: 1.72, z: -3.43 } }, { x: c.x + 60, y: 3.4, z: -9 }, sec + 1, async () => {
      if (loop) { call('audio', 'stop', loop); loop = null; } R.sfx('steamWhistle', { volume: 0.5 }); const pz = prizes(); const v = await game.endDialog(pz); void v; if (gone) landing();
    });
  }
  function prizes() {
    const mem = R.mem, e = S.end, first = !mem.wins, L = []; mem.wins = (mem.wins || 0) + 1; const sum = (first ? 2000 : 600) + e.stars * 300 + e.gold * 50; R.earn(sum, 'express'); if (first) mem.paid = sum; L.push(`₪${sum.toLocaleString('he-IL')} מהנהלת הרכבת`);
    if (!mem.pass) { mem.pass = true; L.push('כרטיס זהב: מהיום כל נסיעה ברכבת העירונית חינם'); } if (first) L.push('דגם של הקטר, על המדף בבית'); if (e.gold >= 5 && !mem.goldLoco) { mem.goldLoco = true; L.push('ולידו דגם מוזהב, על חמישה כרטיסי זהב ויותר'); } if (!mem.best || e.t < mem.best.t || e.stars > mem.best.stars) mem.best = { t: mem.best ? Math.min(mem.best.t, e.t) : e.t, stars: Math.max(e.stars, mem.best ? mem.best.stars : 0), gold: Math.max(e.gold, (mem.best && mem.best.gold) || 0) };
    call('goals', 'bump', 'expressWins', 1); if (e.gold >= 5) call('goals', 'bump', 'expressGold', 1); R.emit('escape:done', { room: 'express', ...e }); return L;
  }
  function landing() {
    leaving = true; const ctx = R.ctx, mem = R.mem, now = clockNow(ctx), day = Math.floor(now / 1440), q = outOfShabbat(ctx.clock.tod < 6 ? day : day + 1, 6.1), at = q.day * 1440 + q.tod * 60, spot = exitSpot(end, (x, z) => freeSpot(ctx, x, z)); mem.run.inside = false; mem.run = null;
    arriveAt(R, spot, { title: end.name, sub: 'השמש עולה. יורדים לרציף…', icon: '🌅', row: ['אקספרס חצות', 'הגיע'], bg: 'radial-gradient(ellipse at 50% 80%,#e0905a 0%,#7a3a5a 45%,#1a1236 100%)', done: () => { clockTo(ctx, at); ctx.emit('rail:arrived', { from: 'express', to: END, x: spot.x, z: spot.z }); ctx.api('ui').toast('בוקר טוב! הדגם של הקטר מחכה על מדף הגביעים בבית.', { icon: 'star', ms: 6000 }); } });
  }
  // ---------- בכל צעד ----------
  function step(dt) {
    if (leaving) return; if (dirty) sync(); const id = R.room(); if (id && id !== X.rid) { X.rid = id; room(id); } if (!panel.on && !ending && X.ready) { S.t += dt; idle += dt; } R.locked = panel.on || !!ending;
    if (marks && ((mt -= dt) <= 0)) clearMark(); if (idle > 100) { idle = 0; const p = game.nextUp(); if (p && !S.solved[p.id]) R.toast('נתקעת? H נותן רמז לחידה הבאה.', 'star', 5000); }
  }
  function frame(dt) {
    view.update(Math.min(dt, 0.05)); const c = S.cs.cargo || {}, U = R.U; U.uDay.value = 0; // תמיד לילה מחוץ לחלונות
    const dark = carN === 1 && !c.power, want = dark ? (c.lamp ? 0.62 : 0.17) : 1; torch += (want - torch) * Math.min(1, dt * 3); if (R.see().includes('cargo') && torch < 0.995) U.uExp.value *= torch; if (marks) marks.position.y = Math.sin(R.t() * 4) * 0.05;
  }
  function stop() { X.ready = false; if (!S.done) S.inside = false; /* הועבר למקום אחר: טעינה הבאה לא תחזיר לרכבת */ offs.forEach((f) => f()); call('ui', 'onKeys', null); hud.remove(); if (loop) call('audio', 'stop', loop); game.dispose(); clearMark(); view.dispose(); snd.dispose(); gone(); }

  // ---------- התחלה ----------
  for (const v of VEST) { const b = { x: v.x, z: ZM, hw: 0.12, hd: 0.55, c: 1, s: 0, top: 2.2 }; R.walker.addBox(0, b); blocks[v.n] = b; } // דלת נעולה עוצרת
  offs.push(call('ui', 'layer', hud) || (() => {})); if (hud.parentNode) { const r = hud.parentNode; r.classList.add('esx-on'); offs.push(() => r.classList.remove('esx-on')); } call('ui', 'onKeys', keys); loop = call('audio', 'play', 'train', { volume: 0.34, loop: true }); carN = -1; const e0 = entry(S.car); R.move(e0, 0); torch = S.car === 1 && !(S.cs.cargo || {}).power ? 0.17 : 1; sync();
  const c0 = CARS[S.car]; view.set(c0.view); carN = S.car; X.rid = c0.id; view.update(0.016);
  R.after(0.1, () => { X.ready = true; if (!S.seen[S.car]) intro(); else sub(`ממשיכים מאיפה שעצרנו: ${c0.name}.`, 3600); });
  function intro() { S.seen[1] = 1; R.sfx('steamWhistle', { volume: 0.32 }); const c = CARS[1]; R.shot({ x: c.x + 11.6, y: 2.2, z: -0.7, fov: 64, to: { x: c.x + 6.2, y: 1.9, z: -0.8 } }, { x: c.x + 0.6, y: 1.35, z: -3.4 }, 6.5, () => { sub('חשוך כאן. ליד הדלת האחורית תלוי פנס, ועל הרצפה עומד ארגז קטן.', 6000); }); sub(game.CARS[1].enterText, 8200); }
  return X;
}
const CERT = `<svg viewBox="0 0 800 520" style="width:100%;height:auto;display:block" role="img" aria-label="תעודת נוסע הזהב"><defs><linearGradient id="obsG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b0"/><stop offset=".5" stop-color="#e8b83a"/><stop offset="1" stop-color="#a8700f"/></linearGradient></defs><rect x="10" y="10" width="780" height="500" rx="18" fill="#f8efd8" stroke="url(#obsG)" stroke-width="16"/><rect x="40" y="40" width="720" height="440" rx="10" fill="none" stroke="#c9a04a" stroke-width="3" stroke-dasharray="2 8"/><g text-anchor="middle" fill="#3a2a20" font-size="24"><text x="400" y="118" font-size="54" font-weight="800" fill="#5a1220">תעודת נוסע הזהב</text><text x="400" y="168" font-weight="700">אקספרס חצות</text><text x="400" y="226">ניתנת ליוסף, שאסף את כל עשרת כרטיסי הזהב</text><text x="400" y="262">ומצא את קרון התצפית הסודי.</text><text x="400" y="308" font-size="22" fill="#6a4a30">חתום: הכרטיסן הזקן, ששמח מאוד שמישהו הגיע עד לכאן.</text></g><g transform="translate(400 400)"><circle r="62" fill="url(#obsG)" stroke="#8a5a10" stroke-width="4"/><path d="M-36 14h72v-26h-20v-14h-12v14h-22l-6-10h-12zM-30 20a8 8 0 1 0 1 0M20 20a8 8 0 1 0 1 0" fill="#5a3300"/></g></svg>`;
