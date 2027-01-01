// שדה התעופה החי — החיבור ל-traffic (סבב 3). שורה אחת ב-traffic/index.js עוטפת את transit:
//   transit = (await import('./airport/index.js')).withAirport(transit, { ctx, world, root });
// העטיפה: מפעילה את המחזור (ops.js) ואת הצי (fleet.js), מסתירה את מטוסי השדה הישנים של transit.js (המטוס הקטן מעל העיר נשאר),
// ומחזירה transit עם אותו api — counts().planes הוא עכשיו מערך [{id,x,y,z,vx,vy,vz,phase}] (ל-audio), ו-snapshot().airport.
import * as THREE from 'three';
import { airportLayout } from './layout.js';
import { AIRCO } from '../../../shared/turbo_air.js';
import { createFleet } from './fleet.js';
import { createOps } from './ops.js';
import { loadRows } from './fleet_rows.js';
import { createGround } from './ground/index.js';
import { createNoseLoad } from './bigload.js';
import { createParking } from './parking.js';
import { PORT } from '../../../shared/portstate.js';

/** משחק חדש מתחיל ליד הרחבה (core/main.js): השורות הגמורות של אטלס הצי (עם הלוגואים) מצוירות ב-Worker מתחילת העלייה */
let early = null;
export function earlyLogos() { early = loadRows().catch(() => null); return early; }
/** ההבטחה לשורות האלה, פעם אחת (null בתוכה — נכשלו); null — לא הוזמנו */
export function takeEarlyRows() { const p = early; early = null; return p; }

/** האם יש בעולם שדה תעופה (ואז transit לא בונה את המטוסים הישנים שלו) */
export function hasField(world) { try { return !!airportLayout(world); } catch { return false; } }

