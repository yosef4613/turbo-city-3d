// שכבות התנועה שמעל התנוחות — משותף ליוסף (body.js) ולדמויות הסיפור (npc/anim.js):
// createInertia — מעבר חלק בין מצבים (ההפרש מהתנוחה האחרונה דועך; שום איבר לא "קופץ")
// createFeet — כפות הרגליים נעולות בעולם: בעצירה, בסיבוב במקום ובהעברת משקל הרגל עושה צעד קטן במקום להחליק
// createGaze — עיניים, ראש וגוף אל מטרת מבט: העיניים קודם (קפיצת מבט), הראש אחריהן, הגוף מעט; מצמוץ
// createFidget — תנועות קטנות ונדירות בעמידה (מסדר שרוול, שעון, יד על המותן, ידיים שלובות)
// הכול דטרמיניסטי (בלי Math.random) ובלי הקצאות בכל פריים.
import { newPose, copyPose, KL, KR, putHand, aimHand, fingers, breath } from './animator.js';
import { DIM } from './character.js';
import { diffPose, addPose } from './pose_ops.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PI2 = Math.PI * 2;
const wrap = (a) => { a = (a + Math.PI) % PI2; if (a < 0) a += PI2; return a - Math.PI; };

export function rng32(seed) {
  let a = (seed * 2654435761) >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- אינרציה ----------
export function createInertia() {
  const last = newPose(), off = newPose();
  let dur = 0.25, t = 1, has = false, pend = false;
  return {
    start(d) { if (has) { dur = Math.max(0.04, d); pend = true; } },
    reset() { has = false; t = 1; pend = false; },
    apply(p, dt) {
      if (pend) {
        pend = false; t = 0;
        diffPose(off, last, p);
        // היד הייתה בלי IK — אין מקום "אחרון" להתחיל ממנו
        if (last.ikLw <= 0.001) off.ikLx = off.ikLy = off.ikLz = 0;
        if (last.ikRw <= 0.001) off.ikRx = off.ikRy = off.ikRz = 0;
      }
      if (t < 1) {
        t = Math.min(1, t + dt / dur);
        const d = 1 - t * t * t * (t * (6 * t - 15) + 10), wL = p.ikLw, wR = p.ikRw;
        addPose(p, off, d);
        // התנוחה החדשה בלי IK: היד משתחררת מהמקום האחרון שלה (ולא "נמשכת" אל הראשית)
        if (wL <= 0.001) { p.ikLx = last.ikLx; p.ikLy = last.ikLy; p.ikLz = last.ikLz; }
        if (wR <= 0.001) { p.ikRx = last.ikRx; p.ikRy = last.ikRy; p.ikRz = last.ikRz; }
      }
      copyPose(last, p);
      has = true;
    },
    last, busy: () => t < 1,
  };
}

// ---------- כפות הרגליים ----------
// לכל רגל נשמרת סטייה בעולם (ex, ez, eyaw) בין "הכף הרצויה" (מהתנוחה) לכף בפועל. רגל במגע — הכף לא זזה בעולם, והסטייה
// סופגת כל תנועה של הגוף. רגל באוויר — הסטייה נעלמת עד הנחיתה. בעמידה, סטייה גדולה → צעד קטן (הרגל עם הסטייה הגדולה קודם)
export function createFeet() {
  const mk = (K, sx) => ({ K, sx, x: 0, z: 0, yaw: 0, ex: 0, ez: 0, ey: 0, st: -1, sd: 0.3, sx0: 0, sz0: 0, sy0: 0, lift: 0, amp: 0, air: false });
  const L = mk(KL, -1), R = mk(KR, 1);
  let has = false, px = 0, pz = 0, rest = 0;
  const F = { x: 0, z: 0, yaw: 0 };
  // הכף הרצויה בעולם. rh — כיוון (0 = צפון, ימינה חיובי): מקומי (x, z) → עולם
  function want(p, f, fz, rx, rz, s, c, rh) {
    const lx = p[f.K.gx], lz = fz;
    F.x = rx + lx * c - lz * s; F.z = rz + lx * s + lz * c; F.yaw = rh - p[f.K.gyaw];
  }
  function one(p, f, con, fz, w, rx, rz, s, c, rh, dt, spd) {
    want(p, f, fz, rx, rz, s, c, rh);
    if (f.st >= 0) {
      // צעד קטן
      f.st = Math.min(1, f.st + dt / f.sd);
      const e = f.st * f.st * (3 - 2 * f.st), j = 1 - e;
      f.ex = f.sx0 * j; f.ez = f.sz0 * j; f.ey = f.sy0 * j;
      f.lift = Math.sin(Math.PI * f.st) * f.amp;
      if (f.st >= 1) { f.st = -1; f.lift = 0; rest = 0.04; }
    } else if (con) {
      // נחתה עכשיו — ננעלת במקום הנחיתה (הסטייה שנשארה מהתנופה); אחרת — נשארת איפה שהייתה בעולם
      if (!f.air) { f.ex = f.x - F.x; f.ez = f.z - F.z; f.ey = wrap(f.yaw - F.yaw); }
      const d = Math.hypot(f.ex, f.ez), lim = lerp(0.42, 0.3, w);
      if (d > lim) { f.ex *= lim / d; f.ez *= lim / d; }
      f.ey = clamp(f.ey, -0.8, 0.8);
      f.lift *= Math.exp(-dt * 14);
    } else {
      const k = Math.exp(-dt * (9 + 3 * spd));
      f.ex *= k; f.ez *= k; f.ey *= k; f.lift *= Math.exp(-dt * 14);
    }
    f.air = !con && f.st < 0;
    f.x = F.x + f.ex; f.z = F.z + f.ez; f.yaw = F.yaw + f.ey;
    // חזרה למרחב הדמות
    p[f.K.gx] += f.ex * c + f.ez * s; p[f.K.gz] += -f.ex * s + f.ez * c;
    p[f.K.gyaw] -= f.ey; p[f.K.gy] += f.lift; p[f.K.gp] -= f.lift * 1.6 * (f.st >= 0 && f.st < 0.6 ? 1 : 0.2);
  }
  function err(f) { return Math.hypot(f.ex, f.ez) + Math.abs(f.ey) * 0.16; }
  function step(f, dt0) { f.st = 0; f.sx0 = f.ex; f.sz0 = f.ez; f.sy0 = f.ey; const d = Math.hypot(f.ex, f.ez); f.sd = dt0 * (0.85 + Math.min(0.5, d)); f.amp = 0.025 + Math.min(0.06, d * 0.22 + Math.abs(f.ey) * 0.035); }
  return {
    reset() { has = false; },
    // p — התנוחה (משתנה) · rx, rz, rh — השורש בעולם · w — משקל ההליכה 0..1 · cL/cR, fzL/fzR — מגע ומיקום הכף (CONTACT) · spd
    apply(p, rx, rz, rh, dt, w, cL, cR, fzL, fzR, spd) {
      const s = Math.sin(rh), c = Math.cos(rh);
      const jump = has ? Math.hypot(rx - px, rz - pz) : 9;
      px = rx; pz = rz;
      const g = clamp(w, 0, 1);
      const zL = lerp(p.lz, fzL, g), zR = lerp(p.rz, fzR, g);
      if (jump > 1.2 + spd * dt * 2) {
        want(p, L, zL, rx, rz, s, c, rh); L.x = F.x; L.z = F.z; L.yaw = F.yaw; L.ex = L.ez = L.ey = 0; L.st = -1; L.lift = 0; L.air = false;
        want(p, R, zR, rx, rz, s, c, rh); R.x = F.x; R.z = F.z; R.yaw = F.yaw; R.ex = R.ez = R.ey = 0; R.st = -1; R.lift = 0; R.air = false;
        has = true; return;
      }
      if (g > 0.5) { if (L.st >= 0) { L.st = -1; } if (R.st >= 0) { R.st = -1; } }
      one(p, L, g < 0.12 || cL, zL, g, rx, rz, s, c, rh, dt, spd);
      one(p, R, g < 0.12 || cR, zR, g, rx, rz, s, c, rh, dt, spd);
      if (rest > 0) rest -= dt;
      if (g < 0.12 && L.st < 0 && R.st < 0 && rest <= 0) {
        const a = err(L), b = err(R), lim = 0.05;
        if (Math.max(a, b) > lim) step(a >= b ? L : R, Math.max(a, b) > 0.22 ? 0.24 : 0.32);
      }
      // הגוף בין הרגליים בזמן שהן רחוקות (בלימה), ונמוך מספיק כדי להגיע לשתיהן
      const mx = (L.ex + R.ex) * 0.25, mz = (L.ez + R.ez) * 0.25;
      p.hx += mx * c + mz * s; p.hz += -mx * s + mz * c;
      heelUp(p, KL, -1); heelUp(p, KR, 1);
      fitHips(p, w);
    },
    stepping: () => (L.st >= 0 ? -1 : R.st >= 0 ? 1 : 0),
    feet: [L, R],
  };
}
// רגל נעולה שנשארה מאחור: העקב עולה (כמו בדחיפה) לפני שהאגן יורד
function heelUp(p, K, sx) {
  const M = 0.838, dz = p[K.gz] - p.hz, dx = p[K.gx] - (p.hx + sx * DIM.legX);
  if (dz <= 0.05) return;
  const y = p.hy - (DIM.hipsY - DIM.thighY) - Math.sqrt(Math.max(0.12, M * M - dz * dz - dx * dx)), up = Math.min(0.12, y - p[K.gy]);
  if (up <= 0) return;
  p[K.gy] += up; p[K.gz] -= up * 0.3; p[K.gp] = Math.max(-1.05, p[K.gp] - up * 4.5);
}
// האגן לא גבוה ממה שהרגליים מגיעות אליו
// move — 0 בעמידה (רגליים כמעט ישרות) … 1 בהליכה (הברך רכה, בלי "נעילה")
export function fitHips(p, move = 1) {
  const M = 0.8436 - 0.0016 * move, drop = DIM.hipsY - DIM.thighY, X = DIM.legX;
  // מפרקי הירך בפועל: האגן נוטה (hr), מסתובב (hyaw) ורוכן (hp)
  const sr = Math.sin(p.hr) * X, sy = Math.sin(p.hyaw) * X, zp = -drop * Math.sin(p.hp);
  const dL = Math.hypot(p.lx - (p.hx - X), p.lz - (p.hz + zp + sy)), dR = Math.hypot(p.rx - (p.hx + X), p.rz - (p.hz + zp - sy));
  const a = p.ly + Math.sqrt(Math.max(0.12, M * M - dL * dL)) + drop + sr, b = p.ry + Math.sqrt(Math.max(0.12, M * M - dR * dR)) + drop - sr;
  const m = Math.min(a, b);
  if (p.hy > m) p.hy = m;
}

// ---------- מבט ----------
// המטרה — yaw (חיובי שמאלה) ו-pitch (חיובי למעלה) יחסית לגוף. apply מוסיף לתנוחה: עיניים, ראש, צוואר, חזה
export function createGaze({ seed = 1, stiff = 7 } = {}) {
  const rnd = rng32(seed * 31 + 7);
  let ty = 0, tp = 0, hy = 0, hp = 0, vy = 0, vp = 0, ey = 0, ep = 0, t = 0, blinkAt = 1 + 3 * rnd(), blinkT = -1, blink = 0, sacAt = 1, sx = 0, sy = 0, lastTy = 0, glAt = 3 + 5 * rnd(), glEnd = 0, gl = 0, glp = 0, dbl = false;
  return {
    set(y, p) { ty = clamp(+y || 0, -1.25, 1.25); tp = clamp(+p || 0, -0.6, 0.6); },
    // glance — עוצמת המבטים הקטנים הצידה (0..1)
    update(dt, glance = 1, speaking = false) {
      t += dt;
      if (t >= glAt) { gl = (rnd() < 0.5 ? -1 : 1) * (0.14 + 0.3 * rnd()); glp = (rnd() - 0.6) * 0.12; glEnd = t + 0.8 + 1.5 * rnd(); glAt = glEnd + 3 + 6 * rnd(); }
      const g = t < glEnd ? glance : 0;
      const y = clamp(ty + gl * g, -1.25, 1.25), p = clamp(tp + glp * g, -0.6, 0.6);
      hy += vy * dt; hp += vp * dt;
      const w = stiff, h = Math.min(dt, 0.05);
      vy += (w * w * (y * 0.82 - hy) - 2 * w * vy) * h; vp += (w * w * (p * 0.8 - hp) - 2 * w * vp) * h;
      // העיניים: משלימות את מה שהראש עוד לא הגיע אליו, ועוד קפיצות מבט זעירות
      if (t >= sacAt) { sx = (rnd() - 0.5) * 0.07; sy = (rnd() - 0.5) * 0.04; sacAt = t + 0.35 + 1.4 * rnd(); }
      const k = 1 - Math.exp(-dt * 26);
      ey += (clamp(y - hy + sx, -0.42, 0.42) - ey) * k; ep += (clamp(p - hp + sy, -0.22, 0.22) - ep) * k;
      // מצמוץ: מהיר בסגירה, איטי בפתיחה; גם בקפיצת מבט גדולה; בדיבור — יותר
      if (Math.abs(y - lastTy) > 0.45 && blinkT < 0 && t > blinkAt - 2.5) blinkAt = t;
      lastTy = y;
      if (blinkT < 0 && t >= blinkAt) { blinkT = 0; dbl = rnd() < 0.16; }
      if (blinkT >= 0) {
        blinkT += dt;
        blink = blinkT < 0.06 ? blinkT / 0.06 : 1 - smooth(0.08, 0.2, blinkT);
        if (blinkT > 0.2) { blinkT = -1; blink = 0; blinkAt = t + (dbl ? 0.1 : (speaking ? 1.6 : 2.4) + 3.2 * rnd()); }
      } else blink = 0;
    },
    apply(p, k = 1) {
      p.hdy += hy * 0.58 * k; p.ny += hy * 0.3 * k; p.cy += hy * 0.12 * k;
      p.hdp -= hp * 0.62 * k; p.np -= hp * 0.38 * k;
      p.hdr -= hy * 0.06 * k;
      p.gzy += ey * k; p.gzp += ep * k; p.blk = Math.max(p.blk, blink);
    },
    blink: () => blink, head: () => hy, target: () => ty,
  };
}

// ---------- תנועות קטנות בעמידה ----------
export const FIDGETS = ['cuff', 'watch', 'hip', 'fold'];
const FDUR = { cuff: 2.7, watch: 2.4, hip: 6.5, fold: 7.5 };
// e — משקל 0..1, u — זמן מתחילת התנועה
export function fidgetPose(p, kind, e, u, belly = 0) {
  if (e <= 0.001) return;
  const hy = p.hy, bz = -0.05 * belly;
  if (kind === 'cuff') {
    // יד ימין מסדרת את השרוול של שמאל, מול הבטן
    const s = Math.sin(u * 7) * 0.012 * smooth(0.45, 0.7, u);
    putHand(p, KL, e, -0.075, hy + 0.2, -0.29 + bz, -0.35);
    aimHand(p, KL, e, 0.86, -0.12, -0.5, 0, -1, 0);
    putHand(p, KR, e, 0.1 + s, hy + 0.255, -0.31 + bz, 0.35);
    aimHand(p, KR, e, -0.8, -0.42, 0.1, -0.35, -0.8, 0.45);
    fingers(p, KL, e, 0.3, 0.3, 0); fingers(p, KR, e, 0.66, 0.75, 0);
    p.hdp += 0.24 * e; p.np += 0.1 * e; p.gzp -= 0.14 * e; p.hdy += 0.05 * e;
  } else if (kind === 'watch') {
    putHand(p, KL, e, -0.03, hy + 0.36, -0.3 + bz, -0.55);
    aimHand(p, KL, e, 0.95, 0.05, -0.3, 0.1, -0.75, 0.66);
    fingers(p, KL, e, 0.6, 0.5, 0);
    p.hdp += 0.26 * e; p.np += 0.12 * e; p.hdy += 0.12 * e; p.gzp -= 0.16 * e; p.aLab += 0.05 * e;
  } else if (kind === 'hip') {
    // יד ימין על המותן: הכף על החגורה, המרפק החוצה
    putHand(p, KR, e, 0.205, hy + 0.055, 0.025, 1.4);
    aimHand(p, KR, e, -0.45, -0.42, -0.8, -0.85, 0.1, 0.2);
    fingers(p, KR, e, 0.3, 0.1, 0);
    p.cr -= 0.02 * e;
  } else if (kind === 'fold') {
    // ידיים שלובות: האמות זו על זו מול החזה; ימין מתחת לזרוע שמאל, שמאל מונחת על זרוע ימין
    putHand(p, KR, e, -0.055, hy + 0.27, -0.2 + bz, 0.1);
    aimHand(p, KR, e, -0.88, 0.25, 0.42, 0.4, 0.05, 0.9);
    putHand(p, KL, e, 0.05, hy + 0.31, -0.262 + bz, -0.1);
    aimHand(p, KL, e, 0.86, 0.12, 0.45, -0.45, 0.0, 0.9);
    fingers(p, KL, e, 0.32, 0.2, 0); fingers(p, KR, e, 0.4, 0.3, 0);
    p.sp -= 0.02 * e; p.cp -= 0.01 * e;
  }
}
export function createFidget({ seed = 1, first = 9, every = 15 } = {}) {
  const rnd = rng32(seed * 101 + 13);
  let next = first + 5 * rnd(), kind = null, u = 0, k = 0, t = 0, prev = -1;
  return {
    // ok — עומדים בשקט (בלי הליכה, פעולה או דיבור); אחרת התנועה נעלמת מהר
    update(dt, ok) {
      if (!ok) { t = 0; if (kind) { k = Math.max(0, k - dt / 0.22); if (k <= 0) kind = null; } if (next < 4) next = 4 + 4 * rnd(); return; }
      t += dt;
      if (!kind && t >= next) {
        let i = Math.floor(rnd() * FIDGETS.length); if (i === prev) i = (i + 1) % FIDGETS.length;
        prev = i; kind = FIDGETS[i]; u = 0; k = 0;
      }
      if (kind) {
        u += dt;
        const D = FDUR[kind];
        k = u < D ? Math.min(1, k + dt / 0.55) : Math.max(0, k - dt / 0.6);
        if (u >= D && k <= 0) { kind = null; t = 0; next = every + 12 * rnd(); }
      }
    },
    apply(p, belly) { if (kind) fidgetPose(p, kind, k * k * (3 - 2 * k), u, belly); },
    kind: () => kind,
    force(kd) { kind = kd; u = 0; k = 0; },
  };
}
export { breath };
