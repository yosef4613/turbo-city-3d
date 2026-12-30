#!/usr/bin/env node
// כל הדלתות בהליכה, במקלדת אמיתית (כלל הבעלים 23.12): טרמינל (כל הדלתות), קניון, מגדל הרקיע, מוסך (כל שלב), הבית, בית השכן.
// בכל דלת 3 פעמים ברצף: W פנימה → W בפנים → מסתובבים (D, כמו שחקן) → W החוצה → W עוד כמה צעדים בחוץ. בלי כפתור, בלי להיזרק
// חזרה, שליטה אחרי היציאה, ובלי הנחיה "להיכנס / לצאת". בחוץ הסיבוב לדלת הוא teleport במקום (במקום תזוזת עכבר).
// משלים את tests/home/walkdoors.mjs (כל רמות הבית, 10 חזרות, קלט וירטואלי) — כאן גם הטרמינל, הקניון והמגדל ובמקשים אמיתיים.
// node tests/world/doors_walk.mjs [--no-build] [--only=terminal,mall,skytower,garage,home,neighbor] [--shots]
import { spawnSync } from 'node:child_process';
import { start, ROOT, DIST } from '../qa/world/lib.mjs';

if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = (k) => !only.length || only.includes(k);
const SHOT = process.argv.includes('--shots');
let n = 0, bad = 0;
const ok = (name, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const g = await start({ view: SHOT ? [960, 540] : [320, 180], query: 'nosave&nomenu&tod=12' });
await g.page.setDefaultTimeout(240000);

await g.ev(() => {
  const T = window.__TC3D;
  const home = () => T.api('home'), gar = () => T.api('growth').interior(), city = () => T.api('city');
  const P = {
    terminal: (i) => { const a = city().terminal(); return { sill: a.sills()[i], state: () => a.state(), pos: () => a.pos() }; },
    mall: () => { const a = city().mall(); return { sill: a.sill(), state: () => a.state(), pos: () => a.pos() }; },
    skytower: () => { const a = city().skytower(); return { sill: a.sill(), state: () => (a.inside() ? (a.in() ? 'in' : 'entering') : 'out'), pos: () => (a.in() ? a.in().pos() : null) }; },
    garage: (place, i) => { const a = gar(), gt = a.places().find((p) => p.id === place).gates[i]; return { sill: { x: gt.sill.x, z: gt.sill.z, out: gt.out }, state: () => a.state(), pos: () => a.pos() }; },
    home: () => { const H = home(); return { sill: H.sill(), state: () => (H.info().inside ? 'in' : 'out'), pos: () => H.walker() }; },
    neighbor: () => { const N = home().neighbor; return { sill: N.sill(), state: () => (N.info().inside ? 'in' : 'out'), pos: () => T.state().home.walker }; },
  };
  const D = (window.__D = { cur: null });
  D.set = (k, args) => { D.cur = P[k](...args); return { x: D.cur.sill.x, z: D.cur.sill.z, out: D.cur.sill.out }; };
  D.prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : ''; };
  const bad = [];
  // צעדים עד שהתנאי מתקיים (המקש כבר לחוץ). תנאים: in / out (גמר המעבר) · moved (התרחק d מ') · yaw · past (מעבר לסף בחוץ)
  D.until = async (cond, a, max) => {
    const pl = T.api('player'), S = D.cur.sill;
    let k = 0, p0 = null;
    const q = () => { const s = D.cur.state(); if (cond === 'in' || cond === 'out') return s === cond && (cond === 'in' || pl.controlEnabled());
      if (cond === 'moved') { const p = D.cur.pos(); if (!p || s !== 'in') return true; if (!p0) p0 = { x: p.x, z: p.z }; return Math.hypot(p.x - p0.x, p.z - p0.z) > a; }
      if (cond === 'yaw') { const p = D.cur.pos(); return !p || Math.abs(Math.atan2(Math.sin(p.yaw - a), Math.cos(p.yaw - a))) < 0.05; }
      if (cond === 'past') { const p = pl.position(); return s !== 'out' || (p.x - S.x) * S.out[0] + (p.z - S.z) * S.out[1] > a; }
      return false; };
    for (; k < max && !q(); k++) {
      if (k % 15 === 14) T.step(1); else T.stepOnly(1); // ציור בתוכנה הוא היקר — מציירים רק חלק מהצעדים
      const s = D.cur.state();
      if (k % 6 === 0 || (s !== 'out' && s !== 'in')) { const t = D.prompt(); if (/להיכנס|לצאת|כניסה|יציאה/.test(t) && !bad.includes(t)) bad.push(t); await new Promise((r) => setTimeout(r, s === 'out' || s === 'in' ? 0 : 10)); }
    }
    return q();
  };
  D.bad = () => bad.splice(0);
});

