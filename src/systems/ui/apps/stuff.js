// אפליקציה: "הדברים שלי" — כל מה שקנית ומה שיש לך, במקום אחד (בקשת הבעלים 24.12: "איפה אני רואה את כל הדברים שקניתי?").
// בראש: הכסף והשווי (לפי מחירי הקנייה). מתחת — קטגוריות עם מספר; לחיצה פותחת את הקטגוריה ('stuffcat'), ומכל שורה מגיעים לפעולה שכבר קיימת.
// הנתונים רק מה-api של כל מערכת, בזמן הציור. מערכת שנפלה / בלי api — הקטגוריה לא מופיעה.
// מערכת חדשה (2.3) מופיעה לבד בשתי דרכים: api.myStuff() → [{cat, catName?, id, name, sub?, value?, at?:{x,z}, app?, args?}],
// או api.owned() → [{id, name, value?}] למערכות שב-OWNED_CAT. עסקים חדשים ב-economy.businesses() נכנסים בלי שום שינוי.
// ה-DOM נבנה רק בפתיחה ובאירוע (קנייה / כסף) — לא בכל פריים.
import './apps.css';
import { SLOTS, OPTIONAL, BASE } from '../../player/wardrobe.js';
import { carShot } from './car_shot.js';
import { artOf } from '../../player/wardrobe_menu.js';