// pre — הכנה מוקדמת של הצי ב-Worker (core/prebuild.js), או null; finals — השורות הגמורות של האטלס (takeEarlyRows), או null;
// rowsP — ההבטחה שלהן, אם עוד לא הגיעו
export function withAirport(transit, { ctx, world, root, pre = null, finals = null, rowsP = null, co = null }) {
  if (!transit) return transit;
  let fleet = null, ops = null, layout = null, ground = null, nose = null, parking = null;
  try {
    layout = airportLayout(world);
    if (!layout) return transit;
    fleet = createFleet({ ctx, root, layout, pre, finals, rowsP });
    // שירותי הקרקע (סבב קרקע חי לכל מטוס בעמדה) — אם נכשלים, השדה ממשיך בלעדיהם
    try { ground = createGround({ ctx, root, layout }); } catch (e) { ctx.warn('שירותי הקרקע לא נבנו: ' + (e && e.message)); ground = null; }
    ops = createOps({ ctx, layout, fleet, emit: (type, p) => ctx.emit(type, p), ground: ground ? ground.sim : null, nose: (nose = createNoseLoad()), park: { movers: () => (parking ? parking.movers() : []), take: (p) => !!parking && parking.take(p), settle: () => parking && parking.settle() } });
    PORT.airport = { layout, planes: ops.atc.live }; // אזור התובלה (airport/cargo) רץ עם הנמל
    // חניון המטוסים שמדרום למסלול (189) — אם נכשל, השדה ממשיך בלעדיו
    try { if (layout.park) parking = createParking({ ctx, root, layout, fleet, hooks: ops.parkHooks }); } catch (e) { ctx.warn('חניון המטוסים לא נבנה: ' + (e && e.message)); parking = null; }
  } catch (e) {
    ctx.warn('שדה התעופה לא נבנה: ' + (e && e.message));
    try { if (fleet) fleet.dispose(); } catch { /* מתעלמים */ }
    if (transit.fillPlanes) transit.fillPlanes(); // המטוסים הישנים של השדה נבנו ריקים (transit.js) — עכשיו צריך אותם
    return transit;
  }
  // השחקן מתחיל ליד הרחבה (המיקום בעלייה, או משחק שמור שנטען — core:loaded, לפני שמסך הטעינה נעלם): הלוגואים נטענים כבר עכשיו
  const nearPlayer = () => {
    try {
      if (ctx.status && ctx.status('player') !== 'ok') return false;   // לא קוראים ל-api של מערכת שעוד לא עלתה
      const p = (ctx.engine && ctx.engine.startAt) || ctx.api('player').position(); // startAt — המקום שבשמירה, לפני שהיא נטענת
      return !!(p && Number.isFinite(p.x) && fleet.near(p.x, p.z));
    } catch { return false; }
  };
  if (nearPlayer()) fleet.preload(); else fleet.prime();
  try { ctx.on('core:loaded', () => { if (nearPlayer()) fleet.preload(); }); } catch { /* מתעלמים */ }
  // המטוסים הישנים של השדה (transit.js) — מוסתרים; מטוס הסיבוב מעל העיר (טורבו־פרופ) נשאר
  const oldPlanes = [];
  const grp = root.getObjectByName('transit');
  if (grp) for (const o of grp.children) if (o.userData && o.userData.strobe && o.userData.info && o.userData.info.id !== 'AC-TP-01') oldPlanes.push(o);
  // (r6-cpu: מוסתרים לתמיד — גם בלי עדכון מטריצות לכל עץ החלקים שלהם בכל פריים)
  // (וגם לא בשכבה הרחוקה של transit — placeFar רץ לפני hideOld, והיה מצייר אותם כמופע רחוק ב-low)
  for (const o of oldPlanes) o.userData.noFar = true;
  const hideOld = () => { for (const o of oldPlanes) { o.visible = false; o.matrixWorldAutoUpdate = false; } };
  const cam0 = () => ctx.api('render').camera();
  const camPos = () => { const c = ctx.api('render').camera(); return c ? c.position : null; };
  // r5-econ: אחרי הקנייה של "טורבו אוויר" (co_air) — המטוסים של קונפטי (שער 5 והחניות המרוחקות) הם המטוסים של טורבו.
  // מחליפים את הציור רק כשאף אחד מהם לא נראה במצלמה (או מיד אחרי טעינה)
  const HOME = AIRCO.id + ':0';
  let branded = false, brandT = 0;
  function brandCheck(dt) {
    if (!co || co.has.co_air === branded || (brandT += dt) < 0.5) return;
    brandT = 0;
    let cam = null;
    try { cam = ctx.api('render').camera(); } catch { cam = null; }
    if (!co.fresh() && fleet.seen(HOME, cam)) return;
    if (fleet.brand(HOME, co.has.co_air)) ops.setHome(HOME.split(':')[0], co.has.co_air);
    branded = co.has.co_air;
    AIRCO.own = branded;
    ctx.emit('airport:brand', { airline: AIRCO.id, on: branded }); // השלט של השער והדלפק (city/airport)
  }
  let simT = 0, fgRef = null;
  const F = layout.field;
  const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(new THREE.Vector3(), 45);
  const _box = new THREE.Box3(new THREE.Vector3(F.x0 - 320, layout.ground - 5, F.z0 - 60), new THREE.Vector3(F.x1 + 60, layout.ground + 80, F.z1 + 40));
  const out = Object.create(transit);
  out.update = function (dt, focus, t) {
    transit.update(dt, focus, t);
    simT += dt;
    brandCheck(dt);
    // מעל 900 מ' משפת השדה: שירותי הקרקע (רכבים ועובדים על הרחבה) — צעד אחד מכל 4, עם הזמן שהצטבר. המטוסים — כל צעד
    const far = !!focus && (Math.max(F.x0 - focus.x, focus.x - F.x1, 0) ** 2 + Math.max(F.z0 - focus.z, focus.z - F.z1, 0) ** 2 > 810000);
    try { ops.update(dt, far); } catch (e) { ctx.warn('שדה התעופה (update): ' + e.message); }
    if (parking) try { parking.update(dt); } catch (e) { ctx.warn('חניון המטוסים: ' + e.message); parking = null; }
  };
  out.frame = function (alpha, real, focus) {
    transit.frame(alpha, real, focus);
    hideOld();
    try {
      const R = ctx.api('render');
      const n = R.isNight();
      const tod = ctx.clock.tod;
      const night = n === true ? 1 : n === false ? 0 : tod < 6 || tod > 19.5 ? 1 : 0;
      ops.frame(alpha);
      if (parking) parking.frame(camPos(), night, cam0(), simT);
      // השדה ומטוסי האוויר מחוץ לשדה הראייה — הצי מוסתר (גם בצללים), והמטריצות שלו לא מחושבות (r5-cpu: קודם חושב הכול ואז הוסתר)
      const fg = fgRef || (fgRef = root.getObjectByName('airport-fleet')), cam = R.camera();
      let vis = true;
      if (fg && cam && cam.isCamera) {
        // (r6-cpu: עם מערכת הקואורדינטות ועומק הפוך — בלי זה מישורי הקרוב/הרחוק יוצאים מתירניים והצי מעבר ל-camera.far לא מוסתר)
        cam.updateMatrixWorld(); _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm, cam.coordinateSystem, cam.reversedDepth);
        vis = _fr.intersectsBox(_box);
        if (!vis) for (const p of ops.planes()) { if (p.y > layout.ground + 25) { _sph.center.set(p.x, p.y, p.z); if (_fr.intersectsSphere(_sph)) { vis = true; break; } } }
        fg.visible = vis;
      }
      fleet.frame(camPos() || { x: 2000, y: 50, z: 3500 }, night, simT, vis);
      if (jobVid) { const a = groundJob.active(); if (a && a.phase !== 'done') setVehVisible(jobVid, false); else { setVehVisible(jobVid, true); if (!a) jobVid = null; } }
      if (ground) { try { ground.frame(camPos(), night, simT); } catch (e) { ctx.warn('שירותי הקרקע (frame): ' + e.message); ground.group.visible = false; ground = null; } }
    } catch (e) { ctx.warn('שדה התעופה (frame): ' + e.message); }
  };
  // עבודת "שירותי קרקע" (missions/jobs/ground.js): השחקן נוהג באחד הכלים — הרכב שלו מוסתר ובמקומו מצויר הכלי
  let jobVid = null;
  const setVehVisible = (vid, on) => { try { const o = ctx.api('vehicles').object3d(vid); if (o) o.visible = on; } catch { /* מתעלמים */ } };
  const groundJob = {
    claim(kind, vid, opts) { if (!ground) return null; const r = ground.sim.job.claim(kind, opts); if (r) { if (jobVid && jobVid !== vid) setVehVisible(jobVid, true); jobVid = vid || null; } return r; },
    bind(vid) { if (jobVid && jobVid !== vid) setVehVisible(jobVid, true); jobVid = vid || null; },
    step(pose) { return ground ? ground.sim.job.step(pose, ctx.STEP || 1 / 60) : null; },
    release() { if (ground) ground.sim.job.release(); if (jobVid) setVehVisible(jobVid, true); jobVid = null; },
    active: () => (ground ? ground.sim.job.active() : null),
  };
  out.counts = function () {
    const c = transit.counts();
    const planes = ops.planes();
    if (parking) for (const p of parking.planes()) planes.push({ id: p.id, type: p.type, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: 0, vz: p.vz, phase: p.phase, park: true });
    // המטוס מעל העיר (transit.js)
    if (grp) for (const o of grp.children) {
      if (!o.userData || !o.userData.strobe || !o.visible || oldPlanes.includes(o)) continue;
      const e = o.matrixWorld.elements;
      planes.push({ id: 'circuit', x: e[12], y: e[13], z: e[14], vx: 0, vy: 0, vz: 0, phase: 'circuit' });
    }
    return { ...c, planes, ground: groundJob, atc: ops.atc }; // atc — המשמרת במגדל הפיקוח (r5-careers)
  };
  out.snapshot = function () { return { ...transit.snapshot(), airport: ops.snapshot(), airpark: parking ? parking.snapshot() : null, airparkDraw: parking && parking.draw ? parking.draw.stats() : null, airportDraw: fleet.stats(), groundDraw: ground ? ground.stats() : null }; };
  out.dispose = function () { try { ops.dispose(); if (parking) parking.dispose(); fleet.dispose(); if (nose) nose.dispose(); if (ground) ground.dispose(); } catch { /* מתעלמים */ } transit.dispose(); };
  out.airport = { layout, ops, fleet, ground, parking };
  return out;
}
