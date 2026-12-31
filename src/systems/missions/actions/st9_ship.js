// m53 "מלון ששוחה" (פרק 9, מכונה 135): הקברניט מזמין את כולם, ואליקים נעלם באונייה עשר דקות לפני ההפלגה.
//   m53_hunt — הרציף · הכוס שבלובי וטיפות השוקו · רכבת העץ · המפית בחדר האוכל · הצופר מהגשר · ומרק, כשהאונייה כבר בים
// בלי כישלון: הזמן אוזל — הקברניט מחכה. צפירה לא נכונה — מנסים שוב, ואחרי שתי פעמים הקצב סלחן.
import * as THREE from 'three';
import { mat, box, cyl } from '../jobs/fx.js';
import { showMeter } from './ch34_kit.js';
import { tools, seen, crew, pic, dist, clamp, headingOf, glow } from './st9_kit.js';
import { inRoom } from './st9_room.js';
import * as SHIP from '../../city/rooms/cruise_sail_plan.js';
import { FL, LOOK } from '../../city/rooms/cruise_plan.js';

const QUAY = { x: 924, z: 2214 }, TIME = 300;
const CUP = [8.42, 16.0], TRAIN = [-9.75, 9.45], NAP = [8.45, 46.25], HORN = [-5.2, -30.9];
// שולחן 6 בחדר האוכל, ליד החלונות של הירכתיים (המידות מ-cruise_dining.js)
const SOUP = { x: 0, z: 46.9, n: 4, r: 1.22 }, chair = (i) => { const a = (i / SOUP.n) * Math.PI * 2; return { x: SOUP.x + Math.sin(a) * SOUP.r, z: SOUP.z - Math.cos(a) * SOUP.r, yaw: a + Math.PI, sit: true, seatH: 0.46 }; };
const PATTERN = [0, 1, 0]; // קצר, ארוך, קצר

function napkin(g, S) { // מה שאליקים צייר: הגה
  g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, S, S); g.strokeStyle = '#d9d2c0'; g.lineWidth = S * 0.006; for (const q of [0.33, 0.66]) { g.beginPath(); g.moveTo(S * q, 0); g.lineTo(S * q, S); g.moveTo(0, S * q); g.lineTo(S, S * q); g.stroke(); }
  g.strokeStyle = '#5a2f1c'; g.lineCap = 'round'; g.lineWidth = S * 0.02; const c = S / 2, w = (i) => 1 + Math.sin(i * 7.3) * 0.02;
  for (const r of [0.3, 0.1]) { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, R = S * r * w(i); g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * R, c + Math.sin(a) * R); } g.stroke(); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.1; g.beginPath(); g.moveTo(c + Math.cos(a) * S * 0.1, c + Math.sin(a) * S * 0.1); g.lineTo(c + Math.cos(a) * S * 0.39, c + Math.sin(a) * S * 0.39); g.stroke(); }
  g.fillStyle = 'rgba(110,60,30,.28)'; g.beginPath(); g.arc(S * 0.82, S * 0.8, S * 0.07, 0, 7); g.fill();
}

