// דלק (r5-careers). מהמשחק הקודם: 029 refuelAtStation (₪4 לאחוז, תדלוק חירום 5% כשאין כסף), 028 (0.0035% למטר → ~28 ק"מ במיכל),
// מיכל נייד 120 ₪ → ‎+15%‎ (SHOP_CATALOG fuel-can).
// במינון שלא מציק:
//   · במשימה, בעבודה, במבחן ובמרדף המיכל לא יורד מתחת ל-FLOOR — הדלק לא נגמר אף פעם באמצע;
//   · מיכל ריק לא עוצר: הרכב זוחל (vehicles.setLimp), ו-F ליד הרכב נותן שלוש דרכים להמשיך — מיכל נייד, תדלוק חירום חינם, גרירה;
//   · כל רכב שלא נהגת בו עוד, וכל רכב בשמירה ישנה — מיכל מלא. הדלק מחושב רק לרכב של השחקן, 10 פעמים בשנייה. אופניים וסירות — בלי דלק. רכב חשמלי — אותו דבר, "טעינה".
// מה שרואים (המתדלק, הצינור) — fuel_view.js, נטען רק ליד תחנה. המד — ui/hud/speedo.js (economy.fuel()).
export const PER_PCT = 4, CAN_PRICE = 120, CAN_PCT = 15, FLOOR = 6, LOW = 15;
const PER_M = 0.0035, LIMP = 5.6, RATE = 14; // % למטר · מ"ש · % לשנייה בתדלוק
const NONE = new Set(['bicycle', 'horse']), EV = /^ev|electric|^tuk$/;
const HEAVY = { truck: 1.7, bus: 1.7 };

