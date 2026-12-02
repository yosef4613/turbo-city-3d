#!/usr/bin/env node
// [סבב 7, סוכן A — פרק 2] m06 "שוקי מאתגר": מירוצים מול שוקי במקלדת אמיתית (?test&rstill&keys), בכמה רכבים וסגנונות.
// הריצה הראשונה — מהטלפון (G) כמו שחקן: נסיעה לקצה הצפוני של הטיילת לפי ה-GPS, השיחה עם שוקי, הזינוק, המירוץ.
// הריצות הבאות — M.start(m06, {from: 2}) והרכב 40 מ' לפני קו הזינוק (רק כדי להגיע למקום); המירוץ עצמו — נהיגה אמיתית.
// לכל מירוץ: זמן השחקן, זמן שוקי, מקום, "גומייה" (מהירות שוקי מול הפער), הקפצות של שוקי, ירידה מהכביש (מדרכה/דשא/מים),
// האם שוקי עבר בכל השערים (18 מ'), התנגשויות. הפלט: /tmp/ch2/A/m06_*.json + סיכום בטרמינל.
// שימוש: node tests/chapters/ch2/play/m06_race.mjs [--runs=oldpickup:reasonable,oldpickup:brisk,...] [--no-full] [--shots]
import { launch, toChapter2, waitFor, roadPath, roadNet, STYLES, writeJson, fmt } from './lib.mjs';
import { courses } from './course.mjs';

const argv = process.argv.slice(2);
const RUNS = ((argv.find((a) => a.startsWith('--runs=')) || '').slice(7) || 'oldpickup:reasonable,oldpickup:brisk,oldpickup:fast,sedan:reasonable,sedan:brisk,sport:reasonable').split(',').map((r) => r.split(':'));
const FULL = !argv.includes('--no-full');
const SHOTS = argv.includes('--shots');
const C = courses().m06;
const PATH = C.path;
const total = PATH.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - PATH[i - 1][0], p[1] - PATH[i - 1][1]) : 0), 0);
const net = roadNet();
const HALF = { highway: 11, avenue: 8, street: 5.5, lane: 3.5, dirt: 3 };

function progress(x, z) {
  let best = 1e18, bs = 0, acc = 0;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / (L * L); t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) { best = d; bs = acc + L * t; }
    acc += L;
  }
  return { s: bs, d: best };
}

// ניתוח המסלול של שוקי
function analyzeRival(trk, t0, playerFinishTick, cps) {
  const out = { samples: trk.length, jumps: [], off: [], water: 0, gatesMissed: [], finishTick: null, maxKmh: 0, band: [] };
  let prev = null;
  const gateHit = cps.map(() => false);
  out.offRoadCity = 0; out.surf = {};
  for (const [tick, , x, z, spd, , onRoad, surf] of trk) {
    out.maxKmh = Math.max(out.maxKmh, Math.round(Math.abs(spd) * 3.6));
    if (onRoad === 0) { out.offRoadCity++; out.surf[surf || '?'] = (out.surf[surf || '?'] || 0) + 1; if (out.offRoadCity <= 12) (out.offCity = out.offCity || []).push({ t: +((tick - t0) / 60).toFixed(1), x, z, surf }); }
    if (prev) {
      const dt = (tick - prev[0]) / 60, d = Math.hypot(x - prev[2], z - prev[3]);
      if (d > Math.max(Math.abs(spd), Math.abs(prev[4])) * dt + 6) out.jumps.push({ t: +((tick - t0) / 60).toFixed(1), d: Math.round(d), from: [prev[2], prev[3]], to: [x, z] });
    }
    const q = net.nearest(x, z, { maxDist: 60 });
    const half = q ? HALF[q.cls] || 6 : 0;
    if (!q || q.dist > half + 1.5) out.off.push({ t: +((tick - t0) / 60).toFixed(1), x, z, d: q ? +(q.dist - half).toFixed(1) : 99, cls: q ? q.cls : null });
    cps.forEach((c, i) => { if (Math.hypot(c.x - x, c.z - z) <= 18) gateHit[i] = true; });
    const pr = progress(x, z);
    if (out.finishTick == null && pr.s >= total - 6) out.finishTick = tick;
    prev = [tick, 0, x, z, spd];
  }
  out.gatesMissed = gateHit.map((h, i) => (h ? null : i + 1)).filter(Boolean);
  out.finishS = out.finishTick ? +((out.finishTick - t0) / 60).toFixed(1) : null;
  return out;
}

