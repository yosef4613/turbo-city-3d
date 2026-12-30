// מסך שעומד בעיר: קופסה, שני עמודים, ותמונה שמצוירת ב-Canvas (במשחק אין קובצי תמונה).
// המקום — ב-data/extra/items.json: poi (שם המקום), right (מטרים ימינה, כשעומדים מולו), out (מטרים אל הכביש; מינוס — הרחק ממנו), w/h — גודל.
import * as THREE from 'three';

const PX = 128; // פיקסלים למטר

export function createScreen(ctx, c) {
  const W = ctx.api('world'), poi = c && W.poi(c.poi);
  if (!poi) return null;
  const h = poi.heading || 0, out = [Math.sin(h), -Math.cos(h)], side = [Math.cos(h), Math.sin(h)]; // out — מהדלת אל הרחוב
  const x = poi.x + side[0] * -c.right + out[0] * c.out, z = poi.z + side[1] * -c.right + out[1] * c.out, y = W.heightAt(x, z);
  const cv = document.createElement('canvas'); cv.width = Math.round(c.w * PX); cv.height = Math.round(c.h * PX);
  const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;

  const group = new THREE.Group(); group.name = 'extra-screen'; group.position.set(x, y, z); group.rotation.y = Math.PI - h;
  const dark = new THREE.MeshStandardMaterial({ color: 0x23282e, roughness: 0.6, metalness: 0.4 });
  const parts = [];
  const box = (w, hh, d, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), dark); m.position.set(px, py, pz); group.add(m); parts.push(m.geometry); };
  const mid = 1.9 + c.h / 2;
  box(c.w + 0.24, c.h + 0.24, 0.18, 0, mid, 0);
  for (const s of [-1, 1]) box(0.16, 2, 0.16, s * (c.w / 2 - 0.3), 0.95, 0);
  const faceGeo = new THREE.PlaneGeometry(c.w, c.h), faceMat = new THREE.MeshBasicMaterial({ map: tex });
  const face = new THREE.Mesh(faceGeo, faceMat); face.position.set(0, mid, 0.1); group.add(face);
  ctx.api('render').add(group);

  function wrap(text, max) { // שובר טקסט לשורות
    const out = []; let line = '';
    for (const w of String(text).split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
    if (line) out.push(line);
    return out;
  }
  function draw(head, item) {
    const w = cv.width, hh = cv.height, pad = w * 0.06;
    g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillStyle = '#10243a'; g.fillRect(0, 0, w, hh);
    g.fillStyle = '#f5b700'; g.fillRect(0, 0, w, hh * 0.2);
    g.fillStyle = '#10243a'; g.font = `700 ${hh * 0.12}px Rubik, Assistant, Arial, sans-serif`; g.fillText(head, w - pad, hh * 0.105);
    if (item) {
      g.fillStyle = '#ffffff'; g.font = `700 ${hh * 0.15}px Rubik, Assistant, Arial, sans-serif`; g.fillText(item.title, w - pad, hh * 0.36, w - pad * 2);
      g.fillStyle = '#c9d8e6'; g.font = `500 ${hh * 0.1}px Rubik, Assistant, Arial, sans-serif`;
      wrap(item.text, w - pad * 2).slice(0, 3).forEach((l, i) => g.fillText(l, w - pad, hh * (0.56 + i * 0.14)));
    }
    tex.needsUpdate = true;
  }
  return {
    draw, at: () => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10 }),
    dispose() { ctx.api('render').remove(group); parts.forEach((q) => q.dispose()); faceGeo.dispose(); faceMat.dispose(); dark.dispose(); tex.dispose(); },
  };
}
