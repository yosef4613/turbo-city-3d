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
// ---- סידורים באמצע משימה, במקשים: קונים שדרוג בטלפון, ונוסעים הביתה לישון ----
const focus = (h) => h.ev(() => { const e = [...document.querySelectorAll('.focus')].find((x) => x.offsetParent); return e ? e.textContent.trim().slice(0, 80) : ''; });
const press = async (h, k, n = 1) => { for (let i = 0; i < n; i++) { await h.tap(k); await h.real(0.15); } };
export async function buy(h) {
  const m0 = (await h.status()).money; await h.tap('phone'); await h.real(0.6); if (!(await h.status()).ui) { await h.tap('phone'); await h.real(0.6); }
  const find = async (re, keys) => { const seen = []; for (const k of keys) { const f = await focus(h); seen.push(f.slice(0, 20)); if (re.test(f)) return true; await press(h, k); } console.log('   קנייה: לא נמצא ' + re + ' · ' + [...new Set(seen)].join(' / ')); return false; };
  let got = ''; const grid = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown'];
  if (await find(/^מוסך/, grid)) { await h.shot('garage_tile'); await press(h, 'enter'); await h.real(0.6); await h.shot('garage_open'); if (await find(/^(מנוע|בלמים|אחיזה|צמיגים|ניטרו).*₪/, Array(24).fill('ArrowDown'))) { got = await focus(h); await h.shot('buy'); await press(h, 'enter'); await h.real(0.8); await h.shot('buy_confirm'); await press(h, 'action'); await h.real(0.8); await h.shot('bought'); } }
  for (let k = 0; k < 6 && (await h.status()).ui; k++) { await h.tap(k ? 'phone' : 'use'); await h.real(0.4); }
  const m1 = (await h.status()).money; console.log(`   ☻ קנייה באמצע: ${got} · ₪${m0} → ₪${m1}`); return m1 < m0;
}
export async function sleep(h, want = 'לנוח') {
  const q0 = await h.ev(() => window.__TC3D.api('home').sill()), D = { x: q0.x, z: q0.z, label: 'הבית' }, t0 = await h.ev(() => window.__TC3D.api('core').time().tod); let s = await h.status();
  if (!s.vid && Math.hypot(s.p.x - D.x, s.p.z - D.z) > 90) await h.nearestCar(400);
  if ((await h.status()).vid) { await h.driveTo(D, { stopShort: 22, until: 'none', max: 60 * 420 }); await h.exitCar(); }
  for (let k = 0; k < 5 && !(await h.status()).in; k++) { await h.walkTo(D, { near: 0.6, max: 2400, slow: true, until: 'none' }); await h.ev(([x, z]) => window.__H.look(x, z), [D.x, D.z - 3]); await h.hold('up', 80); await h.step(60); }
  s = await h.status(); if (!s.in) { await h.shot('door'); console.log('   ☻ שינה: לא נכנסתי הביתה (' + Math.round(s.p.x) + ',' + Math.round(s.p.z) + ')'); return false; }
  const bed = await h.ev(() => (window.__TC3D.api('home').interior().actions || []).filter((a) => a.act === 'sleep').sort((a, b) => (a.y || 0) - (b.y || 0))[0]);
  if (bed) await h.indoor({ x: bed.x, z: bed.z, label: 'המיטה' }, { near: 0.35, until: 'none', max: 3000 });
  await h.shot('bed'); await h.tap('action'); await h.real(0.6); await h.shot('bed_menu');
  for (let k = 0; k < 10 && !(await focus(h)).includes(want); k++) await press(h, k < 5 ? 'ArrowDown' : 'ArrowLeft'); const f = await focus(h);
  await press(h, 'action'); await h.real(3); await h.shot('slept'); const t1 = await h.ev(() => window.__TC3D.api('core').time().tod); if ((await h.status()).ui) await press(h, 'use');
  console.log(`   ☻ שינה באמצע: "${f}" · ${t0.toFixed(1)} → ${t1.toFixed(1)}`);
  for (let k = 0; k < 5 && (await h.status()).in; k++) { await h.indoor({ x: D.x, z: D.z + 0.45, label: 'היציאה' }, { near: 0.3, until: 'none', max: 3000 }); await h.ev(() => window.__H.indoorPush(0, 1)); await h.step(60); }
  s = await h.status(); if (s.in) console.log('   ☻ שינה: לא יצאתי'); return !s.in;
}
