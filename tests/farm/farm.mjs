#!/usr/bin/env node
// החווה — המחזור המלא במקשים אמיתיים, ברגל: חרישה (F) → חנות (F, מסך הקנייה הגדול) → זריעה → השקיה → 4 שלבים → קציר → מכירה.
// ועוד: תפוחים, הפסקה באמצע והמשך, גידול כשרחוקים (בלי ציור), שמירה וטעינה, P תמיד טלפון, קניית החנות.
// שימוש: node tests/farm/farm.mjs [--no-build] · TC3D_DIST=<תיקייה>
import { start, ok, shop, clickShop } from './lib.mjs';
const S = await start({ query: 'quality=low&tod=10' }), { page, step, key } = S;
const E = (f, a) => page.evaluate(f, a);
const prompt = () => E(() => { const e = document.querySelector('.actprompt'); return e && e.classList.contains('on') ? e.textContent : ''; });
const money = () => E(() => __F.A('economy').money());
const phoneOpen = () => E(() => __F.A('ui').isOpen());
const tapBtn = async (id) => { await page.waitForTimeout(150); const b = page.locator(`[data-id="${id}"]`).first(); await b.scrollIntoViewIfNeeded(); await b.click(); await step(page, 3); await page.waitForTimeout(120); };

ok('המערכת עלתה', await E(() => __TC3D.statuses().farm === 'ok' || JSON.stringify(__TC3D.statuses().farm)) === true, JSON.stringify(await E(() => __TC3D.statuses().farm)));
ok('החוזה מלא', JSON.stringify(await E(() => __TC3D.contract())) === '{}');
ok('רחוק מהחווה: בלי ציור', await E(() => !__F.A('farm').draw().visible));

// 1) חרישה: D1-F4 (שלף) — עומדים בשולי החלקה
await E(() => __F.go(110, 97)); await step(page, 30);
ok('הנחיה: לחרוש', /לחרוש/.test(await prompt()), await prompt());
await key(page, 'KeyF'); await step(page, 120);
const mid = await E(() => __F.pl('D1-F4').op);
ok('החרישה מתקדמת ורואים כמה', mid && mid.kind === 'plow' && mid.done > 0.1 && mid.done < 0.9 && /%/.test(await prompt()), JSON.stringify(mid) + ' ' + await prompt());
ok('רואים את העבודה: אבק חרישה', await E(() => { __TC3D.step(2); const m = __F.A('render').scene().getObjectByName('farm-fx'); let n = 0; for (let i = 0; i < m.count; i++) if (m.instanceMatrix.array[i * 16 + 5] > 0.01) n++; return m.visible && n > 3 && Number.isFinite(m.instanceMatrix.array[12]); }));
await page.keyboard.down('KeyW'); await step(page, 12); await page.keyboard.up('KeyW'); await step(page, 10);
const paused = await E(() => __F.pl('D1-F4').op);
ok('זזים — נעצר, ולא נמחק', paused && paused.done >= mid.done && await E(() => !__TC3D.state().farm.working));
await E(() => __F.go(110, 97)); await step(page, 12); ok('הנחיה: להמשיך', /להמשיך/.test(await prompt()), await prompt());
await key(page, 'KeyF'); await step(page, 600);
ok('חרוש', await E(() => __F.pl('D1-F4').phase) === 'plowed');

// 2) בלי זרעים; F פותח את הבחירה, P פותח וסוגר טלפון
await step(page, 10); await key(page, 'KeyF'); ok('F ליד שדה חרוש — בוחרים מה לזרוע', await phoneOpen() && await page.locator('[data-id="sow_onion"]').count() === 1);
ok('בלי זרעים — הכפתור כבוי', await page.locator('[data-id="sow_onion"]').isDisabled());
await key(page, 'KeyP'); await page.waitForTimeout(200); ok('P סוגר את הטלפון', !(await phoneOpen()));

// 3) החנות: קונים זרעים
await E(() => __F.go(22, 25.5)); await step(page, 30); ok('הנחיה בחנות', /חנות התוצרת/.test(await prompt()), await prompt());
const m0 = await money(); await key(page, 'KeyF'); await page.waitForFunction(() => { const s = __TC3D.state().ui.shop; return !!s && s.items.every((q) => q.pic); }, null, { timeout: 30000, polling: 100 }).catch(() => {});
const sh = await shop(page); ok('F בחנות — מסך הקנייה הגדול, עם תמונה לכל כרטיס', !!sh && sh.items.filter((q) => q.group.startsWith('זרעים')).length === 11 && sh.items.every((q) => q.pic), JSON.stringify(sh && sh.items.map((q) => q.name + (q.pic ? '' : ' (בלי תמונה)'))));
await clickShop(page, step, 'זרעי בצל'); await clickShop(page, step, 'זרעי בצל');
ok('קנינו 2 מנות זרעי בצל (40 ₪), והמסך נשאר פתוח', await money() === m0 - 80 && await E(() => __F.A('farm').info().seeds.onion) === 2 && (await shop(page) || {}).cur === 'זרעי בצל', `${m0} → ${await money()}`);
await key(page, 'KeyE'); await page.waitForTimeout(200); ok('E יוצא מהחנות', !(await shop(page)));

