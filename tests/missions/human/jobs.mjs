#!/usr/bin/env node
// "שחקן אנושי" לעבודות: מתחיל עבודה כמו שחקן (טלפון: P → "צוות טורבו" → הכרטיס · או סמן במפה + G), ומשחק אותה עד התשלום באותה
// לולאה של h.play (h.act לפי מה שכתוב על המסך). גרר ושירותי קרקע צריכים תמרון משלהם (גב הגרר, גישה בזווית) — כאן.
// כספרייה: import { openGame } from './human.mjs'; import { addJobs } from './jobs.mjs'; const h = addJobs(await openGame({…}));
//   await h.skipTo('m11'); const r = await h.playJob('delivery', { how: 'phone', onStep });
// ככלי: node tests/missions/human/jobs.mjs --jobs=delivery,taxi,tow,gig@lab_samples --from=m11|all [--how=phone|marker] [--dist=] [--shots=] [--out=]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openGame } from './human.mjs';

const mm = (t) => { t = Math.round(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function addJobs(h) {
  // P → "צוות טורבו" → כרטיס העבודה (לחיצת עכבר אמיתית על הכפתור)
  h.phoneJob = async (job) => {
    const click = (id) => h.ev((id) => { const b = document.querySelector(`[data-id="${id}"]`); if (!b) return false; b.click(); return true; }, id);
    await h.tap('phone'); await h.real(0.7);
    if (!(await click('team'))) return 'אין אפליקציית צוות';
    await h.real(0.5);
    if (h.shotsDir) await h.shot('phone_' + job);
    const ok = await click('job_' + job);
    await h.real(0.4);
    const s = await h.status(true);
    if (s.ui) { await h.tap('phone'); await h.real(0.3); }
    return ok ? null : 'אין כרטיס לעבודה';
  };
  // נוסעים לסמן של הצעה (מזהה או תחילית) ולוחצים G
  h.markerJob = async (id) => {
    let s = await h.status(true);
    const av = s.avail.find((a) => a.id === id || a.id.startsWith(id));
    if (!av) return 'אין סמן ל-' + id + ' (יש: ' + s.avail.map((a) => a.id).join(',') + ')';
    for (let k = 0; k < 4; k++) {
      s = await h.status(true);
      if (D(av, s.p) < 22) break;
      if (!s.vid && D(av, s.p) > 120 && !(await h.nearestCar())) break;
      if ((await h.status()).vid) await h.driveTo(av, { stopShort: 8 }); else await h.walkTo(av, { near: 10, max: 3600 });
    }
    await h.step(40);
    const pr = (await h.status(true)).objective;
    h.log(`      בסמן: "${pr || ''}"`);
    await h.tap('mission'); await h.step(10);
    return null;
  };

  // ---------- תמרונים ----------
  // גרר: עוצרים לפני הרכב התקוע (גב הגרר אל החזית או אל האחור שלו), לפי הכיוון שממנו באים
  const towApproach = async (s, a, same) => {
    const c = a.target; if (!c) return h.step(60);
    const info = await h.ev((t) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player').vehicle(); const id = V.nearest(t.x, t.z, 6, (v) => v.id !== P); const v = id && V.get(id); return v && { x: v.x, z: v.z, h: v.heading, len: (V.spec(v.type) || {}).len || 4.5 }; }, c);
    if (!info) return h.driveTo(c, { stopShort: 25 });
    if (D(s.p, info) > 45) { const r = await h.road(s.p, info); while (r.length > 2 && D({ x: r.at(-1)[0], z: r.at(-1)[1] }, info) < 26) r.pop(); await h.driveTo({ x: r.at(-1)[0], z: r.at(-1)[1] }, { stopShort: 2 }); s = await h.status(); if (!s.a) return; }
    // הצד: נוסעים קדימה מעבר לרכב. side=1 — מעבר לחזית, ‎-1 — מעבר לאחור
    const f = { x: Math.sin(info.h), z: -Math.cos(info.h) };
    let side = (s.p.x - info.x) * f.x + (s.p.z - info.z) * f.z < 0 ? 1 : -1;
    if (same % 4 === 3) side = -side;
    const q = { x: f.x * side, z: f.z * side }, rt = { x: -q.z, z: q.x };
    const road = await h.net.nearest(info.x, info.z, { maxDist: 40 });
    const off = road ? Math.sign((road.x - info.x) * rt.x + (road.z - info.z) * rt.z) || 1 : 1; // הצד של הכביש
    const at = (along, lat) => [info.x + q.x * along + rt.x * off * lat, info.z + q.z * along + rt.z * off * lat];
    const stop = info.len / 2 + 3.4 + 2.2;
    const pts = [[s.p.x, s.p.z], at(-16, 4.2), at(-4, 4.2), at(4, 3.8), at(stop - 1, 0.6), at(stop + 6, 0)];
    await h.driveTo({ x: pts.at(-1)[0], z: pts.at(-1)[1] }, { pts, speed: 6, stopShort: 6, until: 'none', max: 60 * 40 });
    await h.step(40);
    const now = await h.status(); if (now.a) h.log(`      ליד הרכב: "${now.a.objective}"`);
  };
  // רחבת המטוסים: אין כבישים — קו ישר עם גישה סופית בכיוון הנכון
  const apronDrive = async (s, a) => {
    const tg = a.target; if (!tg) { await h.step(120); return; }
    const J = await h.ev(() => { try { const g = window.__TC3D.api('traffic').transit().ground; const j = g.job && g.job.active ? g.job.active() : g.active ? g.active() : null; return j && { t: j.target, phase: j.phase, kind: j.kind }; } catch (e) { return { err: String(e) }; } });
    const hd = J && J.t && Number.isFinite(J.t.h) ? J.t.h : null;
    const pts = [[s.p.x, s.p.z]];
    if (hd != null && D(s.p, tg) > 20) { const f = { x: Math.sin(hd), z: -Math.cos(hd) }; pts.push([tg.x - f.x * 22, tg.z - f.z * 22], [tg.x - f.x * 10, tg.z - f.z * 10]); }
    pts.push([tg.x, tg.z]);
    await h.driveTo(tg, { pts, speed: 9, stopShort: 1.5, max: 60 * 60 });
    await h.step(60);
  };

  h.actJob = async (s, a, same) => {
    if (a.type === 'tow' && a.phase === 'drive' && s.vid && !a.need) return towApproach(s, a, same);
    if (a.type === 'tow' && a.phase === 'tow' && s.vid && a.target) { await h.driveTo(a.target, { stopShort: 4, speed: 13 }); await h.step(60); return; }
    if (a.type === 'ground' && a.phase !== 'go' && s.vid) return apronDrive(s, a);
    if (a.type === 'ground' && a.phase === 'go' && a.target && a.target.radius < 3) { if (s.vid) await h.exitCar(); await h.walkTo(a.target, { near: 0.4, max: 3000 }); await h.step(60); return; }
    if (a.type === 'photo_shoot' && a.phase === 'aim' && !a.need && !/^F — /.test(a.objective)) {
      const p = await h.ev(() => { const M = window.__TC3D_PHOTO && window.__TC3D_PHOTO(); return M; });
      if (p && p.state !== 'none') await h.ev((p) => { window.__H.look(p.x, p.z, 60); }, p); else await h.step(120);
      if (p && p.state === 'hidden') { const a2 = same * 1.3, w = { x: s.p.x + Math.cos(a2) * 9, z: s.p.z + Math.sin(a2) * 9 }; await h.walkTo(w, { near: 1.5, max: 600, quiet: true }); await h.ev((p) => { window.__H.look(p.x, p.z, 60); }, p); }
      return;
    }
    if (a.type === 'deliver' && !s.vid && /חזור אליו \(E\)/.test(a.objective) && a.target) { const vid = await h.ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 4), a.target); if (vid) await h.enterCar(vid); return; } // הנוסע מחכה ברכב
    if (a.type === 'race' && a.phase === 'run' && s.vid && a.target) { const m = /נקודה (\d+)\/(\d+)/.exec(a.objective) || [0, 1, 1], end = +m[2] - m[1] < 2; await h.driveTo(a.target, { speed: end ? 24 : 34, boost: !end, race: true, stopShort: 2, max: 60 * 40 }); return; } // ניטרו בישורות; בשתי הנקודות האחרונות (הפינה שעל הנהר) — לאט
    if (a.type === 'deliver' && a.phase === 'board') { await h.step(60); return; }
    if (a.type === 'ambulance' && s.vid && !a.need && a.target) { await h.driveTo(a.target, { stopShort: 4, speed: 17 }); await h.step(60); return; }
    return h.act(s, a, same);
  };

  // ---------- עבודה אחת עד הסוף ----------
  // op: { how: 'phone'|'marker', id (למשימת צד / מירוץ / צילום), onStep(h, s, k), retry (כמה פעמים "נסה שוב"), patience }
  h.playJob = async (job, op = {}) => {
    const out = { job, ok: false, steps: [], fails: [], notes: [] };
    await h.exitTalk();
    let s = await h.status(true);
    const how = op.how || 'phone', t0 = s.tick, m0 = s.money, tl0 = h.timeline.length, n0 = h.notes.length;
    h.log(`\n━━ עבודה: ${job} (${how}) — שעה ${s.tod}, ${s.vid ? 'ב-' + s.v.type : 'ברגל'} (${Math.round(s.p.x)},${Math.round(s.p.z)}), ₪${s.money}`);
    const err = how === 'start' ? ((await h.ev((id) => { const ok = window.__TC3D.api('missions').start(id); window.__H.step(10); return ok; }, op.id)) ? null : 'start נכשל') : how === 'phone' ? await h.phoneJob(job) : await h.markerJob(op.id || 'job:' + job);
    s = await h.status(true);
    if (err || !s.a) { out.why = err || 'לא התחילה'; h.note(job + ': ' + out.why); return out; }
    const id = out.id = s.a.id; const tS = s.tick; let last = '', same = 0, stepT = s.tick, dist = 0, prev = s.p;
    out.brief = await h.ev(() => window.__TC3D.api('missions').brief());
    h.log(`   ${id}: "${out.brief && out.brief.title}" · ${(out.brief && out.brief.summary) || ''} ${(out.brief && out.brief.note) || ''}`);
    for (let g = 0; g < 400; g++) {
      s = await h.status();
      dist += Math.min(4000, D(prev, s.p)); prev = s.p;
      const a = s.a;
      if (!a || a.id !== id) {
        await h.pull(); const ev = h.timeline.slice(tl0);
        if (ev.some((e) => e.type === 'mission:completed' && e.p && e.p.id === id)) { out.ok = true; break; }
        out.fails = ev.filter((e) => e.type === 'mission:failed').map((e) => e.p.code || e.p.reason);
        await h.shot(job + '_fail');
        if (!op.retry || out.fails.length > op.retry) { out.why = 'נכשלה: ' + out.fails.join(','); break; }
        await h.step(150); await h.tap('mission'); await h.step(60);
        if (!(await h.status()).a) { out.why = 'G לא החזיר אחרי כישלון'; h.note(job + ': ' + out.why); break; }
        last = ''; continue;
      }
      const k = [a.stepId, a.phase || '', a.need || ''].join('|');
      if (k !== last) {
        out.steps.push({ k, t: Math.round((s.tick - tS) / 60), obj: a.objective });
        h.log(`   ${mm((s.tick - tS) / 60)} ${k} — "${a.objective}"${a.target ? ` → ${Math.round(D(a.target, s.p))} מ'` : ''}`);
        last = k; same = 0; stepT = s.tick;
        await h.step(30); if (op.shots !== false) await h.shot(job + '_' + k.replace(/\|+/g, '_'));
        s = await h.status(); if (!s.a || s.a.id !== id) continue; // המטרה יכולה להשתנות ברגע הראשון (הגרר נוצר ליד השחקן)
        if (op.onStep) { const r = await op.onStep(h, s, k); if (r === 'stop') { out.why = 'נעצר בבדיקה'; return out; } if (r) continue; }
      } else same++;
      if (same > (op.patience || (a.type === 'ground' ? 200 : 26)) || s.tick - stepT > 3600 * 8) { out.why = 'תקוע ב-' + k; h.note(`${job}: תקוע ב-${k} — "${a.objective}" (${Math.round(s.p.x)},${Math.round(s.p.z)})`); await h.shot(job + '_STUCK'); break; }
      await h.actJob(s, s.a, same);
    }
    await h.step(60); s = await h.status(true);
    out.secs = Math.round((s.tick - tS) / 60); out.pay = s.money - m0; out.dist = Math.round(dist);
    const tl = h.timeline.slice(tl0);
    out.lines = tl.filter((e) => e.type === 'audio:voice-start').length; out.hits = tl.filter((e) => e.type === 'vehicle:collision' && e.info.includes('"vid":"' + s.vid + '"')).length;
    out.perMin = Math.round(out.pay / Math.max(0.5, out.secs / 60)); out.notes = h.notes.slice(n0);
    await h.shot(job + '_done');
    h.log(`━━ ${id}: ${out.ok ? 'הושלמה' : 'לא — ' + out.why} · ${mm(out.secs)} · ${out.dist} מ' · ₪${out.pay} (₪${out.perMin} לדקה) · שורות ${out.lines} · מכות ${out.hits}`);
    if (!out.ok && !op.keep) await h.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__H.step(60); });
    return out;
  };
  // משימת צד (gig:…): כמו G ליד הסמן, גם כשמחכה שיחת סיפור ש-G היה עונה לה
  h.playGig = (id, op = {}) => h.playJob('gig', { ...op, how: 'start', id: 'gig:' + id });
  // שיחות שממתינות (דילוג ב-F) — לפני עבודה חדשה
  h.exitTalk = async () => { for (let k = 0; k < 40 && (await h.ev(() => window.__TC3D.state().missions.comms)); k++) await h.step(60); };
  return h;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
  const h = addJobs(await openGame({ dist: arg('dist'), shots: arg('shots', null), params: arg('params', '') }));
  const out = [];
  try {
    if (arg('from') === 'all') await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); T.step(20); if (M.active()) M.abort(); M._doneForTest(Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); T.step(60 * 20); }); // כל הסיפור מאחור: שום שיחת סיפור לא נכנסת לעבודה
    else await h.skipTo(arg('from', 'm11'));
    if (process.argv.includes('--nopolice')) await h.ev(() => window.__TC3D.api('police').setEnabled(false)); // המשטרה לא העניין בבדיקת עבודה
    for (const j of arg('jobs', 'delivery').split(',')) { const [job, id] = j.split('@'); if (job === 'gig') { out.push(await h.playGig(id, { retry: +arg('retry', 0) })); continue; } out.push(await h.playJob(job, { how: id ? 'marker' : arg('how', 'phone'), id, retry: +arg('retry', 0) })); }
  } catch (e) { console.error('חריגה:', e); }
  console.log('\n===== סיכום =====');
  for (const r of out) console.log(`${r.ok ? '✓' : '✗'} ${r.id || r.job} ${mm(r.secs || 0)} · ${r.dist} מ' · ₪${r.pay} · ₪${r.perMin}/דק׳ · מכות ${r.hits}${r.why ? ' · ' + r.why : ''}`);
  for (const n of h.notes) console.log('  ! ' + n);
  console.log('שגיאות:', h.errors.slice(0, 6).join(' | ') || 'אין');
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify({ out, notes: h.notes, timeline: h.timeline, errors: h.errors }, null, 1));
  await h.close(); process.exit(0);
}
