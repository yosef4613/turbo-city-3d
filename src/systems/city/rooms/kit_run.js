// ערכת החדרים — "המנוע" של מבנה פתוח: טעינה מדורגת, קומות, דלתות נעות, הליכה ומצלמה, פעולות (F), תפריטים, מעלית, חפצים ניידים, תאורת אזעקה.
// נוצר בכניסה ומשתחרר ביציאה. index.js מפעיל אותו; קובץ המבנה מקבל ממנו את R (בפעולות, ב-start וב-step).
import * as THREE from 'three';
import { normalize, buildStorey } from './kit.js';
import { atlas, buildingUniforms, createRoomMaterial, createGlassMaterial, m } from './kit_mat.js';
import { RoomGeo } from './kit_geo.js';
import { viewUniforms } from './kit_view.js';
import { createSigns, createScreens } from './kit_signs.js';
import { createWalker, createNav, createSight } from './kit_walk.js';
import { createPeople, warmLooks } from './kit_people.js';
export { warmLooks };
import { runSteps, warmSteps } from '../../../core/interior_loader.js';
import { walkDoor } from '../../../core/walkdoor.js';
import { createInteriorView, OCC_UNIFORMS } from '../../../shared/interior_cam.js';

export const ROOMS_LAYER = 8;
const now = () => performance.now();
// הפסקה: משחררים את הדפדפן אחרי ~10 מ"ש של עבודה (מסך המעבר ממשיך לזוז, והשמע לא נקטע)
export function slicer(ms = 10) { let t = now(); return async () => { if (now() - t > ms) { await new Promise((r) => (typeof MessageChannel !== 'undefined' ? ((c) => { c.port1.onmessage = r; c.port2.postMessage(0); })(new MessageChannel()) : setTimeout(r, 0))); t = now(); } }; }
const nightOf = (t) => (t < 5.6 || t > 19.6 ? 1 : t < 7 ? (7 - t) / 1.4 : t > 18.2 ? (t - 18.2) / 1.4 : 0);

/** חימום מראש כשמתקרבים לדלת: האטלס (בחתיכות) */
export function warm(pause) { return atlas(pause); }

