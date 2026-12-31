// עבודות אוויר: הסעת נוסעים, משלוח דחוף, תצפית וטיסת נוף (r5-air-shop). הנתונים: data/air/jobs.json, השורות: data/air/lines.json, החישובים: jobs_model.js.
// השלבים: go — אל הנוסע או המשלוח · load — הוא הולך אל הכלי ועולה (רואים אותו יושב) · sights — מקומות בטיסת נוף · fly — אל היעד · drop — יורד והולך,
// או הסבל לוקח את הארגז · photo — מכוונים את המבט ו-F מצלם. הדמויות: מערכת npc, דרך follow — אנחנו קובעים את המקום, ולכן זה עובד גם על גגות.
import { AIR } from '../../shared/air_plan.js';
import { offers, payOf, photoWhy, photoStars, standAt, along, SIGHT } from './jobs_model.js';
import { crate, onScreen, photoCard } from './jobs_fx.js';
import { SPECIAL } from './jobs_r9.js'; // r9-planes: כיבוי וחילוץ

const APRON = { id: 'apron', name: 'הרחבה של טורבו אוויר', x: 2356, z: 3464, y: AIR.G, r: 30, apron: true, high: false }, SEE = 340, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const HAND = { name: 'סבל', height: 1.77, age: 30, build: { width: 1.02, belly: 0.05, shoulders: 1.04 }, skin: '#c99673', hair: { style: 'short', color: '#2e241d' }, beard: { style: 'short', color: '#2e241d' }, outfit: { top: 'overalls', shirt: '#e4ddcc', main: '#12293a', trousers: '#12293a', trim: '#f5b700', shoes: '#2a1e16' }, accessories: ['kippah'], anim: { posture: 0, energy: 0.7, gesture: 'firm' } };
const ils = (n) => '₪' + new Intl.NumberFormat('he-IL').format(Math.round(n));

