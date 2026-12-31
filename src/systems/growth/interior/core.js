// מוסך טורבו גדל — מנוע הפנים המשותף (בקשת הבעלים: "למוסך שזה המרכז של המשחק חייב לכל רמה עיצוב פנים מדויק מאוד").
// כמו הטרמינל והבית: נכנסים ויוצאים בהליכה, דרך כל אחד מהפתחים (place.gates; core/walkdoor.js), בלי כפתור. F ליד המוסך פותח את תפריט
// המוסך (ui/places.js) — גם ברכב; וברכב אפשר גם לנסוע לאט אל תוך שער גדול (driveIn). מסך מעבר קצר, ובפנים — הליכה במבט עיניים
// (חצים/WASD, Shift ריצה, עכבר) עם התנגשות בקירות (קטעים עם עובי) וברהיטים (מלבנים). הפנים נבנה בצעדים (core/interior_loader.js):
// מתחיל ברקע כשמתקרבים, מסתיים מאחורי מסך המעבר, וביציאה נשאר בזיכרון לכניסה הבאה (טוען אחד לכל מקום);
// בפנים מציירים רק את שכבת המוסך (render.setInterior(GARAGE_LAYER)); השחקן נשאר ליד הדלת מבחוץ בלי שליטה, והמצלמה שלנו.
//
// כל מקום (place): 'old' — המוסך הישן (שלב 1: הסדנה של זאב; משלב 2: האולם המורחב לפי GHALL), 'branch' — תחנת החילוץ (שלב 3+),
// 'compound' — המתחם (שלב 4) / המטה (שלב 5). כל שלב נבנה בקובץ משלו: interior/stageN.js — export function* build(K) (yield בין חלק לחלק; גם async עובד) →
//   { colliders: {segs:[[ax,az,bx,bz,t,y0?,y1?]…], boxes:[{x,z,hw,hd,y0?,y1?}…]}, bounds:[x0,z0,x1,z1], spawn:{x,z,yaw,y?}, actions:[{id,x,z,y?,r,text,run}] (היציאה — לא פעולה: הולכים דרך הפתח),
//   groundAt?(x,z,y) → גובה הרצפה או null (קומות, מדרגות — הפרש עד 0.45 מ' בצעד; מעלית — פעולה עם moveTo), title }
// מערכת הצירים המקומית (לכל הבונים): x לאורך החזית — באותו כיוון כמו u של מסגרת החוץ (frames.js; כשהחזית צפונה: מזרחה). שימו לב: כשעומדים בפנים ומסתכלים פנימה, x חיובי בצד שמאל, z פנימה אל עומק הבניין, y למעלה מרצפת הכניסה.
// ‏K (ערכת הכלים — interior/kit.js): box/cyl/beam/plane/sign/floorText/light/wall/car/lift/mechanic/person… + col.seg/col.box.
import * as THREE from 'three';
import { createKit } from './kit.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { createActionMarks } from '../../../shared/interior_surf.js';
import { seeThrough } from '../../../shared/see_through.js';
import { walkDoor, arrive, policeShut } from '../../../core/walkdoor.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorLoader, settled, enterSay } from '../../../core/interior_loader.js';

export const GARAGE_LAYER = 8;
const IN_GAP = 0.7; // קו הסף מבפנים: מ' מהקיר (ההולך נעצר ב-0.27)
const R = 0.27, CS = 6;
const WARM = new THREE.Color(1, 0.9, 0.78);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dayOf = (tod) => Math.min(ss(5.2, 6.8, tod), 1 - ss(18.3, 19.8, tod));

// הבונים: נטענים לפי הצורך (כל אחד בקובץ משלו; קובץ שעוד לא קיים — "הפנים בבנייה")
const MODS = import.meta.glob('./stage[1-9].js');
const BUILDERS = {};
for (let n = 1; n <= 5; n++) { const f = MODS['./stage' + n + '.js']; if (f) BUILDERS[n] = f; }

const MIN_SHOW = 450; // מ"ש: מסך המעבר לא מהבהב גם כשהפנים כבר מוכן
const OV = { row: ['תיקונים', 'שדרוגים', 'צבע', 'חילוץ'], icon: '🔧', bg: 'radial-gradient(ellipse at 50% 40%,#173a52 0%,#0b1d2b 60%,#060f17 100%)' };

