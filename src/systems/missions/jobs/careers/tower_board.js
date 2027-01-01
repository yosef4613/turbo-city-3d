// לוח השדה של מגדל הפיקוח (קוד טהור, בלי ציור): שורה לכל עמדה תפוסה — הטיסה, שעת היציאה, וכל השירותים במצב אחד מארבעה
// (מחכה / בדרך / עובד / גמור). מה שמתעכב — למעלה. הספירה לניקוד: כמה שירותים נגמרו לפני השעה.
// המקור: ground.turn(plane.id) → { flight, stand, t, dwell, services: [{ key, he, t0, t1, state }] } (צ'אט 185). כל עוד הפונקציה לא קיימת —
// ground.snapshot().stands (מה גמור) ו-ground.debug().vehicles (מי בדרך ומי עובד), עם ready / readyIn. בלי שירותי קרקע — רק הטיסות.
// ועוד: הנקודות שמסתכלים עליהן מהתא (pointsOf) — מהפריסה שבנתונים, כך שאזור חדש בשדה מופיע לבד.

export const SVC_HE = { stairs: 'מדרגות', busIn: 'ירידה', busOut: 'עלייה', paxIn: 'ירידה', paxOut: 'עלייה', belt: 'מסוע', unload: 'פריקה', load: 'העמסה', fuel: 'דלק', cater: 'אוכל', water: 'מים', lav: 'שירותים', clean: 'ניקיון', loader: 'מטען', crew: 'צוות', gpu: 'חשמל', push: 'גורר' };
export const STATE_HE = { wait: 'מחכה', way: 'בדרך', work: 'עובד', done: 'גמור' };
const CALLED = new Set(['push', 'gpu']);   // הגורר בא רק כשקוראים לו, והחשמל נשאר עד היציאה — הם לא "מתעכבים"
const KEYS = ['stairs', 'busIn', 'unload', 'belt', 'cater', 'fuel', 'load', 'busOut', 'gpu'];
const AT = new Set(['parked', 'docking', 'undock']), COMING = new Set(['approach', 'flare', 'rollout', 'taxi_in', 'gatewait']);
const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** הסימן הקצר של עמדה: מספר השער, או אות ומספר */
export const tagOf = (s) => (s.gate ? String(s.gate) : s.remote ? 'ר' + (/\d+/.exec(s.name || s.id) || [''])[0] : s.cargo ? 'מ' + (/\d+/.exec(s.name || s.id) || [''])[0] : s.ga ? 'פ' + (/\d+/.exec(s.name || s.id) || [''])[0] : (/\d+/.exec(s.name || '') || [s.id])[0]);

