// מוסך טורבו גדל — מנוע הפנים המשותף (בקשת הבעלים: "למוסך שזה המרכז של המשחק חייב לכל רמה עיצוב פנים מדויק מאוד").
// כמו הטרמינל והבית: נכנסים ויוצאים בהליכה דרך השער, בלי כפתור (core/walkdoor.js; ברכב — נוסעים לאט אל תוך השער, או F לתפריט המוסך — ui/places.js), מסך מעבר קצר, ובפנים — הליכה במבט עיניים
// (חצים/WASD, Shift ריצה, עכבר) עם התנגשות בקירות (קטעים עם עובי) וברהיטים (מלבנים). הפנים נבנה רק בכניסה ומשוחרר ביציאה;
// בפנים מציירים רק את שכבת המוסך (render.setInterior(GARAGE_LAYER)); השחקן נשאר ליד הדלת מבחוץ בלי שליטה, והמצלמה שלנו.
//
// כל מקום (place): 'old' — המוסך הישן (שלב 1: הסדנה של זאב; משלב 2: האולם המורחב לפי GHALL), 'branch' — תחנת החילוץ (שלב 3+),
// 'compound' — המתחם (שלב 4) / המטה (שלב 5). כל שלב נבנה בקובץ משלו: interior/stageN.js — export async function build(K) →
//   { colliders: {segs:[[ax,az,bx,bz,t,y0?,y1?]…], boxes:[{x,z,hw,hd,y0?,y1?}…]}, bounds:[x0,z0,x1,z1], spawn:{x,z,yaw,y?}, actions:[{id,x,z,y?,r,text,run}],
//   groundAt?(x,z,y) → גובה הרצפה או null (קומות, מדרגות — הפרש עד 0.45 מ' בצעד; מעלית — פעולה עם moveTo), title }
// מערכת הצירים המקומית (לכל הבונים): x לאורך החזית — באותו כיוון כמו u של מסגרת החוץ (frames.js; כשהחזית צפונה: מזרחה). שימו לב: כשעומדים בפנים ומסתכלים פנימה, x חיובי בצד שמאל, z פנימה אל עומק הבניין, y למעלה מרצפת הכניסה.
// ‏K (ערכת הכלים — interior/kit.js): box/cyl/beam/plane/sign/floorText/light/wall/car/lift/mechanic/person… + col.seg/col.box.
import * as THREE from 'three';
import { createKit } from './kit.js';
import { createInteriorView } from '../../../shared/interior_cam.js';
import { walkDoor } from '../../../core/walkdoor.js';
import { createActionMarks } from '../../../shared/interior_surf.js';

export const GARAGE_LAYER = 8;
const R = 0.27, CS = 6;
const WARM = new THREE.Color(1, 0.9, 0.78);

// הבונים: נטענים לפי הצורך (כל אחד בקובץ משלו; קובץ שעוד לא קיים — "הפנים בבנייה")
const MODS = import.meta.glob('./stage[1-9].js');
const BUILDERS = {};
for (let n = 1; n <= 5; n++) { const f = MODS['./stage' + n + '.js']; if (f) BUILDERS[n] = f; }

function overlay(title, sub) {
  if (typeof document === 'undefined') return { progress() {}, close() {} };
  const el = document.createElement('div');
  el.dataset.garageOverlay = '1';
  el.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(ellipse at 50% 40%,#173a52 0%,#0b1d2b 60%,#060f17 100%);color:#f3f7fa;direction:rtl;font-family:"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif;opacity:1;transition:opacity .28s ease;pointer-events:none';
  el.innerHTML = '<div style="font-size:42px;font-weight:900;color:#F5B700;text-shadow:0 2px 18px rgba(0,0,0,.4)"></div><div style="font-size:19px;color:#9fd3ea;font-weight:600"></div><div style="width:min(460px,80vw);height:6px;border-radius:3px;background:rgba(255,255,255,.14);margin-top:14px;position:relative"><div style="position:absolute;inset:0 0 0 auto;width:10%;border-radius:3px;background:linear-gradient(270deg,#f2c230,#ffe08a);transition:width .25s"></div></div>';
  el.children[0].textContent = title; el.children[1].textContent = sub;
  document.body.appendChild(el);
  const fill = el.children[2].firstChild;
  let closed = false;
  return {
    progress(v) { fill.style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; },
    close(delay = 0) { if (closed) return; closed = true; fill.style.width = '100%'; setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, Math.max(0, delay)); },
  };
}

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
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dayOf = (tod) => Math.min(ss(5.2, 6.8, tod), 1 - ss(18.3, 19.8, tod));

