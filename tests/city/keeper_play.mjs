// המהלכים של "שומר האור": מה השחקן עושה בכל קומה, כולל ניסיון לפני הזמן וטעות. h — tests/city/keeper.mjs
import { buoyOrder, SYMS, SIGNS, SCOPE, BELL, MOUNDS, keyIndex, DEPTH } from '../../src/systems/city/keeper/levels/l1_island.js';
export const PLAY = {
  async 1(h) {
    const m = h.mode; await h.use('lamp'); await h.use('well'); await h.use('padlock'); await h.close();
    await h.use('boat'); await h.has('matches'); await h.use('lamp'); await h.pump(10); await h.shot('l1_shed'); await h.use('buoys'); await h.shot('l1_buoys'); await h.close(); await h.use('chest'); await h.click('[data-try]'); await h.shot('l1_chest');
    const w = buoyOrder(m); for (let i = 0; i < w.length; i++) await h.click(`[data-w="${i}"]`, w[i] || 5); await h.click('[data-try]'); await h.solved('island.boathouse'); await h.has('magnetRod');
    await h.use('wellNote'); await h.close(); await h.use('well'); await h.click('[data-id="down"]', 3); await h.click('[data-id="up"]'); await h.pump(20); await h.click('[data-id="down"]', DEPTH); await h.pump(30); await h.shot('l1_well'); await h.click('[data-id="up"]'); await h.until('K.state().inv.includes("tinBox")'); await h.has('tinBox'); await h.idle();
    await h.use('signs'); await h.shot('l1_signs'); await h.close(); await h.use('ledge'); const g = SIGNS[m]; for (let i = 0; i < g.length; i++) await h.click(`[data-r="${i}"]`, (SYMS.indexOf(g[i]) - 1 + SYMS.length) % SYMS.length || SYMS.length); await h.click('[data-try]'); await h.solved('island.well');
    await h.use('scope'); await h.click('[data-pan="1"]', SCOPE[m].ship - 1); await h.click('[data-flash]'); await h.shot('l1_scope'); await h.pump(70); await h.close();
    await h.use('padlock'); const d = m === 'easy' ? [4, 1, 0] : [0, 0, 0]; for (const [i, v] of [4, 1, 8].entries()) if (v - d[i]) await h.click(`[data-id="${i}"]`, v - d[i]); await h.pump(10); await h.shot('l1_lock'); await h.idle();
    await h.use('bellBoard'); await h.close(); await h.use('bell'); for (const k of BELL[m]) await h.click(`[data-id="${k}"]`); await h.pump(10); await h.shot('l1_bell'); await h.solved('island.bell'); await h.dialogs();
    await h.use('logs'); await h.use('shovel'); await h.use('mound' + (MOUNDS[m].findIndex((q) => !q.ok))); await h.use('mound' + MOUNDS[m].findIndex((q) => q.ok)); await h.solved('island.dig'); await h.shot('l1_dig'); await h.dialogs();
    await h.use('padlock'); await h.shot('l1_keys'); const bad = keyIndex(m) ? 0 : 1; await h.click(`[data-key="${bad}"]`); await h.click(`[data-key="${keyIndex(m)}"]`); await h.solved('island.door'); await h.pump(30); await h.shot('l1_page');
  },
};
