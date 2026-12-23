// מדידת חפיפה של קולות (r3-voice): משחק אמיתי עם הקשר שמע פעיל (Chromium עם autoplay), ברכב, הרדיו דולק.
// הזמן עובר בקצב אמיתי (צעד סימולציה של ~0.1 שנ' בכל ~0.1 שנ' אמיתית), כדי שהקולות, הרדיו והתורים יתנהגו כמו אצל שחקן.
// מעקב אחרי כל מקורות הדיבור:
//   - ערוץ הדיאלוג (audio:voice-start/end, channel 'dialog') — משימות, טלפון, שיחות פנים אל פנים, הצוות.
//   - ערוץ הרדיו של הקולות (channel 'radio') — מרדכי, פודקאסטים, מבזקים, פרסומות, פינות.
//   - קטע מוקלט של הרדיו (radio.nowPlaying: kind show/ad) שנשמע (רמת הרדיו אחרי duck מעל -40dB).
// חפיפה = שני מקורות דיבור נשמעים יחד. נספר: מספר הפעמים (מעבר משקט-חפיפה לחפיפה) והזמן הכולל.
// הנהג: כל משימה מתחילה מיד כשהקודמת נגמרה (בזמן ששורת הניצחון עוד מתנגנת — כמו שחקן שלוחץ G). שלבי נסיעה
// מדולגים (advance) אחרי שהדיבור של השלב נגמר; שיחות, פתיחים ושורות — בזמן אמיתי.

export async function openAudio(browser, url) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(url);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  await page.mouse.click(160, 90);
  await page.waitForFunction(() => window.__TC3D.api('audio').ctxState() === 'running', null, { timeout: 15000 });
  await page.evaluate(() => {
    const T = window.__TC3D;
    const W = (window.__ov = { dlg: new Set(), rad: new Set(), on: false, count: 0, sec: 0, samples: 0, log: [], last: (T.events(1)[0] || { seq: 0 }).seq, t0: performance.now(), prevT: performance.now() });
    W.pull = () => {
      for (const e of T.events(300)) {
        if (e.seq <= W.last) continue;
        W.last = e.seq;
        const p = e.payload || {};
        if (e.type === 'audio:voice-start') (p.channel === 'radio' ? W.rad : W.dlg).add(p.id);
        else if (e.type === 'audio:voice-hold') { if (p.on) W.rad.delete(p.id); else W.rad.add(p.id); }   // הרדיו מוחזק בזמן שיחה
        else if (e.type === 'audio:voice-end') { W.dlg.delete(p.id); W.rad.delete(p.id); }
      }
    };
    W.sample = (tag) => {
      W.pull();
      const A = T.api('audio');
      const np = A.nowPlaying() || {};
      const lv = (A.levels && A.levels()) || ((T.state().audio || {}).level) || {};
      const radioSpeech = (np.kind === 'show' || np.kind === 'ad') && (lv.radio == null || lv.radio > -40);
      const n = W.dlg.size + W.rad.size + (radioSpeech ? 1 : 0);
      const now = performance.now(), dt = (now - W.prevT) / 1000; W.prevT = now;
      W.samples++;
      const ov = n >= 2;
      if (ov) { W.sec += dt; if (!W.on) { W.count++; W.log.push({ tag, t: Math.round((now - W.t0) / 100) / 10, dlg: W.dlg.size, rad: W.rad.size, radioSpeech, np: np.kind || null, title: np.title || '' }); } }
      W.on = ov;
      return { n, dlg: W.dlg.size, rad: W.rad.size, radioSpeech };
    };
  });
  return { page, errors };
}

// נכנסים לרכב, הרדיו על "קול טורבו"
export async function intoCar(page) {
  await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    T.step(20);
    if (!P.vehicle()) { const p = P.position(); const vid = V.spawn('sedan', { x: p.x + 3, z: p.z, heading: 0 }); T.step(3); P.teleport(p.x + 1, p.z, 0); P.enter(vid); T.step(40); }
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ריצה של שניות אמיתיות (בלי משימה) — רק דגימה
export async function idle(page, sec, tag = 'idle') {
  const end = Date.now() + sec * 1000;
  while (Date.now() < end) { await page.evaluate((tag) => { window.__TC3D.step(6); window.__ov.sample(tag); }, tag); await sleep(60); }
}

// משימות ברצף, בזמן אמיתי. מחזיר {count, sec, perMission, log}
export async function runMissions(page, ids, { maxSec = 240 } = {}) {
  const per = {};
  for (const id of ids) {
    const c0 = await page.evaluate(() => window.__ov.count);
    const ok = await page.evaluate((id) => {
      const T = window.__TC3D, M = T.api('missions');
      if (M.active()) M.abort();
      window.__drv = { quiet: 0, idx: -1 };
      return M.start(id, { force: true });
    }, id);
    const end = Date.now() + maxSec * 1000;
    let doneM = false;
    while (ok && Date.now() < end) {
      doneM = await page.evaluate((id) => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), A = T.api('audio'), N = T.api('npc');
        T.step(6);
        const s = window.__ov.sample(id);
        const a = M.active();
        if (!a || a.id !== id) return true;
        const d = window.__drv;
        if (a.index !== d.idx) { d.idx = a.index; d.quiet = 0; }
        if (a.need) {   // השלב צריך רכב מסוים — נכנסים אליו (נשארים ברכב, הרדיו ממשיך)
          const vid = a.needVid || V.spawn('sedan', { x: P.position().x + 4, z: P.position().z, heading: 0 });
          const v = V.get(vid);
          if (v) { if (P.vehicle()) { P.exit(); T.step(40); } P.teleport(v.x + 2, v.z, 0); T.step(3); P.enter(vid); T.step(30); }
          return false;
        }
        const talking = A.speaking() || s.dlg > 0 || (N && N.conversing && N.conversing() !== null);
        d.quiet = talking ? 0 : d.quiet + 1;
        if (a.intro || a.type === 'talk') { if (/^E —/.test(a.objective || '')) M.trigger('interact'); return false; }
        if (d.quiet > 15) { d.quiet = 0; M.advance(); }   // שלב משחק — מדלגים אחרי ~1.5 שנ' של שקט
        return false;
      }, id);
      if (doneM) break;
      await sleep(60);
    }
    // אחרי המשימה האחרונה — שורת הניצחון עד הסוף
    if (id === ids[ids.length - 1]) await idle(page, 12, id + ':end');
    const c1 = await page.evaluate(() => window.__ov.count);
    per[id] = { overlaps: c1 - c0, finished: doneM };
  }
  const W = await page.evaluate(() => ({ count: window.__ov.count, sec: Math.round(window.__ov.sec * 10) / 10, samples: window.__ov.samples, log: window.__ov.log.slice(0, 40) }));
  return { ...W, perMission: per };
}
