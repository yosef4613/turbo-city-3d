// ה-HUD: כסף וכוכבים (למעלה מימין), שעה/מזג אוויר/רדיו (למעלה משמאל), מטרה (למעלה במרכז), מד מהירות וניטרו
// (למטה מימין), מיני־מפה עגולה (למטה משמאל), הודעות בתור, כרזות, התראות טלפון ודיבורית.
// עדכוני DOM — עד 10 בשנייה; הקנבסים: מד המהירות ~30 פריימים, המיני־מפה — בסיס ב-10Hz וסיבוב חלק בכל פריים.
import { h, num, nf, fmtMoney, hiCanvas, clamp, lerp, rgba } from './dom.js';
import { iconEl, drawIcon, weatherEl, WEATHER_NAME, avatarEl } from './icons.js';
import { drawBaseSteps, drawRoute, toScreen } from './mapdata.js';

const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const TOAST_ICON = { info: 'msg', ok: 'check', warn: 'bolt' };

export function createHud(U) {
  const { tok } = U;
  const root = h('div', { class: 'layer hud' });

  // ---- למעלה מימין: כסף, כוכבים, הודעות
  const moneyNum = h('span', { class: 'v', text: '0' });
  const money = h('div', { class: 'money', dir: 'ltr' }, h('span', { class: 'cur', text: '₪' }), moneyNum);
  const stars = h('div', { class: 'stars idle' });
  const starEls = [];
  for (let i = 0; i < 5; i++) { const s = h('i', { class: 'star' }); starEls.push(s); stars.append(s); }
  const toasts = h('div', { class: 'toasts' });
  root.append(h('div', { class: 'hud-tr hide-cine' }, money, stars), toasts);

  // ---- למעלה משמאל: שעון ומזג אוויר, רדיו
  const timeEl = h('div', { class: 'time', text: '--:--' });
  const dayEl = h('div', { class: 'day' });
  const wxName = h('div', { class: 'wxname' });
  const wxIcon = h('div', { class: 'wxi' });
  const clockbox = h('div', { class: 'clockbox glass' }, wxIcon, timeEl, h('div', { class: 'meta' }, wxName, dayEl));
  const rSt = h('span', { class: 'stname' });
  const rFq = h('div', { class: 'fq' });
  const rSong = h('div', { class: 'song' });
  const rTick = h('div', { class: 'tick' });
  const radio = h('div', { class: 'radio glass off' },
    h('div', { class: 'st' }, h('i', { class: 'dot' }), rSt, h('span', { class: 'eq' }, h('i'), h('i'), h('i'))), rFq, rSong, rTick);
  root.append(h('div', { class: 'hud-tl hide-cine' }, clockbox, radio));

  // ---- מטרה
  const objText = h('span', { class: 'ot' });
  const objTime = h('span', { class: 'tl' });
  const objective = h('div', { class: 'objective glass' }, h('i', { class: 'mk' }), objText, objTime);
  root.append(objective);

  // ---- מד מהירות
  const SP = 230;
  const sp = hiCanvas(SP, SP);
  const speedEl = h('div', { class: 'speed', text: '0' });
  const unitEl = h('div', { class: 'unit', text: 'קמ"ש' });
  const gearEl = h('div', { class: 'gear', text: 'N' });
  const speedo = h('div', { class: 'speedo hide-cine' }, sp.c, h('div', { class: 'read' }, speedEl, unitEl), gearEl, h('div', { class: 'nlab', text: 'ניטרו' }));
  const footbox = h('div', { class: 'footbox glass off hide-cine' }, iconEl('person', 18, tok['tc-mut']), h('span', { text: 'ברגל' }));
  root.append(speedo, footbox);

  // ---- מיני־מפה
  const MM = 200;
  const mm = hiCanvas(MM, MM);
  const OFF = 330; // הבסיס (צפון למעלה), גדול מהעיגול כדי שיכסה בסיבוב ובתזוזה
  const off = hiCanvas(OFF, OFF);
  // r6-cpu: קנבס אחורי (לא ב-DOM) — הבסיס החדש מצויר בו בשלבים, ובסוף מועתק לקנבס המוצג בהעתקה אחת
  const offB = hiCanvas(OFF, OFF);
  // בדיקה ידנית (?test בלי &run: כל T.step = פריים אחד, וצילום מיד אחריו) — הכול מצויר מיד, כמו קודם.
  // במשחק וב-?test&run — בתדר המשחק: מיני־מפה ב-20Hz, הבסיס בשלבים
  const manual = !!U.test && !(U.params && U.params.has && U.params.has('run'));
  const district = h('div', { class: 'district' });
  // הבסיס מוצג כקנבס ב-DOM ומסובב ב-CSS (transform — בקומפוזיטור, בלי לצייר מחדש בכל פריים); מעליו — שכבת סמנים
  off.c.className = 'mmbase';
  const mmClip = h('div', { class: 'mmclip' }, off.c, h('i', { class: 'mmvig' }));
  const minimap = h('div', { class: 'minimap hide-cine' }, mmClip, mm.c, h('div', { class: 'ring' }));
  root.append(minimap, district);

  // ---- כרזות, התראות
  const banner = h('div', { class: 'banner' });
  const stationcard = h('div', { class: 'stationcard glass' });
  const notif = h('div', { class: 'notif glass' });
  const handsfree = h('div', { class: 'handsfree glass' });
  root.append(banner, stationcard, notif, handsfree);

  // ===== מצב =====
  const S = {
    money: null, moneyShown: 0, moneyFrom: 0, moneyT: 1,
    wanted: 0, kmh: 0, kmhS: 0, rpm: 0, gear: 'N', nitro: 0, nitroOn: false, vmax: 200, inCar: true,
    heading: 0, headS: 0, x: 2000, z: 2000, scale: 0.6,
    offAt: { x: 0, z: 0, s: 0.6 }, offAge: 99, spAge: 99, domAge: 99, mmAge: 99,
    search: null, toastQ: [], toastLive: [], toastShown: 0, objTimer: null,
  };

  // ===== כסף =====
  function setMoney(v, delta) {
    if (S.money == null) { S.money = v; S.moneyShown = v; moneyNum.textContent = nf.format(v); return; }
    S.moneyFrom = S.moneyShown;
    S.money = v;
    S.moneyT = 0;
    if (delta) {
      const d = h('div', { class: 'money-delta ' + (delta > 0 ? 'plus' : 'minus'), dir: 'ltr', text: (delta > 0 ? '+' : '−') + fmtMoney(Math.abs(delta)) });
      money.append(d);
      setTimeout(() => d.remove(), 2000);
    }
  }

  // ===== כוכבים =====
  function setWanted(level, prev) {
    S.wanted = level;
    starEls.forEach((s, i) => s.classList.toggle('on', i < level));
    stars.classList.toggle('idle', level === 0);
    if (level > (prev || 0)) {
      stars.classList.remove('flash');
      void stars.offsetWidth;
      stars.classList.add('flash');
    }
  }
  function setSearching(on) { stars.classList.toggle('search', !!on && S.wanted > 0); }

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
    S.toastQ.push(t);
    pumpToasts();
  }
  function pumpToasts() {
    const max = U.busy && U.busy() ? 1 : 3;
    while (S.toastLive.length < max && S.toastQ.length) {
      const t = S.toastQ.shift();
      const col = t.kind === 'ok' ? tok['tc-ok'] : t.kind === 'warn' ? tok['tc-warn'] : tok['tc-blue'];
      const span = h('span', { text: t.text });
      const el = h('div', { class: 'toast glass ' + t.kind }, iconEl(t.icon || TOAST_ICON[t.kind] || 'msg', 18, col), span);
      toasts.append(el);
      const rec = { el, span, kind: t.kind, out: false };
      S.toastLive.push(rec);
      S.toastShown++;
      // כשיש תור — מקצרים קצת את הזמן, אבל לא פחות מ-1.6 שניות
      const ms = S.toastQ.length > 2 ? Math.max(1600, t.ms * 0.6) : t.ms;
      setTimeout(() => {
        rec.out = true;
        el.classList.add('out');
        setTimeout(() => {
          el.remove();
          S.toastLive.splice(S.toastLive.indexOf(rec), 1);
          pumpToasts();
        }, 260);
      }, ms);
    }
  }

  // ===== מטרה =====
  function showObjective(text, timeLeft) {
    if (!text) { objective.classList.remove('on'); return; }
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

  // ===== שעון, מזג אוויר, רובע =====
  let wxKey = '';
  let clockLabel = null, clockDay = null;
  function setClock(label, day, weather, night) {
    // r6-cpu: רק כשהשתנה (נקרא 10 פעמים בשנייה; השעה משתנה פעם בדקת משחק)
    if (label !== clockLabel) { clockLabel = label; timeEl.textContent = label; }
    if (day !== clockDay) { clockDay = day; dayEl.textContent = 'יום ' + DAYS[((day || 1) - 1 + 7) % 7]; }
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
  function setRadio(st) {
    if (!st || st.id === 'off') { radio.classList.add('off'); rTick.replaceChildren(); return; }
    radio.classList.remove('off');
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
  }

  // ===== התראת טלפון =====
  let notifTimer = null;
  function showNotif(ch, name, text, label) {
    notif.replaceChildren(avatarEl(ch, 42), h('div', { class: 'who' }, h('span', { text: name }), h('small', { text: label || 'הודעה' })), h('div', { class: 'txt', text }));
    notif.classList.add('on');
    clearTimeout(notifTimer);
    notifTimer = setTimeout(() => notif.classList.remove('on'), 4600);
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

  // ===== מד המהירות (קנבס) =====
  const A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;
  // השכבה הקבועה (דיסק, שנתות, מספרים, מסלולי הקשתות) — נבנית פעם אחת לכל vmax; בכל ציור רק הערכים
  let spStatic = null, spStaticKey = '';
  function buildSpeedoStatic() {
    const L = hiCanvas(SP, SP);
    const g = L.g, c = SP / 2, R = c - 20, vmax = S.vmax;
    const bg = g.createRadialGradient(c, c * 0.8, 10, c, c, c);
    bg.addColorStop(0, rgba(tok['tc-bg'], 0.55));
    bg.addColorStop(1, rgba(tok['tc-bg'], 0.82));
    g.fillStyle = bg;
    g.beginPath(); g.arc(c, c, c - 6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1; g.stroke();
    g.translate(c, c);
    g.font = '600 11px ' + tok['tc-font-num'];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let v = 0; v <= vmax + 0.1; v += 10) {
      const an = A0 + (v / vmax) * SWEEP;
      const major = v % 40 === 0;
      g.strokeStyle = major ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.25)';
      g.lineWidth = major ? 2 : 1.2;
      const r0 = R - (major ? 13 : 8);
      g.beginPath(); g.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); g.lineTo(Math.cos(an) * (R - 3), Math.sin(an) * (R - 3)); g.stroke();
      if (major) { g.fillStyle = tok['tc-mut']; g.fillText(String(v), Math.cos(an) * (R - 25), Math.sin(an) * (R - 25)); }
    }
    g.lineCap = 'round';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(255,255,255,.09)';
    g.beginPath(); g.arc(0, 0, R + 6, A0, A0 + SWEEP); g.stroke();
    g.strokeStyle = rgba(tok['tc-red'], 0.35);
    g.beginPath(); g.arc(0, 0, R + 6, A0 + SWEEP * 0.86, A0 + SWEEP); g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.beginPath(); g.arc(0, 0, R - 36, A0 + SWEEP * 0.12, A0 + SWEEP * 0.88); g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(98,200,244,.15)';
    g.beginPath(); g.arc(0, 0, R + 6, Math.PI * 0.62, Math.PI * 0.38, true); g.stroke();
    return L.c;
  }
  let spLast = '';
  function drawSpeedo() {
    const key = Math.round(S.kmhS * 4) + ':' + Math.round(S.rpm / 50) + ':' + Math.round(S.nitro * 100) + ':' + S.nitroOn + ':' + S.vmax;
    if (key === spLast) return; // אין שינוי — לא מציירים
    spLast = key;
    if (!spStatic || spStaticKey !== String(S.vmax)) { spStatic = buildSpeedoStatic(); spStaticKey = String(S.vmax); }
    const g = sp.g, c = SP / 2, R = c - 20, vmax = S.vmax;
    g.clearRect(0, 0, SP, SP);
    g.drawImage(spStatic, 0, 0, SP, SP);
    g.save();
    g.translate(c, c);
    g.lineCap = 'round';
    const f = clamp(S.kmhS / vmax, 0, 1);
    if (f > 0.003) {
      const gr = g.createConicGradient(A0, 0, 0);
      gr.addColorStop(0, tok['tc-blue']);
      gr.addColorStop(0.55, tok['tc-blue']);
      gr.addColorStop(0.9, tok['tc-gold']);
      gr.addColorStop(1, tok['tc-gold']);
      // הילה זולה: קו רחב ושקוף מתחת (בלי shadowBlur)
      g.strokeStyle = rgba(tok['tc-blue'], 0.18);
      g.lineWidth = 14;
      g.beginPath(); g.arc(0, 0, R + 6, A0, A0 + SWEEP * f); g.stroke();
      g.strokeStyle = gr;
      g.lineWidth = 6;
      g.beginPath(); g.arc(0, 0, R + 6, A0, A0 + SWEEP * f); g.stroke();
      const ae = A0 + SWEEP * f, ex = Math.cos(ae) * (R + 6), ey = Math.sin(ae) * (R + 6);
      g.fillStyle = rgba(tok['tc-ink'], 0.25);
      g.beginPath(); g.arc(ex, ey, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = tok['tc-ink'];
      g.beginPath(); g.arc(ex, ey, 4.2, 0, Math.PI * 2); g.fill();
    }
    const rf = clamp((S.rpm - 700) / 6300, 0, 1);
    g.lineWidth = 3;
    g.strokeStyle = rf > 0.85 ? tok['tc-red'] : 'rgba(255,255,255,.6)';
    g.beginPath(); g.arc(0, 0, R - 36, A0 + SWEEP * 0.12, A0 + SWEEP * (0.12 + 0.76 * rf)); g.stroke();
    const n0 = Math.PI * 0.62, n1 = Math.PI * 0.38;
    const nf2 = clamp(S.nitro, 0, 1);
    if (nf2 > 0.01) {
      const ne = n0 - (n0 - n1) * nf2;
      g.strokeStyle = rgba(tok['tc-blue'], S.nitroOn ? 0.4 : 0.2);
      g.lineWidth = S.nitroOn ? 13 : 10;
      g.beginPath(); g.arc(0, 0, R + 6, n0, ne, true); g.stroke();
      g.lineWidth = 5;
      g.strokeStyle = S.nitroOn ? tok['tc-ink'] : tok['tc-blue'];
      g.beginPath(); g.arc(0, 0, R + 6, n0, ne, true); g.stroke();
    }
    g.restore();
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
    job = { cam, it: drawBaseSteps(offB.g, M, cam, U.pal, { dpr: offB.dpr, roadScale: 0.8 }), route: U.gpsRoute(), steps: 0 };
    return true;
  }
  // מקדם את העבודה; budget — מ"ש לפריים (0 — עד הסוף). מחזיר true כשהבסיס החדש מוצג
  function stepOff(budget) {
    const t0 = performance.now();
    do {
      job.steps++;
      if (!job.it.next().done) continue;
      const route = job.route;
      if (route && route.pts) drawRoute(offB.g, job.cam, route.pts, route.mission ? U.pal.gpsMission : U.pal.gps, { dpr: offB.dpr, width: 6 });
      const g = off.g;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(offB.c, 0, 0); g.restore();
      S.offAt = { x: job.cam.x, z: job.cam.z, s: job.cam.s };
      S.offN = (S.offN || 0) + 1;
      job = null;
      return true;
    } while (!budget || performance.now() - t0 < budget);
    return false;
  }

  let mmLast = '';
  function drawMinimap(force) {
    const marks = U.allMarkers(); // r6-cpu: פעם אחת לציור (היה פעמיים)
    const mk = Math.round(S.x * 4) + ':' + Math.round(S.z * 4) + ':' + Math.round(S.headS * 400) + ':' + Math.round(S.scale * 1000) + ':' + S.offN + ':' + marks.length + ':' + (U.gpsRoute() ? 1 : 0) + ':' + (S.search ? Math.round(performance.now() / 300) : 0);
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
    // סמנים ויעד: בתוך העיגול — במקום; מחוץ — על השפה
    for (const m of marks) {
      let [sx, sy] = toScreen(cam, m.x, m.z);
      const d = Math.hypot(sx - c, sy - c);
      const edge = d > R - 12;
      if (edge) { const k = (R - 12) / d; sx = c + (sx - c) * k; sy = c + (sy - c) * k; }
      markerDot(g, sx, sy, m, edge ? 7 : 9);
    }
    // צפון ("צ") על הטבעת
    const na = rot - Math.PI / 2;
    const nx = c + Math.cos(na) * (R - 11), ny = c + Math.sin(na) * (R - 11);
    g.fillStyle = rgba(tok['tc-bg'], 0.85);
    g.beginPath(); g.arc(nx, ny, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = rgba(tok['tc-gold'], 0.8); g.lineWidth = 1; g.stroke();
    g.fillStyle = tok['tc-gold'];
    g.font = '700 11px ' + tok['tc-font'];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('צ', nx, ny + 0.5);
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
  function perf(k, t0) { const d = performance.now() - t0; PF[k] = PF[k] * 0.95 + d * 0.05; if (k === 'off') PF.offMax = Math.max(PF.offMax * 0.9, d); }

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
      if (moved > 45 || Math.abs(S.scale / S.offAt.s - 1) > 0.12 || r0 !== S.offRoute || (r0 && S.offAge > 3) || !S.offN) {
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
    if (S.spAge >= 1 / 30 || manual) { S.spAge = 0; if (S.inCar) drawSpeedo(); }
    perf('sp', t1);
    if (S.domAge >= 0.1 || manual) {
      S.domAge = 0;
      const unit = U.settings('speedUnit') === 'mph' ? 'mph' : 'kmh';
      const sv = String(Math.round(unit === 'mph' ? S.kmhS * 0.6214 : S.kmhS));
      if (speedEl.textContent !== sv) speedEl.textContent = sv;
      const ut = unit === 'mph' ? 'מייל/ש' : 'קמ"ש';
      if (unitEl.textContent !== ut) unitEl.textContent = ut;
      const gtxt = String(S.gear);
      if (gearEl.textContent !== gtxt) {
        gearEl.textContent = gtxt;
        gearEl.className = 'gear' + (gtxt === 'R' ? ' r' : gtxt === 'N' ? ' n' : '');
      }
      if (S.moneyT < 1) {
        S.moneyT = Math.min(1, S.moneyT + 0.125);
        const e = 1 - Math.pow(1 - S.moneyT, 3);
        S.moneyShown = Math.round(lerp(S.moneyFrom, S.money, e));
        moneyNum.textContent = nf.format(S.moneyShown);
      }
      return true; // זמן לעדכוני DOM נוספים (שעון וכו')
    }
    return false;
  }

  return {
    root, toast, setMoney, setWanted, setSearching, showObjective, hideObjective, setObjTime, setClock, showDistrict,
    setRadio, setSong, setTicker, stationCard, showBanner, showNotif, setHandsfree, frame,
    setSearch(a) { S.search = a; },
    get state() { return S; },
    speedEl, poiDot, markerDot,
    snapshot: () => ({ perf: { off: +PF.off.toFixed(2), offMax: +PF.offMax.toFixed(1), mm: +PF.mm.toFixed(2), sp: +PF.sp.toFixed(2) }, toastsLive: S.toastLive.length, toastsQueued: S.toastQ.length, toastsShown: S.toastShown, wanted: S.wanted, money: S.money, kmh: Math.round(S.kmhS) }),
  };
}

export { num };
