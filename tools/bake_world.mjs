// מה שאפשר לחשב מנתוני העולם פעם אחת, בזמן הבנייה (vite.config.js · bakePlugin) ולא בכל עלייה של המשחק.
//   node tools/bake_world.mjs — מדפיס גדלים וזמנים בלי לכתוב
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { mergeParts } from '../src/core/data.js';
import { applySite } from '../src/systems/city/synagogue/layout.js';
import { applyDealer } from '../src/shared/dealer.js';
import { applyImport } from '../src/shared/importlot.js';
import { applyShuls } from '../src/shared/shuls.js';
import { applyAquarium } from '../src/shared/aquarium.js';
import { applyDepots } from '../src/shared/depots.js';
import { addPalm } from '../src/shared/palm.js';
import { addMallTrees } from '../src/shared/mall_grounds.js';
import { extendWorld } from '../src/shared/bigbridges.js';
import { addNorth } from '../src/shared/north.js';
import { applyBase } from '../src/shared/airbase.js';
import { rasterSteps } from '../src/systems/world/masks.js';
import { drain } from '../src/shared/slice.js';
import { masksKey, MASK_KEYS, MASKS_FILE } from '../src/systems/world/baked.js';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', NV64 = 'bcdfghjklmnpqrstvwzBCDFGHJKLMNPQRSTVWZ26789-_.~!*()$@#%&;:,=|?]+'; // data/voices/decode.js
const MAP = new Map([...B64].map((c, i) => [c, NV64[i]]));
const encode = (buf) => '^' + Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/./g, (c) => MAP.get(c));

// אותו עולם שהמשחק בונה לפני המסכות (systems/world/index.js · init). שינוי שם שלא נעשה כאן — הטביעה לא תתאים, והמשחק יחשב לבד
export function worldAt(dir) {
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, 'world', f), 'utf8'));
  const head = read('world.json'), out = mergeParts({}, head);
  delete out.parts;
  for (const n of head.parts || []) { const p = read(path.basename(n)); mergeParts(out, p.data && typeof p.data === 'object' && 'part' in p ? p.data : p); }
  const w = applyImport(applyAquarium(applyShuls(applyDealer(applySite(out)))));
  addPalm(w); addMallTrees(w); extendWorld(w); addNorth(w); applyDepots(w); applyBase(w); // (addEdge מוסיף רק עצים — לא נכנס לטביעה)
  return w;
}

/** [{ file, source }] — יחסית ל-data/ */
export function bakeWorld(dir) {
  const world = worldAt(dir), r = drain(rasterSteps(world)), o = { key: masksKey(world), size: {} };
  for (const k of MASK_KEYS) { o.size[k] = r[k].length; o[k] = encode(zlib.deflateRawSync(r[k], { level: 9 })); }
  return [{ file: MASKS_FILE, source: JSON.stringify(o) }];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const t = performance.now(), dir = path.resolve(path.dirname(process.argv[1]), '..', 'data');
  for (const f of bakeWorld(dir)) console.log(f.file, (f.source.length / 1024).toFixed(0) + ' ק"ב', JSON.parse(f.source).key);
  console.log(Math.round(performance.now() - t) + ' מ"ש');
}
