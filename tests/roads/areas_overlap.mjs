#!/usr/bin/env node
// r3-pedestrians: "יש על הכביש מדרכה" — בדיקה שסופרת חפיפות בין משטחי השטחים (world.areas: כיכר, חניון, חצר, רחבה...)
// והריצוף של הבלוקים העירוניים (world.blocks) לבין משטח הכביש (רצועה/שוליים/צומת) — בדגימה של 1 מ'.
// החפיפה נמדדת בדיוק על הגאומטריה שהמחולל מייצר (src/systems/city/areas.js — buildAreas/buildBlocks עם מקליט),
// מול המשולשים של הכביש (tests/roads/lib.mjs). חפיפה = נקודה שבתוך משולש של משטח וגם בתוך משולש של כביש (לא גשר מעל).
// נספרת חפיפה גלויה: המשטח לא מוסתר לפחות 3 ס"מ מתחת לאספלט (‎--all — כל חפיפה אופקית, גם מוסתרת).
// פלט: מספר החפיפות (מ"ר) לכל מקור + 20 המקומות הגרועים; קוד יציאה 1 אם יש חפיפה כלשהי.
// שימוש: node tests/roads/areas_overlap.mjs [--json out.json] [--quiet] [--all]
import fs from 'node:fs';
import { buildNet, hits, inTri, triY, Grid } from './lib.mjs';
import { buildAreas, buildBlocks } from '../../src/systems/city/areas.js';

const args = process.argv.slice(2);
const quiet = args.includes('--quiet');
const ALL = args.includes('--all');
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;

const t0 = Date.now();
const B = buildNet();
const { world, H } = B;

// מקליט: כל המשולשים של שכבות הקרקע (ground/base) מ-buildAreas/buildBlocks
const recs = [];
let cur = '?';
class Rec {
  constructor(layer) { this.layer = layer; this.src = cur; }
  push(a, b, c) {
    if (this.layer !== 'ground' && this.layer !== 'base') return;
    recs.push({ src: this.src, ax: a[0], az: a[2], ya: a[1], bx: b[0], bz: b[2], yb: b[1], cx: c[0], cz: c[2], yc: c[1],
      minX: Math.min(a[0], b[0], c[0]), maxX: Math.max(a[0], b[0], c[0]), minZ: Math.min(a[2], b[2], c[2]), maxZ: Math.max(a[2], b[2], c[2]) });
  }
  triAuto(a, b, c) { this.push(a, b, c); }
  quadAuto(a, b, c, d) { this.push(a, b, c); this.push(a, c, d); }
  quad() {} cyl() {} box() {} beam() {}
}
// משטחי השטחים: כל שטח לחוד (כדי לדעת מי חופף)
const env = { H, net: B.net, geo: (x, z, layer) => new Rec(layer), extra: [], spots: null, poi: () => null };
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };
for (const a of world.areas || []) {
  cur = 'area:' + (a.id || a.kind) + ':' + a.kind;
  try { buildAreas({ areas: [a] }, { ...env, net: { E: [], FP: B.net.FP, SH: B.net.SH } }); } catch (e) { if (!quiet) console.warn('area', a.id, e.message); }
}
for (const b of world.blocks || []) {
  cur = 'block:' + (b.id || '?') + ':' + b.district;
  buildBlocks({ blocks: [b] }, env);
}

// מול משולשי הכביש: road/shoulder (לא מדרכה — המשטח מתחת למדרכה מוסתר; לא אי)
// השוליים — רק של כביש מהיר (רצועת השפה הצרה של כביש רגיל יורדת אל הקרקע מתחת לשטח — מוסתרת, לא חפיפה)
const isRoad = (t) => t.cls === 'road' || (t.cls === 'shoulder' && t.o.t === 'e' && B.net.E[t.o.id] && B.net.E[t.o.id].shoulder);
const per = new Map();
const spots = new Map();
let total = 0;
const STEP = 1;
for (const r of recs) {
  for (let x = Math.floor(r.minX / STEP) * STEP + STEP / 2; x < r.maxX; x += STEP) {
    for (let z = Math.floor(r.minZ / STEP) * STEP + STEP / 2; z < r.maxZ; z += STEP) {
      if (!inTri(r, x, z, 0.05)) continue;
      const y = triY(r, x, z);
      const hs = hits(B, x, z, isRoad, 0.05);
      // רק כביש באותו מפלס (לא גשר שעובר מעל ולא כביש במנהרה/בתעלה עמוקה)
      // חפיפה גלויה: המשטח לא מוסתר מתחת לאספלט (פחות מ-3 ס"מ מתחתיו, או מעליו); משטח שמתחת לכביש ב-3 ס"מ ויותר
      // (הבלוקים בשכבת base, ‏0.05 מעל הקרקע מול 0.1 של הכביש) מוסתר — לא נספר (--all: כל חפיפה אופקית)
      const h = hs.find((t) => { const d = y - triY(t, x, z); return Math.abs(d) < 1.5 && (ALL || d >= -0.03); });
      if (!h) continue;
      total++;
      per.set(r.src, (per.get(r.src) || 0) + 1);
      const k = Math.round(x / 20) + ',' + Math.round(z / 20);
      const s = spots.get(k) || { x: Math.round(x), z: Math.round(z), n: 0, src: r.src, road: (h.o.t === 'e' ? 'e' : 'n') + h.o.id, above: 0 };
      s.n++;
      if (y >= triY(h, x, z) - 0.005) s.above++;
      spots.set(k, s);
    }
  }
}
const list = [...spots.values()].sort((a, b) => b.n - a.n);
const bySrc = [...per.entries()].sort((a, b) => b[1] - a[1]);
const out = { generated: new Date().toISOString(), ms: Date.now() - t0, tris: recs.length, overlapM2: total, sources: bySrc.length, bySrc: Object.fromEntries(bySrc), worst: list.slice(0, 40) };
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
if (!quiet) {
  console.log(`חפיפות משטח↔כביש: ${total} מ"ר ב-${bySrc.length} מקורות · ${recs.length} משולשי משטח (${out.ms} מ"ש)`);
  for (const [s, n] of bySrc.slice(0, 25)) console.log('  ', n.toString().padStart(6), s);
  console.log('המקומות הגרועים (x,z — מ"ר, מהם מעל הכביש):');
  for (const s of list.slice(0, 20)) console.log('  ', s.x, s.z, '—', s.n, '/', s.above, s.src, s.road);
}
process.exit(total > 0 ? 1 : 0);
