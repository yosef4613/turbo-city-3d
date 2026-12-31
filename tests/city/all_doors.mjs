#!/usr/bin/env node
// כל הדלתות במשחק, בהליכה במקש W אמיתי (r8-doors, 30.12: הבעלים נתקע מול מחסן 228, כי הבדיקות קפצו פנימה ולא הלכו).
// לכל דלת: מהאמצע, משני קצות הפתח שרואים, ובאלכסון. נכנסים → מסתובבים (D/A) ויוצאים (W) → לא חוזרים פנימה מעצמנו → מתרחקים.
//   node tests/city/all_doors.mjs [dist] --set=rooms|lobbies|shops|places|garage|home|missions|locked [--part=1/4] [--only=ביטוי] [--list]
// --part — חלק מתוך כמה, כל אחד כדקה (עד 2 דפדפנים במקביל). הכול: tests/city/all_doors_run.mjs.
// missions: כל דלת שמשימה או סיפור צד שולחים אליה — רגיל, עם כוכב משטרה, ועם הרכב של השחקן צמוד לדלת.
import fs from 'node:fs';
import { open } from '../missions/probe_lib.mjs';
import { slot } from '../missions/human/human.mjs';
const argv = process.argv.slice(2), dist = argv.find((a) => !a.startsWith('--')) || process.env.TC3D_DIST || 'dist';
const opt = (k, d = '') => { const a = argv.find((q) => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; }, has = (k) => argv.includes('--' + k);
const SET = opt('set', 'rooms'), [PART, PARTS] = opt('part', '1/1').split('/').map(Number), ONLY = opt('only') ? new RegExp(opt('only')) : null, VIS = opt('vis') ? JSON.parse(fs.readFileSync(opt('vis'))) : {}; // vis — הרוחב שרואים מקובץ, להרצה על בנייה ישנה שלא מדווחת אותו
const TR = has('trace'), tr = (m) => { if (TR) console.log('   ', Date.now() - t00, m); };
const t00 = Date.now(); let n = 0, bad = 0; const fails = [];
const ok = (name, c, info = '') => { n++; if (!c) { bad++; fails.push(name); } console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); };
await slot(); // לכל היותר 2 דפדפנים במחשב
const h = await open(dist, '&q=low&keys&nomenu&tod=11', { width: 160, height: 90 }), { page, ev } = h, real = (ms) => page.waitForTimeout(ms);
page.setDefaultTimeout(240000);

