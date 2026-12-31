// הבית מספר מה עשית (r9-myhome): התמונות שהשחקן צילם במסגרות שעל הקירות, והגביעים שהרוויח בארונות.
// הנתונים אצל goals (האלבום וההישגים); כאן — איפה זה בבית, ומה קורה ב-F. הבית עצמו נבנה ב-house8/interior8.js.
import { photoArt, sceneArt } from './photos.js';
import { createPlace } from './place.js';
import { createPost } from './post.js';
import { createAqua } from './aqua.js';
import { createDays } from './days.js';
import { createYardCars } from './yardcars.js';
import { MOVABLE } from './layout.js';
import { piece, pieceByName } from '../../../shared/furnish.js';
import { belongings, byName } from '../../../shared/belongings.js';

const REACH = 2.4;
export const HOME_PLACE = { key: 'home', layout: 'desk', c: ['#16301f', '#f0b83c', '#f5efe0'], sub: 'הבית שלי', set: 'wood' }; // המראה של מסכי הבחירה בבית
const ROOM = { living: 'בסלון', entry: 'בכניסה', hall: 'במסדרון', lounge: 'בפינת הישיבה', office: 'בחדר העבודה', library: 'בספרייה', dining: 'בפינת האוכל', master: 'בחדר השינה', trophy: 'בחדר הגביעים', game: 'בחדר המשחקים', hobby: 'בחדר התחביבים', gym: 'בחדר הכושר', display: 'באולם התצוגה' };
export const MAX_FRAMES = 24;

