// הטרמינל מבפנים — האנשים: נוסעים בתור ובמושבים, עובדים בדלפקים, מאבטחים, ילדים בפינת הילדים, ונוסעים שהולכים במעבר.
// כולם גברים, בחורים או ילדים (לעולם לא נשים ולא בנות). הדמויות — מערכת הדמויות הקיימת (src/systems/player/npc: buildNpc,
// createNpcAnim — אותו שלד ואותה אנימציה של דמויות הסיפור), נטענת בייבוא דינמי רק בכניסה לטרמינל.
// מאגר קבוע של דמויות (נבנה פעם אחת ונשמר בין כניסות), שמשובצות ל"נקודות" (spots) הקרובות לשחקן; כשהשחקן זז —
// דמויות רחוקות עוברות לנקודות קרובות (רק כשהן רחוקות או מאחורי המצלמה, כדי שלא "יקפצו" מול העיניים).
import * as THREE from 'three';

let LIB = null;          // { buildNpc, createNpcAnim }
let CACHE = null;        // המאגר שנבנה (נשמר בין כניסות)
let MAT = null;
function peopleMat() {
  if (!MAT) { MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, envMapIntensity: 0.5 }); MAT.fog = false; MAT.name = 'terminal-people'; }
  return MAT;
}

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

// מראה של גבר / בחור / ילד — לפי התפקיד
function lookFor(role, i) {
  const r = rng(1000 + i * 7919 + role.length * 31);
  const skin = pick(r, ['#cf9f80', '#c99673', '#e0b494', '#b98462', '#d8a988', '#a8714f']);
  const hairC = pick(r, ['#2e241d', '#1e1713', '#4a3a2e', '#6b5440', '#b9b6b0', '#8d7a66']);
  if (role === 'kid') {
    return {
      id: 'tk' + i, height: 1.28 + r() * 0.24, age: 9 + Math.floor(r() * 4), skin,
      build: { width: 0.92, belly: 0, shoulders: 0.9 },
      hair: { style: pick(r, ['short', 'curly', 'side']), color: hairC },
      beard: { style: 'none' }, face: { jaw: 0.9, nose: 'straight', cheeks: 0.6, wrinkles: 0 },
      outfit: { top: pick(r, ['shirt', 'colorful_shirt', 'shirt_sweater']), shirt: pick(r, ['#f1f0eb', '#9fc3dd', '#f4d58d']), main: pick(r, ['#2f3540', '#3f5a78', '#5b4636']), trousers: pick(r, ['#2f3540', '#3a404b', '#4b5866']), trim: pick(r, ['#e74c3c', '#2e86c1', '#f1c40f']), shoes: '#1c1512' },
      accessories: r() < 0.7 ? ['kippah'] : [],
      anim: { posture: 0, energy: 0.9, gesture: 'lively' },
    };
  }
  const age = role === 'staff' || role === 'guard' ? 24 + Math.floor(r() * 30) : (r() < 0.3 ? 17 + Math.floor(r() * 6) : 25 + Math.floor(r() * 50));
  const beard = age < 20 ? pick(r, ['none', 'none', 'stubble']) : pick(r, ['none', 'short', 'full', 'stubble', 'goatee', 'full']);
  const look = {
    id: 't' + role[0] + i, height: 1.68 + r() * 0.18, age, skin,
    build: { width: 0.95 + r() * 0.15, belly: age > 40 ? r() * 0.5 : r() * 0.15, shoulders: 0.95 + r() * 0.1 },
    hair: { style: age > 55 ? pick(r, ['receding', 'bald_ring', 'short']) : pick(r, ['short', 'side', 'slick', 'curly']), color: age > 58 ? '#b9b6b0' : hairC },
    beard: { style: beard, color: age > 58 ? '#c4c1bb' : hairC },
    glasses: r() < 0.3 ? { style: pick(r, ['rect', 'round']), color: '#2a2a2a' } : null,
    face: { jaw: 0.95 + r() * 0.1, nose: pick(r, ['straight', 'round', 'big']), cheeks: 0.3 + r() * 0.4, wrinkles: Math.max(0, (age - 35) / 45) },
    accessories: [],
    anim: { posture: age > 60 ? 0.3 : 0.05, energy: 0.3 + r() * 0.5, gesture: pick(r, ['calm', 'calm', 'storyteller']) },
  };
  if (role === 'seller') {
    // מוכר בחנות (הקניון): חולצה מכופתרת וסינר/אפוד בצבע החנות
    look.outfit = { top: pick(r, ['vest', 'shirt', 'vest']), shirt: pick(r, ['#ffffff', '#f1f0eb', '#dfe8f1']), main: pick(r, ['#7a1f2b', '#1f5a3a', '#1f3b5a', '#5a3a1f', '#2b2f36']), trousers: pick(r, ['#22262c', '#2f3540', '#3a404b']), trim: '#c9a64a', shoes: '#141414' };
    look.accessories = ['badge', ...(r() < 0.75 ? ['kippah'] : [])];
  } else if (role === 'staff') {
    look.outfit = { top: 'suit', shirt: '#f4f4f0', main: pick(r, ['#1f3b5a', '#2b2f36', '#13294b']), trousers: '#22262c', trim: '#c9a64a', shoes: '#141414' };
    look.accessories = ['tie', 'badge', ...(r() < 0.6 ? ['kippah'] : [])];
  } else if (role === 'guard') {
    look.outfit = { top: 'shirt', shirt: '#cfe0ee', main: '#1d2a3a', trousers: '#1d2a3a', trim: '#1d2a3a', shoes: '#111' };
    look.accessories = ['badge', 'radio', ...(r() < 0.5 ? ['kippah'] : [])];
  } else {
    const top = pick(r, ['suit', 'shirt', 'vest', 'sport_jacket', 'shirt_sweater', 'shirt', 'suit']);
    look.outfit = {
      top, shirt: pick(r, ['#f1f0eb', '#ffffff', '#dfe8f1', '#f0e6d6']), main: pick(r, ['#1d1f24', '#2f3540', '#3a404b', '#4b3b2f', '#3f5a78', '#5b4636']),
      trousers: pick(r, ['#1d1f24', '#2f3540', '#3a404b', '#4a4f55']), trim: pick(r, ['#2a2a2a', '#d8a24a', '#8a2b2b']), shoes: pick(r, ['#1c1512', '#141414', '#3a2a1e']),
    };
    if (r() < 0.75) look.accessories.push('kippah');
    if (top === 'suit' && r() < 0.5) look.accessories.push('tie');
    if (r() < 0.3) look.accessories.push('watch');
  }
  return look;
}

