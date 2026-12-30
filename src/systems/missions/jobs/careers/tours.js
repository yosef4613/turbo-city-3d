// סיורים ורב-תחנות (r5-careers) — מהמשחק הקודם: המקצוע 'route' (074v_econ ECON_PRO, 115 ₪ לדקה, סבבי 3–5 תחנות M-ROUTE-*).
// קבוצה של ארבעה עולה למיניוואן בטיילת. בכל תחנה עוצרים על הסימון, הקבוצה יורדת ועומדת מול האתר. שלושה מצבים:
//   sights — סיור אתרים: F ליד הקבוצה — מסבירים, המצלמה מראה את האתר, והתיירים מצלמים (הבזקים);
//   photo  — סיור צילום: מעמידים את עצמך כך שהאתר בדיוק מאחורי הקבוצה (או הרכב, בכיוון שביקשו), מחכים שכולם ינופפו, ורואים את התמונה;
//   kids   — סיור ילדים: היעד הבא הוא חידה, ובאתר שואלים על מה שרואים. תשובה נכונה — הילדים מריעים, טעות — רמז ופחות הנאה.
// מד ההנאה: נהיגה חלקה מעלה, מכות, בלימות, החלקות ומהירות מורידות — וממנו השכר (econ.json: tours, 'smooth').
import * as THREE from 'three';
import { handlerOf, jobDef, shape, board, txt, sideSpot, poiSpot, groundY, D, ahead, hd, pick, shuffle, clamp } from './run.js';
import { look as taxiLook } from '../taxi.js';
import { subjectOf, viewSpot, project, screen, hideAll } from '../photo.js';

const COL = '#2f9e8f', ROLE = 'tour_van';
const SEATS = ['front', 'rearR', 'rearL', 'rearM'];
const ID = ['tour-0', 'tour-1', 'tour-2', 'tour-3'];
let DATA = null;

const camera = () => shape('tour-camera', (g) => { g.box(0, -0.05, 0, 0.13, 0.085, 0.06, { col: '#23262b', skip: '' }); g.cyl(0, 0, 0, 0.001, 0.001, 0.001, 3, {}); g.box(0, -0.035, -0.05, 0.055, 0.055, 0.05, { col: '#4a4f57', skip: '' }); g.box(0.04, 0.036, 0, 0.03, 0.015, 0.03, { col: '#d8dde2', skip: '' }); });
const flashMesh = () => shape('tour-flash', (g) => { g.ball(0, 0, 0, 0.16, 0.16, 0.16, { col: '#ffffff', n: 6, m: 4 }); g.strut([-0.5, 0, 0], [0.5, 0, 0], 0.012, { col: '#ffffff' }); g.strut([0, -0.4, 0], [0, 0.4, 0], 0.012, { col: '#ffffff' }); }, true);
const flag = () => shape('tour-flag', (g) => { g.strut([0, 0, 0], [0, 2.3, 0], 0.022, { col: '#d9dde0' }); g.box(0.36, 1.75, 0, 0.7, 0.45, 0.02, { col: COL, skip: '' }); g.box(0.36, 1.92, 0, 0.7, 0.1, 0.026, { col: '#ffd23f', skip: '' }); g.cyl(0, 0, 0, 0.2, 0.16, 0.08, 10, { col: '#3a3f45' }); });

function vanDress(R, vid) { // שלט על הגג ופס בצד
  const o = R.V.object3d(vid), v = R.V.get(vid), sp = v && R.V.spec(v.type);
  if (!o || !sp || R.dressed === vid) return;
  if (R.sign) { R.sign.removeFromParent(); }
  R.dressed = vid;
  const g = R.sign || (R.sign = new THREE.Group());
  if (!g.children.length) {
    const b = shape('tour-roof', (q) => { q.box(0, 0, 0, 1.3, 0.3, 0.16, { col: '#ffffff', skip: '', ao: 0.2 }); for (const s of [-1, 1]) q.box(s * 0.5, -0.08, 0, 0.06, 0.1, 0.3, { col: '#2b2f34', skip: '' }); });
    g.add(b);
    for (const s of [0, 1]) { const p = board(1.26, 0.27, 512, (c, w, h) => { c.fillStyle = COL; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.fillRect(0, h - 14, w, 14); txt(c, 'סיורי טורבו', w / 2, h * 0.46, 66, '#fff', 800); }, { glow: 0.3 }); p.position.set(0, 0.15, s ? 0.082 : -0.082); if (!s) p.rotation.y = Math.PI; g.add(p); }
    R.keep(() => { g.removeFromParent(); R.drop(g); });
  }
  g.position.set(0, (sp.h || 1.8) + 0.09, 0.1);
  o.add(g);
}

