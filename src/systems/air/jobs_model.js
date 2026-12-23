// עבודות האוויר — החלק הטהור: אילו עבודות מוצעות, השכר, הציון של צילום, ואיפה הנוסע עומד. בלי DOM ובלי three. הבדיקה: tests/air/logic_node.mjs
export const LAND_SOFT = 1.6, PHOTO = { near: 25, far: 330, lo: 18, hi: 230 }, SIGHT = 300;

/** העבודות שעל הלוח: מתחלפות אחרי כל עבודה, ותמיד יש אחת לכל סוג כלי שיש לו רישיון. can(kind) — יש רישיון */
export function offers(cfg, done, can) {
  const L = cfg.list.filter((j) => can(j.craft)); if (L.length <= cfg.offers) return L;
  const n = L.length, out = []; for (let i = 0; i < n && out.length < cfg.offers; i++) { const j = L[(done * 2 + i * 3) % n]; if (!out.includes(j)) out.push(j); }
  for (const j of L) if (out.length < cfg.offers && !out.includes(j)) out.push(j);
  for (const k of ['heli', 'plane']) if (can(k) && !out.some((j) => j.craft === k)) { const j = L.filter((q) => q.craft === k); out[out.length - 1] = j[done % j.length]; }
  return out;
}
/** השכר: בסיס, ועוד טיפ על טיסה עדינה ועל זמן. r: {soft — הנחיתה הקשה ביותר, dmg, left — שניות שנשארו או null, stars — ממוצע צילומים} */
export function payOf(job, cfg, r) {
  let tip = 0; const why = [];
  if (job.kind === 'photo') { if (r.stars >= 1.5) { tip += job.pay * cfg.tip.gentle * Math.min(1, (r.stars - 1) / 2); why.push('צילומים יפים'); } }
  else if (!(r.dmg > 0.02) && r.soft <= LAND_SOFT) { tip += job.pay * cfg.tip.gentle; why.push('טיסה חלקה'); }
  if (job.limit && r.left > 0) { tip += job.pay * cfg.tip.time * Math.min(1, (r.left / job.limit) * 2); why.push('בזמן'); }
  const base = job.gentle && (r.dmg > 0.02 || r.soft > LAND_SOFT * 1.8) ? job.pay * 0.6 : job.pay;
  return { base: Math.round(base / 10) * 10, tip: Math.round(tip / 10) * 10, why };
}
/** אפשר לצלם מכאן? null — כן, או מה לעשות. p: {x, z, y, agl}, t: [x, z, y] */
export function photoWhy(p, t) {
  const d = Math.hypot(p.x - t[0], p.z - t[1]); if (d > PHOTO.far) return 'far';
  if (p.agl < PHOTO.lo) return 'low'; if (p.y - t[2] > PHOTO.hi) return 'high'; return d < Math.max(PHOTO.near, (p.y - t[2]) * 1.15) ? 'over' : null;
}
/** כוכבים לפי המקום של הנושא במסך (‎-1..1 בכל ציר, z<1 — לפני המצלמה). 0 — לא בתמונה */
export function photoStars(x, y, z) { if (!(z < 1) || Math.abs(x) > 0.88 || Math.abs(y) > 0.88) return 0; const r = Math.hypot(x, y); return r < 0.32 ? 3 : r < 0.6 ? 2 : 1; }
/** מקום עמידה ליד המנחת: ok(x, z) אומר אם יש שם רצפה פנויה. מתחילים רחוק מהרוטור ומתקרבים */
export function standAt(pad, ok) {
  for (const r of [pad.r + 1.6, pad.r + 0.6, pad.r - 0.4, pad.r - 1.4, 5.4]) for (let i = 0; i < 16; i++) {
    const a = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 8), x = pad.x + Math.sin(a) * r, z = pad.z - Math.cos(a) * r;
    if ([[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].every(([dx, dz]) => ok(x + dx, z + dz))) return { x, z, h: a + Math.PI };
  }
  return { x: pad.x, z: pad.z - 5.4, h: Math.PI };
}
/** הליכה בקו שבור: הנקודה אחרי d מטרים */
export function along(P, d) {
  let acc = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (acc + l >= d || i === P.length - 1) { const k = l > 1e-6 ? Math.min(1, (d - acc) / l) : 1; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, h: Math.atan2(b.x - a.x, -(b.z - a.z)), end: d >= acc + l }; } acc += l; }
  return { ...P[0], h: 0, end: true };
}
