// הלוח החי והשעון שמעל הרציף (r7-trains): שלוש הרכבות הבאות האמיתיות של הרציף הזה (סוג, יעד, שעה וכמה זמן נשאר), לפי המקום של כל רכבת
// על הקו עכשיו. רשת אחת בקריאת ציור אחת, רק בתחנה שליד השחקן; הקנבס (512×384) מתעדכן פעם בשנייה, רק חצי בכל פעם, ורק כשמשהו השתנה.
// החומר באותה תצורה כמו אטלס הרכבות — אין תוכנית שיידר חדשה.
import * as THREE from 'three';
import { BOARD } from '../../shared/railstation.js';
import { FONT } from './train_kit.js';

const W = 512, H = 192, RANGE = 70;
const p2 = (n) => String(n).padStart(2, '0');

export function createRailBoard(R) {
  const { ctx, stations, path: P, KINDS, group } = R;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * 2; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#0b0e12'; g.fillRect(0, 0, W, H * 2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, alphaTest: 0.45, vertexColors: true, roughness: 0.5, metalness: 0 });
  // שני לוחות (רציף 1 ו-2), כל אחד משני הצדדים: 4 מרובעים
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(4 * 6 * 3), nor = new Float32Array(4 * 6 * 3), uv = new Float32Array(4 * 6 * 2);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(4 * 6 * 3).fill(1), 3));
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'rail-board'; mesh.visible = false; mesh.frustumCulled = true; group.add(mesh);
  let cur = -1, t = 0, half = 0; const pl = {}, last = ['', ''];
  function place(i) {
    const S = stations[i], q = P.at(S.s + BOARD.s, {}); let n = 0; const y0 = S.plan.y + BOARD.y, y1 = y0 + BOARD.h;
    for (let b = 0; b < 2; b++) for (const f of [1, -1]) { // f — הפאה פונה עם כיוון המסילה או נגדו
      const sg = b ? -1 : 1, lat = BOARD.lat * sg, cx = q.x - q.tz * lat + q.tx * 0.095 * f, cz = q.z + q.tx * lat + q.tz * 0.095 * f, rx = -q.tz * f * -1, rz = q.tx * f * -1; // ימינה למי שמסתכל אל הפאה
      const A = [-1, 1, 1, -1, 1, -1], B = [0, 0, 1, 0, 1, 1], v0 = b ? 0 : 0.5;
      for (let k = 0; k < 6; k++, n++) { const w = (A[k] * BOARD.w) / 2; pos[n * 3] = cx + rx * w; pos[n * 3 + 1] = B[k] ? y1 : y0; pos[n * 3 + 2] = cz + rz * w; nor[n * 3] = q.tx * f; nor[n * 3 + 2] = q.tz * f; uv[n * 2] = A[k] > 0 ? 1 : 0; uv[n * 2 + 1] = v0 + B[k] * 0.5; }
    }
    for (const k of ['position', 'normal', 'uv']) geo.attributes[k].needsUpdate = true; geo.computeBoundingSphere();
  }
  const T = (s, x, y, size, col, al, w = 800, max = 0) => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.font = `${w} ${size}px ${FONT}`; if (max) g.fillText(s, x, y, max); else g.fillText(s, x, y); };
  function draw(i, b) {
    const dir = b ? -1 : 1, L = R.departures(i), tod = ctx.clock ? ctx.clock.tod : 12, now = Math.floor(tod * 60); let key = `${i}|${b}|${now}`, n = 0;
    for (const q of L) if (q.dir === dir && n < 3 && q.t <= 360) { key += `|${q.kind}${q.to}${Math.round(q.t)}`; n++; }
    if (key === last[b]) return; last[b] = key; const y = b * H;
    g.fillStyle = '#0b0e12'; g.fillRect(0, y, W, H); g.fillStyle = '#16324a'; g.fillRect(0, y, W, 46);
    T(`רציף ${b + 1}`, W - 14, y + 25, 27, '#ffffff', 'right', 900); T(stations[i].short, W / 2 + 8, y + 25, 22, '#bfe0f5', 'center', 700, 210); T(`${p2(Math.floor(now / 60) % 24)}:${p2(now % 60)}`, 14, y + 25, 30, '#ffd36a', 'left', 900);
    n = 0; for (const q of L) { if (q.dir !== dir || n >= 3 || q.t > 360) continue; const r = y + 70 + n * 46, m = Math.round(q.t), at = now + m;
      if (n % 2) { g.fillStyle = '#131820'; g.fillRect(0, r - 23, W, 46); } g.fillStyle = KINDS[q.kind].color; g.beginPath(); g.roundRect(W - 122, r - 16, 110, 32, 7); g.fill(); T(KINDS[q.kind].name, W - 67, r + 1, 21, '#fff', 'center', 800, 100);
      T(stations[q.to] ? stations[q.to].short : '', W - 134, r + 1, 25, '#f4f1e6', 'right', 800, 200); T(m <= 1 ? 'ברציף' : m > 99 ? '' : `${m} דק׳`, 98, r + 1, 24, m <= 1 ? '#7fe08a' : '#ffb433', 'left', 900); T(`${p2(Math.floor(at / 60) % 24)}:${p2(at % 60)}`, 14, r + 1, 21, '#9fb0bd', 'left', 700); n++; }
    if (!n) T('אין רכבות בשעה הקרובה', W / 2, y + 118, 26, '#9fb0bd', 'center', 700);
    tex.needsUpdate = true;
  }
  function update(dt) {
    if ((t -= dt) > 0) return; t = 0.5; const A = ctx.api('player'); if (!A.positionInto) return; A.positionInto(pl);
    let b = -1, bd = RANGE * RANGE; for (let i = 0; i < stations.length; i++) { const S = stations[i], d = (S.x - pl.x) ** 2 + (S.z - pl.z) ** 2; if (d < bd) { bd = d; b = i; } }
    if (b !== cur) { cur = b; mesh.visible = b >= 0; if (b >= 0) { place(b); draw(b, 0); draw(b, 1); } } else if (b >= 0) { half ^= 1; draw(b, half); }
  }
  // שהחומר יתקמפל בטעינה ולא כשמגיעים לתחנה: נראה פעם אחת בפריים הראשון (מחוץ לתחנה — משולשים מנוונים)
  let warm = 2;
  return { update, frame() { if (warm > 0) { mesh.visible = --warm > 0 || cur >= 0; mesh.frustumCulled = warm <= 0; } }, night(n) { mat.emissiveIntensity = n ? 0.95 : 0.55; }, info: () => ({ station: cur >= 0 ? stations[cur].id : null, rows: last }), dispose() { group.remove(mesh); geo.dispose(); tex.dispose(); mat.dispose(); } };
}
