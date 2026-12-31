// מערת הצדפים של "שומר האור" (r9-keeper, קומה 0): חלל אחד בלי קירות של הערכה. מה שרואים: keeper/floors/f0_cave.js, ההיגיון: keeper/levels/l0_cave.js.
// בלי הלילה הפעיל הכול נבנה במצב ההתחלה, בלי פעולות. אין אורות חיים: הצבעים אפויים בקודקודים, ו-frame קובע אור כחלחל לדמות ולחפצים.
import { live } from '../keeper/live.js';
import cave from '../keeper/floors/f0_cave.js';

const mode = () => (live.run && live.run.G ? live.run.G.S.mode : 'medium');
export default () => {
  let F = null, hemi = null, dirl = null, signs = null;
  return {
    id: 'keepercave', style: 'yard', storeys: [{ id: 'cave', name: 'מערת הצדפים', y: 0, h: 5.8, horizon: 10, rooms: [{ id: 'cave', name: 'מערת הצדפים', ...cave.room }], doors: [{ at: [0, 0], w: 2.2, h: 3, kind: 'open', porch: false }] }],
    furnish: { cave: (K) => cave.furnish(K, mode()) },
    actions: () => { const run = live.run; if (!run || !run.G || !run.G.LEVELS[0]) return []; const G = run.G; return G.spots(0).map((s) => ({ id: s.id, room: 'cave', at: s.at, r: s.r, text: () => G.val(s.text), when: () => G.S.lv === 0 && !G.ui.open && !G.busy && (!s.when || s.when(G.C(0))), run: () => { G.spotRun(s); } })); },
    ambience: [{ id: 'waves', volume: 0.09 }],
    start(R) {
      let top = R.props.slab; while (top.parent && top.name !== 'rooms-' + R.B.id) top = top.parent; hemi = top.children.find((o) => o.isHemisphereLight) || null; dirl = top.children.find((o) => o.isDirectionalLight) || null; top.traverse((o) => { if (/^rooms-signs/.test(o.name)) signs = o.material; });
      const run = live.run; if (!run || !run.G || !run.G.LEVELS[0]) return; const L = run.G.LEVELS[0], c = run.G.C(0), q = (F = cave.bind(R, c)); L.sync = (x) => { if (F === q) q.sync(x); }; L.step = (x, dt, t) => { if (F === q) q.step(x, dt, t); }; run.entered(R); run.enterLevel(0); q.sync(c);
    },
    frame(R) { // אור מים: טורקיז־כחול, חזק יותר אחרי שהקרן פתחה את הסלע
      const run = live.run, k = F && run && run.G ? F.light(run.G.C(0)) : 0.8; R.U.uLamp.value.setRGB(0.55 * k, 0.98 * k, 1.3 * k); if (hemi) { hemi.intensity = 1.35 * k; hemi.color.setRGB(0.62, 0.92, 1); } if (dirl) { dirl.intensity = 0.75 * k; dirl.color.setRGB(0.7, 0.82, 1); } if (signs) signs.color.setRGB(0.82, 0.95, 1); R.U.uExp.value = 1;
    },
    stop(R) { if (F) F.dispose(); F = null; if (live.run) live.run.left(R); },
  };
};