const G = await launch();
console.log(`עלה ב-${G.loadS.toFixed(0)} שנ'. המסלול: ${Math.round(total)} מ', ${C.gates} שערים`);
const results = [];
let first = FULL;
for (const [car, style] of RUNS) {
  const ST = STYLES[style];
  const r = { car, style, full: first };
  // פרק 2 מההתחלה (דף חדש לכל ריצה — מצב נקי)
  if (results.length) { await G.close(); Object.assign(G, await launch()); }
  const vid = await toChapter2(G, { car });
  await waitFor(G, `() => window.__TC3D.api('missions').available().some((a) => a.id === 'm06')`, 60 * 90, 60);
  let s = await G.st();
  if (first) {
    // כמו שחקן: G (ההודעה של שוקי), נסיעה לקצה הצפוני של הטיילת לפי המסלול על הכבישים
    await G.tap('KeyG', 10);
    s = await G.st();
    r.s1 = { objective: s.a && s.a.objective, gps: s.ui.gps, marks3d: s.marks3d, target: s.a && s.a.target };
    const t0 = s.tick;
    const pts = roadPath(s.p, s.a.target);
    const d = await G.drive(pts, STYLES.reasonable, { stopShort: 6 });
    s = await G.st();
    r.s1.drive = { why: d.why, secs: +((s.tick - t0) / 60).toFixed(1), m: Math.round(d.total), maxK: d.maxK, step: s.a && s.a.stepId };
    console.log(`  s1: נסיעה ${Math.round(d.total)} מ' ב-${r.s1.drive.secs} שנ' (${d.why}) → ${r.s1.drive.step}`);
    // השיחה עם שוקי
    const t1 = s.tick;
    await waitFor(G, `() => { const a = window.__TC3D.api('missions').active(); return !a || a.type !== 'talk'; }`, 60 * 90, 30);
    s = await G.st();
    r.s2 = { secs: +((s.tick - t1) / 60).toFixed(1) };
    if (SHOTS) await G.shot('m06_gather');
  } else {
    await G.ev(() => { const M = window.__TC3D.api('missions'); M.start('m06', { force: true, from: 2 }); window.__TC3D.step(5); });
  }
  s = await G.st();
  // אל קו הזינוק (שלב ההתכנסות)
  const tgt = s.a && s.a.target;
  if (!first) {
    const h = C.start.heading, bx = C.start.x - Math.sin(h) * 40, bz = C.start.z + Math.cos(h) * 40;
    await G.ev(([vid, x, z, h]) => { const T = window.__TC3D; T.api('vehicles').teleport(vid, { x, z, heading: h }); T.step(30); }, [s.vid, bx, bz, h]);
  }
  s = await G.st();
  const g1 = await G.drive(roadPath(s.p, tgt), STYLES.careful, { stopShort: 2 });
  await waitFor(G, `() => { const a = window.__TC3D.api('missions').active(); return a && a.phase === 'run'; }`, 60 * 10, 10);
  s = await G.st();
  // היריב: הרכב של שוקי (ספורט, נהג AI) ליד קו הזינוק
  const rival = await G.ev(([x, z]) => { const V = window.__TC3D.api('vehicles'), P = window.__TC3D.api('player'); let b = null, bd = 60; for (const o of V.list()) { if (o.id === P.vehicle() || o.driver !== 'ai') continue; const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = o; } } return b ? { id: b.id, type: b.type, d: Math.round(bd) } : null; }, [s.p.x, s.p.z]);
  r.rival = rival;
  await G.watch(rival ? [rival.id] : []);
  await G.trk();
  await G.events();
  const t0 = s.tick;
  r.startPose = { x: Math.round(s.p.x), z: Math.round(s.p.z), dmg: s.dmg };
  const d = await G.drive(PATH, ST, { race: true, max: 60 * 240 });
  s = await G.st();
  const evs = await G.events();
  const trk = await G.trk();
  const fin = evs.find((e) => e.type === 'race:finished');
  const failed = evs.find((e) => e.type === 'mission:failed');
  const done = evs.find((e) => e.type === 'mission:completed');
  const started = evs.find((e) => e.type === 'race:started');
  r.player = { time: fin ? fin.p.time : null, place: fin ? fin.p.place : null, maxK: d.maxK, brakes: d.brakes, nitroTicks: d.nit, why: d.why, dmg: Math.round(s.dmg * 100) };
  r.result = done ? 'completed' : failed ? 'failed:' + failed.p.reason : 'none';
  r.collisions = evs.filter((e) => e.type === 'vehicle:collision').map((e) => ({ t: +((e.tick - t0) / 60).toFixed(1), vid: e.p.vid, other: e.p.other, imp: e.p.impulse }));
  r.lines = evs.filter((e) => e.type === 'audio:voice-start').map((e) => ({ t: +((e.tick - t0) / 60).toFixed(1), id: e.p.lineId }));
  r.gps = evs.filter((e) => e.type === '__gps' && e.p).map((e) => ({ t: +((e.tick - t0) / 60).toFixed(1), len: e.p.len, straight: e.p.straight }));
  const rt0 = started ? started.tick : t0;
  r.rivalA = analyzeRival(trk.filter((x) => x[0] >= rt0), rt0, fin ? fin.tick : null, C.legs.map((l) => ({ x: l.cp[0], z: l.cp[1] })));
  // גומייה: מהירות שוקי מול הפער (לפי ההתקדמות על הקו) — מהמסלול של השחקן (trail) ושל שוקי (trk)
  const ptrail = d.trail || [];
  const band = [];
  for (const [tick, , x, z, spd] of trk) {
    const pp = ptrail.reduce((b, q) => (Math.abs(q[5] - tick) < Math.abs((b || [0, 0, 0, 0, 0, -1e9])[5] - tick) ? q : b), null);
    if (!pp) continue;
    const gap = progress(x, z).s - progress(pp[0], pp[1]).s;
    band.push([+((tick - rt0) / 60).toFixed(1), Math.round(gap), Math.round(Math.abs(spd) * 3.6)]);
  }
  r.band = band.filter((_, i) => i % 6 === 0);
  r.rivalTrail = trk.filter((_, i) => i % 4 === 0).map((x) => [x[0] - rt0, x[2], x[3], Math.round(Math.abs(x[4]) * 3.6), x[6]]);
  r.playerTrail = ptrail.map((q) => [q[5] - rt0, q[0], q[1], q[2]]);
  results.push(r);
  const ra = r.rivalA;
  console.log(`${car}/${style}: שחקן ${r.player.time ?? '—'} שנ' (מקום ${r.player.place ?? '—'}, שיא ${r.player.maxK} קמ"ש, נזק ${r.player.dmg}%) · שוקי ${ra.finishS ?? '—'} שנ' (שיא ${ra.maxKmh} קמ"ש, הקפצות ${ra.jumps.length}, מחוץ לכביש ${ra.off.length}/${ra.samples} דגימות (city.onRoad: ${ra.offRoadCity}${Object.keys(ra.surf).length ? ' ' + JSON.stringify(ra.surf) : ''}), שערים שפספס: ${ra.gatesMissed.join(',') || 'אף אחד'}) → ${r.result} · התנגשויות ${r.collisions.length}`);
  first = false;
}
// השערים (מנתוני המסלול) — לבדיקת שוקי אחרי
writeJson('m06_races.json', { course: { start: C.start, length: C.length, gates: C.legs }, results });
await G.close();
