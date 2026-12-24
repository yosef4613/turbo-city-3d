// קיר השיאים בבית: לוח עץ עם דג השיא (דגם תלת־ממדי), שם, אורך, משקל ותאריך המשחק; לצדו עד שלושה לוחות קטנים,
// חמשת ההישגים כמדליות, והמחברת של נסים אחרי הסיפור. המקום: הקיר ש-house8 שומר בסלון (home.fishWall()).
import * as THREE from 'three';
import { makeFish, disposeTree } from './show.js';
import { SIZE_HE } from './state.js';
import { drawFish } from './draw.js';

function canvasPlane(w, h, px, draw) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const g = c.getContext('2d'); g.direction = 'rtl'; draw(g, c.width, c.height);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.userData.ownMat = true; m.userData.shadow = false;
  return m;
}
// לוח עץ בצורת מגן
function wood(g, W, H) {
  g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, Math.min(W, H) * 0.22);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#8e5b32'); gr.addColorStop(1, '#5c371d'); g.fillStyle = gr; g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(40,20,8,.35)';
  for (let i = 0; i < 26; i++) { g.lineWidth = 1 + (i % 3); g.beginPath(); const y = (i / 26) * H; g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 9 * Math.sin(i), W * 0.7, y - 11 * Math.cos(i * 2), W, y + 5); g.stroke(); }
  g.restore(); g.lineWidth = 7; g.strokeStyle = '#3c2210'; g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, Math.min(W, H) * 0.22); g.stroke();
  g.lineWidth = 3; g.strokeStyle = '#c9a25a'; g.beginPath(); g.roundRect(18, 18, W - 36, H - 36, Math.min(W, H) * 0.18); g.stroke();
}
function brass(g, x, y, w, h, rows) {
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#f1d587'); gr.addColorStop(1, '#b98f37');
  g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.strokeStyle = '#6f5320'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#2b1d08'; g.textAlign = 'center'; g.textBaseline = 'middle';
  rows.forEach((t, i) => { let px = h / (rows.length + 0.35) * (i ? 0.78 : 1); g.font = `${i ? 600 : 900} ${px}px system-ui, Arial`; while (px > 9 && g.measureText(t).width > w - 12) { px -= 1; g.font = `${i ? 600 : 900} ${px}px system-ui, Arial`; } g.fillText(t, x + w / 2, y + h * (i + 0.7) / (rows.length + 0.4)); });
}
const dateText = (day, dayName) => (dayName ? `יום ${day} · ${dayName}` : `יום ${day}`);

// דג ששוחרר לא תולים על לוח — תמונה ממוסגרת מלפני השחרור
function photo(sp, w, h, name, rows) {
  const g = new THREE.Group(); g.name = name;
  g.add(canvasPlane(w, h, 640, (c, W, H) => {
    c.fillStyle = '#5c371d'; c.fillRect(0, 0, W, H); c.fillStyle = '#f6f1e4'; c.fillRect(W * 0.035, W * 0.035, W * 0.93, H - W * 0.07);
    const x = W * 0.08, y = H * 0.08, iw = W * 0.84, ih = H * 0.4;
    const gr = c.createLinearGradient(0, y, 0, y + ih); gr.addColorStop(0, '#7fc4dd'); gr.addColorStop(1, '#2a6d8c'); c.fillStyle = gr; c.fillRect(x, y, iw, ih);
    drawFish(c, sp, W / 2, y + ih / 2, Math.min(iw * 0.9, ih / Math.max(0.3, sp.girth * 1.5)));
    c.fillStyle = '#2b1d08'; c.textAlign = 'center'; c.textBaseline = 'middle';
    [...rows.slice(0, 2), 'צולם ושוחרר'].forEach((t, i) => { let px = H * (i ? 0.12 : 0.15); c.font = `${i ? 700 : 900} ${px}px system-ui, Arial`; while (px > 9 && c.measureText(t).width > iw) { px -= 1; c.font = `${i ? 700 : 900} ${px}px system-ui, Arial`; } c.fillText(t, W / 2, H * (0.6 + i * 0.14)); });
  }));
  return g;
}

function mount(sp, t, w, h, name, rows) {
  if (!sp.keep) return photo(sp, w, h, name, rows);
  const g = new THREE.Group();
  g.add(canvasPlane(w, h, 768, (c, W, H) => { wood(c, W, H); brass(c, W * 0.09, H * 0.56, W * 0.82, H * 0.4, rows); }));
  const f = makeFish(sp, t.len);
  const k = (w * 0.66) / f.length; f.group.scale.multiplyScalar(k);
  f.group.position.set(0, h * 0.22, Math.min(0.09, sp.girth * w * 0.16) + 0.012);
  f.group.scale.z *= 0.6; // תבליט — לא נכנס לתוך החדר
  g.add(f.group); g.userData.fish = f; g.name = name;
  return g;
}

