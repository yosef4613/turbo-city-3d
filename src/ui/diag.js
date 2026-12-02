// לוח האבחון (?diag) — DOM בצד שמאל, בין השעון/הרדיו של ה-HUD למפה הקטנה, מעל המשחק. המידע והפעולות — src/core/diag.js.
// עברית, RTL, קריא גם בזמן נסיעה: שורות קצרות, צבע אזהרה כשהקצב נמוך או כשההקשר אבד.
const CSS = `
.tc-diag{position:fixed;left:12px;top:104px;z-index:60;width:340px;max-height:calc(100vh - 290px);min-height:120px;overflow:auto;direction:rtl;
  background:rgba(8,14,20,0.86);color:#e8eef3;border:1px solid #ffffff22;border-radius:10px;padding:10px 12px;
  font:12px/1.45 var(--tc-font-num, 'Segoe UI', Arial, sans-serif);box-shadow:0 8px 24px rgba(0,0,0,0.4);pointer-events:auto;user-select:text}
.tc-diag h3{margin:0 0 6px;font-size:13px;font-weight:700;color:#ffe08a;display:flex;justify-content:space-between;align-items:center}
.tc-diag .r{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dashed #ffffff14;padding:1px 0}
.tc-diag .r b{font-weight:600;color:#fff;text-align:left;direction:ltr;unicode-bidi:plaintext}
.tc-diag .warn b{color:#ffd166}.tc-diag .bad b{color:#ff6d6d}.tc-diag .good b{color:#63d99a}
.tc-diag .btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tc-diag button{font:inherit;font-weight:600;border:0;border-radius:7px;padding:5px 10px;cursor:pointer;background:#2b3a46;color:#fff}
.tc-diag button.main{background:#ffcf4a;color:#1b1f24}
.tc-diag button:disabled{opacity:0.5;cursor:default}
.tc-diag .bar{height:5px;background:#ffffff18;border-radius:3px;margin:6px 0 2px;overflow:hidden}.tc-diag .bar i{display:block;height:100%;width:0;background:#62c8f4}
.tc-diag pre{white-space:pre-wrap;direction:rtl;font:11px/1.4 inherit;background:#00000040;border-radius:6px;padding:6px;margin:6px 0 0;max-height:300px;overflow:auto}
.tc-diag .msg{color:#63d99a;min-height:1em;margin-top:4px}
.tc-diag.min .body{display:none}
`;

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

