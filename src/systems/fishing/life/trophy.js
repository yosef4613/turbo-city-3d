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
    const x = W * 0.08, y = H * 0.1, iw = W * 0.84, ih = H * 0.52;
    const gr = c.createLinearGradient(0, y, 0, y + ih); gr.addColorStop(0, '#7fc4dd'); gr.addColorStop(1, '#2a6d8c'); c.fillStyle = gr; c.fillRect(x, y, iw, ih);
    drawFish(c, sp, W / 2, y + ih / 2, Math.min(iw * 0.9, ih / Math.max(0.3, sp.girth * 1.5)));
    c.fillStyle = '#2b1d08'; c.textAlign = 'center'; c.textBaseline = 'middle';
    [...rows, 'צולם ושוחרר'].forEach((t, i) => { let px = H * (i ? 0.075 : 0.1); c.font = `${i ? 600 : 900} ${px}px system-ui, Arial`; while (px > 9 && c.measureText(t).width > iw) { px -= 1; c.font = `${i ? 600 : 900} ${px}px system-ui, Arial`; } c.fillText(t, W / 2, H * (0.68 + i * 0.085)); });
  }));
  return g;
}

function mount(sp, t, w, h, name, rows) {
  if (!sp.keep) return photo(sp, w, h, name, rows);
  const g = new THREE.Group();
  g.add(canvasPlane(w, h, 768, (c, W, H) => { wood(c, W, H); brass(c, W * 0.2, H * 0.66, W * 0.6, H * 0.26, rows); }));
  const f = makeFish(sp, t.len);
  const k = (w * 0.84) / f.length; f.group.scale.multiplyScalar(k);
  f.group.position.set(0, h * 0.12, Math.min(0.09, sp.girth * w * 0.2) + 0.012);
  f.group.scale.z *= 0.6; // תבליט — לא נכנס לתוך החדר
  g.add(f.group); g.userData.fish = f; g.name = name;
  return g;
}

function medal(a, on) {
  return canvasPlane(0.13, 0.17, 256, (g, W, H) => {
    g.fillStyle = on ? '#b23a2e' : '#59616a'; g.beginPath(); g.moveTo(W * 0.3, 0); g.lineTo(W * 0.7, 0); g.lineTo(W * 0.62, H * 0.45); g.lineTo(W * 0.38, H * 0.45); g.fill();
    const gr = g.createRadialGradient(W * 0.42, H * 0.55, 4, W / 2, H * 0.62, W * 0.42); gr.addColorStop(0, on ? '#fff0b0' : '#aab3bc'); gr.addColorStop(1, on ? '#c6932b' : '#5f6770');
    g.fillStyle = gr; g.beginPath(); g.arc(W / 2, H * 0.62, W * 0.4, 0, 7); g.fill();
    g.fillStyle = on ? '#5a3c08' : '#2d343b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = a.name.split(' '); g.font = `900 ${W * 0.17}px system-ui, Arial`;
    words.forEach((t, i) => g.fillText(t, W / 2, H * 0.62 + (i - (words.length - 1) / 2) * W * 0.19));
  });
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
  (data.achievements || []).forEach((a, i) => { const m = medal(a, a.on); m.position.set((i - 2) * 0.17, 2.05, 0.004); g.add(m); });
  if (data.notebook) {
    const n = canvasPlane(0.24, 0.3, 256, (c, w, h) => {
      c.fillStyle = '#6b4a2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3ead2'; c.fillRect(16, 16, w - 32, h - 32);
      c.strokeStyle = '#9db7c6'; c.lineWidth = 2; for (let y = 90; y < h - 30; y += 24) { c.beginPath(); c.moveTo(26, y); c.lineTo(w - 26, y); c.stroke(); }
      c.fillStyle = '#1d3a4a'; c.textAlign = 'center'; c.font = '900 30px system-ui, Arial'; c.fillText('המחברת', w / 2, 52); c.fillText('של נסים', w / 2, 84);
      c.font = '700 22px system-ui, Arial'; c.fillText('אברם · נסים', w / 2, h - 62); c.fillText('ויוסף', w / 2, h - 36);
    });
    n.position.set(W * 0.5 - 0.06, 1.62, 0.006); g.add(n);
  }
  return {
    group: g,
    dispose() { g.traverse((o) => { if (o.userData.fish) o.userData.fish.dispose(); }); disposeTree(g); },
  };
}
