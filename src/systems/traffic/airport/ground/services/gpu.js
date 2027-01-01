// חשמל קרקעי (עמדות בלי שרוול): עגלה ליד האף עם כבל לשקע
import { side } from './util.js';

export const gpu = {
  crew(G, v) { const [x, z] = side(v, -1.4, 0.4); return [G.newWorker('ground', x, z, { h: 0 })]; },
  step(G, v, dt) { if (v.t > 3) v.anim.hose = Math.min(1, v.anim.hose + dt / 3); },
  hose(v) { const c = Math.cos(v.h), s = Math.sin(v.h); return { a: { x: v.x - (-1.5) * s, y: 0.9, z: v.z + (-1.5) * c }, b: v.sv.plug, k: v.anim.hose, sag: 0.9, kind: 'cable' }; },
  done: (ta, sv) => ta.t >= sv.end,
};