// מדף הגביעים: גביע לכל שיא אישי שנשבר (עד 6 על המדף), וגביעי התחרות — זהב, כסף וארד
function cup(color, k) {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.052, 0], [0.052, 0.014], [0.014, 0.024], [0.011, 0.07], [0.03, 0.082], [0.056, 0.12], [0.062, 0.17], [0.055, 0.17], [0.05, 0.125], [0.01, 0.09]].map(([r, y]) => new THREE.Vector2(r, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }));
  m.userData.ownMat = true; m.userData.shadow = false; g.add(m);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 12, Math.PI), m.material); h.position.set(s * 0.058, 0.13, 0); h.rotation.z = -s * Math.PI / 2; h.userData.shadow = false; g.add(h); }
  g.scale.setScalar(k);
  return g;
}
const METAL = ['#e9b93a', '#c9d1d8', '#b9763f'];
function shelf(g, W, data) {
  const podiums = (data.podiums || []).slice(-3), n = Math.min(data.cups || 0, 6);
  if (!n && !podiums.length) return;
  const board = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.035, 0.2), new THREE.MeshLambertMaterial({ color: '#6b452a' }));
  board.userData.ownMat = true; board.userData.shadow = false; board.position.set(0, 0.74, 0.1); g.add(board);
  const items = [...podiums.map((p) => cup(METAL[p - 1] || METAL[2], p === 1 ? 1.45 : 1.15)), ...Array.from({ length: n }, () => cup('#d8ae46', 0.85))];
  const step = Math.min(0.17, (W * 0.86) / items.length);
  items.forEach((c, i) => { c.position.set((i - (items.length - 1) / 2) * step, 0.758, 0.11); g.add(c); });
  const t = canvasPlane(W * 0.8, 0.11, 768, (c, w, h) => { c.fillStyle = '#f3e6c4'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b1d08'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${Math.round(h * 0.62)}px system-ui, Arial`; c.fillText(`שיאים אישיים: ${data.cups || 0}${podiums.length ? ' · תחרויות: ' + (data.podiums || []).length : ''}`, w / 2, h / 2); });
  t.position.set(0, 0.65, 0.015); g.add(t);
}
// מה שהסיפורים והאלבומים השאירו: החכה של נסים / חכת האספן מעל המדליות, טבעת הנחושת של הסבא, ולוח התודה מהמטבח
function keepsakes(g, W, data, top) {
  const rod = (y, color, grip) => {
    const len = W * 0.92, add = (geo, c, x) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, metalness: 0.4, roughness: 0.45 })); m.userData.ownMat = true; m.userData.shadow = false; m.rotation.z = Math.PI / 2; m.position.set(x, y, 0.04); g.add(m); };
    add(new THREE.CylinderGeometry(0.004, 0.011, len * 0.8, 8), color, -len * 0.1);
    add(new THREE.CylinderGeometry(0.019, 0.019, len * 0.2, 10), grip, len * 0.4);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14), '#aeb5bb', len * 0.27);
  };
  if (data.collectorRod) rod(top + 0.07, '#d4ab3c', '#7a1f2b');
  if (data.stories && data.stories.fish_nissim) rod(top + 0.15, '#7a5530', '#c9a26a');
  const frame = (x, y, w, h, draw) => { const m = canvasPlane(w, h, 256, draw); m.position.set(x, y, 0.008); g.add(m); };
  if (data.stories && data.stories.fish_morning) frame(-W * 0.5 - 0.04, 1.62, 0.34, 0.42, (c, w, h) => {
    c.fillStyle = '#5c371d'; c.fillRect(0, 0, w, h); c.fillStyle = '#20455c'; c.fillRect(18, 18, w - 36, h - 36);
    c.strokeStyle = '#d98d4a'; c.lineWidth = 16; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.24, 0, 7); c.stroke();
    c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, h * 0.33); c.lineTo(w / 2, h * 0.5); c.moveTo(w * 0.42, h * 0.38); c.lineTo(w * 0.58, h * 0.38); c.stroke(); c.beginPath(); c.arc(w / 2, h * 0.45, w * 0.09, 0.2, Math.PI - 0.2); c.stroke();
    c.fillStyle = '#f3e6c4'; c.textAlign = 'center'; c.font = '900 38px system-ui, Arial'; c.fillText('הדג של', w / 2, h - 70); c.fillText('הבוקר', w / 2, h - 28);
  });
  if (data.stories && data.stories.fish_kitchen) frame(-W * 0.5 - 0.04, 1.14, 0.38, 0.3, (c, w, h) => {
    c.fillStyle = '#5c371d'; c.fillRect(0, 0, w, h); c.fillStyle = '#f6f1e4'; c.fillRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#2b1d08'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 40px system-ui, Arial'; c.fillText('תודה', w / 2, h * 0.3); c.fillText('מהמטבח', w / 2, h * 0.55); c.font = '800 30px system-ui, Arial'; c.fillText('דגים לשבת', w / 2, h * 0.8);
  });
}