export function createMine({ ctx, call, say, hint, levels }) {
  let I = null, W = null, names = [], menu = null, menuN = 0;
  const album = () => call('goals', 'album') || null, hung = () => { const A = album(); return A ? A.hung() : []; };
  let L0 = []; const list = () => L0;
  // רק מסגרות שאפשר לעמוד מולן (לא מעל המדרגות ולא מאחורי ארון)
  const reach = (q) => { for (let d = 0.45; d < REACH - 0.1; d += 0.25) if (W.free(q.f, q.x + q.nx * d, q.z + q.nz * d)) return true; return false; };
  function naming(L) { const n = {}; return L.map((q) => { const r = (ROOM[q.room] || 'בבית') + (q.f ? `, קומה ${q.f + 1}` : ''); n[r] = (n[r] || 0) + 1; return n[r] > 1 ? `${r} · ${n[r]}` : r; }); }

  // ---------- מה קניתי לבית, ואיפה זה עומד ----------
  // own: [{ u, p, s }] — s: 'way' בדרך · 'door' ארגז ליד הדלת · ריק — אצלך (במחסן או במקום). at: לכל גודל בית לחוד { put, moved, gone }
  let own = [], at = {}, un = 0, rev = 0, moved = false, queue = [], env = null, late = 0; const hid = new Set();
  const lk = () => { const L = levels(); return `${L.ext}:${L.int}`; }, slot = () => at[lk()] || (at[lk()] = { put: {}, moved: {}, gone: [] });
  const sfx = (id, v = 0.5) => { try { ctx.api('audio').play(id, { volume: v }); } catch { /* */ } };
  const stored = () => { const S = at[lk()]; return own.filter((q) => !q.s && !(S && S.put[q.u])); };
  const store = {
    set(c, q) { const S = slot(); if (c.u) S.put[c.u] = q; else { S.moved[c.key] = q; S.gone = S.gone.filter((k) => k !== c.key); } hid.delete(c.key); rev++; },
    loose: false, back(key) { const S = slot(); S.gone = S.gone.filter((k) => k !== key); rev++; },
    hide(key) { hid.add(key); rev++; }, show(key) { if (hid.delete(key)) rev++; },
    away(c) { const S = slot(); if (c.u) delete S.put[c.u]; else { delete S.moved[c.key]; if (!S.gone.includes(c.key)) S.gone.push(c.key); } hid.delete(c.key); rev++; },
    otherSofa: () => { const S = slot(); return own.some((q) => S.put[q.u] && S.put[q.u][0] === 0 && piece(q.p).k === 'sofa'); },
    next: () => { const u = queue.shift(); return own.find((q) => q.u === u) || null; },
  };
  function atNow() { const S = at[lk()]; if (!S) return null; const o = { put: { ...S.put }, moved: { ...S.moved }, gone: S.gone.slice(), loose: store.loose }; for (const k of hid) if (k[0] === 'u') delete o.put[k.slice(1)]; else { delete o.moved[k]; o.gone.push(k); } return o; }
  function buy(name) {
    const p = pieceByName(name); if (p) { own.push({ u: 'a' + ++un, p: p.id, s: 'way', t: nowH() }); rev++; ctx.emit('home:ordered', { p: p.id }); say(`${p.name} — נשלח אליך הביתה במשאית`, 'home', 4200); return; }
    const b = byName(name); if (b && !belongings.has(b.id) && /^home-/.test(b.id)) belongings.own(b.id); // כלי בית מחנות אחרת (מנורת שולחן, סט צלחות, שעון קיר)
  }
  const nowH = () => { const t = call('core', 'time') || ctx.clock || {}; return ((t.day || 1) - 1) * 24 + (t.tod || 12); };
  for (const t of ['inside:bought', 'mall:bought']) ctx.on(t, (e) => e && e.shop !== 'homeware' && buy(e.item));
  const place = createPlace({ ctx, call, say, hint, sfx, store });
  // עברת לבית בגודל אחר: מה שהיה מוצב מוצא לו מקום לבד. מה שלא נכנס מחכה במחסן
  function moveIn() {
    const S = at[lk()]; if (S || !own.length) return false; const was = new Set(); for (const k of Object.keys(at)) for (const u of Object.keys(at[k].put)) was.add(u); if (!was.size) return false; const T = slot(); let n = 0;
    for (const q of own) { if (!was.has(q.u) || q.s) continue; const p = piece(q.p); if (!p) continue; let ok = null; for (const G of I.plan) { ok = place.findSpot(p, [I.entry.x - I.site.x0, I.entry.z - I.site.z0 - 3], G); if (ok) { const [f, x, y, a, h] = ok, v = a === 'E' || a === 'W', w = v ? p.d : p.w, d = v ? p.w : p.d; T.put[q.u] = h ? [f, x, y, a, h] : [f, x, y, a]; G.items.push({ k: p.k, key: 'u' + q.u, p: p.id, u: q.u, x0: x - w / 2, x1: x + w / 2, y0: y - d / 2, y1: y + d / 2, face: a, h: p.h, top: p.top, wall: p.wall, y: h, room: -1 }); n++; break; } } }
    if (!n) return false; rev++; env.redeco(); say(n === 1 ? 'הרהיט שלך כבר עומד בבית החדש' : `${n} הרהיטים שלך כבר עומדים בבית החדש`, 'home', 4200); return true;
  }
  function open(title, cards, mode = 'full', shut = null, wide = false) { // wide — התמונה הגדולה לכל הגובה בצד אחד, והכרטיסים בצד השני
    menu = { id: 'home8-mine:' + ++menuN, cards, shut }; call('ui', 'choice', menu.id, title, cards.map((c, i) => ({ id: i, label: c.item.name, item: c.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: mode, place: wide ? { ...HOME_PLACE, layout: 'vitrine' } : HOME_PLACE }); }
  // ---------- המשרד: נטען כשנכנסים לבית שיש בו שולחן ----------
  let office = null, hist = {}; const today = () => Math.floor(nowH() / 24) + 1;
  ctx.on('money:changed', (e) => { if (!e || !(e.delta > 0) || /^(business:sell|test)/.test(e.reason || '')) return; const d = today(), q = hist[d] || (hist[d] = [0, 0]); q[/^business:/.test(e.reason || '') ? 1 : 0] += e.delta; for (const k of Object.keys(hist)) if (k < d - 7) delete hist[k]; if (office) office.refresh(); });
  async function desk() { if (!I || !I.plan.some((G) => G.items.some((it) => it.k === 'desk'))) { if (office) office.leave(); return; } if (!office) { const m = await import('./office.js'); office = office || m.createOffice({ ctx, call, say, hint, sfx, hist: () => hist, day: today }); } if (I) office.enter(I, W, env); }
  const aqua = createAqua({ ctx, call, say, hint, sfx, open, day: () => Math.floor(nowH() / 24) + 1 });
  const pieceCard = (p) => ({ name: p.name, say: p.say, art: { kind: 'piece', p: p.id } });
  function mineMenu() {
    const L = stored(), S = slot(), way = own.filter((q) => q.s === 'way'), cards = [{ item: { name: 'להזיז ולסדר', note: 'גם מה שבא עם הבית', say: 'רואים את החדר מלמעלה, מרימים רהיט ומעמידים איפה שרוצים.', verb: 'להתחיל', art: { kind: 'deco', c: 'plan', v: 1 } }, run: () => place.edit() }];
    for (const q of L) cards.push({ item: { ...pieceCard(piece(q.p)), group: 'במחסן', verb: 'להעמיד' }, run: () => place.hold(q.u, q.p) });
    for (const k of S.gone) { const m = /^(\d):([a-z0-9]+):/.exec(k); if (m) cards.push({ item: { name: `להחזיר: ${MOVABLE[m[2]] || 'רהיט'}`, group: 'במחסן', note: `בא עם הבית · קומה ${Number(m[1]) + 1}`, verb: 'להחזיר למקום', art: { kind: 'deco', c: 'back' } }, run: () => { S.gone = S.gone.filter((x) => x !== k); rev++; env.redeco(); say('חזר למקום', 'home', 1800); } }); }
    for (const q of way) cards.push({ item: { ...pieceCard(piece(q.p)), group: 'בדרך אליך', state: 'במשאית', no: 'המשאית כבר בדרך' }, run: null });
    if (cards.length === 1 && !own.length) cards.push({ item: { name: 'איפה קונים?', note: 'רהיטים, תאורה, שטיחים, מסגרות, משתלה', say: 'חנויות הרהיטים, התאורה, השטיחים, המסגרות והמשתלה בעיר. מה שקונים מגיע במשאית עד הדלת.', verb: 'לראות במפה', art: { kind: 'store' } }, run: () => call('ui', 'openMap') });
    open('הרהיטים שלי', cards);
  }

  // אותו בית, ומסגרת נוספה או ירדה: כל תמונה נשארת במסגרת שלה (התמונות נשמרות לפי מספר המסגרת)
  let fk = { l: '', k: [] };
  function keepPhotos() {
    const k = list().map((q) => (q.u ? 'u' + q.u : `${q.f}:${Math.round(q.x * 4)}:${Math.round(q.z * 4)}`)), l = lk(), was = fk, A = album(); fk = { l, k }; if (was.l !== l || !A || !A.rehang || was.k.join() === k.join()) return;
    const H = A.hung(), out = k.map((q) => { const i = was.k.indexOf(q); return i >= 0 ? H[i] || '' : ''; }), rest = was.k.map((q, i) => (k.includes(q) ? '' : H[i] || '')).filter(Boolean); for (let i = 0; i < out.length && rest.length; i++) if (!out[i]) out[i] = rest.shift(); A.rehang(out.concat(rest));
  }

  // ---------- לבחור תמונה למסגרת ----------
  async function choose(slot) {
    const A = album(); if (!A) return;
    await A.pics.load(); if (!I) return;
    const L = A.photos(), H = A.hung(), now = H[slot] || '';
    if (!L.length) { say('עוד לא צילמת. פותחים את המצלמה בטלפון, מצלמים בעיר, והתמונה מחכה כאן', 'image', 4600); return; }
    const cards = L.slice(0, 60).map((p) => { const at = H.indexOf(p.id); return { id: p.id, item: { name: (p.subj && p.subj[0] && p.subj[0].name) || p.place || 'צילום מהעיר', note: [p.subj && p.subj[0] ? p.place : '', p.day ? `יום ${p.day}` : ''].filter(Boolean).join(' · '), verb: 'לתלות כאן', art: photoArt(A, p, list()[slot]), ...(p.id === now ? { state: 'תלויה כאן' } : at >= 0 ? { state: 'תלויה ' + (names[at] || 'בבית'), verb: 'להעביר לכאן' } : null) } }; });
    if (now) cards.push({ id: '', item: { name: 'להחזיר את הנוף', note: 'התמונה נשארת בגלריה', verb: 'להוריד', art: sceneArt(list()[slot]) } });
    open('איזו תמונה תולים ' + (names[slot] || 'כאן') + '?', cards.map((c) => ({ item: c.item, run: () => hang(slot, c.id) })), 'full', null, true);
  }
  function hang(slot, id) {
    const A = album(), q = list()[slot]; if (!A || !q) return false;
    A.hang(slot, id); look(q, id ? 3.2 : 1.6);
    try { ctx.api('audio').play('place', { volume: 0.5 }); } catch { /* */ }
    say(id ? 'התמונה תלויה ' + (names[slot] || 'בבית') : 'התמונה ירדה. היא נשארה בגלריה', 'image', 2600); ctx.emit('home:hung', { slot, id });
    return true;
  }
  // מבט קצר על המסגרת, מהמקום שבו יוסף עומד ומעט מהצד
  let O = [0, 0], Y0 = 0;
  function look(q, sec) {
    const st = W.st; let out = (st.x - q.x) * q.nx + (st.z - q.z) * q.nz;
    if (out < 1.7) for (const d of [1.95, 1.8, 1.65]) if (W.free(q.f, q.x + q.nx * d, q.z + q.nz * d)) { W.place(q.x + q.nx * d, q.z + q.nz * d, q.f, Math.atan2(-q.nx, q.nz)); out = d; break; } // צעד אחורה: המצלמה בינו לבין התמונה
    const d = Math.max(0.8, Math.min(1.5, out - 0.45)), x = O[0] + q.x + q.nx * d, z = O[1] + q.z + q.nz * d; call('player', 'cameraCut', { x, y: Y0 + q.y + 0.03, z, lx: O[0] + q.x, ly: Y0 + q.y, lz: O[1] + q.z, fov: Math.max(36, Math.min(62, (2 * Math.atan((q.h * 0.72) / d) * 180) / Math.PI)), duration: sec, then: 'back' });
  }

  const M = {
    // ---- לבנייה (house8) ----
    data() { const w = call('goals', 'wins') || []; return { own: own.filter((q) => !q.s).map((q) => ({ u: q.u, p: q.p })), at: atNow(), wins: w.map((g) => ({ t: g.tier, p: g.top, on: !!g.on })), ids: w.map((g) => g.id) }; },
    key: () => (call('goals', 'winsKey') || '') + '.' + rev,
    stuff: () => { const S = at[lk()]; return own.map((q) => { const p = piece(q.p); return { cat: 'homeitems', catName: 'רהיטים לבית', id: q.u, name: p.name, sub: q.s === 'way' ? 'במשאית, בדרך הביתה' : q.s === 'door' ? 'בארגז ליד הדלת' : S && S.put[q.u] ? 'עומד בבית' : 'במחסן של הבית', value: p.price }; }); },
    place, store, orders: () => own, cards: () => { const n = stored().length; return [{ item: { name: 'הרהיטים שלי', note: n ? `${n} במחסן, מחכים למקום` : 'להזיז, לסובב ולהעמיד', verb: 'לפתוח', art: { kind: 'chair' } }, run: () => mineMenu() }]; }, mineMenu,
    /** ארגזים שליד הדלת נפתחים: נכנסים, ומעמידים אחד אחרי השני */
    touch() { rev++; },
    unbox() { const L = own.filter((q) => q.s === 'door'); for (const q of L) q.s = ''; queue = L.map((q) => q.u); rev++; late = 0.9; return L.length; },
    /** בכל צעד בפנים */
    tick(dt) { if (moved) { moved = false; moveIn(); } if (late > 0 && (late -= dt) <= 0 && !place.on) { const n = store.next(); if (n) place.hold(n.u, n.p); } },
    aqua, get office() { return office; }, gift(id) { own.push({ u: 'a' + ++un, p: id, s: 'door', t: nowH() }); rev++; },
    frame(dt) { if (!I) return 0; aqua.frame(dt); days.frame(dt); if (office) office.frame(dt); return place.frame(dt); },
    enter(i, w, e, again = false) {
      I = i; W = w; env = e; place.enter(I, W, env); aqua.enter(I, W, env); days.enter(I, W, env, again); desk().catch((x) => ctx.warn('חדר העבודה: ' + (x && x.message)));
      for (const k of I.lost || []) { const S = slot(); if (S.put[k]) { delete S.put[k]; if (!again) say(`${piece((own.find((q) => q.u === k) || {}).p)?.name || 'רהיט'} לא נכנס כאן. הוא מחכה במחסן`, 'home', 4200); } delete S.moved[k]; }
      if (!again) moved = true;
       L0 = (I.frames || []).filter(reach).slice(0, MAX_FRAMES); names = naming(list()); keepPhotos(); },
    leave() { place.leave(); aqua.leave(); days.leave(); if (office) office.leave(); hid.clear(); if (menu) { const m = menu; menu = null; call('ui', 'closeChoice', m.id); } I = W = env = null; L0 = []; call('player', 'cameraCut', null); },
    // ---- לתמונות ולגביעים (goals) ----
    frames(o, y) { O = o; Y0 = y; return I ? list().map((q) => ({ ...q, x: o[0] + q.x, y: y + q.y, z: o[1] + q.z })) : null; },
    names: () => names.slice(),
    cups(o, y) {
      if (!I) return null; const w = (q) => ({ ...q, x: o[0] + q.x, z: o[1] + q.z });
      return { cabinets: (I.cups || []).map((q) => ({ ...w(q), y: y + q.y, id: I.wins ? I.wins[q.i] : null })), shelf: I.shelf ? w(I.shelf) : null };
    },
    // ---- ההליכה ----
    near() {
      if (!I || !W) return null; const job = days.near(); if (job) return job; const st = W.st, fx = Math.sin(st.yaw), fz = -Math.cos(st.yaw); let best = null, bd = 1e9;
      list().forEach((q, slot) => { if (q.f !== st.f) return; const dx = st.x - q.x, dz = st.z - q.z, out = dx * q.nx + dz * q.nz, u = Math.abs(dx * q.nz - dz * q.nx); if (out < 0.25 || out > REACH || u > q.w / 2 + 0.15 || -(fx * q.nx + fz * q.nz) < 0.8) return; if (out + u < bd) { bd = out + u; best = { slot, q }; } });
      if (!best) return null; const id = hung()[best.slot], A = album(), p = id && A && A.pics.get(id);
      return { mine: 'frame', act: 'frame', k: String(best.slot), slot: best.slot, d: 0.7, label: id ? 'להחליף תמונה' : 'לתלות תמונה שלך', sub: p ? [p.place, p.day ? `יום ${p.day}` : ''].filter(Boolean).join(' · ') : '' };
    },
    act(a) { if (a.mine === 'fix') days.fix(); if (a.mine === 'frame') choose(a.slot).catch((e) => ctx.warn('תמונה לבית: ' + (e && e.message))); },
    /** מסתכלים בגביע מקרוב: ההליכה וההנחיות של הבית מחכות */
    busy: () => !!call('goals', 'cupOpen'),
    trophy: (a) => !!call('goals', 'openCups', O[0] + a.cx, O[1] + a.cz, a.f),
    onChoice(e) { if (!menu || !e || e.id !== menu.id) return false; const m = menu, c = m.cards[e.choice]; menu = null; if (c && c.run && (I || c.out)) c.run(); else if (c && c.item.no) say(c.item.no, 'info', 2200); else if (m.shut) m.shut(); return true; },
    hang, choose,
    save: () => ({ names, fk, own: own.map((q) => ({ ...q })), at: (() => { const o = JSON.parse(JSON.stringify(at)), k = place.swap, S = o[lk()]; if (k && S) S.gone = S.gone.filter((x) => x !== k); return o; })(), un, aqua: aqua.save(), days: days.save(), hist: JSON.parse(JSON.stringify(hist)) }),
    load(s) {
      const q = s && typeof s === 'object' ? s : {}; names = Array.isArray(q.names) ? q.names.filter((x) => typeof x === 'string').slice(0, MAX_FRAMES) : []; menu = null; queue = []; fk = q.fk && typeof q.fk.l === 'string' && Array.isArray(q.fk.k) ? { l: q.fk.l, k: q.fk.k.map(String) } : { l: '', k: [] }; hid.clear(); rev++;
      own = (Array.isArray(q.own) ? q.own : []).filter((x) => x && typeof x.u === 'string' && piece(x.p)).map((x) => ({ u: x.u, p: x.p, s: x.s === 'way' || x.s === 'door' ? x.s : '', ...(Number.isFinite(x.t) ? { t: x.t } : null) })); un = Math.max(Number(q.un) || 0, ...own.map((x) => Number(x.u.slice(1)) || 0));
      aqua.load(q.aqua); days.load(q.days); hist = Object.fromEntries(Object.entries(q.hist && typeof q.hist === 'object' ? q.hist : {}).filter(([k, v]) => Number(k) > 0 && Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)).slice(-8)); at = {}; const ok = (v) => Array.isArray(v) && v.length >= 4 && [0, 1, 2].every((i) => Number.isFinite(v[i])) && /^[SNEW]$/.test(v[3]), pick = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => ok(v)));
      for (const [k, v] of Object.entries(q.at && typeof q.at === 'object' ? q.at : {})) if (/^[1-8]:[1-8]$/.test(k) && v) at[k] = { put: pick(v.put), moved: pick(v.moved), gone: Array.isArray(v.gone) ? v.gone.filter((x) => typeof x === 'string') : [] };
    },
    info: () => ({ menu: menu ? menu.cards.map((c) => c.item.name) : null, menuId: menu ? menu.id : null, frames: list().length, own: own.map((q) => ({ ...q })), at: at[lk()] || null, place: place.info(), names: names.slice() }),
  };
  const post = createPost({ ctx, call, say, hint, sfx, nowH, mine: M }); M.post = post; const days = createDays({ ctx, call, say, hint, sfx, nowH, mine: M, levels, open }); M.days = days; M.cars = createYardCars({ ctx, call, say, hint, sfx, open });
  return M;
}
