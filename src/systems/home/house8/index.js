// בית השחקן (r3-home8) — הבית החדש והנפרד, מזרחית לבית השכן: 8 רמות חוץ ו-8 רמות פנים שנקנות בנפרד (המחירים מהמשחק הקודם),
// מוסך שגדל מחניה אחת ל-12 — והרכבים של השחקן (economy.ownedVehicles) חונים בו באמת, "הצץ ברמה הבאה" לפני קנייה, שמירה וטעינה.
// הבקר הזה משותף ל-home/index.js (שם גם בית השכן, שנשאר בדיוק כמו שהוא): נתונים ובנייה נפרדים, חומר ומבנה משותפים.
import * as THREE from 'three';
import { computeLayout } from './layout.js';
import { buildHouse8, buildHouse8Far } from './shell.js';
import { LEVELS, MAX_LEVEL, priceOf, level as levelOf } from './levels.js';
import { HOME_UNIFORMS } from '../material.js';
import { pointIn } from '../geom.js';

const NEAR_IN = 170, NEAR_OUT = 195;
const DOOR_R = 3.2;
const CARS_R = 175;      // קרוב מזה — הרכבים של השחקן חונים במוסך
const PEEK_S = 14;       // משך ההצצה (שניות) — או E / F לחזרה

export function createHouse8(env) {
  const { ctx, api, call, hint, say } = env;
  let cfg = null, mat = null, glassMat = null;
  let group = null, near = null, nearGlass = null, far = null, sign = null;
  let layout = null, built = null, Y0 = 0;
  let ext = 1, int = 1;
  let lod = 'far';
  let doorW = null, doorOutW = null;
  let blockW = [];
  let farR2 = 0;
  let lastValid = null, lastVeh = null, prevMode = null, hintKey = '';
  let carsT = 0, wasNear = false;
  const parked = new Map(); // מזהה דגם → vid (רכבים שהועברו לחניות)
  let peekS = null;          // { kind, n, t, group, prev }
  let stats = { far: 0, near: 0 };
  const tmp = new THREE.Vector3();

  const terrain = (X, Z) => { const w = api('world'); const h = w && w.heightAt ? w.heightAt(X, Z) : 0; return Number.isFinite(h) ? h : 0; };
  const toW = (x, z) => ({ x: cfg.origin[0] + x, z: cfg.origin[1] + z });
  const toL = (X, Z) => ({ x: X - cfg.origin[0], z: Z - cfg.origin[1] });
  const ground = (x, z) => terrain(cfg.origin[0] + x, cfg.origin[1] + z) - Y0;
  const round = (v) => Math.round(v * 100) / 100;

  function makeSign() {
    // לוחית בשער: "הבית שלי" + הרמה (קנבס — מצויר בקוד)
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1f3d2c'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#d9c38a'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 232);
    g.fillStyle = '#f6efdc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.font = '700 84px Arial, sans-serif'; g.fillText('הבית שלי', 256, 100);
    g.font = '600 40px Arial, sans-serif'; g.fillStyle = '#d9c38a'; g.fillText(levelOf(ext).name + ' · רמה ' + ext, 256, 186);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    m.name = 'house8-sign';
    return m;
  }

  function build(n) {
    layout = computeLayout(cfg, n);
    built = buildHouse8(layout, cfg, ground);
    const farG = buildHouse8Far(layout, cfg, ground, built.bases);
    stats = { near: built.tris, far: farG.tris };
    if (!group) {
      group = new THREE.Group(); group.name = 'house8';
      group.position.set(cfg.origin[0], Y0, cfg.origin[1]);
    }
    for (const m of [near, nearGlass, far, sign]) if (m) { group.remove(m); m.geometry.dispose(); if (m === sign) { m.material.map.dispose(); m.material.dispose(); } }
    near = new THREE.Mesh(built.main, mat); near.name = 'house8-near';
    nearGlass = new THREE.Mesh(built.glass, mat); nearGlass.name = 'house8-near-glass';
    far = new THREE.Mesh(farG.main, mat); far.name = 'house8-far';
    for (const m of [near, nearGlass, far]) { m.castShadow = true; m.receiveShadow = true; }
    far.userData.shadowMinDist = 0;
    sign = makeSign();
    const gx = layout.gate.x - 0.32, gz = layout.gate.z1;
    sign.position.set(gx, ground(gx, gz) + 1.15, gz);
    sign.rotation.y = -Math.PI / 2;
    group.add(near, nearGlass, far, sign);
    near.visible = nearGlass.visible = sign.visible = lod === 'near';
    far.visible = lod === 'far';
    group.updateMatrixWorld(true);
    // הדלת הראשית ונקודת העמידה מולה (בעולם)
    const d = built.doors.find((q) => q.main) || built.doors[0];
    doorW = { ...toW(d.x, d.z), y: Y0 + d.y };
    const o = toW(d.out.x, d.out.z);
    doorOutW = { x: o.x, z: o.z, heading: 0 }; // פונה צפונה — אל הדלת
    blockW = built.blocks;
    let r = 0;
    for (const p of blockW) for (const q of p) r = Math.max(r, Math.hypot(q[0], q[1]));
    farR2 = (r + 14) ** 2;
    ctx.emit('home8:built', { ext: n, near: stats.near, far: stats.far });
  }

  function inBlocked(X, Z, pad = 0) {
    const lx = X - cfg.origin[0], lz = Z - cfg.origin[1];
    if (lx * lx + lz * lz > farR2) return false;
    for (const p of blockW) {
      if (pointIn(lx, lz, p)) return true;
      if (pad > 0 && (pointIn(lx + pad, lz, p) || pointIn(lx - pad, lz, p) || pointIn(lx, lz + pad, p) || pointIn(lx, lz - pad, p))) return true;
    }
    return false;
  }

  // ---------- הרכבים במוסך ----------
  function syncCars(force) {
    if (!layout) return;
    const P = call('player', 'position');
    if (!P) return;
    const c = toW((layout.cx0 + cfg.lot.x0) / 2, 0);
    const dist = Math.hypot(P.x - c.x, P.z - c.z);
    const isNear = dist < CARS_R;
    const arrived = isNear && !wasNear;
    wasNear = isNear;
    if (!isNear && !force) return;
    const owned = (call('economy', 'ownedVehicles') || []).filter((v) => !v.boat);
    const myVid = call('player', 'vehicle');
    const stalls = layout.stalls;
    let si = 0;
    for (const car of owned) {
      if (si >= stalls.length) break;
      const st = stalls[si];
      const w = toW(st.x, st.z);
      let vid = car.vid || parked.get(car.id) || null;
      let v = vid ? call('vehicles', 'get', vid) : null;
      if (vid && !v) { parked.delete(car.id); vid = null; }
      if (vid && vid === myVid) { si++; continue; } // השחקן נוהג בו — החניה שלו מחכה
      if (!vid) {
        // הרכב במוסך של טורבו / לא הוצא — מוציאים אותו ישר לחניה בבית
        vid = call('economy', 'takeVehicle', car.id);
        if (!vid) continue;
        call('vehicles', 'teleport', vid, { x: w.x, z: w.z, heading: st.heading });
        parked.set(car.id, vid);
        si++;
        continue;
      }
      v = call('vehicles', 'get', vid);
      const vx = v && v.position ? v.position.x : v ? v.x : null, vz = v && v.position ? v.position.z : v ? v.z : null;
      const dStall = vx != null ? Math.hypot(vx - w.x, vz - w.z) : 1e9;
      const inLot = vx != null && Math.hypot(vx - c.x, vz - c.z) < 60;
      // בהגעה הביתה (או בכפייה): רכב שנשאר רחוק "חוזר" לחניה שלו — רק אם השחקן לא לידו
      const pd = vx != null ? Math.hypot(vx - P.x, vz - P.z) : 1e9;
      if ((arrived || force) && !inLot && pd > 70 && dStall > 3) call('vehicles', 'teleport', vid, { x: w.x, z: w.z, heading: st.heading });
      parked.set(car.id, vid);
      si++;
    }
  }

  // ---------- שינה ושמירה (בדלת — "נקודת שמירה", כמו במשחק הקודם; השינה בפנים — בשלב הפנים) ----------
  const SLEEP = [
    { id: 'morning', label: 'לישון עד הבוקר (07:00)' },
    { id: 'h2', label: 'לנוח שעתיים' },
    { id: 'h4', label: 'לישון 4 שעות' },
    { id: 'h8', label: 'לישון 8 שעות' },
    { id: 'save', label: 'רק לשמור את המשחק' },
    { id: 'no', label: 'ביטול' },
  ];
  function sleepFor(id) {
    const t = call('core', 'time') || ctx.clock;
    const tod = t && Number.isFinite(t.tod) ? t.tod : 12, day = t && Number.isFinite(t.day) ? t.day : null;
    let to = null, d = day;
    if (id === 'morning') { to = 7; if (day != null && tod >= 7) d = day + 1; }
    else if (/^h\d$/.test(id)) { to = tod + Number(id.slice(1)); if (to >= 24) { to -= 24; if (day != null) d = day + 1; } }
    if (to != null) { if (d != null) call('core', 'setTime', to, d); else call('core', 'setTime', to); }
    const saved = !!call('core', 'save', 'auto');
    ctx.emit('home:slept', { from: round(tod), to: to != null ? round(to) : null, saved, house: 'player' });
    if (id === 'save') say(saved ? 'המשחק נשמר' : 'השמירה לא הצליחה', 'save', 2400);
    else say((id === 'morning' ? 'לילה טוב… בוקר טוב! ' : 'מנוחה טובה! ') + (saved ? 'המשחק נשמר' : ''), 'bed', 3200);
    return true;
  }

  // ---------- קנייה והצצה ----------
  function canBuy(kind) {
    const cur = kind === 'int' ? int : ext;
    if (cur >= MAX_LEVEL) return { ok: false, reason: 'כבר ברמה הגבוהה ביותר', price: 0, next: null };
    const next = cur + 1, price = priceOf(next);
    const money = call('economy', 'money');
    if (Number.isFinite(money) && money < price) return { ok: false, reason: 'חסר ' + (price - money).toLocaleString('he-IL') + ' ₪', price, next };
    return { ok: true, reason: null, price, next };
  }
  function buy(kind) {
    if (kind !== 'int' && kind !== 'ext') return false;
    const c = canBuy(kind);
    if (!c.ok) return false;
    if (!call('economy', 'spend', c.price, kind === 'int' ? 'home:interior' : 'home:exterior')) return false;
    if (peekS) endPeek();
    if (kind === 'ext') { ext = c.next; build(ext); syncCars(true); }
    else int = c.next;
    ctx.emit('home:upgraded', { kind, level: c.next, price: c.price, ext, int });
    say(kind === 'ext' ? 'הבית שלך שודרג: ' + levelOf(ext).name : 'עיצוב הפנים שודרג: ' + levelOf(int).inside, 'home', 3600);
    call('core', 'save', 'auto');
    return true;
  }
  function peek(kind = 'ext', n) {
    if (!group) return false;
    const target = n || Math.min(MAX_LEVEL, (kind === 'int' ? int : ext) + 1);
    if (peekS) endPeek();
    if (kind === 'ext') {
      const L = computeLayout(cfg, target);
      const b = buildHouse8(L, cfg, ground);
      const g = new THREE.Group(); g.name = 'house8-peek';
      const m1 = new THREE.Mesh(b.main, mat), m2 = new THREE.Mesh(b.glass, mat);
      m1.castShadow = m1.receiveShadow = m2.castShadow = m2.receiveShadow = true;
      g.add(m1, m2);
      group.add(g);
      peekS = { kind, n: target, t: 0, group: g, tris: b.tris, cx: (L.cx0 + L.cx1) / 2 - 4 };
      near.visible = nearGlass.visible = far.visible = sign.visible = false;
    } else peekS = { kind, n: target, t: 0, group: null, cx: (layout.cx0 + layout.cx1) / 2 };
    call('player', 'setControlEnabled', false);
    hint({ keys: ['E', 'F'], text: 'חזרה', sub: 'הצצה: רמה ' + target + ' — ' + (kind === 'ext' ? levelOf(target).he : levelOf(target).inside) });
    ctx.emit('home:peek', { kind, level: target });
    return true;
  }
  function endPeek() {
    if (!peekS) return false;
    if (peekS.group) { group.remove(peekS.group); peekS.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    peekS = null;
    call('render', 'setCameraOverride', null);
    call('player', 'setControlEnabled', true);
    lod = ''; // יחושב מחדש בפריים הבא
    hint(null);
    ctx.emit('home:peek-end', {});
    return true;
  }

  return {
    async init(c, m, gm) {
      cfg = c; mat = m; glassMat = gm;
      Y0 = Math.round(terrain(cfg.origin[0], cfg.origin[1]));
      build(ext);
      return group;
    },
    group: () => group,
    // מצב
    levels: () => ({ ext, int, max: MAX_LEVEL }),
    level: (n) => levelOf(n),
    levelsList: () => LEVELS.map((L) => ({ n: L.n, name: L.name, he: L.he, price: L.price, garage: L.garage, inside: L.inside, insideHe: L.insideHe })),
    canBuy, buy, peek, endPeek, peeking: () => (peekS ? { kind: peekS.kind, n: peekS.n } : null),
    setLevels(e, i, rebuild = true) {
      const ne = Math.max(1, Math.min(MAX_LEVEL, e | 0 || 1)), ni = Math.max(1, Math.min(MAX_LEVEL, i | 0 || 1));
      const changed = ne !== ext;
      ext = ne; int = ni;
      if (changed && rebuild && group) { build(ext); syncCars(true); }
    },
    layout: () => layout,
    built: () => built,
    toWorld: toW, toLocal: toL, Y0: () => Y0,
    poi() {
      if (!doorOutW) return null;
      const g = toW(cfg.drive.x0 - 1.2, (cfg.drive.z0 + cfg.drive.z1) / 2);
      return { id: cfg.poi.id, kind: cfg.poi.kind, name: cfg.poi.name, x: round(g.x), z: round(g.z), heading: round(Math.PI * 1.5), radius: cfg.poi.radius, building: null, door: { x: round(doorOutW.x), z: round(doorOutW.z), heading: 0 } };
    },
    info() {
      if (!layout) return null;
      const c = toW((layout.cx0 + layout.cx1) / 2, -1);
      const s0 = layout.stalls[0], pk = s0 ? toW(s0.x, s0.z) : null;
      return {
        x: round(c.x), z: round(c.z), base: round(Y0 + (built.bases.H || 0)), rotY: 0, y0: Y0,
        door: { x: round(doorOutW.x), z: round(doorOutW.z), heading: 0 },
        doorIn: { x: round(doorW.x), y: round(doorW.y), z: round(doorW.z) },
        parking: pk ? { x: round(pk.x), z: round(pk.z), heading: s0.heading } : null,
        stalls: layout.stalls.map((s, i) => { const w = toW(s.x, s.z); return { x: round(w.x), z: round(w.z), heading: s.heading, row: s.row, y: round(Y0 + built.stallsY[i]) }; }),
        ext, int, garage: layout.garage.cap, lod, bed: null,
        pool: !!layout.pool, pad: !!layout.pad, sites: layout.sites.map((s) => s.type),
      };
    },
    nearDoor() {
      const p = call('player', 'position');
      return !!(p && doorOutW && Math.hypot(p.x - doorOutW.x, p.z - doorOutW.z) < DOOR_R);
    },
    parkedCars: () => [...parked.entries()].map(([id, vid]) => ({ id, vid })),
    syncCars: () => syncCars(true),
    sleepFor,
    sleepOptions: () => SLEEP.map((o) => ({ ...o })),
    stats: () => ({ far: stats.far, near: stats.near, calls: lod === 'near' ? 3 : 1, peek: peekS ? peekS.tris || 0 : 0 }),
    lod: () => lod,
    // ---- בכל צעד (כשהשחקן לא בבית השכן) ----
    update(dt, input, busy) {
      if (!group) return;
      if (peekS) {
        peekS.t += dt;
        if (peekS.t > PEEK_S || (peekS.t > 0.15 && (input.pressed('action') || input.pressed('use')))) endPeek();
        return;
      }
      carsT -= dt;
      if (carsT <= 0) { carsT = 1.0; try { syncCars(false); } catch (e) { /* בלי רכבים */ } }
      if (busy) { if (hintKey) { hintKey = ''; hint(null); } return; }
      const P = api('player');
      const p = P && P.position && P.position();
      if (!p) return;
      const lx = p.x - cfg.origin[0], lz = p.z - cfg.origin[1];
      if (lx * lx + lz * lz > farR2) {
        if (hintKey) { hintKey = ''; hint(null); }
        prevMode = call('player', 'mode');
        return;
      }
      const mode = call('player', 'mode');
      if (mode === 'foot') {
        if (inBlocked(p.x, p.z, 0.25)) { if (lastValid) call('player', 'teleport', lastValid.x, lastValid.z, p.heading); }
        else lastValid = { x: p.x, z: p.z };
      } else if (mode === 'drive') {
        const vid = call('player', 'vehicle');
        if (vid != null && inBlocked(p.x, p.z, 1.0)) { if (lastVeh) call('vehicles', 'teleport', vid, { x: lastVeh.x, z: lastVeh.z, heading: p.heading }); }
        else lastVeh = { x: p.x, z: p.z };
      }
      const was = prevMode; prevMode = mode;
      const dDoor = Math.hypot(p.x - doorOutW.x, p.z - doorOutW.z);
      let key = '';
      if (mode === 'foot' && dDoor < DOOR_R) key = 'door';
      if (key !== hintKey) {
        hintKey = key;
        hint(key ? { keys: ['E'], text: 'הבית שלך — לישון ולשמור', sub: levelOf(ext).name + ' · רמה ' + ext + ' · עיצוב פנים ' + int + ' · אפליקציית "הבית" בטלפון — שדרוגים' } : null);
      }
      if (key === 'door' && input.pressed('action') && was === 'foot') {
        call('ui', 'choice', 'home8-door', 'הבית שלך — ' + levelOf(ext).name, SLEEP);
        ctx.emit('home:door-menu', { ext, int });
      }
    },
    onChoice(e) {
      if (!e || e.id !== 'home8-door' || e.choice == null || e.choice === 'no') return false;
      return sleepFor(e.choice);
    },
    frame(real) {
      if (!group) return;
      HOME_UNIFORMS.uTime.value = (HOME_UNIFORMS.uTime.value + (real || 0.016)) % 1000;
      const cam = call('render', 'camera');
      if (peekS) {
        const a = 0.35 + peekS.t * 0.05;
        const c = toW(peekS.cx, 0), y = Y0 + 6;
        const R0 = peekS.kind === 'ext' ? 48 : 30;
        call('render', 'setCameraOverride', { x: c.x - Math.sin(a) * R0 * 0.55, y: y + (peekS.kind === 'ext' ? 24 : 14), z: c.z + Math.cos(a) * R0, lx: c.x, ly: y, lz: c.z, fov: 50 });
        return;
      }
      if (cam) {
        tmp.set(cfg.origin[0], Y0, cfg.origin[1]);
        const d = cam.position.distanceTo(tmp);
        const nl = lod === 'near' ? (d > NEAR_OUT ? 'far' : 'near') : lod === 'far' ? (d < NEAR_IN ? 'near' : 'far') : d < NEAR_IN ? 'near' : 'far';
        if (nl !== lod) {
          lod = nl;
          near.visible = nearGlass.visible = sign.visible = lod === 'near';
          far.visible = lod === 'far';
        }
      }
    },
    save: () => ({ ext, int, cars: [...parked.keys()] }),
    load(s) {
      if (!s || typeof s !== 'object') return;
      const e = Number(s.ext) || 1, i = Number(s.int) || 1;
      this.setLevels(e, i, true);
    },
    dispose() {
      if (peekS) endPeek();
      if (group) group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } });
      group = null;
    },
  };
}
