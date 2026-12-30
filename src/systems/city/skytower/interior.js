// מגדל הרקיע מבפנים (r3-skytower-in, בקשת הבעלים: "פנים של קומה ראשונה ומעלית לקומת התצפית שגם לה יהיה עיצוב פנים").
// נטען בייבוא דינמי רק בכניסה הראשונה (קבוצה משלו ב-vite.config.js — 'skytower-in').
// הפנים נבנים במקום האמיתי — בתוך המגדל, בגובה האמיתי — ובשכבה הרגילה של העיר: מעטפת המגדל חד־צדדית (פונה החוצה),
// כך שמבפנים רואים את העיר האמיתית מבעד לזכוכית (בקומת התצפית — 272 מ' מעל הקרקע, ברמות הפירוט הרחוקות של העיר).
// העיצוב (r4-gfx-inside2): הגאומטריה, האור האפוי והתוכן — interior_props.js (נתונים טהורים), השלטים — interior_signs.js,
// החיבור לרשתות ולחומרים ותא המעלית — interior_link.js. כאן רק הבקר; השורות של העיצוב מסומנות interior_surf.
//   הלובי (קומת הכניסה): תוכנית ה-Y של הבסיס, תקרה של 10.5 מ', דלפק כרטיסים ומודיעין, תערוכה על בניית המגדל (דגם
//   ולוחות), חנות מזכרות, ספסלים, ומבואת המעליות בליבה. אנשים: מבקרים (גברים, בחורים, ילדים), עובדים ומאבטח.
//   המעלית: תא זכוכית — F ליד הדלת → הדלתות נסגרות, מונה קומות וגובה (12 שנ', F — לדלג), התא עולה בתוך המגדל והעיר מתרחקת
//   מבעד לזכוכית, צליל, והדלתות נפתחות למעלה.
//   קומת התצפית: זכוכית מהרצפה עד התקרה מסביב, 3 טלסקופים (F — מבט מוגדל), שלטי כיוון עם מרחקים למקומות אמיתיים,
//   מפת העיר, קפה קטן וספסלים.
// הבנייה (buildTower) — בצעדים ופעם אחת (core/interior_loader.js, הטוען ב-index.js; הגאומטריה והאפייה ב-Worker): מתחילה כשמתקרבים
// לדלת, וביציאה הפנים נשאר בזיכרון. מה שמתאפס בכל כניסה — ב-enterTower.
// הכלים: ההולך והאנשים של הטרמינל (city/airport/terminal), מסך המעבר, ומצלמת הפנים המשותפת (רואים את יוסף מאחור).
import * as THREE from 'three';
import { offsetRing } from '../buildings.js';
import { SKY } from './layout.js';
import { makeFloor } from './interior_props.js';
import { makeAtlas, materials, buildFloor, attach, doorSurf, signsGeometry, createCab, floorArgs, setLight } from './interior_link.js';
import { createWalker } from '../airport/terminal/walker.js';
import { peopleSteps } from '../airport/terminal/people.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { lightHero, heroBack } from '../../../shared/interior_surf.js';
import { walkDoor, arrive } from '../../../core/walkdoor.js';

const FROMTOP = { x: SKY.C[0] - 26, y: 330, z: SKY.C[1] - 10, lx: SKY.C[0] - 520, ly: 60, lz: SKY.C[1] + 60, fov: 62 }; // הנוף מהתצפית, לתפריט הכרטיסים
export const TICKET = 45;            // מחיר הכרטיס לתצפית (₪)
const LIFT_S = 12;                    // משך הנסיעה במעלית
const POOL = { high: { staff: 4, guard: 1, pax: 12, kid: 4 }, low: { staff: 3, guard: 1, pax: 8, kid: 3 } };

function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}

