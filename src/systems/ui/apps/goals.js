// אפליקציה: "הישגים" (r8-goals) — ארבעה מסכים: הכי קרוב להשלים עכשיו · כל ההישגים עם ציור והתקדמות · דרגות המקצוע והמשימה המיוחדת ·
// "כמה עשיתי" (אחוזים לפי תחום). הנתונים מ-goals (systems/goals), והציור נבנה רק בפתיחה ובאירוע.
import './goals.css';

const TIER = ['', 'ארד', 'כסף', 'זהב'];
const TABS = [['near', 'הכי קרוב'], ['all', 'כל ההישגים'], ['jobs', 'מקצועות'], ['sum', 'כמה עשיתי']];
const JOB_PIC = { taxi: ['taxicar'], delivery: ['parcel'], ambulance: ['siren'], tow: ['gl_tow'], racing: ['flag'], ground: ['plane'] };
export default function create(K) {
  const { U, h, num, nf, nf1, fmtMoney, sec, empty, pic, btn } = K, S = { tab: 'near', area: 'all' };
  const on = () => { const v = K.view(); return K.isOpen() && v && v.app === 'goals'; };
  const G = (fn, ...a) => U.api('goals', fn, ...a);
  const unit = (g, v) => (/M$/.test(g.stat) ? nf1.format(v / 1000) : /Sec$/.test(g.stat) && g.n > 30 ? nf1.format(v / 60) : nf.format(Math.floor(v)));
  const suffix = (g) => (/^album_/.test(g.stat) ? '%' : /M$/.test(g.stat) ? ' ק"מ' : /Sec$/.test(g.stat) && g.n > 30 ? ' דק\'' : '');
  const bar = (k, cls = '') => h('div', { class: 'meter ' + cls }, h('i', { style: { width: Math.max(k > 0 ? 3 : 0, Math.round(k * 100)) + '%' } }));
  const prog = (g) => (g.n > 1 ? h('div', { class: 'gl-prog' }, bar(g.k), h('span', { class: 'gl-n' }, num(unit(g, g.have) + ' / ' + unit(g, g.n)), suffix(g))) : null);
  const art = (g, cls = '') => (g.hidden && !g.on ? pic('ask', {}, 'gl-pic t0 ' + cls) : pic(g.art.kind, { ...g.art }, `gl-pic t${g.tier} ${g.on ? 'on' : 'off'} ${cls}`));
  // לשוניות: ימינה ושמאלה עוברים ביניהן מיד (בלי F), ולמטה — אל הכרטיסים
  const tabs = (list, cur, set, id) => h('div', { class: 'nw-tabs gl-tabs' }, ...list.map(([k, n], i) => {
    const pick = (q) => { if (!q) return; set(q[0]); K.rerender(id + q[0]); }, b = h('button', { class: 'nw-tab tc-interactive' + (cur === k ? ' on' : ''), data: { nav: '1', id: id + k }, on: { click: () => pick([k]) } }, h('span', { text: n }));
    b._adj = (d) => pick(list[i - d]); return b;
  }));
  const go = (area) => { const a = (G('areas') || []).find((q) => q.id === area), app = a && a.app; if (app === 'map') { K.close(); U.openPlaces(); } else if (app && app !== 'goals') K.openApp(app); };

  // ---------- הכי קרוב ----------
  function near(rows) {
    const c = G('count') || { have: 0, n: 0 }, got = rows.filter((g) => g.on), L = G('nearest', 4) || [], names = Object.fromEntries((G('areas') || []).map((a) => [a.id, a]));
    const out = [h('div', { class: 'gl-hero' }, h('div', { class: 'gl-big' }, num(c.have), h('small', {}, 'מתוך ', num(c.n))), h('div', { class: 'gl-hero-m' }, bar(c.n ? c.have / c.n : 0, 'ok'),
      h('div', { class: 'gl-medals' }, ...[3, 2, 1].map((t) => h('span', { class: 'gl-medal t' + t }, h('i'), num(got.filter((g) => g.tier === t).length), ' ' + TIER[t])))))];
    if (L.length) out.push(sec('הכי קרוב להשלים עכשיו'));
    for (const g of L) {
      const left = g.n - (g.from || 0) > 1 ? h('b', { class: 'gl-left' }, 'חסר: ', num(unit(g, g.n - g.have)), suffix(g)) : h('b', { class: 'gl-left', text: 'פעם אחת, וזהו' });
      out.push(h('button', { class: 'gl-near tc-interactive', data: { nav: '1', id: 'gn_' + g.id }, on: { click: () => go(g.area) } }, art(g), h('div', { class: 'gl-tx' }, h('small', { class: 'gl-area', text: names[g.area] ? names[g.area].name : '' }), h('b', { text: g.name }), h('p', { text: g.todo || g.desc }), prog(g), left)));
    }
    const last = got.sort((a, b) => b.day - a.day).slice(0, 4);
    if (last.length) { out.push(sec('האחרונים שהרווחת')); for (const g of last) out.push(card(g, false)); }
    return out;
  }
  // ---------- כל ההישגים ----------
  function card(g, nav = true) {
    const hid = g.hidden && !g.on;
    return h('div', { class: 'gl-card' + (g.on ? ' on' : ''), data: { ...(nav ? { nav: '1' } : {}), id: 'gc_' + g.id } }, art(g), h('div', { class: 'gl-tx' }, h('b', { text: hid ? 'הפתעה' : g.name }), h('p', { text: hid ? 'מגלים אותה תוך כדי משחק' : g.on ? g.desc : g.wait ? 'נפתח בהמשך הסיפור · ' + g.todo : g.todo }),
      g.on ? h('small', { class: 'gl-day' }, TIER[g.tier] + ' · יום ', num(g.day), g.cup ? ' · גביע על המדף' : '') : hid ? null : prog(g)));
  }
  function every(rows) {
    const areas = (G('areas') || []).filter((a) => rows.some((r) => r.area === a.id)), L = S.area === 'all' ? rows : rows.filter((r) => r.area === S.area);
    const n = (id) => { const q = id === 'all' ? rows : rows.filter((r) => r.area === id); return `${q.filter((r) => r.on).length}/${q.length}`; };
    return [tabs([['all', 'הכול ' + n('all')], ...areas.map((a) => [a.id, a.name + ' ' + n(a.id)])], S.area, (k) => { S.area = k; }, 'ga_'), ...L.slice().sort((a, b) => b.on - a.on || a.wait - b.wait).map((g) => card(g))];
  }
  // ---------- מקצועות ----------
  function jobs() {
    const L = G('careers') || [], out = [h('p', { class: 'gl-note', text: 'כל עבודה נותנת ניסיון במקצוע שלה, וכל דרגה מוסיפה 5% לשכר. בכל דרגה מחכה משימה מיוחדת: אותה עבודה בלי פגיעה, ופי 2 בשכר. השלמת את זו של דרגה 5 — תג זהב על חולצת הצוות.' })];
    for (const j of L) {
      const stars = h('span', { class: 'gl-stars' }, ...[1, 2, 3, 4, 5].map((r) => h('i', { class: (r <= j.rank && j.count ? 'on' : '') + (j.did.includes(r) ? ' sp' : '') })));
      const sp = j.gold ? h('span', { class: 'pill gold', text: 'תג זהב' }) : j.armed ? h('span', { class: 'pill ok', text: 'המשימה המיוחדת פתוחה' }) : null;
      const what = !j.unlocked ? 'המקצוע נפתח בהמשך הסיפור' : j.gold ? 'השלמת את כל המשימות המיוחדות' : j.armed ? (j.id === 'racing' ? 'מנצחים במירוץ הבא — ופי 2 בפרס' : 'העבודה הבאה בלי פגיעה — ופי 2 בשכר') : j.special ? `מחכה: משימה מיוחדת של דרגה ${j.special}` : j.count ? `המשימה המיוחדת הבאה: בדרגה ${Math.min(5, j.rank + 1)}` : 'עוד לא עבדת כאן';
      const act = () => { if (!j.special || j.armed || !j.unlocked) { if (j.unlocked) K.openApp('team'); return; } if (G('arm', j.id)) U.toast('קיבלת את המשימה המיוחדת: ' + j.name + '. מתחילים עבודה כרגיל', { kind: 'ok', icon: 'badge' }); K.rerender('gj_' + j.id); };
      const P = JOB_PIC[j.id] || ['badge'];
      out.push(h('button', { class: 'gl-near gl-job tc-interactive' + (j.gold ? ' gold' : ''), data: { nav: '1', id: 'gj_' + j.id }, on: { click: act } }, pic(j.gold ? 'gl_gold' : P[0], {}, `gl-pic t${j.gold ? 3 : 0} ${j.count ? 'on' : 'off'}`), h('div', { class: 'gl-tx' }, h('div', { class: 'gl-jh' }, h('b', { text: j.name }), sp),
        h('div', { class: 'gl-jr' }, stars, h('span', { text: j.count ? j.rankName : '' })), h('div', { class: 'gl-prog' }, bar(j.count ? j.progress : 0), h('span', { class: 'gl-n' }, j.next ? [num(nf.format(j.xp) + ' / ' + nf.format(j.next)), ' ניסיון'] : 'הדרגה הגבוהה ביותר')),
        h('p', { text: what }), j.count ? h('small', { class: 'gl-area' }, ...(j.count === 1 ? ['עבודה אחת'] : [num(j.count), ' עבודות']), ' · ', num(fmtMoney(j.earned))) : null, j.special && !j.armed && j.unlocked ? h('span', { class: 'btn small gl-take', text: 'לקבל את המשימה' }) : null)));
    }
    return L.length ? out : [empty('badge', 'המקצועות נפתחים בהמשך הסיפור.')];
  }
  // ---------- כמה עשיתי ----------
  function sum() {
    const T = G('totals') || [], P = G('percent') || 0;
    return [h('div', { class: 'gl-hero' }, h('div', { class: 'gl-big' }, num(P + '%'), h('small', { text: 'מהמשחק' })), h('div', { class: 'gl-hero-m' }, bar(P / 100, 'ok'), h('p', { text: P >= 100 ? 'הכול. עשית הכול.' : 'הממוצע של כל התחומים שלמטה. לחיצה על תחום פותחת את המקום שלו.' }))),
      ...T.map((q) => { const k = q.n ? q.have / q.n : 0; return h('button', { class: 'gl-sum tc-interactive' + (k >= 1 ? ' full' : ''), data: { nav: '1', id: 'gs_' + q.id }, on: { click: () => { if (q.app === 'map') { K.close(); U.openPlaces(); } else if (q.app === 'goals') { S.tab = q.id === 'jobs' ? 'jobs' : 'all'; K.rerender('gt_' + S.tab); } else if (K.hasView(q.app)) K.openApp(q.app); } } }, pic(q.pic, { n: 5 }, 'gl-spic'), h('div', { class: 'gl-tx' }, h('div', { class: 'gl-jh' }, h('b', { text: q.name }), h('span', { class: 'gl-pc' }, num(Math.floor(k * 100) + '%'))), bar(k, k >= 1 ? 'ok' : ''), h('small', { class: 'gl-area' }, num(nf.format(q.have)), ' מתוך ', num(nf.format(q.n))))); })];
  }
  function view(v) {
    if (v && v.tab) { S.tab = v.tab; v.tab = null; }
    const rows = G('list') || []; if (!rows.length) return [empty('medal', 'ההישגים לא זמינים כרגע.')];
    const body = S.tab === 'all' ? every(rows) : S.tab === 'jobs' ? jobs() : S.tab === 'sum' ? sum() : near(rows);
    return [tabs(TABS, S.tab, (k) => { S.tab = k; }, 'gt_'), h('div', { class: 'gl-list ' + S.tab }, ...body)];
  }
  return { views: { goals: view }, onClose() { S.tab = 'near'; S.area = 'all'; }, onEvent(t) { if (on() && /^(goals:|job:|home:up|fishing:landed|business:(bought|sold))/.test(t)) K.refresh(); } };
}
