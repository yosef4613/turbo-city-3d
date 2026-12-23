#!/usr/bin/env node
// מריץ בדיקת דפדפן רגילה רק כשיש מקום פנוי (לכל היותר 2 דפדפנים במחשב): node tests/missions/human/with_slot.mjs tests/missions/missions.mjs --no-build
import { spawnSync } from 'node:child_process';
import { slot } from './human.mjs';
const free = await slot();
const r = spawnSync(process.execPath, process.argv.slice(2), { stdio: 'inherit' });
free();
process.exit(r.status ?? 1);
