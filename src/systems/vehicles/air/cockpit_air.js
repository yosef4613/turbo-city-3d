// תא הטייס החי: שישה שעונים (מהירות, אופק, גובה, סיבוב הרוטור/המנוע, כיוון, קצב טיפוס) וההגה — רשת אחת לכל כלי, חומר אחד משותף שמאיר את עצמו (קריא גם
// בלילה). הלוחות — קנבס אחד; המחטים, האופק והמצפן — קודקודים שנכתבים ב-CPU, ורק כשקרובים.
// וגם: קנבס מספרי הזנב והסמל של טורבו סיטי.
import * as THREE from 'three';

const PI = Math.PI, SIZE = 256;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
// שעונים: ערך → זווית (0 למעלה, עם כיוון השעון)
const SWEEP = 2.35;
const spd = (v) => -SWEEP + (clamp(v, 0, 280) / 280) * SWEEP * 2, vsA = (v) => -PI / 2 + clamp(v / 12, -1, 1) * 2.6, rpmA = (v) => -SWEEP + clamp(v, 0, 1.1) / 1.1 * SWEEP * 2;

let dialTex = null, decalTex = null, dialMat = null;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const FONT = '"Heebo","Assistant","Arial Hebrew",Arial,sans-serif';

function drawDials() {
  const c = canvas(SIZE * 3, SIZE * 2), g = c.getContext('2d');
  g.fillStyle = '#0a0b0c'; g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'butt';
  const R = SIZE / 2;
  const dial = (k, f) => { g.save(); g.translate((k % 3) * SIZE + R, Math.floor(k / 3) * SIZE + R); const q = g.createRadialGradient(0, -20, 10, 0, 0, R); q.addColorStop(0, '#1c2024'); q.addColorStop(1, '#0b0d0f'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); f(); g.lineWidth = 9; g.strokeStyle = '#4b5157'; g.beginPath(); g.arc(0, 0, R - 5, 0, 7); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#07080a'; g.beginPath(); g.arc(0, 0, R - 11, 0, 7); g.stroke(); g.restore(); };
  const tick = (a, l, w, col = '#f3f1ea') => { g.save(); g.rotate(a); g.fillStyle = col; g.fillRect(-w / 2, -R + 15, w, l); g.restore(); };
  const num = (a, s, r = 74, px = 27) => { g.fillStyle = '#f3f1ea'; g.font = `700 ${px}px ${FONT}`; g.fillText(s, Math.sin(a) * r, -Math.cos(a) * r); };
  const arc = (a, b, col) => { g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R - 19, a - PI / 2, b - PI / 2); g.stroke(); };
  const label = (s, y) => { g.fillStyle = '#c9c5b8'; g.font = `600 21px ${FONT}`; g.direction = 'rtl'; g.fillText(s, 0, y); };
  dial(0, () => { arc(spd(80), spd(200), '#2fae57'); arc(spd(200), spd(250), '#e6b422'); for (let v = 0; v <= 280; v += 20) tick(spd(v), v % 40 ? 14 : 24, v % 40 ? 3 : 5); tick(spd(250), 26, 6, '#e0261d'); for (let v = 0; v <= 280; v += 40) num(spd(v), v, 72, 24); label('קמ״ש', 42); });
  // אופק: שמיים (הקרקע — מצולע שזז), סימני הטיה
  dial(1, () => { const q = g.createLinearGradient(0, -R, 0, R); q.addColorStop(0, '#1f6fc4'); q.addColorStop(1, '#63aee6'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R - 8, 0, 7); g.fill(); g.lineWidth = 17; g.strokeStyle = '#14171a'; g.beginPath(); g.arc(0, 0, R - 17, 0, 7); g.stroke(); for (const d of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) tick((d * PI) / 180, d % 30 ? 10 : 16, d % 30 ? 3 : 5); });
  dial(2, () => { for (let i = 0; i < 50; i++) tick((i / 50) * 2 * PI, i % 5 ? 11 : 22, i % 5 ? 2 : 5); for (let i = 0; i < 10; i++) num((i / 10) * 2 * PI, i, 76, 28); label('גובה מ׳', 34); });
  dial(3, () => { arc(rpmA(0.9), rpmA(1.02), '#2fae57'); for (let i = 0; i <= 11; i++) tick(rpmA(i / 10), i % 2 ? 13 : 23, i % 2 ? 3 : 5); tick(rpmA(1.04), 26, 6, '#e0261d'); for (let i = 0; i <= 10; i += 2) num(rpmA(i / 10), i * 10, 72, 24); label('סל״ד ‎%', 42); });
  dial(4, () => { for (let i = 0; i < 72; i++) tick((i / 72) * 2 * PI, i % 2 ? 9 : 17, i % 6 ? 2 : 4); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; g.save(); g.rotate(a); g.translate(0, -76); const s = { 0: 'צ', 3: 'מז', 6: 'ד', 9: 'מע' }[i]; g.fillStyle = s ? '#ffcf4a' : '#f3f1ea'; g.font = `700 ${s ? 31 : 23}px ${FONT}`; g.fillText(s || String(i * 3), 0, 0); g.restore(); } });
  dial(5, () => { for (let v = -12; v <= 12; v += 1) tick(vsA(v), v % 4 ? 10 : 22, v % 4 ? 2 : 5); for (let v = -12; v <= 12; v += 4) if (Math.abs(v) !== 12) num(vsA(v), Math.abs(v), 74, 27); num(vsA(12), 12, 74, 24); label('מ׳ לשנייה', 38); g.fillStyle = '#c9c5b8'; g.font = `600 17px ${FONT}`; g.fillText('עלייה', -30, -34); });
  g.fillStyle = '#fff'; g.fillRect(0, c.height - 9, 9, 9); // הפינה הלבנה — למחטים ולהגה
  return c;
}
export function dialMaterial() {
  if (!dialMat) {
    dialTex = new THREE.CanvasTexture(drawDials()); dialTex.colorSpace = THREE.SRGBColorSpace; dialTex.anisotropy = 4;
    dialMat = new THREE.MeshBasicMaterial({ map: dialTex, vertexColors: true }); dialMat.name = 'air-dials';
  }
  return dialMat;
}
/** קנבס הכיתובים: שורה לכל סוג — מספר הזנב, ולמטה הסמל */
export function decalTexture() {
  if (decalTex) return decalTex;
  const c = canvas(1024, 512), g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineJoin = 'round';
  ['טס 174', 'טס 172'].forEach((s, i) => { g.font = `800 150px ${FONT}`; g.lineWidth = 16; g.strokeStyle = i ? '#f4f2ea' : '#1b2027'; const y = 84 + i * 170; g.strokeText(s, 512, y); g.fillStyle = i ? '#1b2027' : '#f4f2ea'; g.fillText(s, 512, y); });
  // הסמל: שלט עגול־פינות כהה, חץ זהב ושם העיר
  g.translate(512, 430); g.fillStyle = '#1b2027'; g.beginPath(); g.roundRect(-236, -72, 472, 144, 34); g.fill(); g.lineWidth = 6; g.strokeStyle = '#f4f2ea'; g.stroke();
  g.fillStyle = '#f4f2ea'; g.font = `800 78px ${FONT}`; g.fillText('טורבו סיטי', 34, 6);
  g.fillStyle = '#f2ad16'; for (const x of [-206, -176]) { g.beginPath(); g.moveTo(x + 36, -30); g.lineTo(x + 14, 0); g.lineTo(x + 36, 30); g.lineTo(x + 20, 30); g.lineTo(x - 2, 0); g.lineTo(x + 20, -30); g.fill(); }
  decalTex = new THREE.CanvasTexture(c); decalTex.colorSpace = THREE.SRGBColorSpace; decalTex.anisotropy = 4;
  return decalTex;
}

