// מה שקורה בעסקים שלך באמת, במקום עצמו: משלוח שמחכה על המדרכה וסוחבים אותו ביד, תקלה שמתקנים, ולקוח גדול שעומד ליד הדלת ומתמקח.
// וגם העובד ששכרת: עומד ליד הדלת בשעות הפתיחה ומספר מה המצב. אירוע אחד בכל רגע, כל 8–13 שעות משחק, ורק כשאין משימה.
// עד שמטפלים במשלוח או בתקלה — חצי מההכנסה. אפשר גם להזמין טכנאי מהטלפון. התוכן והמספרים: data/economy/events.json.
// הפעולות — F ליד הדבר עצמו (ui.addPlace). הציור: live_props.js; האנשים: peds.setGuests — באותן רשתות של הולכי הרגל, בלי קריאת ציור נוספת.
import { makeLook } from '../peds/sim.js';
import { crateMesh, cratesMesh, faultMesh, dropMesh, glowMesh, CRATE } from './live_props.js';

const PLACE = 'biz-live', WALL = 1.1, // האירועים רק בחנויות, שם הדלת 1.1 מ' מהקיר
  SEE = 170, NEAR = 26;
const WORKER_COLOR = [0.9, 0.46, 0.0]; // האפודה של העובדים: זהב טורבו (ליניארי)
const VEST = 1024, HELD = 16 | 32 | 64 | 128 | 65536 | 131072 | 262144 | 524288, TOPS = 256 | 512 | 2048 | 4194304;

