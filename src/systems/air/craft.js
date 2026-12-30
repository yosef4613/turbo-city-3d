// הגשר אל כלי הטיס עצמם (מכונה 74: vehicles/air, החוזה ב-docs/v2/r5-fly.md): כל קריאה לכלי עוברת מכאן, כדי ששינוי בחוזה ייגע רק בקובץ הזה.
export function createCraft({ call, api, cfg }) {
  const V = () => { const v = api('vehicles'); return v && v.air ? v.air : null; };
  const typeOf = (m) => { const a = V(), T = a && a.types ? a.types() : []; for (const t of [m.type, ...(m.types || [])]) if (t && T.some((q) => (q.id || q) === t)) return t; return null; };
  const C = {
    air: V, typeOf, ready: (m) => !!typeOf(m), built: (m) => { const a = V(), t = typeOf(m); return !a || !a.ready || !t || a.ready(t); }, prepare(list) { const a = V(); return a && a.prepare ? a.prepare(list.map(typeOf).filter(Boolean)) : Promise.resolve(); }, pad: (id) => { const a = V(); return (a && a.pad && a.pad(id)) || null; },
    /** כלי עומד במקום. at: {x, y?, z, h} */
    spawn(m, at, look = {}) { const a = V(), type = typeOf(m); if (!a || !type) return null; const vid = a.spawn(type, { x: at.x, z: at.z, y: Number.isFinite(at.y) ? at.y : 3, heading: at.h || 0 }, { color: look.color, accent: look.accent, logo: look.logo, driver: 'none' }); if (vid) C.look(vid, look); return vid || null; },
    look(vid, l) { const a = V(); if (l.color) call('vehicles', 'setColor', vid, l.color); if (a && a.setLook) a.setLook(vid, { color: l.color, accent: l.accent, logo: l.logo }); },
    move(vid, at) { const v = C.get(vid); if (!v) return; call('vehicles', 'teleport', vid, { x: at.x, y: Number.isFinite(at.y) ? at.y : 3, z: at.z, heading: at.h || 0 }); },
    despawn(vid) { if (vid) call('vehicles', 'despawn', vid); }, get: (vid) => (vid ? call('vehicles', 'get', vid) : null) || null,
    enter: (vid) => { const a = V(); return a && a.enter ? a.enter(vid) : call('player', 'enter', vid, true); },
    /** מצב טיסה אחיד למבחן: {x, y, z, h, agl, speed, vy, ground, dmg} */
    pose(vid) {
      const v = C.get(vid); if (!v) return null; const a = V(), s = (a && a.state && a.state(vid)) || {}, g = call('world', 'heightAt', v.x, v.z), agl = Number.isFinite(s.agl) ? s.agl : v.y - (Number.isFinite(g) ? g : 3), pick = (...q) => q.find((x) => Number.isFinite(x));
      return { x: v.x, y: v.y, z: v.z, h: v.heading, agl, speed: Number.isFinite(s.kmh) ? s.kmh / 3.6 : Math.abs(pick(v.speed, 0)), vy: pick(s.vs, s.vy, NaN) ?? NaN, ground: s.ground != null ? !!s.ground : s.onGround != null ? !!s.onGround : agl < 0.5, dmg: pick(s.damage, v.damage, 0) };
    },
  };
  void cfg; return C;
}
