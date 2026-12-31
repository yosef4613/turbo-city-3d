// בית הספר לטיסה — הלוגיקה של שיעור ומבחן (טהור: בלי three, בלי DOM, בלי זמן אמת). הבדיקה: tests/air/exam_node.mjs
// מסלול = רשימת צעדים:
//   {k:'climb', alt, text}                       — לעלות לגובה מעל הקרקע (מ')
//   {k:'hover', x, z, rad, lo, hi, sec, text}    — ריחוף מעל נקודה, בין שני גבהים, כמה שניות
//   {k:'ring', x, y, z, r, h, text}              — לעבור דרך טבעת (h — הכיוון המתוכנן, לציור; עוברים מכל צד)
//   {k:'speed', min, sec, text}                  — להחזיק מהירות (מ"ש)
//   {k:'land', x, z, rad, text}                  — לנחות ולעצור בתוך עיגול
//   {k:'runway', x0, x1, z, half, text}          — לנחות ולעצור על המסלול
// pose בכל צעד: {x, y, z, agl, speed, vy, ground}. אירועים מוחזרים ברשימה: step, ring, near, miss, done, fail.
export const HARD = { heli: 4.2, plane: 4.5 }; // מ"ש — נחיתה קשה מזה = נכשל

export function createRun(course, kind) {
  return { course, kind, i: 0, t: 0, hold: 0, px: null, best: 1e9, missed: 0, rings: 0, air: false, vy: 0, soft: 0, over: false, ok: false, why: '', stars: 0 };
}
export const current = (R) => (R.over ? null : R.course.steps[R.i]);

/** עבר דרך הטבעת בין שתי נקודות? מישור הטבעת לפי h */
export function crossed(s, a, b) {
  const nx = Math.sin(s.h), nz = -Math.cos(s.h), d0 = (a.x - s.x) * nx + (a.z - s.z) * nz, d1 = (b.x - s.x) * nx + (b.z - s.z) * nz;
  if (d0 === d1 || d0 * d1 > 0) return false;
  const k = d0 / (d0 - d1), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
  return Math.hypot(x - s.x, y - s.y, z - s.z) <= s.r;
}

function finish(R, ok, why, out) {
  R.over = true; R.ok = ok; R.why = why;
  if (ok) { const C = R.course; R.stars = 1 + (R.missed === 0 ? 1 : 0) + (R.soft <= HARD[R.kind] * 0.45 && R.t <= C.limit * 0.75 ? 1 : 0); }
  out.push({ e: ok ? 'done' : 'fail', why, stars: R.stars, t: R.t });
}
function next(R, out) {
  R.i++; R.hold = 0; R.best = 1e9;
  if (R.i >= R.course.steps.length) finish(R, true, '', out); else out.push({ e: 'step', i: R.i, step: R.course.steps[R.i] });
}

export function step(R, dt, p) {
  const out = []; if (R.over) return out;
  R.t += dt; const s = R.course.steps[R.i], a = R.px || p;
  if (!p.ground) { R.air = true; R.vy = p.vy; }
  const landed = R.air && p.ground && a.ground === false;
  if (landed) { R.soft = Math.max(0, -R.vy); out.push({ e: 'touch', v: R.soft }); if (R.soft > HARD[R.kind]) { finish(R, false, 'נחיתה קשה מדי. להאט את הירידה לפני הקרקע.', out); return out; } }
  if (R.t > R.course.limit) { finish(R, false, 'נגמר הזמן.', out); return out; }
  const flat = (q) => Math.hypot(p.x - q.x, p.z - q.z);
  switch (s.k) {
    case 'climb': if (p.agl >= s.alt) next(R, out); break;
    case 'speed': R.hold = p.speed >= s.min && (s.ground || !p.ground) ? R.hold + dt : 0; if (R.hold >= s.sec) next(R, out); break;
    case 'hover': {
      const on = !p.ground && flat(s) <= s.rad && p.agl >= s.lo && p.agl <= s.hi && p.speed < 4;
      R.hold = on ? R.hold + dt : Math.max(0, R.hold - dt * 0.5); if (R.hold >= s.sec) next(R, out); break;
    }
    case 'ring': {
      const d = Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z);
      if (crossed(s, a, p) || d < s.r * 0.45) { R.rings++; out.push({ e: 'ring', i: R.i }); next(R, out); break; }
      if (d < R.best) R.best = d; else if (R.best < s.r * 3.2 && d > R.best + s.r * 3) { R.missed++; R.best = 1e9; out.push({ e: 'miss', i: R.i }); }
      break;
    }
    case 'land': if (p.ground && R.air && p.speed < 1.2) { if (flat(s) <= s.rad) next(R, out); else if (!R.told) { R.told = true; out.push({ e: 'near', text: 'קרוב, אבל לא על המנחת. להתרומם ולנסות שוב.' }); } } else if (!p.ground) R.told = false; break;
    case 'runway': if (p.ground && R.air && p.speed < 1.5) { if (p.x > s.x0 && p.x < s.x1 && Math.abs(p.z - s.z) < s.half) next(R, out); else if (!R.told) { R.told = true; out.push({ e: 'near', text: 'נחתת מחוץ למסלול. להמריא ולנסות שוב.' }); } } else if (!p.ground) R.told = false; break;
    default: next(R, out);
  }
  R.px = { x: p.x, y: p.y, z: p.z, ground: !!p.ground };
  return out;
}

/** הטקסט של היעד הנוכחי, עם מרחק */
export function hint(R, p) {
  const s = current(R); if (!s) return '';
  if (s.k === 'hover') return `${s.text} · ${Math.min(s.sec, Math.floor(R.hold))}/${s.sec} שנ'`;
  if (s.k === 'climb') return `${s.text} · ${Math.max(0, Math.round(p.agl))}/${s.alt} מ'`;
  if (s.x != null) return `${s.text} · ${Math.round(Math.hypot(p.x - s.x, p.z - s.z))} מ'`;
  return s.text;
}
