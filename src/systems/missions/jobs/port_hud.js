// הלוח של משמרות הנמל (jobs/port.js): רשימת המכולות לספירה, ומד היישור של המנוף — כרטיס אחד מימין, מתחת להודעות.
// DOM קטן; נוגעים בו רק כשהתוכן השתנה.
const CSS = `.tc-port{position:fixed;right:12px;top:262px;width:238px;z-index:24;direction:rtl;box-sizing:border-box;font-family:var(--tc-font,"Rubik","Assistant","Heebo",Arial,sans-serif);color:#f3f1ea;background:rgba(14,18,24,.8);border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:10px 12px;pointer-events:none}
.tcui[data-hud='cine']~.tc-port{display:none}
.tc-port h4{margin:0 0 7px;font-size:14px;font-weight:700;display:flex;justify-content:space-between}.tc-port h4 span{opacity:.75;font-weight:500}
.tc-port .r{display:flex;align-items:center;gap:8px;padding:3px 0;font-size:15px;font-weight:600}.tc-port .r i{width:14px;height:14px;border-radius:3px;border:1px solid rgba(255,255,255,.35);flex:none}
.tc-port .r b{direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums;letter-spacing:.3px}.tc-port .r small{margin-inline-start:auto;font-size:12px;opacity:.7;font-weight:500}.tc-port .r.ok{opacity:.55}.tc-port .r.ok small{color:#5fe08d;opacity:1;font-size:15px}
.tc-port p{margin:7px 0 0;font-size:12.5px;line-height:1.35;opacity:.85}
.tc-port .sc{position:relative;height:150px;margin-top:8px;border-radius:8px;background:rgba(255,255,255,.06);overflow:hidden}
.tc-port .sc .m{position:absolute;left:calc(50% + 14px);top:50%;width:0;height:0}.tc-port .sc .m i,.tc-port .sc .m u{position:absolute;box-sizing:border-box;border-radius:3px}
.tc-port .sc .tg{border:2px dashed #ffd23f;width:22px;height:88px;margin:-44px 0 0 -11px}.tc-port .sc .sp{background:rgba(255,255,255,.55);width:18px;height:84px;margin:-42px 0 0 -9px}
.tc-port .sc.w .tg{width:88px;height:22px;margin:-11px 0 0 -44px}.tc-port .sc.w .sp{width:84px;height:18px;margin:-9px 0 0 -42px}
.tc-port .sc.ok .tg{border:2px solid #4cd17b}.tc-port .sc.ok .sp{background:rgba(76,209,123,.75)}
.tc-port .sc .hb{position:absolute;left:12px;top:10px;bottom:10px;width:9px;border-radius:5px;background:rgba(255,255,255,.16)}.tc-port .sc .hb u{position:absolute;left:-4px;right:-4px;height:4px;border-radius:2px;background:#fff}.tc-port .sc .hb::after{content:"";position:absolute;left:-3px;right:-3px;bottom:0;height:4px;border-radius:2px;background:#ffd23f}
.tc-port .st{margin-top:8px;text-align:center;font-size:14px;font-weight:700;padding:5px;border-radius:7px;background:rgba(255,255,255,.08)}.tc-port .st.ok{background:#1f8f4e}
.tc-port .st.w{background:rgba(255,190,60,.22)}`;
let root = null, key = '';

function el() {
  if (typeof document === 'undefined') return null;
  if (!root) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    root = document.createElement('div');
    root.className = 'tc-port';
    document.body.appendChild(root);
  }
  root.style.display = '';
  return root;
}
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
export function hidePanel() { if (root) { root.style.display = 'none'; root.innerHTML = ''; } key = ''; }

/** רשימת הספירה: rows = [{ num, hex, name, ok }] */
export function listPanel(title, side, rows, note) {
  const k = 'L' + title + side + note + rows.map((r) => r.num + r.ok).join();
  if (k === key) return;
  const r = el();
  if (!r) return;
  key = k;
  r.innerHTML = `<h4>${esc(title)}<span>${esc(side)}</span></h4>` + rows.map((q) => `<div class="r${q.ok ? ' ok' : ''}"><i style="background:${q.hex}"></i><b>${esc(q.num)}</b><small>${q.ok ? '✓' : esc(q.name)}</small></div>`).join('') + (note ? `<p>${esc(note)}</p>` : '');
}

/** מד המנוף: o = { title, side, num, hex, line, wide, f, r, dy, max, ok, wait, status } */
let parts = null;
export function cranePanel(o) {
  const k = 'C' + o.title + o.side + o.num + o.line + o.wide;
  const r = el();
  if (!r) return;
  if (k !== key || !parts) {
    key = k;
    r.innerHTML = `<h4>${esc(o.title)}<span>${esc(o.side)}</span></h4>${o.num ? `<div class="r"><i style="background:${o.hex}"></i><b>${esc(o.num)}</b></div>` : ''}<p style="margin-top:2px">${esc(o.line)}</p><div class="sc${o.wide ? ' w' : ''}"><div class="m"><i class="tg"></i><u class="sp"></u></div><div class="hb"><u></u></div></div><div class="st"></div>`;
    const q = (s) => r.querySelector(s);
    parts = { sc: q('.sc'), sp: q('.sp'), h: q('.hb u'), st: q('.st'), m: q('.m') };
  }
  const c = (v, m) => Math.max(-m, Math.min(m, v)), P = parts, on = !!o.num;
  P.m.style.display = on ? '' : 'none';
  P.sp.style.transform = `translate(${c(-o.r * 9, 74).toFixed(1)}px,${c(o.f * 9, 58).toFixed(1)}px)`;
  P.h.style.bottom = (Math.max(0, Math.min(1, o.dy / (o.max || 12))) * 97).toFixed(1) + '%';
  P.sc.classList.toggle('ok', !!o.al);
  if (P.st.textContent !== o.status) P.st.textContent = o.status;
  P.st.className = 'st' + (o.ok ? ' ok' : o.wait ? ' w' : '');
}
