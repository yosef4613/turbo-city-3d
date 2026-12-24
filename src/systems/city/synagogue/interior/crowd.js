// בית הכנסת מבפנים — המתפללים: גברים, בחורים וילדים (בנים) בלבד. הקהל — מערכת הולכי הרגל (peds/mesh.js: דמות אחת עם שלד
// בשיידר, כובע/כיפה/זקן/חליפה) ב-InstancedMesh; טליתות, שטריימלים (בשבת) וכובעים לדמויות המפורטות — עוד InstancedMesh לכל אחד.
// 6–8 דמויות מפורטות (player/npc) במקומות הקרובים למסלול של השחקן. נדנוד קל, לכל אחד בקצב שלו. עזרת הנשים — ריקה.
import * as THREE from 'three';
import { makePedMeshes, pedBody, putPed, PED_ATTRS as ATTR, F } from '../../../peds/mesh.js';
import { Geo } from './geom.js';
import { DIM } from '../../../player/character.js';
import { BIMA } from './plan.js';

const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const SKIN = ['#d6a688', '#c99673', '#e0b494', '#b98462', '#d8a988', '#c08a66'].map(col), WHITE = col('#ece9e1'), DARK = ['#17181c', '#1b1c22', '#15161a', '#202128'].map(col), BLUE = ['#dfe6ee', '#e9e4d8', '#c9d7e6'].map(col), KID = ['#24304a', '#3a3f4a', '#2f3b34', '#4a2f2c'].map(col);
function rng(s) { return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let LIB = null, DET = null;

// טלית: יריעה על הכתפיים והגב, שני קצוות מלפנים, פסים כהים ופתילים בפינות. מרחב הדמות: פנים ‎+z, גובה 1.75
function tallitGeo() {
  const G = new Geo(600), TAU = Math.PI * 2;
  // חתך במבט על: מהקצה הימני מלפנים, סביב הגב, אל הקצה השמאלי; לגובה — מהכתף (1.5) עד הברך האחורית
  const ring = (v) => { const y = v < 0.12 ? 1.56 - v * 0.9 : 1.452 - (v - 0.12) * 0.98, rx = v < 0.12 ? 0.085 + v * 1.85 : 0.302 + (v - 0.12) * 0.035, rz = v < 0.12 ? 0.085 + v * 0.75 : 0.175 + (v - 0.12) * 0.09; return [y, rx, rz]; };
  const f = (u, v) => { const a = (0.055 + u * 0.89) * TAU + Math.PI / 2, [y, rx, rz] = ring(v), w = 1 + 0.045 * Math.sin(u * 38) * v; return [Math.cos(a) * rx * w, y, Math.sin(a) * rz * w - 0.01]; };
  const NV = 8; // שורות — כל שורה צבע (פסים כהים ליד השוליים)
  for (let j = 0; j < NV; j++) { const v0 = [0, 0.12, 0.4, 0.66, 0.73, 0.78, 0.85, 0.9][j], v1 = [0.12, 0.4, 0.66, 0.73, 0.78, 0.85, 0.9, 1][j], dark = j === 3 || j === 5; G.mat(dark ? '#20222a' : '#efece4'); G.surf(7, 1, (u, v) => f(u, v0 + (v1 - v0) * v), { flip: false, ao: (u) => 0.82 + 0.18 * Math.sin(u * 38 + 1.5) }); }
  G.mat('#efece4'); for (const s of [0.01, 0.99]) { const p = f(s, 1); G.box(p[0] - 0.012, p[1] - 0.2, p[2] - 0.012, p[0] + 0.012, p[1], p[2] + 0.012, 't'); }
  return finish(G);
}
function hatGeo(kind) { // 0 — כובע שוליים, 1 — שטריימל; הראש במרכז 0, תחתית הכובע ב-0
  const G = new Geo(300);
  if (kind) { G.mat('#2b170c'); G.lathe(0, 0, [[0.1, 0.0, 0.6], [0.176, 0.018, 0.8], [0.185, 0.09], [0.12, 0.128, 0.7]], 9); G.mat('#111114'); G.lathe(0, 0, [[0.115, 0.1, 0.7], [0.08, 0.165], [0, 0.182]], 6); } else { G.mat('#101014'); G.lathe(0, 0, [[0.09, 0, 0.6], [0.19, 0.004], [0.198, 0.016], [0.19, 0.02], [0.112, 0.016, 0.7], [0.108, 0.115], [0.095, 0.138], [0.05, 0.13], [0, 0.125]], 14); }
  return finish(G);
}
function finish(G) { // Geo → גאומטריה רגילה עם צבע לינארי (לחומר למברט)
  const g = new THREE.BufferGeometry(), n = G.n, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = G.col[i * 4 + k] / 255; c[i * 3 + k] = v * v * G.col[i * 4 + 3] / 255; }
  g.setAttribute('position', new THREE.BufferAttribute(G.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(G.nor.slice(0, n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(G.idx);
  return g;
}

async function loadPeople() { // ספריית הדמויות — פעם אחת
  if (!LIB) { const [b, a] = await Promise.all([import('../../../player/npc/build.js'), import('../../../player/npc/anim.js')]); LIB = { buildNpc: b.buildNpc, createNpcAnim: a.createNpcAnim }; }
}
/** generator (core/interior_loader.js: yield — נשימה או הבטחה). opts: job — S.job (הרשתות של הדמויות ב-Worker), { layer, level (0..1), shabbat, tod, low, seats, stands } */
export function* createCrowd(group, o) {
  const R = rng(4177 + Math.floor(o.tod) * 31 + (o.shabbat ? 7 : 0)), max = 140, want = Math.max(2, Math.round(max * o.level));
  const morning = (o.tod > 5.5 && o.tod < 11.3), tallits = morning ? 0.62 : 0, full = o.level > 0.6;
  // ---------- בחירת המקומות ----------
  const spots = [], take = (s, x) => spots.push({ ...s, ...x });
  const study = o.seats.filter((s) => s.study), pews = o.seats.filter((s) => !s.study), used = new Set();
  const lead = o.stands.find((s) => s.lead); if (full) take(lead, { role: 'man', tallit: 1, lead: 1 });
  if (full) for (const b of o.stands.filter((s) => s.bima)) take(b, { role: 'man', tallit: morning && R() < 0.8 });
  // סביב הבימה ומול הארון — רק בזמן תפילה
  if (full) for (const [k, n] of [['ring', 17], ['front', 34]]) for (const s of o.stands.filter((q) => q[k]).sort(() => R() - 0.5).slice(0, n)) take(s, { role: R() < 0.7 ? 'man' : R() < 0.8 ? 'bachur' : 'kid', tallit: R() < tallits });
  // זוגות לומדים: שני מושבים זה מול זה
  const pairs = Math.round((full ? 0.1 : 0.42) * want / 2);
  for (let i = 0, g = 0; i < pairs && g < 200; g++) { const a = study[Math.floor(R() * study.length)], ka = a.x + ',' + a.z; if (used.has(ka)) continue; const b = study.find((s) => s !== a && Math.abs(s.x - a.x) < 0.1 && Math.abs(s.z - a.z) < 1.9); if (!b || used.has(b.x + ',' + b.z)) continue; used.add(ka); used.add(b.x + ',' + b.z); take(a, { role: R() < 0.4 ? 'bachur' : 'man', lean: 1 }); take(b, { role: R() < 0.4 ? 'bachur' : 'man', lean: 1 }); i++; }
  const st = o.stands.filter((s) => !s.lead && !s.bima && !s.ring && !s.front).sort(() => R() - 0.5), ns = Math.round(want * (full ? 0.12 : 0.16));
  for (const s of st.slice(0, ns)) take(s, { role: R() < 0.75 ? 'man' : 'bachur', tallit: R() < tallits });
  // ספסלים: צפוף יותר מלפנים; אבות עם בנים
  const byRow = pews.slice().sort((a, b) => (b.z + R() * (full ? 26 : 44)) - (a.z + R() * (full ? 26 : 44)));
  for (const s of byRow) {
    if (spots.length >= want) break; const k = s.x + ',' + s.z; if (used.has(k)) continue; used.add(k);
    const dad = R() < 0.2, stand = full && R() < 0.42;
    take(s, { role: dad || R() < 0.72 ? 'man' : 'bachur', stand, tallit: R() < tallits });
    if (dad && spots.length < want) { const n = pews.find((q) => q.z === s.z && Math.abs(q.x - s.x) < 0.8 && !used.has(q.x + ',' + q.z)); if (n) { used.add(n.x + ',' + n.z); take(n, { role: 'kid', stand }); } }
  }
  // ---------- הדמויות המפורטות ----------
  yield loadPeople();
  if (!DET) DET = [];
  const nDet = Math.min(o.low ? 5 : 8, Math.max(1, Math.floor(want / 4)));
  for (const q of spots) if (q.role === 'kid') q.tallit = false;
  const mat = DET.mat || (DET.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 })); mat.fog = false; mat.name = 'synagogue-people';
  // הקרובים ביותר למסלול (המעבר המרכזי); עדיפות לעומדים ולקצות הספסלים
  const near = spots.filter((s) => !s.study || Math.abs(s.x) < 14).map((s) => ({ s, d: Math.abs(Math.abs(s.x) - 2.6) + Math.max(0, s.z - 34) * 0.25 + (s.stand || s.yaw !== undefined && !s.y ? 0 : 0.6) - (s.role === 'kid' ? 1.5 : 0) + (s.lead ? -2 : 0) })).sort((a, b) => a.d - b.d).slice(0, nDet).map((q) => q.s);
  const det = [];
  for (let i = 0; i < near.length; i++) {
    const s = near[i], kid = s.role === 'kid', key = (kid ? 'k' : 'm' + (i % 8)) + (o.low ? 'L' : ''); let e = DET.find((d) => d.key === key && !det.some((q) => q.e === d));
    if (!e) {
      const r = rng(900 + i * 61 + (kid ? 5 : 0)), age = kid ? 9 : 24 + Math.floor(r() * 48), gray = age > 56, hc = gray ? '#b4afa6' : ['#2a201a', '#1c1613', '#4a3526', '#6a4a30'][Math.floor(r() * 4)];
      const look = { id: 'syn' + key + i, height: kid ? 1.32 : 1.7 + r() * 0.15, age, skin: ['#cf9f80', '#d8a988', '#c99673', '#e0b494'][Math.floor(r() * 4)], build: { width: 0.96 + r() * 0.14, belly: kid ? 0 : r() * 0.5, shoulders: 0.98 }, hair: { style: 'short', color: hc }, beard: { style: kid ? 'none' : age < 27 ? 'short' : 'full', color: hc }, glasses: !kid && r() < 0.45 ? { style: 'round', color: '#2a2a2a' } : null, face: { jaw: 1, nose: 'straight', cheeks: 0.45, wrinkles: Math.max(0, (age - 38) / 45) }, outfit: kid ? { top: 'vest', shirt: '#f4f2ec', main: '#1f2430', trousers: '#1f2430', trim: '#1f2430', shoes: '#141414' } : { top: 'suit', shirt: '#f6f5f0', main: ['#141519', '#17181d', '#1a1b21'][i % 3], trousers: '#141519', trim: '#141519', shoes: '#101010' }, accessories: ['kippah'] }, lods = o.low ? [1] : [0, 1];
      const all = o.job ? yield o.job('npc.all', { look, lods }) : null; yield; const b = LIB.buildNpc(look, { lods, ...all });
      if (b.single) { b.material.fog = false; } else for (const m of b.lods) { m.geometry.clearGroups(); m.material = mat; }
      const holder = new THREE.Group(); holder.name = 'synagogue-person'; holder.add(b.root);
      e = { key, b, holder, anim: LIB.createNpcAnim(b, { seed: 31 + i * 17, posture: gray ? 0.3 : 0.08, energy: 0.2, gesture: 'calm' }), kid }; DET.push(e);
    }
    s.det = e; e.b.setLod(o.low ? 0 : 1); group.add(e.holder); e.holder.traverse((q) => { q.layers.set(o.layer); if (q.isSkinnedMesh) { q.castShadow = q.receiveShadow = false; q.userData.shadow = false; } });
    const sit = s.y > 0.3 && !s.stand && !s.bima; yield; e.anim.set(sit ? 'sit' : 'stand'); if (e.b.setShade) e.b.setShade(sit ? 0 : 1); for (let k = 0; k < 24; k++) e.anim.update(1 / 24);
    det.push({ e, s, sit, ph: i * 1.7, lod: -1 }); yield;
  }
  // ---------- הקהל ----------
  yield;
  const men = spots.filter((s) => !s.det), P = makePedMeshes(Math.max(1, men.length), Math.max(1, men.length), 'synagogue-men');
  P.material.fog = false; P.near.receiveShadow = P.far.receiveShadow = false;
  P.material.name = 'synagogue-crowd'; P.material.userData.glow.value = 0.03;
  const hm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); hm.fog = false; hm.name = 'synagogue-cloth'; hm.emissive.setRGB(0, 0, 0);
  yield; const tg = tallitGeo(), hg = hatGeo(0), sg = hatGeo(1);
  const nT = spots.filter((s) => s.tallit).length, T = new THREE.InstancedMesh(tg, hm, Math.max(1, nT)), H = new THREE.InstancedMesh(o.shabbat ? sg : hg, hm, spots.length + 1);
  T.name = 'synagogue-tallit'; H.name = 'synagogue-hats'; for (const m of [T, H]) { m.frustumCulled = false; m.userData.shadow = false; m.castShadow = m.receiveShadow = false; }
  T.count = nT; H.count = 0;
  men.forEach((s, i) => {
    const r = rng(77 + i * 131), kid = s.role === 'kid', bach = s.role === 'bachur', gray = !bach && !kid && r() < 0.28;
    s.h = kid ? 1.12 + r() * 0.28 : 1.68 + r() * 0.16; s.ph = r() * 40; s.sp = 0.9 + r() * 0.9; s.am = kid ? 0.01 : (s.stand || !(s.y > 0.3) ? 0.05 : 0.028) + r() * 0.025; s.headY = (r() - 0.5) * 0.35;
    s.skin = SKIN[Math.floor(r() * 6)]; s.dark = DARK[Math.floor(r() * 4)]; s.shirt = kid && !o.shabbat ? BLUE[Math.floor(r() * 3)] : WHITE; s.hair = gray ? 0.85 : r() * 0.25;
    s.shtr = o.shabbat && !bach && !kid; const hat = !kid && !s.shtr && !s.tallitHead && (o.shabbat || r() < (bach ? 0.55 : 0.75));
    const sit = s.y > 0.3 && !s.stand && !s.bima, beard = !kid && (!bach || r() < 0.35); s.sit = sit;
    s.pants = kid ? KID[Math.floor(r() * 4)] : s.dark;
    // מעיל ארוך או חליפה למבוגרים; ילדים — חולצה בתוך המכנסיים, כיפה ופאות
    s.L = pedBody({ kind: kid ? 'kid' : bach ? 'bachur' : gray ? 'old' : 'man', h: s.h, shirt: s.shirt, pants: s.pants, skin: s.skin, hair: s.hair, coat: s.dark, acc: [0.006, 0.006, kid ? 0.05 : 0.008],
      flags: (kid || !hat && !s.shtr ? F.KIPPAH : 0) | (hat ? F.HAT : 0) | (beard ? F.BEARD | (!bach && r() < 0.6 ? F.LONG : 0) : 0) | (kid ? F.TUCK : !bach && r() < (sit ? 0.4 : 0.65) ? F.COAT : F.JACKET) | (r() < (kid ? 0.6 : 0.4) ? F.PEOT : 0) | (!kid && r() < 0.4 ? F.GLASSES : 0) });
  });
  for (const m of [P.near, P.far, T, H]) { m.layers.set(o.layer); group.add(m); }
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(), inv = new THREE.Matrix4();
  const nearD = o.low ? 11 : 24;
  const near16 = [], capN = o.low ? 9 : 40;
  let time = 0, pd = { x: 0, z: 0 }, lim = nearD;
  function pose(s, t, sway) { // מטריצת הדמות: עמידה — נדנוד מהקרסוליים; ישיבה — מהמותן
    const k = s.h / 1.75, sit = s.y > 0.3 && !s.stand && !s.bima, y = s.bima ? BIMA.y : sit ? s.y - s.L.hip * k : 0;
    E.set((s.lean ? 0.12 : 0.02) + Math.sin(t * s.sp + s.ph) * sway, s.yaw === Math.PI ? 0 : Math.PI - s.yaw, 0); Q.setFromEuler(E); V.set(s.x, y, s.z + (s.stand ? 0.24 : 0)); S.setScalar(k); return M.compose(V, Q, S);
  }
  return {
    total: spots.length, tallits: nT, detailed: det.length,
    occupied: () => spots, 
    update(dt, px, pz) { time += dt; P.material.userData.time.value = time; pd = { x: px, z: pz }; for (const d of det) { d.d = Math.hypot(d.s.x - px, d.s.z - pz); if (d.d < 45) d.e.anim.update(dt); } },
    // cam: { x, z, dx, dz } — המצלמה במרחב המקומי: מי שמאחוריה לא מצויר; המפורטים — רק הקרובים ביותר
    frame(cam = null) {
      let nn = 0, nf = 0, nt = 0, nh = 0; const g0 = P.near, g1 = P.far, cx = cam ? cam.x : pd.x, cz = cam ? cam.z : pd.z;
      for (const s of men) s.dd = Math.hypot(s.x - cx, s.z - cz);
      if (cam) { near16.length = 0; for (const s of men) if (s.dd < nearD) near16.push(s); near16.sort((a, b) => a.dd - b.dd); lim = near16.length > capN ? near16[capN].dd : nearD; }
      for (const s of men) {
        if (cam && s.dd > 2 && (s.x - cx) * cam.dx + (s.z - cz) * cam.dz < s.dd * 0.2) continue;
        pose(s, time, s.am); const nr = s.dd < lim, m = nr ? g0 : g1, i = nr ? nn++ : nf++, a = m.geometry.attributes;
        M.toArray(m.instanceMatrix.array, i * 16);
        putPed(a, i, s.L, 0, 0, s.sit ? 1 : 0, s.headY);
        if (s.tallit) M.toArray(T.instanceMatrix.array, nt++ * 16);
        if (s.shtr) { M2.makeTranslation(0, 1.73, -0.005).premultiply(M); M2.toArray(H.instanceMatrix.array, nh++ * 16); }
      }
      let full = o.low ? 0 : 3; det.sort((a, b) => (a.d || 0) - (b.d || 0)); // רמת פירוט מלאה — רק לקרוב ביותר
      for (const d of det) {
        const { e, s } = d, h = e.holder; h.visible = !cam || (s.x - cx) * cam.dx + (s.z - cz) * cam.dz > -1.5; if (!h.visible) continue; const k = Math.sin(time * 1.3 + d.ph) * 0.03;
        h.position.set(s.x, s.bima ? BIMA.y : 0, s.z + (s.stand ? 0.24 : d.sit ? (s.yaw === Math.PI ? -0.06 : 0.06) : 0)); h.rotation.set(d.sit ? 0 : k, -s.yaw, 0);
        const lod = d.d < 5 && full-- > 0 ? 0 : 1; if (lod !== d.lod) { e.b.setLod(o.low ? 0 : lod); d.lod = lod; } if (d.d < 45 || !d.done) { e.anim.apply(); d.done = 1; }
        h.updateMatrixWorld(true); inv.copy(group.matrixWorld).invert();
        if (!e.kid) { // כובע / שטריימל על הראש
          M.multiplyMatrices(inv, e.b.bones.head.matrixWorld); M2.makeTranslation(0, e.b.points.headTop[1] - 0.085 - DIM.headY, 0.004); M.multiply(M2); M.toArray(H.instanceMatrix.array, nh++ * 16);
        }
        if (s.tallit) { M.multiplyMatrices(inv, e.b.bones.chest.matrixWorld); M2.makeRotationY(Math.PI).setPosition(0, -DIM.chestY, 0); M.multiply(M2); M.toArray(T.instanceMatrix.array, nt++ * 16); }
      }
      g0.count = nn; g1.count = nf; T.count = nt; H.count = nh; T.visible = nt > 0; H.visible = nh > 0; g0.visible = nn > 0; g1.visible = nf > 0;
      for (const m of [g0, g1]) { m.instanceMatrix.needsUpdate = true; for (const q of ATTR) m.geometry.attributes[q].needsUpdate = true; } T.instanceMatrix.needsUpdate = H.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const d of det) group.remove(d.e.holder);
      for (const m of [P.near, P.far, T, H]) { group.remove(m); m.geometry.dispose(); m.dispose(); } hg.dispose(); sg.dispose(); P.material.dispose(); hm.dispose();
    },
  };
}