// כמה מכל סוג (low — פחות)
const POOL = { high: { staff: 10, guard: 3, pax: 15, kid: 3 }, low: { staff: 7, guard: 2, pax: 10, kid: 2 } };
const ROLE_OF = { worker: 'staff', queue: 'pax', sit: 'pax', stand: 'pax', walk: 'pax', kid: 'kid' };
// משותף לקניון (city/mall): opts.pool — כמה מכל תפקיד ({high, low}); בנקודה: role — תפקיד מפורש (למשל ילד שהולך עם אבא),
// span — חצי אורך מסלול ההליכה (ברירת מחדל 28 מ'), sp — מהירות קבועה (משפחה הולכת יחד)

export async function createPeople(group, spots, { quality = 'high', layer = 0, pool = POOL, workerRole = 'staff' } = {}) {
  if (!LIB) {
    const [b, a] = await Promise.all([import('../../../player/npc/build.js'), import('../../../player/npc/anim.js')]);
    LIB = { buildNpc: b.buildNpc, createNpcAnim: a.createNpcAnim };
  }
  const want = pool[quality === 'low' ? 'low' : 'high'];
  if (!CACHE) CACHE = [];
  // השלמת המאגר עד הגודל הדרוש (נשמר בין כניסות)
  for (const role of Object.keys(want)) {
    const have = CACHE.filter((c) => c.role === role).length;
    for (let i = have; i < want[role]; i++) {
      const look = lookFor(role, i);
      const b = LIB.buildNpc(look, { lods: [0, 1] });
      const anim = LIB.createNpcAnim(b, { seed: 77 + i * 13 + role.length, posture: look.anim.posture, energy: look.anim.energy, gesture: look.anim.gesture });
      // קריאת ציור אחת לדמות: חומר אחד (צבע לקודקוד) במקום שלושה (בד · עור · מבריק)
      for (const m of b.lods) { m.geometry.clearGroups(); m.material = peopleMat(); }
      const holder = new THREE.Group();
      holder.name = 'terminal-person-' + role + i;
      holder.add(b.root);
      CACHE.push({ role, i, b, anim, holder, look });
    }
  }
  const people = CACHE.filter((c) => { const n = CACHE.filter((d) => d.role === c.role && d.i <= c.i).length; return n <= want[c.role]; });
  for (const p of people) {
    p.spot = null; p.state = 'stand'; p.holder.visible = false; p.lodShown = -1; p.walk = null; p.age = 0; p.tick = p.i; p.acc = 0;
    p.anim.set('stand');
    group.add(p.holder);
    p.holder.traverse((o) => { o.layers.set(layer); if (o.isSkinnedMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.shadow = false; } });
  }
  // הנקודות לפי סוג התפקיד
  const free = spots.map((s, k) => ({ ...s, id: k, taken: null, role: s.role || (s.tag === 'sec' && s.kind === 'worker' ? 'guard' : (s.kind === 'worker' ? workerRole : ROLE_OF[s.kind])) }));
  const cam = new THREE.Vector3();
  let tAssign = 0;
  const STEP = 1 / 60;

  function placeOn(p, s) {
    if (p.spot) p.spot.taken = null;
    p.spot = s; s.taken = p;
    const st = s.kind === 'sit' ? 'sit' : s.kind === 'walk' ? 'walk' : 'stand';
    p.x = s.x; p.z = s.z; p.yaw = s.yaw || 0;
    const span = s.span || 28;
    p.walk = s.kind === 'walk' ? { x0: s.x - span, x1: s.x + span, dir: Math.cos(p.yaw) >= 0 ? 1 : -1, sp: s.sp || 1.15 + (p.i % 3) * 0.12 } : null;
    if (p.walk) p.yaw = p.walk.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (st !== p.state) { p.state = st; p.anim.set(st); }
    if (st === 'sit') for (let k = 0; k < 40; k++) p.anim.update(STEP);
    if (st === 'walk') p.anim.setWalk(p.walk.sp);
    p.holder.visible = true;
    p.age = 0;
  }
  // שיבוץ: לכל סוג — הנקודות הקרובות ביותר; דמות עוברת רק אם הנקודה שלה רחוקה או מאחורי המצלמה
  function assign(px, pz, fwdX, fwdZ, force) {
    for (const role of Object.keys(want)) {
      const mine = people.filter((p) => p.role === role);
      const cands = free.filter((s) => s.role === role);
      for (const s of cands) s.d = Math.hypot(s.x - px, s.z - pz);
      cands.sort((a, b) => a.d - b.d);
      const keep = new Set(cands.slice(0, mine.length + 6));
      const open = cands.slice(0, mine.length + 2).filter((s) => !s.taken);
      for (const p of mine) {
        if (p.spot && keep.has(p.spot) && !force) continue;
        if (!open.length) break;
        if (p.spot && !force) {
          // לא מזיזים מול העיניים: רק אם רחוקה (> 30 מ') או מאחור
          const dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz);
          const front = (dx * fwdX + dz * fwdZ) / Math.max(1e-3, d);
          if (d < 30 && front > -0.2) continue;
        }
        const s = open.shift();
        placeOn(p, s);
      }
    }
  }

  return {
    people,
    // px, pz — מיקום השחקן (מקומי); fwd — כיוון המבט
    update(dt, px, pz, fwdX, fwdZ) {
      tAssign -= dt;
      if (tAssign <= 0) { assign(px, pz, fwdX, fwdZ, false); tAssign = 0.7; }
      for (const p of people) {
        if (!p.spot) continue;
        if (p.walk) {
          const w = p.walk;
          p.x += w.dir * w.sp * dt;
          if (p.x > w.x1 || p.x < w.x0) { w.dir = -w.dir; p.x = Math.max(w.x0, Math.min(w.x1, p.x)); p.yaw = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
        }
        const d = Math.hypot(p.x - px, p.z - pz);
        p.d = d;
        // אנימציה: קרוב — כל צעד; רחוק (מעל 22 מ') — כל צעד שני (עם dt כפול); מעבר ל-60 מ' — בלי
        p.acc = (p.acc || 0) + dt;
        p.fresh = false;
        if (d < 60 && (d < 22 || (++p.tick & 1) === 0)) { p.anim.update(p.acc); p.acc = 0; p.fresh = true; }
      }
    },
    frame() {
      for (const p of people) {
        const h = p.holder;
        if (!p.spot) { h.visible = false; continue; }
        const vis = p.d < 70;
        h.visible = vis;
        if (!vis) continue;
        const lod = p.d < 9 ? 0 : 1;
        if (lod !== p.lodShown) { p.b.setLod(lod); p.lodShown = lod; }
        h.position.set(p.x, 0, p.z);
        h.rotation.y = -p.yaw;
        if (p.d < 60 && (p.fresh || p.lodShown === 0)) p.anim.apply();
      }
    },
    place: (px, pz) => assign(px, pz, 0, 1, true),
    count: () => ({ total: people.length, shown: people.filter((p) => p.spot && p.holder.visible).length, sitting: people.filter((p) => p.spot && p.state === 'sit').length, queue: people.filter((p) => p.spot && p.spot.kind === 'queue').length, workers: people.filter((p) => p.spot && p.spot.kind === 'worker').length }),
    detach() { for (const p of people) { group.remove(p.holder); if (p.spot) p.spot.taken = null; p.spot = null; } },
  };
}
