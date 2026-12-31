// אפליקציה: "המפה שלנו" (פרק 9) — המפה של אליקים ויוני כמו שהיא עכשיו, הציורים הפתוחים, והמקומות הקטנים שעוד לא נכנסו. הנתונים — missions.map9.
import './apps.css';
export default function create(K) {
  const { U, h, sec, btn, item } = K, M = () => U.api('missions', 'map9Info');
  function view() {
    const m = M(); if (!m || !m.on) return [K.empty('map', 'המפה עוד לא התחילה')];
    const c = document.createElement('canvas'); c.width = 620; c.height = Math.round(620 / m.aspect); m.map(c); Object.assign(c.style, { width: '100%', display: 'block', borderRadius: '10px' });
    const out = [h('div', { class: 'ph-card' }, c), h('div', { class: 'ph-card', text: `${m.done} מתוך ${m.total} ציורים של המייסד · ${m.small} מתוך ${m.smallTotal} ציורים קטנים` })];
    if (m.open.length > 1) out.push(btn('הדף של המייסד: לבחור ציור', () => { K.close(); setTimeout(() => { if (!U.api('missions', 'map9Choose')) U.toast('אפשר לבחור ציור אחרי שהמשימה תסתיים', { kind: 'info', icon: 'map' }); }, 350); }, 'primary', 'map'));
    if (m.left.length) { out.push(sec('עוד לא במפה')); for (const q of m.left) out.push(item('map9_' + q.id, K.iconEl('pin', 26, K.tok['tc-gold']), q.name, 'מגיעים ברגל, ויוני מצייר', null, () => { U.setGps({ x: q.x, z: q.z }, { user: true, label: q.name }); U.toast('ה-GPS מכוון אל ' + q.name, { kind: 'info', icon: 'nav' }); })); }
    return out;
  }
  return { views: { map9: view }, onEvent(type) { const v = K.view(); if (K.isOpen() && v && v.app === 'map9' && (type === 'map9:drawn' || type === 'mission:completed')) K.refresh(); } };
}
