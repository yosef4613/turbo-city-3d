// המבצר מקרוב (r4-fortress): נטען כשהשחקן מתקרב להר (index.js), נבנה בחלקים קטנים (ctx.defer) ומשתחרר כשמתרחקים.
// שלוש קריאות ציור: הסלע עם המבנים, השלטים עם הדגל, והמטיילים. ועוד אחת רק כשצריך: הבור (בפנים), והפנס והכד (עד 35 מ'). שתי דמויות מלאות: המדריך וד"ר אלקנה.
import * as THREE from 'three';
import { Geo, col, hash1 } from '../geo.js';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { signGeometry, signMaterial } from '../signs.js';
import { Mesher, OUT, IN } from '../mesher.js';
import { makePedMeshes, pedBody, putPed, PED_ATTRS as AT, F } from '../../peds/mesh.js';
import { PED_CROWDS } from '../../../shared/ped_crowds.js';
import { ESC } from '../../../shared/escape_state.js';
import { ACTIONS } from '../../../core/input.js';
import { FORT, fortFrame, fortW, fortL, PATH, legH, PALACE, KEEP, CISTERN, SHADE, fortHeading, groundAt, spotW } from '../../../shared/fortress.js';
import { buildOutside, buildCistern, C } from './build.js';
import { createFortMission } from './mission.js';

const Y = FORT.top, TAU = Math.PI * 2;
const key = () => String((ACTIONS.action || ['KeyF'])[0]).replace(/^Key/, '');

// ---------- השלטים ----------
const SIGNS = [ // [a, b, רצפה, לאן פונה (a,b), כותרת, שורות]
  [70.5, -89.2, null, [1, 0.1], 'מבצר הצוק', ['שביל הנחש, עלייה של 52 מטר', 'שער, מחסנים, בור מים וארמון', 'מי שתייה וצל למעלה']],
  [19.4, -31.4, Y, [0, 1], 'השער', ['הכניסה הראשית למבצר.', 'שני מגדלים ומעבר צר ביניהם,', 'כדי שיהיה קל להגן עליו.']],
  [-37.6, 14.2, Y, [-1, 0.3], 'המחסנים', ['שישה עשר חדרים ארוכים.', 'נשמרו בהם תבואה, שמן ומים', 'שהספיקו לשנים רבות.']],
  [-46.4, -10.6, Y, [-0.4, 1], 'בור המים', ['מי הגשמים זרמו לכאן בתעלות', 'שנחצבו בסלע. תשעים מדרגות', 'מובילות אל הבריכה.']],
  [32.6, -9.2, Y, [-1, 0], 'הארמון המדורג', ['שלוש מרפסות על שפת הצוק.', 'המפלס התחתון נמוך מכאן', 'ב־24 מטר.']],
  [-49.2, 5.2, Y, [1, 0.2], 'מגדל התצפית', ['הנקודה הגבוהה ביותר במבצר.', 'מכאן ראו כל מי שמתקרב להר.']],
  [30.2, 24.4, Y, [1, 0], 'בית המפקד', ['רצפת פסיפס שנחשפה בחפירה.', 'החפירה נמשכת גם היום.']],
];
const VIEWS = [['הים', 300, 1500], ['המגדלור', 'lighthouse'], ['הנמל', 'port_containers'], ['הטיילת', 'promenade'], ['מגדל השעון', 'clock_tower'], ['מגדל הרקיע', 'sky_tower'], ['הקניון', 'mall'], ['שדה התעופה', 'airport_terminal'], ['פארק העיר', 'city_park'], ['היכל התערוכות', 'stadium']];

