#!/usr/bin/env node
// סיבוב קניות רצוף, במקלדת בלבד: בגדים, נעליים, משקפיים, מספרה, כובעים, כלי בית ותיקים — במשחק אחד, בלי טעינה באמצע.
// בכל חנות: W אל הדלת ופנימה · W/A/D עד הדלפק (סביב הרהיטים) · F · ספרות בתפריט · הליכה חזרה והחוצה. בין חנות לחנות — קפיצה אל המדרכה שמולה.
// אחרי כל יציאה בודקים שמה שקנה עליו או בידו, ושגם מה שקנה קודם נשאר. ‎--shots <תיקייה>‎ — תמונה מכל חנות.
// שימוש: node tests/inside/tour.mjs [--no-build] [--shots <תיקייה>] [--q low]   (‎TC3D_DIST=<בנייה>)
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), SH = opt('--shots', null), Q = opt('--q', 'low');
if (!av.includes('--no-build')) execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
if (SH) fs.mkdirSync(SH, { recursive: true });
let bad = 0, n = 0; const ok = (t, v, x) => { n++; if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t + (x !== undefined ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); return v; };
// brand · מה לבחור בתפריט, לפי הסדר · slot — איפה זה על יוסף (או bag / parcel)
const SHOPS = [
  { b: 'dept', name: 'הבגדים', slot: 'shirt', pick: [/^חולצ.*₪/] }, { b: 'sole', name: 'הנעליים', slot: 'shoes', pick: [/נעלי עור חומות|₪/] }, { b: 'eyes', name: 'המשקפיים', slot: 'glasses', pick: [/^משקפיים.*₪/] }, { b: 'haircut', name: 'המספרה', slot: 'hair', pick: [/^שיער|תספורת|₪/, /₪/] },
  { b: 'hats', name: 'הכובעים', slot: 'hat', pick: [/רחבת שוליים/] }, { b: 'homeware', name: 'כלי הבית', slot: 'parcel', pick: [/סט סירים/] }, { b: 'bags', name: 'התיקים', slot: 'bag', pick: [/מזוודה גדולה/] },
];
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: SH ? { width: 960, height: 540 } : { width: 480, height: 270 } }), errs = []; page.setDefaultTimeout(120000); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /העסק/.test(m.text()))) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${server.url}?test&keys&nosave&nomenu&quality=${Q}&tod=12`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const ev = (f, a) => page.evaluate(f, a), step = (k) => ev((k) => window.__TC3D.stepOnly(k), k);
  await ev(() => {
    const T = window.__TC3D, A = T.api, H = window.__H = { I: () => A('city').inside(), P: () => A('player') };
    try { A('traffic').setDensity(0); } catch { /* */ } try { A('police').setEnabled(false); } catch { /* */ } T.step(5); if (H.P().mode() === 'drive') { H.P().exit(); T.step(60); } A('economy').add(9000, 'test');
    H.state = () => { const P = H.P(), W = P.wardrobe, B = P.belongings; return { in: H.I().state(), pos: H.I().pos(), menu: H.I().menu(), worn: W.worn(), busy: W.busy(), bag: P.bag(), held: B.held(), home: B.list('home').length, money: A('economy').money() }; };
    H.da = (p, t) => { const a = Math.atan2(t.x - p.x, -(t.z - p.z)) - p.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
    // המסלול בתוך החדר: רשת של 0.25 מ' לפי ההתנגשויות האמיתיות, מקוצר לקטעים ישרים. כאן רק מחשבים — הולכים במקשים
    H.route = (x, z, r) => {
      const I = H.I(), s = I.pos(), C = 0.25, key = (i, j) => i + ',' + j, first = { i: 0, j: 0, x: s.x, z: s.z, from: null }, seen = new Set([key(0, 0)]), q = [first]; let goal = first, bd = 1e9;
      const clear = (a, b) => { const k = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05), nx = -(b.z - a.z), nz = b.x - a.x, l = Math.hypot(nx, nz) || 1; for (let i = 1; i <= k; i++) for (const o of [-0.06, 0, 0.06]) if (I.blocked(a.x + (b.x - a.x) * i / k + nx / l * o, a.z + (b.z - a.z) * i / k + nz / l * o)) return false; return true; };
      for (let h = 0; h < q.length && q.length < 9000; h++) { const c = q[h], d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; goal = c; if (d < r * 0.6) break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = c.i + a, j = c.j + b, X = s.x + i * C, Z = s.z + j * C; if (seen.has(key(i, j)) || Z < 0.45 || I.blocked(X, Z) || I.blocked((X + c.x) / 2, (Z + c.z) / 2)) continue; seen.add(key(i, j)); q.push({ i, j, x: X, z: Z, from: c }); } }
      const L = []; for (let c = goal; c; c = c.from) L.unshift({ x: c.x, z: c.z }); const R = []; for (let a = 0; a < L.length - 1;) { let b = L.length - 1; while (b > a + 1 && !clear(L[a], L[b])) b--; R.push(L[b]); a = b; } return R;
    };
  });
  // ---- מקשים ----
  const held = new Set(), keys = async (want) => { for (const k of [...held]) if (!want.includes(k)) { await page.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); } };
  const press = async (k) => { await page.keyboard.down(k); await step(2); await page.keyboard.up(k); await step(2); };
  // מסך הקנייה הגדול: חצים עד הכרטיס, ואז Enter (ספרות — רק לתשעה הראשונים)
  const choose = async (i) => {
    for (let k = 0; k < 40; k++) {
      const q = await ev((i) => { const L = [...document.querySelectorAll('.tcui .sh-card')], c = document.querySelector('.tcui .sh-card.focus'), g = L.find((e) => +e.dataset.opt === i); if (!g || !c) return { cards: L.length, cls: L[0] && L[0].outerHTML.slice(0, 200) }; if (c === g) return 'here'; g.scrollIntoView({ block: 'nearest' }); const a = c.getBoundingClientRect(), b = g.getBoundingClientRect(), dy = b.top - a.top; return Math.abs(dy) > a.height / 2 ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : b.left > a.left ? 'ArrowRight' : 'ArrowLeft'; }, i);
      if (q === 'here') break; if (typeof q !== 'string') { console.log('   אין כרטיס', JSON.stringify(q)); break; } await press(q);
    }
    await press('Enter');
  };
  // קטע אחד: A או D עד שפונים ליעד, ואז W עד שמגיעים או שסוטים. הצעדים רצים בדף כל עוד המקש לחוץ, כדי לא לחכות לכל צעד
  const leg = async (t, end) => {
    const da = await ev((t) => { const p = window.__H.I().pos(); return p ? window.__H.da(p, t) : null; }, t); if (da === null) return 'out';
    if (Math.abs(da) > 0.05) { await keys([da > 0 ? 'KeyD' : 'KeyA']); await ev(([t, s]) => { for (let i = 0; i < 200; i++) { window.__TC3D.stepOnly(1); const p = window.__H.I().pos(); if (!p || window.__H.da(p, t) * s < 0.03) return; } }, [t, Math.sign(da)]); }
    await keys(['KeyW']);
    const q = await ev(([t, end]) => { const H = window.__H; for (let i = 0; i < 400; i++) { window.__TC3D.stepOnly(1); const p = H.I().state() === 'in' ? H.I().pos() : null; if (!p) return 'out'; if (Math.hypot(t.x - p.x, t.z - p.z) < 0.14 || (end && Math.hypot(end.x - p.x, end.z - p.z) < end.r)) return 'there'; if (Math.abs(H.da(p, t)) > 0.25) return 'more'; } return 'more'; }, [t, end]);
    await keys([]); return q;
  };
  /** בפנים: מסתובבים ב-A/D והולכים ב-W עד הנקודה */
  const go = async (x, z, r) => {
    const R = await ev(([x, z, r]) => window.__H.route(x, z, r), [x, z, r]); let out = false;
    for (let w = 0; w < R.length && !out; w++) for (let i = 0; i < 14; i++) { const q = await leg(R[w], w === R.length - 1 ? { x, z, r: r * 0.75 } : null); if (q === 'out') out = true; if (q !== 'more') break; }
    await keys([]); await step(2); const p = await ev(() => window.__H.I().pos()); return p ? Math.hypot(x - p.x, z - p.z) : 0;
  };
  const shot = async (id, left) => {
    if (!SH) return; await ev((left) => { document.querySelectorAll('.tcui').forEach((e) => { e.style.opacity = 0; }); const P = window.__H.P(), p = P.position(), h = p.heading + (left ? -0.75 : 0.5), d = 3.1; window.__TC3D.api('render').setCameraOverride({ x: p.x + Math.sin(h) * d, y: p.y + 1.45, z: p.z - Math.cos(h) * d, lx: p.x, ly: p.y + 0.98, lz: p.z, fov: 46 }); window.__TC3D.step(10); window.__TC3D.render(); }, left);
    await page.waitForTimeout(350); await ev(() => { window.__TC3D.step(2); window.__TC3D.render(); }); await page.screenshot({ path: path.join(SH, id + '.jpg'), type: 'jpeg', quality: 86 }); await ev(() => { window.__TC3D.api('render').setCameraOverride(null); document.querySelectorAll('.tcui').forEach((e) => { e.style.opacity = 1; }); });
  };

  let want = {};
  for (const S of SHOPS) {
    // מול הדלת, 4 מ' ממנה — ומשם רק מקשים
    const door = await ev((b) => { const H = window.__H, d = H.I().doors().filter((x) => x.brand === b && !H.I().outAt(x).narrow)[0] || H.I().doors().find((x) => x.brand === b); if (!d) return null; H.P().teleport(d.x + d.nx * 3, d.z + d.nz * 3, Math.atan2(-d.nx, d.nz)); window.__TC3D.step(20); return { x: d.x, z: d.z }; }, S.b);
    if (!ok(`${S.name}: יש חנות בעיר`, door)) continue;
    await keys(['KeyW']); let s = null; for (let i = 0; i < 160; i++) { await step(4); s = await ev(() => window.__H.I().state()); if (s !== 'out') break; } await keys([]);
    await page.waitForFunction(() => { window.__TC3D.stepOnly(1); return window.__H.I().inside(); }, null, { polling: 60, timeout: 40000 }).catch(() => {});
    if (!ok(`${S.name}: W אל הדלת — נכנסים בהליכה`, await ev(() => window.__H.I().inside()), s)) continue;
    const m0 = (await ev(() => window.__H.state())).money, a = await ev(() => window.__H.I().actions()[0]), d = await go(a.x, a.z, a.r); await press('KeyF');
    let m = (await ev(() => window.__H.state())).menu; const path0 = [];
    ok(`${S.name}: הולכים לדלפק ו-F פותח תפריט`, m, `${d.toFixed(2)} מ׳ · ${m && m.title}`);
    for (const re of S.pick) { if (!m) break; const i = m.options.findIndex((o) => re.test(o) && !/לקנות את החנות/.test(o)); if (i < 0) { path0.push('אין ' + re + ' ב-' + m.options.join(' | ')); break; } path0.push(m.options[i]); await choose(i); m = (await ev(() => window.__H.state())).menu; }
    await page.waitForFunction(() => { window.__TC3D.stepOnly(1); return !window.__H.P().wardrobe.busy(); }, null, { polling: 60, timeout: 40000 }).catch(() => {}); await step(60);
    let t = await ev(() => window.__H.state()); ok(`${S.name}: בחרנו בחצים ושילמנו`, m0 - t.money > 0, `${path0.join(' ← ')} (₪${m0 - t.money})`);
    if (t.menu) await press('Escape'); // לסגור
    // החוצה: אל הסף, ודרך הדלת
    const dx = await ev(() => { const v = window.__H.I().views(); return v[0] ? v[0].x : 0; }); await go(dx, 1.0, 0.4);
    for (let i = 0; i < 8; i++) if ((await leg({ x: dx, z: -1.5 }, null)) === 'out') break;
    await keys([]); await step(50); t = await ev(() => window.__H.state());
    if (S.slot === 'bag') want.bag = 'bag-large'; else if (S.slot !== 'parcel') want[S.slot] = t.worn[S.slot];
    const seen = S.slot === 'parcel' ? t.bag && t.bag.parcel && t.bag.visible && t.bag.mode === 'hand' : S.slot === 'bag' ? t.held === 'bag-large' && t.bag.visible && t.bag.mode === 'roll' : await ev((x) => { const it = window.__H.P().wardrobe.items().find((i) => i.id === x); return !!it && it.price > 0 && it.worn; }, t.worn[S.slot]);
    ok(`${S.name}: יצאנו בהליכה, והקנייה ${S.slot === 'parcel' ? 'בשקית ביד' : S.slot === 'bag' ? 'ביד' : 'על יוסף'}`, t.in === 'out' && seen, S.slot === 'parcel' || S.slot === 'bag' ? { mode: t.bag && t.bag.mode, visible: t.bag && t.bag.visible } : t.worn[S.slot]);
    await shot(S.b, S.slot === 'bag' || S.slot === 'parcel'); // מה שביד שמאל — מהצד שלה
  }
  const end = await ev(() => window.__H.state()); ok('בסוף הסיבוב: כל מה שקנה עדיין עליו, המזוודה ביד והסירים בבית', Object.entries(want).every(([k, v]) => v && (k === 'bag' ? end.held : end.worn[k]) === v) && end.home === 1, { worn: end.worn, held: end.held });
  ok('בלי שגיאות', !errs.length, errs.slice(0, 4));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e && e.stack).slice(0, 400)); } finally { await browser.close(); await server.close(); }
console.log(`${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);
