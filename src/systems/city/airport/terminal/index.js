// הטרמינל של שדה התעופה — מבפנים (בקשת הבעלים, גרסה 2). נכנסים ברגל בדלת הראשית (F ליד הדלת; גם מרכב שעצר ליד הכניסה — E רק לרכב),
// מסך מעבר קצר, ובפנים — עולם שלם: אולם גבוה עם חלונות ענק לרחבה (המטוסים האמיתיים של התנועה נראים בחוץ), צ'ק-אין של 8
// חברות התעופה, לוח טיסות חי לפי שעון המשחק, בידוק, 7 חנויות + מלון השדה, מתחם המזון, שערים עם מושבים, שירותים, חדר תפילה,
// פינת ילדים וטרקלין. ליד דלפק או חנות — "F — …" ותפריט קצר. אנשים: נוסעים בתור ובמושבים, עובדים בדלפקים.
// כמו הבית של השחקן (src/systems/home): הפנים נבנה רק בכניסה ומשוחרר ביציאה; השחקן נשאר ליד הדלת מבחוץ בלי שליטה,
// והמצלמה שלנו. בפנים מציירים רק את הפנים: render.setInterior(שכבה) — המצלמה רואה רק את שכבת הטרמינל (ובלי מעבר הצל).
// החיבור: שורה אחת ב-airport/index.js (withTerminal), ו-city.api.terminal() לבדיקות.
// שלב 2 — צד הנחיתה (arrivals/): מפלס שלם מתחת לאולם — מדרגות נעות מצד המטוסים, ביקורת גבולות (4 תאים + 4 שערים אוטומטיים),
// אולם הכבודה (3 סרטים עם מזוודות שנעות באמת, לוח לכל סרט, נוסעים שמחכים ולוקחים מזוודה, עגלות), מכס ירוק/אדום, אולם היוצאים
// עם מקבלי פנים, חדר צוות וחדר עובדים, ודלתות "יציאה · מוניות" — אל תחנת המוניות שבחוץ (עבודת המונית). מעלה חזרה — מדרגות B.
// r4-gfx-inside2: המבנה בחומר המשותף של הפנים (shared/interior_surf) עם מפת אור אפויה אחת לשני המפלסים; אין אורות חיים על המבנה,
// ואין צילום קובייה בכניסה. סימון זהב עדין על הרצפה ליד כל פעולה (createActionMarks).
// מצייר רק את המפלס של השחקן (ואת שניהם ליד הבארות). המזוודות מעגלות המטען של שירותי הקרקע: האירוע 'airport:bags' {gate, n}.
import * as THREE from 'three';
import { makePlan, schedule, liveFlights, hhmm, SHOPS, FOOD, CAFE, HOTEL, LOUNGE, AIRLINES, ZSEC, statusOf, STATUS, SLEEP, sleepPrice, EAT_SIT, TAXI_BASE } from './plan.js';
import { createWalker, LOWER_Y } from './walker.js';
import { showOverlay } from './overlay.js';
import { createInteriorView } from '../../../../shared/interior_cam.js';
import { applyBake, createActionMarks } from '../../../../shared/interior_surf.js';
import { makeArrivals, LOW, XBC, ZB, beltOfGate } from './arrivals/plan.js';
// הפנים עצמו (הגאומטריה, החומרים, השלטים, הדמויות, צד הנחיתה) — נטען רק בכניסה הראשונה (import דינמי; קובץ נפרד בבנייה,
// הקבוצה 'terminal-in' ב-vite.config.js), כדי שקובץ העיר לא יגדל ושלא נטען בעלייה קוד שרק מי שנכנס לטרמינל צריך
let LIBT = null;
async function loadInterior() {
  if (LIBT) return LIBT;
  const [b, m, l, pe, o, ab, al, ad] = await Promise.all([
    import('./build.js'), import('./material.js'), import('./labels.js'), import('./people.js'), import('./outside.js'),
    import('./arrivals/build.js'), import('./arrivals/labels.js'), import('./arrivals/belts.js'),
  ]);
  LIBT = {
    buildTerminal: b.buildTerminal, bakeTerminal: b.bakeTerminal, CHUNK: b.CHUNK, createTermSurf: m.createTermSurf, createClearGlass: m.createClearGlass,
    nightFactor: m.nightFactor, createLabels: l.createLabels, createBoard: l.createBoard, signGeometry: l.signGeometry, createPeople: pe.createPeople,
    createSky: o.createSky, createBridges: o.createBridges, skyColors: o.skyColors, buildArrivals: ab.buildArrivals, createArrivalsLabels: al.createArrivalsLabels,
    opsPlaced: al.opsPlaced, createArrivalsDynamic: ad.createArrivalsDynamic, makePropRaw: ad.makeProp, propFactory: ad.propFactory,
  };
  return LIBT;
}
import { HALL } from './plan.js';

