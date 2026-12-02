// תצורת Vite לבדיקת הדמויות בלבד: התצורה של המאגר + תוסף שמוסיף (רק בבנייה הזו) את מערכת npc ל-REGISTRY,
// בלי לגעת ב-src/core/registry.js. הפלט — מחוץ למאגר: TC3D_NPC_DIST או ‎<tmp>/tc3d_npc_dist.
import os from 'node:os';
import path from 'node:path';
import { defineConfig, mergeConfig } from 'vite';
import base from '../../vite.config.js';

export const NPC_DIST = path.resolve(process.env.TC3D_NPC_DIST || path.join(os.tmpdir(), 'tc3d_npc_dist'));

function npcRegistry() {
  return {
    name: 'tc3d-npc-registry',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0].split(path.sep).join('/');
      if (!file.endsWith('/src/core/registry.js')) return null;
      if (code.includes("id: 'npc'")) return null; // כבר רשומה במאגר (מאז שהמשימות משתמשות בדמויות)
      const head = "import npcPrimary from '../systems/player/npc/system.js';\nimport npcFallback from '../systems/player/npc/fallback.js';\n";
      const tail = "\nREGISTRY.push({ id: 'npc', name: 'דמויות', needs: ['player', 'audio', 'ui'], primary: npcPrimary, fallback: npcFallback });\n";
      return { code: head + code + tail, map: null };
    },
  };
}

export default defineConfig(mergeConfig(base, {
  plugins: [npcRegistry()],
  build: { outDir: NPC_DIST, emptyOutDir: true },
}));
