// m41.s1b "שניים מארבעה" (r9, מכונה 134): לפני ההעמסה יוסף מביא בעצמו שני דברים, לפי הבחירה שלו.
//   hay — חציר ושמיכות משער המשק · fish — דג מהטיילת, בחכה (מערכת הדיג האמיתית) · cups — ארגז הכוסות מהיאכטה במרינת הדקל, במנוף קטן · parcel — החבילה הנכונה מרכבת המשא
// כל אחד הוא מעשה אחר; אחריו נושאים את הדבר ביד אל הרכב. מה שהובא נכנס ל-ch8_gifts עם fetch, ומשם למסוע, למשאית ולכפר (st8_cargo.js: itemsFor).
// בלי כישלון ובלי ציוד: חכה נותן הדייג, ומי שבא בלי רכב מוצא טנדר. טעות — חוזרים ומנסים, ואחרי כמה פעמים זה נעשה קל.
import * as THREE from 'three';
import { clamp, dist, rel } from './ch56_kit.js';
import { batch, board, words, toTrunk, myCar } from './ch6_deed.js';
import { solid } from './ch56_lighthouse.js';
import { groundY, addFx, removeFx, LOOKS } from '../jobs/fx.js';
import { farmW, farmH } from '../../../shared/farm.js';
import { palmXZ, palmHeading } from '../../../shared/palm.js';
import { tools, lerp, seen } from './st7_kit.js';
import { makeGood } from './st8_goods.js';
import { YARD, giftsOf } from './st8_load.js';

const xz = (a, h) => ({ x: a[0], z: a[1], h }), MAR = (u, v) => palmXZ(-237 + u, v); // המרינה: u לאורך הגזע, v אל המים (city/island/resort.js)
const PU = -38, PV = 45.4, DOCK = 0.83; // המזח הצפוני של המרינה: המקום ליד היאכטה הראשונה, וגובה הקרשים
const L = (o) => ({ ...LOOKS.worker, outfit: { ...LOOKS.worker.outfit, ...o } });
const SITES = {
  hay: { menu: 'חציר ושמיכות מהמשק', to: 'סע אל שער המשק', label: 'שער המשק', drive: { ...xz(farmW(-7, 4)), r: 15 }, at: xz(farmW(-8.5, 9.6), farmH(0)), man: { r: 2.3, f: -0.5, look: { ...LOOKS.elder, outfit: { ...LOOKS.elder.outfit, main: '#3f6b46' } } } },
  fish: { menu: 'דג שתדוג בטיילת', to: 'סע אל חוף הטיילת', label: 'הדייג בחוף', drive: { x: 929, z: 1650, r: 16 }, at: { x: 881.5, z: 1650, h: -Math.PI / 2 }, man: { r: 2.6, f: 0.4, look: L({ main: '#2f6fa8', shirt: '#eceae2' }) } },
  cups: { menu: 'ארגז כוסות מיאכטה באי הדקל', to: 'סע אל מרינת הדקל', label: 'היאכטה במזח', drive: { ...xz(MAR(PU - 3, 9)), r: 17 }, at: xz(MAR(PU, PV - 3.4), palmHeading(0, 1)), man: { r: -0.75, f: 6.2, y: DOCK, h: Math.PI, look: { ...LOOKS.man, outfit: { ...LOOKS.man.outfit, shirt: '#ffffff', main: '#1d3e66', trousers: '#1d3e66' } } } },
  parcel: { menu: 'חבילה מרכבת המשא, בנמל', to: 'סע אל מסוף הרכבת בנמל', label: 'מסוף רכבת המשא', drive: { x: 1300, z: 3045, r: 15 }, at: { x: 1302.5, z: 3056, h: Math.PI }, man: { r: 4.1, f: -0.6, look: L({ main: '#d97a1e', shirt: '#f2efe6' }) } },
};
const KINDS = Object.keys(SITES), MAN = 'm41_giver', ID = 'm41:fetch', PICK = 'm41_pickup';
const TAGS = [['bad_cafe', 'קפה הנשר'], ['bad_tiger', 'כפר הנמר'], [null, 'כפר הנשר'], ['bad_bridge', 'כפר הגשר']], RIGHT = 2; // החבילות: מה כתוב, ומה אומרים על טעות

