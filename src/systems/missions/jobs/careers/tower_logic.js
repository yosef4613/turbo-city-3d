// מגדל הפיקוח — הכללים והמשמרת (בלי ציור): אילו מטוסים מגיעים, מה כל אחד מבקש, מה בטוח לאשר, והניקוד.
// המטוסים אמיתיים: הסימולציה של השדה (traffic/airport/ops.js → atc). כאן רק נותנים להם אישורים.
// מהמשחק הקודם (051_F1_p190 G77_TV): כל בקשה היא כרטיס; אישור כשבטוח, "המתן" כשלא; אישור מוקדם — קנס; בלי תשובה — המפקח מאשר במקומך.
// בקשות: land (גישה) · gate (פינה את המסלול) · push (בשער) · taxi (על הציר) · takeoff (קו ההמתנה) · truck (רכב על המסלול).
// r10: חמש המשמרות של "אחראי המגדל" (v.rich) מוסיפות: stop → sweep → resume (משהו על המסלול: עוצרים את הרחבה, מפנים, פותחים) ·
//   fuel (המכלית של מטוס יוצא התקלקלה — מאיזו עמדה מביאים אחרת) · רכב "עקוב אחריי" למטוס אורח · עמדה חלופית לנוחת · מטוס ענק ·
//   שעת יעד לכל טיסה (due), וספירת השירותים שנגמרו בזמן (tower_board.js). שלוש המשמרות הישנות — בדיוק כמו שהיו.

const ON_RWY = new Set(['rollout', 'lineup', 'roll', 'rotate']);
const AXIS = new Set(['pushback', 'start', 'taxi_out', 'taxi_in']);
const WIDE = 'AC-MW-01', GIANT = 'AC-XG-01', SMALL = 'AC-QJ-01';

