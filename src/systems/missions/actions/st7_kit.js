// כלים קטנים לבמות של פרק 7 (st7_ship, st7_scope, st7_pool): הנחיה על המסך, זוהר, מצלמה שנוסעת, שורות לפי שם, שמירה בתוך שלב.
// הכול מעל הערכה של ch56_kit.js — מה שנוצר כאן נמחק ב-k.dispose().
import * as THREE from 'three';
import { clamp, dist } from './ch56_kit.js';

export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const NIGHT = (E) => { const h = E.tod(); if (h < 20.5 && h > 3.5) E.setTimeOfDay('night'); else if (h <= 3.5 && h > 2) { try { E.api('core').setTime(22); } catch { /* */ } } };

// עיגול זוהר רך (טקסטורה אחת לכולם)
let TEX = null;
function soft() {
  if (TEX) return TEX;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.62)'); r.addColorStop(0.6, 'rgba(255,255,255,.16)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  TEX = new THREE.CanvasTexture(c); TEX.colorSpace = THREE.SRGBColorSpace;
  return TEX;
}
export function glow(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: soft(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); s.renderOrder = 6; s.userData.own = [m];
  return s;
}
// כתם אור שטוח על המים או הרצפה
export function pool(color, r, opacity = 1) {
  const m = new THREE.MeshBasicMaterial({ map: soft(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const g = new THREE.PlaneGeometry(r * 2, r * 2); g.rotateX(-Math.PI / 2);
  const o = new THREE.Mesh(g, m); o.renderOrder = 5; o.userData.own = [g, m];
  return o;
}
// אלומה מנקודה לנקודה: חרוט רך. set(a, b, רדיוס בסוף)
export function shaft(color, opacity = 0.2) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64;
  const x = c.getContext('2d'), l = x.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.16, 'rgba(255,255,255,.2)'); l.addColorStop(0.7, 'rgba(255,255,255,.5)'); l.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = l; x.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c), g = new THREE.CylinderGeometry(1, 0.03, 1, 20, 1, true); g.translate(0, 0.5, 0);
  { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
  const m = new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false });
  const o = new THREE.Mesh(g, m), U = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(); o.frustumCulled = false; o.renderOrder = 4; o.userData.own = [t, g, m];
  o.userData.set = (a, b, r) => { d.set(b.x - a.x, b.y - a.y, b.z - a.z); const L = d.length() || 1; o.position.set(a.x, a.y, a.z); o.scale.set(r, L, r); o.quaternion.setFromUnitVectors(U, d.multiplyScalar(1 / L)); };
  return o;
}

export function tools(k) {
  const { E, s } = k, talk = s.talk || {}, said = new Map();
  let shown = '';
  const T = {
    // הנחיית מקשים קטנה בתחתית המסך (ui.prompt). null — מוחקת
    hint(keys, text, sub) {
      const q = text ? [keys.join(''), text, sub || ''].join('|') : '';
      if (q === shown) return; shown = q;
      try { E.api('ui').prompt(text ? { keys, text, sub: sub || '', small: true } : null); } catch { /* */ }
    },
    // פס הוראות למצב קולנוע (שם ההנחיות הרגילות מוסתרות): שורה למעלה, מתחת לפס השחור. null — מוחק
    topLine(text) {
      if (!text) { if (T._b) { T._b.remove(); T._b = null; } return; }
      if (!T._b) { const e = (T._b = document.createElement('div')); e.style.cssText = 'position:fixed;left:50%;top:13.5%;transform:translateX(-50%);z-index:32;padding:9px 18px;border-radius:12px;background:rgba(10,14,20,.82);border:1px solid rgba(255,220,150,.3);color:#f6f1e2;font:700 17px Rubik,Assistant,Heebo,Arial,sans-serif;direction:rtl;white-space:nowrap'; document.body.appendChild(e); }
      if (T._b.textContent !== text) T._b.textContent = text;
    },
    lines: (key) => (talk[key] && talk[key].lines) || [],
    // שורות של קבוצה מ-talk, פעם אחת (או פעם ב-every שניות)
    say(key, then, every = 0) {
      const g = talk[key], last = said.get(key);
      if (!g || (last !== undefined && (!every || k.t - last < every))) { if (then && last === undefined) then(); return false; }
      said.set(key, k.t);
      k.say(g.lines, g.kind || 'scene', then);
      return true;
    },
    said: (key) => said.has(key),
    mark(key) { said.set(key, k.t); },
    axis: (a) => (E.axis ? E.axis(a) : 0),
    // המצלמה מוחזקת עד הצילום הבא
    hold(c) { k.P.cameraCut({ fov: 48, ...c, duration: 1, then: 'hold' }); },
    // יוסף עומד במקום מסוים, בלי רכב
    stand(p) { const q = E.pos(); if (q.vid) k.P.exit(true); if (dist(q, p) > 0.3 || q.vid) k.P.teleport(p.x, p.z, p.h || 0); },
    fade(on, ms = 300) { try { E.api('ui').fade(on, ms); } catch { /* */ } },
    // החשכה קצרה, ובאמצע שלה f
    blink(f, ms = 350) { T.fade(true, ms); k.after(ms / 1000 + 0.12, () => { f(); k.after(0.15, () => T.fade(false, ms + 100)); }); },
  };
  k.onDispose(() => { T.hint([], null); T.topLine(null); T.fade(false, 200); });
  return T;
}
// בבדיקות (?test) הבמה הפעילה חשופה ב-window.__st7
export const seen = (make) => (k) => { const g = make(k); if (typeof location !== 'undefined' && /[?&]test\b/.test(location.search)) window.__st7 = g; return g; };
