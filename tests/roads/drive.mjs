#!/usr/bin/env node
// נהג בדיקה: "קפיצה אנכית בנסיעה". נוהג ברכב של השחקן עם הפיזיקה האמיתית (dist בנוי, Chromium, ?test) לאורך:
//  1. כל הקשתות מסוג highway / avenue — שרשראות של אותו כביש, בשני הכיוונים, בנתיב הימני, במהירות הסוג (90 / 60 קמ"ש);
//  2. כל גשר (bridge:true) + ~80 מ' של כביש הגישה משני הצדדים, בשני הכיוונים — גם במעבר מהיר (110 קמ"ש).
// בכל צעד (1/60 שנ'): גובה הרכב, מגע עם הקרקע / באוויר, הגובה הצפוי של הכביש (world.raycastGround), ושקיעת הגלגלים.
// מזהה: באוויר (≥0.1 שנ') · תאוצה אנכית חריגה · מדרגה פתאומית בגובה · נפילה מתחת לכביש · גלגלים ששוקעים בכביש.
// פלט: tests/roads/drive_report.json (אותו מבנה כמו report.json — ‏tools/mapview/?issues=../../tests/roads/drive_report.json).
// שימוש: node tests/roads/drive.mjs [--bridges] [--edges 13,38,86] [--no-build] [--out path] [--car sedan] [--fast 110]
//        [--traces <dir מחוץ למאגר>] [--quiet]   (TC3D_DIST=<dist> — בלי בנייה). כ-1 דק׳ לריצה מלאה.
// קוד יציאה 1 אם יש בעיה "גבוהה".
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, argv, build, openGame, loadNet, buildChains, extend, buildPath, carGeom, classSpeed, installBot, driveRun, KMH } from './drive_lib.mjs';

const A = argv();
const OUT = path.resolve(A.get('--out', path.join(ROOT, 'tests', 'roads', 'drive_report.json')));
const BR_ONLY = A.has('--bridges');
const ONLY = A.get('--edges', '') ? new Set(A.get('--edges').split(',').map(Number)) : null;
const CAR = A.get('--car', 'sedan');
const FAST = Number(A.get('--fast', 110)) / KMH;
const TRACES = A.get('--traces', '');
const QUIET = A.has('--quiet');
if (TRACES && path.resolve(TRACES).startsWith(ROOT + path.sep)) throw new Error('העקבות — מחוץ למאגר');

// איך נמדד: y = נקודת המקור של הרכב (vehicles.get) בכל צעד; מהירות אנכית = הפרש/צעד, מוחלקת ב-3 צעדים; התאוצה — נגזרת
// מרכזית, מוחלקת שוב ב-3. "באוויר" — telemetry.onGround=false (אף גלגל) או airborne. שקיעת גלגל — מיקום 4 הגלגלים מהתנוחה
// (vehicles.doors נותן את הסיבוב המלא), והקרקע הפיזיקלית שלהם לפי אותו כלל של vehicles/ground+physics (שטח לכל גלגל, סיפון
// גשר אחד ממרכז המסה כמישור לכל הגלגלים) מול raycastGround בגלגל = הגלגל המצויר מתחת לכביש המצויר. ("מדוד מהתנוחה" — אותו
// דבר ממישור הגוף, לבדיקה.)
// ---- הספים. כיול (dist של סבב 5, sedan): בכבישים רגילים — 200 מ' ויותר מגשר, 140 אלף צעדים מעל 25 קמ"ש — |תאוצה אנכית|
// חציון 0.04, ‏99% ‏2.2, ‏99.9% ‏4.2, מרבית 5.3 מ'/שנ'² (כביש הטבעת בגבעות ב-95 קמ"ש); מדרגה בגוף ≤ 0.002 מ', בכביש ≤ 0.02 מ'.
// לכן 6 (בינונית) ו-10 (גבוהה) — כבישים רגילים שקטים, וכל גבנון/מדרגה אמיתיים בולטים. stats.calib בדוח — אותו חישוב בכל ריצה.
const TH = {
  air: 6, // צעדים בלי אף גלגל על הקרקע (0.1 שנ')
  accMed: 6, accHigh: 10, // |תאוצה אנכית| מ'/שנ'² (מוחלקת)
  step: 0.08, stepHigh: 0.25, // מדרגה בצעד אחד (מ'), מעבר למגמה
  fall: 1.5, // מתחת לכביש (מ')
  sink: 0.15, sinkSteps: 4, // גלגל מתחת לכביש המצויר (מ'), צעדים רצופים
  merge: 15, // איחוד בעיות סמוכות באותה קשת (מ')
  minChain: 40, // שרשרת קצרה מזה — מדלגים
};
const DT = 1 / 60;

