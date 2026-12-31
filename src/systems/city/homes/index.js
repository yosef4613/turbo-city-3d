// הבתים שקונים כדי לגור בהם (r9-homes): השלט והאורות לפי הבעלות, כנף הדלת, החניות והמזח ששומרים, השינה והבית הראשי.
// הקטלוג: shared/homes.js · הבעלות והכסף: economy.homes() · הדלת והחצר: rooms/homes.place.js · הפנים: rooms/casa_*.js.
// הבית המקורי של יוסף (home) לא משתנה: main === null אומר שהוא הבית הראשי.
import * as THREE from 'three';
import { HOMES, HOME, homeXZ, homeHeading } from '../../../shared/homes.js';
import { MOOR, showMooring } from '../../../shared/moorings.js';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { DOOR } from '../rooms/homes.place.js';

const NEAR = 110, STALL = 2.7, DOCK_R = 15;

export function withHomes(lm, { env, ctx }) {
  const call = (s, f, ...a) => { try { const q = ctx.api(s); return q && typeof q[f] === 'function' ? q[f](...a) : undefined; } catch { return undefined; } };
  const E = () => call('economy', 'homes') || null, own = (id) => { const q = E(); return !!(q && q.own(id)); };
  const reg = env.homes || new Map(), board = env.signBoard;
  let main = null, cars = {}, boats = {}, wake = 0, tick = 0, sig = null;
  const live = new Map(); // 'בית:חניה' → vid
  const toast = (t, icon = 'home', ms = 3400) => call('ui', 'toast', t, { icon, ms });

  // ---------- השלט והפנסים ----------
  function signs(force) {
    const k = HOMES.map((h) => (own(h.id) ? 1 : 0)).join(''); if (k === sig && !force) return; sig = k;
    for (const h of HOMES) { const r = reg.get(h.id); if (!r || !board) continue; const mine = own(h.id), set = (L, on) => { for (const it of L) if (it && it.hidden === on) { if (on) board.show(it); else board.hide(it); } }; set(r.sale, !mine); set(r.mine, mine); set(r.lamps, mine); }
    if (!own(main)) main = null;
  }

  // ---------- כנף הדלת: רשת אחת, של הבית הקרוב ----------
  let leaf = null, leafOf = null; const geos = new Map();
  function door(p) {
    let b = null, bd = 70; for (const h of HOMES) { const r = reg.get(h.id); if (!r) continue; const d = Math.hypot(h.door.wx - p.x, h.door.wz - p.z); if (d < bd) { bd = d; b = h; } }
    if (!b) { if (leaf) leaf.visible = false; leafOf = null; return; }
    if (leafOf !== b.id) {
      if (!geos.has(b.id)) { // הציר בראשית, הכנף לאורך ‎+x, החוץ ל-‎+z
        const g = new Geo(256), W = DOOR.w, H = DOOR.h, P = [K.PLAIN, 0, 3, 0], c = col(b.wood), l = col(b.wood).map((v) => Math.min(1, v * 1.22)); g.box(W / 2, 0, 0, W, 0.06, H, 0, c, P); for (const [y, h] of [[0.18, 0.8], [1.12, 0.92]]) for (const s of [-1, 1]) g.box(W / 2, y, s * 0.032, W - 0.3, 0.016, h, 0, l, P); for (const s of [-1, 1]) { g.box(W - 0.12, 0.98, s * 0.06, 0.05, 0.06, 0.16, 0, col('#d9b45a'), P); g.box(W - 0.19, 1.06, s * 0.085, 0.15, 0.025, 0.03, 0, col('#d9b45a'), P); }
        const q = g.build(); q.computeBoundingSphere(); geos.set(b.id, q);
      }
      if (!leaf) { leaf = new THREE.Mesh(geos.get(b.id), env.mats.facade); leaf.name = 'home-door'; leaf.castShadow = leaf.receiveShadow = false; leaf.userData.shadow = false; leaf.userData.tcShadowSet = true; call('render', 'add', leaf); }
      leaf.geometry = geos.get(b.id); leafOf = b.id;
    }
    const r = reg.get(b.id), a = r.door.wd ? r.door.wd.amount || 0 : 0, e = a * a * (3 - 2 * a), q = homeXZ(b, -DOOR.w / 2, DOOR.o + (b.out || 0));
    leaf.visible = !b.tower; leaf.position.set(q[0], r.y, q[1]); leaf.rotation.y = Math.atan2(b.door.nx, b.door.nz) - e * 1.7;
  }

  // ---------- החניות: מה שחנה כאן נשמר, וחוזר גם אחרי טעינה ----------
  const stall = (h, i) => { const s = h.stalls[i], q = homeXZ(h, s[0], s[1]); return { x: q[0], z: q[1], heading: (homeHeading(h) + s[2] + Math.PI * 2) % (Math.PI * 2) }; };
  const V = () => ctx.api('vehicles');
  const mineCars = new Set(); // רכבים שיוסף נהג בהם
  ctx.on('player:enter-vehicle', (e) => { if (e && e.vid) mineCars.add(e.vid); });
  const kindOf = (v) => { const s = V().spec(v.type); return s ? s.kind : null; };
  const isCar = (v) => { const k = kindOf(v); return k !== 'boat' && k !== 'air' && k !== 'heli' && k !== 'plane'; };
  function park(h, p) {
    const L = cars[h.id] || (cars[h.id] = []), my = call('player', 'vehicle');
    h.stalls.forEach((_, i) => {
      const at = stall(h, i), key = h.id + ':' + i, vid = live.get(key), v = vid && V().get(vid);
      if (v) { if (Math.hypot(v.x - at.x, v.z - at.z) > 5) { live.delete(key); L[i] = null; } else if (v.driver === 'none' && L[i]) L[i].damage = v.damage; return; }
      live.delete(key);
      const id0 = V().nearest(at.x, at.z, STALL, (q) => q.driver === 'none' && isCar(q)), here = id0 && V().get(id0);
      if (here) { // רכב שיוסף השאיר כאן, או הרכב שכבר היה רשום (נטען עם השחקן)
        const id = id0, o = call('economy', 'ownedId', id); if (id === my || !(o || mineCars.has(id) || (L[i] && L[i].type === here.type))) return;
        const fresh = !L[i]; L[i] = { ...V().saveState(id), own: o || undefined }; live.set(key, id); if (fresh) toast(`הרכב חונה אצלך ב${h.name}, ויחכה לך כאן`, 'car'); return;
      }
      const c = L[i]; if (!c || Math.hypot(p.x - at.x, p.z - at.z) < 6) return;
      let id = null;
      if (c.own) { const o = (call('economy', 'ownedVehicles') || []).find((q) => q.id === c.own); if (!o) { L[i] = null; return; } if (o.vid && V().get(o.vid) && (o.vid === my || Math.hypot(V().get(o.vid).x - p.x, V().get(o.vid).z - p.z) < 60)) { L[i] = null; return; } id = call('economy', 'takeVehicle', c.own); if (id) V().teleport(id, at); } else {
        id = V().spawn(c.type, at, { driver: 'none', color: c.color || undefined, livery: c.livery || undefined, plate: c.plate || undefined, custom: c.custom || undefined }); if (id) { mineCars.add(id); if (c.damage > 0 && V().setDamage) V().setDamage(id, Math.min(0.85, c.damage)); }
      }
      if (id) live.set(key, id);
    });
  }

  // ---------- המזח: הסירה הקשורה היא שלך. מי שחוזר עם סירה אחרת — היא נשארת כאן ----------
  const slotOf = (h) => (h.dock ? MOOR.get(h.dock) : null), poseOf = (s) => ({ x: s.x, z: s.z, heading: s.h });
  function harbor(h) {
    const s = slotOf(h), c = boats[h.id]; if (!s || !c) return;
    const key = h.id + ':dock', vid = live.get(key), v = vid && V().get(vid);
    if (v) { if (s.on) showMooring(s.id, false); if (!V().moored(vid) && Math.hypot(v.x - s.x, v.z - s.z) > DOCK_R + 6) { live.delete(key); boats[h.id] = { ...c, out: true }; } return; }
    if (c.out) return; // יצאה להפלגה
    if (!V().boatGeo(c.type, c.custom)) return; // נבנית ב-Worker
    const id = V().spawn(c.type, poseOf(s), { driver: 'none', color: c.color || undefined, custom: c.custom || undefined }); if (!id) return;
    showMooring(s.id, false); V().moor(id, poseOf(s)); live.set(key, id);
  }
  ctx.on('player:exit-vehicle', (e) => {
    const v = e && e.vid && V() && V().get(e.vid); if (!v || kindOf(v) !== 'boat') return;
    for (const h of HOMES) { if (!own(h.id)) continue; const s = slotOf(h); if (!s || Math.hypot(v.x - s.x, v.z - s.z) > DOCK_R) continue;
      if (s.on) showMooring(s.id, false); const old = live.get(h.id + ':dock'); if (old && old !== e.vid && V().get(old)) V().despawn(old);
      V().moor(e.vid, poseOf(s)); const st = V().saveState(e.vid); boats[h.id] = { type: st.type, color: st.color, custom: st.custom || undefined }; live.set(h.id + ':dock', e.vid); toast(`הסירה קשורה במזח של ${h.name}, ותחכה לך כאן`, 'anchor'); return; }
  });

  // ---------- בחצר: מנגל, ג'קוזי, חטיבת עצים. רשת קטנה אחת (להבות / בועות / שבבים), רק בזמן הפעולה ----------
  const YARD = {
    grill: { r: 1.9, h: 0.95, dx: -0.35, text: 'להדליק את המנגל', sec: 24, say: 'הגחלים לוחשות. עוד כמה דקות, והכול מוכן', end: 'האוכל מוכן! ריח של מנגל בכל הרחוב' },
    tub: { r: 2.1, h: 0.86, text: "להפעיל את הג'קוזי", sec: 30, say: 'המים חמים, והבועות עולות', end: null },
    chop: { r: 1.6, h: 0.55, text: 'לחטוב עצים לאח', sec: 5, say: 'טראח! עוד בול עץ לאח', end: 'הערימה גדלה. האח תדלק כל הלילה' },
  };
  let acted = false, fx = null, fxT = 0, fxK = null, hint = ''; const fxGeo = {};
  const prompt = (h) => { const k = h ? h.text : ''; if (k === hint) return; hint = k; call('ui', 'prompt', h || null); };
  function fxGeometry(k) {
    if (fxGeo[k]) return fxGeo[k]; const g = new Geo(512), L = [K.LAMP, 0, 3, 0], P = [K.PLAIN, 0, 3, 0];
    if (k === 'grill') for (let i = 0; i < 9; i++) { const x = -0.3 + (i % 5) * 0.15, z = i < 5 ? -0.1 : 0.12; g.cyl(x, 0, z, 0.06, 0.01, 0.16 + ((i * 7) % 4) * 0.05, 5, col(i % 2 ? '#ff8a2a' : '#ffb347'), L); }
    else if (k === 'tub') for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt(i / 22) * 0.78; g.cyl(Math.cos(a) * r, 0, Math.sin(a) * r, 0.05, 0.07, 0.05, 6, col('#f2feff'), L); }
    else for (let i = 0; i < 10; i++) { const a = i * 2.4; g.box(Math.cos(a) * 0.3, 0.05 + (i % 3) * 0.12, Math.sin(a) * 0.3, 0.1, 0.05, 0.03, a, col(i % 2 ? '#e0bd88' : '#c08a4e'), P); }
    const q = g.build(); q.computeBoundingSphere(); return (fxGeo[k] = q);
  }
  function stopFx() { if (fx) fx.visible = false; if (acted) call('player', 'setAction', null); acted = false; fxK = null; }
  function yardActs(p, dt) {
    if (fxK && Math.abs(fx.position.x - p.x) + Math.abs(fx.position.z - p.z) > (fxK === 'chop' ? 6 : 90)) stopFx();
    if (fxK) { fxT -= dt; const s = 1 + Math.sin(fxT * 9) * 0.22; fx.scale.set(1, fxK === 'tub' ? 1 + Math.abs(s - 1) * 6 : s, 1); fx.rotation.y += fxK === 'tub' ? dt * 0.7 : 0; if (fxT <= 0) { const e = YARD[fxK].end; stopFx(); if (e) toast(e); } }
    let b = null, bh = null; if (call('player', 'mode') === 'foot' && lm.rooms && lm.rooms.state() === 'out' && call('player', 'controlEnabled') !== false) for (const h of HOMES) { if (!h.outside || Math.abs(h.door.wx - p.x) > 30 || Math.abs(h.door.wz - p.z) > 30 || !own(h.id)) continue; for (const a of h.outside) { const q = homeXZ(h, a.x, a.z); if (Math.hypot(q[0] - p.x, q[1] - p.z) < YARD[a.k].r) { b = a; bh = h; } } }
    if (!b || fxK) { prompt(null); return; }
    const Y = YARD[b.k]; prompt({ keys: ['F'], text: Y.text }); const I = ctx.input; if (!I || !I.pressed('action')) return; I.consume('action'); prompt(null);
    const q = homeXZ(bh, b.x + (Y.dx || 0), b.z), base = bh.lot != null ? reg.get(bh.id).y : env.H(...homeXZ(bh, b.x, b.z)); if (!fx) { fx = new THREE.Mesh(fxGeometry(b.k), env.mats.facade); fx.name = 'home-yard-fx'; fx.castShadow = fx.receiveShadow = false; fx.userData.shadow = false; fx.userData.tcShadowSet = true; call('render', 'add', fx); }
    fx.geometry = fxGeometry(b.k); fx.position.set(q[0], base + Y.h, q[1]); fx.rotation.y = Math.atan2(bh.door.nx, bh.door.nz); fx.visible = true; fxK = b.k; fxT = Y.sec; if (b.k === 'chop' && !call('missions', 'active')) { acted = true; call('player', 'setAction', 'work'); } call('audio', 'play', b.k === 'chop' ? 'step' : 'ding', { volume: 0.4 }); toast(Y.say); ctx.emit('homes:yard', { id: bh.id, act: b.k });
  }

  // ---------- לישון, לשמור, הבית הראשי ----------
  const api = {
    list: () => HOMES.map((h) => ({ id: h.id, name: h.name, owned: own(h.id), main: main === h.id, ...stall(h, 0), door: { x: homeXZ(h, 0, 2)[0], z: homeXZ(h, 0, 2)[1] } })),
    own, main: () => main,
    /** הבית הראשי: id, או null — הבית המקורי של יוסף */
    setMain(id) { if (id && !own(id)) return false; main = id || null; ctx.emit('homes:main', { id: main }); return true; },
    sleepOptions: () => call('home', 'sleepOptions') || [],
    /** השינה עצמה — אותו מנגנון של הבית המקורי: מרווחי הזמן, השבת, משימות לילה והשמירה */
    sleep: (what) => call('home', 'sleepFor', what),
    /** לקנות / למכור: {ok, reason} / כמה חזר */
    buy: (id) => { const q = E(); return q ? q.buy(id) : { ok: false, reason: 'הבנק סגור כרגע' }; },
    sell(id) { const q = E(), n = q ? q.sell(id) : 0; if (n) { delete cars[id]; delete boats[id]; for (const k of [...live.keys()]) if (k.startsWith(id + ':')) live.delete(k); if (main === id) main = null; signs(); } return n; },
    /** הרכב הזה (מזהה מ-economy) חונה באחד הבתים? home/house8 לא לוקח אותו משם */
    holds: (carId) => HOMES.some((h) => own(h.id) && (cars[h.id] || []).some((c) => c && c.own === carId)),
    parked: (id) => (cars[id] || []).filter(Boolean).map((c) => ({ ...c })), boat: (id) => boats[id] || null, stall: (id, i = 0) => (HOME.has(id) ? stall(HOME.get(id), i) : null),
    /** קמים בבית הראשי (אחרי טעינה) */
    wakeUp() { const h = HOME.get(main), R = lm.rooms; if (!h || !own(main) || !R || R.state() !== 'out') return false; R.enter(main, { force: true, room: h.wake.room, at: h.wake.at, yaw: h.wake.yaw, storey: h.wake.storey, sub: 'בוקר טוב…' }); return true; },
    save: () => ({ main, cars, boats: Object.fromEntries(Object.entries(boats).filter(([, b]) => b && !b.out)) }),
    load(s) { const o = s && typeof s === 'object' ? s : {}; main = typeof o.main === 'string' && HOME.has(o.main) ? o.main : null; cars = o.cars && typeof o.cars === 'object' ? JSON.parse(JSON.stringify(o.cars)) : {}; boats = o.boats && typeof o.boats === 'object' ? JSON.parse(JSON.stringify(o.boats)) : {}; live.clear(); mineCars.clear(); sig = null; },
    outside: (id) => (HOME.get(id) || {}).outside || [],
    debug: () => ({ live: [...live], cars, boats, leaf: leafOf, sig }),
  };
  ctx.on('homes:bought', () => signs()); ctx.on('homes:sold', () => signs()); ctx.on('homes:loaded', () => { sig = null; });
  ctx.on('core:loaded', () => { sig = null; wake = main ? 40 : 0; }); // הבעלות נטענת ב-economy; מחכים שהכול יתיישב
  const ps = lm.step, _p = {};
  lm.step = function (dt) {
    if (ps) ps.call(lm, dt);
    const Pl = ctx.api('player'), p = Pl && (Pl.positionInto ? Pl.positionInto(_p) : Pl.position && Pl.position()); if (!p) return;
    try {
      // טעינה ברגל, בלי משימה: קמים בבית הראשי. מי ששמר בנסיעה או באמצע משימה — ממשיך משם
      if (wake > 0 && --wake === 0 && own(main) && call('player', 'mode') === 'foot' && !call('missions', 'active')) api.wakeUp();
      if (leafOf || tick % 10 === 0) door(p); // רחוק מכל בית: חיפוש פעם ב-10 צעדים (הדלת מופיעה מ-70 מ')
      yardActs(p, dt);
      if (tick++ % 30) return;
      if (sig === null || tick % 120 === 1) signs();
      for (const h of HOMES) { if (!own(h.id) || Math.abs(h.door.wx - p.x) > NEAR || Math.abs(h.door.wz - p.z) > NEAR) continue; park(h, p); harbor(h); }
    } catch (e) { if (!api.err) { api.err = String(e && e.stack); ctx.warn('בתים: ' + (e && e.message)); } }
  };
  lm.homes = api;
  return api;
}
