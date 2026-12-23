// השלט "בבעלות טורבו" בעולם: ליד הדלת של כל נכס שקנית — שלט בולט מהקיר (רואים אותו לאורך הרחוב) ולוח ליד הדלת.
// כל השלטים יחד — רשת אחת, קנבס אחד וקריאת ציור אחת, בחומר של שלטי העיר (city/signs.js: אותה תוכנית שיידר, בלי קימפול באמצע משחק).
// נבנה מחדש רק בקנייה, במכירה ובטעינה. אין נכסים — אין רשת.
import * as THREE from 'three';
import { signMaterial, signGeometry } from '../city/signs.js';

const CW = 512, CH = 256;        // תא: השלט הבולט (למעלה) והלוח (למטה); ופס זהב לדפנות
const EM = [0.1, 0.85];          // זוהר [יום, תוספת בלילה]
const BLADE = { w: 1.5, h: 0.75, y: 2.42, out: 0.22, t: 0.08 }; // מתחת לסוכך של החנות
const PLAQUE = { w: 1.24, h: 0.62, y: 1.78, t: 0.05, side: 2.85 };
const SIDE = 1.75;               // מ' מאמצע הדלת אל הצד: השלט הבולט בצד אחד, הלוח בצד השני (בצד הראשון תלוי הלוגו של החנות)
const POST = { w: 2.1, h: 1.05, y: 2.75, side: 3.2 }; // מקום בלי קיר ליד הדלת (קניון, תחנת דלק, שדה התעופה, הנמל): שלט על עמוד
const WALL = 1.1;                // מ' מהנקודה שלפני הדלת אל הקיר (city/inside doors)

// הסמל של צוות טורבו: ברק בתוך מד סיבובים (כמו על הרכבים — vehicles/plates.js)
export function turboMark(g, cx, cy, r) {
  g.lineCap = 'butt';
  g.strokeStyle = '#ffc21a'; g.lineWidth = r * 0.2;
  g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.8, Math.PI * 1.86); g.stroke();
  g.strokeStyle = '#e8402a';
  g.beginPath(); g.arc(cx, cy, r, Math.PI * 1.9, Math.PI * 2.2); g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (const [x, y] of [[0.2, -0.78], [-0.42, 0.12], [-0.06, 0.12], [-0.2, 0.8], [0.44, -0.16], [0.08, -0.16]]) g.lineTo(cx + x * r, cy + y * r);
  g.closePath(); g.fill();
}
const FONT = '"Arial Black", Heebo, Rubik, Arial, "Liberation Sans", "DejaVu Sans", sans-serif';
function big(g, t, x, y, px, maxW, c) {
  g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = c;
  const k = Math.min(1, maxW / g.measureText(t).width);
  g.save(); g.translate(x, y); g.scale(k, 1); g.fillText(t, 0, 0); g.restore();
}
function paint(cv) {
  const g = cv.getContext('2d');
  const frame = (y, bg) => { g.fillStyle = '#f5b700'; g.fillRect(0, y, CW, CH); g.fillStyle = bg; g.fillRect(12, y + 12, CW - 24, CH - 24); };
  frame(0, '#14161a');
  turboMark(g, CW - 104, 128, 66);
  big(g, 'בבעלות', 178, 80, 66, 280, '#ffffff');
  big(g, 'טורבו', 178, 168, 104, 290, '#ffc21a');
  frame(CH, '#f7f1e2');
  g.fillStyle = '#14161a'; g.beginPath(); g.arc(CW - 104, CH + 128, 86, 0, 7); g.fill();
  turboMark(g, CW - 104, CH + 128, 56);
  big(g, 'בבעלות', 178, CH + 80, 64, 280, '#14161a');
  big(g, 'טורבו', 178, CH + 168, 100, 290, '#14161a');
  g.fillStyle = '#c99400'; g.fillRect(0, CH * 2, CW, 16);
}

