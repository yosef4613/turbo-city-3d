// "חדשות טורבו" — יומן החדשות החי (בקשת הבעלים 30.12: "אין בחדשות דיווחים ותוצאות"). כל שורה היא אירוע שבאמת קרה במשחק: מאזינים לאירועים
// שכבר קיימים, בלי עבודה בפריים ובלי להמציא. מוצג ב-apps/news.js. הקול של החדשות (מהדורות ומבזקי רדיו) נשאר ב-audio/flash.js; כאן רק כתב.
//   שורה: { d: יום, t: 'HH:MM', k: סוג, h: כותרת, s: שורה אחת, x?: מפתח — שורה חדשה באותו מפתח מחליפה את הישנה (מזג אוויר, אותה אונייה) }
//   news.due(can) — המבזק הגדול שמחכה, כשמותר להציג (ui/index.js שואל 10 פעמים בשנייה, ורק כשיש מבזק מחכה)
const MAX = 30, WAIT = 150000; // מבזק שלא הייתה לו הזדמנות 2.5 דקות — נשאר ברשימה בלבד
export const KINDS = { story: ['הסיפור', 'missions'], race: ['מירוצים', 'flag'], fish: ['דיג', 'fish'], biz: ['עסקים', 'shop'], port: ['הנמל', 'anchor'], feast: ['חגים', 'flower'], weather: ['מזג האוויר', 'eye'], police: ['משטרה', 'badge'], fire: ['כבאות', 'fire'], home: ['הבית', 'home'] };
const nis = (n) => '₪' + new Intl.NumberFormat('he-IL').format(Math.round(n || 0));
/** 83.4 → "1:23.4" */
export const lap = (s) => { const n = Math.round(s * 10) / 10, m = Math.floor(n / 60); return `\u200e${m}:${(n - m * 60).toFixed(1).padStart(4, '0')}`; };
const WEATHER = { storm: ['סערה בטורבו סיטי', 'רוח חזקה וגלים גבוהים. נוסעים לאט'], rain: ['גשם בעיר', 'הכביש רטוב, ומרחק הבלימה ארוך יותר'], fog: ['ערפל כבד', 'הראות קצרה. מדליקים אורות'], snow: ['שלג בטורבו סיטי', 'שכבה דקה על הגגות והמדרכות. ממהרים לראות לפני שנמס'], clear: ['הגשם נגמר', 'השמיים מתבהרים מעל המפרץ'] };
const SEASON = { spring: ['האביב הגיע', 'הגבעות ירוקות והשקדיות פורחות'], summer: ['מתחיל הקיץ', 'חם ויבש. השדות מזהיבים'], autumn: ['הסתיו הגיע', 'העצים מצהיבים, ועלים על המדרכות'], winter: ['מתחיל החורף', 'צפויים גשמים בעיר ושלג בגבעות'] };
const SHIP = { container: 'אוניית המכולות', tanker: 'המכלית' };

// החגים (city/feasts): כשמתחילות ההכנות, ומה עושים; וכשהחג עצמו מתחיל
const FEAST = {
  hanuka: ['מתכוננים לחנוכה', 'חנוכיות בחלונות, וסופגניות בכיכר', 'חנוכה בעיר: מדליקים בכל הבתים'], purim: ['מתכוננים לפורים', 'תחפושות ודגלונים ברחובות', 'פורים בעיר: משלוחי מנות בכל פינה'], pesach: ['מתכוננים לפסח', 'מנקים, אופים מצות ומחלקים ארגזים', 'חול המועד פסח בעיר'],
  omer: ['מתכוננים לל״ג בעומר', 'הילדים אוספים קרשים בכל העיר', 'הערב: מדורות מול הטיילת'], shavuot: ['מתכוננים לשבועות', 'פרחים וירק בכל העיר', 'שבועות'], sukkot: ['מתכוננים לסוכות', 'בונים סוכות, ושוק ארבעת המינים נפתח', 'חול המועד סוכות בעיר'],
  shvat: ['ט״ו בשבט מתקרב', 'נוטעים בפארק העיר, ודוכני פירות בשוק', 'ט״ו בשבט בעיר: נוטעים בפארק'], rosh: ['מתכוננים לראש השנה', 'דבש ותפוחים בשוק', 'שנה טובה מטורבו סיטי'],
};

