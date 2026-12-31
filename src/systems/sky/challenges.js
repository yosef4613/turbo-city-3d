// חמישה אתגרים קצרים עם מדליות (r9-sky): נחיתה על מטרה, מגדל אל הכיכר, מעבר בין טבעות, מירוץ כדורים, ומשלוח בחבל.
// כל אתגר: מתחיל, מראה יעד במפה ובעולם, נגמר לבד בנחיתה, ונותן מדליה לפי התוצאה. כסף — רק על שיפור. אפשר לחזור כמה שרוצים.
import { Geo, C, mesh, fx, fz, ils } from './kit.js';
import { createRings } from '../air/rings.js';
import { windAt } from './wind.js';

export const LIST = [
  { id: 'target', at: 'school', name: 'בול במטרה', text: 'קופצים מ-560 מטר ונוחתים הכי קרוב למרכז העיגול', cut: [2.5, 6, 14], unit: 'm' },
  { id: 'rings', at: 'school', name: 'שש טבעות', text: 'נופלים וגולשים דרך הטבעות הזהובות', cut: [6, 5, 3], unit: 'n' },
  { id: 'plaza', at: 'school', name: 'מהמגדל לכיכר', text: 'קופצים ממגדל הרקיע ונוחתים בכיכר העיר', cut: [6, 14, 30], unit: 'm' },
  { id: 'race', at: 'field', name: 'מירוץ כדורים', text: 'בוחרים גובה עם רוח טובה, ומגיעים לקו הסיום לפני כולם', cut: [105, 135, 190], unit: 's' },
  { id: 'cargo', at: 'field', name: 'משלוח בחבל', text: 'הארגז תלוי מתחת לסל. משחררים אותו מעל המטרה', cut: [4, 10, 24], unit: 'm' },
];
const NAMES = ['', 'ארד', 'כסף', 'זהב'], PAY = [0, 150, 350, 700];
const R = 38; // רוחב קו הסיום
const grade = (q, v, cut = q.cut) => { const up = q.unit === 'n'; for (let i = 0; i < 3; i++) if (up ? v >= cut[i] : v <= cut[i]) return 3 - i; return 0; };
export const say = (q, v) => (q.unit === 'm' ? `${v.toFixed(1)} מטר מהמרכז` : q.unit === 's' ? `${Math.round(v)} שניות` : `${v} מתוך 6 טבעות`);

