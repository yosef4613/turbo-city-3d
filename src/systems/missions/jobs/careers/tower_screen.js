// מגדל הפיקוח — המסך (DOM וקנבס אחד): כרטיסי הטיסות והמשמרות (שמאל), לוח השדה (ימין), המכ״ם והנקודות (למטה), התוויות על
// המטוסים, המשקפת, וכרטיס הסיכום. מתעדכן לכל היותר 4 פעמים בשנייה; רק המיקום של התוויות זז עם התמונה.
// M — המודל: { shift | null, atc, board, points, cfg, v, sel, spots (המקום של פריט שאינו מטוס), items(), look, prio (יש עדיפות לכלים) } ;
// on — { pick(item), cmd(item, k), point(pt), stand(stand), stop(), leave(), prio(row, key), start(id) }
import * as THREE from 'three';
import { STATE_HE, tagOf, standsOf } from './tower_board.js';

const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `
body.tc-tw-on .tcui .hud .hide-cine,body.tc-tw-on .tcui .helpl{opacity:0!important;pointer-events:none!important}
.tc-tw{position:fixed;inset:0;z-index:30;pointer-events:none;direction:rtl;font:600 13px/1.35 var(--tc-font,system-ui,sans-serif);color:#eaf4f6;--k:1}
.tc-tw button{font:600 13px/1 var(--tc-font,system-ui,sans-serif)}
.tc-tw .pad{position:absolute;inset:0;pointer-events:auto;cursor:grab;touch-action:none}.tc-tw .pad.on{cursor:grabbing}
.tc-tw .glass{position:absolute;inset:0;opacity:0;transition:opacity .2s;background:radial-gradient(circle at 36% 50%,transparent 0 37vh,rgba(3,8,10,.82) 41vh) 0 0/50% 100% no-repeat,radial-gradient(circle at 64% 50%,transparent 0 37vh,rgba(3,8,10,.82) 41vh) 100% 0/50% 100% no-repeat}
.tc-tw .glass{background:radial-gradient(ellipse 74vh 50vh at 50% 50%,transparent 0 88%,rgba(3,8,10,.6) 101%)}.tc-tw .glass.on{opacity:1}
.tc-tw .mag{position:absolute;left:50%;top:74px;transform:translateX(-50%);padding:5px 14px;border-radius:99px;background:rgba(5,16,20,.85);font-size:14px;opacity:0;transition:opacity .2s}.tc-tw .mag.on{opacity:1}
.tc-tw .rad,.tc-tw .brd,.tc-tw .lst{pointer-events:auto;border-radius:16px;overflow:hidden;background:rgba(5,16,20,.93);border:1px solid rgba(92,214,190,.45);box-shadow:0 8px 28px rgba(0,0,0,.5);zoom:var(--k)}
.tc-tw .rad{position:absolute;left:14px;bottom:14px;width:660px}
.tc-tw .rad canvas{display:block;width:660px;height:196px;cursor:pointer}
.tc-tw .bar{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 14px;font-size:13px;background:rgba(30,70,74,.45)}
.tc-tw .bar span,.tc-tw .bar button{white-space:nowrap}
.tc-tw .bar b{font-variant-numeric:tabular-nums;color:#fff}.tc-tw .bar .nm b{letter-spacing:3px;color:#ff8a6a}
.tc-tw .pts{display:flex;flex-wrap:wrap;gap:5px;padding:7px 10px}
.tc-tw .pts button,.tc-tw .acts button{pointer-events:auto;cursor:pointer;color:#dff3f3;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:6px 9px}
.tc-tw .pts button:hover,.tc-tw .acts button:hover{background:rgba(143,227,255,.25)}.tc-tw .pts button.on{background:#8fe3ff;color:#06222c;border-color:#8fe3ff}
.tc-tw .acts{display:flex;gap:6px}.tc-tw .acts .stop{background:#7a2318;border-color:#ff7a5c;color:#fff}.tc-tw .acts .stop.on{background:#1d6b47;border-color:#5fe0a4}
.tc-tw .msg{position:absolute;left:50%;top:112px;transform:translateX(-50%);max-width:470px;padding:9px 18px;border-radius:12px;background:rgba(10,60,44,.95);border:1px solid #3fc58c;font-size:15.5px;text-align:center;opacity:0;transition:opacity .25s;zoom:var(--k)}
.tc-tw .msg.bad{background:rgba(92,24,14,.95);border-color:#ff7a5c}.tc-tw .msg.on{opacity:1}
.tc-tw .cards{position:absolute;left:14px;top:14px;width:290px;display:flex;flex-direction:column;gap:6px;zoom:var(--k)}
.tc-tw .c{pointer-events:auto;cursor:pointer;border-radius:12px;padding:8px 11px;background:rgba(9,20,28,.96);border:1px solid rgba(255,255,255,.13);border-right:5px solid #57c8e8}
.tc-tw .c.dep{border-right-color:#ffb84d}.tc-tw .c.truck,.tc-tw .c.doctor,.tc-tw .c.debris,.tc-tw .c.fuel{border-right-color:#ff5d4a}
.tc-tw .c.sel{background:rgba(16,44,58,.99);border-color:#8fe3ff;border-right-width:5px;box-shadow:0 4px 18px rgba(0,0,0,.45)}
.tc-tw .c .t{display:flex;align-items:center;gap:8px}.tc-tw .c .t b,.tc-tw .c .t em{white-space:nowrap;flex:none}.tc-tw .c .t b{unicode-bidi:isolate;font-size:15.5px;color:#fff;letter-spacing:.02em}
.tc-tw .c .t span{font-size:12px;color:#a7c3cb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tc-tw .c .t em{margin-right:auto;font-style:normal;font-variant-numeric:tabular-nums;font-size:13px;color:#cfe9f2}.tc-tw .c .t em.late{color:#ff9d7d}
.tc-tw .c .s{font-size:13px;color:#dcebef;margin-top:1px}.tc-tw .c .w{font-size:12.5px;margin-top:2px;color:#79e2ab}.tc-tw .c .w.no{color:#ff9d7d}
.tc-tw .c .s.ask{color:#ffe08a}
.tc-tw .c.mini{padding:5px 11px}.tc-tw .c.mini .s{display:none}.tc-tw .c.mini .w{display:none}
.tc-tw .o{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.tc-tw .o button{pointer-events:auto;cursor:pointer;color:#eaf4f6;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.22);border-radius:8px;padding:8px 10px}
.tc-tw .o button.on{background:#8fe3ff;color:#06222c;border-color:#8fe3ff}.tc-tw .o button.off{opacity:.4;text-decoration:line-through}.tc-tw .o button.tip::after{content:' ★';color:#ffb300}
.tc-tw .lb{position:absolute;left:0;top:0;direction:ltr;font-size:12px;padding:1px 7px;border-radius:6px;background:rgba(8,24,32,.72);color:#bfeaf8;white-space:nowrap;will-change:transform}
.tc-tw .lb.dep{color:#ffd79a}.tc-tw .lb.debris,.tc-tw .lb.fuel,.tc-tw .lb.truck{color:#ffb3a3}.tc-tw .lb.sel{background:#8fe3ff;color:#06222c}
.tc-tw .rt{position:absolute;left:0;top:0;width:74px;height:50px;margin:-25px 0 0 -37px;will-change:transform;background:linear-gradient(#8fe3ff,#8fe3ff) 0 0/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 0 0/2px 12px,linear-gradient(#8fe3ff,#8fe3ff) 100% 0/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 100% 0/2px 12px,linear-gradient(#8fe3ff,#8fe3ff) 0 100%/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 0 100%/2px 12px,linear-gradient(#8fe3ff,#8fe3ff) 100% 100%/16px 2px,linear-gradient(#8fe3ff,#8fe3ff) 100% 100%/2px 12px;background-repeat:no-repeat}
.tc-tw .brd{position:absolute;right:14px;top:14px;width:372px;max-height:calc((100vh - 28px)/var(--k));display:flex;flex-direction:column}
.tc-tw .brd .hd{display:flex;align-items:center;gap:10px;padding:9px 14px;background:rgba(30,70,74,.45);font-size:16px;color:#fff;cursor:pointer}.tc-tw .brd .hd small{margin-right:auto;font-size:12.5px;color:#a9d6d0}
.tc-tw .lg{display:flex;gap:6px;padding:7px 12px 3px;font-size:12px}
.tc-tw .rows{overflow-y:auto;scrollbar-width:thin;scrollbar-color:#2c6a72 transparent;padding:4px 8px 8px}
.tc-tw .brd.min .rows,.tc-tw .brd.min .lg{display:none}
.tc-tw .r{display:grid;grid-template-columns:42px 1fr auto;gap:0 9px;padding:6px 7px 7px;border-radius:10px;cursor:pointer;border:1px solid transparent}.tc-tw .r:hover{background:rgba(143,227,255,.1)}.tc-tw .r.on{border-color:#8fe3ff}
.tc-tw .r+.r{margin-top:2px;border-top-color:rgba(255,255,255,.08)}
.tc-tw .r .g{grid-row:1/3;align-self:center;text-align:center;border-radius:8px;background:#173c44;color:#fff;font-size:17px;padding:8px 0}
.tc-tw .r.late{background:rgba(120,36,20,.45)}.tc-tw .r.late .g{background:#c8442c}.tc-tw .r.rdy .g{background:#1d6b47}
.tc-tw .r .f{display:flex;gap:7px;align-items:baseline;min-width:0}.tc-tw .r .f b{font-size:14.5px;color:#fff;white-space:nowrap}.tc-tw .r .f span{font-size:12.5px;color:#a7c3cb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tc-tw .r .e{font-size:13px;color:#cfe9f2;white-space:nowrap;font-variant-numeric:tabular-nums}.tc-tw .r.late .e{color:#ffb39d}.tc-tw .r.rdy .e{color:#7ee2a8}
.tc-tw .r .v{grid-column:2/4;display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.tc-tw .p{font-size:12px;line-height:1;padding:4px 7px;border-radius:6px;border:1px solid transparent;white-space:nowrap}
.tc-tw .p.wait{border-color:#51626a;color:#a9bac1}.tc-tw .p.way{border-color:#57b6e8;color:#a5dcff;background:rgba(50,130,190,.22)}.tc-tw .p.work{background:#e9a92c;color:#231700}.tc-tw .p.done{background:#1b5a3e;color:#a9f2cb}
.tc-tw .can .p.wait:hover,.tc-tw .can .p.way:hover{background:#8fe3ff;color:#06222c}
.tc-tw .lst{position:absolute;left:14px;top:14px;width:290px}.tc-tw .lst .hd{padding:9px 14px;font-size:16px;color:#fff;background:rgba(30,70,74,.45)}
.tc-tw .lst button{display:flex;width:calc(100% - 16px);margin:4px 8px;align-items:center;gap:9px;text-align:right;cursor:pointer;color:#eaf4f6;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:7px 11px;font-size:14px}
.tc-tw .lst button i{font-style:normal;margin-right:auto;color:#ffd25a;letter-spacing:1px;font-size:13px}.tc-tw .lst button.nx{background:#8fe3ff;color:#06222c}.tc-tw .lst button.nx i{color:#06222c}.tc-tw .lst button:disabled{opacity:.45;cursor:default}
.tc-tw .lst p{margin:4px 14px 8px;font-size:12.5px;color:#a9c9cc}.tc-tw .acts .out{background:#a53a25;border-color:#ff8f74;color:#fff}
.tc-tw .end{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:440px;padding:22px 26px;border-radius:20px;text-align:center;pointer-events:auto;background:rgba(6,22,28,.97);border:1px solid rgba(92,214,190,.6);box-shadow:0 20px 60px rgba(0,0,0,.6);zoom:var(--k)}
.tc-tw .end h2{margin:0 0 4px;font-size:23px;color:#fff}.tc-tw .end .st{font-size:42px;letter-spacing:8px;color:#ffd25a;line-height:1.2}.tc-tw .end .st u{text-decoration:none;color:#35505a}
.tc-tw .end dl{display:grid;grid-template-columns:1fr auto;gap:7px 14px;margin:12px 0;font-size:16px;text-align:right}.tc-tw .end dd{margin:0;color:#fff;font-variant-numeric:tabular-nums}
.tc-tw .end .ttl{margin:10px 0;padding:10px;border-radius:12px;background:linear-gradient(90deg,#7d5a12,#d9a62e,#7d5a12);color:#1d1400;font-size:19px}
.tc-tw .end p{margin:6px 0 14px;font-size:15px;color:#8fe3ff}
.tc-tw .end button{cursor:pointer;border:0;border-radius:10px;padding:12px 26px;font-size:16px;background:#8fe3ff;color:#06222c}
.tc-tw.bare .rad,.tc-tw.bare .brd,.tc-tw.bare .lst,.tc-tw.bare .cards{display:none}`;

