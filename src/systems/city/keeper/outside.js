// "שומר האור" — החוץ: התפאורה של האי בסצנה, התנגשויות, F ליד מקומות, מצלמה קרובה ודלת המערה. mount / dispose — בלי שאריות.
import * as THREE from 'three';
import { build } from './levels/l1_build.js';
import { walkDoor } from '../../../core/walkdoor.js';

export function createOutside({ ctx, env, call, G, H }) {
  const own = [], cols = []; let B = null, cam = null, shown = false, hintKey = '', caveCol = null, door = null, dead = false, t = 0; const pose = { x: 0, z: 0, y: 0, mode: 'foot', foot: true, heading: 0 };
  const C = () => ctx.api('city'), hint = (h) => { const k = h ? h.text + '|' + (h.sub || '') : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h); };
  function show(on) { if (on === shown || !B) return; shown = on; if (on) { call('render', 'add', B.root); for (const s of B.solids) { const c = C().addSolid(s); if (c) cols.push(c); } gate(); } else { call('render', 'remove', B.root); for (const c of cols.splice(0)) C().removeSolid(c); if (caveCol) { C().removeSolid(caveCol); caveCol = null; } hint(null); } }
  const gate = () => { const open = G.S.gold.length >= 10; if (!open && !caveCol) caveCol = C().addSolid(B.h.caveBox); if (open && caveCol) { C().removeSolid(caveCol); caveCol = null; } };
  const self = {
    live: null, show, get h() { return B && B.h; },
    async mount() {
      B = build({ THREE, H, mats: env.mats, mode: G.S.mode, own }); B.root.name = 'keeper-out'; const c = G.C(1); Object.assign(c.h, B.h); B.h = c.h; G.LEVELS[1].sync = (q) => { if (!dead) { B.h.sync(q); if (shown) gate(); } }; G.LEVELS[1].step = (q, dt, tt) => { if (!dead && shown) B.h.step(q, dt, tt); };
      B.h.sync(c); show(true); const r = ctx.api('render'); try { if (r.prewarm) await Promise.race([r.prewarm(B.root), new Promise((q) => setTimeout(q, 4000))]); } catch { /* ייבנה בציור הראשון */ }
      const D = B.h.caveDoor; door = walkDoor(ctx, { id: 'keeper-cave', name: 'מערת הצדפים', at: D.at, out: D.out, halfW: 1.1, side: 'enter', open: () => (G.S.gold.length >= 10 ? true : `נעול. בקיר עשר גומחות של צדפים, ו-${G.S.gold.length} מהן זוהרות`), go: () => G.S.gold.length >= 10 && G.LEVELS[0] && C().rooms().enter('keepercave', { force: true }) });
    },
    camera(q, look) { cam = q ? { x: q.x, y: q.y, z: q.z, lx: look.x, ly: look.y, lz: look.z, fov: q.fov || 45 } : null; if (!cam) call('render', 'setCameraOverride', null); },
    step(dt, p) {
      if (!shown || call('player', 'mode') !== 'foot') { hint(null); return; } t += dt; const c = G.C(1); let b = null, bd = 1e9;
      for (const s of G.spots(1)) { if (s.when && !s.when(c)) continue; const d = Math.hypot(s.at[0] - p.x, s.at[1] - p.z); if (d < (s.r || 1.5) && d < bd) { b = s; bd = d; } }
      pose.x = p.x; pose.z = p.z; pose.y = p.y; pose.heading = p.heading || 0; if (door) door.step(dt, pose);
      if (!b || G.busy) { hint(null); return; } hint({ keys: ['F'], text: G.val(b.text), sub: G.val(b.sub) || '' }); if (ctx.input.pressed('action')) { ctx.input.consume('action'); hint(null); G.spotRun(b); }
    },
    frame() { if (cam) call('render', 'setCameraOverride', cam); },
    dispose() { if (dead) return; cam = null; try { show(false); } finally { dead = true; if (door && door.dispose) door.dispose(); if (B) B.root.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); }); for (const o of own) if (o.dispose) o.dispose(); own.length = 0; delete G.LEVELS[1].sync; delete G.LEVELS[1].step; B = null; } },
  };
  return self;
}
