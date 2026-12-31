// מגדל הפיקוח — הכללים והמשמרת (בלי ציור): אילו מטוסים מגיעים, מה כל אחד מבקש, מה בטוח לאשר, והניקוד.
// המטוסים אמיתיים: הסימולציה של השדה (traffic/airport/ops.js → atc). כאן רק נותנים להם אישורים.
// מהמשחק הקודם (051_F1_p190 G77_TV): כל בקשה היא כרטיס; אישור כשבטוח, "המתן" כשלא; אישור מוקדם — קנס; בלי תשובה — המפקח מאשר במקומך.
// בקשות: land (גישה) · gate (פינה את המסלול) · push (בשער) · taxi (על הציר) · takeoff (קו ההמתנה) · truck (רכב על המסלול).

const ON_RWY = new Set(['rollout', 'lineup', 'roll', 'rotate']);
const AXIS = new Set(['pushback', 'start', 'taxi_out', 'taxi_in']);
const WIDE = 'AC-MW-01', GIANT = 'AC-LG-01', QUAD = 'AC-QJ-01';

export function createShift({ atc, cfg, v, rng, say, onTruck }) {
  const L = atc.layout, T = L.taxi, RW = L.runway, GAP = v.fog ? cfg.gapFog : cfg.gap, DEP = v.fog ? cfg.depFog : cfg.dep;
  const S = { t: 0, items: [], good: 0, near: 0, wrong: 0, miss: 0, money: 0, log: [], truck: null, done: false, flash: null };
  const script = v.script.map((q) => ({ kind: q[0], at: q[1], arg: q[2], tag: q[3] || null, on: false }));
  const total = script.filter((q) => q.kind !== 'truck').length;
  let serial = 0;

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
  function judgeLand(p) {
    if (S.truck && S.truck.on) return { ok: false, why: 'רכב על המסלול' };
    const g = gapAhead(p), e = eta(p);
    if (g != null && g < GAP) return { ok: false, why: `רווח ${Math.round(g)} ש׳ — צריך ${GAP}`, gap: g };
    for (const q of atc.live()) { if (q === p) continue; const o = occupies(q); if (o && o > e - 4) return { ok: false, why: q.phase === 'gatewait' ? `${nameOf(q)} חוסם את היציאה` : `${nameOf(q)} על המסלול` }; }
    return { ok: true, why: g != null ? `רווח ${Math.round(g)} ש׳` : 'המסלול פנוי' };
  }
  function judgeTakeoff(p) {
    if (S.truck && S.truck.on) return { ok: false, why: 'רכב על המסלול' };
    for (const q of atc.live()) {
      if (q === p) continue;
      if (q.phase === 'approach' || q.phase === 'flare') { if (eta(q) < DEP) return { ok: false, why: `נוחת בעוד ${Math.round(eta(q))} ש׳ — צריך ${DEP}` }; }
      else if (occupies(q) > 5) return { ok: false, why: `${nameOf(q)} על המסלול` };
    }
    return { ok: true, why: 'המסלול פנוי' };
  }
  // הציר היחיד: כולם נוסעים בו מערבה. מאחורי מטוס שנדחף אסור שיעבור מישהו מהמזרח
  function judgePush(p) {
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
  const judge = (it) => {
    const p = it.p;
    if (it.req === 'land') return judgeLand(p);
    if (it.req === 'takeoff') return judgeTakeoff(p);
    if (it.req === 'push') return judgePush(p);
    if (it.req === 'taxi') return judgeTaxi(p);
    if (it.req === 'gate') return judgeAxisIn(p, p.stand);
    return { ok: true, why: '' };
  };

  // ---------- הבקשות ----------
  function gateOptions(p) {
    // שער אחד נכון (פנוי ובגודל מתאים), אחד תפוס, ואחד בגודל לא מתאים / חניון מטען
    const good = p.stand, all = L.stands, wide = p.info.cls === 'E', out = [{ s: good, good: true }];
    const busy = all.filter((s) => s !== good && !s.cargo && !atc.standFree(s) && s.types.includes(p.type));
    const bad = wide ? all.filter((s) => s !== good && !s.cargo && !s.types.includes(p.type)) : all.filter((s) => s !== good && s.cargo);
    const pick = (a) => a[Math.floor(rng() * a.length)];
    if (busy.length) out.push({ s: pick(busy), why: 'תפוס' });
    if (bad.length) out.push({ s: pick(bad), why: wide ? 'צר מדי למטוס רחב' : 'של מטוסי המטען' });
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out.map((o) => ({ id: 'gate', label: o.s.name, s: o.s, good: !!o.good, why: o.why }));
  }
  const WAIT = { id: 'wait', label: 'המתן' };
  function setReq(it, req) {
    it.req = req; it.reqT = S.t; it.hold = 0; it.sel = 0; it.safeT = 0; it.waited = false;
    it.opts = req === 'land' ? [{ id: 'land', label: 'אישור נחיתה' }, { id: 'slow', label: 'האט' }, { id: 'around', label: 'סיבוב נוסף' }]
      : req === 'takeoff' ? [{ id: 'takeoff', label: 'עלה למסלול והמרא' }, WAIT]
        : req === 'push' ? [{ id: 'push', label: 'אישור דחיפה' }, WAIT]
          : req === 'taxi' ? [{ id: 'taxi', label: 'הסעה לקו ההמתנה' }, WAIT]
            : req === 'gate' ? [...gateOptions(it.p), WAIT]
              : req === 'truck' ? [{ id: 'truck', label: 'פנה את המסלול' }] : [];
  }
  function wants(it) {
    const p = it.p;
    if (it.kind === 'truck') return S.truck && S.truck.on && !S.truck.told ? 'truck' : null;
    if (it.kind === 'arr') {
      if (p.phase === 'approach' && !p.ok.land) return 'land';
      if (p.phase === 'gatewait' && !p.ok.gate) return 'gate';
      return null;
    }
    if (p.phase === 'parked') return !p.ok.push && (it.ready || (it.ready = atc.pushReady(p) || S.t - it.born > 26)) ? 'push' : null;
    if (p.phase === 'start' && !p.ok.taxi && p.t > 5) return 'taxi';
    // הראשון בתור לקו ההמתנה
    if ((p.phase === 'hold' || (p.phase === 'taxi_out' && p.nx < T.x0 + 45)) && !p.ok.takeoff && !atc.live().some((q) => q !== p && (q.phase === 'hold' || q.phase === 'taxi_out') && q.nx + (T.z - q.nz) < p.nx + (T.z - p.nz) - 8)) return 'takeoff';
    return null;
  }
  const LABEL = { land: 'מבקש אישור נחיתה', gate: 'פינה את המסלול — לאיזה שער?', push: 'מוכן לדחיפה מהשער', taxi: 'מבקש להסיע למסלול', takeoff: 'על קו ההמתנה, מוכן להמראה', truck: 'רכב תחזוקה עומד על המסלול!' };
  const PH = { approach: 'בגישה — אושר לנחות', flare: 'נוגע במסלול', rollout: 'בולם על המסלול', taxi_in: 'בדרך לשער', undock: 'השרוול נסוג', pushback: 'נדחף לאחור', start: 'מניע מנועים', taxi_out: 'בדרך לקו ההמתנה', hold: 'על קו ההמתנה', lineup: 'עולה למסלול', roll: 'מאיץ', rotate: 'ממריא', climb: 'באוויר', docking: 'בשער', parked: 'הגורר מתחבר', gatewait: 'ממתין' };
  function status(it) {
    if (it.kind === 'truck') return S.truck.told ? 'מפנה את המסלול…' : LABEL.truck;
    if (it.req) return LABEL[it.req];
    if (it.p.around) return 'בסיבוב נוסף';
    return PH[it.p.phase] || '';
  }

  // ---------- ההוראה ----------
  function command(it, opt) {
    if (!it || !it.req || !opt) return false;
    const p = it.p, j = judge(it);
    if (opt.id === 'truck') { S.truck.told = true; if (onTruck) onTruck(); it.req = null; S.good++; note(true, cfg.ok, 'הרכב מפנה את המסלול', it); return true; }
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
      atc.clear(p, 'around'); it.req = null;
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
      if (!j.ok) { nearMiss(`שני מטוסים על אותו ציר — ${j.why}`, it); it.hold = 4; return true; }
      atc.clear(p, 'gate', opt.s); it.req = null; S.good++; note(true, cfg.ok, `${it.name} — הסעה ל${opt.s.name}`, it); return true;
    }
    if (!j.ok) { nearMiss(`${it.name} — ${j.why}`, it); it.hold = 4; return true; }
    atc.clear(p, opt.id); it.req = null; S.good++;
    note(true, cfg.ok, `${it.name} — ${opt.id === 'push' ? 'אישור דחיפה' : opt.id === 'taxi' ? 'הסעה לקו ההמתנה' : 'מותר להמריא'}`, it);
    return true;
  }

  // ---------- צעד ----------
  function spawn(q) {
    if (q.kind === 'truck') { S.truck = { on: true, told: false, t: S.t }; atc.block(true); add({ id: 'TR', phase: 'truck', info: { cls: 'C' }, ok: {} }, { kind: 'truck', name: 'רכב תחזוקה', air: '', city: '' }); return true; }
    if (q.kind === 'arr') {
      const order = rng() < 0.5 ? ['AC-NB-01', 'AC-TP-01', 'AC-RJ-01', WIDE] : ['AC-RJ-01', 'AC-NB-01', 'AC-TP-01', WIDE];
      // r9-planes: גם הדגמים החדשים — הענק בשתי קומות (אחד בשדה) ברחבים, והאזורי עם ארבעת המנועים
      if (rng() < 0.45) order.unshift(WIDE); const n = script.indexOf(q), has = (t) => atc.live().some((o) => o.type === t && o.phase !== 'gone');
      if (n % 3 === 1 && !has(GIANT)) order.unshift(GIANT); else if (n % 3 === 2) order.unshift(QUAD);
      for (const type of order) {
        if (!atc.freeStands(type).length) continue;
        const p = atc.arrive(type, 1000); if (!p) continue;
        // המרחק לפי הזמן עד הנגיעה שבתסריט
        let d = q.arg * (p.info.vapp + 3); // לא על מטוס שכבר בגישה
        for (let k = 0; k < 5; k++) for (const o of atc.live()) if (o !== p && o.phase === 'approach' && Math.abs(atc.tdz - o.x - d) < 1200) d = atc.tdz - o.x + 1250;
        p.x = atc.tdz - d; p.y += (d - 1000) * Math.tan(Math.PI / 60); p.px = p.x; p.nx = p.x + p.info.mainZ;
        add(p, { kind: 'arr', tag: q.tag, born: S.t });
        return true;
      }
      return false;
    }
    const p = atc.depart(q.arg === 'axis2' ? 'gate' : q.arg); // (באמצע המשמרת אין מעבר חבוי — מתחילים מהשער)
    if (!p) return false;
    add(p, { kind: 'dep', born: S.t });
    return true;
  }
  function step(dt) {
    S.t += dt;
    for (const q of script) if (!q.on && S.t >= q.at) if (spawn(q) || S.t > q.at + 40) q.on = true; // אין עמדה / מטוס פנוי עכשיו — מנסים שוב
    let open = 0;
    for (const it of S.items) {
      if (it.done) continue;
      open++;
      const w = wants(it);
      if (w !== it.req) { if (w) setReq(it, w); else it.req = null; }
      if (it.hold > 0) it.hold -= dt;
      const p = it.p;
      if (it.req) {
        const j = judge(it); it.safe = j.ok; it.why = j.why;
        it.safeT = j.ok && it.hold <= 0 ? it.safeT + dt : 0;
        if (it.req === 'land') {
          if (eta(p) < 11) { S.miss++; note(false, -cfg.miss, `${it.name} לא קיבל תשובה — עושה סיבוב נוסף`, it); atc.clear(p, 'around'); it.req = null; }
        } else if (it.kind !== 'truck' && it.safeT > cfg.idle) {
          S.miss++; note(false, -cfg.miss, `${it.name} חיכה יותר מדי — המפקח אישר במקומך`, it);
          atc.clear(p, it.req, it.req === 'gate' ? p.stand : undefined); it.req = null;
        }
      }
      if (it.kind === 'arr' && p.ok.gate && p.phase !== 'gatewait') it.done = true;
      if (it.kind === 'dep' && (p.phase === 'climb' || p.phase === 'gone')) it.done = true;
      if (it.kind === 'truck' && !S.truck.on) it.done = true;
    }
    if (!open && script.every((q) => q.on)) S.done = true;
  }
  return {
    S, step, command, judge, status, eta, GAP, total,
    active: () => S.items.filter((it) => !it.done),
    truckClear() { if (S.truck) S.truck.on = false; atc.block(false); },
    flightsDone: () => S.items.filter((it) => it.done && it.kind !== 'truck').length,
  };
}