export function createScreen(M, on) {
  if (typeof document === 'undefined' || !document.body) return null;
  if (!document.getElementById('tc-tw-css')) { const c = document.createElement('style'); c.id = 'tc-tw-css'; c.textContent = CSS; document.head.appendChild(c); }
  const el = document.createElement('div'), sh = M.shift, L = M.atc.layout;
  el.className = 'tc-tw' + (sh ? '' : ' watch');
  el.innerHTML = `<div class="pad"></div><div class="glass"></div><div class="rt" style="display:none"></div><div class="lbs"></div><div class="mag"></div><div class="msg"></div>${sh ? '<div class="cards"></div>' : '<div class="lst"></div>'}
<div class="brd"><div class="hd">לוח השדה<small></small></div><div class="lg">${['wait', 'way', 'work', 'done'].map((k) => `<span class="p ${k}">${STATE_HE[k]}</span>`).join('')}</div><div class="rows"></div></div>
<div class="rad"><div class="bar"><span class="ti"></span>${sh ? `<span>אישורים <b class="gd"></b></span>${sh.rich ? '<span>בזמן <b class="ot"></b></span>' : ''}<span class="nm">כמעט אירוע <b></b></span><span>בונוס <b class="mo"></b></span>` : '<span>השדה עובד לבד</span>'}<span class="acts">${sh && sh.rich ? '<button class="stop"></button>' : ''}${sh ? '' : '<button class="out">לרדת (F)</button>'}<button class="bare">נוף (V)</button></span></div><div class="pts"></div><canvas width="1320" height="392"></canvas></div>`;
  document.body.appendChild(el); document.body.classList.add('tc-tw-on');
  const q = (x) => el.querySelector(x), cards = q('.cards'), lbs = q('.lbs'), cv = q('canvas'), g = cv.getContext('2d'), msg = q('.msg'), rt = q('.rt'), pad = q('.pad'), brd = q('.brd'), rowsEl = q('.rows');
  const fit = () => el.style.setProperty('--k', String(Math.round(Math.max(0.72, Math.min(1.5, window.innerHeight / 745, window.innerWidth / 1270)) * 100) / 100)); fit(); window.addEventListener('resize', fit);
  const nodes = new Map(), last = {}; let over = null;
  q('.ti').textContent = sh && M.v.fog ? 'מכ״ם · ערפל' : 'מכ״ם';
  const text = (n, k, v) => { if (last[k] !== v) { last[k] = v; n.textContent = v; } };
  // ---------- עכבר: גרירה — מסתכלים, גלגלת — המשקפת ----------
  let drag = null;
  pad.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, n: 0 }; try { pad.setPointerCapture(e.pointerId); } catch { /* */ } pad.classList.add('on'); });
  pad.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.n += Math.abs(dx) + Math.abs(dy); if (drag.n > 3) { M.look.drag(dx * 720 / window.innerHeight, dy * 720 / window.innerHeight); last.pt = null; } });
  const up = () => { drag = null; pad.classList.remove('on'); }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  pad.addEventListener('wheel', (e) => { e.preventDefault(); M.look.zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  // ---------- לחיצות ----------
  if (cards) cards.addEventListener('click', (e) => {
    const c = e.target.closest('.c'); if (!c) return; const it = sh.S.items.find((x) => String(x.id) === c.dataset.id); if (!it) return;
    const b = e.target.closest('.o button'); if (b) on.cmd(it, Number(b.dataset.k)); else on.pick(it);
  });
  q('.pts').innerHTML = M.points.filter((p) => p.group !== 'stands').map((p) => `<button data-p="${p.id}">${p.name}</button>`).join('');
  q('.pts').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) on.point(M.points.find((p) => p.id === b.dataset.p)); });
  brd.querySelector('.hd').addEventListener('click', () => brd.classList.toggle('min'));
  rowsEl.addEventListener('click', (e) => { const r = e.target.closest('.r'); if (!r) return; const row = last.rows.find((x) => x.plane === r.dataset.id); if (!row) return; const c = e.target.closest('.v .p'); if (c && M.prio && !c.classList.contains('done') && !c.classList.contains('work')) on.prio(row, c.dataset.s); else on.stand(row.stand, row); });
  const bare = () => el.classList.toggle('bare'); q('.bar .bare').addEventListener('click', bare);
  const stopB = q('.acts .stop'); if (stopB) stopB.addEventListener('click', () => on.stop());
  const lst = q('.lst'); if (lst) lst.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.s) on.start(b.dataset.s); });
  const outB = q('.acts .out'); if (outB) outB.addEventListener('click', () => on.leave());
  function card(it) {
    let n = nodes.get(it.id);
    if (!n) {
      const c = cards ? document.createElement('div') : null, l = document.createElement('div'), spot = it.kind === 'debris' || it.kind === 'fuel' || it.kind === 'truck';
      l.className = 'lb ' + it.kind; l.textContent = it.name; lbs.appendChild(l);
      n = { c, l, key: '' };
      if (c) {
        c.dataset.id = it.id; c.innerHTML = '<div class="t"><b></b><span></span><em></em></div><div class="s"></div><div class="w"></div><div class="o"></div>'; cards.appendChild(c);
        Object.assign(n, { b: c.querySelector('b'), sub: c.querySelector('span'), em: c.querySelector('em'), s: c.querySelector('.s'), w: c.querySelector('.w'), o: c.querySelector('.o') }); n.b.textContent = it.name;
        n.about = spot ? it.air : `${it.air}${it.city ? ' · ' + (it.kind === 'arr' ? 'מ' : 'ל') + it.city : ''} · ${it.tag === 'giant' ? 'ענק' : it.color === 'wide' ? 'רחב' : 'רגיל'}`;
      }
      nodes.set(it.id, n);
    }
    return n;
  }
  function syncCards() {
    const S = sh.S, list = sh.active();
    for (const it of list) {
      const n = card(it), sel = M.sel === it, left = it.due != null && !it.scored ? it.due - S.t : null, tip = M.v.help && sel && it.req ? sh.advise(it) : -1;
      const e = it.kind === 'arr' && it.p.phase === 'approach' && !it.p.around ? 'נגיעה ' + mmss(sh.eta(it.p)) : left != null && it.kind === 'dep' ? (left > 0 ? 'עד ' + mmss(left) : 'באיחור') : '';
      const key = [sel, it.sel, it.req, it.safe, it.why, e, sh.status(it), it.hold > 0, tip, it.opts.map((o) => o.label + (o.off ? 1 : 0)).join('')].join('|');
      if (n.key === key) continue;
      n.key = key;
      n.c.className = 'c ' + it.kind + (it.tag ? ' ' + it.tag : '') + (sel ? ' sel' : '') + (sel || it.req ? '' : ' mini');
      n.sub.textContent = sel || it.req ? n.about : sh.status(it); // מי שלא מבקש כלום — שורה אחת
      n.em.textContent = e; n.em.className = e === 'באיחור' ? 'late' : '';
      n.s.textContent = (it.tag === 'doctor' ? 'עדיפות — נוסע צריך רופא. ' : '') + sh.status(it); n.s.className = 's' + (it.req ? ' ask' : '');
      n.w.textContent = it.req ? it.why : ''; n.w.className = 'w' + (it.safe ? '' : ' no');
      n.o.innerHTML = sel && it.req ? it.opts.map((o, k) => `<button data-k="${k}" class="${k === it.sel ? 'on' : ''}${o.off ? ' off' : ''}${k === tip ? ' tip' : ''}">${esc(o.label)}</button>`).join('') : '';
    }
    text(q('.gd'), 'gd', String(S.good)); text(q('.nm b'), 'nm', '●'.repeat(S.near) + '○'.repeat(Math.max(0, M.cfg.maxNear - S.near))); text(q('.mo'), 'mo', `₪${S.money}`);
    if (sh.rich) { text(q('.ot'), 'ot', `${S.onTime}/${S.flights}`); text(stopB, 'sb', S.stop ? 'פתח רחבה (רווח)' : 'עצור רחבה (רווח)'); if (last.so !== S.stop) { last.so = S.stop; stopB.classList.toggle('on', S.stop); } }
    const f = S.flash; if (f && last.fl !== f.t + f.text) { last.fl = f.t + f.text; say(f.text + (f.money ? ` · ${f.money > 0 ? '‎+' : '‎−'}₪${Math.abs(f.money)}` : ''), !f.ok); }
  }
  let msgT = null;
  function say(t, bad = false) { msg.textContent = t; msg.classList.toggle('bad', !!bad); msg.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => msg.classList.remove('on'), 4200); }
  function syncList() {
    const A = M.shifts(), key = JSON.stringify(A); if (last.ls === key) return; last.ls = key;
    lst.innerHTML = `<div class="hd">${A.title ? 'אחראי המגדל' : 'המשמרות שלך'}</div>` + A.list.map((s) => `<button data-s="${s.id}" class="${s.next ? 'nx' : ''}"${s.open ? '' : ' disabled'}>${s.n ? s.n + '. ' : ''}${esc(s.name)}<i>${s.stars ? '★'.repeat(s.stars) + '☆'.repeat(3 - s.stars) : s.next ? 'להתחיל' : ''}</i></button>`).join('') + `<p>${esc(A.note)}</p>`;
  }
  function syncBoard() {
    const R = M.board.rows(); last.rows = R;
    const here = R.filter((r) => r.here), key = R.map((r) => r.plane + r.tag + r.flight + r.time + (r.late > 0) + r.ready + r.leaving + Math.floor(r.left / 5) + Math.floor(r.late / 5) + r.svc.map((s) => s.state[0] + s.state[2]).join('')).join() + (M.pt || '');
    if (last.bk === key) return; last.bk = key;
    text(brd.querySelector('.hd small'), 'bh', `${here.length} בעמדות${R.some((r) => r.late > 0) ? ` · ${R.filter((r) => r.late > 0).length} מתעכבים` : ' · הכול בזמן'}`);
    rowsEl.classList.toggle('can', !!M.prio);
    const top = rowsEl.scrollTop;
    rowsEl.innerHTML = R.map((r) => `<div class="r${r.late > 0 ? ' late' : r.ready ? ' rdy' : ''}${M.pt === 's:' + r.id ? ' on' : ''}" data-id="${r.plane}"><div class="g">${esc(r.tag)}</div><div class="f"><b dir="ltr">${esc(r.flight)}</b><span>${r.coming ? 'מ' : 'ל'}${esc(r.city)}</span></div><div class="e">${r.coming ? 'בדרך לעמדה' : r.leaving ? 'יוצא' : r.late > 0 ? 'מתעכב ' + mmss(r.late) : r.ready ? 'מוכן · ' + r.time : r.time + ' · ' + mmss(r.left)}</div>${r.svc.length ? `<div class="v">${r.svc.map((s) => `<span class="p ${s.state}" data-s="${s.key}">${esc(s.he)}</span>`).join('')}</div>` : ''}</div>`).join('');
    rowsEl.scrollTop = top;
  }
  function sync() {
    if (sh) syncCards(); else syncList();
    const ids = new Set(); for (const it of M.items()) { ids.add(it.id); card(it); }
    for (const [id, n] of nodes) if (!ids.has(id)) { if (n.c) n.c.remove(); n.l.remove(); nodes.delete(id); }
    syncBoard();
    const z = M.look.zoomed(), m = M.look.mag(); if (last.z !== z) { last.z = z; q('.glass').classList.toggle('on', z); }
    const mg = m > 1.35 ? `משקפת ×${m.toFixed(m < 3 ? 1 : 0)}` : ''; if (last.mg !== mg) { last.mg = mg; const e = q('.mag'); if (mg) e.textContent = mg; e.classList.toggle('on', !!mg); }
    if (last.pt !== M.pt) { last.pt = M.pt; for (const b of q('.pts').children) b.classList.toggle('on', b.dataset.p === M.pt); }
  }
  // התוויות על המטוסים: מיקום על המסך (בלי הקצאות)
  const v = new THREE.Vector3();
  function labels(cam) {
    const W = window.innerWidth, H = window.innerHeight;
    let rtOn = false;
    for (const it of M.items()) {
      const n = nodes.get(it.id); if (!n) continue;
      const p = it.p, c = M.spots.get(it.id);
      v.set(c ? c.x : p.x, c ? 5 : p.y + 4, c ? c.z : p.z).project(cam);
      const vis = v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 && !(p.phase === 'gone');
      if (n.vis !== vis) { n.vis = vis; n.l.style.display = vis ? '' : 'none'; }
      if (!vis) continue;
      const x = Math.round((v.x * 0.5 + 0.5) * W), y = Math.round((0.5 - v.y * 0.5) * H), sel = M.sel === it;
      n.l.style.transform = `translate(${x + 14}px,${y - 34}px)`;
      if (n.ls !== sel) { n.ls = sel; n.l.classList.toggle('sel', sel); }
      if (sel) { rtOn = true; rt.style.transform = `translate(${x}px,${y}px)`; }
    }
    if (last.rt !== rtOn) { last.rt = rtOn; rt.style.display = rtOn ? '' : 'none'; }
  }
  // ---------- המכ״ם: המידות מהפריסה ----------
  const T = L.taxi, R = L.runway, north = standsOf(L).filter((s) => s.zNose < R.z);
  const XA = Math.min(R.x0, L.ring ? L.ring.w : 1e9, ...north.map((s) => s.x - 20)) - 20, XB = Math.max(R.x1, L.ring ? L.ring.e : -1e9, ...north.map((s) => s.x + 20)) + 20, ZA = L.terminal.zFace - 3, ZB = R.z + 25;
  const SX = 1260 / (XB - XA), X = (x) => 30 + (x - XA) * SX, Z = (z) => 176 + ((z - ZA) / (ZB - ZA)) * 186, KM = (m) => 1250 - (m / 7500) * 1190;
  const wOf = (s) => Math.max(13, (s.cls === 'E' || s.cls === 'F' ? 56 : s.cls === 'A' ? 19 : 36) * SX), yOf = (s) => (s.zNose < ZA - 12 ? Z(ZA) - 13 : Z(ZA + 12));
  const bg = document.createElement('canvas'); bg.width = 1320; bg.height = 392;
  {
    const b = bg.getContext('2d');
    b.fillStyle = '#06181d'; b.fillRect(0, 0, 1320, 392);
    b.strokeStyle = 'rgba(90,200,180,.10)'; b.lineWidth = 1;
    for (let x = 0; x < 1320; x += 60) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x, 392); b.stroke(); }
    for (let y = 0; y < 392; y += 49) { b.beginPath(); b.moveTo(0, y); b.lineTo(1320, y); b.stroke(); }
    // קו הגישה
    b.fillStyle = 'rgba(40,110,120,.22)'; b.beginPath(); b.moveTo(1250, 74); b.lineTo(50, 34); b.lineTo(50, 114); b.fill();
    b.strokeStyle = 'rgba(120,230,210,.6)'; b.setLineDash([12, 9]); b.beginPath(); b.moveTo(50, 74); b.lineTo(1250, 74); b.stroke(); b.setLineDash([]);
    b.font = '600 20px system-ui,sans-serif'; b.fillStyle = 'rgba(150,220,215,.75)'; b.textAlign = 'center';
    for (let k = 1; k <= 7; k++) { b.fillRect(KM(k * 1000) - 1, 64, 2, 20); b.fillText(k + ' ק״מ', KM(k * 1000), 134); }
    b.textAlign = 'right'; b.fillText('קו הגישה', 1300, 28); b.fillText('סף המסלול', 1306, 134);
    b.strokeStyle = 'rgba(92,214,190,.25)'; b.beginPath(); b.moveTo(0, 144); b.lineTo(1320, 144); b.stroke();
    // השדה: רחבות, מסלול, ציר, קישורים
    b.fillStyle = '#143038'; for (const s of north) b.fillRect(X(s.x) - wOf(s) / 2 - 7, Z(ZA + 6), wOf(s) + 14, Z(T.z) - Z(ZA + 6)); b.fillRect(X(L.apron.x0), Z(ZA + 6), X(L.apron.x1) - X(L.apron.x0), Z(T.z) - Z(ZA + 6));
    b.strokeStyle = '#2c6a72'; b.lineWidth = 12; b.beginPath(); b.moveTo(X(T.x0), Z(R.z)); b.lineTo(X(T.x0), Z(T.z)); b.lineTo(X(T.x1), Z(T.z)); b.lineTo(X(T.x1), Z(R.z)); if (T.xM) { b.moveTo(X(T.xM), Z(T.z)); b.lineTo(X(T.xM), Z(R.z)); } b.stroke();
    if (L.ring) { b.lineWidth = 7; b.beginPath(); b.moveTo(X(L.ring.w), 392); b.lineTo(X(L.ring.w), Z(T.z)); b.lineTo(X(T.x0), Z(T.z)); b.moveTo(X(T.x1), Z(T.z)); b.lineTo(X(L.ring.e), Z(T.z)); b.lineTo(X(L.ring.e), 392); b.stroke(); }
    b.fillStyle = '#4b5c62'; b.fillRect(X(R.x0), Z(R.z) - 14, X(R.x1) - X(R.x0), 28);
    b.strokeStyle = '#d8e4e4'; b.lineWidth = 2; b.setLineDash([20, 16]); b.beginPath(); b.moveTo(X(R.x0) + 30, Z(R.z)); b.lineTo(X(R.x1) - 10, Z(R.z)); b.stroke(); b.setLineDash([]);
    b.fillStyle = '#d9b13a'; b.fillRect(X(T.x0) - 9, Z(R.z) - 30, 18, 4);
    b.fillStyle = 'rgba(150,220,215,.75)'; b.textAlign = 'left'; b.fillText('09', X(R.x0) + 6, Z(R.z) + 7); b.textAlign = 'right';
  }
  const hot = [];   // מה שאפשר ללחוץ עליו במכ״ם
  function plane(x, y, h, c, big) {
    g.save(); g.translate(x, y); g.rotate(h); const k = big ? 1.35 : 1;
    g.fillStyle = c; g.beginPath(); g.moveTo(0, -13 * k); g.lineTo(3 * k, -3 * k); g.lineTo(13 * k, 4 * k); g.lineTo(3 * k, 4 * k); g.lineTo(2 * k, 10 * k); g.lineTo(6 * k, 13 * k); g.lineTo(-6 * k, 13 * k); g.lineTo(-2 * k, 10 * k); g.lineTo(-3 * k, 4 * k); g.lineTo(-13 * k, 4 * k); g.lineTo(-3 * k, -3 * k); g.fill(); g.restore();
  }
  function radar(t) {
    g.drawImage(bg, 0, 0); hot.length = 0;
    const sw = ((t * 0.22) % 1) * 1320;
    g.fillStyle = 'rgba(90,240,200,.07)'; g.fillRect(sw - 90, 0, 90, 392); g.fillStyle = 'rgba(120,255,215,.5)'; g.fillRect(sw, 0, 2, 392);
    g.textAlign = 'center';
    for (const s of north) {
      const free = M.atc.standFree(s), w = wOf(s), x = X(s.x), y = yOf(s), h = s.back || s.zNose < ZA - 12 ? 12 : 36;
      g.strokeStyle = M.pt === 's:' + s.id ? '#eafcff' : free ? '#4fd08c' : '#8a6a3a'; g.lineWidth = 2; g.strokeRect(x - w / 2, y, w, h);
      if (s.cls !== 'A' || !s.back) { g.font = `600 ${s.cls === 'A' ? 13 : 18}px system-ui,sans-serif`; g.fillStyle = free ? '#7ee2a8' : '#c99a58'; g.fillText(tagOf(s), x, y - 5); }
      hot.push({ x, y: y + h / 2, s });
    }
    if (sh && sh.S.stop) { g.fillStyle = 'rgba(255,80,50,.16)'; g.fillRect(0, 146, 1320, 246); g.fillStyle = '#ff9a80'; g.font = '700 24px system-ui,sans-serif'; g.fillText('הרחבה עצורה', 660, Z(T.z) - 16); }
    const mine = sh ? sh.S.items : M.items();
    for (const [id, c] of M.spots) { const it = mine.find((q2) => q2.id === id); if (!it || it.done || c.hide) continue; g.fillStyle = Math.floor(t * 3) % 2 ? '#ff5d4a' : '#ffd27a'; g.fillRect(X(c.x) - 8, Z(c.z) - 8, 16, 16); hot.push({ x: X(c.x), y: Z(c.z), it }); }
    for (const p of M.atc.live()) {
      if (p.phase === 'gone') continue;
      const it = mine.find((q2) => q2.p === p), c = !it || it.done ? '#5f8088' : it.kind === 'arr' ? '#6fd8f5' : '#ffb84d', big = p.info.cls === 'E' || p.info.cls === 'F';
      const air = p.phase === 'approach' || p.phase === 'flare'; let x, y;
      if (air) { x = Math.max(30, KM(R.tdz - p.x)); y = 74; } else { if ((p.phase === 'climb' && p.nx > XB + 60) || p.nz > ZB + 12) continue; x = X(p.nx); y = Z(p.nz); }
      plane(x, y, air ? Math.PI / 2 : p.heading, c, big);
      if (it && !it.done) {
        hot.push({ x, y, it });
        if (sh || air || M.sel === it) { g.fillStyle = c; g.font = '700 20px system-ui,sans-serif'; g.fillText(it.name, x, air ? ((typeof it.id === 'number' ? it.id : it.name.length) % 2 ? 52 : 108) : p.nz < T.z - 42 ? y + 44 : y - 18); }
        if (it.req) { g.fillStyle = it.safe ? '#4fd08c' : '#ff7a5c'; g.beginPath(); g.arc(x + 24, y - (air ? 0 : 2), 5, 0, 7); g.fill(); }
        if (M.sel === it) { g.strokeStyle = '#eafcff'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 23, 0, 7); g.stroke(); }
      }
    }
  }
  cv.addEventListener('click', (e) => {
    const b = cv.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 1320, y = ((e.clientY - b.top) / b.height) * 392; let best = null, bd = 30;
    for (const h of hot) { const d = Math.hypot(h.x - x, h.y - y) + (h.s && !(M.sel && M.sel.req === 'gate') ? 6 : 0); if (d < bd) { bd = d; best = h; } }
    if (!best) return; if (best.it) on.pick(best.it); else on.stand(best.s, null);
  });
  function end(o) {
    if (over) return; over = document.createElement('div'); over.className = 'end';
    over.innerHTML = `<h2>${esc(o.title)}</h2><div class="st">${'★'.repeat(o.stars)}<u>${'★'.repeat(3 - o.stars)}</u></div><dl>${o.rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd dir="ltr">${esc(b)}</dd>`).join('')}</dl>${o.award ? `<div class="ttl">${esc(o.award)}</div>` : o.nextUp ? `<p>${esc(o.nextUp)}</p>` : ''}<button>לרדת מהמגדל (F)</button>`;
    el.appendChild(over); over.querySelector('button').addEventListener('click', () => on.leave());
  }
  return { el, sync, labels, radar, say, end, bare, remove() { window.removeEventListener('resize', fit); clearTimeout(msgT); document.body.classList.remove('tc-tw-on'); el.remove(); } };
}
