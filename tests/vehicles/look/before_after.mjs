#!/usr/bin/env node
// r9-cars-b: לוח לפני/אחרי — לכל דגם שורה: לפני, אחרי, צד, חזית, אחור. בלי בנייה (cars_sheet.mjs, פעם על מאגר הבסיס ופעם על הנוכחי).
// node tests/vehicles/look/before_after.mjs --base <מאגר הבסיס> --m a,b,c --out <file.jpg> [--new camper — דגם שאין לו "לפני"] [--tmp <תיקייה>]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const here = path.dirname(fileURLToPath(import.meta.url)), M = arg('m', '').split(','), NEW = arg('new', '').split(','), OUT = path.resolve(arg('out', '/tmp/ba.jpg')), TMP = path.resolve(arg('tmp', '/tmp/tc3d-ba')), W = 460, H = 280;
const shoot = (name, m, v, root) => { if (m.length) execFileSync('node', [path.join(here, 'cars_sheet.mjs'), '--out', TMP, '--name', name, '--m', m.join(','), '--v', v, '--w', W, '--h', H, '--cols', 4, '--c', 'own', ...(root ? ['--root', root] : [])], { stdio: ['ignore', 'ignore', 'inherit'] }); };
shoot('old', M.filter((m) => !NEW.includes(m)), 'f,s', path.resolve(arg('base', '')));
shoot('new', M, 'f,s,n,b');
const img = (n, m, v) => { const f = path.join(TMP, `${n}-${m}-${v}.jpg`); return `<div style="position:relative">${n === 'old' && NEW.includes(m) ? `<div style="width:${W}px;height:${H}px;background:#334;color:#fff;font:600 24px sans-serif;display:grid;place-items:center">דגם חדש</div>` : `<img src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}" style="display:block">`}<b dir="rtl" style="position:absolute;left:6px;top:4px;font:600 19px sans-serif;color:#fff;text-shadow:0 0 4px #000">${v === 'f' ? m + (n === 'old' ? ' · לפני' : ' · אחרי') : { s: 'צד', n: 'חזית', b: 'אחור' }[v]}</b></div>`; };
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W * 5, height: H * M.length } });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(5,${W}px)">${M.map((m) => img('old', m, 'f') + ['f', 's', 'n', 'b'].map((v) => img('new', m, v)).join('')).join('')}</body>`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
let q = 84; do { await p.screenshot({ path: OUT, type: 'jpeg', quality: q }); q -= 7; } while (fs.statSync(OUT).size > 250e3 && q > 40);
await b.close(); console.log(OUT, Math.round(fs.statSync(OUT).size / 1024) + 'KB');
