// פנים — דלת הזכוכית שנפתחת בחזית החנות ברחוב (קבוצה אחת, רק ליד הדלת הקרובה). החצייה עצמה — core/walkdoor.js.
// הכול מצויר בקוד על קנבס אחד: הצצה פנימה לפי סוג החנות, משקוף, ושתי כנפי זכוכית שקופות עם ידיות. חומר אחד = תוכנית שיידר אחת.
import * as THREE from 'three';
import { nightFactor } from './material.js';

const FW = 256, CH = 320, COLS = 4, ROWS = 4; // אטלס 4×4: 15 הצצות פנימה לפי סוג החנות, והתא האחרון — הכנף
const KINDS = ['shelves', 'bread', 'ice', 'tables', 'books', 'clothes', 'shoes', 'flowers', 'desk', 'cases', 'bottles', 'toys', 'barber', 'garage', 'fish'];
// סוג החדר (inside/rooms) → ציור. מה שלא כאן — מדפי מכולת
const VIEW = { bakery: 'bread', icecream: 'ice', cafe: 'tables', restaurant: 'tables', books: 'books', clothes: 'clothes', shoes: 'shoes', flowers: 'flowers', bank: 'desk', post: 'desk', hotel: 'desk', taxi: 'desk', phones: 'cases', gadgets: 'cases', optics: 'cases', judaica: 'cases', cellar: 'bottles', pharmacy: 'bottles', toys: 'toys', barber: 'barber', garage: 'garage', fish: 'fish' };
const PAL = ['#c8452f', '#2f78a8', '#e8ae36', '#4c9150', '#7f4f97', '#f3ead6', '#d9742e'];
const WALLS = { shelves: ['#fdf0d2', '#efd29c'], bread: ['#ffe9bf', '#e9b56c'], ice: ['#fdeef2', '#c9ecec'], tables: ['#f6d9a8', '#b9764a'], books: ['#ecd3a4', '#a67444'], clothes: ['#f1ede4', '#c9c2b4'], shoes: ['#f7efe0', '#d7b98f'], flowers: ['#eef7df', '#b7d79c'], desk: ['#e9f0f4', '#a9c0cf'], cases: ['#eaf3fa', '#b4cfe3'], bottles: ['#eef6ee', '#bcd6c4'], toys: ['#fff1b8', '#f7c65c'], barber: ['#eaf4f4', '#a9d0d2'], garage: ['#cfd4d8', '#8f989f'], fish: ['#e3f4fa', '#8fc8dc'] };
const FLOORS = { ice: '#e6d6cc', desk: '#c9c4b8', cases: '#cfd3d6', bottles: '#cfd3cc', garage: '#80868b', fish: '#b9c6ca', barber: '#c5c9c8', flowers: '#c8b795', clothes: '#a98a68' };
function inside(g, k) {
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, O = (c, x, y, a, b = a) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }, P = (c, ...q) => { g.fillStyle = c; g.beginPath(); q.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.fill(); };
  const [w0, w1] = WALLS[k], fl = FLOORS[k] || '#c08f5a'; let q = g.createLinearGradient(0, 0, 0, 226); q.addColorStop(0, w0); q.addColorStop(1, w1); R(q, 0, 0, FW, 226);
  R(fl, 0, 226, FW, 94); g.strokeStyle = 'rgba(0,0,0,.13)'; g.lineWidth = 2; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(128 + i * 26, 226); g.lineTo(128 + i * 58, 320); g.stroke(); } for (const y of [240, 264]) { g.beginPath(); g.moveTo(0, y); g.lineTo(FW, y); g.stroke(); }
  const shelf = (x, y, w, c = '#7a5030') => R(c, x, y, w, 5), counter = (y, c, top, x = 34, w = 188) => { R('rgba(0,0,0,.2)', x - 4, y + 66, w + 8, 8); R(c, x, y + 8, w, 60); R(top, x - 6, y, w + 12, 9); };
  if (k === 'shelves') { for (const x0 of [18, 152]) for (let r = 0; r < 4; r++) { const y = 84 + r * 38; shelf(x0, y + 25, 86); for (let i = 0; i < 7; i++) { const c = PAL[(i * 3 + r + x0) % 7], x = x0 + 3 + i * 12; if ((i + r) % 3) R(c, x, y + 6, 10, 19); else O(c, x + 5, y + 17, 5.5, 8); } } counter(212, '#3f7f55', '#e8d3a4', 84, 88); }
  if (k === 'bread') { for (let r = 0; r < 3; r++) { const y = 78 + r * 38; shelf(26, y + 28, 204); for (let i = 0; i < 8; i++) { const x = 40 + i * 25; if (r === 1) for (let j = 0; j < 3; j++) O(j % 2 ? '#c47d33' : '#a9601f', x - 7 + j * 7, y + 20, 7, 8); else { O('#b06a28', x, y + 18, 11, 10); O('#d89a50', x - 1, y + 14, 7, 4); } } } counter(206, '#8a5530', '#f3dfb6'); R('#fff3d6', 44, 222, 168, 40); for (let i = 0; i < 7; i++) O('#cf8a3e', 58 + i * 23, 250, 10, 7); }
  if (k === 'ice') { R('#f08aa4', 60, 72, 136, 60); const C = ['#fff3dd', '#f7a8bd', '#8a5636', '#a9dcb0', '#f7d35e', '#b8a2e0']; for (const [x, c, d] of [[92, '#f9b9ca', '#fff3dd'], [128, '#8a5636', '#a9dcb0'], [164, '#fff3dd', '#f7a8bd']]) { P('#d99a50', [x - 11, 104], [x + 11, 104], [x, 128]); O(c, x, 98, 12); O(d, x, 84, 9); } counter(190, '#f3f6f6', '#ffffff', 22, 212); R('#cfe9ee', 30, 204, 196, 34); for (let i = 0; i < 6; i++) { O(C[i], 48 + i * 32, 214, 14, 9); O('rgba(255,255,255,.45)', 45 + i * 32, 210, 5, 3); } R('#f08aa4', 22, 246, 212, 8); }
  if (k === 'tables') { R('#5e3823', 14, 150, 228, 76); R('#f4e6c6', 88, 82, 80, 44); g.strokeStyle = '#7a4a2a'; g.lineWidth = 5; g.strokeRect(88, 82, 80, 44); for (let i = 0; i < 3; i++) R('#a88a64', 98, 93 + i * 10, 60 - i * 12, 3); for (const [x, y, s] of [[68, 212, 0.8], [188, 212, 0.8], [128, 246, 1.15]]) { O('rgba(0,0,0,.22)', x, y + 46 * s, 46 * s, 7 * s); for (const d of [-1, 1]) { R('#8c4f2b', x + d * 44 * s - 7 * s, y - 14 * s, 14 * s, 34 * s); R('#6f3c20', x + d * 44 * s - 7 * s, y + 20 * s, 4 * s, 26 * s); R('#6f3c20', x + d * 44 * s + 3 * s, y + 20 * s, 4 * s, 26 * s); } R('#4e2c18', x - 3 * s, y + 8 * s, 6 * s, 38 * s); O('#fff7e6', x, y + 6 * s, 34 * s, 9 * s); O('#c8452f', x - 10 * s, y + 3 * s, 6 * s, 4 * s); O('#ffffff', x + 11 * s, y + 3 * s, 7 * s, 3 * s); } }
  if (k === 'books') for (let r = 0; r < 5; r++) { const y = 72 + r * 32; shelf(16, y + 27, 224, '#5d3820'); for (let i = 0; i < 26; i++) { const h = 17 + ((i * 7 + r * 5) % 9); R(PAL[(i * 3 + r * 2) % 7], 19 + i * 8.5, y + 27 - h, 7, h); } }
  if (k === 'books') counter(236, '#6b4428', '#c99455', 74, 108);
  if (k === 'clothes') { for (const [x0, y0] of [[20, 86], [140, 86], [20, 164], [140, 164]]) { R('#8b9096', x0, y0, 96, 4); for (let i = 0; i < 6; i++) { const x = x0 + 9 + i * 15.5, c = ['#1f2a3c', '#e9eef2', '#3a3f46', '#7a5a3c', '#2f4f74', '#f3ead6'][(i + (y0 > 100 ? 2 : 0)) % 6]; P(c, [x - 6, y0 + 8], [x + 6, y0 + 8], [x + 7, y0 + 54], [x - 7, y0 + 54]); R('rgba(0,0,0,.18)', x + 4, y0 + 10, 3, 44); } } counter(236, '#5b4632', '#d8c19a', 84, 88); }
  if (k === 'shoes') { for (let r = 0; r < 5; r++) { const y = 74 + r * 32; shelf(20, y + 24, 216, '#b48a5a'); for (let i = 0; i < 7; i++) { const x = 28 + i * 30, c = ['#23262b', '#6b3f22', '#1f2a3c', '#8a5a34'][(i + r) % 4]; P(c, [x, y + 9], [x + 9, y + 9], [x + 13, y + 16], [x + 23, y + 19], [x + 23, y + 23], [x, y + 23]); } } R('#8f3a34', 78, 262, 100, 18); R('#5f2723', 84, 280, 8, 18); R('#5f2723', 164, 280, 8, 18); }
  if (k === 'flowers') for (const [y, n, s] of [[118, 6, 0.8], [176, 6, 1], [246, 5, 1.25]]) for (let i = 0; i < n; i++) { const x = 128 + (i - (n - 1) / 2) * 40 * (0.9 + s * 0.12), c = PAL[(i * 2 + n + (y & 3)) % 5]; P('#c0703c', [x - 13 * s, y + 8 * s], [x + 13 * s, y + 8 * s], [x + 9 * s, y + 32 * s], [x - 9 * s, y + 32 * s]); O('#3f8a45', x, y, 18 * s, 14 * s); for (const [a, b] of [[-9, -6], [0, -12], [9, -5], [-3, 0], [6, 3]]) { O(c, x + a * s, y + b * s, 6 * s); O('#ffe27a', x + a * s, y + b * s, 2 * s); } }
  if (k === 'desk') { R('#2b5f82', 52, 84, 152, 52); R('#ffffff', 74, 100, 108, 6); R('#bfe0f2', 90, 114, 76, 5); counter(190, '#7c5636', '#e6cfa4', 26, 204); for (const x of [70, 164]) { R('#23303a', x, 166, 34, 22); R('#8fd0ee', x + 3, 169, 28, 16); } for (const x of [24, 232]) { R('#b5673c', x - 9, 208, 18, 22); O('#3f8a45', x, 188, 14, 24); } }
  if (k === 'cases') { for (const x0 of [18, 98, 178]) { R('#ffffff', x0, 82, 60, 88); for (let r = 0; r < 3; r++) { R('#8fb4cc', x0, 106 + r * 28, 60, 3); for (let i = 0; i < 3; i++) { R(['#23303a', '#c0c7cd', '#d8b04a'][(i + r) % 3], x0 + 8 + i * 17, 88 + r * 28, 11, 17); } } } counter(204, '#dfe7ec', '#ffffff', 22, 212); R('#a9d3e8', 30, 218, 196, 26); for (let i = 0; i < 9; i++) R(i % 2 ? '#23303a' : '#d8b04a', 40 + i * 20, 230, 12, 9); }
  if (k === 'bottles') { for (let r = 0; r < 4; r++) { const y = 72 + r * 34; shelf(20, y + 28, 216, '#8a6a48'); for (let i = 0; i < 13; i++) { const x = 25 + i * 16, c = ['#5a1f2e', '#2f5f44', '#d8b04a', '#e9eef0', '#3f7f9f'][(i + r * 2) % 5]; R(c, x, y + 10, 10, 18); R(c, x + 3, y + 2, 4, 9); R('#fbf3dd', x, y + 17, 10, 6); } } counter(214, '#3f7f62', '#f0ead8'); }
  if (k === 'toys') { for (let r = 0; r < 3; r++) { const y = 74 + r * 40; shelf(20, y + 32, 216, '#d9742e'); for (let i = 0; i < 6; i++) { const x = 40 + i * 35, c = PAL[(i * 2 + r) % 5]; if ((i + r) % 3 === 0) { O(c, x, y + 21, 11); O('rgba(255,255,255,.5)', x - 4, y + 17, 3); } else if ((i + r) % 3 === 1) { R(c, x - 14, y + 16, 28, 10); R(c, x - 8, y + 8, 15, 9); O('#23262b', x - 8, y + 28, 4); O('#23262b', x + 8, y + 28, 4); } else { R(c, x - 12, y + 20, 11, 12); R(PAL[(i + 2) % 5], x, y + 20, 11, 12); R(PAL[(i + 4) % 5], x - 6, y + 8, 11, 12); } } } O('#9a6233', 128, 268, 26, 24); O('#9a6233', 128, 232, 19); O('#9a6233', 113, 217, 7); O('#9a6233', 143, 217, 7); O('#e0b685', 128, 238, 9, 7); O('#1c1410', 121, 229, 2.4); O('#1c1410', 135, 229, 2.4); O('#1c1410', 128, 235, 3, 2); O('#e0b685', 128, 270, 14, 13); }
  if (k === 'barber') for (const x of [70, 186]) { R('#7c5636', x - 40, 78, 80, 88); R('#d7eef4', x - 34, 84, 68, 76); P('rgba(255,255,255,.55)', [x - 20, 84], [x - 4, 84], [x - 30, 160], [x - 34, 160], [x - 34, 130]); R('#7c5636', x - 44, 172, 88, 7); O('rgba(0,0,0,.25)', x, 286, 30, 6); R('#aab1b6', x - 3, 250, 6, 34); R('#8c2f2a', x - 24, 232, 48, 18); R('#a83a34', x - 19, 184, 38, 50); R('#23262b', x - 30, 220, 9, 7); R('#23262b', x + 21, 220, 9, 7); }
  if (k === 'garage') { R('#5a636b', 20, 78, 216, 62); for (let i = 0; i < 9; i++) R('#dfe4e7', 32 + i * 23, 88 + (i % 3) * 4, 5, 34 - (i % 4) * 5); O('rgba(0,0,0,.35)', 128, 276, 92, 11); P('#c8452f', [48, 268], [46, 226], [78, 216], [96, 182], [160, 182], [178, 216], [210, 226], [208, 268]); P('#26333f', [86, 214], [101, 188], [155, 188], [170, 214]); R('#23262b', 92, 238, 72, 14); O('#fff4c8', 68, 238, 12, 8); O('#fff4c8', 188, 238, 12, 8); R('#23262b', 52, 262, 26, 16); R('#23262b', 178, 262, 26, 16); }
  if (k === 'fish') { R('#2b7f9c', 54, 80, 148, 50); P('#e9f4f7', [92, 105], [120, 92], [150, 105], [120, 118]); P('#e9f4f7', [146, 105], [166, 93], [166, 117]); O('#2b7f9c', 106, 102, 3); counter(186, '#e6eef0', '#ffffff', 20, 216); P('#f7fcfe', [24, 194], [232, 194], [240, 236], [16, 236]); for (let i = 0; i < 10; i++) { const x = 42 + (i % 5) * 42, y = 205 + (i > 4 ? 19 : 0), c = i % 3 ? '#8fa6b2' : '#ef8f6a'; O(c, x, y, 14, 5.5); P(c, [x + 11, y], [x + 20, y - 6], [x + 20, y + 6]); O('#1c2428', x - 9, y - 1, 1.5); } }
  // מנורות
  for (const x of [58, 128, 198]) { const w = g.createRadialGradient(x, 44, 2, x, 44, 44); w.addColorStop(0, 'rgba(255,253,235,1)'); w.addColorStop(0.25, 'rgba(255,244,205,.75)'); w.addColorStop(1, 'rgba(255,238,190,0)'); g.fillStyle = w; g.fillRect(x - 44, 0, 88, 88); }
  // המשקוף
  R('#23282d', 0, 0, 12, CH); R('#23282d', FW - 12, 0, 12, CH); R('#23282d', 0, 0, FW, 16); R('#c79a45', 12, 16, FW - 24, 3); R('#3a4046', 12, CH - 7, FW - 24, 7);
}
function paint() {
  const cv = document.createElement('canvas'); cv.width = FW * COLS; cv.height = CH * ROWS; const g = cv.getContext('2d');
  const cell = (i, f) => { g.save(); g.translate((i % COLS) * FW, Math.floor(i / COLS) * CH); g.beginPath(); g.rect(0, 0, FW, CH); g.clip(); f(); g.restore(); };
  KINDS.forEach((k, i) => cell(i, () => inside(g, k)));
  // הכנף: זכוכית שקופה עם ברק אלכסוני, מסגרת וידית אנכית
  cell(KINDS.length, () => {
    g.fillStyle = 'rgba(150,190,205,.2)'; g.fillRect(0, 0, FW, CH);
    g.fillStyle = 'rgba(255,255,255,.2)'; for (const [a, w] of [[60, 44], [128, 16]]) { g.beginPath(); g.moveTo(a, 0); g.lineTo(a + w, 0); g.lineTo(a + w - 90, CH); g.lineTo(a - 90, CH); g.fill(); }
    g.fillStyle = '#2b3137'; g.fillRect(0, 0, 15, CH); g.fillRect(FW - 15, 0, 15, CH); g.fillRect(0, 0, FW, 9); g.fillRect(0, CH - 24, FW, 24); g.fillStyle = '#e8c477'; g.fillRect(FW - 44, 118, 12, 92);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
// התא באטלס → uv של מלבן (flip — תמונת ראי)
function setCell(geo, i, flip) { const a = geo.attributes.uv, c = i % COLS, r = Math.floor(i / COLS), e = 0.006, U = [0, 1, 0, 1], V = [1, 1, 0, 0]; for (let k = 0; k < 4; k++) { const u = flip ? 1 - U[k] : U[k]; a.setXY(k, (c + e + u * (1 - 2 * e)) / COLS, 1 - (r + 1 - e - V[k] * (1 - 2 * e)) / ROWS); } a.needsUpdate = true; return geo; }

/** show(d, y, room) · open(0..1) · hide() · light(tod) */
export function createStreetDoor(add) {
  const g = new THREE.Group(); g.name = 'inside-street-door'; g.visible = false;
  const mat = new THREE.MeshBasicMaterial({ map: paint(), transparent: true, side: THREE.DoubleSide, forceSinglePass: true }); // לוחות שטוחים: בשני מעברים three מחפש תוכנית מחדש 6 פעמים בכל פריים (r5-cpu)
  const back = new THREE.Mesh(setCell(new THREE.PlaneGeometry(2.14, 2.62), 0), mat); back.position.set(0, 1.31, 0.03);
  const L = new THREE.Mesh(setCell(new THREE.PlaneGeometry(0.98, 2.46), KINDS.length), mat), R = new THREE.Mesh(setCell(new THREE.PlaneGeometry(0.98, 2.46), KINDS.length, true), mat); // R — תמונת ראי: הידיות באמצע
  for (const m of [L, R]) m.position.set(0, 1.25, 0.08);
  [back, L, R].forEach((m, i) => { m.castShadow = false; m.receiveShadow = false; m.userData.tcShadowSet = true; m.renderOrder = 2 + (i ? 1 : 0); });
  g.add(back, L, R); add(g);
  // הדלת השנייה הכי קרובה (רחוב צר או פינה: מול חנות אחת, כשהדלת של אחרת קרובה יותר) — סגורה, ברשת אחת: הציור של הפנים ואחריו שתי הכנפיים
  const backUv = (geo, room) => { setCell(back.geometry, Math.max(0, KINDS.indexOf(VIEW[room] || 'shelves'))); geo.attributes.uv.array.set(back.geometry.attributes.uv.array, 0); geo.attributes.uv.needsUpdate = true; };
  const two = new THREE.Mesh(new THREE.BufferGeometry(), mat); two.name = 'inside-street-door-2'; two.visible = false; two.castShadow = two.receiveShadow = false; two.userData.tcShadowSet = true; two.renderOrder = 3;
  {
    const at = { position: [], normal: [], uv: [] }, ix = [];
    [[back, 0], [L, -0.49], [R, 0.49]].forEach(([m, x], j) => { const q = m.geometry.attributes; for (let k = 0; k < 4; k++) at.position.push(q.position.getX(k) + x, q.position.getY(k) + m.position.y, m.position.z); at.normal.push(...q.normal.array); at.uv.push(...q.uv.array); for (const i of m.geometry.index.array) ix.push(i + j * 4); });
    for (const k in at) two.geometry.setAttribute(k, new THREE.Float32BufferAttribute(at[k], k === 'uv' ? 2 : 3)); two.geometry.setIndex(ix);
  }
  add(two);
  const place = (k) => { L.position.x = -0.49 - 0.86 * k; R.position.x = 0.49 + 0.86 * k; };
  return {
    /** room — סוג החדר (catalog.js): בוחר את הציור שמבעד לדלת, בלי להעלות טקסטורה */
    show(d, y, room) { setCell(back.geometry, Math.max(0, KINDS.indexOf(VIEW[room] || 'shelves'))); g.position.set(d.x - d.nx * 1.02, y, d.z - d.nz * 1.02); g.rotation.y = Math.atan2(d.nx, d.nz); g.visible = true; place(0); }, open: place, hide() { g.visible = false; },
    /** הדלת השנייה: d — null מסתיר; photo — יש צילום של החדר עצמו, ואז בלי הציור (הצילום מצויר לפני הכנפיים) */
    second(d, y, room, photo) { two.visible = !!d; if (!d) return; two.geometry.setDrawRange(photo ? 6 : 0, Infinity); if (two.userData.at === d) return; two.userData.at = d; const u0 = back.geometry.attributes.uv.array.slice(); backUv(two.geometry, room); back.geometry.attributes.uv.array.set(u0); two.position.set(d.x - d.nx * 1.02, y, d.z - d.nz * 1.02); two.rotation.y = Math.atan2(d.nx, d.nz); two.updateMatrix(); two.updateMatrixWorld(true); },
    light(tod) { mat.color.setScalar(0.92 - 0.24 * nightFactor(tod)); }, // בלילה החשיפה בחוץ גבוהה יותר
  };
}
