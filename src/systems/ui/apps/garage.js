// אפליקציית המוסך של טורבו (דורסת את ה-view המובנה 'garage' של phone.js).
// ארבע לשוניות: שדרוגים · צבע · רכבים · תיקון. לחיצה על פריט → תצוגה לפני קנייה (economy.previewX: המצלמה עוברת
// לרכב המסתובב מול המוסך) והטלפון מתכווץ ל"כרטיס תצוגה" נמוך (data-mode='preview') — קנה / ביטול, וחצים לפריט הבא.
// ליד המוסך (garageView().open), כשפותחים ב-F או מהטלפון — "מסך המוסך": פאנל רחב בצד ימין (data-mode='garage') עם זאב.
// הנתונים כולם מ-economy (garageView, הקטלוגים). עדכון ה-DOM רק באירועים (garage:* / money:changed), לא בכל פריים.
import { logoEl } from '../../../shared/turbo_mark.js';
import './garage.css';
import { takeCar } from './take_car.js';
import { carShot, dropShots } from './car_shot.js';

const TABS = [
  { id: 'upgrades', name: 'שדרוגים', icon: 'upgrades' },
  { id: 'paint', name: 'צבע', icon: 'sliders' },
  { id: 'cars', name: 'הרכבים שלי', icon: 'car' },
  { id: 'repair', name: 'תיקון', icon: 'wrench' },
];
// האייקונים של החלקים (השמות ב-econ.json לא קיימים ב-icons.js — מיפוי לקרובים)
const PART_ICON = { engine: 'gear', brakes: 'target', grip: 'wheel', nitro: 'bolt' };
const PART_PIC = { engine: 'engine', brakes: 'brakedisc', grip: 'tire', nitro: 'nitro' };
const STATS = [['speed', 'מהירות'], ['accel', 'תאוצה'], ['brake', 'בלימה'], ['grip', 'אחיזה'], ['nitro', 'ניטרו']];
const CLASS_NAME = { story: 'הסיפור', city: 'עירונית', work: 'עבודה', offroad: 'שטח', sport: 'ספורט', luxury: 'יוקרה', super: 'מכונית־על' };
const CLASS_TONE = { story: 'ui-tone-teal', city: 'ui-tone-blue', work: 'ui-tone-sand', offroad: 'ui-tone-green', sport: 'ui-tone-red', luxury: 'ui-tone-gold', super: 'ui-tone-orange' };
const KIND_NAME = { upgrade: 'שדרוג', paint: 'צבע', vehicle: 'רכב', rim: 'חישוקים', roof: 'גג' };
// ציור קטן של כל חישוק (r5-careers) — אותם שמות כמו GARAGE_RIMS ב-vehicles/mesh_wheel.js: [מספר חישורים, רוחב, צבע]
const RIM_ART = { alloy: [5, 9, '#cfd5da'], multi: [15, 2.6, '#cfd5db'], ten: [10, 4, '#8e949a'], aero: [5, 15, '#30353a'], steel: [0, 0, '#ece7da'], sport: [5, 6, '#969da5', 1], seven: [7, 6.5, '#d9ab4e'], chrome: [9, 10.5, '#f2f6f9'] };
function rimSvg(id) {
  const [n, w, c, y] = RIM_ART[id] || RIM_ART.alloy;
  let s = '<circle cx="32" cy="32" r="31" fill="#1d1e20"/><circle cx="32" cy="32" r="24" fill="#0d0e10"/><circle cx="32" cy="32" r="13" fill="#6c7176"/>';
  if (!n) s += `<circle cx="32" cy="32" r="23" fill="${c}"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = (k / 8) * Math.PI * 2; return `<circle cx="${32 + Math.cos(a) * 17}" cy="${32 + Math.sin(a) * 17}" r="2.6" fill="#1a1b1d"/>`; }).join('') + '<circle cx="32" cy="32" r="9" fill="#dfe4e8" stroke="#9aa0a6"/>';
  for (let k = 0; k < n; k++) {
    const d = (k / n) * 360;
    s += y ? `<g transform="rotate(${d} 32 32)"><path d="M29 32L30 20L24 9.6L28 8.6L32 17L36 8.6L40 9.6L34 20L35 32Z" fill="${c}"/></g>` : `<g transform="rotate(${d} 32 32)"><path d="M${32 - w * 0.36} 32L${32 - w / 2} 9L${32 + w / 2} 9L${32 + w * 0.36} 32Z" fill="${c}"/></g>`;
  }
  return s + `<circle cx="32" cy="32" r="23.4" fill="none" stroke="${id === 'aero' ? '#c2c8ce' : c}" stroke-width="2.4"/>` + (n ? `<circle cx="32" cy="32" r="6" fill="${c}"/><circle cx="32" cy="32" r="2.6" fill="#141619"/>` : '');
}
const BACK_KEYS = new Set(['Backspace']);

export default function createGarage(K) {
  const { U, tok, h, num, fmtMoney, iconEl, avatarEl, pic } = K;
  const S = { tab: 'upgrades', pv: null, mode: '', poll: 0 };
  const eco = (fn, ...a) => U.api('economy', fn, ...a);
  const money = (n) => num(fmtMoney(n), 'gr-money');
  const col = (name) => tok[name] || tok['tc-gold'];
  const onGarage = () => { const v = K.view(); return !!(K.isOpen() && v && v.app === 'garage'); };

  function setMode(m) { if (S.mode !== m) { S.mode = m; K.setMode(m); } }

  // ===== תצוגה לפני קנייה =====
  function startPreview(kind, key) {
    let res = null;
    if (kind === 'upgrade') res = eco('previewUpgrade', key);
    else if (kind === 'paint') res = eco('previewPaint', key);
    else if (kind === 'vehicle') res = eco('previewVehicle', key);
    else res = eco('previewStyle', kind, key); // rim | roof
    if (!res) {
      U.toast(kind === 'paint' ? 'כדי לראות צבע — שב ברכב' : 'התצוגה לא זמינה כרגע', { kind: 'warn' });
      return;
    }
    S.pv = { kind, key, res, stage: !!eco('preview') };
    K.rerender('pv_buy'); // F קונה מיד; בחזרה לרשימה — הסימון על אותו פריט
  }
  const itemId = (pv) => ({ upgrade: 'u_', paint: 'p_', vehicle: 'v_' })[pv.kind] + pv.key;
  function endPreview(rer = true) {
    if (!S.pv) return;
    const at = itemId(S.pv); S.pv = null;
    eco('endPreview');
    if (rer) K.rerender(at);
  }
  // הפריט הבא / הקודם ברשימה (צבע ורכבים) — בלי לצאת מהתצוגה
  function stepPreview(d) {
    const pv = S.pv;
    if (!pv || pv.kind === 'upgrade') return;
    const list = pv.kind === 'rim' || pv.kind === 'roof' ? (((eco('styleCatalog') || {})[pv.kind + 's']) || []).map((c) => c.id) : pv.kind === 'paint' ? (eco('paintCatalog') || []).map((c) => c.id) : ((eco('garageView') || {}).vehicles || []).map((c) => c.id);
    if (!list.length) return;
    const cur = pv.kind === 'paint' ? (eco('paintCatalog') || []).findIndex((c) => c.id === pv.key || c.hex === pv.res.color) : list.indexOf(pv.key);
    const next = list[((cur < 0 ? 0 : cur) + d + list.length) % list.length];
    startPreview(pv.kind, next);
  }
  function buy() {
    const pv = S.pv;
    if (!pv) return;
    const live = eco('preview');
    let ok = false;
    if (live) ok = !!eco('confirmPreview');
    else if (pv.kind === 'upgrade') ok = !!eco('buyUpgrade', pv.key);
    else if (pv.kind === 'vehicle') ok = !!eco('buyVehicle', pv.key);
    else if (pv.kind === 'rim' || pv.kind === 'roof') ok = !!eco('buyStyle', pv.kind, pv.key);
    else if (pv.kind === 'paint') { const vid = U.api('player', 'vehicle'); ok = !!(vid && eco('paint', vid, pv.key)); }
    if (ok) {
      const nm = pv.kind === 'upgrade' ? partTitle(pv.key, pv.res.level) : pv.res.name;
      U.toast(pv.kind === 'vehicle' ? 'קנית: ' + nm + '! הוא מחכה בחניה מול המוסך' : pv.kind === 'paint' ? 'נצבע: ' + nm : pv.kind === 'roof' ? 'הגג נצבע: ' + nm : 'הותקן: ' + nm, { kind: 'ok', icon: pv.kind === 'paint' ? 'check' : pv.kind === 'vehicle' ? 'key' : 'upgrades' });
      S.pv = null;
      if (live) eco('endPreview');
      K.rerender(itemId(pv));
    } else {
      U.toast(pv.res.reason || 'אין מספיק כסף', { kind: 'warn' });
    }
  }
  function takeOut(id) { return takeCar(U, id, { before: () => endPreview(false), done: () => K.close(), stay: () => K.rerender() }); }
  // הקטלוג, גם מהטלפון (r7-dealer): אותו מסך רכבים, אבל הכפתור רק מסמן את הסוכנות במפה — קונים שם
  function openTune() { if (!U.api('ui', 'tuneHall', {})) U.toast('אי אפשר לפתוח את המסך עכשיו', { kind: 'warn' }); }
  function openCatalog() { U.api('ui', 'carHall', { place: 'הקטלוג של סוכנות הרכב', title: 'כל הרכבים', buyWord: 'לסמן את הסוכנות במפה', buy: () => { U.api('ui', 'closeCarHall'); toDealer(); return false; } }); }
  // לקנות רכב — בסוכנות הרכב: מסמנים אותה במפה. עד שיש סוכנות בעיר (נקודה 'car_dealer') — המסך נפתח מכאן
  function toDealer() {
    const p = U.poi && U.poi('car_dealer');
    if (p) { U.setGps({ x: p.x, z: p.z }, { user: true, label: p.name || 'סוכנות הרכב' }); U.toast('סוכנות הרכב מסומנת במפה — ה-GPS מוביל לשם', { kind: 'ok', icon: 'nav' }); return; }
    U.api('ui', 'carHall', { place: 'המוסך של טורבו', title: 'רכבים' });
  }
  const partTitle = (part, level) => {
    const c = (eco('upgradeCatalog') || []).find((x) => x.part === part && x.level === level);
    return c ? c.name + ' · ' + c.title : part;
  };

  // ===== רכיבים =====
  const tbtn = (text, on, cls = '', icon, id) => h('button', { class: 'gr-btn tc-interactive ' + cls, data: { nav: '1', id: id || '' }, on: { click: on } },
    icon ? iconEl(icon, 18, cls.includes('primary') ? tok['tc-bg'] : tok['tc-ink'], 'ico', 2.2) : null, h('span', { text }));

  // פסי נתונים: before (אפור־כחול) ו-after (ההפרש בזהב) + המספר
  function statBars(before, after, compact) {
    if (!before) return null;
    return h('div', { class: 'gr-stats' + (compact ? ' compact' : '') }, ...STATS.map(([k, label]) => {
      const b = Math.max(0, Math.min(100, before[k] || 0));
      const a = after ? Math.max(0, Math.min(100, after[k] || 0)) : b;
      const d = a - b;
      return h('div', { class: 'gr-stat' },
        h('span', { class: 'l', text: label }),
        h('div', { class: 'gauge' }, h('i', { class: 'b', style: { width: Math.min(a, b) + '%' } }), d > 0 ? h('i', { class: 'd', style: { left: b + '%', width: d + '%' } }) : null),
        h('span', { class: 'v' }, num(String(a)), d > 0 ? num('+' + d, 'up') : null));
    }));
  }
  function lockLine(reason) { return reason ? h('div', { class: 'gr-lock' }, iconEl('lock', 14, tok['tc-warn'], 'ico', 2.2), h('span', { text: reason })) : null; }
  function swatch(hex, size, cls = '') { return h('i', { class: 'gr-sw ' + cls, style: { background: hex, width: size + 'px', height: size + 'px' } }); }

  // ===== הכותרת: "המוסך של טורבו" (במסך המוסך) או רצועה קטנה (בטלפון) =====
  // משלב 4 המוסך יושב במתחם החדש, ומשלב 5 — במטה
  const placeText = () => { const n = Number(U.api('growth', 'stage')) || 1; return n >= 5 ? 'המטה · כביש הטבעת' : n >= 4 ? 'המתחם · כביש הטבעת' : 'העיר העתיקה · מאז 1974'; };
  function zeevLine(gv) {
    const v = gv.vehicle;
    if (!gv.unlocked.garage) return 'המוסך עוד סגור. קודם תכיר את העיר — אחר כך נדבר על מנועים.';
    if (v && v.damage > 0.35) return 'אוי, מה עשית לה? תשאיר אותה אצלי רבע שעה.';
    if (!gv.unlocked.upgrades) return 'כיוונון קטן, רפידות חדשות, צבע טרי — זה מה שיש לי בינתיים.';
    if (gv.money > 5000) return 'יש כסף בכיס? יש לי בדיוק את המנוע בשבילך.';
    return 'בוא, תסתכל. כל בורג פה עבר דרך הידיים שלי.';
  }
  function header(gv, wide) {
    const zeev = U.char('zeev');
    if (wide) {
      return h('div', { class: 'gr-hero' },
        h('div', { class: 'top' },
          avatarEl(zeev, 58, { glow: true }),
          h('div', { class: 'tt' }, h('small', { text: placeText() }), h('b', { text: 'המוסך של טורבו' })), logoEl('emblem', 46),
          h('button', { class: 'gr-x tc-interactive', title: 'סגירה', data: { nav: '1', id: 'g_close' }, on: { click: () => K.close() } }, iconEl('close', 18, tok['tc-ink'], 'ico', 2.4))),
        h('div', { class: 'say' }, h('b', { text: (zeev && zeev.short) || 'זאב' }), h('span', { text: zeevLine(gv) })),
        h('div', { class: 'wallet' }, iconEl('coin', 18, tok['tc-gold'], 'ico', 2), h('span', { text: 'בחשבון' }), money(gv.money)));
    }
    return h('div', { class: 'gr-zeev' }, avatarEl(zeev, 34), h('span', { class: 'z', text: zeevLine(gv) }), logoEl('emblem', 30), money(gv.money));
  }
  function carCard(gv, wide) {
    const v = gv.vehicle;
    if (!v) return h('div', { class: 'gr-card gr-nocar' }, iconEl('car', 26, tok['tc-mut']), h('span', { text: 'כדי לצבוע ולתקן — שב ברכב. שדרוגים ורכבים חדשים — אפשר גם ברגל.' }));
    const cond = Math.round((1 - (v.damage || 0)) * 100);
    return h('div', { class: 'gr-card gr-car' },
      h('div', { class: 'row' },
        v.color ? swatch(v.color, 26, 'cur') : iconEl('car', 26, tok['tc-gold']),
        h('div', { class: 'nm' }, h('b', { text: v.name || 'הרכב שלך' }), h('small', {}, 'מצב ', num(cond + '%'), ' · מהירות מרבית ', num(v.stats ? v.stats.kmh : '—'), ' קמ"ש'))),
      wide ? statBars(v.stats, null, true) : null);
  }
  function tabs() {
    return h('div', { class: 'gr-tabs' }, ...TABS.map((t) => h('button', {
      class: 'gr-tab tc-interactive' + (S.tab === t.id ? ' on' : ''), data: { nav: '1', id: 'tab_' + t.id, ...(S.tab === t.id ? { first: '1' } : {}) },
      on: { click: () => { if (S.tab !== t.id) { S.tab = t.id; K.rerender(); } } },
    }, iconEl(t.icon, 18, S.tab === t.id ? tok['tc-gold'] : tok['tc-mut'], 'ico', 2.1), h('span', { text: t.name }))));
  }

  // ===== הלשוניות =====
  function upgradesTab(gv) {
    const cat = eco('upgradeCatalog') || [];
    const out = [h('button', { class: 'gr-row dealer tc-interactive', data: { nav: '1', id: 'g_tune' }, on: { click: openTune } }, h('span', { class: 'cic' }, iconEl('wheel', 24, tok['tc-gold'], 'ico', 2)), h('div', { class: 'tx' }, h('b', { text: 'לשדרג את הרכב' }), h('small', { text: 'חישוקים, ספוילר, גג, פנסים, עטיפות וביצועים. רואים הכול על הרכב' })), iconEl('back', 18, tok['tc-gold'], 'ico', 2.4))];
    if (!gv.unlocked.upgrades) out.push(h('div', { class: 'gr-note' }, iconEl('lock', 16, tok['tc-warn'], 'ico', 2.2), h('span', { text: 'השדרוגים הגדולים נפתחים במשימה 8 — השדרוג של שבתאי. רמה 1 — כבר עכשיו.' })));
    for (const u of gv.upgrades) {
      const levels = cat.filter((c) => c.part === u.part).sort((a, b) => a.level - b.level);
      const next = u.next;
      const maxed = u.level >= u.max;
      const side = maxed ? h('span', { class: 'pill ok', text: 'מקסימום' }) : next ? h('span', { class: 'gr-price' + (next.available ? '' : ' dim') }, money(next.price)) : null;
      const card = h('button', { class: 'gr-upg tc-interactive' + (maxed ? ' maxed' : ''), data: { nav: '1', id: 'u_' + u.part }, on: { click: () => { if (maxed) U.toast(u.name + ' — ברמה המרבית', { kind: 'info' }); else startPreview('upgrade', u.part); } } },
        h('div', { class: 'hd' },
          pic(PART_PIC[u.part] || 'cog', null, 'gr-pic'),
          h('div', { class: 'nm' }, h('b', { text: u.name }), h('small', { text: u.desc || '' })),
          h('div', { class: 'rt' }, h('span', { class: 'dots' }, ...[1, 2, 3].map((i) => h('i', { class: i <= u.level ? 'on' : '' }))), side)),
        h('div', { class: 'lv' }, ...levels.map((L) => h('div', { class: 'l' + (L.owned ? ' own' : L.level === u.level + 1 ? ' nx' : '') },
          h('span', { class: 'n' }, num(String(L.level))),
          h('span', { class: 't', text: L.title || L.name }),
          L.owned ? h('span', { class: 's ok' }, iconEl('check', 13, tok['tc-ok'], 'ico', 2.6), 'מותקן')
            : L.reason && L.reason !== 'אין מספיק כסף' && L.reason !== 'קודם הרמה הקודמת' ? h('span', { class: 's lock', title: L.reason }, iconEl('lock', 12, tok['tc-mut'], 'ico', 2.4), h('span', { text: L.reason }))
              : h('span', { class: 's pr' }, money(L.price))))),
        next && next.reason && !maxed ? lockLine(next.reason) : null);
      out.push(card);
    }
    return out;
  }

  function paintTab(gv, wide) {
    const all = gv.paints || [];
    const cur = gv.vehicle && gv.vehicle.color ? String(gv.vehicle.color).toLowerCase() : '';
    const mine = gv.vehicle && gv.vehicle.type; // הרכב שלך עצמו, בכל צבע
    const base = all.filter((c) => !c.special);
    const sp = all.filter((c) => c.special);
    const out = [];
    if (!gv.vehicle) out.push(h('div', { class: 'gr-note' }, iconEl('car', 16, tok['tc-warn'], 'ico', 2.2), h('span', { text: 'הצביעה — על הרכב שאתה נוהג בו. שב ברכב ובוא.' })));
    out.push(h('div', { class: 'gr-sec' }, h('span', { text: 'הקלאסיקות' }), h('small', {}, num(base.length), ' צבעים · ', money(base[0] ? base[0].price : 0), ' לצביעה')));
    out.push(h('div', { class: 'gr-swatches' + (wide ? ' wide' : '') }, ...base.map((c) => h('button', {
      class: 'gr-swb tc-interactive' + (cur === c.hex.toLowerCase() ? ' cur' : '') + (c.locked ? ' locked' : ''), title: c.name + (c.reason ? ' — ' + c.reason : ''), data: { nav: '1', id: 'p_' + c.id },
      on: { click: () => startPreview('paint', c.id) },
    }, mine ? carShot(U, { type: mine, color: c.hex, custom: gv.vehicle.custom }, 'sw') : pic('ride', { c: c.hex }, 'gr-pic sw'), h('span', { text: c.name })))));
    out.push(h('div', { class: 'gr-sec' }, h('span', { text: 'הצבעים המיוחדים' }), h('small', {}, num(sp.length), ' צבעים · נפתחים בסיפור')));
    out.push(h('div', { class: 'gr-list' + (wide ? ' two' : '') }, ...sp.map((c) => h('button', {
      class: 'gr-row tc-interactive' + (c.locked ? ' locked' : '') + (cur === c.hex.toLowerCase() ? ' cur' : ''), data: { nav: '1', id: 'p_' + c.id },
      on: { click: () => startPreview('paint', c.id) },
    }, mine ? carShot(U, { type: mine, color: c.hex, custom: gv.vehicle.custom }, 'row') : pic('ride', { c: c.hex }, 'gr-pic row'), h('div', { class: 'tx' }, h('b', { text: c.name }), c.locked ? h('small', { class: 'warn' }, iconEl('lock', 11, tok['tc-warn'], 'ico', 2.4), h('span', { text: c.reason })) : h('small', { text: c.note || 'צבע מיוחד' })),
    c.locked ? null : money(c.price)))));
    return out;
  }

  // חישוקים וגג (r5-careers, economy/style.js)
  function rimEl(id) { const e = h('span', { class: 'gr-rim' }); e.innerHTML = `<svg viewBox="0 0 64 64" width="100%" height="100%">${rimSvg(id)}</svg>`; return e; }
  function styleTab(gv, wide) {
    const c = eco('styleCatalog');
    if (!c || !gv.vehicle) return [h('div', { class: 'gr-note' }, iconEl('car', 16, tok['tc-warn'], 'ico', 2.2), h('span', { text: 'חישוקים וגג — על הרכב שאתה נוהג בו. שב ברכב ובוא.' }))];
    if (!c.ok) return [h('div', { class: 'gr-note' }, iconEl('lock', 16, tok['tc-warn'], 'ico', 2.2), h('span', { text: 'לרכב הזה אי אפשר להחליף חישוקים או גג.' }))];
    const cell = (kind, r, vis) => h('button', { class: 'gr-swb tc-interactive' + (r.on ? ' cur' : ''), title: r.name, data: { nav: '1', id: kind + '_' + r.id }, on: { click: () => startPreview(kind, r.id) } }, vis, h('span', { text: r.name }));
    return [
      h('div', { class: 'gr-sec' }, h('span', { text: 'חישוקים' }), h('small', {}, num(c.rims.length), ' סוגים · ', money(c.rims[0] ? c.rims[0].price : 0), ' לסט')),
      h('div', { class: 'gr-swatches rims' + (wide ? ' wide' : '') }, ...c.rims.map((r) => cell('rim', r, rimEl(r.id)))),
      h('div', { class: 'gr-sec' }, h('span', { text: 'צבע הגג' }), h('small', {}, money(c.roofs[1] ? c.roofs[1].price : 0), ' לצביעה')),
      h('div', { class: 'gr-swatches' + (wide ? ' wide' : '') }, ...c.roofs.map((r) => cell('roof', r, swatch(r.hex || (gv.vehicle.color || '#888'), wide ? 44 : 38)))),
    ];
  }

  function carsTab(gv) {
    const mine = (gv.vehicles || []).filter((v) => v.owned);
    const out = [h('button', { class: 'gr-row dealer tc-interactive', data: { nav: '1', id: 'g_dealer' }, on: { click: toDealer } }, h('span', { class: 'cic' }, iconEl('car', 24, tok['tc-gold'], 'ico', 2)), h('div', { class: 'tx' }, h('b', { text: 'לקנות רכב: סוכנות הרכב' }), h('small', { text: U.poi && U.poi('car_dealer') ? 'לסמן אותה במפה' : 'כל הרכבים, עם תמונות ומחירים' })), iconEl('back', 18, tok['tc-gold'], 'ico', 2.4)),
      U.poi && U.poi('car_dealer') ? h('button', { class: 'gr-row dealer tc-interactive', data: { nav: '1', id: 'g_catalog' }, on: { click: openCatalog } }, h('span', { class: 'cic' }, iconEl('eye', 24, tok['tc-gold'], 'ico', 2)), h('div', { class: 'tx' }, h('b', { text: 'הקטלוג של הסוכנות' }), h('small', { text: 'כל הרכבים בתמונות, לראות בלבד. הקנייה בסוכנות' }))) : null,
      h('div', { class: 'gr-sec' }, h('span', { text: 'הרכבים שלך' }), h('small', {}, num(String(mine.length))))];
    out.push(h('div', { class: 'gr-cars' }, ...mine.map((v) => {
      const T = eco('takeInfo', v.id) || {}, note = T.garage ? 'מחכה במוסך — לנווט לשם' : T.reason || (T.fee > 0 ? 'מושבת · גרירה ותיקון ' + fmtMoney(T.fee) : T.far ? 'להביא אותו לכאן' : 'להוציא');
      return h('button', { class: 'gr-mine tc-interactive', data: { nav: '1', id: 'v_' + v.id }, on: { click: () => takeOut(v.id) } }, carShot(U, v, 'mine'), h('b', { text: v.name }), h('small', { class: T.fee > 0 ? 'warn' : '', text: note }));
    })));
    return out;
  }

  function repairTab(gv) {
    const v = gv.vehicle;
    if (!v) return [h('div', { class: 'gr-note' }, iconEl('car', 16, tok['tc-warn'], 'ico', 2.2), h('span', { text: 'אין רכב לתקן — שב ברכב ובוא למוסך.' }))];
    const d = v.damage || 0;
    const cond = Math.round((1 - d) * 100);
    const cost = v.repairCost || 0;
    const tone = d > 0.6 ? 'red' : d > 0.3 ? 'warn' : 'ok';
    const word = d > 0.6 ? 'במצב קשה' : d > 0.3 ? 'צריך טיפול' : d > 0.02 ? 'שריטות קטנות' : 'כמו חדש';
    return [
      h('div', { class: 'gr-card gr-repair' },
        h('div', { class: 'big' }, h('div', { class: 'pc ' + tone }, num(cond + '%')), h('div', {}, h('b', { text: v.name }), h('small', { text: 'מצב הרכב · ' + word }))),
        h('div', { class: 'meter ' + tone }, h('i', { style: { width: cond + '%' } })),
        h('div', { class: 'cost' }, h('span', { text: cost > 0 ? 'מחיר התיקון' : 'אין מה לתקן' }), cost > 0 ? money(cost) : iconEl('check', 18, tok['tc-ok'], 'ico', 2.6)),
        h('div', { class: 'acts' }, tbtn(cost > 0 ? 'תקן עכשיו' : 'הרכב תקין', () => {
          if (!(cost > 0)) return;
          if (eco('repairCost', v.vid) !== cost) { U.toast('הנזק השתנה — המחיר עודכן', { kind: 'info', icon: 'wrench' }); K.rerender(); return; } // יורד רק המחיר שמוצג
          if (eco('repair', v.vid)) { U.toast('הרכב תוקן — כמו חדש', { kind: 'ok', icon: 'wrench' }); K.rerender(); }
          else U.toast(!gv.unlocked.garage ? 'המוסך עוד סגור' : Number(U.api('police', 'wanted')) > 0 ? 'אי אפשר לתקן בזמן מרדף — קודם להתחמק' : 'אין מספיק כסף לתיקון', { kind: 'warn' });
        }, cost > 0 ? 'primary' : 'dis', 'wrench', 'g_repair'))),
      h('div', { class: 'gr-sec' }, h('span', { text: 'הנתונים של הרכב' }), h('small', {}, 'עם השדרוגים שלך')),
      h('div', { class: 'gr-card' }, statBars(v.stats, null)),
    ];
  }

  // ===== כרטיס התצוגה =====
  function previewCard(gv) {
    const pv = S.pv;
    const r = pv.res;
    let title = r.name || '', sub = '', vis = null, body = null, owned = false, price = r.price || 0, reason = r.reason || null;
    let idx = null;
    if (pv.kind === 'upgrade') {
      const u = gv.upgrades.find((x) => x.part === pv.key) || {};
      title = u.name || pv.key;
      sub = r.maxed ? 'ברמה המרבית' : 'רמה ' + r.level + ' · ' + (partTitle(pv.key, r.level).split(' · ')[1] || '');
      vis = h('span', { class: 'gr-pvic' }, iconEl(PART_ICON[pv.key] || 'gear', 30, tok['tc-gold'], 'ico', 2));
      body = statBars(r.before, r.after);
      if (r.maxed) { owned = true; reason = null; } else if (u.next) reason = u.next.reason || null; // לפי הכסף של עכשיו, לא של רגע הפתיחה
    } else if (pv.kind === 'paint') {
      const list = gv.paints || [];
      const i = list.findIndex((c) => c.id === pv.key || c.hex === r.color);
      const c = list[i] || {};
      idx = [i + 1, list.length];
      sub = c.special ? c.note || 'צבע מיוחד' : 'צבע קלאסי';
      vis = swatch(r.color, 44, 'pv');
      if (reason === 'אין מספיק כסף' && gv.money >= price) reason = null; else if (!reason && gv.money < price) reason = 'אין מספיק כסף';
      if (gv.vehicle && gv.vehicle.color && String(gv.vehicle.color).toLowerCase() === String(r.color).toLowerCase()) sub = 'הצבע הנוכחי שלך';
    } else if (pv.kind === 'rim' || pv.kind === 'roof') {
      const list = ((eco('styleCatalog') || {})[pv.kind + 's']) || [], i = list.findIndex((c) => c.id === pv.key), c = list[i] || {};
      idx = [i + 1, list.length];
      owned = !!c.on;
      sub = pv.kind === 'rim' ? 'סט של ארבעה חישוקים' : c.hex ? 'גג בצבע אחר' : 'הצבע של הרכב';
      vis = pv.kind === 'rim' ? rimEl(pv.key) : swatch(c.hex || (gv.vehicle && gv.vehicle.color) || '#888', 44, 'pv');
      if (owned) reason = null; else if (reason === 'אין מספיק כסף' && gv.money >= price) reason = null; else if (!reason && gv.money < price) reason = 'אין מספיק כסף';
    } else {
      const list = gv.vehicles || [];
      const i = list.findIndex((c) => c.id === pv.key);
      const c = list[i] || {};
      idx = [i + 1, list.length];
      owned = !!(c.owned || r.owned);
      reason = owned ? null : c.reason || null;
      sub = (CLASS_NAME[c.class] || '') + (r.stats ? ' · ' : '') + (r.stats ? r.stats.kmh + ' קמ"ש' : '');
      vis = h('span', { class: 'gr-pvic', vars: { '--gr-tone': col(CLASS_TONE[c.class] || 'ui-tone-steel') } }, iconEl('car', 30, col(CLASS_TONE[c.class] || 'ui-tone-steel'), 'ico', 2));
      body = h('div', {}, c.desc ? h('p', { class: 'gr-desc', text: c.desc }) : null, statBars(r.stats, null, true));
    }
    const canBuy = !owned && !reason;
    // רכב שלך: מה יקרה ב"הוצא" — רחוק מהמוסך / מושבת (כמה תעלה הגרירה)
    const T = pv.kind === 'vehicle' && owned ? eco('takeInfo', pv.key) || {} : {};
    if (T.reason) sub = T.reason; else if (T.fee > 0) sub = 'הרכב מושבת · גרירה ותיקון ' + fmtMoney(T.fee);
    const acts = h('div', { class: 'gr-pvacts' },
      pv.kind === 'vehicle' && owned ? tbtn(T.garage ? 'נווט למוסך' : 'הוצא מהמוסך', () => takeOut(pv.key), 'primary', T.garage ? 'nav' : 'key', 'pv_take')
        : owned ? null
          : h('button', { class: 'gr-btn buy tc-interactive primary' + (canBuy ? '' : ' dis'), data: { nav: '1', id: 'pv_buy' }, on: { click: () => (canBuy ? U.sureBuy(pv.kind + ':' + pv.key, price) && buy() : U.toast(reason || 'לא זמין', { kind: 'warn' })) } },
            iconEl(canBuy ? 'check' : 'lock', 18, tok['tc-bg'], 'ico', 2.4), h('span', { text: 'קנה' }), money(price)),
      tbtn(owned && pv.kind !== 'vehicle' ? 'חזרה' : 'ביטול', () => endPreview(), '', 'close', 'pv_cancel'));
    const arrows = idx ? [
      h('button', { class: 'gr-arr prev tc-interactive', title: 'הקודם', data: { nav: '1', id: 'pv_prev' }, on: { click: () => stepPreview(-1) } }, iconEl('back', 20, tok['tc-ink'], 'ico', 2.6)),
      h('button', { class: 'gr-arr next tc-interactive', title: 'הבא', data: { nav: '1', id: 'pv_next' }, on: { click: () => stepPreview(1) } }, iconEl('back', 20, tok['tc-ink'], 'ico', 2.6)),
    ] : [];
    return h('div', { class: 'gr-pv k-' + pv.kind },
      acts, // ראשון ב-DOM (המיקוד של המקלדת נוחת על "קנה"), מוצג למטה (order)
      h('div', { class: 'gr-pvhd' },
        h('span', { class: 'pill gold', text: 'תצוגה · ' + KIND_NAME[pv.kind] }),
        idx ? h('span', { class: 'ix' }, num(idx[0] + '/' + idx[1])) : null,
        h('span', { class: 'wl' }, iconEl('coin', 14, tok['tc-gold'], 'ico', 2), money(gv.money))),
      h('div', { class: 'gr-pvmain' }, ...arrows.slice(0, 1), vis, h('div', { class: 'nm' }, h('b', { text: title }), h('small', { text: sub })),
        owned ? h('span', { class: 'pill ok', text: pv.kind === 'vehicle' ? 'שלך' : 'מותקן' }) : null, ...arrows.slice(1)),
      body,
      reason ? lockLine(reason) : null,
      h('div', { class: 'gr-hint', text: idx ? 'F — לקנות · E — ביטול · ← → — הפריט הבא' : 'F — לקנות · E — ביטול' }));
  }

  // ===== ה-view =====
  function garage(v) {
    if (v && v.tab === 'style') { v.tab = null; setTimeout(openTune, 0); } // הלשונית של גרסה 3: היום — מסך השדרוגים
    if (v && v.tab && TABS.some((t) => t.id === v.tab)) { S.tab = v.tab; v.tab = null; }
    const gv = eco('garageView');
    if (!gv) { setMode(''); return [K.empty('garage', 'המוסך לא זמין כרגע. נסה שוב עוד רגע.')]; }
    if (S.pv) { setMode('preview'); return [previewCard(gv)]; }
    const wide = !!gv.open;
    setMode(wide ? 'garage' : '');
    const out = [header(gv, wide)];
    if (!gv.unlocked.garage) {
      out.push(h('div', { class: 'gr-closed' }, iconEl('lock', 40, tok['tc-mut'], 'ico', 2), h('b', { text: 'המוסך עוד סגור' }), h('small', { text: 'נפתח במשימה 2 — המפתחות' })));
      return out;
    }
    out.push(carCard(gv, wide), tabs());
    const body = S.tab === 'paint' ? paintTab(gv, wide) : S.tab === 'style' ? styleTab(gv, wide) : S.tab === 'cars' ? carsTab(gv) : S.tab === 'repair' ? repairTab(gv) : upgradesTab(gv);
    out.push(h('div', { class: 'gr-in t-' + S.tab }, ...body));
    out.push(h('div', { class: 'gr-hint', text: S.tab === 'cars' ? 'F על רכב — להוציא אותו · E — לצאת' : S.tab === 'repair' ? 'F — לתקן · E — לצאת' : 'F על פריט — רואים אותו על הרכב לפני שקונים · E — לצאת' }));
    return out;
  }

  // המקלדת בתצוגה: Backspace — ביטול (חזרה לרשימה, לא יציאה מהאפליקציה), ← → — הפריט הבא/הקודם.
  // נרשם לפני המאזין של ui (המודול נוצר בתוך createPhone, לפני ש-ui מוסיף את שלו) — ולכן קודם לו.
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (!S.pv || !onGarage()) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      let used = false;
      if (BACK_KEYS.has(e.code)) { endPreview(); used = true; }
      else if (e.code === 'ArrowLeft' && S.pv.kind !== 'upgrade') { stepPreview(1); used = true; }
      else if (e.code === 'ArrowRight' && S.pv.kind !== 'upgrade') { stepPreview(-1); used = true; }
      if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  return {
    cancel: () => { if (!S.pv || !onGarage()) return false; endPreview(); return true; },
    views: { garage },
    takeOut, // "תביאו לי" — גם מ"הדברים שלי" (apps/stuff.js)
    onTick(open) {
      if (!open) return;
      if (S.mode || S.pv) {
        // מעבר לאפליקציה אחרת (או חזרה) — סוגרים את התצוגה ומחזירים את הטלפון לצורתו
        if (!onGarage()) { if (S.pv) endPreview(false); setMode(''); return; }
        // התצוגה נסגרה מבחוץ (פג הזמן, יצאת מהמוסך) — חזרה לרשימה
        if (S.pv && S.pv.stage && ++S.poll % 15 === 0 && !eco('preview')) { S.pv = null; K.rerender(); }
      }
    },
    onClose() { if (S.pv) endPreview(false); setMode(''); dropShots(U); },
    onEvent(type) {
      if (!onGarage()) return;
      if ((type.startsWith('garage:') && type !== 'garage:preview') || type === 'money:changed' || type === 'economy:unlocked') {
        if (type === 'garage:close' && S.pv) { S.pv = null; }
        K.rerender();
      }
    },
  };
}
