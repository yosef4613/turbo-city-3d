// המותגים בעיר — סבב 4 (בקשת הבעלים: להשתמש בכל הלוגואים שכבר עוצבו).
//   sports.js  — 16 סמלי הקבוצות: אצטדיון (שלטי לד, באנרים, דגלים, לוח תוצאות) ואולם הכדורסל, מתחלפים
//   local.js   — מותגי המעצב בעיר: מלון השדה, תחנות המוניות, המרינה הקטנה, סדנת הכפר, אסם הכפר
//   streets.js — שלטי רחוב בצמתים (שמות הרחובות), שמות המקומות (places.js), שלטי הרבעים — עברית RTL
//   wraps.js   — עטיפות האוטובוסים, משאיות המשלוחים והמוניות (מלביש את רשת הרכב, בלי לשנות את vehicles)
// ביצועים (HD 620): אטלס 2048 אחד בכרטיס לשלטים + אחד לעטיפות, העלאה חלקית בלבד (copyTextureToTexture, בלי מיפמפים),
// פענוח ב-Worker, טעינה רק בטווח (~600 מ'), עד 3 העלאות קטנות לפריים. קריאות ציור: ספורט 1 + מקומיים 1 + רחובות ≤ ~4 + עטיפות ≤ 8.
// החיבור — שורה אחת ב-city/index.js, אחרי שדה התעופה:
//   lm = (await import('./brands/index.js')).withBrands(lm, { world, env, ctx });
import * as THREE from 'three';
import { createAtlas } from './atlas.js';
import { buildSports } from './sports.js';
import { buildLocal } from './local.js';
import { buildStreets } from './streets.js';
import { createWraps } from './wraps.js';
import { FLAT, FLAT_ALL, flatCell } from './cells.js';
import { decodeStats } from './decode.js';

export function withBrands(lm, { world, env, ctx }) {
  if (!lm) return lm;
  try {
    const atlas = createAtlas(ctx, { name: 'brands-city', budget: 3 });
    for (const k of FLAT_ALL) atlas.paint(flatCell(k), (g, w, h) => { g.fillStyle = FLAT[k]; g.fillRect(0, 0, w, h); }, -1);
    const group = new THREE.Group();
    group.name = 'brands-city';
    const parts = {};
    const safe = (name, fn) => { try { parts[name] = fn(); } catch (e) { ctx.warn('מותגים: ' + name + ' — ' + (e && e.message)); } };
    safe('sports', () => buildSports({ world, env, atlas, lm, ctx }));
    safe('local', () => buildLocal({ world, env, atlas }));
    safe('streets', () => buildStreets({ world, env, atlas }));
    safe('wraps', () => createWraps({ ctx }));
    for (const k of ['sports', 'local', 'streets']) if (parts[k]) group.add(parts[k].object);
    group.traverse((o) => { o.userData.shadow = false; if (o.isMesh) o.castShadow = false; });
    env.extra.push(group);

    const prevFrame = lm.frame;
    let last = performance.now(), render = null;
    const cam0 = { x: 2000, z: 2000 };
    const perf = { frames: 0, ms: 0, max: 0, over4: 0 };
    lm.frame = function (night, t, cam) {
      if (prevFrame) prevFrame.call(lm, night, t, cam);
      const t0 = performance.now();
      const now = t0, dt = Math.min(0.25, (now - last) / 1000); last = now;
      const c = cam || cam0;
      // המצלמה של render (המיקום שהעיר מקבלת הוא שלה)
      if (!render) { try { render = ctx.api('render'); } catch { render = null; } }
      const n = Math.max(0, Math.min(1, night || 0));
      for (const k of ['sports', 'local', 'streets', 'wraps']) {
        const p = parts[k]; if (!p) continue;
        try { p.frame(dt, c, n); } catch (e) { ctx.warn('מותגים: ' + k + ' — ' + (e && e.message)); parts[k] = null; }
      }
      atlas.flush();
      const ms = performance.now() - t0;
      perf.frames++; perf.ms += ms; if (ms > perf.max) perf.max = ms; if (ms > 4) perf.over4++;
    };
    lm.brands = {
      atlas: () => atlas.stats(),
      /** זמן החוט הראשי של המותגים לפריים (כולל ההעלאות לכרטיס) */
      perf: () => ({ frames: perf.frames, avgMs: Math.round((perf.ms / Math.max(1, perf.frames)) * 100) / 100, maxMs: Math.round(perf.max * 10) / 10, over4ms: perf.over4 }),
      sports: () => (parts.sports ? parts.sports.stats() : null),
      local: () => (parts.local ? parts.local.stats() : null),
      streets: () => (parts.streets ? parts.streets.stats() : null),
      wraps: () => (parts.wraps ? parts.wraps.stats() : null),
      wrapList: () => (parts.wraps ? parts.wraps.list() : []),
      decode: () => decodeStats(),
      poles: () => (parts.streets ? parts.streets.poles.map((p) => ({ x: p.x, y: p.y, z: p.z, ta: p.ta, s1: p.s1, s2: p.s2, place: p.place, district: p.district })) : []),
      spots: () => (parts.local ? parts.local.spots : []),
      /** לבדיקות: טעינה מיידית של הכול (בלי לחכות לטווח) */
      forceLoad() { if (parts.sports) parts.sports.forceLoad(); if (parts.local) parts.local.forceLoad(); },
    };
    group.userData.brands = lm.brands;
    if (lm.done) lm.done.add('brands');
  } catch (e) { ctx.warn('המותגים בעיר לא נבנו: ' + (e && e.message)); }
  return lm;
}
