// מוסך טורבו גדל — המסגרות המקומיות של המקומות (חשבון בלבד; אותו חשבון כמו ב-city/growth/world3d.js).
// frame(cx, cz, heading): u ימינה, v קדימה (אל הרחוב). heading — הכיוון שהחזית פונה אליו (0 = צפון, ‎-Z).
export function frame(cx, cz, h) {
  const f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)];
  return { h, f, r, cx, cz, p: (u, v) => [cx + r[0] * u + f[0] * v, cz + r[1] * u + f[1] * v], rotY: Math.atan2(f[0], f[1]) };
}
// המוסך הישן: הקיר לרחוב של בניין 0 ב-world.json; נקודת 0 = הפינה הצפונית־מזרחית, u לאורך הקיר (‎-22..0)
const OLD = { a: [1403.2, 2187.4], b: [1425.1, 2185.4] };
export function oldFrame() {
  const dx = OLD.b[0] - OLD.a[0], dz = OLD.b[1] - OLD.a[1], L = Math.hypot(dx, dz);
  const r = [dx / L, dz / L], f = [r[1], -r[0]];
  return frame(OLD.b[0], OLD.b[1], Math.atan2(f[0], -f[1]));
}
// המקומות שנכנסים אליהם ברגל לפי השלב: origin — נקודת 0 של הפנים (מרכז הכניסה, ברצפה; x ימינה, z פנימה), door — מבחוץ
export function interiorPlaces(stage, cfg, H, museum) {
  const out = [];
  const mk = (id, fr, u0, v0, doorU, name, st, y) => {
    const [ox, oz] = fr.p(u0, v0), [dx, dz] = fr.p(doorU, v0 + 0.9);
    let hd = (fr.h + Math.PI) % (Math.PI * 2); if (hd < 0) hd += Math.PI * 2;
    out.push({ id, stage: st, name, museum: !!museum && id === 'old', origin: { x: ox, z: oz, y, rotY: fr.rotY + Math.PI }, door: { x: dx, z: dz, heading: hd } });
  };
  const of = oldFrame();
  const yOld = Math.max(H(...of.p(0, 0)), H(...of.p(-22, 0))) + 0.05;
  mk('old', of, -11, 0, -15.8, stage >= 4 ? 'הסדנה של זאב' : stage >= 2 ? 'המוסך של טורבו' : 'המוסך של זאב', Math.min(stage, 2), yOld);
  if (stage >= 3 && cfg && cfg.branch) {
    const b = cfg.branch, fr = frame(b.x, b.z, b.heading);
    let y = -Infinity; for (const [u, v] of [[-17, -25], [11, -25], [11, -1], [-17, -1], [-3, -13]]) y = Math.max(y, H(...fr.p(u, v)));
    mk('branch', fr, -3, -1, -3, 'תחנת החילוץ של טורבו', 3, y + 0.07);
  }
  if (stage >= 4 && cfg && cfg.lots) {
    const L = cfg.lots[cfg.lot] || cfg.lots.A, fr = frame(L.x, L.z, L.heading || 0);
    let y = -Infinity; for (const [u, v] of [[-66, -42], [10, -42], [10, -14], [-66, -14], [-28, -28]]) y = Math.max(y, H(...fr.p(u, v)));
    mk('compound', fr, -28, -14, -28, stage >= 5 ? 'מטה צוות טורבו' : 'המתחם של טורבו', stage >= 5 ? 5 : 4, y + 0.07);
  }
  return out;
}
