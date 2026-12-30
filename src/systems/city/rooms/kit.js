// ערכת החדרים (r4-inside-kit) — מתוכנית מבנה (נתונים) לגאומטריה, התנגשויות, אור ומבנה חדרים. ההסבר: docs/v2/rooms_kit.md
//
// הצירים של כל מבנה — כמו מפה שמחזיקים ביד: הכניסה למטה (z=0), פנימה = z שלילי, x חיובי ימינה (כשעומדים בפתח ומסתכלים פנימה),
// y למעלה מרצפת הכניסה, והכול במטרים. כיוון (yaw) — כמו של השחקן: 0 = פנימה, PI/2 = ימינה, PI = אל הכניסה, ‎-PI/2 = שמאלה.
// חדר: { id, name, r: [x0, z0, x1, z1], floor, wall, ceil … }. שני חדרים צמודים חולקים קו; הקירות, המשקופים והאור נבנים לבד.
// צלעות: n — בפנים (z0), s — לכיוון הכניסה (z1), w — שמאל (x0), e — ימין (x1).
import * as THREE from 'three';
import { RoomGeo } from './kit_geo.js';
import { m, KIND } from './kit_mat.js';
import { bakeStorey } from './kit_light.js';
import { furnish } from './kit_furn.js';
import { createSigns } from './kit_signs.js';

export const FACE = { in: 0, right: Math.PI / 2, out: Math.PI, left: -Math.PI / 2 };
const T2 = 0.08;                 // חצי עובי קיר
const SIDE = {
  n: { yaw: Math.PI, len: (r) => r.x1 - r.x0, o: (r) => [r.x0, r.z0], u: [1, 0], nrm: [0, 1] },
  s: { yaw: 0, len: (r) => r.x1 - r.x0, o: (r) => [r.x1, r.z1], u: [-1, 0], nrm: [0, -1] },
  w: { yaw: Math.PI / 2, len: (r) => r.z1 - r.z0, o: (r) => [r.x0, r.z1], u: [0, -1], nrm: [1, 0] },
  e: { yaw: -Math.PI / 2, len: (r) => r.z1 - r.z0, o: (r) => [r.x1, r.z0], u: [0, 1], nrm: [-1, 0] },
};
export { SIDE };

// סגנונות מוכנים: רצפה, קיר, פס תחתון, תקרה
export const STYLE = {
  clinic: { floor: m('vinyl', '#a5bdb8'), wall: m('plaster', '#f3efe4'), dado: m('plaster', '#8fc0bd'), dadoH: 1.05, rail: m('veneer', '#b98a58'), base: m('flat', '#5e8583'), ceil: m('panel', '#f4f5f2') },
  office: { floor: m('carpet', '#66788a'), wall: m('plaster', '#ece7db'), base: m('veneer', '#6b4a30'), ceil: m('panel', '#f4f2ec') },
  lobby: { floor: m('marble', '#e9e2d4'), wall: m('plaster', '#f3ecdd'), dado: m('veneer', '#a9774a'), dadoH: 1.1, base: m('veneer', '#6d4527'), ceil: m('plaster', '#fbf8f0') },
  police: { floor: m('terrazzo', '#c9ced4'), wall: m('plaster', '#e9edf1'), dado: m('plaster', '#2f5588'), dadoH: 1.15, base: m('flat', '#1b2f4a'), ceil: m('panel', '#eef1f4') },
  garage: { floor: m('epoxy', '#9aa1a6'), wall: m('brick', '#d8cdbd'), base: m('concrete', '#5b6066'), ceil: m('concrete', '#c8c9c6') },
  tech: { floor: m('carpet', '#4a5a70'), wall: m('plaster', '#6f829c'), base: m('flat', '#1b232e'), ceil: m('panel', '#8b96a3') },
  wood: { floor: m('wood', '#a87546'), wall: m('plaster', '#f0e6d2'), dado: m('slats', '#8a5a33'), dadoH: 1.2, base: m('veneer', '#5a3820'), ceil: m('plaster', '#f7f2e6') },
  tiled: { floor: m('tile', '#b9c2c4'), wall: m('tile', '#f4f6f4'), base: m('tile', '#7d8f96'), ceil: m('plaster', '#f7f8f6') },
  museum: { floor: m('herring', '#a97c4e'), wall: m('plaster', '#e7e1d6'), base: m('flat', '#3a332b'), ceil: m('plaster', '#d9d4c9') },
  yard: { floor: m('concrete', '#8c9195'), wall: m('concrete', '#c4c5c2'), base: m('hazard', '#ffffff'), ceil: m('concrete', '#a5a8a8') },
};

const num = (v, d) => (Number.isFinite(v) ? v : d);

