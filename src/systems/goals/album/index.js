// האלבומים שמתמלאים ממה שמצלמים (מצלמת הטלפון — ui/camera.js): מי בפריים, כמה טוב הוא צולם, איזה עמוד מתמלא, והפרסים.
// הרשימה האחת של כל העמודים: data/album/album.json (שורה לכל מין / מקום). שורה חדשה נכנסת לבד לגלריה, לצלליות, לפרסים ולאחוזים.
// מאיפה באים הנושאים: find.api בשורה — מקור מהרשימה שכאן (SRC), או כל מערכת שיש לה בחוזה photoList(x, z, r) → [{ kind, x, y, z, h, w }].
// הפירוט למי שמוסיף שורות: docs/v2/r8-goals.md, "אלבום: להוסיף מין".
import { judge, better, inHours, TIPS, GRADES } from './judge.js';
import { createPics } from './pics.js';
import { Vector3 } from 'three';
import { catOf } from '../../vehicles/specs.js';

const FULL_W = 960, THUMB_W = 320, NEAR = 260;
export function createAlbum({ ctx, call, state, changed }) {
  let cfg = null, all = [], byId = new Map(), fishN = 0; const pics = createPics({ persist: !!(ctx.engine && ctx.engine.persist), warn: (t) => ctx.warn(t) }), boom = { t: -99, x: 0, y: 0, z: 0 };
  const A = () => state().album, newId = (c) => c + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36), gid = () => A().gid || (A().gid = newId('g'));
  async function init() {
    cfg = await ctx.data.json('album/album.json'); if (!cfg || !Array.isArray(cfg.pages)) throw new Error('data/album/album.json חסר');
    const life = await ctx.data.json('fishing/life.json').catch(() => null);
    // הדגים: שורה לכל מין של הדיג, לבד. מי שמצייר דג במים נותן photoList עם אותו מזהה (kind: 'FS-SE-05')
    const fish = ((life && life.species) || []).map((s) => ({ id: s.id, album: 'fish', area: s.water === 'pond' ? 'pond' : s.water === 'sea' ? 'deep' : 'shore', name: s.name, hint: `${s.where}. ${s.when}`, fish: s, find: { api: 'sealife', kind: s.id, h: Math.max(0.14, (s.len / 100) * (s.girth || 0.3)), w: s.len / 100 } }));
    fishN = fish.length; all = [...cfg.pages.filter((p) => p && p.id && p.album), ...fish]; byId = new Map(all.map((p) => [p.id, p]));
    ctx.on('safari:photo', (e) => { if (e && e.by !== 'phone') fromSafari(e.kind, e.stars); });
    ctx.on('sky:firework', (e) => { if (e) { boom.t = ctx.engine.now ? ctx.engine.now() : performance.now() / 1000; boom.x = e.x; boom.y = e.y; boom.z = e.z; } });
  }

  // עמוד שהחיה או הצללית שלו באות ממערכת אחרת מופיע רק כשהמערכת הזאת במשחק ונותנת photoList: אפשר להכניס שורות לפני שהחיות מוזגו
  const there = new Map(), has = (id) => there.get(id) || (Array.isArray(call(id, 'photoList', 0, 0, 0)) && (there.set(id, true), true)), from3 = (p) => (p.fish ? null : (p.shape && p.shape.api) || (p.find && p.find.api && !SRC[p.find.api] ? p.find.api : null)), live = () => all.filter((p) => (!from3(p) || has(from3(p))) && (!p.needs || !!call('city', p.needs))); // needs — חלק של העיר (city.funpark)
  // ---------- מה יש סביב ----------
  const at3 = new Vector3(), cars = [], shipsL = [], sec = () => (ctx.engine.now ? ctx.engine.now() : performance.now() / 1000);
  const SRC = {
    animals: (x, z) => [...(call('animals', 'near', x, z, NEAR) || []), ...(call('animals', 'drawn') || []), ...(call('animals', 'photoList', x, z, NEAR) || [])],
    parks: (x, z) => { const P = call('city', 'parks'); return (P && P.birds && P.birds(x, z)) || []; },
    npc: () => { const N = ctx.api('npc'), out = []; for (const id of (N && N.list && N.list()) || []) { const q = N.get(id); if (q && q.visible && !q.ride) out.push({ kind: id, x: q.x, y: q.y, z: q.z, h: 1.76, w: 0.6 }); }
      try { const Q = call('city', 'rooms'), R = Q && Q.inside && Q.inside() && Q.R && Q.R(); for (const P of (R && R.people && R.people.list) || []) { const d = P.d || {}, id = d.char || (d.look && d.look.id) || d.id; if (P.hidden || !P.holder) continue; P.holder.getWorldPosition(at3); out.push({ kind: id, x: at3.x, y: at3.y, z: at3.z, h: d.do === 'sit' || d.do === 'type' ? 1.35 : 1.76, w: 0.6 }); } } catch (e) { ctx.warn('אלבום · דמויות: ' + (e && e.message)); } return out; }, // מי שעומד עכשיו בעיר, ומי שעובד במבנה שאנחנו בו
    cars: (x, z) => {
      const L = call('vehicles', 'listInto', cars) || [], me = call('player', 'vehicle'), out = [];
      for (const v of L) { if (v.id === me || Math.abs(v.x - x) > 120 || Math.abs(v.z - z) > 120) continue; const s = call('vehicles', 'spec', v.type) || {}; out.push({ kind: v.type, cat: s.kind === 'boat' ? 'boat' : catOf(v.type), x: v.x, y: v.y, z: v.z, h: s.h || 1.5, w: s.len ? s.len * 0.8 : 3.4 }); } return out;
    },
    planes: () => ((call('traffic', 'transit') || {}).planes || []).map((p) => ({ kind: p.phase, x: p.x, y: p.y, z: p.z, h: 9, w: 26 })),
    ships: (x, z) => { shipsL.length = 0; call('traffic', 'shipsNear', x, z, 700, shipsL); return shipsL.map((s) => ({ kind: s.kind, x: s.x, y: 0, z: s.z, h: Math.max(6, s.len * 0.16), w: s.len * 0.8 })); },
    trains: (x, z) => { const L = []; call('traffic', 'trainsNear', x, z, 220, L); return L.map((t) => ({ kind: 'train', x: t.x, y: t.y, z: t.z, h: t.h || 3.6, w: (t.len || 18) * 0.8 })); },
  };
  let took = new Map();
  const source = (id, x, z) => { if (took.has(id)) return took.get(id); let L = []; try { const f = SRC[id]; L = (f ? f(x, z) : call(id, 'photoList', x, z, NEAR)) || []; } catch (e) { ctx.warn('אלבום · ' + id + ': ' + (e && e.message)); } took.set(id, L); return L; };
  const fits = (f, q) => (f.kind ? (Array.isArray(f.kind) ? f.kind.includes(q.kind) : f.kind === q.kind) : f.cat ? (Array.isArray(f.cat) ? f.cat.includes(q.cat) : f.cat === q.cat) : true);

  // הקרקע או בניין מסתירים? מהעין אל הנושא, עד לפניו
  const from = { x: 0, y: 0, z: 0 }, dir = { x: 0, y: 0, z: 0 };
  function hidden(v, q, big) {
    const ty = q.y + (q.h || 1) * (big ? 0.75 : 0.55), dx = q.x - v.x, dy = ty - v.y, dz = q.z - v.z, L = Math.hypot(dx, dy, dz) || 1, len = L - (big ? (q.w || 20) / 2 + 8 : 0.7); if (len < 1) return false;
    for (let i = 1; i < 16; i++) { const k = (i / 16) * (len / L), g = call('world', 'heightAt', v.x + dx * k, v.z + dz * k); if (Number.isFinite(g) && g > v.y + dy * k + 0.25) return true; }
    from.x = v.x; from.y = v.y; from.z = v.z; dir.x = dx / L; dir.y = dy / L; dir.z = dz / L; const h = call('city', 'raycast', from, dir, len); return !!(h && h.distance < len);
  }
  const rain = (w) => w === 'rain' || w === 'storm';
  /** רגעים: { hours, weather, sun, burst } — מה שקורה עכשיו בשמיים ובעיר */
  function moment(v, f, others) {
    const w = call('render', 'weather') || 'clear', t = ctx.clock.tod; if (f.hours && !inHours(t, f.hours)) return null; if (f.weather && !f.weather.includes(w)) return null; if (f.clear && w !== 'clear' && w !== 'partly') return null;
    if (f.high && v.y < f.high) return null; if (f.at && Math.hypot(v.x - f.at[0], v.z - f.at[1]) > f.at[2]) return null; // מגובה, וליד מקום מסוים
    if (f.burst) { if (sec() - boom.t > 2.6) return null; const p = judge(v, { x: boom.x, y: boom.y - 14, z: boom.z, h: 28, w: 28, k: 0.4 }, {}); return p && { ...p, g: Math.max(2, p.g) }; }
    if (f.sun) { const s = call('render', 'sunDirection'); if (!s || s.y < -0.04 || rain(w)) return null; const q = { x: v.x + s.x * 900, y: v.y + s.y * 900 - 30, z: v.z + s.z * 900, h: 60, w: 60, k: 0.2 }, p = judge(v, q, { hidden: () => hidden(v, { ...q, h: 60 }, false) }); if (!p || p.why === 'hidden') return p; const off = Math.max(Math.abs(p.p.x), Math.abs(p.p.y)); return { ...p, g: off < 0.62 ? 3 : 2, why: off < 0.62 ? '' : 'side' }; }
    if (v.pitch < -0.5) return null; const nice = others.some((o) => o.g >= 2 && o.page.album !== 'moments'); return { g: nice ? 3 : 2, why: nice ? '' : 'with', p: { x: 0, y: 0, z: 50, s: 0.3 } };
  }
  /** כל מי שבפריים, הטוב קודם: [{ page, g, why, p }]. quick — לתווית החיה: בודקים הסתרה רק לשלושה הראשונים */
  function look(v, quick = false) {
    const pages = live(); if (!v || !pages.length) return []; took = new Map(); const best = new Map(), t = ctx.clock.tod, night = !!(ctx.api('render').isNight && call('render', 'isNight'));
    const put = (page, r, q) => { if (!r) return; r.page = page; r.q = q; const c = best.get(page.id); if (better(r, c)) best.set(page.id, r); };
    for (const page of pages) {
      const f = page.find; if (!f || f.sky || (v.inside && f.api !== 'npc')) continue;
      if (f.place) { const q = f.place, d = Math.hypot(q.x - v.x, q.z - v.z); if (d > (f.far || Math.max(420, (q.h || 20) * 14)) || (f.high && v.y < f.high) || (f.strict && !inHours(t, f.hours))) continue; const s = { x: q.x, y: q.y ?? (q.y = Math.max(0, call('world', 'heightAt', q.x, q.z) || 0)), z: q.z, h: q.h, w: q.w }; put(page, judge(v, s, { big: true, time: !!f.hours && !inHours(t, f.hours) }), s); continue; }
      for (const q of source(f.api, v.x, v.z)) {
        if (!fits(f, q)) continue; const h = q.h || f.h || 1, w = q.w || f.w || h, d2 = (q.x - v.x) ** 2 + (q.z - v.z) ** 2; if (d2 > (f.far || Math.min(NEAR * 3, Math.max(h, w) * 220)) ** 2) continue;
        const s = { x: q.x, y: q.y || 0, z: q.z, h, w, k: f.k || 1 }; put(page, judge(v, s, { big: h > 5 || w > 9, dark: night && !f.night && !v.inside }), s);
      }
    }
    let L = [...best.values()].sort((a, b) => (better(a, b) ? -1 : 1)), n = 0;
    for (const r of L) if (r.g > 0 && (!quick || n < 3)) { n++; if (!v.inside && r.q && hidden(v, r.q, r.q.h > 5 || r.q.w > 9)) { r.g = 0; r.why = 'hidden'; } }
    if (!v.inside) for (const page of pages) if (page.find && page.find.sky) put(page, moment(v, page.find.sky, L), null);
    return [...best.values()].sort((a, b) => (better(a, b) ? -1 : 1));
  }
  const tip = (r) => (r && r.why === 'with' ? 'לצרף לתמונה חיה או מקום יפה' : (r && TIPS[r.why]) || '');

  // ---------- צילום ----------
  const jpeg = (src, w, q, r) => { const c = document.createElement('canvas'), W = Math.min(w, Math.round(r.w)); c.width = W; c.height = Math.round((W * r.h) / r.w); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height); return new Promise((res) => c.toBlob((b) => res({ b, w: c.width, h: c.height }), 'image/jpeg', q)); };
  /** תמונה חדשה. canvas ומלבן בתוכו (r), מה שנמצא בפריים (found, מ-look), ו-meta: { place, day, tod }. מחזיר { id, best, fresh: [עמודים שהתמלאו או השתפרו], prizes } */
  async function add(canvas, r, found, meta) {
    const id = newId('p'), G = gid(), good = found.filter((f) => f.g > 0), miss = found.find((f) => !(f.page.find && f.page.find.place)) || null, fresh = [];
    for (const f of good) { const old = A().pg[f.page.id]; if (old && old[0] >= f.g && old[1]) continue; fresh.push({ page: f.page, g: f.g, first: !old, was: old ? old[1] : '' }); A().pg[f.page.id] = [Math.max(f.g, old ? old[0] : 0), id, meta.day]; }
    const won = prizes(), [full, th] = await Promise.all([jpeg(canvas, FULL_W, 0.84, r), jpeg(canvas, THUMB_W, 0.78, r)]); if (!full.b || !th.b) return { id: null, best: good[0] || miss, fresh, prizes: won };
    for (const f of good) if (!meta.listed && f.page.find && f.page.find.api === 'safari') call('safari', 'shot', f.page.find.kind, f.g); // גם ברשימת "צילמתי את כולן" של הספארי
    const row = await pics.add({ id, gid: G, day: meta.day, tod: meta.tod, place: meta.place, w: full.w, h: full.h, g: good.length ? good[0].g : 0, subj: good.slice(0, 6).map((f) => ({ id: f.page.id, name: f.page.name, g: f.g })), pin: fresh.length > 0 }, full.b, th.b);
    for (const f of fresh) if (f.was) unpin(f.was); changed('photo'); ctx.emit('album:photo', { id: row.id, subj: row.subj, fresh: fresh.map((f) => f.page.id) });
    return { id: row.id, row, best: good[0] || miss, fresh, prizes: won, lost: !!row.temp || pics.lost };
  }
  /** צילום ב-F בספארי: אותו פריים נכנס גם לגלריה ולאלבום */
  async function fromSafari(kind, stars) { try { const c = await call('render', 'capture', 0); if (c) keep(c, live().find((p) => p.find && p.find.api === 'safari' && p.find.kind === kind), stars, true); } catch (e) { ctx.warn('אלבום · ספארי: ' + (e && e.message)); } }
  /** צילום של עבודת מרדכי (missions/jobs/photo.js): לגלריה, ולעמוד של אותו מקום */
  const fromJob = (cv, spot, stars) => keep(cv, all.find((p) => p.find && p.find.spot === spot), stars);
  function keep(cv, page, stars, listed = false) {
    const P = call('player', 'position') || { x: 0, z: 0 }, q = document.createElement('canvas'); q.width = cv.width; q.height = cv.height; q.getContext('2d').drawImage(cv, 0, 0);
    return add(q, { x: 0, y: 0, w: q.width, h: q.height }, page ? [{ page, g: Math.max(1, Math.min(3, stars | 0)), why: '', p: { x: 0, y: 0, s: 0.4 } }] : [], { place: call('ui', 'districtName', P.x, P.z) || 'טורבו סיטי', day: ctx.clock.day, tod: ctx.clock.tod, listed });
  }
  const used = (id) => Object.values(A().pg).some((v) => v[1] === id), unpin = (id) => { if (id && !used(id)) pics.patch(id, { pin: false }); };
  /** פרסים: אזור שהושלם, ואז האלבום כולו. פרס שניתן לא נלקח גם אם נוספו אחר כך עמודים */
  function prizes() {
    const out = [], give = (key, name, n) => { if (A().prz.includes(key)) return; A().prz.push(key); if (n > 0) call('economy', 'add', n, 'album:' + key); out.push({ key, name, n }); ctx.emit('album:done', { key, name, n }); };
    for (const al of cfg ? cfg.albums : []) { const L = live().filter((p) => p.album === al.id && !p.bonus); if (!L.length) continue; for (const a of al.areas || []) { const Q = L.filter((p) => p.area === a.id); if (Q.length && Q.every((p) => on(p))) give(al.id + '.' + a.id, a.name, a.prize || 0); } if (L.every((p) => on(p))) give(al.id, al.name, al.prize || 0); }
    return out;
  }
  // דג שנתפס בדיג נכנס גם בלי תמונה
  let caught = new Set(), caughtAt = -99;
  const fishOn = (id) => { const t = sec(); if (t - caughtAt > 1.5) { caughtAt = t; const j = call('fishing', 'journal'); caught = new Set(((j && j.species) || []).filter((s) => s.log).map((s) => s.id)); } return caught.has(id); };
  const on = (p) => !!A().pg[p.id] || (!!p.fish && fishOn(p.id));
  const row = (p) => { const v = A().pg[p.id], c = !!p.fish && !v && fishOn(p.id); return { id: p.id, name: p.name, hint: p.hint, art: p.art || p.id, fish: p.fish || null, area: p.area || '', shape: p.shape || null, bonus: !!p.bonus, on: !!v || c, caught: c, g: v ? v[0] : 0, pic: v ? v[1] : '', day: v ? v[2] : 0 }; };
  const api = {
    init, look, add, fromJob, near: (id, x, z) => { took = new Map(); return source(id, x, z); }, // מה מקור אחד נותן עכשיו (לבדיקות)
    tip, GRADES, pics, gid, prizes, pages: live, page: (id) => (byId.has(id) ? row(byId.get(id)) : null),
    /** לגלריה: [{ id, name, icon, have, n, areas: [{ id, name, prize, done, pages: [עמוד] }], prize, done }] */
    list: () => (cfg ? cfg.albums : []).map((al) => { const L = live().filter((p) => p.album === al.id).map(row), areas = (al.areas || [{ id: '', name: '' }]).map((a) => { const Q = L.filter((p) => p.area === a.id || !al.areas); return { id: a.id, name: a.name, prize: a.prize || 0, done: A().prz.includes(al.id + '.' + a.id), pages: Q }; }).filter((a) => a.pages.length); return { id: al.id, name: al.name, icon: al.icon, prize: al.prize || 0, done: A().prz.includes(al.id), have: L.filter((p) => p.on && !p.bonus).length, n: L.filter((p) => !p.bonus).length, best: L.filter((p) => p.g === 3).length, areas }; }).filter((a) => a.n),
    stat(k) { const L = live().filter((p) => (k === 'all' || p.album === k) && !p.bonus); return { have: L.filter((p) => on(p)).length, n: L.length, best: L.filter((p) => (A().pg[p.id] || [])[0] === 3).length }; },
    // ---------- הגלריה ----------
    photos: () => pics.list(gid()), fav: (id, v) => pics.patch(id, { fav: !!v }),
    async del(id) { for (const k of Object.keys(A().pg)) if (A().pg[k][1] === id) A().pg[k][1] = ''; const i = A().hung.indexOf(id); if (i >= 0) { A().hung[i] = ''; ctx.emit('album:hung', {}); } await pics.del(id); changed('photo'); },
    hung: () => A().hung.slice(), /** כל המסגרות בבת אחת (הבית זז: home/mine) */ rehang(L) { A().hung = L.slice(0, 24); ctx.emit('album:hung', {}); }, hang(slot, id) { const H = A().hung, was = H[slot] || ''; while (H.length <= slot) H.push(''); for (let i = 0; i < H.length; i++) if (id && H[i] === id) H[i] = ''; H[slot] = id || ''; if (was && was !== id && !H.includes(was)) pics.patch(was, { hung: false }); if (id) pics.patch(id, { hung: true }); ctx.emit('album:hung', { slot, id }); return true; },
    dispose: () => pics.dispose(),
  };
  return api;
}
