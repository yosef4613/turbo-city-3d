// גשר המיתרים על המסילה מעל שפך הנהר (r4-bridges, מכונה 58) — בסגנון גשר הכניסה לירושלים.
// התכנון (נקודות, מיתרים, מעבר) — src/shared/cablebridge.js. כאן: הגרסה הפשוטה התמידית (base.js, 2 קריאות ציור), הריצוף,
// סיפוני ההליכה וההתנגשות, והפירוט הקרוב (detail.js): נטען ב-import דינמי ב-260–600 מ' (לפי האיכות), נבנה בתקציב (ctx.defer) ומשתחרר רחוק.
import { flightView as FV } from '../../../../shared/flight_view.js';
import * as THREE from 'three';
import { planCableBridge } from '../../../../shared/cablebridge.js';
import { heightAt, isWater } from '../../../../shared/terrain.js';
import { buildBody, buildLines, frames, lowAt, stairSolid } from './base.js';
import { makeBody, makeLines, mesh } from './kit.js';
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { liteGeo } from './lite.js';

const NEAR = { low: 260, medium: 420, high: 600 }; // מ' מהגשר: טעינת הפירוט, לפי האיכות (הסתרה +60, שחרור +500)
// מ': מעבר ל-MID הגוף עובר לרשת הרחוקה המשותפת (../far.js, lite.js), מעבר ל-LINES גם המיתרים לא מצוירים; עד SHADOW — עם צל
const MID = { low: 330, medium: 600, high: 900 }, LINES = { low: 800, medium: 1500, high: 2600 }, SHADOW = 300;

export function createCable({ world, env, ctx }) {
  const P = planCableBridge(world);
  if (!P) return null;
  const group = new THREE.Group(); group.name = 'cable-bridge';
  const body = makeBody(), lines = makeLines();
  const gb = buildBody(P), gl = buildLines(P);
  const mBody = mesh(gb.build(), body, 'cable-bridge', true), mLines = mesh(gl.build(1), lines, 'cable-stays');
  group.add(mBody, mLines);
  const tris = { far: Math.round(gb.n / 3 + gl.tris), near: 0 };
  paving(P, env);
  physics(P, env);
  try { signs(P, env); } catch (e) { ctx.warn('גשר המיתרים: שלטים — ' + (e && e.message)); }

  // ---------- הפירוט הקרוב ----------
  const D = { mod: null, state: 'off', job: null, group: null, fail: 0 };
  const pts = [[P.base.x, P.base.z], [P.walk[0][0], P.walk[0][1]], [P.walk[P.walk.length - 1][0], P.walk[P.walk.length - 1][1]], [1244, 2298], [1224, 2228]];
  const dist = (x, z) => { let d = 1e9; for (let i = 0; i < pts.length; i++) d = Math.min(d, Math.hypot(pts[i][0] - x, pts[i][1] - z)); return d; };
  function load() {
    if (D.state !== 'off' || D.fail > 2) return;
    D.state = 'loading';
    (D.mod ? Promise.resolve(D.mod) : import('./detail.js')).then((m) => {
      D.mod = m;
      const b = m.buildDetail(P), it = b.steps();
      D.state = 'building'; D.job = it;
      ctx.defer((deadline) => {
        if (D.job !== it) return false; // בוטל (התרחקנו)
        let r = it.next();
        while (!r.done && performance.now() < deadline) r = it.next();
        if (!r.done) return true;
        const g = new THREE.Group(); g.name = 'cable-bridge-near';
        g.add(mesh(r.value.body, body, 'cable-near', false), mesh(r.value.lines, lines, 'cable-near-glass'));
        g.children[0].receiveShadow = true;
        D.group = g; group.add(g); tris.near = r.value.tris; D.state = 'on'; D.job = null;
        return false;
      }, { key: 'cable-bridge-near', maxWaitMs: 400 });
    }).catch((e) => { D.state = 'off'; D.fail++; ctx.warn('גשר המיתרים: הפירוט — ' + (e && e.message)); });
  }
  function free() {
    D.job = null;
    if (D.group) { group.remove(D.group); for (const m of D.group.children) m.geometry.dispose(); D.group = null; }
    D.state = 'off'; tris.near = 0;
  }
  let tick = 0;
  const mats = env.mats, far = { lite: true };
  return {
    group, far, lite: (g) => liteGeo(P, g),
    frame(night, t, cp) {
      if (mats && mats.facade.envMap && body.envMap !== mats.facade.envMap) { const first = !body.envMap; body.envMap = mats.facade.envMap; body.envMapIntensity = 0.55; if (first) body.needsUpdate = true; }
      if (!cp || tick++ % 8) return;
      const d = dist(cp.x, cp.z) + Math.max(0, cp.y - 140) * 0.8;
      const R = ctx.api('render'), q = (R && R.quality && R.quality()) || 'low', nr = NEAR[q] || NEAR.low;
      far.lite = d > (MID[q] || MID.low);
      mBody.visible = !far.lite; mLines.visible = d < (LINES[q] || LINES.low);
      mBody.castShadow = d < SHADOW;
      if (d < nr) { if (!FV.fast) load(); } // r5-fly: חולפים מהר באוויר — לא בונים (בנייה של 8–16 מ"ש)
      else if (d > nr + 500 && (D.state === 'on' || D.state === 'building')) free();
      if (D.group) D.group.visible = d < nr + 60;
    },
    info: () => ({ pylon: { x: P.base.x, z: P.base.z, top: P.top + 2.2 }, stays: P.stays.length, walk: { pts: P.walk.map((w) => [w[0], w[1]]), y: P.walk.map((w) => w[2]) }, stair: P.stair, near: D.state === 'on' && !!D.group && D.group.visible, state: D.state, tris: { ...tris }, range: [P.C.s0, P.C.s1] }),
  };
}

