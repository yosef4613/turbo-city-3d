// מסך הבחירה של הדיג מהחוף ומהבריכה: נפתח כשמתחילים לדוג, וב-Q או C לפני כל הטלה. כל החכות והפיתיונות (גם מה שעוד אין, עם המחיר),
// מה כל אחד מביא, הסיכוי לכל דג ולכל גודל, ושלוש הוראות. האחוזים: engine.odds — אותו חישוב שקובע מה ינשוך. בים יש לוח משלו (sea/ui.js).
//   panel.show({ rod, bait, water, zone, first, species, col, name }) · panel.hide() · onPick(kind, id), onGo() — בעכבר
import { fishCanvas } from './life/draw.js';

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export const pctText = (p) => (p >= 1 ? `${Math.round(p)}%` : p > 0.05 ? '\u200e<1%' : '0%');
const MAX_SPECIES = 6, money = (n) => '₪' + n.toLocaleString('he-IL');

export function createTacklePanel(parent, { engine, gear, data, onPick, onGo }) {
  const root = el('div', 'fh-tackle fh-hide tc-interactive'); parent.appendChild(root);
  const arts = new Map(); // ציור קטן של כל דג, פעם אחת
  let last = '';
  // תמונה של כל חכה ופיתיון — אותם ציורים כמו בחנות (ui/shop/art.js). כל קנבס נוצר פעם אחת ועובר בין הציורים
  const pics = new Map(); let draw = null;
  const pic = (name) => { const e = el('span', 'p'); if (draw && !pics.has(name)) pics.set(name, draw(name)); if (pics.has(name)) e.append(pics.get(name)); else e.dataset.n = name; return e; };
  import('../ui/shop/art.js').then((m) => { draw = m.productArt; for (const e of root.querySelectorAll('.p[data-n]')) e.append(pics.get(e.dataset.n) || pics.set(e.dataset.n, draw(e.dataset.n)).get(e.dataset.n)); }, () => {});
  // המסך גדל עם החלון: ב-1366×768 כמעט כל הגובה, ובמסך גדול — באותו יחס
  const fit = () => { if (last) root.style.zoom = String(Math.max(0.5, Math.min(1.5, (innerHeight - 24) / 735, (innerWidth - 24) / 980))); };
  window.addEventListener('resize', fit);
  const art = (sp) => { if (!sp) return ''; if (!arts.has(sp.id)) arts.set(sp.id, fishCanvas(sp, 46, 20, {})); return arts.get(sp.id); };
  const head = (key, t, note) => el('div', 'ft-h', key ? el('kbd', '', key) : '', el('b', '', t), el('small', '', note));
  function line(kind, id, cls, name, mid, tag) {
    const r = el('button', 'ft-r' + cls, pic(name), el('span', 'n', name), el('span', 'm', mid), el('span', 't', tag));
    r.type = 'button'; r.tabIndex = -1; r.onclick = () => onPick(kind, id); return r;
  }
  function rods(s) {
    const big = (r) => { // הסיכוי לדג גדול או שיא, עם הפיתיון שעל הקרס; אם הוא לא מתאים לחכה — עם הראשון שמתאים
      const b = engine.baitFits(r.id, s.bait, s.water) ? s.bait : (data.baits.find((q) => engine.baitFits(r.id, q.id, s.water)) || {}).id;
      if (!b) return ''; const p = engine.sizeChances(r.id, b, s.water); return `דג גדול: ${pctText(p[2] + p[3])}`;
    };
    return el('div', 'ft-col' + (s.col === 'rod' ? ' cur' : ''), head('Q', 'חכה', 'חכה טובה יותר — דגים גדולים יותר'),
      ...data.rods.map((r) => { const own = gear.own(r.id), cur = r.id === s.rod; return line('rod', r.id, (cur ? ' on' : '') + (own ? '' : ' no'), r.name, big(r), cur ? 'ביד' : own ? 'יש לך' : money(r.price)); }));
  }
  function baits(s) {
    const L = data.baits.filter((b) => b.water === s.water || (b.key === 'bread' && s.water === 'shore'));
    return el('div', 'ft-col' + (s.col === 'bait' ? ' cur' : ''), head('C', 'פיתיון', 'כל פיתיון מביא דגים אחרים'),
      ...L.map((b) => {
        const fits = engine.baitFits(s.rod, b.id, s.water), n = gear.own(b.id);
        const mid = fits ? engine.odds({ ...s, bait: b.id, easy: false }).species.slice(0, 2).map((q) => `${q.name} ${pctText(q.pct)}`).join(' · ') : `צריך ${(data.rods.find((r) => engine.baitFits(r.id, b.id, s.water)) || { name: 'חכה אחרת' }).name}`;
        return line('bait', b.id, (b.id === s.bait ? ' on' : '') + (n && fits ? '' : ' no'), b.name, mid, n ? (b.reuse ? 'יש לך' : 'יש ' + n) : money(b.price));
      }));
  }
  function result(s) {
    const o = engine.odds({ ...s, easy: s.first }), top = o.species.filter((q) => q.pct > 0.05).slice(0, MAX_SPECIES), rest = o.species.slice(top.length).reduce((n, q) => n + q.pct, 0), max = top.length ? top[0].pct : 1;
    let J = null; try { J = s.species && s.species(); } catch { /* היומן עוד לא נטען — בלי ציורים */ }
    const sp = new Map(((J && J.species) || []).map((q) => [q.id, q]));
    return el('div', 'ft-res', head('', 'מה יעלה עם הבחירה הזאת', s.first ? 'הדג הראשון שלך תמיד בינוני' : rest > 0.5 ? `ועוד ${o.species.length - top.length} מינים: ${pctText(rest)}` : ''),
      el('div', 'ft-sp', ...top.map((q) => { const bar = el('i'); bar.style.width = Math.max(3, (q.pct / max) * 100) + '%'; return el('div', 'ft-s', el('span', 'a', art(sp.get(q.id))), el('span', 'n', q.name), el('span', 'b', bar), el('b', '', pctText(q.pct))); })),
      el('div', 'ft-z', el('span', '', 'הגודל:'), ...engine.SIZES.map((n, i) => el('div', 's' + i, n + ' ', el('b', '', pctText(o.size[i]))))));
  }
  const K = (k) => el('kbd', '', k), step = (n, ...kids) => el('div', '', el('b', '', n), el('span', '', ...kids));
  function steps(s) {
    const lure = (engine.bait(s.bait) || {}).lure;
    return el('div', 'ft-steps', step('1', 'מחזיקים ', K('F'), ' ועוזבים — הקרס עף למים'),
      lure ? step('2', 'מחזיקים ', K('F'), ' כדי שהפיתיון יזוז. "נשיכה!" — לוחצים ', K('F')) : step('2', 'מחכים. כשכתוב "נשיכה!" לוחצים ', K('F')),
      step('3', 'מחזיקים ', K('F'), ' ומושכים. המד אדום? עוזבים לרגע'));
  }
  return {
    root,
    show(s) {
      const k = [s.rod, s.bait, gear.own(s.bait), s.water, s.zone, s.first, s.col].join('|');
      if (k === last) return;
      if (!last) { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ } }
      last = k;
      const go = el('button', 'ft-go', K('F'), 'להתחיל לדוג'); go.type = 'button'; go.tabIndex = -1; go.onclick = () => onGo();
      root.classList.remove('fh-hide');
      root.replaceChildren(el('div', 'ft-top', el('h3', '', 'בוחרים חכה ופיתיון'), el('small', '', '↑ ↓ לבחור · → ← לעבור בין חכה לפיתיון · או בעכבר')),
        el('div', 'ft-cols', rods(s), baits(s)), result(s), steps(s),
        el('div', 'ft-end', go, el('span', 'ft-exit', K('E'), 'לצאת')), el('div', 'ft-foot', 'מה שמופיע עם מחיר קונים בחנות הדיג "קרס וחכה" בקניון. לחם ופיתיון יש גם בדוכן המזח ובביתן הבריכה')); fit();
    },
    hide() { if (!last) return; last = ''; root.classList.add('fh-hide'); },
    open: () => !!last,
    text: () => (last ? root.textContent : ''),
    dispose() { window.removeEventListener('resize', fit); root.remove(); arts.clear(); pics.clear(); },
  };
}
