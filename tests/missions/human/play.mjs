#!/usr/bin/env node
// node tests/missions/human/play.mjs --from=m01 --upto=m05 [--dist=dist] [--shots=dir] [--out=report.json] [--fails=4] [--quiet] [--more=12] (צילום גם באמצע: כל שורה וכל 12 שנ׳) [--quality=low]
import fs from 'node:fs';
import { openGame } from './human.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const from = arg('from', 'm01'), upto = arg('upto', from), t0 = Date.now();
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), quiet: process.argv.includes('--quiet'), params: arg('params', ''), more: +arg('more', 0), quality: arg('quality') });
const out = [];
try {
  if (from !== 'm01') await h.skipTo(from);
  for (let i = +from.slice(1); i <= +upto.slice(1); i++) out.push(await h.play('m' + String(i).padStart(2, '0'), { maxFails: +arg('fails', 4) }));
} catch (e) { console.error('חריגה:', e); }
const sys = await h.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; '))).catch(() => []);
console.log('\n===== סיכום =====');
for (const r of out) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · כישלונות: ${r.fails.join(',') || 'אין'} · מתים: ${(r.dead || []).join('; ') || 'אין'}${r.why ? ' · ' + r.why : ''}`);
for (const n of h.notes) console.log('  ! ' + n);
console.log('שגיאות מערכת:', sys.join(' | ') || 'אין', '· קונסול:', h.errors.slice(0, 5).join(' | ') || 'אין', '· זמן אמת', Math.round((Date.now() - t0) / 1000) + ' שנ׳');
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify({ out, notes: h.notes, timeline: h.timeline, sys, errors: h.errors }, null, 1));
await h.close(); process.exit(0);
