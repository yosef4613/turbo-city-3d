// לשכת העבודה — הנתונים: כל העבודות שקיימות באמת (missions.jobs), הדרגה והשכר (economy.jobs / jobQuote), המקום (missions.available, או מקום הקבע של העבודה),
// ולמה עבודה סגורה. אין כאן רשימה משלנו: עבודה חדשה שנוספת למשחק מופיעה על הלוח לבד. בלי three ובלי ציור.
const ECON = { races: 'racing' };
// מתי כל עבודה ותיקה נפתחת (כמו ui/apps/team.js) — רק לטקסט "נפתחת אחרי…". קריירות חדשות מביאות after משלהן
const AFTER = { delivery: 'm05', taxi: 'm05', tow: 'm04', ambulance: 'm07', ground: 'm07', photo: 'm05', races: 'm06' };
const HOME = { tow: 'garage_turbo', ambulance: 'hospital', ground: 'airport_terminal', photo: 'radio_station', races: 'racetrack' };
const COLOR = { delivery: '#d8743a', taxi: '#e0b028', ambulance: '#d04a40', tow: '#4a90c8', ground: '#5fb0a0', photo: '#a070c0', races: '#6aa84f' }, MORE = ['#c98a4a', '#5f86c0', '#8a9a40', '#b05a80', '#4aa0a8', '#9a7a5a'];
// אורך טיפוסי של עבודה (מטרים על הכביש): הקצר בלי בונוס, הארוך עם בונוס מלא — כך הלוח מראה טווח
const SPAN = { delivery: [{ distance: 780 }, { distance: 3380, timeUsed: 0 }], taxi: [{ distance: 650 }, { distance: 3900, smooth: 1 }], ambulance: [{ distance: 1560, timeLimit: 400 }, { distance: 5070, timeLimit: 960, damage: 0 }], tow: [{ distance: 910 }, { distance: 2340, damage: 0 }], ground: [{ distance: 600 }, { distance: 1200, damage: 0 }], racing: [{ prize: 500, place: 1 }, { prize: 1500, place: 1 }] };
const call = (R, id, fn, ...a) => { try { const s = R.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
const poi = (R, id) => ((R.world && R.world.poi) || []).find((p) => p.id === id) || null;
function nearName(R, x, z) { let b = null, bd = 1e9; for (const p of (R.world && R.world.poi) || []) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b ? (bd < 90 ? b.name : 'ליד ' + b.name) : 'בעיר'; }

function pay(R, eid, career) {
  const S = SPAN[eid] || (career && career.quote) || [{ distance: 700 }, { distance: 2400, smooth: 1, damage: 0 }], t = S.map((i) => call(R, 'economy', 'jobQuote', eid, i)).filter(Boolean).map((q) => q.total ?? q.pay).filter((v) => v > 0);
  return t.length ? { lo: Math.round(Math.min(...t) / 10) * 10, hi: Math.round(Math.max(...t) / 10) * 10 } : null;
}
function why(R, j, list) {
  if (j.lic) { let t = null; try { t = R.api('missions').desk.reason(j.id); } catch { /* */ } return t || 'נדרש רישיון'; }
  const a = AFTER[j.id] || j.after; if (a && !call(R, 'missions', 'isDone', a)) { const q = list.find((x) => x.id === a); return q && q.title ? `נפתחת אחרי המשימה: ${q.title}` : 'נפתחת בהמשך הסיפור'; }
  return j.id === 'photo' ? 'כל הצילומים כבר צולמו' : j.id === 'races' ? 'המירוץ הבא ייפתח בהמשך' : 'נפתחת בהמשך הסיפור';
}
/** כל העבודות: [{id, name, avail, reason, lo, hi, rank, rankName, count, earned, place, x, z, color}] */
export function jobList(R) {
  const M = (call(R, 'missions', 'jobs') || []).filter(Boolean), E = call(R, 'economy', 'jobs') || [], L = call(R, 'missions', 'list') || [], off = call(R, 'missions', 'available') || [], C = call(R, 'missions', 'careers') || []; let k = 0;
  return M.map((j) => {
    const eid = ECON[j.id] || j.id, e = E.find((q) => q.id === eid), c = C.find((q) => q.id === j.id) || null, p = e ? pay(R, eid, c) : null;
    let o = off.find((q) => q.id === 'job:' + j.id || (j.id === 'races' && /^race:/.test(q.id)) || (j.id === 'photo' && /^photo:/.test(q.id))); if (o && !Number.isFinite(o.x)) { const q = o.poi && poi(R, o.poi); o = q ? { x: q.x, z: q.z } : null; }
    let at = o ? { x: o.x, z: o.z } : null, place = at ? nearName(R, at.x, at.z) : null;
    if (!at && c && c.depot) { let d = null; try { d = typeof c.depot === 'function' ? c.depot(R.ctx) : c.depot; } catch { /* */ } if (d && Number.isFinite(d.x)) { at = { x: d.x, z: d.z }; place = d.name || nearName(R, d.x, d.z); } }
    if (!at && HOME[j.id]) { const q = poi(R, HOME[j.id]); if (q) { at = { x: q.x, z: q.z }; place = q.name; } }
    return { id: j.id, name: j.name, avail: !!j.available, reason: j.available ? '' : why(R, j, L), lo: p ? p.lo : 0, hi: p ? p.hi : 0, rank: e ? e.rank : 0, rankName: e ? e.rankName : '', next: e ? e.next : null, xp: e ? e.xp : 0, count: e ? e.count || 0 : 0, earned: e ? e.earned || 0 : 0, place: place || 'קרוב אליך, בכל העיר', x: at ? at.x : null, z: at ? at.z : null, color: COLOR[j.id] || MORE[k++ % MORE.length] };
  });
}
export const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const payText = (j) => (j.hi ? `\u2066${j.hi - j.lo < 20 ? `₪${nf(j.hi)}` : `₪${nf(j.lo)}–${nf(j.hi)}`}\u2069` : 'לפי העבודה');
export const active = (R) => call(R, 'missions', 'active') || null;
export const totals = (R) => (call(R, 'economy', 'jobs') || []).reduce((a, j) => ({ n: a.n + (j.count || 0), money: a.money + (j.earned || 0), best: !a.best || (j.count || 0) > (a.best.count || 0) ? j : a.best }), { n: 0, money: 0, best: null });
/** מתחיל עבודה דרך missions.startJob. true — התחילה; אחרת הסיבה */
export function start(R, id) { if (active(R)) return 'קודם מסיימים את המשימה הפתוחה'; return call(R, 'missions', 'startJob', id) ? true : 'העבודה לא זמינה כרגע'; }
export function mark(R, j) { if (!Number.isFinite(j.x)) return false; call(R, 'ui', 'setGps', { x: j.x, z: j.z, kind: 'user', label: j.name }); return true; }
/** מה היועץ ממליץ: לפי הכסף, הפרק והדרגות. {job, text} או {story, text} */
export function advise(R, L = jobList(R)) {
  const money = call(R, 'economy', 'money') || 0, ch = (call(R, 'missions', 'progress') || {}).chapter || 0, A = L.filter((j) => j.avail && j.hi);
  if (!A.length) { const s = call(R, 'missions', 'storyNext'), lock = L.find((j) => !j.avail && /אחרי/.test(j.reason)); return { story: s || null, money, ch, text: lock ? `${lock.name}: ${lock.reason}. קודם הסיפור, אחר כך המשכורת.` : 'כרגע אין עבודה פתוחה. קודם הסיפור.' }; }
  if (money < 1500) { const j = A.slice().sort((a, b) => b.lo - a.lo)[0]; return { job: j, money, ch, text: `יש לך ₪${nf(money)}. בקופה דקה לוקחים מה שמשלם בטוח: ${j.name}, לפחות ₪${nf(j.lo)} לעבודה.` }; }
  if ((ch >= 4 && money > 4000) || money > 20000) { const j = A.slice().sort((a, b) => a.rank - b.rank || b.hi - a.hi)[0]; return { job: j, money, ch, text: `₪${nf(money)} ופרק ${ch}. אתה לא צריך עוד שטר, אתה צריך דרגה: ב${j.name} אתה עוד "${j.rankName}". כל דרגה מוסיפה 5% לשכר.` }; }
  const j = A.slice().sort((a, b) => b.hi - a.hi)[0]; return { job: j, money, ch, text: `₪${nf(money)} זה בסיס יפה. עכשיו הולכים על הסכום הגדול: ${j.name}, עד ₪${nf(j.hi)} למי שעובד נקי.` };
}
/** מענקי ותק של ההנהלה: לפי מספר העבודות האמיתיות שהושלמו, כל אחד פעם אחת */
export const GRANTS = [[5, 150, 'עובד מהמניין'], [15, 400, 'איש של בוקר'], [40, 1000, 'עמוד תווך'], [100, 2500, 'אגדת הלשכה']];
