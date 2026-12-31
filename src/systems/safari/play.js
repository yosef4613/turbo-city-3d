// ספארי טורבו — מה עושים בפארק: כרטיס, מדריך ברדיו, ג'יפ להשכרה, האכלת הג'ירפה, צילום והרשימה "צילמתי את כולן", הקיוסק והבעלות,
// וחוק אחד שלא מתפשרים עליו: באזור האריות לא יוצאים מהרכב. משימות הווטרינר — vet.js. F — הפעולה.
import { BOOTH, DECK, FEED, HERDS, JEEPS, KIOSK, LIONS, LOOP, NAMES, RENT, VET_AT, herdAt, inLions, loopAt, safW } from '../../shared/safari.js';
import { createCamera } from './camera.js';
import { GUIDE, LINES, VET } from './lines.js';
import { createVet } from './vet.js';
import { fmtMoney } from '../ui/dom.js';
import * as THREE from 'three';

export const TICKET = 40, JEEP = 90, LEAVES = 10, PASS = 400, PRIZE = 3000, SHOT_PAY = 50;
export const KINDS = Object.keys(HERDS), ONE = { giraffe: "ג'ירפה", zebra: 'זברה', ostrich: 'יען', gazelle: 'צבי', elephant: 'פיל', hippo: 'היפופוטם', rhino: 'קרנף', camel: 'גמל', lion: 'אריה', monkey: 'קוף', ibex: 'יעל', pavo: 'טווס' };
export const ADD = { gazelle: 600, pavo: 500, monkey: 700, ibex: 700, ostrich: 900, zebra: 1200, camel: 1100, lion: 2200, giraffe: 2600, hippo: 2400, rhino: 2800, elephant: 3400 }, ADD_MAX = 2, ADD_PAY = 4; // ₪ לדקה לכל חיה שנוספה

// ענף עלי שיטה ביד של יוסף (חומר של כלי החווה — אותה תוכנית שיידר)
let BRANCH = null;
function branch() {
  if (BRANCH) return BRANCH; const P = [], C = [], N = [], tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { C.push(...k); N.push(0, 1, 0); } }, st = [0.3, 0.2, 0.1];
  for (const w of [[0.007, 0, 0], [0, 0.007, 0]]) { const q = (s, z) => [w[0] * s, w[1] * s + 0.1 * (z + 0.1) * (z + 0.1), z]; tri(q(-1, 0.12), q(1, 0.12), q(1, -0.5), st); tri(q(-1, 0.12), q(1, -0.5), q(-1, -0.5), st); }
  for (let i = 0; i < 22; i++) { const z = -0.02 - i * 0.0225, s = i % 2 ? 1 : -1, y = 0.1 * (z + 0.1) ** 2, a = 0.5 + 0.5 * Math.sin(i * 2.1), k = [0.1 + 0.07 * a, 0.24 + 0.12 * a, 0.05], L = 0.075 + 0.02 * a, u = 0.03 * Math.sin(i * 1.7); tri([0, y, z], [s * L * 0.55, y + u + 0.02, z - 0.028], [s * L, y + u, z - 0.012], k); tri([0, y, z], [s * L, y + u, z - 0.012], [s * L * 0.55, y + u - 0.004, z + 0.018], k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); BRANCH = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); BRANCH.name = 'safari-branch'; BRANCH.castShadow = false; BRANCH.userData.shadow = false; return BRANCH;
}