/** heightAt(x, z) — גובה המדרכה. rebuild(list) — [{id, door: [x, z, nx, nz]}] של הנכסים בבעלות */
export function createOwnerSigns({ add, remove, heightAt }) {
  let mesh = null, tex = null, mat = null;
  const box = (P, N, UV, E, c, ax, half, cell, plain = false) => {
    // תיבה: c — מרכז, ax = [ציר הרוחב, ציר העובי] (אופקיים), half = [חצי רוחב, חצי גובה, חצי עובי]; cell 0/1 — התא בקנבס
    const [u, w] = ax, H = CH * 2 + 16, v0 = 1 - (CH * (cell + 1)) / H, v1 = 1 - (CH * cell) / H, ve = 8 / H;
    const at = (a, b, d) => [c[0] + u[0] * a * half[0] + w[0] * d * half[2], c[1] + b * half[1], c[2] + u[1] * a * half[0] + w[1] * d * half[2]];
    const quad = (p, n, uv) => { for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...p[k]); N.push(...n); UV.push(...uv[k]); E.push(...EM); } };
    const pole = [[0.1, ve], [0.2, ve], [0.2, ve], [0.1, ve]], face = plain ? pole : [[0, v0], [1, v0], [1, v1], [0, v1]], edge = [[0.1, ve], [0.2, ve], [0.2, ve], [0.1, ve]];
    for (const d of [1, -1]) {
      // הימין של מי שמביט אל הפאה הזאת
      const r = d * (u[0] * w[1] - u[1] * w[0]) > 0 ? 1 : -1;
      quad([at(-r, -1, d), at(r, -1, d), at(r, 1, d), at(-r, 1, d)], [w[0] * d, 0, w[1] * d], face);
    }
    for (const s of [1, -1]) {
      quad(s > 0 ? [at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)] : [at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1)], [u[0] * s, 0, u[1] * s], edge);
      quad(s > 0 ? [at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)] : [at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)], [0, s, 0], edge);
    }
  };
  function clear() { if (mesh) { remove(mesh); mesh.geometry.dispose(); mesh = null; } }
  return {
    rebuild(list) {
      clear();
      if (!list.length) return;
      if (!tex) {
        const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH * 2 + 16; paint(cv);
        tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        mat = signMaterial(tex); mat.side = THREE.DoubleSide;
      }
      const P = [], N = [], UV = [], E = [], seen = new Set();
      for (const a of list) {
        const [x, z, nx, nz] = a.door, key = x + ',' + z;
        if (seen.has(key)) continue; // שתי דירות באותה כניסה — שלט אחד
        seen.add(key);
        const tx = -nz, tz = nx;
        if (a.post) {
          const sx = x + tx * POST.side * a.post, sz = z + tz * POST.side * a.post, yp = heightAt(sx, sz);
          box(P, N, UV, E, [sx, yp + POST.y, sz], [[tx, tz], [nx, nz]], [POST.w / 2, POST.h / 2, 0.06], 0);
          box(P, N, UV, E, [sx, yp + (POST.y - POST.h / 2) / 2, sz], [[tx, tz], [nx, nz]], [0.06, (POST.y - POST.h / 2) / 2, 0.05], 1, true);
          continue;
        }
        const y = heightAt(x, z), wx = x - nx * WALL + tx * SIDE, wz = z - nz * WALL + tz * SIDE;
        const o = BLADE.out + BLADE.w / 2;
        box(P, N, UV, E, [wx + nx * o, y + BLADE.y, wz + nz * o], [[nx, nz], [tx, tz]], [BLADE.w / 2, BLADE.h / 2, BLADE.t / 2], 0);
        box(P, N, UV, E, [wx + nx * (BLADE.out / 2), y + BLADE.y + BLADE.h / 2 - 0.08, wz + nz * (BLADE.out / 2)], [[nx, nz], [tx, tz]], [BLADE.out / 2, 0.03, 0.03], 1);
        const px = x - nx * (WALL - 0.03) - tx * PLAQUE.side, pz = z - nz * (WALL - 0.03) - tz * PLAQUE.side;
        box(P, N, UV, E, [px, y + PLAQUE.y, pz], [[tx, tz], [nx, nz]], [PLAQUE.w / 2, PLAQUE.h / 2, PLAQUE.t / 2], 1);
      }
      mesh = new THREE.Mesh(signGeometry(P, N, UV, E), mat);
      mesh.name = 'owner-signs';
      mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = true;
      mesh.userData.tcShadowSet = true;
      add(mesh);
    },
    info: () => ({ on: !!mesh, tris: mesh ? mesh.geometry.attributes.position.count / 3 : 0 }),
    /** render עלה מחדש — מחזירים את הרשת לסצנה */
    readd() { if (mesh) add(mesh); },
    dispose() { clear(); if (tex) { tex.dispose(); mat.dispose(); tex = mat = null; } },
  };
}