function huntStage(k) {
  const { E, st } = k, T = tools(k), H = inRoom(k, 'cruise'); let mode = 'quay', booted = false, C = null, P = null, left = TIME, t = 0, auto = 0, wrong = false, own = [], big = null;
  const horn = { i: 0, down: false, dt: 0, bad: 0, wait: 0, res: [] };
  const IN = ['cup', 'train', 'food', 'horn', 'soup'], say = (key, o) => { const g = (k.s.talk || {})[key]; if (g) H.talk(g.lines, o); else if (o && o.then) o.then(); };
  const go = (m) => { mode = m; st.phase = m; t = 0; k.dirty(); };
  const people = () => { if (k.N && k.N.companion) { const c = k.N.companion(); if (c && c.mode === 'with') { k.N.companion({ with: false }); k.onDispose(() => k.N.companion({ with: true })); } } k.npc('shimon', { x: QUAY.x - 1.6, z: QUAY.z - 2.3, h: Math.PI - 0.3 }, { keep: true }); k.npc('m53_captain', { x: QUAY.x + 0.7, z: QUAY.z - 2.7, h: Math.PI + 0.2 }, { look: LOOK }); };

  // ---------- בתוך האונייה: מה שאליקים השאיר ----------
  H.onEnter((R) => {
    R.hush = true;
    const put = (o, x, y, z, si, room) => { R.add(o, { x, y, z, storey: si, room }); own.push(o); return o; }, n = IN.indexOf(mode);
    const br = mat('#4a2716', { r: 0.6, m: 0 }), wh = mat('#f4f1ea', { r: 0.4, m: 0 }), rd = mat('#a8322a', { r: 0.5, m: 0 });
    { const g = new THREE.Group(); const c = cyl(0.045, 0.1, wh); c.position.y = 0.05; const s = cyl(0.046, 0.022, rd); s.position.y = 0.055; const q = cyl(0.038, 0.004, br); q.position.y = 0.1; const pl = cyl(0.085, 0.012, wh); pl.position.y = 0.004; g.add(c, s, q, pl); put(g, CUP[0], 0.45, CUP[1], 0); const f = glow(0xffffff, 0.3, 0.22); put(f, CUP[0], 0.68, CUP[1], 0); H.steam = f; }
    { // טיפות של שוקו: מהכוס, לאורך הלובי, אל חדר הילדים
      const W = [[8.0, 14.9], [5.2, 14.7], [2.2, 15.2], [-1.4, 15.3], [-4.6, 14.6], [-6.8, 13.4], [-7.2, 11.6], [-8.3, 10.7]], geo = new THREE.CircleGeometry(0.045, 10).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ color: 0x53291a, transparent: true, opacity: 0.85, depthWrite: false }), N = 34, I = new THREE.InstancedMesh(geo, m, N), M = new THREE.Matrix4();
      for (let i = 0; i < N; i++) { const q = (i / (N - 1)) * (W.length - 1), a = Math.min(W.length - 2, Math.floor(q)), f = q - a, s = 0.7 + ((i * 37) % 10) / 9; M.makeScale(s, 1, s); M.setPosition(W[a][0] + (W[a + 1][0] - W[a][0]) * f + Math.sin(i * 5.1) * 0.12, 0, W[a][1] + (W[a + 1][1] - W[a][1]) * f + Math.cos(i * 3.7) * 0.12); I.setMatrixAt(i, M); }
      I.frustumCulled = false; I.renderOrder = 2; put(I, 0, 0.026, 0, 0); k.onDispose(() => { geo.dispose(); m.dispose(); I.dispose(); });
    }
    { const g = new THREE.Group(), b = mat('#c98b4a', { r: 0.9, m: 0 }), w = mat('#f3e7c8', { r: 0.9, m: 0 }); for (const [y, m] of [[0.012, b], [0.03, w], [0.048, b]]) { const o = box(0.1, 0.018, 0.085, m); o.position.y = y; g.add(o); } g.rotation.y = 0.5; put(g, TRAIN[0] + 0.72, 0.57, TRAIN[1] + 0.42, 0, 'kids'); } // חצי סנדוויץ׳
    { const c = document.createElement('canvas'); c.width = c.height = 256; napkin(c.getContext('2d'), 256); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const g = new THREE.PlaneGeometry(0.3, 0.3).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ map: tx }); const o = new THREE.Mesh(g, m); o.rotation.y = 0.4; put(o, NAP[0], 0.785, NAP[1], 1, 'dining'); k.onDispose(() => { tx.dispose(); g.dispose(); m.dispose(); }); }
    H.act({ id: 'm53-cup', room: 'lobby', at: [CUP[0] - 0.7, CUP[1] - 0.2], r: 1.7, text: 'להסתכל על הכוס', when: () => mode === 'cup' && !k.busy(), run: () => { H.cam([7.3, 1.35, 14.8], [CUP[0], 0.5, CUP[1]], 38); say('cup', { shots: { 'm53.07': [[7.5, 1.05, 15.1], [CUP[0], 0.5, CUP[1]], 34] }, then: () => { go('train'); } }); } });
    H.act({ id: 'm53-train', room: 'kids', at: [TRAIN[0] + 1.3, TRAIN[1] + 0.5], r: 1.9, text: 'לשאול על הרכבת', when: () => mode === 'train' && !k.busy(), run: () => { R.sfx('trainHorn', { volume: 0.2 }); say('train', { who: { client: 'kid' }, then: () => go('food') }); } });
    H.act({ id: 'm53-nap', room: 'dining', at: [NAP[0] - 0.9, NAP[1] - 0.6], r: 1.7, text: 'להרים את המפית', when: () => mode === 'food' && !k.busy(), run: found });
    R.addPerson && (async () => {
      const kid = R.people.get('kid_train'); if (kid) H.P.set('kid', kid); const w = R.people.get('din_waiter'); if (w) H.P.set('waiter', w); const cap = R.people.get('br_captain'); if (cap) { H.P.set('captain', cap); R.people.place(cap, { x: -3.3, z: -29.7, yaw: -0.9 }, 'stand'); cap.hold = true; }
      const me = H.me(); for (const id of ['yoni', 'shimon']) { await H.person(id, { char: id, name: id === 'yoni' ? 'יוני' : 'ר׳ שמעון', at: { x: me.x - (id === 'yoni' ? 1.2 : 1.9), z: me.z + (id === 'yoni' ? 0.9 : -0.8), yaw: me.yaw }, storey: me.si }); H.follow(id); }
      await H.person('elyakim', { char: 'elyakim', name: 'אליקים', room: 'bridge', at: [HORN[0] + 0.55, HORN[1] + 0.75, 0.2] });
      if (n >= 3 && mode === 'horn') { /* נטען אחרי הגילוי */ }
    })();
  });
  function found() {
    big = document.createElement('canvas'); big.width = big.height = 560; napkin(big.getContext('2d'), 560); big.style.cssText = 'position:fixed;left:50%;top:44%;width:min(46vh,360px);height:min(46vh,360px);transform:translate(-50%,-50%) rotate(-3deg);z-index:31;border-radius:4px;box-shadow:0 18px 60px #000a;pointer-events:none'; document.body.appendChild(big);
    const off = () => { if (big) { big.remove(); big = null; } }; k.onDispose(off);
    say('napkin', { shots: { 'm53.10': 'hold', 'm53.11': 'hold' }, hold: true, then: () => { off(); blow([0.35, 1.5, 0.35], 0.3); k.after(3.6, () => say('horn', { then: () => { go('horn'); H.found = true; } })); } });
    H.cam([NAP[0] - 1.1, FL.prom + 1.7, NAP[1] - 1.1], [NAP[0], FL.prom + 0.8, NAP[1]], 40);
  }
  function blow(seq, vol) { let a = 0; for (const d of seq) { k.after(a, () => { const R = H.R; if (R) R.sfx('shipHorn', { volume: vol, d }); else k.sound('shipHorn'); }); a += d + 0.55; } }

  // ---------- הגשר ----------
  function bridge() {
    mode = 'meet'; const R = H.R; H.follow('yoni', false); H.follow('shimon', false); H.move(-2.7, -27.9, -0.6); H.put('shimon', { x: -4.1, z: -28.3, yaw: -0.2, storey: 3 }); H.put('yoni', { x: -1.6, z: -28.4, yaw: -0.7, storey: 3 }); H.put('elyakim', { x: HORN[0] + 0.75, z: HORN[1] + 0.85, yaw: 2.5, storey: 3 }); H.put('captain', { x: -3.1, z: -30.1, yaw: 3.0, storey: 3 }); void R;
    const y = FL.bridge; showMeter('sail', null);
    say('reveal', { who: { client: 'captain' }, shots: { 'm53.16': [[-2.2, y + 1.75, -26.8], [-4.4, y + 1.05, -30.6], 50] }, then: () => { P.color(); H.move(HORN[0] + 0.1, HORN[1] + 0.95, 0.1); H.put('elyakim', { x: HORN[0] + 1.05, z: HORN[1] + 0.8, yaw: -1.7, storey: 3 }); H.put('captain', { x: HORN[0] + 3.4, z: HORN[1] + 0.4, yaw: -1.4, storey: 3 }); H.put('shimon', { x: HORN[0] - 1.6, z: HORN[1] + 1.5, yaw: 1.0, storey: 3 }); H.put('yoni', { x: HORN[0] + 2.1, z: HORN[1] + 1.1, yaw: -1.4, storey: 3 }); go('pull'); } });
  }
  function pull(dt) {
    H.lock(true); const R = H.R, y = FL.bridge; H.cam([HORN[0] + 1.3, y + 1.85, HORN[1] + 4.1], [HORN[0] + 0.45, y + 1.15, HORN[1]], 48, 1e6);
    const F = !!E.actionDown() && t > 0.6 && !k.busy(), want = PATTERN[horn.i]; horn.wait -= dt;
    if (F && !horn.down && horn.wait <= 0) { horn.down = true; horn.dt = 0; R.sfx('shipHorn', { volume: 0.6, d: want ? 1.5 : 0.35 }); k.pose('pull'); }
    if (horn.down) { horn.dt += dt; if (!F) { horn.down = false; k.pose(null); horn.wait = 0.25; const long = horn.dt > 0.62; if (long === !!want || horn.bad >= 2) { horn.res[horn.i++] = 1; k.sound('ding'); } else { horn.bad++; horn.i = 0; horn.res = []; horn.wait = 0.9; k.sound('click'); } } }
    T.hint(['F'], horn.i < 3 ? (want ? 'להחזיק — צפירה ארוכה' : 'ללחוץ — צפירה קצרה') : 'יפה', 'קצר · ארוך · קצר');
    showMeter('sail', { label: PATTERN.map((q, i) => (i < horn.i ? '●' : i === horn.i && horn.down ? '◍' : '○') + (q ? ' ארוך' : ' קצר')).join('   '), k: horn.down ? clamp(horn.dt / (want ? 1.1 : 0.62)) : horn.i / 3, color: horn.down && !want && horn.dt > 0.62 ? '#d9534a' : '#5fbf7a', hint: horn.bad ? 'עוד פעם, מההתחלה' : '' });
    if (horn.i >= 3) { showMeter('sail', null); T.hint([], null); mode = 'sail'; k.after(1.6, () => T.blink(soup)); }
  }
  // ---------- מרק, והים ----------
  function soup() {
    const R = H.R; if (!R) { go('soup'); return; } H.cam(null); go('soup'); SHIP.aboard(true); SHIP.depart(14, 12); H.follow('yoni', false); H.follow('shimon', false);
    const me = chair(0); H.move(me.x, me.z, me.yaw, 1); R.sit(me); H.put('shimon', { ...chair(1), storey: 1 }); H.put('elyakim', { ...chair(2), seatH: 0.62, storey: 1 }); H.put('yoni', { ...chair(3), storey: 1 }); H.put('captain', { x: SOUP.x + 1.7, z: SOUP.z - 1.7, yaw: -2.3, storey: 1 });
    const wh = mat('#f4f1ea', { r: 0.4, m: 0 }), so = mat('#d08a2c', { r: 0.5, m: 0 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, g = new THREE.Group(), b = cyl(0.105, 0.05, wh), s = cyl(0.09, 0.006, so), f = glow(0xffffff, 0.28, 0.16); b.position.y = 0.025; s.position.y = 0.05; f.position.y = 0.2; g.add(b, s, f); R.add(g, { x: SOUP.x + Math.sin(a) * 0.6, y: 0.79, z: SOUP.z - Math.cos(a) * 0.6, storey: 1 }); own.push(g); }
    const y = FL.prom, wide = [[SOUP.x - 2.9, y + 1.75, SOUP.z - 3.1], [SOUP.x + 0.3, y + 1.05, SOUP.z + 0.4], 56]; H.lock(true); H.cam(...wide); k.cinema(true);
    k.after(1.6, () => say('end', { who: { client: 'captain' }, hold: true, shots: { 'm53.21': wide }, then: () => { H.cam([SOUP.x - 1.2, y + 1.6, SOUP.z - 0.4], [SOUP.x + 0.6, y + 1.35, SOUP.z + 9], 58); sailing(() => { k.after(5.5, () => T.blink(() => { H.cam(null); H.lock(false); k.cinema(false); showMeter('sail', null); H.exit(); mode = 'end'; })); }); } }));
    k.every(1, () => { if (mode === 'soup') k.alive(); });
  }

  // לא נפרדים לפני שהאונייה באמת זזה מהרציף (עד 25 שנ')
  function sailing(f) { let n = 0; const go1 = () => { if (SHIP.state() === 'tour' || ++n > 25) f(); else k.after(1, go1); }; go1(); }

  return {
    reopen: true,
    tick(dt) {
      t += dt; const p = E.pos();
      if (!booted) { booted = true; P = pic(k, 'm53'); const h = E.tod(); if (h < 17 || h > 21.5) { try { E.api('core').setTime(17.6); } catch { /* */ } } SHIP.berth(400, true); const d = st.stgData; if (d && IN[d.n]) { left = d.left ?? TIME; mode = IN[d.n]; st.phase = mode; auto = 1; H.found = d.n >= 3; } else C = crew(k); }
      if (mode !== 'soup' && mode !== 'sail') SHIP.berth(200, dist(p, QUAY) > 500);
      if (mode === 'quay') { if (dist(p, QUAY) < 90 && !k.get('shimon')) { k.npc('shimon', { x: QUAY.x - 1.6, z: QUAY.z - 2.3, h: Math.PI - 0.3 }, { keep: true }); k.npc('m53_captain', { x: QUAY.x + 0.7, z: QUAY.z - 2.7, h: Math.PI + 0.2 }, { look: LOOK }); }
        st.req = p.vid && dist(p, QUAY) < 26 ? { foot: true } : null;
        if (!p.vid && dist(p, QUAY) < 5.5 && !k.busy()) { mode = 'talk'; st.req = undefined; T.stand({ x: QUAY.x - 0.3, z: QUAY.z + 0.2, h: 0 }); people(); C.park('yoni', { x: QUAY.x + 1.9, z: QUAY.z - 0.6, h: -1.2 }); C.park('elyakim', { x: QUAY.x - 2.3, z: QUAY.z - 0.4, h: 1.1 }); const y = k.ground(QUAY.x, QUAY.z), wide = { x: QUAY.x + 3.6, y: y + 1.9, z: QUAY.z + 4.4, lx: QUAY.x - 1.2, ly: y + 1.3, lz: QUAY.z - 2.6, fov: 50 };
          k.dialogue(k.s.lines, { wide, alias: { client: 'm53_captain' }, onLine(id) { if (id === 'm53.04') C.hide('elyakim'); }, then() { C.hide(); go('cup'); auto = 1; } }); } }
      else if (IN.includes(mode) && !H.R) { // בחוץ: נכנסים (אחרי השיחה או אחרי טעינה — לבד; יצא באמצע — דרך הדלת)
        showMeter('sail', null); if (auto) { if (k.t > 0.5) { H.enter(); if (H.RM && H.RM.state() !== 'out') auto = 0; } } else if (H.RM && H.RM.state() === 'out' && !k.outN) { k.outN = 1; k.dirty(); } }
      if (H.R) {
        if (mode === 'cup' || mode === 'train' || mode === 'food' || (mode === 'horn' && H.found)) {
          left = Math.max(0, left - (k.busy() ? 0 : dt)); const s = Math.ceil(left); showMeter('sail', { label: left > 0 ? `מפליגים בעוד ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'הקברניט מחכה לכם', k: left / TIME, color: left < 60 ? '#e0b23a' : '#58a6d6', hint: 'מוצאים את אליקים' });
          if (left < TIME / 2 && !k.busy()) { if (!T.said('time')) { T.mark('time'); say('time'); } }
        }
        if (H.steam) H.steam.position.y = 0.66 + 0.05 * Math.sin(t * 1.6);
        if (mode === 'food' && H.room === 'dining' && !wrong && !k.busy()) { wrong = true; const w = H.get('waiter'); if (w) { const m = H.me(); w.hold = true; H.R.people.place(w, { x: m.x + 0.9, z: m.z + 1.5, yaw: 0, storey: 1 }, 'stand'); } say('wrong', { who: { client: 'waiter' }, then() { const q = H.get('waiter'); if (q) q.hold = false; } }); }
        if (mode === 'horn' && H.room === 'bridge' && !k.busy() && H.get('elyakim')) bridge();
        if (mode === 'pull') pull(dt); if (mode === 'soup' && !T.said('soup')) { T.mark('soup'); if (H.get('elyakim') && !H.R.st.seated) soup(); else if (!H.get('elyakim')) T._ = said0(); }
      }
      return mode === 'end' && !H.R ? 'done' : 'hold';
    },
    target() { if (mode === 'quay') return { x: QUAY.x, z: QUAY.z, radius: E.pos().vid ? 16 : 5, label: 'כוכב הים' }; if (!H.R && IN.includes(mode) && H.RM) { const d = H.RM.door('cruise'); return d ? { x: d.x, z: d.z, radius: 3, label: 'הדלת של האונייה' } : null; } return null; },
    objective: () => ({ quay: 'סע אל הרציף של "כוכב הים"', talk: 'הקברניט', cup: H.R ? 'אליקים נעלם. חפשו סימן שלו בלובי, ליד הספות' : 'עלו לאונייה', train: 'טיפות של שוקו על הרצפה. לאן הן מובילות?', food: 'חצי סנדוויץ׳ ליד הרכבת. הרעבים הולכים לחדר האוכל, קומה אחת למעלה', horn: 'על המפית יש הגה. עלו לגשר הפיקוד (מעלית)', meet: 'אליקים', pull: 'קצר, ארוך, קצר', sail: 'לא לבד', soup: 'מרק, והים' }[mode] || ''),
    help: () => ({ cup: 'כוס עומדת על השולחן הנמוך שליד הספות.', train: 'חדר הילדים בלובי, מהצד השני של המעלית. הטיפות מגיעות עד שולחן הרכבת.', food: 'במדרגות או במעלית לטיילת. חדר האוכל בירכתיים, והמפית על השולחן האחורי ליד החלון.', horn: 'המעלית: "גשר הפיקוד".' }[mode] || null),
    save: () => { const m = mode === 'meet' || mode === 'pull' ? 'horn' : mode === 'sail' ? 'soup' : mode, n = IN.indexOf(m); return n >= 0 ? { n, left: Math.round(left) } : null; },
    exit() { st.req = undefined; showMeter('sail', null); T.hint([], null); if (big) { big.remove(); big = null; } const R = H.R; if (R) { H.lock(false); for (const o of own) { try { R.remove(o); } catch { /* */ } } const c = R.people.get('br_captain'); if (c) c.hold = false; R.hush = false; if (mode !== 'end') H.exit(); } own = []; },
    debug: () => ({ mode, left: Math.round(left), room: H.room, si: H.si, i: horn.i, bad: horn.bad, ship: SHIP.state(), ppl: H.R ? ['yoni', 'shimon', 'elyakim'].filter((q) => H.get(q)).length : 0 }),
    H,
  };
  function said0() { k.after(0.5, () => { if (H.get('elyakim')) soup(); else said0(); }); return 0; }
}
void headingOf;
export const STAGES = { m53_hunt: seen(huntStage) };
