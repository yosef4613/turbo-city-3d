// כללי הפרסים (חישוב טהור, בלי three ובלי DOM): מין ראשון, אלבומים, הישגים, שיאים, דג היום, הזמנות ותחרות שבועית.
// המצב נשמר ב-S.pz (חלק מהשמירה של "מסביב לדיג"); שמירה ישנה בלי pz מתחילה ריקה והאלבומים נבדקים מהיומן.

export const fresh = () => ({
  albums: {},                 // id → יום
  paid: {},                   // הישג → כמה שולם
  records: { kg: null, len: null, value: null, day: null }, // {id, kg|len|value, day} · day: {day, n, value}
  today: { day: 0, n: 0, value: 0 },
  cups: 0,                    // כמה פעמים נשבר שיא אישי
  released: 0, ordersDone: 0, dayfish: 0, wins: 0,
  dayFish: null,              // {day, spot, id, len, giant, caught}
  orders: { day: 0, list: [] }, // {key, buyer, id, done}
  contest: null,              // {day, best, id, done, place}
  podiums: [],                // מקומות בתחרויות (1–3)
  goals: {},                  // מטרות שכבר הוזכרו בהודעה
  places: {},                 // עמדות ונקודות שדגו בהן: מזהה → יום
  streak: 0,                  // תפיסות ברצף בלי מין חדש
});

export function restore(s) {
  const d = fresh();
  if (!s || typeof s !== 'object') return d;
  for (const k of Object.keys(d)) {
    const v = s[k];
    if (v == null) continue;
    if (typeof d[k] === 'number') { if (Number.isFinite(v)) d[k] = v; } else if (k === 'podiums') { if (Array.isArray(v)) d[k] = v.filter((x) => Number.isFinite(x)).slice(-8); } else if (k === 'dayFish' || k === 'contest') { if (typeof v === 'object') d[k] = v; } else if (typeof v === 'object') Object.assign(d[k], v);
  }
  if (!Array.isArray(d.orders.list)) d.orders.list = [];
  return d;
}

// מספר קבוע ליום (לא תלוי בסדר הקריאות): אותו יום — אותו דג, אותן הזמנות, אותם מתחרים
export function seeded(day, salt = 0) {
  let h = (day * 2654435761 + salt * 40503 + 977) >>> 0;
  return () => { h = (h ^ (h << 13)) >>> 0; h = (h ^ (h >>> 17)) >>> 0; h = (h ^ (h << 5)) >>> 0; return h / 4294967296; };
}
const pickOf = (rnd, a) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];

// תפיסה: שיאים, היום הטוב, גביעים. first — מין ראשון. מחזיר {records:[שמות השיאים שנשברו]}
export function note(pz, e, day, first) {
  const out = [];
  if (pz.today.day !== day) pz.today = { day, n: 0, value: 0 };
  pz.today.n += 1; pz.today.value += Math.round(Number(e.value) || 0);
  if (!pz.records.day || pz.today.value > pz.records.day.value) pz.records.day = { ...pz.today };
  for (const k of ['kg', 'len', 'value']) {
    const v = Number(e[k]) || 0, r = pz.records[k];
    if (!r || v > r[k]) { pz.records[k] = { id: e.id, [k]: v, day }; if (r) out.push(k); }
  }
  if (e.record && !first) pz.cups += 1;
  if (e.keep === false) pz.released += 1;
  return { records: out };
}

// אלבומים שהושלמו עכשיו: log — מינים שנתפסו (id → {n}), list — 24 המינים (מ-species.json: water הוא מערך)
export function albumState(defs, list, log) {
  return (defs || []).map((a) => {
    const all = list.filter((s) => !a.water || [].concat(s.water).includes(a.water));
    const have = all.filter((s) => log[s.id] && log[s.id].n > 0).length;
    return { ...a, have, need: all.length };
  });
}
export function unlockAlbums(pz, defs, list, log, day) {
  const out = albumState(defs, list, log).filter((a) => pz.albums[a.id] == null && a.need > 0 && a.have >= a.need);
  for (const a of out) pz.albums[a.id] = day;
  return out;
}

export function dayFish(pz, cfg, day, spots, list) {
  if (pz.dayFish && pz.dayFish.day === day) return pz.dayFish;
  const rnd = seeded(day, 11);
  if (!spots.length) return null;
  const spot = pickOf(rnd, spots);
  const fits = list.filter((s) => s.keep !== false && [].concat(s.water).includes(spot.water));
  if (!fits.length) return null;
  const sp = pickOf(rnd, fits), giant = day % cfg.giantEvery === 0;
  pz.dayFish = { day, spot: spot.id, id: sp.id, len: Math.round(sp.base * (giant ? cfg.giantScale : cfg.scale)), giant, caught: false };
  return pz.dayFish;
}

export function orders(pz, cfg, day, list) {
  if (pz.orders.day === day) return pz.orders.list;
  const rnd = seeded(day, 29), fits = list.filter((s) => s.keep !== false), used = new Set(), out = [];
  for (let i = 0; i < cfg.perDay && fits.length > used.size; i++) {
    let sp = pickOf(rnd, fits);
    while (used.has(sp.id)) sp = fits[(fits.indexOf(sp) + 1) % fits.length];
    used.add(sp.id);
    out.push({ key: `${day}:${i}`, buyer: cfg.buyers[i % cfg.buyers.length].id, id: sp.id, done: false });
  }
  pz.orders = { day, list: out };
  return out;
}

// ---------- התחרות ----------
export const isContestDay = (cfg, day) => day >= cfg.first && (day - cfg.first) % cfg.every === 0;
export const nextContest = (cfg, day, tod) => { let d = Math.max(day, cfg.first); while (!isContestDay(cfg, d) || (d === day && tod >= cfg.to)) d += 1; return d; };
// המשקל של כל מתחרה בסוף היום, ומה כבר תלוי על הלוח בשעה tod
export function rivals(cfg, day, tod) {
  const rnd = seeded(day, 53);
  return cfg.rivals.map((r) => {
    const kg = Math.round((r.kg[0] + rnd() * (r.kg[1] - r.kg[0])) * 100) / 100, at = cfg.from + 0.5 + rnd() * (cfg.to - cfg.from - 1.5);
    return { name: r.name, kg, shown: tod >= at ? kg : 0 };
  });
}
export function standings(cfg, day, tod, mine) {
  return [...rivals(cfg, day, tod).map((r) => ({ name: r.name, kg: tod >= cfg.to ? r.kg : r.shown })), { name: 'יוסף', kg: mine || 0, me: true }].sort((a, b) => b.kg - a.kg);
}
// בסוף: המקום (1–3) או 0 — מי שלא תפס כלום לא מדורג
export function finish(cfg, pz) {
  const c = pz.contest;
  if (!c || c.done) return null;
  const table = standings(cfg, c.day, cfg.to, c.best), i = table.findIndex((r) => r.me);
  const place = c.best > 0 && i < 3 ? i + 1 : 0;
  c.done = true; c.place = place;
  if (place) { pz.podiums.push(place); if (pz.podiums.length > 8) pz.podiums.shift(); }
  if (place === 1) pz.wins += 1;
  return { place, table, money: place ? cfg.money[place - 1] : 0 };
}
