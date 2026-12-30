// "מסביב לדיג" (מכונה 87): מה שקורה אחרי שהדג עלה — יומן הדגים בטלפון, מכירה, רישיונות, משמרות, הישגים, קיר השיאים
// בבית ושלושת הסיפורים. המערכת 'fishing' (מכונה 84) יוצרת אותו פעם אחת: createLife(ctx) → {update, frame, save, load,
// dispose, api}. הכול עובד מול החוזה של ctx.api('fishing') ומאירועי fishing:*, בלי להיכנס לקוד של הדיג עצמו.
import * as state from './state.js';
import { current } from './current.js';
import { buildStand, standSteps, toWorld } from './stand.js';
import { createTransfer, cooler, disposeTree } from './show.js';
import { startShift, inHours, hoursText } from './shifts.js';
import { buildTrophyWall } from './trophy.js';
import { createStories } from './stories.js';
import { createBoatLicence } from './boat_licence.js';
import { createRewards } from './rewards.js';
import { nextGoal } from './goals.js';

const NEAR = 70, FAR = 100;
// המקומות של מכונה 86 (places/index.js → placesOf) — כשקיימים: שולחן המיון והביתן שלה, והדוכנים שלנו יושבים עליהם
const PLACES = import.meta.glob('../places/index.js'); // בלי תנאי: Vite מחליף רק את הקריאה עצמה
const money = (n) => '₪' + Math.round(n).toLocaleString('he-IL');

