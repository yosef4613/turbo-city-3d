// הדגמים של "טורבו אוויר": עיט (heli_tour), כתר (heli_exec), דרור (plane_twin), ברק (plane_jet).
// הגאומטריה נבנית פעם אחת לסוג (מערכים שמורים) ומשוכפלת לכל כלי. קריאות ציור: צבע גוף, פרטים (פס/כהה/מתכת/פנים — צבע לקודקוד), זכוכית, לוגו, פנסים,
// ועוד שני רוטורים/מדחפים — או דיסק מטושטש אחד במהירות מלאה. בסך הכול עד 7.
import * as THREE from 'three';
import { Part, SIDE, bake, geom, ball } from './models_shop_kit.js';
import { heliTour, heliExec } from './models_shop_heli.js';
import { planeTwin, planeJet } from './models_shop_plane.js';
import { cockpitKit, dialMaterial } from './cockpit_air.js';
import { PLANES9 } from './models_r9_planes.js'; // r9-planes: מטוס ים וקנארד
import { HELIS9 } from './models_r9_helis.js';   // r9-planes: אמבולנס, כיבוי, חילוץ, תובלה ומשטרה
const R9 = { ...PLANES9, ...HELIS9 }, col9 = (k) => Object.fromEntries(Object.entries(R9).filter(([, m]) => m[k]).map(([id, m]) => [id, m[k]]));

// eye — מעט מאחורי הראש (כמו ב-SEATS), שהמסכים של הלוח ייכנסו לתמונה
// seat.y — הרצפה שמתחת לטייס (השורש של הדמות בישיבה), לא הכרית: הכרית חצי מטר מעליה
export const SEATS_SHOP = {
  heli_tour: { seat: { x: 0.46, y: 0.58, z: -1.62 }, eye: { x: 0.46, y: 1.8, z: -1.3 }, door: { x: 1.95, z: -1.8 } },
  heli_exec: { seat: { x: 0.52, y: 0.8, z: -2.78 }, eye: { x: 0.52, y: 2.02, z: -2.44 }, door: { x: 2.0, z: -2.8 } },
  plane_twin: { seat: { x: -0.27, y: 0.52, z: -0.72 }, eye: { x: -0.27, y: 1.74, z: -0.56 }, door: { x: -1.25, z: 1.15 } },
  plane_jet: { seat: { x: -0.35, y: 0.74, z: -3.0 }, eye: { x: -0.35, y: 1.96, z: -2.68 }, door: { x: -1.7, z: -2.5 } },
  ...col9('seat'),
};

const MAKE = { heli_tour: heliTour, heli_exec: heliExec, plane_twin: planeTwin, plane_jet: planeJet, ...col9('make') };
const HEX = {
  dark: '#1e2226', seal: '#0d0f11', line: '#454b51', metal: '#8f979d', chrome: '#c4cacf', rubber: '#141618', skid: '#3a4046', exh: '#54483f', boot: '#17191b',
  lining: '#6a6c6d', floor: '#2a2d30', panel: '#16181a', sky: '#3f8fd0', ground: '#8a5a2c', gauge: '#4fd08a', leather: '#7a5a3c', cream: '#cfc4ae', blade: '#26292c', tip: '#f0c22c', accent: '#ffffff', blur: '#14171a', blurTip: '#c9a63a',
};
for (const m of Object.values(R9)) Object.assign(HEX, m.hex || {}); // תגי צבע נוספים של דגם (שם ייחודי: 'r9…')
const COL = {}; for (const k of Object.keys(HEX)) COL[k] = new THREE.Color(HEX[k]);
const colorOf = (t) => COL[t] || COL.dark;
// פנסים: כבוי / דולק
const LAMP = { L: ['#5a1210', '#ff0a06'], R: ['#0f4a22', '#08ff48'], T: ['#8d9296', '#ffffff'], S: ['#8d9296', '#ffffff'], B: ['#5a1210', '#ff0a06'], D: ['#a9b0b4', '#fff3d6'] };
for (const k of Object.keys(LAMP)) LAMP[k] = LAMP[k].map((h) => new THREE.Color(h));