await ev(() => {
  const T = window.__TC3D, A = T.api, P = A('player'), turn = (x, z) => (Math.atan2(x, -z) + Math.PI * 2) % (Math.PI * 2);
  A('traffic').setDensity(0);
  const foot = () => { if (P.mode() !== 'foot') { P.exit(true); T.stepOnly(90); } };
  const info = (id) => T.doorsAll().filter((d) => d.id === id).pop() || null;
  const G = (window.__G = {
    foot, info, cur: null,
    // יציאה שרצה עכשיו: אנחנו בפנים. PAIR — מקום שהיציאה שלו היא דלת שנייה בעולם
    PAIR: { baylight: 'baylight-top' },
    live() { const c = G.cur, q = c && G.PAIR[c.id]; if (q) { const d = info(q), p = P.position(); return p.y > d.y - 1.5 && P.controlEnabled() ? d : null; } return T.doorsAll().filter((d) => d.side === 'exit' && d.p && d.n1 !== d.n0).sort((a, b) => Math.hypot(a.p.x - a.x, a.p.z - a.z) - Math.hypot(b.p.x - b.x, b.p.z - b.z))[0] || null; },
    /** שמים את השחקן dist מ' מהסף, lat מ' לאורך הפתח; aim — פונה אל האמצע (אחרת ישר פנימה) */
    put(d, dist, lat, aim) {
      foot(); const x = d.x + d.nx * dist - d.nz * lat, z = d.z + d.nz * dist + d.nx * lat, hd = aim ? turn(d.x - x, d.z - z) : turn(-d.nx, -d.nz);
      P.teleport(x, z, hd, d.y); T.stepOnly(25); const p = P.position(); P.teleport(p.x, p.z, hd, d.y); T.stepOnly(2);
      const q = P.position(); return { off: +Math.hypot(q.x - x, q.z - z).toFixed(2), y: +q.y.toFixed(2), front: +((q.x - d.x) * d.nx + (q.z - d.z) * d.nz).toFixed(2) };
    },
    /** מוצאים את הדלת (דלת חנות קיימת רק כשעומדים לידה) */
    find(q) { let d = info(q.id); if (!d) { foot(); P.teleport(q.x, q.z, 0); T.stepOnly(24); d = info(q.id); } if (!d) return null; G.cur = d; return { id: d.id, name: d.name, w: d.w, vis: d.vis, x: d.x, z: d.z, nx: d.nx, nz: d.nz, y: d.y }; },
    refresh() { const d = info(G.cur.id); if (d) G.cur = d; return G.cur; },
    /** W לחוץ: צעדים עד שחצינו */
    walkIn(max) { let w0 = G.cur.went, k = 0; const id = G.cur.id; for (; k < max && G.cur.went === w0; k++) { T.stepOnly(1); const d = info(id); if (d && d !== G.cur) { G.cur = d; w0 = 0; } /* שתי חנויות צמודות: הדלת הקרובה מתחלפת בדרך */ } return { in: G.cur.went > w0, k, locked: G.cur.locked, prompt: G.prompt(), ...G.rel() , id }; },
    rel() { const d = G.cur, p = P.position(); return { d: +((p.x - d.x) * d.nx + (p.z - d.z) * d.nz).toFixed(2), s: +(-(p.x - d.x) * d.nz + (p.z - d.z) * d.nx).toFixed(2) }; },
    prompt: () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : ''; },
    out: () => !G.live() && P.mode() === 'foot' && P.controlEnabled(),
    /** בפנים: מה הזווית אל היציאה. yaw — לפי הפוזה, או לפי התנועה */
    steer() { const e = G.live(); if (!e) return null; const p = e.p; let yaw = Number.isFinite(p.yaw) ? p.yaw : p.heading; const pair = !!G.PAIR[G.cur.id]; if (pair) yaw = P.position().heading; else if (/_home-exit/.test(e.id)) yaw = (A('home').walker() || T.state().home.walker).yaw; const f = (p.x - e.x) * e.nx + (p.z - e.z) * e.nz, s = -(p.x - e.x) * e.nz + (p.z - e.z) * e.nx, c = Math.max(-e.w * 0.5, Math.min(e.w * 0.5, s)); const tx = e.x - e.nz * c + e.nx * (pair ? -0.8 : 0.8) - p.x, tz = e.z + e.nx * c + e.nz * (pair ? -0.8 : 0.8) - p.z, want = Math.atan2(tx, -tz); return { err: Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)), f, s, id: e.id, went: e.went }; },
    run(k) { for (let i = 0; i < k; i++) T.stepOnly(1); },
  });
  // דלת "חיה" — שהצעד שלה רץ גם עכשיו: סופרים צעדים
  // בלי ציור (ציור בתוכנה איטי פי 4), ופריים אחד לכל 30 צעדים — המצלמה וההנחיות
  const sim = T.simOnly, st = T.stepOnly; let c = 0; T.stepOnly = (k = 1) => { const L = T.doorsAll(); for (const d of L) d.n0 = d.steps; for (; k > 0; k--) if (++c % 30) sim(1); else st(1); for (const d of L) d.n1 = d.steps; };
});
const key = async (k, fn) => { await page.keyboard.down(k); try { return await fn(); } finally { await page.keyboard.up(k); await ev(() => window.__TC3D.stepOnly(2)); } };

/** מחכים (בזמן אמת, המעבר אסינכרוני) עד שהמצב מתייצב */
async function wait(fn, ms = 9000) { for (const t = Date.now(); Date.now() - t < ms;) { if (await ev((s) => { window.__TC3D.stepOnly(3); return new Function('return (' + s + ')()')(); }, String(fn))) return true; await real(25); } return false; }