const t0 = Date.now();
const net = await loadNet();
const geom = carGeom(CAR);
const E = net.edges;
const isMain = (e) => e.cls === 'highway' || e.cls === 'avenue';

// ---- תכנון הנסיעות ----
const runs = []; // { name, P, measure:(s)=>bool, speed, kind }
const flip = (seq) => seq.slice().reverse().map((s) => ({ e: s.e, dir: -s.dir }));
const dirName = (s) => (s.dir > 0 ? 'ab' : 'ba');

// גשרים: קבוצות של קשתות גשר צמודות (e38+e39)
function bridgeGroups() {
  const B = E.filter((e) => e.bridge);
  const seen = new Set(), groups = [];
  for (const b of B) {
    if (seen.has(b.id)) continue;
    const g = [b]; seen.add(b.id);
    for (let grow = true; grow;) {
      grow = false;
      for (const c of B) if (!seen.has(c.id) && g.some((x) => x.a === c.a || x.a === c.b || x.b === c.a || x.b === c.b)) { g.push(c); seen.add(c.id); grow = true; }
    }
    // סידור לרצף: מתחילים בקצה
    const deg = (n) => g.filter((x) => x.a === n || x.b === n).length;
    let n = [g[0].a, g[0].b, ...g.flatMap((x) => [x.a, x.b])].find((m) => deg(m) === 1) ?? g[0].a;
    const seq = [], left = new Set(g);
    while (left.size) {
      const x = [...left].find((y) => y.a === n || y.b === n);
      if (!x) break;
      left.delete(x); seq.push({ e: x, dir: x.a === n ? 1 : -1 }); n = x.a === n ? x.b : x.a;
    }
    groups.push(seq);
  }
  return groups;
}

function planChains() {
  const pred = ONLY ? (e) => ONLY.has(e.id) && !e.bridge : isMain;
  const chains = ONLY ? E.filter(pred).map((e) => [{ e, dir: 1 }]) : buildChains(net, pred);
  for (const ch of chains) {
    const L = ch.reduce((s, x) => s + x.e.L, 0);
    if (L < TH.minChain && !ONLY) continue;
    for (const [di, seq] of [ch, flip(ch)].entries()) {
      // לפני: עד 200 מ' כדי להגיע במהירות · אחרי: 40 מ' (שהקצה של השרשרת לא ייפול על פנייה חדה) — שניהם לא נמדדים
      const lead = extend(net, seq, 200, 'before');
      const tail = extend(net, seq, 40, 'after', { relax: 0 });
      const cls0 = seq[0].e.cls, cls1 = seq[seq.length - 1].e.cls;
      const P = buildPath(net, [...lead, ...seq, ...tail], { speed: (sg, k) => classSpeed(net, k < lead.length ? cls0 : k >= lead.length + seq.length ? cls1 : sg.e.cls) });
      const s0 = P.kS[lead.length][0], s1 = P.kS[lead.length + seq.length - 1][1];
      const ids = seq.map((x) => x.e.id);
      const name = ONLY ? `e${ids[0]} ${dirName(seq[0])}` : `${seq[0].e.name} e${ids[0]}${ids.length > 1 ? '…e' + ids[ids.length - 1] : ''} ${di ? 'חזור' : 'הלוך'}`;
      runs.push({ name, P, measure: (s) => s >= s0 && s <= s1, kind: 'road', km: L / 1000, edges: ids });
    }
  }
}

