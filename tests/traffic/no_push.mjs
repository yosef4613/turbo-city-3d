// השחקן עומד בכביש ולא נוגע במקשים: רכבי תנועה עוצרים לפניו או עוקפים, ולא נוסעים לתוכו ודוחפים אותו.
// (r8-play; המתאם: ליד הקניון נדחף 22 מ' ב-40 שנ'.) Node, כדקה, בלי דפדפן: אין כאן התנגשות, ולכן "דחיפה" = חדירה של הפגוש לתוך הרכב העומד.
// node tests/traffic/no_push.mjs [--list]
const { createSim } = await import('../qa/world/traffic_node.mjs');
const LIST = process.argv.includes('--list'), DEEP = 0.12; // מ' — שפשוף קל בצד לא נספר
// הנקודות הקיצוניות של שני מלבנים: כמה הם חודרים זה לזה (0 — לא נוגעים)
const box = (c, l, w) => { const s = Math.sin(c.heading), k = Math.cos(c.heading); return { x: c.x, z: c.z, f: [s, -k], r: [k, s], hl: l / 2, hw: w / 2 }; };
function depth(a, b) { let m = 1e9; for (const [q, p] of [[a, b], [b, a]]) for (const e of ['f', 'r']) { const n = q[e], d = Math.abs((p.x - q.x) * n[0] + (p.z - q.z) * n[1]), R = Math.abs(p.f[0] * n[0] + p.f[1] * n[1]) * p.hl + Math.abs(p.r[0] * n[0] + p.r[1] * n[1]) * p.hw, h = e === 'f' ? q.hl : q.hw; m = Math.min(m, h + R - d); } return m; }
// רחוב, כיוון הכביש, וכמה ימינה מציר הכביש; לכל אחד ארבע זוויות
const ROADS = [[2260, 1133.3, 1.5125, 'ליד הקניון'], [1895.7, 1470, -0.05, 'מרכז העסקים'], [1440, 2168, 0.62, 'ליד המוסך']];
const OFF = [0, 1.5, 3], TURN = [0, 0.5, 1.57, 3.14];
let pushed = 0, met = 0, n = 0, worst = 0; const t0 = Date.now();
for (const [rx, rz, rh, name] of ROADS) for (const off of OFF) for (const turn of TURN) {
  const s = await createSim({ seed: 3 + n % 3 }), x = rx + Math.cos(rh) * off, z = rz + Math.sin(rh) * off, h = rh + turn;
  const vid = s.V.spawn('pickup', { x, z, heading: h }, { driver: 'player' }), me = { x, z, heading: h }, sp = s.V.spec('pickup'), B = box(me, sp.len, sp.w), was = new Map(); let deep = 0, who = '', near = false;
  s.pl.mode = 'drive'; s.pl.vid = vid; s.pl.x = x; s.pl.z = z; s.pl.heading = h; s.pl.speed = 0;
  for (let i = 0; i < 60 * 75; i++) {
    s.step(1); const v = s.cars.get(vid); v.speed = 0; v.x = x; v.z = z; v.heading = h; if (i < 120) continue;
    for (const c of s.cars.values()) { if (c.id === vid || Math.hypot(c.x - x, c.z - z) > 11) continue; near = true; const q = s.V.spec(c.type), d = depth(box(c, q.len, q.w), B), p = was.get(c.id); was.set(c.id, d); if (d > DEEP && p != null && d > p + 1e-4 && d > deep) { deep = d; who = `${c.type} ${(c.speed * 3.6).toFixed(0)} קמ"ש`; } }
  }
  n++; if (near) met++; if (deep) pushed++; worst = Math.max(worst, deep);
  if (LIST && deep) console.log(`  ${name} · ${off} מ' ימינה · זווית ${Math.round(turn * 57.3)}° — חדירה ${deep.toFixed(2)} מ' (${who})`);
}
const ok = pushed === 0 && met > n * 0.6;
console.log(`${ok ? '✓' : '✗'} רכבי תנועה לא דוחפים רכב עומד: דחפו ב-${pushed} מתוך ${n} מצבים (הגיעו רכבים ב-${met}), החדירה הגדולה ${worst.toFixed(2)} מ' [${Math.round((Date.now() - t0) / 1000)} שנ']`);
process.exit(ok ? 0 : 1);
