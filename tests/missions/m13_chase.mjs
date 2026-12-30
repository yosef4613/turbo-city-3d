#!/usr/bin/env node
// (r5-story-drives) המרדף של m13 במקשים בלבד, בלי דילוג ובלי הקפצות: נוסעים אל השוק, מציצים אחורה, ורודפים אחרי האפור עד שהוא נתקע.
// הנהג: הגה וגז לפי הדרך שבה האפור נסע (מה ששחקן רואה לפניו), בולם לפני פנייה, ורוורס כשנתקעים בקיר. שלוש התחלות.
// שימוש: node tests/missions/m13_chase.mjs <dist> [--only=0,1,2]
import { open } from './probe_lib.mjs';
import { loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';
const net = createRoadNet(loadWorld().roads);
const only = ((process.argv.find((a) => a.startsWith('--only=')) || '').slice(7) || '0,1,2').split(',').map(Number);
const STARTS = [['מהמרינה (אחרי m12)', 995, 1374], ['מהמוסך', 1414, 2176], ['ממזרח', 1760, 1770]]; let bad = 0;
for (const i of only) {
  const [name, x, z] = STARTS[i], h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist');
  const road = net.route({ x, z }, { x: 1326, z: 1771 }).map((p) => (Array.isArray(p) ? p : [p.x, p.z]));
  const r = await h.ev(([x, z, road]) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), I = T.input, W = (a) => Math.atan2(Math.sin(a), Math.cos(a)), out = { log: [], fails: 0, rev: 0 };
    if (P.vehicle()) { P.exit(); T.step(90); } if (M.active()) M.abort();
    const q0 = road[0], q1 = road[Math.min(2, road.length - 1)], q = { x: q0[0], z: q0[1], heading: Math.atan2(q1[0] - q0[0], -(q1[1] - q0[1])) }; P.teleport(q.x + 3, q.z, 0); T.step(20);
    const vid = V.spawn('sedan', { x: q.x, z: q.z, heading: q.heading }, { driver: 'none' }); T.step(5); P.enter(vid, true); T.step(60); M.start('m13', { force: true, cut: true }); T.step(30);
    const on = {}, key = (k, v) => { if (!!on[k] !== v) { on[k] = v; if (v) I.hold(k); else I.release(k); } }, free = () => { for (const k in on) key(k, false); };
    let path = null, src = null, ix = 0, still = 0, back = 0, side = 1, look = 0, t = 0, ph0 = '', flee = 0, last = null;
    let gid = null; const sp0 = V.teleport; V.teleport = (id, ...a) => { if (id !== vid) gid = id; return sp0.call(V, id, ...a); }; // האפור הוא הרכב היחיד שהמשימה מזיזה על מסלול
    const G = () => gid && V.get(gid), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const setPath = (pts, tag) => { path = pts.map((p) => (Array.isArray(p) ? p : [p.x, p.z])); src = tag; const c = V.get(P.vehicle() || vid); let bd = 1e9; path.forEach((p, k) => { const d = Math.hypot(p[0] - c.x, p[1] - c.z); if (d < bd) { bd = d; ix = k; } }); };
    while (t < 60 * 420) {
      const a = M.active(); if (!a) { if (T.state().missions.retry) { out.fails++; out.log.push([Math.round(t / 60), 'נכשל', (T.events(200).filter((e) => e.type === 'mission:failed').pop() || { payload: {} }).payload.code]); free(); if (out.fails > 2) break; T.step(60); I.tap('mission'); T.step(90); t += 150; path = null; continue; } break; }
      const ph = a.stepId + '/' + (a.phase || ''); if (ph !== ph0) { out.log.push([Math.round(t / 60), ph]); if (/mini_flee/.test(ph)) flee = t; if (/mini_end/.test(ph)) { out.chase = Math.round((t - flee) / 60); out.done = true; break; } ph0 = ph; path = null; }
      const vv = P.vehicle(); if (!vv) { free(); I.tap('use'); T.step(60); t += 60; continue; }
      const c = V.get(vv), sp = c.speed || 0, g = G();
      if (/mini_spy/.test(ph)) { if (!path) setPath(road, 'road');
        const hinted = /תציץ/.test(a.objective || ''); if (hinted && Math.abs(W(c.heading - (last ?? c.heading))) < 0.01) look = 1; key('lookBack', !!look && hinted); }
      else { key('lookBack', false); const p13 = T.m13path || window.__TC3D.m13path; if (p13 && src !== p13) { setPath(p13, p13); } }
      last = c.heading;
      if (!path) { T.stepOnly(2); t += 2; continue; }
      // המקום על הדרך: רק קדימה, וקרוב
      for (let k = ix, b = 1e9; k < Math.min(path.length, ix + 14); k++) { const d = Math.hypot(path[k][0] - c.x, path[k][1] - c.z); if (d < b - 0.01) { b = d; ix = k; } }
      const L = 5.5 + Math.abs(sp) * 0.45; let k = ix, m = 0; while (k < path.length - 1 && m < L) { m += Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]); k++; }
      const e = W(Math.atan2(path[k][0] - c.x, -(path[k][1] - c.z)) - c.heading);
      let far = k, m2 = 0; while (far < path.length - 1 && m2 < 14 + Math.abs(sp)) { m2 += Math.hypot(path[far + 1][0] - path[far][0], path[far + 1][1] - path[far][1]); far++; }
      const bend = Math.abs(W(Math.atan2(path[far][0] - path[k][0], -(path[far][1] - path[k][1])) - c.heading)); let want = /flee/.test(ph) ? 15 : 16; want = Math.min(want, Math.max(4.5, 16 - bend * 9), Math.max(4, 14 - Math.abs(e) * 10));
      if (g && /flee/.test(ph) && D(g, c) < 11) want = Math.min(want, 4);
      if (back > 0) { back -= 2; key('up', false); key('down', true); key('left', e > 0); key('right', e < 0); if (back <= 0) { still = 0; } }
      else { key('left', e < -0.05); key('right', e > 0.05); key('up', sp < want); key('down', sp > want + 1.5); still = Math.abs(sp) < 0.6 ? still + 2 : 0; if (still > 80 && T.state().player.state === 'drive') { back = 75; out.rev++; still = 0; } }
      T.stepOnly(2); t += 2;
      if (/flee/.test(ph) && t - (out.lt || 0) >= 240) { out.lt = t; out.log.push([Math.round(t / 60), g ? Math.round(D(g, c)) : null, Math.round(c.x), Math.round(c.z), Math.round(sp * 3.6), ix + '/' + path.length, Math.round(Math.hypot(path[ix][0] - c.x, path[ix][1] - c.z)), +e.toFixed(1), back > 0 ? 'R' : '']); }
    }
    free(); return out;
  }, [x, z, road]).catch((e) => ({ err: e.message.slice(0, 300) }));
  if (!r.done) bad++;
  console.log(`${r.done ? '✓' : '✗'} ${name}: מרדף ${r.chase ?? '—'} שנ׳, כישלונות ${r.fails}, רוורסים ${r.rev} — ${JSON.stringify(r.err || r.log)}`);
  await h.close();
}
process.exit(bad ? 1 : 0);
