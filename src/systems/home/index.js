// מערכת הבית (home) — שני בתים בראש הגבעה:
//   · בית השכן — דגם 7: n7/* ונתונים ב-data/home/n7_*.nv. מבקרים בו, בלי שינה ושמירה. POI ‏neighbor_home.
//   · בית השחקן — בית נפרד במגרש הסמוך (house8/*, data/home/house8.json): 8 רמות חוץ + 8 רמות פנים, מוסך 1→12, שינה ושמירה,
//     "הבית שלי" במפה, ב-GPS ובטלפון (POI ‏player_home).
// נכנסים ויוצאים בהליכה דרך הדלתות, בלי כפתור (core/walkdoor.js). הפנים נבנה ב-Worker כשמתקרבים (core/interior_loader.js) ונשאר בזיכרון.
import * as THREE from 'three';
import { createHomeMaterial, createGlassMaterial, HOME_UNIFORMS, nightFactor } from './material.js';
import { createHouse8 } from './house8/index.js';
import { createNeighbor } from './n7/index.js';
import { createActionMarks } from '../../shared/interior_surf.js';
import { INSIDE, insideFrame, lightYosef } from './inside.js';

const round = (v) => Math.round(v * 100) / 100;

export default function create() {
  let ctx = null, mat = null, glassMat = null, ready = false, house8 = null, N = null;
  let prompt = null, promptT = 0;
  const api = (id) => (ctx ? ctx.api(id) : null);
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };

  function say(text, icon = 'home', ms = 2600) {
    if (prompt === text && promptT > 0) return;
    prompt = text; promptT = 4;
    call('ui', 'toast', text, { icon, ms });
  }
  // הנחיה קבועה וגדולה (ui.prompt); בלי ui.prompt (ui בגיבוי) — הודעה רגילה
  function setHint(o) {
    const s = api('ui');
    if (s && typeof s.prompt === 'function') { try { s.prompt(o); } catch (e) { /* ui בגיבוי */ } } else if (o) say((o.keys || []).join(' / ') + ' — ' + o.text, 'home', 2600);
  }

  function sleep(hour = 7) {
    if (!ready) return false;
    { const why = call('missions', 'noSleep'); if (why) { say(why, 'bed', 3600); return false; } }
    const t = call('core', 'time') || ctx.clock;
    // ישנים עד הבוקר: אם השעה כבר עברה — זה מחר
    const day = t && Number.isFinite(t.day) ? t.day : null;
    const next = day != null && t && Number.isFinite(t.tod) && t.tod >= hour ? day + 1 : day;
    if (next != null) call('core', 'setTime', hour, next); else call('core', 'setTime', hour);
    const saved = call('core', 'save', 'auto');
    ctx.emit('home:slept', { from: t && Number.isFinite(t.tod) ? round(t.tod) : null, to: hour, saved: !!saved });
    say('לילה טוב… בוקר טוב! השעה ‎07:00 — המשחק נשמר', 'bed', 3600);
    return true;
  }
  function saveHere() { const ok = !!call('core', 'save', 'auto'); if (ok) say('המשחק נשמר', 'save', 2000); return ok; }

  // המצלמה מבחוץ: כמה רחוק אפשר ללכת מ-o בכיוון d לפני קיר של בית השחקן (null — אין קיר). בית השכן — דרך shared/volumes.js
  function camHit(o, d, far) {
    if (!ready || !house8 || house8.isInside() || N.inside() || !house8.solidNear(o.x, o.z)) return null;
    for (let t = 0.3; t < far; t += 0.15) if (house8.solidAt(o.x + d.x * t, o.z + d.z * t)) return Math.max(0.3, t - 0.15);
    return null;
  }

  function compileNow() {
    const r = call('render', 'renderer'), sc = call('render', 'scene'), cam = call('render', 'camera'), group = N.group();
    if (!r || !sc || !cam) return;
    // קומפילציה מראש של כל התוכניות — אין "גמגום" בכניסה: חומר הפנים של בית השחקן, הזכוכית וסימוני הפעולות, ושני החומרים של בית השכן —
    // עם אותם מאפיינים כמו הרשתות האמיתיות
    const probe = new THREE.Group(), IN = INSIDE(), geos = [];
    const add = (m, A) => { const g = new THREE.PlaneGeometry(0.01, 0.01); for (const [k, a, n, z] of A) g.setAttribute(k, new THREE.BufferAttribute(a, n, z)); geos.push(g); probe.add(new THREE.Mesh(g, m)); };
    add(IN.mat, [['color', new Uint16Array(12), 3, true], ['aPar', new Float32Array(16), 4], ['aFac', new Float32Array(8), 2]]);
    add(IN.glass, [['color', new Float32Array(16), 4]]);
    for (const m of N.probe()) add(m, [['aCol', new Uint8Array(16), 4, true], ['aUv', new Int16Array(8), 2], ['aS', new Uint8Array(16), 4], ['aL', new Uint8Array(16), 4, true]]);
    const mk = createActionMarks([{ x: 0, y: 0, z: 0 }]); probe.add(mk.mesh);
    const unprobe = () => { group.remove(probe); for (const g of geos) g.dispose(); mk.dispose(); };
    probe.position.set(0, -50, 0); group.add(probe);
    const L = N.meshes(), vis = L.map((m) => m.visible); for (const m of L) m.visible = true;
    try { if (typeof r.compileAsync === 'function') r.compileAsync(group, cam, sc).catch(() => {}).finally(unprobe); else { r.compile(sc, cam); unprobe(); } } catch (e) { unprobe(); }
    L.forEach((m, i) => { m.visible = vis[i]; });
  }

  return {
    id: 'home', needs: ['player'],
    async init(c) {
      ctx = c;
      const [cfg, farText, c8] = await Promise.all([ctx.data.json('home/home.json'), ctx.data.text('home/n7_far.nv'), ctx.data.json('home/house8.json')]);
      if (!cfg || !farText) throw new Error('חסרים נתוני הבית (data/home)');
      mat = createHomeMaterial(); glassMat = createGlassMaterial();
      N = createNeighbor({ ctx, api, call, say, setHint, mat });
      await N.init(cfg, farText);
      api('render').add(N.group());
      // בית השחקן (במגרש הסמוך) — אותו חומר, בנייה ונתונים נפרדים
      if (c8) {
        house8 = createHouse8({ ctx, api, call, hint: setHint, say });
        await house8.init(c8, mat, glassMat);
        api('render').add(house8.group());
        ctx.on('ui:choice', (e) => { if (house8) house8.onChoice(e); });
      }
      compileNow();
      ctx.on('core:system-fallback', (e) => { if (e && e.id === 'render' && N) { const r = api('render'); if (r) { r.add(N.group()); if (house8) r.add(house8.group()); } } });
      ready = true;
      const hp = house8 ? house8.poi() : null, np = N.api.poi();
      ctx.emit('home:ready', { poi: hp ? hp.id : N.poiId, x: hp ? hp.x : np.door.x, z: hp ? hp.z : np.door.z, neighbor: N.poiId });
    },
    update(dt) {
      if (!ready) return;
      if (promptT > 0) { promptT -= dt; if (promptT <= 0) prompt = null; }
      if (N.busy()) return; // מסך המעבר
      if (!N.inside() && house8) { house8.update(dt, ctx.input, false); if (house8.peeking() || house8.isInside() || house8.busy()) return; }
      N.update(dt);
    },
    frame(alpha, real) {
      if (!ready) return;
      const nf = nightFactor(ctx.clock ? ctx.clock.tod : 12);
      HOME_UNIFORMS.uNight.value = nf;
      HOME_UNIFORMS.uWindowGlow.value = 0.08 + 0.92 * nf;
      const pk8 = house8 ? house8.peeking() : null, in8 = !!(house8 && (house8.isInside() || (pk8 && pk8.kind === 'int')));
      HOME_UNIFORMS.uInterior.value = in8 ? 0.95 + 0.45 * nf : 0;
      if (in8) { insideFrame(nf, real || 1 / 60); if (house8) house8.mine.days.dim(INSIDE().u); lightYosef(call('render', 'scene'), nf); }
      if (house8 && !N.inside()) house8.frame(real);
      N.frame(nf, real);
    },
    save() { return { inside: false, house8: house8 ? house8.save() : null }; },
    load(s) { if (s && s.house8 && house8) house8.load(s.house8); else if (house8) { house8.life.load(null); house8.mine.load(null); } },
    snapshot() {
      const st = N ? N.walker() : null, s = N ? N.stats() : null;
      return {
        ready, inside: !!(N && N.inside()), lod: N ? N.lod() : null, poi: N ? N.api.poi() : null, base: N && N.api.info() ? N.api.info().base : null, tris: { ...s },
        house8: house8 ? { ...house8.levels(), lod: house8.lod(), peek: house8.peeking(), stats: house8.stats() } : null,
        walker: st ? { x: round(st.x), z: round(st.z), h: round(st.h), yaw: round(st.yaw) } : null,
      };
    },
    dispose() {
      setHint(null);
      const r = api('render');
      if (N) { if (r && N.group()) r.remove(N.group()); N.dispose(); N = null; }
      if (house8) { if (r && house8.group()) r.remove(house8.group()); house8.dispose(); house8 = null; }
      if (mat) mat.dispose(); if (glassMat) glassMat.dispose();
      ready = false;
    },
    api: {
      // ה-POI של בית השחקן ("הבית שלי"): {id:'player_home', kind, name, x, z, heading, radius, door}
      poi: () => (house8 ? house8.poi() : null),
      // שני הבתים: בית השחקן ובית השכן
      pois: () => [house8 ? house8.poi() : null, N ? N.api.poi() : null].filter(Boolean),
      // מידע על בית השחקן: מרכז, הבסיס, הדלת, החניות, הרמות (ext — חוץ, int — פנים)
      info: () => (ready && house8 ? { ...house8.info(), inside: N.inside() || house8.isInside() } : null),
      inside: () => !!(N && N.inside()) || !!(house8 && house8.isInside()),
      // הכניסה לבית השחקן (הפנים נבנה עכשיו, ברמת הפנים שנקנתה); לבית השכן — neighbor.enter()
      enter: () => (house8 && !N.inside() && !N.busy() ? house8.enter() : false),
      exit: (o) => (N && N.inside() ? N.api.exit(o) : house8 ? house8.exit(o) : false),
      // r3-interior-cam: מצב מצלמת הפנים (לבדיקות) — בבית השכן או בבית השחקן
      view: () => (N && N.view() ? N.view().debug() : house8 && house8.view ? house8.view() : null),
      viewTestHide: (on) => { if (N && N.view()) { N.view().testHide(on); return true; } return !!(house8 && house8.viewTestHide && house8.viewTestHide(on)); },
      viewSettle: (sec) => (house8 && house8.isInside() ? house8.viewSettle(sec) : null), viewOcc: () => (house8 ? house8.viewOcc() : null), rooms: () => (house8 ? house8.rooms() : null), // לסריקת המצלמה (tests/home/cam_scan.mjs)
      // לישון עד השעה hour (ברירת מחדל 07:00) ולשמור
      sleep: (hour = 7) => sleep(hour),
      saveHere: () => saveHere(),
      nearDoor: () => (house8 ? house8.nearDoor() : false),
      sill: () => (house8 ? house8.sill() : null),
      // משולשים וקריאות ציור (לבדיקות ביצועים): בית השחקן + בית השכן
      stats: () => {
        const h8 = house8 ? house8.stats() : { far: 0, near: 0, calls: 0 }, s = N ? N.stats() : { far: 0, near: 0, interior: 0 };
        return { far: h8.far, near: h8.near, interior: house8 && house8.isInside() ? h8.interior : s.interior, calls: h8.calls, neighbor: { ...s, calls: N ? N.calls() : 0 } };
      },
      // לבדיקות: הזזת ההולך בפנים — בבית השחקן: קואורדינטות עולם וקומה (מספר); בבית השכן: מקומי ו-'basement'/'ground'
      walkTo: (x, z, yaw, level) => (house8 && house8.isInside() ? house8.walkTo(x, z, yaw, level) : N ? N.walkTo(x, z, yaw, level) : false),
      // ---- בית השחקן: רמות, קנייה, הצצה (מעבר לחוזה) ----
      levels: () => (house8 ? house8.levels() : null),
      levelsList: () => (house8 ? house8.levelsList() : []),
      canBuy: (kind) => (house8 ? house8.canBuy(kind) : { ok: false, reason: 'הבית לא מוכן' }),
      buyLevel: (kind) => (house8 ? house8.buy(kind) : false),
      holdDoor: (why) => { if (house8 && house8.holdDoor) house8.holdDoor(why); }, // הדלת סגורה בחצי השנייה הקרובה (קוראים בכל צעד)
      grant: (kind, level) => (house8 ? house8.grant(kind, level) : false), // בלי תשלום, רק כלפי מעלה (הסיפור)
      myStuff: () => (house8 ? house8.mine.stuff() : []), // בטלפון, ב"הדברים שלי"
      mine: () => (house8 ? house8.mine : null), frames: () => (house8 ? house8.frames() : null), frameNames: () => (house8 ? house8.frameNames() : []), cupPlaces: () => (house8 ? house8.cupPlaces() : null), // התמונות והגביעים (goals/walls.js, shelf.js)
      fishWall: () => (house8 ? house8.fishWall() : null), // קיר שיאי הדיג (fishing/life/trophy.js)
      peek: (kind, n) => (house8 ? house8.peek(kind, n) : false),
      endPeek: () => (house8 ? house8.endPeek() : false),
      peeking: () => (house8 ? house8.peeking() : null),
      sleepFor: (id) => (house8 ? house8.sleepFor(id) : false),
      sleepOptions: () => (house8 ? house8.sleepOptions() : []),
      parkedCars: () => (house8 ? house8.parkedCars() : []),
      syncCars: () => (house8 ? house8.syncCars() : false),
      // לבדיקות ולצילומים: קביעת הרמות בלי תשלום
      camHit,
      padInfo: () => (house8 ? house8.padInfo() : null), // r5-fly: המנחת של הבית (רמות 7–8), או null
      padClear: (on) => (house8 ? house8.padClear(on) : null), // המנחת: לפנות את המסוק החונה (משימות)
      setLevels: (e, i) => (house8 ? (house8.setLevels(e, i), true) : false),
      interior: () => (house8 ? house8.interior() : null),
      goToAction: (k) => (house8 ? house8.goToAction(k) : null),
      doing: () => (house8 ? house8.doing() : null),
      lifeSpot: (k) => { const s = house8 && house8.life.spot(k); return s ? { ...house8.toWorld(s.x, s.z), y: house8.Y0() + s.y + s.h } : null; },
      life: () => (house8 ? house8.life.info() : null), pantry: () => (house8 ? house8.life.pantry : null), guests: () => (house8 ? house8.life.guests : null), lifeMenu: () => (house8 ? house8.life.decoMenu() : null), setDeco: (d) => (house8 ? house8.life.setDeco(d) : null), cook: (id) => (house8 ? house8.life.cook(id) : false), // המטבח (home/life)
      stairsTest: (f) => (house8 ? house8.stairsTest(f) : false),
      // ההולך בפנים (בית השחקן): מצב בעולם (קומה, מיקום, גובה, כיוון, "מטפס במדרגות") ו-free(X, Z, f) — לחסימה. null בחוץ / בבית השכן
      walker: () => (house8 ? house8.walker() : null),
      // ---- בית השכן (הבית של יוסף) — ביקור בלבד: poi, info, enter(i), exit({door}), nearDoor, sill(i), exits, stats, parts, map ----
      get neighbor() { return N ? N.api : null; },
    },
  };
}