export function createBoard({ atc, ground = null, over = null, allowGa = true }) {
  const seen = new Map();          // plane|key → נספר כבר
  const tally = { ok: 0, all: 0 };
  let first = true;
  const turnOf = (id) => { if (!ground || typeof ground.turn !== 'function') return null; try { const q = ground.turn(id); return q && Array.isArray(q.services) ? q : null; } catch { return null; } };
  const safe = (fn) => { try { return fn(); } catch { return null; } };

  /** שורות הלוח עכשיו. lite — בלי לספור */
  function rows() {
    const out = [], live = atc.live();
    let snap = null, cars = null;
    if (ground && typeof ground.turn !== 'function') {
      const q = safe(() => ground.snapshot()); snap = new Map(((q && q.stands) || []).map((x) => [x.plane, x]));
      const d = safe(() => ground.debug()); cars = new Map(); for (const c of (d && d.vehicles) || []) if (c.stand && c.name) cars.set(c.stand + '|' + c.name, c.state);
    }
    for (const p of live) {
      const s = p.stand; if (!s || (s.ga && !allowGa)) continue;
      const here = AT.has(p.phase), coming = COMING.has(p.phase); if (!here && !coming) continue;
      const f = safe(() => atc.flight(p)) || {}, tn = here ? turnOf(p.id) : null, sn = here && snap ? snap.get(p.id) : null;
      const ready = here ? !!(ground && ground.ready ? safe(() => ground.ready(p)) : p.t > 180) && p.phase !== 'docking' : false;
      const left = here ? (ground && ground.readyIn ? safe(() => ground.readyIn(p)) || 0 : Math.max(0, 180 - p.t)) : 0;
      let svc = [], late = 0;
      if (tn) {
        svc = tn.services.filter((q) => q.state).map((q) => { if (q.state !== 'done' && !CALLED.has(q.key) && q.t1 != null && tn.t > q.t1 + 10) late = Math.max(late, tn.t - q.t1); return { key: q.key, he: SVC_HE[q.key] || q.he || q.key, state: q.state, t1: q.t1 }; });
        if (tn.dwell && tn.t > tn.dwell + 10 && !ready && svc.some((q) => q.state !== 'done' && !CALLED.has(q.key))) late = Math.max(late, tn.t - tn.dwell);
      } else if (sn) {
        const done = new Set(sn.done || []), remote = !s.bridge;
        for (const key of KEYS) {
          const car = cars.get(s.id + '|' + key);
          const has = done.has(key) || car || (key === 'fuel' ? true : s.ga ? false : key === 'unload' || key === 'load' ? p.type !== 'AC-HC-01' : key === 'cater' ? !s.cargo : key === 'busIn' || key === 'busOut' || key === 'stairs' ? remote && !s.cargo : key === 'gpu' ? remote : false);
          if (!has) continue;
          svc.push({ key, he: SVC_HE[key], state: done.has(key) || (sn.ready && key !== 'gpu') ? 'done' : car === 'work' ? 'work' : car ? 'way' : 'wait' });
        }
      }
      const ov = over && over.get(p.id); if (ov) { const q = svc.find((x) => x.key === ov.key); if (q) q.state = ov.state; else svc.push({ key: ov.key, he: SVC_HE[ov.key], state: ov.state }); if (ov.state !== 'done') late = Math.max(late, 30); }
      if (f.st === 'late' && !(atc.on && atc.on()) && f.kind === 'dep' && here) late = Math.max(late, 20);
      out.push({ id: s.id, stand: s, tag: tagOf(s), name: s.name, plane: p.id, p, flight: f.flight || p.id, air: f.name || '', city: f.city || '', here, coming, ready: ready && !(ov && ov.state !== 'done'), left, late, time: Number.isFinite(f.t) ? hhmm(f.t) : '', svc, leaving: p.phase === 'undock' });
      if (here) count(p, tn, sn, left);
    }
    first = false;
    // מה שמתעכב — למעלה; אחריו מי שיוצא קודם; הנוחתים בסוף
    out.sort((a, b) => (b.late > 0) - (a.late > 0) || b.late - a.late || (b.here - a.here) || a.left - b.left || (a.tag < b.tag ? -1 : 1));
    return out;
  }
  // שירות שנגמר (מאז שעלינו לתא): לפני השעה או אחריה
  function count(p, tn, sn, left) {
    const mark = (key, ok) => { const k = p.id + '|' + key; if (seen.has(k)) return; seen.set(k, 1); if (!first) { tally.all++; if (ok) tally.ok++; } };
    if (tn) for (const q of tn.services) { if (q.state === 'done') mark(q.key, q.t1 == null || tn.t <= q.t1 + 15); } else if (sn) for (const key of sn.done || []) mark(key, left > 5 || sn.ready);
  }
  return { rows, tally: () => tally };
}

/** עדיפות לכלי: "קודם דלק לשער 4". null — עוד אין במערכת הקרקע פונקציה כזאת */
export const canPrio = (ground) => !!(ground && typeof ground.priority === 'function');
export function priority(ground, standId, key) { if (!canPrio(ground)) return null; try { return ground.priority(standId, key) !== false; } catch { return false; } }

