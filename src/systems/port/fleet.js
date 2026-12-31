// הצי של הנמל והמפרץ (r5-port): מי נמצא איפה, מתי נכנסים ומתי יוצאים. בלי three — הדגם של כל אונייה מגיע מבחוץ
// (E.mesh), כך שאותו קוד רץ גם בבדיקה ב-node (tests/port/fleet.mjs). transit.js קורא ל-update בכל צעד ול-place בכל פריים.
//
// הרציפים: שתי אוניות המכולות חולקות את רציף העגורנים; המכלית, הצובר וספינת הרכבים — את הרציף הדרומי. מי שהרציף שלה
// תפוס מחכה במעגן שלפני גשר המגדלים, ורואים אותה עוגנת.
// השיירה (convoy): גשר המגדלים נפתח לכל היותר פעם ב-~4 דקות, ולכן כל המעברים נעשים בפתיחה אחת — אונייה יוצאת מרציף
// העגורנים וזו שמחכה נכנסת מיד אחריה; ולפעמים גם יוצאת לפניהן (או נכנסת אחריהן) אונייה של הרציף הדרומי.
// אונייה לא עוזבת את הרציף לפני שהכנפיים למעלה — אף אחת לא נתקעת באמצע האגן.
import { chaikin, makePath, samplePath } from '../traffic/geo.js';
import { HARBOR, TB } from '../../shared/bigbridges.js';
import { PORT } from '../../shared/portstate.js';
import { FERRY, FERRY_PATH } from '../../shared/ferry.js';
import * as R from './routes.js';

const STEP_S = 1 / 60;
const CRANE_DWELL = 300, CRANE_IDLE = 50;      // עגינה ברציף העגורנים; העגורנים מפסיקים 50 שנ' לפני היציאה
const CRUISE_DWELL = 300;                       // אוניית הנוסעים ברציף שלה
const SOUTH_MIN = 400;                          // עגינה מזערית ברציף הדרומי (בפועל — עד השיירה המתאימה הבאה)
const ASK = 27, SOUTH_LEAD = 52;                // כמה לפני היציאה מבקשים פתיחה; וכמה קודם יוצאת הדרומית
const SEA_V = 12.5, IN_V = 7, BASIN_V = 5.2;  // מ'/ש': בים, בכניסה, באגן עם הגוררות
const IN_LEAD = 4;                              // הנכנסת יוצאת מהמעגן כשהיוצאת באמצע הפתח
const GATE_HOLD = 62;                           // מהחרטום לציר הכביש: איפה עוצרים אם הגשר עוד סגור

/** ההפרדה (מ') בין שתי אוניות כמלבנים מסובבים; שלילי — חופפות. בלי הקצאות */
export function hullGap(ax, az, ah, aL, aB, bx, bz, bh, bL, bB) {
  const dx = bx - ax, dz = bz - az, sa = Math.sin(ah), ca = Math.cos(ah), sb = Math.sin(bh), cb = Math.cos(bh);
  const c = Math.abs(sa * sb + ca * cb), s = Math.abs(sa * cb - ca * sb); // הזווית בין הצירים
  const g1 = Math.abs(dx * sa - dz * ca) - aL / 2 - (bL * c + bB * s) / 2;
  const g2 = Math.abs(dx * ca + dz * sa) - aB / 2 - (bL * s + bB * c) / 2;
  const g3 = Math.abs(dx * sb - dz * cb) - bL / 2 - (aL * c + aB * s) / 2;
  const g4 = Math.abs(dx * cb + dz * sb) - bB / 2 - (aL * s + aB * c) / 2;
  return Math.max(g1, g2, g3, g4);
}

