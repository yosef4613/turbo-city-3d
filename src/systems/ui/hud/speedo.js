// r7-hud: מד המהירות בסגנון לוח מחוונים — קשת מהירות עם מחוג, שנתות ומספרים, אזור אדום, קשת סל"ד פנימית,
// ניטרו בחמישה תאים בתחתית, ובמרכז (DOM) המהירות, היחידה וההילוך.
// הקנבס: שכבה קבועה (נבנית פעם אחת לכל vmax/גופן) + שכבה משתנה, שמצוירת רק כשערך מעוגל השתנה (עד ~30 פעמים בשנייה).
import { h, hiCanvas, clamp, rgba } from '../dom.js';
import { iconEl } from '../icons.js';

export const SPEEDO = 244;
const A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;
// הניטרו: בפער שבתחתית (בין 135° ל-45°) — ‏5 תאים
const N0 = Math.PI * 0.66, N1 = Math.PI * 0.34, NSEG = 5;

export function createSpeedo(U) {
  const { tok } = U;
  const SP = SPEEDO, c = SP / 2, R = c - 24;
  const sp = hiCanvas(SP, SP);
  const speedEl = h('div', { class: 'speed', text: '0' });
  const unitEl = h('div', { class: 'unit', text: 'קמ"ש' });
  const gearEl = h('div', { class: 'gear n', text: 'N' });
  const nlab = h('div', { class: 'nlab' }, iconEl('bolt', 12, tok['tc-blue']), h('span', { text: 'ניטרו' }));
  // מד הדלק (r5-careers): עמודה קטנה לצד החוגה — ‏8 תאים ואייקון; מוסתר ברכב בלי מיכל. הנתון — economy.fuel()
  const fcells = Array.from({ length: 8 }, () => h('i'));
  const fuelEl = h('div', { class: 'fuelg off' }, h('div', { class: 'cells' }, ...fcells), iconEl('fuel', 15, tok['tc-ink']), h('small', { text: '' }));
  const fuelTx = fuelEl.lastChild;
  let fuelKey = '';
  function fuel(f) {
    const n = f ? (f.pct > 0 ? Math.max(1, Math.round((f.pct / 100) * 8)) : 0) : -1;
    const key = f ? n + ':' + (f.pct < 1 ? 0 : Math.round(f.pct / 2)) + (f.low ? 'l' : '') + (f.filling ? 'f' : '') + f.kind : '';
    if (key === fuelKey) return;
    fuelKey = key;
    fuelEl.className = 'fuelg' + (!f ? ' off' : f.filling ? ' fill' : f.low ? ' low' : '');
    if (!f) return;
    fcells.forEach((c, i) => c.classList.toggle('on', 8 - i <= n));
    fuelTx.textContent = Math.round(f.pct) + '%';
    fuelEl.title = f.kind === 'electric' ? 'סוללה' : 'דלק';
  }
  const el = h('div', { class: 'speedo hide-cine' }, fuelEl, sp.c, h('div', { class: 'read' }, speedEl, unitEl), gearEl, nlab);

  let stat = null, statKey = '', last = '', grad = null;
  const turq = tok['ui-turq'] || tok['tc-blue'];

  function buildStatic(vmax) {
    const L = hiCanvas(SP, SP);
    const g = L.g;
    // הדיסק: זכוכית כהה, טבעת מתכת דקה (זהב למעלה → טורקיז למטה) וטבעת פנימית עדינה
    const bg = g.createRadialGradient(c, c * 0.72, 8, c, c, c);
    bg.addColorStop(0, rgba(tok['tc-bg'], 0.5));
    bg.addColorStop(0.7, rgba(tok['tc-bg'], 0.78));
    bg.addColorStop(1, rgba(tok['tc-bg'], 0.9));
    g.fillStyle = bg;
    g.beginPath(); g.arc(c, c, c - 3, 0, Math.PI * 2); g.fill();
    const rim = g.createLinearGradient(0, 0, 0, SP);
    rim.addColorStop(0, rgba(tok['tc-gold'], 0.75));
    rim.addColorStop(0.5, 'rgba(255,255,255,.14)');
    rim.addColorStop(1, rgba(turq, 0.6));
    g.strokeStyle = rim; g.lineWidth = 1.6;
    g.beginPath(); g.arc(c, c, c - 3.5, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
    g.beginPath(); g.arc(c, c, c - 9, 0, Math.PI * 2); g.stroke();

    g.translate(c, c);
    g.lineCap = 'butt';
    // מסלול הקשת ואזור אדום
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(255,255,255,.07)';
    g.beginPath(); g.arc(0, 0, R + 6, A0, A0 + SWEEP); g.stroke();
    const rz = g.createConicGradient(A0, 0, 0);
    rz.addColorStop(0.0, rgba(tok['tc-red'], 0));
    rz.addColorStop(0.62, rgba(tok['tc-red'], 0));
    rz.addColorStop(0.75, rgba(tok['tc-red'], 0.55));
    g.strokeStyle = rz;
    g.beginPath(); g.arc(0, 0, R + 6, A0 + SWEEP * 0.84, A0 + SWEEP); g.stroke();
    // שנתות ומספרים
    g.font = '600 12px ' + tok['tc-font-num'];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const step = vmax > 240 ? 20 : 10, major = vmax > 240 ? 40 : 20, lab = 40;
    for (let v = 0; v <= vmax + 0.1; v += step) {
      const an = A0 + (v / vmax) * SWEEP;
      const big = v % major === 0;
      const red = v / vmax > 0.84;
      g.strokeStyle = red ? rgba(tok['tc-red'], big ? 0.85 : 0.5) : big ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.28)';
      g.lineWidth = big ? 2.2 : 1.2;
      const r0 = R - (big ? 12 : 6), r1 = R - 1;
      g.beginPath(); g.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); g.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); g.stroke();
      if (v % lab === 0) {
        g.fillStyle = red ? rgba(tok['tc-red'], 0.9) : rgba(tok['tc-ink'], 0.72);
        g.fillText(String(v), Math.cos(an) * (R - 24), Math.sin(an) * (R - 24) + 0.5);
      }
    }
    // קשת הסל"ד הפנימית (מסלול)
    g.lineCap = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(255,255,255,.06)';
    g.beginPath(); g.arc(0, 0, R - 40, A0 + SWEEP * 0.14, A0 + SWEEP * 0.86); g.stroke();
    // תאי הניטרו (מסלול)
    g.lineCap = 'butt';
    g.lineWidth = 7;
    g.strokeStyle = rgba(tok['tc-blue'], 0.14);
    const segA = (N0 - N1) / NSEG, gap = 0.035;
    for (let i = 0; i < NSEG; i++) { const a = N0 - i * segA; g.beginPath(); g.arc(0, 0, R + 6, a - gap, a - segA + gap, true); g.stroke(); }
    return L.c;
  }

  function draw(S) {
    const key = Math.round(S.kmhS * 3) + ':' + Math.round(S.rpm / 60) + ':' + Math.round(S.nitro * 50) + ':' + S.nitroOn + ':' + S.vmax;
    if (key === last) return;
    last = key;
    const sk = S.vmax + ':' + (U.fontKey || 0);
    if (!stat || statKey !== sk) { stat = buildStatic(S.vmax); statKey = sk; grad = null; }
    const g = sp.g, vmax = S.vmax;
    g.clearRect(0, 0, SP, SP);
    g.drawImage(stat, 0, 0, SP, SP);
    g.save();
    g.translate(c, c);
    const f = clamp(S.kmhS / vmax, 0, 1);
    const ae = A0 + SWEEP * f;
    if (f > 0.002) {
      // הקשת: טורקיז → כחול → זהב, עם הילה זולה (קו רחב ושקוף — בלי shadowBlur)
      // המעבר נבנה פעם אחת (במערכת הצירים של המרכז — אותה בכל ציור)
      if (!grad) {
        grad = g.createConicGradient(A0, 0, 0);
        grad.addColorStop(0, turq);
        grad.addColorStop(0.4, tok['tc-blue']);
        grad.addColorStop(0.68, tok['tc-gold']);
        grad.addColorStop(0.75, tok['tc-red']);
      }
      const gr = grad;
      g.lineCap = 'butt';
      g.strokeStyle = rgba(tok['tc-blue'], 0.16);
      g.lineWidth = 16;
      g.beginPath(); g.arc(0, 0, R + 6, A0, ae); g.stroke();
      g.strokeStyle = gr;
      g.lineWidth = 8;
      g.beginPath(); g.arc(0, 0, R + 6, A0, ae); g.stroke();
    }
    // המחוג: להב קצר מהשנתות אל מעבר לקשת, עם הילה
    const cx = Math.cos(ae), sy = Math.sin(ae);
    const nx = -sy, ny = cx; // ניצב
    const r0 = R - 30, r1 = R + 12;
    g.fillStyle = rgba(tok['tc-gold'], 0.22);
    g.beginPath();
    g.moveTo(cx * r0 + nx * 5, sy * r0 + ny * 5); g.lineTo(cx * r1 + nx * 2.5, sy * r1 + ny * 2.5);
    g.lineTo(cx * r1 - nx * 2.5, sy * r1 - ny * 2.5); g.lineTo(cx * r0 - nx * 5, sy * r0 - ny * 5); g.closePath(); g.fill();
    g.fillStyle = tok['tc-ink'];
    g.beginPath();
    g.moveTo(cx * r0 + nx * 1.6, sy * r0 + ny * 1.6); g.lineTo(cx * r1 + nx * 1.1, sy * r1 + ny * 1.1);
    g.lineTo(cx * r1 - nx * 1.1, sy * r1 - ny * 1.1); g.lineTo(cx * r0 - nx * 1.6, sy * r0 - ny * 1.6); g.closePath(); g.fill();
    // סל"ד
    const rf = clamp((S.rpm - 700) / 6300, 0, 1);
    if (rf > 0.01) {
      g.lineCap = 'round';
      g.lineWidth = 3;
      g.strokeStyle = rf > 0.86 ? tok['tc-red'] : rgba(tok['tc-ink'], 0.55);
      g.beginPath(); g.arc(0, 0, R - 40, A0 + SWEEP * 0.14, A0 + SWEEP * (0.14 + 0.72 * rf)); g.stroke();
    }
    // ניטרו: תאים מלאים (והחלקי — לפי השבר)
    const nv = clamp(S.nitro, 0, 1) * NSEG;
    if (nv > 0.02) {
      const segA = (N0 - N1) / NSEG, gap = 0.035;
      g.lineCap = 'butt';
      for (let i = 0; i < NSEG && i < nv; i++) {
        const part = Math.min(1, nv - i);
        const a = N0 - i * segA - gap, b = a - (segA - gap * 2) * part;
        g.lineWidth = S.nitroOn ? 13 : 11;
        g.strokeStyle = rgba(tok['tc-blue'], S.nitroOn ? 0.35 : 0.18);
        g.beginPath(); g.arc(0, 0, R + 6, a, b, true); g.stroke();
        g.lineWidth = 7;
        g.strokeStyle = S.nitroOn ? tok['tc-ink'] : tok['tc-blue'];
        g.beginPath(); g.arc(0, 0, R + 6, a, b, true); g.stroke();
      }
    }
    g.restore();
  }

  let txtSpeed = null, txtUnit = null, txtGear = null, nitroCls = null;
  // DOM — מ-hud.frame בקצב של 10 בשנייה, רק כשהטקסט השתנה
  function dom(S, mph) {
    const sv = String(Math.round(mph ? S.kmhS * 0.6214 : S.kmhS));
    if (sv !== txtSpeed) { txtSpeed = sv; speedEl.textContent = sv; }
    const ut = mph ? 'מייל/ש' : 'קמ"ש';
    if (ut !== txtUnit) { txtUnit = ut; unitEl.textContent = ut; }
    const gt = String(S.gear);
    if (gt !== txtGear) {
      txtGear = gt;
      gearEl.textContent = gt;
      gearEl.className = 'gear' + (gt === 'R' ? ' r' : gt === 'N' ? ' n' : '');
      gearEl.style.display = nlab.style.display = gt ? '' : 'none';
    }
    const nc = S.nitroOn ? 'on' : S.nitro > 0.02 ? 'ready' : 'empty';
    if (nc !== nitroCls) { nitroCls = nc; nlab.className = 'nlab ' + nc; }
  }

  return { el, draw, dom, fuel, speedEl, invalidate() { stat = null; last = ''; } };
}
