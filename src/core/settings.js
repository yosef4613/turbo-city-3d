// הגדרות השחקן (נשמרות בנפרד מהמשחק השמור). שינוי → 'settings:changed' {key, value}.
export const DEFAULT_SETTINGS = {
  quality: 'auto', // auto | high | medium | low — render קובע לפיה צללים, postfx, מרחק ציור. auto — לפי הקצב (מתחיל בבינונית)
  volumeMaster: 0.8,
  volumeMusic: 0.6,
  volumeSfx: 0.8,
  volumeVoice: 0.9,
  radioStation: 'kol_turbo', // kol_turbo | classic | calm | choir | lollie | kids | english | electronic | off (data/radio/stations.json)
  mouseSensitivity: 1,
  invertY: false,
  showFps: false,
  speedUnit: 'kmh',
  minimapZoom: 1,
  mapStyle: 'color', // r8-map: המפה — 'color' (העיר מלמעלה, צבעונית) | 'dark' (הכהה, כמו עד 2.3)
  timeScale: 1, // דקות משחק לשנייה אמיתית
  interiorCam: 'behind', // r3-interior-cam: בתוך מבנים — 'behind' (רואים את יוסף, מצלמה מאחור) | 'first' (גוף ראשון). C מחליף
  crewChatter: true, // "הצוות מדבר": ריבי, שמואל ושוקי מתקשרים גם בין המשימות (missions/crew_chatter.js)
  flightMode: 'easy', // r5-fly: טיסה — 'easy' (ייצוב, נחיתה רכה) | 'real'. על הקרקע: F מחליף (vehicles/air)
  flights: 0, // כמה טיסות הסתיימו בנחיתה — ההדרכה על המסך מופיעה בשלוש הראשונות
  calendar: 'game', // r8-chagim: התאריך העברי — 'game' (מתקדם עם ימי המשחק, משבוע של חג לשבוע של חג) | 'real' (התאריך של היום)
  settingsVersion: 3,
};

// הגירה: עד גרסה 2 ברירת המחדל הייתה 'high' — ונשמרה עם כל שינוי הגדרה, כך שאי אפשר לדעת אם נבחרה במפורש.
// מי שנשאר על 'high' הישן עובר ל-'auto' (בחירה מפורשת אחרת — נשמרת).
function migrate(stored) {
  if (!stored || typeof stored !== 'object') return {};
  const s = { ...stored };
  if (!(s.settingsVersion >= 2)) {
    if (s.quality === 'high') s.quality = 'auto';
    s.settingsVersion = 2;
  }
  // גרסה 3 (סבב 6): בתפריט לא הייתה אפשרות "אוטומטית", כך שכל לחיצה על איכות נעלה איכות ידנית.
  // כולם חוזרים פעם אחת ל-'auto' (עכשיו יש כפתור "אוטומטית" בהגדרות).
  if (!(s.settingsVersion >= 3)) {
    s.quality = 'auto';
    s.settingsVersion = 3;
  }
  return s;
}

// ערכים "של ריצה" (סבב 6, r6-flow): עובדות על המחשב שהליבה קובעת אחרי שהמערכות עלו — לא נשמרים ולא נכנסים ל-all().
// gpuWeak — כרטיס מסך משולב/חלש (לפי הזיהוי של render; למשל Intel HD 620): ui מזהיר כשבוחרים ידנית medium/high.
// gpuName — שם הכרטיס כפי שהדפדפן מדווח.
export const RUNTIME_KEYS = ['gpuWeak', 'gpuName'];
export function createSettings(storage, bus) {
  const s = { ...DEFAULT_SETTINGS, ...migrate(storage.get('settings')) };
  const rt = Object.create(null);
  return {
    get: (k) => (k in rt ? rt[k] : s[k]),
    // רק הליבה קוראת לזה (main.js)
    setRuntime(k, v) { if (rt[k] === v) return; rt[k] = v; bus.emit('settings:changed', { key: k, value: v }); },
    all: () => ({ ...s }),
    set(k, v) {
      if (s[k] === v) return;
      s[k] = v;
      storage.set('settings', s);
      bus.emit('settings:changed', { key: k, value: v });
    },
    reset() {
      Object.assign(s, DEFAULT_SETTINGS);
      storage.set('settings', s);
      bus.emit('settings:changed', { key: '*', value: null });
    },
  };
}
