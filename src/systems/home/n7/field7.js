// בית השכן (גרסה 7) — איפה אפשר ללכת. מפה של תאים בני 5 ס"מ שנגזרה מהגאומטריה (tools/neighbor7/walk.mjs): בכל תא עד שני גבהים שאפשר לעמוד בהם,
// אחרי שכבר הורחק רדיוס הגוף מהקירות ומהרהיטים. אותה מפה משמשת את ההולך בפנים (createWalker7) ואת יוסף בחוץ (createField7 — החצר, מדרגות החוץ והרחבה,
// דרך shared/volumes.js). תא בלי גובה בתוך המגרש — חסום; מחוץ למגרש — הקרקע הרגילה של העולם.
import { read } from './decode.js';
import { pointIn, EYE } from '../geom.js';
import { lotDist } from '../../../shared/homesite.js';

export function walkMap(P) {
  const { g, inner, lot, solids } = P.H, A = read(P, 'a', Uint8Array, { signed: false }), B = read(P, 'b', Uint8Array, { signed: false }), CB = read(P, 'cb', Uint8Array, { signed: false }), CG = read(P, 'cg', Uint8Array, { signed: false }), { W, H, c, x0, z0 } = g;
  const cell = (x, z) => { const i = Math.floor((x - x0) / c), j = Math.floor((z - z0) / c); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  const hOf = (v) => v * 0.02 - 1.02;
  // הגובה הקרוב ל-y (עד up מעליו ו-down מתחתיו), או null
  function height(x, z, y, up = 0.45, down = 0.6) {
    const k = cell(x, z); if (k < 0) return null; let best = null, bd = 9;
    for (const v of [A[k], B[k]]) if (v) { const h = hOf(v), d = h - y; if (d <= up && d >= -down && Math.abs(d) < bd) { bd = Math.abs(d); best = h; } }
    return best;
  }
  const inside = (x, z, y) => (y > 1.45 ? pointIn(x, z, inner.ground) || (x > -5.06 && x < 0.2 && z > 7.7 && z < 8.95) || (x > -3.95 && x < 0.3 && z > -0.1 && z < 1.75) : pointIn(x, z, inner.basement));
  return {
    g, height, inside, inLot: (x, z) => pointIn(x, z, lot), solids,
    heights(x, z) { const k = cell(x, z); return k < 0 ? [] : [A[k], B[k]].filter(Boolean).map(hOf); },
    tall(x, z, ground) { const k = cell(x, z); return k >= 0 && !!(ground ? CG : CB)[k]; },
    // התא הפנוי הקרוב ל-(x,z) בגובה y, עד r מ'
    near(x, z, y, r = 1, ok = null) { for (let q = 0; q <= r; q += c) for (let a = 0; a < 6.283; a += q ? Math.min(0.8, c / q) : 7) { const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, h = height(X, Z, y); if (h != null && (!ok || ok(X, Z, h))) return { x: X, z: Z, h }; } return null; },
  };
}

// ההולך בפנים: st — המקום, הגובה והכיוון. past(x, z, h) — מותר לעמוד מעבר לסף של דלת יציאה (עד שהיא מעבירה החוצה)
export function createWalker7(map, past) {
  const st = { x: 0, z: 0, h: 0, yaw: 0, pitch: -0.05, eyeY: EYE, speed: 0 };
  const pick = (x, z, h) => { const q = map.height(x, z, h, 0.4, 0.45); return q != null && (map.inside(x, z, q) || past(x, z, q)) ? q : null; };
  const tryMove = (x, z) => { const h = pick(x, z, st.h); if (h == null) return false; st.x = x; st.z = z; st.h = h; return true; };
  return {
    st, pick,
    place(x, z, h, yaw) { st.x = x; st.z = z; st.h = h; st.yaw = yaw; st.pitch = -0.05; st.eyeY = h + EYE; },
    step(fwd, side, run, turn, dt) {
      st.yaw += turn; const sp = (run ? 3.2 : 1.7) * dt, len = Math.hypot(fwd, side);
      if (len > 0.01) {
        const f = fwd / Math.max(1, len), s = side / Math.max(1, len), dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp, dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * sp;
        // החלקה לאורך קירות: ישר, בזווית קטנה לכל צד (פינות ומשקופים), ואז כל ציר לבד
        let ok = tryMove(st.x + dx, st.z + dz);
        for (const a of [0.45, -0.45, 0.9, -0.9]) { if (ok) break; const c = Math.cos(a), n = Math.sin(a); ok = tryMove(st.x + (dx * c - dz * n) * c, st.z + (dx * n + dz * c) * c); }
        if (!ok && Math.abs(dx) > 1e-4) ok = tryMove(st.x + dx, st.z); if (!ok && Math.abs(dz) > 1e-4) ok = tryMove(st.x, st.z + dz);
        st.speed = ok ? sp / dt : 0;
      } else st.speed = 0;
      st.eyeY += (st.h + EYE - st.eyeY) * Math.min(1, dt * 12);
    },
    look(dyaw, dpitch) { st.yaw += dyaw; st.pitch = Math.max(-1.2, Math.min(1.0, st.pitch + dpitch)); },
    surfaces: (x, z) => map.heights(x, z),
    blockedBy: (x, z, h) => pick(x, z, h) == null,
  };
}

// בחוץ: ההתאמה ל-shared/volumes.js. past — הסף של דלת שאפשר לעבור בה עכשיו
export function createField7(map, { toLocal, base, past, bounds }) {
  // מחוץ לקיר התומך (z > ‎-9, מתחת לחצר או מולה) עוצרים ברוחב הגוף, ולא על קו הקיר
  const mine = (l) => map.inLot(l.x, l.z) || (l.z > -9 && lotDist(l.x, l.z) < 0.3);
  // 1 — אפשר לעמוד כאן; 0 — חסום; 1- — לא שלנו (קרקע רגילה)
  const state = (l, y) => { const h = map.height(l.x, l.z, y, 0.62, 1.2); if (h != null && (!map.inside(l.x, l.z, h) || past(l.x, l.z, h))) return 1; return mine(l) ? 0 : -1; };
  const F = {
    floor(x, z, y, b) {
      const l = toLocal(x, z), Y = y == null ? Infinity : y - base;
      const at = (px, pz) => { let r = null; for (const h of map.heights(px, pz)) if (h <= Y + 0.62 && (r == null || h > r)) r = h; return r; };
      let h = at(l.x, l.z); if (h == null && mine(l)) for (const [i, j] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) { h = at(l.x + i, l.z + j); if (h != null) break; }
      return h == null ? b : Math.max(b, base + h);
    },
    move(x0, z0, x, z, y, r, out) {
      const Y = y - base, ok = (px, pz) => state(toLocal(px, pz), Y) !== 0;
      out.x = x; out.z = z; if (ok(x, z)) return;
      const dx = x - x0, dz = z - z0;
      if (ok(x0, z0)) { // החלקה לאורך הקיר
        for (const a of [0.45, -0.45, 0.9, -0.9]) { const c = Math.cos(a), n = Math.sin(a), px = x0 + (dx * c - dz * n) * c, pz = z0 + (dx * n + dz * c) * c; if (ok(px, pz)) { out.x = px; out.z = pz; return; } }
        out.x = x0; out.z = z0; if (Math.abs(dx) > 1e-4 && ok(x, z0)) out.x = x; else if (Math.abs(dz) > 1e-4 && ok(x0, z)) out.z = z; return;
      }
      for (let q = 0.1; q < 6; q += 0.1) for (let a = 0; a < 6.28; a += Math.min(0.8, 0.12 / q)) { const px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (ok(px, pz)) { out.x = px; out.z = pz; return; } } // נחת בתוך קיר (קפיצה, רכב): המקום הפנוי הקרוב
    },
    ray(o, d, far) {
      const a = toLocal(o.x, o.z), b = toLocal(o.x + d.x, o.z + d.z), dx = b.x - a.x, dz = b.z - a.z, y = o.y - base;
      for (let t = 0.25; t < far; t += 0.12) { const X = a.x + dx * t, Z = a.z + dz * t, Y = y + d.y * t; for (const s of map.solids) if (Y < s.y1 && Y > s.y0 && X > s.b[0] && X < s.b[2] && Z > s.b[1] && Z < s.b[3] && pointIn(X, Z, s.p)) return Math.max(0.25, t - 0.18); }
      return Infinity;
    },
  };
  return { id: 'neighbor_home', ...bounds, field: F };
}
