// הבית החי (r8-homelife) — מה שמצויר בפנים ומשתנה: השולחן (יום חול / ערב שבת), הנרות, הקומקום והמחבת, קרש החיתוך, דלת המקרר, והבלגן הקטן
// של אמצע השבוע. הרשת הגדולה של הבית נבנית פעם אחת (house8/interior8.js, ב-Worker); כאן רק חפצים קטנים באותו חומר, לכל קומה לחוד.
import * as THREE from 'three';
import { K } from '../geom.js';
import { S, mix, mul } from '../inside.js';
import * as Pr from '../props.js';
import * as Kp from '../house8/keep8.js';
import * as D from './dishes.js';
import { ING } from '../../../shared/pantry.js';

const TABLE = /^table/;
/** יום חול / שישי מהבוקר (הבית מסודר והשולחן ערוך) / סמוך לשקיעה (הנרות דולקים). השעון עצמו לא נכנס לשבת (core/clock.js) */
export function shabbatStage(day, tod) {
  const d = (((Math.floor(day || 1) - 1) % 7) + 7) % 7;
  return d === 5 ? (tod >= 17 ? 'lit' : tod >= 10 ? 'set' : 'week') : d === 6 && tod < 19.5 ? 'lit' : 'week';
}
const at = (B, s, fn, dy = 0) => { B.at(s.x, s.y + dy, s.z, s.ry); fn(); B.pop(); };
const b0 = (B, w, h, d, x, y0, z, c, k, ry = 0) => B.box(w, h, d, x, y0 + h / 2, z, c, k, ry, { bottom: true });

