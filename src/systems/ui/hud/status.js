// r7-hud: האשכול שלמעלה מימין — "הארנק" (כסף, דרגה ו-XP, נכסים ועסקים) ורמת החיפוש (כוכבים).
// ביצועים: DOM משתנה רק כשערך משתנה. המונה הרץ — עד 30 פעמים בשנייה ורק בזמן הספירה. האנימציות — transform/opacity ב-CSS.
// הנתונים: economy.money (דרך money:changed), economy.career (דרגה כללית — סכום ה-XP של העבודות), economy.businesses.
import { h, nf, clamp, lerp } from '../dom.js';
import { iconEl } from '../icons.js';

const FLOAT_MS = 1700;
const ROLL_S = 0.85;

export function createStatus(U) {
  const { tok } = U;
  const safe = (...a) => (U.api ? U.api(...a) : undefined);

  // ---- הכסף
  const amt = h('div', { class: 'amt num', dir: 'ltr', text: '0' });
  const coin = h('div', { class: 'coin' }, h('b', { text: '₪' }), h('i', { class: 'shine' }));
  const flash = h('i', { class: 'w-flash' });
  const floats = h('div', { class: 'w-floats' });
  const setAmt = (v) => { const t = nf.format(v), l = t.length > 10; if (l !== amt.classList.contains('long')) amt.classList.toggle('long', l); amt.textContent = t; }; // מ-100 מיליון — אותיות קטנות יותר, שלא יצא מהכרטיס
  const moneyRow = h('div', { class: 'w-money' }, coin, amt, flash, floats);

  // ---- הדרגה
  const rkNum = h('b', { text: '1' });
  const rkRing = h('div', { class: 'rk-ring' }, h('i'), rkNum);
  const rkName = h('span', { class: 'rk-name', text: '' });
  const rkLvl = h('span', { class: 'rk-lvl', text: '' });
  const rkXp = h('span', { class: 'rk-xp num', dir: 'ltr', text: '' });
  const rkFill = h('i');
  const rkBar = h('div', { class: 'rk-ln' }, rkFill);
  const rankRow = h('div', { class: 'w-rank' }, rkRing, h('div', { class: 'rk-body' }, h('div', { class: 'rk-top' }, rkName, rkLvl, rkXp), rkBar));

  // ---- הנכסים (לחיצה — הרחבה; כשהטלפון פתוח — מורחב מעצמו)
  const asN = h('span', { class: 'as-n' });
  const asRate = h('span', { class: 'as-rate' });
  const chev = h('i', { class: 'chev' });
  const assetsRow = h('div', { class: 'w-assets tc-interactive', title: 'הדברים שלי' }, h('span', { class: 'as-ico' }, iconEl('shop', 16, tok['tc-gold'])), asN, asRate, chev);
  const list = h('div', { class: 'w-list' });

  const wallet = h('div', { class: 'wallet glass tc-card' }, moneyRow, rankRow, assetsRow, list);

  // ---- הכוכבים
  const starEls = [];
  const starsRow = h('div', { class: 'stars' });
  for (let i = 0; i < 5; i++) { const s = h('span', { class: 'star' }, h('i', { class: 'st-b' }), h('i', { class: 'st-f' })); starEls.push(s); starsRow.append(s); }
  const wanted = h('div', { class: 'wanted idle' }, h('i', { class: 'lights' }), starsRow);

  const root = h('div', { class: 'hud-tr hide-cine' }, wallet, wanted);

  const S = {
    money: null, shown: 0, from: 0, t: 1, rollAcc: 0, dir: 0,
    career: null, careerDirty: true, careerAge: 0, xpShown: -1,
    assetsDirty: true, assetsAge: 0, assets: { n: -1, rate: -1 }, expanded: false, manual: false, listAge: 0, listKey: '',
    wanted: 0, floatsLive: [],
  };

  // ===== כסף =====
  function setMoney(v, delta, reason) {
    v = Math.round(v || 0);
    if (S.money == null || reason === 'load') { S.money = v; S.shown = v; S.t = 1; setAmt(v); return; }
    if (v === S.money && !delta) return;
    S.from = S.shown;
    S.money = v;
    S.t = 0;
    const d = delta != null ? Math.round(delta) : 0;
    if (!d) return;
    const income = typeof reason === 'string' && /^business:/.test(reason);
    const dir = d > 0 ? 'up' : 'down';
    // צבע לפי הכיוון: המספר נצבע בזמן הספירה, והכרטיס מקבל הבזק (שכבה שקופה — רק opacity)
    amt.classList.remove('up', 'down');
    amt.classList.add(dir);
    S.dir = d > 0 ? 1 : -1;
    pulse(flash, income ? 'income' : dir);
    if (income) pulse(coin, 'spin');
    floatText(moneyRow, (d > 0 ? '+' : '−') + '₪' + nf.format(Math.abs(d)), income ? 'income' : dir, 'money');
  }
  // הבזק עדין של הכנסה מעסק (business:income — אחרי money:changed): שם העסק מתחת לסכום הצף
  function income(name, amount) {
    pulse(coin, 'spin');
    const live = S.floatsLive.find((f) => f.kind === 'money' && f.cls === 'income' && performance.now() - f.t0 < 1200); // אותו סכום שכבר צף (במחשב איטי שני האירועים מגיעים בהפרש) — מוסיפים לו שם, לא מציגים פעמיים
    if (live && name && !el0(live)) live.el.append(h('small', { text: name }));
    else if (!live) floatText(moneyRow, '+₪' + nf.format(Math.round(amount || 0)), 'income', 'money', name);
  }

  // טקסט צף (+₪500 / +40 XP). רצף מהיר באותו כיוון — מתאחד לאחד (בלי ספאם); עד 3 על המסך
  const el0 = (f) => f.el.querySelector('small');
  function floatText(host, text, cls, kind, sub) {
    const now = performance.now();
    const last = S.floatsLive[S.floatsLive.length - 1];
    if (last && last.kind === kind && last.cls === cls && now - last.t0 < 450 && last.sum != null) {
      // איחוד: סכום חדש
      const n = parseInt(String(text).replace(/[^\d]/g, ''), 10) || 0;
      last.sum += n;
      last.span.textContent = text.replace(/[\d,]+/, nf.format(last.sum));
      if (sub && !el0(last)) last.el.append(h('small', { text: sub }));
      return;
    }
    while (S.floatsLive.length >= 3) { const f = S.floatsLive.shift(); f.el.remove(); clearTimeout(f.tm); }
    const span = h('span', { text });
    const el = h('div', { class: 'w-float ' + cls, dir: 'ltr' }, span, sub ? h('small', { text: sub }) : null);
    (kind === 'xp' ? rankRow : floats).append(el);
    const rec = { el, span, kind, cls, t0: now, sum: parseInt(String(text).replace(/[^\d]/g, ''), 10) || 0 };
    rec.tm = setTimeout(() => { el.remove(); const i = S.floatsLive.indexOf(rec); if (i >= 0) S.floatsLive.splice(i, 1); }, FLOAT_MS);
    S.floatsLive.push(rec);
  }
  function pulse(el, cls) {
    el.classList.remove('income', 'up', 'down', 'spin', 'go');
    void el.offsetWidth; // מאתחל את האנימציה (רק באירוע, לא בכל פריים)
    el.classList.add(cls, 'go');
  }

  // ===== דרגה ו-XP =====
  function applyCareer(c, silent) {
    if (!c) return;
    const prev = S.career;
    S.career = c;
    const max = c.next == null;
    rkNum.textContent = String(c.rank);
    rkName.textContent = c.name || 'מתחיל';
    rkLvl.textContent = 'דרגה ' + c.rank;
    rkXp.textContent = max ? nf.format(c.xp) + ' XP' : nf.format(c.xp - c.lo) + ' / ' + nf.format(c.next - c.lo) + ' XP';
    const p = clamp(c.progress, 0, 1);
    rkRing.style.setProperty('--p', p.toFixed(3));
    rkFill.style.transform = 'scaleX(' + p.toFixed(3) + ')';
    rankRow.classList.toggle('max', max);
    if (silent || !prev) return;
    const gained = Math.round(c.xp - prev.xp);
    if (gained > 0) { floatText(rankRow, '+' + nf.format(gained) + ' XP', 'xp', 'xp'); pulse(rkRing, 'go'); }
    if (c.rank > prev.rank && U.hud) {
      U.hud.rankBanner({ rank: c.rank, name: c.name, max: c.max });
    }
  }
  function refreshCareer(silent) {
    S.careerDirty = false; S.careerAge = 0;
    const c = safe('economy', 'career');
    if (!c || !Number.isFinite(c.xp)) { rankRow.classList.add('none'); return; }
    rankRow.classList.remove('none');
    const p = S.career;
    if (p && p.xp === c.xp && p.rank === c.rank) return;
    applyCareer(c, silent);
  }

  // ===== נכסים ועסקים =====
  // המספר — מ-economy.holdings, בדיוק כמו בטלפון. המוסך של טורבו (ממשימה 2) הוא שורה ברשימה: לא קונים אותו ואין לו הכנסה, ולכן הוא לא נספר
  const garage = () => !!safe('economy', 'unlocked', 'garage');
  function refreshAssets() {
    S.assetsDirty = false; S.assetsAge = 0;
    const H = safe('economy', 'holdings') || { list: [], n: 0, rate: 0 }, mine = garage(); let { n, rate } = H;
    { const F = safe('city', 'funpark'); if (F && F.own('park')) { n++; rate += F.manage.income(); } } // פארק הטיילת (r8-park): הבעלות נשמרת אצלו
    if (n !== S.assets.n || rate !== S.assets.rate || mine !== S.assets.mine) {
      S.assets = { n, rate, mine };
      asN.textContent = n ? (n === 1 ? 'נכס אחד' : n + ' נכסים') : mine ? 'המוסך של טורבו' : 'אין נכסים עדיין';
      asRate.replaceChildren(...(rate ? [h('bdi', { class: 'num', dir: 'ltr', text: '+₪' + nf.format(rate) }), ' לשעה'] : []));
      assetsRow.classList.toggle('empty', !n && !mine);
    }
    if (S.expanded) renderList(H.list);
  }
  function renderList(all) {
    S.listAge = 0;
    const own = all || (safe('economy', 'holdings') || { list: [] }).list;
    const mine = garage(), F = safe('city', 'funpark'), park = !!(F && F.own('park'));
    const key = (mine ? 'g|' : '') + (park ? 'p' + F.manage.income() + '|' : '') + own.map((b) => b.id + ':' + Math.floor((b.till / Math.max(1, b.cap)) * 20)).join('|');
    if (key === S.listKey) return;
    S.listKey = key;
    if (!own.length && !mine && !park) { list.replaceChildren(h('div', { class: 'wl-empty', text: 'עוד אין לך נכסים — הרשימה בטלפון (P), ב"נכסים"' })); return; }
    const rows = own.slice(0, 5).map((b) => {
      const f = clamp(b.till / Math.max(1, b.cap), 0, 1);
      const bar = h('i'); bar.style.transform = 'scaleX(' + f.toFixed(3) + ')';
      return h('div', { class: 'wl-row' + (f >= 1 ? ' full' : '') },
        h('span', { class: 'wl-dot', vars: { '--c': (b.colors && b.colors.accent) || tok['tc-gold'] } }),
        h('span', { class: 'wl-name', text: b.name }),
        h('span', { class: 'wl-inc' }, h('bdi', { class: 'num', dir: 'ltr', text: '₪' + nf.format(b.income) }), ' לשעה'),
        h('span', { class: 'wl-till', title: 'בקופה' }, bar),
      );
    });
    if (mine) rows.unshift(h('div', { class: 'wl-row' }, h('span', { class: 'wl-dot', vars: { '--c': tok['tc-gold'] } }), h('span', { class: 'wl-name', text: 'המוסך של טורבו' })));
    if (park) rows.push(h('div', { class: 'wl-row' }, h('span', { class: 'wl-dot', vars: { '--c': tok['tc-red'] || tok['tc-gold'] } }), h('span', { class: 'wl-name', text: 'פארק הטיילת' }), h('span', { class: 'wl-inc' }, h('bdi', { class: 'num', dir: 'ltr', text: '₪' + nf.format(F.manage.income()) }), ' לשעה')));
    if (own.length > 5) rows.push(h('div', { class: 'wl-more', text: 'ועוד ' + (own.length - 5) + '…' }));
    rows.push(h('div', { class: 'wl-foot', text: 'הכול — בטלפון (P), ב"הדברים שלי"' }));
    list.replaceChildren(...rows);
  }
  function setExpanded(on) {
    if (S.expanded === on) return;
    S.expanded = on;
    wallet.classList.toggle('open', on);
    if (on) { S.listKey = ''; renderList(); }
  }
  // לחיצה על שורת הנכסים — "הדברים שלי" בטלפון (הרשימה בכרטיס נפתחת יחד עם הטלפון). בלי טלפון (תפריט, סרט) — רק מרחיבים
  assetsRow.addEventListener('click', () => { if (U.api('ui', 'openPhone', 'stuff')) return; S.manual = !S.expanded; setExpanded(!S.expanded); });

  // ===== כוכבים =====
  function setWanted(level, prev) {
    level = clamp(level | 0, 0, 5);
    S.wanted = level;
    starEls.forEach((s, i) => s.classList.toggle('on', i < level));
    wanted.classList.toggle('idle', level === 0);
    if (level > (prev || 0)) pulse(wanted, 'go');
    if (!level) wanted.classList.remove('search');
  }
  function setSearching(on) { wanted.classList.toggle('search', !!on && S.wanted > 0); }

  // ===== כל פריים (מ-hud.frame) — זול: רק חשבון, ונגיעה ב-DOM כשהמספר השתנה =====
  function tick(dt, domTick) {
    if (S.t < 1) {
      S.t = Math.min(1, S.t + dt / ROLL_S);
      S.rollAcc += dt;
      if (S.rollAcc >= 1 / 30 || S.t >= 1) {
        S.rollAcc = 0;
        const e = 1 - Math.pow(1 - S.t, 3);
        const v = Math.round(lerp(S.from, S.money, e));
        if (v !== S.shown || S.t >= 1) { S.shown = v; setAmt(v); }
        if (S.t >= 1) amt.classList.remove('up', 'down');
      }
    }
    if (!domTick) return;
    S.careerAge += 0.1; S.assetsAge += 0.1; S.listAge += 0.1;
    if (S.careerDirty || S.careerAge > 4) refreshCareer(false);
    if (S.assetsDirty || S.assetsAge > 6) refreshAssets();
    // כשהטלפון פתוח — מורחב; כשנסגר — חוזר (אלא אם השחקן פתח בלחיצה)
    const ph = U.rootEl && U.rootEl.dataset.phone === 'on';
    if (ph && !S.expanded) setExpanded(true);
    else if (!ph && S.expanded && !S.manual) setExpanded(false);
    if (S.expanded && S.listAge > 1) renderList();
  }

  return {
    root, setMoney, income, setWanted, setSearching, tick,
    markCareer(silent) { if (silent) refreshCareer(true); else S.careerDirty = true; },
    markAssets() { S.assetsDirty = true; },
    reload() { refreshCareer(true); refreshAssets(); },
    get state() { return S; },
    snapshot: () => ({ money: S.money, wanted: S.wanted, rank: S.career ? S.career.rank : null, xp: S.career ? S.career.xp : null, assets: S.assets.n, perHour: S.assets.rate, expanded: S.expanded }),
  };
}
