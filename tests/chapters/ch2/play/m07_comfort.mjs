#!/usr/bin/env node
// [סבב 7, סוכן A — פרק 2] m07 "שמואל באמבולנס": מד הנוחות והזמן (150 שנ') במקלדת אמיתית (?test&rstill&keys).
// (א) הנסיעה עם המטופל (m07.s3, מהשוק לבית החולים) בכמה סגנונות: זמן, נוחות לאורך הדרך, כל מכה (סוג, עוצמה, כמה נוחות ירדה).
// (ב) מכות מכוונות בעצירה ובנסיעה איטית: רכב חונה ב-10/20/30 קמ"ש, ועלייה על מדרכה — כמה נוחות יורדת מכל אחת.
// המשימה מתחילה ב-M.start(m07, {from: 2}) והטנדר ליד השוק (רק כדי להגיע); האיסוף והנסיעה — נהיגה אמיתית.
// שימוש: node tests/chapters/ch2/play/m07_comfort.mjs [--car=oldpickup] [--styles=careful,reasonable,brisk] [--no-hits]
import { launch, toChapter2, roadPath, STYLES, writeJson, waitFor } from './lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const CAR = arg('car', 'oldpickup');
const STY = arg('styles', 'careful,reasonable,brisk').split(',');
const out = { car: CAR, runs: [], hits: [] };
const G = await launch();
const vid = await toChapter2(G, { car: CAR });
const comfortOf = (t) => +((/נוחות (\d+)%/.exec(t || '') || [0, NaN])[1]);
const leftOf = (t) => { const m = / (\d+):(\d\d)( |$)/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : NaN; };

async function startAtPickup() {
  await G.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__TC3D.step(5); M.start('m07', { force: true, from: 2 }); window.__TC3D.step(5); });
  const s = await G.st();
  const tg = s.a.target;
  // 120 מ' לפני השוק על הכביש, ואז נסיעה אמיתית לאיסוף
  const pts = roadPath({ x: tg.x + 300, z: tg.z + 300 }, tg);
  let k = pts.length - 1, acc = 0;
  while (k > 0 && acc < 120) { acc += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); k--; }
  const p0 = pts[Math.max(0, k)], p1 = pts[Math.min(pts.length - 1, k + 1)];
  await G.ev(([vid, x, z, h]) => { const T = window.__TC3D, V = T.api('vehicles'); V.teleport(vid, { x, z, heading: h }); V.repair(vid); T.step(30); }, [vid, p0[0], p0[1], Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1]))]);
  return tg;
}

if (!argv.includes('--no-runs')) for (const style of STY) {
  const tg = await startAtPickup();
  let s = await G.st();
  await G.drive(roadPath(s.p, tg), STYLES.careful, { stopShort: 3 });
  await waitFor(G, `() => { const a = window.__TC3D.api('missions').active(); return !a || a.phase === 'drop'; }`, 60 * 10, 10);
  s = await G.st();
  await G.events();
  const t0 = s.tick;
  if (!s.a || s.a.phase !== 'drop') { console.log('לא נאסף', JSON.stringify(s.a)); continue; }
  const d = await G.drive(roadPath(s.p, s.a.target), STYLES[style], { stopShort: 3 });
  await G.step(30);
  s = await G.st();
  const evs = await G.events();
  const objs = evs.filter((e) => e.type === '__obj' && /נוחות/.test(e.p.text || ''));
  const coll = evs.filter((e) => e.type === 'vehicle:collision').map((e) => {
    const before = objs.filter((o) => o.tick <= e.tick).pop(), after = objs.find((o) => o.tick > e.tick);
    return { t: +((e.tick - t0) / 60).toFixed(1), other: e.p.other, imp: e.p.impulse, drop: before && after ? comfortOf(before.p.text) - comfortOf(after.p.text) : null };
  });
  const done = evs.find((e) => e.type === 'mission:completed');
  const failed = evs.find((e) => e.type === 'mission:failed');
  const end = (done || failed || { tick: s.tick }).tick;
  const comf = objs.map((o) => comfortOf(o.p.text)).filter((x) => !isNaN(x));
  const r = { style, secs: +((end - t0) / 60).toFixed(1), result: done ? 'completed' : failed ? failed.p.reason : 'none', minComfort: comf.length ? Math.min(...comf) : null, finalLeft: objs.length ? leftOf(objs[objs.length - 1].p.text) : null, maxK: d.maxK, why: d.why, dist: Math.round(d.total), collisions: coll, lines: evs.filter((e) => e.type === 'audio:voice-start').map((e) => [+((e.tick - t0) / 60).toFixed(1), e.p.lineId]) };
  out.runs.push(r);
  console.log(`${style}: ${r.secs} שנ' (${r.dist} מ', שיא ${r.maxK} קמ"ש) → ${r.result} · נוחות מינימלית ${r.minComfort}% · מכות ${coll.length}: ${coll.map((c) => `${c.other} ${c.imp}→-${c.drop}`).join(', ')}`);
}

