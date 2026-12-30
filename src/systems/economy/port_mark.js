// הסימן של טורבו בנמל (r5-econ): אחרי הקנייה של "מסוף הנמל" (co_port) רואים שהמסוף שלך —
//   · שלט ענק על גג מחסן 228, מול שער הנמל (קריא גם מהרחוב וגם מחצר המכולות)
//   · שני טורי מכולות צהובות עם הלוגו בחצר שמול השער, במקום מכולות רגילות (מעטפת על הטור הקיים — ההתנגשות של העיר נשארת)
// רשת אחת וקריאת ציור אחת, אטלס קנבס קטן, והחומר של שלטי העיר (city/signs.js — אותה תוכנית שיידר, בלי קומפילציה במשחק).
// נבנה רק כשהחברה בבעלות והשחקן עד 700 מ' מהשער; נעלם במכירה ומעבר ל-900 מ'.
//   const mark = createPortMark(ctx, () => own('co_port'));  mark.update(dt) — בכל צעד;  mark.dispose()
import * as THREE from 'three';
import { signMaterial, signGeometry } from '../city/signs.js';
import { TURBO, turboMark, turboText } from '../../shared/turbo_mark.js';

const GATE = { x: 1400, z: 2802 }, NEAR = 700, FAR = 900;
const STACKS = [115, 114];       // ערימות המכולות שפונות לשער (בנייני 'containers' ב-world.json)
const WAREHOUSE = 228;
const CW = 1024, CH = 512;
// התאים באטלס: [x, y, רוחב, גובה]
const CELL = { side: [0, 0, 1024, 216], end: [0, 220, 204, 216], top: [208, 424, 200, 84], board: [208, 220, 816, 200], steel: [412, 424, 60, 84] };

function paint(g) {
  const cell = (c) => { const [x, y, w, h] = CELL[c]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); return [w, h]; };
  // פח גלי: צלעות אנכיות בהירות וכהות
  const ribs = (w, h, n, y0 = 0) => { const p = w / n; for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(90,55,0,0.26)'; g.fillRect(i * p + p * 0.55, y0, p * 0.2, h - 2 * y0); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(i * p + p * 0.1, y0, p * 0.14, h - 2 * y0); } };
  g.fillStyle = TURBO.yellow; g.fillRect(0, 0, CW, CH);
  { // דופן המכולה (12.2 × 2.59 מ')
    const [w, h] = cell('side');
    ribs(w, h, 38, 12);
    g.fillStyle = '#c99300'; g.fillRect(0, 0, w, 11); g.fillRect(0, h - 13, w, 13); g.fillRect(0, 0, 9, h); g.fillRect(w - 9, 0, 9, h);
    g.fillStyle = TURBO.dark;
    g.beginPath(); g.moveTo(250, 13); g.lineTo(w - 200, 13); g.lineTo(w - 250, h - 14); g.lineTo(200, h - 14); g.fill();
    turboMark(g, w - 338, 108, 66);
    turboText(g, 'טורבו', 466, 112, 150, 400, TURBO.bright, 1.4);
    turboText(g, 'מסוף', w - 112, 106, 54, 130, TURBO.dark); turboText(g, 'הנמל', 118, 106, 54, 130, TURBO.dark);
    g.restore();
  }
  { // הקצה: שתי דלתות ומוטות נעילה
    const [w, h] = cell('end');
    g.fillStyle = '#c99300'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 12, w, 12); g.fillRect(0, 0, 9, h); g.fillRect(w - 9, 0, 9, h);
    g.fillStyle = 'rgba(40,25,0,0.6)'; g.fillRect(w / 2 - 2, 10, 4, h - 22);
    for (const x of [38, 74, w - 78, w - 42]) { g.fillStyle = '#e9e4d6'; g.fillRect(x, 12, 5, h - 26); }
    g.fillStyle = TURBO.dark; g.beginPath(); g.arc(w / 2, 72, 46, 0, 7); g.fill();
    turboMark(g, w / 2, 72, 31);
    g.restore();
  }
  { const [w, h] = cell('top'); ribs(w, h, 16); g.restore(); }
  { // השלט על המחסן (18 × 4.4 מ')
    const [w, h] = cell('board');
    g.fillStyle = TURBO.dark; g.fillRect(0, 0, w, h);
    g.fillStyle = TURBO.yellow; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9); g.fillRect(0, 0, 9, h); g.fillRect(w - 9, 0, 9, h);
    turboMark(g, w - 108, 104, 66);
    turboText(g, 'טורבו', w - 330, 104, 132, 290, TURBO.bright, 1.2);
    turboText(g, 'מסוף הנמל', 184, 106, 84, 300, TURBO.white);
    g.restore();
  }
  g.fillStyle = '#4a4f55'; g.fillRect(...CELL.steel);
}

