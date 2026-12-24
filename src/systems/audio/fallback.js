// קול ורדיו — גרסת הגיבוי: שקט. הרדיו מחליף תחנות (R) ומדווח עליהן, ודיבור (say) "נמשך" לפי אורך הטקסט
// ומסתיים באירוע — כך שמשימות וכתוביות עובדות גם בלי צליל. החוזה המלא: PLAN.md, סעיף 12.11.
// 8 התחנות (data/radio/stations.json — r8); "שמחה" של המלחין היא רק גיבוי, לא תחנה
export const STATIONS = [
  { id: 'kol_turbo', name: 'קול טורבו' },
  { id: 'classic', name: 'קלאסי' },
  { id: 'calm', name: 'רוגע' },
  { id: 'choir', name: 'פרחי שמיים' },
  { id: 'lollie', name: 'רדיו לולי' },
  { id: 'kids', name: 'שירים שילדים אוהבים' },
  { id: 'english', name: 'אנגלית' },
  { id: 'electronic', name: 'אלקטרוני' },
];

export default function createAudioFallback() {
  let ctx = null;
  let station = 'kol_turbo', head = false;
  let nextVoice = 1;
  const voices = []; // { id, who, left }

  const setStation = (id) => {
    if (id !== 'off' && !STATIONS.some((s) => s.id === id)) return false;
    if (id === station) return true;
    station = id;
    ctx.settings.set('radioStation', id);
    ctx.emit('radio:station', { id, name: id === 'off' ? 'כבוי' : STATIONS.find((s) => s.id === id).name });
    return true;
  };

  const inCar = () => { const p = ctx.api('player'); return !!(p.mode && p.mode() === 'drive'); };
  const tell = () => { const by = api.listening(); ctx.emit('radio:listening', { on: !!by, by, headphones: head }); };

  const api = {
    play: () => null, // play(soundId, {x,y,z, volume, loop}) → handle
    stop: () => {},
    engine: () => {}, // engine(vid, {rpm, load, gear})
    unlock: () => {},
    stations: () => STATIONS.slice(),
    station: () => station,
    setStation,
    nextStation() {
      const ids = STATIONS.map((s) => s.id).concat('off');
      return setStation(ids[(ids.indexOf(station) + 1) % ids.length]);
    },
    // אוזניות (מכונה 92): אותו חוזה כמו במערכת המלאה — בגיבוי אין צליל, רק המצב והאירוע
    headphones(on) { if (on !== undefined && !!on !== head) { head = !!on; tell(); } return head; },
    listening: () => (inCar() ? 'car' : head ? 'headphones' : null),
    pick(id) { const ok = setStation(id); if (ok && !inCar()) api.headphones(id !== 'off'); return ok; },
    nowPlaying: () => (station === 'off' ? null : { station, title: '' }),
    ticker(text) { ctx.emit('radio:ticker', { text, station }); },
    say(who, text, opts = {}) {
      const id = 'vo' + nextVoice++;
      const dur = opts.duration || 0.9 + String(text || '').length * 0.06;
      voices.push({ id, who, left: dur });
      ctx.emit('audio:voice-start', { id, who, text: text || '', lineId: opts.lineId || null, duration: dur, recorded: false });
      return id;
    },
    speaking: () => voices.length > 0,
    stopVoice(id) {
      const i = voices.findIndex((v) => v.id === id);
      if (i < 0) return;
      const v = voices.splice(i, 1)[0];
      ctx.emit('audio:voice-end', { id: v.id, who: v.who });
    },
    // גיבוי — בלי קול אמיתי: אין הקשר שמע, שום שורה מוקלטת לא "מוכנה"
    ctxState: () => 'none',
    preload: () => Promise.resolve(),
    lineReady: () => false,
    line: () => ({ ready: false, duration: 0 }),
    // תחנות היוטיוב ("פרחי שמיים", "רדיו לולי") — רק במערכת המלאה; בגיבוי אין אותן
    choir: () => null,
    choirSkip: () => false,
    choirDock: () => false,
  };

  return {
    id: 'audio',
    needs: ['core'],
    async init(c) {
      ctx = c;
      const s = ctx.settings.get('radioStation');
      if (s && (s === 'off' || STATIONS.some((x) => x.id === s))) station = s;
    },
    update(dt) {
      if (ctx.input.pressed('radio') && (head || inCar())) api.nextStation();
      for (let i = voices.length - 1; i >= 0; i--) {
        voices[i].left -= dt;
        if (voices[i].left <= 0) {
          const v = voices.splice(i, 1)[0];
          ctx.emit('audio:voice-end', { id: v.id, who: v.who });
        }
      }
    },
    save: () => ({}),
    load() {},
    snapshot: () => ({ station, speaking: voices.length }),
    api,
  };
}