export function createChallenges({ ctx, call, store, cfg, hud, sfx, chute, balloons, lift, toast, blocked, ask, target }) {
  let G = null, rings = null, spot = null, crate = null, rope = null, t = 0; const H = (x, z) => { const a = call('world', 'raycastGround', x, z); return Number.isFinite(a) ? a : call('world', 'heightAt', x, z) || 0; };
  const mark = (x, z, label) => call('ui', 'setMarker', 'sky', x == null ? null : { x, z, y: H(x, z), label, kind: 'mission', icon: 'flag', color: '#F5B700' });
  function circle(x, z, r) { if (!spot) { spot = mesh(target(9), 'sky-goal'); call('render', 'add', spot); call('render', 'prepare', spot); } spot.position.set(x, H(x, z) + (call('city', 'standLift', x, z) || 0) + 0.12, z); spot.scale.set(r / 9, 1, r / 9); spot.visible = true; }
  function clean() { if (spot) spot.visible = false; if (rings) rings.clear(); if (crate) crate.visible = rope.visible = false; call('ui', 'removeMarker', 'sky'); call('ui', 'hideObjective'); G = null; }
  function finish(v, why) {
    const q = G.q, m = v == null ? 0 : grade(q, v, G.cut), had = store.medals[q.id] || 0; clean(); if (!m) { toast(`${q.name}: ${why || (v == null ? 'הופסק' : say(q, v)) + '. עוד ניסיון?'}`, 'flag', 5200); ctx.emit('sky:challenge', { id: q.id, medal: 0 }); return; }
    const pay = Math.max(0, PAY[m] - PAY[had]); if (m > had) store.medals[q.id] = m; if (pay) call('economy', 'add', pay, 'sky:medal'); sfx(m === 3 ? 'cheer' : 'ding', 0.7); toast(`${q.name}: מדליית ${NAMES[m]}! ${say(q, v)}${pay ? ` · ${ils(pay)}` : ''}`, 'trophy', 6500); ctx.emit('sky:challenge', { id: q.id, medal: m, best: m > had, text: say(q, v), name: q.name });
  }
  // היעד: איפה מגיעים באמת כשעולים מהשדה לגובה alt ונשארים בו (הרוח מתחת סוחפת לכיוון אחר). בוחרים גובה שבו היעד על קרקע פנויה
  function route(F, far, race) {
    const g0 = H(F.x, F.z); let last = null;
    for (const d of [far, far * 0.85, far * 1.15]) for (const alt of [120, 200, 70, 290]) {
      let x = F.x, z = F.z, y = 0, vx = 0, vz = 0, n = 0; const w = {}; for (; n < 400; n++) { if (Math.hypot(x - F.x, z - F.z) >= d) break; y = Math.min(alt, y + 0.8 + Math.min(3, n * 0.35)); windAt(y, ctx.clock.day, n, w); vx += (w.x - vx) * 0.36; vz += (w.z - vz) * 0.36; x += vx; z += vz; }
      const o = { x, z, t: n, alt }; last = last || o; const h = call('world', 'heightAt', x, z); if (n < 400 && Number.isFinite(h) && Math.abs(h - g0) < 40 && !call('world', 'isWater', x, z) && !(call('city', 'collidersNear', x, z, race ? 8 : 12) || []).length) return o;
    }
    return last;
  }
  function start(id) {
    const q = LIST.find((x) => x.id === id), b = blocked(); if (!q) return false; if (b) { toast(b); return false; } if (q.at === 'school' && !store.chute) { toast('קודם הקורס הקצר של נחשון. הוא חינם', 'info'); return false; } if (G) clean(); G = { q, t: 0, wait: 0, n: 0 };
    const S = cfg.school.target, F = cfg.field; call('ui', 'showObjective', q.text);
    if (id === 'target') { G.x = S.x; G.z = S.z; circle(S.x, S.z, 9); mark(S.x, S.z, 'המטרה'); lift({ y: 560 }); }
    else if (id === 'plaza') { G.x = cfg.plaza.x; G.z = cfg.plaza.z; circle(G.x, G.z, 14); mark(G.x, G.z, 'כיכר העיר'); const j = cfg.plaza.from; call('ui', 'fade', true, 250); chute().start({ x: j.x, y: j.y, z: j.z, heading: Math.atan2(G.x - j.x, -(G.z - j.z)), vx: fx(0) * 5, vz: fz(0) * 5, vy: 3, from: 'deck' }); call('ui', 'fade', false, 500); }
    else if (id === 'rings') { lift({ y: 600 }); const s = chute().state() || { x: S.x + 300, z: S.z - 260, yaw: 3.7 }; G.pend = true; void s; }
    else { balloons().start({ race: q, own: !!store.balloon, slot: store.balloon ? 1 : 0 }); const o = route(call('sky', 'state') || F, id === 'race' ? 430 : 300, id === 'race'); G.x = o.x; G.z = o.z; if (id === 'race') G.cut = [o.t * 1.15, o.t * 1.4, o.t * 1.9]; const alt = Math.round(o.alt / 10) * 10; circle(G.x, G.z, id === 'race' ? R : 12); mark(G.x, G.z, id === 'race' ? 'קו הסיום' : 'כאן משחררים'); if (id === 'race') { balloons().rivals([['red', 'galim', 118], ['green', 'pasim', 150], ['violet', 'borag', 178]], G); hud.tip(`להבעיר עד ${alt} מטר: שם הרוח נושבת אל הסיום`, 7); } else { box(); hud.tip(`להבעיר עד ${alt} מטר. כשהעיגול ממש מתחתיך: *F* משחרר את הארגז`, 7); } }
    ctx.emit('sky:challenge', { id, start: true }); return true;
  }
  function box() { if (!crate) { const g = new Geo(); g.box(0, 0, 0, 1.5, 1.2, 1.5, C('#b98a52')); for (const s of [-1, 1]) { g.box(0, s * 0.5, 0, 1.56, 0.14, 1.56, C('#8a6234')); g.box(s * 0.5, 0, 0, 0.14, 1.26, 1.56, C('#8a6234')); } g.box(0, 0.62, 0, 0.8, 0.02, 0.8, C('#F5B700')); crate = mesh(g.build(), 'sky-crate'); const r = new Geo(); r.rod([0, 0, 0], [0, 1, 0], 0.03, C('#efe6cf'), 5); rope = mesh(r.build(), 'sky-rope'); call('render', 'add', crate); call('render', 'add', rope); } G.box = { on: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, len: 9 }; crate.visible = rope.visible = true; }
  // הטבעות נפרשות לפי המסלול האמיתי: שלוש בנפילה ושלוש בגלישה אל המטרה
  function lay(s) { const S = cfg.school.target, L = [], h = Math.atan2(S.x - s.x, -(S.z - s.z)); let y = s.y - 70, x = s.x, z = s.z; for (let i = 0; i < 3; i++) { x += fx(h) * 26; z += fz(h) * 26; const k = i === 1 ? 9 : 0; L.push({ k: 'ring', x: x + fx(h + 1.57) * k, z: z + fz(h + 1.57) * k, y, r: 13, h: 0, flat: true }); y -= 85; } const y0 = y - 55, d = Math.hypot(S.x - x, S.z - z); for (let i = 0; i < 3; i++) { const k = (i + 1) / 4, side = [14, -16, 0][i]; L.push({ k: 'ring', x: x + fx(h) * d * k + fx(h + 1.57) * side, z: z + fz(h) * d * k + fz(h + 1.57) * side, y: Math.max(26, y0 * (1 - k) + 24), r: 12, h }); } G.L = L; G.i = 0; if (!rings) rings = createRings((o) => call('render', 'add', o), (o) => { if (o.parent) o.parent.remove(o); }); rings.show(L, 0); mark(L[0].x, L[0].z, 'הטבעת הבאה'); }
  function ringStep(s, dt) {
    if (G.pend) { G.pend = false; lay(s); } const q = G.L[G.i]; if (q) { const past = q.flat ? s.y < q.y : (s.x - q.x) * fx(q.h) + (s.z - q.z) * fz(q.h) > 0 || s.y < q.y - q.r - 6; if (past) { const d = q.flat ? Math.hypot(s.x - q.x, s.z - q.z) : Math.hypot((s.x - q.x) * Math.cos(q.h) + (s.z - q.z) * Math.sin(q.h), s.y + 1 - q.y); if (d < q.r) { G.n++; sfx('ding', 0.8); hud.tip(`טבעת ${G.n}`, 1.2); } G.i++; const n = G.L[G.i]; if (n) mark(n.x, n.z, 'הטבעת הבאה'); else mark(cfg.school.target.x, cfg.school.target.z, 'נחיתה'); } } rings.update(t, G.i, dt);
  }
  function cargoStep(s, dt) {
    const b = G.box; if (!b) return; if (b.on) { if (!s || s.ph !== 'balloon') { finish(null); return; } const ty = s.y - b.len; b.sw = (b.sw || 0) * (1 - dt * 0.4) - s.vx * 0; b.x = s.x + Math.sin(t * 1.1) * 0.35 - s.vx * 0.12; b.z = s.z + Math.cos(t * 0.9) * 0.35 - s.vz * 0.12; b.y = Math.max(H(b.x, b.z) + 0.6, ty); if (s.agl < b.len + 1) b.y = Math.max(b.y, H(b.x, b.z) + 0.6); if (ctx.input.pressed('action')) { ctx.input.consume('action'); if (s.agl < 12) { hud.tip('נמוך מדי: לעלות קצת לפני שמשחררים', 3); return; } b.on = false; b.vx = s.vx; b.vz = s.vz; b.vy = s.vy; sfx('clank', 0.6); } }
    else { b.vy -= 9.8 * dt; b.vy = Math.max(b.vy, -14); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const g = H(b.x, b.z) + 0.6; if (b.y <= g) { b.y = g; sfx('boxDrop', 0.9); const d = Math.hypot(b.x - G.x, b.z - G.z); G.box = null; crate.position.set(b.x, b.y, b.z); balloons().free(); finish(d); return; } }
    crate.position.set(b.x, b.y, b.z); rope.visible = b.on; if (b.on && s) { const L = Math.max(0.5, s.y - b.y - 0.6); rope.position.set(b.x, b.y + 0.6, b.z); rope.scale.y = L; rope.rotation.set(0, 0, 0); }
  }
  const menu = (at) => ask('אתגרים ומדליות', LIST.filter((q) => q.at === at).map((q) => ({ label: `${q.name} · ${store.medals[q.id] ? 'מדליית ' + NAMES[store.medals[q.id]] : 'עוד בלי מדליה'} · ${q.text}`, run: () => start(q.id) })));
  ctx.on('sky:land', (e) => { if (!G || G.q.at !== 'school') return; const id = G.q.id; if (id === 'rings') finish(G.n); else finish(e.water ? 999 : Math.hypot(e.x - G.x, e.z - G.z)); });
  ctx.on('sky:balloon', (e) => { if (!G || G.q.at !== 'field') return; if (e.state === 'jump' || e.state === 'end') finish(null); });
  return {
    start, menu, active: () => (G ? G.q.id : null), list: () => LIST.map((q) => ({ ...q, medal: store.medals[q.id] || 0 })), goal: () => (G ? { x: G.x, z: G.z, L: G.L, i: G.i, n: G.n, box: G.box && { ...G.box } } : null), clean: () => { if (G) clean(); },
    step(dt) {
      t += dt; if (!G) return; G.t += dt; const s = call('sky', 'state');
      if (G.q.at === 'school') { if (!s) { if ((G.wait += dt) > 3) finish(null); return; } G.wait = 0; if (G.q.id === 'rings' && (s.ph === 'fall' || s.ph === 'canopy')) ringStep(s, dt); return; }
      if (G.q.id === 'cargo') { cargoStep(s, dt); return; } if (!s || s.ph !== 'balloon') { if ((G.wait += dt) > 1) finish(null); return; }
      const d = Math.hypot(s.x - G.x, s.z - G.z); call('ui', 'showObjective', `לקו הסיום: ${Math.round(d)} מטר · ${Math.round(G.t)} שניות`); if (d < R) { const v = G.t; balloons().free(); finish(v); } else if (G.t > 420) { balloons().free(); finish(null, 'הרוח ברחה לנו הפעם'); }
    },
    dispose() { clean(); for (const o of [spot, crate, rope]) if (o) { o.removeFromParent(); o.geometry.dispose(); } if (rings) rings.dispose(); },
  };
}
