// המסילה (r3-rail) — קבועים ועזרים משותפים למחולל (tools/worldgen/rail.mjs) ולמשחק (city/bridges.js, traffic/transit.js, ui).
// world.rail: { version:2, loop:[[x,z]…] (לולאה סגורה), y:[גובה ראש המסילה בכל נקודה — מוחלט], piers:[…], stations:[…], crossings:[] }
// הסוג בכל נקודה נגזר מהגובה מעל הקרקע (railKind): גשר על עמודים / סוללה / על הקרקע (חצץ, אדנים ופסים, בלי גדר).

export const RAIL = {
  hw: 4.2,            // חצי רוחב הסיפון / ראש הסוללה (שתי מסילות)
  track: 2.0,         // מרכז כל מסילה מהציר (ימין = כיוון הנסיעה של הרכבת הראשית)
  gauge: 1.435,       // רוחב המסילה (תקני)
  grade: 0.025,       // שיפוע מרבי (2.5%)
  clearRoad: 6.3,     // ראש המסילה מעל פני כביש/מדרכה: 5.1 מ' מעבר חופשי + 1.2 קורה
  clearWater: 6.8,    // מעל פני הנהר
  dense: 7.0,         // בעיר הצפופה (מרכז העסקים, העיר העתיקה) — תמיד מוגבה
  groundTop: 0.55,    // ראש המסילה מעל הקרקע כשהיא על הקרקע (חצץ + אדן + פס)
  viaductMin: 3.0,    // מעל זה — גשר על עמודים; מתחת — סוללת עפר (או על הקרקע)
  groundMax: 1.05,    // מתחת לזה — "על הקרקע"
  girder: 1.2,        // עומק הקורה מתחת לראש המסילה
  span: 32,           // מפתח רגיל בין עמודים
  trussSpan: 46,      // מפתח ארוך מזה — מסבך פלדה מעל הסיפון
  platformLen: 72,    // אורך רציף
  platformW: 4.4,     // רוחב רציף
};

export function railKind(top, ground) {
  const e = top - ground;
  return e >= RAIL.viaductMin ? 'v' : e >= RAIL.groundMax ? 'e' : 'g';
}

/** מסלול לאורך הלולאה (או קו פתוח — rail.pts, open: רכבת המשא): אורכים מצטברים, דגימה לפי s (אורך קשת), והטלה של נקודה */
export function railPath(rail) {
  const open = !rail.loop && Array.isArray(rail.pts);
  const pts = open ? rail.pts : rail.loop, n = pts.length, Y = rail.y || null;
  const nseg = open ? n - 1 : n;
  const cs = new Float64Array(n + 1);
  for (let i = 0; i < nseg; i++) { const a = pts[i], b = pts[(i + 1) % n]; cs[i + 1] = cs[i] + Math.hypot(b[0] - a[0], b[1] - a[1]); }
  if (open) cs[n] = cs[n - 1];
  const L = cs[nseg];
  const wrap = open ? (s) => Math.max(0, Math.min(L, s)) : (s) => { s %= L; return s < 0 ? s + L : s; };
  // אינדקס הקטע לפי s (חיפוש בינארי)
  const seg = (s) => { let lo = 0, hi = nseg - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cs[m] <= s) lo = m; else hi = m - 1; } return lo; };
  function at(s, out = {}) {
    s = wrap(s);
    const i = seg(s), j = (i + 1) % n, a = pts[i], b = pts[j];
    const len = cs[i + 1] - cs[i] || 1, t = (s - cs[i]) / len;
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t;
    out.tx = (b[0] - a[0]) / len; out.tz = (b[1] - a[1]) / len;
    out.y = Y ? Y[i] + (Y[j] - Y[i]) * t : null;
    out.i = i; out.t = t; out.s = s;
    return out;
  }
  function nearest(x, z) {
    let best = Infinity, bs = 0;
    for (let i = 0; i < nseg; i++) {
      const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const d = (x - a[0] - dx * t) ** 2 + (z - a[1] - dz * t) ** 2;
      if (d < best) { best = d; bs = cs[i] + t * Math.sqrt(l2); }
    }
    return { s: bs, d: Math.sqrt(best) };
  }
  return { pts, n, cs, L, wrap, at, nearest, open };
}
