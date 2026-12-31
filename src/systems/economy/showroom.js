// התצוגה לפני קנייה: "במה" מול המוסך של טורבו. רכב תצוגה (vehicles.spawn, driver:'none') שמסתובב לאט (teleport),
// ומצלמה שמראה אותו (player.cameraCut — המצלמה היחידה שמזיזה את render.camera; במצב בדיקה, אם אין cameraCut — render.setCameraOverride).
// תצוגת צבע — אותו דגם כמו הרכב שלך, בצבע החדש; תצוגת רכב — הדגם שבוחרים; תצוגת שדרוג — המצלמה על הרכב שלך.
// הרכב שלך לא משתנה עד הקנייה. גם החניה של הרכבים הקנויים — כאן (parkingPose).

const SPIN = 0.42;          // רדיאנים לשנייה
const CUT_DUR = 4;          // שניות לכל "חיתוך" של המצלמה; מתחדש כל 3 שניות כל עוד התצוגה פעילה
const CUT_EVERY = 180;      // צעדים
const TIMEOUT = 60 * 45;    // תצוגה נסגרת לבד אחרי 45 שנ' בלי פעולה

export function createShowroom(ctx, cfg, { call, fn }) {
  let stage = null;         // {x, z, heading (הכיוון מהבמה אל המוסך), y}
  let cur = null;           // {kind, data, vid (רכב התצוגה), started, target}
  let override = false;
  let lastCut = -1e9;
  let tick = 0;

  const fwd = (h) => [Math.sin(h), -Math.cos(h)];
  const free = (x, z, r) => {
    if (call('world', 'isWater', x, z)) return false;
    const near = call('city', 'collidersNear', x, z, r + 6) || [];
    for (const b of near) {
      if (!b || !Number.isFinite(b.minX)) continue;
      if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return false;
    }
    return true;
  };
  const ground = (x, z) => { const h = call('world', 'heightAt', x, z); return Number.isFinite(h) ? h : 0; };

  function findStage() {
    const S = cfg.vehicles.spot;
    const p = call('world', 'poi', S.poi);
    if (!p) return null;
    const h0 = Number.isFinite(p.heading) ? p.heading : 0;
    // 16 כיוונים × 3 מרחקים — הראשון שפנוי (בלי בניין ברדיוס 4 מ')
    for (const dist of [S.ahead, S.ahead + 8, S.ahead + 18]) {
      for (let k = 0; k < 16; k++) {
        const a = h0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
        const [fx, fz] = fwd(a);
        const x = p.x + fx * dist, z = p.z + fz * dist;
        if (free(x, z, 4)) return { x, z, heading: Math.atan2(p.x - x, -(p.z - z)), y: ground(x, z), poi: p };
      }
    }
    const [fx, fz] = fwd(h0);
    const x = p.x + fx * S.ahead, z = p.z + fz * S.ahead;
    return { x, z, heading: h0 + Math.PI, y: ground(x, z), poi: p };
  }
  const getStage = () => stage || (stage = findStage());

  function despawnShow() {
    if (cur && cur.vid) call('vehicles', 'despawn', cur.vid);
    if (cur) cur.vid = null;
  }

  function cameraOn(t) {
    if (!t) return;
    // מבט 3/4 מלפנים, מעט מלמעלה
    const h = t.heading + (t.side ? 1.25 : 0.75);
    const [fx, fz] = fwd(h);
    const d = t.dist || 7.6;
    const pose = { x: t.x + fx * d, y: t.y + (t.side ? 1.1 : 1.8), z: t.z + fz * d, lx: t.x, ly: t.y + 0.75, lz: t.z, duration: CUT_DUR, then: 'back' };
    const ok = call('player', 'cameraCut', pose);
    if (!ok && ctx.test && fn('render', 'setCameraOverride')) {
      call('render', 'setCameraOverride', { x: pose.x, y: pose.y, z: pose.z, lx: pose.lx, ly: pose.ly, lz: pose.lz, fov: 48 });
      override = true;
    }
    lastCut = tick;
  }

  function stop() {
    if (!cur) return;
    despawnShow();
    cur = null;
    call('player', 'cameraCut', null); // חזרה מיד למצלמת המשחק (אם player תומך; אחרת — בסוף ה"חיתוך", עד 4 שנ')
    if (override) { call('render', 'setCameraOverride', null); override = false; }
    ctx.emit('garage:preview-end', {});
  }

  function start(kind, data) {
    const st = getStage();
    if (!st) return null;
    const same = cur && cur.kind === kind && cur.vid && cur.type === data.type && kind !== 'upgrade';
    if (!same) despawnShow();
    const prev = cur;
    cur = { kind, data, vid: same ? prev.vid : null, type: data.type || null, started: tick, angle: same ? prev.angle : st.heading + (kind === 'rim' ? -0.25 : 0.9) };
    if (kind === 'upgrade') {
      const v = call('vehicles', 'get', data.vid);
      cur.target = v ? { x: v.x, z: v.z, y: Number.isFinite(v.y) ? v.y : ground(v.x, v.z), heading: v.heading, dist: 7 } : null;
    } else {
      if (!cur.vid) cur.vid = call('vehicles', 'spawn', data.type, { x: st.x, z: st.z, heading: cur.angle }, { driver: 'none', color: data.color, custom: data.custom }) || null;
      else if (data.color && fn('vehicles', 'setColor')) call('vehicles', 'setColor', cur.vid, data.color);
      cur.target = { x: st.x, z: st.z, y: st.y, heading: st.heading, dist: data.far || 7.4, side: kind === 'rim' };
    }
    cameraOn(cur.target);
    return { vid: cur.vid };
  }

  return {
    start,
    stop,
    current: () => cur,
    info: () => (cur ? { kind: cur.kind, id: cur.data.id || cur.data.part || null, color: cur.data.color || null, price: cur.data.price || 0, vid: cur.vid } : null),
    stage: () => getStage(),
    despawned(vid) { if (cur && cur.vid === vid) cur.vid = null; },
    // growth (מוסך טורבו גדל): המוסך עבר — הבמה נמצאת מחדש ליד ה-POI החדש
    reset() { stage = null; },
    // מקום חניה מס' i לרכב קנוי: שורה לצד הבמה
    // מקום תפוס ברכב אחר — מדלגים (קודם רכב שנקנה נוצר בתוך הרכב שכבר עמד שם)
    parkingPose(i, self) {
      const st = getStage();
      if (!st) return null;
      const side = st.heading + Math.PI / 2;
      const [sx, sz] = fwd(side);
      for (let k = i, tries = 0; tries < 24; k++, tries++) {
        const off = 7 + Math.floor(k / 2) * 3.4;
        const sgn = k % 2 ? -1 : 1;
        const x = st.x + sx * off * sgn, z = st.z + sz * off * sgn;
        if (free(x, z, 1.6) && !call('vehicles', 'nearest', x, z, 3.2, (v) => v.id !== self)) return { x, z, heading: st.heading };
      }
      return { x: st.x + sx * 7, z: st.z + sz * 7, heading: st.heading };
    },
    update(t) {
      tick = t;
      if (!cur) return;
      if (tick - cur.started > TIMEOUT) { stop(); return; }
      if (cur.vid && tick % 2 === 0) {
        cur.angle += SPIN * (2 / 60);
        const st = getStage();
        call('vehicles', 'teleport', cur.vid, { x: st.x, z: st.z, heading: cur.angle });
      }
      if (tick - lastCut >= CUT_EVERY) cameraOn(cur.target);
    },
    dispose() { stop(); },
  };
}