function planBridges() {
  const speeds = BR_ONLY || ONLY ? ['class', FAST] : [FAST];
  for (const g of bridgeGroups()) {
    if (ONLY && !g.some((x) => ONLY.has(x.e.id))) continue;
    if (g.reduce((s, x) => s + x.e.L, 0) < 20 && !g.some((x) => x.e.L > 20)) continue;
    for (const seq of [g, flip(g)]) {
      const lead = extend(net, seq, 320, 'before');
      const out = extend(net, seq, 130, 'after');
      for (const sp of speeds) {
        const vC = classSpeed(net, seq[0].e.cls);
        const v = sp === 'class' ? vC : sp;
        const P = buildPath(net, [...lead, ...seq, ...out], { speed: () => v });
        const b0 = P.kS[lead.length][0], b1 = P.kS[lead.length + seq.length - 1][1];
        const ids = seq.map((x) => 'e' + x.e.id).join('+');
        runs.push({ name: `גשר ${ids} ${dirName(seq[0])} ${Math.round(v * KMH)} קמ"ש`, P, measure: (s) => s >= b0 - 80 && s <= b1 + 80, kind: 'bridge', km: (b1 - b0 + 160) / 1000, bridge: [b0, b1], edges: seq.map((x) => x.e.id) });
      }
    }
  }
}

if (!BR_ONLY) planChains();
planBridges();