// הבנייה בצעדים (yield — נשימה, yield 0..1 — גם התקדמות): שתי הקומות, תא המעלית, האטלס, דלתות המעלית והדמויות → V
export function* buildTower(S, { ctx, world, G0 }) {
  const R = ctx.api('render'), q = R.quality() === 'low' ? 'low' : 'high';
  const M = materials(), root = new THREE.Group(), floors = {}; root.name = 'skytower-in';
  const atlas = makeAtlas(world);
  yield;
  S.label('גאומטריה (Worker)');
  const data = yield S.job('skytower.geo', floorArgs(world, q, TICKET)); // interior_surf — נתונים טהורים (interior_props.js)
  S.label('קומות');
  for (const kind of ['lobby', 'deck']) {
    const F = makeFloor(kind, G0);
    const B = buildFloor(data[kind], atlas); // interior_surf
    const group = new THREE.Group(); group.name = 'skytower-in-' + kind;
    group.position.set(F.cx, F.y, F.cz);
    const main = new THREE.Mesh(B.mainGeo, M[kind].mat), glass = new THREE.Mesh(B.glassGeo, M.glass); // interior_surf
    glass.renderOrder = 4;
    group.add(main, glass); root.add(group); // interior_surf
    F.signList = B.signs; F.group = group; F.B = B;
    attach(M, F, group); // interior_surf
    // ההולך: בתוך הזכוכית, מחוץ לליבה (חוץ מהתא, כשנוסעים)
    const xs = F.walk.map((p) => p[0]), zs = F.walk.map((p) => p[1]);
    const bounds = { x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, z0: Math.min(...zs) - 1, z1: Math.max(...zs) + 1 };
    F.walker = createWalker(B.colliders, [], (x, z) => !inPoly(x, z, F.walk) || inPoly(x, z, F.coreBlock || (F.coreBlock = offsetRing(F.core, 0.35))), bounds);
    floors[kind] = F;
    yield kind === 'lobby' ? 0.25 : 0.35;
  }
  const cab = createCab(data.cab, M, atlas, floors); root.add(cab.group); // interior_surf
  yield;
  S.label('שלטים');
  yield* atlas.paintSteps();
  M.sign.map = atlas.tex; M.sign.needsUpdate = true;
  yield 0.45;
  // דלתות המעלית: שתי הכנפיים — רשת אחת לכל קומה (קריאת ציור אחת); בכל שינוי — רק המיקומים של הקודקודים (setDoors)
  const doorBox = new THREE.BoxGeometry(0.78, 2.6, 0.05).toNonIndexed(); // interior_surf
  const pv = doorBox.attributes.position.array, pn = doorBox.attributes.normal.array, nvp = pv.length / 3;
  for (const F of Object.values(floors)) {
    const sm = new THREE.Mesh(signsGeometry(F.signList), M.sign); sm.renderOrder = 3; F.group.add(sm);
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pv.length * 2), 3));
    const nn = new Float32Array(pn.length * 2), c = Math.cos(-F.yawSouth), sn = Math.sin(-F.yawSouth);
    for (let k = 0; k < 2; k++) for (let i = 0; i < nvp; i++) { const x = pn[i * 3], z = pn[i * 3 + 2]; nn[(k * nvp + i) * 3] = x * c + z * sn; nn[(k * nvp + i) * 3 + 1] = pn[i * 3 + 1]; nn[(k * nvp + i) * 3 + 2] = -x * sn + z * c; }
    g2.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(F.liftDoor[0], 1.35, F.liftDoor[1]), 4);
    doorSurf(g2, pv, pn, nvp, 0.78, 2.6); // interior_surf
    F.doorMesh = new THREE.Mesh(g2, M[F.kind].mat); F.group.add(F.doorMesh);
    F.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.tcShadowSet = true; o.userData.shadow = false; o.frustumCulled = o === F.doorMesh; } });
    yield;
  }
  // הדמויות: אותן דמויות בשתי הקומות (עוברות עם השחקן — peopleFor); התצפית משתמשת במה שהלובי כבר הזמין
  S.label('דמויות');
  const opts = { quality: q, layer: 0, pool: POOL, workerRole: 'staff' };
  floors.lobby.people = yield* peopleSteps(S, floors.lobby.group, floors.lobby.B.spots, opts);
  floors.deck.people = yield* peopleSteps(S, floors.deck.group, floors.deck.B.spots.slice(0, 6), { ...opts, eager: 0 });
  yield 0.8;
  setLight(M, 0);
  root.updateMatrixWorld(true);
  S.label('כרטיס');
  yield* S.warm(root, { layer: 0 });
  return { root, floors, atlas, M, cab, pv, enter: enterTower };
}
// שחרור מהזיכרון
export function dropTower(V) {
  for (const F of Object.values(V.floors)) try { F.people.detach(); } catch { /* */ }
  V.cab.dispose(); // interior_surf
  for (const F of Object.values(V.floors)) F.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  V.atlas.tex.dispose();
}

