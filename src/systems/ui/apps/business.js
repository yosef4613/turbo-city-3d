// אפליקציה: "נכסים" (business) — 45 הנכסים ו-4 החברות של העיר, לפי קבוצות: שלי, עסקים, דירות, משרדים, חברות.
// הרשימה: סיכום (כמה נכסים, הכנסה לשעה, כמה מחכה בקופות + "אסוף הכול מרחוק"), לשוניות, וכרטיס לכל נכס עם הלוגו שלו.
// מסך הנכס ('bizinfo' — view נפרד, כדי ש"חזרה" תחזיר לרשימה): קנייה, אסוף / מכור (אישור כפול) / נווט, שדרוג, ועובד.
// קונים רק ליד הדלת או בבנק המפרץ (economy.buy, כמו במשחק הקודם: econCanBuyHere). מהטלפון הרחוק — מנווטים לשם או לבנק.
// ה-DOM נבנה רק באירוע (business:* / money:changed / clock:hour → refresh), לא בכל פריים.
import './apps.css';
import { loadLogos, logoEl } from './brands.js';

const FEE = 0.1; // העמלה על איסוף מרחוק (econ.json: businesses.remoteFee)
const NEAR_R = 45; // ליד העסק — בלי עמלה (econ.json: businesses.collectRadius)

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, empty, btn } = K;
  let armed = null; // {id} — מכירה שמחכה לאישור (עד שיוצאים ממסך העסק)
  let keepScroll = 0; // המקום ברשימה כשחוזרים מפרטי עסק

  const list = () => U.api('economy', 'businesses') || [];
  const money = () => U.api('economy', 'money') || 0;
  const onView = () => { const v = K.view(); return K.isOpen() && v && (v.app === 'business' || v.app === 'bizinfo'); };
  const brandVars = (b) => { const c = b.colors || {}; return { '--bd': c.deep || tok['tc-bg'], '--ba': c.accent || tok['tc-gold'], '--bl': c.light || tok['tc-ink'] }; };
  const logo = (b, w, hh, cls) => logoEl(b.brand || b.id, w, hh, b.colors, b.name, cls, ':' + b.id);
  const ensureLogos = () => loadLogos(() => { if (onView()) K.rerender(); });
  // "דירת גג — שדרת המערב 12": השם לחוד והכתובת לחוד
  const short = (b) => b.name.split(' — ')[0];
  const addr = (b) => b.name.split(' — ')[1] || '';
  const mny = (n) => num(fmtMoney(n));
  // כפתור עם תווית מעורבת (טקסט + סכום ב-LTR)
  const abtn = (parts, on, cls, icon) => { const b = btn('', on, cls, icon); b.querySelector('span').replaceChildren(...parts); return b; };
  const TABS = [['own', 'שלי'], ['biz', 'עסקים'], ['apt', 'דירות'], ['office', 'משרדים'], ['company', 'חברות']];
  let tab = null; // הלשונית הפתוחה (נשמרת עד סגירת הדף)
  let lastView = null; // איזה מסך שלי צויר אחרון (לשחזור המקום ברשימה רק בחזרה מפרטי עסק)

  // ליד העסק? (אז האיסוף מלא, בלי עמלה)
  function isNear(b) {
    const p = U.playerPose && U.playerPose();
    return !!(p && b.x != null && Math.hypot(p.x - b.x, p.z - b.z) <= NEAR_R);
  }
  const net = (b) => (isNear(b) ? Math.floor(b.till) : Math.floor(Math.floor(b.till) * (1 - FEE)));

  function disarm() { armed = null; }

  // ---------- הפעולות ----------
  const bought = (b) => (b.group === 'biz' ? 'קנית את ' + b.name + '!' : b.name + ' — בבעלותך!');
  function buy(b) {
    const r = U.api('economy', 'buy', b.id) || {};
    if (r.ok) { U.toast(bought(b) + ' הקופה תתמלא כל שעה במשחק', { kind: 'ok', icon: 'shop' }); K.refresh(); }
    else { U.toast(r.reason || 'אי אפשר לקנות עכשיו', { kind: 'warn', icon: 'lock' }); K.rerender(); }
  }
  function upgrade(b) {
    const u = U.api('economy', 'nextUpgrade', b.id);
    if (u && U.api('economy', 'upgradeBusiness', b.id)) { U.toast(b.name + ' ברמה ' + u.level + ': +' + fmtMoney(u.add) + ' לשעה', { kind: 'ok', icon: 'upgrades' }); K.refresh(); }
    else U.toast((u && u.reason) || 'אי אפשר לשדרג עכשיו', { kind: 'warn', icon: 'lock' });
  }
  function hire(b, c) {
    if (U.api('economy', 'hire', b.id, c.id)) { U.toast(c.name + ' מתחיל לעבוד ב' + b.name, { kind: 'ok', icon: 'person' }); K.refresh(); }
    else U.toast('אין מספיק כסף — דמי הגיוס ' + fmtMoney(c.fee), { kind: 'warn', icon: 'coin' });
  }
  function navBank() {
    const t = U.api('economy', 'nearestBank');
    if (!t) return;
    U.setGps(t, { user: true, label: 'בנק המפרץ' });
    U.toast('ה-GPS מכוון אל הסניף הקרוב של בנק המפרץ', { kind: 'info', icon: 'nav' });
  }
  function collect(b) {
    const got = U.api('economy', 'collect', b.id, { remote: true }) || 0;
    if (got > 0) U.toast('אספת ' + fmtMoney(got) + ' מ' + b.name + (isNear(b) ? '' : ' (אחרי עמלה)'), { kind: 'ok', icon: 'coin' });
    else U.toast('הקופה של ' + b.name + ' ריקה', { kind: 'info', icon: 'coin' });
    K.refresh();
  }
  function collectAll() {
    const got = U.api('economy', 'collect', null, { remote: true }) || 0;
    if (got > 0) U.toast('אספת מכל הקופות: ' + fmtMoney(got) + ' (אחרי עמלה)', { kind: 'ok', icon: 'coin' });
    else U.toast('הקופות ריקות', { kind: 'info', icon: 'coin' });
    K.refresh();
  }
  // מכירה באישור כפול: הלחיצה הראשונה מבקשת אישור (עד שיוצאים מהמסך), השנייה מוכרת
  function sell(b) {
    if (!armed || armed.id !== b.id) {
      armed = { id: b.id };
      U.toast('לחץ שוב על "מכור" כדי לאשר — תקבל ' + fmtMoney(b.sell), { kind: 'warn', icon: 'shop' });
      K.rerender();
      return;
    }
    disarm();
    if (U.api('economy', 'sellBusiness', b.id)) { U.toast('מכרת את ' + b.name + ' ב-' + fmtMoney(b.sell), { kind: 'ok', icon: 'coin' }); K.refresh(); }
    else { U.toast('המכירה לא הצליחה', { kind: 'warn' }); K.rerender(); }
  }
  function navTo(b) {
    let t = b.x != null ? { x: b.x, z: b.z } : null;
    if (!t) { const p = U.poi(b.poi); if (p) t = { x: p.x, z: p.z }; }
    if (!t) { U.toast('המיקום של ' + b.name + ' לא ידוע', { kind: 'warn' }); return; }
    U.setGps(t, { user: true, label: b.name });
    U.toast('ה-GPS מכוון אל ' + b.name, { kind: 'info', icon: 'nav' });
  }
  function openInfo(b) {
    keepScroll = K.body.scrollTop;
    disarm();
    K.openApp('bizinfo', { id: b.id, title: b.name });
  }

  // ---------- רכיבים ----------
  function till(b, big) {
    const f = b.cap ? Math.min(1, b.till / b.cap) : 0;
    const full = f >= 0.999;
    return h('div', { class: 'bz-till' + (big ? ' big' : '') },
      h('div', { class: 'meter' + (full ? ' warn' : '') }, h('i', { style: { width: Math.round(f * 100) + '%' } })),
      h('div', { class: 'bz-till-t' }, h('span', { text: full ? 'הקופה מלאה' : 'בקופה' }), h('span', { class: 'v' }, mny(b.till), h('small', {}, ' / ', mny(b.cap)))));
  }

  function card(b) {
    const side = b.owned ? h('span', { class: 'pill ok', text: 'שלך' })
      : b.available ? h('span', { class: 'pill gold' }, mny(b.price))
        : h('span', { class: 'pill' }, iconEl('lock', 12, tok['tc-mut']), b.locked && b.reason.startsWith('נפתח') ? 'פרק ' + b.chapter : mny(b.price));
    const head = h('div', { class: 'bz-row' },
      h('div', { class: 'bz-lg' }, logo(b, 66, 44)),
      h('div', { class: 'bz-tx' }, h('b', { text: short(b) }), h('small', { text: [addr(b) || b.type, b.owned && b.level > 1 ? 'רמה ' + b.level : b.group === 'biz' ? b.kind : ''].filter(Boolean).join(' · ') })),
      side);
    const foot = b.owned
      ? [till(b), h('div', { class: 'bz-meta' }, h('span', {}, num('+' + fmtMoney(b.income)), ' לשעה'), h('span', {}, 'הרווחת ', mny(b.earned)))]
      : [h('div', { class: 'bz-meta' }, h('span', {}, 'הכנסה ', mny(b.income), ' לשעה'), h('span', {}, 'מחזיר את עצמו ב-', num(Math.ceil(b.price / Math.max(1, b.income))), ' דק׳ משחק'))];
    return h('button', { class: 'bz-card tc-interactive' + (b.owned ? ' own' : '') + (!b.owned && !b.available ? ' locked' : ''), data: { nav: '1', id: 'b_' + b.id, biz: b.id }, vars: brandVars(b), on: { click: () => openInfo(b) } }, head, ...foot);
  }

  function summary(all) {
    const own = all.filter((b) => b.owned);
    const inc = own.reduce((a, b) => a + (b.income || 0), 0);
    const waiting = own.reduce((a, b) => a + (b.till || 0), 0);
    const netAll = own.reduce((a, b) => a + net(b), 0);
    const stat = (label, val, cls) => h('div', { class: 'bz-stat' + (cls ? ' ' + cls : '') }, h('small', { text: label }), h('b', {}, val));
    const all10 = h('bdi', { dir: 'ltr', class: 'num', text: own.length + '/' + all.length });
    const b2 = btn(waiting > 0 ? 'אסוף הכול מרחוק' : 'הקופות ריקות', () => collectAll(), 'primary bz-collect-all' + (waiting > 0 ? '' : ' dis'), 'coin');
    if (waiting <= 0) b2.disabled = true;
    const st = U.api('economy', 'standing'), nx = st && st.next;
    const rank = st && (st.title || nx) ? h('div', { class: 'bz-rank' },
      h('div', { class: 'bz-rank-t' }, h('b', { text: st.title || 'הנכס הראשון' }), nx ? h('small', {}, 'עוד ', num(nx.n - st.owned), ' ל״' + nx.title + '״ · ', mny(nx.bonus)) : h('small', { text: 'הכול שלך' })),
      h('div', { class: 'meter' }, h('i', { style: { width: Math.round(nx ? Math.max(0, Math.min(1, (st.owned - st.from) / (nx.n - st.from))) * 100 : 100) + '%' } }))) : null;
    return h('div', { class: 'bz-sum' },
      rank, h('div', { class: 'bz-stats' }, stat('נכסים', all10), stat('הכנסה לשעה', mny(inc), 'ok'), stat('בקופות', mny(waiting), 'gold')),
      own.length ? h('div', { class: 'bz-sum-act' }, b2, h('small', {}, waiting > 0 ? [h('b', {}, 'תקבל ', mny(netAll)), h('br'), 'אחרי עמלה של 10%'] : 'הקופות מתמלאות כל שעה שאתה ער (בשינה העסקים סגורים)')) :
        h('small', { class: 'bz-sum-hint', text: 'קנה נכס, והקופה שלו תתמלא כל שעה במשחק. קונים ליד הדלת או בבנק המפרץ. אוספים בביקור, או מכאן בעמלה של 10%.' }));
  }

  // מה שקורה עכשיו באחד העסקים (economy/live.js): משלוח, תקלה או לקוח גדול — מטפלים במקום עצמו; בתקלה אפשר גם טכנאי
  function eventCard(id) {
    const e = U.api('economy', 'businessEvent');
    if (!e || (id && e.id !== id)) return [];
    const acts = h('div', { class: 'bz-ev-acts' }, btn('נווט לשם', () => { U.setGps({ x: e.x, z: e.z }, { user: true, label: e.name }); U.toast('ה-GPS מכוון אל ' + e.name, { kind: 'info', icon: 'nav' }); }, 'primary', 'nav'));
    if (e.technician) acts.append(abtn(['טכנאי ב-', mny(e.technician)], () => { if (U.api('economy', 'callTechnician')) K.refresh(); else U.toast('אין מספיק כסף לטכנאי', { kind: 'warn', icon: 'coin' }); }, 'bz-tech', 'wrench'));
    return [h('div', { class: 'ph-card bz-ev', data: { event: e.kind } }, h('div', { class: 'bz-ev-h' }, iconEl(e.kind === 'fault' ? 'wrench' : e.kind === 'customer' ? 'person' : 'shop', 20, tok['tc-gold']), h('b', { text: e.name })), h('small', { text: e.text }), acts)];
  }
  // השדרוג הבא: שלוש רמות, כל אחת מוסיפה רבע מההכנסה
  function grow(b) {
    const u = U.api('economy', 'nextUpgrade', b.id), max = 3;
    const dots = h('span', { class: 'bz-lv' }, ...Array.from({ length: max }, (_, i) => h('i', { class: i < b.level ? 'on' : '' })));
    const box = h('div', { class: 'ph-card bz-grow' }, h('div', { class: 'bz-box-h' }, h('b', { text: 'רמה ' + b.level }), dots));
    if (u) {
      box.append(h('small', {}, 'שדרוג לרמה ', num(u.level), ': עוד ', mny(u.add), ' לשעה. מחזיר את עצמו ב-', num(Math.round(u.price / u.add)), ' דק׳ משחק'));
      const ub = abtn(['שדרג ב-', mny(u.price)], () => upgrade(b), 'bz-up' + (u.reason ? ' dis' : ''), u.reason ? 'lock' : 'upgrades');
      if (u.reason) ub.disabled = true;
      box.append(ub);
    } else box.append(h('small', { text: 'הרמה הגבוהה ביותר — הכול חדש ומשודרג' }));
    return [box];
  }
  // העובד: אחד בכל עסק, שלושה מועמדים. "עד" — כמה ההכנסה עולה אחרי השכר שלו
  function staff(b) {
    const C = U.api('economy', 'candidates', b.id) || [];
    if (!C.length) return [];
    return [h('div', { class: 'ph-card bz-staff' }, h('div', { class: 'bz-box-h' }, h('b', { text: 'העובד' }), b.worker ? null : h('small', { text: 'בוחרים אחד מהשלושה' })),
      ...C.map((c) => {
        const on = b.worker === c.id;
        return h('button', { class: 'bz-man tc-interactive' + (on ? ' on' : ''), data: { nav: '1', id: 'w_' + c.id, worker: c.id }, on: { click: () => { if (!on) hire(b, c); } } },
          iconEl('person', 22, on ? tok['tc-ok'] : tok['tc-mut']),
          h('span', { class: 'bz-tx' }, h('b', { text: c.name + ' · ' + c.trait }), h('small', { text: c.desc })),
          on ? h('span', { class: 'pill ok', text: 'עובד כאן' }) : h('span', { class: 'bz-man-r' }, h('b', {}, num('+' + fmtMoney(c.add)), ' לשעה'), h('small', {}, 'גיוס ', mny(c.fee))));
      }))];
  }

  // ---------- המסכים ----------
  function listView() {
    ensureLogos();
    const all = list();
    if (!all.length) return [empty('shop', 'עסקים למכירה יופיעו כאן: קנייה אחת — הכנסה קבועה כל שעה במשחק.')];
    const own = all.filter((b) => b.owned);
    const n = (g) => all.filter((b) => b.group === g).length;
    if (!tab) tab = own.length ? 'own' : 'biz';
    const out = [...eventCard(), summary(all), h('div', { class: 'bz-tabs' }, ...TABS.map(([id, name]) => {
      const cnt = id === 'own' ? own.length : n(id);
      return h('button', { class: 'bz-tab tc-interactive' + (tab === id ? ' on' : ''), data: { nav: '1', id: 'tab_' + id, tab: id }, on: { click: () => { tab = id; keepScroll = 0; K.rerender(); } } }, h('span', { text: name }), h('small', {}, num(cnt)));
    }))];
    const show = tab === 'own' ? own : all.filter((b) => b.group === tab).sort((a, b) => (b.owned - a.owned) || (b.available - a.available) || (a.chapter - b.chapter) || (a.price - b.price));
    if (!show.length) out.push(empty('shop', 'עוד אין לך נכסים. הראשון עולה פחות מ-₪500, ומחזיר את עצמו תוך שעת משחק אחת.'));
    let lock = 0;
    for (const b of show) {
      if (b.locked && b.chapter !== lock) { lock = b.chapter; out.push(h('div', { class: 'bz-lock' }, iconEl('lock', 14, tok['tc-mut']), h('span', { text: b.reason }))); }
      out.push(card(b));
    }
    if (keepScroll && lastView === 'bizinfo') { const s = keepScroll; requestAnimationFrame(() => { K.body.scrollTop = s; }); }
    keepScroll = 0;
    lastView = 'business';
    disarm();
    return out;
  }

  function infoView(v) {
    ensureLogos();
    lastView = 'bizinfo';
    if (armed && armed.id !== v.id) disarm();
    const b = list().find((x) => x.id === v.id);
    if (!b) return [empty('shop', 'העסק לא נמצא')];
    const out = [];
    out.push(h('div', { class: 'bz-hero', vars: brandVars(b) },
      h('div', { class: 'bz-hero-lg' }, logo(b, 296, 172, 'bz-logo big')),
      h('div', { class: 'bz-hero-tx' },
        h('div', { class: 'bz-hero-n' }, h('b', { text: short(b) }), b.owned ? h('span', { class: 'pill ok', text: 'שלך' }) : null),
        h('small', { text: [addr(b), b.type, b.group === 'biz' ? 'עסק ' + b.kind : ''].filter(Boolean).join(' · ') }),
        b.slogan ? h('div', { class: 'bz-slogan', text: '״' + b.slogan + '״' }) : null)));
    if (b.owned) out.push(...eventCard(b.id));
    if (b.owned) out.push(h('div', { class: 'ph-card bz-till-card' }, till(b, true)));
    const acts = h('div', { class: 'bz-acts' });
    if (!b.owned) {
      const can = b.available, here = can && U.api('economy', 'canBuyHere', b.id);
      if (can && !here) {
        acts.append(btn('נווט ל' + (b.group === 'biz' ? 'עסק' : 'מקום') + ' כדי לקנות', () => navTo(b), 'primary bz-go', 'nav'));
        acts.append(h('div', { class: 'bz-reason soft' }, iconEl('pin', 14, tok['tc-mut']), h('span', {}, 'קונים ליד הדלת, או בסניף של בנק המפרץ · ', mny(b.price))));
        acts.append(btn('נווט לבנק הקרוב', navBank, 'bz-bank', 'nav'));
      } else {
        const bb = abtn(can ? ['קנה ב-', mny(b.price)] : ['קנה'], () => buy(b), 'primary bz-buy' + (can ? '' : ' dis'), can ? 'shop' : 'lock');
        if (!can) bb.disabled = true;
        acts.append(bb);
      }
      if (!can && b.reason) acts.append(h('div', { class: 'bz-reason' }, iconEl('lock', 14, tok['tc-warn']), h('span', { text: b.reason + (b.reason === 'אין מספיק כסף' ? ' — חסרים ' + fmtMoney(b.price - money()) : '') })));
    } else {
      const n = net(b), near = isNear(b);
      const cb = abtn(b.till > 0 ? ['אסוף ', mny(n)] : ['הקופה ריקה'], () => collect(b), 'primary bz-collect' + (b.till > 0 ? '' : ' dis'), 'coin');
      if (!(b.till > 0)) cb.disabled = true;
      acts.append(cb);
      if (b.till > 0) acts.append(h('div', { class: 'bz-fee' }, near ? 'אתה במקום — בלי עמלה' : ['בקופה ', mny(b.till), ' · עמלה מרחוק 10%: ', mny(b.till - n)]));
      const isArmed = armed && armed.id === b.id;
      acts.append(abtn(isArmed ? ['בטוח? לחץ שוב — תקבל ', mny(b.sell)] : ['מכור ב-', mny(b.sell)], () => sell(b), 'danger bz-sell' + (isArmed ? ' armed' : ''), 'close'));
    }
    if (b.owned || !b.available || U.api('economy', 'canBuyHere', b.id)) acts.append(btn(b.group === 'biz' ? 'נווט לעסק' : 'נווט למקום', () => navTo(b), 'bz-nav', 'nav'));
    out.push(acts);
    if (b.owned) out.push(...grow(b), ...staff(b));
    if (b.note) out.push(h('div', { class: 'bz-note' }, iconEl('pin', 16, tok['tc-mut']), h('span', { text: b.note })));
    const kv = (k, val, cls) => h('div', { class: 'bz-kv' + (cls ? ' ' + cls : '') }, h('small', { text: k }), h('b', {}, val));
    out.push(h('div', { class: 'bz-grid' },
      kv(b.owned ? 'שווי במכירה' : 'מחיר', mny(b.owned ? b.sell : b.price)),
      kv('הכנסה לשעה', mny(b.income), 'ok'),
      kv('תקרת הקופה', mny(b.cap)),
      kv('הרווחת ממנו', mny(b.earned), 'gold')));
    const twins = list().filter((x) => x.id !== b.id && x.building === b.building);
    if (twins.length) { out.push(sec('באותו בניין')); for (const x of twins) out.push(card(x)); }
    return out;
  }

  return {
    views: { business: listView, bizinfo: infoView },
    onClose() { disarm(); keepScroll = 0; },
    onEvent(type) {
      if (!onView()) return;
      if (type.startsWith('business:') || type === 'money:changed' || type === 'clock:hour') K.refresh();
    },
  };
}