/** יוצאים בהליכה: מסתובבים עם D/A ואז W. מחזיר '' או מה נכשל */
async function leave() {
  let s = await ev(() => window.__G.steer()); if (!s) return 'אין דלת יציאה חיה';
  const id = s.id, w0 = s.went;
  // על מרפסת בחוץ העכבר הוא שמסובב (D הוא צעד הצדה): מסתובבים במקום
  if (await ev(() => !!window.__G.PAIR[window.__G.cur.id])) s = await ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), d = window.__G.live(); P.teleport(p.x, p.z, Math.atan2(d.x - p.x, -(d.z - p.z)), p.y); T.stepOnly(3); return { ...window.__G.steer(), err: 0 }; });
  for (let i = 0; i < 40 && s && Math.abs(s.err) > 0.12; i++) s = await key(s.err > 0 ? 'KeyD' : 'KeyA', () => ev(() => { const G = window.__G; let q = G.steer(); const s0 = Math.sign(q ? q.err : 1); for (let k = 0; k < 150 && q && Math.abs(q.err) > 0.06 && Math.sign(q.err) === s0; k++) { G.run(1); q = G.steer(); } return q; }));
  if (!s) return 'נזרק החוצה בסיבוב';
  const gone = await key('KeyW', () => ev(([id, w0]) => { const G = window.__G; for (let k = 0; k < 400; k++) { G.run(1); const d = G.info(id); if (!d || d.went > w0) return true; } return false; }, [id, w0]));
  if (!gone) return 'לא יוצאים: ' + JSON.stringify(await ev(() => window.__G.steer()));
  if (!(await wait(() => window.__G.out()))) return 'אין שליטה אחרי היציאה';
  return '';
}
/** אחרי היציאה: עומדים (W עוד לחוץ חצי שנייה) ולא חוזרים פנימה, ואז מתרחקים */
async function away() {
  const a = await ev(() => { const G = window.__G, p = window.__TC3D.api('player').position(); G.refresh(); G.w0 = G.cur.went; G.run(50); return { p, r: G.rel() }; });
  const b = await key('KeyW', () => ev(() => { const G = window.__G; G.run(110); return { in: G.cur.went > G.w0 || !G.out(), p: window.__TC3D.api('player').position(), r: G.rel(), st: [G.cur.went - G.w0, (G.live() || {}).id, window.__TC3D.api('player').controlEnabled(), window.__TC3D.api('player').mode()] }; }));
  if (b.in) return 'חזרנו פנימה מעצמנו ' + JSON.stringify(b); let m = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z);
  // חצר מגודרת או כבש של אונייה: ישר החוצה אין הרבה מקום — פונים הצדה והולכים
  for (const k of ['KeyD', 'KeyA', 'KeyA']) { if (m >= 1.2) break; await key(k, () => ev(() => window.__G.run(45))); await key('KeyW', () => ev(() => window.__G.run(110))); const c = await ev(() => ({ p: window.__TC3D.api('player').position(), in: window.__G.cur.went > window.__G.w0 })); if (c.in) return 'חזרנו פנימה מעצמנו'; m = Math.max(m, Math.hypot(c.p.x - a.p.x, c.p.z - a.p.z)); }
  return m < 1.2 ? `לא מתרחקים מהדלת (${m.toFixed(2)} מ', ${JSON.stringify(b.r)})` : '';
}
/** גישה אחת לדלת, הלוך ושוב */
let note = '';
async function approach(q, o) {
  let r = null; // נקודת ההתחלה סגורה (גדר של חצר, מעקה של מעבר): מתחילים קרוב יותר
  for (const far of o.aim ? [4.5, 3.5, 2.5] : [5, 3.5, 2.5, 1.6, 1, 0.6]) { r = await once(q, o, far); if (!r.stuck) return r; note = `, משהו עוצר ${r.d} מ' לפני הדלת`; tr('stuck ' + r.bad); }
  return r;
}
async function once(q, o, far) {
  const p = await ev(([d, o]) => { const G = window.__G; const list = (o.aim ? [4.5, 3.5, 2.5] : [5, 3.5, 2.5, 1.6, 1, 0.6]).filter((x) => x <= o.far); let r = null, k = 0; for (const x of list) { const lat = o.aim ? o.aim * x * 0.8 : o.lat; r = G.put(d, x * (o.aim ? 0.75 : 1), lat, !!o.aim); if (r.off < 0.45 && r.front > 0.3 && (d.y == null || Math.abs(r.y - d.y) < 1.2)) { k = x; break; } } return { ...r, from: k }; }, [q, { ...o, far }]);
  if (!p.from) return { skip: 'אין איפה לעמוד', p };
  await ev(() => window.__G.refresh()); tr('put');
  const r = await key('KeyW', () => ev((aim) => { const T = window.__TC3D, P = T.api('player'), G = window.__G; let q = null; // באלכסון: רכב חונה מסיט הצדה, ושחקן פונה שוב אל הדלת כל 1.5 שנ'
    for (let i = 0; i < (aim ? 7 : 1); i++) { q = G.walkIn(aim ? 90 : 600); if (q.in || !aim) break; const p = P.position(); P.teleport(p.x, p.z, Math.atan2(G.cur.x - p.x, -(G.cur.z - p.z)), G.cur.y); T.stepOnly(2); } return q; }, !!o.aim));
  tr('walk ' + JSON.stringify(r)); if (!r.in) return { d: r.d, stuck: p.from > (o.aim ? 2.5 : 1.6) && r.d > 1.7, bad: `לא נכנסים מ-${p.from} מ'${r.locked ? ' (' + r.locked + ')' : ''} ${JSON.stringify({ d: r.d, s: r.s })}` };
  if (o.count) return {};
  if (!(await wait(() => !!window.__G.live()))) return { bad: 'חצינו את הסף ולא נכנסנו' };
  tr('in');
  const l = await leave(); tr('leave ' + l); if (l) return { bad: l };
  const w = await away(); tr('away ' + w); return w ? { bad: w } : {};
}
const reset = async () => { await ev(() => { const T = window.__TC3D, C = T.api('city'), t = (f) => { try { return f(); } catch { return null; } }; t(() => C.rooms().exit()); t(() => C.inside().exit()); t(() => C.mall().exit()); t(() => C.terminal().exit()); t(() => C.synagogue().exit()); t(() => T.api('growth').interior().exit()); t(() => T.api('home').exit()); t(() => T.api('home').neighbor.exit()); t(() => C.skytower().in().exit()); }); await wait(() => window.__G.out(), 8000); };