/** נורמליזציה של התוכנית: חדרים, דלתות, חלונות, מנורות. לא נוגע ב-three — מתאים גם לבדיקות */
export function normalize(plan) {
  const storeys = (plan.storeys || [{ id: 'g', name: '', rooms: plan.rooms || [], doors: plan.doors || [] }]).map((s, i) => {
    const S = { id: s.id || 's' + i, name: s.name || '', i, y: num(s.y, i * 4), h: num(s.h, 3.2), rooms: [], doors: [], stairs: (s.stairs || []).map((q) => ({ ...q })), horizon: s.horizon ?? 0.02 + i * 0.05 };
    for (const r of s.rooms || []) {
      const st = STYLE[r.style || plan.style] || STYLE.lobby;
      const R = { ...st, ...r, id: r.id, name: r.name || '', x0: Math.min(r.r[0], r.r[2]), z0: Math.min(r.r[1], r.r[3]), x1: Math.max(r.r[0], r.r[2]), z1: Math.max(r.r[1], r.r[3]), h: num(r.h, S.h), light: num(r.light, 1), storey: S, cuts: { n: [], s: [], w: [], e: [] }, openSides: {}, winList: [], lampList: [] };
      if (r.dado === null) R.dado = null;
      S.rooms.push(R);
    }
    for (const d of s.doors || []) {
      const D = { w: 1.1, h: 2.15, kind: 'swing', ...d, x: d.at[0], z: d.at[1], rooms: [] };
      for (const R of S.rooms) {
        const e = 0.06;
        const side = Math.abs(D.z - R.z0) < e && D.x > R.x0 && D.x < R.x1 ? 'n' : Math.abs(D.z - R.z1) < e && D.x > R.x0 && D.x < R.x1 ? 's' : Math.abs(D.x - R.x0) < e && D.z > R.z0 && D.z < R.z1 ? 'w' : Math.abs(D.x - R.x1) < e && D.z > R.z0 && D.z < R.z1 ? 'e' : null;
        if (!side) continue;
        const sd = SIDE[side], [ox, oz] = sd.o(R), u = (D.x - ox) * sd.u[0] + (D.z - oz) * sd.u[1];
        const full = D.kind === 'open' && D.w >= sd.len(R) - 0.3;
        R.cuts[side].push({ a: full ? 0 : Math.max(0, u - D.w / 2), b: full ? sd.len(R) : Math.min(sd.len(R), u + D.w / 2), y0: 0, y1: D.kind === 'open' && !d.h ? 99 : D.h, door: D });
        if (full) R.openSides[side] = true;
        D.rooms.push(R.id); D.axis = side === 'n' || side === 's' ? 'x' : 'z';
      }
      if (D.rooms.length) S.doors.push(D); else if (typeof console !== 'undefined') console.warn('[rooms] דלת שלא על קיר של חדר', plan.id, S.id, d.at);
    }
    for (const D of S.doors) if (D.kind === 'open' && !D.hSet) { const hh = Math.min(...D.rooms.map((id) => S.rooms.find((r) => r.id === id).h)); for (const R of S.rooms) for (const side of 'nswe') for (const c of R.cuts[side]) if (c.door === D && c.y1 === 99) c.y1 = hh; D.h = hh; }
    for (const R of S.rooms) {
      // חלונות החוצה: {side, a, b (לאורך הקיר, מ' מהפינה השמאלית במבט מבפנים), y0, y1} או {side, n} — n חלונות שווים
      for (const w of R.windows || []) {
        const sd = SIDE[w.side], L = sd.len(R), list = [];
        if (w.a != null) list.push([w.a, w.b]);
        else { const n = w.n || Math.max(1, Math.round(L / 3)), ww = Math.min(w.w || 1.9, L / n - 0.4); for (let k = 0; k < n; k++) { const c = (L * (k + 0.5)) / n; list.push([c - ww / 2, c + ww / 2]); } }
        for (const [a, b] of list) {
          if (R.cuts[w.side].some((q) => q.a < b + 0.1 && q.b > a - 0.1)) continue;
          R.cuts[w.side].push({ a, b, y0: num(w.y0, 0.95), y1: num(w.y1, Math.min(R.h - 0.45, 2.45)), win: true, blinds: w.blinds });
          const [ox, oz] = sd.o(R), c = (a + b) / 2;
          R.winList.push({ x: ox + sd.u[0] * c, z: oz + sd.u[1] * c, nx: sd.nrm[0], nz: sd.nrm[1], w: b - a });
        }
      }
      // מחיצות זכוכית פנימיות: {side, a, b, y0, y1} — רואים דרכן, לא עוברים
      for (const w of R.glass || []) {
        const sd = SIDE[w.side], [ox, oz] = sd.o(R), a = w.a, b = w.b, y0 = num(w.y0, 0.95), y1 = num(w.y1, 2.3);
        const cx = ox + sd.u[0] * (a + b) / 2, cz = oz + sd.u[1] * (a + b) / 2;
        const G = { glass: true, x: cx, z: cz, w: b - a, rooms: [R.id], y0, y1, axis: w.side === 'n' || w.side === 's' ? 'x' : 'z' };
        R.cuts[w.side].push({ a, b, y0, y1, glass: true });
        for (const Q of S.rooms) { if (Q === R) continue; const s2 = { n: 's', s: 'n', w: 'e', e: 'w' }[w.side], d2 = SIDE[s2], [px, pz] = d2.o(Q); if (Math.abs((cx - px) * d2.nrm[0] + (cz - pz) * d2.nrm[1]) > 0.06) continue; const u = (cx - px) * d2.u[0] + (cz - pz) * d2.u[1]; if (u < 0 || u > d2.len(Q)) continue; Q.cuts[s2].push({ a: Math.max(0, u - (b - a) / 2), b: Math.min(d2.len(Q), u + (b - a) / 2), y0, y1, glass: true, other: true }); G.rooms.push(Q.id); }
        (S.panes || (S.panes = [])).push(G);
      }
      // מנורות: 'grid' (פאנלים), 'strip' (פסים), 'spot' (עגולות), 'none', או רשימה [{x,z,w,d,power,range,round}]
      const L = R.lamps == null ? 'grid' : R.lamps, w = R.x1 - R.x0, d = R.z1 - R.z0;
      if (Array.isArray(L)) R.lampList = L.map((l) => ({ w: 1.2, d: 0.3, power: 1, ...l }));
      else if (L !== 'none') {
        const step = L === 'spot' ? 1.9 : R.lampStep || 2.8, nx = Math.max(1, Math.round(w / step)), nz = Math.max(1, Math.round(d / step));
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = R.x0 + (w * (i + 0.5)) / nx, z = R.z0 + (d * (j + 0.5)) / nz; R.lampList.push(L === 'spot' ? { x, z, w: 0.22, d: 0.22, round: true, power: 0.8, range: 2.2 } : L === 'strip' ? (w > d ? { x, z, w: Math.min(1.9, (w / nx) * 0.8), d: 0.14, power: 1 } : { x, z, w: 0.14, d: Math.min(1.9, (d / nz) * 0.8), power: 1 }) : { x, z, w: 0.6, d: 0.6, power: 1 }); }
      }
    }
    S.x0 = Math.min(...S.rooms.map((r) => r.x0)); S.x1 = Math.max(...S.rooms.map((r) => r.x1)); S.z0 = Math.min(...S.rooms.map((r) => r.z0)); S.z1 = Math.max(...S.rooms.map((r) => r.z1));
    S.byId = new Map(S.rooms.map((r) => [r.id, r]));
    return S;
  });
  const rooms = new Map(); for (const S of storeys) for (const R of S.rooms) rooms.set(R.id, R);
  return { ...plan, storeys, roomOf: rooms };
}