// השעונים החיים על המסכים (אותם שעונים כמו ברוח ובשחף): לכל מסך — שעון גדול משמאל ושניים קטנים מימין.
// סדר: 0 מהירות · 1 אופק · 2 גובה · 3 סיבובים · 4 מצפן · 5 קצב טיפוס. y, z — מרכז המסכים; tilt — ההטיה שלהם
const two = (a, b, h) => { const R = h * 0.43, q = h * 0.215, l = -0.075, m = 0.1, e = h * 0.24; return [[a + m, e, q], [a + l, 0, R], [b + m, e, q], [b + m, -e, q], [b + l, 0, R], [a + m, -e, q]]; };
const three = (d, w, h) => { const R = h * 0.43, q = h * 0.215, l = -w * 0.21, m = w * 0.29, e = h * 0.24; return [[-d + m, e, q], [-d + l, 0, R], [-d + m, -e, q], [d + l, 0, R], [l, 0, R], [m, 0, q * 1.15]]; };
const dialsAt = (y, z, t, pos, plane) => ({ o: [0, y + Math.sin(t) * 0.0105, z + Math.cos(t) * 0.0105], tilt: -t, pos, plane });
const DIALS = {
  heli_tour: { dials: dialsAt(1.21, -2.478, 0.2, two(-0.21, 0.21, 0.2)) }, heli_exec: { dials: dialsAt(1.44, -3.555, 0.2, three(0.5, 0.38, 0.22)) },
  plane_twin: { dials: dialsAt(1.35, -1.6, 0.15, two(-0.24, 0.2, 0.17), true), stick: { kind: 'yoke', p: [-0.27, 1.27, -1.62] } },
  plane_jet: { dials: dialsAt(1.55, -3.728, 0.2, three(0.38, 0.31, 0.19), true), stick: { kind: 'yoke', p: [-0.35, 1.44, -3.75], dx: 0.7 } },
  ...col9('dials'),
};
const dashKits = {};
const cache = {};
function data(id) {
  if (cache[id]) return cache[id];
  const m = MAKE[id](), D = {};
  D.paint = bake(m.hull, (t) => t === 'paint'); D.glass = bake(m.hull, (t) => t === 'glass'); D.detail = bake(m.hull, (t) => t !== 'paint' && t !== 'glass', colorOf);
  D.rotors = m.rotors.map((r) => ({ ...r, part: null, geo: bake(r.part, () => true, colorOf) })); D.blur = bake(m.blur, () => true, colorOf);
  // r9-planes: כן נסע מתקפל — רשת אחת; כל רגל היא טווח קודקודים שמסתובב סביב הציר שלה (in — גם כניסה פנימה אל הגוף)
  if (m.gear) { const G = { pos: [], nor: [], col: [], idx: [], acc: [], uv: null, legs: [] }; for (const l of m.gear) { const b = bake(l.part, () => true, colorOf), o = G.pos.length / 3; G.pos.push(...b.pos); G.nor.push(...b.nor); G.col.push(...b.col); for (const i of b.idx) G.idx.push(i + o); G.legs.push({ a: o, b: G.pos.length / 3, at: l.at, x: l.ax === 'x', ang: l.ang, in: l.in || 0 }); } D.gear = { ...G, pos: new Float32Array(G.pos), nor: new Float32Array(G.nor), col: new Float32Array(G.col), idx: new Uint16Array(G.idx) }; }
  // הלוגו: טלאי דק שנחתך מפני הסנפיר עצמו, כך שהוא יושב עליו בדיוק משני הצדדים ובכיוון קריאה נכון
  const L = m.logo, k = [[L.z - L.w / 2, L.y - L.h / 2], [L.z + L.w / 2, L.y - L.h / 2], [L.z + L.w / 2, L.y + L.h / 2], [L.z - L.w / 2, L.y + L.h / 2]], pc = new Part().add(m.fin).cut(k, SIDE, 'logo'), lp = new Part();
  for (const t of pc.t) if (t.tag === 'logo') lp.tri(...[t.a, t.b, t.c].map((v) => [v[0] + Math.sign(v[3]) * 0.006, ...v.slice(1)]), 'logo');
  D.logo = bake(lp, () => true); const n = D.logo.pos.length / 3; D.logo.uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const s = D.logo.nor[i * 3] > 0 ? -1 : 1; D.logo.uv[i * 2] = 0.5 + s * (D.logo.pos[i * 3 + 2] - L.z) / L.w; D.logo.uv[i * 2 + 1] = 0.5 + (D.logo.pos[i * 3 + 1] - L.y) / L.h; }
  D.aspect = L.w / L.h;
  // הפנסים: רשת אחת, צבע לקודקוד לפי מצב; מרחוק הם גדלים כדי שייראו
  const pos = [], far = [], nor = [], idx = [], kinds = [];
  for (const [x, y, z, r, kind] of m.lamps) {
    const b = bake(ball(r, kind === 'D' ? r * 0.8 : r, kind === 'D' ? r * 0.45 : r * 1.25, 0, 0, 0, 'x', { m: 3, n: kind === 'D' ? 9 : 6 }), () => true), o = pos.length / 3;
    for (let i = 0; i < b.pos.length; i += 3) { pos.push(b.pos[i] + x, b.pos[i + 1] + y, b.pos[i + 2] + z); far.push(b.pos[i] * 3.2 + x, b.pos[i + 1] * 3.2 + y, b.pos[i + 2] * 3.2 + z); kinds.push(kind); }
    nor.push(...b.nor); for (const i of b.idx) idx.push(i + o);
  }
  D.lamps = { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx), col: new Float32Array(pos.length), far: new Float32Array(far), kinds, acc: [], uv: null };
  return (cache[id] = D);
}

