// מד הזמן של ביקורת הסיפור — נכנס רק לבנייה של story_build.sh (src/core/rec69.js), ועובד עם כל בוט.
// כל 12 צעדים: מצב; כל אירוע סיפור; בסוף כל משימה (ובכל 90 שנ' משחק) נשלח לשרת המקומי story_rec.mjs.
import DUR from './dur69.json';
if (typeof window !== 'undefined') { window.AudioContext = undefined; window.webkitAudioContext = undefined; globalThis.__DUR = DUR; }
const KEEP = /^(audio:voice-start|mission:(started|step|completed|failed|action|hint|missed)|ui:(phone-message|toast)|police:(wanted|busted|escaped)|growth:|home:|story:|npc:converse-(start|end))/;
export function installRec(api, loop) {
  const step0 = loop.step.bind(loop); let seq = 0, ticks = 0, since = 0, rows = [], ev = [], sentAt = 0;
  const send = (why) => { const body = JSON.stringify({ run: location.port, why, rows, ev }); rows = []; ev = []; sentAt = ticks; fetch('http://127.0.0.1:8969/', { method: 'POST', mode: 'no-cors', body }).catch(() => {}); };
  let hooked = false;
  const hook = () => { // הודעות טקסט וכתוביות בלי קול — לא נשלחות כאירועים
    const U = api.api('ui'); if (!U || !U.phoneMessage || !U.subtitle) return; hooked = true;
    const pm = U.phoneMessage, sb = U.subtitle;
    U.phoneMessage = (who, text, o = {}, ...r) => { if (o.app !== 'call') ev.push([ticks, 'msg', who, o.lineId || '', text]); return pm.call(U, who, text, o, ...r); };
    U.subtitle = (who, text, ...r) => { if (text) ev.push([ticks, 'sub', who, '', text]); return sb.call(U, who, text, ...r); };
  };
  const sample = () => {
    if (!hooked) try { hook(); } catch { hooked = true; }
    let done = '';
    for (const e of api.events(300)) if (e.seq > seq) { seq = e.seq; if (KEEP.test(e.type)) { const p = e.payload || {}; ev.push(e.type === 'audio:voice-start' ? [ticks, 'say', p.who, p.lineId, p.duration, p.text] : [ticks, e.type, JSON.stringify(p).slice(0, 220)]); if (/^mission:(completed|failed)/.test(e.type)) done = e.type; } }
    try {
      const M = api.api('missions'), P = api.api('player'), a = M.active(), vid = P.vehicle(), v = vid && api.api('vehicles').get(vid), q = P.position(), ac = P.action ? P.action() : null;
      rows.push([ticks, a ? a.id : '', a ? a.stepId : '', a ? a.type : '', a ? (a.phase || '') + (a.need ? '!' + a.need : '') : '', vid ? 1 : 0, v ? Math.round(Math.abs(v.speed || 0) * 3.6) : 0, ac ? 1 : 0, Math.round(q.x), Math.round(q.z), Math.round(((api.api('core').time() || {}).tod || 0) * 100) / 100]);
    } catch { /* עוד לא מוכן */ }
    if (done || ticks - sentAt > 5400) send(done || 'time');
  };
  loop.step = (n = 1, r = true) => { let left = n; do { const c = Math.min(left, 12 - since); step0(c, r && left - c <= 0); left -= c; ticks += c; since += c; if (since >= 12) { since = 0; sample(); } } while (left > 0); };
}