// ---------- ריצוף: הרחבה סביב העמוד ושבילים אל המדרכות — באריחי הקרקע של העיר (בלי קריאת ציור נוספת) ----------
function paving(P, env) {
  const b = P.base, stone = [K.STONE, 0, 3, 0], pav = [K.PAVERS, 0, 3, 0];
  const cS = col('#D8CCB4'), cE = col('#B7AB92'), cP = col('#C9C0AE');
  const H = (x, z, l = 0.07) => [x, env.H(x, z) + l, z];
  const g = env.geo(b.x, b.z, 'ground'), N = 20;
  const up = (a, b2, c, d, c0, p) => { const ny = (c[2] - a[2]) * (d[0] - b2[0]) - (c[0] - a[0]) * (d[2] - b2[2]); if (ny >= 0) g.quadAuto(a, b2, c, d, c0, p); else g.quadAuto(a, d, c, b2, c0, p); };
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, c = ((i + 1) / N) * Math.PI * 2;
    const q = (r, h) => H(b.x + Math.cos(h) * r, b.z + Math.sin(h) * r);
    up(q(3, a), q(6.5, a), q(6.5, c), q(3, c), cS, stone);
    up(q(6.5, a), q(10.6, a), q(10.6, c), q(6.5, c), cS, stone);
    up(q(10.6, a), q(11.1, a), q(11.1, c), q(10.6, c), cE, stone);
  }
  const strip = (pts, w) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 5)), nx = -(bz - az) / L * w, nz = (bx - ax) / L * w;
      for (let k = 0; k < n; k++) { const x0 = ax + ((bx - ax) * k) / n, z0 = az + ((bz - az) * k) / n, x1 = ax + ((bx - ax) * (k + 1)) / n, z1 = az + ((bz - az) * (k + 1)) / n; up(H(x0 + nx, z0 + nz, 0.06), H(x1 + nx, z1 + nz, 0.06), H(x1 - nx, z1 - nz, 0.06), H(x0 - nx, z0 - nz, 0.06), cP, pav); }
    }
  };
  strip(P.pathS, 1.7); strip(P.pathN, 1.7);
  { const e = P.stair.end, dx = b.x - e.x, dz = b.z - e.z, l = Math.hypot(dx, dz); strip([[e.x, e.z], [b.x - (dx / l) * 10, b.z - (dz / l) * 10]], 1.3); }
  // כתמי האור של הזרקורים על הרחבה, ובכניסות
  (env.spots || (env.spots = [])).push([b.x, b.z, 17], [P.walk[0][0], P.walk[0][1], 8], [P.walk[P.walk.length - 1][0], P.walk[P.walk.length - 1][1], 8]);
}

