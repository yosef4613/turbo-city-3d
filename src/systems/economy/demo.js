// ?test=economy — רצף בדיקה בתוך המשחק: קנייה, שדרוג, עבודה שמשלמת, עסק שמכניס (שעות משחק אמיתיות), איסוף,
// תצוגה לפני קנייה (צבע ורכב — עם במה ומצלמה), שמירה וטעינה. התוצאות — ב-snapshot().demo (הבדיקה: tests/economy/economy.mjs).
// רץ רק במצב בדיקה עם test=economy. כל שלב מחכה כמה צעדים (במצב ידני — __TC3D.step).

export function createDemo(ctx, api, { cfg, quote, state }) {
  const checks = [];
  const ev = [];
  let phase = 'start';
  let enteredAt = 0;
  let shot = null;
  let doneFlag = false;
  const mem = {};
  const ok = (name, pass, info = '') => checks.push({ name, pass: !!pass, info: String(info) });
  const core = () => ctx.api('core');

  for (const t of ['money:changed', 'garage:upgraded', 'garage:painted', 'garage:vehicle', 'business:bought', 'business:income', 'job:rank', 'garage:preview']) {
    ctx.on(t, (e) => { ev.push({ t, e }); if (ev.length > 80) ev.shift(); });
  }
  const had = (t, since) => ev.slice(since).some((x) => x.t === t);

  const PH = [
    ['start', 5, () => {
      ok('כסף בהתחלה ₪' + cfg.startMoney, api.money() === cfg.startMoney, api.money());
      ok('בלי מוסך — אין שדרוג', api.buyUpgrade('engine') === false);
    }],
    ['upgrade', 20, () => {
      mem.ev = ev.length;
      api.unlock('garage');
      const price = cfg.upgrades.parts.engine.levels[0].price;
      const r = api.buyUpgrade('engine');
      ok('קניית שדרוג (מנוע 1)', r && api.upgrades().engine === 1 && api.money() === cfg.startMoney - price, `money ${api.money()}`);
      ok('אירוע garage:upgraded', had('garage:upgraded', mem.ev));
      ok('רמה 2 נעולה עד משימה 8', api.buyUpgrade('engine') === false && /משימה 8/.test(api.upgradeCatalog().find((c) => c.part === 'engine' && c.level === 2).reason || ''));
    }],
    ['job', 20, () => {
      mem.before = api.money();
      mem.q = quote('taxi', { distance: 1500, smooth: 1 });
      ctx.emit('job:completed', { job: 'taxi', distance: 1500, smooth: 1 });
    }, () => {
      const j = api.jobs().find((x) => x.id === 'taxi');
      ok('עבודה שמשלמת (מונית 1.5 ק"מ)', mem.q.pay > 0 && api.money() === mem.before + mem.q.pay, `₪${mem.q.pay} (בסיס ${mem.q.base}, טיפ ${mem.q.bonus})`);
      ok('XP לעבודה', j && j.xp === Math.round(mem.q.pay * cfg.jobs.ranks.xpPerPay), j && j.xp);
      const far = quote('delivery', { distance: 2500 }), near = quote('delivery', { distance: 700 });
      ok('שכר לפי מרחק', far.pay > near.pay, `${near.pay} → ${far.pay}`);
      const isl = quote('delivery', { distance: 1500, style: 'island' }), dt = quote('delivery', { distance: 1500, style: 'downtown' });
      ok('שכר לפי מקום (האי)', isl.pay > dt.pay, `${dt.pay} → ${isl.pay}`);
    }],
    ['business', 10, () => {
      mem.ev = ev.length;
      ok('קניית עסק (גלידת הכפר)', api.buyBusiness('icecream') && api.businesses().find((b) => b.id === 'icecream').owned, api.money());
      ok('אירוע business:bought', had('business:bought', mem.ev));
      mem.tod = ctx.clock.tod;
      core().setTimeScale(600); // 10 שעות משחק לשנייה — שעה כל 6 צעדים
    }],
    ['hours', 40, null, () => {
      core().setTimeScale(1);
      core().setTime(mem.tod); // חזרה לשעת הזהב (לצילומים)
      const b = api.businesses().find((x) => x.id === 'icecream');
      mem.till = b.till;
      ok('העסק מכניס לפי שעת משחק', b.till >= b.income * 4 && b.till <= b.cap, `קופה ₪${b.till}, ${b.income} לשעה`);
    }],
    ['collect', 10, () => {
      mem.ev = ev.length;
      const m0 = api.money();
      const got = api.collect('icecream', { remote: true });
      ok('איסוף הקופה (מרחוק, עמלה 10%)', got > 0 && got === Math.floor(mem.till * (1 - cfg.businesses.remoteFee)) && api.money() === m0 + got, `₪${got}`);
      ok('אירוע business:income', had('business:income', mem.ev));
      ok('הקופה התרוקנה', api.businesses().find((x) => x.id === 'icecream').till === 0);
    }],
    ['paint', 150, () => {
      api.add(30000, 'demo');
      api.unlock('garage_upgrades');
      ctx.emit('story:chapter', { chapter: 3 });
      const r = api.previewPaint('turbo_gold');
      mem.paint = r;
      ok('תצוגה לפני צביעה — רכב על הבמה', r && r.vid && (api.preview() || {}).kind === 'paint', r && r.vid);
      shot = 'paint';
    }, () => {
      const m0 = api.money();
      const c = api.paintCatalog().find((x) => x.id === 'turbo_gold');
      const r = api.confirmPreview();
      const can = typeof ctx.api('vehicles').setColor === 'function';
      ok('צביעה אחרי התצוגה' + (can ? '' : ' (אין vehicles.setColor — לא מחייב)'), can ? r && api.money() === m0 - c.price : r === false && api.money() === m0, `₪${c.price}`);
      ok('הבמה התפנתה', api.preview() === null || !can);
      api.endPreview();
    }],
    ['vehicle', 170, () => {
      const r = api.previewVehicle('wedge');
      mem.veh = r;
      ok('תצוגה לפני קניית רכב ("טריז")', r && r.vid && !r.owned && r.reason === null, r && `${r.name} ₪${r.price}`);
      shot = 'vehicle';
    }, () => {
      const m0 = api.money();
      const r = api.confirmPreview();
      const own = api.ownedVehicles().find((v) => v.id === 'wedge');
      ok('קניית מכונית־על בפרק 3', r && own && api.money() === m0 - mem.veh.price, own && own.vid);
      ok('הרכב הקנוי חונה ליד המוסך', own && own.vid && ctx.api('vehicles').get(own.vid));
      ok('"שביט" נעולה עד פרק 4', api.buyVehicle('comet') === false && /פרק 4/.test(api.vehicleCatalog().find((v) => v.id === 'comet').reason || ''));
    }],
    ['upgrade-preview', 90, () => {
      const r = api.previewUpgrade('nitro');
      ok('תצוגה לפני שדרוג — לפני ואחרי', r && r.after.nitro > r.before.nitro && r.price === cfg.upgrades.parts.nitro.levels[0].price, r && `ניטרו ${r.before.nitro} → ${r.after.nitro}`);
      shot = 'upgrade';
    }, () => {
      ok('קניית ניטרו 1', api.confirmPreview() && api.upgrades().nitro === 1);
      api.endPreview();
    }],
    ['save', 10, () => {
      mem.saved = { money: api.money(), up: api.upgrades(), owned: api.businesses().filter((b) => b.owned).map((b) => b.id).join(','), xp: api.jobs().find((j) => j.id === 'taxi').xp };
      ok('שמירה', core().save('econ_demo') === true);
      api.buyUpgrade('brakes');
      api.buyBusiness('cafe');
      api.spend(1000, 'demo');
    }],
    ['load', 10, () => {
      const r = core().load('econ_demo');
      const now = { money: api.money(), up: api.upgrades(), owned: api.businesses().filter((b) => b.owned).map((b) => b.id).join(','), xp: api.jobs().find((j) => j.id === 'taxi').xp };
      ok('טעינה מחזירה הכול', r && JSON.stringify(now) === JSON.stringify(mem.saved), JSON.stringify(now));
      ok('המוסך פתוח אחרי טעינה', api.unlocked('garage') && api.unlocked('garage_upgrades'));
    }],
    ['done', 1, () => { doneFlag = true; shot = null; }],
  ];

  let idx = -1;
  let after = null;
  function enter(i, tick) {
    idx = i;
    enteredAt = tick;
    const [name, , onEnter, onAfter] = PH[i];
    phase = name;
    after = onAfter || null;
    try { if (onEnter) onEnter(); } catch (e) { ok('שגיאה בשלב ' + name, false, e && e.message); }
  }

  return {
    update(tick) {
      if (doneFlag) return;
      if (idx < 0) { enter(0, tick); return; }
      if (tick - enteredAt >= PH[idx][1]) {
        try { if (after) after(); } catch (e) { ok('שגיאה בבדיקת ' + phase, false, e && e.message); }
        after = null;
        if (idx + 1 < PH.length) enter(idx + 1, tick);
      }
    },
    info: () => ({ phase, done: doneFlag, shot, pass: checks.filter((c) => c.pass).length, fail: checks.filter((c) => !c.pass).length, checks: checks.slice() }),
  };
}
