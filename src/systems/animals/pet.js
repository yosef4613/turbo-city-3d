// הכלב של יוסף (r8-herd): מאמצים אותו בחנות החווה, והוא הולך אחרי יוסף ברגל, רץ ליד אופניים וסוס, יושב ברכב (במושב פנוי), ומחכה
// ליד הבית, במלונה שלו. הוא מצויר באותה רשת של כלבי העיר (sim.js · kind 'dog'), בלי קריאת ציור נוספת; המלונה — רשת קטנה, רק ליד הבית.
// אף פעם לא נפגע: אותה הגנה מרכבים כמו לכל החיות (guard). לא נכנס לבניינים: מחכה בחוץ, איפה שיוסף נכנס.
import { LOOKS as BREED_LOOKS } from './dogs.js';
import * as THREE from 'three';
import { Body, FIX, hash, hex } from './kit.js';
import { animalMesh, put4, putCol, ATTRS } from './material.js';
import { putHand, KR } from '../player/animator.js';
import { volumeFloor } from '../../shared/volumes.js';

const TAU = Math.PI * 2, cl = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = (a, b) => Math.sqrt(a * a + b * b);
// [פרווה, פסים, צבע שני, כמה לבן] — גם לכלבי העיר
/** לכל גזע: [גודל כשהוא מצויר מרחוק ברשת של הרטריבר, אורך הצעד, רדיוס כתם הצל, כמה היד יורדת בליטוף] */
export const BREED = { terrier: [0.62, 0.55, 0.36, 0.2], shepherd: [1.08, 1.1, 0.6, 0], corgi: [0.74, 0.5, 0.42, 0.2] };
export const breedOf = (look) => (DOG_LOOKS[look] && DOG_LOOKS[look][4]) || null;
export const DOG_LOOKS = [['#c39a5c', 0, '#ecdcb9', 0.55], ['#2a2422', 0, '#6b4526', 0.5], ['#6a3d20', 0, '#f3eee4', 0.62], ['#e5d9c3', 0, '#ffffff', 0.5],
  ...Object.entries(BREED_LOOKS).flatMap(([k, L]) => L.map((l) => [...l, k]))]; // (r8-herd, 3.5) [פרווה, 0, צבע שני, כמה, גזע] — בלי גזע: הרטריבר של dog()
export const PET_LOOKS = ['רטריבר זהוב', 'רטריבר שחור וחום', 'רטריבר חום ולבן', 'רטריבר שמנת', 'טרייר שעיר לבן וחום', 'טרייר שעיר אפור', 'כלב רועים', 'כלב רועים בהיר', 'קורגי כתום', 'קורגי שחור ולבן'], PET_NAMES = ['שוקו', 'בוני', 'לאקי', 'נובי', 'טופי', 'רקס', 'ענבר', 'צ׳יף'];
const FEED = 20 * 60; // כמה שניות האוכל שבקערה מספיק
const SEATS = ['rearL', 'rearR', 'rearM', 'front'];