// ---------- מה שכבר על הטנדר: רואים אותו נוסע. מתנקה לבד כשהמשימה נגמרת, או כשהמסוע לוקח ----------
let BED = null;
export function bedOff() { if (!BED) return; removeFx(BED.fx); for (const g of BED.goods) g.userData.dispose(); BED = null; }
function bed(E, vid, kinds) {
  bedOff(); const V = E.api('vehicles'), v = V.get(vid); if (!v || v.type !== 'oldpickup') return; // ברכב רגיל זה בתא המטען
  const goods = kinds.map((kd, i) => { const g = makeGood(kd, 1); g.scale.setScalar(0.62); g.rotation.y = Math.PI / 2; g.position.set(0, 0.79, 1.05 + i * 0.72); return g; }), o = V.object3d(vid); if (!o) { for (const g of goods) g.userData.dispose(); return; }
  for (const g of goods) o.add(g); let t = 0;
  BED = { goods, fx: addFx({ frame(dt) { if ((t += dt) < 1) return; t = 0; const a = E.api('missions').active(), q = V.object3d(vid); if (!a || a.id !== 'm41' || !V.get(vid)) { bedOff(); return; } for (const g of goods) if (g.parent !== q) q.add(g); } }) };
}

function fetchStage(k) {
  const { E, M, V, st, P } = k, T = tools(k), c = {}; let mode = 'start', got = [], cur = null, open = false, wait = 0, set = null, S = null, H = null, held = null, n = 0, t = 0, man = null, trunk = null, car = null;
  const near = () => rel(YARD, 5.4, -3.2), go = (m) => { mode = m; t = 0; st.phase = cur ? m + '_' + cur : m; k.dirty(); };
  const F = () => { try { const f = E.api('fishing'); return f && typeof f.start === 'function' && f.engine && f.engine() ? f : null; } catch { return null; } };

  function boot() {
    const d = st.stgData; if (d) { got = (d.got || []).filter((x) => SITES[x]); cur = SITES[d.cur] && !got.includes(d.cur) ? d.cur : null; S = cur ? SITES[cur] : null; }
    pickup(); if (got.length) k.after(0.5, () => { const v = car && V.get(car); if (v) bed(E, car, got); });
    if (got.length >= 2) { finish(); return; } if (d) { T.mark('ask'); go(cur ? 'go' : 'pick'); wait = 0.6; return; }
    const at = dist(E.pos(), YARD) < 40 && !E.pos().vid; mode = 'talk'; st.phase = 'talk';
    const then = () => { go('pick'); wait = 0.3; }; if (!at) { T.say('ask', then); return; }
    T.stand({ ...near(), h: 0 }); T.mark('ask'); k.npc('yaakov', { ...rel(YARD, 2.9, -1.2), h: YARD.h + 1.2 }, { keep: true }); const a = rel(YARD, 11, -9), b = rel(YARD, 2.6, -2), y = groundY(E, YARD.x, YARD.z);
    k.dialogue(T.lines('ask'), { wide: { x: a.x, y: y + 2.6, z: a.z, lx: b.x, ly: y + 1.5, lz: b.z, fov: 48 }, then });
  }
  function pickup() { // הטנדר של הנמל: עומד בשולי הדרך לשוק, למי שרוצה. אפשר גם ברכב שלנו
    car = M.vehicles[PICK]; if (car && V.get(car)) return; const p = E.pos(), home = dist(p, YARD) < 150; if (!home && p.vid) { car = null; return; }
    const s = E.shoulder(home ? { x: YARD.x + 13, z: YARD.z + 15 } : { x: p.x + 8, z: p.z }, 0.3); if (!s) return; car = E.spawnNpc(M, PICK, { x: s.x, z: s.z, heading: s.heading }, { driver: 'none', type: 'oldpickup', color: 0x2f7f9f }); if (car) M.vehicles[PICK] = car;
  }
  k.needCar({ get x() { return S ? S.drive.x : YARD.x; }, get z() { return S ? S.drive.z : YARD.z; } }, 'השאירו לך טנדר ליד הדרך', () => !!trunk && !!S);

  // ---------- המקום: האיש שנותן, והדברים ----------
  const W = (r, f, up = 0) => { const p = rel(S.at, r, f); return new THREE.Vector3(p.x, S.y + up, p.z); };
  function clear() { if (!set) return; set.off.forEach((f) => { try { f(); } catch { /* */ } }); set = null; }
  k.onDispose(clear);
  function build() {
    const G = new THREE.Group(); k.add(G); set = { kind: cur, G, off: [() => G.removeFromParent()], at: S.at }; S.y = cur === 'cups' ? DOCK : groundY(E, S.at.x, S.at.z);
    const own = (o) => { G.add(o); const f = o.userData.dispose || (() => { for (const q of o.userData.own || []) q.dispose(); }); set.off.push(f); return o; }, m = S.man, mp = rel(S.at, m.r, m.f);
    man = { x: mp.x, z: mp.z, y: m.y, h: S.at.h + (m.h ?? Math.PI * 0.85) }; k.npc(MAN, man, { look: m.look }); set.off.push(() => k.gone(MAN));
    const good = (kind, r, f, up = 0, e = 0) => { const g = makeGood(kind, 1), p = W(r, f, up); g.position.copy(p); g.rotation.y = -S.at.h + e; return own(g); };
    if (cur === 'hay') { set.load = [good('hay', -1.1, 1.5, 0, 0.1), good('blankets', 0.8, 1.6, 0, -0.12)]; }
    if (cur === 'fish') { set.load = [good('fish', 3.9, -0.2, 0, 0.4)]; }
    if (cur === 'cups') { // מנוף יד קטן על המזח, וסימון על הקרשים
      const B = batch(), y = S.y, q = (u, v, up) => { const p = MAR(u, v); return [p[0], y + up, p[1]]; }; B.pipe('#e8eef2', q(PU + 1.15, PV + 1.7, 0), q(PU + 1.15, PV + 1.7, 3.3), 0.07); B.cyl('#1d3e66', 0.34, 0.12, 0.34, ...q(PU + 1.15, PV + 1.7, 0.06)); own(B.mesh({ r: 0.5 }));
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.7), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55, depthWrite: false })); pad.rotation.set(-Math.PI / 2, 0, -S.at.h); pad.position.set(...q(PU, PV, 0.025)); pad.userData.own = [pad.geometry, pad.material]; own(pad); set.pad = pad;
      const bar = (c, d) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(d, d, 1, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); m.userData.own = [m.geometry, m.material]; return own(m); }; set.arm = bar(0xe8eef2, 0.055); set.brace = bar(0x1d3e66, 0.035); set.post = new THREE.Vector3(...q(PU + 1.15, PV + 1.7, 3.3)); // הזרוע מסתובבת עם הארגז
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.7 })); rope.userData.own = [rope.geometry, rope.material]; own(rope); set.rope = rope;
      const g = makeGood('cups', 1); g.scale.setScalar(0.8); own(g); set.load = [g]; set.sw = { u: -1, h: 1.35, t: 0 }; hang(0);
    }
    if (cur === 'parcel') {
      const B = batch(), p = (r, f, up) => W(r, f, up).toArray(); for (const f of [0.75, 1.95]) B.pipe('#5b6067', p(-3.3, f, 0.34), p(3.3, f, 0.34), 0.04); for (let i = 0; i < 9; i++) B.box(i % 2 ? '#b98a55' : '#a97d4c', 0.7, 0.05, 1.5, ...p(-3 + i * 0.75, 1.35, 0.38), -S.at.h); for (const r of [-2.7, 2.7]) for (const f of [0.7, 2.0]) B.cyl('#23272b', 0.34, 0.12, 0.34, ...p(r, f, 0.17), -S.at.h, 0, Math.PI / 2); own(B.mesh({ r: 0.8 })); set.off.push(solid(E, { x: S.at.x, z: S.at.z, r: 8, boxes: [{ minX: S.at.x - 3.4, maxX: S.at.x + 3.4, minZ: S.at.z + 0.72, maxZ: S.at.z + 2.05, h: 1.0, id: 'm41-cart' }] }));
      set.load = TAGS.map(([, name], i) => { const g = good('parcel', -2.4 + i * 1.6, 1.35, 0.41, 0); for (const s of [1, -1]) { const b = board(0.78, 0.26, (x, w, h) => { x.fillStyle = '#fff8e6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#23272b'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10); words(x, name, w / 2, h * 0.54, h * 0.56, '#14233f'); }, 320); b.position.set(0, 0.3, s * 0.695); if (s < 0) b.rotation.y = Math.PI; g.add(b); set.off.push(() => { for (const q of b.userData.own || []) q.dispose(); }); } return g; });
    }
  }
  const front = (i) => rel(S.at, -2.4 + i * 1.6, 0.25); // לפני העגלה, מול חבילה i
  const spot = (i) => { const o = set.load[i].position; return { x: o.x, z: o.z }; };

  // ---------- אל המקום ----------
  function begin() {
    n = 0; c.bad = 0; c.casts = 0; c.lost = 0; const a = rel(S.at, cur === 'cups' ? 0 : -4.2, cur === 'cups' ? -5.2 : -5.4), y = S.y, m = rel(S.at, cur === 'cups' ? 0 : 0.9, cur === 'cups' ? 4 : 0.4); go('hear');
    k.dialogue(T.lines(cur + '_in'), { alias: { client: MAN }, wide: { x: a.x, y: y + 2.5, z: a.z, lx: m.x, ly: y + 1.1, lz: m.z, fov: 50 }, then: () => { T.mark(cur + '_in'); act(); } });
  }
  function act() {
    if (cur === 'hay') { go('lift'); return; } if (cur === 'fish') { const f = F(); if (f && f.load) f.load(); go(f ? 'rod' : 'lift'); if (!f) T.say('fish_out'); return; }
    if (cur === 'cups') { T.stand({ ...xz(MAR(PU + 0.75, PV - 2.0)), h: palmHeading(0, 1) }); k.lock(true); go('swing'); return; } go('read');
  }
  // ביד → תא המטען
  function take(i, kind, name) { held = set.load[i]; held.removeFromParent(); held.position.set(0, 0, 0); held.rotation.set(0, 0, 0); held.scale.setScalar(0.5); k.sound('pickup'); st._mine = null; const mine = car && V.get(car) && dist(V.get(car), E.pos()) < 60 ? car : null; if (mine) st._mine = mine;
    trunk = toTrunk(k, held, name, 'carry', () => { held.removeFromParent(); held.visible = false; held = null; trunk = null; n++; const more = cur === 'hay' && n < 2; const v = myCar(k); if (v) bed(E, v, more ? got : [...got, cur]); if (more) go('lift'); else loaded(); }); trunk.start(); go('carry'); }
  function loaded() { got.push(cur); k.sound('ding'); T.say(cur + (cur === 'hay' ? '_out' : '_end')); cur = null; if (got.length >= 2) finish(); else { go('pick'); wait = 1; } }
  function finish() { go('both'); if (!T.said('both')) T.say('both'); }

  const put = (m, a, b) => { const d = b.clone().sub(a), len = d.length() || 1; m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.multiplyScalar(1 / len)); };

  // ---------- המנוף: הארגז מתנדנד בין היאכטה למזח. F כשהוא מעל הסימון ----------
  function hang(dt) {
    const s = set.sw; s.t += dt; if (mode !== 'land') s.u = -1.55 + 1.75 * Math.sin(s.t * 1.65 - 1.2); const g = set.load[0], a = MAR(PU + s.u, PV), y = S.y + s.h; g.position.set(a[0], y, a[1]); g.rotation.set(0, -S.at.h, mode === 'land' ? 0 : 0.07 * Math.cos(s.t * 1.65 - 1.2));
    const tip = new THREE.Vector3(a[0], S.y + 3.75, a[1]), from = set.post; put(set.rope, tip, new THREE.Vector3(a[0], y + 0.44, a[1])); put(set.arm, from, tip); put(set.brace, new THREE.Vector3(from.x, from.y - 1.2, from.z), from.clone().lerp(tip, 0.55));
  }
  const wide = () => 0.5 + Math.min(3, c.bad || 0) * 0.14 + (t > 30 ? 0.3 : 0), over = () => !!set && !!set.sw && Math.abs(set.sw.u) < wide();
  function drop() { if (over()) { go('land'); k.sound('click'); } else { c.bad = (c.bad || 0) + 1; k.sound('clank'); if (!T.say('cups_miss', null, 6)) k.note(set.sw.u < 0 ? 'עוד מעל המים. חכה שהוא יגיע אל הסימון' : 'עבר את הסימון', { kind: 'warn' }); } }

  // ---------- הדיג ----------
  function cast() { const f = F(); if (!f) { gift(); return; } P.teleport(878, 1650, -Math.PI / 2); go('load'); if (!f.start('promenade', { sure: true, assist: 3 })) gift(); }
  function gift() { const f = F(); if (f) f.stop(); go('lift'); T.say('fish_out'); }

  return {
    reopen: true,
    tick(dt) {
      t += dt; if (mode === 'start') { boot(); return 'hold'; } const p = E.pos(); if ((c.al = (c.al || 0) + dt) > 5) { c.al = 0; k.alive(); }
      if (set && set.kind !== cur && dist(p, set.at) > 110) clear(); if (mode === 'pick' && !open && (wait -= dt) <= 0 && !k.busy()) ask();
      if (mode === 'both') { if (t > 0.6 && !k.busy()) { const G = giftsOf(E).filter((g) => !g.fetch).concat(got.map((kind) => ({ kind, fetch: true }))); E.setFlag('ch8_gifts', G); return 'done'; } return 'hold'; }
      if (!cur) return 'hold'; S = SITES[cur];
      if (mode === 'go') {
        const D = dist(p, S.drive), A = dist(p, S.at); if (A < 150 && (!set || set.kind !== cur)) { clear(); build(); } const w = p.vid ? (D < S.drive.r || A < 14 ? 'foot' : '') : D > 95 && A > 95 ? 'vehicle' : ''; if (w !== c.req) { c.req = w; st.req = w ? { [w]: true } : null; k.dirty(); }
        const on = !p.vid && D < 95; if (on !== c.on) { c.on = on; k.dirty(); } if (set && !p.vid && A < 3.6 && !k.busy()) { st.req = undefined; begin(); }
      }
      if (set && set.sw && mode !== 'land' && set.load[0] !== held && mode !== 'carry' && mode !== 'lift') hang(dt);
      if (mode === 'swing') { const y = S.y, a = MAR(PU + 6.2, PV - 3.6), b = MAR(PU - 1.0, PV); T.hold({ x: a[0], y: y + 2.5, z: a[1], lx: b[0], ly: y + 1.35, lz: b[1], fov: 52 }); T.hint(['F'], 'הורד', 'כשהארגז מעל הסימון הצהוב'); set.pad.material.color.set(over() ? 0x4dff9a : 0xffd23f); if (t > 45 && Math.abs(set.sw.u) < 0.3) drop(); }
      if (mode === 'land') { const s = set.sw; s.u = lerp(s.u, 0, Math.min(1, dt * 6)); s.h = Math.max(0.03, s.h - dt * 1.5); hang(dt); if (s.h <= 0.03 && t > 1.1) { T.hint([], null); set.rope.visible = set.pad.visible = false; k.sound('place'); P.cameraCut(null); k.lock(false); T.say('cups_out'); go('lift'); } }
      if (mode === 'load') { const f = F(); if (f && f.state().phase !== 'idle') go('fish'); else if (t > 8) gift(); }
      if (mode === 'fish') { const f = F(), ph = f ? f.state().phase : 'idle'; if (t > 80 && ph !== 'fight' && ph !== 'land' && ph !== 'show') { c.auto = true; gift(); } }
      if (mode === 'caught') { const f = F(), ph = f ? f.state().phase : 'idle'; if (ph === 'idle' || (ph === 'aim' && t > 1) || t > 6) { if (f) f.stop(); T.say('fish_out'); go('lift'); } }
      if (mode === 'read' && t > 50) c.bad = Math.max(c.bad, 3);
      return 'hold';
    },
    event(type, e) {
      if (type === 'ui:choice' && e && e.id === ID) { open = false; k.lock(false); if (e.expired || !SITES[e.choice] || got.includes(e.choice)) { wait = 1.2; return; } cur = e.choice; S = SITES[cur]; c.on = c.req = null; k.sound('ding'); go('go'); return; }
      if (type === 'fishing:landed' && (mode === 'fish' || mode === 'load')) go('caught'); else if (mode === 'fish' && type === 'fishing:lost') { if (++c.lost < 3) T.say('fish_lost', null, 5); } else if (mode === 'fish' && type === 'fishing:stop' && !c.auto) { c.quits = (c.quits || 0) + 1; if (c.quits > 1) gift(); else go('rod'); /* יצא פעמיים — הדייג נותן משלו */ }
    },
    interact() {
      const p = E.pos(); if (trunk && mode === 'carry') return trunk.press(); if (p.vid || k.busy()) return false;
      if (mode === 'rod' && dist(p, S.at) < 7) { cast(); return true; } if (mode === 'swing') { drop(); return true; }
      if (mode === 'lift') { const i = cur === 'hay' ? n : 0; if (dist(p, spot(i)) > 2.4) return false; take(i, cur, cur === 'hay' ? (i ? 'השמיכות' : 'החציר') : cur === 'fish' ? 'ארגז הדגים' : 'ארגז הכוסות'); return true; }
      if (mode === 'read') { const i = hit(p); if (i < 0) return false; if (i === RIGHT) { T.say('parcel_out'); take(i, 'parcel', 'החבילה'); return true; } c.bad++; k.sound('tick'); if (!T.say(TAGS[i][0])) k.note(`כתוב עליה "${TAGS[i][1]}". אנחנו מחפשים "כפר הנשר"`, { kind: 'warn' }); k.dirty(); return true; }
      return false;
    },
    target() {
      const p = E.pos(); if (mode === 'go') return p.vid || dist(p, S.drive) > 95 ? { x: S.drive.x, z: S.drive.z, radius: S.drive.r - 3, label: S.label } : { x: S.at.x, z: S.at.z, radius: 2.6, label: S.label };
      if (mode === 'carry') return trunk ? trunk.target() : null; if (mode === 'lift' && set) return { ...spot(cur === 'hay' ? n : 0), radius: 1.9, label: 'להרים' }; if (mode === 'rod') return { x: S.at.x, z: S.at.z, radius: 5, label: 'שפת המים' };
      if (mode === 'read' && set) return c.bad >= 3 ? { ...front(RIGHT), radius: 0.9, label: 'כפר הנשר' } : null; return null;
    },
    objective() {
      if (mode === 'pick') return `בחר מה להביא · ${got.length} מתוך 2`; if (mode === 'go') return S.to; if (mode === 'rod') return 'F — קח את החכה'; if (mode === 'load' || mode === 'fish') return 'תפוס דג אחד'; if (mode === 'caught') return 'יש דג!';
      if (mode === 'swing') return 'F — הורד, כשהארגז מעל הסימון'; if (mode === 'carry') return trunk ? trunk.objective() : ''; if (mode === 'lift') return dist(E.pos(), spot(cur === 'hay' ? n : 0)) < 2.4 ? 'F — הרם' : cur === 'hay' ? `הרם את ${n ? 'השמיכות' : 'החציר'} · ${n} מתוך 2` : 'הרם את הארגז';
      if (mode === 'read') { const i = hit(E.pos()); return i < 0 ? 'מצא את החבילה של "כפר הנשר"' : `F — קח את "${TAGS[i][1]}"`; } return mode === 'both' ? 'יש שניים. חזור אל השוק' : 'שניים מתוך ארבעה';
    },
    save: () => (mode === 'start' || mode === 'talk' ? null : { got: got.slice(), cur }),
    exit() { if (open) { try { E.api('ui').closeChoice(ID); } catch { /* */ } } T.hint([], null); st.req = undefined; if (mode === 'load' || mode === 'fish') { const f = F(); if (f) f.stop(); } P.cameraCut(null); if (held) k.pose(null, { prop: null }); },
    debug: () => ({ mode, cur, got: got.slice(), open, n, at: S && cur ? { x: S.at.x, z: S.at.z } : null, over: mode === 'swing' && over(), bad: c.bad || 0, right: mode === 'read' && set ? front(RIGHT) : null, wrong: mode === 'read' && set ? front(0) : null, lift: mode === 'lift' && set ? spot(cur === 'hay' ? n : 0) : null, car }),
  };
  function ask() { open = true; k.lock(true); E.api('ui').choice(ID, got.length ? 'ומה הדבר השני?' : 'מה תביא קודם?', KINDS.filter((q) => !got.includes(q)).map((id) => ({ id, label: SITES[id].menu })), { keep: true }); }
  function hit(p) { if (!set || !set.load) return -1; let b = -1, bd = 2.1; set.load.forEach((g, i) => { const d = dist(p, g.position); if (d < bd) { bd = d; b = i; } }); return b; }
}

export const STAGES = { m41_fetch: seen(fetchStage) };