// groundAt(x, z, y) → גובה הרצפה (קומות, מדרגות, רמפות) או null (אין רצפה — חסום). בלי groundAt — רצפה אחת ב-0.
// מכשולים עם y0/y1 (seg[5], seg[6] / box.y0, box.y1) חוסמים רק כשההולך בטווח הגובה שלהם (רב־קומתיות).
function createWalker(col, bounds, groundAt) {
  const st = { x: 0, z: 0, y: 0, yaw: 0, pitch: -0.05, eyeY: 1.62, speed: 0 };
  const STEP = 0.45;
  const grid = new Map();
  const key = (i, j) => i * 4099 + j;
  const addTo = (x0, z0, x1, z1, it) => {
    for (let i = Math.floor((x0 - R) / CS); i <= Math.floor((x1 + R) / CS); i++)
      for (let j = Math.floor((z0 - R) / CS); j <= Math.floor((z1 + R) / CS); j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(it); }
  };
  for (const s of col.segs) addTo(Math.min(s[0], s[2]) - s[4], Math.min(s[1], s[3]) - s[4], Math.max(s[0], s[2]) + s[4], Math.max(s[1], s[3]) + s[4], { seg: s });
  for (const b of col.boxes) addTo(b.x - b.hw, b.z - b.hd, b.x + b.hw, b.z + b.hd, { box: b });
  const inY = (y0, y1, y) => !(Number.isFinite(y0) && Number.isFinite(y1)) || (y + 1.7 > y0 && y < y1 - 0.05);
  function blocked(x, z, y = st.y) {
    if (bounds && (x < bounds[0] + R || x > bounds[2] - R || z < bounds[1] + R || z > bounds[3] - R)) return true;
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS)));
    if (!list) return false;
    for (const it of list) {
      if (it.seg && !inY(it.seg[5], it.seg[6], y)) continue;
      if (it.box && !inY(it.box.y0, it.box.y1, y)) continue;
      if (it.seg) {
        const [ax, az, bx, bz, t] = it.seg;
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
        let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
        if (Math.hypot(x - ax - dx * u, z - az - dz * u) < R + t) return true;
      } else {
        const b = it.box;
        const qx = Math.max(Math.abs(x - b.x) - b.hw, 0), qz = Math.max(Math.abs(z - b.z) - b.hd, 0);
        if (qx * qx + qz * qz < R * R * 0.81) return true;
      }
    }
    return false;
  }
  // r3-interior-cam: למצלמה — רק קירות (רדיוס r, בטווח הגובה של הקומה של ההולך) וגבולות; רהיטים לא חוסמים — המצלמה מעליהם, ומה שגבוה נעשה שקוף
  function camBlocked(x, z, r = 0.2) {
    if (bounds && (x < bounds[0] + r || x > bounds[2] - r || z < bounds[1] + r || z > bounds[3] - r)) return true;
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS)));
    if (!list) return false;
    for (const it of list) {
      if (!it.seg || !inY(it.seg[5], it.seg[6], st.y)) continue;
      const [ax, az, bx, bz, t] = it.seg;
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
      if (Math.hypot(x - ax - dx * u, z - az - dz * u) < r + t) return true;
    }
    return false;
  }
  const tryMove = (nx, nz) => {
    let ny = st.y;
    if (groundAt) { const g = groundAt(nx, nz, st.y); if (g == null || !Number.isFinite(g) || Math.abs(g - st.y) > STEP) return false; ny = g; }
    if (blocked(nx, nz, ny)) return false;
    st.x = nx; st.z = nz; st.y = ny; return true;
  };
  return {
    st, blocked, camBlocked,
    place(x, z, yaw, y) { st.x = x; st.z = z; st.yaw = yaw; st.pitch = -0.05; if (Number.isFinite(y)) st.y = y; else if (groundAt) { const g = groundAt(x, z, st.y); if (Number.isFinite(g)) st.y = g; } },
    step(fwd, side, run, turn, dt) {
      st.yaw += turn;
      const len = Math.hypot(fwd, side), sp = (run ? 5 : 2.3) * dt;
      if (len > 0.01) {
        const f = fwd / Math.max(1, len), s = side / Math.max(1, len);
        const dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp, dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * sp;
        if (!tryMove(st.x + dx, st.z + dz)) { if (!tryMove(st.x + dx, st.z)) tryMove(st.x, st.z + dz); }
        st.speed = sp / dt;
      } else st.speed = 0;
    },
    look(dy, dp) { st.yaw += dy; st.pitch = Math.max(-1.2, Math.min(1.0, st.pitch + dp)); },
  };
}