export function createFuel(ctx, H) {
  const { call, change, money, myCars, playerVid } = H;
  let byModel = {}, cans = 0, pending = null;
  const tank = new Map(); // vid → %
  let last = null, acc = 0, warned = '', limped = null, fill = null, sites = null, view = null, viewP = null, hint = '';
  // בלי הקצאות: האובייקט של הרכב ושל הסוג נשמרים (מתעדכנים 10 פעמים בשנייה)
  const kinds = new Map(), VI = { v: {}, s: null, kind: null };
  const kindOf = (type) => { let k = kinds.get(type); if (!k) { const s = call('vehicles', 'spec', type) || {}; k = { s, kind: s.kind === 'boat' || NONE.has(type) ? null : EV.test(type) ? 'electric' : 'fuel' }; kinds.set(type, k); } return k; };
  const infoOf = (vid) => { const v = vid ? (H.fn('vehicles', 'getInto') ? call('vehicles', 'getInto', vid, VI.v) : call('vehicles', 'get', vid)) : null; if (!v) return null; const k = kindOf(v.type); return { v: v === VI.v ? VI.v : v, s: k.s, kind: k.kind }; };
  const step = { n: 0 };
  function pct(vid) {
    if (tank.has(vid)) return tank.get(vid);
    const m = myCars.get(vid);
    let p = m && Number.isFinite(byModel[m]) ? byModel[m] : 100;
    if (!m && pending != null && (vid === playerVid() || vid === call('player', 'lastVehicle'))) { p = pending; pending = null; }
    tank.set(vid, p);
    return p;
  }
  function put(vid, p) { p = Math.max(0, Math.min(100, p)); tank.set(vid, p); const m = myCars.get(vid); if (m) byModel[m] = p; if (p > 0) free(); if (p > LOW) warned = ''; }
  const free = () => { if (limped) { call('vehicles', 'setLimp', limped, 0); limped = null; } };
  const busy = () => !!call('missions', 'active') || Number(call('police', 'wanted')) > 0;
  // הרכב שמדברים עליו: זה שנוהגים בו, או זה שיצאו ממנו (עד 12 מ')
  function near() {
    const vid = playerVid(); if (vid) return vid;
    const l = call('player', 'lastVehicle'), p = call('player', 'position'), v = l ? call('vehicles', 'get', l) : null;
    return v && p && Math.hypot(v.x - p.x, v.z - p.z) < 12 ? l : null;
  }

  // ---------- התחנות ----------
  function findSites() {
    const d = call('world', 'data'); if (!d || !Array.isArray(d.buildings)) return [];
    const out = [];
    for (let n = 1; n <= 4; n++) {
      const p = call('world', 'poi', 'gas_station_' + n), b = p && d.buildings.find((q) => q.poi === 'gas_station_' + n);
      if (b) out.push({ n, poly: b.poly, name: p.name, x: p.x, z: p.z });
    }
    return out;
  }
  const loadView = () => { if (!viewP) viewP = import('./fuel_view.js').then((m) => (view = m.createFuelView(ctx, sites))).catch((e) => { ctx.warn('fuel_view:', e && e.message); return null; }); return viewP; };
  const pumpOf = (s) => (view && view.site(s.n)) || { x: s.x, z: s.z, r: 13 };
  function siteAt(x, z) { for (const s of sites || []) { const q = pumpOf(s); if (Math.hypot(q.x - x, q.z - z) < q.r) return s; } return null; }

  function addPlaces() {
    for (const s of sites) {
      const q = pumpOf(s);
      call('ui', 'addPlace', { id: 'pump_' + s.n, name: 'משאבת הדלק', sub: `תדלוק · ₪${PER_PCT} לכל אחוז`, x: q.x, z: q.z, r: q.r,
        when: () => { if (fill) return false; const i = infoOf(near()); return !!(i && i.kind && pct(near()) < 97 && Math.abs(i.v.kmh || 0) < 12); },
        open: () => { start(s); return false; } });
    }
  }

  function start(s) {
    const vid = near(), i = infoOf(vid);
    const say = (t, k) => call('ui', 'toast', t, { kind: k || 'info', icon: 'fuel', ms: 3500 });
    if (!i || !i.kind) { say('אין כאן רכב לתדלק'); return false; }
    if (Math.abs(i.v.kmh || 0) > 3) { say('עצור את הרכב ליד המשאבה', 'warn'); return false; }
    const p = pct(vid), max = Math.min(100 - p, Math.floor(money() / PER_PCT));
    if (max < 1) {
      if (p < 5) { put(vid, 5); say('תדלוק חירום: 5% על חשבון התחנה — שלא תיתקע', 'ok'); ctx.emit('fuel:filled', { vid, pct: 5, cost: 0 }); return true; }
      say('אין מספיק כסף לתדלוק', 'warn'); return false;
    }
    fill = { vid, n: s.n, from: p, to: p + max, at: p, t: 0, x: i.v.x, z: i.v.z, kind: i.kind, hold: 1.3 };
    if (view) view.begin(s.n, vid);
    call('audio', 'play', 'click', { volume: 0.6 });
    ctx.emit('fuel:start', { vid, station: s.n });
    return true;
  }
  function stop(done) {
    const f = fill; fill = null;
    if (!f) return;
    call('ui', 'prompt', null);
    if (view) view.end();
    const got = Math.round(f.at - f.from), cost = got * PER_PCT;
    if (got > 0) {
      put(f.vid, f.from + got);
      change(-cost, 'fuel:station', 'fuel');
      call('ui', 'toast', `${f.kind === 'electric' ? 'נטען' : 'תודלק'} ${got}% · ₪${cost}${done && f.to > 99 ? ' — מלא' : ''}`, { kind: 'ok', icon: 'fuel', ms: 3500 });
    }
    ctx.emit('fuel:filled', { vid: f.vid, pct: got, cost });
  }
  function filling(dt) {
    const f = fill, i = infoOf(f.vid);
    if (!i || Math.hypot(i.v.x - f.x, i.v.z - f.z) > 1.2) { stop(false); return; }
    f.t += dt;
    if (f.t < f.hold) { call('ui', 'prompt', { keys: ['F'], text: 'המתדלק מחבר את הצינור…', sub: 'F — לעצור' }); }
    else {
      f.at = Math.min(f.to, f.at + RATE * dt);
      if (view) view.progress(f.at / 100);
      call('ui', 'prompt', { keys: ['F'], text: `${f.kind === 'electric' ? 'טוענים' : 'מתדלקים'} ${Math.round(f.at)}% · ₪${Math.round(f.at - f.from) * PER_PCT}`, sub: 'F — לעצור' });
      if (f.at >= f.to - 1e-6) { stop(true); return; }
    }
    if (f.t > 0.4 && ctx.input.pressed('action')) { ctx.input.consume('action'); stop(false); }
  }

  // ---------- מיכל ריק ----------
  function rescue() {
    const vid = near();
    if (!vid || pct(vid) > 0) return false;
    const opts = [cans > 0 ? `מיכל נייד (יש ${cans}) — ‎+${CAN_PCT}%` : `להזמין מיכל נייד · ₪${CAN_PRICE} — ‎+${CAN_PCT}%`, 'תדלוק חירום — חינם, 5%', 'גרירה למוסך'];
    call('ui', 'choice', 'economy:fuel', 'המיכל ריק. איך ממשיכים?', opts);
    return true;
  }
  ctx.on('ui:choice', (e) => {
    if (!e || e.id !== 'economy:fuel') return;
    const k = Number.isFinite(e.index) ? e.index : -1, vid = near();
    if (!vid) return;
    if (k === 0) { if (cans < 1 && !buyCan()) k0(vid); else useCan(vid); } else if (k === 1) k0(vid); else if (k === 2) H.tow();
  });
  const k0 = (vid) => { put(vid, Math.max(5, pct(vid))); call('ui', 'toast', 'תדלוק חירום: 5%. התחנה הקרובה מסומנת ב-GPS', { kind: 'ok', icon: 'fuel', ms: 4000 }); toStation(); };
  function buyCan() { if (money() < CAN_PRICE || cans >= 3) return false; change(-CAN_PRICE, 'fuel:can', 'fuel'); cans++; ctx.emit('fuel:can', { cans }); return true; }
  function useCan(vid = near()) {
    if (!vid || cans < 1 || pct(vid) > 99) return false;
    cans--; put(vid, pct(vid) + CAN_PCT);
    loadView().then((V) => V && V.can(vid));
    call('ui', 'toast', `המיכל הנייד נשפך פנימה: ‎+${CAN_PCT}%`, { kind: 'ok', icon: 'fuel' });
    ctx.emit('fuel:can', { cans });
    return true;
  }
  function nearest() { const p = call('player', 'position'); let b = null, bd = 1e9; for (const s of sites || []) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; b = s; } } return b ? { ...b, dist: Math.round(bd) } : null; }
  function toStation() { const s = nearest(); if (!s) return false; const q = pumpOf(s); call('ui', 'setGps', { x: q.x, z: q.z }, { user: true, label: s.name }); return true; }

  const api = {
    // null — אין רכב, או רכב בלי מיכל. {pct 0–100, kind, low, empty, filling, vid, range (ק"מ), cans}
    fuel(id) {
      const vid = id || playerVid(), i = infoOf(vid);
      if (!i || !i.kind) return null;
      const p = fill && fill.vid === vid ? fill.at : pct(vid);
      return { pct: p, kind: i.kind, low: p < LOW, empty: p <= 0, filling: !!(fill && fill.vid === vid), vid, range: Math.round((p / (PER_M * (HEAVY[i.s.kind] || 1))) / 100) / 10, cans };
    },
    setFuel(vid, p) { if (!infoOf(vid)) return false; put(vid, Number(p) || 0); return true; },
    refuel() { const p = call('player', 'position'), s = p && siteAt(p.x, p.z); return s ? start(s) : false; },
    stopRefuel: () => stop(false),
    fuelCans: () => cans, buyFuelCan: buyCan, useFuelCan: () => useCan(),
    gasStation: () => { const s = nearest(); if (!s) return null; const q = pumpOf(s); return { ...s, px: q.x, pz: q.z, r: q.r, view: view ? view.state() : null }; }, gpsToGas: toStation,
  };
  return {
    api,
    update(dt) {
      if (!sites) { if (call('ui', 'addPlace', { id: 'pump_0', x: NaN, z: NaN, open: () => false }) === undefined) return; sites = findSites(); addPlaces(); }
      if (fill) filling(dt);
      acc += dt;
      if (acc < 0.1) return;
      acc = 0;
      const pos = call('player', 'position');
      if (pos && sites.length && ++step.n % 4 === 0) {
        const s = nearest();
        if (s.dist < 160 && !view) loadView().then((V) => { if (V) addPlaces(); });
        if (view) view.near(s, s.dist, pos);
      }
      const vid = playerVid();
      if (!vid) { last = null; hintOff(); return; }
      const i = infoOf(vid);
      if (!i || !i.kind) { last = null; hintOff(); return; }
      let p = pct(vid);
      if (last && last.vid === vid) {
        const d = Math.hypot(i.v.x - last.x, i.v.z - last.z);
        if (d > 0.05 && d < 14 && p > 0) { // מעל זה — קפיצה (מפה, משימה), לא נסיעה
          const q = p - d * PER_M * (HEAVY[i.s.kind] || (i.s.power > 250 ? 1.35 : 1));
          p = Math.max(busy() ? Math.min(p, FLOOR) : 0, q);
          put(vid, p);
        }
      }
      if (!last) last = {};
      last.vid = vid; last.x = i.v.x; last.z = i.v.z;
      if (p <= 0 && busy()) { p = FLOOR; put(vid, p); } // התחילה משימה עם מיכל ריק — הדלק לא עוצר אותה
      if (p <= 0) {
        if (limped !== vid) { free(); limped = vid; call('vehicles', 'setLimp', vid, LIMP); }
        if (warned !== 'empty') { warned = 'empty'; call('ui', 'toast', 'המיכל ריק — הרכב זוחל. עצור ולחץ F כדי להמשיך', { kind: 'warn', icon: 'fuel', ms: 6000 }); ctx.emit('fuel:empty', { vid }); }
        call('ui', 'addPlace', { id: 'fuel_empty', name: 'המיכל ריק', sub: 'מיכל, תדלוק חירום או גרירה', x: i.v.x, z: i.v.z, r: 8, when: () => pct(vid) <= 0 && near() === vid, open: () => { rescue(); return false; } });
        hint = 'e';
      } else {
        hintOff();
        if (p < LOW && !warned && !busy()) { warned = 'low'; call('ui', 'toast', 'הדלק נמוך — הטלפון (P), "הרכב שלי", מוביל לתחנה הקרובה', { kind: 'info', icon: 'fuel', ms: 5000 }); ctx.emit('fuel:low', { vid }); }
      }
    },
    despawned(vid) { tank.delete(vid); if (limped === vid) limped = null; },
    save() { const vid = playerVid() || call('player', 'lastVehicle'); return { m: { ...byModel }, car: vid && tank.has(vid) ? Math.round(tank.get(vid) * 10) / 10 : null, cans }; },
    load(s) {
      free(); fill = null; warned = ''; last = null; tank.clear();
      byModel = s && s.m ? { ...s.m } : {}; cans = (s && s.cans) || 0; pending = s && Number.isFinite(s.car) ? s.car : 100;
      if (view) view.end();
    },
    dispose() { free(); if (view) view.dispose(); },
  };
  function hintOff() { if (hint) { hint = ''; call('ui', 'removePlace', 'fuel_empty'); } }
}
