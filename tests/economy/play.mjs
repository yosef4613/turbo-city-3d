#!/usr/bin/env node
// משחק רצוף אחד בלי קפיצות: כסף מעבודה, הולכים ברגל לחנות, נכנסים מהדלת, קונים בלוח שבפנים, מקבלים הכנסה, משדרגים, יוצאים,
// הולכים ברחוב לחנות השנייה (סוליה ← שולחן העיר, כ-70 מ'), נכנסים וקונים גם אותה. המקשים — קדימה ו-F; הכיוון — מצלמת ההליכה.
// הדרך: חיפוש מסלול על רשת של 0.75 מ' סביב הבניינים; ההליכה עצמה עם ההתנגשויות של המשחק. TC3D_DIST — הבנייה. --shots <dir>
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SH = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&tod=10');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  const ev = (f, a) => page.evaluate(f, a);
  const shot = async (n) => { if (SH) { await page.waitForTimeout(700); await page.screenshot({ path: path.join(SH, n + '.jpg'), type: 'jpeg', quality: 80 }); } };
  await ev(() => {
    const T = window.__TC3D, A = (id) => T.api(id), P = A('player'), C = A('city'), E = A('economy');
    const nap = (ms) => new Promise((r) => setTimeout(r, ms));
    T.settings.set('quality', 'low'); T.step(5); P.exit(); T.step(120);
    const wall = new Map();
    const blocked = (x, z) => {
      const k = Math.round(x * 4) + ',' + Math.round(z * 4); if (wall.has(k)) return wall.get(k);
      let b = false;
      for (const [ox, oz] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) for (const q of C.polysNear(x + ox, z + oz, 0.3) || []) {
        const R = q.ring; let i = false; for (let a = 0, c = R.length - 1; a < R.length; c = a++) if ((R[c][1] > z + oz) !== (R[a][1] > z + oz) && x + ox < ((R[a][0] - R[c][0]) * (z + oz - R[c][1])) / (R[a][1] - R[c][1]) + R[c][0]) i = !i;
        if (i) b = true;
      }
      wall.set(k, b); return b;
    };
    function route(a, b) {
      const G = 0.75, id = (i, j) => i * 100003 + j, S = [Math.round(a.x / G), Math.round(a.z / G)], Q = [Math.round(b.x / G), Math.round(b.z / G)];
      const from = new Map([[id(...S), null]]); let F = [S];
      for (let n = 0; F.length && n < 60000; n++) {
        const N = [];
        for (const c of F) {
          if (Math.hypot(c[0] - Q[0], c[1] - Q[1]) < 1.5) { const L = [b]; for (let p = c; p; p = from.get(id(...p))) L.unshift({ x: p[0] * G, z: p[1] * G }); return L; }
          for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const q = [c[0] + i, c[1] + j], k = id(...q);
            if (from.has(k) || Math.hypot(q[0] - S[0], q[1] - S[1]) > 260 || blocked(q[0] * G, q[1] * G)) continue;
            from.set(k, c); N.push(q);
          }
        }
        F = N;
      }
      return null;
    }
    const aim = (x, z) => { const p = P.position(); P.view(Math.atan2(x - p.x, -(z - p.z)), 0); };
    window.PLAY = {
      st: () => ({ money: E.money(), own: E.businesses().filter((b) => b.owned).map((b) => b.id) }),
      /** הולכים אל נקודה מול הדלת, ואז פנימה. מחזיר {in, walked (מ'), far (הקפיצה הגדולה ביותר בין שני צעדים)} */
      async walkIn(id) {
        const d = E.asset(id).door, I = C.inside(), goal = { x: d[0] + d[2] * 1.3, z: d[1] + d[3] * 1.3 }, p0 = P.position(), L = route(p0, goal);
        if (!L) return { err: 'אין מסלול' };
        let walked = 0, far = 0, last = P.position(), i = 0, stuck = 0;
        T.input.hold('up');
        for (let n = 0; n < 1500 && !I.inside(); n++) {
          const p = P.position(), t = L[Math.min(i, L.length - 1)];
          if (i < L.length && Math.hypot(t.x - p.x, t.z - p.z) < 0.9) { i++; continue; }
          if (i >= L.length) aim(d[0] - d[2] * 2, d[1] - d[3] * 2); else aim(t.x, t.z);
          T.step(4);
          const q = P.position(), s = Math.hypot(q.x - last.x, q.z - last.z); walked += s; far = Math.max(far, s); last = q;
          stuck = s < 0.02 ? stuck + 1 : 0;
          if (stuck > 12) { P.view(Math.atan2(t.x - p.x, -(t.z - p.z)) + (n % 2 ? 1.2 : -1.2), 0); T.step(24); last = P.position(); stuck = 0; } // מישהו או משהו עומד בדרך — עוקפים
          if (n % 6 === 0) await nap(4);
        }
        T.input.release('up');
        for (let n = 0; n < 60 && I.state() !== 'in'; n++) { T.step(4); await nap(20); }
        T.step(30);
        return { in: I.inside(), brand: I.stats().brand, walked: Math.round(walked), far: Math.round(far * 100) / 100, line: Math.round(Math.hypot(goal.x - p0.x, goal.z - p0.z)) };
      },
      async board(re) {
        const I = C.inside(), a = I.actions().find((q) => q.id === 'owner'); if (!a) return { err: 'אין לוח בחנות' };
        I.walkTo(a.x, a.z); T.step(20); T.input.tap('action'); T.step(6);
        const m = I.menu(), c = I.choose(new RegExp(re)); T.step(12); await nap(60);
        for (let n = 0; n < 200 && I.state() !== 'in'; n++) { T.step(4); await nap(20); }
        return { menu: m && m.options, chose: c };
      },
      async out() {
        const I = C.inside(); I.closeMenu && I.closeMenu(); A('ui').closeChoice(); T.step(4);
        I.walkTo(0, 1.9, 0); T.step(4); T.input.hold('up');
        for (let n = 0; n < 200 && I.state() !== 'out'; n++) { T.step(4); await nap(12); }
        T.input.release('up'); T.step(30);
        return !I.inside() && P.controlEnabled();
      },
    };
    T.emit('story:chapter', { chapter: 2 });
    const d = E.asset('sole').door; P.teleport(d[0] + d[2] * 9 , d[1] + d[3] * 9, 0); T.step(30); // נקודת ההתחלה; מכאן — רק הליכה
  });
  const s0 = await ev(() => PLAY.st());
  await ev(() => { for (let i = 0; i < 4; i++) window.__TC3D.emit('job:completed', { job: 'taxi', distance: 1500, smooth: 0.5 }); });
  const s1 = await ev(() => PLAY.st()); ok('ארבע נסיעות מונית מכניסות כסף', s1.money > s0.money + 1500, `₪${s0.money} → ₪${s1.money}`);
  const w1 = await ev(() => PLAY.walkIn('sole')); ok('הולכים לסוליה ונכנסים מהדלת', w1.in && w1.brand === 'sole', JSON.stringify(w1));
  const b1 = await ev(() => PLAY.board('לקנות')), s2 = await ev(() => PLAY.st()); ok('קונים בלוח שבתוך החנות', s2.own.includes('sole') && s2.money < s1.money, JSON.stringify([b1.chose || b1, s2]));
  await shot('play_1');
  await ev(() => window.__TC3D.step(2 * 3600)); const s3 = await ev(() => PLAY.st()); ok('שעתיים במשחק — יש הכנסה', s3.money > s2.money, `+₪${s3.money - s2.money}`);
  const u = await ev(() => PLAY.board('לשדרג')), lv = await ev(() => window.__TC3D.api('economy').level('sole')); ok('משדרגים לרמה 2', lv === 2, u.chose || JSON.stringify(u));
  await page.waitForTimeout(2500); await ev(async () => { const I = window.__TC3D.api('city').inside(); for (let n = 0; n < 400 && I.state() !== 'in'; n++) { window.__TC3D.step(4); await new Promise((r) => setTimeout(r, 25)); } }); // החדר נבנה מחדש אחרי השדרוג
  const o1 = await ev(() => PLAY.out()); ok('יוצאים בהליכה, והשליטה אצל השחקן', o1, JSON.stringify(await ev(() => [window.__TC3D.api('city').inside().state(), window.__TC3D.api('city').inside().pos(), window.__TC3D.api('player').controlEnabled()])));
  await shot('play_2');
  const w2 = await ev(() => PLAY.walkIn('table')); ok('הולכים ברחוב לשולחן העיר ונכנסים, בלי קפיצה', w2.in && w2.brand === 'table' && w2.walked >= w2.line * 0.9 && w2.far < 1, JSON.stringify(w2));
  const b2 = await ev(() => PLAY.board('לקנות')), s4 = await ev(() => PLAY.st()); ok('קונים גם אותה', s4.own.includes('table'), JSON.stringify([b2.chose || b2, s4]));
  await shot('play_3');
  ok('יוצאים', await ev(() => PLAY.out()));
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 2).join(' | '));
} finally { await browser.close(); server.close(); }
console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר');
process.exit(bad ? 1 : 0);
