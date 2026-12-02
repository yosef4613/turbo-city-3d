#!/usr/bin/env node
// [סבב 7, סוכן A — פרק 2] m06 מקרוב: המירוץ בקטעים של 4 שנ' משחק עם צילום אחרי כל קטע, אירועי משטרה,
// התנגשויות (שלי ושל שוקי) והרכבים סביב — כדי לראות מה קורה בתחילת הטיילת (פקק / תאונה / משטרה).
// שימוש: node tests/chapters/ch2/play/m06_look.mjs [--car=oldpickup] [--style=reasonable] [--secs=60] [--shots]
import { launch, toChapter2, roadPath, STYLES, writeJson } from './lib.mjs';
import { courses } from './course.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const CAR = arg('car', 'oldpickup'), STYLE = arg('style', 'reasonable'), SECS = +arg('secs', 60);
const SH = argv.includes('--shots');
const C = courses().m06;
const G = await launch();
const vid = await toChapter2(G, { car: CAR });
await G.ev(() => { const M = window.__TC3D.api('missions'); M.start('m06', { force: true, from: 2 }); window.__TC3D.step(5); });
const h = C.start.heading, bx = C.start.x - Math.sin(h) * 40, bz = C.start.z + Math.cos(h) * 40;
await G.ev(([vid, x, z, h]) => { const T = window.__TC3D; T.api('vehicles').teleport(vid, { x, z, heading: h }); T.step(30); }, [vid, bx, bz, h]);
let s = await G.st();
await G.drive(roadPath(s.p, s.a.target), STYLES.careful, { stopShort: 2 });
for (let k = 0; k < 60; k++) { s = await G.st(); if (s.a && s.a.phase === 'run') break; await G.step(10); }
const rival = await G.ev(([x, z]) => { const V = window.__TC3D.api('vehicles'), P = window.__TC3D.api('player'); let b = null, bd = 60; for (const o of V.list()) { if (o.id === P.vehicle() || o.driver !== 'ai') continue; const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = o; } } return b && b.id; }, [s.p.x, s.p.z]);
await G.watch([rival]);
await G.events();
const t0 = s.tick;
const log = [];
let fromS = 0;
for (let k = 0; k * 4 < SECS; k++) {
  const d = await G.drive(C.path, STYLES[STYLE], { race: true, max: 60 * 4, fromS });
  fromS = d.s;
  s = await G.st();
  const evs = await G.events();
  const near = await G.ev(([vid, rv]) => { const V = window.__TC3D.api('vehicles'); const me = V.get(vid), r = V.get(rv); return { me: me && [Math.round(me.x), Math.round(me.z), Math.round(me.kmh)], rival: r && [Math.round(r.x), Math.round(r.z), Math.round(r.kmh), Math.round(r.damage * 100)], cars: V.list().filter((o) => o.id !== vid && o.id !== rv && Math.hypot(o.x - me.x, o.z - me.z) < 40).map((o) => [o.id, o.type, Math.round(o.x), Math.round(o.z), o.kmh, o.driver]), wanted: window.__TC3D.api('police').wanted(), fade: (document.querySelector('.fade') || {}).className, cam: (() => { const c = window.__TC3D.api('render').camera(); return c ? [Math.round(c.position.x), Math.round(c.position.y), Math.round(c.position.z)] : null; })(), glLost: (() => { const cv = document.querySelector('canvas'); const gl = cv && (cv.getContext('webgl2') || cv.getContext('webgl')); return gl ? gl.isContextLost() : null; })(), y: me && Math.round(me.y * 10) / 10, ground: me && Math.round(window.__TC3D.api('world').heightAt(me.x, me.z) * 10) / 10 }; }, [vid, rival]);
  const row = { t: +((s.tick - t0) / 60).toFixed(1), s: Math.round(d.s), why: d.why, ...near, ev: evs.filter((e) => /collision|police|race:|mission:failed|mission:completed/.test(e.type)).map((e) => [+((e.tick - t0) / 60).toFixed(1), e.type, e.p.vid || e.p.level || e.p.reason || e.p.place || '', e.p.other || e.p.time || '', e.p.impulse || ''].join(' ')) };
  log.push(row);
  console.log(JSON.stringify(row));
  if (SH) console.log('  ', await G.shot(`m06look_${String(k).padStart(2, '0')}`));
  if (!s.a) break;
}
writeJson(`m06_look_${CAR}_${STYLE}.json`, log);
await G.close();
