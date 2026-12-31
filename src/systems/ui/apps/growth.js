// אפליקציה: "טורבו גדל" (growth) — מוסך טורבו גדל לאורך המשחק (docs/v2/GARAGE_GROWTH_PLAN.md).
// למעלה: מדד "טורבו מול מגה" (שני פסים). אחר כך: השלב הנוכחי, אתר בנייה (אם יש — כמה שעות נשארו), השלב הבא עם המחיר, התנאים
// (משימה בסיפור, דרגת הצוות, עבודות, כסף) וכפתור "השקע" (growth.invest). בסוף — כל חמשת השלבים: תאים, שטח, גובה, והסטטוס.
// כפתור "נווט" למוסך / לסניף. ה-DOM נבנה רק באירוע (growth:* / money:changed / job:completed / mission:completed / clock:hour).
import './apps.css';
import { logoEl } from '../../../shared/turbo_mark.js';

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, empty, btn } = K;
  const info = () => U.api('growth', 'info');
  const stages = () => U.api('growth', 'stages') || [];
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'growth'; };
  const row = (label, value, ok) => h('div', { class: 'gr-row' + (ok === false ? ' bad' : ok ? ' ok' : '') }, h('span', { text: label }), h('b', {}, value));
  const css = (el, o) => { Object.assign(el.style, o); return el; };

  function bar(label, v, max, color) {
    const fill = css(h('i', {}), { display: 'block', height: '100%', width: Math.max(3, Math.min(100, (v / max) * 100)) + '%', background: color, borderRadius: '6px' });
    return h('div', { class: 'gr-ln' },
      css(h('div', {}, h('span', { text: label }), h('b', { dir: 'ltr', text: String(v) })), { display: 'flex', justifyContent: 'space-between', fontSize: 'max(13px, var(--tc-min))', marginBottom: '3px' }),
      css(h('div', {}, fill), { height: '12px', background: 'rgba(255,255,255,.08)', borderRadius: '6px', overflow: 'hidden' }));
  }

  function invest(n) {
    const r = U.api('growth', 'invest', n);
    if (r && r.ok) U.toast(r.building ? 'ההשקעה עברה — הבנייה התחילה!' : 'השלב החדש נפתח!', { kind: 'ok', icon: 'garage' });
    else U.toast((r && r.reasons && r.reasons[0]) || 'אי אפשר להשקיע עכשיו', { kind: 'warn', icon: 'lock' });
    K.refresh();
  }
  function nav(id, label) {
    const p = U.poi(id);
    if (!p) { U.toast('המיקום לא ידוע', { kind: 'warn' }); return; }
    U.setGps({ x: p.x, z: p.z }, { user: true, label });
    U.toast('ה-GPS מכוון אל ' + label, { kind: 'info', icon: 'nav' });
  }

  function view() {
    const I = info();
    if (!I || I.fallback) return [empty('garage', 'טורבו גדל לא זמין כרגע')];
    const out = [];
    const ix = I.index || { turbo: 0, mega: 100 };
    const max = Math.max(ix.turbo, ix.mega, 130);
    const head = h('div', { class: 'ph-card gr-vs' }, css(logoEl('full', 176, 114), { margin: '0 auto 8px' }),
      css(h('div', { text: ix.passed ? 'צוות טורבו גדול יותר ממגה־מוטורס!' : 'טורבו מול מגה־מוטורס' }), { fontWeight: '800', marginBottom: '8px', color: ix.passed ? tok['tc-gold'] : tok['tc-ink'] }),
      bar('צוות טורבו', ix.turbo, max, tok['tc-gold']),
      bar('מגה־מוטורס', ix.mega, max, '#c8312b'));
    out.push(head);
    const cur = I.cur;
    if (cur) {
      out.push(sec('השלב שלך'));
      out.push(h('div', { class: 'ph-card' },
        css(h('div', { text: `שלב ${cur.id} מתוך 5 · ${cur.name}` }), { fontWeight: '800', marginBottom: '4px' }),
        css(h('div', { text: cur.desc }), { fontSize: 'max(13px, var(--tc-min))', opacity: '.85', marginBottom: '8px' }),
        row('תאים פעילים', String(cur.totalBays || '')), row('הכנסה מהמוסך', cur.income ? fmtMoney(cur.income) + ' לשעה' : '—'),
        row('תוספת לשכר העבודות', cur.jobBonus ? Math.round(cur.jobBonus * 100) + '%' : '—'),
        h('div', { class: 'gr-acts' }, btn('נווט למוסך', () => nav('garage_turbo', 'המוסך של טורבו'), '', 'nav'), I.stage >= 3 ? btn('נווט לסניף', () => nav('turbo_branch', 'תחנת החילוץ'), '', 'nav') : null)));
    }
    if (I.build) {
      out.push(sec('בבנייה עכשיו'));
      out.push(h('div', { class: 'ph-card' }, css(h('div', { text: I.build.name }), { fontWeight: '800' }), row('נשארו', I.build.hoursLeft == null ? '?' : I.build.hoursLeft <= 1 ? 'פחות משעת משחק' : I.build.hoursLeft === 2 ? 'שעתיים משחק' : I.build.hoursLeft + ' שעות משחק'),
        css(h('div', { text: I.build.id === 4 ? 'המוסך יעבור למתחם כשהבנייה תיגמר (ואחרי שהמשימה הפעילה תסתיים).' : 'אפשר להמשיך לעבוד — הבנייה ממשיכה לבד.' }), { fontSize: 'max(12px, var(--tc-min))', opacity: '.8', marginTop: '6px' })));
    }
    const nx = I.next;
    if (nx && !I.build) {
      out.push(sec('השלב הבא'));
      const reasons = nx.reasons || [];
      out.push(h('div', { class: 'ph-card' },
        css(h('div', { text: `שלב ${nx.id} · ${nx.name}` }), { fontWeight: '800', marginBottom: '4px' }),
        css(h('div', { text: nx.desc }), { fontSize: 'max(13px, var(--tc-min))', opacity: '.85', marginBottom: '8px' }),
        row('מחיר', fmtMoney(nx.price), I.money >= nx.price),
        row('נפתח אחרי', nx.afterTitle || nx.after, !reasons.some((r) => r.startsWith('נפתח אחרי'))),
        row('דרגת הצוות', nx.rankName + ` (שלך: ${I.rankName})`, I.rank >= nx.rank),
        nx.jobs ? row('עבודות צוות', num(`${I.jobs} / ${nx.jobs}`), I.jobs >= nx.jobs) : null,
        row('תאים אחרי השלב', String(nx.totalBays || '')),
        h('div', { class: 'gr-acts' }, btn(nx.can ? `השקע ${fmtMoney(nx.price)}` : 'עוד לא', () => invest(nx.id), nx.can ? 'primary' : 'ghost', nx.can ? 'garage' : 'lock'))));
    } else if (!nx && I.stage >= 5) out.push(h('div', { class: 'ph-card' }, h('b', { text: 'מטה צוות טורבו — הגדול בעיר. כל הכבוד!' })));
    out.push(sec('כל השלבים'));
    for (const s of stages()) {
      const st = s.owned ? 'פתוח ✓' : s.building ? 'בבנייה' : s.can ? 'אפשר להשקיע' : 'נעול';
      out.push(K.item('gr-' + s.id, iconEl(s.owned ? 'check' : s.building ? 'clock' : 'lock', 22, s.owned ? tok['tc-gold'] : tok['tc-mut']), `${s.id}. ${s.name}`, `${s.totalBays} תאים · ${s.area} מ"ר · ${s.height} מ׳ · ${st}`, null, () => {}));
    }
    return out;
  }

  return {
    views: { growth: view },
    onEvent(type) {
      if (!onView()) return;
      if (type.startsWith('growth:') || type === 'money:changed' || type === 'job:completed' || type === 'mission:completed' || type === 'clock:hour') K.refresh();
    },
  };
}