// ---- ניתוח עקבות של נסיעה אחת ----
// הכיול: "כבישים רגילים" = רחוק מ-200 מ' מקצות הגשרים; השאר — גשרים וגישות
const bridgeEnds = E.filter((e) => e.bridge).flatMap((e) => [e.pts[0], e.pts[e.pts.length - 1]]);
const nearBridge = (x, z) => bridgeEnds.some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 200 * 200);
const calib = { road: { av: [], step: [], rstep: [] }, bridge: { av: [], step: [], rstep: [] } };
function analyze(run, res) {
  const { tr } = res, P = run.P, n = tr.y.length;
  const out = [];
  const y = tr.y, rg = tr.rg, on = tr.on, air = tr.air;
  const vy = new Float64Array(n), vys = new Float64Array(n), av = new Float64Array(n), avs = new Float64Array(n);
  for (let k = 1; k < n; k++) vy[k] = (y[k] - y[k - 1]) / DT;
  vy[0] = vy[1] || 0;
  const sm3 = (a, o) => { for (let k = 0; k < n; k++) o[k] = (a[Math.max(0, k - 1)] + a[k] + a[Math.min(n - 1, k + 1)]) / 3; };
  sm3(vy, vys);
  for (let k = 1; k < n - 1; k++) av[k] = (vys[k + 1] - vys[k - 1]) / (2 * DT);
  sm3(av, avs);
  const meta = (k) => { const i = tr.i[k]; const sg = P.seq[P.k[i]]; return { s: P.s[i], e: sg.e, dir: sg.dir }; };
  // התנגשויות סמוכות: 'terrain' = המרכב נגע בכביש; אחר (בניין, מעקה, רכב) — הקפיצה אולי מההתנגשות ולא מהכביש
  const hitNote = (k) => {
    const h = (tr.hit || []).filter((x) => Math.abs(x[0] - k) <= (/^terrain/.test(x[1]) ? 12 : 30));
    if (!h.length) return '';
    const t = h.filter((x) => /^terrain/.test(x[1])), o = h.filter((x) => !/^terrain/.test(x[1]));
    return (t.length ? ` · המרכב נגע בכביש (מכה ${Math.max(...t.map((x) => x[2]))})` : '') + (o.length ? ` · התנגשות: ${o[0][1].split('@')[0]}` : '');
  };
  const ev = (kind, sev, k, value, what) => {
    const m = meta(k);
    what = [what, hitNote(k).replace(/^ · /, '')].filter(Boolean).join(' · ');
    out.push({ kind, sev, x: tr.x[k], z: tr.z[k], value: +value.toFixed(kind === 'air' ? 2 : kind === 'accel' ? 1 : 2), edge: m.e.id, dir: m.dir > 0 ? 'ab' : 'ba', kmh: Math.round(tr.kmh[k]), s: m.s, what, lat: tr.lat[k], bridge: !!m.e.bridge, run: run.name });
  };
  const nearAir = (k, w) => { for (let j = Math.max(0, k - w); j <= Math.min(n - 1, k + w); j++) if (!on[j] || air[j]) return true; return false; };
  const START = 30; // אחרי ההצבה
  let airRun = 0, airK = -1, sinkRun = 0, sinkK = -1, sinkMax = 0, sinkBMax = 0;
  let accK = -1, accPeak = 0;
  const flushAcc = () => { if (accK >= 0) { ev('accel', accPeak >= TH.accHigh ? 'high' : 'medium', accK, accPeak, ''); accK = -1; accPeak = 0; } };
  for (let k = START; k < n; k++) {
    const m = meta(k);
    if (!run.measure(m.s)) { airRun = 0; sinkRun = 0; flushAcc(); continue; }
    const c = m.e.bridge || nearBridge(tr.x[k], tr.z[k]) ? calib.bridge : calib.road;
    // באוויר
    const off = !on[k] || air[k];
    if (off) { if (!airRun) airK = k; airRun++; }
    if (!off || k === n - 1) {
      if (airRun >= TH.air) {
        // הנחיתה: שיא התאוצה עד 0.3 שנ' אחרי
        let land = 0; for (let j = k; j < Math.min(n, k + 18); j++) land = Math.max(land, Math.abs(avs[j]));
        const ka = airK + Math.floor(airRun / 2);
        ev('air', 'high', airK, airRun * DT, `נחיתה ${land.toFixed(0)} מ'/שנ'², ${(tr.y[ka] - tr.rg[ka]).toFixed(1)} מ' מעל הכביש`);
      }
      airRun = 0;
    }
    // נפילה
    if (y[k] < rg[k] - TH.fall && (k === START || !(y[k - 1] < rg[k - 1] - TH.fall))) ev('fall', 'high', k, rg[k] - y[k], 'מתחת ל-raycastGround');
    // נפל למים מהנתיב (הנהר/הים מתחת לכביש)
    if (tr.wat && tr.wat[k] && !tr.wat[k - 1]) ev('fall', 'high', k, Math.max(0, tr.rg[Math.max(0, k - 20)] - rg[k]), 'נכנס למים');
    // תאוצה אנכית (על הקרקע, מעל 20 קמ"ש; בלי האוויר והנחיתה — הם בבעיית האוויר)
    const fast = tr.kmh[k] > 25;
    if (!nearAir(k, 4) && k > START + 3 && tr.kmh[k] > 20) {
      const a = Math.abs(avs[k]);
      if (fast) c.av.push(a);
      if (a >= TH.accMed) { if (a > accPeak) { accK = k; accPeak = a; } } else flushAcc();
    } else flushAcc();
    // מדרגה: בגוף (שארית מעבר למגמה) ובכביש עצמו (raycastGround)
    if (k >= START + 2 && on[k] && on[k - 1] && on[k - 2]) {
      const r = Math.abs(y[k] - 2 * y[k - 1] + y[k - 2]);
      const rr = Math.abs(rg[k] - 2 * rg[k - 1] + rg[k - 2]);
      if (fast) { c.step.push(r); c.rstep.push(rr); }
      if (r >= TH.step) ev('step', r >= TH.stepHigh ? 'high' : 'medium', k, r, 'בגוף הרכב');
      else if (rr >= TH.step) ev('step', rr >= TH.stepHigh ? 'high' : 'medium', k, rr, 'בכביש (raycastGround)');
    }
    // שקיעת גלגלים
    if (on[k] && tr.sink[k] >= TH.sink) { if (!sinkRun) { sinkK = k; sinkMax = 0; sinkBMax = 0; } sinkRun++; sinkMax = Math.max(sinkMax, tr.sink[k]); sinkBMax = Math.max(sinkBMax, tr.sinkB[k]); }
    else {
      if (sinkRun >= TH.sinkSteps) ev('sink', 'medium', sinkK, sinkMax, `מדוד מהתנוחה: ${sinkBMax.toFixed(2)} מ'`);
      sinkRun = 0;
    }
  }
  flushAcc();
  return out;
}