// ---------- ההנאה ----------
function funWatch(R) {
  const B = [], cool = {};
  let calm = 0, over = 0;
  R.fun = 74; R.hits = 0;
  R.addFun = (k) => { R.fun = clamp(R.fun + k, 0, 100); R.dmg = clamp((92 - R.fun) * 0.8, 0, 100); };
  R.addFun(0);
  const bad = (kind, k, sec = 3) => {
    if (cool[kind] > R.M.t) return;
    cool[kind] = R.M.t + sec; calm = 0; R.addFun(-k);
    for (const id of R.group) R.gesture(id, 'brace', 1.3);
    if (R.M.t - (R.gripe || -99) > 12) { R.gripe = R.M.t; R.say(pick(R.r, R.group), pick(R.r, DATA.bumps)); }
  };
  R.onEvent = (type, e) => { if (type === 'vehicle:collision' && R.aboard && e && e.vid === R.vid(ROLE)) { const k = Number(e.impulse) || 4; if (k > 3 && !(e.other === 'terrain' && k < 6)) { R.hits++; bad('hit', clamp(8 + (k - 3) * 1.4, 8, 22), 1.2); } } };
  return (dt) => {
    if (!R.aboard) { B.length = 0; return; }
    const vid = R.vid(ROLE), p = R.E.pos(), tel = p.vid === vid ? R.V.telemetry(vid) : null;
    if (!tel) return;
    const kmh = Math.abs(tel.kmh || 0);
    B.push(kmh); if (B.length > 60) B.shift();
    if (B.length > 20 && B[0] > 55 && B[0] - kmh > 34) { B.length = 0; bad('brake', 6); }
    if (kmh > 20 && ((tel.slip || 0) > 0.8 || Math.abs(tel.drift || 0) > 22)) bad('skid', 6);
    if (kmh > 82) { over += dt; if (over > 1.5) { over = 0; bad('speed', 5, 6); } } else over = 0;
    if (kmh > 18) { calm += dt; if (calm > 7) { calm = 0; R.addFun(2.5); if (R.r() < 0.25 && !R.E.busy(R.M)) R.say(pick(R.r, R.group), pick(R.r, DATA.happy)); } }
  };
}

function treesNear(E, p, r) { try { return ((E.api('world').data().props || {}).trees || []).filter((t) => Math.abs(t[0] - p.x) < r && Math.abs(t[1] - p.z) < r); } catch { return []; } }
// ---------- אתר: מאיפה רואים אותו, איפה הקבוצה עומדת ואיפה חונים ----------
function siteOf(R, s) {
  const E = R.E, sb = subjectOf(E, { subject: s.poi, at: s.at, h: s.h, r: s.r || 12, dist: s.d, tall: s.tall });
  if (!sb) return null;
  sb.d = s.d;
  let v = null;
  try { v = viewSpot(E, sb); } catch { v = null; }
  const near = v || E.place(s.poi, 'road');
  if (!near) return null;
  // המדרכה בצד של האתר — מי שמצלם עומד בצד הכביש; בלי מקום שם, הצד השני
  const f = hd(near, sb), side = Math.cos(near.heading || 0) * Math.sin(f) - Math.sin(near.heading || 0) * Math.cos(f) >= 0 ? 1 : -1;
  // מבין כמה מקומות לאורך הכביש — זה שאין בו עץ בין המצלמה, הקבוצה והאתר
  const trees = treesNear(E, near, 60);
  let g = null, gs = 1e9;
  for (const k of [0, 6, -6, 12, -12, 18, -18, 25, -25, 33, -33]) for (const sd of [side, -side]) {
    const q = ahead(near, near.heading || 0, k), c = sideSpot(E, q.x, q.z, { side: sd, extra: 1.7, end: 5, maxDist: 25 });
    if (!c) continue;
    const a = hd(c, sb); let bad = 0;
    for (const t of trees) { const dx = t[0] - c.x, dz = t[1] - c.z, along = dx * Math.sin(a) - dz * Math.cos(a), lat = Math.abs(dx * Math.cos(a) + dz * Math.sin(a)); if (along > -9 && along < 34 && lat < (along < 8 ? 2.3 : 1.6 + along * 0.05)) bad++; }
    const sc = bad * 40 + Math.abs(k) + (sd === side ? 0 : 6);
    if (sc < gs) { gs = sc; g = c; }
  }
  for (const k of [0, 8, -8, 16, -16, 24, -24]) for (const sd of [side, -side]) { if (g) break; const q = ahead(near, near.heading || 0, k); g = sideSpot(E, q.x, q.z, { side: sd, extra: 1.7, end: 5, maxDist: 25 }); }
  const spot = g || { x: near.x, z: near.z, h: 0, road: { ...near, cls: near.cls || 'street' }, side: 1 };
  const rd = spot.road, sh = E.shoulder({ ...rd }, -0.2) || rd;
  // חונים בצד של הקבוצה, כמה מטרים לפניה
  const s2 = spot.side >= 0 ? sh : { x: 2 * rd.x - sh.x, z: 2 * rd.z - sh.z };
  const pad = { ...ahead(s2, rd.heading, 0), h: spot.side >= 0 ? rd.heading : rd.heading + Math.PI };
  return { ...s, sb, spot, pad, face: hd(spot, sb), park: pad };
}
// ארבעה בשורה, פנים אל האתר (away — הגב אל האתר: פנים אל המצלם)
const row = (st, i, away) => { const h = away ? st.face + Math.PI : st.face, q = ahead(st.spot, st.face, 0, (i - 1.5) * 0.78); return { x: q.x, z: q.z, h }; };

