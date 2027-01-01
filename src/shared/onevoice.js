/** קול אחד בכל רגע: שורות מוקלטות של סצנה שמדלגים בה ב-F (חדרי הבריחה והעוזרים שלהם).
 *  בלי זה כל דילוג משאיר את ההקלטה הקודמת בתור, והקול מפגר אחרי הכתובית. call(api, method, ...args) */
export function oneVoice(call) {
  let id = null;
  const stop = (how = 'word') => { if (id) call('audio', 'stopVoice', id, how, 'skip'); id = null; };
  return {
    /** true — השורה מוקלטת ומתנגנת; הקודמת מסיימת משפט */
    say(who, text, lineId, o) { if (!lineId || !call('audio', 'recorded', lineId)) return false; stop('sentence'); id = call('audio', 'say', who, text, { ...o, lineId }) || null; return true; },
    stop,
    /** ההקלטה עוד לא נגמרה */
    on: () => !!id && !!call('audio', 'voiceAlive', id),
  };
}
