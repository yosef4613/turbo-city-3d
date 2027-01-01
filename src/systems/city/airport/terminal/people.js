// הטרמינל מבפנים — האנשים: נוסעים בתור ובמושבים, עובדים בדלפקים, מאבטחים, ילדים בפינת הילדים, ונוסעים שהולכים במעבר.
// כולם גברים, בחורים או ילדים (לעולם לא נשים ולא בנות). הדמויות — מערכת הדמויות הקיימת (src/systems/player/npc: buildNpc,
// createNpcAnim — אותו שלד ואותה אנימציה של דמויות הסיפור), נטענת בייבוא דינמי רק בכניסה לטרמינל.
// מאגר קבוע של דמויות (נבנה פעם אחת ונשמר בין כניסות), שמשובצות ל"נקודות" (spots) הקרובות לשחקן; כשהשחקן זז —
// דמויות רחוקות עוברות לנקודות קרובות (רק כשהן רחוקות או מאחורי המצלמה, כדי שלא "יקפצו" מול העיניים).
// שלב 2 (צד הנחיתה): לנקודה יש מפלס (lv) וגובה (y) — דמויות משובצות רק במפלס של השחקן; נקודות 'route' — נוסע שהולך במסלול
// (מהסרט, דרך המכס, אל דלתות המוניות) עם מזוודה או עגלה, ומתחיל מחדש; 'bagwait' — מחכה ליד הסרט, וכשמזוודה שלו עוברת —
// לוקח אותה (takeBag) והולך איתה ליציאה; 'greet'/'kidgreet' — מקבלי פנים עם שלט; חפצים (props) — מ-opts.makeProp.
import * as THREE from 'three';

let LIB = null;          // { buildNpc, createNpcAnim }
let CACHE = null;        // המאגר שנבנה (נשמר בין כניסות)
let MAT = null;
const GEOS = new Map(); // רשתות שבדרך מה-Worker (תפקיד+מספר → הבטחה): שני מקומות שנבנים יחד לא מזמינים אותן פעמיים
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
      hair: { style: pick(r, ['short', 'curly', 'side']), color: hairC === '#b9b6b0' ? '#4a3a2e' : hairC }, // ילד בלי שיער אפור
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
  } else if (role === 'crew') { // קברניט (0) וקציני טיסה: חליפה כחולה, פסי זהב, כובע לקברניט
    look.age = i ? 34 + i * 4 : 52; look.outfit = { top: 'suit', shirt: '#ffffff', main: '#16233c', trousers: '#16233c', trim: '#d8b04a', shoes: '#0f0f0f' }; look.accessories = ['tie', 'badge', i % 3 === 2 ? 'kippah' : 'captain_hat'];
    if (!i) { look.hair = { style: 'short', color: '#b9b6b0' }; look.beard = { style: 'short', color: '#c4c1bb' }; }
  } else if (role === 'clean') {
    look.outfit = { top: 'vest', shirt: '#dfe8f1', main: '#1f7a6a', trousers: '#2f3540', trim: '#f2c230', shoes: '#1c1512', cap: '#1f7a6a' }; look.accessories = ['cap', 'badge'];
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
    if (r() < 0.36) { look.accessories.push('backpack'); look.outfit.bag = pick(r, ['#2b62b8', '#8a2f2a', '#2f6b45', '#33373d', '#b5672a']); }
    if (!look.accessories.includes('kippah') && r() < 0.7) look.accessories.push('hat');
  }
  return look;
}

