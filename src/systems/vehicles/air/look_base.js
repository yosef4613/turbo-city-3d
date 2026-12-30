// המראה שהשחקן בוחר ב"טורבו אוויר" (r5-air-shop) על שני הדגמים של r5-fly: הפס (accent) והסמל שעל הזנב.
// הגאומטריה של הדגמים משותפת לכל המופעים — כאן רק תכונת הצבע (aPaint) שייכת למופע, ורק כשנבחר פס. בלי בחירה הכלי נראה בדיוק כמו קודם.
import * as THREE from 'three';
import { drawLogo } from './models_shop.js';

// הסמל על הסנפיר: מרכז (z, y), רוחב, גובה, מרחק מהאמצע
const FIN = { heli: { z: 5.56, y: 1.95, w: 0.36, h: 0.21, x: 0.032 }, plane: { z: 4.86, y: 1.92, w: 0.5, h: 0.29, x: 0.054 } };
const COAL = new THREE.Color('#1b2027'), _c = new THREE.Color();
const GEO = {};
function finGeo(air) {
  if (GEO[air]) return GEO[air];
  const f = FIN[air], P = [], N = [], T = [], I = [];
  for (const s of [-1, 1]) {
    const o = P.length / 3; // מימין הזנב משמאל לעין, משמאל — הפוך: בכל צד הכתב קריא
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(s * f.x, f.y + (v - 0.5) * f.h, f.z + (0.5 - u) * s * f.w); N.push(s, 0, 0); T.push(u, v); }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  return (GEO[air] = g);
}
// גאומטריה של המופע שחולקת הכול חוץ מ-aPaint
const share = (g) => { const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); if (g.index) n.setIndex(g.index); n.boundingSphere = g.boundingSphere; n.boundingBox = g.boundingBox; return n; };
const isCoal = (A, i) => A[i + 3] < 0.5 && Math.abs(A[i] - COAL.r) + Math.abs(A[i + 1] - COAL.g) + Math.abs(A[i + 2] - COAL.b) < 0.004;

/** api — מה ש-buildAircraft מחזירה; body — רשת הצבע; ctrl — ההגאים (מטוס) או null. מוסיף setLook, ומרחיב cockpit ו-dispose */
export function dressBase(api, air, { body, ctrl }, look = {}) {
  let logo = null, tex = null, cv = null, kind = 'none', inside = false, own = null;
  const vis = () => { if (logo) logo.visible = !inside && kind !== 'none'; };
  function stripe(hex) {
    const list = [body, ctrl].filter(Boolean); _c.set(hex);
    if (!own) own = list.map((o) => { const src = o.geometry.attributes.aPaint, a = new THREE.BufferAttribute(src.array.slice(), 4), at = []; if (o === body) o.geometry = share(o.geometry); o.geometry.userData.own = true; o.geometry.setAttribute('aPaint', a); for (let i = 0; i < src.array.length; i += 4) if (isCoal(src.array, i)) at.push(i); return { o, a, at }; });
    for (const { a, at } of own) { for (const i of at) { a.array[i] = _c.r; a.array[i + 1] = _c.g; a.array[i + 2] = _c.b; } a.needsUpdate = true; }
  }
  function badge(k) {
    kind = k === 'turbo' || k === 'air' ? k : 'none';
    if (kind !== 'none' && typeof document !== 'undefined') {
      if (!logo) {
        cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        logo = new THREE.Mesh(finGeo(air), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, depthWrite: false })); logo.name = 'air-logo'; logo.userData.logo = true; logo.renderOrder = 1; logo.receiveShadow = true; api.group.add(logo);
      }
      drawLogo(cv, kind, FIN[air].w / FIN[air].h); tex.needsUpdate = true;
    }
    vis();
  }
  api.setLook = ({ color, accent, logo: l } = {}) => { if (color != null) api.paint.color.set(color); if (accent != null) stripe(accent); if (l != null) badge(l); };
  const cock = api.cockpit, disp = api.dispose;
  api.cockpit = (on) => { cock(on); inside = !!on; vis(); };
  api.dispose = () => {
    // המאגרים המשותפים יוצאים מהגאומטריה לפני השחרור (three מוחק את כל מה שמחובר אליה)
    if (own) for (const { o } of own) if (o === body) { const g = o.geometry; for (const k of Object.keys(g.attributes)) if (k !== 'aPaint') g.deleteAttribute(k); g.setIndex(null); g.dispose(); }
    disp(); if (logo) { logo.removeFromParent(); logo.material.dispose(); tex.dispose(); }
  };
  api.setLook({ accent: look.accent, logo: look.logo });
  return api;
}
