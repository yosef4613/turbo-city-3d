// משימות הצד והפעילויות: 5 העבודות (תבניות שחוזרות, data/story/side.json), 8 המירוצים (data/activities/races.json),
// 12 הצילומים, 10 הקפיצות (data/activities/stunts.json) ו-40 דפי היומן (data/activities/journal.json).
// עבודה / מירוץ / צילום → הגדרת משימה רגילה שהמנוע מריץ. קפיצות ודפים — פעילויות חופשיות (בלי "התחלה").
import { createJumpWatch } from './jump.js';
import { jumpNeed } from './steps.js';
import { heb } from './places.js';
import { createJournalHint, pageOpen } from './journal_hint.js';
import { towJob } from './jobs/tow.js';
import { ambulanceJob } from './jobs/ambulance.js';
import { groundJob } from './jobs/ground.js';
import { portJob } from './jobs/port.js';
import { createDelivery } from './jobs/delivery.js';
import { makeTaxiJob, tickTaxiLeavers } from './jobs/taxi.js';
import { photoStep } from './jobs/photo.js';
import { createGigs } from './jobs/gigs.js';
import { closedNow } from '../city/synagogue/rides.js';
import { palmStunt, palmRace } from './island.js';
import { northRally, rallyPrize, rallyDone } from './rally.js'; // r8-north
import { realStunt, flight, fromEdge, RAMPS } from '../../shared/ramps.js';
const JOB_ORDER = ['delivery', 'taxi', 'ambulance', 'tow', 'ground', 'port'];
const JOB_AFTER = { delivery: 'm05', taxi: 'm05', tow: 'm04', ambulance: 'm07', ground: 'm07', port: 'm16', photo: 'm05', races: 'm06' };