/** המלונה: קירות קרשים, גג רעפים, פתח עגול־למעלה, וקערת אוכל וקערת מים בחזית. קדימה = ‎+z; הכלב ישן בפנים */
export function kennel() {
  const m = new Body(), W = hex('#c08a52'), R = hex('#a4402f'), D = hex('#241a14'), T = hex('#f0e6d2');
  const quad = (a, b, c, d, col) => { const s = m.a.length / 3; for (const p of [a, b, c, d]) { m.a.push(...p); m.b.push(...p); m.c.push(col[0], col[1], col[2], FIX); m.r.push(0, 0, 0, 0); m.p.push(0, 0, 0, 0); } m.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  const box = (x0, x1, y0, y1, z0, z1, c) => { quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c); };
  const w = 0.5, zB = -0.62, zF = 0.5, y0 = 0.07, H = 0.72, P = 1.08, k = (i) => W.map((v) => v * (0.86 + 0.24 * hash(i + 3)));
  box(-w - 0.03, w + 0.03, -0.5, y0, zB - 0.03, zF + 0.05, W.map((v) => v * 0.6));
  const N = 6; for (let i = 0; i < N; i++) { const a = y0 + ((H - y0) * i) / N, b = y0 + ((H - y0) * (i + 1)) / N; for (const s of [-1, 1]) box(s > 0 ? w - 0.03 : -w, s > 0 ? w : -w + 0.03, a, b, zB, zF, k(i * 3 + s)); box(-w, w, a, b, zB, zB + 0.03, k(i * 5)); }
  // החזית: שני צדדים, קשת, ומשולש; מאחור משולש
  const o = 0.25, oh = 0.6; box(-w, -o, y0, H, zF - 0.03, zF, k(40)); box(o, w, y0, H, zF - 0.03, zF, k(41)); const A = 8; for (let i = 0; i < A; i++) { const x0 = -o + (2 * o * i) / A, x1 = -o + (2 * o * (i + 1)) / A, h = (x) => oh - 0.16 + 0.16 * Math.sqrt(Math.max(0, 1 - (x / o) ** 2)); quad([x0, h(x0), zF], [x1, h(x1), zF], [x1, H, zF], [x0, H, zF], k(42)); quad([x1, h(x1), zF - 0.03], [x0, h(x0), zF - 0.03], [x0, H, zF - 0.03], [x1, H, zF - 0.03], D); quad([x0, h(x0), zF - 0.03], [x1, h(x1), zF - 0.03], [x1, h(x1), zF], [x0, h(x0), zF], T); }
  for (const [z, f] of [[zF, 1], [zB, -1]]) { const L = [-w * f, H, z], Q = [w * f, H, z], C = [0, P - 0.03, z]; quad(L, Q, C, C, k(44)); quad(Q, L, C, C, D); }
  quad([-w + 0.03, y0 + 0.012, zF - 0.03], [w - 0.03, y0 + 0.012, zF - 0.03], [w - 0.03, y0 + 0.012, zB + 0.03], [-w + 0.03, y0 + 0.012, zB + 0.03], hex('#7b8fa8')); // שמיכה
  // גג: שורות רעפים
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const u0 = i / 5, u1 = (i + 1) / 5 + 0.04, p = (u, dy, z) => [s * (w + 0.1) * (1 - u), H - 0.06 + (P - H + 0.08) * u + dy, z], c = R.map((v) => v * (0.88 + 0.2 * hash(i * 7 + s))), z0 = zB - 0.09, z1 = zF + 0.12, q = [p(u0, 0.03, z0), p(u0, 0.03, z1), p(Math.min(1, u1), 0.012, z1), p(Math.min(1, u1), 0.012, z0)]; if (s < 0) quad(q[0], q[1], q[2], q[3], c); else quad(q[1], q[0], q[3], q[2], c); const e = [p(u0, 0, z1), p(u0, 0.03, z1), p(u0, 0.03, z0), p(u0, 0, z0)]; if (s < 0) quad(e[3], e[0], e[1], e[2], c); else quad(e[0], e[3], e[2], e[1], c); if (s > 0) quad(p(u0, 0, z1), p(Math.min(1, u1), -0.02, z1), p(Math.min(1, u1), 0.012, z1), p(u0, 0.03, z1), c); else quad(p(Math.min(1, u1), -0.02, z1), p(u0, 0, z1), p(u0, 0.03, z1), p(Math.min(1, u1), 0.012, z1), c); }
  // הקערות: משמאל אוכל, מימין מים
  const by = 0.11; box(-1.16, -0.44, -0.5, by, 0.69, 1.03, W.map((v) => v * 0.8)); // על מדף עץ נמוך: גם כשהדשא קצת משופע רואים אותן
  const bowl = (x, z, c, fill) => { m.loft([[z, by, 0.12, 0.12, x], [z, by + 0.035, 0.132, 0.132, x], [z, by + 0.085, 0.115, 0.115, x], [z, by + 0.088, 0.1, 0.1, x], [z, by + 0.055, 0.09, 0.09, x]], { n: 16, col: () => [...c, FIX] }); m.loft([[z, by + 0.05, 0.098, 0.098, x], [z, by + 0.072, 0.07, 0.07, x], [z, by + 0.076, 0.002, 0.002, x]], { n: 12, col: (u, d, p) => [...fill.map((v) => v * (0.85 + 0.3 * hash(Math.round(p[0] * 90) + Math.round(p[2] * 70)))), FIX] }); };
  bowl(-0.62, 0.86, hex('#c8433a'), hex('#8a5a30')); bowl(-0.98, 0.86, hex('#3f78b8'), hex('#9fd0e6'));
  return m.build('kennel');
}