/** בניית קומה. pause() — הפסקה קצרה (בנייה מדורגת). מחזיר {main (RoomGeo.build), light, signs…, colliders} */
export async function buildStorey(B, S, signs, pause) {
  const G = new RoomGeo(24000), glass = [];
  const col = { segs: [], boxes: [] };
  S.shadows = []; S.leaves = []; S.glassLeaves = []; S.panes = S.panes || []; S.screens = S.screens || [];
  const K = createKit(B, S, G, glass, col, signs);
  for (const R of S.rooms) {
    G.room(R.id); G.at(0, 0, 0, 0);
    shell(R, S, G, glass, col);
    if (pause) await pause();
  }
  for (const D of S.doors) { G.room('#' + D.rooms.join('|')); /* המשקוף נראה משני הצדדים */ doorFrame(D, S, G, K); }
  // מאחורי דלת החוצה: רצפת כניסה והעיר (השיידר של החלון), כדי שלא רואים "כלום" כשהיא נפתחת
  for (const D of S.doors) if (D.rooms.length === 1 && D.kind !== 'window') {
    const R = S.byId.get(D.rooms[0]), mid = D.axis === 'x' ? R.z0 + R.z1 < 2 * D.z : R.x0 + R.x1 < 2 * D.x, s = mid ? 1 : -1, ox = D.axis === 'x' ? 0 : s, oz = D.axis === 'x' ? s : 0; D.out = [ox, oz]; if (D.porch === false) continue; // מעבר לדלת רואים את העולם עצמו (אונייה)
    G.room(R.id); G.at(D.x, D.z, Math.atan2(-ox, oz), 0); // ‎+z המקומי = החוצה
    G.flat(-D.w / 2 - 0.4, 0, D.w / 2 + 0.4, 2.2, -0.01, m('concrete', '#a9aba6'), true); G.plane(0, -0.6, 2.2, D.w + 9, D.h + 3, WIN); for (const q of [-1, 1]) { const x = q * (D.w / 2 + 0.4); G.quad(q < 0 ? [x, -0.02, 2.2] : [x, -0.02, 0], q < 0 ? [x, -0.02, 0] : [x, -0.02, 2.2], q < 0 ? [x, D.h + 0.4, 0] : [x, D.h + 0.4, 2.2], q < 0 ? [x, D.h + 0.4, 2.2] : [x, D.h + 0.4, 0], [-q, 0, 0], m('concrete', '#c9c4b8'), [[0, 0], [2.2, 0], [2.2, D.h], [0, D.h]], 0.9); }
    G.quad([-D.w / 2 - 0.4, D.h + 0.35, 0], [D.w / 2 + 0.4, D.h + 0.35, 0], [D.w / 2 + 0.4, D.h + 0.35, 2.2], [-D.w / 2 - 0.4, D.h + 0.35, 2.2], [0, -1, 0], m('flat', '#e9e6de'), [[0, 0], [D.w, 0], [D.w, 2], [0, 2]], 0.9); G.at(0, 0, 0, 0);
  }
  for (const q of S.stairs) { stairs(q, S, G, col); }
  // הריהוט של כל חדר
  const F = B.furnish || {};
  for (const R of S.rooms) {
    const f = F[R.id] || R.furnish;
    K._room(R);
    if (typeof f === 'function') { try { f(K, R); } catch (e) { console.warn('[rooms] ריהוט ' + B.id + '/' + R.id + ':', e); } }
    if (pause) await pause();
  }
  G.at(0, 0, 0, 0);
  const light = (S.light = await bakeStorey(S, pause)); // S.light — (63) מבנה יכול לעמעם אזור בזמן ריצה (כיבוי שורות בארכיון)
  if (pause) await pause();
  const main = G.build(S.rooms); if (pause) await pause();
  return { main, light, glass, col, K };
}

