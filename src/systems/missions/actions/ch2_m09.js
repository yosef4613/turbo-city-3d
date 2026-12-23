// משימה 9 — גדעון: ההצעה, ואז, כשיוסף כבר הולך לרכב, "אה, ועוד דבר קטן" — ודגם של המגדלור בארון הזכוכית שלו.
//   { type: 'called_back', who, dist, lines } — הולכים אל הרכב; כשמתרחקים — הדמות קוראת אחריך, מתקרבת ומדברת.
//   HOOK של הנסיעה חזרה: רכב אפור יוצא אחריך ממגה־מוטורס, ונעלם אחרי חצי דרך (רמז למשימה 13).
import * as THREE from 'three';
import { box, cyl, mat, groundY, sceneGroup } from '../jobs/fx.js';
import { registerProps, makeProp } from './props.js';
import { npcOf, player, D, headingOf, fwdX, fwdZ } from './ch1_kit.js';
import { createDriver } from '../driver.js';
import { runLengths, progressOn } from '../roadnet.js';

registerProps({
  // ארון זכוכית ובו דגם של המגדלור הכבוי, על האי
  lh_model: () => {
    const g = new THREE.Group(), wd = mat('#2b2420', { r: 0.5 }), wh = mat('#f4f1e6', { r: 0.6 }), rd = mat('#b3281e', { r: 0.5 }), rk = mat('#6b6a62', { r: 0.95 }), br = mat('#b98a35', { m: 0.8, r: 0.35 }), sea = mat('#1d4a63', { r: 0.25, m: 0.1 }), dk = mat('#15181c', { r: 0.4 });
    const st = box(0.62, 0.86, 0.62, wd); st.position.y = 0.43; g.add(st);
    const s = box(0.56, 0.03, 0.56, sea); s.position.y = 0.875; g.add(s);
    const r = cyl(0.2, 0.07, rk); r.position.y = 0.92; g.add(r); const r2 = cyl(0.13, 0.05, rk); r2.position.set(0.05, 0.97, 0.03); g.add(r2);
    for (let i = 0; i < 5; i++) { const c = cyl(0.075 - i * 0.007, 0.085, i % 2 ? rd : wh); c.position.y = 1.03 + i * 0.085; g.add(c); }
    const bal = cyl(0.07, 0.014, br); bal.position.y = 1.455; g.add(bal);
    const lamp = cyl(0.036, 0.07, dk); lamp.position.y = 1.5; g.add(lamp); const cap = cyl(0.045, 0.03, br); cap.position.y = 1.55; g.add(cap);
    for (const x of [-0.29, 0.29]) for (const z of [-0.29, 0.29]) { const p = box(0.014, 0.82, 0.014, br); p.position.set(x, 1.29, z); g.add(p); }
    const top = box(0.6, 0.02, 0.6, br); top.position.y = 1.7; g.add(top);
    return { group: g, size: [0.62, 1.72, 0.62], height: 1.72, focus: { y: 1.25, z: 0.3 }, dispose() {} };
  },
});

let SET = null; // { g, p, at }
function office(M, E) {
  const N = npcOf(E), poi = E.api('world').poi('mega_motors');
  if (!N || !poi) return;
  if (!N.get('gideon')) N.scene('gideon', { poi: 'mega_motors' });
  const g = N.get('gideon');
  if (!g || SET) return;
  const h = g.heading, G = sceneGroup(E, 'story-gideon'), p = makeProp('lh_model', {});
  const x = g.x + Math.cos(h) * -1.5 - fwdX(h) * 0.5, z = g.z + Math.sin(h) * -1.5 - fwdZ(h) * 0.5;
  G.add(p.group); G.position.set(x, groundY(E, x, z), z); G.rotation.y = -h;
  SET = { G, p, at: { x, z, h } };
}
function clear() { if (SET) { SET.p.dispose(); SET.G.userData.dispose(); SET = null; } }