async function door(q, label = '', k = -1) { // k — חנות: גישה אחת (מתחלפת) הלוך ושוב, ובשאר סופרים חציות בלי להיכנס (inside.testLock)
  const t0 = Date.now(), d = await ev((q) => window.__G.find(q), q); if (d && VIS[d.id]) d.vis = VIS[d.id]; if (!d) { return ok(`${label}${q.id}: הדלת קיימת`, false, q.taken || ''); }
  const e = Math.max(0, (d.vis || d.w * 2) / 2 - 0.35), W = [['אמצע', { lat: 0 }], ['קצה ימין', { lat: e }], ['קצה שמאל', { lat: -e }], ['אלכסון', { aim: 1 }], ['אלכסון נגדי', { aim: -1 }]], log = []; note = ''; let good = 0, diag = 0, dn = 0;
  for (const [nm, o] of W) { if (o.aim === -1 && diag) continue; const cnt = k >= 0 && W[k % 4][1] !== o; if (k >= 0) await ev((v) => window.__TC3D.api('city').inside().testLock(v), cnt ? 'count' : false); const r = await approach(d, { ...o, count: cnt }); if (o.aim) { if (r.skip) { dn++; continue; } diag++; } if (r.skip) { log.push(nm + ': ' + r.skip + ' ' + JSON.stringify(r.p)); if (o.lat === 0) break; continue; } if (r.bad) { log.push(nm + ': ' + r.bad); await reset(); } else good++; }
  ok(`${label}${d.id} · ${d.name || q.name || ''} (${(d.vis || d.w * 2).toFixed(1)} מ')`, !log.length && good >= 3, `${good} גישות${dn === 2 ? ', אין מקום לאלכסון' : ''}${note}, ${((Date.now() - t0) / 1000).toFixed(1)} שנ'${log.length ? ' · ' + log.join(' · ') : ''}`);
}

