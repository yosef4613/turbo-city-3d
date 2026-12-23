// מוזיאון המדע — לוח ההפעלה שעל המסך: שם התצוגה, מה לנסות, מה קורה ברגע זה, והכפתורים. נשאר פתוח בזמן שהתצוגה עובדת.
// ◄► לבחור כפתור · F — ללחוץ · מספר — ישר לכפתור · E (או צעד אחורה) — לעזוב. status() ו-isOn() טהורות (נבדקות ב-Node).
import { EXHIBITS } from './museum_text.js';
import { LEVER, COLOR_NAMES, BRIDGE, planetInfo, SPEEDS } from './museum_logic.js';

const n1 = (v) => String(Math.round(v * 10) / 10), RTL = '\u200f', IDLE = 30;
/** משפט אחד: מה המצב עכשיו. s — מצב, p — pose */
export function status(id, s, p) {
  switch (id) {
    case 'levers': return `אצלך ${s.kg} ק״ג, במרחק ${n1(LEVER.youX - s.f)} מ׳ מהמשען · בארגז ${LEVER.crateKg} ק״ג, במרחק ${n1(s.f - LEVER.loadX)} מ׳ · ${p.lifted ? 'הארגז באוויר!' : 'הארגז על הרצפה'}`;
    case 'gears': { const t = Math.max(0, s.turned) / (Math.PI * 2); const r = (v) => (n1(v) === '1' ? 'סיבוב אחד' : n1(v) + ' סיבובים'); return `הצהוב (36 שיניים): ${r(t)} · האדום (18 שיניים): ${r(t * 2)}, לכיוון ההפוך`; }
    case 'electric': return !s.fuse ? 'הנתיך קפץ. קודם מסירים את הקצר, ואז מחזירים אותו' : `${s.mode === 'series' ? 'חיבור בטור' : 'חיבור במקביל'} · ${!s.main ? 'המתג כבוי' : `דולקות ${p.bulbs.filter((i) => i > 0.01).length} מתוך 3`} · זרם: ${n1(p.I)} אמפר`;
    case 'water': return `${n1(s.f)} גלים בשנייה, גל כל ${n1(p.wavelength)} מ׳ · ${s.cork === null ? 'אין פקק על המים' : 'הפקק: עולה, יורד ונשאר במקום'} · הברז ${['סגור', 'פתוח קצת', 'פתוח', 'פתוח עד הסוף'][s.valve]}`;
    case 'bridges': return s.load ? `${s.load === 1 ? 'משקל אחד' : s.load + ' משקלות'} על כל גשר · כפיפה: ${BRIDGE.ids.map((k) => `${{ beam: 'קורה', arch: 'קשת', suspension: 'תלוי' }[k]} ${p[k].gone ? 'נכנע' : n1(p[k].sagNow * 100) + ' ס״מ'}`).join(', ')}` : 'הגשרים ריקים. שימו עליהם משקל';
    case 'engine': return `${p.name} · ${p.say}`;
    case 'light': { const on = ['red', 'green', 'blue'].filter((k) => s[k]); return on.length ? `${on.map((k) => ({ red: 'אדום', green: 'ירוק', blue: 'כחול' }[k])).join(' ועוד ')} = ${COLOR_NAMES[p.color] || p.name}` + (s.prism ? ' · המנסרה מפרקת אור לבן' : '') : s.prism ? 'המנסרה: אור לבן נכנס, שישה צבעים יוצאים' : 'כל הפנסים כבויים'; }
    case 'workshop': return p.fallen ? 'נפל! עוד רגע ממשיכים ממה שנשאר' : `${p.count === 1 ? 'קובייה אחת' : p.count + ' קוביות'} · העליונה זזה ${Math.round(Math.abs(p.shift) * 50)} ס״מ הצידה מהתחתונה (צריך 30, בחמש קוביות)`;
    case 'planets': { const v = ['רגילה', 'מהירה', 'עצור'][s.speed]; if (s.sel === null) return `בחרו כוכב לכת · מהירות: ${v}`; const i = planetInfo(s.sel); return `${i.name}: ${i.fact} · הקפה: ${i.days < 1000 ? Math.round(i.days) + ' ימים' : Math.round(i.earthYears) + ' שנים'} · מהירות: ${v}`; }
    default: return '';
  }
}
/** האם הכפתור "דולק" (מצב פעיל) */
export function isOn(id, op, s) {
  if (id === 'gears') return op === 'motor' && s.motor; if (id === 'electric') return { main: s.main, buzzer: s.buzzer, short: s.short, mode: s.mode === 'parallel', bulb: !s.sw.every(Boolean) }[op] || false; if (id === 'water') return (op === 'cork' && s.cork !== null) || (op === 'valve' && s.valve > 0);
  if (id === 'engine') return (op === 'start' && s.run) || (op === 'slow' && s.slow); if (id === 'light') return !!s[op]; if (id === 'bridges') return op === 'spread' && s.spread; if (id === 'planets') return op === 'speed' && SPEEDS[s.speed] !== 1; return false;
}
export const opsOf = (id) => EXHIBITS[id].ops.concat(EXHIBITS[id].more || []).map(([op, label]) => ({ op, label }));

