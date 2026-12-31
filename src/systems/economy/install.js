// ההתקנה שרואים (r8-tuning): הרכב על מתקן ההרמה מול המוסך, המכונאי עובד עליו, החלק מופיע, והרכב יורד. כ-8 שניות; F / רווח / Esc — לדלג.
// המתקן ומסלול המכונאי — vehicles/lift_show.js (קיימים רק עכשיו). הרכב עצמו עומד על הקרקע ורק מצויר מורם (vehicles.hoist).
const AT = { rim: 'wheel', spoiler: 'rear', roof: 'top', lamps: 'front', skirt: 'side', bumper: 'front', exhaust: 'back', wrap: 'side', tint: 'side', plate: 'back', engine: 'front', brakes: 'wheel', grip: 'wheel', nitro: 'back' };
const MECH = 'tune_mech', UP = 1.7, WORK = 1.9, DOWN = 1.5, fwd = (h) => [Math.sin(h), -Math.cos(h)], sm = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

export function createInstaller({ ctx, call, showroom }) {
  let S = null;
  const DIST = (s) => Math.max(5, s.len * 0.62 + 2.7), ANG = { wheel: 0.95, side: 1.05, front: 0.6, rear: 2.45, back: 2.6, top: 0.85 };
  // בניין, עץ או עמוד בין המצלמה לרכב — הזווית לא טובה
  const clear = (a, d) => { const [fx, fz] = fwd(a); for (const k of [0.55, 0.8, 1.06]) { const x = S.x + fx * d * k, z = S.z + fz * d * k; for (const b of call('city', 'collidersNear', x, z, 3) || []) if (b && Number.isFinite(b.minX) && x > b.minX - 0.6 && x < b.maxX + 0.6 && z > b.minZ - 0.6 && z < b.maxZ + 0.6) return false; } return true; };
  // הזווית שממנה רואים את מקום העבודה: אם היא חסומה — הקרובה אליה שפנויה, באותו צד של הרכב (הצד של המכונאי)
  function angle(w) { const b = ANG[w] || 0.9, d = DIST(S); for (const e of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2, 1.6]) { const q = b + e; if (q > 0.25 && q < 2.9 && clear(S.h + q, d) && clear(S.h + q + 0.12, d)) return q; } return b; }
  const cam = (cut, dt = 0) => { // מבט 3/4 שזז לאט אל הצד שעובדים בו
    const s = S, w = s.where; if (s.aw !== w) { s.aw = w; s.goal = angle(w); if (s.ang == null) s.ang = s.goal; }
    s.ang += (s.goal - s.ang) * Math.min(1, dt * 1.6);
    const a = s.h + s.ang + 0.07 * Math.sin(s.t * 0.5), d = DIST(s), [fx, fz] = fwd(a);
    const y = s.y + (w === 'top' ? 3.0 : 1.75), ly = s.y + 0.75 + s.k * s.H * 0.8;
    if (cut) call('player', 'cameraCut', { x: s.x + fx * d, y, z: s.z + fz * d, lx: s.x, ly, lz: s.z, fov: 46, duration: 60, then: 'hold', hard: true }); else call('player', 'cameraMove', s.x + fx * d, y, s.z + fz * d, s.x, ly, s.z, 46);
  };
  const next = () => { S.where = S.jobs[0] || 'side'; S.tw = 0; };
  function onKey(e) { if (!S || e.repeat || !['KeyF', 'Space', 'Escape', 'Enter'].includes(e.code) || S.t < 0.4) return; e.preventDefault(); e.stopImmediatePropagation(); finish(); }

  function start(vid, { apply, parts = [], done }) {
    if (S) finish();
    let st = showroom.stage(); const v = call('vehicles', 'get', vid), spec = v && call('vehicles', 'spec', v.type); if (!st || !v || !spec) return false;
    showroom.stop();
    if (call('vehicles', 'nearest', st.x, st.z, 3.6, (q) => q.id !== vid)) { const p = showroom.parkingPose(0, vid); if (p) st = { ...p, y: call('world', 'heightAt', p.x, p.z) || st.y }; } // רכב אחר עומד במקום — החניה הפנויה לידו
    const h = st.heading + Math.PI, form = spec.form, H = form ? 0.62 : spec.kind === 'truck' ? 0.75 : 1.25, drove = call('player', 'vehicle') === vid;
    if (drove) call('player', 'exit');
    call('vehicles', 'teleport', vid, { x: st.x, z: st.z, heading: h });
    { const q = call('vehicles', 'get', vid); if (q && Number.isFinite(q.y)) st = { ...st, y: q.y }; } // המתקן על הקרקע שהרכב עומד עליה (כביש או מדרכה)
    const L = call('vehicles', 'liftShow', { type: v.type, x: st.x, y: st.y, z: st.z, heading: h, len: spec.len, w: spec.w, form, h: H }); if (!L) return false;
    call('render', 'add', L.group);
    const jobs = [...new Set(parts.map((p) => AT[p] || 'side'))].slice(0, 2);
    S = { vid, apply, done, L, jobs, where: jobs[0] || 'side', x: st.x, z: st.z, y: st.y, h, H, len: spec.len, k: 0, up: 0, table: !!form, t: 0, ph: 'up', pt: 0, tw: 0, drove, applied: false, clank: 0 };
    // המכונאי: זאב, אותה דמות כמו בסיפור, הולך במסלול של המתקן. אם אי אפשר — המכונאי המצויר
    { const look = call('npc', 'lookOf', 'zeev'), p = L.man({}); if (look && call('npc', 'spawn', MECH, { x: p.x, z: p.z, heading: p.heading, look })) { L.ghost(true); const at = {}; call('npc', 'follow', MECH, () => (S && S.L === L ? L.man(at) : null)); S.mech = true; S.gest = 0; } }
    call('player', 'setControlEnabled', false); call('ui', 'cine', true);
    cam(true); L.set(0);
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true);
    ctx.emit('garage:install', { vid, parts, on: true });
    call('audio', 'play', 'clank', { volume: 0.5 });
    return true;
  }
  function finish() {
    const s = S; if (!s) return; S = null;
    if (typeof window !== 'undefined') window.removeEventListener('keydown', onKey, true);
    if (!s.applied) s.apply();
    call('vehicles', 'hoist', s.vid, 0); s.L.dispose(); if (s.mech) call('npc', 'despawn', MECH);
    call('player', 'cameraCut', null); call('player', 'gaze', null); call('player', 'setControlEnabled', true); call('ui', 'cine', false);
    if (s.drove && call('vehicles', 'get', s.vid)) call('player', 'enter', s.vid);
    ctx.emit('garage:install', { vid: s.vid, on: false });
    if (s.done) s.done();
  }
  function update(dt) {
    const s = S; if (!s) return;
    if (!call('vehicles', 'get', s.vid)) { finish(); return; }
    s.t += dt; s.pt += dt;
    // יוסף עומד בצד ומסתכל
    if (!s.stand && !call('player', 'vehicle')) { const [fx, fz] = fwd(s.h - 0.75), [sx, sz] = fwd(s.h - Math.PI / 2), q = [s.x + sx * 3.4 + fx * 0.6, s.z + sz * 3.4 + fz * 0.6]; if (call('player', 'walkTo', q[0], q[1], true)) { s.stand = true; call('player', 'gaze', s.x, s.y + 1.4, s.z); } }
    let there = false;
    if (s.ph === 'up') { s.k = sm(s.pt / UP); there = s.L.work(dt, s.t, s.pt > UP * 0.55 ? s.where : null, s.k * s.H); if (s.pt >= UP) { s.ph = 'work'; s.pt = 0; } } else if (s.ph === 'work') {
      there = s.L.work(dt, s.t, s.where, s.H);
      if (there) { s.tw += dt; if ((s.clank -= dt) <= 0) { s.clank = 0.42; call('audio', 'play', 'clank', { volume: 0.32 }); } }
      if (there && s.tw > WORK * 0.6 && !s.applied && s.jobs.length <= 1) { s.applied = true; s.apply(); }
      if (s.tw > WORK * (s.jobs.length > 1 ? 0.7 : 1)) { if (s.jobs.length > 1) { s.jobs.shift(); next(); } else { s.ph = 'down'; s.pt = 0; } } else if (s.pt > 14) { s.ph = 'down'; s.pt = 0; }
    } else { if (!s.applied) { s.applied = true; s.apply(); } s.k = 1 - sm((s.pt - 0.5) / DOWN); s.L.work(dt, s.t, null, 0); if (s.pt > DOWN + 1.1) { finish(); return; } }
    if (s.mech) { if (there && s.ph === 'work') { if ((s.gest -= dt) <= 0) { s.gest = 1.2; call('npc', 'gesture', MECH, s.where === 'top' || s.H > 1 ? 'lift' : 'work', 1.6); } } else if (s.gest) { s.gest = 0; call('npc', 'gesture', MECH, null); } }
    const up = s.k * s.H + (s.table ? 0.07 : 0), o3 = call('vehicles', 'object3d', s.vid);
    s.L.set(s.k); if (o3) s.L.group.position.y = o3.position.y - s.up; s.up = up; call('vehicles', 'hoist', s.vid, up); // המתקן על הכביש המצויר, כמו הרכב
    cam(false, dt);
  }
  return { start, update, finish, info: () => (S ? { vid: S.vid, phase: S.ph, k: Math.round(S.k * 100) / 100, t: Math.round(S.t * 10) / 10, where: S.where, applied: S.applied } : null), dispose() { if (S) finish(); } };
}
