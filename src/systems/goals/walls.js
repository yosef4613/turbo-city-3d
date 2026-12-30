// התמונות שתלית בבית (מהגלריה בטלפון): עד שלוש מסגרות על הקירות. איפה — data/home/photo_frames.json, לכל רמת פנים (tests/goals/shelf_spots.mjs --frames).
// המסגרות נבנות בכניסה לבית, בחומר של הפנים; התמונה עצמה — טקסטורה אחת לכל מסגרת, ומשתחררת ביציאה. מסגרת בלי תמונה לא מוצגת.
import * as THREE from 'three';
import { createInside, INSIDE } from '../home/inside.js';
import { K } from '../home/geom.js';

const W = 0.8, H = 0.45, B = 0.032, Y = 1.6, TW = 768;
const ROOM = { living: 'בסלון', entry: 'בכניסה', hall: 'במסדרון', lounge: 'בפינת הישיבה', office: 'בחדר העבודה', library: 'בספרייה', dining: 'בפינת האוכל', master: 'בחדר השינה', trophy: 'בחדר הגביעים', game: 'בחדר המשחקים', hobby: 'בחדר התחביבים', display: 'באולם התצוגה', kids: 'בחדר הילדים', guest: 'בחדר האורחים', kitchen: 'במטבח' };
export function createWalls({ ctx, call, cfg, album }) {
  let on = false, list = [], ver = 0;
  const spots = () => { const L = call('home', 'levels'); return (L && cfg.levels[L.int]) || []; };
  function hide() { on = false; ver++; for (const m of list) { call('render', 'remove', m.g); m.frame.geometry.dispose(); m.pic.geometry.dispose(); if (m.pic.material.map) m.pic.material.map.dispose(); m.pic.material.dispose(); } list = []; }
  async function show() {
    hide(); on = true; const my = ver, A = album(), w = call('home', 'walker'), S = spots(), hung = A ? A.hung() : []; if (!A || !w || !w.floorY) return;
    for (let i = 0; i < S.length; i++) {
      if (!hung[i]) continue; const blob = await A.pics.blob(hung[i], 'full'); if (!blob || my !== ver) { if (my !== ver) return; continue; }
      let bmp = null; try { bmp = await createImageBitmap(blob); } catch { continue; } if (my !== ver) return;
      const c = document.createElement('canvas'), s = S[i]; c.width = TW; c.height = Math.round((TW * H) / W); const q = Math.max(c.width / bmp.width, c.height / bmp.height), dw = bmp.width * q, dh = bmp.height * q; c.getContext('2d').drawImage(bmp, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh); bmp.close();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const F = createInside(2000); for (const e of [-1, 1]) { F.box(W + B * 2, B, 0.03, 0, e * (H / 2 + B / 2), 0.015, 0x3a2413, K.wood); F.box(B, H, 0.03, e * (W / 2 + B / 2), 0, 0.015, 0x3a2413, K.wood); }
      const frame = new THREE.Mesh(F.build(), INSIDE().mat), pic = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t, color: 0xe6e2da, toneMapped: false, fog: false })), g = new THREE.Group(); frame.userData.shadow = pic.userData.shadow = false; frame.name = pic.name = 'goal-photo'; pic.position.z = 0.012; g.add(frame, pic);
      g.position.set(s.x, (w.floorY[s.f] || 0) + Y, s.z); g.rotation.y = Math.atan2(s.nx, s.nz); g.updateMatrixWorld(true); list.push({ g, frame, pic, id: hung[i] }); call('render', 'add', g);
    }
  }
  return { show, hide, get on() { return on; }, shown: () => list.map((m) => m.id), names: () => { const n = {}; return spots().map((s) => { const r = ROOM[s.room] || 'בבית'; n[r] = (n[r] || 0) + 1; return n[r] > 1 ? `${r} · ${n[r]}` : r; }); } };
}