// api.owned() של מערכות שעוד לא כאן: באיזו קטגוריה, ואיזו אפליקציה נפתחת
const OWNED_CAT = { boats: ['vehicles', 'boats', 'anchor', 'סירה'], bikes: ['vehicles', null, 'wheel', 'אופניים'], realty: ['biz', 'realty', 'home', 'נכס'], property: ['biz', 'property', 'home', 'נכס'], apartments: ['biz', 'apartments', 'home', 'דירה'], offices: ['biz', 'offices', 'briefcase', 'משרד'] };
const CATS = [
  ['biz', 'נכסים ועסקים', 'shop', 'עוד אין נכסים. קונים כאן בטלפון, ב"נכסים", או בכל סניף של העסק.', 'קונים בטלפון, ב"נכסים", או בסניף'],
  ['home', 'הבית והמוסך', 'home', 'את הבית משדרגים בטלפון, ב"הבית".', 'משדרגים בטלפון, ב"הבית"'],
  ['vehicles', 'כלי רכב', 'car', 'רכב קונים בסוכנות הרכב. במוסך של טורבו, ב"הרכבים שלי", יש דרך אליה.', 'קונים בסוכנות הרכב'],
  ['licences', 'רישיונות', 'badge', 'רישיון דיג — בחנות הדיג. רישיון סירה — במבחן במרינה.', 'בחנות הדיג ובמרינה'],
  ['clothes', 'בגדים וכובעים', 'hat', 'בגדים וכובעים קונים בכלבו שבקניון ובחנויות הבגדים.', 'קונים בכלבו, בקניון'],
  ['gear', 'ציוד דיג ופיתיונות', 'fish', 'חכות ופיתיונות — ב"קרס וחכה" שבקניון ובחנויות הדיג.', 'קונים ב"קרס וחכה", בקניון'],
  ['shops', 'קניות בחנויות', 'briefcase', 'מה שתקנה בקניון, בחנויות ברחוב ובטרמינל יופיע כאן.', 'בקניון, ברחוב ובטרמינל'],
  ['prizes', 'פרסים והישגים', 'trophy', 'תופסים דגים ומתקדמים בעבודות — והפרסים נאספים כאן.', 'תופסים דגים ועושים עבודות'],
];
// הציור של כל קטגוריה, ושל שורות בלי ציור משלהן (ui/shop/art.js, scenes.js)
const CAT_PIC = { biz: 'store', home: 'home8', vehicles: 'ride', licences: 'licence', clothes: 'shirt', gear: 'rod', shops: 'basketW', prizes: 'trophy2' };
const ROW_PIC = { garage: 'garage', shop: 'store', home: 'home8', sliders: 'room8', upgrades: 'engine', anchor: 'boat', car: 'ride', check: 'licence', trophy: 'trophy2', book: 'book2', badge: 'badge', fish: 'fish' };
const PART = { engine: 'מנוע', brakes: 'בלמים', grip: 'אחיזה', nitro: 'ניטרו' };
const KIND = { rod: 'חכה', searod: 'חכת ים', bait: 'פיתיון', weight: 'משקולת', tool: 'ציוד' };
const HINT_KEY = 'ui.stuffHint';
export const HINT_TEXT = 'כל מה שקנית נמצא בטלפון, ב"הדברים שלי"';

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, item, btn } = K;
  const onView = () => { const v = K.view(); return K.isOpen() && v && (v.app === 'stuff' || v.app === 'stuffcat'); };

  // ה-api של מערכת, או null כשהיא נפלה (גיבוי) או לא קיימת
  const A = (id) => {
    try { const s = U.ctx.status ? U.ctx.status(id) : null; return s === 'failed' || s === 'fallback' || s === 'missing' ? null : U.ctx.api(id); } catch { return null; }
  };
  const safe = (fn) => { try { return fn(); } catch (e) { U.ctx.warn && U.ctx.warn('הדברים שלי: ' + (e && e.message)); return undefined; } };
  const R = (id, fn, ...a) => safe(() => { const s = A(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; });
  const obj = (o, fn) => !!o && typeof o[fn] === 'function';

  // ---------- פעולות ----------
  function open(app, args, rowId) {
    const v = K.view();
    K.openApp(app, args);
    if (v) v.focus = rowId; // "חזרה" — המיקוד חוזר לאותה שורה
  }
  function gps(p, label) {
    if (!p || !Number.isFinite(p.x)) { U.toast('המיקום לא ידוע', { kind: 'warn' }); return; }
    U.setGps({ x: p.x, z: p.z }, { user: true, label });
    U.toast('ה-GPS מכוון אל ' + label, { kind: 'info', icon: 'nav' });
  }

  // ---------- המקורות: כל אחד מוסיף שורות לקטגוריה שלו (וקטגוריה שאף מקור לא ענה עליה — לא מוצגת) ----------
  function biz(cat) {
    const list = R('economy', 'businesses');
    if (!Array.isArray(list)) return;
    cat.on = true;
    if (R('economy', 'unlocked', 'garage')) cat.rows.push({ id: 'garage', icon: 'garage', title: 'המוסך של טורבו', sub: 'הנכס הראשון שלך', go: () => open('garage', {}, 'st_garage') });
    for (const b of list) {
      if (!b.owned) continue;
      cat.rows.push({ id: 'b_' + b.id, icon: 'shop', title: b.name, sub: (b.total > 1 ? b.have + ' מתוך ' + b.total + ' סניפים · ' : '') + 'הכנסה ' + fmtMoney(b.income) + ' לשעה · בקופה ' + fmtMoney(b.till || 0), value: b.price * Math.max(1, b.have || 1), go: () => open('bizinfo', { id: b.id, title: b.name }, 'st_b_' + b.id) });
    }
  }

  function home(cat) {
    const lv = R('home', 'levels'), list = R('home', 'levelsList');
    if (lv && Array.isArray(list) && list.length) {
      cat.on = true;
      const paid = (n) => list.slice(0, n).reduce((a, L) => a + (L.price || 0), 0);
      const E = list[lv.ext - 1] || {}, I = list[lv.int - 1] || {};
      cat.rows.push({ id: 'ext', icon: 'home', title: 'הבית שלי — רמה ' + lv.ext + ' מתוך ' + list.length, sub: E.name || '', value: paid(lv.ext), go: () => open('house', {}, 'st_ext') });
      cat.rows.push({ id: 'int', icon: 'sliders', title: 'עיצוב הבית — רמה ' + lv.int + ' מתוך ' + list.length, sub: (I.inside || '').split(' — ')[0], value: paid(lv.int), go: () => open('house', {}, 'st_int') });
      cat.badge = 'רמה ' + lv.ext;
      cat.sub = E.name || '';
    }
    for (const b of R('economy', 'businesses', 'home') || []) if (b.owned) { cat.on = true; cat.rows.push({ id: 'h_' + b.id, icon: 'home', title: b.name, sub: b.type + ' · ' + b.area, value: b.price, go: () => open('business', {}, 'st_h_' + b.id), side: { label: 'נווט', run: () => gps(b, b.name) } }); } // r9-homes
    if (!R('economy', 'unlocked', 'garage')) return;
    const stages = R('growth', 'stages'), stage = R('growth', 'stage');
    if (Array.isArray(stages) && stages.length && stage) {
      cat.on = true;
      const S = stages.find((s) => s.id === stage) || {};
      cat.rows.push({ id: 'stage', icon: 'garage', title: 'המוסך — שלב ' + stage + ' מתוך ' + stages.length, sub: S.name || '', value: stages.filter((s) => s.id <= stage).reduce((a, s) => a + (s.price || 0), 0), go: () => open('growth', {}, 'st_stage') });
      cat.badge = (cat.badge ? cat.badge + ' · ' : '') + 'שלב ' + stage;
    }
    const up = R('economy', 'upgrades'), catalog = R('economy', 'upgradeCatalog') || [];
    for (const [part, n] of Object.entries(up || {})) {
      if (!(n > 0)) continue;
      cat.on = true;
      cat.rows.push({ id: 'up_' + part, icon: 'upgrades', title: 'שדרוג ' + (PART[part] || part) + ' — רמה ' + n, sub: 'על הרכבים שלך', value: catalog.filter((c) => c.part === part && c.level <= n).reduce((a, c) => a + (c.price || 0), 0), go: () => open('garage', { tab: 'upgrades' }, 'st_up_' + part) });
    }
  }

  function vehicles(cat) {
    const list = R('economy', 'ownedVehicles');
    if (!Array.isArray(list)) return;
    cat.on = true;
    const shop = R('economy', 'vehicleCatalog') || [];
    for (const v of list) {
      const price = R('economy', 'carValue', v.id) || (shop.find((c) => c.id === v.id) || {}).price || 0; // עם השדרוגים (r9-mygarage)
      if (v.boat) { cat.rows.push({ id: 'v_' + v.id, shot: { type: v.type, color: v.color, custom: v.custom }, icon: 'anchor', title: v.name, sub: 'סירה · מחכה במעגן', value: price, go: () => gps(U.poi('marina'), 'המעגן') }); continue; }
      const T = R('economy', 'takeInfo', v.id) || {};
      const driving = v.vid && v.vid === R('player', 'vehicle');
      const sub = driving ? 'אתה נוהג בו עכשיו' : T.broken ? 'מושבת — גרירה ותיקון ' + fmtMoney(T.fee) : T.garage ? 'מגיע אליך תוך שנייה' : v.vid ? 'מחכה לך בחוץ' : 'במוסך — אפשר להוציא';
      cat.rows.push({
        id: 'v_' + v.id, shot: { type: v.type, color: v.color, custom: v.custom }, icon: v.type === 'bicycle' ? 'wheel' : 'car', title: v.name, sub, value: price, go: () => open('garage', { tab: 'cars' }, 'st_v_' + v.id),
        side: driving ? null : { label: T.garage ? 'להזמין אליי' : 'תביאו לי', run: () => { const G = K.app('garage'); if (G && G.takeOut) G.takeOut(v.id); } },
      });
    }
  }

  function licences(cat) {
    const j = R('fishing', 'journal');
    const list = (j && j.licences) || R('fishing', 'licences');
    if (!Array.isArray(list)) return;
    cat.on = true;
    for (const L of list) {
      const st = L.status || L.state, owned = st === 'owned', id = 'l_' + L.id;
      if (owned) { cat.rows.push({ id, icon: 'check', title: L.name, sub: 'בבעלותך', value: L.price || 0, tag: ['יש לך', 'ok'], go: () => open('fish', { tab: 'lic' }, 'st_' + id) }); continue; }
      const where = L.exam ? 'במבחן במרינה' : L.at || 'בחנות הדיג';
      const here = st === 'can' && L.id === 'FISH-OFF'; // אפשר לקנות מהיומן עצמו
      cat.missing.push({
        id, icon: 'lock', title: L.name, sub: where, tag: [fmtMoney(L.price), 'gold'],
        go: here ? () => open('fish', { tab: 'lic' }, 'st_' + id) : L.exam ? () => gps(U.poi('marina'), 'המרינה') : () => gps(U.poi('mall'), 'קניון טורבו — "קרס וחכה"'),
      });
    }
  }

  function clothes(cat) {
    const W = safe(() => { const p = A('player'); return p && p.wardrobe; });
    if (!obj(W, 'items') || !obj(W, 'bought')) return;
    cat.on = true;
    const got = new Set(W.bought());
    for (const x of W.items()) {
      if (!got.has(x.id)) continue;
      const id = 'c_' + x.id;
      const fixed = x.worn && !OPTIONAL[x.slot] && BASE[x.slot] === x.id;
      cat.rows.push({
        id, icon: x.slot === 'hat' || x.slot === 'kippah' ? 'hat' : x.slot === 'glasses' ? 'eye' : 'person', title: x.name, pic: artOf(x),
        sub: (SLOTS[x.slot] || '') + (x.worn ? ' · לובש עכשיו' : ' · בארון'), value: x.price, tag: fixed ? ['לובש', 'ok'] : x.worn ? ['להוריד', 'ok'] : ['ללבוש', 'blue'],
        go: () => {
          if (fixed) return;
          if (!x.worn) { W.wear(x.id); U.toast('לבשת: ' + x.name, { kind: 'ok', icon: 'hat' }); }
          else { if (OPTIONAL[x.slot]) W.takeOff(x.slot); else W.wear(BASE[x.slot]); U.toast('הורדת: ' + x.name, { kind: 'info', icon: 'hat' }); }
          K.rerender();
        },
      });
    }
  }

  function gear(cat) {
    const G = safe(() => { const f = A('fishing'); return f && f.gear; });
    if (!obj(G, 'list') || !obj(G, 'item')) return;
    cat.on = true;
    for (const g of G.list()) {
      const it = G.item(g.id) || {}, bait = g.kind === 'bait' && !g.reuse, id = 'g_' + g.id;
      cat.rows.push({
        id, icon: g.kind === 'bait' ? 'target' : 'fish', title: g.name, pic: { name: g.name }, sub: (KIND[g.kind] || 'ציוד') + (g.equipped ? ' · בשימוש' : ''),
        value: Math.round((it.price || 0) * (bait ? g.count / (it.pack || 1) : 1)), tag: bait ? ['נשארו ' + g.count, g.count > 3 ? 'ok' : 'gold'] : null,
        go: () => open('fish', {}, 'st_' + id),
      });
    }
  }

  function shops(cat) {
    const city = A('city');
    if (!city) return;
    const places = [
      ['mall', R('city', 'mall'), 'bag', () => U.poi('mall'), 'קניון טורבו'],
      ['inside', R('city', 'inside'), 'bag', null, 'חנות ברחוב'],
      ['terminal', R('city', 'terminal'), 'bought', () => U.poi('airport'), 'הטרמינל'],
    ];
    const rows = new Map();
    for (const [src, api, fn, at, fallback] of places) {
      if (!obj(api, fn)) continue;
      cat.on = true;
      for (const x of safe(() => api[fn]()) || []) {
        const key = src + '|' + x.shop + '|' + x.item + '|' + x.price;
        let r = rows.get(key);
        if (r) { r.n++; continue; }
        const shop = (obj(api, 'shopName') && safe(() => api.shopName(x.shop))) || fallback;
        const door = at || (() => (obj(api, 'doors') ? (safe(() => api.doors()) || []).find((d) => d.brand === x.shop) : null));
        r = { src, shop: x.shop, item: x.item, price: x.price, n: 1, name: shop, at: door };
        rows.set(key, r);
      }
    }
    let i = 0;
    for (const r of [...rows.values()].reverse()) { // האחרון שקנית — ראשון
      const id = 's_' + i++;
      const gearItem = !!R('fishing', 'shopItem', r.item); // ציוד דיג כבר נספר בקטגוריה שלו
      const where = r.name + (r.src === 'mall' && r.name !== 'קניון טורבו' ? ' · בקניון' : '');
      cat.rows.push({
        id, icon: 'briefcase', pic: { name: r.item }, title: r.item + (r.n > 1 ? ' ×' + r.n : ''), sub: where, n: r.n, value: gearItem ? 0 : r.price * r.n, tag: [fmtMoney(r.price * r.n), ''],
        go: () => gps(r.at(), r.name),
      });
    }
    if (cat.rows.length) cat.badge = String(cat.rows.reduce((a, r) => a + r.n, 0));
  }

  function prizes(cat) {
    const j = R('fishing', 'journal');
    if (j) {
      cat.on = true;
      for (const a of j.achievements || []) if (a.on) cat.rows.push({ id: 'a_' + a.id, icon: 'trophy', title: a.name, sub: a.desc, go: () => open('fish', { tab: 'ach' }, 'st_a_' + a.id) });
      for (const a of (j.prizes && j.prizes.albums) || []) if (a.on) cat.rows.push({ id: 'al_' + a.id, icon: 'book', title: a.name, sub: 'אלבום שלם · ' + a.prize, go: () => open('fish', { tab: 'prize' }, 'st_al_' + a.id) });
      for (const [i, t] of (j.trophies || []).entries()) cat.rows.push({ id: 't_' + i, icon: 'fish', title: 'דג שיא על הקיר: ' + t.sp.name, sub: t.len + ' ס"מ · יום ' + t.day, go: () => open('fish', { tab: 'ach' }, 'st_t_' + i) });
    }
    const jobs = R('economy', 'jobs');
    if (Array.isArray(jobs)) {
      cat.on = true;
      for (const q of jobs) if (q.rank > 1) cat.rows.push({ id: 'j_' + q.id, icon: 'badge', title: q.name + ' — ' + q.rankName, sub: 'דרגה ' + q.rank + ' · ' + q.count + ' עבודות', go: () => open('team', {}, 'st_j_' + q.id) });
    }
  }

  // מערכות חדשות: myStuff() / owned()
  function extra(cats) {
    for (const sys of (U.ctx.engine && U.ctx.engine.systemIds) || []) {
      const O = OWNED_CAT[sys];
      const add = (catId, catName, x, app, icon, kind) => {
        if (!x || !(x.name || x.title)) return;
        let cat = cats.find((c) => c.id === catId);
        if (!cat) cats.push(cat = { id: catId, name: catName || catId, icon: 'briefcase', hint: '', short: '', rows: [], missing: [] });
        cat.on = true;
        const id = sys + '_' + (x.id != null ? x.id : cat.rows.length);
        const to = x.app || app;
        cat.rows.push({
          id, icon: x.icon || icon || cat.icon, title: x.name || x.title, sub: x.sub || kind || '', value: x.value || 0,
          go: to && K.hasView(to) ? () => open(to, x.args || {}, 'st_' + id) : x.at ? () => gps(x.at, x.name || x.title) : () => {},
        });
      };
      const mine = R(sys, 'myStuff');
      if (Array.isArray(mine)) { for (const x of mine) add(x.cat || (O && O[0]) || 'biz', x.catName, x); continue; }
      if (!O) continue;
      const list = R(sys, 'owned');
      if (!Array.isArray(list)) continue;
      const cat = cats.find((c) => c.id === O[0]);
      if (cat) cat.on = true;
      for (const x of list) add(O[0], null, x, O[1], O[2], O[3]);
    }
  }

  const SOURCES = { biz, home, vehicles, licences, clothes, gear, shops, prizes };
  function collect() {
    const cats = CATS.map(([id, name, icon, hint, short]) => ({ id, name, icon, hint, short, rows: [], missing: [], on: false }));
    for (const c of cats) safe(() => SOURCES[c.id](c));
    safe(() => extra(cats));
    return cats.filter((c) => c.on);
  }
  const worth = (cats) => cats.reduce((a, c) => a + c.rows.reduce((b, r) => b + (r.value || 0), 0), 0);

  // ---------- ציור ----------
  const tag = (t) => (t ? h('span', { class: 'pill ' + t[1], text: t[0] }) : null);
  function rowEl(r) {
    const b = item('st_' + r.id, r.shot ? carShot(U, r.shot, 'st') : r.pic ? K.pic(r.pic.kind, r.pic, 'st-pic sm', r.pic.name) : ROW_PIC[r.icon] ? K.pic(ROW_PIC[r.icon], { n: 3 }, 'st-pic sm') : iconEl(r.icon, 24, r.icon === 'lock' ? tok['tc-mut'] : tok['tc-gold']), r.title, r.sub, tag(r.tag), r.go);
    b.classList.add('st-item');
    if (!r.side) return b;
    const s = btn(r.side.label, r.side.run, 'st-side');
    s.dataset.id = 'st_' + r.id + '_side';
    return h('div', { class: 'st-row' }, b, s);
  }

  function rootView() {
    const cats = collect();
    const money = R('economy', 'money');
    const stat = (label, val, cls) => h('div', { class: 'bz-stat ' + cls }, h('small', { text: label }), h('b', {}, num(fmtMoney(val))));
    const out = [h('div', { class: 'bz-sum st-sum', title: 'השווי לפי מחירי הקנייה, בלי הכסף שבחשבון' },
      h('div', { class: 'st-stats' }, Number.isFinite(money) ? stat('הכסף שלי', money, 'ok') : null, stat('שווי מה שיש לי', worth(cats), 'gold')))];
    for (const c of cats) {
      const n = c.badge || String(c.rows.length);
      const names = c.rows.slice(0, 3).map((r) => r.title).join(' · ');
      const b = item('st_' + c.id, c.rows[0] && c.rows[0].shot ? carShot(U, c.rows[0].shot, 'st') : CAT_PIC[c.id] ? K.pic(CAT_PIC[c.id], { n: 3 }, 'st-pic') : iconEl(c.icon, 24, c.rows.length ? tok['tc-gold'] : tok['tc-mut']), c.name, c.sub || names || c.short,
        h('span', { class: 'pill st-n' + (c.rows.length ? ' gold' : ''), text: n }), () => open('stuffcat', { cat: c.id, title: c.name }, 'st_' + c.id));
      b.classList.add('st-cat');
      if (!c.rows.length) b.classList.add('none');
      out.push(b);
    }
    return out;
  }

  function catView(v) {
    const c = collect().find((x) => x.id === v.cat);
    if (!c) return [K.empty('briefcase', 'אין כאן מידע כרגע.')];
    const out = [];
    if (!c.rows.length) out.push(h('div', { class: 'ph-empty st-empty' }, iconEl(c.icon, 40, tok['tc-mut']), h('div', { text: c.hint })));
    else {
      const sum = c.rows.reduce((a, r) => a + (r.value || 0), 0);
      if (sum > 0) out.push(h('div', { class: 'st-total' }, h('span', { text: 'שווי' }), num(fmtMoney(sum))));
      for (const r of c.rows) out.push(rowEl(r));
    }
    if (c.missing.length) { out.push(sec('עוד אין לך')); for (const r of c.missing) out.push(rowEl(r)); }
    if (c.id === 'biz') { const m = btn('עסקים למכירה', () => open('business', {}, 'st_more'), 'st-more', 'shop'); m.dataset.id = 'st_more'; out.push(m); }
    return out;
  }

  // ---------- ההודעה של הפעם הראשונה ----------
  function isPurchase(type, e) {
    if (type === 'mall:bought' || type === 'inside:bought' || type === 'terminal:bought' || type === 'business:bought' || type === 'garage:vehicle' || type === 'growth:building') return true;
    if (type === 'garage:upgraded') return !e.gift;
    if (type === 'home:upgraded') return e.price > 0;
    return type === 'money:changed' && e.delta < 0 && /^fishing:(?!השכרת|תוספת|מבחן)/.test(e.reason || '');
  }
  let told = false;
  function hint(type, e) {
    if (told || !isPurchase(type, e)) return;
    told = true;
    const S = U.ctx.storage;
    if (safe(() => S.get(HINT_KEY))) return;
    safe(() => S.set(HINT_KEY, 1));
    setTimeout(() => U.toast(HINT_TEXT, { kind: 'ok', icon: 'briefcase', ms: 6000 }), 1500); // אחרי הודעת הקנייה עצמה
  }

  return {
    views: { stuff: rootView, stuffcat: catView },
    // לבדיקות: מה שהמסך מציג
    data: () => { const cats = collect(); return { worth: worth(cats), cats: cats.map((c) => ({ id: c.id, rows: c.rows.map((r) => ({ id: r.id, title: r.title, sub: r.sub, value: r.value || 0 })), missing: c.missing.map((r) => r.id) })) }; },
    onEvent(type, e) {
      hint(type, e || {});
      if (onView()) K.refresh();
    },
  };
}
