#!/usr/bin/env node
// (r3-rail) בדיקת המסילה על נתוני העולם (node בלבד, בלי דפדפן): world.json + כל החלקים (world_1, world_2…).
// פרופיל ושיפוע ≤ 2.5% · קטע על הקרקע/סוללה · מעבר חופשי מעל כבישים · אף עמוד לא על כביש/מדרכה/צומת ·
// מפתחים · רצועה בלי בניינים, עצים, פנסים ושלטים · 8 תחנות עם יציאה · תחנה צמודה לטרמינל ולקניון · רציפים שטוחים.
// שימוש: node tests/world/rail.mjs
import { loadWorldSync } from '../roads/lib.mjs';
import { railChecks } from '../../tools/worldgen/railcheck.mjs';

const results = [];
const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const w = loadWorldSync();
railChecks(w, ok);
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} עברו`);
process.exitCode = pass === results.length ? 0 : 1;
