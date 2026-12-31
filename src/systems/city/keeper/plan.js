// "שומר האור" — התוכנית של המגדלור בלילה הזה: איפה כל קומה, ואיפה עומדים כשעולים ויורדים. בין חדר המכונה לחדר השעון נוספות שתי קומות.
export const CZ = -4.5; // מרכז החדרים (כמו ב-rooms/lighthouse.js)
export const TOWER = ['mech', 'quarters', 'charts', 'clock', 'lamp'];               // קומה בערכה 0–4
export const STOREY = { 2: 1, 3: 2, 4: 3, 5: 4 };                                   // מספר הקומה במשחק → קומה בערכה
export const YS = [0, 7.4, 14.7, 22, 28.4];
// up — איפה עומדים אחרי עלייה אל הקומה; down — אחרי ירידה אליה (ליד המדרגות שעולות)
export const ARRIVE = { mech: { down: { x: -1.15, z: -3.3, yaw: 0.2 } }, quarters: { up: { x: -1.2, z: -3.6, yaw: 0.2 }, down: { x: 1.1, z: -3.6, yaw: -0.2 } }, charts: { up: { x: -1.2, z: -3.6, yaw: 0.2 }, down: { x: 1.1, z: -3.6, yaw: -0.2 } }, clock: { up: { x: -1.35, z: -3.5, yaw: 0.25 }, down: { x: 1.1, z: -3.6, yaw: -0.2 } }, lamp: { up: { x: 0.85, z: -1.95, yaw: -0.3 } } };
export const NAMES = ['מערת הצדפים', 'האי', 'מגורי השומר', 'חדר המפות והרדיו', 'חדר השעון', 'חדר הפנס'];
export const TOTAL = 30;                                                             // כל החידות, עם המערה
