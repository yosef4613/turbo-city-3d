// מה שזז במזח של חנות הסירות (r5-boats): המבדוק הצף שמרים סירה לעבודה, ניצוצות העבודה, המוכר והמכונאי, ושורת השיט על המסך.
import * as THREE from 'three';
import { DESK, PIER, berthPose } from './berths.js';

const man = (o) => ({ height: 1.77, age: 36, build: { width: 1, belly: 0.12, shoulders: 1 }, skin: '#cf9f80', hair: { style: 'short', color: '#2e241d' }, beard: { style: 'short', color: '#2e241d' }, anim: { posture: 0, energy: 0.7, gesture: 'storyteller' }, ...o });
const SELLER = man({ name: 'אליהו', age: 52, build: { width: 1.04, belly: 0.32, shoulders: 1 }, hair: { style: 'receding', color: '#8d8a84' }, beard: { style: 'full', color: '#9a968f' }, outfit: { top: 'vest', shirt: '#eef3f5', main: '#14405a', trousers: '#2b3238', trim: '#c9a64a', shoes: '#33261c' }, accessories: ['kippah', 'pen'] });
const MECH = man({ name: 'נתנאל', age: 31, outfit: { top: 'overalls', shirt: '#e9e4d6', main: '#1e6f86', trousers: '#1e6f86', trim: '#e0a43a', shoes: '#2b2622' }, accessories: ['wrench', 'kippah'], anim: { posture: 0.1, energy: 0.9, gesture: 'precise' } });