// ---------- הליכה והתנגשות ----------
function physics(P, env) {
  const w = P.walk, K0 = P.C, fr = frames(w).map((f) => ({ ...f, g: isWater(f.x, f.z) ? -2 : heightAt(f.x, f.z) })), hw = K0.walkHW;
  const deck = (ax, az, bx, bz, ya, yb, wd) => env.addDeck({ ei: -1, ax, az, bx, bz, ya, yb, w: wd, ext: false, foot: true, cable: true });
  for (let i = 0; i + 1 < w.length; i++) deck(w[i][0], w[i][1], w[i + 1][0], w[i + 1][1], w[i][2], w[i + 1][2], hw);
  const T = P.stair, a = P.at(T.s0, T.o), b = P.at(T.s1, T.o), c = P.at(T.sE, T.o);
  deck(a.x, a.z, b.x, b.z, T.top.y, T.top.y, T.hw + 0.3); deck(b.x, b.z, c.x, c.z, T.top.y, T.end.y, T.hw + 0.3);
  // מעקות: קופסאות קצרות (y0/y1 מוחלטים — מי שהולך מתחת לסיפון לא נתקע; ראו player/index.js). ליד הקרקע — קיר עד למטה
  let id = 0;
  const wall = (p, q, y, h, gy, solid) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 0.9));
    for (let k = 0; k < n; k++) {
      const x0 = p[0] + ((q[0] - p[0]) * k) / n, z0 = p[1] + ((q[1] - p[1]) * k) / n, x1 = p[0] + ((q[0] - p[0]) * (k + 1)) / n, z1 = p[1] + ((q[1] - p[1]) * (k + 1)) / n;
      const yy = y[0] + (y[1] - y[0]) * ((k + 0.5) / n), low = solid == null ? yy - gy < 2.75 : solid, y0 = low ? gy - 0.5 : yy - 0.5;
      env.addCollider({ minX: Math.min(x0, x1) - 0.04, maxX: Math.max(x0, x1) + 0.04, minZ: Math.min(z0, z1) - 0.04, maxZ: Math.max(z0, z1) + 0.04, y0, y1: yy + h, h: yy + h - y0, id: 'cable-rail-' + id++, rail: true,
        seg: [x0, z0, x1, z1, 0.06, k ? 0 : 1, k + 1 < n ? 0 : 1] }, null); // קו המעקה לרכבים (vehicles/railPoly) — מחליקים לאורכו במקום להיתקע בפינות
    }
  };
  const opening = (x, z) => { // הפתח אל הפודסט של המדרגות
    const n = P.P.nearest(x, z), q = P.P.at(n.s, {}), o = (x - q.x) * -q.tz + (z - q.z) * q.tx;
    return o > 8.4 && n.s > T.s1 - 0.1 && n.s < T.s0 + 0.1;
  };
  for (let i = 0; i + 1 < fr.length; i++) for (const sg of [-1, 1]) {
    const o = (hw + 0.1) * sg, p = [fr[i].x + fr[i].nx * o, fr[i].z + fr[i].nz * o], q = [fr[i + 1].x + fr[i + 1].nx * o, fr[i + 1].z + fr[i + 1].nz * o];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 0.9));
    for (let k = 0; k < n; k++) {
      const u = k / n, v = (k + 1) / n, A = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], B = [p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v];
      if (sg > 0 && opening((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) continue;
      const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
      wall(A, B, [fr[i].y + (fr[i + 1].y - fr[i].y) * u, fr[i].y + (fr[i + 1].y - fr[i].y) * v], 1.1, heightAt(mx, mz), lowAt(fr[i], fr[i + 1]));
    }
  }
  // הקירות שסוגרים את החלל הנמוך מתחת לרמפות ולמדרגות (ראש הקיר מתחת לסיפון — לא חוסם את מי שלמעלה)
  for (let i = 1; i + 1 < fr.length; i++) if (lowAt(fr[i - 1], fr[i]) !== lowAt(fr[i], fr[i + 1])) { const f = fr[i], e = hw + 0.2; wall([f.x - f.nx * e, f.z - f.nz * e], [f.x + f.nx * e, f.z + f.nz * e], [f.y, f.y], -0.5, f.g, true); }
  { const sm = stairSolid(T), l = P.at(sm, T.o - T.hw - 0.2), r = P.at(sm, T.o + T.hw + 0.2), y = T.end.y + 2.7; wall([l.x, l.z], [r.x, r.z], [y, y], -0.6, T.end.y, true); }
  const pt = (s, o) => { const f = P.at(s, o); return [f.x, f.z]; }, g0 = heightAt(c.x, c.z), oo = T.o + T.hw + 0.12, oi = T.o - T.hw - 0.16;
  wall(pt(T.s0, oo), pt(T.s1, oo), [T.top.y, T.top.y], 1.1, g0); wall(pt(T.s1, oo), pt(T.sE, oo), [T.top.y, T.end.y], 1.1, g0); wall(pt(T.s1, oi), pt(T.sE, oi), [T.top.y, T.end.y], 1.1, g0);
  wall(pt(T.s0, oi + 0.2), pt(T.s0, oo), [T.top.y, T.top.y], 1.1, g0);
  // העמוד: היסוד והרגל (גם ל-BVH של המצלמה); עמודי הרמפות
  const B0 = P.base, [ux, uz] = P.u, [ex, ez] = P.e;
  const ring = [[4.4, -2.0], [4.4, 2.0], [0.4, 3.6], [-4.4, 2.3], [-4.4, -2.3], [0.4, -3.6]].map(([p, q]) => [B0.x + ux * p + ex * q, B0.z + uz * p + ez * q]);
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), y0: B0.y - 1, y1: B0.y + 9, h: 10, id: 'cable-pylon', rail: true }, ring);
  let acc = 7;
  for (let i = 1; i + 1 < fr.length; i++) {
    const f = fr[i], gy = heightAt(f.x, f.z); acc += Math.hypot(f.x - fr[i - 1].x, f.z - fr[i - 1].z);
    if (f.deck || f.y - gy < 2.9 || acc < 12) continue;
    acc = 0;
    env.addCollider({ minX: f.x - 0.3, maxX: f.x + 0.3, minZ: f.z - 0.3, maxZ: f.z + 0.3, y0: gy - 1, y1: f.y - 0.6, h: f.y - gy, id: 'cable-col-' + i, rail: true }, null);
  }
  // בולרדים בכניסות — רכב לא עולה על המעבר
  for (const [i, j] of [[0, 1], [w.length - 1, w.length - 2]]) for (const o of [-1.1, 0, 1.1]) {
    const f = fr[i], sg = i ? 1 : -1, x = f.x + f.nx * o + f.tx * 0.5 * sg, z = f.z + f.nz * o + f.tz * 0.5 * sg, gy = heightAt(x, z);
    void j;
    env.addCollider({ minX: x - 0.1, maxX: x + 0.1, minZ: z - 0.1, maxZ: z + 0.1, y0: gy - 0.3, y1: gy + 0.95, h: 1.25, id: 'cable-bollard-' + i + o, rail: true }, null);
  }
}