// ---- הרצה ----
const dist = build(A.has('--no-build'));
const G = await openGame({ dist, query: 'test&nosave&tod=13&rstill', viewport: { width: 320, height: 200 } });
const events = [];
const runLog = [];
let steps = 0, km = 0;
try {
  await G.page.evaluate(installBot);
  const su = await G.page.evaluate((t) => window.__DB.setup(t), geom.type);
  if (!QUIET) console.log(`רכב: ${su.type} (${su.vid}) · תנועה: ${su.traffic} · נסיעות: ${runs.length}`);
  for (const [ri, run] of runs.entries()) {
    const tr0 = Date.now();
    const res = await driveRun(G.page, run.P, geom);
    const evs = res.segs.flatMap((sg) => analyze(run, sg));
    events.push(...evs);
    steps += res.steps; km += run.km;
    let latMax = 0, vmax = 0;
    const fails = [], hitsO = [];
    for (const sg of res.segs) {
      for (let k = 30; k < sg.tr.lat.length; k++) if (run.measure(run.P.s[sg.tr.i[k]])) latMax = Math.max(latMax, sg.tr.lat[k]);
      for (const v of sg.tr.kmh) vmax = Math.max(vmax, v);
      if (sg.why !== 'end') fails.push(`${sg.why}@${sg.at ? sg.at.map((v) => Math.round(v)).join(',') : '?'}`);
      for (const h of sg.tr.hit) if (!/^terrain/.test(h[1])) hitsO.push(h[1]);
    }
    runLog.push({ name: run.name, kind: run.kind, steps: res.steps, why: res.why, fails, hits: hitsO.slice(0, 6), len: Math.round(run.P.L), latMax: +latMax.toFixed(1), vmax, events: evs.length, ms: Date.now() - tr0 });
    if (TRACES) {
      fs.mkdirSync(TRACES, { recursive: true });
      res.segs.forEach((sg, si) => fs.writeFileSync(path.join(TRACES, `run_${String(ri).padStart(3, '0')}${si ? '_' + si : ''}.json`), JSON.stringify({ name: run.name, bridge: run.bridge, path: { x: run.P.x, z: run.P.z, s: run.P.s, vT: run.P.vT }, tr: sg.tr })));
    }
    if (!QUIET) console.log(`  ${String(ri + 1).padStart(3)}/${runs.length} ${run.name.padEnd(40)} ${String(Math.round(run.P.L)).padStart(5)} מ' ${res.why.padEnd(8)} עד ${vmax} קמ"ש, סטייה ${latMax.toFixed(1)} מ', ${evs.length} אירועים${fails.length ? ' · ' + fails.join(' ') : ''}`);
  }
} finally {
  if (G.errors.length && !QUIET) console.log('שגיאות בדף:', G.errors.slice(0, 5).join(' | '));
  await G.close();
}

