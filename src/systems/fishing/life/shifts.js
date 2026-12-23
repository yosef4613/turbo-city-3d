// שתי המשמרות (074zzP מהמשחק הקודם: 30 דק׳ · ₪60 · 14–18, ו-45 דק׳ · ₪75 · 16–22) — עם פעולה שרואים:
//   מיון: דג אחרי דג על הדלפק, ו-← / F / → מחליק אותו לארגז השמאלי / האמצעי / הימני (לא ↑ — הוא פותח את הטלפון).
//   תיקון רשת: ששה קרעים; F בכל קרע — יוסף עומד מולו, המחט רצה והחוט נתפר.
import * as THREE from 'three';
import { makeFish, box, mat, signBoard, disposeTree, mergeStatic } from './show.js';
import { toWorld, facing, HOLES, TRAY_Y } from './stand.js';

export const inHours = (tod, def) => tod >= def.from && tod + def.min / 60 <= def.to + 1e-6;
export const hoursText = (d) => `\u2066${String(d.from).padStart(2, '0')}:00–${String(d.to).padStart(2, '0')}:00\u2069`; // בידוד: בתוך משפט בעברית הטווח לא מתהפך

// E: {call, ctx, data, say, stand, onDone, onCancel, rnd}
export function startShift(kind, E, S, stand) {
  return kind === 'nets' ? nets(E, S, stand) : sorting(E, S, stand);
}

function lockPlayer(E, S, at, camL, lookL, fov = 52, heading = facing(S)) {
  const p = toWorld(S, at[0], at[1]);
  E.call('player', 'teleport', p.x, p.z, heading);
  E.call('player', 'setControlEnabled', false);
  const c = toWorld(S, camL[0], camL[2]), l = toWorld(S, lookL[0], lookL[2]);
  E.call('player', 'cameraCut', { x: c.x, y: S.y + camL[1], z: c.z, lx: l.x, ly: S.y + lookL[1], lz: l.z, fov, duration: 9999, then: 'hold', blend: 0.5 });
}
function release(E) { E.call('player', 'cameraCut', null); E.call('player', 'setControlEnabled', true); E.call('ui', 'prompt', null); }

