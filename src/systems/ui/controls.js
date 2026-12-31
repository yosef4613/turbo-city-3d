// בקרות משותפות (מחוון, מתג, בורר) ולוח ההגדרות — אותו לוח בתפריט ההפסקה ובאפליקציית ההגדרות בטלפון.
// כל שינוי עובר דרך ctx.settings.set (→ settings:changed), כך ש-render ו-audio מגיבים בעצמם.
import { h, clamp } from './dom.js';
import { KEY_GROUPS } from './help/keys.js';

/** מחוון 0..1 (או min..max): גרירה בעכבר, חצים ימינה/שמאלה כשהוא בפוקוס */
export function slider(value, { min = 0, max = 1, step = 0.05, fmt, onChange }) {
  const fi = h('i', { class: 'fi' });
  const th = h('i', { class: 'th' });
  const el = h('div', { class: 'slider tc-interactive' }, h('i', { class: 'tr' }), fi, th);
  const val = h('span', { class: 'val' });
  let v = value;
  const show = () => {
    const f = (v - min) / (max - min);
    fi.style.width = f * 100 + '%';
    th.style.left = f * 100 + '%';
    val.textContent = fmt ? fmt(v) : Math.round(f * 100) + '%';
  };
  const set = (nv, emit = true) => {
    nv = clamp(Math.round(nv / step) * step, min, max);
    nv = Math.round(nv * 1000) / 1000;
    if (nv === v) return;
    v = nv;
    show();
    if (emit && onChange) onChange(v);
  };
  const fromEvent = (e) => {
    const r = el.getBoundingClientRect();
    set(min + clamp((e.clientX - r.left) / r.width, 0, 1) * (max - min));
  };
  el.addEventListener('pointerdown', (e) => {
    fromEvent(e);
    el.setPointerCapture?.(e.pointerId);
    const mv = (ev) => fromEvent(ev);
    const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', mv);
    el.addEventListener('pointerup', up);
  });
  show();
  return { el, val, set, get: () => v, nudge: (d) => set(v + d * step), step };
}

export function toggle(on, onChange) {
  const el = h('button', { class: 'tog tc-interactive' + (on ? ' on' : '') });
  let v = !!on;
  el.addEventListener('click', () => { v = !v; el.classList.toggle('on', v); onChange && onChange(v); });
  return { el, get: () => v, flip: () => el.click() };
}

export function seg(options, value, onChange) {
  const el = h('div', { class: 'seg' });
  let v = value;
  const btns = options.map(([id, label]) => {
    const b = h('button', { class: 'tc-interactive' + (id === v ? ' on' : ''), text: label });
    b.addEventListener('click', () => { v = id; btns.forEach((x, i) => x.classList.toggle('on', options[i][0] === v)); onChange && onChange(v); });
    el.append(b);
    return b;
  });
  const idx = () => options.findIndex((o) => o[0] === v);
  return { el, get: () => v, nudge: (d) => { const i = clamp(idx() + d, 0, options.length - 1); btns[i].click(); } };
}

/** שורת הגדרה עם בקרה; data-nav כדי שאפשר לנווט אליה במקלדת. nav.adj(d) — חצים ימינה/שמאלה */
function row(label, sub, ctl, adj, act) {
  const r = h('div', { class: 'row', data: { nav: '1' } }, h('div', { class: 'lab' }, label, sub ? h('small', { text: sub }) : null), ...ctl);
  r._adj = adj;
  r._act = act;
  return r;
}

// המקשים — מקור אחד לכל המשחק (help/keys.js): מסך F1, השורה הקבועה וכרטיס המשימה
export { KEY_LIST } from './help/keys.js';