export function createShift({ atc, cfg, v, rng, say, onTruck, ground = null, board = null, onEvent = null }) {
  const L = atc.layout, T = L.taxi, RW = L.runway, GAP = v.gap || (v.fog ? cfg.gapFog : cfg.gap), DEP = v.dep || (v.fog ? cfg.depFog : cfg.dep), RICH = !!v.rich;
  const ev = (type, e) => { if (onEvent) onEvent(type, e); };
  const S = { t: 0, items: [], good: 0, near: 0, wrong: 0, miss: 0, money: 0, log: [], truck: null, done: false, flash: null, stop: false, debris: null, flights: 0, onTime: 0, extra: new Map() };
  const script = v.script.map((q) => ({ kind: q[0], at: q[1], arg: q[2], tag: q[3] || null, on: false }));
  const total = script.filter((q) => q.kind === 'arr' || q.kind === 'dep').length;
  const SPOT = new Set(['truck', 'debris', 'fuel']); // פריטים שאינם מטוס
  let serial = 0, lastDue = -1e9;

  const eta = (p) => atc.eta(p);
  const nameOf = (p) => { const f = atc.flight(p); return f ? f.flight : p.id; };
  function add(p, o) { const f = atc.flight(p) || {}; const it = { id: ++serial, p, kind: o.kind, tag: o.tag || null, name: f.flight || p.id, air: f.name || '', city: f.city || '', color: p.info.cls === 'E' ? 'wide' : 'narrow', req: null, reqT: 0, hold: 0, opts: [], sel: 0, done: false, ...o }; S.items.push(it); return it; }
  function note(ok, money, text, it) { S.money += money; S.flash = { ok, text, money, t: S.t, it: it ? it.id : 0 }; S.log.push({ t: Math.round(S.t), ok, text, money }); if (say) say(ok, text, money, it); }
  function nearMiss(text, it) { S.near++; note(false, -cfg.near, 'כמעט אירוע: ' + text, it); }

  // ---------- מצב השדה ----------
  /** כמה שניות עד שהמסלול פנוי ממטוס q (0 — לא עליו) */
  function occupies(q) {
    if (q.phase === 'rollout') return Math.max(3, (T.x1 - q.nx) / 34 + 12);
    if (q.phase === 'taxi_in' && q.nz > RW.z - RW.w / 2 - 4) return 6;
    if (q.phase === 'gatewait') return judgeAxisIn(q, q.stand).ok ? 16 : 45; // היציאה מהמסלול תפוסה
    if (q.phase === 'lineup') return 40;
    if (q.phase === 'roll') return Math.max(6, 34 - q.t);
    if (q.phase === 'rotate') return 5;
    if ((q.phase === 'hold' || q.phase === 'taxi_out') && q.ok && q.ok.takeoff) return 50;
    return 0;
  }
  /** הרווח (שניות) בין p לנוחת שלפניו; null — אין */
  function gapAhead(p) {
    let g = null;
    for (const q of atc.live()) if (q !== p && (q.phase === 'approach' || q.phase === 'flare') && eta(q) < eta(p)) { const d = eta(p) - eta(q); if (g == null || d < g) g = d; }
    return g;
  }
  const STOPPED = { ok: false, why: 'הרחבה עצורה — קודם פותחים אותה' };
  function judgeLand(p) {
    if (S.truck && S.truck.on) return { ok: false, why: 'רכב על המסלול' };
    if (S.debris && S.debris.on) return { ok: false, why: 'משהו על המסלול' };
    const g = gapAhead(p), e = eta(p);
    if (g != null && g < GAP) return { ok: false, why: `רווח ${Math.round(g)} ש׳ — צריך ${GAP}`, gap: g };
    for (const q of atc.live()) { if (q === p) continue; const o = occupies(q); if (o && o > e - 4) return { ok: false, why: q.phase === 'gatewait' ? `${nameOf(q)} חוסם את היציאה` : `${nameOf(q)} על המסלול` }; }
    return { ok: true, why: g != null ? `רווח ${Math.round(g)} ש׳` : 'המסלול פנוי' };
  }
  function judgeTakeoff(p) {
    if (S.stop) return STOPPED;
    if (S.truck && S.truck.on) return { ok: false, why: 'רכב על המסלול' };
    for (const q of atc.live()) {
      if (q === p) continue;
      if (q.phase === 'approach' || q.phase === 'flare') { if (eta(q) < DEP) return { ok: false, why: `נוחת בעוד ${Math.round(eta(q))} ש׳ — צריך ${DEP}` }; }
      else if (occupies(q) > 5 && !(RICH && q.phase === 'gatewait')) return { ok: false, why: `${nameOf(q)} על המסלול` };   // (מי שמחכה לשער כבר מחוץ למסלול)
    }
    return { ok: true, why: 'המסלול פנוי' };
  }
  // הציר היחיד: כולם נוסעים בו מערבה. מאחורי מטוס שנדחף אסור שיעבור מישהו מהמזרח
  function judgePush(p) {
    if (S.stop) return STOPPED;
    const x = p.nx;
    for (const q of atc.live()) {
      if (q === p || !AXIS.has(q.phase)) continue;
      const d = q.nx - x;
      if ((q.phase === 'pushback' || q.phase === 'start') && Math.abs(d) < 125) return { ok: false, why: `${nameOf(q)} נדחף לידו` };
      if ((q.phase === 'taxi_in' || q.phase === 'taxi_out') && q.nz > T.z - 30 && d > -45 && d < cfg.axis) return { ok: false, why: `${nameOf(q)} מגיע על הציר` };
    }
    return { ok: true, why: 'הציר פנוי מאחור' };
  }
  function judgeTaxi(p) {
    if (S.stop) return STOPPED;
    for (const q of atc.live()) {
      if (q === p || !AXIS.has(q.phase) || Math.abs(q.nz - T.z) > 30) continue;
      const d = p.nx - q.nx;
      if (d > 0 && d < 150 && (q.phase === 'pushback' || q.phase === 'start')) return { ok: false, why: `${nameOf(q)} עומד על הציר לפניו` };
      if (d < 0 && d > -150 && q.phase === 'taxi_in' && q.v > 0.5 && q.stand && q.stand.x < p.nx) return { ok: false, why: `${nameOf(q)} על אותו ציר` };
    }
    return { ok: true, why: 'הציר פנוי עד קו ההמתנה' };
  }
  function judgeAxisIn(p, s) {
    for (const q of atc.live()) if (q !== p && (q.phase === 'undock' || q.phase === 'pushback' || q.phase === 'start') && q.nx > s.x - 60) return { ok: false, why: `${nameOf(q)} חוסם את הציר` };
    return { ok: true, why: 'הציר פנוי' };
  }
  /** העמדה שההוראה מדברת עליה: זו שנבחרה עכשיו, ואם לא נבחרה עמדה — המתוכננת */
  const standFor = (it) => { const o = it.opts[it.sel]; return o && o.s && o.good && !o.off ? o.s : it.p.stand; };
  const judge = (it) => {
    const p = it.p;
    if (it.req === 'land') return judgeLand(p);
    if (it.req === 'takeoff') return judgeTakeoff(p);
    if (it.req === 'push') return judgePush(p);
    if (it.req === 'taxi') return judgeTaxi(p);
    if (it.req === 'gate') return judgeAxisIn(p, standFor(it));
    if (it.req === 'resume') return S.debris && S.debris.on ? { ok: false, why: 'עוד לא פינו את המסלול' } : { ok: true, why: 'המסלול נקי' };
    if (it.req) return { ok: true, why: WHY[it.req] || '' };
    return { ok: true, why: '' };
  };

  // ---------- הבקשות ----------
  const WHY = { stop: 'קודם עוצרים — שאף אחד לא יעלה למסלול', sweep: 'הרחבה עומדת ומחכה', fuel: 'מביאים מהמטוס שיוצא הכי מאוחר' };
  /** עמדות אחרות שמתאימות למטוס ופנויות עכשיו */
  const fits = (p, s) => !s.cargo && !s.ga && s !== p.stand && s.types.includes(p.type) && atc.standFree(s) && !(s.cls === 'E' && giantNext());
  /** מטוס ענק עוד בדרך: העמדות הרחבות שמורות לו */
  const giantNext = () => script.some((q) => q.tag === 'giant' && !q.on) || S.items.some((q) => q.tag === 'giant' && !q.done && !q.p.ok.gate);
  function gateOptions(p) {
    // שער אחד נכון (פנוי ובגודל מתאים), אחד תפוס, ואחד בגודל לא מתאים / חניון מטען
    const good = p.stand, all = L.stands, wide = p.info.cls === 'E', out = [{ s: good, good: true }];
    const busy = all.filter((s) => s !== good && !s.cargo && !atc.standFree(s) && s.types.includes(p.type));
    const bad = wide ? all.filter((s) => s !== good && !s.cargo && !s.types.includes(p.type)) : all.filter((s) => s !== good && s.cargo);
    const pick = (a) => a[Math.floor(rng() * a.length)];
    if (busy.length) out.push({ s: pick(busy), why: 'תפוס' });
    if (bad.length) out.push({ s: pick(bad), why: wide ? 'צר מדי למטוס רחב' : 'של מטוסי המטען' });
    if (RICH) { const alt = all.filter((s) => fits(p, s)); if (alt.length) out.push({ s: pick(alt), good: true, alt: true }); }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out.map((o) => ({ id: 'gate', label: o.s.name, s: o.s, good: !!o.good, alt: !!o.alt, why: o.why }));
  }
  /** כמה שניות עד שמטוס חונה צפוי לצאת */
  const leaveIn = (p) => (ground && ground.readyIn ? ground.readyIn(p) : Math.max(0, 400 - p.t));
  const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  // מאיפה מביאים מכלית: מהמטוס שיש לו הכי הרבה זמן. שתיים אחרות — של מי שכבר עומד לצאת
  function fuelOptions(it) {
    const c = atc.live().filter((q) => q !== it.tp && q.phase === 'parked' && q.stand && !q.stand.ga && !q.atc).map((q) => ({ q, left: leaveIn(q) })).sort((a, b) => b.left - a.left);
    const best = c[0], rest = c.slice(1).filter((x) => best.left - x.left > 30);
    const out = best ? [{ ...best, good: true }] : [];
    for (let k = 0; k < 2 && rest.length; k++) out.push(rest.splice(Math.floor(rng() * rest.length), 1)[0]);
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out.map((o) => ({ id: 'fuel', label: `${o.q.stand.name} · ${o.left > 5 ? 'יוצא בעוד ' + mmss(o.left) : 'יוצא עכשיו'}`, s: o.q.stand, good: !!o.good, why: 'המטוס שם כבר עומד לצאת' }));
  }
  const WAIT = { id: 'wait', label: 'המתן' }, FOLLOW = { id: 'follow', label: 'רכב ״עקוב אחריי״' };
  function setReq(it, req) {
    it.req = req; it.reqT = S.t; it.hold = 0; it.sel = 0; it.safeT = 0; it.waited = false;
    it.opts = req === 'land' ? [{ id: 'land', label: 'אישור נחיתה' }, { id: 'slow', label: 'האט' }, { id: 'around', label: 'סיבוב נוסף' }]
      : req === 'takeoff' ? [{ id: 'takeoff', label: 'עלה למסלול והמרא' }, WAIT]
        : req === 'push' ? [{ id: 'push', label: 'אישור דחיפה' }, WAIT]
          : req === 'taxi' ? [{ id: 'taxi', label: 'הסעה לקו ההמתנה' }, WAIT]
            : req === 'gate' ? [...(it.guest && !it.follow ? [FOLLOW] : []), ...gateOptions(it.p), WAIT]
              : req === 'truck' ? [{ id: 'truck', label: 'פנה את המסלול' }]
                : req === 'stop' ? [{ id: 'stop', label: 'עצור את הרחבה' }, { id: 'go', label: 'להמשיך כרגיל' }]
                  : req === 'sweep' ? [{ id: 'sweep', label: 'שלח רכב פינוי' }]
                    : req === 'resume' ? [{ id: 'resume', label: 'פתח את הרחבה' }]
                      : req === 'fuel' ? [...fuelOptions(it), { id: 'fix', label: 'לחכות לתיקון' }] : [];
  }
  function wants(it) {
    const p = it.p;
    if (it.kind === 'truck') return S.truck && S.truck.on && !S.truck.told ? 'truck' : null;
    if (it.kind === 'debris') { const d = S.debris; return !S.stop && d.on ? 'stop' : d.on ? (d.told ? null : 'sweep') : S.stop ? 'resume' : null; }
    if (it.kind === 'fuel') return it.sent == null ? 'fuel' : null;
    if (it.kind === 'arr') {
      if (p.phase === 'approach' && !p.ok.land) return 'land';
      if (p.phase === 'gatewait' && !p.ok.gate) return 'gate';
      return null;
    }
    if (p.phase === 'parked') return !p.ok.push && !it.dry && (it.ready || (it.ready = atc.pushReady(p) || S.t - it.born > 26)) ? 'push' : null;
    if (p.phase === 'start' && !p.ok.taxi && p.t > 5) return 'taxi';
    // הראשון בתור לקו ההמתנה
    if ((p.phase === 'hold' || (p.phase === 'taxi_out' && p.nx < T.x0 + 45)) && !p.ok.takeoff && !atc.live().some((q) => q !== p && (q.phase === 'hold' || q.phase === 'taxi_out') && q.nx + (T.z - q.nz) < p.nx + (T.z - p.nz) - 8)) return 'takeoff';
    return null;
  }
  const LABEL = { land: 'מבקש אישור נחיתה', gate: 'פינה את המסלול — לאיזה שער?', push: 'מוכן לדחיפה מהשער', taxi: 'מבקש להסיע למסלול', takeoff: 'על קו ההמתנה, מוכן להמראה', truck: 'רכב תחזוקה עומד על המסלול!', stop: 'משהו נפל על המסלול!', sweep: 'הרחבה עצורה. צריך לפנות את המסלול', resume: 'המסלול נקי — אפשר לפתוח', fuel: 'המכלית התקלקלה בדרך אליו — מאיפה מביאים אחרת?' };
  const PH = { approach: 'בגישה — אושר לנחות', flare: 'נוגע במסלול', rollout: 'בולם על המסלול', taxi_in: 'בדרך לשער', undock: 'השרוול נסוג', pushback: 'נדחף לאחור', start: 'מניע מנועים', taxi_out: 'בדרך לקו ההמתנה', hold: 'על קו ההמתנה', lineup: 'עולה למסלול', roll: 'מאיץ', rotate: 'ממריא', climb: 'באוויר', docking: 'בשער', parked: 'הגורר מתחבר', gatewait: 'ממתין' };
  function status(it) {
    if (it.kind === 'truck') return S.truck.told ? 'מפנה את המסלול…' : LABEL.truck;
    if (it.req) return it.req === 'gate' && it.guest && !it.follow ? 'לא מכיר את השדה — צריך ״עקוב אחריי״' : LABEL[it.req];
    if (it.kind === 'debris') return S.debris.on ? 'רכב הפינוי בדרך' : 'המסלול נקי';
    if (it.kind === 'fuel') return 'מכלית אחרת בדרך';
    if (it.dry) return 'מחכה למכלית';
    if (it.p.around) return 'בסיבוב נוסף';
    return PH[it.p.phase] || '';
  }

  // ---------- ההוראה ----------
  function command(it, opt) {
    if (!it || !it.req || !opt) return false;
    const p = it.p, j = judge(it);
    if (opt.id === 'truck') { S.truck.told = true; if (onTruck) onTruck(); it.req = null; S.good++; note(true, cfg.ok, 'הרכב מפנה את המסלול', it); return true; }
    if (opt.id === 'stop') { stopApron(true); it.req = null; S.good++; note(true, cfg.ok, 'הרחבה עצורה — אף מטוס לא זז', it); return true; }
    if (opt.id === 'go') { S.wrong++; opt.off = true; it.hold = 2; note(false, -cfg.wrong, 'כשיש משהו על המסלול — קודם עוצרים', it); return true; }
    if (opt.id === 'sweep') { S.debris.told = true; it.req = null; S.good++; note(true, cfg.ok, 'רכב הפינוי יוצא למסלול', it); ev('sweep', S.debris); return true; }
    if (opt.id === 'resume') { stopApron(false); it.req = null; S.good++; note(true, cfg.ok, 'הרחבה פתוחה — ממשיכים', it); return true; }
    if (opt.id === 'follow') { it.follow = true; it.opts = it.opts.filter((o) => o !== opt); it.sel = 0; S.good++; note(true, cfg.ok, `רכב ״עקוב אחריי״ מחכה ל-${it.name}. ועכשיו — לאן?`, it); ev('follow', it); return true; }
    if (opt.id === 'fuel' || opt.id === 'fix') {
      if (opt.id === 'fuel' && !opt.good) { S.wrong++; opt.off = true; it.hold = 2; note(false, -cfg.wrong, `${opt.s.name}: ${opt.why}. צריך מכלית של מי שיוצא מאוחר`, it); return true; }
      it.sent = S.t; it.req = null; const fix = opt.id === 'fix';
      it.need = fix ? 75 : 14 + Math.abs(opt.s.x - it.tp.stand.x) / 9; it.dep.due += Math.min(20, S.t - it.reqT) + Math.min(45, it.need);
      S.extra.set(it.tp.id, { key: 'fuel', state: 'way' });
      if (fix) { S.svcLate = (S.svcLate || 0) + 1; note(true, 0, `המכונאי מתקן את המכלית — ${it.tpName} יחכה`, it); } else { S.good++; note(true, cfg.ok, `המכלית מ${opt.s.name} נוסעת אל ${it.tpName}`, it); if (ground && ground.priority) { try { ground.priority(it.tp.stand.id, 'fuel'); } catch { /* */ } } }
      ev('tanker', { it, from: fix ? null : opt.s, to: it.tp.stand, sec: it.need }); return true;
    }
    if (opt.id === 'wait') {
      if (!j.ok) { if (!it.waited) { it.waited = true; note(true, cfg.wait, `${it.name} ממתין — ${j.why}`, it); } } else note(true, 0, `${it.name} ממתין. אפשר היה לאשר`, it);
      it.hold = 7; return true;
    }
    if (opt.id === 'slow') {
      if (p.slow) { note(true, 0, `${it.name} כבר מאט`, it); return true; }
      atc.clear(p, 'slow'); const need = j.gap != null || (gapAhead(p) != null && gapAhead(p) < GAP + 8);
      note(true, need ? cfg.wait : 0, need ? `${it.name} מאט — הרווח גדל` : `${it.name} מאט`, it); it.hold = 3; return true;
    }
    if (opt.id === 'around') {
      const doctor = S.items.find((q) => q.tag === 'doctor' && q.p !== p && q.p.phase === 'approach' && !q.p.landed && eta(q.p) > eta(p) && eta(q.p) - eta(p) < 60);
      atc.clear(p, 'around'); it.req = null; if (doctor || !j.ok) it.due += 150;   // סיבוב מוצדק לא נחשב לאיחור
      if (doctor) { S.good++; note(true, cfg.ok, `${it.name} מפנה את התור למטוס עם הנוסע שצריך רופא`, it); }
      else if (!j.ok) note(true, cfg.wait, `${it.name} בסיבוב נוסף — ${j.why}`, it);
      else { S.wrong++; note(false, -cfg.wrong, `${it.name} נשלח לסיבוב מיותר`, it); }
      return true;
    }
    if (opt.id === 'land') {
      if (!j.ok) { nearMiss(`${it.name} — ${j.why}. המפקח עצר את האישור`, it); it.hold = 4; return true; }
      const doc = S.items.find((q) => q.tag === 'doctor' && q.p !== p && !q.done && q.p.phase === 'approach' && eta(q.p) > eta(p) && eta(q.p) - eta(p) < GAP);
      if (doc) { S.wrong++; note(false, -cfg.wrong, `${doc.name} ביקש עדיפות — רופא מחכה לנוסע שלו`, it); it.hold = 3; if (it.warned) { atc.clear(p, 'land'); it.req = null; } it.warned = true; return true; }
      atc.clear(p, 'land'); it.req = null; S.good++; note(true, cfg.ok, `${it.name} — אישור נחיתה`, it); return true;
    }
    if (opt.id === 'gate') {
      if (!opt.good) { S.wrong++; note(false, -cfg.wrong, `${opt.s.name} ${opt.why} — צריך שער אחר`, it); opt.off = true; it.hold = 2; return true; }
      if (RICH && it.guest && !it.follow && !it.warned) { it.warned = true; S.wrong++; it.hold = 2; note(false, -cfg.wrong, `${it.name} לא מכיר את השדה — קודם רכב ״עקוב אחריי״`, it); return true; }
      const a = judgeAxisIn(p, opt.s), first = p.stand;
      if (!a.ok) { nearMiss(`שני מטוסים על אותו ציר — ${a.why}`, it); it.hold = 4; return true; }
      if (!atc.clear(p, 'gate', opt.s)) { opt.off = true; it.hold = 2; note(true, 0, `${opt.s.name} בדיוק נתפס — צריך עמדה אחרת`, it); return true; }
      const saved = opt.alt && !judgeAxisIn(p, first).ok;
      it.req = null; S.good++; note(true, cfg.ok + (saved ? cfg.wait : 0), opt.alt ? `${it.name} עובר ל${opt.s.name}${saved ? ' — ולא מחכה' : ''}` : `${it.name} — הסעה ל${opt.s.name}`, it); ev('gate', it); return true;
    }
    if (!j.ok) { nearMiss(`${it.name} — ${j.why}`, it); it.hold = 4; return true; }
    atc.clear(p, opt.id); it.req = null; S.good++;
    note(true, cfg.ok, `${it.name} — ${opt.id === 'push' ? 'אישור דחיפה' : opt.id === 'taxi' ? 'הסעה לקו ההמתנה' : 'מותר להמריא'}`, it);
    return true;
  }

  // ---------- הרחבה: עצירה ופתיחה, גם ביוזמת השחקן ----------
  function stopApron(on) { S.stop = on; if (atc.freeze) { try { atc.freeze(on); } catch { /* */ } } ev('stop', on); }
  function toggleStop() {
    if (!S.stop) { const it = S.items.find((q) => q.req === 'stop'); if (it) return command(it, it.opts[0]); stopApron(true); note(true, 0, 'הרחבה עצורה — דחיפות, הסעות והמראות מחכות', null); return true; }
    const it = S.items.find((q) => q.kind === 'debris' && !q.done);
    if (S.debris && S.debris.on) { S.wrong++; note(false, -cfg.wrong, 'עוד לא פותחים — המסלול לא נקי', it); return false; }
    if (it && it.req === 'resume') return command(it, it.opts[0]);
    stopApron(false); note(true, 0, 'הרחבה פתוחה', null); return true;
  }
  /** לנוחת שמחכה לשער: עמדה אחרת, בלחיצה עליה במכ״ם או בלוח */
  function moveTo(it, s) {
    if (!it || it.req !== 'gate' || !s) return false;
    let k = it.opts.findIndex((o) => o.s === s);
    if (k < 0) {
      const ok = fits(it.p, s), o = { id: 'gate', label: s.name, s, good: ok, alt: true, why: ok ? '' : !atc.standFree(s) ? 'תפוס' : s.cls === 'E' && s.types.includes(it.p.type) ? 'שמור למטוס הענק' : 'לא מתאים למטוס הזה' };
      k = it.opts.length - 1; it.opts.splice(k, 0, o);
    }
    it.sel = k; return true;
  }
  function spawn(q) {
    if (q.kind === 'say') { ev('say', q.arg); return true; }
    if (q.kind === 'debris') {
      for (const o of atc.live()) if (occupies(o) || ((o.phase === 'approach' || o.phase === 'flare') && eta(o) < 25)) return false;   // רק כשהמסלול ריק
      const x = (RW.tdz + RW.x1) / 2 - 60, p = { id: 'OB', phase: 'debris', info: { cls: 'C' }, ok: {}, x, z: RW.z, y: 3, nx: x, nz: RW.z };
      S.debris = { on: true, told: false, x, z: RW.z, t: S.t }; atc.block(true); const it = add(p, { kind: 'debris', name: 'המסלול', air: 'ארגז שנפל', city: '' }); ev('debris', it); return true;
    }
    if (q.kind === 'truck') { S.truck = { on: true, told: false, t: S.t }; atc.block(true); add({ id: 'TR', phase: 'truck', info: { cls: 'C' }, ok: {} }, { kind: 'truck', name: 'רכב תחזוקה', air: '', city: '' }); return true; }
    if (q.kind === 'arr') {
      const order = rng() < 0.5 ? ['AC-NB-01', 'AC-TP-01', 'AC-RJ-01', WIDE] : ['AC-RJ-01', 'AC-NB-01', 'AC-TP-01', WIDE];
      // r9-planes: גם הדגמים החדשים — הענק עם הכנף המתקפלת (אחד בשדה) ברחבים, וצר־הגוף הקטן
      if (rng() < 0.45) order.unshift(WIDE); const n = script.indexOf(q), has = (t) => atc.live().some((o) => o.type === t && o.phase !== 'gone');
      if (n % 3 === 1 && !has(GIANT)) order.unshift(GIANT); else if (n % 3 === 2) order.unshift(SMALL);
      if (q.tag === 'giant') order.splice(0, order.length, GIANT, 'AC-LG-01', 'AC-XW-01', WIDE); else if (RICH && giantNext()) order.splice(0, order.length, ...(rng() < 0.5 ? ['AC-RJ-01', SMALL, 'AC-TP-01'] : [SMALL, 'AC-TP-01', 'AC-RJ-01']));
      for (const type of order) {
        if (!atc.freeStands(type).length) continue;
        const p = atc.arrive(type, 1000); if (!p) continue;
        // המרחק לפי הזמן עד הנגיעה שבתסריט
        let d = q.arg * (p.info.vapp + 3); // לא על מטוס שכבר בגישה
        for (let k = 0; k < 5; k++) for (const o of atc.live()) if (o !== p && o.phase === 'approach' && Math.abs(atc.tdz - o.x - d) < 1200) d = atc.tdz - o.x + 1250;
        p.x = atc.tdz - d; p.y += (d - 1000) * Math.tan(Math.PI / 60); p.px = p.x; p.nx = p.x + p.info.mainZ;
        add(p, { kind: 'arr', tag: q.tag, born: S.t, guest: q.tag === 'guest', due: S.t + d / (p.info.vapp + 3) + 50 });
        return true;
      }
      return false;
    }
    const p = atc.depart(q.arg === 'axis2' ? 'gate' : q.arg); // (באמצע המשמרת אין מעבר חבוי — מתחילים מהשער)
    if (!p) return false;
    const it = add(p, { kind: 'dep', born: S.t, due: 0 });
    // שעת ההמראה: הזמן מהשער עד האוויר, ולא לפני התור של מי שלפניו על המסלול
    it.due = lastDue = q.arg === 'hold' ? S.t + 130 : Math.max(S.t + (v.depDue || cfg.depDue || 310), lastDue + 100);
    if (q.tag === 'tanker' && p.stand) {
      it.dry = true; S.extra.set(p.id, { key: 'fuel', state: 'wait' });
      const x = L.terminal.x0 - 46, z = T.z - T.w / 2 - 14, f = { id: 'FT', phase: 'fuel', info: { cls: 'C' }, ok: {}, x, z, y: 3, nx: x, nz: z };
      const k = add(f, { kind: 'fuel', name: 'המכלית', air: 'בדרך אל ' + it.name, city: '', tp: p, tpName: it.name, dep: it }); ev('broken', k);
    }
    return true;
  }
  // שעת היעד: נחיתה — כשהגלגלים נוגעים; המראה — כשהמטוס באוויר. כשהמסלול חסום, השעון עומד לכולם
  function clock(it, dt) {
    if (it.due == null || it.scored) return;
    if ((S.debris && S.debris.on) || (S.truck && S.truck.on)) it.due += dt;
    const ph = it.p.phase, there = it.kind === 'arr' ? ph === 'rollout' || ph === 'taxi_in' || ph === 'gatewait' : !it.p.around && (ph === 'climb' || ph === 'gone');
    if (!there) return;
    it.scored = true; it.doneAt = S.t; it.onTime = S.t <= it.due; S.flights++; if (it.onTime) S.onTime++;
  }
  /** מה בקר טוב היה בוחר עכשיו: המספר של ההוראה, או ‎-1 — עוד רגע. (הסימון "מומלץ" במשמרת הראשונה, והבדיקות) */
  function advise(it) {
    const o = it.opts, p = it.p; if (!it.req || !o.length) return -1;
    if (it.req === 'land') {
      const j = judgeLand(p), doc = S.items.find((q) => q.tag === 'doctor' && q.p !== p && !q.done && q.p.phase === 'approach' && eta(q.p) > eta(p) && eta(q.p) - eta(p) < GAP);
      return doc ? 2 : j.ok ? 0 : j.gap != null && !p.slow ? 1 : eta(p) < 20 ? 2 : -1;
    }
    if (it.req === 'gate') { const f = o.findIndex((q) => q.id === 'follow'); if (f >= 0) return f; const k = o.findIndex((q) => q.good && !q.off && !q.alt && judgeAxisIn(p, q.s).ok), a = k >= 0 ? k : o.findIndex((q) => q.good && !q.off && judgeAxisIn(p, q.s).ok); return a >= 0 ? a : o.length - 1; }
    if (it.req === 'fuel') { const k = o.findIndex((q) => q.good); return k >= 0 ? k : o.length - 1; }
    if (it.req === 'resume') return judge(it).ok ? 0 : -1;
    return judge(it).ok || o.length < 2 || SPOT.has(it.kind) ? 0 : o.length - 1;
  }
  /** הסיכום: טיסות בזמן, שירותים בזמן, "כמעט אירוע" — וכוכבים */
  function report() {
    const t = board ? board.tally() : { ok: 0, all: 0 }, all = t.all + (S.svcLate || 0), a = S.flights ? S.onTime / S.flights : 0, b = all ? t.ok / all : 1;
    return { flights: S.flights, onTime: S.onTime, svcOk: t.ok, svcAll: all, near: S.near, wrong: S.wrong, miss: S.miss, good: S.good, money: S.money, stars: !S.near && a >= 0.85 && b >= 0.75 && S.miss < 2 ? 3 : S.near < 2 && a >= 0.6 ? 2 : 1 };
  }
  function step(dt) {
    S.t += dt;
    for (const q of script) if (!q.on && S.t >= q.at) if (spawn(q) || S.t > q.at + (RICH ? 110 : 40)) q.on = true; // אין עמדה / מטוס פנוי עכשיו — מנסים שוב
    let open = 0;
    for (const it of S.items) {
      if (it.done) continue;
      open++;
      if (RICH) clock(it, dt);
      const w = wants(it);
      if (w !== it.req) { if (w) setReq(it, w); else it.req = null; }
      if (it.hold > 0) it.hold -= dt;
      const p = it.p;
      if (it.req) {
        const j = judge(it); it.safe = j.ok; it.why = j.why;
        it.safeT = j.ok && it.hold <= 0 ? it.safeT + dt : 0;
        if (it.req === 'stop' && S.t - it.reqT > cfg.idle) { S.miss++; it.hold = 0; note(false, -cfg.miss, 'מנהל השדה עצר את הרחבה במקומך', it); stopApron(true); it.req = null; }
        else if (SPOT.has(it.kind) && it.kind !== 'truck') { if (it.safeT > cfg.idle * 1.6) { S.miss++; note(false, -cfg.miss, `${it.name}: ${it.req === 'fuel' ? 'המכונאי התחיל לתקן לבד' : 'מנהל השדה החליט במקומך'}`, it); const o = it.opts[it.req === 'fuel' ? it.opts.length - 1 : 0]; command(it, o); } }
        else if (it.req === 'land') {
          if (eta(p) < 11) { S.miss++; note(false, -cfg.miss, `${it.name} לא קיבל תשובה — עושה סיבוב נוסף`, it); atc.clear(p, 'around'); it.req = null; }
        } else if (it.kind !== 'truck' && it.safeT > cfg.idle) {
          S.miss++; note(false, -cfg.miss, `${it.name} חיכה יותר מדי — המפקח אישר במקומך`, it);
          atc.clear(p, it.req, it.req === 'gate' ? p.stand : undefined); it.req = null;
        }
      }
      if (it.kind === 'arr' && p.ok.gate && p.phase !== 'gatewait') it.done = true;
      if (it.kind === 'dep' && (p.phase === 'climb' || p.phase === 'gone')) it.done = true;
      if (it.kind === 'truck' && !S.truck.on) it.done = true;
      if (it.kind === 'debris' && !S.debris.on && !S.stop) it.done = true;
      if (it.kind === 'fuel' && it.sent != null && S.t - it.sent > it.need) { it.done = true; it.dep.dry = false; it.dep.born = S.t - 26; S.extra.set(it.tp.id, { key: 'fuel', state: 'done' }); note(true, 0, `${it.tpName} תודלק — אפשר לדחוף`, it); ev('fuelled', it); }
    }
    if (!open && script.every((q) => q.on)) S.done = true;
  }
  return {
    S, step, command, judge, status, eta, GAP, total, advise, report, toggleStop, moveTo, rich: RICH,
    spot: (it) => SPOT.has(it.kind),
    swept() { if (!S.debris) return; S.debris.on = false; atc.block(!!(S.truck && S.truck.on)); ev('swept'); },
    active: () => S.items.filter((it) => !it.done),
    truckClear() { if (S.truck) S.truck.on = false; atc.block(!!(S.debris && S.debris.on)); },
    flightsDone: () => S.items.filter((it) => it.done && !SPOT.has(it.kind)).length,
  };
}
