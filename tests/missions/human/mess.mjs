// השחקן שטועה: בכל שינוי שלב עושים משהו לא צפוי, במקשים, וחוזרים למשימה. n — מספר השינוי.
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const away = async (h, s) => { const t = s.a && s.a.target; const g = t ? { x: Math.max(400, Math.min(3600, 2 * s.p.x - t.x)), z: Math.max(400, Math.min(3600, 2 * s.p.z - t.z)) } : { x: s.p.x + 300, z: s.p.z }; const q = h.net.nearest(g.x, g.z, { maxDist: 900 }); if (q) await h.driveTo(q, { max: 60 * 25, until: 'none' }); };
const ACTS = {
  back: async (h, s) => { if (s.vid && s.v.kind !== 'boat') { h.log('   ☻ נוסע לכיוון ההפוך 25 שנ׳'); await away(h, s); } },
  out: async (h, s) => { if (s.vid && s.v.kind !== 'boat') { h.log('   ☻ יוצא מהרכב, הולך 20 מ׳ ולוקח את הרכב הקרוב'); await h.exitCar(); await h.walkTo({ x: s.p.x + 20, z: s.p.z + 8 }, { near: 2, max: 900, until: 'none' }); await h.nearestCar(200); } },
  spamF: async (h) => { h.log('   ☻ F ×20'); for (let i = 0; i < 20; i++) await h.tap('action', 3); },
  phone: async (h) => { h.log('   ☻ טלפון באמצע'); await h.tap('phone'); await h.step(120); await h.shot('phone'); for (let k = 0; k < 4; k++) { await h.tap('phone'); await h.step(40); if (!(await h.status()).ui) break; } if ((await h.status()).ui) h.note('הטלפון נשאר פתוח'); },
  crash: async (h, s) => { if (s.vid && s.v.kind !== 'boat') { h.log('   ☻ מתנגש'); await h.hold('up', 200); await h.hold('right', 40); await h.hold('up', 200); } },
  // מפסיד בכוונה: עומד במקום עד שגדעון מגיע ראשון (המנוע אומר "נכשלה"); הלולאה של play לוחצת G — נסה שוב
  lose: async (h, s) => { if (s.a.type !== 'race' || s.a.phase !== 'run' || h.lost) return; h.lost = 1; h.log('   ☻ עומד במירוץ ומפסיד'); for (let k = 0; k < 400; k++) { await h.step(60); const q = await h.status(true); if (!q.a) { h.log('   ☻ הפסיד אחרי ' + k + " שנ'"); await h.shot('lost'); return; } } h.note('עמדו 400 שנ׳ במירוץ ולא הפסידו'); },
  // נתפס במשטרה: דרגת החיפוש נקבעת בקוד (עזרה!), משם עומדים עד שנתפסים
  bust: async (h, s) => { if (h.busted || !s.vid || s.v.kind === 'boat' || !s.a.target) return; h.busted = 1; h.log('   ☻ המשטרה מחפשת, ועומדים'); await h.ev(() => window.__TC3D.api('police').setWanted(2)); for (let k = 0; k < 120; k++) { await h.step(60); const q = await h.status(true); if (!q.a) { h.log('   ☻ נתפס אחרי ' + k + " שנ'"); await h.shot('busted'); return; } if (!q.wanted && k > 5) { h.log('   ☻ המשטרה ויתרה / נתפס בלי כישלון, ' + k + " שנ'"); await h.shot('bust_end'); return; } } h.note('120 שנ׳ עומדים עם שני כוכבים ולא נתפסו'); await h.ev(() => window.__TC3D.api('police').clear('test')); },
  map: async (h) => { h.log('   ☻ מפה והשהיה'); await h.tap('map'); await h.step(60); await h.tap('map'); await h.step(20); await h.tap('pause'); await h.step(10); await h.tap('pause'); await h.step(20); },
};
const seq = (list) => ({ step: async (h, s, k, n) => { const f = ACTS[list[n % list.length]]; if (f) await f(h, s); await h.step(20); await h.bad('בלגן ' + list[n % list.length] + ' ' + k); return true; } });
export const MESS = { a: seq(['spamF', 'back', 'phone', 'out', 'crash', 'map']), c: seq(['lose', 'lose']), d: seq(['bust', 'bust']), b: seq(['phone', 'out', 'spamF', 'crash', 'map', 'back']) };
void D;
