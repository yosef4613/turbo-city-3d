// תפאורה קבועה של פרק (מגדל השעון, הבאר, התורן): נבנית כשמתקרבים, משתחררת כשמתרחקים. ראו WORLD ב-actions/index.js.
//   const spot = createSpot(ctx, { key, x, z, parts: [(o) => {…}, …], live(o, real) {}, near: 400, far: 600, liveR: 120 });
//   WORLD = { init(ctx) { spot = createSpot(…) }, tick(dt) { spot.tick(); }, dispose() { spot.dispose(); } }
// parts — שלבי הבנייה (פונקציה, או מחולל שעוצר ב-yield): כל אחד בחלון פנוי משלו (core/idle.js), כותבים לתוך o: { root, solid(box), own: [], … }. בסוף root נכנס לסצנה.
// solid(box) — קופסת התנגשות {minX,maxX,minZ,maxZ,y0,y1}: נכנסת ונמחקת עם התפאורה. own — מה שצריך dispose (טקסטורות, חומרים).
// when() (רשות) — רק כשמחזיר true (אתר הבנייה: כל עוד הדרך חסומה).
// live(o, real) — אנימציה עדינה בכל פריים, רק כשהשחקן בתוך liveR.
import { flightView as FV } from '../../../shared/flight_view.js';
import * as THREE from 'three';
import { addFx, removeFx } from '../jobs/fx.js';

export function createSpot(ctx, d) {
  const near2 = (d.near || 400) ** 2, far2 = (d.far || 600) ** 2, live2 = (d.liveR || 120) ** 2;
  const P = {}; // מיקום השחקן (בלי הקצאה)
  let o = null, cur = null, step = 0, ready = false, gone = false, fx = false;
  const frame = { frame(real) { if (ready && d.live) d.live(o, real); } };

  function start() {
    const cols = [];
    o = {
      root: new THREE.Group(), own: [], cols, boxes: [],
      solid(b) { o.boxes.push(b); },
    };
    o.root.name = 'spot-' + d.key;
    step = 0;
    cur = null;
    ctx.defer(build, { key: 'spot:' + d.key, maxWaitMs: 4000 });
  }
  function build(deadline) {
    if (gone || !o || ready) return false;
    while (cur || step < d.parts.length) {
      if (!cur) { const r = d.parts[step++](o); if (r && typeof r.next === 'function') cur = r; }
      // שלב שהוא מחולל (function*) מתחלק גם בתוכו
      while (cur) { if (cur.next().done) cur = null; else if (performance.now() > deadline - 0.5) return true; }
      if (step < d.parts.length && performance.now() > deadline - 0.5) return true;
    }
    const C = ctx.api('city'), R = ctx.api('render');
    if (C && C.addSolid) for (const b of o.boxes) { const c = C.addSolid(b); if (c) o.cols.push(c); }
    if (R && R.add) R.add(o.root);
    ready = true;
    return false;
  }
  function drop() {
    if (!o) return;
    if (fx) { removeFx(frame); fx = false; }
    const C = ctx.api('city'), R = ctx.api('render');
    if (C && C.removeSolid) for (const c of o.cols) C.removeSolid(c);
    if (R && R.remove) R.remove(o.root);
    o.root.removeFromParent();
    o.root.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
    for (const x of o.own) if (x && x.dispose) x.dispose();
    o = null;
    cur = null;
    ready = false;
  }
  return {
    tick() {
      const A = ctx.api('player');
      if (!A || !A.positionInto || !A.positionInto(P) || !Number.isFinite(P.x)) return;
      const q = (P.x - d.x) * (P.x - d.x) + (P.z - d.z) * (P.z - d.z);
      const ok = !d.when || d.when();
      if (!o && ok && q < near2 && !FV.fast) start(); // r5-fly: חולפים מהר באוויר — לא בונים (בנייה של 8–16 מ"ש)
      else if (o && (!ok || q > far2)) drop();
      const want = ready && !!d.live && q < live2;
      if (want !== fx) { fx = want; if (want) addFx(frame); else removeFx(frame); }
    },
    get: () => (ready ? o : null), // הקבוצה הבנויה, או null
    dispose() { gone = true; drop(); },
  };
}
