// תלונה 7: ביצועים ברזולוציה של הבעלים — 1280×720, ‏deviceScaleFactor 1.5 (‏1920×1080 בפועל).
// ב-SwiftShader אין GPU אמיתי: מודדים רק קריאות ציור, משולשים וגודל הקנבס (לא fps).
// א: משחק רגיל עם ?diag (לוח האבחון) — משחק חדש, דילוג, המשימה הראשונה בטרמינל.
// ב: ?test — נקודות לאורך המסלול של m01 (טרמינל → כביש הטבעת → המוסך), ‏low/medium/high, יום ולילה.
import { open, newGame, OUT } from './lib.mjs';
const part = process.argv[2] || 'ab';
if (part.includes('a')) {
  const g = await open('?nosave&diag', { w: 1280, h: 720, dpr: 1.5 });
  const { page, sleep } = g;
  await newGame(g);
  const dump = () => page.evaluate(() => {
    const c = document.querySelector('canvas');
    const panel = [...document.querySelectorAll('div')].find((d) => /קריאות/.test(d.innerText || '') && d.children.length < 60 && (d.innerText || '').length < 3000);
    return { canvas: c ? [c.width, c.height] : null, css: c ? [c.clientWidth, c.clientHeight] : null, dpr: devicePixelRatio, panel: panel ? panel.innerText.replace(/\s+/g, ' ').slice(0, 700) : null };
  });
  for (let i = 0; i < 3; i++) { await sleep(15000); console.log('א', i, JSON.stringify(await dump())); }
  await page.screenshot({ path: `${OUT}/s12_diag.png`, scale: 'css' });
  console.log(g.log.slice(0, 5).join('\n'));
  await g.close();
}
if (part.includes('b')) {
  const g = await open('?test&rstill&nosave&tod=12', { w: 1280, h: 720, dpr: 1.5 });
  const { page } = g;
  const spots = [['טרמינל (התחלת m01)', 1945, 3353, Math.PI], ['כביש הגישה לשדה', 1700, 3000, -2.6], ['כביש הטבעת — הגשר המערבי', 1160, 2300, 0], ['המוסך בעיר העתיקה', 1414, 2185, 0], ['מרכז העסקים', 2000, 1800, 0]];
  for (const tod of [12, 22]) for (const q of ['low', 'medium', 'high']) {
    const rows = await page.evaluate(([spots, q, tod]) => {
      const T = window.__TC3D, R = T.api('render');
      T.settings ? T.settings.set('quality', q) : null;
      try { T.api('core').setTime(tod); } catch { /* */ }
      const out = [];
      for (const [name, x, z, h] of spots) {
        T.api('player').teleport(x, z, h); T.step(240); T.render(); T.render(); T.render();
        const s = R.stats(), c = R.canvas ? R.canvas() : document.querySelector('canvas');
        out.push({ name, q: R.quality(), calls: s.calls, tris: Math.round(s.triangles / 1000) + 'k', canvas: c ? c.width + '×' + c.height : '?' });
      }
      return out;
    }, [spots, q, tod]);
    for (const r of rows) console.log('ב', tod === 12 ? 'יום' : 'לילה', JSON.stringify(r));
  }
  await page.screenshot({ path: `${OUT}/s12_garage_1920.png`, scale: 'css' });
  await g.close();
}