const FN = 'Rubik,Assistant,Heebo,"Arial Hebrew",Arial,sans-serif', CSS = `
.mzp{position:fixed;left:50%;bottom:22px;transform:translate(-50%,20px);z-index:51;width:min(960px,calc(100vw - 350px));direction:rtl;font-family:${FN};color:#fff;opacity:0;transition:opacity .2s,transform .2s;pointer-events:none}
.mzp.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.mzp .c{background:rgba(12,30,42,.93);border-radius:16px;box-shadow:0 10px 36px rgba(0,0,0,.45);overflow:hidden;border-top:6px solid var(--k)}
.mzp .h{display:flex;align-items:center;gap:14px;padding:9px 18px 3px}
.mzp .h b{font-size:23px;font-weight:900;white-space:nowrap}
.mzp .h span{font-size:17px;color:#ffe58a;font-weight:600;line-height:1.3}
.mzp .s{padding:2px 18px 8px;font-size:18px;font-weight:600;color:#cfeaf6;line-height:1.35;min-height:24px}
.mzp .m{margin:0 18px 8px;padding:7px 14px;border-radius:10px;font-size:18px;font-weight:700;background:#1f7a49;color:#fff;display:none;line-height:1.35}
.mzp .m.w{background:#9a3b26}.mzp .m.on{display:block}
.mzp .b{display:flex;gap:8px;padding:0 14px 8px}
.mzp .b button{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;gap:8px;border:2px solid rgba(255,255,255,.18);background:#1d4256;color:#fff;border-radius:12px;padding:8px;font:700 17px ${FN};cursor:pointer;line-height:1.15}
.mzp .b button i{font-style:normal;font-size:14px;font-weight:800;background:rgba(255,255,255,.16);border-radius:6px;padding:1px 7px;flex:none}
.mzp .b button.sel{border-color:#ffd766;background:#2c6480;box-shadow:0 0 0 3px rgba(255,215,102,.28)}
.mzp .b button.lit{background:#f5b700;color:#1d2a30}.mzp .b button.lit i{background:rgba(0,0,0,.16)}
.mzp .b button.hit{transform:scale(.95)}
.mzp .f{padding:0 18px 8px;font-size:15px;color:#9fc3d3;text-align:center}
.mzc{position:fixed;right:26px;top:38%;z-index:51;transform:translate(130%,-50%) rotate(3deg);transition:transform .35s cubic-bezier(.2,1.3,.5,1);pointer-events:none;border-radius:14px;box-shadow:0 14px 44px rgba(0,0,0,.5)}
.mzc.on{transform:translate(0,-50%) rotate(-2deg)}`;
let styled = false;
/** createPanel({id, color, press(op), leave()}) → {update(s, p, dt), keys(I), msg(text, warn), show(on), close()} */
export function createPanel({ id, color, press, leave }) {
  const ops = opsOf(id), P = { id, sel: 0, ops, queue: [], idle: 0 }; if (typeof document === 'undefined') return Object.assign(P, { update() {}, keys() {}, msg() {}, close() {}, show() {} });
  if (!styled) { styled = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, root = el('div', 'mzp'), card = el('div', 'c'), h = el('div', 'h'), stl = el('div', 's'), msg = el('div', 'm'), row = el('div', 'b'); root.style.setProperty('--k', color); root.dataset.museumPanel = id;
  h.append(el('b', '', EXHIBITS[id].name), el('span', '', EXHIBITS[id].tryNow)); const btns = ops.map((o, i) => { const b = el('button'); b.type = 'button'; b.append(el('i', '', String(i + 1)), el('span', '', o.label)); b.dataset.op = o.op; b.addEventListener('click', () => { P.queue.push(i); b.blur(); }); row.append(b); return b; });
  card.append(h, stl, msg, row, el('div', 'f', '◄ ► לבחור · F — ללחוץ · 1 עד ' + ops.length + ' — ישר לכפתור · E — לעזוב')); root.append(card); document.body.append(root); void root.offsetWidth; root.classList.add('on');
  const onKey = (e) => { const k = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (k && !e.repeat && +k[1] <= ops.length) P.queue.push(+k[1] - 1); }; window.addEventListener('keydown', onKey);
  let last = '', msgT = 0; const paint = (s) => btns.forEach((b, i) => { b.classList.toggle('sel', i === P.sel); b.classList.toggle('lit', isOn(id, ops[i].op, s)); });
  const hit = (i) => { P.idle = 0; P.sel = i; const b = btns[i]; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 110); press(ops[i].op); };
  P.keys = (I, dt) => {
    if ((P.idle += dt) > IDLE) { leave(); return; } // חצי דקה בלי לגעת: יוסף חוזר להיות חופשי לבד
    while (P.queue.length) hit(P.queue.shift()); const go = (d) => { P.idle = 0; P.sel = (P.sel + d + ops.length) % ops.length; };
    if (I.pressed('left')) { I.consume('left'); go(1); } if (I.pressed('right')) { I.consume('right'); go(-1); } if (I.pressed('action')) { I.consume('action'); hit(P.sel); } if (I.pressed('use') || I.pressed('down')) { I.consume('use'); I.consume('down'); leave(); }
  };
  P.update = (s, p, dt = 0) => { const t = status(id, s, p); if (t !== last) { last = t; stl.textContent = RTL + t; } paint(s); if (msgT > 0 && (msgT -= dt) <= 0) msg.classList.remove('on'); };
  P.msg = (t, warn, sec = 9) => { msg.textContent = t; msg.className = 'm on' + (warn ? ' w' : ''); msgT = sec; };
  P.show = (on) => { root.style.visibility = on ? '' : 'hidden'; };
  P.close = () => { window.removeEventListener('keydown', onKey); root.classList.remove('on'); setTimeout(() => root.remove(), 220); };
  return P;
}
/** כרטיס החוקר קופץ מהצד עם החותמת החדשה */
export function cardPop(draw, w = 270, h = 342, sec = 3.6) { if (typeof document === 'undefined') return; for (const e of document.querySelectorAll('.mzc')) e.remove(); const c = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1); c.className = 'mzc'; c.width = w * k; c.height = h * k; c.style.width = w + 'px'; c.style.height = h + 'px'; draw(c.getContext('2d'), c.width, c.height); document.body.append(c); void c.offsetWidth; c.classList.add('on'); setTimeout(() => c.classList.remove('on'), sec * 1000); setTimeout(() => c.remove(), sec * 1000 + 500); }
