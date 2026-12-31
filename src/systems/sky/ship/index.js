// ספינת האוויר (r9-sky): מזיזה את "רוח טורבו" במסלול שלה, מציירת אותה מהרחוב, מוכרת כרטיס, ומחברת את הפנים (city/rooms/airship.js) לעולם:
// יוסף "נע" איתה (player.setAloft) כדי שהעיר שמתחת תיטען, ודלת הקפיצה מוציאה אותו למצנח.
import { S, DOCK, MAST, FARE, NAME, CAB, step, pose, reset, recall, docked, left, toWorld } from './plan.js';
import { createShip, mastGeo, mastSteps } from './mesh.js';
import { mesh, fx, fz, ils } from '../kit.js';
import { setSkyView } from '../../../shared/flight_view.js';

const FAR = 300; // מ': מכאן רשת אחת לכל כלי, ותנועה דלילה
export function createAirship({ ctx, call, store, holy, toast, ask, pay, blocked, chute }) {
  const P = () => ctx.api('player'), rooms = () => call('city', 'rooms'), O = { x: 0, y: 0, z: 0, h: 0 }, U = { x: 0, y: -1, z: 0 }, Q = { x: 0, y: 600, z: 0 };
  let ship = null, made = null, mast = null, mastLo = null, n4 = 0, acc = 0, slow = false, t = 0, carry = false, drop = null, hidden = false, gy = 2; reset();
  const top = (x, z) => { Q.x = x; Q.z = z; const q = call('city', 'raycast', Q, U, 640), g = call('world', 'heightAt', x, z); return Math.max(q ? q.point.y : -99, Number.isFinite(g) ? g : 0); };
  // חלק אחד בכל צעד: הדגם, ההידור, התורן, והתורן הרחוק (יחד — עד 21 מ"ש בפריים אחד). יוסף עליה — הכול מיד
  function build() { if (ship) { const g = some(!!mast); if (g) { if (!mast) buildMast(g); else buildFar(g); } return; } if (!made) { made = createShip(); if (!S.aboard) return; } ship = made; call('render', 'add', ship.root); call('render', 'prepare', ship.root); if (S.aboard) { buildMast(); buildFar(); } }
  const ground = () => call('world', 'heightAt', MAST.x, MAST.z) || 0;
  let gen = null; // עד 2 מ"ש בצעד; מחזיר את הגאומטריה כשהיא גמורה
  function some(lo) { gen = gen || mastSteps(lo ? gy : ground(), lo); const t = performance.now(); let r = gen.next(); while (!r.done && performance.now() - t < 2) r = gen.next(); if (!r.done) return null; gen = null; return r.value; }
  function buildMast(g) { gen = null; gy = ground(); mast = mesh(g || mastGeo(gy), 'sky-mast'); mast.position.set(MAST.x, gy, MAST.z); mast.visible = false; call('render', 'add', mast); }
  function buildFar(g) { gen = null; mastLo = mesh(g || mastGeo(gy, true), 'sky-mast-far'); mastLo.position.copy(mast.position); mastLo.visible = false; call('render', 'add', mastLo); }
  const live = { x: 0, y: 0, z: 0, heading: 0, safe: () => ({ x: MAST.x + 7, z: MAST.z + 3, heading: 1.57 }) }, view = {};
  function drive(on) { if (on === carry) return; carry = on; if (on) { const D = call('city', 'decks'); if (D && D.active()) D.close(); tick(); P().setAloft(live); } else { P().setAloft(null); setSkyView(null); P().teleport(DOCK.x - CAB.door.x + 3.4, MAST.z, 0, MAST.top); } }
  function tick() { live.x = S.x; live.y = S.y; live.z = S.z; live.heading = S.h; Object.assign(view, { x: S.x, y: S.y, z: S.z, vx: fx(S.h) * S.v, vy: S.vy, vz: fz(S.h) * S.v, agl: S.y - (S.top > 0 ? S.top : 0) }); setSkyView(view, call('world', 'heightAt', S.x, S.z) || 0); }
  function up() { const D = call('city', 'decks'); if (!D) return; S.ticket = true; if (S.mode !== 'dock') { recall(); } S.t = Math.max(S.t, 40); D.open('airmast'); toast('הדלת פתוחה: ללכת ישר, על הגשרון', 'info', 3600); }
  function menu() { const b = blocked(); if (b) { toast(b); return false; } const h = ctx.clock.tod; if (h < 6 || h > 23.4) { toast(`"${NAME}" ישנה בלילה. ממריאים מ-6:00`, 'clock'); return false; } const free = !!call('sky', 'owned'), n = free ? 0 : FARE; ask(`"${NAME}" · ספינת האוויר`, [{ label: `כרטיס לסיבוב מעל העיר · ${free ? 'חינם' : ils(n)}`, run: () => { if (!pay(n, 'airship')) { toast('אין מספיק כסף', 'coin'); return; } up(); } }]); return false; }
  call('ui', 'addPlace', { id: 'sky:mast', name: `ספינת האוויר "${NAME}"`, sub: 'מעלית לראש המגדל וסיבוב מעל העיר', x: MAST.x + 5, z: MAST.z, r: 4.5, when: () => !ctx.api('sky').busy() && call('player', 'mode') === 'foot' && P().position().y < MAST.top - 5, open: menu });
  ctx.on('sky:recall', () => { call('ui', 'fade', true, 250); recall(); call('ui', 'fade', false, 500); });
  ctx.on('sky:shipjump', () => { if (!store.chute) { toast('לקפוץ מכאן אפשר עם מצנח. קורס חינם אצל נחשון, בשדה התעופה', 'plane', 5000); return; } if (holy()) return; drop = 0.05; });
  ctx.on('rooms:exit', (e) => { if (!e || e.building !== 'airship') return; if (drop != null || e.moved) return; carry = false; P().setAloft(null); setSkyView(null); const D = call('city', 'decks'); if (D) D.open('airmast', { at: { x: DOCK.x - CAB.door.x + 3.4, z: MAST.z, heading: 1.57 } }); });
  function jump() { const h = S.h + Math.PI, q = toWorld(0, 0.6, CAB.z1 + 2.2), o = { x: q.x, y: q.y, z: q.z, heading: h, vx: fx(S.h) * S.v + fx(h) * 3, vz: fz(S.h) * S.v + fz(h) * 3, vy: 1.2, from: 'ship' }; carry = false; rooms().drop(); P().setAloft(null); chute().start(o); drop = null; store.n.ship++; }
  return {
    busy: () => (S.aboard ? 'ship' : false),
    update(dt) {
      t += dt; const p = P().position(); if (!p) return; const near = Math.hypot(p.x - MAST.x, p.z - MAST.z); S.on = !holy() && ctx.clock.tod > 5.9 && ctx.clock.tod < 23.6; if (!mastLo && (S.aboard || t > 3)) build();
      if (S.mode === 'dock' && !S.aboard && near < 30 && S.ticket) S.t = Math.max(S.t, 14); // מחכה למי שקנה כרטיס
      // רחוק מיוסף (300 מ'): התנועה פעם ב-4 צעדים, והציור מחליק ביניהם. הסריקה של הגגות — רק כשיוסף עליה: המסלול עצמו נבדק מראש
      if (n4 === 0) slow = !S.aboard && (S.x - p.x) ** 2 + (S.z - p.z) ** 2 > FAR * FAR; else if (S.aboard) { slow = false; n4 = 0; dt += acc; acc = 0; }
      if (!S.aboard) S.top = null;
      if (slow) { acc += dt; if (++n4 < 4) return; step(acc, null); acc = 0; n4 = 0; return; }
      step(dt, S.aboard ? top : null); if (S.aboard) { const fly = S.mode !== 'dock'; if (fly !== carry) drive(fly); if (carry) tick(); } else if (carry) carry = false;
      if (drop != null && (drop -= dt) <= 0) jump();
    },
    frame(alpha) {
      S.alpha = Math.max(0, Math.min(1, slow ? (n4 + alpha) / 4 : alpha)); if (!ship) return; const c = call('render', 'camera'); if (!c) return; pose(O); const d = Math.hypot(O.x - c.position.x, O.y - c.position.y, O.z - c.position.z); ship.root.visible = !S.aboard && !hidden && d < 3600; if (ship.root.visible) { ship.root.position.set(O.x, O.y, O.z); ship.root.rotation.y = -O.h; ship.props.rotation.z = 0; ship.frame(d, call('render', 'isNight') ? 1 : 0); }
      if (!mastLo) return; const m = Math.hypot(MAST.x - c.position.x, MAST.z - c.position.z); mast.visible = !hidden && m < FAR; mastLo.visible = !hidden && m >= FAR && m < 1500;
    },
    near() {}, menu, up, jump: () => { drop = 0; }, plan: () => S, hide: (on) => { hidden = !!on; }, recall, left, docked,
    keys: () => (S.helm ? [['A D', 'ההגה', true], ['W S', 'לעלות ולרדת'], ['Shift', 'מהר'], ['F', 'להחזיר לרב־החובל']] : null),
    state: () => (S.aboard ? { ph: 'ship', mode: S.mode, x: S.x, y: S.y, z: S.z, h: S.h, v: S.v, i: S.i, helm: S.helm, docked: docked(), carry } : null),
    abort(why) { drop = null; if (!S.aboard) return false; const R = rooms(); carry = false; if (R && R.inside()) R.drop(); S.aboard = false; P().setAloft(null); setSkyView(null); P().setControlEnabled(true); if (why !== 'load' && why !== 'cut') P().teleport(MAST.x + 7, MAST.z + 3, 1.57); return true; },
    dispose() { if (made) made.dispose(); if (mast) { mast.removeFromParent(); mast.geometry.dispose(); } if (mastLo) { mastLo.removeFromParent(); mastLo.geometry.dispose(); } },
  };
}