function* drawSigns(world) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const x = cv.getContext('2d'), cells = [];
  const box = (px, py, w, h, fn) => { x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.translate(px, py); fn(w, h); x.restore(); return [px / 1024, 1 - (py + h) / 1024, (px + w) / 1024, 1 - py / 1024]; };
  const wood = (w, h) => { x.fillStyle = '#5a3b22'; x.fillRect(0, 0, w, h); x.fillStyle = '#f0e2c2'; x.fillRect(9, 9, w - 18, h - 18); x.strokeStyle = '#a8452f'; x.lineWidth = 3; x.strokeRect(17, 17, w - 34, h - 34); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; };
  for (let i = 0; i < SIGNS.length; i++) { const [, , , , t, ls] = SIGNS[i]; cells.push(box((i % 3) * 341, Math.floor(i / 3) * 214, 338, 211, (w, h) => { wood(w, h); x.fillStyle = '#7a2f1d'; x.font = `900 40px ${FONT}`; x.fillText(t, w / 2, 48); x.fillStyle = '#3b2716'; x.font = `600 22px ${FONT}`; ls.forEach((s, k) => x.fillText(s, w / 2, 96 + k * 34)); })); yield; }
  // לוח הנוף: שמות לפי הכיוון האמיתי של כל מקום מהמרפסת
  const o = spotW('view'), h0 = fortHeading(1, 0), span = 2.25, poi = (id) => (world.poi || []).find((p) => p.id === id);
  const pts = VIEWS.map(([n, a, b]) => { const p = typeof a === 'string' ? poi(a) : { x: a, z: b }; if (!p) return null; let r = Math.atan2(p.x - o.x, -(p.z - o.z)) - h0; r = Math.atan2(Math.sin(r), Math.cos(r)); return { n, r, d: Math.hypot(p.x - o.x, p.z - o.z) }; }).filter((p) => p && Math.abs(p.r) < span / 2 - 0.05).sort((p, q) => p.r - q.r);
  cells.push(box(0, 645, 1024, 180, (w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5b93bd'); g.addColorStop(0.55, '#d9e3e0'); g.addColorStop(0.56, '#7f9a86'); g.addColorStop(1, '#5d7a63'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#5a3b22'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    pts.forEach((p, i) => { const px = Math.max(74, Math.min(w - 74, w / 2 + (p.r / span) * w)), py = 34 + (i % 3) * 27; x.strokeStyle = '#1f2f3a'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py + 13); x.lineTo(px, 124); x.stroke(); x.fillStyle = '#12222e'; x.font = `800 23px ${FONT}`; x.fillText(p.n, px, py); x.fillStyle = '#f7f1df'; x.font = `600 17px ${FONT}`; x.fillText((p.d / 1000).toFixed(1) + ' ק"מ', px, 138 + (i % 2) * 20); });
  }));
  // הדגל: טורקיז וחול, ובאמצע המבצר בזהב
  cells.push(box(0, 830, 300, 190, (w, h) => { x.fillStyle = '#0f6e73'; x.fillRect(0, 0, w, h); x.fillStyle = '#f0dcae'; x.fillRect(0, h * 0.72, w, h); x.fillStyle = '#e2ab3c'; const s = (a, b, c, d) => x.fillRect(a, b, c, d); s(95, 62, 110, 75); s(85, 48, 26, 89); s(189, 48, 26, 89); s(137, 40, 26, 97); for (const a of [85, 137, 189]) for (const k of [0, 10, 20]) s(a + k, (a === 137 ? 32 : 40), 6, 9); x.fillStyle = '#0f6e73'; x.beginPath(); x.arc(150, 118, 11, Math.PI, 0); x.lineTo(161, 137); x.lineTo(139, 137); x.fill(); }));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, cells };
}