// כל שלב שההוראה שלו שולחת לתוך מבנה: משימה, שלב, דלת (נמצאו בסריקה של 449 השלבים: docs/v2/r8-doors.md)
const GOALS = `m05 1 rooms:radio:main|m05 2 rooms:radio:main|m09 1 rooms:mega:main|m09 2 rooms:mega:main|m10 1 rooms:hospital:main|m10 2 rooms:hospital:main|m11 0 rooms:archive:main|m11 1 rooms:archive:main
m15 0 garage-old-1|m18 1 rooms:port:main|m18 2 rooms:port:main|m18 3 rooms:port:main|m18 4 rooms:police:main|m24 1 rooms:lighthouse:main|m25 2 rooms:archive:main|m25 3 rooms:archive:main|m26 2 rooms:cityhall:main|m28 1 rooms:lighthouse:main|m30 2 rooms:lighthouse:main
h1 4 player_home|h2 3 player_home|h2 4 player_home|h2 5 player_home|h2 7 player_home|h2 8 player_home
ss_118 1 rooms:port:main|ss_bakery 2 rooms:market:main|ss_bakery 4 rooms:market:main|ss_bakery 5 rooms:market:main|ss_bakery 6 rooms:market:main|ss_book 6 rooms:archive:main
ss_key 1 rooms:market:main|ss_key 3 rooms:fire:main|ss_key 4 rooms:fire:main|ss_room7 0 rooms:palmhotel:main|ss_room7 1 rooms:palmhotel:main|ss_room7 2 rooms:palmhotel:main|ss_room7 3 rooms:palmhotel:main|ss_room7 4 rooms:palmhotel:main
ss_suitcase 3 rooms:hospital:main|ss_suitcase 4 rooms:hospital:main|ss_suitcase 5 rooms:hospital:main|ss_z_drill 0 rooms:fire:main|ss_z_drill 1 rooms:fire:main`.split(/[|\n]/).map((l) => { const [m, i, id] = l.trim().split(' '); return { m, i: +i, id }; });
/** שלב של משימה: כניסה ב-W — רגיל, עם כוכב אחד, ועם הרכב של השחקן צמוד לפתח */
async function goal(g) {
  const log = [], t0 = Date.now(); let say = '';
  for (const kind of ['רגיל', 'כוכב', 'רכב']) {
    const d = await ev(([g, kind]) => {
      const T = window.__TC3D, A = T.api, M = A('missions'), P = A('player'), G = window.__G;
      A('police').clear('test'); if (!M.start(g.m, { force: true, cut: true, from: g.i })) return { bad: 'המשימה לא התחילה' }; T.stepOnly(40); for (let i = 0; i < 60 && !P.controlEnabled(); i++) T.stepOnly(30); // שיחת פתיחה
      const RP = /^rooms:([^:]+):(.+)$/.exec(g.id);
      let at = null; if (RP) { const q = A('city').rooms().places().find((p) => p.id === RP[1]).doors.find((x) => x.id === RP[2]); at = { x: q.sill[0], z: q.sill[1], nx: q.out[0], nz: q.out[1] }; } else if (g.id === 'player_home') { const q = A('home').sill(); at = { x: q.x, z: q.z, nx: q.out[0], nz: q.out[1] }; } else { const p = A('growth').interior().places().find((p) => p.id === 'old'), q = p.gates[+g.id.slice(-1)]; at = { ...q.sill, nx: q.out[0], nz: q.out[1] }; }
      G.foot(); G.put(at, kind === 'רכב' ? 9 : 5, 0); T.stepOnly(30);
      if (kind === 'רכב') { const V = A('vehicles'), id = V.spawn('sport', { x: at.x + at.nx * 2.7 - at.nz * 0.4, z: at.z + at.nz * 2.7 + at.nx * 0.4, heading: Math.atan2(-at.nz, -at.nx) + 0.5 }); T.stepOnly(20); P.enter(id, true); T.stepOnly(40); P.exit(true); T.stepOnly(90); }
      if (kind === 'כוכב') { A('police').setWanted(1, 'test'); T.stepOnly(6); }
      const q = G.info(g.id); if (!q) return { bad: 'אין דלת' }; G.cur = q; const p = P.position(); P.teleport(p.x, p.z, Math.atan2(at.x - p.x, -(at.z - p.z)), undefined); T.stepOnly(4);
      const a = M.active() || {}; return { say: a.objective, step: a.stepId, load: /^(deliver|collect)$/.test(a.type) && /^(pick|load|unload|place)$/.test(a.phase || ''), t: a.target ? +Math.hypot(a.target.x - at.x, a.target.z - at.z).toFixed(1) : null, wanted: A('police').wanted(), front: G.rel() };
    }, [g, kind]);
    tr(kind + ' ' + JSON.stringify(d)); if (d.bad) { log.push(kind + ': ' + d.bad); break; } if (kind === 'רגיל') say = `"${d.say}"`; if (kind === 'כוכב' && !d.wanted) say += ' (המשטרה כבויה בשלב הזה, אין כוכב)';
    let r = null; await key('KeyW', async () => { for (let i = 0; i < 4 && !(r && r.in); i++) { r = await ev(() => window.__G.walkIn(150)); /* הרכב הסיט אותו הצדה: פונים שוב אל הדלת, כמו שחקן */ if (!r.in) await ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), d = window.__G.cur; P.teleport(p.x, p.z, Math.atan2(d.x - p.x, -(d.z - p.z))); T.stepOnly(2); }); } });
    if (!r.in && d.load && !(d.t != null && d.t < 1.6)) { await ev(() => { const T = window.__TC3D; T.api('missions').abort(true); T.stepOnly(20); }); continue; } // מעמיסים ליד הדלת, והחפץ בחוץ: היא לא מגיבה בכוונה (walkdoor.js · doorWork)
    if (!r.in) { log.push(`${kind}: לא נכנסים${r.locked ? ' (' + r.locked + ')' : ''} ${JSON.stringify({ r: [r.d, r.s], מ: d.front, יעד: d.t, say: d.say })}`); await ev(() => { const T = window.__TC3D; T.api('missions').abort(true); T.stepOnly(20); }); continue; }
    tr('went'); const inn = await wait(() => { const C = window.__TC3D.api('city'); return !!window.__G.live() || C.rooms().inside() || window.__TC3D.api('growth').interior().state() === 'in' || window.__TC3D.api('home').info().inside; }); if (!inn) log.push(kind + ': חצינו את הסף ולא נכנסנו'); tr('in ' + inn);
    await ev(() => { const T = window.__TC3D; T.api('missions').abort(true); T.stepOnly(20); }); tr('abort'); await reset(); tr('reset');
  }
  ok(`${g.m} שלב ${g.i} → ${g.id}`, !log.length, `${say}, ${((Date.now() - t0) / 1000).toFixed(1)} שנ'${log.length ? ' · ' + log.join(' · ') : ''}`);
}

