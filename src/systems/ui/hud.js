// ה-HUD: הארנק — כסף, דרגה ו-XP, נכסים — וכוכבים (למעלה מימין, hud/status.js), שעה/מזג אוויר/רדיו (למעלה משמאל), מטרה (למעלה במרכז),
// מד מהירות וניטרו (למטה מימין, hud/speedo.js), מיני־מפה עגולה עם מצפן (למטה משמאל), הודעות בתור, כרזות, התראות טלפון ודיבורית. העיצוב: hud/hud.css.
// עדכוני DOM — עד 10 בשנייה; הקנבסים: מד המהירות ~30 פריימים, המיני־מפה — בסיס ב-10Hz וסיבוב חלק בכל פריים.
import { h, num, hiCanvas, clamp, lerp, rgba } from './dom.js';
import { iconEl, drawIcon, weatherEl, WEATHER_NAME, avatarEl } from './icons.js';
import { drawBaseSteps, drawRoute, toScreen } from './mapdata.js';
import { dayLabel } from '../../shared/shabbat.js';
import { createStatus } from './hud/status.js';
import { createSpeedo } from './hud/speedo.js';
import './hud/hud.css';

const TOAST_ICON = { info: 'msg', ok: 'check', warn: 'bolt' };

export function createHud(U) {
  const { tok } = U;
  const root = h('div', { class: 'layer hud' });

  // ---- למעלה מימין: הארנק (כסף, דרגה, נכסים) והכוכבים (hud/status.js), ומתחת — הודעות
  const status = createStatus(U);
  const toasts = h('div', { class: 'toasts' });
  status.root.append(toasts); // בטור של הארנק: תמיד מתחת לארנק ולכוכבים, גם כשרשימת הנכסים נפתחת
  root.append(status.root);

  // ---- למעלה משמאל: שעון ומזג אוויר, רדיו
  const timeEl = h('div', { class: 'time', text: '--:--' });
  const dayEl = h('div', { class: 'day' });
  const wxName = h('div', { class: 'wxname' });
  const wxIcon = h('div', { class: 'wxi' });
  const clockbox = h('div', { class: 'clockbox glass tc-card' }, wxIcon, timeEl, h('div', { class: 'meta' }, wxName, dayEl));
  const rSt = h('span', { class: 'stname' });
  const rFq = h('div', { class: 'fq' });
  const rSong = h('div', { class: 'song' });
  const rTick = h('div', { class: 'tick' });
  const rHead = h('span', { class: 'hp', title: 'באוזניות' }, iconEl('headphones', 18, tok['tc-gold']));   // מאזינים באוזניות (ברגל)
  const radio = h('div', { class: 'radio glass tc-card off' },
    h('div', { class: 'st' }, h('i', { class: 'dot' }), rSt, rHead, h('span', { class: 'eq' }, h('i'), h('i'), h('i'))), rFq, rSong, rTick);
  root.append(h('div', { class: 'hud-tl hide-cine' }, clockbox, radio));

  // ---- מטרה
  const objText = h('span', { class: 'ot' });
  const objTime = h('span', { class: 'tl' });
  const objDist = h('span', { class: 'od' });
  const objHead = h('small', { class: 'oh', text: 'המשימה' });
  const objHint = h('small', { class: 'ohint' }); // r8-clear: הרמז של מי שלא מתקדם — נשאר מתחת למטרה עד שמתקדמים
  const objective = h('div', { class: 'objective glass tc-card' }, h('i', { class: 'mk' }),
    h('div', { class: 'ob' }, objHead, objText, objHint), objDist, objTime);
  root.append(objective);

  // ---- מד מהירות (hud/speedo.js)
  const SPD = createSpeedo(U);
  const speedo = SPD.el;
  const speedEl = SPD.speedEl;
  const footbox = h('div', { class: 'footbox glass tc-card off hide-cine' }, iconEl('person', 18, tok['tc-gold']), h('span', { text: 'ברגל' })), footTxt = footbox.lastChild;
  root.append(speedo, footbox);

  // ---- מיני־מפה
  const MM = 200;
  const mm = hiCanvas(MM, MM);
  const OFF = 330; // הבסיס (צפון למעלה), גדול מהעיגול כדי שיכסה בסיבוב ובתזוזה
  let off = hiCanvas(OFF, OFF);
  // r6-cpu: קנבס אחורי — הבסיס החדש מצויר בו בשלבים. r3-perf3: בסוף מחליפים תפקידים (שני הקנבסים ב-DOM, האחורי
  // מוסתר) במקום העתקת 330² פיקסלים × dpr² לקנבס המוצג (drawImage מלא: 3–10 מ"ש בפריים אחד)
  let offB = hiCanvas(OFF, OFF);
  // בדיקה ידנית (?test בלי &run: כל T.step = פריים אחד, וצילום מיד אחריו) — הכול מצויר מיד, כמו קודם.
  // במשחק וב-?test&run — בתדר המשחק: מיני־מפה ב-20Hz, הבסיס בשלבים
  const manual = !!U.test && !(U.params && U.params.has && (U.params.has('run') || U.params.has('budget')));
  const district = h('div', { class: 'district' });
  // הבסיס מוצג כקנבס ב-DOM ומסובב ב-CSS (transform — בקומפוזיטור, בלי לצייר מחדש בכל פריים); מעליו — שכבת סמנים
  off.c.className = 'mmbase';
  offB.c.className = 'mmbase';
  offB.c.style.visibility = 'hidden';
  const mmClip = h('div', { class: 'mmclip' }, off.c, offB.c, h('i', { class: 'mmvig' }));
  // r7-hud: טבעת המצפן (פס כהה ושנתות, צפון למעלה) — קנבס קבוע שמסתובב ב-CSS; האותיות — ספרייטים מוכנים (בלי fillText בכל ציור)
  const comp = hiCanvas(MM, MM, 'mmcomp');
  let compKey = '';
  const compSpr = {};
  function buildCompass() {
    const g = comp.g, c = MM / 2, R = c - 2;
    g.clearRect(0, 0, MM, MM);
    g.save();
    g.translate(c, c);
    g.lineWidth = 13;
    g.strokeStyle = rgba(tok['tc-bg'], 0.55);
    g.beginPath(); g.arc(0, 0, R - 6.5, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 24; i++) {
      if (i % 6 === 0) continue; // במקום הרוחות — אותיות
      const a = -Math.PI / 2 + (i * Math.PI) / 12;
      const big = i % 3 === 0;
      const r0 = R - (big ? 9 : 5), r1 = R - 1.5;
      g.strokeStyle = big ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.25)';
      g.lineWidth = big ? 1.6 : 1;
      g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke();
    }
    g.restore();
    ['צ', 'מז', 'ד', 'מע'].forEach((t, i) => {
      const L = hiCanvas(20, 20), q = L.g;
      q.textAlign = 'center'; q.textBaseline = 'middle';
      if (!i) {
        q.fillStyle = tok['tc-gold'];
        q.beginPath(); q.arc(10, 10, 9, 0, Math.PI * 2); q.fill();
        q.fillStyle = tok['tc-bg'];
        q.font = '800 11px ' + tok['tc-font'];
      } else {
        q.fillStyle = rgba(tok['tc-ink'], 0.78);
        q.font = '600 9px ' + tok['tc-font'];
      }
      q.fillText(t, 10, 10.5);
      compSpr[i] = L.c;
    });
    compKey = String(U.fontKey || 0);
  }
  const minimap = h('div', { class: 'minimap hide-cine' }, h('i', { class: 'bezel' }), mmClip, comp.c, mm.c, h('div', { class: 'ring' }));
  root.append(minimap, district);

  // ---- כרזות, התראות
  const banner = h('div', { class: 'banner' });
  const stationcard = h('div', { class: 'stationcard glass' });
  const notif = h('div', { class: 'notif glass' });
  const handsfree = h('div', { class: 'handsfree glass' });
  root.append(banner, stationcard, notif, handsfree);

  // ---- r9-home: הנחיית פעולה קבועה וגדולה (ליד דלת הבית): מקשים + טקסט, במרכז למטה. DOM מתעדכן רק כשהתוכן משתנה
  const apKeys = h('span', { class: 'ap-keys' });
  const apText = h('b', { class: 'ap-t' });
  const apSub = h('small', { class: 'ap-s' });
  const actPrompt = h('div', { class: 'actprompt tc-card' }, apKeys, h('div', { class: 'ap-b' }, apText, apSub));
  root.append(actPrompt);
  let apKey = '';
  function setPrompt(p) {
    const key = p ? (p.keys || []).join('|') + '~' + (p.text || '') + '~' + (p.sub || '') + (p.small ? '~s' : '') : '';
    if (key === apKey) return;
    apKey = key;
    if (!p) { actPrompt.classList.remove('on'); return; }
    actPrompt.classList.toggle('sm', !!p.small); // small — ההנחיה הקטנה של תפריט המקום ("F — המוסך של טורבו")
    const ks = [];
    (p.keys || []).forEach((k, i) => { if (i) ks.push(h('i', { class: 'ap-or', text: 'או' })); ks.push(h('kbd', { text: k })); });
    apKeys.replaceChildren(...ks);
    apText.textContent = p.text || '';
    apSub.textContent = p.sub || '';
    actPrompt.classList.add('on');
  }

  // ===== מצב =====
  const S = {
    kmh: 0, kmhS: 0, rpm: 0, gear: 'N', nitro: 0, nitroOn: false, vmax: 200, inCar: true,
    heading: 0, headS: 0, x: 2000, z: 2000, scale: 0.6,
    offAt: { x: 0, z: 0, s: 0.6 }, offAge: 99, spAge: 99, domAge: 99, mmAge: 99,
    search: null, toastQ: [], notifQ: [], pumpT: 0, toastLive: [], toastShown: 0, objTimer: null,
  };

  // ===== כסף, כוכבים — ב-hud/status.js =====
  const setMoney = (v, delta, reason) => status.setMoney(v, delta, reason);
  const setWanted = (level, prev) => status.setWanted(level, prev);
  const setSearching = (on) => status.setSearching(on);

  // ===== הודעות בתור: עד 3 על המסך, השאר מחכות (אף אחת לא נזרקת) =====
  // בנהיגה מהירה במשימה (מירוץ — U.busy) מאגדים: הודעת מידע אחת על המסך, והחדשה מחליפה את הטקסט שלה ("לא ברמה" 5)
  function toast(text, opts = {}) {
    const t = { text: String(text), kind: opts.kind || 'info', ms: opts.ms || 3200, icon: opts.icon };
    if (t.kind === 'info' && U.busy && U.busy()) {
      const live = S.toastLive.find((r) => r.kind === 'info' && !r.out);
      if (live) { live.span.textContent = t.text; S.toastMerged = (S.toastMerged || 0) + 1; return; }
      const qi = S.toastQ.findIndex((x) => x.kind === 'info');
      if (qi >= 0) { S.toastQ[qi] = t; S.toastMerged = (S.toastMerged || 0) + 1; return; }
    }
    if (t.kind === 'warn' && inMission()) { S.toastQ.unshift(t); const r = S.toastLive.find((q) => !q.out && q.kind !== 'warn'); if (r) r.end(); } else S.toastQ.push(t); // אזהרה באמצע משימה לא מחכה בתור
    pumpToasts();
  }
  const inMission = () => { const a = U.api('missions', 'active'); return !!(a && a.id); }, notifUp = () => notif.classList.contains('on');
  function pumpToasts() {
    if (U.cine && U.cine()) return; const calm = U.calm && U.calm(); if (calm) { const i = S.toastQ.findIndex((q) => q.kind === 'warn'); if (i < 0) return; const [w] = S.toastQ.splice(i, 1); S.toastQ.unshift(w); } // באמצע סצנה (ובדברי הסיום) — ההודעות מחכות לסופה (setHudMode קורא שוב)
    if (inMission() && notifUp()) { if (!S.pumpT) S.pumpT = setTimeout(() => { S.pumpT = 0; pumpToasts(); }, 400); return; }
    const max = (U.busy && U.busy()) || inMission() ? 1 : 3; // במשימה — אחת בכל פעם, והודעת הטלפון לא מעליה
    while (S.toastLive.length < max && S.toastQ.length && (!calm || S.toastQ[0].kind === 'warn')) {
      const t = S.toastQ.shift();
      const col = t.kind === 'ok' ? tok['tc-ok'] : t.kind === 'warn' ? tok['tc-warn'] : tok['tc-blue'];
      const span = h('span', { text: t.text });
      const el = h('div', { class: 'toast glass ' + t.kind }, iconEl(t.icon || TOAST_ICON[t.kind] || 'msg', 18, col), span);
      toasts.append(el);
      const rec = { el, span, kind: t.kind, out: false, end: null };
      S.toastLive.push(rec);
      S.toastShown++;
      // כשיש תור — מקצרים קצת את הזמן, אבל לא פחות מ-1.6 שניות
      const ms = S.toastQ.length > 2 ? Math.max(1600, t.ms * 0.6) : t.ms;
      rec.end = () => {
        if (rec.out) return; rec.out = true;
        el.classList.add('out');
        setTimeout(() => {
          el.remove();
          S.toastLive.splice(S.toastLive.indexOf(rec), 1);
          pumpToasts(); if (!S.toastLive.length && S.notifQ.length) showNotif(...S.notifQ.shift());
        }, 260);
      };
      setTimeout(rec.end, ms);
    }
  }

  // ===== מטרה =====
  // head — הכותרת הקטנה ('המשימה'; כשאין משימה פעילה — 'הבא בסיפור', ui/index.js)
  function showObjective(text, timeLeft, head) {
    if (!text) { objective.classList.remove('on'); return; }
    const hd = head || 'המשימה';
    if (objHead.textContent !== hd) { objHead.textContent = hd; objective.classList.toggle('next', hd !== 'המשימה'); }
    const changed = objText.textContent !== text;
    objText.textContent = text;
    objective.classList.add('on');
    setObjTime(timeLeft);
    if (changed) { objective.classList.remove('pulse'); void objective.offsetWidth; objective.classList.add('pulse'); }
  }
  function setObjTime(sec) {
    // r6-cpu: נוגעים ב-DOM רק כשהטקסט השתנה (נקרא 10 פעמים בשנייה)
    if (sec == null || !(sec >= 0)) { if (objTime.textContent !== '') objTime.textContent = ''; return; }
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    const t = m + ':' + String(s).padStart(2, '0');
    if (objTime.textContent !== t) objTime.textContent = t;
    if (objTime.dir !== 'ltr') objTime.dir = 'ltr';
  }
  const hideObjective = () => objective.classList.remove('on');
  function setObjHint(text, loud) {
    const t = text || '';
    if (objHint.textContent !== t) { objHint.textContent = t; if (t) { objHint.classList.remove('in'); void objHint.offsetWidth; objHint.classList.add('in'); } }
    objective.classList.toggle('stuck', !!(t && loud));
  }
  // מרחק אווירי ליעד של המשימה (מתעדכן בקצב ה-DOM, רק כשהטקסט השתנה)
  let distTxt = null;
  function setObjDist() {
    const g = objective.classList.contains('on') && U.gpsTarget && U.gpsTarget();
    let t = '';
    if (g && g.mission && Number.isFinite(g.x)) {
      const d = Math.hypot(g.x - S.x, g.z - S.z);
      t = d >= 1000 ? (Math.round(d / 100) / 10).toFixed(1) + '|ק"מ' : (d < 20 ? Math.max(1, Math.round(d)) : Math.round(d / 10) * 10) + "|מ'"; // כמו החץ (pointer.js): קודם היה כתוב "10 מ'" ובחץ 14, וגם במרחק מטר
    }
    if (t !== distTxt) {
      distTxt = t;
      const [n, u] = t.split('|');
      objDist.replaceChildren(...(t ? [h('bdi', { class: 'num', dir: 'ltr', text: n }), ' ' + u] : []));
    }
  }

  // ===== שעון, מזג אוויר, רובע =====
  let wxKey = '';
  let clockLabel = null, clockDay = null;
  function setClock(label, day, weather, night) {
    // r6-cpu: רק כשהשתנה (נקרא 10 פעמים בשנייה; השעה משתנה פעם בדקת משחק)
    if (label !== clockLabel || day !== clockDay) { clockLabel = label; clockDay = day; timeEl.textContent = label; dayEl.textContent = dayLabel(day, +label.slice(0, 2) + label.slice(3, 5) / 60); }
    const k = weather + (night ? 'n' : 'd');
    if (k !== wxKey) {
      wxKey = k;
      wxIcon.replaceChildren(weatherEl(weather, night, 30));
      wxName.textContent = WEATHER_NAME[weather] || 'בהיר';
    }
  }
  let distTimer = null;
  function showDistrict(name) {
    if (!name) return;
    district.replaceChildren(h('small', { text: 'טורבו סיטי' }), document.createTextNode(name));
    district.classList.add('on');
    clearTimeout(distTimer);
    distTimer = setTimeout(() => district.classList.remove('on'), 4200);
  }

  // ===== רדיו =====
  // הלוחית — רק כששומעים: ברכב, או באוזניות (radio:listening). by: 'car' | 'room' | 'headphones' | null; undefined — audio בגיבוי ישן
  const RD = { on: false, by: undefined };
  function radioShow() { radio.classList.toggle('off', !RD.on || RD.by === null); radio.classList.toggle('head', RD.by === 'headphones'); }
  function setListening(by) { RD.by = by; radioShow(); }
  function setRadio(st) {
    RD.on = !!st && st.id !== 'off'; radioShow();
    if (!RD.on) { rTick.replaceChildren(); return; }
    radio.style.setProperty('--st', st.color || tok['tc-gold']);
    rSt.textContent = st.name;
    rFq.textContent = st.freq ? st.freq : '';
    rFq.dir = 'ltr';
  }
  // שם השיר / התוכנית. לפני שהגיע שם (מיד אחרי החלפת תחנה) — הסלוגן של התחנה, לא "משדרים עכשיו" ריק (R5-15)
  function setSong(title, sub) {
    if (title) { rSong.replaceChildren(h('b', { text: title })); S.songSub = null; return; }
    if (sub !== undefined) S.songSub = sub || null;
    rSong.replaceChildren(h('span', { text: S.songSub || 'משדרים עכשיו' }));
  }
  let tickTimer = null;
  function setTicker(text, who) {
    if (!text) { rTick.replaceChildren(); return; }
    const sp2 = h('span', {}, who ? h('b', { text: who + ': ' }) : null, text);
    const dur = clamp(6 + text.length * 0.16, 9, 32);
    sp2.style.setProperty('--dur', dur + 's');
    rTick.replaceChildren(sp2);
    clearTimeout(tickTimer);
    tickTimer = setTimeout(() => rTick.replaceChildren(), dur * 2000);
  }
  function stationCard(st) {
    if (!st) return;
    stationcard.style.setProperty('--st', st.color || tok['tc-gold']);
    stationcard.replaceChildren(...[
      h('div', { class: 'n', text: st.id === 'off' ? 'הרדיו כבוי' : st.name }),
      h('div', { class: 'f', dir: 'ltr', text: st.id === 'off' ? '' : (st.freq ? 'FM ' + st.freq : '') + (st.tagline ? '' : '') }),
      st.tagline && st.id !== 'off' ? h('div', { class: 'f', text: st.tagline }) : null,
    ].filter(Boolean));
    stationcard.classList.remove('on');
    void stationcard.offsetWidth;
    stationcard.classList.add('on');
  }

  // ===== כרזות במרכז =====
  function showBanner({ k, t, s, kind = 'gold', ms = 3800 }) {
    banner.className = 'banner ' + kind;
    banner.style.setProperty('--bd', ms / 1000 + 's');
    // replaceChildren(null) מוסיף את המילה "null" (B14) — רק הילדים שקיימים
    banner.replaceChildren(...[k ? h('div', { class: 'k', text: k }) : null, h('div', { class: 't', text: t || '' }), h('div', { class: 'rule' }), s ? (s instanceof Node ? h('div', { class: 's' }, s) : h('div', { class: 's', text: s })) : null].filter(Boolean));
    void banner.offsetWidth;
    banner.classList.add('on');
    bannerEnd = performance.now() + ms;
  }

  let bannerEnd = 0; // עד מתי הכרזה על המסך (r9-play34)
  const hideBanner = () => { bannerEnd = 0; banner.classList.remove('on'); };
  /** יש עכשיו כרזה באמצע המסך? הכיתוב שמעל נקודת ההתחלה מחכה שתיגמר (missions/index.js) */
  const bannerOn = () => performance.now() < bannerEnd && banner.classList.contains('on');

  // r7-hud: כרזת עליית דרגה — לוח זכוכית כהה (קריא ביום ובלילה) עם מדליה, קרני אור מסתובבות ושם הדרגה בזהב
  let rankHeld = null;
  const pumpRank = () => { const r = rankHeld; rankHeld = null; if (r) rankBanner(r); };
  function rankBanner({ rank, name, max }) {
    if (U.calm && U.calm()) { rankHeld = { rank, name, max }; return; } // דברי הסיום של הסיפור — הכרזה אחריהם
    banner.className = 'banner rank';
    banner.style.setProperty('--bd', '3.8s');
    bannerEnd = performance.now() + 3800;
    banner.replaceChildren(h('i', { class: 'burst' }), h('div', { class: 'rk-plate' },
      h('div', { class: 'rk-medal' }, h('b', { text: String(rank) })),
      h('div', { class: 'rk-txt' },
        h('div', { class: 'k', text: 'עלית דרגה' }),
        h('div', { class: 't', text: name || 'דרגה ' + rank }),
        h('div', { class: 's', text: 'דרגה ' + rank + ' מתוך ' + (max || 5) + ' · בונוס לשכר בכל העבודות' }))));
    void banner.offsetWidth;
    banner.classList.add('on');
  }

  // ===== התראת טלפון =====
  let notifTimer = null;
  function showNotif(ch, name, text, label) {
    if (inMission() && S.toastLive.length) { S.notifQ.push([ch, name, text, label]); return; }
    notif.replaceChildren(ch && ch.pic ? h('div', { class: 'avatar' }, ch.pic) : avatarEl(ch, 42), h('div', { class: 'who' }, h('span', { text: name }), h('small', { text: label || 'הודעה' })), h('div', { class: 'txt', text }));
    notif.classList.add('on');
    clearTimeout(notifTimer);
    notifTimer = setTimeout(() => { notif.classList.remove('on'); if (S.notifQ.length && !S.toastLive.length && !S.toastQ.length) setTimeout(() => { if (S.notifQ.length) showNotif(...S.notifQ.shift()); }, 300); }, 4600);
  }
  /** המשימה כבר התחילה: ההזמנה שלה ("לחץ G כדי לענות") יורדת מהמסך ומהתור. fits(טקסט) */
  function dropNotif(fits) {
    S.notifQ = S.notifQ.filter((q) => !fits(q[2] || ''));
    const t = notif.querySelector('.txt');
    if (notif.classList.contains('on') && t && fits(t.textContent)) notif.classList.remove('on');
  }
  function setHandsfree(ch, name, secs) {
    if (!ch) { handsfree.classList.remove('on'); return; }
    notif.classList.remove('on');
    if (!handsfree.firstChild || handsfree.dataset.who !== name) {
      handsfree.dataset.who = name;
      handsfree.replaceChildren(avatarEl(ch, 40), h('div', {}, h('div', { class: 'nm', text: name }), h('div', { class: 'st' }, h('i'), document.createTextNode('בדיבורית'))), h('div', { class: 'tm', dir: 'ltr' }));
    }
    const m = Math.floor(secs / 60), s = Math.floor(secs % 60);
    handsfree.querySelector('.tm').textContent = m + ':' + String(s).padStart(2, '0');
    handsfree.classList.add('on');
  }

  // ===== המיני־מפה =====
  // הבסיס (צפון למעלה, ממורכז בשחקן) — בקנבס נסתר, ב-10Hz
  // r6-cpu: ציור הבסיס הוא "עבודה" בקנבס האחורי: שכבה בכל פריים (עד ~1 מ"ש, לפחות שכבה אחת), ובסוף העתקה לקנבס המוצג.
  // בינתיים הבסיס הקודם ממשיך לזוז ב-CSS (יש 65 פיקסלים של שוליים; העבודה מתחילה אחרי 45 ונגמרת תוך כמה פריימים).
  let job = null;
  function startOff() {
    const M = U.map;
    if (!M) return false;
    const cam = { x: S.x, z: S.z, s: S.scale, rot: 0, cx: OFF / 2, cy: OFF / 2, w: OFF, h: OFF };
    job = { cam, it: drawBaseSteps(offB.g, M, cam, U.pal, { dpr: offB.dpr, roadScale: 0.8, tiles: U.tiles, ahead: 260 }), route: U.gpsRoute(), steps: 0 };
    S.offStyle = U.mapStyleRev; S.offRev = U.tiles ? U.tiles.rev : 0; S.offTiles = !!(U.tiles && U.tiles.usable);
    return true;
  }
  // מקדם את העבודה; budget — מ"ש לפריים (0 — עד הסוף). מחזיר true כשהבסיס החדש מוצג
  function stepOff(budget) {
    const t0 = performance.now();
    do {
      job.steps++;
      if (!job.it.next().done) continue;
      const route = job.route;
      if (route && route.pts) drawRoute(offB.g, job.cam, route.pts, route.mission ? U.pal.gpsMission : U.pal.gps, { dpr: offB.dpr, width: 6, halo: U.pal.halo });
      S.offMiss = job.cam.miss;
      const shown = offB; offB = off; off = shown;
      off.c.style.transform = offB.c.style.transform; // drawMinimap(true) מעדכן מיד לפי הבסיס החדש
      off.c.style.visibility = ''; offB.c.style.visibility = 'hidden';
      S.offAt = { x: job.cam.x, z: job.cam.z, s: job.cam.s };
      S.offN = (S.offN || 0) + 1;
      job = null;
      return true;
    } while (!budget || performance.now() - t0 < budget);
    return false;
  }

  let mmLast = '';
  const cops = []; // רשומות קבועות שהמשטרה ממלאת (police.blips)
  function drawMinimap(force) {
    const nCops = U.policeBlips ? U.policeBlips(cops) : 0;
    const marks = U.allMarkers(); // r6-cpu: פעם אחת לציור (היה פעמיים)
    const mk = Math.round(S.x * 4) + ':' + Math.round(S.z * 4) + ':' + Math.round(S.headS * 400) + ':' + Math.round(S.scale * 1000) + ':' + S.offN + ':' + marks.length + ':' + (U.gpsRoute() ? 1 : 0) + ':' + (S.search ? Math.round(performance.now() / 300) : 0) + ':' + (nCops ? Math.round(performance.now() / 100) : 0);
    if (!force && mk === mmLast) return;
    mmLast = mk;
    const g = mm.g, c = MM / 2, R = c - 2;
    g.clearRect(0, 0, MM, MM);
    const rot = -S.headS;
    if (U.map) {
      // הבסיס, מוזז לפי התנועה מאז שצויר ומסובב לפי הכיוון
      const k = S.scale / S.offAt.s;
      const dx = (S.offAt.x - S.x) * S.scale, dz = (S.offAt.z - S.z) * S.scale;
      off.c.style.transform = `rotate(${rot.toFixed(4)}rad) translate(${dx.toFixed(2)}px, ${dz.toFixed(2)}px) scale(${k.toFixed(4)})`;
    }
    // אזור החיפוש של המשטרה — עיגול מהבהב אדום/כחול
    if (S.search) {
      const [sx, sy] = toScreen({ x: S.x, z: S.z, s: S.scale, rot, cx: c, cy: c }, S.search.x, S.search.z);
      const red = Math.sin(performance.now() / 300) > 0;
      g.save();
      g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.clip();
      g.fillStyle = rgba(red ? tok['tc-red'] : tok['ui-police-blue'], 0.2);
      g.strokeStyle = rgba(red ? tok['tc-red'] : tok['ui-police-blue'], 0.7);
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(sx, sy, S.search.radius * S.scale, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    }

    const cam = { x: S.x, z: S.z, s: S.scale, rot, cx: c, cy: c };
    // מקומות (אייקונים זקופים) — r6-cpu: סינון לפי מרחק בעולם לפני ההמרה למסך, בלי מערך לכל מקום
    if (U.map) {
      const cr = Math.cos(rot), sr = Math.sin(rot), sc = S.scale, rw = (R - 10) / sc, rw2 = rw * rw;
      for (const p of U.map.pois) {
        if (!p.icon) continue;
        const wx = p.x - S.x, wz = p.z - S.z;
        if (wx * wx + wz * wz > rw2) continue;
        const dx = wx * sc, dz = wz * sc;
        const sx = c + dx * cr - dz * sr, sy = c + dx * sr + dz * cr;
        const d = Math.hypot(sx - c, sy - c);
        if (d > R - 10 || d < 14) continue;
        poiDot(g, sx, sy, p, 8);
      }
    }
    // r7-hud: מצפן — הטבעת מסתובבת ב-CSS (בקומפוזיטור), והאותיות (ספרייטים) זקופות על הטבעת
    if (compKey !== String(U.fontKey || 0)) buildCompass();
    const ct = `rotate(${rot.toFixed(4)}rad)`;
    if (comp.c.style.transform !== ct) comp.c.style.transform = ct;
    for (let i = 0; i < 4; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / 2;
      g.drawImage(compSpr[i], c + Math.cos(a) * (R - 7) - 10, c + Math.sin(a) * (R - 7) - 10, 20, 20);
    }
    // במרדף: הניידות — נקודות אדום/כחול. קרובות מחוץ לעיגול — קטנות על השפה (מאיפה הן באות)
    if (nCops) {
      const cr = Math.cos(rot), sr = Math.sin(rot), blink = Math.sin(performance.now() / 160) > 0;
      g.lineWidth = 1.5; g.strokeStyle = tok['tc-ink'];
      for (let i = 0; i < nCops; i++) {
        const dx = (cops[i].x - S.x) * S.scale, dz = (cops[i].z - S.z) * S.scale;
        const d = Math.hypot(dx, dz), edge = d > R - 8, k = edge ? (R - 8) / d : 1;
        g.fillStyle = (i & 1) === (blink ? 1 : 0) ? tok['tc-red'] : tok['ui-police-blue'];
        g.beginPath(); g.arc(c + (dx * cr - dz * sr) * k, c + (dx * sr + dz * cr) * k, edge ? 3.5 : 5, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }
    // סמנים ויעד: בתוך העיגול — במקום; מחוץ — על השפה
    for (const m of marks) {
      let [sx, sy] = toScreen(cam, m.x, m.z);
      const d = Math.hypot(sx - c, sy - c);
      const edge = d > R - 12;
      if (edge) { const k = (R - 12) / d; sx = c + (sx - c) * k; sy = c + (sy - c) * k; }
      markerDot(g, sx, sy, m, edge ? 7 : 9);
    }
    // השחקן — חץ במרכז
    g.save();
    g.translate(c, c);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath(); g.arc(0, 1, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = tok['tc-ink'];
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7.5, 8); g.lineTo(0, 4.5); g.lineTo(-7.5, 8); g.closePath(); g.fill();
    g.strokeStyle = tok['tc-blue']; g.lineWidth = 1.4; g.stroke();
    g.restore();
  }

  function poiDot(g, x, y, p, r) {
    if (U.colorMap) { // r8-map: על רקע צבעוני — עיגול כהה אטום בתוך טבעת לבנה
      g.fillStyle = 'rgba(8,18,32,.35)'; g.beginPath(); g.arc(x, y + 1.2, r + 2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r + 1.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#14202e'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      drawIcon(g, p.icon, x - r * 0.66, y - r * 0.66, r * 1.32, tok['ui-tone-' + p.tone] || tok['tc-ink'], 2.3);
      return;
    }
    const col = tok['ui-tone-' + p.tone] || tok['tc-mut'];
    g.fillStyle = rgba(tok['tc-bg'], 0.85);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = col; g.lineWidth = 1.2; g.stroke();
    drawIcon(g, p.icon, x - r * 0.62, y - r * 0.62, r * 1.24, col, 2.2);
  }
  function markerDot(g, x, y, m, r) {
    const col = m.color || (m.kind === 'gps' ? tok['ui-map-gps'] : tok['tc-gold']);
    g.save();
    g.fillStyle = col;
    g.globalAlpha = 0.28;
    g.beginPath(); g.arc(x, y, r * 1.55, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = rgba(tok['tc-bg'], 0.9); g.lineWidth = 2; g.stroke();
    if (m.kind === 'gps') { g.fillStyle = tok['tc-bg']; g.beginPath(); g.arc(x, y, r * 0.35, 0, Math.PI * 2); g.fill(); }
    else drawIcon(g, m.icon || 'target', x - r * 0.66, y - r * 0.66, r * 1.32, tok['tc-bg'], 2.6);
    g.restore();
  }

  // מדידה (ממוצע נע, מ"ש) — לבדיקת הביצועים
  const PF = { off: 0, mm: 0, sp: 0, offMax: 0 };
  const MK = U.ctx && U.ctx.engine ? U.ctx.engine.marks : null; // ?test&budget — מקטעי זמן (core/main.js)
  const MKN = { off: 'ui.mmBase', mm: 'ui.minimap', sp: 'ui.speedo' };
  function perf(k, t0) {
    const d = performance.now() - t0; PF[k] = PF[k] * 0.95 + d * 0.05; if (k === 'off') PF.offMax = Math.max(PF.offMax * 0.9, d);
    if (MK) MK.add(MKN[k], d);
  }

  // ===== כל פריים =====
  function frame(real, st) {
    const dt = Math.min(0.1, real || 0.016);
    S.x = st.x; S.z = st.z;
    // כיוון חלק (דרך הקצר)
    let dh = st.heading - S.headS;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    S.headS += dh * Math.min(1, dt * 10);
    S.kmh = st.kmh; S.rpm = st.rpm; S.nitro = st.nitro; S.nitroOn = st.nitroOn; S.gear = st.gear; S.vmax = st.vmax;
    S.kmhS = lerp(S.kmhS, S.kmh, Math.min(1, dt * 8));
    { const w = st.cart ? 'בעגלה' : st.cab ? 'במונית' : 'ברגל'; if (S.footW !== w) { S.footW = w; footTxt.textContent = w; } }
    if (S.inCar !== st.inCar) {
      S.inCar = st.inCar;
      speedo.classList.toggle('off', !st.inCar);
      footbox.classList.toggle('off', st.inCar);
    }
    // קנה המידה של המיני־מפה — מתרחק במהירות
    const zoom = U.settings('minimapZoom') || 1;
    const target = 0.62 * zoom * lerp(1, 0.5, clamp(S.kmhS / 150, 0, 1));
    S.scale = lerp(S.scale, target, Math.min(1, dt * 1.5));

    S.offAge += dt; S.spAge += dt; S.domAge += dt; S.mmAge += dt;
    // הבסיס מצויר מחדש רק כשצריך: תזוזה של יותר מ-45 פיקסלים (יש שוליים בקנבס הנסתר), שינוי זום, או מסלול GPS חדש
    // (r6-cpu: בשלבים על פני כמה פריימים; הראשון, ובבדיקה ידנית — מיד. בבדיקה ידנית כבר לא "בכל פריים" — אותם תנאים)
    const r0 = U.gpsRoute();
    let swapped = false;
    if (!job) {
      const moved = Math.hypot(S.x - S.offAt.x, S.z - S.offAt.z) * S.scale;
      if (moved > 45 || Math.abs(S.scale / S.offAt.s - 1) > 0.12 || r0 !== S.offRoute || (r0 && S.offAge > 3) || !S.offN || S.offStyle !== U.mapStyleRev || (S.offMiss && U.tiles && S.offAge > 0.4 && (U.tiles.rev !== S.offRev && (S.offTiles || U.tiles.usable)))) {
        S.offAge = 0; S.offRoute = r0;
        if (startOff() && (manual || !S.offN)) { const t0 = performance.now(); swapped = stepOff(0); perf('off', t0); }
      }
    }
    if (job) { const t0 = performance.now(); swapped = stepOff(1); perf('off', t0); }
    let t1 = performance.now();
    // המיני־מפה: 20 פעמים בשנייה (וכשהבסיס הוחלף — מיד, כדי שההזזה ב-CSS תתאים לבסיס החדש)
    if (S.mmAge >= 0.05 || swapped || manual) { S.mmAge = 0; drawMinimap(swapped); }
    perf('mm', t1);
    t1 = performance.now();
    if (S.spAge >= 1 / 30 || manual) { S.spAge = 0; if (S.inCar) SPD.draw(S); }
    perf('sp', t1);
    const domTick = S.domAge >= 0.1 || manual;
    status.tick(manual ? 1 : dt, domTick); // בבדיקה ידנית (T.step = פריים אחד) — המונה מגיע לערך בצעד הבא
    if (domTick) {
      S.domAge = 0;
      SPD.dom(S, U.settings('speedUnit') === 'mph');
      SPD.fuel(S.inCar ? U.api('economy', 'fuel') : null);
      setObjDist();
      return true; // זמן לעדכוני DOM נוספים (שעון וכו')
    }
    return false;
  }

  return {
    root, status, toast, setMoney, setWanted, setSearching, showObjective, hideObjective, setObjHint, setObjTime, setClock, showDistrict,
    setRadio, setListening, setSong, setTicker, stationCard, pumpToasts, showBanner, hideBanner, bannerOn, rankBanner, pumpRank, showNotif, dropNotif, setHandsfree, frame,
    setSearch(a) { S.search = a; },
    setPrompt,
    get state() { return S; },
    baseBusy: () => !!job, // המיני־מפה מציירת בסיס עכשיו (carnav.js מחכה — לא שתי עבודות באותו פריים)
    speedEl, poiDot, markerDot, fontsChanged() { SPD.invalidate(); mmLast = ''; },
    snapshot: () => ({ perf: { off: +PF.off.toFixed(2), offMax: +PF.offMax.toFixed(1), mm: +PF.mm.toFixed(2), sp: +PF.sp.toFixed(2) }, toastsLive: S.toastLive.length, toastsQueued: S.toastQ.length, toastsShown: S.toastShown, prompt: apKey ? apText.textContent : null, kmh: Math.round(S.kmhS), ...status.snapshot() }),
  };
}

export { num };
