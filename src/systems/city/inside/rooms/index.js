// פנים — רישום החדרים: כל קובץ בתיקייה הזאת (export default { id, W, D, H, …, build(K, o) }) נרשם לבד לפי ה-id שלו.
const files = import.meta.glob(['./*.js', '!./index.js'], { eager: true });
export const ROOMS = {};
for (const f of Object.values(files)) if (f.default && f.default.id) ROOMS[f.default.id] = f.default;