/** דלת סגורה: לא נכנסים, הכנפיים לא נפתחות, וכתוב לידה למה */
async function closed(q, re, how) {
  const r = await ev(([q, star]) => { const T = window.__TC3D, G = window.__G; T.api('police').clear('test'); const d = G.find(q); if (!d) return { no: 1 }; let p = null; for (const x of [3, 2.2, 1.4]) { p = G.put(d, x, 0); if (p.off < 0.45 && (d.y == null || Math.abs(p.y - d.y) < 1.2)) break; } G.refresh(); if (star) T.api('police').setWanted(1, 'test'); T.stepOnly(35); return { locked: G.cur.locked, prompt: G.prompt(), amount: G.cur.amount }; }, [q, how === 'כוכב']);
  if (how === 'כוכב' && !r.locked) { await real(600); Object.assign(r, await ev(() => { const T = window.__TC3D, G = window.__G; for (let i = 0; i < 40; i++) T.step(1); T.stepOnly(10); return { locked: G.cur.locked, prompt: G.prompt(), amount: G.cur.amount, צעדים: G.cur.steps, wanted: T.api('police').wanted(), ...G.rel() }; })); } // הגענו בקפיצה: המקום מתעורר לפי המצלמה
  if (r.no) return ok(`${q.id}: הדלת קיימת`, false);
  if (how !== 'כוכב' && !r.locked) return console.log(`  ${q.id}: פתוחה בשעה הזאת`);
  const w = await key('KeyW', () => ev(() => window.__G.walkIn(150))); if (w.in) await reset();
  ok(`${q.id}, ${how}: סגורה וכתוב למה`, !w.in && re.test(r.prompt) && r.amount < 0.05, r.prompt || r);
}

