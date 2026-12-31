// "סוד המבצר" — המהלך של כל חידה, כמו שחקן: עומד ליד המקום, רואה את ההנחיה, F, וכפתורים. כולל טעות אחת לפני הפתרון. h — tests/escape/fort.mjs
import * as D from '../../src/systems/city/fortsecret/data.js';
export const PLAY = {
  async gate(h) {
    await h.use('relief'); await h.shot('01_relief'); await h.close(); await h.use('gate'); for (const i of [0, 1, 2]) await h.click(`[data-id="s${i}"]`); await h.click('[data-id="go"]'); await h.pump(60); ok(h, 'קל מדי: השער סגור', !(await h.S()).solved.gate);
    await h.click('[data-id="s1"]'); await h.click('[data-id="s4"]'); await h.shot('02_gate_focus'); await h.click('[data-id="go"]'); await h.solved('gate'); await h.idle(); await h.pump(120); await h.shot('03_gate_open'); await h.use('gateSeal'); await h.has('seal0');
  },
  async plan(h) {
    await h.use('elkana'); await h.use('plan'); await h.shot('04_plan'); const p = JSON.parse(JSON.stringify(D.PLAN0));
    for (let i = 0; i < 9; i++) { const j = p.tile.indexOf(i); if (j !== i) { await h.click(`[data-i="${i}"]`); await h.click(`[data-i="${j}"]`); [p.tile[i], p.tile[j]] = [p.tile[j], p.tile[i]]; [p.rot[i], p.rot[j]] = [p.rot[j], p.rot[i]]; } }
    for (let i = 0; i < 9; i++) { const n = (4 - p.rot[i]) % 4; if (n) await h.click(`[data-i="${i}"]`, 1 + n); if (i === 6) await h.shot('05_plan_near'); }
    await h.solved('plan'); await h.idle(); await h.has('valve6'); await h.has('seal2'); await h.shot('06_plan_done');
  },
  async stores(h) {
    await h.use('stores'); await h.click('[data-go]'); await h.shot('07_stores'); const want = [4, 5, 7, 0, 2, 1, 3, 6], cur = D.ROOMS.slice(); for (let i = 0; i < 8; i++) { const j = cur.indexOf(want[i]); if (j !== i) { await h.click(`[data-i="${i}"]`); await h.click(`[data-i="${j}"]`); [cur[i], cur[j]] = [cur[j], cur[i]]; } }
    await h.click('[data-go]'); await h.solved('stores'); await h.idle(); await h.pump(120); await h.use('slab'); await h.pump(20); await h.has('valve3'); await h.has('seal6'); await h.shot('08_slab');
  },
  async fires(h) {
    await h.use('keepSign'); await h.shot('09_keep_sign'); await h.close(); for (let i = 0; i < 5; i++) for (let k = 0; k < D.FIRES[i]; k++) await h.use('fire' + i); await h.solved('fires'); await h.idle(); await h.shot('10_fires'); await h.use('keepBox'); await h.pump(20); await h.has('valve1'); await h.has('seal3');
  },
};
export const ORDER = ['gate', 'plan', 'stores', 'fires', 'water', 'arch', 'table', 'echo', 'nine', 'gears', 'map', 'flow', 'seals'];
const ok = (h, n, c, d) => h.ok(n, c, d);
Object.assign(PLAY, {
  async water(h) {
    await h.use('panel'); await h.shot('11_panel'); for (const v of ['fill', 'join', 'drain', 'join']) { await h.click(`[data-id="${v}"]`); await h.until('!K.sel("[data-id=fill]") || true', 1); await h.pump(30); } await h.shot('12_water3'); for (const v of ['fill', 'join']) { await h.click(`[data-id="${v}"]`); await h.pump(30); }
    await h.solved('water'); await h.idle(); await h.use('raft'); await h.idle(); await h.pump(10); await h.use('landSeal'); await h.has('seal1'); await h.shot('13_ledge'); await h.use('raftBack'); await h.idle(); await h.use('raft'); await h.idle(); await h.use('poolDoor'); await h.idle(); await h.pump(10);
  },
});
Object.assign(PLAY, {
  async arch(h) {
    await h.use('arch'); await h.click('[data-go]'); await h.shot('14_arch0'); for (const k of [4, 6, 1, 5, 7, 0, 2]) await h.click(`[data-st="${k}"]`); await h.shot('15_arch'); await h.click('[data-go]'); await h.solved('arch'); await h.idle(); await h.pump(60);
  },
  async table(h) {
    await h.use('tableText'); await h.close(); await h.use('table'); for (const [k, n] of [[1, 'l'], [4, 'l']]) { void k; await h.click(`[data-id="${n}"]`); await h.pump(30); await h.shot('16_table_' + k); await h.click(`[data-id="${n}"]`); } await h.close();
    await h.use('dials'); await h.click('[data-id="go"]'); const cur = [0, 1, 3]; for (let i = 0; i < 3; i++) { const n = (D.SUN_CODE[i] - cur[i] + 7) % 7; if (n) await h.click(`[data-id="d${i}"]`, n); } await h.shot('17_dials'); await h.click('[data-id="go"]'); await h.solved('table'); await h.idle(); await h.pump(60);
  },
  async echo(h) {
    await h.use('ears'); for (let i = 0; i < 6; i++) { await h.click(`[data-id="e${i}"]`); await h.pump(8); if (i === 4) await h.shot('18_ears'); } await h.close(); await h.use('hook'); await h.click('[data-id="go"]'); await h.pump(12); await h.click('[data-id="p"]', 4); await h.click('[data-id="a3"]', 2); await h.click('[data-id="go"]'); await h.solved('echo'); await h.idle(); await h.has('gear24');
  },
  async nine(h) {
    await h.use('nine'); await h.click('[data-id="tap"]'); await h.click('[data-id="tap"]'); await h.click('[data-id="zero"]'); const w = async () => { await h.click('[data-id="wait"]'); await h.pump(8); }; await h.click('[data-id="f0"]'); await h.click('[data-id="f1"]'); await h.click('[data-id="tap"]'); await w(); await h.click('[data-id="f0"]'); await w(); await h.click('[data-id="f1"]'); await w(); await h.shot('19_nine'); await h.click('[data-id="f1"]'); await w(); await h.click('[data-id="tap"]'); await h.solved('nine'); await h.idle(); await h.pump(60);
  },
});
Object.assign(PLAY, {
  async gears(h) {
    await h.use('gears'); for (const [i, g] of [[0, 24], [1, 16], [2, 12], [3, 32]]) { await h.click(`[data-ax="${i}"]`); await h.click(`[data-g="${g}"]`); } await h.click('[data-go]'); ok(h, 'יחס לא נכון: הסכר סגור', !(await h.S()).solved.gears); for (const i of [0, 1]) await h.click(`[data-ax="${i}"]`, 2); await h.click('[data-ax="0"]'); await h.click('[data-g="16"]'); await h.click('[data-g="24"]'); await h.shot('20_gears'); await h.click('[data-go]'); await h.solved('gears'); await h.idle(); await h.has('seal4'); await h.pump(60); await h.use('palDoor'); await h.idle(); await h.pump(20); await h.shot('21_palace');
  },
  async map(h) {
    for (const k of ['A', 'B', 'C']) await h.use('basin' + k); await h.use('viewBoard'); await h.shot('21_view_board'); await h.close(); await h.use('palDoorIn'); await h.idle(); await h.use('map'); for (const [p, q] of [[0, 0], [1, 1], [2, 3], [3, 2]]) { await h.click(`[data-p="${p}"]`); await h.click(`[data-h="${q}"]`); } await h.click('[data-go]'); await h.shot('22_map'); await h.click('[data-p="2"]'); await h.click('[data-h="2"]'); await h.click('[data-p="3"]'); await h.click('[data-h="3"]'); await h.click('[data-go]'); await h.solved('map'); await h.idle(); await h.pump(60);
  },
  async flow(h) {
    await h.use('flow'); const w = [1, 1, 0, 2, 1], s = D.SPLIT0; await h.click('[data-id="go"]'); for (let i = 0; i < 5; i++) { const n = (w[i] - s[i] + 3) % 3; if (n) await h.click(`[data-id="w${i}"]`, n); } await h.pump(20); await h.shot('23_flow'); await h.click('[data-id="go"]'); await h.solved('flow'); await h.idle();
  },
  async seals(h) {
    await h.use('seals'); for (let i = 0; i < 6; i++) { await h.click(`[data-s="${D.SEALS[i].s}"]`); await h.click(`[data-k="${i}"]`); } await h.click('[data-go]'); for (let i = 0; i < 6; i++) { const a = D.SEALS.findIndex((q) => q.s === D.ORDER[i]), b = i === 5 ? 6 : D.SEALS.findIndex((q) => q.s === D.ORDER[i + 1]); await h.click(`[data-k="${a}"]`); await h.click(`[data-k="${b}"]`); } await h.shot('24_seals'); await h.click('[data-go]'); await h.solved('seals');
  },
});
