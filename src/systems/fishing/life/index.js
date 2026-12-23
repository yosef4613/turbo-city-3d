// "מסביב לדיג" (מכונה 87): מה שקורה אחרי שהדג עלה — יומן הדגים בטלפון, מכירה, רישיונות, משמרות, הישגים, קיר השיאים
// בבית ושלושת הסיפורים. המערכת 'fishing' (מכונה 84) יוצרת אותו פעם אחת: createLife(ctx) → {update, frame, save, load,
// dispose, api}. הכול עובד מול החוזה של ctx.api('fishing') ומאירועי fishing:*, בלי להיכנס לקוד של הדיג עצמו.
import * as state from './state.js';
import { current } from './current.js';
import { buildStand, toWorld } from './stand.js';
import { createTransfer, cooler, disposeTree } from './show.js';
import { startShift, inHours, hoursText } from './shifts.js';
import { buildTrophyWall } from './trophy.js';
import { createStories } from './stories.js';

const NEAR = 70, FAR = 100;
const money = (n) => '₪' + Math.round(n).toLocaleString('he-IL');

export function createLife(ctx) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { ctx.warn('דיג: ' + id + '.' + fn + ' — ' + (e && e.message)); return undefined; } };
  const F = (fn, ...a) => call('fishing', fn, ...a);
  let S = state.fresh();
  let data = null, voiceIdx = {}, speciesById = new Map();
  let stories = null, shift = null, menu = null, seq = 0, t = 0, slow = 0, lastPlaces = false, trophy = null, trophyOn = false, disposed = false;
  const transfers = [];
  const stands = new Map(); // id → {def, S, obj}
  const toast = (text, o) => call('ui', 'toast', text, o);
  const clock = () => call('core', 'time') || { tod: ctx.clock ? ctx.clock.tod : 12, day: ctx.clock ? ctx.clock.day : 1, dayName: '' };
  const day = () => clock().day || 1;
  const rnd = () => (ctx.rng ? ctx.rng.next() : Math.random());

  // ---------- נתונים ----------
  async function init() {
    data = await ctx.data.json('fishing/life.json');
    if (!data) { ctx.warn('דיג: חסר data/fishing/life.json'); return false; }
    const [sp, sale, idx] = await Promise.all([ctx.data.json('fishing/species.json').catch(() => null), ctx.data.json(data.stories.sale).catch(() => null), ctx.data.json('voices/index.json').catch(() => null)]);
    voiceIdx = idx || {};
    data.lines = sale || {};
    speciesById = new Map(data.species.map((q) => [q.id, q]));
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
    stories = createStories({ ctx, call, data, state: () => S });
    await stories.init();
    return true;
  }
  const species = (id) => speciesById.get(id) || null;

  // ---------- הצידנית ----------
  function creel() { const c = F('creel'); const l = Array.isArray(c) ? c : (c && c.fish) || []; return l.filter((q) => q && q.id); }
  const keeps = (q) => (q.keep !== undefined ? q.keep !== false : (species(q.id) || {}).keep !== false);
  const keepers = () => creel().filter(keeps);
  const keepKg = () => keepers().reduce((a, q) => a + (Number(q.kg) || 0), 0);
  const creelValue = () => keepers().reduce((a, q) => a + (Number(q.value) || 0), 0);
  const toShow = (list) => list.map((q) => ({ sp: species(q.id), len: q.len })).filter((q) => q.sp);

  // ---------- משפטים ----------
  function say(line, who = 'המוכר') {
    if (!line || !data) return;
    if (voiceIdx[line.id]) { call('audio', 'say', line.char, line.text, { lineId: line.id }); return; }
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
    const C = data && data.counters[where];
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
    out.push({ label: list.length ? `למכור את הדגים (${list.length}) · ${money(creelValue())}` : 'למכור דגים — הצידנית ריקה', run: () => sell('shop', list.length ? indoorStage(at) : null) });
    for (const id of ['fish-a', 'deep']) if (licence(id) === 'can') { const L = data.licences[id]; out.push({ label: `${L.name} · ${money(L.price)}`, run: () => buyLicence(id) }); }
    return out;
  }

  // ---------- רישיונות ----------
  function licence(id) {
    if (S.lic[id] || F('licence', id) === 'owned') return 'owned';
    if (!data || !data.licences[id]) return 'none';
    if (id === 'fish-a') return 'can';
    if (id === 'deep') return state.deepProgress(S, data.licences.deep.need).ready ? 'can' : 'none';
    return F('licence', id) || 'none';
  }
  function grant(id, quiet) {
    if (S.lic[id]) return;
    S.lic[id] = true;
    if (F('licence', id) !== 'owned') F('grantLicence', id);
    if (!quiet && data && data.licences[id]) toast(`קיבלת ${data.licences[id].name}`, { kind: 'ok', icon: 'card', ms: 4500 });
  }
  function buyLicence(id) {
    const L = data && data.licences[id];
    if (!L || licence(id) !== 'can') return false;
    if (!call('economy', 'spend', L.price, 'licence:' + id)) { toast(`אין מספיק כסף — ${L.name} עולה ${money(L.price)}`, { icon: 'coin' }); return false; }
    grant(id);
    return true;
  }

  // ---------- תפיסה ----------
  function onLanded(e) {
    if (!data || !e || !e.id) return;
    const water = state.waterOf(e.spot, e.id, F('spots'));
    const before = state.deepProgress(S, data.licences.deep.need).ready;
    const r = state.record(S, e, water, day());
    if (!before && state.deepProgress(S, data.licences.deep.need).ready && licence('deep') !== 'owned') toast('15 תפיסות בבריכה ו-10 בחוף — אפשר לקנות רישיון דיג עמוק (ביומן הדגים בטלפון)', { kind: 'ok', icon: 'card', ms: 6500 });
    for (const a of state.unlock(S, data.achievements, day())) toast(`הישג חדש: ${a.name} — ${a.desc}`, { kind: 'ok', icon: 'trophy', ms: 5000 });
    if (r.newSpecies && species(e.id)) toast(`מין חדש ביומן הדגים: ${species(e.id).name}`, { icon: 'book', ms: 3500 });
    if (r.wall && state.sizeIndex(e.size) >= 2) toast('הדג עולה לקיר השיאים בבית', { icon: 'trophy', ms: 3500 });
    if (stories) stories.check();
  }

  // ---------- הדוכנים ----------
  const standDefs = () => {
    if (!data) return [];
    const out = [];
    for (const [id, c] of Object.entries(data.counters)) if (c.x != null) out.push({ id, kind: 'counter', ...c, sub: c.note });
    out.push({ id: 'nets', kind: 'nets', ...data.shifts.nets, name: 'מתלה הרשתות', sub: hoursText(data.shifts.nets) });
    const k = stories && stories.mark('fishing_kitchen');
    if (k) out.push({ id: 'kitchen', kind: 'counter', name: 'המטבח של השוק', sub: 'דגים לשבת — מי שיש לו, מביא', x: k.x, z: k.z, heading: k.heading, r: 3.2, look: { coat: '#f4f2ea', shirt: '#f4f2ea', peot: true } });
    return out;
  };
  function place(def) {
    // מכונה 86 (places) — אם היא מציבה שם שולחן או ביתן משלה, לוקחים את המקום ממנה ולא בונים שולחן
    const a = (F('anchor', def.id)) || null;
    const x = a ? a.x : def.x, z = a ? a.z : def.z, h = a && a.heading != null ? a.heading : def.heading || 0;
    return { x, z, h, y: a && a.y != null ? a.y : call('world', 'heightAt', x, z) || 0, anchored: !!a };
  }
  function build(def, P) {
    const obj = buildStand(P, def, { noTable: P.anchored });
    call('render', 'add', obj.group);
    if (obj.men) call('render', 'add', obj.men.group);
    return obj;
  }
  function menuFor(id) {
    const def = standDefs().find((q) => q.id === id);
    if (!def) return null;
    const st = stands.get(id);
    const opts = [];
    const n = keepers().length;
    if (id === 'kitchen') opts.push({ label: n ? `לתרום ${n} דגים למטבח` : 'לתרום דגים — הצידנית ריקה', run: () => donate() });
    else if (def.kind === 'counter') opts.push({ label: n ? `למכור את הדגים (${n}) · ${money(creelValue() * def.rate)}` : 'למכור דגים — הצידנית ריקה', run: () => sell(id, st && st.obj) });
    if (id === 'booth' && licence('fish-a') !== 'owned') opts.push({ label: `${data.licences['fish-a'].name} · ${money(data.licences['fish-a'].price)}`, run: () => buyLicence('fish-a') });
    const kind = id === 'sorting' ? 'sorting' : id === 'nets' ? 'nets' : null;
    if (kind) {
      const d = data.shifts[kind], ok = inHours(clock().tod, d);
      opts.push({ label: ok ? `${d.name} · ${d.min} דק׳ · ${money(d.pay)}` : `${d.name} — רק ${hoursText(d)}`, run: () => (ok ? beginShift(kind) : toast(`${d.name}: בין ${hoursText(d)}`, { icon: 'clock' })) });
    }
    return { title: def.name, opts };
  }
  function openMenu(id) {
    const m = menuFor(id);
    if (!m || !m.opts.length) return false;
    menu = { id: 'fish-place:' + (++seq), ...m };
    call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label })).concat([{ id: -1, label: 'לסגור' }]));
    return true;
  }
  function onChoice(e) {
    if (!menu || !e || e.id !== menu.id) return;
    const m = menu; menu = null;
    const o = m.opts[e.choice];
    if (o) o.run();
  }
  let placeKeys = '';
  function syncPlaces() {
    const ui = api('ui');
    if (!ui || typeof ui.addPlace !== 'function') return;
    const defs = standDefs();
    const key = defs.map((d) => d.id).join(',');
    if (key === placeKeys) return;
    for (const d of defs) {
      const P = place(d);
      const f = toWorld(P, 0.05, 0.75); // ההנחיה — בצד של השחקן
      const ok = ui.addPlace({ id: 'fish-' + d.id, name: d.name, sub: d.sub || '', x: f.x, z: f.z, r: d.r || 3, when: () => !shift && call('player', 'mode') === 'foot', open: () => openMenu(d.id), close: () => { if (menu) { call('ui', 'closeChoice', menu.id); menu = null; } } });
      if (!ok) return;
    }
    placeKeys = key; lastPlaces = true;
  }
  const _p = {};
  function playerPos() { const P = api('player'); if (!P) return null; return P.positionInto ? P.positionInto(_p) : P.position && P.position(); }
  function syncStands() {
    const p = playerPos();
    if (!p || !Number.isFinite(p.x)) return;
    for (const d of standDefs()) {
      let st = stands.get(d.id);
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (!st) { if (dist > NEAR) continue; st = { def: d, obj: null }; stands.set(d.id, st); }
      if (!st.obj && dist < NEAR) { try { st.P = place(d); st.obj = build(d, st.P); } catch (e) { ctx.warn('דיג: הדוכן ' + d.id + ' — ' + (e && e.message)); stands.delete(d.id); } }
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
    if (!st || !st.obj) { const def = standDefs().find((q) => q.id === id); st = { def, obj: null }; st.P = place(def); st.obj = build(def, st.P); stands.set(id, st); }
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
    ctx.emit('fishing:shift', { kind: s.kind, pay: s.def.pay });
  }

  // ---------- קיר השיאים ----------
  const notebookOwned = () => !!call('missions', 'isDone', 'fish_nissim');
  const hasWall = () => S.trophies.length > 0 || notebookOwned();
  function dayName(d) { const c = clock(); return c.day === d ? c.dayName || '' : ''; }
  function wallData() {
    return {
      trophies: S.trophies.map((q) => ({ ...q, sp: species(q.id), dayName: dayName(q.day) })).filter((q) => q.sp),
      achievements: (data.achievements || []).map((a) => ({ name: a.name, on: S.ach[a.id] != null })),
      notebook: notebookOwned(),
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
    const deep = state.deepProgress(S, data.licences.deep.need);
    return {
      species: data.species.map((sp) => ({ ...sp, log: S.log[sp.id] || null })),
      habitats: data.habitats, sizes: state.SIZE_HE, counts: { ...S.counts }, sold: { ...S.sold },
      caught: Object.keys(S.log).length,
      licences: Object.entries(data.licences).map(([id, L]) => ({ id, ...L, status: licence(id), progress: id === 'deep' ? deep : null })),
      achievements: data.achievements.map((a) => ({ ...a, on: S.ach[a.id] != null, day: S.ach[a.id], have: Math.min(a.n, state.stat(S, a.stat)) })),
      trophies: wallData().trophies,
      notebook: notebookOwned() && stories ? stories.notebook() : null,
      creel: { count: keepers().length, kg: keepKg(), value: creelValue() },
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
    if (stories) stories.tick(playerPos());
  }
  function frame() {
    if (!data || (!stands.size && !(stories && stories.hasMarks()))) return;
    const cam = call('render', 'camera'), night = call('render', 'isNight') ? 1 : 0;
    const cp = cam && cam.position;
    for (const st of stands.values()) if (st.obj && st.obj.frame) st.obj.frame(night, t, cp);
    if (stories) stories.frame(night, t, cp);
  }

  const offs = [];
  const on = (type, fn) => { offs.push([type, fn]); ctx.on(type, fn); };
  on('fishing:landed', onLanded);
  on('fishing:licence', (e) => { if (e && e.id) S.lic[e.id] = true; });
  on('ui:choice', onChoice);
  for (const ev of ['mall:bought', 'inside:bought']) on(ev, (e) => { if (e && /FISH-A/.test(String(e.item))) grant('fish-a'); });
  on('home:entered', (e) => { if (e && e.house === 'player') { trophyOn = true; showWall(); } });
  on('home:exited', (e) => { if (e && e.house === 'player') { trophyOn = false; hideWall(); } });
  on('mission:completed', (e) => { if (e && /^fish_/.test(e.id) && stories) stories.completed(e.id); });

  const life = {
    init, update, frame,
    save: () => JSON.parse(JSON.stringify(S)),
    load(s) {
      if (shift) endShift('cancel');
      S = state.restore(s);
      for (const id of Object.keys(S.lic)) if (S.lic[id] && F('licence', id) !== 'owned') F('grantLicence', id);
      if (stories) stories.check();
      if (trophyOn) showWall();
    },
    dispose() {
      disposed = true;
      for (const [type, fn] of offs) ctx.off(type, fn);
      if (shift) endShift('cancel');
      for (const x of transfers) x.tr.dispose();
      for (const st of stands.values()) if (st.obj) st.obj.dispose();
      for (const id of placeKeys ? placeKeys.split(',') : []) call('ui', 'removePlace', 'fish-' + id);
      hideWall();
      if (stories) stories.dispose();
      if (current.life === life) current.life = null;
    },
    // ---- api (מצטרף ל-ctx.api('fishing')) ----
    api: null,
    species, journal, licence, buyLicence, sell, shopOptions, donate, keepKg, keepers,
    hasTrophy: () => !!data && hasWall(),
    tod: () => clock().tod,
    waterOf: (spot, id) => state.waterOf(spot, id, F('spots')),
    spotFor(water, p) {
      const list = (F('spots') || []).filter((q) => q && Number.isFinite(q.x) && (!water || q.water === water));
      if (!list.length || !p) return null;
      return list.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
    },
    // לבדיקות
    test: { get state() { return S; }, get shift() { return shift && { kind: shift.kind, progress: shift.run.progress, answer: shift.run.answer ? shift.run.answer() : null }; }, beginShift, openMenu, menuFor, get menu() { return menu; }, stands: () => [...stands.keys()].filter((k) => stands.get(k).obj), standAt: (id) => { const d = standDefs().find((q) => q.id === id); return d ? { ...place(d), def: d } : null; }, transfers: () => transfers.length, showWall, hideWall, wall: () => (trophy ? trophy.group.position.toArray() : null), stories: () => stories && stories.status() },
  };
  life.api = { journal, licence, buyLicence, shopOptions, sellAt: sell, keepKg, hasTrophy: life.hasTrophy, lifeTest: life.test };
  current.life = life;
  return life;
}
