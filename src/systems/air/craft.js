// הגשר אל כלי הטיס עצמם (מכונה 74, vehicles/air): כל קריאה לכלי עוברת מכאן, כדי ששינוי בחוזה שלה ייגע רק בקובץ הזה.
export function createCraft({ call, cfg }) {
  const G = 3; let types = null;
  const typeOf = (m) => { if (!types || !types.length) types = call('vehicles', 'types') || []; for (const t of [m.type, m.ac, m.id, ...(m.types || [])]) if (t && types.includes(t)) return t; return null; };
  return {
    typeOf, ready: (m) => !!typeOf(m), refresh() { types = null; },
    /** כלי עומד במקום. at: {x, y?, z, h}; look: {color, accent, logo} */
    spawn(m, at, look = {}, tag = {}) {
      const type = typeOf(m); if (!type) return null;
      const vid = call('vehicles', 'spawn', type, { x: at.x, z: at.z, y: at.y, heading: at.h || 0, driver: 'none', color: look.color, accent: look.accent, logo: look.logo, tag: 'air', ...tag });
      return vid || null;
    },
    look(vid, l) { if (l.color) call('vehicles', 'setColor', vid, l.color); call('vehicles', 'setAccent', vid, l.accent); call('vehicles', 'setLogo', vid, l.logo); },
    move(vid, at) { call('vehicles', 'teleport', vid, { x: at.x, y: at.y, z: at.z, heading: at.h || 0 }); },
    despawn(vid) { if (vid) call('vehicles', 'despawn', vid); }, get: (vid) => (vid ? call('vehicles', 'get', vid) : null) || null,
    repair(vid) { call('vehicles', 'repair', vid); },
    /** מצב טיסה אחיד למבחן: {x, y, z, agl, speed, vy, ground, dmg} */
    pose(vid) {
      const v = vid && call('vehicles', 'get', vid); if (!v) return null; const t = call('vehicles', 'telemetry', vid) || {}, g = call('world', 'heightAt', v.x, v.z), agl = Number.isFinite(t.agl) ? t.agl : v.y - (Number.isFinite(g) ? g : G);
      return { x: v.x, y: v.y, z: v.z, h: v.heading, agl, speed: Math.abs(Number.isFinite(t.speed) ? t.speed : v.speed || 0), vy: Number.isFinite(t.vy) ? t.vy : NaN, ground: t.onGround != null ? !!t.onGround : agl < 0.4, dmg: t.damage != null ? t.damage : v.damage || 0 };
    }, cfg,
  };
}
