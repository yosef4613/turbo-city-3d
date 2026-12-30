// אפליקציית הרדיו: התחנה הנוכחית (תדר, שם, מה משודר עכשיו — שיר / תוכנית / פרסומת), הטקסט הרץ האחרון,
// בחירת תחנה, ולוח השידורים של "קול טורבו": "חדשות טורבו" אחרי כל פרק, ותוכניות האירוח ב-10:00, 16:00 ו-21:00.
// הלוח נקרא מ-data/radio/shows.json (קריאה בלבד — אותו קובץ ש-audio משדרת ממנו); הפרק — missions.progress / economy.chapter.
// תחנות יוטיוב ("פרחי שמיים", "רדיו לולי" — source: 'youtube'; audio/choir.js): בראש המסך מקום לנגן (‎.rd-yt‎, נצמד למעלה בגלילה, לפחות 200×200) —
// audio.choirDock(el) מעגנת מעליו את הנגן הגלוי; כשיוצאים מהאפליקציה / סוגרים את הטלפון / יש שיחה — ‎choirDock(null)‎ והנגן חוזר לחלון הקטן בפינה.
// מבזק חדשות (audio/flash.js) בתחנת יוטיוב — "עכשיו · מבזק חדשות" והשיר עצור.
// r8 — 8 תחנות: "קלאסי" ו"רוגע" — יוטיוב, הקלטות ארוכות (בלי שדרן; "להקלטה הבאה"); השידורים החיים מקול חי מיוזיק — "בשידור חי מקול חי מיוזיק".
// מה מתנגן — audio.nowPlaying().source ('yt' | 'stream' | 'composer'); fallback — המקור של התחנה לא עלה, ומתנגן הגיבוי.
// r8 — "קול טורבו" במצב פודקאסטים (audio.kolTurbo): מה מתנגן (פודקאסט · הסדרה, הפרק והאורח / פינה / שיר מיוטיוב והזמר / מבזק / פרסומת / מרדכי),
// מקום לנגן כשמתנגן שיר, ורשימת הפודקאסטים (מה נשמע בסבב, מה עכשיו, מה נפתח בהמשך). בתחנות היוטיוב — "שיחה באולפן" / "פינה" בין השירים.
// אוזניות (מכונה 92): ברגל — כפתור גדול "שמע באוזניות" / "הורד אוזניות"; בחירת תחנה ברגל מדליקה אותן לבד (audio.pick), ו"כבוי" מוריד.
import './radio.css';

const SLOTS = [10, 16, 21];
const KIND_NAME = { song: 'שיר', show: 'תוכנית', ad: 'פרסומת', jingle: 'ג׳ינגל', podcast: 'פודקאסט', segment: 'פינה', news: 'מבזק חדשות', host: 'מרדכי' };
const KT_ABOUT = 'פודקאסטים מוקלטים בסבב — בלי חזרות עד שכולם נשמעו. מרדכי מגיש ומחבר, החדשות והפרסומות — כרגיל, ומדי פעם, בין פודקאסט לפודקאסט — שיר של בני פרידמן, שמחה פרידמן או אבי אילסון מיוטיוב.';
const isYt = (s, c) => !!s && (s.source === 'youtube' || !!(c && c.station === s.id));
// הטקסט מתחת לרשימת השירים (ברירת המחדל — description מ-stations.json)
const YT_ABOUT = { choir: 'מקהלת פרחי שמיים בניצוח מרדכי. מרדכי פותח ומחבר בין השירים; סדר אקראי, בלי חזרות. השירים מיוטיוב, בנגן הרשמי — כאן בטלפון, וכשהטלפון סגור — בחלון הקטן בפינה.' };
const MUSIC_ONLY = { classic: 'מוזיקה קלאסית ברצף', calm: 'מוזיקה רגועה ברצף', kids: 'שירים ברצף', english: 'שירים ברצף', electronic: 'מוזיקה ברצף' };
const LIVE_BY = 'בשידור חי מקול חי מיוזיק';
/* מה מתנגן בתחנה: 'yt' | 'stream' | 'composer' — לפי audio.nowPlaying(), ואם אין — לפי stations.json */
const srcOf = (s, np) => (np && np.source) || (s && s.source === 'youtube' ? 'yt' : s && s.source === 'stream' ? 'stream' : 'composer');

