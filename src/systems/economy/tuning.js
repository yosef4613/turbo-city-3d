// שדרוגים שרואים על הרכב (r8-tuning): מה מותקן על כל רכב שלך, מה אפשר להתקין ובכמה, וההתקנה. הצורות עצמן — vehicles/tune.js ו-mesh_tune.js,
// השמות והמחירים — data/economy/tuning.json, המסך — ui/shop/tunehall.js, הרכב על המתקן — install.js.
// נשמר לפי הרכב שבבעלותך (carStyle), ולכן נשאר עליו כשמחליפים רכב, אחרי טעינה, בחניה בבית, במסך הרכבים וב"הדברים שלי".
// לשונית "חישוקים" של גרסה 3 (economy/style.js) — אותם שמונה חישוקים בשמות אחרים; הם עוברים לכאן (adopt)
const OLD_RIM = { alloy: 'five', multi: 'mesh', ten: 'ten', aero: 'turbine', steel: 'steel', sport: 'star', seven: 'seven', chrome: 'disc' };

export function createTuning({ ctx, cfg, call, state }) {
  const style = {}; // הדגם שבבעלותך → { rim, rimC, … } (נשמר)
  const lastKey = new Map(); // vid → מה הוחל עליו
  const part = (id) => cfg.parts.find((p) => p.id === id);
  const KEYS = ['rim', 'rimC', 'spoiler', 'roof', 'lamps', 'skirt', 'bumper', 'exhaust', 'wrap', 'wrapC', 'tint', 'plate', 'roofC'];
  const pfOf = () => { const u = state.up(); return { e: u.engine, b: u.brakes, g: u.grip, n: u.nitro }; };
  const some = (o) => Object.values(o).some((x) => x > 0);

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
    if (Object.keys(st).length) style[id] = st;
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
    return { vid, id, type: v.type, name: spec.name || v.type, color: state.colorOf(vid) || '#8a8f96', custom: customOf(id), fits: call('vehicles', 'customFits', v.type) || null, form: spec.form || null };
  }
  const bodyWord = (o, t) => (t.form ? o.bike : null) || (t.form ? null : o.hatch && !(t.fits.spoiler || []).includes('gt') ? o.hatch : null) || o.desc;

  // כל מה שהמסך צריך בקריאה אחת
  function view() {
    const t = target(); if (!t) return { car: null, parts: [], reason: 'צריך רכב: נכנסים לרכב שלך ובאים למוסך' };
    const st = style[t.id] || {}, F = t.fits;
    const reason = !state.unlocked() ? 'המוסך עוד סגור' : !F ? 'לרכב הזה אין חלקים' : !t.id ? 'הרכב הזה לא שלך. משדרגים רק רכב שלך' : null;
    const parts = !F ? [] : cfg.parts.map((p) => {
      if (!(F[p.id] || []).length) return null;
      const opts = p.id === 'plate' ? cfg.plates.map((s) => ({ id: s, name: s, price: p.price, desc: 'לוחית אישית' })) : p.options.filter((o) => F[p.id].includes(o.id));
      return { id: p.id, name: p.name, view: p.view, none: p.none, on: st[p.id] || null, color: p.id === 'rim' ? st.rimC || null : p.id === 'wrap' ? st.wrapC || null : null,
        options: opts.map((o) => ({ id: o.id, name: o.name, desc: bodyWord(o, t), price: o.price, reason: o.chapter && state.chapter() < o.chapter ? 'נפתח בפרק ' + o.chapter : null })) };
    }).filter(Boolean);
    return { car: { vid: t.vid, id: t.id, type: t.type, name: t.name, color: t.color, custom: t.custom }, style: { ...st }, parts, reason, here: state.atGarage(), rimColors: cfg.rimColors, wrapColors: cfg.wrapColors, platePrice: (part('plate') || {}).price, money: state.money() };
  }

  // המחיר של הזמנה: { rim: 'mesh', rimC: 'black', spoiler: null (להוריד), … } מול מה שמותקן עכשיו
  // perf — שדרוגי ביצועים (מנוע, בלמים…), רמה אחת כל אחד
  function quote(order, perf = []) {
    const t = target(); if (!t || (!t.fits && !perf.length)) return { ok: false, reason: 'אין רכב', price: 0, lines: [] };
    const st = style[t.id] || {}, lines = []; let bad = null;
    for (const p of cfg.parts) {
      if (!(p.id in order)) continue; const want = order[p.id] || null, now = st[p.id] || (p.id === 'roof' && st.roofC ? '__paint' : null), ck = p.id === 'rim' ? 'rimC' : p.id === 'wrap' ? 'wrapC' : null;
      if (want === now) { if (want && ck && order[ck] && order[ck] !== st[ck]) lines.push({ part: p.id, name: p.name + ': צבע אחר', price: cfg.recolor }); continue; }
      if (!want) { lines.push({ part: p.id, name: 'להוריד: ' + p.name, price: 0 }); continue; }
      const o = p.id === 'plate' ? { name: want, price: p.price } : p.options.find((q) => q.id === want);
      if (!o || (p.id !== 'plate' && !t.fits[p.id].includes(want)) || !t.fits[p.id].length) { bad = 'החלק לא מתאים לרכב הזה'; continue; }
      if (o.chapter && state.chapter() < o.chapter) bad = 'נפתח בפרק ' + o.chapter;
      lines.push({ part: p.id, name: p.id === 'plate' ? 'לוחית: ' + o.name : o.name, price: o.price });
    }
    const looks = lines.length > 0;
    for (const k of perf) { const n = state.perfNext(k); if (!n) { bad = 'כבר ברמה המרבית'; continue; } if (n.reason) bad = n.reason; lines.push({ part: k, name: n.name, price: n.price }); }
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
    const st = { ...(style[q.id] || {}) };
    for (const k of KEYS) if (k in order) { if (order[k]) st[k] = order[k]; else delete st[k]; }
    if ('roof' in order && (!order.roof || order.roof === 'black')) delete st.roofC; // חוזרים לגג של המפעל, או צובעים שחור
    if (!st.rim) delete st.rimC; if (!st.wrap) delete st.wrapC;
    if (Object.keys(st).length) style[q.id] = st; else delete style[q.id];
    const apply = () => applyTo(q.vid, q.id); if (!later) apply();
    ctx.emit('garage:tuned', { vid: q.vid, id: q.id, price: q.price, parts: q.lines.map((l) => l.part) });
    return { ...q, apply };
  }

  return {
    view, quote, buy, target, customOf,
    hold: null, // vid שבאמצע התקנה: החלק מופיע רק כשהמכונאי מגיע אליו
    sync(vid) { if (!vid || vid === this.hold) return; const id = state.idOf(vid); if (id) applyTo(vid, id); },
    /** רכבים שלך שעומדים בחוץ מקבלים גם הם שדרוג חדש */
    syncAll(cars) { for (const [vid, id] of cars) if (vid !== this.hold) applyTo(vid, id); },
    born(vid, id) { lastKey.set(vid, JSON.stringify(customOf(id))); },
    gone(vid) { lastKey.delete(vid); },
    save: () => JSON.parse(JSON.stringify(style)),
    load(s, old) {
      for (const k of Object.keys(style)) delete style[k]; lastKey.clear();
      if (s && typeof s === 'object') for (const [id, q] of Object.entries(s)) { if (!q || typeof q !== 'object') continue; const o = {}; for (const k of KEYS) if (typeof q[k] === 'string' || typeof q[k] === 'number') o[k] = q[k]; if (Object.keys(o).length) style[id] = o; }
      if (old && typeof old === 'object') for (const [id, o] of Object.entries(old)) adopt(id, o); // שמירה של גרסה 3
    },
  };
}
