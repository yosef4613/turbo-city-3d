// הטרמינל של שדה התעופה — מבפנים (בקשת הבעלים, גרסה 2). נכנסים ברגל בדלת הראשית (F ליד הדלת; גם מרכב שעצר ליד הכניסה — E רק לרכב),
// מסך מעבר קצר, ובפנים — עולם שלם: אולם גבוה עם חלונות ענק לרחבה (המטוסים האמיתיים של התנועה נראים בחוץ), צ'ק-אין של 8
// חברות התעופה, לוח טיסות חי לפי שעון המשחק, בידוק, 7 חנויות + מלון השדה, מתחם המזון, שערים עם מושבים, שירותים, חדר תפילה,
// פינת ילדים וטרקלין. ליד דלפק או חנות — "F — …" ותפריט קצר. אנשים: נוסעים בתור ובמושבים, עובדים בדלפקים.
// כמו הבית של השחקן (src/systems/home): הפנים נבנה רק בכניסה ומשוחרר ביציאה; השחקן נשאר ליד הדלת מבחוץ בלי שליטה,
// והמצלמה שלנו. בפנים מציירים רק את הפנים: render.setInterior(שכבה) — המצלמה רואה רק את שכבת הטרמינל (ובלי מעבר הצל).
// החיבור: שורה אחת ב-airport/index.js (withTerminal), ו-city.api.terminal() לבדיקות.
import * as THREE from 'three';
import { makePlan, schedule, liveFlights, hhmm, SHOPS, FOOD, CAFE, HOTEL, LOUNGE, AIRLINES, ZSEC, statusOf, STATUS, SLEEP, sleepPrice, EAT_SIT, TAXI_BASE } from './plan.js';
import { buildTerminal } from './build.js';
import { createTerminalMaterial, createTerminalUniforms, createGlass, nightFactor } from './material.js';
import { createLabels, createBoard, signGeometry } from './labels.js';
import { createWalker } from './walker.js';
import { createPeople } from './people.js';
import { createSky, createBridges, skyColors } from './outside.js';
import { showOverlay } from './overlay.js';
import { createInteriorView } from '../../../../shared/interior_cam.js';

export const TERMINAL_LAYER = 7;
const WARM = new THREE.Color(1, 0.9, 0.78);
let MATS = null; // החומרים של הטרמינל (נשמרים בין כניסות)
const DOOR_R = 4.0;     // ברגל: רדיוס הכניסה ליד הדלת
const CAR_R = 22;       // ברכב שעצר ליד הכניסה
const MIN_SHOW = 1100;  // מסך המעבר — לפחות (מ"ש)