// הלהבות של הפמוטים (אותם מקומות כמו props.js · shabbat): [x, y, z] במערכת של השולחן
function flames(s, t) {
  const sm = s.w < 1, tx = sm ? -0.14 : -s.w * 0.12, cz = sm ? -s.d * 0.22 : 0, y = 0.752 + 0.011, out = [];
  const top = (h) => h * 0.74 + h * 0.5; for (const q of [-1, 1]) out.push([tx + q * 0.075, y + 0.01 + top(t >= 6 ? 0.3 : 0.22), cz]); if (t >= 7) for (const q of [-1, 1]) out.push([tx + q * 0.21, y + top(0.24), cz]);
  return out;
}
function weekTable(B, s, t, seed, plain) { // יום חול: מפית אורך, קערת פירות, מלחייה ומפיות מול הכיסאות
  const y = 0.752, sm = s.w < 1, acc = [0x6f8fae, 0x6b8f5e, 0xc8653a, 0xd9a441][seed % 4];
  b0(B, sm ? 0.26 : s.w * 0.72, 0.003, sm ? 0.26 : 0.3, 0, y, sm ? -s.d * 0.18 : 0, mix(acc, 0xf8f4ea, 0.45), K.fabric);
  if (plain) return; // באמצע משימה: השולחן פנוי לסצנה
  const fx = sm ? -0.1 : -s.w * 0.1; if (!s.keep.glasses || !sm) Pr.fruitBowl(B, fx, y + 0.003, sm ? -s.d * 0.2 : 0, sm ? 0.62 : 0.85, 0x9a6a3c);
  for (const [dx, c] of [[0, 0xf6f4ee], [0.05, 0x3a3f42]]) { const px = (sm ? 0.12 : s.w * 0.12) + dx, pz = sm ? -s.d * 0.2 : 0.04; B.lathe(px, y + 0.003, pz, [[0.017, 0], [0.019, 0.05], [0.012, 0.062]], 9, c, S.carpaint); B.lathe(px, y + 0.065, pz, [[0.013, 0], [0.011, 0.012], [0, 0.013]], 9, Pr.SILVER, K.metal); }
  if (!sm && !s.keep.plates) { const n = Math.max(1, Math.round(s.w / 0.75)); for (const q of [-1, 1]) for (let i = 0; i < n; i++) b0(B, 0.38, 0.003, 0.26, -s.w / 2 + (s.w * (i + 0.5)) / n, y, q * (s.d / 2 - 0.18), i % 2 ? mix(acc, 0xf8f4ea, 0.25) : mix(acc, 0xf8f4ea, 0.6), K.fabric); }
}
function mess(B, L) { // אמצע השבוע: עיתון פתוח וכוס על השולחן הקטן, שמיכה על הספה, שלט ומכונית קטנה על השטיח
  const c = L.find((s) => s.k === 'coffee'), so = L.find((s) => /^sofa/.test(s.k)), rg = L.find((s) => s.k === 'rug' && s.room === 'living');
  if (c) at(B, c, () => { const y = c.h, w = Math.min(0.17, c.w * 0.24); for (const q of [-1, 1]) { B.at(c.w * 0.02 + q * w * 0.5, y, c.d * 0.12, 0); B.tilt(0, 0.006, 0, q * 0.06, 'z'); b0(B, w, 0.004, 0.24, 0, 0, 0, 0xf1ede2, S.card); for (let i = 0; i < 4; i++) b0(B, w * 0.78, 0.0012, 0.012, 0, 0.004, -0.085 + i * 0.05, 0x8a8f94, S.card); b0(B, w * 0.5, 0.0012, 0.05, q * 0.015, 0.0042, 0.08, 0x9ab0be, S.card); B.pop(); B.pop(); } });
  if (so) at(B, so, () => { B.soft(0.55, 0.035, 0.5, so.w * 0.22, 0.43, 0.06, 0xc98f4a, K.fabric, 0.016, 0.01); B.soft(0.56, 0.4, 0.05, so.w * 0.22, 0.06, so.d / 2 + 0.012, 0xb97f3e, K.fabric, 0.02); for (let i = 0; i < 4; i++) b0(B, 0.565, 0.03, 0.004, so.w * 0.22, 0.12 + i * 0.09, so.d / 2 + 0.039, i % 2 ? 0xf1e2c4 : 0x7a3b22, K.fabric); });
  if (rg) at(B, rg, () => { Pr.toyCar(B, rg.w * 0.3, 0.012, rg.d * 0.24, 0.7, 0xc8312b, 1.1); Pr.toyBall(B, -rg.w * 0.34, 0.012, rg.d * 0.28, 0.09); });
}
function tidy(B, L, t) { // לכבוד שבת: פרחים בסלון, וסירים מכוסים על מגבת ליד הכיריים
  const c = L.find((s) => s.k === 'coffee'), p = L.find((s) => s.prep && s.w > 0.6), rg = L.find((s) => s.k === 'rug' && s.room === 'living');
  if (c) at(B, c, () => { if (!c.keep.vase) Pr.flowers(B, -c.w * 0.04, c.h, -c.d * 0.16, 1.5, 0xf4e6d0, 5); Pr.goblet(B, c.w * 0.1, c.h, c.d * 0.2, t >= 8 ? Pr.GOLD : Pr.SILVER, 0.9); });
  if (rg && !c) at(B, rg, () => Pr.flowers(B, 0, 0.012, 0, 1.4, 0xf4e6d0, 5));
  if (p) at(B, p, () => { b0(B, 0.42, 0.006, 0.28, 0.02, p.h, 0.04, 0xf4efe2, K.fabric); Pr.pot(B, -0.08, p.h + 0.006, 0.03, 0.09, 0.12, 0xb5342a, true, S.carpaint); Pr.pot(B, 0.13, p.h + 0.006, 0.05, 0.08, 0.1, 0xc3c9cc); });
}

