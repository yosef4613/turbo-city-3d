// השלט "בבעלות טורבו" בעולם: ליד הדלת של כל נכס שקנית — שלט בולט מהקיר (רואים אותו לאורך הרחוב) ולוח ליד הדלת.
// השלטים של כל הנכסים רשומים מראש באטלס וברשת של שלטי העיר (city/signs.js, דרך city/props.js), מוסתרים עד שקונים:
// הסניפים האחרים של עסק שקנית (מאות דלתות): POOL שלטים רשומים מראש באותה רשת, ועוברים אל הסניפים שלך הקרובים לשחקן (עד SEE מ').
// אין קריאת ציור נוספת, אין חומר חדש ואין בנייה באמצע משחק. economy מדליקה אותם ב-city.ownerSigns(ids).
import * as THREE from 'three';
import { turboMark } from '../../shared/turbo_mark.js';
import { ASSETS, wallOut } from './assets.js';

const CW = 512, CH = 256;        // תא אחד לשלט הבולט ואחד ללוח; הדפנות והעמוד — מהמסגרת הזהובה של התא
const CURB = 0.12;               // המדרכה מעל הקרקע
const EM = [0.1, 0.85];          // זוהר [יום, תוספת בלילה]
const BLADE = { w: 1.5, h: 0.75, y: 2.42, out: 0.22, t: 0.08 }; // מתחת לסוכך של החנות
const PLAQUE = { w: 1.24, h: 0.62, y: 1.78, t: 0.05, side: 2.85 };
const POOL = 28, SEE = 230;      // 28 × 108 קודקודים; בגודל הזה לא רואים שלט רחוק יותר
const SIDE = 1.75;               // מ' מאמצע הדלת אל הצד: השלט הבולט בצד אחד, הלוח בצד השני (בצד הראשון תלוי הלוגו של החנות)
const POST = { w: 2.1, h: 1.05, y: 2.75, side: 3.2 }; // מקום בלי קיר ליד הדלת (קניון, תחנת דלק, שדה התעופה, הנמל): שלט על עמוד

const FONT = '"Arial Black", Heebo, Rubik, Arial, "Liberation Sans", "DejaVu Sans", sans-serif';
function big(g, t, x, y, px, maxW, c) {
  g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = c;
  const k = Math.min(1, maxW / g.measureText(t).width);
  g.save(); g.translate(x, y); g.scale(k, 1); g.fillText(t, 0, 0); g.restore();
}
const frame = (g, bg) => { g.fillStyle = '#f5b700'; g.fillRect(0, 0, CW, CH); g.fillStyle = bg; g.fillRect(12, 12, CW - 24, CH - 24); };
function paintBlade(g) {
  frame(g, '#14161a');
  turboMark(g, CW - 104, 128, 66);
  big(g, 'בבעלות', 178, 80, 66, 280, '#ffffff');
  big(g, 'טורבו', 178, 168, 104, 290, '#ffc21a');
}
function paintPlaque(g) {
  frame(g, '#f7f1e2');
  g.fillStyle = '#14161a'; g.beginPath(); g.arc(CW - 104, 128, 86, 0, 7); g.fill();
  turboMark(g, CW - 104, 128, 56);
  big(g, 'בבעלות', 178, 80, 64, 280, '#14161a');
  big(g, 'טורבו', 178, 168, 100, 290, '#14161a');
}

/** סדר הקודקודים של מרובע כך שהחזית פונה לכיוון n (החומר חד־צדדי, כמו שלטי העיר — אותה תוכנית שיידר) */
export function order(a, b, c, n) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  return (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
}

// תיבה: c — מרכז, ax = [ציר הרוחב, ציר העובי] (אופקיים), half = [חצי רוחב, חצי גובה, חצי עובי]. plain — כולה בצבע המסגרת (עמוד, זרוע)
function box(o, c, [u, w], half, plain = false) {
  const at = (a, b, d) => [c[0] + u[0] * a * half[0] + w[0] * d * half[2], c[1] + b * half[1], c[2] + u[1] * a * half[0] + w[1] * d * half[2]];
  const edge = [[0.3, 0.012], [0.4, 0.012], [0.4, 0.03], [0.3, 0.03]], face = plain ? edge : [[0, 0], [1, 0], [1, 1], [0, 1]];
  const quad = (p, n, uv) => { for (const k of order(p[0], p[1], p[2], n)) { o.P.push(...p[k]); o.N.push(...n); o.UV.push(...uv[k]); } };
  for (const d of [1, -1]) {
    const r = d * (u[0] * w[1] - u[1] * w[0]) > 0 ? 1 : -1; // הימין של מי שמביט אל הפאה הזאת
    quad([at(-r, -1, d), at(r, -1, d), at(r, 1, d), at(-r, 1, d)], [w[0] * d, 0, w[1] * d], face);
  }
  for (const s of [1, -1]) {
    quad([at(s, -1, 1), at(s, -1, -1), at(s, 1, -1), at(s, 1, 1)], [u[0] * s, 0, u[1] * s], edge);
    quad([at(-1, s, 1), at(1, s, 1), at(1, s, -1), at(-1, s, -1)], [0, s, 0], edge);
  }
}
const geometry = (o) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.UV, 2));
  return g;
};

