#!/usr/bin/env node
// [r7-ch3, מסלול] m14 — חיפוש מקום לרמפה בגבעות שאפשר להגיע בו ל-120 קמ"ש: לכל נקודה על כביש (לא כביש מהיר, לא גשר)
// ברובע הגבעות, בשני הכיוונים — אורך הגישה הישרה מאחור (שרשרת קשתות, בלי פנייה חדה), השיפוע הממוצע בגישה,
// ונחיתה ישרה קדימה. מדפיס את המועמדים הטובים (גישה ארוכה, ירידה/מישור) ליד ראש הגבעה.
// שימוש: node tests/chapters/ch3/flow_rampsite.mjs [--near=3420,578] [--max=1400]
import { loadWorld, makeEnv } from '../../missions/world_node.mjs';
import { pointAlong, polyLength } from '../../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const [NX, NZ] = opt('near', '3420,578').split(',').map(Number);
const MAXD = +opt('max', 1400);
const world = loadWorld();
const env = makeEnv(world);
const E = world.roads.edges;
const nodeEdges = new Map();
E.forEach((e, i) => { for (const n of [e.a, e.b]) { if (!nodeEdges.has(n)) nodeEdges.set(n, []); nodeEdges.get(n).push(i); } });
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const hd = (dx, dz) => Math.atan2(dx, -dz);
const ok = (e) => e && !e.bridge && e.cls !== 'highway';
// נקודות קשת בכיוון מסוים, ממשיכים לקשת הבאה הכי ישרה בצומת (אם הפנייה < 25°)
function walk(ei, fromA, s0, dist) {
  const out = [];
  let e = E[ei], pts = fromA ? e.pts : e.pts.slice().reverse();
  const L = polyLength(pts);
  let s = fromA ? s0 : L - s0;
  let cur = pointAlong(pts, s);
  out.push([cur.x, cur.z]);
  let left = dist, guard = 0;
  let endNode = fromA ? e.b : e.a;
  while (left > 0 && guard++ < 400) {
    const q = pointAlong(pts, Math.min(L, s + 4));
    const step = Math.hypot(q.x - cur.x, q.z - cur.z);
    if (step < 0.5) {
      // סוף הקשת — הקשת הבאה הכי ישרה
      const n = pts.length, h0 = hd(pts[n - 1][0] - pts[n - 2][0], pts[n - 1][1] - pts[n - 2][1]);
      let best = null, bd = 0.45;
      for (const j of nodeEdges.get(endNode) || []) {
        if (E[j] === e || !ok(E[j])) continue;
        const f = E[j].a === endNode;
        const p2 = f ? E[j].pts : E[j].pts.slice().reverse();
        const d = Math.abs(wrap(hd(p2[1][0] - p2[0][0], p2[1][1] - p2[0][1]) - h0));
        if (d < bd) { bd = d; best = { j, f, p2 }; }
      }
      if (!best) break;
      e = E[best.j]; pts = best.p2; endNode = best.f ? e.b : e.a; s = 0;
      continue;
    }
    s += 4; left -= step; cur = q; out.push([q.x, q.z]);
    if (s >= polyLength(pts) - 0.01 && left > 0) { s = polyLength(pts); }
  }
  return out;
}
// ישר: הכיוון בכל נקודה קרוב לכיוון הרמפה (±12°), עד המרחק הזה
function straightLen(pts, h0) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) {
    const h = hd(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (Math.abs(wrap(h - h0)) > 0.21) break;
    L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return L;
}
// סימולציה גסה של הטנדר הישן (oldpickup, ‏110 כ"ס, ‏1,900 ק"ג, ‏vmax 41.7 מ'/ש') עם ניטרו — מכוילת לפי flow_ramp.mjs
// (מעמידה אחרי הסיבוב: 59 קמ"ש ברמפה; במישור 56→82 קמ"ש ב-58 מ'). מתחילים ב-v0 בתחילת הקטע (סוף הפנייה הקודמת).
const PW = +opt('pw', 52), V0 = +opt('v0', 11), VMAX = +opt('vmax', 41.7);
function sim(fwdPts) {
  let v = V0, out = [];
  for (let i = 1; i < fwdPts.length; i++) {
    const [ax, az] = fwdPts[i - 1], [bx, bz] = fwdPts[i];
    const ds = Math.hypot(bx - ax, bz - az) || 1;
    const g = (env.heightAt(bx, bz) - env.heightAt(ax, az)) / ds;
    let turn = 0;
    if (i > 1) { const [cx, cz] = fwdPts[i - 2]; turn = Math.abs(wrap(hd(bx - ax, bz - az) - hd(ax - cx, az - cz))); }
    const R = turn > 1e-4 ? ds / turn : 1e9;
    const vc = Math.sqrt(0.9 * 9.81 * R);
    const a = Math.min(4, PW / Math.max(1, v)) - 9.81 * g - 0.00035 * v * v;
    v = Math.sqrt(Math.max(0, v * v + 2 * a * ds));
    v = Math.min(v, vc, VMAX);
    out.push(v);
  }
  return { v, min: Math.min(...out) };
}
const cands = [];
E.forEach((e, ei) => {
  if (!ok(e)) return;
  const L = polyLength(e.pts);
  for (let s = 10; s < L - 10; s += 10) {
    const p = pointAlong(e.pts, s);
    if (Math.hypot(p.x - NX, p.z - NZ) > MAXD) continue;
    for (const fwd of [true, false]) {
      const h0 = fwd ? p.heading : wrap(p.heading + Math.PI);
      const back = walk(ei, !fwd, fwd ? L - s : s, 700);
      const ahead = walk(ei, fwd, fwd ? s : L - s, 160);
      const land = straightLen(ahead, h0);
      if (land < 90 || back.length < 20) continue;
      if (ahead.some(([x, z]) => env.isWater(x, z))) continue;
      const r = sim(back.slice().reverse());
      const lastStraight = straightLen(back, wrap(h0 + Math.PI));
      cands.push({ x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, heading: Math.round(h0 * 1000) / 1000, cls: e.cls, name: e.name || '', kmh: Math.round(r.v * 3.6), runup: back.length * 4, straight: Math.round(lastStraight), land: Math.round(land), h: Math.round(env.heightAt(p.x, p.z)), dTop: Math.round(Math.hypot(p.x - NX, p.z - NZ)), edge: ei });
    }
  }
});
// הרמפה הנוכחית — לבדיקת הכיול
const cur = cands.filter((c) => Math.hypot(c.x - 3390, c.z - 667) < 12 && Math.abs(wrap(c.heading - 1.58)) < 0.4);
console.log('הרמפה הנוכחית (כיול):', JSON.stringify(cur));
const MINK = +opt("mink", 125);
const good = cands.filter((c) => c.kmh >= MINK && c.straight >= 60).sort((a, b) => (argv.includes("--byspeed") ? b.kmh - a.kmh : a.dTop - b.dTop));
const pick = [];
for (const c of good) if (!pick.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 120 && Math.abs(wrap(q.heading - c.heading)) < 0.5)) pick.push(c);
console.log(`מועמדים: ${cands.length}, מגיעים ל-125+: ${good.length}, אחרי סינון: ${pick.length}`);
for (const c of pick.slice(0, 15)) console.log(JSON.stringify(c));
