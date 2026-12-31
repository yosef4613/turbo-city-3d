#!/usr/bin/env node
// שחקן אחד עובר על כל מה שחדש בגרסה 3, במקשים, ומצלם: אצל המוכר באולם פותחים את המסך וקונים מסוק, ממריאים, טסים ונוחתים; עולים לרכבת
// מהרציף, יושבים ויורדים; עולים לספינת התענוגות בכבש. ההעברות בין המקומות — בקפיצה.
//   TC3D_DIST=<בנייה> node tests/int/play30.mjs [--part=air|train|ship] [--shots=<תיקייה>]
import fs from 'node:fs';
import { launch, open } from '../ui/lib/menus_kit.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1], OUT = arg('shots') || '/tmp/tc3d_play30', PART = arg('part'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const J = JSON.stringify, ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L), ev = G.ev, pg = G.page; const shot = async (n) => { await ev(() => window.__TC3D.step(3)); await G.shot(`${OUT}/${n}.jpg`); };
  const run = (n) => ev((k) => window.__TC3D.engine.loop.step(k, false), n), hold = async (keys, sec) => { for (const k of keys) await pg.keyboard.down(k); await run(Math.round(sec * 60)); for (const k of keys) await pg.keyboard.up(k); await run(1); };
  const tap = async (k, n = 6) => { await pg.keyboard.press(k); await run(n); }, foot = () => ev(() => { const P = window.__TC3D.api('player'); if (P.mode() !== 'foot') P.exit(true); window.__TC3D.stepOnly(60); });
  await ev(() => { const T = window.__TC3D; T.api('economy').add(200000, 'test'); T.emit('story:chapter', { chapter: 6 }); T.api('air').grant('LIC-14'); T.api('air').grant('LIC-16'); }); await foot();
  if (!PART || PART === 'air') {
    const st = () => ev(() => { const A = window.__TC3D.api('vehicles').air, id = A.current(); return id ? A.state(id) : null; });
    const fly = (o) => ev(([o]) => { // מסובב אל היעד ב-A/D, כמו שחקן שמסתכל על הסימון
      const T = window.__TC3D, A = T.api('vehicles').air, id = A.current(), K = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', climb: 'ShiftLeft', sink: 'Space' }, held = new Set(), send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { code: K[k], bubbles: true }));
      const set = (ks) => { for (const k of [...held]) if (!ks.includes(k)) { send('keyup', k); held.delete(k); } for (const k of ks) if (!held.has(k)) { send('keydown', k); held.add(k); } }; let s = A.state(id), t = 0;
      for (; t < o.max; t += 0.25) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < o.near) break; let a = Math.atan2(o.x - s.x, -(o.z - s.z)) - s.heading; a = Math.atan2(Math.sin(a), Math.cos(a)); const k = []; if (a > 0.12) k.push('right'); else if (a < -0.12) k.push('left'); if (Math.abs(a) < 0.6 && s.kmh < o.kmh) k.push('up'); if (s.agl < o.alt - 5) k.push('climb'); set(k); T.engine.loop.step(15, false); s = A.state(id); }
      set([]); T.engine.loop.step(1, false); return { ...A.state(id), t }; }, [o]);
    await ev(() => { const T = window.__TC3D; T.api('city').rooms().enter('airhall', { force: true }); T.stepOnly(30); }); for (let i = 0; i < 40 && !(await ev(() => window.__TC3D.api('city').rooms().inside())); i++) await G.step(2, 250);
    const a = await ev(() => { const R = window.__TC3D.api('city').rooms(), q = R.actions().find((x) => x.id === 'catalog'); R.walkTo(q.x, q.z, 0, 0); window.__TC3D.stepOnly(30); return q && [q.x, q.z]; }); await shot('air_1_seller'); await tap('KeyF'); await G.step(2);
    let h = await ev(() => window.__TC3D.state().ui.hall); ok('ליד המוכר: F פותח את כל כלי הטיס', h && h.all === 6, J([a, h && h.ids])); for (let i = 0; i < 80; i++) { await G.step(1, 150); h = await ev(() => window.__TC3D.state().ui.hall); if (h && h.ready >= 6 && h.big) break; }
    await pg.keyboard.press('Digit2'); await G.step(20, 60); await shot('air_2_hall'); await tap('KeyF', 20); await G.step(2, 400); await tap('KeyF', 20); const own = await ev(() => window.__TC3D.api('air').owned()); ok('F — קונים מסוק', own.length === 1 && own[0].m === 'ruach', J(own.map((o) => [o.m, o.at]))); await shot('air_3_bought');
    const vid = await ev(async () => { const T = window.__TC3D; T.api('city').rooms().exit?.({ force: true }); T.stepOnly(60); const o = T.api('air').owned()[0], b = T.api('air').plan().bays[o.bay]; T.api('player').teleport(b.x, T.api('air').plan().hangar.z1 + 4, 0); T.stepOnly(200); return T.api('air').owned()[0].vid; });
    const w = await ev(() => { const T = window.__TC3D, o = T.api('air').owned()[0]; T.api('air').pullOut(o.id); T.stepOnly(900); const v = T.api('vehicles').get(T.api('air').owned()[0].vid); if (v) T.api('player').teleport(v.x + 2.4, v.z + 1, -Math.PI / 2); T.stepOnly(90); return v && [Math.round(v.x), Math.round(v.z)]; }); await shot('air_4_apron');
    await tap('KeyE', 150); let s = await st(); ok('E — בתוך המסוק שקנינו', s && s.air === 'heli', J([vid, w, s && s.type])); const x0 = s.x, z0 = s.z; await shot('air_5_cockpit');
    await hold(['ShiftLeft'], 6); s = await st(); ok('Shift — ממריאים בניסיון ראשון', s.agl > 25 && !s.damage, 'גובה ' + s.agl); s = await fly({ x: 1900, z: 2300, near: 160, alt: 70, kmh: 150, max: 60 }); await shot('air_6_city'); ok('טסים אל העיר', !s.damage && s.t < 60, J([s.x, s.z, s.t]));
    s = await fly({ x: x0, z: z0, near: 45, alt: 45, kmh: 130, max: 70 }); s = await fly({ x: x0, z: z0, near: 5, alt: 0, kmh: 20, max: 60 }); await run(120); await shot('air_7_landing'); await hold(['Space'], 22); s = await st(); ok('רווח — נוחתים בניסיון ראשון, בלי נזק', s.ground && !s.damage, J([s.pad, s.damage, Math.round(Math.hypot(s.x - x0, s.z - z0))])); await shot('air_8_landed'); await tap('KeyE', 60); ok('E — יוצאים', (await ev(() => window.__TC3D.api('player').mode())) === 'foot');
  }
  if (!PART || PART === 'train') {
    await foot(); await ev(() => { const T = window.__TC3D; window.R = () => T.api('traffic').rail(); window.S0 = R().stations.findIndex((s) => s.id === 'st_center'); R().walk.toPlatform(S0, 1, -5); T.stepOnly(10); }); await shot('train_1_platform');
    const got = await ev(() => { const T = window.__TC3D; for (let i = 0; i < 100 * 4; i++) { const t = R().trains.find((q) => q.at === R().stations[S0] && q.dir === 1 && q.door > 0.9); if (t) { window.TR = t; return i / 4; } T.engine.loop.step(15, false); } return null; }); ok('רכבת מגיעה לרציף', got != null, got + ' שנ׳'); await shot('train_2_doors');
    const go = (f, max = 500) => ev(([src, max]) => { const T = window.__TC3D, P = T.api('player'), f = new Function('return ' + src)(); let n = 0, d = 9; for (; n < max; n++) { const [x, z] = f(), p = P.position(); d = Math.hypot(x - p.x, z - p.z); if (d < 0.35) break; P.view(Math.atan2(x - p.x, -(z - p.z)), -0.1); T.input.hold('up'); T.engine.loop.step(1, false); T.input.release ? T.input.release('up') : 0; } T.input.clear ? T.input.clear() : 0; T.engine.loop.step(1, false); return d < 0.35; }, [f, max]);
    await ev(() => { window.wp = (u, lx, lz) => { const c = Math.cos(u.h), s = Math.sin(u.h); return [u.x + lx * c - lz * s, u.z + lx * s + lz * c]; }; const p = window.__TC3D.api('player').position(); let bd = 1e9; for (const u of TR.units) if (u.plan) for (const d of u.plan.doors) { const q = wp(u, 3.4, d.z), r = Math.hypot(q[0] - p.x, q[1] - p.z); if (r < bd) { bd = r; window.U = u; window.D = d; } } });
    const i1 = await go('() => wp(U, 3.4, D.z)'), i2 = await go('() => wp(U, 0, D.z)'); await run(5); const ab = await ev(() => !!R().walk.aboard()); ok('נכנסים בדלת בהליכה', ab, J([i1, i2])); await shot('train_3_inside');
    await run(60 * 26); await go('() => { const u = TR.units[R().walk.aboard().car], a = R().walk.aboard(), q = u.plan.seats.filter((k) => k.win !== false).sort((x, y) => Math.abs(x.z - a.lz) - Math.abs(y.z - a.lz))[0]; return wp(u, 0, q.z); }'); await tap('KeyF', 90); await shot('train_4_ride'); ok('נוסעים', await ev(() => !!R().walk.aboard() && TR.v > 3), J(await ev(() => TR.v)));
    ok('מגיעים לתחנה הבאה', await ev(() => { for (let i = 0; i < 480; i++) { if (TR.at && TR.door > 0.9) return TR.at.id; window.__TC3D.engine.loop.step(15, false); } return null; })); await shot('train_5_next');
    await ev(() => { const S = R().stations[S0], T = window.__TC3D; T.api('player').teleport(S.x, S.z + 60, 0); T.stepOnly(30); });
  }
  if (!PART || PART === 'ship') {
    const r = await ev(() => { const T = window.__TC3D, l = T.api('city').rooms(); T.setTime(16.5); const p = (T.api('world').data().poi || []).find((q) => q.id === 'cruise_terminal'); T.api('player').teleport(p.x, p.z, -Math.PI / 2); T.stepOnly(60); return { ship: T.api('traffic').port().fleet ? 1 : 0, ids: l.list ? l.list().map((q) => q.id || q).filter((q) => /cruise|ship/.test(q)) : null }; }); await shot('ship_1_quay');
    await ev(() => { const T = window.__TC3D; T.api('city').rooms().enter('cruise', { force: true }); T.stepOnly(30); }); for (let i = 0; i < 60 && !(await ev(() => window.__TC3D.api('city').rooms().inside())); i++) await G.step(2, 250); const inn = await ev(() => window.__TC3D.api('city').rooms().inside()); ok('בתוך ספינת התענוגות', !!inn, J([r, inn])); await G.step(10, 100); await shot('ship_2_lobby');
    for (const room of ['gallery', 'dining', 'bridge', 'sun']) { const w = await ev((q) => { const R = window.__TC3D.api('city').rooms(), a = R.actions().filter((x) => new RegExp(q, 'i').test(x.room || '')); if (!a.length) return [...new Set(R.actions().map((x) => x.room))]; R.walkTo(a[0].x, a[0].z, 0, a[0].storey); window.__TC3D.stepOnly(40); return a[0].id; }, room); console.log('  ' + room, J(w)); await G.step(4, 60); await shot('ship_3_' + room); }
  }
  ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' ; '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 600)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