const seated = (R) => !R.N || R.group.every((id) => { const r = R.N.riding(id); return !R.N.get(id) || (r && r.phase === 'in'); });
function boardTask(R, label = 'הקבוצה') {
  const at0 = () => { const v = R.E.vehicle(R.vid(ROLE)); return v && ahead(v, v.heading, 0, 1.6); };
  return {
    id: 'board', req: null, at: at0, r: 60, label, go: 'הקבוצה עולה לרכב…',
    enter(t) {
      const vid = R.vid(ROLE); vanDress(R, vid); t.k = 0;
      if (R.N) R.group.forEach((id, i) => { R.N.follow(id, null); R.N.lookAt(id, null); R.N.board(id, { vid, seat: [SEATS[i], ...SEATS], kid: !!(R.kids && i < 3) }); });
    },
    tick(dt) {
      const t = R.cur, v = R.E.vehicle(R.vid(ROLE)); t.k += dt;
      if (seated(R) || t.k > 14) { if (!seated(R) && R.N && v) R.group.forEach((id, i) => { const r = R.N.riding(id); if (R.N.get(id) && !(r && r.phase === 'in')) R.N.board(id, { vid: v.id, seat: [SEATS[i], ...SEATS], instant: true }); }); return true; }
      return false;
    },
    done() { R.aboard = true; },
  };
}
const drive = (R, st, i, n, txt0) => ({
  id: 'drive', req: { role: ROLE }, at: () => st.pad, label: st.hide ? 'התחנה הבאה' : st.name, park: { r: 4.5, kmh: 4, h: () => st.pad.h, both: !st.dir, tol: 0.45 },
  go: txt0 || `סע ל${st.name.replace(/^ה/, '')} — תחנה ${i + 1} מתוך ${n} · נהיגה חלקה`,
  enter() { R.pad(st.pad); try { R.E.api('city').parkedClear([st.pad, st.spot], 6); } catch { /* */ } R.E.api('traffic').clearArea(st.pad.x, st.pad.z, 14); },
  tick: null, done() { R.pad(null); },
});
function alightTask(R, st, away) {
  return {
    id: 'alight', req: null, at: () => ({ ...st.spot }), r: 60, label: 'הקבוצה', go: 'הקבוצה יורדת…',
    enter(t) { t.k = 0; R.aboard = false; if (R.N) R.group.forEach((id, i) => { const q = row(st, i, away); if (R.N.get(id)) R.N.alight(id, { stay: true, out: q, leaveH: q.h }); }); },
    tick(dt) {
      const t = R.cur; t.k += dt;
      const ok = !R.N || R.group.every((id) => { const r = R.N.riding(id); return !r || r.phase === 'stood'; });
      return ok || t.k > 16;
    },
    done() { if (R.N) R.group.forEach((id, i) => { const q = row(st, i, away); if (!R.N.get(id)) return; if (R.N.riding(id)) R.N.unride(id); R.move(id, q); if (!away) R.N.lookAt(id, st.sb.x, st.sb.y0 + Math.min(st.sb.h * 0.6, 40), st.sb.z); if (!R.kids || i === 3) { const c = R.cams[i]; if (c) R.N.hold(id, c); } }); },
  };
}
// הבזק של מצלמה ליד תייר
function snap(R, id) {
  const g = R.N && R.N.get(id); if (!g) return;
  const f = flashMesh(), q = ahead(g, g.heading, 0.42, 0.05);
  f.position.set(q.x, (g.y || 0) + 1.5, q.z); R.root.add(f);
  let t = 0; const fr = (dt) => { t += dt; f.scale.setScalar(1 + t * 6); f.rotation.z += dt * 9; if (t > 0.16) { f.removeFromParent(); R.frames.delete(fr); } }; R.frames.add(fr);
}
const showSite = (R, st, sec) => { // מאחורי הקבוצה ומעליה, אל האתר
  const E = R.E, back = ahead(st.spot, st.face, -5.2, 1.6), y = groundY(E, st.spot.x, st.spot.z), hgt = Math.min(st.sb.h * 0.5, 60);
  R.cam({ x: back.x, y: Math.max(y, groundY(E, back.x, back.z)) + 2.7, z: back.z }, { x: st.sb.x, y: st.sb.y0 + hgt, z: st.sb.z }, { sec, fov: 58, blend: 0.8 });
};

