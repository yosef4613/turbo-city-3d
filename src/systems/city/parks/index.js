// הפארקים של העיר (r4-gfx-nature): שבילים, רחבות, אגמים, מזרקה, ערוגות, ספסלים, פנסים, פיקניק, גני שעשועים עם ילדים, וטיילת הנהר.
// התכנון (מיקומים ומידות) — src/shared/parks.js, משותף ל-world (בלי עצים על השבילים). המחבר: withParks ב-city/index.js —
// אחרי buildAreas ולפני buildProps/finishTiles (הגאומטריה, השלטים, האורות והחלקים הנעים מתאחדים לרשתות הקיימות של העיר).
import { planParks } from '../../../shared/parks.js';
import { buildStatic } from './build.js';
import { buildPlaygrounds, createKids } from './play.js';
import { createWater } from './water.js';
import { PullSet } from '../pull.js';

const WATER_R = { low: 170, medium: 260, high: 380 };

export function withParks(lm, { world, env, ctx }) {
  if (!lm) return lm;
  const done = lm.done || (lm.done = new Set());
  const safe = (name, fn) => { try { const r = fn(); done.add('park:' + name); return r; } catch (e) { done.add('!park:' + name); try { ctx.warn('הפארקים: ' + name + ' — ' + (e && e.message)); } catch { /* */ } return null; } };
  const plan = safe('plan', () => planParks(world));
  if (!plan || !plan.parks.length) return lm;
  if (!env.pull) env.pull = new PullSet();
  // קופסאות ההתנגשות של הפארקים: rail — כי הרכבים בודקים מול city רק את הרשת הזו (vehicles queryExtra), ומזהה ייחודי לכל
  // קופסה (המטמון שלהם לפי מזהה). הולכי רגל — אותן קופסאות.
  let nBox = 0;
  const penv = Object.create(env, { addCollider: { value: (b) => env.addCollider({ ...b, id: 'park:' + nBox++, rail: true }, null) } });
  safe('static', () => buildStatic(plan, penv));
  const sites = safe('play', () => buildPlaygrounds(plan, penv)) || [];
  const water = safe('water', () => createWater(plan, env));
  const kids = safe('kids', () => (sites.length ? createKids(sites) : null));
  if (water) env.extra.push(water.group);
  if (kids) env.extra.push(kids.mesh);
  let render = null;
  const prev = lm.frame;
  lm.frame = function (night, t, cam, lit) {
    if (prev) prev.call(lm, night, t, cam, lit);
    if (!cam) return;
    if (!render) render = ctx.api('render');
    const q = render ? render.quality() : 'low', wet = render ? render.wetness() : 0;
    if (water) water.frame(cam.x, cam.z, WATER_R[q] || WATER_R.low);
    if (kids) kids.frame(night, t, cam.x, cam.z, ctx.clock.tod, wet, env.pull, env.H);
  };
  // לבדיקות: התכנון, הגן הפעיל ומספר הילדים בתמונה
  lm.parks = { plan, birds: (x, z, r) => (water ? water.birds(x, z, r) : []), info: () => ({ boxes: nBox, parks: plan.parks.map((p) => ({ id: p.id, name: p.name, plaza: [p.plaza.x, p.plaza.z], lake: [p.lake.x, p.lake.z, p.lake.y], play: [p.play.x, p.play.z], paths: p.paths.length, benches: p.benches.length })), kids: kids ? kids.count() : 0, site: kids ? kids.site() : null, water: water ? water.list.filter((w) => w.mesh.visible).length : 0 }) };
  return lm;
}