// ---------- הנקודות ----------
/** מרכז של אזור בכל צורה שהפריסה מחזיקה אותו: {x, z} · {x0, x1, z0, z1} · {box} · {stands} · מערך (של נקודות או אזורים). null — אין */
export function centerOf(q) {
  if (!q) return null;
  if (Array.isArray(q)) {
    if (q.length >= 2 && Number.isFinite(q[0]) && Number.isFinite(q[1])) return { x: q[0], z: q[1] };
    let x = 0, z = 0, n = 0; for (const o of q) { const c = centerOf(o); if (c) { x += c.x; z += c.z; n++; } } return n ? { x: x / n, z: z / n } : null;
  }
  if (typeof q !== 'object') return null;
  if (Number.isFinite(q.x) && Number.isFinite(q.z)) return { x: q.x, z: q.z };
  if (Number.isFinite(q.x0) && Number.isFinite(q.x1) && Number.isFinite(q.z0) && Number.isFinite(q.z1)) return { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 };
  return centerOf(q.box) || centerOf(q.hall) || centerOf(q.stands) || centerOf(q.hangars) || null;
}
const wide = (q, d) => { const b = q && (q.box || q); return b && Number.isFinite(b.x0) && Number.isFinite(b.x1) ? Math.min(260, Math.max(60, (b.x1 - b.x0) * 0.6)) : d; };

/** הנקודות שעוברים ביניהן בלחיצה: [{ id, name, short, x, y, z, w (כמה מטרים רואים לרוחב), group, stand? }] */
/** כל העמדות שעל הרחבה: של הפריסה, ועוד הפרטיות — גם כשהן ברשימה משלהן (L.ga.stands) */
export const standsOf = (L) => { const more = (L.ga && L.ga.stands) || [], ids = new Set(L.stands.map((s) => s.id)); return [...L.stands, ...more.filter((s) => !ids.has(s.id))]; };
/** הנקודות שעוברים ביניהן — בסדר שבו Z ו-X עוברים */
export function pointsOf(L) {
  const out = [], R = L.runway, T = L.taxi, y = L.ground + 3, stands = standsOf(L);
  const push = (id, name, c, w, group, more = {}) => { if (c && Number.isFinite(c.x) && Number.isFinite(c.z)) out.push({ id, name, short: name, x: c.x, y, z: c.z, w, group, ...more }); };
  push('rwy', 'המסלול', { x: (R.tdz + R.x1) / 2, z: R.z }, 420, 'field');
  push('land', 'הנחיתה', { x: R.tdz, z: R.z }, 200, 'field');
  push('hold', 'קו ההמתנה', { x: T.x0, z: (T.z + R.z) / 2 }, 130, 'field');
  push('taxi', 'ציר ההסעה', { x: (T.x0 + T.x1) / 2 + 200, z: T.z }, 300, 'field');
  for (const s of stands) push('s:' + s.id, s.name, { x: s.x, z: s.zNose + (s.cls === 'E' || s.cls === 'F' ? 30 : 20) * (s.h ? Math.cos(s.h) : 1) }, s.cls === 'E' || s.cls === 'F' ? 92 : s.cls === 'A' ? 40 : 62, 'stands', { stand: s, short: tagOf(s) });
  const cargo = stands.filter((s) => s.cargo), ga = stands.filter((s) => s.ga), term = L.terminal;
  push('cargo', 'רחבת המטען', centerOf(L.cargo) || centerOf(cargo.map((s) => ({ x: s.x, z: s.zNose + 30 }))), wide(L.cargo, 190), 'area');
  push('hall', 'אולם המיון', centerOf(L.bagHall || L.baghall) || (term && { x: term.x0 + 8, z: term.zFace + 30 }), 60, 'area');   // הפתח אל הרחבה, מול הרכבות שיוצאות ממנו (הגג מסתיר את הקיר עצמו)
  const lots = Array.isArray(L.gse) ? L.gse : L.gse ? [L.gse] : [];
  if (lots.length) lots.forEach((q, i) => push('gse' + i, q.name || 'חניון הכלים' + (i ? ' ' + (i + 1) : ''), centerOf(q), wide(q, 70), 'area'));
  else if (term) push('gse0', 'חניון הכלים', { x: term.x0 - 20, z: term.zFace + 28 }, 66, 'area');
  push('ga', 'המטוסים הפרטיים', centerOf(L.ga && L.ga.stands) || centerOf(L.ga) || centerOf(ga.map((s) => ({ x: s.x, z: s.zNose + 10 }))), 170, 'area');
  push('park', 'חניון המטוסים', centerOf(L.park), 300, 'area');
  push('maint', 'התחזוקה', centerOf(L.maint), 200, 'area');
  return out;
}