// כמה מכל סוג (low — פחות)
const POOL = { high: { staff: 12, guard: 6, pax: 22, kid: 6, crew: 3, clean: 1 }, low: { staff: 7, guard: 4, pax: 13, kid: 3, crew: 2, clean: 1 } };
const ROLE_OF = { worker: 'staff', queue: 'pax', sit: 'pax', stand: 'pax', walk: 'pax', kid: 'kid', bagwait: 'pax', route: 'pax', greet: 'pax', kidgreet: 'kid', crewsit: 'staff', staffsit: 'staff' };
const GUARD_TAGS = { sec: 1, bc: 1, cus: 1 };
const LV_FAR = 400; // מרחק "וירטואלי" לנקודה במפלס אחר
// משותף לקניון (city/mall): opts.pool — כמה מכל תפקיד ({high, low}); בנקודה: role — תפקיד מפורש (למשל ילד שהולך עם אבא),
// span — חצי אורך מסלול ההליכה (ברירת מחדל 28 מ'), sp — מהירות קבועה (משפחה הולכת יחד)

export async function createPeople(group, spots, opts = {}) {
  const it = peopleSteps(null, group, spots, opts);
  let r = it.next();
  while (!r.done) r = it.next(r.value && typeof r.value.then === 'function' ? await r.value : undefined);
  return r.value;
}
// אותו דבר בצעדים (r4-stall-doors — core/interior_loader.js): הרשתות של הדמויות נבנות ב-Worker, וכל דמות מורכבת בצעד משלה.
// ההחזר — גם attach() (הדמויות משותפות לכל המקומות: מי שנכנסים אליו לוקח אותן אליו) ו-detach() ביציאה.
// הקדמה: שולחת ל-Worker את הדמויות הראשונות כבר בתחילת הבנייה, בזמן שהחוט הראשי בונה את המבנה (peopleSteps לוקח מכאן)
export function primePeople(S, { quality = 'high', pool = POOL, eager = 6 } = {}) {
  if (!S || S.sync || (LIB && !LIB.geoJob)) return;
  const want = pool[quality === 'low' ? 'low' : 'high'], list = [];
  for (const role of Object.keys(want)) for (let i = 0; i < want[role]; i++) if (!(CACHE || []).some((c) => c.role === role && c.i === i)) list.push({ role, i });
  list.sort((a, b) => a.i - b.i);
  for (const t of list.slice(0, eager)) { const k = t.role + t.i; if (!GEOS.has(k)) { const p = S.job('npc.all', { look: lookFor(t.role, t.i), lods: [0, 1] }); p.catch(() => {}); GEOS.set(k, p); } }
}
export function* peopleSteps(S, group, spots, { quality = 'high', layer = 0, pool = POOL, workerRole = 'staff', makeProp = null, spotActive = null, onArch = null, batch = null, eager = 6 } = {}) {
  if (!LIB) {
    const [b, a] = yield Promise.all([import('../../../player/npc/build.js'), import('../../../player/npc/anim.js')]);
    LIB = { buildNpcSteps: b.buildNpcSteps || null, geoJob: typeof b.buildNpcGeometry === 'function', buildNpc: b.buildNpc, createNpcAnim: a.createNpcAnim };
  }
  const want = pool[quality === 'low' ? 'low' : 'high'];
  if (!CACHE) CACHE = [];
  // השלמת המאגר עד הגודל הדרוש (נשמר בין כניסות)
  const todo = [];
  for (const role of Object.keys(want)) for (let i = 0; i < want[role]; i++) if (!CACHE.some((c) => c.role === role && c.i === i)) todo.push({ role, i, look: lookFor(role, i) });
  todo.sort((a, b) => a.i - b.i); // אחד מכל תפקיד קודם
  // הרשתות ב-Worker — רק אם המחולל יודע לבנות אותן לבד (מחולל שמצייר גם פנים בקנבס — דמות שלמה בצעד)
  if (S && !S.sync && LIB.geoJob) for (const t of todo) {
    const k = t.role + t.i;
    if (!GEOS.has(k)) { const p = S.job('npc.all', { look: t.look, lods: [0, 1] }); GEOS.set(k, p); p.catch(() => GEOS.delete(k)); }
    t.geos = GEOS.get(k);
  }
  function* make(t, all) { // all — { geos, facePx } מה-Worker
    let c = CACHE.find((q) => q.role === t.role && q.i === t.i); // מקום אחר שנבנה במקביל כבר הוסיף אותה
    if (c) return c;
    // מחולל עם צעדים (player/npc/build.js · buildNpcSteps) — דמות אחת מתחלקת לעשרות צעדים קצרים
    const b = LIB.buildNpcSteps ? yield* LIB.buildNpcSteps(t.look, { lods: [0, 1], ...all }) : LIB.buildNpc(t.look, { lods: [0, 1], ...all });
    if ((c = CACHE.find((q) => q.role === t.role && q.i === t.i))) { b.dispose(); return c; } // נבנתה בינתיים בשביל מקום אחר
    const anim = LIB.createNpcAnim(b, { seed: 77 + t.i * 13 + t.role.length, posture: t.look.anim.posture, energy: t.look.anim.energy, gesture: t.look.anim.gesture });
    // קריאת ציור אחת לדמות: הדמות עצמה כבר חומר אחד (player/human_mat.js)
    if (!b.single) for (const m of b.lods) { m.geometry.clearGroups(); m.material = peopleMat(); }
    const holder = new THREE.Group();
    holder.name = 'terminal-person-' + t.role + t.i;
    holder.add(b.root);
    CACHE.push(c = { role: t.role, i: t.i, b, anim, holder, look: t.look });
    GEOS.delete(t.role + t.i);
    return c;
  }
  // כמה דמויות מוכנות כבר בכניסה (eager); השאר מצטרפות אחריה, אחת־אחת, רחוק מהעין או מאחורי הגב
  const first = S && !S.sync && S.after ? todo.splice(0, eager) : todo.splice(0);
  for (const t of first) { const geos = t.geos ? yield t.geos : null; yield* make(t, geos); yield; }
  const people = CACHE.filter((c) => c.i < (want[c.role] || 0)).sort((a, b) => a.i - b.i);
  let attached = false;
  function reset(p) {
    p.spot = null; p.state = 'stand'; p.holder.visible = false; p.lodShown = -1; p.walk = null; p.route = null; p.age = 0; p.tick = p.i; p.acc = 0; p.y = 0; p.lv = 0; p.wait = 0; p.hidden = false; p.late = false;
    if (p.props) for (const k of Object.keys(p.props)) { p.holder.remove(p.props[k]); } p.props = {};
    p.anim.set('stand');
    group.add(p.holder);
    p.holder.traverse((o) => { o.layers.set(layer); if (o.isSkinnedMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } });
  }
  // לכאן: הדמויות משותפות לכל המקומות. גם מי שנבנה בינתיים בשביל מקום אחר
  function attach() {
    attached = true;
    for (const c of CACHE) if (c.i < (want[c.role] || 0) && !people.includes(c)) people.push(c);
    for (const p of people) reset(p);
  }
  if (todo.length) S.after(function* () {
    for (const t of todo) {
      const geos = t.geos ? yield t.geos : null;
      const p = yield* make(t, geos);
      yield;
      if (attached && !people.includes(p)) { people.push(p); reset(p); p.late = true; }
      yield;
    }
  });
  attach();
  yield;
  // הנקודות לפי סוג התפקיד
  const free = spots.map((s, k) => ({ ...s, id: k, taken: null, lv: s.lv || 0, y: s.y || 0, role: s.role || (GUARD_TAGS[s.tag] && s.kind === 'worker' ? 'guard' : (s.kind === 'worker' ? workerRole : ROLE_OF[s.kind])) }));
  let plv = 0;   // המפלס של השחקן
  // חפץ ביד: kind (suitcase | trolley | sign | null), color, sign
  function setProp(p, kind, color, signIdx) {
    for (const k of Object.keys(p.props)) p.props[k].visible = false;
    if (!kind || !makeProp) return;
    if (Array.isArray(kind)) { for (const k of kind) addProp(p, k, color, signIdx); return; }
    addProp(p, kind, color, signIdx);
  }
  function addProp(p, kind, color, signIdx) {
    if (!kind || kind === 'none') return;
    const key = kind + (kind === 'sign' ? signIdx : '');
    let m = p.props[key];
    if (!m) { m = makeProp(kind, color, signIdx); if (!m) return; m.traverse((o) => o.layers.set(layer)); p.holder.add(m); p.props[key] = m; }
    if (m.userData.inst) { if (color && m.userData.tint) m.userData.color.set(color); } else if (color && (kind === 'suitcase' || kind === 'trolley' || kind === 'bagstand')) m.traverse((o) => { if (o.isMesh && o.material && o.material.color) o.material.color.set(color); });
    m.visible = true;
  }
  let tAssign = 0, tG = 0, fx = 0, fz = 1, also = null;
  const shown = (p) => p.holder.visible || p.culled;
  // תנועות קטנות: מביט בשעון, חושב, מהנהן; שומר הבידוק מנופף "הבא בתור"; עובד מגיש ורושם
  const IDLE = { pax: ['watch', 'think', 'nod', 'shrug', 'count'], staff: ['give', 'nod', 'work', 'open'], guard: ['nod', 'think'], kid: ['nod', 'open', 'shrug'] };
  function acts(p, dt) {
    if (p.act === 'read') { if ((p.actT -= dt) <= 0) { p.actT = 20; p.anim.gesture('hold', 21); p.anim.setLook(0, -0.34); } return; }
    if (p.state === 'walk' || (p.actT -= dt) > 0) return;
    const s = p.spot, k = s && s.act; if (k) { p.anim.gesture(k, 2.2); p.actT = 4.6; return; }
    const L = IDLE[p.role]; if (!L) { p.actT = 9; return; }
    p.n = (p.n || 0) + 1; p.anim.gesture(L[(p.n * 3 + p.i) % L.length], 1.8); p.anim.setLook((((p.n * 53 + p.i * 17) % 20) / 10 - 1) * 0.8, 0); p.actT = 4 + ((p.n * 29 + p.i * 13) % 70) / 10;
  }
  const STEP = 1 / 60;

  function placeOn(p, s) {
    if (p.spot) p.spot.taken = null;
    p.spot = s; s.taken = p;
    p.route = null; p.wait = 0;
    const sitK = s.kind === 'sit' || s.kind === 'crewsit' || s.kind === 'staffsit';
    const st = sitK ? 'sit' : (s.kind === 'walk' || s.kind === 'route') ? 'walk' : 'stand';
    p.x = s.x; p.z = s.z; p.yaw = s.yaw || 0; p.y = s.y || 0; p.lv = s.lv || 0;
    if (s.kind === 'route') { p.route = { path: s.path, i: 1, sp: s.sp || 1.05 + (p.i % 4) * 0.08, loop: true, pause: 0 }; p.x = s.path[0][0]; p.z = s.path[0][1]; }
    p.act = null; p.actT = 1 + ((s.id * 37) % 50) / 10; p.anim.gesture(null); p.anim.setLook(0, 0);
    const hx = ((s.id * 7919) % 97) / 97, pax = s.role === 'pax' && !s.carry; let carry = s.carry || (s.kind === 'route' ? (p.i % 3 === 0 ? 'trolley' : 'suitcase') : null);
    // לכל נוסע משהו משלו: מזוודה ליד הרגל, טלפון, עיתון או ספר; בתור — לא עומדים כמו חיילים
    if (pax && s.kind === 'queue') { carry = hx < 0.5 ? ['bagstand'] : hx < 0.66 ? ['phone'] : null; p.yaw += (hx - 0.5) * 1.1; p.x += (((s.id * 31) % 17) / 17 - 0.5) * 0.34; }
    else if (pax && s.kind === 'stand') carry = hx < 0.6 ? ['bagstand', hx < 0.3 ? 'phone' : null] : hx < 0.8 ? ['phone'] : null;
    else if (pax && s.kind === 'sit' && s.tag !== 'prayer' && !s.table) carry = hx < 0.24 ? ['paper'] : hx < 0.42 ? ['book'] : hx < 0.72 ? ['phonesit'] : null;
    else if (pax && s.kind === 'walk') carry = hx < 0.7 ? 'suitcase' : null;
    if (Array.isArray(carry) && carry.some((k) => k === 'paper' || k === 'book' || k === 'phone' || k === 'phonesit')) p.act = 'read';
    setProp(p, carry, s.color || ['#c2333a', '#2f7fbf', '#2e9e3e', '#e8b92b', '#7a4f9e', '#d9822b', '#3b3f46', '#1f8a8a'][(p.i + s.id) % 8], s.sign);
    const span = s.span || 28;
    p.walk = s.kind === 'walk' ? { x0: s.x - span, x1: s.x + span, dir: Math.cos(p.yaw) >= 0 ? 1 : -1, sp: s.sp || (s.id % 4 === 1 ? 2.3 : 1.15 + (p.i % 3) * 0.12), fam: s.fam || 0, off: s.off || 0 } : null; // אחד מארבעה ממהר
    if (p.walk) p.yaw = p.walk.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const turned = st !== p.state; if (turned) { p.state = st; p.anim.set(st); }
    if (st === 'sit' || turned) for (let k = 0; k < 40; k++) p.anim.update(turned ? 0.05 : STEP); // מי שישב ועבר לעמוד — קם לגמרי לפני שרואים אותו
    if (st === 'walk') p.anim.setWalk(p.walk ? p.walk.sp : p.route.sp);
    p.holder.visible = true;
    p.age = 0;
  }
  // שיבוץ: לכל סוג — הנקודות הקרובות ביותר; דמות עוברת רק אם הנקודה שלה רחוקה או מאחורי המצלמה
  function assign(px, pz, fwdX, fwdZ, force) {
    for (const role of Object.keys(want)) {
      const mine = people.filter((p) => p.role === role);
      const cands = free.filter((s) => s.role === role && (!spotActive || spotActive(s)));   // spotActive — למשל רק סרטים שיש עליהם מזוודות
      for (const s of cands) s.d = Math.hypot(s.x - px, s.z - pz) + (s.lv !== plv ? LV_FAR : 0);
      cands.sort((a, b) => a.d - b.d);
      const keep = new Set(cands.slice(0, mine.length + 6));
      const open = cands.slice(0, mine.length + 2).filter((s) => !s.taken);
      for (const p of mine) {
        if (p.route && !p.spot) continue;                 // הולך עם המזוודה ליציאה — לא מזיזים
        if (p.spot && keep.has(p.spot) && !force) continue;
        if (!open.length) break;
        if (p.spot && !force) {
          // לא מזיזים מול העיניים: רק אם רחוקה (> 30 מ') או מאחור
          const dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz);
          const front = (dx * fwdX + dz * fwdZ) / Math.max(1e-3, d);
          if (p.lv === plv && d < 30 && front > -0.2) continue;
        }
        let at = 0;
        if (p.late && !force) { // הצטרף אחרי הכניסה: לא "קופץ" מול העיניים
          at = open.findIndex((s) => { const dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz); return s.lv !== plv || d > 18 || (dx * fwdX + dz * fwdZ) / Math.max(1e-3, d) < -0.2; });
          if (at < 0) continue;
          p.late = false;
        }
        placeOn(p, open.splice(at, 1)[0]);
      }
    }
  }

  return {
    people, attach, also(f) { also = f; },
    geometries: () => people.flatMap((p) => p.b.lods),
    // px, pz — מיקום השחקן (מקומי); fwd — כיוון המבט
    update(dt, px, pz, fwdX, fwdZ, lv = 0) {
      if (lv !== plv) { plv = lv; tAssign = 0; }
      tAssign -= dt; tG += dt; fx = fwdX; fz = fwdZ;
      if (tAssign <= 0) { assign(px, pz, fwdX, fwdZ, false); tAssign = 0.7; }
      for (const p of people) {
        if (!p.spot && !p.route) continue;
        p.age += dt;
        if (p.spot && p.spot.kind === 'bagwait') p.wait += dt;
        if (p.route) {
          const R = p.route;
          if (R.wait > 0) { R.wait -= dt; if (R.wait <= 0) { p.state = 'walk'; p.anim.set('walk'); p.anim.setWalk(R.sp); } }
          else if (R.pause > 0) { R.pause -= dt; if (R.pause <= 0) { p.x = R.path[0][0]; p.z = R.path[0][1]; R.i = 1; p.hidden = false; } }
          else {
            const [tx, tz] = R.path[R.i];
            const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), st = R.sp * dt, a = p.spot && p.spot.arch;
            if (a != null && onArch && p.z < 24.5 && p.z + (d ? dz / d * st : 0) >= 24.5) onArch(a);
            if (d <= st) {
              p.x = tx; p.z = tz; R.i++;
              if (R.i >= R.path.length) {
                if (R.loop) { R.pause = 3 + (p.i % 5); p.hidden = true; }
                else { p.route = null; p.hidden = false; setProp(p, null); p.holder.visible = false; p.spot = null; continue; }
              }
            } else { p.x += dx / d * st; p.z += dz / d * st; p.yaw = Math.atan2(dx, -dz); }
          }
        } else if (p.walk) {
          const w = p.walk;
          if (w.fam) { // הולכים יחד (אבא וילד, צוות הטיסה): אותו שעון לכולם
            const S = w.x1 - w.x0, q = ((tG * w.sp + w.fam * 17) % (2 * S) + 2 * S) % (2 * S), dir = q < S ? 1 : -1; p.x = w.x0 + (q < S ? q : 2 * S - q) + dir * w.off; p.yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          } else p.x += w.dir * w.sp * dt;
          if (!w.fam && (p.x > w.x1 || p.x < w.x0)) { w.dir = -w.dir; p.x = Math.max(w.x0, Math.min(w.x1, p.x)); p.yaw = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
        }
        const d = Math.hypot(p.x - px, p.z - pz);
        p.d = d;
        // אנימציה: קרוב — כל צעד; רחוק (מעל 13 מ') — כל צעד שני (עם dt כפול); מעבר ל-60 מ' — בלי
        p.acc = (p.acc || 0) + dt;
        p.fresh = false;
        if (d < 11) acts(p, dt);
        if (d < 60 && (d < 13 || (++p.tick & 1) === 0)) { p.anim.update(p.acc); p.acc = 0; p.fresh = true; }
      }
    },
    // cam — המצלמה (מקומי), hero — השחקן: מי שעומד צמוד לעדשה, או בדיוק בינה לבין יוסף, לא מצויר
    frame(cam = null, hero = null) {
      if (batch) batch.begin();
      for (const p of people) {
        const h = p.holder;
        if ((!p.spot && !p.route) || p.hidden) { h.visible = false; continue; }
        let vis = p.d < 70 && p.lv === plv;
        if (vis && cam && p.d < 5) {
          const dx = p.x - cam.x, dz = p.z - cam.z, hx = hero.x - cam.x, hz = hero.z - cam.z, L2 = hx * hx + hz * hz || 1, u = (dx * hx + dz * hz) / L2, m = p.nearCam ? 0.12 : 0;
          p.nearCam = dx * dx + dz * dz < (0.95 + m) ** 2 || (u > 0 && u < 0.8 && Math.abs(dx * hz - dz * hx) / Math.sqrt(L2) < 0.42 + m);
          if (p.nearCam) vis = false;
        } else p.nearCam = false;
        // מחוץ לזווית הראייה (או מאחורי המצלמה) — לא מצויר: כל דמות היא קריאת ציור
        const ox = p.x - (cam || hero || p).x, oz = p.z - (cam || hero || p).z, od = Math.hypot(ox, oz);
        p.culled = vis && p.drawn > 1 && !!hero && od > 2.2 && ox * fx + oz * fz < od * 0.34 - 1.4;
        h.visible = vis && !p.culled;
        if (!h.visible) continue;
        p.drawn = (p.drawn || 0) + 1; // פעם אחת תמיד: הרשת עולה לכרטיס עכשיו, ולא כשהדמות נכנסת לתמונה
        const lod = p.d < 9 ? 0 : 1;
        if (lod !== p.lodShown) { p.b.setLod(lod); p.lodShown = lod; }
        const near = p.d < 20;   // מרחוק החפץ שביד לא נראה — ולא מצויר
        h.position.set(p.x, p.y, p.z);
        h.rotation.y = -p.yaw;
        if (batch && near) for (const k in p.props) { const m = p.props[k]; if (m.visible && m.userData.inst) { h.updateMatrix(); batch.add(m, h.matrix); } }
        if (p.d < 60 && (p.fresh || p.lodShown === 0)) p.anim.apply();
      }
      if (also) also(); if (batch) batch.end();   // also — הקהל של השערים (crowd.js): המזוודות שלו באותה קריאת ציור
    },
    place: (px, pz, lv = 0) => { plv = lv; assign(px, pz, 0, 1, true); },
    // מי שמחכה ליד הסרט ומוכן לקחת מזוודה (מחכה לפחות 6 שנ'): { p, x, z (נקודת ההושטה — 1.2 מ' לכיוון הסרט), belt }
    takers(maxCarry = 3) {
      const out = [];
      if (people.filter((p) => p.route && !p.spot).length >= maxCarry) return out;   // לא כולם יוצאים בבת אחת
      for (const p of people) {
        const s = p.spot;
        if (!s || s.kind !== 'bagwait' || p.wait < 10 + (p.i % 5) * 3 || !shown(p)) continue;
        out.push({ p, x: s.x + Math.sin(s.yaw) * 1.2, z: s.z - Math.cos(s.yaw) * 1.2, belt: s.belt, ready: true });
      }
      return out;
    },
    // הנוסע לקח מזוודה: משחרר את הנקודה, מחזיק את המזוודה, והולך במסלול (path) עד היציאה
    takeBag(p, color, path) {
      if (!p || !p.spot) return false;
      const s = p.spot; s.taken = null; p.spot = null;
      setProp(p, 'suitcase', color);
      p.route = { path: [[p.x, p.z], ...path], i: 1, sp: 1.15, loop: false, pause: 0, wait: 1.1 };   // קודם מרים אותה, ואז הולך
      p.act = null; p.anim.setLook(0, 0); p.anim.gesture('lift', 1.4);
      p.taken = (p.taken || 0) + 1;
      return true;
    },
    count: () => ({ total: people.length, shown: people.filter((p) => (p.spot || p.route) && shown(p)).length, sitting: people.filter((p) => p.spot && p.state === 'sit').length, queue: people.filter((p) => p.spot && p.spot.kind === 'queue').length, workers: people.filter((p) => p.spot && p.spot.kind === 'worker').length,
      bagwait: people.filter((p) => p.spot && p.spot.kind === 'bagwait' && shown(p)).length, greeters: people.filter((p) => p.spot && /greet/.test(p.spot.kind) && shown(p)).length, walking: people.filter((p) => p.route && shown(p)).length, carrying: people.filter((p) => p.route && !p.spot && shown(p)).length, tookBags: people.reduce((a, p) => a + (p.taken || 0), 0) }),
    detach() { attached = false; for (const p of people) { group.remove(p.holder); if (p.spot) p.spot.taken = null; p.spot = null; p.route = null; p.hidden = false; } },
  };
}
