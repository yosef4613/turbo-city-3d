// הגיבוי של מערכת הדמויות: בלי תלת־ממד. אותו api — מחזיר ערכים ריקים, ו-converse מציג את השורות
// (כתוביות + קול) אחת אחרי השנייה לפי טיימר בצעדי הסימולציה. אותם אירועים: npc:converse-start / npc:line / npc:converse-end.
import { lineDuration } from './converse.js';

export default function createFallback() {
  let ctx = null;
  let cur = null;
  const names = new Map();
  const nameOf = (c) => names.get(c) || c;
  function end(cancelled) {
    const c = cur;
    if (!c) return;
    cur = null;
    if (c.voice) ctx.api('audio').stopVoice(c.voice);
    c.handle.done = true;
    ctx.emit('npc:converse-end', { id: c.id, cancelled: !!cancelled, lines: c.lines.length });
  }
  function next() {
    cur.i++;
    if (cur.voice) { ctx.api('audio').stopVoice(cur.voice); cur.voice = null; }
    if (cur.i >= cur.lines.length) { end(false); return; }
    const l = cur.lines[cur.i];
    const who = l.char || cur.id;
    cur.t = 0; cur.dur = lineDuration(l);
    cur.voice = ctx.api('audio').say(who, l.text, { lineId: l.id || undefined }) || null;
    ctx.api('ui').subtitle(nameOf(who), l.text, Math.round(cur.dur * 1000) + 300);
    ctx.emit('npc:line', { id: cur.id, index: cur.i, char: who, lineId: l.id || null });
  }
  const api = {
    spawn: () => false,
    despawn: () => false,
    scene: () => false,
    talk: () => false,
    lookAt: () => false,
    walkTo: () => false,
    wave: () => false,
    gesture: () => false,
    hold: () => false,
    follow: () => false,
    board: () => null,
    alight: () => false,
    riding: () => null,
    unride: () => false,
    seats: () => [],
    point: () => false,
    companion: () => null,
    lookOf: () => null,
    stage: () => null,
    converse(id, lines) {
      if (cur) end(true);
      if (id === null || id === undefined) return null;
      const list = (Array.isArray(lines) ? lines : []).filter((l) => l && typeof l.text === 'string' && l.text.length);
      const handle = { id, done: false, cancelled: false };
      cur = { id, lines: list, i: -1, t: 0, dur: 0, voice: null, handle };
      ctx.emit('npc:converse-start', { id, lines: list.length });
      next();
      return handle;
    },
    conversing: () => (cur ? cur.id : null),
    list: () => [],
    get: () => null,
  };
  return {
    id: 'npc',
    needs: ['player', 'audio', 'ui'],
    // בלי המתנה — הגיבוי עובד מיד; השמות נטענים ברקע
    init(c) {
      ctx = c;
      Promise.resolve(ctx.data.json('story/characters.json')).then((ch) => {
        for (const x of (ch && ch.characters) || []) names.set(x.id, x.short || x.name || x.id);
      }, () => { /* בלי שמות — המזהה */ });
    },
    update(dt) {
      if (!cur) return;
      cur.t += dt;
      if (cur.t >= cur.dur - 1e-9) next();
    },
    save() { return {}; },
    load() {},
    snapshot() { return { conversing: cur ? cur.id : null, line: cur ? cur.i : -1, fallback: true }; },
    dispose() { if (cur) end(true); },
    api,
  };
}
