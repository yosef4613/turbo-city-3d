#!/usr/bin/env node
// (r8-story-a) בדיקות קבועות למה שנמצא כשהסיפור כולו שוחק כשחקן ראשון (docs/v2/r8-story-a.md).
// שימוש: node tests/missions/r8_story.mjs <dist> [--only=node,cam,sheet,zeev,prompt,harbour,build,face,storey]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './world_node.mjs';
import { open } from './probe_lib.mjs';

const argv = process.argv.slice(2), dist = argv.find((a) => !a.startsWith('--')) || 'dist';
const only = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = (k) => !only.length || only.includes(k);
let bad = 0, n = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info === undefined ? '' : ' — ' + (typeof info === 'string' ? info : JSON.stringify(info))}`); };
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const linesOf = (o, out = new Map()) => { if (Array.isArray(o)) o.forEach((x) => linesOf(x, out)); else if (o && typeof o === 'object') { if (typeof o.id === 'string' && typeof o.text === 'string') out.set(o.id, o); Object.values(o).forEach((x) => linesOf(x, out)); } return out; };

if (want('node')) {
  const L = new Map(); for (const f of ['missions_ch1', 'missions_ch2', 'missions_ch4', 'missions_ch6', 'road']) linesOf(json(`data/story/${f}.json`), L);
  const index = json('data/voices/index.json'), t = (id) => (L.get(id) || {}).text || '';
  // שתי הקלטות שאין בהן את תחילת המשפט (נבדק בתמלול של כל 970 השורות): הכתוב = מה ששומעים, והתחלה היא שורה נפרדת לפניה
  ok('m08.07, m18.04: הכתוב הוא מה ששומעים, ותחילת המשפט בשורה משלה', t('m08.07') === 'לא ארבעים ואחד. ארבעים.' && /בורג שלוש/.test(t('m08.19')) && /^כמובן\./.test(t('m18.04')) && /מגה־מוטורס/.test(t('m18.19')) && index['m08.07'] && index['m18.04']);
  // הניידת עומדת על הגרר עם הפנים קדימה
  const road4 = [...L.values()].filter((l) => /^m04\.r/.test(l.id)).map((l) => l.text).join(' ');
  ok('m04: אף אחד לא אומר שהניידת נוסעת אחורה או הפוך', !/אחורה|הפוך/.test(road4));
  const road = json('data/story/road.json'), beat = JSON.stringify(road).match(/\{[^{}]*"lines":\[\{"id":"m18\.r13".*?\],"if":\{"flag":"m18_mall"\}/);
  ok('m18: "נו? החניון?" — רק למי שעבר בחניון', !!beat);
  ok('m28: "נדליק?" מקבל תשובה בשורת שיחה', t('m28.12').length > 5);
  { const m = json('data/story/missions_ch5.json').missions.find((q) => q.id === 'm22'); ok('m22: שמואל נפרד פנים אל פנים, לא בשיחת טלפון מהפתח', !JSON.stringify(m.done || []).includes('"call"') && m.steps[m.steps.length - 1].lines.some((l) => l.id === 'm22.15')); }
  // קוד שנבלע בתוך הערה באותה שורה (civic_build.js: כל דף בכל בניין נשאר שקוף)
  const eaten = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) fs.readFileSync(p, 'utf8').split('\n').forEach((s, i) => { const m = s.match(/;.*\s\/\/ [^`'"]*[֐-׿)] (?:void [^;]+|[a-zA-Z_$][\w$]*(?:\.[\w$]+)+(?: = [^;]+|\([^)]*\)));/); if (m) eaten.push(path.relative(ROOT, p) + ':' + (i + 1)); }); } };
  walk(path.join(ROOT, 'src'));
  ok('אין קוד שנבלע בתוך הערה בסוף שורה', !eaten.length, eaten.slice(0, 5));
}

