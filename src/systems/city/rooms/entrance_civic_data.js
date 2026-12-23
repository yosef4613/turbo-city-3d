// הכניסות מבחוץ של המבנים הציבוריים — נתונים בלבד (הבנייה: entrance_civic.js). במטרים.
// room — שם הפנים (rooms/<room>.place.js); w, h — הפתח; depth — כמה הפורטל בולט מהחזית; jamb — רוחב המשקוף; head — גובה הקורה; shift — הזזה לאורך החזית.
// המדרכה צרה בכל הרחובות האלה (3–4 מ' עד הכביש), לכן הפורטל בולט עד 1.3 מ' והגגון עד 2.4.
const WARM = '#FFE9C4';
export const PLACES = [
  {
    id: 'radio_station', room: 'radio', poi: 'radio_station', name: 'קול טורבו', w: 2.8, h: 2.9, depth: 1.2, jamb: 0.3, head: 0.95,
    style: { canopy: [7.2, 2.3, 0.22], side: 2.6, colors: { inside: '#E9D9BD', glow: WARM, step: '#6B7178', jamb: '#12293A', trim: '#2A3B48', canopy: '#12293A', accent: '#62C8F4', glass: '#BFD3E0', leaf: '#1B2C38', leaf2: '#1B2C38', handle: '#E3E7EA' } },
    sign: { text: 'קול טורבו', sub: '101.7 · בואו להגיד שלום', w: 4.4, h: 1.1, y: 4.09, out: 2.26, // עומד על קצה הגגון, שלא יוסתר
      bg: '#0A141D', fg: '#FFE08A', fg2: '#9FD9F5', line: '#62C8F4' },
  },
  {
    // באמצע החזית, במפתח הרחב שבין העמודים (landmarks.js · hallCols)
    id: 'city_hall', room: 'cityhall', poi: 'city_hall', name: 'העירייה', w: 2.6, h: 3.5, depth: 1.0, jamb: 0.5, head: 0.8,
    style: { stone: true, base: true, pediment: 1.05, swing: true, leaf: 'wood', colors: { inside: '#EAD9B8', glow: WARM, step: '#E6D3B3', jamb: '#F4F1EA', trim: '#C9B78F', canopy: '#F4F1EA', accent: '#C9A24A', glass: '#CFE0E8', leaf: '#5B3A22', leaf2: '#6E4A2C', handle: '#D8B24A' } },
    sign: { text: 'עיריית טורבו סיטי', sub: 'ברוכים הבאים', w: 3.1, h: 0.68, y: 3.55, out: 1.02, bg: '#F4F1EA', fg: '#7A5A2A' },
  },
  {
    id: 'archive', room: 'archive', poi: 'archive', name: 'ארכיון העירייה', w: 2.2, h: 2.7, depth: 0.9, jamb: 0.5, head: 0.62,
    style: { stone: true, base: true, arch: 0.62, lanterns: true, swing: true, leaf: 'wood', colors: { inside: '#D9C196', glow: '#FFDFA6', step: '#B9AC92', jamb: '#CDBB97', trim: '#4A3A26', canopy: '#CDBB97', accent: '#8C6A34', glass: '#D9D2B8', leaf: '#4E321C', leaf2: '#63422A', handle: '#C79A3E' } },
    sign: { text: 'ארכיון העירייה', w: 2.6, h: 0.5, y: 2.76, out: 0.92, bg: '#3B2C1A', fg: '#F1D9A2' },
  },
  {
    // בחזית המבואה הקיימת של הכיפה (skytower/extras.js, safe('dome')): קיר אבן 14 מ' וזכוכית 8 מ', והשביל הקיים מהמדרכה
    id: 'science_museum', room: 'museum', poi: 'science_museum', lm: 'dome', name: 'מוזיאון המדע', at: [2700, 1530.35], out: [0, -1], w: 3.6, h: 3.0, depth: 1.3, jamb: 0.4, head: 0.95,
    style: { canopy: [6.8, 2.6, 0.24], gears: [[-5.5, 2.5, 1.15, 14], [5.5, 2.5, 1.15, 14], [5.5, 4.35, 0.62, 8]], colors: { inside: '#DCEBF2', glow: '#EAF6FF', step: '#CFC8B8', jamb: '#1F6E8C', trim: '#28424F', canopy: '#1F6E8C', accent: '#F5B700', glass: '#BFE0EC', leaf: '#28424F', leaf2: '#28424F', handle: '#F5B700' } },
    sign: { text: 'כאן מותר לגעת', w: 4.0, h: 0.8, y: 3.06, out: 1.32, bg: '#0E3A4C', fg: '#FFD98A', line: '#F5B700' },
    path: { len: 46, w: 6.6, paved: true }, // הריצוף כבר קיים; רק עמודוני האור
    solid: [-7, 7, -5.5, 0], // המבואה הקיימת בלי התנגשות: עד עכשיו הלכו דרך הקיר שלה
  },
  {
    // מתחת לחופה הקיימת (skytower/expo.js), במרכז הרחבה
    id: 'stadium', room: 'expo', poi: 'stadium', name: 'היכל התערוכות', at: [3239.6, 3385], out: [1, 0], w: 6.4, h: 4.2, depth: 1.8, jamb: 0.7, head: 1.6,
    style: { side: 7.5, colors: { inside: '#E6EEF3', glow: '#F3F8FF', step: '#BFB6A6', jamb: '#0B1E2D', trim: '#31424F', canopy: '#0B1E2D', accent: '#F5B700', glass: '#BFD3E0', leaf: '#22333F', leaf2: '#22333F', handle: '#F5B700' } },
    sign: { text: 'היכל התערוכות', sub: 'הכניסה · רכבים, מנועים ודוכנים', w: 10.4, h: 1.97, y: 4.28, out: 1.86, bg: '#0B1E2D', fg: '#FFE6A6', fg2: '#CFE3EE', line: '#62C8F4' },
  },
];
