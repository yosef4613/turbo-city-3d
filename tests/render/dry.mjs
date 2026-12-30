#!/usr/bin/env node
// הגשם נשאר מחוץ לגגות (shared/dry.js): בתוך/מחוץ, גובה, שני הכיוונים של המצולע, והבחירה של הקרובים.
// שימוש: node tests/render/dry.mjs
import assert from 'node:assert/strict';
import { addDry, dryAt, dryNear, dryZones, DRY_EDGES } from '../../src/shared/dry.js';
import { HOTEL, LOBBY, front } from '../../src/systems/city/rooms/hotel_plan.js';

const box = [[0, 0], [10, 0], [10, 6], [0, 6]];
addDry('a', box, 0, 5); addDry('b', [...box].reverse().map(([x, z]) => [x + 40, z]), 0, 5); addDry('c', box.map(([x, z]) => [x + 500, z]), 0, 5);
for (const [x, y, z, want] of [[5, 1, 3, 'a'], [45, 1, 3, 'b'], [505, 1, 3, 'c'], [5, 6, 3, null], [5, -1, 3, null], [-0.1, 1, 3, null], [10.1, 1, 3, null], [5, 1, 6.1, null], [39.9, 1, 3, null]])
  assert.equal(dryAt(x, y, z)?.id ?? null, want, `${x},${y},${z}`);
const out = [];
assert.deepEqual(dryNear(0, 0, out).map((q) => q.id), ['a', 'b']);
assert.deepEqual(dryNear(45, 0, out).map((q) => q.id), ['b', 'a']);
assert.deepEqual(dryNear(505, 0, out).map((q) => q.id), ['c']);
assert.equal(dryNear(250, 0, out).length, 0);
addDry('a', box, 0, 9); assert.equal(dryZones().length, 3, 'רישום חוזר מחליף'); assert.ok(dryAt(5, 7, 3));

// הלובי של המלון — אותו מצולע שהבנייה רושמת: כל הרהיטים והעמודים בפנים, והאי שבחוץ — לא
const ring = [[HOTEL.A[0], HOTEL.Z], ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((s) => front(0, s))];
assert.ok(ring.length <= DRY_EDGES);
addDry('lobby', ring, HOTEL.Y - 1, HOTEL.Y + HOTEL.G);
for (const [x, z] of [...LOBBY.columns, ...LOBBY.sofas.map((s) => [s[0], s[1]]), [LOBBY.lift.x, LOBBY.lift.z], [LOBBY.basin.x, LOBBY.basin.z], [HOTEL.door.x - 1.5, HOTEL.Z]]) assert.equal(dryAt(x, HOTEL.Y + 1, z)?.id, 'lobby', `בפנים: ${x},${z}`);
for (const [x, z] of [[HOTEL.door.x + 3, HOTEL.Z], [790, HOTEL.Z - 24], [790, HOTEL.Z + 24], [758, HOTEL.Z]]) assert.equal(dryAt(x, HOTEL.Y + 1, z), null, `בחוץ: ${x},${z}`);
console.log('✓ יבש מתחת לגגות, רטוב מסביב');
