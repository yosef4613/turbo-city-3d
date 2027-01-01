// הטרמינל של שדה התעופה — מבפנים (בקשת הבעלים, גרסה 2). נכנסים ויוצאים בהליכה, בלי כפתור (core/walkdoor.js): בדלתות
// הראשיות, וגם בדלתות "יציאה · מוניות" של אולם הנחיתות. מסך מעבר קצר, ובפנים — עולם שלם: אולם גבוה עם חלונות ענק לרחבה (המטוסים האמיתיים של התנועה נראים בחוץ), צ'ק-אין של 8
// חברות התעופה, לוח טיסות חי לפי שעון המשחק, בידוק, 7 חנויות + מלון השדה, מתחם המזון, שערים עם מושבים, שירותים, חדר תפילה,
// פינת ילדים וטרקלין. ליד דלפק או חנות — "F — …" ותפריט קצר. אנשים: נוסעים בתור ובמושבים, עובדים בדלפקים.
// הבנייה — בצעדים (core/interior_loader.js, כמו הקניון): מתחילה ברקע כשמתקרבים, הגאומטריה והדמויות ב-Worker, וביציאה הטרמינל
// נשאר בזיכרון לכניסה הבאה. build — מה שקבוע; enter — כל מה שמתאפס בכניסה. השחקן נשאר ליד הדלת מבחוץ בלי שליטה, והמצלמה שלנו. בפנים מציירים רק את הפנים: render.setInterior(שכבה) — המצלמה רואה רק את שכבת הטרמינל (ובלי מעבר הצל).
// החיבור: שורה אחת ב-airport/index.js (withTerminal), ו-city.api.terminal() לבדיקות.
// שלב 2 — צד הנחיתה (arrivals/): מפלס שלם מתחת לאולם — מדרגות נעות מצד המטוסים, ביקורת גבולות (4 תאים + 4 שערים אוטומטיים),
// אולם הכבודה (3 סרטים עם מזוודות שנעות באמת, לוח לכל סרט, נוסעים שמחכים ולוקחים מזוודה, עגלות), מכס ירוק/אדום, אולם היוצאים
// עם מקבלי פנים, חדר צוות וחדר עובדים, ודלתות "יציאה · מוניות" — אל תחנת המוניות שבחוץ (עבודת המונית). מעלה חזרה — מדרגות B.
// מצייר רק את המפלס של השחקן (ואת שניהם ליד הבארות). המזוודות מעגלות המטען של שירותי הקרקע: האירוע 'airport:bags' {gate, n}.
import { farSleep } from '../../../../shared/far_sleep.js';
import * as THREE from 'three';
import { AIR_NAME, AIRCO, isOurs } from '../../../../shared/turbo_air.js';
import { makePlan, liveFlights, hhmm, SHOPS, FOOD, CAFE, HOTEL, LOUNGE, AIRLINES, ZSEC, statusOf, STATUS, SLEEP, sleepPrice, EAT_SIT, TAXI_BASE } from './plan.js';
import { createWalker, rampY, LOWER_Y } from './walker.js';
import { showOverlay } from '../../../../core/interior_overlay.js';
import { createInteriorLoader, settled, enterSay } from '../../../../core/interior_loader.js';
import { seeThrough } from '../../../../shared/see_through.js';
import { walkDoor, arrive } from '../../../../core/walkdoor.js';
import { createSlideDoors } from '../../../../shared/slide_doors.js';
import { createInteriorView } from '../../../../shared/interior_cam.js';
import { createActionMarks } from '../../../../shared/interior_surf.js'; // interior_surf
import { makeArrivals, LOW, XBC, ZB, beltOfGate, DELIVERED } from './arrivals/plan.js';
import { DOORS as BDOOR, inHall } from '../../../../shared/bag_hall.js';
import { createRampDoor } from './bag_door.js';
// הפנים עצמו (הגאומטריה, החומרים, השלטים, הדמויות, צד הנחיתה) — נטען רק בכניסה הראשונה (import דינמי; קובץ נפרד בבנייה,
// הקבוצה 'terminal-in' ב-vite.config.js), כדי שקובץ העיר לא יגדל ושלא נטען בעלייה קוד שרק מי שנכנס לטרמינל צריך
let LIBT = null;
async function loadInterior() {
  if (LIBT) return LIBT;
  const [m, l, pe, o, al, ad, pr, tr, cr, bh] = await Promise.all([
    import('./material.js'), import('./labels.js'), import('./people.js'), import('./outside.js'), import('./arrivals/labels.js'), import('./arrivals/belts.js'), import('./props.js'), import('./trip.js'), import('./crowd.js'), import('./baghall/index.js'),
  ]);
  LIBT = {
    CHUNK: m.CHUNK, createTermMats: m.createTermMats, bakeMap: m.bakeMap, bindTerm: m.bindTerm, lightTerm: m.lightTerm, nightFactor: m.nightFactor, // interior_surf
    labelSteps: l.labelSteps, createBoard: l.createBoard, signGeometry: l.signGeometry, peopleSteps: pe.peopleSteps,
    createSky: o.createSky, createBridges: o.createBridges, skyColors: o.skyColors, arrivalsLabelSteps: al.arrivalsLabelSteps,
    opsPlaced: al.opsPlaced, createArrivalsDynamic: ad.createArrivalsDynamic, makePropRaw: ad.makeProp, propFactory: ad.propFactory, createHeld: pr.createHeld, soloBag: pr.soloBag, createSecurity: pr.createSecurity, createTrip: tr.createTrip, createTripFx: tr.createTripFx, createCrowd: cr.createCrowd, crowdSeats: cr.crowdSeats, createBagHall: bh.createBagHall,
  };
  return LIBT;
}
import { HALL } from './plan.js';

export const TERMINAL_LAYER = 7;
const WARM = new THREE.Color(1, 0.9, 0.78);
let MATS = null; // החומרים של הטרמינל (נשמרים בין כניסות)
const CAR_R = 22;       // ברכב שעצר ליד הכניסה
const MIN_SHOW = 450;   // מסך המעבר — לפחות (מ"ש)

