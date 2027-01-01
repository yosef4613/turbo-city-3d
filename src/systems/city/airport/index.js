// שדה התעופה החי — המבנים (סבב 3): הבטון והסימונים, 8 שרוולים מונפשים, האורות, מגדל הפיקוח, שרוול הרוח, הגדר ומקום התצפית.
// החיבור — שורה אחת ב-city/index.js, אחרי buildLandmarks:
//   lm = await sliced((await import('./airport/index.js')).withAirportSteps(lm, { world, env, ctx }));   (מחולל: yield בין החלקים)
// מאזין ל-'airport:bridge' {stand, dock, instant, door:{x,y,z}} מ-traffic ומניע את השרוולים.
// קריאות הציור שלנו (סבב 4 · מהירות 45): השרוולים — ברשת התפאורה המשותפת של העיר (env.pull, אפס קריאות משלהם);
// ליד השדה: אורות 1 + גדר 1 + שלטים 1 (+ שרוול רוח ושלט התצפית רק מקרוב, + חלונות המגדל בלילה).
// מעבר ל-NEAR_ALL מ' מהשדה: רק האורות (בלילה) — הטרמינל ומגדל הפיקוח עצמם בגאומטריית האריחים (הגרסה הרחוקה).
// השאר — בגאומטריית האריחים הממוזגת של city. כשהמצלמה רחוקה מהשדה (> 3 ק"מ) — הכול מוסתר.
import * as THREE from 'three';
import { airportLayout } from './layout.js';
import { buildGround } from './ground.js';
import { buildBridges } from './bridges.js';
import { buildLights } from './lights.js';
import { buildTower, buildWindsock, buildFence, buildViewpoint } from './props.js';
import { buildEquipment } from './equipment.js';
import { buildSignsSteps } from './signs.js';
import { PullSet } from '../pull.js';
import { withTerminal } from './terminal/index.js';
import { buildLandsideSteps } from './landside/index.js';
import { buildAircenter } from './aircenter.js';
import { buildAirpark, parkGap } from './airpark/index.js';
import { buildCargoSteps } from './cargo/index.js';
import { buildCrossing } from './crossing.js';
import { buildMaintSteps } from './maint/index.js';
import { AIR } from '../../../shared/air_plan.js';

const FAR = 3000;
const NEAR_ALL = 1100; // מ' מהמלבן של השדה: מעבר לזה — רק האורות בלילה
// הלוגואים של השלטים נטענים רק כשמתקרבים לטרמינל (מ' ממרכז החזית); בעלייה ליד השדה — כבר בזמן מסך הטעינה
const D_LOAD = 900;
// r8-light: רק מי שמתחיל ממש ליד השדה מחכה ללוגואים (~10 מ"ב) במסך הטעינה. שער הנמל, 800 מ' משם — הם יורדים אחרי שהמשחק התחיל
const D_BOOT = 450;