export function createLive({ ctx, cfg, call, money, change, hold }) {
  let D = null;               // events.json
  let ev = null;              // {id, kind: 'delivery'|'fault'|'customer', t0, left (ארגזים שנשארו)}
  let gap = 6;                // שעות עד האירוע הבא
  let seed = 1;
  let back = [];              // לקוחות שיחזרו: {id, at}
  let V = null;               // מה שמצויר עכשיו: {meshes, spots…}
  let carry = null;           // הארגז שביד
  let work = 0, choiceId = null, placeKey = '';
  let list = [], menKey = '', shown = false, greetAt = new Map(), clock = 0;
  const stand = new Map(); // עסק → איפה העובד עומד ואיך הוא נראה (מחשבים שוב רק כשהסניף הקרוב מתחלף)
  const fmt = new Intl.NumberFormat('he-IL');
  const nis = (n) => '₪' + fmt.format(Math.round(n));
  const absHour = () => (ctx.clock.day - 1) * 24 + Math.floor(ctx.clock.tod);
  const toast = (t, kind = 'info', icon = 'shop', ms = 5200) => call('ui', 'toast', t, { kind, icon, ms });
  const rand = () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 13), 0x297a2d39); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const income = (id) => hold.unit(hold.by.get(id)); // הכנסה של סניף אחד: האירוע קורה בסניף, לא ברשת כולה
  /** הדלת של הסניף שבו האירוע */
  const evDoor = () => hold.doorOf(ev.id, ev.bid);
  /** התשלום על אירוע: סכום קבוע ועוד כמה שעות הכנסה — כדי שגם במכולת קטנה ישתלם לעצור */
  const worth = (id, r) => Math.round((r.base + r.income * income(id)) / 10) * 10;
  const foot = () => call('player', 'mode') === 'foot';
  const open = () => ctx.clock.tod >= D.openHours[0] && ctx.clock.tod < D.openHours[1];
  const busy = () => !!call('missions', 'active') || (call('police', 'wanted') || 0) > 0;
  const pay = (id, n) => { change(n, 'business:event:' + id, 'business'); hold.biz[id].earned += n; };

  // ---------- המקום: ליד הדלת, על המדרכה ולא בתוך קיר או בכביש ----------
  const ground = (x, z) => (call('world', 'heightAt', x, z) || 0) + (call('city', 'standLift', x, z) || 0);
  function inBuilding(x, z) {
    for (const b of call('city', 'polysNear', x, z, 0.4) || []) {
      const R = b.ring; let ins = false;
      for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[j][1] > z) !== (R[i][1] > z) && x < ((R[i][0] - R[j][0]) * (z - R[j][1])) / (R[i][1] - R[j][1]) + R[j][0]) ins = !ins;
      if (ins) return true;
    }
    return false;
  }
  /** נקודה מול הדלת: along — לאורך הקיר, out — החוצה מהקו של הדלת */
  function at(a, along, out) {
    const [x, z, nx, nz] = a.door, px = x - nz * along + nx * out, pz = z + nx * along + nz * out;
    return { x: px, z: pz, y: ground(px, pz), h: Math.atan2(-nx, nz), yaw: Math.atan2(nx, nz) };
  }
  const clear = (q) => !inBuilding(q.x, q.z) && !call('city', 'onRoad', q.x, q.z);
  const pick = (a, tries) => { for (const [s, o] of tries) { const q = at(a, s, o); if (clear(q)) return q; } return at(a, ...tries[tries.length - 1]); };

  // ---------- הציור ----------
  function show() {
    hide();
    if (!ev) return;
    const a = { ...hold.by.get(ev.id), door: evDoor() };
    V = { meshes: [], key: ev.id + ev.kind, door: a.door };
    const add = (m) => { V.meshes.push(m); call('render', 'add', m); return m; };
    if (ev.kind === 'delivery') {
      V.pile = pick(a, [[4.8, 1.6], [-4.8, 1.6], [4.6, 0.2], [-4.6, 0.2], [2.6, 0]]);
      V.drop = pick(a, [[-3.1, -0.55], [3.1, -0.55], [-2.4, -0.5]]);
      crates();
    } else if (ev.kind === 'fault') {
      // הקיר: מאחורי הנקודה יש בניין
      const wall = [-4.4, 4.4, -5, 3.7, -3.9].map((s) => at(a, s, -WALL)).find((q) => { const [, , nx, nz] = a.door; return inBuilding(q.x - nx * 0.5, q.z - nz * 0.5) && !inBuilding(q.x + nx * 0.5, q.z + nz * 0.5); }) || at(a, -3.4, -WALL);
      const kind = D.shops[ev.id].fault[1];
      V.wall = wall; V.spot = { x: wall.x + a.door[2] * 1.0, z: wall.z + a.door[3] * 1.0 };
      add(faultMesh(kind, wall.x, ground(V.spot.x, V.spot.z), wall.z, wall.h));
      V.fx = add(kind === 'box' ? glowMesh() : dropMesh()); V.fxKind = kind;
      V.fxY = ground(V.spot.x, V.spot.z);
    } else V.man = pick(a, [[1.35, 1.0], [-1.35, 1.0], [1.35, 0.2]]);
    people(true);
  }
  function crates() {
    for (const m of V.meshes) { call('render', 'remove', m); m.geometry.dispose(); }
    V.meshes.length = 0;
    const L = [], N = D.delivery.crates, inside = N - ev.left - (carry ? 1 : 0);
    const stack = (q, n, k0) => { for (let i = 0; i < n; i++) { const up = i === 2 ? 1 : 0, s = up ? 0 : i ? 0.31 : -0.31; L.push({ x: q.x + Math.cos(q.h) * s, y: q.y + up * CRATE.h, z: q.z + Math.sin(q.h) * s, h: q.h + ((i + k0) % 2 ? 0.14 : -0.1) }); } };
    stack(V.pile, ev.left, 0); stack(V.drop, inside, 1);
    if (!L.length) return;
    const m = cratesMesh(L, call('render', 'quality') !== 'low'); V.meshes.push(m); call('render', 'add', m);
  }
  function hide() {
    if (!V) return;
    for (const m of V.meshes) { call('render', 'remove', m); m.geometry.dispose(); }
    V = null; people(true);
  }

  // ---------- העובדים והלקוח ----------
  function look(n, worker) {
    const L = makeLook(n, true, 'man'), at = L.at;
    L.flags &= ~HELD;
    if (worker) { L.flags = (L.flags & ~TOPS) | VEST; at.iCoat = [...WORKER_COLOR, 0]; at.iShirt = [0.82, 0.82, 0.8, 0]; }
    at.iAcc[3] = L.flags;
    return L;
  }
  const hash = (s) => { let h = 5; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return (h % 9000) + 1; };
  function people(force) {
    // לכל עסק עובד אחד ברחוב: ליד הסניף שלך הקרוב לשחקן
    const W = [], p = open() && call('player', 'position');
    if (p) for (const a of hold.list) if (hold.biz[a.id].w && hold.biz[a.id].owned) { const q = hold.nearestOwned(a.id, p); if (q) W.push({ id: a.id, bid: q.bid, door: [q.x, q.z, q.nx, q.nz] }); }
    const key = W.map((a) => a.id + '@' + a.bid + hold.biz[a.id].w).join() + (V && V.man ? '|' + ev.id + ev.t0 : '');
    if (key === menKey && !force) return;
    menKey = key;
    list.length = 0;
    for (const a of W) {
      const k = a.id + '@' + a.bid, w = hold.biz[a.id].w, old = stand.get(a.id);
      if (!old || old.k !== k || old.w !== w) stand.set(a.id, { k, w, q: { ...pick(a, [[2.75, 0.1], [-2.75, 0.1], [2.2, 0.4]]), id: a.id, look: old && old.w === w ? old.q.look : look(hash(a.id + w), true) } });
      list.push(stand.get(a.id).q);
    }
    if (V && V.man) list.push({ ...V.man, look: look(hash(ev.id + ev.t0), false) });
    call('peds', 'setGuests', list);
  }

  // ---------- האירוע ----------
  function choose() {
    const p = call('player', 'position') || { x: 0, z: 0 };
    const own = hold.list.filter((a) => a.group === 'biz' && hold.biz[a.id].owned && D.shops[a.id] && hold.nearestOwned(a.id, p));
    if (!own.length) return null;
    const at = own.map((a) => hold.nearestOwned(a.id, p)); // בסניף שלך הקרוב לשחקן
    const w = at.map((q) => (Math.hypot(q.x - p.x, q.z - p.z) < 450 ? 3 : 1));
    let r = rand() * w.reduce((x, y) => x + y, 0), i = 0;
    while (i < own.length - 1 && (r -= w[i]) > 0) i++;
    const id = own[i].id, wk = hold.biz[id].w;
    const k = { delivery: 1, fault: wk === 'careful' ? D.careful : 1, customer: wk === 'kind' ? 1.8 : 1 };
    r = rand() * (k.delivery + k.fault + k.customer);
    return { id, bid: at[i].bid, kind: r < k.delivery ? 'delivery' : r < k.delivery + k.fault ? 'fault' : 'customer' };
  }
  const TEXT = {
    delivery: (id) => `הגיעו ${D.shops[id].goods} ומחכים על המדרכה. צריך להכניס אותם`,
    fault: (id) => `${D.shops[id].fault[0]}. עד התיקון נכנסת רק חצי מההכנסה${hold.have(hold.by.get(id)) > 1 ? ' של הסניף הזה' : ''}`,
    customer: () => 'לקוח גדול מחכה לך ליד הדלת ורוצה לסגור איתך מחיר',
  };
  function start(id, kind, bid) {
    if (ev) finish(null);
    if (bid == null || !hold.mine(id, bid)) bid = (hold.nearestOwned(id, call('player', 'position') || { x: 0, z: 0 }) || {}).bid;
    if (bid == null) return false; // רק הסניף שבקניון: אין מדרכה לפני הדלת
    ev = { id, bid, kind, t0: absHour(), left: kind === 'delivery' ? D.delivery.crates : 0 };
    show();
    toast(`${hold.by.get(id).name}: ${TEXT[kind](id)}`, 'warn', kind === 'fault' ? 'wrench' : 'shop', 7000);
    ctx.emit('business:event', { id, kind });
    return true;
  }
  /** result: 'done' — השחקן טיפל; null — נגמר לבד */
  function finish(result) {
    if (!ev) return;
    const e = ev;
    drop(); stopWork(); closeChoice();
    ev = null; hide(); place(null);
    gap = D.gapHours[0] + Math.floor(rand() * (D.gapHours[1] - D.gapHours[0] + 1));
    ctx.emit('business:event-done', { id: e.id, kind: e.kind, result });
  }
  function reward(id, r, text) {
    const n = worth(id, r);
    pay(id, n);
    toast(`${text} · ${nis(n)}+`, 'ok', 'coin');
    return n;
  }

  // ---------- הפעולות (F) ----------
  function lift() {
    if (carry || !ev.left) return;
    carry = crateMesh();
    ev.left--;
    crates();
    call('player', 'setAction', 'carryHeavy', { prop: carry });
  }
  // מורידים מהידיים; putBack — חוזר לערימה (נכנסו לרכב, התרחקו, התחילה משימה)
  function drop(putBack = false) {
    if (!carry) return;
    call('player', 'setAction', null, { prop: null });
    carry.geometry.dispose(); carry = null;
    if (putBack && ev) { ev.left++; crates(); }
  }
  function putDown() {
    drop();
    crates();
    if (ev.left) return;
    const id = ev.id, name = hold.by.get(id).name;
    finish('done');
    reward(id, D.delivery, `${name}: הסחורה בפנים, והמדפים מלאים`);
  }
  function startWork() {
    if (work > 0) return;
    work = D.fault.workSec;
    call('player', 'gaze', V.wall.x, V.fxY + 1.3, V.wall.z);
    call('player', 'setAction', 'work', {});
    call('player', 'setControlEnabled', false);
  }
  function stopWork() {
    if (!(work > 0)) return;
    work = 0;
    call('player', 'setAction', null, { prop: null });
    call('player', 'setControlEnabled', true);
  }
  function offers() {
    const C = D.customer, id = ev.id, nis1 = (k) => nis(worth(id, C[k]));
    return [
      { id: 'full', label: `מחיר מלא · ${nis1('full')} — אולי ילך` },
      { id: 'deal', label: `הנחה ללקוח גדול · ${nis1('deal')}, בטוח` },
      { id: 'gift', label: `מחיר עלות · ${nis1('gift')} — ויחזור אליך` },
    ];
  }
  function talk() {
    choiceId = 'biz-event:' + ev.id + ':' + ev.t0;
    call('ui', 'choice', choiceId, `הלקוח: "${D.shops[ev.id].order}"`, offers().map(({ id, label }) => ({ id, label })));
  }
  function closeChoice() { if (choiceId) { const c = choiceId; choiceId = null; call('ui', 'closeChoice', c); } }
  function answer(k) {
    const o = offers().find((x) => x.id === k);
    if (!o) return;
    const id = ev.id, C = D.customer;
    if (k === 'full' && rand() > (hold.biz[id].w === 'kind' ? C.full.chanceKind : C.full.chance)) { finish('left'); toast('הלקוח: "יקר לי. אולי בפעם אחרת." והלך', 'warn', 'person'); return; }
    if (k === 'gift') back.push({ id, at: absHour() + C.gift.returnHours });
    finish('done');
    reward(id, C[k], k === 'gift' ? 'הלקוח: "לא אשכח לך את זה!"' : k === 'full' ? 'הלקוח: "מגיע לך. סגרנו!"' : 'הלקוח: "מחיר הוגן. סגרנו!"');
  }
  ctx.on('ui:choice', (e) => { if (e && choiceId && e.id === choiceId) { choiceId = null; if (ev) answer(e.choice); } });

  // ההנחיה הקרובה: נקודה אחת בכל רגע, לפי השלב
  function place(def) {
    const key = def ? `${def.name}|${Math.round(def.x * 4)}|${Math.round(def.z * 4)}` : '';
    if (key === placeKey) return;
    placeKey = key;
    if (!def) { call('ui', 'removePlace', PLACE); return; }
    call('ui', 'addPlace', { id: PLACE, r: 2.3, when: foot, ...def, open: () => { def.run(); return true; } });
  }
  function hint() {
    if (!V || busy() || work > 0) return place(null);
    const name = hold.by.get(ev.id).name;
    if (ev.kind === 'delivery') {
      if (carry) place({ name: 'להניח את הארגז', sub: name, x: V.drop.x, z: V.drop.z, run: putDown });
      else place({ name: 'להרים ארגז', sub: `נשארו ${ev.left} · ${name}`, x: V.pile.x, z: V.pile.z, run: lift });
    } else if (ev.kind === 'fault') place({ name: 'לתקן', sub: D.shops[ev.id].fault[0], x: V.spot.x, z: V.spot.z, run: startWork });
    else place({ name: 'לדבר עם הלקוח', sub: name, x: V.man.x, z: V.man.z, run: talk });
  }

  // העובד מברך כשמתקרבים אליו ברגל — פעם בשש שעות משחק
  function greet(p) {
    if (!foot() || busy()) return;
    for (const m of list) {
      if (!m.id || Math.hypot(m.x - p.x, m.z - p.z) > 3.4) continue;
      const h = absHour();
      if (h - (greetAt.get(m.id) ?? -99) < 6) return;
      greetAt.set(m.id, h);
      const c = hold.api.worker(m.id);
      if (c) toast(`${c.name}: "${D.greet[(h + hash(m.id)) % D.greet.length]}"`, 'info', 'person', 4200);
      return;
    }
  }

  const technician = () => Math.max(10, Math.round((income(ev.id) * D.fault.technician) / 10) * 10);
  const api = {
    /** האירוע הפעיל: {id, kind, name, text, x, z, slow, technician?} או null */
    businessEvent: () => (ev ? { id: ev.id, kind: ev.kind, name: hold.by.get(ev.id).name, text: TEXT[ev.kind](ev.id), x: evDoor()[0], z: evDoor()[1], bid: ev.bid, left: ev.left, technician: ev.kind === 'fault' ? technician() : null } : null),
    /** טכנאי מהטלפון: מתקן מרחוק תמורת 3 שעות הכנסה */
    callTechnician() {
      if (!ev || ev.kind !== 'fault' || money() < technician()) return false;
      const n = technician(), name = hold.by.get(ev.id).name;
      change(-n, 'business:technician:' + ev.id, 'business');
      finish('technician');
      toast(`${name}: הטכנאי תיקן. ההכנסה חזרה לעצמה`, 'ok', 'wrench');
      return true;
    },
    /** לבדיקות ולסיפור: להתחיל אירוע בעסק שבבעלותך */
    startBusinessEvent: (id, kind, bid) => (D && TEXT[kind] && D.shops[id] && hold.api.own(id) ? start(id, kind, bid) : false),
  };

  return {
    api,
    async init() { D = await ctx.data.json('economy/events.json'); hold.setSlow((id) => (D && ev && ev.id === id && ev.kind !== 'customer' ? 1 - (1 - D.slow) / Math.max(1, hold.have(hold.by.get(id))) : 1)); }, // התקלה עוצרת סניף אחד
    hour() {
      if (!D) return;
      const h = absHour();
      for (const b of back.filter((x) => x.at <= h)) if (hold.api.own(b.id)) { const n = worth(b.id, D.customer.gift.back); hold.toTill(b.id, n); toast(`${hold.by.get(b.id).name}: הלקוח הגדול חזר וקנה שוב · ${nis(n)} בקופה`, 'ok', 'person'); }
      back = back.filter((x) => x.at > h);
      if (ev) {
        if (!hold.mine(ev.id, ev.bid)) finish(null);
        else if (h - ev.t0 >= D.expireHours && !carry && !(work > 0)) {
          const n = hold.by.get(ev.id).name, k = ev.kind;
          finish(null);
          toast(k === 'customer' ? `${n}: הלקוח הגדול התעייף והלך` : `${n}: השכנים עזרו, והכול חזר לפעול`, 'info');
        }
        return;
      }
      if (gap > 0) gap--;
      if (gap > 0 || !open() || busy()) return;
      const c = choose();
      if (c) start(c.id, c.kind, c.bid);
    },
    changed() { if (ev && !hold.mine(ev.id, ev.bid)) finish(null); if (D) people(); },
    /** פעם ברבע שנייה */
    slowStep() {
      if (!D) return;
      const p = call('player', 'position');
      if (!p) return;
      people();
      shown = list.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < SEE);
      if (carry && (!foot() || busy() || Math.hypot(V.drop.x - p.x, V.drop.z - p.z) > NEAR)) drop(true);
      if (V) hint(); else place(null);
      if (shown) greet(p);
    },
    update(dt) {
      if (!(work > 0)) return;
      work -= dt;
      if (work > 0) { if (busy() || !foot()) stopWork(); return; }
      work = 0.001; stopWork();
      const id = ev.id;
      finish('done');
      reward(id, D.fault, `${hold.by.get(id).name}: תיקנת במו ידיך`);
    },
    frame() {
      if (!V || !V.fx) return;
      clock = ctx.clock.t;
      {
        const m = V.fx, [, , nx, nz] = V.door, c = Math.cos(V.wall.h), s = Math.sin(V.wall.h);
        if (V.fxKind === 'box') { m.position.set(V.wall.x + nx * 0.1, V.fxY + 1.82, V.wall.z + nz * 0.1); m.visible = Math.sin(clock * 7) > 0; }
        else { const k = (clock * 1.7) % 1; m.position.set(V.wall.x + 0.42 * c - 0.12 * s, V.fxY + 1.4 - 1.1 * k * k, V.wall.z + 0.42 * s + 0.12 * c); }
        m.rotation.y = -V.wall.h;
      }
    },
    save: () => ({ ev: ev ? { ...ev, left: ev.left + (carry ? 1 : 0) } : null, gap, seed, back: back.slice(-8) }),
    load(s) {
      drop(); stopWork(); closeChoice(); hide(); place(null);
      ev = null; gap = 6; back = [];
      if (!s) { people(true); return; }
      if (Number.isFinite(s.gap)) gap = Math.max(0, Math.min(24, s.gap));
      if (Number.isFinite(s.seed)) seed = s.seed >>> 0;
      if (Array.isArray(s.back)) back = s.back.filter((b) => b && hold.by.has(b.id) && Number.isFinite(b.at));
      const e = s.ev;
      if (D && e && D.shops[e.id] && TEXT[e.kind] && hold.api.own(e.id)) ev = { id: e.id, bid: hold.mine(e.id, e.bid) ? e.bid : (hold.nearestOwned(e.id, { x: 0, z: 0 }) || {}).bid, kind: e.kind, t0: Number(e.t0) || absHour(), left: e.kind === 'delivery' ? Math.max(1, Math.min(D.delivery.crates, e.left | 0)) : 0 };
      if (ev && ev.bid == null) ev = null;
      show(); people(true);
    },
    info: () => ({ ev: ev ? ev.id + ':' + ev.kind + ':' + ev.left : null, choice: choiceId, gap, people: list.length, shown, carry: !!carry, work: work > 0, spot: V ? V.pile && !carry ? V.pile : V.drop || V.spot || V.man : null }),
    dispose() { drop(); stopWork(); hide(); call('peds', 'setGuests', []); },
  };
}
