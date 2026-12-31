// ערכת החדרים — הדמויות: עובדים ומבקרים עם פעולות (עומדים, יושבים, מקלידים, מדברים, שוכבים, מסתובבים בין נקודות).
// גברים, בחורים וילדים בלבד. על מחולל הדמויות של המשחק (player/npc/build.js + anim.js); כל "מראה" נבנה פעם אחת ונשמר בין הכניסות
// ובין המבנים, ודמויות נוספות באותו מראה חולקות גאומטריה (שלד משלהן). נבנות מדורג, ומונפשות רק כשהחדר שלהן נראה.
//
// הגדרת דמות: { id, role, at: {x, z, yaw, sit?, lie?, y?} או [x, z, yaw], room, storey, do: 'stand'|'sit'|'type'|'talk'|'lie'|'point'|'watch',
//   roam: [נקודה…] (הולך ביניהן), wait: [4, 10], speed, name, lines: ['…'] (F — לדבר), v (גרסת מראה), char ('shmuel' — דמות סיפור מ-npc_looks.json), look (מראה מלא משלכם), extra: true (רק ב-medium/high) }
import * as THREE from 'three';
import * as SkelUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { offload } from '../../../core/interior_offload.js';
import { occludable } from '../../../shared/interior_cam.js';

let LIB = null, MAT = null, LOOKS = null;
const MAKING = new Map(); // מראה → הבטחה (שתי דמויות באותו מראה מחכות לאותה בנייה)
const CACHE = new Map(); // מראה → הדמות המקורית (לא מוצגת; משכפלים ממנה)
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const rng = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// תפקיד → לבוש ואביזרים. להוסיף תפקיד חדש: roles['x'] = (r) => ({outfit, accessories, age?})
export const roles = {
  doctor: (r) => ({ outfit: { top: 'suit', shirt: pick(r, ['#9fc4dc', '#dbe7ee', '#a9cdbf']), main: '#f4f6f6', trousers: pick(r, ['#2b3440', '#39434f']), trim: '#c8372d', shoes: '#1a1a1c' }, accessories: ['badge', 'pen', 'tie'], age: 34 + r() * 26 }),
  nurse: (r) => ({ outfit: { top: 'colorful_shirt', shirt: pick(r, ['#3f8f8a', '#3a78a8', '#4a8f6a']), main: '#3f8f8a', trousers: pick(r, ['#3f8f8a', '#2f6f86']), trim: '#e8f2f1', shoes: '#f0f0ee' }, accessories: ['badge', 'watch'], age: 24 + r() * 22 }),
  medic: () => ({ outfit: { top: 'sport_jacket', shirt: '#ffffff', main: '#d8472f', trousers: '#22303f', trim: '#f2e24a', shoes: '#141414' }, accessories: ['radio', 'badge'], age: 28 }),
  patient: (r) => ({ outfit: { top: 'colorful_shirt', shirt: '#cfe0ec', main: '#cfe0ec', trousers: '#cfe0ec', trim: '#8fb3cc', shoes: '#7f97a8' }, accessories: [], age: 25 + r() * 50 }),
  police: () => ({ outfit: { top: 'police_uniform', shirt: '#3c5a86', main: '#3c5a86', trousers: '#1f2c44', trim: '#e3c45a', shoes: '#0f0d0c' }, accessories: ['police_cap', 'radio', 'badge'], age: 30 }),
  officer: (r) => ({ outfit: { top: 'police_uniform', shirt: '#dfe7ef', main: '#dfe7ef', trousers: '#1f2c44', trim: '#e3c45a', shoes: '#0f0d0c' }, accessories: ['badge', 'tie'], age: 38 + r() * 16 }),
  detective: (r) => ({ outfit: { top: 'suit', shirt: '#e9edf0', main: pick(r, ['#4a3d31', '#30363f']), trousers: '#2b2f36', trim: '#7a2f2a', shoes: '#1c1512' }, accessories: ['tie', 'badge'], age: 42 }),
  fire: () => ({ outfit: { top: 'overalls', shirt: '#20262e', main: '#1f2d42', trousers: '#1f2d42', trim: '#e9d64a', shoes: '#15120f' }, accessories: ['radio', 'badge'], age: 29 }),
  firegear: () => ({ outfit: { top: 'sport_jacket', shirt: '#20262e', main: '#c79a3b', trousers: '#c79a3b', trim: '#f1f3c8', shoes: '#15120f' }, accessories: ['radio'], age: 31 }),
  clerk: (r) => ({ outfit: { top: 'suit', shirt: '#f4f4f0', main: pick(r, ['#1f3b5a', '#2b2f36', '#4b3b2f']), trousers: '#22262c', trim: '#c9a64a', shoes: '#141414' }, accessories: ['tie', 'badge'], age: 26 + r() * 30 }),
  guard: () => ({ outfit: { top: 'shirt', shirt: '#cfe0ee', main: '#1d2a3a', trousers: '#1d2a3a', trim: '#1d2a3a', shoes: '#111111' }, accessories: ['badge', 'radio'], age: 35 }),
  tech: (r) => ({ outfit: { top: pick(r, ['shirt', 'vest']), shirt: pick(r, ['#6a7f95', '#8a9aa8']), main: '#39434f', trousers: '#2b3036', trim: '#7fb0c9', shoes: '#1c1c1e' }, accessories: ['headphones'], age: 24 + r() * 18 }),
  worker: (r) => ({ outfit: { top: 'overalls', shirt: '#e4ddcc', main: pick(r, ['#3f5a78', '#5d6b45', '#7a5a34']), trousers: '#3f5a78', trim: '#2d4258', shoes: '#3a2a1e' }, accessories: ['rag'], age: 25 + r() * 30 }),
  seller: (r) => ({ outfit: { top: 'vest', shirt: '#ffffff', main: pick(r, ['#7a1f2b', '#1f5a3a', '#5a3a1f']), trousers: '#22262c', trim: '#c9a64a', shoes: '#141414' }, accessories: ['badge'], age: 26 + r() * 30 }),
  pilot: (r) => ({ outfit: { top: 'suit', shirt: '#ffffff', main: '#16263a', trousers: '#16263a', trim: '#F5B700', shoes: '#101214' }, accessories: ['tie', 'badge', 'watch'], age: 44 + r() * 8 }), // טורבו אוויר
  cook: () => ({ outfit: { top: 'shirt', shirt: '#fbfbf8', main: '#fbfbf8', trousers: '#3a404b', trim: '#c8372d', shoes: '#1c1c1e' }, accessories: ['rag'], age: 40, belly: 0.5 }),
  visitor: (r) => { const top = pick(r, ['suit', 'shirt', 'vest', 'shirt_sweater', 'suit']); return { outfit: { top, shirt: pick(r, ['#f1f0eb', '#ffffff', '#dfe8f1']), main: pick(r, ['#1d1f24', '#2f3540', '#4b3b2f', '#3f5a78', '#5b4636']), trousers: pick(r, ['#1d1f24', '#2f3540', '#4a4f55']), trim: '#2a2a2a', shoes: '#1c1512' }, accessories: r() < 0.4 ? ['watch'] : [], age: 20 + r() * 45 }; },
  elder: (r) => ({ outfit: { top: 'suit', shirt: '#f4f2ea', main: pick(r, ['#2a2623', '#3c3f47']), trousers: '#26282e', trim: '#4a3a2a', shoes: '#1c1512' }, accessories: [], age: 70 + r() * 10 }),
  boy: (r) => ({ outfit: { top: pick(r, ['shirt', 'shirt_sweater']), shirt: pick(r, ['#f1f0eb', '#9fc3dd']), main: pick(r, ['#2f3540', '#3f5a78', '#5b4636']), trousers: '#2f3540', trim: '#2e86c1', shoes: '#1c1512' }, accessories: [], kid: true }),
};
function lookOf(role, v) {
  const r = rng(4001 + v * 7919 + role.length * 131 + role.charCodeAt(0) * 17), d = (roles[role] || roles.visitor)(r), kid = !!d.kid, age = kid ? 9 + r() * 4 : d.age || 30;
  const skin = pick(r, ['#cf9f80', '#c99673', '#e0b494', '#b98462', '#d8a988', '#a8714f']), hair = age > 60 ? '#c4c1bb' : pick(r, ['#2e241d', '#1e1713', '#4a3a2e', '#6b5440']);
  return {
    id: 'rm-' + role + v, height: kid ? 1.26 + r() * 0.22 : 1.69 + r() * 0.16, age, skin, build: { width: kid ? 0.92 : 0.96 + r() * 0.13, belly: d.belly ?? (age > 42 ? r() * 0.5 : r() * 0.12), shoulders: kid ? 0.9 : 0.96 + r() * 0.09 },
    hair: { style: age > 58 ? pick(r, ['receding', 'bald_ring', 'short']) : pick(r, ['short', 'side', 'curly', 'slick']), color: hair }, beard: { style: kid ? 'none' : role === 'elder' ? 'full' : pick(r, ['short', 'full', 'stubble', 'none', 'full']), color: hair },
    glasses: !kid && r() < 0.35 ? { style: pick(r, ['rect', 'round']), color: '#2a2a2a' } : null, face: { jaw: kid ? 0.9 : 0.95 + r() * 0.1, nose: pick(r, ['straight', 'round', 'big']), cheeks: 0.35 + r() * 0.35, wrinkles: Math.max(0, (age - 38) / 45) },
    outfit: d.outfit, accessories: [...d.accessories, ...(d.accessories.includes('police_cap') ? [] : ['kippah'])], anim: { posture: age > 60 ? 0.35 : 0.05, energy: kid ? 0.9 : 0.3 + r() * 0.4, gesture: kid ? 'lively' : pick(r, ['calm', 'calm', 'storyteller']) },
  };
}
async function lib() { if (!LIB) { const [b, a] = await Promise.all([import('../../player/npc/build.js'), import('../../player/npc/anim.js')]); LIB = { buildNpc: b.buildNpc, createNpcAnim: a.createNpcAnim, faceRig: b.faceRig, makeHumanMaterial: b.makeHumanMaterial }; MAT = new THREE.MeshLambertMaterial({ vertexColors: true }); MAT.fog = false; MAT.name = 'rooms-people'; MAT.userData.tcInside = true; occludable(MAT); } return LIB; }
const keyOf = (d) => (d.look ? 'look:' + (d.look.id || d.id) : d.char ? 'look:' + d.char : (d.role || 'visitor') + ':' + (d.v ?? 0));
// חומר הדמויות (player/human_mat.js) לכל מראה: מפת הפנים שלו, אור מילוי קבוע של פנים, וההסתרה מול המצלמה
const FILL_IN = { value: 0.1 };
function humanMat(L, face) { const m = L.makeHumanMaterial('rooms-human', FILL_IN); if (face) m.map = face; m.fog = false; m.userData.tcInside = true; return occludable(m, true); }
// הדמות המקורית של מראה (נבנית פעם אחת)
async function source(ctx, d) {
  if (d.char && !d.look) { if (!LOOKS) { try { LOOKS = await ctx.data.json('story/npc_looks.json'); } catch { LOOKS = {}; } } const q = (LOOKS.characters || {})[d.char]; if (q) d.look = { id: d.char, ...q }; }
  const L = await lib(), key = keyOf(d);
  if (CACHE.has(key)) return CACHE.get(key);
  if (MAKING.has(key)) return MAKING.get(key);
  // הרשתות והפנים ב-Worker (קודם: 25–60 מ"ש לדמות בתוך פריים אחד, פי 5 במחשב חלש, 15 דמויות בזו אחר זו בזמן נסיעה)
  const p = (async () => {
    const look = d.look || lookOf(d.role || 'visitor', d.v ?? 0), lods = [0, 1, 2], all = ctx.sync ? null : await offload('npc.all', { look, lods }).catch(() => null);
    const src = L.buildNpc(look, { lods, ...all }); src.look = look;
    const mat = src.single ? humanMat(L, src.material.map) : MAT; for (const m of src.lods) { m.geometry.clearGroups(); m.material = mat; m.frustumCulled = false; }
    CACHE.set(key, src); return src;
  })();
  MAKING.set(key, p);
  try { return await p; } finally { MAKING.delete(key); }
}
/** בונה מראש את המראות של הדמויות (ברקע, כשמתקרבים למבנה) */
export async function warmLooks(ctx, defs, pause) { for (const d of defs) { await source(ctx, d); await pause(); } }
// דמות חדשה על אותה גאומטריה: שלד חדש, אותן רשתות
function instance(src) {
  const root = SkelUtils.clone(src.root), bones = {}, lods = []; let skeleton = null;
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; else if (o.isSkinnedMesh) { lods.push(o); o.castShadow = o.receiveShadow = false; o.userData.shadow = false; } });
  skeleton = lods[0].skeleton; for (const l of lods) l.skeleton = skeleton;
  const base = { root, bones, skeleton, lods, height: src.height, scale: src.scale, build: src.build, points: src.points, props: {}, setLod(i) { i = Math.min(i, lods.length - 1); lods.forEach((l, n) => { l.visible = n === i; }); } };
  if (src.single) { const rig = LIB.faceRig(bones); rig.setShade(0); return Object.assign(base, rig, { setShade() {} }); } // הצל מתחת לרגליים: blobs של הערכה
  const X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), rest = bones.jaw.quaternion.clone(), cl = (v) => Math.max(0, Math.min(1, v));
  return Object.assign(base, { setMouth(v) { bones.jaw.quaternion.copy(rest).multiply(q.setFromAxisAngle(X, 0.13 * cl(v))); }, setBlink(v) { const a = -1.05 * cl(v); bones.lidL.rotation.set(a, 0, 0); bones.lidR.rotation.set(a, 0, 0); } });
}
const wrap = (a) => { a %= 6.28318530718; return a > Math.PI ? a - 6.28318530718 : a < -Math.PI ? a + 6.28318530718 : a; };

