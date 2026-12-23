// בנייה לבדיקה בלבד: אותו משחק בדיוק, ועוד window.__fish() שטוען את הדגמים והמקומות (מתוך אותה חבילת three). לא נכנס לגרסה.
// npx vite build -c tests/fishing/vite.demo.mjs --outDir <תיקייה>
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import base from '../../vite.config.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), b = typeof base === 'function' ? await base({ command: 'build', mode: 'production' }) : base;
export default { ...b, root: b.root || ROOT, plugins: [...(b.plugins || []), { name: 'fish-demo', transform(code, id) {
  // סירת הגומי והמפרשית — עד ש-76 רושמת אותן ב-specs.js וב-mesh_boats5.js: רק בבנייה הזאת
  if (/vehicles[\\/]specs\.js$/.test(id) && !code.includes('boat_r380')) return { code: code.replace(/\n  N\('boat_y60'/, `
  N('boat_r380', 'R-380', 'SH-RB-01', 'גומי 380', 'motor', 3.8, 1.8, 0.35, 0.2, 210, 15, 18, 3, '#e0731d', '#2a2f35', '#b98750', null, [-0.8, 0.34, 0.24], { mast: [-1.4, -0.42, 1.2], side: [0.72, 0.655, 0.65], stern: [-1.62, -0.67, 0.65] }, { turnK: 0.95 });
  N('boat_s720', 'S-720', 'SH-SL-01', 'רוח 720', 'motor', 7.2, 2.5, 0.75, 0.7, 1900, 25, 9, 5, '#f6f8fa', '#1f3f66', '#c39a63', null, [-2.75, 0, 0.52], { mast: [0.5, 0, 9.42], side: [2.55, 0.56, 1.27], stern: [-3.45, 0.72, 1.06] }, { turnK: 0.62 });
  N('boat_y60'`), map: null };
  if (/vehicles[\\/]index\.js$/.test(id)) return { code: code.replace('sx * Math.abs(by)', '-sx * by'), map: null }; // הנהג בצד שכתוב ב-seatAt (בגומי — ימין)
  if (/vehicles[\\/]mesh_boats5\.js$/.test(id) && !code.includes('mesh_boats6')) return { code: "import { buildDinghy, buildSail } from './mesh_boats6.js';\n" + code.replace('const BUILD = {', 'const BUILD = { boat_r380: (i, lv, up) => buildDinghy(i, { stripe: lv.stripe, up }), boat_s720: (i, lv, up) => { const G = buildSail(i, { stripe: lv.stripe, up }); G.detail = joinSail(G.detail, G.sail); delete G.sail; return G; },').replace(/const withSail[^\n]*\n/, '') + `
function joinSail(D, S, a = 0.22) { // לצילום: המפרש מסובב סביב הציר ומחובר לפרטים
  const g = S.geo.clone(); g.rotateY(a); g.translate(...S.pivot); const o = D.clone();
  for (const k of Object.keys(D.attributes)) { const p = D.attributes[k], q = g.attributes[k], A = new p.array.constructor(p.array.length + q.array.length); A.set(p.array); A.set(q.array, p.array.length); const n = p.clone(); n.array = A; n.count = A.length / p.itemSize; o.setAttribute(k, n); }
  o.boundingSphere = null; o.boundingBox = null; o.computeBoundingSphere(); return o;
}`, map: null };
  return /src[\\/]core[\\/]testapi\.js$/.test(id) ? { code: code + "\nif (typeof window !== 'undefined') window.__fish = () => Promise.all([import('../systems/fishing/models/index.js'), import('../systems/fishing/places/index.js'), import('../systems/fishing/pose.js')]);\n", map: null } : null; } }] };