// 4) זריעה והשקיה
await E(() => __F.go(110, 97)); await step(page, 20); await key(page, 'KeyF'); await tapBtn('sow_onion');
ok('הזריעה התחילה והטלפון נסגר', !(await phoneOpen()) && await E(() => (__F.pl('D1-F4').op || {}).kind) === 'sow');
await step(page, 480); ok('נזרע', await E(() => __F.pl('D1-F4').phase) === 'sown');
await step(page, 10); ok('הנחיה: להשקות', /להשקות/.test(await prompt()), await prompt());
await key(page, 'KeyF'); await step(page, 420); ok('הושקה וגדל', await E(() => __F.pl('D1-F4').phase) === 'growing' && await E(() => __F.pl('D1-F4').left) > 195);

// 5) גדל כשרחוקים, בחישוב בלבד; 4 שלבים
const seen = [];
await E(() => { __F.A('player').teleport(1500, 2200, 0); __F.st(60); });
const far0 = await E(() => __F.A('farm').draw()); await E(() => __F.st(600));
ok('רחוק: הזמן רץ, בלי ציור', !far0.visible && await E(() => __F.pl('D1-F4').left) < 200, `עוד ${await E(() => __F.pl('D1-F4').left)} שנ׳`);
await E(() => __F.go(110, 97)); await step(page, 60);
for (let i = 0; i < 50; i++) { const k = await E(() => { const s = __F.pl('D1-F4').stage; __F.A('farm').grow(5); __F.st(2); return s; }); if (seen[seen.length - 1] !== k) seen.push(k); }
ok('ארבעת השלבים לפי הסדר', seen.join() === '1,2,3,4', seen.join());

// 6) קציר ביד ומכירה
await step(page, 20); ok('הנחיה: לקצור', /לקצור|לקטוף/.test(await prompt()), await prompt());
await key(page, 'KeyF'); await step(page, 400); ok('10 שקי בצל בתיק', await E(() => __F.A('farm').info().bag.onion) === 10 && await E(() => __F.pl('D1-F4').phase) === 'raw');
await E(() => __F.go(-128, 10.5)); await step(page, 20); ok('חנות הכפר', /חנות הכפר/.test(await prompt()), await prompt());
const m1 = await money(); await key(page, 'KeyF'); await clickShop(page, step, 'שקי בצל'); ok('מכרנו 10 × 22 ₪', await money() === m1 + 220, `${m1} → ${await money()}`);
ok('התיק ריק — כתוב על הכרטיס', (await shop(page)).items.some((q) => q.name === 'תוצרת למכירה' && q.state === 'התיק ריק')); await key(page, 'KeyE'); await page.waitForTimeout(200);

// 7) תפוחים
await E(() => __F.go(65, 122.6)); await step(page, 20); ok('הנחיה במטע', /תפוחים/.test(await prompt()), await prompt()); await key(page, 'KeyF'); await step(page, 200); ok('3 ארגזי תפוחים', await E(() => __F.A('farm').info().bag.apple) === 3);

// 8) שמירה וטעינה
const before = await E(() => JSON.stringify(__F.A('farm').plots().map((p) => [p.id, p.phase, p.crop]))); await E(() => { __TC3D.save('t'); __F.A('farm').grow(5000); __TC3D.load('t'); __F.st(5); });
ok('שמירה וטעינה', await E(() => JSON.stringify(__F.A('farm').plots().map((p) => [p.id, p.phase, p.crop]))) === before && await E(() => __F.A('farm').info().bag.apple) === 3);

// 9) החנות כעסק: קונים, והתוצרת נמכרת ב-10% יותר
await E(() => { __F.A('economy').add(5000, 'test'); __F.A('economy').unlock('garage'); __F.go(22, 25.5); }); // נכסים קונים רק אחרי משימה 2 (r5-econ)
await step(page, 20); await key(page, 'KeyF'); await clickShop(page, step, 'לקנות את החנות'); await step(page, 5);
ok('קנינו את חנות החווה', await E(() => __F.A('economy').businesses().find((b) => b.id === 'farmshop').owned));
ok('הבעלים מוכר ב-10% יותר', await E(() => __F.A('farm').price('onion')) === 24 && await E(() => __F.A('farm').price('apple')) === 42);
// הטלפון בנקודת מכירה מוביל אל אותו מסך
await E(() => __F.st(200)); await E(() => __F.go(22, 25.5)); await step(page, 20); await E(() => __F.A('ui').openPhone('farm')); await tapBtn('farm_shop'); await page.waitForTimeout(300);
ok('מהטלפון: "לפתוח את החנות" פותח את המסך הגדול', !!(await shop(page)) && !(await E(() => __TC3D.state().ui.phone && __TC3D.state().ui.phone.open)));
await key(page, 'KeyE');
ok('בלי שגיאות בקונסול', !S.errors.length, S.errors.slice(0, 3).join(' | ')); ok('המערכת לא נפלה לגיבוי', await E(() => __TC3D.statuses().farm) === 'ok');
await S.end();
