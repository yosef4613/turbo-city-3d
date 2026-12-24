#!/usr/bin/env node
// בית השכן (דגם 7): עוברים ברגל, במקש ההליכה, בכל 33 החללים ובכל נקודות המבט; כל ארבע הדלתות החיצוניות, הדלתות הפנימיות והארונות (E).
// המסלול מחושב על מפת ההליכה, אבל ההליכה עצמה אמיתית: פונים ליעד הבא ומחזיקים "קדימה" — קיר, דלת או מדרגה שנתקעים בהם מפילים את הבדיקה.
// שימוש: node tests/home/rooms7.mjs [--no-build] [--only=basement|ground|out|doors]   (הבנייה — ל-TC3D_DIST או ל-dist)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
// [שם, קומה, minX, minZ, maxX, maxZ] — בפנים
const IN = [
  ['מבואה', 0, -7.93, 0.0, -5.73, 2.06], ['סלון ומטבח', 0, -5.6, 1.7, 0.19, 7.0], ['שירותי אורחים', 0, -7.24, -1.17, -5.59, 0], ['חדר משפחה', 0, -4.5, -5.13, 0.2, -0.12], ['רחצה במרתף', 0, -7.24, -2.72, -4.59, -1.17], ['מחסן', 0, -3.9, -9.23, -2.32, -5.13], ['חדר אורחים', 0, -6.7, -9.23, -3.9, -5.13], ['פינת אוכל', 0, -5.08, 8.2, 0.17, 10.39],
  ['פרוזדור עליון', 1, -4.5, -0.41, 0.09, 4.8], ['חדר שינה 1', 1, -7.08, -3.46, -3.6, -0.38], ['חדר שינה 2', 1, -2.53, -5.26, 0.18, -2.06], ['רחצת יחידה 1', 1, -2.53, -2.06, 0.18, -0.41], ['שירותים ליד הכביסה', 1, -5.05, 4.82, -2.96, 6.57], ['חדר שינה 3', 1, -7.9, 3.92, -4.5, 6.62], ['חדר שינה 4', 1, -7.9, 1.92, -3.66, 3.92], ['רחצת יחידה 2', 1, -2.66, 1.64, 0.09, 3.44], ['חדר שינה 5', 1, -7.9, -0.38, -3.66, 1.92],
  ['חדר ההורים', 1, -2.95, 3.5, 0.09, 7.7], ['מרפסת', 1, -5.05, 7.85, 0.11, 8.82], ['סלון עליון', 1, -6.73, -9.6, -2.23, -5.6], ['פרוזדור צפוני', 1, -3.58, -4.35, -2.55, -0.45], ['רחצה עליונה', 1, -6.73, -5.56, -4.34, -3.46], ['חדר כביסה', 1, -5.05, 6.6, -2.96, 7.7], ['חדר קטן', 1, -2.23, -7.43, -0.78, -5.3], ['חדר ארונות', 1, -2.23, -9.6, -0.78, -7.45],
];
// בחוץ: [שם, מאיזו דלת יוצאים, גובה, מלבן]
const OUT = [
  ['חצר', 1, 0, -12.7, 2.1, -5.1, 9.6], ['גינה', 1, 0, -13.1, 9.7, -3.7, 12.2], ['חצר מרוצפת', 0, 0, -11.8, -4.5, -7.4, 2.0], ['רצועה דרומית', 1, 0, -5.1, 10.45, 0, 11.9], ['פינת הזית', 1, 0, -13.6, 7.0, -12.2, 12.2],
  ['חצר עליונה', 2, 2.9, -9.0, -9.5, -6.7, -3.6], ['רחבה', 3, 2.9, -9.9, -15.9, -0.8, -9.6], ['חצר צפונית', 2, 2.9, -9.9, -9.5, -8.1, -7.9],
];
// נקודות המבט של הדגם: [שם, קומה, x, z] — מגיעים ברגל למקום הפנוי הקרוב
const VIEWS = [['סלון', 0, -2.1, 4.7], ['חדר משפחה', 0, -3.1, -3.3], ['פינג־פונג', 0, -3.8, -1.8], ['קיר טיפוס', 0, -5.0, -4.0], ['ספרייה', 0, -2.9, 4.5], ['נטילת ידיים', 0, -3.0, 6.2], ['ספסל ליד החלון', 0, -5.6, 2.9], ['חדר אורחים', 0, -4.4, -6.2], ['פינת אוכל', 0, -4.1, 8.5], ['מדרגות פנים', 0, -1.4, 0.4], ['חדר ההורים', 1, -2.4, 5.7], ['מטבח עליון', 1, -3.4, -7.0], ['סלון עליון', 1, -5.0, -8.6], ['מרפסת', 1, -3.9, 8.3]];
const OUTV = [['חצר ופרגולה', 1, 0, -8.6, 5.0], ['רצועת שתילה', 1, 0, -11.5, 4.0], ['מדרגות חוץ', 0, 1.45, -10.0, -6.2], ['פרגולה עליונה', 2, 2.9, -7.9, -5.4]];