export function drawLogo(cv, kind, aspect) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  // הקנבס 256×128 נמתח על טלאי ביחס אחר — מתקנים כאן כדי שהציור לא יתעוות
  g.save(); g.translate(W / 2, H / 2); g.scale(W / H / aspect, 1);
  if (kind === 'turbo') {
    let px = 100; const f = () => { g.font = `900 ${px}px "Heebo", "Rubik", "Arial Black", Arial, sans-serif`; }; f();
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const w = g.measureText('טורבו').width, room = H * aspect * 0.86; if (w > room) { px *= room / w; f(); }
    g.lineWidth = px * 0.2; g.strokeStyle = '#14181c'; g.strokeText('טורבו', 0, 2); g.fillStyle = '#F5B700'; g.fillText('טורבו', 0, 2);
  } else {
    const R = H * 0.46; g.fillStyle = '#12293A'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    g.strokeStyle = '#F5B700'; g.lineWidth = R * 0.12; g.beginPath(); g.arc(0, 0, R * 0.92, 0, 7); g.stroke();
    g.fillStyle = '#F5B700'; for (let i = 0; i < 3; i++) { g.save(); g.rotate(i / 3 * Math.PI * 2); g.beginPath(); g.moveTo(-R * 0.05, 0); g.bezierCurveTo(-R * 0.26, -R * 0.3, -R * 0.2, -R * 0.68, R * 0.02, -R * 0.74); g.bezierCurveTo(R * 0.17, -R * 0.62, R * 0.14, -R * 0.3, R * 0.06, 0); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, 0, R * 0.16, 0, 7); g.fill(); g.fillStyle = '#12293A'; g.beginPath(); g.arc(0, 0, R * 0.07, 0, 7); g.fill();
  }
  g.restore();
}

