// הכניסה מבחוץ — נבנית לתוך הגאומטריה של העיר (env.geo): אפס קריאות ציור נוספות (חוץ מכנפי הדלתות, קריאה אחת עד 60 מ'). סגנונות: 'glass' (חופה ודלתות זכוכית), 'bay' (מפרץ אמבולנסים
// רחב עם חופה), 'plain' (דלת וגגון), 'garage' (שער גלילה ודלת צד). הצבעים: d.color (המסגרת), d.accent (פס זוהר), d.label (שלט).
import * as THREE from 'three';
import { col, onRoad } from '../geo.js';
import { K } from '../materials.js';
import { drawView } from './entrance_view.js';

const P = [K.PLAIN, 0, 3, 0], GL = [K.GLOW, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0];
export function drawEntrance(env, pl, d) {
  if (!Number.isFinite(d.wx) || d.bare) return; // bare — החזית כבר נבנתה (הדלת והפנים שמאחוריה מצוירים בעולם); כאן רק הכנפיים הנעות
  const g = env.geo(d.wx, d.wz, 'walls'), ang = Math.atan2(-d.nx, d.nz) , ux = Math.cos(ang), uz = Math.sin(ang), y0 = d.y ?? env.H(d.wx + d.nx * 1.2, d.wz + d.nz * 1.2); // d.y — כשהדלת על מרפסת
  const at = (u, o) => [d.wx + ux * u + d.nx * o, d.wz + uz * u + d.nz * o];
  const box = (u, o, y, w, dp, h, c, par = P, opt) => { const [x, z] = at(u, o); g.box(x, y0 + y, z, w, dp, h, ang, col(c), par, opt); };
  const kind = d.kind || 'glass', W = d.w || (kind === 'bay' ? 9 : kind === 'plain' ? 2 : 4.4), fr = d.color || '#2b3a4a', ac = d.accent || '#ffe2a6', H = kind === 'bay' ? 3.6 : 2.7;
  // החלל המואר שרואים מבעד לדלת, והמסגרת
  // מאחורי הזכוכית: ציור האולם שבפנים (entrance_view.js) — תא באטלס השלטים
  // d.dark: מבנה חשוך (המגדלור לפני ההדלקה) — בלי אולם מואר ובלי מנורה מתחת לגגון
  box(0, 0.04, 0, W, 0.1, H, d.dark ? '#14110d' : env.signBoard ? '#59616a' : '#e8d9b8', env.signBoard || d.dark ? P : GL);
  if (env.signBoard && !d.dark) { const vw = 640, vh = Math.round((vw * H) / W), cell = env.signBoard.cell(vw, vh, (x, w, h) => drawView(x, w, h, d.view), 512), [x, z] = at(0, 0.115); env.signBoard.add(cell, new THREE.PlaneGeometry(W, H), x, y0 + H / 2, z, Math.atan2(d.nx, d.nz), [0.35, 0.62]); }
  for (const s of [-1, 1]) box(s * (W / 2 + 0.1), 0.12, 0, 0.24, 0.34, H + 0.2, fr); box(0, 0.12, H, W + 0.44, 0.34, 0.24, fr);
  // בצדי הפתח — זכוכית קבועה, והכנפיים הנעות (createLeaves) נכנסות מאחוריה
  const pw = d.halfW * 2; for (const s of [-1, 1]) box(s * pw / 2, 0.13, 0, 0.09, 0.12, H, fr);
  // חופה עם תאורה מתחת
  const CW = W + (kind === 'bay' ? 1.6 : 1.4), yC = H + 0.3;
  // (r7-roads) החופה ועמודיה לא מגיעים אל הכביש: בחזית צמודה לרחוב החופה רדודה יותר
  let dep = d.depth || (kind === 'bay' ? 5.2 : kind === 'plain' ? 1.2 : 2.6);
  while (dep > 1.2 && [-1, 0, 1].some((s) => onRoad(env, ...at(s * (CW / 2 - 0.25), dep - 0.15), 0.5))) dep -= 0.25;
  box(0, dep / 2 + 0.1, yC, CW, dep, 0.26, d.canopy || fr); box(0, dep + 0.12, yC + 0.05, CW + 0.04, 0.06, 0.16, ac, d.dark ? P : GL); if (!d.dark) box(0, dep / 2 + 0.1, yC - 0.05, CW * 0.7, dep * 0.5, 0.06, '#fff6df', LAMP, { noTop: true, bottom: true });
  if (kind !== 'plain') for (const s of [-1, 1]) box(s * (CW / 2 - 0.25), dep - 0.15, 0, 0.2, 0.2, yC, fr);
  box(0, 1.0, 0.0, W * 0.9, 1.7, 0.03, '#3b3f44');
  if (d.label && env.signBoard) {
    const c = document.createElement('canvas'), cell = env.signBoard.cell(512, 96, (x, w, h) => { x.fillStyle = d.labelBg || fr; x.fillRect(0, 0, w, h); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = d.labelFg || '#ffffff'; let fs = h * 0.66; const F = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif'; x.font = `800 ${fs}px ${F}`; const tw = x.measureText(d.label).width; if (tw > w * 0.92) x.font = `800 ${(fs * w * 0.92) / tw}px ${F}`; x.fillText(d.label, w / 2, h / 2 + 2); }, 512); void c;
    const sw = Math.min(CW * 0.8, 5), sh = (sw * 96) / 512, [x, z] = at(0, dep + 0.2); env.signBoard.add(cell, new THREE.PlaneGeometry(sw, sh), x, y0 + yC + 0.3 + sh / 2, z, Math.atan2(d.nx, d.nz), [0.6, 0.9]);
  }
}

/** כנפי הדלתות של כל המבנים: רשת אחת (מופעים), מוצגת רק כשיש דלת עד 60 מ'. הכנפיים נפתחות לפי amount של הדלת בהליכה */
export function createLeaves(places, env, add) {
  const list = []; for (const pl of places) for (const d of pl.doors) if (!d.hidden && d.draw !== false) { const y = d.y ?? env.H(d.wx + d.nx * 1.2, d.wz + d.nz * 1.2), a = Math.atan2(-d.nx, d.nz); for (const s of [-1, 1]) list.push({ d, s, y, a, h: d.leafH || (d.kind === 'bay' ? 3.5 : 2.62) }); }
  if (!list.length) return null;
  const geo = new THREE.BoxGeometry(1, 1, 0.05), mat = new THREE.MeshStandardMaterial({ color: 0x9fc4d4, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.55 }); mat.name = 'rooms-entrance-leaf';
  const im = new THREE.InstancedMesh(geo, mat, 24), o = new THREE.Object3D(); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.userData.shadow = false; im.userData.tcShadowSet = true; im.name = 'rooms-entrance-leaves'; im.renderOrder = 3; add(im); // אחרי התמונה של הפנים (shared/see_through.js: 2.5)
  let rest = 0, scan = 0, sx = 1e9, sz = 1e9, close = [], stale = true;
  return {
    update(x, z, held) {
      const H = held && held.length ? held : null; if (rest > 0 && !H) { rest--; return; }
      // 24 הכנפיים הקרובות, עד 60 מ' — פעם ב-30 צעדים (או אחרי 8 מ'). בשאר הצעדים רק בודקים אם אחת מהן זזה (ליד המגדלים יש תמיד 24)
      if (--scan <= 0 || Math.abs(x - sx) + Math.abs(z - sz) > 8) {
        scan = 30; sx = x; sz = z; let q = []; for (const l of list) { const a = l.d.wx - x, b = l.d.wz - z; if (a < 60 && a > -60 && b < 60 && b > -60) q.push(l); }
        if (q.length > 24) q = q.map((l) => [Math.hypot(l.d.wx - x, l.d.wz - z), l]).sort((a, b) => a[0] - b[0]).slice(0, 24).map((e) => e[1]);
        if (q.length !== close.length || q.some((l) => !close.includes(l))) { close = q; stale = true; }
      }
      let n = close.length; if (!n) rest = 8;
      for (const l of close) { let am = l.d.wd ? l.d.wd.amount || 0 : 0; if (H) { for (const q of H) if (q.d === l.d) am = Math.max(am, Math.min(1, l.hk = Math.min(1, (l.hk || 0) + 0.05))); } else l.hk = 0; if (Math.abs(am - (l.am ?? -1)) > 0.004 || (am !== l.am && (am === 0 || am === 1))) { l.am = am; stale = true; } }
      if (!stale) return; stale = false; im.visible = n > 0; if (!n) return; n = 0;
      for (const l of close) { const e = l.am * l.am * (3 - 2 * l.am), w = l.d.halfW, bay = l.d.kind === 'bay', u = l.s * (w / 2 + (bay ? 0 : e * w * 0.94)), lh = bay ? l.h * (1 - e * 0.96) : l.h; /* פתח רחב: תריס שעולה, לכל הרוחב */ o.position.set(l.d.wx + Math.cos(l.a) * u + l.d.nx * ((l.d.leafO ?? 0.17) + e * 0.05), l.y + l.h - lh / 2, l.d.wz + Math.sin(l.a) * u + l.d.nz * ((l.d.leafO ?? 0.17) + e * 0.05)); o.rotation.y = -l.a; o.scale.set(w - 0.03, lh, 1); o.updateMatrix(); im.setMatrixAt(n++, o.matrix); }
      im.count = n; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = true; // r8-fast: כנף מאחורי המצלמה לא מצוירת
    },
  };
}