/** E: { cfg, world, now(), isWater(x,z), mesh(kind, name, liv) → { obj, L, B }, docked?(sh) }. מחזיר את הצי; build() — מחולל */
export function createFleet(E) {
  const { cfg, world, isWater } = E, yieldK = E.yieldK || (() => 1); // yieldK — האטה, צפירה ועצירה לפני הסירה של השחקן (transit.js)
  const sp = cfg.ships;
  const ships = [];
  const _a = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 }, _b = { ...(_a) }, P1 = { x: 0, z: 0, h: 0 }, P2 = { x: 0, z: 0, h: 0 };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const smooth = (f) => { const t = Math.max(0, Math.min(1, f)); return t * t * (3 - 2 * t); };
  const path = (pts, closed = false) => makePath(chaikin(pts, 3, closed), closed);

  // ---------- הקמה ----------
  function mk(kind, name, phases, liv = 0, o = {}) {
    const m = E.mesh(kind, name, liv);
    const sh = { kind, name, obj: m.obj, phases, ph: 0, s: 0, t: 0, v: 0, vs: 0, h: 0, x: 0, z: 0, L: m.L, B: m.B, i: ships.length, prio: 0, cap: 1e9, look: ships.length * 0.07, role: '', heel: 0, ...o };
    ships.push(sh);
    return sh;
  }
  const port = { crane: [], south: [], guard: [], pilot: null }; // guard — המשטרה והכיבוי
  // אונייה של הנמל: 0 כניסה מהמעגן, 1 ברציף, 2 יציאה, 3 בים, 4 מהים למעגן, 5 מחכה במעגן
  const IN = 0, DOCK = 1, OUT = 2, AWAY = 3, SEA = 4, WAIT = 5;
  function portShip(role, kind, name, liv) {
    const sh = mk(kind, name, [], liv, { role, prio: 9, spot: 0 });
    const spots = R.SPOTS[role];
    sh.inP = spots.map((q) => path(role === 'crane' ? R.craneIn(q) : R.southIn(q, sh.L, sh.B)));
    sh.seaP = spots.map((q) => path(R.toSpot(q, role === 'crane')));
    sh.phases = [
      { kind: 'move', path: sh.inP[0], v: IN_V, berth: 1 },
      { kind: 'dock', t: role === 'crane' ? CRANE_DWELL : 1e9, cranes: role === 'crane' ? 1 : 0 },
      { kind: 'move', path: path(role === 'crane' ? R.craneOut() : R.southOut(sh.L, sh.B)), v: IN_V, unberth: 1 },
      { kind: 'away', t: role === 'crane' ? 0 : 120 },
      { kind: 'move', path: sh.seaP[0], v: IN_V, sea: 1 },
      { kind: 'anchor', t: 1e9 },
    ];
    for (const p of [...sh.inP, sh.phases[OUT].path]) p.gateS = gateOf(p);
    port[role].push(sh);
    return sh;
  }
  // המרחק לאורך הנתיב שבו חוצים את ציר גשר המגדלים (הראשון), או ‎-1
  function gateOf(p, from = 0) { for (let s = from; s < p.L - 2; s += 2) { samplePath(p, s, _a); if (Math.abs(_a.z - TB.zc) < 14) { const x0 = _a.x; samplePath(p, s + 2, _a); if ((x0 - TB.x) * (_a.x - TB.x) <= 0) return s; } } return -1; }
  function setSpot(sh, k) { sh.spot = k; sh.phases[IN].path = sh.inP[k]; sh.phases[SEA].path = sh.seaP[k]; }

  function* build() {
    const S = (world && world.paths) || {}, get = (id) => (S.ships || []).find((p) => p.id === id);
    if (get('cargo_in') && get('cargo_out')) {
      const big = portShip('crane', 'container', 'נשר הים', 0); yield;
      const small = portShip('crane', 'feeder', 'כנף השחר', 0); yield;
      const ro = portShip('south', 'roro', 'גלי הכרמל', 0); yield;
      const tk = portShip('south', 'tanker', 'אורה', 0); yield;
      const bk = portShip('south', 'bulk', 'אסם', 0); yield;
      // בתחילת המשחק: הגדולה ברציף והעגורנים עובדים, הקטנה בדרך למעגן, ספינת הרכבים ברציף הדרומי והמכלית כבר עוגנת בחוץ
      big.ph = DOCK; big.t = 20;
      small.ph = SEA; small.s = small.phases[SEA].path.L - 640; small.v = IN_V;
      ro.ph = DOCK; ro.t = SOUTH_MIN - 150;
      setSpot(tk, 0); tk.ph = WAIT;
      setSpot(bk, 1); bk.ph = SEA; bk.s = bk.phases[SEA].path.L - 520; bk.v = IN_V;
      for (const s of [big, small, ro, tk, bk]) pose(s, s.s, s);
    }
    if (get('cruise_pass')) {
      const i = path(R.cruiseIn()), o = path(R.cruiseOut()), tr = path(R.cruiseTour());
      // הרציף שלה: city/cruisequay.js. quay — הכיוון ברציף (חרטום צפונה): מתיישרת לפניו; leave — נמשכת הצידה s0 מ', ואז מסתובבת עד end
      const c = mk('cruise', 'כוכב הים', [{ kind: 'move', path: i, v: sp.cruise, slow: 1, quay: 0, wait: i.L - 520 }, { kind: 'dock', t: CRUISE_DWELL, dwell: CRUISE_DWELL, quay: 0, hold: 260 }, { kind: 'move', path: o, v: sp.cruise, leave: { h: 0, s0: 40, end: 250 } }, { kind: 'away', t: 180, nx: 0 },
        // r7-cruise: השחקן נשאר על האונייה (sh.tour) — במקום לצאת לים: סיבוב מול העיר וחזרה לרציף. wheel — הקטע שבו ההגה בידיים שלו (מ', מ')
        { kind: 'move', path: tr, v: sp.cruise * 1.25, slow: 1, quay: 0, nx: 1, tour: 1, leave: { h: 0, s0: 40, end: 250 }, wheel: [430, tr.L - 640], wait: tr.L - 520 }], 0, { prio: 8, tour: false, off: 0, psi: 0, rud: 0 });
      c.ph = 1; c.t = 20; yield; // בתחילת המשחק היא כבר ברציף, ונוסעים עולים
    }
    if (get('fishing')) {
      [['trawl', 'שחף הים', 1, 0], ['trawl', 'הכריש', 0.95, 1], ['fish', 'שושנת הים', 1.1, 0]].forEach(([kind, name, k, liv], i) => {
        const out = path(R.fishPath(i, true)), back = path(R.fishPath(i, false)), v = sp.fishing * k;
        const s = mk(kind, name, [{ kind: 'move', path: out, v, turn: 1 }, { kind: 'away', t: 90 }, { kind: 'move', path: back, v, slow: 1 }, { kind: 'dock', t: 80 }], liv, { prio: 3 });
        if (i === 1) { s.ph = 2; s.s = back.L * 0.3; } else if (i === 2) s.s = out.L * 0.45; else { s.ph = 3; s.t = 30; }
      });
      yield;
    }
    if ((S.ferry || []).length) {
      // המעבורת לאי: מתחילה במרינה, מפליגה לאי וחוזרת לאחור באותו קו (astern) — דו-כיוונית, לא מסתובבת. מתי יוצאים — port/ferry.js
      const a = path(FERRY_PATH), b = path(FERRY_PATH.slice().reverse());
      mk('carferry', 'מעבורת האי', [{ kind: 'move', path: a, v: FERRY.v, slow: 1, soft: 1 }, { kind: 'dock', t: FERRY.dwell, ferry: 'B' }, { kind: 'move', path: b, v: FERRY.v, slow: 1, soft: 1, astern: 1 }, { kind: 'dock', t: FERRY.dwell, ferry: 'A' }], 0, { prio: 7, ph: 3, t: 5, go: null });
      yield;
    }
    // מתחת לגשר האדום (shared/palm.js → 'palm_bay'): שלושה כלי שיט נמוכים מהסיפון, הלוך אל המפרץ, עוגנים, וחוזרים. מדורגים בשליש
    // מחזור: בממוצע אחד מתחת לגשר כל ~2 דקות. כל אחד שט בימין שלו
    const bay = get('palm_bay');
    if (bay) {
      const off = (d) => shift(bay.pts, d), out = path(off(9)), back = path(off(-9).reverse()), v = 7, dock = 45, away = 20, T = out.L / v + dock + back.L / v + away;
      for (const [i, [kind, name, liv]] of [['ferry', 'אוניית המפרץ', 0], ['trawl', 'דג הזהב', 1], ['yachtL', 'הדקל', 0]].entries()) {
        const sh = mk(kind, name, [{ kind: 'move', path: out, v, slow: 1 }, { kind: 'dock', t: dock }, { kind: 'move', path: back, v, turn: 1 }, { kind: 'away', t: away }], liv, { prio: 6 });
        let tau = (230 + (i * T) / 3) % T; // הראשון כבר בדרך אל הגשר בתחילת המשחק
        while (true) { const ph = sh.phases[sh.ph], d = ph.path ? ph.path.L / ph.v : ph.t; if (tau < d) { if (ph.path) sh.s = tau * ph.v; else sh.t = tau; break; } tau -= d; sh.ph = (sh.ph + 1) % sh.phases.length; }
      }
      yield;
    }
    if (port.crane.length) {
      const fol = (kind, name, liv, home, roles, off, when) => { const sh = mk(kind, name, [{ kind: 'follow' }], liv, { home, roles, off, when, lead: null }); sh.x = home[0]; sh.z = home[1]; sh.h = home[2]; if (kind === 'pilot') port.pilot = sh; };
      const pull = (sh) => { const ph = sh.phases[sh.ph], g = ph.path ? ph.path.gateS : 0; return ph.kind === 'dock' ? sh === conv.next || (ph.cranes === 1 && sh.t > ph.t - 45) : ph.berth ? sh.s > g + sh.L / 2 + 70 : ph.unberth ? sh.s < g - sh.L / 2 - 125 : false; };
      const side = (l) => l.phases[l.ph].berth === 1; // בכניסה דוחפות מהצד של המים אל הרציף; ביציאה מושכות מהחרטום ומהירכתיים
      fol('tug', 'עוז', 0, R.HOME.tug[0], ['crane'], (l, o) => { const q = side(l); o.x = q ? -l.B / 2 - 8 : 0; o.z = q ? -l.L * 0.3 : -l.L / 2 - 26; }, pull);
      fol('tug', 'איתן', 1, R.HOME.tug[1], ['crane'], (l, o) => { const q = side(l); o.x = q ? -l.B / 2 - 8 : 0; o.z = q ? l.L * 0.3 : l.L / 2 + 22; }, pull);
      fol('tug', 'גבור', 2, R.HOME.tug[2], ['south'], (l, o) => { o.x = l.B / 2 + 10; o.z = 0; }, pull); yield;
      fol('pilot', 'נתב 1', 0, R.HOME.pilot, ['south', 'crane'], (l, o) => { o.x = l.B / 2 + 12; o.z = -10; }, (sh, me) => { const ph = sh.phases[sh.ph]; if (ph.berth) return me.lead === sh && sh.s < ph.path.gateS - sh.L / 2 - 150; return sh.ph === WAIT && (sh.role === 'crane' || !at('south', DOCK)) && (me.lead === sh || (conv.st === 'idle' && toNext() > 90 && !port.guard.some((p) => p.ph === 1))); }); yield;
      // phases: 0 — הלולאה בחוץ, 1 — הלולאה שנכנסת לאגן. inside — כמה שניות עד שיוצאים שוב מהפתח
      const patrol = (kind, name, pts, v, o) => { const a = path(pts.out, true), b = path(pts.basin, true); let g = 0; for (let s = 0; s < b.L; s += 4) { const q = gateOf(b, s); if (q < 0) break; g = q; s = q + 30; } return mk(kind, name, [{ kind: 'patrol', path: a, v }, { kind: 'patrol', path: b, v, inside: (g + 60) / v }], 0, o); };
      const pol = patrol('police', 'ניידת ים 1', R.POLICE, 8.5, { prio: 5 }); pol.ph = 1; pol.s = 330; yield;
      const fire = patrol('fire', 'להבה', R.FIRE, 5.5, { prio: 4, demoT: 0, jet: 0, demoGap: 20 });
      fire.phases[1].inside += 40;
      fire.phases.forEach((ph, i) => { const p = ph.path, [x, z] = R.FIRE_DEMO[1 - i]; let bd = 1e9; for (let s = 0; s < p.L; s += 2) { samplePath(p, s, _a); const d = Math.hypot(_a.x - x, _a.z - z); if (d < bd) { bd = d; ph.demo = s; } } });
      fire.s = fire.phases[0].demo - 260;
      yield;
      port.guard.push(pol, fire);
      // מפרשיות ויאכטות: לולאות, כל אחת במקום אחר עליהן
      const fun = [['sloop', 'רוח צפונית', 'beach', 3.4, 0, 0], ['yacht', 'פנינה', 'beach', 5.5, 0, 0.55], ['sloop', '', 'north', 3.6, 1, 0.1], ['cruiser', '', 'north', 6.5, 1, 0.6], ['sloop', '', 'bay', 3.8, 2, 0.2], ['mega', 'מלכת הים', 'bay', 5, 0, 0.7]];
      const lp = {};
      for (const [kind, name, l, v, liv, f] of fun) { const p = lp[l] || (lp[l] = path(R.LEISURE[l], true)); mk(kind, name, [{ kind: 'patrol', path: p, v }], liv, { prio: 2, s: p.L * f, heel: kind === 'sloop' ? 0.13 : 0 }); yield; }
    }
    for (const sh of ships) if (sh.phases[sh.ph].kind !== 'follow') pose(sh, sh.s, sh);
    PORT.fleet = ships;
  }
  // הזזת קו הצידה (d חיובי — ימינה)
  function shift(pts, d) { return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]; }); }

  // ---------- המקום והכיוון ----------
  const prevOf = (sh) => sh.phases[(sh.ph + sh.phases.length - 1) % sh.phases.length], nextOf = (sh) => sh.phases[(sh.ph + 1) % sh.phases.length];
  // הכיוון על הנתיב: בין המשיק לבין מה שלפנינו (האונייה פונה לפני שהיא מגיעה)
  function along(p, s, L, out) {
    samplePath(p, s, _a);
    const x = _a.x, z = _a.z, h = _a.h;
    out.h = h + wrap(samplePath(p, p.closed ? s + Math.max(6, L * 0.3) : Math.min(p.L, s + Math.max(L < 20 ? 8 : 25, L * 0.3)), _b).h - h) * 0.5;
    out.x = x; out.z = z;
    return out;
  }
  function pose(sh, s, out) {
    const ph = sh.phases[sh.ph];
    if (ph.kind === 'follow' || ph.kind === 'away') { out.x = sh.x; out.z = sh.z; out.h = sh.h; return out; }
    if (ph.path) {
      along(ph.path, ph.path.closed ? s : Math.min(ph.path.L, s), sh.L, out);
      if (ph.astern) out.h = wrap(out.h + Math.PI);
      if (ph.berth && ph.path.L - s < 74) out.h += wrap((sh.role === 'crane' ? 0 : Math.PI) - out.h) * R.berthTurn(ph.path.L - s);
      if (ph.quay != null && ph.path.L - s < 170) out.h += wrap(ph.quay - out.h) * R.berthTurn((ph.path.L - s) * 0.435); // ארוכה: מקבילה לקיר עוד לפני שהחרטום מגיע אליו
      if (ph.wheel && sh.off) { const k = smooth((s - ph.wheel[0]) / 60) * smooth((ph.wheel[1] - s) / 60); out.x += Math.cos(out.h) * sh.off * k; out.z += Math.sin(out.h) * sh.off * k; out.h += (sh.psi || 0) * k; } // השחקן אוחז בהגה (הפלגה קצרה)
      if (ph.leave && s < ph.leave.end) out.h = ph.leave.h + wrap(out.h - ph.leave.h) * R.unberthTurn(s, ph.leave.end, ph.leave.s0);
      // יציאה מהרציף: נמשכת הצידה עם הפנים לכיוון העגינה, ומסתובבת בהדרגה
      if (ph.unberth || ph.turn) {
        const end = ph.unberth ? ph.path.gateS - sh.L / 2 - 30 : sh.L * 3.4;
        if (s < end) { const pv = arrival(sh, ph); if (pv) { const h0 = ph.unberth ? (sh.role === 'crane' ? 0 : Math.PI) : along(pv, pv.L, sh.L, P0).h; out.h = h0 + wrap(out.h - h0) * R.unberthTurn(s, end, ph.unberth ? 44 : sh.L * 1.6); } }
      }
      return out;
    }
    const pv = prevOf(sh);
    along(pv.path, pv.path.L, sh.L, out);
    if (pv.astern) out.h = wrap(out.h + Math.PI);
    if (pv.berth) out.h = sh.role === 'crane' ? 0 : Math.PI;
    if (ph.quay != null) out.h = ph.quay;
    if (ph.swing) { const n = nextOf(sh).path, h1 = along(n, 0, sh.L, P0).h; out.h += wrap(h1 - out.h) * smooth((sh.t / ph.t - 0.1) / 0.85); along(pv.path, pv.path.L, sh.L, P0); out.x = P0.x; out.z = P0.z; } // מסתובבת לאט סביב העוגן
    return out;
  }
  const P0 = { x: 0, z: 0, h: 0 };
  // הנתיב שבו הגיעה לרציף שממנו היא יוצאת עכשיו
  function arrival(sh, ph) { const n = sh.phases.length, i = sh.phases.indexOf(ph); for (let k = 1; k < n; k++) { const q = sh.phases[(i - k + n) % n]; if (q.path) return q.path; if (q.kind === 'away') return null; } return null; }

  // ---------- השיירה ----------
  const conv = { st: 'idle', t: 0, list: [], next: null, n: 0 };
  const req = { name: '', dist: 0, wait: 0, out: false };
  const at = (role, k) => { const l = port[role]; for (let i = 0; i < l.length; i++) if (l[i].ph === k) return l[i]; return null; };
  const enter = (sh, k) => { sh.ph = k; sh.s = 0; sh.t = 0; };
  const cleared = (sh) => { const ph = sh.phases[sh.ph]; return ph.berth || ph.unberth ? sh.s > ph.path.gateS + sh.L / 2 + 24 : true; };
  const past = (sh, d) => { const ph = sh.phases[sh.ph]; return ph.berth || ph.unberth ? sh.s > ph.path.gateS + d : ph.kind !== 'dock' && ph.kind !== 'anchor' || conv.done.has(sh); };
  conv.done = new Set();
  function updateConvoy(dt) {
    const D = at('crane', DOCK), S = at('south', DOCK);
    conv.t += dt; conv.next = null;
    const left = D ? D.phases[DOCK].t - D.t : 1e9;
    if (conv.st === 'idle') {
      if (conv.t < 1) return;
      const W1 = at('crane', WAIT);
      const sOut = S && S.t > SOUTH_MIN ? S : null;
      if (D ? left > ASK + (sOut ? SOUTH_LEAD : 0) : !W1 || port.crane.some((s) => s.ph === IN || (s.ph === OUT && !cleared(s)))) return;
      const l = conv.list; l.length = 0; conv.done.clear();
      if (sOut && D) l.push(sOut);
      if (D) l.push(D);
      const inn = port.crane.find((s) => s !== D && (s.ph === WAIT || (s.ph === SEA && s.phases[SEA].path.L - s.s < 420)));
      if (inn) l.push(inn);
      const sIn = !S && !port.south.some((s) => s.ph === IN) ? longest('south') : null;
      if (sIn) l.push(sIn);
      conv.st = 'ask'; conv.t = 0;
    }
    const l = conv.list;
    if (conv.st === 'ask') {
      conv.next = l[0];
      req.name = l[0].name; req.dist = 300; req.wait = conv.t; req.out = l[0].ph === DOCK; HARBOR.req = req;
      if (!HARBOR.built || HARBOR.open) { conv.st = 'run'; conv.t = 0; conv.n++; } else if (conv.t > 75) {
        // הגשר לא נפתח (מרדף, משימה, או נפתח לפני רגע): נשארים ברציף עוד שני מחזורים של העגורנים ומנסים שוב
        if (D) D.phases[DOCK].t = Math.max(D.phases[DOCK].t, D.t + 96 + CRANE_IDLE);
        conv.st = 'idle'; conv.t = -20; conv.next = null; HARBOR.req = null;
        return;
      } else return;
    }
    // run: כל אחת יוצאת לדרך כשזו שלפניה כבר לא בדרכה
    let busy = false;
    for (let i = 0; i < l.length; i++) {
      const sh = l[i], pv = i ? l[i - 1] : null, ph = sh.phases[sh.ph];
      sh.prio = 20 - i;
      if (conv.done.has(sh)) { if (!cleared(sh) && (ph.berth || ph.unberth)) { busy = true; req.name = sh.name; req.dist = Math.abs(ph.path.gateS - sh.s); req.out = !!ph.unberth; HARBOR.req = req; } continue; }
      busy = true;
      let ok = false;
      if (sh.ph === DOCK) {
        conv.next = sh;
        // קודם הדרומית: כשהיא כבר לפני הפתח — הבאה עוזבת את הרציף; ורציף העגורנים לא מתרוקן לפני סוף העגינה
        ok = (!pv || past(pv, -130)) && (sh.role !== 'crane' || left <= 0);
        if (ok) { sh.outT = 0; enter(sh, OUT); sh.v = 0; }
      } else if (sh.ph === WAIT) {
        const out = pv && pv.phases[pv.ph].unberth;
        ok = !pv || (sh.role === 'crane' && out ? past(pv, IN_LEAD) : conv.done.has(pv) && (!out || past(pv, 60)));
        if (ok) enter(sh, IN);
      } else if (sh.ph === SEA) { if (pv && cleared(pv) && conv.t > 240) { l.splice(i, 1); i--; } }
      if (ok) conv.done.add(sh);
      if (!ok) {
        // הדרומית שמחכה במעגן הרחוק יוצאת לדרך מוקדם יותר, כדי להגיע לפתח מיד אחרי אוניית המכולות
        const q = l[i + 1]; if (sh.role === 'crane' && sh.ph === WAIT && pv && conv.done.has(pv) && q && q.ph === WAIT && q.spot === 1 && pv.s > 150) { enter(q, IN); conv.done.add(q); }
        break; // לפי הסדר
      }
    }
    HARBOR.passing = busy;
    if (!busy) { conv.st = 'idle'; conv.t = 0; HARBOR.req = null; for (const s of ships) if (s.role) s.prio = 9; }
  }
  // כמה שניות עד שהשיירה הבאה מבקשת לפתוח את הגשר
  function toNext() { const D = at('crane', DOCK), S = at('south', DOCK); return D ? D.phases[DOCK].t - D.t - ASK - (S ? SOUTH_LEAD : 0) : 0; }
  // זו שמחכה הכי הרבה זמן במעגן
  function longest(role) { let b = null; const l = port[role]; for (let i = 0; i < l.length; i++) if (l[i].ph === WAIT && (!b || l[i].t > b.t)) b = l[i]; return b; }

  // ---------- זהירות: מי שבעדיפות נמוכה מאט לפני שהדרכים נפגשות (רק אם המקום שבו היא עומדת בטוח) ----------
  const moving = (o) => { const k = o.phases[o.ph].kind; return k === 'move' || k === 'patrol'; };
  const ahead = (o, t, out) => { pose(o, moving(o) ? o.s + o.vs * t : o.s, out); if (o.busy) { out.x += Math.sin(o.h) * o.vs * t; out.z -= Math.cos(o.h) * o.vs * t; } return out; };
  function look(sh) {
    const ph = sh.phases[sh.ph], big = sh.L > 60, H = big ? 36 : 26, dtS = big ? 3 : 2, v = Math.max(1.5, Math.min(ph.v, sh.vs + 1.5)), m = big ? 9 : 5;
    let cap = 1e9;
    for (let i = 0; i < ships.length; i++) {
      const o = ships[i];
      if (o === sh) continue;
      const k = o.phases[o.ph].kind;
      if (k === 'away' || o.hide || o.shut || (k === 'follow' && (big || !o.busy))) continue;
      const mv = moving(o) || k === 'follow';
      if (mv && k !== 'follow' && (o.prio < sh.prio || (o.prio === sh.prio && o.i > sh.i))) continue;
      if (big && !mv) continue; // הנתיבים של הגדולות לא עוברים דרך רציפים ומעגנים (נבדק)
      if (Math.hypot(o.x - sh.x, o.z - sh.z) > (o.L + sh.L) / 2 + (v + o.vs) * H + 20) continue;
      let hit = -1;
      for (let t = 0; t <= H; t += dtS) {
        pose(sh, sh.s + v * t, P1); ahead(o, t, P2);
        if (hullGap(P1.x, P1.z, P1.h, sh.L, sh.B, P2.x, P2.z, P2.h, o.L, o.B) < m) { hit = t; break; }
      }
      if (hit <= 0) continue; // כבר קרובות — לא עוצרים באמצע
      let safe = true;
      if (mv) for (let t = 0; t <= H && safe; t += dtS) { ahead(o, t, P2); safe = hullGap(sh.x, sh.z, sh.h, sh.L, sh.B, P2.x, P2.z, P2.h, o.L, o.B) >= m; }
      if (safe) cap = Math.min(cap, Math.max(0, (v * (hit - dtS) - 4) * 0.16));
    }
    sh.cap = cap;
  }

  // ---------- צעד ----------
  let lookT = 0.4; // כל כמה זמן אונייה בודקת מי לפניה: רחוק מהשחקן — חצי מהפעמים (התחזית היא ל-26–36 שניות)
  function update(dt, coarse = false) {
    lookT = coarse ? 1.6 : 0.4;
    HARBOR.req = null; HARBOR.passing = false;
    if (port.crane.length) updateConvoy(dt);
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i], ph = sh.phases[sh.ph];
      if (ph.kind === 'follow') { follower(sh, dt); continue; }
      if (ph.kind === 'patrol') { patrolStep(sh, ph, dt); continue; }
      if (ph.kind !== 'move') {
        sh.vs = sh.v = 0; sh.t += dt;
        if (sh.role) { // הדרך מהים: רק כשיש מעגן פנוי
          if (ph.kind === 'away' && sh.t >= ph.t) { const k = freeSpot(sh); if (k >= 0) { setSpot(sh, k); enter(sh, SEA); sh.v = sh.vs = SEA_V; pose(sh, 0, sh); } }
          continue;
        }
        if (ph.swing) pose(sh, 0, sh);
        if (sh.hide || sh.shut) continue; // shut — סערה (m23): לא יוצאים
        const go = ph.ferry && sh.go !== null ? sh.go : sh.t >= ph.t && !(ph.hold && sh.t < ph.t + ph.hold && busyWater(sh, R.CRUISE_TURN, 100));
        if (go) { enter(sh, sh.tour && ph.dwell ? 4 : ph.nx ?? (sh.ph + 1) % sh.phases.length); if (ph.dwell) { ph.t = ph.dwell; ph.hold = 260; } if (ph.kind === 'away') sh.v = nextV(sh); pose(sh, 0, sh); }
        continue;
      }
      const rem = ph.path.L - sh.s, g = ph.path.gateS || 0;
      let v = ph.v;
      if (sh.role) {
        if (ph.sea) v = rem > 520 ? SEA_V : IN_V;
        else if (ph.unberth) v = sh.s < g - sh.L / 2 - 40 ? BASIN_V : sh.s < g + 220 ? IN_V : SEA_V;
        if (!ph.unberth) v = Math.min(v, 0.4 + Math.sqrt(0.38 * Math.max(0, rem)));
        if (!ph.sea) v = gate(sh, g, v);
      } else if (ph.soft) v = sh.rush ? Math.min(FERRY.rushV, 0.3 + Math.sqrt(1.6 * rem)) : Math.min(v, 0.3 + Math.sqrt(0.4 * rem)); else if (ph.slow) v = Math.min(v, 0.5 + rem * 0.05, 0.35 + Math.sqrt(0.5 * rem));
      if (ph.wait && sh.s < ph.wait && sh.s > ph.wait - 260 && busyWater(sh, R.CRUISE_LANE, 125)) v = Math.min(v, Math.max(0, (ph.wait - 8 - sh.s) * 0.05)); // מחכה בים שהסיור יעבור
      if (ph.leave) v = Math.min(v, 0.7 + sh.s * 0.03); // מדחפי הצד
      if (ph.wheel) helm(sh, ph, dt);
      if ((ph.turn || ph.soft) && sh.s < 40 && !sh.rush) v = Math.min(v, 1.2 + sh.s * 0.07);
      step(sh, v, dt, ph.unberth && sh.s < 60 ? 0.13 : sh.rush ? 1.6 : 0.3);
      if (sh.s >= ph.path.L - 0.02) { sh.s = ph.path.L; const k = ph.nx ?? (sh.ph + 1) % sh.phases.length; if (ph.tour) sh.tour = false; sh.off = sh.psi = sh.rud = 0; pose(sh, sh.s, sh); enter(sh, k); if (sh.phases[k].kind === 'dock' && sh.role === 'crane') sh.phases[DOCK].t = CRANE_DWELL; if (sh.phases[k].kind === 'dock' && E.docked) E.docked(sh); sh.v = sh.vs = 0; } else pose(sh, sh.s, sh);
    }
    portState(dt);
  }
  // אוניית הנוסעים חוצה את מסלול הסיור ליד החוף: סירה תהיה במעגל Z = [x, z, רדיוס] ב-T השניות הקרובות → מחכים לה (ברציף, או בים לפני הכניסה)
  function busyWater(sh, Z, T) {
    if (sh.busyT > E.now()) return sh.busyW;
    sh.busyT = E.now() + 0.5; sh.busyW = false;
    for (let i = 0; i < ships.length && !sh.busyW; i++) {
      const o = ships[i];
      if (o === sh || !moving(o) || (o.x - Z[0]) ** 2 + (o.z - Z[1]) ** 2 > 1500 * 1500) continue;
      const v = Math.max(o.vs, o.phases[o.ph].v * 0.8);
      for (let t = 0; t <= T; t += 5) { pose(o, o.s + v * t, P1); if ((P1.x - Z[0]) ** 2 + (P1.z - Z[1]) ** 2 < Z[2] ** 2) { sh.busyW = true; break; } }
    }
    return sh.busyW;
  }
  // ההגה בהפלגה הקצרה: rud (‎-1..1) מסובב את האונייה עד 17°, והיא סוטה מהקו עד 30 מ' לכל צד; עוזבים — חוזרת לקו לבד
  function helm(sh, ph, dt) {
    const on = sh.s > ph.wheel[0] && sh.s < ph.wheel[1], lim = 30, back = -Math.atan(sh.off / 60) * 0.45; let want = on && sh.rud ? sh.rud * 0.3 : back;
    if (Math.abs(sh.off) > lim - 8 && Math.sign(want) === Math.sign(sh.off)) want *= Math.max(0, (lim - Math.abs(sh.off)) / 8);
    sh.psi += Math.max(-0.05 * dt, Math.min(0.05 * dt, want - sh.psi)); sh.off = Math.max(-lim, Math.min(lim, sh.off + Math.sin(sh.psi) * sh.v * dt));
  }
  const nextV = (sh) => { const p = sh.phases[sh.ph]; return p.v || 0; };
  function freeSpot(sh) { const n = R.SPOTS[sh.role].length; for (let k = 0; k < n; k++) if (!port[sh.role].some((o) => o !== sh && o.spot === k && (o.ph === SEA || o.ph === WAIT || (o.ph === IN && o.s < 200)))) return k; return -1; }
  function step(sh, v, dt, acc) {
    if ((sh.look -= dt) <= 0) { sh.look = lookT; look(sh); }
    v = Math.min(v, sh.cap);
    sh.v += Math.max(-1.1 * dt, Math.min(acc * dt, v - sh.v));
    if (sh.v < 0.02) sh.v = v > 0.02 ? 0.02 : 0;
    const k = yieldK(sh, v, dt); /* לפי המהירות הרצויה ולא הנוכחית — אחרת המרחק לעצירה מתקצר ככל שמאטים, והיא זוחלת אל הסירה */ if (k < 1) sh.v = Math.min(sh.v, v * k);
    sh.vs = sh.v; sh.s += sh.v * dt;
  }
  // לפני הפתח: אם הגשר (עוד או כבר) לא פתוח — מאטים ועוצרים בקו ההמתנה
  function gate(sh, g, v) {
    if (!HARBOR.built || HARBOR.open) return v;
    const bow = g - sh.s - sh.L / 2;
    return bow > 200 || bow < GATE_HOLD - 3 ? v : Math.min(v, Math.max(0, (bow - GATE_HOLD) * 0.055));
  }
  // סיור ושיט להנאה: לולאה סגורה. בסוף כל לולאה — נכנסים לאגן רק אם יספיקו לצאת ממנו לפני השיירה הבאה
  function patrolStep(sh, ph, dt) {
    let v = ph.v;
    if (sh.jet !== undefined) {
      sh.demoGap -= dt;
      if (sh.demoT > 0) { sh.demoT -= dt; v = 0; } else if (sh.demoGap <= 0 && sh.cap > 100) { const d = ph.demo - sh.s; if (d > -3 && d < 14) { sh.demoT = 34; sh.demoGap = 100; } }
      sh.jet = Math.max(0, Math.min(1, sh.jet + (sh.demoT > 3 && sh.v < 0.4 ? 0.4 : -0.5) * dt));
    }
    step(sh, v, dt, 0.5);
    if (sh.s >= ph.path.L) { sh.s -= ph.path.L; if (sh.phases.length > 1) sh.ph = conv.st === 'idle' && toNext() > sh.phases[1].inside + 15 && !port.pilot.busy && !port.guard.some((o) => o !== sh && o.ph === 1) ? 1 : 0; }
    pose(sh, sh.s, sh);
  }

  // ---------- גוררות ונתב ----------
  const _off = { x: 0, z: 0 }, _t = { x: 0, z: 0 };
  function follower(sh, dt) {
    let l = sh.lead;
    if (!l || !sh.when(l, sh)) { l = null; for (let r = 0; r < sh.roles.length && !l; r++) { const q = port[sh.roles[r]]; for (let i = 0; i < q.length; i++) if (sh.when(q[i], sh)) { l = q[i]; break; } } sh.lead = l; }
    let th;
    if (l) {
      const fx = Math.sin(l.h), fz = -Math.cos(l.h);
      sh.off(l, _off);
      _t.x = l.x - fz * _off.x - fx * _off.z; _t.z = l.z + fx * _off.x - fz * _off.z; th = l.h; sh.busy = true;
    } else { _t.x = sh.home[0]; _t.z = sh.home[1]; th = sh.home[2]; sh.busy = false; }
    // המטרה בצד השני של גשר המגדלים — קודם דרך אמצע הפתח (לא דרך הקשתות והמגדלים); הנתב נמוך ועובר גם כשהגשר סגור
    if (HARBOR.built) {
      const sd = sh.x < TB.x ? -1 : 1;
      if ((_t.x - TB.x) * sd < 20 && Math.abs(sh.z - TB.zc) > 7 && Math.abs(sh.x - TB.x) < 400) { _t.x = TB.x + sd * 50; _t.z = TB.zc; } else if ((_t.x - TB.x) * sd < 0) { _t.x = TB.x - sd * 50; _t.z = TB.zc; } else if (Math.abs(sh.x - TB.x) < 46 && (_t.x - TB.x) * sd >= 0) { _t.x = TB.x + sd * 50; _t.z = TB.zc; }
    }
    const far = Math.hypot(_t.x - sh.x, _t.z - sh.z);
    if (!keepOff(sh)) detour(sh);
    const dx = _t.x - sh.x, dz = _t.z - sh.z, dist = Math.hypot(dx, dz);
    const v0 = Math.min(sh.kind === 'pilot' ? 11 : 9, (l && far < 40 ? l.vs : 0) + Math.max(dist, far * 0.3) * 0.6), v = v0 > 0.05 ? v0 * yieldK(sh, v0, dt) : v0;
    const want = far > 6 ? Math.atan2(dx, -dz) : th;
    { const h0 = sh.h; sh.h += Math.max(-0.5 * dt, Math.min(0.5 * dt, wrap(want - sh.h))); if (touches(sh, sh.x, sh.z, sh.h, h0, 1)) sh.h = h0; }
    const st = Math.min(dist, v * dt), ox = sh.x, oz = sh.z;
    if (dist > 0.01) { // לא עולים על היבשה ולא על אונייה אחרת: מחליקים הצידה, ואם גם זה לא — עוצרים
      const ux = (dx / dist) * st, uz = (dz / dist) * st;
      if (!free(sh, ux, uz) && !free(sh, uz, -ux) && !free(sh, -uz, ux) && !free(sh, ux, 0)) free(sh, 0, uz);
    }
    { const mx = sh.x - ox, mz = sh.z - oz, m = Math.hypot(mx, mz); sh.vs = m / Math.max(1e-4, dt); sh.dx = m ? mx / m : 0; sh.dz = m ? mz / m : 0; }
  }
  // אונייה גדולה באה לכיוון: מתרחקים ממנה הצידה (לפני הכול)
  function keepOff(sh) {
    for (let i = 0; i < ships.length; i++) {
      const b = ships[i];
      if (b.L < 60 || b.vs < 0.05 || Math.abs(b.x - sh.x) + Math.abs(b.z - sh.z) > 200) continue;
      const g = hullGap(sh.x, sh.z, sh.h, sh.L, sh.B, b.x, b.z, b.h, b.L, b.B);
      if (g > (b === sh.lead ? 1.5 : 12)) continue;
      const fx = Math.sin(b.h), fz = -Math.cos(b.h), a = (sh.x - b.x) * fx + (sh.z - b.z) * fz, r = -(sh.x - b.x) * fz + (sh.z - b.z) * fx, sd = r >= 0 ? 1 : -1;
      // מהקצה — ממשיכים מהקצה והלאה; מהצד — הצידה
      if (Math.abs(a) > b.L / 2) { const u = Math.sign(a); _t.x = sh.x + fx * u * 12 - fz * sd * 30; _t.z = sh.z + fz * u * 12 + fx * sd * 30; } else { _t.x = sh.x - fz * sd * 30; _t.z = sh.z + fx * sd * 30; }
      return true;
    }
    return false;
  }
  // המקום (או הכיוון) החדש קרוב מדי לכלי שיט אחר, ויותר מהנוכחי
  function touches(sh, x, z, h, h0, m) {
    for (let i = 0; i < ships.length; i++) {
      const o = ships[i];
      if (o === sh || o.shut || Math.abs(o.x - x) + Math.abs(o.z - z) > o.L + sh.L || o.phases[o.ph].kind === 'away') continue;
      const g = hullGap(x, z, h, sh.L, sh.B, o.x, o.z, o.h, o.L, o.B);
      if (g < m && g < hullGap(sh.x, sh.z, h0, sh.L, sh.B, o.x, o.z, o.h, o.L, o.B) - 1e-4) return true;
    }
    return false;
  }
  function free(sh, ux, uz) {
    const x = sh.x + ux, z = sh.z + uz;
    if (!isWater(x + 13, z) || !isWater(x - 13, z) || !isWater(x, z + 13) || !isWater(x, z - 13)) return false;
    if (touches(sh, x, z, sh.h, sh.h, 2.4)) return false;
    sh.x = x; sh.z = z;
    return true;
  }
  const wet = (b, fx, fz, pa, r) => isWater(b.x - fz * r + fx * pa * 0.8, b.z + fx * r + fz * pa * 0.8) && isWater(b.x - fz * r, b.z + fx * r);
  // לא דרך אונייה גדולה: אם הקו אל המטרה (‎_t) חוצה אותה — עוקפים מהצד שיש בו מים
  function detour(sh) {
    for (let i = 0; i < ships.length; i++) {
      const b = ships[i];
      if (b.L < 60 || b.phases[b.ph].kind === 'away' || Math.abs(b.x - sh.x) + Math.abs(b.z - sh.z) > 420) continue;
      const fx = Math.sin(b.h), fz = -Math.cos(b.h), hl = b.L / 2 + sh.L / 2 + 3, hw = b.B / 2 + sh.B / 2 + 2;
      const pa = (sh.x - b.x) * fx + (sh.z - b.z) * fz, pr = -(sh.x - b.x) * fz + (sh.z - b.z) * fx, ta = (_t.x - b.x) * fx + (_t.z - b.z) * fz, tr = -(_t.x - b.x) * fz + (_t.z - b.z) * fx;
      // חיתוך הקטע עם המלבן
      let t0 = 0, t1 = 1;
      for (let k = 0; k < 2; k++) { const p = k ? pr : pa, d = k ? tr - pr : ta - pa, w = k ? hw : hl; if (Math.abs(d) < 1e-6) { if (Math.abs(p) > w) t0 = 2; } else { const u = (-w - p) / d, q = (w - p) / d; t0 = Math.max(t0, Math.min(u, q)); t1 = Math.min(t1, Math.max(u, q)); } }
      if (t0 >= t1) continue;
      let sd = pr >= 0 ? 1 : -1;
      if (Math.abs(pr) < hw && !wet(b, fx, fz, pa, sd * (hw + 6))) sd = -sd;
      const r = sd * (hw + 4);
      let a;
      if (pr * sd < hw - 0.5) a = pa >= 0 ? Math.max(pa, hl + 1) : Math.min(pa, -hl - 1); // קודם הצידה, מחוץ לחרטום או לירכתיים
      else a = Math.abs(ta) > hl ? Math.sign(ta) * (hl + 3) : ta;
      _t.x = b.x - fz * r + fx * a; _t.z = b.z + fx * r + fz * a;
      return;
    }
  }

  // ---------- מה שהעגורנים והפנקס צריכים (shared/portstate.js) ----------
  const live = { sh: null, kind: '', stows: null, docked: false, dockT: 0, dwell: 0 };
  let empty = 0, emptyMax = 0, calls = 0;
  function portState(dt) {
    const D = at('crane', DOCK);
    if (D) {
      if (live.sh !== D) { live.sh = D; live.kind = D.kind; live.stows = D.obj.userData.liveSlots || null; calls++; }
      live.dockT = D.t; live.dwell = D.phases[DOCK].t; live.docked = D.t < live.dwell - CRANE_IDLE;
      emptyMax = Math.max(emptyMax, empty); empty = 0;
      PORT.ship = live; PORT.docked = live.docked; PORT.dockT = live.docked ? D.t : 0;
    } else { live.sh = null; PORT.ship = null; PORT.docked = false; PORT.dockT = 0; if (port.crane.length) empty += dt; }
  }

  // ---------- ציור ----------
  let placeN = 0;
  function place(alpha, cam) {
    const t = E.now(); placeN++;
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i], ph = sh.phases[sh.ph], o = sh.obj;
      // סירות קטנות לא מצוירות ממרחק שבו הן כמה פיקסלים
      if (ph.kind === 'away' || sh.hide || sh.shut || (cam && sh.L < 60 && Math.abs(sh.x - cam.x) + Math.abs(sh.z - cam.z) > (sh.L < 25 ? 1300 : 2200))) { o.visible = false; continue; }
      const was = o.visible; o.visible = true;
      // רחוק מהמצלמה (1.2 ק"מ): ההצבה והנדנוד פעם ב-4 פריימים
      if (was && sh.placed && cam && ((placeN + i) & 3) && Math.abs(sh.x - cam.x) + Math.abs(sh.z - cam.z) > 1700 && (sh.x - cam.x) ** 2 + (sh.z - cam.z) ** 2 > 1440000) continue;
      sh.placed = true;
      if (sh.kind === 'carferry') { // הסיפון הוא קרקע (shared/ferry.js): בלי הטיה, ובדיוק איפה שהרכבים והשחקן שעליו מצוירים — בין הצעד הקודם לנוכחי
        const q = moving(sh) ? pose(sh, Math.max(0, sh.s + sh.vs * (alpha - 1) * STEP_S), P1) : sh;
        o.position.set(q.x, sh.bobY || 0, q.z); o.rotation.set(0, -q.h, 0, 'YXZ');
        continue;
      }
      let q = sh;
      if (moving(sh)) q = pose(sh, sh.s + sh.vs * alpha * STEP_S, P1);
      else if (ph.kind === 'follow' && sh.vs > 0.05) { const go = sh.vs * alpha * STEP_S; P1.x = sh.x + sh.dx * go; P1.z = sh.z + sh.dz * go; P1.h = sh.h; q = P1; } // גוררת: ממשיכה בכיוון התנועה בין צעד לצעד
      const big = Math.min(1, 30 / Math.max(6, sh.L)); // אוניות גדולות מתנדנדות פחות
      o.position.set(q.x, Math.sin(t * 0.7 + i) * 0.25 * big + 0.05, q.z);
      o.rotation.set(Math.sin(t * 0.5 + i * 2) * 0.02 * big, -q.h, Math.sin(t * 0.6 + i) * 0.05 * big + sh.heel, 'YXZ'); if (sh.ghost) o.visible = false; // השחקן בתוכה (rooms/cruise.js): הפנים מצויר במקומה
    }
  }
  return {
    ships, build, update, place, hullGap,
    convoy: conv,
    info: () => ({ empty: Math.round(empty), emptyMax: Math.round(emptyMax), calls, convoy: conv.st, convoys: conv.n }),
    dispose() { PORT.ship = null; PORT.fleet = null; PORT.docked = false; PORT.dockT = 0; HARBOR.req = null; HARBOR.passing = false; },
  };
}
