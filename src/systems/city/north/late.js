// הגאומטריה של הצפון — לא בטעינה (r8-smooth): נבנית בצעדים כשמתקרבים (core/far_region.js), לאריחים משלה (env.lateTiles, city/index.js).
// בטעינה רצה אותה בנייה בלי גאומטריה (env.lay), כדי שההתנגשות, הדקים, הפנסים והאנשים יהיו במקומם מהרגע הראשון. הרכס עצמו הוא השטח
// של העולם, והבתים והדרכים — של העיר: אלה נבנים בטעינה, ולכן קו הרקיע שרואים מהעיר לא משתנה.
import { Geo } from '../geo.js';
import { SignBoard } from '../signs.js';
import { createRegion, stepMark } from '../../../core/far_region.js';
import { warmSteps } from '../../../core/interior_loader.js';
import { NORTH } from '../../../shared/north.js';
import { northSteps, buildNorthStatic } from './build.js';

const NEAR = 1500, SHOW = 800;
const noop = () => {};
// בנאי שלא אוסף כלום (רק כדי שהקוד של הבנייה ירוץ)
class NoGeo extends Geo { constructor() { super(1); this.cap = Infinity; } grow() {} }
for (const k of Object.getOwnPropertyNames(Geo.prototype)) if (typeof Geo.prototype[k] === 'function' && k !== 'constructor' && k !== 'grow') NoGeo.prototype[k] = noop;

export async function northLate(env, ctx) {
  if (ctx.sync || !env.lateTiles) return buildNorthStatic(env);
  const none = new NoGeo(), stat = buildNorthStatic({ ...env, lay: true, geo: () => none, detail: noop, signBoard: { cell: () => 0, add: noop } });
  let board = null, signs = null;
  const R = createRegion(ctx, {
    id: 'north', near: NEAR, show: SHOW, gap: (x, z) => Math.hypot(Math.max(NORTH.x0 - x, 0, x - NORTH.x1), Math.max(NORTH.z0 - z, 0, z - NORTH.z1)),
    *build() {
      const late = env.lateTiles(), cells = []; board = new SignBoard();
      stepMark.at = 'geo'; yield* northSteps({ ...env, geo: late.geo, detail: (...a) => cells.push(a), addCollider: noop, addDeck: noop, spots: [], signBoard: board });
      stepMark.at = 'detail'; for (const c of cells) env.detail(...c); env.detailDirty(cells); yield;
      stepMark.at = 'tiles'; yield* late.finish(); stepMark.at = 'signs';
      const it = board.finishSteps('city-north-signs', { cpu: true, maxH: 4096 }); let r = it.next(); while (!r.done) { yield; r = it.next(); }
      signs = r.value; if (!signs) return; signs.userData.shadow = false; yield* warmSteps(ctx, signs); env.root.add(signs);
      const A = ctx.api('render'), gl = A && A.renderer ? A.renderer() : null; if (gl) board.release(gl);
    },
  });
  ctx.on('render:context-lost', () => { if (signs && board.tex) board.restore(); });
  await R.init(); return stat;
}