const signArea = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
const mid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

function build(world, H) {
  const P = [], N = [], UV = [], EM = [];
  // מלבן: מרכז, הנורמל (אופקי או למעלה), רוחב, גובה ותא. u — משמאל לימין כמו שרואים מבחוץ
  const quad = (cx, cy, cz, n, w, h, cell, em) => {
    const [x, y, cw, ch] = CELL[cell], r = n[1] ? [1, 0, 0] : [n[2], 0, -n[0]], u = n[1] ? [0, 0, -1] : [0, 1, 0];
    const pt = (a, b) => { P.push(cx + r[0] * w * a + u[0] * h * b, cy + u[1] * h * b, cz + r[2] * w * a + u[2] * h * b); N.push(...n); UV.push((x + 1.5 + (a + 0.5) * (cw - 3)) / CW, 1 - (y + 1.5 + (0.5 - b) * (ch - 3)) / CH); EM.push(...em); };
    pt(-0.5, -0.5); pt(0.5, -0.5); pt(0.5, 0.5); pt(-0.5, -0.5); pt(0.5, 0.5); pt(-0.5, 0.5);
  };
  const box = (cx, cy, cz, L, h, W, ang, faces) => { // L לאורך ang (0 = ציר x), W לרוחב
    const c = Math.cos(ang), s = Math.sin(ang);
    quad(cx + s * -W / 2, cy, cz + c * W / 2, [-s, 0, c], L, h, faces.side, faces.em); quad(cx + s * W / 2, cy, cz - c * W / 2, [s, 0, -c], L, h, faces.back || faces.side, faces.em);
    quad(cx + c * L / 2, cy, cz + s * L / 2, [c, 0, s], W, h, faces.end, faces.em); quad(cx - c * L / 2, cy, cz - s * L / 2, [-c, 0, -s], W, h, faces.end, faces.em);
    if (faces.top) quad(cx, cy + h / 2, cz, [0, 1, 0], Math.abs(c) > 0.7 ? L : W, Math.abs(c) > 0.7 ? W : L, faces.top, faces.em);
  };
  const byId = new Map((world.buildings || []).filter((b) => b.id === WAREHOUSE || STACKS.includes(b.id)).map((b) => [b.id, b]));
  // המכולות: אותה חלוקה לתאים כמו city/landmarks.js (port) — הטור הקרוב לשער, בכל הקומות, מעטפת גדולה ב-3 ס"מ מהמכולה שבפנים
  const CON = { side: 'side', end: 'end', top: 'top', em: [0.1, 0.02] };
  for (const id of STACKS) {
    const b = byId.get(id);
    if (!b || b.style !== 'containers' || b.poly.length < 4) continue;
    const ring = signArea(b.poly) < 0 ? b.poly.slice().reverse() : b.poly, len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    let A = ring[0], B = ring[1], D = ring[3];
    if (len(ring[0], ring[1]) < len(ring[1], ring[2])) { A = ring[1]; B = ring[2]; D = ring[0]; }
    const Lx = len(A, B), Lz = len(A, D), ux = (B[0] - A[0]) / Lx, uz = (B[1] - A[1]) / Lx, vx = (D[0] - A[0]) / Lz, vz = (D[1] - A[1]) / Lz;
    const nL = Math.max(1, Math.floor(Lx / 12.5)), nW = Math.max(1, Math.floor(Lz / 2.6)), tiers = Math.max(1, Math.min(4, Math.round((b.h || 5.2) / 2.6)));
    let best = null;
    for (let i = 0; i < nL; i++) for (let j = 0; j < nW; j++) {
      const a = 6.25 * (Lx / (nL * 12.5)) * (1 + 2 * i), x = A[0] + ux * a + vx * (1.3 + j * 2.6), z = A[1] + uz * a + vz * (1.3 + j * 2.6), d = Math.hypot(x - GATE.x, z - GATE.z);
      if (!best || d < best.d) best = { x, z, d };
    }
    const y0 = H(best.x, best.z);
    for (let k = 0; k < tiers; k++) box(best.x, y0 + k * 2.6 + 1.31, best.z, 12.26, 2.62, 2.5, Math.atan2(uz, ux), k === tiers - 1 ? CON : { ...CON, top: null });
  }
  // השלט: על הגג, מעל הקיר שפונה לשער, עם רגלי פלדה
  const w = byId.get(WAREHOUSE);
  if (w) {
    const c = mid(w.poly);
    let e = null;
    w.poly.forEach((p, i) => { const q = w.poly[(i + 1) % w.poly.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d = Math.hypot(m[0] - GATE.x, m[1] - GATE.z); if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 20 && (!e || d < e.d)) e = { p, q, m, d }; });
    const L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]);
    let nx = (e.q[1] - e.p[1]) / L, nz = -(e.q[0] - e.p[0]) / L;
    if ((e.m[0] - c[0]) * nx + (e.m[1] - c[1]) * nz < 0) { nx = -nx; nz = -nz; }
    const ang = Math.atan2(-nx, nz), top = H(c[0], c[1]) + w.h, x = e.m[0] - nx * 1.2, z = e.m[1] - nz * 1.2;
    box(x, top + 3.6, z, 18, 4.41, 0.3, ang, { side: 'board', end: 'steel', top: 'steel', em: [0.3, 0.75] });
    for (const o of [-7, 0, 7]) box(x + Math.cos(ang) * o, top + 0.6, z + Math.sin(ang) * o, 0.28, 2, 0.28, ang, { side: 'steel', end: 'steel', em: [0, 0.05] });
  }
  return signGeometry(P, N, UV, EM);
}