// לוח ההישגים: מדליה ושם בכתב שקוראים מ-2 מ' (גובה אות כ-5 ס״מ). בלי אף הישג — חמשת הראשונים באפור
function board(g, W, list) {
  const won = list.filter((a) => a.on), show = won.length ? won : list.slice(0, 5);
  const cols = 3, rows = Math.max(2, Math.ceil(show.length / cols)), bw = Math.min(1.7, W), rowH = Math.min(0.085, 0.52 / rows), bh = rows * rowH + 0.04;
  const m = canvasPlane(bw, bh, 1280, (c, w, h) => {
    c.fillStyle = '#5c371d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a25a'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
    const cw = (w - 30) / cols, ch = (h - 30) / rows;
    show.forEach((a, i) => {
      const x = w - 15 - (i % cols) * cw, y = 15 + Math.floor(i / cols) * ch + ch / 2, r = ch * 0.32;
      c.fillStyle = a.on ? '#e9b93a' : '#8b929a'; c.beginPath(); c.arc(x - r - 8, y, r, 0, 7); c.fill();
      c.fillStyle = '#fff6da'; c.textAlign = 'right'; c.textBaseline = 'middle';
      let px = ch * 0.74; const set = () => { c.font = `900 ${px}px system-ui, Arial`; }; set();
      while (px > 12 && c.measureText(a.name).width > cw - r * 2 - 34) { px -= 2; set(); }
      c.fillText(a.name, x - r * 2 - 20, y);
    });
  });
  m.name = 'fish-board';
  m.position.set(0, 1.95 + bh / 2, 0.004); g.add(m);
  return 1.95 + bh;
}

// spot: {x, y, z, nx, nz, w} (עולם; y — הרצפה) · data: {trophies:[{sp, len, kg, size, day, dayName}], achievements:[{name, on}], notebook}
export function buildTrophyWall(spot, data) {
  const g = new THREE.Group(); g.name = 'fish-trophy-wall';
  g.position.set(spot.x + spot.nx * 0.025, spot.y, spot.z + spot.nz * 0.025);
  g.rotation.y = Math.atan2(spot.nx, spot.nz);
  const W = Math.min(1.7, Math.max(0.9, spot.w - 0.1));
  const list = data.trophies;
  const best = list[0];
  if (best) {
    const m = mount(best.sp, best, W * 0.78, 0.56, 'trophy-main', [best.sp.name, `${best.len} ס״מ · ${best.kg.toFixed(1)} ק״ג · ${SIZE_HE[best.size]}`, dateText(best.day, best.dayName)]);
    m.position.set(0, 1.62, 0); g.add(m);
  }
  const small = list.slice(1, 4), sw = Math.min(0.46, W / 3 - 0.03);
  small.forEach((t, i) => {
    const m = mount(t.sp, t, sw, 0.33, 'trophy-small', [t.sp.name, `${t.len} ס״מ · ${dateText(t.day)}`]);
    m.position.set((i - (small.length - 1) / 2) * (sw + 0.05), 1.13, 0); g.add(m);
  });
  const top = board(g, W, data.achievements || []);
  shelf(g, W, data);
  keepsakes(g, W, data, top);
  if (data.notebook) {
    const n = canvasPlane(0.34, 0.42, 256, (c, w, h) => {
      c.fillStyle = '#6b4a2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3ead2'; c.fillRect(16, 16, w - 32, h - 32);
      c.strokeStyle = '#9db7c6'; c.lineWidth = 2; for (let y = 90; y < h - 30; y += 24) { c.beginPath(); c.moveTo(26, y); c.lineTo(w - 26, y); c.stroke(); }
      c.fillStyle = '#1d3a4a'; c.textAlign = 'center'; c.font = '900 42px system-ui, Arial'; c.fillText('המחברת', w / 2, 70); c.fillText('של נסים', w / 2, 118);
      c.font = '800 34px system-ui, Arial'; c.fillText('אברם · נסים', w / 2, h - 84); c.fillText('ויוסף', w / 2, h - 44);
    });
    n.position.set(W * 0.5 + 0.04, 1.62, 0.006); g.add(n);
  }
  return {
    group: g,
    dispose() { g.traverse((o) => { if (o.userData.fish) o.userData.fish.dispose(); }); disposeTree(g); },
  };
}
