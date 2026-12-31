// סירה מול אונייה בנסיעה: משתחררים לבד, במקש אחד (W / S) או ב-R תוך כ-3 שנ', בלי לעבור דרך הדופן, בלי לעלות על הסיפון ובלי זינוק.
// כל סוגי האוניות שבתנועה · חרטום (במרכז ובצד), דופן, ירכתיים · 4 זוויות · וגם בין הדופן לרציף.
// node tests/vehicles/ship_free.mjs [--kinds=ferry,container] · TC3D_DIST
import { start } from '../qa/world/lib.mjs';
const only = (process.argv.find((x) => x.startsWith('--kinds=')) || '').slice(8);
const g = await start({ view: [160, 90] }); let bad = 0, n = 0;
const ok = (name, c, i) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name} — ${JSON.stringify(i)}`); };
await g.ev(() => {
  const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), W = T.api('world'), Tr = T.api('traffic'), I = T.input;
  window.K = { fleet: () => Tr.fleet(), run(name, idx, s0, pose, key) {
    const F = Tr.fleet().find((q) => q.name === name), ph = F.phases[idx], LIM = 3.5;
    F.ph = idx; F.s = s0; F.t = 0; F.yk = 1; F.yT = 0; F.honkT = 0; T.stepOnly(1);
    if (!window.B) { P.exit(true); P.teleport(F.x + 60, F.z, 0); window.B = V.spawn('motorboat', { x: F.x + 60, z: F.z, heading: 0 }, { driver: 'none' }); P.enter(window.B, true); T.stepOnly(2); }
    const s = Math.sin(F.h), c = Math.cos(F.h), hw = F.obj.userData.info.B / 2, L = F.L, at = pose.world || { x: F.x + s * pose.al * L / 2 + s * pose.da + c * (pose.si * hw + pose.ds), z: F.z - c * pose.al * L / 2 - c * pose.da + s * (pose.si * hw + pose.ds) };
    V.teleport(window.B, { x: at.x, z: at.z, heading: pose.world ? pose.world.h : F.h + pose.rel }); T.stepOnly(1);
    const loc = () => { const v = V.get(window.B), dx = v.x - F.x, dz = v.z - F.z, cc = Math.cos(F.h), ss = Math.sin(F.h); return { a: dx * cc + dz * ss, b: dx * ss - dz * cc, x: v.x, y: v.y, z: v.z, h: v.heading - F.h }; };
    // המרחק בין המלבן של הסירה (6×2.5) לבין הגוף (צר בחרטום), והחדירה העמוקה ביותר של פינה
    const gap = (q) => { let m = 1e9; for (const [r, f] of [[1.1, 2.9], [-1.1, 2.9], [1.1, -2.9], [-1.1, -2.9], [0, 2.9], [0, -2.9], [1.1, 0], [-1.1, 0]]) { const a = q.a + r * Math.cos(q.h) + f * Math.sin(q.h), b = q.b + f * Math.cos(q.h) - r * Math.sin(q.h), t = b / L, w = t < 0.32 ? hw : hw * (1 - 0.44 * Math.min(1, (t - 0.32) / 0.18)); m = Math.min(m, Math.max(Math.abs(a) - w, Math.abs(b) - L / 2)); } return m; };
    // קודם נוגעים: W עד 2.5 שנ' או עד מגע
    let hit = false; I.hold('up'); for (let i = 0; i < 38 && !hit; i++) { T.stepOnly(4); hit = !!V.telemetry(window.B).ship; } I.release('up'); if (!hit) { T.stepOnly(2); return { hit: false }; }
    let t = 0, free = null, deep = 0, up = -9, jump = 0, prev = loc(), R = false; const act = { W: 'up', S: 'down' }[key]; if (act) I.hold(act);
    for (let i = 0; i < 15 * 6; i++) {
      T.stepOnly(4); t += 4 / 60; const q = loc(), d = gap(q);
      if (key === 'R' && !R && /R — למים/.test((document.querySelector('.tcr-hint.on') || {}).textContent || '')) { I.tap('radio'); T.stepOnly(2); R = t; prev = loc(); continue; }
      deep = Math.max(deep, -d); up = Math.max(up, q.y); jump = Math.max(jump, Math.hypot(q.x - prev.x, q.z - prev.z)); prev = q;
      if (d > 0.7 && !V.telemetry(window.B).ship) { free = +t.toFixed(1); break; }
    }
    if (act) I.release(act); T.stepOnly(2); return { hit: true, free, deep: +deep.toFixed(2), up: +up.toFixed(2), jump: +jump.toFixed(2), v: +F.vs.toFixed(1), R };
  } };
});
const ships = await g.ev(() => { const o = {}; for (const f of window.K.fleet()) { const i = f.phases.findIndex((p) => p.kind === 'move'); if (i < 0 || o[f.kind]) continue; o[f.kind] = { name: f.name, kind: f.kind, i, L: f.L, B: f.obj.userData.info.B, path: f.phases[i].path.L }; } return Object.values(o); });
console.log('אוניות: ' + ships.map((s) => `${s.kind} "${s.name}" ${Math.round(s.L)}×${Math.round(s.B)}`).join(' · '));
const POSES = [['חרטום, מרכז', { al: 1, da: 5, si: 0, ds: 0.4 }], ['חרטום, צד', { al: 1, da: 4, si: 0.45, ds: 0 }], ['דופן', { al: 0.1, da: 0, si: 1, ds: 4 }], ['ירכתיים', { al: -1, da: -4.5, si: 0, ds: 0 }]];
for (const sh of ships) {
  if (only && !only.split(',').includes(sh.kind)) continue;
  for (const [pn, p] of POSES) {
    let worst = 0, deep = 0, up = -9, jump = 0, hits = 0; const slow = [], how = {};
    for (const deg of [0, 90, 180, 270]) {
      const r = {}; for (const key of ['', 'S', 'W', 'R']) { r[key || 'לבד'] = await g.ev(([sh, p, key]) => window.K.run(sh.name, sh.i, sh.path * 0.45, p, key), [sh, { ...p, rel: deg * Math.PI / 180 }, key]); const q = r[key || 'לבד']; if (q.hit) { deep = Math.max(deep, q.deep); up = Math.max(up, q.up); jump = Math.max(jump, q.jump); } if (!q.hit || (q.free != null && q.free <= 1.5)) break; }
      const L = Object.entries(r).filter(([, q]) => q.hit); if (!L.length) continue; hits++;
      const b = L.filter(([, q]) => q.free != null).sort((a, c) => a[1].free - c[1].free)[0]; if (!b) { worst = 99; slow.push(deg + '°: לא השתחררה'); } else { worst = Math.max(worst, b[1].free); how[deg] = b[0] + ' ' + b[1].free; }
    }
    if (!hits) { console.log(`— ${sh.kind} · ${pn}: הסירה לא מגיעה למגע (האונייה מתרחקת / עוצרת)`); continue; }
    ok(`${sh.kind} · ${pn}`, worst <= 3.5 && deep < 0.6 && up < 1.2 && jump < 1.7, { hits, worst, deep, up, jump, how, slow });
  }
}
// בין הדופן לרציף: הסירה בצד שבו אין מים, כשהאונייה נכנסת
for (const sh of ships) {
  if (only && !only.split(',').includes(sh.kind)) continue;
  const pose = await g.ev((sh) => { const T = window.__TC3D, W = T.api('world'), F = window.K.fleet().find((q) => q.name === sh.name); F.ph = sh.i; for (let back = 2; back < 90; back += 4) { F.s = sh.path - back; T.stepOnly(1); const s = Math.sin(F.h), c = Math.cos(F.h), hw = sh.B / 2; for (const sd of [1, -1]) for (const al of [0.2, 0, -0.3, 0.6]) { const P = (d) => [F.x + s * al * sh.L / 2 + c * sd * (hw + d), F.z - c * al * sh.L / 2 + s * sd * (hw + d)]; if (!W.isWater(...P(1.8)) || !W.isWater(...P(3.3))) continue; /* סירה ברוחב 2.5 מ' באמצע 1.9 מ' מהדופן: ברווח של 3 מ' היא כבר בתוך הרציף */ for (let d = 3.5; d < 7; d += 0.5) if (!W.isWater(...P(d)) || (W.deckAt && W.deckAt(...P(d)) != null)) return { s0: sh.path - back, wall: d, world: { x: P(1.9)[0], z: P(1.9)[1], h: F.h } }; } } return null; }, sh);
  if (!pose) { console.log(`— ${sh.kind}: אין רציף צמוד למסלול`); continue; }
  // רציף אחד לכמה אוניות (הדרומי): מי שכבר עוגנת שם יוצאת לדרך, אחרת הסירה מונחת בתוך הגוף שלה ונדחפת ממנו אל היבשה
  await g.ev(([sh, p]) => { const T = window.__TC3D; for (const q of window.K.fleet()) { if (q.name === sh.name || q.phases[q.ph].kind !== 'dock') continue; const dx = p.world.x - q.x, dz = p.world.z - q.z, a = Math.sin(q.h), b = Math.cos(q.h), i = q.phases.findIndex((f) => f.kind === 'move'); if (i >= 0 && Math.abs(dx * b + dz * a) < q.obj.userData.info.B / 2 + 4 && Math.abs(dx * a - dz * b) < q.L / 2 + 4) { q.ph = i; q.s = 5; } } T.stepOnly(1); }, [sh, pose]);
  const r = {}; for (const key of ['', 'S', 'W', 'R']) r[key || 'לבד'] = await g.ev(([sh, p, key]) => window.K.run(sh.name, sh.i, p.s0, p, key), [sh, pose, key]);
  // כמה הסירה מטפסת על שפת הרציף באותו מקום בלי אונייה בכלל (W, אותו זמן)
  const base = await g.ev(([sh, p]) => { const T = window.__TC3D, V = T.api('vehicles'), F = window.K.fleet().find((q) => q.name === sh.name); F.s = 5; T.stepOnly(1); let up = -9; V.teleport(window.B, p.world); T.input.hold('up'); for (let i = 0; i < 128; i++) { T.stepOnly(4); up = Math.max(up, V.get(window.B).y); } T.input.release('up'); T.stepOnly(2); return +up.toFixed(2); }, [sh, pose]);
  const L = Object.values(r).filter((q) => q.hit), f = Object.values(r).map((q) => (!q.hit ? 0 : q.free ?? 99)); // בלי מגע בכלל = משוחררת. מחפשים מקש אחד שיוצא
  if (!L.length) { console.log(`— ${sh.kind}: בין הדופן לרציף אין מגע`); continue; }
  ok(`${sh.kind} · בין הדופן לרציף (${pose.wall} מ')`, f.length && Math.min(...f) <= 3.5 && L.every((q) => q.deep < 0.9) && [r['לבד'], r.R].every((q) => !q.hit || q.up < 1.2), { base, ...r }) // W / S אל שפת הרציף: הסירה מטפסת גם בלי אונייה (base) — תקלה ישנה, docs/v2/r5-fly/bugs-221.md;
}
// ליד קיר: החרטום, והסירה בינו לבין רציף / מזח / חוף, משני הצדדים. ההסטה לא מכניסה אותה לקיר ולא מעלה אותה ליבשה
for (const sh of ships) {
  if (only && !only.split(',').includes(sh.kind)) continue;
  const spots = await g.ev((sh) => { const T = window.__TC3D, W = T.api('world'), F = window.K.fleet().find((q) => q.name === sh.name), out = []; const deep = (x, z) => W.isWater(x, z) && W.heightAt(x, z) < -0.7 && !(W.deckAt && W.deckAt(x, z) != null);
    const at = (p, s) => { let j = 1; while (j < p.cs.length - 1 && p.cs[j] < s) j++; const a = p.pts[j - 1], b = p.pts[j], u = (s - p.cs[j - 1]) / ((p.cs[j] - p.cs[j - 1]) || 1); return { x: a[0] + (b[0] - a[0]) * u, z: a[2] + (b[2] - a[2]) * u, h: Math.atan2(b[0] - a[0], -(b[2] - a[2])) }; }; // המסלול ישירות, בלי צעדים
    F.phases.forEach((ph, i) => { if (ph.kind !== 'move') return; for (const sd of [1, -1]) { let got = 0; for (let s0 = 4; s0 < ph.path.L - 2 && got < 2; s0 += 6) { const q = at(ph.path, s0), s = Math.sin(q.h), c = Math.cos(q.h), al = sh.L / 2 + 1.7; const P = (d, a = 0) => [q.x + s * (al + a) + c * sd * d, q.z - c * (al + a) + s * sd * d]; if (![[1, 0], [2.5, 0], [4, 0], [2.5, 3], [2.5, 1.5]].every(([d, a]) => deep(...P(d, a)))) continue; let wall = 0; for (let d = 4.5; d < 9 && !wall; d += 0.5) if (!deep(...P(d))) wall = d; if (!wall) continue; got++; s0 += 40; out.push({ i, s0, sd, wall, world: { x: P(2.5)[0], z: P(2.5)[1], h: q.h + Math.PI } }); } } }); return out.slice(0, 6); }, sh);
  if (!spots.length) { console.log(`— ${sh.kind}: אין קיר ליד המסלול`); continue; }
  for (const sp of spots) {
    const q = await g.ev(([sh, sp]) => { const T = window.__TC3D, V = T.api('vehicles'), W = T.api('world'), F = window.K.fleet().find((f) => f.name === sh.name); F.ph = sp.i; F.s = sp.s0; F.yk = 1; F.yT = 99; T.stepOnly(1); // yT: כאילו כבר חיכתה — ממשיכה לדחוף
      { const s = Math.sin(F.h), c = Math.cos(F.h), al = F.L / 2 + 3.2, deep = (x, z) => W.isWater(x, z) && W.heightAt(x, z) < -0.7 && !(W.deckAt && W.deckAt(x, z) != null); let put = null;
        for (const d of [2.5, 1.5, 3.2, 0.5]) { const x = F.x + s * al + c * sp.sd * d, z = F.z - c * al + s * sp.sd * d; if ([[0, 0], [1.4, 0], [-1.4, 0], [0, 2], [0, -1]].every(([e, f]) => deep(x + c * e + s * f, z + s * e - c * f))) { put = { x, z, heading: F.h + Math.PI }; break; } }
        const other = put && T.api('traffic').fleet().some((q) => { if (q === F || q.phases[q.ph].kind === 'away') return false; const dx = put.x - q.x, dz = put.z - q.z, a = Math.sin(q.h), b = Math.cos(q.h); return Math.abs(dx * b + dz * a) < q.obj.userData.info.B / 2 + 4 && Math.abs(dx * a - dz * b) < q.L / 2 + 4; }); /* אונייה אחרת עוגנת שם */
        if (!put || other) return { hit: false }; V.teleport(window.B, put); } /* מתחילים במים, לא על המזח */ T.stepOnly(1); let up = -9, land = 0, jump = 0, prev = V.get(window.B), hit = false, saved = 0, seq = T.events(1)[0].seq; const v0 = F.s;
      for (let i = 0; i < 15 * 10; i++) { T.stepOnly(4); const b = V.get(window.B); up = Math.max(up, b.y); const st = Math.hypot(b.x - prev.x, b.z - prev.z); if (st < 6) jump = Math.max(jump, st); prev = b; if (!W.isWater(b.x, b.z) || (W.deckAt && W.deckAt(b.x, b.z) != null)) land++; hit = hit || !!V.telemetry(window.B).ship; }
      return { hit, land, up: +up.toFixed(2), jump: +jump.toFixed(2), moved: +(F.s - v0).toFixed(0) }; }, [sh, sp]);
    if (!q.hit) { console.log(`— ${sh.kind} · קיר ${sp.sd > 0 ? 'מימין' : 'משמאל'} (${sp.wall} מ'): אין מגע`); continue; }
    ok(`${sh.kind} · חרטום, קיר ${sp.sd > 0 ? 'מימין' : 'משמאל'} (${sp.wall} מ', מסלול ${sp.i})`, !q.land && q.up < 1.2 && q.jump < 1.7, q);
  }
}
// חונים בדרך ולא נוגעים במקשים: האונייה לא נתקעת, ממשיכה לאט והסירה זזה הצידה
{
  const sh = ships.find((s) => s.kind === 'ferry'), q = await g.ev((sh) => { const T = window.__TC3D, V = T.api('vehicles'), F = window.K.fleet().find((f) => f.name === sh.name); F.ph = sh.i; F.s = sh.path * 0.3; F.yk = 1; F.yT = 0; T.stepOnly(1); const s = Math.sin(F.h), c = Math.cos(F.h), s0 = F.s; V.teleport(window.B, { x: F.x + s * (F.L / 2 + 30), z: F.z - c * (F.L / 2 + 30), heading: F.h + 0.8 }); let t = 0; for (; t < 90; t += 4 / 60) { T.stepOnly(4); if (F.s - s0 > 110) break; } return { sec: Math.round(t), went: Math.round(F.s - s0) }; }, sh);
  ok('סירה חונה בדרך: המעבורת לא נתקעת וממשיכה', q.went > 100, q);
}
// האונייה רואה את הסירה מרחוק: צופרת ונעצרת לפני מגע. ומי שדג מהסיפון (לא נוהג) — גם
for (const mode of ['drive', 'deck']) {
  const h = mode === 'deck' ? await start({ view: [160, 90] }) : g; // 'deck': דף חדש, ברגל — הסירה בלי נהג
  const q = await h.ev(([sh, mode]) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), F = T.api('traffic').fleet().find((f) => f.name === sh.name); F.ph = sh.i; F.s = sh.path * 0.45;
    for (let k = 0.45; k > 0.05; k -= 0.05) { F.s = sh.path * k; T.stepOnly(1); T.stepOnly(24); /* הצי הרחוק מתקדם פעם ב-24 צעדים (transit.js) — לחכות עד שהמקום מעודכן */ if (F.x > 200 && F.z > 200) break; } // ברגל נשארים בתוך גבולות העולם (x > 0), והמסלול מתחיל מחוץ להם
    F.yk = 1; F.yT = 0; F.honkT = 0; F.v = F.vs = F.phases[sh.i].v; T.stepOnly(1); // בשיוט — הצי של הנמל מאיץ בהדרגה מעמידה
    if (!window.B && mode === 'deck') { P.exit(true); T.stepOnly(2); window.B = V.spawn('motorboat', { x: F.x + 60, z: F.z, heading: 0 }, { driver: 'none' }); }
    if (!window.B) { P.exit(true); P.teleport(F.x + 60, F.z, 0); window.B = V.spawn('motorboat', { x: F.x + 60, z: F.z, heading: 0 }, { driver: 'none' }); P.enter(window.B, true); T.stepOnly(2); }
    const s = Math.sin(F.h), c = Math.cos(F.h), v0 = F.phases[sh.i].v; V.teleport(window.B, { x: F.x + s * (F.L / 2 + 75), z: F.z - c * (F.L / 2 + 75), heading: F.h + 1.2 }); T.stepOnly(2); if (mode === 'deck') { const b = V.get(window.B); P.teleport(b.x + 1, b.z, 0); }
    let min = 1e9, slow = 1e9, honk = false; for (let i = 0; i < 60 * 22 / 4; i++) { T.stepOnly(4); const b = V.get(window.B), dx = b.x - F.x, dz = b.z - F.z, sd = Math.sin(F.h), cd = Math.cos(F.h), front = dx * sd - dz * cd - F.L / 2; min = Math.min(min, front); slow = Math.min(slow, F.vs); honk = honk || F.honkT > 0; if (mode === 'deck' && i % 15 === 0) P.teleport(b.x + 1, b.z, 0); if (F.vs < 0.4) break; }
    return { v0, yT: +(F.yT || 0).toFixed(1), yk: +(F.yk || 0).toFixed(2), slow: +slow.toFixed(1), front: +min.toFixed(1), honk, in: P.mode() }; }, [ships.find((s) => s.kind === 'ferry'), mode]);
  ok('המעבורת צופרת ונעצרת לפני הסירה — ' + (mode === 'drive' ? 'נוהגים' : 'על הסיפון, לא נוהגים'), q.honk && q.slow < 0.8 && q.front > 1 && (mode === 'drive' ? q.in === 'drive' : q.in !== 'drive'), q);
  if (h !== g) await h.end();
}
ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 2));
await g.end(); console.log(`${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);
