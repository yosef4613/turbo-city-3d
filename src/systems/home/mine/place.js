// להעמיד ולהזיז רהיטים (r9-myhome): רואים את החדר מלמעלה, כמו בית בובות, והרהיט זז מיד עם החצים או עם העכבר.
//   חצים / WASD או גרירה — להזיז · רווח או גלגלת — לסובב · F — להעמיד · E — בחזרה · X — למחסן. רהיט של קיר נצמד לקיר לבד.
//   מצב "לסדר": בלי רהיט ביד. החצים עוברים בין הרהיטים, F מרים. תמונה או מראה: המצלמה עומדת מול הקיר, והחצים מעבירים לאורכו.
import * as THREE from 'three';
import { piece } from '../../../shared/furnish.js';
import { drawPiece } from './pieces.js';
import { placeItem } from '../house8/furniture8.js';
import { why, boxAt, hits, FACES, DIR, MOVABLE, isSoft, roomOf } from './layout.js';
import * as D from '../life/dishes.js';

const SPEED = 2.1, STICK = 0.38, YAW = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }, BACK = { S: 'N', N: 'S', E: 'W', W: 'E' };
const NEED = new Set(['sleep', 'fridge', 'cook', 'eat', 'wash', 'work', 'wear', 'study', 'house']); // לאלה תמיד צריך להגיע. מול ספה או עציץ מותר להעמיד
const SWAP = { sofa: /^sofa/, rug: /^rug$/, coffee: /^coffee$/, cabinet: /^cabinet$/, books: /^books$/ }; // חדש במקום הישן מאותו סוג
// באיזה חדר רהיט חדש מופיע קודם
const LIKE = { desk: ['office', 'library', 'living', 'lounge'], aqua: ['living', 'lounge', 'hall', 'library'], sofa: ['living', 'lounge'], arm: ['living', 'lounge', 'library'], coffee: ['living', 'lounge'], rug: ['living', 'lounge'], lamp: ['living', 'lounge', 'office'], cabinet: ['living', 'dining', 'lounge'], books: ['office', 'library', 'living'], chand2: ['living', 'dining'], chess: ['living', 'lounge', 'game'], guitar: ['living', 'lounge'], minis: ['hobby', 'game', 'lounge', 'living'], plant: ['living', 'entry'], bench: ['entry', 'hall'], 'rug-runner': ['hall', 'entry'], frame: ['living', 'entry'], mirror2: ['entry', 'hall'] };
/** env: { group, toW, Y0, near(on) — קירות החוץ והגג, redeco() → Promise, floors(f) — איזו קומה מציירים } */
export function createPlace({ ctx, call, say, hint, sfx, store }) {
  let I = null, W = null, env = null, on = false, mode = '', cur = null, ghost = null, pad = null, cam = null, bad = null, sel = null, warn = null, told = '', T = 0, cd = 0, keys = [], drag = null, busy = false, onEnd = null;
  const P = () => I.plan[W.st.f], F = () => W.st.f, floorY = () => I.floors[F()].y0;
  const world = (x, y, z) => { const w = env.toW(I.site.x0 + x, I.site.z0 + z); return [w.x, env.Y0 + y, w.z]; };
  const nameOf = (c) => (c.p ? piece(c.p).name : MOVABLE[c.k] || 'הרהיט');

  // ---------- הרהיט שביד ----------
  function build(c) {
    drop();
    const g = new THREE.Group(); g.name = 'home-place'; env.group.add(g);
    if (c.p) g.add(D.mesh((B) => drawPiece(B, piece(c.p)), 'home-place', 20000));
    else { const w = c.w, d = c.d, it = { k: c.k, x0: -w / 2, x1: w / 2, y0: -d / 2, y1: d / 2, face: 'S', h: c.h }; g.add(D.mesh((B) => placeItem(B, it, I.plan[c.f].P, 0, (x, y) => [x, y], I.t, {}), 'home-place', 30000)); }
    ghost = g;
    // הסימון על הרצפה: ירוק — אפשר, אדום — לא
    pad = [0x5fe08a, 0xff5a4a].map((col, i) => { const k = new THREE.Color(col), geo = new THREE.BufferGeometry(), p = [], cc = [], a = 0.05, put = (x0, z0, x1, z1, al) => { for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { p.push(x, 0, z); cc.push(k.r * 2, k.g * 2, k.b * 2, al); } }; const X = c.w / 2 + 0.03, Z = (c.wall ? c.h : c.d) / 2 + 0.03; put(-X, -Z, X, Z, 0.3); put(-X - a, -Z - a, X + a, -Z, 0.95); put(-X - a, Z, X + a, Z + a, 0.95); put(-X - a, -Z, -X, Z, 0.95); put(X, -Z, X + a, Z, 0.95);
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cc, 4)); geo.computeBoundingSphere(); const m = D.over(geo, 'home-place-pad'); m.visible = !i; if (c.wall) { m.rotation.x = Math.PI / 2; } return m; });
    for (const m of pad) g.add(m); pose();
  }
  function drop() { if (ghost) { D.drop(ghost); ghost = null; pad = null; } }
  function pose() {
    if (!ghost || !cur) return; const c = cur, L = [I.site.x0 + c.x, I.site.z0 + c.y];
    ghost.rotation.y = YAW[c.a]; const n = DIR[c.a];
    if (c.wall) ghost.position.set(L[0] + n[0] * 0.012, floorY() + c.hy, L[1] + n[1] * 0.012); else if (c.top) ghost.position.set(L[0], I.floors[c.f].yc, L[1]); else ghost.position.set(L[0], floorY() + 0.014 + (c.k === 'rug' ? 0.012 : 0), L[1]);
    for (const m of pad) m.position.y = c.wall ? 0 : c.top ? floorY() - I.floors[c.f].yc + 0.03 : 0.012; if (c.wall) for (const m of pad) m.position.z = 0.0;
    pad[0].visible = !bad; pad[1].visible = !!bad;
  }
  const others = () => ({ ...P(), items: P().items.filter((q) => q.key !== cur.key) });
  function check() { const c = cur; if (c.wall) { const b = [c.wu - c.w / 2, c.wu + c.w / 2]; bad = P().items.some((q) => q.wall && q.key !== c.key && q.face === c.a && Math.abs((q.x0 + q.x1) / 2 * DIR[c.a][0] + (q.y0 + q.y1) / 2 * DIR[c.a][1] - c.x * DIR[c.a][0] - c.y * DIR[c.a][1]) < 0.3 && (() => { const e = DIR[c.a][0] ? (q.y0 + q.y1) / 2 : (q.x0 + q.x1) / 2, h = piece(q.p).w / 2; return b[0] < e + h + 0.04 && b[1] > e - h - 0.04; })()) ? 'כבר תלוי כאן משהו' : null; } else bad = why(others(), c, boxAt(c.x, c.y, c.a, c.w, c.d)); return !bad; }

  // נצמד לקיר הקרוב, עם הגב אליו
  function snap() {
    const c = cur; c.x = c.rx; c.y = c.ry; c.a = c.ra; if (c.wall || c.top || c.k === 'rug') return;
    const r = roomOf(P().rooms, c.rx, c.ry); if (!r || r.out) return; const v = c.a === 'E' || c.a === 'W', hw = (v ? c.d : c.w) / 2, hd = (v ? c.w : c.d) / 2, L = [['N', c.ry - hd - r.y0 - r.mN], ['S', r.y1 - r.mS - c.ry - hd], ['W', c.rx - hw - r.x0 - r.mW], ['E', r.x1 - r.mE - c.rx - hw]].sort((a, b) => a[1] - b[1]);
    if (c.stick && !c.spun && L[0][1] < STICK) { c.a = BACK[L[0][0]]; }
    const v2 = c.a === 'E' || c.a === 'W', w2 = (v2 ? c.d : c.w) / 2, d2 = (v2 ? c.w : c.d) / 2, to = 0.02;
    for (const [s, g] of L) { if (g > (c.stick ? STICK : 0.16)) continue; if (s === 'N') c.y = r.y0 + r.mN + d2 + to; else if (s === 'S') c.y = r.y1 - r.mS - d2 - to; else if (s === 'W') c.x = r.x0 + r.mW + w2 + to; else c.x = r.x1 - r.mE - w2 - to; }
  }
  // ---------- מקום טוב להתחיל בו ----------
  function wallsFor(w) { const f = F(), L = (P().walls || []).filter((q) => Math.hypot(q.x1 - q.x0, q.y1 - q.y0) >= w + 0.06); void f; return L; }
  // מנורה וכורסה: ליד הספה, קרוב לקיר, לא באמצע השטיח, וכורסה פונה אל אמצע החדר. free — עובר גם את בדיקת הדרך
  function softSpot(G, r, p, ok, free) {
    const arm = p.k === 'arm', seats = G.items.filter((q) => q.room === r.i && q.k !== p.k && /^(sofa|arm|bed|cot|desk)/.test(q.k)), rugs = G.items.filter((q) => q.k === 'rug'), hung = G.items.filter((q) => q.wall), mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2, L = [], tried = [];
    for (let y = r.y0 + 0.2; y < r.y1; y += 0.15) for (let x = r.x0 + 0.2; x < r.x1; x += 0.15) for (const a of FACES) {
      if (!ok(x, y, a)) continue; const b = boxAt(x, y, a, p.w, p.d), n = DIR[a], gap = [b.y0 - r.y0, r.y1 - b.y1, b.x0 - r.x0, r.x1 - b.x1], wall = arm ? gap[n[1] > 0 ? 0 : n[1] < 0 ? 1 : n[0] > 0 ? 2 : 3] : Math.min(...gap), seat = seats.length ? Math.min(...seats.map((q) => Math.hypot(Math.max(b.x0 - q.x1, q.x0 - b.x1, 0), Math.max(b.y0 - q.y1, q.y0 - b.y1, 0)))) : 0;
      const to = Math.hypot(mx - x, my - y) || 1, look = arm ? (1 - (n[0] * (mx - x) + n[1] * (my - y)) / to) * 1.2 : 0; L.push([wall + seat * (arm ? 0.35 : 0.8) + look + (rugs.some((q) => hits(b, q)) ? (arm ? 0.8 : 3) : 0) + (!arm && hung.some((q) => hits(b, q, 0.3)) ? 1.5 : 0), x, y, a]);
    }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, x, y, a] of L) { if (tried.some((t) => Math.hypot(t[0] - x, t[1] - y) < 0.45)) continue; if (tried.length > 7) break; if (free(x, y, a)) return [x, y, a]; tried.push([x, y]); }
    return null;
  }
  /** מחפש מקום פנוי לפריט בקומה f: ליד קיר בחדר של השחקן, ואז בשאר. מחזיר [f, x, y, a, y?] או null */
  function findSpot(p, near, G = P(), rooms = null, free = () => true) {
    const c = { k: p.k, top: p.top, h: p.h }, pref = LIKE[p.id] || LIKE[p.k] || [], like = (r) => { const i = pref.indexOf(r.t); return i < 0 ? 9 : i; }, L = (rooms || G.rooms.filter((r) => !r.out && !['wet', 'storage', 'closet'].includes(r.t))).slice().sort((a, b) => like(a) - like(b) || dist(a, near) - dist(b, near)), ok = (x, y, a) => !why(G, c, boxAt(x, y, a, p.w, p.d));
    if (p.wall) { for (const q of (G.walls || []).slice().sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - near[0], (a.y0 + a.y1) / 2 - near[1]) - Math.hypot((b.x0 + b.x1) / 2 - near[0], (b.y0 + b.y1) / 2 - near[1]))) if (Math.hypot(q.x1 - q.x0, q.y1 - q.y0) >= p.w + 0.06 && !G.items.some((o) => o.wall && o.room === q.room && o.face === q.a) && faceable(G, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, q.a)) return [G.f, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, q.a, p.y]; return null; }
    for (const r of L) {
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      if (p.k === 'lamp' || p.k === 'arm') { const q = softSpot(G, r, p, ok, free); if (q) return [G.f, ...q]; continue; }
      if (p.snap && p.h > 1.1) { // רהיט גבוה: קודם קטע קיר בלי חלון
        for (const q of (G.walls || []).filter((e) => e.room === r.i).sort((a, b) => Math.hypot(b.x1 - b.x0, b.y1 - b.y0) - Math.hypot(a.x1 - a.x0, a.y1 - a.y0))) {
          const n = DIR[q.a], len = Math.hypot(q.x1 - q.x0, q.y1 - q.y0), side = (len - p.w) / 2; if (side < 0) continue;
          for (const u of [0, 0.35, -0.35, 0.7, -0.7, 1, -1]) { const x = (q.x0 + q.x1) / 2 + ((q.x1 - q.x0) / len) * u * side + n[0] * (p.d / 2 + 0.02), y = (q.y0 + q.y1) / 2 + ((q.y1 - q.y0) / len) * u * side + n[1] * (p.d / 2 + 0.02); if (ok(x, y, q.a) && free(x, y, q.a)) return [G.f, x, y, q.a]; }
        }
      }
      if (p.snap || p.k === 'plant' || p.k === 'guitar') for (const a of ['S', 'W', 'E', 'N']) { const v = a === 'E' || a === 'W', D2 = p.d / 2 + 0.02, W2 = p.w / 2, lo = v ? r.y0 + r.mN + W2 + 0.03 : r.x0 + r.mW + W2 + 0.03, hi = v ? r.y1 - r.mS - W2 - 0.03 : r.x1 - r.mE - W2 - 0.03, n = Math.floor((hi - lo) / 0.15), line = a === 'S' ? r.y0 + r.mN + D2 : a === 'N' ? r.y1 - r.mS - D2 : a === 'E' ? r.x0 + r.mW + D2 : r.x1 - r.mE - D2; for (let i = 0; i <= n; i++) { const u = lo + (i % 2 ? n - (i >> 1) : i >> 1) * 0.15; if (v ? ok(line, u, a) && free(line, u, a) : ok(u, line, a) && free(u, line, a)) return v ? [G.f, line, u, a] : [G.f, u, line, a]; } }
      for (let k = 0; k < 14; k++) for (let i = 0; i < 12; i++) { const x = cx + Math.cos(i * 0.5236) * k * 0.2, y = cy + Math.sin(i * 0.5236) * k * 0.2; for (const a of p.w === p.d ? ['S'] : ['S', 'E']) if (ok(x, y, a) && free(x, y, a)) return [G.f, x, y, a]; }
    }
    return null;
  }
  const faceable = (G, x, y, a) => { for (let d = 0.6; d < 1.9; d += 0.2) { const X = x + DIR[a][0] * d, Y = y + DIR[a][1] * d; if ((G.wells || []).some((o) => X > o.x0 - 0.3 && X < o.x1 + 0.3 && Y > o.y0 - 0.3 && Y < o.y1 + 0.3)) continue; if (!G.items.some((o) => !isSoft(o) && X > o.x0 - 0.27 && X < o.x1 + 0.27 && Y > o.y0 - 0.27 && Y < o.y1 + 0.27) && roomOf(G.rooms, X, Y)) return true; } return false; }; // אפשר לעמוד מול התמונה
  const dist = (r, q) => Math.max(r.x0 - q[0], q[0] - r.x1, 0) + Math.max(r.y0 - q[1], q[1] - r.y1, 0);
  const me = () => [W.st.x - I.site.x0, W.st.z - I.site.z0];

  // ---------- התחלה וסיום ----------
  function open(m) { if (!on) { on = true; T = 0; window.addEventListener('keydown', onKey, true); if (env.hide) env.hide(true); for (const [t, f] of MOUSE) window.addEventListener(t, f, { capture: true, passive: true }); cam = null; } mode = m; W.st.speed = 0; }
  function close() { if (!on) return; on = false; mode = ''; drop(); cur = null; sel = null; bad = null; warn = null; told = ''; drag = null; keys = []; window.removeEventListener('keydown', onKey, true); for (const [t, f] of MOUSE) window.removeEventListener(t, f, { capture: true }); if (env) { env.near(true); if (env.hide) env.hide(false); } call('render', 'setCameraOverride', null); hint(null); const f = onEnd; onEnd = null; if (f) f(); }
  /** פריט מהמחסן (u) — נכנס ליד במקום פנוי */
  function hold(u, id, end = null) {
    const p = piece(id); if (!p || !I) return false; const old = swapFor(p); let n = 0; const free = p.top || p.k === 'rug' ? undefined : (x, y, a) => { if (n++ > 24) return true; const c = cur; cur = { u, p: id, key: 'u' + u, k: p.k, w: p.w, d: p.d, f: F(), x, y, a, from: null }; const b = blocks(); cur = c; return !b; };
    let q = old ? old.q : findSpot(p, me(), P(), null, free); if (!q) { const st = me(); q = [F(), st[0], st[1], 'S', p.y]; } onEnd = end; open('hold');
    cur = { u, p: id, key: 'u' + u, k: p.k, w: p.w, d: p.d, h: p.h, top: p.top || 0, wall: p.wall || 0, stick: p.snap, f: F(), x: q[1], y: q[2], a: q[3], rx: q[1], ry: q[2], ra: q[3], hy: q[4] || p.y || 0, from: null, swap: old ? old.key : null };
    if (old) { store.away({ key: old.key }); store.loose = true; env.redeco(); say(`${nameOf(old.it)} עוברת מקום למחסן. אפשר להחזיר מ״הרהיטים שלי״`.replace('עוברת מקום', /^ה(ספה|ספרייה)/.test(nameOf(old.it)) ? 'עוברת' : 'עובר'), 'home', 3400); }
    if (cur.wall) toWall(q); build(cur); check(); pose(); sfx('place', 0.35); return true;
  }
  // רהיט חדש מסוג שכבר יש בחדר: הוא מופיע במקום הישן, והישן במחסן (E מחזיר אותו)
  function swapFor(p) {
    const re = SWAP[p.k]; if (!re) return null; const G = P(), L = G.items.filter((it) => !it.u && re.test(it.k) && MOVABLE[it.k]).sort((a, b) => (LIKE[p.k] || []).indexOf((G.rooms[a.room] || {}).t) - (LIKE[p.k] || []).indexOf((G.rooms[b.room] || {}).t)); if (G.items.some((it) => it.p && re.test(it.k))) return null; // כבר החלפת פעם: השני נוסף
    for (const it of L) { const m = mid(it), n = DIR[it.face], v = !!n[0], r = G.rooms[it.room]; if (!r || !(LIKE[p.k] || []).includes(r.t)) continue; const back = v ? (n[0] > 0 ? it.x0 : it.x1) : n[1] > 0 ? it.y0 : it.y1, H = { ...G, items: G.items.filter((o) => o !== it) }; for (let k = 0; k < 9; k++) { const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.15, x = p.k === 'rug' ? m[0] + s : v ? back + (n[0] * p.d) / 2 : m[0] + s, y = p.k === 'rug' ? m[1] : v ? m[1] + s : back + (n[1] * p.d) / 2; for (const a of p.k === 'rug' ? (it.x1 - it.x0 > it.y1 - it.y0 ? ['S', 'E'] : ['E', 'S']) : [it.face]) if (!why(H, { k: p.k }, boxAt(x, y, a, p.w, p.d))) return { key: it.key, it, q: [G.f, x, y, a] }; } }
    return null;
  }
  /** להרים רהיט שכבר עומד (q — שורה מ-plan.items) */
  function lift(q) {
    const v = q.face === 'E' || q.face === 'W', w = v ? q.y1 - q.y0 : q.x1 - q.x0, d = v ? q.x1 - q.x0 : q.y1 - q.y0, x = (q.x0 + q.x1) / 2, y = (q.y0 + q.y1) / 2, p = q.p ? piece(q.p) : null; mode = 'hold'; sel = null;
    cur = { u: q.u, p: q.p, key: q.key, k: q.k, w, d, h: q.h, top: q.top || 0, wall: q.wall || 0, stick: p ? p.snap : /^(sofa|cabinet|books|shelf|trophy|vitrine|shoebench|toys)/.test(q.k), f: F(), x, y, a: q.face, rx: x, ry: y, ra: q.face, hy: q.y || 0, from: [F(), x, y, q.face, q.y] };
    if (cur.wall) toWall(cur.from); store.hide(cur.key); env.redeco(); build(cur); check(); pose(); sfx('place', 0.35); // הבית נבנה בלי הרהיט, והוא ביד
  }
  // להעמיד
  function put() {
    store.loose = false;
    if (busy || !cur) return; if (!check()) { sfx('error', 0.4); told = ''; tell(); return; } if (!cur.wall && !cur.top && cur.k !== 'rug' && blocks()) { warn = { t: 2.2, text: 'כאן זה חוסם את הדרך' }; sfx('error', 0.4); return; }
    const c = cur, q = [c.f, +c.x.toFixed(3), +c.y.toFixed(3), c.a]; if (c.wall) q.push(+c.hy.toFixed(2)); store.set(c, q); settle(c, `${nameOf(c)} במקום`); ctx.emit('home:placed', { p: c.p, k: c.k, u: c.u || null });
  }
  function settle(c, text) { // הבית נבנה מחדש עם הרהיט: צל, אור והליכה. עד אז רואים את זה שביד
    busy = true; sfx('place', 0.7); hint(null); told = ''; const g = ghost; ghost = null; pad = pad && (pad.forEach((m) => { m.visible = false; }), null); cur = null;
    Promise.resolve(env.redeco()).catch(() => {}).then(() => { D.drop(g); busy = false; if (!on) return; if (text) say(text, 'home', 1900); const n = store.next && store.next(); if (n) { hold(n.u, n.p, onEnd); return; } if (c.from) { sel = null; mode = 'pick'; cam = cam && { ...cam }; } else close(); });
  }
  function back() { // E: חוזר למקום שבו היה, או למחסן
    const c = cur; if (!c || busy) return; store.loose = false; if (c.swap) { store.back(c.swap); env.redeco(); } store.show(c.key); if (c.from) settle(c, ''); else { drop(); cur = null; say(`${nameOf(c)} במחסן. לוח הבית ← הרהיטים שלי`, 'home', 3000); const n = store.next(); if (n) hold(n.u, n.p, onEnd); else close(); }
  }
  function away() { const c = cur; if (!c || busy) return; if (!c.p && /^sofa/.test(c.k) && c.f === 0 && !store.otherSofa()) { warn = { t: 2.6, text: 'בלי ספה אין איפה לשבת. קודם מעמידים אחרת' }; sfx('error', 0.4); return; } store.away(c); const from = c.from; c.from = from || [1]; settle(c, `${nameOf(c)} במחסן`); }
  // האם הרהיט סוגר דרך: מה שאפשר היה להגיע אליו קודם — חייב להישאר נגיש
  function blocks() {
    const L = I.floors[F()], c = cur, b = boxAt(c.x, c.y, c.a, c.w, c.d), x = I.site.x0 + (b.x0 + b.x1) / 2, z = I.site.z0 + (b.y0 + b.y1) / 2, box = { x, z, hw: (b.x1 - b.x0) / 2, hd: (b.y1 - b.y0) / 2, c: 1, s: 0 }, own = c.from ? L.boxes.findIndex((q) => Math.hypot(q.x - I.site.x0 - c.from[1], q.z - I.site.z0 - c.from[2]) < 0.06) : -1, was = own >= 0 ? L.boxes.splice(own, 1)[0] : null;
    const s0 = F() ? (() => { const q = I.flights.find((e) => e.f === F() - 1); return q ? [(q.x0 + q.x1) / 2, (q.up === 'N' ? Math.min(q.z0, q.z1) - 0.5 : Math.max(q.z0, q.z1) + 0.5)] : [W.st.x, W.st.z]; })() : [I.entry.x, I.entry.z - 0.4], a = flood(s0); L.boxes.push(box); const e = flood(s0); L.boxes.pop(); if (was) L.boxes.splice(own, 0, was);
    for (const r of L.rooms) if (!r.out && some(a, r.poly) && !some(e, r.poly)) return true;
    for (const q of I.actions) if (q.f === F() && NEED.has(q.act) && Math.hypot(q.cx - x, q.cz - z) > 0.3 && a.at(q.x, q.z) && !e.at(q.x, q.z) && !P().items.some((o) => o.key === c.key && o.act === q.act && Math.hypot(o.x0 + I.site.x0 - q.cx, 0) < 0)) return true;
    return false;
  }
  function flood(s0) {
    const C = 0.2, f = F(), s = W.free(f, s0[0], s0[1]) ? s0 : W.nearestFree(f, s0[0], s0[1]) || s0, X0 = I.site.x0 - 0.2, Z0 = I.site.z0 - 0.2, nx = Math.ceil((I.site.W + 0.4) / C) + 1, nz = Math.ceil((I.site.D + 2.6) / C) + 1, m = new Uint8Array(nx * nz), i0 = Math.round((s[0] - X0) / C), j0 = Math.round((s[1] - Z0) / C), q = [j0 * nx + i0]; m[q[0]] = 1;
    while (q.length) { const n = q.pop(), i = n % nx, j = (n / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b, k = z * nx + x; if (x < 0 || z < 0 || x >= nx || z >= nz || m[k]) continue; m[k] = 2; if (W.free(f, X0 + x * C, Z0 + z * C)) { m[k] = 1; q.push(k); } } }
    return { m, nx, nz, C, X0, Z0, at(x, z) { const i = Math.round((x - X0) / C), j = Math.round((z - Z0) / C); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (m[(j + b) * nx + i + a] === 1) return true; return false; } };
  }
  const some = (g, poly) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs) + 0.25, x1 = Math.max(...xs) - 0.25, z0 = Math.min(...zs) + 0.25, z1 = Math.max(...zs) - 0.25; for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) if (g.m[j * g.nx + i] === 1) { const x = g.X0 + i * g.C, z = g.Z0 + j * g.C; if (x > x0 && x < x1 && z > z0 && z < z1) return true; } return false; };

  // ---------- על הקיר ----------
  let span = 0, spans = [];
  function toWall(q) { spans = wallsFor(cur.w); if (!spans.length) { bad = 'אין קיר פנוי ברוחב הזה'; return; } let bd = 1e9; spans.forEach((s, i) => { const d = Math.hypot((s.x0 + s.x1) / 2 - q[1], (s.y0 + s.y1) / 2 - q[2]) + (s.a === q[3] ? 0 : 0.6); if (d < bd) { bd = d; span = i; } }); const s = spans[span], v = !!DIR[s.a][0]; along(v ? q[2] : q[1]); }
  function along(u) { const s = spans[span]; if (!s) return; const v = !!DIR[s.a][0], lo = (v ? Math.min(s.y0, s.y1) : Math.min(s.x0, s.x1)) + cur.w / 2 + 0.02, hi = (v ? Math.max(s.y0, s.y1) : Math.max(s.x0, s.x1)) - cur.w / 2 - 0.02; cur.wu = Math.max(lo, Math.min(hi, u)); cur.a = s.a; cur.x = v ? s.x0 : cur.wu; cur.y = v ? cur.wu : s.y0; return u < lo - 0.12 ? -1 : u > hi + 0.12 ? 1 : 0; }
  function wallMove(d, up, dt) { // d: לכיוון ימין של מי שמסתכל בקיר
    const s = spans[span]; if (!s) return; const n = DIR[s.a], sg = n[0] ? -n[0] : n[1]; if (up) cur.hy = Math.max(1.25, Math.min(1.95, cur.hy + up * dt * 0.7)); if (!d) return; cur.raw = (cur.raw ?? cur.wu) + d * sg * dt * 1.5; const o = along(cur.raw); if (o) { nextWall(d); return; } cur.raw = Math.abs(cur.raw - cur.wu) > 0.2 ? cur.raw : cur.raw;
  }
  function nextWall(d) { // הקיר הבא, לפי הסדר סביב הקומה
    const c = [I.site.W / 2, I.site.D / 2], ang = (s) => s.room * 10 + (FACES.indexOf(s.a) + 0.5), L = spans.map((s, i) => [ang(s), i]).sort((a, b) => a[0] - b[0]), k = L.findIndex((q) => q[1] === span); void c; span = L[(k + (d > 0 ? 1 : -1) + L.length) % L.length][1]; const s = spans[span], v = !!DIR[s.a][0]; cur.raw = undefined; along(v ? (s.y0 + s.y1) / 2 : (s.x0 + s.x1) / 2); cd = 0.28; sfx('click', 0.3);
  }

  // ---------- קלט ----------
  const onKey = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Space' || e.code === 'KeyX' || e.code === 'Delete' || e.code === 'KeyR') { if (!e.repeat) keys.push(e.code); e.preventDefault(); e.stopImmediatePropagation(); } };
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function under(e) { const c = call('render', 'camera'), el = call('render', 'renderer'); if (!c || !el) return null; const r = el.domElement.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, c); plane.constant = -(env.Y0 + floorY() + 0.3); if (!ray.ray.intersectPlane(plane, v3)) return null; const o = env.toW(I.site.x0, I.site.z0); return [v3.x - o.x, v3.z - o.z]; }
  const free = (e) => !(e.target && e.target.closest && e.target.closest('.choice,.phone,button'));
  const MOUSE = [
    ['pointerdown', (e) => { if (!on || busy || e.button || !free(e)) return; const q = under(e); if (!q) return; if (mode === 'pick') { const n = nearest(q, 0.35); if (n) { sel = n.key; keys.push('grab'); } return; } if (cur && !cur.wall) { const c = cur, b = boxAt(c.x, c.y, c.a, c.w, c.d), inB = q[0] > b.x0 - 0.3 && q[0] < b.x1 + 0.3 && q[1] > b.y0 - 0.3 && q[1] < b.y1 + 0.3; drag = inB ? [c.rx - q[0], c.ry - q[1]] : [0, 0]; if (!inB) { c.rx = q[0]; c.ry = q[1]; } } }],
    ['pointermove', (e) => { if (!on || !drag || !cur || cur.wall) return; const q = under(e); if (q) { cur.rx = q[0] + drag[0]; cur.ry = q[1] + drag[1]; } }], ['pointerup', () => { drag = null; }], ['wheel', (e) => { if (on && Math.abs(e.deltaY) > 2) keys.push('Space'); }],
  ];
  const canLift = (q) => (q.p || MOVABLE[q.k]) && !(q.wall && !q.p);
  const mid = (q) => [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2];
  function nearest(q, m = 1e9) { let b = null, bd = 1e9; for (const o of P().items) { if (!canLift(o)) continue; const d = Math.max(o.x0 - q[0], q[0] - o.x1, 0) + Math.max(o.y0 - q[1], q[1] - o.y1, 0) + (o.k === 'rug' ? 0.3 : 0) + Math.hypot(mid(o)[0] - q[0], mid(o)[1] - q[1]) * 0.05; if (d < bd) { bd = d; b = o; } } return b && bd < m + 0.3 ? b : null; }

  // ההנחיה: מה ביד, ומה המקשים עושים עכשיו
  function tell() {
    let o; if (warn) o = { keys: ['✕'], text: warn.text, sub: 'חצים או גרירה — להזיז · E — חזרה' }; else if (mode === 'pick') { const s = P().items.find((q) => q.key === sel); o = s ? { keys: ['F'], text: 'להרים: ' + nameOf(s), sub: 'חצים או עכבר — רהיט אחר · E — סיימתי' } : { keys: ['E'], text: 'סיימתי', sub: 'אין כאן רהיט שאפשר להזיז' }; } else if (cur) o = bad ? { keys: ['✕'], text: bad, sub: cur.wall ? 'חצים — לאורך הקיר, ולקיר הבא' : 'חצים או גרירה — להזיז · רווח — לסובב' } : { keys: ['F'], text: 'להעמיד כאן: ' + nameOf(cur) + (cur.p ? ` · ₪${piece(cur.p).price.toLocaleString('he-IL')}` : ''), sub: cur.wall ? 'חצים — לאורך הקיר ולגובה · E — חזרה' : cur.k === 'rug' || cur.top ? 'חצים או גרירה — להזיז · רווח — לסובב · E — חזרה' : 'חצים או גרירה — להזיז · רווח — לסובב · X — למחסן · E — חזרה' };
    const k = o ? o.text + o.sub : ''; if (k !== told) { told = k; hint(o); }
  }

  const api = {
    enter(i, w, e) { I = i; W = w; env = e; if (on && mode === 'hold' && cur) { /* הבית התחלף מתחת לרהיט שביד */ check(); } },
    leave() { if (on) { const c = cur; if (c) { store.show(c.key); if (c.swap) store.back(c.swap); } store.loose = false; onEnd = null; busy = false; close(); } drop(); I = W = env = null; },
    /** מה שפונה זמנית כדי לפנות מקום לרהיט שביד — לא נשמר */
    get swap() { return on && cur && cur.swap ? cur.swap : null; }, get on() { return on; }, get busy() { return busy; }, hold, findSpot,
    /** לסדר: לבחור רהיט שכבר עומד */
    edit(end = null) { if (!I) return false; onEnd = end; open('pick'); const n = nearest(me()); sel = n ? n.key : null; return true; },
    step(dt, input) {
      if (!on || !I) return; W.st.speed = 0; cd -= dt; if (warn && (warn.t -= dt) <= 0) warn = null; if (busy) return; const ks = keys; keys = []; const dx = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0), dy = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0);
      if (mode === 'pick') {
        if (input.pressed('use') || input.pressed('pause')) { input.consume && input.consume('use'); close(); return; }
        const s = P().items.find((q) => q.key === sel);
        if ((dx || dy) && cd <= 0) { cd = 0.24; const a = s ? mid(s) : me(); let b = null, bd = 1e9; for (const o of P().items) { if (!canLift(o) || o.key === sel) continue; const m = mid(o), ex = m[0] - a[0], ey = m[1] - a[1], al = ex * dx + ey * dy, sd = Math.abs(ex * dy - ey * dx); if (al < 0.15) continue; const d = al + sd * 2.2; if (d < bd) { bd = d; b = o; } } if (b) { sel = b.key; sfx('click', 0.3); } } else if (!dx && !dy) cd = Math.min(cd, 0);
        const q = P().items.find((e) => e.key === sel); mark(q); if (q && (input.pressed('action') || ks.includes('grab'))) { lift(q); return; } tell(); return;
      }
      const c = cur; if (!c) { close(); return; }
      if (input.pressed('use') || input.pressed('pause')) { back(); return; } if (ks.includes('KeyX') || ks.includes('Delete')) { away(); return; }
      if (c.wall) { if (cd <= 0) wallMove(dx, -dy, dt); } else {
        if (dx || dy) { const s = SPEED * (input.down('boost') ? 1.7 : 1) * dt / Math.hypot(dx, dy); c.rx += dx * s; c.ry += dy * s; if (!dx && Math.abs(c.x - c.rx) > 0) c.rx = c.x; if (!dy && Math.abs(c.y - c.ry) > 0) c.ry = c.y; } c.rx = Math.max(0.2, Math.min(I.site.W - 0.2, c.rx)); c.ry = Math.max(0.2, Math.min(I.site.D - 0.2, c.ry));
        if (ks.some((k) => k === 'Space' || k === 'KeyR')) { c.ra = FACES[(FACES.indexOf(c.a) + 1) % 4]; c.spun = true; sfx('click', 0.4); } else if ((dx || dy || drag) && c.spun) { const r = roomOf(P().rooms, c.rx, c.ry); if (r && r !== c.sr && c.sr) c.spun = false; c.sr = r; } snap(); if (c.stick && !c.spun) c.ra = c.a;
      }
      check(); pose(); tell(); if (input.pressed('action')) put();
    },
    frame(dt) {
      if (!on || !I) return false; T += dt; const f = F(), q = cur || P().items.find((e) => e.key === sel), y0 = floorY(); let t;
      if (q && q.wall && cur) { // מול הקיר
        const n = DIR[cur.a], r = roomOf(P().rooms, cur.x + n[0] * 0.3, cur.y + n[1] * 0.3), deep = r ? (n[0] ? r.x1 - r.x0 - r.mW - r.mE : r.y1 - r.y0 - r.mN - r.mS) : 3, d = Math.min(3.1, deep - 0.25); env.near(true); t = [...world(cur.x + n[0] * d, y0 + 1.62, cur.y + n[1] * d), ...world(cur.x, y0 + cur.hy * 0.85 + 0.2, cur.y), 62];
      } else { const m = q ? (cur ? [cur.x, cur.y] : mid(q)) : me(), r = roomOf(P().rooms, m[0], m[1]), k = r ? 0.55 : 0, cx = r ? (r.x0 + r.x1) / 2 : m[0], cy = r ? (r.y0 + r.y1) / 2 : m[1], x = m[0] * (1 - k) + cx * k, y = m[1] * (1 - k) + cy * k, H = r ? Math.max(6.2, Math.min(9, Math.max(r.x1 - r.x0, (r.y1 - r.y0) * 1.5) * 1.25)) : 7; env.near(false); t = [...world(x, y0 + H, y + H * 0.415), ...world(x, y0 + 0.2, y + 0.25 + H * 0.055), 48]; }
      const s = cam ? 1 - Math.exp(-dt * 7) : 1; cam = cam || t.slice(); for (let i = 0; i < 7; i++) cam[i] += (t[i] - cam[i]) * s; call('render', 'setCameraOverride', { x: cam[0], y: cam[1], z: cam[2], lx: cam[3], ly: cam[4], lz: cam[5], fov: cam[6] });
      if (pad && pad[0]) { const g = 1 + 0.006 * Math.sin(T * 6); for (const m of pad) { m.scale.x = g; } } return f + 1;
    },
    info: () => (on ? { mode, bad, sel, cur: cur ? { ...cur } : null, busy } : null),
    test: { get cur() { return cur; }, set(x, y, a) { if (!cur) return; cur.rx = x; cur.ry = y; if (a) { cur.ra = a; cur.spun = true; } snap(); check(); pose(); return bad; }, put, back, away, lift: (key) => { const q = P().items.find((e) => e.key === key || e.k === key); if (q) lift(q); return !!q; } },
  };
  // סימון הרהיט הנבחר במצב "לסדר"
  let box = null, boxKey = '';
  function mark(q) { const k = q ? q.key + q.x0 + q.y0 : ''; if (k === boxKey && ghost) return; boxKey = k; drop(); if (!q) return; const v = q.face === 'E' || q.face === 'W'; box = { w: v ? q.y1 - q.y0 : q.x1 - q.x0, d: v ? q.x1 - q.x0 : q.y1 - q.y0 }; const g = new THREE.Group(); g.name = 'home-place'; env.group.add(g); ghost = g; pad = null; const X = (q.x1 - q.x0) / 2 + 0.06, Z = (q.y1 - q.y0) / 2 + 0.06, h = q.wall ? 0.06 : Math.min(q.h || 0.1, 2.2) + 0.05, geo = new THREE.BufferGeometry(), p = [], c = [], a = 0.045, col = new THREE.Color(0xffc53a), put1 = (x0, z0, x1, z1, y, al) => { for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { p.push(x, y, z); c.push(col.r * 2.2, col.g * 2.2, col.b * 2.2, al); } }; for (const y of [0.03, h]) { put1(-X - a, -Z - a, X + a, -Z, y, 0.95); put1(-X - a, Z, X + a, Z + a, y, 0.95); put1(-X - a, -Z, -X, Z, y, 0.95); put1(X, -Z, X + a, Z, y, 0.95); } put1(-X, -Z, X, Z, h, 0.22); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); geo.computeBoundingSphere(); g.add(D.over(geo, 'home-place-mark')); const m = mid(q); g.position.set(I.site.x0 + m[0], q.wall ? floorY() + (q.y || 1.6) + 0.5 : q.top ? I.floors[F()].yc - 0.8 : floorY(), I.site.z0 + m[1]); void isSoft; void hits; }
  return api;
}