function shell(R, S, G, glass, col) {
  const h = R.h, x0 = R.x0, x1 = R.x1, z0 = R.z0, z1 = R.z1;
  // רצפה ותקרה (עם חורים למדרגות)
  const holes = R.floorHole ? [R.floorHole] : [], ch = R.ceilHole ? [R.ceilHole] : [];
  for (const [a, b, c, d] of cutRect([x0, z0, x1, z1], holes)) if (R.floor) G.flat(a, b, c, d, 0, R.floor, true);
  if (R.ceil) for (const [a, b, c, d] of cutRect([x0, z0, x1, z1], ch)) G.flat(a, b, c, d, h, R.ceil, false, 0.96);
  if (R.rugAt) for (const q of [].concat(R.rugAt)) G.flat(q.r[0], q.r[1], q.r[2], q.r[3], 0.012, q.m || m('rug', '#ffffff'), true);
  // המנורות
  for (const l of R.lampList) {
    if (l.hide || !R.ceil) continue;
    const y = num(l.y, h), mt = m('flat', l.color || '#fff4dd', { glow: 1, kind: KIND.lamp });
    if (l.round) { G.cyl(l.x, y - 0.035, l.z, l.w / 2, l.w / 2, 0.035, mt, 10, { bottom: true, noTop: true }); }
    else { G.box(l.x, y - 0.05, l.z, l.w + 0.06, 0.05, l.d + 0.06, m('flat', '#c9ccce'), { noTop: true, ao: 0.9 }); G.flat(l.x - l.w / 2, l.z - l.d / 2, l.x + l.w / 2, l.z + l.d / 2, y - 0.052, mt, false); }
    if (y < h - 0.1) { const c = m('metal', '#3a3f44'); G.rod([l.x - (l.w > l.d ? l.w * 0.35 : 0), y, l.z - (l.d > l.w ? l.d * 0.35 : 0)], [l.x - (l.w > l.d ? l.w * 0.35 : 0), h, l.z - (l.d > l.w ? l.d * 0.35 : 0)], 0.008, c, 4); if (l.w !== l.d) G.rod([l.x + (l.w > l.d ? l.w * 0.35 : 0), y, l.z + (l.d > l.w ? l.d * 0.35 : 0)], [l.x + (l.w > l.d ? l.w * 0.35 : 0), h, l.z + (l.d > l.w ? l.d * 0.35 : 0)], 0.008, c, 4); }
  }
  // ארבעת הקירות: פסים אנכיים בין הפתחים
  for (const side of ['n', 's', 'w', 'e']) {
    const sd = SIDE[side], L = sd.len(R), [ox, oz] = sd.o(R), cuts = R.cuts[side].slice().sort((a, b) => a.a - b.a);
    if (R.noWall && R.noWall.includes(side)) continue;
    const wall = (R.walls && R.walls[side]) || R.wall;
    // מערכת הקיר: u לאורך (משמאל לימין במבט מבפנים), הנורמל פנימה
    const px = (u, inn) => ox + sd.u[0] * u + sd.nrm[0] * inn, pz = (u, inn) => oz + sd.u[1] * u + sd.nrm[1] * inn;
    const strip = (a, b, y0, y1, mt, inn = T2, ao = null) => {
      if (b - a < 0.005 || y1 - y0 < 0.005) return;
      const A = Math.max(a, R.openSides[prev(side)] ? 0 : T2), Bb = Math.min(b, L - (R.openSides[next(side)] ? 0 : T2)); if (Bb - A < 0.005) return;
      G.quad([px(A, inn), y0, pz(A, inn)], [px(Bb, inn), y0, pz(Bb, inn)], [px(Bb, inn), y1, pz(Bb, inn)], [px(A, inn), y1, pz(A, inn)], [sd.nrm[0], 0, sd.nrm[1]], mt, [[A, y0], [Bb, y0], [Bb, y1], [A, y1]], ao || 1);
    };
    const solid = (a, b, y0, y1) => {
      if (y1 <= y0) return;
      const dh = R.dado ? R.dadoH || 1.05 : 0;
      if (dh && y0 < dh) strip(a, b, y0, Math.min(dh, y1), R.dado);
      const t = Math.max(y0, dh), up = h - 0.35;
      if (y1 > t) { if (y1 > up && t < up) { strip(a, b, t, up, wall); strip(a, b, up, y1, wall, T2, [1, 1, 0.8, 0.8]); } else strip(a, b, t, y1, wall); }
      if (y0 < 0.01 && R.base) { strip(a, b, 0, 0.11, R.base, T2 + 0.018); ledge(a, b, 0.11, T2, T2 + 0.018, R.base); }
      if (dh && R.rail && y0 < dh && y1 > dh) { strip(a, b, dh - 0.12, dh + 0.02, R.rail, T2 + 0.045); ledge(a, b, dh + 0.02, T2, T2 + 0.045, R.rail); }
    };
    const ledge = (a, b, y, i0, i1, mt) => { const A = Math.max(a, T2), Bb = Math.min(b, L - T2); if (Bb - A < 0.01) return; G.quad([px(A, i1), y, pz(A, i1)], [px(Bb, i1), y, pz(Bb, i1)], [px(Bb, i0), y, pz(Bb, i0)], [px(A, i0), y, pz(A, i0)], [0, 1, 0], mt, [[A, 0], [Bb, 0], [Bb, 0.05], [A, 0.05]], 1, 1.05); };
    let u = 0;
    for (const c of cuts) {
      if (c.a > u) { solid(u, c.a, 0, h); addSeg(col, ox, oz, sd, u, c.a, S); }
      if (c.y1 < h) solid(c.a, c.b, c.y1, h);
      if (c.y0 > 0) { solid(c.a, c.b, 0, c.y0); addSeg(col, ox, oz, sd, c.a, c.b, S); }
      if (c.win) { windowPane(G, R, sd, ox, oz, c, h); (S.wins || (S.wins = [])).push({ x: ox + sd.u[0] * (c.a + c.b) / 2 + sd.nrm[0] * -0.03, z: oz + sd.u[1] * (c.a + c.b) / 2 + sd.nrm[1] * -0.03, y: c.y0, w: c.b - c.a, h: c.y1 - c.y0, out: [-sd.nrm[0], -sd.nrm[1]], room: R.id }); }
      if (c.glass && !c.other) glassPane(G, glass, R, sd, ox, oz, c, col, S);
      u = Math.max(u, c.b);
    }
    if (u < L) { solid(u, L, 0, h); addSeg(col, ox, oz, sd, u, L, S); }
  }
}
const prev = (s) => ({ n: 'w', e: 'n', s: 'e', w: 's' })[s], next = (s) => ({ n: 'e', e: 's', s: 'w', w: 'n' })[s];
function addSeg(col, ox, oz, sd, a, b, S) { if (b - a < 0.02) return; col.segs.push([ox + sd.u[0] * a, oz + sd.u[1] * a, ox + sd.u[0] * b, oz + sd.u[1] * b, T2]); void S; }
function cutRect(r, holes) {
  let out = [r];
  for (const h of holes) { const nx = []; for (const q of out) { const [a, b, c, d] = q, [e, f, g, i] = [Math.max(a, h[0]), Math.max(b, h[1]), Math.min(c, h[2]), Math.min(d, h[3])]; if (e >= g || f >= i) { nx.push(q); continue; } if (f > b) nx.push([a, b, c, f]); if (i < d) nx.push([a, i, c, d]); if (e > a) nx.push([a, f, e, i]); if (g < c) nx.push([g, f, c, i]); } out = nx; }
  return out;
}
// חלון החוצה: נישה, מסגרת, אדן, וזגוגית שמציירת את העיר (השיידר) לפי שעת המשחק
const FR = m('flat', '#e8e6df'), FRD = m('metal', '#4b5259'), SILL = m('marble', '#e9e5db'), WIN = m('flat', '#ffffff', { kind: KIND.window });
function windowPane(G, R, sd, ox, oz, c, h) {
  const cx = ox + sd.u[0] * (c.a + c.b) / 2, cz = oz + sd.u[1] * (c.a + c.b) / 2, w = c.b - c.a, H = c.y1 - c.y0, y = c.y0;
  G.at(cx, cz, sd.yaw + Math.PI, 0); // הפנים של הנישה אל החדר: ‎-z המקומי = פנימה
  G.at(cx, cz, Math.atan2(sd.nrm[0], -sd.nrm[1]), 0);
  G.plane(0, y, 0.05, w, H, WIN);
  const f = R.frameDark ? FRD : FR;
  for (const s of [-1, 1]) G.box(s * (w / 2 - 0.035), y, -0.02, 0.07, H, 0.16, f, { noTop: true, ao: 1 });
  G.box(0, y + H - 0.07, -0.02, w, 0.07, 0.16, f, { bottom: true, ao: 1 });
  G.box(0, y - 0.03, -0.1, w + 0.16, 0.05, 0.26, SILL, { bottom: true, ao: 1 });
  // כנפיים אנכיות בלבד, אף פעם לא פס אנכי יחיד ובלי פס רוחב: יחד הם נראים כמו צלב (בקשת הבעלים)
  let n = Math.max(0, Math.round(w / 1.3) - 1); if (n === 1) n = 2; for (let i = 1; i <= n; i++) G.box(-w / 2 + (w * i) / (n + 1), y, 0.02, 0.05, H, 0.06, f, { noTop: true, ao: 1 });
  if (c.blinds) { const bl = m('slats', '#e3ddd0'); G.box(0, y + H - 0.55, -0.02, w - 0.14, 0.5, 0.03, bl, { bottom: true, ao: 1 }); }
  G.at(0, 0, 0, 0); void h;
}
function glassPane(G, glass, R, sd, ox, oz, c, col, S) {
  const cx = ox + sd.u[0] * (c.a + c.b) / 2, cz = oz + sd.u[1] * (c.a + c.b) / 2, w = c.b - c.a, H = c.y1 - c.y0, yaw = Math.atan2(sd.nrm[0], -sd.nrm[1]);
  G.at(cx, cz, yaw, 0);
  const n = Math.max(1, Math.round(w / 1.6));
  for (let i = 0; i <= n; i++) G.box(-w / 2 + (w * i) / n, c.y0, 0, 0.05, H, 0.1, FRD, { noTop: true, ao: 1 });
  G.box(0, c.y1 - 0.05, 0, w, 0.05, 0.1, FRD, { bottom: true, ao: 1 }); G.box(0, c.y0, 0, w, 0.04, 0.2, FRD, { ao: 1 });
  G.at(0, 0, 0, 0);
  glass.push({ x: cx, z: cz, y: c.y0, w, h: H, yaw, rooms: [R.id] });
  addSeg(col, ox, oz, sd, c.a, c.b, S); void S;
}
function doorFrame(D, S, G, K) {
  const yaw = D.axis === 'x' ? 0 : Math.PI / 2, w = D.w, h = D.h;
  if (D.kind === 'open' && !D.frame) { D.leaf = null; return; }
  G.at(D.x, D.z, yaw, 0);
  const f = D.frameM || (D.kind === 'slide' || D.kind === 'glass' ? FRD : m('veneer', D.frameColor || '#7b5436'));
  for (const s of [-1, 1]) G.box(s * (w / 2 + 0.02), 0, 0, 0.1, h + 0.06, 0.24, f, { ao: 0.9 });
  G.box(0, h - 0.02, 0, w, 0.08, 0.24, f, { bottom: true, ao: 0.95 });
  G.at(0, 0, 0, 0);
  // הכנפיים (נעות) — kit_run.js
  const base = { x: D.x, z: D.z, yaw, w, h: h - 0.03, D };
  if (D.kind === 'slide' || D.kind === 'glass') S.glassLeaves.push(base); else if (D.kind === 'swing' || D.kind === 'double') S.leaves.push(base);
  if (D.sign) { for (const s of [1, -1]) { const nx = D.axis === 'x' ? 0 : s, nz = D.axis === 'x' ? s : 0; K.signs.add({ text: D.sign, storey: S.i, x: D.x + nx * 0.13, z: D.z + nz * 0.13, y: h + 0.1, w: Math.min(1.9, 0.3 + String(D.sign).length * 0.12), h: 0.24, yaw: Math.atan2(nx, -nz), bg: D.signBg || '#1f3f6b', fg: '#ffffff', room: D.rooms[0] }); } }
}
// גרם מדרגות ישר: q = {r: [x0,z0,x1,z1], dir: 'n'|'s'|'w'|'e' (לאן עולים), y1 — גובה העלייה, room}
// גרם מעוגל: arc = {x, z, r0, r1, a0, a1} — מרכז, רדיוסים, וזוויות מהתחתית לראש (כמו yaw: 0 = ‎-z, ‏PI/2 = ‎+x); land — כמה רדיאנים של משטח ישר בראש
function arcStairs(q, S, G, col) {
  G.room(q.room || S.rooms[0].id); G.at(0, 0, 0, 0);
  const A = q.arc, H = q.rise, n = Math.round(H / 0.172), da = (A.a1 - A.a0) / n, dir = Math.sign(da), P = (a, r) => [A.x + Math.sin(a) * r, A.z - Math.cos(a) * r];
  const M = { step: m('marble', '#f1ebdf'), rise: m('marble', '#d9cdb6'), run: m('carpet', '#1d3f6e'), side: m('veneer', '#7a4a2a', { gloss: 0.5 }), rail: m('metal', '#d9b25a', { gloss: 0.9 }), ...q.m }, face = (a, b, c, d, nn, mt, uv, ao = 1) => (dir > 0 ? G.quad(a, b, c, d, nn, mt, uv, ao) : G.quad(b, a, d, c, nn, mt, [uv[1], uv[0], uv[3], uv[2]], ao));
  const at3 = (a, r, y) => { const p = P(a, r); return [p[0], y, p[1]]; }, sub = 2;
  for (let i = 0; i < n; i++) {
    const a = A.a0 + da * i, b = a + da, y0 = (H * i) / n, y1 = (H * (i + 1)) / n, w = A.r1 - A.r0, t = [-Math.cos(a) * dir, 0, -Math.sin(a) * dir];
    face(at3(a, A.r1, y0), at3(a, A.r0, y0), at3(a, A.r0, y1), at3(a, A.r1, y1), t, M.rise, [[0, 0], [w, 0], [w, 0.17], [0, 0.17]]);
    const rows = [[A.r0, A.r0 + w * 0.18, M.step, 0], [A.r0 + w * 0.18, A.r1 - w * 0.18, M.run, 0.008], [A.r1 - w * 0.18, A.r1, M.step, 0]];
    face(at3(a, A.r1 - w * 0.18, y0 + 0.004), at3(a, A.r0 + w * 0.18, y0 + 0.004), at3(a, A.r0 + w * 0.18, y1 + 0.008), at3(a, A.r1 - w * 0.18, y1 + 0.008), t, M.run, [[0, 0], [w, 0], [w, 0.17], [0, 0.17]]);
    for (const [r0, r1, mt, e] of rows) face(at3(a - da * 0.05, r1, y1 + e), at3(a - da * 0.05, r0, y1 + e), at3(b, r0, y1 + e), at3(b, r1, y1 + e), [0, 1, 0], mt, [[r1, 0], [r0, 0], [r0, 0.4], [r1, 0.4]]);
    // הצדדים והבטן: לוח עץ שמטפס עם המדרגות
    for (let k = 0; k < sub; k++) {
      const u = a + (da * k) / sub, v = a + (da * (k + 1)) / sub, yu = y0 + (H / n) * (k / sub), yv = y0 + (H / n) * ((k + 1) / sub), lo = 0.34;
      for (const [r, s] of [[A.r1 + 0.03, 1], [A.r0 - 0.03, -1]]) { const nn = [Math.sin(u) * s, 0, -Math.cos(u) * s], q4 = [at3(u, r, Math.max(0, yu - lo)), at3(v, r, Math.max(0, yv - lo)), at3(v, r, yv + 0.24), at3(u, r, yu + 0.24)], L = Math.abs(da / sub) * r, uv = [[0, 0], [L, 0], [L, 0.55], [0, 0.55]]; if (s * dir > 0) G.quad(q4[1], q4[0], q4[3], q4[2], nn, M.side, uv, 0.95); else G.quad(q4[0], q4[1], q4[2], q4[3], nn, M.side, uv, 0.95); }
      if (yu > lo) { const y = yu - lo, z = yv - lo; face(at3(u, A.r0, y), at3(u, A.r1, y), at3(v, A.r1, z), at3(v, A.r0, z), [0, -1, 0], m('plaster', '#f6efe0'), [[0, 0], [w, 0], [w, 0.4], [0, 0.4]], 0.85); }
    }
  }
  const e = A.a1 + dir * (A.land || 0), Y = (a) => Math.min(H, (H * (a - A.a0)) / (A.a1 - A.a0)); // המשטח שבראש
  if (A.land) for (let k = 0; k < 2; k++) { const a = A.a1 + (dir * A.land * k) / 2, b = A.a1 + (dir * A.land * (k + 1)) / 2; face(at3(a, A.r1, H), at3(a, A.r0, H), at3(b, A.r0, H), at3(b, A.r1, H), [0, 1, 0], M.step, [[0, 0], [2, 0], [2, 0.4], [0, 0.4]]); face(at3(a, A.r0, H - 0.34), at3(a, A.r1, H - 0.34), at3(b, A.r1, H - 0.34), at3(b, A.r0, H - 0.34), [0, -1, 0], m('plaster', '#f6efe0'), [[0, 0], [2, 0], [2, 0.4], [0, 0.4]], 0.85); }
  const N = Math.max(10, Math.ceil(Math.abs(e - A.a0) / 0.13));
  for (const r of [A.r0 + 0.03, A.r1 - 0.03]) for (let i = 0; i < N; i++) {
    const a = A.a0 + ((e - A.a0) * i) / N, b = A.a0 + ((e - A.a0) * (i + 1)) / N, p = P(a, r), v = P(b, r), ya = Y(a), yb = Y(b), up = i === 0 ? 0 : 0.1;
    G.rod([p[0], ya + 1.0 + up, p[1]], [v[0], yb + 1.1, v[1]], 0.036, m('veneer', '#6b3f22', { gloss: 0.6 }), 7); G.rod([p[0], ya + 0.3, p[1]], [v[0], yb + 0.3, v[1]], 0.014, M.rail, 5); G.rod([p[0], ya + 0.92, p[1]], [v[0], yb + 0.98, v[1]], 0.01, M.rail, 4);
    G.rod([p[0], ya, p[1]], [p[0], ya + 1.05, p[1]], i ? 0.013 : 0.05, M.rail, i ? 5 : 10); const c = [(p[0] + v[0]) / 2, (p[1] + v[1]) / 2], yc = (ya + yb) / 2; G.rod([c[0], yc + 0.3, c[1]], [c[0], yc + 0.95, c[1]], 0.009, M.rail, 4); if (!i) G.ball(p[0], 1.16, p[1], 0.085, 0.085, 0.085, M.rail, 12, 8);
    col.segs.push([p[0], p[1], v[0], v[1], 0.03, q]); // מעקה: חוסם רק כשעומדים בגובה המדרגות (kit_walk.js)
  }
}
function stairs(q, S, G, col) {
  if (q.arc) { arcStairs(q, S, G, col); return; }
  G.room(q.room || S.rooms[0].id); G.at(0, 0, 0, 0);
  const [x0, z0, x1, z1] = q.r, H = q.rise, along = q.dir === 'n' || q.dir === 's' ? z1 - z0 : x1 - x0, n = Math.round(H / 0.175), run = along / n, st = m('concrete', '#c9c6be'), ed = m('flat', '#39424c'), rl = m('metal', '#c4ccd2', { gloss: 0.6 });
  for (let i = 0; i < n; i++) {
    const y = (H * i) / n, k = (i + 0.5) * run;
    const cx = q.dir === 'e' ? x0 + k : q.dir === 'w' ? x1 - k : (x0 + x1) / 2, cz = q.dir === 's' ? z0 + k : q.dir === 'n' ? z1 - k : (z0 + z1) / 2;
    const w = q.dir === 'n' || q.dir === 's' ? x1 - x0 : run + 0.02, d = q.dir === 'n' || q.dir === 's' ? run + 0.02 : z1 - z0;
    G.box(cx, y, cz, w, H / n, d, st, { ao: 0.85, bottom: true }); void ed;
  }
  const end = (t, side) => { const s = side ? 1 : 0; return q.dir === 'n' ? [s ? x1 : x0, z1 - along * t] : q.dir === 's' ? [s ? x1 : x0, z0 + along * t] : q.dir === 'e' ? [x0 + along * t, s ? z1 : z0] : [x1 - along * t, s ? z1 : z0]; };
  for (const s of [0, 1]) {
    const a = end(0, s), b = end(1, s); G.rod([a[0], 0.95, a[1]], [b[0], H + 0.95, b[1]], 0.028, rl, 6);
    for (let i = 0; i <= 8; i++) { const p = end(i / 8, s); G.rod([p[0], (H * i) / 8, p[1]], [p[0], (H * i) / 8 + 0.95, p[1]], 0.014, rl, 4); }
    col.segs.push([a[0], a[1], b[0], b[1], 0.03]);
  }
}

