// שדרוגים שרואים על הרכב (r8-tuning): מה מותקן על כל רכב שלך, מה אפשר להתקין ובכמה, וההתקנה. הצורות עצמן — vehicles/tune.js ו-mesh_tune.js,
// השמות והמחירים — data/economy/tuning.json, המסך — ui/shop/tunehall.js, הרכב על המתקן — install.js.
// r9-mygarage: חלק שקניתי נשאר שלי (own) — מחליפים בלי לשלם שוב; צבע הרכב, מדבקות, גודל חישוק וקליפר באותה הזמנה; ערכות; "העיצוב שלי"; וערך הרכב.
// נשמר לפי הרכב שבבעלותך (carStyle), ולכן נשאר עליו כשמחליפים רכב, אחרי טעינה, בחניה בבית, במסך הרכבים וב"הדברים שלי".
import { cleanStickers, STK_MAX } from '../vehicles/tune.js';

// לשונית "חישוקים" של גרסה 3 (economy/style.js) — אותם שמונה חישוקים בשמות אחרים; הם עוברים לכאן (adopt)
const OLD_RIM = { alloy: 'five', multi: 'mesh', ten: 'ten', aero: 'turbine', steel: 'steel', sport: 'star', seven: 'seven', chrome: 'disc' };

const DESIGNS = 6;

