// הניסוח של כרטיס ההוראות לפני משימה: מתקציר העובדות של missions.brief() → שורות קצרות בעברית.
// "מה עושים" — הטקסט מנתוני המשימה (summary ב-data/story/missions_ch*.json). איפה שאין (משימות צד) — משפט קצר לפי הסוג,
// ואחריו המטרה של השלב הראשון (hint / objective מהנתונים).
import { briefKeys } from './keys.js';

const nf = (n) => new Intl.NumberFormat('he-IL').format(n);
const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// שמות הפתיחות (reward.unlock) — כמו ב-SCHEMA ("unlock")
export const UNLOCK_NAMES = {
  phone_app: 'אפליקציית הצוות', garage: 'המוסך של טורבו', garage_save: 'השמירה במוסך', garage_upgrades: 'השדרוגים במוסך',
  'jobs:delivery': 'עבודות משלוחים', 'jobs:taxi': 'עבודות מונית', 'jobs:tow': 'עבודות גרירה', 'jobs:ambulance': 'עבודות אמבולנס', 'jobs:ground': 'שירותי קרקע בשדה התעופה', 'jobs:air': 'עבודות אוויר', 'jobs:port': 'משמרות בנמל', 'jobs:loco': 'הקטר של רכבת הנמל',
  'jobs:races': 'המירוצים של שוקי', 'jobs:photo': 'צילומים למרדכי', journal_pages: 'דפי היומן של "הנשר"', stunts: 'הקפיצות בעיר',
  'vehicle:tow_truck': 'הגרר', 'vehicle:boat_motor': 'הסירה "הדולפין"', 'vehicle:race_car': 'מכונית המירוץ', 'vehicle:classic_eagle': 'המכונית "הנשר"',
  'poi:marina_pier': 'המזח במרינה', lighthouse_on: 'המגדלור', free_roam_after_story: 'כל העיר — אחרי הסיפור',
};

const KIND_LABEL = { story: 'משימת סיפור', job: 'עבודה', race: 'מירוץ', photo: 'צילום למרדכי', custom: 'משימה' };
const JOB_WHAT = {
  delivery: 'משלוח: אוספים חבילה ומביאים אותה ליעד בזמן.',
  taxi: 'מונית: אוספים נוסע ומסיעים אותו ליעד.',
  tow: 'גרירה: מגיעים לרכב התקוע וגוררים אותו.',
  ambulance: 'אמבולנס: אוספים מטופלים ומביאים אותם לבית החולים — מהר ובזהירות.',
  ground: 'שירותי קרקע: בשדה התעופה — מתדלקים מטוס, פורקים מזוודות לעגלות או דוחפים מטוס לאחור עם הגורר.',
  port: 'משמרת בנמל: יעקב, מנהל המשמרת, מחכה בשער — הובלת מכולה אל העיר, ספירה, מלגזה או מנוף, לפי הדרגה.',
};

export function kindLabel(b) {
  if (b.kind === 'story') return 'פרק ' + (b.chapter || 1) + ' · ' + KIND_LABEL.story;
  return KIND_LABEL[b.kind] || KIND_LABEL.custom;
}

/** "מה עושים": הסיכום מהנתונים, או משפט לפי הסוג + המטרה הראשונה */
export function whatText(b) {
  if (b.summary) return b.summary;
  const first = (b.steps || []).find((s) => s.objective && s.type !== 'talk');
  const obj = first ? first.objective : '';
  let lead = '';
  if (b.kind === 'race') {
    const r = (b.steps || []).find((s) => s.type === 'race');
    lead = r && r.clock ? 'הקפה אחת לבד, נגד השעון. עוברים בכל השערים וחוזרים לקו הזינוק.' : r && r.drift ? `דריפט — לצבור ${r.drift.toLocaleString('he-IL')} נקודות בהחלקות בתוך האזור.` : r && r.solo ? 'סיבוב לבד — לעבור בכל הנקודות עד הסוף.' : r && r.laps > 1 ? `מירוץ של ${r.laps} הקפות — להגיע ראשון לקו הסיום.` : 'מירוץ — להגיע ראשון לקו הסיום.';
  } else if (b.kind === 'photo') lead = 'מרדכי צריך תמונה: נוסעים למקום ומצלמים (F).';
  else if (b.kind === 'job') lead = JOB_WHAT[b.job] || '';
  if (lead && obj && !(first && first.clock) && !lead.includes(obj)) return lead + ' ' + obj;
  return lead || obj || 'עקוב אחרי המטרה שלמעלה וה-GPS.';
}

