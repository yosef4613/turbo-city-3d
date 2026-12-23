// בנייה לבדיקה בלבד: אותו משחק בדיוק, ועוד window.__fish() שטוען את הדגמים והמקומות (מתוך אותה חבילת three). לא נכנס לגרסה.
// npx vite build -c tests/fishing/vite.demo.mjs --outDir <תיקייה>
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import base from '../../vite.config.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), b = typeof base === 'function' ? await base({ command: 'build', mode: 'production' }) : base;
export default { ...b, root: b.root || ROOT, plugins: [...(b.plugins || []), { name: 'fish-demo', transform(code, id) {
  return /src[\\/]core[\\/]testapi\.js$/.test(id) ? { code: code + "\nif (typeof window !== 'undefined') window.__fish = () => Promise.all([import('../systems/fishing/models/index.js'), import('../systems/fishing/places/index.js'), import('../systems/fishing/pose.js')]);\n", map: null } : null; } }] };