function sorting(E, S, stand) {
  const def = E.data.shifts.sorting, g = stand.group;
  const bins = def.bins.map((id) => E.species(id)).filter(Boolean);
  const root = new THREE.Group(); root.name = 'fish-sorting'; root.position.y = stand.lift || 0; g.add(root);
  // שלושה ארגזים עם קרח ושלט, מאחורי המגש (על הדלפק)
  const binX = [-0.62, 0.06, 0.74], crates = [];
  bins.forEach((sp, i) => {
    const c = new THREE.Group(); c.position.set(binX[i], 0.86, -0.22); root.add(c);
    box(c, 0.56, 0.03, 0.34, '#2f6fa0', 0, 0.015, 0);
    for (const s of [-1, 1]) { box(c, 0.56, 0.1, 0.025, '#2f6fa0', 0, 0.06, s * 0.17); box(c, 0.025, 0.1, 0.34, '#2f6fa0', s * 0.28, 0.06, 0); }
    for (let k = 0; k < 10; k++) box(c, 0.07, 0.04, 0.07, k % 2 ? '#e8f6fc' : '#bfe2f2', ((k % 5) - 2) * 0.1, 0.05, (k < 5 ? -1 : 1) * 0.07, k);
    mergeStatic(c);
    const tag = signBoard([sp.name], 0.5, 0.17, { bg: '#1c4f7a' }); tag.position.set(0, 0.06, 0.2); tag.rotation.x = -0.35; c.add(tag);
    crates.push({ sp, c, n: 0 });
  });
  // הסדר: שלושה מכל מין, מעורבב
  const order = [];
  for (let i = 0; i < def.items; i++) order.push(i % bins.length);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(E.rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  // יוסף בקצה הימני של הדלפק, פונה אליו — לא מסתיר את הארגזים
  lockPlayer(E, S, [1.3, 0.22], [0.0, 2.5, 1.85], [0.1, 0.8, -0.05], 48, Math.atan2(-Math.cos(S.h), -Math.sin(S.h)));
  let cur = null, i = 0, t = 0, wrong = 0, done = false, doneT = 0, mistakes = 0;
  E.say(E.data.lines.sortShift[0]);
  const next = () => {
    if (i >= order.length) return false;
    const sp = bins[order[i]];
    const f = makeFish(sp, Math.round(sp.len * 0.8));
    f.group.scale.multiplyScalar(Math.min(1, 0.42 / f.length));
    root.add(f.group);
    cur = { f, bin: order[i], u: 0, state: 'in', to: null };
    return true;
  };
  next();
  const prompt = () => E.call('ui', 'prompt', { keys: ['←', 'F', '→'], text: cur ? `${bins[cur.bin].name} — לאיזה ארגז?` : 'סיימנו', sub: `${i}/${order.length} · E — להפסיק` });
  prompt();
  const home = new THREE.Vector3(0.05, TRAY_Y + 0.04, 0.2), from = new THREE.Vector3(-0.66, 1.1, 0.0), p = new THREE.Vector3();
  return {
    kind: 'sorting',
    get progress() { return { i, n: order.length, mistakes, done }; },
    answer: () => (cur ? cur.bin : -1), // לבדיקות
    step(dt) {
      const I = E.ctx.input;
      t += dt;
      if (I.pressed('use')) { I.consume('use'); E.call('ui', 'toast', 'הפסקת את המשמרת — בלי שכר', { icon: 'clock' }); return 'cancel'; }
      const mid = I.pressed('action'); if (mid) I.consume('action');
      if (done) { doneT += dt; return doneT > 1.6 ? 'done' : null; }
      if (!cur) return null;
      if (cur.state === 'in') {
        cur.u = Math.min(1, cur.u + dt / 0.35);
        p.copy(from).lerp(home, cur.u); p.y += Math.sin(Math.PI * cur.u) * 0.25;
        cur.f.group.position.copy(p); cur.f.group.rotation.x = -Math.PI / 2; cur.f.flop(t);
        if (cur.u >= 1) cur.state = 'wait';
        return null;
      }
      if (cur.state === 'wait') {
        cur.f.group.rotation.x = -Math.PI / 2; if (t % 1.4 < 0.4) cur.f.flop(t); else cur.f.still();
        cur.f.group.position.x = home.x + (wrong > 0 ? Math.sin(wrong * 40) * 0.05 : 0);
        if (wrong > 0) wrong = Math.max(0, wrong - dt);
        let pick = -1;
        if (I.pressed('left')) pick = 0; else if (mid) pick = 1; else if (I.pressed('right')) pick = 2;
        if (pick >= 0 && pick < crates.length) {
          if (pick !== cur.bin) { wrong = 0.45; mistakes++; E.call('ui', 'toast', `זה ${bins[cur.bin].name} — לא לארגז של ${bins[pick].name}`, { icon: 'info', ms: 1800 }); }
          else { cur.state = 'out'; cur.u = 0; cur.to = crates[pick]; E.call('player', 'gesture', 'work', 0.7); }
        }
        return null;
      }
      // אל הארגז
      cur.u = Math.min(1, cur.u + dt / 0.32);
      const c = cur.to, dst = c.c.position;
      p.set(home.x + (dst.x - home.x) * cur.u, home.y + (dst.y + 0.09 + c.n * 0.018 - home.y) * cur.u + Math.sin(Math.PI * cur.u) * 0.18, home.z + (dst.z - home.z) * cur.u);
      cur.f.group.position.copy(p); cur.f.still();
      if (cur.u >= 1) {
        c.n++; cur.f.group.rotation.y = (c.n % 2 ? 0.25 : -0.2);
        cur = null; i++;
        if (!next()) { done = true; E.say(E.data.lines.sortShift[1]); }
        prompt();
      }
      return null;
    },
    dispose() { release(E); disposeTree(root); },
  };
}

function nets(E, S, stand) {
  const { rings, patches, needle } = stand;
  const DUR = 1.25;
  let i = 0, stitching = 0, t = 0, doneT = 0;
  for (const r of rings) r.visible = true;
  for (const p of patches) p.line.geometry.setDrawRange(0, 0);
  const view = () => {
    const [x, y] = HOLES[i];
    lockPlayer(E, S, [x - 0.42, 0.62], [x + 0.45, Math.max(1.35, y + 0.35), 2.15], [x - 0.06, y - 0.08, 0], 48);
  };
  view();
  E.say(E.data.lines.netShift[0]);
  const prompt = () => E.call('ui', 'prompt', i < HOLES.length ? { keys: ['F'], text: 'לתפור את הקרע', sub: `${i}/${HOLES.length} · E — להפסיק` } : null);
  prompt();
  return {
    kind: 'nets',
    get progress() { return { i, n: HOLES.length, done: i >= HOLES.length }; },
    step(dt) {
      const I = E.ctx.input;
      t += dt;
      if (I.pressed('use')) { I.consume('use'); E.call('ui', 'toast', 'הפסקת את התיקון — בלי שכר', { icon: 'clock' }); return 'cancel'; }
      const act = I.pressed('action'); if (act) I.consume('action');
      if (i >= HOLES.length) { doneT += dt; return doneT > 1.6 ? 'done' : null; }
      const r = rings[i];
      r.scale.setScalar(1 + Math.sin(t * 6) * 0.07);
      if (!stitching) {
        if (act) { stitching = 1e-4; needle.visible = true; E.call('player', 'gesture', 'work', DUR); }
        return null;
      }
      stitching += dt;
      const k = Math.min(1, stitching / DUR), [x, y] = HOLES[i], P = patches[i];
      P.line.geometry.setDrawRange(0, Math.floor((P.n * k) / 2) * 2);
      needle.position.set(x + Math.sin(k * 38) * 0.14 * (1 - k * 0.3), y + 0.15 - k * 0.3, 0.05);
      needle.rotation.z = Math.cos(k * 38) * 0.8;
      if (k >= 1) {
        r.visible = false; needle.visible = false; stitching = 0; i++;
        if (i < HOLES.length) view(); else E.say(E.data.lines.netShift[1]);
        prompt();
      }
      return null;
    },
    dispose() {
      release(E); needle.visible = false; for (const r of rings) r.visible = false;
      for (const p of patches) p.line.geometry.setDrawRange(0, 0); // הרשת נקרעת שוב עד המשמרת הבאה
    },
  };
}