// ---- איחוד: אותה קשת + אותו סוג, עד 15 מ' ----
const SEVO = { high: 0, medium: 1, low: 2 };
const KIND_HE = { air: 'באוויר', accel: 'תאוצה אנכית', step: 'מדרגה', fall: 'נפילה מתחת לכביש', sink: 'גלגל שוקע בכביש' };
const unit = { air: "שנ'", accel: "מ'/שנ'²", step: "מ'", fall: "מ'", sink: "מ'" };
const groups = [];
for (const e of events.sort((a, b) => SEVO[a.sev] - SEVO[b.sev] || b.value - a.value)) {
  const g = groups.find((g) => g.edge === e.edge && g.kind === e.kind && g.list.some((o) => Math.hypot(o.x - e.x, o.z - e.z) < TH.merge));
  if (g) g.list.push(e); else groups.push({ edge: e.edge, kind: e.kind, list: [e] });
}
const issues = groups.map((g) => {
  const w = g.list[0]; // הגרוע (מיון לפי חומרה ואז ערך)
  const dirs = [...new Set(g.list.map((o) => o.dir))].join('+');
  const sp = [...new Set(g.list.map((o) => o.kmh))].sort((a, b) => a - b);
  const info = `${KIND_HE[w.kind]} ${w.value} ${unit[w.kind]} · e${w.edge} ${w.dir === 'ab' ? 'a→b' : 'b→a'} · ${w.kmh} קמ"ש${w.what ? ' · ' + w.what : ''}${g.list.length > 1 ? ` (×${g.list.length}, ${dirs}, ${sp[0]}–${sp[sp.length - 1]} קמ"ש)` : ''}${w.lat > 2.5 ? ` · סטייה מהנתיב ${w.lat} מ'` : ''}`;
  return { type: 'drive_jump', sev: w.sev, x: +w.x.toFixed(1), z: +w.z.toFixed(1), info, edge: w.edge, dir: w.dir, kind: w.kind, value: w.value, kmh: w.kmh, bridge: w.bridge, hits: g.list.length };
}).sort((a, b) => SEVO[a.sev] - SEVO[b.sev] || a.edge - b.edge);

const pct = (arr, p) => { if (!arr.length) return 0; const s = Float64Array.from(arr).sort(); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3); };
const cal = (c) => ({ n: c.av.length, av: { p50: pct(c.av, 0.5), p99: pct(c.av, 0.99), p999: pct(c.av, 0.999), max: pct(c.av, 1) }, step: { p99: pct(c.step, 0.99), max: pct(c.step, 1) }, roadStep: { p99: pct(c.rstep, 0.99), max: pct(c.rstep, 1) } });
const bySev = { high: 0, medium: 0, low: 0 };
const byKind = {};
for (const i of issues) { bySev[i.sev]++; byKind[i.kind] = byKind[i.kind] || { high: 0, medium: 0, low: 0 }; byKind[i.kind][i.sev]++; }
const report = {
  generated: new Date().toISOString(),
  stats: { edges: new Set(runs.flatMap((r) => r.edges)).size, runs: runs.length, km: +km.toFixed(1), ms: Date.now() - t0, steps, car: geom.type, mode: BR_ONLY ? 'bridges' : ONLY ? 'edges' : 'full', thresholds: TH, calib: { road: cal(calib.road), bridge: cal(calib.bridge) }, botFailures: runLog.filter((r) => r.fails.length).map((r) => `${r.name}: ${r.fails.join(" ")}`) },
  bySev, byKind, issues, runs: runLog,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 1));

console.log(`נהג הבדיקה (${geom.type}): ${runs.length} נסיעות, ${report.stats.km} ק"מ נמדדים, ${steps} צעדים — ${(report.stats.ms / 1000).toFixed(0)} שנ'`);
const c = report.stats.calib;
console.log(`  כיול (כבישים רגילים — 200 מ' ויותר מגשר, >25 קמ"ש): |תאוצה אנכית| חציון ${c.road.av.p50}, 99% ${c.road.av.p99}, 99.9% ${c.road.av.p999}, מרבית ${c.road.av.max} מ'/שנ'² · מדרגה בגוף מרבית ${c.road.step.max} מ'`);
console.log(`  כיול (גשרים ו-200 מ' לפניהם/אחריהם):    |תאוצה אנכית| חציון ${c.bridge.av.p50}, 99% ${c.bridge.av.p99}, מרבית ${c.bridge.av.max} מ'/שנ'²`);
for (const [k, v] of Object.entries(byKind)) console.log(`  ${KIND_HE[k].padEnd(18)} גבוהה ${v.high}  בינונית ${v.medium}`);
if (report.stats.botFailures.length) console.log(`  הנהג נתקע / יצא מהמסלול (הוצב מחדש 40 מ' הלאה): ${report.stats.botFailures.join(' | ')}`);
console.log(`סה"כ: גבוהה ${bySev.high}, בינונית ${bySev.medium}, נמוכה ${bySev.low} → ${OUT}`);
if (!QUIET) for (const i of issues.slice(0, 40)) console.log(`  [${i.sev}] ${i.kind} (${i.x}, ${i.z}) ${i.info}`);
process.exitCode = bySev.high > 0 ? 1 : 0;