function common(R, sites, kids) {
  const { E, r } = R;
  R.run = false; R.kids = kids;
  const base = poiSpot(E, 'promenade');
  const kinds = kids ? ['kid', 'kid', 'kid', 'avrech'] : ['tourist', 'suit', 'elder', 'father'];
  R.group = ID.slice(); R.cams = [];
  const shirts = [['#f5b700', '#2f9e8f'], ['#3a7bd5', '#e6402e'], ['#e07a5f', '#3d5a80'], ['#81b29a', '#f2cc8f']];
  kinds.forEach((k, i) => {
    const lk = taxiLook(k, r);
    if (!kids && i < 2) { const t = taxiLook('tourist', r); Object.assign(lk, { ...t, age: 40 + i * 12, height: 1.74 + i * 0.06, outfit: { ...t.outfit, shirt: shirts[i][0], main: shirts[i][1] }, hair: i ? lk.hair : t.hair, beard: i ? lk.beard : t.beard, accessories: ['kippah', 'watch'] }); }
    if (kids && i < 3) lk.outfit = { ...lk.outfit, shirt: ['#cfe0f5', '#f6e3b4', '#cdebd3'][i], main: ['#cfe0f5', '#f6e3b4', '#cdebd3'][i] };
    const q = ahead(base, base.h, 0.2, (i - 1.5) * 0.85);
    R.man(ID[i], { x: q.x, z: q.z, h: base.h }, lk);
    if (!kids) { const c = camera(); R.cams[i] = c; }
  });
  R.keep(() => { if (R.N) for (const id of ID) { try { if (R.N.get(id)) R.N.hold(id, null); } catch { /* */ } } });
  { const f = flag(), q = ahead(base, base.h, 0.3, 2.3); R.put(f, q.x, q.z, base.h); }
  const watch = funWatch(R);
  R.every = (dt) => {
    watch(dt);
    if (!R.aboard && R.cur && R.cur.id === 'meet' && R.N && (R.wv = (R.wv || 0) - dt) <= 0) { R.wv = 4; const n = D(E.pos(), base) < 70; R.N.wave(ID[0], n); if (kids) R.N.wave(ID[1], n); }
    return null;
  };
  R.stops = sites.map((s) => siteOf(R, s)).filter(Boolean);
  R.idx = 0;
  R.hud(() => ({
    title: kids ? 'סיור חידות' : R.s.mode === 'photo' ? 'סיור צילום' : 'סיור אתרים', left: R.run ? undefined : null,
    rows: [{ name: 'הנאה', text: R.fun > 85 ? 'מאושרים!' : R.fun > 60 ? 'נהנים' : R.fun > 35 ? 'ככה־ככה' : 'לא מרוצים', k: R.fun / 100 },
      ...R.stops.map((q, i) => ({ name: `${i + 1}. ${kids && i >= (R.known || 0) ? '???' : q.name}`, text: i < R.idx ? '✓' : '', ok: i < R.idx, on: i === R.idx && R.run }))],
    note: R.note || '',
  }));
  R.car(ROLE, { ...ahead(base.road, base.road.heading, 3), heading: base.road.heading, cls: base.road.cls });
  R.add({
    id: 'meet', at: () => ahead(base, base.h, 1.3), label: 'הקבוצה בטיילת', r: 2.6, req: { foot: true }, go: 'פגוש את הקבוצה ליד הדגל בטיילת', f: kids ? 'אסוף את הילדים לסיור' : 'צא לסיור',
    act() { R.run = true; if (R.N) { R.N.wave(ID[0], false); R.N.wave(ID[1], false); } R.say(ID[3], kids ? 'שלושה ילדים סקרנים ומורה אחד. הם רוצים חידות!' : 'שלום! ארבעתנו מוכנים. מה רואים היום?'); },
  }, boardTask(R));
  return base;
}
const last = (R) => ({
  id: 'bye', req: null, at: () => R.stops[R.stops.length - 1].spot, r: 60, label: 'הקבוצה', go: 'הקבוצה נפרדת לשלום',
  enter(t) { t.k = 0; R.tEnd = R.M.t; if (R.N) R.group.forEach((id, i) => { const g = R.N.get(id), p = R.E.pos(); if (g) R.move(id, { x: g.x, z: g.z, h: hd(g, p) }); R.gesture(id, i % 2 ? 'thanks' : 'nod', 2); }); if (R.N) R.N.wave(ID[1], true); R.say(ID[0], R.fun > 55 ? DATA.thanks : DATA.meh); },
  tick(dt) { R.cur.k += dt; return R.cur.k > 3; },
});
const recall = (R) => ({ id: 'recall', at: () => { const v = R.E.vehicle(R.vid(ROLE)); return v && ahead(v, v.heading, 0, 1.5); }, r: 3, label: 'הרכב', req: { foot: true }, go: 'חזור לרכב', f: 'קרא לקבוצה לעלות', act() { R.P.gesture && R.P.gesture('beckon', 1.4); if (R.N) for (const id of R.group) if (R.N.get(id)) R.N.hold(id, null); } });

