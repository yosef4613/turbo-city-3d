// מנוע השוטים של הפתיחה — משותף למעוף של מסך הפתיחה ולסרט.
// שוט = מצלמה (נקודות מפתח: מיקום + מבט, יחסית ל-POI או לשחקן בסרט), משך, עדשה, הקלה. המצלמה זזה ברצף
// (Catmull-Rom כשיש יותר משתי נקודות), ובין שוטים — חיתוך. המצלמה עצמה מוזזת רק דרך player.cameraCut(..., then:'hold')
// בכל פריים (המצלמה של player היא היחידה שמזיזה את render.camera()).
// נקודה: { poi, dx, dy, dz } — dy מעל הקרקע (או מעל פני הים); { abs:true } — dy מוחלט; { actor:'pickup', fx, fy, fz } — יחסית לשחקן בסרט
// (fx ימינה, fy למעלה, fz קדימה, לפי הכיוון שלו).

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const EASE = { linear: (t) => t, smooth, io: easeIO, out: (t) => 1 - (1 - t) * (1 - t), in: (t) => t * t };

export function createResolver(U) {
  const poiCache = new Map();
  const poi = (id) => {
    if (!id) return { x: 2000, z: 2000, heading: 0 };
    if (!poiCache.has(id)) poiCache.set(id, U.api('world', 'poi', id) || null);
    return poiCache.get(id) || { x: 2000, z: 2000, heading: 0 };
  };
  const ground = (x, z) => {
    const h = U.api('world', 'heightAt', x, z);
    return Number.isFinite(h) ? Math.max(0, h) : 0;
  };
  // actors: Map name → {x,y,z,heading}
  function point(q, actors) {
    if (!q) return { x: 2000, y: 100, z: 2000 };
    if (Array.isArray(q)) return { x: q[0], y: q[1], z: q[2] };
    if (q.actor) {
      const a = actors && actors.get(q.actor);
      if (!a) return { x: 2000, y: 100, z: 2000 };
      const h = a.heading || 0, s = Math.sin(h), c = Math.cos(h);
      const fx = q.fx || 0, fz = q.fz || 0; // קדימה = (sin h, -cos h); ימינה = (cos h, sin h)
      return { x: a.x + s * fz + c * fx, y: (a.y || 0) + (q.fy || 0), z: a.z - c * fz + s * fx };
    }
    const p = poi(q.poi);
    const x = p.x + (q.dx || 0), z = p.z + (q.dz || 0);
    return { x, y: (q.abs ? 0 : ground(x, z)) + (q.dy || 0), z };
  }
  return { poi, ground, point };
}

// ערך לאורך רשימת נקודות (u 0..1) — ליניארי לשתיים, Catmull-Rom (מרכזי) ליותר
export function along(pts, u) {
  const n = pts.length;
  if (n === 1) return { ...pts[0] };
  if (n === 2) return { x: lerp(pts[0].x, pts[1].x, u), y: lerp(pts[0].y, pts[1].y, u), z: lerp(pts[0].z, pts[1].z, u) };
  const f = clamp(u, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f)), t = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
  const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  return { x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y), z: cr(p0.z, p1.z, p2.z, p3.z) };
}

// מיקום המצלמה בשוט ברגע t (שניות מתחילת השוט)
export function shotCamera(R, shot, t, actors) {
  const dur = shot.dur || 6;
  const ease = EASE[shot.ease || 'smooth'] || smooth;
  const u = ease(clamp(t / dur, 0, 1));
  const cams = (shot.cam || []).map((q) => R.point(q, actors));
  const looks = (shot.look || []).map((q) => R.point(q, actors));
  const c = cams.length ? along(cams, u) : { x: 2000, y: 120, z: 2000 };
  const l = looks.length ? along(looks, u) : { x: c.x, y: c.y - 20, z: c.z - 100 };
  // לא מתחת לקרקע / למים
  const gy = R.ground(c.x, c.z) + 1.2;
  if (c.y < gy) c.y = gy;
  const fovs = Array.isArray(shot.fov) ? shot.fov : [shot.fov || 50, shot.fov || 50];
  if (fovs.length < 2) fovs.push(fovs[0]);
  const fi = Math.min(fovs.length - 2, Math.floor(u * (fovs.length - 1))), fov = lerp(fovs[fi], fovs[fi + 1], fovs.length > 2 ? smooth(u * (fovs.length - 1) - fi) : u); // יותר משני ערכים — עדשה שנפתחת ונסגרת
  // רעד מצלמה ביד (עדין, דטרמיניסטי)
  const sh = shot.shake || 0;
  if (sh) {
    c.x += Math.sin(t * 1.7) * sh * 0.6 + Math.sin(t * 4.1) * sh * 0.15;
    c.y += Math.sin(t * 2.3 + 1) * sh * 0.4;
  }
  return { x: c.x, y: c.y, z: c.z, lx: l.x, ly: l.y, lz: l.z, fov, roll: shot.roll || 0 };
}

// מסלול לשחקן בסרט: רשימת נקודות {x,z} עם אורך מצטבר → מיקום וכיוון לפי מרחק
export function makePath(pts) {
  const P = pts.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z));
  const acc = [0];
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  const len = acc[acc.length - 1] || 0;
  return {
    len,
    at(d) {
      if (P.length < 2) return P[0] ? { x: P[0].x, z: P[0].z, heading: 0 } : null;
      d = clamp(d, 0, len);
      let i = 1;
      while (i < acc.length - 1 && acc[i] < d) i++;
      const a = P[i - 1], b = P[i];
      const seg = acc[i] - acc[i - 1] || 1;
      const t = clamp((d - acc[i - 1]) / seg, 0, 1);
      // כיוון מוחלק: מסתכלים מעט קדימה
      const ahead = this.pt(Math.min(len, d + 6));
      const back = this.pt(Math.max(0, d - 2));
      const heading = Math.atan2(ahead.x - back.x, -(ahead.z - back.z));
      return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), heading };
    },
    pt(d) {
      let i = 1;
      while (i < acc.length - 1 && acc[i] < d) i++;
      const a = P[i - 1], b = P[i];
      const seg = acc[i] - acc[i - 1] || 1;
      const t = clamp((d - acc[i - 1]) / seg, 0, 1);
      return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
    },
  };
}