export function whereText(b) {
  const p = (b.places || []).filter(Boolean);
  if (!p.length) return b.startPlace || 'לפי ה-GPS';
  if (p.length === 1) return p[0];
  return p[0] + ' ← ' + p[p.length - 1];
}

export function timeText(b) {
  const st = b.steps || [];
  if (b.time) return b.time;
  if (b.timeSec > 0) return mmss(b.timeSec) + ' דקות — הזמן רץ';
  const race = st.find((s) => s.type === 'race');
  if (race) return race.clock ? 'זהב — עד 1:45 · כסף — עד 2:10' : race.mustWin ? 'מירוץ — צריך לנצח' : 'מירוץ — כמה שיותר מהר';
  if (st.slice(0, 2).some((s) => s.type === 'chase')) // מרדף שמגיע באמצע הוא הפתעה (m24) — הכרטיס לא מגלה אותו
    return 'בלי שעון — עד שמסיימים את המרדף';
  return 'בלי הגבלת זמן';
}

export function vehicleText(b) {
  const v = (b.vehicles || []).slice(0, 2);
  if (v.length) return v.join(' · ') + (b.onFoot ? ' (וחלק ברגל)' : '');
  if (b.boat) return 'סירה';
  if (b.job === 'port') return 'הרכב של הנמל — הוא מחכה לך'; // משאית, מלגזה או מנוף, לפי המשמרת; ספירה היא ברגל, ואז כתוב זה למטה
  if (b.driving) return b.onFoot ? 'כל רכב (וחלק ברגל)' : 'כל רכב';
  if (b.onFoot) return 'ברגל';
  return 'כל רכב, או ברגל';
}

export function rewardText(b) {
  const parts = [];
  if (b.reward && b.reward.money) parts.push('₪' + nf(b.reward.money));
  const un = ((b.reward && b.reward.unlock) || []).map((u) => UNLOCK_NAMES[u] || '').filter(Boolean);
  if (un.length) parts.push('נפתח: ' + un.join(', '));
  if (!parts.length) return b.kind === 'story' ? 'הסיפור ממשיך' : 'תשלום לפי הביצוע';
  return parts.join(' · ');
}

/** כל השדות של הכרטיס */
export function formatBrief(b) {
  return {
    id: b.id, title: b.title, label: kindLabel(b),
    rows: [
      ['what', 'מה עושים', whatText(b)],
      ['where', 'לאן', whereText(b)],
      ['time', 'כמה זמן', timeText(b)],
      ['vehicle', 'עם איזה רכב', vehicleText(b)],
      ['reward', 'מה מקבלים', rewardText(b)],
      ...(b.note ? [['note', 'שים לב', b.note]] : []), // הכלל של סוג המטען / בקשת הנוסע (jobs/delivery.js, jobs/taxi.js)
    ],
    keys: briefKeys(b),
  };
}

/** כשאין missions.brief (גרסת הגיבוי) — כרטיס מינימלי מהכותרת */
export function minimalBrief(id, title, objective) {
  return { id, title: title || id, kind: 'custom', chapter: 0, summary: '', steps: objective ? [{ type: 'drive_to', objective }] : [], places: [], timeSec: 0, vehicles: [], onFoot: false, driving: true, boat: false, reward: { money: 0, unlock: [] } };
}