/** בונה את מה שלא תלוי בכניסה: רשתות, אור, שלטים, דלתות וחפצים. רץ ברקע כשמתקרבים (pause נושם בין צעדים) ונשמר לכניסה הבאה */
export async function prepareBuilding({ ctx, B, quality, pause }) {
  const T0 = now(), ms = {}, mark = (k) => { ms[k] = Math.round(now() - T0); }; void ctx;
  { const t = await atlas(pause), R = ctx.api('render'); if (R && R.keepTexture) R.keepTexture(t); } mark('atlas'); 

  const plan = normalize(B), U = buildingUniforms(), signs = createSigns(U);
  const root = new THREE.Group(); root.name = 'rooms-' + B.id; 
  const ST = [];
  for (const S of plan.storeys) {
    const b = await buildStorey(B, S, signs, pause);
    const g = new THREE.Group(); g.name = 'storey-' + S.id;
    const inner = new THREE.Group(); inner.position.y = S.y; g.add(inner);
    const US = { uLight: { value: b.light.tex }, uLRect: { value: b.light.rect }, uStorey: { value: new THREE.Vector2(S.y, S.h) }, uHor: { value: S.horizon }, ...viewUniforms() };
    const mat = createRoomMaterial(U, US), main = new THREE.Mesh(b.main.geo, mat); main.name = 'rooms-main-' + S.id; main.frustumCulled = false; inner.add(main);
    ST.push({ S, b, g, inner, mat, main, US, leaves: [], props: [] }); root.add(g); await pause();
  }
  mark('geo'); 
  const glassMat = createGlassMaterial(U);
  const signMeshes = await signs.build(quality === 'low' ? 1536 : 2048, pause); for (const [si, me] of signMeshes) ST[si].inner.add(me);
  await pause(); mark('signs');
  const leafGeo = makeLeaf();
  for (const Q of ST) {
    // זכוכית קבועה — רשת אחת
    if (Q.b.glass.length) { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glassMat, Q.b.glass.length); const o = new THREE.Object3D(); Q.b.glass.forEach((p, i) => { o.position.set(p.x, p.y + p.h / 2, p.z); o.rotation.set(0, -p.yaw, 0); o.scale.set(p.w, p.h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.renderOrder = 4; im.frustumCulled = false; Q.inner.add(im); Q.glass = im; }
    // כנפי הדלתות: עץ/מתכת (מופע לכל כנף) וזכוכית
    const mk = (list, geo, mat, slide) => { if (!list.length) return; const parts = []; for (const l of list) { const dbl = slide ? l.w > 1.2 : l.D.kind === 'double' || l.w > 1.35; for (const s of dbl ? [-1, 1] : [1]) parts.push({ l, s, dbl, slide }); } const im = new THREE.InstancedMesh(geo, mat, parts.length); im.frustumCulled = false; im.name = slide ? 'rooms-gdoors' : 'rooms-doors'; const c = new THREE.Color(); if (!slide) parts.forEach((p, i) => im.setColorAt(i, c.set(p.l.D.color || '#a9774a').convertLinearToSRGB().setRGB(Math.sqrt(new THREE.Color(p.l.D.color || '#a9774a').r), Math.sqrt(new THREE.Color(p.l.D.color || '#a9774a').g), Math.sqrt(new THREE.Color(p.l.D.color || '#a9774a').b)))); if (slide) im.renderOrder = 5; Q.inner.add(im); Q.leaves.push({ im, parts }); };
    mk(Q.S.leaves, leafGeo, Q.mat, false); mk(Q.S.glassLeaves, new THREE.BoxGeometry(1, 1, 0.04), glassMat, true);
    for (const l of [...Q.S.leaves, ...Q.S.glassLeaves]) { l.open = 0; l.t = 0; }
    // חפצים ניידים
    for (const p of Q.S.props || []) { const g = new RoomGeo(2000); g.room('*'); g.at(0, 0, 0, 0); await pause(); p.draw(g); const b = g.build(), me = new THREE.Mesh(b.geo, Q.mat); me.position.set(p.x, p.y, p.z); me.rotation.y = -p.yaw; me.name = 'rooms-prop-' + p.id; me.userData.room = p.room; Q.inner.add(me); Q.props.push({ id: p.id, me, p }); }
  }
  // רשתות משל המבנה עצמו (סוכנות הרכב: הרכבים בחומרים האמיתיים): B.models({ctx, quality, pause}) → [{obj, storey?, dispose?}]. נבנות ברקע עם המבנה, וכך גם בצילום של הפנים מבחוץ
  const models = []; if (B.models) { await pause(); for (const q of (await B.models({ ctx, quality, pause })) || []) { ST[q.storey || 0].inner.add(q.obj); models.push(q); } mark('models'); }
  // התנגשויות, ניווט וראות — גם הם מראש
  await pause(); const walker = createWalker(plan, ST.map((q) => q.b.col)), nav = createNav(plan, walker), sight = createSight(plan); await pause(); await nav.prepare(pause); mark('nav');
  return { B, plan, U, signs, signMeshes, root, ST, glassMat, leafGeo, walker, nav, sight, ms, quality, models, dispose() { for (const q of models) if (q.dispose) q.dispose(); signs.dispose(); for (const Q of ST) { Q.b.light.tex.dispose(); Q.b.main.geo.dispose(); Q.mat.dispose(); if (Q.glass) { Q.glass.geometry.dispose(); Q.glass.dispose(); } for (const L of Q.leaves) { if (L.im.geometry !== leafGeo) L.im.geometry.dispose(); L.im.dispose(); } for (const p of Q.props) p.me.geometry.dispose(); } for (const [, me] of signMeshes) me.geometry.dispose(); leafGeo.dispose(); glassMat.dispose(); } };
}

// ---------- רואים פנימה והחוצה (shared/see_through.js) ----------
/** הדלת החיצונית של התוכנית שמתאימה לדלת d של המקום (to / inside) */
function outerDoor(plan, d) {
  const q = d.inside || {}, si = q.storey || 0, S0 = plan.storeys[si]; if (!S0) return null; const tx = q.x ?? (d.to && d.to.at ? d.to.at[0] : 0), tz = q.z ?? (d.to && d.to.at ? d.to.at[1] : 0);
  let D = null, bd = 1e9; for (const e of S0.doors) { if (e.rooms.length !== 1 || e.kind === 'window') continue; const k = Math.hypot(e.x - tx, e.z - tz); if (k < bd) { bd = k; D = e; } } return D ? { D, S0, si } : null;
}
/** המבנה מוכן ברקע, והשחקן בחוץ: צילום אחד של החדר שמאחורי כל דלת. view(d) → המידות של הפתח בחוץ, או null (אין פתח שקוף) */
export async function lookIn({ ctx, W, pl, SEE, alive, view }) {
  const { plan, U, root, ST } = W, todo = (pl.doors || []).filter((d) => view(d) && !SEE.has('rooms:' + pl.id + ':' + d.id)); if (!todo.length || !alive()) return;
  root.position.set(pl.x, pl.y, pl.z); root.traverse((o) => { o.layers.set(ROOMS_LAYER); if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } }); root.updateMatrixWorld(true);
  if (!(await runSteps(warmSteps(ctx, root, { layer: ROOMS_LAYER }), { stop: () => !alive() }))) return; // מאגרים, טקסטורות ותוכניות — אחת־אחת בין פריימים, לפני הציור
  for (const d of todo) {
    const q = outerDoor(plan, d); if (!q || !alive()) continue; const { D, S0, si } = q, v = view(d), o = D.out || [0, 1], r = S0.byId.get(D.rooms[0]);
    const f = [-o[0], -o[1]], rt = [-f[1], f[0]], C = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([x, z]) => [(x - D.x) * rt[0] + (z - D.z) * rt[1], (x - D.x) * f[0] + (z - D.z) * f[1]]), us = C.map((c) => c[0]), h = Math.min(v.h, D.h);
    SEE.inside('rooms:' + pl.id + ':' + d.id, { objs: [root], layer: ROOMS_LAYER, x: pl.x + D.x, y: pl.y + S0.y, z: pl.z + D.z, nx: o[0], nz: o[1], w: Math.min(D.w, v.w), h, box: [Math.min(...us), Math.max(...us), r.h, Math.min(26, Math.max(...C.map((c) => c[1])))], skip: 0.3, alive,
      pose() { U.uBInv.value.copy(root.matrixWorld).invert(); U.uCamL.value.set(D.x + o[0] * 2, S0.y + 1.5, D.z + o[1] * 2); U.uDay.value = 1 - nightOf(ctx.clock ? ctx.clock.tod : 12); U.uAlarm.value = 0; U.uPow.value = 1; U.uExp.value = 1; for (const Q of ST) { Q.g.visible = Q.S.i === si; } },
      clean() { for (const Q of ST) Q.g.visible = true; } });
  }
}
/** צילום של מבנה שלא נמצאים בו (מסך חדרי הבריחה): המבנה נכנס לסצנה לפריים אחד. B.photo(W) → רשתות נוספות (הנוף בחלונות) */
export async function shootClosed({ ctx, W, pl, v, alive, grab }) {
  const { plan, U, root, ST } = W, S0 = plan.storeys[v.storey || 0], extra = W.B.photo ? await W.B.photo(W) : null; root.position.set(pl.x, pl.y, pl.z); if (extra) root.add(extra.obj);
  root.traverse((o) => { o.layers.set(ROOMS_LAYER); if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } }); root.updateMatrixWorld(true); const free = () => { if (extra) { extra.obj.removeFromParent(); extra.dispose(); } };
  if (!(await runSteps(warmSteps(ctx, root, { layer: ROOMS_LAYER }), { stop: () => !alive() }))) { free(); return false; }
  const c = v.cam, l = v.look; let was = null;
  const ok = await ctx.api('render').bake({ objs: [root], layer: ROOMS_LAYER, inside: true, alive, pose: { x: pl.x + c.x, y: pl.y + S0.y + c.y, z: pl.z + c.z, lx: pl.x + l.x, ly: pl.y + S0.y + l.y, lz: pl.z + l.z, fov: c.fov || 62, near: 0.06 }, grab,
    before() { was = OCC_UNIFORMS.uOccR.value; OCC_UNIFORMS.uOccR.value = 0; U.uBInv.value.copy(root.matrixWorld).invert(); U.uCamL.value.set(c.x, S0.y + c.y, c.z); U.uDay.value = v.day ?? 0; U.uAlarm.value = 0; U.uPow.value = 1; U.uExp.value = 1; for (const Q of ST) Q.g.visible = Q.S === S0; if (v.prep) v.prep(W); },
    after() { OCC_UNIFORMS.uOccR.value = was; for (const Q of ST) Q.g.visible = true; } });
  free(); return ok;
}
/** ctx, W — מה ש-prepareBuilding החזיר, pl — רשומת המקום (index.js), origin {x,y,z}, to — {room|at, yaw, storey}, mem — זיכרון המבנה (נשמר), onExit(doorId) */
export async function openBuilding({ ctx, world, W, pl, origin, to, mem, progress, onExit }) {
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { ctx.warn('חדרים: ' + id + '.' + fn + ' — ' + (e && e.message)); return undefined; } };
  const T0 = now(), ms = {}, pause = slicer(16), mark = (k) => { ms[k] = Math.round(now() - T0); };
  const quality = call('render', 'quality') === 'low' ? 'low' : 'high', renderer = call('render', 'renderer');
  const { B, plan, U, signs, root, ST, glassMat, leafGeo } = W, extraMeshes = [], groups = ST.map((q) => q.g); void groups;
  root.position.set(origin.x, origin.y, origin.z); root.rotation.set(0, 0, 0); Object.assign(ms, W.ms); progress(0.5);
  // מבנה שזז (אוניית הנוסעים, cruise.js): pl.live = { pose(o) → {x, y, z, h} עכשיו, leave() → true או למה אי אפשר לרדת }. החלונות שלו פתוחים אל העולם החי
  const live = pl.live && call('render', 'liveGain') ? pl.live : null, O = { x: origin.x, y: origin.y, z: origin.z, h: 0, c: 1, s: 0 };
  function follow() { live.pose(O); O.c = Math.cos(O.h); O.s = Math.sin(O.h); root.position.set(O.x, O.y, O.z); root.rotation.y = -O.h; root.updateMatrixWorld(true); U.uBInv.value.copy(root.matrixWorld).invert(); }
  // האם חלון (או שמיים פתוחים) נמצא עכשיו בתוך התמונה — אחרת אין טעם לצייר את העיר מאחוריו
  const FRL = new THREE.Frustum(), PML = new THREE.Matrix4(), BXL = new THREE.Box3();
  function cityInView() { // לא world: זה השם של נתוני העולם שהחדרים קוראים (R.world)
    const c = call('render', 'camera'); if (!c) return false; for (const id of S.see) { const r = plan.roomOf.get(id); if (r && r.sky) return true; }
    FRL.setFromProjectionMatrix(PML.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(root.matrixWorld));
    for (const Q of ST) { if (!Q.g.visible) continue; for (const w of Q.S.wins || []) { if (w.room && !S.see.has(w.room) && Q.S.i === st.si) continue; const ox = w.out[0], oz = w.out[1]; if ((w.x - camL.x) * ox + (w.z - camL.z) * oz < -0.05) continue; const hx = Math.abs(oz) * w.w / 2 + 0.05, hz = Math.abs(ox) * w.w / 2 + 0.05; BXL.min.set(w.x - hx, Q.S.y + w.y, w.z - hz); BXL.max.set(w.x + hx, Q.S.y + w.y + w.h, w.z + hz); if (FRL.intersectsBox(BXL)) return true; } }
    for (const D of plan.storeys[st.si].doors) if (D.rooms.length === 1 && S.see.has(D.rooms[0])) { BXL.min.set(D.x - 1.5, plan.storeys[st.si].y, D.z - 1.5); BXL.max.set(D.x + 1.5, plan.storeys[st.si].y + D.h, D.z + 1.5); if (FRL.intersectsBox(BXL)) return true; }
    return false;
  }
  for (const Q of ST) Q.US.uViewN.value = live ? -1 : Math.max(0, Q.US.uViewN.value);
  // המבנה נשמר בין כניסות: מחזירים דלתות וחפצים למצב ההתחלה
  for (const Q of ST) { for (const l of [...Q.S.leaves, ...Q.S.glassLeaves]) { l.open = 0; l.t = 0; l.D.held = false; l.D.shut = false; l.D.lock = false; } for (const q of Q.props) { const { me, p } = q; Q.inner.add(me); me.position.set(p.x, p.y, p.z); me.rotation.set(0, -p.yaw, 0); me.scale.set(1, 1, 1); me.visible = true; me.hidden = false; me.always = false; q.hidden = false; q.always = false; } }
  U.uAlarm.value = 0; U.uPow.value = 1;
  const { walker, nav, sight } = W, st = walker.st; walker.fresh(); nav.fresh();
  // האורות של הדמויות (אותו הרכב כמו בטרמינל ובקניון — אותן תוכניות שיידר לשחקן)
  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x8d8678, 1.5), sun = new THREE.DirectionalLight(0xfff1dc, 1.0); sun.position.set(-20, 60, 30); sun.target.position.set(0, 0, 0); root.add(hemi, sun, sun.target);
  const people = createPeople({ ctx, plan, groups: ST.map((q) => q.inner), layer: ROOMS_LAYER, nav, walker, quality, extraMeshes });
  for (const q of extraMeshes) root.add(q);
  const inside = (x, z, si, id) => { const r = walker.roomAt(x, z, si); return r && r.id !== id ? r.id : null; }; // חפץ או מסך שחדר אחד שם בתוך חדר אחר
  const screens = ST.map((q, i) => { for (const d of q.S.screens) d.room2 = inside(d.x, d.z, i, d.room); const s = createScreens(q.S.screens, U, null, () => call('render', 'renderer')); if (s.me) q.inner.add(s.me); return s; });
  const setup = (o) => { o.layers.set(ROOMS_LAYER); if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } };
  root.traverse(setup);

  // ---------- המצב ----------
  const S = { mode: 'walk', t: 0, menu: null, hintKey: '', vis: new Set(), see: new Set(), hole: '', boxes: {}, vk: null, dir: null, visT: -1, vx: 1e9, vz: 1e9, vsi: -1, room: null, closed: false, tasks: [], hold: null, queue: [], alarm: 0, pow: 1, cut: null, carry: null, loops: [], added: [], offs: [] };
  const actions = [];
  const props = {}; for (const q of ST) for (const p of q.props) props[p.id] = p.me;
  const toast = (t, icon = 'info', msx = 3800) => call('ui', 'toast', t, { icon, ms: msx });
  const R = {
    ctx, call, api: A, world, B, photo: (v) => photo(v), plan, mem, people, props, walker, nav, st, U, THREE, doorId: null,
    tod: () => (ctx.clock ? ctx.clock.tod : 12), t: () => S.t, room: () => S.room, storey: () => st.si, quality, toast,
    emit: (type, p) => ctx.emit(type, p),
    sfx(id, o) { return call('audio', 'play', id, o || { volume: 0.6 }); },
    /** תשלום: true אם שולם; אחרת הודעה שאין מספיק */
    pay(price, why) { const ok = call('economy', 'spend', price, 'rooms:' + B.id + ':' + (why || '')); if (ok === false) { toast(`אין מספיק כסף — ₪${price}`, 'coin'); return false; } return true; },
    earn(sum, why) { call('economy', 'add', sum, 'rooms:' + B.id + ':' + (why || '')); },
    /** תפריט: options = [{label, run, item?}]; item — שם, הסבר וציור (ui/shop). look: 'side' — תמיד בלוח הצד */
    /** סוגר דף פתוח (civic_build.js · sheet) ומחזיר את השליטה; false — לא היה דף */
    closeSheet() { if (!R._sheet) return false; R._sheet.close(); return true; },
    menu(title, options, look = 'auto') { S.menu = { id: 'rooms:' + B.id + ':' + ++menuN, title, options }; call('ui', 'choice', S.menu.id, title, options.map((o, i) => ({ id: i, label: o.label, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: look }); },
    /** משפט של דמות (כתובית קצרה) + תנועת דיבור */
    say(P, text, sec = 3.6) { if (typeof P === 'string') P = people.get(P); if (P) { P.anim.talk(true); P.talkT = sec; P.faceT = { x: st.x, z: st.z }; } toast((P && P.d.name ? P.d.name + ': ' : '') + text, 'talk', sec * 1000); },
    /** פעולה שלוקחת זמן: יוסף עומד במקום, פס התקדמות, ואז done() */
    work(sec, text, done, o = {}) { S.hold = { t: 0, sec, text, done, o }; st.speed = 0; hint({ keys: [], text, sub: '…' }); if (o.sfx) R.sfx(o.sfx); },
    after(sec, fn) { S.tasks.push({ t: S.t + sec, fn }); },
    every(sec, fn) { const q = { t: S.t + sec, fn, sec }; S.tasks.push(q); return () => { q.dead = true; }; },
    sit(seat) { walker.sit(seat); }, stand() { if (st.seated) { st.seated = false; if (st.standAt) { st.x = st.standAt.x; st.z = st.standAt.z; } } },
    move(p, storey) { walker.place(p.x, p.z, p.yaw, storey ?? st.si); S.vsi = -1; },
    /** מעבר קומה עם החשכה קצרה ("המעלית") */
    travel(p, storey, text = 'מעלית…') { fade(text, () => { R.move(p, storey); R.sfx('ding', { volume: 0.6 }); }); },
    lift(stops) { const me = stops.find((q) => q.storey === st.si); R.menu(me ? `המעלית · עכשיו ב${me.label.split(/ [—·] /)[0].replace(/^ה(?=גג|לובי)/, '')}` : 'המעלית', stops.filter((q) => q.storey !== st.si).map((q) => ({ label: q.label, item: { art: { view: q.view || { storey: q.storey, at: q.at } } }, run: () => R.travel(q.at, q.storey, q.label) }))); },
    alarm(on) { S.alarm = on ? 1 : 0; }, isAlarm: () => S.alarm > 0,
    /** הפסקת חשמל: false — חושך כחלחל, רק מסכים וחלונות; true — חוזר */
    power(on, room) {
      if (room) { S.lit = S.lit || new Set(); const list = [].concat(room); if (on) for (const r of list) S.lit.add(r); else { if (S.pow) { S.pow = 0; for (const r of plan.roomOf.keys()) S.lit.add(r); } for (const r of list) S.lit.delete(r); } }
      else { S.pow = on ? 1 : 0; S.lit = null; }
      U.uLitN.value = 0; if (S.lit && !S.pow) for (const id of S.lit) { const r = plan.roomOf.get(id); if (r && r.storey.i === st.si && U.uLitN.value < 16) U.uLit.value[U.uLitN.value++].set(r.x0, r.z0, r.x1, r.z1); } S.litSi = st.si;
    }, hasPower: (room) => S.pow > 0 || !!(room && S.lit && S.lit.has(room)),
    redraw(id) { for (const s of screens) s.redraw(id); },
    addAction(a) { const q = normAct(a); actions.push(q); return q; }, removeAction(id) { for (let i = actions.length - 1; i >= 0; i--) if (actions[i].id === id) actions.splice(i, 1); },
    addPerson: async (d) => { const P = await people.make(d); return P; },
    /** יוסף מחזיק חפץ (מ-props) לפניו; null — מניח */
    carry(id, o = {}) { if (S.carry && !id) { const c = S.carry; S.carry = null; if (o.at) { c.position.set(o.at.x, o.at.y || 0, o.at.z); c.rotation.y = -(o.at.yaw || 0); } return c; } S.carry = id ? props[id] : null; return S.carry; }, carrying: () => S.carry,
    slide(obj, p, sec, done) { const o = typeof obj === 'string' ? props[obj] : obj, a = { x: o.position.x, y: o.position.y, z: o.position.z, r: o.rotation.y }, t0 = S.t; const q = { t: 0, live: (dt) => { const k = Math.min(1, (S.t - t0) / sec), e = k * k * (3 - 2 * k); o.position.set(a.x + (p.x - a.x) * e, a.y + ((p.y ?? a.y) - a.y) * e, a.z + (p.z - a.z) * e); if (Number.isFinite(p.yaw)) o.rotation.y = a.r + (-p.yaw - a.r) * e; void dt; if (k >= 1) { q.dead = true; if (done) done(); } } }; S.tasks.push(q); },
    /** עוגנים של המבנה (B.anchors: {שם: {x, z, yaw, y?, room? | storey?}}) — בקואורדינטות המבנה */
    anchor(name) { const a = (B.anchors || {})[name]; if (!a) return null; const r = a.room && plan.roomOf.get(a.room); return { yaw: 0, ...a, storey: a.storey ?? (r ? r.storey.i : 0) }; },
    /** החדרים שמצוירים עכשיו · איפה יוסף (קואורדינטות המבנה) */
    see: () => [...S.see],
    pos: () => ({ x: st.x, y: st.y, z: st.z, yaw: st.yaw, storey: st.si, room: S.room, seated: st.seated }),
    /** מקומי → עולם */
    pose: () => O, world3: (x, y, z, si = 0) => ({ x: origin.x + x, y: origin.y + (plan.storeys[si] ? plan.storeys[si].y : 0) + (y || 0), z: origin.z + z }),
    /** חפץ או דמות של משימה (Object3D): נכנס לשכבת הפנים, at — קואורדינטות המבנה {x, y, z, yaw, storey, room?}; יורד לבד ביציאה. room — מצויר רק כשרואים את החדר */
    add(obj, at) { obj.traverse((o) => { o.layers.set(ROOMS_LAYER); if (o.isMesh) o.castShadow = o.receiveShadow = false; }); const si = at && at.storey != null ? at.storey : st.si; let box = ST[si].inner; if (at && at.room) { box = S.boxes[at.room]; if (!box) { box = S.boxes[at.room] = new THREE.Group(); box.visible = S.see.has(at.room); ST[si].inner.add(box); S.added.push(box); } } box.add(obj); if (at) { obj.position.set(at.x, at.y || 0, at.z); if (Number.isFinite(at.yaw)) obj.rotation.y = -at.yaw; } S.added.push(obj); return obj; },
    remove(obj) { const i = S.added.indexOf(obj); if (i >= 0) S.added.splice(i, 1); obj.removeFromParent(); },
    /** דמות שמנוהלת במערכת אחרת (npc) ונמצאת במקום בעולם — מציגים גם בשכבת הפנים; מחזיר פונקציה שמבטלת */
    show(obj) { const L = []; obj.traverse((o) => { L.push([o, o.layers.mask]); o.layers.enable(ROOMS_LAYER); }); const off = () => { for (const [o, m0] of L) o.layers.mask = m0; }; S.offs.push(off); return off; },
    /** דופק למוניטור (K.monitor({live: 'שם'})): פעימות בדקה, 0 — קו ישר, null — כבוי */
    pulse(id, bpm) { R.pulses[id] = bpm; }, pulses: {},
    /** סצנה: המצלמה בנקודה קבועה (קומה) sec שניות; פקדים נעולים */
    /** צילום בחדר. sec ≤ 0 — מסיימים את הצילום ומחזירים את המצלמה (קודם 0 חולק ב-0, והמצלמה קיבלה NaN לפריים) */
    shot(cam, look, sec, done) { if (!(sec > 0)) { S.cut = null; if (done) done(); return; } S.cut = { cam, look, t: 0, sec, done, fov: cam.fov || 55 }; },
    exit: (door) => close(door),
  };
  let menuN = 0;
  const scrUpdate = (i, t) => { screens[i].setR(R); screens[i].update(t, st.x, st.z, S.see); };

  function normAct(a) {
    const rm = a.room ? plan.roomOf.get(a.room) : null, p = a.at ? (Array.isArray(a.at) ? { x: a.at[0], z: a.at[1] } : a.at) : rm ? { x: (rm.x0 + rm.x1) / 2, z: (rm.z0 + rm.z1) / 2 } : { x: 0, z: 0 };
    return { ...a, x: p.x, z: p.z, r: a.r || 1.5, si: a.storey ?? (rm ? rm.storey.i : 0), roomId: a.room || null };
  }
  // יציאות: הולכים החוצה דרך הדלת. לכל דלת של המקום — הדלת החיצונית של התוכנית שקרובה ל-to/inside שלה
  const exits = [];
  for (const d of pl.doors || []) {
    const q = d.inside || {}, si = q.storey || 0, S0 = plan.storeys[si]; if (!S0) continue; const tx = q.x ?? (d.to && d.to.at ? d.to.at[0] : 0), tz = q.z ?? (d.to && d.to.at ? d.to.at[1] : 0);
    let D = null, bd = 1e9; for (const e of S0.doors) { if (e.rooms.length !== 1) continue; const k = Math.hypot(e.x - tx, e.z - tz); if (k < bd) { bd = k; D = e; } } if (!D) { if (!d.hidden) ctx.warn('חדרים: אין דלת החוצה בתוכנית ל-' + d.id); continue; }
    const o = D.out || [0, 1], at = [origin.x + D.x + o[0] * 0.35, origin.z + D.z + o[1] * 0.35];
    exits.push({ id: d.id, si, x: D.x + o[0] * 0.35, z: D.z + o[1] * 0.35, out: o, w: D.w, D, wd: walkDoor(ctx, { id: 'rooms:' + B.id + ':' + d.id + ':out', name: pl.name, at, out: o, halfW: D.w / 2, y: origin.y + S0.y, side: 'exit', open: live && live.leave ? () => live.leave() : undefined, go: () => { S.leave = d.id; } }) });
  }
  // הפתחים שדרכם רואים את הרחוב של הדלת doorId: הדלת עצמה, והחלונות באותה חזית
  function outs(doorId, y) {
    if (live) return null; // רואים את העולם עצמו
    const e = exits.find((q) => q.id === doorId); if (!e) return null; const { D, out: o } = e, L = [{ x: origin.x + D.x + o[0] * 2.16, y, z: origin.z + D.z + o[1] * 2.16, nx: o[0], nz: o[1], w: D.w + 0.8, h: D.h + 0.4, up: origin.y + plan.storeys[e.si].y - y }];
    const W = []; for (const Q of plan.storeys) for (const w of Q.wins || []) if ((!w.only || w.only === doorId) && w.out[0] * o[0] + w.out[1] * o[1] > 0.9 && Math.abs((w.x - D.x) * o[0] + (w.z - D.z) * o[1]) < 8) W.push([Math.hypot(w.x - D.x, w.z - D.z) + 8 * Math.abs(Q.i - e.si), { x: origin.x + w.x, y, z: origin.z + w.z, nx: o[0], nz: o[1], w: w.w, h: w.h, up: origin.y + Q.y + w.y - y }]);
    { const all = plan.storeys[e.si].wins, s = all && all.find((q) => q.solo); if (s) return W.map((q) => q[1]); } // מקום עם תפאורה משלו מעבר לזכוכית: הצילום רק מאחוריה
    return L.concat(W.sort((a, b) => a[0] - b[0]).map((q) => q[1]));
  }
  const pose = { x: 0, z: 0, y: 0, mode: 'foot', foot: true, heading: 0 };
  for (const a of (typeof B.actions === 'function' ? B.actions(R) : B.actions) || []) actions.push(normAct(a));

  function hint(h) { const k = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : ''; if (k === S.hintKey) return; S.hintKey = k; call('ui', 'prompt', h || null); }
  const offChoice = ctx.on('ui:choice', (e) => { if (!S.menu || !e || e.id !== S.menu.id) return; const q = S.menu; S.menu = null; const o = q.options[e.choice]; if (o && o.run) { try { const r = o.run(R); if (typeof r === 'string') toast(r); } catch (err) { ctx.warn('חדרים — תפריט: ' + (err && err.message)); } } });
  let veil = null;
  function fade(text, mid) { if (S.mode === 'fade') return; S.mode = 'fade'; hint(null); if (typeof document !== 'undefined') { if (!veil) { veil = document.createElement('div'); veil.dataset.roomsVeil = '1'; veil.style.cssText = 'position:fixed;inset:0;z-index:54;background:#0b1118;color:#ffe2a6;display:flex;align-items:center;justify-content:center;font:800 34px Rubik,Assistant,"Arial Hebrew",Arial,sans-serif;direction:rtl;opacity:0;transition:opacity .22s;pointer-events:none'; document.body.appendChild(veil); } veil.textContent = text; void veil.offsetWidth; veil.style.opacity = '1'; } S.fade = { t: 0, mid }; }

  /** שורה מוקלטת (tools/voices_rooms.mjs): הקול, והכתובית שהממשק מציג איתו. false — אין הקלטה, או שמישהו מדבר עכשיו */
  function voiced(P, k, text) {
    const lineId = 'room.' + String(pl.file || pl.id).replace(/^\.\/|\.js$/g, '') + '.' + P.id + '.' + k;
    if (!call('audio', 'recorded', lineId) || call('audio', 'speaking')) return false;
    P.anim.talk(true); P.talkT = Math.max(2.4, text.length / 13); P.faceT = { x: st.x, z: st.z }; call('audio', 'say', P.d.name || 'client', text, { lineId }); return true;
  }
  // ---------- פעולות ----------
  // ההסבר של המשימה הפעילה (missions.guide), רק כשהשלב קורה כאן: יש יעד בחדר, או שהיעד בתוך המבנה. לארכיון יש רמזים משלו
  const help = { t: -9, text: '' };
  function storyHelp() {
    if (B.id === 'archive') return '';
    if (S.t - help.t < 0.5) return help.text;
    help.t = S.t; const g = call('missions', 'guide'), q = g && g.point;
    help.text = q && (R.goal || (Math.hypot(q.x - origin.x, q.z - origin.z) < 30 && q.label !== 'היציאה')) ? g.answer || '' : '';
    return help.text;
  }
  function nearest() {
    let b = null, bd = 1e9; const rid = S.room;
    for (const a of actions) { if (a.si !== st.si) continue; const d = Math.hypot(st.x - a.x, st.z - a.z); if (d > a.r || (d >= bd && !(a.first && b && !b.first)) || (b && b.first && !a.first)) continue; if (a.roomId && !a.any && rid && a.roomId !== rid) continue; if (a.when) { let ok = false; try { ok = a.when(R); } catch { ok = false; } if (!ok) continue; } bd = d; b = a; }
    // r8-clear: באמצע שלב של הסיפור במבנה הזה — מי ששואלים אותו אומר מה עושים עכשיו, ורק אחר כך את המשפטים שלו
    const story = !b && storyHelp(), P = people.near(st.x, st.z, st.si, Math.min(story ? 2.2 : 1.7, bd + 0.2), (p) => (p.d.lines || story) && p.vis && (!b || p.d.first));
    if (P && story && !P.d.ask && P.askedAt !== story) return { id: 'ask:' + P.id, text: 'מה עכשיו? לשאול את ' + (P.d.name || 'האיש'), run: () => { P.askedAt = story; R.say(P, story, Math.max(4, story.length / 11)); } };
    if (P && P.d.lines && (!b || P.d.first)) return { id: 'talk:' + P.id, text: 'לדבר עם ' + (P.d.name || 'האיש'), sub: P.d.title || '', run: () => { if (P.d.ask && P.d.ask(R)) return; const L = typeof P.d.lines === 'function' ? P.d.lines(R) : P.d.lines; const k = (P.li = (P.li ?? -1) + 1) % L.length; if (L === P.d.lines && voiced(P, k, L[k])) return; R.say(P, L[k]); } };
    return b;
  }
  const val = (v) => (typeof v === 'function' ? v(R) : v);
  function act(a) {
    try { const r = a.run ? a.run(R, a) : null; if (typeof r === 'string') toast(r, a.icon || 'info', 4200); } catch (e) { ctx.warn('חדרים — ' + B.id + '/' + a.id + ': ' + (e && e.message)); }
    ctx.emit('rooms:action', { building: B.id, room: S.room, action: a.id }); return true;
  }

  // ---------- דלתות ----------
  const o3 = new THREE.Object3D();
  function doors(dt, force) {
    const Q = ST[st.si]; if (!Q) return;
    for (const L of Q.leaves) {
      let dirty = force;
      for (const p of L.parts) {
        const l = p.l; if (p.s === 1) { let near = Math.hypot(st.x - l.x, st.z - l.z) < 1.9 || l.D.held || ((p.slide || live) && Math.hypot(camL.x - l.x, camL.z - l.z) < 1.3); /* המצלמה עוד מאחורי הזכוכית — לא סוגרים עליה */ if (!near) for (const q of people.list) if (q.si === st.si && q.path && Math.abs(q.x - l.x) < 1.6 && Math.abs(q.z - l.z) < 1.6) { near = true; break; } if (l.D.lock) near = false; /* נעולה (אונייה בים) */ const w = near ? 1 : 0; if (l.open !== w) { l.open += Math.sign(w - l.open) * Math.min(Math.abs(w - l.open), dt * 2.6); l.moved = true; } if (!p.slide && l.D.shut !== (l.open === 0)) { l.D.shut = l.open === 0; S.vk = null; } }
        if (l.moved) dirty = true;
      }
      if (!dirty) continue;
      L.parts.forEach((p, i) => {
        const l = p.l, e = l.open * l.open * (3 - 2 * l.open), c = Math.cos(l.yaw), s = Math.sin(l.yaw), w = p.dbl ? l.w / 2 : l.w;
        if (p.slide) { const ox = (p.dbl ? p.s * w / 2 : 0) + (p.dbl ? p.s : 1) * e * w * 0.93; o3.position.set(l.x + c * ox, l.h / 2, l.z + s * ox); o3.rotation.set(0, -l.yaw, 0); o3.scale.set(w - 0.02, l.h, 1); }
        else { const hx = p.dbl ? p.s * l.w / 2 : -l.w / 2, dir = p.dbl ? -p.s : 1, a = e * 1.45 * (l.D.flip ? -1 : 1) * dir; o3.position.set(l.x + c * hx, 0, l.z + s * hx); o3.rotation.set(0, -l.yaw + a + (dir < 0 ? Math.PI : 0), 0); o3.scale.set(w - 0.02, l.h, 1); }
        o3.updateMatrix(); L.im.setMatrixAt(i, o3.matrix);
      });
      L.im.instanceMatrix.needsUpdate = true;
    }
    for (const L of Q.leaves) for (const p of L.parts) p.l.moved = false;
  }
  // ---------- ראות ----------
  const camL = U.uCamL.value;
  // הטריז האופקי של שדה הראייה, ב-15° צעדים ועם שוליים; null = כל הכיוונים (צילום קולנועי, מבט תלול, מצלמה זרה)
  const WG = { lx: 0, lz: 0, rx: 0, rz: 0, k: '' };
  function wedge() {
    const d = S.dir, c = d && call('render', 'camera'); if (!d || S.cut || !c) return null;
    const p = Math.abs(d.p) + 0.12, t = Math.tan((Math.max(c.fov, 66) * Math.PI) / 360) * 1.03, f = Math.cos(p) - t * Math.sin(p); if (f < 0.12) return null;
    const half = Math.ceil((Math.atan2(t * Math.max(1, c.aspect), f) + 0.24) / 0.1) * 0.1; if (half > 1.5) return null;
    const q = Math.round(d.y / 0.2618), y = q * 0.2618, a = y - half, b = y + half;
    WG.lx = Math.sin(a); WG.lz = -Math.cos(a); WG.rx = Math.sin(b); WG.rz = -Math.cos(b); WG.k = q + '/' + half.toFixed(1); return WG;
  }
  // חפץ קטן מאוד רחוק (פחות משני פיקסלים בערך) — קריאת ציור בשביל כלום
  function tiny(me, inner) { if (me.parent !== inner || !me.geometry) return false; if (!me.geometry.boundingSphere) me.geometry.computeBoundingSphere(); return Math.hypot(me.position.x - camL.x, me.position.z - camL.z) > 10 + me.geometry.boundingSphere.radius * 26; }
  const sees = (p, Q) => { if (S.see.has(p.p.room)) return true; if (p.me.parent !== Q.inner) return false; const r = inside(p.me.position.x, p.me.position.z, Q.S.i, p.p.room); return !!r && S.see.has(r); };
  // החור השקוף שבין המצלמה ליוסף (interior_cam.js, 0.5 מ') חותך לפעמים גם קיר: מציירים את הקירות והריהוט של החדר שמאחוריו, אחרת רואים שחור
  function holeRooms() {
    if (S.cut || !(OCC_UNIFORMS.uOccR.value > 0)) return ''; let k = '';
    for (const r of plan.storeys[st.si].rooms) for (let i = 1; i < 10; i++) { const t = i / 10, x = camL.x + (st.x - camL.x) * t, z = camL.z + (st.z - camL.z) * t, R0 = 0.55 * Math.min(1, t / 0.25, (1.02 - t) / 0.14), dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1); if (dx * dx + dz * dz < R0 * R0) { k += r.id + '|'; break; } }
    return k;
  }
  function visibility(force) {
    const r = walker.roomAt(st.x, st.z, st.si); if (r && r.id !== S.room) { const prev = S.room; S.room = r.id; ctx.emit('rooms:room', { building: B.id, room: r.id, prev, name: r.name }); }
    const w = wedge(), hole = holeRooms(); if (!force && hole === S.hole && st.si === S.vsi && (w ? w.k : '') === S.vk && Math.hypot(camL.x - S.vx, camL.z - S.vz) < 0.2 && S.t - S.visT < 0.5) return; S.vk = w ? w.k : ''; S.hole = hole;
    S.vx = camL.x; S.vz = camL.z; S.visT = S.t; const ch = st.si !== S.vsi; S.vsi = st.si;
    S.vis.clear(); sight(st.si, st.x, st.z, S.room, S.vis); const cr = walker.roomAt(camL.x, camL.z, st.si); if (cr) sight(st.si, camL.x, camL.z, cr.id, S.vis);
    // S.see — מתוך אלה, החדרים שבכיוון המבט (מה שמאחורי המצלמה לא מצויר); S.vis נשאר להיגיון (אנשים, דיבור)
    S.see.clear(); if (w && cr) { sight(st.si, camL.x, camL.z, cr.id, S.see, w); sight(st.si, st.x, st.z, S.room, S.see, w); } else for (const id of S.vis) S.see.add(id);
    for (const id of [...S.see]) { const q = plan.roomOf.get(id); if (q && q.also) for (const l of q.also) S.see.add(l); } // also — חדר שהקיר שלו נראה מבעד לחלון
    // ליד מדרגות או חלל כפול — גם הקומה המחוברת
    const linked = new Set(); const rr = r || (S.room && plan.roomOf.get(S.room)); for (const id of S.see) { const q = plan.roomOf.get(id); if (q && q.link) for (const l of [].concat(q.link)) linked.add(l); } void rr;
    for (const id in S.boxes) S.boxes[id].visible = S.see.has(id) || linked.has(id);
    for (const Q of ST) {
      if (Q.S.i === st.si) { Q.g.visible = true; Q.b.main.show(S.hole ? new Set([...S.see, ...S.hole.split('|')]) : S.see); for (const p of Q.props) { const h = p.hidden || p.me.hidden; p.me.visible = !h && ((sees(p, Q) && !tiny(p.me, Q.inner)) || p.me === S.carry || p.always || p.me.always); } }
      else { const v = new Set(); for (const id of linked) { const q = plan.roomOf.get(id); if (q && q.storey === Q.S) { v.add(id); } } Q.g.visible = v.size > 0; if (v.size) { Q.b.main.show(v); for (const p of Q.props) p.me.visible = v.has(p.p.room); } }
    }
    if (ch) doors(0, true);
  }

  // ---------- צעד ----------
  function step(dt) {
    if (S.closed) return;
    S.t += dt; const I = ctx.input; view.step();
    for (let i = S.tasks.length - 1; i >= 0; i--) { const q = S.tasks[i]; if (q.dead) { S.tasks.splice(i, 1); continue; } if (q.live) q.live(dt); else if (S.t >= q.t) { if (q.sec) q.t += q.sec; else S.tasks.splice(i, 1); try { q.fn(R); } catch (e) { ctx.warn('חדרים — משימה: ' + (e && e.message)); } } }
    if (B.step) { try { B.step(R, dt); } catch (e) { if (!S.stepErr) { S.stepErr = true; ctx.warn('חדרים — צעד ' + B.id + ': ' + (e && e.message)); } } }
    if (S.closed) return;
    people.update(dt, st, S.vis); doors(dt);
    if (S.mode === 'fade') { const f = S.fade; f.t += dt; if (f.mid && f.t > 0.28) { const g = f.mid; f.mid = null; g(); visibility(true); } if (f.t > 0.65 && veil) veil.style.opacity = '0'; if (f.t > 0.8) S.mode = 'walk'; return; }
    if (S.cut) { S.cut.t += dt; hint(null); if (S.cut.t >= S.cut.sec) { const d = S.cut.done; S.cut = null; if (d) d(R); } return; }
    if (S.hold) { const h = S.hold; h.t += dt; const k = Math.min(1, h.t / h.sec); hint({ keys: [], text: h.text, sub: '▰'.repeat(Math.round(k * 10)) + '▱'.repeat(10 - Math.round(k * 10)) }); if (k >= 1) { S.hold = null; hint(null); if (h.done) h.done(R); } return; }
    // תפריט שהחלון שלו נעלם בלי אירוע (הוחלף בחלון אחר לפני שהוצג) — לא משאיר את יוסף נעול; ממשק המשחק סוגר לבד אחרי 20 שנ'
    if (S.menu && (S.menu.age = (S.menu.age || 0) + dt) > 23) S.menu = null;
    const free = !S.menu && !R.locked;
    const f = free ? (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0) : 0, turn = free ? (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0) : 0;
    walker.step(f, 0, I.down('boost') && !B.calm ? 1 : 0, turn * 2.3 * dt, dt);
    // צעדים (קצב לפי המהירות)
    if (st.speed > 0.3) { S.foot = (S.foot || 0) + st.speed * dt; if (S.foot > (st.speed > 3.4 ? 1.15 : 0.74)) { S.foot = 0; R.sfx('step', { volume: st.speed > 3.4 ? 0.3 : 0.2 }); } }
    pose.x = origin.x + st.x; pose.z = origin.z + st.z; pose.y = origin.y + st.y; pose.heading = st.yaw; for (const e of exits) if (e.si === st.si) e.wd.step(dt, pose);
    if (S.leave) { close(S.leave); return; }
    if (S.menu || R.locked) { hint(null); return; }
    const a = nearest();
    if (a) { hint({ keys: ['F'], text: val(a.text), sub: val(a.sub) || '' }); if (I.pressed('action')) { I.consume('action'); act(a); } } else hint(st.seated ? { keys: ['W'], text: 'לקום' } : null);
  }
  const lookV = new THREE.Vector3(), wst = {}; 
  function frame(dt) {
    if (S.closed) return; if (live) follow();
    const mo = ctx.input.mouse ? ctx.input.mouse() : null; if (mo && (mo.dx || mo.dy) && !S.menu && !S.cut) walker.look(mo.dx * 0.0025, -mo.dy * 0.0022);
    if (S.cut) { const c = S.cut, k = Math.min(1, c.t / c.sec), e = k * k * (3 - 2 * k), p = c.cam, q = c.to || p; root.localToWorld(lookV.set(p.x + (q.x - p.x) * e, p.y + (q.y - p.y) * e, p.z + (q.z - p.z) * e)); const l = c.look, W = root.localToWorld(new THREE.Vector3(l.x, l.y, l.z)); call('render', 'setCameraOverride', { x: lookV.x, y: lookV.y, z: lookV.z, lx: W.x, ly: W.y, lz: W.z, fov: c.fov }); camL.set(p.x, p.y, p.z); }
    else { wst.x = st.x; wst.z = st.z; wst.y = st.y; wst.eyeY = st.y + (st.seated ? 1.2 : st.eyeY); wst.yaw = st.yaw; wst.pitch = st.pitch; wst.speed = st.speed; wst.run = st.speed > 3.4 ? 1 : 0; wst.seated = st.seated; wst.seatH = st.seatH; wst.far = R.eye ? R.eye.far : 0; wst.up = R.eye ? R.eye.up : 0; const o = view.frame(wst, dt); S.dir = null; S.seen = o || S.seen; if (o) { const dx = o.lx - o.x, dy = o.ly - o.y, dz = o.lz - o.z, l = Math.hypot(dx, dy, dz); if (l > 0.01) S.dir = { y: Math.atan2(dx, -dz) - O.h, p: Math.asin(dy / l) }; lookV.set(o.x, o.y, o.z); root.worldToLocal(lookV); camL.copy(lookV); } }
    if (S.carry) { S.carry.position.set(st.x + Math.sin(st.yaw) * 0.42, st.y - plan.storeys[st.si].y + 0.95, st.z - Math.cos(st.yaw) * 0.42); S.carry.rotation.y = -st.yaw; }
    U.uTimeR.value = S.t; U.uDay.value = 1 - nightOf(R.tod()); U.uAlarm.value += (S.alarm - U.uAlarm.value) * Math.min(1, dt * 4); U.uPow.value += (S.pow - U.uPow.value) * Math.min(1, dt * 7); const pw = 0.3 + 0.7 * U.uPow.value;
    if (S.lit && !S.pow && S.litSi !== st.si) R.power(true, []);
    // הבהירות מכוילת לעקומת הטון של render/tone.js (החשיפה בפנים קבועה שם); כאן רק אזעקה והפסקת חשמל
    if (live) { const v = call('render', 'interiorLive') ? -1 : 0; for (const Q of ST) Q.US.uViewN.value = v; }
    const gn = live ? call('render', 'liveGain') || 1 : 1; U.uExp.value = gn; hemi.intensity = 1.5 * (1 - U.uAlarm.value * 0.35) * pw * gn; sun.intensity = pw * gn; hemi.color.setRGB(1, 0.965 - U.uAlarm.value * 0.4, 0.91 - U.uAlarm.value * 0.45);
    visibility(false); scrUpdate(st.si, S.t); const cr = S.cut ? null : walker.roomAt(camL.x, camL.z, st.si), from = cr ? (x, z, to) => sight.sees(st.si, camL.x, camL.z, cr.id, x, z, to) : null; people.frame(st, camL, S.cut ? null : call('render', 'camera'), root, S.see, from);
    if (B.frame) { try { B.frame(R, dt); } catch { /* */ } }
  }
  // ---------- צילום של חדר או קומה לתפריטים (ui/shop/views.js) ----------
  /** v: { room } — מהפינה הכי פתוחה של החדר · { storey, at: {x, z, yaw} } — מה שרואים כשיוצאים מהמעלית · { cam: {x, y, z, fov?}, look: {x, y, z}, storey } — בדיוק · { now: true } — מה שרואים עכשיו, עם יוסף. מחזיר עבודה ל-render.bake */
  function photo(v) {
    const r0 = v.room ? plan.roomOf.get(v.room) : null, si = v.storey ?? (r0 ? r0.storey.i : st.si), S0 = plan.storeys[si]; if (!S0) return null; let c = v.cam, l = v.look, fov = (v.cam && v.cam.fov) || v.fov || 62; const now = v.now && S.seen; if (now) { const L3 = (x, y, z) => { const p = root.worldToLocal(new THREE.Vector3(x, y, z)); return { x: p.x, y: p.y - S0.y, z: p.z }; }; c = L3(now.x, now.y, now.z); l = L3(now.lx, now.ly, now.lz); fov = now.fov || 60; }
    const Y = (q) => (!now && q > S0.y - 0.5 && S0.y > 0 ? q : S0.y + q); // גובה מהרצפה של הקומה
    if (!c && v.at) { const a = v.at, x = a.x ?? a[0], z = a.z ?? a[1], w = a.yaw || 0, r = walker.roomAt(x, z, si), h = Math.min(2.1, (r ? r.h : 2.8) - 0.5); c = { x, y: h, z }; l = { x: x + Math.sin(w) * 4, y: h - 0.9, z: z - Math.cos(w) * 4 }; let best = -1; if (r) for (let i = 0; i < 12; i++) { const b = (i / 12) * Math.PI * 2, dx = Math.sin(b), dz = -Math.cos(b); let d = 0; while (d < 26 && x + dx * d > r.x0 && x + dx * d < r.x1 && z + dz * d > r.z0 && z + dz * d < r.z1) d += 0.5; const k = d + 5 * Math.cos(b - w); if (k > best) { best = k; l = { x: x + dx * 4, y: h - 0.8, z: z + dz * 4 }; } } }
    if (!c) { const r = r0 || walker.roomAt(st.x, st.z, si); if (!r) return null; const h = Math.min(2.5, r.h - 0.45), cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; let best = -1; for (const [x, z] of [[r.x0 + 0.5, r.z0 + 0.5], [r.x1 - 0.5, r.z0 + 0.5], [r.x1 - 0.5, r.z1 - 0.5], [r.x0 + 0.5, r.z1 - 0.5]]) { const k = (walker.blocked(x, z, si, 0.15) ? 0 : 1) + 0.01 * Math.hypot(x - cx, z - cz) + (r.doors && r.doors.length && Math.hypot(x - (r.doors[0].x || 0), z - (r.doors[0].z || 0)) < 3 ? 0.4 : 0); if (k > best) { best = k; c = { x, y: h, z }; } } l = { x: cx + (cx - c.x) * 0.25, y: 0.9, z: cz + (cz - c.z) * 0.25 }; }
    const cam = { x: c.x, y: Y(c.y), z: c.z }, W = (p) => root.localToWorld(new THREE.Vector3(p.x, p.y, p.z)), a = W(cam), b = W({ x: l.x, y: Y(l.y), z: l.z }); let was = null;
    return { objs: [], layer: ROOMS_LAYER, inside: true, pose: { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov, near: 0.06 }, alive: () => !S.closed,
      before() {
        const me = call('player', 'puppetMesh'), rm = walker.roomAt(cam.x, cam.z, si), see = sight(si, cam.x, cam.z, rm ? rm.id : (r0 && r0.id) || S0.rooms[0].id, new Set()); if (r0) see.add(r0.id); if (now) { sight(si, st.x, st.z, S.room, see); for (const id of holeRooms().split('|')) if (id) see.add(id); } was = { cl: camL.clone(), oc: OCC_UNIFORMS.uOccR.value, me, mv: me && me.visible, g: ST.map((q) => q.g.visible), hold: [], day: U.uDay.value };
        const link = new Set(); for (const id of see) { const q = plan.roomOf.get(id); if (q && q.link) for (const k of [].concat(q.link)) link.add(k); } camL.set(cam.x, cam.y, cam.z); if (!now) { OCC_UNIFORMS.uOccR.value = 0; if (me) me.visible = false; }
        for (const Q of ST) { const set = Q.S.i === si ? see : new Set([...link].filter((id) => { const q = plan.roomOf.get(id); return q && q.storey === Q.S; })); Q.g.visible = set.size > 0; if (set.size) Q.b.main.show(set); for (const p of Q.props) { was.hold.push([p.me, p.me.visible]); p.me.visible = !(p.hidden || p.me.hidden) && set.has(p.p.room); } }
        for (const id in S.boxes) { was.hold.push([S.boxes[id], S.boxes[id].visible]); S.boxes[id].visible = see.has(id); }
      },
      after() { if (!was) return; camL.copy(was.cl); OCC_UNIFORMS.uOccR.value = was.oc; if (was.me) was.me.visible = was.mv; ST.forEach((q, i) => { q.g.visible = was.g[i]; }); for (const [o, k] of was.hold) o.visible = k; S.vsi = -1; if (!S.closed) visibility(true); } };
  }
  // ---------- יציאה ----------
  function close(doorId) {
    if (S.closed) return false; S.closed = true; hint(null);
    if (S.menu) { call('ui', 'closeChoice', S.menu.id); S.menu = null; }
    try { if (B.stop) B.stop(R); } catch { /* */ }
    for (const h of S.loops) call('audio', 'stop', h);
    try { view.release(); } catch { /* */ } call('render', 'setCameraOverride', null); call('render', 'setInterior', 0);
    if (cam && savedNear != null) { cam.near = savedNear; cam.updateProjectionMatrix(); }
    dispose(); try { offChoice && offChoice(); } catch { /* */ }
    onExit(doorId || 'main'); return true;
  }
  function dispose() { for (const Q of ST) { Q.b.main.show(new Set(Q.S.rooms.map((r) => r.id))); for (const p of Q.props) p.me.visible = !p.me.hidden; } /* המבנה נשאר מוכן: המבט מבחוץ (see_through) מצלם אותו שלם */ for (const e of exits) e.wd.dispose(); /* אחרת הדלת, ואיתה כל המבנה, נשארת ברשימת הדלתות של מצב הבדיקה */ people.dispose(); root.removeFromParent(); for (const s2 of screens) { if (s2.me) s2.me.removeFromParent(); s2.dispose(); } hemi.removeFromParent(); sun.removeFromParent(); sun.target.removeFromParent(); for (const o of [...extraMeshes, ...S.added]) o.removeFromParent(); for (const f of S.offs) f(); if (S.carry) S.carry = null; if (veil) veil.remove(); }

  // ---------- לפני שמראים ----------
  const rm = to.room ? plan.roomOf.get(to.room) : null;
  const spawn = to.at ? { x: to.at[0], z: to.at[1], yaw: to.yaw ?? 0, si: to.storey ?? (rm ? rm.storey.i : 0) } : rm ? { x: (rm.x0 + rm.x1) / 2, z: (rm.z0 + rm.z1) / 2, yaw: to.yaw ?? 0, si: rm.storey.i } : { x: 0, z: -1.6, yaw: 0, si: 0 };
  if (to.fromDoor) { const e = exits.find((q) => q.id === to.fromDoor); if (e) { spawn.x = e.x - e.out[0] * 1.55; spawn.z = e.z - e.out[1] * 1.55; spawn.yaw = Math.atan2(-e.out[0], e.out[1]); spawn.si = e.si; } }
  walker.place(spawn.x, spawn.z, spawn.yaw, spawn.si); S.room = (walker.roomAt(st.x, st.z) || { id: plan.storeys[0].rooms[0].id }).id;
  call('render', 'add', root); root.updateMatrixWorld(true); U.uBInv.value.copy(root.matrixWorld).invert(); camL.set(st.x, st.y + 1.8, st.z + 2);
  // הדמויות: קודם אלה שרואים מהכניסה, והשאר בזמן פנוי כשכבר בפנים (מהקרובות לרחוקות)
  const vis0 = sight(st.si, st.x, st.z, S.room, new Set());
  const defs = ((typeof B.people === 'function' ? B.people(R) : B.people) || []).filter((d) => !(d.extra && quality === 'low'));
  const rank = (d) => { const r = d.room && plan.roomOf.get(d.room), a = d.at || (d.roam && d.roam[0]); const si = d.storey ?? (r ? r.storey.i : 0), x = Array.isArray(a) ? a[0] : a.x, z = Array.isArray(a) ? a[1] : a.z; const w = r || walker.roomAt(x, z, si); return (si !== st.si ? 500 : 0) + (w && vis0.has(w.id) && si === st.si ? 0 : 100) + Math.hypot(x - st.x, z - st.z); };
  const order = defs.map((d) => ({ d, k: rank(d) })).sort((a, b) => a.k - b.k); const first = order.filter((q) => q.k < 100).slice(0, quality === 'low' ? 6 : 9), rest = order.filter((q) => !first.includes(q));
  progress(0.65); for (const q of first) { try { await people.make(q.d); } catch (e) { ctx.warn('חדרים — דמות: ' + (e && e.message)); } await pause(); } mark('people'); progress(0.85);
  const cam = call('render', 'camera'), savedNear = cam ? cam.near : null;
  // B.camRoom (קרונות צרים ומעברים ביניהם): המצלמה נשארת בחדר של יוסף ולא נסוגה דרך פתח הדלת, אחרת רואים את דופנות המעבר משני הצדדים
  const awayRoom = (x, z) => { const me = walker.roomAt(st.x, st.z), e = 0.14; if (!me) return false; for (const d of [-e, e]) { const q = walker.roomAt(x + d, z); if (!q || q.id !== me.id) return true; } return false; };
  const view = createInteriorView(ctx, { toWorld: live ? (x, y, z, out) => out.set(O.x + x * O.c - z * O.s, O.y + y, O.z + x * O.s + z * O.c) : (x, y, z, out) => out.set(origin.x + x, origin.y + y, origin.z + z), heading: live ? (yaw) => yaw + O.h : undefined, occ: live ? 0.24 : undefined, block: (x, z, y) => walker.camBlocked(x, z, y) || (B.camRoom && awayRoom(x, z)), ceiling: (x, z) => { const r = walker.roomAt(x, z); return st.onStair ? 99 : plan.storeys[st.si].y + (r ? r.h : 2.9); }, floor: () => st.y - 0.4, layer: ROOMS_LAYER });
  const readyAt = now();
  try { if (B.start) await B.start(R); } catch (e) { ctx.warn('חדרים — התחלה: ' + (e && e.message)); }
  doors(0, true); people.update(1 / 60, st, vis0); visibility(true);
  // קומפילציה מראש (במקביל, בלי לחסום) — לפני שמסך המעבר נעלם
  if (renderer && renderer.compileAsync && cam) { const L = cam.layers.mask; cam.layers.set(ROOMS_LAYER); try { const y = call('player', 'puppetMesh'), sc = call('render', 'scene'), env = new THREE.Scene(); env.environment = sc.environment; env.environmentRotation.copy(sc.environmentRotation); env.environmentIntensity = sc.environmentIntensity; env.fog = sc.fog; /* לא מול הסצנה עצמה: המבנה כבר בתוכה, האורות שלו נספרו פעמיים, ונבנו תוכניות שאף אחד לא מצייר איתן (והנכונות — בפריים הראשון) */ const p = Promise.all([renderer.compileAsync(root, cam, env), y ? renderer.compileAsync(y, cam, call('render', 'scene')) : null]); cam.layers.mask = L; await Promise.race([p, new Promise((r) => setTimeout(r, 6000))]); } catch { cam.layers.mask = L; } }
  if (cam) { cam.near = 0.06; cam.updateProjectionMatrix(); } call('render', 'setInterior', ROOMS_LAYER, live ? { world: cityInView } : null);
  mark('ready'); void readyAt; progress(1);
  for (const a of [].concat(B.ambience === undefined ? { id: 'crowd', volume: 0.05 } : B.ambience || [])) { const h = call('audio', 'play', a.id, { volume: a.volume ?? 0.2, loop: true }); if (h) S.loops.push(h); }
  const more = () => { if (S.closed || !rest.length) return; people.make(rest.shift().d).then(() => { if (!S.closed) (ctx.defer && !(ctx.sync ?? ctx.test) ? setTimeout(() => ctx.defer(() => { more(); }, { key: 'rooms-people', maxWaitMs: 900 }), 60) : more()); }, () => more()); }; more();

  return {
    R, step, frame, close, plan, nearest, act, outs, photo, stats: () => ({ building: B.id, ms: { ...ms }, tris: ST.reduce((n, q) => n + q.b.main.tris, 0) | 0, storeys: ST.length, rooms: plan.roomOf.size, signs: signs.list.length, people: people.count(), waiting: rest.length, vis: [...S.vis], drawn: ST.reduce((n, q) => n + (q.g.visible ? q.main.geometry.drawRange.count / 3 : 0), 0), screens: screens.reduce((n, s) => n + s.list.length, 0) }),
    actions: () => actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, storey: a.si, room: a.roomId, text: val(a.text) })), exits: () => exits.map((e) => ({ id: e.id, x: e.x, z: e.z, out: e.out, storey: e.si, w: e.w })), run: (id) => { const a = actions.find((q) => q.id === id); return a ? act(a) : false; },
    view, S, menu: () => (S.menu ? { title: S.menu.title, options: S.menu.options.map((o) => o.label) } : null), root,
    /** לבדיקות: בוחר בתפריט הפתוח את השורה שמתאימה; null — אין כזאת */
    choose: (re) => { const i = S.menu ? S.menu.options.findIndex((o) => re.test(o.label)) : -1; if (i < 0) return null; const l = S.menu.options[i].label; ctx.emit('ui:choice', { id: S.menu.id, choice: i }); return l; },
  };
}
// כנף דלת: ציר ב-x=0, הכנף לכיוון ‎+x, מידה 1×1 (ננעצת לפי רוחב וגובה), עם ידית וחלון קטן
function makeLeaf() {
  const g = new RoomGeo(400); g.room('*'); g.at(0, 0, 0, 0); const w = m('veneer', '#ffffff', { gloss: 0.2 }), k = m('metal', '#dfe4e8', { gloss: 0.9 }), d = m('flat', '#5a646c');
  g.box(0.5, 0, 0, 1, 1, 0.045, w, { ao: 0.92 }); for (const s of [-1, 1]) { g.box(0.94, 0.4, s * 0.052, 0.022, 0.13, 0.016, k, { bottom: true }); for (const y of [0.415, 0.505]) g.box(0.94, y, s * 0.034, 0.014, 0.008, 0.03, k); /* ידית משיכה אנכית — בלי מוט רוחבי */ g.box(0.5, 0.03, s * 0.024, 0.9, 0.09, 0.004, d); } g.box(0.72, 0.62, 0, 0.16, 0.24, 0.052, m('flat', '#cfe3ea', { gloss: 0.8 }));
  return g.build().geo;
}