/** לוח הכיתובים על הגוף (שני הצדדים): צמוד לעקמומיות; hullX(z, y) — חצי הרוחב */
export function decalGeometry(list, hullX, row) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const d of list) for (const s of [-1, 1]) {
    const cz = d.cz != null ? d.cz : (d.z[0] + d.z[1]) / 2, nx = 10, ny = 3, b = pos.length / 3;
    const [u0, u1, v0, v1] = d.k === 'num' ? [0.18, 0.82, 1 - (84 + row * 170 + 82) / 512, 1 - (84 + row * 170 - 82) / 512] : [(512 - 242) / 1024, (512 + 242) / 1024, 1 - 508 / 512, 1 - 352 / 512];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const k = i / nx - 0.5, q = j / ny - 0.5, z = cz + k * d.w * -s, y = d.y + q * d.h; // מהצד הזה הטקסט נקרא משמאל לימין על המסך
      const e = 0.02, x = hullX(z, y), xy = (hullX(z, y + e) - hullX(z, y - e)) / (2 * e), xz = (hullX(z + e, y) - hullX(z - e, y)) / (2 * e), l = Math.hypot(1, xy, xz);
      pos.push(s * (x + 0.007 / l), y - (0.007 * xy) / l, z - (0.007 * xz) / l); nor.push(s / l, -xy / l, -xz / l); uv.push(u0 + (u1 - u0) * (k + 0.5), v0 + (v1 - v0) * (q + 0.5));
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

// ---------- הרשת החיה ----------
const FAN = 28, HN = 12; // קודקודי עיגול השעון · קודקודי קשת הקרקע באופק
/** בונה פעם אחת לסוג; make() — מופע (מערך המקומות שלו, השאר משותף) */
export function cockpitKit(m) {
  const { o, tilt, r, dx, dy, pos } = m.dials, S = m.stick; // pos — [x, y, רדיוס] לכל שעון (המסכים של דגמי החנות); בלי stick — ההגה הוא חלק מהדגם
  const up = [0, Math.cos(tilt), Math.sin(tilt)], nr = [0, -Math.sin(tilt), Math.cos(tilt)];
  const P = [], U = [], C = [], W = [4 / 768, 4 / 512];
  const at = (k) => (pos ? pos[k] : [((k % 3) - 1) * dx, (k < 3 ? 0.5 : -0.5) * dy]), rk = (k) => (pos ? pos[k][2] : r);
  // נקודה במישור הלוח (x ימינה, y למעלה, h — מעל הלוח)
  const w3 = (x, y, h) => [o[0] + x, o[1] + up[1] * y + nr[1] * h, o[2] + up[2] * y + nr[2] * h];
  const add = (p, u, c) => { P.push(...p); U.push(...u); C.push(...c); };
  const parts = {};
  const uvOf = (k, x, y) => [((k % 3) + 0.5 + x * 0.5) / 3, 1 - (Math.floor(k / 3) + 0.5 - y * 0.5) / 2];
  const ring = (k) => { const [cx, cy] = at(k), r = rk(k), b = P.length / 3; for (let i = 0; i < FAN; i++) { const a = (i / FAN) * 2 * PI, e = ((i + 1) / FAN) * 2 * PI; for (const [x, y] of [[0, 0], [Math.cos(a), Math.sin(a)], [Math.cos(e), Math.sin(e)]]) add(w3(cx + x * r, cy + y * r, 0), uvOf(k, x, y), [1, 1, 1]); } return b; };
  for (let k = 0; k < 6; k++) { const b = ring(k); if (k === 4) parts.rose = b; }
  // קרקע האופק: מניפה של HN משולשים (החלק מתחת לקו)
  const solid = (n, c) => { const b = P.length / 3; for (let i = 0; i < n; i++) add([0, 0, 0], W, c); return b; };
  parts.ground = solid(HN * 3, [0.3, 0.16, 0.06]); parts.hline = solid(6, [0.95, 0.95, 0.92]);
  const quad = (pts, c, h) => { for (const i of [0, 1, 2, 0, 2, 3]) add(w3(pts[i][0], pts[i][1], h), W, c); };
  // סימן המטוס (קבוע) וחץ הכיוון במצפן
  { const [cx, cy] = at(1), y = [1, 0.62, 0.04], q = rk(1); quad([[cx - q * 0.55, cy - q * 0.03], [cx - q * 0.16, cy - q * 0.03], [cx - q * 0.16, cy + q * 0.03], [cx - q * 0.55, cy + q * 0.03]], y, 0.004); quad([[cx + q * 0.16, cy - q * 0.03], [cx + q * 0.55, cy - q * 0.03], [cx + q * 0.55, cy + q * 0.03], [cx + q * 0.16, cy + q * 0.03]], y, 0.004); quad([[cx - q * 0.04, cy - q * 0.04], [cx + q * 0.04, cy - q * 0.04], [cx + q * 0.04, cy + q * 0.04], [cx - q * 0.04, cy + q * 0.04]], y, 0.004); }
  { const [cx, cy] = at(4), y = [1, 0.62, 0.04], q = rk(4), P2 = (x, v) => [cx + x * q, cy + v * q]; // חץ כיוון: שני צדי ראש וגוף (r10-planes: היה סימן בצורת צלב)
    for (const e of [-1, 1]) quad([P2(0, 0.46), P2(0, 0.2), P2(e * 0.24, -0.02), P2(e * 0.27, 0.08)], y, 0.003); quad([P2(-0.035, -0.42), P2(0.035, -0.42), P2(0.035, 0.24), P2(-0.035, 0.24)], y, 0.003); }
  // מחטים: [שעון, אורך, רוחב, צבע, גובה מעל הלוח]
  const ND = [['spd', 0, 0.8, 0.05, [0.98, 0.96, 0.9], 0.003], ['alt1', 2, 0.5, 0.075, [0.98, 0.96, 0.9], 0.003], ['alt', 2, 0.82, 0.045, [0.98, 0.96, 0.9], 0.0045], ['rpm', 3, 0.8, 0.05, [0.98, 0.96, 0.9], 0.003], ['vs', 5, 0.8, 0.05, [0.98, 0.96, 0.9], 0.003]];
  const needles = ND.map(([id, k, l, w, c, h]) => ({ id, c: at(k), l: l * rk(k), w: w * rk(k), h, b: solid(6, c) }));
  // כיפת המרכז לכל מחט (קבועה)
  for (const k of [0, 2, 3, 5]) { const [cx, cy] = at(k), q = rk(k) * 0.11; for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI, e = ((i + 1) / 8) * 2 * PI; add(w3(cx, cy, 0.006), W, [0.16, 0.17, 0.18]); add(w3(cx + Math.cos(a) * q, cy + Math.sin(a) * q, 0.006), W, [0.1, 0.1, 0.11]); add(w3(cx + Math.cos(e) * q, cy + Math.sin(e) * q, 0.006), W, [0.1, 0.1, 0.11]); } }
  // ההגה / הסטיק: צינורות כהים עם הצללה אפויה (לא תלוי בחומר מואר)
  const s0 = P.length / 3, tube = (a, b, ra, rb, c) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), t = d.map((q) => q / l), e = Math.abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let u = cr(e, t); const ul = Math.hypot(...u); u = u.map((q) => q / ul); const v = cr(t, u), n = 7;
    const pt = (q, rr, i) => { const an = (i / n) * 2 * PI, x = Math.cos(an), y = Math.sin(an), k = [0, 1, 2].map((j) => u[j] * x + v[j] * y); return [[q[0] + k[0] * rr, q[1] + k[1] * rr, q[2] + k[2] * rr], 0.5 + 0.5 * Math.max(0, k[1]) + 0.25 * Math.max(0, k[2])]; };
    const put = ([p, s]) => add([p[0] + S.p[0], p[1] + S.p[1], p[2] + S.p[2]], W, c.map((q) => q * s));
    for (let i = 0; i < n; i++) { const A = pt(a, ra, i), B = pt(a, ra, i + 1), E = pt(b, rb, i + 1), F = pt(b, rb, i); put(A); put(B); put(E); put(A); put(E); put(F); put([b, 0.9]); put(F); put(E); }
  };
  const K = [0.055, 0.058, 0.063], KG = [0.02, 0.021, 0.023], RD = [0.5, 0.05, 0.03];
  const YD = (S && S.dx) || 0.54; // המרחק בין שני ההגאים
  if (!S) { /* ההגה הוא חלק מהדגם */ } else if (S.kind === 'cyclic') {
    // סטיק מרכזי עם מוט רוחב ושתי ידיות (כמו ב-R44)
    const h = 0.37, z = -0.1;
    tube([0, -0.2, 0.06], [0, h - 0.02, z - 0.02], 0.017, 0.014, K); tube([-0.36, h, z], [0.36, h, z], 0.012, 0.012, K);
    for (const x of [-0.36, 0.36]) { tube([x, h + 0.015, z], [x, h - 0.1, z + 0.025], 0.016, 0.019, KG); tube([x, h + 0.01, z], [x, h + 0.03, z + 0.006], 0.013, 0.008, RD); }
  } else {
    for (const s of [0, YD]) { tube([s, 0, 0], [s, 0.0, 0.2], 0.012, 0.012, [0.3, 0.31, 0.33]); tube([s, 0.0, 0.18], [s, 0.0, 0.225], 0.03, 0.026, K); for (const q of [-1, 1]) { tube([s, -0.005, 0.2], [s + q * 0.11, -0.012, 0.215], 0.013, 0.012, KG); tube([s + q * 0.11, -0.02, 0.215], [s + q * 0.135, 0.085, 0.215], 0.015, 0.013, KG); } }
  }
  const s1 = P.length / 3, base = new Float32Array(P), uvA = new THREE.Float32BufferAttribute(U, 2), colA = new THREE.Float32BufferAttribute(C, 3);
  const sphere = new THREE.Sphere(new THREE.Vector3(o[0], o[1], o[2]), 0.9);
  function make() {
    const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(base.slice(), 3), A = pos.array; pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pos); g.setAttribute('uv', uvA); g.setAttribute('color', colA); g.boundingSphere = sphere;
    const put = (i, x, y, h) => { i *= 3; A[i] = o[0] + x; A[i + 1] = o[1] + up[1] * y + nr[1] * h; A[i + 2] = o[2] + up[2] * y + nr[2] * h; };
    const hand = (n, a) => { const s = Math.sin(a), c = Math.cos(a), [cx, cy] = n.c; const q = (i, x, y) => put(n.b + i, cx + x * c + y * s, cy - x * s + y * c, n.h); const w = n.w, l = n.l; q(0, -w, -l * 0.18); q(1, w, -l * 0.18); q(2, w * 0.35, l); q(3, -w, -l * 0.18); q(4, w * 0.35, l); q(5, -w * 0.35, l); };
    let sP = 0, sR = 0;
    function update(s) {
      const v = { spd: spd(Math.abs(s.vf || 0) * 3.6), alt: ((s.alt || 0) / 100) * 2 * PI, alt1: ((s.alt || 0) / 1000) * 2 * PI, rpm: rpmA((s.spool || 0) * ((S ? S.kind === 'yoke' : m.dials.plane) ? 0.35 + 0.6 * (s.thr || 0) : 0.97)), vs: vsA(s.vs || 0) };
      for (const n of needles) hand(n, v[n.id]);
      // מצפן: הלוח מסתובב
      { const [cx, cy] = at(4), r = rk(4), y = s.yaw || 0; for (let i = 0; i < FAN; i++) { const a = (i / FAN) * 2 * PI + y, e = ((i + 1) / FAN) * 2 * PI + y; put(parts.rose + i * 3 + 1, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0); put(parts.rose + i * 3 + 2, cx + Math.cos(e) * r, cy + Math.sin(e) * r, 0); } }
      // אופק: הקו יורד כשהאף עולה, ומסתובב נגד ההטיה
      { const [cx, cy] = at(1), r = rk(1), q = r * 0.8, d = clamp((-(s.pitch || 0) / 0.6) * q, -q * 0.9, q * 0.9), rl = -(s.roll || 0), c = Math.cos(rl), n = Math.sin(rl), h = Math.acos(clamp(d / q, -1, 1)); // קשת הקרקע: מ-PI/2 + h דרך התחתית; מרכז המניפה — אמצע הקו
        const rot = (i, x, y, z) => put(i, cx + x * c - y * n, cy + x * n + y * c, z), a0 = PI / 2 + h, a1 = PI * 2.5 - h;
        for (let i = 0; i < HN; i++) { const a = a0 + ((a1 - a0) * i) / HN, e = a0 + ((a1 - a0) * (i + 1)) / HN; rot(parts.ground + i * 3, 0, d, 0.0015); rot(parts.ground + i * 3 + 1, Math.cos(a) * q, Math.sin(a) * q, 0.0015); rot(parts.ground + i * 3 + 2, Math.cos(e) * q, Math.sin(e) * q, 0.0015); }
        const L = Math.sqrt(Math.max(0, q * q - d * d)), t = r * 0.018, b = parts.hline; rot(b, -L, d - t, 0.0025); rot(b + 1, L, d - t, 0.0025); rot(b + 2, L, d + t, 0.0025); rot(b + 3, -L, d - t, 0.0025); rot(b + 4, L, d + t, 0.0025); rot(b + 5, -L, d + t, 0.0025); }
      // ההגה
      const kx = clamp(s.stickP || 0, -1, 1), kz = clamp(s.stickR || 0, -1, 1);
      if (S && Math.abs(kx - sP) + Math.abs(kz - sR) > 1e-3) {
        sP = kx; sR = kz; const X = S.p[0], Y = S.p[1], Z = S.p[2];
        if (S.kind === 'cyclic') { const ax = kx * 0.12, az = -kz * 0.1; for (let i = s0 * 3; i < s1 * 3; i += 3) { const y = base[i + 1] - Y + 0.2; A[i] = base[i] - az * y; A[i + 1] = base[i + 1]; A[i + 2] = base[i + 2] + ax * y; } } else {
          const c = Math.cos(kz * 1.1), n = -Math.sin(kz * 1.1), half = (s1 - s0) / 2; for (let i = s0; i < s1; i++) { const j = i * 3, xc = X + (i - s0 < half ? 0 : YD), x = base[j] - xc, y = base[j + 1] - Y; A[j] = xc + x * c - y * n; A[j + 1] = Y + x * n + y * c; A[j + 2] = base[j + 2] + (base[j + 2] - Z > 0.05 ? kx * 0.07 : 0); }
        }
      }
      pos.needsUpdate = true;
    }
    return { g, update };
  }
  return { make, tris: base.length / 9 };
}
