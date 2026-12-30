// החגים בעיר (r8-chagim): התפאורה של החג הקרוב לפי הלוח (shared/calendar.js) — בכיכר, בשוק, במקום המיוחד של החג ובבתים.
// נבנה רק החג הנוכחי. בטעינת המשחק — בתוך מסך הטעינה; כשהחג מתחלף — בזמן הפנוי (ctx.defer), ורק כשהשחקן ברגל, עומד או מאחורי
//   מסך שחור (מוצאי שבת, שינה, קפיצה לחג). בנסיעה לא נבנה ולא נמחק כלום.
// ציור: חומר החזיתות של העיר (בלי שיידר חדש), בלי צל. עד 4 קריאות ב-low: התפאורה של המקום, האנשים (עד 2), ותא אחד של בתים.
// הצורות — sets.js; העט — pen.js.
import * as THREE from 'three';
import { Geo, hash1 } from '../geo.js';
import { K } from '../materials.js';
import { calendar } from '../../../shared/calendar.js';
import { createStanders } from '../../peds/standers.js';
import { F as FLAG } from '../../peds/mesh.js';
import { createPen } from './pen.js';
import { DECOR, SITES } from './sets.js';

const HOME_TRIS = 90000; // כל הבתים יחד: בית אחד מכמה, לפי ה-hash שלו
const CELL = 300, NEAR_SET = 300, NEAR_CELL = 170;
const HOMES = new Set(['stone', 'white', 'house', 'apartment', 'villa', 'fisher', 'farm']);
const FESTIVAL = /^m(29|30)$/; // במשימות הסיום הכיכר שייכת לפסטיבל של הסיפור
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// החזית כמו שהקישוטים צריכים אותה
function facade(q) {
  const [ax, az] = q.a, dx = q.c[0] - ax, dz = q.c[1] - az, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = uz, nz = -ux;
  const h = Math.atan2(nx, -nz), house = q.style === 'house' || q.style === 'fisher'; // r (ימינה) = כיוון הקיר
  const doorR = q.store ? L / 2 - 1.6 : house ? (hash1(q.id * 47 + 1) - 0.5) * 0.5 * L : 0, w = q.store ? 0 : house ? 1 : 1.5;
  const at = (r) => ({ x: ax + dx / 2 + ux * r, z: az + dz / 2 + uz * r });
  const hasDoor = !q.store && !q.pilotis && !q.stair && q.style !== 'villa' && q.style !== 'farm' && L > 4.5;
  const side = q.store ? 0 : doorR + w / 2 + 2.2 < L / 2 ? w / 2 + 0.85 : -(w / 2 + 1.35);
  return {
    id: q.id, h, L, y: q.y0, mx: ax + dx / 2, mz: az + dz / 2, store: q.store, road: q.road, floors: q.floors, doorR, style: q.style,
    door: hasDoor ? { ...at(doorR), side, w } : null,
    tops: (q.tops || []).map((t) => ({ x: t[0], z: t[1], ux: t[2], uz: t[3], y: t[4], w: t[5], dep: t[6] })), hOf: (t) => Math.atan2(t.uz, t.ux),
    /** עד n חלונות בחזית, מקומה from */
    windows(n, from = 0) {
      if (q.kind !== K.PUNCHED || q.style === 'farm') return [];
      const bays = Math.max(1, Math.round(L / q.bay)), out = [], f0 = q.gH ? 0 : from, fl = Math.min(q.floors, f0 + 3);
      for (let i = 0; i < 12 && out.length < n; i++) {
        const f = f0 + Math.floor(hash1(q.id * 31 + i * 7) * Math.max(1, fl - f0)), k = Math.floor(hash1(q.id * 17 + i * 13 + 3) * bays);
        if (f >= q.floors || out.some((o) => o.f === f && Math.abs(o.k - k) < 2) || (f === 0 && !q.gH && Math.abs(((k + 0.5) / bays - 0.5) * L - doorR) < 1.7)) continue;
        const r = ((k + 0.5) / bays - 0.5) * L; if (f > 0 && (q.tops || []).some((t) => Math.hypot(t[0] - at(r).x, t[1] - at(r).z) < t[5] / 2 + 0.6)) continue;
        out.push({ f, k, ...at(r), y: q.y0 + q.gH + f * q.flH + Math.min(1.0, q.flH * 0.32) });
      }
      return out;
    },
  };
}