/** o: { ctx, S, me, mat, group, looks, make(kind,…) → סוכן, guard(a), stepLeap(a, dt), turn, sound, seen, time() } */
export function createPet({ ctx, S, me, mat, group, looks, make, guard, leap, stepLeap, turn, sound, seen, time }) {
  const api = (id) => ctx.api(id), call = (id, fn, ...a) => { const s = api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; };
  const P = { own: false, look: 0, name: '', mode: 'home', food: 0, pats: 0 }, crumbs = []; let a = null, seat = null, still = 0, home = null, homeAt = -99, homeKey = '', box = null, pat = null, prompted = false, near = 0, night = false, wasFoot = true, slow = 0, eat = 0, back = false, hello = false, cool = 0, idx = -1, hidden = false;
  const geo = kennel(), box3 = animalMesh(geo, mat, 1, 'animals-kennel'); box3.visible = false; box3.count = 1; group.add(box3);
  { const g = geo.attributes, w = ATTRS.map((q) => g[q]); put4(w[0], 0, 0, 0, 0, 0.5); put4(w[1], 0, 0, 0, 0, 0); putCol(w[2], 0, 1, 1, 1, 0, 1, 1, 1, 0); for (const q of w) q.needsUpdate = true; }

  // ---------- המקום של המלונה: ליד הדלת, על קרקע ישרה, לא על שביל, כביש, חניה או מים ----------
  // הקרקע למי שעומד בגובה y: גם על במה של בית, מדרגות ומרפסת (shared/volumes.js)
  const ground = (x, z, y) => volumeFloor(x, z, y, S.ground(x, z));
  function findHome() {
    const I = call('home', 'info'); if (!I || !I.door || !I.doorIn) return null; const d = I.door, ox = d.x - I.doorIn.x, oz = d.z - I.doorIn.z, L = hyp(ox, oz) || 1, fx = ox / L, fz = oz / L, rx = -fz, rz = fx, W = api('world'), gr = (x, z) => ground(x, z, I.doorIn.y);
    const stalls = (I.stalls || []).concat(I.parking ? [I.parking] : []); let best = null;
    for (const s of [-3.4, 3.4, -4.4, 4.4, -5.6, 5.6, -7, 7, -8.5, 8.5, -10, 10, -12, 12, -14, 14]) for (const o of [0, 1, 2, 3.2, 4.6, 6.4, 8.4, 11, 14]) {
      const x = d.x + rx * s + fx * o, z = d.z + rz * s + fz * o, y = gr(x, z); let ok = Math.abs(y - gr(d.x + fx, d.z + fz)) < 3.2, top = y;
      for (const [u, v] of [[0, 0], [0.75, 0.9], [-1.25, 0.9], [0.75, -0.9], [-0.75, -0.9], [0, 1.9], [0.55, -0.45], [-0.55, -0.45], [0, -0.72]]) { if (!ok) break; const px = x + rx * u + fx * v, pz = z + rz * u + fz * v; ok = !S.onRoad(px, pz, 0.4) && !W.isWater(px, pz) && !S.inBuilding(px, pz, 0.1) && !S.inBox(px, pz, gr(px, pz), 0.12) && Math.abs(gr(px, pz) - y) < 0.27; top = Math.max(top, gr(px, pz)); }
      if (ok && stalls.some((q) => hyp(q.x - x, q.z - z) < 3.4)) ok = false; if (!ok) continue;
      const c = Math.abs(s) + o * 1.3 + (top - y) * 9; if (!best || c < best.c) best = { c, x, y: top, z, yaw: Math.atan2(fx, fz), door: d };
    }
    return best;
  }
  const at = (u, v) => { const s = Math.sin(home.yaw), c = Math.cos(home.yaw); return [home.x + c * u + s * v, home.z - s * u + c * v]; }; // u — ימינה (המקומי ‎+x), v — קדימה
  function seeHome() {
    const p = call('home', 'poi'); if (!p) { box3.visible = false; return; } const d = hyp(p.x - me.x, p.z - me.z);
    const I = d < 220 && call('home', 'info'), key = I && I.door ? I.ext + ':' + I.door.x + ':' + I.door.z : null;
    if (key && (key !== homeKey || (!home && time() - homeAt > 20))) { const h = findHome(); homeAt = time(); homeKey = key; if (!h) home = null; if (h && (!home || hyp(h.x - home.x, h.z - home.z) > 0.3)) { home = h; const M = new THREE.Matrix4().makeRotationY(h.yaw); M.setPosition(h.x, h.y, h.z); box3.setMatrixAt(0, M); box3.instanceMatrix.needsUpdate = true; if (a && P.mode === 'home') a = null; } }
    near = d;
  }

  // ---------- הכלב עצמו ----------
  function put(x, z, y) { if (!a) a = make('dog', 0, 0, 0); a.look = P.look % looks.length; a.owner = null; a.x = a.px = x; a.z = a.pz = z; a.y = a.py = a.ty = y ?? ground(x, z, me.y); a.st = 3; a.mix = 0; a.pitch = a.roll = 0; a.hop = 0; a.amp = 0; a.ex = 0; a.size = 1; seat = null; hidden = false; }
  const okStep = (x, z) => !S.inBuilding(x, z, 0.2) && !api('world').isWater(x, z);
  function behind(d) { for (let i = crumbs.length - 1; i >= 0; i--) { const c = crumbs[i]; if (hyp(c.x - me.x, c.z - me.z) > d) return c; } const q = call('player', 'position') || { heading: 0 }, x = me.x - Math.sin(q.heading) * d, z = me.z + Math.cos(q.heading) * d; return okStep(x, z) ? { x, z, y: ground(x, z, me.y) } : { x: me.x, z: me.z, y: me.y }; }
  /** צעד בכיוון: מהירות מבוקשת, הליכה או ריצה לפי המהירות */
  function go(tx, tz, sp, dt, ty) {
    const dx = tx - a.x, dz = tz - a.z, d = hyp(dx, dz); if (d < 0.02) { rest(dt, 0); return d; } const v = Math.min(sp, d / dt);
    turn(a, Math.atan2(dx, dz), dt * (v > 3 ? 12 : 8)); let nx = a.x + (dx / d) * v * dt, nz = a.z + (dz / d) * v * dt; if (!okStep(nx, nz) && ty === undefined) { nx = a.x; nz = a.z; }
    a.x = nx; a.z = nz; const g = ground(nx, nz, a.y); a.ty = ty !== undefined && Math.abs(g - ty) > 1.2 ? ty : g; a.y += (a.ty - a.y) * 0.35; const run = cl((v - 2) / 3, 0, 1);
    a.ph += dt * (8 + v * (1.6 - 0.5 * run)); a.amp += (0.1 + 0.17 * run - a.amp) * 0.2; a.mix *= 0.8; a.hp *= 0.85; a.hy *= 0.88; a.pitch = run * 0.08 * Math.sin(a.ph); a.hop = run * 0.05 * Math.max(0, Math.sin(a.ph)); a.tail = 0.1; return d;
  }
  function rest(dt, sit, look = true) {
    a.amp *= 0.8; a.hop *= 0.6; a.pitch *= 0.7; a.mix += (sit - a.mix) * Math.min(1, dt * 4); a.y += (a.ty - a.y) * 0.3;
    let hy = 0.5 * Math.sin(time() * 0.45 + 2); if (look) { let q = Math.atan2(me.x - a.x, me.z - a.z) - a.yaw; q -= Math.round(q / TAU) * TAU; if (Math.abs(q) > 1 && me.foot) a.yaw += q * dt * 2.4; hy = cl(q, -1, 1); } a.hy += (hy - a.hy) * 0.1; a.hp += (0 - a.hp) * 0.1;
  }
  function trail() {
    const l = crumbs[crumbs.length - 1]; if (l && hyp(l.x - me.x, l.z - me.z) < 0.8) return; if (l && hyp(l.x - me.x, l.z - me.z) > 30) crumbs.length = 0;
    crumbs.push({ x: me.x, z: me.z, y: me.y, in: S.inBuilding(me.x, me.z, 0) }); if (crumbs.length > 60) crumbs.shift();
  }
  function follow(dt) {
    trail(); const lim = me.foot ? 8.6 : 12.6; let d = hyp(a.x - me.x, a.z - me.z); const last = crumbs[crumbs.length - 1], shut = last && last.in; still = me.v < 0.25 ? still + dt : 0;
    if (shut) { // יוסף בתוך בניין — מחכים בחוץ, בנקודה האחרונה שלפני הדלת
      let c = null; for (let i = crumbs.length - 1; i >= 1; i--) if (crumbs[i].in && !crumbs[i - 1].in) { c = crumbs[Math.max(0, i - 2)]; break; } if (c && hyp(c.x - a.x, c.z - a.z) > 0.6 && hyp(c.x - a.x, c.z - a.z) < 60) go(c.x, c.z, 4, dt, c.y); else { a.tail = 0.06; rest(dt, 1); } return;
    }
    if (d > 55) { const c = behind(seen(me.x, me.z, 1) ? 4 : 12); put(c.x, c.z, c.y); d = hyp(a.x - me.x, a.z - me.z); }
    const p = call('player', 'position') || me, h = p.heading || 0, fx = Math.sin(h), fz = -Math.cos(h), sd = me.foot ? 1.05 : 2.2, bk = me.foot ? 0.35 : 0.8; let tx = me.x - fz * -sd - fx * bk, tz = me.z + fx * -sd - fz * bk;
    if (d < 5 && okStep(tx, tz) && Math.abs(ground(tx, tz, me.y) - me.y) < 0.8) { // ברגל ליד יוסף, משמאלו
      const q = hyp(tx - a.x, tz - a.z); if (still > 0.5 && d < 2.4 && d > 0.7) { a.tail = still < 3 || pat ? 0.2 : 0.07; rest(dt, still > 1.4 ? 1 : 0); return; }
      if (q > 0.12) go(tx, tz, cl(me.v + q * 1.8, 0.8, lim), dt); else rest(dt, 0, false); return;
    }
    // רחוק: הולכים בעקבות יוסף, כדי לא לחתוך דרך קירות
    let b = -1; for (let i = crumbs.length - 1, m = 1e9; i >= 0; i--) { const c = crumbs[i], q = hyp(c.x - a.x, c.z - a.z); if (q < m) { m = q; b = i; } } const c = crumbs[Math.min(crumbs.length - 1, b + 2)] || me; go(c.x, c.z, cl(me.v + (d - 2) * 1.6, 1.5, lim), dt, c.y);
  }

  // ---------- ברכב ----------
  function pick(vid) {
    const V = api('vehicles'), v = V.get(vid); if (!v) return null; const L = V.seats ? V.seats(vid) : [], info = call('npc', 'seats', vid) || [], used = new Set(info.filter((q) => q.by).map((q) => q.id)), sp = V.spec(v.type) || {};
    for (const id of SEATS) { const s = L.find((q) => q.id === id); if (s && !used.has(id)) return { vid, id, x: s.x, y: s.y + (sp.kind === 'boat' ? 0.42 : 0.3), z: s.z, side: s.x < 0 ? -1 : 1, w: sp.w || 1.85 }; }
    return null;
  }
  function doorAt(s) { const v = api('vehicles').get(s.vid); if (!v) return null; const c = Math.cos(v.heading), n = Math.sin(v.heading), u = s.side * (s.w / 2 + 0.55); return [v.x + c * u - n * s.z, v.z + n * u + c * s.z]; }
  function ride(dt) {
    const v = api('vehicles').get(me.vid); if (!v) return;
    if (seat && seat.vid === me.vid && seat.in) { // יושב: מסתכל החוצה מהחלון, ומחליף מושב אם נוסע צריך אותו
      if (Math.floor(time() * 2) !== Math.floor((time() - dt) * 2)) { const q = (call('npc', 'seats', me.vid) || []).find((r) => r.id === seat.id); if (q && q.by) { const n = pick(me.vid); if (n) { n.in = true; seat = n; } else { hidden = true; } } else hidden = false; }
      a.x = a.px = v.x; a.y = a.py = v.y; a.z = a.pz = v.z; a.yaw = a.pyaw = Math.PI - v.heading; a.mix = 1; a.amp = 0; a.hop = 0; a.pitch = 0; a.st = 3; a.hy += (seat.side * -0.7 * Math.max(0, Math.sin(time() * 0.23)) + 0.2 * Math.sin(time() * 0.7) - a.hy) * 0.05; a.hp += (0.06 * Math.sin(time() * 1.1) - a.hp) * 0.05; a.tail = 0.05; return;
    }
    const s = seat && seat.vid === me.vid ? seat : (seat = pick(me.vid));
    if (!s) { // אין מושב (אופניים, סוס, טרקטורון): רץ ליד. מהר מדי בשבילו — חוזר הביתה ומחכה שם
      const d = hyp(a.x - me.x, a.z - me.z); slow = me.v > 13.5 ? slow + dt : Math.max(0, slow - dt); if (slow > 2.5 || d > 70 || v.type === 'plane') { sendHome(`${P.name} חזר הביתה ומחכה לך שם`); return; } follow(dt); return;
    }
    const q = doorAt(s), d = q ? hyp(q[0] - a.x, q[1] - a.z) : 99; s.t = (s.t || 0) + dt;
    if (d < 0.5 && a.st !== 6 && !s.hop) { s.hop = true; leap(a, v.x, v.y + s.y, v.z, 0.35, 0.36); a.next = 3; }
    else if (s.hop) { if (a.st === 6) stepLeap(a, dt); if (a.st !== 6) s.in = true; }
    else if (s.t > 4 || me.v > 5 || d > 26) s.in = true; else go(q[0], q[1], 8.4, dt, v.y);
  }
  function out() { // יוסף יצא: קופץ מהדלת שלו
    const q = seat && seat.in && doorAt(seat), s = seat; seat = null; hidden = false; if (!q) return; const v = api('vehicles').get(s.vid), y = ground(q[0], q[1], me.y), wet = api('world').isWater(q[0], q[1]) || S.inBuilding(q[0], q[1], 0.1); if (wet || !v) { put(me.x + 0.8, me.z, me.y); return; }
    a.mix = 0.6; a.x = v.x; a.z = v.z; a.y = v.y + s.y; a.px = a.x; a.pz = a.z; a.py = a.y; leap(a, q[0], y, q[1], 0.3, 0.42); a.next = 3; crumbs.length = 0;
  }

  // ---------- בבית ----------
  function sendHome(msg) { P.mode = 'home'; a = null; seat = null; slow = 0; crumbs.length = 0; if (msg) call('ui', 'toast', msg, { kind: 'info' }); }
  function atHome(dt) {
    if (!home || hyp(home.x - me.x, home.z - me.z) > 130) { a = null; return; }
    if (!a) { const q = night ? at(0, -0.12) : at(0.05, 1.35); put(q[0], q[1], night ? home.y + 0.08 : undefined); a.yaw = a.pyaw = home.yaw; a.mix = 1; }
    const d = hyp(me.x - a.x, me.z - a.z), bowl = at(-0.62, 1.32);
    if (eat > 0) { const q = hyp(bowl[0] - a.x, bowl[1] - a.z); if (q > 0.14) { go(bowl[0], bowl[1], 2.6, dt); return; } eat -= dt; turn(a, home.yaw + Math.PI, dt * 6); a.amp *= 0.8; a.mix *= 0.8; a.hop = 0; a.hp += (0.95 + 0.07 * Math.sin(time() * 9) - a.hp) * 0.12; a.hy *= 0.9; a.tail = 0.18; if (eat <= 0 && back) { back = false; P.mode = 'with'; crumbs.length = 0; } return; }
    const come = me.foot && d < 9 && d > 1.7 && hyp(me.x - home.x, me.z - home.z) < 11 && !S.inBuilding(me.x, me.z, 0);
    if (come && !night) { const k = 1.4 / d; if (!hello) { hello = true; sound('bark', a, 0.4); } go(me.x + (a.x - me.x) * k, me.z + (a.z - me.z) * k, 4.5, dt); a.tail = 0.2; return; }
    if (d < 2.4 && me.foot && !night) { a.tail = 0.2; rest(dt, me.v < 0.3 ? 1 : 0); return; } if (d > 30) hello = false;
    const q = night ? at(0, -0.12) : at(0.05, 1.35), e = hyp(q[0] - a.x, q[1] - a.z); if (e > 0.15) { go(q[0], q[1], 1.5, dt, home.y + (night && e < 0.9 ? 0.08 : 0)); return; } a.ty = night ? home.y + 0.08 : ground(a.x, a.z, home.y);
    turn(a, home.yaw, dt * 4); rest(dt, 1, false); a.tail = 0.03; if (night) { a.hp += (0.7 - a.hp) * 0.1; a.hy = 0; }
  }

  // ---------- F ----------
  const patPose = (p, e, T) => { const k = e; p.hp += 0.62 * k; p.sp += 0.3 * k; p.hy -= 0.16 * k; p.hdp += 0.12 * k; p.lz += 0.16 * k; p.rz -= 0.1 * k; { const dn = (BREED[breedOf(P.look)] || [0, 0, 0, 0])[3]; p.sp += dn * k; p.hp += dn * 0.6 * k; } putHand(p, KR, k, 0.12, 0.62 - (BREED[breedOf(P.look)] || [0, 0, 0, 0])[3] * 0.8 + 0.03 * Math.sin(T * 9), -0.52 + 0.05 * Math.sin(T * 4.5), 0.2); };
  function offer() {
    if (!me.foot || me.v > 0.25 || pat || !a || a.st === 6 || cool > 0) return null; const U = api('ui'); if (U && U.isOpen && U.isOpen()) return null; if (call('player', 'action')) return null;
    const p = call('player', 'position'); if (!p) return null; const h = p.heading || 0, front = (x, z, r, w) => { const dx = x - me.x, dz = z - me.z, d = hyp(dx, dz); return d < r && (dx * Math.sin(h) - dz * Math.cos(h)) > d * w; };
    if (home && box3.visible) { const b = at(-0.75, 1.0); if (front(b[0], b[1], 1.9, 0.2)) { if (P.food < 0.4) return { text: `לתת אוכל ומים ל${P.name}`, sub: 'הקערות ליד המלונה', act: () => { P.food = 1; eat = 7; back = P.mode === 'with'; P.mode = 'home'; hello = true; sound('bark', a, 0.35); ctx.emit('pet:fed', {}); } }; if (P.mode === 'with') return { text: `להשאיר את ${P.name} בבית`, sub: 'הוא יחכה לך ליד המלונה', act: () => { P.mode = 'home'; hello = true; crumbs.length = 0; } }; return { text: `לצאת לטיול עם ${P.name}`, sub: 'ילך איתך, וישב איתך ברכב', act: () => { P.mode = 'with'; crumbs.length = 0; eat = 0; sound('bark', a, 0.4); } }; } }
    if (front(a.x, a.z, 1.9, 0.45) && still > 0.7) return P.mode === 'home' ? { text: `לצאת לטיול עם ${P.name}`, sub: 'ילך איתך, וישב איתך ברכב', act: () => { P.mode = 'with'; crumbs.length = 0; eat = 0; sound('bark', a, 0.4); } } : { text: `ללטף את ${P.name}`, sub: '', act: () => { pat = { t: 0 }; P.pats++; sound('bark', a, 0.3); call('player', 'setAction', 'custom', { pose: patPose }); ctx.emit('pet:pat', {}); } };
    return null;
  }
  function hands(dt) {
    if (cool > 0) cool -= dt; if (P.mode === 'home') still = me.v < 0.25 ? still + dt : 0;
    if (pat) { pat.t += dt; a.tail = 0.24; if (pat.t > 2.4 || me.v > 0.6 || !me.foot) { pat = null; cool = 6; call('player', 'setAction', null); } }
    const o = offer(), U = api('ui'), on = !!o && !!U && U.promptLow && U.promptLow({ keys: ['F'], text: o.text, sub: o.sub, small: true }) === true;
    if (!o && prompted && U && U.promptLow) U.promptLow(null); prompted = !!o;
    if (on && ctx.input && ctx.input.pressed('action')) { ctx.input.consume('action'); U.promptLow(null); prompted = false; o.act(); }
  }

  let tick = 0;
  function step(dt) {
    if (!P.own) { box3.visible = false; return; } if (tick++ % 20 === 0) { seeHome(); const h = ctx.clock.tod; night = h < 6.2 || h >= 20.5; } box3.visible = !!home && near < 90; P.food = Math.max(0, P.food - dt / FEED);
    if (a) { a.px = a.x; a.py = a.y; a.pz = a.z; a.pyaw = a.yaw; }
    if (P.mode === 'home') atHome(dt);
    else {
      if (!a) { const c = behind(5); put(c.x, c.z, c.y); } if (me.foot && !wasFoot) out(); wasFoot = me.foot;
      if (a.st === 6 && !(seat && !me.foot)) { stepLeap(a, dt); } else if (!me.foot) ride(dt); else if (!guard(a)) follow(dt);
    }
    if (a || home) hands(dt);
  }
  /** מיד אחרי מעבר רחוק (טעינה, מפה): לידו, או שוב ברכב */
  function jump() { crumbs.length = 0; seat = null; eat = 0; hidden = false; if (P.mode === 'with') { a = null; wasFoot = me.foot; } else if (home && hyp(home.x - me.x, home.z - me.z) > 130) a = null; }
  // ברכב: המקום מהמטריצה של הרכב אחרי שכולם זזו (כמו farm/horse_ride.js) — צמוד למושב בלי פיגור של פריים
  const M = new THREE.Matrix4(), L = new THREE.Matrix4(), RY = new THREE.Matrix4().makeRotationY(Math.PI);
  function pin(mesh) { if (idx < 0 || !seat || !seat.in) return; const o = api('vehicles').object3d(seat.vid); if (!o) return; o.updateMatrixWorld(); L.makeTranslation(seat.x, seat.y, seat.z).multiply(RY); const k = 0.86; L.scale(new THREE.Vector3(k, k, k)); M.multiplyMatrices(o.matrixWorld, L); M.toArray(mesh.instanceMatrix.array, idx * 16); mesh.instanceMatrix.needsUpdate = true; }
  return {
    step, jump, pin, agent: () => (P.own && !hidden ? a : null), drawnAt: (i) => { idx = i; }, riding: () => !!(seat && seat.in), kennel: box3,
    state: () => ({ own: P.own, look: P.look, name: P.name, mode: P.mode, food: P.food, pats: P.pats, x: a ? a.x : null, y: a ? a.y : null, z: a ? a.z : null, yaw: a ? a.yaw : 0, sit: a ? a.mix : 0, seat: seat && seat.in ? seat.id : null, hidden, home: home ? { x: home.x, y: home.y, z: home.z, yaw: home.yaw } : null }),
    adopt() { P.own = true; P.mode = 'with'; P.name = P.name || PET_NAMES[0]; P.food = 1; a = null; crumbs.length = 0; ctx.emit('pet:adopted', {}); return true; },
    dress(look, name) { if (Number.isInteger(look)) { P.look = look; if (a) a.look = look; } if (name) P.name = name; return true; },
    call() { if (!P.own) return false; P.mode = 'with'; const c = behind(16); put(c.x, c.z, c.y); wasFoot = me.foot; sound('bark', a, 0.4); return true; },
    home: () => (P.own ? (sendHome(), true) : false),
    save: () => (P.own ? { own: 1, look: P.look, name: P.name, mode: P.mode, food: +P.food.toFixed(3), pats: P.pats } : {}),
    load(s) { const o = s && s.own ? s : null; P.own = !!o; P.look = (o && Number.isInteger(o.look) && o.look) || 0; P.name = o && typeof o.name === 'string' ? o.name.slice(0, 14) : ''; P.mode = o && o.mode === 'with' ? 'with' : 'home'; P.food = (o && Number.isFinite(o.food) && cl(o.food, 0, 1)) || 0; P.pats = (o && o.pats) | 0; a = null; seat = null; hidden = false; crumbs.length = 0; eat = 0; pat = null; },
    dispose() { geo.dispose(); box3.dispose(); },
  };
}