/** השלט הבולט והלוח של דלת בקיר. (x, z) — הנקודה שלפני הדלת, y — המדרכה, WALL — המרחק לקיר */
function wallSigns(blade, plaque, x, y, z, nx, nz, WALL) {
  const tx = -nz, tz = nx, wx = x - nx * WALL + tx * SIDE, wz = z - nz * WALL + tz * SIDE, o = BLADE.out + BLADE.w / 2;
  box(blade, [wx + nx * o, y + BLADE.y, wz + nz * o], [[nx, nz], [tx, tz]], [BLADE.w / 2, BLADE.h / 2, BLADE.t / 2]);
  box(blade, [wx + nx * (BLADE.out / 2), y + BLADE.y + BLADE.h / 2 - 0.08, wz + nz * (BLADE.out / 2)], [[nx, nz], [tx, tz]], [BLADE.out / 2, 0.03, 0.03], true);
  box(plaque, [x - nx * (WALL - 0.03) - tx * PLAQUE.side, y + PLAQUE.y, z - nz * (WALL - 0.03) - tz * PLAQUE.side], [[tx, tz], [nx, nz]], [PLAQUE.w / 2, PLAQUE.h / 2, PLAQUE.t / 2]);
}

/** רישום כל השלטים באטלס של העיר, לפני board.finish(). H(x, z) — גובה הקרקע. מחזיר set(ids) — אילו נכסים בבעלות → כמה שלטים רואים */
export function registerOwnerSigns(board, H) {
  const cells = [paintBlade, paintPlaque].map((fn) => { const c = board.cell(CW, CH, fn, CW); board.cells[c].keep = true; return c; });
  const doors = new Map(); // דלת → {ids, items}; שתי דירות באותה כניסה — שלט אחד
  for (const a of ASSETS) {
    const [x, z, nx, nz] = a.door, key = x + ',' + z;
    if (doors.has(key)) { doors.get(key).ids.push(a.id); continue; }
    const tx = -nz, tz = nx, WALL = wallOut(a), blade = { P: [], N: [], UV: [] }, plaque = { P: [], N: [], UV: [] };
    if (a.post) {
      const sx = x + tx * POST.side * a.post, sz = z + tz * POST.side * a.post, y = H(sx, sz) + CURB, h = POST.y - POST.h / 2;
      box(blade, [sx, y + POST.y, sz], [[tx, tz], [nx, nz]], [POST.w / 2, POST.h / 2, 0.06]);
      box(blade, [sx, y + h / 2 - 0.1, sz], [[tx, tz], [nx, nz]], [0.06, h / 2 + 0.1, 0.05], true);
    } else {
      wallSigns(blade, plaque, x, H(x, z) + CURB, z, nx, nz, WALL);
    }
    const items = [[blade, cells[0]], [plaque, cells[1]]].filter(([o]) => o.P.length).map(([o, c]) => { const it = board.add(c, geometry(o), 0, 0, 0, 0, EM); it.toggle = it.hidden = true; return it; });
    doors.set(key, { ids: [a.id], items });
  }
  // השלטים שעוברים: דלת בראשית הצירים שפונה אל ‎+z, ובהצבה מסובבים ומזיזים את הקודקודים שלהם
  const pool = Array.from({ length: POOL }, () => {
    const o = [0, 1].map(() => ({ P: [], N: [], UV: [] })); wallSigns(o[0], o[1], 0, 0, 0, 0, 1, 1.1);
    return { key: null, sh: o, items: o.map((q, i) => { const it = board.add(cells[i], geometry(q), ASSETS[0].door[0], H(ASSETS[0].door[0], ASSETS[0].door[1]), ASSETS[0].door[1], 0, EM); it.toggle = it.hidden = it.roam = true; return it; }) };
  });
  function put(s, q) {
    const y = H(q.x, q.z) + CURB, c = q.nz, d = q.nx; // סיבוב שלוקח את ‎(0, 1)‎ אל ‎(nx, nz)
    s.items.forEach((it, i) => {
      const { P, N } = s.sh[i], pos = new Float32Array(P.length), nor = board.mesh.geometry.attributes.normal, a = it.start * 3;
      for (let k = 0; k < P.length; k += 3) {
        pos[k] = q.x + P[k] * c + P[k + 2] * d; pos[k + 1] = y + P[k + 1]; pos[k + 2] = q.z - P[k] * d + P[k + 2] * c;
        nor.setXYZ((a + k) / 3, N[k] * c + N[k + 2] * d, N[k + 1], -N[k] * d + N[k + 2] * c);
      }
      nor.addUpdateRange(a / 3 * nor.itemSize, it.count * nor.itemSize); nor.needsUpdate = true;
      it.pos = pos; board.show(it);
    });
    s.key = q.bid;
  }
  function near(list, p) {
    if (!board.mesh || !p) return;
    const want = list.map((q) => [(q.x - p.x) ** 2 + (q.z - p.z) ** 2, q]).filter((e) => e[0] < SEE * SEE).sort((a, b) => a[0] - b[0]).slice(0, POOL);
    const keep = new Set(want.map((e) => e[1].bid)), have = new Set(), free = [];
    for (const s of pool) { if (s.key != null && keep.has(s.key)) have.add(s.key); else free.push(s); }
    for (const [, q] of want) if (!have.has(q.bid)) put(free.pop(), q);
    for (const s of free) if (s.key != null) { s.key = null; for (const it of s.items) board.hide(it); }
  }
  return (ids, more = [], p = null) => {
    const own = new Set(ids);
    let n = more.length;
    near(more, p);
    for (const d of doors.values()) {
      const on = d.ids.some((id) => own.has(id));
      if (on) n++;
      for (const it of d.items) if (it.hidden === on) { if (on) board.show(it); else board.hide(it); }
    }
    return n;
  };
}
