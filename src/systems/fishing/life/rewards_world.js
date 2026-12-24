// מה שרואים בעולם מהפרסים: התחרות במזח המרינה (לוח תוצאות ומתחרים — גברים וילד) וציור הדגים על הטנדר.
// הכול נבנה רק כשצריך (יום תחרות ובקרבת המזח · טנדר שנוהגים בו) ומשוחרר אחר כך.
import * as THREE from 'three';
import { createStanders } from '../../peds/standers.js';
import { box, mergeStatic, disposeTree } from './show.js';
import { clerkLook } from './stand.js';
import { drawFish } from './draw.js';

const texOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plane = (w, h, tex, extra) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, ...extra })); m.userData.ownMat = true; m.userData.shadow = false; return m; };

// spot — עמדת הדיג (מזח): המתחרים עומדים לצדה ופונים למים, הלוח בקצה
export function createContestScene({ call, spot, rivals }) {
  const dir = spot.dir || 0, fx = Math.sin(dir), fz = -Math.cos(dir), sx = -fz, sz = fx; // f — אל המים · s — לאורך המזח
  const at = (along, back = 0) => ({ x: spot.x + sx * along - fx * back, z: spot.z + sz * along - fz * back });
  const yOf = (p) => { const d = call('world', 'deckAt', p.x, p.z); return d != null ? d : call('world', 'heightAt', p.x, p.z) || 0; };
  const yaw = Math.PI - dir;
  const list = rivals.map((r, i) => { const p = at(-3.4 - i * 2.3, 0.1); return { x: p.x, y: yOf(p), z: p.z, yaw, L: clerkLook({ kind: r.kind, h: r.h, coat: r.coat, peot: true }) }; });
  const men = createStanders(list, 'fish-rivals');
  const group = new THREE.Group(); group.name = 'fish-contest';
  // חכות: קנה מהידיים אל המים, וחוט יורד
  for (const a of list) {
    const g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = a.yaw;
    const k = a.L.h / 1.75, rod = box(g, 0.022, 0.022, 1.9, '#3a2a1c', 0.2 * k, 1.35 * k, 1.05); rod.rotation.x = -0.42;
    box(g, 0.006, 1.7 * k, 0.006, '#e7ebee', 0.2 * k, 0.9 * k, 1.9);
    box(g, 0.26, 0.24, 0.26, '#2f6fa0', -0.35, 0.12, 0.1); // דלי
    group.add(g);
  }
  // הלוח
  const b = at(-10.6, 0.3), by = yOf(b);
  const post = new THREE.Group(); post.position.set(b.x, by, b.z); post.rotation.y = yaw + Math.PI; // פונה אל המזח
  for (const s of [-1, 1]) box(post, 0.08, 1.9, 0.08, '#5a4128', s * 0.78, 0.95, 0);
  box(post, 1.66, 1.14, 0.05, '#6b4a2c', 0, 1.62, -0.03);
  const c = document.createElement('canvas'); c.width = 512; c.height = 340;
  const tex = texOf(c), face = plane(1.56, 1.04, tex); face.position.set(0, 1.62, 0.001); post.add(face);
  group.add(post);
  mergeStatic(group);
  call('render', 'add', group); call('render', 'add', men.group);
  let shown = '';
  return {
    group, at: at(-10.6, 1.2),
    board(table, until) {
      const key = until + table.map((r) => r.name + r.kg).join('|');
      if (key === shown) return;
      shown = key;
      const g = c.getContext('2d'); g.direction = 'rtl'; g.textBaseline = 'middle';
      g.fillStyle = '#f6f1e4'; g.fillRect(0, 0, 512, 340); g.fillStyle = '#1d4f91'; g.fillRect(0, 0, 512, 74);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 38px system-ui, Arial'; g.fillText('תחרות הדיג · עד ' + until, 256, 38);
      table.forEach((r, i) => {
        const y = 116 + i * 58;
        if (r.me) { g.fillStyle = '#ffe9a8'; g.fillRect(12, y - 27, 488, 54); }
        g.fillStyle = '#2b1d08'; g.font = '800 32px system-ui, Arial'; g.textAlign = 'right'; g.fillText(`${i + 1}. ${r.name}`, 488, y);
        g.textAlign = 'left'; g.fillText(r.kg ? r.kg.toFixed(2) + ' ק״ג' : '—', 26, y);
      });
      tex.needsUpdate = true;
    },
    frame(night, t, cam) { men.frame(night, t, cam); },
    dispose() { disposeTree(group); men.group.removeFromParent(); men.dispose(); },
  };
}

// ציור על הטנדר: שלושה דגים וכיתוב, על שתי הדלתות
function mural() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#1b6a86'; g.beginPath(); g.roundRect(4, 4, 504, 192, 46); g.fill(); g.lineWidth = 7; g.strokeStyle = '#f2c14e'; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 4;
  for (const y of [128, 150]) { g.beginPath(); for (let x = 20; x <= 492; x += 8) g.lineTo(x, y + Math.sin(x / 26) * 7); g.stroke(); }
  drawFish(g, { id: 'mural-0', back: '#c0571e', belly: '#f2c14e', tail: 'fork', pattern: 'spots', girth: 0.34, peak: 1.5 }, 130, 78, 150);
  drawFish(g, { id: 'mural-1', back: '#2f4f6f', belly: '#dfe9f2', tail: 'fork', pattern: 'stripes', girth: 0.26, peak: 1.5 }, 300, 62, 170);
  drawFish(g, { id: 'mural-2', back: '#4d6b3a', belly: '#d8d2a0', tail: 'round', pattern: 'scale', girth: 0.3, peak: 1.5 }, 420, 104, 110);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '900 40px system-ui, Arial'; g.fillText('דייג הנמל · כל 24', 256, 172);
  return c;
}

export function createTruckPaint({ call }) {
  const done = new Map(); // vid → group
  let tex = null;
  return {
    paint(vid, type) {
      const have = done.get(vid), obj = call('vehicles', 'object3d', vid);
      if (!obj || (have && have.parent === obj)) return;
      if (have) disposeTree(have);
      const spec = call('vehicles', 'spec', type) || {}, half = (spec.w || 2) / 2 + 0.012;
      tex = tex || texOf(mural());
      const g = new THREE.Group(); g.name = 'fish-mural';
      let layers = null; obj.traverse((o) => { if (layers == null && o.isMesh) layers = o.layers.mask; });
      for (const s of [-1, 1]) { const m = plane(1.25, 0.49, tex, { polygonOffset: true, polygonOffsetFactor: -2 }); m.userData.ownMat = false; m.position.set(s * half, 0.86, 0); m.rotation.y = s * Math.PI / 2; g.add(m); }
      if (layers != null) g.traverse((o) => { o.layers.mask = layers; });
      obj.add(g); done.set(vid, g);
    },
    count: () => done.size,
    dispose() { for (const g of done.values()) { for (const m of g.children) { m.geometry.dispose(); m.material.dispose(); } g.removeFromParent(); } done.clear(); if (tex) tex.dispose(); tex = null; },
  };
}