export function createRoom(I, group) {
  const root = new THREE.Group(); root.name = 'home-life'; group.add(root);
  const F = Array.from({ length: I.nf }, (_, f) => { const g = new THREE.Group(); g.name = 'home-life-f' + f; root.add(g); return g; });
  const L = I.spots || [], t = I.t || 1, stove = L.find((s) => s.k === 'stove'), prep = L.find((s) => s.prep) || over(L.find((s) => s.k === 'sink')), fridge = L.find((s) => s.k === 'fridge');
  let stage = null, sets = [], fl = [], open = null;
  const byF = (f) => L.filter((s) => s.f === f);
  const add = (f, m) => { F[f].add(m); return m; };
  const P = {}; // החפצים הקבועים של המטבח
  if (stove) {
    P.kettle = add(stove.f, D.mesh((B) => at(B, stove, () => { const h = stove.h + 0.026; if (stove.keep.kettle) Kp.kettle(B, -stove.w / 4, h, 0.11); else Pr.kettle(B, -stove.w / 4, h, 0.11, t >= 7 ? 0xc77f3a : 0xc9ced2); }), 'home-kettle'));
    if (!stove.keep.pots) P.pan = add(stove.f, D.mesh((B) => at(B, stove, () => Pr.pan(B, stove.w / 4, stove.h + 0.026, 0.11, 0.095, -0.4)), 'home-pan', 800));
  }
  if (prep) P.board = add(prep.f, D.mesh((B) => at(B, prep, () => { B.at(boardX(prep, stove), prep.h, 0.1, 0); D.board(B); B.pop(); }), 'home-board', 300));
  if (prep && prep.over) P.board.visible = false; // הקרש שעל הכיור יוצא רק כשמבשלים

  function setStage(s) {
    if (s === stage) return false;
    stage = s; for (const m of sets) D.drop(m); for (const q of fl) { D.drop(q.m); if (q.halo) D.drop(q.halo); } sets = []; fl = [];
    for (let f = 0; f < I.nf; f++) {
      const S0 = byF(f), T = S0.filter((q) => TABLE.test(q.k)), first = f === 0;
      if (T.length || first) sets.push(add(f, D.mesh((B) => {
        T.forEach((q, i) => at(B, q, () => { if (s === 'week' || s === 'plain') weekTable(B, q, t, i + t, s === 'plain'); else Pr.shabbat(B, q.w, q.d, 0.752, t, { plates: !q.keep.plates }); }));
        if (first) { if (s === 'week') mess(B, S0); else if (s !== 'plain') tidy(B, S0, t); }
      }, 'home-tables-f' + f, 12000)));
      if (s === 'lit') for (const q of T) for (const [x, y, z] of flames(q, t)) {
        const c = Math.cos(q.ry), n = Math.sin(q.ry), X = q.x + x * c + z * n, Z = q.z - x * n + z * c;
        const m = add(f, D.mesh((B) => { B.lathe(0, 0, 0, [[0.002, 0], [0.0085, 0.011], [0.0055, 0.026], [0, 0.042]], 7, 0xffa030, S.glow); B.lathe(0, 0.004, 0, [[0.001, 0], [0.004, 0.007], [0, 0.018]], 6, 0xfff3c8, S.glow); }, 'home-flame', 200)); m.position.set(X, q.y + y, Z);
        const halo = add(f, D.puff(0.13, 0.6, [2.9, 1.3, 0.28], 14)); halo.position.set(X, q.y + y + 0.018, Z); fl.push({ m, halo, s: fl.length * 1.7 });
      }
    }
    return true;
  }
  /** המקרר או המזווה נפתחים: מדפים עם מה שיש באמת, והדלת על הציר. have: { ing: {}, dishes: n, ready: n } */
  function openDoor(k, have) {
    closeDoor(true); const s = L.filter((q) => q.k === k).sort((a, b) => a.f - b.f)[0]; if (!s) return false;
    const w = s.w, h = s.h, cold = k === 'fridge', body = cold ? 0xf4f7f9 : 0xc79a62, kk = cold ? S.carpaint : K.wood, dp = 0.17, z0 = s.d / 2 + 0.006;
    const col = cold ? ['milk', 'cheese', 'egg', 'veg', 'chicken', 'fish', 'fruit'] : ['bread', 'pasta', 'rice', 'fruit', 'veg', 'egg'];
    const g = new THREE.Group(); g.name = 'home-fridge-open'; g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry; F[s.f].add(g);
    g.add(D.mesh((B) => {
      b0(B, w - 0.02, h - 0.06, 0.01, 0, 0.04, z0, cold ? 0xe6eef2 : 0xa87a48, kk); for (const q of [-1, 1]) b0(B, 0.025, h - 0.06, dp, q * (w / 2 - 0.0225), 0.04, z0 + dp / 2, body, kk); for (const y of [0.04, h - 0.045]) b0(B, w - 0.02, 0.025, dp, 0, y, z0 + dp / 2, body, kk);
      if (cold) b0(B, w - 0.12, 0.012, 0.03, 0, h - 0.06, z0 + 0.05, 0xf4fbff, S.glow);
      const N = 5, sh = (h - 0.14) / N; let list = []; for (const q of col) for (let i = 0; i < Math.min(2, have.ing[q] || 0); i++) list.push(q);
      for (let r = 0; r < N; r++) {
        const y = 0.075 + r * sh; if (r) b0(B, w - 0.07, 0.01, dp - 0.02, 0, y - 0.01, z0 + dp / 2, cold ? 0xcfe2ea : 0x9a6a3c, kk);
        const row = list.slice((N - 1 - r) * 2, (N - 1 - r) * 2 + 2); row.forEach((q, i) => D.RAW[q](B, (i - (row.length - 1) / 2) * Math.min(0.3, w * 0.42), y, z0 + dp / 2 + 0.01));
      }
      if (cold) for (let i = 0; i < Math.min(2, have.dishes); i++) { B.at((i - 0.5) * 0.26, 0.075 + 0.002, z0 + dp / 2 + 0.02, 0); B.lathe(0, 0, 0, [[0.08, 0], [0.1, 0.05], [0.1, 0.055], [0, 0.07]], 14, i ? 0x3f6fb0 : 0xb5342a, S.carpaint); B.pop(); }
    }, 'home-fridge-in', 6000));
    const leaf = new THREE.Group(); leaf.position.set(-w / 2 + 0.01, 0, z0 + dp); g.add(leaf);
    leaf.add(D.mesh((B) => { b0(B, w - 0.02, h - 0.06, 0.05, w / 2 - 0.01, 0.04, 0.025, cold ? (t >= 5 ? 0xb9c0c5 : 0xf4f2ec) : 0xa0704a, kk); for (let i = 0; i < 3; i++) b0(B, w - 0.14, 0.05, 0.06, w / 2 - 0.01, 0.3 + i * 0.45, -0.03, cold ? 0xcfe2ea : 0x9a6a3c, kk); b0(B, 0.025, 0.4, 0.03, w - 0.08, h * 0.45, 0.065, 0xd5d9dc, K.metal); if (cold) for (let i = 0; i < 4; i++) B.lathe(0.14 + i * 0.11, 0.35, -0.032, [[0.022, 0], [0.022, 0.1], [0.01, 0.13], [0.01, 0.15], [0, 0.15]], 8, [0xc8452f, 0x8fc05a, 0xf0cc2e, 0xf4f1ea][i], S.carpaint); }, 'home-fridge-leaf', 2500));
    open = { g, leaf, k: 0, to: 1, s }; return true;
  }
  function closeDoor(now = false) { if (!open) return; open.to = 0; if (now) { D.drop(open.g); open = null; } }

  function frame(dt, time, cam) {
    if (open) { open.k += Math.sign(open.to - open.k) * Math.min(Math.abs(open.to - open.k), dt * 2.4); const e = open.k * open.k * (3 - 2 * open.k); open.leaf.rotation.y = -1.85 * e; if (!open.to && open.k <= 0) { D.drop(open.g); open = null; } }
    for (const q of fl) { const a = 1 + 0.09 * Math.sin(time * 9 + q.s) + 0.05 * Math.sin(time * 23 + q.s * 3); q.m.scale.set(1, a, 1); q.m.rotation.z = 0.05 * Math.sin(time * 5 + q.s); if (cam) q.halo.quaternion.copy(cam.quaternion); q.halo.scale.setScalar(0.94 + 0.08 * a); }
  }
  return {
    root, floors: F, spots: L, t, stove, prep, fridge, props: P, setStage, stage: () => stage, openDoor, closeDoor, isOpen: () => !!open, frame,
    show(vis) { F.forEach((g, f) => { g.visible = !!vis[f]; }); },
    dispose() { D.drop(root); open = null; sets = []; fl = []; },
    info: () => ({ stage, flames: fl.length, open: open ? open.s.k : null, tris: Math.round((() => { let n = 0; root.traverse((o) => { if (o.geometry) n += o.geometry.attributes.position.count / 3; }); return n; })()) }),
  };
}
const over = (s) => (s ? { ...s, over: true } : null); // מטבח קטן בלי משטח פנוי: קרש שמונח על הכיור הקרוב לכיריים
export const boardX = (p, st) => (p.over ? (st && st.x < p.x ? -1 : 1) * p.w / 4 : p.keep.bread ? 0.17 : p.w > 1 ? 0.03 : 0);
export const ingName = (k) => ING[k] || k;
