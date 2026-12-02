// עזרים משותפים לנהג הבדיקה (drive.mjs) ולצילומי מצלמת הרדיפה (chase.mjs):
//  · בנייה והגשה של dist, פתיחת המשחק ב-Chromium (כמו shots3d.mjs) במצב ?test
//  · רשת הכבישים מ-world.json (ב-node): שרשור קשתות של אותו כביש, הארכה לפני/אחרי (גישה לגשר), מסלול בנתיב הימני
//  · הנהג שרץ בתוך הדף (window.__DB): עוקב אחרי המסלול (pure pursuit) ומחזיק מהירות, עם הפיזיקה האמיתית של vehicles
// הפקודה לרכב: vehicles.setControls לפני כל צעד, וצעד בודד בלי ציור (__TC3D.input.tap של פעולה ריקה).
// סדר המערכות: vehicles.update ואחריו player.update (שכותב setControls מהמקלדת) — לכן מה שנכתב לפני הצעד הוא
// מה שהפיזיקה משתמשת בו באותו צעד, ומה ש-player כותב אחריו נדרס לפני הצעד הבא.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { loadWorld } from '../../src/shared/worldload.js';
import { mkInfo } from '../../src/systems/vehicles/specs.js';
import { derive } from '../../src/systems/vehicles/physics.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const LAUNCH_ARGS = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
export const KMH = 3.6;

// ---------- ארגומנטים ----------
export function argv() {
  const a = process.argv.slice(2);
  return {
    has: (k) => a.includes(k),
    get: (k, d) => { const i = a.indexOf(k); return i >= 0 && i + 1 < a.length ? a[i + 1] : d; },
  };
}

// ---------- בנייה, הגשה, דפדפן ----------
// TC3D_DIST=<dir> — dist קיים אחר (כמו shots3d.mjs), בלי בנייה
export function build(noBuild) {
  if (process.env.TC3D_DIST) return path.resolve(process.env.TC3D_DIST);
  const dist = path.join(ROOT, 'dist');
  if (noBuild && fs.existsSync(path.join(dist, 'index.html'))) return dist;
  const t0 = Date.now();
  execSync('npx vite build', { cwd: ROOT, stdio: 'pipe' });
  console.log(`נבנה dist (${Date.now() - t0} מ"ש)`);
  return dist;
}