const results = [], ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(300000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&tod=12&rq=low');
  await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
  await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), H = T.api('home'), N = H.neighbor, map = N.map(), C = 0.05;
    try { T.api('police').setEnabled(false); T.api('traffic').setDensity(0); } catch { /* */ }
    const norm = (h) => ((h % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), breathe = () => new Promise((r) => setTimeout(r, 0));
    // מסלול על המפה בצעדי 5 ס"מ; ins — בפנים או בחוץ. goal(x, z, h) → הגענו
    const route = (s, ins, goal) => {
      const K = (i, j, h) => (i + 400) * 4000 + j + 2000 + (h > 1.45 ? 5e7 : 0) + (h > 0.5 && h < 2.6 ? 2e8 : 0), i0 = Math.round(s.x / C), j0 = Math.round(s.z / C), Q = [[i0, j0, s.h, -1]], seen = new Set([K(i0, j0, s.h)]);
      for (let q = 0; q < Q.length; q++) { const [i, j, h] = Q[q]; if (goal(i * C, j * C, h)) { const L = []; for (let k = q; k >= 0; k = Q[k][3]) L.push([Q[k][0] * C, Q[k][1] * C, Q[k][2]]); return L.reverse(); } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = (i + a) * C, z = (j + b) * C, n = map.height(x, z, h, 0.35, 0.35); if (n == null || map.inside(x, z, n) !== ins || map.height(x - a * C * 0.5, z - b * C * 0.5, h, 0.35, 0.35) == null) continue; const k = K(i + a, j + b, n); if (seen.has(k)) continue; seen.add(k); Q.push([i + a, j + b, n, q]); } }
      return null;
    };
    const stop = () => { T.input.release('up'); T.input.release('boost'); };
    const follow = async (L, pos, face) => { // הולכים אל נקודה ~0.35 מ' קדימה במסלול
      let k = 0, still = 0, last = null; T.input.hold('up'); T.input.hold('boost');
      for (let n = 0; n < 4000; n++) {
        const p = pos(); if (!p) { stop(); return 'יצא מהמקום'; }
        while (k < L.length - 1 && Math.hypot(L[k][0] - p.x, L[k][1] - p.z) < 0.14) k++;
        const e = L[L.length - 1]; if (Math.hypot(e[0] - p.x, e[1] - p.z) < 0.3) { stop(); return ''; }
        face(Math.atan2(L[k][0] - p.x, -(L[k][1] - p.z))); T.step(2);
        still = last && Math.hypot(last.x - p.x, last.z - p.z) < 0.004 ? still + 1 : 0; last = { x: p.x, z: p.z }; if (still > 60) { stop(); return `נתקע ב-${p.x.toFixed(2)}, ${p.z.toFixed(2)}, ${p.h.toFixed(2)}`; }
        if (n % 30 === 0) await breathe();
      }
      stop(); return 'לא הגיע בזמן';
    };
    const w = () => T.state().home.walker, ipos = () => { const s = w(); return s && { x: s.x, z: s.z, h: s.h }; }, iface = (y) => { const s = w(); H.walkTo(s.x, s.z, y); };
    const opos = () => { if (H.inside()) return null; const p = P.position(), l = N.toLocal(p.x, p.z); return { x: l.x, z: l.z, h: p.y - N.info().base }; }, oface = (y) => { const p = P.position(); P.teleport(p.x, p.z, norm(y - N.info().rotY), p.y); };
    window.__in = async (goal) => { if (!N.info().inside) N.enter(0); T.step(3); const L = route(ipos(), true, goal); if (!L) return { err: 'אין מסלול' }; const err = await follow(L, ipos, iface), s = w(); return { err, at: s && [s.x, s.z, s.h], len: +(L.length * C).toFixed(1) }; };
    window.__out = async (door, goal) => { if (!N.info().inside) N.enter(door); T.step(2); N.exit({ door }); T.step(20); const L = route(opos(), false, goal); if (!L) return { err: 'אין מסלול', from: opos() }; const err = await follow(L, opos, oface), s = opos(); return { err, at: s && [+s.x.toFixed(2), +s.z.toFixed(2), +s.h.toFixed(2)], len: +(L.length * C).toFixed(1) }; };
  });
  const rect = `(x0, z0, x1, z1, y) => (x, z, h) => Math.abs(h - y) < 0.4 && x > x0 && x < x1 && z > z0 && z < z1`;
  const s0 = await page.evaluate(() => ({ st: window.__TC3D.statuses().home, n: window.__TC3D.api('home').neighbor.info() }));
  ok('הבית עלה עם המפה והרשת הקרובה', s0.st === 'ok' && s0.n.near, JSON.stringify(s0.n));
  if (!only || only === 'basement' || only === 'ground') {
    const F = only === 'basement' ? 0 : only === 'ground' ? 1 : -1;
    const deep = (d) => Math.min(0.6, d * 0.25); // לא רק הסף: עד 60 ס"מ בתוך החדר
    for (const [name, f, x0, z0, x1, z1] of IN) { if (F >= 0 && f !== F) continue; const alone = name === 'חדר ארונות'; if (alone) await page.evaluate(() => { const N = window.__TC3D.api('home').neighbor; N.exit(); N.enter(3); }); const r = await page.evaluate(`window.__in((${rect})(${x0 + deep(x1 - x0)}, ${z0 + deep(z1 - z0)}, ${x1 - deep(x1 - x0)}, ${z1 - deep(z1 - z0)}, ${f * 2.9}))`); ok('חלל: ' + name, !r.err && r.at && r.at[0] > x0 - 0.05 && r.at[0] < x1 + 0.05 && r.at[1] > z0 - 0.05 && r.at[1] < z1 + 0.05, JSON.stringify(r)); if (alone) await page.evaluate(() => { const N = window.__TC3D.api('home').neighbor; N.exit(); N.enter(0); }); } // לחדר הזה נכנסים רק מהרחבה, בדלת הצפונית
    for (const [name, f, x, z] of VIEWS) { if (F >= 0 && f !== F) continue; const r = await page.evaluate(`window.__in((x, z, h) => ${name === 'מדרגות פנים' ? 'h > 0.6 && h < 1.6' : `Math.abs(h - ${f * 2.9}) < 0.4`} && Math.hypot(x - ${x}, z - ${z}) < 0.8)`); ok('נקודת מבט: ' + name, !r.err, JSON.stringify(r)); }
  }
  if (!only || only === 'out') {
    for (const [name, d, y, x0, z0, x1, z1] of OUT) { const r = await page.evaluate(`window.__out(${d}, (${rect})(${x0 + 0.15}, ${z0 + 0.15}, ${x1 - 0.15}, ${z1 - 0.15}, ${y}))`); ok('חלל בחוץ: ' + name, !r.err, JSON.stringify(r)); }
    for (const [name, d, y, x, z] of OUTV) { const r = await page.evaluate(`window.__out(${d}, (x, z, h) => Math.abs(h - ${y}) < 0.5 && Math.hypot(x - ${x}, z - ${z}) < 1)`); ok('נקודת מבט בחוץ: ' + name, !r.err, JSON.stringify(r)); }
    // מהשביל: עולים בשער לחצר, במדרגות החוץ לרחבה, וחזרה
    const g = await page.evaluate(`(async () => { const a = await window.__out(0, (x, z, h) => h > 2.7 && z < -11 && x < -5); return a; })()`); ok('מהכניסה במדרגות החוץ אל הרחבה', !g.err, JSON.stringify(g));
  }
  if (!only || only === 'doors') {
    const d = await page.evaluate(async () => { // כל דלת חיצונית: יוצאים בהליכה, עומדים מחוץ לה, ונכנסים חזרה בהליכה
      const T = window.__TC3D, H = T.api('home'), N = H.neighbor, P = T.api('player'), R = [];
      const wait = async (c) => { for (let i = 0; i < 400 && !c(); i++) { T.step(1); await new Promise((r) => setTimeout(r, 5)); } return c(); };
      for (let i = 0; i < 4; i++) {
        if (N.info().inside) { N.exit(); T.step(3); } N.enter(i); T.step(5); const id = N.exits()[i], S = N.sill(i), o = S.inside.out, yaw = Math.atan2(o[0], -o[1]), w = T.state().home.walker; let e = '';
        H.walkTo(w.x, w.z, yaw); T.input.hold('up'); for (let k = 0; k < 300 && N.info().inside; k++) T.step(2); T.input.release('up'); if (!(await wait(() => !N.info().inside))) { R.push(id + ': לא יצא'); continue; }
        T.step(20); const p = P.position(), dOut = (p.x - S.x) * S.out[0] + (p.z - S.z) * S.out[1], dy = p.y - S.y; if (dOut < 0.4 || Math.abs(dy) > 0.4) e = `אחרי היציאה: ${dOut.toFixed(2)} מ' מהסף, גובה ${dy.toFixed(2)}`;
        await new Promise((r) => setTimeout(r, 1300)); const h = Math.atan2(-S.out[0], S.out[1]); P.teleport(p.x, p.z, ((h % 6.2832) + 6.2832) % 6.2832, p.y); T.step(70); T.input.hold('up'); let op = 0; for (let k = 0; k < 400 && !N.info().inside; k++) { T.step(2); op = Math.max(op, N.sill(i).amount); } T.input.release('up'); if (!(await wait(() => N.info().inside))) { const q = P.position(); e += ` לא נכנס חזרה (${((q.x - S.x) * S.out[0] + (q.z - S.z) * S.out[1]).toFixed(2)})`; }
        R.push(id + ': ' + (e || 'עבר, הדלת ' + op.toFixed(2)));
      }
      return R;
    });
    ok('ארבע הדלתות החיצוניות, הלוך ושוב בהליכה', d.every((x) => /עבר/.test(x)), d.join(' · '));
    const m = await page.evaluate(async () => { // הדלתות הפנימיות נפתחות לבד; כל ארון ומגירה — ב-E, מהמקום הפנוי הקרוב מולם
      const T = window.__TC3D, H = T.api('home'), N = H.neighbor, map = N.map(); if (!N.info().inside) N.enter(0); T.step(3);
      const bad = [], badM = []; let nd = 0, nm = 0;
      for (const p of N.parts()) {
        const y = p.f === 'ground' ? 2.9 : 0; let done = false;
        if (!p.u) { const q = map.near(p.c[0], p.c[2], y, 1.1, (x, z, h) => map.inside(x, z, h)); if (q) { H.walkTo(q.x, q.z, 0, p.f); T.step(40); done = N.parts().find((o) => o.i === p.i).t > 0.95; } if (done) nd++; else bad.push(p.i + ':' + p.c); continue; }
        for (let r = 0.25; r < 1.8 && !done; r += 0.2) for (let a = 0; a < 6.28 && !done; a += 0.6) { const x = p.c[0] + Math.cos(a) * r, z = p.c[2] + Math.sin(a) * r, h = map.height(x, z, y, 0.35, 0.35); if (h == null || !map.inside(x, z, h)) continue; { H.walkTo(x, z, Math.atan2(p.c[0] - x, -(p.c[2] - z)), p.f); T.step(1); const A = N.acts(); if (!A || !A.col.includes(p.i)) continue; for (let k = 0; k < 8 && !done; k++) { T.input.tap('use'); T.step(3); done = !!N.parts().find((o) => o.i === p.i).to; } T.step(34); done = done && N.parts().find((o) => o.i === p.i).t > 0.95; for (let k = 0; k < 9 && N.parts().some((o) => o.u && o.to); k++) { T.input.tap('use'); T.step(3); } done = done && !N.parts().some((o) => o.u && o.to); } }
        if (done) nm++; else badM.push(p.i + ' ' + p.u + ' ' + p.c.map((v) => v.toFixed(1)));
      }
      return { nd, nm, bad, badM };
    });
    ok('הדלתות נפתחות לבד כשמתקרבים', m.nd >= 24 && !m.bad.length, `${m.nd} · ${m.bad.join(' | ')}`);
    ok('הארונות והמגירות נפתחים ונסגרים ב-E', m.nm >= 56, `${m.nm} מתוך ${m.nm + m.badM.length} · לא: ${m.badM.join(' | ')}`);
  }
  ok('בלי שגיאות קונסול', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e && e.message); } finally { await browser.close(); server.close(); }
const f = results.filter((r) => !r).length; console.log(f ? `נכשלו ${f} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`); process.exit(f ? 1 : 0);