export function createTuning({ ctx, cfg, call, state }) {
  const style = {}; // הדגם שבבעלותך → { rim, rimC, … } (נשמר)
  const own = {}, spent = {}; // הדגם → { "חלק:ערך": 1 } — כל מה שנקנה לו · כמה הושקע בו
  let designs = []; // "העיצוב שלי": [{ name, style, paint }]
  const lastKey = new Map(); // vid → מה הוחל עליו
  const part = (id) => cfg.parts.find((p) => p.id === id);
  const KEYS = ['rim', 'rimC', 'rimS', 'calC', 'spoiler', 'roof', 'lamps', 'skirt', 'bumper', 'exhaust', 'wrap', 'wrapC', 'tint', 'plate', 'roofC', 'stk'];
  const pfOf = () => { const u = state.up(); return { e: u.engine, b: u.brakes, g: u.grip, n: u.nitro }; };
  const some = (o) => Object.values(o).some((x) => x > 0);
  const sizeName = (s) => (cfg.rimSizes.find((q) => q[0] === (s || '')) || [])[1] || '', nameIn = (L, id) => (L.find((q) => q[0] === id) || [])[1] || '';

  // ---------- מה כבר שלי ----------
  const has = (id, k) => !!(id && own[id] && own[id][k]);
  const mark = (id, ...ks) => { if (!id) return; const o = own[id] || (own[id] = {}); for (const k of ks) if (k) o[k] = 1; };
  const stkKey = (q) => 'stk:' + (q.k === 'text' ? 'text:' + q.t : q.k);
  // כל מה שמותקן עכשיו נחשב קנוי (גם בשמירות ישנות)
  function markStyle(id, st) {
    if (!st) return; for (const p of cfg.parts) if (st[p.id]) mark(id, p.id + ':' + st[p.id]);
    if (st.rim) mark(id, `rimC:${st.rim}:${st.rimC || 'silver'}`, st.rimS && 'rimS:' + st.rimS); if (st.wrap) mark(id, `wrapC:${st.wrap}:${st.wrapC}`); if (st.calC) mark(id, 'calC:' + st.calC); for (const q of st.stk || []) mark(id, stkKey(q));
  }

  /** מה שרואים על רכב שלך: הסגנון שלו ורמות השדרוג; null — כמו מהמפעל */
  function customOf(id) {
    if (!id) return null;
    const pf = pfOf(), o = { ...(style[id] || {}) }; if (some(pf)) o.pf = pf;
    return Object.keys(o).length ? o : null;
  }
  // מה שנקנה בלשונית של גרסה 3 (חישוק, גג צבוע) עובר לכאן, ואז מתנהג כמו כל שדרוג: בתמונות, ברחוב, בשמירה וכשמורידים אותו
  function adopt(id, o) {
    if (!id || !o) return; const st = { ...(style[id] || {}) };
    if (OLD_RIM[o.rim] && !st.rim) { st.rim = OLD_RIM[o.rim]; st.rimC = 'silver'; }
    if (/^#[0-9a-f]{6}$/i.test(o.roof || '') && !st.roof && !st.roofC) st.roofC = o.roof.toLowerCase();
    if (Object.keys(st).length) { style[id] = st; markStyle(id, st); }
  }
  function applyTo(vid, id) {
    const old = call('vehicles', 'style', vid); if (old && (old.rim || old.roof)) { adopt(id, old); call('vehicles', 'setStyle', vid, { rim: null, roof: null }); }
    const c = customOf(id), k = JSON.stringify(c); if (lastKey.get(vid) === k) return;
    if (call('vehicles', 'setCustom', vid, c) !== undefined) lastKey.set(vid, k);
  }

  // הרכב שעובדים עליו: זה שנוהגים בו, או האחרון כשהוא קרוב
  function target() {
    const vid = call('player', 'vehicle') || call('player', 'lastVehicle'), v = vid ? call('vehicles', 'get', vid) : null; if (!v) return null;
    const spec = call('vehicles', 'spec', v.type) || {}, id = state.idOf(vid), P = call('player', 'position');
    if (vid !== call('player', 'vehicle') && P && Math.hypot(P.x - v.x, P.z - v.z) > 40) return null;
    return { vid, id, type: v.type, name: spec.name || v.type, color: state.colorOf(vid) || '#8a8f96', custom: customOf(id), fits: call('vehicles', 'customFits', v.type) || null, form: spec.form || null, damage: v.damage || 0 };
  }
  const bodyWord = (o, t) => (t.form ? o.bike : null) || (t.form ? null : o.hatch && !(t.fits.spoiler || []).includes('gt') ? o.hatch : null) || o.desc;
  const goalOn = (g) => !g || !!((call('goals', 'list') || []).find((q) => q.id === g) || {}).on;
  const lockOf = (o) => (o.chapter && state.chapter() < o.chapter ? 'נפתח בפרק ' + o.chapter : o.goal && !goalOn(o.goal) ? `נפתח בהישג "${cfg.goals[o.goal] || ''}"` : null);

  /** ערך הרכב: המחיר שלו, רוב מה שהושקע בו, וחלק ממה שהושקע במנוע, בבלמים, באחיזה ובניטרו; נזק מוריד */
  function value(id, damage = 0) {
    if (!id) return 0; const base = state.basePrice(id), v = base + (spent[id] || 0) * 0.8 + state.perfSpent() * 0.4;
    return Math.round((v * (1 - 0.35 * Math.min(1, damage))) / 10) * 10;
  }

  // כל מה שהמסך צריך בקריאה אחת
  function view() {
    const t = target(); if (!t) return { car: null, parts: [], reason: 'צריך רכב: נכנסים לרכב שלך ובאים למוסך' };
    const st = style[t.id] || {}, F = t.fits;
    const reason = !state.unlocked() ? 'המוסך עוד סגור' : !F ? 'לרכב הזה אין חלקים' : !t.id ? 'הרכב הזה לא שלך. משדרגים רק רכב שלך' : null;
    const parts = !F ? [] : cfg.parts.map((p) => {
      if (!(F[p.id] || []).length) return null;
      const opts = p.id === 'plate' ? cfg.plates.map((s) => ({ id: s, name: s, price: p.price, desc: 'לוחית אישית' })) : p.options.filter((o) => F[p.id].includes(o.id));
      return { id: p.id, name: p.name, view: p.view, none: p.none, on: st[p.id] || null, color: p.id === 'rim' ? st.rimC || null : p.id === 'wrap' ? st.wrapC || null : null,
        options: opts.map((o) => { const mine = has(t.id, p.id + ':' + o.id); return { id: o.id, name: o.name, desc: bodyWord(o, t), price: mine ? 0 : o.price, own: mine, goal: !!o.goal, reason: mine ? null : lockOf(o) }; }) };
    }).filter(Boolean);
    return { car: { vid: t.vid, id: t.id, type: t.type, name: t.name, color: t.color, custom: t.custom, value: value(t.id, t.damage), spent: spent[t.id] || 0 }, style: { ...st }, parts, reason, here: state.atGarage(),
      rimColors: F && F.size && F.size.length ? cfg.rimColors : cfg.rimColors.slice(0, 6), rimSizes: F && F.size && F.size.length ? cfg.rimSizes : [], calipers: F && F.cal && F.cal.length ? cfg.calipers : null, wrapColors: cfg.wrapColors, platePrice: (part('plate') || {}).price,
      paints: state.paints().map((c) => ({ ...c, own: has(t.id, 'paint:' + c.hex.toLowerCase()), price: has(t.id, 'paint:' + c.hex.toLowerCase()) ? 0 : c.price })), stickers: !!(F && F.stk && F.stk.length), stkMax: STK_MAX, ownStk: Object.keys(own[t.id] || {}).filter((k) => k.startsWith('stk:')).map((k) => k.slice(4)),
      kits: !F ? [] : cfg.kits.map((k) => ({ id: k.id, name: k.name, desc: k.desc, order: fitKit(k, F, t.type, t.id) })), designs: designs.map((d, i) => ({ i, name: d.name, paint: d.paint, order: fitDesign(d, F) })), money: state.money() };
  }
  // ערכה או עיצוב שמור על הרכב הזה: רק מה שמתאים לו
  function fitOrder(o, F) { const q = {}; for (const k of Object.keys(o || {})) { if (['rimC', 'rimS', 'wrapC', 'stk', 'roofC'].includes(k)) continue; if (k === 'calC' ? F.cal.length : (F[k] || []).includes(o[k]) || (k === 'plate' && F.plate.length)) q[k] = o[k]; } if (q.rim) { q.rimC = o.rimC || 'silver'; if (F.size.includes(o.rimS)) q.rimS = o.rimS; } if (q.wrap) q.wrapC = o.wrapC; return q; }
  function fitStk(L, F, type) { const P = call('vehicles', 'stickerPlaces', type); return F.stk && F.stk.length ? cleanStickers((L || []).filter((q) => !P || P.includes(q.p))) : null; }
  function fitKit(k, F, type, id) { const q = fitOrder(k.order, F); for (const p of cfg.parts) { const o = q[p.id] && (p.options || []).find((z) => z.id === q[p.id]); if (o && lockOf(o) && !has(id, p.id + ':' + o.id)) delete q[p.id]; } /* חלק שעוד נעול לא חוסם את הערכה */ const L = fitStk(k.stk, F, type); if (L) q.stk = L; q.kit = k.id; return q; }
  function fitDesign(d, F) { if (!F) return null; const q = {}; for (const p of cfg.parts) if ((F[p.id] || []).length) q[p.id] = null; Object.assign(q, fitOrder(d.style, F)); if (F.stk.length) q.stk = cleanStickers(d.style.stk) || []; if (F.cal.length && !q.calC) q.calC = null; if (d.paint) q.paint = d.paint; return q; }

  // המחיר של הזמנה: { rim: 'mesh', rimC: 'black', spoiler: null (להוריד), stk: [כל המדבקות], paint: '#…', … } מול מה שמותקן עכשיו
  // perf — שדרוגי ביצועים (מנוע, בלמים…), רמה אחת כל אחד. חלק שכבר נקנה לרכב הזה — חינם
  function quote(order, perf = []) {
    const t = target(); if (!t || (!t.fits && !perf.length)) return { ok: false, reason: 'אין רכב', price: 0, lines: [] };
    const st = style[t.id] || {}, lines = [], F = t.fits || {}; let bad = null; const add = (p, name, price, keys = []) => lines.push({ part: p, name, price: keys.length && keys.every((k) => has(t.id, k)) ? 0 : price, own: keys.length > 0 && keys.every((k) => has(t.id, k)), keys });
    for (const p of cfg.parts) {
      if (!(p.id in order)) continue; const want = order[p.id] || null, now = st[p.id] || (p.id === 'roof' && st.roofC ? '__paint' : null), ck = p.id === 'rim' ? 'rimC' : p.id === 'wrap' ? 'wrapC' : null, col = ck && want ? order[ck] || st[ck] || (ck === 'rimC' ? 'silver' : null) : null;
      if (want === now) {
        if (want && ck && col && col !== st[ck]) add(p.id, p.name + ': צבע אחר', cfg.recolor, [`${ck}:${want}:${col}`]);
      } else if (!want) add(p.id, 'להוריד: ' + p.name, 0);
      else {
        const o = p.id === 'plate' ? { name: want, price: p.price } : p.options.find((q) => q.id === want), key = p.id + ':' + want;
        if (!o || (p.id !== 'plate' && !F[p.id].includes(want)) || !(F[p.id] || []).length) { bad = 'החלק לא מתאים לרכב הזה'; continue; }
        if (!has(t.id, key) && lockOf(o)) bad = lockOf(o);
        add(p.id, p.id === 'plate' ? 'לוחית: ' + o.name : o.name, o.price, [key]); if (has(t.id, key) && ck && col && !has(t.id, `${ck}:${want}:${col}`)) add(p.id, p.name + ': צבע אחר', cfg.recolor, [`${ck}:${want}:${col}`]);
      }
      if (p.id === 'rim' && want && 'rimS' in order && (order.rimS || '') !== (st.rimS || '')) { const s = cfg.rimSizes.find((q) => q[0] === (order.rimS || '')); if (!s || (s[0] && !F.size.includes(s[0]))) bad = 'הגודל לא מתאים לרכב הזה'; else add('rim', 'חישוק ' + s[1], s[2], s[0] ? ['rimS:' + s[0]] : []); }
    }
    if ('calC' in order && (order.calC || null) !== (st.calC || null)) { if (!order.calC) add('calC', 'קליפרים של המפעל', 0); else if (!(F.cal || []).includes(order.calC)) bad = 'החלק לא מתאים לרכב הזה'; else add('calC', 'קליפרים: ' + nameIn(cfg.calipers.colors, order.calC), cfg.calipers.price, ['calC:' + order.calC]); }
    if ('stk' in order) {
      const L = cleanStickers(order.stk) || [], was = st.stk || []; if (L.length && !(F.stk || []).length) bad = 'אין כאן מקום למדבקות';
      else if (JSON.stringify(L) !== JSON.stringify(was)) { const seen = new Set(), names = []; for (const q of L) { const k = stkKey(q), d = call('vehicles', 'sticker', q.k); if (!d) { bad = 'המדבקה לא נמצאה'; continue; } if (seen.has(k) || has(t.id, k)) { continue; } seen.add(k); names.push(k); add('stk', 'מדבקה: ' + (q.k === 'text' ? q.t : d.name), d.price, [k]); } if (!names.length) add('stk', L.length ? 'מדבקות: שינוי' : 'להוריד את המדבקות', 0); }
    }
    if (order.paint && order.paint.toLowerCase() !== String(t.color).toLowerCase()) { const c = state.paints().find((q) => q.hex.toLowerCase() === order.paint.toLowerCase()), k = 'paint:' + order.paint.toLowerCase(); if (!c && !has(t.id, k)) bad = 'הצבע לא קיים'; else { if (c && c.locked && !has(t.id, k)) bad = c.reason; add('paint', 'צבע: ' + (c ? c.name : 'הקודם'), c ? c.price : 0, [k]); } }
    if (order.kit && lines.length) { const sum = lines.reduce((a, l) => a + l.price, 0), off = Math.round((sum * cfg.kitOff) / 10) * 10; if (off > 0) lines.push({ part: 'kit', name: 'הנחת ערכה', price: -off, keys: [] }); }
    const looks = lines.length > 0;
    for (const k of perf) { const n = state.perfNext(k); if (!n) { bad = 'כבר ברמה המרבית'; continue; } if (n.reason) bad = n.reason; lines.push({ part: k, name: n.name, price: n.price, keys: [] }); }
    const price = lines.reduce((a, l) => a + l.price, 0);
    const reason = !state.unlocked() ? 'המוסך עוד סגור' : looks && !t.id ? 'הרכב הזה לא שלך' : bad || (!lines.length ? 'לא נבחר כלום' : !state.atGarage() ? 'מתקינים במוסך של טורבו' : state.chased() ? 'בזמן מרדף אי אפשר' : state.money() < price ? 'אין מספיק כסף' : null);
    return { ok: !reason, reason, price, lines, vid: t.vid, id: t.id };
  }
  /** משלמים ורושמים. הרכב עצמו משתנה מיד, או (later) כשמי שקרא מפעיל את apply — באמצע ההתקנה */
  function buy(order, later, perf = []) {
    const q = quote(order, perf); if (!q.ok) return null;
    const looks = q.lines.filter((l) => !perf.includes(l.part)).reduce((a, l) => a + l.price, 0); if (looks > 0) state.pay(looks, 'garage:tuning');
    if (later) this.hold = q.vid; for (const k of perf) state.buyPerf(k);
    if (!q.id) return { ...q, apply() {} };
    const t = target(), was = String(t.color || '').toLowerCase(); if (looks > 0) spent[q.id] = (spent[q.id] || 0) + looks; for (const l of q.lines) mark(q.id, ...(l.keys || []));
    const st = { ...(style[q.id] || {}) };
    for (const k of KEYS) if (k in order) { const v = k === 'stk' ? cleanStickers(order.stk) : order[k]; if (v) st[k] = v; else delete st[k]; }
    if ('roof' in order && (!order.roof || order.roof === 'black')) delete st.roofC; // חוזרים לגג של המפעל, או צובעים שחור
    if (!st.rim) { delete st.rimC; delete st.rimS; } if (!st.wrap) delete st.wrapC;
    if (Object.keys(st).length) style[q.id] = st; else delete style[q.id]; markStyle(q.id, st);
    const paint = order.paint && order.paint.toLowerCase() !== was ? order.paint : null; if (paint && /^#[0-9a-f]{6}$/.test(was)) mark(q.id, 'paint:' + was); // הצבע הקודם נשאר שלי
    const apply = () => { applyTo(q.vid, q.id); if (paint) state.setPaint(q.vid, q.id, paint); }; if (!later) apply();
    ctx.emit('garage:tuned', { vid: q.vid, id: q.id, price: q.price, parts: [...new Set(q.lines.map((l) => l.part))] });
    return { ...q, apply };
  }
  /** "העיצוב שלי": שומרים את מה שעל הרכב (או את ההזמנה, מה שרואים עכשיו) ומחילים על רכב אחר */
  function saveDesign(name, look, paint) {
    const st = {}; for (const k of KEYS) if (look && look[k] && k !== 'plate') st[k] = look[k]; if (!Object.keys(st).length && !paint) return false;
    const nm = String(name || '').replace(/[^0-9A-Za-zא-ת\-!?.'" ]/g, '').trim().slice(0, 16) || 'עיצוב ' + (designs.length + 1); designs = designs.filter((d) => d.name !== nm); designs.push({ name: nm, style: JSON.parse(JSON.stringify(st)), paint: paint || null }); while (designs.length > DESIGNS) designs.shift(); return nm;
  }

  return {
    view, quote, buy, target, customOf, saveDesign, value: (id, dmg) => value(id, dmg), styled: (id) => { const s = style[id]; return s ? ['rim', 'spoiler', 'roof', 'skirt', 'bumper', 'exhaust', 'wrap', 'calC'].filter((k) => s[k]).length + (s.stk || []).length : 0; },
    dropDesign(i) { designs.splice(i, 1); return true; }, designs: () => designs.map((d) => ({ ...d })),
    hold: null, // vid שבאמצע התקנה: החלק מופיע רק כשהמכונאי מגיע אליו
    sync(vid) { if (!vid || vid === this.hold) return; const id = state.idOf(vid); if (id) applyTo(vid, id); },
    /** רכבים שלך שעומדים בחוץ מקבלים גם הם שדרוג חדש */
    syncAll(cars) { for (const [vid, id] of cars) if (vid !== this.hold) applyTo(vid, id); },
    born(vid, id) { lastKey.set(vid, JSON.stringify(customOf(id))); },
    gone(vid) { lastKey.delete(vid); },
    save: () => JSON.parse(JSON.stringify(style)),
    saveMore: () => JSON.parse(JSON.stringify({ own: Object.fromEntries(Object.entries(own).map(([k, o]) => [k, Object.keys(o)])), spent, designs })),
    load(s, old, more) {
      for (const o of [style, own, spent]) for (const k of Object.keys(o)) delete o[k]; designs = []; lastKey.clear();
      if (s && typeof s === 'object') for (const [id, q] of Object.entries(s)) { if (!q || typeof q !== 'object') continue; const o = {}; for (const k of KEYS) if (k !== 'stk' && (typeof q[k] === 'string' || typeof q[k] === 'number')) o[k] = q[k]; const L = cleanStickers(q.stk); if (L) o.stk = L; if (Object.keys(o).length) style[id] = o; }
      if (old && typeof old === 'object') for (const [id, o] of Object.entries(old)) adopt(id, o); // שמירה של גרסה 3
      if (more && more.own) for (const [id, L] of Object.entries(more.own)) if (Array.isArray(L)) mark(id, ...L.filter((k) => typeof k === 'string').slice(0, 400));
      for (const [id, st] of Object.entries(style)) markStyle(id, st);
      if (more && more.spent) for (const [id, n] of Object.entries(more.spent)) if (n > 0) spent[id] = Math.round(n); else delete spent[id];
      if (!more) for (const [id, st] of Object.entries(style)) spent[id] = cfg.parts.reduce((a, p) => a + (st[p.id] ? (p.id === 'plate' ? p.price : (p.options.find((q) => q.id === st[p.id]) || {}).price || 0) : 0), 0); // שמירה ישנה: לפי מה שמותקן
      if (more && Array.isArray(more.designs)) designs = more.designs.filter((d) => d && typeof d.name === 'string' && d.style && typeof d.style === 'object').slice(0, DESIGNS);
    },
  };
}