export default function radioApp(K) {
  const { U, tok, h, num, iconEl, sec } = K;
  const R = { shows: null, loading: false, now: null, tickers: [], slot: null, docked: null };

  /* הנגן של תחנת היוטיוב: מעוגן מעל המקום ששמרנו — רק כשהטלפון פתוח באפליקציית הרדיו, בלי שיחה */
  function dockNow() {
    const v = K.view();
    const want = K.isOpen() && !(K.inCall && K.inCall()) && v && v.app === 'radio' && R.slot && R.slot.isConnected ? R.slot : null;
    if (!want && !R.docked) return;
    R.docked = want;
    U.api('audio', 'choirDock', want);
  }
  function choirTop(s) {
    const c = U.api('audio', 'choir') || {};
    const col = s.color || tok['tc-gold'];
    const slot = h('div', { class: 'rd-yt', vars: { '--st': col } },
      h('div', { class: 'rd-yt-ph' }, iconEl('radio', 30, col), h('small', { text: c.msg || 'הנגן של יוטיוב — כאן' })));
    R.slot = slot;
    queueMicrotask(dockNow);    // אחרי שהמסך נכנס ל-DOM
    const acts = h('div', { class: 'rd-yt-acts' },
      K.btn(c.long ? 'להקלטה הבאה' : 'דלג לשיר הבא', () => { U.api('audio', 'choirSkip'); K.refresh(); }, 'primary', 'play'),
      K.btn('כבה', () => { U.api('audio', 'pick', 'off'); K.rerender(); }, '', 'power'));
    const hero = h('div', { class: 'rd-hero rd-choir', vars: { '--st': col } },
      h('div', { class: 'rd-top' }, h('span', { class: 'rd-onair' + (c.playing ? '' : ' idle') }, h('i'), c.playing ? 'בשידור' : 'מיוטיוב'), h('span', { class: 'rd-fq', dir: 'ltr', text: (s.freq || '') + ' FM' })),
      h('div', { class: 'rd-name', text: s.name }),
      h('div', { class: 'rd-tag', text: s.tagline || '' }),
      h('div', { class: 'rd-np' },
        iconEl(c.talking || c.held ? 'mic' : 'music', 20, col),
        h('div', {},
          h('small', { text: c.held ? (c.holdKind === 'ad' ? 'עכשיו · פרסומת' : c.holdKind === 'talk' ? 'עכשיו · ' + (c.talk && c.talk.talk === 'seg' ? 'פינה' : 'שיחה באולפן') : 'עכשיו · מבזק חדשות') : c.talking ? 'עכשיו · ' + (c.talker || 'השדרן') : c.total ? `עכשיו · ${c.long ? 'הקלטה' : 'שיר'} ${c.index} מתוך ${c.total}` : 'עכשיו' }),
          h('b', { text: (c.held && c.holdKind === 'talk' && c.talk ? c.talk.title : c.title) || s.name }),
          c.held && c.holdKind === 'talk' ? h('small', { class: 'rd-cr', text: 'השיר הבא — ' + (c.title || '') }) : c.credit ? h('small', { class: 'rd-cr', text: c.credit }) : null)),
      c.msg ? h('div', { class: 'rd-yt-msg' + (c.err ? ' err' : ''), text: c.msg }) : null,
      acts);
    return [slot, hero];
  }
  function choirSongs(s) {
    const c = U.api('audio', 'choir') || {};
    const out = [sec(c.long ? 'ההקלטות בתחנה' : 'השירים בתחנה')];
    (c.songs || []).forEach((x, i) => {
      const on = x.id === c.id;
      const bl = x.state === 'blocked';                            // נחסם בסינון במחשב הזה — מדלגים (ניסיון חוזר אחרי 3 ימים)
      out.push(h('div', { class: 'rd-row rd-song' + (on ? ' live' : '') + (bl ? ' blocked' : '') },
        h('div', { class: 'rd-tm' }, on ? iconEl('music', 18, tok['tc-gold']) : num(String(i + 1))),
        h('div', { class: 'rd-tx' }, h('b', { text: x.title }), h('small', { text: bl ? 'לא נפתח כאן (הסינון) — מדלגים' : x.credit })),
        x.duration ? h('span', { class: 'pill', dir: 'ltr', text: x.duration }) : null));
    });
    out.push(h('div', { class: 'ph-card rd-music', text: YT_ABOUT[s.id] || s.description || '' }));
    return out;
  }

  /* האוזניות: רק מחוץ לרכב. בלי אוזניות ברגל לא שומעים כלום — ולכן הכפתור בראש המסך */
  function headBtn() {
    if (U.api('player', 'mode') === 'drive') return null;
    const on = !!U.api('audio', 'headphones');
    return h('button', { class: 'rd-head tc-interactive' + (on ? ' on' : ''), data: { nav: '1', id: 'head' }, 'aria-pressed': on ? 'true' : 'false',
      on: { click: () => { U.api('audio', 'headphones', !on); K.rerender(); } } },
      h('span', { class: 'rd-head-i' }, iconEl('headphones', 30, on ? tok['tc-bg'] : tok['tc-gold'])),
      h('span', { class: 'rd-head-t' }, h('b', { text: on ? 'הורד אוזניות' : 'שמע באוזניות' }),
        h('small', { text: on ? 'הרדיו איתך בכל מקום. ברכב — ברמקולים' : 'הרדיו גם בהליכה, בחנות, ברכבל ובדיג' })));
  }

  /* שידור חי (קול חי מיוזיק): שם התחנה ו"בשידור חי מקול חי מיוזיק"; "קלאסי" כשיוטיוב לא עלה — "נעימות" */
  function liveTop(s, np) {
    const col = s.color || tok['tc-gold'];
    const on = np && np.status === 'play';
    const wait = np && (np.status === 'load' || np.status === 'idle');
    return h('div', { class: 'rd-hero rd-live', vars: { '--st': col } },
      h('div', { class: 'rd-top' }, h('span', { class: 'rd-onair' + (on ? '' : ' idle') }, h('i'), on ? 'בשידור חי' : wait ? 'מתחבר…' : 'שידור חי'), h('span', { class: 'rd-fq', dir: 'ltr', text: (s.freq || '') + ' FM' })),
      h('div', { class: 'rd-name', text: s.name }),
      h('div', { class: 'rd-tag', text: np && np.fallback ? 'יוטיוב לא זמין כאן — "נעימות" בשידור חי' : s.tagline || '' }),
      on ? h('div', { class: 'rd-eq' }, ...Array.from({ length: 14 }, (_, i) => h('i', { style: { animationDelay: (i % 5) * -0.17 + 's', height: 30 + ((i * 37) % 60) + '%' } }))) : h('div', { class: 'rd-gap' }),
      h('div', { class: 'rd-np' },
        iconEl('radio', 20, col),
        h('div', {}, h('small', { text: on ? 'עכשיו' : wait ? 'מתחבר לשידור…' : 'עכשיו' }), h('b', { text: s.name + (np && np.sub ? ' · ' + np.sub : '') }), h('small', { class: 'rd-live-by', text: (np && np.by) || LIVE_BY }))));
  }

  /* "קול טורבו" — פודקאסטים: מה מתנגן עכשיו (ומקום לנגן כשמתנגן שיר מיוטיוב) */
  function ktTop(s, I, tick) {
    const col = s.color || tok['tc-gold'];
    const n = I.now || {}, song = n.kind === 'song', out = [];
    if (song) {
      const place = h('div', { class: 'rd-yt', vars: { '--st': col } }, h('div', { class: 'rd-yt-ph' }, iconEl('radio', 30, col), h('small', { text: 'הנגן של יוטיוב — כאן' })));
      R.slot = place; out.push(place);
    } else R.slot = null;
    queueMicrotask(dockNow);
    let lab = 'עכשיו', title = n.title || '', sub = '';
    if (n.kind === 'podcast') { lab = 'עכשיו · פודקאסט' + (n.series ? ' · ' + n.series : ''); title = n.episode || n.title; sub = n.guestName ? 'עם ' + n.guestName : ''; }
    else if (n.kind === 'segment') { lab = 'עכשיו · פינה'; }
    else if (n.kind === 'show') { lab = /^חדשות/.test(title) ? 'עכשיו · חדשות טורבו' : 'עכשיו · אירוח באולפן'; }
    else if (song) { lab = n.loading ? 'עכשיו · שיר מיוטיוב (נטען)' : 'עכשיו · שיר מיוטיוב'; sub = n.artist || n.credit || ''; }
    else if (n.kind === 'news') { lab = 'עכשיו · מבזק חדשות'; title = 'מרדכי מקול טורבו'; }
    else if (n.kind === 'ad') { lab = 'עכשיו · פרסומת'; }
    else { lab = 'עכשיו · מרדכי'; title = 'מרדכי באולפן'; }
    out.push(h('div', { class: 'rd-hero', vars: { '--st': col } },
      h('div', { class: 'rd-top' }, h('span', { class: 'rd-onair' }, h('i'), 'בשידור'), h('span', { class: 'rd-fq', dir: 'ltr', text: (s.freq || '') + ' FM' })),
      h('div', { class: 'rd-name', text: s.name }),
      h('div', { class: 'rd-tag', text: s.tagline || '' }),
      song ? null : h('div', { class: 'rd-eq' }, ...Array.from({ length: 14 }, (_, i) => h('i', { style: { animationDelay: (i % 5) * -0.17 + 's', height: 30 + ((i * 37) % 60) + '%' } }))),
      h('div', { class: 'rd-np' },
        iconEl(song ? 'music' : n.kind === 'ad' ? 'shop' : 'mic', 20, col),
        h('div', {}, h('small', { text: lab }), h('b', { text: title || s.name }), sub ? h('small', { class: 'rd-cr', text: sub }) : null)),
      song ? h('div', { class: 'rd-yt-acts' }, K.btn('דלג — לפודקאסט הבא', () => { U.api('audio', 'choirSkip'); K.refresh(); }, 'primary', 'play')) : null,
      tick ? h('div', { class: 'rd-tick', text: tick.text }) : null));
    return out;
  }
  /* רשימת הפודקאסטים: מה עכשיו, מה כבר נשמע בסבב הזה, מה נפתח בהמשך */
  function ktPods(I) {
    const out = [sec('הפודקאסטים בקול טורבו')];
    (I.pods || []).forEach((p, i) => {
      const on = p.state === 'now';
      const pill = on ? h('span', { class: 'pill gold', text: 'עכשיו' }) : p.state === 'heard' ? h('span', { class: 'pill', text: 'נשמע' })
        : p.state === 'locked' ? h('span', { class: 'pill', text: 'אחרי פרק ' + p.after }) : p.state === 'norec' ? h('span', { class: 'pill', text: 'בקרוב' }) : null;
      out.push(h('div', { class: 'rd-row rd-song' + (on ? ' live' : '') },
        h('div', { class: 'rd-tm' }, on ? iconEl('mic', 18, tok['tc-gold']) : num(String(i + 1))),
        h('div', { class: 'rd-tx' }, h('b', { text: p.series || p.title }), h('small', { text: [p.series ? p.episode : '', p.guestName ? 'עם ' + p.guestName : ''].filter(Boolean).join(' · ') })),
        pill));
    });
    out.push(h('div', { class: 'ph-card rd-music', text: KT_ABOUT }));
    return out;
  }

  function loadShows() {
    if (R.shows || R.loading || !U.ctx || !U.ctx.data) return;
    R.loading = true;
    Promise.resolve(U.ctx.data.json('radio/shows.json')).then((d) => { R.shows = d || { news: [], talks: [] }; K.rerender(); }).catch(() => { R.shows = { news: [], talks: [] }; });
  }
  // פרקים שהסתיימו: progress.chapter הוא הפרק הנוכחי — הסתיימו כל אלה שלפניו
  function doneChapters() {
    const pr = U.api('missions', 'progress');
    const ec = U.api('economy', 'chapter');
    let ch = Math.max(pr && Number.isFinite(pr.chapter) ? pr.chapter : 0, Number.isFinite(ec) ? ec : 0, R.chapter || 0);
    if (!ch) ch = 1;
    return Math.max(0, Math.min(6, ch - 1));
  }
  const hhmm = (hr) => String(Math.floor(hr)).padStart(2, '0') + ':' + String(Math.round((hr % 1) * 60) % 60).padStart(2, '0');
  function untilText(tod, slot) {
    let d = slot - tod;
    if (d < 0) d += 24;
    const hh = Math.floor(d), mm = Math.floor((d - hh) * 60);
    return hh ? `בעוד ${hh} ש׳ ${mm} ד׳` : `בעוד ${mm} ד׳`;
  }

  function schedule(pod) {
    const out = [];
    const done = doneChapters();
    const S = R.shows || { news: [], talks: [] };
    const tod = U.time().tod;
    const news = (S.news || []).filter((n) => n.afterChapter <= done).pop();
    const nextNews = (S.news || []).find((n) => n.afterChapter > done);
    const talks = (S.talks || []).filter((t) => t.afterChapter <= done);
    const lockedTalk = (S.talks || []).filter((t) => t.afterChapter > done).sort((a, b) => a.afterChapter - b.afterChapter)[0];
    // תוכנית "חיה" עכשיו — שעה עגולה של אירוח, בתוך החצי שעה הראשונה
    const liveSlot = pod ? null : SLOTS.find((s) => tod >= s && tod < s + 0.5);   // פודקאסטים: האירוח — בהפסקה שאחרי השעה, ולא בכל שעה
    const nextSlot = SLOTS.find((s) => s > tod) ?? SLOTS[0];

    out.push(sec('לוח השידורים · קול טורבו'));
    // החדשות
    out.push(h('button', { class: 'rd-row news tc-interactive', data: { nav: '1', id: 'rd_news' }, on: { click: () => K.openApp('news') } },
      h('div', { class: 'rd-tm' }, iconEl('mic', 18, tok['tc-gold'])),
      h('div', { class: 'rd-tx' },
        h('b', { text: 'חדשות טורבו' }),
        ...(U.news && U.news.rows().length ? [h('small', { class: 'rd-last', text: `${U.news.rows()[0].t} · ${U.news.rows()[0].h}` })] : []),
        h('small', { text: news ? news.title.replace(/^חדשות טורבו\s*—\s*/, '') : 'המהדורה הראשונה — אחרי פרק 1' }),
        h('small', { class: 'rd-note', text: news ? 'אחרי כל פרק · חוזרת כל ~20 דקות משחק' : 'אחרי כל פרק, בין השירים' })),
      news ? h('span', { class: 'pill gold', text: 'לכל החדשות' }) : h('span', { class: 'pill', text: 'לכל החדשות' })));
    if (nextNews && news) out.push(h('div', { class: 'rd-hint', text: 'המהדורה הבאה — אחרי פרק ' + nextNews.afterChapter }));
    // האירוח — שלוש השעות
    for (const s of SLOTS) {
      const live = liveSlot === s;
      const isNext = !live && s === nextSlot;
      const sub = talks.length ? (talks.length === 1 ? talks[0].title : 'אורח מתחלף · ' + talks.length + ' תוכניות') : lockedTalk ? 'נפתח אחרי פרק ' + lockedTalk.afterChapter : 'אין אורח היום';
      out.push(h('div', { class: 'rd-row' + (live ? ' live' : '') + (isNext ? ' next' : '') },
        h('div', { class: 'rd-tm' }, num(hhmm(s))),
        h('div', { class: 'rd-tx' }, h('b', { text: 'אורח באולפן עם מרדכי' }), h('small', { text: sub.replace(/^אורח באולפן:\s*/, '') + (pod && talks.length ? ' · בין הפודקאסטים, לא בכל יום' : '') })),
        live && talks.length ? h('span', { class: 'pill red rd-live' }, h('i'), 'בשידור') : isNext && talks.length ? h('span', { class: 'pill blue', text: untilText(tod, s) }) : null));
    }
    if (talks.length > 1) {
      out.push(sec('האורחים שכבר היו באולפן'));
      for (const t of talks) {
        const g = U.char(t.guest);
        out.push(h('div', { class: 'rd-guest' }, K.avatarEl(g || { name: '?', color: tok['tc-mut'], icon: 'person' }, 30), h('span', { text: t.title.replace(/^אורח באולפן:\s*/, '') })));
      }
    }
    out.push(h('div', { class: 'rd-row' }, h('div', { class: 'rd-tm' }, iconEl('shop', 18, tok['tc-mut'])), h('div', { class: 'rd-tx' }, h('b', { text: 'פרסומות של העיר' }), h('small', { text: pod ? 'בין הפודקאסטים, אחת לשניים–שלושה מעברים' : 'בין השירים, אחת לשניים–שלושה שירים' }))));
    return out;
  }

  const views = {
    radio() {
      loadShows();
      const cur = U.api('audio', 'station') || 'off';
      const list = U.stations();
      const s = list.find((x) => x.id === cur) || null;
      const api = U.api('audio', 'nowPlaying');
      const np = api && api.title ? api : R.now && R.now.station === cur ? R.now : api;
      const tick = R.tickers.find((t) => !t.station || t.station === cur);
      const out = [];
      const src = s ? srcOf(s, api) : null;
      const yt = src === 'yt' && isYt(s, U.api('audio', 'choir'));
      const backup = src === 'composer' && !!(api && api.fallback);     // המקור של התחנה לא עלה — המלחין של טורבו סיטי
      const ktI = cur === 'kol_turbo' ? U.api('audio', 'kolTurbo') : null, pod = !!(ktI && ktI.mode === 'pod');
      // הכרטיס של התחנה הנוכחית
      if (yt) out.push(...choirTop(s));
      else if (s && pod) out.push(...ktTop(s, ktI, tick));
      else if (s && src === 'stream') out.push(liveTop(s, api));
      else if (s) {
        const kind = np && np.kind ? KIND_NAME[np.kind] || '' : '';
        out.push(h('div', { class: 'rd-hero', vars: { '--st': s.color || tok['tc-gold'] } },
          h('div', { class: 'rd-top' }, h('span', { class: 'rd-onair' }, h('i'), 'בשידור'), h('span', { class: 'rd-fq', dir: 'ltr', text: (s.freq || '') + ' FM' })),
          h('div', { class: 'rd-name', text: s.name }),
          h('div', { class: 'rd-tag', text: backup ? 'השידור לא זמין כאן — המוזיקה של טורבו סיטי במקומו' : s.tagline || MUSIC_ONLY[s.id] || '' }),
          h('div', { class: 'rd-eq' }, ...Array.from({ length: 14 }, (_, i) => h('i', { style: { animationDelay: (i % 5) * -0.17 + 's', height: 30 + ((i * 37) % 60) + '%' } }))),
          h('div', { class: 'rd-np' },
            iconEl(np && np.kind === 'show' ? 'mic' : np && np.kind === 'ad' ? 'shop' : 'music', 20, s.color || tok['tc-gold']),
            h('div', {}, h('small', { text: kind ? 'עכשיו · ' + kind : 'עכשיו' }), h('b', { text: (np && np.title) || 'מוזיקה' }))),
          tick ? h('div', { class: 'rd-tick', text: tick.text }) : null));
      } else {
        out.push(h('div', { class: 'rd-hero off', vars: { '--st': tok['tc-mut'] } }, h('div', { class: 'rd-name', text: 'הרדיו כבוי' }), h('div', { class: 'rd-tag', text: 'בחר תחנה — או R בזמן נהיגה ובאוזניות' })));
      }
      const hb = headBtn();
      if (hb) out.splice(R.slot && out[0] === R.slot ? 1 : 0, 0, hb);   // מתחת לנגן היוטיוב (הוא נצמד לראש המסך), אחרת — ראשון
      // התחנות
      out.push(sec('התחנות'));
      const row = h('div', { class: 'rd-stations' });
      for (const x of list) {
        const b = h('button', { class: 'rd-st tc-interactive' + (cur === x.id ? ' on' : ''), data: { nav: '1', id: 's_' + x.id }, vars: { '--st': x.color || tok['tc-gold'] }, on: { click: () => { U.api('audio', 'pick', x.id); K.rerender(); } } },
          h('b', { dir: 'ltr', text: x.freq || '' }), h('span', { text: x.name }));
        row.append(b);
      }
      row.append(h('button', { class: 'rd-st off tc-interactive' + (cur === 'off' ? ' on' : ''), data: { nav: '1', id: 's_off' }, vars: { '--st': tok['tc-mut'] }, on: { click: () => { U.api('audio', 'pick', 'off'); K.rerender(); } } },
        iconEl('power', 18, tok['tc-mut']), h('span', { text: 'כבוי' })));
      out.push(row);
      if (yt) out.push(...choirSongs(s));
      else if (cur === 'kol_turbo' || cur === 'off' || !s) { if (pod) out.push(...ktPods(ktI)); out.push(...schedule(pod)); }
      else out.push(h('div', { class: 'ph-card rd-music', text: (s.description || MUSIC_ONLY[cur] || '') + ' החדשות ותוכניות האירוח — ב"קול טורבו".' }));
      out.push(h('div', { class: 'ph-hint', text: 'R — החלפת תחנה גם בלי הטלפון' }));
      return out;
    },
  };

  let lastHour = -1;
  return {
    views,
    onClose() { R.slot = null; dockNow(); },
    onEvent(type, e) {
      if (type === 'story:chapter' && Number.isFinite(e.chapter)) R.chapter = Math.max(R.chapter || 0, e.chapter);
      if (type === 'radio:nowplaying') R.now = { station: e.station, title: e.title, kind: e.kind || 'song' };
      if (type === 'radio:ticker' && e.text) { R.tickers.unshift({ text: e.text, station: e.station }); R.tickers.length = Math.min(R.tickers.length, 6); }
      if (type.startsWith('radio:') || type === 'story:chapter') { const v = K.view(); if (K.isOpen() && v && v.app === 'radio') K.refresh(); }
    },
    onTick(open) {
      dockNow();
      if (!open) return;
      const v = K.view();
      if (!v || v.app !== 'radio') return;
      // הלוח משתנה עם השעה — רענון פעם בשעת משחק / חצי שעה
      const hb = Math.floor(U.time().tod * 2);
      if (hb !== lastHour) { if (lastHour >= 0) K.refresh(); lastHour = hb; }
    },
  };
}