const until = (cond, a, max = 600) => g.ev(([c, a, m]) => window.__D.until(c, a, m), [cond, a, max]);
const withKey = async (key, fn) => { await g.page.keyboard.down(key); try { return await fn(); } finally { await g.page.keyboard.up(key); await g.step(2); } };

async function door(label, key, args, shot) {
  const S = await g.ev(([k, a]) => window.__D.set(k, a), [key, args]);
  const hIn = Math.atan2(-S.out[0], S.out[1]);
  await g.ev(([S, h, d]) => { const T = window.__TC3D, P = T.api('player'); if (P.mode() === 'drive') { P.exit(); T.step(90); } P.teleport(S.x + S.out[0] * d, S.z + S.out[1] * d, (h + 6.2831853) % 6.2831853); T.step(20); }, [S, hIn, /neighbor/.test(key + JSON.stringify(args)) ? 3.4 : 5]); // בבית השכן הגדר של החצר 4 מ' מהדלת
  const log = []; let done = 0; const t0 = Date.now();
  for (let k = 0; k < 3; k++) {
    await g.ev((h) => { const T = window.__TC3D, P = T.api('player'), p = P.position(); P.teleport(p.x, p.z, (h + 6.2831853) % 6.2831853); T.step(5); }, hIn);
    if (!(await withKey('KeyW', () => until('in', 0, 1500)))) { log.push(`כניסה ${k}: לא נכנסים ${JSON.stringify(await g.ev(() => ({ s: window.__D.cur.state(), p: window.__TC3D.api('player').position() })))}`); break; }
    const y0 = await g.ev(() => window.__D.cur.pos().yaw);
    if (shot && k === 0) { await g.step(40); await g.shot(shot + '_in'); }
    await withKey('KeyW', () => until('moved', 2, 200));
    if ((await g.ev(() => window.__D.cur.state())) !== 'in') { log.push(`${k}: נזרק החוצה`); break; }
    await withKey('KeyD', () => until('yaw', y0 + Math.PI, 300));
    if (!(await withKey('KeyW', () => until('out', 0, 1500)))) { log.push(`יציאה ${k}: לא יוצאים ${JSON.stringify(await g.ev(() => window.__D.cur.pos()))}`); break; }
    if (shot && k === 0) { await g.step(40); await g.shot(shot + '_out'); }
    const before = await g.ev(() => window.__TC3D.api('player').position());
    await withKey('KeyW', () => until('past', 3.5, 150));
    const r = await g.ev(() => { const T = window.__TC3D, P = T.api('player'); return { s: window.__D.cur.state(), p: P.position(), m: P.mode() }; });
    const went = Math.hypot(r.p.x - before.x, r.p.z - before.z);
    if (r.s !== 'out') { log.push(`${k}: נזרק חזרה פנימה`); break; }
    if (r.m !== 'foot' || went < 1) { log.push(`${k}: אין שליטה אחרי היציאה (${r.m}, זז ${went.toFixed(2)})`); break; }
    done++;
  }
  const prompts = await g.ev(() => window.__D.bad());
  ok(`${label}: 3 כניסות ויציאות ב-W`, done === 3, log.join(' · ') + ` (${Math.round((Date.now() - t0) / 1000)} שנ')`);
  ok(`${label}: בלי הנחיית כניסה/יציאה`, !prompts.length, prompts.join(' | '));
}

try {
  if (want('terminal')) for (let i = 0; i < 4; i++) await door(`טרמינל, דלת ${i + 1}/4`, 'terminal', [i], i === 0 || i === 3 ? 'terminal' + i : '');
  if (want('mall')) await door('קניון', 'mall', [], 'mall');
  if (want('skytower')) await door('מגדל הרקיע', 'skytower', [], 'skytower');
  if (want('neighbor')) await door('בית השכן', 'neighbor', [], 'neighbor');
  if (want('home')) for (const lv of [1, 4, 8]) { await g.ev((lv) => { const T = window.__TC3D; T.api('home').setLevels(lv, lv); T.step(5); }, lv); await door(`הבית שלי, רמה ${lv}`, 'home', [], 'home' + lv); }
  if (want('garage')) for (const [stage, list] of [[1, [['old', 0]]], [2, [['old', 0]]], [3, [['branch', 0]]], [4, [['old', 0], ['compound', 0]]], [5, [['compound', 0], ['showroom', 0], ['fast', 0]]]]) {
    await g.ev((s) => { const T = window.__TC3D; T.api('growth').setStage(s); T.step(30); }, stage);
    for (const [pl, i] of list) await door(`מוסך שלב ${stage}, ${pl}`, 'garage', [pl, i], `garage${stage}_${pl}`);
  }
  ok('בלי שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 3).join(' | '));
} catch (e) { ok('ריצה', false, e.stack.slice(0, 600)); }
await g.end();
console.log(`\n${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