export function withTerminal(lm, { L, ctx, world }) {
  const P = makePlan(L);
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
  const doorW = { x: P.OX, z: P.OZ - 1.6, heading: 0 };       // מבחוץ, מול הדלת (פונים צפונה ביציאה)
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };

  let state = 'out';        // out | entering | in | exiting
  let T = null;             // כל מה שנבנה בכניסה
  let hintKey = '', prevMode = null, menu = null, buildMs = 0;
  let loungePaid = false, secPassed = false, lastZ = 0;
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
    T.walker.place(P.door.x, P.door.z + 1.2, Math.PI);
    T.view = createInteriorView(ctx, {
      toWorld: (x, y, z, out) => out.set(P.OX + x, P.G + y, P.OZ + z),
      block: (x, z) => T.walker.camBlocked(x, z),
      ceiling: () => 3.3, // התקרה הנמוכה ביותר (חנויות/חדרים) — האולם עצמו 16 מ'
      layer: TERMINAL_LAYER,
    });
    T.people.place(T.walker.st.x, T.walker.st.z);
    secPassed = false; lastZ = T.walker.st.z;
    state = 'in';
    frameIn(0);
    const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
    ov.close(wait);
    ctx.emit('terminal:entered', { ms: buildMs, tris: T.tris });
    setTimeout(() => toast('ברוכים הבאים לטרמינל · חצים/WASD — הליכה, Shift — ריצה, F — פעולה ליד דלפק או חנות', 'plane', 5200), wait + 300);
    return true;
  }

  async function buildAll(ov) {
    const o = { tris: 0 };
    const group = new THREE.Group();
    group.name = 'airport-terminal-interior';
    group.position.set(P.OX, P.G, P.OZ);
    const tA = performance.now(), ms = {};
    const G = buildTerminal(P, L);
    ms.geo = Math.round(performance.now() - tA);
    ov.progress(0.35);
    // החומרים נשמרים בין כניסות (התוכניות של השיידרים נשארות מקומפלות — כניסה שנייה מהירה)
    if (!MATS) {
      const U0 = createTerminalUniforms();
      const m0 = createTerminalMaterial(U0); m0.side = THREE.DoubleSide;
      const sm = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0 });
      const bm = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.3, metalness: 0 });
      sm.fog = false; bm.fog = false;
      MATS = { U: U0, mat: m0, glassMat: createGlass(), signMat: sm, boardMat: bm };
    }
    const { U, mat, glassMat, signMat, boardMat } = MATS;
    const main = new THREE.Mesh(G.main, mat); main.name = 'terminal-main';
    const glass = new THREE.Mesh(G.glass, glassMat); glass.name = 'terminal-glass'; glass.renderOrder = 3;
    // השלטים: אטלס קבוע + הלוח החי
    const labels = createLabels(P);
    const board = createBoard(P, flights);
    const stat = G.signs.filter((s) => !s.dynamic), dyn = G.signs.filter((s) => s.dynamic);
    signMat.map = signMat.emissiveMap = labels.tex;
    boardMat.map = boardMat.emissiveMap = board.tex;
    const signs = new THREE.Mesh(signGeometry(stat, labels.uvOf), signMat); signs.name = 'terminal-signs';
    const boards = new THREE.Mesh(signGeometry(dyn, board.uvOf), boardMat); boards.name = 'terminal-boards';
    // הנוף בחוץ: שמיים + השרוולים (המטוסים — הצי האמיתי של traffic, בשכבה שלנו)
    const sky = createSky();
    const bridges = createBridges(P);
    // אור: שמיים/קרקע + "שמש" מבעד לחלונות (בלי צל); מנורות הפנים — אפויות ובזוהר
    const hemi = new THREE.HemisphereLight(0xeaf2ff, 0x9a8f80, 1.0);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.2);
    sun.position.set(-40, 60, 120); sun.target.position.set(0, 0, 20);
    group.add(main, glass, signs, boards, sky.mesh, bridges.group, hemi, sun, sun.target);
    ms.labels = Math.round(performance.now() - tA) - ms.geo;
    const walker = createWalker(G.colliders, P.walkways, (x, z) => !loungePaid && Math.abs(x - P.rooms.lounge.door) < 1.5 && Math.abs(z - P.rooms.lounge.z1) < 0.45);
    ov.progress(0.55);
    const q = call('render', 'quality');
    const people = await createPeople(group, G.spots, { quality: q === 'low' ? 'low' : 'high', layer: TERMINAL_LAYER });
    ms.people = Math.round(performance.now() - tA) - ms.geo - ms.labels;
    ov.progress(0.85);
    group.traverse((obj) => { obj.layers.set(TERMINAL_LAYER); if (obj.isMesh) { obj.castShadow = false; obj.receiveShadow = false; obj.userData.shadow = false; obj.userData.tcShadowSet = true; } });
    const R = api('render');
    R.add(group);
    group.updateMatrixWorld(true);
    // מפת הסביבה של הרצפה המבריקה: צילום אחד של האולם (6 פאות, רק שכבת הטרמינל)
    let cubeRT = null, cubeCam = null;
    const renderer = call('render', 'renderer'), scene = call('render', 'scene');
    if (renderer && scene) {
      try {
        cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
        cubeCam = new THREE.CubeCamera(0.3, 1500, cubeRT);
        cubeCam.children.forEach((c) => c.layers.set(TERMINAL_LAYER));
        cubeCam.position.set(P.OX, P.G + 5.5, P.OZ + 28);
        scene.add(cubeCam);
        board.update(nowMin());
        applyLight({ U, hemi, sun, sky, signMat, boardMat }, tod());
        people.frame();
        cubeCam.update(renderer, scene);
        scene.remove(cubeCam);
        const first = !mat.envMap && !MATS.hadEnv;
        mat.envMap = cubeRT.texture; mat.envMapIntensity = 0.85; MATS.hadEnv = true;
        if (first) mat.needsUpdate = true;
      } catch (e) { ctx.warn('הטרמינל: מפת הסביבה — ' + (e && e.message)); }
      ms.cube = Math.round(performance.now() - tA) - ms.geo - ms.labels - ms.people;
      // בלי compileAsync: צילום הקובייה כבר קימפל את כל החומרים (6 כיוונים); בלי קובייה — הקומפילציה תקרה בפריים הראשון, מאחורי מסך המעבר
    }
    ov.progress(1);
    ms.total = Math.round(performance.now() - tA);
    o.tris = G.tris;
    return { group, G, U, mat, glassMat, main, glass, labels, board, signs, boards, signMat, boardMat, sky, bridges, hemi, sun, walker, people, cubeRT, ms, tris: G.tris, fleetT: 0, bridgeT: 0, labelT: 0, actions: makeActions() };
  }

  function disposeAll() {
    if (!T) return;
    const R = api('render');
    if (T.view) { T.view.release(); T.view = null; }
    try { T.people.detach(); } catch { /* */ }
    if (R && T.group) R.remove(T.group);
    for (const m of [T.main, T.glass, T.signs, T.boards]) if (m && m.geometry) m.geometry.dispose();
    if (T.mat) T.mat.envMap = null; // החומרים עצמם נשמרים (MATS)
    if (T.labels) T.labels.dispose();
    if (T.board) T.board.dispose();
    if (T.sky) T.sky.dispose();
    if (T.bridges) T.bridges.dispose();
    if (T.cubeRT) T.cubeRT.dispose();
    T = null;
  }

  // ================= יציאה =================
  function exit() {
    if (state !== 'in') return false;
    state = 'exiting';
    hint(null); closeMenu();
    const ov = showOverlay('נמל התעופה טורבו סיטי', 'יוצאים מהטרמינל…', 0);
    const R = api('render');
    if (R && typeof R.setInterior === 'function') R.setInterior(0);
    else { const cam = call('render', 'camera'); if (cam) cam.layers.set(0); }
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && T && T.savedNear != null) { cam.near = T.savedNear; cam.updateProjectionMatrix(); }
    disposeAll();
    call('player', 'teleport', doorW.x, doorW.z - 0.6, 0);
    call('player', 'setControlEnabled', true);
    prevMode = 'foot';
    state = 'out';
    ov.close(450);
    ctx.emit('terminal:exited', {});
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
    const A = [];
    const add = (id, x, z, r, text, menuFn, keys = ['F']) => A.push({ id, x, z, r, text, menu: menuFn, keys });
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
    return A;
  }
  function nearestAction(x, z) {
    let best = null, bd = 1e9;
    for (const a of T.actions) {
      if (a.id === 'lounge-bar' && !loungePaid) continue;
      const d = Math.hypot(x - a.x, z - a.z);
      if (d < a.r && d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function openAction(a) {
    if (a.menu === 'exit') { exit(); return; }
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
    if (!secPassed && lastZ < ZSEC && st.z >= ZSEC && Math.abs(st.x) < 22) { secPassed = true; toast('ביפ… הבידוק עבר בהצלחה ✓ · נסיעה טובה', 'check', 3000); ctx.emit('terminal:security', {}); }
    lastZ = st.z;
    T.people.update(dt, st.x, st.z, Math.sin(st.yaw), -Math.cos(st.yaw));
    if (menu) { if (hintKey) hint(null); return; }
    const a = nearestAction(st.x, st.z);
    if (a) {
      hint({ keys: a.keys, text: a.text, sub: '' });
      if (input.pressed('action') || (a.menu === 'exit' && input.pressed('use'))) { input.consume('action'); openAction(a); }
    } else if (hintKey) hint(null);
  }

  // ================= בכל פריים =================
  function applyLight(o, t) {
    const nf = nightFactor(t);
    const c = skyColors(t);
    o.U.uNight.value = nf; o.U.uSky.value.copy(c.horizon).lerp(c.zenith, 0.4);
    o.U.uTime.value = ctx.clock ? ctx.clock.t : 0;
    o.hemi.intensity = 0.58 + 0.72 * (1 - nf);
    o.hemi.color.copy(c.zenith).lerp(WARM, 0.6 + 0.4 * nf);
    o.sun.intensity = 1.25 * (1 - nf);
    o.sky.set(c);
    o.signMat.emissiveIntensity = 0.45 + 0.5 * nf;
    o.boardMat.emissiveIntensity = 0.9 + 0.3 * nf;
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
    wst.x = st.x; wst.z = st.z; wst.y = (st.belt ? 0.07 : 0); wst.eyeY = st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch;
    wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0; wst.seated = !!st.seated; wst.seatH = 0.46;
    if (T.view) T.view.frame(wst, dt || 1 / 60);
    T.sky.mesh.position.set(st.x, 0, st.z);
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
  lm.frame = function (night, t, cam) {
    if (prevFrame) prevFrame.call(lm, night, t, cam);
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
    pos: () => (T ? { x: T.walker.st.x, z: T.walker.st.z, yaw: T.walker.st.yaw, seated: T.walker.st.seated, belt: T.walker.st.belt } : null),
    // הזזה לנקודה (מקומית) — לבדיקות ולצילומים (בלי לבדוק קירות)
    walkTo(x, z, yaw, pitch) { if (!T) return false; T.walker.place(x, z, Number.isFinite(yaw) ? yaw : T.walker.st.yaw); if (Number.isFinite(pitch)) T.walker.st.pitch = pitch; lastZ = z; return true; },
    blocked: (x, z) => (T ? T.walker.blocked(x, z) : null),
    actions: () => (T ? T.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })) : []),
    nearAction: () => { if (!T) return null; const a = nearestAction(T.walker.st.x, T.walker.st.z); return a ? a.id : null; },
    menu: () => (menu ? { id: menu.action, options: menu.opts.map((o) => o.label) } : null),
    zones: () => ({
      entrance: [0, 3], info: [P.counters.info.x, P.counters.info.z - 1.4], checkin: [P.checkin[0].x, 17.6], board: [0, 12], security: [P.lanes[1].arch, 22],
      dutyfree: [0, 30], shops: [P.shops[0].x, 31.5], food: [P.food[2].x, P.food[2].z1 + 1.2], gates: [P.gates[3].x + 2, 42.6], prayer: [(P.rooms.prayer.x0 + P.rooms.prayer.x1) / 2, P.rooms.prayer.z0 + 6.5], wc: [P.rooms.wcAir.door, P.rooms.wcAir.z1 + 1.0], kids: [(P.rooms.kids.x0 + P.rooms.kids.x1) / 2, P.rooms.kids.z1 + 1.5], lounge: [P.rooms.lounge.door, P.rooms.lounge.z1 + 1.2],
    }),
    board: (kind = 'dep', n = 8) => (T ? T.board.rows(nowMin(), kind, n) : []),
    bought: () => bought.slice(),
    securityPassed: () => secPassed,
    loungePaid: () => loungePaid,
    stats() {
      if (!T) return { inside: false, state };
      const r = call('render', 'renderer');
      return { inside: state === 'in', buildMs, ms: T.ms, tris: T.tris, people: T.people.count(), logos: T.labels.logos(), flights: flights.length, calls: r ? r.info.render.calls : null, frameTris: r ? r.info.render.triangles : null };
    },
    flights: () => flights.length,
    liveFlights: () => flights.filter((f) => f.live).length,   // כמה מהטיסות בלוח הן מהשדה החי (airport:flights)
  };
  lm.airport.terminal = tapi;
  return tapi;
}