// צל מגע רך מתחת לדמות (שקיפות לפי קודקוד — בלי טקסטורה)
function blobGeo() { const g = new THREE.CircleGeometry(0.46, 18).rotateX(-Math.PI / 2), n = g.attributes.position.count, c = new Float32Array(n * 4); c[3] = 1; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; }

export function createPeople({ ctx, plan, groups, layer, nav, walker, quality, extraMeshes }) {
  const rand = rng(plan.storeys.length * 101 + 7); // זרם משלנו — לא נוגעים באקראיות של המשחק
  const list = [], S1 = 1 / 60, blobs = new THREE.InstancedMesh(blobGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }), 48);
  blobs.name = 'rooms-blobs'; blobs.frustumCulled = false; blobs.count = 0; blobs.renderOrder = 1; blobs.material.fog = false; blobs.layers.set(layer); extraMeshes.push(blobs);
  const M4 = new THREE.Matrix4(), PM = new THREE.Matrix4(), FR = new THREE.Frustum(), SPH = new THREE.Sphere(new THREE.Vector3(), 1.7);
  function norm(d) { const a = Array.isArray(d.at) ? { x: d.at[0], z: d.at[1], yaw: d.at[2] || 0 } : d.at || (d.roam && toP(d.roam[0])); const room = d.room || null, si = d.storey ?? (room && plan.roomOf.get(room) ? plan.roomOf.get(room).storey.i : 0); return { d, at: a, si, room }; }
  const toP = (q) => (Array.isArray(q) ? { x: q[0], z: q[1], yaw: q[2], do: q[3] } : q);
  async function make(d) {
    const L = await lib(), src = await source(ctx, d), n = norm(d), v = d.v ?? 0, key = keyOf(d);
    const b = instance(src), an = src.look.anim || {}, anim = L.createNpcAnim(b, { seed: 31 + list.length * 7 + v, posture: an.posture || 0, energy: an.energy ?? 0.4, gesture: an.gesture || 'calm' });
    const holder = new THREE.Group(); holder.name = 'room-person-' + (d.id || key); holder.add(b.root); holder.rotation.order = 'YXZ';
    holder.traverse((o) => o.layers.set(layer)); b.setLod(1);
    const P = { d, id: d.id || key + '#' + list.length, role: d.role, b, anim, holder, x: n.at.x, z: n.at.z, y: 0, yaw: n.at.yaw || 0, si: n.si, room: n.room, path: null, pi: 0, wait: 1 + rand() * 3, ri: 0, acc: 0, tick: list.length, lod: 1, vis: false, state: '', hidden: false, talkT: 0 };
    // שליטה למשימות: P.go(at, speed) → Promise · P.sit(at) · P.stand(at?) · P.lieOn(at) · P.talk(on) · P.look({x, z}|null) · P.wave/point(on) · P.gesture('thanks'|'watch'|'brace', sec) · P.give(obj) · P.remove()
    Object.assign(P, {
      go: (to, sp) => { P.hold = true; return new Promise((r) => { if (!api.go(P, to, r, sp)) r(false); }); }, sit: (a) => { P.hold = true; api.place(P, a, 'sit'); }, stand: (a) => { P.hold = true; api.place(P, a || { x: P.x, z: P.z, yaw: P.yaw }, 'stand'); }, lieOn: (a) => { P.hold = true; api.place(P, { ...a, lie: true }, 'lie'); },
      talk: (on = true) => { P.anim.talk(on); P.talkT = on ? 1e6 : 0; }, look: (q) => { P.faceT = q || null; P.lookT = q || null; }, wave: (on = true) => P.anim.wave(on), point: (on = true) => P.anim.point(on), gesture: (k, sec) => P.anim.gesture(k, sec),
      // חפץ ביד ימין (Object3D, מידות במטרים); give(null) — מוריד ומחזיר אותו
      give: (o) => { const h = b.bones.handR || b.bones.lowerArmR || b.bones.forearmR; const was = P.item; if (was) was.removeFromParent(); P.item = o || null; if (o && h) { o.traverse((q) => { q.layers.set(layer); if (q.isMesh) q.castShadow = q.receiveShadow = false; }); o.position.set(0, -0.12, -0.03); h.add(o); } return was || null; }, remove: () => api.remove(P),
    });
    settle(P, n.at, d.do); groups[P.si].add(holder); list.push(P); return P;
  }
  function settle(P, at, act) {
    const lie = at.lie || act === 'lie', sit = !lie && (at.sit || act === 'sit' || act === 'type'); P.lie = lie; P.x = at.x; P.z = at.z; if (Number.isFinite(at.yaw)) P.yaw = at.yaw; P.y = at.y || 0; P.act = act || at.do || '';
    P.anim.setSeat && P.anim.setSeat(act === 'type' || at.desk ? 'chair' : 'car'); set(P, sit ? 'sit' : 'stand'); if (sit) { P.y = (at.seatH || 0.46) - 0.46; for (let i = 0; i < 45; i++) P.anim.update(S1); }
    P.anim.talk(act === 'talk'); P.anim.point(act === 'point'); P.dirty = true;
  }
  function set(P, s) { if (P.state !== s) { P.state = s; P.anim.set(s); } }
  const api = {
    list, make,
    get: (id) => list.find((p) => p.id === id) || null,
    /** לשלוח דמות לנקודה (באותה קומה); done — כשהגיעה */
    go(P, to, done, speed) { if (typeof P === 'string') P = api.get(P); if (!P) return false; to = toP(to); const path = nav.path(P.si, P.x, P.z, to.x, to.z); if (!path) { if (done) done(false); return false; } P.path = path; P.pi = 1; P.goal = to; P.done = done || null; P.lie = false; P.y = 0; P.anim.talk(false); P.anim.point(false); P.sp = speed || P.d.speed || 1.15; P.anim.setWalk(P.sp); set(P, 'walk'); return true; },
    place(P, at, act) { if (typeof P === 'string') P = api.get(P); if (!P) return; P.path = null; P.roomNow = null; /* חדר אחר — נבדק מחדש, אחרת הדמות לא מצוירת */ if (Number.isFinite(at.storey) && at.storey !== P.si) { groups[P.si].remove(P.holder); P.si = at.storey; groups[P.si].add(P.holder); } settle(P, toP(at), act); },
    talk(P, on, look) { if (typeof P === 'string') P = api.get(P); if (P) { P.anim.talk(on); P.talkT = on ? 99 : 0; if (look) P.faceT = look; else if (!on) P.faceT = null; } },
    hide(P, on = true) { if (typeof P === 'string') P = api.get(P); if (P) P.hidden = on; },
    near(x, z, si, r = 1.6, f = null) { let b = null, bd = r; for (const p of list) { if (p.si !== si || p.hidden || (f && !f(p))) continue; const q = Math.hypot(p.x - x, p.z - z); if (q < bd) { bd = q; b = p; } } return b; },
    update(dt, me, vis) {
      for (const P of list) {
        P.vis = !P.hidden && P.si === me.si && (vis.has(P.roomNow) || !P.roomNow);
        P.age = (P.age || 0) + dt; if (!P.roomNow || (P.path && ((P.tick + (P.age * 6 | 0)) % 3 === 0))) { const r = walker.roomAt(P.x, P.z, P.si); if (r) P.roomNow = r.id; }
        const d = Math.hypot(P.x - me.x, P.z - me.z); P.dist = d;
        if (P.path) {
          const t = P.path[P.pi], dx = t[0] - P.x, dz = t[1] - P.z, L = Math.hypot(dx, dz), want = Math.atan2(dx, -dz);
          // יוסף בדרך — עוצרים רגע (ואחרי 2.5 שנ' עוקפים)
          const ahead = P.si === me.si && d < 0.95 && Math.abs(wrap(Math.atan2(me.x - P.x, -(me.z - P.z)) - want)) < 0.9;
          if (ahead && (P.stuck = (P.stuck || 0) + dt) < 2.5) { if (P.state === 'walk') set(P, 'stand'); }
          else { if (!ahead) P.stuck = 0; if (P.state !== 'walk') set(P, 'walk'); const s = P.sp * dt; if (L <= s) { P.x = t[0]; P.z = t[1]; if (++P.pi >= P.path.length) { const g = P.goal, dn = P.done; P.path = null; P.done = null; settle(P, { ...g, x: g.x, z: g.z, yaw: Number.isFinite(g.yaw) ? g.yaw : P.yaw }, g.do); P.wait = rnd(P.d.wait || [4, 10]); if (dn) dn(true); } } else { P.x += (dx / L) * s; P.z += (dz / L) * s; } P.yaw += wrap(want - P.yaw) * Math.min(1, dt * 8); }
        } else if (P.d.roam && !P.talkT && !P.hold && (P.wait -= dt) <= 0) { P.ri = (P.ri + 1) % P.d.roam.length; if (!api.go(P, P.d.roam[P.ri])) P.wait = 5; }
        else if (P.faceT && P.state !== 'sit' && !P.lie) { const w = Math.atan2(P.faceT.x - P.x, -(P.faceT.z - P.z)); P.yaw += wrap(w - P.yaw) * Math.min(1, dt * 5); }
        // מבט אל יוסף כשהוא קרוב
        if (P.vis && !P.lie && !P.path) { if (P.lookT) P.anim.setLook(Math.max(-1, Math.min(1, -wrap(Math.atan2(P.lookT.x - P.x, -(P.lookT.z - P.z)) - P.yaw))), 0); else if (d < 3.2) P.anim.setLook(Math.max(-1, Math.min(1, -wrap(Math.atan2(me.x - P.x, -(me.z - P.z)) - P.yaw))), 0); else P.anim.setLook(0, P.act === 'type' ? -0.25 : 0); }
        if (P.talkT && P.talkT < 90 && (P.talkT -= dt) <= 0) { P.talkT = 0; P.anim.talk(P.act === 'talk'); P.faceT = null; }
        P.acc += dt; const every = d < 9 ? 1 : d < 18 ? 2 : 4; if (P.vis && ++P.tick % every === 0) { P.anim.update(Math.min(0.1, P.acc)); P.acc = 0; P.dirty = true; } else if (!P.vis) P.acc = 0;
      }
    },
    frame(me, cam, camera, root, see, from) {
      const out = (P) => { if (see && P.roomNow && !see.has(P.roomNow)) return true; if (from && P.roomNow && !from(P.x, P.z, P.roomNow)) return true; if (!seen) return false; SPH.center.set(P.x, plan.storeys[P.si].y + P.y + 0.95, P.z); /* עם גובה הקומה: בלעדיו רס"ר אלון בקומה 2 נחשב מחוץ לתמונה ונעלם באמצע שהוא מדבר (m18.s5) */ return !seen.intersectsSphere(SPH); };
      let n = 0, seen = null, a = null, ad = quality === 'low' ? 5 : 6.5;
      if (camera && root) { seen = FR.setFromProjectionMatrix(PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld)); } // בקואורדינטות המבנה; המצלמה של הפריים הקודם, לכן הרדיוס נדיב
      for (const P of list) { if (!P.vis) continue; if (out(P)) continue; const d = P.lod === 0 ? P.dist * 0.8 : P.dist; if (d < ad) { a = P; ad = d; } }
      for (const P of list) {
        P.holder.visible = P.vis; if (!P.vis) continue;
        // מחוץ לשדה הראייה (מאחורי המצלמה) — לא מציירים ולא מחשבים תנוחה. הרדיוס כולל תנועות ידיים; הצל שעל הרצפה נשאר
        if (out(P)) { P.holder.visible = false; if (!P.lie && n < 46) { M4.makeTranslation(P.x, plan.storeys[P.si].y + 0.02, P.z); blobs.setMatrixAt(n++, M4); } continue; }
        if (cam && !P.lie && P.dist < 4 && Math.abs(cam.y - me.y - 1.2) < 1.6 && Math.hypot(cam.x - P.x, cam.z - P.z) < 0.5) { P.holder.visible = false; continue; } // צמוד לעדשה — לא ממלאים את המסך בפנים
        const lod = P === a || P.dist < 2.2 ? 0 : P.dist < (quality === 'low' ? 6 : 7.5) + (P.lod === 2 ? 0 : 0.8) ? 1 : 2; /* פירוט מלא: הקרוב ביותר שרואים, ומי שממש לידנו; מרחוק — פשוט יותר */ if (lod !== P.lod) { P.lod = lod; P.b.setLod(lod); P.dirty = true; }
        const gy = P.path || P.lie ? 0 : 0; P.holder.position.set(P.x, P.y + (P.lie ? 0.1 : 0) + gy, P.z); P.holder.rotation.set(P.lie ? Math.PI / 2 : 0, -P.yaw, 0); if (P.dirty) { P.anim.apply(); P.dirty = false; }
        if (!P.lie && n < 46) { M4.makeTranslation(P.x, plan.storeys[P.si].y + 0.02, P.z); blobs.setMatrixAt(n++, M4); }
      }
      M4.makeTranslation(me.x, me.y + 0.02, me.z); blobs.setMatrixAt(n++, M4); blobs.count = n; blobs.instanceMatrix.needsUpdate = true;
    },
    remove(P) { if (typeof P === 'string') P = api.get(P); if (!P) return; P.holder.removeFromParent(); P.b.skeleton.dispose(); list.splice(list.indexOf(P), 1); },
    dispose() { for (const P of list) { P.holder.removeFromParent(); P.b.skeleton.dispose(); } list.length = 0; blobs.geometry.dispose(); blobs.material.dispose(); blobs.dispose(); },
    count: () => ({ total: list.length, shown: list.filter((p) => p.vis).length, walking: list.filter((p) => p.path).length, sitting: list.filter((p) => p.state === 'sit').length, lying: list.filter((p) => p.lie).length }),
  };
  function rnd([a, b]) { return a + rand() * (b - a); }
  return api;
}
