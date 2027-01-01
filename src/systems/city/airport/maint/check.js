// "בדיקת מנוע" ליד הלוח של M3 (r10-cargo): שלושה דברים למצוא במנוע שעל העגלה — ציפור במאוורר, בורג חסר בטבעת, צינור דולף. ליד כל אחד F כמה
// פעמים, ורואים את התיקון: הציפור עפה החוצה דרך הדלת, הבורג נכנס ומסתובב, הטפטוף נפסק והחבק נהיה ירוק. שכר פעם ביום של המשחק.
// מה שזז — פריטים ברשת התפאורה המשותפת (env.pull): בלי קריאת ציור.
import * as THREE from 'three';
import { Geo } from '../../geo.js';
import { partOf } from '../../pull.js';
import { C, F, G, IN, LIT, PL, bake, brush, col } from './kit.js';
import { CHECK, ENG, H, Z0 } from './plan.js';

export const PAY = 160;
const [BIRD, BOLT, LEAK] = CHECK.spots, NEED = { bird: 2, bolt: 4, leak: 3 }, R_AT = 1.7;
const VERB = { bird: ['להוציא את הציפור', 'לאט, בעדינות'], bolt: ['להבריג בורג חדש', 'סיבוב ועוד סיבוב'], leak: ['להדק את החבק', 'עד שהטפטוף נפסק'] };
const shape = (fn, lit) => { const g = new Geo(256), b = brush(g); fn(b); for (let i = 0; i < g.count; i++) g.p[i * 3 + 1] -= G; if (lit) for (let i = 0; i < g.count; i++) g.q[i * 4] = IN[0]; else bake(g, 0, true); const q = g.build(), p = partOf(q); q.dispose(); return [p]; };
const birdGeo = (up) => (b) => { const c = col('#6E7B86'), d = col('#3E474E'), w = col('#C9CFD3'); b.tube([0, 0, 0.13], [0, 0.02, -0.06], 0.05, 8, c, 0.065, true); b.tube([0, 0.02, -0.06], [0, 0.07, -0.13], 0.06, 8, c, 0.04, true); b.tube([0, 0.08, -0.13], [0, 0.07, -0.2], 0.022, 5, C.orange, 0.004, true); b.quad([[-0.05, 0.01, 0.12], [-0.06, 0.02, 0.26], [0.06, 0.02, 0.26], [0.05, 0.01, 0.12]], d); for (const s of [-1, 1]) { const y = up ? 0.2 : -0.02, x = up ? 0.3 : 0.07, P = [[s * 0.04, 0.05, -0.05], [s * x, y, -0.02], [s * x * 1.05, y * 0.96, 0.1], [s * 0.04, 0.04, 0.1]]; b.quad(P, d); b.quad(P.slice().reverse(), up ? w : d); } };

