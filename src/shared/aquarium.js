// האקווריום הגדול של טורבו סיטי (r8-reef) — המקום והפריסה, בלי three: נתוני העולם (applyAquarium), החזית, הפנים והבדיקות קוראים מכאן.
// המקום: טיילת הדקלים, מול הים. שני בתים סתמיים בין המלונות (605, 606) הפכו לבניין אחד. בלי שינוי בקובצי data/world.
// צירים מקומיים: (0, 0) — אמצע הדלת. x — ימינה כשמסתכלים פנימה, d — פנימה. בפנים (ערכת החדרים) z = -d.
const U = [0.1098, 0.99395], V = [0.99395, -0.1098], O = [930.75, 1530.5];
export const AQUA = { id: 'aquarium', name: 'האקווריום הגדול', ids: { a: 605, b: 606 }, x0: -27, x1: 27, d: 19.5, h: 11.5 };
export const toWorld = (x, d) => [O[0] + U[0] * x + V[0] * d, O[1] + U[1] * x + V[1] * d];
const R1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10], rect = (x0, x1, d0, d1) => [toWorld(x0, d0), toWorld(x1, d0), toWorld(x1, d1), toWorld(x0, d1)].map(R1);
/** הדלת: הנקודה על הקיר והכיוון החוצה */
export const doorAt = () => { const w = toWorld(0, 0), p = toWorld(0, -2); let h = Math.atan2(V[0], -V[1]); if (h < 0) h += Math.PI * 2; return { x: p[0], z: p[1], heading: h, wx: w[0], wz: w[1], nx: -V[0], nz: -V[1] }; };
export function floorY(gh) { let y = -1e9; for (const x of [AQUA.x0, 0, AQUA.x1]) for (const d of [0, 8]) y = Math.max(y, gh(...toWorld(x, d))); return y + 0.05; }
/** מחיל על נתוני העולם שנטענו (בזיכרון, אידמפוטנטי) */
export function applyAquarium(world) {
  const B = world && world.buildings, A = AQUA; if (!Array.isArray(B) || !B[A.ids.a] || B[A.ids.a].id !== A.ids.a || !B[A.ids.b] || (world.poi || []).some((p) => p.id === A.id)) return world;
  const set = (id, poly) => { Object.assign(B[id], { poly, h: A.h, floors: 1, style: 'aquarium', use: 'landmark' }); delete B[id].brand; };
  set(A.ids.a, rect(A.x0, 9, 0, A.d)); set(A.ids.b, rect(9, A.x1, 0, A.d)); B[A.ids.a].poi = A.id;
  const pr = world.props || {}, near = (q) => { const a = q[0] - O[0], b = q[1] - O[1], x = a * U[0] + b * U[1], d = a * V[0] + b * V[1]; return Math.abs(x) < 6 && d > -6 && d < 1; };
  for (const k of ['trees', 'lamps']) if (Array.isArray(pr[k])) pr[k] = pr[k].filter((q) => !near(q)); // לא מול הכניסה
  const p = R1(toWorld(0, -6)); (world.poi || (world.poi = [])).push({ id: A.id, kind: 'place', name: A.name, x: p[0], z: p[1], heading: Math.round(doorAt().heading * 1000) / 1000, building: A.ids.a, edge: 184 });
  return world;
}