// ---------- המטיילים (רשת המופעים של הולכי הרגל — אותה תוכנית שיידר) ----------
const PAL = { shirt: ['#e9e4d6', '#8fb3c9', '#d98f4e', '#5f7f5a', '#c9b98a', '#7d93b5', '#b95f4a'], pants: ['#2f3540', '#4b4438', '#6d6452', '#28303a'], skin: ['#e0b08c', '#c98f6a', '#a8714f', '#eac3a0'], acc: ['#e8dcc0', '#8a5a34', '#c8452f', '#2f5f7a'] };
const hx = (h) => { const c = col(h); return c; };
function look(i, kid) { const r = (k) => hash1(i * 131 + k * 17 + 3), p = (a, k) => hx(a[Math.floor(r(k) * a.length)]); return pedBody({ kind: kid ? 'kid' : 'man', h: kid ? 1.28 + r(1) * 0.2 : 1.7 + r(1) * 0.14, shirt: p(PAL.shirt, 2), pants: p(PAL.pants, 3), skin: p(PAL.skin, 4), hair: !kid && r(5) < 0.2 ? 0.85 : r(5) * 0.12, acc: p(PAL.acc, 6), flags: (r(7) < 0.55 ? F.CAP : F.KIPPAH) | (r(8) < 0.6 ? F.PACK : 0) | (!kid && r(9) < 0.45 ? F.BEARD : 0) | (r(10) < 0.4 ? F.TUCK : 0) | (r(11) < 0.3 ? F.GLASSES : 0) }); }
// עומדים / יושבים: [a, b, y, מבט אל (a,b), תנוחה (0 עומד, 1 יושב, 4 מנופף), ילד]
const STAND = [
  [2.4, -9.6, Y, [6.5, -6.4], 0], [3.6, -10.8, Y, [6.5, -6.4], 0], [5.2, -11.2, Y, [6.5, -6.4], 0, 1], [1.6, -8.0, Y, [6.5, -6.4], 0], [2.2, -6.2, Y, [6.5, -6.4], 0, 1],
  [59.6, -5.2, Y, [80, -14], 0], [60.2, 2.6, Y, [90, 6], 0], [59.9, 3.8, Y, [90, 6], 4, 1], [81.6, 3.5, PALACE.mid.y, [100, 8], 0], [82.3, 5, PALACE.mid.y, [100, 8], 0],
  [101.9, -1.6, PALACE.low.y, [130, -4], 0], [-7, -17.4, CISTERN.y, [-9, -26], 0], [-5.6, -17.2, CISTERN.y, [-9, -26], 0, 1], [KEEP.a + 2.4, KEEP.b - 1, Y + KEEP.top, [40, -10], 0], [-39.4, 21.5, Y, [-20, 18], 0],
  [SHADE.a - 1.2, SHADE.b - 1.5, Y, [SHADE.a - 1.2, SHADE.b + 6], 1], [SHADE.a + 0.4, SHADE.b - 1.5, Y, [SHADE.a + 0.4, SHADE.b + 6], 1, 1], [SHADE.a + 2.2, SHADE.b + 1.2, Y, [SHADE.a + 2.2, SHADE.b + 9], 1],
];
const ROUTES = [ // הולכים הלוך ושוב
  { kind: 'path', t0: 0.1, v: 1.05 }, { kind: 'path', t0: 0.13, v: 1.05, kid: 1 }, { kind: 'path', t0: 0.55, v: 0.95 }, { kind: 'path', t0: 0.8, v: 1.1 },
  { pts: [[12, -24], [4, -6.5], [18, -2.6], [31, -1]], v: 1.1 }, { pts: [[13.4, -25], [5, -5], [18, -1], [31, 0.8]], v: 1.1, kid: 1 }, { pts: [[-4, 1], [-37, 2], [-40.6, 12], [-40, 24]], v: 0.95 },
];
function pathPts() { const out = []; PATH.legs.forEach((l, k) => { const s = Math.sign(l.a1 - l.a0); for (let i = 0; i <= 8; i++) { const a = l.a0 + ((l.a1 - l.a0) * i) / 8; out.push([a, l.b + 0.4, k ? legH(k, a) : Math.max(legH(k, a), groundAt(a, l.b))]); } if (k + 1 < PATH.legs.length) out.push([l.a1 + s * 1.8, l.b + 0.6, l.h1], [l.a1 + s * 1.8, PATH.legs[k + 1].b - 0.2, l.h1]); }); return out; }

const TOUR = [
  'ברוכים הבאים למבצר הצוק! עומדים כאן 52 מטר מעל תחתית השביל.',
  'החומה מקיפה את כל הרמה, ולאורכה חמישה מגדלים. חלק שוחזר, וחלק נשאר כמו שנמצא.',
  'אל תפספסו את בור המים: יורדים תשעים מדרגות, ובפנים קריר גם בקיץ.',
  'ומהמרפסת של הארמון רואים את כל העיר, מהנמל ועד שדה התעופה. בשקיעה זה הכי יפה.',
];