export function createPlay({ ctx, call, herds, site, P, night, photo }) {
  const pic = (k) => ({ kind: 'animal', k, draw: (cv) => photo(k, cv) }); // הכרטיס מראה צילום של הדגם עצמו (photo.js)
  const S = { photos: {}, pass: false, tours: 0, fed: 0, leaves: 0, prize: false, added: {}, till: 0, vet: {}, seen: false };
  const toast = (t, kind = 'ok', icon = 'paw') => call('ui', 'toast', t, { kind, icon }), sound = (id, o) => { try { call('audio', 'play', id, o || {}); } catch { /* */ } };
  let last = '', shown = false, tick = 0, ticket = false, tour = null, feed = null, jeep = null, menu = null, nMenu = 0, target = null, sub = null, warnT = 0, said = new Set(), act = 0, lionT = 0, payT = 0, simT = 0;
  const near = (u, v, r) => Math.hypot(P.u - u, P.v - v) < r, biz = () => (call('economy', 'businesses') || []).find((b) => b.id === 'safari') || null, owned = () => { const b = biz(); return !!(b && b.owned); }, free = () => S.pass || S.prize || owned();
  const money = () => call('economy', 'money') || 0, pay = (n, why) => { if (n <= 0) return true; if (money() < n || call('economy', 'spend', n, 'safari:' + why) === false) { toast('אין מספיק כסף', 'warn', 'coin'); return false; } return true; };
  const isNew = (k) => !S.photos[k], count = () => Object.keys(S.photos).length;

  function prompt(p) { const k = p ? [(p.keys || []).join(), p.text, p.sub].join('|') : ''; if (k === last) return; last = k; if (p || shown) call('ui', 'prompt', p ? { small: true, ...p } : null); shown = !!p; }
  const busyUi = () => { const m = call('core', 'mode'); if (m !== undefined && m !== 'play') return true; if (call('ui', 'isOpen') || call('player', 'controlEnabled') === false) return true; const a = call('missions', 'active'); return !!(a && (a.intro || a.type === 'talk' || (typeof a.objective === 'string' && /^F — /.test(a.objective)))); };

  // ---------- צילום ----------
  // by: 'phone' — צולם במצלמת הטלפון (ui/camera.js, דרך safari.shot); אותה רשימה ואותם פרסים
  const onShot = (kind, stars, by = 'f') => {
    const first = isNew(kind); S.photos[kind] = Math.max(S.photos[kind] || 0, stars); ctx.emit('photo:taken', { id: 'safari-' + kind, stars }); ctx.emit('safari:photo', { kind, stars, first, n: count(), by });
    if (first) { call('economy', 'add', SHOT_PAY, 'safari:photo'); toast(`${ONE[kind]} ברשימה · ${count()} מתוך ${KINDS.length} · ${fmtMoney(SHOT_PAY)}`); }
    if (count() === KINDS.length && !S.prize) { S.prize = true; call('economy', 'add', PRIZE, 'safari:all'); toast(`צילמת את כולן! פרס ${fmtMoney(PRIZE)}, וכניסה חופשית לתמיד`, 'ok', 'star'); sound('win'); ctx.emit('safari:all-photos', {}); }
  };
  const camera = createCamera({ call, herds, names: ONE, sound, onShot });

  // ---------- המדריך ברדיו ----------
  const n = LOOP.length, STOPS = GUIDE.map((g) => { if (g.at != null) return { ...g, i: Math.round(g.at * n) }; const [u, v] = herdAt(g.id); return { ...g, i: (loopAt(u, v).i + n - 7) % n }; });
  { const g = STOPS.find((q) => q.id === 'gate'); g.i = loopAt(-66, 321).i; } STOPS.sort((a, b) => a.i - b.i); const GATE_I = STOPS.find((q) => q.id === 'gate').i;
  function guide(at) {
    if (!tour || P.foot || at.d > 9) return; const seen = tour.seen;
    if (tour.last >= 0) { let d = at.i - tour.last; if (d < -n / 2) d += n; if (d > 0 && d < 20) tour.go += d; } tour.last = at.i;
    // השורה הקודמת עוד נאמרת? לא שואלים את audio.speaking — גם השדרן הרגיל של התחנה נחשב שם
    if (simT < tour.until && loopAt(P.u, P.v).i !== GATE_I) return; let s = null, sd = 26; for (const q of STOPS) { const d = (at.i - q.i + n) % n; if (d < (q.at != null ? 9 : 22) && d < sd && !seen.has(q.id)) { sd = d; s = q; } }
    if (s) { { seen.add(s.id); tour.until = simT + s.line.text.length / 15 + 1; call('audio', 'say', s.line.char, s.line.text, { lineId: s.line.id, kind: 'radio' }); ctx.emit('safari:guide', { id: s.id }); if (s.id === 'end') finish(); } }
  }
  function finish() { if (!tour || tour.done || tour.seen.size < 8) return; tour.done = true; S.tours++; ctx.emit('safari:tour', { n: S.tours }); toast(S.tours === 1 ? 'סיבוב ראשון בספארי! הרשימה והמפה — בטלפון, "ספארי"' : 'עוד סיבוב הושלם', 'ok'); }
  function startTour() { ticket = true; tour = { seen: new Set(), last: -1, go: 0, done: false, until: 0 }; site.setGate('ticket', true); ctx.emit('safari:entered', {}); }

  // ---------- ג'יפ להשכרה: אחד חונה בעמדה כשמתקרבים; עולים עליו — שוכרים ----------
  function keepJeep() {
    const V = ctx.api('vehicles'), g = jeep && V.get(jeep.vid); if (jeep && !g) jeep = null; const d = Math.hypot(P.u - RENT.u, P.v - RENT.v);
    if (jeep) { if (P.vid !== jeep.vid && d > (jeep.paid ? 420 : 110) && Math.hypot(g.x - P.x, g.z - P.z) > 90) { V.despawn(jeep.vid); jeep = null; } return; }
    if (d > 75 || night()) return; const q = JEEPS[0], [x, z] = safW(q.u, q.v), vid = V.spawn('jeepopen', { x, z, heading: q.h }, { driver: 'none', color: '#c9b27a' }); if (vid) jeep = { vid, paid: false };
  }
  ctx.on('player:enter-vehicle', (e) => { stopFeed(); if (!jeep || e.vid !== jeep.vid || jeep.paid) return; const cost = free() ? 0 : JEEP; if (!pay(cost, 'jeep')) { call('player', 'exit'); return; } jeep.paid = true; ticket = true; toast(cost ? `שכרת ג'יפ ספארי · ${fmtMoney(cost)}, כולל כניסה ומדריך` : "הג'יפ שלך. נסיעה נעימה!"); startTour(); ctx.emit('safari:jeep', {}); });
  // באזור האריות (וגם בתא השער) לא יוצאים מהרכב
  ctx.on('player:exit-try', (e) => { if (inLions(P.u, P.v, 1) || (P.u > LIONS.u1 - 1 && P.u < LIONS.u1 + 15 && (Math.abs(P.v - 323) < 6 || Math.abs(P.v - 248) < 6))) e.blocked = 'אזור האריות: נשארים ברכב עד אחרי השער השני'; });

  // ---------- האכלת הג'ירפה ----------
  function stopFeed() { if (!feed) return; const a = feed.a; if (a) { a.goal = null; a.cool = 8; a.st = 0; a.t = 4; } if (feed.act) { call('player', 'setAction', null); call('player', 'cameraCut', null); } feed = null; }
  function startFeed() { const a = herds.by.giraffe.filter((q) => !q.off && !q.goal).sort((p, q) => Math.hypot(p.x - P.x, p.z - P.z) - Math.hypot(q.x - P.x, q.z - P.z))[0]; if (!a) return; const [x, z] = safW(FEED.u + 0.8, DECK.pad.v1 + 1.4 * a.k); feed = { a, st: 'come', t: 0, n: 0, act: false }; a.goal = { x, z, v: 1.9, r: 0.5, yaw: Math.PI + 0.22, done: () => { if (feed) feed.st = 'wait'; } }; }
  function stepFeed(dt) {
    if (!feed) return; const a = feed.a, here = P.foot && Math.hypot(P.u - FEED.u, P.v - FEED.v) < 7 && P.y > site.y.deck - 1; feed.t += dt; if (!here) { stopFeed(); return; }
    if (feed.st === 'bite') { a.feedT = Math.min(1, (a.feedT || 0) + dt * 1.6); if (feed.t > 2.4) { feed.st = 'wait'; feed.n++; S.fed++; if (feed.act) { call('player', 'setAction', null); feed.act = false; } sound('eat', { volume: 0.5 }); ctx.emit('safari:fed', { n: S.fed }); if (feed.n === 3) toast("הג'ירפה חברה שלך. עכשיו זה הזמן לתמונה", 'ok'); } } else a.feedT = Math.max(0, (a.feedT || 0) - dt * 1.2);
  }
  function bite() { if (S.leaves <= 0 && !free()) { if (!pay(LEAVES, 'leaves')) return; S.leaves += 3; } if (S.leaves > 0) S.leaves--; feed.st = 'bite'; feed.t = 0; call('player', 'guide', { heading: Math.PI }); call('player', 'setAction', 'give', { prop: branch() }); feed.act = true;
    { const [x, z] = safW(FEED.u - 2.7, DECK.pad.v1 - 2.5), [lx, lz] = safW(FEED.u + 0.7, DECK.pad.v1 + 0.2); call('player', 'cameraCut', { x, y: site.y.deck + 1.9, z, lx, ly: site.y.deck + 1.45, lz, fov: 52, duration: 2.5, then: 'back' }); } } // מהצד: רואים את היד ואת הראש שמתכופף אליה

  // ---------- הקיוסק והבעלות: מסך הקנייה הגדול ----------
  function openKiosk() {
    const K = 'בקיוסק', O = 'הספארי עצמו', A2 = 'להוסיף חיות לספארי', b = biz(), cards = [], card = (item, run) => cards.push({ item, run });
    card({ name: "עלים לג'ירפה", group: K, price: LEAVES, count: S.leaves, verb: 'לקנות', note: 'שלושה ענפים, לרחבת ההאכלה', art: { kind: 'leaves' } }, () => { if (pay(LEAVES, 'leaves')) { S.leaves += 3; toast("ענפי שיטה. הג'ירפה מחכה בסוף שביל התצפית"); } });
    card({ name: 'שתייה קרה', group: K, price: 12, verb: 'לשתות', note: 'לימונדה עם קרח', art: { kind: 'soda', c: '#e8b52a' } }, () => { if (!pay(12, 'drink')) return; call('player', 'setAction', 'eat', { prop: null }); act = 1.8; return 'close'; });
    if (!free()) card({ name: 'מנוי לכל החיים', group: K, price: PASS, verb: 'לקנות מנוי', note: "כניסה, ג'יפ ועלים בלי תשלום", art: { kind: 'book', c: '#2f5a33' } }, () => { if (pay(PASS, 'pass')) { S.pass = true; toast('המנוי שלך. הכניסה פתוחה תמיד'); } });
    if (b && !b.owned) card({ name: 'לקנות את הספארי', group: O, price: b.price, verb: 'לקנות את הספארי', note: `הכנסה ${fmtMoney(b.income)} לשעה, ואפשר להוסיף חיות`, art: pic('elephant') }, () => { if (!b.available) { toast(b.reason || 'עוד לא למכירה', 'warn'); return; } const r = call('economy', 'buy', 'safari'); if (r && r.ok) return 'close'; toast((r && r.reason) || 'אי אפשר לקנות עכשיו', 'warn', 'coin'); });
    if (b && b.owned) {
      card({ name: 'הספארי שלך', group: O, state: `בקופה ${fmtMoney(b.till)}`, verb: 'לפרטים', note: 'הקופה, המנהל וההרחבות', art: pic('elephant') }, () => { call('ui', 'openPhone', 'bizinfo', { id: 'safari', title: b.name }); return 'close'; });
      for (const k of Object.keys(ADD)) { const c = S.added[k] || 0; card({ name: `${ONE[k]} לספארי`, group: A2, price: c >= ADD_MAX ? undefined : ADD[k], count: c, state: c >= ADD_MAX ? 'האזור מלא' : undefined, verb: 'להביא לספארי', note: `עוד ${ADD_PAY} ₪ לדקה מהמבקרים`, art: pic(k) }, () => { if (c >= ADD_MAX) { toast('האזור הזה כבר מלא', 'info'); return; } if (!pay(ADD[k], 'animal')) return; S.added[k] = c + 1; place(k, c); toast(`${ONE[k]} בדרך אל ה${k === 'pavo' ? 'כפר' : 'אזור של ה' + NAMES[k]}`); ctx.emit('safari:animal', { kind: k, n: c + 1 }); }); }
    }
    menu = { id: 'safari-kiosk:' + ++nMenu, cards, again: openKiosk }; call('ui', 'choice', menu.id, 'קיוסק הספארי', cards.map((c, i) => ({ id: i, label: c.item.name, item: c.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: true });
  }
  const place = (k, i) => { const h = HERDS[k][(i * 2 + 1) % HERDS[k].length], a = herds.spare(k, { ...h, u: h.u + 1.5 - i * 3, v: h.v + 2, k: (h.k || 1) * 0.95 }, true); return a; };
  ctx.on('render:context-lost', () => site.restoreSigns());
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const m = menu, c = m.cards[e.choice]; menu = null; if (c && c.run() !== 'close' && m.again && !menu) m.again(); });

  const vet = createVet({ ctx, call, herds, site, P, prompt, toast, sound, S });
  function openVet() { const a = Object.entries(VET), cards = a.map(([id, q]) => ({ run: () => { if (S.vet[id]) { toast('זה כבר מסודר, תודה!', 'info'); return; } call('missions', 'start', id, { force: true }); return 'close'; } })); menu = { id: 'safari-vet:' + ++nMenu, cards }; call('ui', 'choice', menu.id, 'במה לעזור לד"ר ברק?', a.map(([id, q], i) => ({ id: i, label: S.vet[id] ? `${q.menu} ✓` : `${q.menu} · ${fmtMoney(q.pay)}`, item: S.vet[id] ? undefined : { name: q.menu, price: q.pay, gain: true, verb: 'לעזור' } /* שכר, לא מחיר */ })).concat([{ id: -1, label: 'לא עכשיו' }]), {}); }

  // ---------- מה יש כאן ----------
  function find() {
    if (P.foot) {
      if (P.y > site.y.deck - 1 && near(FEED.u, FEED.v, 4.2)) { if (!feed) return { keys: ['F'], text: "לקרוא לג'ירפה", sub: 'היא באה לאכול מהיד', act: startFeed }; if (feed.st === 'come') return { keys: [], text: "הג'ירפה בדרך…" }; if (feed.st === 'wait') return { keys: ['F'], text: 'לתת ענף עלים', sub: S.leaves ? `נשארו ${S.leaves}` : free() ? '' : `${LEAVES} ₪ לשלושה ענפים`, act: bite }; return { keys: [], text: 'לועסת…' }; }
      if (near(KIOSK.st[0], KIOSK.st[1], 3.2)) return { keys: ['F'], text: 'קיוסק הספארי', sub: owned() ? 'הספארי שלך' : 'שתייה, עלים ומנוי', act: openKiosk };
      if (near(VET_AT.u, VET_AT.v, VET_AT.r) && !call('missions', 'active')) { const done = Object.keys(VET).every((k) => S.vet[k]); return { keys: ['F'], text: 'לדבר עם ד"ר ברק', sub: done ? '' : 'משימות וטרינר', act: () => { if (done) { say(LINES.idle[0]); return; } if (!said.has('hello')) { said.add('hello'); say(LINES.hello[0]); } openVet(); } }; }
      if (S.till >= 1 && owned() && near(BOOTH.u, BOOTH.v, 5.5)) return { keys: ['F'], text: 'לאסוף מהקופה', sub: fmtMoney(Math.floor(S.till)), act: () => { const q = Math.floor(S.till); S.till -= q; call('economy', 'add', q, 'safari:visitors'); sound('coin'); } };
      if (jeep && !jeep.paid) { const g = call('vehicles', 'get', jeep.vid); if (g && Math.hypot(g.x - P.x, g.z - P.z) < 5.5) return { keys: ['E'], text: "לשכור ג'יפ ספארי", sub: free() ? 'בלי תשלום' : `${fmtMoney(JEEP)} · כולל כניסה ומדריך`, act: null }; }
    } else if (!ticket && P.u < 0.5 && P.u > -9 && P.v > BOOTH.v - 13 && P.v < BOOTH.v + 4) return P.kmh < 9 ? { keys: ['F'], text: free() ? 'להיכנס לספארי' : 'כרטיס לסיבוב', sub: free() ? 'בלי תשלום, עם מדריך ברדיו' : `${fmtMoney(TICKET)} · עם מדריך ברדיו`, act: () => { if (pay(free() ? 0 : TICKET, 'ticket')) { toast('נסיעה נעימה! המחסום עולה'); startTour(); } } } : { keys: [], text: 'לעצור ליד הקופה' };
    if (sub) { const nw = isNew(sub.a.kind); if (!P.foot && P.kmh > 14) return nw ? { keys: [], text: `${ONE[sub.a.kind]} · להאט כדי לצלם` } : null; if (nw || (P.kmh < 3 && sub.d < 15 && S.photos[sub.a.kind] < 3)) return { keys: ['F'], text: `לצלם: ${ONE[sub.a.kind]}`, sub: nw ? `חדש ברשימה · ${count()} מתוך ${KINDS.length}` : '★'.repeat(S.photos[sub.a.kind]), act: () => camera.shoot(P, sub) }; }
    return null;
  }
  const say = (l) => call('audio', 'say', l.char, l.text, { lineId: l.id, kind: 'scene' });

  return {
    S, camera, onShot, vet, isNew, count, owned, find, tour: () => tour, jeep: () => jeep, feeding: () => feed, startTour, ticket: () => ticket,
    /** dist — המרחק מגבול הפארק */
    step(dt, dist) {
      tick++; simT += dt; if (tick % 20 === 0) keepJeep(); if (act > 0 && (act -= dt) <= 0) call('player', 'setAction', null);
      if (owned() && (payT += dt) >= 1) { let k = 0; for (const q in S.added) k += S.added[q]; S.till += (k * ADD_PAY * payT) / 60; payT = 0; }
      camera.step(dt); vet.step(dt); stepFeed(dt); const at = dist === 0 ? loopAt(P.u, P.v) : null;
      if (dist < 2 && !S.seen) { S.seen = true; toast('ספארי טורבו! ברכב — דרך הקופה. ברגל — הכפר, המרפאה ושביל התצפית', 'info'); }
      // המחסום: נסגר אחרי שעברו; ביציאה נפתח לבד
      if (tick % 6 === 0) { const g = site.gate('ticket'), e = site.gate('exit'); if (g && g.to === 1 && ((P.v > BOOTH.v + 12 && !vet.herding()) || dist > 25)) site.setGate('ticket', false); if (vet.herding()) site.setGate('ticket', true); if (e) site.setGate('exit', !P.foot && P.u > -1 && P.u < 9 && P.v > BOOTH.v - 6 && P.v < 88); if (ticket && (dist > 30 || (P.v < BOOTH.v - 14 && !P.foot))) { ticket = false; tour = null; } }
      if (at && !P.foot && P.v > 90) { if (!tour) tour = { seen: new Set(), last: -1, go: 0, done: false, until: 0 }; if (tick % 6 === 0) guide(at); }
      // מי שנמצא ברגל באזור האריות (רכב שנהרס, חילוץ): הפקח מוציא אותו מיד
      if (P.foot && inLions(P.u, P.v)) { if ((lionT += dt) > 0.6) { lionT = 0; const [x, z] = safW(12, 52); call('player', 'teleport', x, z, Math.PI / 2); toast('הפקח הסיע אותך אל הכפר. באזור האריות נשארים ברכב', 'warn'); } } else lionT = 0;
      if (dist > 0 && !shown && !feed) return; const inp = ctx.input;
      if (camera.busy() || vet.prompting()) { if (!vet.prompting()) prompt(null); return; }
      if (tick % 6 === 0 || inp.pressed('action')) { const b = busyUi(); sub = !b && dist === 0 && P.y < site.y.deck + 12 ? camera.subject(P, isNew) : null; target = b || dist > 0 ? null : find(); prompt(target ? { keys: target.keys, text: target.text, sub: target.sub } : null); if (target && target.act && inp.pressed('action')) { inp.consume('action'); const f = target.act; prompt(null); f(); } }
      void warnT;
    },
    frame(dt) { camera.frame(); vet.frame(dt); }, leave() { prompt(null); stopFeed(); camera.end(); },
    list: () => KINDS.map((k) => ({ kind: k, name: ONE[k], many: NAMES[k], stars: S.photos[k] || 0 })),
    save: () => JSON.parse(JSON.stringify(S)),
    load(s) { stopFeed(); for (const a of herds.list) if (a.extra && a.slot > 0 && !a.off) herds.release(a); Object.assign(S, { photos: {}, pass: false, tours: 0, fed: 0, leaves: 0, prize: false, added: {}, till: 0, vet: {}, seen: false }, s || {}); for (const k in S.added) for (let i = 0; i < Math.min(ADD_MAX, S.added[k]); i++) if (ADD[k]) place(k, i); },
  };
}
