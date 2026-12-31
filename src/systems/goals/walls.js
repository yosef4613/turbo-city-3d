// התמונות שתלית בבית: המסגרות עצמן הן של הבית (home.frames — house8/interior8.js מוצא להן מקום בכל גודל בית), וכאן מכסים אותן בתמונות שלך.
// כל התמונות של הביקור באטלס אחד וברשת אחת לקומה: ציור אחד, ומשתחרר ביציאה. מסגרת בלי תמונה — הנוף המצויר נשאר.
import * as THREE from 'three';
import { cover } from '../home/mine/photos.js';

const CW = 680, CH = 432, COLS = 3;
export function createWalls({ ctx, call, album }) {
  let on = false, meshes = [], mat = null, ids = [], ver = 0;
  function drop(M, m) { for (const q of M) { call('render', 'remove', q); q.geometry.dispose(); } if (m) { if (m.map) m.map.dispose(); m.dispose(); } }
  function hide() { on = false; ver++; drop(meshes, mat); meshes = []; mat = null; ids = []; }
  async function show() {
    on = true; const my = ++ver, A = album(), F = call('home', 'frames') || [], hung = A ? A.hung() : []; if (!A || !F.length) { hide(); return; }
    const L = F.map((q, i) => ({ q, id: hung[i] })).filter((e) => e.id); await A.pics.load();
    if (!L.length) { if (my === ver) { hide(); on = true; } return; }
    const rows = Math.ceil(L.length / COLS), c = document.createElement('canvas'); c.width = CW * Math.min(COLS, L.length); c.height = CH * rows; const g = c.getContext('2d'), G = new Map(), got = [];
    for (let i = 0; i < L.length; i++) {
      const { q, id } = L[i], blob = await A.pics.blob(id, 'full'); if (my !== ver) return; if (!blob) continue; let bmp = null; try { bmp = await createImageBitmap(blob); } catch { continue; } if (my !== ver) { bmp.close(); return; }
      // לכל מסגרת הפרופורציה שלה בתוך התא, כדי שהתמונה לא תימתח
      const px = (i % COLS) * CW, py = Math.floor(i / COLS) * CH, k = Math.min(CW / q.w, CH / q.h), w = Math.round(q.w * k), h = Math.round(q.h * k); cover(g, bmp, px, py, w, h); bmp.close();
      const u0 = (px + 1) / c.width, u1 = (px + w - 1) / c.width, v1 = 1 - (py + 1) / c.height, v0 = 1 - (py + h - 1) / c.height, ax = q.nz * q.w / 2, az = -q.nx * q.w / 2, y0 = q.y - q.h / 2, y1 = q.y + q.h / 2;
      if (!G.has(q.f)) G.set(q.f, { p: [], uv: [], ix: [] }); const B = G.get(q.f), n = B.p.length / 3; B.p.push(q.x - ax, y0, q.z - az, q.x + ax, y0, q.z + az, q.x + ax, y1, q.z + az, q.x - ax, y1, q.z - az); B.uv.push(u0, v0, u1, v0, u1, v1, u0, v1); B.ix.push(n, n + 1, n + 2, n, n + 2, n + 3); got.push(id);
    }
    if (!got.length) return;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshBasicMaterial({ map: t, color: 0xe6e2da, toneMapped: false, fog: false }), M = [];
    for (const B of G.values()) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); geo.setIndex(B.ix); geo.computeBoundingSphere(); const q = new THREE.Mesh(geo, m); q.name = 'goal-photo'; q.userData.shadow = false; M.push(q); }
    // קודם החדשות, ואז הישנות יורדות: בלי הבהוב כשמחליפים
    const was = meshes, wm = mat; for (const q of M) call('render', 'add', q); meshes = M; mat = m; ids = got; drop(was, wm);
  }
  return { show, hide, get on() { return on; }, shown: () => ids.slice() };
}