export function withTerminal(lm, { L, ctx, world, env }) {
  const P = makePlan(L);
  const A = makeArrivals(P);
  const flights = [];
  // הטיסות האמיתיות (traffic/airport/flights.js — כל 2 שנ׳): מחליפים את התוכן של אותו מערך (הלוח, מסכי השערים והפעולות
  // קוראים ממנו). מה שכל שער מציג עכשיו ('airport:gate') — ב-P.gates[].now
  try {
    ctx.on('airport:flights', (e) => {
      const list = liveFlights(e, ctx.clock ? ctx.clock.tod : 12);
      if (!list) return;
      flights.length = 0; flights.push(...list);
    });
    ctx.on('airport:gate', (e) => { const g = P.gates.find((q) => q.gate === e.gate); if (g) g.now = e; });
  } catch { /* מתעלמים */ }
  const getFlights = () => flights;   // נקודת החיבור ללוח הטיסות (שירותי הקרקע / ops.js יכולים להחליף את הרשימה)
  // בחוץ (מתואם עם מכונה 35, airport/landside): דלתות "יציאה · מוניות" ב-(OX+124, OZ-1.5); סככת הנוסעים של תחנת המוניות
  // (OX+160, OZ-11.8), נתיב המוניות z = OZ-20.1 (פונה מזרחה), ראש התור (OX+182)
  // הדלתות: שלוש הראשיות (x 0, ‎-9, 9) ודלתות המוניות (מפלס הנחיתות). out — הסף מבחוץ (עולם; לפני הקיר שעוצר את השחקן),
  // in — הסף מבפנים (מקומי; לפני הקיר), w — חצי רוחב המעבר
  const SILL = P.OZ - 0.95, N = [0, -1];
  const DOORS = [0, -9, 9].map((x) => ({ id: 'terminal' + x, x, to: 'door', lv: 0, in: [x, 0.75], w: 1.8 }));
  DOORS.push({ id: 'terminal-taxi', x: A.exitTaxi.x, to: 'taxi', lv: 1, in: [A.exitTaxi.x, A.exitTaxi.z + 0.7], w: A.exitTaxi.w / 2 - 0.3 });
  const TAXI = DOORS[3];
  // דלת הרכבות של אולם המיון, בחזית הרחבה (baghall/): נכנסים ויוצאים גם ברגל. n — הכיוון החוצה, sill — הסף (עולם)
  DOORS.push({ id: 'terminal-bags', x: BDOOR.apron.x, to: 'apron', lv: 0, in: [BDOOR.apron.x, 50.9], w: 2.6, n: [0, 1], sill: L.terminal.zFace + 0.95 });
  const RAMPD = DOORS[4], GLASS = DOORS.slice(0, 4), sillOf = (d) => d.sill || SILL, outOf = (d) => d.n || N;
  let bagsApi = null; const bagSim = () => { if (!bagsApi) { const sc = call('render', 'scene'), g = sc && sc.getObjectByName('airport-ground'); bagsApi = (g && g.userData.ground && g.userData.ground.sim.bags) || null; } return bagsApi; };
  const taxiW = { ...arrive([P.OX + TAXI.x, SILL], N, 'exit'), heading: 0 };     // השחקן יוצא מהדלתות (ברגל, פונה צפונה)
  const shelterW = { x: P.OX + 160, z: P.OZ - 11.8, heading: 0 };
  const laneW = { x: P.OX + 160, z: P.OZ - 20.1, heading: Math.PI / 2, head: { x: P.OX + 182, z: P.OZ - 20.1 } };
  let paxT = 0; const paxOn = new Map(); // הנוסעים של הטיסות (crowd.js): שעון, והטיסות הפעילות
  const cartBags = new Map();         // מזוודות מעגלות המטען שהגיעו כשהשחקן בחוץ: שער → כמה
  const doorW = { x: P.OX, z: P.OZ - 1.6, heading: 0 };       // מבחוץ, מול הדלת (פונים צפונה ביציאה)
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };

  let state = 'out';        // out | entering | in | exiting
  let T = null;             // המקום הבנוי (מ-LOAD), כשהשחקן בפנים
  let hintKey = '', menu = null, buildMs = 0;
  let loungePaid = false, secPassed = false, lastZ = 0, lastX = 0, bcPassed = false, cusPassed = null;
  const bought = [];
  const _pos = {};
  // r3-interior-cam: המצלמה מאחור (יוסף נראה בשכבת הטרמינל) / גוף ראשון — src/shared/interior_cam.js
  const wst = { x: 0, z: 0, y: 0, eyeY: 0, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false, seatH: 0.46 };

  function hint(h) {
    const key = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : '';
    if (key === hintKey) return;
    hintKey = key;
    const s = api('ui');
    if (s && typeof s.prompt === 'function') { try { s.prompt(h || null); } catch { /* */ } }
    else if (h) toast((h.keys || []).join(' / ') + ' — ' + h.text);
  }
  const toast = (text, icon = 'plane', ms = 3200) => call('ui', 'toast', text, { icon, ms });
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);
  const nowMin = () => tod() * 60;

  // ================= כניסה =================
  // door — באיזו דלת (DOORS; בלי — הראשית)
  async function enter(door = DOORS[0], spot = null) { // spot — [x, z, yaw] במקום הסף (חזרה מהטיסה)
    if (state !== 'out') return false;
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    state = 'entering';
    hint(null);
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    call('player', 'teleport', P.OX + door.x, door.sill ? door.sill + 0.65 : doorW.z, door.n ? 0 : Math.PI);
    call('player', 'setControlEnabled', false);
    const quick = LOAD.ready() && !ctx.sync; // כבר נבנה ברקע או מהביקור הקודם — מעבר קצר בלבד
    const ov = showOverlay('נמל התעופה טורבו סיטי', 'טרמינל 1 · נכנסים…', 0.1, { quick, engine: ctx.engine });
    const t0 = performance.now();
    try {
      const V = await LOAD.ensure({ onProgress: ov.progress });
      if (!ctx.sync) await ov.shown;
      V.people.attach(); // הדמויות משותפות לכל המקומות
      freshStart(V);
      await LOAD.run(boardSteps(V)); if (door === RAMPD && !(await V.hall.ensure())) throw new Error('אולם המיון');
      const R0 = api('render');
      R0.add(V.group);
      showFleet();
      T = V;
    } catch (e) {
      ctx.warn('הטרמינל: הבנייה נכשלה — ' + (e && e.message));
      T = null; LOAD.fail(e); ov.close(0); state = 'out';
      call('player', 'setControlEnabled', true); toast(enterSay(e));
      return false;
    }
    buildMs = Math.round(performance.now() - t0);
    const R = api('render');
    await SEE.street({ x: P.OX + (door.n ? 0 : door.x), y: P.G, z: SILL, nx: N[0], nz: N[1] });
    SEE.panes([{ x: P.OX + door.in[0], y: P.G + (door.lv ? LOWER_Y : 0) - 0.03, z: P.OZ + door.in[1] - 2.2, nx: N[0], nz: N[1], w: door.lv ? 24 : 70, h: door.lv ? 4 : 13 }], TERMINAL_LAYER);
    if (R && typeof R.setInterior === 'function') R.setInterior(TERMINAL_LAYER);
    else { const cam = call('render', 'camera'); if (cam) cam.layers.set(TERMINAL_LAYER); }
    const cam = call('render', 'camera');
    if (cam) { T.savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    { const a = arrive(door.in, outOf(door), 'enter'); if (spot) T.walker.place(spot[0], spot[1], spot[2], door.lv); else T.walker.place(a.x, a.z, door.n ? 0 : Math.PI, door.lv); }
    // r3-interior-cam: מצלמה מאחורי יוסף. שני מפלסים (צד הנחיתה): הקירות והתקרה לפי המפלס של הנקודה (y מתחת לחצי — מפלס הנחיתות)
    const YC = LOWER_Y + LOW.h; // תקרת מפלס הנחיתות
    T.tilt = 0;
    T.view = createInteriorView(ctx, {
      toWorld: (x, y, z, out) => out.set(P.OX + x, P.G + y, P.OZ + z),
      // בבאר של מדרגות נעות: מעל המדרגות ומעל המעקות; מחוץ לבאר — לא בעובי הרצפה שבין המפלסים
      block: (x, z, y) => {
        for (const k in A.wells) {
          const w = A.wells[k]; if (x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue;
          const r = A.ramps.find((q) => q.well === k), on = A.ramps.some((q) => q.well === k && z > q.z0 + 0.34 && z < q.z1 - 0.34);
          return y < rampY(r, x) + (on ? 0.35 : 1.35);
        }
        if (y > YC - 0.15 && y < 0.3) return true;
        const lv = y < YC ? 1 : 0; if (!lv && y < 2.2 && T.hall.solid(x, z)) return true; return T.walker.camBlocked(x, z, 0.2, lv, y - (lv ? LOWER_Y : 0));
      },
      ceiling: (x, z, y) => (y < YC && !(x > A.wells.A.x0 && x < A.wells.A.x1 && z > A.wells.A.z0 && z < A.wells.A.z1) && !(x > A.wells.B.x0 && x < A.wells.B.x1 && z > A.wells.B.z0 && z < A.wells.B.z1) ? YC : 3.3), // למעלה — התקרה הנמוכה ביותר (חנויות, חדרים); האולם עצמו 16 מ'
      get steer() { return !!(T && T.walker.st.ramp); }, // על המדרגות: כשמביטים הצדה המצלמה בוחרת זווית פנויה, ולא נכנסת למעקה
      layer: TERMINAL_LAYER,
    });
    T.people.place(T.walker.st.x, T.walker.st.z, door.lv);
    secPassed = false; bcPassed = false; cusPassed = null; lastZ = T.walker.st.z; lastX = T.walker.st.x;
    state = 'in';
    try { frameIn(0); } catch (e) { ctx.warn('הטרמינל: הפריים הראשון — ' + (e && e.message)); } // תקלה כאן לא משאירה את מסך המעבר
    ov.uncover(); await settled(ctx); // הפריימים הראשונים — עוד מאחורי המסך
    const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
    ov.close(wait); if (!T) return true; // יצאו כבר בזמן הפריימים הראשונים
    ctx.emit('terminal:entered', { ms: buildMs, tris: T.tris });
    if (!spot) setTimeout(() => toast('ברוכים הבאים לטרמינל · חצים/WASD — הליכה, Shift — ריצה, F — פעולה ליד דלפק או חנות', 'plane', 5200), wait + 300);
    return true;
  }

  // מה שמתאפס בכל כניסה (build רץ פעם אחת): הסרטים, האור של המפלס, והמזוודות שהגיעו בעגלות כשהשחקן היה בחוץ
  function freshStart(V) {
    V.under = 0; V.prefilled = false; V.lowOn = false; V.bridgeT = 0; V.labelT = 1; V.fleetT = 2; V.jobs.length = 0;
    V.arrDyn.reset(nowMin());
    for (const [gate, n] of cartBags) V.arrDyn.addFromCart(gate, n);
    cartBags.clear();
  }

  // הבנייה בצעדים: yield — נשימה (yield 0..1 — גם התקדמות). רצה ברקע כשמתקרבים, או מאחורי מסך המעבר
  function* build(S) {
    const tA = performance.now(), ms = {};
    // הגאומטריה והאור האפוי של שני המפלסים — ב-Worker (core/interior_jobs.js · 'terminal.geo'); בינתיים מציירים כאן את השלטים
    const { terminal, ground, stands, taxi, runway, lines, tower } = L;
    const geo = S.job('terminal.geo', { L: { terminal, ground, stands, taxi, runway, lines, tower } }).then((g) => { ms.geo = Math.round(performance.now() - tA); return g; });
    geo.catch(() => {});
    const lib = loadInterior(); lib.catch(() => {});
    yield S.CLOSE; // מכאן — עבודה בחוט הראשי: ברקע רק כשהשחקן באמת ליד הטרמינל
    const { labelSteps, createBoard, signGeometry, peopleSteps, createTermMats, bakeMap, bindTerm,
      createSky, createBridges, arrivalsLabelSteps, createArrivalsDynamic, makePropRaw, propFactory, createHeld, soloBag, createSecurity, createTripFx, createCrowd, crowdSeats } = yield lib;
    const group = new THREE.Group();
    group.name = 'airport-terminal-interior';
    group.position.set(P.OX, P.G, P.OZ);
    S.label('שלטים');
    const labels = yield* labelSteps(P);
    yield 0.3;
    const board = createBoard(P, flights, { getRenderer: () => call('render', 'renderer') }); // r4-stall-drive: רק מה שהשתנה עולה לכרטיס
    yield;
    const sky = createSky();           // הנוף בחוץ: שמיים + השרוולים (המטוסים — הצי האמיתי של traffic, בשכבה שלנו)
    yield;
    const bridges = createBridges(P);
    yield;
    const lowerGroup = new THREE.Group(); lowerGroup.name = 'terminal-lower-dyn';
    const arrDyn = createArrivalsDynamic(lowerGroup, A, getFlights, { layer: TERMINAL_LAYER });
    yield;
    const props = propFactory();
    yield 0.35;
    S.label('גאומטריה (Worker)');
    const G = yield geo, AR = G.arr; // interior_surf
    yield 0.45;
    S.label('שלטי הנחיתות');
    const arrLabels = yield* arrivalsLabelSteps(AR.signs);
    yield 0.5;
    S.label('הרכבה');
    // החומרים נשמרים (התוכניות של השיידרים נשארות מקומפלות גם אחרי שהמקום משתחרר מהזיכרון)
    if (!MATS) MATS = createTermMats(); // interior_surf
    const { U, mat, matLow, glassMat, signMat, boardMat, arrSignMat, beltMat } = MATS;
    const bake = bakeMap(G.bake); bindTerm(U, bake, group); // interior_surf
    const setMap = (m, tex, em) => { m.map = tex; if (em) m.emissiveMap = tex; m.needsUpdate = true; };
    setMap(signMat, labels.tex); setMap(boardMat, board.tex); setMap(arrSignMat, arrLabels.tex); setMap(beltMat, arrDyn.tex); setMap(props.signMat, arrLabels.tex, true);
    const mesh = (geom, m, name, order = 0) => { const o = new THREE.Mesh(geom, m); o.name = name; o.renderOrder = order; return o; };
    const parts = G.parts.map((q) => { const m = mesh(q.geo, mat, 'terminal-part-' + q.i); m.userData.i = q.i; group.add(m); return m; }); // interior_surf — חפצים קטנים, מוצגים מקרוב
    const main = mesh(G.main, mat, 'terminal-main', 1), glass = mesh(G.glass, glassMat, 'terminal-glass', 3);
    // צד הנחיתה: המפלס, המדרגות, השלטים (כולל שלטי התפעול מהקטלוג), הסרטים והשערים האוטומטיים
    const lower = mesh(AR.lower, matLow, 'terminal-lower', 1), lowerGlass = mesh(AR.lowerGlass, glassMat, 'terminal-lower-glass', 3);
    const esc = mesh(AR.esc, mat, 'terminal-escalators'), escGlass = mesh(AR.escGlass, glassMat, 'terminal-escalators-glass', 3);
    yield;
    const signs = mesh(signGeometry(G.signs.filter((s) => !s.dynamic), labels.uvOf), signMat, 'terminal-signs');
    const boards = mesh(signGeometry(G.signs.filter((s) => s.dynamic).concat(AR.dyn.filter((d) => d.cell === 'board')), board.uvOf), boardMat, 'terminal-boards');
    yield;
    const arrSigns = mesh(signGeometry(AR.signs, arrLabels.uvOf), arrSignMat, 'terminal-arr-signs');
    const beltBoards = mesh(signGeometry(AR.dyn.filter((d) => d.cell !== 'board'), arrDyn.uvOf), beltMat, 'terminal-belt-boards');
    lowerGroup.add(beltBoards);
    // כנפי הדלתות (נפתחות כשמתקרבים): הראשיות, ושני זוגות בדלתות המוניות
    const doorsUp = createSlideDoors({ xs: DOORS.slice(0, 3).map((d) => d.x), w: 4, h: 3, mat: glassMat, frame: false, glow: false });
    doorsUp.group.position.z = 0.07;
    const tw = A.exitTaxi.w / 2, doorsTaxi = createSlideDoors({ xs: [TAXI.x - tw / 2, TAXI.x + tw / 2], w: tw, h: 3, mat: glassMat, frame: false, glow: false });
    doorsTaxi.group.position.set(0, LOWER_Y, LOW.z0 + 0.04); lowerGroup.add(doorsTaxi.group);
    const gateDoors = createSlideDoors({ xs: P.gates.filter((g) => g.rot).map((g) => g.rot.x), w: 2.12, h: 2.55, mat: glassMat, frame: false, glow: false }); gateDoors.group.position.z = 51.42; // הדלתות אל השרוולים
    // אור: שמיים/קרקע + "שמש" מבעד לחלונות (בלי צל); מנורות הפנים — אפויות ובזוהר
    const hemi = new THREE.HemisphereLight(0xeaf2ff, 0x9a8f80, 1.0);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.2);
    sun.position.set(-40, 60, 120); sun.target.position.set(0, 0, 20);
    group.add(main, glass, signs, boards, sky.mesh, bridges.group, hemi, sun, sun.target, lower, lowerGlass, esc, escGlass, arrSigns, lowerGroup, doorsUp.group, gateDoors.group);
    ms.labels = Math.round(performance.now() - tA) - ms.geo;
    yield;
    const colliders = { segs: G.colliders.segs.concat(AR.colliders.segs), boxes: G.colliders.boxes.concat(AR.colliders.boxes), cams: G.colliders.cams.concat(AR.colliders.cams) };
    const hall = LIBT.createBagHall({ ctx, V: { S, group, mat }, layer: TERMINAL_LAYER, flights: getFlights, ground: bagSim, event: hallEvent });
    const trays = createSecurity(group, P.lanes), held = createHeld(group);
    const walker = createWalker(colliders, P.walkways, (x, z, lv) => (lv === 0 ? (!loungePaid && Math.abs(x - P.rooms.lounge.door) < 1.5 && Math.abs(z - P.rooms.lounge.z1) < 0.45) || hall.blocks(x, z) : arrDyn.flapBlocks(x, z)),
      { bounds: [HALL, LOW], ramps: A.ramps });
    const routeSpots = A.routes.map((r, k) => ({ kind: 'route', x: r.path[0][0], z: r.path[0][1], yaw: 0, tag: 'route', path: r.path, carry: r.carry || null, y: LOWER_Y, lv: 1, id: 9000 + k }));
    yield 0.55;
    S.label('דמויות');
    const q = call('render', 'quality');
    const makeProp = (kind, color, idx) => (kind === 'none' ? null : held.make(kind, color) || makePropRaw(kind, color, kind === 'sign' ? arrLabels.uvOf('greet-' + (idx % 8)) : null));
    const seats = crowdSeats(G.spots), crowd = createCrowd({ group, P, down: A.ramps.find((r) => r.id === 'A-down'), seats, held, layer: TERMINAL_LAYER, quality: q }); // crowd.js
    for (const e of paxOn.values()) crowd.add(e, e.t);
    const people = yield* peopleSteps(S, group, G.spots.filter((s) => !s.crowd).concat(AR.spots, routeSpots), { quality: q === 'low' ? 'low' : 'high', layer: TERMINAL_LAYER, makeProp, batch: held, onArch: (i) => archPass(i),
      spotActive: (sp) => sp.kind !== 'bagwait' || arrDyn.activeBelt(sp.belt) });
    ms.people = Math.round(performance.now() - tA) - ms.geo - ms.labels;
    yield 0.75;
    // החפצים שביד (מזוודה, עגלה, שלט): אחד מכל סוג, מוסתר — כדי שהמאגרים והתוכניות שלהם יהיו מוכנים לפני שדמות מופיעה איתם
    const propWarm = new THREE.Group(); propWarm.name = 'terminal-prop-warm'; propWarm.visible = false;
    for (const k of ['sign']) propWarm.add(makeProp(k, '#c2333a', 0));
    group.add(propWarm);
    getTrip(); const tripBag = soloBag('#ff5a24'); const tripFx = createTripFx(group, tripBag);
    const actions = makeActions(); for (const a of actions) { a.y = a.lv ? LOWER_Y : 0; a.mark = a.menu !== 'exit' && a.menu !== 'taxi'; } // interior_surf
    const marks = createActionMarks(actions, { layer: TERMINAL_LAYER, y: 0.03 }); group.add(marks.mesh); // interior_surf
    group.traverse((obj) => { obj.layers.set(TERMINAL_LAYER); if (obj.isMesh) { obj.castShadow = false; obj.receiveShadow = false; obj.userData.shadow = false; obj.userData.tcShadowSet = true; } });
    group.updateMatrixWorld(true);
    yield;
    const V = { group, G, AR, U, mat, glassMat, main, glass, labels, board, signs, boards, signMat, boardMat, sky, bridges, hemi, sun, walker, people, ms, tris: G.tris + AR.tris,
      lower, lowerGlass, esc, escGlass, arrLabels, arrSigns, arrDyn, lowerGroup, beltBoards, doorsUp, doorsTaxi, jobs: [], actions, parts, marks, bake, trays, held, tripFx, crowd, gateDoors, hall }; // interior_surf
    yield* boardSteps(V);
    applyLight(V, tod());
    // הכרטיס: מאגרים, אטלסים ברצועות, תוכניות (גם של המטוסים בחוץ)
    S.label('כרטיס');
    yield* S.warm(group, { layer: TERMINAL_LAYER, extra: [findFleet(), findApron()] });
    yield 0.92; // interior_surf: אין מפת סביבה — ההשתקפות ברצפה באה מהמפה האפויה
    ms.total = Math.round(performance.now() - tA);
    return V;
  }
  const rendererOf = () => call('render', 'renderer');
  function* boardSteps(V) { const it = V.board.updateSteps(nowMin()); if (it) yield* it; const gs = V.labels.gateSteps(rendererOf); if (gs) yield* gs; }
  // המטוסים בחוץ: הצי של התנועה (InstancedMesh) — גם בשכבה שלנו
  let fleet = null, apron = null, apronOn = false, fleetOn = false;
  function findFleet() {
    if (!fleet || !fleet.parent) { const sc = call('render', 'scene'); fleet = (sc && sc.getObjectByName('airport-fleet')) || null; }
    return fleet;
  }
  const findApron = () => { if (!apron || !apron.parent) { const sc = call('render', 'scene'); apron = (sc && sc.getObjectByName('airport-ground')) || null; } return apron; };
  function showFleet() {
    const sky = !T || T.sky.mesh.visible; if (findFleet() && (sky || fleetOn)) { fleetOn = sky; fleet.traverse((o) => { if (sky) o.layers.enable(TERMINAL_LAYER); else o.layers.disable(TERMINAL_LAYER); }); } // במפלס הנחיתות אין חלונות — המטוסים לא מצוירים
    findApron(); // רכבי השירות: עגלות המזוודות, המסוע, הגורר
    const on = !!T && T.walker.st.lv === 0 && (T.walker.st.z > 38 || T.walker.st.x < -146); if (apron && (on || apronOn)) { apronOn = on; apron.traverse((o) => { if (on) o.layers.enable(TERMINAL_LAYER); else o.layers.disable(TERMINAL_LAYER); }); } // נראים רק מצד החלונות
  }

  // שחרור מהזיכרון (המקום הישן ביותר, או איכות אחרת). החומרים עצמם נשמרים (MATS)
  function dropAll(V) {
    try { V.people.detach(); } catch { /* */ }
    for (const m of [V.main, V.glass, V.signs, V.boards, V.lower, V.lowerGlass, V.esc, V.escGlass, V.arrSigns, V.beltBoards]) if (m && m.geometry) m.geometry.dispose();
    for (const m of V.parts) m.geometry.dispose(); V.marks.dispose(); V.bake.dispose(); // interior_surf
    for (const x of [V.arrLabels, V.arrDyn, V.labels, V.board, V.sky, V.bridges, V.doorsUp, V.doorsTaxi, V.trays, V.held, V.tripFx, V.crowd, V.gateDoors, V.hall]) x.dispose();
  }
  const LOAD = createInteriorLoader(ctx, { id: 'terminal', build, drop: dropAll, variant: () => (call('render', 'quality') === 'low' ? 'low' : 'high') });
  // היציאה: יורד מהסצנה, ונשאר בזיכרון לכניסה הבאה
  function leave(keepHall = false) {
    if (!T) return;
    const R = api('render');
    if (T.view) { T.view.release(); T.view = null; }
    try { T.people.detach(); } catch { /* */ } T.hall.leave(keepHall);
    if (R) R.remove(T.group);
    T = null;
    LOAD.release();
  }

  // ================= הדלתות: נכנסים ויוצאים בהליכה (core/walkdoor.js) =================
  for (const d of DOORS) {
    d.enter = walkDoor(ctx, { id: d.id, name: 'נמל התעופה טורבו סיטי', at: [P.OX + d.x, sillOf(d)], out: outOf(d), vis: d.n ? 6 : 4, spots: DOORS.map((q) => ({ x: P.OX + q.x, z: sillOf(q) })), side: 'enter', go: () => { enter(d); } });
    d.exit = walkDoor(ctx, { id: d.id + '-exit', at: d.in, out: outOf(d), halfW: d.w, y: d.lv ? LOWER_Y : 0, side: 'exit', go: () => { exit(d.to, { smooth: true, door: d }); } });
  }
  // הדלתות מבחוץ: משקוף, כנפי זכוכית שנפתחות ואור מבפנים (החזית עצמה — קיר מסך אטום)
  const front = createSlideDoors({ xs: GLASS.map((d) => d.x), w: 4, h: 3, signs: ['כניסה · טרמינל 1', 'כניסה', 'כניסה', 'מוניות · נחיתות'] });
  front.group.name = 'terminal-front-doors';
  front.group.position.set(P.OX, P.G, P.OZ - 0.2);
  front.group.visible = false;
  if (env && env.extra) env.extra.push(front.group);
  const rampDoor = createRampDoor({ x: P.OX + RAMPD.x, y: P.G, z: L.terminal.zFace }); rampDoor.group.visible = false; if (env && env.extra) env.extra.push(rampDoor.group); let rampA = 0;
  const pose = { x: 0, z: 0, foot: true };
  // מבחוץ רואים את האולם עצמו, ומבפנים את הרחוב שמול הדלת (shared/see_through.js)
  const SEE = seeThrough(ctx), seeKey = (q) => (q.lv ? 'terminal-low' : 'terminal');
  GLASS.forEach((q) => SEE.door(q.id, { key: seeKey(q), x: P.OX + q.x, y: P.G + 0.02, z: P.OZ - 0.08, nx: N[0], nz: N[1], w: 3.96, h: 2.98 }));
  function lookIn() {
    if (SEE.off || !LOAD.ready()) return; const V = LOAD.value(); if (!V) return;
    for (const q of [DOORS[0], TAXI]) if (!SEE.has(seeKey(q))) SEE.inside(seeKey(q), { objs: [V.group], layer: TERMINAL_LAYER, x: P.OX + q.in[0], y: P.G + (q.lv ? LOWER_Y : 0), z: P.OZ + q.in[1] - 0.6, nx: N[0], nz: N[1], w: 3.96, h: 2.98, box: [-26, 26, q.lv ? 4.2 : 12, q.lv ? 18 : 26], skip: 0.7, alive: () => state === 'out' && LOAD.ready(), pose: () => { applyLight(V, tod()); } });
  }

  // ================= הטיול (trip.js): כרטיס, מזוודה, בידוק, שער, טיסה, וחזרה דרך הכבודה והמוניות =================
  let trip = null, tripSaved = null;
  function getTrip() {
    if (trip || !LIBT) return trip;
    trip = LIBT.createTrip({ ctx, P, A, L, call, toast, nowMin, skip, flights: getFlights, where: () => (T ? T.walker.st : null), lowY: LOWER_Y, belts: () => { if (T) T.arrDyn.onOwn = () => trip.onBelt(); return T ? T.arrDyn : null; }, bags: bagSim, pay: (item, price) => buy('trip', item, price), reset: () => { secPassed = false; } });
    if (tripSaved) { trip.load(tripSaved); tripSaved = null; }
    return trip;
  }
  // עולים למטוס: יורדים מהסצנה של הטרמינל (המטוס ממריא בעולם האמיתי), ובסוף נכנסים אל מפלס הנחיתות
  async function boardPlane() {
    const why = call('missions', 'noSleep'); if (why) { toast(why, 'plane', 3600); return; }
    state = 'flying'; hint(null); closeMenu();
    const cover = (sub) => showOverlay('נמל התעופה טורבו סיטי', sub, 0.4, { quick: false, engine: ctx.engine, row: ['עלייה למטוס', 'המראה', 'נחיתה', 'מזוודות'] });
    await trip.board(async () => {
      const ov = cover('עולים למטוס…'); if (!ctx.sync) await ov.shown;
      const R = api('render'), cam = call('render', 'camera'); SEE.panes(null); if (R && typeof R.setInterior === 'function') R.setInterior(0); else if (cam) cam.layers.set(0);
      if (cam && T.savedNear != null) { cam.near = T.savedNear; cam.updateProjectionMatrix(); }
      trip.hide(); leave(); call('player', 'teleport', doorW.x, doorW.z, 0); call('player', 'setControlEnabled', false); ov.close(700);
    }, async () => {
      state = 'out'; const ok = await enter(TAXI, [46, 38.4, Math.PI / 2]); if (!ok) { call('render', 'setCameraOverride', null); call('player', 'setControlEnabled', true); }
    });
  }

  // ================= יציאה =================
  // to: 'door' (הדלת הראשית) | 'taxi' (דלתות "יציאה · מוניות" של אולם הנחיתות → תחנת המוניות שבחוץ)
  // smooth — הדלת או המקש: קודם המסך נסגר ורק אז מחליפים מקום. בלי — מיד (קפיצה במפה, משימה: מי שקורא מזיז את השחקן אחר כך)
  let leaving = null; // יציאה חלקה שמחכה למסך
  function exit(to = 'door', { smooth = false, door = to === 'taxi' ? TAXI : DOORS[0] } = {}) {
    if (state === 'exiting' && leaving && !smooth) { swapOut(leaving, door); return true; }
    if (state !== 'in') return false;
    state = 'exiting';
    hint(null); closeMenu();
    const ov = showOverlay('נמל התעופה טורבו סיטי', to === 'taxi' ? 'יוצאים לתחנת המוניות…' : to === 'apron' ? 'יוצאים לרחבה…' : 'יוצאים מהטרמינל…', 0, { quick: !ctx.sync, engine: ctx.engine });
    if (smooth && !ctx.sync) { leaving = ov; ov.shown.then(() => { if (leaving === ov) swapOut(ov, door); }); return true; }
    swapOut(ov, door);
    return true;
  }
  // r10-taxi: יוצאים לתחנת המוניות, ושם נפתח מסך היעדים של מוניות טורבו (systems/taxi)
  let cabT = 0;
  function cab() { if (!api('taxi')) { exit('taxi', { smooth: true }); return; } cabT = performance.now(); exit('taxi', { smooth: true }); }
  const to0 = (door) => door.to;
  function swapOut(ov, door) {
    leaving = null;
    const R = api('render');
    SEE.panes(null);
    if (R && typeof R.setInterior === 'function') R.setInterior(0);
    else { const cam = call('render', 'camera'); if (cam) cam.layers.set(0); }
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && T && T.savedNear != null) { cam.near = T.savedNear; cam.updateProjectionMatrix(); }
    if (trip) { if (to0(door) === 'taxi') trip.event('exit'); trip.hide(); }
    leave(door === RAMPD);
    const o = arrive([P.OX + door.x, sillOf(door)], outOf(door), 'exit'), to = door.to; // מעבר לסף, בכיוון ההליכה החוצה
    call('player', 'teleport', o.x, o.z, door.n ? Math.PI : 0);
    call('player', 'setControlEnabled', true);
    state = 'out';
    ov.close(450);
    ctx.emit('terminal:exited', { to });
    if (to === 'taxi' && cabT && performance.now() - cabT < 8000) { cabT = 0; const go = () => call('taxi', 'open', {}); if (ctx.sync) go(); else setTimeout(go, 750); } else if (to === 'taxi') setTimeout(() => toast('תחנת המוניות של הטרמינל · נוסעים יוצאים מאולם הנחיתות עם מזוודות', 'car', 4200), 600);
  }

  // ================= פעולות =================
  function money() { return call('economy', 'money') || 0; }
  function buy(shop, item, price) {
    const ok = call('economy', 'spend', price, 'terminal:' + shop);
    if (ok) { bought.push({ shop, item, price }); toast(`קנית ${item} · ₪${price}`, 'shop'); ctx.emit('terminal:bought', { shop, item, price }); }
    else toast(`אין מספיק כסף — ${item} עולה ₪${price}`, 'coin');
    return !!ok;
  }
  function skip(minutes, text) {
    const t = call('core', 'time') || {};
    let h = (Number.isFinite(t.tod) ? t.tod : tod()) + minutes / 60, day = Number.isFinite(t.day) ? t.day : null;
    if (h >= 24) { h -= 24; if (day != null) day++; }
    if (day != null) call('core', 'setTime', h, day); else call('core', 'setTime', h);
    if (text) toast(text, 'clock');
  }
  function flightLine(f) {
    if (!f) return 'אין טיסה קרובה';
    const st = STATUS[statusOf(f, nowMin())];
    return `${f.code} ${f.num} ל${f.city} · ${hhmm(f.t + f.late)} · שער ${f.gate} · ${st.he}`;
  }
  const ahead = (f) => f.kind === 'dep' && f.st !== 'gone' && f.st !== 'dep';   // עוד לא יצאה
  const nextOf = (pred) => flights.find((f) => ahead(f) && pred(f)) || null;
  const shopMenu = (id, name, items, sit = false) => ({ title: name, opts: items.map((it) => ({ label: `${it[0]} · ₪${it[1]}`, run: () => buy(id, it[0], it[1]) }))
    .concat(sit ? [{ label: `${EAT_SIT.label} (${EAT_SIT.minutes} דק׳) · ₪${EAT_SIT.price}`, run: () => { if (buy(id, EAT_SIT.label, EAT_SIT.price)) { sitNear(); skip(EAT_SIT.minutes, 'ישבת ואכלת · הזמן עבר'); } } }] : []) });
  // r3-interior-cam: לשבת על המושב הפנוי הקרוב (עד 12 מ') — יוסף נראה יושב באמת, לא באוויר
  const sitNear = (maxD = 12) => {
    const st = T.walker.st;
    const free = T.G.spots.filter((s) => s.kind === 'sit' && !s.crowd && Math.hypot(s.x - st.x, s.z - st.z) < maxD && !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z))
      .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
    if (free) T.walker.place(free.x, free.z, free.yaw);
    T.walker.sit(true);
  };
  const sitAtGate = (gate) => {
    const seats = T.G.spots.filter((s) => s.kind === 'sit' && !s.crowd && s.tag === 'gate-' + gate);
    const st = T.walker.st;
    const free = seats.filter((s) => !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z)).sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
    if (free) { T.walker.place(free.x, free.z, free.yaw); T.walker.sit(true); }
  };

  // הדלפק: כרטיס, ואחר כך מסירת המזוודה
  function tripDesk(id) {
    const tp = getTrip(); if (!tp) return []; const a = tp.active(), c = AIRLINES[id] && AIRLINES[id].color;
    if (a && a.airline === id && a.step === 'bag' && !a.wait) return [{ label: 'למסור את המזוודה ולקבל כרטיס עלייה', item: { note: `${a.code} ${a.num} ל${a.city} · שער ${a.gate}`, verb: 'למסור', art: { kind: 'suitcase', c } }, run: () => tp.dropBag() }];
    if (a) return []; const f = tp.next(id);
    // המטוס של החברה הזאת עוד לא נחת, או שכבר לא מספיקים לשער: הפקיד אומר מי טס עכשיו
    if (!f) { const q = tp.next(), say = q && `${airlineOf(q.airline).name} ל${q.city} · ${hhmm(q.t + q.late)} · שער ${q.gate}`; return q ? [{ label: 'איזו טיסה אפשר לתפוס עכשיו?', item: { note: say, verb: 'לשאול', art: { kind: 'plane', c } }, run: () => toast('אפשר להספיק: ' + say, 'plane', 5200) }] : []; }
    return [{ label: `לטוס ל${f.city} · הלוך וחזור · ₪${tp.TICKET}`, item: { name: `לטוס ל${f.city}`, price: tp.TICKET, note: `${f.code} ${f.num} · ${hhmm(f.t + f.late)} · שער ${f.gate} · הלוך וחזור`, verb: 'לקנות כרטיס', art: { kind: 'plane', c } }, run: () => tp.buy(id) }];
  }
  const airlineOf = (id) => (isOurs(id) ? { ...AIRLINES[id], name: AIR_NAME, code: AIRCO.code } : AIRLINES[id]);
  function makeActions() {
    const AC = [];
    const add = (id, x, z, r, text, menuFn, keys = ['F'], lv = 0) => AC.push({ id, x, z, r, text, menu: menuFn, keys, lv });
    add('info', P.counters.info.x, P.counters.info.z - 1.4, 2.6, 'מודיעין — לשאול', () => ({
      title: 'מודיעין · איך אפשר לעזור?', opts: [
        { label: 'מה הטיסה הבאה?', run: () => toast('הטיסה הבאה: ' + flightLine(nextOf(() => true)), 'plane', 5200) },
        { label: 'מה יש בטרמינל?', run: () => toast("צ'ק-אין לפני הבידוק · אחריו: דיוטי פרי, חנויות, מתחם המזון (מזרח), חדר תפילה ושירותים (מערב), טרקלין, ושערים 1–8 מול החלונות", 'map', 7000) },
        { label: 'חברת התעופה "טורבו אוויר" — לקנות או לנהל', run: () => call('ui', 'openPhone', 'bizinfo', { id: 'co_air', title: 'טורבו אוויר' }) },
        { label: 'איפה חדר התפילה?', run: () => toast('אחרי הבידוק, פונים מערבה (שמאלה) — ליד שירותים ופינת הילדים', 'map', 4500) },
      ],
    }));
    add('board', P.board.x, P.board.z - 3.5, 3.6, 'לקרוא את לוח הטיסות', () => {
      const rows = T.board.rows(nowMin(), 'dep', 99).filter((r) => r.st !== 'gone' && r.st !== 'dep').slice(0, 3);   // מה שעוד לא יצא
      toast(!rows.length ? 'אין המראות כרגע' : 'המראות: ' + rows.map((r) => `${r.time} ${r.city} (שער ${r.gate}, ${r.status})`).join(' · '), 'plane', 6500);
      return null;
    });
    for (const ck of P.checkin) {
      const a = airlineOf(ck.airline);
      add('ck-' + ck.airline, ck.x, 17.6, 5.5, `צ'ק-אין ${a.name}`, () => ({
        title: `${a.name} (${a.code}) · צ'ק-אין`, opts: [
          { label: 'לבדוק את הטיסה הבאה', item: { note: flightLine(nextOf((f) => f.airline === ck.airline)), verb: 'לבדוק', art: { kind: 'plane', c: AIRLINES[ck.airline] && AIRLINES[ck.airline].color } }, run: () => toast(`${a.name}: ` + flightLine(nextOf((f) => f.airline === ck.airline)), 'plane', 5200) },
          ...tripDesk(ck.airline),
          { label: 'כמה מותר במזוודה?', item: { note: 'מזוודה אחת ותיק יד', verb: 'לשאול', art: { kind: 'suitcase', c: AIRLINES[ck.airline] && AIRLINES[ck.airline].color } }, run: () => toast('מזוודה אחת עד 23 ק"ג, ותיק יד עד 8 ק"ג. נסיעה טובה!', 'briefcase', 4200) },
        ],
      }));
    }
    add('hotel', P.counters.hotel.x, P.counters.hotel.z - 1.0, 2.8, `${HOTEL.name} — קבלה`, () => ({
      title: `${HOTEL.name} · לישון`, opts: SLEEP.map(([k, name]) => ({ label: `${name} · ₪${sleepPrice(k)}`, item: { name, price: sleepPrice(k), verb: 'לישון', say: k === 'morning' ? 'חדר שקט, והשכמה בשבע' : 'תנומה בין טיסות', art: { kind: k === 'morning' ? 'bed' : k === 'h2' ? 'pillow' : k === 'h4' ? 'clock' : 'lamp' } }, run: () => {
        { const why = call('missions', 'noSleep'); if (why) { toast(why, 'bed', 3600); return; } } // לפני התשלום
        if (!buy(HOTEL.id, `${HOTEL.name} — ${name}`, sleepPrice(k))) return;
        const t = call('core', 'time') || {};
        if (k === 'morning') { const d = Number.isFinite(t.day) ? (t.tod >= 7 ? t.day + 1 : t.day) : null; if (d != null) call('core', 'setTime', 7, d); else call('core', 'setTime', 7); }
        else skip(Number(k.slice(1)) * 60);
        call('core', 'save', 'auto');
        toast(k === 'morning' ? 'לילה טוב… בוקר טוב! השעה ‎07:00 — המשחק נשמר' : `ישנת ${name} במלון השדה — המשחק נשמר`, 'home', 4000);
      } })),
    }));
    add('rental', P.counters.rental.x, P.counters.rental.z + 1.6, 3.6, 'השכרת רכב · מוניות', () => ({
      title: 'השכרת רכב · מוניות', opts: [
        { label: `להזמין מונית (פתיחה ₪${TAXI_BASE} + מונה)`, item: { name: 'מונית לכל מקום', note: `פתיחה ₪${TAXI_BASE}, ואחר כך לפי המונה. בוחרים לאן, ואם לצפות בנסיעה או להגיע מיד`, verb: 'להזמין מונית', art: { car: { type: 'turbo_taxi', color: '#f2b51c' } } }, run: () => cab() },
        { label: 'לשאול על השכרת רכב', item: { verb: 'לשאול', art: { car: { type: 'polo', color: '#2f6fd0' } } }, run: () => toast('רכבים קונים בסוכנות הרכב, בשדרות הנהר. היא מסומנת במפה', 'car', 4500) },
      ],
    }));
    add('atm', 122.5, 2.6, 1.8, 'כספומט — יתרה', () => { toast(`היתרה שלך: ₪${money()}`, 'coin'); return null; });
    add('lost', P.counters.lost.x, P.counters.lost.z - 1.0, 2.6, 'אבידות ומציאות', () => { toast('לא נמצאו אבידות על שמך. נסיעה טובה!', 'briefcase'); return null; });
    add('cafe', P.rooms.cafe.x0 + 9, P.rooms.cafe.z0 + 3.4, 3.2, `${CAFE.name} — לקנות`, () => shopMenu(CAFE.id, CAFE.name, CAFE.items, true));
    for (const s of P.shops) {
      const big = s.id === 'apt-dutyfree';
      add('shop-' + s.id, s.x, big ? (s.z0 + s.z1) / 2 : (s.z0 + s.z1) / 2 + 1.5, big ? 9 : 5.5, `לקנות ב${s.name}`, () => shopMenu(s.id, s.name, s.items, s.id === 'apt-bakery'));
    }
    for (const f of P.food) add('food-' + f.id, f.x, f.z1 + 1.2, 3.0, `${f.name} — להזמין`, () => shopMenu(f.id, f.name, f.items, f.id === 'gatecafe'));
    for (const rk of ['wcAir', 'wcLand']) { const r = P.rooms[rk]; add(rk, r.door, r.z1 + (rk === 'wcAir' ? 1.0 : 1.0), 2.4, 'שירותים', () => ({ title: 'שירותים', opts: [{ label: 'להיכנס (כמה דקות)', run: () => skip(3, 'רעננת · אפשר להמשיך') }] })); }
    { const r = P.rooms.prayer; add('prayer', (r.x0 + r.x1) / 2, r.z0 + 6.5, 4.5, 'חדר תפילה', () => ({ title: 'חדר תפילה', opts: [{ label: 'לשבת בשקט כמה דקות', run: () => { sitNear(); skip(10, 'שקט… חדר התפילה פתוח כל היום'); } }] })); }
    { const r = P.rooms.lounge; add('lounge', r.door, r.z1 + 1.2, 2.4, 'טרקלין עסקים', () => (loungePaid ? { title: 'טרקלין עסקים', opts: [{ label: 'הכניסה כבר שולמה — להיכנס', run: () => {} }] } : { title: 'טרקלין עסקים', opts: [{ label: `כניסה לטרקלין · ₪${LOUNGE.price} (קפה ומאפה חופשי)`, run: () => { if (buy('lounge', 'כניסה לטרקלין', LOUNGE.price)) { loungePaid = true; toast('ברוכים הבאים לטרקלין · הדלת פתוחה', 'trophy'); } } }] }));
      add('lounge-bar', r.x1 - 4, (r.z0 + r.z1) / 2 - 1, 2.6, 'הבר של הטרקלין', () => ({ title: 'הבר של הטרקלין (חופשי)', opts: [{ label: 'קפה ועוגה', run: () => toast('קפה ועוגה — על חשבון הטרקלין', 'shop') }, { label: 'לנוח חצי שעה בכורסה', run: () => { sitNear(); skip(30, 'נחת חצי שעה בכורסה'); } }] })); }
    for (const g of P.gates) {
      const rx = g.rot ? g.rot.x : g.x - 12, dx = rx + 3.6;
      // הטיסה שהשער מציג עכשיו — מתחלפת עם המטוס
      add('gate-' + g.gate, dx, 48.4, 2.8, `שער ${g.gate} — דלפק`, () => { const q = T.board.nextFor(g.gate, nowMin()), f = q && q.f, air = f && airlineOf(f.airline), c = f && AIRLINES[f.airline] && AIRLINES[f.airline].color, line = !f ? 'אין טיסה כרגע' : f.kind === 'dep' ? flightLine(f) : f.st === 'atgate' ? `המטוס מ${f.city} הגיע (${f.code} ${f.num}) · אין ממנו המראה עכשיו` : `מחכים למטוס מ${f.city} · ${f.code} ${f.num} · ${hhmm(f.t + f.late)}`, soon = trip && trip.waitGate(g.gate); return {
        title: `שער ${g.gate}${air ? ' · ' + air.name : ''}`, opts: [
          ...(trip && trip.atGate(g.gate) ? [{ label: `לעלות למטוס ל${trip.active().city}`, item: { note: 'סורקים את כרטיס העלייה, והולכים בשרוול', verb: 'לעלות', art: { kind: 'plane', c } }, run: () => { boardPlane(); } }] : []),
          ...(soon ? [{ label: 'מתי עולים למטוס?', item: { note: soon, verb: 'לשאול', art: { kind: 'plane', c } }, run: () => toast(soon, 'plane', 4200) }] : []),
          { label: `לבדוק את הטיסה משער ${g.gate}`, item: { note: f ? line : '', verb: 'לבדוק', art: { kind: 'plane', c } }, run: () => toast(`שער ${g.gate}: ` + line, 'plane', 5200) },
          { label: 'לשבת ולחכות לטיסה (חצי שעה)', item: { name: 'לשבת ולחכות לטיסה', note: 'חצי שעה ליד החלון', verb: 'לשבת', art: { kind: 'chair' } }, run: () => { sitAtGate(g.gate); skip(30, 'חצי שעה ליד החלון — המטוסים בחוץ'); } },
        ],
      }; });
    }
    arrivalActions(add);
    return AC;
  }
  // ---------- הפעולות של צד הנחיתה (מפלס 1) ----------
  function arrivalActions(add) {
    const L1 = (id, x, z, r, text, fn, keys = ['F']) => add(id, x, z, r, text, fn, keys, 1);
    for (const b of A.booths) L1('bc-' + b.i, XBC - 1.0, b.z + 1.7, 1.6, b.crew ? 'ביקורת גבולות — נתיב צוות' : 'ביקורת גבולות — להציג דרכון', () => {
      bcPassed = true; ctx.emit('terminal:border', { booth: b.i });
      toast(b.crew ? 'נתיב הצוות: תעודת צוות ✓ · עבור' : `תא ${b.i + 1}: "ברוך הבא לטורבו סיטי!" — חותמת בדרכון ✓`, 'check', 3800); return null;
    });
    for (const c of A.carousels) L1('belt-' + c.n, c.x, c.z0 - c.r - 2.3, 2.6, `לוח סרט ${c.n} — לקרוא`, () => {
      const rows = T.arrDyn.rows(c.n, nowMin());
      toast(`סרט ${c.n}: ` + (rows.length ? rows.map((r) => `${r.code} ${r.num} מ${r.city} — ${r.status}`).join(' · ') : 'אין טיסה כרגע'), 'briefcase', 6000); return null;
    });
    L1('trolley', A.trolleys[0].x + 1.0, (A.trolleys[0].z0 + A.trolleys[0].z1) / 2, 2.2, 'עגלות מזוודות', () => { toast('עגלות מזוודות — חינם. יש גם ליד הסרט השני', 'briefcase', 3200); return null; });
    L1('lostbag', A.lostBag.x, A.lostBag.z - 1.1, 2.4, 'אבידות ומציאות — כבודה', () => ({ title: 'אבידות ומציאות · דיווח על כבודה', opts: [
      { label: 'המזוודה שלי לא הגיעה', run: () => toast('נרשם. כשהמזוודה תגיע — נשלח אותה עד הבית. מספר תיק: TC-' + (1000 + Math.floor(nowMin()) % 9000), 'briefcase', 5200) },
      { label: 'מאיזה סרט יוצאת הטיסה שלי?', run: () => toast('שערים 1–3 → סרט 1 · שערים 4–5 → סרט 2 · שערים 6–8 → סרט 3', 'map', 5200) },
    ] }));
    L1('customs', A.customs.table.x - 1.6, (A.customs.table.z0 + A.customs.table.z1) / 2 - 1.2, 2.0, 'מכס — יש מה להצהיר', () => ({ title: 'המכס · הנתיב האדום', opts: [
      { label: 'להצהיר על מתנות (פטור עד ₪3,000)', run: () => { cusPassed = 'red'; toast('ההצהרה נרשמה — אין מה לשלם. אפשר לצאת', 'check', 4200); ctx.emit('terminal:customs', { lane: 'red' }); } },
      { label: 'לפתוח את המזוודה לבדיקה', run: () => { cusPassed = 'red'; toast('הכול תקין. "שיהיה ביקור נעים!"', 'check', 3800); ctx.emit('terminal:customs', { lane: 'red' }); } },
    ] }));
    L1('arr-rental', A.rental.x, A.rental.z + 1.8, 3.0, 'השכרת רכב · מוניות', () => ({ title: 'השכרת רכב · מוניות', opts: [
      { label: `מונית לכל מקום (פתיחה ₪${TAXI_BASE} + מונה) — לצאת לתחנה ולבחור יעד`, run: () => cab() },
      { label: 'לשאול על השכרת רכב', run: () => toast('רכבים קונים בסוכנות הרכב, בשדרות הנהר. היא מסומנת במפה', 'car', 4500) },
    ] }));
    L1('arr-atm', 147, 3.4, 1.6, 'כספומט — יתרה', () => { toast(`היתרה שלך: ₪${money()}`, 'coin'); return null; });
    L1('arr-cafe', 105, ZB - 3.2, 3.2, 'קפה הנחיתות — לקנות', () => shopMenu('arrcafe', 'קפה הנחיתות', CAFE.items, true));
    L1('arr-board', A.board.x, A.board.z - 2.2, 3.0, 'לקרוא את לוח הנחיתות', () => {
      const rows = T.board.rows(nowMin(), 'arr', 4);
      toast('נחיתות: ' + rows.map((r) => `${r.time} מ${r.city} (${r.code} ${r.num}, ${r.status})`).join(' · '), 'plane', 6500); return null;
    });
    L1('crew-board', A.rooms.crew.x0 + 1.4, 11.8, 2.2, 'לוח התדריך — מזג אוויר · נתיבים · NOTAM', () => {
      const w = call('weather', 'state') || call('weather', 'current') || null;
      const nxt = nextOf(() => true);
      toast(`תדריך: ${w && w.kind ? 'מזג אוויר — ' + w.kind + ' · ' : ''}מסלול פעיל 09 · הטיסה הבאה: ${flightLine(nxt)}`, 'plane', 6500); return null;
    });
    L1('staff-kitchen', A.rooms.staff.x1 - 1.6, 11.5, 2.0, 'מטבחון העובדים', () => ({ title: 'מטבחון · לעובדים', opts: [{ label: 'כוס קפה (5 דקות)', run: () => skip(5, 'קפה של עובדים — חזק במיוחד') }] }));
    for (const rk of ['wcBag', 'wcArr']) { const r = A.rooms[rk]; L1(rk, rk === 'wcBag' ? r.x0 - 1.0 : r.door, rk === 'wcBag' ? r.door : r.z1 + 1.0, 2.0, 'שירותים', () => ({ title: 'שירותים', opts: [{ label: 'להיכנס (כמה דקות)', run: () => skip(3, 'רעננת · אפשר להמשיך') }] })); }
  }
  // נכנסו לאולם המיון: סיור. מי שיוצא ממנו לטיילת עובר בגלאי העובדים, וזה הבידוק שלו
  function hallEvent(k) { if (k === 'hall') toast('אולם מיון המזוודות · הולכים בשביל הירוק, הרכבות עוברות', 'briefcase', 4200); }
  // מישהו עבר בגלאי: האור נדלק ירוק וצפצוף קצר (כששומעים)
  function archPass(i) {
    if (!T) return; T.trays.pass(i); const st = T.walker.st, d = Math.hypot(st.x - P.lanes[i].arch, st.z - ZSEC);
    if (st.lv === 0 && d < 20) call('audio', 'play', 'ding', { volume: 0.32 * (1 - d / 22) });
  }
  function nearestAction(x, z) {
    let best = null, bd = 1e9;
    const lv = T.walker.st.lv;
    for (const a of T.actions) {
      if ((a.lv || 0) !== lv || a.menu === 'exit' || a.menu === 'taxi') continue; // יוצאים בהליכה, דרך הדלת
      if (a.id === 'lounge-bar' && !loungePaid) continue;
      const d = Math.hypot(x - a.x, z - a.z);
      if (d < a.r && d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function openAction(a) {
    const m = a.menu();
    if (!m) return;
    menu = { id: 'terminal:' + a.id, action: a.id, opts: m.opts };
    call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'auto' });
    ctx.emit('terminal:menu', { id: a.id, title: m.title, options: m.opts.map((o) => o.label) });
  }
  function closeMenu() { if (menu) { call('ui', 'closeChoice', menu.id); menu = null; } }
  ctx.on('ui:choice', (e) => {
    if (!menu || !e || e.id !== menu.id) return;
    const m = menu; menu = null;
    const o = m.opts[e.choice];
    if (o && state === 'in') { try { o.run(); } catch (err) { ctx.warn('הטרמינל: פעולה — ' + (err && err.message)); } }
  });

  // ================= בכל צעד =================
  const Z = farSleep();
  function stepOut(dt) {
    if (Z.skip()) return;
    const Pl = api('player');
    const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position && Pl.position());
    if (!p) return;
    let d = 1e9; for (const q of DOORS) d = Math.min(d, Math.hypot(p.x - P.OX - q.x, p.z - sillOf(q)));
    LOAD.approach(d); if (d < 60) lookIn(); else if (d > 120 && LOAD.ready()) { const V = LOAD.value(); if (V) V.hall.away(d); } // מתקרבים — הבנייה מתחילה ברקע
    const mode = call('player', 'mode');
    front.group.visible = d < 160;
    pose.x = p.x; pose.z = p.z; pose.foot = mode === 'foot';
    DOORS.forEach((q, i) => { q.enter.step(dt, d < 60 && state === 'out' ? pose : null); if (i < 4) front.set(i, q.enter.amount); });
    { const dr = Math.hypot(p.x - P.OX - RAMPD.x, p.z - RAMPD.sill), B = dr < 220 ? bagSim() : null, want = RAMPD.enter.amount > 0 || (B && B.atDoor()) ? 1 : 0; rampDoor.group.visible = dr < 220 && p.z > L.terminal.zFace - 8; rampA += Math.sign(want - rampA) * Math.min(Math.abs(want - rampA), dt * 0.9); rampDoor.set(rampA); if (rampDoor.group.visible) Z.seen(d); }
    if (state !== 'out') return;
    // ברכב שעצר ליד הכניסה: יוצאים מהרכב ונכנסים ברגל
    if (mode === 'drive' && d < CAR_R && Math.abs(p.kmh || 0) < 6) hint({ keys: ['E'], text: 'לצאת מהרכב', sub: 'הכניסה לטרמינל — ברגל, בדלת' });
    else if (hintKey) hint(null);
    if (DOORS.every((q) => q.enter.amount === 0)) Z.seen(d);
  }
  function stepIn(dt) {
    const input = ctx.input;
    const W = T.walker;
    if (T.view) T.view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    W.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    const st = W.st;
    for (const d of DOORS) d.exit.step(dt, st);
    if (state !== 'in') return;
    DOORS.forEach((d, i) => { if (i < 3) T.doorsUp.set(i, d.exit.amount); else if (i === 3) { T.doorsTaxi.set(0, d.exit.amount); T.doorsTaxi.set(1, d.exit.amount); } });
    // הבידוק: מעבר בגלאי המתכות
    if (st.lv === 0 && !secPassed && lastZ < ZSEC && st.z >= ZSEC && Math.abs(st.x) < 22) { secPassed = true; { let b = 0; P.lanes.forEach((q, i) => { if (Math.abs(q.arch - st.x) < Math.abs(P.lanes[b].arch - st.x)) b = i; }); archPass(b); } if (trip) trip.event('security'); toast('ביפ… הבידוק עבר בהצלחה ✓ · נסיעה טובה', 'check', 3000); ctx.emit('terminal:security', {}); }
    if (st.lv === 0 && !secPassed && lastZ < 33.5 && st.z >= 33.5 && Math.abs(st.x - BDOOR.air.x) < 1.2) { secPassed = true; if (trip) trip.event('security'); toast('בידוק עובדים ✓ · הטיילת והשערים', 'check', 3000); ctx.emit('terminal:security', { staff: true }); }
    if (st.lv === 1) {
      // ביקורת הגבולות: חוצים את הקו (בתא או בשער האוטומטי)
      if (lastX < XBC && st.x >= XBC && !bcPassed) {
        bcPassed = true;
        toast(st.z > 39.5 ? 'השער האוטומטי: הפנים זוהו ✓ · ברוך הבא לטורבו סיטי' : 'ביקורת גבולות ✓ · ברוך הבא לטורבו סיטי', 'check', 3500);
        ctx.emit('terminal:border', { egate: st.z > 39.5 });
      }
      // המכס: יוצאים בדלתות לאולם היוצאים
      if (lastZ > ZB && st.z <= ZB) {
        const lane = st.x < 163 ? 'green' : 'red';
        if (lane === 'green' || !cusPassed) toast(lane === 'green' ? 'מכס · "אין מה להצהיר" ✓ · ברוכים הבאים!' : 'מכס · הנתיב האדום ✓ · ברוכים הבאים!', 'check', 3200);
        cusPassed = cusPassed || lane;
        ctx.emit('terminal:customs', { lane, exit: true }); if (trip) trip.event('customs');
      }
      if (bcPassed && trip) trip.event('border');
      T.arrDyn.near(st.x, st.z);
    }
    lastZ = st.z; lastX = st.x; T.hall.step(dt, st, RAMPD.exit.amount);
    T.people.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw), st.lv); stepGates(dt, st);
    stepArrivals(dt); T.trays.update(dt, st.lv === 0 && Math.abs(st.x) < 48);
    for (const d of DOORS) d.exit.step(dt, st);
    if (state !== 'in') return;
    DOORS.forEach((d, i) => { if (i < 3) T.doorsUp.set(i, d.exit.amount); else if (i === 3) { T.doorsTaxi.set(0, d.exit.amount); T.doorsTaxi.set(1, d.exit.amount); } });
    if (menu) { if (hintKey) hint(null); return; }
    if (trip && trip.nearBag(st)) { hint({ keys: ['F'], text: 'לקחת את המזוודה שלך', sub: '' }); if (input.pressed('action')) { input.consume('action'); trip.takeBag(); } return; }
    const a = nearestAction(st.x, st.z);
    if (a) {
      hint({ keys: a.keys, text: a.text, sub: '' });
      if (input.pressed('action')) { input.consume('action'); openAction(a); }
    } else if (hintKey) hint(null);
  }

  // דלתות השרוולים נפתחות כשהנוסעים עוברים, והכרוז קורא לעלייה: צליל לכל מי שליד, ושורה רק למי שזה שלו או ליד השער
  const gateList = P.gates.filter((g) => g.rot), doorAmt = gateList.map(() => 0);
  function stepGates(dt, st) {
    gateList.forEach((g, i) => { const on = T.crowd.passing(g.gate, paxT) ? 1 : 0, a = doorAmt[i]; if (a === on) return; doorAmt[i] = on > a ? Math.min(1, a + dt * 1.6) : Math.max(0, a - dt * 1.1); T.gateDoors.set(i, doorAmt[i]); });
    if ((T.callT = (T.callT || 0) - dt) > 0) return; T.callT = 0.5;
    for (const e of T.crowd.calls(paxT)) {
      const f = flights.find((q) => q.kind === 'dep' && q.plane === e.plane), g = gateList.find((q) => q.gate === e.gate), mine = trip && trip.atGate(e.gate), d = Math.hypot(g.x - st.x, 46 - st.z); if (!f || st.lv) continue;
      ctx.emit('terminal:call', { gate: e.gate, plane: e.plane, code: f.code, num: f.num, city: f.city });
      if (mine || d < 90) call('audio', 'play', 'ding', { volume: mine ? 0.5 : 0.4 * (1 - d / 100) });
      if (mine || d < 38) toast(`${f.code} ${f.num} ל${f.city} · הנוסעים מוזמנים לעלות למטוס, שער ${e.gate}`, 'plane', 5200);
    }
  }

  // ================= בכל פריים =================
  function applyLight(o, t) {
    const nf = LIBT.nightFactor(t);
    const c = LIBT.skyColors(t);
    LIBT.lightTerm(o, c, nf, ctx.clock ? ctx.clock.t : 0, o.walker.st.y < LOWER_Y * 0.5); // interior_surf
    o.hemi.color.copy(c.zenith).lerp(WARM, 0.6 + 0.4 * nf);
    o.sky.set(c);
  }
  // מה מציירים: המפלס של השחקן; ליד הבארות (או על המדרגות) — את שניהם
  const nearWell = (st, d) => Object.values(A.wells).some((w) => st.x > w.x0 - d && st.x < w.x1 + d && st.z > w.z0 - d && st.z < w.z1 + d);
  function levelVis(st, dt) {
    const onRamp = !!st.ramp;
    const lowOn = st.lv === 1 || onRamp || nearWell(st, 16);
    const upOn = st.lv === 0 || onRamp || nearWell(st, 9);
    T.main.visible = T.glass.visible = T.signs.visible = T.sky.mesh.visible = T.bridges.group.visible = T.doorsUp.group.visible = T.gateDoors.group.visible = upOn;
    T.trays.mesh.visible = upOn && Math.abs(st.x) < 36 && (st.z < 25 ? st.z > 8 && Math.cos(st.yaw) < 0.4 : st.z < 38 && Math.cos(st.yaw) > -0.4);
    for (const m of T.parts) { const a = LIBT.CHUNK.x0 + m.userData.i * LIBT.CHUNK.w; m.visible = upOn && Math.max(a - st.x, st.x - a - LIBT.CHUNK.w, 0) < LIBT.CHUNK.far; } // interior_surf
    if (T.hall.alone(st)) { T.main.visible = inHall(st.x, st.z) && st.x < -196 && st.z > 30 && RAMPD.exit.amount + (T.hall.stats() || { doors: [0, 0, 0] }).doors[2] > 0; T.glass.visible = T.signs.visible = T.boards.visible = T.bridges.group.visible = T.doorsUp.group.visible = T.arrSigns.visible = T.esc.visible = T.escGlass.visible = false; for (const m of T.parts) m.visible = false; } else T.boards.visible = T.arrSigns.visible = T.esc.visible = T.escGlass.visible = true; // באולם המיון, והדלתות סגורות
    if (fleet && upOn !== fleetOn) showFleet();
    T.lower.visible = T.lowerGlass.visible = T.lowerGroup.visible = lowOn;
    T.arrDyn.show(st.lv === 1 && st.x > 55 && st.z > 17); // המזוודות — רק מאולם הכבודה
    if (lowOn && !T.prefilled) { T.prefilled = true; T.arrDyn.prefill(nowMin()); }
    // האור: במפלס הנחיתות (בלי חלונות) — בלי "שמש"
    const target = st.y < LOWER_Y * 0.5 ? 1 : 0;
    T.under += (target - T.under) * Math.min(1, dt * 3);
    T.lowOn = lowOn;
  }
  // המזוודות, הסרטים והשערים האוטומטיים — בזמן המשחק (בכל צעד); הנוסעים שמחכים לוקחים מזוודה שעוברת לידם
  function stepArrivals(dt) {
    const takers = T.lowOn ? T.people.takers() : [];
    for (const tk of takers) tk.take = (color) => T.people.takeBag(tk.p, color, A.exitPath(tk.p.x));
    T.arrDyn.update(dt, nowMin(), !!T.lowOn, takers);
  }
  function frameIn(dt) {
    if (!T) return;
    const t = tod();
    applyLight(T, t);
    // הלוח (בכל דקת משחק) והלוגואים שנטענו בינתיים — מצוירים בצעדים, עד 4 מ"ש בפריים
    if (!T.jobs.length) { const bj = T.board.updateSteps(nowMin()), gj = bj && T.labels.gateSteps(rendererOf); if (bj) T.jobs.push(bj); if (gj) T.jobs.push(gj); }   // (ושלטי השערים שהתחלפו)
    T.labelT -= dt; if (T.labelT <= 0) { T.labelT = 1.0; const lj = T.labels.refreshSteps(call('render', 'renderer')); if (lj) T.jobs.push(lj); }
    for (const t0 = performance.now(); T.jobs.length && (ctx.sync || performance.now() - t0 < 4);) if (T.jobs[0].next().done) T.jobs.shift();
    T.fleetT -= dt; if (T.fleetT <= 0) { T.fleetT = 2.0; showFleet(); }
    T.bridgeT -= dt;
    if (T.bridgeT <= 0) { T.bridgeT = 0.5; T.bridges.update(lm.airport && lm.airport.bridges ? lm.airport.bridges() : []); }
    const W = T.walker;
    const m = ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    levelVis(st, dt);
    wst.x = st.x; wst.z = st.z; wst.y = st.y + (st.belt ? 0.07 : 0); wst.eyeY = st.y + st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch;
    { const r = st.ramp, mid = r ? Math.max(0, Math.min(1, (st.x - r.x0 - 0.6) / 1.4, (r.x1 - 0.6 - st.x) / 1.4)) : 0, s = r ? Math.sin(st.yaw) * Math.sign(r.yA - r.yB) : 0; T.tilt += ((s > 0 ? 0.44 : 0.12) * s * mid - T.tilt) * Math.min(1, (dt || 1 / 60) * 4); wst.tilt = T.tilt; } // eyeY של ההולך — יחסי למפלס
    wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0; wst.seated = !!st.seated; wst.seatH = 0.46;
    if (T.view) T.view.frame(wst, dt || 1 / 60);
    T.sky.mesh.position.set(st.x, 0, st.z);
    T.hall.frame(dt || 1 / 60, st);
    if (trip) trip.frame(dt || 1 / 60, T.tripFx, st, menu);
    T.marks.update(ctx.clock ? ctx.clock.t : 0, menu ? null : nearestAction(st.x, st.z)); // interior_surf
    { const c = T.view ? T.view.camera() : null, a = c || st; T.people.also(() => T.crowd.frame(paxT, a, st, Math.sin(st.yaw), -Math.cos(st.yaw), st.lv === 1 && !st.ramp ? 1 : 0, LIBT.nightFactor(t))); T.people.frame(c, st); }
  }

  const prevStep = lm.step, prevFrame = lm.frame;
  let lastFrameT = performance.now();
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    paxT += dt;
    try {
      if (state === 'out') stepOut(dt);
      else if (state === 'in' && T) stepIn(dt);
      else if (state === 'flying' && trip) trip.flyStep();
    } catch (e) { ctx.warn('הטרמינל: ' + (e && e.message)); }
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    const now = performance.now(), dt = Math.min(0.1, (now - lastFrameT) / 1000); lastFrameT = now;
    if (state === 'flying' && trip) { try { trip.flyFrame(dt); } catch (e) { ctx.warn('הטיול: ' + (e && e.message)); trip.skipFly(); } }
    if (state === 'in' && T) { try { frameIn(dt); } catch (e) { ctx.warn('הטרמינל: ' + (e && e.message)); } }
  };

  // ================= ה-api (לבדיקות ולמערכות אחרות) =================
  const tapi = {
    inside: () => state === 'in',
    state: () => state,
    enter: () => enter(),
    exit: (o) => exit('door', o),
    door: () => ({ x: doorW.x, z: doorW.z }),
    // הסף של כל דלת: מבחוץ (עולם) ומבפנים (מקומי, מפלס) — לבדיקות
    sills: () => DOORS.map((d) => ({ id: d.id, x: P.OX + d.x, z: SILL, out: N.slice(), inside: { at: d.in.slice(), lv: d.lv }, open: d.enter.amount })),
    plan: () => P,
    // מיקום ההולך בפנים (מקומי) ו-yaw
    // r3-interior-cam: מצב מצלמת הפנים (לבדיקות)
    view: () => (T && T.view ? T.view.debug() : null),
    viewTestHide: (on) => { if (T && T.view) T.view.testHide(on); return !!(T && T.view); },
    pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, y: T.walker.st.y, lv: T.walker.st.lv, ramp: T.walker.st.ramp ? T.walker.st.ramp.id : null, yaw: T.walker.st.yaw, seated: T.walker.st.seated, belt: T.walker.st.belt } : null),
    // הזזה לנקודה (מקומית) — לבדיקות ולצילומים (בלי לבדוק קירות)
    walkTo(x, z, yaw, pitch, lv = null) { if (!T) return false; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : T.walker.st.yaw, lv); if (Number.isFinite(pitch)) T.walker.st.pitch = pitch; lastZ = z; lastX = x; return true; },
    blocked: (x, z, lv = null) => (T ? T.walker.blocked(x, z, lv) : null),
    actions: () => (T ? T.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })) : []),
    nearAction: () => { if (!T) return null; const a = nearestAction(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
    menu: () => (menu ? { id: menu.action, options: menu.opts.map((o) => o.label) } : null),
    arrZones: () => ({
      wellA: [A.wells.A.x0 - 1.5, (A.ramps[0].z0 + A.ramps[0].z1) / 2], wellAup: [A.wells.A.x1 + 1.6, (A.ramps[1].z0 + A.ramps[1].z1) / 2],
      landing: [44, 38], booth: [XBC - 1.0, A.booths[1].z + 1.7], afterBc: [XBC + 3, A.booths[1].z + 1.7], egate: [XBC - 2.5, 41.1],
      belt1: [A.carousels[0].x, A.carousels[0].z0 - A.carousels[0].r - 2.3], bags: [A.carousels[1].x - 4.5, 30], pre: [140, 46.5], green: [157, 30], red: [168.5, 31 - 1.2],
      hall: [157, 12], greet: [140, 9.4], taxi: [A.exitTaxi.x, A.exitTaxi.z + 1.6], wellB: [A.wells.B.x1 + 1.6, (A.ramps[3].z0 + A.ramps[3].z1) / 2], wellBtop: [A.wells.B.x0 - 1.5, (A.ramps[2].z0 + A.ramps[2].z1) / 2],
      crew: [A.rooms.crew.x0 + 1.4, 11.8], staff: [A.rooms.staff.x1 - 1.6, 11.5], cafe: [105, ZB - 3.2],
    }),
    zones: () => ({
      entrance: [0, 3], info: [P.counters.info.x, P.counters.info.z - 1.4], checkin: [P.checkin[0].x, 17.6], board: [0, 12], security: [P.lanes[1].arch, 22],
      dutyfree: [0, 30], shops: [P.shops[0].x, 31.5], food: [P.food[2].x, P.food[2].z1 + 1.2], gates: [P.gates[3].x + 2, 42.6], prayer: [(P.rooms.prayer.x0 + P.rooms.prayer.x1) / 2, P.rooms.prayer.z0 + 6.5], wc: [P.rooms.wcAir.door, P.rooms.wcAir.z1 + 1.0], kids: [(P.rooms.kids.x0 + P.rooms.kids.x1) / 2, P.rooms.kids.z1 + 1.5], lounge: [P.rooms.lounge.door, P.rooms.lounge.z1 + 1.2],
    }),
    board: (kind = 'dep', n = 8) => (T ? T.board.rows(nowMin(), kind, n) : []),
    bought: () => bought.slice(),
    shopName: (id) => [...SHOPS, ...FOOD, CAFE, HOTEL].find((s) => s && s.id === id)?.name || (id === 'lounge' ? 'טרקלין עסקים' : null),
    trip: () => (getTrip() ? { active: trip.active(), target: trip.target(), flying: trip.flying() } : null),
    skipFlight: () => { if (trip) trip.skipFly(); },
    save: () => ({ bag: bought.slice(-200), trip: trip ? trip.save() : tripSaved }),
    load(s) { tripSaved = (s && s.trip) || null; if (trip) { trip.load(tripSaved); tripSaved = null; } bought.length = 0; for (const it of (s && Array.isArray(s.bag) ? s.bag : [])) if (it && it.item) bought.push({ shop: String(it.shop || ''), item: String(it.item), price: Number(it.price) || 0 }); },
    // ---- צד הנחיתה ----
    arrivals: () => A,
    level: () => (T ? T.walker.st.lv : null),
    borderPassed: () => bcPassed,
    customsPassed: () => cusPassed,
    arrStats() {
      if (!T) return null;
      return { belts: T.arrDyn.stats(), people: T.people.count(), lowerVisible: T.lower.visible, upperVisible: T.main.visible, ops: LIBT.opsPlaced(T.AR.signs), cells: T.arrLabels.cells, tris: T.AR.tris };
    },
    beltRows: (n) => (T ? T.arrDyn.rows(n, nowMin()) : []),
    // תחנת המוניות שבחוץ (עולם) ודלתות היציאה של אולם הנחיתות (לעבודת המונית)
    taxiStand: () => ({ x: shelterW.x, z: shelterW.z, heading: shelterW.heading, door: { x: P.OX + A.exitTaxi.x, z: P.OZ - 1.5 }, road: { x: laneW.x, z: laneW.z, heading: laneW.heading }, head: { ...laneW.head }, exit: { x: taxiW.x, z: taxiW.z } }),
    // הטיסה שנחתה לאחרונה (תוך maxAgo דקות) — לנוסע שיוצא לתחנת המוניות
    recentArrival(maxAgo = 70) {
      const now = nowMin(); let best = null;
      for (const f of getFlights()) { if (f.kind !== 'arr') continue; const d = now - (f.t + (f.late || 0)); if (d >= 8 && d <= maxAgo && (!best || d < now - (best.t + (best.late || 0)))) best = f; }
      return best ? { code: best.code, num: best.num, city: best.city, gate: best.gate, belt: beltOfGate(best.gate), airline: best.airline } : null;
    },
    // מזוודות מעגלות המטען (גם מבחוץ — נשמרות עד הכניסה)
    addBags(gate, n) { if (T && T.arrDyn) return T.arrDyn.addFromCart(gate, n); cartBags.set(gate, (cartBags.get(gate) || 0) + n); return true; },
    securityPassed: () => secPassed,
    loungePaid: () => loungePaid,
    stats() {
      if (!T) return { inside: false, state };
      const r = call('render', 'renderer');
      return { inside: state === 'in', buildMs, ms: T.ms, tris: T.tris, people: T.people.count(), logos: T.labels.logos(), flights: flights.length, calls: r ? r.info.render.calls : null, frameTris: r ? r.info.render.triangles : null };
    },
    flights: () => flights.length,
    liveFlights: () => flights.filter((f) => f.live).length,   // כמה מהטיסות בלוח הן מהשדה החי (airport:flights)
    bagHall: () => (T ? { ready: T.hall.ready(), ...T.hall.stats() } : null),
    bags: () => bagSim(),       // הרכבות, המזוודות והתגים (traffic/airport/ground/bags.js · api)
    _internal: () => T, // לבדיקות ביצועים בלבד
  };
  lm.airport.terminal = tapi;
  // הנוסעים של כל טיסה בשרוול (traffic/airport/pax.js): נרשמים גם כשהשחקן בחוץ, כדי שמי שנכנס יראה את העלייה באמצע
  ctx.on('airport:pax', (e) => { if (!e || !e.gate) return; for (const [k, q] of paxOn) if (paxT > q.t + q.at + q.n * q.gap + 240) paxOn.delete(k); const q = { ...e, t: paxT }; paxOn.set(e.plane + e.dir, q); if (T) T.crowd.add(q, paxT); });
  // המזוודות מעגלות המטען של שירותי הקרקע → סרט הכבודה של השער
  ctx.on('airport:bags', (e) => { if (!e || e.dir === 'out') return; if (e.plane && e.n) { DELIVERED.set(e.plane, { t: nowMin(), n: e.n }); if (DELIVERED.size > 60) DELIVERED.delete(DELIVERED.keys().next().value); } if (Number.isFinite(e.gate)) tapi.addBags(e.gate, Number(e.n) || 6); });
  return tapi;
}
