// בדיקת במאי הסצנות (src/systems/missions/scenes.js) על סצנות אמיתיות מהסיפור: m01.s2 (זאב), m06 (שוקי), m08 (שבתאי),
// m07 (מנשה ושמואל), m09 (גדעון), שבתאי ויוני יחד, וסצנה עם הגדרה כתובה (cast / open / act / close).
// בודק: אין הקפצות מול העיניים (גם יוסף), הדמויות במקום ומסתכלות נכון, הפה רק עם הקול, המצלמה לא בקיר ולא מתחת לקרקע,
// הסוף חלק (אין קפיצת מצלמה מעל 1.5 מ' בין פריימים), השליטה חוזרת, onDone פעם אחת, דילוג על שורה ועל סצנה, stop באמצע, דמות שנעלמת.
// צילומים (960×540) של כל שוט → $TC3D_SHOTS או <tmp>/tc3d_shots/scenes.
// שימוש: node tests/missions/scenes.mjs [--dist=תיקייה] [--only=m01,m06,m07,m08,m09,pair,spec,skip,stop,gone,crowd,give,path,aside] [--no-shots]
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'scenes'));
const argv = process.argv.slice(2);
const arg = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const only = arg('only').split(',').filter(Boolean);
const storyIds = arg('story').split(',').filter(Boolean); // --story=m01,m02 — משחקים את המשימה עצמה ובודקים כל סצנה שיש בה, גם את שיחת הסיום
const sideIds = arg('side').split(',').filter(Boolean); // --side=bus5.stop,118.sale | --side=all — הסצנות של סיפורי הצד עם 3 דמויות ומעלה, במקום האמיתי שלהן
const SIDE3 = ['118.open', '118.sale', 'air.healA', 'air.healB', 'bus5.stop', 'bus5.last', 'gemach.keys', 'z_kite.ship', 'z_parcel.guestA', 'z_parcel.guestB'];
const want = (k) => !storyIds.length && !sideIds.length && (!only.length || only.includes(k));
const shots = !argv.includes('--no-shots');
const DIST = path.resolve(arg('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!arg('dist') && !argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, cond, info = '') => { if (cond) pass++; else fail++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const solver = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
const mission = (id) => { for (let c = 1; c <= 6; c++) { const m = JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/missions_ch${c}.json`), 'utf8')).missions.find((x) => x.id === id); if (m) return m; } return null; };
// השיחה הראשונה פנים אל פנים במשימה, לפי הנתונים (בלי מזהה קשיח): קודם עם scene, אחרת כל talk מסוג scene
const firstTalk = (id) => { const t = mission(id).steps.filter((s) => s.type === 'talk' && (s.kind || 'scene') === 'scene' && (s.npc !== false || s.scene)); const s = t.find((x) => x.scene) || t[0]; return s ? s.id : null; };
// השורות של שבתאי ויוני יחד ב-m08 (באיזה שלב שלא יהיו)
const pairLines = () => { const has = (l) => Array.isArray(l) && l.some((x) => x.char === 'shabtai') && l.some((x) => x.char === 'yoni'); for (const s of mission('m08').steps) for (const l of [s.lines, s.say && s.say.lines]) if (has(l)) return l; return []; };

// בתוך הדף: מקליט בכל צעד את מה שאסור שיקרה
const PAGE = () => {
  const T = window.__TC3D;
  const S = () => T.api('missions')._scenes, N = () => T.api('npc'), P = () => T.api('player');
  const cam = () => T.api('render').camera();
  let prevCam = null; // המצלמה של הצעד הקודם: קפיצה נחשבת רק אם ראו את המקום לפני החיתוך
  const seen = (x, y, z, c = cam()) => {
    c.updateMatrixWorld();
    const m = c.matrixWorld.elements; if ((x - c.position.x) * -m[8] + (y - c.position.y) * -m[9] + (z - c.position.z) * -m[10] <= 0) return false; // מאחורי המצלמה (ההטלה לבדה לא מבחינה בזה)
    const v = c.position.clone().set(x, y, z).project(c);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return false;
    const d = { x: x - c.position.x, y: y - c.position.y, z: z - c.position.z }, L = Math.hypot(d.x, d.y, d.z);
    if (L > 55) return false;
    const h = T.api('city').raycast(c.position, { x: d.x / L, y: d.y / L, z: d.z / L }, L);
    return !h || h.distance > L * 0.97;
  };
  const R = window.__scn = { pops: [], ypop: 0, mouth: [], bad: [], maxMs: 0, done: 0, prev: {}, lastSeq: 0, seen };
  R.reset = () => { R.pops = []; R.block = {}; R.ypop = 0; R.mouth = []; R.bad = []; R.over = null; R.maxMs = 0; R.done = 0; R.prev = {}; };
  // n צעדים; ציור בסוף
  R.adv = (n) => {
    for (let k = 0; k < n; k += 3) {
      const t0 = performance.now();
      T.stepOnly(3);
      R.maxMs = Math.max(R.maxMs, performance.now() - t0);
      const st = S().state();
      if (!st) break;
      R.lastTries = { tries: st.tries, cast: st.cast.map((a) => [a.id, a.gone, a.arrived, a.pending]) };
      const y = P().position();
      if (R.prev.y && !P().vehicle()) R.ypop = Math.max(R.ypop, Math.hypot(y.x - R.prev.y.x, y.z - R.prev.y.z));
      R.prev.y = { x: y.x, z: y.z };
      for (const a of st.cast) {
        const g = N().get(a.id);
        const was = R.prev[a.id];
        if (g) {
          const jump = was ? Math.hypot(g.x - was.x, g.z - was.z) : 99;
          // הופעה או קפיצה — מותרת רק מחוץ לתמונה
          const pc = prevCam || cam();
          if (jump > 0.5 && ((seen(g.x, g.y + 1.4, g.z) && seen(g.x, g.y + 1.4, g.z, pc)) || (was && seen(was.x, g.y + 1.4, was.z, pc))) && !(was === undefined && R.had && R.had.includes(a.id))) R.pops.push([a.id, st.phase, +jump.toFixed(2), st.index]);
          const sp = T.api('missions').speaking && T.api('missions').speaking(); // שורה של התור (עומד ליד יוסף) שעוד נשמעת כשהסצנה נפתחת
          if (g.talking && !(st.started && st.who === a.id) && !(sp && sp.char === a.id)) R.mouth.push([a.id, st.index]);
          R.prev[a.id] = { x: g.x, z: g.z };
        }
      }
      // מישהו שמסתיר: גוף על הקו שבין המצלמה למי שהשוט עליו, או צמוד לעדשה בתוך התמונה (לא בזמן מעבר בין שוטים)
      if (st.shot && st.shotT > 0.7) {
        const C = cam().position, e = cam().matrixWorld.elements, fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1;
        const all = [['yosef', y.x, y.z], ...N().list().map((id) => { const g = N().get(id); return g && !g.ride ? [id, g.x, g.z] : null; }).filter(Boolean)], on = all.find((q) => q[0] === st.on);
        const inView = (x, z) => { const dx = x - C.x, dz = z - C.z, d = Math.hypot(dx, dz) || 1; return (dx * fx + dz * fz) / (d * fl) > Math.cos(Math.atan(Math.tan((cam().fov * Math.PI) / 360) * cam().aspect)); };
        for (const q of all) {
          if (q[0] === st.on) continue;
          const dx = q[1] - C.x, dz = q[2] - C.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / fl;
          let why = st.shot !== 'over' && f > 0.2 && d < 0.9 && f / d > 0.8 ? 'עדשה' : null;
          // שוט שנכתב ביד (custom) הוא לפעמים על חפץ או על כל הקבוצה: סופרים רק כשמי שמדבר באמת בתוך התמונה
          if (on && (st.shot !== 'custom' || (st.started && st.who === st.on && inView(on[1], on[2])))) { const ox = on[1] - C.x, oz = on[2] - C.z, L = Math.hypot(ox, oz) || 1, k = (dx * ox + dz * oz) / L; if (k > 0.3 && k < L - 0.5 && Math.abs(dx * oz - dz * ox) / L < 0.22) why = 'על הקו'; }
          if (why) { const key = q[0] + ' ' + why + ' ' + st.shot + ':' + st.on; R.block[key] = (R.block[key] || 0) + 3; }
        }
      }
      prevCam = cam().clone();
      const c = cam().position, gy = T.api('world').raycastGround(c.x, c.z);
      if (Number.isFinite(gy) && c.y < gy + 0.25 && gy - c.y < 2.5) R.bad.push([+c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1), +gy.toFixed(1)]);
      // משטח מעל המצלמה: רושמים גם את השטח עצמו ואת סיפון הכביש, כדי לדעת אם זה גשר
      if (Number.isFinite(gy) && gy - c.y >= 2.5) R.over = { cam: +c.y.toFixed(1), top: +gy.toFixed(1), terrain: +T.api('world').heightAt(c.x, c.z).toFixed(1), deck: T.api('city').heightOnRoad(c.x, c.z), x: +c.x.toFixed(0), z: +c.z.toFixed(0) };
    }
    return S().state();
  };
  // הסוף: פריים־פריים, כמה המצלמה זזה
  R.tail = (n = 80) => {
    let max = 0, p = cam().position.clone();
    for (let i = 0; i < n; i++) { T.stepOnly(1); const q = cam().position; max = Math.max(max, Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)); p = q.clone(); }
    return { max: +max.toFixed(3), mode: P().cameraMode(), hud: document.querySelector('.tcui').dataset.hud || '', ctl: P().controlEnabled(), active: S().active(), action: P().action(), lockedBy: (() => { const a = T.api('missions').active(); return a && a.type === 'race' ? 'ספירה למירוץ' : null; })() };
  };
  R.start = (lines, spec) => { R.reset(); R.had = N().list(); return !!S().play(null, spec || null, lines, { onDone: () => { R.done++; } }); };
  // משימה אמיתית: פותר המשימות קורא ל-step, וכל סצנה שמתחילה נבדקת כאן עד סופה (צילום ישר מהקנבס)
  R.scenes = [];
  R.watch = (shots) => {
    const step0 = T.step.bind(T);
    let inside = false;
    T.step = (n) => {
      const out = step0(n);
      if (inside || !S().active() || !S().state()) return out;
      inside = true;
      R.reset(); R.had = N().list();
      const m = T.api('missions').active() || {}, first = S().state();
      const rec = { m: m.id, step: m.stepId, intro: !!m.intro, lead: first.id, kinds: [], img: [], face: null, hud: '', car: false, stage: 0, gone: [] };
      let last = -1;
      for (let g = 0; g < 1500; g++) {
        const s = R.adv(6);
        if (!s) break;
        rec.car = s.inCar; rec.stage = Math.max(rec.stage, s.cast.filter((a) => a.exists).length); rec.gone = s.cast.filter((a) => a.gone).map((a) => a.id);
        rec.last = { ph: s.phase, i: s.index, hide: s.hide, nocam: s.nocam, tries: s.tries, cast: s.cast.map((a) => ({ id: a.id, x: +a.x.toFixed(1), z: +a.z.toFixed(1), mx: +a.mx.toFixed(1), mz: +a.mz.toFixed(1), ok: a.arrived, pend: a.pend, path: a.path, bl: +a.blockT.toFixed(1) })), ym: s.ym };
        if (document.querySelector('.tcui').dataset.hud !== 'cine') rec.hud = 'on';
        if (s.phase === 'lines' && s.shotT > 0.9 && s.cast.every((a) => a.arrived || a.gone)) rec.face = R.facing();
        if (s.shot && s.cuts !== last && s.shotT > (last < 0 ? 1.2 : 0.7)) {
          last = s.cuts; rec.kinds.push(s.shot + ':' + s.on + '@' + s.index);
          if (shots) { P()._camSettle(); T.render(); rec.img.push(T.api('render').canvas().toDataURL('image/jpeg', 0.8)); }
        }
      }
      let max = 0, p = cam().position.clone();
      for (let i = 0; i < 70 && !S().active(); i++) { T.stepOnly(1); const q = cam().position; max = Math.max(max, q.distanceTo(p)); p = q.clone(); }
      Object.assign(rec, { pops: R.pops, block: Object.entries(R.block).filter((x) => x[1] > 24), ypop: R.ypop, mouth: R.mouth, bad: R.bad.length, badAt: R.bad[0], over: R.over, max: +max.toFixed(2), film: (T.api('missions').active() || {}).type === 'lapse', ended: !S().active() || S().state() !== first, hudAfter: S().active() ? '' : document.querySelector('.tcui').dataset.hud || '' });
      R.scenes.push(rec);
      inside = false;
      return out;
    };
  };
  // אל מי כל אחד פונה בפועל
  R.facing = () => { const st = S().state(); const y = P().position(); return st.cast.filter((a) => a.exists).map((a) => { const t = a.look === 'yosef' ? y : st.cast.find((b) => b.id === a.look) || T.api('world').poi(a.look); const g = N().get(a.id); const w = Math.atan2(t.x - g.x, -(t.z - g.z)); return { id: a.id, look: a.look, err: g.ride || g.state === 'sit' ? 0 : +Math.abs(Math.atan2(Math.sin(w - g.heading), Math.cos(w - g.heading))).toFixed(2), off: g.ride ? 0 : +Math.hypot(g.x - a.mx, g.z - a.mz).toFixed(2), ride: g.ride || undefined, arrived: a.arrived }; }); };
};

async function open() {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  page.errs = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text()); });
  page.on('pageerror', (e) => page.errs.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test=missions&seed=5');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.addScriptTag({ content: solver });
  await page.evaluate(PAGE);
  await page.evaluate(() => window.__TC3D.step(30));
  return page;
}
// עד שלב מסוים במשימה (הסצנה שלו מתחילה לבד דרך המנוע)
const toStep = (page, id, step, phase) => page.evaluate(async ([id, step, phase]) => {
  const T = window.__TC3D, M = T.api('missions');
  window.__scn.reset();
  window.__scn.had = [];
  M.start(id, { force: true });
  const r = await window.__solveMission(id, { noStart: true, untilStep: step, untilPhase: phase });
  window.__scn.had = T.api('npc').list();
  // השיחה הקודמת עוד מתנגנת — הסצנה מתחילה רק אחריה
  let w = 0; for (; w < 700 && phase === undefined && !M._scenes.active(); w++) T.stepOnly(5);
  return { ok: r.ok, why: r.why, at: M.active(), car: !!T.api('player').vehicle(), wait: w * 5 };
}, [id, step, phase]);

// מריץ סצנה פעילה עד הסוף, מצלם כל שוט ובודק
async function runScene(page, tag, { minCast = 1, minShots = 2 } = {}) {
  let last = -1, n = 0, talkSeen = false, face = null, final = null, hudBad = '';
  const kinds = [];
  for (let guard = 0; guard < 900; guard++) {
    const st = await page.evaluate(() => { const s = window.__scn.adv(9); return s && { cuts: s.cuts, shot: s.shot, on: s.on, i: s.index, phase: s.phase, shotT: s.shotT, talking: window.__TC3D.api('npc').list().some((id) => window.__TC3D.api('npc').get(id).talking), cast: s.cast.filter((a) => a.exists).length, arrived: s.cast.every((a) => a.arrived || a.gone), started: s.started, nocam: s.nocam, hud: document.querySelector('.tcui').dataset.hud }; });
    if (!st) break;
    if (st.talking) talkSeen = true;
    if (st.hud !== 'cine') hudBad = st.hud || 'on';
    final = st;
    if (st.arrived && st.phase === 'lines' && st.started && st.shotT > 1) face = await page.evaluate(() => window.__scn.facing());
    if (st.cuts !== last && st.shot && st.shotT > (n ? 0.45 : 1.15)) {
      last = st.cuts; kinds.push(`${st.shot}:${st.on}`);
      if (shots) { await page.evaluate(() => { window.__TC3D.api('player')._camSettle(); window.__TC3D.render(); }); await page.screenshot({ path: path.join(SHOTS, `${tag}_${String(n).padStart(2, '0')}_${st.shot}_${st.on}_l${st.i}.png`) }).catch(() => {}); }
      n++;
    }
  }
  const tail = await page.evaluate(() => window.__scn.tail());
  if (shots) { await page.evaluate(() => window.__TC3D.render()); await page.screenshot({ path: path.join(SHOTS, `${tag}_zz_after.png`) }).catch(() => {}); }
  const r = await page.evaluate(() => { const R = window.__scn; return { pops: R.pops, ypop: R.ypop, mouth: R.mouth, block: R.block, bad: R.bad, maxMs: Math.round(R.maxMs), done: R.done }; });
  console.log(`  ${tag}: ${kinds.join(' → ')} · צעד כבד ביותר ${r.maxMs} מ"ש`);
  if (!kinds.length) console.log('  אין שוטים: ' + JSON.stringify(await page.evaluate(() => window.__scn.lastTries || null)));
  ok(`${tag}: דמויות על הבמה (${final && final.cast})`, final && final.cast >= minCast && !final.nocam);
  ok(`${tag}: לפחות ${minShots} שוטים`, kinds.length >= minShots, kinds.length + '');
  ok(`${tag}: אף דמות לא צצה ולא קפצה מול המצלמה`, !r.pops.length, JSON.stringify(r.pops.slice(0, 4)));
  { const b = Object.entries(r.block).filter((x) => x[1] > 24); ok(`${tag}: אף אחד לא עומד מול המצלמה`, !b.length, JSON.stringify(b)); }
  ok(`${tag}: יוסף לא מוקפץ`, r.ypop < 0.5, r.ypop.toFixed(2) + " מ'");
  ok(`${tag}: הדמות מדברת, והפה רק עם הקול`, talkSeen && !r.mouth.length, JSON.stringify(r.mouth.slice(0, 3)));
  ok(`${tag}: כולם במקום ומסתכלים נכון`, face && face.every((f) => f.arrived && f.off < 0.5 && f.err < 0.5), JSON.stringify(face));
  ok(`${tag}: מסך של סרט לאורך הסצנה`, !hudBad, hudBad);
  ok(`${tag}: המצלמה מעל הקרקע`, !r.bad.length, r.bad.length + '');
  ok(`${tag}: הסוף חלק (קפיצה ≤ 1.5 מ')`, tail.max <= 1.5, tail.max + " מ'");
  ok(`${tag}: השליטה והמצלמה חזרו`, (tail.ctl || tail.lockedBy) && !tail.active && tail.mode !== 'cut' && tail.hud === '' && tail.action !== 'talk', JSON.stringify(tail));
  return r;
}

try {
  for (const id of storyIds) {
    console.log('— הסיפור: ' + id);
    const page = await open();
    const res = await page.evaluate(async ([id, shots]) => { // m18: הפותר מחזיר Promise (חדרים נטענים בזמן אמת)
      const T = window.__TC3D, R = window.__scn;
      R.watch(shots);
      T.api('missions').start(id, { force: true });
      const r = await window.__solveMission(id, { noStart: true });
      T.step(60);
      return { ok: r.ok, why: r.why, forced: r.forced, scenes: R.scenes };
    }, [id, shots]);
    ok(`${id}: המשימה הושלמה`, res.ok && !(res.forced || []).length, (res.why || '') + ' ' + (res.forced || []).join(','));
    res.scenes.forEach((s, i) => {
      const t = `${id}/${s.step}${s.intro ? '+' : ''}#${i}`;
      s.img.forEach((d, k) => fs.writeFileSync(path.join(SHOTS, `story_${id}_${i}_${k}_${s.kinds[k].replace(/[:@]/g, '_')}.jpg`), Buffer.from(d.split(',')[1], 'base64')));
      const f = [];
      if (s.kinds.length < 1) f.push('אין שוטים');
      if (s.pops.length) f.push('קפיצה מול המצלמה ' + JSON.stringify(s.pops.slice(0, 2)));
      if (s.block.length) f.push('עומד מול המצלמה ' + JSON.stringify(s.block));
      if (s.ypop >= 0.5) f.push('יוסף הוקפץ ' + s.ypop.toFixed(1));
      if (s.mouth.length) f.push('פה בלי קול ' + JSON.stringify(s.mouth.slice(0, 3)) + ' ×' + s.mouth.length);
      if (s.gone.length) f.push('לא על הבמה: ' + s.gone.join());
      if (!s.face) f.push('לא הגיעו למקום'); else if (!s.face.every((x) => x.off < 0.6 && x.err < 0.7)) f.push('מבט/מקום ' + JSON.stringify(s.face));
      if (s.bad) f.push('מתחת לקרקע ' + JSON.stringify(s.badAt)); if (s.over) console.log('    משטח מעל המצלמה: ' + JSON.stringify(s.over)); if (s.hud) f.push('HUD מכסה'); if (s.hudAfter && !s.film) f.push('HUD לא חזר'); /* film: ישר אחרי הסצנה מתחיל צילום (השקיעה ב-m10) */ if (s.max > 1.5 && !s.film) f.push('סוף קופץ ' + s.max);
      ok(`${t} ${s.lead}${s.car ? ' (ברכב)' : ''}: ${s.kinds.join(' → ')}`, !f.length, f.join(' · '));
      if (f.length) console.log('    ' + JSON.stringify(s.last).slice(0, 900));
    });
    ok(`${id}: היו סצנות (${res.scenes.length}), בלי שגיאות`, (res.scenes.length > 0 || !firstTalk(id) || id === 'm18' /* מביימות בעצמן (createSeq, give), לא דרך scenes.play */) && !page.errs.length, page.errs.slice(0, 2).join(' | '));
    await page.close();
  }
  for (const key of sideIds.includes('all') ? SIDE3 : sideIds) {
    const [sid, step] = key.split('.'), J = JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/side/${sid}.json`), 'utf8')), steps = J.steps || Object.values(J.missions || J.stories || {})[0].steps, i = steps.findIndex((x) => x.id === step), at = (i >= 0 && steps[i].scene && steps[i].scene.at) || {}, page = await open(); console.log('— סיפור צד: ' + key);
    const r = await page.evaluate(async ([id, i, at, cond, who]) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), R = window.__scn; if (i < 0 || !M.list().some((m) => m.id === id)) return { why: 'אין סיפור או שלב כזה' };
      if (P.vehicle()) { P.exit(true); T.step(60); } if (Number.isFinite(at.x)) P.teleport(at.x, at.z, at.h || 0); T.step(40); R.reset(); for (const q of who) T.api('npc').spawn(q.char, { x: q.x, z: q.z, heading: q.h || 0, ...(q.sit ? { state: 'sit', y: T.api('world').heightAt(q.x, q.z) } : {}) });
      if (cond) M.setFlag(cond[0], cond[1]); M.start(id, { force: true, from: i }); if (cond) M.setFlag(cond[0], cond[1]); R.had = who.map((q) => q.char); // הם כבר עמדו שם
      for (let k = 0; k < 400 && !M._scenes.active(); k++) { const a = M.active(); if (a && a.need === 'foot' && P.vehicle()) P.exit(true); else if (a && a.target && k % 40 === 39) P.teleport(a.target.x, a.target.z, P.position().heading); T.stepOnly(5); }
      return { on: M._scenes.active(), step: (M.active() || {}).stepId, why: JSON.stringify(M.active()).slice(0, 300) };
    }, ['ss_' + sid, i, at, i >= 0 && /^\w+=\w+$/.test(steps[i].if || '') ? ['ss_' + sid + '.' + steps[i].if.split('=')[0], steps[i].if.split('=')[1]] : null, (steps.slice(Math.max(0, i - 3), Math.max(i, 0)).reverse().find((x) => x.who) || {}).who || []]); // who: מי שהשלב הקודם הושיב או העמיד ליד יוסף. שלב שתלוי בבחירה: קובעים אותה קודם, אחרת הסיפור מדלג עליו
    r.on = r.on && r.step === `ss_${sid}.${step}`; ok(`${key}: הסצנה התחילה`, !!r.on, r.why); if (r.on) await runScene(page, key, { minCast: Math.max(1, ((steps[i].scene && steps[i].scene.cast) || []).length), minShots: 1 });
    await page.close();
  }
  for (const id of ['m01', 'm06', 'm07', 'm08', 'm09']) { // m16, m18: הפגישות עם יעקב מביימות בעצמן (port_meet, משרד הקניון)
    if (!want(id)) continue;
    const step = firstTalk(id);
    if (!step) { ok(`${id}: יש שיחה פנים אל פנים לבדוק`, false, 'השלב השתנה — לבחור משימה אחרת ברשימה'); continue; }
    console.log('— ' + step);
    const page = await open();
    const r = await toStep(page, id, step);
    ok(`${id}: הגענו ל-${step}`, r.ok, r.why + (r.car ? ' (ברכב)' : ' (ברגל)'));
    await runScene(page, id);
    const after = await page.evaluate(() => { window.__TC3D.stepOnly(90); const a = window.__TC3D.api('missions').active(); return a && a.stepId; });
    ok(`${id}: המשימה המשיכה לשלב הבא`, after && after !== step, String(after));
    ok(`${id}: בלי שגיאות`, !page.errs.length, page.errs.slice(0, 2).join(' | '));
    await page.close();
  }
  if (want('spec') || want('skip') || want('stop') || want('gone') || want('crowd') || want('give') || want('path') || want('aside') || want('pair')) {
    const page = await open();
    // ברגל, ליד המוסך
    await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); P.exit(); T.step(120); const p = T.api('world').poi('garage_turbo'); const q = T.api('city').nearestRoad(p.x, p.z, 80) || p; P.teleport(q.x + Math.cos(q.heading || 0) * 6.5, q.z + Math.sin(q.heading || 0) * 6.5, q.heading || 0); T.step(30); });
    const L = [
      { id: 't.1', char: 'zeev', text: 'יוסף, תכיר. זה יוני, הוא עוזר לי פה כל יום אחרי הלימודים.', act: { gesture: 'point', look: 'yoni', shot: 'pan' } },
      { id: 't.2', char: 'yoni', text: 'שלום יוסף! ראיתי אותך נוהג. אתה מהיר כמו שוקי?', act: { gesture: 'wave', look: 'yosef' } },
      { id: 't.3', char: 'yosef', text: 'עוד לא. אבל אני לומד.' },
      { id: 't.4', char: 'rivi', text: 'זאב, יש לקוח על הקו.', note: 'בטלפון' },
      { id: 't.5', char: 'zeev', text: 'שיחכה רגע. תסתכל על המוסך הזה, יוסף. ארבעים שנה הוא עומד כאן.', act: { gesture: 'welcome', look: 'garage_turbo', shot: 'prop' } },
      { id: 't.6', char: 'yoni', text: 'אני לא יודע, אולי נתחיל לעבוד?', act: { gesture: 'shrug', walk: [1.2, 2.4], shot: 'follow' } },
    ];
    const spec = { cast: [{ char: 'zeev', from: [6, 4], to: [1.3, 1.1], look: 'yosef', stay: true }, { char: 'yoni', to: [-0.6, 1.7], look: 'zeev' }], open: { shot: 'wide', sec: 2 }, close: { shot: 'wide', sec: 1.5 } };
    if (want('spec')) {
      console.log('— סצנה כתובה');
      ok('spec: התחילה', await page.evaluate(([l, s]) => window.__scn.start(l, s), [L, spec]));
      const x = await runScene(page, 'spec', { minCast: 2, minShots: 5 });
      ok('spec: onDone פעם אחת', x.done === 1, String(x.done));
      const lv = await page.evaluate(() => { const T = window.__TC3D, N = T.api('npc'); T.stepOnly(200); const y = N.get('yoni'), z = N.get('zeev'); return { zeev: !!z, yoni: y ? y.state : 'gone', rivi: N.list().includes('rivi') }; });
      ok('spec: זאב (stay) נשאר, ריבי אף פעם לא על הבמה', lv.zeev && !lv.rivi, JSON.stringify(lv));
      ok('spec: יוני (בלי stay) הולך לדרכו', lv.yoni === 'walk' || lv.yoni === 'gone', lv.yoni);
    }
    if (want('skip')) {
      console.log('— דילוג');
      const a = await page.evaluate(([l, s]) => {
        const T = window.__TC3D, R = window.__scn, S = T.api('missions')._scenes;
        R.start(l, s);
        for (let i = 0; i < 200 && !(S.state() && S.state().index === 0 && S.state().started); i++) R.adv(6);
        const i0 = S.state().index;
        T.input.tap('action'); T.stepOnly(2);
        const i1 = S.state() ? S.state().index : -1;
        T.stepOnly(30);
        const i2 = S.state() ? S.state().index : -1;
        T.input.hold('action'); let k = 0; for (; k < 90 && S.active(); k++) T.stepOnly(1); T.input.release('action');
        const marks = ['zeev', 'yoni'].map((id) => { const g = T.api('npc').get(id); const y = T.api('player').position(); return g ? +Math.hypot(g.x - y.x, g.z - y.z).toFixed(2) : null; });
        const tail = R.tail();
        return { i0, i1, i2, k, tail, done: R.done, marks };
      }, [L, spec]);
      ok('skip: לחיצה על F — שורה אחת קדימה', a.i1 === a.i0 + 1 && a.i2 === a.i1, JSON.stringify([a.i0, a.i1, a.i2]));
      ok('skip: החזקה 0.6 שנ\' — סוף הסצנה', a.k >= 34 && a.k <= 42, a.k + ' צעדים');
      ok('skip: הדמויות במקומן', a.marks.every((d) => d > 1 && d < 2.6), JSON.stringify(a.marks));
      ok('skip: onDone פעם אחת, שליטה חזרה, מצלמה חלקה', a.done === 1 && a.tail.ctl && a.tail.hud === '' && a.tail.mode === 'foot' && a.tail.max <= 1.5, JSON.stringify(a.tail) + ' done=' + a.done);
      const b = await page.evaluate((l) => { const T = window.__TC3D, R = window.__scn, S = T.api('missions')._scenes; const out = []; for (const at of [1, 12, 40, 75]) { R.start(l); T.stepOnly(at); S.skipAll(); S.skipAll(); const t = R.tail(70); out.push([at, R.done, t.ctl, t.mode, t.max, t.hud]); } return out; }, L);
      ok('skip: skipAll בכל רגע — סוף תקין', b.every((x) => x[1] === 1 && x[2] && x[3] === 'foot' && x[4] <= 1.5 && x[5] === ''), JSON.stringify(b));
    }
    if (want('stop')) {
      console.log('— עצירה');
      const b = await page.evaluate((l) => { const T = window.__TC3D, R = window.__scn, S = T.api('missions')._scenes; const out = []; for (const at of [1, 9, 50, 200, 420]) { R.start(l); for (let i = 0; i < at; i += 5) T.stepOnly(Math.min(5, at - i)); S.stop(); const t = R.tail(70); out.push([at, R.done, t.ctl, t.mode, t.max, T.api('npc').list().filter((id) => T.api('npc').get(id).talking).length, T.api('npc').conversing(), t.hud]); } return out; }, L);
      ok('stop: בכל רגע — שליטה ומצלמה חוזרות, onDone לא נקרא', b.every((x) => x[1] === 0 && x[2] && x[3] === 'foot' && x[4] <= 1.5 && !x[5] && !x[6] && x[7] === ''), JSON.stringify(b));
    }
    if (want('gone')) {
      console.log('— דמות נעלמת');
      const g = await page.evaluate((l) => { const T = window.__TC3D, R = window.__scn, S = T.api('missions')._scenes; R.start(l); R.adv(240); T.api('npc').despawn('zeev'); for (let i = 0; i < 900 && S.active(); i++) T.stepOnly(6); return { active: S.active(), done: R.done, tail: R.tail(70) }; }, L);
      ok('gone: הסצנה ממשיכה ונגמרת', !g.active && g.done === 1 && g.tail.ctl, JSON.stringify(g));
      const rl = await page.evaluate((l) => { const T = window.__TC3D, R = window.__scn; R.start(l); R.adv(60); T.api('npc').converse(null); T.stepOnly(3); return { done: R.done, ctl: T.api('player').controlEnabled() }; }, L);
      ok('gone: הבמה נלקחה מבחוץ — סוף תקין', rl.done === 1 && rl.ctl, JSON.stringify(rl));
      const cr = await page.evaluate((l) => { const T = window.__TC3D, R = window.__scn; R.start(l); R.adv(120); const P = T.api('player'), g = P.cameraMove; P.cameraMove = () => { throw new Error('בדיקה'); }; T.stepOnly(2); P.cameraMove = g; return { done: R.done, t: R.tail(70) }; }, L);
      ok('שגיאה באמצע הסצנה — הכול חוזר והמשימה ממשיכה', cr.done === 1 && cr.t.ctl && !cr.t.active && cr.t.hud === '' && cr.t.mode === 'foot', JSON.stringify(cr));
      const f = await page.evaluate(() => window.__scn.start([{ id: 'x', char: 'rivi', text: 'שלום יוסף' }]));
      ok('אישה לבד — אין סצנה (קול בלבד)', f === false);
    }
    if (want('pair')) {
      console.log('— שבתאי ויוני משני הצדדים של יוסף (השורות של m08)');
      await page.evaluate(() => { const T = window.__TC3D, N = T.api('npc'), p = T.api('player').position(); for (const id of N.list()) N.despawn(id); const c = Math.cos(p.heading), s = Math.sin(p.heading); N.spawn('shabtai', { x: p.x + c * 1.4, z: p.z + s * 1.4, heading: p.heading }); N.spawn('yoni', { x: p.x - c * 1.7, z: p.z - s * 1.7, heading: p.heading }); T.step(5); });
      ok('pair: הסצנה התחילה', await page.evaluate((l) => window.__scn.start(l), pairLines()));
      const x = await runScene(page, 'pair', { minCast: 2, minShots: 3 });
      ok('pair: onDone פעם אחת', x.done === 1, String(x.done));
    }
    if (want('crowd')) {
      console.log('— הרבה דמויות');
      const C = [
        { id: 'c.1', char: 'zeev', text: 'טוב, כולם כאן. אפשר להתחיל?' }, { id: 'c.2', char: 'shabtai', text: 'חישבתי. חסר לנו רכב אחד.' },
        { id: 'c.3', char: 'shuki', text: 'חסר לכם נהג אחד, וזה אני!' }, { id: 'c.4', char: 'yosef', text: 'רגע. קודם מקשיבים, אחר כך נוסעים.' }, { id: 'c.5', char: 'yoni', text: 'גם אני רוצה לבוא!' },
      ];
      ok('crowd: ארבעה דוברים בלי cast — כולם על הבמה', await page.evaluate((l) => window.__scn.start(l) && window.__TC3D.api('missions')._scenes.state().cast.length === 4, C));
      await runScene(page, 'crowd4', { minCast: 4, minShots: 4 });
      const five = { cast: ['mordechai', 'zeev', 'shabtai', 'shuki', 'yoni'].map((c) => ({ char: c, look: 'yosef' })).concat([{ char: 'rivi' }, { char: 'client' }]) };
      ok('crowd: חמש דמויות ב-cast (כולל מרדכי, בלי ריבי ולקוח)', await page.evaluate(([l, s]) => window.__scn.start(l, s) && window.__TC3D.api('missions')._scenes.state().cast.map((a) => a.id).join() === 'mordechai,zeev,shabtai,shuki,yoni', [[{ id: 'c.6', char: 'mordechai', text: 'שלום לכולם, כאן מרדכי, והפעם פנים אל פנים.' }, ...C.slice(1, 3)], five]));
      await runScene(page, 'crowd5', { minCast: 5, minShots: 3 });
    }
    if (want('give')) {
      console.log('— מסירה, ושוט מותאם');
      const p0 = await page.evaluate(() => { const p = window.__TC3D.api('player').position(); return { x: p.x, y: p.y, z: p.z }; });
      const G = [
        { id: 'g.1', char: 'zeev', text: 'קח. המפתחות של הטנדר, שמור עליהם טוב.', act: { give: { from: 'zeev', to: 'yosef', prop: { kind: 'keys', label: 'המפתחות' } } } },
        { id: 'g.2', char: 'yosef', text: 'תודה זאב. והנה המעטפה שביקשת.', act: { give: { from: 'yosef', to: 'zeev', prop: { kind: 'paper', label: 'המעטפה' }, keep: true } } },
        { id: 'g.3', char: 'zeev', text: 'עכשיו תראה את הרחוב הזה, מלמעלה.', act: { shot: { at: { x: p0.x + 5, y: p0.y + 3, z: p0.z + 5 }, look: { x: p0.x, y: p0.y + 1.2, z: p0.z }, fov: 42, to: { x: p0.x + 4, y: p0.y + 4.5, z: p0.z + 6 }, sec: 3 } } },
      ];
      const ev0 = await page.evaluate((l) => { window.__ev = []; const T = window.__TC3D; window.__evs = (T.events(1)[0] || { seq: 0 }).seq; return window.__scn.start(l); }, G);
      ok('give: התחילה', ev0);
      // רגע המסירה
      const hold = await page.evaluate(() => { const T = window.__TC3D, S = T.api('missions')._scenes; const seen = {}; for (let i = 0; i < 400; i++) { window.__scn.adv(3); const s = S.state(); if (!s || s.index > 0) break; const r = T.api('missions').realState(); if ((r.held || []).some((h) => h[1] === 'zeev')) seen.zeev = true; if (r.hand === 'keys') seen.yosef = true; if (s.give === 'reach') { seen.reach = true; if (!window.__g1) { window.__scn.adv(24); window.__g1 = 1; break; } } } T.render(); return seen; });
      if (shots) await page.screenshot({ path: path.join(SHOTS, 'give_reach.png') });
      const x = await runScene(page, 'give', { minShots: 2 });
      const evs = await page.evaluate(() => window.__TC3D.events(300).filter((e) => e.seq > window.__evs && (e.type === 'scene:give' || (e.type === 'scene:shot' && e.payload.kind === 'custom'))).map((e) => (e.type === 'scene:give' ? e.payload.from + '>' + e.payload.to + ':' + e.payload.prop : 'custom')));
      ok('give: שתי מסירות ושוט מותאם', evs.join() === 'zeev>yosef:keys,yosef>zeev:paper,custom', evs.join());
      ok('give: החפץ היה ביד של זאב', hold.zeev && hold.reach, JSON.stringify(hold));
      const rs = await page.evaluate(() => { const r = window.__TC3D.api('missions').realState(); return { hand: r.hand, held: r.held }; });
      ok('give: בסוף ידיו של יוסף ריקות, והמעטפה (keep) אצל זאב', !rs.hand && (rs.held || []).some((h) => h[1] === 'zeev' && h[0] === 'paper') && x.done === 1, JSON.stringify(rs));
      // קטיעה באמצע המסירה: F מוחזק, stop, והפסקת משימה — שום חפץ לא נשאר דבוק ליד
      const cut = await page.evaluate((l) => {
        const T = window.__TC3D, R = window.__scn, M = T.api('missions'), S = M._scenes, out = {};
        const stuck = () => { let n = 0; T.api('render').scene().traverse((o) => { if (o.name === 'npc-grip' || o.name === 'yosef-root') n += o.children.filter((c) => /^real-prop/.test(c.name || '')).length; }); return n; };
        out.keep = stuck(); // המעטפה (keep) אצל זאב
        for (const id of T.api('npc').list()) T.api('npc').despawn(id);
        // המעטפה (keep) נשארת של זאב עד סוף המשימה, וחוזרת אליו גם כשהוא מופיע מחדש: מסיימים משימה כדי להתחיל בידיים ריקות
        M.start('m01', { force: true }); T.stepOnly(5); M.abort(); for (const id of T.api('npc').list()) T.api('npc').despawn(id); T.stepOnly(20); out.base = stuck();
        for (const [name, at, how] of [['לפני', 'near', 'skip'], ['באמצע', 'reach', 'skip'], ['אחרי', 'take', 'skip'], ['עצירה', 'reach', 'stop'], ['F', 'reach', 'F']]) {
          R.start(l.slice(0, 1));
          let seen = 0;
          for (let i = 0; i < 900 && S.active(); i++) { T.stepOnly(2); const s = S.state(); seen = Math.max(seen, stuck()); if (s && s.give === at) break; }
          if (how === 'skip') S.skipAll(); else if (how === 'stop') S.stop(); else { T.input.hold('action'); for (let i = 0; i < 90 && S.active(); i++) T.stepOnly(1); T.input.release('action'); }
          T.stepOnly(20);
          const r = M.realState();
          out[name] = { seen, left: stuck(), hand: r.hand, held: (r.held || []).filter((h) => h[0] === 'keys').length, action: T.api('player').action(), active: S.active() };
        }
        // מסירה של שלב (handoff): מפסיקים את המשימה כשהמפתחות ביד של זאב
        M.start('m01', { force: true });
        window.__solveMission('m01', { noStart: true, untilStep: 'm01.s2' });
        let on = 0;
        for (let i = 0; i < 900 && !on; i++) { T.stepOnly(3); on = stuck(); }
        M.abort(); T.stepOnly(20);
        out.handoff = { on, left: stuck() };
        return out;
      }, G);
      const parts = ['לפני', 'באמצע', 'אחרי', 'עצירה', 'F'].map((k) => cut[k]);
      ok('give: החפץ ביד עצמה, ודילוג / stop / F משחררים אותו', cut.base === 0 && parts.every((q) => q.seen > 0 && q.left === cut.base && !q.hand && !q.held && !q.active && !q.action), JSON.stringify(cut));
      ok('handoff: הפסקת משימה באמצע — החפץ לא נשאר ביד', cut.handoff.on > cut.base && cut.handoff.left === cut.base, JSON.stringify(cut.handoff));
    }
    if (want('aside')) {
      console.log('— יוני לא שייך לסצנה');
      await page.evaluate(() => { const T = window.__TC3D, N = T.api('npc'), p = T.api('player').position(); for (const id of N.list()) N.despawn(id); N.spawn('yoni', { x: p.x + Math.sin(p.heading + 0.5) * 1.3, z: p.z - Math.cos(p.heading + 0.5) * 1.3, heading: p.heading }); T.step(5); });
      const A = [{ id: 'a.1', char: 'shabtai', text: 'שלום יוסף. החלקים הגיעו, ואני כבר סידרתי אותם לפי הגודל.' }, { id: 'a.2', char: 'yosef', text: 'כל הכבוד. אז מתחילים?' }, { id: 'a.3', char: 'shabtai', text: 'מתחילים. בורג אחרי בורג.' }];
      ok('aside: התחילה', await page.evaluate((l) => window.__scn.start(l), A));
      let bad = 0, n = 0, dist = 0;
      for (let i = 0; i < 400; i++) {
        const s = await page.evaluate(() => { const T = window.__TC3D, S = T.api('missions')._scenes; for (let k = 0; k < 4 && S.active(); k++) T.stepOnly(5); const st = S.state(); if (!st) return null; const y = T.api('npc').get('yoni'), p = T.api('player').position(); return { i: st.index, t: st.shotT, vis: window.__scn.seen(y.x, y.y + 1.4, y.z), d: Math.hypot(y.x - p.x, y.z - p.z), shot: st.shot }; });
        if (!s) break;
        if (s.i >= 1) { n++; if (s.vis) bad++; dist = s.d; }
        if (shots && i === 25) await page.screenshot({ path: path.join(SHOTS, 'aside.png') });
      }
      ok('aside: משורה 2 יוני מחוץ לתמונה', n > 3 && bad === 0 && dist > 2.5, `${bad}/${n} · ${dist.toFixed(1)} מ'`);
    }
    if (want('path')) {
      console.log('— תנועת מצלמה');
      const r = await page.evaluate(() => {
        const T = window.__TC3D, R = window.__scn, S = T.api('missions')._scenes, P = T.api('player'), p = P.position(), cam = () => T.api('render').camera().position;
        const pts = [0, 1, 2].map((i) => ({ x: p.x + 8 + i * 5, y: p.y + 4 + i * 4, z: p.z + 8 - i * 6, lx: p.x, ly: p.y + 1, lz: p.z, fov: 50, t: i * 2.5 }));
        const run = (how, o) => {
          let done = 0; const h = S.camPath(pts, { then: 'back', ...o, onDone: () => done++ });
          let max = 0, q = cam().clone(), n = 0;
          for (; n < 500 && S.active(); n++) { T.stepOnly(1); const c = cam(); max = Math.max(max, c.distanceTo(q)); q = c.clone(); if (how === 'f' && n === 90) { T.input.tap('action'); } if (how === 'stop' && n === 90) S.stop(); }
          const end = cam().distanceTo({ x: pts[2].x, y: pts[2].y, z: pts[2].z });
          const lock = 1; const t = R.tail(80);
          return { ok: !!h, done, n, max: +max.toFixed(2), end: +end.toFixed(2), ctl: t.ctl, mode: t.mode, tail: t.max, lock, hud: t.hud };
        };
        return { full: run('full'), f: run('f'), noskip: run('f', { skippable: false }), stop: run('stop') };
      });
      ok('path: זורמת עד הנקודה האחרונה וחוזרת', r.full.ok && r.full.done === 1 && r.full.end < 0.6 && r.full.max < 1.5 && r.full.tail < 1.5 && r.full.ctl && r.full.mode === 'foot', JSON.stringify(r.full));
      ok('path: F מדלג, skippable:false לא, stop בלי onDone', r.f.done === 1 && r.f.n < 100 && r.noskip.n > 250 && r.stop.done === 0 && r.stop.ctl && [r.full, r.f, r.noskip, r.stop].every((q) => q.hud === ''), JSON.stringify([r.f, r.noskip, r.stop]));
    }
    const se = await page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.error).join(';')));
    ok('בלי שגיאות', !page.errs.length && !se.length, page.errs.concat(se).slice(0, 3).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(`\n${pass}/${pass + fail} עברו · צילומים: ${SHOTS}`);
process.exit(fail ? 1 : 0);