// ---------- הבקר: כניסה, הליכה, מעלית, טלסקופ, יציאה. V — מה ש-buildTower בנתה; t0 — מתי נכנסו; onExit — אחרי היציאה ----------
function enterTower({ ctx, V, start = 'lobby', t0, onExit }) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const toast = (text, icon = 'info', ms = 3600) => call('ui', 'toast', text, { icon, ms });
  const { root, floors, cab, pv } = V, nvp = pv.length / 3, cabRing = offsetRing(floors.lobby.core, -0.36);
  for (const F of Object.values(floors)) setDoors(F, 0);
  cab.at(floors.lobby.y);
  call('render', 'add', root);
  function setDoors(F, k) {
    F.open = k;
    const rx = Math.cos(F.yawSouth), rz = Math.sin(F.yawSouth), c = Math.cos(-F.yawSouth), sn = Math.sin(-F.yawSouth);
    const P = F.doorMesh.geometry.attributes.position, A = P.array;
    [-1, 1].forEach((side, kk) => {
      const off = side * (0.392 + k * 0.72), ox = F.liftDoor[0] * 0.982 + rx * off, oz = F.liftDoor[1] * 0.982 + rz * off; // interior_surf
      for (let i = 0; i < nvp; i++) { const x = pv[i * 3], y = pv[i * 3 + 1], z = pv[i * 3 + 2], o = (kk * nvp + i) * 3; A[o] = ox + x * c + z * sn; A[o + 1] = 1.31 + y; A[o + 2] = oz - x * sn + z * c; }
    });
    P.needsUpdate = true;
  }
  let floor = floors[start === 'deck' ? 'deck' : 'lobby'];
  let people = null;
  function peopleFor(F) {
    try { if (people) people.detach(); people = F.people; people.attach(); people.place(F.walker.st.x, F.walker.st.z); } catch (e) { ctx.warn('מגדל הרקיע: האנשים — ' + (e && e.message)); people = null; }
  }
  const cam = call('render', 'camera');
  const savedNear = cam ? cam.near : null;
  if (cam) { cam.near = 0.08; cam.updateProjectionMatrix(); }
  // המצלמה (רואים את יוסף מאחור): במרחב המקומי של הקומה הנוכחית
  const view = createInteriorView(ctx, {
    toWorld: (x, y, z, out) => out.set(floor.cx + x, (S.mode === 'lift' ? cab.y : floor.y) + y, floor.cz + z), // interior_surf (במעלית — עם התא)
    block: (x, z) => (S.mode === 'lift' ? !inPoly(x, z, cabRing) : (!inPoly(x, z, floor.glass) || inPoly(x, z, floor.core))), // interior_surf
    ceiling: () => (S.mode === 'lift' ? 2.72 : floor.H - 0.2), // interior_surf
    layer: 0,
  });
  const S = { mode: 'walk', ticket: false, lift: null, scope: null, menu: null, hintKey: '', bought: 0 };
  function placeAt(F, where) {
    if (where === 'cab') F.walker.place(F.cab[0], F.cab[1], F.yawSouth);
    else if (where === 'liftOut') F.walker.place(F.liftOut[0], F.liftOut[1], F.yawSouth);
    else { const a = arrive(F.exitSill, [F.sx, F.sz], 'enter'); F.walker.place(a.x, a.z, F.yawNorth); }
  }
  placeAt(floor, start === 'deck' ? 'liftOut' : 'entry');
  if (start === 'deck') S.ticket = true;
  peopleFor(floor);
  const buildMs = Math.round(performance.now() - t0);
  setTimeout(() => toast(start === 'deck' ? 'קומת התצפית · F ליד טלסקופ — מבט מוגדל' : 'ברוכים הבאים למגדל הרקיע · F ליד הדלפק — כרטיס לתצפית, ליד המעלית — לעלות', 'info', 5200), 900);
  ctx.emit('skytower:entered', { floor: floor.kind, ms: buildMs });

  // ---------- פאנל המעלית (DOM) ----------
  let panel = null;
  function showPanel(text) {
    if (typeof document === 'undefined') return;
    if (!panel) {
      panel = document.createElement('div');
      panel.dataset.skytowerLift = '1';
      panel.style.cssText = 'position:fixed;top:12%;left:50%;transform:translateX(-50%);z-index:55;padding:14px 26px;border-radius:14px;background:rgba(8,14,20,.82);color:#FFB547;font:800 30px Rubik,Assistant,Arial,sans-serif;direction:rtl;text-align:center;box-shadow:0 6px 30px rgba(0,0,0,.5);pointer-events:none';
      document.body.appendChild(panel);
    }
    panel.innerHTML = text;
  }
  function hidePanel() { if (panel) { panel.remove(); panel = null; } }
  function hint(h) {
    const key = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : '';
    if (key === S.hintKey) return;
    S.hintKey = key; call('ui', 'prompt', h || null);
  }

  // ---------- פעולות ----------
  function nearest() {
    const st = floor.walker.st; let best = null, bd = 1e9;
    for (const a of floor.B.actions) { if (a.id === 'exit') continue; const d = Math.hypot(st.x - a.x, st.z - a.z); if (d < a.r && d < bd) { bd = d; best = a; } }
    return best;
  }
  function openMenu(id, title, opts) {
    S.menu = { id: 'skytower:' + id + ':' + Math.random().toString(36).slice(2, 6), opts };
    call('ui', 'choice', S.menu.id, title, opts.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: 'auto' });
  }
  const offChoice = ctx.on('ui:choice', (e) => {
    if (!S.menu || !e || e.id !== S.menu.id) return;
    const m = S.menu; S.menu = null;
    const o = m.opts[e.choice]; if (o) { try { o.run(); } catch (err) { ctx.warn('מגדל הרקיע: ' + (err && err.message)); } }
  });
  function buyTicket() {
    if (S.ticket) { toast('יש לך כבר כרטיס — המעלית מחכה', 'info'); return true; }
    const ok = call('economy', 'spend', TICKET, 'skytower:ticket');
    if (ok === false) { toast(`אין מספיק כסף — הכרטיס עולה ₪${TICKET}`, 'coin'); return false; }
    S.ticket = true; toast(`כרטיס לתצפית · ₪${TICKET} — המעלית בליבה`, 'coin'); ctx.emit('skytower:ticket', { price: TICKET });
    return true;
  }
  function act(a) {
    if (a.id === 'exit') return; // יוצאים בהליכה, דרך הדלת
    if (a.id === 'desk') { openMenu('desk', 'מגדל הרקיע — כרטיסים ומודיעין', [{ label: S.ticket ? 'כבר יש לך כרטיס לתצפית' : `כרטיס לתצפית, קומה 148 · ₪${TICKET}`, item: { verb: S.ticket ? 'כבר קנית' : 'לקנות כרטיס', art: { city: FROMTOP } }, run: () => buyTicket() }, { label: 'מתי מופע המזרקות?', item: { verb: 'לשאול', art: { city: { at: [SKY.C[0], SKY.C[1] + 30], d: 90, h: 34 } } }, run: () => toast('כל כמה דקות, באגם שמול הכניסה — מהתצפית רואים אותו מלמעלה', 'info', 5000) }]); return; }
    if (a.id === 'shop') { openMenu('shop', 'חנות המזכרות', [['דגם קטן של המגדל', 39], ['גלויה מהתצפית', 5], ['כובע מגדל הרקיע', 29]].map(([n, p]) => ({ label: `${n} · ₪${p}`, run: () => { if (call('economy', 'spend', p, 'skytower:shop') === false) toast(`אין מספיק כסף — ₪${p}`, 'coin'); else { S.bought++; toast(`קנית ${n} · ₪${p}`, 'shop'); } } }))); return; }
    if (a.id === 'cafe') { openMenu('cafe', 'קפה הרקיע', [['קפה', 12], ['מאפה', 14], ['מיץ תפוזים', 11]].map(([n, p]) => ({ label: `${n} · ₪${p}`, run: () => { if (call('economy', 'spend', p, 'skytower:cafe') === false) toast(`אין מספיק כסף — ₪${p}`, 'coin'); else toast(`${n} — בתיאבון, עם נוף של כל העיר`, 'shop'); } }))); return; }
    if (a.id === 'model') { toast('המגדל: 484 מטר, 27 נסיגות בספירלה, שלוש כנפיים סביב ליבה אחת', 'info', 5000); return; }
    if (a.id === 'map') { toast('מקומה 148 רואים את כל טורבו סיטי — מהנמל ועד הגבעות', 'map', 5000); return; }
    if (a.id === 'lift') { if (floor.kind === 'lobby' && !S.ticket) { openMenu('lift', 'המעלית לתצפית', [{ label: `לקנות כרטיס · ₪${TICKET} ולעלות`, item: { name: 'תצפית קומה 148', note: '', say: 'כל טורבו סיטי מלמעלה, מהנמל ועד הגבעות', verb: 'לקנות ולעלות', art: { city: FROMTOP } }, run: () => { if (buyTicket()) startLift(); } }]); return; } startLift(); return; }
    if (a.id.startsWith('scope')) { startScope(a); return; }
  }
  // ---------- המעלית ----------
  function startLift() {
    if (S.mode !== 'walk') return;
    const from = floor, to = floor.kind === 'lobby' ? floors.deck : floors.lobby;
    S.mode = 'lift'; hint(null);
    placeAt(from, 'cab');
    from.walker.st.yaw = from.yawSouth;
    cab.at(from.y); setDoors(from, 1); // interior_surf
    S.lift = { from, to, t: -0.9, phase: 'close', ding: false };
    call('audio', 'play', 'click', { volume: 0.5 });
    ctx.emit('skytower:lift', { from: from.kind, to: to.kind });
  }
  function stepLift(dt, skip) {
    const L = S.lift;
    L.t += dt;
    if (L.phase === 'close') { setDoors(L.from, Math.max(0, Math.min(1, -L.t / 0.7))); if (L.t >= 0) { setDoors(L.from, 0); L.phase = 'ride'; L.t = 0; } return; }
    if (L.phase === 'ride') {
      const up = L.to.kind === 'deck', k = Math.min(1, L.t / LIFT_S), e = k * k * (3 - 2 * k);
      const h = up ? e * (L.to.y - L.from.y) : (1 - e) * (L.from.y - L.to.y);
      cab.at(floors.lobby.y + h); // interior_surf
      const fl = Math.round((h / (floors.deck.y - floors.lobby.y)) * 148);
      showPanel(`מעלית מהירה ${up ? '▲' : '▼'}<br><span style="font-size:52px;color:#FFE6A6">${fl === 0 ? 'G' : fl}</span><br><span style="font-size:20px;color:#9EC9E8">${Math.round(h)} מ' מעל הקרקע · F — לדלג</span>`);
      if (skip || k >= 1) {
        hidePanel();
        floor.group.visible = true;
        floor = L.to; cab.at(floor.y); // interior_surf
        placeAt(floor, 'cab'); floor.walker.st.yaw = floor.yawSouth;
        setDoors(floor, 0);
        L.phase = 'open'; L.t = 0;
        call('audio', 'play', 'ding', { volume: 0.7 });
        peopleFor(floor);
      }
      return;
    }
    if (L.phase === 'open') {
      setDoors(floor, Math.min(1, L.t / 0.8));
      if (L.t >= 0.8) {
        placeAt(floor, 'liftOut');
        S.mode = 'walk'; S.lift = null; setDoors(floor, 0); // interior_surf
        toast(floor.kind === 'deck' ? 'קומת התצפית · 272 מטר — F ליד טלסקופ' : 'הלובי — היציאה לכיכר מאחוריך', 'info', 4200);
        ctx.emit('skytower:arrived', { floor: floor.kind });
      }
    }
  }
  // ---------- הטלסקופ ----------
  function startScope(a) {
    S.mode = 'scope'; hint({ keys: ['←', '→', '↑', '↓'], text: 'טלסקופ — לכוון', sub: 'F — לסיים' });
    S.scope = { yaw0: a.yaw, yaw: a.yaw, pitch: -0.1, x: a.x, z: a.z };
    ctx.emit('skytower:scope', { on: true });
  }
  function stepScope(dt) {
    const sc = S.scope, I = ctx.input;
    sc.yaw += ((I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0)) * 0.6 * dt;
    sc.yaw = sc.yaw0 + Math.max(-1.0, Math.min(1.0, sc.yaw - sc.yaw0));
    sc.pitch = Math.max(-0.7, Math.min(0.15, sc.pitch + ((I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0)) * 0.4 * dt));
  }
  function frameScope() {
    const sc = S.scope, x = floor.cx + sc.x + Math.sin(sc.yaw0) * 2.7, z = floor.cz + sc.z - Math.cos(sc.yaw0) * 2.7, y = floor.y + 1.55; // interior_surf (העין מעבר לזכוכית — בלי מעקה ועמודונים בשדה הראייה)
    const cp = Math.cos(sc.pitch);
    call('render', 'setCameraOverride', { x, y, z, lx: x + Math.sin(sc.yaw) * cp * 10, ly: y + Math.sin(sc.pitch) * 10, lz: z - Math.cos(sc.yaw) * cp * 10, fov: 16 });
    call('player', 'puppet', { x: floor.cx + sc.x, y: floor.y, z: floor.cz + sc.z, heading: sc.yaw, speed: 0, run: 0, seat: 0, seatH: 0.46, climb: 0, layer: 0, visible: false });
  }
  // ---------- הדלת: יוצאים בהליכה (core/walkdoor.js), בפינה שבין שתי הכנפיים הדרומיות ----------
  const L0 = floors.lobby, door = walkDoor(ctx, { id: 'skytower-exit', at: L0.exitSill, out: [L0.sx, L0.sz], halfW: 1.6, side: 'exit', go: () => { exit({ smooth: true }); } });
  // ---------- צעד ופריים ----------
  function step(dt) {
    if (S.closed) return;
    const I = ctx.input;
    view.step();
    if (S.mode === 'lift') { const skip = I.pressed('action'); if (skip) I.consume('action'); stepLift(dt, skip && S.lift.phase === 'ride'); return; }
    if (S.mode === 'scope') { if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); S.mode = 'walk'; S.scope = null; hint(null); ctx.emit('skytower:scope', { on: false }); return; } stepScope(dt); return; }
    const W = floor.walker;
    const fwd = (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0), turn = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
    W.step(fwd, 0, I.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    door.step(dt, floor === L0 ? W.st : null);
    if (S.closed) return;
    if (people) people.update(dt, W.st.x, W.st.z, Math.sin(W.st.yaw), -Math.cos(W.st.yaw));
    if (S.menu) { hint(null); return; }
    const a = nearest();
    if (a) {
      hint({ keys: ['F'], text: a.text, sub: a.sub || '' });
      if (I.pressed('action')) { I.consume('action'); act(a); }
    } else hint(null);
  }
  let lastT = performance.now();
  function frame(night) {
    if (S.closed) return;
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    cab.frame(floor, S, night || 0, now, nearest); // interior_surf (האור לפי השעה, הקומה המוצגת, התא והסימונים)
    lightHero(call('render', 'scene'), (night || 0) * (floor.kind === 'deck' ? 0.45 : 0.9)); // interior_surf (התצפית עמומה)
    if (S.mode === 'scope') { frameScope(); return; }
    const m = ctx.input.mouse ? ctx.input.mouse() : null, W = floor.walker;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    view.frame({ x: st.x, z: st.z, y: 0, eyeY: st.eyeY, yaw: st.yaw, pitch: st.pitch, speed: st.speed, run: ctx.input.down('boost') && st.speed > 0.1 ? 1 : 0, seated: st.seated }, dt);
    if (people) people.frame();
  }
  // smooth — הדלת: קודם המסך נסגר ורק אז מחליפים מקום; בלי — מיד (קפיצה במפה, משימה)
  let leaving = null;
  function exit({ smooth = false } = {}) {
    if (leaving && !smooth) { swapOut(leaving); return true; }
    if (S.closed) return false;
    S.closed = true;
    hint(null); hidePanel();
    if (S.menu) { call('ui', 'closeChoice', S.menu.id); S.menu = null; }
    const ov2 = showOverlay('מגדל הרקיע', 'יוצאים לכיכר…', 0, { quick: !ctx.sync, engine: ctx.engine, row: ['להתראות'], icon: '🏙', bg: 'radial-gradient(ellipse at 50% 40%,#1d4a6e 0%,#0c2539 55%,#06131f 100%)' });
    if (smooth && !ctx.sync) { leaving = ov2; ov2.shown.then(() => { if (leaving === ov2) swapOut(ov2); }); return true; }
    swapOut(ov2);
    return true;
  }
  function swapOut(ov2) {
    leaving = null;
    try { view.release(); } catch { /* */ }
    call('render', 'setCameraOverride', null);
    if (cam && savedNear != null) { cam.near = savedNear; cam.updateProjectionMatrix(); }
    try { if (people) people.detach(); } catch { /* */ }
    heroBack();
    call('render', 'remove', root); // הפנים נשאר בזיכרון לכניסה הבאה (dropTower משחרר)
    try { offChoice && offChoice(); } catch { /* */ }
    ov2.close(450);
    ctx.emit('skytower:exited', {});
    if (onExit) onExit();
  }
  return {
    step, frame, exit,
    floor: () => floor.kind,
    doorAmount: () => door.amount,
    exitSill: () => ({ at: L0.exitSill.slice(), out: [L0.sx, L0.sz] }),
    mode: () => S.mode,
    ticket: () => S.ticket,
    pos: () => ({ x: floor.walker.st.x, z: floor.walker.st.z, yaw: floor.walker.st.yaw, floor: floor.kind, y: floor.y }),
    actions: () => floor.B.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })),
    nearAction: () => { const a = nearest(); return a ? a.id : null; },
    walkTo(x, z, yaw) { floor.walker.place(x, z, Number.isFinite(yaw) ? yaw : floor.walker.st.yaw); return true; },
    goAction(id) { const a = floor.B.actions.find((q) => q.id === id); if (!a) return false; floor.walker.place(a.x, a.z, Number.isFinite(a.yaw) ? a.yaw : floor.walker.st.yaw); return true; },
    act(id) { const a = floor.B.actions.find((q) => q.id === id); if (!a) return false; act(a); return true; },
    buyTicket, startLift,
    lift: () => (S.lift ? { phase: S.lift.phase, t: +S.lift.t.toFixed(2), to: S.lift.to.kind } : null),
    scope: () => (S.scope ? { yaw: S.scope.yaw, pitch: S.scope.pitch } : null),
    people: () => (people ? people.count() : null),
    view: () => view.debug(),
    stats: () => ({ floor: floor.kind, buildMs, tris: Object.values(floors).reduce((n, F) => n + F.B.tris, 0) | 0, floors: Object.fromEntries(Object.values(floors).map((F) => [F.kind, F.B.tris | 0])), signs: Object.values(floors).reduce((n, F) => n + F.signList.length, 0) }),
  };
}