export function buildShop(info, look = {}) {
  if (!MAKE[info.id]) return null;
  const D = data(info.id), group = new THREE.Group(), own = [], keep = (o) => { own.push(o); return o; };
  const paint = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.12 }));
  const detailM = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.42, metalness: 0.18 }));
  const glassM = keep(new THREE.MeshStandardMaterial({ color: '#0f1c24', roughness: 0.06, metalness: 0.35, transparent: true, opacity: (R9[info.id] || {}).glass ?? (info.id === 'heli_tour' ? 0.55 : 0.72) }));
  const mesh = (d, m, name, cast, p = group) => { const o = new THREE.Mesh(keep(geom(d)), m); o.name = name; o.castShadow = cast; o.receiveShadow = name !== 'glass'; p.add(o); return o; };
  mesh(D.paint, paint, 'paint', true); const detail = mesh(D.detail, detailM, 'detail', true), glass = mesh(D.glass, glassM, 'glass', false); glass.renderOrder = 2;
  const rot = D.rotors.map((r, i) => { const o = mesh(r.geo, detailM, 'rotor' + i, true); o.position.set(...r.at); if (r.off) o.rotation[r.ax] = r.off; return o; });
  // r9-planes: קיפול הגלגלים. k — 1 בחוץ, 0 בפנים (ואז הרשת לא מצוירת בכלל)
  const gear = D.gear ? mesh(D.gear, detailM, 'gear', true) : null; let gearK = 1, gearSet = false;
  function fold(k) {
    if (!gear || k === gearK) return; gearK = k; gear.visible = k > 0.01; const P = gear.geometry.attributes.position, N = gear.geometry.attributes.normal, p = D.gear.pos, n = D.gear.nor, e = 1 - k;
    for (const l of D.gear.legs) { const c = Math.cos(l.ang * e), s = Math.sin(l.ang * e), u = l.x ? 1 : 0, w = l.x ? 2 : 1; for (let i = l.a * 3; i < l.b * 3; i += 3) { const a = p[i + u] - l.at[u], b = p[i + w] - l.at[w], f = n[i + u], g = n[i + w]; P.array[i] = p[i] + l.in * e; P.array[i + 1] = p[i + 1]; P.array[i + 2] = p[i + 2]; P.array[i + u] = l.at[u] + a * c - b * s + (u ? 0 : l.in * e); P.array[i + w] = l.at[w] + a * s + b * c; N.array[i + u] = f * c - g * s; N.array[i + w] = f * s + g * c; } }
    P.needsUpdate = N.needsUpdate = true;
  }
  const blurM = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.9, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
  const blur = mesh(D.blur, blurM, 'blur', false); blur.visible = false; blur.userData.blur = true; blur.renderOrder = 3; blur.receiveShadow = false;
  // הלוגו
  const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null; let tex = null; if (cv) { cv.width = 256; cv.height = 128; tex = keep(new THREE.CanvasTexture(cv)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
  const logoM = keep(new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const logo = mesh(D.logo, logoM, 'logo', false); logo.userData.logo = true; logo.visible = false; logo.renderOrder = 1;
  // הפנסים: הזוהר לפי צבע הקודקוד (שורה אחת בשיידר), בלי אורות חיים
  const lampM = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 1 }));
  lampM.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb * vColor.rgb * 1.4;'); };
  lampM.customProgramCacheKey = () => 'air-shop-lamps';
  const lamps = mesh(D.lamps, lampM, 'lamps', false), lc = lamps.geometry.attributes.color, lp = lamps.geometry.attributes.position, near = D.lamps.pos.slice(); lamps.receiveShadow = false; lp.array = near.slice();
  let dash = null, dashMesh = null; // נבנה רק כשיושבים בתא, ומצויר רק שם (הזכוכית והלוגו אז כבויים: אין קריאה נוספת)
  let key = -1, farOn = false, inside = false, kind = 'none';
  function lit(s) {
    const t = s.t || 0, on = !!s.on, st = on && (t % 1.1 < 0.06 || (t % 1.1 > 0.16 && t % 1.1 < 0.22)), be = on && t % 1.3 < 0.28, d = !!s.landing, k = (on ? 1 : 0) | (st ? 2 : 0) | (be ? 4 : 0) | (d ? 8 : 0);
    if (k === key) return; key = k;
    D.lamps.kinds.forEach((q, i) => { const c = LAMP[q][q === 'S' ? +st : q === 'B' ? +be : q === 'D' ? +d : +on]; lc.setXYZ(i, c.r, c.g, c.b); }); lc.needsUpdate = true;
  }
  const _st = {}; let pP = null, pR = 0, rP = 0, rR = 0;
  function steer(s) { // מה שהידיים עושות — מקצב ההטיה (כמו ב-models.js)
    const dt = Math.min(0.1, s.dt || 0), k = 1 - Math.exp(-8 * dt), c = (v) => Math.max(-1, Math.min(1, v));
    if (pP == null) { pP = s.pitch || 0; pR = s.roll || 0; }
    if (dt > 0) { rP += (Math.max(-2, Math.min(2, ((s.pitch || 0) - pP) / dt)) - rP) * k; rR += (Math.max(-2, Math.min(2, ((s.roll || 0) - pR) / dt)) - rR) * k; pP = s.pitch || 0; pR = s.roll || 0; }
    Object.assign(_st, s); _st.stickP = c((s.pitch || 0) * 1.5 + rP * 0.8); _st.stickR = c(-rR * 0.8 - (s.roll || 0) * 0.7);
    return _st;
  }
  const _c = new THREE.Color();
  const api = {
    group, paint, wantInside: true, // index.js אומר מתי המצלמה בתוך התא
    anim(s) {
      const u = s.spool || 0, thr = s.thr || 0;
      D.rotors.forEach((r, i) => { rot[i].rotation[r.ax] = (rot[i].rotation[r.ax] + (i ? -1 : 1) * u * (r.rate + (r.thr || 0) * thr) * (s.dt || 0)) % (Math.PI * 2); });
      const b = u > 0.62; if (blur.visible !== b) { blur.visible = b; for (const o of rot) o.visible = !b; }
      if (dash && inside) dash.update(steer(s));
      if (gear && s.gear != null) { const d = (s.dt || 0) / 1.7; fold(gearSet ? Math.max(gearK - d, Math.min(gearK + d, s.gear)) : s.gear); gearSet = true; }
      const f = !!s.far; if (f !== farOn) { farOn = f; lp.array.set(f ? D.lamps.far : near); lp.needsUpdate = true; }
    },
    lights: lit, gear: gear ? (k) => { fold(k); gearSet = true; } : null, // r9-planes: מיד (כלי שמופיע כבר על המים)
    cockpit(on) {
      inside = !!on;
      if (inside && !dash) { const K = dashKits[info.id] || (dashKits[info.id] = cockpitKit(DIALS[info.id])); dash = K.make(); dashMesh = new THREE.Mesh(dash.g, dialMaterial()); dashMesh.name = 'dash'; dashMesh.castShadow = dashMesh.receiveShadow = false; group.add(dashMesh); }
      if (dashMesh) dashMesh.visible = inside; glass.visible = !inside; logo.visible = !inside && kind !== 'none'; },
    setLook({ color, accent, logo: lg } = {}) {
      if (color != null) paint.color.set(color);
      if (accent != null) { _c.set(accent); const a = detail.geometry.attributes.color; for (const i of D.detail.acc) a.setXYZ(i, _c.r, _c.g, _c.b); a.needsUpdate = true; }
      if (lg != null) { kind = lg === 'turbo' || lg === 'air' ? lg : 'none'; if (kind !== 'none' && cv) { drawLogo(cv, kind, D.aspect); tex.needsUpdate = true; } logo.visible = !inside && kind !== 'none'; }
    },
    dispose() { for (const o of own) o.dispose(); if (dash) { dash.g.deleteAttribute('uv'); dash.g.deleteAttribute('color'); dash.g.dispose(); } },
  };
  api.setLook({ color: look.color ?? (info.colors && info.colors[0]) ?? '#f3f3ee', accent: look.accent ?? '#F5B700', logo: look.logo ?? 'none' }); lit({ on: false, t: 0 });
  return api;
}
/** הנתונים של דגם (מערכים בלבד) — ל-Worker של core/interior_jobs.js, עבודה 'air.shop' */
export const shopData = (id) => data(id);
/** כל הדגמים האלה מוכנים? (סוג שלא שלנו — תמיד) */
export const shopReady = (ids) => [].concat(ids).every((id) => !MAKE[id] || cache[id]);
const pending = {};
/** הכנה ב-Worker, בלי לעצור את המשחק: Promise. בלי ההכנה הדגם נבנה במקום בפעם הראשונה (0.2–0.6 שנ') */
export function prepareShop(ids) {
  return Promise.all([].concat(ids).filter((id) => MAKE[id] && !cache[id]).map((id) => pending[id] || (pending[id] = import('../../../core/interior_offload.js').then((m) => m.offload('air.shop', { id })).then((D) => { if (!cache[id]) cache[id] = D; delete pending[id]; }, () => { delete pending[id]; }))));
}