const cut = (l) => l.filter((q) => !ONLY || q.m || ONLY.test(q.id)).filter((_, i) => i % PARTS === PART - 1);
try {
  if (SET === 'rooms' || SET === 'places' || SET === 'lobbies') {
    const all = await ev(() => window.__TC3D.doorsAll().filter((d) => d.side === 'enter').map((d) => ({ id: d.id, name: d.name })));
    const L = cut(all.filter((d) => /^rooms:lobby_/.test(d.id) === (SET === 'lobbies') && /^(rooms:)/.test(d.id) === (SET !== 'places') && !/^(shop-|garage-|player_home|baylight-top)/.test(d.id)));
    if (has('list')) console.log(L.map((d) => d.id + ' ' + d.name).join('\n')); else for (const q of L) await (q.id === 'rooms:airship:main' ? closed(q, /כרטיס/, 'בלי כרטיס') : door(q)); // רוח טורבו: בלי כרטיס סגורה בכוונה (airship.place.js), וכתוב איפה קונים
  } else if (SET === 'shops') {
    const L = cut(await ev(() => window.__TC3D.api('city').inside().doors().map((d) => ({ id: 'shop-' + d.bid, name: d.name, x: d.x + d.nx * 1.2, z: d.z + d.nz * 1.2 }))));
    if (has('list')) console.log(L.length); else for (let i = 0; i < L.length; i++) await door(L[i], '', i);
  } else if (SET === 'locked') { // כוכב בלי משימה: כל הדלתות (מהחנויות — 12), ובלילה: בתי הכנסת והאונייה
    const L = await ev(() => window.__TC3D.doorsAll().filter((d) => d.side === 'enter' && !/^(rooms:police|shop-|baylight)/.test(d.id)).filter((d, i) => !/^rooms:lobby_/.test(d.id) || i % 40 === 0).map((d) => ({ id: d.id })).concat(window.__TC3D.api('growth').interior().places().flatMap((p) => p.gates.map((g, i) => ({ id: `garage-${p.id}-${i}`, x: g.sill.x + g.out[0] * 2, z: g.sill.z + g.out[1] * 2 }))), window.__TC3D.api('city').inside().doors().filter((_, i) => i % 52 === 0).map((d) => ({ id: 'shop-' + d.bid, x: d.x + d.nx * 1.2, z: d.z + d.nz * 1.2 }))));
    for (const q of cut(L)) await closed(q, /המשטרה מחפשת/, 'כוכב');
    if (PART === PARTS) for (const t of [3, 9.5, 15, 23]) { await ev((t) => { const T = window.__TC3D; T.api('police').clear('test'); T.setTime(t); T.stepOnly(30); }, t); for (const q of L.filter((d) => /shul|yeshiva|cruise/.test(d.id))) await closed(q, /\S{3}/, `שעה ${t}`); }
  } else if (SET === 'missions') {
    for (const g of cut(GOALS.map((g) => ({ ...g, id: g.id })).filter((g) => !ONLY || ONLY.test(g.m + ' ' + g.i + ' ' + g.id)))) await goal(g);
  } else if (SET === 'garage') { // כל שער, בכל שלב של המוסך
    const L = []; for (const st of [1, 3, 4, 5]) L.push(...await ev((st) => { const T = window.__TC3D; T.api('growth').setStage(st); T.stepOnly(30); return T.api('growth').interior().places().flatMap((p) => p.gates.map((g, i) => ({ st, id: `garage-${p.id}-${i}`, name: p.name, x: g.sill.x + g.out[0] * 2, z: g.sill.z + g.out[1] * 2 }))); }, st));
    const seen = new Set(), U = L.filter((q) => { const k = q.id + (q.id.startsWith('garage-old') || q.id.startsWith('garage-compound') ? q.st : ''); return !seen.has(k) && seen.add(k); }); let st = 0;
    for (const q of cut(U)) { if (q.st !== st) { st = q.st; await ev((st) => { const T = window.__TC3D; T.api('growth').setStage(st); T.stepOnly(30); }, st); } await door(q, `שלב ${st}: `); }
  } else if (SET === 'home') { // הבית שלי בכל רמה
    for (const q of cut([1, 2, 3, 4, 5, 6, 7, 8].map((lv) => ({ id: 'player_home', lv })))) { await ev((lv) => { const T = window.__TC3D; T.api('home').setLevels(lv, lv); T.stepOnly(10); }, q.lv); await wait(() => window.__G.out()); await door(q, `רמה ${q.lv}: `); }
  }
} catch (e) { ok('ריצה', false, String(e.stack).slice(0, 700)); }
ok('קונסול נקי', !h.errors.length, h.errors.slice(0, 3)); await h.close();
console.log(`${n - bad}/${n} עברו, ${Math.round((Date.now() - t00) / 1000)} שנ'${bad ? '\nנכשלו:\n' + fails.join('\n') : ''}`); process.exit(bad ? 1 : 0);