export async function createNear({ ctx, env, world, rock }) {
  // כל הבנייה בעבודה דחויה: ממשיכים צעדים עד סוף הפרוסה של הפריים (core/idle.js), והשאר בפריים הבא
  const sync = ctx.sync ?? ctx.test;
  const drive = (it) => new Promise((res, rej) => {
    const go = (deadline) => { try { for (;;) { const s = it.next(); if (s.done) { res(s.value); return false; } if (!sync && performance.now() >= deadline) return true; } } catch (e) { rej(e); return false; } };
    if (sync) go(0); else ctx.defer(go, { maxWaitMs: 400 });
  });
  const breathe = () => drive((function* () { yield; })());
  const group = new THREE.Group(); group.name = 'city-fortress-near';
  const facade = env.mats.facade, tmp = [];
  const mk = (geo, name, recv = true, mat = facade) => { const q = new THREE.Mesh(geo, mat); q.name = name; q.matrixAutoUpdate = false; q.userData.tcShadowSet = true; q.castShadow = false; q.receiveShadow = recv; group.add(q); tmp.push(geo); return q; };
  const parts = await drive(buildOutside()), G = parts[0][1];
  // עמודים ולוחות גב לשלטים, תורן הדגל, מסגרת לוח הנוף
  const m = new Mesher(fortFrame, G); m.set({ mode: OUT, kind: K.FINE, pat: 0, light: 0.4 });
  const signAt = SIGNS.map(([a, b, y, d]) => { const l = Math.hypot(d[0], d[1]); return { a, b, y: (y == null ? groundAt(a, b) : y), na: d[0] / l, nb: d[1] / l, w: 1.7, h: 1.06, up: 1.45 }; });
  for (const s of signAt) { const u = [-s.nb, s.na]; for (const k of [-0.72, 0.72]) m.beam([s.a + u[0] * k - s.na * 0.05, s.y - 0.3, s.b + u[1] * k - s.nb * 0.05], [s.a + u[0] * k - s.na * 0.05, s.y + 2.05, s.b + u[1] * k - s.nb * 0.05], 0.1, C.woodD); m.slab(s.a - s.na * 0.035 + u[0] * 0.87, s.b - s.nb * 0.035 + u[1] * 0.87, s.a - s.na * 0.035 - u[0] * 0.87, s.b - s.nb * 0.035 - u[1] * 0.87, 0.03, s.y + s.up - 0.55, s.y + s.up + 0.55, C.woodD); }
  const pole = [KEEP.a + KEEP.h - 0.5, KEEP.b + KEEP.h - 0.5], py = Y + KEEP.top; m.cyl(pole[0], py, pole[1], 0.09, 0.05, 8.2, 8, C.white, { light: 0.5 }); m.cyl(pole[0], py + 8.2, pole[1], 0.13, 0.02, 0.22, 8, C.ochre, { light: 0.5 });
  const vb = [61.1, -1.1]; // לוח הנוף — שולחן נטוי ליד המעקה
  m.box(vb[0] - 0.12, Y, vb[1] - 1.5, vb[0] + 0.12, Y + 0.8, vb[1] - 1.3, C.iron); m.box(vb[0] - 0.12, Y, vb[1] + 1.3, vb[0] + 0.12, Y + 0.8, vb[1] + 1.5, C.iron);
  // הסלע וכל המבנים — רשת אחת (קריאת ציור אחת)
  const all = new Geo(rock.count + parts.reduce((s, q) => s + q[1].count, 0)); all.append(rock); for (const q of parts) { all.append(q[1]); await breathe(); }
  const main = mk(await drive(all.buildSteps()), 'fortress-main'); await breathe();
  const Gc = await drive(buildCistern()), cist = mk(await drive(Gc.buildSteps()), 'fortress-cistern', false); await breathe();

  // שלטים ודגל — רשת אחת
  const { tex, cells } = await drive(drawSigns(world)); await breathe();
  const Ps = [], Ns = [], Us = [], Es = [];
  const quad = (p, n, c, em) => { const uv = [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]]; for (const i of [0, 1, 2, 0, 2, 3]) { Ps.push(...p[i]); Ns.push(...n); Us.push(...uv[i]); Es.push(...em); } };
  const WP = (a, y, b) => { const p = fortW(a, b); return [p[0], y, p[1]]; }, WN = (a, y, b) => [FORT.ax * a - FORT.az * b, y, FORT.az * a + FORT.ax * b];
  signAt.forEach((s, i) => { const u = [s.nb, -s.na], w = s.w / 2, h = s.h / 2, p = (k, v) => WP(s.a + s.na * 0.004 + u[0] * k * w, s.y + s.up + v * h, s.b + s.nb * 0.004 + u[1] * k * w); quad([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], WN(s.na, 0, s.nb), cells[i], [0.12, 0.6]); });
  { const p = (k, v) => WP(vb[0] + v * 0.3, Y + 0.95 + v * 0.16, vb[1] + k * 1.7); quad([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], WN(-0.4, 0.9, 0), cells[SIGNS.length], [0.15, 0.6]); quad([p(1, -1), p(-1, -1), p(-1, 1), p(1, 1)], WN(0.4, -0.9, 0), [0.001, 0.001, 0.002, 0.002], [0, 0]); }
  const f0 = Ps.length / 3, NX = 10, NY = 5, FW = 5.4, FH = 3.3, fc = cells[SIGNS.length + 1], base = [];
  for (const sd of [1, -1]) for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], o = sd > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const k of o) { const [s, t] = [q[k][0] / NX, q[k][1] / NY]; base.push([s, t, sd]); Ps.push(0, 0, 0); Ns.push(0, 0, 1); Us.push(fc[0] + (fc[2] - fc[0]) * (sd > 0 ? 1 - s : s), fc[1] + (fc[3] - fc[1]) * t); Es.push(0.3, 0.55); } }
  const sg = signGeometry(Ps, Ns, Us, Es), signs = mk(sg, 'fortress-signs', true, signMaterial(tex)); { const c = fortW(0, 0); sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(c[0], Y, c[1]), 130); }
  const fp = fortW(pole[0], pole[1]);
  function wave(t) {
    const A = sg.attributes.position.array, N = sg.attributes.normal.array, wa = 0.7 + Math.sin(t * 0.13) * 0.25, dx = Math.sin(wa), dz = -Math.cos(wa);
    base.forEach(([s, u, sd], i) => { const k = (f0 + i) * 3, ph = s * 6.2 - t * 4.6 + u * 0.7, z = Math.sin(ph) * 0.26 * s, r = s * FW * 0.96, sag = s * s * 0.22, c = Math.cos(ph) * 0.45 * s; A[k] = fp[0] + dx * r - dz * z; A[k + 1] = py + 4.7 + u * FH - sag + Math.sin(ph * 0.7) * 0.05 * s; A[k + 2] = fp[1] + dz * r + dx * z; const nx = (-dz - dx * c) * sd, nz = (dx - dz * c) * sd, l = Math.hypot(nx, nz); N[k] = nx / l; N[k + 1] = 0; N[k + 2] = nz / l; });
    for (const a of [sg.attributes.position, sg.attributes.normal]) { a.clearUpdateRanges(); a.addUpdateRange(f0 * 3, base.length * 3); a.needsUpdate = true; }
  }
  wave(0); await breathe();

  // הפנס והכד — רשת אחת; כל חפץ הוא טווח קודקודים שמוזז על המעבד כשהוא זז
  const pg = new Geo(1024), props = [];
  const prop = (fn) => { const q = new Mesher({ x: 0, z: 0, ax: 1, az: 0 }, pg), o = { at: { x: 0, y: 0, z: 0 }, start: pg.count, end: 0, held: false, carry() { o.held = true; }, place(p) { o.held = false; o.move(p); }, move(p) {
    if (p.x === o.at.x && p.y === o.at.y && p.z === o.at.z) return; o.at.x = p.x; o.at.y = p.y; o.at.z = p.z;
    const a = pmesh.geometry.attributes.position; for (let v = o.start; v < o.end; v++) { a.array[v * 3] = pg.p[v * 3] + p.x; a.array[v * 3 + 1] = pg.p[v * 3 + 1] + p.y; a.array[v * 3 + 2] = pg.p[v * 3 + 2] + p.z; } a.needsUpdate = true;
  } }; q.set({ mode: IN, kind: K.FINE, pat: 0, light: 0.75 }); fn(q); o.end = pg.count; props.push(o); return o; };
  const lamp = prop((q) => { q.cyl(0, 0, 0, 0.26, 0.2, 0.08, 10, C.iron, { cap: true }); q.cyl(0, 0.08, 0, 0.17, 0.17, 0.34, 10, C.lamp, { light: 2.4 }); q.cyl(0, 0.42, 0, 0.24, 0.08, 0.16, 10, C.iron, { cap: true }); for (let i = 0; i < 4; i++) { const t = (i * TAU) / 4; q.beam([Math.cos(t) * 0.19, 0.05, Math.sin(t) * 0.19], [Math.cos(t) * 0.19, 0.45, Math.sin(t) * 0.19], 0.03, C.iron); } q.beam([-0.12, 0.62, 0], [0.12, 0.62, 0], 0.03, C.iron); q.beam([-0.12, 0.5, 0], [-0.12, 0.62, 0], 0.03, C.iron); q.beam([0.12, 0.5, 0], [0.12, 0.62, 0], 0.03, C.iron); });
  const jar = prop((q) => { const p = [[0, 0.1], [0.1, 0.2], [0.24, 0.27], [0.36, 0.25], [0.46, 0.13], [0.54, 0.1], [0.6, 0.14]], c = [C.jar, C.black, C.jarL, C.red, C.jar, C.jarL]; for (let i = 0; i + 1 < p.length; i++) q.cyl(0, p[i][0], 0, p[i][1], p[i + 1][1], p[i + 1][0] - p[i][0], 14, c[i], { light: (a, y, b, na, ny, nb) => 0.62 + 0.3 * na + 0.12 * nb }); for (let i = 0; i < 7; i++) { const t = (i * TAU) / 7; q.box(Math.cos(t) * 0.265 - 0.03, 0.27, Math.sin(t) * 0.265 - 0.03, Math.cos(t) * 0.265 + 0.03, 0.33, Math.sin(t) * 0.265 + 0.03, C.white, { light: 0.9 }); } for (const s of [-1, 1]) { q.beam([s * 0.12, 0.52, 0], [s * 0.27, 0.46, 0], 0.035, C.jar); q.beam([s * 0.27, 0.46, 0], [s * 0.25, 0.34, 0], 0.035, C.jar); } });
  const pmesh = mk(pg.build(), 'fortress-props', false); pmesh.frustumCulled = false; pmesh.visible = false; // הסינון — לפי מרחק
  const mission = createFortMission({ ctx, props: { lamp, jar }, key });

  // המטיילים
  const peds = makePedMeshes(26, 1, 'fortress-people'), crowdM = peds.near; PED_CROWDS.add(crowdM); peds.far.geometry.dispose(); group.add(crowdM); crowdM.userData.tcShadowSet = true; // רמת פירוט אחת: קריאת ציור אחת, ורק מי שבכיוון המבט
  const P = [], pp = pathPts();
  STAND.forEach(([a, b, y, t, pose, kid], i) => { const p = fortW(a, b), q = fortW(t[0], t[1]); P.push({ L: look(i, kid), x: p[0], z: p[1], y, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), pose, ph: i * 1.7, amp: 0 }); });
  ROUTES.forEach((r, i) => { const pts = (r.kind === 'path' ? pp : r.pts.map((q) => [q[0], q[1], Y])).map((q) => [...fortW(q[0], q[1]), q[2]]), S = [0]; for (let k = 1; k < pts.length; k++) S.push(S[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); P.push({ L: look(i + 40, r.kid), route: { pts, S, len: S[S.length - 1], v: r.v, off: (r.t0 ?? i * 0.2) }, pose: 0, ph: 0, amp: 0.62, x: 0, y: 0, z: 0, yaw: 0 }); });
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, 'YXZ'), V3 = new THREE.Vector3(), S3 = new THREE.Vector3();
  let camObj = null;
  function crowd(t, cam, night) {
    if (!camObj) camObj = call('render', 'camera') || null;
    peds.material.userData.glow.value = night * 0.16;
    const tod = ctx.clock.tod, shut = tod > 20.5 || tod < 6.5; // בלילה המבצר סגור לקבוצות: נשארים רק שניים במרפסת
    let n = 0, idx = -1; const e = camObj ? camObj.matrixWorld.elements : null; const inside = cam.y < Y - 4 && cist.visible;
    for (const p of P) {
      idx++; if (shut && idx !== 5 && idx !== 6) continue;
      if (p.route) { const r = p.route, T = 2 * r.len, d0 = ((t * r.v + r.off * T) % T + T) % T, back = d0 > r.len, d = back ? T - d0 : d0; let k = 1; while (k < r.S.length - 1 && r.S[k] < d) k++; const a = r.pts[k - 1], b = r.pts[k], u = (d - r.S[k - 1]) / (r.S[k] - r.S[k - 1] || 1); p.x = a[0] + (b[0] - a[0]) * u; p.z = a[1] + (b[1] - a[1]) * u; p.y = a[2] + (b[2] - a[2]) * u; const w = Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0); p.yaw += Math.atan2(Math.sin(w - p.yaw), Math.cos(w - p.yaw)) * 0.12; p.ph = d * 4.4 * (back ? -1 : 1); }
      const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z, d2 = dx * dx + dy * dy + dz * dz, under = p.y < Y - 16 && p.y > Y - 19;
      if (d2 > 110 * 110 || (under && !inside && d2 > 900)) continue;
      if (e && dx * -e[8] + dy * -e[9] + dz * -e[10] < -2.5) continue; // מאחורי המצלמה
      const q = crowdM, k = n++, sc = p.L.h / 1.75;
      E3.set(0, p.yaw, 0); M4.compose(V3.set(p.x, p.pose === 1 ? p.y + 0.48 - p.L.hip * sc : p.y, p.z), Q4.setFromEuler(E3), S3.set(sc, sc, sc)).toArray(q.instanceMatrix.array, k * 16);
      putPed(q.geometry.attributes, k, p.L, p.pose === 4 ? t * 1.3 : p.ph % (TAU * 64), p.amp, p.pose, p.route ? 0 : Math.sin(t * 0.5 + p.ph) * 0.45);
    }
    { const q = crowdM; q.count = n; q.visible = n > 0; if (n) { q.instanceMatrix.needsUpdate = true; for (const a of AT) q.geometry.attributes[a].needsUpdate = true; } }
  }

  // הדמויות המלאות: המדריך (מול הקבוצה) וד"ר אלקנה
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const body = (o) => ({ height: 1.78, age: 34, build: { width: 1, belly: 0.1, shoulders: 1 }, skin: '#cf9f80', hair: { style: 'short', color: '#2e241d' }, beard: { style: 'short', color: '#2e241d' }, accessories: ['kippah'], anim: { posture: 0, energy: 0.8, gesture: 'storyteller' }, ...o });
  const guide = fortW(6.5, -6.4), elk = fortW(26.4, 22.6);
  let npcs = 0, npcT = 0;
  function people(dt) { // כל דמות בפריים אחר (בניית דמות מלאה — כמה מ"ש)
    if (npcs > 1 || (npcT -= dt) > 0) return; npcT = 0.7; let st = null; try { st = ctx.status('npc'); } catch { /* */ } if (st !== 'ok') return; npcs++;
    if (npcs === 1) {
    call('npc', 'spawn', 'fort_guide', { x: guide[0], z: guide[1], y: Y, heading: fortHeading(-3.4, -3.2), state: 'stand', look: body({ name: 'מתן', outfit: { top: 'vest', shirt: '#efe6cf', main: '#4f6b52', trousers: '#5b5140', trim: '#c9a64a', shoes: '#4a3320' }, accessories: ['kippah', 'badge', 'watch'] }) });
    } else call('npc', 'spawn', 'fort_elkana', { x: elk[0], z: elk[1], y: Y, heading: fortHeading(1, -0.9), state: 'stand', look: body({ name: 'ד"ר אלקנה', age: 58, height: 1.74, build: { width: 1.03, belly: 0.3, shoulders: 1 }, hair: { style: 'receding', color: '#b9b6b0' }, beard: { style: 'full', color: '#c4c1bb' }, glasses: { style: 'round', color: '#5a4a2a' }, outfit: { top: 'shirt', shirt: '#d9c79c', main: '#d9c79c', trousers: '#6b5b43', trim: '#6b5b43', shoes: '#4a3320' }, anim: { posture: 0.2, energy: 0.6, gesture: 'lively' } }) });
    if (npcs === 1) call('ui', 'addPlace', { id: 'fort_guide', name: 'המדריך של המבצר', sub: 'לשמוע הסבר קצר', x: guide[0], z: guide[1], r: 3.2, when: () => !ESC.on && tour < 0 && Math.abs(pos.y - Y) < 1.5 && call('player', 'mode') === 'foot' && !call('missions', 'active'), open: () => { tour = 0; tourT = 0; return true; } });
  }
  let tour = -1, tourT = 0; const pos = { x: 0, y: 0, z: 0 };
  const key4 = new THREE.Vector3();
  return {
    group, tris: (all.count + Gc.count) / 3, mission, signs: SIGNS.length, people: () => ({ shown: crowdM.count, all: P.length }), npcs: () => npcs > 1, props: { lamp, jar },
    step(dt, p) {
      if (p) { pos.x = p.x; pos.y = p.y; pos.z = p.z; }
      people(dt); mission.step(dt, p);
      if (tour >= 0 && (tourT -= dt) <= 0) { if (tour >= TOUR.length) tour = -1; else { call('ui', 'subtitle', 'מתן, המדריך', TOUR[tour], 4600); call('npc', 'gesture', 'fort_guide'); tour++; tourT = 5; } }
    },
    frame(t, cam, night, p) {
      if (!cam) return;
      const [a, b] = fortL(cam.x, cam.z), over = a > -47 && a < 8 && b > -34 && b < -9;
      cist.visible = (over && cam.y < Y + 9) || Math.hypot(a + 42, b + 14) < 30;
      const up = !(over && cam.y < Y - 7 && a > CISTERN.a0 + 1); // עמוק בבור: מה שלמעלה מוסתר ממילא
      main.visible = up;
      signs.visible = up; if (signs.visible && Math.hypot(cam.x - fp[0], cam.z - fp[1]) < 260) wave(t);
      crowd(t, cam, night);
let seen = false;
      for (const o of props) { if (o.held && p) { const h = p.heading || 0; o.move(key4.set(p.x + Math.sin(h) * 0.42 + Math.cos(h) * 0.16, p.y + 0.82, p.z - Math.cos(h) * 0.42 + Math.sin(h) * 0.16)); } if (Math.hypot(o.at.x - cam.x, o.at.y - cam.y, o.at.z - cam.z) < 35) seen = true; }
      pmesh.visible = seen;
    },
    dispose() {
      mission.leave(); call('ui', 'removePlace', 'fort_guide'); if (npcs) { call('npc', 'despawn', 'fort_guide'); call('npc', 'despawn', 'fort_elkana'); }
      for (const g of tmp) g.dispose(); PED_CROWDS.delete(crowdM); crowdM.geometry.dispose(); peds.material.dispose(); tex.dispose(); signs.material.dispose();
    },
  };
}