/** לוח ההגדרות: sections → [{id, name, icon, build()}] */
export function settingsSections(U) {
  const S = U.ctx.settings;
  const set = (k, v) => S.set(k, v);
  const vol = (k, label, sub) => {
    const s = slider(S.get(k) ?? 0.8, { onChange: (v) => set(k, v) });
    return row(label, sub, [s.el, s.val], (d) => s.nudge(d));
  };
  const sound = () => [
    h('h3', { text: 'קול' }), h('p', { text: 'עוצמה לכל ערוץ. הרדיו נשמע בערוץ המוזיקה.' }),
    vol('volumeMaster', 'עוצמה כללית'),
    vol('volumeMusic', 'מוזיקה ורדיו', 'כל התחנות — גם יוטיוב והשידור החי'),
    vol('volumeSfx', 'אפקטים', 'מנוע, צמיגים, התנגשויות, העיר'),
    vol('volumeVoice', 'דיבור', 'הדמויות והשדרן'),
    (() => {
      const st = U.stations();
      const opts = [...st.map((s) => [s.id, s.name]), ['off', 'כבוי']];
      const sg = seg(opts, U.api('audio', 'station') || S.get('radioStation'), (v) => { if (!U.api('audio', 'setStation', v)) set('radioStation', v); });
      sg.el.classList.add('wrap');                                 // 8 תחנות + כבוי — בכמה שורות
      return row('תחנת רדיו', null, [sg.el], (d) => sg.nudge(-d));
    })(),
    (() => {
      const tg = toggle(S.get('crewChatter') !== false, (v) => set('crewChatter', v));
      return row('הצוות מדבר', 'ריבי, שמואל ושוקי מתקשרים גם בין המשימות', [tg.el], null, () => tg.flip());
    })(),
  ];
  const gfx = () => {
    const q = seg([['auto', 'אוטומטית'], ['high', 'גבוהה'], ['medium', 'בינונית'], ['low', 'נמוכה']], S.get('quality') || 'auto', (v) => set('quality', v));
    const fps = toggle(!!S.get('showFps'), (v) => set('showFps', v));
    const mz = slider(S.get('minimapZoom') || 1, { min: 0.6, max: 1.6, step: 0.1, fmt: (v) => '×' + v.toFixed(1), onChange: (v) => set('minimapZoom', v) });
    const ms = seg([['color', 'צבעונית'], ['dark', 'כהה']], S.get('mapStyle') === 'dark' ? 'dark' : 'color', (v) => set('mapStyle', v));
    return [
      h('h3', { text: 'גרפיקה' }), h('p', { text: 'מומלץ: אוטומטית — המשחק מתאים את האיכות והרזולוציה לקצב. בחירה ידנית (גבוהה/בינונית) עלולה להיות איטית מאוד במחשב חלש.' }),
      row('איכות', 'צללים, אפקטים, מרחק ציור', [q.el], (d) => q.nudge(-d)),
      row('מונה פריימים', null, [fps.el], null, () => fps.flip()),
      row('המפה', 'צבעונית — העיר כמו שהיא מלמעלה', [ms.el], (d) => ms.nudge(-d)),
      row('זום המיני־מפה', null, [mz.el, mz.val], (d) => mz.nudge(d)),
    ];
  };
  const ctl = () => {
    const ms = slider(S.get('mouseSensitivity') || 1, { min: 0.3, max: 2.5, step: 0.1, fmt: (v) => '×' + v.toFixed(1), onChange: (v) => set('mouseSensitivity', v) });
    const inv = toggle(!!S.get('invertY'), (v) => set('invertY', v));
    const un = seg([['kmh', 'קמ"ש'], ['mph', 'מייל לשעה']], S.get('speedUnit') || 'kmh', (v) => set('speedUnit', v));
    const cl = seg([['game', 'עם ימי המשחק'], ['real', 'התאריך של היום']], S.get('calendar') === 'real' ? 'real' : 'game', (v) => set('calendar', v));
    const ic = seg([['behind', 'מאחור'], ['first', 'גוף ראשון']], S.get('interiorCam') === 'first' ? 'first' : 'behind', (v) => set('interiorCam', v));
    return [
      h('h3', { text: 'שליטה' }), h('p', { text: 'העכבר מסובב את המצלמה סביב הרכב.' }),
      row('רגישות העכבר', null, [ms.el, ms.val], (d) => ms.nudge(d)),
      row('היפוך ציר אנכי', null, [inv.el], null, () => inv.flip()),
      row('יחידות מהירות', null, [un.el], (d) => un.nudge(-d)),
      row('מצלמה בפנים', 'בבית, בטרמינל ובמבנים: מאחור — רואים את יוסף · C מחליף', [ic.el], (d) => ic.nudge(-d)),
      row('לוח השנה', 'התאריך העברי והחגים בעיר', [cl.el], (d) => cl.nudge(-d)),
    ];
  };
  const keycaps = (a, b) => h('div', { class: 'kc' }, ...a.map((k) => h('span', { class: 'keycap', text: k })), b ? h('span', { class: 'or', text: ' / ' }) : null, ...(b || []).map((k) => h('span', { class: 'keycap', text: k })));
  const keys = () => [
    h('h3', { text: 'מקשים' }), h('p', { text: 'המקשים לפי המיקום במקלדת — עובדים גם כשהמקלדת בעברית. F1 — כל המקשים וההוראות, בכל רגע במשחק.' }),
    ...KEY_GROUPS.flatMap(([title, , rows]) => [
      h('h4', { class: 'keys-h', text: title }),
      h('div', { class: 'keys-grid' }, ...rows.map(([label, a, b]) => h('div', { class: 'row', data: { nav: '1' } }, h('div', { class: 'lab', text: label }), keycaps(a, b)))),
    ]),
  ];
  // הקופסה השחורה (core/blackbox.js, סבב 4): דוח תקיעות וקטיעות שמע — להדביק בצ'אט
  const stuck = () => {
    const bb = U.ctx.engine && U.ctx.engine.blackbox, s = bb ? bb.summary() : null;
    const say = (t, kind) => U.toast(t, { kind, ms: 3200 });
    const button = (text, fn) => h('button', { class: 'btn tc-interactive', style: { width: 'auto', flex: 'none' }, on: { click: fn } }, h('span', { text }));
    const copy = button('העתק דוח תקיעות', async () => {
      if (!bb) return;
      if (await bb.copy()) { say('הדוח הועתק. מדביקים בצ׳אט עם Ctrl+V', 'ok'); return; }
      box.value = bb.report(); box.style.display = 'block'; box.focus(); box.select(); say('ההעתקה נחסמה. הטקסט מסומן: Ctrl+C', 'warn');
    });
    const mark = button('עכשיו נתקע לי', () => { if (bb && bb.mark()) say('סימנתי את הרגע בדוח', 'ok'); });
    const box = h('textarea', { class: 'tc-interactive', 'aria-label': 'דוח תקיעות', style: { display: 'none', width: '100%', height: '180px', direction: 'rtl' } });
    return [
      h('h3', { text: 'תקיעות' }), h('p', { text: 'המשחק רושם כל תקיעה וכל קטיעה בשמע, ומה גרם לה. הדוח נשאר במחשב עד שמעתיקים אותו.' }),
      row('דוח תקיעות', s ? `מתחילת המשחק: ${s.stalls} תקיעות, ${s.audio.underN + s.audio.list.length} אירועי שמע` : 'לא פעיל כאן', [copy], null, () => copy.click()),
      row('סימון הרגע', 'גם באמצע נסיעה: F8', [mark], null, () => mark.click()),
      box,
    ];
  };
  return [
    { id: 'sound', name: 'קול', icon: 'volume', build: sound },
    { id: 'gfx', name: 'גרפיקה', icon: 'display', build: gfx },
    { id: 'ctl', name: 'שליטה', icon: 'sliders', build: ctl },
    { id: 'keys', name: 'מקשים', icon: 'keyboard', build: keys },
    { id: 'stuck', name: 'תקיעות', icon: 'wrench', build: stuck },
  ];
}