// ---------- מצב 1: סיור אתרים ----------
function sights(R, list) {
  common(R, list, false);
  const n = R.stops.length;
  R.stops.forEach((st, i) => {
    R.add(drive(R, st, i, n), alightTask(R, st), {
      id: 'talk', now: `מסביר על ${st.name}…`, at: () => ahead(st.spot, st.face, 0.6, 2.6), r: 3, label: st.name, req: { foot: true }, go: 'צא וגש לקבוצה', f: `הסבר על ${st.name}`, wait: true,
      enter(t) { t.k = -1; t.line = 0; },
      act() { const t = R.cur; if (t.k >= 0) return false; t.k = 0; R.lock(true); showSite(R, st, 11); return true; },
      tick(dt) {
        const t = R.cur; if (t.k < 0) return false;
        t.k += dt; R.E.lockMark(true);
        if (t.line === 0 && t.k > 0.5) { t.line = 1; t.next = t.k + R.say(null, st.facts[0], 'yosef') + 0.9; R.P.gesture && R.P.gesture('open', 2.5); }
        if (t.line === 1 && t.k > t.next) { t.line = 2; t.next = t.k + R.say(null, st.facts[1], 'yosef') + 0.7; }
        if ((t.sn = (t.sn || 1.2) - dt) <= 0) { t.sn = 0.5 + R.r() * 0.9; const id = pick(R.r, R.group); R.gesture(id, 'hold', 0.8); snap(R, id); }
        return t.line === 2 && t.k > t.next;
      },
      done() { R.lock(false); R.P.cameraCut(null); R.idx = i + 1; R.addFun(7); R.E.notify(`${st.name} — ${R.fun > 60 ? 'הקבוצה מתלהבת' : 'הקבוצה הקשיבה'}`, { kind: 'ok' }); },
    });
    if (i < n - 1) R.add(recall(R), boardTask(R));
  });
  R.add(last(R));
}