export const TERMINAL_LAYER = 7;
const WARM = new THREE.Color(1, 0.9, 0.78);
const DUSKC = new THREE.Color(1, 0.62, 0.36);
let MATS = null; // החומרים של הטרמינל (נשמרים בין כניסות)
const DOOR_R = 4.0;     // ברגל: רדיוס הכניסה ליד הדלת
const CAR_R = 22;       // ברכב שעצר ליד הכניסה
const MIN_SHOW = 1100;  // מסך המעבר — לפחות (מ"ש)

export function withTerminal(lm, { L, ctx, world }) {
  const P = makePlan(L);
  const A = makeArrivals(P);
  const flights = schedule(P.gates);
  // הטיסות האמיתיות (traffic/airport/flights.js — כל 2 שנ׳): מחליפים את התוכן של אותו מערך (הלוח, מסכי השערים והפעולות
  // קוראים ממנו); עד שמגיע האירוע הראשון — לוח הזמנים הקבוע
  try {
    ctx.on('airport:flights', (e) => {
      const list = liveFlights(e, ctx.clock ? ctx.clock.tod : 12);
      if (!list) return;
      flights.length = 0; flights.push(...list);
    });
  } catch { /* מתעלמים */ }
  const getFlights = () => flights;   // נקודת החיבור ללוח הטיסות (שירותי הקרקע / ops.js יכולים להחליף את הרשימה)
  // בחוץ (מתואם עם מכונה 35, airport/landside): דלתות "יציאה · מוניות" ב-(OX+124, OZ-1.5); סככת הנוסעים של תחנת המוניות
  // (OX+160, OZ-11.8), נתיב המוניות z = OZ-20.1 (פונה מזרחה), ראש התור (OX+182)
  const taxiW = { x: P.OX + A.exitTaxi.x, z: P.OZ - 3.5, heading: 0 };           // השחקן יוצא מהדלתות (ברגל, פונה צפונה)
  const shelterW = { x: P.OX + 160, z: P.OZ - 11.8, heading: 0 };
  const laneW = { x: P.OX + 160, z: P.OZ - 20.1, heading: Math.PI / 2, head: { x: P.OX + 182, z: P.OZ - 20.1 } };
  const cartBags = new Map();         // מזוודות מעגלות המטען שהגיעו כשהשחקן בחוץ: שער → כמה
  const doorW = { x: P.OX, z: P.OZ - 1.6, heading: 0 };       // מבחוץ, מול הדלת (פונים צפונה ביציאה)
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };

  let state = 'out';        // out | entering | in | exiting
  let T = null;             // כל מה שנבנה בכניסה
  let hintKey = '', prevMode = null, menu = null, buildMs = 0;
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
  async function enter() {
    if (state !== 'out') return false;
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    state = 'entering';
    hint(null);
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    call('player', 'teleport', doorW.x, doorW.z, Math.PI);
    call('player', 'setControlEnabled', false);
    const ov = showOverlay('נמל התעופה טורבו סיטי', 'טרמינל 1 · נכנסים…');
    const t0 = performance.now();
    try {
      await new Promise((r) => setTimeout(r, 30)); // שמסך המעבר יצויר לפני העבודה הכבדה
      T = await buildAll(ov);
    } catch (e) {
      ctx.warn('הטרמינל: הבנייה נכשלה — ' + (e && e.message));
      disposeAll(); ov.close(0); state = 'out';
      call('player', 'setControlEnabled', true);
      return false;
    }
    buildMs = Math.round(performance.now() - t0);
    const R = api('render');
    if (R && typeof R.setInterior === 'function') R.setInterior(TERMINAL_LAYER);
    else { const cam = call('render', 'camera'); if (cam) cam.layers.set(TERMINAL_LAYER); }
    const cam = call('render', 'camera');
    if (cam) { T.savedNear = cam.near; cam.near = 0.08; cam.updateProjectionMatrix(); }
    T.walker.place(P.door.x, P.door.z + 1.2, Math.PI, 0);
    // r3-interior-cam: מצלמה מאחורי יוסף. שני מפלסים (צד הנחיתה): הקירות והתקרה לפי המפלס של הנקודה (y מתחת לחצי — מפלס הנחיתות)
    const lvAt = (y) => (y != null && y < LOWER_Y / 2 ? 1 : 0);
    T.view = createInteriorView(ctx, {
      toWorld: (x, y, z, out) => out.set(P.OX + x, P.G + y, P.OZ + z),
      block: (x, z, y) => T.walker.camBlocked(x, z, 0.2, lvAt(y)),
      ceiling: (x, z, y) => (lvAt(y) ? LOWER_Y : 0) + 3.3, // התקרה הנמוכה ביותר (חנויות/חדרים) — האולם עצמו 16 מ'
      layer: TERMINAL_LAYER,
    });
    T.people.place(T.walker.st.x, T.walker.st.z, 0);
    secPassed = false; bcPassed = false; cusPassed = null; lastZ = T.walker.st.z; lastX = T.walker.st.x;
    state = 'in';
    frameIn(0);
    const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
    ov.close(wait);
    ctx.emit('terminal:entered', { ms: buildMs, tris: T.tris });
    setTimeout(() => toast('ברוכים הבאים לטרמינל · חצים/WASD — הליכה, Shift — ריצה, F — פעולה ליד דלפק או חנות', 'plane', 5200), wait + 300);
    return true;
  }

  async function buildAll(ov) {
    const { buildTerminal, bakeTerminal, createTermSurf, createClearGlass, createLabels, createBoard, signGeometry, createPeople,
      createSky, createBridges, buildArrivals, createArrivalsLabels, createArrivalsDynamic, makePropRaw, propFactory } = await loadInterior();
    const group = new THREE.Group();
    group.name = 'airport-terminal-interior';
    group.position.set(P.OX, P.G, P.OZ);
    const tA = performance.now(), ms = {};
    // r4-gfx-inside2: הגאומטריה (חומר interior_surf) → אפיית האור למפה אחת בשתי קומות (מפלס הנחיתות, האולם)
    const G = buildTerminal(P, L, [A.wells.A, A.wells.B]);
    const AR = buildArrivals(P, A, G.B);
    const up = G.B.build(), low = AR.B.build(), escG = AR.E.build();
    ms.geo = Math.round(performance.now() - tA);
    ov.progress(0.3);
    const bake = bakeTerminal(LOWER_Y, [{ lamps: G.lamps, days: G.days, contacts: G.B.contacts }, { lamps: AR.lamps, days: AR.days, contacts: AR.B.contacts.concat(AR.E.contacts) }]);
    ms.bake = Math.round(performance.now() - tA) - ms.geo;
    // החומרים נשמרים בין כניסות (התוכניות של השיידרים נשארות מקומפלות — כניסה שנייה מהירה)
    if (!MATS) {
      // השלטים והלוחות: בלי אורות — קריאים תמיד, והבהירות לפי השעה (applyLight)
      const basic = () => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff }); m.fog = false; return m; };
      MATS = { S: createTermSurf(), glassMat: createClearGlass(), signMat: basic(), boardMat: basic(), arrSignMat: basic(), beltMat: basic() };
    }
    const { S, glassMat, signMat, boardMat, arrSignMat, beltMat } = MATS;
    applyBake(S.up, bake, { ceil: 11.4 }); applyBake(S.low, bake, { ceil: 5.6 });
    const mesh = (geo, mat, name, order = 1) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.renderOrder = order; return m; };
    const main = mesh(up.main, S.mat, 'terminal-main');
    // החפצים הקטנים: רשת לכל קטע של האולם, מוצגת רק מקרוב (levelVis)
    const parts = up.parts.map((p) => { const m = mesh(p.geo, S.mat, 'terminal-part-' + p.i, 0); m.userData.i = p.i; return m; });
    const glass = mesh(G.Gb.build().main, glassMat, 'terminal-glass', 3);
    // השלטים: אטלס קבוע + הלוח החי
    const labels = createLabels(P);
    const board = createBoard(P, flights);
    const stat = G.signs.filter((s) => !s.dynamic), dyn = G.signs.filter((s) => s.dynamic);
    signMat.map = labels.tex; boardMat.map = board.tex;
    const signs = new THREE.Mesh(signGeometry(stat, labels.uvOf), signMat); signs.name = 'terminal-signs';
    const boards = new THREE.Mesh(signGeometry(dyn.concat(AR.dyn.filter((d) => d.cell === 'board')), board.uvOf), boardMat); boards.name = 'terminal-boards';
    // צד הנחיתה: המפלס, המדרגות, השלטים (כולל שלטי התפעול מהקטלוג), הסרטים והשערים האוטומטיים
    const lower = mesh(low.main, S.matLow, 'terminal-lower');
    const lowerGlass = mesh(AR.Gb.build().main, glassMat, 'terminal-lower-glass', 3);
    const esc = mesh(escG.main, S.mat, 'terminal-escalators');
    const escGlass = mesh(AR.Eg.build().main, glassMat, 'terminal-escalators-glass', 3);
    const arrLabels = createArrivalsLabels(AR.signs);
    arrSignMat.map = arrLabels.tex;
    const arrSigns = new THREE.Mesh(signGeometry(AR.signs, arrLabels.uvOf), arrSignMat); arrSigns.name = 'terminal-arr-signs';
    const lowerGroup = new THREE.Group(); lowerGroup.name = 'terminal-lower-dyn';
    const arrDyn = createArrivalsDynamic(lowerGroup, A, getFlights, { layer: TERMINAL_LAYER });
    beltMat.map = arrDyn.tex;
    const beltBoards = new THREE.Mesh(signGeometry(AR.dyn.filter((d) => d.cell !== 'board'), arrDyn.uvOf), beltMat); beltBoards.name = 'terminal-belt-boards';
    lowerGroup.add(beltBoards);
    propFactory().signMat.map = arrLabels.tex; propFactory().signMat.emissiveMap = arrLabels.tex; propFactory().signMat.needsUpdate = true;
    for (const [gate, n] of cartBags) arrDyn.addFromCart(gate, n);
    cartBags.clear();
    // הנוף בחוץ: שמיים + השרוולים (המטוסים — הצי האמיתי של traffic, בשכבה שלנו)
    const sky = createSky();
    const bridges = createBridges(P);
    // אור חי — רק לדמויות, לשרוולים ולמטוסים (המבנה עצמו: אור אפוי); העוצמה לפי המקום של יוסף במפה (applyLight)
    const hemi = new THREE.HemisphereLight(0xeaf2ff, 0x9a8f80, 1.0);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.2);
    sun.position.set(-40, 60, 120); sun.target.position.set(0, 0, 20);
    group.add(main, ...parts, glass, signs, boards, sky.mesh, bridges.group, hemi, sun, sun.target, lower, lowerGlass, esc, escGlass, arrSigns, lowerGroup);
    ms.labels = Math.round(performance.now() - tA) - ms.geo;
    const colliders = { segs: G.colliders.segs.concat(AR.colliders.segs), boxes: G.colliders.boxes.concat(AR.colliders.boxes) };
    const walker = createWalker(colliders, P.walkways, (x, z, lv) => (lv === 0 ? !loungePaid && Math.abs(x - P.rooms.lounge.door) < 1.5 && Math.abs(z - P.rooms.lounge.z1) < 0.45 : arrDyn.flapBlocks(x, z)),
      { bounds: [HALL, LOW], ramps: A.ramps });
    const routeSpots = A.routes.map((r, k) => ({ kind: 'route', x: r.path[0][0], z: r.path[0][1], yaw: 0, tag: 'route', path: r.path, carry: r.carry || null, y: LOWER_Y, lv: 1, id: 9000 + k }));
    ov.progress(0.55);
    const q = call('render', 'quality');
    const makeProp = (kind, color, idx) => (kind === 'none' ? null : makePropRaw(kind, color, kind === 'sign' ? arrLabels.uvOf('greet-' + (idx % 8)) : null));
    const people = await createPeople(group, G.spots.concat(AR.spots, routeSpots), { quality: q === 'low' ? 'low' : 'high', layer: TERMINAL_LAYER, makeProp,
      spotActive: (sp) => sp.kind !== 'bagwait' || !T || !T.arrDyn || T.arrDyn.activeBelt(sp.belt) });
    ms.people = Math.round(performance.now() - tA) - ms.geo - ms.labels;
    ov.progress(0.85);
    const actions = makeActions();
    const marks = createActionMarks(actions.map((a) => { a.y = a.lv ? LOWER_Y : 0; a.mark = !(a.menu === 'exit' || a.menu === 'taxi'); return a; }), { layer: TERMINAL_LAYER, y: 0.03 });
    if (marks) group.add(marks.mesh);
    group.traverse((obj) => { obj.layers.set(TERMINAL_LAYER); if (obj.isMesh) { obj.castShadow = false; obj.receiveShadow = false; obj.userData.shadow = false; obj.userData.tcShadowSet = true; } });
    const R = api('render');
    R.add(group);
    group.updateMatrixWorld(true);
    S.up.uInv.value.copy(group.matrixWorld).invert(); S.low.uInv.value.copy(S.up.uInv.value);
    // (אין יותר צילום קובייה: ההשתקפות ברצפה באה מהמפה האפויה. הקומפילציה — בפריים הראשון, מאחורי מסך המעבר)
    ov.progress(1);
    ms.total = Math.round(performance.now() - tA);
    const tris = G.B.tris + G.Gb.tris + AR.B.tris + AR.Gb.tris + AR.E.tris + AR.Eg.tris;
    return { group, G, AR, S, bake, parts, marks, glassMat, main, glass, labels, board, signs, boards, signMat, boardMat, arrSignMat, beltMat, sky, bridges, hemi, sun, walker, people, ms, tris, fleetT: 0, bridgeT: 0, labelT: 0, lit: 1,
      lower, lowerGlass, esc, escGlass, arrLabels, arrSigns, arrDyn, lowerGroup, beltBoards, under: 0, prefilled: false, actions, arrTris: AR.B.tris + AR.Gb.tris + AR.E.tris + AR.Eg.tris };
  }

  function disposeAll() {
    if (!T) return;
    const R = api('render');
    if (T.view) { T.view.release(); T.view = null; }
    try { T.people.detach(); } catch { /* */ }
    if (R && T.group) R.remove(T.group);
    for (const m of [T.main, ...T.parts, T.glass, T.signs, T.boards, T.lower, T.lowerGlass, T.esc, T.escGlass, T.arrSigns, T.beltBoards]) if (m && m.geometry) m.geometry.dispose();
    if (T.arrLabels) T.arrLabels.dispose();
    if (T.arrDyn) T.arrDyn.dispose();
    if (T.marks) T.marks.dispose();
    if (T.bake) T.bake.dispose(); // החומרים עצמם נשמרים (MATS)
    if (T.labels) T.labels.dispose();
    if (T.board) T.board.dispose();
    if (T.sky) T.sky.dispose();
    if (T.bridges) T.bridges.dispose();
    T = null;
  }

  // ================= יציאה =================
  // to: 'door' (הדלת הראשית) | 'taxi' (דלתות "יציאה · מוניות" של אולם הנחיתות → תחנת המוניות שבחוץ)
  function exit(to = 'door') {
    if (state !== 'in') return false;
    state = 'exiting';
    hint(null); closeMenu();
    const ov = showOverlay('נמל התעופה טורבו סיטי', to === 'taxi' ? 'יוצאים לתחנת המוניות…' : 'יוצאים מהטרמינל…', 0);
    const R = api('render');
    if (R && typeof R.setInterior === 'function') R.setInterior(0);
    else { const cam = call('render', 'camera'); if (cam) cam.layers.set(0); }
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && T && T.savedNear != null) { cam.near = T.savedNear; cam.updateProjectionMatrix(); }
    disposeAll();
    if (to === 'taxi') call('player', 'teleport', taxiW.x, taxiW.z, taxiW.heading);
    else call('player', 'teleport', doorW.x, doorW.z - 0.6, 0);
    call('player', 'setControlEnabled', true);
    prevMode = 'foot';
    state = 'out';
    ov.close(450);
    ctx.emit('terminal:exited', { to });
    if (to === 'taxi') setTimeout(() => toast('תחנת המוניות של הטרמינל · נוסעים יוצאים מאולם הנחיתות עם מזוודות', 'car', 4200), 600);
    return true;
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
  const nextOf = (pred) => { const now = nowMin(); return flights.find((f) => f.kind === 'dep' && f.t + f.late >= now - 5 && pred(f)) || null; };
  const shopMenu = (id, name, items, sit = false) => ({ title: name, opts: items.map((it) => ({ label: `${it[0]} · ₪${it[1]}`, run: () => buy(id, it[0], it[1]) }))
    .concat(sit ? [{ label: `${EAT_SIT.label} (${EAT_SIT.minutes} דק׳) · ₪${EAT_SIT.price}`, run: () => { if (buy(id, EAT_SIT.label, EAT_SIT.price)) { sitNear(); skip(EAT_SIT.minutes, 'ישבת ואכלת · הזמן עבר'); } } }] : []) });
  // r3-interior-cam: לשבת על המושב הפנוי הקרוב (עד 12 מ') — יוסף נראה יושב באמת, לא באוויר
  const sitNear = (maxD = 12) => {
    const st = T.walker.st;
    const free = T.G.spots.filter((s) => s.kind === 'sit' && Math.hypot(s.x - st.x, s.z - st.z) < maxD && !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z))
      .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
    if (free) T.walker.place(free.x, free.z, free.yaw);
    T.walker.sit(true);
  };
  const sitAtGate = (gate) => {
    const seats = T.G.spots.filter((s) => s.kind === 'sit' && s.tag === 'gate-' + gate);
    const st = T.walker.st;
    const free = seats.filter((s) => !T.people.people.some((p) => p.spot && p.spot.x === s.x && p.spot.z === s.z)).sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
    if (free) { T.walker.place(free.x, free.z, free.yaw); T.walker.sit(true); }
  };

  function makeActions() {
    const AC = [];
    const add = (id, x, z, r, text, menuFn, keys = ['F'], lv = 0) => AC.push({ id, x, z, r, text, menu: menuFn, keys, lv });
    add('exit', P.door.x, P.door.z + 0.8, 3.4, 'לצאת מהטרמינל', 'exit', ['F', 'E']);
    add('info', P.counters.info.x, P.counters.info.z - 1.4, 2.6, 'מודיעין — לשאול', () => ({
      title: 'מודיעין · איך אפשר לעזור?', opts: [
        { label: 'מה הטיסה הבאה?', run: () => toast('הטיסה הבאה: ' + flightLine(nextOf(() => true)), 'plane', 5200) },
        { label: 'מה יש בטרמינל?', run: () => toast("צ'ק-אין לפני הבידוק · אחריו: דיוטי פרי, חנויות, מתחם המזון (מזרח), חדר תפילה ושירותים (מערב), טרקלין, ושערים 1–8 מול החלונות", 'map', 7000) },
        { label: 'איפה חדר התפילה?', run: () => toast('אחרי הבידוק, פונים מערבה (שמאלה) — ליד שירותים ופינת הילדים', 'map', 4500) },
      ],
    }));
    add('board', P.board.x, P.board.z - 3.5, 3.6, 'לקרוא את לוח הטיסות', () => {
      const rows = T.board.rows(nowMin(), 'dep', 3);
      toast('המראות: ' + rows.map((r) => `${r.time} ${r.city} (שער ${r.gate}, ${r.status})`).join(' · '), 'plane', 6500);
      return null;
    });
    for (const ck of P.checkin) {
      const a = AIRLINES[ck.airline];
      add('ck-' + ck.airline, ck.x, 17.6, 5.5, `צ'ק-אין ${a.name}`, () => ({
        title: `${a.name} (${a.code}) · צ'ק-אין`, opts: [
          { label: 'לבדוק את הטיסה הבאה', run: () => toast(`${a.name}: ` + flightLine(nextOf((f) => f.airline === ck.airline)), 'plane', 5200) },
          { label: 'כמה מותר במזוודה?', run: () => toast('מזוודה אחת עד 23 ק"ג, ותיק יד עד 8 ק"ג. נסיעה טובה!', 'briefcase', 4200) },
        ],
      }));
    }
    add('hotel', P.counters.hotel.x, P.counters.hotel.z - 1.0, 2.8, `${HOTEL.name} — קבלה`, () => ({
      title: `${HOTEL.name} · לישון`, opts: SLEEP.map(([k, name]) => ({ label: `${name} · ₪${sleepPrice(k)}`, run: () => {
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
        { label: `להזמין מונית לעיר (פתיחה ₪${TAXI_BASE} + מונה)`, run: () => toast('המונית מחכה בתחנת המוניות, מול היציאה', 'car', 4200) },
        { label: 'לשאול על השכרת רכב', run: () => toast('את הרכבים קונים ומשדרגים במוסך — בטלפון (P), אפליקציית המוסך', 'car', 4500) },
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
      add('gate-' + g.gate, dx, 48.4, 2.8, `שער ${g.gate} — דלפק`, () => ({
        title: `שער ${g.gate} · ${AIRLINES[g.airline] ? AIRLINES[g.airline].name : ''}`, opts: [
          { label: `לבדוק את הטיסה משער ${g.gate}`, run: () => toast(`שער ${g.gate}: ` + flightLine(T.board.nextFor(g.gate, nowMin()) && T.board.nextFor(g.gate, nowMin()).f), 'plane', 5200) },
          { label: 'לשבת ולחכות לטיסה (חצי שעה)', run: () => { sitAtGate(g.gate); skip(30, 'חצי שעה ליד החלון — המטוסים בחוץ'); } },
        ],
      }));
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
    L1('taxi-exit', A.exitTaxi.x, A.exitTaxi.z + 1.6, 3.4, 'לצאת לתחנת המוניות', 'taxi', ['F', 'E']);
    L1('arr-rental', A.rental.x, A.rental.z + 1.8, 3.0, 'השכרת רכב · מוניות', () => ({ title: 'השכרת רכב · מוניות', opts: [
      { label: `מונית לעיר (פתיחה ₪${TAXI_BASE} + מונה) — לצאת לתחנה`, run: () => exit('taxi') },
      { label: 'לשאול על השכרת רכב', run: () => toast('את הרכבים קונים ומשדרגים במוסך — בטלפון (P), אפליקציית המוסך', 'car', 4500) },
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
  function nearestAction(x, z) {
    let best = null, bd = 1e9;
    const lv = T.walker.st.lv;
    for (const a of T.actions) {
      if ((a.lv || 0) !== lv) continue;
      if (a.id === 'lounge-bar' && !loungePaid) continue;
      const d = Math.hypot(x - a.x, z - a.z);
      if (d < a.r && d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function openAction(a) {
    if (a.menu === 'exit') { exit(); return; }
    if (a.menu === 'taxi') { exit('taxi'); return; }
    const m = a.menu();
    if (!m) return;
    menu = { id: 'terminal:' + a.id, action: a.id, opts: m.opts };
    call('ui', 'choice', menu.id, m.title, m.opts.map((o, i) => ({ id: i, label: o.label })).concat([{ id: -1, label: 'לסגור' }]));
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
  function stepOut() {
    const Pl = api('player');
    const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position && Pl.position());
    if (!p) return;
    const d = Math.hypot(p.x - doorW.x, p.z - doorW.z);
    const mode = call('player', 'mode');
    const was = prevMode; prevMode = mode;
    if (d > 60) { if (hintKey) hint(null); return; }
    if (mode === 'foot' && d < DOOR_R) {
      hint({ keys: ['F'], text: 'להיכנס לטרמינל', sub: 'נמל התעופה טורבו סיטי' });
      if (ctx.input.pressed('action') && was === 'foot') { ctx.input.consume('action'); enter(); }
    } else if (mode === 'drive' && d < CAR_R && Math.abs(p.kmh || 0) < 6) {
      hint({ keys: ['F'], text: 'להיכנס לטרמינל', sub: 'הרכב יחכה כאן · E — לצאת מהרכב' });
      if (ctx.input.pressed('action')) { ctx.input.consume('action'); enter(); }
    } else if (hintKey) hint(null);
  }
  function stepIn(dt) {
    const input = ctx.input;
    const W = T.walker;
    if (T.view) T.view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    W.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    const st = W.st;
    // הבידוק: מעבר בגלאי המתכות
    if (st.lv === 0 && !secPassed && lastZ < ZSEC && st.z >= ZSEC && Math.abs(st.x) < 22) { secPassed = true; toast('ביפ… הבידוק עבר בהצלחה ✓ · נסיעה טובה', 'check', 3000); ctx.emit('terminal:security', {}); }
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
        ctx.emit('terminal:customs', { lane, exit: true });
      }
      T.arrDyn.near(st.x, st.z);
    }
    lastZ = st.z; lastX = st.x;
    T.people.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw), st.lv);
    stepArrivals(dt);
    if (menu) { if (hintKey) hint(null); return; }
    const a = nearestAction(st.x, st.z);
    if (a) {
      hint({ keys: a.keys, text: a.text, sub: '' });
      if (input.pressed('action') || ((a.menu === 'exit' || a.menu === 'taxi') && input.pressed('use'))) { input.consume('action'); input.consume('use'); openAction(a); }
    } else if (hintKey) hint(null);
  }

  // ================= בכל פריים =================
  function applyLight(o, t) {
    const nf = LIBT.nightFactor(t);
    const c = LIBT.skyColors(t);
    for (const u of [o.S.up, o.S.low]) {
      u.uDay.value = 1 - nf; u.uTime.value = ctx.clock ? ctx.clock.t : 0;
      u.uSkyC.value.copy(c.horizon).lerp(c.zenith, 0.4);
      u.uDayC.value.setRGB(1, 0.96, 0.89).lerp(DUSKC, c.dusk * 0.6);
    }
    o.glassMat.color.setRGB(0.52 - 0.46 * nf, 0.7 - 0.62 * nf, 0.78 - 0.66 * nf);
    // הדמויות: אור לפי המקום של יוסף — מתחת למנורה או ליד החלון בהיר, בפינה כהה יותר (מחליק לאט)
    const st = o.walker.st, q = o.bake.sample(st.x, st.z, st.y < LOWER_Y * 0.5 ? 0 : 1), day = 1 - nf;
    const want = Math.min(1.45, 0.62 + q.lamp * 0.5 + q.day * day * 0.45);
    o.lit += (want - o.lit) * 0.12;
    o.hemi.intensity = 1.05 * o.lit;
    o.hemi.color.copy(c.zenith).lerp(WARM, 0.75 + 0.25 * nf);
    o.sun.intensity = (0.25 + 0.95 * day) * (1 - 0.8 * (o.under || 0)) * o.lit;
    o.sky.set(c);
    o.signMat.color.setScalar(0.8 + 0.1 * nf); o.arrSignMat.color.setScalar(0.85);
    o.boardMat.color.setScalar(1.15); o.beltMat.color.setScalar(1.15);
  }
  // מה מציירים: המפלס של השחקן; ליד הבארות (או על המדרגות) — את שניהם
  const nearWell = (st, d) => Object.values(A.wells).some((w) => st.x > w.x0 - d && st.x < w.x1 + d && st.z > w.z0 - d && st.z < w.z1 + d);
  function levelVis(st, dt) {
    const onRamp = !!st.ramp;
    const lowOn = st.lv === 1 || onRamp || nearWell(st, 16);
    const upOn = st.lv === 0 || onRamp || nearWell(st, 9);
    for (const m of T.parts) { const a = LIBT.CHUNK.x0 + m.userData.i * LIBT.CHUNK.w; m.visible = upOn && Math.max(a - st.x, st.x - a - LIBT.CHUNK.w, 0) < LIBT.CHUNK.far; }
    T.main.visible = T.glass.visible = T.signs.visible = T.sky.mesh.visible = T.bridges.group.visible = upOn;
    T.lower.visible = T.lowerGlass.visible = T.lowerGroup.visible = lowOn;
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
    T.board.update(nowMin());
    T.labelT -= dt; if (T.labelT <= 0) { T.labelT = 1.0; T.labels.refresh(); }
    // המטוסים בחוץ: הצי של התנועה (InstancedMesh) — גם בשכבה שלנו
    T.fleetT -= dt;
    if (T.fleetT <= 0) {
      T.fleetT = 2.0;
      const sc = call('render', 'scene');
      if (sc) { const f = sc.getObjectByName('airport-fleet'); if (f) f.traverse((o) => o.layers.enable(TERMINAL_LAYER)); }
    }
    T.bridgeT -= dt;
    if (T.bridgeT <= 0) { T.bridgeT = 0.5; T.bridges.update(lm.airport && lm.airport.bridges ? lm.airport.bridges() : []); }
    const W = T.walker;
    const m = ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    levelVis(st, dt);
    wst.x = st.x; wst.z = st.z; wst.y = st.y + (st.belt ? 0.07 : 0); wst.eyeY = st.y + st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch; // eyeY של ההולך — יחסי למפלס
    wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0; wst.seated = !!st.seated; wst.seatH = 0.46;
    if (T.view) T.view.frame(wst, dt || 1 / 60);
    T.sky.mesh.position.set(st.x, 0, st.z);
    if (T.marks) T.marks.update(ctx.clock ? ctx.clock.t : 0, menu ? null : nearestAction(st.x, st.z));
    T.people.frame();
  }

  const prevStep = lm.step, prevFrame = lm.frame;
  let lastFrameT = performance.now();
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    try {
      if (state === 'out') stepOut();
      else if (state === 'in' && T) stepIn(dt);
    } catch (e) { ctx.warn('הטרמינל: ' + (e && e.message)); }
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    const now = performance.now(), dt = Math.min(0.1, (now - lastFrameT) / 1000); lastFrameT = now;
    if (state === 'in' && T) { try { frameIn(dt); } catch (e) { ctx.warn('הטרמינל: ' + (e && e.message)); } }
  };

  // ================= ה-api (לבדיקות ולמערכות אחרות) =================
  const tapi = {
    inside: () => state === 'in',
    state: () => state,
    enter: () => enter(),
    exit: () => exit(),
    door: () => ({ x: doorW.x, z: doorW.z }),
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
    // ---- צד הנחיתה ----
    arrivals: () => A,
    level: () => (T ? T.walker.st.lv : null),
    borderPassed: () => bcPassed,
    customsPassed: () => cusPassed,
    arrStats() {
      if (!T) return null;
      return { belts: T.arrDyn.stats(), people: T.people.count(), lowerVisible: T.lower.visible, upperVisible: T.main.visible, ops: LIBT.opsPlaced(T.AR.signs), cells: T.arrLabels.cells, tris: T.arrTris };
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
    _internal: () => T, // לבדיקות ביצועים בלבד
  };
  lm.airport.terminal = tapi;
  // המזוודות מעגלות המטען של שירותי הקרקע → סרט הכבודה של השער
  ctx.on('airport:bags', (e) => { if (e && Number.isFinite(e.gate)) tapi.addBags(e.gate, Number(e.n) || 6); });
  return tapi;
}
