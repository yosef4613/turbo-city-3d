// שלושת הסיפורים (data/story/side/fishing_*.json): נרשמים כמשימות ('custom') כשהשחקן כבר דג מספיק — ואז מנוע המשימות
// נותן GPS, דמויות, שמירה וסיום. אחרי כל סיפור נשאר סימן: המחברת של נסים, ספסל ליד הבריכה, לוח ליד המטבח.
import * as THREE from 'three';
import { createStanders } from '../../peds/standers.js';
import { box, signBoard, disposeTree, mergeStatic } from './show.js';
import { clerkLook } from './stand.js';

export function createStories({ ctx, call, data, state }) {
  const list = []; // {def, open, mark, id, registered}
  let bench = null, spotKey = '';

  async function init() {
    for (const f of data.stories.files) {
      const j = await ctx.data.json(f).catch(() => null);
      if (j && j.mission && j.mission.id) list.push({ id: j.mission.id, def: j.mission, open: j.open || {}, mark: j.mark || null, registered: false });
      else ctx.warn('דיג: הסיפור ' + f + ' לא נטען');
    }
  }
  // בריכת הדיג — מהעמדות של המערכת (לא בנקודה קבועה)
  function pond() {
    const l = (call('fishing', 'spots') || []).filter((q) => q.water === 'pond' && Number.isFinite(q.x));
    if (!l.length) return null;
    return { x: l[0].x, z: l[0].z };
  }
  function resolve(def) {
    const P = pond();
    const d = JSON.parse(JSON.stringify(def));
    if (!P) return d;
    const fix = (at) => { if (at && at.pond) { at.x = P.x; at.z = P.z; delete at.near; } };
    fix(d.start && d.start.at);
    for (const s of d.steps) fix(s.at);
    return d;
  }
  const opened = (o) => { const S = state(); return S.counts.total >= (o.total || 0) && S.counts.pond >= (o.pond || 0); };
  function check() {
    const done = (id) => !!call('missions', 'isDone', id);
    for (const it of list) {
      if (it.registered || !(opened(it.open) || done(it.id))) continue;
      if (call('missions', 'register', resolve(it.def))) it.registered = true;
    }
  }
  const mark = (id) => { const it = list.find((q) => q.id === id); return it && it.mark && call('missions', 'isDone', id) ? it.mark : null; };

  // ---------- הספסל של 'הדג של הבוקר' ----------
  function buildBench(x, z) {
    const g = new THREE.Group(); g.name = 'fish-bench';
    const y = call('world', 'heightAt', x, z) || 0;
    g.position.set(x, y, z);
    const wood = '#8a5f38', iron = '#2a2f35';
    for (let i = 0; i < 3; i++) box(g, 1.7, 0.05, 0.12, wood, 0, 0.46, -0.13 + i * 0.14);
    for (let i = 0; i < 2; i++) box(g, 1.7, 0.12, 0.04, wood, 0, 0.68 + i * 0.16, -0.24);
    for (const s of [-1, 1]) { box(g, 0.07, 0.46, 0.46, iron, s * 0.76, 0.23, -0.02); box(g, 0.07, 0.55, 0.05, iron, s * 0.76, 0.72, -0.24); }
    const plate = signBoard(['הדג של הבוקר', 'כאן מחזירים אותו למים'], 0.7, 0.2, { bg: '#b98f37', frame: '#6f5320', ink: '#2b1d08', ink2: '#2b1d08' });
    plate.position.set(0, 0.76, -0.215); g.add(plate);
    // דלי עם מים ליד הספסל
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.3, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#8d9aa4', side: THREE.DoubleSide })); b.userData.ownMat = true; b.position.set(1.1, 0.15, 0.1); g.add(b);
    box(g, 0.27, 0.02, 0.27, '#4fa8cc', 1.1, 0.24, 0.1);
    mergeStatic(g);
    // בבוקר: זלמן ואליהו עומדים ליד הספסל
    const men = createStanders([
      { x: x - 1.35, y, z: z + 0.15, yaw: 0, L: clerkLook({ kind: 'old', h: 1.68, coat: '#24262c', shirt: '#f6f4ee', hair: 0.8, peot: true }) },
      { x: x - 1.95, y, z: z + 0.45, yaw: 0.2, L: clerkLook({ kind: 'kid', h: 1.32, coat: '#2f6fb5', shirt: '#e8eef5', peot: true }) },
    ], 'fish-bench-people');
    call('render', 'add', g); call('render', 'add', men.group);
    men.group.visible = false;
    return { g, men, dispose() { disposeTree(g); men.group.removeFromParent(); men.dispose(); } };
  }
  function tick(p) {
    check();
    const m = mark('fish_morning');
    if (!m || !p) return;
    const P = pond() || { x: 1300, z: 1000 };
    const x = P.x + 2.4, z = P.z + 1.6, key = x.toFixed(1) + ',' + z.toFixed(1);
    const d = Math.hypot(x - p.x, z - p.z);
    if (bench && (d > 120 || key !== spotKey)) { bench.dispose(); bench = null; }
    if (!bench && d < 90) { bench = buildBench(x, z); spotKey = key; }
    if (bench) { const c = call('core', 'time'); bench.men.group.visible = !!c && c.tod >= 5 && c.tod < 10; }
  }
  return {
    init, check, tick, mark,
    hasMarks: () => !!bench,
    frame(night, t, cam) { if (bench && bench.men.group.visible) bench.men.frame(night, t, cam); },
    completed(id) {
      const it = list.find((q) => q.id === id);
      if (it && it.mark && it.mark.toast) call('ui', 'toast', it.mark.toast, { kind: 'ok', icon: 'trophy', ms: 6000 });
    },
    // המחברת של נסים: הטיפים לפי מין, ליומן שבטלפון
    notebook: () => data.species.map((s) => ({ name: s.name, text: `${s.where} · ${s.when === 'כל היום' ? 'בכל שעה' : s.when} · ${s.bait}` })),
    status: () => list.map((q) => ({ id: q.id, registered: q.registered, done: !!call('missions', 'isDone', q.id) })),
    dispose() { if (bench) bench.dispose(); },
  };
}
