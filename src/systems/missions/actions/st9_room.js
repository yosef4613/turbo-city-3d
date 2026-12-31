// סצנות בתוך חדרים (city.rooms) לבמות של פרק 9: כניסה, אנשים שהולכים אחרי יוסף, פעולות F, ושיחה עם צילומים. מכונה 135.
// הקואורדינטות — של המבנה (docs/v2/rooms_kit.md); y בצילום — מהרצפה של קומת המבנה הראשונה (גובה הקומה: H.floor(si)).
//   const H = inRoom(k, 'cruise'); H.enter(); H.R — null כשלא בפנים · H.person(id, {char, room, at}) · H.follow(id) · H.act({...}) · H.talk(lines, {shots, then})
import { clamp } from './st9_kit.js';

export function inRoom(k, id) {
  const { E } = k, C = E.api('city'), RM = C.rooms ? C.rooms() : null, P = new Map(), fol = new Map(); let shot = null, wait = 0, cur = null, ft = 0, talk = null; const hooks = [];
  const W = (R, q) => { const O = R.pose && R.pose(); if (O && Number.isFinite(O.h) && Number.isFinite(O.c)) return { x: O.x + q[0] * O.c - q[2] * O.s, y: O.y + q[1], z: O.z + q[0] * O.s + q[2] * O.c }; return R.world3(q[0], q[1], q[2], -1); };
  function aim() { const R = H.R; if (!shot || !R) return; const u = W(R, shot.a), v = W(R, shot.b); if (!shot.on || !k.P.cameraMove(u.x, u.y, u.z, v.x, v.y, v.z, shot.fov)) { shot.on = true; k.P.cameraCut({ x: u.x, y: u.y, z: u.z, lx: v.x, ly: v.y, lz: v.z, fov: shot.fov, duration: 1, then: 'hold', hard: true }); } }
  const H = {
    RM, P,
    get R() { return RM && RM.building() === id ? RM.R() : null; },
    get si() { const R = H.R; return R ? R.st.si : -1; },
    get room() { return H.R ? RM.room() : null; },
    enter(o) { if (!RM || RM.state() !== 'out' || wait > k.t) return; wait = k.t + 4; RM.enter(id, { force: true, ...o }); },
    exit() { if (H.R) RM.exit(); },
    /** רץ בכל כניסה (גם אם יוסף יצא וחזר): להעמיד אנשים וחפצים */
    onEnter(f) { hooks.push(f); },
    floor: (si) => { const R = H.R; return R ? R.plan.storeys[si].y : 0; },
    async person(pid, d) { const R = H.R; if (!R) return null; let p = R.people.get('st9_' + pid); if (!p) { p = await R.addPerson({ id: 'st9_' + pid, name: d.name, ...d }).catch(() => null); if (H.R !== R) return null; } if (p) P.set(pid, p); return p; },
    get: (pid) => { const R = H.R; return P.get(pid) || (R && R.people.get(pid)) || null; },
    put(pid, at, act) { const p = H.get(pid); if (p) { p.hold = true; p.hidden = false; H.R.people.place(p, at, act || (at.sit ? 'sit' : 'stand')); } return p; },
    hide(pid, on = true) { const p = H.get(pid); if (p) p.hidden = on; },
    follow(pid, on = true) { if (on) fol.set(pid, 0); else fol.delete(pid); },
    act(a) { const R = H.R; if (R) k.roomAction(R, { r: 1.5, first: true, ...a }); },
    me: () => { const R = H.R; return R ? R.st : null; },
    move(x, z, yaw, si) { const R = H.R; if (R) R.move({ x, z, yaw }, si); },
    lock(on) { const R = H.R; if (R) R.locked = !!on; },
    // מצלמת הסצנה של השחקן (ולא R.shot של הערכה): כך גם יוסף מצויר, והצילום נע עם מקום שזז (אונייה)
    cam(a, b, fov) { if (!a) { if (shot) k.P.cameraCut(null); shot = null; return; } shot = { a, b, fov: fov || 46, on: false }; aim(); },
    /** שיחה. shots: { 'm53.16': [מצלמה, מבט, fov] | 'hold' }; בלי צילום — תקריב על הדובר. שם אחר בחדר: who = { client: 'captain' } */
    talk(lines, o = {}) {
      const R = H.R; if (!R) { if (o.then) o.then(); return; } H.lock(true); k.cinema(true); talk = { last: null };
      const people = () => ['yosef', ...P.keys()];
      const at = (w) => { if (w === 'yosef') return { x: R.st.x, y: R.st.y, z: R.st.z, h: 1.72 }; const p = H.get(w); return p && !p.hidden && p.si === R.st.si ? { x: p.x, y: H.floor(p.si) + (p.y || 0), z: p.z, h: (p.b && p.b.height ? p.b.height : 1.7) - (p.state === 'sit' ? 0.42 : 0) } : null; };
      const speak = (w, on) => { const p = w && w !== 'yosef' && H.get(w); if (p) R.people.talk(p, on); };
      const close = (w) => { // מעל הכתף של מי שהוא מדבר אליו; הנקודה הראשונה שהיא בתוך החדר ולא על מישהו
        const a = at(w); if (!a) return; const u = talk.last && talk.last !== w ? talk.last : w === 'yosef' ? people().find((q) => q !== 'yosef' && at(q)) : 'yosef', b = at(u) || { x: a.x, z: a.z + 1 }; let dx = b.x - a.x, dz = b.z - a.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; let best = null, bs = 1e9;
        for (const [D, off, c] of [[1.9, 0.7, 0], [1.9, -0.7, 0.3], [1.6, 1.1, 0.6], [1.6, -1.1, 0.8], [1.2, 1.4, 1.4], [1.2, -1.4, 1.5], [2.4, 0.4, 1.2]]) { const x = a.x + dx * D - dz * off, z = a.z + dz * D + dx * off; let s = c; const r = R.walker.roomAt(x, z, R.st.si); if (!r || (R.room() && r.id !== R.room())) s += 9; for (const q of people()) { const e = q !== w && at(q); if (e && Math.hypot(e.x - x, e.z - z) < 0.6) s += 6; if (e) { const t = clamp(((e.x - x) * (a.x - x) + (e.z - z) * (a.z - z)) / ((a.x - x) ** 2 + (a.z - z) ** 2 || 1), 0, 1); if (t > 0.1 && t < 0.85 && Math.hypot(x + (a.x - x) * t - e.x, z + (a.z - z) * t - e.z) < 0.34) s += 7; } } if (s < bs) { bs = s; best = { x, z }; } }
        const y = a.y + a.h - 0.1; H.cam([best.x, y + 0.06, best.z], [a.x, y - 0.08, a.z], 40);
      };
      return k.dialogue(lines, { lock: false, cam: false, cine: false, onLine(lid, _w, i) {
        const l = lines[i], w = (o.who && (o.who[lid] || o.who[l.char])) || l.char, remote = !!l.note; if (talk.who) speak(talk.who, false); talk.last = talk.who || talk.last; talk.who = remote ? null : w;
        if (!remote) { speak(w, true); const a = at(w); for (const q of P.keys()) { const p = H.get(q); if (p && q !== w && a) p.look({ x: a.x, z: a.z }); } if (w !== 'yosef') { const p = H.get(w), t = at(talk.last && talk.last !== w ? talk.last : 'yosef'); if (p && t) p.look({ x: t.x, z: t.z }); } else if (!R.st.seated && a) { const t = at(talk.last) || null; if (t) R.st.yaw = Math.atan2(t.x - a.x, -(t.z - a.z)); } }
        if (o.onLine) o.onLine(lid, w); const s = o.shots && o.shots[lid]; if (s === 'hold') return; if (s) H.cam(s[0], s[1], s[2]); else if (!remote) close(w);
      }, then() { if (talk && talk.who) speak(talk.who, false); for (const q of P.keys()) { const p = H.get(q); if (p) p.look(null); } talk = null; if (!o.hold) { H.cam(null); H.lock(false); k.cinema(false); } if (o.then) o.then(); } });
    },
  };
  k.onTick((dt) => {
    const R = H.R; aim(); if (R !== cur) { shot = null; cur = R; P.clear(); if (R) for (const f of hooks) f(R); }
    if (!R || talk || (ft += dt) < 0.4) return; ft = 0; let i = 0;
    for (const pid of fol.keys()) {
      const p = H.get(pid), s = i++ % 2 ? 1 : -1, st = R.st; if (!p) continue; const q = { x: st.x - Math.sin(st.yaw) * 1.3 + Math.cos(st.yaw) * s * 0.6, z: st.z + Math.cos(st.yaw) * 1.3 + Math.sin(st.yaw) * s * 0.6 }, d = Math.hypot(p.x - st.x, p.z - st.z);
      if (p.si !== st.si || d > 11) { const r = R.walker.roomAt(q.x, q.z, st.si), w = r ? q : { x: st.x, z: st.z + 0.01 }; p.hold = true; R.people.place(p, { ...w, yaw: st.yaw, storey: st.si }, 'stand'); }
      else if (d > 2.5 && (!p.path || (p.gt = (p.gt || 0) + 1) > 2)) { p.gt = 0; p.hold = true; const g = R.walker.roomAt(q.x, q.z, st.si) ? q : { x: st.x, z: st.z }; if (!R.people.go(p, g, null, d > 5 ? 3.2 : 2)) R.people.go(p, { x: st.x, z: st.z }, null, 2.4); }
    }
  });
  k.onDispose(() => { const R = H.R; if (R) { R.locked = false; for (const p of P.values()) if (/^st9_/.test(p.id) && p.remove) p.remove(); } });
  return H;
}