const browser = ['cam', 'sheet', 'zeev', 'prompt', 'harbour', 'build', 'face', 'storey'].filter(want);
if (browser.length) {
  let h = null;
  const fresh = async (q = '&q=low') => { if (h) { ok('קונסול נקי', !h.errors.length, h.errors.slice(0, 2)); await h.close(); } h = await open(dist, q, { width: 320, height: 180 }); };
  // המכפלה של השקיפות לאורך ההורים. מעבר CSS צריך כמה פריימים אמיתיים — מחכים עד 5 שנ'
  const alpha = async (sel) => { let o = 0; for (let i = 0; i < 20; i++) { o = await alphaNow(sel); if (o > 0.9) break; await h.ev(() => new Promise((r) => requestAnimationFrame(r))); await real(250); } if (!(o > 0.9)) console.log('   שקיפות לאורך ההורים:', await h.ev((s) => { const L = []; for (let q = document.querySelector(s); q && q.nodeType === 1; q = q.parentElement) L.push((q.className || q.tagName) + ':' + getComputedStyle(q).opacity); return L.join(' < '); }, sel)); return o; };
  const alphaNow = (sel) => h.ev((s) => { const e = document.querySelector(s); if (!e) return null; let o = 1; for (let q = e; q && q.nodeType === 1; q = q.parentElement) o *= +getComputedStyle(q).opacity; return +o.toFixed(2); }, sel);
  const real = (ms) => h.page.waitForTimeout(ms);

  // ---------- m01 → m02: זאב יורד מהטנדר, ויש רק טנדר אחד ----------
  if (want('zeev')) {
    await fresh('&flow&q=low');
    const r = await h.ev(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), N = T.api('npc'), S = (k) => T.stepOnly(k);
      M.start('m01', { force: true, cut: true, from: 8 }); S(30);
      const a = M.active(), vid = a.needVid || V.nearest(P.position().x, P.position().z, 100, (v) => /pickup/.test(v.type));
      if (P.vehicle() && P.vehicle() !== vid) { P.exit(true); S(60); } P.enter(vid, true); S(400);
      V.teleport(vid, { x: 1330, z: 2262, heading: 2.7 }); S(90); // מתקרבים קודם, כמו שחקן: החזית נבנית בדרך
      V.teleport(vid, { x: 1413.9, z: 2183.4, heading: 2.7 }); S(60);
      const out = { front: false, gap: null, trucks: 0, wait: 0 };
      for (let i = 0; i < 240; i++) {
        S(30); const q = M.active();
        if (q && q.stepId === 'm01.s9') { const sc = T.api('render').scene(); out.front = out.front || !!sc.getObjectByName('story-garage-front'); }
        if (q && q.stepId === 'm02.s1' && q.phase !== 'walk' && ++out.wait > 6) { const z = N.get('zeev'), v = V.get(vid), sp = V.spec(v.type), dx = z.x - v.x, dz = z.z - v.z, c = Math.cos(v.heading), s = Math.sin(v.heading), side = Math.abs(dx * c + dz * s) - sp.w / 2, al = Math.abs(dx * s - dz * c) - sp.len / 2; out.gap = +Math.max(side, al).toFixed(2); out.state = z.state; out.vis = z.visible; break; }
      }
      if (M.active()) M.start('m02', { force: true, cut: true, from: 3 }); S(60);
      const p = P.position(); out.trucks = V.list().filter((v) => v.type === V.get(vid).type && Math.hypot(v.x - p.x, v.z - p.z) < 90).length; out.step = (M.active() || {}).stepId;
      return out;
    });
    ok('m01.s9: התריס הישן כבר בנוי כשמגיעים למוסך', r.front);
    ok('m02.s1: זאב מדבר מחוץ לטנדר', r.gap > 0.2, r);
    ok('m02.s4: טנדר כחול אחד, לא שניים', r.trucks === 1, r);
  }

  // ---------- אחרי המעבר לבוקר ליד המוסך המצלמה לא צמודה לעורף ----------
  if (want('cam')) {
    await fresh('&flow&q=low');
    const r = await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), out = []; for (const id of ['m05', 'm08']) { if (M.active()) M.abort(); if (P.vehicle()) { P.exit(true); T.step(60); } P.teleport(1700, 1700, 0); T.step(20); M.start(id, { force: true }); T.step(150); T.render(); const c = T.api('render').camera().position, p = P.position(); out.push([id, (M.active() || {}).id, Math.round(p.x), Math.round(p.z), +Math.hypot(c.x - p.x, c.z - p.z).toFixed(1)]); } return out; });
    ok('m05, m08: אחרי המעבר לבוקר יש מקום למצלמה מאחורי יוסף', r.every((q) => q[4] > 2.4), r);
  }

  // ---------- דף בתוך בניין נראה באמת ----------
  if (want('sheet')) {
    await fresh();
    await h.ev(async () => { const RM = window.__TC3D.api('city').rooms(); await RM.enter('archive'); });
    for (let i = 0; i < 60 && !(await h.ev(() => window.__TC3D.api('city').rooms().state() === 'in')); i++) { await h.ev(() => window.__TC3D.step(6)); await real(200); }
    const did = await h.ev(() => { const RM = window.__TC3D.api('city').rooms(), R = RM.R(), a = R.actions ? null : null; void a; const q = RM.actions().find((x) => /^shelf_/.test(x.id)); if (!q) return null; RM.walkTo(q.x, q.z, 0, q.storey); window.__TC3D.step(20); window.__TC3D.input.tap('action'); window.__TC3D.step(10); return { id: q.id, near: RM.near(), sheet: !!R._sheet }; });
    await real(700);
    const o = await alpha('[data-civic-sheet] canvas');
    ok('ארכיון: הדף של המדף נראה על המסך', did && did.sheet && o > 0.9, { did, o });
  }

  // ---------- הוראה "F — …" באמצע סצנה נראית ----------
  if (want('prompt')) {
    await fresh();
    const r = await h.ev(async () => { const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), P = T.api('player'), w = []; M.start('m20', { force: true, cut: true, from: 2 }); T.step(40);
      for (let i = 0; i < 80 && (M.active() || {}).phase !== 'ready'; i++) { const a = M.active(), id = P.vehicle(); if (a && a.needVid && id !== a.needVid) P.enter(a.needVid, true); else if (a && a.target && id) V.teleport(id, { x: a.target.x, z: a.target.z, heading: 2 }); T.step(20); }
      const a = M.active(); w.push(a && a.phase, a && a.objective); return w; });
    await real(900);
    ok('m20: "F — קפוץ למים" נראה על המסך', r[0] === 'ready' && /^F — /.test(r[1] || '') && (await alpha('.tcui .hud .objective')) > 0.9, r);
    await h.ev(() => { window.__TC3D.api('missions').abort(); window.__TC3D.step(30); });
    ok('אחרי הסצנה המצב מתאפס', await h.ev(() => !document.querySelector('.tcui').classList.contains('m34act')));
  }

  // ---------- m23: המעבורת לא יוצאת בסערה ----------
  if (want('harbour')) {
    await fresh();
    const r = await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), Tr = T.api('traffic'), F = Tr.fleet(), NM = ['מעבורת האי', 'שחף הים', 'הכריש', 'שושנת הים'], S = F.filter((s) => NM.includes(s.name));
      const look = () => S.map((s) => ({ v: s.obj.visible || s.obj.userData.far, hit: Tr.shipsNear(s.x, s.z, 5, []).some((e) => e === s.near) }));
      M.start('m23', { force: true, cut: true, from: 1 }); T.step(60); const during = look(); M.abort(); T.step(60); return { n: S.length, during, shut: S.map((s) => !!s.shut) }; });
    ok('m23: המעבורת וסירות הדייגים לא נראות ולא חוסמות', r.n === 4 && r.during.every((q) => !q.v && !q.hit), r.during);
    ok('m23: אחרי המשימה הן חוזרות', r.shut.every((q) => !q));
  }

  // ---------- m27: מכונית המירוץ לא מוכנה לפני שבונים אותה ----------
  if (want('build')) {
    await fresh();
    const r = await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), sc = T.api('render').scene(), S = (k) => T.step(k), o = (id) => sc.getObjectByName(id), out = [];
      M.start('m27', { force: true, cut: true, from: 5 }); S(60);
      { const q = o('m27-tarp').position, V = T.api('vehicles'), id = P.vehicle() || M.active().needVid || V.nearest(P.position().x, P.position().z, 80, (v) => v.driver !== 'ai'); if (P.vehicle() !== id) { P.enter(id, true); S(60); } V.teleport(id, { x: q.x + 9, z: q.z + 9, heading: 0 }); S(60); } // החצר זזה עם הצמיחה של המוסך
      const snap = () => { const a = M.active(), t = o('m27-tarp'), w = o('m27-wheels'); out.push({ ph: a && a.phase, tarp: !!(t && t.visible), pile: w && w.visible ? w.count : 0 }); };
      for (let i = 0; i < 700; i++) { const a = M.active(); if (!a || a.stepId !== 'm27.s6' || a.phase === 'ignite') break; const l = out[out.length - 1]; if (!l || l.ph !== a.phase) snap(); if (P.vehicle()) { P.exit(true); S(40); continue; } if (a.target && !/רכב שלך/.test(a.target.label || '')) P.teleport(a.target.x, a.target.z, 0); S(4); if (/^F — החזק/.test(a.objective)) { T.input.hold('action'); S(60); T.input.release('action'); } else if (/^F — /.test(a.objective)) { T.input.tap('action'); S(20); } else S(10); }
      S(80); snap(); { const a = M.active(), p = P.position(); out.push([a && a.stepId, a && a.objective, a && a.target, p.x, p.z, P.vehicle()]); } return out; });
    const at = (p) => r.find((q) => q.ph === p) || {};
    ok('m27: עד שלב הגוף הוא מכוסה בברזנט', at('walk').tarp && at('wheels').tarp && at('turbo').tarp, r);
    ok('m27: ארבעה גלגלים בערימה, ואחרי ההרכבה אין', at('wheels').pile === 4 && at('turbo').pile === 0, r);
  }

  // ---------- מי שעומד לידך לא מתקשר אליך ----------
  if (want('face')) {
    await fresh();
    const r = await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), N = T.api('npc'), S = (k) => T.step(k), run = (near) => { if (M.active()) { M.abort(); S(20); } const p = P.position(); if (N.get('shmuel')) N.despawn('shmuel'); if (near) N.spawn('shmuel', { x: p.x + 2.5, z: p.z - 1, heading: 0 }); S(10); M.register({ id: 'r8_face' + near, name: 'בדיקה', kind: 'custom', giver: 'shmuel', intro: { kind: 'call', lines: [{ id: 'm22.01', char: 'shmuel', text: 'יוסף, אני במשמרת, והכבישים הפכו לנהרות.' }] }, steps: [{ id: 'a', type: 'drive_to', at: { x: p.x + 60, z: p.z }, radius: 5 }] }); M.start('r8_face' + near, { force: true }); for (let i = 0; i < 120; i++) { S(10); const c = M.speaking(); if (c) return c.kind; } return null; };
      return { near: run(true), far: run(false) }; });
    ok('שמואל עומד ליד יוסף — מדבר, לא מתקשר; ומרחוק — מתקשר', r.near === 'scene' && r.far === 'call', r);
  }

  // ---------- דמות בקומה 2 לא נעלמת ----------
  if (want('storey')) {
    await fresh();
    await h.ev(async () => { await window.__TC3D.api('city').rooms().enter('hq'); });
    for (let i = 0; i < 60 && !(await h.ev(() => window.__TC3D.api('city').rooms().state() === 'in')); i++) { await h.ev(() => window.__TC3D.step(6)); await real(200); }
    const r = await h.ev(async () => { const T = window.__TC3D, RM = T.api('city').rooms(), R = RM.R(), f = R.plan ? R.plan.storeys[1].y : 4.2, me = await R.addPerson({ id: 'r8_up', role: 'visitor', room: null, storey: 1, at: { x: 0, z: -6, yaw: 0 } }).catch((e) => String(e)); if (!me || !me.holder) return { me: String(me) };
      RM.walkTo(me.x, me.z + 2, 0, 1); T.step(10); R.shot({ x: me.x + 0.4, y: f + 1.1, z: me.z + 1.6, fov: 40 }, { x: me.x, y: f + 1.35, z: me.z }, 40); T.step(4); T.render(); T.step(4); T.render(); return { si: me.si, y: f, vis: me.vis, drawn: me.holder.visible }; });
    ok('חדרים: דמות בקומה השנייה מצוירת גם כשהמצלמה נמוכה', r.drawn === true && r.si === 1, r);
  }
  ok('קונסול נקי', !h.errors.length, h.errors.slice(0, 2));
  await h.close();
}
console.log(`${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