// ---------- מצב 2: סיור צילום ----------
const _b = {};
function photo(R, list) {
  common(R, list, false);
  const n = R.stops.length, U0 = screen();
  hideAll(); // המסך נוצר עם כרטיס גלוי — מוצג רק אחרי צילום
  R.keep(() => hideAll());
  R.stops.forEach((st, i) => {
    const van = i === 1;
    if (van) st.dir = true, st.pad.h += R.r() < 0.5 ? Math.PI : 0;
    const G = () => (van ? R.E.vehicle(R.vid(ROLE)) || st.pad : st.spot); // מי שבחזית התמונה
    const stand = () => { const g = G(); return ahead(g, hd(st.sb, g), van ? 8 : 5); };
    const state = (t) => {
      const p = R.E.pos(), g = G(), q = project(R.E, st.sb), d = D(p, g);
      _b.x = g.x; _b.z = g.z; _b.y0 = (g.y != null ? g.y : groundY(R.E, g.x, g.z)); _b.h = 1.8;
      const k = project(R.E, _b);
      t.q = q; t.g = k;
      if (d < (van ? 5 : 2.6)) return 'close';
      if (d > (van ? 17 : 11)) return 'far';
      const off = Math.atan2(Math.sin(hd(p, g) - hd(p, st.sb)), Math.cos(hd(p, g) - hd(p, st.sb)));
      t.off = off;
      if (Math.abs(off) > 0.2) return off > 0 ? 'right' : 'left';
      if (!q || !q.front || Math.abs(q.x) > 0.45) return 'turn';
      return 'ok';
    };
    const TX = { close: 'קרוב מדי — צעד אחורה', far: 'גש קרוב יותר', right: `זוז ימינה, עד ש${st.name} מאחוריהם`, left: `זוז שמאלה, עד ש${st.name} מאחוריהם`, turn: `סובב את המבט אל ${st.name}` };
    R.add(drive(R, st, i, n, van ? `סע ל${st.name.replace(/^ה/, '')} — הפעם רוצים את הרכב בתמונה: חנה בכיוון החץ` : null), alightTask(R, st, true), {
      id: 'shoot', now: 'מצלמים!', at: () => stand(), r: 14, label: 'מכאן מצלמים', req: { foot: true }, go: 'לך אל הסימון, מול הקבוצה', wait: true,
      f: () => (R.waving ? 'צלם עכשיו!' : 'צלם (או חכה שינופפו — תמונה טובה יותר)'), can: () => (R.cur.s === 'ok' ? true : TX[R.cur.s] || 'רגע…'),
      enter(t) { t.k = -1; t.w = 0; t.s = ''; if (van && R.N) R.group.forEach((id, j) => { const v = G(), q = ahead(v, hd(st.sb, v), 1.9, (j - 1.5) * 0.95); if (R.N.get(id)) R.move(id, { x: q.x, z: q.z, h: hd(st.sb, v) }); }); R.note = van ? 'ביקשו: הרכב, הקבוצה והאתר בתמונה אחת' : `ביקשו: ${st.name} בדיוק מאחוריהם`; },
      act() {
        const t = R.cur; if (t.k >= 0) return false;
        const a = Math.abs(t.off || 0);
        t.stars = (a < 0.09 ? 2 : 1) + (R.waving ? 1 : 0); t.k = 0; t.shot = false;
        R.lock(true);
        const p = R.E.pos(), g = G(), L = Math.hypot(st.sb.x - p.x, st.sb.z - p.z) || 1, y = (p.y || 0) + 1.62, top = Math.min(st.sb.y0 + st.sb.h, y + L * 0.95);
        const m = { x: p.x + (st.sb.x - p.x) * (D(p, g) / L), z: p.z + (st.sb.z - p.z) * (D(p, g) / L) }, el = Math.atan2((y + (top - y) * 0.42) - y, L);
        const f = 0.55 / L;
        R.cam({ x: p.x + (st.sb.x - p.x) * f, y, z: p.z + (st.sb.z - p.z) * f }, { x: m.x, y: y + Math.tan(Math.min(el, 0.3)) * D(p, m) - 0.1, z: m.z }, { sec: 4.6, fov: van ? 58 : 60, blend: 0.6 });
        return true;
      },
      tick(dt) {
        const t = R.cur;
        t.w += dt;
        const on = t.w % 4.6 > 2.3;
        if (on !== R.waving) { R.waving = on; if (R.N) for (const id of R.group) if (R.N.get(id)) R.N.wave(id, on); R.E.stepChanged(R.M); }
        if (t.k < 0) { if ((t.c = (t.c || 0) - dt) <= 0) { t.c = 0.15; const s = state(t); if (s !== t.s) { t.s = s; R.E.stepChanged(R.M); } } return false; }
        t.k += dt; R.E.lockMark(true);
        return t.k > 4.6;
      },
      done() { const t = this; hideAll(); R.lock(false); R.P.cameraCut(null); if (R.N) for (const id of R.group) if (R.N.get(id)) R.N.wave(id, false); R.waving = false; R.idx = i + 1; R.note = ''; R.addFun(3 + t.stars * 3); R.say(pick(R.r, R.group), t.stars >= 3 ? 'וואו! התמונה הזאת עולה על הקיר בסלון.' : t.stars === 2 ? 'תמונה יפה מאוד!' : 'טוב… רואים אותנו, זה העיקר.'); },
    });
    if (i < n - 1) R.add(recall(R), boardTask(R));
  });
  // המסגרת על האתר, ההבזק והתמונה (הכרטיס של photo.js)
  R.frames.add(() => {
    const t = R.cur, U = U0;
    if (!U) return;
    if (!t || t.id !== 'shoot' || (t.k < 0 && !R.near)) { if (R.shown) { R.shown = false; hideAll(); } return; }
    R.shown = true;
    U.root.style.display = '';
    const st = R.stops[R.idx];
    if (t.k < 0) {
      U.card.style.display = 'none'; U.white.style.opacity = 0;
      const q = t.q; U.box.style.display = q ? '' : 'none';
      const w = q && project(R.E, st.sb);
      if (w) { const x = w.front ? clamp(w.x, -0.9, 0.9) : w.x > 0 ? -0.9 : 0.9, y = w.front ? clamp(w.y, -0.6, 0.6) : 0; U.box.style.transform = `translate(${((x + 1) * 50).toFixed(2)}vw,${((1 - y) * 50).toFixed(2)}vh)`; U.box.className = 'tc-ph-b' + (t.s === 'ok' ? ' ok' : ''); if (U.lab.textContent !== st.name) U.lab.textContent = st.name; }
      return;
    }
    U.box.style.display = 'none';
    U.white.style.opacity = String(t.k < 1.15 ? 0 : clamp(1 - (t.k - 1.15) / 0.45, 0, 1));
    if (!t.shot && t.k > 1.1) {
      t.shot = true; R.E.play('click');
      const cv = R.E.api('render').canvas();
      Promise.resolve().then(() => { try { const g = U.cv.getContext('2d'), W = cv.width, H = cv.height, w = Math.min(W, H * 16 / 9), h = w * 9 / 16; g.drawImage(cv, (W - w) / 2, (H - h) / 2, w, h, 0, 0, U.cv.width, U.cv.height); } catch { /* */ } });
      U.title.textContent = st.name; U.stars.textContent = '★'.repeat(t.stars) + '☆'.repeat(3 - t.stars);
    }
    U.card.style.display = t.shot && t.k > 1.4 ? '' : 'none';
  });
  R.add(last(R));
}