// (ב) מכות מכוונות — על הכביש הישר ליד שדה התעופה (z=3345), בלי תנועה
if (!argv.includes('--no-hits')) {
  for (const [kind, kmh] of [['car', 10], ['car', 20], ['car', 30], ['curb', 30], ['curb', 50]]) {
    await startAtPickup();
    let s = await G.st();
    await G.drive(roadPath(s.p, s.a.target), STYLES.careful, { stopShort: 3 });
    await waitFor(G, `() => { const a = window.__TC3D.api('missions').active(); return !a || a.phase === 'drop'; }`, 60 * 10, 10);
    const r = await G.ev(async ([vid, kind, kmh]) => {
      const T = window.__TC3D, V = T.api('vehicles'), TR = T.api('traffic'), M = T.api('missions');
      TR.setDensity(0); TR.clearArea(1900, 3345, 300); T.step(5);
      const z = 3346.5;
      V.teleport(vid, { x: 1700, z, heading: Math.PI / 2 }); T.step(30);
      let park = null;
      if (kind === 'car') { park = V.spawn('sedan', { x: 1790, z, heading: Math.PI / 2 }, { driver: 'none' }); T.step(5); }
      const kb = (c, d) => window.kbd(c, d);
      const c0 = (M.active() || {}).objective;
      // מאיצים למהירות, ואז שומרים עליה עד המכה (לעלייה על מדרכה — פונים שמאלה בזווית אל אבן השפה)
      let t = 0, hit = null, turned = false;
      const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
      while (t < 60 * 20) {
        const v = V.get(vid), sp = Math.abs(v.speed) * 3.6;
        await kb('KeyW', sp < kmh); await kb('KeyS', sp > kmh + 4);
        if (kind === 'curb' && sp >= kmh - 2 && !turned && v.x > 1760) { turned = true; }
        await kb('KeyA', kind === 'curb' && turned && v.z > 3332);
        T.step(2); t += 2;
        const ev = T.events(100).filter((e) => e.seq > seq0 && e.type === 'vehicle:collision' && e.payload.vid === vid);
        if (ev.length) { hit = ev.map((e) => ({ other: e.payload.other, imp: e.payload.impulse })); T.step(30); break; }
        if (v.x > 1900) break;
      }
      for (const c of ['KeyW', 'KeyS', 'KeyA']) await kb(c, false);
      T.step(30);
      const c1 = (M.active() || {}).objective;
      if (park) V.despawn(park);
      TR.setDensity(1);
      return { kind, kmh, hit, before: c0, after: c1 };
    }, [vid, kind, kmh]);
    r.drop = comfortOf(r.before) - comfortOf(r.after);
    out.hits.push(r);
    console.log(`מכה ${kind} ב-${kmh} קמ"ש: ${JSON.stringify(r.hit)} → נוחות -${r.drop}`);
  }
}
writeJson(`m07_${CAR}.json`, out);
console.log('שגיאות:', G.errors.slice(0, 3));
await G.close();