export function createInteriors(ctx, places) {
  const A = (id) => { try { return ctx.api(id); } catch (e) { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };
  let state = 'out', I = null, hintKey = '', prevMode = null, curPlace = null, buildMs = 0, lastErr = null;
  const _pos = {};
  const wst = { x: 0, z: 0, y: 0, eyeY: 1.62, yaw: 0, pitch: 0, speed: 0, run: 0, seated: false }; // r3-interior-cam
  const toast = (t, icon = 'garage', ms = 3200) => call('ui', 'toast', t, { icon, ms });

  function hint(hh) {
    const key = hh ? (hh.keys || []).join('|') + hh.text : '';
    if (key === hintKey) return;
    hintKey = key;
    const s = A('ui');
    if (s && typeof s.prompt === 'function') { try { s.prompt(hh || null); } catch (e) { /* */ } }
  }

  async function enter(pl) {
    if (state !== 'out' || !pl) return false;
    if ((call('police', 'wanted') || 0) > 0) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    const mk = BUILDERS[pl.stage];
    state = 'entering'; hint(null);
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    call('player', 'teleport', pl.door.x, pl.door.z, pl.door.heading);
    call('player', 'setControlEnabled', false);
    const ov = overlay(pl.name, 'נכנסים…');
    const t0 = performance.now();
    try {
      await new Promise((r) => setTimeout(r, 30));
      const mod = mk ? await mk() : null;
      if (!mod || typeof mod.build !== 'function') throw new Error('אין עדיין פנים לשלב ' + pl.stage);
      const K = createKit({ layer: GARAGE_LAYER, stage: pl.stage, place: pl.id, ctx });
      ov.progress(0.3);
      const B = (await mod.build(K, { stage: pl.stage, place: pl.id, museum: !!pl.museum })) || {};
      ov.progress(0.75);
      const group = K.finish();
      group.position.set(pl.origin.x, pl.origin.y, pl.origin.z);
      group.rotation.y = pl.origin.rotY;
      const marks = createActionMarks(B.actions || []); if (marks) group.add(marks.mesh);
      group.traverse((o) => { o.layers.set(GARAGE_LAYER); if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } });
      const R0 = A('render');
      R0.add(group);
      group.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
      const walker = createWalker(B.colliders || K.colliders(), B.bounds || null, typeof B.groundAt === 'function' ? B.groundAt : null);
      I = { group, K, B, walker, marks, inv, actions: (B.actions || []).concat([{ id: 'exit', x: (B.spawn || { x: 0 }).x, z: 0.6, r: 2.6, text: 'לצאת', exit: true }]), t: 0 };
      if (R0 && typeof R0.setInterior === 'function') R0.setInterior(GARAGE_LAYER);
      const cam = call('render', 'camera');
      if (cam) { I.savedNear = cam.near; cam.near = 0.06; cam.updateProjectionMatrix(); }
      const sp = B.spawn || { x: 0, z: 1.6, yaw: Math.PI };
      walker.place(sp.x, sp.z, sp.yaw, sp.y);
      // r3-interior-cam: רואים את יוסף מאחור (או גוף ראשון — הגדרה / C) — בכל שלב, אוטומטית
      const vv = new THREE.Vector3(), grp = group;
      I.view = createInteriorView(ctx, {
        toWorld: (x, y, z, out) => out.copy(grp.localToWorld(vv.set(x, y, z))),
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
      ov.close(Math.max(0, 700 - buildMs));
      ctx.emit('growth:interior', { place: pl.id, stage: pl.stage, inside: true, ms: buildMs, tris: K.stats().tris });
      setTimeout(() => toast((B.title || pl.name) + ' · חצים/WASD — הליכה, Shift — ריצה, F — פעולה ליד שולחן או כלי', 'garage', 5200), 900);
      return true;
    } catch (e) {
      lastErr = e && e.message;
      ctx.warn && ctx.warn('מוסך — פנים: ' + lastErr);
      dispose(); ov.close(0); state = 'out';
      call('player', 'setControlEnabled', true);
      toast(lastErr && lastErr.startsWith('אין עדיין') ? 'הפנים של המקום הזה עוד בבנייה' : 'אי אפשר להיכנס כרגע', 'garage');
      return false;
    }
  }
  function dispose() {
    if (!I) return;
    const R0 = A('render');
    if (I.view) { I.view.release(); I.view = null; }
    if (R0 && I.group) R0.remove(I.group);
    if (I.marks) I.marks.dispose();
    try { I.K.dispose(); } catch (e) { /* */ }
    I = null;
  }
  function exit() {
    if (state !== 'in') return false;
    state = 'exiting'; hint(null);
    const ov = overlay(curPlace ? curPlace.name : 'המוסך', 'יוצאים…');
    const R0 = A('render');
    if (R0 && typeof R0.setInterior === 'function') R0.setInterior(0);
    call('render', 'setCameraOverride', null);
    const cam = call('render', 'camera');
    if (cam && I && I.savedNear != null) { cam.near = I.savedNear; cam.updateProjectionMatrix(); }
    dispose();
    if (curPlace) call('player', 'teleport', curPlace.door.x, curPlace.door.z, curPlace.door.heading);
    call('player', 'setControlEnabled', true);
    ctx.emit('growth:interior', { place: curPlace && curPlace.id, inside: false });
    prevMode = 'foot'; state = 'out';
    ov.close(350);
    return true;
  }

  // ---------- הדלתות: נכנסים ויוצאים בהליכה, בלי כפתור (core/walkdoor.js) ----------
  const DW = { doors: new Map(), sig: '', t: 0, list: [] };
  const wanted = () => ((call('police', 'wanted') || 0) > 0 ? 'סגור — המשטרה מחפשת אותך' : true);
  function syncDoors() {
    if (DW.t-- > 0) return DW.list;
    DW.t = 30; DW.list = places();
    // קו הקיר של כל שער (הנקודה door — 0.9 מ' לפניו). בכל רענון: places() מחזיר אובייקטים חדשים
    for (const pl of DW.list) { const fx = Math.sin(pl.door.heading), fz = -Math.cos(pl.door.heading); pl.gate = { x: pl.door.x + fx * 0.9, z: pl.door.z + fz * 0.9, fx, fz, halfW: pl.id === 'showroom' ? 1.9 : 2.5 }; }
    const sig = DW.list.map((p) => p.id + p.stage + ':' + p.door.x.toFixed(1) + ',' + p.door.z.toFixed(1)).join('|');
    if (sig === DW.sig) return DW.list;
    DW.sig = sig;
    for (const d of DW.doors.values()) d.dispose();
    DW.doors.clear();
    for (const pl of DW.list) {
      const { fx, fz } = pl.gate;
      DW.doors.set(pl.id, walkDoor(ctx, { id: 'garage:' + pl.id, name: pl.name, at: [pl.gate.x, pl.gate.z], out: [-fx, -fz], halfW: pl.gate.halfW, side: 'enter', open: wanted, go: () => enter(DW.list.find((q) => q.id === pl.id) || pl) }));
    }
    return DW.list;
  }
  // ברכב: נוסעים לאט (עד 14 קמ"ש) אל תוך השער הגדול — נכנסים, והרכב מחכה בחוץ. לא באמצע משימה
  let slowT = 0;
  function driveIn(p, pl, dt) {
    const g = pl.gate, dx = p.x - g.x, dz = p.z - g.z, t = dx * g.fx + dz * g.fz, s = Math.abs(-dx * g.fz + dz * g.fx), kmh = p.kmh || 0;
    const facing = Math.sin(p.heading || 0) * g.fx - Math.cos(p.heading || 0) * g.fz;
    const ok = pl.id !== 'showroom' && t > -3.6 && t < 3 && s < g.halfW && facing > 0.85 && kmh > 1.5 && kmh < 14 && !call('missions', 'active') && wanted() === true;
    slowT = ok ? slowT + dt : 0;
    if (slowT > 0.35) { slowT = 0; enter(pl); }
  }
  // יציאה בהליכה: עומדים 1.4 מ' מחוץ לסף, עם הגב למוסך (exit עצמו מחזיר לנקודת הדלת). x — הדלת שיצאו ממנה (מקומי)
  function walkOut(x, z) {
    const pl = curPlace, w = I && I.group.localToWorld(new THREE.Vector3(x, 0, z - 2.2));
    if (!exit() || !pl || !w) return;
    call('player', 'teleport', w.x, w.z, (pl.door.heading + Math.PI) % (Math.PI * 2));
  }
  function stepExits(dt, st) {
    if (!I.doorsOut) {
      const sp = I.B.spawn || { x: 0 }, L = [{ x: sp.x, z: 0.85, halfW: curPlace && curPlace.id === 'showroom' ? 1.9 : 2.5 }].concat(I.K.exits || []);
      I.doorsOut = L.map((e, k) => walkDoor(ctx, { id: 'garage-exit' + k, name: 'היציאה', at: [e.x, e.z], out: [0, -1], halfW: e.halfW, y: 0, side: 'exit', go: () => walkOut(e.x, e.z) }));
    }
    for (const D of I.doorsOut) { D.step(dt, st); if (state !== 'in') return; }
  }

  // ההקשר של פעולה: toast, call, ctx, ו-moveTo(x, z, y, yaw) — מעלית / מעבר קומה (בלי בדיקת קירות), pos() — איפה ההולך
  const runCtx = () => ({ toast, call, ctx, moveTo: (x, z, y, yaw) => { if (!I) return false; I.walker.place(x, z, Number.isFinite(yaw) ? yaw : I.walker.st.yaw, y); return true; }, pos: () => (I ? { ...I.walker.st } : null) });
  function nearestAction(x, z) {
    let best = null, bd = 1e9;
    const y = I.walker.st.y;
    for (const a of I.actions) { if (a.exit) continue; if (Number.isFinite(a.y) && Math.abs(a.y - y) > 1.8) continue; const d = Math.hypot(x - a.x, z - a.z); if (d < a.r && d < bd) { bd = d; best = a; } }
    return best;
  }
  function stepOut(dt) {
    const Pl = A('player');
    const p = Pl && (Pl.positionInto ? Pl.positionInto(_pos) : Pl.position && Pl.position());
    if (!p) return;
    const mode = call('player', 'mode');
    const was = prevMode; prevMode = mode;
    let best = null, bd = 1e9;
    for (const pl of syncDoors()) { const d = Math.hypot(p.x - pl.door.x, p.z - pl.door.z); if (d < bd) { bd = d; best = pl; } }
    if (!best || bd > 60) { if (hintKey) hint(null); return; }
    const D = DW.doors.get(best.id);
    if (D) D.step(dt, { x: p.x, z: p.z, foot: mode === 'foot' && was === 'foot' });
    if (state === 'out' && mode === 'drive') driveIn(p, best, dt); else slowT = 0;
  }
  function stepIn(dt) {
    const input = ctx.input, W = I.walker;
    if (I.view) I.view.step(); // C — מאחור ↔ גוף ראשון
    const fwd = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0);
    const turn = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    W.step(fwd, 0, input.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    stepExits(dt, W.st);
    if (state !== 'in') return;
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
    const tod = ctx.clock ? ctx.clock.tod : 12, W = I.walker;
    I.K.update(I.t, dt, tod);
    I.K.ambient(dayOf(tod), I.inv); I.K.lightAt(W.st.x, W.st.z, W.st.y);
    if (I.marks) I.marks.update(I.t, I.near);
    const m = ctx.input && ctx.input.mouse ? ctx.input.mouse() : null;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    if (typeof I.K.onWalk === 'function') I.K.onWalk(st);   // שלב רב־קומתי (stage5): מציגים רק את הקומה הנוכחית (ואת הסמוכה בזמן מדרגות)
    wst.x = st.x; wst.z = st.z; wst.y = st.y; wst.eyeY = st.y + st.eyeY; wst.yaw = st.yaw; wst.pitch = st.pitch; wst.speed = st.speed; wst.run = st.speed > 3.5 ? 1 : 0;
    if (I.view) I.view.frame(wst, dt || 1 / 60);
  }

  return {
    step(dt) {
      try { if (state === 'out') stepOut(dt); else if (state === 'in' && I) stepIn(dt); } catch (e) { ctx.warn && ctx.warn('מוסך — פנים: ' + (e && e.message)); }
    },
    frame(dt) { if (state === 'in' && I) { try { frameIn(dt); } catch (e) { ctx.warn && ctx.warn('מוסך — פנים: ' + (e && e.message)); } } },
    api: {
      inside: () => state === 'in',
      state: () => state,
      place: () => (curPlace && state === 'in' ? { id: curPlace.id, stage: curPlace.stage } : null),
      places: () => places().map((p) => ({ id: p.id, stage: p.stage, name: p.name, door: { ...p.door } })),
      enter: (id) => { const pl = places().find((p) => p.id === id) || places()[0]; return enter(pl); },
      exit: () => exit(),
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
      run(id) { if (!I) return null; const a = I.actions.find((q) => q.id === id); if (!a) return null; if (a.exit) return exit(); return a.run ? a.run(runCtx()) : null; },
      info: () => (I ? { ...I.K.stats(), ms: buildMs, place: curPlace && curPlace.id, stage: curPlace && curPlace.stage, title: I.B.title || '', parts: I.K.parts() } : { inside: false, err: lastErr }),
    },
    dispose() { if (state === 'in') exit(); dispose(); },
  };
}
export { WARM };
