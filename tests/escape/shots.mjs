// צילום הקרונות: node tests/escape/shots.mjs --out=<תיקייה> [--q=low] [--only=cargo,mail] [--view="x,z,yaw°,pitch"] [--solved]
import { launch, opt } from './lib.mjs';
const out = opt('out', '/tmp/ex'), T = await launch({ q: opt('q', 'low') }), only = String(opt('only', '')).split(',').filter(Boolean);
try {
  const all = opt('solved'), P = { cargo: ['lamp', 'suitcase', 'fuses', 'screws', 'postcard'], mail: ['sort', 'morse', 'scale', 'cipher', 'stamps'], dining: ['register', 'jugs', 'memory', 'spices', 'window'], sleeper: ['cabins', 'musicbox', 'lamps', 'stars', 'diff'], loco: ['gauges', 'track', 'brake', 'coal', 'horn'] };
  const solved = {}; if (all) for (const c in P) for (const k of P[c]) solved[c + '.' + k] = 1;
  const run = { v: 1, mode: 'normal', car: 1, reach: 5, seen: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }, t: 0, pen: 0, coins: 3, lens: 1, gold: all ? Object.keys(solved).slice(0, 10) : [], solved, hint: {}, hints: 0, inv: [], cs: { cargo: { lamp: true, power: !opt('dark'), torchTaken: true, crateOpen: true } }, ps: {}, notes: [], prog: {}, done: false, secret: !!all, brake: false, end: null };
  console.log('enter', await T.enter(run)); await T.step(40); if (!opt('hud')) await T.page.addStyleTag({ content: '.tcui{display:none!important}' });
  if (opt('first')) await T.ev(() => window.__TC3D.settings.set('interiorCam', 'first'));
  const CARS = [['obs', -12, 10.6], ['cargo', 0, 13], ['mail', 14.4, 13], ['dining', 28.8, 14], ['sleeper', 44.2, 14], ['loco', 59.6, 8.4]];
  const V = opt('view') ? [['v', ...String(opt('view')).split(',').map(Number)]] : CARS.filter((c) => !only.length || only.includes(c[0])).flatMap(([id, x, L]) => [[id + '_a', x + 1.6, -1.6, 72, -0.06], [id + '_b', x + L - 1.6, -2.3, -108, -0.06], [id + '_n', x + L * 0.5, -1.3, 0, -0.05], [id + '_s', x + L * 0.5, -2.8, 180, -0.05]]);
  for (const [n, x, z, y, p] of V) { await T.ev(({ x, z, y, p }) => window.__TC3D.api('city').rooms().walkTo(x, z, (y * Math.PI) / 180, 0, p), { x, z, y, p }); await T.step(50); await T.snap(`${out}/${n}.jpg`); }
  console.log(JSON.stringify(await T.ev(() => { const R = window.__TC3D.api('city').rooms(); return { ...R.stats(), x: R.R().exp && R.R().exp.info() }; })), 'errors', T.errors.length);
} finally { await T.close(); }