export function createPortMark(ctx, own) {
  let mesh = null, tex = null, t = 0;
  const call = (sys, f, ...a) => { try { const A = ctx.api(sys); return A && typeof A[f] === 'function' ? A[f](...a) : null; } catch { return null; } };
  function make() {
    const world = call('world', 'data');
    if (!world || !Array.isArray(world.buildings)) return;
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    paint(cv.getContext('2d'));
    tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    mesh = new THREE.Mesh(build(world, (x, z) => call('world', 'heightAt', x, z) || 0), signMaterial(tex));
    mesh.name = 'economy-port-mark';
    mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.visible = false;
    call('render', 'add', mesh);
    // התוכנית של שלטי העיר כבר מקומפלת; prepare — ליתר ביטחון, ורק אחריה מראים (בלי תקיעה בפריים)
    const m = mesh, show = () => { if (mesh === m) m.visible = true; }, p = call('render', 'prepare', m, { timeoutMs: 3000 });
    if (p && typeof p.then === 'function') p.then(show, show); else show();
  }
  function drop() {
    if (!mesh) return;
    call('render', 'remove', mesh);
    mesh.geometry.dispose(); mesh.material.dispose(); tex.dispose();
    mesh = tex = null;
  }
  return {
    update(dt) {
      t += dt;
      if (t < 0.5) return;
      t = 0;
      let mine = false;
      try { mine = own() === true; } catch { mine = false; }
      if (!mine) { drop(); return; }
      const p = call('player', 'position');
      if (!p || !Number.isFinite(p.x)) return;
      const d = Math.hypot(p.x - GATE.x, p.z - GATE.z);
      if (!mesh && d < NEAR) make(); else if (mesh && d > FAR) drop();
    },
    shown: () => !!(mesh && mesh.visible),
    dispose: drop,
  };
}