const called_back = {
  enter(M, s, st) { st.req = { foot: true }; st.t = 0; st.ph = st.phase = 'go'; },
  tick(M, s, st, E, dt) {
    st.t += dt;
    const N = npcOf(E), p = E.pos(), g = N && N.get(s.who);
    if (st.ph === 'go') {
      if (!g || (D(p, g) > (s.dist || 6) && st.t > 0.8) || st.t > 14) {
        st.ph = st.phase = 'call'; st.t = 0; M.dirty = true;
        const P = player(E); P.setControlEnabled(false);
        if (g) { const d = D(p, g), k = Math.max(0, d - 2.1) / Math.max(d, 0.1); st.to = { x: g.x + (p.x - g.x) * k, z: g.z + (p.z - g.z) * k }; N.walkTo(s.who, st.to.x, st.to.z); P.teleport(p.x, p.z, headingOf(g.x - p.x, g.z - p.z)); }
        E.say(M, { kind: 'scene', lines: s.lines }, () => { st.over = true; });
      }
      return null;
    }
    const cur = E.speaking();
    if (g && N) { const on = !!(cur && cur.char === s.who); if (on !== st.on) { st.on = on; N.talk(s.who, on); } N.lookAt(s.who, p.x, null, p.z); }
    // "אני אוסף היסטוריה של העיר. תחביב." — המצלמה עוברת לדגם שבארון
    const idx = cur ? s.lines.findIndex((l) => l.id === cur.id) : -1;
    if (idx !== st.ci && idx >= 0) {
      st.ci = idx;
      if (idx === 0 && SET) { const a = SET.at, y = groundY(E, a.x, a.z); st.cut = { a, y, t: 0 }; }
      else { st.cut = null; if (g) { const mx = (g.x + p.x) / 2, mz = (g.z + p.z) / 2, h = headingOf(p.x - g.x, p.z - g.z), y = groundY(E, mx, mz) + 1.5; player(E).cameraCut({ x: mx + Math.cos(h) * 3.1, y: y + 0.15, z: mz + Math.sin(h) * 3.1, lx: mx, ly: y - 0.1, lz: mz, fov: 40, duration: 20, then: 'hold' }); } }
    }
    if (st.cut) { const c = st.cut; c.t += dt; const u = Math.min(1, c.t / 6), r = 2.6 - 1.25 * u, h = c.a.h - 0.5 + 0.35 * u; if (c.t > 1.6) player(E).cameraCut({ x: c.a.x + fwdX(h) * r, y: c.y + 1.6, z: c.a.z + fwdZ(h) * r, lx: c.a.x, ly: c.y + 1.25, lz: c.a.z, fov: 34, duration: 9, then: 'hold' }); }
    return st.over ? 'done' : null;
  },
  target(M, s, st, E) { const v = st.ph === 'go' && M.lastCar && E.vehicle(M.lastCar); return v ? { x: v.x, z: v.z, radius: 4, label: 'הרכב שלך' } : null; },
  objective: (M, s, st) => (st.ph === 'go' ? s.objective : 'גדעון קורא אחריך'),
  exit(M, s, st, E) { const N = npcOf(E); if (N && N.get(s.who)) N.talk(s.who, false); player(E).cameraCut(null); player(E).setControlEnabled(true); },
};

export const HANDLERS = { called_back };
export const HOOKS = {
  'm09.s1': { enter(M, s, st, E) { office(M, E); } },
  'm09.s2': { enter(M, s, st, E) { office(M, E); } },
  'm09.s3': { enter(M, s, st, E) { office(M, E); } },
  'm09.s4': {
    enter(M, s, st, E) { st.gt = 0; },
    tick(M, s, st, E, dt) {
      const p = E.pos(), V = E.api('vehicles');
      if (!p.vid) return null;
      if (!st.grey) {
        if ((st.gt += dt) < 4) return null;
        const path = E.routePath([p, 'garage_turbo']);
        st.grey = { off: true };
        if (!path || path.length < 8) return null;
        const mm = E.api('world').poi('mega_motors'), q = E.shoulder(E.place({ x: mm.x + 14, z: mm.z + 6, approx: true }, 'road'), 0);
        const full = [[q.x, q.z], ...path], vid = E.spawnNpc(M, 'grey_sedan', q, { driver: 'ai' });
        if (vid) st.grey = { vid, drv: createDriver(full, { speed: 14 }), path: full, lens: runLengths(full), i: 1 };
        return null;
      }
      const g = st.grey, v = g.vid && E.vehicle(g.vid);
      if (!v || g.off) return null;
      const me = progressOn(g.path, g.lens, p.x, p.z, g.i, 60); g.i = me.i;
      const gap = me.s - g.drv.progress(), total = g.lens[g.lens.length - 1];
      const leave = me.s > total * 0.62; // חצי דרך — מאט, ונשאר מאחור
      const want = leave ? 0 : gap > 75 ? p.kmh / 3.6 + 5 : gap < 38 ? Math.max(0, p.kmh / 3.6 - 4) : p.kmh / 3.6;
      const out = g.drv.control(v, dt, want);
      V.setControls(g.vid, leave ? { brake: 0.5 } : out.controls);
      if (leave && gap > 160) { V.despawn(g.vid); g.off = true; clear(); }
      return null;
    },
    exit() { clear(); },
  },
};
