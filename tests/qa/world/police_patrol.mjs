// ביקורת: ניידות סיור ליד השוק — מתי ואיפה הן יורדות מהכביש, ומה המסלול שלהן באותו רגע. שימוש: node … [שניות] [זרע]
import { start } from './lib.mjs';
const [sec = '150', seed = '8'] = process.argv.slice(2);
const g = await start({ query: 'nosave&tod=12&seed=' + seed, view: [320, 180] });
const r = await g.ev((sec) => {
  const T = window.__TC3D, C = T.api('city'), V = T.api('vehicles'); T.api('player').teleport(1465, 1833.5, 1.83);
  const was = new Map(), log = []; let off = 0, n = 0, moved = 0;
  for (let i = 0; i < sec * 10; i++) {
    T.stepOnly(6);
    for (const u of T.state().police.list) {
      if (!was.has(u.vid)) { was.set(u.vid, true); if (moved++ < 2) V.teleport(u.vid, { x: 1400 + 8 * moved, z: 1814 + 2 * moved, heading: 1.87 }); continue; }
      const on = C.onRoad(u.x, u.z); n++; if (!on) off++;
      const v = V.get(u.vid);
      if (!on && (was.get(u.vid) || i % 10 === 0) && log.length < 60) log.push([+(i / 10).toFixed(1), u.vid, u.role, Math.round(u.x), Math.round(u.z), Math.round(C.nearestRoad(u.x, u.z, 200).dist), 'v' + Math.round(u.sp), 'h' + v.heading.toFixed(2), 'path' + u.path, 'goal' + u.goal, 'st' + u.stuck, 'dmg' + (+v.damage || 0).toFixed(2)].join(' '));
      was.set(u.vid, on);
    }
  }
  return { off: +((100 * off) / Math.max(1, n)).toFixed(1), n, c: T.state().police.counts, log };
}, +sec);
console.log(r.log.join('\n')); console.log(JSON.stringify({ off: r.off, n: r.n, c: r.c })); if (g.errors.length) console.log(g.errors.slice(0, 3)); await g.end();
