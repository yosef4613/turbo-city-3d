// ממסלול בנתונים (data/air/air.json: courses / lessons) למסלול בעולם: מנחתים, כיוון הטבעות (מהקודמת אל הבאה), נקודת ההתחלה והזמן. טהור.
import { AIR } from '../../shared/air_plan.js';
const TAU = Math.PI * 2, hd = (dx, dz) => (Math.atan2(dx, -dz) + TAU) % TAU;
export function buildCourse(cfg, set, kind, { runway, ground = 3 }) {
  const src = (cfg[set] || {})[kind] || [], pad = (id) => AIR.pads.find((p) => p.id === id) || AIR.pads[0];
  const start = kind === 'heli' ? { x: AIR.pads[0].x, z: AIR.pads[0].z, h: 0 } : { x: runway.x0 + 60, z: runway.z, h: Math.PI / 2 };
  const steps = src.map((s) => { const q = { ...s }; if (s.pad) { const p = pad(s.pad); q.x = p.x; q.z = p.z; } if (s.k === 'runway') Object.assign(q, { x: runway.x0 + 300, x0: runway.x0, x1: runway.x1, z: runway.z, half: runway.w / 2 + 3 }); return q; });
  steps.forEach((s, i) => { // הטבעת ניצבת לחוצה הזווית שבין הכניסה ליציאה
    if (s.k !== 'ring') return; const prev = steps.slice(0, i).reverse().find((q) => q.x != null) || start, nx = steps.slice(i + 1).find((q) => q.x != null) || s;
    const n = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, a = n(prev, s), b = nx === s ? a : n(s, nx); s.h = hd(a[0] * 1.3 + b[0], a[1] * 1.3 + b[1]);
  });
  const L = Object.values(cfg.licenses).find((l) => l.kind === kind); void ground;
  return { set, kind, steps, start, limit: set === 'courses' ? L.limit : 900, name: (set === 'courses' ? 'מבחן ' : 'שיעור ') + (kind === 'heli' ? 'מסוק' : 'מטוס') };
}
