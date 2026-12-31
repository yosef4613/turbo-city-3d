// מטה המשטרה — הכניסות מבחוץ (ראשית + שער החניון, שתיהן בחזית שלצד הנקודה police_hq) ו"פנקס הקנסות".
// הפנקס: המשטרה גובה בתפיסה לכל היותר שליש מהכסף (data/police/config.json → bust.maxShare). מה שלא נגבה — נרשם כאן כיתרה פתוחה,
// ומשלמים אותה בעמדת הקנסות. שום סכום לא מומצא: רק police:busted / police:warned, ורמת החיפוש בזמן ההסגרה.
const nf = (n) => '₪' + new Intl.NumberFormat('he-IL').format(n);

export function createBook(ctx) {
  let FINE = [0, 100, 250, 500, 900, 1500], mine = {};
  ctx.data.json('police/config.json').then((c) => { if (c && c.levels && c.levels.fine) FINE = c.levels.fine; }).catch(() => {});
  const mem = () => { let m = null; try { m = ctx.api('city').rooms().mem('police'); } catch { /* עוד לא מוכן */ } m = m || mine; m.fines = m.fines || []; return m; };
  const B = {
    nf, full: (level) => FINE[Math.max(0, Math.min(5, level | 0))] || 0,
    list: () => mem().fines,
    open: () => mem().fines.filter((f) => f.left > 0),
    debt: () => mem().fines.reduce((n, f) => n + (f.left > 0 ? f.left : 0), 0),
    /** רישום: kind 'busted' | 'warned' | 'surrender', level — הכוכבים, paid — מה שכבר נגבה באמת */
    add(kind, level, paid) { const full = Math.max(B.full(level), paid), f = { kind, level, full, paid, left: full - paid, day: ctx.clock ? ctx.clock.day : 0, tod: ctx.clock ? Math.round(ctx.clock.tod * 100) / 100 : 0 }; const L = mem().fines; L.push(f); while (L.length > 24) { const i = L.findIndex((q) => !(q.left > 0)); L.splice(i < 0 ? 0 : i, 1); } return f; },
    remove(f) { const L = mem().fines, i = L.indexOf(f); if (i >= 0) L.splice(i, 1); },
    /** סימון ששולם (הכסף עצמו יורד ב-R.pay) — מהקנס הישן לחדש */
    settle(sum) { for (const f of mem().fines) { if (!(f.left > 0) || sum <= 0) continue; const k = Math.min(f.left, sum); f.left -= k; f.paid += k; sum -= k; } },
    /** הנחת "נהג לומד": אחוז מהיתרה, פעם אחת לכל קנס */
    discount(k) { let n = 0; for (const f of mem().fines) if (f.left > 0 && !f.off) { const q = Math.round(f.left * k); f.left -= q; f.full -= q; f.off = q; n += q; } return n; },
  };
  const on = (kind) => (e) => { if (!e || !(e.level > 0)) return; const f = B.add(kind, e.level, Math.max(0, e.fine || 0)); if (f.left > 0) { try { ctx.api('ui').toast(`יתרת הקנס — ${nf(f.left)} — מחכה בעמדת הקנסות במטה המשטרה`, { icon: 'badge', ms: 5200 }); } catch { /* */ } } };
  ctx.on('police:busted', on('busted')); ctx.on('police:warned', on('warned'));
  ctx.on('court:won', (e) => { if (!e || !e.full) return; const f = B.open().pop(); if (f) { f.full -= f.left; f.left = 0; } }); // הערעור התקבל במלואו (court.js): גם היתרה של אותו קנס נמחקת
  return B;
}

export default ({ building, poi, H, edgeDoor, world, ctx }) => {
  const b = building('police_hq'), p = poi('police_hq'); if (!b || !p) return null;
  const main = edgeDoor(b.poly, { near: { x: p.x, z: p.z - 8 }, out: 2.2 }), bay = edgeDoor(b.poly, { near: { x: p.x, z: p.z + 17 }, out: 2.4, margin: 5 });
  const c = b.poly.reduce((a, q) => [a[0] + q[0] / b.poly.length, a[1] + q[1] / b.poly.length], [0, 0]);
  const busy = () => { try { const f = ctx.api('police').fair(); return !!(f && f.mission); } catch { return false; } };
  const book = createBook(ctx), car = { vid: null }; ctx.on('player:enter-vehicle', (e) => { if (e) car.vid = e.vid; }); // הרכב של יוסף — למפה של חדר המבצעים
  return {
    id: 'police', name: 'מטה המשטרה', x: c[0], z: c[1], y: H(main.x, main.z), sub: 'נכנסים…', row: ['קבלה', 'קנסות', 'חדר מבצעים', 'חניון ניידות'], icon: '★', bg: 'radial-gradient(ellipse at 50% 40%,#2a4f8f 0%,#142a52 55%,#081226 100%)',
    hello: 'מטה המשטרה — הקבלה מולך, הקנסות מימין. חדר המבצעים והמשרד של אלון בקומה השנייה',
    world, book, car,
    // מי שמחפשים אותו — מוזמן: זו הסגרה (police.js → start). באמצע מרדף של משימה — לא קיצור דרך
    wantedOk: true, open: (_c, sent) => (!sent && (ctx.api('police').wanted() || 0) > 0 && busy() ? 'קודם מסיימים את המשימה שבאמצע' : true),
    doors: [
      { id: 'main', ...main, kind: 'glass', view: 'police', w: 5.2, color: '#1f3f7a', accent: '#6fb4ff', label: 'משטרה · כניסת קהל', labelBg: '#1F3F8A', to: { room: 'lobby', at: [0, -1.8], yaw: 0 }, inside: { x: 0, z: -0.5 } },
      { id: 'garage', ...bay, kind: 'bay', view: 'garage', w: 7, color: '#28405f', accent: '#ffcf5a', label: 'חניון ניידות', labelBg: '#28405f', to: { room: 'garage', at: [25, -1.8], yaw: 0 }, inside: { x: 25, z: -0.5 } },
    ],
  };
};
