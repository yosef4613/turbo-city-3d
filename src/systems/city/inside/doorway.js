// פנים — דלת הזכוכית שנפתחת בחזית החנות ברחוב (קבוצה אחת, רק ליד הדלת הקרובה). החצייה עצמה — core/walkdoor.js.
// הכול מצויר בקוד על קנבס אחד: הצצה חמה פנימה (מדפים, מנורה, רצפה), משקוף, ושתי כנפי זכוכית שקופות עם ידיות. חומר אחד = תוכנית שיידר אחת.
import * as THREE from 'three';
import { nightFactor } from './material.js';

const CW = 512, CH = 320, FW = 256;  // חצי שמאלי — המשקוף והפנים; חצי ימני — כנף
function paint() {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const g = cv.getContext('2d');
  // הפנים: קיר חם, מדפים עם סחורה, מנורות ורצפה
  let q = g.createLinearGradient(0, 0, 0, CH); q.addColorStop(0, '#fff0cf'); q.addColorStop(0.62, '#f0c98c'); q.addColorStop(0.72, '#a8743f'); q.addColorStop(1, '#d9a566'); g.fillStyle = q; g.fillRect(0, 0, FW, CH);
  const cols = ['#b5472f', '#2f6f8f', '#e0a83a', '#4f7f4a', '#7a4a8a', '#f1e6cf', '#c96a2e'];
  for (let r = 0; r < 4; r++) for (const x0 of [22, 164]) { const y = 74 + r * 36; g.fillStyle = '#7a5030'; g.fillRect(x0, y + 25, 72, 5); for (let i = 0; i < 8; i++) { const h = 13 + ((i * 7 + r * 5 + x0) % 10); g.fillStyle = cols[(i * 3 + r + x0) % cols.length]; g.fillRect(x0 + 3 + i * 8.6, y + 25 - h, 6.6, h); } }
  g.fillStyle = '#6b4428'; g.fillRect(100, 178, 56, 42); g.fillStyle = '#c99455'; g.fillRect(96, 172, 64, 8);          // הדלפק
  for (const x of [70, 128, 186]) { const w = g.createRadialGradient(x, 46, 2, x, 46, 46); w.addColorStop(0, 'rgba(255,250,225,1)'); w.addColorStop(0.25, 'rgba(255,238,190,.75)'); w.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = w; g.fillRect(x - 46, 0, 92, 92); }
  // המשקוף
  g.fillStyle = '#23282d'; g.fillRect(0, 0, 12, CH); g.fillRect(FW - 12, 0, 12, CH); g.fillRect(0, 0, FW, 16); g.fillStyle = '#c79a45'; g.fillRect(12, 16, FW - 24, 3); g.fillStyle = '#3a4046'; g.fillRect(12, CH - 7, FW - 24, 7);
  // הכנף: זכוכית שקופה עם ברק אלכסוני, מסגרת וידית אנכית
  g.save(); g.beginPath(); g.rect(FW, 0, FW, CH); g.clip(); g.clearRect(FW, 0, FW, CH); g.fillStyle = 'rgba(150,190,205,.2)'; g.fillRect(FW, 0, FW, CH);
  g.fillStyle = 'rgba(255,255,255,.2)'; for (const [a, w] of [[60, 44], [128, 16]]) { g.beginPath(); g.moveTo(FW + a, 0); g.lineTo(FW + a + w, 0); g.lineTo(FW + a + w - 90, CH); g.lineTo(FW + a - 90, CH); g.fill(); }
  g.fillStyle = '#2b3137'; g.fillRect(FW, 0, 15, CH); g.fillRect(CW - 15, 0, 15, CH); g.fillRect(FW, 0, FW, 9); g.fillRect(FW, CH - 24, FW, 24); g.fillStyle = '#e8c477'; g.fillRect(CW - 44, 118, 12, 92); g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
const plane = (w, h, u0, u1) => { const p = new THREE.PlaneGeometry(w, h), a = p.attributes.uv; for (let i = 0; i < 4; i++) a.setX(i, u0 + (u1 - u0) * a.getX(i)); return p; };

/** show(d, y) · open(0..1) · hide() · light(tod) */
export function createStreetDoor(add) {
  const g = new THREE.Group(); g.name = 'inside-street-door'; g.visible = false;
  const mat = new THREE.MeshBasicMaterial({ map: paint(), transparent: true, side: THREE.DoubleSide });
  const back = new THREE.Mesh(plane(2.14, 2.62, 0.002, 0.498), mat); back.position.set(0, 1.31, 0.03);
  const L = new THREE.Mesh(plane(0.98, 2.46, 0.502, 0.998), mat), R = new THREE.Mesh(plane(0.98, 2.46, 0.998, 0.502), mat); // R — תמונת ראי: הידיות באמצע
  for (const m of [L, R]) m.position.set(0, 1.25, 0.08);
  [back, L, R].forEach((m, i) => { m.castShadow = false; m.receiveShadow = false; m.userData.tcShadowSet = true; m.renderOrder = 2 + (i ? 1 : 0); });
  g.add(back, L, R); add(g);
  const place = (k) => { L.position.x = -0.49 - 0.86 * k; R.position.x = 0.49 + 0.86 * k; };
  return {
    show(d, y) { g.position.set(d.x - d.nx * 1.02, y, d.z - d.nz * 1.02); g.rotation.y = Math.atan2(d.nx, d.nz); g.visible = true; place(0); }, open: place, hide() { g.visible = false; },
    light(tod) { mat.color.setScalar(1.15 - 0.45 * nightFactor(tod)); }, // בלילה החשיפה בחוץ גבוהה יותר
  };
}