export function createSide(E, side, acts) {
  const jobs = (side && side.jobs) || {};
  const races = ((acts.races && acts.races.races) || []).map((r) => {
    const src = ((side && side.races) || []).find((x) => x.id === r.id) || {};
    return { ...src, ...r };
  });
  const stunts = ((acts.stunts && acts.stunts.stunts) || []).map((s) => {
    const src = ((side && side.stunts) || []).find((x) => x.id === s.id) || {};
    const st = realStunt({ ...src, ...s }); // המקום, המידות והמהירות — shared/ramps.js
    return { ...st, at: st.ramp };
  });
  // אי הדקל (r4-island): קפיצה ומסלול "סיבוב האי" — מוגדרים בקוד (island.js), בסוף הרשימות
  races.push(palmRace(), northRally());
  { const st = palmStunt(); stunts.push({ ...st, ramp: { ...st.ramp, real: true }, at: st.ramp }); }
  const journalSrc = (side && side.journal) || { pages: [] };
  const pages = ((acts.journal && acts.journal.pages) || []).map((p) => ({ ...(journalSrc.pages.find((x) => x.id === p.id) || {}), ...p }));
  const photos = (jobs.photo && jobs.photo.spots) || [];

  const S = {
    used: {}, // job → [variant ids]
    racesWon: {}, // id → best time
    photos: [], // done ids
    stunts: {}, // id → best score
    pages: [], // collected ids
    jobsDone: {}, // job → count
    rot: 0,
    jhint: null, // רמז שנקנה לדף: {id}
    jmap: false, // נקנתה המפה של כל הדפים
    jgo: null, // הדף שה-GPS מוביל אליו עכשיו
    dlv: {}, // עבודת המשלוחים (jobs/delivery.js): משימות מיוחדות לפי דרגה, מונה
    careers: {}, // קריירה → מה שהיא זוכרת (המשמרות והתואר במגדל הפיקוח)
    gigs: { done: [], told: [] }, // משימות הצד (jobs/gigs.js): אילו הושלמו, ועל אילו כבר הודיעו
  };
  const inst = new Map(); // job → def שהוצע (יציב עד שמסיימים)
  let stuntCand = null;
  const jumps = createJumpWatch(E);
  let stuntCool = 0;
  let pageTick = 0;
  // המשלוחים "כמו באמת" (jobs/delivery.js, data/jobs/delivery.json); בלי נתונים / בשגיאה — המשלוח הפשוט שלמטה
  let dlv = null;
  try { dlv = createDelivery(E, acts.delivery, jobs.delivery, () => S.dlv); } catch (e) { dlv = null; }
  // משימות צד על המשלוחים והמונית (jobs/gigs.js, data/jobs/gigs.json) — נפתחות לפי הדרגה
  let gigs = null;

  // הקריירות החדשות (jobs/careers — נטענות ב-missions/index.js): {list, make(J, career, used)}
  const CR = acts.careers || { list: [], make: () => null };
  const careerOf = (id) => CR.list.find((c) => c.id === id) || null;
  for (const c of CR.list) if (c.mem) c.mem(() => S.careers[c.id] || (S.careers[c.id] = {}));
  const unlocked = (feature, after) => !!E.api('economy').unlocked(feature) || (after && E.isDone(after));
  const jobUnlocked = (id) => {
    const j = jobs[id];
    { const c = careerOf(id); if (c) return unlocked('jobs:' + id, c.after); }
    if (id === 'races') return unlocked('jobs:races', JOB_AFTER.races);
    if (!j) return false;
    return unlocked(j.unlock || 'jobs:' + id, j.unlockAfter || JOB_AFTER[id]);
  };

  function pickVariant(job) {
    const list = (jobs[job] && jobs[job].variants) || [];
    if (!list.length) return null;
    const used = S.used[job] || (S.used[job] = []);
    const on = list.filter((v) => !v.off); // off — קריאה שיצאה משימוש (ההקלטה נשארת)
    let free = on.filter((v) => !used.includes(v.id));
    if (!free.length) { used.length = 0; free = on; }
    const v = free[Math.floor(E.rng().next() * free.length)];
    used.push(v.id);
    return v;
  }

  const poiName = (id) => { const p = E.api('world').poi(id); return p ? p.name : id; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // נקודה אקראית על כביש במרחק lo..hi מנקודה (random_street / random_roadside)
  function randomRoad(from, lo, hi, main) {
    const net = E.env().net;
    for (let k = 0; k < 40; k++) {
      const a = E.rng().next() * Math.PI * 2, r = lo + E.rng().next() * (hi - lo);
      const x = Math.max(150, Math.min(3850, from.x + Math.cos(a) * r)), z = Math.max(150, Math.min(3850, from.z + Math.sin(a) * r));
      const q = net.nearest(x, z, { maxDist: 120, filter: (e) => !e.bridge && (main ? e.cls === 'avenue' || e.cls === 'highway' : e.cls === 'street' || e.cls === 'lane') });
      if (q && !E.isWater(q.x, q.z)) return { x: Math.round(q.x), z: Math.round(q.z), heading: q.heading };
    }
    return { x: from.x + 300, z: from.z };
  }

  function choosePoi(list, from, lo, hi) {
    const cand = list.filter((id) => { const p = E.api('world').poi(id); if (!p) return false; const d = dist(p, from); return d >= lo && d <= hi; });
    const pool = cand.length ? cand : list.filter((id) => E.api('world').poi(id));
    return pool[Math.floor(E.rng().next() * pool.length)];
  }
  try { gigs = createGigs(E, acts.gigs, { state: () => S, dlv: () => dlv, jobs, jobUnlocked, choosePoi, poiName, heb }); } catch (e) { gigs = null; }

  // ---------- עבודה → הגדרת משימה ----------
  function makeJob(job, from) {
    const c = careerOf(job);
    if (c) return CR.make({ E, here: from || E.pos(), dist, randomRoad, choosePoi, poiName, heb }, c, S.used[job] || (S.used[job] = []));
    const j = jobs[job];
    if (!j) return null;
    if (job === 'delivery' && dlv) {
      try { const d = dlv.makeJob(from || E.pos()); if (d) return d; } catch (e) { console.warn('משלוחים:', e); }
    }
    const t = j.template || {};
    const v = pickVariant(job) || {};
    const here = from || E.pos();
    const base = { id: 'job:' + job, kind: 'job', job, title: j.name, giver: j.giver, chapter: 0, start: {}, reward: { money: 0 } };
    const g = j.giver === 'rivi' ? 'msg' : 'call';
    // מונית "כמו באמת" — jobs/taxi.js (נוסע על המדרכה, מונה, טיפ)
    if (job === 'taxi') { const td = makeTaxiJob(E, j, { here, choosePoi, poiName, heb, base, variants: j.variants }); if (td) return td; }
    if (job === 'delivery' || job === 'taxi') {
      const pick = choosePoi(t.pickupFrom, here, 0, 900);
      const pp = E.api('world').poi(pick) || here;
      const drop = choosePoi(t.dropoffTo.filter((x) => x !== pick), pp, t.minDist || 500, t.maxDist || 2600);
      const dp = E.api('world').poi(drop) || pp;
      const d = dist(pp, dp) * 1.3;
      const q = E.api('economy').jobQuote(job, { distance: d, dist: d });
      const time = q && q.timeLimit > 0 ? q.timeLimit : Math.round((t.time ? t.time.base + t.time.perMeter * d : 200) / 5) * 5;
      const pay = Math.round(((t.reward ? t.reward.base + t.reward.perMeter * d : 150)) / 10) * 10;
      const cargo = job === 'taxi' ? 'passenger' : v.cargo || 'חבילה';
      return {
        ...base, start: { at: pick }, intro: { kind: g, lines: v.intro || [] },
        steps: [{ id: `job.${job}.s1`, type: 'deliver', pickup: pick, dropoff: drop, cargo, time, radius: 15,
          objective: job === 'taxi' ? `אסוף נוסע מ${poiName(pick)} וסע ${heb('ל', poiName(drop))}` : `אסוף ${cargo} מ${poiName(pick)} והבא ${heb('ל', poiName(drop))}` }],
        reward: { money: pay }, payBonus: (t.reward && (t.reward.timeBonus || t.reward.tipForSmooth)) || 0, quote: { distance: Math.round(d), timeLimit: time, dropoff: drop },
        done: [{ do: g, lines: v.done || [] }], fail: { kind: g, lines: v.fail || [] }, variant: v.id || null,
      };
    }
    // הגרר והאמבולנס "כמו באמת" — jobs/tow.js, jobs/ambulance.js
    const J = { E, t, v, base, here, randomRoad, dist, pickVariant, acts, variants: j.variants || [], rough: j.rough || null };
    if (job === 'ambulance') return ambulanceJob(J);
    if (job === 'tow') return towJob(J);
    if (job === 'ground') return groundJob(J);   // שירותי קרקע בשדה התעופה — jobs/ground.js
    if (job === 'port') return portJob(J);   // משמרות בנמל — jobs/port.js
    return null;
  }

  function photoDef(spot) {
    return {
      id: 'photo:' + spot.id, kind: 'photo', job: 'photo', title: spot.title, giver: 'mordechai', chapter: 0, start: { at: 'radio_station' },
      intro: { kind: 'call', lines: spot.intro || [] },
      steps: [photoStep(spot)], // jobs/photo.js — מכוונים, מצלמים ורואים את התמונה
      reward: { money: spot.reward || 300 }, done: [{ do: 'call', lines: spot.done || [] }],
    };
  }

  function raceDef(r, idx) {
    const drift = r.kind === 'drift';
    const n = Math.max(0, r.rivals || 0);
    const best = S.racesWon[r.id];
    const rivals = [];
    for (let i = 0; i < n; i++) rivals.push({ car: 'rival', skill: Math.min(0.92, 0.42 + idx * 0.05 + i * 0.03), label: 'יריב ' + (i + 1) });
    return {
      id: 'race:' + r.id, kind: 'race', job: 'races', title: r.name, giver: r.giver || 'shuki', chapter: 0,
      start: { at: { x: r.start.x, z: r.start.z }, time: r.time || null },
      intro: { kind: 'scene', lines: r.intro || [] },
      steps: [{ id: `race.${r.id}.s1`, type: 'race', raceId: r.id, objective: r.name, laps: r.laps || 1,
        course: drift ? null : { start: r.start, checkpoints: r.checkpoints, loop: r.loop }, rivals, mustWin: !drift && n > 0, clock: r.clock ? { best: best ?? null, medals: r.medals } : null,
        drift: drift ? { zone: r.zone, scoreTarget: r.scoreTarget || 20000, timeLimit: r.timeLimit || 90 } : null }],
      reward: { money: r.clock ? rallyPrize(best) : r.reward || 500 }, done: [{ do: 'say', kind: 'scene', lines: r.clock && best != null ? [] : r.win || [] }], fail: { kind: 'scene', lines: r.lose || [] },
    };
  }

  // ---------- ההצעות (עד limit בבת אחת) ----------
  function offers(limit) {
    const cand = [];
    let nextRace = races.findIndex((r) => jobUnlocked('races') && (!r.unlockAfter || E.isDone(r.unlockAfter)) && S.racesWon[r.id] == null);
    // ליד הזינוק של "סיבוב האי" (הכניסה לגשר) — הוא ההצעה, גם אם יש מירוצים קודמים שלא נוצחו
    const palm = races.findIndex((r) => r.id === 'race_palm');
    if (palm >= 0 && jobUnlocked('races') && S.racesWon.race_palm == null) { const p = E.pos(); if (p && dist(p, races[palm].start) < 350) nextRace = palm; }
    // ראלי היער (r8-north): ליד שער הזינוק הוא תמיד ההצעה — מההתחלה, וגם אחרי שניצחו (שוברים את השיא)
    const rally = races.findIndex((r) => r.id === 'race_north');
    if (rally >= 0) { const p = E.pos(); if (p && dist(p, races[rally].start) < 260) nextRace = rally; else if (nextRace === rally) nextRace = -1; }
    if (nextRace >= 0) {
      const r = races[nextRace];
      cand.push({ id: 'race:' + r.id, kind: 'race', def: () => raceDef(r, nextRace) });
    }
    const order = JOB_ORDER.slice(S.rot % JOB_ORDER.length).concat(JOB_ORDER.slice(0, S.rot % JOB_ORDER.length));
    for (const job of order) if (jobUnlocked(job)) cand.push({ id: 'job:' + job, kind: 'job', job, def: () => instFor(job) });
    if (jobUnlocked('photo')) {
      const spot = photos.find((p) => !S.photos.includes(p.id));
      if (spot) cand.push({ id: 'photo:' + spot.id, kind: 'photo', def: () => photoDef(spot) });
    }
    // משימת צד (jobs/gigs.js): בתוך המגבלה. מקום פנוי — נוספת; אחרת מחליפה צילום/מירוץ (ההגדרות שלהם לא צורכות
    // אקראיות), ורק אם אין — את העבודה האחרונה. כך ההצעות של העבודות וזרם האקראיות שלהן לא משתנים (tests/jobs/ambulance.mjs)
    const out = cand.slice(0, limit);
    const gig = gigs && gigs.offer();
    if (gig) {
      // ההגדרות של העבודות ברשימה נבנות קודם (ונשמרות ב-inst עד שמסיימים) — אותה צריכת אקראיות כמו בלי משימת הצד
      for (const o of out) if (o.kind === 'job') o.def();
      if (out.length < limit) out.push(gig);
      else {
        let k = -1;
        // קודם הצילום, ואז העבודה הרגילה מאותו סוג. המירוץ נשאר: אין לו סמן אחר (הוא נעלם כל עוד חיכתה משימת צד)
        for (let i = out.length - 1; i >= 0; i--) if (out[i].kind === 'photo') { k = i; break; }
        if (k < 0) k = out.findIndex((o) => o.kind === 'job' && o.job === gig.job);
        if (k < 0) for (let i = out.length - 1; i >= 0; i--) if (out[i].kind === 'job') { k = i; break; }
        out[k >= 0 ? k : out.length - 1] = gig;
      }
    }
    return out;
  }

  function instFor(job) {
    // הצעה שנבנתה לפני שבת אל בית הכנסת הגדול — מוחלפת
    const was = inst.get(job);
    if (was && (was.steps || []).some((q) => closedNow(E, q.dropoff))) inst.delete(job);
    if (!inst.has(job)) inst.set(job, makeJob(job));
    return inst.get(job);
  }

  // ---------- קפיצות ודפים ----------
  const stuntsOn = () => unlocked('stunts', 'm14');
  const journalOn = () => unlocked('journal_pages', 'm11');
  const angDiff = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);

  function stuntSuccess(st, score) {
    const first = S.stunts[st.id] == null;
    S.stunts[st.id] = Math.max(S.stunts[st.id] || 0, score);
    E.emit('activity:stunt', { id: st.id, score });
    if (first) {
      if (st.reward) E.api('economy').add(st.reward, 'stunt:' + st.id);
      E.notify(`קפיצה מושלמת: ${st.name}${st.reward ? ' · ₪' + E.nf(st.reward) : ''}`, { kind: 'ok', urgent: true });
      if (st.radio) E.sayRaw('stunt', { kind: 'radio', lines: st.radio });
      const n = stunts.filter((x) => x.kind !== 'story' && S.stunts[x.id] != null).length;
      E.notify(`קפיצות: ${n} מתוך ${stunts.filter((x) => x.kind !== 'story').length}`);
    } else E.notify(`קפיצה! ציון ${E.nf(score)}`);
  }

  // נחיתה (אמיתית או מדומה) — האם זו קפיצה של אחת הרמפות, ועמדה בתנאים
  let lastVid = null;
  function judgeJump(r) {
    const st = stuntCand;
    if (!st || Math.hypot(r.x0 - st.ramp.x, r.z0 - st.ramp.z) > 45 || stuntCool > 0) return;
    const need = jumpNeed(E, st.minSpeed, lastVid);
    if (r.wrong) return;
    if (r.slow) { E.notify(`מהר יותר! צריך ${need} קמ"ש (היית ב-${Math.round(r.kmh)}) — נסה שוב`, { kind: 'warn' }); return; }
    // קפיצה מדומה: המרחק נגזר מהמהירות, ולכן מי שהגיע למהירות שנכתבה — הצליח (היה: "צריך 95", ב-105 "קצרה מדי")
    // ברכב איטי (need נמוך מהכתוב) — גם המרחק הנדרש קצר יותר: 75% ממה שהמהירות הזאת נותנת מהרמפה הזאת
    const air = RAMPS[st.id] ? fromEdge(RAMPS[st.id], r) : { dist: r.distance || 0, air: r.airtime || 0 };
    const minDist = RAMPS[st.id] ? Math.min(st.minDist, Math.round(flight(RAMPS[st.id], need).dist * 0.75)) : st.minDist;
    const good = r.kmh >= need && (r.virtual || air.dist >= minDist);
    if (st.real && air.dist > 4) E.flash(`${Math.round(air.dist)} מ' · ${air.air.toFixed(1)} שנ' באוויר`, 2600, good ? 'ok' : 'warn');
    if (!good && r.soft && !st.real) return; // קפיצונת מקרית — לא נחשבת ניסיון (רמפה אמיתית — כן)
    stuntCand = null;
    if (good) { stuntCool = 6; stuntSuccess(st, Math.round(air.dist * 10 + air.air * 100 + r.kmh)); }
    else E.notify(r.kmh < need ? `מהר יותר: צריך ${need} קמ"ש` : `קפיצה קצרה מדי — צריך ${minDist} מ'`);
  }
  function nearRamp(p) {
    for (const st of stunts) {
      if (st.kind === 'story') continue;
      if (Math.hypot(p.x - st.ramp.x, p.z - st.ramp.z) < 40 && angDiff(p.heading, st.ramp.heading) < 1) return st;
    }
    return null;
  }

  // ---------- היומן: מצב לטלפון ורמז בקנייה (journal_hint.js) ----------
  const jh = createJournalHint(E, S, pages, journalSrc, journalOn);
  const jhintSync = jh.sync;
  const openPage = (pg) => pageOpen(E, S, pg);
  let lockedN = null; // כמה דפים עוד סגורים (after) — כשנפתחים: הודעה אחת, והרמז השמור מסומן

  return {
    races, stunts, pages, photos,
    journal: jh.status,
    // כמה נעשה ומתוך כמה (goals: הישגים ו"כמה עשיתי")
    racesWon: () => races.filter((r) => S.racesWon[r.id] != null).map((r) => ({ id: r.id, name: r.name, time: S.racesWon[r.id] || 0 })), // לארון הגביעים בבית
    tally: () => ({ races: Object.keys(S.racesWon).length, racesN: races.length, stunts: Object.keys(S.stunts).length, stuntsN: stunts.length, pages: S.pages.length, pagesN: pages.length, photos: S.photos.length, photosN: photos.length, gigs: (S.gigs.done || []).length, gigsN: ((acts.gigs && acts.gigs.gigs) || []).length }),
    photosDone: () => S.photos.slice(), // קיר התמונות בקול טורבו (rooms/radio.js)
    journalHint: jh.buy, journalMap: jh.buyMap,
    offers,
    jobUnlocked,
    makeJob,
    raceDef: (id) => { const i = races.findIndex((r) => r.id === id); return i >= 0 ? raceDef(races[i], i) : null; },
    photoDef: (id) => { const s = photos.find((p) => p.id === id); return s ? photoDef(s) : null; },
    allRaceDefs: () => races.map(raceDef),
    allPhotoDefs: () => photos.map(photoDef),
    jobs() {
      const out = JOB_ORDER.map((id) => ({ id, name: jobs[id] ? jobs[id].name : id, available: jobUnlocked(id) }));
      // open — הסיפור כבר פתח את הקריירה; available — גם הרישיון קיים (lic — מה חסר)
      for (const c of CR.list) { const open = jobUnlocked(c.id), ok = !c.lic || CR.owned(c.lic); out.push({ id: c.id, name: c.name, available: open && ok, open, lic: open && !ok ? c.lic : null, career: true, after: c.after }); }
      out.push({ id: 'photo', name: jobs.photo ? jobs.photo.name : 'צילומים', available: jobUnlocked('photo') && photos.some((p) => !S.photos.includes(p.id)) });
      out.push({ id: 'races', name: 'מירוצים', available: jobUnlocked('races') && races.some((r) => !r.unlockAfter || E.isDone(r.unlockAfter)) });
      return out;
    },
    // הגדרה לעבודה שמתחילים מהטלפון (קרוב לשחקן)
    defForJob(id) {
      if (id === 'photo') { const s = photos.find((p) => !S.photos.includes(p.id)); return s ? photoDef(s) : null; }
      if (id === 'races') {
        const i = races.findIndex((r) => (!r.unlockAfter || E.isDone(r.unlockAfter)) && S.racesWon[r.id] == null);
        // ניצחו בכולם — בכל פעם מירוץ אחר, לא תמיד הראשון
        const all = races.map((r, n) => n).filter((n) => !races[n].unlockAfter || E.isDone(races[n].unlockAfter));
        const k = i >= 0 ? i : all.length ? all[S.rot % all.length] : -1;
        return k >= 0 ? raceDef(races[k], k) : null;
      }
      if (!jobUnlocked(id)) return null;
      { const c = careerOf(id); if (c && c.lic && !CR.owned(c.lic)) return null; }
      inst.delete(id);
      return instFor(id);
    },
    completed(def, result) {
      if (def.kind === 'job') { S.jobsDone[def.job] = (S.jobsDone[def.job] || 0) + 1; inst.delete(def.job); S.rot++; if (def.gig && gigs) gigs.completed(def); }
      if (def.kind === 'race') { const id = def.id.slice(5); if (id === 'race_north') rallyDone(E, S.racesWon[id], result); S.racesWon[id] = Math.min(S.racesWon[id] ?? Infinity, Math.round((result && result.time) || 0)); S.rot++; }
      if (def.kind === 'photo') { const id = def.id.slice(6); if (!S.photos.includes(id)) S.photos.push(id); S.rot++; }
    },
    failed(def) { if (def.kind === 'job') inst.delete(def.job); if (def.gig && gigs) gigs.failed(def); },
    gigs: () => (gigs ? gigs.status() : []),
    gigDef: (id) => (gigs ? gigs.def(id) : null),
    // פעילויות חופשיות — כל צעד
    tick(dt, p) {
      if (dlv) dlv.tick(dt, p);
      if (stuntCool > 0) stuntCool -= dt;
      tickTaxiLeavers(E, dt);
      if (stuntsOn() && p.vid) {
        lastVid = p.vid;
        const near = nearRamp(p);
        if (near) stuntCand = near;
        const r = jumps.tick(dt, p, near && near.ramp, near && jumpNeed(E, near.minSpeed, p.vid));
        if (r) judgeJump(r);
      }
      if (journalOn() && ++pageTick >= 10) {
        pageTick = 0;
        const locked = pages.reduce((a, pg) => a + (openPage(pg) ? 0 : 1), 0);
        if (lockedN != null && locked < lockedN) { E.notify(`${lockedN - locked} דפים חדשים ביומן "הנשר" — עכשיו אפשר למצוא אותם`, { ms: 4500 }); jhintSync(); }
        lockedN = locked;
        for (const pg of pages) {
          if (S.pages.includes(pg.id) || !openPage(pg)) continue;
          if ((pg.x - p.x) ** 2 + (pg.z - p.z) ** 2 > 7 * 7) continue;
          S.pages.push(pg.id);
          const n = S.pages.length, total = pages.length - locked;
          E.emit('activity:collected', { id: pg.id, count: n, total });
          const reward = (journalSrc.reward && journalSrc.reward.perPage) || 100;
          E.api('economy').add(reward, 'journal:' + pg.id);
          E.notify(`דף ${n} מתוך ${total} — יומן "הנשר" (עמוד ${pg.num})`, { kind: 'ok', urgent: true });
          jh.collected(pg.id);
          if (pg.text) E.api('ui').phoneMessage(journalSrc.author || 'יומן "הנשר"', pg.text, { app: 'journal', page: pg.num });
          if (n === pages.length && journalSrc.reward) {
            if (journalSrc.reward.all) E.api('economy').add(journalSrc.reward.all, 'journal:all');
            if (journalSrc.reward.unlock) E.api('economy').unlock(journalSrc.reward.unlock);
            E.notify('כל 40 הדפים! היומן שלם — "הנשר" מחכה לך במוסך', { kind: 'ok', urgent: true, ms: 5000 });
          }
        }
      }
    },
    event(type, e, p) {
      if (!stuntsOn() || !p.vid || e.vid !== p.vid) return;
      if (type === 'vehicle:airborne') { const st = nearRamp(p); if (st) stuntCand = st; }
      const r = jumps.event(type, e, p);
      if (r) judgeJump(r);
    },
    visiblePages(p, r) { return journalOn() ? pages.filter((pg) => !S.pages.includes(pg.id) && openPage(pg) && Math.abs(pg.x - p.x) < r && Math.abs(pg.z - p.z) < r) : []; },
    visibleRamps(p, r) { return stuntsOn() ? stunts.filter((st) => st.kind !== 'story' && Math.abs(st.ramp.x - p.x) < r && Math.abs(st.ramp.z - p.z) < r) : []; },
    stuntsOn, journalOn,
    save: () => JSON.parse(JSON.stringify(S)),
    load(s) {
      if (!s) return;
      for (const k of Object.keys(S)) if (s[k] != null) S[k] = s[k];
      if (!s.jhint) S.jhint = null;
      S.careers = s.careers || {};
      S.jmap = !!s.jmap; S.jgo = s.jgo || null;
      lockedN = null;
      jhintSync();
    },
    snapshot: () => ({ delivery: dlv ? dlv.snapshot() : null, gigs: gigs ? gigs.status() : [], pages: S.pages.length, stunts: Object.keys(S.stunts).length, races: Object.keys(S.racesWon).length, photos: S.photos.length, jobs: { ...S.jobsDone } }),
    S,
  };
}