/** api(id, fn, …args) — קריאה בטוחה למערכת · on(type, fn) · clock() → { day, label } · names() → Promise<{ races, stunts }> · changed() */
export function createNews({ api, on, clock, names, changed }) {
  const S = { rows: [], best: {}, unread: 0, big: null }, N = new Map();
  if (names) names().then((d) => { for (const x of [...((d && d.races) || []), ...((d && d.stunts) || [])]) if (x && x.id) N.set(x.id, x.name); }, () => {});
  function add(k, h, s, { big = false, x = null } = {}) {
    if (!h) return;
    const c = clock(), row = { d: c.day, t: c.label, k, h, s: s || '' }; if (x) { row.x = x; const i = S.rows.findIndex((r) => r.x === x); if (i >= 0) S.rows.splice(i, 1); }
    S.rows.unshift(row); if (S.rows.length > MAX) S.rows.length = MAX;
    S.unread = Math.min(S.rows.length, S.unread + 1); if (big) S.big = { row, t0: performance.now() };
    changed();
  }
  const mission = (id) => (api('missions', 'list') || []).find((m) => m.id === id);
  const biz = (id) => (api('economy', 'businesses') || []).find((b) => b.id === id);
  const species = (id) => { const E = api('fishing', 'engine'), q = E && E.species(id); return q ? q.name : 'דג'; };

  on('mission:completed', (e) => {
    if (!e || e.quiet || /^(job|race|photo|stunt):/.test(e.id)) return; // עבודות ומירוצים — לא סיפור (למירוץ יש שורה משלו)
    const m = mission(e.id), pay = e.reward && e.reward.money; if (m && m.title) add('story', `צוות טורבו השלים: ${m.title}`, pay ? `התשלום לצוות: ${nis(pay)}` : 'המשימה הושלמה');
  });
  on('story:chapter', (e) => { if (e && e.chapter > 1) add('story', `פרק ${e.chapter} מתחיל${e.title ? ': ' + e.title : ''}`, 'מהדורה מיוחדת ברדיו "קול טורבו"', { big: true }); });
  on('race:finished', (e) => {
    if (!e || !(e.time > 0)) return;
    const a = api('missions', 'active'), name = N.get(e.id) || (a && a.title) || 'המירוץ', win = e.place === 1, was = S.best[e.id], rec = win && was != null && e.time < was;
    if (win && (was == null || e.time < was)) S.best[e.id] = e.time;
    if (win) add('race', `ניצחון ב"${name}"`, rec ? `${lap(e.time)} — שיא אישי חדש. הקודם: ${lap(was)}` : `זמן הסיום: ${lap(e.time)}${was != null ? ` · השיא שלך: ${lap(was)}` : ''}`, { big: was == null || rec });
    else add('race', `"${name}": מקום ${e.place || '—'} לצוות טורבו`, `זמן: ${lap(e.time)}${was != null ? ` · השיא שלך: ${lap(was)}` : ''}`);
  });
  on('activity:stunt', (e) => { if (e) add('race', `פעלול הצליח: ${N.get(e.id) || 'קפיצה'}`, Number.isFinite(e.score) ? `הניקוד: ${Math.round(e.score)}` : ''); });
  on('fishing:landed', (e) => { if (e && e.record && e.size >= 2) add('fish', `${e.size >= 3 ? 'דג שיא' : 'דג גדול'}: ${species(e.id)}`, `${e.len} ס"מ, ${e.kg >= 1 ? e.kg + ' ק"ג' : Math.round(e.kg * 1000) + ' גרם'}. הגדול ביותר שתפסת מהמין הזה`, { big: e.size >= 3 }); });
  on('fishing:contest', (e) => { if (e) add('fish', e.place === 1 ? 'ניצחת בתחרות הדיג השבועית' : `תחרות הדיג: ${e.name} במקום הראשון`, `הדג המנצח: ${e.kg} ק"ג${e.place > 1 ? ` · סיימת במקום ${e.place}` : ''}`, { big: e.place === 1 }); });
  on('fishing:prize', (e) => { if (e && e.kind === 'dayfish') add('fish', `דג היום נתפס: ${e.name}`, e.money ? `הפרס: ${nis(e.money)}` : ''); });
  on('business:bought', (e) => { const b = e && biz(e.id); if (!b) return; const price = `המחיר: ${nis(e.price || b.price)} · הכנסה ${nis(b.income)} לשעה`;
    if (b.full) add('biz', `כל הרשת של ${b.name} בידי צוות טורבו`, `${b.total} סניפים · ${price}`, { big: true }); else if (e.n > 1 || e.more) add('biz', `${b.name}: עוד ${e.n > 1 ? e.n + ' סניפים' : 'סניף'} לצוות טורבו`, `${b.have} מתוך ${b.total} · ${price}`); else add('biz', `${b.name} עבר לידי צוות טורבו`, b.total > 1 ? `סניף אחד מתוך ${b.total} · ${price}` : price); });
  on('business:sold', (e) => { const b = e && biz(e.id); if (b) add('biz', e.left ? `${b.name}: סניף נמכר` : `${b.name} נמכר`, `צוות טורבו קיבל ${nis(e.price)}`); });
  on('business:upgraded', (e) => { const b = e && biz(e.id); if (b) add('biz', `${b.name} שודרג לרמה ${e.level}`, `ההשקעה: ${nis(e.price)}`); });
  on('business:milestone', (e) => { if (e) add('biz', `צוות טורבו: ${e.title}`, `${e.n === 1 ? 'הנכס הראשון' : e.n + ' נכסים'} בעיר${e.bonus ? ` · בונוס ${nis(e.bonus)}` : ''}`, { big: true }); });
  on('garage:vehicle', (e) => { const g = api('economy', 'garageView'), v = e && g && (g.vehicles || []).find((q) => q.id === e.id); if (v && e.price > 0) add('biz', `כלי חדש לצוות טורבו: ${v.name}`, `המחיר: ${nis(e.price)}`); });
  on('growth:stage', (e) => { if (e && e.stage > 1 && !e.forced) add('biz', `המוסך של טורבו גדל: שלב ${e.stage}`, 'הבנייה הסתיימה', { big: true }); });
  on('growth:overtake', () => add('biz', 'טורבו עקפו את מגה־מוטורס', 'לראשונה, המוסך של זאב מוביל בעיר', { big: true }));
  on('home:upgraded', (e) => { if (e && !e.grant && e.price > 0) add('home', e.kind === 'ext' ? `הבית של יוסף גדל לרמה ${e.level}` : `עיצוב חדש בבית של יוסף: רמה ${e.level}`, `ההשקעה: ${nis(e.price)}`); });
  on('port:ship', (e) => { if (e) add('port', `${SHIP[e.kind] || 'האונייה'} "${e.name}" עגנה בנמל`, e.kind === 'container' ? 'העגורנים מתחילים לפרוק' : 'הפריקה התחילה', { x: 'ship:' + e.name }); });
  on('weather:changed', (e) => { const k = e && e.kind, w = WEATHER[k]; if (!w || (k === 'clear' && !/rain|storm/.test(e.prev || ''))) return; add('weather', w[0], w[1], { x: 'weather', big: k === 'storm' || k === 'snow' }); });
  on('choir:concert', (e) => { if (e) add('story', 'פרחי שמיים מילאו שוב את כיכר העיר', e.seen && e.title ? `השיר של הערב: ${e.title} · בניצוח מרדכי` : 'מאות תושבים שרו יחד, בניצוח מרדכי'); });
  on('season:changed', (e) => { const q = e && SEASON[e.id]; if (q) add('weather', q[0], q[1], { x: 'season', big: true }); });
  on('feast:changed', (e) => { const f = e && (e.shmita ? ['ט״ו בשבט מתקרב', 'שולחנות פירות בפארק העיר ובכיכר, ודוכני פירות בשוק', 'ט״ו בשבט בעיר: פירות בכל פינה'] : FEAST[e.id]); if (f) add('feast', e.during ? f[2] : f[0], e.during ? '' : f[1], { x: 'feast', big: !e.during }); });
  on('police:escaped', (e) => { if (!e || (e.prev || 0) >= 2) add('police', 'המרדף נגמר בלי מעצר', 'המשטרה איבדה את הרכב. הכבישים פתוחים'); });
  on('police:busted', (e) => { add('police', 'נהג נעצר אחרי מרדף', e && e.fine ? `הקנס: ${nis(e.fine)}` : ''); });
  // שריפה (traffic/fire.js): שלוש ידיעות — פרצה, הכבאים בפעולה, כובתה ומה הייתה הסיבה
  on('scene:event', (e) => {
    if (!e || e.kind !== 'fire') return;
    const at = e.street ? (/^(רחוב|סמטת|סמטה|שדרת|שדרות|דרך|כביש|כיכר|טיילת)/.test(e.street) ? 'ב' + e.street : `ב"${e.street}"`) : 'בעיר', area = e.area ? ` · ${e.area}` : '';
    if (e.state === 'start') add('fire', `פרצה שריפה ${at}`, `הכבאית כבר בדרך. נא לפנות לה את הנתיב${area}`, { big: true });
    else if (e.state === 'fighting') add('fire', `הכבאים בפעולה ${at}`, `צוות הכיבוי מתח צינור ומכבה. אין נפגעים${area}`);
    else if (e.state === 'out') add('fire', `השריפה ${at} כובתה`, `הסיבה: ${e.cause}${e.helped ? '. יוסף מצוות טורבו עזר לכבאים לחבר את הברז' : '. אין נפגעים'}`, { big: true });
  });
  on('ui:newgame', () => { S.rows = []; S.best = {}; S.unread = 0; S.big = null; changed(); });

  return {
    rows: () => S.rows, get unread() { return S.unread; }, read() { S.unread = 0; }, best: () => ({ ...S.best }),
    get waiting() { return !!S.big; },
    due(can) { const b = S.big; if (!b) return null; if (performance.now() - b.t0 > WAIT) { S.big = null; return null; } if (!can()) return null; S.big = null; return b.row; },
    save: () => ({ rows: S.rows.slice(), best: { ...S.best }, unread: S.unread }),
    load(q) { S.rows = Array.isArray(q && q.rows) ? q.rows.filter((r) => r && typeof r.h === 'string').slice(0, MAX) : []; S.best = { ...((q && q.best) || {}) }; S.unread = Math.min(S.rows.length, (q && q.unread) | 0); S.big = null; },
  };
}
