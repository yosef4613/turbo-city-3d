// עזר לביקורת הנהיגה (סבב 4, מכונה 61 · nav): השחקן בתוך רכב מכל סוג, בכל מקום, ומדידות בכל צעד.
// const g = await drive({ view, tod }) → g.sit(type, {x,z,heading}) · g.run(plan) — plan: [[מקשים (פעולות), צעדים], …] ומחזיר דגימות
import { start } from './lib.mjs';

export async function drive({ view = [960, 540], quality = 'low', query = '' } = {}) {
  const g = await start({ query: 'nosave&nomenu&tod=12&seed=7' + (query ? '&' + query : ''), view, quality });
  await g.ev(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    const N = (window.__NAV = { made: [] });
    // מושיבים את השחקן ברכב חדש (הקודם נמחק)
    N.sit = (type, p, opts = {}) => {
      const V = A('vehicles'), P = A('player');
      T.input.clear();
      P.setControlEnabled(true);
      const old = P.vehicle();
      if (P.mode() === 'drive') { P.exit(); for (let i = 0; i < 20 && P.mode() === 'drive'; i++) T.stepOnly(10); T.stepOnly(80); }
      if (P.mode() === 'drive') return null;
      if (old) V.despawn(old);
      for (const id of N.made) V.despawn(id);
      N.made.length = 0;
      if (opts.clear) for (const v of V.list()) if (Math.hypot(v.x - p.x, v.z - p.z) < opts.clear) V.despawn(v.id);
      P.teleport(p.x + 20, p.z + 20, 0); // רחוק מ-7 מ' — כניסה מיידית
      const id = V.spawn(type, p, { driver: 'none' });
      P.enter(id);
      N.vid = id;
      T.stepOnly(1);
      return P.vehicle() === id ? id : null;
    };
    N.other = (type, p) => { const id = A('vehicles').spawn(type, p, { driver: 'none' }); N.made.push(id); return id; };
    const st = {};
    N.sample = () => {
      const V = A('vehicles');
      V.telemetryInto(N.vid, st); const v = V.get(N.vid);
      if (!v) return null;
      const c = A('render').camera();
      return { x: v.x, y: v.y, z: v.z, h: v.heading, kmh: v.speed * 3.6, pitch: st.pitch, roll: st.roll, upY: st.upY, drift: st.drift, air: st.airborne, ground: st.onGround, wet: st.inWater, dmg: v.damage, g: A('world').raycastGround(v.x, v.z), t: A('world').heightAt(v.x, v.z), cam: c ? [c.position.x, c.position.y, c.position.z] : null };
    };
    N.run = (plan, every = 1) => {
      const out = [];
      let k = 0;
      for (const [acts, n] of plan) {
        T.input.clear();
        for (const a of acts) T.input.hold(a);
        for (let i = 0; i < n; i++) { T.stepOnly(1); if (k++ % every === 0) out.push(N.sample()); }
      }
      T.input.clear();
      return out;
    };
    N.sky = (on) => A('render').setCameraOverride(on ? { x: 2000, y: 3000, z: 2000, lx: 2000, ly: 6000, lz: 2001, fov: 10 } : null);
    // אירועים מאז סימון
    N.mark = () => { const e = T.events(5000); N._n = e.length ? e[e.length - 1].n || e.length : 0; N._len = e.length; };
  });
  g.sit = (type, p, o) => g.ev(([t, q, w]) => window.__NAV.sit(t, q, w), [type, p, o]);
  g.run = (plan, every) => g.ev(([p, e]) => window.__NAV.run(p, e), [plan, every || 1]);
  return g;
}
