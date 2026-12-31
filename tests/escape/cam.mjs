// המצלמה ברכבת: הולכים מקצה לקצה בכל קרון ובכל מעבר, וגם צמוד לדלת ולדופן — המצלמה תמיד באותו קרון עם יוסף, ולא רואים דופנות מבחוץ. --shots=<תיקייה> · --part=spots|walk
import { launch, opt } from './lib.mjs';
const T = await launch({ w: opt('shots') ? 1366 : 640, h: opt('shots') ? 768 : 360 }), shots = opt('shots'); let bad = 0; const check = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? '✓' : '✗'} ${n}${v ? '' : ' — ' + JSON.stringify(x)}`); };
const CARS = [['obs', -12, 10.6], ['cargo', 0, 13], ['mail', 14.4, 13], ['dining', 28.8, 14], ['sleeper', 44.2, 14], ['loco', 59.6, 8.4]];
const run = { v: 1, mode: 'normal', car: 1, reach: 5, seen: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }, t: 0, pen: 0, coins: 3, lens: 1, gold: Array.from({ length: 10 }, (_, i) => 'g' + i), solved: {}, hint: {}, hints: 0, inv: [], cs: { cargo: { lamp: true, power: true, torchTaken: true, crateOpen: true } }, ps: {}, notes: [], prog: {}, done: false, secret: false, brake: false, end: null };
const look = () => T.ev(() => { const G = window.__TC3D, R = G.api('city').rooms(), K = R.R(); G.render(); const c = G.api('render').camera(), g = K.exp.view.group; let r = g; while (r.parent && r.parent.parent) r = r.parent; const v = c.position.clone(); K.exp.view.group.parent.worldToLocal(v); const q = K.walker.roomAt(v.x, v.z); void r; return { me: R.pos().room, x: +R.pos().x.toFixed(2), cam: q && q.id, cx: +v.x.toFixed(2), cy: +v.y.toFixed(2), cz: +v.z.toFixed(2) }; });
try {
  await T.enter(run); await T.step(60);
  if (opt('part') !== 'walk') for (const [id, x, L] of CARS) {
    for (const [n, px, pz, yaw] of [['in', x + 0.5, -2, 90], ['mid', x + 1.5, -2, 90], ['back', x + L - 0.5, -2, -90], ['n', x + 3, -2.6, 180], ['s', x + 3, -1.3, 0]]) {
      await T.ev(({ px, pz, yaw }) => window.__TC3D.api('city').rooms().walkTo(px, pz, (yaw * Math.PI) / 180, 0), { px, pz, yaw }); await T.step(90); const r = await look(); check(`${id} · ${n}`, r.cam === r.me, r); if (shots) await T.snap(`${shots}/${id}_${n}.jpg`);
    }
  }
  if (opt('part') !== 'spots') { await T.ev(() => window.__TC3D.api('city').rooms().walkTo(2, -2, Math.PI / 2, 0)); await T.page.keyboard.down('KeyW'); const out = []; let last = null; for (let i = 0; i < 420; i++) { await T.ev(() => window.__TC3D.stepOnly(6)); const r = await look(); if (r.cam !== r.me && Math.abs(r.cx - r.x) > 0.15) out.push(r); /* על הסף ממש המצלמה בעיניים של יוסף */ last = r; if (r.x > 65) break; } await T.page.keyboard.up('KeyW'); check(`הליכה מהמטען עד הקטר (${last.me})`, last.x > 60 && !out.length, { last, out: out.slice(0, 6), n: out.length }); }
  check('בלי שגיאות', !T.errors.length, T.errors.slice(0, 3));
} catch (e) { bad++; console.log('✗ נעצר', e.message.slice(0, 400)); } finally { await T.close(); console.log(bad ? 'נכשלו ' + bad : 'הכול עבר'); process.exit(bad ? 1 : 0); }