function boxes(list) { // [cx, cy, cz, w, h, d, צבע] → גאומטריה אחת עם צבעי קודקוד
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, n = P.count;
  const pos = new Float32Array(list.length * n * 3), nor = new Float32Array(list.length * n * 3), col = new Float32Array(list.length * n * 3), c = new THREE.Color();
  list.forEach(([x, y, z, w, h, d, hex], k) => {
    c.set(hex);
    for (let i = 0; i < n; i++) {
      const o = (k * n + i) * 3, s = N.getY(i) < -0.5 ? 0.55 : P.getY(i) < 0 ? 0.8 : 1;
      pos[o] = x + P.getX(i) * w; pos[o + 1] = y + P.getY(i) * h; pos[o + 2] = z + P.getZ(i) * d;
      nor[o] = N.getX(i); nor[o + 1] = N.getY(i); nor[o + 2] = N.getZ(i);
      col[o] = c.r * s; col[o + 1] = c.g * s; col[o + 2] = c.b * s;
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.dispose(); out.computeBoundingSphere();
  return out;
}

export function createDock(ctx, { call }) {
  const root = new THREE.Group(); root.name = 'boats-dock';
  // אותו סוג חומר כמו הרציפים (world/areas3d.js) — בלי תוכנית שיידר חדשה באמצע המשחק
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  const spark = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  let lift = null, sparks = null, key = '', curW = null;
  const attach = () => { const R = ctx.api('render'); if (R && R.add) R.add(root); };

  // מבדוק צף: רצפה, שני קירות צד, קורות שידרית ופנסי עבודה. יושב מתחת לסירה ועולה איתה מהמים
  function buildLift(w, L, draft) {
    const W = w - 0.35, D = L * 0.78, y0 = -draft - 0.02, A = [], hw = W / 2;
    A.push([0, y0 - 0.45, 0, W, 0.4, D, '#4d6470']);
    for (const s of [-1, 1]) {
      A.push([s * (hw - 0.13), y0 + 0.35, 0, 0.26, 1.7, D, '#c8512f'], [s * (hw - 0.13), y0 + 1.22, 0, 0.32, 0.06, D + 0.1, '#f2b632']);
      for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) A.push([s * (hw - 0.13), y0 + 1.85, z, 0.07, 1.3, 0.07, '#8f9aa0'], [s * (hw - 0.2), y0 + 2.5, z, 0.3, 0.12, 0.16, '#fff3cf']);
      for (const f of [-0.28, 0.28]) A.push([s * W * 0.2, y0 - 0.1, D * f, 0.16, 0.34, 0.5, '#8a6440']); // תומכות
    }
    for (const f of [-0.36, -0.12, 0.12, 0.36]) A.push([0, y0 - 0.14, D * f, 0.5, 0.24, 0.24, '#6d5a45']);
    return boxes(A);
  }
  function setJob(u, k) { // u — הסירה בעבודה (או null), k — כמה היא מורמת (מ')
    const id = u ? u.key + u.model.id : '';
    if (id !== key) {
      key = id;
      if (lift) { root.remove(lift, sparks); lift.geometry.dispose(); sparks.geometry.dispose(); lift = sparks = null; }
      if (u) {
        const L = u.model.len, spec = call('vehicles', 'spec', u.model.vtype) || {}, dr = spec.draft || 0.5;
        lift = new THREE.Mesh(buildLift(u.berth.w, L, dr), mat); lift.castShadow = lift.receiveShadow = true;
        const S = []; for (let i = 0; i < 9; i++) { const a = i * 2.4; S.push([Math.cos(a) * 0.12 * (1 + i % 3), Math.sin(a * 1.7) * 0.14 * (1 + i % 2), Math.sin(a) * 0.12, 0.028, 0.028, 0.028, '#fff']); }
        sparks = new THREE.Mesh(boxes(S), spark); sparks.visible = false;
        const p = berthPose(u.berth, L);
        lift.position.set(p.x, 0, p.z); lift.rotation.y = -p.heading; sparks.position.set(p.x + u.model.beam * 0.42, 1, p.z + L * 0.42);
        root.add(lift, sparks);
      }
    }
    curW = u ? { u, k } : null;
    if (lift) { lift.position.y = k; lift.updateMatrixWorld(); }
  }

  // ---------- אנשים ----------
  let sold = false, mech = null, wait = 0;
  function people(P0, job) {
    const near = Math.hypot(P0.x - DESK.x, P0.z - DESK.z) < 75;
    let okN = false; try { okN = ctx.status('npc') === 'ok'; } catch { /* */ }
    if (!okN || (wait > 0 && wait--)) return;
    if (near && !sold) { sold = call('npc', 'spawn', 'boats_seller', { x: DESK.x + 0.4, z: PIER.z1 - 0.62, y: PIER.y, heading: 0, state: 'stand', look: SELLER }) !== false; wait = 6; } else if (!near && sold) { call('npc', 'despawn', 'boats_seller'); sold = false; }
    const id = job && near ? job.key : null;
    if (id !== mech) {
      if (mech) call('npc', 'despawn', 'boats_mechanic');
      mech = id;
      if (id) { call('npc', 'spawn', 'boats_mechanic', { x: job.berth.x + job.berth.w * 0.3, z: PIER.z0 + 0.45, y: PIER.y, heading: -0.25, state: 'stand', look: MECH }); wait = 6; }
    }
  }

  // ---------- שורת השיט: דלק, המעגן, זמן הניסיון ----------
  const el = document.createElement('div');
  el.className = 'boats-hud';
  el.style.cssText = 'position:absolute;right:26px;bottom:206px;display:none;gap:14px;align-items:center;padding:8px 14px;border-radius:14px;background:rgba(10,24,33,.82);color:#f3f7fa;font:600 14px Rubik,Assistant,Arial,sans-serif;direction:rtl;box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:none;white-space:nowrap';
  const parts = [0, 1, 2].map(() => { const s = document.createElement('span'); el.appendChild(s); return s; });
  if (ctx.el && ctx.el.hud) ctx.el.hud.appendChild(el);
  let last = '';
  function hud(a) { // a — [טקסט, אזהרה?][] או null
    const k = a ? a.map((q) => q[0] + (q[1] ? '!' : '')).join('|') : '';
    if (k === last) return;
    last = k; el.style.display = a ? 'flex' : 'none';
    parts.forEach((s, i) => { const q = a && a[i]; s.style.display = q ? '' : 'none'; if (q) { s.textContent = q[0]; s.style.color = q[1] ? '#ff9a7a' : i ? '#a9d8e6' : '#ffe08a'; } });
  }

  let t = 0;
  return {
    attach, setJob, people, hud,
    frame(alpha, real) {
      if (!curW || !sparks) return;
      t += real || 0.016;
      const J = curW.u, on = curW.k > 1.7 && Math.sin(t * 2.1) > -0.35 && Math.sin(t * 37) > -0.2;
      sparks.visible = on;
      if (on) { sparks.rotation.set(t * 9, t * 13, t * 7); const s = 0.7 + Math.abs(Math.sin(t * 23)) * 0.9; sparks.scale.set(s, s, s); sparks.position.y = curW.k + (J.model.type === 'jet' ? 0.5 : 0.95); }
    },
    info: () => ({ lift: !!lift, seller: sold, mech }),
    dispose() { setJob(null, 0); if (sold) call('npc', 'despawn', 'boats_seller'); if (mech) call('npc', 'despawn', 'boats_mechanic'); el.remove(); try { ctx.api('render').remove(root); } catch { /* */ } mat.dispose(); spark.dispose(); },
  };
}
