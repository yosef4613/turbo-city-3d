// אפיק האירועים של המשחק (mitt) — הדרך היחידה (יחד עם api) שבה מערכות מדברות.
// שם אירוע: '<מערכת>:<מה קרה>' (למשל 'vehicle:spawned'). המטען — אובייקט פשוט שאפשר לשמור ב-JSON.
// מאזין שזורק שגיאה לא מפיל את השולח: השגיאה נרשמת ומדווחת ל-onListenerError (הליבה מעבירה את המערכת לגיבוי).
import mitt from 'mitt';

export function createBus({ onListenerError, historySize = 300 } = {}) {
  const m = mitt();
  const wrapped = new Map(); // type -> Map(fn -> wrapper)
  const history = [];
  let seq = 0;

  function on(type, fn, owner) {
    const w = (payload) => {
      try {
        fn(payload);
      } catch (err) {
        if (onListenerError) onListenerError(owner, type, err);
        else console.warn('[bus]', type, err);
      }
    };
    if (!wrapped.has(type)) wrapped.set(type, new Map());
    wrapped.get(type).set(fn, w);
    m.on(type, w);
    return () => off(type, fn);
  }

  function off(type, fn) {
    const t = wrapped.get(type);
    const w = t && t.get(fn);
    if (w) {
      m.off(type, w);
      t.delete(fn);
    }
  }

  function emit(type, payload = {}) {
    history.push({ seq: ++seq, type, payload });
    if (history.length > historySize) history.shift();
    m.emit(type, payload);
  }

  // מסיר את כל המאזינים של בעלים אחד (כשמערכת עוברת לגיבוי)
  function offOwner(ownerFns) {
    for (const [type, fn] of ownerFns) off(type, fn);
  }

  return { on, off, emit, offOwner, history: (n = 50) => history.slice(-n) };
}
