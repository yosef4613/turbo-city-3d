// לוח הטיסה: אופק מלאכותי, מהירות (קמ"ש), גובה מעל הקרקע (מ'), קצב עלייה, כוח (מצערת / סל"ד) · סימונים במקום של המנחתים
// הקרובים ושל היעד · ושורת הדרכה שמשתנה לפי מה שקורה (ממריאים ← טסים ← נוחתים). מצויר ~20 פעם בשנייה, ורק כשטסים.
import './hud.css';

const W = 324, H = 212;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const el = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e; };
const FONT = "'Rubik','Segoe UI',Arial,sans-serif";
const C = { ink: '#f3f7fa', mut: '#9fb0bd', gold: '#ffe08a', ok: '#63d99a', red: '#ff6d6d', blue: '#62c8f4', bg: 'rgba(8,16,24,.84)' };

export function createAirHud({ api, setting }) {
  let root = null, pfd = null, g = null, tagMode = null, tagTo = null, coach = null, pins = [], host = null, on = false, dprK = 1;
  let acc = 1, pinT = 0, targets = [], shown = '', learn = null, hy = 0;
  function build() {
    host = document.querySelector('.tcui') || document.getElementById('hud'); if (!host) return false;
    const mount = host.querySelector('.hud') || host;
    root = el('airhud'); const box = el('pfd'); pfd = document.createElement('canvas');
    dprK = Math.min(2, window.devicePixelRatio || 1); pfd.width = W * dprK; pfd.height = H * dprK; pfd.style.width = W + 'px'; pfd.style.height = H + 'px';
    g = pfd.getContext('2d'); box.append(pfd);
    const foot = el('foot'); tagMode = el('tag mode'); tagTo = el('tag to'); foot.append(tagMode, tagTo);
    coach = el('coach');
    for (let i = 0; i < 4; i++) { const p = el('pin'), c = document.createElement('i'), t = document.createElement('span'); p.append(c, t); root.append(p); pins.push({ el: p, i: c, t, txt: '', vis: false }); }
    root.append(box, foot, coach); mount.append(root);
    return true;
  }
  function show(v) {
    if (v === on) return;
    if (v && !root && !build()) return;
    on = v; root.classList.toggle('on', v);
    if (v) host.dataset.air = 'on'; else { delete host.dataset.air; coach.classList.remove('on'); shown = ''; }
    if (v) { acc = 1; pinT = 0; learn = { took: false, moved: false, air: 0 }; hy = 0; }
  }

  // ---------- הלוח ----------
  function tape(x, w, val, unit, step, px, dir, ground) {
    const cy = 100, h = 150;
    g.save(); g.beginPath(); g.rect(x, cy - h / 2, w, h); g.clip();
    g.fillStyle = C.bg; g.fillRect(x, cy - h / 2, w, h);
    if (ground && val < 60) { const y = cy + val * px; g.fillStyle = 'rgba(186,140,82,.75)'; g.fillRect(x, y, w, h); g.strokeStyle = C.gold; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke(); }
    g.font = `600 12px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = dir > 0 ? 'right' : 'left'; g.lineWidth = 1.4;
    const n = Math.ceil(h / 2 / px / step) + 1, b = Math.round(val / step);
    for (let i = b - n; i <= b + n; i++) {
      const v = i * step; if (v < 0) continue;
      const y = cy - (v - val) * px, big = i % 2 === 0;
      g.strokeStyle = big ? 'rgba(243,247,250,.8)' : 'rgba(243,247,250,.35)';
      const e = dir > 0 ? x + w : x; g.beginPath(); g.moveTo(e, y); g.lineTo(e - dir * (big ? 9 : 5), y); g.stroke();
      if (big && Math.abs(y - cy) > 17) { g.fillStyle = C.mut; g.fillText(String(v), e - dir * 13, y); }
    }
    g.restore();
    // הערך
    g.fillStyle = '#0b151e'; g.strokeStyle = C.gold; g.lineWidth = 1.6; g.beginPath(); g.roundRect(x - 1, cy - 16, w + 2, 32, 7); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.textAlign = 'center'; g.font = `700 23px ${FONT}`; g.fillText(String(Math.round(val)), x + w / 2, cy + 1);
    g.fillStyle = C.mut; g.font = `600 12px ${FONT}`; g.fillText(unit, x + w / 2, cy - h / 2 - 11);
  }
  function draw(a, thr) {
    g.setTransform(dprK, 0, 0, dprK, 0, 0); g.clearRect(0, 0, W, H); g.direction = 'rtl';
    // האופק
    const cx = W / 2, cy = 100, r = 73;
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    g.translate(cx, cy); g.rotate(a.roll); const py = clamp(a.pitch, -0.7, 0.7) * 150;
    g.fillStyle = '#3f8fc9'; g.fillRect(-120, -160 + py, 240, 160); g.fillStyle = '#7d5c3a'; g.fillRect(-120, py, 240, 180);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-120, py); g.lineTo(120, py); g.stroke();
    g.lineWidth = 1.3; g.strokeStyle = 'rgba(255,255,255,.7)';
    for (const k of [-2, -1, 1, 2]) { const y = py - k * 26, w = k % 2 ? 13 : 22; g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke(); }
    g.restore();
    g.strokeStyle = 'rgba(255,224,138,.65)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.strokeStyle = C.gold; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 34, cy); g.lineTo(cx - 12, cy); g.lineTo(cx - 6, cy + 6); g.moveTo(cx + 34, cy); g.lineTo(cx + 12, cy); g.lineTo(cx + 6, cy + 6); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = C.gold; g.beginPath(); g.arc(cx, cy, 2.6, 0, 7); g.fill();
    // מהירות משמאל, גובה מימין
    tape(12, 58, a.kmh, 'קמ"ש', 10, 1.35, 1, false);
    tape(W - 70, 58, Math.max(0, a.agl), "גובה מ'", 5, 2.7, -1, true);
    if (a.air === 'plane') { // מהירות ההמראה — סימון ירוק
      const y = 100 - (a.vR * 3.6 - a.kmh) * 1.35; if (y > 26 && y < 174) { g.fillStyle = C.ok; g.beginPath(); g.moveTo(70, y); g.lineTo(79, y - 5); g.lineTo(79, y + 5); g.fill(); }
    }
    // קצב עלייה: פס ליד הגובה
    const vh = clamp(a.vs / 10, -1, 1) * 62, vx = W - 80; g.fillStyle = 'rgba(243,247,250,.16)'; g.fillRect(vx, 38, 5, 124); g.fillStyle = a.vs < -4.5 && a.agl < 40 ? C.red : a.vs >= 0 ? C.ok : C.blue; g.fillRect(vx, vh >= 0 ? 100 - vh : 100, 5, Math.abs(vh)); 
    // כוח
    const k = a.air === 'plane' ? thr : a.spool; g.fillStyle = 'rgba(243,247,250,.14)'; g.beginPath(); g.roundRect(74, 187, W - 148, 9, 4.5); g.fill();
    if (k > 0.02) { g.fillStyle = a.air === 'heli' && k < 0.8 ? C.gold : C.ok; g.beginPath(); g.roundRect(74, 187, Math.max(9, (W - 148) * k), 9, 4.5); g.fill(); }
    g.fillStyle = C.mut; g.font = `600 12px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(a.air === 'plane' ? 'גז' : 'רוטור', W - 41, 192); g.fillText(Math.round(k * 100) + '%', 41, 192);
  }

  // ---------- מה לעשות עכשיו ----------
  const K = (t) => `<b>${t}</b>`;
  // היעד מחוץ למסך (הטבעת הראשונה בשיעור נמצאת מאחור): לאיזה צד מסתובבים
  function turnTo(a) {
    const g = targets.find((t) => t.goal); if (!g || g.d < 40) return null;
    const e = Math.atan2(Math.sin(Math.atan2(g.x - a.x, -(g.z - a.z)) - a.heading), Math.cos(Math.atan2(g.x - a.x, -(g.z - a.z)) - a.heading));
    return Math.abs(e) < 0.9 ? null : [`היעד ${Math.abs(e) > 2.2 ? 'מאחוריך' : e > 0 ? 'מימין' : 'משמאל'} — מחזיקים ${K(e > 0 ? 'D' : 'A')} להסתובב`, 0];
  }
  function advice(a, dt, near) {
    const L = learn, heli = a.air === 'heli', first = (setting('flights') || 0) < 3;
    if (!a.ground) { L.took = true; L.air += dt; } if (a.kmh > 30 && !a.ground) L.moved = true;
    if (a.destroyed) return ['כלי הטיס נפגע — יורדים לאט, ותכף חוזרים למנחת', 1];
    if (a.warn === 'wall') return [`מבנה לפנים — ${K('Shift')} לעלות או ${K('A')}${K('D')} לפנות`, 1];
    if (a.warn === 'stall') return [`המהירות נמוכה מדי — ${K('W')} ולהוריד את האף`, 1];
    if (a.warn === 'edge') return ['קצה המפה — חוזרים אל העיר', 1];
    if (a.warn === 'water') return ['מעל מים לא נוחתים — ממשיכים אל היבשה', 1];
    if (a.amph && a.water) { // r9-planes: מטוס ים
      if (a.ground) {
        L.took = true; if (a.kmh < 9) { if ((L.sh = (L.sh || 0) - dt) <= 0) { L.sh = 0.5; L.dry = api.canExit(a.vid).ok; } if (L.dry) return [`צפים ליד החוף. ${K('E')} — יורדים אליו · ${K('S')} — מתרחקים`, 0]; }
        if (a.kmh < a.vR * 2.2) return [`על המים: ${K('W')} — גז · ${K('A')}${K('D')} — הגה · מתקרבים לאט אל מזח כדי לרדת`, 0];
        return [`גולשים. ${K('Shift')} — להמריא · ${K('S')} — להאט`, 0];
      }
      if (a.agl < 60 && a.thr < 0.4 && L.air > 9) return [`מתחתיך מים: ${K('רווח')} — יורדים ונוחתים עליהם, הגלגלים בפנים`, 0];
    }
    if (a.warn === 'ceil') return ['זה הגובה המרבי', 1];
    if (!a.ground && a.agl > 5) { const t = turnTo(a); if (t) return t; }
    if (!first && L.air > 4) return null;
    if (heli) {
      if (a.ground && !L.took) return [a.spool < 0.8 ? 'הרוטור מתניע…' : `מחזיקים ${K('Shift')} — ממריאים`, 0];
      if (a.ground) return [`${a.hard ? `נחיתה קשה. ליד הקרקע לוחצים על ${K('רווח')} לסירוגין.` : 'נחיתה יפה!'} ${K('E')} — יציאה, ${K('Shift')} — שוב לאוויר`, 0];
      if (a.agl < 22 && !L.moved) return [`${K('Shift')} עד מעל הבניינים, ואז ${K('W')} — קדימה`, 0];
      if (near && near.d < 45) return [`מעל ${near.name}: עוזבים הכול ומחזיקים ${K('רווח')} — יורדים`, 0];
      if (near && near.d < 260 && a.kmh > 60) return [`${near.name} קרוב — עוזבים את ${K('W')} כדי להאט`, 0];
      return L.air < 26 ? [`${K('A')}${K('D')} — פנייה · ${K('רווח')} — ירידה · עוזבים הכול — מרחפים במקום`, 0] : null;
    }
    if (a.ground && !L.took) return [a.kmh < a.vR * 3.2 ? `${K('W')} — גז · ${K('A')}${K('D')} — להתיישר עם המסלול` : `${K('Shift')} — למשוך ולהמריא!`, 0];
    if (a.ground) return [a.kmh > 8 ? `${K('S')} — בולמים` : `${a.hard ? 'נחיתה קשה. בפעם הבאה יורדים לאט יותר.' : 'נחיתה יפה!'} ${K('E')} — יציאה`, 0];
    if (L.air < 9) return ['המטוס מטפס לבד — אפשר לעזוב את המקשים', 0];
    if (near && L.air > 25 && near.d < 1500 && a.agl < 160) return a.thr > 0.25 ? [`המסלול קרוב — ${K('S')} להוריד גז`, 0] : [`${K('רווח')} — יורדים אל המסלול, הנגיעה רכה לבד`, 0];
    return L.air < 30 ? [`${K('A')}${K('D')} — פנייה · ${K('Shift')} — לעלות · ${K('רווח')} — לרדת`, 0] : null;
  }

  // ---------- סימונים במקום ----------
  function pickTargets(a) {
    targets.length = 0;
    const kind = a.air === 'heli' ? 'heli' : 'runway';
    for (const p of api.pads()) if (p.kind === kind || (a.amph && p.kind === 'sea')) targets.push({ x: p.x, y: p.y + 6, z: p.z, name: p.name, d: Math.hypot(p.x - a.x, p.z - a.z), goal: false, sea: p.kind === 'sea' });
    targets.sort((p, q) => p.d - q.d); if (targets.length > 3) targets.length = 3;
    const m = api.goal && api.goal(); if (m) targets.push({ ...m, d: Math.hypot(m.x - a.x, m.z - a.z), goal: true });
  }
  const V = { x: 0, y: 0, z: 0, w: 0 };
  function project(cam, t) {
    const e = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
    const x = e[0] * t.x + e[4] * t.y + e[8] * t.z + e[12], y = e[1] * t.x + e[5] * t.y + e[9] * t.z + e[13], z = e[2] * t.x + e[6] * t.y + e[10] * t.z + e[14];
    V.w = -z; V.x = (p[0] * x) / -z; V.y = (p[5] * y) / -z;
    return V;
  }
  function placePins(cam, a) {
    for (let i = 0; i < pins.length; i++) {
      const P = pins[i], t = targets[i];
      let vis = false;
      if (t && !a.ground) {
        const q = project(cam, t);
        if (q.w > 1 && Math.abs(q.x) < 0.96 && Math.abs(q.y) < 0.9 && !(q.x > 0.4 && q.y < -0.35) && t.d > 26) {
          vis = true;
          P.el.style.left = ((q.x * 0.5 + 0.5) * 100).toFixed(2) + '%'; P.el.style.top = ((0.5 - q.y * 0.5) * 100).toFixed(2) + '%'; // אחוזים: הממשק מוקטן לפי גודל החלון
          const s = `${t.name} · ${t.d < 1000 ? Math.round(t.d / 10) * 10 + " מ'" : (t.d / 1000).toFixed(1) + ' ק"מ'}`;
          if (P.txt !== s) { P.txt = s; P.t.textContent = s; P.i.textContent = t.goal ? '★' : t.sea ? '⚓' : a.air === 'heli' ? 'H' : '✈'; P.el.classList.toggle('goal', t.goal); }
        }
      }
      if (vis !== P.vis) { P.vis = vis; P.el.style.opacity = vis ? '1' : '0'; }
    }
  }
  function frame(a, cam, dt) {
    show(!!a);
    if (!on || !a) return;
    acc += dt;
    if ((pinT -= dt) <= 0) { pinT = 0.4; pickTargets(a); }
    for (const t of targets) t.d = Math.hypot(t.x - a.x, t.z - a.z);
    placePins(cam, a);
    if (acc < 0.05) return;
    const near = targets.find((t) => !t.goal) || null, adv = advice(a, acc, near); hy = acc; acc = 0;
    draw(a, a.thr);
    const key = adv ? adv[0] : '';
    if (key !== shown) { shown = key; if (adv) { coach.innerHTML = adv[0]; coach.classList.toggle('warn', !!adv[1]); } coach.classList.toggle('on', !!adv); }
    const mt = a.mode === 'real' ? 'מצב אמיתי' : 'מצב קל'; if (tagMode.textContent !== mt) { tagMode.textContent = mt; tagMode.className = 'tag mode ' + a.mode; }
    const to = a.pad && a.ground ? (api.pad(a.pad) || {}).name || '' : near ? 'הקרוב: ' + near.name : ''; if (tagTo.textContent !== to) { tagTo.textContent = to; tagTo.style.display = to ? '' : 'none'; }
  }
  return { frame, snapshot: () => ({ on, coach: shown.replace(/<[^>]+>/g, ''), pins: pins.filter((p) => p.vis).map((p) => p.txt) }), dispose() { if (root) root.remove(); if (host) delete host.dataset.air; root = null; on = false; } };
}
