// הפרסים בזמן משחק (מכונה 87): משלמים, מעניקים ציוד ולבוש, מסמנים את דג היום במפה, מקבלים הזמנות ומנהלים את התחרות
// השבועית. הכללים עצמם — prizes.js; מה שרואים בעולם — rewards_world.js. הכול עובד מול ctx.api ומהאירועים.
import * as P from './prizes.js';
import * as state from './state.js';
import { collector } from '../models/collector.js';
import { createContestScene, createTruckPaint } from './rewards_world.js';

const money = (n) => '₪' + Math.round(n).toLocaleString('he-IL');
const kgText = (kg) => (kg >= 10 ? Math.round(kg) : Math.round(kg * 100) / 100) + ' ק״ג';
const hhmm = (h) => String(Math.floor(h)).padStart(2, '0') + ':00';

export function createRewards(ctx, { api, call, toast, data, cfg, list, S, clock, take, openContest, placeName }) {
  const F = (fn, ...a) => call('fishing', fn, ...a);
  const day = () => clock().day || 1, tod = () => clock().tod;
  const pz = () => S().pz;
  const byId = new Map(list.map((q) => [q.id, q]));
  const nameOf = (id) => (byId.get(id) || {}).name || id;
  const has = (album) => pz().albums[album] != null;
  let scene = null, truck = null, marked = '', toldDay = 0, toldContest = 0;

  // כשמישהו מדבר (שיחה בסיפור) ההודעה מחכה — הכסף כבר בחשבון (בקשת מכונה 68)
  const waiting = [];
  const talking = () => !!call('audio', 'speaking');
  const say = (text, o) => (talking() ? waiting.push([text, o]) : toast(text, o));
  const flush = () => { if (waiting.length && !talking()) for (const [t, o] of waiting.splice(0)) toast(t, o); };

  function flag(name) { if (!call('missions', 'flag', name)) call('missions', 'setFlag', name, true); }
  function pay(n, kind, id, name, text, ms = 5200) {
    if (n > 0) call('economy', 'add', n, 'fishing:פרס — ' + name);
    if (text) say(text + (n > 0 ? ' · +' + money(n) : ''), { kind: 'ok', icon: 'trophy', ms });
    ctx.emit('fishing:prize', { kind, id, name, money: n });
  }

  // ---------- ציוד ולבוש: מה שאלבום נתן, בכל פעם שחסר (גם אחרי טעינה) ----------
  function outfit() {
    const A = api('player'), W = A && A.wardrobe;
    if (!W || !W.own || !has('shore')) return;
    if (W.owned('coat-fisher')) return;
    W.own('coat-fisher'); W.own('cap-fisher'); W.wear('coat-fisher'); W.wear('cap-fisher');
  }
  function gear() { collector.on = has('pond'); outfit(); }

  // ---------- הישגים ואלבומים ----------
  function check() {
    const st = S();
    for (const a of state.unlock(st, data.achievements, day())) {
      pz().paid[a.id] = a.money || 0;
      pay(a.money || 0, 'achievement', a.id, a.name, `הישג חדש: ${a.name} — ${a.desc}`);
    }
    for (const a of P.unlockAlbums(pz(), cfg.albums, list, st.log, day())) {
      pay(a.money, 'album', a.id, a.name, `${a.name} הושלם! הפרס: ${a.prize}`, 7500);
      flag('fish_album_' + a.id);
    }
    gear();
  }

  // ---------- תפיסה ----------
  // res — מ-state.record: {record, newSpecies}
  function landed(e, res) {
    const d = day(), first = res.newSpecies, p = pz();
    P.note(p, { ...e, record: res.big }, d, first);
    flag('fish_first');
    // מקום דיג חדש — גם זה נרשם ומשתלם (משהו חדש בכל פעם שזזים)
    if (e.spot && e.spot !== 'free' && !p.places[e.spot]) {
      p.places[e.spot] = d;
      if (Object.keys(p.places).length > 1) pay(cfg.place, 'place', e.spot, placeName(e.spot), `מקום דיג חדש ביומן: ${placeName(e.spot)}`, 4200);
    }
    if (first && byId.has(e.id)) pay(cfg.first, 'first', e.id, nameOf(e.id), `מדבקה חדשה ביומן: ${nameOf(e.id)}`, 4200);
    else if (res.big) { say(`שיא אישי ב${nameOf(e.id)}! גביע חדש על המדף בבית`, { kind: 'ok', icon: 'trophy', ms: 4200 }); flag('fish_record'); }
    const f = p.dayFish;
    if (f && f.day === d && !f.caught && e.spot === f.spot && e.id === f.id && (e.len || 0) >= f.len * 0.95) {
      f.caught = true; p.dayfish += 1; flag('fish_dayfish');
      const bonus = Math.min(cfg.dayFish.cap, Math.round((e.value || 0) * cfg.dayFish.bonus));
      pay(bonus, 'dayfish', e.id, nameOf(e.id), `תפסת את ${f.giant ? 'הדג הענק' : 'דג היום'}: ${nameOf(e.id)}!`, 6500);
    }
    // הרבה אותם דגים: איך פוגשים אחרים
    p.streak = first ? 0 : p.streak + 1;
    if (p.streak === 10) say('עשרה דגים בלי מין חדש. כדאי להחליף פיתיון (C) או לעבור לעמדה אחרת', { icon: 'fish', ms: 6500 });
    const c = p.contest;
    if (c && c.day === d && !c.done && tod() < cfg.contest.to && onPier(e.spot) && (e.kg || 0) > c.best) {
      c.best = e.kg; c.id = e.id;
      const i = P.standings(cfg.contest, d, tod(), c.best).findIndex((r) => r.me);
      toast(`לוח התחרות: ${nameOf(e.id)} ${kgText(e.kg)} — כרגע מקום ${i + 1}`, { icon: 'trophy', ms: 4500 });
    }
    check();
  }
  const onPier = (spot) => /^(marina|breakwater|island|free)/.test(spot || '');

  // הדג שנושך בעמדה של דג היום הוא הדג המיוחד (עד שתופסים אותו)
  function special(fish, spot) {
    const f = pz().dayFish;
    // באמצע משימה של הסיפור הראשי הדג נשאר מה שהסיפור צריך
    const m = call('missions', 'active');
    if (!fish || !f || f.day !== day() || f.caught || spot !== f.spot || (m && /^[mhg]\d/.test(m.id || ''))) return fish;
    const sp = byId.get(f.id), eng = F('engine');
    if (!sp) return fish;
    const len = f.len, kg = Math.round((eng ? eng.weightKg(f.id, len) : fish.kg) * 100) / 100;
    // valueOf — המחיר של המשחק הקודם; price — בשקלים של היום (market.js של 84)
    const value = eng ? F('price', eng.valueOf(f.id, 3, len)) || fish.value : fish.value;
    return { ...fish, id: f.id, name: sp.name, len, kg, value, size: 3, sizeName: eng ? eng.SIZES[3] : fish.sizeName, keep: true };
  }
  // ההפלגה הראשונה בסירה שכורה
  function sailed() {
    const p = pz();
    if (p.places.boat) return;
    p.places.boat = day();
    pay(cfg.boat, 'place', 'boat', 'הפלגה ראשונה', 'הפלגה ראשונה לדיג! נרשם ביומן', 4500);
  }
  const placeBusy = (x, z) => !!scene && Math.hypot(x - scene.at.x, z - scene.at.z) < 3.4;
  const rentFactor = () => { const a = cfg.albums.find((q) => q.id === 'sea'); return has('sea') && a ? 1 - a.off : 1; };

  // ---------- הזמנות ----------
  const fishable = () => list.filter((s) => [].concat(s.water).some((w) => w !== 'sea') || F('licence', 'FISH-OFF') === 'owned');
  const todayOrders = () => (S().counts.total < cfg.orders.after ? [] : P.orders(pz(), cfg.orders, day(), fishable()));
  const buyer = (id) => cfg.orders.buyers.find((b) => b.id === id) || cfg.orders.buyers[0];
  function deliver(o) {
    if (o.done || tod() >= cfg.orders.until) return false;
    const fish = take(o.id, buyer(o.buyer).counter, cfg.orders.pay);
    if (!fish) { toast(`אין בצידנית ${nameOf(o.id)}`, { icon: 'info' }); return false; }
    o.done = true; pz().ordersDone += 1;
    toast(`${buyer(o.buyer).name}: "בדיוק מה שהזמנתי!" · ${nameOf(o.id)} במחיר כפול · +${money(fish.paid)}`, { kind: 'ok', icon: 'coin', ms: 5500 });
    ctx.emit('fishing:prize', { kind: 'order', id: o.id, name: nameOf(o.id), money: fish.paid });
    check();
    return true;
  }
  // לתפריט של דוכן: ההזמנות שמוסרים בו
  function orderOptions(counter, has) {
    if (tod() >= cfg.orders.until) return [];
    return todayOrders().filter((o) => !o.done && buyer(o.buyer).counter === counter && has(o.id))
      .map((o) => ({ label: `למסור הזמנה: ${nameOf(o.id)} — מחיר כפול`, run: () => deliver(o) }));
  }

  // ---------- התחרות השבועית ----------
  const contestOpen = () => P.isContestDay(cfg.contest, day()) && tod() >= cfg.contest.from && tod() < cfg.contest.to;
  function register() {
    if (!contestOpen()) return false;
    const p = pz();
    if (!p.contest || p.contest.day !== day()) p.contest = { day: day(), best: 0, id: null, done: false, place: 0 };
    toast(`נרשמת לתחרות. הדג הכבד ביותר מהמזח עד ${hhmm(cfg.contest.to)} מנצח`, { icon: 'trophy', ms: 5200 });
    return true;
  }
  function end() {
    const r = P.finish(cfg.contest, pz());
    if (!r) return null;
    const best = r.table[0];
    ctx.emit('fishing:contest', { place: r.place, name: best.name, kg: best.kg });
    if (r.place) { if (r.place === 1) flag('fish_contest_won'); pay(r.money, 'contest', String(r.place), 'תחרות הדיג', `תחרות הדיג: סיימת במקום ${r.place}${r.place === 1 ? ' — הגביע שלך!' : ''}`, 7000); }
    else toast(`תחרות הדיג נגמרה. ניצח ${best.name} עם ${kgText(best.kg)}. בשבוע הבא!`, { icon: 'trophy', ms: 6000 });
    check();
    return r;
  }
  function contestMenu() {
    const p = pz(), d = day(), c = p.contest, open = contestOpen(), mine = c && c.day === d;
    const table = open && mine ? P.standings(cfg.contest, d, tod(), c.best).map((r, i) => `${i + 1}. ${r.name} ${r.kg ? kgText(r.kg) : '—'}`).join(' · ') : '';
    const opts = [];
    if (open && !mine) opts.push({ label: 'להירשם לתחרות (חינם)', run: register });
    if (open && mine && !c.done) opts.push({ label: 'לסיים ולשקול עכשיו', run: end });
    return { title: open ? (table || `תחרות הדיג — היום עד ${hhmm(cfg.contest.to)}`) : `תחרות הדיג הבאה: יום ${P.nextContest(cfg.contest, d, tod())}`, opts };
  }

  // ---------- פעם בשנייה ----------
  function tick() {
    flush();
    const d = day(), p = pz(), total = S().counts.total;
    // תחרות שנרשמו אליה והיום שלה עבר
    if (p.contest && !p.contest.done && (p.contest.day < d || (p.contest.day === d && tod() >= cfg.contest.to))) end();
    if (total >= cfg.dayFish.after) {
      const spots = (F('spots') || []).filter((s) => !s.boat && !s.free && Number.isFinite(s.x));
      const f = P.dayFish(p, cfg.dayFish, d, spots, list);
      const s = f && !f.caught && spots.find((q) => q.id === f.spot);
      const key = s ? `${d}:${f.spot}:${f.id}` : '';
      if (key !== marked) {
        marked = key;
        if (s) call('ui', 'setMarker', 'fish_day', { x: s.x, z: s.z, kind: 'poi', icon: 'star', color: f.giant ? '#e2572b' : '#e0a92e', label: `${f.giant ? 'דג ענק' : 'דג היום'}: ${nameOf(f.id)}` });
        else call('ui', 'removeMarker', 'fish_day');
      }
      if (s && toldDay !== d && tod() >= 6) { toldDay = d; toast(`${f.giant ? 'נראה דג ענק' : 'דג היום'}: ${nameOf(f.id)} ב${s.name}. מסומן במפה`, { icon: 'star', ms: 6000 }); }
    }
    if (total >= cfg.orders.after && p.orders.day !== d && tod() >= 7 && tod() < cfg.orders.until) {
      const o = todayOrders();
      if (o.length) toast(`הזמנות היום: ${o.map((q) => nameOf(q.id)).join(' ו')} — מחיר כפול עד ${hhmm(cfg.orders.until)}. הפרטים ביומן הדגים`, { icon: 'book', ms: 6500 });
    }
    if (contestOpen() && total > 0 && toldContest !== d) { toldContest = d; toast(`היום תחרות הדיג במזח המרינה, עד ${hhmm(cfg.contest.to)}`, { icon: 'trophy', ms: 6000 }); }
    scenes();
    gear();
  }

  // ---------- בעולם ----------
  function scenes() {
    const Pl = api('player'), pos = Pl && Pl.position && Pl.position();
    const s = (F('spots') || []).find((q) => q.id === 'marina_4');
    const want = !!s && !!pos && contestOpen() && Math.hypot(pos.x - s.x, pos.z - s.z) < 90;
    if (want && !scene) {
      try { scene = createContestScene({ call, spot: s, rivals: cfg.contest.rivals }); } catch (e) { ctx.warn('דיג: התחרות — ' + e.message); }
      if (scene) call('ui', 'addPlace', { id: 'fish-contest', name: 'תחרות הדיג', sub: 'לוח התוצאות וההרשמה', x: scene.at.x, z: scene.at.z, r: 3.2, when: () => call('player', 'mode') === 'foot', open: openContest });
    } else if (!want && scene) { scene.dispose(); scene = null; call('ui', 'removePlace', 'fish-contest'); }
    if (scene) scene.board(P.standings(cfg.contest, day(), tod(), pz().contest && pz().contest.day === day() ? pz().contest.best : 0), hhmm(cfg.contest.to));
    // הציור על הטנדר: על כל טנדר שהשחקן נוהג בו
    if (has('all')) {
      if (!truck) truck = createTruckPaint({ call });
      const vid = call('player', 'vehicle'), v = vid && call('vehicles', 'get', vid);
      if (v && /pickup/.test(v.type)) truck.paint(vid, v.type);
    }
  }

  function journal() {
    const p = pz(), d = day(), f = p.dayFish, spot = f && (F('spots') || []).find((q) => q.id === f.spot);
    const o = todayOrders();
    return {
      albums: P.albumState(cfg.albums, list, S().log).map((a) => ({ id: a.id, name: a.name, prize: a.prize, money: a.money, have: a.have, need: a.need, on: p.albums[a.id] != null })),
      first: cfg.first,
      records: Object.fromEntries(Object.entries(p.records).map(([k, r]) => [k, r ? { ...r, name: r.id ? nameOf(r.id) : null } : null])),
      orders: o.map((q) => ({ name: nameOf(q.id), buyer: buyer(q.buyer).name, counter: buyer(q.buyer).counter, done: q.done, until: cfg.orders.until })),
      dayFish: f && f.day === d ? { name: nameOf(f.id), spot: spot ? spot.name : '', giant: f.giant, caught: f.caught } : null,
      contest: { next: P.nextContest(cfg.contest, d, tod()), today: P.isContestDay(cfg.contest, d), from: cfg.contest.from, to: cfg.contest.to, money: cfg.contest.money, podiums: p.podiums.slice(), wins: p.wins },
      cups: p.cups,
    };
  }

  return {
    check, landed, special, rentFactor, placeBusy, sailed, orderOptions, deliver, todayOrders, contestMenu, register, end, tick, journal, gear,
    frame(night, t, cam) { if (scene) scene.frame(night, t, cam); },
    reset() { marked = ''; call('ui', 'removeMarker', 'fish_day'); if (scene) { scene.dispose(); scene = null; call('ui', 'removePlace', 'fish-contest'); } if (truck) { truck.dispose(); truck = null; } collector.on = false; },
    get scene() { return scene; }, get truck() { return truck; },
  };
}