// ---------- מצב 3: סיור ילדים עם חידות ----------
function kidsTour(R, list) {
  common(R, list, true);
  const n = R.stops.length; R.known = 0;
  for (const s of R.stops) s.hide = true;
  // שאלה עם שלוש תשובות: טעות — רמז, ההנאה יורדת, ושואלים שוב בלי התשובה הזו
  const quiz = (id, title, q, ok, wrongs, good, hint, st) => ({
    id, req: null, at: () => (st ? ahead(st.spot, st.face, 0.6, 2.4) : null), r: st ? 3.2 : 99, label: 'הילדים', go: 'גש לילדים — יש להם שאלה', f: st ? 'שאל את הילדים' : 'הילדים מחכים לחידה', wait: true,
    can: () => (!st || R.E.pos().mode === 'foot' ? true : 'צא מהרכב (E)'),
    enter(t) { t.ok = false; t.left = wrongs.slice(); t.first = true; if (!st) t.auto = 0.6; },
    act() {
      const t = R.cur; if (t.ok) return false;
      const o = shuffle(R.r, [ok, ...t.left]);
      if (st) showSite(R, st, 40);
      R.ask(`${title}: ${q}`, o, (k) => {
        if (o[k] === ok) {
          t.ok = true; if (st) R.P.cameraCut(null);
          R.addFun(t.first ? 9 : 4); E0(R, good); for (const j of [0, 1, 2]) { if (R.N) R.N.wave(ID[j], true); } R.after(2.2, () => { if (R.N) for (const j of [0, 1, 2]) if (R.N.get(ID[j])) R.N.wave(ID[j], false); });
          R.say(ID[Math.floor(R.r() * 3)], pick(R.r, DATA.kidsHappy)); R.E.notify('נכון! ' + ok, { kind: 'ok' });
        } else {
          t.first = false; t.left = t.left.filter((x) => x !== o[k]); R.addFun(-7);
          for (const j of [0, 1, 2]) R.gesture(ID[j], 'shake', 1.4);
          R.say(ID[3], hint); R.E.notify('לא בדיוק — נסו שוב', { kind: 'warn' });
          R.after(1.4, () => { if (R.cur === t && !t.ok) t.act(); });
        }
      });
      return true;
    },
    tick(dt) { const t = R.cur; if (t.auto > 0 && !R.E.busy(R.M) && (t.auto -= dt) <= 0) t.act(); return t.ok; },
  });
  const names = DATA.sites.map((s) => s.name);
  R.stops.forEach((st, i) => {
    const o = shuffle(R.r, names.filter((x) => x !== st.name)).slice(0, 2);
    R.add({ ...quiz('riddle', 'חידה', st.riddle, st.name, o, () => { R.known = i + 1; st.hide = false; }, 'רמז: זה ' + (st.h > 60 ? 'משהו גבוה מאוד, רואים אותו מרחוק.' : 'מקום שעברתם לידו לא פעם. תחשבו…')), label: 'חידה' },
      drive(R, st, i, n), alightTask(R, st), { ...quiz('look', 'שאלה', st.q, st.o[0], st.o.slice(1), () => { R.idx = i + 1; }, 'תסתכלו טוב־טוב, התשובה ממש לפניכם.', st) });
    if (i < n - 1) R.add(recall(R), boardTask(R));
  });
  R.add(last(R));
}
const E0 = (R, f) => { if (f) f(R); };