// ---------- לוחיות (אטלס השלטים של העיר — בלי קריאת ציור נוספת) ----------
function signs(P, env) {
  const board = env.signBoard; if (!board || board.mesh) return;
  const cell = board.cell(768, 320, (g, W, H) => {
    g.fillStyle = '#F4F6F7'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#17364A'; g.fillRect(0, 0, W, 12); g.fillRect(0, H - 12, W, 12);
    g.strokeStyle = '#8FB3C7'; g.lineWidth = 3; // סמל: העמוד השבור והמיתרים
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(96 + i * 1.5, 52 + i * 13); g.lineTo(200 - i * 11, 236); g.stroke(); g.beginPath(); g.moveTo(94, 58 + i * 12); g.lineTo(28 + i * 6, 236); g.stroke(); }
    g.strokeStyle = '#17364A'; g.lineWidth = 11; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(98, 240); g.lineTo(82, 150); g.lineTo(94, 46); g.stroke();
    g.lineWidth = 7; g.beginPath(); g.moveTo(22, 240); g.lineTo(214, 240); g.stroke();
    g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillStyle = '#17364A'; g.font = '900 82px Arial, sans-serif'; g.fillText('גשר המיתרים', W - 34, 100);
    g.font = '700 30px Arial, sans-serif'; g.fillStyle = '#3A5668'; g.fillText('רכבת טורבו סיטי · מעבר להולכי רגל', W - 34, 178);
    g.font = '600 28px Arial, sans-serif'; g.fillStyle = '#5B7686'; g.fillText(`גובה העמוד ${Math.round(P.top + 2 - P.base.y)} מ' · ${P.stays.length} מיתרים`, W - 34, 236);
  });
  const G = env.geo;
  const put = (x, z, tx, tz, y0, w = 1.9) => { // עמודון שילוט שפונה לכיוון (tx,tz)
    const h = w * 320 / 768, rot = Math.atan2(tx, tz), g = G(x, z, 'walls'), ang = Math.atan2(-tx, tz);
    g.box(x, y0 - 0.2, z, w + 0.12, 0.12, 0.95 + h, ang, col('#E3E7EA'), [K.PLAIN, 0, 3, 0]);
    for (const s of [1, -1]) board.add(cell, new THREE.PlaneGeometry(w, h), x + tx * 0.075 * s, y0 + 0.68 + h / 2 - 0.06, z + tz * 0.075 * s, s > 0 ? rot : rot + Math.PI, [0.1, 0.8]);
  };
  const w = P.walk, fr = frames(w), a = fr[0], b = fr[fr.length - 1];
  for (const [f, d] of [[a, -1], [b, 1]]) { const x = f.x + f.nx * 3.0 + f.tx * 0.6 * d, z = f.z + f.nz * 3.0 + f.tz * 0.6 * d; put(x, z, f.tx * d, f.tz * d, heightAt(x, z)); }
}
