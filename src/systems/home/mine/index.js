// הבית מספר מה עשית (r9-myhome): התמונות שהשחקן צילם במסגרות שעל הקירות, והגביעים שהרוויח בארונות.
// הנתונים אצל goals (האלבום וההישגים); כאן — איפה זה בבית, ומה קורה ב-F. הבית עצמו נבנה ב-house8/interior8.js.
import { photoArt } from './photos.js';

const REACH = 2.4;
export const HOME_PLACE = { key: 'home', layout: 'desk', c: ['#16301f', '#f0b83c', '#f5efe0'], sub: 'הבית שלי', set: 'wood' }; // המראה של מסכי הבחירה בבית
const ROOM = { living: 'בסלון', entry: 'בכניסה', hall: 'במסדרון', lounge: 'בפינת הישיבה', office: 'בחדר העבודה', library: 'בספרייה', dining: 'בפינת האוכל', master: 'בחדר השינה', trophy: 'בחדר הגביעים', game: 'בחדר המשחקים', hobby: 'בחדר התחביבים', gym: 'בחדר הכושר', display: 'באולם התצוגה' };
export const MAX_FRAMES = 24;

export function createMine({ ctx, call, say }) {
  let I = null, W = null, names = [], menu = null, menuN = 0;
  const album = () => call('goals', 'album') || null, hung = () => { const A = album(); return A ? A.hung() : []; };
  let L0 = []; const list = () => L0;
  // רק מסגרות שאפשר לעמוד מולן (לא מעל המדרגות ולא מאחורי ארון)
  const reach = (q) => { for (let d = 0.45; d < REACH - 0.1; d += 0.25) if (W.free(q.f, q.x + q.nx * d, q.z + q.nz * d)) return true; return false; };
  function naming(L) { const n = {}; return L.map((q) => { const r = (ROOM[q.room] || 'בבית') + (q.f ? `, קומה ${q.f + 1}` : ''); n[r] = (n[r] || 0) + 1; return n[r] > 1 ? `${r} · ${n[r]}` : r; }); }

  // ---------- לבחור תמונה למסגרת ----------
  async function choose(slot) {
    const A = album(); if (!A) return;
    await A.pics.load(); if (!I) return;
    const L = A.photos(), H = A.hung(), now = H[slot] || '';
    if (!L.length) { say('עוד לא צילמת. פותחים את המצלמה בטלפון, מצלמים בעיר, והתמונה מחכה כאן', 'image', 4600); return; }
    const cards = L.slice(0, 60).map((p) => { const at = H.indexOf(p.id); return { id: p.id, item: { name: (p.subj && p.subj[0] && p.subj[0].name) || p.place || 'צילום מהעיר', note: [p.subj && p.subj[0] ? p.place : '', p.day ? `יום ${p.day}` : ''].filter(Boolean).join(' · '), verb: 'לתלות כאן', art: photoArt(A, p), ...(p.id === now ? { state: 'תלויה כאן' } : at >= 0 ? { state: 'תלויה ' + (names[at] || 'בבית'), verb: 'להעביר לכאן' } : null) } }; });
    if (now) cards.push({ id: '', item: { name: 'להחזיר את הנוף', note: 'התמונה נשארת בגלריה', verb: 'להוריד', art: { none: true } } });
    menu = { id: 'home8-mine:' + ++menuN, slot, cards };
    call('ui', 'choice', menu.id, 'איזו תמונה תולים ' + (names[slot] || 'כאן') + '?', cards.map((c, i) => ({ id: i, label: c.item.name, item: c.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'full', place: HOME_PLACE });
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

  return {
    // ---- לבנייה (house8) ----
    data() { const w = call('goals', 'wins') || []; return { wins: w.map((g) => ({ t: g.tier, p: g.top, on: !!g.on })), ids: w.map((g) => g.id) }; },
    key: () => call('goals', 'winsKey') || '',
    enter(i, w) { I = i; W = w; L0 = (I.frames || []).filter(reach).slice(0, MAX_FRAMES); names = naming(list()); },
    leave() { if (menu) { const m = menu; menu = null; call('ui', 'closeChoice', m.id); } I = W = null; L0 = []; call('player', 'cameraCut', null); },
    // ---- לתמונות ולגביעים (goals) ----
    frames(o, y) { O = o; Y0 = y; return I ? list().map((q) => ({ ...q, x: o[0] + q.x, y: y + q.y, z: o[1] + q.z })) : null; },
    names: () => names.slice(),
    cups(o, y) {
      if (!I) return null; const w = (q) => ({ ...q, x: o[0] + q.x, z: o[1] + q.z });
      return { cabinets: (I.cups || []).map((q) => ({ ...w(q), y: y + q.y, id: I.wins ? I.wins[q.i] : null })), shelf: I.shelf ? w(I.shelf) : null };
    },
    // ---- ההליכה ----
    near() {
      if (!I || !W) return null; const st = W.st, fx = Math.sin(st.yaw), fz = -Math.cos(st.yaw); let best = null, bd = 1e9;
      list().forEach((q, slot) => { if (q.f !== st.f) return; const dx = st.x - q.x, dz = st.z - q.z, out = dx * q.nx + dz * q.nz, u = Math.abs(dx * q.nz - dz * q.nx); if (out < 0.25 || out > REACH || u > q.w / 2 + 0.15 || -(fx * q.nx + fz * q.nz) < 0.8) return; if (out + u < bd) { bd = out + u; best = { slot, q }; } });
      if (!best) return null; const id = hung()[best.slot], A = album(), p = id && A && A.pics.get(id);
      return { mine: 'frame', act: 'frame', k: String(best.slot), slot: best.slot, d: 0.7, label: id ? 'להחליף תמונה' : 'לתלות תמונה שלך', sub: p ? [p.place, p.day ? `יום ${p.day}` : ''].filter(Boolean).join(' · ') : '' };
    },
    act(a) { if (a.mine === 'frame') choose(a.slot).catch((e) => ctx.warn('תמונה לבית: ' + (e && e.message))); },
    /** מסתכלים בגביע מקרוב: ההליכה וההנחיות של הבית מחכות */
    busy: () => !!call('goals', 'cupOpen'),
    trophy: (a) => !!call('goals', 'openCups', O[0] + a.cx, O[1] + a.cz, a.f),
    onChoice(e) { if (!menu || !e || e.id !== menu.id) return false; const m = menu, c = m.cards[e.choice]; menu = null; if (c && I) hang(m.slot, c.id); return true; },
    hang, choose,
    save: () => ({ names }), load(s) { names = s && Array.isArray(s.names) ? s.names.filter((x) => typeof x === 'string').slice(0, MAX_FRAMES) : []; menu = null; },
    info: () => ({ menu: menu ? menu.cards.map((c) => c.item.name) : null, menuId: menu ? menu.id : null, frames: list().length, names: names.slice() }),
  };
}