export function createLife(ctx) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { ctx.warn('דיג: ' + id + '.' + fn + ' — ' + (e && e.message)); return undefined; } };
  const F = (fn, ...a) => call('fishing', fn, ...a);
  let S = state.fresh();
  let data = null, voiceIdx = {}, speciesById = new Map();
  let stories = null, rewards = null, shift = null, menu = null, seq = 0, t = 0, slow = 0, trophy = null, trophyOn = false, disposed = false;
  const transfers = [];
  const stands = new Map(); // id → {def, S, obj}
  let placesOf = null, p86 = null;
  const toast = (text, o) => call('ui', 'toast', text, o);
  const clock = () => call('core', 'time') || { tod: ctx.clock ? ctx.clock.tod : 12, day: ctx.clock ? ctx.clock.day : 1, dayName: '' };
  const day = () => clock().day || 1;
  const rnd = () => ctx.rng('fishlife').next();
  const boats = createBoatLicence({ api, call, toast }); // רישיון הסירה: לתיק הרישיונות ולחנות הסירות

  // ---------- נתונים ----------
  async function init() {
    data = await ctx.data.json('fishing/life.json');
    if (!data) { ctx.warn('דיג: חסר data/fishing/life.json'); return false; }
    const [sp, sale, idx] = await Promise.all([ctx.data.json('fishing/species.json').catch(() => null), ctx.data.json(data.stories.sale).catch(() => null), ctx.data.json('voices/index.json').catch(() => null)]);
    voiceIdx = idx || {};
    data.lines = sale || {};
    speciesById = new Map(data.species.map((q) => [q.id, q]));
    // שמות הפיתיונות — מקור אחד: gear.json של מערכת הדיג (life.json מחזיק רק מזהים)
    const gear = await ctx.data.json('fishing/gear.json').catch(() => null);
    const baitName = new Map(((gear && gear.baits) || []).map((b) => [b.id, b.name.split(' — ')[0].replace(/ \(.*\)$/, '')]));
    for (const q of data.species) if (Array.isArray(q.bait)) q.bait = q.bait.map((id) => baitName.get(id) || id).join(' · ');
    // species.json של מכונה 84 גובר על אורך, שווי, שם ו-keep (מקור אחד למספרים)
    const list = sp ? (Array.isArray(sp) ? sp : sp.species || []) : [];
    for (const q of Array.isArray(list) ? list : []) {
      const d = q && speciesById.get(q.id);
      if (!d) continue;
      if (q.name) d.name = q.name;
      if (Number.isFinite(q.len ?? q.base)) d.len = q.len ?? q.base;
      if (Number.isFinite(q.value)) d.value = q.value;
      if (typeof q.keep === 'boolean') d.keep = q.keep;
    }
    stories = createStories({ call, data, state: () => S, licence: (id) => licence(id) === 'owned' });
    const seaData = await ctx.data.json('fishing/sea.json').catch(() => null);
    const placeName = (id) => { const s = (F('spots') || []).find((q) => q.id === id) || ((seaData && seaData.spots) || []).find((q) => q.id === id); return s ? s.name : id === 'SEA' ? 'הים הפתוח' : 'עמדת דיג'; };
    // הפרסים (prizes.json): הישגים נוספים, כסף להישגים הוותיקים, אלבומים, דג היום, הזמנות ותחרות
    const prizes = await ctx.data.json('fishing/prizes.json').catch(() => null);
    if (prizes) {
      data.achievements = [...data.achievements.map((a) => ({ ...a, money: prizes.achievementMoney[a.id] || 0 })), ...prizes.achievements];
      const all = (Array.isArray(list) && list.length ? list : data.species).map((q) => ({ ...q, base: q.base ?? q.len }));
      rewards = createRewards(ctx, { api, call, toast, data, cfg: prizes, list: all, S: () => S, clock, take, placeName, openContest: () => (rewards ? showMenu(rewards.contestMenu()) : false) });
    }
    for (const load of Object.values(PLACES)) await load().then((m) => { placesOf = m.placesOf; }).catch(() => {});
    ctx.emit('fishing:ready', {});
    return true;
  }
  const species = (id) => speciesById.get(id) || null;
  // הזמנה: דג אחד מהצידנית, במחיר כפול, ורואים אותו עובר לדוכן
  function take(id, counter, mult) {
    const r = F('take', id, counter, mult);
    if (!r) return null;
    S.sold.count += 1; S.sold.sum += r.paid;
    const st = stands.get(counter);
    if (st && st.obj) playTransfer(st.obj, toShow([r]));
    return r;
  }

  // ---------- הצידנית ----------
  function creel() { const c = F('creel'); const l = Array.isArray(c) ? c : (c && c.fish) || []; return l.filter((q) => q && q.id); }
  const keeps = (q) => (q.keep !== undefined ? q.keep !== false : (species(q.id) || {}).keep !== false);
  const keepers = () => creel().filter(keeps);
  const keepKg = () => keepers().reduce((a, q) => a + (Number(q.kg) || 0), 0);
  const note = () => { const t = F('marketNote'); return t ? ` · ${t}` : ''; };
  const creelValue = () => keepers().reduce((a, q) => a + (Number(q.value) || 0), 0);
  const toShow = (list) => list.map((q) => ({ sp: species(q.id), len: q.len })).filter((q) => q.sp);

  // ---------- משפטים ----------
  function say(line, who = 'המוכר') {
    if (!line || !data) return;
    if (voiceIdx[line.id]) { if (who) call('ui', 'lineName', line.id, who); call('audio', 'say', line.char, line.text, { lineId: line.id }); return; }
    call('ui', 'subtitle', who, line.text, Math.min(6000, 1800 + line.text.length * 55)); // שורה בלי הקלטה — כתובית בלבד
  }
  const pick = (arr) => (arr && arr.length ? arr[Math.floor(rnd() * arr.length)] : null);

  // ---------- מכירה ----------
  // stage — איפה רואים את הדגים עוברים: {parent, from, to} (קואורדינטות של parent)
  function playTransfer(stage, fish) {
    if (!stage || !stage.parent || !fish.length) return null;
    try {
      const tr = createTransfer(stage.parent, fish, stage.from, stage.to, {});
      if (stage.layers != null) tr.root.traverse((o) => { o.layers.mask = stage.layers; });
      transfers.push({ tr, own: stage.own || null });
      return tr;
    } catch (e) { ctx.warn('דיג: אנימציית המכירה — ' + (e && e.message)); return null; }
  }
  function sell(where, stage) {
    const C = data && (where === 'booth' ? data.booth : data.counters[where]);
    if (!C) return null;
    const list = keepers();
    if (!list.length) { say(data.lines.empty && data.lines.empty[0]); if (stage && stage.own) stage.own.dispose(); return { sum: 0, count: 0, fish: [] }; }
    const r = F('sell', C.rate, where);
    if (!r || !r.count) { if (stage && stage.own) stage.own.dispose(); return r || null; }
    const fish = Array.isArray(r.fish) && r.fish.length ? r.fish : list;
    S.sold.count += r.count; S.sold.sum += r.sum;
    if (!playTransfer(stage, toShow(fish)) && stage && stage.own) stage.own.dispose();
    const trophyFish = fish.some((q) => state.sizeIndex(q.size) === 3);
    const lines = data.lines[where] || data.lines.shop;
    say(trophyFish ? pick(data.lines.trophy) : pick(lines));
    toast(`${C.name}: ${r.count === 1 ? 'דג אחד' : r.count + ' דגים'} · ${money(r.sum)}`, { kind: 'ok', icon: 'coin', ms: 4200 });
    if (rewards) rewards.check();
    return r;
  }
  // מסירה למטבח (סיפור 'הדגים של המטבח', ותרומה אחריו): הדגים עוברים אל שולחן המטבח, בלי תשלום
  function donate() {
    const list = keepers();
    if (!list.length) { toast('אין בצידנית דגים לתרום', { icon: 'info' }); return false; }
    const st = stands.get('kitchen');
    const r = F('sell', 0, 'kitchen');
    S.donated += (r && r.count) || list.length;
    if (st && st.obj) playTransfer(st.obj, toShow((r && r.fish && r.fish.length) ? r.fish : list));
    say(data.lines.donate && data.lines.donate[0], 'ר\' ברוך');
    if (rewards) rewards.check();
    return true;
  }

  // חנות דיג בתוך מבנה (קניון / חנות ברחוב): מציבים צידנית ליד הדלפק ומעבירים. at — {group, x, y, z, yaw}
  function indoorStage(at) {
    if (!at || !at.group) return null;
    let layers = null;
    at.group.traverse((o) => { if (layers == null && o.isMesh) layers = o.layers.mask; });
    const holder = new at.group.constructor();
    holder.position.set(at.x, at.y || 0, at.z); holder.rotation.y = at.yaw || 0;
    const c = cooler(); c.position.set(-0.95, 0, 0.45); c.rotation.y = 0.3; holder.add(c);
    if (layers != null) holder.traverse((o) => { o.layers.mask = layers; });
    at.group.add(holder);
    return { parent: holder, from: { x: -0.95, y: 0.45, z: 0.45 }, to: { x: 0.1, y: at.top || 1.12, z: -0.05 }, layers, own: { dispose: () => disposeTree(holder) } };
  }
  // פריטים לתפריט של חנות דיג: [{label, run}]
  function shopOptions(at) {
    if (!data) return [];
    const out = [];
    const list = keepers();
    if (!list.length) return out; // צידנית ריקה — התפריט של החנות נשאר כמו שהוא (FISH-A הוא כבר פריט בחנות)
    out.push({ label: `למכור את הדגים (${list.length}) · ${money(F('quote', 1) || creelValue())}${note()}`, item: { gain: true, group: 'הדגים שלך', verb: 'למכור את כולם' }, run: () => sell('shop', indoorStage(at)) });
    if (licence('FISH-OFF') === 'can') for (const L of licences()) if (L.id === 'FISH-OFF') out.push({ label: `${L.name} · ${money(L.price)}`, item: { group: 'הדגים שלך' }, run: () => buyLicence(L.id) });
    return out;
  }

  // ---------- רישיונות ----------
  // המזהים והמצב — של מערכת הדיג (gear.json: FISH-A, FISH-OFF, BOAT-B). כאן רק הקנייה של הרישיון לדיג עמוק והתצוגה.
  const licences = () => (F('licences') || []).map((L) => ({ ...L, status: L.state }));
  const licence = (id) => F('licence', id) || 'none';
  const water = () => (F('log') || {}).water || { pond: 0, shore: 0, sea: 0 };
  function buyLicence(id) {
    const L = licences().find((q) => q.id === id);
    if (!L || licence(id) !== 'can' || !L.price || L.exam) return false; // רישיון סירה — רק במבחן (sea/*)
    if (!call('economy', 'spend', L.price, 'fishing:' + L.name)) { toast(`אין מספיק כסף — ${L.name} עולה ${money(L.price)}`, { icon: 'coin' }); return false; }
    F('grantLicence', id);
    return true;
  }

  // ---------- תפיסה ----------
  function onLanded(e) {
    if (!data || !e || !e.id) return;
    const r = state.record(S, e, e.water || state.waterOf(e.spot, e.id, F('spots')), day());
    if (r.wall && state.sizeIndex(e.size) >= 2) toast('הדג עולה לקיר השיאים בבית', { icon: 'trophy', ms: 3500 });
    if (rewards) rewards.landed(e, r);
    if (stories) stories.check();
  }

  // ---------- הדוכנים ----------
  // המקום של כל דוכן — כבר אחרי ההתאמה למקומות של מכונה 86 (גם המרחק נמדד ממנו)
  const standDefs = () => listDefs().map((d) => { const a = anchor(d.id); return a ? { ...d, x: a.x, z: a.z, heading: a.heading, anchored: true, top: a.top, y: a.y, drop: a.drop } : d; });
  const listDefs = () => {
    if (!data) return [];
    const out = [];
    for (const [id, c] of Object.entries(data.counters)) if (c.x != null) out.push({ id, kind: 'counter', ...c, sub: c.note });
    // ביתן הבריכה — רק כשיש בריכה: המקום מ-places (anchor), ובלעדיו — ליד העמדה של הבריכה
    if ((F('spots') || []).some((q) => q.water === 'pond')) out.push({ id: 'booth', kind: 'counter', ...data.booth, sub: data.booth.note });
    out.push({ id: 'nets', kind: 'nets', ...data.shifts.nets, name: 'מתלה הרשתות', sub: hoursText(data.shifts.nets) });
    // דוכן המטבח עומד כשהסיפור 'הדגים של המטבח' פתוח (ר' ברוך מאחוריו, והדגים עוברים אליו), ונשאר לתרומות אחריו
    if (stories && (stories.ready('fish_kitchen') || stories.done('fish_kitchen'))) out.push({ id: 'kitchen', kind: 'counter', name: 'המטבח של השוק', sub: stories.done('fish_kitchen') ? 'דגים לשבת — מי שיש לו, מביא' : '', ...data.kitchen, r: 3.2, noClerk: true });
    return out;
  };
  // שולחן / ביתן שמכונה 86 כבר בנתה: {x, z, heading (‎+Z = הצד של השחקן), top}
  function anchor(id) {
    if (!placesOf) return null;
    if (!p86) { const W = call('world', 'data'); if (!W) return null; try { p86 = placesOf(W); } catch (e) { ctx.warn('דיג: המקומות — ' + e.message); placesOf = null; return null; } }
    if (id === 'sorting' && p86.sorting) return { x: p86.sorting.x, z: p86.sorting.z, heading: -p86.sorting.a, top: p86.sorting.h + 0.02 };
    const k = id === 'booth' && p86.booth; // y — הרצפה שבתוך הביתן, גבוהה מהדשא שלפניו ב-12 ס"מ
    return k ? { x: k.x, z: k.z, heading: k.heading, y: k.y, top: k.top, drop: 0.12 } : null;
  }
  const place = (def) => ({ x: def.x, z: def.z, h: def.heading || 0, y: def.y ?? (call('world', 'heightAt', def.x, def.z) || 0), anchored: !!def.anchored, top: def.top, drop: def.drop || 0 });
  const opts86 = (P) => ({ noTable: P.anchored, top: P.top });
  const build = (def, P) => show(buildStand(P, def, opts86(P)));
  function show(obj) {
    // החומרים מתקמפלים לפני שהדוכן מופיע (70 מ' משם) — בלי גמגום בדרך לבריכה
    for (const g of [obj.group, obj.men && obj.men.group]) if (g) { const show = () => { g.visible = true; }, q = call('render', 'prepare', g); if (q && q.then) { g.visible = false; q.then(show, show); } call('render', 'add', g); }
    return obj;
  }
  function menuFor(id) {
    const orders = rewards && (id === 'market' || id === 'sorting') ? rewards.orderOptions(id, (sp) => keepers().some((q) => q.id === sp)) : [];
    const def = standDefs().find((q) => q.id === id);
    if (!def) return null;
    const st = stands.get(id);
    const opts = [];
    const n = keepers().length;
    if (id === 'kitchen') opts.push({ label: n ? `לתרום ${n} דגים למטבח` : 'לתרום דגים — הצידנית ריקה', run: () => donate() });
    else if (def.kind === 'counter') opts.push({ label: n ? `למכור את הדגים (${n}) · ${money(F('quote', def.rate) || 0)}${note()}` : 'למכור דגים — הצידנית ריקה', item: { gain: n > 0, group: 'הדגים שלך', verb: n ? 'למכור את כולם' : null }, run: () => sell(id, st && st.obj) });
    if (def.baits) for (const L of licences()) if (L.status === 'can' && L.price && !L.exam) opts.push({ label: `${L.name} · ${money(L.price)}`, run: () => buyLicence(L.id) });
    const again = () => openMenu(id), shop = !!(def.baits || def.gear);
    if (def.baits) opts.push(...goods('פיתיונות', def.baits, again));
    if (def.gear) opts.push(...goods('חכה וציוד', def.gear, again));
    const kind = id === 'sorting' ? 'sorting' : id === 'nets' ? 'nets' : null;
    if (kind) {
      const d = data.shifts[kind], ok = inHours(clock().tod, d);
      opts.push({ label: ok ? `${d.name} · ${d.min} דק׳ · ${money(d.pay)}` : `${d.name} — רק ${hoursText(d)}`, run: () => (ok ? beginShift(kind) : toast(`${d.name}: בין ${hoursText(d)}`, { icon: 'clock' })) });
    }
    return { title: def.name, opts: [...orders, ...opts], shop };
  }
  const openMenu = (id) => showMenu(menuFor(id));
  function showMenu(m) {
    if (!m || (!m.opts.length && !m.title)) return false;
    menu = { id: 'fish-place:' + (++seq), title: m.title, opts: m.opts };
    call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), m.shop ? { shop: true } : undefined);
    return true;
  }
  // מה שהדוכן מוכר (def.baits, def.gear) — אותם מחירים כמו ב"קרס וחכה". אחרי קנייה המסך נשאר פתוח (again)
  function goods(group, ids, again) {
    const g = api('fishing') && api('fishing').gear; if (!g) return [];
    return ids.map((id) => g.item(id)).filter(Boolean).map((b) => {
      const bait = b.kind === 'bait', stop = bait ? g.full(b.id) && 'התיק מלא' : g.own(b.id) && 'בבעלותך', what = b.desc || (b.throw ? `הטלה עד ${b.throw} מ׳` : ''), note = `${b.pack > 1 ? b.pack + ' יחידות · ' : ''}${what}`;
      return { label: stop ? `${b.name} · ${stop}` : `${b.name} · ${money(b.price)} — ${note}`, item: { name: b.name, price: b.price, state: stop || null, note, count: bait ? g.own(b.id) || 0 : 0, group }, run: () => { if (!stop) { if (call('economy', 'spend', b.price, 'fishing:' + b.name)) { g.give(b.id); toast(bait ? `${b.name}: ${g.own(b.id)} בתיק הדיג` : `${b.name} — בציוד`, { icon: 'shop' }); } else toast('אין מספיק כסף', { icon: 'coin' }); } again(); } };
    });
  }
  function onChoice(e) {
    if (!menu || !e || e.id !== menu.id) return;
    const m = menu; menu = null;
    const o = m.opts[e.choice];
    if (o) o.run();
  }
  let placeKeys = '', placeIds = [];
  function syncPlaces() {
    const ui = api('ui');
    if (!ui || typeof ui.addPlace !== 'function') return;
    const defs = standDefs();
    const key = defs.map((d) => `${d.id}:${Math.round(d.x)},${Math.round(d.z)}`).join(';');
    if (key === placeKeys) return;
    for (const d of defs) {
      const P = place(d);
      const f = toWorld(P, 0.05, 0.75); // ההנחיה — בצד של השחקן
      const ok = ui.addPlace({ id: 'fish-' + d.id, name: d.name, sub: d.sub || '', x: f.x, z: f.z, r: d.r || 3, when: () => !shift && call('player', 'mode') === 'foot' && (d.id !== 'kitchen' || !!(stories && stories.done('fish_kitchen'))), open: () => openMenu(d.id), close: () => { if (menu) { call('ui', 'closeChoice', menu.id); menu = null; } } });
      if (!ok) return;
    }
    placeKeys = key; placeIds = defs.map((d) => d.id);
  }
  const _p = {};
  function playerPos() { const P = api('player'); if (!P) return null; return P.positionInto ? P.positionInto(_p) : P.position && P.position(); }
  // דוכן שהשחקן מתקרב אליו נבנה בעבודה הדחויה, צעד אחרי צעד (קודם: 13 מ"ש בפריים אחד בנסיעה, פי 4 במעבד חלש)
  function buildSoon(st) {
    if (ctx.sync ?? ctx.test) { st.obj = build(st.def, st.P); return; }
    const it = standSteps(st.P, st.def, opts86(st.P)); st.it = it;
    ctx.defer((deadline) => {
      if (st.it !== it) return false; // נבנה כבר בדרך אחרת, או שהשחקן התרחק
      try {
        let r; do { r = it.next(); } while (!r.done && performance.now() < deadline);
        if (!r.done) return true;
        st.it = null; if (disposed) r.value.dispose(); else st.obj = show(r.value);
      } catch (e) { st.it = null; ctx.warn('דיג: הדוכן ' + st.def.id + ' — ' + (e && e.message)); stands.delete(st.def.id); }
      return false;
    }, { key: 'fish-stand:' + st.def.id, maxWaitMs: 400 });
  }
  function syncStands() {
    const p = playerPos();
    if (!p || !Number.isFinite(p.x)) return;
    for (const d of standDefs()) {
      let st = stands.get(d.id);
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (!st) { if (dist > NEAR) continue; st = { def: d, obj: null }; stands.set(d.id, st); }
      if (st.obj && st.def.sub !== d.sub && !transfers.length) { st.obj.dispose(); st.obj = null; st.def = d; } // הלוח נתלה כשהסיפור נגמר, גם כשעומדים מולו
      if (!st.obj && !st.it && dist < NEAR) { try { st.def = d; st.P = place(d); buildSoon(st); } catch (e) { ctx.warn('דיג: הדוכן ' + d.id + ' — ' + (e && e.message)); stands.delete(d.id); } }
      else if (st.obj && dist > FAR && (!shift || shift.id !== d.id)) { st.obj.dispose(); st.obj = null; }
    }
  }

  // ---------- משמרות ----------
  function beginShift(kind) {
    if (shift) return false;
    const d = data.shifts[kind], id = kind === 'sorting' ? 'sorting' : 'nets';
    if (!inHours(clock().tod, d)) return false;
    if (call('player', 'mode') !== 'foot') { toast('עובדים ברגל', { icon: 'info' }); return false; }
    let st = stands.get(id);
    if (!st || !st.obj) { if (st) st.it = null; const def = standDefs().find((q) => q.id === id); st = { def, obj: null }; st.P = place(def); st.obj = build(def, st.P); stands.set(id, st); }
    const E = { ctx, call, data, species, say: (l) => say(l, 'מנהל העבודה'), rnd };
    const run = startShift(kind, E, st.P, st.obj);
    shift = { id, kind, run, def: d };
    call('ui', 'closeChoice');
    return true;
  }
  function endShift(result) {
    const s = shift; shift = null;
    s.run.dispose();
    if (result !== 'done') return;
    call('economy', 'add', s.def.pay, 'fishing:' + s.kind);
    const c = clock(); let h = c.tod + s.def.min / 60, dd = c.day;
    if (h >= 24) { h -= 24; dd += 1; }
    call('core', 'setTime', h, dd);
    S.shifts[s.kind] = (S.shifts[s.kind] || 0) + 1;
    toast(`סיימת: ${s.def.name} · +${money(s.def.pay)}`, { kind: 'ok', icon: 'coin', ms: 4500 });
    if (rewards) rewards.check();
    ctx.emit('fishing:shift', { kind: s.kind, pay: s.def.pay });
  }

  // ---------- קיר השיאים ----------
  const notebookOwned = () => !!(stories && stories.done('fish_nissim'));
  const hasWall = () => S.trophies.length > 0 || notebookOwned();
  function dayName(d) { const c = clock(); return c.day === d ? c.dayName || '' : ''; }
  function wallData() {
    return {
      trophies: S.trophies.map((q) => ({ ...q, sp: species(q.id), dayName: dayName(q.day) })).filter((q) => q.sp),
      achievements: (data.achievements || []).map((a) => ({ name: a.name, on: S.ach[a.id] != null })),
      notebook: notebookOwned(),
      cups: S.pz.cups, podiums: S.pz.podiums, collectorRod: S.pz.albums.pond != null,
      stories: Object.fromEntries(data.stories.list.map((q) => [q.id, !!(stories && stories.done(q.id))])),
    };
  }
  function showWall() {
    hideWall();
    if (!data || !hasWall()) return false;
    const spot = call('home', 'fishWall');
    if (!spot) return false;
    try { trophy = buildTrophyWall(spot, wallData()); call('render', 'add', trophy.group); } catch (e) { ctx.warn('דיג: קיר השיאים — ' + (e && e.message)); trophy = null; }
    return !!trophy;
  }
  function hideWall() { if (trophy) { trophy.dispose(); trophy = null; } }

  // ---------- יומן (לאפליקציה בטלפון) ----------
  function journal() {
    if (!data) return null;
    const W = water(), lic = licences().map((L) => ({ ...L, ...(data.licences[L.id] || {}), id: L.id, name: L.name, price: L.price, status: L.status, progress: L.need ? state.deepProgress(W, L.need) : null }));
    return {
      species: data.species.map((sp) => ({ ...sp, log: S.log[sp.id] || null })),
      habitats: data.habitats, sizes: state.SIZE_HE, counts: { ...S.counts }, sold: { ...S.sold },
      caught: Object.keys(S.log).length,
      licences: lic,
      achievements: data.achievements.map((a) => ({ ...a, on: S.ach[a.id] != null, day: S.ach[a.id], have: Math.min(a.n, state.stat(S, a.stat)) })),
      trophies: wallData().trophies,
      notebook: notebookOwned() && stories ? stories.notebook() : null,
      creel: { count: keepers().length, kg: keepKg(), value: F('quote', 1) || creelValue() },
      prizes: rewards ? rewards.journal() : null,
      goal: goal(),
    };
  }

  // ---------- לולאה ----------
  function update(dt) {
    if (!data || disposed) return;
    t += dt;
    for (let i = transfers.length - 1; i >= 0; i--) {
      const x = transfers[i];
      let alive = false;
      try { alive = x.tr.root.parent ? x.tr.step(dt) : false; } catch { alive = false; }
      if (!alive) { x.tr.dispose(); if (x.own) x.own.dispose(); transfers.splice(i, 1); }
    }
    if (shift) { let r = 'cancel'; try { r = shift.run.step(dt); } catch (e) { ctx.warn('דיג: המשמרת — ' + (e && e.message)); } if (r) endShift(r); }
    if (t - slow < 1) return;
    slow = t;
    syncPlaces();
    syncStands();
    if (stories) stories.check();
    boats.sync();
    if (rewards) { rewards.tick(); if (S.counts.total > 0) rewards.check(); }
    tellGoal();
  }
  // ---------- המטרה הבאה, והמקומות של הדיג במפה ----------
  const spotAt = (f) => { const s = (F('spots') || []).find(f); return s ? { x: s.x, z: s.z, gate: s.gate } : null; };
  const nearest = (ids) => { // הדוכן (או החנות בקניון) הקרוב לשחקן מבין אלה
    const p = playerPos(), list = [...standDefs().filter((d) => ids.includes(d.id)), placeOfGoal('mall')].filter(Boolean);
    return p ? list.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] : list[0];
  };
  function placeOfGoal(at) {
    const W = call('world', 'data') || {};
    if (at === 'gear') return nearest(['pier', 'booth']);
    if (at === 'mall') { const p = (W.poi || []).find((q) => q.id === 'mall'); return p ? { x: p.x, z: p.z } : null; }
    if (at === 'sorting') return nearest(['sorting', 'market', 'booth', 'pier']); // למכור
    if (at === 'pond') return spotAt((s) => s.water === 'pond');
    if (at === 'boat') return spotAt((s) => s.id === 'marina_2');
    return spotAt((s) => s.id === 'marina_1');
  }
  function goal() {
    if (!data) return null;
    const c = F('state') || {};
    return nextGoal({
      total: S.counts.total, creel: keepers().length, sold: (F('log') || {}).sold || S.sold.count, rod: c.rod, money: call('economy', 'money') || 0,
      water: { pond: 0, shore: 0, ...water() }, deep: licence('FISH-OFF'), sea: S.counts.sea, albums: rewards ? rewards.journal().albums : [],
      hasPond: !!spotAt((s) => s.water === 'pond'),
    });
  }
  let marked = null; // המטרה שמסומנת עכשיו במפה (אחרי "לסמן במפה")
  function markGoal() {
    const g = goal(), p = g && placeOfGoal(g.at);
    if (!p) return false;
    call('ui', 'setMarker', 'fish_goal', { x: p.x, z: p.z, kind: 'poi', icon: 'fish', color: '#2f9fd0', label: 'דיג: המטרה הבאה' });
    const [gx, gz] = p.gate || [p.x, p.z]; // מזח: הדרך עד הכניסה מהיבשה, והסימון על העמדה עצמה
    call('ui', 'setGps', { x: gx, z: gz, label: 'דיג', kind: 'user' });
    marked = g.id;
    toast('מסומן במפה, והדרך על המפה הקטנה', { icon: 'fish', ms: 3000 });
    return true;
  }
  function unmark() { if (marked) { marked = null; call('ui', 'removeMarker', 'fish_goal'); } }
  // הודעה אחת כשהמטרה מתחלפת (לא באמצע הטלה או שיחה). הראשונה — רק כשמגיעים לאזור המרינה
  function tellGoal() {
    if (shift || (F('state') || {}).phase !== 'idle' || call('audio', 'speaking') || (call('missions', 'active') && /^[mhg]\d/.test(call('missions', 'active').id || ''))) return;
    const g = goal();
    if (!g) return;
    if (marked && marked !== g.id) unmark();
    if (S.pz.goals[g.id]) return;
    if (g.id === 'first') { const p = playerPos(), m = placeOfGoal('marina'); if (!p || !m || Math.hypot(p.x - m.x, p.z - m.z) > 220) return; }
    S.pz.goals[g.id] = 1;
    toast(g.id === 'first' ? 'אפשר לדוג כאן: במזח הדיג הצפוני מחכים לך חכה ולחם במתנה' : `המטרה הבאה בדיג: ${g.text}`, { icon: 'fish', ms: 7000 });
  }
  // המקומות של הדיג על המפה (ui מוסיף אותם ל"מקרא")
  function mapPois() {
    if (!data) return [];
    const out = [], add = (id, name, p) => { if (p) out.push({ id, name, x: p.x, z: p.z }); };
    add('fish_pier', 'מזח הדיג', spotAt((s) => s.id === 'marina_1'));
    add('fish_pond', 'בריכת הדיג', spotAt((s) => s.water === 'pond'));
    for (const d of standDefs()) if (['market', 'sorting', 'pier'].includes(d.id)) add('fish_' + d.id, d.name, d);
    return out;
  }

  function frame() {
    if (!data || (!stands.size && !(rewards && rewards.scene))) return;
    const cam = call('render', 'camera'), night = call('render', 'isNight') ? 1 : 0;
    const cp = cam && cam.position;
    for (const st of stands.values()) if (st.obj && st.obj.frame) st.obj.frame(night, t, cp);
    if (rewards) rewards.frame(night, t, cp);
  }

  const offs = [];
  const on = (type, fn) => { offs.push([type, fn]); ctx.on(type, fn); };
  on('fishing:landed', onLanded);
  on('ui:choice', onChoice);
  on('fishing:licence', (e) => { if (e && e.id === 'BOAT-B') boats.sync('exam'); });
  on('boats:bought', () => boats.bought());
  on('fishing:rent', () => { if (rewards) rewards.sailed(); });
  on('home:entered', (e) => { if (e && e.house === 'player') { trophyOn = true; showWall(); } });
  on('home:exited', (e) => { if (e && e.house === 'player') { trophyOn = false; hideWall(); } });
  on('mission:completed', (e) => { if (e && /^ss_fish_/.test(e.id) && stories) stories.toast(e.id); });

  const life = {
    init, update, frame,
    save: () => JSON.parse(JSON.stringify(S)),
    load(s) {
      if (shift) endShift('cancel');
      S = state.restore(s);
      unmark();
      if (rewards) { rewards.reset(); rewards.gear(); }
      if (stories) stories.check();
      if (trophyOn) showWall();
    },
    dispose() {
      disposed = true;
      for (const [type, fn] of offs) ctx.off(type, fn);
      if (shift) endShift('cancel');
      for (const x of transfers) x.tr.dispose();
      for (const st of stands.values()) if (st.obj) st.obj.dispose();
      for (const id of placeIds) call('ui', 'removePlace', 'fish-' + id);
      hideWall();
      if (rewards) rewards.reset();
      unmark();
      if (current.life === life) current.life = null;
    },
    // ---- api (מצטרף ל-ctx.api('fishing')) ----
    api: null,
    species, journal, buyLicence, sell, shopOptions, donate, keepKg, keepers,
    hasTrophy: () => !!data && hasWall(),
    tod: () => clock().tod,
    special: (fish, spot) => (rewards ? rewards.special(fish, spot) : fish),
    placeBusy: (x, z) => !!rewards && rewards.placeBusy(x, z),
    rentFactor: () => (rewards ? rewards.rentFactor() : 1),
    get rewards() { return rewards; },
    waterOf: (spot, id) => state.waterOf(spot, id, F('spots')),
    spotFor(water, p) {
      const list = (F('spots') || []).filter((q) => q && Number.isFinite(q.x) && (!water || q.water === water));
      if (!list.length || !p) return null;
      return list.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
    },
    // לבדיקות
    test: { get state() { return S; }, standSpots: () => standDefs().map((d) => { const P = place(d), f = toWorld(P, 0.05, 0.75); return { id: d.id, x: P.x, z: P.z, fx: f.x, fz: f.z }; }), get shift() { return shift && { kind: shift.kind, progress: shift.run.progress, answer: shift.run.answer ? shift.run.answer() : null }; }, beginShift, openMenu, menuFor, get menu() { return menu; }, stands: () => [...stands.keys()].filter((k) => stands.get(k).obj), standAt: (id) => { const d = standDefs().find((q) => q.id === id); return d ? { ...place(d), def: d } : null; }, transfers: () => transfers.length, showWall, hideWall, wall: () => (trophy ? trophy.group.position.toArray() : null), stories: () => stories && stories.status() },
  };
  life.api = { journal, buyLicence, shiftActive: () => !!shift, shopOptions, sellAt: sell, keepKg, hasTrophy: life.hasTrophy, lifeTest: life.test, special: life.special, rentFactor: life.rentFactor, placeBusy: life.placeBusy, markGoal, mapPois };
  Object.defineProperty(life.test, 'rewards', { get: () => rewards, enumerable: false });
  current.life = life;
  return life;
}