export function buildCheck(env, ctx) {
  const pull = env.pull, I = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1);
  const call = (id, fn, ...a) => { try { const o = ctx.api(id); return o && typeof o[fn] === 'function' ? o[fn](...a) : undefined; } catch { return undefined; } }, sfx = (id, p, volume = 0.6) => call('audio', 'play', id, { volume, x: p[0], y: G + p[1], z: p[2], ref: 3, max: 40 });
  const add = (key, fn, lit) => { if (pull) I[key] = pull.add(pull.kindOf('maint-' + key, () => shape(fn, lit)), new THREE.Matrix4().makeTranslation(ENG.x, G, ENG.z0), null, 7, false); };
  add('birdA', birdGeo(false)); add('birdB', birdGeo(true)); add('bolt', (b) => { b.tube([0, 0, -0.09], [0, 0, 0.27], 0.036, 6, C.yellow, 0.036, true); b.tube([0, 0, -0.14], [0, 0, -0.07], 0.06, 6, C.yellow, 0.06, true); }); add('hole', (b) => b.tube([0, 0, -0.02], [0, 0, 0.0], 0.05, 10, C.black, 0.05, true));
  add('bad', (b) => { b.tube([0, -0.05, 0], [0, 0.05, 0], 0.095, 10, C.red, 0.095, true); b.bx(-0.16, -0.08, -0.03, 0.03, -0.03, 0.03, C.red); }); add('good', (b) => { b.tube([0, -0.05, 0], [0, 0.05, 0], 0.095, 10, C.green, 0.095, true); b.bx(-0.16, -0.08, -0.03, 0.03, -0.03, 0.03, C.green); });
  const drop = (b) => b.cyl(0, 0, 0, 0.032, 0.005, 0.085, 6, col('#3B2A12')); for (const k of ['d0', 'd1', 'd2']) add(k, drop); add('pool', (b) => b.cyl(0, 0, 0, 0.34, 0.3, 0.008, 12, col('#4A3718')));
  add('mark', (b) => { b.cyl(0, 0, 0, 0.004, 0.13, 0.2, 4, C.yellow, LIT); b.cyl(0, 0.2, 0, 0.13, 0.13, 0.03, 4, C.orange, LIT); }, true);
  const put = (k, x, y, z, ry = 0, rz = 0, sc = 1) => { if (I[k] == null) return; pull.setMatrix(I[k], m.compose(v.set(x, G + y, z), q.setFromEuler(e.set(0, ry, rz)), s1.setScalar(sc)).elements); }, show = (k, on) => { if (I[k] != null) pull.setOff(I[k], !on); };
  const S = { on: false, hits: { bird: 0, bolt: 0, leak: 0 }, t: 0, fly: -1, paid: NaN, runs: 0, key: '', cool: 0, near: false };
  const left = () => CHECK.spots.filter((p) => S.hits[p.id] < NEED[p.id]), fixed = (id) => S.hits[id] >= NEED[id];
  function reset() { S.hits = { bird: 0, bolt: 0, leak: 0 }; S.fly = -1; draw(0); show('birdA', true); show('birdB', false); show('hole', true); show('bolt', false); show('bad', true); show('good', false); for (const k of ['d0', 'd1', 'd2', 'pool']) show(k, true); }
  function draw() {
    const [bx, by, bz] = BIRD.p, t = S.t; if (S.fly < 0) put('birdA', bx, by + (S.hits.bird ? Math.abs(Math.sin(t * 9)) * 0.03 : 0), bz - 0.05 - S.hits.bird * 0.16, Math.sin(t * 2.2) * 0.25 + 0.5);
    { const [x, y, z] = BOLT.p, k = S.hits.bolt / NEED.bolt; put('hole', x, y, z); put('bolt', x, y, z - 0.42 * (1 - k), 0, S.spin || 0); }
    { const [x, y, z] = LEAK.p; put('bad', x, y, z); put('good', x, y, z); put('pool', x, F + 0.035, z); for (let i = 0; i < 3; i++) { const f = (t * 0.75 + i / 3) % 1; put('d' + i, x, Math.max(F + 0.04, y - 0.1 - f * f * (y - 0.14)), z + 0.02); } }
  }
  const prompt = (h) => { const k = h ? h.text + '|' + (h.sub || '') : ''; if (k === S.key) return; S.key = k; call('ui', 'prompt', h); };
  function hit(id) {
    S.hits[id]++; S.cool = 0.42; const p = CHECK.spots.find((o) => o.id === id).p; call('player', 'gesture', id === 'bird' ? 'take' : 'work', 0.7);
    if (id === 'bird') { sfx(fixed(id) ? 'whoosh' : 'chirp', p); if (fixed(id)) { S.fly = 0; show('birdA', false); show('birdB', true); sfx('chirp', p, 0.8); } } else if (id === 'bolt') { S.turn = (S.turn || 0) + 2.2; show('bolt', true); sfx('clank', p, 0.5); if (fixed(id)) show('hole', false); } else { sfx('clank', p, 0.45); if (fixed(id)) { show('bad', false); show('good', true); for (const k of ['d0', 'd1', 'd2']) show(k, false); } }
    if (!fixed(id)) return; const l = left(); sfx('ding', p, 0.5); if (l.length) { call('ui', 'toast', `תוקן. נשארו ${l.length === 1 ? 'דבר אחד' : l.length + ' דברים'} במנוע`, { kind: 'ok', icon: 'wrench', ms: 2400 }); return; }
    S.on = false; S.runs++; const day = (ctx.clock && ctx.clock.day) || 1, first = S.paid !== day; S.paid = day; if (first) call('economy', 'add', PAY, 'job:engine-check'); call('ui', 'toast', first ? `המנוע תקין, אפשר להרכיב! ₪${PAY}` : 'המנוע תקין, אפשר להרכיב!', { kind: 'ok', icon: 'wrench', ms: 4200 }); ctx.emit('airport:engine-check', { pay: first ? PAY : 0, runs: S.runs });
  }
  if (pull) reset(); show('mark', false);
  return {
    S, PAY, spots: CHECK.spots, NEED,
    /** p — השחקן, כשהוא ליד M3; null — הלך */
    step(dt, p) {
      S.t += dt; if (S.cool > 0) S.cool -= dt; if (S.turn > 0) { const a = Math.min(S.turn, dt * 9); S.turn -= a; S.spin = (S.spin || 0) + a; }
      if (!p || p.x < H.M3.x0 || p.z < Z0 - 3) { if (S.near) { S.near = false; prompt(null); show('mark', false); } if (S.fly >= 0) fly(dt); return; }
      S.near = true; draw(); if (S.fly >= 0) fly(dt); if (call('player', 'mode') !== 'foot') { prompt(null); return; }
      const d = (a) => Math.hypot(a[0] - p.x, a[1] - p.z), use = () => S.cool <= 0 && ctx.input.pressed('action') && (ctx.input.consume('action'), true);
      if (!S.on) { show('mark', false); if (d(CHECK.stand) < 2 && p.y < G + 2) { const done = !left().length; prompt({ keys: ['F'], text: 'בדיקת מנוע', sub: done ? 'מנוע חדש על העגלה' : `שלושה דברים למצוא ולתקן${S.paid === ((ctx.clock && ctx.clock.day) || 1) ? '' : ' · ₪' + PAY}` }); if (use()) { if (done) reset(); S.on = true; S.cool = 0.4; sfx('click', BIRD.p); call('ui', 'toast', 'משהו לא בסדר במנוע. הולכים סביבו ומחפשים שלושה דברים', { kind: 'info', icon: 'wrench', ms: 4200 }); } } else prompt(null); return; }
      const near = left().filter((o) => d(o.at) < R_AT).sort((a, b) => d(a.at) - d(b.at))[0]; if (near) { const k = S.hits[near.id]; put('mark', near.p[0], near.p[1] + 0.45 + Math.sin(S.t * 4) * 0.05, near.p[2] - 0.12, S.t * 2); show('mark', true); prompt({ keys: ['F'], text: VERB[near.id][0], sub: `${near.name} · ${k} מתוך ${NEED[near.id]}` }); if (use()) hit(near.id); return; }
      show('mark', false); prompt(d([ENG.x, ENG.z0 + 3]) < 16 ? { keys: [], text: `בדיקת מנוע: נשארו ${left().length}`, sub: 'מסתכלים מקרוב מכל הצדדים' } : null);
    },
    dispose() { prompt(null); },
  };
  function fly(dt) { S.fly += dt; const t = S.fly, [x, y, z] = BIRD.p; put('birdB', x + Math.sin(t * 1.3) * 1.6, y + t * 1.5 + Math.sin(t * 16) * 0.07, z - 0.5 - t * 3.4, 0, Math.sin(t * 16) * 0.12, 1.15); if (t > 9) { S.fly = -2; show('birdB', false); } void PL; }
}