export function createDiagPanel({ onBench, onCancel, onCopy, onLose, gpu, browser, last } = {}) {
  const st = el('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = el('div', 'tc-diag');
  root.setAttribute('data-tc-diag', '1');
  const h = el('h3');
  h.append(el('span', null, 'אבחון'));
  const minBtn = el('button', null, '–');
  minBtn.title = 'מזער';
  minBtn.addEventListener('click', () => { root.classList.toggle('min'); minBtn.textContent = root.classList.contains('min') ? '+' : '–'; });
  h.append(minBtn);
  root.append(h);
  const body = el('div', 'body');
  root.append(body);
  const rows = el('div');
  body.append(rows);
  const prog = el('div'); prog.style.display = 'none';
  const progText = el('div'); const bar = el('div', 'bar'); const barI = el('i'); bar.append(barI); prog.append(progText, bar);
  body.append(prog);
  const btns = el('div', 'btns');
  const bBench = el('button', 'main', 'בדיקת ביצועים');
  const bCopy = el('button', null, 'העתק דוח');
  bCopy.title = 'קיצור: F9 (או Ctrl+Shift+D) — גם כשהלוח ממוזער';
  const bLose = el('button', null, 'בדיקת שחזור');
  bLose.title = 'מאבד את הקשר ה-WebGL בכוח ומשחזר אחרי 2 שניות — התמונה צריכה לחזור';
  const msg = el('div', 'msg');
  if (onBench) btns.append(bBench);
  btns.append(bCopy);
  if (onLose) btns.append(bLose);
  body.append(btns, msg);
  const out = el('pre'); out.style.display = 'none';
  body.append(out);
  (document.getElementById('app') || document.body).appendChild(root);

  let benching = false;
  const say = (t) => { msg.textContent = t; clearTimeout(say.tm); say.tm = setTimeout(() => { msg.textContent = ''; }, 4000); };
  bBench.addEventListener('click', () => {
    if (benching) { onCancel && onCancel(); return; }
    if (onBench && onBench()) say('הבדיקה רצה — לא לגעת במקלדת ובעכבר (כ-5 דקות). לחיצה נוספת — עצירה.');
  });
  bCopy.addEventListener('click', async () => { const ok = onCopy ? await onCopy() : false; say(ok ? 'הדוח הועתק — אפשר להדביק בצ\'אט' : 'ההעתקה נחסמה — הדוח נשמר; פתחו ?diag&last'); });
  bLose.addEventListener('click', () => { say(onLose && onLose() ? 'ההקשר אבד בכוח — התמונה אמורה לחזור תוך כמה שניות' : 'אין אפשרות לבדוק כאן'); });

  if (last) {
    out.style.display = '';
    out.textContent = last.text || 'אין דוח שמור';
    const when = last.at ? new Date(last.at).toLocaleString('he-IL') : '';
    rows.append(row('הדוח השמור', when || 'אין'));
  } else if (gpu) {
    rows.append(row('כרטיס מסך', shortGpu(gpu.renderer)));
    rows.append(row('דפדפן', browser ? browser.short.replace(/Chrome\/[\d.]+ /, '').trim() || browser.short : ''));
  }
  const live = el('div'); rows.append(live);

  function row(label, value, cls = '') {
    const r = el('div', 'r ' + cls);
    r.append(el('span', null, label), el('b', null, value));
    return r;
  }
  function shortGpu(s) { return String(s || '').replace(/^ANGLE \(/, '').replace(/\)$/, '').replace(/Direct3D11 vs_5_0 ps_5_0, D3D11/, 'D3D11').slice(0, 60); }
  const QN = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה', auto: 'אוטומטית' };
  const f1 = (n) => (Number.isFinite(n) ? n.toFixed(1) : '—');

  return {
    update(c, bp) {
      live.textContent = '';
      const fc = (v) => (v >= 55 ? 'good' : v >= 40 ? 'warn' : 'bad');
      live.append(row('קצב (עכשיו)', String(c.fpsNow), fc(c.fpsNow)));
      live.append(row('ממוצע / מינימום (10 שנ׳)', `${f1(c.fps.avg)} / ${f1(c.fps.min)}`, fc(c.fps.min)));
      live.append(row('פריים ארוך / קפיצות', `${Math.round(c.fps.maxMs)} ms / ${c.fps.hitches}`, c.fps.hitches > 3 ? 'warn' : ''));
      if (c.flow && c.flow.frames) live.append(row('זרימה p95 / p99', `${f1(c.flow.p95)} / ${f1(c.flow.p99)} ms`, c.flow.p99 > 33.4 ? 'warn' : 'good'));
      if (c.drive) live.append(row('בנהיגה: מעל 33ms לדקה', `${f1(c.drive.over33PerMin)} (p99 ${f1(c.drive.p99)} ms)`, c.drive.over33PerMin > 6 ? 'warn' : 'good'));
      live.append(row('איכות', `${QN[c.quality] || c.quality}${c.auto ? ` · אוטו ${Math.round(c.resScale * 100)}%` : ''}`));
      if (c.power) live.append(row('חשמל', c.power, /סוללה/.test(c.power) ? 'warn' : ''));
      if (c.run) live.append(row('מההתחלה: p95 / p99 / מעל 33', `${f1(c.run.p95)} / ${f1(c.run.p99)} ms · ${f1(c.run.o33p)}%`, c.run.o33p > 10 ? 'warn' : ''));
      live.append(row('רזולוציה', `${c.canvas[0]}×${c.canvas[1]} · DPR ${devicePixelRatio} → ${c.pixelRatio}`));
      live.append(row('קריאות ציור / משולשים', `${c.calls} / ${(c.triangles / 1e6).toFixed(2)}M`, c.calls > 900 ? 'warn' : ''));
      live.append(row('גיאומטריות / טקסטורות / שיידרים', `${c.geometries} / ${c.textures} / ${c.programs}`));
      if (c.js) live.append(row('זיכרון JS', `${Math.round(c.js.used)} / ${Math.round(c.js.limit)} MB`, c.js.used > 700 ? 'warn' : ''));
      live.append(row('הקשר WebGL אבד / שוחזר', `${c.lost} / ${c.restored}${c.isLost ? ' · אבוד!' : ''}`, c.isLost ? 'bad' : c.lost ? 'warn' : 'good'));
      live.append(row('מסך שחור (דגימות)', `${c.black.black} / ${c.black.samples}`, c.black.black ? 'bad' : ''));
      const tm = Object.entries(c.timing).map(([id, v]) => [id, v.u + v.f]).sort((a, b) => b[1] - a[1]).slice(0, 4);
      if (tm.length) live.append(row('זמן לפריים (מ"ש)', tm.map(([id, v]) => `${id} ${v.toFixed(1)}`).join(' · ')));
      benching = !!bp;
      bBench.textContent = benching ? 'עצור בדיקה' : 'בדיקת ביצועים';
      prog.style.display = benching ? '' : 'none';
      if (bp) { progText.textContent = `ריצה ${bp.run}/${bp.runs}: ${bp.q}, ${bp.when}`; barI.style.width = Math.round(bp.p * 100) + '%'; }
    },
    showBench(text) { out.style.display = ''; out.textContent = text; },
    // הודעה קטנה באמצע המסך (גם כשהלוח ממוזער) — למשל "הדוח הועתק" אחרי F9
    flash(text) {
      let t = document.getElementById('tc-diag-flash');
      if (!t) {
        t = el('div');
        t.id = 'tc-diag-flash';
        t.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:100000;background:rgba(20,24,32,.92);color:#fff;font:600 15px system-ui,sans-serif;padding:8px 16px;border-radius:8px;pointer-events:none;direction:rtl';
        document.body.appendChild(t);
      }
      t.textContent = text; t.style.display = '';
      clearTimeout(t._tm); t._tm = setTimeout(() => { t.style.display = 'none'; }, 2200);
    },
    el: root,
  };
}