const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > z !== R[j][1] > z && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
// אור האש על החול: עיגול שדועך החוצה (בצבעי הקודקודים, בלי אור חי)
function glow(p, R) {
  const ring = [[0.1, '#7A3A12'], [0.5, '#3E2010'], [1, '#141219']], n = 14; p.mat('glow');
  for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, [r0, c0] = ring[j], [r1] = ring[j + 1], P = (k, r) => [Math.cos(k) * r * R, 0.05 + (1 - j) * 0.015, Math.sin(k) * r * R]; p.face(P(a, r0), P(b, r0), P(b, r1), P(a, r1), [0, 1, 0], c0); }
  p.mat();
}

export function withFeasts(lm, { env, ctx }) {
  if (!lm) return lm;
  const mat = env.mats.facade, root = new THREE.Group(); root.name = 'feasts';
  const low = () => { try { return ctx.api('render').quality() === 'low'; } catch { return false; } };
  let flags = {}, forced = {}, base = '', built = '', parts = [], cells = [], job = null, tick = 0, fireAt = [], fire = null, litKey = -1, ms = 0, solidWait = [];
  const flatY = (x, z) => env.H(x, z) + (Math.hypot(x - SITES.shul.x, z - SITES.shul.z) < 60 || Math.hypot(x - SITES.square.x, z - SITES.square.z) < 60 || Math.hypot(x - SITES.market.x, z - SITES.market.z) < 60 ? 0.13 : 0.02);
  const now = () => calendar.feast(ctx.clock.day, ctx.clock.tod);
  // מה שהשחקן עשה במשימת החג: דגלים כלליים של המשימות (נשמרים שם). light — החג התחיל: אורות הכיכר דולקים גם בלי המשימה
  const FLAGS = { hanuka: ['hanuka_lit', 'hanuka_white'], omer: ['omer_wood'], shvat: ['shvat_1', 'shvat_2', 'shvat_3'], sukkot: ['sukkot_1', 'sukkot_2', 'sukkot_3', 'sukkot_4'], shavuot: ['shavuot_1', 'shavuot_2', 'shavuot_3'] };
  function readFlags(f) { const M = ctx.api('missions'), out = {}; for (const k of (f && FLAGS[f.id]) || []) { let v = forced[k]; if (v === undefined) try { v = M.flag(k); } catch { v = 0; } if (v && v !== 'false') out[k] = 1; }
    if (f && f.id === 'hanuka' && M && M.flag && M.flag('ss_feast_hanuka.light') === 'white') out.hanuka_white = 1; // הצבע שנבחר במשימה
    if (f && f.during && f.id === 'hanuka') out.light = 1;
    flags = out;
  }
  const keyOf = (f) => { readFlags(f); return f && DECOR[f.id] ? f.key + '|' + Object.keys(flags).join() : ''; };

  const meshOf = (g, name) => { const m = new THREE.Mesh(g.build(), mat); m.name = name; m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; m.matrixAutoUpdate = false; m.visible = false; return m; };
  // הלהבות: הקודקודים של כל להבה נשמרים, ולהבה כבויה מתכווצת לנקודה
  function flamesOf(mesh, list) {
    if (!list.length) return null;
    const P = mesh.geometry.attributes.position, keep = list.map(([a, b]) => P.array.slice(a * 3, b * 3));
    return (n) => { list.forEach(([a, b, id], i) => { const on = n > 0 && id <= n, k = keep[i]; if (on) P.array.set(k, a * 3); else for (let j = a * 3; j < b * 3; j += 3) { P.array[j] = k[0]; P.array[j + 1] = k[1]; P.array[j + 2] = k[2]; } }); P.needsUpdate = true; };
  }

  // בנייה כמחולל: כל מקום ואחר כך כמה בתים בכל צעד. התוצאה מוחלפת בבת אחת בסוף
  const homes = (env.facades || []).filter((q) => HOMES.has(q.style) && q.road < 26).sort((a, b) => hash1(a.id * 89 + 5) - hash1(b.id * 89 + 5));
  function* make(id, setsOnly) {
    const D = DECOR[id], P = [], cs = new Map(), fires = [];
    for (const key of Object.keys(SITES)) {
      if (!D[key]) continue;
      const g = new Geo(8192), men = [], flames = [], solids = [];
      const O = {
        flames, y: flatY, flag: (k) => !!flags[k], fire: (x, z, k, i) => fires.push({ x, z, k, i }),
        solid: (x, z, w, d, h) => solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y0: flatY(x, z) - 0.3, y1: flatY(x, z) + h }),
        person(x, z, h, o) { men.push({ x, y: flatY(x, z) + (o.up || 0), z, yaw: Math.PI - h, L: { kind: o.kind || 'man', h: o.h || 1.74, skin: lin(['#d9a583', '#c99673', '#e0b594', '#b98562'][men.length % 4]), hair: o.kind === 'old' ? 0.85 : 0.03 + (men.length % 5) * 0.05, pants: lin(o.pants), shirt: lin(o.shirt), coat: lin(o.coat || o.shirt), acc: lin(o.acc), style: 0, flags: String(o.f || 'KIPPAH').split('|').reduce((a, k) => a | (FLAG[k] || 0), 0) } }); },
      };
      D[key](createPen(g), O);
      yield;
      const mesh = meshOf(g, 'feast-' + key); yield;
      P.push({ key, ...SITES[key], mesh, men: men.length ? createStanders(men, 'feast-' + key) : null, flames: flamesOf(mesh, flames), solids, tris: g.count / 3 });
      yield;
    }
    if (fires.length) { const g = new Geo(2048), p = createPen(g), y = flatY(fires[0].x, fires[0].z); for (const f of fires) { p.at(f.x, flatY(f.x, f.z) - y, f.z, 0); glow(p, f.k * 1.45); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = (i % 3) * 0.32 * f.k; p.flame(Math.cos(a) * r, 0.25, Math.sin(a) * r, (2.6 - (i % 3) * 0.55) * f.k, ['#D8400E', '#F07812', '#FFB02A'][(i + 1) % 3]); } } const m = meshOf(g, 'feast-fire'); m.matrixAutoUpdate = true; m.position.y = y; (P.find((o) => o.key === 'beach') || P[0]).fire = m; }
    let n = 0, sum = 0;
    if (D.house && !setsOnly) for (const q of homes) {
      if (sum > HOME_TRIS) break;
      const x = (q.a[0] + q.c[0]) / 2, z = (q.a[1] + q.c[1]) / 2, k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
      if (Object.values(SITES).some((s) => s === SITES.square && Math.hypot(s.x - x, s.z - z) < 20)) continue;
      let c = cs.get(k); if (!c) cs.set(k, (c = { g: new Geo(1024), flames: [], solids: [], x0: x, x1: x, z0: z, z1: z, n: 0, at: [] }));
      let s = 0; const R = () => hash1(q.id * 263 + ++s * 71);
      const O = { free: (x0, z0, r) => !env.polysNear || ![[0, 0], [r, r], [r, -r], [-r, r], [-r, -r]].some(([dx, dz]) => env.polysNear(x0 + dx, z0 + dz, 0.1).some((P) => P.id !== q.id && inside(P.ring, x0 + dx, z0 + dz))), flames: c.flames, y: flatY, flag: (f) => !!flags[f], solid: (sx, sz, w, d, h) => c.solids.push({ minX: sx - w / 2, maxX: sx + w / 2, minZ: sz - d / 2, maxZ: sz + d / 2, y0: q.y0 - 0.5, y1: q.y0 + h }) };
      const c0 = c.g.count; D.house(createPen(c.g), facade(q), O, R); sum += (c.g.count - c0) / 3;
      c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z); if (c.g.count > c0) c.n++; if (c.g.count > c0) c.at.push([x, z, Math.atan2(-(q.a[1] - q.c[1]), (q.c[0] - q.a[0])), q.style, q.id]);
      if (++n % 12 === 0) yield;
    }
    const out = [];
    for (const [k, c] of cs) { if (!c.g.count) continue; const m = meshOf(c.g, 'feast-homes'); out.push({ ...c, g: null, k, tris: c.g.count / 3, mesh: m, flames: flamesOf(m, c.flames), d: 1e9 }); yield; }
    return { parts: P, cells: setsOnly ? null : out };
  }
  function clear(keep) {
    const C = ctx.api('city');
    for (const o of keep ? parts : [...parts, ...cells]) { root.remove(o.mesh); o.mesh.geometry.dispose(); if (o.men) { root.remove(o.men.group); o.men.dispose(); } if (o.fire) { root.remove(o.fire); o.fire.geometry.dispose(); } for (const b of o.on || []) C.removeSolid(b); }
    parts = []; if (!keep) cells = []; fire = null; litKey = -1; solidWait = solidWait.filter((o) => cells.includes(o));
  }
  function use(r, key) {
    const keep = !!r && !r.cells; clear(keep); built = key; base = key.split('|')[0];
    if (!r) return;
    parts = r.parts; if (!keep) cells = r.cells;
    for (const o of keep ? parts : [...parts, ...cells]) { root.add(o.mesh); if (o.men) root.add(o.men.group); if (o.fire) { root.add(o.fire); fire = o.fire; } if (o.solids.length) solidWait.push(o); }
  }
  function start(key, f, sync) {
    const it = f ? make(f.id, base === key.split('|')[0] && cells.length > 0) : null, t0 = performance.now();
    if (!it) { use(null, ''); return; }
    if (sync) { let q; do q = it.next(); while (!q.done); use(q.value, key); ms = performance.now() - t0; return; }
    job = { key };
    const J = job;
    ctx.defer((deadline) => {
      if (job !== J) return false;
      if (!calm()) return true; // התחילו לנסוע באמצע — ממשיכים בעצירה הבאה
      for (;;) { const q = it.next(); if (q.done) { job = null; use(q.value, key); return false; } if (performance.now() > deadline - 0.4) return true; }
    }, { key: 'feasts', maxWaitMs: 4000 });
  }
  // מותר לבנות: ברגל, ברכב עומד, או מאחורי מסך שחור
  function calm() { try { const P = ctx.api('player'), v = P.vehicle(); if (!v) return true; const q = ctx.api('vehicles').get(v); return !q || Math.abs(q.speed || 0) < 0.6; } catch { return true; } }
  const wanted = () => { const f = now(); return { f, key: keyOf(f) }; };
  function light() {
    const f = now(), n = f && f.id === 'hanuka' && f.during ? Math.min(8, f.n) : 0, k = n;
    if (k === litKey) return; litKey = k;
    for (const o of cells) if (o.flames) o.flames(n);
    for (const o of parts) if (o.flames) o.flames(n);
  }
  function solids() { // קופסאות ההתנגשות נכנסות כשהשחקן לא עומד בתוכן
    if (!solidWait.length) return;
    const C = ctx.api('city'), p = ctx.api('player').position(); if (!p || !C.addSolid) return;
    solidWait = solidWait.filter((o) => { if (o.solids.some((b) => p.x > b.minX - 2.5 && p.x < b.maxX + 2.5 && p.z > b.minZ - 2.5 && p.z < b.maxZ + 2.5)) return true; o.on = o.solids.map((b) => C.addSolid(b)).filter(Boolean); return false; });
  }

  { const w = wanted(); if (w.key) start(w.key, w.f, true); }
  const prev = lm.frame;
  lm.group.add(root);
  lm.frame = function (night, t, cam, ...rest) {
    if (prev) prev.call(lm, night, t, cam, ...rest);
    if ((tick -= 1) <= 0) {
      tick = ctx.test ? 1 : 20;
      const w = wanted();
      if (w.key !== built && !(job && job.key === w.key) && calm()) start(w.key, w.f, !!(ctx.sync ?? ctx.test));
      light(); solids(); tell(w.f);
    }
    if (!cam || (!parts.length && !cells.length)) return;
    sounds(t, cam);
    let set = null, sd = NEAR_SET;
    for (const o of parts) { const d = Math.hypot(cam.x - o.x, cam.z - o.z) - o.r * 0.5; o.mesh.visible = false; if (o.men) o.men.group.visible = false; if (o.fire) o.fire.visible = false; if (d < sd) { sd = d; set = o; } }
    if (set && set.key === 'square' && hidden()) set = null;
    if (set) {
      set.mesh.visible = true; if (set.men && sd < 150) { set.men.group.visible = true; set.men.frame(night, t, cam); }
      if (set.fire) { const eve = calendar.feast(ctx.clock.day, ctx.clock.tod), on = eve && eve.during && (ctx.clock.tod >= 18 || ctx.clock.tod < 5); set.fire.visible = !!on; if (on) set.fire.scale.y = 1 + 0.1 * Math.sin(t * 9) + 0.07 * Math.sin(t * 14.3 + 1); }
    }
    const max = low() ? (set && sd < 120 ? 1 : 2) : 3;
    for (const c of cells) { c.d = Math.hypot(Math.max(0, c.x0 - cam.x, cam.x - c.x1), Math.max(0, c.z0 - cam.z, cam.z - c.z1)); c.mesh.visible = false; }
    for (let i = 0; i < max; i++) { let b = null; for (const c of cells) if (!c.mesh.visible && c.d < NEAR_CELL && (!b || c.d < b.d)) b = c; if (!b) break; b.mesh.visible = true; }
  };
  // מה ששומעים ליד: תזמורת ורעשנים בפורים, ובבוקר של ימי ראש השנה — השופר מבית הכנסת
  let sndT = 4, sndK = 0;
  const sfx = (id, x, z, v) => { try { ctx.api('audio').play(id, { x, z, y: flatY(x, z) + 1.6, volume: v }); } catch { /* */ } };
  function sounds(t, cam) {
    if (t < sndT) return; sndT = t + 2;
    if (!base.startsWith('purim') || ctx.clock.tod < 8 || ctx.clock.tod > 22 || hidden()) return;
    const q = SITES.square; if (Math.hypot(cam.x - q.x, cam.z - q.z) > 75) return;
    if (sndK++ % 2) { sfx('grogger', q.x + 14, q.z - 15, 0.6); sndT = t + 5; } else { sfx('streetTune', q.x + 1, q.z - 18, 0.8); sndT = t + 9; }
  }
  try { ctx.on('clock:hour', (e) => { const p = e && (e.hour === 8 || e.hour === 9) && base.startsWith('rosh') && ctx.api('player').position(); if (p && Math.hypot(p.x - SITES.shul.x, p.z - SITES.shul.z) < 260) sfx('shofar', SITES.shul.x - 5, SITES.shul.z - 45, 0.9); }); } catch { /* */ }
  // הודעה לטלפון ולחדשות כשמתחילות ההכנות, וכשהחג מתחיל. לא בטעינה
  let told, toldT = 0;
  function tell(f) { const k = f ? f.id + (f.during ? '+' : '') : ''; const jump = Math.abs(ctx.clock.t - toldT) > 8; toldT = ctx.clock.t; if (told === undefined || jump) { told = k; return; } if (k === told) return; told = k; if (f) ctx.emit('feast:changed', { id: f.id, name: f.name, during: f.during, n: f.n, left: f.left }); }
  let hidT = 0, hid = false;
  function hidden() { if (--hidT <= 0) { hidT = 30; try { const a = ctx.api('missions').active(); hid = !!a && FESTIVAL.test(a.id || ''); } catch { hid = false; } } return hid; }

  lm.feasts = {
    now, sites: SITES,
    flag: (k) => !!flags[k],
    /** לבדיקות ולצילומים: דגל של משימת חג, בלי המשימה */
    set(k, v = true) { forced[k] = v ? 1 : 0; lm.feasts.refresh(); },
    refresh() { const w = wanted(); if (w.key !== built) { job = null; start(w.key, w.f, true); } light(); solids(); },
    info: () => ({ key: built, ms: Math.round(ms), busy: !!job, sets: parts.map((o) => ({ key: o.key, tris: o.tris, men: o.men ? o.men.count() : 0, shown: o.mesh.visible, solids: (o.on || []).length })), cells: cells.length, homes: cells.reduce((a, c) => a + c.n, 0), tris: cells.reduce((a, c) => a + c.tris, 0), maxCell: cells.reduce((a, c) => Math.max(a, c.tris), 0), draws: [...parts, ...cells].filter((o) => o.mesh.visible).length + parts.reduce((a, o) => a + (o.men && o.men.group.visible ? o.men.group.children.filter((m) => m.visible).length : 0) + (o.fire && o.fire.visible ? 1 : 0), 0), lit: litKey }),
    /** הבתים המקושטים הקרובים לנקודה: [x, z, זווית הקיר, סגנון, מזהה] — לבדיקות ולצילומים */
    homesNear: (x, z, n = 6) => cells.flatMap((c) => c.at).sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)).slice(0, n),
  };
  return lm;
}
