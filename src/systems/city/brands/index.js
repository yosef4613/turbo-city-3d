// המותגים בעיר — סבב 4 (בקשת הבעלים: להשתמש בכל הלוגואים שכבר עוצבו).
//   (sports.js — סמלי הקבוצות באצטדיון ובאולם — הוסר ב-r3-skytower: אין במשחק קבוצות וליגות)
//   local.js   — מותגי המעצב בעיר: מלון השדה, תחנות המוניות, המרינה הקטנה, סדנת הכפר, אסם הכפר
//   streets.js — שלטי רחוב בצמתים (שמות הרחובות), שמות המקומות (places.js), שלטי הרבעים — עברית RTL
//   wraps.js   — עטיפות האוטובוסים, משאיות המשלוחים והמוניות (מלביש את רשת הרכב, בלי לשנות את vehicles)
// ביצועים (HD 620): אטלס 2048 אחד בכרטיס לשלטים + אחד לעטיפות, העלאה חלקית בלבד (copyTextureToTexture, בלי מיפמפים),
// פענוח ב-Worker, טעינה רק בטווח (~600 מ'), עד 3 העלאות קטנות לפריים. קריאות ציור: ספורט + מקומיים + רחובות — רשת אחת
// (סבב 4 · מהירות 45: אותו אטלס; עקומת הזוהר לקודקוד — signMaterial; קודם 1 + 1 + עד ~5) + עטיפות ≤ 8.
// החיבור — שורה אחת ב-city/index.js, אחרי שדה התעופה:
//   lm = (await import('./brands/index.js')).withBrands(lm, { world, env, ctx });
import * as THREE from 'three';
import { createAtlas } from './atlas.js';
import { buildLocal } from './local.js';
import { buildStreets } from './streets.js';
import { createWraps } from './wraps.js';
import { FLAT, FLAT_ALL, flatCell } from './cells.js';
import { decodeStats } from './decode.js';
import { signMaterial, signGeometry } from '../signs.js';
import { GRID } from '../../../shared/grid.js';