// ---------- K — מה שהקובץ של המבנה מקבל כשהוא מרהט חדר ----------
function createKit(B, S, G, glass, col, signs) {
  const K = {
    B, S, G, m, FACE, signs, room: null, R: null,
    _room(R) { K.R = R; K.room = R.id; G.room(R.id); G.at(0, 0, 0, 0); },
    /** מקום לאורך קיר: side, u — מ' מהפינה השמאלית במבט מבפנים, out — מרחק מהקיר → {x, z, yaw} (הפנים אל החדר) */
    wall(side, u, out = 0) { const sd = SIDE[side], [ox, oz] = sd.o(K.R), q = T2 + out, L = sd.len(K.R); if (u < 0) u += L; return { x: ox + sd.u[0] * u + sd.nrm[0] * q, z: oz + sd.u[1] * u + sd.nrm[1] * q, yaw: Math.atan2(sd.nrm[0], -sd.nrm[1]), len: L }; },
    /** התנגשות + צל מגע לרהיט: מידות w×d סביב (x,z) בכיוון yaw; h — גובה (גבוה מ-1.5 מ' חוסם גם את המצלמה) */
    solid(x, z, w, d, yaw = 0, h = 1, o = {}) { if (!o.noCol) col.boxes.push({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), top: h }); if (!o.noShadow) S.shadows.push({ x, z, w, d, yaw, a: o.a }); },
    /** קו שעוצר (מעקה, שפה של חלל): t — חצי עובי; דק מ-0.05 לא עוצר את המצלמה */
    seg(x0, z0, x1, z1, t = 0.03) { col.segs.push([x0, z0, x1, z1, t]); },
    shadow(x, z, w, d, yaw = 0, a = 0.5) { S.shadows.push({ x, z, w, d, yaw, a }); },
    /** שלט / פוסטר: מרכז (x,z), תחתית y, גודל, כיוון הפנים yaw. text או draw(g, w, h) */
    sign(o) { signs.add({ storey: S.i, room: K.room, ...o }); },
    /** מסך חי: draw(g, w, h, t, R) מצויר fps פעמים בשנייה כשרואים אותו */
    screen(o) { const q = { storey: S.i, room: K.room, px: 512, fps: 1, ...o }; S.screens.push(q); return q; },
    /** זכוכית עומדת (ויטרינה, מחיצה): מרכז, תחתית y, w×h, yaw */
    glass(x, y, z, w, h, yaw = 0) { glass.push({ x, z, y, w, h, yaw, rooms: [K.room] }); },
  };
  furnish(K);
  return K;
}
export { createSigns, THREE };
