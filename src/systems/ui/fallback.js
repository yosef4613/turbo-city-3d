// ממשק וטלפון — גרסת הגיבוי: HUD בעברית (כסף, כוכבים, שעה, רדיו, מהירות, מטרה, הודעות, כתוביות, מסך השהיה).
// בלי טלפון ובלי מפה — openPhone/openMap מחזירים false. החוזה המלא: PLAN.md, סעיף 12.12.
import './hud_fallback.css';

const HTML = `
<div class="box tr tc-glass"><div class="money" data-k="money">₪0</div><div class="stars" data-k="stars"></div></div>
<div class="box tl tc-glass"><div class="clock" data-k="clock">--:--</div><div class="radio" data-k="radio"></div></div>
<div class="box br tc-glass"><div class="speed" data-k="speed">0</div><div class="unit">קמ"ש</div></div>
<div class="box obj tc-glass" data-k="obj"></div>
<div class="toasts" data-k="toasts"></div>
<div class="box sub tc-glass" data-k="sub"><span class="who"></span><span class="txt"></span></div>
<div class="pause" data-k="pause"><div class="tc-glass"><h2>הפסקה</h2><p>Esc — חזרה למשחק</p><p>W/S/A/D — נהיגה · רווח — בלם · S — בלם יד ואחורה · Shift — ניטרו · E — יציאה/כניסה · F — תפריט המקום · R — רדיו</p></div></div>
`;

export default function createUiFallback() {
  let ctx = null;
  let root = null;
  const el = {};
  let acc = 0;
  let subTimer = null;
  const markers = new Map();
  const nf = new Intl.NumberFormat('he-IL');

  const stars = (n) => '<b>' + '★'.repeat(n) + '</b>' + '☆'.repeat(5 - n);

  const api = {
    toast(text, opts = {}) {
      if (!el.toasts) return;
      const t = document.createElement('div');
      t.className = 'toast tc-glass';
      t.textContent = text;
      el.toasts.appendChild(t);
      const ms = opts.ms || 3000;
      setTimeout(() => { t.style.opacity = '0'; }, ms);
      setTimeout(() => t.remove(), ms + 450);
    },
    subtitle(who, text, ms = 3000) {
      el.sub.querySelector('.who').textContent = who ? who + ':' : '';
      el.sub.querySelector('.txt').textContent = text || '';
      el.sub.classList.toggle('on', !!text);
      clearTimeout(subTimer);
      if (ms > 0) subTimer = setTimeout(() => el.sub.classList.remove('on'), ms);
    },
    showObjective(text) {
      el.obj.textContent = text || '';
      el.obj.classList.toggle('on', !!text);
    },
    hideObjective() { el.obj.classList.remove('on'); },
    setMarker(id, m) { markers.set(id, m); },
    removeMarker(id) { markers.delete(id); },
    markers: () => [...markers.entries()].map(([id, m]) => ({ id, ...m })),
    setGps: () => false,
    openPhone: () => false,
    closePhone: () => false,
    openMap: () => false,
    closeMap: () => false,
    isOpen: () => null,
    phoneMessage(from, text) { api.toast((from ? from + ': ' : '') + text, { ms: 4000 }); },
    choice: () => {}, // הגיבוי: אין בחירה — המשימה צריכה ברירת מחדל
    closeChoice: () => false,
    fade: () => {},
    faded: () => false,
    cinematic: () => false,
  };

  return {
    id: 'ui',
    needs: ['core'],
    alwaysUpdate: true,
    async init(c) {
      ctx = c;
      root = document.createElement('div');
      root.className = 'hudfb';
      root.innerHTML = HTML;
      for (const n of root.querySelectorAll('[data-k]')) el[n.dataset.k] = n;
      ctx.el.hud.appendChild(root);
      el.stars.innerHTML = stars(0);
      el.money.textContent = '₪' + nf.format(ctx.api('economy').money() || 0);
      const st = ctx.api('audio').station();
      el.radio.textContent = st && st !== 'off' ? '♪ ' + ((ctx.api('audio').stations() || []).find((s) => s.id === st) || {}).name : '';
      ctx.on('money:changed', (e) => { el.money.textContent = '₪' + nf.format(e.money); });
      ctx.on('police:wanted', (e) => { el.stars.innerHTML = stars(e.level); });
      ctx.on('radio:station', (e) => { el.radio.textContent = e.id === 'off' ? '' : '♪ ' + e.name; api.toast(e.id === 'off' ? 'הרדיו כבוי' : 'רדיו: ' + e.name, { ms: 1500 }); });
      ctx.on('core:mode', (e) => el.pause.classList.toggle('on', e.mode === 'pause'));
      ctx.on('mission:started', (e) => api.toast('משימה: ' + e.title));
      ctx.on('mission:step', (e) => api.showObjective(e.objective));
      ctx.on('mission:completed', () => { api.hideObjective(); api.toast('המשימה הושלמה!'); });
      ctx.on('mission:failed', () => { api.hideObjective(); api.toast('המשימה נכשלה'); });
      ctx.on('audio:voice-start', (e) => api.subtitle(e.who, e.text, Math.round((e.duration || 3) * 1000)));
      ctx.on('core:saved', () => api.toast('נשמר', { ms: 1200 }));
    },
    update() {},
    frame(alpha, real) {
      acc += real || 0;
      if (acc < 0.1) return;
      acc = 0;
      const p = ctx.api('player').position();
      el.speed.textContent = p ? String(p.kmh || 0) : '0';
      el.clock.textContent = ctx.clock.label();
    },
    save: () => ({}),
    load() {},
    snapshot: () => ({ objective: el.obj && el.obj.classList.contains('on') ? el.obj.textContent : null }),
    dispose() {
      clearTimeout(subTimer);
      if (root) root.remove();
    },
    api,
  };
}
