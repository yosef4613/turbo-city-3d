// מערכת הדמויות (npc) — המעטפת למנהל המערכות: { id, needs, init, update, frame, save, load, snapshot, dispose, api }.
// הרישום ב-src/core/registry.js — דרך המתאם: { id:'npc', name:'דמויות', needs:['player','audio','ui'], primary, fallback }.
// ה-api יציב מרגע היצירה (מעביר אל המימוש אחרי init).
import { createNpc } from './index.js';

export const NPC_API = ['spawn', 'despawn', 'scene', 'talk', 'lookAt', 'walkTo', 'converse', 'conversing', 'list', 'get', 'wave', 'follow', 'board', 'alight', 'riding', 'unride', 'seats', 'point', 'companion', 'lookOf', 'gesture', 'conduct', 'hold', 'stage', 'prefetch'];
const EMPTY = { spawn: false, despawn: false, scene: false, talk: false, lookAt: false, walkTo: false, converse: null, conversing: null, list: [], get: null, wave: false, follow: false, board: null, alight: false, riding: null, unride: false, seats: [], point: false, companion: null, lookOf: null, gesture: false, hold: false, stage: null, prefetch: false };

export default function create() {
  let inst = null;
  let pending = null; // שמירה שנטענה לפני שהקוד הכבד נטען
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
      const i = createNpc(ctx);
      await i.init();
      inst = i;
      if (pending) { const p = pending; pending = null; if (i.load) i.load(p); }
    },
    update(dt) { if (inst) inst.update(dt); },
    frame(alpha, real) { if (inst) inst.frame(alpha, real); },
    // החבר לדרך (companion.js): האם יוני עם יוסף — נשמר עם המשחק
    save() { return inst && inst.save ? inst.save() : {}; },
    load(s) { if (inst && inst.load) inst.load(s); else pending = s; },
    snapshot() { return inst ? inst.snapshot() : {}; },
    dispose() { if (inst) { const i = inst; inst = null; i.dispose(); } },
    api,
  };
}