export async function openGame({ dist, query, viewport = { width: 900, height: 600 } }) {
  const server = await serve(dist, 0);
  const browser = await chromium.launch({ args: LAUNCH_ARGS });
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.goto(`${server.url}?${query}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  const st = await page.evaluate(() => document.body.dataset.state);
  if (st !== 'ready') throw new Error('המשחק לא עלה: ' + st + ' ' + errors.join(' | '));
  return { page, browser, server, errors, close: async () => { await browser.close(); await server.close(); } };
}

// ---------- נתוני הרכב (מידות הגלגלים ומרכז המסה — מאותו קוד של vehicles) ----------
export function carGeom(type) {
  const info = mkInfo(type);
  if (!info || info.kind === 'boat') throw new Error('סוג רכב לא מוכר: ' + type);
  const ph = derive(info, {});
  const lx = info.d.W / 2 - info.tw / 2 - 0.02 + ((info.ds && info.ds.pt) || 0.3) * 0.02;
  return {
    type: info.id, len: info.len, w: info.w, wb: info.wb, lx, zF: info.zF, zR: info.zR, comY: ph.comY, comZ: ph.comZ,
    maxSteer: ph.maxSteer, steerHi: ph.steerHi,
  };
}

// ---------- רשת הכבישים ----------
export async function loadNet() {
  const world = await loadWorld(async (p) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'world', p), 'utf8')));
  const R = world.roads;
  const nodes = R.nodes, edges = R.edges, classes = R.classes;
  const adj = new Map();
  for (const e of edges) {
    e.L = 0;
    for (let i = 1; i < e.pts.length; i++) e.L += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]);
    for (const n of [e.a, e.b]) { if (!adj.has(n)) adj.set(n, []); if (!adj.get(n).includes(e)) adj.get(n).push(e); }
  }
  return { world, nodes, edges, classes, adj };
}

// כיוון היציאה מצומת n לאורך קשת e (וקטור יחידה, ממוצע על ~12 מ' ראשונים)
function leaveDir(e, n) {
  const pts = e.a === n ? e.pts : e.pts.slice().reverse();
  const p0 = pts[0];
  let k = 1, d = 0;
  while (k < pts.length - 1 && (d = Math.hypot(pts[k][0] - p0[0], pts[k][1] - p0[1])) < 12) k++;
  const dx = pts[k][0] - p0[0], dz = pts[k][1] - p0[1], l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}
const endNode = (s) => (s.dir > 0 ? s.e.b : s.e.a);
const startNode = (s) => (s.dir > 0 ? s.e.a : s.e.b);
const angBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));

// הקשת הבאה מצומת n, כשמגיעים בכיוון inDir: אותו שם קודם, אחר כך אותו סוג, ואז הכי ישר. null — אין המשך סביר.
export function nextEdge(net, n, cur, { maxTurn = 0.7, sameName = true, pred = null, used = null } = {}) {
  const inDir = (() => { const d = leaveDir(cur, n); return [-d[0], -d[1]]; })();
  let best = null;
  for (const f of net.adj.get(n) || []) {
    if (f === cur || f.a === f.b || (used && used.has(f.id)) || (pred && !pred(f))) continue;
    const ang = angBetween(inDir, leaveDir(f, n));
    if (ang > maxTurn) continue;
    const score = ang + (f.name === cur.name ? 0 : sameName ? 1.5 : 0.2) + (f.cls === cur.cls ? 0 : 0.3);
    if (!best || score < best.score) best = { e: f, dir: f.a === n ? 1 : -1, score, ang };
  }
  return best;
}

// שרשראות של קשתות רצופות (אותו כביש, בלי פנייה חדה) מתוך קבוצת קשתות
export function buildChains(net, pred, { maxTurn = 0.6 } = {}) {
  const used = new Set();
  const chains = [];
  const cands = net.edges.filter(pred).sort((a, b) => b.L - a.L);
  for (const e0 of cands) {
    if (used.has(e0.id)) continue;
    used.add(e0.id);
    const seq = [{ e: e0, dir: 1 }];
    // קדימה
    for (;;) {
      const last = seq[seq.length - 1];
      const nx = nextEdge(net, endNode(last), last.e, { maxTurn, pred, used });
      if (!nx || nx.e.name !== e0.name) break;
      used.add(nx.e.id); seq.push({ e: nx.e, dir: nx.dir });
    }
    // אחורה
    for (;;) {
      const first = seq[0];
      const nx = nextEdge(net, startNode(first), first.e, { maxTurn, pred, used });
      if (!nx || nx.e.name !== e0.name) break;
      used.add(nx.e.id); seq.unshift({ e: nx.e, dir: -nx.dir });
    }
    chains.push(seq);
  }
  return chains;
}

// הארכה של רצף: אחורה (לפני ההתחלה) או קדימה (אחרי הסוף) בכ-len מטרים, בכבישים רציפים
// אין המשך כמעט ישר (גשר האי: צומת T 36 מ׳ לפני הגשר) — ממשיכים גם בפנייה עד relax (הנהג מאט בפנייה ומאיץ אחריה)
export function extend(net, seq, len, where, { maxTurn = 0.6, relax = 1.75 } = {}) {
  const used = new Set(seq.map((s) => s.e.id));
  const out = [];
  let acc = 0;
  let cur = where === 'after' ? seq[seq.length - 1] : seq[0];
  while (acc < len) {
    const n = where === 'after' ? endNode(cur) : startNode(cur);
    const nx = nextEdge(net, n, cur.e, { maxTurn, sameName: true, used }) || (relax > maxTurn ? nextEdge(net, n, cur.e, { maxTurn: relax, sameName: true, used }) : null);
    if (!nx) break;
    used.add(nx.e.id);
    const s = where === 'after' ? { e: nx.e, dir: nx.dir } : { e: nx.e, dir: -nx.dir };
    if (where === 'after') out.push(s); else out.unshift(s);
    acc += nx.e.L;
    cur = s;
  }
  return out;
}

// היסט הנתיב הימני מקו האמצע (כמו traffic/lanes.js: 0 = הנתיב החיצוני הימני)
export function laneOffset(net, e, dir) {
  const G = { highway: [0.7, 0.55], avenue: [0.2, 0.3] }[e.cls] || [0, 0];
  const hw = ((net.classes[e.cls] && net.classes[e.cls].width) || 10) / 2;
  const n = Math.max(1, (dir > 0 ? e.lanesF : e.lanesB) ?? 1), other = (dir > 0 ? e.lanesB : e.lanesF) ?? 1;
  if (!other) { const lw = (hw * 2 - G[1] * 2) / n; return -hw + G[1] + lw * (n - 0.5); }
  const lw = (hw - G[1] - G[0]) / n;
  return G[0] + lw * (n - 0.5);
}
export const classSpeed = (net, cls) => (((net.classes[cls] && net.classes[cls].speed) || 45) / 3.6);

/**
 * מסלול נסיעה (נתיב ימני) מרצף קשתות. כל ~1 מ' נקודה עם: x,z, s, הקשת, הכיוון, הסוג, גשר, מהירות יעד (כולל האטה בעיקולים).
 * opts.speed(seg) → מהירות יעד במ"ש לקטע (ברירת מחדל: לפי סוג הכביש) · opts.alat — תאוצה צידית מרבית בעיקול
 */
export function buildPath(net, seq, opts = {}) {
  const alat = opts.alat || 5.2, abrk = opts.abrk || 3.2;
  // 1) קו האמצע עם בעלים לכל נקודה
  const C = [];
  seq.forEach((sg, k) => {
    const pts = sg.dir > 0 ? sg.e.pts : sg.e.pts.slice().reverse();
    for (let i = k === 0 ? 0 : 1; i < pts.length; i++) C.push({ x: pts[i][0], z: pts[i][1], k });
  });
  // 2) דגימה כל מטר
  const cx = [], cz = [], ck = [];
  for (let i = 0; i + 1 < C.length; i++) {
    const a = C[i], b = C[i + 1];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.round(L));
    for (let j = 0; j < n; j++) { cx.push(a.x + ((b.x - a.x) * j) / n); cz.push(a.z + ((b.z - a.z) * j) / n); ck.push(b.k); }
  }
  cx.push(C[C.length - 1].x); cz.push(C[C.length - 1].z); ck.push(C[C.length - 1].k);
  const N = cx.length;
  const avg = (arr, w) => { const o = new Float64Array(N); let s = 0, c = 0, lo = 0, hi = -1; for (let i = 0; i < N; i++) { const L = Math.max(0, i - w), H = Math.min(N - 1, i + w); while (hi < H) { hi++; s += arr[hi]; c++; } while (lo < L) { s -= arr[lo]; lo++; c--; } o[i] = s / c; } return o; };
  // 3) קו אמצע מוחלק (פינות בצמתים → קשת), היסט מוחלק, נקודת הנתיב
  const sx = avg(cx, 7), sz = avg(cz, 7);
  const off = avg(ck.map((k) => laneOffset(net, seq[k].e, seq[k].dir)), 12);
  let lx = new Float64Array(N), lz = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3);
    let tx = sx[b] - sx[a], tz = sz[b] - sz[a]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    lx[i] = sx[i] - tz * off[i]; lz[i] = sz[i] + tx * off[i];
  }
  lx = avg(lx, 3); lz = avg(lz, 3);
  // 4) בלי לולאות (נקודה שחוזרת אחורה ביחס לכיוון הכביש — נזרקת)
  const P = { x: [], z: [], s: [], k: [], vT: [] };
  for (let i = 0; i < N; i++) {
    const n = P.x.length;
    if (n) {
      const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3);
      const dx = lx[i] - P.x[n - 1], dz = lz[i] - P.z[n - 1];
      if ((sx[b] - sx[a]) * dx + (sz[b] - sz[a]) * dz <= 0 || Math.hypot(dx, dz) < 0.3) continue;
    }
    P.x.push(lx[i]); P.z.push(lz[i]); P.k.push(ck[i]);
    P.s.push(n ? P.s[n - 1] + Math.hypot(lx[i] - P.x[n - 1], lz[i] - P.z[n - 1]) : 0);
  }
  const M = P.x.length;
  // 5) מהירות יעד: לפי הקטע, עיקול (±6 נק'), והאטה לפני עיקול
  const head = (i) => { const a = Math.max(0, i - 1), b = Math.min(M - 1, i + 1); return Math.atan2(P.x[b] - P.x[a], -(P.z[b] - P.z[a])); };
  const H = P.x.map((_, i) => head(i));
  for (let i = 0; i < M; i++) {
    const a = Math.max(0, i - 6), b = Math.min(M - 1, i + 6);
    let d = H[b] - H[a]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const kap = Math.abs(d) / Math.max(1, P.s[b] - P.s[a]);
    const vs = opts.speed ? opts.speed(seq[P.k[i]], P.k[i]) : classSpeed(net, seq[P.k[i]].e.cls);
    P.vT.push(Math.min(vs, Math.sqrt(alat / Math.max(1e-5, kap))));
  }
  for (let i = M - 2; i >= 0; i--) P.vT[i] = Math.min(P.vT[i], Math.sqrt(P.vT[i + 1] ** 2 + 2 * abrk * (P.s[i + 1] - P.s[i])));
  P.H = H; P.n = M; P.L = P.s[M - 1]; P.seq = seq;
  // מיקום (s) של תחילת/סוף כל קשת ברצף — לחלונות המדידה
  P.kS = seq.map(() => [Infinity, -Infinity]);
  for (let i = 0; i < M; i++) { const r = P.kS[P.k[i]]; r[0] = Math.min(r[0], P.s[i]); r[1] = Math.max(r[1], P.s[i]); }
  return P;
}

// גרסה קומפקטית של המסלול שנשלחת לדף
export const pagePath = (P) => ({ x: P.x.map((v) => +v.toFixed(2)), z: P.z.map((v) => +v.toFixed(2)), vT: P.vT.map((v) => +v.toFixed(2)), s: P.s.map((v) => +v.toFixed(2)), n: P.n });

// ---------- הנהג בתוך הדף ----------
// מותקן פעם אחת: page.evaluate(installBot). הכול כאן רץ בדפדפן (בלי סגירות על משתנים של node).
export function installBot() {
  const T = window.__TC3D;
  const A = (id) => T.api(id);
  const B = (window.__DB = {});
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  // השחקן ברכב מהסוג המבוקש, בלי תנועה ומשטרה
  B.setup = (type, opts = {}) => {
    const V = A('vehicles'), P = A('player'), TR = A('traffic');
    // בלי תנועה ובלי ניידות (סיור משטרתי נוסע ליד השחקן גם בלי מרדף)
    if (!opts.traffic) { TR.setDensity(0); const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false); }
    // השעון עומד (נסיעה ארוכה לא מעבירה את השעה — צילומים באותה תאורה)
    { const C = A('core'); if (C && C.setTimeScale) C.setTimeScale(0); }
    for (let i = 0; i < 5; i++) T.input.tap('__drive_noop');
    let vid = P.vehicle();
    const cur = vid && V.get(vid);
    if (!cur || cur.type !== type) {
      const old = vid;
      if (P.mode() === 'drive') { P.exit(); for (let i = 0; i < 900 && P.mode() !== 'foot'; i++) T.input.tap('__drive_noop'); }
      const me = P.position();
      const nv = V.spawn(type, { x: me.x + 30, z: me.z + 30, heading: me.heading || 0 }, { driver: 'none', color: '#C8312B' });
      if (!P.enter(nv)) throw new Error('enter נכשל');
      for (let i = 0; i < 5; i++) T.input.tap('__drive_noop');
      if (old && old !== nv) V.despawn(old);
      vid = nv;
    }
    if (!opts.traffic) { const me = P.position(); TR.clearArea(me.x, me.z, 5000); }
    B.vid = vid;
    return { vid, type: V.get(vid).type, mode: P.mode(), traffic: TR.count(), list: V.list().length };
  };

  // מסלול חדש: הצבה בתחילתו (או בנקודה startI) בכיוון הנסיעה
  B.start = (path, geom, opts = {}) => {
    const V = A('vehicles'), P = A('player');
    B.path = path; B.geom = geom; B.opts = opts;
    let i0 = opts.startI || 0;
    // לא מציבים מתחת לסיפון של גשר (teleport מציב על השטח, והרכב היה נשאר מתחתיו)
    while (i0 < path.n - 30 && A('world').raycastGround(path.x[i0], path.z[i0]) - A('world').heightAt(path.x[i0], path.z[i0]) > 0.3) i0 += 5;
    const j = Math.min(path.n - 1, i0 + 3);
    const h = Math.atan2(path.x[j] - path.x[i0], -(path.z[j] - path.z[i0]));
    P.teleport(path.x[i0], path.z[i0], h < 0 ? h + 2 * Math.PI : h);
    V.repair(B.vid);
    for (let i = 0; i < (opts.settle ?? 20); i++) { V.setControls(B.vid, { throttle: 0, brake: 0, steer: 0, handbrake: 1 }); T.input.tap('__drive_noop'); }
    const ev = T.events(1);
    B.st = { idx: i0, I: 0, thr: 0, stuck: 0, off: 0, steps: 0, done: false, why: '', seq: ev.length ? ev[ev.length - 1].seq : 0 };
    return true;
  };
  // התנגשויות של הרכב שלנו מאז הצעד הקודם (vehicle:collision) — 'terrain' = המרכב נגע בקרקע/בכביש
  function hits() {
    const h = T.events(12), st = B.st;
    let out = null;
    for (const e of h) {
      if (e.seq <= st.seq) continue;
      st.seq = e.seq;
      if (e.type === 'vehicle:collision' && e.payload && e.payload.vid === B.vid) {
        const p = e.payload;
        if (!out || p.impulse > out.imp) out = { other: p.other + (p.otherVid ? ':' + ((A('vehicles').get(p.otherVid) || {}).type || p.otherVid) + '/' + ((A('vehicles').get(p.otherVid) || {}).driver || '') : '') + '@' + p.x + ',' + p.z, imp: Math.round(p.impulse * 10) / 10 };
      }
    }
    return out;
  }

  // דגימה של מצב הרכב: מקור הרכב, רצפה צפויה, מגע, ושקיעת הגלגלים (לפי אותו כלל קרקע של הפיזיקה)
  function sample(g, tel) {
    const W = A('world'), C = A('city'), V = A('vehicles'), geo = B.geom;
    const rg = W.raycastGround(g.x, g.z);
    let sink = 0, sinkB = 0, flt = 0;
    const d = V.doors(B.vid);
    if (d && d.length === 2) {
      const D = d[0], Q = d[1];
      let rx = Q.x - D.x, ry = Q.y - D.y, rz = Q.z - D.z; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
      let bx = (D.x + Q.x) / 2 - g.x, by = (D.y + Q.y) / 2 - g.y, bz = (D.z + Q.z) / 2 - g.z;
      let bl = Math.hypot(bx, by, bz);
      const sgn = bx * -Math.sin(g.heading) + bz * Math.cos(g.heading) >= 0 ? 1 : -1;
      if (bl < 0.03) { bx = -Math.sin(g.heading); by = 0; bz = Math.cos(g.heading); bl = 1; } else { bx *= sgn / bl; by *= sgn / bl; bz *= sgn / bl; }
      // מרכז המסה (שם הפיזיקה שואלת על הגשר) — לפני המקור ב-comZ
      const mx = g.x + bx * geo.comZ, mz = g.z + bz * geo.comZ;
      const hm = W.heightAt(mx, mz);
      let br = C.heightOnRoad(mx, mz);
      br = Number.isFinite(br) && br > hm - 0.5 ? br : null;
      for (const lzw of [geo.zF, geo.zR]) for (const sx of [-1, 1]) {
        const lxw = sx * geo.lx;
        const wx = g.x + rx * lxw + bx * lzw, wy = g.y + ry * lxw + by * lzw, wz = g.z + rz * lxw + bz * lzw;
        const road = W.raycastGround(wx, wz);
        let phys = W.heightAt(wx, wz);
        if (br != null && wy > br - 1.6) phys = Math.max(phys, br);
        sink = Math.max(sink, road - phys); // הגלגל המצויר על הקרקע הפיזיקלית, מתחת לכביש המצויר
        flt = Math.max(flt, phys - road); // הגלגל באוויר מעל הכביש המצויר
        sinkB = Math.max(sinkB, road - wy); // מישור הגוף (מדידה ישירה מהתנוחה)
      }
    }
    return { rg, sink, sinkB, flt };
  }

  // n צעדים לכל היותר (או עד שמגיעים ל-untilS במסלול). מחזיר עקבות (מערכים) ומצב. כל צעד: פקודה → צעד בלי ציור → דגימה.
  B.drive = (maxSteps, untilS = null) => {
    const V = A('vehicles'), p = B.path, st = B.st, geo = B.geom, opts = B.opts;
    const tr = { i: [], x: [], z: [], y: [], rg: [], on: [], air: [], kmh: [], sink: [], sinkB: [], flt: [], lat: [], brk: [], hit: [], wat: [] };
    const dt = 1 / 60;
    const endI = opts.endI != null ? opts.endI : p.n - 1;
    let reached = false;
    for (let n = 0; n < maxSteps && !st.done; n++) {
      const g = V.get(B.vid);
      if (!g) { st.done = true; st.why = 'no-vehicle'; break; }
      const v = g.speed;
      const fx = Math.sin(g.heading), fz = -Math.cos(g.heading);
      // הסרן האחורי — נקודת הייחוס של pure pursuit
      const ax = g.x - fx * geo.zR, az = g.z - fz * geo.zR;
      let best = st.idx, bd = Infinity;
      for (let k = st.idx; k < Math.min(p.n, st.idx + 60); k++) { const d = (p.x[k] - g.x) ** 2 + (p.z[k] - g.z) ** 2; if (d < bd) { bd = d; best = k; } }
      st.idx = best;
      const lat = Math.sqrt(bd);
      if (st.idx >= endI - 1 || p.s[st.idx] >= p.s[endI] - 10) { st.done = true; st.why = 'end'; break; }
      if (untilS != null && p.s[st.idx] >= untilS) { reached = true; break; }
      const Ld = Math.max(7, Math.min(30, 4 + 0.62 * Math.abs(v)));
      let j = st.idx;
      while (j < p.n - 1 && p.s[j] - p.s[st.idx] < Ld + geo.zR) j++;
      const tx = p.x[j], tz = p.z[j];
      const want = Math.atan2(tx - ax, -(tz - az));
      const alpha = wrap(want - g.heading);
      const Lr = Math.max(1, Math.hypot(tx - ax, tz - az));
      const delta = Math.atan(geo.wb * 2 * Math.sin(alpha) / Lr);
      const lim = geo.maxSteer + (geo.steerHi - geo.maxSteer) * Math.max(0, Math.min(1, (Math.abs(v) - 3) / 42));
      const steer = Math.max(-1, Math.min(1, delta / lim));
      // מהירות: יעד חצי שנייה קדימה
      let jv = st.idx; while (jv < p.n - 1 && p.s[jv] - p.s[st.idx] < Math.max(4, Math.abs(v) * 0.6)) jv++;
      const vt = Math.min(p.vT[st.idx], p.vT[jv]);
      const e = vt - v;
      if (Math.abs(e) < 2.5) st.I = Math.max(-3, Math.min(4, st.I + e * dt)); // אינטגרל רק ליד היעד (בלי "גלישה" בהאצה)
      let thr = Math.max(0, Math.min(1, 0.12 + 0.3 * e + 0.12 * st.I));
      let brk = e < -1.2 ? Math.max(0, Math.min(0.7, -(e + 1.2) * 0.18)) : 0;
      if (brk > 0) thr = 0;
      if (v < 2) brk = 0; // אצל נהג player בלם בעמידה = רוורס
      thr = st.thr + Math.max(-dt * 3, Math.min(dt * 3, thr - st.thr)); // בלי קפיצות בדוושה
      st.thr = thr;
      // אוטובוסים (ותנועה אם הופעלה) — לא בדרך: מפנים סביבנו כל שנייה (clearArea גם חוסם הופעה שם ל-20 שנ')
      if (!opts.traffic && st.steps % 10 === 0) A('traffic').clearArea(g.x, g.z, 420);
      V.setControls(B.vid, { throttle: thr, brake: brk, steer, handbrake: 0, boost: 0 });
      T.input.tap('__drive_noop');
      st.steps++;
      const g2 = V.get(B.vid), tel = V.telemetry(B.vid);
      const sm = sample(g2, tel);
      tr.i.push(st.idx); tr.x.push(+g2.x.toFixed(2)); tr.z.push(+g2.z.toFixed(2)); tr.y.push(+g2.y.toFixed(4)); tr.rg.push(+sm.rg.toFixed(4));
      tr.on.push(tel.onGround ? 1 : 0); tr.air.push(tel.airborne ? 1 : 0); tr.wat.push(tel.inWater ? 1 : 0); tr.kmh.push(Math.round(Math.abs(g2.speed) * 36) / 10);
      tr.sink.push(+sm.sink.toFixed(3)); tr.sinkB.push(+sm.sinkB.toFixed(3)); tr.flt.push(+sm.flt.toFixed(3)); tr.lat.push(+lat.toFixed(2)); tr.brk.push(+brk.toFixed(2));
      const hc = hits();
      if (hc) tr.hit.push([tr.i.length - 1, hc.other, hc.imp]);
      // תקוע / יצא מהמסלול
      if (Math.abs(g2.speed) < 1 && st.steps > 120) st.stuck += dt; else st.stuck = 0;
      if (lat > 7) st.off += dt; else st.off = 0;
      if (st.stuck > 4) { st.done = true; st.why = 'stuck'; }
      if (st.off > 3) { st.done = true; st.why = 'off-path'; }
      if (g2.y < -40) { st.done = true; st.why = 'fell'; }
    }
    return { tr, done: st.done, why: st.why, idx: st.idx, steps: st.steps, reached, s: p.s[st.idx] };
  };
}

// נסיעה מלאה במסלול (קריאות חוזרות לדף). רכב שנתקע / יצא מהמסלול באמצע — מוצב מחדש 40 מ' הלאה וממשיך (עד 4 פעמים).
// מחזיר { segs:[{tr, why, startI, idx, at}], why, steps } — לכל קטע עקבות משלו (בלי נגזרות על פני ההצבה מחדש).
export async function driveRun(page, P, geom, opts = {}) {
  const path = pagePath(P);
  const segs = [];
  let startI = opts.startI || 0, steps = 0;
  const budget = opts.maxSteps || Math.ceil((P.L / 4 + 60) * 60);
  for (let attempt = 0; attempt < 5; attempt++) {
    await page.evaluate(({ path, geom, opts }) => window.__DB.start(path, geom, opts), { path, geom, opts: { ...opts, startI } });
    const all = { i: [], x: [], z: [], y: [], rg: [], on: [], air: [], kmh: [], sink: [], sinkB: [], flt: [], lat: [], brk: [], hit: [], wat: [] };
    let r;
    do {
      r = await page.evaluate((n) => window.__DB.drive(n), 3000);
      const base = all.i.length;
      for (const h of r.tr.hit) all.hit.push([h[0] + base, h[1], h[2]]);
      for (const k of Object.keys(all)) if (k !== 'hit') for (const v of r.tr[k]) all[k].push(v);
      steps += r.tr.i.length;
    } while (!r.done && steps < budget);
    let why = r.done ? r.why : 'timeout';
    if (why !== 'end' && P.s[r.idx] > P.L - 60) why = 'end'; // פנייה חדה ממש בקצה המסלול — לא תקלה
    const k = all.i.length - 1;
    segs.push({ tr: all, why, startI, idx: r.idx, at: k >= 0 ? [all.x[k], all.z[k]] : null });
    if (why === 'end' || why === 'timeout' || why === 'no-vehicle') break;
    let j = r.idx;
    while (j < P.n - 1 && P.s[j] < P.s[r.idx] + 40) j++;
    if (j >= P.n - 30) break;
    startI = j;
  }
  return { segs, why: segs.map((s) => s.why).join('→'), steps };
}