export function withBrands(lm, { world, env, ctx }) {
  if (!lm) return lm;
  try {
    const atlas = createAtlas(ctx, { name: 'brands-city', budget: 3 });
    for (const k of FLAT_ALL) atlas.paint(flatCell(k), (g, w, h) => { g.fillStyle = FLAT[k]; g.fillRect(0, 0, w, h); }, -1);
    const group = new THREE.Group();
    group.name = 'brands-city';
    const parts = {};
    const safe = (name, fn) => { try { parts[name] = fn(); } catch (e) { ctx.warn('מותגים: ' + name + ' — ' + (e && e.message)); } };
    // סמלי הקבוצות באצטדיון ובאולם (sports.js) — הוסרו (r3-skytower: אין במשחק קבוצות וליגות; האצטדיון → היכל התערוכות)
    safe('local', () => buildLocal({ world, env, atlas }));
    safe('streets', () => buildStreets({ world, env, atlas }));
    safe('wraps', () => createWraps({ ctx }));
    // ספורט, מקומיים ורחובות — רשת אחת (קריאת ציור אחת): הגאומטריות של החלקים נשארות המקור (ה-uv שלהן מתעדכן —
    // סמלים מתחלפים, שמות רחובות) ומסונכרנות לרשת המאוחדת בכל פריים, רק כשהשתנו (version)
    const srcs = [];
    if (parts.sports) srcs.push({ geo: parts.sports.object.geometry, em: [0.12, 0.7] });
    if (parts.local) srcs.push({ geo: parts.local.object.geometry, em: [0.1, 0.75] });
    if (parts.streets) for (const m of parts.streets.object.children) srcs.push({ geo: m.geometry, em: [0.05, 0.35] });
    let merged = null;
    if (srcs.length) {
      let nv = 0;
      for (const s of srcs) { s.at = nv; nv += s.geo.attributes.position.count; s.ver = -1; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), EM = new Float32Array(nv * 2);
      for (const s of srcs) {
        const a = s.geo.attributes;
        P.set(a.position.array, s.at * 3); N.set(a.normal.array, s.at * 3); UV.set(a.uv.array, s.at * 2);
        for (let i = 0; i < a.position.count; i++) { EM[(s.at + i) * 2] = s.em[0]; EM[(s.at + i) * 2 + 1] = s.em[1]; }
        s.ver = a.uv.version;
      }
      const geo = signGeometry(P, N, UV, EM);
      geo.attributes.uv.setUsage(THREE.DynamicDrawUsage);
      merged = new THREE.Mesh(geo, signMaterial(atlas.texture, { roughness: 0.55, metalness: 0.05 }));
      merged.name = 'brands-signs';
      merged.frustumCulled = false; // על פני כל העיר
      merged.matrixAutoUpdate = false;
      merged.receiveShadow = true; merged.castShadow = false;
      merged.userData.tcShadowSet = true;
      group.add(merged);
    }
    const syncUV = () => {
      if (!merged) return;
      const dst = merged.geometry.attributes.uv;
      for (const s of srcs) {
        const a = s.geo.attributes.uv;
        if (a.version === s.ver) continue;
        s.ver = a.version;
        dst.array.set(a.array, s.at * 2);
        dst.addUpdateRange(s.at * 2, a.array.length); dst.needsUpdate = true;
      }
    };
    env.extra.push(group);

    const prevFrame = lm.frame;
    let last = performance.now(), render = null;
    const cam0 = { x: 2000, z: 2000 };
    const perf = { frames: 0, ms: 0, max: 0, over4: 0, part: { sports: 0, local: 0, streets: 0, wraps: 0, flush: 0 } };
    const KEYS = ['sports', 'local', 'streets', 'wraps'];
    const MK = ctx.engine && ctx.engine.marks; // ?test&budget — מקטעי זמן (core/main.js)
    const MKN = KEYS.map((k) => 'city.brands.' + k);
    lm.frame = function (night, t, cam, ...rest) {
      const tp = MK ? performance.now() : 0;
      if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
      const t0 = performance.now();
      if (MK) MK.add('city.lm+airport', t0 - tp);
      const now = t0, dt = Math.min(0.25, (now - last) / 1000); last = now;
      const c = cam || cam0;
      // המצלמה של render (המיקום שהעיר מקבלת הוא שלה)
      if (!render) { try { render = ctx.api('render'); } catch { render = null; } }
      const n = Math.max(0, Math.min(1, night || 0)) * (GRID.on() ? 0.04 + 0.96 * GRID.level(GRID.sectorAt(c.x, c.z)) : 1); // r9: הפסקת חשמל
      let ta = t0;
      for (const k of KEYS) {
        const p = parts[k]; if (!p) continue;
        try { p.frame(dt, c, n); } catch (e) { ctx.warn('מותגים: ' + k + ' — ' + (e && e.message)); parts[k] = null; }
        const tb = performance.now(); perf.part[k] += tb - ta; if (MK) MK.add(MKN[KEYS.indexOf(k)], tb - ta); ta = tb;
      }
      syncUV();
      atlas.flush();
      const t1 = performance.now();
      perf.part.flush += t1 - ta;
      if (MK) MK.add('city.brands.flush', t1 - ta);
      const ms = t1 - t0;
      perf.frames++; perf.ms += ms; if (ms > perf.max) perf.max = ms; if (ms > 4) perf.over4++;
    };
    lm.brands = {
      atlas: () => atlas.stats(),
      /** זמן החוט הראשי של המותגים לפריים (כולל ההעלאות לכרטיס) */
      perf: () => ({ frames: perf.frames, avgMs: Math.round((perf.ms / Math.max(1, perf.frames)) * 100) / 100, maxMs: Math.round(perf.max * 10) / 10, over4ms: perf.over4, partMs: { ...perf.part } }),
      sports: () => (parts.sports ? parts.sports.stats() : null),
      local: () => (parts.local ? parts.local.stats() : null),
      streets: () => (parts.streets ? parts.streets.stats() : null),
      wraps: () => (parts.wraps ? parts.wraps.stats() : null),
      wrapForce: (id) => { if (parts.wraps) parts.wraps.force(id); },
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
