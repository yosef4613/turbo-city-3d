// חנות הסירות במסך הקנייה הגדול (docs/v2/shop_screen.md): קודם כל הדגמים בתמונות, ואז הצבע של הדגם שבחרו — ולידו לנסות בים או לראות
// את הסירה עצמה במזח (אפליקציית "המעגן שלי", עם המצלמה סביבה). הכללים, המחירים והכסף — index.js / state.js.
//   open(modelId?) — המסך הראשון, או ישר הצבעים של דגם
import { MODELS, MOD, TYPES, STRIPES, HULLS, EXTRA_NAMES, statsOf, colorName } from './catalog.js';

const names = { ...EXTRA_NAMES, ...Object.fromEntries([...STRIPES, ...HULLS]) };
const colorsOf = (lv) => `${names[lv[0]] || colorName(lv[0])} עם פס ${names[lv[1]] || colorName(lv[1])}`;
const art = (m, lv) => ({ kind: 'boat', t: m.type === 'motor' && m.id === 'R-380' ? 'rubber' : m.type, c: lv[0], c2: lv[1], L: m.len });

/** H: { call, toast, fmt, can(id), buy(id, liv), tryBoat(id, lv), owned() → [{model}], look(id), mine() } */
export function createBoatShop(ctx, H) {
  let menu = null, n = 0;
  function ask(title, opts) {
    menu = { id: 'boats:shop:' + ++n, opts };
    H.call('ui', 'choice', menu.id, title, opts.map((o, i) => ({ id: i, label: o.item.name, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: true });
    return true;
  }
  ctx.on('ui:choice', (e) => {
    if (!menu || !e || e.id !== menu.id) return;
    const o = menu.opts[e.choice]; menu = null;
    if (o) o.run();
  });
  const specs = (m) => { const s = statsOf(m, { fishing: m.fish0 }); return `${s.kmh} קמ״ש · ${m.len} מ׳ · ${m.seats} מקומות`; };
  // אין מקום פנוי במעגן — אומרים את זה כבר על הכרטיס (שחסר כסף — המסך אומר לבד)
  const full = (m) => { const r = H.can(m.id); return r && !r.ok && (H.call('economy', 'money') || 0) >= m.price ? r.reason : ''; };

  function all() {
    const mine = H.owned(), opts = [];
    for (const [t, group] of TYPES) for (const m of MODELS) if (m.type === t) {
      const k = mine.filter((b) => b.model === m.id).length;
      opts.push({ item: { name: m.name, price: m.price, group, count: k, say: m.he + '. ' + m.engine, note: full(m) || specs(m), art: art(m, m.liv[0]), verb: 'לבחור צבע' }, run: () => one(m.id) });
    }
    if (mine.length) opts.push({ item: { name: 'לסירות שלי', group: 'המעגן שלך', say: 'דלק, שדרוגים, צבע ומכירה', art: art(MOD[mine[0].model], mine[0].lv) }, run: H.mine });
    return ask('חנות הסירות', opts);
  }
  function one(id) {
    const m = MOD[id];
    if (!m) return all();
    const no = full(m), opts = m.liv.map((lv, i) => ({
      item: { name: colorsOf(lv), price: m.price, group: 'באיזה צבע?', say: m.he + '. ' + m.engine, note: no || specs(m), art: art(m, lv) },
      run: () => {
        const r = H.buy(id, i);
        if (r.ok) { H.toast(`קנית את "${m.name}". היא מגיעה עכשיו מהים למקום ${r.berth}`, 'ok', 4500); return; }
        one(id); H.toast(r.reason || 'אי אפשר עכשיו', 'warn'); // מוצג גם בשורה שבתחתית המסך
      },
    }));
    const act = (name, say, run, lv = m.liv[0]) => opts.push({ item: { name, group: 'לפני שקונים', say, art: art(m, lv) }, run });
    act('לנסות אותה בים', 'שתי דקות וחצי בים, בחינם', () => { const r = H.tryBoat(id, m.liv[0]); if (!r.ok) H.toast(r.reason, 'warn'); });
    act('לראות אותה במזח', 'הסירה עצמה, מכל הצדדים ובכל צבע', () => H.look(id), m.liv[1] || m.liv[0]);
    opts.push({ item: { name: 'לחזור לכל הסירות', group: 'לפני שקונים', say: `${MODELS.length} דגמים`, art: art(MOD['S-720'], MOD['S-720'].liv[0]) }, run: all });
    return ask(m.name, opts);
  }
  return { open: (id) => (id ? one(id) : all()), isOpen: () => !!menu };
}
