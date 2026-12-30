#!/usr/bin/env node
// ליד הדלת שהמשימה שולחת אליה, W לחוץ: כשההליכה נעולה (עבודה, סצנה) לא נכנסים; כשהיא חופשית — נכנסים כרגיל. m21, הגנרטור בבית החולים (30.12).
//   TC3D_DIST=<בנייה> node tests/city/rooms_locked.mjs
import { open } from '../missions/probe_lib.mjs';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const h = await open(process.env.TC3D_DIST || 'dist', '&q=low', { width: 640, height: 360 });
const r = await h.ev(async () => {
  const T = window.__TC3D, A = T.api, P = A('player'), RM = A('city').rooms(), d = RM.places().find((p) => p.id === 'hospital').doors.find((q) => q.id === 'er'), M = A('missions'), was = M.active, o = {};
  if (P.mode() === 'drive') { P.exit(true); T.stepOnly(60); } M.active = () => ({ id: 'x', stepId: 'x', target: { x: d.x, z: d.z } });
  const x = d.sill[0] + d.out[0] * 2.6 - d.out[1] * 3, z = d.sill[1] + d.out[1] * 2.6 + d.out[0] * 3, hd = Math.atan2(d.sill[0] - x, -(d.sill[1] - z));
  for (const lock of [true, false]) { P.teleport(x, z, hd); T.stepOnly(4); P.setControlEnabled(!lock); T.input.hold('up'); for (let i = 0; i < 30; i++) T.stepOnly(10); T.input.clear(); P.setControlEnabled(true); o[lock ? 'locked' : 'free'] = RM.state(); await new Promise((q) => setTimeout(q, 1500)); T.stepOnly(10); if (RM.state() !== 'out') { RM.exit(); T.stepOnly(60); } }
  M.active = was; return o;
});
ok('ההליכה נעולה: נשארים בחוץ', r.locked === 'out', r.locked); ok('ההליכה חופשית: נכנסים', r.free !== 'out', r.free); ok('אין שגיאות', !h.errors.length, h.errors.slice(0, 2).join(' | '));
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
