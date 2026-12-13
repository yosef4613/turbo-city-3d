// מערכת הדמויות (npc) בטעינה עצלה: אותה מעטפת כמו system.js, אבל הקוד הכבד (index.js — מחולל הדמויות, אנימציה,
// שיחה) נטען ב-init בקובץ נפרד, כדי שקובץ המשחק הראשי יישאר מתחת ל-1.3 מ"ב (tools/check_build.mjs).
// ה-api יציב מרגע היצירה (בדיקת החוזה) ומעביר אל המימוש אחרי init.
export const NPC_API = ['spawn', 'despawn', 'scene', 'talk', 'lookAt', 'walkTo', 'converse', 'conversing', 'list', 'get', 'wave', 'follow', 'gesture'];
const EMPTY = { spawn: false, despawn: false, scene: false, talk: false, lookAt: false, walkTo: false, converse: null, conversing: null, list: [], get: null, wave: false, follow: false, gesture: false };

export default function create() {
  let inst = null;
  const api = {};
  for (const k of NPC_API) {
    api[k] = (...a) => {
      if (!inst) { const v = EMPTY[k]; return Array.isArray(v) ? [] : v; }
      return inst.api[k](...a);
    };
  }
  return {
    id: 'npc',
    needs: ['player', 'audio', 'ui'],
    async init(ctx) {
      const { createNpc } = await import('./index.js');
      const i = createNpc(ctx);
      await i.init();
      inst = i;
    },
    update(dt) { if (inst) inst.update(dt); },
    frame(alpha, real) { if (inst) inst.frame(alpha, real); },
    save() { return {}; },
    load() {},
    snapshot() { return inst ? inst.snapshot() : {}; },
    dispose() { if (inst) { const i = inst; inst = null; i.dispose(); } },
    api,
  };
}