// places() → [{id, stage, door:{x,z,heading} (בעולם, מבחוץ), origin:{x,z,rotY,y} (נקודת 0 המקומית: מרכז הכניסה, ברצפה), name}]
export function createInteriors(ctx, places) {
  const A = (id) => { try { return ctx.api(id); } catch (e) { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };
  let state = 'out', I = null, hintKey = '', curPlace = null, nearPl = null, buildMs = 0, lastErr = null;
  const _pos = {}, SEE = seeThrough(ctx);
  const wst = { x: 0, z: 0, y: 0, eyeY: 1.62, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false }; // r3-interior-cam
  const toast = (t, icon = 'garage', ms = 3200) => call('ui', 'toast', t, { icon, ms });

  function hint(hh) {
    const key = hh ? (hh.keys || []).join('|') + hh.text : '';
    if (key === hintKey) return;
    hintKey = key;
    const s = A('ui');
    if (s && typeof s.prompt === 'function') { try { s.prompt(hh || null); } catch (e) { /* */ } }
  }

  // ---------- הבנייה בצעדים: טוען לכל מקום (old / branch / compound / showroom / fast) ----------
  const LOADS = new Map(); // id → { pl, load }
  // במשימה g2, עד שיוסף מרכיב את המתקן של האולם החדש, הוא חסר גם בפנים (growth.holdLift)
  const noLift = (pl) => { if (pl.id !== 'old' || pl.stage !== 2) return false; try { return !!ctx.api('growth').liftHeld(); } catch (e) { return false; } };
  function loadOf(pl) {
    let q = LOADS.get(pl.id);
    if (!q) {
      q = { pl, load: null };
      q.load = createInteriorLoader(ctx, { id: 'garage:' + pl.id, build: (S) => build(S, q.pl), drop: (V) => { if (V.marks) V.marks.dispose(); try { V.K.dispose(); } catch (e) { /* */ } }, variant: () => q.pl.stage + (q.pl.museum ? ':m' : '') + (noLift(q.pl) ? ':n' : '') });
      LOADS.set(pl.id, q);
    }
    q.pl = pl;
    return q.load;
  }
  function* build(S, pl) {
    const mk = BUILDERS[pl.stage];
    S.label('קוד');
    const mod = mk ? yield mk() : null;
    if (!mod || typeof mod.build !== 'function') throw new Error('אין עדיין פנים לשלב ' + pl.stage);
    yield S.CLOSE; // מכאן — עבודה בחוט הראשי
    S.label('חלקים');
    const K = createKit({ layer: GARAGE_LAYER, stage: pl.stage, place: pl.id, ctx });
    let whole = false;
    try {
      const r = mod.build(K, { stage: pl.stage, place: pl.id, museum: !!pl.museum, noLift: noLift(pl) });
      const B = (r && typeof r.next === 'function' ? yield* r : yield r) || {};
      yield 0.4;
      S.label('רשתות ושלטים');
      const group = yield* K.finishSteps(ctx.clock ? ctx.clock.tod : 12);
      group.position.set(pl.origin.x, pl.origin.y, pl.origin.z);
      group.rotation.y = pl.origin.rotY;
      const marks = createActionMarks(B.actions || []); if (marks) group.add(marks.mesh); // interior_surf
      group.traverse((o) => { o.layers.set(GARAGE_LAYER); if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } });
      group.updateMatrixWorld(true);
      yield 0.7;
      const walker = createWalker(B.colliders || K.colliders(), B.bounds || null, typeof B.groundAt === 'function' ? B.groundAt : null);
      const V = { group, K, B, walker, marks, inv: new THREE.Matrix4().copy(group.matrixWorld).invert(), near: null, actions: B.actions || [],
        // הפתחים מבפנים: חוצים את הסף — יוצאים מאותו פתח
        doors: (pl.gates || []).map((g, i) => ({ g, d: walkDoor(ctx, { id: 'garage-' + pl.id + '-exit-' + i, at: [g.x, g.z + IN_GAP], out: [0, -1], halfW: g.halfW, y: 0, side: 'exit', go: () => { gate = g; exit({ smooth: true }); } }) })), t: 0, view: null };
      place(V);
      yield;
      // מצב הפריים הראשון (שמיים, מסכים, אילו קומות מצוירות) — כדי שהתוכניות יתקמפלו מול האורות שבאמת יידלקו
      K.update(0, 0, ctx.clock ? ctx.clock.tod : 12); K.ambient(dayOf(ctx.clock ? ctx.clock.tod : 12), V.inv); // interior_surf
      if (typeof K.onWalk === 'function') K.onWalk(walker.st);
      yield;
      S.label('כרטיס');
      yield* S.warm(group, { layer: GARAGE_LAYER });
      // רב־קומתי: גם שאר צירופי האורות (לכל רמת ציור נורות משלה) — אחרי הכניסה, ברקע, כדי שמעבר קומה לא ייתקע
      if (!S.sync) for (const lights of K.lightSets()) S.after(() => S.warm(group, { layer: GARAGE_LAYER, lights, programsOnly: true }));
      whole = true;
      return V;
    } finally { if (!whole) K.dispose(); } // נכשל או בוטל באמצע
  }
  // ההולך בנקודת הכניסה (בכל כניסה — כמו חדש)
  function place(V) {
    const sp = V.B.spawn || { x: 0, z: 1.6, yaw: Math.PI };
    V.walker.st.y = 0; V.walker.st.speed = 0;
    V.walker.place(sp.x, sp.z, sp.yaw, sp.y);
    // נכנסו בהליכה דרך פתח: 1.2 מ' מעבר לסף שלו (אם פנוי)
    if (gate) { const a = arrive([gate.x, gate.z + IN_GAP], [0, -1], 'enter'); if (!V.walker.blocked(a.x, a.z)) V.walker.place(a.x, a.z, Math.PI, 0); }
  }
  let gate = null; // הפתח שדרכו נכנסו / יוצאים (null — קפיצה, לא בהליכה)

  // בזמן הכניסה, או כשהוא בפנים, מישהו אחר הזיז את יוסף (מעבר בין משימות, "נסה שוב") או הושיב אותו ברכב: הוא כבר לא כאן.
  // בלי זה המוסך נשאר "בפנים" בזמן שנוסעים בעיר, וההוראה הייתה "צא מהמוסך דרך הפתח" (m04 ואז m05)
  let at0 = null;
  const pin = () => { const p = call('player', 'position'); at0 = p ? { x: p.x, z: p.z } : null; };
  const gone = () => { if (call('player', 'vehicle')) return true; const p = at0 && call('player', 'position'); return !!p && Math.hypot(p.x - at0.x, p.z - at0.z) > 25; };
  function abandon() {
    restore(); leave(curPlace && loadOf(curPlace)); gate = null; hint(null); state = 'out';
    call('player', 'setControlEnabled', true);
    ctx.emit('growth:interior', { place: curPlace && curPlace.id, inside: false });
  }

  // g — הפתח שחצו (בהליכה); בלי — קפיצה במפה, בדיקות: נקודת הכניסה הרגילה
  async function enter(pl, g = null) {
    if (state !== 'out' || !pl) return false;
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    state = 'entering'; hint(null); gate = g;
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    if (!g) call('player', 'teleport', pl.door.x, pl.door.z, pl.door.heading);
    call('player', 'setControlEnabled', false); pin();
    const LOAD = loadOf(pl), quick = LOAD.ready() && !ctx.sync; // כבר נבנה — מעבר קצר בלבד
    const ov = showOverlay(pl.name, 'נכנסים…', 0.1, { quick, engine: ctx.engine, ...OV });
    const t0 = performance.now();
    try {
      I = await LOAD.ensure({ onProgress: ov.progress });
      if (!ctx.sync) await ov.shown;
      if (gone()) { leave(LOAD); gate = null; state = 'out'; ov.close(0); call('player', 'setControlEnabled', true); return false; }
      const { group, K, B, walker } = I;
      K.activate(); // interior_surf: החומרים משותפים לכל מקומות המוסך שבזיכרון
      const R0 = A('render');
      R0.add(group);
      group.updateMatrixWorld(true);
      { // מבפנים רואים את הרחוב האמיתי שמול הפתח (shared/see_through.js)
        const h = pl.door.heading || 0, q = g ? { x: g.sill.x, z: g.sill.z, nx: g.out[0], nz: g.out[1] } : { x: pl.door.x, z: pl.door.z, nx: Math.sin(h), nz: -Math.cos(h) };
        await SEE.street({ ...q, y: pl.origin.y });
        const a = group.localToWorld(new THREE.Vector3(0, 0, -0.75)), b2 = group.localToWorld(new THREE.Vector3(0, 0, -1.75));
        SEE.panes([{ x: a.x, y: a.y - 0.03, z: a.z, nx: b2.x - a.x, nz: b2.z - a.z, w: 40, h: 9 }], GARAGE_LAYER);
      }
      if (R0 && typeof R0.setInterior === 'function') R0.setInterior(GARAGE_LAYER);
      const cam = call('render', 'camera');
      if (cam) { I.savedNear = cam.near; cam.near = 0.06; cam.updateProjectionMatrix(); }
      place(I);
      // r3-interior-cam: רואים את יוסף מאחור (או גוף ראשון — הגדרה / C) — בכל שלב, אוטומטית
      const vv = new THREE.Vector3();
      I.view = createInteriorView(ctx, {
        toWorld: (x, y, z, out) => out.copy(group.localToWorld(vv.set(x, y, z))),
        heading: (yaw) => yaw - pl.origin.rotY,
        block: (x, z) => walker.camBlocked(x, z),
        // תקרה: הקומה של ההולך + גובה החדר (של הבונה, או החדר הנמוך שמכיל את הנקודה)
        ceiling: (x, z) => walker.st.y + (B.ceiling || K.ceilingAt(x, z, 6)),
        floor: () => walker.st.y,
        layer: GARAGE_LAYER,
      });
      curPlace = pl;
      state = 'in';
      frameIn(0);
      buildMs = Math.round(performance.now() - t0);
      ov.uncover(); await settled(ctx); // הפריימים הראשונים — עוד מאחורי המסך
      const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
      ov.close(wait); if (state !== 'in') return true; // יצאו כבר בזמן הפריימים הראשונים
      ctx.emit('growth:interior', { place: pl.id, stage: pl.stage, inside: true, ms: buildMs, tris: K.stats().tris });
      setTimeout(() => { if (state === 'in') toast((B.title || pl.name) + ' · חצים/WASD — הליכה, Shift — ריצה, F — פעולה ליד שולחן או כלי', 'garage', 5200); }, wait + 300);
      return true;
    } catch (e) {
      lastErr = e && e.message;
      ctx.warn && ctx.warn('מוסך — פנים: ' + lastErr);
      restore(); leave(LOAD); LOAD.fail(e); ov.close(0); state = 'out';
      call('player', 'setControlEnabled', true);
      toast(lastErr && lastErr.startsWith('אין עדיין') ? 'הפנים של המקום הזה עוד בבנייה' : enterSay(e), 'garage');
      return false;
    }
  }
  // המצלמה והשכבה — חזרה לעולם
  function restore() {
    SEE.panes(null);
    const R0 = A('render');
    if (R0 && typeof R0.setInterior === 'function') R0.setInterior(0);
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && I && I.savedNear != null) { cam.near = I.savedNear; cam.updateProjectionMatrix(); I.savedNear = null; }
  }
  // יורד מהסצנה, ונשאר בזיכרון לכניסה הבאה (LOAD.release)
  function leave(LOAD) {
    if (I) {
      if (I.view) { I.view.release(); I.view = null; }
      const R0 = A('render');
      if (R0 && I.group) R0.remove(I.group);
      I = null;
    }
    if (LOAD) LOAD.release();
  }
  // smooth — הדלת או המקש: קודם המסך נסגר ורק אז מחליפים מקום. בלי — מיד (קפיצה במפה, משימה: מי שקורא מזיז את השחקן אחר כך)
  function exit({ smooth = false } = {}) {
    if (state !== 'in') return false;
    state = 'exiting'; hint(null);
    const ov = showOverlay(curPlace ? curPlace.name : 'המוסך', 'יוצאים…', 0, { quick: !ctx.sync, engine: ctx.engine, ...OV, row: ['תודה ולהתראות'] });
    if (smooth && !ctx.sync) { ov.shown.then(() => { if (state === 'exiting') swapOut(ov); }); return true; }
    swapOut(ov);
    return true;
  }
  function swapOut(ov) {
    restore();
    leave(curPlace && loadOf(curPlace));
    if (curPlace) {
      // 1.2 מ' מעבר לסף, בכיוון ההליכה החוצה; בלי פתח — ליד הדלת הראשית
      const g = gate, a = g ? arrive([g.sill.x, g.sill.z], g.out, 'exit') : curPlace.door;
      call('player', 'teleport', a.x, a.z, g ? wrap(Math.atan2(g.out[0], -g.out[1])) : curPlace.door.heading);
      gate = null;
    }
    call('player', 'setControlEnabled', true);
    ctx.emit('growth:interior', { place: curPlace && curPlace.id, inside: false });
    state = 'out';
    ov.close(350);
  }

  // ההקשר של פעולה: toast, call, ctx, ו-moveTo(x, z, y, yaw) — מעלית / מעבר קומה (בלי בדיקת קירות), pos() — איפה ההולך
  const runCtx = () => ({ toast, call, ctx, moveTo: (x, z, y, yaw) => { if (!I) return false; I.walker.place(x, z, Number.isFinite(yaw) ? yaw : I.walker.st.yaw, y); return true; }, pos: () => (I ? { ...I.walker.st } : null) });
  function nearestAction(x, z) {
    let best = null, bd = 1e9;
    const y = I.walker.st.y;
    for (const a of I.actions) { if (Number.isFinite(a.y) && Math.abs(a.y - y) > 1.8) continue; const d = Math.hypot(x - a.x, z - a.z); if (d < a.r && d < bd) { bd = d; best = a; } }
    return best;
  }
  // הדלתות מבחוץ: אחת לכל פתח; נבנות מחדש כשהשלב (רשימת המקומות) משתנה
  let outDoors = [], outFor = null;
  const pose = { x: 0, z: 0, foot: true };
  let hold = '', holdT = 0; // הדלת סגורה לרגע: משימה שעובדים בה ליד הדלת, שלא ייכנסו בטעות (כמו holdDoor של הבית)
  const wantedMsg = () => hold || policeShut(ctx, places().map((q) => q.door)) || true;
  // r5: שלב שנעשה ביד מחוץ לדלת — פותחים את התריס, מתדלקים, מרימים וסוחבים מטען ליד המוסך, או הולכים אל סצנה שלידו (g2: מתחילים צמוד לדלת): הפתח לא מגיב, ולא בולע את מי שעומד עליו
  const handsBusy = () => {
    const a = call('missions', 'active');
    return !!a && (a.type === 'shutter' || a.type === 'refuel' || (a.type === 'g_scene' && a.phase === 'go') || (a.type === 'deliver' && /^(pick|load|carry|unload|place)$/.test(a.phase || '')));
  };
  function doorsOf(list) {
    if (list === outFor) return outDoors;
    for (const q of outDoors) for (const x of q.doors) x.d.dispose();
    outFor = list;
    outDoors = list.map((pl) => ({ pl, on: false, doors: (pl.gates || []).map((g, i) => ({ g, d: walkDoor(ctx, { id: 'garage-' + pl.id + '-' + i, name: pl.name, at: [g.sill.x, g.sill.z], out: g.out, halfW: g.halfW, spots: [pl.door, ...pl.gates.map((q) => q.sill)], side: 'enter', clearCar: false, open: () => hold || true, go: () => { enter(pl, g); } }) })) }));
    for (const pl of list) if (pl.id === 'old') (pl.gates || []).forEach((g, i) => SEE.door('garage-old-' + i, { key: seeKey(pl, i), x: g.sill.x - g.out[0] * 0.56, y: pl.origin.y - 0.03, z: g.sill.z - g.out[1] * 0.56, nx: g.out[0], nz: g.out[1], w: 4.78, h: 3.97 }));
    return outDoors;
  }
  // ברכב: נוסעים לאט (עד 14 קמ"ש) אל תוך שער גדול — נכנסים, והרכב מחכה בחוץ. לא באמצע משימה
  let slowT = 0, lastFree = null;
  function driveIn(p, dt) {
    const kmh = p.kmh || 0; let hit = null;
    if (kmh > 1.5 && kmh < 14 && !call('missions', 'active') && wantedMsg() === true) for (const q of doorsOf(places())) {
      if (q.pl.id === 'showroom' || Math.hypot(p.x - q.pl.door.x, p.z - q.pl.door.z) > 90) continue;
      for (const { g } of q.doors) {
        if (g.halfW < 2.2) continue; // דלת של הולכי רגל
        const fx = -g.out[0], fz = -g.out[1], dx = p.x - g.sill.x, dz = p.z - g.sill.z, t = dx * fx + dz * fz, s = Math.abs(-dx * fz + dz * fx);
        if (t > -3 && t < 3.5 && s < Math.min(g.halfW, 2.8) && Math.sin(p.heading || 0) * fx - Math.cos(p.heading || 0) * fz > 0.85) { hit = { pl: q.pl, g }; break; }
      }
      if (hit) break;
    }
    slowT = hit ? slowT + dt : 0;
    if (slowT > 0.35) { slowT = 0; enter(hit.pl, hit.g); }
  }
  // המוסך הישן: מבעד לשני השערים הפתוחים רואים את האולם עצמו (במקום הציור — world3d.js · buildDoors; הפתח שם 4.8×4, ‏17 ס"מ מהקיר).
  // בשאר המקומות האולם ממילא בנוי ופתוח גם בחוץ
  const seeKey = (pl, i) => 'garage:' + pl.id + ':' + pl.stage + (pl.museum ? 'm' : '') + (noLift(pl) ? 'n' : '') + ':' + i;
  function lookIn(pl) {
    const L = loadOf(pl); if (SEE.off || !L.ready()) return; const V = L.value(); if (!V) return;
    pl.gates.forEach((g, i) => { const key = seeKey(pl, i); if (SEE.has(key)) return;
      const a = V.group.localToWorld(new THREE.Vector3(g.x, 0, 0)), b = V.group.localToWorld(new THREE.Vector3(g.x, 0, -1)), s = Math.sign(g.x);
      SEE.inside(key, { objs: [V.group], layer: GARAGE_LAYER, x: a.x, y: a.y, z: a.z, nx: b.x - a.x, nz: b.z - a.z, w: 4.8, h: 3.97, box: [...(s < 0 ? [-16, 6] : [-6, 16]), 5, 13], skip: 0.6, alive: () => state === 'out' && L.ready(),
        pose: () => { V.K.activate(); const t = ctx.clock ? ctx.clock.tod : 12; V.K.update(V.t, 0, t); V.K.ambient(dayOf(t), V.inv); V.K.lightAt(g.x, 3, 0); } }); });
  }
  function stepOut(dt) {
    const Pl = A('player');
    const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position && Pl.position());
    if (!p) return;
    pose.x = p.x; pose.z = p.z; pose.foot = call('player', 'mode') === 'foot';
    // הקירות של המתחם והסניף רשומים רק להתנגשות של רכבים: מי שברגל ונכנס לתוך קיר — חוזר לנקודה האחרונה שבחוץ
    if (pose.foot) { if (call('growth', 'solidAt', p.x, p.z, 0.25)) { if (lastFree && Math.hypot(p.x - lastFree.x, p.z - lastFree.z) < 3) { call('player', 'teleport', lastFree.x, lastFree.z, p.heading); pose.x = lastFree.x; pose.z = lastFree.z; } else {
      // יצא מרכב אל תוך רכב חונה או קיר (אין נקודה פנויה קרובה) — למקום הפנוי הקרוב ביותר
      out: for (let r = 0.5; r <= 5; r += 0.5) for (let k = 0; k < 12; k++) { const x = p.x + Math.sin(k * Math.PI / 6) * r, z = p.z + Math.cos(k * Math.PI / 6) * r; if (!call('growth', 'solidAt', x, z, 0.4)) { call('player', 'teleport', x, z, p.heading); pose.x = x; pose.z = z; break out; } }
    } } else (lastFree || (lastFree = { x: 0, z: 0 })), lastFree.x = p.x, lastFree.z = p.z; }
    let best = null, bd = 1e9;
    let busy = null; // נבדק רק צמוד לפתח
    for (const q of doorsOf(places())) {
      let d = Math.hypot(p.x - q.pl.door.x, p.z - q.pl.door.z);
      if (d < 150) {
        for (const { g, d: D } of q.doors) { d = Math.min(d, Math.hypot(p.x - g.sill.x, p.z - g.sill.z)); if (d < 6 && busy === null) busy = pose.foot && handsBusy(); D.step(dt, busy ? null : pose); if (state !== 'out') return; }
        q.on = true;
      } else if (q.on) { q.on = false; for (const x of q.doors) x.d.step(dt, null); }
      if (d < bd) { bd = d; best = q.pl; }
    }
    if (!pose.foot) { driveIn(p, dt); if (state !== 'out') return; } else slowT = 0;
    // הבנייה ברקע: רק המקום הקרוב; האחרים נעצרים עד שיהיו הקרובים
    if (best && bd < 500) { loadOf(best).approach(bd); if (best.id === 'old' && bd < 60) lookIn(best); }
    if (best !== nearPl) { if (nearPl && (!best || nearPl.id !== best.id)) { const q = LOADS.get(nearPl.id); if (q) q.load.approach(1e9); } nearPl = best; }
    if (hintKey) hint(null);
  }
  function stepIn(dt) {
    const input = ctx.input, W = I.walker;
    if (I.view) I.view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    W.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    for (const { d } of I.doors) { d.step(dt, W.st); if (state !== 'in') return; }
    const a = I.near = nearestAction(W.st.x, W.st.z);
    if (a) {
      hint({ keys: ['F'], text: a.text });
      if (input.pressed('action')) {
        if (input.consume) input.consume('action');
        { try { const msg = a.run ? a.run(runCtx()) : null; if (msg) toast(msg, a.icon || 'garage', 4200); } catch (e) { ctx.warn && ctx.warn('מוסך — פעולה: ' + (e && e.message)); } }
      }
    } else if (hintKey) hint(null);
  }
  function frameIn(dt) {
    if (!I) return;
    I.t += dt;
    const tod = ctx.clock ? ctx.clock.tod : 12;
    I.K.update(I.t, dt, tod); I.K.ambient(dayOf(tod), I.inv); I.K.lightAt(I.walker.st.x, I.walker.st.z, I.walker.st.y); // interior_surf
    if (I.marks) I.marks.update(I.t, I.near);
    const W = I.walker;
    const m = ctx.input && ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    if (typeof I.K.onWalk === 'function') I.K.onWalk(st);   // שלב רב־קומתי (stage5): מציגים רק את הקומה הנוכחית (ואת הסמוכה בזמן מדרגות)
    wst.x = st.x; wst.z = st.z; wst.y = st.y; wst.eyeY = st.y + st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch; wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0;
    if (I.view) I.view.frame(wst, dt || 1 / 60);
  }

  return {
    step(dt) {
      if (hold && (holdT -= dt) <= 0) hold = '';
      try { if (state === 'out') stepOut(dt); else if (state === 'in' && I) { if (gone()) abandon(); else stepIn(dt); } } catch (e) { ctx.warn && ctx.warn('מוסך — פנים: ' + (e && e.message)); }
    },
    frame(dt) { if (state === 'in' && I) { try { frameIn(dt); } catch (e) { ctx.warn && ctx.warn('מוסך — פנים: ' + (e && e.message)); } } },
    api: {
      holdDoor(why) { hold = why || ''; holdT = 0.5; }, // קוראים בכל צעד; בלי קריאה חוזרת — נפתחת לבד
      inside: () => state === 'in',
      state: () => state,
      place: () => (curPlace && state === 'in' ? { id: curPlace.id, stage: curPlace.stage } : null),
      places: () => places().map((p) => ({ id: p.id, stage: p.stage, name: p.name, door: { ...p.door }, gates: (p.gates || []).map((g) => ({ x: g.x, z: g.z, halfW: g.halfW, sill: { ...g.sill }, out: g.out.slice(), inside: { at: [g.x, g.z + IN_GAP], out: [0, -1] } })) })),
      enter: (id) => { const pl = places().find((p) => p.id === id) || places()[0]; return enter(pl); },
      exit: (o) => exit(o),
      // r3-interior-cam: מצב מצלמת הפנים (לבדיקות)
      view: () => (I && I.view ? I.view.debug() : null),
      viewTestHide: (on) => { if (I && I.view) I.view.testHide(on); return !!(I && I.view); },
      // מיקום ההולך (מקומי): x, z, y (גובה הרצפה — קומה), yaw, pitch, eyeY, speed; ‏world — נקודת העין בעולם (למצלמה המשותפת)
      pos: () => { if (!I) return null; const st = I.walker.st; const w = new THREE.Vector3(st.x, st.y + st.eyeY, st.z); I.group.localToWorld(w); return { x: st.x, z: st.z, y: st.y, yaw: st.yaw, pitch: st.pitch, eyeY: st.eyeY, speed: st.speed, world: { x: w.x, y: w.y, z: w.z }, rotY: I.group.rotation.y }; },
      walkTo(x, z, yaw, pitch, y) { if (!I) return false; I.walker.place(x, z, Number.isFinite(yaw) ? yaw : I.walker.st.yaw, y); if (Number.isFinite(pitch)) I.walker.st.pitch = pitch; return true; },
      blocked: (x, z, y) => (I ? I.walker.blocked(x, z, y) : null),
      // מקומי → עולם (למצלמה המשותפת ולצילומים)
      toWorld(x, y, z) { if (!I) return null; const v = new THREE.Vector3(x, y, z); I.group.localToWorld(v); return { x: v.x, y: v.y, z: v.z }; },
      actions: () => (I ? I.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })) : []),
      run(id) { if (!I) return null; if (id === 'exit') return exit(); const a = I.actions.find((q) => q.id === id); if (!a) return null; return a.run ? a.run(runCtx()) : null; },
      info: () => (I ? { ...I.K.stats(), ms: buildMs, place: curPlace && curPlace.id, stage: curPlace && curPlace.stage, title: I.B.title || '', parts: I.K.parts() } : { inside: false, err: lastErr }),
    },
    dispose() { if (state === 'in') exit(); leave(null); for (const q of LOADS.values()) q.load.drop(); },
  };
}
const wrap = (h) => { h %= Math.PI * 2; return h < 0 ? h + Math.PI * 2 : h; };
export { WARM };