export function* withAirportSteps(lm, { world, env, ctx }) {
  if (!lm) return lm;
  try {
    const L = airportLayout(world);
    if (!L) return lm;
    { // אולם המכירה "טורבו אוויר" עומד על קו הגדר הצפוני: הגדר נפסקת בשני צדדיו
      const F = L.fence, n = F.length, zN = F[n - 1][1], a = [AIR.hall.x1, zN], b = [AIR.hall.x0, zN]; a.gap = true;
      if (F[n - 2][0] > a[0] && F[n - 1][0] < b[0]) L.fence = [...F.slice(0, n - 1), a, b, F[n - 1]];
    }
    if (L.park) parkGap(L); // השער של חניון המטוסים
    const group = new THREE.Group();
    group.name = 'airport-city';
    const parts = {};
    // כל הגאומטריה שלנו נכנסת לאריח של הטרמינל (שכבר יש בו קירות, קרקע וסימונים) — כך לא נוצרות רשתות אריח חדשות
    // (= אין קריאות ציור נוספות). 'base' ממופה ל-'ground' (בעומק הלוגריתמי polygonOffset ממילא לא משפיע).
    // בדרך — ספירת המשולשים שאנחנו מוסיפים (לדיווח התקציב).
    const ax = (L.terminal.x0 + L.terminal.x1) / 2, az = L.terminal.zFace - 20;
    if (!env.pull) env.pull = new PullSet(); // הרישום המשותף (השרוולים) — על env עצמו (לא על העותק של השדה)
    const touched = new Map(), fresh = [];
    const geo0 = env.geo;
    const aenv = Object.assign(Object.create(env), {
      geo(x, z, layer) {
        const ly = layer === 'base' ? 'ground' : layer;
        const g = geo0(ax, az, ly);
        if (!touched.has(g)) { touched.set(g, g.count); if (!g.count) fresh.push(ly); }
        return g;
      },
    });
    const safe = (name, fn) => { try { parts[name] = fn(); } catch (e) { ctx.warn('שדה התעופה: ' + name + ' — ' + (e && e.message)); } };
    yield; safe('ground', () => buildGround(L, world, aenv));
    yield; safe('bridges', () => buildBridges(L, aenv, ctx));
    yield; safe('tower', () => buildTower(L, aenv));
    yield; safe('windsock', () => buildWindsock(L, aenv));
    yield; safe('fence', () => buildFence(L, aenv));
    yield; safe('view', () => buildViewpoint(L, aenv));
    yield; safe('equipment', () => buildEquipment(L, aenv));
    // הצד של העיר של הטרמינל (מכונה 35, גרסה 2): חזית, תחנות, חניון, השכרה, מלון — בקובץ נפרד; מחליף את סככת המוניות ועמוד המלון הישנים של signs.js
    let landside = null;
    try { landside = yield* buildLandsideSteps(L, world, env, ctx); if (landside) L.landside = true; } catch (e) { ctx.warn('הצד של העיר (landside) לא נבנה: ' + (e && e.message)); }
    yield; safe('aircenter', () => buildAircenter(L, env)); // מרכז התעופה הפרטי (r5-air-shop)
    yield; safe('airpark', () => buildAirpark(L, env, ctx)); // חניון המטוסים והמצפה (189)
    yield; try { parts.cargo = yield* buildCargoSteps(L, env, ctx); } catch (e) { ctx.warn('שדה התעופה: cargo — ' + (e && e.message)); if (ctx.test) console.error(e); } // אזור התובלה (r10-cargo)
    yield; safe('crossing', () => buildCrossing(env, world, ctx)); // מחסום הרכבת של דרך המטענים (189)
    yield; try { parts.maint = yield* buildMaintSteps(L, env, ctx); } catch (e) { ctx.warn('שדה התעופה: maint — ' + (e && e.message)); if (ctx.test) console.error(e); } // תחזוקה ותיקונים (r10-cargo)
    if (landside) L.extraHalos = landside.halos;
    if (parts.maint) L.extraHalos = [...(L.extraHalos || []), ...parts.maint.halos];
    yield; safe('lights', () => buildLights(L, aenv, parts.tower));
    yield;
    try { parts.signs = yield* buildSignsSteps(L, aenv, ctx, world); } catch (e) { ctx.warn('שדה התעופה: signs — ' + (e && e.message)); }
    yield;
    let tileTris = 0;
    for (const [g, c0] of touched) tileTris += (g.count - c0) / 3;
    for (const k of ['bridges', 'tower', 'windsock', 'fence', 'view', 'signs', 'maint', 'airpark', 'cargo']) if (parts[k]) group.add(parts[k].group || parts[k].object);
    if (parts.lights) group.add(parts.lights.object);
    let ownTris = 0;
    group.traverse((o) => {
      const g = o.geometry; if (!g || o.isPoints) return;
      const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
      ownTris += o.isInstancedMesh ? n * o.count : n;
    });
    env.extra.push(group);

    const cx = (L.field.x0 + L.field.x1) / 2, cz = (L.field.z0 + L.field.z1) / 2;
    const prevStep = lm.step, prevFrame = lm.frame;
    const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4();
    const _box = new THREE.Box3(new THREE.Vector3(L.field.x0 - 320, L.ground - 5, L.field.z0 - 60), new THREE.Vector3(L.field.x1 + 60, L.ground + 70, L.field.z1 + 40));
    let render = null;
    const nearTerminal = (x, z, r = D_LOAD) => Math.hypot(x - ax, z - az) < r;
    lm.step = function (dt) {
      if (prevStep) prevStep.call(lm, dt);
      if (parts.bridges) parts.bridges.step(dt);
      if (parts.airpark) parts.airpark.step(dt);
      if (parts.cargo) parts.cargo.step(dt);
      if (parts.crossing) parts.crossing.step(dt);
      if (parts.maint) parts.maint.step(dt);
    };
    const MK = ctx.engine && ctx.engine.marks; // ?test&budget — מקטעי זמן (core/main.js)
    lm.frame = function (night, t, cam, ...rest) {
      const tp = MK ? performance.now() : 0;
      if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
      if (MK) MK.add('city.lm.base', performance.now() - tp);
      const tl = MK ? performance.now() : 0;
      if (landside) landside.frame(night, t, cam);
      if (MK) MK.add('city.landside', performance.now() - tl);
      // מרחק מהשדה (מהמלבן, לא מהמרכז)
      const px = cam ? cam.x : cx, pz = cam ? cam.z : cz;
      const dx = Math.max(0, Math.abs(px - cx) - (L.field.x1 - L.field.x0) / 2), dz = Math.max(0, Math.abs(pz - cz) - (L.field.z1 - L.field.z0) / 2);
      const d = Math.hypot(dx, dz, cam && Number.isFinite(cam.y) ? Math.max(0, cam.y - 400) : 0);
      // בנוסף: כשהשדה כולו מחוץ לשדה הראייה — מוסתר (גם מעבר הצללים לא מצייר אותו)
      if (!render) { try { render = ctx.api('render'); } catch (e) { render = null; } }
      const cam3 = render && render.camera ? render.camera() : null;
      let inView = true;
      if (cam3 && cam3.isCamera) {
        cam3.updateMatrixWorld(); _pm.multiplyMatrices(cam3.projectionMatrix, cam3.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm);
        inView = _fr.intersectsBox(_box);
      }
      const forced = lm.airport && typeof lm.airport.force === 'boolean' ? lm.airport.force : null;
      group.visible = forced !== null ? forced : d < FAR && inView;
      if (!group.visible) return;
      // ליד השדה — הכול; רחוק (מעבר ל-NEAR_ALL) — רק האורות, בלילה
      const near = forced === true || d < NEAR_ALL;
      if (parts.airpark) parts.airpark.frame(px, pz);
      if (parts.fence) parts.fence.object.visible = near;
      if (parts.signs) parts.signs.object.visible = near && !(lm.airport.terminal && lm.airport.terminal.inside());   // בתוך הטרמינל לא רואים אותם, ולכן גם לא מציירים
      if (parts.view && parts.view.object) parts.view.object.visible = !!L.view && Math.hypot(px - L.view.x, pz - L.view.z) < 220;
      const sockOn = !!(parts.windsock && L.windsock && near && Math.hypot(px - L.windsock.x, pz - L.windsock.z) < 600);
      if (parts.windsock) parts.windsock.object.visible = sockOn;
      // האורות (נקודות) — בלילה; ביום הם כמעט לא נראים (uDay 0.1) — בלי קריאת ציור (גם ליד הטרמינל, תחילת המשימה הראשונה)
      if (parts.lights) parts.lights.object.visible = forced === true || night > 0.05;
      if (parts.lights) {
        if (!render) { try { render = ctx.api('render'); } catch (e) { render = null; } }
        const c = render && render.camera ? render.camera() : null;
        const cv = render && render.canvas ? render.canvas() : null;
        parts.lights.frame(c, render && render.sceneHeight ? render.sceneHeight() : cv ? cv.height : 720);
      }
      const ts = MK ? performance.now() : 0;
      if (parts.tower) parts.tower.frame(night);
      if (parts.windsock) parts.windsock.frame(night, t, sockOn);
      if (parts.view) parts.view.frame(night);
      if (parts.cargo) parts.cargo.frame(night, t, cam);
      if (parts.maint) parts.maint.frame(night, t, cam);
      const ts2 = MK ? performance.now() : 0;
      if (parts.signs) parts.signs.frame(night, nearTerminal(px, pz), d, nearTerminal(px, pz, D_BOOT));
      if (MK) { const t3 = performance.now(); MK.add('city.airport.parts', ts2 - ts); MK.add('city.airport.signs', t3 - ts2); }
    };
    lm.airport = {
      layout: L,
      force: null, // לבדיקות: true/false — מציג/מסתיר בכוח (null — לפי המרחק)
      bridges: () => (parts.bridges ? parts.bridges.list() : []),
      crossing: () => (parts.crossing ? parts.crossing.info() : null),
      lights: () => (parts.lights ? parts.lights.count : 0),
      signs: () => (parts.signs ? parts.signs.count() : null),
      landside: landside,
      cargo: parts.cargo || null,
      maint: parts.maint || null,
      airpark: parts.airpark || null,
      stats: () => ({ tileTris: Math.round(tileTris), ownTris: Math.round(ownTris), lights: parts.lights ? parts.lights.count : 0, fresh }),
    };
    // השחקן מתחיל ליד הטרמינל: לוגואי השלטים נטענים כבר בזמן מסך הטעינה. city עולה לפני player — לכן בודקים כשהשחקן מוכן
    // (המיקום ההתחלתי), ושוב אחרי טעינת משחק שמור (core:loaded); אחרי הפריים הראשון — signs.frame מחליט לבד
    const nearPlayer = () => {
      try {
        if (ctx.status && ctx.status('player') !== 'ok') return null;
        const p = (ctx.engine && ctx.engine.startAt) || ctx.api('player').position(); // startAt — המקום שבשמירה, לפני שהיא נטענת
        return p && Number.isFinite(p.x) ? nearTerminal(p.x, p.z, D_BOOT) : null;
      } catch { return null; }
    };
    if (parts.signs) {
      let tries = 0;
      const iv = setInterval(() => {
        const n = nearPlayer();
        if (n === true) parts.signs.preload();
        if (n !== null || ++tries > 600) clearInterval(iv);
      }, 50);
      try { ctx.on('core:loaded', () => { if (nearPlayer() === true) parts.signs.preload(); }); } catch { /* מתעלמים */ }
    }
    // city.prewarm (מסך הטעינה): השחקן ליד הטרמינל — הלוגואים נטענים, מצוירים ועולים לכרטיס לפני הפריים הראשון
    lm.airport.preloadIfNear = () => (parts.signs && nearPlayer() === true ? parts.signs.preload() : null);
    group.userData.airport = lm.airport; // לבדיקות (מוצאים בסצנה לפי השם)
    // הטרמינל מבפנים (גרסה 2): נכנסים ברגל בדלת הראשית — הקוד כולו ב-terminal/
    try { withTerminal(lm, { L, ctx, world, env }); } catch (e) { ctx.warn('הטרמינל מבפנים לא נבנה: ' + (e && e.message)); }
    if (lm.done) lm.done.add('airport');
  } catch (e) { ctx.warn('שדה התעופה (מבנים) לא נבנה: ' + (e && e.message)); }
  return lm;
}