export function createJobs({ ctx, work = null, call, api, C, M, data, speak, toast, prompt, createBar, busy }) {
  let J = null, bar = null, looks = null; const people = new Map(), gone = [];
  const N = () => { const n = api('npc'); return n && typeof n.follow === 'function' ? n : null; };
  const has = (kind) => Object.entries(M.licenses()).some(([l, on]) => on && (l === 'LIC-16' ? 'heli' : 'plane') === kind);
  // r9-planes: give — המסוק של העבודה (אמבולנס, כיבוי, חילוץ) מחכה ברחבה, ואחרי שיורדים ממנו הוא חוזר לבסיס
  const loans = []; let loanT = 0;
  function lend(type) { const a = C.air(); if (!a) return null; for (const id of ['air_p1', 'air_p2', 'airport_heli']) { const p = a.pad(id), v = p && a.spawn(type, id, { driver: 'none' }); if (v) { loans.push({ vid: v, type, live: true }); if (work) work.hold(type, true); return v; } } return null; }
  function loanStep(dt) { if ((loanT -= dt) > 0) return; loanT = 0.6; const p = call('player', 'position'), on = call('player', 'vehicle'); for (let i = loans.length - 1; i >= 0; i--) { const q = loans[i], v = C.get(q.vid); if (J && J.loan === q.vid) continue; if (v && (on === q.vid || (p && D(v, p) < 45))) continue; if (v) C.despawn(q.vid); loans.splice(i, 1); if (work && !loans.some((o) => o.type === q.type)) work.hold(q.type, false); } }
  const ours = (s) => !J.job.give || s.type === J.job.give;
  const zone = (id) => { if (id && typeof id === 'object') { const q = work && work.open(id.x, id.z, 9); return q ? { id: 'spot', name: id.name, x: q.x, y: q.y, z: q.z, r: 10, high: false } : null; } if (id === 'apron') return APRON; const a = C.air(), p = a && a.pad(id); return p ? { ...p } : null; };
  const st = () => { const v = call('player', 'vehicle'), a = v && C.air(); return a ? a.state(v) : null; };
  const inZone = (s, z) => s.ground && s.kmh < 4 && (z.apron ? s.x > AIR.apron.x0 - 4 && s.x < AIR.apron.x1 + 4 && s.z > AIR.apron.z0 - 2 && s.z < AIR.apron.z1 + 4 : D(s, z) < z.r + 1 && Math.abs(s.y - z.y) < 3.5);
  const lookFor = (w) => { if (w === 'hand') return HAND; if (!looks) return null; let q = (M.jobsN() * 7 + J.job.id.length * 13) % 97; const r = () => (q = (q * 31 + 17) % 97) / 97; if (w === 'patient') return { ...looks('father', r), name: 'מטייל', accessories: ['kippah'] }; if (w === 'doctor') { return { ...looks('avrech', r), name: 'רופא', outfit: { top: 'suit', shirt: '#dfe9f2', main: '#f3f5f6', trousers: '#2a2c33', trim: '#4fa9d6', shoes: '#1a1410' }, accessories: ['kippah', 'badge'] }; } return looks(w, r); };
  const line = (k) => data.lines.get('air.' + J.job.id + '.' + k), tell = (k) => { const l = line(k); if (l) speak(J.name, l); };

  // ---------- דמויות: המקום נקבע כאן, צעד אחר צעד ----------
  function floorOk(z) {
    if (!z.high) return (x, y) => { const c = call('city', 'collidersNear', x, y, 1.2) || []; return !c.some((b) => x > b.minX - 0.3 && x < b.maxX + 0.3 && y > b.minZ - 0.3 && y < b.maxZ + 0.3); };
    const Q = call('city', 'decks'), d = Q && z.deck && Q.def(z.deck); return d ? (x, y) => { const g = d.ground(x, y); return g != null && Math.abs(g - z.y) < 1 && !(d.boxes || []).some((b) => x > b.minX - 0.3 && x < b.maxX + 0.3 && y > b.minZ - 0.3 && y < b.maxZ + 0.3); } : () => false;
  }
  function spot(z) {
    if (!z.apron) return standAt(z, floorOk(z));
    const own = M.list().find((o) => M.craft(o.m).kind === J.job.craft && typeof o.at === 'object' && inZone({ ...o.at, ground: true, kmh: 0 }, APRON)); const s = st(), at = s && inZone(s, APRON) ? s : own ? own.at : null;
    return at ? { x: at.x, z: at.z - 10, h: Math.PI } : { x: APRON.x, z: 3454, h: Math.PI };
  }
  function person(id, look, z, s) {
    let P = people.get(id); if (P) return P; const n = N(), y = z.high ? z.y : undefined;
    P = { id, x: s.x, z: s.z, y, h: s.h, home: { ...s }, path: null, d: 0, sp: 1.5, ride: null, k: (look && look.height ? look.height : 1.78) / 1.78, pose: {}, there: null, seen: false };
    if (n && look && n.spawn(id, { x: s.x, z: s.z, y, heading: s.h, look })) { P.seen = true; n.follow(id, () => { const q = P.pose; if (P.ride) { q.vid = P.ride.vid; q.lx = P.ride.x; q.ly = P.ride.y; q.lz = P.ride.z; q.lh = 0; q.state = 'sit'; q.belt = true; q.legs = 0.3; } else { q.vid = null; q.legs = 0; q.x = P.x; q.y = P.y; q.z = P.z; q.heading = P.h; q.state = P.path ? 'walk' : 'stand'; q.speed = P.sp; } return q; }); }
    people.set(id, P); return P;
  }
  function drop(id) { const P = people.get(id); if (!P) return; people.delete(id); const n = N(); if (n && P.seen) { n.hold(id, null); n.follow(id, null); n.despawn(id); } }
  function walk(P, to, then) { P.path = [{ x: P.x, z: P.z }, ...to]; P.d = 0; const L = P.path.reduce((s, q, i) => (i ? s + D(q, P.path[i - 1]) : 0), 0); P.sp = Math.max(1.4, Math.min(3.1, L / 5)); P.then = then || null; }
  function stepPeople(dt) {
    for (const P of people.values()) if (P.path) { P.d += P.sp * dt; const q = along(P.path, P.d); P.x = q.x; P.z = q.z; P.h = q.h; if (q.end) { P.path = null; const f = P.then; P.then = null; if (f) f(); } }
    for (let i = gone.length - 1; i >= 0; i--) if ((gone[i].t -= dt) <= 0) { drop(gone[i].id); gone.splice(i, 1); }
  }
  const local = (s, x, z) => { const c = Math.cos(s.heading), n = Math.sin(s.heading); return { x: s.x + x * c - z * n, z: s.z + x * n + z * c }; };
  /** ליד הדלת, בצד הקרוב לדמות */
  function door(s, P) { const sp = call('vehicles', 'spec', s.type) || { w: 1.9 }, q = call('vehicles', 'seat', s.vid, 'passenger') || { z: 0 }, dx = P.x - s.x, dz = P.z - s.z, side = dx * Math.cos(s.heading) + dz * Math.sin(s.heading) < 0 ? -1 : 1; return local(s, side * ((sp.w || 1.9) / 2 + 0.75), q.z); }
  function seat(P, s) { const q = call('vehicles', 'seat', s.vid, 'passenger'); if (!q) return; P.path = null; P.ride = { vid: s.vid, x: q.x, z: q.z, y: Math.max(0.02, (q.eye ? q.eye.y : q.y + 1.05) - 0.04 - 1.231 * P.k) }; }
  function stow(s, on) { if (!on) { if (J.box) J.box.removeFromParent(); return; } const g = call('vehicles', 'object3d', s.vid), q = call('vehicles', 'seat', s.vid, 'passenger'); if (!g || !q) return; J.box = crate(J.job.crate); J.box.position.set(q.x, (q.eye ? q.eye.y - 0.72 : q.y + 0.5), q.z) /* על הכרית */; g.add(J.box); }
  const carry = (P) => { const n = N(); if (!n || !P.seen) return; const b = crate(J.job.crate); b.rotation.x = Math.PI; b.position.set(-0.2, 0.02, 0.05); b.scale.setScalar(0.8); n.hold(P.id, b); };
  const free = (P) => { const n = N(); if (n && P.seen) n.hold(P.id, null); };

  // ---------- השלבים ----------
  function mark(z, label, icon = 'flag') { if (!z) { call('ui', 'removeMarker', 'airjob'); return; } call('ui', 'setMarker', 'airjob', { x: z.x, z: z.z, y: z.y, label, kind: 'mission', icon, color: '#F5B700' }); }
  function phase(p, text, z, label) { J.ph = p; J.t = 0; J.text = text; mark(z, label); call('ui', 'showObjective', text); prompt(null); }
  const goText = () => { const j = J.job, w = j.craft === 'heli' ? 'מסוק' : 'מטוס'; if (j.give && !(st() && ours(st()))) return `לעלות על ${(call('vehicles', 'spec', j.give) || {}).name || w} שמחכה ברחבה של טורבו אוויר`; return st() && st().air === j.craft ? (J.A.apron ? `לעצור על הרחבה, ליד ${j.kind === 'cargo' ? 'המשלוח' : 'הנוסע'}` : `לנחות ב${J.A.name}`) : `לעלות על ${w} שלך או של המועדון`; };
  function start(id) {
    const j = data.jobs.list.find((q) => q.id === id); if (!j) return { ok: false, reason: 'אין עבודה כזאת' }; if (J) return { ok: false, reason: 'קודם מסיימים את העבודה שהתחלת' };
    const b = busy(); if (b) return { ok: false, reason: b }; if (!has(j.craft)) return { ok: false, reason: `צריך רישיון ${j.craft === 'heli' ? 'מסוק' : 'טייס קל'}` };
    if (!looks) import('../missions/jobs/taxi.js').then((m) => { looks = m.look; }).catch(() => { looks = () => HAND; });
    for (const id2 of [...people.keys()]) drop(id2); gone.length = 0;
    J = { job: j, ph: '', t: 0, i: 0, A: j.from ? zone(j.from) : null, B: j.to ? zone(j.to) : null, soft: 0, dmg0: null, dmg: 0, vs: 0, left: null, stars: [], name: j.kind === 'cargo' ? 'הסבל' : j.kind === 'photo' ? 'קול טורבו' : 'הנוסע', vid: null, box: null, text: '' };
    if ((j.from && !J.A) || (j.to && !J.B)) { J = null; return { ok: false, reason: 'המנחת סגור עכשיו' }; }
    if (j.give) { J.loan = lend(j.give); if (!J.loan) { J = null; return { ok: false, reason: 'הרחבה מלאה. לפנות מנחת ולנסות שוב' }; } if (j.name) J.name = j.name; }
    if (SPECIAL[j.kind]) {
      const c = C.get(J.loan); J.pos = { x: c.x, z: c.z }; if (!J.A) J.A = { ...APRON };
      J.sp = SPECIAL[j.kind]({ J, call, work, n: M.jobsN(), phase, done, fail, tell, prompt, toast, flyTo: flyPhase, pressed: () => { const k = ctx.input.pressed('action'); if (k) ctx.input.consume('action'); return k; } });
      const r = work ? J.sp.start() : 'לא זמין'; if (r !== true) { const v = J.loan; J = null; loanT = 0; const q = loans.find((o) => o.vid === v); if (q) { C.despawn(v); loans.splice(loans.indexOf(q), 1); if (work) work.hold(q.type, false); } return { ok: false, reason: r }; }
    }
    if (!bar) bar = createBar(); if (j.kind === 'photo') photoPhase(); else if (J.loan) phase('go', goText(), { x: C.get(J.loan).x, z: C.get(J.loan).z, y: 3 }, 'המסוק'); else phase('go', goText(), J.A, j.kind === 'cargo' ? 'המשלוח' : 'הנוסע');
    ctx.emit('air:job', { id, state: 'start' }); return { ok: true, title: j.title };
  }
  function photoPhase() { const t = J.job.at[J.i]; phase('photo', `לצלם מהאוויר: ${t[3]} (${J.i + 1} מתוך ${J.job.at.length})`, { x: t[0], z: t[1], y: t[2] + 12 }, t[3]); }
  function sightPhase() { const t = J.job.at[J.i]; phase('sights', `להראות לנוסע: ${t[3]}`, { x: t[0], z: t[1], y: t[2] + 12 }, t[3]); }
  function flyPhase() { J.left = J.job.limit || null; phase('fly', (J.B.apron ? 'לנחות ולעצור על ' : 'לנחות ב') + J.B.name, J.B, J.B.name); }
  function clean() { if (J && J.sp) J.sp.clear(); if (J && J.box) J.box.removeFromParent(); if (bar) { bar.dispose(); bar = null; } mark(null); call('ui', 'hideObjective'); prompt(null); for (const id of people.keys()) if (!gone.some((g) => g.id === id)) gone.push({ id, t: people.get(id).ride ? 0 : 14 }); J = null; }
  function fail(why) { const j = J.job; clean(); toast(`${j.title}: ${why}`, 'info', 5200); ctx.emit('air:job', { id: j.id, state: 'fail', why }); }
  function done() {
    const j = J.job, r = payOf(j, data.jobs, { soft: J.soft, dmg: J.dmg, left: J.left, stars: J.stars.length ? J.stars.reduce((a, b) => a + b, 0) / J.stars.length : 0 }), sum = r.base + r.tip; clean();
    M.jobDone(j.id); call('economy', 'add', sum, 'job:air'); ctx.emit('job:completed', { job: 'air', pay: sum, distance: 0 }); call('audio', 'play', 'coin', { volume: 0.7 });
    if (r.tip) toast(`${j.title}: כולל טיפ ${ils(r.tip)} על ${r.why.join(', ')}`, 'trophy', 6500); ctx.emit('air:job', { id: j.id, state: 'done', pay: sum, tip: r.tip });
  }
  function step(dt) {
    stepPeople(dt); if (loans.length) loanStep(dt); if (!J) return; const j = J.job, s = st(), p = call('player', 'position'); J.t += dt; if (!p) return;
    if (call('missions', 'active')) { fail('הופסקה בגלל משימה'); return; }
    if (J.vid) { // הנוסע או המשלוח כבר בפנים: שומרים על הכלי הזה
      const q = C.air() && C.air().state(J.vid); if (!q || q.destroyed) { fail('הכלי נפגע'); return; }
      if (J.dmg0 == null) J.dmg0 = q.damage; J.dmg = Math.max(J.dmg, q.damage - J.dmg0); if (q.ground && J.air) { J.soft = Math.max(J.soft, -J.vs); J.air = false; } if (!q.ground) { J.air = true; J.vs = q.vs; }
      if (J.dmg > 0.5) { fail('הכלי נפגע חזק'); return; }
    }
    const kind = s && s.air === j.craft && ours(s);
    if (J.loan && !kind) { const q = C.get(J.loan); if (!q || q.destroyed) { fail('המסוק נפגע'); return; } }
    if (J.loan && !!kind !== !!J.inCraft) { J.inCraft = !!kind; if (J.ph === 'go' && !J.sp) mark(kind ? J.A : { ...C.get(J.loan), y: 3 }, kind ? (j.who === 'patient' ? 'הפצוע' : 'הנוסע') : 'המסוק'); }
    if (J.left != null) { const was = J.left; J.left -= dt; if (was > 0 && J.left <= 0) tell('late'); }
    bar.set(j.title, j.at ? J.i : 0, j.at ? j.at.length : 0, J.left != null ? Math.max(0, J.left) : null);
    if (J.sp) { if (J.ph === 'go') { if (kind && !s.ground) { J.vid = s.vid; J.air = true; J.sp.begin(); } else if (kind) { const w = 'להמריא · Shift'; if (J.text !== w) { J.text = w; call('ui', 'showObjective', w); } } J.sp.step(0, s || {}, false); return; } if (J.ph !== 'drop') J.sp.step(dt, s, kind); if (!J || J.ph !== 'fly') return; }
    if (J.ph === 'go' || J.ph === 'load') {
      let P = people.get('air.a'); if (!P && looks && D(p, J.A) < SEE) { P = person('air.a', lookFor(j.kind === 'cargo' ? 'hand' : j.who), J.A, spot(J.A)); if (j.kind === 'cargo') carry(P); }
      if (J.ph === 'go') {
        const t = goText(); if (t !== J.text) { J.text = t; call('ui', 'showObjective', t); }
        if (P && P.seen && !J.wave && D(p, P) < 45) { J.wave = true; N().wave('air.a', true); }
        if (P && kind && inZone(s, J.A)) { if (J.wave && P.seen) N().wave('air.a', false); phase('load', j.kind === 'cargo' ? 'לחכות: מעמיסים את המשלוח' : 'לחכות: הנוסע עולה', J.A, ''); J.vid0 = s.vid; const d = door(s, P); walk(P, [d], () => aboard(P)); }
      } else if (!kind || s.vid !== J.vid0 || !inZone(s, J.A)) { P.x = P.home.x; P.z = P.home.z; P.h = P.home.h; P.path = null; phase('go', goText(), J.A, 'כאן'); toast('המראת מוקדם מדי. לנחות שוב ולחכות רגע', 'info'); }
      return;
    }
    if (J.ph === 'sights') { const t = j.at[J.i]; if (s && s.vid === J.vid && !s.ground && s.agl > 20 && Math.hypot(s.x - t[0], s.z - t[1]) < SIGHT) { tell('see' + (J.i + 1)); call('audio', 'play', 'ding', { volume: 0.6 }); J.i++; if (J.i < j.at.length) sightPhase(); else flyPhase(); } return; }
    if (J.ph === 'fly') {
      if (j.kind === 'cargo' && looks && D(p, J.B) < SEE && !people.has('air.b')) person('air.b', lookFor('hand'), J.B, spot(J.B));
      if (s && s.vid === J.vid && inZone(s, J.B)) unload(s); return;
    }
    if (J.ph === 'photo') photoStep(s, kind);
  }
  function aboard(P) { // הגיע אל הדלת
    const s = st(); if (!J || J.ph !== 'load' || !s) return; J.vid = s.vid; J.air = false;
    if (J.job.kind === 'cargo') { free(P); stow(s, true); walk(P, [P.home], null); gone.push({ id: 'air.a', t: 30 }); } else seat(P, s);
    tell('board'); if (J.job.kind === 'tour') sightPhase(); else flyPhase();
  }
  function unload(s) {
    phase('drop', J.job.kind === 'cargo' ? 'לחכות: פורקים את המשלוח' : 'לחכות: הנוסע יורד', J.B, '');
    if (J.job.kind === 'cargo') { const P = people.get('air.b') || person('air.b', lookFor('hand'), J.B, spot(J.B)); walk(P, [door(s, P)], () => { if (!J) return; stow(s, false); carry(P); tell('thanks'); walk(P, [P.home], null); done(); }); return; }
    const P = people.get('air.a'), to = spot(J.B); if (!P) { done(); return; } P.ride = null; P.x = to.x; P.z = to.z; const d = door(s, P); P.x = d.x; P.z = d.z; P.y = J.B.high ? J.B.y : undefined; P.home = to; tell('thanks'); walk(P, [to], () => { if (J) done(); });
  }
  const WHY = { far: 'להתקרב אל הסימון', low: 'לעלות קצת יותר גבוה', high: 'לרדת קצת', over: 'קרוב מדי. להתרחק מעט או לרדת' };
  function photoStep(s, kind) {
    const j = J.job, t = j.at[J.i]; if (!kind || s.ground) { prompt(null); J.shotOk = false; return; }
    const w = photoWhy(s, t), q = onScreen(call('render', 'camera'), t[0], t[2], t[1]), stars = w ? 0 : photoStars(q.x, q.y, q.z); J.shotOk = stars > 0; J.dmg = 0;
    prompt(w ? { text: WHY[w], sub: t[3] } : stars ? { keys: ['F'], text: 'לצלם: ' + t[3], sub: stars === 3 ? 'בדיוק באמצע התמונה' : 'אפשר לכוון את העכבר אל המקום' } : { text: 'לכוון את המבט אל ' + t[3], sub: 'עם העכבר' });
    if (stars && ctx.input.pressed('action')) { ctx.input.consume('action'); J.stars.push(stars); prompt(null); call('audio', 'play', 'click', { volume: 0.8 }); photoCard({ title: t[3], stars, by: 'צילום: יוסף יהודה · טורבו אוויר' }, () => { call('render', 'renderer').render(call('render', 'scene'), call('render', 'camera')); return call('render', 'canvas'); }); J.i++; if (J.i < j.at.length) photoPhase(); else { tell('thanks'); done(); } }
  }

  return {
    step, start, loan: (vid) => loans.some((q) => q.vid === vid), active: () => !!J, prompting: () => !!J && (J.ph === 'photo' || !!J.sp), busy: () => !!J || people.size > 0 || loans.length > 0,
    list: () => offers(data.jobs, M.jobsN(), has).map((j) => ({ ...j, on: !!J && J.job.id === j.id, times: M.jobTimes(j.id) })),
    cancel() { if (!J) return false; const j = J.job; clean(); toast(`${j.title}: בוטלה`, 'info'); ctx.emit('air:job', { id: j.id, state: 'cancel' }); return true; },
    recovered(vid) { if (J && J.vid === vid) fail('הכלי חזר לתיקון'); },
    reset() { if (J) clean(); for (const q of loans.splice(0)) { C.despawn(q.vid); if (work) work.hold(q.type, false); } for (const id of [...people.keys()]) drop(id); gone.length = 0; },
    info: () => (J ? { id: J.job.id, ph: J.ph, i: J.i, left: J.left, vid: J.vid, text: J.text, soft: J.soft, dmg: J.dmg, shot: !!J.shotOk, sp: J.sp ? J.sp.info() : null, loan: J.loan || null, at: J.job.at && J.job.at[J.i] ? { x: J.job.at[J.i][0], z: J.job.at[J.i][1] } : null, to: J.B, from: J.A, people: [...people.values()].map((P) => ({ id: P.id, x: +P.x.toFixed(1), z: +P.z.toFixed(1), ride: !!P.ride, seen: P.seen })) } : null),
  };
}