const MODES = { sights, photo, kids: kidsTour };
const H = handlerOf((R) => {
  const list = (R.s.sites || []).map((id) => DATA.sites.find((q) => q.id === id)).filter(Boolean);
  (MODES[R.s.mode] || sights)(R, list);
  if (!R.stops.length) R.tasks.length = 0;
}, COL);

export default {
  id: 'tours', name: 'סיורים', after: 'm05', lic: null, color: COL, icon: 'camera', data: 'jobs/tours.json', giver: 'rivi',
  desc: 'קבוצה, מיניוואן ושלושה אתרים: הסברים, תמונות וחידות לילדים',
  depot: (ctx) => { const p = ctx.api('world').poi('promenade'); return { x: p.x, z: p.z, r: 26, name: 'סיורי טורבו — הטיילת', sub: 'להוציא סיור לדרך' }; },
  quote: [{ distance: 1800, timeLimit: 400 }, { distance: 4200, timeLimit: 620 }],
  roles: { [ROLE]: { types: ['grandmpv', 'minivan'], name: 'רכב הסיורים', color: 0xf4f6f5 } },
  variants: [{ id: 'sights', name: 'סיור אתרים' }, { id: 'photo', name: 'סיור צילום' }, { id: 'kids', name: 'סיור חידות לילדים' }],
  makeJob(J) {
    DATA = J.data || DATA;
    if (!DATA) return null;
    const rnd = () => J.E.rng().next(), W = J.E.api('world');
    // שלושה אתרים: הראשון לא רחוק מהטיילת, וכל אחד עד 1.5 ק"מ מהקודם
    let at = W.poi('promenade'), left = DATA.sites.filter((s) => W.poi(s.poi) && (J.v.id !== 'photo' || s.photo)), dist = 0;
    const sites = [];
    for (let i = 0; i < 3 && left.length; i++) {
      const c = left.map((s) => ({ s, d: D(W.poi(s.poi), at) })).sort((a, b) => a.d - b.d), ok = c.filter((q) => q.d < 1500);
      const q = pick(rnd, (ok.length ? ok : c.slice(0, 1)).slice(0, 5));
      sites.push(q.s.id); dist += q.d * 1.35; at = W.poi(q.s.poi); left = left.filter((s) => s !== q.s);
    }
    const T = { sights: { t: 150, i: 'קבוצת תיירים מחכה בטיילת. שלושה אתרים, הסבר קצר בכל אחד — ונהיגה נעימה, הם אוהבים להסתכל מהחלון.', d: 'התיירים שלחו לי תמונות מכל אתר. הם מאושרים!', s: 'שלושה אתרים: נוסעים בעדינות, הקבוצה יורדת, ומסבירים על המקום.' }, photo: { t: 175, i: 'קבוצה של חובבי צילום. הם יודעים בדיוק מה הם רוצים בתמונה, אז שים לב לזווית.', d: 'ראיתי את התמונות. הזווית — מושלמת!', s: 'שלוש תמונות: האתר בדיוק מאחורי הקבוצה, ופעם אחת גם הרכב בתמונה.' }, kids: { t: 165, i: 'שלושה ילדים ומורה, ורק תנאי אחד: כל תחנה היא חידה. אתה יודע את התשובות, נכון?', d: 'המורה אמר שזה היה הטיול הכי טוב השנה!', s: 'כל יעד הוא חידה, ובכל אתר שאלה על מה שרואים.' } }[J.v.id] || {};
    return jobDef(J, 'tour_run', {
      time: (T.t || 150) + dist * 0.115, distance: dist, objective: 'סיור בעיר עם קבוצה', summary: T.s,
      intro: [{ id: `tour.i.${J.v.id}`, char: 'rivi', text: 'יוסף, ' + T.i }], done: [{ id: `tour.d.${J.v.id}`, char: 'rivi', text: T.d }], fail: [{ id: 'tour.f', char: 'rivi', text: 'הסיור נעצר באמצע. נזמין את הקבוצה שוב ביום אחר.' }], step: { sites, padW: 2.8, padL: 6 },
    });
  },
  handlers: { tour_run: H },
};
